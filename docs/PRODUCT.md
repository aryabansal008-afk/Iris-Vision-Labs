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

Guest-first use is the default. There is exactly one predefined registered demo account and no public registration. The demo account must not contain real patient history. Account identifier, credential distribution/rotation, and demo data are launch decisions; credentials are never committed to the repository. Guest retention and whether guest results persist locally or remotely require a documented privacy decision before implementation.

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

Explore as a guest → read an educational overview → start Scan → review limitations and consent → verify device capability and environment → complete only supported calibration and protocol steps → receive a result only when valid data exists → review or download the private guest report. The demo account's Monitor shows synthetic history only; guest examination data is not transferred to the shared account.

## Success measures

At initialization, product outcomes are hypotheses, not achieved results. Measure: completion and abandonment by step; invalid-session and calibration failure rates; keyboard and screen-reader completion; layout at agreed mobile/tablet/desktop widths; result provenance completeness; content source/review coverage; and performance on a defined reference device set. Set numerical targets after a baseline and protocol review, before claiming success.
