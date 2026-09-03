# LIFT — UI/UX audit

Scope: `LIFT.dc.html` (Projects home, Settings, Confirm Detection workspace, Quantities / Review / Connections / BOM / Export / Scale / Schedules / Levels panels, Upload / New version / Page alignment / New project dialogs). Benchmarked against current B2B patterns on Mobbin: Supabase table editor, Devin, Basecamp, v0, Customer.io, Toggl, Twenty, Midday, Xero.

Severity: **H** blocks or misleads the estimator · **M** slows the hero workflow · **L** polish.

## 1. What is working

- Human-in-the-loop framing ("Confirm detection", status override with audit marker) matches the PRD and how Devin/v0 present AI output as reviewable rather than final.
- Added / Changed / Deducted uses the same red–green–amber semantics as code-diff UIs (Devin PR "Changes" tab), so PMs will read it without training.
- Tonnage strip in the workspace header closes the PRD's biggest gap (§27) in the place estimators look first.
- Labelled icon rail (Tana / Descript pattern) fixes the PRD's "nine unlabelled icons" complaint.
- Amber CTA on navy text at 8.0:1 gives one unmistakable primary action per screen.

## 2. Findings and recommendations

### Projects home

| # | Sev | Finding | Recommendation | Pattern reference |
|---|---|---|---|---|
| 1 | M | Header search filters the project list but there is no way to jump to a sheet or member from anywhere in the app. | Add a command palette (⌘K) that searches projects, files, sheets, member IDs and actions ("Add version", "Export BOM"). | v0, Supabase (⌘K in header) |
| 2 | M | A project with no drawings shows one grey line ("No drawings yet"). First-run users don't know the order of operations. | Replace with a 4-step setup checklist: Upload PDF → Confirm detection → Run connections → Export. Tick steps as they complete. | Basecamp "Add a tool", Devin onboarding |
| 3 | M | File cards mix version (v3), state (Ready for review) and delta counts in small grey text; the eye has nothing to land on. | Promote one status per card as the headline (e.g. "44 changes · net +14.3 t") and demote the rest to a second line. | Customer.io campaign cards |
| 4 | L | Project rail items show a text state but no visual grouping; Draft, In review and Exported read identically. | Group the rail into Active / Complete / Archived (PRD §9.2) with collapsible headers. | Midday, Twenty sidebar sections |
| 5 | L | "Upload PDF" button in the header and the card ⋮ → "Add version" are the only upload affordances; drag-and-drop onto the grid is not supported. | Accept drops anywhere on the Drawings tab; show a full-panel drop target on dragenter. | Toggl, Xero file areas |

### Processing and notifications

| # | Sev | Finding | Recommendation | Pattern reference |
|---|---|---|---|---|
| 6 | H | Progress lives only on the card. Leave the tab and there is no persistent indicator; the PRD says users will leave for 60–90 min. | Add a global "Jobs" pill in the header (count + spinner) that opens a queue with per-job stage, ETA and "Notify me". Show a browser notification when done. | Devin "Wiki generation in progress · typically 10–30 min · page will update" |
| 7 | M | ETA is derived from pages × 1.5 min but the copy says "About 12 min remaining" with no confidence. | Show a range ("10–15 min") and the stage list inline; range copy sets expectations better than a point estimate. | Devin |

### Confirm Detection workspace

| # | Sev | Finding | Recommendation | Pattern reference |
|---|---|---|---|---|
| 8 | H | Quantities has row selection but no multi-select, so "change grade on 47 beams" (PRD §16–17) is impossible. | Add a checkbox column with shift-click range select and a floating bulk bar: Set status · Set grade · Set finish · Mark reviewed · Delete. Keep the bar anchored above the table footer. | Supabase table editor, Twenty, Midday |
| 9 | H | Bidirectional linking is one-way: table → canvas highlights, but canvas selection does not scroll the table row into view. | On canvas click, scroll the Quantities row into view and flash it; on row click, pan/zoom the canvas to the member. | Every drawing viewer (Bluebeam, Procore) |
| 10 | M | Panel and canvas compete for width; at 1440 the table needs horizontal scroll and hides Holes/Copes/Framing. | Default to compact density below 1600 px; add column show/hide and saved views (PRD R15.1). Offer the docked-bottom layout automatically for wide tables. | Supabase column picker |
| 11 | M | Status select is a bare dropdown with no reason field; overrides are recorded but not explained (PRD R25.1). | On change to a different status, open a small popover with an optional reason and "Apply to similar" toggle. | Linear / GitHub review reason prompts |
| 12 | M | Overlay legend appears only when overlay is on; new users toggle it without knowing what red/green mean. | Show the legend as a persistent, collapsed chip row when a delta exists; expand on hover. Also add "Changes only" to hide unchanged members on canvas. | Devin diff toggle |
| 13 | M | Zoom is ± buttons only; no scroll-zoom, no minimap, no "zoom to selection". | Wheel + ctrl to zoom, drag to pan (hand tool), double-click member to zoom-to-fit it, and a minimap in the page strip. | Figma, Miro |
| 14 | M | Nine rail modules are always visible, including Scale/Schedules/Levels that are used once per project. | Split the rail: primary (Quantities, Review, Connections, Export) always; secondary (Scale, Schedules, Levels, BOM) under a "Setup" group or "More". Show a red dot on Scale when a sheet is unknown. | Tana collapsible sections |
| 15 | L | "+ BEAM" label follows the tab but the button is far from the tabs; users look for it in the toolbar. | Move it into the tab row as a trailing "+ Add" button, keep the FAB position as a secondary. | Supabase "Insert" |
| 16 | L | Sheet thumbnails are identical placeholders; only the number distinguishes them. | Render real page thumbnails; show member count and review count per sheet as small numerals. | Bluebeam thumbnails |

