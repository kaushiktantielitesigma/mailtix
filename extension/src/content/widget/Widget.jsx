import { useEffect, useRef, useState } from 'react'
import { DASHBOARD_URL } from '../../shared/api.js'
import { timeAgo } from '../../shared/format.js'
import Logo from '../../shared/Logo.jsx'
import { getState, markSeen, refresh, subscribe } from '../overviewClient.js'
import OpenLine, { ClickLine } from '../../shared/OpenLine.jsx'
import NotificationSettings from './NotificationSettings.jsx'

const who = (item) => item.recipientName || item.recipient?.split(',')[0]?.trim() || 'Someone'
const initial = (item) => who(item).replace(/[^a-z0-9]/gi, '').charAt(0).toUpperCase() || '?'

function useOverview() {
  const [state, setState] = useState({ loaded: false, data: null, error: null, code: null })
  useEffect(() => subscribe(setState), [])
  return state
}

export default function Widget() {
  const { loaded, data, error, code } = useOverview()
  const [open, setOpen] = useState(false)
  const [toast, setToast] = useState(null)
  const [hidden, setHidden] = useState(false)
  const [showToast, setShowToast] = useState(true)
  const [trackByDefault, setTrackByDefault] = useState(true)
  const [seenAt, setSeenAt] = useState(0)
  const [prefsOpen, setPrefsOpen] = useState(false)
  const [welcome, setWelcome] = useState(false)
  const previous = useRef(null) // last known openCount per tracked email
  const toasted = useRef(new Set()) // open:/click: ids already toasted this session
  const panelSeenAt = useRef(0) // snapshot when panel opened — keeps “new” rows highlighted

  // settings
  useEffect(() => {
    chrome.storage.local.get(['showWidget', 'trackByDefault', 'showGmailToast', 'seenAt', 'welcome']).then((d) => {
      setHidden(d.showWidget === false)
      setTrackByDefault(d.trackByDefault !== false)
      setShowToast(d.showGmailToast !== false)
      setSeenAt(d.seenAt || 0)
      if (d.welcome) { // just finished onboarding: welcome + notification setup, once
        setWelcome(true)
        setPrefsOpen(true)
      }
    })
    const onChange = (changes, area) => {
      if (area !== 'local') return
      if (changes.showWidget) setHidden(changes.showWidget.newValue === false)
      if (changes.trackByDefault) setTrackByDefault(changes.trackByDefault.newValue !== false)
      if (changes.showGmailToast) setShowToast(changes.showGmailToast.newValue !== false)
      if (changes.seenAt) setSeenAt(changes.seenAt.newValue || 0)
      if (changes.welcome?.newValue) { setWelcome(true); setPrefsOpen(true) }
    }
    chrome.storage.onChanged.addListener(onChange)
    return () => chrome.storage.onChanged.removeListener(onChange)
  }, [])

  // Toast only on first open / first click. Re-opens must not toast again.
  useEffect(() => {
    if (!data) return
    const all = [...data.recent, ...data.activity, ...(data.clicks || [])]
    const counts = {
      opens: Object.fromEntries(all.map((e) => [e.id, e.openCount])),
      clicks: Object.fromEntries(all.map((e) => [e.id, e.clickCount ?? 0])),
    }

    if (!previous.current) {
      // Baseline: already-opened emails are marked toasted so they never toast "late".
      for (const e of all) {
        if (e.openCount > 0) toasted.current.add(`open:${e.id}`)
        if ((e.clickCount ?? 0) > 0) toasted.current.add(`click:${e.id}`)
      }
      previous.current = counts
      return
    }

    let fresh = null
    for (const e of all) {
      const prevOpen = previous.current.opens[e.id] ?? 0
      const key = `open:${e.id}`
      if (prevOpen === 0 && e.openCount > 0 && !toasted.current.has(key)) {
        toasted.current.add(key)
        fresh = { ...e, toastKind: 'open' }
        break
      }
    }
    if (!fresh) {
      for (const e of all) {
        const prevClick = previous.current.clicks[e.id] ?? 0
        const key = `click:${e.id}`
        if (prevClick === 0 && (e.clickCount ?? 0) > 0 && !toasted.current.has(key)) {
          toasted.current.add(key)
          fresh = { ...e, toastKind: 'click' }
          break
        }
      }
    }
    if (fresh) {
      if (fresh.toastKind === 'open') {
        // Sender opening Sent often races ahead of sender-view suppress — confirm before toasting.
        const id = fresh.id
        const confirm = async () => {
          await refresh(true)
          const latest = getState().data
          const allNow = latest ? [...latest.recent, ...latest.activity, ...(latest.clicks || [])] : []
          const stillOpen = allNow.find((e) => e.id === id && e.openCount > 0)
          // Only suppress the toast when the open was undone (sender-view). Real recipient opens must show.
          if (!stillOpen) {
            toasted.current.delete(`open:${id}`)
            if (previous.current?.opens) previous.current.opens[id] = 0
            return
          }
          setToast({ ...stillOpen, toastKind: 'open' })
          setTimeout(() => setToast((t) => (t?.id === id ? null : t)), 9000)
        }
        setTimeout(confirm, 5000)
        refresh(true)
      } else {
        // Sender clicking their own sent link can be undone the same way. Confirm before toasting.
        const id = fresh.id
        const confirmClick = async () => {
          await refresh(true)
          const latest = getState().data
          const allNow = latest ? [...latest.recent, ...latest.activity, ...(latest.clicks || [])] : []
          const stillClicked = allNow.find((e) => e.id === id && (e.clickCount ?? 0) > 0)
          if (!stillClicked) {
            toasted.current.delete(`click:${id}`)
            if (previous.current?.clicks) previous.current.clicks[id] = 0
            return
          }
          setToast({ ...stillClicked, toastKind: 'click' })
          setTimeout(() => setToast((t) => (t?.id === id ? null : t)), 9000)
        }
        setTimeout(confirmClick, 5000)
        refresh(true)
      }
    }
    previous.current = counts
  }, [data])

  const unseen = data
    ? data.activity.filter((a) => a.lastOpenedAt && new Date(a.lastOpenedAt).getTime() > seenAt).length
    : 0

  const toggleOpen = () => {
    const next = !open
    setOpen(next)
    setToast(null)
    if (next) {
      panelSeenAt.current = seenAt
      refresh(true)
      markSeen()
      setSeenAt(Date.now())
    }
  }

  const setDefault = (v) => {
    setTrackByDefault(v)
    chrome.storage.local.set({ trackByDefault: v })
  }

  const closePrefs = () => {
    setPrefsOpen(false)
    if (welcome) {
      setWelcome(false)
      chrome.storage.local.remove('welcome') // show the welcome only once
    }
  }

  // The welcome/notification modal is shown even if the floating button is hidden.
  const toastEl = showToast && !open && toast ? (
    <div className="toast" onClick={hidden ? undefined : toggleOpen}>
      <div className="avatar">{initial(toast)}</div>
      <div>
        <div className="tt">{toast.toastKind === 'click' ? 'Link clicked' : 'Open detected'}</div>
        <div className="tb">{toast.toastKind === 'click' ? <ClickLine item={toast} maybe /> : <OpenLine item={toast} maybe />}</div>
        <div className="ts">{toast.subject || '(no subject)'}</div>
      </div>
    </div>
  ) : null

  if (hidden) {
    return (
      <>
        {prefsOpen && <NotificationSettings welcome={welcome} onClose={closePrefs} />}
        {toastEl}
      </>
    )
  }

  const stats = data?.stats
  const signedOut = code === 'NOT_SIGNED_IN'
  const openEmail = (id) => window.open(`${DASHBOARD_URL}/emails/${id}`, '_blank')
  const activity = data?.activity || []
  const clicks = (data?.clicks || []).slice(0, 5)
  const isFresh = (at) => at && new Date(at).getTime() > panelSeenAt.current

  return (
    <div className="root">
      {open && (
        <div className="panel" role="dialog" aria-label="Mailtix">
          <div className="head">
            <div className="title">
              <Logo width={26} /> Mailtix
              <span className={`dot ${error && !signedOut ? 'off' : ''}`} title={error ? 'Cannot reach server' : 'Connected'} />
            </div>
            <button className="btn" onClick={() => window.open(DASHBOARD_URL, '_blank')}>Dashboard</button>
            <button className="icon-btn" onClick={() => setOpen(false)} aria-label="Close">✕</button>
          </div>

          <div className="panel-body">
            {signedOut && (
              <div className="msg warn">Sign in from the Mailtix toolbar icon to start tracking.</div>
            )}
            {error && !signedOut && <div className="msg err">{error}</div>}

            {stats && (
              <div className="stats">
                <div className="stat"><b>{stats.total}</b><span>Tracked</span></div>
                <div className="stat accent"><b>{stats.opened}</b><span>Opens</span></div>
                <div className="stat"><b>{stats.openRate}%</b><span>Open rate</span></div>
                <div className="stat"><b>{stats.totalClicks ?? 0}</b><span>Link clicks</span></div>
              </div>
            )}

            {!signedOut && (
              <div className="section">
                Latest activity
                {activity.length > 0 && <span className="section-count">{activity.length}</span>}
              </div>
            )}
            {!signedOut &&
              (activity.length ? (
                <ul className="list">
                  {activity.map((a) => (
                    <li
                      className={`item${isFresh(a.lastOpenedAt) ? ' fresh' : ''}`}
                      key={a.id}
                      onClick={() => openEmail(a.id)}
                      onKeyDown={(e) => e.key === 'Enter' && openEmail(a.id)}
                      role="button"
                      tabIndex={0}
                    >
                      <div className="avatar">{initial(a)}</div>
                      <div className="item-body">
                        <div className="who"><OpenLine item={a} /></div>
                        <div className="sub">{a.subject || '(no subject)'}</div>
                        <div className="meta-row">
                          <span className="time">{timeAgo(a.lastOpenedAt)}</span>
                          {a.openCount > 1 && <span className="chip">{a.openCount} opens</span>}
                          {a.clickCount > 0 && (
                            <span className="chip click">{a.clickCount} click{a.clickCount > 1 ? 's' : ''}</span>
                          )}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="empty">
                  {loaded ? (
                    <>
                      <b>No opens yet</b>
                      Send a tracked email — activity will show up here.
                    </>
                  ) : (
                    'Loading…'
                  )}
                </div>
              ))}

            {!signedOut && clicks.length > 0 && (
              <>
                <div className="section">
                  Link clicks
                  <span className="section-count">{clicks.length}</span>
                </div>
                <ul className="list">
                  {clicks.map((c) => (
                    <li
                      className={`item${isFresh(c.lastClickedAt) ? ' fresh' : ''}`}
                      key={c.id}
                      onClick={() => openEmail(c.id)}
                      onKeyDown={(e) => e.key === 'Enter' && openEmail(c.id)}
                      role="button"
                      tabIndex={0}
                    >
                      <div className="avatar">{initial(c)}</div>
                      <div className="item-body">
                        <div className="who"><ClickLine item={c} /></div>
                        <div className="sub">{c.subject || '(no subject)'}</div>
                        <div className="meta-row">
                          <span className="time">{timeAgo(c.lastClickedAt)}</span>
                          <span className="chip click">{c.clickCount} click{c.clickCount > 1 ? 's' : ''}</span>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>

          <div className="foot">
            <label className="row">
              Track new emails by default
              <span className="switch">
                <input type="checkbox" checked={trackByDefault} onChange={(e) => setDefault(e.target.checked)} />
                <span className="slider" />
              </span>
            </label>
            <div className="foot-actions">
              <button className="btn ghost" onClick={() => setPrefsOpen(true)}>Notifications</button>
              <button className="linkbtn" onClick={() => chrome.storage.local.set({ showWidget: false })}>
                Hide button
              </button>
            </div>
            <div className="note">Opens are approximate — based on the tracking image loading.</div>
          </div>
        </div>
      )}

      {toastEl}

      <button className="launcher" onClick={toggleOpen} aria-label="Mailtix activity">
        <Logo width={34} rounded={false} />
        {unseen > 0 && !open && <span className="badge">{unseen > 9 ? '9+' : unseen}</span>}
      </button>

      {prefsOpen && <NotificationSettings welcome={welcome} onClose={closePrefs} />}
    </div>
  )
}
