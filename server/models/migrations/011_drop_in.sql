-- Drop-in guests: class-level capacity & price; guest bookings without user_id.

ALTER TABLE classes
  ADD COLUMN IF NOT EXISTS drop_in_capacity INTEGER NOT NULL DEFAULT 0 CHECK (drop_in_capacity >= 0),
  ADD COLUMN IF NOT EXISTS drop_in_price_cents INTEGER NOT NULL DEFAULT 0 CHECK (drop_in_price_cents >= 0);

ALTER TABLE bookings DROP CONSTRAINT IF EXISTS bookings_user_id_class_id_key;

ALTER TABLE bookings
  ADD COLUMN IF NOT EXISTS booking_source VARCHAR(16) NOT NULL DEFAULT 'membership'
    CHECK (booking_source IN ('membership', 'drop_in')),
  ADD COLUMN IF NOT EXISTS guest_email VARCHAR(255),
  ADD COLUMN IF NOT EXISTS guest_full_name VARCHAR(255),
  ADD COLUMN IF NOT EXISTS guest_phone VARCHAR(64),
  ADD COLUMN IF NOT EXISTS drop_in_checkout_session_id VARCHAR(255),
  ADD COLUMN IF NOT EXISTS drop_in_payment_intent_id VARCHAR(255);

ALTER TABLE bookings ALTER COLUMN user_id DROP NOT NULL;

ALTER TABLE bookings DROP CONSTRAINT IF EXISTS bookings_drop_in_guest_chk;
ALTER TABLE bookings ADD CONSTRAINT bookings_drop_in_guest_chk CHECK (
  (booking_source = 'drop_in' AND user_id IS NULL AND guest_email IS NOT NULL)
  OR (booking_source = 'membership' AND user_id IS NOT NULL)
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

-- Attendance may reference a drop-in (no member user).
ALTER TABLE attendance_logs ALTER COLUMN member_user_id DROP NOT NULL;
