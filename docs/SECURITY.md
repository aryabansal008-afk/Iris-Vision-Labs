# Security and privacy specification

## Authentication and session controls

- Visitors are anonymous until the backend creates an isolated expiring guest session. Registration (`POST /api/v1/account/register`) requires an active guest session and its CSRF token, stores only an Argon2id password hash, issues a 16-hex-digit one-time recovery code (stored as an Argon2id hash, shown once) and claims the guest's assessments. Recovery (`POST /api/v1/account/recover`) verifies username + recovery code, sets the new password, revokes every session and issues a fresh code; failures count toward the same 5-attempt lock. There is no OTP, OAuth, e-mail, QR, or device-pairing flow.
- Exactly one configured demo account is seeded idempotently by the backend CLI. Only an Argon2id hash is stored. The user has explicitly requested that the demo username and passcode be displayed next to the login fields for hackathon access. Treat these as intentionally public demo credentials, never reuse them for a real account, and keep all non-demo credentials in server-only secret configuration, outside source, frontend bundles, docs, telemetry, and logs. The demo account must continue to contain synthetic history only.
- Session identifiers are 256-bit random opaque tokens; only SHA-256 digests are stored. `iris_session` is HTTP-only, `SameSite=Strict`, scoped to `/`, and Secure when configured. Default TTLs: 12 hours for authenticated sessions and 24 hours for guests; server-side expiry/revocation is authoritative.
- State-changing requests check exact configured Origin and require a CSRF token bound to the server-side session. Login requires an active guest, revokes it, and issues a new auth session. Logout revokes the session and starts a fresh guest session. Repeated invalid attempts trigger temporary account lock.
- `COOKIE_SECURE` defaults true. The local HTTP environment overrides it only for localhost development. Production must use HTTPS with Secure cookies. Review `API.md` for the browser contract.
- For a public Render deployment, put Neon pooled/direct URLs and `DEMO_PASSCODE` in Render's secret environment settings. Configure `API_CORS_ORIGINS` to the exact frontend HTTPS origin for CSRF Origin checks. `COOKIE_SECURE` must remain true. Do not use the development Neon database for a public deployment.

## Authorization and synthetic data

Database foreign keys enforce exclusive user/guest ownership and require an examination's consent to belong to that owner. Examination and report routes use owner checks and return not-found for foreign resources. Demo-account examinations must carry `is_synthetic=true` (PostgreSQL trigger); reports must match their examination's synthetic flag (trigger). The demo account cannot start examinations; its Monitor archive contains only three synthetic, inconclusive no-measurement examples.

## Data minimization

Treat screening sessions/results as sensitive health-related data. Phase 04's position monitor processes frames and face landmarks in the browser and sends only aggregate position/exposure flags. It does not upload or retain continuous webcam recordings or raw facial meshes. The client-reported aggregate itself is not cryptographically attested or independently verifiable, and is not a clinical measurement. Do not infer physical distance, illuminance, or visual acuity from face landmarks.

Guest sessions and linked examination/consent rows are purged when expired-guest cleanup runs during guest creation. A scheduled cleanup service, deletion/export controls, production retention policy, and backup/restore drill remain open.

## Secrets and application boundaries

- Neon credentials and Adaption API keys remain backend-only. `.env` is ignored; `.env.example` contains placeholders. Never add database variables to `NEXT_PUBLIC_*`.
- FastAPI owns application content, protocols, calculations, quality, results, and reports. The frontend renders and may process camera input locally; it cannot author medical conclusions.
- Adaption may explain backend-provided facts only. Do not send webcam video, facial meshes, personal identifiers, or unnecessary health information. The verified Scan calibration request includes a generic backend state and accessibility preferences only. Validate structured output and source IDs; AI cannot change a result, diagnose, or create a spectacle prescription. Backend logs allowlist only task, model ID and token counts for usage estimation; they omit prompt and response bodies.
- Request/error logs omit bodies and query values. Unexpected errors return generic text and log only an error class. Exact-origin CORS is configured; same-origin Next.js rewrite is the browser path.

## Verification and limits

