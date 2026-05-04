import { Router } from 'express'
import * as waitlistController from '../controllers/waitlistController.js'
import { authenticateJwt } from '../middleware/authenticateJwt.js'

const router = Router()

router.get('/waitlist/me', authenticateJwt, waitlistController.getMyWaitlistEntries)
router.post('/classes/:classId/waitlist', authenticateJwt, waitlistController.postJoinWaitlist)
router.post('/waitlist/entries/:entryId/confirm', authenticateJwt, waitlistController.postConfirmWaitlist)
router.post('/waitlist/entries/:entryId/decline', authenticateJwt, waitlistController.postDeclineWaitlist)
router.post('/internal/waitlist/sweep-all', waitlistController.postSweepAllWaitlists)

export default router
