import { collection } from '../db/store.js'

export default collection('users', {
  unique: ['email'],
  defaults() {
    return {
      passwordHash: null,
      plan: null,
      billingPeriod: null,
      whopMembershipId: null,
      whopUserId: null,
      onboardedAt: null,
      gmailSend: { email: null, refreshTokenEnc: null, connectedAt: null, mode: null },
    }
  },
})
