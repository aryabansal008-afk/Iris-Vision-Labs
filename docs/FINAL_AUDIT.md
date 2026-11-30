# Phase 12 — Final IRIS Product Audit

**Audit date:** 2026-11-30 (Asia/Kolkata)  
**Readiness:** Demonstration prototype only. Not cleared for screening decisions, care, or production.  
**Status vocabulary:** Verified, Partially implemented, Failed, Blocked, Deferred.

## Executive findings

IRIS has a distinctive editorial identity, a live Neon-backed content path, a functional guest/demo authentication model, a synthetic Monitor archive, and a deterministic laptop visual-acuity pilot that refuses to produce unsupported numeric values. The hero's WebGL renderer was observed in the browser; a missing base position attribute was fixed so the particle geometry actually draws. The test evidence includes both themes, a reversible liquid transition, desktop/tablet/mobile landing captures, the Scan entrance and consent boundary, Insights, login, and demo history/report screens.

This is not a validated eye examination. The supported measurement path has not been verified on a real physical device or against a qualified eye-care examination. A human did not grant camera consent during this audit, so calibration and live stimuli were not entered. No numeric measurements were fabricated to produce those screenshots. Adaption has documented, prior live-inference evidence for constrained explanatory assistance, but there is no adapted model, retrieval index, held-out performance evaluation, or independently measured advantage over the deterministic baseline.

The local service the user reported on port 8000 was not listening when checked, including with an authorized read-only readiness request. Verification therefore used the current source backend on isolated port 8003 and a temporary frontend on 3002, connected to the authorized Neon development database. Those temporary processes were not the user's port-8000 service.

## Requirement status matrix

| Original requirement | Status | Evidence / limitation |
|---|---|---|
| Soft Clinical Futurism, editorial composition, IRIS palette | Verified | Landing and product captures show the specified blue/lavender/peach palette; dark surface is `#212121`. |
| Manrope / Inter typography hierarchy | Verified | Loaded in app source and visible across captures. |
| Particle iris assembles, responds, dissolves, and reconstructs on scroll | Partially implemented | Browser reports WebGL renderer and captures assembled/scroll/reverse-scroll states. GPU output is visibly rendered. Motion state is not asserted by a deterministic visual-difference test; no physical GPU performance profile exists. |
| GSAP / ScrollTrigger storytelling | Partially implemented | Scroll-triggered sequences are present; browser states were captured, but timing/quality has not been independently profiled on hardware. |
| Anime.js micro-interactions | Partially implemented | Library and interactions exist; no complete motion-by-motion coverage or frame profile. |
| Reversible organic theme transitions | Verified | Browser captures record light-to-dark and dark-to-light transition midpoints; theme persists, reduced-motion behavior is covered by browser tests. |
| Four-corner card tilt and reduced-motion/touch behavior | Verified | Existing Playwright design-system tests cover signs in all four corners, spring-back, touch, and reduced-motion; selected axe checks pass. |
| Single closing bento, near footer | Verified | Full landing screenshot places one bento grouping above the final CTA/footer. |
| Spatial clinic exclusively in Scan | Partially implemented | Spatial visual language is in Scan; landing, Insights, Monitor are editorial/flat. Spatial treatment is not used on optical stimuli. |
| Backend-delivered landing copy and sourced statistics | Partially implemented | Live content request verified and home content reflects runtime configuration after a source fix. Some presentation strings and layout labels remain frontend-owned; a complete field-by-field content ownership audit was not possible. |
| Backend/Neon-owned Insights categories/articles/references/search | Verified | Live E2E covers listings, category filter, PostgreSQL search, pagination, detail, related links, references, text controls, and fallback. Neon read confirms 8 categories, 16 articles, 11 sources, 30 links. All 16 articles and 11 source records remain pending qualified review. |
| Backend-controlled examination protocol and progression | Partially implemented | Current API has versioned state transitions and deterministic progression tests. The browser suite does not complete a consented human measurement. |
| Calibration enforces physical/display conditions | Partially implemented | Calibration and invalid-condition rejection routes pass software integration tests. Browser values and camera telemetry are user/client-derived and do not independently establish physical display size, luminance, or viewing distance. |
| Webcam stays local and may be denied | Verified | Browser test confirms denied-permission recovery and no forced continuation. No webcam stream was granted or accuracy claimed. |
| One-device flow, no QR/pairing/optical attachments | Verified | Inspected Scan UI/routes; no QR, pairing, secondary controller, or specialized attachment dependency. |
| Supported laptop measurement demonstrated end-to-end | Blocked | A real person must consent and provide measured display calibration; this audit intentionally did not accept consent or start camera/stimuli. Current software also states it is not clinically validated. |
| Smartphone measurement support | Deferred | Browser UI and tests identify laptop-only measurement; mobile browsing remains responsive, but smartphone examination is unsupported. |
| Stimulus surfaces stay flat, stable, and high contrast | Partially implemented | Measurement mode suppresses decorative motion/tilt and uses flat surfaces; no calibrated physical display or luminance verification. |
| Reports reflect actual backend results and preserve no-result states | Verified | Live synthetic no-result report displayed without numeric eye measures and retained disclaimer; downloading report verified in the existing monitor test. |
| Refraction/prescription/diagnosis claims excluded | Verified | Refractive estimation remains disabled; report and product disclaimers say preliminary screening, not a prescription or diagnosis. |
| Guest access and session isolation | Verified | Auth integration suite covers anonymous/guest sessions, ownership boundaries, expiration behavior, login, logout, and persistence. |
| Exactly one predefined registered demo account | Verified | Neon read confirms one user; synthetic report rows map to the demo account. |
| Shared demo account contains synthetic-only history | Verified | Neon snapshot: 3 reports, all synthetic; 0 non-synthetic reports. No numeric results in seeded rows. |
| Demo account archive reload and report-link stability | Partially implemented | The archive renders in captures and the records belong to the demo user. Monitor passed once on isolated retry, but later responsive reload attempts remained in a loading state despite successful initial requests. |
| Session expiration and guest-data cleanup | Partially implemented | Expiration is checked and tested; database cleanup is opportunistic, not scheduled. Audit snapshot shows 692 guest sessions and 65 unfinished exams; records were not deleted. |
| Neon connectivity, Alembic consistency, schema integrity | Verified | Isolated backend served live Neon. Migration revision and head `98bc33a1d72f`; Neon integrity inventory from prior read-only audit: 32 FKs, 22 PKs, 14 unique constraints, 20 checks, 63 indexes. No schema changes made during this audit. |
| Landing/Insights/Scan/Monitor frontend-to-backend-to-Neon path | Verified | Full browser suite observed live home, Insights, Scan guide, login and Monitor; API/Neon responses reached browser. Current backend was on 8003. |
| User-reported backend at port 8000 | Failed | Read-only readiness request could not connect to `127.0.0.1:8000`, including elevated local access. No restart was attempted. |
| Adaption hosted inference and safe fallback | Verified (prior evidence) | Phase 10/11.5 actual request and response documented in `ADAPTION_EVIDENCE.md`; prior live E2E returned a validated contextual response. This audit's full suite skips the opt-in live paid/provider call. Deterministic fallback remains available. |
| Adaption dataset provenance | Verified | Dataset ID and platform status documented in `ADAPTION_EVIDENCE.md`; it is synthetic assistance data, not clinical evidence. |
| Adaption retrieval, trained stack, and held-out evaluation | Deferred | No retrieval index, hosted stack, AutoScientist run, or baseline-vs-adapted evaluation exists. |
| English/Hindi/adaptive accessibility quality | Partially implemented | English and Hindi pathways/instruction simplification exist; no verified medical Hindi translation or comparative multilingual evaluation. Keyboard, text sizing, voice fallback, reduced motion and accessible UI have software coverage, not full assistive-technology certification. |
| Offline education/PWA behavior | Verified (software) | Browser test confirms cached public content and explicit limitations; it does not claim offline backend verification or screening results. |
| Secret isolation and private health data boundaries | Partially implemented | Frontend contains no DB credential; webcam processing remains local; AI payloads are minimal. This is not a penetration test or deployment security review. |
| Responsive desktop/tablet/mobile | Verified (layout) | Landing captured at 1440, 768, and 390 CSS pixels; Insights/Scan/Monitor mobile tests pass. Smartphone examination remains unsupported. |
| Clinical validity and device accuracy | Blocked | No prospective comparison, qualified sign-off, clinical validation, sensitivity/specificity, or physical hardware validation. |
| Production readiness | Blocked | Port 8000 unavailable in audit environment; retention/deletion/backup/legal/operations/security and clinical release gates remain. |

