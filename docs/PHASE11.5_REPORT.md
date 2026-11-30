# Phase 11.5 — Architecture simplification and integration recovery

**Date:** 2026-11-30  
**Disposition:** Software integration recovery passed; production and clinical release remain blocked.

## Architecture decision

Public presentation is not required to load from the API on every visit. The frontend may own stable layout/presentation copy and may ship generated public-content snapshots for landing/Insights resilience. The FastAPI/Neon API remains the editable source for reviewable/persisted editorial content, source trails, review status, capability status and statistics. The sync script reads all pages and article details and validates the expected categories, article count, source references and review disclosures. Snapshots carry content version, generated timestamp, source and freshness notice. They are generated artifacts; do not hand-edit them.

Authentication, sessions, ownership, consent, exam protocols/state, scientific calculations, reliability assessments, reports, history, Neon persistence, and Adaption inference/output validation remain backend-controlled. The frontend continues to render and process camera frames locally. Offline mode serves read-only public information; it cannot create or verify an examination/report.

Public browsing no longer creates a guest record. Scan starts a guest session when a screening begins, and an explicit demo-login submit creates the guest CSRF session needed by the login contract.

## Monitor archive and prior browser failures

The Monitor E2E authenticated as the configured demo account, deliberately received a transient HTTP 503 on the initial history request, used the visible retry action, then loaded the real synthetic Neon archive. It opened a synthetic report and downloaded the report attachment. The archive did not show fabricated numerical outcomes. Monitor and report requests now have a 20-second deadline, cancel on unmount, and expose retry/error states.

The previous five failures had these causes and corrections:

1. Public Insights expected an implicit guest session. Public browsing is now explicitly anonymous; a separate Scan test verifies lazy guest creation.
2. The article-assistance test asserted obsolete fallback wording. It now checks the source-linked fallback actually returned.
3. A service worker intercepted a route-abort test. The isolated failure test blocks service workers and verifies saved snapshot behavior.
4. Monitor had no bounded loading failure state. Timeout/retry behavior was added and the live retry test verifies Neon-backed recovery.
5. PWA asserted the landing title before API content had loaded. It now waits for the real hero and independently verifies generated snapshot behavior.

An initial sandboxed rerun showed two Insights failures because sandbox policy blocked requests to the already-running local API; a direct authorized local check returned HTTP 200 for both public endpoints. The complete browser rerun with local API/Neon access passed. This environment restriction was not attributed to Neon or application code.

## Adaption evidence

The existing dataset remains `8e706a34-5a0d-4456-ab28-b07bf237b509`: succeeded, 100 processed rows, platform data-quality grade B/9.0 before processing to B/8.2 after processing. No hosted stack or AutoScientist run exists. The exported rows have known schema/coverage concerns and the separate 48-case holdout still needs human review. No duplicate dataset generation, retrieval indexing, training, or held-out evaluation occurred; those would not be justified before data and evaluation labels are reviewed.

The first opt-in live E2E attempt returned 404 before inference because the long-running API on port 8000 predates the current `/api/v1/intelligence/*` router. Its OpenAPI route list contained the legacy examination-assistance route only. The source app includes and registers the new router. To avoid restarting or disturbing a user-owned process, a current-code API was started separately on port 8001 and a current-code Next app on 3001.

The isolated real request traversed Next.js → FastAPI → Neon guest/exam authorization → Adaption hosted inference → response-schema validation → browser display. Playwright asserted `status=available`, model `deepseek-v4-flash`, no source IDs for this non-educational task, and visible assistance. Sanitized API logs recorded provider and app HTTP 200; 190 input tokens and 63 output tokens. Rate-based usage estimate at the published per-million token rates is 0.00001737 credits. Adaption ledger debit was not independently reconciled. Only generic backend-derived calibration context was sent; no identifiers, answers, measurements, webcam frames or biometric data were included.

The old port-8000 API was left running unchanged. It must be restarted through the normal development workflow before the standard port exposes the newer intelligence routes. The live E2E establishes integration only; it is not a safety evaluation, medical review, model evaluation or translation-quality result.

## Verification evidence

- Full Playwright suite against the existing local app and live FastAPI/Neon: **22 passed, 0 failed**, with the opt-in Adaption test skipped in that batch. Coverage includes Insights database browse/search/filter/pagination/detail/references, landing data and static fallback, guest anonymity/lazy session, Monitor retry/history/report download, PWA offline snapshots/cache exclusions, Scan permission/mobile limitations, theme/tilt/reduced motion and selected axe checks.
- Separate current-code live Adaption E2E: **1 passed**.
- Backend: `uv run pytest`: **24 passed**, one pre-existing Starlette/httpx TestClient deprecation warning.
- Backend Ruff: `uv run ruff check iris_api tests migrations --ignore B008`: passed.
- Frontend: `npm run typecheck`: passed.
- Production frontend: isolated temporary-copy Webpack build: passed. The existing user's `.next` development output was not overwritten.
- Neon migration integrity: live `alembic current` and local `alembic heads` both returned `98bc33a1d72f (head)`; `alembic check` reported no new upgrade operations.
- Snapshot synchronization against the live API succeeded for content version 2, 8 categories, 16 articles, 16 sourced details. All existing article/source review states remain unchanged and pending.

The browser run created its normal test guest/exam records and canceled the test examination where the test flow did so; no migration or content seed was applied by this phase.

## Remaining blockers / release decision

- No clinical validation, qualified protocol review, or real-device measurement accuracy evidence.
- Articles and sources remain pending qualified review; no medical-review label is asserted.
- No reviewed Hindi medical translations, no trained/ adapted model and no held-out model scores. The holdout cannot produce defensible evaluation numbers until its labels are independently reviewed.
- Adaption processor/retention terms and jurisdiction/consent review remain required before user-specific or production use.
- Standard development API on port 8000 needs a coordinated restart to use the new intelligence routes; isolated current-code Adaption integration passed.
- Production TLS/secrets, distributed rate limiting, retention/deletion, backup/recovery, incident response, and real-device performance/PWA validation remain open.
- GPU iris assembly/disintegration and physical GPU performance are not established by the headless browser tests; static/fallback behavior was exercised.

**Phase 12 readiness:** safe to proceed only for clearly limited software-prototype work and hackathon presentation. This report is not production, clinical, or regulatory approval.
