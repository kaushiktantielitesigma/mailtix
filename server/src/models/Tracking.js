import { collection } from '../db/store.js'

export default collection('tracking', {
  unique: ['trackingTokenHash'],
  defaults() {
    return {
      recipient: '',
      subject: '',
      status: 'sent',
      firstOpenedAt: null,
      lastOpenedAt: null,
      openCount: 0,
      pixelHitCount: 0,
      clickCount: 0,
      firstClickedAt: null,
      lastClickedAt: null,
      gmailLink: '',
      senderViewFrom: null,
      senderViewUntil: null,
      senderClickUntil: null,
      groupId: null,
      recipientName: '',
      recipientType: null,
      gmailMessageId: '',
      groupFallback: null,
    }
  },
})
