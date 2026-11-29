# FLEDGE Frontend Contract

## 1. Stack, Run, Base URL, Env Vars & CORS
- **Stack**: Node.js `>=20.19`, TypeScript 5.9, Express 4.21, Prisma 6.19 (PostgreSQL), Zod 4, Multer 2.5, JWT (`jsonwebtoken`), `bcryptjs`, `helmet`, `hpp`, `cors`, `node-cron`, `nodemailer`, `@aws-sdk/client-s3`.
- **Run locally** (from `backend/`):
  - `docker compose up -d db`
  - `npx prisma generate && npx prisma migrate deploy`
  - `npm run dev` (runs `tsx watch src/server.ts`)
  - Optional demo data: `npm run seed` (requires `ADMIN_EMAIL` + `ADMIN_PASSWORD`)
- **Base URL / Port**: `http://localhost:8080` (`PORT=8080`, `APP_BASE_URL=http://localhost:8080`). Health: `GET /health`, DB readiness: `GET /health/ready`.
- **Money & Dates**: All monetary amounts are **integer INR paise** (`100` paise = ₹1). Dates are ISO 8601.
- **Required env vars**:
  - Core: `DATABASE_URL` (`postgresql://...`), `JWT_ACCESS_SECRET` (min 32 chars, not `__*`), `JWT_REFRESH_SECRET` (min 32 chars, must differ from access secret).
  - Conditional: `RAZORPAY_KEY_ID` (`rzp_test_...`), `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` (if `PAYMENT_MOCK=false`); `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` (if `EMAIL_MOCK=false`); `AI_MODULE_API_KEY` (if `AI_MOCK=false` & `AI_MODULE_URL` set); `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` (if `STORAGE_PROVIDER=s3`).
- **CORS allowed origins**: `CORS_ORIGINS` (comma-separated URLs, default `http://localhost:3000`), `credentials: env.COOKIE_MODE` (`false` by default).

---

## 2. Authentication & Authorization
- **Signup / Verification flow**:
  1. `POST /auth/signup` (`role: "founder" | "investor"`) → creates user (`is_verified: false`), sends 6-digit email OTP (`OTP_TTL_MINUTES=10`, `OTP_MAX_ATTEMPTS=5`).
  2. `POST /auth/verify` (`email`, `otp`) → sets `is_verified: true`. (`POST /auth/resend-otp` throttled to 1 per 60s).
  3. `POST /auth/login` → locks account for 15m after 10 failed attempts; returns `{ access_token, refresh_token }` (or sets `httpOnly` `sameSite: "strict"` cookies if `COOKIE_MODE=true` and returns `{ success: true }`).
  4. Password reset: `POST /auth/forgot-password` → `POST /auth/reset-password` (revokes all active refresh tokens).
- **Token type & transport**:
  - HS256 JWTs (`issuer: "fledge"`, `sub: String(user.id)`, `kind: "access" | "refresh"`).
  - Sent via `Authorization: Bearer <access_token>` header (or `access_token` cookie when `COOKIE_MODE=true`).
- **Expiry & Refresh**:
  - `JWT_ACCESS_TTL=15m`, `JWT_REFRESH_TTL=7d`.
  - `POST /auth/refresh` rotates single-use refresh token (stored as SHA-256 hash in `refresh_tokens`, requires `is_active: true` & `is_verified: true`).
  - `POST /auth/logout` revokes refresh token and clears cookies.
- **Role & gate middleware**:
  - `authenticate`: validates access JWT + `user.is_active`. (`GET /auth/me` uses only `authenticate`).
  - `verified`: requires `user.is_verified === true` (returns `403 EMAIL_NOT_VERIFIED`).
  - `requireRole(...roles)`: checks `user.role` (`403 FORBIDDEN`).
  - Investor discovery/actions additionally call `verifiedInvestor()` (`investor.verification_status === "approved"`, else `403 INVESTOR_NOT_VERIFIED`) and `accessible()` (checks `live` + `is_active` + Premium subscription gate `403 PREMIUM_LOCKED`).

---

