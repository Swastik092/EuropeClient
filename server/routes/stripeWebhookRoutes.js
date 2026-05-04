import { Router } from 'express'
import * as stripeWebhookController from '../controllers/stripeWebhookController.js'

const router = Router()

router.post('/', stripeWebhookController.postStripeWebhook)

export default router
