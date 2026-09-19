# CLAUDE.md — LIFT prototype repo

Takes precedence over the workspace `CLAUDE.md` for anything in this directory.

## The one hard rule: v2 is frozen

`LIFT_Sample_v2.dc.html` is **frozen. Do not edit it.** Do not point a build
script at it, do not `chmod` it back to writable to "just fix one thing", and
do not let a patch script fall back to it when v3 is missing.

It is `chmod 444` on disk, and `hooks/pre-commit` refuses any commit that
touches it (or v1). If a write fails with permission denied, or a commit is
refused naming the file, that is the guard working — you are editing the wrong
file. Edit `LIFT_Sample_v3.dc.html` instead. Never `--no-verify` past the hook
to change a frozen file; never `chmod` one back to writable.

If `git config --get core.hooksPath` is empty, run `git config core.hooksPath hooks`
before your first commit — a fresh clone does not carry it.

Why it is frozen rather than merely deprecated: every document here cites it by
line number. `LIFT_Case_Study.html` carries thousands of `L####` references,
and the manual, IA map and flowchart were all written against it. Freezing the
file is what keeps those citations verifiable instead of silently rotting.

Two different actors have overwritten this file before — a build script and a
second concurrent agent session — so a written convention alone was not enough.

## Where work goes

| File | Status |
|---|---|
| `LIFT_Sample_v3.dc.html` | The working prototype. All changes go here. |
| `LIFT_Sample_v2.dc.html` | Frozen, read-only, cited by every doc. |
| `LIFT_Sample.dc.html` | v1, PRD v1.1 as-built. Frozen, read-only, hook-guarded. |

`index.html`, `build_help_index.py`, `build_case_study.py`,
`build_case_study_shots.js` and `build_walkthrough_shots.js` all target v3.
`build_ia_flowchart.py` deliberately still names v2 in its provenance lines,
because that is the file its diagrams were traced from.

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
target v3. If you add a behaviour, add the assertion that would have caught its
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
