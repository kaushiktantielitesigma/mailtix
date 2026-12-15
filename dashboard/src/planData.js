/**
 * Shared plan copy for landing, /plans, onboarding /pricing, and Settings → Plan.
 * Free = opened / not opened. Pro = who, counts, timeline, links, group per-recipient.
 * Checkout for Pro is not live yet — Free is the only plan you can activate today.
 */

export const PLANS = [
  {
    id: 'free',
    name: 'Free',
    price: '$0',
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
    price: '$4.99',
    priceYearly: '$49',
    sub: 'per month · or $49/year',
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
    cta: 'Checkout coming soon',
    available: false, // priced in UI; payments not live — Free remains the only activatable plan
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
  'Free tells you if an email was opened. Pro ($4.99/mo or $49/yr) adds who opened it, open counts, link clicks, and per-recipient tracking on group sends. Pro checkout is coming soon — start on Free today.'
