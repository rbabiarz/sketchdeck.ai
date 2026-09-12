# sketchdeck.ai

Interactive design prototype for **LIFT** — SketchDeck.ai's structural steel takeoff tool.

## Contents

| Path | What it is |
|---|---|
| `index.html` | Redirect to the current prototype (site entry point) — loads `LIFT_Sample_v2.dc.html` |
| `LIFT_Sample_v2.dc.html` | **Current** prototype (PRD v1.2) — everything in v1 plus section standards (AISC / CISC / EN / BS / AS-NZS), scope chips and cold-formed class, review queue by reason with evidence cards and a contradiction finder, pricing engine, bid-ready status and bid pack |
| `LIFT_Sample.dc.html` | Previous prototype (PRD v1.1 as-built) — kept as the reference for the observed UI |
| `LIFT_Manual.html` | Field manual for v2: every screen, panel, control, keyboard shortcut and industry term, with a glossary |
| `LIFT_Case_Study.html` | Case study of v2: Part 1 the decisions and their rejected alternatives, Part 2 a reference of every screen, option, flow and edge case, Part 3 what the audit found; ~80 screenshots in `assets/case-study/`; the contents rail carries a full-text search (`/` to focus) |
| `case-study-src/` | The case study's source fragments, assembled by `build_case_study.py` |
| `LIFT UX Audit.md` | UX audit findings |
| `support.js` | Canvas runtime — interprets `<x-dc>`, `sc-if`, `sc-for`, `x-import` and `{{ }}` bindings |
| `three-d-stage.js` | `<three-d-stage>` custom element (Three.js 3D view) |
| `_ds/` | MUI Kit v9 design system — tokens and component bundle |
| `assets/` | Logo and sheet underlay imagery; `assets/case-study/` holds the case study's screenshots and their manifest |
| `build_help_index.py` | Regenerates the in-app help index from the manual |
| `build_case_study_shots.js`, `build_case_study.py`, `check_case_study.js` | Capture the case study's screenshots, assemble the page, and verify it (see below) |

## Running locally

The prototype needs to be served over HTTP — `support.js` re-fetches its own
source to hydrate the template, which the browser blocks on `file://`.

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```

## Deployment notes

Served by GitHub Pages from the default branch root.

- **`.nojekyll` is required and must not be deleted.** Jekyll skips every path
  beginning with an underscore, which would silently drop the entire `_ds/`
  design system and render the prototype unstyled.
- **Fonts come from Google Fonts.** `_ds/…/tokens/fonts.css` originally pointed
  `@font-face` at `../assets/fonts/*.ttf`, which are not present in this
  project. The rules were repointed at the Google Fonts CDN, preserving the
  variable-font axes. The original file is kept alongside as `fonts.css.bak`;
  to vendor the fonts instead, drop the `.ttf` files into
  `_ds/<ds-id>/assets/fonts/` and restore the backup.
- **Three.js loads from unpkg** with subresource integrity hashes pinned to
  0.184.0, declared in the import map inside each `LIFT_Sample*.dc.html`.
- `uploads/` (PRD and opportunity brief) is git-ignored as internal source
  material. Remove that line from `.gitignore` to publish it.

## Regenerating the case study

```sh
node build_case_study_shots.js --report   # drives the prototype headlessly, writes assets/case-study/
python3 build_case_study.py               # assembles LIFT_Case_Study.html from case-study-src/
python3 build_case_study.py --check       # anchors, images, alt text, headings, line references
node check_case_study.js                  # no horizontal scroll at 400 px, console clean, print and dark media
```

The capture script needs `playwright-core` with Chromium (it looks in `$PLAYWRIGHT_CORE`, then the npx cache) and network access for the 3D view's three.js.
