-- Outcome audit: cancellation/no-show classification, when recorded, wallet affected.

ALTER TABLE bookings
  ADD COLUMN IF NOT EXISTS outcome_type VARCHAR(32),
  ADD COLUMN IF NOT EXISTS outcome_recorded_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS outcome_affected_credit_id UUID REFERENCES credits (id) ON DELETE SET NULL;

COMMENT ON COLUMN bookings.outcome_type IS 'cancel_within_window | cancel_after_window | no_show (null while active)';
COMMENT ON COLUMN bookings.outcome_recorded_at IS 'when the outcome was finalized';
COMMENT ON COLUMN bookings.outcome_affected_credit_id IS 'credit wallet implicated by consume/forfeit/refund audit';

ALTER TABLE bookings DROP CONSTRAINT IF EXISTS chk_bookings_outcome_type;
ALTER TABLE bookings
  ADD CONSTRAINT chk_bookings_outcome_type CHECK (
    outcome_type IS NULL
    OR outcome_type IN ('cancel_within_window', 'cancel_after_window', 'no_show')
  );

ALTER TABLE bookings DROP CONSTRAINT IF EXISTS chk_bookings_outcome_pair;
ALTER TABLE bookings
  ADD CONSTRAINT chk_bookings_outcome_pair CHECK (
    (outcome_type IS NULL) = (outcome_recorded_at IS NULL)
  );

ALTER TABLE bookings DROP CONSTRAINT IF EXISTS chk_bookings_outcome_credit_requires_type;
ALTER TABLE bookings
  ADD CONSTRAINT chk_bookings_outcome_credit_requires_type CHECK (
    outcome_affected_credit_id IS NULL OR outcome_type IS NOT NULL
  );
