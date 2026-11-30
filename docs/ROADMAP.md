# IRIS phased implementation roadmap

Phases are sequential gates. Each has measurable acceptance criteria; passing requires evidence recorded in `docs/PROGRESS.md`. This roadmap does not assert that any application feature exists. A phase may be narrowed if a clinical or privacy gate cannot be met.

## Phase 0 — Project initialization (complete)

- [x] Inspect repository, environment, inspiration, and integrations.
- [x] Create this specification set and record unknowns/resources accurately.
- [ ] Human review of specifications and resolution of material product/clinical/privacy decisions.

**Exit:** all requested specification files present; baseline findings and blockers recorded; no paid AI operation launched. Phase 01 later created a dedicated development project with user authorization; see progress history.

## Phase 1 — Evidence, scope, and technical foundation

**Acceptance:** (1) written approved scope for the initial Scan protocol or explicit decision to ship an educational-only prototype; (2) each medical claim has authoritative citation and named qualified reviewer; (3) device/capability matrix and calibration feasibility documented; (4) jurisdiction, consent, retention, guest persistence, and demo credential handling decisions recorded; (5) dedicated development Neon environment authorized and selected; (6) compatible pinned Next.js/React/Node, Python/FastAPI, ORM/driver/migration, GSAP/Anime.js/Three.js versions documented from official compatibility sources; (7) clean reproducible install and minimal health/content vertical slice, with no production mock API.

## Phase 1A — Adaptive Intelligence data and service foundation

**Acceptance:** (1) Adaption runtime key/model/terms verified without exposing secrets; (2) generation estimate presented and explicit approval recorded before generation; (3) synthetic training and held-out evaluation data remain isolated and pass schema, contamination, safety, and human-review gates; (4) source knowledge cards receive qualified review, are indexed separately, and retrieval citations resolve to records; (5) baseline model + retrieval evaluated before fine-tuning; (6) training excludes evaluation rows and its cost is presented and approved before launch; (7) backend adapter validates JSON Schema and semantic policy, records minimal provenance, and falls back deterministically; (8) user/session/result data is sent only after privacy, consent, and retention approval; (9) Scan remains usable when Adaption is unavailable.

## Phase 2 — Full-stack infrastructure foundation (completed)

**Acceptance:** (1) compatible versions resolved and reproducible npm/uv lockfiles created; (2) Next.js App Router builds and typechecks; (3) FastAPI starts, documents OpenAPI, and serves health routes; (4) frontend calls FastAPI through the same-origin route and renders a real Neon-backed content record; (5) Neon readiness executes a real query and Alembic revision is confirmed on the dedicated development project; (6) browser bundle/config contains no DB connection strings or Adaption key; (7) CORS, structured errors, request IDs/log minimization, and bounded DB pooling are configured; (8) Docker Compose configuration parses and its development services are documented; (9) tests and build outcomes are recorded. This phase does not include auth, reports, or clinical screening logic.

## Phase 3 — Backend content, identity, and data foundation (in progress)

**Acceptance:** (1) versioned migrations create the reviewed schema and are verified via Alembic and Neon MCP; (2) exactly one idempotently provisioned registered demo account uses a password hash and no registration path exists; (3) guest sessions are isolated, expire server-side, and support guest-first use; (4) login/logout, cookie security, CSRF, unauthorized access, and resource ownership pass backend integration checks; (5) database contains the requested ownership, consent, synthetic-data, and deletion constraints; (6) frontend has no DB credentials and uses same-origin typed auth routes; (7) backend content and protocol APIs return version/source metadata before Scan content is published; (8) backup, retention, deletion/export, scheduled cleanup, and migration recovery procedure are documented and demonstrated in non-production. Current evidence meets criteria 1–6 for the identity foundation and has a versioned protocol available through the examination lifecycle; publication/content review and criterion 8 remain open.

## Phase 4 — Deterministic examination engine foundation

