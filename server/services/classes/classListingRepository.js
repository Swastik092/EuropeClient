import { BOOKING_STATUS } from '../credits/constants.js'

/**
 * Upcoming sessions with occupancy for member scheduling UI.
 * @param {import('pg').PoolClient} client
 */
export async function selectUpcomingClassesWithAvailability(client) {
  const result = await client.query(
    `SELECT c.id,
            c.title,
            c.coach_name,
            c.starts_at,
            c.ends_at,
            c.capacity::int AS capacity,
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
     ORDER BY c.starts_at ASC`,
    [BOOKING_STATUS.CANCELLED_VALID, BOOKING_STATUS.CANCELLED_LATE],
  )
  return result.rows
}