## 3. Roles & Capabilities
| Role | Capabilities |
| :--- | :--- |
| **Public (unauth)** | View `/`, `/health`, `/health/ready`, `/docs/openapi.yaml`, `/plans`, `/startups/preview` (6 anonymized teaser cards); signup, verify OTP, login, refresh, logout, password reset. |
| **Founder** (`verified`) | Manage own startup profile & shareholding/funding history; upload `logo`, `deck`, `financials`, `video`; submit profile for AI evaluation; view dashboard, AI history, incoming interests, connections; accept/decline interests; manage notifications; file reports. |
| **Investor** (`verified`) | Manage investor profile & upload `verification` proof; view dashboard & subscription status; checkout/verify/cancel Premium subscription. Once `verification_status === "approved"`: browse/filter/search startups, view detail (Normal free; Premium requires active subscription), save/unsave, express interest, view sent interests & accepted connections; manage notifications; file reports. |
| **Admin** (`verified`) | View stats, users, investors, startups, subscriptions, payments, reports, audit logs; approve/reject investors; inspect full startup + AI history; override startup category (`normal`/`premium` with reason); flag/unflag/re-evaluate startups; activate/deactivate users; resolve reports; read/update platform settings (`premium_threshold`, `rubric_weights`, `monthly_price_inr`, `annual_price_inr`). |

---

## 4. Endpoints (88 total: 87 standard + 1 `PAYMENT_MOCK`-only)

**Response & Error Conventions**:
- Single-resource responses are **bare objects**, while paginated lists use `{ data, meta }`.
- **Standard Error Format**: `{ "error": { "code": string, "message": string, "details": unknown[] } }`  
Common codes: `400 INVALID_REQUEST / INVALID_SIGNATURE / INVALID_EVENT / AMOUNT_MISMATCH / LOCAL_STORAGE`, `401 AUTH_REQUIRED / INVALID_SESSION / INVALID_CREDENTIALS / INVALID_TOKEN`, `403 EMAIL_NOT_VERIFIED / FORBIDDEN / INVESTOR_NOT_VERIFIED / PREMIUM_LOCKED`, `404 NOT_FOUND / ORDER_NOT_FOUND`, `409 CONFLICT / REVIEW_IN_PROGRESS / TERMINAL_INTEREST / PAYMENT_CONFLICT / SELF_DEACTIVATION`, `413 BODY_TOO_LARGE / FILE_TOO_LARGE`, `422 VALIDATION_ERROR / INCOMPLETE_PROFILE / INVALID_FILE / INVALID_PROOF / FILE_REQUIRED / MISSING_PROOF`, `429 RATE_LIMIT`.  
**Strict Envelope**: `validateEnvelope` rejects unexpected query params on non-listed GETs and unexpected bodies on GET/DELETE/no-body POSTs with `422 VALIDATION_ERROR`.

### Public & System (8)
| Method | Path | Role | Request Body | Response Shape |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/` | Public | — | `{ name, version, docs }` |
| `GET` | `/health` | Public | — | `{ status: "ok" }` |
| `GET` | `/health/ready` | Public | — | `{ status: "ready" }` (503 if DB down) |
| `GET` | `/docs/openapi.yaml` | Public | — | YAML file |
| `GET` | `/plans` | Public | — | `{ data: [{ plan, amount, currency, features }] }` |
| `GET` | `/startups/preview` | Public | — | `{ data: [LockedCard (no id)] }` (max 6) |
| `GET` | `/startups/spotlight` | Public | — | `{ data: PublicScorecard or null }`. Highest total score among active, live, unflagged founders who approved their current evaluation and company name. Ties use lowest startup id. |
| `POST` | `/payments/webhook` | Razorpay | Raw JSON + `X-Razorpay-Signature` | `{ received: true }` |

### Auth (11)
| Method | Path | Role | Request Body | Response Shape |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/auth/signup` | Public | `{ email, password, role: "founder"\|"investor", name, phone? }` | `201 { user: { id, name, email, phone, role, is_verified } }` |
| `POST` | `/auth/verify` | Public | `{ email, otp }` (6 digits) | `{ success: true }` |
| `GET` | `/auth/config` | Public | — | `{ demo_otp_enabled: boolean, demo_otp_code: string \| null }` |
| `POST` | `/auth/resend-otp` | Public | `{ email }` | `{ message }` |
| `POST` | `/auth/forgot-password` | Public | `{ email }` | `{ message }` |
| `POST` | `/auth/reset-password` | Public | `{ email, otp, password }` | `{ success: true }` |
| `POST` | `/auth/login` | Public | `{ email, password }` | `{ access_token, refresh_token }` (or `{ success: true }` in cookie mode) |
| `POST` | `/auth/refresh` | Public | `{ refresh_token? }` (or cookie) | `{ access_token, refresh_token }` (or `{ success: true }`) |
| `POST` | `/auth/logout` | Public | `{ refresh_token? }` (or cookie) | `{ success: true }` |
| `GET` | `/auth/me` | Auth | — | `{ id, name, email, phone, role, is_verified }` |
| `PATCH` | `/auth/me` | Auth | `{ name?, phone?: string \| null }` | `{ id, name, email, phone, role, is_verified }` |
| `POST` | `/auth/change-password` | Auth | `{ current_password, new_password }` | `{ success: true }` (`400 INVALID_PASSWORD`, revokes refresh tokens) |

