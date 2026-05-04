/** @type {const} */
export const CREDIT_TABLE = 'credits'

export const creditCreateTableSQL = /* sql */ `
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
`
