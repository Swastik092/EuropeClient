import { BOOKING_STATUS } from '../credits/constants.js'
import {
  logNoShowForfeitInTransaction,
} from '../credits/creditService.js'
import { lockBookingById } from '../credits/bookingRepository.js'
import { sweepWaitlistForClass } from '../waitlist/waitlistAdvance.js'
import { lockNoShowEligibleBookingRows } from './bookingAutomationRepository.js'
import { BOOKING_OUTCOME_TYPE } from './outcomeConstants.js'
import { updateBookingWithOutcome } from './bookingWriteRepository.js'

/**
 * Marks still-confirmed bookings as no-show after class end (+ grace).
 * Credit was already consumed at booking time; forfeiture ledger records the outcome (delta 0).
 *
 * @param {import('pg').PoolClient} client
 * @param {number} graceMinutes minutes after class `ends_at` before processing (0 = eligible as soon as class ends)
 */
export async function applyAutoNoShowsInTransaction(client, graceMinutes) {
  const gm = Number.isFinite(graceMinutes)
    ? Math.min(1440, Math.max(0, Math.floor(graceMinutes)))
    : 0

  const candidates = await lockNoShowEligibleBookingRows(client, gm)
  let processed = 0

  for (const row of candidates) {
    const booking = await lockBookingById(client, row.id)
    if (!booking || booking.status !== BOOKING_STATUS.CONFIRMED) {
      continue
    }

    await updateBookingWithOutcome(client, {
      bookingId: booking.id,
      userId: booking.user_id,
      status: BOOKING_STATUS.NO_SHOW,
      outcomeType: BOOKING_OUTCOME_TYPE.NO_SHOW,
      outcomeAffectedCreditId: booking.charged_credit_id,
    })

    if (booking.charged_credit_id) {
      await logNoShowForfeitInTransaction(client, { bookingId: booking.id })
    }

    await sweepWaitlistForClass(client, booking.class_id)

    processed += 1
  }

  return { processed, scanned: candidates.length }
}
