# Fledge AI module

A standalone FastAPI service for explainable startup evaluation. Each profile receives seven evidence scores, written reasons, a weighted total and a Normal or Premium label. A deterministic provider runs without paid model keys. The service has no database connection. The backend owns publishing, subscriptions, contact access, persistence and human overrides.

## Run locally

This workspace already has a virtual environment and a private AI service key in `.env`. Start Uvicorn directly here. For a fresh checkout, follow the setup below.

From `ai-module/` in PowerShell with Python 3.11 or newer:

```powershell
python -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements-dev.txt
Copy-Item .env.example .env
.\.venv\Scripts\python -c "import secrets; print(secrets.token_urlsafe(48))"
```

Set the generated value as AI_MODULE_API_KEY in the private .env. Leave PROVIDER=mock. Start the service:

```powershell
.\.venv\Scripts\python -m uvicorn app.main:app --port 8090 --no-access-log
```

GET /health is public. To evaluate the first synthetic profile, open another terminal in the same folder. Set its AI_MODULE_API_KEY environment variable to the shared secret, then run:

```powershell
$sample = (Get-Content -Raw -Encoding utf8 evals/dataset.json | ConvertFrom-Json)[0].input
$sample | ConvertTo-Json -Depth 10 -Compress | curl.exe -sS -X POST http://127.0.0.1:8090/evaluate -H "Authorization: Bearer $env:AI_MODULE_API_KEY" -H "Content-Type: application/json" --data-binary '@-'
```

## Connect the existing backend

Set these three values in the backend's environment and restart it. The brief calls this four changes; the actual client requires three. For local development use the URL below. For Render use the HTTPS URL assigned to the AI service.

```dotenv
AI_MODULE_URL=http://127.0.0.1:8090
AI_MODULE_API_KEY=<same private value as the AI service>
AI_MOCK=false
```

AI_MOCK controls the backend's HTTP client. PROVIDER controls the scoring engine inside this service. With the settings above, the backend calls this service even when it uses its own mock provider. Optionally set AI_RECOMMEND=true and/or AI_TIPS=true on the backend. Match configured weights and threshold in backend admin settings. For service-side consistency checks set CONSISTENCY_RUNS=3 and keep backend AI_CONSISTENCY_RUNS=1.

## Verify and compare

From the module directory, activate the virtual environment or use its interpreter explicitly:

```powershell
.\.venv\Scripts\python check.py
.\.venv\Scripts\python -m evals.run_eval --provider mock
.\.venv\Scripts\python -m pytest -s tests/test_live_contract.py
```

The cross-service test loads the backend's real synthetic founder fixture, builds its outbound payload, starts a local HTTP listener and runs the TypeScript evaluator, recommendation and tips clients. Install the backend's Node dependencies for this test. It uses an ephemeral service key and never queries Neon.

The labelled dataset has 20 clear cases, five borderline cases, five incomplete or inconsistent cases, and ten separate injected profiles. The harness disables cache, fallback and internal consistency runs, performing three independent evaluations per profile. Reports include majority-label accuracy, distance to score band (zero inside the band), population variance, consistency, confusion matrix, response latency, usage and cost. Synthetic expected labels are test fixtures. Validate business usefulness with independently labelled profiles before choosing a production model.

After filling provider credentials, substitute account-visible identifiers:

```powershell
python -m evals.run_eval --provider openai --model YOUR_OPENAI_MODEL
python -m evals.compare openai:YOUR_OPENAI_MODEL anthropic:YOUR_CLAUDE_MODEL mock
```

For cost comparisons, append per-million input and output token prices to each candidate, e.g. `provider:model:INPUT_RATE:OUTPUT_RATE`. Unpriced live runs report unknown cost. The recommendation considers candidates that meet both gates, then ranks by accuracy, score variance and estimated cost.

## Deploy

Create a separate Render Blueprint from `ai-module/render.yaml`. It specifies a Free web service named fledge-ai. Supply the shared secret, then set the backend URL to the deployed service. Free instances can sleep when idle; a cold start can exceed the backend's first request timeout. GET /health can warm the service before a demo. Provider fees depend on the selected provider. [Render free instances](https://render.com/docs/free)

[API](docs/API.md) · [Backend compatibility](docs/COMPATIBILITY.md) · [Rubric](docs/RUBRIC.md) · [Keys guide](docs/KEYS_GUIDE.md)
