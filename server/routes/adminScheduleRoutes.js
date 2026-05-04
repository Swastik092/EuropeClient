import { Router } from 'express'
import * as adminScheduleController from '../controllers/adminScheduleController.js'

const router = Router()

router.get('/recurring', adminScheduleController.getAdminSchedules)
router.post('/recurring', adminScheduleController.postAdminRecurringSchedule)
router.patch('/recurring/:scheduleId', adminScheduleController.patchAdminRecurringSchedule)

router.get('/recurring/:scheduleId/exceptions', adminScheduleController.getAdminScheduleExceptions)
router.post('/recurring/:scheduleId/exceptions', adminScheduleController.postAdminScheduleException)
router.delete(
  '/recurring/:scheduleId/exceptions/:exceptionDate',
  adminScheduleController.deleteAdminScheduleException,
)

router.get('/closures', adminScheduleController.getAdminGymClosures)
router.post('/closures', adminScheduleController.postAdminGymClosure)
router.delete('/closures/:closureDate', adminScheduleController.deleteAdminGymClosure)

router.post('/materialize', adminScheduleController.postAdminMaterializeSchedules)
router.post('/one-time', adminScheduleController.postAdminOneTimeClass)
router.patch('/classes/:classId/cancel', adminScheduleController.patchAdminCancelClassOccurrence)

export default router
