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
