import { pool } from '../../config/database.js'
import { withTransaction } from '../../db/transaction.js'
import { getStripeClient } from '../../config/stripe.js'
import { BOOKING_STATUS } from '../credits/constants.js'
import { BookingValidationError } from '../bookings/errors.js'
import { selectBookingPolicy } from '../bookings/bookingPolicyRepository.js'
import { insertDropInBooking, lockClassRowForUpdate } from '../bookings/bookingWriteRepository.js'
import { sweepWaitlistForClass } from '../waitlist/waitlistAdvance.js'
import { sendBookingConfirmationEmail } from '../notifications/emailService.js'
import { formatClassScheduleForEmail } from '../classes/classDisplayFormat.js'
import {
  computeDropInAvailability,
  selectDropInBookingByCheckoutSession,
} from '../classes/dropInClassRepository.js'

/**
 * @param {string} paymentIntentId
 * @param {string} reason
 */
export async function refundDropInPayment(paymentIntentId, reason) {
  const stripe = getStripeClient()
  if (!stripe || !paymentIntentId) return { skipped: true }
  try {
    await stripe.refunds.create({
      payment_intent: paymentIntentId,
      reason: 'requested_by_customer',
      metadata: { reason: reason.slice(0, 450) },
    })
    return { refunded: true }
  } catch (err) {
    console.error('Drop-in refund failed:', err?.message ?? err)
    return { refunded: false, error: err?.message }
  }
}

/**
 * @param {import('stripe').Stripe.Checkout.Session} session
 */
export async function fulfillDropInFromStripeSession(session) {
  if (session.mode !== 'payment' || session.payment_status !== 'paid') {
    return { skipped: true, reason: 'not_paid' }
  }

  const meta = session.metadata ?? {}
  if (meta.kind !== 'drop_in') {
    return { skipped: true, reason: 'not_drop_in' }
  }

  const classId = meta.classId
  const guestEmail = (meta.guestEmail ?? '').trim().toLowerCase()
  const guestFullName = (meta.guestFullName ?? '').trim().slice(0, 255)
  const guestPhone = (meta.guestPhone ?? '').trim().slice(0, 64)

  if (!classId || !guestEmail || !guestFullName) {
    throw new BookingValidationError('DROP_IN_METADATA_INVALID', 'Checkout metadata is incomplete.', 400)
  }

  const checkoutSessionId = session.id
  const amountTotal =
    typeof session.amount_total === 'number' ? session.amount_total : Number(session.amount_total)

  let paymentIntentId =
    typeof session.payment_intent === 'string'
      ? session.payment_intent
      : session.payment_intent && typeof session.payment_intent === 'object'
        ? /** @type {{ id?: string }} */ (session.payment_intent).id
        : null

  return withTransaction(pool, async (client) => {
    const existing = await selectDropInBookingByCheckoutSession(client, checkoutSessionId)
    if (existing) {
      return { bookingId: existing.id, idempotent: true }
    }

    const classRow = await lockClassRowForUpdate(client, classId)
    if (!classRow) {
      if (paymentIntentId) {
        await refundDropInPayment(paymentIntentId, 'class_missing')
      }
      throw new BookingValidationError('CLASS_NOT_FOUND', 'Class not found.', 404)
    }

    if (classRow.cancelled_at != null) {
      if (paymentIntentId) await refundDropInPayment(paymentIntentId, 'class_cancelled')
      throw new BookingValidationError('CLASS_CANCELLED', 'This session was cancelled.', 409)
    }

    const policy = await selectBookingPolicy(client)
    if (!policy) {
      if (paymentIntentId) await refundDropInPayment(paymentIntentId, 'policy_missing')
      throw new BookingValidationError('POLICY_MISSING', 'Server configuration error.', 503)
    }

    if (classRow.starts_at <= new Date()) {
      if (paymentIntentId) await refundDropInPayment(paymentIntentId, 'class_started')
      throw new BookingValidationError('CLASS_STARTED', 'Class already started.', 409)
    }

    const windowOk = await client.query(
      `SELECT ($1::timestamptz > now()
               AND $1::timestamptz <= now() + make_interval(days => $2::int)) AS ok`,
      [classRow.starts_at, policy.booking_window_days],
    )
    if (!windowOk.rows[0]?.ok) {
      if (paymentIntentId) await refundDropInPayment(paymentIntentId, 'outside_booking_window')
      throw new BookingValidationError('BOOKING_OUTSIDE_WINDOW', 'Outside booking window.', 409)
    }

    const expectedPrice = Number(classRow.drop_in_price_cents)
    if (expectedPrice !== amountTotal) {
      if (paymentIntentId) await refundDropInPayment(paymentIntentId, 'amount_mismatch')
      throw new BookingValidationError(
        'PAYMENT_AMOUNT_MISMATCH',
        'Paid amount does not match the current drop-in price.',
        409,
      )
    }

    const avail = await computeDropInAvailability(client, classRow)
    if (avail.totalSeatsLeft < 1 || avail.dropSlotsLeft < 1) {
      if (paymentIntentId) await refundDropInPayment(paymentIntentId, 'class_or_dropin_full')
      throw new BookingValidationError('DROP_IN_FULL', 'No drop-in spots left.', 409)
    }

    let booking
    try {
      booking = await insertDropInBooking(client, {
        classId,
        status: BOOKING_STATUS.CONFIRMED,
        guestEmail,
        guestFullName,
        guestPhone,
        checkoutSessionId,
        paymentIntentId,
      })
    } catch (err) {
      const code = /** @type {any} */ (err).code
      if (code === '23505') {
        if (paymentIntentId) await refundDropInPayment(paymentIntentId, 'duplicate_booking')
        throw new BookingValidationError(
          'ALREADY_BOOKED',
          'This email already has a booking for this class.',
          409,
        )
      }
      throw err
    }

    await sweepWaitlistForClass(client, classId)

    const displayName = guestFullName || guestEmail.split('@')[0]
    void sendBookingConfirmationEmail({
      to: guestEmail,
      memberName: displayName,
      className: classRow.title,
      classDateTime: formatClassScheduleForEmail(classRow),
    }).catch((e) => {
      console.warn('drop-in confirmation email skipped:', e?.message ?? e)
    })

    return { bookingId: booking.id, idempotent: false }
  })
}
