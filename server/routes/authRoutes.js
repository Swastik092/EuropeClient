import { Router } from 'express'
import * as authController from '../controllers/authController.js'

const router = Router()

router.post('/register', authController.postRegister)
router.post('/login', authController.postLogin)

export default router
