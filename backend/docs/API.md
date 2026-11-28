# Fledge API

All monetary values are integer paise. Dates use ISO 8601. Protected endpoints accept `Authorization: Bearer <access_token>`. Cookie mode uses HTTP-only cookies. Founders and investors can read their own account at `GET /auth/me`. Investor discovery requires approved organisation verification. Admin endpoints require the admin role.

List query parameters default to `page=1&limit=20` with a maximum limit of 100. List responses use `data` and `meta`. Errors use `{"error":{"code":"…","message":"…","details":[]}}`. Common responses include 401 for an invalid session, 403 for role, verification or Premium restrictions, 404 for an unavailable resource, 409 for a conflicting state, 422 for validation and 429 for rate limiting.

Discovery accepts repeated sector and stage values, a case-insensitive location, minimum and maximum ask in paise, category, and full-text search across company name, tagline, problem and solution. Sort values are newest, ask_asc, ask_desc and score_desc. Restricted free-text, location and exact-ask searches omit locked cards to protect undisclosed details.

Founder saves accept company_name, tagline, logo_url, sector, stage (idea, mvp, revenue), location, founded_on (YYYY-MM-DD), website, problem, solution, target_market, business_model, revenue, users_count, team_size, ask_amount, equity_offered, use_of_funds, roadmap_1y, roadmap_3y, growth_plan, competitors, deck_url, financials_url, video_url, funding_history and shareholding. Omitted arrays retain their values. Providing an array replaces it. Use authenticated /files/{id} references for uploaded attachments. Website and external video links require HTTPS.

The examples below illustrate representative fields. Use your own IDs and account tokens. The Razorpay webhook requires an HMAC over the exact request bytes. Uploads use multipart form data with fields `kind` and `file`. Supported kinds are logo, deck, financials, verification and video.

## GET `/`

Service information. Public endpoint.

Request example

```http
GET / HTTP/1.1
```

Response example (200)

```json
{
  "name": "Fledge API",
  "version": "0.1.0",
  "docs": "/docs/openapi.yaml"
}
```

## GET `/health`

Check ok. Public endpoint.

Request example

```http
GET /health HTTP/1.1
```

Response example (200)

```json
{
  "status": "ok"
}
```

## GET `/health/ready`

Check ready. Public endpoint.

Request example

```http
GET /health/ready HTTP/1.1
```

Response example (200)

```json
{
  "status": "ready"
}
```

## POST `/auth/signup`

Register a founder or investor. Public endpoint.

Request example

```json
{
  "email": "founder@example.org",
  "password": "Example12345",
  "role": "founder",
  "name": "Demo Founder"
}
```

Response example (201)

```json
{
  "user": {
    "id": 1,
    "name": "Demo Founder",
    "role": "founder",
    "email": "founder@example.org",
    "phone": null,
    "is_verified": false
  }
}
```

## GET `/auth/config`

Public, uncached configuration. Returns `{"demo_otp_enabled":false,"demo_otp_code":null}` by default. With hackathon demo mode enabled, the second field contains the configured six-digit string. Demo verification requires a current unused OTP and applies only to eligible unverified accounts. Signup and resend skip verification email delivery. Password resets still use emailed codes.

## POST `/auth/verify`

Verify email using the most recent code. Public endpoint.

Request example

```json
{
  "email": "founder@example.org",
  "otp": "123456"
}
```

Response example (200)

```json
{
  "success": true
}
```

## POST `/auth/resend-otp`

Request a new email verification code. Public endpoint.

Request example

```json
{
  "email": "founder@example.org"
}
```

Response example (200)

```json
{
  "message": "If eligible, a code will be sent"
}
```

## POST `/auth/login`

Sign in. Public endpoint.

Request example

```json
{
  "email": "founder@example.org",
  "password": "Example12345"
}
```

Response example (200)

```json
{
  "access_token": "<access token>",
  "refresh_token": "<refresh token>"
}
```

## POST `/auth/refresh`

Rotate the refresh token. Public endpoint.

Request example

```json
{
  "refresh_token": "<refresh token>"
}
```

Response example (200)

```json
{
  "access_token": "<access token>",
  "refresh_token": "<refresh token>"
}
```

