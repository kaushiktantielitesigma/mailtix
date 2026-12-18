import { collection } from '../db/store.js'

export default collection('openEvents', {
  defaults() {
    return { requestKind: 'pixel' }
  },
})
