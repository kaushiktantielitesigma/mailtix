import { useEffect, useState } from 'react'
import { navigate } from '../router.js'
import { refreshSession } from '../services/api.js'
import { getExtensionSettings, setExtensionSettings } from '../services/extensionBridge.js'
import { getUiPrefs, setUiPrefs } from '../uiPrefs.js'
import { PLAN_NOTE, PLANS } from '../planData.js'
import { usePlan } from '../plan.js'

const HOURS = [6, 12, 24, 48, 72]
const DEFAULT_PREFS = { firstOpen: true, notOpened: false, notOpenedHours: 24, multipleOpens: false, reopened: false, linkClicks: true }
const TABS = [
  ['gmail', 'Gmail'],
  ['notifications', 'Notifications'],
  ['account', 'Account'],
  ['plan', 'Plan'],
]

function goPlans(e) {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return
  e.preventDefault()
  navigate('/pricing')
}

function AppearRow({ label, hint, checked, disabled, onChange, preview, extra, dim }) {
  return (
    <div className={`appear-row${dim ? ' off' : ''}`}>
      <span className="switch">
        <input type="checkbox" checked={checked} disabled={disabled} aria-label={label} onChange={(e) => onChange(e.target.checked)} />
        <span className="slider" />
      </span>
      <div className="toggle-copy">
        <span className="toggle-title">
          <b>{label}</b>
          {extra}
        </span>
        {hint && <span className="hint">{hint}</span>}
      </div>
      <div className="gpreview" aria-hidden="true">{preview}</div>
    </div>
  )
}

function ComposePreview({ on }) {
  return (
    <span className={`gp-pill${on ? ' on' : ''}`}>
      <span>✓✓</span> Mailtix <i />
    </span>
  )
}

function MarksPreview() {
  return (
    <span className="gp-row">
      <span className="gp-checks">✓✓</span>
      <span>Proposal <em>· 2 clicks</em></span>
    </span>
  )
}

function ButtonPreview() {
  return (
    <span className="gp-fab">
      <img src="/logo/extension_icon.png" alt="" width={28} height={28} />
    </span>
  )
}

function NoteCard({ title, line, tone = 'open' }) {
  return (
    <span className={`gp-card ${tone}`}>
      <i />
      <span>
        <b>{title}</b>
        <span>{line}</span>
      </span>
    </span>
  )
}

/** Same card as the open alert: name, count, first open, timeline. */
function OpenAlertCard() {
  return (
    <span className="gp-open">
      <b>Jordan Lee opened your email.</b>
      <span>Opened 2 times.</span>
      <span>First open 4 minutes after you sent it.</span>
      <em>See the timeline</em>
    </span>
  )
}

