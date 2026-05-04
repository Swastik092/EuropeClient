/** @type {const} */
export const BOOKING_TABLE = 'bookings'

export const bookingCreateTableSQL = /* sql */ `
CREATE TABLE IF NOT EXISTS bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users (id) ON DELETE CASCADE,
  class_id UUID NOT NULL REFERENCES classes (id) ON DELETE CASCADE,
  status VARCHAR(32) NOT NULL DEFAULT 'confirmed',
  booking_source VARCHAR(16) NOT NULL DEFAULT 'membership' CHECK (booking_source IN ('membership', 'drop_in')),
  guest_email VARCHAR(255),
  guest_full_name VARCHAR(255),
  guest_phone VARCHAR(64),
  drop_in_checkout_session_id VARCHAR(255),
  drop_in_payment_intent_id VARCHAR(255),
  charged_credit_id UUID REFERENCES credits (id) ON DELETE SET NULL,
  credit_returned_at TIMESTAMPTZ,
  outcome_type VARCHAR(32),
  outcome_recorded_at TIMESTAMPTZ,
  outcome_affected_credit_id UUID REFERENCES credits (id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT bookings_drop_in_guest_chk CHECK (
    (booking_source = 'drop_in' AND user_id IS NULL AND guest_email IS NOT NULL)
    OR (booking_source = 'membership' AND user_id IS NOT NULL)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_bookings_member_class
  ON bookings (user_id, class_id) WHERE user_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_bookings_drop_in_guest_class
  ON bookings (class_id, lower(trim(guest_email)))
  WHERE booking_source = 'drop_in' AND user_id IS NULL AND guest_email IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_bookings_drop_in_session
  ON bookings (drop_in_checkout_session_id)
  WHERE drop_in_checkout_session_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_bookings_drop_in_pi
  ON bookings (drop_in_payment_intent_id)
  WHERE drop_in_payment_intent_id IS NOT NULL;
`
