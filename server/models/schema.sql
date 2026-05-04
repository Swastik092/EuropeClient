-- Aggregate schema. Requires PostgreSQL 13+ for gen_random_uuid().
-- Table order respects foreign keys.

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(255),
  booking_blocked BOOLEAN NOT NULL DEFAULT false,
  role VARCHAR(16) NOT NULL DEFAULT 'member' CHECK (role IN ('member', 'coach')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  description TEXT,
  price_cents INTEGER NOT NULL DEFAULT 0,
  billing_interval VARCHAR(32) NOT NULL DEFAULT 'monthly',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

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

CREATE TABLE IF NOT EXISTS credit_packages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  description TEXT,
  sessions_included INTEGER NOT NULL CHECK (sessions_included > 0 AND sessions_included <= 500),
  validity_days INTEGER NOT NULL CHECK (validity_days > 0 AND validity_days <= 3650),
  price_cents INTEGER NOT NULL DEFAULT 0 CHECK (price_cents >= 0),
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS credits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  plan_id UUID REFERENCES plans (id) ON DELETE SET NULL,
  package_id UUID REFERENCES credit_packages (id) ON DELETE SET NULL,
  sessions_remaining INTEGER NOT NULL DEFAULT 0 CHECK (sessions_remaining >= 0),
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_credits_user_package ON credits (user_id, package_id)
  WHERE package_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS user_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  plan_id UUID NOT NULL REFERENCES plans (id) ON DELETE CASCADE,
  status VARCHAR(32) NOT NULL DEFAULT 'active',
  current_period_start TIMESTAMPTZ NOT NULL DEFAULT now(),
  current_period_end TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  status VARCHAR(32) NOT NULL DEFAULT 'pending',
  amount_cents INTEGER NOT NULL DEFAULT 0,
  description VARCHAR(255),
  external_id VARCHAR(255) UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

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

CREATE TABLE IF NOT EXISTS attendance_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL REFERENCES bookings (id) ON DELETE CASCADE,
  class_id UUID NOT NULL REFERENCES classes (id) ON DELETE CASCADE,
  member_user_id UUID REFERENCES users (id) ON DELETE SET NULL,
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

CREATE INDEX IF NOT EXISTS idx_user_plans_user_active ON user_plans (user_id) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_payments_user_pending ON payments (user_id) WHERE status = 'pending';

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
