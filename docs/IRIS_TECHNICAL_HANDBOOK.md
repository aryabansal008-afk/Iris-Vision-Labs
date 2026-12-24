# IRIS VISION LABS
## Complete Technical Handbook & Hackathon Defence Guide

**Repository-grounded edition | 1 December 2026**  
**Purpose:** explain the implementation accurately for a technical hackathon review.  
**Status:** experimental software prototype. Clinical validation is not established.

> **Safety and evidence note.** This handbook describes source code and recorded evidence. “Implemented” means code is present. “Verified” means a specific test or observation is documented. Neither means clinical accuracy, regulatory clearance, or production readiness. Synthetic reports and dataset examples are labelled as such. Credentials and secrets are intentionally omitted.

## How to use this guide

Start with the 30-second summary and architecture overview for a quick pitch. For deeper questions, use the numbered chapters and source-file map. Code paths are repository-relative. The oral defence section provides short answers that can be spoken naturally. The companion quick revision PDF condenses the key facts.

## 1. Executive overview

IRIS Vision Labs is a browser-based, guest-first experiment in accessible preliminary vision screening. Its aim is to make an initial, structured visual-acuity task available on one everyday laptop, with clear limitations and educational follow-up. It does not replace an optometrist, ophthalmologist, comprehensive eye examination, or professionally measured prescription.

The target audience is people who want an accessible first look at how they respond to simple visual targets, hackathon judges, and future engineering/clinical collaborators. The value proposition is a guided experience with display calibration inputs, separate right/left response runs, deterministic progression, engineering quality gates, a persisted report, and optional contextual language assistance. Unlike a static chart, the active pilot requests two-choice Tumbling E responses and adjusts nominal target size according to a fixed server-side staircase. Unlike a clinical instrument, its calibration inputs are user reported, client answers are not independently authenticated, and clinical validity is unknown.

A one-device design removes a pairing step and keeps the camera, screen stimulus, instructions, and responses in a single browser session. It also avoids introducing a second device's scale, network, or account boundary. Today, only laptop class is accepted by the backend; smartphone screening is not supported. The browser keeps camera frames local. FastAPI owns the protocol state, decision rules, persistence, and report. Neon stores the application records. Adaption is an optional explanation layer, not the measurement engine.

The real-world problem is access to timely eye care and understandable eye-health information. IRIS should present this as motivation, not as a claim that this prototype closes the care gap. The landing page's cited global-health context is backend content with source metadata. The app's headline and styling do not constitute evidence of screening performance.

### 30-second introduction

“IRIS Vision Labs is a single-device browser prototype for a preliminary visual-acuity screening experiment. It combines a Next.js experience with a FastAPI and Neon backend that controls consent, calibration checks, a versioned two-choice Tumbling E staircase, per-eye response records, and no-result reports. MediaPipe runs locally in the browser for relative position monitoring. Adaption can optionally explain backend-determined states in plain language, but it cannot make or change measurements. The pilot is not clinically validated and does not provide a prescription.”

## 2. Current capability and evidence vocabulary

| Label | Meaning in this handbook |
|---|---|
| Implemented | A source path exists in the current repository. |
| Software-tested | A test exercises the code contract or deterministic behavior. This is not clinical validation. |
| Browser-verified | A recorded Playwright/manual browser run observed the named interaction. |
| Live integration-verified | A documented real service request traversed the named integration. It is not a benchmark. |
| Partial | Important work or verification is missing. |
| Planned / blocked | Roadmap intent or a release gate, not a delivered capability. |
| Clinically unvalidated | No appropriate comparison study has established clinical performance. |

### Capability snapshot

| Area | Evidence-based status |
|---|---|
| Next.js application, FastAPI API and Neon-backed persistence | Implemented; local integration and readiness documented. |
| Landing and Insights | Live backend endpoints plus generated public snapshots; browser tests cover content, browsing and offline fallback. |
| Guest and sole demo-account auth | Implemented with server-side sessions and ownership. Demo data is synthetic-only by policy and DB constraints. |
| Scan | Laptop-only pilot flow, state machine, calibration rules, two-eye adaptive response logic and report code implemented. Some API paths and rejection scenarios tested. Full real-camera end-to-end clinical use not verified. |
| Optics | Display geometry and nominal angular-size calculations implemented. They do not infer eye power. |
| MediaPipe | Pinned, self-hosted assets; local processing and blank-stream browser initialization tested. Real webcam landmark behavior and physical distance accuracy unverified. |
| Adaption | One 100-row synthetic dataset and prior live hosted inference response verified. No trained model, stack, retrieval index, or measured benefit. |
| Monitor | Demo-account-only synthetic history; one cold reload issue remains in the final audit record. |
| Offline | Read-only public content and static assets. No offline exam completion, result verification, IndexedDB queue, or sync. |
| Render | Blueprint prepared and build/config checks recorded. No live Render deployment verified. |
| Clinical performance | No clinical validation, reference-standard comparison, sensitivity/specificity, repeatability, or accuracy evidence. |

## 3. Technology stack

The stack below reflects `package.json`, `frontend/package.json`, `backend/pyproject.toml`, `backend/uv.lock`, and source imports. “Why” describes engineering fit, not proof that every library is necessary or optimal.

| Technology | Role and location | Benefit | Trade-off / alternative |
|---|---|---|---|
| Next.js 16 App Router | `frontend/app`, rewrite in `frontend/next.config.ts` | Route/layout system, React rendering, server-side same-origin proxy, build tooling. | More conventions than a Vite SPA; Vite could serve a client-only app but would need a separate proxy strategy. |
| React 19 + TypeScript 5.9 | Pages and components in `frontend/` | Component composition and compile-time contracts. | Runtime data still needs validation; schema-generated client/types are an alternative. |
| Tailwind CSS 4 | `frontend/app/globals.css`, utility classes | Fast token-based layout and responsive styling. | Utility-heavy markup can obscure composition; CSS modules are used for complex Scan styling. |
| shadcn-style primitives / Radix Slot | `frontend/components/ui`, `components.json` | Accessible composable controls without a large opaque design system. | Local maintenance responsibility; no full shadcn CLI component suite is evidenced. |
| Lucide React | Interface icons | Consistent vector icons, small component API. | SVG icons still need accessible names/context. |
| Python 3.14, FastAPI, Pydantic 2 | `backend/iris_api` | Typed request validation, async-capable API, generated OpenAPI. | Python environment must match locked version; framework choice does not prove endpoint correctness. |
| SQLAlchemy 2 + Psycopg 3 | `database/models.py`, `database/engine.py` | ORM and PostgreSQL driver, transactions and typed models. | ORM abstraction can hide SQL/performance; direct SQL is available for specialized queries. |
| Alembic | `backend/migrations` | Versioned schema changes reproducible against environments. | Migration chain requires review and deployment ordering. |
| Neon PostgreSQL | Persistence | Managed PostgreSQL branch/database; app uses pooled runtime connection and direct migration connection. | External availability, connection limits, region/latency and production operating controls matter. |
| NumPy / SciPy | Locked backend dependencies | Numerical tooling available for future analysis. | The current geometry/staircase implementation uses standard Python math/random/hash, not NumPy/SciPy calculations. Avoid implying they power the present result. |
| MediaPipe Tasks Vision 1.2.3 | Browser-local Face Landmarker, self-hosted WASM/model assets | Local face landmarks/visibility and movement summaries without sending frames to API. | Browser/GPU/runtime differences, bandwidth for model assets, and no validated absolute-distance estimate. |
| Three.js + React Three Fiber + Drei + GLSL | Landing iris and Scan clinic visualization | GPU rendering and custom procedural visuals. | WebGL variability, bundle/CPU/GPU cost; static CSS fallback exists. |
| GSAP + ScrollTrigger | Landing scroll storytelling | Timeline and scroll progress control with cleanup. | Must not compete with Anime.js/CSS transforms. |
| Anime.js 4 | Micro-interactions and liquid theme mask | UI-scale motion without adding a second scroll engine. | Motion must honor reduced-motion and measurement isolation. |
| next-themes | Persisted light/dark mode | Theme state and system preference support. | Scan disables theme-driven measurement-surface changes. |
| Playwright + axe-core | `frontend/tests/e2e` | Browser flows, viewport checks and selected accessibility rules. | Browser fixtures are not real clinical sessions or physical-camera validation. |
| PWA manifest + handwritten service worker | `frontend/app/manifest.ts`, `frontend/public/service-worker.js` | Read-only offline access to public copies and assets. | Cache lifecycle and stale content require careful labeling; no examination offline. |
| Dockerfiles / Render Blueprint | `infrastructure/`, `render.yaml` | Container/deployment recipe. | Prepared config is not a successful cloud deployment. |

**Not installed / not evidenced as active:** OpenCV.js, model fine-tuning framework, persistent AI retrieval/vector database, a hosted Adaption stack, an offline exam queue, QR/pairing dependencies, and a clinically approved visual chart package.

## 4. System architecture

### 4.1 Request and trust-boundary diagram

```text
┌──────────────────────────────────────── Browser ─────────────────────────────────────┐
│ Next.js App Router / React / TypeScript                                                │
│ UI + generated public snapshots + PWA read-only shell                                 │
│ Camera frames -> MediaPipe WASM/model locally; calibrated SVG/canvas stimuli          │
│        │ same-origin fetch /api/backend/*                                               │
└────────┼───────────────────────────────────────────────────────────────────────────────┘
         ▼
┌────────────────────────────── Next.js server rewrite ────────────────────────────────┐
│ IRIS_API_UPSTREAM -> FastAPI (no DB credentials in browser)                            │
└──────────────────────────────────────────────────────────────────────────────────────┘
         ▼
┌──────────────────────────────── FastAPI /api/v1 ─────────────────────────────────────┐
│ Pydantic validation | auth/CSRF/ownership | protocol/state/reliability | reports       │
│ content/Insights | Monitor | optional Adaption adapter | minimized request logging    │
└────────────┬─────────────────────────────────────────────┬────────────────────────────┘
             ▼                                             ▼
┌───────────────────────────┐                ┌───────────────────────────────────────┐
│ Neon PostgreSQL            │                │ Adaption Chat Completions              │
│ sessions, exams, reports,  │                │ optional non-identifying explanations  │
│ protocols, articles, audit │                │ no measurement authority               │
└───────────────────────────┘                └───────────────────────────────────────┘
```

### 4.2 Client versus server

