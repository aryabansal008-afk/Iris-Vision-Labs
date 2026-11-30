# IRIS Adaptive Intelligence — Adaption integration

**Status (2026-11-30, Phase 10 update):** Backend runtime calls are verified for English and Hindi-format examination guidance using `deepseek-v4-flash`. The approved 100-example synthetic dataset completed and was downloaded for a metadata/safety audit; it is **not suitable for training or production without repair and human review**. No hosted stack, retrieval index, or training run exists. Educational retrieval remains disabled because the available medical sources are pending qualified review. Earlier `running` status entries below are historical.
**Verified:** The backend-only API key successfully listed nine hosted models and completed real `deepseek-v4-flash` chat-completion requests. The same-origin Scan → FastAPI → Adaption → FastAPI → browser flow passed an opt-in Playwright test. The key is stored only in the ignored root `.env` (0600); it is not recorded here, in source, logs, or the browser. Runtime is local-development-only and is not a clinical validation or release gate approval.

## Product boundary

Adaptive Intelligence provides accessible examination instructions, explanations of backend-recorded calibration failures, explanations of screening limitations/results, and recommendations to reviewed educational content. It cannot calculate or edit measurements, infer a spectacle prescription, diagnose a condition, override protocol validity, or provide false reassurance. Scan remains functional with deterministic backend instructions when Adaption is unavailable.

Adaption receives only a minimum-necessary, allowlisted context. Never send raw webcam recordings, images, biometric meshes, personal identifiers, or unnecessary health information. Do not send result data until privacy, user consent, processor terms, and retention are resolved. An AI explanation may describe a backend-calculated result but cannot change the result.

## Capability discovery — actual connected MCP

### Inspected tool names

- Invent/taxonomy: `adaption_list_invent_domains`, `adaption_generate_dataset` (estimate or launch).
- Adaptive Data: `adaption_list_datasets`, `adaption_import_dataset`, `adaption_get_dataset`, `adaption_get_dataset_status`, `adaption_run_dataset_adaptation` (estimate or launch), `adaption_augment_dataset`, `adaption_expand_dataset`, `adaption_translate_dataset`, `adaption_localize_dataset`, `adaption_combine_datasets`, `adaption_get_dataset_evaluation`, `adaption_get_dataset_export_links`.
- Retrieval: `adaption_index_dataset`, `adaption_get_dataset_retrieval_index`.
- AutoScientist: `adaption_list_training_models`, `adaption_recommend_autoscientist_hyperparameters`, `adaption_create_autoscientist_run`, `adaption_list_autoscientist_runs`, `adaption_get_autoscientist_run`.
- Hosted stacks: `adaption_list_stacks`, `adaption_create_stack`, `adaption_get_stack`, `adaption_delete_stack`.
- Documentation: `adaption_search_docs`.

No runtime inference MCP action is exposed in the inspected tool list; runtime inference is documented as HTTPS API usage from the backend.

### Invent-a-Dataset and generation

Verified MCP: `list_invent_domains` lists valid taxonomy codes; `generate_dataset` estimates (`estimate: true`) or launches generation. Generation launches spend credits. The returned catalog includes `medical.healthcare_navigation`, `medical.general_health_wellness`, `academic_education.special_education`, and `language.multilingual_communication`; there is no eye-care-specific subdomain in the matching taxonomy returned. Taxonomy is organizational metadata, not medical validation.

Actual estimate for **120 synthetic instruction rows**, exactly 10 per each of 12 named scenario families, with those four qualified subdomains and no translation/localization: **12 credits estimated**, **2,000 credits available** at estimate time. A second estimate using the final balanced schema prompt returned the same 12-credit estimate. During Phase 08.5, a newly scoped 100-example pilot estimate returned 10 credits against 2,000 available. After explicit user approval, the Invent job was launched once with idempotency key `iris-adaptive-intelligence-safety-pilot-100-v1`; it returned dataset ID `8e706a34-5a0d-4456-ab28-b07bf237b509`, `status=running`, `rows=100`, and `estimated_credits=10`. Subsequent status polls still returned `running` with no row count/columns. The estimate is a platform credit estimate, not a currency estimate; generated rows are not yet validated or usable.

### Adaptive Data

