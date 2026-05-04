import { BOOKING_STATUS } from '../credits/constants.js'

/**
 * @param {import('pg').PoolClient} client
 * @param {string} userId
 */
export async function selectBookingsWithClassesForUser(client, userId) {
  const result = await client.query(
    `SELECT b.id,
            b.status,
            b.class_id,
            b.created_at,
            b.updated_at,
            b.outcome_type,
            b.outcome_recorded_at,
            b.outcome_affected_credit_id,
            c.title AS class_title,
            c.coach_name AS class_coach_name,
            c.starts_at AS class_starts_at,
            c.ends_at AS class_ends_at
     FROM bookings b
     INNER JOIN classes c ON c.id = b.class_id
     WHERE b.user_id = $1
       AND b.status NOT IN ($2, $3)
     ORDER BY c.starts_at ASC`,
    [userId, BOOKING_STATUS.CANCELLED_VALID, BOOKING_STATUS.CANCELLED_LATE],
  )
  return result.rows
}
