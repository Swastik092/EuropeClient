import { Router } from 'express'
import { postAdminCreateBooking, postAdminMoveBooking, postAdminReturnCredit } from '../controllers/adminBookingOperationsController.js'

const router = Router()

router.post('/create', postAdminCreateBooking)
router.post('/move', postAdminMoveBooking)
router.post('/return-credit', postAdminReturnCredit)

export default router
