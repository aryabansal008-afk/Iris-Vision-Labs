# Database specification

## Development resource

The dedicated Neon project is **IRIS Dev**, project `sparkling-sound-59194885`, development branch `br-cold-star-bi3j8jwe`, database `iris`, PostgreSQL 17, AWS `ap-southeast-1`. The unrelated `WATERMELON` project was not changed. The project is on the free plan. Neon MCP and Alembic both verified the development schema.

The root `.env` contains backend-only development credentials; `.gitignore` excludes it and it is locally mode-restricted. Never copy secret values into source, browser configuration, logs, documentation, command output, or this file. `.env.example` contains placeholders only. Rotate credentials if exposed.

## Schema and migration state

Revision `b7c1d2e3f4a5` (2026-12-24) adds `assessments` (one guided multi-test visit; owner is a user or a guest session; stores calibration snapshot, module list and the unified `result` JSON), `exam_sessions.assessment_id`, the module values `colour_vision`, `contrast_sensitivity`, `astigmatism`, the statuses `TESTING_BOTH_EYES` and `SKIPPED`, `current_eye = 'both'`, and `users.display_name`, `users.email`, `users.recovery_code_hash`, `users.recovery_code_issued_at`. It seeds three active `exam_protocols` rows (`iris_colour_vision_screen`, `iris_contrast_sensitivity_screen`, `iris_astigmatism_screen`, all version 1). Each assessment module is a child `exam_sessions` row that reuses `device_calibrations`, `test_runs`, `test_responses` and `eye_results`; the acuity child also keeps its `screening_reports` row. The backend's `DATABASE_SSLMODE` setting (default `require`) allows a local PostgreSQL without TLS for development.


Alembic revisions:

- `0001_content_items` — backend-managed homepage content.
- `704a7f412177` — identity/session, consent, examination, report, educational-content, translation, and audit schema.
- `e49eb67704d3` — examination state-machine fields/checks, per-run adaptive state, and the versioned laptop visual-acuity pilot protocol/evidence metadata.
- `7f30a4d6c291` — version 2 backend-owned landing-page content and source metadata.
- `b7c1d2e3f4a5` — Insights search/index fields and initial editorial content/source records.

The development branch is at `b7c1d2e3f4a5` (verified with Alembic and Neon MCP on 2026-11-29). The active pilot protocol is `iris_va_laptop_pilot` v1 and marks clinical validation `not_validated`. Neon verified the new session module/current-eye/configuration-fingerprint columns and three matching check constraints. Tables include `users`, `auth_sessions`, `guest_sessions`, `consents`, `user_preferences`, `exam_protocols`, `exam_sessions`, `device_calibrations`, `test_runs`, `test_responses`, `quality_assessments`, `eye_results`, `screening_reports`, `articles`, `categories`, `medical_sources`, `article_sources`, `site_content`, `translations`, `audit_logs`. Phase 02 `content_items` and `alembic_version` are retained.

The ORM uses PostgreSQL UUID identifiers, UTC timestamps, JSONB for versioned structured definitions/preferences/records, foreign keys, indexes, uniqueness, and check constraints. User/guest ownership is exclusive on consents and exam sessions. Composite foreign keys require the exam consent to belong to that same owner. Guest deletion cascades through owned consent and examinations; dependent observations/reports cascade with examinations. Protocols used by examinations are restricted from deletion. Reviewed source records are restricted while attached to article claims. Audit actor references become null on owner deletion.

### Phase 09 Monitor records

`seed-demo-history` idempotently adds three synthetic `INCONCLUSIVE` demo sessions and screening reports. Each report contains two eye entries with `value: null`, no `EyeResult` measurements, explicit synthetic provenance, and no numeric trend value. Monitor history/trends/preferences require the demo account; history only queries records where both session and report are synthetic. The demo account is blocked from starting a screening session. The live branch had 33 incomplete guest-owned sessions at Phase 09 start; these were left untouched.

