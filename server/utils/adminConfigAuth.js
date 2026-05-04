import crypto from 'crypto'
import { env } from '../config/env.js'
import { BookingValidationError } from '../services/bookings/errors.js'

/**
 * @param {import('express').Request} req
 */
export function readAdminConfigSecret(req) {
  const providedHeader = req.headers['x-admin-config-secret']
  return typeof providedHeader === 'string'
    ? providedHeader
    : typeof req.body?.secret === 'string'
      ? req.body.secret
      : ''
}

/**
 * @param {import('express').Request} req
 */
export function assertAdminConfigSecret(req) {
  const expected = env.adminConfigSecret
  if (!expected) {
    throw new BookingValidationError(
      'ADMIN_CONFIG_DISABLED',
      'ADMIN_CONFIG_SECRET is not set on this server.',
      503,
    )
  }

  const provided = readAdminConfigSecret(req)
  const a = Buffer.from(expected, 'utf8')
  const b = Buffer.from(typeof provided === 'string' ? provided : '', 'utf8')
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    throw new BookingValidationError('ADMIN_CONFIG_FORBIDDEN', 'Invalid admin secret.', 401)
  }
}
