import { Router } from 'express'
import * as coachController from '../controllers/coachController.js'

const router = Router()

router.get('/day', coachController.getCoachDaySchedule)
router.get('/classes/:classId/roster', coachController.getClassRoster)
router.post('/classes/:classId/attendance', coachController.postAttendanceMark)

export default router