### Founder (13)
| Method | Path | Role | Request Body | Response Shape |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/founder/spotlight` | Founder | — | `{ data: { preview, approved, has_consent } }`. Preview is null or a PublicScorecard plus evaluation_id. |
| `PUT` | `/founder/spotlight` | Founder | `{ evaluation_id, company_name }` | `{ data: { approved: true } }`. Stale or ineligible preview returns 409 SPOTLIGHT_CHANGED. |
| `DELETE` | `/founder/spotlight` | Founder | — | `{ data: { approved: false } }`. Withdraws any prior approval. |
| `GET` | `/founder/dashboard` | Founder | — | `{ completion_pct, status, ai_evaluation, views_count, unique_investors_viewed, interests_pending, interests_accepted, interests_declined, recent_notifications }` |
| `GET` | `/founder/profile` | Founder | — | `{ ...profileFields, id, status, completion_pct, category_override, ai_evaluation, funding_history, shareholding }` |
| `POST` | `/founder/profile` | Founder | Partial profile fields + optional `funding_history[]`, `shareholding[]` | Same as `GET /founder/profile` |
| `PUT` | `/founder/profile` | Founder | Same as `POST /founder/profile` | Same as `GET /founder/profile` |
| `POST` | `/founder/profile/submit` | Founder | `{}` (empty) | `202 { status: "under_review" }` |
| `GET` | `/founder/ai-evaluation/history` | Founder | — (`?page&limit`) | `Paged<EvaluationDto>` |
| `GET` | `/founder/interests` | Founder | — (`?page&limit`) | `Paged<{ id, startup_id, status, message, created_at, responded_at, investor: { organisation_name, org_type } }>` |
| `POST` | `/founder/interests/:id/accept` | Founder | `{}` (empty) | `{ id, status: "accepted" }` |
| `POST` | `/founder/interests/:id/decline` | Founder | `{}` (empty) | `{ id, status: "declined" }` |
| `GET` | `/founder/connections` | Founder | — (`?page&limit`) | `Paged<{ id, interest_id, startup_id, created_at, contact: { name, email, phone } }>` |

### Investor, Startups & Billing (22)
| Method | Path | Role | Request Body | Response Shape |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/investor/dashboard` | Investor | — | `{ verification_status, subscription, counts: { saved, connections, recently_viewed }, recommendations, saved, interests_by_status, connections, recently_viewed }` |
| `GET` | `/investor/profile` | Investor | — | `{ id, organisation_name, org_type, contact_person, interested_sectors, preferred_stages, verification_status, proof_url }` (`404` if not created) |
| `POST` | `/investor/profile` | Investor | Partial `{ organisation_name, org_type, contact_person, interested_sectors[], preferred_stages[] }` | `{ id, organisation_name, org_type, contact_person, interested_sectors, preferred_stages, verification_status, proof_url }` |
| `PUT` | `/investor/profile` | Investor | Same as `POST /investor/profile` | Same as `POST /investor/profile` |
| `POST` | `/investor/verification` | Investor | `{ proof_url }` (`/files/<id>`) | Same as `POST /investor/profile` |
| `GET` | `/investor/saved` | Approved Inv | — (`?page&limit`) | `Paged<StartupCard>` |
| `GET` | `/investor/recently-viewed` | Approved Inv | — (`?page&limit`) | `Paged<StartupCard>` |
| `GET` | `/investor/recommendations` | Approved Inv | — (`?page&limit`) | `Paged<StartupCard>` |
| `GET` | `/investor/interests` | Approved Inv | — (`?page&limit`) | `Paged<{ id, startup_id, status, message, created_at, responded_at }>` |
| `GET` | `/investor/connections` | Approved Inv | — (`?page&limit`) | `Paged<{ id, interest_id, startup_id, created_at, contact: { name, email, phone } }>` |
| `GET` | `/startups` | Approved Inv | — (filter/sort/page query) | `Paged<StartupCard>` |
| `GET` | `/startups/:id` | Approved Inv* | — | `{ ...ownProfile, category, is_saved, interest_status, contact? }` (*Premium requires active sub; `interest_status`: `"pending"\|"accepted"\|"declined"\|null`) |
| `POST` | `/startups/:id/save` | Approved Inv* | `{}` (empty) | `{ saved: true }` |
| `DELETE` | `/startups/:id/save` | Approved Inv | — | `{ saved: false }` |
| `POST` | `/startups/:id/interest` | Approved Inv* | `{ message? }` (max 500) | `201 { id, startup_id, status, message, created_at, responded_at }` |
| `DELETE` | `/startups/:id/interest` | Approved Inv | — | `{ withdrawn: true }` (withdraws `pending` interest; `404` if none) |
| `GET` | `/subscriptions/me` | Investor | — | `{ plan, end_date, days_left, is_active, renewal_cancelled }` |
| `GET` | `/subscriptions/history` | Investor | — (`?page&limit`) | `Paged<{ id, amount, currency, status, gateway_order_id, gateway_payment_id, created_at, subscription: { plan, start_date, end_date } }>` |
| `POST` | `/subscriptions/checkout` | Approved Inv | `{ plan: "monthly"\|"annual" }` | `201 { order_id, key_id, amount, currency: "INR" }` |
| `POST` | `/subscriptions/cancel` | Approved Inv | `{}` (empty) | Same as `GET /subscriptions/me` |
| `POST` | `/payments/verify` | Investor | `{ razorpay_order_id, razorpay_payment_id, razorpay_signature }` | `{ success: true }` |
| `POST` | `/payments/mock-confirm` | Investor (`PAYMENT_MOCK=true`) | `{ order_id }` (`mock_...`) | `{ success: true }` |

