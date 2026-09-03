# sketchdeck.ai

Interactive design prototypes for **LIFT** — SketchDeck.ai's structural steel takeoff tool.

## Contents

| Path | What it is |
|---|---|
| `index.html` | Landing page (site entry point) |
| `LIFT_Sample.dc.html` | Full product prototype — projects home, sheet canvas, 2D/3D takeoff review, quantities, agent panel |
| `LIFT UX Blueprint.dc.html` | UX blueprint — flows, screen inventory, states |
| `LIFT UX Audit.md` | UX audit findings |
| `support.js` | Canvas runtime — interprets `<x-dc>`, `sc-if`, `sc-for`, `x-import` and `{{ }}` bindings |
| `three-d-stage.js` | `<three-d-stage>` custom element (Three.js 3D view) |
| `doc-page.js` | Document-page runtime used by the blueprint |
| `_ds/` | MUI Kit v9 design system — tokens and component bundle |
| `assets/` | Logo and sheet underlay imagery |

## Running locally

The prototypes need to be served over HTTP — `support.js` re-fetches its own
source to hydrate the template, which the browser blocks on `file://`.

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```

## Deployment notes

Served by GitHub Pages from the default branch root.

- **`.nojekyll` is required and must not be deleted.** Jekyll skips every path
  beginning with an underscore, which would silently drop the entire `_ds/`
  design system and render the prototypes unstyled.
- **Fonts come from Google Fonts.** `_ds/…/tokens/fonts.css` originally pointed
  `@font-face` at `../assets/fonts/*.ttf`, which are not present in this
  project. The rules were repointed at the Google Fonts CDN, preserving the
  variable-font axes. The original file is kept alongside as `fonts.css.bak`;
  to vendor the fonts instead, drop the `.ttf` files into
  `_ds/<ds-id>/assets/fonts/` and restore the backup.
- **Three.js loads from unpkg** with subresource integrity hashes pinned to
  0.184.0, declared in the import map inside `LIFT_Sample.dc.html`.
- `uploads/` (PRD and opportunity brief) is git-ignored as internal source
  material. Remove that line from `.gitignore` to publish it.
