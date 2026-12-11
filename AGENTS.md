# Agent Instructions

You will always:
- Use emojis instead of SVG icons when appropriate for a quick, playful feel, but prioritize `lucide-react` for professional UI components as per standard system instructions.
- Do not change model strings found in code (e.g., specific ID formats or constant naming conventions).
- Avoid using complex gradients; prefer clean, flat, or subtly shaded modern designs.
- Ensure all ERP data logic follows the "First Recv and Last Delivery" log preservation rule.
- Maintain the "Next Plan" clear logic where data is archived in the Buyer Data Bank instead of deleted.
- Keep `docs/ERP_MODULE_REGISTRY.md` updated as the single source of truth: whenever any module's design, route, or features change, overwrite that module's section in `docs/ERP_MODULE_REGISTRY.md` with only its latest state and update the `Last Updated` date.
- Never use sparkle emojis (`✨`) or `Sparkles` icons anywhere in the ERP System UI or copy.

## Design Workflow — Impeccable (Official Skill)

Official sources: https://github.com/pbakaus/impeccable and https://impeccable.style/ (Apache-2.0). This repo carries the project-scoped OpenCode install in `.opencode/skills/impeccable/` plus the `/impeccable` command in `.opencode/commands/impeccable.md` (install: `npx impeccable install -y --providers=opencode --scope=project`).

For ANY design, redesign, UI build, review, or polish task in this repo:

1. Load the `impeccable` skill (fallback: global `impeccable-design` wrapper) and run its `context` command once per session at the repo root — do not rerun it in the same session.
2. Product truth lives in `PRODUCT.md`; the incumbent visual system lives in `DESIGN.md` (sidecar: `.impeccable/design.json`). Keep both current after token or product changes. Refinement preserves the incumbent identity; only an explicit redesign replaces it, and a pinned user brief always wins.
3. Read `reference/craft-floor.md` immediately before any UI edit.
4. Never ship from one look: verify the rendered result at phone (~390px) and desktop widths, run `impeccable detect --json` on changed UI files (pass file paths explicitly when not using git), and finish with critique/audit/polish-level checks as the surface needs (`/impeccable critique`, `/impeccable audit`, `/impeccable live` on localhost only).
5. This ERP is Operate mode: scanability, consistency, and the real factory usage scene lead over visual novelty.
