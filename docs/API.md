# API specification

FastAPI publishes OpenAPI at `/openapi.json` and Swagger UI at `/docs`. Application routes are versioned at `/api/v1`; health endpoints are unversioned.

## Verified routes

### Adaptive Intelligence

All POST routes below require an active guest or demo session, exact allowed Origin, and valid `X-CSRF-Token`. Requests use strict Pydantic schemas, reject extra/free-form fields, return `Cache-Control: no-store`, and are limited to 20 requests per minute per session per API process. Production needs a shared/distributed limiter.

- `POST /api/v1/intelligence/examination-guidance` — `{examination_id, locale: "en"|"hi", accessibility_preferences?: string[]}`. The backend checks ownership and consent and creates a minimal state summary.
- `POST /api/v1/intelligence/calibration-assistance` — same payload; calibration status/reason is read from the owned backend session.
- `POST /api/v1/intelligence/report-explanation` — `{report_id, question_code, locale, accessibility_preferences?}`. Ownership is checked; only status, quality and outcome kinds are sent to Adaption, never numeric result values or identifiers.
- `POST /api/v1/intelligence/educational-assistance` — `{article_slug, task, locale, accessibility_preferences?}`. Currently always returns a deterministic fallback: articles/sources are pending review, no index exists, and Adaption file-search plus citation validation are not wired. The legacy retrieval flag cannot enable ordinary ungrounded chat calls.

Successful and fallback responses conform to the `IntelligenceResponse` shape (`status`, `message`, `source_ids`, `model_id`, `prompt_version`). A service failure returns a safe fallback. Locale validation supports English and Hindi output; Hindi content is AI-generated and is not clinically reviewed. The new routes do not set or alter examination state or measurements.

| Method and path | Purpose | Access |
| --- | --- | --- |
| `GET /health/live` | Process liveness | Public |
| `GET /health/ready` | Database readiness; executes `SELECT 1` | Public |
| `GET /api/v1/content/{slug}` | Published English site content | Public |
| `POST /api/v1/auth/guest` | Create or restore an expiring guest session | Public; exact Origin required |
| `GET /api/v1/auth/me` | Return anonymous, guest, or authenticated principal | Public; no-store |
| `POST /api/v1/auth/login` | Exchange an active guest session for the sole configured demo user | Guest session, exact Origin, CSRF token |
| `POST /api/v1/auth/logout` | Revoke current session and continue with a new guest session | Guest or user, exact Origin, CSRF token |
| `POST /api/v1/examinations` | Create laptop pilot session against the active backend protocol (shared demo user is denied) | Guest or user, exact Origin, CSRF token |
| `GET /api/v1/examinations/protocol` | Read active protocol version and backend-owned Scan guide content | Public |
| `GET /api/v1/examinations/{id}` | Read owned session state | Owner |
| `POST /api/v1/examinations/{id}/consent` | Record versioned screening consent | Owner, exact Origin, CSRF token |
| `POST /api/v1/examinations/{id}/calibrate` | Evaluate user-reported display/distance and local camera summary | Owner, exact Origin, CSRF token |
| `POST /api/v1/examinations/{id}/pause` | Mark active test run for recalibration after a client-detected condition change | Owner, exact Origin, CSRF token |
| `POST /api/v1/examinations/{id}/assistance` | Return a schema-validated Adaption explanation or deterministic fallback; the verified local-development calibration task calls `deepseek-v4-flash` | Owner, exact Origin, CSRF token |
| `POST /api/v1/examinations/{id}/start` | Start only after consent and passing calibration | Owner, exact Origin, CSRF token |
| `GET /api/v1/examinations/{id}/next-test` | Return deterministic next stimulus and dimensions | Owner, matching device fingerprint |
| `POST /api/v1/examinations/{id}/responses` | Record one ordered response and advance server staircase | Owner, exact Origin, CSRF token |
| `POST /api/v1/examinations/{id}/quality-check` | Run engineering reliability gates after both eyes | Owner, exact Origin, CSRF token |
| `POST /api/v1/examinations/{id}/complete` | Generate report only after passing quality gates | Owner, exact Origin, CSRF token |
| `GET /api/v1/examinations/{id}/report` | Read owned completed or inconclusive report when persisted | Owner |
| `GET /api/v1/reports/{id}` | Read persisted report by ID | Owner; unknown/foreign both 404 |
| `GET /api/v1/reports/{id}/download` | Download escaped HTML report attachment | Owner; no-store |
| `GET /api/v1/monitor/history` | Synthetic report history | Demo account |
| `GET /api/v1/monitor/trends` | Backend-recorded experimental acuity trend, or explicit no-data state | Demo account |
| `GET /api/v1/monitor/preferences` | Read accessibility preferences | Demo account |
| `PUT /api/v1/monitor/preferences` | Update allowlisted accessibility preferences | Demo account, exact Origin, CSRF token |
| `POST /api/v1/examinations/{id}/cancel` | Cancel without generating a numeric result | Owner, exact Origin, CSRF token |