Phase 03 tests verify login, guest access, persistence, logout, CSRF, cross-session ownership, guest expiry, demo-account seeding, and schema. Phase 04 adds a live Neon guest examination through both eyes, consent/calibration gates, duplicate-response rejection, quality gating, and a labelled report. Phase 09 verifies owner-only report reads/downloads, synthetic demo filtering, the demo exam prohibition, and preference CSRF. These functional checks are not a penetration test, clinical validation, formal security assessment, complete authorization coverage, or production hardening claim. Rate limiting is limited to per-account failure lockout; general request throttling is not implemented.

Jurisdiction, applicable privacy/health laws, deployment region, processor terms, consent wording, deletion SLA, retention, breach response, and regulatory classification have not been assessed. Resolve with qualified review before collecting real user results.
# Phase 05 Scan client controls

- Webcam acquisition uses `getUserMedia({audio:false})`; MediaPipe runs in-browser. Frame pixels, facial landmarks and meshes are not sent to FastAPI. On route unmount, navigation, or explicit recalibration, camera tracks are stopped.
- The browser sends only aggregate camera presence, relative position stability and rough exposure checks to the examination API. Face-size change is an engineering heuristic relative to a local baseline, not a physical distance measurement. Users measure viewing distance with a tape measure.
- Speech recognition is invoked only on an explicit button action for the 4 m distance response. The browser's speech provider may process audio; IRIS does not store or upload recordings. Buttons/keyboard remain available for the near test. Browser-dependent speech recognition must not be represented as universally available.
- Adaption assistance remains fail-closed unless both `ADAPTION_ASSISTANCE_ENABLED=true` and `ADAPTION_COST_APPROVED=true`. Those flags are enabled only in the local development `.env` for the verified Scan calibration task; production remains disabled by default. Inputs exclude camera summaries, personal identifiers, raw response sequences and numeric results. The Phase 05 “no provider inference” status was historical and is superseded by the Phase 08.5 verification below.
- Actual test surfaces are opaque neutral gray with white/ink stimulus contrast; page themes and motion are not allowed to restyle the optotype. Camera and voice errors preserve server-side state guards. Client-reported camera quality remains untrusted evidence, not a verified sensor attestation.

## Insights content and assistance

Insights articles are public educational content and do not contain user-specific examination or account data. Source references are served from `medical_sources` through their article links. `pending` content is explicitly marked not medically reviewed; no medical-review date is inferred. The assistance endpoint accepts only a task enum, locale, and bounded accessibility preferences. It uses backend-held article text and source identifiers only after both the article and attached source records are approved; otherwise it returns deterministic fallback. It sends no account identifier, webcam data, biometric data, exam result, or raw user health narrative. Runtime was verified for non-identifying Scan calibration assistance in local development; Insights retrieval remains disabled until source review and indexing are verified. The API key remains server-side in ignored `.env` and never enters frontend code.

# Phase 09 report and Monitor controls

- Report detail and download resolve the report's examination owner server-side. Unknown IDs and other-owner reports return the same `404 RESOURCE_NOT_FOUND` response.
- Guest reports are scoped to the current guest session. Shared Monitor history, trends, and preferences require the configured demo account; history filters on both session and report `is_synthetic` flags.
- The demo account cannot start an examination. Its archive holds only fictional, inconclusive workflow examples without numeric values, preventing real screening data from entering shared history.
- Downloads are HTML attachments built from backend report fields; dynamic strings are escaped and responses use `no-store` and `nosniff`.
- Adaption explanations receive report status, quality/validation labels, outcome types, synthetic status, and a bounded question prompt only. No numeric eye-result values, identifiers, or camera data are sent; responses cannot modify persisted results.


## Phase 10 offline and AI boundary

The service worker may cache versioned static resources and explicitly public landing/Insights/protocol GET responses only; Insights search URLs are excluded to avoid retaining user-entered queries. It must not cache auth state, examination mutations, result/report routes, or Adaption inference. There is no IndexedDB queue or offline session synchronization; offline mode is read-only and cannot claim backend verification. Adaption requests originate only in FastAPI, use strict backend-derived task context, and receive neither camera data nor report numeric measurements. Hindi AI text is unreviewed and must not be presented as a medically reviewed translation. The current rate limiter is per-process only and requires a shared production control.
