/**
 * @param {import('pg').PoolClient} client
 * @param {object} row
 * @param {string} row.userId
 * @param {string} row.creditId
 * @param {string | null} [row.bookingId]
 * @param {string} row.entryType
 * @param {number} row.delta
 * @param {string | null} [row.note]
 */
export async function insertLedgerEntry(client, row) {
  await client.query(
    `INSERT INTO credit_ledgers (user_id, credit_id, booking_id, entry_type, delta, note)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      row.userId,
      row.creditId,
      row.bookingId ?? null,
      row.entryType,
      row.delta,
      row.note ?? null,
    ],
  )
}
