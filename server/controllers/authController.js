import { AuthError } from '../services/auth/errors.js'
import { loginUser, registerUser } from '../services/auth/authService.js'
import { USER_ROLE } from '../services/auth/userRoles.js'
import { assertEmail } from '../validators/requestValidators.js'
import { assertPasswordRules } from '../validators/requestValidators.js'

export async function postRegister(req, res, next) {
  try {
    const email = req.body?.email
    const password = req.body?.password
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName : req.body?.full_name ?? null

    assertEmail(email)
    assertPasswordRules(password)

    const result = await registerUser({ email, password, fullName })
    return res.status(201).json({
      accessToken: result.accessToken,
      user: {
        id: result.user.id,
        email: result.user.email,
        full_name: result.user.full_name,
        role:
          /** @type {any} */ (result.user).role === USER_ROLE.COACH
            ? USER_ROLE.COACH
            : USER_ROLE.MEMBER,
      },
    })
  } catch (err) {
    if (/** @type {any} */ (err).code === '23505') {
      return next(new AuthError('EMAIL_IN_USE', 'An account already exists with this email.', 409))
    }
    return next(err)
  }
}

export async function postLogin(req, res, next) {
  try {
    const email = req.body?.email
    const password = req.body?.password
    assertEmail(email)

    const result = await loginUser({ email, password })
    return res.status(200).json({
      accessToken: result.accessToken,
      user: result.user,
    })
  } catch (err) {
    return next(err)
  }
}
