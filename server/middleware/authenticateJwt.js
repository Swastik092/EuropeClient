import { AuthError } from '../services/auth/errors.js'
import { verifyAccessToken } from '../services/auth/authService.js'

import { USER_ROLE } from '../services/auth/userRoles.js'

/**
 * Bearer JWT → `req.user = { userId, email, role }`
 */
export function authenticateJwt(req, res, next) {
  try {
    const header = req.headers.authorization
    const token =
      typeof header === 'string' && header.startsWith('Bearer ')
        ? header.slice(7).trim()
        : typeof req.headers['x-access-token'] === 'string'
          ? req.headers['x-access-token']
          : null

    if (!token) {
      return next(new AuthError('MISSING_AUTH', 'Authorization Bearer token required.', 401))
    }

    const payload = verifyAccessToken(token)
    if (!payload?.sub || typeof payload.sub !== 'string') {
      return next(new AuthError('INVALID_TOKEN', 'Invalid or expired token.', 401))
    }

    req.user = {
      userId: payload.sub,
      email: typeof payload.email === 'string' ? payload.email : undefined,
      role: payload.role === USER_ROLE.COACH ? USER_ROLE.COACH : USER_ROLE.MEMBER,
    }

    return next()
  } catch (err) {
    return next(err instanceof AuthError ? err : err)
  }
}
