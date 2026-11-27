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