No registration, recovery, OTP, OAuth, QR, or pairing endpoints exist. A guest must be created before login. Login uses the configured backend username/passcode; it never returns a credential. Failures use a generic response and account lockout limits repeated attempts. Successful login revokes the current guest session but does not transfer guest-owned data.

## Browser session contract

The browser calls the same-origin `/api/backend/*` route. Next.js rewrites it server-side to `IRIS_API_UPSTREAM`; no database URL or backend secret enters the browser. Authentication uses the `iris_session` HTTP-only cookie and a separate readable `iris_csrf` cookie. Mutating requests send the CSRF cookie value in `X-CSRF-Token` and must have an exact allowlisted `Origin`. Cookies use `SameSite=Strict`, `Path=/`, configured `Secure`, and server-validated expiry. Development may set `COOKIE_SECURE=false` for localhost HTTP; production must use HTTPS and `COOKIE_SECURE=true`.

The typed `@iris/api-client` exposes guest creation, current principal, login/logout, protocol guide, assistance, recalibration pause, and examination lifecycle operations. It uses same-origin credentials, no-store requests, and parses stable API error envelopes. Public landing and Insights browsing remain anonymous. Scan creates/restores a guest session when the user starts an examination; the explicit demo-login submit creates a guest CSRF session immediately before login. Failure to create it does not fabricate an in-memory authenticated state.

The exam assistance request contains only a backend-derived state code/summary, locale and bounded accessibility preferences. The live local-development test verifies an `available` response and displays it in Scan. The Insights assistance route intentionally remains deterministic fallback while article/source review is pending; it does not call Adaption or invent medical grounding.

The current Scan and report clients use the dedicated `/api/v1/intelligence/*` contracts above. `/api/v1/examinations/{id}/assistance` remains a legacy compatibility route; the current UI does not depend on it. The current source registers the intelligence router, but the long-lived development API process observed during Phase 11.5 did not. Restart the API process from the current source before expecting these dedicated routes at the standard local port. This was verified with an isolated current-code API instead of disrupting the existing process.

## Landing page content contract (version 2)

`GET /api/v1/content/home` includes the legacy flat fields for compatibility and a `landing` object. It supplies navigation text/destinations, hero and CTA metadata, statistic provenance, editorial sections, walkthrough, Adaptive Intelligence availability, accessibility feature status, official educational source previews, privacy statements, ecosystem tile status, final CTA, and footer links. Content is seeded by Alembic revision `7f30a4d6c291`; its API `content_version` is 2. If the record has not been upgraded, the endpoint returns `CONTENT_VERSION_UNAVAILABLE` (503), rather than partial copy. Source previews link to official resources and are not represented as IRIS-reviewed articles.

The frontend build also contains a generated, versioned public-content snapshot at `/content/home-content.snapshot.json` and `/content/insights-content.snapshot.json`. `npm --workspace frontend run sync:public-content` regenerates it by reading every public FastAPI page and article detail; it must not be hand-edited. Each snapshot records backend source, content version and generation timestamp and retains article/source/review metadata. Live API responses remain preferred; the client or service worker uses the snapshot only when the public endpoint is unavailable. The service worker does not cache search-query URLs as API responses; offline search is computed locally from the saved public snapshot. Offline source copies are read-only and must be labeled as saved/stale content; private or user-generated data is excluded.

The Scan UI calls the active protocol guide before rendering its copy and obtains every test stimulus from `GET …/{id}/next-test`; the server owns ordering and scoring. `POST …/{id}/pause` accepts only enumerated recalibration reason codes. Assistance sends the task, locale/accessibility preference, and a backend-derived state summary. It never receives raw camera input or stimulus/result calculations. The Adaption route returns deterministic fallback unless both backend flags `ADAPTION_ASSISTANCE_ENABLED` and `ADAPTION_COST_APPROVED` are enabled. Both default false.

## Payloads and errors

`POST /api/v1/auth/login` accepts `{"username":"…","passcode":"…"}`. The passcode is treated as a secret field and never logged. Auth responses contain a message plus a principal (type, IDs as applicable, username/demo flag, and expiry). `/auth/me` returns the principal object directly.

