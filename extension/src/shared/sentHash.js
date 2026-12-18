// Gmail puts Sent in #sent, and a Sent search in #search/in:sent or #search/in%3Asent/<thread>.

function decodedHash(hash) {
  try {
    return decodeURIComponent(hash || '')
  } catch {
    return hash || ''
  }
}

function isSentQuery(query) {
  const q = String(query || '').replace(/\+/g, ' ').toLowerCase()
  return /(^|\s)in:sent($|\s)/.test(q)
}

/** 'thread' when a sent message is open, 'list' on the Sent list or in:sent results, otherwise null. */
export function sentMailKind(hash = '') {
  if (/^#sent\/.+/i.test(hash)) return 'thread'
  if (/^#sent\/?$/i.test(hash)) return 'list'
  const match = /^#search\/([^/]*)(?:\/([^/?#]+))?/i.exec(decodedHash(hash))
  if (!match || !isSentQuery(match[1])) return null
  return match[2] ? 'thread' : 'list'
}

export function isSentThreadHash(hash = '') {
  return sentMailKind(hash) === 'thread'
}
