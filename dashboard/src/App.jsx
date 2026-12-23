import { useCallback, useEffect, useState } from 'react'
import { clearAuth, getAuth, refreshSession } from './services/api.js'
import { sendAuthToExtension, sendLogoutToExtension } from './services/extensionBridge.js'
import { navigate, useLocation } from './router.js'
import Login from './pages/Login.jsx'
import Landing from './pages/Landing.jsx'
import Dashboard from './pages/Dashboard.jsx'
import GettingStarted from './pages/GettingStarted.jsx'
import PlansPage from './pages/PlansPage.jsx'
import GoogleCallback from './pages/GoogleCallback.jsx'
import About from './pages/About.jsx'
import Privacy from './pages/Privacy.jsx'
import Contact from './pages/Contact.jsx'
import Uninstall from './pages/Uninstall.jsx'

const PUBLIC = new Set(['/', '/login', '/getting-started', '/choose-plan', '/pricing', '/plans', '/about', '/privacy', '/contact', '/uninstall', '/auth/google'])

export default function App() {
  const { pathname } = useLocation()
  const [auth, setAuth] = useState(getAuth())

  // Keep the extension signed in with whatever account is active in the dashboard.
  useEffect(() => {
    if (auth?.token) sendAuthToExtension(auth)
  }, [auth])

  // Pick up a Pro upgrade from Whop even if the webhook landed after the last page load.
  useEffect(() => {
    if (!auth?.token) return undefined
    let gone = false
    const sync = () => {
      refreshSession()
        .then((next) => {
          if (gone || !next) return
          setAuth((cur) => (cur?.plan === next.plan && cur?.email === next.email ? cur : next))
        })
        .catch(() => {})
    }
    sync()
    const onVis = () => { if (document.visibilityState === 'visible') sync() }
    document.addEventListener('visibilitychange', onVis)
    return () => {
      gone = true
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [auth?.token])

  // Public unknown paths → landing; signed-in /login → app home
  useEffect(() => {
    if (pathname === '/plans') navigate('/pricing', { replace: true })
    if (pathname === '/choose-plan') navigate('/pricing', { replace: true })
    if (!auth && !PUBLIC.has(pathname)) navigate('/', { replace: true })
    if (auth && pathname === '/login') navigate('/latest-activity', { replace: true })
  }, [auth, pathname])

  const signedIn = useCallback(() => setAuth(getAuth()), [])

  const logout = () => {
    clearAuth()
    sendLogoutToExtension()
    setAuth(null)
    navigate('/', { replace: true })
  }

  const signOutStay = () => {
    clearAuth()
    sendLogoutToExtension()
    setAuth(null)
  }

  if (pathname === '/auth/google') return <GoogleCallback onSignedIn={signedIn} />
  if (pathname === '/about') return <About />
  if (pathname === '/privacy') return <Privacy />
  if (pathname === '/contact') return <Contact />
  if (pathname === '/uninstall') return <Uninstall auth={auth} onSignOut={signOutStay} />
  if (pathname === '/getting-started') return <GettingStarted />
  // Public plans page; old paths redirect here.
  if (pathname === '/pricing' || pathname === '/plans' || pathname === '/choose-plan') return <PlansPage />

  if (!auth) {
    if (pathname === '/login') return <Login />
    return <Landing />
  }

  if (pathname === '/login') return null
  return <Dashboard email={auth.email} onLogout={logout} />
}
