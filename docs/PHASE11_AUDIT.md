# Phase 11 — Production Verification and Hackathon Readiness Audit (historical baseline)

> This report preserves the findings as first observed on 2026-11-30. Its five browser failures and unverified Monitor status were re-triaged and resolved or corrected in Phase 11.5. Use [`PHASE11.5_REPORT.md`](PHASE11.5_REPORT.md) for current regression evidence and disposition. The software pass does not clear clinical or production release gates.

**Audit date:** 2026-11-30 (Asia/Kolkata)  
**Scope:** Read-only independent software, data, visual, security, scientific, and integration audit. No schema changes, destructive database actions, Adaption dataset jobs, indexing, training, or new Adaption inference were run for this audit.

## Status key

- **Implemented and verified** — observed in an actual integration/browser run or authoritative live service query.
- **Implemented but not verified** — implementation exists; this audit did not establish its end-to-end behavior.
- **Partially implemented** — some behavior works but acceptance criteria are incomplete.
- **Blocked** — a dependency, review, or environment restriction prevents a claim.
- **Deferred** — intentionally outside current implementation or release scope.

## Evidence summary

| Area | Status | Evidence and limit |
|---|---|---|
| Live Neon development database | Implemented and verified | Neon MCP identifies IRIS Dev project `sparkling-sound-59194885`, development branch `br-cold-star-bi3j8jwe`, PostgreSQL 17.12, database `iris`, role `iris_app`, active read/write compute `ep-orange-fire-biogdo3c`. Live Alembic revision `98bc33a1d72f`; local chain has one matching head and `alembic check` reports no pending operations. |
| Live content records | Implemented and verified | Read-only live queries: 8 categories, 16 articles, 11 medical sources, 30 article-source links, one homepage content record, one user. All 16 articles are `pending`; source-review gates remain correctly disclosed. |
| Live content path | Implemented and verified | Production-built Next frontend and FastAPI same-origin proxy returned backend content. Focused Playwright landing tests passed 3/3. Separate full integration assertions checked article API response, pagination metadata, linked sources, and related records; browser suite had failures listed below, so full end-user Insights browsing is only partial. |
| Frontend typecheck and production build | Implemented and verified | `npm run typecheck` and Webpack production build passed before the final MotionText whitespace correction. Post-correction focused Playwright passed 3/3; no post-correction production build was run because the shared `.next` directory belongs to an existing user development server. |
| Backend tests and lint | Implemented and verified | Full `uv run pytest`: 24 passed, one pre-existing Starlette/httpx TestClient deprecation warning. Ruff check passed. Tests used the live Neon-backed project configuration. |
| Alembic reproducibility | Implemented and verified | Local migration chain has exactly one head matching live revision `98bc33a1d72f`; `alembic check` reports no schema drift. No migration was applied during this audit. |
| Backend readiness | Implemented and verified | FastAPI readiness includes a live database query; existing API returned healthy/readiness and same-origin routes returned 200. |
| Landing page live content, theme, responsive | Implemented and verified | Focused Playwright: 3/3 passed (published backend content, theme/motion fallback, desktop/tablet/mobile layout and guest Scan CTA). Headline word wrapping was fixed and checked with `scrollWidth <= clientWidth`. |
| Insights UI/E2E | Partially implemented | Live database contains required content and API returns related/source/page metadata. Full production Playwright run: Insights browse test stopped because it expected an automatically created guest, while `/auth/me` returned `anonymous`; public reading content itself loaded. Article test used an obsolete fallback string; actual safe state correctly says assistance is unavailable until qualified article/source review. Failure-state assertion was intercepted after a service worker had been installed, so the route abort was not reliable. |
| Demo Monitor/report | Partially implemented | Prior Phase 09 live evidence proves synthetic archive/detail/download and report explanation. Current audit browser run reached authenticated Monitor but stalled on “Loading your Monitor archive…”; no fresh Monitor pass claimed. Current browser test did not complete a new report-download path. |
| Guest access and auth | Implemented and verified | Prior backend and smoke browser tests cover guest creation/session cookie; current Insights E2E proved unauthenticated `anonymous` principal, which is sufficient for public browsing but means test's expectation of implicit guest bootstrap is stale. The `guest` endpoint is available; no login needed for public content. |
| Scan browser flow | Partially implemented | Current browser checks passed Scan welcome, consent, permission-denied recovery, and unsupported-mobile message. Camera permission was deliberately denied in the test. No real physical webcam distance accuracy, full human examination, or valid eye measurement was established. |
| Adaption account resources | Implemented and verified (inventory only) | MCP dataset listing found one dataset, `8e706a34-5a0d-4456-ab28-b07bf237b509`, “IRIS Adaptive Intelligence Safety Pilot 100”, 100 target rows, quality B 9.0→8.2 (-8.9%). No model stack or AutoScientist run. Dataset score is not model or clinical performance. Dataset detail/status MCP calls were unavailable during this audit due to “Transport closed”; prior Phase 10 export/status evidence records 100 rows and succeeded status. |
| Adaption live runtime | Implemented and verified (prior evidence) | Phase 08.5/10 records real backend→Adaption responses from `deepseek-v4-flash` for calibration/guidance and synthetic report explanation; user-facing UI was also verified in an opt-in browser run. This Phase 11 audit made no inference calls. Insights educational assistance correctly fails closed because content/source review and retrieval indexing are absent. |
| Adapted model / benchmark | Blocked | No trained/adapted model, stack, or AutoScientist run exists. No held-out baseline-vs-adapted evaluation or safety/translation scores are available. |
| Scientific calculation software | Implemented and verified (software only) | Deterministic engine tests pass within backend suite; method and boundaries documented in `EXAMINATION.md`. No spectacle-power result path is enabled. Software tests do not validate clinical accuracy. |
| Clinical/device validation | Blocked | No prospective comparison against qualified professional examination; display, response, calibration, distance and camera accuracy not characterized on representative physical laptops; no clinical/regulatory clearance. |
| Spatial design confinement | Implemented and verified | Browser screenshots show clinic styling in Scan. Landing, Insights, Monitor and report remain editorial/clinical surfaces without Scan spatial panels. Optical stimuli use flat opaque surfaces by implementation; a full valid stimulus measurement was not performed. |
| Theme, motion, tilt, reduced motion | Partially implemented | Landing theme/layout/motion fallback and Insights tilt have browser coverage. Actual liquid transition direction quality, GPU particle assembly/disintegration and reverse scroll were not reliably verified in this headless browser. No actual FPS measurement was collected. |
| Performance | Partially implemented | Local asset inventory: `.next/static/chunks` 2.4 MB raw, `.next/static/media` 308 KB raw, `frontend/public/images` 852 KB raw. These are filesystem byte totals, not transfer-compressed bundle reports. No representative physical-device timings, Lighthouse score, memory profile, GPU cost, or frame-rate measurement. |
| Security/privacy static review | Partially implemented | `.env` is ignored and mode 600; `.env.example` uses placeholders; common hard-coded-secret scan found no matches; backend logs use route templates without request bodies/query strings; browser and code paths keep camera frames local. Workspace has no `.git` directory, so tracked/untracked secret scan was impossible. No complete penetration test, XSS/SQLi fuzzing, production cookie/TLS review, shared rate-limit audit, or external processor/legal assessment. |
| PWA/offline | Partially implemented | Phase 10 production test had passed public cache/offline behavior. Current Phase 11 run had a stale initial landing selector and failed before exercising the remainder; use Phase 10 evidence only. Offline exam/results are intentionally unsupported. |

