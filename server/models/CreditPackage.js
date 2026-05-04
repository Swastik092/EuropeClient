/** @type {const} */
export const CREDIT_PACKAGE_TABLE = 'credit_packages'

export const creditPackageCreateTableSQL = /* sql */ `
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
`
