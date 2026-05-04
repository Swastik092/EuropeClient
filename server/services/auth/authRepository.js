/**
 * @param {import('pg').PoolClient} client
 * @param {string} email
 */
export async function findUserByEmail(client, email) {
  const result = await client.query(
    `SELECT id, email, password_hash, full_name, role FROM users WHERE lower(email) = lower($1)`,
    [email.trim()],
  )
  return result.rows[0] ?? null
}

/**
 * @param {import('pg').PoolClient} client
 */
export async function insertUser(client, { email, passwordHash, fullName }) {
  const result = await client.query(
    `INSERT INTO users (email, password_hash, full_name)
     VALUES ($1, $2, $3)
     RETURNING id, email, full_name, role, created_at`,
    [email.trim().toLowerCase(), passwordHash, fullName ?? null],
  )
  return result.rows[0]
}

/**
 * @param {import('pg').PoolClient} client
 */
export async function findUserById(client, userId) {
  const result = await client.query(
    `SELECT id, email, full_name, role FROM users WHERE id = $1`,
    [userId],
  )
  return result.rows[0] ?? null
}
