import { AuthError } from '../services/auth/errors.js'
import { BookingValidationError } from '../services/bookings/errors.js'
import { CreditDomainError } from '../services/credits/errors.js'
import { PaymentWebhookError } from '../services/payments/errors.js'
import { WaitlistError } from '../services/waitlist/errors.js'

/** Human-readable messages for well-known BookingValidationError codes. */
const BOOKING_ERROR_MESSAGES = {
  ALREADY_BOOKED:
    'You already have a booking for this class. Duplicate bookings are not permitted.',
  NO_CREDITS:
    'You have no session credits available. Please purchase a session pack before booking.',
  NO_ACTIVE_PLAN:
    'You need an active membership plan to book a class. Please renew or purchase a plan.',
  PAYMENT_FAILED_BLOCK:
    'Your account has a billing issue from a failed payment. Please update your payment method before booking.',
  PENDING_PAYMENT:
    'You have a pending or failed payment on your account. Resolve it before making a new booking.',
  CLASS_FULL:
    'This class is fully booked. You can join the waiting list instead.',
  CLASS_CANCELLED:
    'This session was cancelled by the gym and is no longer bookable.',
  CLASS_NOT_FOUND: 'Class not found. It may have been removed.',
  USER_NOT_FOUND: 'User account not found.',
  BOOKING_NOT_FOUND: 'Booking not found.',
  BOOKING_FORBIDDEN: 'You are not authorised to modify this booking.',
  BOOKING_ALREADY_CANCELLED: 'This booking is already cancelled.',
  BOOKING_NOT_CANCELLABLE:
    'Only confirmed bookings can be cancelled. Waitlist entries must be withdrawn separately.',
  BOOKING_CLASS_STARTED:
    'The session has already started. Cancellations are not accepted once a class has begun.',
  BOOKING_OUTSIDE_WINDOW:
    'Bookings for this class are not open yet, or the class is too far in the future.',
  BOOKING_SLOT_CONFLICT:
    'You already have a confirmed booking that overlaps this class. Please cancel the other session first.',
  BOOKING_DAY_LIMIT:
    'You have reached the maximum number of bookings allowed per day.',
  BOOKING_WEEK_LIMIT:
    'You have reached the maximum number of bookings allowed per week.',
  PACKAGE_PURCHASE_REDUNDANT:
    'You already have session credits. Book without purchasing an additional package.',
}

/** Human-readable messages for well-known CreditDomainError codes. */
const CREDIT_ERROR_MESSAGES = {
  INSUFFICIENT_CREDITS:
    'You do not have enough session credits. Please purchase a session pack.',
  CREDIT_ALREADY_CONSUMED:
    'A credit has already been charged for this booking.',
  CREDIT_ALREADY_RETURNED:
    'The credit for this booking has already been returned.',
  NOTHING_TO_RETURN:
    'No credit was consumed for this booking, so nothing can be returned.',
  RETURN_NOT_ALLOWED:
    'Credits can only be returned for bookings cancelled within the valid cancellation window.',
  BOOKING_NOT_FOUND: 'Booking not found when processing credits.',
  CREDIT_NOT_FOUND: 'Credit wallet not found.',
  BALANCE_UPDATE_FAILED: 'Failed to update credit balance. Please try again.',
}

/** Human-readable messages for well-known WaitlistError codes. */
const WAITLIST_ERROR_MESSAGES = {
  CLASS_NOT_FOUND: 'Class not found.',
  WAITLIST_ONLY_WHEN_FULL:
    'This class still has available spots. Please book a seat directly.',
  WAITLIST_DUPLICATE:
    'You are already on the waiting list for this class.',
  WAITLIST_ENTRY_NOT_PENDING:
    'This waitlist entry is no longer in a pending state.',
  WAITLIST_FORBIDDEN:
    'You are not authorised to modify this waitlist entry.',
  WAITLIST_NOT_OFFERED:
    'You have not received a spot offer yet. Wait for the gym to notify you.',
  WAITLIST_CONFIRMATION_EXPIRED:
    'Your spot offer has expired. You have been moved to the back of the queue.',
  WAITLIST_ENTRY_GONE:
    'This waitlist entry is no longer available (it may have expired or been filled).',
  WAITLIST_NOT_FOUND: 'Waitlist entry not found.',
  NO_CREDITS:
    'You have no session credits available. You cannot join the waiting list without credits.',
  NO_ACTIVE_PLAN:
    'You need an active membership plan to join the waiting list.',
  PAYMENT_FAILED_BLOCK:
    'Your account has a billing issue. Please resolve your payment before joining the waiting list.',
  PENDING_PAYMENT:
    'You have a pending or failed payment. Resolve it before joining the waiting list.',
}

