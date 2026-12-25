# IRIS project instructions

IRIS is a hackathon project for preliminary, accessible vision screening. Read this file and the relevant specifications in `docs/` before changing code, data, dependencies, prompts, or infrastructure. The specification files are the project's single source of truth; update them when an approved decision changes.

## Required reading

- Every change: `docs/PRODUCT.md`, `docs/ARCHITECTURE.md`, `docs/SECURITY.md`.
- UI and motion: `docs/DESIGN.md`.
- Examination, calibration, measurement, or report behavior: `docs/EXAMINATION.md`.
- Persistence, migrations, or demo account: `docs/DATABASE.md`.
- HTTP routes or payloads: `docs/API.md`.
- Any Adaption API, model, dataset, or prompt integration: `docs/ADAPTION.md`.
- External evidence, product claims, and citations: `docs/REFERENCES.md`.
- Project sequencing and state: `docs/ROADMAP.md` and `docs/PROGRESS.md`.

## Invariants

- Guest-first. Visitors can browse and run an assessment as a guest; they may register a personal account (username, password, one-time recovery code; no e-mail service) to keep results, and guest results are claimed by the account on sign-in or registration. Exactly one seeded demo account exists and it holds synthetic history only. Keep secrets out of source control and do not put database credentials in the frontend.
- Backend owns authoritative examination protocols, scientific decisions/results, authentication, authorization, reports, history, and persisted records. Public presentation copy may live in structured frontend content or in a generated snapshot of backend-published content when that improves availability; keep the backend/database as the single editable source for content with provenance/review metadata, regenerate snapshots from it, and label stale copies. No production mock APIs or fabricated medical values.
- Do not create a guest session merely because someone opens a public page. Create one when they begin a guest examination or explicitly enter the demo-login flow; public browsing remains anonymous.
- IRIS is preliminary screening, not diagnosis or a prescription generator. Clearly identify unsupported, uncalibrated, or incomplete paths.
- One device per screening session. No QR flow, pairing, optical attachment, or reliance on a second device. Smartphone support is capability-gated and independent.
- Adaption is the highest-priority AI integration. Do not launch paid/credit-consuming Adaption work without showing its estimate and receiving explicit approval.
- Never perform destructive Neon or other infrastructure operations without explicit authorization.
- During stimuli and measurements use a stable, flat, opaque surface without motion or distortion (`.stimulus` in the assessment flow). Bento belongs only near the landing-page footer.
- Preserve keyboard operation, reduced-motion behavior, responsive layout, privacy, performance, and scientific honesty as requirements, not polish.
- Do not claim a feature works until it has been implemented and verified. Keep `docs/PROGRESS.md` factual.

## Implementation practice

Before a change, identify its acceptance criteria in `docs/ROADMAP.md`; keep scope within the current phase. Prefer a small, compatible dependency set. Inspect the installed toolchain and official compatibility documentation before pinning versions. Do not add tests or run them unless requested; report verification actually performed.