## POST `/auth/logout`

Revoke the refresh token. Public endpoint.

Request example

```json
{
  "refresh_token": "<refresh token>"
}
```

Response example (200)

```json
{
  "success": true
}
```

## POST `/auth/forgot-password`

Request a password reset code. Public endpoint.

Request example

```json
{
  "email": "founder@example.org"
}
```

Response example (200)

```json
{
  "message": "If eligible, a code will be sent"
}
```

## POST `/auth/reset-password`

Apply a password reset code. Public endpoint.

Request example

```json
{
  "email": "founder@example.org",
  "otp": "123456",
  "password": "Replacement123"
}
```

Response example (200)

```json
{
  "success": true
}
```

## GET `/auth/me`

Read the signed-in user. Requires a verified session.

Request example

```http
GET /auth/me HTTP/1.1
```

Response example (200)

```json
{
  "id": 1,
  "name": "Demo Founder",
  "role": "founder",
  "email": "founder@example.org",
  "phone": null,
  "is_verified": true
}
```

## POST `/files/upload`

Upload one private attachment. Requires a verified session.

Request example

```json
{
  "kind": "deck",
  "file": "<binary>"
}
```

Response example (201)

```json
{
  "id": 1,
  "url": "/files/1"
}
```

## POST `/files/presign`

Sign an authorised S3 download. Requires a verified session.

Request example

```json
{
  "id": 1
}
```

Response example (200)

```json
{
  "url": "https://storage.example.org/signed",
  "expires_in": 60
}
```

## GET `/files/{id}`

Fetch an authorised file or signed redirect. Requires a verified session.

Request example

```http
GET /files/1 HTTP/1.1
```

Response example (200)

```text
File bytes or a 302 redirect to a signed download.
```

## DELETE `/files/{id}`

Delete an owned file. Requires a verified session.

Request example

```http
DELETE /files/1 HTTP/1.1
```

Response example (200)

```json
{
  "success": true
}
```

## GET `/founder/profile`

Read own profile. Requires a verified session.

Request example

```http
GET /founder/profile HTTP/1.1
```

Response example (200)

```json
{
  "company_name": "Solar Orchard",
  "stage": "mvp",
  "sector": "agritech",
  "ask_amount": 50000000,
  "funding_history": [
    {
      "round_name": "Seed",
      "amount": 10000000,
      "investors": "Demo Fund"
    }
  ],
  "shareholding": [
    {
      "holder_name": "Founders",
      "percentage": 100
    }
  ],
  "id": 1,
  "status": "draft",
  "completion_pct": 24,
  "ai_evaluation": null
}
```

## PUT `/founder/profile`

Save founder profile and replace supplied child arrays. Requires a verified session.

Request example

```json
{
  "company_name": "Solar Orchard",
  "stage": "mvp",
  "sector": "agritech",
  "ask_amount": 50000000,
  "funding_history": [
    {
      "round_name": "Seed",
      "amount": 10000000,
      "investors": "Demo Fund"
    }
  ],
  "shareholding": [
    {
      "holder_name": "Founders",
      "percentage": 100
    }
  ]
}
```

Response example (200)

```json
{
  "company_name": "Solar Orchard",
  "stage": "mvp",
  "sector": "agritech",
  "ask_amount": 50000000,
  "funding_history": [
    {
      "round_name": "Seed",
      "amount": 10000000,
      "investors": "Demo Fund"
    }
  ],
  "shareholding": [
    {
      "holder_name": "Founders",
      "percentage": 100
    }
  ],
  "id": 1,
  "status": "draft",
  "completion_pct": 24,
  "ai_evaluation": null
}
```

## POST `/founder/profile`

Save founder profile and replace supplied child arrays. Requires a verified session.

Request example

```json
{
  "company_name": "Solar Orchard",
  "stage": "mvp",
  "sector": "agritech",
  "ask_amount": 50000000,
  "funding_history": [
    {
      "round_name": "Seed",
      "amount": 10000000,
      "investors": "Demo Fund"
    }
  ],
  "shareholding": [
    {
      "holder_name": "Founders",
      "percentage": 100
    }
  ]
}
```

