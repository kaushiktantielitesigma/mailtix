import { z } from 'zod'
import ContactMessage from '../models/ContactMessage.js'

const schema = z.object({
  name: z.string().trim().min(2, 'Name should be at least 2 characters').max(80, 'Name is too long'),
  email: z.string().trim().toLowerCase().email('Enter a valid email').max(254),
  message: z.string().trim().min(10, 'Message should be at least 10 characters').max(2000, 'Message is too long'),
  website: z.string().max(200).optional(),
})

/** Public contact form. A filled honeypot is treated as success and not stored. */
export async function contact(req, res) {
  const body = schema.parse(req.body ?? {})
  if (body.website) return res.status(201).json({ ok: true })
  await ContactMessage.create({
    name: body.name,
    email: body.email,
    message: body.message,
  })
  return res.status(201).json({ ok: true })
}