### Files, Notifications & Reports (10)
| Method | Path | Role | Request Body | Response Shape |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/files/upload` | Founder/Inv | `multipart/form-data`: `kind`, `file` | `201 { id, url }` |
| `POST` | `/files/presign` | Verified | `{ id }` | `{ url, expires_in: 60 }` (`400 LOCAL_STORAGE` if local) |
| `GET` | `/files/:id` | Owner/Admin/Inv* | — | Binary file stream or 302 redirect to S3 signed URL |
| `DELETE` | `/files/:id` | Owner | — | `{ success: true }` |
| `GET` | `/notifications` | Verified | — (`?page&limit&unread_only`) | `Paged<{ id, type, message, meta, is_read, created_at }>` |
| `GET` | `/notifications/unread-count` | Verified | — | `{ count }` |
| `POST` | `/notifications/read-all` | Verified | `{}` (empty) | `{ count }` |
| `POST` | `/notifications/:id/read` | Verified | `{}` (empty) | `{ is_read: true }` |
| `POST` | `/reports` | Verified | `{ target_user_id? \| target_startup_id?, reason }` | `201 { id, status: "open" }` |
| `GET` | `/reports/mine` | Verified | — (`?page&limit`) | `Paged<{ id, target_user_id, target_startup_id, reason, status, created_at }>` |

### Admin (24)
| Method | Path | Role | Request Body | Response Shape |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/admin/stats` | Admin | — | `{ founders, investors, active_subscriptions, connections }` |
| `GET` | `/admin/settings` | Admin | — | `{ premium_threshold, rubric_weights, monthly_price_inr, annual_price_inr }` |
| `PUT` | `/admin/settings` | Admin | Partial settings object | Full settings object |
| `GET` | `/admin/investors` | Admin | — (`?page&limit&status`) | `Paged<{ id, organisation_name, org_type, verification_status, proof_url, user_id, contact_person, interested_sectors, preferred_stages }>` |
| `GET` | `/admin/investors/pending` | Admin | — (`?page&limit`) | Same as `/admin/investors` (`status=pending`) |
| `GET` | `/admin/investors/:id` | Admin | — | `{ ...investorFields, user: { name, email, phone, is_verified, is_active, created_at } }` |
| `POST` | `/admin/investors/:id/approve` | Admin | `{}` (empty) | Investor summary (`verification_status: "approved"`) |
| `POST` | `/admin/investors/:id/reject` | Admin | `{ reason? }` (max 500) | Investor summary (`verification_status: "rejected"`); `reason` is sent to investor as notification/email message and logged in audit, not stored on profile |
| `GET` | `/admin/startups` | Admin | — (`?page&limit&status&category&flagged`) | `Paged<{ id, company_name, status, is_flagged, category }>` |
| `GET` | `/admin/startups/flagged` | Admin | — (`?page&limit`) | Same as `/admin/startups` (`flagged=true`) |
| `GET` | `/admin/startups/:id` | Admin | — | `{ ...ownProfile, ai_history: EvaluationDto[] }` |
| `POST` | `/admin/startups/:id/category` | Admin | `{ category: "normal"\|"premium", reason }` | `{ id, category }` |
| `POST` | `/admin/startups/:id/flag` | Admin | `{}` (empty) | `{ success: true }` |
| `POST` | `/admin/startups/:id/unflag` | Admin | `{}` (empty) | `{ success: true }` |
| `POST` | `/admin/startups/:id/re-evaluate` | Admin | `{}` (empty) | `202 { success: true }` (requires all 19 required weighted fields; `422 INCOMPLETE_PROFILE` otherwise) |
| `GET` | `/admin/users` | Admin | — (`?page&limit`) | `Paged<{ id, name, role, is_verified, is_active, created_at }>` |
| `GET` | `/admin/users/:id` | Admin | — | `{ id, name, email, phone, role, is_verified, is_active, created_at, last_login_at, founder_user_id, investor_user_id }` |
| `POST` | `/admin/users/:id/activate` | Admin | `{}` (empty) | `{ id, is_active: true }` |
| `POST` | `/admin/users/:id/deactivate` | Admin | `{}` (empty) | `{ id, is_active: false }` |
| `GET` | `/admin/subscriptions` | Admin | — (`?page&limit`) | `Paged<{ id, investor_id, plan, start_date, end_date, status, renewal_cancelled }>` |
| `GET` | `/admin/payments` | Admin | — (`?page&limit`) | `Paged<{ id, subscription_id, amount, currency, status, gateway_order_id, gateway_payment_id, created_at }>` |
| `GET` | `/admin/reports` | Admin | — (`?page&limit`) | `Paged<{ id, reporter_user_id, target_user_id, target_startup_id, reason, status, created_at }>` |
| `POST` | `/admin/reports/:id/resolve` | Admin | `{ status: "reviewed"\|"actioned"\|"dismissed" }` | `{ id, status }` |
| `GET` | `/admin/audit-logs` | Admin | — (`?page&limit`) | `Paged<{ id, actor_user_id, action, entity, entity_id, metadata, created_at }>` |