Response example (200)

```json
{
  "company_name": "Solar Orchard",
  "stage": "mvp",
  "sector": "agritech",
  "ask_amount": 50000000,
  "funding_history": [
    {
      "round_name": "Seed",
      "amount": 10000000,
      "investors": "Demo Fund"
    }
  ],
  "shareholding": [
    {
      "holder_name": "Founders",
      "percentage": 100
    }
  ],
  "id": 1,
  "status": "draft",
  "completion_pct": 24,
  "ai_evaluation": null
}
```

## POST `/founder/profile/submit`

Queue startup evaluation. Requires a verified session.

Request example

```http
POST /founder/profile/submit HTTP/1.1
```

Response example (202)

```json
{
  "status": "under_review"
}
```

## GET `/founder/dashboard`

Founder activity and evaluation. Requires a verified session.

Request example

```http
GET /founder/dashboard HTTP/1.1
```

Response example (200)

```json
{
  "completion_pct": 100,
  "status": "live",
  "ai_evaluation": {
    "category": "premium",
    "total_score": 80,
    "criteria_scores": {
      "traction": 8,
      "team": 8,
      "market": 8,
      "funding_history": 8,
      "future_planning": 8,
      "product": 8,
      "ask_realism": 8
    },
    "summary": "Established traction and a detailed plan.",
    "strengths": [
      "Traction"
    ],
    "risks": [
      "Regional concentration"
    ],
    "missing_fields": [],
    "improvement_tips": []
  },
  "views_count": 3,
  "unique_investors_viewed": 2,
  "interests_pending": 1,
  "interests_accepted": 0,
  "interests_declined": 0,
  "recent_notifications": [
    {
      "id": 1,
      "type": "interest_received",
      "message": "A verified investor expressed interest in your startup.",
      "is_read": false
    }
  ]
}
```

## GET `/founder/ai-evaluation/history`

List evaluation history. Requires a verified session. Query parameters include `page`, `limit`.

Request example

```http
GET /founder/ai-evaluation/history HTTP/1.1
```

Response example (200)

```json
{
  "data": [
    {
      "category": "premium",
      "total_score": 80,
      "criteria_scores": {
        "traction": 8,
        "team": 8,
        "market": 8,
        "funding_history": 8,
        "future_planning": 8,
        "product": 8,
        "ask_realism": 8
      },
      "summary": "Established traction and a detailed plan.",
      "strengths": [
        "Traction"
      ],
      "risks": [
        "Regional concentration"
      ],
      "missing_fields": [],
      "improvement_tips": []
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 1,
    "totalPages": 1
  }
}
```

## GET `/founder/interests`

List incoming interests. Requires a verified session. Query parameters include `page`, `limit`.

Request example

```http
GET /founder/interests HTTP/1.1
```

Response example (200)

```json
{
  "data": [
    {
      "id": 1,
      "startup_id": 1,
      "status": "pending",
      "message": "Interested in a meeting",
      "created_at": "2026-11-27T00:00:00Z",
      "responded_at": null
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 1,
    "totalPages": 1
  }
}
```

## GET `/founder/connections`

Read mutual contact details after acceptance. Requires a verified session. Query parameters include `page`, `limit`.

Request example

```http
GET /founder/connections HTTP/1.1
```

Response example (200)

```json
{
  "data": [
    {
      "id": 1,
      "interest_id": 1,
      "startup_id": 1,
      "contact": {
        "name": "Demo Founder",
        "email": "founder@example.org",
        "phone": null
      }
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 1,
    "totalPages": 1
  }
}
```

## GET `/investor/interests`

List sent interests. Requires a verified session. Query parameters include `page`, `limit`.

Request example

```http
GET /investor/interests HTTP/1.1
```

Response example (200)

```json
{
  "data": [
    {
      "id": 1,
      "startup_id": 1,
      "status": "pending",
      "message": "Interested in a meeting",
      "created_at": "2026-11-27T00:00:00Z",
      "responded_at": null
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 1,
    "totalPages": 1
  }
}
```

## GET `/investor/connections`

Read mutual contact details after acceptance. Requires a verified session. Query parameters include `page`, `limit`.

