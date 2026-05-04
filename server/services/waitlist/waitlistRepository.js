import { WAITLIST_STATUS } from './constants.js'

/**
 * @param {import('pg').PoolClient} client
 * @param {string} classId
 */
export async function expireStaleWaitlistOffers(client, classId) {
  await client.query(
    `UPDATE class_waitlist
     SET status = $1,
         updated_at = now()
     WHERE class_id = $2
       AND status = $3
       AND confirmation_deadline IS NOT NULL
       AND confirmation_deadline <= now()`,
    [WAITLIST_STATUS.EXPIRED, classId, WAITLIST_STATUS.PENDING],
  )
}

/**
 * Next FIFO entry waiting for an offer / auto-book slot (queue head only).
 * @param {import('pg').PoolClient} client
 * @param {string} classId
 */
export async function lockNextQueuedWaitlistEntry(client, classId) {
  const result = await client.query(
    `SELECT id, user_id, class_id, joined_at
     FROM class_waitlist
     WHERE class_id = $1
       AND status = $2
       AND confirmation_deadline IS NULL
     ORDER BY joined_at ASC, id ASC
     LIMIT 1
     FOR UPDATE SKIP LOCKED`,
    [classId, WAITLIST_STATUS.PENDING],
  )
  return result.rows[0] ?? null
}

/**
 * @param {import('pg').PoolClient} client
 * @param {{ entryId: string; deadlineIso: Date }} params
 */
export async function offerWaitlistEntry(client, params) {
  const { entryId, deadlineIso } = params
  const result = await client.query(
    `UPDATE class_waitlist
     SET offered_at = now(),
         confirmation_deadline = $2,
         updated_at = now()
     WHERE id = $1
       AND status = $3
       AND confirmation_deadline IS NULL
     RETURNING id`,
    [entryId, deadlineIso, WAITLIST_STATUS.PENDING],
  )
  return result.rows[0] ?? null
}

/**
 * @param {import('pg').PoolClient} client
 * @param {{ entryId: string; bookingId: string }} params
 */
export async function acceptWaitlistEntry(client, params) {
  const { entryId, bookingId } = params
  await client.query(
    `UPDATE class_waitlist
     SET status = $2,
         accepted_at = now(),
         booking_id = $3,
         updated_at = now()
     WHERE id = $1`,
    [entryId, WAITLIST_STATUS.ACCEPTED, bookingId],
  )
}

/**
 * @param {import('pg').PoolClient} client
 */
export async function expireWaitlistEntry(client, entryId) {
  await client.query(
    `UPDATE class_waitlist
     SET status = $2,
         updated_at = now()
     WHERE id = $1`,
    [entryId, WAITLIST_STATUS.EXPIRED],
  )
}

/**
 * @param {import('pg').PoolClient} client
 */
export async function insertWaitlistJoin(client, { userId, classId }) {
  const result = await client.query(
    `INSERT INTO class_waitlist (user_id, class_id, status)
     VALUES ($1, $2, $3)
     RETURNING id, user_id, class_id, status, joined_at, offered_at, confirmation_deadline, booking_id`,
    [userId, classId, WAITLIST_STATUS.PENDING],
  )
  return result.rows[0]
}

/**
 * @param {import('pg').PoolClient} client
 */
export async function lockWaitlistEntryById(client, entryId) {
  const result = await client.query(
    `SELECT id, user_id, class_id, status, joined_at, offered_at, confirmation_deadline, booking_id
     FROM class_waitlist
     WHERE id = $1
     FOR UPDATE`,
    [entryId],
  )
  return result.rows[0] ?? null
}

/**
 * @param {import('pg').PoolClient} client
 */
export async function selectWaitlistEntriesForUser(client, userId) {
  const result = await client.query(
    `SELECT w.id,
            w.class_id,
            w.status,
            w.joined_at,
            w.offered_at,
            w.confirmation_deadline,
            w.accepted_at,
            w.booking_id,
            c.title AS class_title,
            c.starts_at AS class_starts_at,
            CASE
              WHEN w.status = $2
                   AND w.confirmation_deadline IS NULL THEN (
                SELECT COUNT(*)::int + 1
                  FROM class_waitlist z
                 WHERE z.class_id = w.class_id
                   AND z.status = $2
                   AND z.confirmation_deadline IS NULL
                   AND (
                         z.joined_at < w.joined_at
                      OR (
                           z.joined_at = w.joined_at AND z.id < w.id
                         )
                       )
              )
              ELSE NULL
            END AS fifo_queue_position
     FROM class_waitlist w
     INNER JOIN classes c ON c.id = w.class_id
     WHERE w.user_id = $1
     ORDER BY w.joined_at DESC`,
    [userId, WAITLIST_STATUS.PENDING],
  )
  return result.rows
}

/** @returns {Promise<string[]>} */
export async function listDistinctClassIdsWithPendingWaitlist(client) {
  const result = await client.query(
    `SELECT DISTINCT class_id::text FROM class_waitlist WHERE status = $1`,
    [WAITLIST_STATUS.PENDING],
  )
  return result.rows.map((r) => r.class_id)
}
