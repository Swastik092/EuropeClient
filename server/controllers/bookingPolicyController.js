import crypto from 'crypto'
import { env } from '../config/env.js'
import { pool } from '../config/database.js'
import { withTransaction } from '../db/transaction.js'
import {
  selectBookingPolicy,
  updateBookingPolicyRow,
} from '../services/bookings/bookingPolicyRepository.js'
import { BookingValidationError } from '../services/bookings/errors.js'
import { parseBookingPolicyPatchBody } from '../validators/bookingPolicyValidators.js'

export async function getPublicBookingPolicy(req, res, next) {
  try {
    const policy = await selectBookingPolicy(pool)
    if (!policy) {
      return next(
        new BookingValidationError(
          'POLICY_MISSING',
          'Booking policies are not configured on the server. Run migrations.',
          503,
        ),
      )
    }

    return res.status(200).json({
      policy: {
        bookingWindowDays: policy.booking_window_days,
        cancellationCutoffHours: policy.cancellation_cutoff_hours,
        maxBookingsPerCalendarDay: policy.max_bookings_per_calendar_day,
        maxBookingsPerCalendarWeek: policy.max_bookings_per_calendar_week,
        calendarTimezone: policy.calendar_timezone,
        updatedAt: policy.updated_at,
      },
    })
  } catch (err) {
    return next(err)
  }
}

function assertAdminConfigSecretMatches(provided) {
  const expected = env.adminConfigSecret
  if (!expected) {
    throw new BookingValidationError(
      'ADMIN_CONFIG_DISABLED',
      'ADMIN_CONFIG_SECRET is not set on this server.',
      503,
    )
  }

  const p = typeof provided === 'string' ? provided : ''
  const a = Buffer.from(expected, 'utf8')
  const b = Buffer.from(p, 'utf8')
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    throw new BookingValidationError('ADMIN_CONFIG_FORBIDDEN', 'Invalid admin secret.', 401)
  }
}

export async function patchAdminBookingPolicy(req, res, next) {
  try {
    const providedHeader = req.headers['x-admin-config-secret']
    const provided =
      typeof providedHeader === 'string'
        ? providedHeader
        : typeof req.body?.secret === 'string'
          ? req.body.secret
          : ''

    assertAdminConfigSecretMatches(provided)

    const parsed = parseBookingPolicyPatchBody(req.body)

    await withTransaction(pool, async (client) => {
      await updateBookingPolicyRow(client, {
        bookingWindowDays: parsed.bookingWindowDays,
        cancellationCutoffHours: parsed.cancellationCutoffHours,
        maxPerDay: parsed.maxBookingsPerCalendarDay,
        maxPerWeek: parsed.maxBookingsPerCalendarWeek,
        calendarTimezone: parsed.calendarTimezone,
      })
    })

    const policy = await selectBookingPolicy(pool)
    if (!policy) {
      return next(
        new BookingValidationError(
          'POLICY_MISSING',
          'Booking policies are not configured on the server. Run migrations.',
          503,
        ),
      )
    }
    return res.status(200).json({
      policy: {
        bookingWindowDays: policy.booking_window_days,
        cancellationCutoffHours: policy.cancellation_cutoff_hours,
        maxBookingsPerCalendarDay: policy.max_bookings_per_calendar_day,
        maxBookingsPerCalendarWeek: policy.max_bookings_per_calendar_week,
        calendarTimezone: policy.calendar_timezone,
        updatedAt: policy.updated_at,
      },
    })
  } catch (err) {
    if (/** @type {any} */ (err).code === '23514') {
      return next(
        new BookingValidationError(
          'INVALID_BOOKING_POLICY_CONSTRAINT',
          'The update conflicts with policy constraints (e.g. weekly max must be ≥ daily max when both are set).',
        ),
      )
    }
    return next(err)
  }
}
