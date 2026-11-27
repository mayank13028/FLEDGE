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
