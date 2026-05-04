/**
 * Spendable session credits grouped for member UI (membership/plan vs extra packages).
 * @param {import('pg').Pool | import('pg').PoolClient} executor
 * @param {string} userId
 */
export async function getMemberCreditSummary(executor, userId) {
  const result = await executor.query(
    `SELECT c.id,
            c.plan_id,
            c.package_id,
            c.sessions_remaining,
            c.expires_at,
            c.created_at,
            cp.name AS package_name,
            p.name AS plan_name
       FROM credits c
       LEFT JOIN credit_packages cp ON cp.id = c.package_id
       LEFT JOIN plans p ON p.id = c.plan_id
      WHERE c.user_id = $1
        AND c.sessions_remaining > 0
        AND (c.expires_at IS NULL OR c.expires_at > now())
      ORDER BY c.expires_at ASC NULLS LAST, c.created_at ASC`,
    [userId],
  )

  /** @type {object[]} */
  const membershipWallets = []
  /** @type {object[]} */
  const packageWallets = []
  /** @type {object[]} */
  const otherWallets = []

  let membershipSessions = 0
  let packageSessions = 0
  let otherSessions = 0

  for (const r of result.rows) {
    const base = {
      id: r.id,
      sessionsRemaining: r.sessions_remaining,
      expiresAt: r.expires_at,
      createdAt: r.created_at,
      planId: r.plan_id,
      packageId: r.package_id,
      planName: r.plan_name,
      packageName: r.package_name,
    }
    if (r.package_id != null) {
      packageSessions += Number(r.sessions_remaining)
      packageWallets.push(base)
    } else if (r.plan_id != null) {
      membershipSessions += Number(r.sessions_remaining)
      membershipWallets.push(base)
    } else {
      otherSessions += Number(r.sessions_remaining)
      otherWallets.push(base)
    }
  }

  const combinedSpendable = membershipSessions + packageSessions + otherSessions

  return {
    combinedSpendable,
    membership: {
      totalSessions: membershipSessions,
      wallets: membershipWallets,
    },
    extraPackages: {
      totalSessions: packageSessions,
      wallets: packageWallets,
    },
    other: {
      totalSessions: otherSessions,
      wallets: otherWallets,
    },
  }
}