## Browser test result (current Phase 11 run)

The selected production-browser run completed **10 passed, 5 failed, 1 skipped**. The one skipped case is the explicitly opt-in live Adaption test. Do not report this as a passing full suite.

| Failed case | Observed result | Classification / next action |
|---|---|---|
| Insights browse, category, search, pagination | Test waited for `/auth/me` to be `guest`; it returned `anonymous`. The route is public and article page loaded. | Test assumption mismatch. Assert public content without requiring guest bootstrap, or explicitly call `/auth/guest` if guest-session behavior is the test target. |
| Article detail reading/fallback | Article, references, related content, text-size and controls rendered; expected string “AI explanations are temporarily unavailable” absent. Actual UI displayed review-gated message “AI educational assistance is unavailable until this article and its sources receive qualified review.” | Stale test copy assertion; product behavior is safer and reflects current source review gate. Update test to assert current accessible message. |
| Insights backend failure state | Service worker could intercept/bypass Playwright route abort, so reload continued to show cached content rather than failure state. | Test isolation issue. Disable service workers for that test/context or use deterministic offline/network fixture and assert actual error UI. |
| Demo Monitor | Login succeeded and `/monitor` rendered, but archive remained “Loading your Monitor archive…”; synthetic archive did not appear. | Unresolved live browser API/session/response path; inspect browser network and backend logs with redaction, then rerun. Prior Phase 09 pass does not substitute for current verification. |
| PWA root | Test’s first heading selector timed out while page was still at “Loading IRIS content”. | Test environment/readiness or backend request timing; add robust content-ready wait and investigate service worker/network state before a rerun. |

