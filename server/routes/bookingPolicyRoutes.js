import { Router } from 'express'
import {
  getPublicBookingPolicy,
  patchAdminBookingPolicy,
} from '../controllers/bookingPolicyController.js'

const router = Router()

router.get('/booking-policy', getPublicBookingPolicy)
router.patch('/admin/booking-policy', patchAdminBookingPolicy)

export default router