Request example

```http
GET /investor/connections HTTP/1.1
```

Response example (200)

```json
{
  "data": [
    {
      "id": 1,
      "interest_id": 1,
      "startup_id": 1,
      "contact": {
        "name": "Demo Founder",
        "email": "founder@example.org",
        "phone": null
      }
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 1,
    "totalPages": 1
  }
}
```

## POST `/founder/interests/{id}/accept`

accept an interest. Requires a verified session.

Request example

```http
POST /founder/interests/1/accept HTTP/1.1
```

Response example (200)

```json
{
  "id": 1,
  "status": "accepted"
}
```

## POST `/founder/interests/{id}/decline`

decline an interest. Requires a verified session.

Request example

```http
POST /founder/interests/1/decline HTTP/1.1
```

Response example (200)

```json
{
  "id": 1,
  "status": "declined"
}
```

## POST `/investor/profile`

Save investor profile. Requires a verified session.

Request example

```json
{
  "organisation_name": "Demo Ventures",
  "org_type": "vc",
  "interested_sectors": [
    "agritech"
  ],
  "preferred_stages": [
    "mvp"
  ]
}
```

Response example (200)

```json
{
  "organisation_name": "Demo Ventures",
  "org_type": "vc",
  "interested_sectors": [
    "agritech"
  ],
  "preferred_stages": [
    "mvp"
  ],
  "id": 1,
  "verification_status": "pending"
}
```

## PUT `/investor/profile`

Save investor profile. Requires a verified session.

Request example

```json
{
  "organisation_name": "Demo Ventures",
  "org_type": "vc",
  "interested_sectors": [
    "agritech"
  ],
  "preferred_stages": [
    "mvp"
  ]
}
```

Response example (200)

```json
{
  "organisation_name": "Demo Ventures",
  "org_type": "vc",
  "interested_sectors": [
    "agritech"
  ],
  "preferred_stages": [
    "mvp"
  ],
  "id": 1,
  "verification_status": "pending"
}
```

## POST `/investor/verification`

Submit private organisation proof. Requires a verified session.

Request example

```json
{
  "proof_url": "/files/1"
}
```

Response example (200)

```json
{
  "organisation_name": "Demo Ventures",
  "org_type": "vc",
  "interested_sectors": [
    "agritech"
  ],
  "preferred_stages": [
    "mvp"
  ],
  "id": 1,
  "verification_status": "pending",
  "proof_url": "/files/1"
}
```

## GET `/investor/saved`

List saved startups. Requires a verified session. Query parameters include `page`, `limit`.

Request example

```http
GET /investor/saved HTTP/1.1
```

Response example (200)

```json
{
  "data": [
    {
      "id": 1,
      "locked": true,
      "category": "premium",
      "sector": "agritech",
      "stage": "mvp",
      "ask_range": "under_10_lakh",
      "tagline": "Startup seeking investment"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 1,
    "totalPages": 1
  }
}
```

## GET `/investor/recently-viewed`

List recently-viewed startups. Requires a verified session. Query parameters include `page`, `limit`.

Request example

```http
GET /investor/recently-viewed HTTP/1.1
```

Response example (200)

```json
{
  "data": [
    {
      "id": 1,
      "locked": true,
      "category": "premium",
      "sector": "agritech",
      "stage": "mvp",
      "ask_range": "under_10_lakh",
      "tagline": "Startup seeking investment"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 1,
    "totalPages": 1
  }
}
```

## GET `/investor/recommendations`

List recommendations startups. Requires a verified session. Query parameters include `page`, `limit`.

Request example

```http
GET /investor/recommendations HTTP/1.1
```

Response example (200)

```json
{
  "data": [
    {
      "id": 1,
      "locked": true,
      "category": "premium",
      "sector": "agritech",
      "stage": "mvp",
      "ask_range": "under_10_lakh",
      "tagline": "Startup seeking investment"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 1,
    "totalPages": 1
  }
}
```

## GET `/investor/dashboard`

Investor activity and access. Requires a verified session.

Request example

```http
GET /investor/dashboard HTTP/1.1
```

Response example (200)

