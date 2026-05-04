export const creditIndexesSQL = /* sql */ `
CREATE INDEX IF NOT EXISTS idx_credits_user_id ON credits (user_id);
CREATE INDEX IF NOT EXISTS idx_credit_ledgers_user_id ON credit_ledgers (user_id);
CREATE INDEX IF NOT EXISTS idx_credit_ledgers_booking_id ON credit_ledgers (booking_id);
`
