# IRIS VISION LABS
## Hackathon quick revision
**Current-code summary | 1 December 2026**

### 1. The pitch

**30 seconds:** IRIS is a single-device browser prototype for preliminary visual-acuity screening and accessible eye-health explanations. Next.js renders a guided laptop workflow, FastAPI owns examination state and decisions, Neon persists records, and MediaPipe processes camera frames locally for relative positioning only. An optional Adaption integration explains backend-determined states. IRIS is not clinically validated, does not diagnose, and does not generate spectacle prescriptions.

**60 seconds of architecture:** Browser UI and camera stay client-side; same-origin Next.js proxy forwards typed requests to FastAPI. FastAPI validates with Pydantic, checks session ownership/CSRF, applies the versioned exam state machine and staircase, and persists through SQLAlchemy/Psycopg to Neon. Adaption calls originate only in FastAPI and are optional; failure returns deterministic copy. Service worker serves read-only public copies offline, not exams or reports.

### 2. What is real today

- Laptop-only, near (nominal 400 mm) and distance (nominal 4,000 mm) visual-acuity pilot.
- Custom 5×5 Tumbling E, two-choice response, separate right and left runs.
- Server-controlled deterministic 2-down/1-up staircase, 0.1 logMAR steps, up to 40 trials per eye, six reversals required for threshold.
- Physical panel width and viewing distance are user-reported; browser zoom/device configuration is checked.
- Camera frames run through self-hosted MediaPipe WASM/model locally. Server gets summary flags, not frames/meshes.
- Guest-owned screening reports; demo Monitor history is synthetic-only and inconclusive in the documented snapshot.
- Insights content comes from Neon/FastAPI; 8 categories, 16 articles, 11 sources, 30 article-source links at dated snapshot; all pending qualified review.
- Adaption dataset: 100 synthetic examples, dataset ID `8e706a34-5a0d-4456-ab28-b07bf237b509`. One real hosted inference route was previously verified using `deepseek-v4-flash`.
- No AutoScientist training, adapted model, Adaption retrieval index, held-out score, clinical validation, or verified Render deployment.

[[PAGEBREAK]]

### 3. Scientific facts to say carefully

- `MAR arcmin = 10^(logMAR)`.
- `θ rad = (5 × MAR / 60) × π/180`.
- `optotype height = 2 × distance × tan(θ/2)`.
- `CSS px/mm = screen CSS px / user-measured panel mm`.
- `device px = CSS px × DPR`.
- Example: 4,000 mm and logMAR 0 gives a nominal 5-arcmin target about 5.818 mm high. It is a geometry example, not a measured clinical result.
- A passing engineering quality check is not clinical accuracy.
- Visual acuity does not determine SPH/CYL/AXIS. Those estimates are disabled.
- Webcam landmarks do not measure absolute physical distance in this implementation.
- No confidence intervals, sensitivity, specificity, repeatability, or accuracy figures exist.

### 4. Adaptive staircase

At logMAR 1.0, show target + one distractor from up/right/down/left. Two consecutive correct answers decrease logMAR by 0.1 (smaller target). One wrong answer increases by 0.1 (larger target) and resets the correct streak. A direction change records a reversal. Threshold is the mean of the latest six reversals; fewer than six means no numeric threshold. Maximum is 40 trials. Expected item order, duplicate checks, eye state and display fingerprint are enforced on the server.

[[PAGEBREAK]]

### 5. Adaption, accurately described

Adaption generated a synthetic safety-assistance pilot after a cost estimate was approved. The corpus has known quality/coverage concerns; platform grade B/9.0 to B/8.2 is not a safety score. Runtime inference uses a backend-only hosted Chat Completions request with structured output and safe fallback. One real provider/browser exchange was logged; no controlled evaluation establishes that it improves quality. No model was fine-tuned. No retrieval grounding is active, so educational assistance returns fallback. Hindi-format output is not professionally reviewed medical translation.

### 6. Important files

- `backend/iris_api/modules/examination/protocol.py` — 2-down/1-up and trial generation.
- `backend/iris_api/modules/optics/geometry.py` — angular target and display units.
- `backend/iris_api/modules/calibration/evaluation.py` — gates/fingerprint.
- `backend/iris_api/modules/examination/state_machine.py` — allowed transitions.
- `backend/iris_api/modules/examination/router.py` — session, response, quality and report APIs.
- `backend/iris_api/database/models.py` — schema and relationships.
- `backend/iris_api/modules/adaption/service.py` — hosted call/schema/fallback.
- `frontend/components/scan/scan-experience.tsx` — scan workflow.
- `frontend/lib/examination/device.ts` — browser/camera aggregation.
- `frontend/public/service-worker.js` — public-only offline cache.
- `docs/ADAPTION_EVIDENCE.md`, `docs/FINAL_AUDIT.md`, `docs/KNOWN_LIMITATIONS.md` — dated evidence and blockers.

[[PAGEBREAK]]

### 7. Main API path

`GET /health/ready` checks database readiness. `GET /api/v1/examinations/protocol` returns the active guide. Create session, record consent, calibrate, start, request `/next-test`, submit `/responses`, run `/quality-check`, then `/complete` and `/report`. `POST /api/v1/intelligence/calibration-assistance` optionally explains the backend's failure reason. Never allow that response to override the API state.

### 8. Security and data

Guest sessions are isolated server-side. Cookies are HTTP-only, session tokens hashed, CSRF and Origin checked, protected rows owner-scoped. Demo archive is synthetic-only and cannot accept exams. Camera frames are local. Adaption receives minimal non-identifying context. Development migration head documented: `98bc33a1d72f`. Guest cleanup is opportunistic, not scheduled. Production retention, deletion/export, backups, shared rate limits, legal review and operational monitoring remain open.

### 9. Judge Q&A speed round

- **Why use Adaption?** It is the hackathon's selected platform, enables synthetic data workflow and hosted explanation; it does not calculate clinical results.
- **Why not a generic LLM?** IRIS prioritizes the approved Adaption integration, while a constrained adapter keeps provider calls replaceable and rules deterministic.
- **How accurate is it?** Unknown; no clinical validation has occurred.
- **Can it prescribe glasses?** No, refractive estimates are disabled.
- **How can a webcam estimate distance?** It does not; the camera only supports relative position stability.
- **What was generated?** 100 synthetic assistance examples; they are not clinical evidence.
- **Was a model trained?** No.
- **Does offline mode screen?** No, only read-only public content/assets.
- **Why Neon?** Managed PostgreSQL for persisted sessions, reports and editorial provenance.
- **What is the largest risk?** Whether reported display geometry and user responses correspond to a reliable clinical measurement.

### 10. Never overstate

Do not call IRIS clinically accurate, medically reviewed, a diagnosis, refraction, prescription, validated screening instrument, absolute-distance camera, fully translated site, grounded AI retrieval, offline screening system, production deployment or million-user-ready service. UI polish, passing software tests and an AI HTTP 200 do not prove clinical safety.

### Reference order for presentation

Product intent → architecture → deterministic exam rules → camera limitations → Adaption contribution and gaps → privacy → evidence and clinical blockers. Source citations and complete 72-question rehearsal are in the full handbook.
