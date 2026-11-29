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
- Palette is LOCKED as CSS vars (Sanzo Wada combos 192 + 213) — no hex literals outside `index.css`:
  - Base: `--primary #005b8d`; `--primary-dark #004d78`; `--primary-tint #e6f1f8`; `--navy #0b2a3f`; `--navy-700 #123650` (surface on navy); `--navy-muted #b8c7d0`; `--surface #ffffff`; `--surface-muted #f5f7f7`; `--text #34454c`; `--text-muted #4a5c64`; `--border #a2b0ad`; `--border-soft #edf0ef`.
  - Premium/Investor: `--premium #fdbf68`; `--ink #4b3317`; `--premium-slate #70727c`; `--premium-tint #fff5e8`.
  - AI/Founder: `--ai-bg #a7d4e4`; `--accent #eea78c`; `--cta #ffdd00`.
  - Status: `--success-text #00705f`; `--success-tint #e6f8f5`; `--risk-text #a63a2f`; `--risk-tint #fdf0ef`.
  - Premium cards: `--premium` border, `--ink` text on white/`--premium-tint`. Investor dashboard text: `--ink`.
  - AI summary/reasoning boxes: `--ai-bg` with `--ink` or `--text`. Never white text on 213 colors.
  - "Normal" badge: `--accent` fill + `--ink` text. "Premium" badge: `--premium` border + `--ink` text.
  - Primary action CTA (Submit for AI Review, Express Interest): `--cta` fill, `--ink` text, 1px `--ink` border, one per view. All other buttons/nav/links use `--primary` (landing hero CTAs too).
  - Premium lock: `--premium-slate` overlay over blurred content; centred `--ink` panel, white heading, `--premium` button with `--ink` label.
  - Light brand fills are never text colour and never the only boundary on white: add a 1px `--ink`/`--text` border or show the value as text. Progress bars show % as text.
  - Risk flags use `--risk-text`/`--risk-tint` + icon + label, never `--accent`. Focus ring: 2px `--primary`.
  - On navy: only white, `--premium`, `--ai-bg`, `--accent`, `--cta`, `--navy-muted` for text; never `--primary` on navy (2.03:1); borders on navy are white at 20% alpha; one `--cta` per view.
- Tone: confident, high-contrast, still no stock photos, glows, neon or glass blur.
- Tactile details: one restrained satin highlight is allowed inside feathers (narrow white-to-transparent band, maximum 35% opacity). No rainbow or holographic foil, card tilt, 3D, or large-area blend modes. At most one animated highlight per view, never over text. Disable the effect under `prefers-reduced-motion`. On `(hover: none)` devices, use tap-select states only.
- Performance first: lazy-loaded routes, no UI kit, no animation or chart lib without approval.
- Design skills (Antigravity only): use only the skill named in the prompt (none if none named). `design-taste-frontend` = landing page only (do not run `gate`, `photos`, `effects`, `shoot`). `unslop` = finished screens, only when asked (do not run `snapshot`, `story`).
