# CLAUDE.md — LIFT prototype repo

Takes precedence over the workspace `CLAUDE.md` for anything in this directory.

## The one hard rule: v1, v2 and v3 are frozen

`LIFT.dc.html`, `LIFT_v2.dc.html` and `LIFT_v3.dc.html`
are **frozen. Do not edit them.** Do not point a build script at one, do not
`chmod` one back to writable to "just fix one thing", and do not let a patch
script fall back to one when v4 is missing.

All three are `chmod 444` on disk, and `hooks/pre-commit` refuses any commit
that touches them. If a write fails with permission denied, or a commit is
refused naming the file, that is the guard working — you are editing the wrong
file. Edit `LIFT_v4.dc.html` instead. Never `--no-verify` past the hook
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

One deliberate exception, 2026-09-20: the sign-in screen's feature card in v3
was replaced at Robert's request, so the live site announces what v4 is
adding as work in progress. Nothing else in v3 changed, the hook still guards
it, and that commit was the one time `--no-verify` was used, on purpose.

Second deliberate exception, 2026-09-21: all four prototypes were renamed to
drop "Sample" (`LIFT_Sample.dc.html` -> `LIFT.dc.html`,
`LIFT_Sample_v2.dc.html` -> `LIFT_v2.dc.html`,
`LIFT_Sample_v3.dc.html` -> `LIFT_v3.dc.html`,
`LIFT_Sample_v4.dc.html` -> `LIFT_v4.dc.html`, the last local-only), and every
file naming the old paths - `hooks/pre-commit`'s own frozen list included -
was updated to match. `git mv` preserves content, not history-of-touching:
the hook's diff-filter (`ACDMR`) treats a pure rename as touching the frozen
file, so it refused the rename commit even though the content is
byte-identical (0 insertions, 0 deletions on all three). That commit bypassed
the hook once, on purpose, the same way the sign-in card change did above.

## Where work goes

| File | Status |
|---|---|
| `LIFT_v4.dc.html` | The working prototype. All changes go here. **Local only:** it is git-ignored and not on GitHub. `index.html` lands on v3. To reveal v4, remove it from `.gitignore`, commit it, and point the redirect and the manual link at it. |
| `LIFT_v3.dc.html` | Frozen, read-only. The as-shipped state at `9cd1a9e`, and what GitHub Pages lands on. `LIFT_Manual_v3.html` is its manual, frozen with it. |
| `LIFT_v2.dc.html` | Frozen, read-only, cited by the case study and diagrams. |
| `LIFT.dc.html` | v1, PRD v1.1 as-built. Frozen, read-only, hook-guarded. |

`build_help_index.py`, `build_case_study.py`,
`build_case_study_shots.js`, `build_walkthrough_shots.js` and all twenty
`check_prototype_*.js` checkers target v4. `build_ia_flowchart.py`
deliberately still names v2 in its provenance lines, because that is the file
its diagrams were traced from. `index.html` redirects to v3 on purpose: v4 is
not revealed yet. When it is, point the redirect and the manual link at v4.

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
- **The runtime drops an attribute that holds two bindings** (`aria-label="{{ a }} {{ b }}"`
  never reaches the DOM, while `title="{{ a }} (Y)"` does). Assert on `title`
  or a single-binding attribute; do not build an accessible name from two.
- **`<textarea>` has never been rendered by the runtime.** Use an `<input>`
  and a separator; the invitations field splits on `;`.
- **A class rule cannot set `position` on a runtime element** - it is
  overridden inline. Fixed drawers carry `position:fixed` in their own
  `style`, as the Assistant and Help drawers do.
- **`renderVals()` is one scope.** A new `const` collides with any of the
  ~1,200 lines above it (`chipOf`, `scorecard` both existed). Grep
  `const <name>\b` before adding one, and `node --check` the extracted class.
- **A boolean binds as the string `true` or `false`.** `aria-current="{{ on }}"`
  and `background:{{ unread }}` reach the DOM as those words. Bind the token or
  colour you want (`'page'`, `'var(--accent-ink)'`), never the flag.
- **Playwright's role queries skip hidden elements; `count()` does not.** The
  project pane stays in the DOM behind My Work, so a `getByRole('tab')` that
  used to work times out there while `count()` still says 1. Checkers open
  project 0 from My Work first (`[data-project-open="0"]`).
- **A regex replacement that runs to "the next comma" can eat a closing
  brace.** `dispAria: ([^,\n]+),` swallowed `}; })(),` because the value
  was the last thing in an immediately-invoked function. Anchor on the whole
  line, or assert the replacement's brace balance, and `node --check`.
- **Two sessions edit v4 at once.** A patch script snapshots the file, applies
  exact-count replacements, then re-reads the file and refuses to write if it
  changed in between. Keep out of the other session's regions (the Processing
  Centre lives in `stageRowsFor`, the file cards and the jobs drawer).
