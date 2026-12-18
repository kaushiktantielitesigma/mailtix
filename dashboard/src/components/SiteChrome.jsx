import { useState } from 'react'
import { navigate } from '../router.js'
import BrandLogo from './BrandLogo.jsx'
import { getAuth, subscribeNewsletter } from '../services/api.js'

const START = '/getting-started'

export function go(path) {
  return (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return
    e.preventDefault()
    navigate(path)
  }
}

const COMPANY = [
  { id: 'about', href: '/about', label: 'About', long: 'About us' },
  { id: 'privacy', href: '/privacy', label: 'Privacy', long: 'Privacy policy' },
  { id: 'contact', href: '/contact', label: 'Contact', long: 'Contact us' },
]

function CompanyLinks({ active, long = false }) {
  return COMPANY.map((item) => (
    <a
      key={item.id}
      href={item.href}
      className={active === item.id ? 'is-current' : undefined}
      aria-current={active === item.id ? 'page' : undefined}
      onClick={go(item.href)}
    >
      {long ? item.long : item.label}
    </a>
  ))
}

export function SiteHeader({ active, home = true, right }) {
  const signedIn = !!getAuth()?.token
  const homePath = signedIn ? '/latest-activity' : '/'
  const brandHref = home ? homePath : undefined
  const action = right || (!signedIn && (
    <a href="/login" className="lp-btn lp-btn-sm" onClick={go('/login')}>Log in</a>
  ))

  return (
    <header className="lp-nav">
      <div className="lp-shell lp-nav-inner">
        <a href={brandHref} className="lp-brand" onClick={home ? go(homePath) : (e) => e.preventDefault()}>
          <BrandLogo variant="full" size="md" />
        </a>
        <nav className="lp-nav-links" aria-label="Primary">
          <CompanyLinks active={active} />
          <a href="/pricing" className={active === 'plans' ? 'is-current' : undefined} aria-current={active === 'plans' ? 'page' : undefined} onClick={go('/pricing')}>Pricing</a>
          {!right && signedIn && (
            <a href="/latest-activity" className="lp-nav-login" onClick={go('/latest-activity')}>Dashboard</a>
          )}
        </nav>
        {action && <div className="lp-nav-cta">{action}</div>}
      </div>
      <nav className="lp-nav-sub lp-shell" aria-label="Company">
        <CompanyLinks active={active} />
        <a href="/pricing" className={active === 'plans' ? 'is-current' : undefined} aria-current={active === 'plans' ? 'page' : undefined} onClick={go('/pricing')}>Pricing</a>
        {!right && signedIn && (
          <a href="/latest-activity" onClick={go('/latest-activity')}>Dashboard</a>
        )}
      </nav>
    </header>
  )
}

export function SiteFooter() {
  const signedIn = !!getAuth()?.token
  const home = signedIn ? '/latest-activity' : '/'
  const [news, setNews] = useState({ status: 'idle', message: '' })

  return (
    <footer className="lp-foot">
      <div className="lp-shell lp-foot-grid">
        <div className="lp-foot-brand-col">
          <a href={home} className="lp-brand" onClick={go(home)}>
            <BrandLogo variant="full" size="md" tone="dark" className="lp-foot-logo" />
          </a>
          <p>Track opens and clicks from Gmail — without reading your mailbox.</p>
        </div>
        <div>
          <h4>Company</h4>
          <CompanyLinks long />
        </div>
        <div>
          <h4>Account</h4>
          <a href="/pricing" onClick={go('/pricing')}>Plans &amp; pricing</a>
          {signedIn ? (
            <a href="/latest-activity" onClick={go('/latest-activity')}>Dashboard</a>
          ) : (
            <a href="/login" onClick={go('/login')}>Log in</a>
          )}
          <a href={START} onClick={go(START)}>Get started free</a>
        </div>
        <div className="lp-foot-news">
          <h4>Stay in the loop</h4>
          <p className="lp-foot-news-copy">Product updates — no spam.</p>
          {news.status === 'done' ? (
            <p className="lp-news-msg" role="status">{news.message}</p>
          ) : (
            <form
              className="lp-news"
              onSubmit={async (e) => {
                e.preventDefault()
                const email = String(new FormData(e.currentTarget).get('email') || '')
                setNews({ status: 'saving', message: '' })
                try {
                  const data = await subscribeNewsletter(email)
                  setNews({
                    status: 'done',
                    message: data.already
                      ? 'This email is already on the list.'
                      : 'You’re on the list. We’ll send product updates only.',
                  })
                } catch (err) {
                  setNews({ status: 'error', message: err.message || 'Could not save that email. Try again.' })
                }
              }}
            >
              <input type="email" name="email" placeholder="Enter your email" required aria-label="Email" disabled={news.status === 'saving'} />
              <button type="submit" aria-label="Subscribe" disabled={news.status === 'saving'}>→</button>
            </form>
          )}
          {news.status === 'error' ? <p className="lp-news-msg error" role="alert">{news.message}</p> : null}
        </div>
      </div>
      <div className="lp-foot-bottom">
        <div className="lp-shell lp-foot-bottom-inner">
          <p>© {new Date().getFullYear()} Mailtix</p>
          <nav className="lp-foot-legal" aria-label="Company">
            <CompanyLinks long />
          </nav>
          <p className="lp-fine">Open detection is approximate. Disclose tracking when required.</p>
        </div>
      </div>
      <div className="lp-gmail-wave" aria-hidden="true" />
    </footer>
  )
}
