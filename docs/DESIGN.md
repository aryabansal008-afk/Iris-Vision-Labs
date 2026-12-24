# IRIS design specification

Source handoff: `IRIS-inspiration/README.md`, `design/visual-direction.md`, `design/tokens.json`, `design/concept-board.html`, `motion/signature-experiences.md`, and `resources/reference-library.md`. The handoff is direction, not production UI or verified medical evidence.

## Identity and composition

Clinical Futurism × Kinetic Editorial Design × Spatial Healthcare UI. Communicate calm, scientific restraint, inclusion, and trust. Use editorial type, generous whitespace, selective glass, and asymmetric compositions. Avoid generic SaaS dashboards, stock hospital templates, and gaming neon. Manrope headings and Inter body are the reference choices; an editorial serif is optional and limited to selected landing headlines.

Palette tokens: Deep Iris `#202B46`, Iris Cobalt `#3559C7`, Powder Blue `#8DB9F0`, Soft Lavender `#E9E8F8`, Pearl White `#F8FAFC`, Sunset Peach `#F5B69E`, Clinical Teal `#087F75`, dark background `#212121`, dark surface `#232E47`. The dark page surface uses `#212121`; Deep Iris remains the iris artwork and identity color. A token is not a contrast certification: test actual foreground/background pairs.

## Landing-page order

Full-bleed cinematic eye hero (overlay navigation, bracket Scan CTA, huge display headline) → sourced global vision context → kinetic IRIS introduction → scroll-led single-device walkthrough → scientific foundation and limitations → accessibility → Insights preview → trust/privacy → one concluding bento near the footer → final CTA → footer. Bento is not a repeated page layout.

## Signature experiences

- **Cinematic eye hero (2026-12-24):** a procedural close-up brown eye drawn with Canvas 2D fills the first viewport. Skin and iris are rendered once into offscreen layers (skin deliberately low resolution for a soft depth-of-field look); each frame composes gaze, pupil breathing, a fixed catch-light and a natural blink (about every 3 to 7 s, occasional double blink, 95 ms close, 45 ms hold, 210 ms open). The iris follows the pointer and makes small idle saccades. The headline is set in Anton, uppercase, across the bottom with a per-word mask rise. Small twinkling marks, a scanning tick ruler and a three-item pilot-scope list (from `access.items`) complete the composition. It replaces the WebGL particle iris and removes Three.js from the landing route.
- **Motion ownership:** GSAP/ScrollTrigger owns cinematic scroll sequences. Anime.js owns small interface interactions, including appropriate staggered headings, SVG strokes, indicators, buttons, counters, and article entrances. Avoid competing transform ownership. Content remains available without JavaScript.
- **Liquid theme transition:** organic ink/noise mask sweeps between light and dark across the viewport. The theme switches while the viewport is fully covered, then the same ink contracts, keeping both directions continuous without a paused handoff. Reduced motion and `/scan` use an immediate change. Never animate during a measurement.
- **Landing pointer response:** the assembled particle iris follows fine-pointer movement with restrained rotation and local particle displacement. Walkthrough wave diagrams continuously flow along their paths. The Adaptive Intelligence orbit responds to cursor position with layered depth. All three use static, low-motion states under reduced-motion preferences.
- **Four-corner tilt:** decorative and navigation cards respond to pointer position across all corners; target maximum tilt 8° from token reference, reset on leave. CSS perspective, subtle glare, stable hit area and focus treatment. Touch and reduced-motion use a static card. Exclude test stimuli, clinical measurement surfaces, forms, and report reading surfaces where distortion impairs use.
- **Spatial clinic:** Scan section only, and only at welcome, calibration, and transition states. Floating instructions/depth may orient the user. Examination stimulus is flat, opaque, stable, and free of particles, tilt, gradients, parallax, or decorative motion.
- **Concluding bento:** one asymmetric tile composition near the landing footer; stack into ordinary cards on narrow screens.

## Accessibility and responsive behavior

Target WCAG 2.2 AA. Verify contrast, keyboard focus/order, semantic landmarks, scalable type, reduced motion, adequate touch targets, non-color-only states, and screen-reader labels. Desktop-first Scan must adapt to smaller displays without implying unsupported calibration. Never hide essential information behind an animation. Provide an explicit motion preference and functional no-WebGL path.

## Reference asset audit

The folder contains three PNG screenshots: `01-soft-futurism.png`, `03-liquid-theme-light.png`, and `04-liquid-theme-dark.png`. The README and concept-board HTML refer to `02-cyber-futurism.png`, but it is absent. The local HTML board is illustrative, not an app or a clinical test. Do not ship these screenshots as product assets or assume external references are licensed for reuse.

