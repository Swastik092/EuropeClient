import { Router } from 'express'
import authRoutes from './authRoutes.js'
import bookingRoutes from './bookingRoutes.js'
import bookingAutomationRoutes from './bookingAutomationRoutes.js'
import coachRoutes from './coachRoutes.js'
import bookingPolicyRoutes from './bookingPolicyRoutes.js'
import classRoutes from './classRoutes.js'
import { authenticateJwt } from '../middleware/authenticateJwt.js'
import { requireCoachRole } from '../middleware/requireCoachRole.js'
import waitlistRoutes from './waitlistRoutes.js'
import webhookRoutes from './webhookRoutes.js'
import packageRoutes from './packageRoutes.js'
import * as creditsController from '../controllers/creditsController.js'
import dropInRoutes from './dropInRoutes.js'
import adminClassRoutes from './adminClassRoutes.js'
import adminScheduleRoutes from './adminScheduleRoutes.js'
import adminAnalyticsRoutes from './adminAnalyticsRoutes.js'
import adminExportRoutes from './adminExportRoutes.js'
import adminImportRoutes from './adminImportRoutes.js'
import adminAuditRoutes from './adminAuditRoutes.js'
import adminBookingOperationsRoutes from './adminBookingOperationsRoutes.js'

const router = Router()

router.use('/auth', authRoutes)
router.use('/', bookingPolicyRoutes)
router.use('/', bookingAutomationRoutes)
router.use('/bookings', bookingRoutes)
router.use('/packages', packageRoutes)
router.get('/credits/me', authenticateJwt, creditsController.getMyCreditSummary)
router.use('/drop-in', dropInRoutes)
router.use('/admin/classes', adminClassRoutes)
router.use('/admin/schedule', adminScheduleRoutes)
router.use('/admin/analytics', adminAnalyticsRoutes)
router.use('/admin/export', adminExportRoutes)
router.use('/admin/import', adminImportRoutes)
router.use('/admin/audit', adminAuditRoutes)
router.use('/admin/booking-operations', adminBookingOperationsRoutes)
router.use('/coach', authenticateJwt, requireCoachRole, coachRoutes)
router.use('/classes', classRoutes)
router.use('/', waitlistRoutes)
router.use('/webhooks', webhookRoutes)

export default router
