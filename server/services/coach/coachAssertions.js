import { AuthError } from '../auth/errors.js'
import { USER_ROLE } from '../auth/userRoles.js'

/**
 * @param {import('pg').Pool | import('pg').PoolClient} executor
 */
export async function assertUserHasCoachRole(executor, userId) {
  const result = await executor.query(`SELECT role FROM users WHERE id = $1`, [userId])
  const role = result.rows[0]?.role
  if (role !== USER_ROLE.COACH) {
    throw new AuthError('COACH_REQUIRED', 'Your account is not registered as a coach.', 403)
  }
}
