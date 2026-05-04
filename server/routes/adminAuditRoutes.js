import { Router } from 'express'
import { getAuditLogs } from '../controllers/adminAuditController.js'

const router = Router()

router.get('/', getAuditLogs)

export default router
