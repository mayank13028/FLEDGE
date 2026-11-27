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
