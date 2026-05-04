/** Matches `payments.status` — user cannot book while any row is `pending`. */
export const PAYMENT_STATUS = {
  PENDING: 'pending',
  COMPLETED: 'completed',
  FAILED: 'failed',
  CANCELLED: 'cancelled',
}

/** Matches `user_plans.status` — booking requires an active row in period. */
export const USER_PLAN_STATUS = {
  ACTIVE: 'active',
  CANCELLED: 'cancelled',
  EXPIRED: 'expired',
}

/** Matches `bookings.booking_source`. */
export const BOOKING_SOURCE = {
  MEMBERSHIP: 'membership',
  DROP_IN: 'drop_in',
}