Passing cases included landing content/theme/responsive, Scan intro/permission-denial/mobile limitation, Insights card tilt, guest smoke access, and selected axe scan on landing. Automated axe results cover selected WCAG rules only, not full accessibility conformance.

## Requirements status matrix

| Requirement | Status | Notes |
|---|---|---|
| Landing page uses actual backend content | Implemented and verified | Focused Playwright; FastAPI proxy; live Neon content. |
| Guest access without login | Implemented and verified | Public access verified; explicit guest session route covered by earlier smoke/backend tests. |
| Demo login and logout | Implemented but not verified (current audit) | Prior auth tests passed; no current end-to-end logout pass. |
| Single-device examination | Partially implemented | Single-device flow exists; current browser verified intro/consent/denial only. Full examination needs camera/device and valid supported evidence. |
| Calibration enforced; invalid measurement rejected | Implemented and verified (backend software) | Prior live Neon backend integration tests cover calibration/state and invalid conditions; no physical calibration accuracy claim. |
| Backend-generated report | Implemented and verified (backend/prior flow) | Backend contract and Phase 09 real flow evidence; current audit’s monitor browser path unresolved. |
| Guest sessions isolated | Implemented and verified (backend tests) | Ownership/cross-session tests in passing backend suite; no current cross-guest browser UI run. |
| Demo dashboard history labelled synthetic | Implemented but not verified (current audit) | Database has three synthetic no-result reports from Phase 09. Current Monitor loading issue prevents fresh browser confirmation. |
| Insights articles are Neon-backed | Implemented and verified | Live Neon counts; API/content evidence. |
| Search/filter/pagination/detail/related/source display | Partially implemented | API metadata/source/related verified; selected E2E failing due auth-test assumption and stale fallback assertion, leaving full UI journey not all verified. |
| Adaption runtime responds | Implemented and verified (prior phase evidence) | Real `deepseek-v4-flash` route responses documented; no new runtime request this audit. |
| Adaption failure keeps examination usable | Implemented but not verified (current browser) | Deterministic fallback exists; test uses intercepted route but exact live full-exam fallback path not exercised here. |
| Migrations reproducible | Implemented and verified | One local head matches live revision; no schema diff. |
| Pydantic contracts | Implemented and verified (software suite) | Backend tests cover strict response/request schemas; no exhaustive fuzz suite. |
| Authorization, rate limits, CSRF, sessions | Partially implemented | Prior tests cover core session/ownership/CSRF; limiter is process-local (not production distributed). Session expiry tested in backend; production deployment configuration remains unverified. |
| Security: secret isolation/log privacy | Partially implemented | Static inspection and environment/config review; workspace lacks Git metadata and formal penetration test. |
| Privacy: no webcam frame upload | Implemented and verified (code path) | Camera processing local; no capture payload in AI adapter. Actual network capture inspection during a live human session not performed. |
| No fabricated refractive power | Implemented and verified | No SPH/CYL/AXIS or spectacle-power estimate path enabled; pilot reports no numeric results for insufficient evidence. |
| Particle iris assemble/disintegrate/reverse | Implemented but not verified | Headless capture shows static/fallback iris; GPU path and scroll sequence remain unverified. |
| Liquid-ink theme both directions | Implemented but not verified | Theme button works, but exact organic transition direction and reduced-motion details not independently visualized. |
| Card tilt all four corners | Partially implemented | Browser tilt test verifies a corner; all four and touch/keyboard semantics need a dedicated matrix. |
| Bento near footer only | Implemented and verified (visual review) | Actual landing screenshot and DOM composition show one concluding bento near footer. |
| Spatial UI only in Scan | Implemented and verified (visual review) | Fresh screenshot review across landing/Scan/Insights/Monitor/report. |
| Reduced-motion alternatives | Partially implemented | Static/fallback paths exist; full animation preference audit not completed. |
| Responsive desktop/tablet/mobile | Implemented and verified for landing; partially elsewhere | Landing responsive test passed; Insights/Monitor test coverage is incomplete; Scan mobile restriction verified. |
| Performance representative devices | Blocked | Physical-device profile and lab metrics unavailable; raw asset totals only. |
| Clinical accuracy | Blocked | No professional comparison; no accuracy claims. |
| README, architecture diagram, demo journey, limitation evidence | Implemented and verified by documentation | See root README and linked documentation; this report is the detailed audit artifact. |

