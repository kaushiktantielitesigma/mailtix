import { useEffect, useState } from 'react'
import { getAuth } from './services/api.js'

/** Paid plans unlock who-opened, open counts, and link click tracking. */
export function isProPlan(plan = getAuth()?.plan) {
  const p = String(plan || 'free').toLowerCase()
  return p === 'pro' || p === 'team'
}

export function currentPlan() {
  return String(getAuth()?.plan || 'free').toLowerCase()
}

/** Live plan from the saved session. Updates when payment sync writes a new plan. */
export function usePlan() {
  const [plan, setPlan] = useState(currentPlan)
  useEffect(() => {
    const sync = () => setPlan(currentPlan())
    window.addEventListener('mailpulse-auth', sync)
    return () => window.removeEventListener('mailpulse-auth', sync)
  }, [])
  return plan
}

export function useIsPro() {
  return isProPlan(usePlan())
}
