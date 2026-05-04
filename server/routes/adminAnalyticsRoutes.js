import { Router } from 'express'
import { getAnalytics } from '../controllers/adminAnalyticsController.js'

const router = Router()

router.get('/', getAnalytics)

export default router