**Browser:** presentation, input collection, local camera capture/landmark processing, reported screen and distance values, stimulus rendering, keyboard/speech responses where available, and animation. The browser sends compact derived camera aggregates and display configuration to FastAPI. It never receives Neon credentials or Adaption API keys.

**FastAPI:** validates the payload, verifies consent/owner/state, checks calibration rules, chooses deterministic test progression and target, verifies response sequence, persists session/calibration/responses/quality/report, and calls Adaption only for allowed explanations. API contracts live under `backend/iris_api/modules/`.

**Neon:** persistent relational records and JSONB protocol/report data. Alembic revisions under `backend/migrations/versions/` define schema evolution.

**Adaption:** optional language assistance receives a short backend-composed state description, selected locale/accessibility preferences, and allowlisted source IDs. It does not receive camera frames, landmarks, identifiers, raw response history or numeric report values in report explanations. It cannot change any stored result.

### 4.3 End-to-end request example

For calibration, the UI collects user-measured active display width and distance, browser screen/viewport/scale data, environment attestations, and a local camera summary. The typed client sends the calibration request with session credentials, CSRF token and origin. FastAPI validates Pydantic bounds, locks the owned exam row, runs `evaluate_calibration`, stores a `DeviceCalibration`, updates the session fingerprint/status, writes an audit event, commits, and returns the authoritative state/reasons. The UI follows that state. An optional explanation call sends only a mapped failure code and concise state context to Adaption; response schema/policy checks run before display. Failure returns deterministic text and does not roll back or alter calibration.

### 4.4 Deployment model

```text
Browser --HTTPS--> Render Next.js web service --server rewrite/HTTPS--> Render FastAPI service
                                                                         │
                                                                         ├── Neon PostgreSQL (separate production project required)
                                                                         └── Adaption API (backend secret/config only)
```

`render.yaml` prepares separate `iris-web` and `iris-api` services. `docs/DEPLOY_RENDER.md` instructs setting the API URL, exact origins, secrets and Neon configuration. A dedicated production Neon project and actual Render preview/deploy are not verified. Free Render services may sleep; connection and cold-start behavior is not measured here.

## 5. Repository map

| Path | Responsibility / key symbols |
|---|---|
| `AGENTS.md` | Coding invariants and required specification reading. |
| `docs/` | Product, design, architecture, science, security, evidence and roadmap source of truth. |
| `frontend/app/` | App Router pages: `/`, `/scan`, `/insights`, `/insights/[slug]`, `/login`, `/monitor`, `/reports/[id]`; global layout/theme and manifest. |
| `frontend/components/` | Site navigation/footer, cards, tilt, dialogs, theme/motion, landing story and scan experience. `scan-experience.tsx` owns the guided UI; `clinic-iris.tsx` draws a decorative scan-entrance iris. |
| `frontend/lib/examination/device.ts` | Browser/device metadata, local camera/task lifecycle and aggregate position summary (inspect this file when tracing exact camera helpers). |
| `frontend/lib/public-content-snapshot.ts` | Read/generated public snapshot fallback behavior. |
| `frontend/public/mediapipe/` | Locally hosted WASM and model binaries plus attribution. |
| `frontend/public/service-worker.js` | Explicit cache allowlist, stale public-copy behavior, offline exclusions. |
| `frontend/scripts/` | Sync backend content snapshots and prepare/check pinned MediaPipe assets. |
| `packages/api-client/src/index.ts` | Shared typed fetch wrappers, session/CSRF contract and examination API calls. |
| `backend/iris_api/main.py` | App lifespan, routers, middleware, CORS and error handlers. |
| `backend/iris_api/core/config.py` | Server environment validation/settings. |
| `backend/iris_api/database/models.py` | SQLAlchemy ORM tables/constraints/relationships. |
| `backend/iris_api/database/engine.py`, `session.py` | Runtime pooled connection and request DB session. |
| `backend/iris_api/modules/auth/` | Opaque token sessions, CSRF/origin checks, demo account and ownership. |
| `backend/iris_api/modules/examination/router.py` | Examination endpoints, locking, state changes, persistence and report creation. |
| `backend/iris_api/modules/examination/protocol.py` | Protocol constants, deterministic trial generation and 2-down/1-up staircase. |
| `backend/iris_api/modules/examination/state_machine.py` | Allowed status transitions. |
| `backend/iris_api/modules/calibration/evaluation.py` | Calibration rules and device configuration fingerprint. |
| `backend/iris_api/modules/optics/geometry.py` | CSS/mm conversion, angular target geometry, renderability floor and display fingerprint. |
| `backend/iris_api/modules/adaption/service.py` | Provider request, constrained JSON output validation and deterministic fallback. |
| `backend/iris_api/modules/intelligence/router.py` | Owner-checked, CSRF-protected structured intelligence endpoints. |
| `backend/iris_api/modules/insights/`, `content/` | Backend content contracts, search, source references, categories and article routes. |
| `backend/iris_api/modules/monitor/`, `reports/` | Synthetic demo history, trends, report ownership and download rendering. |
| `backend/migrations/versions/` | Ordered schema changes and deterministic editorial seeds. |
| `backend/tests/` | API, state, calibration, scientific geometry, auth, reports and adapter tests. |
| `frontend/tests/e2e/` | Playwright scans, Insights, landing, Monitor, PWA and design journeys. |
| `research/`, `data/` | Research notes, synthetic pilot and held-out evaluation records. These are not clinical datasets. |
| `infrastructure/`, `render.yaml` | Container definitions and deployment blueprint. |
| `docs/evidence/` | Dated screenshots and verification records. Images show UI states, not scientific validity. |

**Study these first:** `docs/EXAMINATION.md`, `backend/iris_api/modules/examination/protocol.py`, `calibration/evaluation.py`, `optics/geometry.py`, `examination/router.py`, `database/models.py`, `modules/adaption/service.py`, `modules/intelligence/router.py`, `frontend/components/scan/scan-experience.tsx`, `frontend/lib/examination/device.ts`, `docs/ADAPTION_EVIDENCE.md`, `docs/FINAL_AUDIT.md`.

## 6. Examination journey and state machine

The actual backend protocol supports only `near_visual_acuity` and `distance_visual_acuity`, and only a client-reported laptop. The eight labels are UI stages; not each label has a distinct database status. Backend status is authoritative, while local UI substage state collects the required inputs.

| Stage | Purpose and inputs | Validation/backend effect | Failure/recovery |
|---|---|---|---|
| 1. Welcome | Explain pilot, supported tasks, limitations and time; choose near/distance. | `POST /api/v1/examinations` creates owned session against active protocol; shared demo account is denied. | Guide/API failure shows retry. No fake local session. |
| 2. Consent | Explicit versioned consent before screening/camera. | `POST .../{id}/consent`; consent and owner relationship persisted. | Reject/exit or cancel. |
| 3. Device check | Browser capabilities, laptop eligibility, camera support. | Unsupported classes are not made valid by UI; server accepts only `device_class=laptop`. | Permission denied receives clear fallback/error; camera-dependent gates fail safely. |
| 4. Screen & distance | Measure active panel width with a ruler; choose protocol distance; attest lighting/glare/brightness/fullscreen. | Submit CSS screen/viewport, DPR, visual viewport scale, orientation, width/distance, environment and camera aggregates to calibration endpoint. | Failed reason codes cause required recalibration; unsupported rendering creates inconclusive no-result report. |
| 5. Position | Local Face Landmarker samples face presence, exposure band and relative movement. | Only summary values cross to FastAPI. At least 10 samples, stable flag, face fraction ≥0.9 and exposure band are code gates. | Restart/reposition/retry. Camera does not measure absolute distance. |
| 6. Eye preparation | Test one eye at a time; cover without pressure; explicit right then left. | Backend start requires READY and matching device-configuration fingerprint. Starts right-eye run. | State guards reject skipping; configuration change pauses for recalibration. |
| 7. Screening | Render next server-specified Tumbling E and two choices. | GET next test, POST ordered response; API scores and updates staircase. Right run transitions to left. | Duplicate/out-of-order responses rejected; interruption, changed config, missing evidence can require recalibration or inconclusive. |
| 8. Report | Show per-eye outcome only if report-generation gates permit. | Quality check, then complete; report and result records persisted. Inconclusive report stores null values and reason/status. | No unsupported number is emitted; report is explicit no-result and downloadable if persisted. |

### Backend state machine

```text
CREATED -> CONSENTED -> CALIBRATING -> READY -> TESTING_RIGHT_EYE -> TESTING_LEFT_EYE -> VALIDATING -> COMPLETED
    |           |             |           |                |                  |              |
  CANCELLED   CANCELLED   RECALIBRATION_REQUIRED <--------+------------------+--------------+
                              |                                                        
                              +-> CALIBRATING                         -> INCONCLUSIVE / CANCELLED
```

The exact transition allowlist is `backend/iris_api/modules/examination/state_machine.py`. `transition()` raises `INVALID_EXAMINATION_TRANSITION` for disallowed changes. Examination router functions lock session rows for mutating progression, enforce ownership and current state, validate trial order and fingerprint, and persist before returning. The frontend must reconcile from `exam.status` after a request, not infer success from button clicks. A valid calibration does not mean the task is clinically valid.

### Recalibration and no-result behavior

Calibration failures include wrong viewing-distance range, visual zoom, failed environment attestation, camera permission denial, fewer than 10 camera samples, unstable relative position, low face-presence fraction, exposure outside its engineering band, viewport fit and target renderability. The backend returns reason codes and a status. Failed but potentially correctable conditions enter `RECALIBRATION_REQUIRED`; unsupported display geometry becomes `INCONCLUSIVE` and persists a no-result report. The scan UI has mapped explanations and optional Adaption paraphrasing. Calibration evidence that remains valid (such as the user-measured display width) can be retained by the UI while camera evidence is refreshed; the API still validates each submitted calibration as a whole.

### Data produced

Consent record; exam session/protocol version; user-reported device/display/distance and environment metadata; calibration row; right/left test runs; ordered selected direction/correctness records; quality assessment; optional eye result records only when gates allow; screening report with method and provenance. Camera frames and raw meshes are not persisted.

## 7. Scientific and mathematical foundations

### 7.1 General concepts versus actual IRIS output

Visual acuity describes resolution of spatial detail under specified testing conditions. A common optotype convention defines a reference optotype as five arcminutes high at the reference acuity level, with strokes/gaps near one arcminute. The pilot uses a custom 5×5 Tumbling E vector, target orientation and response task. It does not use a licensed ETDRS chart, does not inherit clinical validation from the convention, and its returned logMAR-labelled threshold is explicitly a software pilot outcome.

