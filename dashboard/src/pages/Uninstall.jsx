import { useEffect, useState } from 'react'
import LegalLayout from '../components/LegalLayout.jsx'
import { go } from '../components/SiteChrome.jsx'
import { sendUninstallFeedback } from '../services/api.js'

const REASONS = [
  'I only needed it once',
  'Too many permissions',
  'Did not work as expected',
  'Found another tool',
  'Other',
]

function ChromeIcon() {
  return (
    <svg className="lp-chrome-ico" viewBox="0 0 48 48" aria-hidden="true">
      <defs>
        <clipPath id="uninstall-chrome-clip">
          <circle cx="24" cy="24" r="20" />
        </clipPath>
      </defs>
      <g clipPath="url(#uninstall-chrome-clip)">
        <path fill="#EA4335" d="M24 24L4.95 13A22 22 0 0 1 43.05 13Z" />
        <path fill="#FBBC05" d="M24 24L43.05 13A22 22 0 0 1 24 46Z" />
        <path fill="#34A853" d="M24 24L24 46A22 22 0 0 1 4.95 13Z" />
        <circle cx="24" cy="24" r="10" fill="#fff" />
        <circle cx="24" cy="24" r="7.5" fill="#4285F4" />
      </g>
    </svg>
  )
}

function userBadge(email) {
  const local = String(email || '').split('@')[0] || 'User'
  const parts = local.split(/[._-]+/).filter(Boolean)
  const name = parts[0] ? parts[0].charAt(0).toUpperCase() + parts[0].slice(1) : 'User'
  const initials = parts.length >= 2
    ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
    : local.slice(0, 2).toUpperCase()
  return { name, initials }
}

export default function Uninstall({ auth, onSignOut }) {
  const [form, setForm] = useState({
    reason: '',
    email: auth?.email || '',
    note: '',
    website: '',
  })
  const [status, setStatus] = useState('idle')
  const [error, setError] = useState('')

  useEffect(() => {
    setForm((cur) => (cur.email ? cur : { ...cur, email: auth?.email || '' }))
  }, [auth?.email])

  const set = (key) => (e) => setForm((cur) => ({ ...cur, [key]: e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    if (!form.reason) {
      setError('Please select a reason before sending feedback.')
      return
    }
    setError('')
    setStatus('saving')
    try {
      await sendUninstallFeedback({
        reason: form.reason,
        email: form.email.trim() || undefined,
        note: form.note.trim() || undefined,
        website: form.website,
      })
      setStatus('done')
      setForm({ reason: '', email: auth?.email || '', note: '', website: '' })
    } catch (err) {
      setStatus('idle')
      setError(err.message || 'Could not send feedback. Try again.')
    }
  }

  const signedIn = !!auth?.token
  const badge = signedIn ? userBadge(auth.email) : null
  const planLabel = auth?.plan === 'pro' ? 'Pro' : 'Free'

  const headerRight = (
    <div className="uninstall-nav-actions">
      {signedIn ? (
        <>
          <a
            href="/latest-activity"
            className="uninstall-user-pill"
            onClick={go('/latest-activity')}
            title={auth.email}
          >
            <span className="uninstall-user-avatar" aria-hidden="true">{badge.initials}</span>
            <span className="uninstall-user-meta">
              <span className="uninstall-user-name">{badge.name}</span>
              <span className={`uninstall-user-plan ${auth?.plan === 'pro' ? 'is-pro' : ''}`}>{planLabel}</span>
            </span>
          </a>
          <button type="button" className="uninstall-pill-btn" onClick={onSignOut}>
            Sign out
          </button>
        </>
      ) : (
        <a href="/login" className="uninstall-pill-btn" onClick={go('/login')}>
          Sign in
        </a>
      )}
      <a href="/getting-started" className="lp-btn lp-btn-sm uninstall-chrome-btn" onClick={go('/getting-started')}>
        <ChromeIcon />
        Add to Chrome
      </a>
    </div>
  )

  return (
    <LegalLayout
      active=""
      kicker="Mailtix"
      title="Sorry to see you go"
      lead="A short note helps us make Mailtix better. This does not reconnect the extension."
      wrapClassName="uninstall-wrap"
      headerRight={headerRight}
    >
      <section className="legal-card uninstall-card">
        {status === 'done' ? (
          <p className="legal-success" role="status">
            Thanks for sharing your feedback. We’ll use it to make Mailtix better.
          </p>
        ) : (
          <form className="legal-form" onSubmit={submit}>
            <fieldset className="uninstall-reasons">
              <legend className="uninstall-legend">Why did you uninstall Mailtix?</legend>
              {REASONS.map((reason) => (
                <label key={reason} className="uninstall-radio">
                  <input
                    type="radio"
                    name="reason"
                    value={reason}
                    checked={form.reason === reason}
                    onChange={set('reason')}
                  />
                  <span>{reason}</span>
                </label>
              ))}
            </fieldset>

            <label>
              Email (optional)
              <input
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@email.com"
                value={form.email}
                onChange={set('email')}
                maxLength={254}
              />
            </label>

            <label>
              Anything else? (optional)
              <textarea
                name="note"
                value={form.note}
                onChange={set('note')}
                maxLength={2000}
              />
            </label>

            <label className="legal-hp" aria-hidden="true">
              Website
              <input name="website" tabIndex={-1} autoComplete="off" value={form.website} onChange={set('website')} />
            </label>

            {error ? <p className="legal-error" role="alert">{error}</p> : null}

            <button type="submit" className="lp-btn uninstall-submit" disabled={status === 'saving'}>
              {status === 'saving' ? 'Sending…' : 'Send feedback'}
            </button>
          </form>
        )}
      </section>
    </LegalLayout>
  )
}
