import { BOOKING_STATUS } from '../credits/constants.js'
import { consumeCreditInTransaction } from '../credits/creditService.js'
import { BookingValidationError } from './errors.js'
import { validateAndLockClassForBooking } from './bookingValidation.js'
import { insertBooking, lockBookingById } from './bookingWriteRepository.js'
import { logAudit } from '../audit/auditService.js'

export async function adminCreateBookingAtomic(client, input) {
  const { userId, classId, forceWaitlist, overrideRules } = input

  if (!overrideRules) {
    await validateAndLockClassForBooking(client, { userId, classId })
  }
  
  let booking
  try {
    booking = await insertBooking(client, {
      userId,
      classId,
      status: forceWaitlist ? BOOKING_STATUS.WAITLIST : BOOKING_STATUS.CONFIRMED,
    })
  } catch (err) {
    if (err.code === '23505') {
      throw new BookingValidationError('ALREADY_BOOKED', 'User already holds a booking record for this class.')
    }
    throw err
  }

  if (!forceWaitlist) {
    try {
      await consumeCreditInTransaction(client, { bookingId: booking.id })
    } catch (err) {
      if (!overrideRules) throw err
    }
  }

  await logAudit(client, { userId: null, actionType: 'ADMIN_BOOKING_CREATED', metadata: { classId, bookingId: booking.id, forceWaitlist, overrideRules, userId } })

  return booking
}

export async function adminMoveBookingAtomic(client, input) {
  const { bookingId, newClassId } = input
  
  const booking = await lockBookingById(client, bookingId)
  if (!booking) {
    throw new BookingValidationError('BOOKING_NOT_FOUND', 'Booking not found.')
  }
  
  const updateQuery = `
    UPDATE bookings
    SET class_id = $2, updated_at = now()
    WHERE id = $1
    RETURNING *
  `
  try {
    const res = await client.query(updateQuery, [bookingId, newClassId])
    await logAudit(client, { userId: null, actionType: 'ADMIN_BOOKING_MOVED', metadata: { bookingId, oldClassId: booking.class_id, newClassId } })
    return res.rows[0]
  } catch (err) {
    if (err.code === '23505') {
      throw new BookingValidationError('ALREADY_BOOKED', 'User already holds a booking record for the target class.')
    }
    throw err
  }
}
