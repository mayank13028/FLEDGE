# FLEDGE

Structured startup evaluation and consent-first investor discovery platform.

## Project Layout

- `backend/` — Express + Prisma + PostgreSQL API (`:8080`)
- `frontend/` — React + Vite + Tailwind CSS client (`:3000`)
- `ai-module/` — AI evaluation service (optional when `AI_MOCK=true`)
- `FRONTEND_CONTRACT.md` — API contract between backend and frontend

## Running the Backend

1. Copy `backend/.env.example` to `backend/.env` and fill in database, JWT, and admin variables.
2. Start PostgreSQL, install dependencies, run migrations, and start the dev server:

```bash
cd backend
npm ci
docker compose up -d db
npx prisma generate
npx prisma migrate deploy
npm run dev
```

The API listens on `http://localhost:8080`.

### Seed Accounts

Run the seed script with admin and demo passwords set:

```bash
cd backend
ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD=secret DEMO_PASSWORD=secret npm run seed
```

Seeded accounts (all demo accounts use `DEMO_PASSWORD`):

- **Admin**: configured via `ADMIN_EMAIL` / `ADMIN_PASSWORD`
- **Founders**: `founder1@fledge.example` through `founder14@fledge.example`
- **Investors**:
  - `investor1@fledge.example`, `investor2@fledge.example` — approved with active subscription
  - `investor3@fledge.example` — approved with expired subscription
  - `investor4@fledge.example` — approved with no subscription
  - `investor5@fledge.example` — pending verification
  - `investor6@fledge.example` — rejected verification

### `PAYMENT_MOCK`

- Set `PAYMENT_MOCK=true` in `backend/.env` to simulate subscription checkout without Razorpay (`POST /subscriptions/checkout` returns a `mock_` order ID confirmed via `POST /payments/mock-confirm`).
- Set `PAYMENT_MOCK=false` and configure `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` for Razorpay test-mode checkout.

## Running the Frontend

```bash
cd frontend
npm ci
npm run dev
```

The app runs on `http://localhost:3000` (matching `CORS_ORIGINS` in `backend/.env`) and defaults `VITE_API_URL` to `http://localhost:8080`.

## Verification

- Backend: `cd backend && npm run ci`
- Frontend: `cd frontend && npm run lint && npm run build`
