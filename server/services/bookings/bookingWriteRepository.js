import { BOOKING_STATUS } from '../credits/constants.js'
import { BOOKING_SOURCE } from './constants.js'

/**
 * @param {import('pg').PoolClient} client
 * @param {string} classId
 */
export async function lockClassRowForUpdate(client, classId) {
  const result = await client.query(
    `SELECT id,
            title,
            coach_name,
            capacity,
            drop_in_capacity,
            drop_in_price_cents,
            starts_at,
            ends_at,
            schedule_id,
            occurrence_local_date,
            cancelled_at
     FROM classes
     WHERE id = $1
     FOR UPDATE`,
    [classId],
  )
  return result.rows[0] ?? null
}

/**
 * Bookings that still occupy a spot (cancelled releases the spot).
 * @param {import('pg').PoolClient} client
 * @param {string} classId
 */
/** Booking rows that no longer occupy a class seat for capacity/counts. */
export const BOOKING_NON_OCCUPYING_SPOT_STATUSES = [
  BOOKING_STATUS.CANCELLED_VALID,
  BOOKING_STATUS.CANCELLED_LATE,
  BOOKING_STATUS.NO_SHOW,
  BOOKING_STATUS.ATTENDED,
]

export async function countActiveBookingsForClass(client, classId) {
  const result = await client.query(
    `SELECT COUNT(*)::int AS n
     FROM bookings
     WHERE class_id = $1
       AND status NOT IN ($2, $3, $4, $5)`,
    [classId, ...BOOKING_NON_OCCUPYING_SPOT_STATUSES],
  )
  return result.rows[0]?.n ?? 0
}

/**
 * Slots reserved during manual waitlist confirmation window (FIFO offer not yet booked).
 * @param {import('pg').PoolClient} client
 * @param {string} classId
 */
export async function countConfirmationHoldsForClass(client, classId) {
  const result = await client.query(
    `SELECT COUNT(*)::int AS n
     FROM class_waitlist
     WHERE class_id = $1
       AND status = 'pending'
       AND confirmation_deadline IS NOT NULL
       AND confirmation_deadline > now()`,
    [classId],
  )
  return result.rows[0]?.n ?? 0
}

/**
 * @param {import('pg').PoolClient} client
 * @param {string} classId
 * @param {number} capacity
 */
export async function countAvailableBookingSlots(client, classId, capacity) {
  const booked = await countActiveBookingsForClass(client, classId)
  const holds = await countConfirmationHoldsForClass(client, classId)
  return Math.max(0, capacity - booked - holds)
}

/**
 * Active drop-in bookings (occupy a drop-in slot and a class seat).
 * @param {import('pg').PoolClient} client
 * @param {string} classId
 */
export async function countActiveDropInBookingsForClass(client, classId) {
  const result = await client.query(
    `SELECT COUNT(*)::int AS n
     FROM bookings
     WHERE class_id = $1
       AND booking_source = $2
       AND status NOT IN ($3, $4, $5, $6)`,
    [classId, BOOKING_SOURCE.DROP_IN, ...BOOKING_NON_OCCUPYING_SPOT_STATUSES],
  )
  return result.rows[0]?.n ?? 0
}

/**
 * @param {import('pg').PoolClient} client
 * @param {{
 *   bookingId: string
 *   userId: string | null
 *   status: string
 *   outcomeType: string
 *   outcomeAffectedCreditId?: string | null
 * }} row
 */
export async function updateBookingWithOutcome(client, row) {
  const {
    bookingId,
    userId,
    status,
    outcomeType,
    outcomeAffectedCreditId = null,
  } = row

  const returning = `RETURNING id,
            user_id,
            class_id,
            status,
            charged_credit_id,
            credit_returned_at,
            outcome_type,
            outcome_recorded_at,
            outcome_affected_credit_id,
            created_at,
            updated_at`

  if (userId != null) {
    const result = await client.query(
      `UPDATE bookings
          SET status = $3,
              outcome_type = $4,
              outcome_recorded_at = now(),
              outcome_affected_credit_id = $5,
              updated_at = now()
        WHERE id = $1 AND user_id = $2
       ${returning}`,
      [bookingId, userId, status, outcomeType, outcomeAffectedCreditId],
    )
    return result.rows[0] ?? null
  }

  const result = await client.query(
    `UPDATE bookings
        SET status = $2,
            outcome_type = $3,
            outcome_recorded_at = now(),
            outcome_affected_credit_id = $4,
            updated_at = now()
      WHERE id = $1
     ${returning}`,
    [bookingId, status, outcomeType, outcomeAffectedCreditId],
  )
  return result.rows[0] ?? null
}

/**
 * @param {import('pg').PoolClient} client
 * @param {object} row
 * @param {string} row.userId
 * @param {string} row.classId
 * @param {string} row.status
 */
export async function insertBooking(client, row) {
  const result = await client.query(
    `INSERT INTO bookings (user_id, class_id, status)
     VALUES ($1, $2, $3)
     RETURNING id,
             user_id,
             class_id,
             status,
             charged_credit_id,
             credit_returned_at,
             outcome_type,
             outcome_recorded_at,
             outcome_affected_credit_id,
             created_at,
             updated_at`,
    [row.userId, row.classId, row.status],
  )
  return result.rows[0]
}

/**
 * Paid drop-in: no user account, no credit consumption.
 * @param {import('pg').PoolClient} client
 * @param {object} row
 * @param {string} row.classId
 * @param {string} row.guestEmail
 * @param {string} row.guestFullName
 * @param {string} row.guestPhone
 * @param {string} row.checkoutSessionId
 * @param {string | null} row.paymentIntentId
 */
export async function insertDropInBooking(client, row) {
  const result = await client.query(
    `INSERT INTO bookings (
       user_id,
       class_id,
       status,
       booking_source,
       guest_email,
       guest_full_name,
       guest_phone,
       drop_in_checkout_session_id,
       drop_in_payment_intent_id
     )
     VALUES (NULL, $1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING id,
             user_id,
             class_id,
             status,
             booking_source,
             guest_email,
             guest_full_name,
             guest_phone,
             charged_credit_id,
             credit_returned_at,
             outcome_type,
             outcome_recorded_at,
             outcome_affected_credit_id,
             created_at,
             updated_at`,
    [
      row.classId,
      row.status,
      BOOKING_SOURCE.DROP_IN,
      row.guestEmail,
      row.guestFullName,
      row.guestPhone,
      row.checkoutSessionId,
      row.paymentIntentId ?? null,
    ],
  )
  return result.rows[0]
}

/**
 * @param {import('pg').PoolClient} client
 * @param {string} userId
 */
export async function userExists(client, userId) {
  const result = await client.query(`SELECT 1 FROM users WHERE id = $1`, [userId])
  return result.rowCount > 0
}
