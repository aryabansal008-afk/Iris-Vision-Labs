# IRIS Hackathon Demonstration Guide

**Duration:** 6–8 minutes. This is a software demonstration, not an eye examination.

## Before the demo

- Start the current FastAPI service and confirm `/health/ready` reports Neon ready. In the Phase 12 audit environment, the current source was run on 8003 because port 8000 was not listening.
- Start the Next.js frontend with `IRIS_API_UPSTREAM` pointing at that backend.
- Use the owner-provided predefined demo account only for Monitor. Do not put the passcode in slides, source, browser screenshots, or logs.
- Use the synthetic demo archive. Do not enter personal health information.
- Do not start camera capture or claim to conduct a real screening in a public demo. If a human demonstration is planned, obtain their consent and explain the unvalidated status first.

## Narrated route

1. **Landing (45 sec):** introduce IRIS as a preliminary access prototype. Point out the GPU-rendered particle iris, the one-device intention, and the clear limitation statement.
2. **Motion and theme (30 sec):** scroll the hero to show the particle states, reverse scroll, and toggle both light/dark directions. The dark background is `#212121`.
3. **Single-device clinic (45 sec):** open `/scan`, read what the pilot attempts to assess and its limitations. Click the start action only to show the consent screen; do not accept consent on a participant's behalf.
4. **Calibration boundary (30 sec):** explain that calibration checks user-provided display geometry and relative camera positioning; it does not measure panel luminance or medically validate viewing distance. Avoid claiming a real calibrated distance unless independently established.
5. **Adaptive assistance (45 sec):** explain a previously verified Adaption request: backend-calculated calibration context was sent without webcam imagery or personal identifiers; Adaption returned structured wording; FastAPI validated it; deterministic guidance remains the fallback. Do not imply a fine-tuned model or retrieval grounding.
6. **Report (30 sec):** show the synthetic no-result report screenshot. Explain that it contains no eye measurements and is intentionally labeled as a fictional workflow example.
7. **Insights (60 sec):** browse live Neon-backed categories/articles, search, detail, source references, reading controls, and pending-review disclosure. Do not present articles as medically reviewed.
8. **Monitor (45 sec):** authenticate the predefined account and show the three explicitly synthetic no-number workflow records and empty trend state.
9. **Persistence (20 sec):** state that content, demo records, sessions, and reports are served from FastAPI/Neon. Do not expose database credentials.

## Verified screenshots

See [`evidence/phase-12/`](evidence/phase-12/) for landing light/dark, particle states, both liquid transitions, Scan entrance/consent, Insights, login, Monitor, and synthetic report. Calibration and active-stimulus screenshots are intentionally absent because no examination consent or physical calibration was obtained during the audit.

## Honest closing

IRIS demonstrates accessible interaction design, a deterministic software pilot, and optional Adaption-powered explanations. It does not demonstrate clinical accuracy, a refractive prescription, validated camera distance, or AI medical diagnosis. The prototype is not for care decisions.
