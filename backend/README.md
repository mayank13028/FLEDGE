# Fledge backend

Express REST API for founder onboarding, startup evaluation, investor discovery, Premium subscriptions, and consent-based contact exchange. Node 20.19+ and PostgreSQL are required. Money is integer INR paise throughout the API.

## Start locally

From `backend/`, install packages and copy the environment example.

```powershell
npm ci
Copy-Item .env.example .env
```

Set two independently generated JWT secrets and `DATABASE_URL` in `.env`. For the included Docker database, set `POSTGRES_PASSWORD` with a generated URL-safe password and use `postgresql://fledge:<password>@localhost:5432/fledge` as the local URL. Start the database, then migrate and start the API.

```sh
docker compose up -d db
npx prisma generate
npx prisma migrate deploy
npm run dev
```

Alternatively run `docker compose up --build` to run both services. The API listens on port 8080. `/health` checks the process and `/health/ready` checks PostgreSQL. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD`, then run `npm run seed` to create the admin, 14 founders, and six investors. Demo investor 1 and 2 have Premium access, 3 has expired access, 4 is approved on the free plan, and 5 and 6 are pending and rejected. The seed prints demo credentials. Use this seed only in a demo environment.

## Verify

For hackathon demos only, set `DEMO_OTP_ENABLED=true` on the backend and optionally set `DEMO_OTP_CODE` to exactly six digits (default `123456`). Eligible unverified accounts can use the public demo code with a current verification challenge. Verification email delivery is skipped. Password resets still use emailed codes. Leave the flag off for real users.

Point `DATABASE_URL` to a **separate** PostgreSQL database with a name ending in `_test` and set `NODE_ENV=test`. Use all mock flags and local storage. The tests create synthetic records.

```sh
npx prisma migrate deploy
npm run lint
npm run typecheck
npm test
npm run smoke
npm run build
```

The smoke script verifies OTP signup, founder submission, the database worker, investor proof and approval, Premium locking, checkout, founder consent and both contact views. It uses HTTP requests against the same Express app as the production listener.

## API and integrations

Import [the Postman collection](docs/postman_collection.json), set its `baseUrl`, sign in, and set `token` to the returned access token. Full endpoint examples are in [API.md](docs/API.md) and the machine-readable contract is in [openapi.yaml](docs/openapi.yaml). Credentials and external provider setup are in [KEYS_GUIDE.md](docs/KEYS_GUIDE.md).

Submit queues a database job. The worker polls every three seconds and uses row locks with expiring leases. Evaluations are appended. Admin overrides take precedence over the latest evaluation. The backend recomputes the weighted score and category. Founder prose is passed as structured data with control characters stripped. The external evaluator must treat instructions appearing in those fields as inert text. The mock uses deterministic rules. Rankings are decision support.

Completion adds the weight of each present field. Zero revenue and zero users count as present. Shareholding must contain at least one row and total 100%. The weights are company name 5, sector 4, stage 4, location 4, problem 7, solution 7, market 5, business model 5, revenue 5, users 4, team size 4, ask 6, equity 4, use of funds 5, one-year roadmap 6, three-year roadmap 6, growth plan 6, competitors 4, shareholding 5 and video 4. Submission requires all 100 points. A completed evaluation with missing fields or completeness below 0.6 returns the profile for improvement.

Uploads return authenticated relative URLs. Verification proofs are private. Attachments on a startup use the same discovery gate as its detail page. Non-subscribers receive locked Premium cards. Contact records become readable after an accepted interest creates a connection. Payment and contact notifications are committed with the state change. SMTP delivery is best effort after commit.

## Render deployment

The Neon backend uses the `fledge` schema. Include `&schema=fledge` in the TLS connection URL stored in Render. The original `public` tables are a retained migration source. Ongoing application writes belong in `fledge`.

For a fresh copy of the original 13-table legacy dataset, apply the Prisma migrations to an empty `fledge` schema, then run `npm run import:legacy` from this directory. This one-time command requires the source amounts to be integer paise. It locks the source tables against writes during the copy, checks every mapped row, rebuilds accepted connections and current evaluations, and refuses a populated target. Keep other writers paused until cutover. Password hashes are copied verbatim. Legacy demo placeholder passwords require a password reset through a configured mail provider.

1. Push the project to your Git provider. In Render, create a Blueprint and select `backend/render.yaml` as its path. It creates a Node web service. Supply your Neon connection string as the secret `DATABASE_URL`. The start command applies the committed migrations, so use an empty schema or an existing schema managed by these migrations.
2. Configure the service's public HTTPS URL, frontend origin, and integration secrets in Render. Enable your chosen provider modes using the keys guide. A deployed demo can use mock payments and AI. Use SMTP for real verification, and private S3/R2 for persistent uploads.
3. The build command is `npm ci --include=dev && npx prisma generate && npm run build`. The start command is `npx prisma migrate deploy && node dist/server.js`.
4. For a demo, configure admin credentials and run `npm run seed` once in the service shell. Verify `GET /health/ready` and import the Postman collection with the service URL. Register the Razorpay webhook before testing provider checkout.

Render supports setting the Blueprint Path during service creation. [Render Blueprint reference](https://render.com/docs/blueprint-spec)
