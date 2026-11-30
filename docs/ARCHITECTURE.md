# IRIS application architecture

**Status:** Phases 02–11.5 software foundations are implemented and regression verified. Phase 11.5 authorizes hybrid presentation/public snapshot delivery while preserving backend authority for data, policy, examination and persisted editorial records. Neon migration head is `98bc33a1d72f`. Adapted-model evaluation, qualified content/translation review, production security/operations, and clinical/device validation remain incomplete. See `PROGRESS.md` and `PHASE11.5_REPORT.md` for current evidence and blockers.

## System shape

```text
Browser (Next.js App Router, PWA shell, local camera/stimuli only)
          │ same-origin /api/backend/* rewrite
          ▼
Next.js server ───────────── FastAPI /api/v1
                                      │
                                      ├── Neon PostgreSQL (backend-owned content/data)
                                      └── Adaption Chat Completions (optional; backend key)
```

The browser has no database credentials and calls FastAPI through a server-side Next.js rewrite. FastAPI is the database and Adaption trust boundary. Use HTTPS in deployment; the current localhost development configuration is not a production deployment.

## Implemented foundation

- **Frontend:** Next.js App Router, React 19, TypeScript, Tailwind CSS 4, shadcn-style accessible primitives, Lucide, and next-themes. The typed workspace client prefers live FastAPI content through `/api/backend/*`. Public landing and Insights also have versioned, dated static snapshots generated only from the public FastAPI endpoints; they are fallback/distribution artifacts, never a second hand-edited source of truth. Live content wins when available; the UI/service worker marks a stale-copy fallback. Regenerate with `npm --workspace frontend run sync:public-content` against the authorized API after approved database content changes. The landing page uses React Three Fiber/Three.js custom GLSL for its lazy particle iris, GSAP/ScrollTrigger for scroll sequencing, Anime.js for text and counter motion, and CSS perspective for editorial-card tilt. Scan keeps its isolated clinic visuals. MediaPipe Tasks Vision processes camera inputs locally; OpenCV.js is not installed because the current scope does not require it.
- **API:** FastAPI with Pydantic settings and response models, versioned content/auth/examination routes, unversioned operational health routes, OpenAPI at `/openapi.json` and `/docs`, stable JSON error bodies, configured exact-origin checks, request IDs, and minimized structured logging. Logs record route templates rather than request paths or bodies.
- **Database:** Neon PostgreSQL 17, SQLAlchemy 2.x, Psycopg 3, Alembic. Applied migration chain: `0001_content_items` → `704a7f412177` → `e49eb67704d3` → `7f30a4d6c291` → `98bc33a1d72f` (current head). The examination revision adds state constraints, adaptive trial state and the active v1 laptop pilot protocol; later revisions seed landing content and add the Insights catalog/search index. Runtime uses the pooled URL and bounded SQLAlchemy pool with pre-ping, recycle, connect timeout, and TLS. Alembic uses direct URL and `NullPool`. `GET /health/ready` executes `SELECT 1`.
- **Identity:** one backend-configured Argon2id demo account seeded by an idempotent CLI; guests are default and isolated. Opaque token hashes are stored server-side. Auth uses HTTP-only session cookie, session-bound CSRF token, exact Origin check, server-side expiry/revocation, and ownership constraints. No registration or other identity provider flow exists.
- **Adaption:** Dedicated owner-checked routes cover examination guidance, calibration assistance, report explanations and educational assistance. Local English and Hindi-format assistance were verified against `deepseek-v4-flash` using strict JSON Schema, `store: false`, bounded timeout/output, a single connection-establishment retry, output policy checks, locale/source validation, per-process rate limiting, and deterministic fallback. A current-code isolated Next → FastAPI → Neon → Adaption browser flow passed in Phase 11.5. Report prompts omit numeric values and identifiers; no camera data is sent. Educational retrieval remains blocked: content is pending qualified review, no index exists, and the Adaption file-search/citation request path is not wired. No adapter-trained model exists; the 100-row synthetic pilot passed processing but needs human/schema review before use.
- **PWA/accessibility:** Next.js manifest and versioned service worker precache generated public home/Insights snapshots and the offline page, and may cache bounded public API GET responses. It does not cache auth, search-query URLs, exam writes/results, private reports, preferences or AI requests. If FastAPI/Neon is unavailable, the worker serves cached public pages or computes public Insights filtering/search/pagination from the generated article snapshot; an online-but-stale-copy notice is sent to the UI. Offline mode is read-only, states its limitations, and creates no offline examination result or background sync queue. A persistent assistant-language preference and site accessibility controls provide English/Hindi reply selection, larger text, high contrast and keyboard-operable controls; Hindi output remains unreviewed.
- **Reports and Monitor (Phase 09):** Screening report detail and HTML attachment downloads are owner-checked. Guests remain isolated to their own session. Monitor history, trends and accessibility preferences require the sole demo account; history filters to synthetic sessions/reports only. Three seeded examples are explicitly synthetic, inconclusive and contain no numeric eye values. The demo account is blocked from creating exams so real health information cannot enter the shared archive.
- **Local development:** root npm workspaces, `uv`-locked Python environment, `.env.example`, root `.env` ignored by Git, same-origin Next rewrite, and Docker Compose development configuration.

