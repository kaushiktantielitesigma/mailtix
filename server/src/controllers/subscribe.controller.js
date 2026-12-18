import { z } from 'zod'
import Subscriber from '../models/Subscriber.js'

const schema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
})

/** Public product-updates list. A repeat address is success, not an error. */
export async function subscribe(req, res) {
  const { email } = schema.parse(req.body)
  try {
    await Subscriber.create({ email })
    return res.status(201).json({ ok: true, already: false })
  } catch (err) {
    if (err?.code === 11000) return res.json({ ok: true, already: true })
    throw err
  }
}