Domain, request-validation, and unexpected errors use a stable envelope:

```json
{"error":{"code":"VALIDATION_ERROR","message":"The request did not match the API contract.","request_id":"…"}}
```

Logs omit request/response bodies, query values, and user-supplied identifiers. They include matched route template, method, status, request ID, and duration. CORS permits configured explicit origins with credentials disabled; same-origin proxy routing is the browser path. The API returns request IDs and baseline `nosniff` and referrer-policy headers.

## Examination API limits

The examination routes implement protocol version `iris_va_laptop_pilot` v1. Only laptop near and distance visual-acuity stimulus-threshold tasks are enabled; they are explicitly unvalidated. A user-reported visible screen width and viewing distance are required. The calibration request also reports the local camera sample count, relative stability, face-present fraction, and exposure band. FastAPI rejects fewer than 10 samples and applies the remaining engineering gates. These client-derived camera aggregates are not cryptographically attested, and no image or landmark payload is accepted. The backend owns trial order, target scoring, state transitions, and report calculation. The target answer is returned to the browser renderer, so the client response cannot be considered tamper-proof. The calibration response supplies the authoritative device-configuration fingerprint used by the start request; later requests must use the same fingerprint, and changes require recalibration.

`GET next-test` returns optotype orientation, two choices, logMAR stimulus level, physical/CSS dimensions, and method version. `POST responses` accepts a pending `trial_id`, selected direction (one of the four, or `cannot_see`, scored as incorrect), and fingerprint; while the same eye is still testing, its reply carries `next_trial` (the `next-test` shape), so the client needs one request per answer. Identical or out-of-order items fail with a conflict. Quality checks return engineering pass/fail/incomplete state separately from `clinical_accuracy: not_validated`. Completion creates no result when calibration, eye sequence, evidence, or quality requirements are missing. See [`EXAMINATION.md`](EXAMINATION.md) for method, limitations, evidence, and disabled features.

## Ownership and not-yet-enabled data routes

The backend includes examination and report ownership guards that return the same not-found result for missing and foreign-owned IDs. Composite database constraints ensure a session's consent matches its owner. Phase 09 report download and demo-only Monitor routes are documented below. Insights routes serve the seeded Neon content; article/source review remains pending. Future routes must keep calculations and conclusions backend-owned and may only accept inputs allowed by a reviewed protocol.

## IRIS Insights routes (Phase 08)

| Method and path | Purpose | Access |
| --- | --- | --- |
| `GET /api/v1/insights/categories` | Database categories with public article counts | Public |
| `GET /api/v1/insights/articles` | Paged articles; optional category slug and `newest`/`title` sort | Public |
| `GET /api/v1/insights/articles/{slug}` | Article body, source references, and related articles | Public |
| `GET /api/v1/insights/featured` | Featured published article, falling back to newest published article | Public |
| `GET /api/v1/insights/search` | PostgreSQL English full-text search using `websearch_to_tsquery` | Public |
| `GET /api/v1/insights/recommended` | Deterministic same-topic/latest article suggestions | Public |
| `POST /api/v1/insights/articles/{slug}/assistance` | Optional constrained reading assistance or deterministic fallback | Public; backend controls Adaption availability |

Listing/search accept `page` (1–10000), `page_size` (1–50), and an optional category slug (1–120 chars); search requires `q` (2–120 chars). The article response carries `review_status`, nullable `reviewed_at`, and `medical_review_status=not_medically_reviewed`; `pending` is publication workflow status and does not imply qualified review. Article detail carries structured sections and reference metadata. All article, category and source content is read live from Neon via FastAPI. The search index is a PostgreSQL GIN expression index over English title, summary and JSON body text.

The assistance body permits `article_simplification`, `language_accessibility`, or `myth_clarification`, with locale and a bounded accessibility preference list. Currently no article or source is approved, no retrieval corpus is indexed, and runtime availability is unverified. Requests therefore return a clear fallback with the attached references and do not make an Adaption call. If enabled later, source IDs must come from attached approved database source rows; no client article text is trusted and model text cannot change article or screening data.

## Reports and Monitor (Phase 09)

- `GET /api/v1/reports/{id}` returns a persisted owner-authorized report. Unknown and other-owner IDs return the same 404.
- `GET /api/v1/reports/{id}/download` returns a self-contained HTML attachment with preliminary-screening and non-prescription disclaimers (`Cache-Control: no-store`).
- `GET /api/v1/monitor/history` and `/trends` require the demo account. History includes only records where both session and report are synthetic. Trends include only backend-recorded experimental visual acuity values, when present; the initial demo seed has none.
- `GET /api/v1/monitor/preferences` and `PUT /api/v1/monitor/preferences` provide demo-account accessibility preferences; updates require Origin and CSRF validation.

