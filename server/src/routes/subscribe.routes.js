import { Router } from 'express'
import { subscribe } from '../controllers/subscribe.controller.js'
import { asyncHandler } from '../middleware/error.js'
import { authLimiter } from '../middleware/rateLimit.js'

const router = Router()

router.post('/', authLimiter(20), asyncHandler(subscribe))

export default router
