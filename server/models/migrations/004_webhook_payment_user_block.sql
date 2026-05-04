ALTER TABLE users
  ADD COLUMN IF NOT EXISTS booking_blocked BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE payments
  ADD COLUMN IF NOT EXISTS external_id VARCHAR(255);

CREATE UNIQUE INDEX IF NOT EXISTS payments_external_id_key ON payments (external_id)
  WHERE external_id IS NOT NULL;