---

## 5. Data Models & Enums
- **Enums**:
  - `Role`: `founder | investor | admin`
  - `Category`: `normal | premium`
  - `Stage`: `idea | mvp | revenue`
  - `ProfileStatus`: `draft | under_review | live | needs_improvement`
  - `Verification`: `pending | approved | rejected`
  - `OrgType`: `vc | angel | corporate | government | other`
  - `InterestStatus`: `pending | accepted | declined`
  - `Plan`: `monthly | annual` (API `/plans` and `/subscriptions/me` also return `"free"` when no active/past sub)
  - `SubscriptionStatus`: `pending | active | expired | cancelled`
  - `PaymentStatus`: `pending | paid | failed`
  - `FileKind`: `logo | deck | financials | verification | video`
  - `ReportStatus`: `open | reviewed | actioned | dismissed`
  - `JobStatus`: `queued | running | done | failed`
- **Key Models**:
  - `User`: `id, name, email, role, phone?, is_verified, is_active, last_login_at?, failures, locked_until?`
  - `Founder` (`founder_profiles`): `id, user_id, company_name, tagline, logo_url, sector, stage, location, founded_on, website, problem, solution, target_market, business_model, revenue, users_count, team_size, ask_amount, equity_offered, use_of_funds, roadmap_1y, roadmap_3y, growth_plan, competitors, deck_url, financials_url, video_url, status, views_count, completion_pct, submitted_at, current_ai_evaluation_id, category_override, is_flagged`
  - `Round` (`funding_history`): `round_name, amount, investors, raised_on?`
  - `Holding` (`shareholding`): `holder_name, percentage`
  - `Evaluation` (`ai_evaluations`): `total_score, category, criteria_scores, criteria_reasons, summary, strengths[], risks[], improvement_tips[], missing_fields[], data_completeness, model_name, rubric_version, created_at`
  - `Investor` (`investor_profiles`): `id, user_id, organisation_name, org_type, contact_person, interested_sectors[], preferred_stages[], verification_status, proof_url`
  - `Subscription` & `Payment`: `plan, start_date, end_date, status, renewal_cancelled`, `amount, currency, gateway_order_id, gateway_payment_id, status`
  - `Interest` & `Connection`: `investor_id, startup_id, status, message, responded_at`; `Connection` links `interest_id, investor_id, startup_id`

