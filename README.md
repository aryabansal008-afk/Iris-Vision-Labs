# IRIS - Vision Care Without Barriers

IRIS is a guest first, single device preliminary vision screening software prototype. It is not a diagnosis, spectacle prescription, or substitute for an eye care professional. The laptop visual acuity engine is an unvalidated software pilot, no clinical accuracy or consumer suitability is claimed.

## Product areas

- **IRIS Scan** - browser based, single device examination flow with explicit calibration, local camera assisted relative position guidance, deterministic backend protocols, quality gates, and preliminary reports.
- **IRIS Monitor** - demo only shared dashboard with explicitly synthetic history; current examples intentionally contain no numeric eye outcomes.
- **IRIS Insights** - backend/Neon sourced educational articles, source trails, search, and review disclosures.
- **IRIS Adaptive Intelligence** - optional backend only Adaption assistance for bounded examination and report explanations. It cannot calculate or change a result. Educational AI assistance stays disabled until its source corpus is reviewed and retrieval is verified.
- **IRIS Connect** - future referral infrastructure; not implemented.

## Architecture

```mermaid
flowchart LR
  U[Browser: Next.js / React] -->|same-origin /api/backend| F[FastAPI / Pydantic]
  U -->|local camera frames only| CV[MediaPipe Tasks Vision]
  U -->|render only| S[Calibrated flat stimulus surface]
  F -->|SQLAlchemy / Psycopg| N[(Neon PostgreSQL)]
  F -->|bounded non-identifying assistance| A[Adaption hosted model]
  F -->|deterministic protocol, quality and report| U
  F -->|public reviewed-source fallback| U
```

The backend owns persisted and reviewable content, protocol state, response order, deterministic calculation, reliability assessment, authorization, and report persistence. The frontend owns presentation and can serve generated, versioned snapshots of public landing/Insights content if the API is offline; snapshots are generated from the public API and preserve source and medical-review metadata. Browser code has no database credentials. Production database pooling uses the backend-only pooled Neon URL; Alembic uses a direct URL.

## Repository map

- `frontend/` - Next.js App Router, React, TypeScript, design system, Scan, Insights, Monitor, PWA and Playwright.
- `backend/` — FastAPI, Pydantic, SQLAlchemy 2.x, Psycopg 3, Alembic, auth, content, examination, reports and Adaption adapter.
- `packages/api-client/` — typed browser safe client.
- `research/` and `data/` — scientific/evaluation notes and segregated Adaption datasets.
- `infrastructure/` — local Docker Compose configuration.
- `docs/` — product specifications, methodology, operational notes and phase evidence.
- `IRIS-inspiration/` — design handoff and references.

## Local development

Prerequisites: Node.js 20.9+, Python 3.14 with `uv`, and Docker only if using Compose. The verified local tool versions and dependency locks are recorded in [`docs/PROGRESS.md`](docs/PROGRESS.md).

1. Copy `.env.example` to `.env`; configure development-only backend settings. Keep all credentials out of browser variables and source control.
2. Install JS dependencies with `npm install`.
3. Sync Python dependencies with `cd backend && uv sync --all-groups`.
4. Apply the current Alembic chain using `npm run db:upgrade`.
5. Run both services using `npm run dev`.
6. Open `http://localhost:3000`. API liveness: `/health/live`; database readiness: `/health/ready`; OpenAPI: `/docs`.

Without Neon, a local PostgreSQL works too: create a database, set `DATABASE_URL`/`DATABASE_URL_UNPOOLED` to it, add `DATABASE_SSLMODE=disable`, then run step 4. Backend tests (`cd backend && uv run pytest`) need a reachable database. Browser tests: `cd frontend && npx playwright test` against a running stack (`PLAYWRIGHT_PORT=3000`).

## Deploy on Render