### Review queue (Flags)

| # | Sev | Finding | Recommendation |
|---|---|---|---|
| 17 | M | Approving a row removes it from the list with no undo. | Toast with Undo (5 s) and keep approved items in a "Reviewed" filter. |
| 18 | M | Queue is a flat list; estimators want to work sheet by sheet. | Group by sheet with counts; "Next" keyboard shortcut (J/K) to move through items and auto-locate on canvas. |

### Revision flow (Delta)

| # | Sev | Finding | Recommendation |
|---|---|---|---|
| 19 | H | "Reanalyze" silently discards prior edits; the description says so but the dropdown gives no warning at selection time. | Confirm on selection when the sheet has user edits: "This sheet has 14 estimator edits. Reanalyze will discard them." with "Transfer instead". |
| 20 | M | Sheet pairing shows a match %, but low-confidence pairs (<90%) are not sorted or highlighted at the top. | Sort unmatched/low-match pairs to the top with an amber band; add "Unpaired: new sheet / removed sheet" rows (PRD R21A.2). |
| 21 | M | Page Alignment requires every sheet to be viewed but gives no per-sheet alignment score in the list. | Show the score chip on each thumbnail; auto-mark ≥98% sheets as viewed so the gate only stops on real problems. |

### Export and reports

| # | Sev | Finding | Recommendation |
|---|---|---|---|
| 22 | M | Export has no preview; users cannot see the paired −1/+1 rows before opening Excel. | Add a "Preview rows" expander that shows the first 10 Delta rows in the chosen preset. |
| 23 | L | Presets are radios with one-line descriptions; the column mapping is invisible. | Show the mapped column chips under the selected preset; "Edit mapping" opens the mapping table inline. |
| 24 | L | Reports tab and Export panel overlap (both generate Delta/BOM). | Keep Export for machine outputs (XLSX/CSV/PowerFab) and Reports for human documents (PDF). Cross-link them. |

### Settings and account

| # | Sev | Finding | Recommendation |
|---|---|---|---|
| 25 | L | Settings has no "Danger zone" or data-retention controls (PRD §38). | Add project archive/delete with confirmation and a retention policy row under Organization. |
| 26 | L | Role selects on Team change immediately with no confirmation or audit. | Confirm role downgrades; log changes to Activity. |

### Cross-cutting

| # | Sev | Finding | Recommendation |
|---|---|---|---|
| 27 | M | Dialogs do not trap focus or return focus on close (WCAG 2.4.3). | Trap Tab within the dialog; restore focus to the trigger on close. |
| 28 | M | No keyboard shortcuts for the hero loop (next flagged member, toggle overlay, toggle labels, export). | Add: `J/K` next/prev flagged, `O` overlay, `L` labels, `⌘E` export, `?` shortcut sheet. |
| 29 | L | Units toggle is a custom switch; the DS has a Switch component. | Replace with `MUIKitV9DS_f62e60.Switch` for consistency. |
| 30 | L | Dense 12–13 px mono numerals in tables are near the floor for 1440 displays. | Raise table body to 13 px / mono 12.5 px minimum; use tabular figures. |

## 3. Suggested order

1. Bulk select + bulk edit (8), canvas ↔ table linking (9), Reanalyze warning (19), global job indicator (6).
2. Command palette (1), first-run checklist (2), status-override reason (11), review-queue grouping + undo (17–18).
3. Rail grouping (14), density/column picker (10), export preview (22), keyboard shortcuts (28), focus management (27).
