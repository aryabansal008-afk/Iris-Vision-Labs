# IRIS design specification

This is the single source of truth for IRIS visual design. It supersedes the earlier "Clinical Futurism / Kinetic Editorial" direction (cinematic canvas eye, particle iris, four-corner tilt, wave diagrams, orb, GSAP scroll timelines), which was removed in the 2026-12-25 overhaul. Historical notes are in `docs/PROGRESS.md`.

## Direction

A premium healthcare-technology publication combined with a calm medical product: editorial, minimal, scientific but approachable. One visual language across the public site, the app and the assessment. Benchmarks: the DocAid reference sheet (editorial photography, restrained sans display type, quiet cards) and the IRIS Insights and Ecosystem sections that predated the overhaul.

Rules: no random colours or section-specific palettes; no decorative gradients, glows or floating illustrations; no tilt, parallax or constant motion; one primary action per view; borders before shadows; accent colour only where it means something.

## Tokens (`frontend/app/system.css`)

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--navy` / `--primary` | `#18223B` | `#EDF1F7` (inverted) | Brand, primary buttons, headings |
| `--background` | `#F7F9FC` | `#0E1422` | Page canvas |
| `--ice` / `--surface-muted` | `#ECF1F8` | `#1A2339` | Secondary sections, muted surfaces |
| `--surface` | `#FFFFFF` | `#151D30` | Cards, inputs |
| `--border` / `--border-strong` | `#DFE5EE` / `#C7D1DF` | 10% / 20% white | Hairlines, card edges, controls |
| `--muted-foreground` | `#586480` | `#A4AFC3` | Secondary text |
| `--subtle-foreground` | `#5F6A83` | `#8F9AB0` | Meta text (≥ 4.5:1 on every surface) |
| `--teal` / `--accent` | `#0B7A70` | `#4FBFB1` | Medical indicators, markers, active nav underline |
| `--ok` / `--warn` / `--bad` (+ `-bg`) | | | Results, reliability and validation states only |

Legacy names (`--iris-cobalt`, `--iris-lavender`, `--iris-teal`, …) are aliases onto these tokens so older markup cannot introduce another colour. Contrast pairs were computed, not assumed: subtle text 4.77:1 on ice and 5.14:1 on the page; teal ink 6.1:1 on ice.

Spacing is a 4 px scale (`--space-1` … `--space-10`), page gutter `--gutter`, content width `--content` (1240 px), section rhythm `--section-y`. Radii: 8 (controls), 12 (inputs, alerts), 16 (cards), 22 (media and large panels); buttons, badges and chips are pills.

## Typography

Manrope (display, weight 500, negative tracking) and Inter (interface and body), loaded with `next/font`. Scale: `.display-xl` hero only; `.display` section titles; `.t-display` app page titles; `.t-title` / `.t-subtitle` cards; `.lead`, `.t-body`, `.t-small`, `.t-meta` copy; `.eyebrow` / `.t-label` small uppercase labels with 0.16em tracking, optionally with an index and rule (`01 —— LABEL`). Headings use `text-wrap: balance`; the hero headline is split into two deliberate lines at the most balanced word boundary.

## Components

- **Shell:** `SiteHeader` (`components/site/site-header.tsx`) is the one header: `mode="site"` for public pages, `mode="app"` for dashboard, history, results and settings. `SiteFooter` is the one footer. `SectionHeader` is the one section heading. The assessment keeps a focused bar (brand, progress, exit) on the same tokens, because it is a full-screen task.
- **Actions:** `.btn` with `-primary`, `-secondary`, `-ghost`, `-danger`, `-on-dark`, sizes `-sm`/`-lg`; `.link-arrow` for inline links; `.chip` for filters; `.iris-icon-button`.
- **Surfaces:** `.card` (border, no shadow), `.card-muted`, `.card-link` (hover: stronger border, 2 px lift, soft shadow), `.media` with fixed aspect ratios (`3x2`, `4x5`, `16x10`), `.stat-row`, `.rule-list`.
- **Status:** `.badge` (neutral, `-ok`, `-warn`, `-bad`, `-info`, `-accent`, `-solid`), `.alert` variants, `.quality-indicator`, reliability meter.
- **Forms and states:** `.field`, `.check`, `.search`, `.empty`, `.skeleton`, `.spinner`, `LoadingState`/`EmptyState`/`ErrorState`, `AccessibleDialog`.
- **Charts:** at most two series, navy (`.chart-line-a`) and teal (`.chart-line-b`), neutral grid.

