import { collection } from '../db/store.js'

export default collection('subscribers', { unique: ['email'] })