```json
{
  "subscription": {
    "plan": "monthly",
    "end_date": "2027-01-01T00:00:00Z",
    "days_left": 30,
    "is_active": true,
    "renewal_cancelled": false
  },
  "verification_status": "approved",
  "counts": {
    "saved": 1,
    "connections": 0,
    "recently_viewed": 0
  },
  "recommendations": [
    {
      "id": 1,
      "locked": true,
      "category": "premium",
      "sector": "agritech",
      "stage": "mvp",
      "ask_range": "under_10_lakh",
      "tagline": "Startup seeking investment"
    }
  ],
  "saved": [],
  "recently_viewed": [],
  "interests_by_status": {
    "pending": 0,
    "accepted": 0,
    "declined": 0
  },
  "connections": []
}
```

## GET `/startups`

Browse live startups. Requires a verified session. Query parameters include `page`, `limit`, `sector`, `stage`, `location`, `ask_min`, `ask_max`, `category`, `q`, `sort`.

Request example

```http
GET /startups HTTP/1.1
```

Response example (200)

```json
{
  "data": [
    {
      "id": 1,
      "locked": true,
      "category": "premium",
      "sector": "agritech",
      "stage": "mvp",
      "ask_range": "under_10_lakh",
      "tagline": "Startup seeking investment"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 1,
    "totalPages": 1
  }
}
```

## GET `/startups/preview`

Public landing-page samples. Public endpoint.

Request example

```http
GET /startups/preview HTTP/1.1
```

Response example (200)

```json
{
  "data": [
    {
      "locked": true,
      "category": "premium",
      "sector": "agritech",
      "stage": "mvp",
      "ask_range": "under_10_lakh",
      "tagline": "Startup seeking investment"
    }
  ]
}
```

## GET `/startups/{id}`

View entitled startup detail. Requires a verified session.

Request example

```http
GET /startups/1 HTTP/1.1
```

Response example (200)

```json
{
  "company_name": "Solar Orchard",
  "stage": "mvp",
  "sector": "agritech",
  "ask_amount": 50000000,
  "funding_history": [
    {
      "round_name": "Seed",
      "amount": 10000000,
      "investors": "Demo Fund"
    }
  ],
  "shareholding": [
    {
      "holder_name": "Founders",
      "percentage": 100
    }
  ],
  "id": 1,
  "status": "live",
  "completion_pct": 24,
  "ai_evaluation": {
    "category": "normal",
    "total_score": 80,
    "criteria_scores": {
      "traction": 8,
      "team": 8,
      "market": 8,
      "funding_history": 8,
      "future_planning": 8,
      "product": 8,
      "ask_realism": 8
    },
    "summary": "Established traction and a detailed plan.",
    "strengths": [
      "Traction"
    ],
    "risks": [
      "Regional concentration"
    ],
    "missing_fields": [],
    "improvement_tips": []
  },
  "category": "normal"
}
```

## POST `/startups/{id}/save`

Save startup. Requires a verified session.

Request example

```http
POST /startups/1/save HTTP/1.1
```

Response example (200)

```json
{
  "saved": true
}
```

## DELETE `/startups/{id}/save`

Remove saved startup. Requires a verified session.

Request example

```http
DELETE /startups/1/save HTTP/1.1
```

Response example (200)

```json
{
  "saved": false
}
```

## POST `/startups/{id}/interest`

Express interest. Requires a verified session.

Request example

```json
{
  "message": "Interested in a meeting"
}
```

Response example (201)

```json
{
  "id": 1,
  "startup_id": 1,
  "status": "pending",
  "message": "Interested in a meeting",
  "created_at": "2026-11-27T00:00:00Z",
  "responded_at": null
}
```

## GET `/plans`

Read prices in INR paise. Public endpoint.

Request example

```http
GET /plans HTTP/1.1
```

Response example (200)

```json
{
  "data": [
    {
      "plan": "monthly",
      "amount": 99900,
      "currency": "INR",
      "features": [
        "Normal and Premium startups",
        "Express interest"
      ]
    }
  ]
}
```

## POST `/subscriptions/checkout`

Create checkout order. Requires a verified session.

Request example

```json
{
  "plan": "monthly"
}
```