**Acceptance:** (1) methodology/applicability review is documented, with unsupported refraction paths disabled and rights/patent issues raised; (2) deterministic display geometry, unit conversion, stimulus sizing, and renderability gates have repeatable tests; (3) versioned backend-owned state machine, protocol, and staircase reject skipped/duplicate stages; (4) consent, user-reported calibration, configuration change, camera-summary quality, missing/inconsistent evidence, timeout, and cancel paths do not create unsupported results; (5) right/left testing remains separate; (6) Neon persists protocol, calibration, ordered responses, quality, and reports via Alembic migration; (7) an integration test covers a full owned guest pilot and report; (8) code and reports explicitly label the pilot not clinically validated; (9) no AI computes or modifies an examination outcome. **Status:** implementation and software tests completed; clinical validation and suitability for public/clinical use remain blocked.

## Phase 5 — Responsive product and accessible motion

**Acceptance:** (1) all agreed routes and backend-fed content implemented; (2) tested at approved desktop/tablet/phone viewport set; (3) keyboard-only completion of navigation/content flows; (4) WCAG 2.2 AA audit issues triaged and critical blockers fixed; (5) reduced-motion and WebGL-unavailable paths retain all core content/actions; (6) particle iris, liquid theme, card tilt, GSAP storytelling, Anime.js micro-interactions preserve the scoped ownership and placement rules; (7) bento occurs only once near landing footer; (8) examination stimuli remain flat, stable, and free of theme/motion effects; (9) agreed performance budgets measured on reference devices and reported.

### Landing-page exit criteria (requested Phase 07)

1. Apply Alembic revision `7f30a4d6c291` to the authorized Neon development branch and verify API content version 2 and source URLs from the running FastAPI service.
2. Pass Playwright tests against real Next.js/FastAPI/Neon connectivity, including responsive 1440/768/390 layouts, guest Scan navigation, light/dark transition directions, reduced motion, source cards, and no serious/critical findings in the selected axe rules.
3. Observe particle assembly, scroll dissolution, reverse-scroll reconstruction and WebGL fallback on an actual supported browser; measure frame time and capture desktop/tablet/mobile screenshots.
4. Confirm all user-facing claims and official-source links, and preserve unavailable/planned states for mobile, multilingual/offline screening, IRIS-reviewed Insights and Connect.
5. Record the review evidence and remaining accessibility/performance issues in `PROGRESS.md`; until then the page implementation is not phase-complete.

## Phase 6 — Clinical protocol validation and Scan release gate

**Acceptance:** (1) only clinically reviewed, approved protocol version can start in any public release; (2) every device gate and calibration failure produces a safe blocked/paused path; (3) calibration error and hardware capability profiles are independently characterized; (4) human response/occlusion usability and accessibility are validated for target users; (5) prospective comparison to an appropriate reference standard and qualified clinical review are complete; (6) no unsupported interpretation, prescription, or diagnosis is surfaced; (7) independent single-device phone support exists only if separately evidenced; (8) urgent/referral language is clinically and jurisdictionally reviewed; (9) privacy and regulatory review approve the actual intended use. Until these gates pass, keep IRIS as a software pilot and do not present it as a clinically valid vision screen.

## Phase 7 — Adaption educational assistance

**Acceptance:** (1) account entitlement, selected stack/model, modalities, costs and terms checked; (2) estimate and explicit user approval precede any paid/credit-consuming operation; (3) backend-only key and allowlisted constrained calls; (4) no image/identifiable health data sent absent a separate approved design; (5) evaluated explanations cite stored source/result fields and cannot alter measurements; (6) failure/timeout/rate limit has usable non-AI fallback; (7) output safety evaluation and provenance recorded.

## Phase 8 — IRIS Insights Knowledge Hub

**Acceptance:** (1) Neon contains the eight categories, sourced article records, and explicit review state; (2) categories, paging, filtering, search, detail, featured and recommended content all come from FastAPI/Neon; (3) source, review, and text accessibility disclosures are visible; (4) assistance falls back safely when unavailable; (5) browser checks cover desktop/mobile, search, navigation, reading controls, and backend failure. See Phase 08 acceptance below.

