import { BOOKING_STATUS } from '../credits/constants.js'

/**
 * Bookings for a class (excludes valid/late cancelled only).
 * @param {import('pg').Pool | import('pg').PoolClient} executor
 */
export async function selectClassRosterWithMembers(executor, classId) {
  const result = await executor.query(
    `SELECT b.id AS booking_id,
            b.user_id AS member_user_id,
            b.booking_source,
            b.guest_email,
            b.guest_full_name,
            b.guest_phone,
            b.status AS booking_status,
            b.charged_credit_id,
            b.outcome_type,
            b.outcome_recorded_at,
            u.email AS member_email,
            u.full_name AS member_full_name
       FROM bookings b
       LEFT JOIN users u ON u.id = b.user_id
      WHERE b.class_id = $1
        AND b.status NOT IN ($2, $3)
      ORDER BY
        CASE WHEN b.user_id IS NOT NULL THEN 0 ELSE 1 END,
        COALESCE(u.full_name, b.guest_full_name) NULLS LAST,
        COALESCE(u.email, b.guest_email) ASC`,
    [classId, BOOKING_STATUS.CANCELLED_VALID, BOOKING_STATUS.CANCELLED_LATE],
  )
  return result.rows
}
