/**
 * Append-only attendance log (coach verdict + bookkeeping).
 * @param {import('pg').PoolClient} client
 */
export async function insertAttendanceLog(client, row) {
  const result = await client.query(
    `INSERT INTO attendance_logs (
       booking_id,
       class_id,
       member_user_id,
       coach_user_id,
       verdict,
       booking_status_before,
       booking_status_after,
       credit_consumed_on_mark,
       affected_credit_id
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING id,
               booking_id,
               class_id,
               member_user_id,
               coach_user_id,
               verdict,
               booking_status_before,
               booking_status_after,
               credit_consumed_on_mark,
               affected_credit_id,
               recorded_at`,
    [
      row.bookingId,
      row.classId,
      row.memberUserId,
      row.coachUserId,
      row.verdict,
      row.bookingStatusBefore,
      row.bookingStatusAfter,
      row.creditConsumedOnMark,
      row.affectedCreditId,
    ],
  )
  return result.rows[0]
}
