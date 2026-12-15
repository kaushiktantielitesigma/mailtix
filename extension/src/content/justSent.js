// Tracked emails we just sent from this Gmail tab. senderView uses these even before overview refresh.
const TTL_MS = 6 * 60 * 60 * 1000
const items = []

export function rememberJustSent({ id, subject, recipient = '', sentAt = Date.now() }) {
  if (!id) return
  const i = items.findIndex((x) => x.id === id)
  const row = { id, subject: subject || '', recipient, sentAt: new Date(sentAt).getTime() }
  if (i >= 0) items[i] = row
  else items.unshift(row)
  prune()
}

export function justSentList() {
  prune()
  return items.slice()
}

function prune() {
  const cut = Date.now() - TTL_MS
  for (let i = items.length - 1; i >= 0; i--) {
    if (items[i].sentAt < cut) items.splice(i, 1)
  }
}
