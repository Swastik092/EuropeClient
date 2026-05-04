import { USER_PLAN_STATUS } from '../bookings/constants.js'

/**
 * @param {import('pg').PoolClient} client
 * @param {string} userId
 */
export async function fetchUserBrief(client, userId) {
  const result = await client.query(`SELECT email, full_name FROM users WHERE id = $1`, [userId])
  return result.rows[0] ?? null
}

/**
 * @param {import('pg').PoolClient} client
 * @param {string} planId
 */
export async function planExists(client, planId) {
  const result = await client.query(`SELECT 1 FROM plans WHERE id = $1`, [planId])
  return result.rowCount > 0
}

/**
 * @param {import('pg').PoolClient} client
 * @param {string} userId
 */
export async function expireActiveUserPlans(client, userId) {
  await client.query(
    `UPDATE user_plans
     SET status = $1,
         updated_at = now()
     WHERE user_id = $2 AND status = $3`,
    [USER_PLAN_STATUS.EXPIRED, userId, USER_PLAN_STATUS.ACTIVE],
  )
}

/**
 * @param {import('pg').PoolClient} client
 * @param {string} userId
 */
export async function setUserBookingBlocked(client, userId, blocked) {
  await client.query(`UPDATE users SET booking_blocked = $2, updated_at = now() WHERE id = $1`, [
    userId,
    blocked,
  ])
}

/**
 * @param {import('pg').PoolClient} client
 * @param {{
 *   userId: string
 *   status: string
 *   amountCents: number
 *   description?: string | null
 *   externalId?: string | null
 * }} params
 */
export async function persistPayment(client, params) {
  const { userId, status, amountCents, description = null, externalId = null } = params

  if (externalId) {
    const result = await client.query(
      `INSERT INTO payments (user_id, status, amount_cents, description, external_id)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (external_id)
       DO UPDATE SET
         user_id = EXCLUDED.user_id,
         status = EXCLUDED.status,
         amount_cents = EXCLUDED.amount_cents,
         description = COALESCE(EXCLUDED.description, payments.description),
         updated_at = now()
       RETURNING id, user_id, status, amount_cents, external_id`,
      [userId, status, amountCents, description, externalId],
    )
    return result.rows[0]
  }

  const result = await client.query(
    `INSERT INTO payments (user_id, status, amount_cents, description)
     VALUES ($1, $2, $3, $4)
     RETURNING id, user_id, status, amount_cents, external_id`,
    [userId, status, amountCents, description],
  )
  return result.rows[0]
}

/**
 * @param {import('pg').PoolClient} client
 * @param {{
 *   userId: string
 *   planId: string
 *   periodStart: Date | null
 *   periodEnd: Date | null
 * }} params
 */
export async function upsertActiveUserPlan(client, params) {
  const { userId, planId, periodStart, periodEnd } = params

  const existing = await client.query(
    `SELECT id FROM user_plans WHERE user_id = $1 AND plan_id = $2 ORDER BY created_at DESC LIMIT 1 FOR UPDATE`,
    [userId, planId],
  )

  if (existing.rows.length > 0) {
    await client.query(
      `UPDATE user_plans
       SET status = $1,
           current_period_start = COALESCE($2::timestamptz, current_period_start),
           current_period_end = $3,
           updated_at = now()
       WHERE id = $4`,
      [USER_PLAN_STATUS.ACTIVE, periodStart, periodEnd, existing.rows[0].id],
    )
    return existing.rows[0].id
  }

  const inserted = await client.query(
    `INSERT INTO user_plans (user_id, plan_id, status, current_period_start, current_period_end)
     VALUES ($1, $2, $3, COALESCE($4::timestamptz, now()), $5)
     RETURNING id`,
    [userId, planId, USER_PLAN_STATUS.ACTIVE, periodStart, periodEnd],
  )
  return inserted.rows[0].id
}
