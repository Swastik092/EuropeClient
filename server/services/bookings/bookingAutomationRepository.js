import { BOOKING_STATUS } from '../credits/constants.js'

/**
 * Confirmed bookings for classes whose end time is older than grace — candidates for automated no-show.
 * @param {import('pg').PoolClient} client
 * @param {number} graceMinutes
 */
export async function lockNoShowEligibleBookingRows(client, graceMinutes) {
  const gm = Number.isFinite(graceMinutes) ? Math.floor(graceMinutes) : 0
  const result = await client.query(
    `SELECT b.id, b.user_id, b.class_id, b.status, b.charged_credit_id
       FROM bookings b
       INNER JOIN classes c ON c.id = b.class_id
      WHERE b.status = $1
        AND c.ends_at < now() - (($2::int) * interval '1 minute')
      ORDER BY c.ends_at ASC, b.id
      FOR UPDATE OF b SKIP LOCKED`,
    [BOOKING_STATUS.CONFIRMED, gm],
  )
  return result.rows
}
