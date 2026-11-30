# FastAPI service

Run `uv sync --all-groups`, set root `.env`, migrate using `uv run alembic upgrade head`, then `uv run uvicorn iris_api.main:app --reload --host 127.0.0.1 --port 8000`.

`DATABASE_URL` must use the Neon pooler for application traffic. `DATABASE_URL_UNPOOLED` is used by Alembic when present. `GET /health/ready` executes `SELECT 1`; it never substitutes a mock connection. OpenAPI UI is `/docs`.

Feature packages are intentionally boundaries, not implemented examination logic. `modules/adaption/` is optional and must not receive camera, biometric, identifying, or unnecessary health data.
