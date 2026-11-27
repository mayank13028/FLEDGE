-- seed.sql : demo data. Safe to re-run (every insert is conflict- or existence-guarded).
-- All accounts use a FAKE password hash. Demo only; never use in production.
-- Run after migrations:  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/seed.sql

BEGIN;

-- ---------- USERS ----------
INSERT INTO users (name, email, password_hash, role, phone, is_verified) VALUES
 ('Platform Admin',   'admin@fundlink.test',        '$2b$12$DEMO_ONLY_NOT_A_REAL_HASH_admin', 'admin',    '+91-90000-00001', TRUE),
 ('Ananya Rao',       'ananya@agrisense.test',      '$2b$12$DEMO_ONLY_NOT_A_REAL_HASH_f1',    'founder',  '+91-90000-10001', TRUE),
 ('Rohan Mehta',      'rohan@paybridge.test',       '$2b$12$DEMO_ONLY_NOT_A_REAL_HASH_f2',    'founder',  '+91-90000-10002', TRUE),
 ('Sneha Kulkarni',   'sneha@eduspark.test',        '$2b$12$DEMO_ONLY_NOT_A_REAL_HASH_f3',    'founder',  '+91-90000-10003', TRUE),
 ('Imran Sheikh',     'imran@greencart.test',       '$2b$12$DEMO_ONLY_NOT_A_REAL_HASH_f4',    'founder',  '+91-90000-10004', TRUE),
 ('Vikram Nair',      'vikram@orchidventures.test', '$2b$12$DEMO_ONLY_NOT_A_REAL_HASH_i1',    'investor', '+91-90000-20001', TRUE),
 ('Meera Joshi',      'meera@himalayaangels.test',  '$2b$12$DEMO_ONLY_NOT_A_REAL_HASH_i2',    'investor', '+91-90000-20002', TRUE),
 ('Arjun Bhatt',      'arjun@nexuscorp.test',       '$2b$12$DEMO_ONLY_NOT_A_REAL_HASH_i3',    'investor', '+91-90000-20003', FALSE)
ON CONFLICT ((LOWER(email))) DO NOTHING;

-- ---------- FOUNDER PROFILES ----------
INSERT INTO founder_profiles
 (user_id, company_name, logo_url, sector, stage, location, founded_on, website,
  problem, solution, target_market, business_model, revenue, users_count, team_size,
  ask_amount, equity_offered, use_of_funds, roadmap_1y, roadmap_3y, growth_plan, competitors,
  deck_url, video_url, status)
SELECT u.id, v.company_name, v.logo_url, v.sector, v.stage, v.location, v.founded_on::date, v.website,
       v.problem, v.solution, v.target_market, v.business_model, v.revenue, v.users_count, v.team_size,
       v.ask_amount, v.equity_offered, v.use_of_funds, v.roadmap_1y, v.roadmap_3y, v.growth_plan, v.competitors,
       v.deck_url, v.video_url, v.status
