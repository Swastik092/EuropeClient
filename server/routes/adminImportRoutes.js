import { Router } from 'express'
import { importData } from '../controllers/adminImportController.js'

const router = Router()

router.post('/:resource', importData)

export default router
