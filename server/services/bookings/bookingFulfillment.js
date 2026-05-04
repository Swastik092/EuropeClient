import { BOOKING_STATUS } from '../credits/constants.js'
import { consumeCreditInTransaction } from '../credits/creditService.js'
import { BookingValidationError } from './errors.js'
import { validateAndLockClassForBooking } from './bookingValidation.js'
import { insertBooking } from './bookingWriteRepository.js'
import { logAudit } from '../audit/auditService.js'

/**
 * Validates eligibility, inserts confirmed booking (when slot available), consumes one credit.
 * Caller manages transaction boundaries and should run waitlist sweep for `classId` first when relevant.
 *
 * @param {import('pg').PoolClient} client
 * @param {{ userId: string; classId: string }} input
 */
export async function createConfirmedBookingAtomic(client, input) {
  const { userId, classId } = input

  await validateAndLockClassForBooking(client, { userId, classId })

  let booking
  try {
    booking = await insertBooking(client, {
      userId,
      classId,
      status: BOOKING_STATUS.CONFIRMED,
    })
  } catch (err) {
    if (/** @type {any} */ (err).code === '23505') {
      throw new BookingValidationError(
        'ALREADY_BOOKED',
        'You already hold a booking record for this class.',
      )
    }
    throw err
  }

  await consumeCreditInTransaction(client, { bookingId: booking.id })

  await logAudit(client, { userId, actionType: 'BOOKING_CREATED', metadata: { classId, bookingId: booking.id } })

  return booking
}
