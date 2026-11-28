# HTTP API

Use application/json and the shared Authorization: Bearer token. All endpoints except GET /health require it. Requests are capped at 200,000 bytes. Strings are trimmed and capped at 4,000 characters by default. Unknown keys, contact data, file URLs and credential-bearing fields are rejected. The per-process service limit defaults to 30 authenticated requests per minute.

| Method and path | Request | Response |
|---|---|---|
| GET /health | none | {"status":"ok"} |
| GET /health/ready | none | Configured provider, model and ready status. This checks local configuration; it does not bill a model call. |
| GET /version | none | rubric_version, provider, model, weights and threshold |
| POST /evaluate | One input object from evals/dataset.json | Strict backend evaluation described in COMPATIBILITY.md |
| POST /evaluate?details=true | Same profile | Also includes one-decimal display_score, disclaimer, needs_human_review, review_reasons and improvement_tips |
| POST /tips | startup_id, the seven numeric criteria_scores, missing_fields | {"improvement_tips":[…]} |
| POST /recommend | interested_sectors, preferred_stages, candidates | {"startup_ids":[…]} |
| POST /summary | Same profile | {"summary":"…"} with at most 60 words |

Each recommendation candidate has startup_id, sector and stage. Sector and stage can be null. An exact, case-insensitive sector match contributes two points and a preferred stage contributes one. Ties retain the backend's incoming order. The AI service receives candidates already filtered by the backend's access policy.

For /evaluate, incomplete data returns HTTP 200 with zero scores, model_name=data-check-v1 and missing_fields. The backend uses this to put the profile in needs_improvement. Sanity and consistency issues appear in risks; details=true also carries review metadata for direct clients. The summary includes the decision-support disclaimer.

Errors use {"error":{"code":"…","message":"…"}}. HTTP 400 indicates malformed JSON, 401 a missing or incorrect service key, 413 the body limit, 422 field validation, 429 the request limit, 502 a provider error after fallback and 504 a timeout. Error responses omit submitted field values. /openapi.json lists the request schemas and requires authentication.