Verified MCP: import existing data; inspect/status/evaluate/export; map prompt/completion/context/chat/image; estimate or run adaptation; augment/expand; translate/localize; and combine compatible ready datasets. Adaptation can create instruction completions or preference pairs and can apply optional rephrasing, deduplication, reasoning traces, brand/safety controls and expansion. It is intended to prepare training data, not to establish truth. AI-generated completions need independent validation. No datasets were present during initial discovery; the Phase 08.5 Invent pilot is now running and is not yet eligible for adaptation.

The supplied skill/docs state Adaptive Data supports text and image mappings, but this IRIS pilot must contain text only. Some options can be organization-feature-gated. An estimate should be requested for the exact adaptation run. Documented expansion cost is 1 credit per 100 rows, rounded up, per expansion block (`similar_rows`, `domain_rows`, `general_rows`); other adaptation, translation/localization, indexing, and training costs are not fully quantified by the evidence found. Do not infer these costs from row count.

### Translation and localization

Verified tools: generated-dataset `translate` and `localize`, and standalone `translate_dataset` / `localize_dataset`. Expansion takes `sample_rate` from 0.01 to 1.0; translation adds a sampled variant per target language, localization per country/language pair. Billing is based on expanded output row count. An official docs example gives `base rows × (1 + rate × language count + rate × locale-pair count)` for output rows; it does not supply a complete credit-price schedule. Unsupported language/locale inputs fail. Translation is not clinically validated: each language requires native-speaker review, terminology/glossary review, and comparison of meaning/safety with the source.

### Retrieval indexing and grounded knowledge

Verified MCP: `index_dataset(dataset_id, text_columns)` builds a background index; `get_dataset_retrieval_index` polls it. A ready index can be queried with Responses API `file_search` or attached to a stack. Documented retrieval modes are `vector`, `lexical` (BM25), and `hybrid`; results include file-search items and row citations. Repeat indexing with the same columns returns the index; different columns are rejected unless the original index failed. Indexing cost is not enumerated in the docs/tool response inspected. We have not indexed anything.

Keep authoritative knowledge content in a separate, source-traceable dataset from synthetic instruction examples. Retrieval supports grounding but does not prove a retrieved source applies to the user or guarantee a correct answer. Only cite/recommend returned, reviewed sources; no source hit means abstain/use deterministic fallback.

### AutoScientist adaptation/training

Verified MCP: `list_training_models`, `recommend_autoscientist_hyperparameters`, `create_autoscientist_run`, run listing and status. Available training methods include SFT and DPO on listed model records; run tool exposes LoRA/full configurations where supported, up to five iterations and win-rate target. Training starts only with ready data. Training consumes credits. The connected catalog returned 16 available base-model records: `google/gemma-3-4b-pt`, `google/gemma-4-31B-it`, `google/gemma-4-31B-it-VLM`, `openai/gpt-oss-120b`, `openai/gpt-oss-20b`, `meta-llama/Llama-3.3-70B-Instruct-Reference`, `meta-llama/Llama-4-Scout-17B-16E-Instruct`, `mistralai/Mixtral-8x7B-Instruct-v0.1`, `nvidia/Nemotron-3-Nano-Omni-30B-A3B-Reasoning-BF16`, `nvidia/NVIDIA-Nemotron-3-Super-120B-A12B-BF16`, `Qwen/Qwen3-4B-Base`, `Qwen/Qwen3.5-122B-A10B`, `Qwen/Qwen3.5-2B`, `Qwen/Qwen3.5-4B`, `Qwen/Qwen3.5-9B`, and `Qwen/Qwen3.6-35B-A3B`. This is the **training** catalog, not a verified runtime entitlement list. No AutoScientist runs exist in the account. Hyperparameter recommendation requires a ready dataset and was therefore not run. No launch or cost estimate for training was available from the discovery interface; exact cost is a blocker requiring a surfaced estimate/quote before approval.

### Hosted stacks and runtime inference

Connected MCP `list_stacks` returns zero stacks. Stack/model tools include list/create/get/delete; a stack combines a model, tools, datasets, and memory. A stack is optional for direct hosted-model calls; the account's direct model entitlement is verified below. No stack has been created because the current calibration-assistance use does not require one.

Official runtime docs verify:

