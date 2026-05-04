-- Run after initial schema. Safe to re-run where supported.

ALTER TABLE bookings
  ADD COLUMN IF NOT EXISTS charged_credit_id UUID REFERENCES credits (id) ON DELETE SET NULL;

ALTER TABLE bookings
  ADD COLUMN IF NOT EXISTS credit_returned_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS credit_ledgers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  credit_id UUID NOT NULL REFERENCES credits (id) ON DELETE CASCADE,
  booking_id UUID REFERENCES bookings (id) ON DELETE SET NULL,
  entry_type VARCHAR(32) NOT NULL,
  delta INTEGER NOT NULL DEFAULT 0,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_credits_user_id ON credits (user_id);
CREATE INDEX IF NOT EXISTS idx_credit_ledgers_user_id ON credit_ledgers (user_id);
CREATE INDEX IF NOT EXISTS idx_credit_ledgers_booking_id ON credit_ledgers (booking_id);
