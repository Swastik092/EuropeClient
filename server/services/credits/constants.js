/** Ledger row `entry_type` values (append-only audit trail). */
export const LEDGER_ENTRY_TYPE = {
  /** Credits added to a wallet (purchase, comp, adjustment). */
  GRANT: 'grant',
  /** One session credit consumed (e.g. confirmed booking). */
  CONSUME: 'consume',
  /** Credit returned after a valid cancellation policy. */
  RETURN: 'return',
  /** Late cancellation after consume: credit is not returned (audit only, delta 0). */
  FORFEIT_LATE_CANCEL: 'forfeit_late_cancel',
  /** No-show after consume: credit is not returned (audit only, delta 0). */
  FORFEIT_NO_SHOW: 'forfeit_no_show',
}

/**
 * Booking lifecycle values used by credit rules.
 * (Booking domain may set these; credit service reads them for `returnCredit`.)
 */
export const BOOKING_STATUS = {
  CONFIRMED: 'confirmed',
  CANCELLED_VALID: 'cancelled_valid',
  CANCELLED_LATE: 'cancelled_late',
  NO_SHOW: 'no_show',
  ATTENDED: 'attended',
}
