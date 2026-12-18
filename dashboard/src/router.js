import { useEffect, useState } from 'react'

// Tiny History-API router (no dependency): /, /about, /privacy, /contact, /getting-started, /pricing, /plans

export function navigate(path, { replace = false } = {}) {
  const next = String(path || '')
  window.history[replace ? 'replaceState' : 'pushState']({}, '', next)
  window.dispatchEvent(new PopStateEvent('popstate'))
  // Hash targets (for example /#features) keep their own scroll. Every other route starts at the top.
  if (!next.includes('#')) window.scrollTo(0, 0)
}

export function useLocation() {
  const read = () => ({ pathname: window.location.pathname, search: window.location.search })
  const [loc, setLoc] = useState(read)
  useEffect(() => {
    const onPop = () => {
      setLoc(read())
      if (!window.location.hash) window.scrollTo(0, 0)
      else document.getElementById(window.location.hash.slice(1))?.scrollIntoView()
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  return loc
}
