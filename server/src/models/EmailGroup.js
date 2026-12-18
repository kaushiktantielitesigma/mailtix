import { collection } from '../db/store.js'

export default collection('emailGroups', {
  defaults() {
    return { subject: '' }
  },
})
