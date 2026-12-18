import { Router } from 'express'
import { contact } from '../controllers/contact.controller.js'
import { asyncHandler } from '../middleware/error.js'
import { authLimiter } from '../middleware/rateLimit.js'

const router = Router()

router.post('/', authLimiter(8), asyncHandler(contact))

export default router