/**
 * @param {string} code
 */
function creditErrorStatus(code) {
  switch (code) {
    case 'INSUFFICIENT_CREDITS':
    case 'CREDIT_ALREADY_CONSUMED':
    case 'CREDIT_ALREADY_RETURNED':
    case 'NOTHING_TO_RETURN':
    case 'RETURN_NOT_ALLOWED':
      return 409
    case 'BOOKING_NOT_FOUND':
    case 'CREDIT_NOT_FOUND':
      return 404
    default:
      return 400
  }
}

const SIMPLE_REQUEST_CODES = new Set([
  'INVALID_UUID',
  'WEAK_PASSWORD',
  'INVALID_EMAIL',
  'INVALID_CALENDAR_DATE',
])

export const errorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err)
  }

  // Simple request validation errors
  if (err && typeof /** @type {any} */ (err).code === 'string' && SIMPLE_REQUEST_CODES.has(err.code)) {
    return res.status(400).json({
      error: {
        code: /** @type {any} */ (err).code,
        message: err.message,
      },
    })
  }

  // Booking validation errors — enrich message from lookup table
  if (err instanceof BookingValidationError) {
    const friendlyMessage = BOOKING_ERROR_MESSAGES[err.code] ?? err.message
    const body = {
      error: {
        code: err.code,
        message: friendlyMessage,
      },
    }
    if (err.details !== undefined) {
      /** @type {any} */ (body.error).details = err.details
    }
    return res.status(err.statusCode ?? 400).json(body)
  }

  // Waitlist errors — enrich message
  if (err instanceof WaitlistError) {
    const friendlyMessage = WAITLIST_ERROR_MESSAGES[err.code] ?? err.message
    return res.status(err.statusCode ?? 400).json({
      error: {
        code: err.code,
        message: friendlyMessage,
      },
    })
  }

  // Credit domain errors — enrich message
  if (err instanceof CreditDomainError) {
    const status = creditErrorStatus(err.code)
    const friendlyMessage = CREDIT_ERROR_MESSAGES[err.code] ?? err.message
    return res.status(status).json({
      error: {
        code: err.code,
        message: friendlyMessage,
      },
    })
  }

  // Payment webhook errors
  if (err instanceof PaymentWebhookError) {
    return res.status(err.statusCode ?? 400).json({
      error: {
        code: err.code,
        message: err.message,
      },
    })
  }

  // Auth errors
  if (err instanceof AuthError) {
    return res.status(err.statusCode ?? 401).json({
      error: {
        code: err.code,
        message: err.message,
      },
    })
  }

  // Postgres unique-constraint (last-ditch catch for any duplicate inserts that
  // slip through the service layer without being wrapped in a domain error).
  if (err.code === '23505') {
    return res.status(409).json({
      error: {
        code: 'DUPLICATE_BOOKING',
        message: 'You already have a booking for this class. Duplicate bookings are not permitted.',
      },
    })
  }

  // Postgres FK violation
  if (err.code === '23503') {
    return res.status(400).json({
      error: {
        code: 'REFERENCE_NOT_FOUND',
        message: 'A referenced record (user, class, or booking) could not be found.',
      },
    })
  }

  console.error('[errorHandler]', err)
  return res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'Something went wrong on our end. Please try again in a moment.',
    },
  })
}
