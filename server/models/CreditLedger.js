/** @type {const} */
export const CREDIT_LEDGER_TABLE = 'credit_ledgers'

export const creditLedgerCreateTableSQL = /* sql */ `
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
`
