import crypto from 'node:crypto'

/** 24-hex ids, same shape the API already accepts for tracking and group ids. */
export function createId() {
  return crypto.randomBytes(12).toString('hex')
}

export function isId(id) {
  return typeof id === 'string' && /^[0-9a-f]{24}$/i.test(id)
}
