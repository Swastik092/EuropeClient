/** @type {const} */
export const CLASS_WAITLIST_TABLE = 'class_waitlist'

/**
 * FIFO waitlist per class.
 * Status: pending (queued or awaiting confirmation via confirmation_deadline), accepted, expired.
 * Duplicates prevented by partial unique index (one pending row per user per class).
 */
export const classWaitlistCreateTableSQL = /* sql */ `
CREATE TABLE IF NOT EXISTS class_waitlist (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  class_id UUID NOT NULL REFERENCES classes (id) ON DELETE CASCADE,
  status VARCHAR(32) NOT NULL DEFAULT 'pending',
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  offered_at TIMESTAMPTZ,
  confirmation_deadline TIMESTAMPTZ,
  accepted_at TIMESTAMPTZ,
  booking_id UUID REFERENCES bookings (id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_class_waitlist_user_class_pending
  ON class_waitlist (user_id, class_id)
  WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS idx_class_waitlist_class_joined_pending
  ON class_waitlist (class_id, joined_at)
  WHERE status = 'pending';
`
