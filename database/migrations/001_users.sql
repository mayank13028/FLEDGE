-- 001_users.sql : base table for all roles (founder | investor | admin)
-- Idempotent: safe to run more than once.

CREATE TABLE IF NOT EXISTS users (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name          TEXT        NOT NULL,
    email         TEXT        NOT NULL,
    password_hash TEXT        NOT NULL,
    role          TEXT        NOT NULL,
    phone         TEXT,
    is_verified   BOOLEAN     NOT NULL DEFAULT FALSE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT users_role_chk CHECK (role IN ('founder', 'investor', 'admin'))
);

-- Case-insensitive uniqueness on email (also serves login lookups).
CREATE UNIQUE INDEX IF NOT EXISTS users_email_key ON users (LOWER(email));

-- Shared trigger function used by tables that have an updated_at column.
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