## Shared design system implementation

`frontend/app/globals.css` is the shared token and layout layer. It defines color, surface, border, shadow, radius, and font variables, focus treatment, breakpoints, and reduced-motion overrides. `frontend/app/layout.tsx` loads Manrope and Inter with `next/font`; Manrope is the display face and Inter is the body/interface face. There is no additional serif font loaded yet.

Reusable components in `frontend/components/`:

- `SiteNavigation` and `SiteFooter` provide the standard site shell. The Scan clinic keeps its dedicated navigation and spatial shell.
- `Button` (shared button styles), `AccessibleDialog` (native `<dialog>` semantics, Escape close, and focus handling), `ArticleCard`, `SectionHeading`, `MotionText`, and `AnimatedSection` cover common content and motion patterns.
- `TiltCard` is for decorative and navigational cards only. It maps pointer position to `rotateX` and `rotateY`, caps each at 8°, applies a position-aware glare and springs back. Touch and reduced-motion modes stay flat. Focus treatment is visible; keyboard focus alone never tilts a card.
- `ThemeToggle` persists through `next-themes` and uses an Anime.js-driven, full-viewport SVG mask with turbulence displacement for its organic ink edge. The theme is committed when the wipe completes. Reduced-motion preference and `/scan` use an immediate theme change so the calibrated measurement surface cannot be covered or recolored mid-test.
- `LoadingState`, `EmptyState`, `ErrorState`, and `QualityIndicator` provide consistent feedback; `ResponsiveChartContainer` offers horizontal scrolling and keyboard focus for wide plots.

The development-only `/dev/design-system` page is excluded at runtime in production. It exposes palette, typography, themes, the four card corners, state patterns, dialog interaction, a responsive chart container, and a deliberately flat illustrative stimulus boundary. The stimulus illustration is not test data and is never used by Scan. The landing uses an editorial intro, sourced WHO context, guided process, science and accessibility sections, Adaptive Intelligence availability notice, official educational source previews, privacy/trust section, one concluding bento near the footer, final CTA and footer. Landing copy, sources, feature status and CTA destinations are backend content.

## Motion ownership and performance

- The hero eye uses Canvas 2D only (no WebGL). DPR is capped at 1.75, layers are rebuilt only on real size changes, the loop pauses offscreen and in hidden tabs, and reduced motion draws one static open frame. A painted CSS gradient shows before the canvas is ready. `?eye=open|half|closed` freezes a frame for visual checks. Below-the-fold sections reveal through one shared IntersectionObserver (`[data-reveal]`); content is fully present in server HTML.
- GSAP and ScrollTrigger own the landing-page reveal and iris scroll timeline. Their context is reverted on component cleanup. Anime.js owns glyph stagger and the liquid SVG mask. CSS alone owns card tilt. These systems do not share element transforms.
- Three.js remains only for the Scan clinic iris. Reduced-motion mode disables the particle renderer, glyph entrance, scroll smoothing, and CSS animations.
- Native scrolling remains in use. The chart region scrolls within itself where needed. Mobile layout stacks the hero and cards and keeps the concluding bento to the footer area.

Browser test evidence is tracked in `docs/PROGRESS.md`. WebGL frame-rate is hardware and browser dependent; no universal FPS claim is part of this specification.

Phase 06's embedded browser lacked `IntersectionObserver`; the Phase 12 Playwright browser later reported `data-iris-renderer="webgl"` and rendered the capped 11,800-point scene after a missing base `position` attribute was added. Phase 12 also captured assembled, scroll, and reverse-scroll states. This verifies rendering in that browser, not hardware GPU frame rate, thermal behavior, or cross-device fidelity. The static fallback remains for reduced motion, coarse pointers, or WebGL failure.

Phase 11 corrected a landing hero headline wrapping defect. Phase 12 further corrected the particle geometry draw range and refined the iris pupil/radial fibers. Captures at 1440, 768, and 390 CSS-pixel viewport widths are in `docs/evidence/phase-12/`. Scroll and reverse-scroll states are captured; state continuity is not yet asserted with a deterministic visual regression test.

## Dependency direction

Next.js/React front end; GSAP with ScrollTrigger, Anime.js, Three.js and React Three Fiber for the named effects. R3F keeps the particle scene declarative and lifecycle-managed. No additional animation dependency or premium GSAP plugin was added. Core information/actions remain available without motion or WebGL. Headless browser WebGL rendering is verified; physical GPU performance is not.
