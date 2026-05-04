-- Extra session packages (separate wallets from membership / plan-linked credits).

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

ALTER TABLE credits
  ADD COLUMN IF NOT EXISTS package_id UUID REFERENCES credit_packages (id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_credits_user_package ON credits (user_id, package_id)
  WHERE package_id IS NOT NULL;

INSERT INTO credit_packages (name, description, sessions_included, validity_days, price_cents, sort_order)
SELECT 'Single drop-in', 'One session. Great for trying a class.', 1, 30, 1499, 0
WHERE NOT EXISTS (SELECT 1 FROM credit_packages WHERE name = 'Single drop-in');

INSERT INTO credit_packages (name, description, sessions_included, validity_days, price_cents, sort_order)
SELECT '5-pack booster', 'Five sessions. Expires 90 days after purchase.', 5, 90, 6499, 1
WHERE NOT EXISTS (SELECT 1 FROM credit_packages WHERE name = '5-pack booster');

INSERT INTO credit_packages (name, description, sessions_included, validity_days, price_cents, sort_order)
SELECT '10-pack value', 'Ten sessions. Expires 180 days after purchase.', 10, 180, 11999, 2
WHERE NOT EXISTS (SELECT 1 FROM credit_packages WHERE name = '10-pack value');
