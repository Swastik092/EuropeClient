-- Recurring weekly templates, gym closures, per-series exceptions, materialized classes.

CREATE TABLE IF NOT EXISTS class_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(255) NOT NULL,
  coach_name VARCHAR(255),
  capacity INTEGER NOT NULL CHECK (capacity > 0),
  drop_in_capacity INTEGER NOT NULL DEFAULT 0 CHECK (drop_in_capacity >= 0),
  drop_in_price_cents INTEGER NOT NULL DEFAULT 0 CHECK (drop_in_price_cents >= 0),
  timezone VARCHAR(128) NOT NULL DEFAULT 'Europe/Madrid',
  recurrence_weekday SMALLINT NOT NULL CHECK (recurrence_weekday >= 1 AND recurrence_weekday <= 7),
  local_start_time TIME NOT NULL,
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0 AND duration_minutes <= 1440),
  recurrence_start_date DATE NOT NULL,
  recurrence_end_date DATE,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT class_schedules_recurrence_end_after_start CHECK (
    recurrence_end_date IS NULL OR recurrence_end_date >= recurrence_start_date
  ),
  CONSTRAINT class_schedules_drop_in_cap CHECK (drop_in_capacity <= capacity)
);

CREATE INDEX IF NOT EXISTS idx_class_schedules_active ON class_schedules (is_active)
  WHERE is_active = true;

CREATE TABLE IF NOT EXISTS gym_closure_dates (
  closure_date DATE PRIMARY KEY,
  label VARCHAR(255),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS schedule_exceptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  schedule_id UUID NOT NULL REFERENCES class_schedules (id) ON DELETE CASCADE,
  exception_date DATE NOT NULL,
  exception_kind VARCHAR(16) NOT NULL CHECK (exception_kind IN ('cancelled', 'override')),
  override_local_start_time TIME,
  override_duration_minutes INTEGER CHECK (override_duration_minutes IS NULL OR (override_duration_minutes > 0 AND override_duration_minutes <= 1440)),
  override_title VARCHAR(255),
  override_coach_name VARCHAR(255),
  override_capacity INTEGER CHECK (override_capacity IS NULL OR override_capacity > 0),
  override_drop_in_capacity INTEGER CHECK (override_drop_in_capacity IS NULL OR override_drop_in_capacity >= 0),
  override_drop_in_price_cents INTEGER CHECK (override_drop_in_price_cents IS NULL OR override_drop_in_price_cents >= 0),
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (schedule_id, exception_date),
  CONSTRAINT schedule_exceptions_override_requires_fields CHECK (
    exception_kind <> 'override'
    OR (
      override_local_start_time IS NOT NULL
      AND override_duration_minutes IS NOT NULL
    )
  ),
  CONSTRAINT schedule_exceptions_cancel_no_override CHECK (
    exception_kind <> 'cancelled'
    OR (
      override_local_start_time IS NULL
      AND override_duration_minutes IS NULL
      AND override_title IS NULL
      AND override_coach_name IS NULL
      AND override_capacity IS NULL
      AND override_drop_in_capacity IS NULL
      AND override_drop_in_price_cents IS NULL
    )
  )
);

CREATE INDEX IF NOT EXISTS idx_schedule_exceptions_schedule ON schedule_exceptions (schedule_id);

ALTER TABLE classes
  ADD COLUMN IF NOT EXISTS schedule_id UUID REFERENCES class_schedules (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS occurrence_local_date DATE,
  ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ;

CREATE UNIQUE INDEX IF NOT EXISTS idx_classes_schedule_occurrence
  ON classes (schedule_id, occurrence_local_date)
  WHERE schedule_id IS NOT NULL AND occurrence_local_date IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_classes_cancelled ON classes (cancelled_at)
  WHERE cancelled_at IS NOT NULL;