## Pages

- **Landing:** editorial hero (copy left at a controlled measure; right, the lens photograph with a calibration scale and one glass note; status line below) → 01 need (statistic card with source) → 02 principles → walkthrough (photograph + four steps, ice) → 03 method (specification list of the real protocol) → source previews (ice) → Adaptive Intelligence → access → trust → ecosystem (six equal cards; the live product is the only navy card) → final invitation (navy panel) → footer. Copy, sources, statuses and links are backend content; the 2026-12-25 migration `d1a2b3c4e5f6` corrected stale copy (`/scan` → `/assess`, "Demo login" → "Sign in", Monitor status).
- **Insights / article:** masthead with search, featured guide with photograph, chip filters, typographic reading cards; article reading column with reading tools, sticky assistant card and evidence trail.
- **Monitor / report:** masthead, synthetic-archive notice, stat row, history cards, trend and preferences cards; report on the app header, eye cards and context stat row.
- **Auth:** focused form beside one editorial photograph with a navy scrim.
- **App:** shared header in app mode, page header with hairline, stat row, result summary with reliability and context list, module results, recommendations by urgency.
- **Assessment:** unchanged structure; stimuli use `.stimulus`, which is always white, opaque and unthemed (also in dark mode).

## Motion

Only: section reveal on scroll (one `IntersectionObserver`, `[data-reveal]`, opacity and 14 px rise), card hover feedback, button arrow nudge, dialog fade, theme ink wash (Anime.js, skipped under reduced motion), and two landing moments:

- **Statistic count-up** (`CountUp`, GSAP + ScrollTrigger): the headline statistic (2.2B+) counts from zero over 2.2 s (`power3.out`) the first time it enters the viewport, with tabular figures so it does not jitter. The server renders the final value and a visually hidden copy of it for screen readers; reduced motion shows the final value only.
- **Hero brush-erase** (`EraseReveal`, Canvas 2D): a navy duotone copy of the hero photograph covers the colour original; a mouse wipes it away with a soft brush and the trail heals in about two seconds. The loop runs only while something is erased. Touch, coarse pointers and reduced motion get the plain photograph; the `<img>` keeps the alt text. Content is present in server HTML; reduced motion removes all transitions. Nothing animates during a measurement.

## Imagery

Three art-directed photographs in `public/images/` (lens projecting an iris, trial frame, optics sketch), natural light, no filters. Each image is used with a fixed aspect ratio and deliberate `object-position`. Photos of real people are not used.

## Accessibility and responsiveness

WCAG 2.2 AA target. Skip link on every page, visible focus ring in both themes, 44 px touch targets for primary controls, non-colour status labels, axe checks in the landing, smoke, Monitor, report and design-system specs. Breakpoints at 1100, 960, 900, 760, 640 and 560 px; every route is checked for horizontal overflow at 1440, 1024 and 390 px.

## Dependencies

Next.js, React, Tailwind (import only), lucide-react, next-themes, Anime.js (theme wash), GSAP with ScrollTrigger (statistic count-up only), MediaPipe (camera checks). Removed in the overhaul: class-variance-authority, clsx, tailwind-merge, @radix-ui/react-slot.

The development-only `/dev/design-system` route documents tokens, type, actions, forms, states and the measurement boundary.
