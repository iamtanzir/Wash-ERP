---
name: ERP SYSTEM — Industrial All-in-One ERP
description: High-contrast, flat, data-dense factory ERP — dark sidebar chrome, light work surfaces, tabular operational data.
colors:
  ink: "#0f172a"
  canvas: "#e9eef5"
  surface-border: "#cbd5e1"
  surface-border-soft: "#d8e1ec"
  primary-action: "#2563eb"
  neon-blue: "#3b82f6"
  focus-sky: "#4da2ff"
  night-canvas: "#000000"
  night-card: "#09090b"
  night-raised: "#121216"
typography:
  body:
    fontFamily: "Plus Jakarta Sans, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    letterSpacing: "0.012em"
  serif-accent:
    fontFamily: "'Playfair Display', Georgia, serif"
  mono-data:
    fontFamily: "'JetBrains Mono', monospace"
rounded:
  lg: "8px"
  xl: "12px"
  full: "9999px"
---

# Design System: ERP SYSTEM — Industrial All-in-One ERP

## Overview

**Creative North Star: "The Factory Control Room" (inferred)**

This is an Operate-mode product: people complete production tasks on dense,
scannable surfaces, so precision and restraint carry the design — familiar
patterns earn their place, and ambition shows as clarity under pressure.
The incumbent system pairs a dark slate sidebar and Super AMOLED pure-black
night mode with bright, high-contrast light work surfaces, so the plant floor
stays readable in both office light and a darkened control room. The light
mode is deliberately *not* washed-out gray: faint slate text and borders are
upgraded in `src/index.css` to crisp dark ink (`#475569`–`#0f172a`) and
stronger hairlines (`#cbd5e1` / `#d8e1ec`).

The name above is **inferred** from the incumbent implementation (dark
sidebar chrome, live floor TV, data-dense tables) because no qualitative
design interview has been recorded yet; rename it with the user before any
redesign. Confirmed guardrails from the repo: clean, high-contrast,
flat/subtly shaded technical tables with `lucide-react` icons, avoiding
heavy decorative gradients (`docs/ERP_MODULE_REGISTRY.md` §1; project
`AGENTS.md`). The neon-glass button is an incumbent exception, not the norm.

**Key Characteristics:**
- Dark slate-900 sidebar/app chrome; white light-mode work cards on a pale blue-gray canvas.
- Dense operational data: small labels, tabular mono numerals for clocks/figures, thin scrollbars.
- Blue (`#2563eb`) is the single active-action and focus color in light mode; translucent jewel tints carry module color in night mode.
- Flat tonal layering first; shadows are structural (header, sidebar, dropdowns), never decorative halos.
- Light mode and pure-black AMOLED night mode are both first-class (`html.dark-mode` remapping in `src/index.css`).

## Colors

Slate neutrals carry structure; one blue carries action. Color is never the
only signal — status also uses labels, icons, and position.

