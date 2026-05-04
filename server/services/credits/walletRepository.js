/**
 * @param {import('pg').PoolClient} client
 * @param {string} creditId
 * @param {string} userId
 */
export async function lockCreditWalletForUser(client, creditId, userId) {
  const result = await client.query(
    `SELECT id, user_id, plan_id, package_id, sessions_remaining, expires_at
     FROM credits
     WHERE id = $1 AND user_id = $2
     FOR UPDATE`,
    [creditId, userId],
  )
  return result.rows[0] ?? null
}

/**
 * Oldest-expiring spendable wallet for a user.
 * @param {import('pg').PoolClient} client
 * @param {string} userId
 */
export async function lockSpendableWalletForUser(client, userId) {
  const result = await client.query(
    `SELECT id, user_id, plan_id, package_id, sessions_remaining, expires_at
     FROM credits
     WHERE user_id = $1
       AND sessions_remaining > 0
       AND (expires_at IS NULL OR expires_at > now())
     ORDER BY expires_at ASC NULLS LAST, created_at ASC
     LIMIT 1
     FOR UPDATE`,
    [userId],
  )
  return result.rows[0] ?? null
}

/**
 * @param {import('pg').PoolClient} client
 * @param {string} userId
 * @param {string | null} planId
 */
export async function lockCreditWalletForUserAndPlan(client, userId, planId) {
  const result = await client.query(
    `SELECT id, user_id, plan_id, package_id, sessions_remaining, expires_at
     FROM credits
     WHERE user_id = $1 AND plan_id IS NOT DISTINCT FROM $2
     FOR UPDATE`,
    [userId, planId],
  )
  return result.rows[0] ?? null
}

/**
 * @param {import('pg').PoolClient} client
 * @param {string} userId
 * @param {string | null} planId
 */
export async function insertEmptyCreditWallet(client, userId, planId) {
  const result = await client.query(
    `INSERT INTO credits (user_id, plan_id, sessions_remaining)
     VALUES ($1, $2, 0)
     RETURNING id, user_id, plan_id, package_id, sessions_remaining, expires_at`,
    [userId, planId],
  )
  return result.rows[0]
}

/**
 * @param {import('pg').PoolClient} client
 * @param {string} creditId
 * @param {number} delta signed change to `sessions_remaining`
 */
export async function applyCreditDelta(client, creditId, delta) {
  const result = await client.query(
    `UPDATE credits
     SET sessions_remaining = sessions_remaining + $2,
         updated_at = now()
     WHERE id = $1
       AND sessions_remaining + $2 >= 0
     RETURNING id, sessions_remaining`,
    [creditId, delta],
  )
  return result.rows[0] ?? null
}
