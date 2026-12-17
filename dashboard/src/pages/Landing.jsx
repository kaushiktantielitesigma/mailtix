import { useEffect, useRef, useState } from 'react'
import { navigate } from '../router.js'
import BrandLogo from '../components/BrandLogo.jsx'
import { BILLING, PLAN_NOTE, PLANS, proPriceFor } from '../planData.js'
import { subscribeNewsletter } from '../services/api.js'

const START = '/getting-started'
const HERO_LAPTOP = '/images/Gmail_Email_Analytics_Dashboard.png'
const HERO_CARD = '/images/hero-gmail-card.png?v=3'
const HERO_WAVE = '/images/Blue_Wave_Background.png'

/** Google Chrome logo — `clipId` must be unique when more than one is on the page. */
function ChromeIcon({ clipId, className = 'lp-chrome-ico' }) {
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden="true">
      <defs>
        <clipPath id={clipId}>
          <circle cx="24" cy="24" r="20" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <path fill="#EA4335" d="M24 24L4.95 13A22 22 0 0 1 43.05 13Z" />
        <path fill="#FBBC05" d="M24 24L43.05 13A22 22 0 0 1 24 46Z" />
        <path fill="#34A853" d="M24 24L24 46A22 22 0 0 1 4.95 13Z" />
        <circle cx="24" cy="24" r="10" fill="#fff" />
        <circle cx="24" cy="24" r="7.5" fill="#4285F4" />
      </g>
    </svg>
  )
}

const FEATURE_TABS = [
  { id: 'tracking', label: 'Email Tracking', icon: 'mail' },
  { id: 'links', label: 'Link Tracking', icon: 'link' },
  { id: 'notif', label: 'Manage Notification', icon: 'bell' },
  { id: 'secure', label: 'Secure Sharing', icon: 'lock' },
  { id: 'analytics', label: 'Analytics', icon: 'chart' },
]

const FEATURE_DETAIL = {
  tracking: {
    tag: 'Email Tracking',
    title: 'Know when your emails are read',
    body: 'Get real-time read receipts, so you always know when your emails are opened.',
    bullets: ['Real-time email opens', 'Multiple recipient tracking', 'Simple read & unread indicators'],
  },
  links: {
    tag: 'Link Tracking',
    title: 'See which links get clicked',
    body: 'Track clicks on links in your emails so you know what recipients care about.',
    bullets: ['Click counts per email', 'Pro plan feature', 'Clear activity in the dashboard'],
  },
  notif: {
    tag: 'Notifications',
    title: 'Stay notified, your way',
    body: 'Desktop and in-Gmail alerts when opens or clicks happen — tuned to your preferences.',
    bullets: ['First-open alerts', 'Re-open & multi-open options', 'Link-click notifications'],
  },
  secure: {
    tag: 'Secure Sharing',
    title: 'Tracking that stays in your control',
    body: 'No mailbox read access. You choose which emails to track, one send at a time.',
    bullets: ['Per-email tracking switch', 'No message bodies stored', 'Google sign-in only'],
  },
  analytics: {
    tag: 'Analytics',
    title: 'Understand your outreach',
    body: 'Dashboard activity, contacts, and performance views built around your tracked sends.',
    bullets: ['Latest activity feed', 'Email tracking list', 'My performance overview'],
  },
}

const MORE = [
  { title: 'Email Tracking', body: 'Know when emails are opened', icon: 'mail' },
  { title: 'Link Tracking', body: 'Track clicks on your links', icon: 'link' },
  { title: 'Manage Notification', body: 'Stay updated with real-time alerts', icon: 'bell' },
  { title: 'Secure Sharing', body: 'Share emails & files safely', icon: 'lock' },
  { title: 'Analytics', body: 'Measure performance with clear insights', icon: 'chart' },
]