MAR means minimum angle of resolution. For logMAR `L`, MAR in arcminutes is `10^L`. The familiar decimal acuity relation is `10^(-L)`. Snellen denominator notation can be written `20 × 10^L` for a 20-foot numerator. These are representation relationships, not evidence that IRIS output is equivalent to a clinical chart score.

### 7.2 Implemented display geometry

In `backend/iris_api/modules/optics/geometry.py`:

1. `css_pixels_per_mm = screen_width_css_px / display_width_mm`
2. `mm_per_css_px = display_width_mm / screen_width_css_px`
3. `MAR_arcmin = 10^logMAR`
4. `theta_rad = (5 × MAR_arcmin / 60) × π/180`
5. `optotype_height_mm = 2 × distance_mm × tan(theta_rad/2)`
6. `height_css_px = height_mm / mm_per_css_px`
7. `height_device_px = height_css_px × device_pixel_ratio`
8. `stroke_width_mm = height_mm / 5`

The small-angle geometry is expressed via tangent, not merely a linear approximation. Variables: display width in user-measured millimetres; browser screen width in CSS pixels; viewing distance in millimetres; DPR dimensionless; target size in millimetres/CSS/device pixels. Browser CSS width, physical panel width and raster device-pixel ratio are different quantities.

**Worked example, mathematics only:** at 4,000 mm, `L=0`, MAR is 1 arcminute and the 5-arcminute target height is `2(4000)tan(2.5 arcmin) ≈ 5.818 mm`. If a user reports a 300 mm-wide panel mapped to 1,920 CSS px, scale is 6.4 CSS px/mm, or 0.15625 mm/CSS px. Target height is about 37.23 CSS px. At DPR 2, that is about 74.46 device pixels. This example illustrates the formula only; a browser/device with those values is not thereby calibrated or clinically validated.

`minimum_renderable_logmar()` inverts the geometry to find the smallest target that is at least 10 device pixels high. The threshold is a software display gate, not a validated acuity cutoff. `minimum_renderable_logmar` limits the staircase floor. `configuration_fingerprint()` hashes screen and viewport CSS dimensions, DPR, visual viewport scale and orientation; an altered configuration invalidates continued testing.

### 7.3 Calibration assumptions and limits

The user measures the active display panel width physically, reports distance, and attests to room/display conditions. Browser zoom is screened through `visual_viewport_scale` approximately within 0.99–1.01. Required nominal distances are 400 mm near, tolerance ±20 mm, and 4,000 mm distance, tolerance ±50 mm. These are configured protocol gates, not individually measured truth. The browser cannot verify ruler accuracy, luminance, ambient lux, glare, wall geometry, true screen dimensions, or a physical 4 m distance. Face landmarks from an ordinary monocular webcam are not used to claim absolute distance.

### 7.4 Adaptive threshold and reporting

The test chooses among four Tumbling E directions. It is a two-alternative forced-choice (2AFC) task: the target is shown alongside one distractor; user selects one presented direction. A fixed 2-down/1-up staircase decreases logMAR by 0.1 after two consecutive correct responses and increases by 0.1 after an incorrect response. This is intended to converge near a target performance level under its psychophysical assumptions; it is not a validated clinical threshold method here.

The end condition is six direction reversals, maximum 40 trials per eye. `threshold_from_reversals()` takes the mean of the latest six reversal levels. Fewer than six returns `None`. An “easy-level inconsistency” check considers the start level (`L=1.0`); at least five such trials with three or more incorrect responses are flagged. Full reliability logic is in the examination router and quality checks. There is no confidence interval or arbitrary confidence percentage. Software tests verify repeatability and code paths only.

### 7.5 What acuity cannot say

A visual acuity response alone cannot provide a spectacle prescription. Refraction requires optical measurement/procedures and qualified interpretation. IRIS does not output sphere, cylinder, axis, diagnosis or a clinically reliable refractive estimate. A future refractive feature would require a separately justified method, legal/IP review, appropriately calibrated equipment, robust device-specific validation, prospective comparison with professional refraction, representative populations, safety/usability evidence, regulatory/intended-use review and qualified clinical governance. The smartphone moving-device studies cited in `docs/EXAMINATION.md` do not establish transferability to a stationary laptop/webcam.

## 8. Adaptive examination algorithm

### Exact progression

```text
initialize each eye at logMAR 1.0, trial_count 0, reversals []
while not stopped and trial_count < 40:
    derive reproducible SHA-256-seeded trial from exam + eye + number + protocol version
    choose target among up/right/down/left, choose one different distractor, shuffle pair
    return target and choices with physical/CSS dimensions
    accept only next expected trial ID and a choice in that pair
    correctness = selected_direction == target_orientation
    if correct:
        after 2 consecutive correct: reduce logMAR by 0.1 (smaller target)
        otherwise retain level
    else:
        increase logMAR by 0.1 (larger target), reset correct streak
    if direction of level change flips: record previous level as reversal
    stop on six reversals, renderability floor, or maximum-trial rule
threshold = mean(last 6 reversals), only if six exist
```

Each right/left run has its own `TestRun.adaptive_state`. Randomness is deterministic for the session ID, laterality, trial number and protocol version. This helps reproducible test behavior and duplicate checking; it does not hide the target key from a technically capable user because the server returns orientation to the browser renderer. The backend still independently computes correctness from the submitted allowed answer.

### Worked staircase example

Start at `L=1.0`. First correct response leaves size unchanged and sets correct streak to one. Second consecutive correct moves to `L=0.9`. A wrong answer moves back to `L=1.0` and records a reversal at the preceding level. A sequence with no six reversals cannot yield a threshold. The code never invents a threshold to fill a chart.

### Integrity/reliability checks

- Session owner and current state must permit each operation.
- Matching 64-hex device fingerprint must accompany test progression.
- Only the next expected `trial-0001`, `trial-0002`, … is accepted.
- `test_responses` uniqueness prevents duplicate item records; row lock and explicit checks reject duplicate/out-of-order submissions.
- Right and left eye are distinct runs.
- Calibration, display configuration and camera summary gates apply before and during a run.
- Session duration is limited to 30 minutes in the router.
- Insufficient reversals, easy-level inconsistency, missing runs, changed display, interruption or failed quality evidence prevent numeric output or produce inconclusive status.
- Quality status refers to engineering conditions, not clinical accuracy.

## 9. Browser camera and MediaPipe

`frontend/lib/examination/device.ts` is the client-side camera/device helper, called by `frontend/components/scan/scan-experience.tsx`. The browser asks for camera access through `navigator.mediaDevices.getUserMedia`; the user can deny it. A local video stream is passed into the pinned `@mediapipe/tasks-vision` Face Landmarker after loading local WASM runtime and model files. The detector returns normalized face landmarks for frames; the client computes coarse sample aggregates such as face visibility, relative position movement and exposure band. The backend schema accepts only aggregate values, never a frame, landmark array or mesh. Browser output is client-derived and not cryptographically attested.

### Resource and execution model

- `frontend/public/mediapipe/wasm/` hosts the package runtime; `models/face_landmarker.task` hosts the fixed model. `scripts/prepare-mediapipe-assets.mjs` verifies the model checksum and copies pinned package assets during preparation/build.
- The camera feed and inference remain in the current page process. GPU is attempted, CPU fallback is supported. Browser implementation can vary by device and browser permissions.
- Video tracks and landmarker resources are stopped/disposed on step exit, failure or unmount; service-worker cache uses successful same-origin asset responses.
- Permission denied, unsupported API, runtime load error, model error, no face/multiple face, stream interruption and unstable movement have distinct UI handling.

### What it can and cannot establish

The code uses the detector as an engineering position/visibility aid. The documented implementation does not establish physically accurate viewing distance, pupil/retinal measurements, refraction, eye health or clinical-quality eye isolation. The full audit did not include a consenting live webcam session; a generated blank-stream fixture showed local runtime initialization and increasing processed-frame samples but correctly detected no face. No claim of real-face accuracy or physical webcam performance follows.

### Recorded camera failure

The earlier Scan screen displayed zero local samples and “Failed to fetch.” Source order showed camera permission/stream setup succeeded before MediaPipe fileset/model initialization; previously the runtime and model were fetched from external CDNs. That external dependency was removed and files were pinned/self-hosted. The original network trace had expired, so whether the specific remote failure was DNS, network policy, CSP or transient transport is unknown. Tests later confirmed local asset HTTP responses and blank-stream startup, not real-face detection.

### Calibration redirect loop

The backend records a failed calibration and `RECALIBRATION_REQUIRED` when relative position is unstable. In the reported live session all attempts failed for `relative_position_not_stable`; this was a legitimate rejection. The frontend's defect was routing every failure back to screen calibration and reusing an old camera baseline, causing an apparent loop. The correction routes according to backend status/reason, forces fresh camera-position sampling when needed, retains valid screen width/distance values, prevents duplicate submissions, reconciles start errors with server state and treats unknown states as inconclusive. The UI now discloses failed reasons. This does not loosen science gates or prove that physical camera checks work on every device.

## 10. Adaption AI deep dive

### What the integration terms mean

- **MCP:** Model Context Protocol, a tool interface through which an agent can inspect or invoke service capabilities. MCP discovery is not itself a production runtime integration.
- **Invent-a-Dataset:** Adaption workflow used to create synthetic instruction examples. Generated text is not human-labeled clinical truth.
- **Adaptive Data:** dataset processing/management capability. A dataset artifact can be generated or transformed without training a model.
- **AutoScientist:** model-adaptation/training workflow. No IRIS AutoScientist run is present.
- **Hosted inference:** request to a hosted model endpoint at application runtime. This is distinct from dataset creation, retrieval indexing and fine-tuning.

### Verified resource and provenance

`docs/ADAPTION_EVIDENCE.md`, `docs/ADAPTION_DATASET.md`, and `docs/PROGRESS.md` record the Invent-a-Dataset pilot:

| Field | Verified evidence |
|---|---|
| Dataset | IRIS Adaptive Intelligence Safety Pilot 100 |
| Dataset ID | `8e706a34-5a0d-4456-ab28-b07bf237b509` |
| Processed examples | 100 |
| State | Succeeded in refreshed inventory |
| Platform quality | B / 9.0 before processing, B / 8.2 after processing; not model quality or safety performance |
| Runtime model observed | `deepseek-v4-flash` through Adaption Chat Completions |
| Hosted Adaption stack | None discovered |
| AutoScientist run / fine-tuned IRIS model | None |
| Retrieval index | None verified; application file-search/citation path is not wired |
| Independent held-out set | 48 cases in repository, pending human label review; no benchmark run claimed |

