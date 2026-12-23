import { DASHBOARD_URL, createTracking, getOverview, markSenderView, reportSenderClick, saveGmailLink, sendGroup } from '../shared/api.js'
import { getPrefs } from '../shared/notifPrefs.js'
import { isSentThreadHash } from '../shared/sentHash.js'

const POLL_ALARM = 'mailpulse-poll'
const ICON = 'extension_icon.png'
const HOUR = 3_600_000
// Wait for sender-view suppress before firing "first open" (Gmail loads the pixel as soon as Sent is opened).
const FIRST_OPEN_CONFIRM_MS = 5_000
const pendingFirstOpen = new Map() // trackingId -> timeout id
const pendingClick = new Map() // trackingId -> timeout id
const senderHold = new Map() // trackingId -> timestamp; sender just had this sent mail open
let gmailSentThreadOpen = false // any Gmail tab currently viewing a #sent/<thread>

// ---------- overview cache (shared by the Gmail widget, sent-list marks and popup) ----------
let cache = { at: 0, data: null }

async function fetchOverview({ force = false } = {}) {
  if (!force && cache.data && Date.now() - cache.at < 8_000) return cache.data
  const data = await getOverview()
  cache = { at: Date.now(), data }
  return data
}

// ---------- notifications + badge ----------
const parts = (item) => (item.recipient || '').split(',').map((s) => s.trim()).filter(Boolean)

function who(item) {
  // Group emails: one record per recipient, so the name is exact ("Yash opened your email").
  if (item.groupId) return item.recipientName || parts(item)[0] || 'A recipient'
  const list = parts(item)
  // Shared CC/To pixel cannot tell which address opened — stay honest.
  return list.length > 1 ? `someone among ${list[0]} +${list.length - 1}` : list[0] || 'A recipient'
}

const subjectOf = (item) => `“${item.subject || '(no subject)'}”`

const TEXT = {
  first: (i) => ({
    title: i.groupId ? `${who(i)} opened your email` : 'Open detected',
    message: i.groupId ? `${subjectOf(i)}${i.recipientType && i.recipientType !== 'TO' ? ` (${i.recipientType})` : ''}` : `${who(i)} may have opened ${subjectOf(i)}`,
  }),
  multiple: (i) => ({ title: 'Opened multiple times', message: `${who(i)}: ${subjectOf(i)} has ${i.openCount} open signals` }),
  reopened: (i) => ({ title: 'Opened again', message: `${who(i)} may have reopened ${subjectOf(i)} after a long time` }),
  click: (i) => ({
    title: 'Link clicked',
    message: `${who(i)} may have clicked a link in ${subjectOf(i)}`,
  }),
  notOpened: (i, hours) => ({ title: 'Not opened yet', message: `${subjectOf(i)} to ${parts(i)[0] || 'recipient'} has no open detected after ${hours}h` }),
}

