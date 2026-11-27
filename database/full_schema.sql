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
-- 002_startups.sql : founder profiles, funding history, cap table, AI evaluations

CREATE TABLE IF NOT EXISTS founder_profiles (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id        BIGINT      NOT NULL UNIQUE REFERENCES users (id) ON DELETE CASCADE,
    company_name   TEXT        NOT NULL,
    logo_url       TEXT,
    sector         TEXT,
    stage          TEXT,
    location       TEXT,
    founded_on     DATE,
    website        TEXT,
    problem        TEXT,
    solution       TEXT,
    target_market  TEXT,
    business_model TEXT,
    revenue        NUMERIC(16,2),
    users_count    INTEGER,
    team_size      INTEGER,
    ask_amount     NUMERIC(16,2),
    equity_offered NUMERIC(5,2),
    use_of_funds   TEXT,
    roadmap_1y     TEXT,
    roadmap_3y     TEXT,
    growth_plan    TEXT,
    competitors    TEXT,
    deck_url       TEXT,
    video_url      TEXT,
    status         TEXT        NOT NULL DEFAULT 'draft',
    views_count    INTEGER     NOT NULL DEFAULT 0,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT founder_profiles_stage_chk  CHECK (stage IS NULL OR stage IN ('idea', 'mvp', 'revenue')),
    CONSTRAINT founder_profiles_status_chk CHECK (status IN ('draft', 'under_review', 'live', 'needs_improvement')),
    CONSTRAINT founder_profiles_equity_chk CHECK (equity_offered IS NULL OR (equity_offered > 0 AND equity_offered <= 100)),
    CONSTRAINT founder_profiles_nonneg_chk CHECK (
        COALESCE(revenue, 0) >= 0 AND COALESCE(users_count, 0) >= 0 AND
        COALESCE(team_size, 0) >= 0 AND COALESCE(ask_amount, 0) >= 0 AND views_count >= 0)
);

DROP TRIGGER IF EXISTS founder_profiles_set_updated_at ON founder_profiles;
CREATE TRIGGER founder_profiles_set_updated_at
    BEFORE UPDATE ON founder_profiles
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS funding_history (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    startup_id BIGINT        NOT NULL REFERENCES founder_profiles (id) ON DELETE CASCADE,
    round_name TEXT          NOT NULL,
    amount     NUMERIC(16,2) NOT NULL,
    investors  TEXT,
    raised_on  DATE,
    CONSTRAINT funding_history_amount_chk CHECK (amount >= 0),
    CONSTRAINT funding_history_round_key  UNIQUE (startup_id, round_name)
);

CREATE TABLE IF NOT EXISTS shareholding (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    startup_id  BIGINT       NOT NULL REFERENCES founder_profiles (id) ON DELETE CASCADE,
    holder_name TEXT         NOT NULL,
    percentage  NUMERIC(5,2) NOT NULL,
    CONSTRAINT shareholding_pct_chk    CHECK (percentage > 0 AND percentage <= 100),
    CONSTRAINT shareholding_holder_key UNIQUE (startup_id, holder_name)
);

-- Append-only: every AI run is a new row. The latest row is the current category.
CREATE TABLE IF NOT EXISTS ai_evaluations (
    id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    startup_id        BIGINT       NOT NULL REFERENCES founder_profiles (id) ON DELETE CASCADE,
    total_score       NUMERIC(5,2) NOT NULL,
    category          TEXT         NOT NULL,
    criteria_scores   JSONB        NOT NULL DEFAULT '{}'::jsonb,
    summary           TEXT,
    strengths         JSONB        NOT NULL DEFAULT '[]'::jsonb,
    risks             JSONB        NOT NULL DEFAULT '[]'::jsonb,
    data_completeness NUMERIC(4,3),
    model_name        TEXT,
    rubric_version    TEXT,
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT ai_evaluations_category_chk CHECK (category IN ('normal', 'premium')),
    CONSTRAINT ai_evaluations_score_chk    CHECK (total_score >= 0 AND total_score <= 100),
    CONSTRAINT ai_evaluations_complete_chk CHECK (data_completeness IS NULL OR (data_completeness >= 0 AND data_completeness <= 1))
);

-- Block UPDATE/DELETE of single rows so evaluations stay an audit trail.
-- (Deleting a whole startup still cascades; that fires no row-level UPDATE.)
CREATE OR REPLACE FUNCTION ai_evaluations_no_update() RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'ai_evaluations is append-only; insert a new row instead';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS ai_evaluations_append_only ON ai_evaluations;
CREATE TRIGGER ai_evaluations_append_only
    BEFORE UPDATE ON ai_evaluations
    FOR EACH ROW EXECUTE FUNCTION ai_evaluations_no_update();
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
-- 004_interactions.sql : interests, saved startups, views, notifications, admin audit

