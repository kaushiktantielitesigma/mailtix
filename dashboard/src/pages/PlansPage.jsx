import { useEffect, useState } from 'react'
import { fetchBillingStatus, getAuth, selectPlan, startProCheckout } from '../services/api.js'
import { navigate } from '../router.js'
import { SiteHeader } from '../components/SiteChrome.jsx'
import { BILLING, COMPARE, PLAN_NOTE, PLANS, proPriceFor } from '../planData.js'
import { usePlan } from '../plan.js'
import { sendAuthToExtension } from '../services/extensionBridge.js'

const START = '/getting-started'
const DASH = '/latest-activity'
const LOGIN = '/login'

function go(path) {
  return (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return
    e.preventDefault()
    navigate(path)
  }
}

const Cell = ({ v }) =>
  v === true ? <span className="pp-yes">✓</span>
    : v === 'soon' ? <span className="pp-soon">Soon</span>
    : <span className="pp-no">–</span>

export default function PlansPage() {
  const auth = getAuth()
  const current = usePlan()
  const signedIn = !!auth?.token
  const [billing, setBilling] = useState('yearly')
  const [whopOn, setWhopOn] = useState(false)
  const [periods, setPeriods] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    document.title = 'Plans & pricing — Mailtix'
    fetchBillingStatus()
      .then((s) => {
        setWhopOn(!!s.configured)
        setPeriods(s.periods || [])
        if (s.periods?.includes('yearly')) setBilling('yearly')
        else if (s.periods?.length) setBilling(s.periods[0])
      })
      .catch(() => setWhopOn(false))
    return () => { document.title = 'Mailtix' }
  }, [])

  const checkout = async () => {
    setError('')
    if (!signedIn) {
      navigate(LOGIN)
      return
    }
    if (!whopOn) {
      setError('Pro checkout is not live yet. Paste WHOP_CHECKOUT_* links in server .env and restart.')
      return
    }
    setBusy(true)
    try {
      const { purchaseUrl } = await startProCheckout(billing)
      window.location.assign(purchaseUrl)
    } catch (e) {
      setError(e.message || 'Checkout failed')
      setBusy(false)
    }
  }

  const startFree = async () => {
    if (!signedIn) {
      navigate(START)
      return
    }
    if (auth.onboarded) {
      navigate(DASH)
      return
    }
    setError('')
    setBusy(true)
    try {
      const next = await selectPlan('free')
      sendAuthToExtension(next, { welcome: true })
      navigate(DASH, { replace: true })
    } catch (e) {
      setError(e.message || 'Could not activate the Free plan')
      setBusy(false)
    }
  }

  const period = BILLING.find((b) => b.id === billing) || BILLING[2]
  const pro = proPriceFor(billing)

  return (
    <div className="pp">
      <SiteHeader active="plans" />

      <section className="pp-hero">
        <div className="pp-hero-grid" aria-hidden="true" />
        <div className="pp-shell">
          <h1>Plans &amp; pricing</h1>
          <p className="pp-lead">{PLAN_NOTE}</p>
        </div>
      </section>

      <div className="pp-shell pp-billing-wrap">
        <div className="pp-billing" role="group" aria-label="Billing period">
          {BILLING.map((b) => (
            <button
              key={b.id}
              type="button"
              className={billing === b.id ? 'on' : ''}
              onClick={() => setBilling(b.id)}
              disabled={whopOn && periods.length > 0 && !periods.includes(b.id)}
            >
              {b.label}
              {b.save ? <em>Save {b.save}</em> : null}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="pp-shell pp-err">{error}</p>}

      <section className="pp-shell pp-cards">
        {PLANS.map((p) => {
          const mine = signedIn && auth.onboarded && p.id === current
          const isPro = p.id === 'pro'
          const live = isPro ? whopOn : p.available
          const priceMain = isPro ? pro.amount : p.price
          const priceUnit = isPro ? period.suffix : ''
          const hint = isPro
            ? (billing === 'yearly' ? 'Best value · billed yearly' : billing === 'half' ? 'Billed every 6 months' : 'Billed monthly')
            : p.sub
          return (
            <article key={p.id} className={`pp-card${isPro ? ' featured' : ''}${mine ? ' mine' : ''}${live && isPro ? ' live' : ''}`}>
              <div className={`pp-badge${mine ? ' mine' : ''}${!live && isPro ? ' soon' : ''}`}>
                {mine ? 'Your plan' : live ? 'Available now' : 'Coming soon'}
              </div>
              <h2>{p.name}</h2>
              <div className="pp-price-block">
                {isPro && pro.full ? <s className="pp-price-full">{pro.full}</s> : null}
                <p className="pp-price">
                  {priceMain}
                  {priceUnit ? <span className="pp-price-unit">{priceUnit}</span> : null}
                </p>
                <p className="pp-sub">{hint}</p>
              </div>
              <p className="pp-tag">{p.tagline}</p>
              <div className="pp-cta">
                {mine ? (
                  <span className="pp-btn ghost block">Current plan</span>
                ) : isPro ? (
                  <button type="button" className="pp-btn block" disabled={busy || (!whopOn && signedIn)} onClick={checkout}>
                    {!signedIn ? 'Log in to upgrade' : busy ? 'Redirecting…' : whopOn ? `Get Pro — ${pro.amount}` : 'Checkout coming soon'}
                  </button>
                ) : signedIn && !auth.onboarded ? (
                  <button type="button" className="pp-btn block" disabled={busy} onClick={startFree}>
                    {busy ? 'Setting up your account…' : p.cta}
                  </button>
                ) : (
                  <a
                    href={signedIn ? DASH : START}
                    className="pp-btn block"
                    onClick={go(signedIn ? DASH : START)}
                  >
                    {signedIn ? 'Go to dashboard' : p.cta}
                  </a>
                )}
              </div>
              <ul>
                {p.features.map((f) => (
                  <li key={f}>
                    <span className="pp-yes">✓</span>
                    {f}
                  </li>
                ))}
              </ul>
              {!!p.limitations?.length && (
                <ul className="pp-limits">
                  {p.limitations.map((f) => (
                    <li key={f} className="dim">
                      <span className="pp-no">–</span>
                      {f}
                    </li>
                  ))}
                </ul>
              )}
            </article>
          )
        })}
      </section>

      <section className="pp-shell pp-compare-wrap">
        <h2>Compare at a glance</h2>
        <p className="pp-compare-lead">Free vs Pro — open detection on Free; who / counts / links on Pro.</p>
        <div className="pp-compare">
          <table>
            <thead>
              <tr>
                <th>Feature</th>
                <th>Free</th>
                <th>Pro</th>
              </tr>
            </thead>
            <tbody>
              {COMPARE.map(([name, ...cells]) => (
                <tr key={name}>
                  <td>{name}</td>
                  {cells.map((c, i) => (
                    <td key={i} className="c"><Cell v={c} /></td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="pp-shell pp-finale">
        <h2>Ready to track opens in Gmail?</h2>
        <p>Free includes open detection, Sent marks, alerts, and the dashboard. No card needed.</p>
        {signedIn ? (
          <a href={DASH} className="pp-btn" onClick={go(DASH)}>Go to dashboard</a>
        ) : (
          <a href={START} className="pp-btn" onClick={go(START)}>Add to Gmail — it’s free</a>
        )}
      </section>

      <footer className="pp-foot">
        <div className="pp-shell pp-foot-inner">
          <span>© {new Date().getFullYear()} Mailtix</span>
          <a href="/about" onClick={go('/about')}>About us</a>
          <a href="/privacy" onClick={go('/privacy')}>Privacy policy</a>
          <a href="/contact" onClick={go('/contact')}>Contact us</a>
          <a href={signedIn ? DASH : '/'} onClick={go(signedIn ? DASH : '/')}>
            {signedIn ? 'Dashboard' : 'Home'}
          </a>
          {signedIn && (
            <a href="/settings/plan" onClick={go('/settings/plan')}>Settings → Plan</a>
          )}
        </div>
      </footer>
    </div>
  )
}
