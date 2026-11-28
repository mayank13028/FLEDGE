# EGM-Lite Execution Checklist — Fledge Bug Audit Fixes

**Review Baseline:** `75e77009445ae8905395849a061a6ac46e91c38a` (clean working tree; only untracked `egm_lite_checklist.md`)
**Diff Review Status:** Verified [✅ LGTM]

## Batch 1: Request Envelope & Admin/Pagination Routes (High)

- [x] Update `withQuery` in [validate.ts](file:///C:/Users/Mayank/OneDrive/Desktop/fledge/backend/src/middleware/validate.ts#L3-L23) to allow `/subscriptions/history` and `/reports/mine` query parameters (`?page&limit`), matching [payments/routes.ts](file:///C:/Users/Mayank/OneDrive/Desktop/fledge/backend/src/modules/payments/routes.ts#L145-L148), [admin/routes.ts](file:///C:/Users/Mayank/OneDrive/Desktop/fledge/backend/src/modules/admin/routes.ts#L362-L365), and [FRONTEND_CONTRACT.md](file:///C:/Users/Mayank/OneDrive/Desktop/fledge/FRONTEND_CONTRACT.md#L118).
- [x] Update `withoutBody` in [validate.ts](file:///C:/Users/Mayank/OneDrive/Desktop/fledge/backend/src/middleware/validate.ts#L24-L25) so `POST /admin/investors/:id/reject` is no longer forced to have an empty body, enabling the `{ reason? }` payload handled in [admin/routes.ts](file:///C:/Users/Mayank/OneDrive/Desktop/fledge/backend/src/modules/admin/routes.ts#L81-L88) (`approve` remains empty-body only; handle missing/empty body safely with `req.body ?? {}`).
- [x] Add regression tests in [validation.test.ts](file:///C:/Users/Mayank/OneDrive/Desktop/fledge/backend/tests/validation.test.ts) (and/or [payment.test.ts](file:///C:/Users/Mayank/OneDrive/Desktop/fledge/backend/tests/payment.test.ts)) covering `GET /subscriptions/history?page=2&limit=5`, `GET /reports/mine?page=2&limit=5`, and `POST /admin/investors/:id/reject` with `{ reason }` and `{}`.

## Batch 2: AI Cross-Service Sanitization, Client Recovery & `PRIVATE` Filtering (High)

- [x] Align `scrub()` in [mockEvaluator.ts](file:///C:/Users/Mayank/OneDrive/Desktop/fledge/backend/src/modules/ai/mockEvaluator.ts#L4-L8) with `ai-module`'s [validate_tree](file:///C:/Users/Mayank/OneDrive/Desktop/fledge/ai-module/app/models.py#L14-L30): normalize control characters first, redact `(?:https?|ftp)://` URLs and `(?:password|api[_ -]?key|passwd)\s*[:=]` patterns case-insensitively (`/gi`, matching `re.IGNORECASE`), and redact whitespace-separated 10–15 digit phone sequences (`[\s()-]*`) so valid founder prose does not trigger `422` from `ai-module`.
- [x] Update `evaluate()` in [client.ts](file:///C:/Users/Mayank/OneDrive/Desktop/fledge/backend/src/modules/ai/client.ts#L5-L37) so non-retryable `4xx` responses (`400`–`499` excluding retryable `408` and `429`) fail fast without exhausting retries or tripping the global circuit breaker, while `429` (and `408`/`5xx`/network errors) still retry and count toward `failures`; when `openUntil > 0 && Date.now() >= openUntil`, reset both `failures = 0` and `openUntil = 0` once so recovery does not repeatedly clear `failures` or immediately re-open on a single glitch.
- [x] Fix `PRIVATE` false-positives on 10+ digit INR paise integers in LLM responses in [models.py](file:///C:/Users/Mayank/OneDrive/Desktop/fledge/ai-module/app/models.py#L14-L30) and [remote.py](file:///C:/Users/Mayank/OneDrive/Desktop/fledge/ai-module/app/providers/remote.py#L71-L81): keep `PRIVATE` strict on untrusted incoming inputs ([web.py](file:///C:/Users/Mayank/OneDrive/Desktop/fledge/ai-module/app/web.py#L65-L75), `Input.private`), and in LLM output validation allow 10–15 digit integers only when tied to explicit `paise` monetary context (e.g., `\b\d{10,15}\s*paise\b` or exact integer amounts echoed from the input `Profile`), while continuing to block emails, URLs, credential patterns, and bare uncontextualized 10–15 digit phone sequences.
- [x] Add regression tests in [ai.test.ts](file:///C:/Users/Mayank/OneDrive/Desktop/fledge/backend/tests/ai.test.ts) (testing `payload()` scrubbing of mixed/uppercase URLs, credential strings, and newline-split phone numbers, plus `client.ts` `400`/`422` fast-fail, `429` retry/breaker behavior, and `openUntil = 0` cooldown reset with `vi.resetModules()`, fake timers, and restored `env`/`fetch` stubs so [setup.ts](file:///C:/Users/Mayank/OneDrive/Desktop/fledge/backend/tests/setup.ts#L10) and existing `processJob()` tests remain isolated) and in [test_providers.py](file:///C:/Users/Mayank/OneDrive/Desktop/fledge/ai-module/tests/test_providers.py) / [test_injection.py](file:///C:/Users/Mayank/OneDrive/Desktop/fledge/ai-module/tests/test_injection.py) (testing LLM output with `1000000000 paise` succeeds while bare `9876543210`, phone, email, and URL leaks still fail).

## Batch 3: Input Bounds, Pending Subscriptions & Local File Deletion (Medium)

- [x] Bound `/files/:id` numeric IDs in [profile.ts](file:///C:/Users/Mayank/OneDrive/Desktop/fledge/backend/src/modules/founder/profile.ts#L5) (and verify [founder/routes.ts](file:///C:/Users/Mayank/OneDrive/Desktop/fledge/backend/src/modules/founder/routes.ts#L91-L99)) to 32-bit positive integers (`<= 2147483647`), preventing PostgreSQL `INT4` overflow `500` errors and returning `422`.
- [x] Update `subStatus()` in [payments/routes.ts](file:///C:/Users/Mayank/OneDrive/Desktop/fledge/backend/src/modules/payments/routes.ts#L109-L135) to ignore `status: "pending"` rows in its fallback query (`status: { not: "pending" }`) so abandoned checkouts do not report an unpaid plan on `GET /subscriptions/me`.
- [x] Update `local.delete()` in [storage.ts](file:///C:/Users/Mayank/OneDrive/Desktop/fledge/backend/src/modules/files/storage.ts#L26-L28) to ignore `ENOENT` so `DELETE /files/:id` in [files/routes.ts](file:///C:/Users/Mayank/OneDrive/Desktop/fledge/backend/src/modules/files/routes.ts#L154-L164) does not return `500` when a local file is already missing on disk.
- [x] Add regression tests in [profile.test.ts](file:///C:/Users/Mayank/OneDrive/Desktop/fledge/backend/tests/profile.test.ts), [payment.test.ts](file:///C:/Users/Mayank/OneDrive/Desktop/fledge/backend/tests/payment.test.ts), and [files.test.ts](file:///C:/Users/Mayank/OneDrive/Desktop/fledge/backend/tests/files.test.ts) covering `/files/99999999999`, unpaid `pending` checkout `GET /subscriptions/me`, and missing-file `DELETE /files/:id`.

## Post-Review Fix (Diff Review Finding `[1] [P2]`)

- [x] Update `scrub()` in [mockEvaluator.ts](file:///C:/Users/Mayank/OneDrive/Desktop/fledge/backend/src/modules/ai/mockEvaluator.ts#L4-L10) to use `/(?:\+?\d[\s()-]*){10,}/g` so `>= 25`-digit runs are redacted completely without leaving a `>= 10`-digit prefix that triggers `422` in `ai-module`'s [models.py](file:///C:/Users/Mayank/OneDrive/Desktop/fledge/ai-module/app/models.py#L15-L18).
- [x] Add `>= 25`-digit contiguous and space-separated redaction regression cases to the `payload()` scrubbing test in [ai.test.ts](file:///C:/Users/Mayank/OneDrive/Desktop/fledge/backend/tests/ai.test.ts#L49-L116).

## Post-Review Fix 2 (Diff Review Round 2 Finding `[1] [P2]`)

- [x] Update `PRIVATE` and `_has_private_data()` in [models.py](file:///C:/Users/Mayank/OneDrive/Desktop/fledge/ai-module/app/models.py#L15-L44) to use `{10,}` instead of `{10,15}(?!\d)` (supporting 16-digit `Count` values) and replace standalone valid monetary `DIGIT_RUN` tokens (when not preceded by `PHONE_PREFIX` and either in `allowed_amounts` or followed by `PAISE_SUFFIX`) with `"amt"` before checking `PRIVATE`.
- [x] Add regression cases in [test_providers.py](file:///C:/Users/Mayank/OneDrive/Desktop/fledge/ai-module/tests/test_providers.py#L94-L129) covering parenthesized echoed amounts, 16-digit `Count` amounts, and rejecting `"9876543210) paise"` / `"98765-43210"`.

## Post-Review Fix 3 (Diff Review Round 3 Finding `[1] [P2]`)

- [x] Update the email regex in `scrub()` in [mockEvaluator.ts](file:///C:/Users/Mayank/OneDrive/Desktop/fledge/backend/src/modules/ai/mockEvaluator.ts#L7) from `/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g` to `/[\p{L}\p{N}_.+-]+@[\p{L}\p{N}_.-]+\.[A-Za-z]{2,}/gu` so non-ASCII emails (e.g. `café@example.com`, `founder@büro.de`) are redacted instead of triggering `422` in `ai-module`.
- [x] Add non-ASCII email redaction regression cases (`café@example.com`, `founder@büro.de`) to the `payload()` scrubbing test in [ai.test.ts](file:///C:/Users/Mayank/OneDrive/Desktop/fledge/backend/tests/ai.test.ts#L49-L116).

## Verification Commands

- [x] Run backend checks (`cd backend && npm run ci` — `eslint`, `tsc --noEmit`, `vitest run`) if dependencies and a `_test` PostgreSQL DB are available; otherwise report the exact missing environment prerequisites without fabricating results. *(Attempted: blocked by missing `backend/node_modules`, `eslint` binary, `backend/.env`, and `_test` PostgreSQL DB.)*
- [x] Run AI module checks (`python check.py` — `ruff`, `mypy`, `pytest` — and `python -m evals.run_eval --provider mock`) if `.venv` / Python test tools are available; otherwise report exact gaps. *(Attempted: `ast.parse` passed on all 4 edited Python files; `check.py` and `evals.run_eval` blocked by missing `ai-module/.venv` and `ruff`/`mypy`/`pytest`/`httpx` packages.)*

---

## Deferred Empirical Tests & Unverified Blind-Spot Risks

- **`[⚠️ UNVERIFIED]` Local runtime test/lint dependencies:** `backend/node_modules`, `ai-module/.venv`, `.env`, and a `_test` PostgreSQL database are not present in this checkout; existing and new tests cannot run unless dependencies and DB are provisioned (or dependencies are installed/configured).
- **`[⚠️ UNVERIFIED]` OpenAI `strict: True` JSON Schema compatibility:** [openai.py](file:///C:/Users/Mayank/OneDrive/Desktop/fledge/ai-module/app/providers/openai.py#L24-L31) passes `Assessment.model_json_schema()` with `strict: True` without stripping Pydantic validation keywords (`minimum`, `maximum`, `minLength`, `maxLength`, `maxItems`). Live OpenAI API compatibility is unverified here.
- **`[⚠️ UNVERIFIED]` Zod v4 `.extend()` strictness on `/auth/reset-password`:** [auth/routes.ts](file:///C:/Users/Mayank/OneDrive/Desktop/fledge/backend/src/modules/auth/routes.ts#L152-L154) calls `otpBody.extend({ password })`; preserving `.strict()` behavior in Zod `^4.6.7` requires runtime verification.

## Pre-Review Exclusions (Deferred Pending Design Confirmation)

- **Terminal AI job failure status transition in [worker.ts](file:///C:/Users/Mayank/OneDrive/Desktop/fledge/backend/src/jobs/worker.ts#L105-L132):** Reverting `founder_profiles.status` from `"under_review"` to `"draft"` or `"needs_improvement"` on terminal job failure alters the documented state machine and admin workflow, so it is excluded unless explicitly requested.
- **Admin `re-evaluate` on `draft` profiles in [admin/routes.ts](file:///C:/Users/Mayank/OneDrive/Desktop/fledge/backend/src/modules/admin/routes.ts#L250-L262):** Restricting `POST /admin/startups/:id/re-evaluate` from publishing incomplete `draft` startups changes admin policy and is excluded unless explicitly requested.

---

### 🔍 Assumption Lifecycle Legend:
- `[⚠️ UNVERIFIED]`: Siloed external contract. Requires indisputable evidence to verify.
- `[⏳ ACK]`: Acknowledged assumption. Factual evidence unavailable; risk accepted and opaque-box empirical test strictly scheduled.
