import { useState } from 'react'
import { navigate } from '../router.js'
import { go } from '../components/SiteChrome.jsx'
import BrandLogo from '../components/BrandLogo.jsx'
import BrandHeader from '../components/BrandHeader.jsx'
import GoogleButton from '../components/GoogleButton.jsx'

export default function Login() {
  const [error, setError] = useState('')

  return (
    <div className="mk-page auth-page">
      <BrandHeader
        right={(
          <a href="/getting-started" className="lp-btn lp-btn-sm" onClick={go('/getting-started')}>
            Create account
          </a>
        )}
      />
      <main className="auth-main">
        <div className="auth-card">
          <div className="auth-card-top">
            <BrandLogo variant="full" size="lg" className="auth-logo-full" />
            <h1>Welcome back</h1>
            <p>Sign in with Google to see who opened your emails.</p>
          </div>

          <div className="auth-actions">
            <GoogleButton from="login" label="Sign in with Google" onError={setError} />
          </div>

          {error && <div className="error">{error}</div>}

          <div className="auth-footer-links">
            <button type="button" className="auth-link" onClick={() => navigate('/getting-started')}>
              New to Mailtix? Get started
            </button>
            <button type="button" className="auth-link subtle" onClick={() => navigate('/')}>
              ← Back to home
            </button>
            <nav className="auth-legal-inline" aria-label="Company">
              <a href="/about" onClick={go('/about')}>About</a>
              <a href="/privacy" onClick={go('/privacy')}>Privacy</a>
              <a href="/contact" onClick={go('/contact')}>Contact</a>
            </nav>
          </div>
        </div>
      </main>
    </div>
  )
}
