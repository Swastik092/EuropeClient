import { env } from '../config/env.js'
import { getStripeClient } from '../config/stripe.js'
import { fulfillDropInFromStripeSession } from '../services/dropIn/dropInFulfillmentService.js'
import { BookingValidationError } from '../services/bookings/errors.js'

/**
 * Raw body route — Stripe signature verification.
 */
export async function postStripeWebhook(req, res, next) {
  try {
    const stripe = getStripeClient()
    const whSecret = env.stripeWebhookSecret
    if (!stripe || !whSecret) {
      return res.status(503).json({
        error: { code: 'STRIPE_WEBHOOK_DISABLED', message: 'Stripe webhook is not configured.' },
      })
    }

    const sig = req.headers['stripe-signature']
    if (typeof sig !== 'string') {
      return res.status(400).json({ error: { code: 'MISSING_SIGNATURE', message: 'Missing Stripe-Signature.' } })
    }

    const rawBody = req.body
    if (!Buffer.isBuffer(rawBody)) {
      return res.status(400).json({ error: { code: 'INVALID_BODY', message: 'Expected raw body.' } })
    }

    const event = stripe.webhooks.constructEvent(rawBody, sig, whSecret)

    if (event.type === 'checkout.session.completed') {
      const session = /** @type {import('stripe').Stripe.Checkout.Session} */ (event.data.object)
      try {
        await fulfillDropInFromStripeSession(session)
      } catch (err) {
        if (err instanceof BookingValidationError) {
          console.warn('[stripe webhook] drop-in fulfillment:', err.code, err.message)
          return res.status(200).json({ received: true, dropInWarning: err.code })
        }
        throw err
      }
    }

    return res.status(200).json({ received: true })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    if (msg.includes('Webhook signature verification failed')) {
      return res.status(400).json({ error: { code: 'INVALID_SIGNATURE', message: 'Invalid signature.' } })
    }
    return next(err)
  }
}
