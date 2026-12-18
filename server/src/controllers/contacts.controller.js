import { z } from 'zod'
import Tracking from '../models/Tracking.js'

const querySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(100).optional(),
  filter: z.enum(['opened', 'unopened']).optional(),
})

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * Contacts view derived from tracked emails (no mailbox access needed).
 * Open attribution is only made for emails with exactly ONE recipient: with several recipients a
 * pixel request cannot tell us WHO opened it, so those emails count as "contacted" only.
 */
export async function listContacts(req, res) {
  const { page, limit, q, filter } = querySchema.parse(req.query)
  const rows = await Tracking.find({ userId: req.user.id }).select('recipient status sentAt lastOpenedAt').lean()
  const byEmail = new Map()

  for (const row of rows) {
    const parts = String(row.recipient || '')
      .toLowerCase()
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean)
    const single = parts.length === 1
    for (const contact of parts) {
      const current = byEmail.get(contact) || {
        email: contact,
        emailsSent: 0,
        emailsOpened: 0,
        lastContactedAt: null,
        lastOpenedAt: null,
      }
      current.emailsSent += 1
      if (single && row.status === 'opened') current.emailsOpened += 1
      if (row.sentAt && (!current.lastContactedAt || row.sentAt > current.lastContactedAt)) current.lastContactedAt = row.sentAt
      if (single && row.lastOpenedAt && (!current.lastOpenedAt || row.lastOpenedAt > current.lastOpenedAt)) {
        current.lastOpenedAt = row.lastOpenedAt
      }
      byEmail.set(contact, current)
    }
  }

  let items = [...byEmail.values()]
  if (q) {
    const pattern = new RegExp(escapeRegex(q.toLowerCase()))
    items = items.filter((contact) => pattern.test(contact.email))
  }
  if (filter === 'opened') items = items.filter((contact) => contact.emailsOpened > 0)
  if (filter === 'unopened') items = items.filter((contact) => contact.emailsOpened === 0)
  items.sort((a, b) => {
    const at = a.lastContactedAt ? new Date(a.lastContactedAt).getTime() : 0
    const bt = b.lastContactedAt ? new Date(b.lastContactedAt).getTime() : 0
    if (bt !== at) return bt - at
    return a.email < b.email ? -1 : a.email > b.email ? 1 : 0
  })

  const total = items.length
  const start = (page - 1) * limit
  res.json({
    items: items.slice(start, start + limit),
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  })
}
