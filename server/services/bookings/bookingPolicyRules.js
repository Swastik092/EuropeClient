import { BookingValidationError } from './errors.js'
import {
  countConfirmedBookingsForUserInLocalIsoWeek,
  countConfirmedBookingsForUserOnLocalCalendarDate,
  countConfirmedOverlappingSessionsForUser,
} from './bookingPolicyRepository.js'

/**
 * @param {import('pg').PoolClient} client
 * @param {{
 *   userId: string
 *   classRow: { id: string; starts_at: Date; ends_at: Date }
 *   policy: { booking_window_days: number; calendar_timezone: string }
 * }} ctx
 */
export async function enforceBookingPoliciesForCreate(client, ctx) {
  const { userId, classRow, policy } = ctx
  const startsAt = classRow.starts_at
  const endsAt = classRow.ends_at

  const windowOk = await client.query(
    `SELECT ($1::timestamptz > now()
             AND $1::timestamptz <= now() + make_interval(days => $2::int)) AS ok`,
    [startsAt, policy.booking_window_days],
  )
  if (!windowOk.rows[0]?.ok) {
    throw new BookingValidationError(
      'BOOKING_OUTSIDE_WINDOW',
      `Booking is only allowed for classes starting within the next ${policy.booking_window_days} day(s) and in the future.`,
    )
  }

  if (startsAt >= endsAt) {
    throw new BookingValidationError('CLASS_INVALID_SCHEDULE', 'This class has an invalid schedule window.')
  }

  const overlaps = await countConfirmedOverlappingSessionsForUser(client, {
    userId,
    startsAt,
    endsAt,
  })
  if (overlaps > 0) {
    throw new BookingValidationError(
      'BOOKING_SLOT_CONFLICT',
      'You already have another booking that overlaps this class time.',
    )
  }

  const tz = policy.calendar_timezone
  const maxDay = Number(policy.max_bookings_per_calendar_day)
  if (maxDay > 0) {
    const dayCount = await countConfirmedBookingsForUserOnLocalCalendarDate(client, {
      userId,
      refStartsAt: startsAt,
      calendarTimezone: tz,
    })
    if (dayCount >= maxDay) {
      throw new BookingValidationError(
        'BOOKING_DAY_LIMIT',
        `You may book at most ${maxDay} confirmed session(s) per calendar day (in the gym timezone).`,
      )
    }
  }

  const maxWeek = Number(policy.max_bookings_per_calendar_week)
  if (maxWeek > 0) {
    const weekCount = await countConfirmedBookingsForUserInLocalIsoWeek(client, {
      userId,
      refStartsAt: startsAt,
      calendarTimezone: tz,
    })
    if (weekCount >= maxWeek) {
      throw new BookingValidationError(
        'BOOKING_WEEK_LIMIT',
        `You may book at most ${maxWeek} confirmed session(s) per ISO week (in the gym timezone).`,
      )
    }
  }
}
