import { BOOKING_STATUS } from '../credits/constants.js'
import { BOOKING_SOURCE } from '../bookings/constants.js'
import {
  countActiveBookingsForClass,
  countActiveDropInBookingsForClass,
  countConfirmationHoldsForClass,
} from '../bookings/bookingWriteRepository.js'

/**
 * Upcoming classes that sell drop-ins (admin enabled capacity + price).
 * @param {import('pg').Pool | import('pg').PoolClient} executor
 */
export async function selectUpcomingClassesForDropIn(executor) {
  const result = await executor.query(
    `SELECT c.id,
            c.title,
            c.coach_name,
            c.starts_at,
            c.ends_at,
            c.capacity::int AS capacity,
            c.drop_in_capacity::int AS drop_in_capacity,
            c.drop_in_price_cents::int AS drop_in_price_cents,
            (
              SELECT COUNT(*)::int
              FROM bookings b
              WHERE b.class_id = c.id
                AND b.status NOT IN ($1, $2)
            ) AS booked_count,
            (
              SELECT COUNT(*)::int
              FROM class_waitlist cw
              WHERE cw.class_id = c.id
                AND cw.status = 'pending'
                AND cw.confirmation_deadline IS NOT NULL
                AND cw.confirmation_deadline > now()
            ) AS hold_count
       FROM classes c
      WHERE c.starts_at > now()
        AND c.cancelled_at IS NULL
        AND c.drop_in_capacity > 0
        AND c.drop_in_price_cents > 0
      ORDER BY c.starts_at ASC`,
    [BOOKING_STATUS.CANCELLED_VALID, BOOKING_STATUS.CANCELLED_LATE],
  )
  return result.rows
}

/**
 * @param {import('pg').PoolClient} client
 * @param {string} classId
 */
export async function selectClassByIdForDropIn(client, classId) {
  const result = await client.query(
    `SELECT id,
            title,
            coach_name,
            starts_at,
            ends_at,
            capacity::int AS capacity,
            drop_in_capacity::int AS drop_in_capacity,
            drop_in_price_cents::int AS drop_in_price_cents
       FROM classes
      WHERE id = $1
        AND cancelled_at IS NULL`,
    [classId],
  )
  return result.rows[0] ?? null
}

/**
 * @param {import('pg').PoolClient} client
 * @param {string} checkoutSessionId
 */
export async function selectDropInBookingByCheckoutSession(client, checkoutSessionId) {
  const result = await client.query(
    `SELECT id,
            class_id,
            guest_email,
            guest_full_name,
            status,
            drop_in_checkout_session_id
       FROM bookings
      WHERE drop_in_checkout_session_id = $1
        AND booking_source = $2`,
    [checkoutSessionId, BOOKING_SOURCE.DROP_IN],
  )
  return result.rows[0] ?? null
}

/**
 * @param {import('pg').Pool | import('pg').PoolClient} executor
 */
export async function selectAdminClassesWithDropIn(executor) {
  const result = await executor.query(
    `SELECT id,
            title,
            coach_name,
            starts_at,
            ends_at,
            capacity::int AS capacity,
            drop_in_capacity::int AS drop_in_capacity,
            drop_in_price_cents::int AS drop_in_price_cents,
            schedule_id,
            occurrence_local_date,
            cancelled_at,
            updated_at
       FROM classes
      WHERE starts_at > now() - interval '2 days'
      ORDER BY starts_at ASC`,
  )
  return result.rows
}

/**
 * @param {import('pg').PoolClient} client
 * @param {string} classId
 * @param {number} dropInCapacity
 * @param {number} dropInPriceCents
 */
export async function updateClassDropInSettings(client, classId, dropInCapacity, dropInPriceCents) {
  const result = await client.query(
    `UPDATE classes
        SET drop_in_capacity = $2,
            drop_in_price_cents = $3,
            updated_at = now()
      WHERE id = $1
      RETURNING id,
                title,
                capacity,
                drop_in_capacity,
                drop_in_price_cents,
                starts_at`,
    [classId, dropInCapacity, dropInPriceCents],
  )
  return result.rows[0] ?? null
}

/**
 * Remaining drop-in slots and total class seats (for UI / checkout guard).
 * @param {import('pg').PoolClient} client
 * @param {object} classRow from lockClassRowForUpdate
 */
export async function computeDropInAvailability(client, classRow) {
  const capacity = Number(classRow.capacity)
  const dropCap = Number(classRow.drop_in_capacity)
  const booked = await countActiveBookingsForClass(client, classRow.id)
  const holds = await countConfirmationHoldsForClass(client, classRow.id)
  const totalSeatsLeft = Math.max(0, capacity - booked - holds)
  const dropTaken = await countActiveDropInBookingsForClass(client, classRow.id)
  const dropSlotsLeft = Math.max(0, dropCap - dropTaken)
  return {
    totalSeatsLeft,
    dropSlotsLeft,
    dropTaken,
    booked,
    holds,
  }
}