---

## 6. Business Rules Enforced in Code
- **Premium lock / blur**:
  - Effective category = `category_override ?? current_ai_evaluation.category ?? "normal"`.
  - Non-subscribers (`!subscribed(investor.id)`) viewing discovery lists receive locked Premium cards: `{ sector, stage, category: "premium", id, locked: true, ask_range: "under_10_lakh"|"10_lakh_to_1_crore"|"1_crore_and_above", tagline: "Startup seeking investment" }` (company name, logo, location, exact ask, AI scores hidden).
  - PublicScorecard contains only `company_name`, `total_score`, and seven numeric `criteria_scores`. Public spotlight consent defaults off and does not transfer to a new evaluation. The landing page shows the rubric when there is no eligible company.
  - `/startups/preview` returns up to 6 locked teaser cards without `id`.
  - Restricted filters (`location`, `q`, `ask_min`, `ask_max`) automatically exclude `premium` startups for non-subscribers.
  - Direct access (`GET /startups/:id`, `POST /startups/:id/save`, `POST /startups/:id/interest`, `GET /files/:id`) returns `403 PREMIUM_LOCKED` for non-subscribers on Premium startups.
- **Contact reveal**:
  - `message` in `POST /startups/:id/interest` preserves whitespace and redacts email addresses and phone numbers with `[contact hidden]` (omitted if the markers would exceed 500 characters). The founder inbox returns the stored message, and the interest notification includes it after its summary.
  - Only when founder calls `POST /founder/interests/:id/accept` is a `Connection` created; thereafter `GET /founder/connections`, `GET /investor/connections`, and `GET /startups/:id` (`contact` field) reveal `{ name, email, phone }`.
