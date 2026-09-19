# CLAUDE.md — LIFT prototype repo

Takes precedence over the workspace `CLAUDE.md` for anything in this directory.

## The one hard rule: v1, v2 and v3 are frozen

`LIFT_Sample.dc.html`, `LIFT_Sample_v2.dc.html` and `LIFT_Sample_v3.dc.html`
are **frozen. Do not edit them.** Do not point a build script at one, do not
`chmod` one back to writable to "just fix one thing", and do not let a patch
script fall back to one when v4 is missing.

All three are `chmod 444` on disk, and `hooks/pre-commit` refuses any commit
that touches them. If a write fails with permission denied, or a commit is
refused naming the file, that is the guard working — you are editing the wrong
file. Edit `LIFT_Sample_v4.dc.html` instead. Never `--no-verify` past the hook
to change a frozen file; never `chmod` one back to writable.

If `git config --get core.hooksPath` is empty, run `git config core.hooksPath hooks`
before your first commit — a fresh clone does not carry it.

Why they are frozen rather than merely deprecated: every document here cites a
fixed version. `LIFT_Case_Study.html` carries thousands of `L####` references
into v2, and the IA map and flowchart were traced from it. Freezing is what
keeps those citations verifiable instead of silently rotting. v3 is frozen for
a related reason: it is the state GitHub Pages shipped at `9cd1a9e`, and the
manual describes it as built.

Two different actors have overwritten a frozen file before — a build script and
a second concurrent agent session — so a written convention alone was not
enough.

## Where work goes

| File | Status |
|---|---|
| `LIFT_Sample_v4.dc.html` | The working prototype. All changes go here. |
| `LIFT_Sample_v3.dc.html` | Frozen, read-only. The as-shipped state at `9cd1a9e`. |
| `LIFT_Sample_v2.dc.html` | Frozen, read-only, cited by the case study and diagrams. |
| `LIFT_Sample.dc.html` | v1, PRD v1.1 as-built. Frozen, read-only, hook-guarded. |

`index.html`, `build_help_index.py`, `build_case_study.py`,
`build_case_study_shots.js`, `build_walkthrough_shots.js` and all five
`check_prototype_*.js` checkers target v4. `build_ia_flowchart.py`
deliberately still names v2 in its provenance lines, because that is the file
its diagrams were traced from.

v4 began as a byte-for-byte copy of v3 at md5 `06ec9b8f9ad0…`; the only
difference at the fork was the two `LIFT v3` → `LIFT v4` version strings and
the regenerated help index.

## Working on the prototype

These files are ~800 KB single-file `.dc` components. A few things that have
cost real time here:

- **Serve over HTTP.** `support.js` refetches its own source, so opening the
  file with `file://` will not boot it. `python3 -m http.server`.
- **Snapshot and md5-guard before patching.** Copy the file aside, assert its
  md5 in the patch script, and assert an exact occurrence count for every
  replacement. A silent 0-match or a 2-match is how this file gets corrupted.
- **The dc runtime takes dotted-path bindings only** — `{{ a.b }}`, never an
  expression. Logic belongs in `renderVals()`; the template holds none.
- **One state object, one render pass.** Derive every binding in `renderVals`.
- **CSS beats presentation attributes.** A stylesheet rule will silently
  override `text-anchor`, `width`/`height` on `<img>`, `pointer-events` and
  friends. This has caused two separate bugs here.
- **Icons are Lucide** (`<i data-lucide="name">`); never hand-author SVG paths.
- **Canvas colours live in `ink()`**, per theme. Do not hardcode hex in the
  component.
- **Known console noise:** `<svg> attribute viewBox: Expected number,
  "{{ viewBox }}"` is pre-existing on a clean checkout. Filter it out of error
  assertions rather than chasing it.
- Login password is `sampledeck`.

## Verifying a change

Drive a real browser; several defects here were invisible to assertions and
only showed up in a screenshot. `playwright-core` lives in the npx cache
(`$PLAYWRIGHT_CORE`, then `~/.npm/_npx/*/node_modules/playwright-core`).

```sh
node check_prototype_ghost.js         # 24 checks: filters, ghosting, inertness, dark and narrow
node check_prototype_header.js        # 14 checks: the workspace bar and the one type control
node check_prototype_canvas.js        # 30 checks: icon buttons, menus, 3D download placement
node check_prototype_smoke.js         # 11 checks: settings, control row, breadcrumb, bid chip
node check_prototype_tags.js          # 25 checks: tags, tag library, and edit attribution
node check_case_study.js              # no horizontal scroll at 400px, console clean
python3 build_help_index.py --check   # in-app help index still matches the manual
python3 build_case_study.py --check   # anchors, images, alt text, line references
```

Run the five prototype checkers before committing a prototype change. They
target v4. If you add a behaviour, add the assertion that would have caught its
absence — and check the screenshot, not just the assertion.

## Documents to keep in sync

After a prototype change, update what it made untrue:

- `LIFT_Manual.html` — the user-facing reference. Then re-run
  `python3 build_help_index.py` so the in-app help search matches.
- `LIFT_Case_Study.html` — **edit `case-study-src/*.html`, never the built
  file**, then `python3 build_case_study.py`.
- `README.md` — if the file inventory or the run steps changed.

Say plainly which references are still stale rather than implying a document is
fully in sync when only part of it is.