The user approved a ten-credit estimate before generation. Export audit found a very long completion outlier, sparse Hindi coverage, uneven scenario coverage, and insufficiently explicit prohibited-behavior structure. This synthetic corpus is not a medical evidence base and is not cleared for training or a safety claim. A representative desired record should have: scenario ID/family, structured backend state code, context allowlist, locale, accessibility need, user-safe response, prohibited action/phrase, abstention rationale, and provenance label `synthetic`. The exported dataset's actual two-field `enhanced_prompt`/`enhanced_completion` format is less structured than that desired schema; do not describe desired fields as existing rows.

### Runtime request flow and boundaries

`backend/iris_api/modules/adaption/service.py` implements `AdaptionAdapter`. It posts to the Chat Completions URL using server-side settings, strict JSON Schema response format, `store: false`, max 500 tokens, temperature 0.1, 12-second timeout and one retry only for connection establishment failure. Prompt policy says only explain supplied backend state, never diagnose/calculate/modify results, abstain when context is insufficient, use only allowed source IDs, and treat context as untrusted data. The adapter validates Pydantic output, locale equality, a Hindi Devanagari presence check, source ID allowlist and several unsafe phrase/diopter patterns. These regular-expression checks are defense in depth, not a medical-safety classifier. Provider/parse/timeouts fall back to deterministic text.

`backend/iris_api/modules/intelligence/router.py` adds ownership, exact Origin, CSRF and process-local 20/minute rate control before constructing `SafeTaskInput`. Relevant endpoints are examination guidance, calibration assistance, report explanation and educational assistance. Report context excludes numeric results/identifiers. Educational assistance intentionally falls back because all source material is pending qualified review and retrieval/citation is not implemented. Adaption cannot select stimuli, validate calibration, set report status or write measurements.

### What Adaption adds versus deterministic baseline

It can rephrase a backend-selected failure or status into concise contextual English/Hindi-format guidance and accessibility-conscious language. The baseline already controls safe facts, flow and fallback. A live call and visible response through Next.js → FastAPI → Neon authorization → Adaption were recorded, including provider HTTP 200 and model ID. That demonstrates connectivity and formatting. No controlled held-out comparison shows improved clarity, factuality, accessibility, safety, latency or multilingual parity. The benefit is therefore a demonstrated optional interaction, not a measured quality improvement.

### Evaluation design and current result

The held-out set is 48 cases (four per 12 scenario families) and must remain outside any training set. Current labels are pending independent review; no baseline/adapted score is validly available. A defensible future evaluation should freeze a versioned reviewed test set, use identical prompts/context for baseline and candidate, blind at least two qualified reviewers, define rubrics before inference, record invalid schemas/abstentions/latency, adjudicate disagreements, and report counts plus uncertainty. Metrics: grounded claim accuracy against approved references, instruction clarity, appropriate abstention, accessibility task completion, reviewed translation consistency, structured-output validity, unsupported-claim rate, and latency. This must not be represented as a clinical test.

### Privacy and safety boundary

No raw webcam footage, facial meshes, direct identifiers or full response sequences are sent. The adapter receives state code, a bounded summary, locale, fixed accessibility preferences and allowlisted source IDs. It cannot modify the backend outcome. `store:false` is requested from the provider, but production processor/retention terms and jurisdiction review remain open. Safe deterministic examination, report access and article reading continue when Adaption is disabled or unavailable.

## 11. HTTP API reference

FastAPI exposes OpenAPI at `/openapi.json`, Swagger at `/docs`, operational health at `/health/live` and `/health/ready`, with product routes under `/api/v1`. The exact schema is authoritative in current source/OpenAPI. Pydantic `ConfigDict(extra="forbid")` appears on sensitive request types; bounds and `Literal` enums constrain fields. Errors use a stable `error` envelope with code/message/request ID. Middleware logs route template, method, status, request ID and duration, not body, query values or caller-supplied IDs. CORS allowlists configured origins; normal browser path is same-origin Next proxy.

| Method | Path | Purpose and access |
|---|---|---|
| GET | `/health/live` | Process alive, public. |
| GET | `/health/ready` | Real DB `SELECT 1`, public readiness. |
| GET | `/api/v1/content/{slug}` | Published backend content, public. |
| POST / GET | `/api/v1/auth/guest`, `/api/v1/auth/me` | Create/restore guest; inspect anonymous/guest/demo principal. |
| POST | `/api/v1/auth/login` | Guest + Origin + CSRF, sole configured demo account. |
| POST | `/api/v1/auth/logout` | Revoke session, continue as fresh guest. |
| GET | `/api/v1/examinations/protocol` | Active protocol and backend guide, public. |
| POST | `/api/v1/examinations` | Create exam, owner session; demo account blocked. |
| GET | `/api/v1/examinations/{id}` | Owner-only state. |
| POST | `/api/v1/examinations/{id}/consent` | Record versioned consent; CSRF/Origin. |
| POST | `/api/v1/examinations/{id}/calibrate` | Persist evaluated display/distance/camera summary. |
| POST | `/api/v1/examinations/{id}/start` | Start if consent/calibration/fingerprint valid. |
| GET | `/api/v1/examinations/{id}/next-test` | Return current deterministic stimulus. |
| POST | `/api/v1/examinations/{id}/responses` | Validate ordered selection and advance staircase. |
| POST | `/api/v1/examinations/{id}/pause` | Request recalibration for allowlisted change reason. |
| POST | `/api/v1/examinations/{id}/quality-check` | Run evidence/reliability gates. |
| POST | `/api/v1/examinations/{id}/complete` | Persist completed or no-result report only after gates. |
| GET | `/api/v1/examinations/{id}/report` | Owned exam report. |
| POST | `/api/v1/examinations/{id}/cancel` | Cancel without numeric result. |
| GET | `/api/v1/reports/{id}` | Owner report; foreign and unknown both 404. |
| GET | `/api/v1/reports/{id}/download` | Escaped HTML attachment, owner-only. |
| GET | `/api/v1/monitor/history`, `/trends`, `/preferences` | Demo-only synthetic archive/trend/preferences. |
| PUT | `/api/v1/monitor/preferences` | Demo-only allowlisted preference mutation. |
| GET | `/api/v1/insights/categories` | Published category list. |
| GET | `/api/v1/insights/articles` | Filtered, paginated articles. |
| GET | `/api/v1/insights/articles/{slug}` | Article and source references/review status. |
| GET | `/api/v1/insights/search` | PostgreSQL full-text search. |
| GET | `/api/v1/insights/featured`, `/recommended` | Featured and related content. |
| POST | `/api/v1/insights/articles/{slug}/assistance` | Review-gated deterministic educational fallback. |
| POST | `/api/v1/intelligence/examination-guidance` | Owner-scoped optional explanation. |
| POST | `/api/v1/intelligence/calibration-assistance` | Backend reason explanation, optional Adaption. |
| POST | `/api/v1/intelligence/report-explanation` | Owner report status/quality explanation, excludes values. |
| POST | `/api/v1/intelligence/educational-assistance` | Currently source-review/index gated fallback. |

### Route contracts, frontend callers and failure behavior

The following route notes pair current API behavior with the responsible UI/API client. Shared rules: Pydantic rejects malformed/extra fields on strict request models; unknown or foreign protected resources are concealed as 404; disallowed state/order/configuration changes are 409; invalid input is 422; service/database outages use 5xx or deterministic AI fallback. Mutations require a valid session, CSRF header and exact Origin unless explicitly public. Response details are defined by schemas under `backend/iris_api/modules/*/schemas.py`; FastAPI OpenAPI is the exact machine-readable contract.

