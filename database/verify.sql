-- verify.sql : self-checks. Run AFTER migrations + seed:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/verify.sql
-- Prints NOTICE lines for passed checks and raises an exception on the first failure.
-- Everything runs inside a transaction that is rolled back, so no data is changed.

BEGIN;

DO $$
DECLARE n int;
BEGIN
    -- 1. All 13 tables exist
    SELECT COUNT(*) INTO n FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name IN
      ('users','founder_profiles','funding_history','shareholding','ai_evaluations','investor_profiles',
       'subscriptions','payments','interests','saved_startups','startup_views','notifications','admin_overrides');
    IF n <> 13 THEN RAISE EXCEPTION 'FAIL: expected 13 tables, found %', n; END IF;
    RAISE NOTICE 'PASS: all 13 tables exist';

    -- 2. Seed shape
    IF (SELECT COUNT(*) FROM founder_profiles) < 4 THEN RAISE EXCEPTION 'FAIL: need >= 4 founder profiles'; END IF;
    IF (SELECT COUNT(*) FROM investor_profiles) < 3 THEN RAISE EXCEPTION 'FAIL: need >= 3 investor profiles'; END IF;
    IF NOT EXISTS (SELECT 1 FROM interests WHERE status = 'accepted') THEN RAISE EXCEPTION 'FAIL: no accepted interest'; END IF;
    IF NOT EXISTS (SELECT 1 FROM interests WHERE status = 'pending')  THEN RAISE EXCEPTION 'FAIL: no pending interest'; END IF;
    RAISE NOTICE 'PASS: seed data shape';
END $$;

-- 3. Constraint checks: each bad statement MUST be rejected.
DO $$
DECLARE
    fid bigint := (SELECT id FROM founder_profiles WHERE company_name = 'AgriSense Labs');
    iid bigint := (SELECT id FROM investor_profiles WHERE organisation_name = 'Orchid Ventures');
    aid bigint := (SELECT id FROM users WHERE role = 'admin' LIMIT 1);
BEGIN
    BEGIN INSERT INTO users (name,email,password_hash,role) VALUES ('x','ADMIN@fundlink.test','h','admin');
          RAISE EXCEPTION 'FAIL: duplicate email (case-insensitive) accepted';
    EXCEPTION WHEN unique_violation THEN RAISE NOTICE 'PASS: duplicate email rejected'; END;

    BEGIN INSERT INTO users (name,email,password_hash,role) VALUES ('x','bad@role.test','h','superuser');
          RAISE EXCEPTION 'FAIL: invalid role accepted';
    EXCEPTION WHEN check_violation THEN RAISE NOTICE 'PASS: invalid role rejected'; END;

    BEGIN INSERT INTO shareholding (startup_id, holder_name, percentage) VALUES (fid, 'Bad', 0);
          RAISE EXCEPTION 'FAIL: 0 percent accepted';
    EXCEPTION WHEN check_violation THEN RAISE NOTICE 'PASS: shareholding 0%% rejected'; END;

    BEGIN INSERT INTO shareholding (startup_id, holder_name, percentage) VALUES (fid, 'Bad2', 100.01);
          RAISE EXCEPTION 'FAIL: >100 percent accepted';
    EXCEPTION WHEN check_violation THEN RAISE NOTICE 'PASS: shareholding >100%% rejected'; END;

    BEGIN INSERT INTO interests (investor_id, startup_id) VALUES (iid, fid);
          RAISE EXCEPTION 'FAIL: duplicate interest accepted';
    EXCEPTION WHEN unique_violation THEN RAISE NOTICE 'PASS: duplicate interest rejected'; END;

    BEGIN INSERT INTO ai_evaluations (startup_id,total_score,category) VALUES (fid, 50, 'gold');
          RAISE EXCEPTION 'FAIL: invalid category accepted';
    EXCEPTION WHEN check_violation THEN RAISE NOTICE 'PASS: invalid AI category rejected'; END;

    BEGIN UPDATE ai_evaluations SET category = 'normal' WHERE startup_id = fid;
          RAISE EXCEPTION 'FAIL: ai_evaluations UPDATE allowed';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
        RAISE NOTICE 'PASS: ai_evaluations is append-only'; END;

    BEGIN INSERT INTO subscriptions (investor_id,plan,start_date,end_date,status)
          VALUES (iid,'monthly',NOW(),NOW() + interval '30 days','active');
          RAISE EXCEPTION 'FAIL: second active subscription accepted';
    EXCEPTION WHEN unique_violation THEN RAISE NOTICE 'PASS: one active subscription per investor'; END;

    BEGIN DELETE FROM investor_profiles WHERE id = iid;
          RAISE EXCEPTION 'FAIL: investor with subscriptions was deleted';
    EXCEPTION WHEN restrict_violation OR foreign_key_violation THEN RAISE NOTICE 'PASS: investor delete RESTRICTed (payment history kept)'; END;

    BEGIN INSERT INTO admin_overrides (startup_id,admin_id,old_category,new_category,reason)
          VALUES (fid, aid, 'premium', 'premium', 'no-op');
          RAISE EXCEPTION 'FAIL: no-op override accepted';
    EXCEPTION WHEN check_violation THEN RAISE NOTICE 'PASS: override must change category'; END;
END $$;

-- 4. Access rules via views/queries
DO $$
DECLARE n int;
BEGIN
    -- Contact data is not exposed by the public view
    SELECT COUNT(*) INTO n FROM information_schema.columns
    WHERE table_name = 'startup_cards' AND column_name IN ('email','phone','password_hash');
    IF n <> 0 THEN RAISE EXCEPTION 'FAIL: startup_cards exposes contact columns'; END IF;
    RAISE NOTICE 'PASS: startup_cards has no contact columns';

    -- Latest-evaluation view returns exactly one row per startup
    IF (SELECT COUNT(*) FROM latest_ai_evaluations) <> (SELECT COUNT(DISTINCT startup_id) FROM ai_evaluations) THEN
        RAISE EXCEPTION 'FAIL: latest_ai_evaluations is not one row per startup';
    END IF;
    RAISE NOTICE 'PASS: latest_ai_evaluations one row per startup';

    -- Only the accepted pair yields contact details (Q5 logic)
    SELECT COUNT(*) INTO n
    FROM interests i
    JOIN founder_profiles fp ON fp.id = i.startup_id
    JOIN users u ON u.id = fp.user_id
    WHERE i.status = 'accepted';
    IF n <> 1 THEN RAISE EXCEPTION 'FAIL: expected exactly 1 contact-revealable pair, got %', n; END IF;
    RAISE NOTICE 'PASS: contacts revealable only for accepted interests (seed: 1 pair)';

    -- Cascade: deleting a startup removes its children
    DELETE FROM founder_profiles WHERE company_name = 'GreenCart';
    IF EXISTS (SELECT 1 FROM shareholding s LEFT JOIN founder_profiles f ON f.id = s.startup_id WHERE f.id IS NULL) THEN
        RAISE EXCEPTION 'FAIL: orphan shareholding rows after startup delete';
    END IF;
    RAISE NOTICE 'PASS: startup delete cascades to child rows';
END $$;

ROLLBACK;
