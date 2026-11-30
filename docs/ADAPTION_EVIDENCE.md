# Adaption AI Evidence

**Audit date:** 2026-11-30. This document records what has been observed and distinguishes it from planned work.

## Verified resources

| Resource | Verified identifier/status | Interpretation |
|---|---|---|
| Synthetic IRIS safety-assistance dataset | `8e706a34-5a0d-4456-ab28-b07bf237b509`; succeeded; 100 processed examples | Synthetic assistance examples only. Not a clinical dataset, model, or safety benchmark. |
| Adaption quality indicator | B; 9.0 → 8.2 (−8.9%) | Platform data-quality summary. It is not model performance or medical quality. The decrease is a reason for additional review, not a safety score. |
| Hosted runtime model | `deepseek-v4-flash` | Invoked through backend-hosted Adaption chat-completions integration, not a fine-tuned IRIS model or hosted Adaption stack. |
| Hosted stacks | None discovered | No hosted stack identifier is available. |
| AutoScientist runs | None discovered | No model adaptation/fine-tuning was run. |
| Adaption retrieval index | None verified | No citation-grounded Adaption retrieval path is enabled. |
| Held-out comparison | Not completed | No baseline-versus-adapted scores or measured quality gain is claimed. |

## Actual runtime evidence

Prior Phase 10/11.5 isolated live browser test exercised the real path:

1. FastAPI determined a generic calibration assistance context.
2. The backend sent a minimal, non-identifying request to Adaption.
3. Adaption's hosted provider returned HTTP 200 using `deepseek-v4-flash`.
4. FastAPI validated the structured result and returned HTTP 200.
5. The browser rendered the assistance response.

The recorded request used 190 input tokens and 63 output tokens. The prior report estimated 0.00001737 credits using then-current token rates; provider billing/ledger debit was not reconciled. No new provider call, dataset generation, indexing, or training was launched for Phase 12. The current full E2E suite intentionally skips the opt-in live Adaption test to avoid another unrequested hosted call.

Code and previous trace references: [`ADAPTION.md`](ADAPTION.md), [`PHASE11.5_REPORT.md`](PHASE11.5_REPORT.md), [`evidence/phase-08.5/adaption-assistance.png`](evidence/phase-08.5/adaption-assistance.png). The screenshot is a denied-camera UI state and does not itself prove an AI response; the HTTP evidence and live E2E do.

## What Adaption contributes today

- Context-aware plain-language explanations for backend-determined calibration and examination states.
- Optional accessible/simplified phrasing, bounded language adaptation, and explanation of a backend-generated no-result report.
- A structured response path with schema validation and deterministic fallback.

The deterministic system already supplies the protocol, validation, result/no-result decision, limitations, and core safe instructions. Adaption improves the wording and context of explanations; no measured improvement over baseline has been demonstrated. It cannot calculate eye power, change a report, diagnose a condition, or replace deterministic examination rules.

## Dataset provenance and quality gates

The 100-example safety pilot was generated through Adaption Invent-a-Dataset after the user's explicit 10-credit approval. It covers calibration failure, guidance, accessibility, simplified education, inconclusive results, abstention, and safe professional-care routing. It remains synthetic; synthetic examples cannot establish clinical measurement accuracy.

The existing review records identify material coverage and quality concerns, including a very long completion, sparse Hindi examples, uneven coverage of requested scenarios, and weakly explicit prohibited-behavior representation. The dataset must be manually reviewed and versioned before it is used for training or any claimed evaluation. The separate 48-row held-out set has not passed human label review and has not been used for training or benchmark claims.

Educational source records and article/source relationships exist in Neon, but all 16 articles and all 11 source records are pending qualified review. The article assistant intentionally returns a source-linked deterministic fallback until article and sources are approved and a verified retrieval/citation pipeline exists. Do not describe the current system as grounded retrieval.

## Safety and privacy boundary

- Adaption calls originate in FastAPI; API keys remain server-side.
- Payloads are limited to non-identifying state/error context, user-selected accessibility/language needs, or synthetic report context.
- Raw webcam frames, facial meshes, personal identifiers, and unnecessary measurements are not sent.
- Backend scientific results are immutable to the model response.
- Output must satisfy structured schemas and safe-language checks; service errors fall back to deterministic instructions.
- An unavailable model does not stop exam logic, report access, or article reading.

## Evaluation still required

No measured baseline-versus-adapted result exists. Before training or promoting the model, review and freeze a train set and a separate held-out set, verify dataset quality and source licenses, define blinded human rating criteria, and record actual outputs/latency. Compare grounded factual accuracy, instruction clarity, multilingual consistency, accessibility, abstention, unsupported diagnostic claims, and schema validity. Do not publish scores until a complete run is reproducible.
