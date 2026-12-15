/**
 * Shared plan copy for landing, /plans, onboarding /pricing, and Settings → Plan.
 * Free = opened / not opened. Pro = who, counts, timeline, links, group per-recipient.
 * Checkout for Pro is not live yet — Free is the only plan you can activate today.
 *
 * Pro list price is $4.99/mo. Half-year and yearly are discounted vs paying monthly.
 */

/** Billing periods shown in pricing toggles. `save` vs paying month-to-month. */
export const BILLING = [
  { id: 'monthly', label: 'Monthly', suffix: '/month', save: null },
  { id: 'half', label: '6 months', suffix: '/6 mo', save: '17%' },
  { id: 'yearly', label: 'Yearly', suffix: '/year', save: '18%' },
]

/** Pro charged amounts (USD). */
export const PRO_PRICES = {
  monthly: { amount: '$4.99', full: null, per: 'per month' },
  // 6 × $4.99 = $29.94 → $24.99 (~17% off)
  half: { amount: '$24.99', full: '$29.94', per: 'every 6 months' },
  // 12 × $4.99 = $59.88 → $49 (~18% off)
  yearly: { amount: '$49', full: '$59.88', per: 'per year' },
}

export function proPriceFor(billingId = 'yearly') {
  return PRO_PRICES[billingId] || PRO_PRICES.yearly
}

export const PLANS = [
  {
    id: 'free',
    name: 'Free',
    price: '$0',
    priceHalf: null,
    priceYearly: null,
    sub: 'forever, no card needed',
    tagline: 'Know whether an email was opened — free forever.',
    features: [
      'Open detection (opened / not opened)',
      '✓✓ marks in Gmail when opened',
      'Dashboard, activity feed & contacts',
      'First-open notifications',
      'Per-email tracking switch',
      'Group emails tracked as a whole',
    ],
    limitations: [
      'No who opened',
      'No open counts or timeline',
      'No link click tracking',
      'No per-recipient group opens',
    ],
    cta: 'Start for free',
    available: true,
  },
  {
    id: 'pro',
    name: 'Pro',
    price: PRO_PRICES.monthly.amount,
    priceHalf: PRO_PRICES.half.amount,
    priceYearly: PRO_PRICES.yearly.amount,
    sub: `${PRO_PRICES.monthly.amount}/mo · ${PRO_PRICES.half.amount}/6 mo (save ${BILLING[1].save}) · ${PRO_PRICES.yearly.amount}/yr (save ${BILLING[2].save})`,
    tagline: 'See who opened, how often, and which links they clicked.',
    features: [
      'Everything in Free',
      'Who opened each email',
      'Open counts & full timeline',
      'Link click tracking & click insights',
      'Per-recipient group opens (with Gmail send permission)',
      'All notification types + CSV export',
    ],
    limitations: [],
    cta: 'Upgrade to Pro',
    // Live when server has WHOP_CHECKOUT_* links; UI shows “coming soon” until /api/billing/status.configured.
    available: false,
  },
]

/** Rows: [feature, free, pro] */
export const COMPARE = [
  ['Open detection (opened / not)', true, true],
  ['✓ / ✓✓ marks in Gmail', true, true],
  ['Dashboard, activity & contacts', true, true],
  ['First-open notifications', true, true],
  ['Who opened', false, true],
  ['Open counts & timeline', false, true],
  ['Link click tracking', false, true],
  ['Click insights & top links', false, true],
  ['Per-recipient group opens', false, true],
  ['All notification types', false, true],
  ['CSV export', false, true],
]

export const PLAN_NOTE =
  'Free shows whether your email was opened. Pro adds who opened it, how many times, which links they clicked, and per-recipient tracking on group sends.'
