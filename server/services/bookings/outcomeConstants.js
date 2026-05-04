/**
 * Persisted on `bookings.outcome_type` when a terminal resolution is recorded
 * (member cancel, automation no-show, etc.).
 */
export const BOOKING_OUTCOME_TYPE = {
  /** Cancellation before cutoff: credit returned where applicable */
  CANCEL_WITHIN_WINDOW: 'cancel_within_window',
  /** Cancellation after cutoff (late): credit consumed/forfeiture audit */
  CANCEL_AFTER_WINDOW: 'cancel_after_window',
  /** Class ended; member stayed confirmed → automated no-show (credit forfeiture audit) */
  NO_SHOW: 'no_show',
  /** Coach confirmed member attended */
  ATTENDED: 'attended',
}
