# IRIS Scan and examination specification

## Intended use and current status

IRIS is a preliminary, non-diagnostic vision-screening software pilot. The backend currently implements a laptop-only visual-acuity stimulus-threshold experiment. It is not an ETDRS/Snellen chart, comprehensive eye examination, refractive-error test, or validated screening instrument. The software has not undergone clinical validation, usability validation with target populations, or qualified clinical review. A software test pass means only that deterministic code and workflow rules behaved as expected.

The pilot's logMAR-labelled value describes the optotype-size level reached by the implemented task under user-reported calibration and self-reported responses. It must not be represented as a clinically measured visual acuity or used to choose/change glasses or contact lenses. No spectacle SPH/CYL/AXIS, diagnosis, confidence percentage, sensitivity/specificity, error bound, or uncertainty interval is produced. No numeric result is emitted when protocol, calibration, session-integrity, or evidence requirements fail.

## Research review and applicability decision

The supplied refraction studies evaluate a phone-based procedure that moves the display-bearing smartphone relative to the patient and estimates distance from camera-derived facial features. Neither study establishes that a stationary laptop with browser camera landmarks has equivalent geometry, resolution, distance observability, or performance.

- The 2024 JoVE report describes smartphone subjective refraction using a moving phone, Tumbling E and grating stimuli, camera-derived face geometry, and myopic participants. It reports a small evaluation cohort (34 participants; separate eye counts by metric), and discloses a related patent held by an author. Its protocol is not copied into IRIS; no smartphone-to-laptop refraction transform is inferred. [Paper and protocol](https://pmc.ncbi.nlm.nih.gov/articles/PMC12093271/).
- The 2022 preliminary study measured refractive error with a smartphone app in myopic participants, compared results with clinical methods, and reports population and repeatability limitations. Its method depends on a moving phone/far-point task; it does not establish laptop visual-acuity validity. Patent/permission assessment remains required before adapting technique. [Paper](https://pmc.ncbi.nlm.nih.gov/articles/PMC8899852/).
- ETDRS references describe a defined standardized chart/testing/scoring system and conventional test distance. IRIS borrows only the geometric convention that a logMAR 0 optotype is sized around 5 arc-minutes at a specified distance; a two-choice custom Tumbling E task is not ETDRS-equivalent. [National Research Council visual-function protocol](https://www.ncbi.nlm.nih.gov/books/NBK207559/).
- A 2-down/1-up staircase has an idealized target response probability near 70.7% under its psychophysical assumptions. IRIS uses this as a deterministic pilot progression rule, not as evidence that its task yields a clinically valid threshold. [Levitt, 1971](https://moodle2.units.it/pluginfile.php/553227/mod_resource/content/0/Levitt_1971_SCALA.pdf).

The studies do not establish transferability to laptops. Refractive estimation, astigmatism, colour, contrast sensitivity, and hypermetropia therefore remain disabled. Smartphone support is disabled until independently validated capability profiles and calibration are specified.

## Supported pilot modules

Protocol `iris_va_laptop_pilot`, version `1`, supports only:

- Near visual-acuity stimulus-threshold pilot at a user-measured nominal 400 mm.
- Distance visual-acuity stimulus-threshold pilot at a user-measured nominal 4000 mm.
- One eye at a time, right followed by left, with explicit other-eye occlusion instructions.
- A custom vector 5×5 Tumbling E, two alternatives per trial, randomly oriented and seeded from examination ID, eye, item number, and protocol version.
- A 2-down/1-up staircase in 0.1 logMAR stimulus-size steps, starting at 1.0. The reported pilot threshold is the mean of the latest six reversal levels. The task stops as below the display's renderable range when its calibrated native-pixel floor is reached, and becomes inconclusive if 40 trials end before six reversals.

These are software protocol choices, not clinical thresholds. Self-reported orientation responses and client-rendered stimuli are not independently verified; the target answer is present in the response payload returned to the browser, so the API is not tamper-resistant. Every report labels the result `not_validated` and separates engineering quality from clinical accuracy.

## Calibration and device gates

Browser capability checks require a landscape laptop viewport, measurable `screen`/viewport geometry, device-pixel ratio, visual viewport scale, cryptographic hashing, camera permission, and local MediaPipe processing. The browser must not infer physical DPI from CSS pixels alone.

Display calibration asks the user to measure the visible panel width with a physical ruler and report it in millimetres. The backend derives CSS-pixel-to-mm scaling from that report and `screen.width`; it is user-reported and not independently verified. Viewing distance is separately measured by the user from screen plane to eye and compared with the protocol's 400 mm or 4000 mm nominal distance.

The renderer computes optotype height from viewing distance, logMAR stimulus scale, and the 5 arc-minute convention; it maps that dimension through user-reported panel width and browser screen CSS width. It rejects configurations where the largest stimulus cannot fit in the viewport. It derives the smallest level that can render at least 10 device pixels high and uses this only as an engineering rasterization floor. Device pixel ratio and a browser-configuration fingerprint detect some changes; zoom, OS display scaling, browser chrome, panel scaling, and reported physical size may still be misrepresented. Recalibration is required when the fingerprint changes.

Camera processing uses MediaPipe Face Landmarker locally to summarize face-present fraction and relative face-centre drift over time. It never uses facial landmarks to estimate physical distance. The model frames, landmarks, and mesh are not sent to the API or persisted. A derived summary is sent by the browser. Browser camera exposure is a rough 8-bit image heuristic, not lux measurement; no sensor verifies ambient illuminance or display luminance. Lighting/glare/brightness/fullscreen conditions are user attestations, not measured facts. The current engineering thresholds (90% face-present samples, 5% normalized drift, 10 samples, and mean luma within an 8-bit interval) are not clinically validated.

Camera denial, unstable relative position, missing face observations, unsuitable geometry/resolution, active zoom, invalid environment attestations, changed device configuration, interrupted/expired sessions, missing responses, inconsistent easy-item responses, and insufficient reversals block result generation or require recalibration. These rules indicate engineering workflow quality only.

## State machine

Allowed progression is explicit in `state_machine.py`:

`CREATED → CONSENTED → CALIBRATING → READY → TESTING_RIGHT_EYE → TESTING_LEFT_EYE → VALIDATING → COMPLETED`

Failure paths transition to `RECALIBRATION_REQUIRED`, `INCONCLUSIVE`, or `CANCELLED` only at defined gates. The API will not skip consent/calibration, accept duplicate or out-of-order response IDs, start with an invalid device fingerprint, quality-check until both eyes finish, or complete without a passing quality assessment. Session expiration and cancellation record incomplete quality status, not a partial numeric result. Recalibration does not silently resume an old test run.

## API and persistence contract

The examination lifecycle and payloads are documented in [`API.md`](API.md). Versioned protocol definition and evidence references are persisted in `exam_protocols`; examination state, user-reported calibration, adaptive state, individual responses, engineering quality assessments, supported derived outcomes, and reports persist in the corresponding Neon tables. Foreign-resource lookups return not-found. Guest ownership remains isolated. Camera frame data and biometric meshes are never stored.

Current result generation is deterministic backend code only; Adaption and other LLMs cannot calculate or modify measurements. Any later Adaption explanation must be post-validation, source/field constrained, non-authoritative, and safely optional.

## Required report fields and limitations

Reports include protocol/method version, laterality, the supported logMAR-labelled pilot threshold or an explicit censored/no-result condition, user-reported calibration basis, engineering quality, and limitations. Reports must state they are experimental and not a diagnosis, comprehensive eye examination, or prescription; they must warn against changing optical correction from the result. Never add a metric merely to fill a report. Clinical referral and urgent-care wording requires qualified review and jurisdiction-specific approval before publication.

## Software verification versus clinical validation

Deterministic unit tests cover geometric/unit conversions, renderable-size floors, stable randomization, staircase transitions, reversal thresholds, and state-machine guards. Neon integration tests cover guest ownership, consent, calibration gating, right/left sequencing, duplicate response rejection, quality review, and report generation. Passing these tests demonstrates software behavior only. They do not assess human response validity, clinical agreement, repeatability, accessibility with users, or screening performance.

Before any public or clinical use, require a qualified clinical reviewer, protocol and stimulus review, laptop device matrix, calibration error characterization, response/occlusion usability validation, inclusion/exclusion and referral criteria, independent prospective comparison to an appropriate reference standard, privacy/consent/retention review, and regulatory/product classification advice. Refractive estimates additionally require patent/permission review and separate clinical evidence. Until these gates pass, this remains an unvalidated engineering pilot.

## Phase 05 browser Scan implementation

`/scan` provides welcome/module choice, consent, readiness, physical screen and tape-distance instructions, local camera positioning, separate-eye preparation, protocol-driven stimuli, pause/recalibration, and backend report display. Guide strings and calibration explanations originate from FastAPI. The active panel width and viewing distance are self-measured with a physical ruler and tape measure. The old on-screen 100 mm slider was removed because it did not enter the calculation and its 420 CSS-pixel maximum could be shorter than 100 mm on supported laptop scaling. No card image is requested.

The camera helper compares face center/width to its local baseline. When the user appears closer or farther than that baseline, the copy instructs return to the tape-measured mark; the system cannot quantify physical distance. Exit, back navigation, component unmount, initialization failure and interrupted streams release video tracks and the landmarker task, with cancellation during model startup handled explicitly. The pilot currently blocks mobile screening and requires laptop landscape, consistent with its documented device validation boundary. A user may use explicitly activated browser speech recognition for the 4 m module; the service provider's audio handling is outside IRIS control and is disclosed before activation. If unsupported, the distance path cannot be completed with the available single-device response method. Near responses accept keyboard/button input.

During the stimulus stage the page hides the clinic orbit and uses flat background and optotype surfaces. The requested dimensions and orientation come from the backend; no theme, transition or decoration is applied over the stimulus. Only actual backend reports are shown. Failed final quality gates require recalibration; inadequate evidence produces no result. Adaption can only explain state and returns deterministic copy unless both disabled-by-default runtime/cost flags are explicitly enabled.

The UI and browser permission tests are software checks. They do not validate the physical screen calibration, webcam distance accuracy, audio-provider privacy, optotype equivalence, or clinical performance. Existing live Neon examination integration tests exercise the backend's right/left lifecycle and report gates, but this phase has not completed a full human webcam run.

## Calibration rejection and retry behavior

The backend is authoritative for calibration state. A `RECALIBRATION_REQUIRED` response is routed by its reason codes: camera position, face visibility, camera exposure, environment, and insufficient samples return to Position; screen geometry, browser zoom, and viewing-distance issues return to Screen & Distance. A camera-related failure closes the old monitor and the next check starts a new local stream and baseline. The physical panel-width entry and distance confirmation are retained when still valid. An unsupported configuration transitions to the backend's inconclusive no-result report, never back into an endless setup loop.

The calibration response's backend fingerprint is reused to start the exam. It is not recomputed from a later render. Start errors trigger an owned-session read and the UI follows the returned backend status, including the case where a start succeeded but its response was delayed. Calibration submissions are guarded against duplicate clicks. The API persists `camera_sample_count`, and FastAPI independently rejects fewer than 10 processed samples; it does not trust the frontend's disabled button.

The reference slider was constrained at 420 CSS pixels. With a 300 mm active panel represented by 1470 CSS pixels, a 100 mm on-screen line would need approximately 490 CSS pixels. That control did not contribute to the backend conversion, which uses the user-measured active panel width divided by `screen.width` in CSS pixels. The revised workflow uses a real physical ruler for panel width and removes the duplicate on-screen scale check. CSS dimensions remain CSS pixels; `devicePixelRatio` is used separately for native rasterization constraints.

## Local camera runtime and reliability

The Scan camera check uses the pinned `@mediapipe/tasks-vision` 1.2.3 runtime and the official Face Landmarker float16 model, served from same-origin `/mediapipe/wasm/` and `/mediapipe/models/` assets. Runtime startup now reports browser check, permission, runtime, model, preview, and detection stages independently. Errors are mapped to permission, missing camera, camera-in-use, secure-context, model, runtime, or generic retry guidance instead of exposing browser `Failed to fetch` text. A detected stream interruption stops its tracks and releases the task.

The app tries the GPU delegate and retries initialization with CPU if GPU task creation fails. It requests at most two faces so it can refuse a multi-face frame; exactly one visible face is required for position samples. Samples are counted only from new video frames. These are local heuristics, not calibrated physical distance or clinical evidence. Ten samples, camera quality, screen measurements and the backend's other calibration gates remain mandatory. No bypass or synthetic face/result path exists.

`npm run prepare:mediapipe` copies the exact installed WASM package files and verifies the pinned model checksum. `npm run build` runs that preparation before Next.js. The service worker uses the versioned static cache and same-origin network-first strategy for MediaPipe files, caching only successful public binary responses for offline reuse. It never caches camera frames. Asset provenance and license references are in `frontend/public/mediapipe/ATTRIBUTION.md`.

Automated browser checks use only denied-permission and generated blank-stream fixtures. A blank fixture can verify initialization and the no-face path but cannot validate facial detection, camera accuracy, or a physical device. Until a real webcam session is completed on supported hardware, actual landmark detection and position validation remain unverified.

## Phase 09 report persistence and access

- Completed results and backend-classified inconclusive sessions may have persisted reports. A no-result report stores explicit null eye values, never placeholder measurements.
- Report detail and HTML downloads enforce parent examination ownership for either a guest session or the registered user. Downloads identify preliminary screening and state that the document is not a spectacle prescription.
- The shared demo account is blocked from creating examinations. Its Monitor archive contains only synthetic inconclusive examples with no numeric eye results.
- Adaption may give optional plain-language explanations of report status or general visual-acuity concepts. It receives no measurement values and cannot calculate, modify, or reinterpret a result as diagnosis.
