import crypto from 'crypto'
import { env } from '../config/env.js'
import { pool } from '../config/database.js'
import { withTransaction } from '../db/transaction.js'
import { applyAutoNoShowsInTransaction } from '../services/bookings/autoNoShowService.js'
import { BookingValidationError } from '../services/bookings/errors.js'

function assertAutomationSecretMatches(provided) {
  const expected = env.autoBookingJobsSecret
  if (!expected) {
    throw new BookingValidationError(
      'AUTO_BOOKING_JOBS_DISABLED',
      'AUTO_BOOKING_JOBS_SECRET is not configured on this server.',
      503,
    )
  }

  const p = typeof provided === 'string' ? provided : ''
  const a = Buffer.from(expected, 'utf8')
  const b = Buffer.from(p, 'utf8')
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    throw new BookingValidationError('AUTO_BOOKING_JOBS_FORBIDDEN', 'Invalid automation secret.', 401)
  }
}

/**
 * Applies automated no-show finalization after class ends (+ configured grace period).
 */
export async function postAutoNoShow(req, res, next) {
  try {
    const providedHeader = req.headers['x-auto-booking-jobs-secret']
    const provided =
      typeof providedHeader === 'string'
        ? providedHeader
        : typeof req.body?.secret === 'string'
          ? req.body.secret
          : ''

    assertAutomationSecretMatches(provided)

    const summary = await withTransaction(pool, async (client) =>
      applyAutoNoShowsInTransaction(client, env.autoNoShowGraceMinutes),
    )

    return res.status(200).json({
      ok: true,
      ...summary,
      graceMinutes: env.autoNoShowGraceMinutes,
    })
  } catch (err) {
    return next(err)
  }
}
