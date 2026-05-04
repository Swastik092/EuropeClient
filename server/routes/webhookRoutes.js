import { Router } from 'express'
import * as paymentWebhookController from '../controllers/paymentWebhookController.js'

const router = Router()

router.post('/payment-status', paymentWebhookController.postPaymentStatusWebhook)

export default router
