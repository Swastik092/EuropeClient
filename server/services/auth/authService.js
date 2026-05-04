import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { pool } from '../../config/database.js'
import { env } from '../../config/env.js'
import { withTransaction } from '../../db/transaction.js'
import { assertEmail, assertPasswordRules } from '../../validators/requestValidators.js'
import { USER_ROLE } from './userRoles.js'
import { AuthError } from './errors.js'
import { findUserByEmail, findUserById, insertUser } from './authRepository.js'

const SALT_ROUNDS = 12

function assertJwtConfigured() {
  if (!env.jwtSecret || env.jwtSecret.length < 16) {
    throw new AuthError(
      'JWT_NOT_CONFIGURED',
      'Server JWT_SECRET is missing or too short (min 16 characters).',
      503,
    )
  }
}

/**
 * @param {{ sub: string, email?: string, role?: string }} payload
 */
export function signAccessToken(payload) {
  assertJwtConfigured()
  return jwt.sign(payload, env.jwtSecret, { expiresIn: env.jwtExpiresIn })
}

/** @returns {{ sub: string, email?: string } | null} */
export function verifyAccessToken(token) {
  if (!token) return null
  assertJwtConfigured()
  try {
    return /** @type {any} */ (jwt.verify(token, env.jwtSecret))
  } catch {
    return null
  }
}

export async function registerUser({ email, password, fullName }) {
  assertJwtConfigured()
  assertEmail(email)
  assertPasswordRules(password)

  return withTransaction(pool, async (client) => {
    const exists = await findUserByEmail(client, email)
    if (exists) {
      throw new AuthError('EMAIL_IN_USE', 'An account already exists with this email.', 409)
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS)
    const user = await insertUser(client, { email, passwordHash, fullName })

    const roleCoerced =
      /** @type {any} */ (user).role === USER_ROLE.COACH ? USER_ROLE.COACH : USER_ROLE.MEMBER
    const accessToken = signAccessToken({ sub: user.id, email: user.email, role: roleCoerced })

    return { accessToken, user }
  })
}

export async function loginUser({ email, password }) {
  assertJwtConfigured()
  assertEmail(email)
  if (typeof password !== 'string' || !password.length) {
    throw new AuthError('INVALID_CREDENTIALS', 'Invalid email or password.', 401)
  }

  const client = await pool.connect()
  try {
    const user = await findUserByEmail(client, email)
    if (!user) {
      throw new AuthError('INVALID_CREDENTIALS', 'Invalid email or password.', 401)
    }

    const ok = await bcrypt.compare(password, user.password_hash)
    if (!ok) {
      throw new AuthError('INVALID_CREDENTIALS', 'Invalid email or password.', 401)
    }

    const roleCoerced =
      /** @type {any} */ (user).role === USER_ROLE.COACH ? USER_ROLE.COACH : USER_ROLE.MEMBER
    const accessToken = signAccessToken({
      sub: user.id,
      email: user.email,
      role: roleCoerced,
    })
    const { password_hash: _omit, ...publicUser } = user
    return {
      accessToken,
      user: {
        id: publicUser.id,
        email: publicUser.email,
        full_name: publicUser.full_name,
        role: roleCoerced,
      },
    }
  } finally {
    client.release()
  }
}

/** @returns {Promise<{ id: string, email: string, full_name: string | null } | null>} */
export async function getUserPublicById(userId) {
  const client = await pool.connect()
  try {
    const row = await findUserById(client, userId)
    return row ?? null
  } finally {
    client.release()
  }
}
