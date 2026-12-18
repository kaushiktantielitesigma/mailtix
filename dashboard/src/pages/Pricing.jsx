import { useEffect, useState } from 'react'
import { getAuth, selectPlan } from '../services/api.js'
import { sendAuthToExtension } from '../services/extensionBridge.js'
import { navigate } from '../router.js'
import BrandHeader, { StepDots } from '../components/BrandHeader.jsx'
import { BILLING, COMPARE, PLAN_NOTE, PLANS, PRO_PRICES } from '../planData.js'

const DASHBOARD_URL = '/latest-activity'

const Cell = ({ v }) =>
  v === true ? <span className="yes">✓</span>
    : v === 'soon' ? <span className="soon">Soon</span>
    : <span className="no">–</span>

export default function Pricing() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [redirecting, setRedirecting] = useState(false)
  const authed = !!getAuth()?.token

  // Pricing is step 2: signing in (step 1) comes first.
  useEffect(() => {
    if (!authed) navigate('/getting-started', { replace: true })
  }, [authed])

  const startFree = async () => {
    setBusy(true)
    setError('')
    try {
      const auth = await selectPlan('free')
      sendAuthToExtension(auth, { welcome: true }) // extension can still show its welcome in Gmail when they open it
      setRedirecting(true)
      window.setTimeout(() => navigate(DASHBOARD_URL, { replace: true }), 600)
    } catch (err) {
      setError(err.status === 401 ? 'Your session expired. Please sign in again.' : err.message)
      setBusy(false)
    }
  }

  if (!authed) return null

  return (
    <div className="mk-page pricing-onboarding">
      <BrandHeader home={false} />
      <main className="mk-wide pricing-main">
        <StepDots step={2} />
        <header className="pricing-intro">
          <span className="pricing-eyebrow">YOUR MAILTIX PLAN</span>
          <h1 className="mk-title">Choose the plan that fits you</h1>
          <p className="pricing-lead">{PLAN_NOTE}</p>
        </header>

        {error && <div className="error pricing-error">{error}</div>}

        {redirecting ? (
          <div className="redirecting">
            <div className="spinner" />
            <b>You&apos;re all set! Opening your dashboard…</b>
            <button type="button" className="auth-link" onClick={() => navigate(DASHBOARD_URL, { replace: true })}>
              Click here if nothing happens
            </button>
          </div>
        ) : (
          <section className="plans pricing-grid" aria-label="Available plans">
            {PLANS.map((p) => (
              <article key={p.id} className={`plan pricing-card ${p.available ? 'pricing-card-available' : 'pricing-card-coming'}`}>
                <div className={`ribbon pricing-ribbon${p.available ? '' : ' coming'}`}>
                  {p.available ? 'Available now' : 'Coming soon'}
                </div>
                <div className="pricing-card-heading">
                  <h2>{p.name}</h2>
                  {p.id === 'free' && <span className="pricing-card-caption">No credit card needed</span>}
                </div>
                <div className="pricing-price">
                  <div className="price">
                    {p.price}
                    {p.id === 'pro' && <span className="price-unit">/mo</span>}
                  </div>
                  <div className="price-sub">
                    {p.id === 'pro'
                      ? `${PRO_PRICES.half.amount}/6 mo (save ${BILLING[1].save}) · ${PRO_PRICES.yearly.amount}/yr (save ${BILLING[2].save})`
                      : p.sub}
                  </div>
                </div>
                <p className="tagline">{p.tagline}</p>
                <button
                  type="button"
                  className={`btn wide pricing-cta${p.available ? ' available' : ''}`}
                  disabled={!p.available || busy}
                  onClick={p.available ? startFree : undefined}
                >
                  {p.available && busy ? 'Please wait…' : p.available ? p.cta : 'Pro checkout coming soon'}
                </button>
                {!p.available && <p className="pricing-card-note">You can start with Free and upgrade when Pro checkout is available.</p>}
                <ul>
                  {p.features.map((f) => (
                    <li key={f}>
                      <span className="yes" aria-hidden="true">✓</span>
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </section>
        )}

        <section className="pricing-compare-section" aria-labelledby="pricing-compare-title">
          <h2 className="mk-h2" id="pricing-compare-title">Compare plans</h2>
          <p className="pricing-compare-lead">See what’s included with each option.</p>
          <div className="compare pricing-compare">
          <table>
            <thead><tr><th>Feature</th><th>Free</th><th>Pro</th></tr></thead>
            <tbody>
              {COMPARE.map(([name, ...cells]) => (
                <tr key={name}><td>{name}</td>{cells.map((c, i) => (<td key={i} className="c"><Cell v={c} /></td>))}</tr>
              ))}
            </tbody>
          </table>
          </div>
          <p className="fine">“Open detected” is an approximate signal: images can be blocked, cached or preloaded by mail clients and scanners.</p>
        </section>
      </main>
    </div>
  )
}
