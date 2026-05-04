/**
 * Shared client-side error utilities.
 * Works with ApiClientError from api.js which already carries .code and .details.
 */

/**
 * Error codes that indicate the user should top up their credits.
 */
export const CREDIT_CODES = new Set([
  'NO_CREDITS',
  'INSUFFICIENT_CREDITS',
])

/**
 * Error codes that indicate a billing/payment problem.
 */
export const PAYMENT_BLOCK_CODES = new Set([
  'PAYMENT_FAILED_BLOCK',
  'PENDING_PAYMENT',
])

/**
 * Error codes that mean the class/slot is gone.
 */
export const SLOT_GONE_CODES = new Set([
  'CLASS_FULL',
  'CLASS_CANCELLED',
  'WAITLIST_CLASS_CANCELLED',
])

/**
 * Error codes that indicate a duplicate action.
 */
export const DUPLICATE_CODES = new Set([
  'ALREADY_BOOKED',
  'WAITLIST_DUPLICATE',
  'DUPLICATE_BOOKING',
])

/**
 * Extract a structured error from an ApiClientError or a plain Error.
 *
 * @param {unknown} err
 * @returns {{ code: string | undefined; message: string; details: unknown }}
 */
export function parseError(err) {
  if (err && typeof err === 'object') {
    return {
      code: /** @type {any} */ (err).code,
      message: /** @type {any} */ (err).message || 'An unexpected error occurred.',
      details: /** @type {any} */ (err).details,
    }
  }
  return { code: undefined, message: String(err), details: undefined }
}

/**
 * Returns a concise, user-facing string for well-known error codes,
 * falling back to the raw message from the server.
 *
 * @param {unknown} err
 */
export function friendlyError(err) {
  const { code, message } = parseError(err)
  if (!code) return message

  const overrides = {
    ALREADY_BOOKED: 'You already have a booking for this class.',
    DUPLICATE_BOOKING: 'You already have a booking for this class.',
    NO_CREDITS: 'You have no session credits. Purchase a pack to continue booking.',
    INSUFFICIENT_CREDITS: 'Not enough credits. Please top up your account.',
    NO_ACTIVE_PLAN: 'You need an active membership plan to book sessions.',
    PAYMENT_FAILED_BLOCK: 'Your account is blocked due to a failed payment. Please update your payment details.',
    PENDING_PAYMENT: 'A payment is currently being processed on your account. Please wait before booking.',
    CLASS_FULL: 'This class is fully booked. You can join the waiting list instead.',
    CLASS_CANCELLED: 'This session has been cancelled by the gym.',
    BOOKING_SLOT_CONFLICT: 'You already have a session booked at this time.',
    BOOKING_OUTSIDE_WINDOW: 'Bookings for this class are not open yet.',
    BOOKING_DAY_LIMIT: 'You have reached the maximum bookings for today.',
    BOOKING_WEEK_LIMIT: 'You have reached the maximum bookings for this week.',
    BOOKING_CLASS_STARTED: 'You cannot cancel — this session has already started.',
    BOOKING_ALREADY_CANCELLED: 'This booking is already cancelled.',
    WAITLIST_ONLY_WHEN_FULL: 'This class still has open spots. Book directly instead.',
    WAITLIST_DUPLICATE: 'You are already on the waiting list for this class.',
    WAITLIST_CONFIRMATION_EXPIRED: 'Your spot offer expired. You have been returned to the queue.',
    WAITLIST_CLASS_CANCELLED: 'This session was cancelled after you joined the waiting list.',
  }

  return overrides[code] ?? message
}
