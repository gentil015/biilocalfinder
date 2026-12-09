# BII LocalFinder Premium Design System (Web)

This document captures the **implemented foundation tokens** for the Forest Green + Warm Ivory premium redesign. Components should consume these tokens (Tailwind/CSS vars) rather than raw hex values.

## Brand direction
- Premium, calm, trustworthy local-services marketplace.
- Forest green + warm ivory base; brass/gold used sparingly (<5%, e.g. verified/rating accents).
- No generic SaaS purple/blue gradients. One subtle premium gradient only: **Forest Deep → Forest Rich** (`.bg-hero-premium`, primary CTA sheen).

## Color tokens (CSS vars, RGB triplets)
Defined in `apps/web/app/globals.css` and mapped in `apps/web/tailwind.config.ts`.

### Light
- `--canvas` `#FAF6EC` (warm ivory page)
- `--surface` `#FFFFFF` (cards/surfaces)
- `--ink-950` `#12231B` (headings/ink)
- `--ink-600` `#3C4A42` (body)
- `--ink-400` `#6F7B74` (muted)
- `--ink-200` `#E6DFCC` (hairline border)
- `--brand-700` `#0F3D2E` Forest Deep (primary action)
- `--brand-600` `#14513C` Forest Rich (gradient/hover depth)
- `--brand-500` `#1F8A5B` Emerald Accent (links/focus/ring)
- `--brand-50`  `#E3EDE6` Sage Mist (soft tint)
- `--home-sand` `#F2EBDA` Ivory Deep
- `--rating-500` `#B8893B` Brass Gold (rare accent: verified/stars/pro)

Status (soft bg + strong text/icon): success `#1F8A5B/soft`, warning `#C77D0A/soft`, danger `#B3261E/soft`, info `#2563A8/soft`.

### Dark
- `--canvas` `#0B1612` deep forest-black base
- `--surface` `#12231B` raised surface
- `--ink-100` `#183027` elevated
- `--ink-950` `#F4EFE2` ivory headings/text
- `--ink-500` muted ivory (AA on dark surfaces)
- `--brand-700` brightened emerald action (pairs with dark ink for buttons)
- `--rating-500` warm brass, lifted for dark contrast

Dark uses the same token names (ramp flipped) so components stay theme-agnostic.

## Typography
- Sans/UI: **Inter** (variable, self-hosted) — `font-sans`.
- Display/headings: **Fraunces** (variable serif, self-hosted, Latin) — `font-display`. Used for hero/section/provider display moments; Inter remains default body.
- Numeric alignment: `tabular-nums` / `.tabular` for prices, ratings, counts.
- Fonts loaded via `next/font/local` with `display: swap` in `apps/web/app/layout.tsx`.

## Radius, elevation, motion
- Radius: cards `20px` (`rounded-[20px]` / `surface-card`), controls `12-14px`, pills/chips full.
- Shadows: green-tinted, soft/layered (`shadow-card`, `shadow-xs/sm/md/lg/xl`); no harsh black.
- Motion: CSS transitions only (`duration-200`/`300`, `ease-out`). Motion tokens: `--ease-out`, `--dur-fast/med/slow`. `prefers-reduced-motion` collapses animations/transitions (see globals).

## Core component primitives (existing, tokenized)
- Buttons: `.btn`, `.btn-primary` (forest solid + subtle sheen), `.btn-secondary`, `.btn-ghost`, `.btn-soft`, `.btn-danger` (+ size variants).
- Surfaces: `.surface-card`, `.surface-card-interactive`, `.glass-panel`.
- Inputs: `.input`, `.input-lg`, `.select`.
- Badges/chips: `.badge-*`, `.chip` / `.chip-selected`.
- Layout: `.page-shell`, `.section-shell`, `.page-header`.

## Imagery rules
- Use `next/image` for real images with `sizes`, AVIF/WebP, `priority` only for above-fold hero.
- Consistent aspect ratios; `object-cover`; branded gradient/initials fallback when image missing.
- Decorative images use empty alt (`alt=""`).

## Accessibility & localization
- WCAG AA contrast target for text/UI; visible `:focus-visible` ring (`--ring` emerald).
- 44px min tap targets for key controls.
- All user-facing strings go through `apps/web/lib/locales.ts` (EN/RW/FR) via `t/translateMessage`; no hardcoded localized copy.
- Layout must tolerate longer Kinyarwanda strings; support RWF/KES via existing format utilities.

## Usage
```tsx
<div className="surface-card p-5">...</div>
<button className="btn-primary">Book now</button>
<h1 className="font-display text-ink-950">...</h1>
<span className="tabular text-ink-950">RWF 15,000</span>
```
