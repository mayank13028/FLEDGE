-- queries.sql : parameterized reference queries ($1, $2 ... are bound by the backend driver;
-- never build these strings by concatenating user input).
-- Access rules enforced here as a second line of defence behind the backend checks.

-- Q1. Is this investor allowed to see data? (approved + has active, unexpired subscription?)
--     $1 = investor_profiles.id
SELECT ip.verification_status = 'approved' AS is_verified,
       EXISTS (SELECT 1 FROM subscriptions s
               WHERE s.investor_id = ip.id AND s.status = 'active' AND s.end_date > NOW()) AS has_active_subscription
FROM investor_profiles ip
WHERE ip.id = $1;

-- Q2. Browse startup cards (no contact data). Premium cards are returned but flagged locked
--     and their summary is withheld unless the investor has an active subscription.
--     Returns nothing for unverified investors.
--     $1 = investor_profiles.id, $2 = sector (NULL = any), $3 = stage (NULL = any),
--     $4 = category 'normal'|'premium' (NULL = any), $5 = max ask_amount (NULL = any),
--     $6 = location ILIKE pattern e.g. '%Pune%' (NULL = any), $7 = limit, $8 = offset
SELECT c.startup_id, c.company_name, c.logo_url, c.sector, c.stage, c.location,
       c.ask_amount, c.category,
       (c.category = 'premium' AND NOT sub.active)             AS is_locked,
       CASE WHEN c.category = 'premium' AND NOT sub.active
            THEN NULL ELSE c.summary END                        AS summary
FROM startup_cards c
JOIN investor_profiles ip ON ip.id = $1 AND ip.verification_status = 'approved'
CROSS JOIN LATERAL (
    SELECT EXISTS (SELECT 1 FROM subscriptions s
                   WHERE s.investor_id = ip.id AND s.status = 'active' AND s.end_date > NOW()) AS active
) sub
WHERE ($2::text    IS NULL OR c.sector   = $2)
  AND ($3::text    IS NULL OR c.stage    = $3)
  AND ($4::text    IS NULL OR c.category = $4)
  AND ($5::numeric IS NULL OR c.ask_amount <= $5)
  AND ($6::text    IS NULL OR c.location ILIKE $6)
ORDER BY c.total_score DESC, c.startup_id
LIMIT $7 OFFSET $8;

-- Q3. Startup detail for an investor. Returns a row only if the investor is approved AND
--     (the startup is Normal OR the investor has an active subscription). No contact fields.
--     $1 = investor_profiles.id, $2 = founder_profiles.id
SELECT fp.id AS startup_id, fp.company_name, fp.logo_url, fp.sector, fp.stage, fp.location,
       fp.founded_on, fp.website, fp.problem, fp.solution, fp.target_market, fp.business_model,
       fp.revenue, fp.users_count, fp.team_size, fp.ask_amount, fp.equity_offered, fp.use_of_funds,
       fp.roadmap_1y, fp.roadmap_3y, fp.growth_plan, fp.competitors, fp.deck_url, fp.video_url,
       lae.category, lae.total_score, lae.summary, lae.strengths, lae.risks
FROM founder_profiles fp
JOIN latest_ai_evaluations lae ON lae.startup_id = fp.id
JOIN investor_profiles ip ON ip.id = $1 AND ip.verification_status = 'approved'
WHERE fp.id = $2
  AND fp.status = 'live'
  AND (lae.category = 'normal'
       OR EXISTS (SELECT 1 FROM subscriptions s
                  WHERE s.investor_id = ip.id AND s.status = 'active' AND s.end_date > NOW()));

-- Q4. Funding history and shareholding for a startup (call only after Q3 returned a row).
--     $1 = founder_profiles.id
SELECT round_name, amount, investors, raised_on FROM funding_history WHERE startup_id = $1 ORDER BY raised_on;
SELECT holder_name, percentage                  FROM shareholding    WHERE startup_id = $1 ORDER BY percentage DESC;

-- Q5. Founder contact details for an investor. ONLY if an ACCEPTED interest exists.
--     $1 = investor_profiles.id, $2 = founder_profiles.id
SELECT u.name, u.email, u.phone
FROM interests i
JOIN founder_profiles fp ON fp.id = i.startup_id
JOIN users u             ON u.id  = fp.user_id
WHERE i.investor_id = $1 AND i.startup_id = $2 AND i.status = 'accepted';

-- Q6. Investor contact details for a founder. ONLY if the interest is ACCEPTED.
--     $1 = users.id of the founder, $2 = interests.id
SELECT u.name, u.email, u.phone, ip.organisation_name
FROM interests i
JOIN founder_profiles fp  ON fp.id = i.startup_id AND fp.user_id = $1
JOIN investor_profiles ip ON ip.id = i.investor_id
JOIN users u              ON u.id  = ip.user_id
WHERE i.id = $2 AND i.status = 'accepted';

-- Q7. Latest AI evaluation per startup (current category), optionally for one startup.
--     $1 = founder_profiles.id (NULL = all startups)
SELECT * FROM latest_ai_evaluations WHERE ($1::bigint IS NULL OR startup_id = $1);

-- Q8. Accept an interest (founder-owned). Returns the row only if it belonged to the founder
--     and was still pending. $1 = users.id of the founder, $2 = interests.id
UPDATE interests i
SET status = 'accepted', responded_at = NOW()
FROM founder_profiles fp
WHERE i.id = $2 AND i.status = 'pending' AND fp.id = i.startup_id AND fp.user_id = $1
RETURNING i.id, i.investor_id, i.startup_id, i.status, i.responded_at;

-- Q9. Founder dashboard stats. $1 = users.id of the founder
SELECT fp.id AS startup_id, fp.status, fp.views_count,
       (SELECT COUNT(DISTINCT investor_id) FROM startup_views sv WHERE sv.startup_id = fp.id) AS unique_investor_views,
       (SELECT COUNT(*) FROM interests i WHERE i.startup_id = fp.id)                          AS interests_total,
       (SELECT COUNT(*) FROM interests i WHERE i.startup_id = fp.id AND i.status = 'pending') AS interests_pending,
       lae.category, lae.summary
FROM founder_profiles fp
LEFT JOIN latest_ai_evaluations lae ON lae.startup_id = fp.id
WHERE fp.user_id = $1;

-- Q10. Housekeeping: mark subscriptions that have passed end_date as expired (run on a schedule).
--      Access checks above already ignore expired rows, so this is for tidy status/reporting.
UPDATE subscriptions SET status = 'expired' WHERE status = 'active' AND end_date <= NOW();

-- Q11. Record an admin category override (run in one transaction with the AI-category change).
--      $1 = founder_profiles.id, $2 = admin users.id, $3 = new category, $4 = reason
INSERT INTO admin_overrides (startup_id, admin_id, old_category, new_category, reason)
SELECT $1::bigint, $2::bigint, lae.category, $3::text, $4::text
FROM latest_ai_evaluations lae
WHERE lae.startup_id = $1::bigint AND lae.category <> $3::text
RETURNING id;
