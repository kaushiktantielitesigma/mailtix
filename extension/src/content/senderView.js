// Tells the server when the sender is reading one of their OWN sent emails in Gmail.
// Arm on Sent-row click BEFORE Gmail loads the tracking pixel. Do NOT blanket-suppress
// other just-sent emails — that blocks real recipient opens.

import { subscribe } from './overviewClient.js'
import { normalizeSubject } from '../shared/format.js'
import { isSentThreadHash, sentMailKind } from '../shared/sentHash.js'
import { parseRowTime } from './gmailLink.js'
import { justSentList } from './justSent.js'

const TICK_MS = 300
const HEARTBEAT_MS = 40_000
// Only suppress long enough for Gmail to load the sender's own pixel — then allow real recipient opens
// even if the Sent thread is still on screen.
const MAX_SENDER_VIEW_MS = 25_000
const MATCH_WINDOW_MS = 3 * 60_000
const THREAD_HASH = /^#[^/]+\/.+/
const HASH_ID = /\/([^/?#]+)$/i
const TRACKED_LINK = /\/l\/([A-Za-z0-9_-]{30,100})(?![A-Za-z0-9_-])/
const HEX_ID = /^[0-9a-f]{10,32}$/i

let recent = []
let active = null // { ids: string[], since: number }
let lastBeat = 0
let timer = null
let sentThreadOpen = false
const coveredHashes = new Set() // Sent threads whose initial self-pixel window already ended

function catalog() {
  const map = new Map()
  for (const t of [...justSentList(), ...recent]) {
    if (t?.id && !map.has(t.id)) map.set(t.id, t)
  }
  return [...map.values()]
}

function linkEndsWithId(link, mid) {
  if (!link || !mid) return false
  const l = link.toLowerCase()
  const m = mid.toLowerCase()
  return l.endsWith(`/${m}`) || l.includes(`/${m}`)
}

function trackedIdsFromHash() {
  const m = HASH_ID.exec(location.hash)
  if (!m) return []
  const mid = decodeURIComponent(m[1]).toLowerCase()
  return catalog().filter((t) => t.id && linkEndsWithId(t.gmailLink, mid)).map((t) => t.id)
}

function trackedIdsFromDom() {
  const mids = [
    ...new Set(
      [...document.querySelectorAll('[data-legacy-message-id], [data-legacy-last-message-id], [data-legacy-last-non-draft-message-id]')]
        .map((el) =>
          (
            el.getAttribute('data-legacy-message-id') ||
            el.getAttribute('data-legacy-last-message-id') ||
            el.getAttribute('data-legacy-last-non-draft-message-id') ||
            ''
          ).toLowerCase(),
        )
        .filter((id) => HEX_ID.test(id)),
    ),
  ]
  const ids = []
  for (const mid of mids) {
    for (const t of catalog()) {
      if (t.id && linkEndsWithId(t.gmailLink, mid) && !ids.includes(t.id)) ids.push(t.id)
    }
  }
  return ids
}

function readSubject() {
  const el =
    document.querySelector('h2.hP') ||
    document.querySelector('h2[data-thread-perm-id]') ||
    document.querySelector('.ha h2') ||
    document.querySelector('[role="main"] h2')
  return normalizeSubject(el?.textContent)
}

function openThread() {
  if (!THREAD_HASH.test(location.hash)) return null
  const subject = readSubject()
  if (!subject) return null
  const timeEl = [...document.querySelectorAll('span[title]')].find((s) => parseRowTime(s.getAttribute('title')))
  const sentAt = parseRowTime(timeEl?.getAttribute('title')) || null
  const emails = [...document.querySelectorAll('span[email]')].map((s) => (s.getAttribute('email') || '').toLowerCase()).filter(Boolean)
  return { subject, sentAt, emails, inSent: isSentThreadHash(location.hash) }
}

function recipientsOf(t) {
  return (t.recipient || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
}

function trackedIdsFor(thread) {
  let candidates = catalog().filter((t) => t.id && normalizeSubject(t.subject) === thread.subject)
  if (!candidates.length) return []

  if (thread.emails.length) {
    const withTo = candidates.filter((t) => recipientsOf(t).some((e) => thread.emails.includes(e)))
    if (withTo.length) candidates = withTo
  }

  if (thread.sentAt) {
    const withTime = candidates.filter((t) => Math.abs(new Date(t.sentAt).getTime() - thread.sentAt) <= MATCH_WINDOW_MS)
    if (withTime.length) return withTime.map((t) => t.id)
  }

  if (thread.inSent || candidates.length === 1) {
    candidates.sort((a, b) => new Date(b.sentAt).getTime() - new Date(a.sentAt).getTime())
    const top = new Date(candidates[0].sentAt).getTime()
    return candidates.filter((t) => Math.abs(new Date(t.sentAt).getTime() - top) <= MATCH_WINDOW_MS).map((t) => t.id)
  }
  return []
}

function sameIds(a, b) {
  if (a.length !== b.length) return false
  const set = new Set(a)
  return b.every((id) => set.has(id))
}

function send(trackingId, closing) {
  try {
    chrome.runtime.sendMessage({ type: 'SENDER_VIEW', trackingId, closing }, () => void chrome.runtime.lastError)
  } catch {
    /* extension context gone */
  }
}

function setSentThreadFlag(open) {
  if (sentThreadOpen === open) return
  sentThreadOpen = open
  try {
    chrome.runtime.sendMessage({ type: 'SENT_THREAD', open }, () => void chrome.runtime.lastError)
  } catch {
    /* ignore */
  }
}

function leave() {
  if (!active) return
  for (const id of active.ids) send(id, true)
  active = null
  lastBeat = 0
}

function resolveIds() {
  if (!THREAD_HASH.test(location.hash)) return []
  const fromHash = trackedIdsFromHash()
  if (fromHash.length) return fromHash
  const fromDom = trackedIdsFromDom()
  if (fromDom.length) return fromDom
  const thread = openThread()
  return thread ? trackedIdsFor(thread) : []
}

function arm(ids, { force = false } = {}) {
  if (!ids.length) return
  const now = Date.now()
  if (active && !sameIds(active.ids, ids)) leave()
  if (!active) active = { ids, since: now }
  else active.ids = ids
  if (force || now - lastBeat >= HEARTBEAT_MS || lastBeat === 0) {
    lastBeat = now
    for (const id of ids) send(id, false)
  }
}

function tick() {
  const onSentThread = isSentThreadHash(location.hash)
  setSentThreadFlag(onSentThread)

  if (!THREAD_HASH.test(location.hash)) {
    if (active) leave()
    return
  }

  // Already finished the short self-pixel window for this Sent thread — don't re-suppress.
  if (onSentThread && coveredHashes.has(location.hash)) {
    if (active) leave()
    return
  }

  const ids = resolveIds()
  if (ids.length) {
    arm(ids)
    if (active && Date.now() - active.since >= MAX_SENDER_VIEW_MS) {
      coveredHashes.add(location.hash)
      leave()
    }
    return
  }

  // No match: if subject is on screen, this isn't one of our tracked emails — clear suppress.
  // If subject isn't ready yet, keep a recent pre-arm (from Sent-row click) without extending it.
  if (!onSentThread) {
    if (active) leave()
    return
  }
  if (readSubject() && active) leave()
}

/** Before Gmail opens the thread / loads images — arm from the Sent list row. */
function armFromSentRow(row) {
  const subject = normalizeSubject(row.querySelector('.bog')?.textContent)
  if (!subject) return
  const ids = catalog()
    .filter((t) => t.id && normalizeSubject(t.subject) === subject)
    .map((t) => t.id)
  if (ids.length) {
    lastBeat = 0
    arm(ids, { force: true })
  }
}

function tokenFromAnchor(anchor) {
  const bits = [
    anchor.getAttribute('href'),
    anchor.getAttribute('data-saferedirecturl'),
    anchor.getAttribute('data-url'),
    anchor.href,
  ].filter(Boolean)
  for (const bit of bits) {
    const tries = [bit]
    try {
      tries.push(decodeURIComponent(bit))
    } catch {
      /* keep the raw value */
    }
    for (const value of tries) {
      const match = TRACKED_LINK.exec(value)
      if (match) return match[1]
    }
  }
  return ''
}

/** Sender clicked one of their own tracked links. Tell the server before the redirect. */
function reportOwnLinkClick(e) {
  if (e.button !== 0 && e.button !== 1) return
  const anchor = e.target instanceof Element ? e.target.closest('a[href], a[data-saferedirecturl]') : null
  if (!anchor) return
  const token = tokenFromAnchor(anchor)
  if (!token) return
  try {
    chrome.runtime.sendMessage({ type: 'SENDER_LINK_CLICK', token }, () => void chrome.runtime.lastError)
  } catch {
    /* extension context gone */
  }
}

export function watchSenderView() {
  if (timer) return
  subscribe((state) => {
    if (state.data?.recent) {
      recent = state.data.recent
      tick()
    }
  })
  timer = setInterval(tick, TICK_MS)
  window.addEventListener('hashchange', () => {
    lastBeat = 0
    // Drop covered flag for hashes we left so a later revisit still gets a short self-pixel window.
    for (const h of [...coveredHashes]) {
      if (h !== location.hash) coveredHashes.delete(h)
    }
    tick()
  })
  window.addEventListener('pagehide', () => {
    leave()
    setSentThreadFlag(false)
  })

  document.addEventListener(
    'mousedown',
    (e) => {
      // Any tracked link in this Gmail tab is the sender clicking their own mail.
      reportOwnLinkClick(e)
      // Sent folder, or a Gmail search of sent mail (`in:sent` — hash is #search/in:sent, not #sent).
      if (!sentMailKind(location.hash)) return
      const row = e.target instanceof Element ? e.target.closest('tr.zA') : null
      if (row) armFromSentRow(row)
    },
    true,
  )

  let moTimer = 0
  const mo = new MutationObserver(() => {
    if (moTimer) return
    moTimer = window.setTimeout(() => {
      moTimer = 0
      tick()
    }, 50)
  })
  const startMo = () => {
    if (document.body) mo.observe(document.body, { childList: true, subtree: true })
    else requestAnimationFrame(startMo)
  }
  startMo()

  try {
    chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
      if (msg?.type === 'IS_SENDER_VIEWING') {
        const ids = resolveIds()
        const open = isSentThreadHash(location.hash)
        // Only re-arm when this tracking actually matches the open thread.
        if (open && msg.trackingId && ids.includes(msg.trackingId)) arm(ids, { force: true })
        sendResponse({
          open,
          ids,
          matches: msg.trackingId ? ids.includes(msg.trackingId) : false,
        })
        return true
      }
    })
  } catch {
    /* ignore */
  }
}