FROM (VALUES
 ('ananya@agrisense.test', 'AgriSense Labs', 'https://example.com/logos/agrisense.png', 'Agritech', 'revenue', 'Pune, MH', '2021-03-15', 'https://agrisense.example.com',
  'Smallholder farmers lose 20-30% of yield to late disease and irrigation decisions.',
  'Low-cost soil and leaf sensors with an app that gives daily irrigation and disease alerts.',
  '120M smallholder farms in India', 'Sensor hardware plus SaaS subscription',
  18500000.00, 42000, 28, 80000000.00, 8.00, 'Scale manufacturing, expand to 6 states, hire agronomy team.',
  'Reach 150,000 farms across 6 states.', 'Expand to South-East Asia; 1M farms.',
  'Partnerships with cooperatives and state agriculture departments.', 'CropIn, Fasal',
  'https://example.com/decks/agrisense.pdf', 'https://example.com/videos/agrisense', 'live'),
 ('rohan@paybridge.test', 'PayBridge', 'https://example.com/logos/paybridge.png', 'Fintech', 'revenue', 'Bengaluru, KA', '2020-08-01', 'https://paybridge.example.com',
  'Small merchants wait 3-5 days for settlements and cannot access working capital.',
  'Instant settlement and revenue-based micro-loans built on UPI data.',
  '60M small merchants', 'Transaction fee plus lending spread',
  42000000.00, 95000, 55, 250000000.00, 10.00, 'Lending book capital, compliance, engineering hires.',
  'Onboard 400,000 merchants; secure NBFC partnership.', 'Become a top-5 merchant lending platform.',
  'Distribution via POS partners and distributors.', 'Razorpay Capital, Lendingkart',
  'https://example.com/decks/paybridge.pdf', 'https://example.com/videos/paybridge', 'live'),
 ('sneha@eduspark.test', 'EduSpark', 'https://example.com/logos/eduspark.png', 'Edtech', 'mvp', 'Nagpur, MH', '2023-06-10', 'https://eduspark.example.com',
  'Tier-3 city students lack affordable personalised exam prep.',
  'Vernacular adaptive practice app for state board exams.',
  'Class 9-12 students in Tier-2/3 cities', 'Freemium with school licences',
  350000.00, 3200, 6, 15000000.00, 12.00, 'Content creation and first sales hires.',
  'Launch in 3 languages; 20 pilot schools.', 'Reach 500 schools.',
  'School partnerships and teacher referrals.', 'Byju''s, Physics Wallah',
  'https://example.com/decks/eduspark.pdf', 'https://example.com/videos/eduspark', 'live'),
 ('imran@greencart.test', 'GreenCart', 'https://example.com/logos/greencart.png', 'E-commerce', 'idea', 'Jaipur, RJ', '2024-11-20', NULL,
  'Eco-friendly products are hard to find and verify for urban shoppers.',
  'Marketplace of verified sustainable products.',
  'Urban millennials', 'Marketplace commission',
  NULL, 0, 3, 5000000.00, 15.00, 'Build MVP and onboard first 50 sellers.',
  'Launch MVP and onboard 50 sellers.', 'Regional marketplace across 5 cities.',
  'Influencer and community-led growth.', 'Amazon, Nykaa',
  NULL, 'https://example.com/videos/greencart', 'live')
) AS v(email, company_name, logo_url, sector, stage, location, founded_on, website,
       problem, solution, target_market, business_model, revenue, users_count, team_size,
       ask_amount, equity_offered, use_of_funds, roadmap_1y, roadmap_3y, growth_plan, competitors,
       deck_url, video_url, status)
JOIN users u ON LOWER(u.email) = LOWER(v.email)
ON CONFLICT (user_id) DO NOTHING;

-- ---------- FUNDING HISTORY ----------
INSERT INTO funding_history (startup_id, round_name, amount, investors, raised_on)
SELECT fp.id, v.round_name, v.amount, v.investors, v.raised_on::date
FROM (VALUES
 ('AgriSense Labs', 'Pre-seed', 5000000.00,   'Angel network',               '2021-09-01'),
 ('AgriSense Labs', 'Seed',     60000000.00,  'Orchid Ventures, Angels',     '2023-02-15'),
 ('PayBridge',      'Seed',     80000000.00,  'Zenith Capital',              '2021-05-20'),
 ('PayBridge',      'Series A', 400000000.00, 'Zenith Capital, Atlas Fund',  '2023-10-05'),
 ('EduSpark',       'Pre-seed', 1500000.00,   'Founder savings, friends',    '2023-09-01')
) AS v(company, round_name, amount, investors, raised_on)
JOIN founder_profiles fp ON fp.company_name = v.company
ON CONFLICT (startup_id, round_name) DO NOTHING;

-- ---------- SHAREHOLDING ----------
INSERT INTO shareholding (startup_id, holder_name, percentage)
SELECT fp.id, v.holder, v.pct
FROM (VALUES
 ('AgriSense Labs', 'Founders',          62.00),
 ('AgriSense Labs', 'Orchid Ventures',   18.00),
 ('AgriSense Labs', 'ESOP pool',         10.00),
 ('AgriSense Labs', 'Angel investors',   10.00),
 ('PayBridge',      'Founders',          55.00),
 ('PayBridge',      'Zenith Capital',    20.00),
 ('PayBridge',      'Atlas Fund',        15.00),
 ('PayBridge',      'ESOP pool',         10.00),
 ('EduSpark',       'Founders',          92.00),
 ('EduSpark',       'Friends and family', 8.00),
 ('GreenCart',      'Founders',         100.00)
) AS v(company, holder, pct)
JOIN founder_profiles fp ON fp.company_name = v.company
ON CONFLICT (startup_id, holder_name) DO NOTHING;

