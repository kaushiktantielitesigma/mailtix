import { Router } from 'express'
import { uninstallFeedback } from '../controllers/feedback.controller.js'
import { asyncHandler } from '../middleware/error.js'
import { authLimiter } from '../middleware/rateLimit.js'

const router = Router()

router.post('/uninstall', authLimiter(8), asyncHandler(uninstallFeedback))

export default router