/** Works out which notifications are due, according to the user's preferences. */
function detectEvents(items, state, prefs, baseline) {
  const events = []
  const now = Date.now()
  if (!state.firstNotified) state.firstNotified = {}
  if (!state.clickNotified) state.clickNotified = {}

  for (const item of items) {
    const prev = state.emails[item.id]

    // Sender-view undo can drop openCount back to 0 — allow a later real open to notify again.
    if (item.openCount === 0) delete state.firstNotified[item.id]

    if (baseline) {
      // Remember existing opens/clicks so the next poll does not treat them as brand-new.
      if (item.openCount > 0) state.firstNotified[item.id] = true
      if ((item.clickCount ?? 0) > 0) state.clickNotified[item.id] = true
    } else {
      // Link clicks: notify only on the FIRST click of an email.
      const knownClicks = prev ? prev.clicks ?? item.clickCount ?? 0 : 0
      if (
        prefs.linkClicks &&
        (item.clickCount ?? 0) > 0 &&
        knownClicks === 0 &&
        !state.clickNotified[item.id] &&
        !pendingClick.has(item.id)
      ) {
        events.push({ kind: 'click', item })
      }

      // First open only (once per email). Mark notified only after confirm (see scheduleFirstOpenNotif).
      if (prefs.firstOpen && item.openCount > 0 && !state.firstNotified[item.id] && !pendingFirstOpen.has(item.id)) {
        const crossedToOpen = !prev || (prev.count === 0 && item.openCount > prev.count)
        if (crossedToOpen || (!prev && item.openCount > 0)) {
          events.push({ kind: 'first', item })
        }
      } else if (prev && item.openCount > prev.count && prev.count > 0) {
        const gap = new Date(item.lastOpenedAt) - new Date(prev.lastOpenedAt)
        if (prefs.reopened && gap > 24 * HOUR) events.push({ kind: 'reopened', item })
        else if (prefs.multipleOpens && item.openCount >= 3 && prev.count < 3) events.push({ kind: 'multiple', item })
      }

      // "Not opened after N hours": only inside the 24h window after the threshold.
      const age = now - new Date(item.sentAt).getTime()
      const limit = prefs.notOpenedHours * HOUR
      if (prefs.notOpened && item.openCount === 0 && age > limit && age < limit + 24 * HOUR && !state.notOpened[item.id]) {
        events.push({ kind: 'notOpened', item })
        state.notOpened[item.id] = true
      }
    }
    state.emails[item.id] = { count: item.openCount, lastOpenedAt: item.lastOpenedAt, clicks: item.clickCount ?? 0 }
  }
  return events
}

/** True when a Gmail tab is the active tab of the focused window AND the in-Gmail widget is shown. */
async function userIsLookingAtGmailWithWidget() {
  // lastFocusedWindow alone is not enough: if the user is in another app (ChatGPT, etc.) Chrome still
  // reports its last window. `focused` is true only while Chrome itself has OS focus.
  const win = await chrome.windows.getLastFocused({ populate: true })
  if (!win?.focused) return false
  const tab = win.tabs?.find((t) => t.active)
  if (!tab?.url?.startsWith('https://mail.google.com/')) return false
  const { showWidget } = await chrome.storage.local.get('showWidget')
  return showWidget !== false
}

async function notifyGmailTabs() {
  const tabs = await chrome.tabs.query({ url: 'https://mail.google.com/*' })
  for (const t of tabs) {
    // Tabs without our content script (e.g. just opened) reject; that's fine.
    chrome.tabs.sendMessage(t.id, { type: 'OVERVIEW_CHANGED' }).catch(() => {})
  }
}

function showNotif(kind, item, notOpenedHours) {
  const text = TEXT[kind](item, notOpenedHours)
  const id =
    kind === 'click' ? `click-${item.id}` : kind === 'first' ? `first-${item.id}` : `${kind}-${item.id}-${item.openCount}`
  const openedAt =
    kind === 'click'
      ? item.lastClickedAt || item.firstClickedAt
      : kind === 'first'
        ? item.firstOpenedAt || item.lastOpenedAt
        : item.lastOpenedAt
  const notifAt = new Date()
  console.log('[Mailtix notif]', {
    kind,
    subject: item.subject,
    recipient: item.recipient,
    receiverOpenedAt: openedAt ? new Date(openedAt).toLocaleTimeString() : '—',
    chromeNotifAt: notifAt.toLocaleTimeString(),
    delaySec: openedAt ? `${((notifAt.getTime() - new Date(openedAt).getTime()) / 1000).toFixed(1)}s` : '—',
  })
  chrome.notifications.create(id, {
    type: 'basic',
    iconUrl: chrome.runtime.getURL(ICON),
    requireInteraction: true,
    priority: 2,
    ...text,
  })
}

function askTab(tabId, message) {
  return new Promise((resolve) => {
    try {
      chrome.tabs.sendMessage(tabId, message, (res) => {
        if (chrome.runtime.lastError) resolve(null)
        else resolve(res || null)
      })
    } catch {
      resolve(null)
    }
  })
}

