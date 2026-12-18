/** Link click tracking is a Pro feature. Free (and accounts with no plan yet) do not get it. */
export function isProPlan(plan) {
  return plan === 'pro'
}