-- ---------- AI EVALUATIONS (append-only; guarded so re-runs add nothing) ----------
INSERT INTO ai_evaluations
 (startup_id, total_score, category, criteria_scores, summary, strengths, risks, data_completeness, model_name, rubric_version)
SELECT fp.id, v.total_score, v.category, v.criteria_scores::jsonb, v.summary,
       v.strengths::jsonb, v.risks::jsonb, v.completeness, 'demo-seed', 'v1'
FROM (VALUES
 ('AgriSense Labs', 78.00, 'premium',
  '{"traction":8,"team":8,"market":8,"funding_history":7,"future_planning":8,"product":8,"ask_realism":7}',
  'Revenue-generating agritech with strong farm adoption and a clear expansion plan.',
  '["Paying customer base","Large addressable market","Credible roadmap"]',
  '["Hardware margin pressure","Seasonal demand"]', 0.950),
 ('PayBridge', 84.00, 'premium',
  '{"traction":9,"team":8,"market":9,"funding_history":9,"future_planning":8,"product":8,"ask_realism":7}',
  'Fast-growing merchant fintech with strong revenue and institutional backing.',
  '["Strong revenue growth","Tier-1 investors","Clear regulatory path"]',
  '["Credit risk in lending book","Regulatory dependence"]', 0.980),
 ('EduSpark', 52.00, 'normal',
  '{"traction":4,"team":5,"market":7,"funding_history":4,"future_planning":6,"product":6,"ask_realism":5}',
  'Promising early edtech MVP with limited traction so far.',
  '["Underserved market","Vernacular focus"]',
  '["Very small team","Low revenue","Crowded category"]', 0.800),
 ('GreenCart', 31.00, 'normal',
  '{"traction":1,"team":3,"market":6,"funding_history":2,"future_planning":4,"product":3,"ask_realism":4}',
  'Idea-stage marketplace with no traction or revenue yet.',
  '["Growing sustainability trend"]',
  '["No product or revenue","Heavy competition","Missing financials"]', 0.550)
) AS v(company, total_score, category, criteria_scores, summary, strengths, risks, completeness)
JOIN founder_profiles fp ON fp.company_name = v.company
WHERE NOT EXISTS (
    SELECT 1 FROM ai_evaluations e
    WHERE e.startup_id = fp.id AND e.model_name = 'demo-seed' AND e.rubric_version = 'v1');

-- ---------- INVESTOR PROFILES ----------
INSERT INTO investor_profiles (user_id, organisation_name, org_type, contact_person, interested_sectors, verification_status, proof_url)
SELECT u.id, v.org, v.org_type, v.contact, v.sectors, v.verif, v.proof
FROM (VALUES
 ('vikram@orchidventures.test', 'Orchid Ventures',      'vc',        'Vikram Nair', ARRAY['Agritech','Fintech'],          'approved', 'https://example.com/proof/orchid.pdf'),
 ('meera@himalayaangels.test',  'Himalaya Angels',      'angel',     'Meera Joshi', ARRAY['Edtech','E-commerce'],         'approved', 'https://example.com/proof/himalaya.pdf'),
 ('arjun@nexuscorp.test',       'Nexus Corporate Labs', 'corporate', 'Arjun Bhatt', ARRAY['Fintech'],                     'pending',  'https://example.com/proof/nexus.pdf')
) AS v(email, org, org_type, contact, sectors, verif, proof)
JOIN users u ON LOWER(u.email) = LOWER(v.email)
ON CONFLICT (user_id) DO NOTHING;

-- ---------- SUBSCRIPTIONS + PAYMENTS ----------
-- Orchid: active annual plan. Himalaya: an expired monthly plan (so no Premium access).
INSERT INTO subscriptions (investor_id, plan, start_date, end_date, status)
SELECT ip.id, v.plan, v.start_date::timestamptz, v.end_date::timestamptz, v.status
FROM (VALUES
 ('Orchid Ventures', 'annual',  '2026-01-01 00:00+00', '2036-01-01 00:00+00', 'active'),
 ('Himalaya Angels', 'monthly', '2026-01-01 00:00+00', '2026-02-01 00:00+00', 'expired')
) AS v(org, plan, start_date, end_date, status)
JOIN investor_profiles ip ON ip.organisation_name = v.org
WHERE NOT EXISTS (
    SELECT 1 FROM subscriptions s
    WHERE s.investor_id = ip.id AND s.plan = v.plan AND s.start_date = v.start_date::timestamptz);

