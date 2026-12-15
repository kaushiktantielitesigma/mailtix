import { Router } from 'express'
import { requireAuth } from '../middleware/auth.js'
import { billingStatus, startCheckout } from '../controllers/billing.controller.js'

const router = Router()

router.get('/status', billingStatus)
router.post('/checkout', requireAuth, startCheckout)

export default router
