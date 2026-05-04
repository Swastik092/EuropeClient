import { Router } from 'express'
import * as bookingController from '../controllers/bookingController.js'
import { authenticateJwt } from '../middleware/authenticateJwt.js'

const router = Router()

router.get('/', authenticateJwt, bookingController.getMyBookings)
router.post('/', authenticateJwt, bookingController.postCreateBooking)
router.post('/:bookingId/cancel', authenticateJwt, bookingController.postCancelBooking)

export default router