## Security/science findings requiring a release gate

- Production use remains blocked on clinical/device validation, jurisdiction and intended-use determination, qualified content/protocol review, privacy/processor terms, and production operations (secrets, distributed throttling, retention/deletion, backup/restore, incident handling).
- The demo identity is shared. Its existing rows are explicitly synthetic and the application disallows demo-owned real examinations; do not enter personal health information into it.
- The synthetic Adaption dataset is not clinical evidence and is not suitable for training without row-level quality and safety review. No adapted model exists.
- All 16 educational articles and 11 references remain pending review; absence of a “medically reviewed” label is correct. Hindi generated content is not translation-quality validated.
- The backend currently stores three synthetic no-result Monitor reports. Historical numeric trend charts are empty by design.
- There is no full real-camera/browser examination proof. The simulated permission-denied fixture is not webcam accuracy evidence.

## Evidence artifacts

- Browser captures: [`docs/evidence/phase-11/`](evidence/phase-11/)
- Previous Adaption UI evidence: [`docs/evidence/phase-08.5/adaption-assistance.png`](evidence/phase-08.5/adaption-assistance.png)
- Previous Monitor/report evidence: [`docs/evidence/phase-09/`](evidence/phase-09/)
- Scientific and protocol boundaries: [`EXAMINATION.md`](EXAMINATION.md), [`REFERENCES.md`](REFERENCES.md)
- Adaption resource/runtime details: [`ADAPTION.md`](ADAPTION.md), [`ADAPTION_DATASET.md`](ADAPTION_DATASET.md)

## Readiness decision

**Phase 09/10 product work exists, but this audit does not clear Phase 11 production readiness.** The app can be demonstrated as a software prototype with explicit limitations. Resolve the five current browser failures (or classify corrected test assumptions), rerun Monitor/report/logout and Insights UI flows, complete device and clinical review, review the pending educational sources and translations, and close production security/operations gates before any public health-screening release.
