# Design

## Theme

Dark, native, and quiet. A near-black canvas tinted a few degrees toward teal,
so the page reads as the same material as the app icon. The reference points are
Vercel and Linear: monochrome restraint, sharp type, generous negative space,
and a single reserved accent. Teal appears only on the primary action, focus
rings, and the live moments in the product visual. There is one theme; dark is
not a toggle, it is the brand.

Color strategy: **Restrained** (tinted neutrals + one accent under 10% of the
surface).

## Color

OKLCH-authored, shipped as hex/rgba tokens in `globals.css`.

| Token | Value | Role |
|---|---|---|
| `--bg` | `#080c0c` | Page base, near-black tinted teal |
| `--bg-2` | `#0b1110` | Lifted bands / alternating sections |
| `--surface` | `#0f1716` | Panels, the product window, code chips |
| `--surface-2` | `#141d1c` | Hover / nested surface |
| `--border` | `rgba(228,244,240,0.09)` | Hairlines, default |
| `--border-strong` | `rgba(228,244,240,0.16)` | Hover / focus-adjacent edges |
| `--ink` | `#eef4f2` | Primary text (~16:1 on `--bg`) |
| `--ink-muted` | `#9eb2ad` | Secondary text (~8.4:1) |
| `--ink-faint` | `#7c918d` | Labels, captions, mono (~4.7:1) |
| `--accent` | `#54cdbd` | Primary action, focus, live state |
| `--accent-hover` | `#6ad8c9` | Accent hover |
| `--accent-ink` | `#06100e` | Text on accent fills (~9.7:1) |
| `--icon-a/b/c` | `#436b6b / #234c50 / #153438` | App-icon gradient, used for the mark only |

Contrast: every text token clears WCAG AA against the surface it sits on (body
≥ 4.5:1, large ≥ 3:1). Muted grays are tinted with the background's own teal
hue, never a flat neutral gray laid over a tinted ground.

## Typography

- **Display + body:** Geist (`next/font`, weights 400/500/600). One family,
  weight contrast carries hierarchy. Geist is geometric-humanist, exact, and
  native-feeling, not on the reflex-reject list.
- **Mono:** Geist Mono, for version strings, keyboard hints, and the few small
  technical labels (`WKWebView`, `MV3`).
- No third family. No all-caps body. Uppercase only on short mono labels.

Scale (fluid, ratio ≥ 1.25):

| Step | Size | Tracking | Leading |
|---|---|---|---|
| Hero h1 | `clamp(2.5rem, 5.5vw, 4.5rem)` | `-0.03em` | 1.03 |
| h2 | `clamp(1.75rem, 3.4vw, 2.7rem)` | `-0.025em` | 1.1 |
| h3 | `1.25rem` | `-0.015em` | 1.25 |
| body-lg | `1.125rem` | `0` | 1.6 |
| body | `1rem` | `0` | 1.65 |
| label | `0.78rem` mono | `0.14em` up | 1.4 |

Letter-spacing floor is `-0.03em` (never tighter). `text-wrap: balance` on
headings, `pretty` on prose. Body measure capped at ~68ch.

## Layout

- Centered max-width `~1100px` content column, `clamp()` gutters.
- Asymmetric hero: copy + actions on the left, the product window visual on the
  right, collapsing to stacked on mobile.
- Feature presentation is **not** a uniform card grid: a 3-up of the headline
  capabilities (Spaces / ATC / Native WebKit) with distinct internal treatments,
  then the remaining features as a compact two-column definition list.
- Radii: 12–16px on panels, 10px on buttons (pill on tags), 14px on the window
  mock. Nothing over 16px on a card.
- Single defined elevation per surface: a hairline border OR a soft shadow,
  never a 1px border paired with a wide glow.

## Components

- **Button (primary):** accent fill, `--accent-ink` label, 10px radius, subtle
  lift on hover. Reserved for "Download for macOS".
- **Button (secondary):** transparent, hairline border, ink label.
- **Header:** sticky, translucent over a backdrop blur, logo mark + wordmark,
  minimal links, primary download button at the right.
- **Product window:** schematic SwiftUI-browser visual built in markup, with a
  themed Spaces sidebar that carries per-space teal tints. Honest stylization,
  clearly a brand visual, not a fake screenshot.
- **Feature block:** heading + plain prose + one mono micro-label; no icon-chip
  scaffolding above headings.
- **Footer:** wordmark, product link, GitHub, version, macOS requirement.

## Motion

- Easing: ease-out-expo (`cubic-bezier(0.16, 1, 0.3, 1)`), 320–620ms. No bounce.
- One orchestrated hero load (mark + headline + product window settle in
  sequence), then restrained scroll reveals per section (not a uniform fade on
  every block). The product window has a slow ambient drift on its glow only.
- `prefers-reduced-motion: reduce` collapses all entrances/parallax to instant
  and removes ambient drift. Content is visible by default; reveals enhance, they
  never gate visibility.

## Iconography & Assets

- Logo mark and app icon from `~/Projects/browser/AppIcon/ZroLogo.svg` and
  `ZroAppIcon.svg`, inlined as components so the mark inherits ink color.
- Favicon / app icon and the OG image are generated from the teal app icon.