const QUOTES = [
  {
    name: 'Sam Rivera',
    role: 'Sales Lead',
    text: 'Mailtix tells me when a prospect actually looked at my email. Follow-ups are no longer guesswork.',
  },
  {
    name: 'Alex Carter',
    role: 'Founder',
    text: 'The ✓✓ marks in Gmail are simple and clear. I finally know which intros need a nudge.',
  },
  {
    name: 'Jordan Lee',
    role: 'Account Executive',
    text: 'Notifications keep me in flow without leaving Gmail. It shaved hours off my week.',
  },
  {
    name: 'Riley Brooks',
    role: 'Customer Success',
    text: 'Our team shares one Gmail account. The seen ticks show who already opened a follow-up before anyone replies.',
  },
  {
    name: 'Casey Nguyen',
    role: 'Client Partner',
    text: 'I open the dashboard before a client call. If they opened the note twice, I start with that thread.',
  },
  {
    name: 'Morgan Ellis',
    role: 'Talent Lead',
    text: 'Group emails used to be a black box. Now I can see which candidate actually opened the message.',
  },
]

function QuoteCarousel() {
  const n = QUOTES.length
  // Three copies so a slide off either end can keep moving, then snap back to the middle copy.
  const track = [0, 1, 2].flatMap((copy) => QUOTES.map((q) => ({ ...q, key: `${copy}-${q.name}` })))
  const [index, setIndex] = useState(n)
  const [per, setPer] = useState(3)
  const [paused, setPaused] = useState(false)
  const [dragX, setDragX] = useState(0)
  const [dragging, setDragging] = useState(false)
  const [animate, setAnimate] = useState(true)
  const drag = useRef(null)
  const logical = ((index % n) + n) % n
  const pages = Math.max(1, Math.ceil(n / per))
  const page = Math.floor(logical / per) % pages

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 980px)')
    const apply = () => setPer(mq.matches ? 1 : 3)
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [])

  useEffect(() => {
    if (paused) return undefined
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    const id = setInterval(() => setIndex((i) => i + 1), 5000)
    return () => clearInterval(id)
  }, [paused])

  useEffect(() => {
    if (animate) return undefined
    let second
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => setAnimate(true))
    })
    return () => {
      cancelAnimationFrame(first)
      if (second) cancelAnimationFrame(second)
    }
  }, [animate])

  const snapIfNeeded = (i) => {
    const pos = ((i % n) + n) % n
    const normalized = n + pos
    if (i === normalized) return
    setAnimate(false)
    setIndex(normalized)
  }

  useEffect(() => {
    if (dragging) return
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    snapIfNeeded(index)
  })

  const onTransitionEnd = (e) => {
    if (e.target !== e.currentTarget || e.propertyName !== 'transform' || dragging) return
    snapIfNeeded(index)
  }

  const goTo = (target) => {
    setAnimate(true)
    setIndex((i) => {
      const current = ((i % n) + n) % n
      let delta = target - current
      if (delta > n / 2) delta -= n
      if (delta < -n / 2) delta += n
      return i + delta
    })
  }

  const onPointerDown = (e) => {
    if (e.button !== 0) return
    drag.current = { x: e.clientX, id: e.pointerId }
    setDragging(true)
    setPaused(true)
    e.preventDefault()
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* pointer already gone */ }
  }
  const onPointerMove = (e) => {
    if (!drag.current || drag.current.id !== e.pointerId) return
    setDragX(e.clientX - drag.current.x)
  }
  const onPointerUp = (e) => {
    if (!drag.current || drag.current.id !== e.pointerId) return
    const dx = e.clientX - drag.current.x
    drag.current = null
    setDragging(false)
    setDragX(0)
    if (dx <= -48) {
      setAnimate(true)
      setIndex((i) => i + 1)
    } else if (dx >= 48) {
      setAnimate(true)
      setIndex((i) => i - 1)
    }
  }

  return (
    <div
      className="lp-quote-carousel"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div
        className={`lp-quote-viewport${dragging ? ' dragging' : ''}`}
        style={{ '--quote-per': per }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <div
          className={`lp-quotes${animate ? '' : ' no-anim'}`}
          onTransitionEnd={onTransitionEnd}
          style={{
            transform: `translateX(calc(-${index} * ((100% + var(--quote-gap)) / var(--quote-per)) + ${dragX}px))`,
          }}
        >
          {track.map((q) => (
            <blockquote key={q.key}>
              <p>“{q.text}”</p>
              <footer>
                <span className="lp-avatar" aria-hidden="true">{q.name[0]}</span>
                <div>
                  <b>{q.name}</b>
                  <small>{q.role}</small>
                </div>
              </footer>
            </blockquote>
          ))}
        </div>
      </div>
      <div className="lp-quote-nav">
        <div className="lp-quote-dots" role="tablist" aria-label="Testimonial pages">
          {Array.from({ length: pages }, (_, i) => (
            <button
              key={i}
              type="button"
              role="tab"
              className={i === page ? 'on' : ''}
              aria-label={`Testimonial page ${i + 1} of ${pages}`}
              aria-selected={i === page}
              onClick={() => goTo(i * per)}
            />
          ))}
        </div>
      </div>
    </div>
  )
}

