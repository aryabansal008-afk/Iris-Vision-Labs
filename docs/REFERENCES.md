# Evidence and references register

This register separates visual inspiration, product references, and scientific starting points. Listing a source is not endorsement, validation, or proof that a specific protocol is suitable. Check current content, methods, applicability, date, and rights before relying on it.

## Local inspiration audited

- `IRIS-inspiration/README.md`
- `IRIS-inspiration/design/visual-direction.md`
- `IRIS-inspiration/design/tokens.json`
- `IRIS-inspiration/design/concept-board.html`
- `IRIS-inspiration/motion/signature-experiences.md`
- `IRIS-inspiration/resources/reference-library.md`
- Supplied screenshots present: `01-soft-futurism.png`, `03-liquid-theme-light.png`, `04-liquid-theme-dark.png`. Referenced `02-cyber-futurism.png` is missing. Supplied image/video-search concepts are not local originals.

## Product / scientific starting points supplied by the handoff

- [WHOeyes](https://www.who.int/teams/noncommunicable-diseases/sensory-functions-disability-and-rehabilitation/whoeyes)
- [Easee](https://easee.online/)
- [Visibly](https://www.govisibly.com/)
- [EyeQue](https://www.eyeque.com/)
- [ZEISS online vision screening](https://www.zeiss.co.in/vision-care/eye-health-and-care/zeiss-online-vision-screening-check.html)
- [Essilor vision test](https://essilor-visiontest.aav-tech.com/)
- [Peek Vision](https://peekvision.org/)
- [PMC12093271](https://pmc.ncbi.nlm.nih.gov/articles/PMC12093271/)
- [PMC8899852](https://pmc.ncbi.nlm.nih.gov/articles/PMC8899852/)

The two papers are scientific starting references only. They do not establish IRIS device validity, accuracy, safety, eligibility criteria, or regulatory status. Capture bibliographic details, methods, population, limitations, and a qualified reviewer before deriving any protocol.

## Phase 04 examination methodology review

Reviewed for the unvalidated laptop software pilot on 2026-11-29. The 2024 smartphone refraction paper uses a phone moved toward the subject, smartphone-specific camera/display conditions, and discloses a related patent. The 2022 study evaluates a smartphone far-point method in a myopic cohort; its population and method do not establish transfer to a stationary laptop. Neither method is implemented for IRIS. The pilot uses only conventional logMAR stimulus geometry and a generic 2-down/1-up staircase as software design references, not as validation of a chart or clinical result.

- [Luo et al. (2024), Subjective Refraction Test Using a Smartphone for Vision Screening](https://pmc.ncbi.nlm.nih.gov/articles/PMC12093271/): JoVE 212, 10.3791/67506. Reports a smartphone app protocol and limited clinical comparison; discusses a moving phone, selfie-camera facial features for distance, inclusion of myopic participants, and patent disclosure. Refraction and astigmatism techniques excluded from IRIS pending separate applicability, permissions, and validation review.
- [Luo et al. (2022), Preliminary Evaluation of a Smartphone App for Refractive Error Measurement](https://pmc.ncbi.nlm.nih.gov/articles/PMC8899852/): Translational Vision Science & Technology 11(2), article 40. Smartphone-only far-point refraction study; not a stationary-laptop visual acuity validation. See study record and full paper for study population, limits, and reported agreement/repeatability.
- [National Research Council, Visual Acuity Testing Protocol](https://www.ncbi.nlm.nih.gov/books/NBK207559/): source for standardized ETDRS distance/scoring context. IRIS is not ETDRS-equivalent; its custom two-choice task only borrows the logMAR/arc-minute stimulus-size convention.
- [Levitt (1971), Transformed Up-Down Methods in Psychoacoustics](https://moodle2.units.it/pluginfile.php/553227/mod_resource/content/0/Levitt_1971_SCALA.pdf): theoretical reference for 2-down/1-up staircase behavior under psychophysical assumptions. It is not a validated visual-acuity protocol.

The implementation is explicitly not clinically validated. It is not a public-use or clinical-use clearance. See [`EXAMINATION.md`](EXAMINATION.md) for protocol boundaries and unresolved evidence gates.

## Design / implementation references supplied

[Codrops](https://tympanus.net/codrops/), [React Bits](https://reactbits.dev/), [Aceternity UI](https://ui.aceternity.com/), [Magic UI](https://magicui.design/), [21st.dev](https://21st.dev/), [Awwwards](https://www.awwwards.com/), [Anime.js](https://animejs.com/), [GSAP](https://gsap.com/), [Three.js](https://threejs.org/), [React Three Fiber](https://r3f.docs.pmnd.rs/), [shadcn/ui](https://ui.shadcn.com/). Inspect official documentation and licenses before adoption; references are not copied assets or vetted dependencies.

## Integration documentation consulted during initialization

- Adaption docs search: [Quickstart](https://docs.adaptionlabs.ai/inference-stacks/quickstart/), [Responses API](https://docs.adaptionlabs.ai/api/resources/responses/methods/create/), [Chat Completions API](https://docs.adaptionlabs.ai/api/resources/chat/subresources/completions/methods/create), [Key concepts](https://docs.adaptionlabs.ai/inference-stacks/key-concepts/). MCP and provider API documentation checked on 2026-11-29; the runtime model/key remain unverified.
- Neon docs search: [SQLAlchemy guide](https://neon.com/docs/guides/sqlalchemy), [connection pooling](https://neon.com/docs/connect/connection-pooling), [choose a connection method](https://neon.com/docs/connect/choose-connection). Search results returned by connected Neon MCP on 2026-11-29.

## Dependency compatibility evidence (2026-11-29)

- [Next.js installation requirements](https://nextjs.org/docs/app/getting-started/installation) requires Node.js 20.9 or newer; local Node 20.20.2 satisfies this. Next documents TypeScript 5.1+; the repository pins 5.9.3.
- [React Three Fiber installation guide](https://r3f.docs.pmnd.rs/getting-started/installation) pairs Fiber v9 with React 19. The installed Fiber 9.8.2 / React 19.3.1 / Three.js 0.187.0 set resolved without npm peer errors; Drei 10.7.9 also resolves with this set.
- Current dependency metadata was checked from npm for the exact frontend versions before installation. Exact versions are in `package.json` and integrity/resolution data in `package-lock.json`. Python dependencies resolved for local CPython 3.14 and are locked in `backend/uv.lock`; SciPy 1.18.1 installed on this macOS ARM64 development environment. Browser MediaPipe Tasks Vision 1.2.3 resolved in npm but camera functionality is not implemented or validated. Platform-specific wheel availability does not imply every deployment target is compatible.

## Eye-health sources checked for Adaptive Intelligence corpus candidates

Phase 07 landing previews link directly to these organizations' resources; they are source previews, not authored or clinically reviewed IRIS guidance. The WHO source below supports the single global statistic in the landing content.

- [WHO, Blindness and vision impairment](https://www.who.int/news-room/fact-sheets/detail/blindness-and-visual-impairment) (updated 2026-02-10): source for the 2.2 billion global burden statement shown on the landing page.
- [National Eye Institute, Get a dilated eye exam](https://www.nei.nih.gov/eye-health-information/healthy-vision/finding-eye-doctor/get-dilated-eye-exam) (updated 2025-11-26): educational source preview.
- [American Academy of Ophthalmology, Comprehensive Adult Medical Eye Evaluation PPP](https://www.aao.org/education/clinical-statement/comprehensive-adult-medical-eye-evaluation-ppp) (2025): professional practice-pattern source preview.

These authoritative pages were accessed on 2026-11-29 and represented as pending-review candidate records in `data/adaption/iris_knowledge_sources.jsonl`:

- [WHO Vision and eye screening implementation handbook](https://www.who.int/publications/i/item/9789240082458) (2024; ISBN 978-92-4-008245-8): screening implementation context and trade-offs, not IRIS validation.
- [WHO: Refractive errors](https://www.who.int/news-room/questions-and-answers/item/blindness-and-vision-impairment-refractive-errors) (page dated 2026-02-11): broad explanatory material.
- [NEI: Refractive Errors](https://www.nei.nih.gov/eye-health-information/eye-conditions-and-diseases/refractive-errors): categories and professional exam context.
- [NEI: Get a Dilated Eye Exam](https://www.nei.nih.gov/eye-health-information/healthy-vision/finding-eye-doctor/get-dilated-eye-exam): educational description of a professional dilated examination.
- [AAO: Home Vision Tests for Children and Adults](https://www.aao.org/eye-health/tips-prevention/home-eye-test-children-adults) (2025-02-28): home test limitations and comprehensive exam distinction.
- [AAO Comprehensive Adult Medical Eye Evaluation Preferred Practice Pattern](https://www.aao.org/education/preferred-practice-pattern/comprehensive-adult-medical-eye-evaluation-ppp) (2025): professional evaluation scope.

None of these candidate summaries has received qualified clinical review yet; no medical claim is cleared for publication by this listing. Do not copy substantial source text into the dataset. Peer-reviewed papers from the existing reference register remain unselected pending review of full methods, populations, and limitations.

## Evidence policy

For medical claims, prefer current authoritative clinical/public-health sources and peer-reviewed evidence. Record exact claim, citation, publication/review date, relevant population, limitations, reviewer, and content version. Do not write statistics or measurement thresholds from memory. Recheck time-sensitive sources before publication.

## IRIS Insights seed references

The Phase 08 article seed links content to these authoritative resource pages. Links provide traceability only; the seed articles and source records have not completed IRIS clinical approval.

- National Eye Institute, [Refractive Errors](https://www.nei.nih.gov/eye-health-information/eye-conditions-and-diseases/refractive-errors).
- National Eye Institute, [Eyeglasses for Refractive Errors](https://www.nei.nih.gov/eye-health-information/eye-conditions-and-diseases/refractive-errors/eyeglasses-refractive-errors).
- National Eye Institute, [Types of Refractive Errors](https://www.nei.nih.gov/eye-health-information/eye-conditions-and-diseases/refractive-errors/types-refractive-errors).
- National Eye Institute, [Contact Lenses](https://www.nei.nih.gov/eye-health-information/healthy-vision/contact-lenses).
- National Eye Institute, [Dry Eye](https://www.nei.nih.gov/eye-health-information/eye-conditions-and-diseases/dry-eye).
- National Eye Institute, [Glaucoma](https://www.nei.nih.gov/eye-health-information/eye-conditions-and-diseases/glaucoma).
- National Eye Institute, [Get a Dilated Eye Exam](https://www.nei.nih.gov/eye-health-information/healthy-vision/finding-eye-doctor/get-dilated-eye-exam).
- National Eye Institute, [Keep Your Eyes Healthy](https://www.nei.nih.gov/eye-health-information/healthy-vision/how-eyes-work/keep-your-eyes-healthy).
- American Academy of Ophthalmology, [Common Eye and Vision Myths](https://www.aao.org/eye-health/tips-prevention/five-vision-myths).
- American Academy of Ophthalmology, [Home Eye Tests for Children and Adults](https://www.aao.org/eye-health/tips-prevention/home-eye-test-children-adults).
- American Academy of Ophthalmology, [Scariest Eye Remedies on the Internet](https://www.aao.org/eye-health/tips-prevention/scariest-eye-cures-viral-tiktok-influencer).