Response example (201)

```json
{
  "order_id": "mock_example",
  "key_id": "mock",
  "amount": 99900,
  "currency": "INR"
}
```

## GET `/subscriptions/me`

Read subscription entitlement. Requires a verified session.

Request example

```http
GET /subscriptions/me HTTP/1.1
```

Response example (200)

```json
{
  "plan": "monthly",
  "end_date": "2027-01-01T00:00:00Z",
  "days_left": 30,
  "is_active": true,
  "renewal_cancelled": false
}
```

## POST `/subscriptions/cancel`

Cancel renewal through the current end date. Requires a verified session.

Request example

```http
POST /subscriptions/cancel HTTP/1.1
```

Response example (200)

```json
{
  "plan": "monthly",
  "end_date": "2027-01-01T00:00:00Z",
  "days_left": 30,
  "is_active": true,
  "renewal_cancelled": true
}
```

## POST `/payments/verify`

Verify signed checkout callback. Requires a verified session.

Request example

```json
{
  "razorpay_order_id": "order_example",
  "razorpay_payment_id": "pay_example",
  "razorpay_signature": "<signature>"
}
```

Response example (200)

```json
{
  "success": true
}
```

## POST `/payments/webhook`

Process a signed raw Razorpay event. Requires the Razorpay webhook signature.

Request example

```json
{
  "event": "payment.captured",
  "payload": {
    "payment": {
      "entity": {
        "id": "pay_example",
        "order_id": "order_example",
        "amount": 99900,
        "currency": "INR",
        "status": "captured"
      }
    }
  }
}
```

Response example (200)

```json
{
  "received": true
}
```

## POST `/payments/mock-confirm`

Confirm mock checkout when enabled. Requires a verified session.

Request example

```json
{
  "order_id": "mock_example"
}
```

Response example (200)

```json
{
  "success": true
}
```

## GET `/notifications`

List own notifications. Requires a verified session. Query parameters include `page`, `limit`, `unread_only`.

Request example

```http
GET /notifications HTTP/1.1
```

Response example (200)

```json
{
  "data": [
    {
      "id": 1,
      "type": "interest_received",
      "message": "A verified investor expressed interest in your startup.",
      "is_read": false
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 1,
    "totalPages": 1
  }
}
```

## GET `/notifications/unread-count`

Count unread notifications. Requires a verified session.

Request example

```http
GET /notifications/unread-count HTTP/1.1
```

Response example (200)

```json
{
  "count": 1
}
```

## POST `/notifications/{id}/read`

Mark one notification as read. Requires a verified session.

Request example

```http
POST /notifications/1/read HTTP/1.1
```

Response example (200)

```json
{
  "is_read": true
}
```

## POST `/notifications/read-all`

Mark all own notifications as read. Requires a verified session.

Request example

```http
POST /notifications/read-all HTTP/1.1
```

Response example (200)

```json
{
  "count": 1
}
```

## GET `/admin/investors`

Admin list investors. Requires a verified session with the admin role. Query parameters include `page`, `limit`, `status`.

Request example

```http
GET /admin/investors HTTP/1.1
```

Response example (200)

```json
{
  "data": [
    {
      "organisation_name": "Demo Ventures",
      "org_type": "vc",
      "interested_sectors": [
        "agritech"
      ],
      "preferred_stages": [
        "mvp"
      ],
      "id": 1,
      "verification_status": "pending"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 1,
    "totalPages": 1
  }
}
```

## GET `/admin/investors/pending`

Admin list investors/pending. Requires a verified session with the admin role. Query parameters include `page`, `limit`.

Request example

```http
GET /admin/investors/pending HTTP/1.1
```

Response example (200)

```json
{
  "data": [
    {
      "organisation_name": "Demo Ventures",
      "org_type": "vc",
      "interested_sectors": [
        "agritech"
      ],
      "preferred_stages": [
        "mvp"
      ],
      "id": 1,
      "verification_status": "pending"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 1,
    "totalPages": 1
  }
}
```

## GET `/admin/startups`

Admin list startups. Requires a verified session with the admin role. Query parameters include `page`, `limit`, `status`, `category`, `flagged`.

