-- Member vs coach (JWT mirrors `role`; promote coaches via UPDATE).

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS role VARCHAR(16) NOT NULL DEFAULT 'member'
    CHECK (role IN ('member', 'coach'));