### Primary
- **Primary Action Blue** (#2563eb): active navigation, primary emphasis, and the `:focus-visible` outline. The `.btn-neon-glass` family uses a blue neon token (59, 130, 246 → `#3b82f6`) with cyan/emerald/rose/amber variants.

### Neutral
- **Ink** (#0f172a): body text on light surfaces, dark sidebar surfaces, and the `theme-color` in `index.html`.
- **Canvas** (#e9eef5): light-mode page background behind white cards.
- **Surface Border** (#cbd5e1) and **Surface Border Soft** (#d8e1ec): light-mode hairlines for cards/headers and inner dividers (overrides of Tailwind slate borders in `src/index.css`).
- **Night Canvas** (#000000), **Night Card** (#09090b), **Night Raised** (#121216): Super AMOLED pure-black surfaces; colored surfaces become translucent tints (e.g. blue at 16% fill) with luminous text.

### Named Rules
**The High-Contrast Ink Rule.** In light mode, secondary text is darkened from the slate scale (`#475569`–`#0f172a`) and placeholders sit at `#475569` — faint gray on white is treated as a defect, per the remapping block at the top of `src/index.css`.

**The One Action Color Rule.** Blue means “active / focus / primary” everywhere; rose is reserved for destructive/logout, amber for Super Admin attention, emerald for live/success states.

## Typography

**Body / Sans:** Plus Jakarta Sans (400–800, loaded in `index.html`) with system fallbacks — geometric, legible at small dense sizes. **Serif accent:** Playfair Display (italic 600) exists as the `--font-serif` token for rare editorial moments, not general UI. **Mono data:** JetBrains Mono (`--font-mono`) for clocks, figures, and measurements, paired with `tabular-nums` so columns do not jitter.

### Hierarchy
- **Body / UI:** Plus Jakarta Sans; dense operational labels run small (`text-xs`/`text-sm` in `Layout.tsx` navigation and search) with `letter-spacing: 0.012em` and headings using balanced wrapping (`text-wrap: balance` in `src/index.css`).
- **Title:** semibold/bold slate-900 headings, sentence case for content, uppercase micro-labels for section eyebrows in the sidebar (`text-[10px] font-bold uppercase`).
- **Data / Label-Mono:** JetBrains Mono with `tabular-nums` for the live clock, record counts, and figures (e.g. header clock in `Layout.tsx`).

## Layout

App shell (Operate): a fixed left sidebar — dark, collapsible (`w-64` ↔ `w-0`), drawer-style below `md`, static column at `md` and up — beside a fluid full-width content canvas (`.erp-fluid-canvas` forces 100% width) with a white sticky-feeling header (`min-h-14`, `shadow-sm`) and a slim footer status bar. Content pads at `p-4 md:p-8`-style rhythms via Tailwind spacing; page bodies are data-dense grids of white cards (`rounded-xl`) and tables. Safe-area handling exists exactly where the incumbent put it: the sidebar footer pads with `max(0.875rem, env(safe-area-inset-bottom) + 0.5rem)`. Breakpoints are Tailwind's (`sm`/`md`/`lg`/`xl` utilities); the factory TV surface (`/wash-floor-live`) intentionally breaks the shell for full-screen viewing.

## Elevation & Depth

Flat first, tonal layering second: light-mode separation comes from borders (`#cbd5e1`) on white cards over the `#e9eef5` canvas; shadows are structural only — `shadow-sm` header, `shadow-lg` dropdown/FAB, `shadow-2xl` sidebar, `shadow-inner` search field. In night mode, elevation is tonal steps on pure black (`#000000` → `#09090b` cards → `#121216` raised) with hairline `#222229` borders instead of shadows. The neon-glass button is the one lifted, glowing exception (layered `box-shadow` glow + inset highlight, 180ms spring transition), and it respects `prefers-reduced-motion`.

**Shadow Vocabulary:**
- **Structural header** (`shadow-sm`): separates the white app header from content.
- **Overlay lift** (`shadow-lg`): search dropdown and floating ERP Support button.
- **Shell depth** (`shadow-2xl`): the dark sidebar against the canvas.

## Shapes

Gently curved, consistent radii from the Tailwind scale: `rounded-lg` (8px) for inputs, selects, and small controls; `rounded-xl` (12px) for nav items, cards, and dropdown panels; `rounded-full` for the floating support button and pill badges. Borders are full 1px hairlines, never one-sided accent bars. The sidebar nav shape language (icon + label in a 12px-radius row, blue-600 fill when active) is the recurring signature.

## Components

**Sidebar Navigation — dark chrome, one active state.** Slate-900 (`#0f172a`) column, `lucide-react` icons at a consistent stroke, inactive rows transparent over slate-800 hover (`bg-slate-800/90`), active row solid blue-600 (`#2563eb`) with white bold text; module selector is a slate-800 rounded-lg select with sky focus (`#4da2ff`). Single pinned logout at the sidebar bottom (rose tint, `bg-rose-600/20` → solid rose on hover).

**Header Bar — white, quiet, structural.** White surface, bottom hairline, `shadow-sm`; page title left, module-scoped search center (slate-50 field, rounded-lg, blue focus border, `shadow-inner`), theme toggle and live mono clock right.

**Buttons — mostly flat, one neon exception.** Everyday actions are flat slate/blue utilities with hover, visible focus, active scale where defined, and disabled guards; the signature `.btn-neon-glass` (blue gradient, blur 12px, glow shadow, sheen sweep on hover, 180ms spring) is used for hero/login-level CTAs and its dark variant on dark canvases. Touch targets in the shell are ≥40px tall rows.

**Inputs & Selects — dense but crisp.** Light-mode fields sit on white/slate-50 with `#cbd5e1` borders and `#475569` placeholders; night-mode fields invert to near-black (`#050507`) with `#27272f` borders, and dropdown options stay dark. Focus is a 2px `#2563eb` outline system-wide (`:focus-visible`).

**Cards & Tables — the workhorses.** White `rounded-xl` cards with hairline borders; data tables get thin scrollbars (4px rgba slate thumb in `src/index.css`), tabular numerals, and status shown by label + color, not color alone.

## Do's and Don'ts

### Do:
- **Do** keep secondary text at the darkened light-mode values (`#475569` and darker) so body copy clears 4.5:1 on white and on pale canvas.
- **Do** use `lucide-react` icons at one stroke weight; reserve emoji for the rare playful exception the project `AGENTS.md` allows, never as structural icons.
- **Do** keep one blue (`#2563eb`) for active/focus/primary and use color only alongside labels or icons.
- **Do** verify every UI change at phone (~390px) and desktop widths, with visible focus, and run the Impeccable detector on changed UI files before shipping.
- **Do** preserve both themes: new surfaces must work in light mode and in `html.dark-mode` pure-black remapping.

### Don't:
- **Don't** add heavy decorative gradients or glass/blur as decoration — the registry and project rules mandate flat/subtly shaded surfaces (the neon-glass button is a bounded exception).
- **Don't** nest cards inside cards, add side accent bars on rounded boxes, or use gray text on colored backgrounds.
- **Don't** ship browser-default focus, selection, caret, or scrollbar styling — the global `:focus-visible`, thin-scrollbar, and dark-mode rules in `src/index.css` are part of the system.
- **Don't** use monospace as a costume; JetBrains Mono is for data, clocks, and measurements with `tabular-nums`.
