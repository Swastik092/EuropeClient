import { withTransaction } from '../../db/transaction.js'
import { BOOKING_OUTCOME_TYPE } from '../bookings/outcomeConstants.js'
import { BookingValidationError } from '../bookings/errors.js'
import { lockClassRowForUpdate, updateBookingWithOutcome } from '../bookings/bookingWriteRepository.js'
import {
  consumeCreditInTransaction,
  logNoShowForfeitInTransaction,
} from '../credits/creditService.js'
import { BOOKING_STATUS } from '../credits/constants.js'
import { lockBookingById } from '../credits/bookingRepository.js'
import { selectBookingPolicy } from '../bookings/bookingPolicyRepository.js'
import { assertUserHasCoachRole } from '../coach/coachAssertions.js'
import { ATTENDANCE_VERDICT } from './attendanceConstants.js'
import { insertAttendanceLog } from './attendanceLogRepository.js'
import { selectClassesWithOccupancyForLocalDate } from '../coach/coachScheduleRepository.js'

/**
 * @param {{ pool: import('pg').Pool; localIsoDate: string }} input
 */
export async function listCoachDailyClassesWithOccupancy(input) {
  const { pool, localIsoDate } = input
  const policy = await selectBookingPolicy(pool)
  const tz = policy?.calendar_timezone ?? 'UTC'
  const rows = await selectClassesWithOccupancyForLocalDate(pool, {
    calendarTimezone: tz,
    localIsoDate,
  })
  return { calendarTimezone: tz, classes: rows }
}

/**
 * @param {{ pool: import('pg').Pool; coachUserId: string; classId: string; bookingId: string; verdict: string }} input
 */
export async function coachRecordAttendanceOutcome(input) {
  const { pool, coachUserId, classId, bookingId, verdict } = input

  if (verdict !== ATTENDANCE_VERDICT.PRESENT && verdict !== ATTENDANCE_VERDICT.NO_SHOW) {
    throw new BookingValidationError('ATTENDANCE_INVALID_VERDICT', 'verdict must be present or no_show.')
  }

  return withTransaction(pool, async (client) => {
    await assertUserHasCoachRole(client, coachUserId)

    const classRow = await lockClassRowForUpdate(client, classId)
    if (!classRow) {
      throw new BookingValidationError('CLASS_NOT_FOUND', 'Class not found.')
    }

    const tooEarly = await client.query(`SELECT starts_at > now() AS bad FROM classes WHERE id = $1`, [
      classId,
    ])
    if (tooEarly.rows[0]?.bad) {
      throw new BookingValidationError(
        'ATTENDANCE_TOO_EARLY',
        'Attendance cannot be recorded before this class begins.',
      )
    }

    const booking = await lockBookingById(client, bookingId)
    if (!booking) {
      throw new BookingValidationError('BOOKING_NOT_FOUND', 'Booking not found.')
    }

    if (booking.class_id !== classId) {
      throw new BookingValidationError('BOOKING_CLASS_MISMATCH', 'This booking does not belong to this class.')
    }

    if (booking.status !== BOOKING_STATUS.CONFIRMED) {
      throw new BookingValidationError(
        'ATTENDANCE_NOT_ELIGIBLE',
        'Attendance can only be recorded for bookings that are still confirmed.',
        409,
      )
    }

    const bookingStatusBefore = booking.status
    let bookingStatusAfter
    let creditConsumedOnMark = false
    /** @type {string | null} */
    let affectedCreditId = booking.charged_credit_id ?? null

    if (verdict === ATTENDANCE_VERDICT.PRESENT) {
      bookingStatusAfter = BOOKING_STATUS.ATTENDED
      await updateBookingWithOutcome(client, {
        bookingId,
        userId: booking.user_id,
        status: BOOKING_STATUS.ATTENDED,
        outcomeType: BOOKING_OUTCOME_TYPE.ATTENDED,
        outcomeAffectedCreditId: booking.charged_credit_id,
      })
    } else {
      bookingStatusAfter = BOOKING_STATUS.NO_SHOW

      if (booking.charged_credit_id) {
        await updateBookingWithOutcome(client, {
          bookingId,
          userId: booking.user_id,
          status: BOOKING_STATUS.NO_SHOW,
          outcomeType: BOOKING_OUTCOME_TYPE.NO_SHOW,
          outcomeAffectedCreditId: booking.charged_credit_id,
        })
        await logNoShowForfeitInTransaction(client, { bookingId })
      } else if (booking.user_id) {
        await consumeCreditInTransaction(client, { bookingId })
        const charged = await lockBookingById(client, bookingId)
        affectedCreditId = charged?.charged_credit_id ?? null
        creditConsumedOnMark = true
        await updateBookingWithOutcome(client, {
          bookingId,
          userId: booking.user_id,
          status: BOOKING_STATUS.NO_SHOW,
          outcomeType: BOOKING_OUTCOME_TYPE.NO_SHOW,
          outcomeAffectedCreditId: affectedCreditId,
        })
      } else {
        await updateBookingWithOutcome(client, {
          bookingId,
          userId: null,
          status: BOOKING_STATUS.NO_SHOW,
          outcomeType: BOOKING_OUTCOME_TYPE.NO_SHOW,
          outcomeAffectedCreditId: null,
        })
      }
    }

    const logRow = await insertAttendanceLog(client, {
      bookingId,
      classId,
      memberUserId: booking.user_id,
      coachUserId,
      verdict,
      bookingStatusBefore,
      bookingStatusAfter,
      creditConsumedOnMark,
      affectedCreditId,
    })

    return { booking: await lockBookingById(client, bookingId), attendanceLog: logRow }
  })
}
