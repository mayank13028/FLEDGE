-- 003_investors_payments.sql : investor profiles, subscriptions, payments

CREATE TABLE IF NOT EXISTS investor_profiles (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id             BIGINT NOT NULL UNIQUE REFERENCES users (id) ON DELETE CASCADE,
    organisation_name   TEXT   NOT NULL,
    org_type            TEXT   NOT NULL DEFAULT 'other',
    contact_person      TEXT,
    interested_sectors  TEXT[] NOT NULL DEFAULT '{}',
    verification_status TEXT   NOT NULL DEFAULT 'pending',
    proof_url           TEXT,
    CONSTRAINT investor_profiles_org_type_chk CHECK (org_type IN ('vc', 'angel', 'corporate', 'government', 'other')),
    CONSTRAINT investor_profiles_verif_chk    CHECK (verification_status IN ('pending', 'approved', 'rejected'))
);

-- RESTRICT: an investor with subscription/payment history cannot be silently deleted.
CREATE TABLE IF NOT EXISTS subscriptions (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    investor_id BIGINT      NOT NULL REFERENCES investor_profiles (id) ON DELETE RESTRICT,
    plan        TEXT        NOT NULL,
    start_date  TIMESTAMPTZ NOT NULL,
    end_date    TIMESTAMPTZ NOT NULL,
    status      TEXT        NOT NULL DEFAULT 'active',
    CONSTRAINT subscriptions_plan_chk   CHECK (plan IN ('monthly', 'annual')),
    CONSTRAINT subscriptions_status_chk CHECK (status IN ('active', 'expired', 'cancelled')),
    CONSTRAINT subscriptions_dates_chk  CHECK (end_date > start_date)
);

-- At most one active subscription per investor.
CREATE UNIQUE INDEX IF NOT EXISTS subscriptions_one_active_per_investor
    ON subscriptions (investor_id) WHERE status = 'active';

CREATE TABLE IF NOT EXISTS payments (
    id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    subscription_id   BIGINT        NOT NULL REFERENCES subscriptions (id) ON DELETE RESTRICT,
    amount            NUMERIC(12,2) NOT NULL,
    currency          TEXT          NOT NULL DEFAULT 'INR',
    gateway_reference TEXT,
    status            TEXT          NOT NULL DEFAULT 'pending',
    created_at        TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    CONSTRAINT payments_amount_chk CHECK (amount >= 0),
    CONSTRAINT payments_status_chk CHECK (status IN ('pending', 'succeeded', 'failed', 'refunded'))
);

-- Gateway webhooks can be delivered twice; this makes processing idempotent.
CREATE UNIQUE INDEX IF NOT EXISTS payments_gateway_reference_key
    ON payments (gateway_reference) WHERE gateway_reference IS NOT NULL;