- **A binding name can already be taken.** `benchRows` was bound by the
  Insights tab long before the benchmark bands used it; the later key in the
  return object wins silently and the template renders placeholder rows with
  empty values. Grep `name:` in the return object before binding a new list.
- **An empty list renders its `hint-placeholder-count` rows.** Wrap a
  `<sc-for>` that can be empty in an `<sc-if>` on the count, and give the
  empty state its own line.
- **`support.js` chains loop scopes instead of copying them.** The runtime's
  `sc-for` used to spread the whole bindings object for every list item on
  every render; with ~4,900 bindings and ~350 loops that was five of every
  ten seconds and made a row select take 1.2 s. It now does
  `Object.create(vals)`. Nothing enumerates a scope, so lookups are unchanged.
  If the runtime is ever re-vendored, carry that one line over and re-time a
  row select (it should be under 200 ms).
- **Selects take their padding from the one global `select{}` rule.** 102 of
  the 104 selects carry no class and set no padding inline, so a padding
  change belongs there, not in the template. A select that does set its own
  padding inline keeps it.
- **Small helpers live on the class, not in every method that needs them:**
  `escHtml`, `chipTypeMap`, `gridAxes`, `niceDate` (memoised date text) and
  `proposalModel` (the agents' proposals and the guardrail each must clear,
  for the inbox, the rail badge, ⌘J and an auto run). Do not redefine them
  locally.
- Login password is `sampledeck`.

## Verifying a change

Drive a real browser; several defects here were invisible to assertions and
only showed up in a screenshot. `playwright-core` lives in the npx cache
(`$PLAYWRIGHT_CORE`, then `~/.npm/_npx/*/node_modules/playwright-core`).

```sh
node check_prototype_ghost.js         # 24 checks: filters, ghosting, inertness, dark and narrow
node check_prototype_header.js        # 14 checks: the workspace bar and the one type control
node check_prototype_canvas.js        # 30 checks: icon buttons, menus, 3D download placement
node check_prototype_smoke.js         # 12 checks: the sign-in New card, settings, control row, breadcrumb, bid chip
node check_prototype_tags.js          # 25 checks: tags, tag library, and edit attribution
node check_prototype_review.js        # 37 checks: review queue, proposal chips, keys, evidence drawer
node check_prototype_overview.js      # 42 checks: Overview landing, Revision graph, Ask LIFT scope
node check_prototype_roles.js         # 51 checks: roles obeyed everywhere, access viewer, teams, companies, invites
node check_prototype_processing.js    # 51 checks: stage table with times, run record, event log by level, failed page, controls (pause, cancel, move ahead), finished sheets mid-run, scoped runs, history, narrow, dark
node check_prototype_projects.js      # 67 checks: My Work, the Projects table, bulk undo, lifecycle gates, classic cards
node check_prototype_sheets.js        # 66 checks: Sheets list and metadata, Sheet and References panels, hotspots, layers and keys
node check_prototype_intelligence.js  # 82 checks: precedents, DNA, benchmarks, New bid, templates, share links, AI quality, markups, RFIs
node check_prototype_memory.js        # 40 checks: memory chip, apply to similar, dismiss, smart tags, My patterns, snapshots compare, restore and undo, narrow
node check_prototype_audit.js         # 37 checks: ⌘J, strip and export follow the view scope, focus trap, guardrails on an auto run, export contents, §37 states, drop upload, ⌘Z, emailed finish
node check_prototype_revision.js      # 36 checks: sheet states/classes/magnitudes, gated modes, pivots, price per delta and by driver, spec node, revision queue, regenerate, snapshot on receipt, RFI crops, project markups
node check_prototype_items.js         # 25 checks: sixteen reasons with suggestions, workflow state and time, assign and group assign, discussion, Watch, acceptance, per-class policy
node check_prototype_evidence.js      # 31 checks: pattern actions, evidence from BOM / Revision / graph / appendix, provenance export columns, confidence per attribute, band shares, AI Quality bands
node check_prototype_team.js          # 26 checks: Team dashboard, role-aware nav, shortcut map + print, palette recents, activity scope / filters / export, field history, provenance filter, guardrails
node check_prototype_knowledge.js     # 27 checks: backfill Levels 1–3 with validation, resolution labels, finder mix, palette facets, query grammar, snapshot baseline + restore as version
node check_prototype_polish.js        # 27 checks: piece marks, detach + synced selection, right-click actions, attention first, proposal dots + Accept all, heat layer, data / audit exports, channels, webhook, reminder days
node check_case_study.js              # no horizontal scroll at 400px, console clean
python3 build_help_index.py --check   # in-app help index still matches the manual
python3 build_case_study.py --check   # anchors, images, alt text, line references
```

Run the twenty prototype checkers before committing a prototype change. They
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