function go(path) {
  return (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return
    e.preventDefault()
    navigate(path)
  }
}

export default function Landing() {
  const [tab, setTab] = useState('tracking')
  const [billing, setBilling] = useState('yearly')
  const [news, setNews] = useState({ status: 'idle', message: '' })
  const detail = FEATURE_DETAIL[tab]

  useEffect(() => {
    document.title = 'Mailtix — Track, Automate & Get More from Gmail'
    return () => { document.title = 'Mailtix' }
  }, [])

  useEffect(() => {
    const els = document.querySelectorAll('.lp-reveal')
    if (!('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('in'))
      return undefined
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) e.target.classList.add('in')
      },
      { threshold: 0.12, rootMargin: '0px 0px -6% 0px' },
    )
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [])

  return (
    <div className="lp">
      <header className="lp-nav">
        <div className="lp-shell lp-nav-inner">
          <a href="/" className="lp-brand" onClick={go('/')}>
            <BrandLogo variant="full" size="md" />
          </a>
          <nav>
            <a href="/plans" onClick={go('/plans')}>Pricing</a>
            <a href="/login" className="lp-nav-login" onClick={go('/login')}>Log in</a>
            <a href={START} className="lp-btn lp-btn-sm" onClick={go(START)}>
              Get Started Free <span aria-hidden="true">→</span>
            </a>
          </nav>
        </div>
      </header>

      <section className="lp-hero">
        <div className="lp-hero-wave-wrap" aria-hidden="true">
          <img className="lp-hero-wave" src={HERO_WAVE} alt="" decoding="async" />
        </div>
        <div className="lp-shell lp-hero-grid">
          <div className="lp-hero-copy">
            <h1>
              Track, Automate &amp; Get More{' '}
              <span className="lp-accent">from Gmail</span>
            </h1>
            <p className="lp-lead">
              Email tracking, mail merge, campaigns, eSignatures and more — all inside your Gmail.
            </p>
            <div className="lp-cta-row">
              <a href={START} className="lp-btn lp-btn-chrome" onClick={go(START)}>
                <ChromeIcon clipId="lp-chrome-hero" />
                Add to Gmail – It’s Free
              </a>
              <a href="#features" className="lp-btn ghost">
                <span className="lp-play" aria-hidden="true">▶</span> See How It Works
              </a>
            </div>
          </div>
          <div className="lp-hero-art">
            <div className="lp-hero-art-inner">
              <img
                className="lp-hero-laptop"
                src={HERO_LAPTOP}
                alt="Gmail analytics dashboard — opens, link clicks, and tracking"
                width={1630}
                height={965}
                decoding="async"
              />
              {/* Crisp HTML card — PNG text softens when the full laptop scales down */}
              {/* <div className="lp-hero-status" aria-hidden="true">
                <div className="lp-hero-status-row">
                  <span className="lp-hero-status-ico eye" />
                  <span>Email Opened</span>
                  <span className="lp-hero-status-check" />
                </div>
                <div className="lp-hero-status-row">
                  <span className="lp-hero-status-ico link" />
                  <span>Link Clicked</span>
                  <span className="lp-hero-status-check" />
                </div>
                <div className="lp-hero-status-row">
                  <span className="lp-hero-status-ico chart" />
                  <span>Analytics</span>
                  <span className="lp-hero-status-check" />
                </div>
              </div> */}
            </div>
          </div>
        </div>
      </section>

      <section className="lp-section lp-features lp-reveal" id="features">
        <div className="lp-shell">
          <div className="lp-tabs">
            {FEATURE_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`lp-tab${tab === t.id ? ' on' : ''}`}
                onClick={() => setTab(t.id)}
              >
                <span className={`lp-ico lp-ico-${t.icon}`} aria-hidden="true" />
                {t.label}
              </button>
            ))}
          </div>

          <div className="lp-feature-split">
            <div className="lp-feature-copy">
              <p className="lp-tag">{detail.tag}</p>
              <h2>{detail.title}</h2>
              <p className="lp-section-lead left">{detail.body}</p>
              <ul className="lp-bullets">
                {detail.bullets.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
              <a href={START} className="lp-text-link" onClick={go(START)}>Learn more →</a>
            </div>
            <div className="lp-feature-art">
              <img
                className="lp-feature-card"
                src={HERO_CARD}
                alt=""
                width={720}
                height={505}
                decoding="async"
                aria-hidden="true"
              />
            </div>
          </div>
        </div>
      </section>

      <section className="lp-section lp-band lp-reveal">
        <div className="lp-shell">
          <div className="lp-band-panel lp-center">
            <h2>Everything you need for smarter emailing</h2>
            <div className="lp-more">
              {MORE.map((m) => (
                <article key={m.title}>
                  <span className={`lp-ico lp-ico-${m.icon}`} aria-hidden="true" />
                  <h3>{m.title}</h3>
                  <p>{m.body}</p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="lp-section lp-pricing lp-reveal" id="pricing">
        <div className="lp-shell lp-center">
          <h2>Choose the plan that fits your needs</h2>
          <div className="lp-billing" role="group" aria-label="Billing period">
            {BILLING.map((b) => (
              <button
                key={b.id}
                type="button"
                className={billing === b.id ? 'on' : ''}
                onClick={() => setBilling(b.id)}
              >
                {b.label}
                {b.save ? <em>Save {b.save}</em> : null}
              </button>
            ))}
          </div>
          <div className="lp-plans">
            {PLANS.map((p) => {
              const hot = p.id === 'pro'
              const period = BILLING.find((b) => b.id === billing) || BILLING[2]
              const pro = proPriceFor(billing)
              const priceMain = p.id === 'free' ? '$0' : pro.amount
              const priceSub = p.id === 'free' ? '/forever' : period.suffix
              return (
                <article key={p.id} className={`lp-plan${hot ? ' hot' : ''}`}>
                  {hot && <div className="lp-plan-badge">Most Popular</div>}
                  <h3>{p.name}</h3>
                  <p className="lp-price">
                    {hot && pro.full ? <s className="lp-price-full">{pro.full}</s> : null}
                    {priceMain} <span>{priceSub}</span>
                  </p>
                  <ul>
                    {p.features.map((f) => (
                      <li key={f}>{f}</li>
                    ))}
                  </ul>
                  {p.available ? (
                    <a href={START} className="lp-btn block" onClick={go(START)}>{p.cta}</a>
                  ) : (
                    <a href="/plans" className={`lp-btn block${hot ? '' : ' ghost-dark'}`} onClick={go('/plans')}>
                      {hot ? `Get Pro — ${priceMain}` : p.cta}
                    </a>
                  )}
                </article>
              )
            })}
          </div>
          <p className="lp-plans-note">
            {PLAN_NOTE}{' '}
            <a href="/plans" onClick={go('/plans')}>See full plans →</a>
          </p>
        </div>
      </section>

      <section className="lp-section lp-quotes-sec lp-reveal">
        <div className="lp-shell lp-center">
          <h2>Loved by professionals worldwide</h2>
          <QuoteCarousel />
        </div>
      </section>

      <section className="lp-shell lp-cta-banner lp-reveal">
        <div className="lp-cta-banner-inner">
          <div className="lp-cta-left">
            <div className="lp-cta-illus" aria-hidden="true">
              <span className="lp-cta-spark lp-cta-spark-a" />
              <span className="lp-cta-spark lp-cta-spark-b" />
              <span className="lp-cta-spark lp-cta-spark-c" />
              <svg className="lp-cta-envelope" viewBox="0 0 96 80" fill="none">
                <rect x="8" y="16" width="66" height="48" rx="7" fill="#fff" />
                <path d="M8 22.5 L41 44 L74 22.5" stroke="#f97316" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M12 58 L36 42.5" stroke="#cbd5e1" strokeWidth="2.5" strokeLinecap="round" />
                <path d="M70 58 L46 42.5" stroke="#cbd5e1" strokeWidth="2.5" strokeLinecap="round" />
                <circle cx="74" cy="56" r="17" fill="#22c55e" />
                <path d="M65.5 56.5 L71.5 62.5 L84 48.5" stroke="#fff" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <div className="lp-cta-copy">
              <h2>Make Gmail more powerful with Mailtix</h2>
              <p>Track opens and clicks — right inside your inbox.</p>
            </div>
          </div>

          <a href={START} className="lp-cta-chrome" onClick={go(START)}>
            <ChromeIcon clipId="lp-chrome-banner" className="lp-cta-chrome-ico" />
            <span>Add to Gmail — It’s Free</span>
            <span className="lp-cta-arrow" aria-hidden="true">→</span>
          </a>

          <div className="lp-cta-waves" aria-hidden="true">
            <svg viewBox="0 0 1440 64" preserveAspectRatio="none">
              <path className="w1" d="M0 28 C160 8, 280 48, 440 30 C600 12, 760 46, 920 28 C1080 10, 1240 40, 1440 22 L1440 64 L0 64 Z" />
              <path className="w2" d="M0 40 C180 22, 320 54, 500 38 C680 22, 860 52, 1040 36 C1200 24, 1320 42, 1440 34 L1440 64 L0 64 Z" />
              <path className="w3" d="M0 50 C200 40, 380 58, 580 48 C800 36, 1000 56, 1200 46 C1320 40, 1380 48, 1440 46 L1440 64 L0 64 Z" />
            </svg>
          </div>
        </div>
      </section>

      <footer className="lp-foot">
        <div className="lp-shell lp-foot-grid">
          <div className="lp-foot-brand-col">
            <a href="/" className="lp-brand" onClick={go('/')}>
              <BrandLogo variant="full" size="md" tone="dark" className="lp-foot-logo" />
            </a>
            <p>Track opens and clicks from Gmail — without reading your mailbox.</p>
          </div>
          <div>
            <h4>Product</h4>
            <a href="#features">Email tracking</a>
            <a href="#features">Link tracking</a>
            <a href="#features">Notifications</a>
            <a href="#features">Analytics</a>
          </div>
          <div>
            <h4>Account</h4>
            <a href="/plans" onClick={go('/plans')}>Plans &amp; pricing</a>
            <a href="/login" onClick={go('/login')}>Log in</a>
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
            <p className="lp-fine">Open detection is approximate. Disclose tracking when required.</p>
          </div>
        </div>
        <div className="lp-gmail-wave" aria-hidden="true" />
      </footer>
    </div>
  )
}
