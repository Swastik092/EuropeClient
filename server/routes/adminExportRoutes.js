import { Router } from 'express'
import { getExportData } from '../controllers/adminExportController.js'

const router = Router()

router.get('/:resource', getExportData)

export default router
