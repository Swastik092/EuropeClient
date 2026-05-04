/** @type {const} */
export const CLASS_TABLE = 'classes'

export const classCreateTableSQL = /* sql */ `
CREATE TABLE IF NOT EXISTS classes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(255) NOT NULL,
  coach_name VARCHAR(255),
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  capacity INTEGER NOT NULL CHECK (capacity > 0),
  drop_in_capacity INTEGER NOT NULL DEFAULT 0 CHECK (drop_in_capacity >= 0),
  drop_in_price_cents INTEGER NOT NULL DEFAULT 0 CHECK (drop_in_price_cents >= 0),
  schedule_id UUID REFERENCES class_schedules (id) ON DELETE SET NULL,
  occurrence_local_date DATE,
  cancelled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_classes_schedule_occurrence
  ON classes (schedule_id, occurrence_local_date)
  WHERE schedule_id IS NOT NULL AND occurrence_local_date IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_classes_cancelled ON classes (cancelled_at)
  WHERE cancelled_at IS NOT NULL;
`
