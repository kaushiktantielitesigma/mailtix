import { collection } from '../db/store.js'

export default collection('links', {
  unique: ['tokenHash'],
  defaults() {
    return {
      label: '',
      clickCount: 0,
      firstClickedAt: null,
      lastClickedAt: null,
    }
  },
})
