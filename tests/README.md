# Cross-service acceptance tests

Frontend browser tests are in `frontend/tests/e2e/`; backend tests are in `backend/tests/`. Tests requiring database connectivity must use the dedicated Neon development project and make real requests. Never substitute an in-memory/mock DB for the Phase 02 Neon verification gate.