| Route group / request | Response and checks | Frontend / common failures |
|---|---|---|
| `GET /health/live`, `/health/ready` (no body) | Liveness JSON; readiness runs database `SELECT 1`. | Operator/Render health check. Readiness can fail if Neon is unreachable. API root `/` has no route. |
| `GET /content/{slug}` (path slug) | `HomeContent`; published content version required, missing version returns `CONTENT_VERSION_UNAVAILABLE` 503. | Landing client/snapshot sync. |
| `POST /auth/guest` (cookie restore/create) | Message and guest principal/session cookies; exact Origin, expiry cleanup. | API client invoked when exam starts. DB failures surface as request errors. |
| `GET /auth/me` | Anonymous/guest/demo principal, no-store. | Navigation/auth hydration; 401/expired resolves anonymous. |
| `POST /auth/login` `{username,passcode}` | Message/principal; active guest + CSRF/Origin, generic failure and lockout. | `/login`. No credential in response/log. Invalid credentials do not authenticate. |
| `POST /auth/logout` (CSRF) | Revoke current session and issue new guest session. | Navigation/login controls. Expired/CSRF-invalid session fails safely. |
| `GET /examinations/protocol` | Active protocol key/version, not-validated status and guide. | Scan loads guide before welcome. Missing active protocol is 503; retry UI exists. |
| `POST /examinations` `{module, device_class:"laptop"}` | New owner-bound exam, protocol and status. `Literal` restricts module/device; demo user denied. | Scan starts session. Unsupported module/device or no guest auth is rejected. |
| `GET /examinations/{id}` | Owned `ExamSessionResponse`; protocol/status/current eye. | Scan refresh/reconciliation. Foreign/unknown ID is 404. |
| `POST /examinations/{id}/consent` `{accepted, consent_version}` | Updated exam status; accepted consent must match current version. | Consent stage. False/missing consent cannot advance. |
| `POST /examinations/{id}/calibrate` | `{display_width_mm, screen/viewport CSS dimensions, DPR, viewport scale, distance, orientation, environment, camera aggregates}` -> passed/failed/unsupported, reason codes, scale, floor, fingerprint and exam state. Field bounds plus engineering rules apply. | Screen/distance and position stages. A returned failed evaluation is normally 200 with explicit reasons; schema failure 422. |
| `POST /examinations/{id}/start` `{device_configuration_fingerprint}` | Message + authoritative exam status, starts right-eye run only if READY and latest calibration passes. | Eye preparation. Stale fingerprint/missing calibration yields 409/recalibration. |
| `GET /examinations/{id}/next-test` + `X-IRIS-Device-Fingerprint` | Trial ID, target orientation, two choices, logMAR, dimensions, eye and method version. Owner/state/fingerprint/run checked. | Scan stimulus requests each trial. No pending trial or changed display is 409. |
| `POST /examinations/{id}/responses` `{trial_id,selected_direction,fingerprint}` | Updated exam/eye state; server computes correctness and advances staircase. | Scan keyboard/voice response controls. Duplicate/out-of-order item is 409; direction outside choices is 422. |
| `POST /examinations/{id}/pause` `{reason_code}` | Exam state requiring calibration; reason must be enum. | Client detects changed display/position/environment. Invalid reason is 422. |
| `POST /examinations/{id}/quality-check` `{fingerprint,camera flags}` | Engineering checks, session state and `clinical_accuracy:"not_validated"`. Missing/stale evidence fails or blocks. | Scan reliability stage. It is never a clinical-accuracy score. |
| `POST /examinations/{id}/complete` (owner/CSRF) | Status/report persisted only if required eye runs/evidence gates are adequate; otherwise inconclusive/no numeric result. | Scan report navigation. Invalid stage is 409; insufficient evidence does not get filled with a number. |
| `GET /examinations/{id}/report`, `GET /reports/{id}` | Owner report data; status, per-eye result entries/null, quality, protocol/provenance/limitations. | Scan result and `/reports/[id]`. Unknown/foreign 404; private no-store. |
| `GET /reports/{id}/download` | Escaped HTML attachment, owner checked, no-store. | Report download action. Unknown/foreign 404. |
| `POST /examinations/{id}/cancel` | Cancelled status; no numeric result. | Exit clinic/cancel flow. State guard prevents invalid transition. |
| `GET /monitor/history`, `/trends`, `/preferences`; `PUT /preferences` | Synthetic-only history, no-data trend or backend outcomes, allowlisted accessibility preference values. Demo auth required; update also CSRF/Origin. | `/monitor`. Unauthorized 401/403; no numeric synthetic history initially. |
| `GET /insights/categories`, `/articles`, `/featured`, `/recommended`, `/search` | Paginated/category/search cards, featured or deterministic related results. Page 1..10000, size 1..50, query 2..120 chars, published rows only. | `/insights` and article detail. Invalid query 422; DB outage produces visible error/fallback behavior. |
| `GET /insights/articles/{slug}` | Structured article body, category, review disclosure, sources/claim scopes and related articles. | `/insights/[slug]`. Missing slug 404. Content review status stays visible. |
| `POST /insights/articles/{slug}/assistance` | Source-linked deterministic fallback while review/index gates are closed; no provider call. | Article reading assistance. Invalid task/locale 422. |
| `POST /intelligence/examination-guidance` / `calibration-assistance` | Owner-scoped `IntelligenceResponse`; backend creates state summary, asks optional provider, validates output or uses fallback. | Scan assistant. 401/403/404/409/429 or fallback on provider errors. |
| `POST /intelligence/report-explanation` `{report_id,question_code,locale,preferences}` | Explanation generated from status/quality/outcome kinds, numeric values and identifiers excluded. | `/reports/[id]`. Owner/schema/rate failures do not change report. |
| `POST /intelligence/educational-assistance` `{article_slug,task,locale,preferences}` | Current deterministic fallback; approved source rows/retrieval required before live grounding. | Insights assistance UI. Not presented as grounded AI. |

### Example calibration contract (synthetic values)

```json
{
  "display_width_mm": 300,
  "screen_css_width": 1920,
  "screen_css_height": 1080,
  "viewport_css_width": 1440,
  "viewport_css_height": 850,
  "device_pixel_ratio": 2,
  "visual_viewport_scale": 1,
  "viewing_distance_mm": 400,
  "device_orientation": "landscape-primary",
  "environment": {
    "room_lighting_even": true,
    "screen_free_of_glare": true,
    "screen_brightness_at_max": true,
    "browser_fullscreen": true
  },
  "camera_access_granted": true,
  "camera_relative_position_stable": true,
  "camera_sample_count": 12,
  "camera_face_present_fraction": 0.95,
  "camera_exposure_in_band": true
}
```

This is an illustrative request only, not recorded user evidence or guaranteed success. It must include CSRF/origin/session and be sent only from the authorized owner context. A successful calibration response includes `status`, `reasons`, measurement basis, scale, renderability floor, fingerprint and authoritative `exam.status`. A failed payload normally returns HTTP 200 with `status=failed` and reasons because the evaluation itself succeeded; invalid schema is HTTP 422; wrong state may be 409; missing/foreign resource is 404.

### Content/search and intelligence contracts

Insights listing accepts validated pagination/filter/search query values and returns article cards plus page metadata. Article details return content, review disclosure, source records and claim scope. Exact field names are in `backend/iris_api/modules/insights/schemas.py`. Intelligence requests are allowlisted Pydantic task codes/locale/preferences plus owned resource IDs; client-authored medical context is rejected. Responses have `status`, `message`, `source_ids`, `model_id`, `prompt_version`. AI endpoints require active session, CSRF and exact Origin, and have a process-local 20 request/minute/session backstop. Production needs distributed enforcement.

## 12. Neon database architecture

### Migration sequence

Current documented development head: `98bc33a1d72f` (verified with Alembic/Neon on 2026-11-29/30). Sequence:

1. `0001_content_items` — original public homepage content.
2. `704a7f412177` — users/sessions/consents/exam/report/editorial foundation.
3. `e49eb67704d3` — exam state checks, adaptive state and laptop pilot protocol.
4. `7f30a4d6c291` — landing content v2 and source provenance.
5. `98bc33a1d72f` — Insights full-text search fields/index and seed catalog.

Alembic uses the conventional `upgrade head` and `current` workflow; runtime uses pooled DB URL and migrations prefer direct URL with NullPool. The documented development DB uses PostgreSQL 17 on Neon. Do not disclose URLs or credentials.

### Entity relationship summary

```text
users 1--* auth_sessions
users 1--* consents 1--* exam_sessions *--1 exam_protocols
 guest_sessions 1--* consents      exam_sessions 1--* device_calibrations
 guest_sessions 1--* exam_sessions                  1--* test_runs 1--* test_responses
                                                     1--* quality_assessments
                                                     1--* eye_results
                                                     1--1 screening_reports
categories 1--* articles *--* medical_sources (through article_sources)
users 1--* audit_logs (actor set null on deletion)
users 1--1 user_preferences
site_content / translations / legacy content_items are separately versioned content records
```

### Tables and important constraints

| Table | Purpose / core relations |
|---|---|
| `users` | UUID, normalized unique username, Argon2id password hash, active/demo flags, lockout state; partial unique index limits one demo user. |
| `auth_sessions` | User-owned expiry/revocation, unique token hash and CSRF-token hash. |
| `guest_sessions` | Opaque token/CSRF hashes, expiry/revocation; guest exam ownership boundary. |
| `consents` | Exactly one owner among user or guest, consent code/version/grant/revoke timestamps. |
| `user_preferences` | User locale/accessibility JSONB. |
| `exam_protocols` | Unique key/version, status check, JSONB definition and provenance/reviewer fields. |
| `exam_sessions` | Exactly one owner, protocol FK restricted on delete, consent ownership composite FKs, state/module/current-eye checks, configuration fingerprint, synthetic flag and device metadata. |
| `device_calibrations` | Session FK, calibration version/status and parameter JSONB. |
| `test_runs` | Per-eye/test sequence, adaptive state JSONB, unique exam/test/sequence and status. |
| `test_responses` | Ordered response JSONB, unique run/item. |
| `quality_assessments` | Session/run relationship, status and checks details. |
| `eye_results` | Laterality, numeric or label value required, method version, provenance and validity. No eye result is created merely to fill a report. |
| `screening_reports` | Unique exam report, JSONB result/limitation data, synthetic provenance and timestamps. |
| `categories`, `articles` | Hierarchical category and unique article slug; review-status checks, source/publication metadata, English tsvector GIN search index. |
| `medical_sources` | Unique canonical URL, review status and reviewer metadata. |
| `article_sources` | Article/source join plus claim scope. |
| `site_content` | Structured versioned site copy/metadata. |
| `translations` | Locale/key/version translation records. |
| `audit_logs` | Event metadata and nullable actor references; avoid sensitive body logging. |
| `content_items` | Legacy Phase 02 homepage row retained by migration history. |

UUIDs, UTC timestamps, foreign keys, indexes, uniqueness and check constraints are defined in `models.py` and migrations. Guest/user ownership is exclusive. Guest deletion cascades owned consent/exam data. Exam-dependent responses/reports cascade from exam. Protocol deletion is restricted while referenced. Source deletion is restricted when claim links require it. The demo account may only own synthetic examinations/reports; a database trigger enforces this. Demo history is not a personal archive and exam creation for the shared account is blocked.

### Seeded editorial/demo counts (dated evidence)

At the Phase 12 Neon snapshot in `docs/KNOWN_LIMITATIONS.md`/`docs/PROGRESS.md`: 8 categories, 16 articles, 11 medical sources, 30 article-source links; every article/source remained pending qualified review. The demo account had 3 synthetic reports with no numeric outcomes. These are dated development snapshot counts and may change; they are not read live as part of this handbook generation. Integration testing had also created guest sessions, incomplete exams and test calibration metadata; no cleanup was performed because deletion would be destructive. Guest expiration cleanup is opportunistic on guest creation; no scheduled deletion job exists.

## 13. IRIS Monitor

`frontend/app/monitor/page.tsx` renders the demo-only dashboard and charts; backend `modules/monitor/router.py` restricts history, trend and preferences to the sole demo identity. The history query filters both exam and report synthetic flags. Seed helper `modules/monitor/seed.py` creates three explicitly synthetic `INCONCLUSIVE` examples, with null eye values and no numeric trend. `GET /api/v1/monitor/trends` returns backend-recorded pilot outcomes or an explicit empty state. It is not a disease progression model.

Report detail lives at `/reports/[id]`; backend `modules/reports/router.py` checks owner, serializes the report and emits an escaped HTML download. Guest report ownership does not transfer at login. Historical differences can reflect calibration, display, response, environment, random task sequence or software conditions. They cannot automatically be interpreted as clinical change. Final audit documented a repeated Monitor reload/loading-state issue despite one isolated retry pass; disclose this as unresolved.

## 14. IRIS Insights

