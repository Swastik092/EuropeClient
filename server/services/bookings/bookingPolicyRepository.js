import { BOOKING_STATUS } from '../credits/constants.js'

import { BookingValidationError } from './errors.js'

/** @typedef {object} BookingPolicyRow */
/** @property {number} booking_window_days */
/** @property {number} cancellation_cutoff_hours */
/** @property {number} max_bookings_per_calendar_day */
/** @property {number} max_bookings_per_calendar_week */
/** @property {string} calendar_timezone */

export const BOOKING_POLICY_SINGLETON_ID = 1

/**
 * @param {import('pg').PoolClient} client
 * @returns {Promise<BookingPolicyRow>}
 */
export async function lockBookingPolicyForUpdate(client) {
  const result = await client.query(
    `SELECT id,
            booking_window_days,
            cancellation_cutoff_hours,
            max_bookings_per_calendar_day,
            max_bookings_per_calendar_week,
            calendar_timezone,
            updated_at
       FROM booking_policies
      WHERE id = $1
      FOR UPDATE`,
    [BOOKING_POLICY_SINGLETON_ID],
  )
  const row = result.rows[0]
  if (!row) {
    throw new BookingValidationError(
      'POLICY_MISSING',
      'Booking policies are not configured on the server. Run migrations.',
      503,
    )
  }
  return row
}

/**
 * Read-only snapshot (no lock).
 * @param {import('pg').Pool | import('pg').PoolClient} executor
 */
export async function selectBookingPolicy(executor) {
  const result = await executor.query(
    `SELECT booking_window_days,
            cancellation_cutoff_hours,
            max_bookings_per_calendar_day,
            max_bookings_per_calendar_week,
            calendar_timezone,
            updated_at
       FROM booking_policies
      WHERE id = $1`,
    [BOOKING_POLICY_SINGLETON_ID],
  )
  return result.rows[0] ?? null
}

/**
 * @param {import('pg').PoolClient} client
 * @param {object} p
 */
export async function updateBookingPolicyRow(client, p) {
  const {
    bookingWindowDays,
    cancellationCutoffHours,
    maxPerDay,
    maxPerWeek,
    calendarTimezone,
  } = p
  await client.query(
    `UPDATE booking_policies
        SET booking_window_days = $2,
            cancellation_cutoff_hours = $3,
            max_bookings_per_calendar_day = $4,
            max_bookings_per_calendar_week = $5,
            calendar_timezone = $6,
            updated_at = now()
      WHERE id = $1`,
    [
      BOOKING_POLICY_SINGLETON_ID,
      bookingWindowDays,
      cancellationCutoffHours,
      maxPerDay,
      maxPerWeek,
      calendarTimezone,
    ],
  )
}

/**
 * Confirmed bookings whose class session overlaps [startsAt, endsAt) interval.
 * Overlap predicate: existing.starts < newEnd AND existing.ends > newStart
 * @param {import('pg').PoolClient} client
 */
export async function countConfirmedOverlappingSessionsForUser(client, input) {
  const { userId, startsAt, endsAt } = input
  const result = await client.query(
    `SELECT COUNT(*)::int AS n
       FROM bookings b
       INNER JOIN classes c ON c.id = b.class_id
      WHERE b.user_id = $1
        AND b.status = $2
        AND c.starts_at < $4
        AND c.ends_at > $3`,
    [userId, BOOKING_STATUS.CONFIRMED, startsAt, endsAt],
  )
  return result.rows[0]?.n ?? 0
}

/**
 * @param {import('pg').PoolClient} client
 */
export async function countConfirmedBookingsForUserOnLocalCalendarDate(client, input) {
  const { userId, refStartsAt, calendarTimezone } = input
  const result = await client.query(
    `SELECT COUNT(*)::int AS n
       FROM bookings b
       INNER JOIN classes c ON c.id = b.class_id
      WHERE b.user_id = $1
        AND b.status = $2
        AND (c.starts_at AT TIME ZONE $3)::date =
            ($4 AT TIME ZONE $3)::date`,
    [userId, BOOKING_STATUS.CONFIRMED, calendarTimezone, refStartsAt],
  )
  return result.rows[0]?.n ?? 0
}

/**
 * ISO week buckets in the configured local timezone (PostgreSQL date_trunc week, Monday-based).
 * @param {import('pg').PoolClient} client
 */
export async function countConfirmedBookingsForUserInLocalIsoWeek(client, input) {
  const { userId, refStartsAt, calendarTimezone } = input
  const result = await client.query(
    `SELECT COUNT(*)::int AS n
       FROM bookings b
       INNER JOIN classes c ON c.id = b.class_id
      WHERE b.user_id = $1
        AND b.status = $2
        AND date_trunc(
              'week',
              (c.starts_at AT TIME ZONE $3)::timestamp
            )
            = date_trunc(
              'week',
              ($4 AT TIME ZONE $3)::timestamp
            )`,
    [userId, BOOKING_STATUS.CONFIRMED, calendarTimezone, refStartsAt],
  )
  return result.rows[0]?.n ?? 0
}