/** Ask Gmail tabs whether the sender is viewing Sent / this tracking. */
async function senderViewCheck(trackingId) {
  let onSent = gmailSentThreadOpen
  let matches = false
  const tabs = await chrome.tabs.query({ url: 'https://mail.google.com/*' })
  for (const tab of tabs) {
    const hash = (() => {
      try {
        return new URL(tab.url || '').hash || ''
      } catch {
        return ''
      }
    })()
    if (isSentThreadHash(hash)) onSent = true
    const res = await askTab(tab.id, { type: 'IS_SENDER_VIEWING', trackingId })
    if (res?.open) onSent = true
    if (res?.matches) matches = true
  }
  return { onSent, matches }
}

/** Delay first-open Chrome notifs until sender-view has had a chance to undo a Sent-folder self-open. */
function scheduleFirstOpenNotif(item) {
  if (pendingFirstOpen.has(item.id)) return
  const trackingId = item.id
  const timer = setTimeout(async () => {
    pendingFirstOpen.delete(trackingId)
    try {
      // Only skip when the sender is viewing THIS exact email in Sent.
      // Being somewhere else in Sent must not block or delay a real recipient open.
      if ((senderHold.get(trackingId) || 0) > Date.now()) return
      const check = await senderViewCheck(trackingId)
      if (check.matches) {
        console.info('[Mailtix] skip first-open notif — sender viewing this email', trackingId)
        await markSenderView(trackingId, { closing: false }).catch(() => {})
        cancelFirstOpenNotif(trackingId)
        cache = { at: 0, data: null }
        return
      }
      cache = { at: 0, data: null }
      const data = await fetchOverview({ force: true })
      const fresh = [...(data.recent || []), ...(data.activity || [])].find((i) => i.id === trackingId)
      if (!fresh || fresh.openCount < 1) return // suppressed as sender_view
      const again = await senderViewCheck(trackingId)
      if (again.matches) {
        console.info('[Mailtix] skip first-open notif after recheck — sender viewing this email', trackingId)
        await markSenderView(trackingId, { closing: false }).catch(() => {})
        return
      }
      const { notifState } = await chrome.storage.local.get('notifState')
      const state = notifState || { emails: {}, notOpened: {}, firstNotified: {} }
      if (!state.firstNotified) state.firstNotified = {}
      if (state.firstNotified[trackingId]) return
      state.firstNotified[trackingId] = true
      await chrome.storage.local.set({ notifState: state })
      showNotif('first', fresh)
      notifyGmailTabs()
    } catch (err) {
      console.warn('[Mailtix] first-open confirm failed:', err?.message)
    }
  }, FIRST_OPEN_CONFIRM_MS)
  pendingFirstOpen.set(trackingId, timer)
}

/** Same delay as first-open: a sender click can be undone before we announce it. */
function scheduleClickNotif(item, seeingItInGmail) {
  if (pendingClick.has(item.id)) return
  const trackingId = item.id
  const timer = setTimeout(async () => {
    pendingClick.delete(trackingId)
    try {
      cache = { at: 0, data: null }
      const data = await fetchOverview({ force: true })
      const fresh = [...(data.recent || []), ...(data.activity || []), ...(data.clicks || [])].find((i) => i.id === trackingId)
      if (!fresh || (fresh.clickCount ?? 0) < 1) return
      const { notifState } = await chrome.storage.local.get('notifState')
      const state = notifState || { emails: {}, notOpened: {}, clickNotified: {} }
      if (!state.clickNotified) state.clickNotified = {}
      if (state.clickNotified[trackingId]) return
      state.clickNotified[trackingId] = true
      await chrome.storage.local.set({ notifState: state })
      if (seeingItInGmail) return
      showNotif('click', fresh)
    } catch (err) {
      console.warn('[Mailtix] click confirm failed:', err?.message)
    }
  }, FIRST_OPEN_CONFIRM_MS)
  pendingClick.set(trackingId, timer)
}

