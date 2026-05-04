/** @type {const} */
export const BOOKING_POLICY_TABLE = 'booking_policies'

/** Single-row table (id = 1) for global booking / cancellation limits. */
export const bookingPolicyCreateTableSQL = /* sql */ `
CREATE TABLE IF NOT EXISTS booking_policies (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  booking_window_days INTEGER NOT NULL CHECK (booking_window_days >= 1 AND booking_window_days <= 366),
  cancellation_cutoff_hours INTEGER NOT NULL CHECK (
    cancellation_cutoff_hours >= 0 AND cancellation_cutoff_hours <= 720
  ),
  max_bookings_per_calendar_day INTEGER NOT NULL CHECK (
    max_bookings_per_calendar_day >= 0 AND max_bookings_per_calendar_day <= 50
  ),
  max_bookings_per_calendar_week INTEGER NOT NULL CHECK (
    max_bookings_per_calendar_week >= 0 AND max_bookings_per_calendar_week <= 500
  ),
  calendar_timezone TEXT NOT NULL DEFAULT 'UTC',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_booking_policies_week_gte_day CHECK (
    max_bookings_per_calendar_week = 0
    OR max_bookings_per_calendar_day = 0
    OR max_bookings_per_calendar_week >= max_bookings_per_calendar_day
  )
);
`
