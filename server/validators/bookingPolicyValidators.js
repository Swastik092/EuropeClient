import { BookingValidationError } from '../services/bookings/errors.js'

function assertPositiveInt(name, v, max) {
  if (!Number.isInteger(v) || v < 1 || v > max) {
    throw new BookingValidationError(
      'INVALID_BOOKING_POLICY_FIELD',
      `\`${name}\` must be an integer between 1 and ${max}.`,
    )
  }
}

function assertNonNegIntAllowZero(name, v, max) {
  if (!Number.isInteger(v) || v < 0 || v > max) {
    throw new BookingValidationError(
      'INVALID_BOOKING_POLICY_FIELD',
      `\`${name}\` must be an integer between 0 and ${max} (use 0 for unlimited).`,
    )
  }
}

export function assertIanaTimeZone(tzRaw) {
  const tz =
    typeof tzRaw === 'string' && tzRaw.trim().length > 0 ? tzRaw.trim().slice(0, 96) : null
  if (!tz) {
    throw new BookingValidationError(
      'INVALID_BOOKING_POLICY_FIELD',
      '`calendarTimezone` must be a non-empty IANA time zone.',
    )
  }
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz })
  } catch {
    throw new BookingValidationError(
      'INVALID_BOOKING_POLICY_FIELD',
      `Unsupported IANA timezone: "${tz}".`,
    )
  }
  return tz
}

/**
 * @param {unknown} body
 */
export function parseBookingPolicyPatchBody(body) {
  if (body === null || typeof body !== 'object') {
    throw new BookingValidationError(
      'INVALID_BOOKING_POLICY_BODY',
      'Request body must be a JSON object.',
    )
  }

  const b = /** @type {Record<string, unknown>} */ (body)
  const gw = Number(b.bookingWindowDays ?? b.booking_window_days)
  const cof = Number(
    b.cancellationCutoffHours ?? b.cancellation_cutoff_hours,
  )
  const maxDay = Number(
    b.maxBookingsPerCalendarDay ?? b.max_bookings_per_calendar_day,
  )
  const maxWeek = Number(
    b.maxBookingsPerCalendarWeek ?? b.max_bookings_per_calendar_week,
  )
  const calendarTimezone = assertIanaTimeZone(
    b.calendarTimezone ?? b.calendar_timezone,
  )

  assertPositiveInt('bookingWindowDays', gw, 366)
  assertNonNegIntAllowZero(
    'cancellationCutoffHours',
    cof,
    720,
  )
  assertNonNegIntAllowZero('maxBookingsPerCalendarDay', maxDay, 50)
  assertNonNegIntAllowZero(
    'maxBookingsPerCalendarWeek',
    maxWeek,
    500,
  )

  if (
    maxDay > 0 &&
    maxWeek > 0 &&
    maxWeek < maxDay
  ) {
    throw new BookingValidationError(
      'INVALID_BOOKING_POLICY_CONSTRAINT',
      'Weekly max bookings must be greater than or equal to daily max when both limits are enabled.',
    )
  }

  return {
    bookingWindowDays: gw,
    cancellationCutoffHours: cof,
    maxBookingsPerCalendarDay: maxDay,
    maxBookingsPerCalendarWeek: maxWeek,
    calendarTimezone,
  }
}
