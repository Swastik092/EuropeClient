import { Router } from 'express'
import * as bookingAutomationController from '../controllers/bookingAutomationController.js'

const router = Router()

router.post('/internal/bookings/auto-no-show', bookingAutomationController.postAutoNoShow)

export default router
