/** @type {const} */
export const USER_TABLE = 'users'

export const userCreateTableSQL = /* sql */ `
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
`
