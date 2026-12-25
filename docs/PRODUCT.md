# IRIS product specification

**Tagline:** Vision Care Without Barriers.  
**Status:** Phase 09 Monitor/report software implementation and live integration are verified, 2026-11-29. Clinical validation is not established.
**Audience:** Hackathon participants and future engineering, design, and clinical reviewers.

## Purpose

IRIS aims to make a first step toward vision care more accessible by turning an everyday laptop or capable smartphone into a single-device preliminary screening experience. It is educational and screening software; it is not an eye-care professional, diagnosis, prescription, or replacement for a comprehensive eye examination.

## Product modules

1. **IRIS Scan:** single-device preliminary screening; experimental refraction is a research track and must not yield a prescription.
2. **IRIS Monitor:** screening reports and longitudinal history, with provenance and quality status visible. Shared demo history must be explicitly synthetic.
3. **IRIS Insights:** backend-managed educational content about lenses, eye conditions, safe self-care, and vision topics, with sourcing and review state.
4. **IRIS Adaptive Intelligence:** Adaption-powered examination assistance, accessible instructions, educational guidance, and plain-language explanations of recorded reports. It must not create measurements or clinical conclusions.
5. **IRIS Connect:** future referral infrastructure; no provider network or referral service is assumed to exist.

## Access model

Guest-first use is the default: anyone can start an assessment without an account. A visitor may create a personal account (username and password; a one-time recovery code replaces e-mail recovery because IRIS sends no e-mail). Assessments run as a guest are claimed by the account on registration or sign-in, so a person can finish a screening first and keep it afterwards. Guest records live on the server for the guest session's lifetime (24 h) and are purged with it. Exactly one seeded demo account exists; it holds synthetic Monitor history only and cannot run personal screenings. Credentials are never committed to the repository.

## Product principles and constraints

- Backend-driven application content, screening protocol definitions, and results.
- Laptop-first examination, independent smartphone support only where measured device capability allows.
- One device per session; no QR code, pairing flow, or optical attachment.
- Do not infer optical measurements from unsupported hardware or calibrations.
- Consent and limitations are clear before camera use or examination.
- No treatment recommendation, diagnosis, or prescription claim.
- Accessible, private, responsive, and usable when animation or WebGL is unavailable.

## Current implementation boundary

The app includes a laptop pilot at `/scan`, demo login, backend-fed landing and Insights content, and the Phase 09 report/Monitor foundation. Neon is at migration revision `98bc33a1d72f`; three demo history entries are synthetic, inconclusive workflow examples with no numeric outcomes. Guests can access only their own screening reports. The shared demo account cannot create or store a screening session. IRIS Connect remains future infrastructure. The examination pilot is not clinically validated.

## Initial user journey

Landing → (optional) sign in or register → Dashboard → Start vision assessment → consent → device check (camera optional) → screen and distance calibration → guided tests (near visual acuity, contrast sensitivity, colour vision, astigmatism screen; each may be skipped) → backend scoring → result with flags, reliability, recommendations and limitations → printable report → assessment history and side-by-side comparison → profile and settings. Every value on the result is copied from a backend-scored outcome; nothing is estimated client-side. The demo account's Monitor shows synthetic history only.

## Success measures

At initialization, product outcomes are hypotheses, not achieved results. Measure: completion and abandonment by step; invalid-session and calibration failure rates; keyboard and screen-reader completion; layout at agreed mobile/tablet/desktop widths; result provenance completeness; content source/review coverage; and performance on a defined reference device set. Set numerical targets after a baseline and protocol review, before claiming success.
