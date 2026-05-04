import { Router } from 'express'
import * as dropInController from '../controllers/dropInController.js'

const router = Router()

router.get('/classes', dropInController.getDropInClasses)
router.post('/checkout', dropInController.postDropInCheckout)

export default router
