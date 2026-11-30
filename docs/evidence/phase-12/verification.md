# Phase 12 Evidence Index

## Captures

| Capture | Evidence |
|---|---|
| `landing-light.png`, `landing-dark.png` | Full landing page themes. |
| `landing-tablet.png`, `landing-mobile.png` | Responsive full landing at 768px and 390px widths. |
| `particle-hero-light.png`, `particle-hero-assembled.png`, `particle-hero-scrolled.png`, `particle-hero-reconstructed.png` | Actual browser renderer state and scroll sequence. Browser logged `webgl`; rendering used an 11,800 point budget. |
| `liquid-transition-light-to-dark.png`, `liquid-transition-dark-to-light.png` | Mid-transition captures in each direction. |
| `concluding-bento.png` | One footer-adjacent landing bento. |
| `scan-clinic-entrance.png`, `scan-consent-before-choice.png` | Spatial Scan welcome and explicit consent boundary. |
| `insights.png` | Live Insights page and Neon-backed articles. |
| `login.png` | Demo login screen; credential values are not present in the image. |
| `monitor-dashboard.png` | Synthetic-only archive and empty numerical trends. |
| `screening-report-synthetic-no-result.png` | Backend-generated synthetic report with no numeric eye result. |

No calibration or active measurement capture was made because the audit did not accept consent, use a real card measurement, or request camera access.

## Commands and results

- `npm run typecheck` — passed.
- `npm run build` — passed; nine routes prerendered/server-rendered successfully.
- `uv run ruff check` — passed.
- `uv run pytest` — 26 passed; one Starlette/httpx deprecation warning.
- Full Playwright: 23 passed, 1 failed, 1 skipped. Monitor passed once on isolated retry, but later repeats remained in the loading state after a responsive reload even though initial requests succeeded; the Monitor flow is not consistently verified. The skip is the opt-in live Adaption request.
- Focused Phase 12 capture suite: 2 passed; live browser emitted renderer `webgl`.
- `uv run alembic heads` — `98bc33a1d72f (head)`; Neon current revision matched. No migration applied in Phase 12.
- Neon read-only integrity/count queries: 1 user, 692 guests, 75 exam sessions, 3 synthetic reports, 8 categories, 16 articles, 11 sources, 30 article-source links, 65 unfinished exams, 0 non-synthetic reports.
- User-reported port 8000 read-only `/health/ready` — connection refused in the audit environment. Current source backend on isolated 8003 provided the live API path used in browser verification.

Browser tests in this audit use synthetic UI examples and automated permission handling. They do not verify actual webcam accuracy, human visual acuity, physical screen dimensions, or clinical performance.
