# AGENTS.md
Team repo. People use different AI agents; follow this so work stays consistent.
Layout: backend = /backend; ai-module = /ai-module; frontend = /frontend; API contract = FRONTEND_CONTRACT.md.

## Everyone
- Change only what the task asks. No drive-by refactors or renames.
- Backend changes are additive. Don't change existing paths/response shapes without asking.
- New endpoints use `{ data, meta? }` and the existing error format.
- After any API change, update `FRONTEND_CONTRACT.md` in the same commit.
- Never commit secrets or `.env`. Keep `.env.example` current.
- Replies short: files changed, one line each. No recaps.
- Run existing tests once at the end. No extra builds, screenshots or browser checks unless asked.
- Commit prefix: `backend:` or `frontend:`.

## How to run
- Backend: `cd backend && npm ci && docker compose up -d db && npx prisma generate && npx prisma migrate deploy && npm run dev` (API on `:8080`)
- Backend verify: `cd backend && npm run ci` (runs `eslint`, `tsc --noEmit`, `vitest run`)
- Frontend (once created): `cd frontend && npm ci && npm run dev` (`http://localhost:3000` per `CORS_ORIGINS`)
- Frontend verify: `cd frontend && npm test` / `npm run build`

## Frontend (/frontend only)
- No query strings except on contract list endpoints (never cache-bust).
- No body on GET/DELETE or action POSTs (empty `{}` only where contract specifies it).
- Send only fields defined in FRONTEND_CONTRACT.md; validate client-side before sending.
- Read `FRONTEND_CONTRACT.md` before building any screen.
- Palette is LOCKED as CSS vars: `--primary #005b8d`; `--surface #ffffff`; `--border #a2b0ad`; `--text #34454c`; `--premium #c5a56e`; `--premium-bg #12354e`; `--premium-muted #c2ae93`; `--ai #0093a5`; `--ai-bg #a5c8d1`; `--risk #c55347`; `--success #00b49b`; `--pending #a1a39a`. Never change, deal or add colors (skip taste `start.mjs`). Gold, green and grays are fills/borders/icons only, never text on white.
- Tone: restrained fintech trust for an investor/government audience. No overdrive, delight, shaders or stock photos. Minimal motion.
- Performance first: lazy-loaded routes, no UI kit, no animation or chart lib without approval.
- Design skills (Antigravity only): use only the skill named in the prompt (none if none named). `design-taste-frontend` = landing page only (do not run `gate`, `photos`, `effects`, `shoot`). `unslop` = finished screens, only when asked (do not run `snapshot`, `story`).