export default function Settings({ tab = 'gmail' }) {
  const [ui, setUi] = useState(getUiPrefs)
  const [ext, setExt] = useState(null)
  const [looking, setLooking] = useState(true)
  const plan = usePlan()
  const [checkoutNote, setCheckoutNote] = useState('')

  useEffect(() => {
    let gone = false
    getExtensionSettings().then((data) => {
      if (gone) return
      setLooking(false)
      if (data) {
        setExt({
          trackByDefault: data.trackByDefault !== false,
          showWidget: data.showWidget !== false,
          showComposeToggle: data.showComposeToggle !== false,
          showSentMarks: data.showSentMarks !== false,
          showGmailToast: data.showGmailToast !== false,
          notifPrefs: { ...DEFAULT_PREFS, ...data.notifPrefs },
        })
      }
    })
    return () => { gone = true }
  }, [])

  // After Whop redirect (?checkout=success), poll /me until plan flips to pro (webhook lag).
  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    const params = new URLSearchParams(window.location.search)
    if (params.get('checkout') !== 'success') return undefined
    setCheckoutNote('Checking payment with Whop…')
    let gone = false
    let tries = 0
    const tick = async () => {
      try {
        const next = await refreshSession()
        if (gone) return
        if (String(next?.plan || '').toLowerCase() === 'pro') {
          setCheckoutNote('You’re on Pro. Thanks for upgrading!')
          params.delete('checkout')
          const qs = params.toString()
          window.history.replaceState({}, '', `${window.location.pathname}${qs ? `?${qs}` : ''}`)
          return
        }
      } catch {
        /* keep polling */
      }
      tries += 1
      if (!gone && tries < 12) setTimeout(tick, 2500)
      else if (!gone) setCheckoutNote('Whop did not confirm this payment, so your plan was not changed.')
    }
    tick()
    return () => { gone = true }
  }, [])

  const setUiFlag = (key, value) => setUi(setUiPrefs({ [key]: value }))

  const saveExt = async (patch) => {
    const prev = ext
    setExt((current) => ({ ...current, ...patch, notifPrefs: patch.notifPrefs || current.notifPrefs }))
    const saved = await setExtensionSettings(patch)
    if (!saved) setExt(prev)
    else {
      setExt({
        trackByDefault: saved.trackByDefault !== false,
        showWidget: saved.showWidget !== false,
        showComposeToggle: saved.showComposeToggle !== false,
        showSentMarks: saved.showSentMarks !== false,
        showGmailToast: saved.showGmailToast !== false,
        notifPrefs: { ...DEFAULT_PREFS, ...saved.notifPrefs },
      })
    }
  }

  const setPref = (key, value) => saveExt({ notifPrefs: { ...ext.notifPrefs, [key]: value } })
  const locked = looking || !ext
  const on = (key) => !!ext && ext[key] !== false
  const dim = (checked) => !!ext && !checked
  const section = TABS.some(([id]) => id === tab) ? tab : 'gmail'
  const currentPlan = plan || 'free'
  const activePlan = PLANS.find((p) => p.id === currentPlan) || PLANS[0]

  return (
    <div className="settings-layout">
      <nav className="settings-nav" aria-label="Settings sections">
        {TABS.map(([id, label]) => (
          <a
            key={id}
            href={id === 'gmail' ? '/settings' : `/settings/${id}`}
            className={`${section === id ? 'active' : ''}${id === 'plan' ? ' plan-link' : ''}`}
            aria-current={section === id ? 'page' : undefined}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return
              e.preventDefault()
              navigate(id === 'gmail' ? '/settings' : `/settings/${id}`)
            }}
          >
            {label}
            {id === 'plan' && <span className="plan-chip">{currentPlan === 'free' ? 'Free' : currentPlan}</span>}
          </a>
        ))}
      </nav>

      {section === 'gmail' && (
        <section className="appear">
          <h2>What Mailtix shows in Gmail</h2>
          <p className="muted small">Turn a row off to hide that piece inside Gmail. The preview on the right is what the switch controls.</p>
          {looking && <p className="muted small">Checking the extension…</p>}
          {!looking && !ext && <p className="note">The Mailtix extension is not active on this page, so these switches cannot change Gmail yet. Reload the extension, then refresh.</p>}
          <AppearRow
            label="Compose window: Mailtix switch"
            hint="One switch next to Send in Gmail. Off hides it; new emails then follow the start setting."
            checked={on('showComposeToggle')}
            disabled={locked}
            dim={dim(on('showComposeToggle'))}
            onChange={(v) => saveExt({ showComposeToggle: v })}
            extra={(
              <label className="compose-start">
                Start
                <select
                  aria-label="New emails start tracked or off"
                  value={on('trackByDefault') ? 'on' : 'off'}
                  disabled={locked}
                  onChange={(e) => saveExt({ trackByDefault: e.target.value === 'on' })}
                >
                  <option value="on">tracked</option>
                  <option value="off">off</option>
                </select>
              </label>
            )}
            preview={<ComposePreview on={on('showComposeToggle') ? on('trackByDefault') : false} />}
          />
          <AppearRow
            label="Sent folder: open marks"
            hint="The ✓ and blue ✓✓, plus the click count, on each tracked row in Sent."
            checked={on('showSentMarks')}
            disabled={locked}
            dim={dim(on('showSentMarks'))}
            onChange={(v) => saveExt({ showSentMarks: v })}
            preview={<MarksPreview />}
          />
          <AppearRow
            label="Floating Mailtix button"
            hint="The button in the corner of Gmail that opens your latest activity."
            checked={on('showWidget')}
            disabled={locked}
            dim={dim(on('showWidget'))}
            onChange={(v) => saveExt({ showWidget: v })}
            preview={<ButtonPreview />}
          />
          <AppearRow
            label="Open alert inside Gmail"
            hint="The small card that appears in Gmail when an open or a first click is detected."
            checked={on('showGmailToast')}
            disabled={locked}
            dim={dim(on('showGmailToast'))}
            onChange={(v) => saveExt({ showGmailToast: v })}
            preview={<OpenAlertCard />}
          />
        </section>
      )}

      {section === 'notifications' && (
        <section className="appear">
          <h2>What Chrome tells you about an email</h2>
          <p className="muted small">These are the desktop alerts, not something drawn inside the email. Each one fires once per email.</p>
          {!looking && !ext && <p className="note">Reload the Mailtix extension, then refresh this page, to change these.</p>}
          <AppearRow
            label="First open"
            hint="When an email’s tracking image is requested for the first time."
            checked={!!ext?.notifPrefs.firstOpen}
            disabled={locked}
            dim={!!ext && !ext.notifPrefs.firstOpen}
            onChange={(v) => setPref('firstOpen', v)}
            preview={<OpenAlertCard />}
          />
          <AppearRow
            label="Not opened yet"
            hint="When no open has been detected after the time you choose."
            checked={!!ext?.notifPrefs.notOpened}
            disabled={locked}
            dim={!!ext && !ext.notifPrefs.notOpened}
            onChange={(v) => setPref('notOpened', v)}
            extra={(
              <select
                aria-label="Hours before a not-opened notification"
                value={ext?.notifPrefs.notOpenedHours ?? 24}
                disabled={locked || !ext?.notifPrefs.notOpened}
                onChange={(e) => setPref('notOpenedHours', Number(e.target.value))}
              >
                {HOURS.map((h) => <option key={h} value={h}>{h}h</option>)}
              </select>
            )}
            preview={<NoteCard tone="wait" title="Not opened yet" line="No open after 24h" />}
          />
          <AppearRow
            label="Opened several times"
            hint="When the same email reaches 3 open signals."
            checked={!!ext?.notifPrefs.multipleOpens}
            disabled={locked}
            dim={!!ext && !ext.notifPrefs.multipleOpens}
            onChange={(v) => setPref('multipleOpens', v)}
            preview={<NoteCard title="Opened multiple times" line="3 open signals" />}
          />
          <AppearRow
            label="Opened again after a long gap"
            hint="When an email is opened again more than 24 hours later."
            checked={!!ext?.notifPrefs.reopened}
            disabled={locked}
            dim={!!ext && !ext.notifPrefs.reopened}
            onChange={(v) => setPref('reopened', v)}
            preview={<NoteCard title="Opened again" line="Reopened after 24h" />}
          />
          <AppearRow
            label="First link click"
            hint="When a tracked link in the email is clicked for the first time."
            checked={!!ext?.notifPrefs.linkClicks}
            disabled={locked}
            dim={!!ext && !ext.notifPrefs.linkClicks}
            onChange={(v) => setPref('linkClicks', v)}
            preview={<NoteCard tone="click" title="Link clicked" line="First click in “Proposal”" />}
          />
        </section>
      )}

      {section === 'account' && (
        <section className="appear">
          <h2>This browser</h2>
          <p className="muted small">These do not change anything inside Gmail.</p>
          <AppearRow
            label="Ask before signing out"
            hint="Shows a confirmation so a mis-click does not end your session."
            checked={ui.confirmSignOut}
            dim={!ui.confirmSignOut}
            onChange={(v) => setUiFlag('confirmSignOut', v)}
            preview={<NoteCard tone="account" title="Sign out?" line="Confirm before leaving" />}
          />
          <AppearRow
            label="Show the open-signal note"
            hint="The reminder at the top of each dashboard page."
            checked={ui.showSignalNote}
            dim={!ui.showSignalNote}
            onChange={(v) => setUiFlag('showSignalNote', v)}
            preview={<span className="gp-note">Open detected is approximate</span>}
          />
        </section>
      )}

      {section === 'plan' && (
        <section className="appear plan-settings">
          <header className="plan-summary-head">
            <h2>Your plan</h2>
            <p className="muted small">You’re on {activePlan.name}. Here’s what’s included.</p>
          </header>

          <div className="plan-current-card">
            <div className="plan-current-top">
              <span className="plan-current-badge">Current plan</span>
              <h3>{activePlan.name}</h3>
              <p className="plan-current-price">
                <strong>{activePlan.price}</strong>
                <span>{activePlan.sub}</span>
              </p>
              <p className="plan-current-tagline">{activePlan.tagline}</p>
            </div>

            <div className="plan-includes-block">
              <h4 className="plan-includes-title">Included in your plan</h4>
              <ul className="plan-includes">
                {activePlan.features.map((f) => (
                  <li key={f}>
                    <span className="yes" aria-hidden="true">✓</span>
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="plan-current-actions">
              <a href="/pricing" className="btn plan-update-btn" onClick={goPlans}>
                {currentPlan === 'pro' ? 'Change billing' : 'Upgrade to Pro'}
              </a>
              {checkoutNote && (
                <p className="muted small" style={{ color: '#0f766e' }}>{checkoutNote}</p>
              )}
              <p className="muted small">{PLAN_NOTE}</p>
            </div>
          </div>
        </section>
      )}
    </div>
  )
}