CREATE TABLE IF NOT EXISTS interests (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    investor_id  BIGINT      NOT NULL REFERENCES investor_profiles (id) ON DELETE CASCADE,
    startup_id   BIGINT      NOT NULL REFERENCES founder_profiles (id)  ON DELETE CASCADE,
    status       TEXT        NOT NULL DEFAULT 'pending',
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    responded_at TIMESTAMPTZ,
    CONSTRAINT interests_status_chk    CHECK (status IN ('pending', 'accepted', 'declined')),
    CONSTRAINT interests_responded_chk CHECK ((status = 'pending') = (responded_at IS NULL)),
    CONSTRAINT interests_unique_pair   UNIQUE (investor_id, startup_id)
);

CREATE TABLE IF NOT EXISTS saved_startups (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    investor_id BIGINT NOT NULL REFERENCES investor_profiles (id) ON DELETE CASCADE,
    startup_id  BIGINT NOT NULL REFERENCES founder_profiles (id)  ON DELETE CASCADE,
    CONSTRAINT saved_startups_unique_pair UNIQUE (investor_id, startup_id)
);

-- SET NULL keeps the view count history if an investor account is removed.
CREATE TABLE IF NOT EXISTS startup_views (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    startup_id  BIGINT      NOT NULL REFERENCES founder_profiles (id) ON DELETE CASCADE,
    investor_id BIGINT      REFERENCES investor_profiles (id) ON DELETE SET NULL,
    viewed_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notifications (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id    BIGINT      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    message    TEXT        NOT NULL,
    is_read    BOOLEAN     NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Audit trail: admin_id is RESTRICT so an admin who made overrides cannot be deleted.
CREATE TABLE IF NOT EXISTS admin_overrides (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    startup_id   BIGINT      NOT NULL REFERENCES founder_profiles (id) ON DELETE CASCADE,
    admin_id     BIGINT      NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
    old_category TEXT        NOT NULL,
    new_category TEXT        NOT NULL,
    reason       TEXT        NOT NULL,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT admin_overrides_old_chk  CHECK (old_category IN ('normal', 'premium')),
    CONSTRAINT admin_overrides_new_chk  CHECK (new_category IN ('normal', 'premium')),
    CONSTRAINT admin_overrides_diff_chk CHECK (old_category <> new_category)
);
-- 005_indexes.sql : indexes for filters and foreign keys (users.email is in 001)

-- Browse/filter columns
CREATE INDEX IF NOT EXISTS founder_profiles_sector_idx ON founder_profiles (sector);
CREATE INDEX IF NOT EXISTS founder_profiles_stage_idx  ON founder_profiles (stage);
CREATE INDEX IF NOT EXISTS founder_profiles_status_idx ON founder_profiles (status);
CREATE INDEX IF NOT EXISTS ai_evaluations_category_idx ON ai_evaluations (category);
CREATE INDEX IF NOT EXISTS interests_status_idx        ON interests (status);
CREATE INDEX IF NOT EXISTS subscriptions_status_idx    ON subscriptions (status);

-- Foreign keys (Postgres does not index these automatically)
-- founder_profiles.user_id, investor_profiles.user_id and the (investor_id, startup_id)
-- pairs on interests / saved_startups are already covered by UNIQUE constraints.
CREATE INDEX IF NOT EXISTS funding_history_startup_idx  ON funding_history (startup_id);
CREATE INDEX IF NOT EXISTS shareholding_startup_idx     ON shareholding (startup_id);
CREATE INDEX IF NOT EXISTS ai_evaluations_latest_idx    ON ai_evaluations (startup_id, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS subscriptions_investor_idx   ON subscriptions (investor_id);
CREATE INDEX IF NOT EXISTS payments_subscription_idx    ON payments (subscription_id);
CREATE INDEX IF NOT EXISTS interests_startup_idx        ON interests (startup_id);
CREATE INDEX IF NOT EXISTS saved_startups_startup_idx   ON saved_startups (startup_id);
CREATE INDEX IF NOT EXISTS startup_views_startup_idx    ON startup_views (startup_id, viewed_at DESC);
CREATE INDEX IF NOT EXISTS startup_views_investor_idx   ON startup_views (investor_id);
CREATE INDEX IF NOT EXISTS notifications_user_idx       ON notifications (user_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS admin_overrides_startup_idx  ON admin_overrides (startup_id);
CREATE INDEX IF NOT EXISTS admin_overrides_admin_idx    ON admin_overrides (admin_id);
-- 006_views.sql : safe read-only views. Neither view exposes users.email/phone/password_hash.

-- Current AI result per startup (latest row wins).
CREATE OR REPLACE VIEW latest_ai_evaluations AS
SELECT DISTINCT ON (startup_id)
       id, startup_id, total_score, category, criteria_scores, summary,
       strengths, risks, data_completeness, model_name, rubric_version, created_at
FROM ai_evaluations
ORDER BY startup_id, created_at DESC, id DESC;

-- Public card data for live startups. No contact details, no deck/financial links.
CREATE OR REPLACE VIEW startup_cards AS
SELECT fp.id AS startup_id,
       fp.company_name, fp.logo_url, fp.sector, fp.stage, fp.location,
       fp.ask_amount, fp.equity_offered, fp.video_url,
       lae.category, lae.total_score, lae.summary
FROM founder_profiles fp
JOIN latest_ai_evaluations lae ON lae.startup_id = fp.id
WHERE fp.status = 'live';
