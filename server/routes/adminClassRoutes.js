import { Router } from 'express'
import * as adminClassController from '../controllers/adminClassController.js'

const router = Router()

router.get('/', adminClassController.getAdminClassesSchedule)
router.patch('/:classId/drop-in', adminClassController.patchAdminClassDropIn)

export default router
