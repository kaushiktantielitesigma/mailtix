import mongoose from 'mongoose'
import { z } from 'zod'
import User from '../models/User.js'
import { config } from '../config/env.js'
import {
  availablePeriods,
  resolvePurchaseUrl,
  verifyWhopWebhook,
  whopConfigured,
  whopApiReady,
} from '../services/whop.service.js'

const checkoutSchema = z.object({
  period: z.enum(['monthly', 'half', 'yearly']).default('yearly'),
})

const ACTIVE = new Set(['active', 'trialing'])
const PAID = new Set(['paid', 'succeeded', 'success', 'successful'])
// Anything that is not a confirmed charge must leave the account untouched.
const NOT_PAID = new Set([
  'failed', 'failure', 'unpaid', 'void', 'canceled', 'cancelled', 'refunded',
  'past_due', 'incomplete', 'incomplete_expired', 'open', 'draft', 'pending', 'declined',
])

function isPaidPayment(data) {
  const status = String(data?.status || data?.substatus || '').toLowerCase()
  if (NOT_PAID.has(status)) return false
  if (!status) return true
  return PAID.has(status)
}

function pickEmail(data) {
  const m = data?.metadata || {}
  const mem = data?.membership || {}
  return (
    m.email ||
    data?.user?.email ||
    data?.email ||
    data?.user_email ||
    data?.member?.email ||
    data?.customer?.email ||
    mem.email ||
    mem.user?.email ||
    ''
  )
    .toString()
    .trim()
    .toLowerCase()
}

function metaUserId(data) {
  const m = { ...(data?.membership?.metadata || {}), ...(data?.metadata || {}) }
  const id = m.user_id || m.customer_id || m.userId || null
  return id && mongoose.isValidObjectId(String(id)) ? String(id) : null
}

async function resolveUserId(data) {
  const fromMeta = metaUserId(data)
  if (fromMeta) return fromMeta
  const email = pickEmail(data)
  if (!email) return null
  const user = await User.findOne({ email }).select('_id').lean()
  return user ? String(user._id) : null
}

export async function billingStatus(_req, res) {
  res.json({
    configured: whopConfigured(),
    apiReady: whopApiReady(),
    webhookReady: !!config.whopWebhookSecret,
    periods: availablePeriods(),
  })
}

/** Start Whop checkout for the signed-in user (API session or static checkout link). */
export async function startCheckout(req, res) {
  if (!whopConfigured()) {
    return res.status(503).json({
      error: 'Pro checkout is not configured. Set WHOP_CHECKOUT_MONTHLY / HALF / YEARLY links (or plan_ variants) in server .env.',
    })
  }
  const { period } = checkoutSchema.parse(req.body ?? {})
  const user = await User.findById(req.user.id).select('email').lean()
  if (!user) return res.status(401).json({ error: 'Authentication required' })

  const redirectUrl = `${config.clientUrl}/settings/plan?checkout=success`
  try {
    const { purchaseUrl, checkoutId, mode } = await resolvePurchaseUrl({
      period,
      userId: req.user.id,
      email: user.email,
      redirectUrl,
    })
    res.json({ purchaseUrl, checkoutId, period, mode })
  } catch (err) {
    console.error('[Whop checkout]', err.message, err.data || '')
    res.status(err.status && err.status < 500 ? err.status : 502).json({ error: err.message || 'Checkout failed' })
  }
}

async function grantPro(userId, membership = {}) {
  if (!userId) return false
  const period = membership?.metadata?.period || membership?.metadata?.billing_period || null
  await User.updateOne(
    { _id: userId },
    {
      $set: {
        plan: 'pro',
        onboardedAt: new Date(),
        whopMembershipId: membership?.id || membership?.membership_id || null,
        whopUserId: membership?.user_id || membership?.userId || null,
        ...(period && ['monthly', 'half', 'yearly'].includes(period) ? { billingPeriod: period } : {}),
      },
    },
  )
  return true
}

async function revokePro(userId) {
  if (!userId) return false
  await User.updateOne({ _id: userId }, { $set: { plan: 'free', billingPeriod: null } })
  return true
}

async function applyMembership(membership) {
  const userId = await resolveUserId(membership)
  const status = String(membership?.status || '').toLowerCase()
  if (ACTIVE.has(status)) return grantPro(userId, membership)
  if (['canceled', 'cancelled', 'expired', 'completed'].includes(status)) return revokePro(userId)
  return false
}

/** Whop webhook (raw body). Grants / revokes Pro from membership / payment events. */
export async function whopWebhook(req, res) {
  const raw = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : String(req.body || '')
  try {
    verifyWhopWebhook(raw, req.headers)
  } catch (err) {
    return res.status(err.status || 400).json({ error: err.message })
  }

  let event
  try {
    event = JSON.parse(raw)
  } catch {
    return res.status(400).json({ error: 'Invalid JSON' })
  }

  const type = event?.type || ''
  const data = event?.data || {}

  try {
    if (type === 'membership.activated') {
      const status = String(data.status || '').toLowerCase()
      // A failed or unpaid membership must not flip the plan.
      if (!status || ACTIVE.has(status)) await applyMembership({ ...data, status: status || 'active' })
    } else if (type === 'membership.updated') {
      await applyMembership(data)
    } else if (type === 'payment.succeeded') {
      if (!isPaidPayment(data)) {
        console.warn('[Whop webhook] payment.succeeded ignored — status is not paid')
      } else {
        const userId = await resolveUserId(data)
        if (!userId) console.warn('[Whop webhook] payment succeeded but no Mailtix user matched')
        await grantPro(userId, {
          id: data.membership_id || data.membershipId || data.id,
          metadata: data.metadata,
          user_id: data.user_id,
        })
      }
    }
    // payment.failed and other non-success events are ignored on purpose: no plan write.
  } catch (err) {
    console.error('[Whop webhook]', type, err.message)
    return res.status(500).json({ error: 'Webhook handler failed' })
  }

  res.status(200).json({ ok: true })
}