function cancelClickNotif(trackingId) {
  const timer = pendingClick.get(trackingId)
  if (timer) {
    clearTimeout(timer)
    pendingClick.delete(trackingId)
  }
  chrome.notifications.clear(`click-${trackingId}`)
}

function cancelFirstOpenNotif(trackingId) {
  const timer = pendingFirstOpen.get(trackingId)
  if (timer) {
    clearTimeout(timer)
    pendingFirstOpen.delete(trackingId)
  }
  chrome.notifications.clear(`first-${trackingId}`)
}

async function checkForNewOpens() {
  let data
  try {
    data = await fetchOverview({ force: true })
  } catch (err) {
    console.warn('[Mailtix] open check failed:', err?.message)
    chrome.action.setBadgeText({ text: '' })
    return
  }

  const { notifState, seenAt } = await chrome.storage.local.get(['notifState', 'seenAt'])
  const baseline = !notifState // first run: remember what exists, don't notify for old opens
  const state = notifState || { emails: {}, notOpened: {} }
  const prefs = await getPrefs()

  const unique = new Map()
  for (const item of [...data.recent, ...data.activity, ...(data.clicks || [])]) unique.set(item.id, item)
  const before = Object.fromEntries(Object.entries(state.emails).map(([id, v]) => [id, `${v.count}:${v.clicks ?? 0}`]))
  const events = detectEvents([...unique.values()], state, prefs, baseline)
  await chrome.storage.local.set({ notifState: state })

  // Any open/click-count change: tell the open Gmail tabs to redraw their marks now (no 15s wait).
  if ([...unique.values()].some((i) => before[i.id] !== `${i.openCount}:${i.clickCount ?? 0}`)) notifyGmailTabs()

  // First-open is delayed so a sender viewing Sent can suppress the false open first.
  // Other kinds still skip when the user is already watching Gmail.
  const seeingItInGmail = await userIsLookingAtGmailWithWidget()
  if (events.length) {
    events.sort((a, b) => new Date(a.item.firstOpenedAt || 0) - new Date(b.item.firstOpenedAt || 0))
    for (const { kind, item } of events.slice(0, 6)) {
      if (kind === 'first') {
        scheduleFirstOpenNotif(item)
        continue
      }
      if (kind === 'click') {
        scheduleClickNotif(item, seeingItInGmail)
        continue
      }
      if (seeingItInGmail && kind !== 'notOpened') continue
      showNotif(kind, item, prefs.notOpenedHours)
    }
  }

  // Badge = opens since you last looked at the widget / popup.
  const since = seenAt ? new Date(seenAt).getTime() : 0
  const unseen = data.activity.filter((a) => a.lastOpenedAt && new Date(a.lastOpenedAt).getTime() > since).length
  chrome.action.setBadgeBackgroundColor({ color: '#1a56db' })
  chrome.action.setBadgeText({ text: unseen ? String(unseen) : '' })
}

function ensureAlarm() {
  chrome.alarms.get(POLL_ALARM, (a) => {
    if (!a) chrome.alarms.create(POLL_ALARM, { periodInMinutes: 0.5 })
  })
}

function setUninstallUrl() {
  try {
    chrome.runtime.setUninstallURL(`${DASHBOARD_URL}/uninstall`)
  } catch {
    /* ignore invalid URL in test environments */
  }
}

chrome.runtime.onInstalled.addListener((details) => {
  ensureAlarm()
  setUninstallUrl()
  checkForNewOpens()
  // First install: start the onboarding flow (Connect Gmail -> Pricing -> Gmail).
  if (details.reason === 'install') {
    chrome.tabs.create({ url: `${DASHBOARD_URL}/getting-started?source=extension` })
  }
})
chrome.runtime.onStartup.addListener(() => {
  ensureAlarm()
  setUninstallUrl()
  checkForNewOpens()
})
chrome.alarms.onAlarm.addListener((a) => a.name === POLL_ALARM && checkForNewOpens())
ensureAlarm()
setUninstallUrl()

chrome.notifications.onClicked.addListener(() => {
  chrome.tabs.create({ url: 'https://mail.google.com/' })
})

