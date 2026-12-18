import { collection } from '../db/store.js'

export default collection('pixelHitEvents', {
  defaults() {
    return {
      eventType: 'pixel_hit',
      userAgent: '',
      ipHash: '',
      notificationSent: false,
    }
  },
})
