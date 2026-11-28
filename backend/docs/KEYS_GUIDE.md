# Keys and services

## Local demo

Hackathon email verification can run without SMTP. Set `DEMO_OTP_ENABLED=true` and optionally set `DEMO_OTP_CODE` to exactly six digits (default `123456`). The verification page reads the publicly available code from `GET /auth/config`. Password resets still require email delivery. Keep the flag disabled for real users.

Copy `.env.example` to `.env`. Set a PostgreSQL URL and generate separate access and refresh secrets. Run this command twice and keep the output private.

```sh
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

Set `AI_MOCK=true`, `PAYMENT_MOCK=true`, `EMAIL_MOCK=true`, and `STORAGE_PROVIDER=local`. Development email prints the verification code to the backend console. The test transport keeps it in process memory. For seeding, supply your own `ADMIN_EMAIL` and `ADMIN_PASSWORD`. Optional `DEMO_PASSWORD` makes repeated demo logins predictable.

## Neon PostgreSQL

Use the direct PostgreSQL connection string for the intended Neon branch and database. Keep the TLS parameters and include `schema=fledge` in the query string. Set the resulting URL as `DATABASE_URL` in the local backend `.env` and in the Render service's secret environment settings. For an existing Render service, update this secret in its dashboard and redeploy.

## Razorpay test checkout

1. Open the Razorpay Dashboard, select test mode, then generate an API key under Account & Settings → API Keys. Set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` on the backend.
2. Under Webhooks, create an endpoint at `{APP_BASE_URL}/payments/webhook`. Razorpay sends an HTTP POST. Subscribe to `payment.captured`, `payment.failed`, and `order.paid`.
3. Generate a separate random webhook signing secret. Enter the same value in the dashboard and in `RAZORPAY_WEBHOOK_SECRET`. Enable automatic capture for test payments.
4. Set `PAYMENT_MOCK=false` and restart. The frontend posts `{plan}` to checkout, opens Razorpay with the returned order, and sends the three callback fields to `POST /payments/verify`. The backend checks the signature and fetches capture status. A signed webhook can also activate the same order.

[Razorpay security checklist](https://razorpay.com/security/checklist)

## SMTP

Create an SMTP credential with your email provider, verify the sender domain or address, and set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `EMAIL_FROM`. Set `EMAIL_MOCK=false`. Port 465 uses implicit TLS. Port 587 uses STARTTLS when offered. Verify a new account and check delivery before opening registration.

## Private file storage

Create a private S3 or Cloudflare R2 bucket and a credential restricted to reading, writing and deleting objects in that bucket. Set `STORAGE_PROVIDER=s3`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, and `S3_SECRET_ACCESS_KEY`. For AWS set the bucket region. For R2 set `S3_REGION=auto` and copy the S3-compatible endpoint from the bucket settings into `S3_ENDPOINT`. Clients upload through the backend. Authenticated reads redirect to a signed GET URL valid for 60 seconds.

## Separate evaluation service

Obtain the base URL and a service credential from the AI module owner. Set `AI_MODULE_URL`, `AI_MODULE_API_KEY`, and `AI_MOCK=false`. The backend sends JSON to `POST /evaluate`. Scoring credentials for the underlying model belong to that separate service.
