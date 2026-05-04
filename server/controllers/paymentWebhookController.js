import { handlePaymentWebhook } from '../services/payments/paymentWebhookService.js'

/** POST webhook: payment provider → update payment row, subscription, billing block. */
export async function postPaymentStatusWebhook(req, res, next) {
  try {
    const payload = await handlePaymentWebhook(req)
    return res.status(200).json({ ok: true, ...payload })
  } catch (err) {
    return next(err)
  }
}