Optional report explanations use the existing owner-checked examination assistance endpoint with a bounded question code. The assistant receives no numeric result and cannot change the report.

## Accounts and assessments (2026-12-24)

All routes are under `/api/v1`; state-changing routes require the exact configured `Origin` and the `X-CSRF-Token` header bound to the current session. Errors use the existing `{ "error": { "code", "message", "request_id" } }` envelope.

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/account/register` | Create a personal account from a guest session. Body `{username, password, display_name?, email?}`. Returns principal, one-time `recovery_code`, `claimed_assessments`. 409 `USERNAME_TAKEN` / `EMAIL_TAKEN`. |
| POST | `/account/recover` | Reset a password with username + recovery code; returns a new recovery code; revokes all sessions. 401 `INVALID_RECOVERY`. |
| POST | `/account/change-password` | Authenticated; verifies current password, revokes other sessions, returns a new recovery code. |
| GET/PUT | `/account/profile` | Display name, e-mail, locale and accessibility preferences (same allow-list as Monitor). |
| POST | `/auth/login` | Unchanged contract plus `claimed_assessments` (guest records moved to the account). |
| POST | `/assessments` | Create an assessment. Body `{modules?: [...], device_class}`; default modules `near_visual_acuity, contrast_sensitivity, colour_vision, astigmatism`. Demo account: 403 `DEMO_ACCOUNT_SCREENING_DISABLED`. |
| GET | `/assessments` | Owner's assessments, newest first, with list summaries and `in_progress`. |
| GET | `/assessments/{id}` | Status, module states (`exam_id`, `status`, `current_eye`, `engine`), `current_module`, `configuration_fingerprint`. |
| POST | `/assessments/{id}/consent` | `{accepted, consent_version}`; declining cancels. |
| POST | `/assessments/{id}/calibrate` | Same body as `/examinations/{id}/calibrate` plus optional `distance_viewing_distance_mm` (required when `distance_visual_acuity` is in the run, 1500–6000; 422 `DISTANCE_REQUIRED` otherwise) and `mirror` (bool). Camera fields are optional: `camera_access_granted=false` passes with warning `position_not_monitored`; `mirror=true` adds `mirror_path_user_measured`. Each acuity module is evaluated at its own distance; reasons are prefixed `module:` when both charts are present. On `passed`, creates one READY child examination per module; module states carry `viewing_distance_mm` and `mirror`. |
| POST | `/assessments/{id}/modules/{module}/start` | Protocol modules only (colour, contrast, astigmatism). Acuity runs through `/examinations/{exam_id}/...` using the child `exam_id`. |
| GET | `/assessments/{id}/modules/{module}/next-item` | Header `X-IRIS-Device-Fingerprint`. Returns `item_id`, `stimulus` (`svg` markup for colour plates, `tumbling_e` parameters, or `clock_dial`), `choices`, `prompt`. Answer keys stay server-side. |
| POST | `/assessments/{id}/modules/{module}/responses` | `{item_id, answer, device_configuration_fingerprint}`. `answer` is `{selected}` for colour/contrast/astigmatism (contrast also accepts `selected: "cannot_see"`), `{marked: [cell indices], central_dot_visible}` for `amsler_grid`, and for `eye_alignment` / `red_reflex` either `{status: "unavailable", reason}` or `{status: "measured", right, left, …}` with the browser-computed numbers (see docs/EXAMINATION.md). Verifies order, duplicates, validity; advances eyes; returns `is_correct`, `module_status`, `current_eye`, `assessment` (only when the module finished or moved to the other eye; null on ordinary answers, because building it queries every module) and `next_item` (the following item in the same eye, in the `next-item` shape, or null when the module finished or moved to the other eye), so the client does not need a second request per answer. |
| POST | `/assessments/{id}/modules/{module}/skip` | Marks the module `SKIPPED`. |
| POST | `/assessments/{id}/complete` | Requires every module terminal; scores from stored responses; stores `result` (version `iris-assessment-result-v1`). 409 `MODULES_PENDING` / `NO_MODULES_COMPLETED`. |
| GET | `/assessments/{id}/result` | The unified result. |
| GET | `/assessments/{id}/result/download` | Printable HTML report. |
| POST | `/assessments/{id}/cancel` | Cancels the assessment and its live children. |

Scoring rules live in `backend/iris_api/modules/assessment/protocols/` and `results.py`; see `EXAMINATION.md` for the method summaries.
