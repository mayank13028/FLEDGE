# Legacy database schema and reference queries

The deployed backend uses the Prisma migrations in `backend/prisma/migrations` and the `fledge` schema on Neon. Set `schema=fledge` in its PostgreSQL connection URL and use `prisma migrate deploy` from `backend/`. The SQL below describes the original 13-table schema. Apply it only to a separate legacy database or schema for reference or import testing.

Schema, seed data and reference queries for the Startup–Investor Funding Platform.
Scope: database only. No API routes, UI or AI scoring logic.

## Files

| Path | Purpose |
|---|---|
| `migrations/001_users.sql` | `users`, case-insensitive unique email, `set_updated_at()` trigger function |
| `migrations/002_startups.sql` | `founder_profiles`, `funding_history`, `shareholding`, `ai_evaluations` (append-only) |
| `migrations/003_investors_payments.sql` | `investor_profiles`, `subscriptions`, `payments` |
| `migrations/004_interactions.sql` | `interests`, `saved_startups`, `startup_views`, `notifications`, `admin_overrides` |
| `migrations/005_indexes.sql` | Filter and foreign-key indexes |
| `migrations/006_views.sql` | `latest_ai_evaluations`, `startup_cards` (no contact data) |
| `seed.sql` | Demo data (1 admin, 4 founders, 3 investors, interests, notifications). Re-runnable |
| `queries.sql` | Parameterized reference queries for the backend |
| `verify.sql` | Self-checks for constraints and access rules (rolls back, changes nothing) |
| `apply.sh` | Applies migrations (and optionally the seed) in order |

## Apply the legacy schema to a separate PostgreSQL instance

1. In the Render dashboard, open your PostgreSQL instance and copy the **External Database URL**.
2. Put it in an environment variable. Never commit it:
   ```bash
   export DATABASE_URL="postgres://user:password@host/dbname"
   ```
3. Run migrations (and the seed):
   ```bash
   ./database/apply.sh --seed
   ```
   Or manually:
   ```bash
   for f in database/migrations/*.sql; do psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$f"; done
   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/seed.sql
   ```
4. Verify:
   ```bash
   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/verify.sql
   ```
   Every check prints `PASS: ...`. Any failure stops with an error.

Requires `psql` (PostgreSQL client 13+). Migrations and seed are safe to re-run.

## Design notes

- **Types:** `TIMESTAMPTZ` for timestamps, `NUMERIC` for money, percentages and scores, `JSONB` for criteria scores, strengths and risks.
- **Delete rules:** `CASCADE` for a startup's funding rounds, shareholding, evaluations, interests and overrides. `RESTRICT` on investors with subscriptions, subscriptions with payments, and admins with overrides, so payment and audit history are kept.
- **AI history:** `ai_evaluations` is append-only (UPDATE is blocked by a trigger). The current result is the newest row, exposed as `latest_ai_evaluations`.
- **Contact privacy:** contact fields live only in `users`. `startup_cards` never exposes them. `queries.sql` Q5 and Q6 return contacts only when `interests.status = 'accepted'`.
- **Premium gate:** Q2 and Q3 check for an `active` subscription with `end_date > NOW()`, so expiry locks Premium automatically even before the status is updated (Q10).
- **Webhooks:** `payments.gateway_reference` is unique, so a repeated gateway callback cannot double-insert.
- **Not enforced in SQL:** shareholding totalling exactly 100% per startup. Validate it in the backend.
- **Demo passwords:** seed hashes are fake placeholders. Replace them via the backend's signup flow.

## Changing the schema later

Add a new numbered file (`007_...sql`) instead of editing old ones, and make it idempotent (`IF NOT EXISTS`, `CREATE OR REPLACE`).
