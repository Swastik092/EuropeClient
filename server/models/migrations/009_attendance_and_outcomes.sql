-- Extend booking outcome vocabulary for coach attendance ('attended').
ALTER TABLE bookings DROP CONSTRAINT IF EXISTS chk_bookings_outcome_type;
ALTER TABLE bookings
  ADD CONSTRAINT chk_bookings_outcome_type CHECK (
    outcome_type IS NULL
    OR outcome_type IN (
      'cancel_within_window',
      'cancel_after_window',
      'no_show',
      'attended'
    )
  );

-- Coach attendance audit trail.
CREATE TABLE IF NOT EXISTS attendance_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL REFERENCES bookings (id) ON DELETE CASCADE,
  class_id UUID NOT NULL REFERENCES classes (id) ON DELETE CASCADE,
  member_user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  coach_user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  verdict VARCHAR(16) NOT NULL CHECK (verdict IN ('present', 'no_show')),
  booking_status_before VARCHAR(32),
  booking_status_after VARCHAR(32) NOT NULL,
  credit_consumed_on_mark BOOLEAN NOT NULL DEFAULT false,
  affected_credit_id UUID REFERENCES credits (id) ON DELETE SET NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_attendance_logs_class_recorded ON attendance_logs (class_id, recorded_at DESC);

CREATE INDEX IF NOT EXISTS idx_attendance_logs_coach_recorded ON attendance_logs (coach_user_id, recorded_at DESC);

CREATE INDEX IF NOT EXISTS idx_attendance_logs_booking ON attendance_logs (booking_id, recorded_at DESC);
