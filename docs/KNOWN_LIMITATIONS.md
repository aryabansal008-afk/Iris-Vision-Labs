# IRIS Known Limitations

## Scientific and device limitations

- IRIS is not clinically validated and must not be used for diagnosis, prescriptions, or care decisions.
- No prospective comparison against a qualified vision examination has been conducted. Sensitivity, specificity, repeatability, and clinical accuracy are unknown.
- Refractive sphere/cylinder/axis estimates and prescriptions are disabled. Unsupported or insufficient results must remain inconclusive.
- The current examination pilot is laptop-only. Smartphone measurement is not supported.
- Browser DPI, CSS pixels, user-entered screen measurements, and uncalibrated face landmarks do not establish true panel size, luminance, ambient lighting, or physical viewing distance.
- Camera-assisted relative positioning has not been validated on physical webcams. No person consented to camera access during the Phase 12 audit.
- Real calibration, a live optical stimulus, real individual-eye responses, and a human-generated report were not demonstrated in this audit.
- Software tests verify code paths and state rules only; they do not establish measurement validity.

## Adaption limitations

- One 100-example synthetic dataset exists (`8e706a34-5a0d-4456-ab28-b07bf237b509`), with quality/coverage concerns documented in [`ADAPTION_EVIDENCE.md`](ADAPTION_EVIDENCE.md).
- No adapted model, AutoScientist training run, hosted stack, retrieval index, or held-out baseline comparison exists.
- Actual hosted inference was verified in a prior phase, but the Phase 12 full suite skips live provider calls. No Phase 12 inference was performed.
- There is no measured evidence that Adaption improves safety, clinical accuracy, multilingual quality, or accessibility over deterministic baseline instructions.
- Article AI assistance is unavailable until qualified content review and verified retrieval/citation support are complete.
- Hindi medical translations have not been professionally reviewed.

## Content and privacy

- All 16 educational articles and 11 medical source records are marked pending qualified review; none should be called medically reviewed.
- Production privacy/jurisdiction/processor and retention reviews are incomplete.
- Guest expiration is enforced, but cleanup is opportunistic; no scheduled expiration/deletion job is configured.
- The Phase 12 Neon snapshot contains 692 guest sessions, 75 exam sessions, 3 synthetic reports, and 65 unfinished examinations. Most additional sessions are from integration/browser checks. Automated flows did not record webcam frames; test-created sessions can contain test calibration metadata. No report was generated from this audit's Scan flow. These rows were not deleted because deleting live database rows is destructive and was not requested.
- The shared demo account is synthetic-only at this snapshot: one user, three synthetic no-result reports, zero non-synthetic reports. Never enter real personal health data into the shared account.
- Export/deletion workflows, backup/recovery rehearsal, retention schedule, and incident response remain incomplete.

## Operations and visual performance

- The Monitor dashboard can remain in its loading state after a responsive full-page reload, even when the initial archive and API calls succeeded. One isolated E2E retry passed; later repeats failed to leave the loading state.
- The expected user-reported FastAPI port 8000 did not accept a read-only local readiness request during the audit. A current-code backend on isolated port 8003 served the actual E2E checks and Neon responses.
- No Lighthouse score, physical-device bundle transfer, GPU FPS, webcam latency, memory profile, or thermal behavior was measured.
- WebGL was observed in headless browser testing; GPU behavior varies by device and has not been profiled on representative hardware.
- Automated accessibility checks cover selected WCAG rules only; no full assistive-technology or qualified accessibility audit has occurred.
- Rate limiting, production cookie/TLS deployment, secrets rotation, monitoring, backup/recovery, and legal review remain release gates.