## Render deployment target

`render.yaml` defines a two-service deployment in Singapore: a Next.js web service and a FastAPI web service. The Next.js service binds to `0.0.0.0:$PORT` and proxies `/api/backend/*` server-side to `IRIS_API_UPSTREAM`. The frontend service must use the API's public HTTPS origin when both services run on Render Free, because Free web services cannot receive private-network traffic. The API binds to `0.0.0.0:$PORT`, uses `/health/ready` for health checks, and receives Neon URLs, the demo passcode, and the exact frontend origin through Render environment settings. The configured plan is Free, so idle spin-down and shared workspace instance-hour limits apply. The API startup command runs Alembic and idempotent demo seeds before Uvicorn. Public deployment requires a separate Neon production project, the development database must not be reused. See [`DEPLOY_RENDER.md`](DEPLOY_RENDER.md). This configuration is prepared but has not been deployed or verified on Render.

## Data ownership and trust boundaries

The backend/Neon remain authoritative for persisted and reviewable public content, CTA destinations, statistic provenance, educational references/review status, capability status, examination protocols, adaptive decisions, calculations, quality assessments, and reports. The frontend owns layout, presentation strings that are not editorial data, shaders, local camera processing, calibrated visual stimuli, and decorative interaction. Generated snapshots are synchronized from live public endpoints and retain `content_version`, `generated_at`, source/review metadata, and a freshness label. Do not hand-edit a generated snapshot. Live APIs are preferred; static copies are for resilience and read-only educational use. Do not store or upload camera frames or biometric meshes by default. Adaption may explain a backend-calculated state but cannot modify measurements, protocol eligibility, or report values. The service worker caches only explicitly public resources; it never queues private data. Landing content v2 is authored in Alembic revision `7f30a4d6c291`, applied to the development branch, and delivered through FastAPI.

Public landing/Insights browsing remains anonymous and does not create persistent guest rows. A guest session is created when the user starts an examination or explicitly submits the demo-login flow (the login contract requires a guest CSRF session). Auth, consent, examination state and results remain server-owned.

The deterministic exam service supports only unvalidated near/distance laptop stimulus-threshold pilots. User-reported panel width/distance set display geometry; a local MediaPipe task reports only aggregate relative movement/exposure flags. FastAPI owns protocol stage, response order/scoring, quality gates, derived pilot outcome, and report. No webcam frames/meshes or Adaption/LLM calculations cross the backend boundary. The Scan browser workflow is implemented but is not clinically approved. See `EXAMINATION.md`, `DATABASE.md`, `API.md`, and `SECURITY.md` for exact boundaries.

## Deployment and operations

Development services bind to localhost. Docker Compose provides a development API and frontend; migration execution is an explicit step. For an optimized Next.js build, set `IRIS_API_UPSTREAM` before `next build`; the same-origin rewrite destination is recorded in the generated routes manifest. Configure the deployment-reachable FastAPI address rather than assuming localhost inside a container. No production host, domain, secrets manager, backup/restore drill, scheduled cleanup, full retention/deletion/export, telemetry, or incident workflow is selected. Configure deployment TLS, secure headers, general rate limits, and isolated environment credentials before collecting user data.

## Open decisions and blockers

- Qualified clinical review, independent validation of laptop methods, and verified device-capability matrix.
- Jurisdiction, privacy/consent, production retention/deletion, backup/recovery, export controls, and qualified review.
- Production consent, retention/deletion/export, backup/recovery, and result-access review.
- Adaption processor/retention terms, held-out label review and approval for any user-specific context.
- Deployment target, region, CORS origins, backup/restore and monitoring.
- Qualified clinical and language review for educational material.