- **AI evaluation flow & statuses**:
  - Editing founder profile (`POST/PUT /founder/profile`) resets `status` to `draft`, clears `current_ai_evaluation_id` and `category_override` (blocked with `409 REVIEW_IN_PROGRESS` while `under_review`).
  - `POST /founder/profile/submit` requires all 19 required weighted fields (`video_url` is optional; 96% completion without video, 100% with video), sets `status = "under_review"`, and enqueues an `ai_jobs` row. `POST /admin/startups/:id/re-evaluate` enforces the same required-fields check (`422 INCOMPLETE_PROFILE`).
  - Background worker polls every 3s, runs evaluator (`AI_CONSISTENCY_RUNS`), recomputes weighted `total_score` (weights: `traction 20, team 15, market 15, funding_history 15, future_planning 15, product 10, ask_realism 10`) and `category` (`total_score >= premium_threshold` → `premium`, else `normal`).
  - If `missing_fields.length > 0` or `data_completeness < 0.6`, status becomes `needs_improvement`; otherwise `live`. If score spread across consistency runs exceeds `AI_CONSISTENCY_MAX_SPREAD`, `is_flagged = true`.
  - If an `ai_jobs` row permanently fails (`attempts >= 3`), the job stays `failed` with `last_error` preserved, admins and the founder receive an `evaluation_failed` notification, and the profile reverts from `under_review` to `draft` so the founder can edit and resubmit.
- **Profile completion %**:
  - 20 weighted fields totaling 100: `company_name: 5, sector: 4, stage: 4, location: 4, problem: 7, solution: 7, target_market: 5, business_model: 5, revenue: 5, users_count: 4, team_size: 4, ask_amount: 6, equity_offered: 4, use_of_funds: 5, roadmap_1y: 6, roadmap_3y: 6, growth_plan: 6, competitors: 4, shareholding: 5, video_url: 4` (`video_url` is optional for submit and adds a +4% bonus).
  - `0` for `revenue` or `users_count` counts as present; `shareholding` must have >=1 row and sum to `100` (±0.01).
- **Subscriptions & payments**:
  - `POST /subscriptions/checkout` creates `pending` subscription + payment order (mock `mock_<uuid>` or Razorpay order).
  - Settled via `POST /payments/mock-confirm` (when `PAYMENT_MOCK=true`), `POST /payments/verify` (HMAC signature + Razorpay capture check), or `POST /payments/webhook`.
  - Renewing while active cancels prior active sub and extends from prior `end_date` (+1 month or +12 months).
  - Hourly cron (`expireSubscriptions`) sends 3-day expiry reminders (`subscription_expiring`) and marks past-due subs `expired`.

---

## 7. File Uploads
- **Endpoint**: `POST /files/upload` (`multipart/form-data`, rate-limited 8/min).
- **Form fields**: `kind` (string enum) and `file` (single file).
- **Role & MIME / Size limits** (validated via magic bytes `file-type`, plus UTF-8 comma-delimited check for CSV):
  - `logo` (founder only): `image/png`, `image/jpeg`, `image/webp` — max **3 MB**.
  - `deck` (founder only): `application/pdf` — max `MAX_UPLOAD_MB_DOC` (**15 MB**).
  - `financials` (founder only): `application/pdf`, `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`, `text/csv` — max `MAX_UPLOAD_MB_DOC` (**15 MB**).
  - `video` (founder only): `video/mp4`, `video/webm` — max `MAX_UPLOAD_MB_VIDEO` (**200 MB**). External `https://` URL also accepted in `profile.video_url`.
  - `verification` (investor only): `application/pdf`, `image/jpeg`, `image/png` — max `MAX_UPLOAD_MB_DOC` (**15 MB**). Private to owner & admin.
- **Usage**: Returns `{ id, url: "/files/<id>" }`; pass `url` into founder/investor profile fields.

---

## 8. Pagination, Filtering, Sorting & Realtime
- **Pagination**: `?page=1&limit=20` (max `limit=100`). Returns `{ data: [...], meta: { page, limit, total, totalPages } }`.
- **Filtering (`GET /startups`)**: `sector` (repeatable), `stage` (repeatable: `idea|mvp|revenue`), `location` (case-insensitive substring), `ask_min`, `ask_max` (paise), `category` (`normal|premium`), `q` (Postgres `websearch_to_tsquery` on name/tagline/problem/solution).
- **Sorting (`GET /startups`)**: `sort=newest|ask_asc|ask_desc|score_desc` (default `newest`).
- **Admin filters**: `/admin/investors?status=pending|approved|rejected`; `/admin/startups?status=...&category=...&flagged=true|false`.
- **Notifications filter**: `/notifications?unread_only=true|false`.
- **Realtime**: **None** (no WebSockets or SSE). Poll `GET /notifications/unread-count` and `GET /founder/dashboard` / `GET /founder/profile` during `under_review`.

