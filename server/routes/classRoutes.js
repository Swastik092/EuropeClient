import { Router } from 'express'
import * as classController from '../controllers/classController.js'
import { authenticateJwt } from '../middleware/authenticateJwt.js'

const router = Router()

router.get('/', authenticateJwt, classController.getUpcomingClasses)

export default router
