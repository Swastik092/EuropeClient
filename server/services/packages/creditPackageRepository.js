/**
 * @param {import('pg').PoolClient} client
 */
export async function selectActiveCreditPackages(client) {
  const result = await client.query(
    `SELECT id,
            name,
            description,
            sessions_included,
            validity_days,
            price_cents,
            sort_order
       FROM credit_packages
      WHERE is_active = true
      ORDER BY sort_order ASC, name ASC`,
  )
  return result.rows
}

/**
 * @param {import('pg').Pool | import('pg').PoolClient} executor
 */
export async function selectActiveCreditPackagesPool(executor) {
  const result = await executor.query(
    `SELECT id,
            name,
            description,
            sessions_included,
            validity_days,
            price_cents,
            sort_order
       FROM credit_packages
      WHERE is_active = true
      ORDER BY sort_order ASC, name ASC`,
  )
  return result.rows
}

/**
 * @param {import('pg').PoolClient} client
 * @param {string} packageId
 */
export async function lockCreditPackageById(client, packageId) {
  const result = await client.query(
    `SELECT id,
            name,
            description,
            sessions_included,
            validity_days,
            price_cents,
            is_active
       FROM credit_packages
      WHERE id = $1
      FOR SHARE`,
    [packageId],
  )
  return result.rows[0] ?? null
}
