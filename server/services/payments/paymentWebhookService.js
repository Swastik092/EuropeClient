import crypto from 'crypto'
import { pool } from '../../config/database.js'
import { env } from '../../config/env.js'
import { withTransaction } from '../../db/transaction.js'
import { PAYMENT_STATUS } from '../bookings/constants.js'
import { sendPaymentFailureEmail, sendRenewalSuccessEmail } from '../notifications/emailService.js'
import { PaymentWebhookError } from './errors.js'
import {
  expireActiveUserPlans,
  fetchUserBrief,
  persistPayment,
  planExists,
  setUserBookingBlocked,
  upsertActiveUserPlan,
} from './paymentWebhookRepository.js'
import { logAudit } from '../audit/auditService.js'

function verifyWebhookSecret(providedSecret) {
  const expected = env.paymentWebhookSecret
  if (!expected) {
    throw new PaymentWebhookError(
      'WEBHOOK_NOT_CONFIGURED',
      'Payment webhook secret is not configured.',
      503,
    )
  }

  const p = typeof providedSecret === 'string' ? providedSecret : ''
  const a = Buffer.from(expected, 'utf8')
  const b = Buffer.from(p, 'utf8')

  if (a.length !== b.length) {
    throw new PaymentWebhookError('INVALID_WEBHOOK_SECRET', 'Invalid webhook secret.', 401)
  }
  if (!crypto.timingSafeEqual(a, b)) {
    throw new PaymentWebhookError('INVALID_WEBHOOK_SECRET', 'Invalid webhook secret.', 401)
  }
}

function parseTimestamp(value, fieldLabel) {
  if (value == null || value === '') return null
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) {
    throw new PaymentWebhookError('INVALID_PAYLOAD', `Invalid ${fieldLabel}.`)
  }
  return d
}

function formatEuroFromCents(cents) {
  const euros = cents / 100
  return new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(euros)
}

function parseAmountCents(value) {
  if (value == null || value === '') return 0
  const n = typeof value === 'string' ? Number.parseInt(value, 10) : Number(value)
  if (!Number.isFinite(n) || !Number.isInteger(n) || n < 0) {
    throw new PaymentWebhookError('INVALID_PAYLOAD', 'amountCents must be a non-negative integer.')
  }
  return n
}

/**
 * Processes a payment-provider webhook (`success` | `failed` | `pending`).
 *
 * Payload shape:
 * - `secret` (string) provider shared secret OR pass `Authorization`/`x-webhook-secret` in middleware later
 * - `status`: `success` | `failed` | `pending`
 * - `userId` (uuid string)
 * - `planId` (uuid) required when `success`
 * - `amountCents` (number, optional)
 * - `externalId` (string, optional) provider reference for upserts
 * - `description` (string, optional)
 * - `currentPeriodStart` / `currentPeriodEnd` ISO strings optional for activating plan periods
 *
 * @param {object} payload
 */
export async function handlePaymentWebhook(req) {
  const provided =
    typeof req.headers?.['x-webhook-secret'] === 'string'
      ? req.headers['x-webhook-secret']
      : req.body?.secret

  verifyWebhookSecret(provided)

  const body = req.body ?? {}
  const userId = body.userId ?? body.user_id
  const rawStatus =
    typeof body.status === 'string' ? body.status.trim().toLowerCase() : null
  const planId = body.planId ?? body.plan_id
  const amountCents = parseAmountCents(body.amountCents ?? body.amount_cents)
  const externalId =
    typeof body.externalId === 'string'
      ? body.externalId.trim()
      : typeof body.external_id === 'string'
        ? body.external_id.trim()
        : ''
  const description =
    typeof body.description === 'string' ? body.description : null
  const paidAtIso = typeof body.paidAt === 'string' ? body.paidAt : null

  if (!userId || typeof userId !== 'string') {
    throw new PaymentWebhookError('INVALID_PAYLOAD', 'userId is required.')
  }

  const status =
    rawStatus === 'success'
      ? 'success'
      : rawStatus === 'failed'
        ? 'failed'
        : rawStatus === 'pending'
          ? 'pending'
          : null

  if (!status) {
    throw new PaymentWebhookError(
      'INVALID_PAYLOAD',
      'status must be one of: success, failed, pending.',
    )
  }

  const periodStart = parseTimestamp(body.currentPeriodStart ?? body.current_period_start, 'currentPeriodStart')
  const periodEnd = parseTimestamp(body.currentPeriodEnd ?? body.current_period_end, 'currentPeriodEnd')

  return withTransaction(pool, async (client) => {
    const user = await fetchUserBrief(client, userId)
    if (!user) {
      throw new PaymentWebhookError('USER_NOT_FOUND', 'User not found.', 404)
    }

    if (status === 'success') {
      if (!planId || typeof planId !== 'string') {
        throw new PaymentWebhookError('INVALID_PAYLOAD', 'planId is required when status is success.')
      }
      const hasPlan = await planExists(client, planId)
      if (!hasPlan) {
        throw new PaymentWebhookError('PLAN_NOT_FOUND', 'Plan not found.', 404)
      }

      const paymentRow = await persistPayment(client, {
        userId,
        status: PAYMENT_STATUS.COMPLETED,
        amountCents,
        description,
        externalId: externalId || null,
      })

      await expireActiveUserPlans(client, userId)
      await setUserBookingBlocked(client, userId, false)
      await upsertActiveUserPlan(client, {
        userId,
        planId,
        periodStart,
        periodEnd,
      })

      if (periodEnd) {
        void sendRenewalSuccessEmail({
          to: user.email,
          memberName: user.full_name || 'Member',
          planName: 'Membership Plan', // or fetch actual plan name
          nextBillingDate: new Date(periodEnd).toISOString().slice(0, 10),
        }).catch(err => console.warn('renewal success email skipped:', err))
      }

      await logAudit(client, { userId, actionType: 'PAYMENT_STATUS_CHANGED', metadata: { status, amountCents, externalId } })

      return { handled: status, payment: paymentRow }
    }

    if (status === 'pending') {
      const paymentRow = await persistPayment(client, {
        userId,
        status: PAYMENT_STATUS.PENDING,
        amountCents,
        description,
        externalId: externalId || null,
      })

      await logAudit(client, { userId, actionType: 'PAYMENT_STATUS_CHANGED', metadata: { status, amountCents, externalId } })

      return { handled: status, payment: paymentRow }
    }

    /** failed */
    const paymentRow = await persistPayment(client, {
      userId,
      status: PAYMENT_STATUS.FAILED,
      amountCents,
      description,
      externalId: externalId || null,
    })

    await expireActiveUserPlans(client, userId)
    await setUserBookingBlocked(client, userId, true)

    void sendPaymentFailureEmail({
      to: user.email,
      memberName: user.full_name || user.email.split('@')[0],
      amount: formatEuroFromCents(amountCents),
      paymentDate: paidAtIso || new Date().toISOString().slice(0, 10),
    }).catch((err) => {
      console.warn('payment failure notification email skipped:', err?.message ?? err)
    })

    await logAudit(client, { userId, actionType: 'PAYMENT_STATUS_CHANGED', metadata: { status, amountCents, externalId } })

    return { handled: status, payment: paymentRow }
  })
}