---

## 9. GAPS (Missing Endpoints, Inconsistencies, Unimplemented Docs/Env)
1. **No AI job status endpoint**: `POST /founder/profile/submit` returns `202 { status: "under_review" }`, requiring polling of `/founder/profile` or `/founder/dashboard`.
2. **Unused `GOOGLE_CLIENT_ID` env var**: Present in `.env.example` and `env.ts`, but no Google OAuth route is implemented.
3. **Inconsistent response shapes**:
   - `GET /plans` and `GET /startups/preview` return `{ data }` without `meta` (unlike all other lists).
   - `GET /founder/dashboard` returns flat fields whereas `GET /investor/dashboard` returns nested `counts`, `subscription`, `interests_by_status`.
   - Mutation responses vary: `{ success: true }`, `{ saved: boolean }`, `{ withdrawn: true }`, `{ is_read: true }`, `{ count }` (Prisma batch), or updated entity objects.

---

## 10. Existing Frontend Folder
- **None**. Only `backend/` and `database/` exist in the repository.

---

## 11. Supported Screens by Role (Suggested Build Order)
1. **Public / Auth**:
   - Landing page (uses `GET /plans`, `GET /startups/preview`)
   - Sign up & Email OTP verification (`/auth/signup`, `/auth/verify`, `/auth/resend-otp`)
   - Login & Forgot/Reset password (`/auth/login`, `/auth/forgot-password`, `/auth/reset-password`)
2. **Shared (Authenticated)**:
   - Notifications center & header unread badge (`/notifications`, `/notifications/unread-count`, `/read-all`, `/:id/read`)
   - Report submission modal (`/reports`)
3. **Founder**:
   - Founder Dashboard (`/founder/dashboard`)
   - Startup Profile Builder + File Uploads + Completion meter + Submit (`/founder/profile`, `/files/upload`, `/founder/profile/submit`)
   - AI Evaluation Results & History (`/founder/ai-evaluation/history`)
   - Incoming Interests & Accept/Decline + Connections Contact List (`/founder/interests`, `/:id/accept`, `/:id/decline`, `/founder/connections`)
4. **Investor**:
   - Investor Onboarding & Verification Proof Upload (`/investor/profile`, `/investor/verification`, `/files/upload`)
   - Investor Dashboard (`/investor/dashboard`)
   - Startup Discovery Directory (filters, search, sort, locked Premium cards) (`/startups`)
   - Startup Detail, Save, Express Interest, Attachments (`/startups/:id`, `/:id/save`, `/:id/interest`, `/files/:id`)
   - Saved, Recently Viewed & Recommendations (`/investor/saved`, `/investor/recently-viewed`, `/investor/recommendations`)
   - Sent Interests & Connections Contact List (`/investor/interests`, `/investor/connections`)
   - Subscription & Checkout (`/plans`, `/subscriptions/me`, `/subscriptions/checkout`, `/payments/verify` or `/payments/mock-confirm`, `/subscriptions/cancel`)
5. **Admin**:
   - Admin Overview (`/admin/stats`)
   - Investor Verification Queue (`/admin/investors/pending`, `/admin/investors`, `/:id/approve`, `/:id/reject`, `/files/:id`)
   - Startup Moderation, AI History, Category Override & Re-evaluate (`/admin/startups`, `/flagged`, `/:id`, `/:id/category`, `/:id/flag`, `/:id/unflag`, `/:id/re-evaluate`)
   - User Management (`/admin/users`, `/:id/activate`, `/:id/deactivate`)
   - Subscriptions & Payments Ledger (`/admin/subscriptions`, `/admin/payments`)
   - Reports Queue & Resolution (`/admin/reports`, `/:id/resolve`)
   - Platform Settings & Audit Logs (`/admin/settings`, `/admin/audit-logs`)

Company identity fields (`company_name`, `logo_url`) accompany visible startup cards, interests, connections, linked interest notifications, founder dashboards and admin startup rows. Locked cards omit both fields. Uploaded logos use the authenticated file route. Fictional seed marks use same-origin `/logos/*.svg`.