The repository includes a Render Blueprint in [`render.yaml`](render.yaml) for separate Next.js and FastAPI web services. Read [`docs/DEPLOY_RENDER.md`](docs/DEPLOY_RENDER.md) before deploying. Connect the GitHub repository to Render, use a dedicated Neon production project, and enter database URLs and the demo passcode as Render environment secrets. The Blueprint uses free services, which can sleep when idle and have cold starts. No Render services have been created yet.

After approved updates to public database content, refresh the offline/static snapshot from the live API with `npm --workspace frontend run sync:public-content` (set `IRIS_CONTENT_API_BASE` if the authorized API is not at the local default). Do not hand-edit the generated files under `frontend/public/content/`.

The default frontend calls the backend through a same-origin Next rewrite (`/api/backend/*`). Public browsing remains anonymous; a guest session is created only when Scan starts or the user explicitly submits the demo login form. If public API calls fail, saved landing and Insights content is read-only and labeled stale/offline. No mock database connection is used for the documented integration evidence. Never place Neon credentials in the frontend. For the explicitly requested public Render demo, the login UI displays the demo-only account hint. The predefined account is seeded from backend environment configuration and must contain synthetic examples only. Never reuse the public demo passcode for a real account.

Useful checks:

```sh
npm run typecheck
npm run build
npm run test:e2e
cd backend && uv run ruff check iris_api tests migrations --ignore B008
cd backend && uv run pytest
cd backend && uv run alembic current
cd backend && uv run alembic heads
cd backend && uv run alembic check
```

Tests that call Neon require authorized network access and a configured development database. The opt-in Adaption live E2E performs one hosted inference call. For the latest verified example (190 input and 63 output tokens), the rate-based estimate was 0.00001737 credits; check the active approval and current model rates before another call.

## Scientific methodology and limitations

The current protocol uses backend-controlled optotype dimensions/progression, one-eye-at-a-time stages, and deterministic evidence/reliability gates. It follows general visual-acuity test geometry concepts but is a custom laptop software pilot, not an ETDRS-equivalent instrument or validated examination. Smartphone camera/motion refraction methods were not transferred to stationary laptop use. Refractive power, cylinder, axis, hypermetropia and spectacle prescriptions are disabled. The app cannot infer accurate physical display size, luminance, ambient illumination, or viewing distance from browser DPI or uncalibrated facial landmarks. Camera guidance is local and relative only.

Insufficient or invalid evidence must yield an inconclusive/no numeric result. Software tests establish implementation behavior, not clinical accuracy, sensitivity, specificity, or suitability. Full methodology, references, protocol state machine and release gates are in [`docs/EXAMINATION.md`](docs/EXAMINATION.md) and [`docs/REFERENCES.md`](docs/REFERENCES.md).

## Adaption integration evidence

Prior Phase 08.5/10 integration records document actual backend-hosted Adaption requests and responses using `deepseek-v4-flash` for non-identifying calibration/guidance and synthetic report explanation. Documented dataset ID: `8e706a34-5a0d-4456-ab28-b07bf237b509` (100-row synthetic safety pilot). It is **not** a model, clinical dataset, or evaluated safety benchmark. No adapted model, AutoScientist run, or retrieval index exists. The pilot has documented quality concerns and must not be used for training until reviewed. Current Phase 11 audit did not spend Adaption credits or make inference calls. See [`docs/ADAPTION.md`](docs/ADAPTION.md), [`docs/ADAPTION_DATASET.md`](docs/ADAPTION_DATASET.md), and [`docs/PHASE11_AUDIT.md`](docs/PHASE11_AUDIT.md).

## Demonstration journey