Insights is a backend-managed editorial catalog, with frontend pages at `/insights` and `/insights/[slug]`. Categories, articles, sources, publication dates, review labels and related content are served from Neon through FastAPI. PostgreSQL uses a generated English full-text expression with a GIN index; category filtering, pagination, featured and recommended routes are in `modules/insights/router.py`. Article-source claim scopes preserve attribution. Browser tests exercised live browse/search/filter/pagination/detail/source paths.

The database seed includes 8 categories, 16 articles, 11 references and 30 link records at the documented snapshot. All 16 articles and 11 source records were `pending`; UI must not call them medically reviewed. The source references include NEI, AAO and other authoritative pages, but a URL association is traceability, not endorsement or review. Search is English PostgreSQL full-text search, not multilingual semantic retrieval. Reading controls include text-size adjustment and browser speech synthesis where supported. Speech synthesis is controlled by browser/device and text is not sent to the backend by that feature.

Adaption educational assistance remains deterministic fallback: pending review material is not sent to ungrounded chat and no retrieval/citation validation pipeline exists. Offline behavior uses generated public snapshots and may support local filtering/search, clearly identified as saved/stale content; it is read-only.

## 15. Creative frontend engineering

### Design system

The visual identity is Clinical Futurism × Kinetic Editorial Design × Spatial Healthcare UI. Tokens include Deep Iris `#202B46`, Cobalt `#3559C7`, Powder Blue `#8DB9F0`, Lavender `#E9E8F8`, Pearl `#F8FAFC`, Peach `#F5B69E`, Teal `#087F75`, and dark page background `#212121`. Manrope and Inter are loaded with `next/font`; no additional editorial serif is loaded even though the landing display treatment is refined. Shared CSS token/layout layer is `frontend/app/globals.css`.

Shared components include navigation/footer, button, accessible dialog, article card, `TiltCard`, theme toggle, motion text/animated section, section heading, UI loading/error/empty/quality states and responsive chart container. A developer-only showcase lives at `/dev/design-system` and is excluded in production.

### Particle iris and scroll story

`iris-particle-hero.tsx` and `landing-story.tsx` combine R3F, Three.js and GLSL. The renderer draws custom iris/pupil points and fibers; an earlier missing base `position` attribute caused a static/blank fallback, then was fixed. Current browser evidence reports WebGL rendering and a capped budget up to 11,800 points on fine pointer, 5,200 on coarse pointer. Fine-pointer interaction shifts the object/particles; GSAP ScrollTrigger controls assembly/dissolution progress, reverse scroll reconstructs. Anime.js owns selected text/counter and small interactions. Lazy dynamic import, visibility pause, DPR cap, cleanup and CSS fallback reduce resource use. Headless WebGL and screenshots are evidence of rendering, not physical GPU frame time, thermal stability or FPS.

### Motion ownership and transforms

- GSAP owns major scroll timelines and reverts contexts on cleanup.
- Anime.js owns glyph reveals, liquid transition and micro-interactions.
- CSS owns card tilt and hover depth.
- R3F owns particle scene transforms/shaders.

Separating transform ownership avoids competing animation writers. Card tilt maps pointer X/Y around the card center into bounded rotations (up to roughly 8 degrees), position-based glare and spring-back. Touch/reduced-motion paths stay flat. It is excluded from test targets and measurement surfaces.

### Liquid theme transition

Theme preference persists through next-themes. An SVG turbulence/displacement mask expands to cover viewport, theme changes under coverage, then mask contracts. The latest implementation aims for continuous, reversible edges; evidence contains both directions. On reduced-motion and Scan measurement surfaces, switching is immediate to protect stimulus contrast. A full transition still depends on browser support/animation environment.

### Spatial clinic

Spatial cards, floating panels, procedural clinic iris and restrained depth are scoped to `/scan` preparation/welcome states. Before actual stimuli the clinic iris unmounts. Optical target canvas/surface remains flat, opaque and unanimated. This is a measurement integrity boundary, not merely a visual preference.

### Responsive/accessibility behavior

Reduced-motion and static/WebGL-free paths, keyboard-operable controls, visible focus, semantic dialog behavior, responsive 1440/768/390 captures, text-size and high contrast tools are implemented. Selected axe checks passed in recorded runs. This is not a full WCAG conformance audit or assistive-technology validation.

## 16. Authentication, security and privacy

### Sessions and permissions

Visitors browse anonymously; a guest session is created when beginning an exam or entering the login flow. Opaque random cookie tokens are hashed before storage; password hash uses Argon2id. `iris_session` is HTTP-only, and a separate CSRF token cookie is sent in a header for mutating requests. SameSite Strict, configured Secure, exact allowed Origin, expiry and server-side revocation are enforced. One demo account only, no registration/OAuth/OTP/recovery. The shared account is synthetic-only and blocked from exams.

`get_owned_exam_session` and `_owned_report` scope rows to the principal; foreign and missing report IDs both return 404. Composite FKs bind consent to matching owner. The login UI intentionally has public demo hints; do not reuse the shared demo credential for any real account. This handbook omits credential values.

### Data minimization and external AI

No raw video or mesh is sent to API or persisted. Calibration receives aggregated movement/face/exposure flags plus display/environment values. Report explanations omit numeric measurement values and direct identifiers. Provider requests originate server-side and ask for `store:false`. Article content is not sent until review/grounding gates exist. Secret settings are backend environment only. Runtime logs omit request bodies, query contents and user/session identifiers.

### Controls versus remaining security work

Implemented: Pydantic bounds/allowlists, ownership, CSRF/Origin, secure cookie configuration, token hashing, password hashing, SQLAlchemy parameterization, migration constraints, safe HTML escaping for report download, request IDs, minimized logs, no-store on private/AI responses, configured CORS and no DB credentials in frontend.

Remaining: production TLS/cookie and secret rotation evidence; processor/jurisdiction/consent review; distributed rate limit (current AI limiter is per-process); scheduled retention/deletion, user export/deletion workflow, backup/restore rehearsal, incident response, production monitoring and independent security assessment. These are not claims of HIPAA/GDPR or other compliance.

## 17. PWA, deployment and performance

### Local development

Prerequisites: Node >=20.9, npm workspaces, Python 3.14 with `uv`, and authorized `.env` for backend database configuration. Never paste secrets into a frontend `.env` or public build variable. At repository root:

```bash
npm install
npm run dev
```

The root script runs API on `127.0.0.1:8000` and Next.js on `127.0.0.1:3000` concurrently. Browser open `http://127.0.0.1:3000`; readiness check `http://127.0.0.1:8000/health/ready`. If a port is already occupied, an existing process is running; do not launch another API on the same port. Development Next rewrite defaults to `http://127.0.0.1:8000`, configurable via server-side `IRIS_API_UPSTREAM`. API root `/` intentionally has no route and can return 404; use health route or `/docs`.

Database commands from root: `npm run db:current`, `npm run db:upgrade`; use only authorized dev DB. To build frontend `npm run build`, typecheck `npm run typecheck`; backend `cd backend && uv run pytest` and Ruff commands are in docs. These instructions document current repo scripts, they are not a fresh execution in this documentation task.

### Service worker behavior

The versioned worker precaches `/offline.html` and generated public home/Insights snapshots. A small allowlist permits public content/protocol/API cache where Cache-Control allows; search query requests, auth, exam writes/results, private reports and AI endpoints are excluded. Stale fallback is visibly marked and limited by policy. Offline state is read-only. No IndexedDB exam storage or background synchronization is implemented; results cannot be created or called backend-verified offline.

### Performance statements

The code caps point counts, renderer DPR, lazily imports the WebGL hero, pauses offscreen, and cleans up. Build and bundle sizes are not equivalent to runtime. No verified Lighthouse score, physical-device transfer size, FPS, webcam latency, memory, thermal or p95 API/DB performance exists. Do not give judges an invented performance number.

## 18. Testing and verification evidence

Evidence below is copied from dated `docs/PROGRESS.md`, `docs/PHASE11.5_REPORT.md`, `docs/PHASE11_AUDIT.md`, `docs/FINAL_AUDIT.md` and `docs/KNOWN_LIMITATIONS.md`. It is not a fresh run for this handbook.

| Check | Recorded outcome | What it establishes / does not establish |
|---|---|---|
| Backend regression | Phase 12: 26 passed; one existing Starlette/httpx deprecation warning. | Source-level software contracts; not clinical validity. |
| Ruff | Passed in Phase 12. | Lint quality. |
| Frontend typecheck | Passed in Phase 12. | TypeScript static check. |
| Next production build | Passed in Phase 12; nine routes reported generated/server rendered. | Buildability; not deployed runtime. |
| Browser suite | Phase 12: 23 passed, 1 Monitor cold reload failed, 1 opt-in Adaption call skipped. Separate Monitor retry passed once but repeated cold reload issue persisted. | Selected flows/screenshots; monitor unresolved. |
| Adaption live E2E | Prior isolated current-code flow: 1 passed, provider and app HTTP 200, model `deepseek-v4-flash`; logged token counts. | One connectivity/format/display integration; not safety or quality evaluation. |
| Playwright + axe selection | Selected WCAG 2.1 A/AA checks passed on specific pages; zero serious/critical in recorded check. | Selected rules only, not comprehensive accessibility conformance. |
| Science tests | Geometry, conversion, staircase, deterministic trials and state transitions tested. | Determinism/code behavior only. |
| Calibration rejection | Focused sample-count/unstable-position tests 2/2 passed. | Error handling with fixture payload; not real-camera stability. |
| Neon | Live migration head/current documented `98bc33a1d72f`; integrity check no new operations at Phase 11.5; real endpoint/DB flows documented. | Dated dev database state, not current live verification now. |
| MediaPipe | Asset hash/preparation, binary serving, denied-permission and generated blank-stream fixture passed. | Local loader/cleanup paths; not face detection on physical camera. |
| Physical clinical study | None. | No clinical accuracy, sensitivity, specificity, repeatability, screening outcome or prescription claim. |
| Deployment | Render YAML parse/build checks passed, no actual Render deployment. | Configuration preparation only. |

Tests are split between `backend/tests/` and `frontend/tests/e2e/`. Test data and service fixtures may be synthetic. The Phase 12 browser audit intentionally stopped before consent/actual stimulus/report from a human; its report screenshot is explicitly a synthetic no-result report. The history database snapshot includes test-created unfinished exam records.

## 19. Engineering challenges and lessons