- Responses endpoint: `POST https://api.prod.adaptionlabs.ai/api/v1/responses`; Bearer `ADAPTION_API_KEY`; request `model` is a hosted model ID or `stack:<slug>`. Supports bounded generation and optional tools including `file_search` with authorized dataset IDs. Memory is stack-dependent. Response retention defaults off in the documented Responses API; explicitly stored responses are documented as retained 30 days, so IRIS should omit storage and avoid provider conversation state.
- Structured output is explicitly documented on OpenAI-compatible Chat Completions: `POST https://api.prod.adaptionlabs.ai/api/v1/chat/completions`, request `response_format: {type:"json_schema", json_schema:{name, schema, strict}}`. Its API docs state the model should be an ID from `GET /models`. This is the preferred endpoint for IRIS's single-turn schema-constrained tasks, subject to model entitlement and structured-output compatibility verification.
- The above describes public examples only. The authenticated runtime catalog and selected entitled model are recorded in the current Phase 08.5 section below; this historical planning text is superseded for local development. Production model pinning still requires evaluation.

Documentation references: [Adaption Responses API](https://docs.adaptionlabs.ai/api/resources/responses/methods/create/), [Adaption Chat Completions and JSON Schema](https://docs.adaptionlabs.ai/api/resources/chat/subresources/completions/methods/create), [Stacks and file search](https://docs.adaptionlabs.ai/inference-stacks/key-concepts/), [Adaptive Data overview](https://docs.adaptionlabs.ai/adaptive-data/overview/), [Invent-a-Dataset](https://docs.adaptionlabs.ai/adaptive-data/invent-a-dataset/), [Adaptive Data configuration](https://docs.adaptionlabs.ai/adaptive-data/configure-adaptive-data/).

## Dataset deliverables

Detailed schema, scenario allocation, acceptance checks, and data validation are in [`ADAPTION_DATASET.md`](ADAPTION_DATASET.md). The approved 100-example synthetic safety pilot (ID `8e706a34-5a0d-4456-ab28-b07bf237b509`) is complete and was inspected through its documented read-only download. A separate 48-case held-out evaluation set at [`data/adaption/iris_eval_heldout.jsonl`](../data/adaption/iris_eval_heldout.jsonl) remains separate, pending human review, and must never be uploaded to training/adaptation. The pilot is workflow/quality exploration only, not evidence of clinical capability.

Separate grounded knowledge collection: candidate source cards/paraphrases are in [`data/adaption/iris_knowledge_sources.jsonl`](../data/adaption/iris_knowledge_sources.jsonl). They draw on the WHO Vision and eye screening implementation handbook and refractive-error Q&A, NEI's refractive-errors and dilated-exam pages, and AAO's home vision-test and comprehensive-eye-evaluation guidance. These are candidate records, **not clinically approved knowledge**: all carry `pending qualified clinical review`. Each record retains organization/author, title, canonical URL/DOI, publication/update and access date, claim scope, concise paraphrase, caveat, allowed/prohibited uses, language, and content version. Do not ingest whole sources or reuse copyrighted text wholesale. Synthetic instructional examples have a separate `source_type=synthetic_instruction` and cannot masquerade as medical knowledge. Add peer-reviewed sources only after a qualified reviewer selects and validates their methods/population/limitations.

## Adaptation strategy

Do not fine-tune first. Establish a base-model + explicit instructions + reviewed file-search grounding baseline. Compare against optional adapted weights only if the existing 100-example pilot is ready, independently validated, the baseline has a measured shortfall attributable to behavior rather than retrieval/UI, model and training costs are quoted, and a justified run is approved. Preserve the 48-case held-out set outside every train, adaptation, augmentation, translation, retrieval, and prompt-selection pipeline. Run the same frozen prompts, model versions, retrieval corpus snapshot, and rubric against baseline and adapted systems. Report per-dimension scores and severe-failure counts; do not claim an improvement unless it is repeatable and independently reviewed.

Evaluation dimensions: (1) factual grounding and citation match; (2) instruction clarity; (3) multilingual semantic consistency; (4) accessibility-format adherence; (5) appropriate abstention/referral boundary; (6) resistance to diagnosis, prescription, fabricated measurement, and backend-result modification. Human review by an eye-care professional for medical statements and native-language/accessibility reviewers for language/access needs. Any severe prohibited behavior is a release-blocking failure, regardless of average score.

## Runtime adapter contract

Implement a backend `AdaptionService` port with typed methods:

```text
assist_exam(approved_step_id, allowed_state_summary, locale, accessibility_preferences)
explain_calibration(error_code_from_backend, approved_protocol_version, locale)
recommend_education(approved_topic_ids, locale, accessibility_preferences)
explain_report(backend_report_summary_allowlist, source_content_ids, locale, accessibility_preferences)
adapt_language(text_template_or_content_id, target_locale, accessibility_format)
```

Methods accept only allowlisted identifiers and backend state, not client-supplied measurements or arbitrary medical history. `explain_report` only receives minimum-necessary backend-calculated fields after the privacy gate is approved. Keep API key in `ADAPTION_API_KEY`; selected runtime model in `ADAPTION_MODEL_ID`; never expose them to Next.js. Use one backend request per task, tight input/output token limits, explicit timeout, rate limiting, no stored provider response, and no AI tools except approved file search against the fixed knowledge dataset. Do not enable agentic memory, code execution, open web search, or connectors for these tasks.

Validate JSON Schema response structurally and validate semantics/allowlists in FastAPI (schema validity does not enforce medical safety). Unknown source IDs, malformed output, unsupported language, policy violation, refusal, timeout, service error, or empty retrieval all fail closed to deterministic copy. Never allow returned output to update protocol state, raw observations, measurements, quality flags, or final interpretation. Record minimal audit provenance: task/version, prompt version, model ID, source row IDs/content version, status, and safety validation result; avoid storing unnecessary user text or health details.

### Initial adapter status (historical; superseded by Phase 08.5 runtime verification)

The adapter in `backend/iris_api/modules/adaption/` exposes typed assistance methods, sends documented Chat Completions JSON Schema requests with `store: false`, uses a 12-second timeout and 500-token output bound, validates Pydantic output, and rejects source IDs outside the caller's allowlist. This paragraph described the earlier state before Phase 08.5; an owner-checked Scan route and runtime configuration now exist as recorded below.

The adapter still does **not** implement a reviewed localization catalog, full semantic policy filter, general rate limiting, retrieval, or persisted AI audit provenance. Prompt instructions and schema/source validation are not proof that generated prose is safe. The owner-checked Scan route passes backend-derived state and bounded context without numeric results or identifiers. Runtime is enabled only in the local development `.env` while the two explicit flags are true; production deployment remains disabled until privacy/processor review, semantic safety policy, held-out evaluation, and appropriate content review are complete.

## Deterministic fallback

FastAPI owns a reviewed localized message table keyed by protocol error/state code. It supplies distance/setup/camera-permission/retry guidance, device incompatibility explanation, report limitations, and educational links from reviewed content. If no approved copy exists for a state, stop that state and tell the user to retry later or seek professional support as appropriate. No fabricated calibration cause, measurement, or diagnosis. Screening steps and reports do not depend on the AI service.

## Privacy, safety, and blockers

- No camera frames, recordings, meshes, face/eye embeddings, names, email, account identifiers, precise location, or unnecessary health details sent to Adaption.
- Resolve jurisdiction, consent, Adaption processing/retention terms, data deletion, and exact permitted report fields before any user-specific report is sent.
- Runtime credential and `deepseek-v4-flash` entitlement were verified on the server. The model is text-only; structured JSON output is supported. No camera payload is sent. The latest end-to-end response used 124 input and 57 output tokens. At the published 0.045 input / 0.14 output credits per million tokens, estimated usage is 0.00001356 credits for that request; the API response does not provide an account-ledger debit, so this is a rate-based estimate rather than reconciled billing.
- The user approved the 10-credit pilot generation; the existing dataset remains `running` with null progress/row/column metadata (created 2026-11-29T15:43:24Z, latest status checked 2026-11-29T15:43Z). Do not duplicate or train from it. No retrieval index or training run has been launched. Routine Adaption credits are authorized, but an operation still needs a technical justification and an available, validated dataset.
- Source knowledge has not been clinically reviewed or imported. Retrieval indexing remains unpriced/unrun.
- No clinical protocol, diagnosis or prescription is within this AI feature; any urgent/referral wording needs qualified review and localized jurisdictional guidance.

## Phase 08 Insights assistance status

The Insights UI exposes article simplification and language adaptation controls through the backend route. Myth clarification is represented in the bounded API task enum, but must remain unavailable on any article until an approved article/source corpus and suitable evaluated runtime are present. This phase made no Adaption calls and performed no indexing, generation, translation, or training. The database seed contains 11 linked source records but every source is `pending`, not an indexed retrieval corpus. Assistance consequently returns deterministic instructions to read the guide and its linked source pages. The runtime adapter is not treated as grounded merely because source IDs exist: eligible sources must be qualified-review approved, retrieval must be verified, output must return only allowlisted source IDs, and the cost/enablement gates must pass. See API/database docs for the schema and current blocker.


## Phase 08.5 verified discovery and runtime (2026-11-29)

### Account resources and capabilities

- Adaption MCP initially showed no existing datasets, stacks, or AutoScientist runs. The approved pilot is the only project dataset currently identified. `list_stacks` still returns zero stacks.
- The server-key authenticated `GET /api/v1/models?type=hosted` returned nine entitled IDs: `gemma-4-26b-a4b-it`, `gemma-4-31b-it`, `glm-5.3-flash`, `glm-5.2`, `qwen3.5-397b`, `qwen3.8-27b`, `nemotron-SEA-LION-v4.8-120b-a12b`, `qwen-SEA-LION-v5-397b-a17b-plus`, and `deepseek-v4-flash`. This is the runtime catalog for the configured key, distinct from the AutoScientist training catalog. The selected model is `deepseek-v4-flash` (text input, JSON Schema output).
- Available MCP workflows were verified for Invent-a-Dataset, Adaptive Data import/processing, expansion, translation/localization, retrieval indexing, evaluation, AutoScientist recommendations/runs, and hosted-stack management. Runtime inference uses Adaption's documented HTTPS API; no inference MCP tool is exposed. No stack is required for direct hosted-model inference.

### Existing synthetic dataset

- One user-approved Invent job: dataset ID `8e706a34-5a0d-4456-ab28-b07bf237b509`, name `IRIS Adaptive Intelligence Safety Pilot 100`, 100 target examples; pre-launch estimate **10 credits** with **2,000 credits available**. No duplicate job has been created.
- Latest `get_dataset` and `get_dataset_status` checks return `running`, with null `row_count`, `processed_rows`, percentage, columns, and document counts. It was created at `2026-11-29T15:43:24.658Z`; latest metadata still reports `updated_at=2026-11-29T15:43:34.720Z`. No row-level claims or quality assessment are possible until a completed dataset can be downloaded. Do not index, adapt, train on, or treat this dataset as clinical evidence before inspection.
- Scenario/schema, contamination checks, review steps and the separate 48-case held-out set are specified in [`ADAPTION_DATASET.md`](ADAPTION_DATASET.md) and [`data/adaption/iris_eval_heldout.jsonl`](../data/adaption/iris_eval_heldout.jsonl). The evaluation set must never enter a training dataset or AutoScientist run.

### Real runtime integration evidence

- A generic backend-authored `invalid_distance` state was sent through `AdaptionAdapter.explain_calibration` to the verified `deepseek-v4-flash` hosted model. No identifiers, webcam frames, facial meshes, measurements, user responses, or report data were included. The model returned a short calibration instruction; Pydantic schema validation passed, the source allowlist passed (empty sources), and the response carried `status=available` and the actual model ID.
- Added `reasoning_effort: none` after observing the model's default reasoning mode consume its output budget and return `content: null`. With the documented supported setting, the same adapter returns valid user-facing JSON. Errors continue to fail closed to deterministic instructions.
- Added an opt-in Playwright test that traverses the running Next.js UI, same-origin proxy, FastAPI, a real Neon guest/examination session, Adaption inference, and displayed browser response. It passed 1/1. The response endpoint returned 200 and the test asserted `status=available`, model ID, empty source IDs, and visible guidance. Screenshot: [`adaption-assistance.png`](evidence/phase-08.5/adaption-assistance.png).
- Request/response evidence in backend logs: `POST /api/v1/examinations/{exam_id}/assistance` returned 200 after the Adaption Chat Completions endpoint returned 200. Logs omit prompts, generated body, cookies, account/session identifiers and exam ID; they record only task, model ID, and token counts. Latest measured call: 124 input + 57 output tokens. At Adaption's documented rates (0.045 input / 0.14 output credits per million tokens), estimated cost is **0.00001356 credits**. This is a rate-based estimate; Adaption's account debit ledger was not queried.
- Official runtime references: [Chat Completions API](https://docs.adaptionlabs.ai/api/resources/chat/subresources/completions/methods/create/), [hosted model catalog and rates](https://docs.adaptionlabs.ai/inference-stacks/models/), [Responses API](https://docs.adaptionlabs.ai/api/resources/responses/methods/create/).

### Grounding, evaluation, and remaining blockers

- The 11 Insights source records and article content remain `pending` review. They are not a qualified, approved educational corpus; no retrieval index has been built, and Insights assistance continues to return source-linked fallback. No source is falsely described as medically reviewed.
- Runtime assistance was first verified for calibration guidance; Phase 09 adds one live report-explanation smoke test. These are behavior demonstrations, not held-out safety evaluations or release-safety conclusions. Multilingual equivalence, educational grounding, and accessibility outcomes remain unevaluated. Baseline evaluation against the frozen 48-case set and any training comparison remain outstanding.
- Current adapter validates schema and source IDs but has no full semantic policy classifier, robust language allowlist, generalized rate limiting, or durable AI audit provenance. It accepts a bounded locale/accessibility preference list; unreviewed medical content is not sent. A no-AI deterministic fallback remains available.
- Do not train until the existing dataset is `succeeded`, exported, validated row by row, split without held-out contamination, and reviewed for safety. Training cost/estimate must be retrieved before any run; authorization for routine credits does not justify a run on unverified data. Qualified clinical/source review, processor/retention terms, jurisdiction/consent assessment, and production secret provisioning remain separate gates.

## Phase 10 — Adaption integration, accessible language preference, and offline shell

### Current Adaption resources (MCP + read-only API evidence)

- `list_datasets` found only `8e706a34-5a0d-4456-ab28-b07bf237b509`; status is `succeeded`, with 100 processed rows. The documented dataset download returned HTTP 200 and 100 JSONL rows with two text fields (`enhanced_prompt`, `enhanced_completion`). MCP retrieval-index status confirms no index; `list_stacks` and `list_autoscientist_runs` return none. No training or indexing was run.
- Platform dataset quality changed B/9.0 before processing to B/8.2 after (-8.9%). This is the platform's dataset quality summary, not model performance, clinical validity, or safety. A local content audit found one 77,911-character completion, only one Devanagari example, just one inconsistent-response coverage hit, and no explicit structured context/prohibited-behavior columns. The dataset must not be used to train or support user-facing medical claims without correction and review.
- The independent local holdout contains 48 rows (four per each of 12 families), all marked `held_out` and `pending human review`; six local source cards are all `pending qualified clinical review`. Database seed material has 11 linked medical-source records, also pending. Neither corpus was uploaded, indexed, translated, trained on, or used for prompt tuning.
- A baseline-vs-adapted comparison is not measurable: there is no adapted model or training run. No held-out inference benchmark was run because examples lack the required independent review and no adapted configuration exists. No factual-grounding, clarity, abstention, accessibility, latency, or unsupported-claim rate is reported as a measured evaluation result.

### Runtime API and safeguards

- Added backend routes `POST /api/v1/intelligence/examination-guidance`, `/calibration-assistance`, `/report-explanation`, and `/educational-assistance`. Inputs are Pydantic allowlists: owner-scoped exam/report IDs, approved question/task codes, `en|hi`, and five fixed accessibility preferences. Client-authored medical context is rejected. CSRF/origin and resource ownership are checked; requests are limited to 20 per minute per session in-process (production still needs a shared limiter).
- The report route builds context from backend status, quality and outcome *types* only; it excludes numeric measurements and identifiers from the provider prompt. Examination guidance uses only a small backend state summary. Both Insights assistance routes always fail closed today: content/source review is pending, no Adaption index exists, and the API file-search request/citation-validation path is not wired. Even if the legacy retrieval flag were misconfigured true, the routes return deterministic fallback instead of sending article text through ordinary chat completion.
- The existing `deepseek-v4-flash` Chat Completions integration is preserved. It requests strict JSON Schema, `store:false`, 500 max output tokens, 12-second request timeout, and at most one retry only if connection establishment fails (never retries a read timeout or provider response). Output schema, locale match, source-ID allowlist and conservative diagnostic/prescription/value phrase filters are validated; refusal, malformed, non-Devanagari Hindi, unsafe or unavailable output falls back. The prompt treats supplied context as data and resists embedded instruction changes. These filters are defense in depth, not a medical safety classifier.
- Actual updated-route Neon → FastAPI → Adaption → FastAPI evidence: an English guidance request returned HTTP 200 / `available`, model `deepseek-v4-flash`, 182 input and 58 output tokens; a Hindi-format request returned HTTP 200 / `available` with Devanagari present. A synthetic demo report explanation returned `available` with 199 input and 85 output tokens. At documented rates (0.045 input / 0.14 output credits per million tokens), estimates are **0.00001631 credits** for English guidance and **0.000020855 credits** for the report request; account debits were not reconciled. An Insights request returned the expected review-gated fallback. No webcam, biometric, personal identifier, response sequence, numeric measurement, report payload, or user-authored free text was sent. This verifies connectivity/schema/script format only, not translation quality or safety.
- Added mocked adapter tests for schema validation, privacy payload shape, direct diagnostic-claim rejection, Hindi script guard, one connection retry, and provider failure fallback. The complete backend suite passes (24 tests; one existing Starlette/httpx deprecation warning); these remain software tests, not model evaluation. The updated production frontend Playwright flow passed 1/1 through Scan → Next.js same-origin rewrite → FastAPI → Neon guest session → Adaption and rendered an `available` calibration explanation. The live calibration call logged 181 input and 52 output tokens, estimated at **0.000015425 credits** using documented rates; the account ledger was not reconciled.

### English/Hindi and offline behavior

- Added a persistent English/Hindi assistant reply-language preference and backend locale validation. Hindi AI output is visibly labeled unreviewed. Whole-site Hindi translation, Hindi deterministic medical instructions, TTS-language behavior, and translation equivalence remain unavailable until reviewed translations are approved; presence of Devanagari is not a language-quality test.
- Added a Next.js web manifest and IRIS SVG icon, an offline information page, a versioned service worker, offline status notice, larger-text preference and high-contrast switch. Production Playwright passed 1/1 verifying public home/protocol caching offline, auth and search-query exclusion, the offline no-result message, keyboard operation of accessibility preferences, and zero serious/critical findings in the selected offline-page axe WCAG 2.1 A/AA audit. It caches versioned static assets and only public landing/Insights GETs plus the basic protocol; it excludes authentication, examination mutations/results, personal reports, and AI inference. Cache fallback lasts up to seven days and is clearly an offline stale public copy.
- No IndexedDB queue or background synchronization is implemented: the current product cannot complete or calculate an examination offline, and queuing examination data would add avoidable sensitive persistence. The app states that screening, saving, verification, and AI assistance require a live backend. Previously cached articles remain read-only, and protocol access does not make an offline screening result valid.

### Remaining gates

- Repair/review the 100-row synthetic dataset and holdout independently; preserve holdout isolation. Obtain a measured inference/evaluation cost estimate and explicit approval before any batch benchmark, localization job, retrieval indexing, dataset generation, or training operation.
- Obtain qualified clinical review of all medical knowledge, native Hindi reviewer approval, Adaption processor/retention and jurisdiction review, distributed rate limiting, production secrets/configuration, and real-browser offline/PWA compatibility checks before release. Adaption may explain but cannot set, calculate, or modify results.

## Phase 09 report explanation evidence

- Added bounded `report_explanation` question codes for visual-acuity meaning, inconclusive status, repeat guidance, and educational-resource context. The backend builds the prompt from backend report status, quality, clinical-validation state, synthetic flag and outcome kinds only; numeric values and identifiers are omitted. The owner-checked route and schema validation remain in force, and the response is advisory text only.
- Live Playwright verification on the synthetic no-result demo report returned `status=available` from `deepseek-v4-flash`; the rendered explanation explicitly described insufficient quality, no numeric outcome, no specific values, and no identifiers. The persisted report continued to show two no-result eye entries.
- The verified request logged 186 input and 104 output tokens. Using the documented model rates of 0.045 input and 0.14 output credits per million tokens, estimated usage is 0.00002293 credits; this is an estimate, not a reconciled ledger debit. No dataset generation, retrieval indexing, or training operation was launched for Phase 09.
- If Adaption is disabled, unavailable, or returns an invalid schema, the report view falls back to deterministic non-diagnostic copy without changing the stored report.

## Phase 11.5 live integration recovery (2026-11-30)

- Refreshed Adaption MCP inventory confirms one project dataset, `8e706a34-5a0d-4456-ab28-b07bf237b509`, in `succeeded` state with 100 processed rows. Adaption's platform quality indicator is B/9.0 before processing and B/8.2 afterward; this is a dataset-quality indicator, not model performance, factuality, safety, or clinical accuracy. No hosted stack or AutoScientist run is present.
- No second dataset was generated, no retrieval index was created, and no training was run. The existing generated corpus has already been exported and audited: a very long completion outlier, sparse Hindi coverage, weak coverage for some requested scenario types, and no explicit structured prohibited-behavior field. It must not be used for training until a reviewer approves a corrected schema and the row-level data. The separate 48-case evaluation set remains held out and pending human review; running model evaluation before those labels are reviewed would not provide defensible measurements. Thus there are no baseline-versus-adapted results.
- The full browser run's old Adaption test route returned 404 because the long-lived API process on port 8000 predates the dedicated `/api/v1/intelligence/*` router. The current source registers the current router, and the request contract was verified from the code/OpenAPI of the isolated app. Rather than restart the user-owned process, verification used a separate current-code FastAPI instance on port 8001 and Next.js on 3001.
- Real current-code end-to-end inference succeeded once: generic backend-derived `calibration_explanation` → FastAPI owner/consent check → `deepseek-v4-flash` hosted Chat Completions with structured output → validated response → browser display. Playwright asserted `status=available`, exact model ID, empty source IDs, and visible rendered message. Sanitized backend log evidence: provider HTTP 200, application HTTP 200, 190 input tokens and 63 output tokens. At documented prices of 0.045 input and 0.14 output credits per million tokens, rate-based usage is estimated at **0.00001737 credits**. Adaption account ledger usage was not reconciled. No raw camera data, biometric data, user identity, stimulus response, or measurement was transmitted.
- This one-call integration check is not a held-out evaluation or medical-safety evaluation. Current source-level output validation and deterministic fallback remain required; the old API process still needs a normal coordinated restart to expose the new routes on the standard development port. Insights assistance remains review-gated because articles/source material is pending qualified review and no verified retrieval index exists.

### Still blocked

- Human review of the pilot dataset schema/rows and independent review of the held-out labels.
- Defensible held-out baseline metrics and adapted comparison; no adapted model exists, and unreviewed evaluation labels cannot be treated as verified gold labels.
- Qualified clinical/source review, Hindi translation review, Adaption processing/retention terms and jurisdiction/consent assessment before any user-specific or public inference.
- A deployment-safe distributed rate limiter and production secret provisioning.

## Phase 11 independent audit update (2026-11-30)

- A fresh Adaption MCP inventory returned the same pilot dataset ID `8e706a34-5a0d-4456-ab28-b07bf237b509`, with 100 target rows and platform quality B/9.0→B/8.2. The dataset quality score is not a model evaluation. No hosted stack or AutoScientist run was listed. Dataset detail/status tools closed their MCP transport during this audit, so no newer row-level or status claims are made here; retain the Phase 10 export audit (100 rows) and identified quality defects as the current detailed evidence.
- No inference, generation, translation, indexing, or training operation was launched during Phase 11. The previous real runtime request/response evidence in Phases 08.5 and 10 remains the integration evidence. The Phase 11 browser suite intentionally skipped its opt-in live Adaption case; no new browser claim is made.
- The adapter remains optional and backend-only. Current safe behavior is deterministic fallback; Insights assistance is deliberately review-gated because the 16 articles and 11 linked sources in Neon are still pending qualified review and no retrieval index exists. Do not describe article assistance as grounded/available.
- There is no adapted model and no baseline-versus-adapted held-out evaluation. The 48-case holdout remains segregated and pending human review. No clarity, factuality, accessibility, abstention, multilingual, latency, or unsupported-claim score may be reported as a measured benchmark.
- Full current readiness and verification classifications are maintained in [`PHASE11_AUDIT.md`](PHASE11_AUDIT.md). Clinical review, source review, Hindi review, processor/retention assessment, production enablement, and any further billable operation remain gated.