INSERT INTO payments (subscription_id, amount, currency, gateway_reference, status)
SELECT s.id, v.amount, 'INR', v.ref, 'succeeded'
FROM (VALUES
 ('Orchid Ventures', 'annual',  49999.00, 'demo_pay_orchid_annual_001'),
 ('Himalaya Angels', 'monthly',  4999.00, 'demo_pay_himalaya_monthly_001')
) AS v(org, plan, amount, ref)
JOIN investor_profiles ip ON ip.organisation_name = v.org
JOIN subscriptions s ON s.investor_id = ip.id AND s.plan = v.plan
ON CONFLICT (gateway_reference) WHERE gateway_reference IS NOT NULL DO NOTHING;

-- ---------- INTERESTS ----------
INSERT INTO interests (investor_id, startup_id, status, responded_at)
SELECT ip.id, fp.id, v.status, v.responded_at::timestamptz
FROM (VALUES
 ('Orchid Ventures', 'AgriSense Labs', 'accepted', '2026-03-01 10:00+00'),
 ('Orchid Ventures', 'PayBridge',      'pending',  NULL),
 ('Himalaya Angels', 'EduSpark',       'pending',  NULL),
 ('Himalaya Angels', 'GreenCart',      'declined', '2026-03-05 09:30+00')
) AS v(org, company, status, responded_at)
JOIN investor_profiles ip ON ip.organisation_name = v.org
JOIN founder_profiles fp  ON fp.company_name = v.company
ON CONFLICT (investor_id, startup_id) DO NOTHING;

-- ---------- SAVED STARTUPS + VIEWS ----------
INSERT INTO saved_startups (investor_id, startup_id)
SELECT ip.id, fp.id
FROM (VALUES ('Orchid Ventures','PayBridge'), ('Himalaya Angels','EduSpark')) AS v(org, company)
JOIN investor_profiles ip ON ip.organisation_name = v.org
JOIN founder_profiles fp  ON fp.company_name = v.company
ON CONFLICT (investor_id, startup_id) DO NOTHING;

INSERT INTO startup_views (startup_id, investor_id, viewed_at)
SELECT fp.id, ip.id, v.viewed_at::timestamptz
FROM (VALUES
 ('Orchid Ventures', 'AgriSense Labs', '2026-02-27 08:00+00'),
 ('Orchid Ventures', 'PayBridge',      '2026-02-28 08:00+00'),
 ('Himalaya Angels', 'EduSpark',       '2026-03-02 08:00+00')
) AS v(org, company, viewed_at)
JOIN investor_profiles ip ON ip.organisation_name = v.org
JOIN founder_profiles fp  ON fp.company_name = v.company
WHERE NOT EXISTS (
    SELECT 1 FROM startup_views sv
    WHERE sv.startup_id = fp.id AND sv.investor_id = ip.id AND sv.viewed_at = v.viewed_at::timestamptz);

-- ---------- NOTIFICATIONS ----------
INSERT INTO notifications (user_id, message, is_read)
SELECT u.id, v.message, v.is_read
FROM (VALUES
 ('ananya@agrisense.test',      'Your startup is live and categorised as Premium.',                 TRUE),
 ('ananya@agrisense.test',      'Orchid Ventures contact details are now available.',               FALSE),
 ('rohan@paybridge.test',       'Orchid Ventures expressed interest in PayBridge.',                 FALSE),
 ('sneha@eduspark.test',        'Himalaya Angels expressed interest in EduSpark.',                  FALSE),
 ('vikram@orchidventures.test', 'AgriSense Labs accepted your interest request.',                   FALSE),
 ('arjun@nexuscorp.test',       'Your organisation verification is pending review.',                TRUE)
) AS v(email, message, is_read)
JOIN users u ON LOWER(u.email) = LOWER(v.email)
WHERE NOT EXISTS (SELECT 1 FROM notifications n WHERE n.user_id = u.id AND n.message = v.message);

COMMIT;
