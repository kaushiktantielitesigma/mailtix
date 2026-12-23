import { z } from 'zod'
import UninstallFeedback from '../models/UninstallFeedback.js'

export const UNINSTALL_REASONS = [
  'I only needed it once',
  'Too many permissions',
  'Did not work as expected',
  'Found another tool',
  'Other',
]

const schema = z.object({
  reason: z.enum(UNINSTALL_REASONS, { errorMap: () => ({ message: 'Please choose a reason' }) }),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254)
    .optional()
    .refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'Enter a valid email'),
  note: z.string().trim().max(2000, 'Note is too long').optional(),
  website: z.string().max(200).optional(),
})

/** Public uninstall feedback form. A filled honeypot is treated as success and not stored. */
export async function uninstallFeedback(req, res) {
  const body = schema.parse(req.body ?? {})
  if (body.website) return res.status(201).json({ ok: true })
  await UninstallFeedback.create({
    reason: body.reason,
    email: body.email || null,
    note: body.note || '',
  })
  return res.status(201).json({ ok: true })
}