## Phase 9 — IRIS Monitor and Screening Reports

**Acceptance:** (1) completed and inconclusive reports render only persisted backend fields, separate right/left outcomes, disclose quality and clinical limits, and never invent numeric values; (2) guest detail/download is owner-scoped and cross-session requests return 404; (3) downloadable reports are backend-generated, escaped, and explicitly preliminary/non-prescriptive; (4) demo login gates Monitor history, trends and preferences, and every visible historical record is synthetic at storage, API, UI and download layers; (5) shared demo account cannot persist real examinations; (6) numeric eye comparisons appear only when valid backend report outcomes exist, otherwise a truthful empty state is shown; (7) optional Adaption explanation cannot receive or modify numeric results; (8) live Neon API integration and Playwright desktop/mobile report/Monitor paths pass; (9) backend auth/ownership and report generation tests pass.

**Status:** Software implementation and live database/browser verification passed; the demo dataset intentionally has no numeric eye trends. This is not clinical validation.

## Phase 10 — Release readiness

**Acceptance:** (1) deployment architecture, data region, secrets, CORS, TLS, backups, retention, incident contacts and rollback are documented; (2) no unresolved critical/high accessibility, privacy, security, or clinical-review blocker; (3) agreed performance and compatibility matrix passes and evidence is recorded; (4) privacy/security review completed for actual flows; (5) release copy states intended use and limitations; (6) every “working” claim maps to observed implementation evidence.

## Change control

Record scope changes, decisions, and phase evidence in `PROGRESS.md`. Do not advance a phase by assuming an unresolved criterion has passed. Clinical validation, regulatory advice, and real-world screening claims require qualified review beyond software acceptance.

### Phase 8 — Insights implementation acceptance

1. Alembic applies the ordered `7f30a4d6c291` and `98bc33a1d72f` revisions on the authorized Neon development branch; Neon verifies category/article/source rows, review state, and GIN search index.
2. Each of eight categories has linked sourced content; every unreviewed item is explicitly disclosed and no qualified-review state/date is invented.
3. All six requested read endpoints return validated, paged/filterable FastAPI data from Neon; PostgreSQL full-text search works against the expression index.
4. Editing a database article changes the next frontend response with no frontend build; detail/source and related links resolve correctly.
5. Desktop/tablet/mobile layout, keyboard access, text resizing, supported browser speech, and screen-reader labels pass browser checks; no spatial clinic treatment is present.
6. Assistance returns deterministic source-linked fallback when Adaption/retrieval is unavailable; it cannot make unreviewed claims, diagnose, or alter screening data.
7. Backend schema/contract tests and live Playwright flows pass; evidence and remaining limits are recorded in `PROGRESS.md`.

Current status: Phase 08 and Phase 09 software acceptance evidence is recorded; see `PROGRESS.md`. Clinical validation and production release gates remain open.

## Phase 11.5 — Architectural simplification and integration recovery

**Acceptance:** (1) public pages load anonymously without creating guest records; a guest session begins only on exam start or an explicit sign-in flow; (2) generated public snapshots are reproducible from public FastAPI endpoints, carry content version/timestamp/source/review metadata, and never become manually edited duplicates; (3) live API data wins when available, while the landing/Insights library and article detail remain read-only available from a static snapshot during API/Neon outage; (4) service-worker cache excludes identity, searches/query strings, private reports, mutations and AI responses; (5) Monitor and report reads have bounded loading, clear errors and user-triggered retry, with no static personal history; (6) integration E2E injects a transient Monitor failure then proves a real Neon-backed retry and exercises anonymous public browsing, snapshot/offline routes, category/search/pagination, sourced article detail, and accessibility checks; (7) Adaption runtime and evaluation operations are only reported when actual responses/metrics are captured, and paid work uses a current quote plus explicit approval; (8) all changes and remaining gates are documented. Clinical/device validation and qualified medical/translation review remain separate blockers that this phase cannot satisfy.
