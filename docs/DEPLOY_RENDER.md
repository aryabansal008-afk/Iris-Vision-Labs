# Render deployment guide

IRIS deploys as two Render web services from this monorepo:

```mermaid
flowchart LR
  Browser --> Web[Next.js web service]
  Web -->|same-origin browser request, server-side rewrite| API[FastAPI API service]
  API --> Neon[(Dedicated Neon production project)]
  API -. optional, disabled by default .-> Adaption[Adaption runtime]
```

The root `render.yaml` is a Render Blueprint. It defines a free Node service (`iris-web`) and a free Python service (`iris-api`) in Singapore. The frontend reverse proxy calls the API URL from its server-side `IRIS_API_UPSTREAM` setting. The browser does not receive database credentials. Render Free services spin down after 15 minutes without inbound traffic and can take about a minute to wake. The 750 free instance hours are shared across the workspace each month, which is enough to keep one instance continuously running, not both. No paid Render plan is selected by this configuration.

## Before deploying

1. Push the repository including `render.yaml` and the Render start-command update to GitHub.
2. Create a separate Neon project for public deployment, preferably in Singapore. Do not point a public app at the existing development database, because it contains development/guest records. Keep the connection strings out of GitHub.
3. Make sure the Neon project allows connections from Render. Copy its pooled connection URL and direct connection URL from the Neon dashboard. Use SQLAlchemy-compatible `postgresql+psycopg://` URLs, with TLS enabled.
4. In the backend service's Render environment, set `DATABASE_URL` to the pooled URL and `DATABASE_URL_UNPOOLED` to the direct URL. Set `DEMO_PASSCODE` to the intended demo passcode. The visible demo login hint is `user1` / `12345678abc`, so set the backend passcode to that exact value if you want the displayed hint to authenticate. Never use this demo credential for a real account.

## Create the Render Blueprint

1. In Render, choose **New** then **Blueprint** and connect the GitHub repository and deployment branch.
2. Review the two services in `render.yaml`. Both use the free plan and Singapore region. The API start command runs the versioned Alembic migration chain, idempotent demo account/history seed commands, then starts Uvicorn on Render's `$PORT`.
3. `API_CORS_ORIGINS` is set in `render.yaml` to the deployed frontend origin `https://iris-web-mqgj.onrender.com` (a JSON array or a comma-separated list are both accepted). It is also the backend's trusted Origin allowlist for CSRF checks, so it must match the URL visitors use, including any custom domain. The example name `iris-web.onrender.com` is not the deployed origin; using it causes `403 The request origin is not allowed.` on guest start and login. Rejected origins are logged by `iris.security`.
4. For `IRIS_API_UPSTREAM`, enter the public HTTPS URL of the deployed `iris-api` service, for example `https://iris-api.onrender.com`. Use the actual URL shown by Render if the name has a suffix.
5. Add the two Neon URLs and demo passcode to the API service's secret environment values. Keep `COOKIE_SECURE=true`. Leave the Adaption key unset and its flags false unless a separate deployment decision enables that integration.
6. Apply the Blueprint. Wait for the API health check and frontend health check to pass. Confirm `https://<api-service>.onrender.com/health/ready` reports database readiness, then open the frontend URL and verify landing content, login, and Insights before sharing it.

The API health check is `/health/ready`, so the API will not be healthy unless it can connect to Neon. Migrations/seeds run before Uvicorn starts and any failure prevents the API from becoming ready. Commands use the standard Alembic workflow. Seed functions are idempotent, so Render restarts do not add duplicate demo data.

## Deployment limitations and safety

- This is a public software pilot, not a clinical service. Do not collect real patient information. The demo login credentials are intentionally public and only the synthetic demo account may use them.
- A newly created production Neon project starts without the app schema. The API startup command upgrades it using Alembic and seeds the demo account and synthetic Monitor history. Review the migration chain and verify the selected Neon project before the first deploy.
- Free web services can sleep when idle, so the first request may take longer. For a live demonstration requiring consistent response time, review Render's current paid plan prices before changing either `plan: free` value.
- Adaption inference is disabled by default. Do not add an Adaption key or enable paid inference without checking current costs and approval.
- `DATABASE_URL` and `DATABASE_URL_UNPOOLED` must point to the same dedicated production database. Never enter the old development connection into this public deployment.
- The user must connect GitHub to Render and enter secrets in the Render dashboard. No Render account action or cloud resource has been created from this workspace.

## Troubleshooting

- **API deploy fails before listening:** inspect the deploy logs for `uv sync`, Alembic, or Neon errors. Check Python `3.14.10`, both database URLs, and Neon network access. Do not print full connection strings while debugging.
- **API is ready but frontend shows unavailable content:** check `IRIS_API_UPSTREAM` uses the exact public API service URL with `https://`, and redeploy the frontend after changing it.
- **Scan shows "The request origin is not allowed" (found 27 Dec 2026):** the live `iris-api` rejected `https://iris-web-mqgj.onrender.com` and accepted `https://iris-web.onrender.com`, so its `API_CORS_ORIGINS` in the Render dashboard still held the old example value; Render keeps dashboard values and does not re-read `render.yaml` for an existing service. Fix: Render → `iris-api` → Environment → set `API_CORS_ORIGINS` to `https://iris-web-mqgj.onrender.com` (no trailing slash; add any custom domain, comma-separated), save, and redeploy `iris-api`. Remove `https://iris-web.onrender.com`: that hostname may belong to another Render account, and trusting it lets that site make authenticated requests to IRIS. Since 27 Dec the Scan page no longer creates a guest session on load, so it opens to the intro even when this is misconfigured; pressing Begin then shows an explanatory message instead.
- **Build log warns "`VIRTUAL_ENV=/opt/render/project/src/.venv` does not match the project environment path `.venv`":** harmless (uv uses `backend/.venv` for both build and start). To silence it, set `UV_PROJECT_ENVIRONMENT=/opt/render/project/src/.venv` on `iris-api` (already in `render.yaml`; add it in the dashboard for an existing service) and redeploy with "Clear build cache & deploy" once, so the environment is rebuilt at that path.
- **Login/guest requests fail with Origin or CSRF errors:** `API_CORS_ORIGINS` must include the exact frontend origin, including scheme and hostname, with no trailing slash.
- **Login credentials are rejected:** confirm backend `DEMO_USERNAME=user1` and set `DEMO_PASSCODE` to match the public hint shown beside the fields. The account seed runs during API startup.
- **MediaPipe fails:** the frontend build prepares and checksum-verifies the pinned local MediaPipe assets. Check that the deployed frontend includes `/mediapipe/wasm/` and `/mediapipe/models/` responses. No external model download is required at runtime.