Two PostgreSQL triggers add data-integrity rules: examinations on the shared demo account must be marked synthetic, and a screening report's synthetic flag must match its examination. Neon MCP verified both triggers. One non-clinically-validated pilot protocol is seeded. The published `content_items` row for slug `home` is version 2 (the Phase 07 seed table; Phase 03 `site_content` remains empty). Insights contains 8 categories, 16 articles, 11 medical source records and 30 article-source claim links; all article and source review statuses remain pending. Phase 09 seeded three synthetic, inconclusive demo reports with null eye values. The configured demo account's database value is an Argon2id hash, not the plaintext passcode.

## Connections and migration workflow

- FastAPI loads `DATABASE_URL`, optional `DATABASE_URL_UNPOOLED`, and auth settings server-side using Pydantic Settings and the root `.env` in local development.
- Runtime SQLAlchemy uses the pooled Neon URL with bounded pool, pre-ping, recycle, timeout, and required TLS. Alembic uses the direct URL when configured and `NullPool`.
- Apply reviewed changes with `cd backend && uv run alembic upgrade head`; confirm using `uv run alembic current` and Neon MCP (`get_database_tables`/`describe_table_schema`). Do not edit a live schema outside a versioned migration.
- `GET /health/ready` runs a real `SELECT 1`. No mock database adapter exists.
- Never run destructive downgrade/reset operations against shared or production resources. Before future production schema changes, use a branch/backup and rehearse rollback on non-production.

## Retention, synthetic data, and clinical boundaries

Guest sessions expire after the configured TTL (development default 24 hours); expired guest-owned examinations and consents are purged when a new guest session is created. Authentication sessions default to 12 hours and expire server-side. Expired auth-session rows are purged during guest creation. A scheduled cleanup process, user-requested deletion workflow, retention policy review, backup/restore drill, and production recovery procedure remain unimplemented.

The model permits only minimum derived measurements and provenance. Never persist continuous webcam recordings or raw facial meshes. Camera-assisted positioning sends only relative face drift/presence and exposure-band aggregates; it does not estimate physical distance. The shared demo account must contain synthetic demonstration history only; the database trigger rejects non-synthetic examinations for it. No synthetic data establishes clinical measurement accuracy. Examination, calculation, quality, and report routes create unvalidated software pilot records. Report detail/download and demo-only Monitor history/trends/preferences query Neon through FastAPI. Insights routes query the migrated content through FastAPI.

## Data governance still required

Before real screening data: decide jurisdiction, consent language, purpose/retention/deletion, encryption/access, audit retention, user export, backup/restore, incident response, and qualified clinical review. Establish a separate production Neon project/branch, roles, secrets, and data region. This spec is not a legal or compliance claim.

## Insights content and search (Phase 08)

Migration `b7c1d2e3f4a5` follows local Phase 07 revision `7f30a4d6c291`. It adds `articles.is_featured`, `categories.description`, a featured/published btree index, and the English full-text GIN expression index, and seeds 8 categories, 16 original educational drafts for publication, and 11 traceable medical source records plus article-source claim scopes from `data/insights/seed_v1.json`. Each article is marked workflow `pending`, `reviewed_at` and `reviewed_by` remain null, and the client displays “Not medically reviewed.” Source rows are also `pending`; their presence is attribution, not approval. The seed file SHA-256 is pinned in the migration to make edits require a new migration. Downgrade retains content rows and removes only its index/column additions.

Insights endpoints query Neon on each request; the frontend does not embed article copy. The content can be edited in Neon through the authorized editorial workflow and is visible on the next request without a frontend rebuild. Applied with the standard `uv run alembic upgrade head` workflow and verified at `b7c1d2e3f4a5`, the available head. The migration chain was checked from `0001_content_items` through `704a7f412177`, `e49eb67704d3`, `7f30a4d6c291`, and `b7c1d2e3f4a5`. The earlier hostname resolution failure was isolated to the Codex sandbox: DNS and TCP/5432 failed inside it, while authorized unsandboxed DNS/TCP and application connections succeeded for the same configured endpoint. This was an execution network restriction, not a reason to replace the Neon project or alter the configured connection. Neon MCP verified the expected category/article/source counts, category assignments, source links and pending review status.
