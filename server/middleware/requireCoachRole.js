import { USER_ROLE } from '../services/auth/userRoles.js'
import { AuthError } from '../services/auth/errors.js'

/**
 * After `authenticateJwt`. Requires JWT claim `role: 'coach'` (set at login).
 * Promote coaches in DB (`UPDATE users SET role = 'coach'`) — user must re-login.
 */
export function requireCoachRole(req, res, next) {
  try {
    if (req.user?.role !== USER_ROLE.COACH) {
      return next(new AuthError('COACH_REQUIRED', 'This action requires a coach account.', 403))
    }
    return next()
  } catch (err) {
    return next(err)
  }
}
