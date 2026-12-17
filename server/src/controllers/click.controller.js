import Link from '../models/Link.js'
import Tracking from '../models/Tracking.js'
import ClickEvent from '../models/ClickEvent.js'
import User from '../models/User.js'
import { config } from '../config/env.js'
import { TOKEN_FORMAT, hashTrackingToken } from '../services/token.service.js'
import { isProPlan } from '../services/plan.service.js'

// Repeated hits on the same link this close together are one human click (double-click, scanner + person).
const DUPLICATE_WINDOW_MS = 3000

function senderActed(tracking, now) {
  const at = now.getTime()
  const from = tracking.senderViewFrom ? new Date(tracking.senderViewFrom).getTime() : 0
  const until = tracking.senderViewUntil ? new Date(tracking.senderViewUntil).getTime() : 0
  if (from && until && at >= from && at <= until) return true
  const clickUntil = tracking.senderClickUntil ? new Date(tracking.senderClickUntil).getTime() : 0
  return !!clickUntil && at <= clickUntil
}

const GONE_HTML =
  '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
  '<title>Link unavailable</title><body style="font-family:system-ui,sans-serif;max-width:420px;margin:15vh auto;padding:0 20px;color:#374151">' +
  '<h2>This link is no longer available</h2><p>It may have expired or been removed by the sender.</p></body>'

export function sendGone(res, status = 404) {
  res.set({ 'Cache-Control': 'no-store', 'Content-Type': 'text/html; charset=utf-8' })
  return res.status(status).send(GONE_HTML)
}

/** GET /l/:token  ->  302 to the stored URL, and remember the click. Never reads a destination from the request. */
export async function clickRedirect(req, res) {
  const token = req.params.token
  if (!TOKEN_FORMAT.test(token)) return sendGone(res)

  let link
  try {
    link = await Link.findOne({ tokenHash: hashTrackingToken(token) }).select('_id url trackingId lastClickedAt').lean()
  } catch (error) {
    console.error('Click endpoint error:', error.message) // never log the raw token
    return sendGone(res, 500)
  }
  if (!link) return sendGone(res)

  // Bookkeeping must never stop the recipient from reaching the page: any failure still redirects.
  try {
    await recordClick(link)
  } catch (error) {
    console.error('Click recording error:', error.message)
  }
  res.set({ 'Cache-Control': 'no-store, no-cache, must-revalidate', 'X-Content-Type-Options': 'nosniff' })
  return res.redirect(302, link.url)
}

async function recordClick(link) {
  const now = new Date()
  if (link.lastClickedAt && now - link.lastClickedAt < DUPLICATE_WINDOW_MS) return
  const tracking = await Tracking.findById(link.trackingId)
    .select('_id userId sentAt senderViewFrom senderViewUntil senderClickUntil')
    .lean()
  if (!tracking) return
  // Mail clients / scanners fetch links right after sending; ignore that burst.
  if (now - tracking.sentAt < config.ignoreClicksWithinSeconds * 1000) return
  // The sender opened this message in Gmail and clicked the link themselves.
  if (senderActed(tracking, now)) return
  // Free plan: the link still opens, but the click is not stored and no notification is sent.
  const owner = await User.findById(tracking.userId).select('plan').lean()
  if (!isProPlan(owner?.plan)) return

  await ClickEvent.create({ linkId: link._id, trackingId: tracking._id, occurredAt: now })
  await Link.updateOne({ _id: link._id }, { $inc: { clickCount: 1 }, $set: { lastClickedAt: now } })
  await Link.updateOne({ _id: link._id, firstClickedAt: null }, { $set: { firstClickedAt: now } })
  // A click means the email was read, even if the pixel image was blocked. It is not added to the open count.
  await Tracking.updateOne({ _id: tracking._id, firstOpenedAt: null }, { $set: { status: 'opened', firstOpenedAt: now } })
  await Tracking.updateOne({ _id: tracking._id, firstClickedAt: null }, { $set: { firstClickedAt: now } })
  await Tracking.updateOne({ _id: tracking._id }, { $inc: { clickCount: 1 }, $set: { lastClickedAt: now } })
}