Request example

```http
GET /admin/startups HTTP/1.1
```

Response example (200)

```json
{
  "data": [
    {
      "id": 1,
      "company_name": "Solar Orchard",
      "category": "premium",
      "status": "live",
      "is_flagged": false
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 1,
    "totalPages": 1
  }
}
```

## GET `/admin/startups/flagged`

Admin list startups/flagged. Requires a verified session with the admin role. Query parameters include `page`, `limit`.

Request example

```http
GET /admin/startups/flagged HTTP/1.1
```

Response example (200)

```json
{
  "data": [
    {
      "id": 1,
      "is_flagged": true,
      "status": "live",
      "category": "normal",
      "company_name": "Solar Orchard"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 1,
    "totalPages": 1
  }
}
```

## GET `/admin/users`

Admin list users. Requires a verified session with the admin role. Query parameters include `page`, `limit`.

Request example

```http
GET /admin/users HTTP/1.1
```

Response example (200)

```json
{
  "data": [
    {
      "id": 1,
      "name": "Demo Founder",
      "role": "founder",
      "is_verified": true,
      "is_active": true
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 1,
    "totalPages": 1
  }
}
```

## GET `/admin/subscriptions`

Admin list subscriptions. Requires a verified session with the admin role. Query parameters include `page`, `limit`.

Request example

```http
GET /admin/subscriptions HTTP/1.1
```

Response example (200)

```json
{
  "data": [
    {
      "id": 1,
      "investor_id": 1,
      "plan": "monthly",
      "status": "active"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 1,
    "totalPages": 1
  }
}
```

## GET `/admin/payments`

Admin list payments. Requires a verified session with the admin role. Query parameters include `page`, `limit`.

Request example

```http
GET /admin/payments HTTP/1.1
```

Response example (200)

```json
{
  "data": [
    {
      "id": 1,
      "status": "paid",
      "amount": 99900,
      "currency": "INR"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 1,
    "totalPages": 1
  }
}
```

## GET `/admin/reports`

Admin list reports. Requires a verified session with the admin role. Query parameters include `page`, `limit`.

Request example

```http
GET /admin/reports HTTP/1.1
```

Response example (200)

```json
{
  "data": [
    {
      "id": 1,
      "target_startup_id": 1,
      "status": "open",
      "reason": "Please review this listing"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 1,
    "totalPages": 1
  }
}
```

## GET `/admin/audit-logs`

Admin list audit-logs. Requires a verified session with the admin role. Query parameters include `page`, `limit`.

Request example

```http
GET /admin/audit-logs HTTP/1.1
```

Response example (200)

```json
{
  "data": [
    {
      "id": 1,
      "action": "category_override",
      "entity": "startup",
      "entity_id": 1
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 1,
    "totalPages": 1
  }
}
```

## POST `/admin/investors/{id}/approve`

Admin approve investor proof. Requires a verified session with the admin role.

Request example

```http
POST /admin/investors/1/approve HTTP/1.1
```

Response example (200)

```json
{
  "organisation_name": "Demo Ventures",
  "org_type": "vc",
  "interested_sectors": [
    "agritech"
  ],
  "preferred_stages": [
    "mvp"
  ],
  "id": 1,
  "verification_status": "approved"
}
```

## POST `/admin/investors/{id}/reject`

Admin reject investor proof. Requires a verified session with the admin role.

Request example

```http
POST /admin/investors/1/reject HTTP/1.1
```

Response example (200)

```json
{
  "organisation_name": "Demo Ventures",
  "org_type": "vc",
  "interested_sectors": [
    "agritech"
  ],
  "preferred_stages": [
    "mvp"
  ],
  "id": 1,
  "verification_status": "rejected"
}
```

## GET `/admin/startups/{id}`

Inspect a startup and its evaluation history. Requires a verified session with the admin role.

Request example

```http
GET /admin/startups/1 HTTP/1.1
```

Response example (200)