| Challenge | Verified cause / fix | Lesson and remaining limit |
|---|---|---|
| Camera screen showed “Failed to fetch” | Camera stream setup preceded MediaPipe resolver/model fetch; runtime/model were remote. Assets pinned/self-hosted; explicit stage errors and GPU→CPU fallback added. | Remove fragile remote runtime dependencies, but blank fixtures do not validate real camera. Exact historical network fault cannot be recovered. |
| Calibration appeared to loop | Real failed reason was `relative_position_not_stable`; front end mapped all failures to screen step and reused old camera baseline. Route by backend reason/status and force fresh position sample. | Preserve backend authority and valid nonfailed inputs; never relabel a rejection as success. Real device flow remains unverified. |
| Screen ruler instruction confusion | A slider line had max 420 CSS px; on reported 1470 CSS width/300 mm active panel a nominal 100 mm line required ~490 CSS px, and the line was not used by backend geometry. Removed redundant line, asks panel width measured physically. | Inputs must have a documented mathematical role; do not mix CSS px and physical device px. |
| API returned 404 on root | No root route is registered. `/health/ready` and `/docs` are intended endpoints. | Verify service health at its health endpoint, not root URL. |
| Port conflicts | A previous FastAPI process occupied port 8000 and Next process port 3000. | API/web are separate processes and ports; `EADDRINUSE` means another listener exists. |
| Adaption route 404 | Old long-running API process did not register new intelligence router. Current-source isolated service passed; existing process left untouched. | Source and running process can be different versions; inspect OpenAPI and restart deliberately. |
| Neon sandbox connection error | Phase docs record DNS/TCP denial inside sandbox while authorized connection worked outside; not Neon hostname misconfiguration. | Distinguish network policy from database defects; do not replace database based on sandbox error. |
| Monitor reload stuck | Repeated cold full-page reload remained loading despite successful initial requests; one retry passed separately. | Keep unresolved regression visible and add reproduction before claiming fixed. |
| Theme switch had a pause/edge reveal | Coverage/mask timing and clipping required synchronized expansion, theme swap while covered, contraction. | Coordinate mask bounds and state timing; reduced-motion/Scan still immediate. |
| WebGL particle hero blank/static | Geometry lacked base position attribute and later point draw range/pupil detail was refined. | A scene compiling is not proof it renders; inspect actual renderer and captured states. |
| Offline requirements | Private exam data cannot safely be cached/queued without workflow and consent. | Explicit read-only offline support is safer than claiming full offline screening. |

## 20. Hackathon judge questions and answers

Answers are deliberately short and defensible. Expand with the referenced chapter when challenged.

### Product and innovation

1. **What is IRIS?** A browser-based prototype for preliminary visual-acuity screening and accessible eye-health explanations, not a diagnostic service.
2. **Who is it for?** People seeking a guided first look, plus researchers/designers exploring access and digital screening workflows.
3. **What problem does it address?** It explores whether a single-device browser can make an initial screening workflow easier to access and understand; impact is not yet measured.
4. **Why is one device important?** It keeps the display, local camera and responses in one session and avoids pairing/setup friction.
5. **How is it different from an online eye chart?** It has a guided setup, reported calibration, separate-eye 2AFC staircase, backend state and report persistence. It remains unvalidated.
6. **Can it replace an eye appointment?** No. It is not a diagnosis, prescription or comprehensive exam.
7. **What is genuinely novel here?** The product combines a careful single-device workflow, deterministic backend control, privacy-conscious local CV, an optional language assistance layer and an editorial spatial interface. We do not claim a novel validated clinical method.
8. **Why not just show a chart?** A chart can be quick but does not necessarily guide calibration, record state, isolate eyes, evaluate response progression or explain a no-result state. Those additions still need validation.

### System architecture

9. **Walk through the architecture.** Next.js renders, same-origin proxy sends API calls to FastAPI, FastAPI validates/state-controls and persists to Neon, and optional assistance calls Adaption.
10. **Why hybrid client/server?** Camera frames and stimuli need browser access; authoritative state, validation and persistence belong on the server.
11. **Why FastAPI?** Typed Python APIs and Pydantic contracts fit the existing scientific/server logic and expose OpenAPI.
12. **Why Next.js?** It supports the multi-route React app and server-side rewrite so the browser can use same-origin API calls.
13. **What is the backend’s source of truth?** Protocol, stage, response order/scoring, reliability decision, reports and persisted content records.
14. **What does the frontend control?** Presentation, local camera processing, stimulus drawing and user inputs. It cannot authoritatively advance the exam.
15. **Why not let the browser calculate?** A browser is user controlled and ephemeral; server validation and persistence make the flow auditable, though client input is still not tamper-proof.
16. **What happens if the API is down?** Public saved content may remain readable; exam, report verification and AI cannot be completed offline.

### Scientific methodology

17. **What does logMAR mean?** A logarithmic representation related to minimum angle of resolution: MAR arcminutes equals 10 raised to logMAR.
18. **What does a zero logMAR value mean in this code?** It is a task scale point where the 5-arcminute target convention is used; it is not a clinically validated patient result by itself.
19. **What formula sets target size?** `2 × distance × tan(visual-angle/2)` where angle is 5×10^L arcminutes converted to radians.
20. **How do CSS and device pixels differ?** CSS pixels are layout units; device pixels are raster units multiplied by device pixel ratio. Physical panel width is separately user measured.
21. **How is calibration done?** User reports active display width and viewing distance, browser geometry is checked, environment is attested, and camera summaries pass engineering gates.
22. **How accurate is it?** Unknown. No clinical reference comparison or physical-camera validation has established accuracy.
23. **Can it measure glasses power?** No. SPH/CYL/AXIS and refractive estimates are disabled.
24. **Why does visual acuity not equal prescription?** Acuity is a response to detail at a test condition; refraction requires separate optical measurement and clinical interpretation.
25. **Why require six reversals?** The implemented version-1 algorithm averages the latest six direction reversals; this is a code-defined stopping rule, not evidence the method is clinically adequate.
26. **What does quality pass mean?** The engineering conditions passed the coded gates. It does not mean a clinician-validated accurate measurement.
27. **How do you handle insufficient responses?** No threshold is returned when there are fewer than six reversals; report generation can be inconclusive.
28. **Can users cheat?** They can potentially inspect client-side target data; the answer is returned to render the test. This is not a tamper-resistant clinical assessment.

### Computer vision

29. **What does the webcam do?** Local MediaPipe face landmarks provide coarse face-presence and relative movement summaries.
30. **Does it calculate viewing distance?** No. It cannot establish absolute physical distance from an ordinary webcam in this implementation.
31. **Does video leave the browser?** The application sends aggregate fields, not frames or raw meshes. Browser/provider privacy still depends on device/runtime and deployment context.
32. **What caused the camera failure?** Historical source flow showed MediaPipe initialization depended on remote WASM/model fetching after stream setup. Assets are now self-hosted; exact original network cause was not recoverable.
33. **Was real face detection tested?** The recorded fixture was a blank stream. A live consenting webcam validation is still outstanding.
34. **Why MediaPipe?** It provides local face landmark inference in the browser; alternatives include native platform CV or server processing, but server upload would increase privacy and bandwidth risk.

### Algorithms

35. **What makes IRIS adaptive?** A deterministic server-owned 2-down/1-up response staircase changes target logMAR after response patterns.
36. **Is the trial random?** The chosen target/distractor order is deterministic from a SHA-256-derived seed, reproducible for a given session/eye/trial/protocol.
37. **Can responses be duplicated?** The API checks expected sequential trial ID and DB uniqueness, with row locks around session mutation.
38. **How are eyes separated?** Separate right and left `TestRun` records and explicit current-eye state.
39. **What happens if display settings change?** The fingerprint no longer matches; the exam must recalibrate or become inconclusive.
40. **Are confidence intervals generated?** No. No arbitrary clinical confidence percentage or interval is produced.

### Adaption AI

41. **Why Adaption instead of a generic LLM API?** It is the hackathon’s designated AI platform and provides dataset workflows plus hosted inference; the integration is deliberately optional and backend constrained.
42. **What did Adaption generate?** A 100-example synthetic safety-assistance dataset, verified as processed under the documented dataset ID.
43. **Did you fine-tune a model?** No. No AutoScientist run or adapted IRIS model exists.
44. **Is retrieval enabled?** No. No verified index or source citation pipeline is wired; educational assistance falls back.
45. **What does AI do today?** It can rephrase backend-determined examination/calibration/report context into accessible language. It cannot determine or edit a measurement.
46. **What is the strongest integration proof?** A prior isolated real browser path returned provider HTTP 200 for `deepseek-v4-flash`, validated structured output and displayed the response.
47. **Does the dataset prove safety?** No. Synthetic rows are not clinical truth or model evaluation, and the corpus has known quality issues.
48. **What is the dataset score?** Adaption showed B/9.0 before processing and B/8.2 after; that is a platform data-quality indicator, not safety/model performance.
49. **Was there a held-out benchmark?** No. A separate 48-case set awaits human review; no adapted model exists to compare.
50. **How do you reduce hallucinations?** Minimal allowlisted context, strict output schema, locale/source checks, phrase filters and safe fallback. These are safeguards, not a complete safety guarantee.
51. **What if Adaption is unavailable?** Deterministic instructions and exam logic continue; optional explanation shows fallback.
52. **What data is sent to the model?** Small state code/summary, locale, fixed accessibility preferences and approved source IDs. No raw camera, mesh, identifier or full answer series.
53. **Does Hindi support mean medically translated?** No. Hindi-format output is observed, but translations have not received professional review or quality evaluation.

### Database, API and security

54. **Why Neon?** It provides managed PostgreSQL, branch/database workflow and a real relational store for sessions, reports and editorial provenance.
55. **Why Alembic?** It versions schema changes so environments can apply an ordered migration chain rather than undocumented manual edits.
56. **How are users authenticated?** Opaque server-side session tokens, hashed at rest, HTTP-only cookie, CSRF token and exact Origin checks.
57. **How does guest isolation work?** Each guest token resolves to a server-side guest ID; queries scope resources to that ID and ownership FKs bind records.
58. **What is in the demo dashboard?** Three synthetic inconclusive examples with null numeric outcomes in the dated snapshot; never enter real personal health data.
59. **Are articles medically reviewed?** No, all recorded articles and sources are pending qualified review.
60. **How is report download protected?** Backend resolves the owner, returns escaped HTML attachment and does not rely on a client-supplied ownership claim.
61. **Are secrets in the browser?** Database URL and Adaption key are backend-only settings. The static public snapshot contains public editorial content only.
62. **Is the app compliant with a health-data law?** No such compliance claim is made; legal/jurisdiction and production controls remain open.