1. Open the editorial landing page and inspect backend-served content.
2. Toggle theme and view the supported motion/static behavior.
3. Create an account (`/register`) and keep the one-time recovery code, or continue as a guest.
4. Start the guided **vision assessment** (`/assess`): consent, device check (the camera position check is optional; decline it to see reliability marked as not monitored), screen-width and distance calibration, then near acuity, contrast sensitivity, colour vision and the astigmatism screen, one eye at a time where applicable. Any test can be skipped; refreshing resumes where you were.
5. Read the scored result (`/results/<id>`): flags, reliability, test-by-test outcomes, recommendations and limitations; open the printable report. Do not use this prototype for care decisions.
5a. Revisit `/history` to compare visits and `/settings` for profile, preferences and password changes.
6. Request contextual assistance; when Adaption is unavailable, deterministic instructions remain. Do not enable live inference in demos without current authorization.
7. Review an inconclusive/no-number preliminary report.
8. Browse IRIS Insights and inspect source/review disclosures.
9. Sign in with the owner-provided demo credentials to view synthetic Monitor examples.
10. Inspect the Neon development database only through authorized backend/Neon tooling; never expose its connection string in the browser.

Current Phase 12 browser screenshots are in [`docs/evidence/phase-12/`](docs/evidence/phase-12/); see its [evidence index and test results](docs/evidence/phase-12/verification.md). Earlier integration evidence remains in [`docs/evidence/phase-08.5/`](docs/evidence/phase-08.5/) and [`docs/evidence/phase-09/`](docs/evidence/phase-09/).

## Current verification snapshot

As of 2026-11-30, Neon MCP reports Alembic revision `98bc33a1d72f`, matching the local single migration head. Read-only counts after Phase 12 checks: one user, 692 guest sessions, 75 exams, 3 synthetic reports, 8 categories, 16 articles, 11 sources, and 30 article-source links; 65 exams are unfinished and no reports are non-synthetic. All articles and source records remain pending qualified review. Phase 12: backend 26 passed, frontend typecheck, optimized production build, and Ruff passed. Browser regression: 23 passed, 1 Monitor reload failure, 1 opt-in Adaption request skipped. Monitor passed once on retry but later responsive reload attempts remained loading, so it is not consistently verified. The visual capture suite passed 2/2. The audit used the current source backend on port 8003 because a read-only request to user-reported port 8000 was refused. IRIS remains a software demonstration prototype, not a clinical release. See [`docs/FINAL_AUDIT.md`](docs/FINAL_AUDIT.md), [`docs/ADAPTION_EVIDENCE.md`](docs/ADAPTION_EVIDENCE.md), [`docs/KNOWN_LIMITATIONS.md`](docs/KNOWN_LIMITATIONS.md), and [`docs/PROGRESS.md`](docs/PROGRESS.md).

Raw local file totals observed during this audit were 2.4 MB in `.next/static/chunks`, 308 KB in `.next/static/media`, and 852 KB in `frontend/public/images`. These are not compressed transfer sizes or representative device performance results. No Lighthouse score, physical-device latency, GPU frame rate, or memory profile is claimed.

## Known limitations and release blockers

- No clinical validation or qualified protocol sign-off; do not use results for diagnosis, prescriptions, or care decisions.
- Physical calibration and viewing distance depend on user measurements; local camera signals indicate relative movement, not verified distance.
- All 16 seeded articles and 11 medical source records remain pending review; they are correctly labeled as not medically reviewed.
- No reviewed Hindi clinical translation, adapted model, retrieval index, held-out model evaluation, or demonstrated multilingual quality metric.
- Shared demo account must contain synthetic records only; never enter personal health information.
- The Phase 12 browser suite had one transient Monitor archive timeout on its first run; the same test passed on immediate isolated retry. Browser tests are software verification only, not release sign-off.
- Production privacy/legal review, processor/retention terms, secure deployment configuration, shared rate limiting, deletion/retention, backups, recovery, and incident response remain open.
- No physical-device performance measurements or real-camera accuracy evidence.

## Single source of truth

Read [`AGENTS.md`](AGENTS.md) and relevant specifications before making changes. Phase verification and the current readiness decision are maintained in [`docs/PROGRESS.md`](docs/PROGRESS.md) and [`docs/PHASE11_AUDIT.md`](docs/PHASE11_AUDIT.md).