// ---------- messages from content scripts / popup ----------
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  // The content script runs on mail.google.com where CORS blocks our API; the service worker has
  // host permission for the API origin, so it makes the requests.
  if (msg?.type === 'CREATE_TRACKING') {
    createTracking({ recipient: msg.recipient, subject: msg.subject, links: msg.links, groupFallback: msg.groupFallback })
      .then((data) => {
        cache = { at: 0, data: null } // new email -> refresh marks quickly
        sendResponse({ ok: true, trackingId: data.trackingId, pixelUrl: data.pixelUrl, linkUrls: data.linkUrls || [] })
      })
      .catch((err) => sendResponse({ ok: false, code: err.code, error: err.message }))
    return true
  }

  if (msg?.type === 'SEND_GROUP') {
    sendGroup(msg.payload)
      .then((data) => {
        cache = { at: 0, data: null } // new records -> refresh marks quickly
        sendResponse({ ok: true, data })
      })
      .catch((err) => sendResponse({ ok: false, code: err.code, status: err.status, error: err.message, failed: err.data?.failed }))
    return true
  }

  if (msg?.type === 'SAVE_GMAIL_LINK') {
    saveGmailLink(msg.trackingId, { base: msg.base, messageId: msg.messageId })
      .then(() => sendResponse({ ok: true }))
      .catch((err) => sendResponse({ ok: false, code: err.code, error: err.message }))
    return true
  }

  if (msg?.type === 'SENT_THREAD') {
    gmailSentThreadOpen = !!msg.open
    // Do not cancel/suppress all pending opens here — only matched Sent-thread views should.
    sendResponse({ ok: true })
    return true
  }

  if (msg?.type === 'SENDER_LINK_CLICK') {
    const apply = (data) => {
      if (!data?.trackingId) return
      senderHold.set(data.trackingId, Date.now() + 12_000)
      cancelFirstOpenNotif(data.trackingId)
      cancelClickNotif(data.trackingId)
      cache = { at: 0, data: null }
      checkForNewOpens().catch(() => {})
    }
    reportSenderClick(msg.token)
      .then((data) => {
        apply(data)
        sendResponse({ ok: true, trackingId: data?.trackingId })
        // The pixel request can land after this report. Undo it again before the open notification.
        setTimeout(() => {
          reportSenderClick(msg.token).then(apply).catch(() => {})
        }, 1500)
      })
      .catch((err) => sendResponse({ ok: false, code: err.code, error: err.message }))
    return true
  }

  if (msg?.type === 'SENDER_VIEW') {
    // Cancel before the API returns. A fast link click leaves the thread before the 5s confirm.
    senderHold.set(msg.trackingId, Date.now() + 12_000)
    cancelFirstOpenNotif(msg.trackingId)
    markSenderView(msg.trackingId, { closing: !!msg.closing })
      .then(async () => {
        cache = { at: 0, data: null }
        checkForNewOpens().catch(() => {})
        sendResponse({ ok: true })
      })
      .catch((err) => sendResponse({ ok: false, code: err.code, error: err.message }))
    return true
  }

  if (msg?.type === 'GET_OVERVIEW') {
    fetchOverview({ force: !!msg.force })
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, code: err.code, error: err.message }))
    return true
  }

  // Gmail tab asks for an immediate check (fast path while Gmail is open; the alarm is the backup).
  if (msg?.type === 'CHECK_OPENS') {
    checkForNewOpens()
      .catch(() => {})
      .finally(() => sendResponse({ ok: true }))
    return true
  }

  if (msg?.type === 'MARK_SEEN') {
    chrome.storage.local.set({ seenAt: Date.now() }).then(() => {
      chrome.action.setBadgeText({ text: '' })
      sendResponse({ ok: true })
    })
    return true
  }
})

// Signing in/out (dashboard bridge or popup) invalidates the cache and refreshes right away.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.auth) {
    cache = { at: 0, data: null }
    checkForNewOpens()
  }
})
