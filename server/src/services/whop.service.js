import crypto from 'node:crypto'
import { config } from '../config/env.js'

/** Normalize env value: full checkout URL, or plan_… variant id. Placeholders stay empty. */
function parseOffer(raw) {
  const v = String(raw || '').trim()
  if (!v || /replace|xxxxx|your_|TODO/i.test(v)) return { link: '', variantId: '' }
  if (/^https?:\/\//i.test(v)) return { link: v, variantId: '' }
  if (v.startsWith('plan_')) return { link: '', variantId: v }
  if (v.includes('whop.com')) return { link: v.startsWith('http') ? v : `https://${v}`, variantId: '' }
  return { link: '', variantId: '' }
}

const OFFERS = () => ({
  monthly: parseOffer(config.whopCheckoutMonthly || config.whopVariantMonthly),
  half: parseOffer(config.whopCheckoutHalf || config.whopVariantHalf),
  yearly: parseOffer(config.whopCheckoutYearly || config.whopVariantYearly),
})

export function offerForPeriod(period) {
  return OFFERS()[period] || { link: '', variantId: '' }
}

export function availablePeriods() {
  return Object.entries(OFFERS())
    .filter(([, o]) => o.link || o.variantId)
    .map(([period]) => period)
}

export function whopConfigured() {
  if (availablePeriods().length === 0) return false
  // Link-only mode is enough for checkout; webhook secret is needed to auto-activate Pro.
  return true
}

export function whopApiReady() {
  return !!(config.whopApiKey && config.whopAccountId)
}

async function whopFetch(path, { method = 'GET', body } = {}) {
  const res = await fetch(`${config.whopApiBase}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${config.whopApiKey}`,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const err = new Error(data?.error?.message || data?.message || data?.error || `Whop ${res.status}`)
    err.status = res.status
    err.data = data
    throw err
  }
  return data
}

/** Create a hosted checkout; metadata.user_id is copied onto the membership for webhooks. */
export async function createCheckout({ variantId, userId, email, period, redirectUrl }) {
  return whopFetch('/checkout_configurations', {
    method: 'POST',
    body: {
      account_id: config.whopAccountId,
      variant_id: variantId,
      metadata: { user_id: String(userId), email: email || '', period: period || '' },
      redirect_url: redirectUrl,
    },
  })
}

/**
 * Resolve a purchase URL for this period.
 * Prefers Whop API checkout (ties payment → user_id). Falls back to a static checkout link.
 */
export async function resolvePurchaseUrl({ period, userId, email, redirectUrl }) {
  const offer = offerForPeriod(period)
  if (!offer.link && !offer.variantId) {
    throw Object.assign(new Error(`No Whop checkout configured for ${period}`), { status: 400 })
  }

  if (offer.variantId && whopApiReady()) {
    const checkout = await createCheckout({
      variantId: offer.variantId,
      userId,
      email,
      period,
      redirectUrl,
    })
    const purchaseUrl = checkout.purchase_url || checkout.purchaseUrl
    if (!purchaseUrl) throw Object.assign(new Error('Whop did not return a purchase URL'), { status: 502 })
    return { purchaseUrl, checkoutId: checkout.id, mode: 'api' }
  }

  // Static link mode — paste Whop checkout URLs in .env; webhook matches the buyer by email.
  const url = new URL(offer.link)
  if (email) url.searchParams.set('email', email)
  if (redirectUrl) {
    url.searchParams.set('redirect', redirectUrl)
    url.searchParams.set('redirect_url', redirectUrl)
  }
  return { purchaseUrl: url.toString(), checkoutId: null, mode: 'link' }
}

/**
 * Verify Whop Standard Webhooks signature.
 * Signed string: `{webhook-id}.{webhook-timestamp}.{rawBody}` with HMAC-SHA256 key = full `ws_…` secret.
 */
export function verifyWhopWebhook(rawBody, headers) {
  const secret = config.whopWebhookSecret
  if (!secret) throw Object.assign(new Error('Whop webhook secret is not configured'), { status: 503 })

  const id = headers['webhook-id'] || headers['Webhook-Id']
  const ts = headers['webhook-timestamp'] || headers['Webhook-Timestamp']
  const sigHeader = headers['webhook-signature'] || headers['Webhook-Signature'] || ''
  if (!id || !ts || !sigHeader) throw Object.assign(new Error('Missing webhook signature headers'), { status: 400 })

  const age = Math.abs(Date.now() / 1000 - Number(ts))
  if (!Number.isFinite(age) || age > 300) throw Object.assign(new Error('Webhook timestamp out of range'), { status: 400 })

  const expected = crypto.createHmac('sha256', secret).update(`${id}.${ts}.${rawBody}`).digest('base64')
  // Header is "v1,<base64>" (space-separated if there is more than one). Do not split on the comma.
  const candidates = String(sigHeader)
    .split(' ')
    .map((s) => s.trim())
    .filter((s) => s.startsWith('v1,'))
    .map((s) => s.slice(3))

  const ok = candidates.some((c) => {
    try {
      const a = Buffer.from(expected)
      const b = Buffer.from(c)
      return a.length === b.length && crypto.timingSafeEqual(a, b)
    } catch {
      return false
    }
  })
  if (!ok) throw Object.assign(new Error('Invalid webhook signature'), { status: 401 })
}