## Actual verification record

- **Browser:** full Playwright run: 23 passed, 1 failed, 1 skipped. Monitor passed once on isolated retry, but subsequent repeats remained in the loading state after a responsive reload despite initial API calls succeeding. Increasing waits to the frontend 20-second deadline did not make reload behavior reliable. The opt-in Adaption live request was skipped to avoid an unrequested hosted call.
- **Additional visual capture suite:** 2 passed. Captured WebGL hero state, scroll/reverse scroll, both theme transition directions, themes, responsive landing, Scan entrance/consent, Insights, login, Monitor, and a synthetic no-result report.
- **Backend:** `uv run pytest`: 26 passed in 267.58 seconds, with one Starlette/httpx `TestClient` deprecation warning.
- **Frontend:** `npm run typecheck` passed.
- **Python lint:** `uv run ruff check` passed after adding explicit B008 suppressions for FastAPI `Depends` signatures in Insights.
- **Migrations:** Neon reports `98bc33a1d72f`, matching the single Alembic head. No migration was applied or stamped in this audit.
- **Database counts at audit end:** users 1; guest sessions 696; exam sessions 75; screening reports 3; categories 8; articles 16; medical sources 11; article-source links 30; unfinished examinations 65; non-synthetic reports 0.
- **Performance:** no Lighthouse score, physical device timing, GPU FPS, memory, or clinical latency claims are made.

The verification commands and visual evidence are linked in [`evidence/phase-12/verification.md`](evidence/phase-12/verification.md). Screenshots are in [`evidence/phase-12/`](evidence/phase-12/).

## Design notes and minor refinement

The inspiration folder contained its README, visual-direction document, token JSON, concept board, motion specification, reference library, and three PNGs. The concept/reference documentation names `02-cyber-futurism.png`, but that file is not present.

The browser capture showed the iris renderer was mounted but its custom shader geometry did not draw because the buffer geometry had no base `position` attribute defining vertex count. The hero now includes that attribute, and a real WebGL context rendered its 11,800-point budget during Playwright. A central dark pupil and controlled radial fibers improve iris recognition. This verifies rendering in the browser environment only, not the appearance, thermal cost, or frame rate on a user's GPU.

The backend landing-content response now labels Adaptive Intelligence from actual backend configuration, and does not imply retrieval grounding when no retrieval index is enabled. The previously seeded content described the runtime as disconnected despite active backend configuration.

## Audit outcome

IRIS is suitable for a carefully narrated hackathon software demonstration that clearly distinguishes a software pilot from validated eye care. It is not ready for real-world screening use or launch. Do not proceed to a public clinical use case until the blocked scientific/device validation and qualified content/legal/privacy reviews are complete.