### Frontend, scale, business and clinical deployment

63. **Why all the motion?** Motion makes the identity memorable, but it is scoped to storytelling and preparation; optical stimuli stay flat and motion can be reduced.
64. **Why Three.js?** It renders the procedural particle iris on GPU; a CSS/static fallback protects access when WebGL is unavailable.
65. **How do you keep animation smooth?** Lazy scene import, bounded points/DPR, viewport pause and cleanup are implemented. Actual physical-device FPS is unmeasured.
66. **What is offline?** Public read-only content and static assets, not screening, reports or AI inference.
67. **Can it scale to one million users?** That has not been tested. We would need capacity/load testing, deployment sizing, shared rate limits, observability, connection/pool planning, queues where justified, privacy governance and cost controls.
68. **What is the business potential?** An accessible first-step screening/education workflow could support partnerships or remote-care pathways, but clinical efficacy, demand, reimbursement and regulatory status are unproven.
69. **What would make it clinically deployable?** Qualified protocol review, device calibration validation, prospective reference-standard study, usability/accessibility research, quality system, legal/regulatory determination, privacy operations and ongoing post-market monitoring.
70. **What is the biggest technical risk?** The physical measurement chain: user-measured display/distance plus self-reported responses has not been shown to match professional examination results.
71. **What is the biggest AI risk?** Fluent unsupported health claims. The system limits context/output and has fallbacks, but needs reviewed data, human evaluation and production policy before broader use.
72. **What should a judge not infer from the demo?** A beautiful interface, passing unit tests, a database record or an AI HTTP 200 does not demonstrate clinical accuracy or safe population screening.

## 21. Future roadmap and production readiness

Recommended gates, not promises:

1. **Evidence and governance:** qualified clinician reviews protocol and all content/source claims; privacy, jurisdiction, processor retention, consent and intended-use review completed.
2. **Device characterization:** define supported laptop/browser/display matrix; measure physical size, zoom, luminance, ambient lighting and distance error; repeatability study under controlled conditions.
3. **Human factors:** study eye occlusion, response input, language, accessibility and failure recovery with representative participants; include assistive technology users.
4. **Clinical validation:** preregister a prospective comparison against an appropriate professional reference, population sampling, protocol, outcomes and statistical plan; report uncertainty and limitations. Independent analysis before any accuracy claim.
5. **Adaption governance:** repair/review synthetic corpus, independently approve held-out labels, evaluate baseline first, consider retrieval only after sources are approved and citations are resolvable. Training only after cost estimate, data quality and explicit approval.
6. **Production hardening:** dedicated production Neon project, managed secrets and rotation, TLS/security headers, distributed rate limiting, retention/deletion/export, backups/restore drill, monitoring, incident response and penetration assessment.
7. **Release decision:** regulatory/intended-use determination; no smartphone/refraction modules until separately researched, authorized and validated. IRIS Connect remains speculative until a real referral partner/service exists.

Near-term realistic work is documentation, source review and test reliability; clinical validation and prescription estimation are research programs, not quick feature additions.

## 22. Last-minute revision sheet

### 60-second technical explanation

“The browser is Next.js and React. It handles presentation, local camera inference and stimulus drawing, then calls a same-origin FastAPI route. FastAPI uses Pydantic validation, server-side guest/demo session checks, PostgreSQL transactions through SQLAlchemy/Psycopg and Alembic-managed Neon schema. The exam protocol is versioned and backend-controlled. A two-choice Tumbling E task uses a deterministic 2-down/1-up staircase, separate right/left runs, geometry from user-reported panel width/distance, and reliability gates. Reports are produced only if evidence is sufficient; otherwise the report is explicitly inconclusive. The camera does not measure absolute distance. The product has no refraction estimate or clinical validation.”

### 60-second Adaption explanation

“We used Adaption Invent-a-Dataset to produce a 100-example synthetic assistance pilot after approval. The dataset is useful as a starting artifact, but it has coverage/schema quality concerns, so it is not training approval or evidence of safety. At runtime, an optional FastAPI adapter sends a minimal backend-derived state to Adaption hosted Chat Completions and requests structured output. One real browser-to-provider call was verified with `deepseek-v4-flash`. There is no AutoScientist-trained model, hosted Adaption stack or retrieval index, and no held-out quality comparison. AI can explain a state but cannot calculate, diagnose or change the report; failures fall back deterministically.”

### Top 20 facts

1. Single-device, laptop-only pilot today.
2. Near nominal distance is 400 mm.
3. Distance nominal is 4,000 mm.
4. Calibration uses physical panel width reported by user.
5. CSS px and device px are distinct.
6. Viewport scale is gated near 1.0.
7. MediaPipe runs in browser locally.
8. Webcam aggregates are not absolute distance.
9. Custom 5×5 Tumbling E.
10. Two alternatives per trial.
11. Four orientations: up/right/down/left.
12. Start logMAR 1.0.
13. Step size 0.1 logMAR.
14. 2 correct to get smaller target, 1 incorrect gets larger target.
15. Up to 40 trials per eye.
16. Threshold needs six reversals, averages latest six.
17. No SPH/CYL/AXIS output.
18. One synthetic dataset, 100 processed rows.
19. No fine-tuned model or retrieval index.
20. No clinical validation or accuracy metric.

### Formulas

- `MAR (arcmin) = 10^(logMAR)`
- `θ (rad) = 5 × MAR / 60 × π/180`
- `target height = 2 × distance × tan(θ/2)`
- `CSS px/mm = screen CSS width / panel width mm`
- `height CSS px = target mm / (mm/CSS px)`
- `height device px = height CSS px × DPR`
- `decimal acuity = 10^(-logMAR)`
- `Snellen denominator = 20 × 10^(logMAR)`

These express the current experimental stimulus geometry/representation only.

### Key endpoints

`GET /health/ready`; `GET /api/v1/examinations/protocol`; `POST /api/v1/examinations`; `POST /api/v1/examinations/{id}/consent`; `/calibrate`; `/start`; `GET /next-test`; `POST /responses`; `/quality-check`; `/complete`; report detail; `GET /api/v1/insights/articles`; `POST /api/v1/intelligence/calibration-assistance`.

### Key tables and files

Tables: `guest_sessions`, `auth_sessions`, `consents`, `exam_protocols`, `exam_sessions`, `device_calibrations`, `test_runs`, `test_responses`, `quality_assessments`, `eye_results`, `screening_reports`, `articles`, `categories`, `medical_sources`, `article_sources`.

Source files: `backend/iris_api/modules/examination/protocol.py`, `calibration/evaluation.py`, `optics/geometry.py`, `examination/router.py`, `database/models.py`, `modules/adaption/service.py`, `frontend/components/scan/scan-experience.tsx`, `frontend/lib/examination/device.ts`.

### Features never to overstate

Clinical accuracy; absolute camera distance; refractive power; diagnosis; medical review of current Insights; Hindi clinical translation; Adaption safety/quality advantage; offline screening; deployment readiness; GPU FPS; scale; Render deployment; demo history as real longitudinal data.

### One-page architecture summary

```text
User browser
  Next.js/React UI, generated public snapshots, service worker (read-only)
  local getUserMedia -> MediaPipe WASM/model -> relative position aggregates
  local canvas/SVG stimulus rendering <- backend trial geometry/direction
      │ same-origin /api/backend/* and session/CSRF credentials
      ▼
FastAPI /api/v1 (Pydantic, auth, CSRF, ownership, state machine, calculations)
      ├── SQLAlchemy 2 + Psycopg 3 -> Neon PostgreSQL
      │      Alembic migrations; users/guests, consent, exams, responses, reports, content
      └── optional Adaption Chat Completions
             structured non-identifying explanation; validated output; safe fallback
```

## 23. References and provenance

### Repository evidence

- `docs/PRODUCT.md`, `DESIGN.md`, `ARCHITECTURE.md`, `EXAMINATION.md`, `DATABASE.md`, `API.md`, `SECURITY.md`, `ADAPTION.md`, `ADAPTION_DATASET.md`, `ADAPTION_EVIDENCE.md`, `REFERENCES.md`, `ROADMAP.md`, `PROGRESS.md`, `PHASE11.5_REPORT.md`, `PHASE11_AUDIT.md`, `FINAL_AUDIT.md`, `KNOWN_LIMITATIONS.md`, `DEMO_GUIDE.md`. The inspiration reference directory lists a missing `02-cyber-futurism.png`; available concept board/screenshots guide design only. Evidence in this handbook is sourced from repository records and is not a claim of fresh external service access.
- Implementation and tests listed in Chapters 5 and 18.
- Database snapshot counts and integration/test outcomes are time-bounded to the dates stated in the cited project documents, not re-read live for this handbook.

### Scientific and external references registered by the project

The following are references recorded in `docs/REFERENCES.md`, `docs/EXAMINATION.md`, and the article seed. Their inclusion does not mean a qualified reviewer approved the implementation or that the method transfers to this hardware.

1. Peer-reviewed smartphone subjective refraction methods: [PMC12093271](https://pmc.ncbi.nlm.nih.gov/articles/PMC12093271/).
2. Peer-reviewed smartphone-based refraction study: [PMC8899852](https://pmc.ncbi.nlm.nih.gov/articles/PMC8899852/).
3. National Eye Institute, [Refractive Errors](https://www.nei.nih.gov/eye-health-information/eye-conditions-and-diseases/refractive-errors), [Types of Refractive Errors](https://www.nei.nih.gov/eye-health-information/eye-conditions-and-diseases/refractive-errors/types-refractive-errors), and [Get a Dilated Eye Exam](https://www.nei.nih.gov/eye-health-information/healthy-vision/finding-eye-doctor/get-dilated-eye-exam).
4. American Academy of Ophthalmology, [Home Eye Tests for Children and Adults](https://www.aao.org/eye-health/tips-prevention/home-eye-test-children-adults), [Common Eye and Vision Myths](https://www.aao.org/eye-health/tips-prevention/five-vision-myths).
5. World Health Organization, [World report on vision](https://www.who.int/publications/i/item/9789241516570) (project source register; verify current statistics before reuse).
6. National Research Council, visual acuity chart convention cited by protocol docs; protocol marks the current implementation not clinically validated.
7. Adaption API documentation: [Chat Completions](https://docs.adaptionlabs.ai/api/resources/chat/subresources/completions/methods/create/) and [hosted model catalog/rates](https://docs.adaptionlabs.ai/inference-stacks/models/).


