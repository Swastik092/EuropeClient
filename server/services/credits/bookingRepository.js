/**
 * @param {import('pg').PoolClient} client
 * @param {string} bookingId
 */
export async function lockBookingById(client, bookingId) {
  const result = await client.query(
    `SELECT id, user_id, class_id, status, charged_credit_id, credit_returned_at
     FROM bookings
     WHERE id = $1
     FOR UPDATE`,
    [bookingId],
  )
  return result.rows[0] ?? null
}

/**
 * @param {import('pg').PoolClient} client
 * @param {string} bookingId
 * @param {string} creditId
 */
export async function setBookingChargedCredit(client, bookingId, creditId) {
  await client.query(
    `UPDATE bookings
     SET charged_credit_id = $2,
         updated_at = now()
     WHERE id = $1`,
    [bookingId, creditId],
  )
}

/**
 * @param {import('pg').PoolClient} client
 * @param {string} bookingId
 */
export async function setBookingCreditReturnedAt(client, bookingId) {
  await client.query(
    `UPDATE bookings
     SET credit_returned_at = now(),
         updated_at = now()
     WHERE id = $1`,
    [bookingId],
  )
}