```json
{
  "company_name": "Solar Orchard",
  "stage": "mvp",
  "sector": "agritech",
  "ask_amount": 50000000,
  "funding_history": [
    {
      "round_name": "Seed",
      "amount": 10000000,
      "investors": "Demo Fund"
    }
  ],
  "shareholding": [
    {
      "holder_name": "Founders",
      "percentage": 100
    }
  ],
  "id": 1,
  "status": "draft",
  "completion_pct": 24,
  "ai_evaluation": null,
  "ai_history": [
    {
      "category": "premium",
      "total_score": 80,
      "criteria_scores": {
        "traction": 8,
        "team": 8,
        "market": 8,
        "funding_history": 8,
        "future_planning": 8,
        "product": 8,
        "ask_realism": 8
      },
      "summary": "Established traction and a detailed plan.",
      "strengths": [
        "Traction"
      ],
      "risks": [
        "Regional concentration"
      ],
      "missing_fields": [],
      "improvement_tips": []
    }
  ]
}
```

## POST `/admin/startups/{id}/category`

Override category and audit reason. Requires a verified session with the admin role.

Request example

```json
{
  "category": "normal",
  "reason": "Reviewed submitted evidence"
}
```

Response example (200)

```json
{
  "id": 1,
  "category": "normal"
}
```

## POST `/admin/startups/{id}/flag`

Admin flag startup. Requires a verified session with the admin role.

Request example

```http
POST /admin/startups/1/flag HTTP/1.1
```

Response example (200)

```json
{
  "success": true
}
```

## POST `/admin/startups/{id}/unflag`

Admin unflag startup. Requires a verified session with the admin role.

Request example

```http
POST /admin/startups/1/unflag HTTP/1.1
```

Response example (200)

```json
{
  "success": true
}
```

## POST `/admin/startups/{id}/re-evaluate`

Admin re-evaluate startup. Requires a verified session with the admin role.

Request example

```http
POST /admin/startups/1/re-evaluate HTTP/1.1
```

Response example (202)

```json
{
  "success": true
}
```

## POST `/admin/users/{id}/deactivate`

Admin deactivate user. Requires a verified session with the admin role.

Request example

```http
POST /admin/users/1/deactivate HTTP/1.1
```

Response example (200)

```json
{
  "id": 1,
  "is_active": false
}
```

## POST `/admin/users/{id}/activate`

Admin activate user. Requires a verified session with the admin role.

Request example

```http
POST /admin/users/1/activate HTTP/1.1
```

Response example (200)

```json
{
  "id": 1,
  "is_active": true
}
```

## GET `/admin/stats`

Platform totals. Requires a verified session with the admin role.

Request example

```http
GET /admin/stats HTTP/1.1
```

Response example (200)

```json
{
  "founders": 14,
  "investors": 6,
  "active_subscriptions": 2,
  "connections": 1
}
```

## POST `/reports`

Report one user or startup. Requires a verified session.

Request example

```json
{
  "target_startup_id": 1,
  "reason": "Please review this listing"
}
```

Response example (201)

```json
{
  "id": 1,
  "status": "open"
}
```

## POST `/admin/reports/{id}/resolve`

Resolve report. Requires a verified session with the admin role.

Request example

```json
{
  "status": "reviewed"
}
```

Response example (200)

```json
{
  "id": 1,
  "status": "reviewed"
}
```

## GET `/admin/settings`

Read effective platform settings. Requires a verified session with the admin role.

Request example

```http
GET /admin/settings HTTP/1.1
```

Response example (200)

```json
{
  "premium_threshold": 70,
  "rubric_weights": {
    "traction": 20,
    "team": 15,
    "market": 15,
    "funding_history": 15,
    "future_planning": 15,
    "product": 10,
    "ask_realism": 10
  },
  "monthly_price_inr": 999,
  "annual_price_inr": 9999
}
```

## PUT `/admin/settings`

Update selected platform settings. Requires a verified session with the admin role.

Request example

```json
{
  "premium_threshold": 70
}
```

Response example (200)

```json
{
  "premium_threshold": 70,
  "rubric_weights": {
    "traction": 20,
    "team": 15,
    "market": 15,
    "funding_history": 15,
    "future_planning": 15,
    "product": 10,
    "ask_realism": 10
  },
  "monthly_price_inr": 999,
  "annual_price_inr": 9999
}
```
