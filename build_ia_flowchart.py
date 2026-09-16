#!/usr/bin/env python3
"""Assembles LIFT_IA_Flowchart.html.

The diagrams are emitted from computed geometry rather than hand-typed
coordinates: shared baselines and even gaps are most of what makes a hand
drawing read as deliberate, and eyeballed offsets read as noise. Every node and
edge traces to LIFT_Sample_v2.dc.html; nothing here is invented.
"""
import html, re, sys, pathlib

OUT = pathlib.Path(__file__).with_name('LIFT_IA_Flowchart.html')
NH = 56          # node height, shared by every figure
E = html.escape

# ---------------------------------------------------------------- primitives
def box(x, y, w, t, sub=None, cls='box', h=NH):
    o = [f'<rect class="{cls}" x="{x}" y="{y}" width="{w}" height="{h}" rx="8"/>']
    cx = x + w / 2
    if sub:
        o.append(f'<text text-anchor="middle" x="{cx}" y="{y+24}">{E(t)}</text>')
        o.append(f'<text class="sm" text-anchor="middle" x="{cx}" y="{y+41}">{E(sub)}</text>')
    else:
        o.append(f'<text text-anchor="middle" x="{cx}" y="{y+h/2+5:.0f}">{E(t)}</text>')
    return ''.join(o)

def diamond(cx, cy, w, h, t, sub=None):
    pts = f'{cx},{cy-h/2} {cx+w/2},{cy} {cx},{cy+h/2} {cx-w/2},{cy}'
    o = [f'<polygon class="dia" points="{pts}"/>']
    if sub:
        o.append(f'<text text-anchor="middle" x="{cx}" y="{cy-2}">{E(t)}</text>')
        o.append(f'<text class="sm" text-anchor="middle" x="{cx}" y="{cy+14}">{E(sub)}</text>')
    else:
        o.append(f'<text text-anchor="middle" x="{cx}" y="{cy+5}">{E(t)}</text>')
    return ''.join(o)

def edge(pts, cls='edge', marker='arrow'):
    d = ' '.join(f'{x},{y}' for x, y in pts)
    m = f' marker-end="url(#{marker})"' if marker else ''
    return f'<polyline class="{cls}" points="{d}"{m}/>'

def lbl(x, y, *lines, anchor='start', cls='lbl'):
    return ''.join(f'<text class="{cls}" x="{x}" y="{y+i*13}" text-anchor="{anchor}">{E(t)}</text>'
                   for i, t in enumerate(lines))

def band(x, y, w, h, name):
    return (f'<rect class="zone" x="{x}" y="{y}" width="{w}" height="{h}" rx="10"/>'
            f'<text class="zname" x="{x+14}" y="{y+20}" text-anchor="start">{E(name)}</text>')

def figure(fid, svg, vb, label, caption, minw=620):
    return (f'<figure id="{fid}">\n<div class="figwrap">\n'
            f'<svg class="dg" viewBox="0 0 {vb[0]} {vb[1]}" role="img" aria-label="{E(label)}" '
            f'style="min-width:{minw}px">\n{svg}\n</svg>\n</div>\n'
            f'<figcaption>{caption}</figcaption>\n</figure>')

DEFS = ('<defs>'
        '<marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" '
        'orient="auto-start-reverse"><path d="M0,1 L9,5 L0,9 z" fill="currentColor"/></marker>'
        '<marker id="arrowA" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" '
        'orient="auto-start-reverse"><path d="M0,1 L9,5 L0,9 z" class="amberfill"/></marker>'
        '<marker id="arrowB" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" '
        'orient="auto-start-reverse"><path d="M0,1 L9,5 L0,9 z" class="badfill"/></marker>'
        '</defs>')

# ------------------------------------------------------- fig 1: zones + doors
def fig_zones():
    s = [DEFS]
    s.append(band(40, 40, 760, 170, 'ZONE 1 · PUBLIC — signed out'))
    s.append(band(40, 290, 760, 150, 'ZONE 2 · PROJECT — signed in, no drawing open'))
    s.append(band(40, 510, 760, 150, 'ZONE 3 · WORK — a drawing set is open'))

    s.append(box(80, 100, 200, 'Sign in', "screen: 'login'"))
    s.append(box(310, 100, 200, 'Signup & sandbox', "screen: 'signup'"))
    s.append(box(560, 100, 200, 'Marketing', 'pricing · roi · benchmark'))
    s.append(box(150, 335, 200, 'Projects home', "'home' · 6 tabs"))
    s.append(box(470, 335, 200, 'Settings', "'settings' · 9 pages"))
    s.append(box(390, 555, 200, 'Confirm detection', "'workspace' · 9 panels"))

    # door 1 — password
    s.append(edge([(180, 156), (180, 240), (220, 240), (220, 335)]))
    s.append(lbl(190, 233, 'password'))
    # door 2 — create account
    s.append(edge([(410, 156), (410, 265), (280, 265), (280, 335)]))
    s.append(lbl(290, 258, 'create account'))
    # door 3 — open a file
    s.append(edge([(250, 391), (250, 470), (490, 470), (490, 555)]))
    s.append(lbl(262, 463, 'open a file'))
    # return — HOME tile
    s.append(edge([(440, 555), (440, 500), (320, 500), (320, 391)]))
    s.append(lbl(330, 493, 'HOME tile'))
    # account menu
    s.append(edge([(350, 363), (470, 363)]))
    s.append(lbl(410, 355, 'account menu', anchor='middle'))
    # plans & pricing — the only way back to the public zone
    s.append(edge([(350, 400), (780, 400), (780, 190), (700, 190), (700, 156)], cls='edge dash'))
    s.append(lbl(600, 414, 'Plans & pricing'))
    # door 4 — the sandbox, skipping a zone
    s.append(edge([(460, 156), (460, 182), (830, 182), (830, 583), (590, 583)], cls='edge key', marker='arrowA'))
    s.append(lbl(842, 300, 'open the', 'sandbox —', 'skips a zone', cls='lbl key-t'))
    # the one backwards edge
    s.append(edge([(490, 611), (490, 690), (20, 690), (20, 70), (410, 70), (410, 100)], cls='edge dash'))
    s.append(lbl(255, 683, 'Exit the sandbox — the one edge that runs backwards', anchor='middle'))
    return figure('f-zones', ''.join(s), (980, 740),
        'Three zones. Four doors lead between them, and the sandbox door jumps from the public zone '
        'straight into the work zone, skipping the project zone entirely.',
        'The whole product in one graph. <b>Four doors</b> change zone; the amber one is the only edge that '
        'skips a zone, and it exists so that evaluating LIFT costs nothing. Dashed edges are the two one-way '
        'links: leaving the sandbox is the only movement backwards, and <span class="ui">Plans &amp; pricing</span> '
        'is the only way back to the public zone once you are signed in.', minw=700)

# ------------------------------------------------------ fig 2: the work frame
def fig_frame():
    s = [DEFS]
    s.append(f'<rect class="zone" x="30" y="34" width="920" height="474" rx="10"/>')
    s.append(f'<text class="zname" x="44" y="54" text-anchor="start">ONE SCREEN · screen: \'workspace\'</text>')

    # rail
    s.append(f'<rect class="slot solid" x="50" y="76" width="120" height="410" rx="8"/>')
    s.append(lbl(110, 96, 'MODULE RAIL', anchor='middle', cls='slotname'))
    daily = ['QUANTITIES', 'REVIEW', 'CONNECT.', 'BOM', 'PRICING', 'EXPORT']
    for i, t in enumerate(daily):
        y = 108 + i * 30
        s.append(f'<rect class="tile{" on" if i==0 else ""}" x="62" y="{y}" width="96" height="24" rx="5"/>')
        s.append(f'<text class="tiny" text-anchor="middle" x="110" y="{y+16}">{E(t)}</text>')
    s.append(f'<text class="tiny st" text-anchor="middle" x="110" y="304">Setup ▾</text>')
    for i, t in enumerate(['SCALE', 'SCHEDULES', 'LEVELS']):
        y = 312 + i * 30
        s.append(f'<rect class="tile setup" x="62" y="{y}" width="96" height="24" rx="5"/>')
        s.append(f'<text class="tiny" text-anchor="middle" x="110" y="{y+16}">{E(t)}</text>')
    for i, t in enumerate(['LAYOUT', 'THEME · HELP']):
        s.append(f'<text class="tiny sm2" text-anchor="middle" x="110" y="{428+i*18}">{E(t)}</text>')

    # control row + tonnage
    s.append(f'<rect class="furn" x="196" y="76" width="724" height="30" rx="6"/>')
    s.append(lbl(206, 95, 'CONTROL ROW — pages · alignment · Display · standard · bid-ready chip · scope chips · member tabs · zoom · 2D/3D', cls='tiny2'))

    # panel slot with ghosted siblings
    for i in range(3, 0, -1):
        s.append(f'<rect class="ghost" x="{202+i*7}" y="{124+i*7}" width="290" height="286" rx="8"/>')
    s.append(f'<rect class="slot" x="202" y="124" width="290" height="286" rx="8"/>')
    s.append(lbl(347, 148, 'PANEL SLOT', anchor='middle', cls='slotname'))
    s.append(lbl(347, 166, 'holds exactly one of nine', anchor='middle', cls='tiny2'))
    s.append(box(226, 190, 242, 'Quantities', '8 member-type tabs', cls='box box-a', h=50))
    s.append(lbl(347, 268, 'the other eight are siblings —', 'they never nest, and nothing', 'records that you were there',
                 anchor='middle', cls='tiny2'))
    s.append(lbl(347, 340, 'panelDock · panelPx · panelFullscreen', anchor='middle', cls='tiny'))

    # splitter
    s.append(f'<line class="split" x1="506" y1="124" x2="506" y2="410"/>')
    s.append(lbl(506, 420, 'splitter', anchor='middle', cls='tiny'))

    # canvas slot
    s.append(f'<rect class="slot" x="520" y="124" width="400" height="286" rx="8"/>')
    s.append(lbl(720, 148, 'CANVAS SLOT', anchor='middle', cls='slotname'))
    s.append(box(560, 176, 150, '2D drawing', 'moving · adding', cls='box box-a', h=50))
    s.append(box(730, 176, 150, '3D model', 'levels extruded', h=50))
    s.append(lbl(720, 262, 'view: \'2d\' | \'3d\'', anchor='middle', cls='tiny'))
    s.append(box(560, 290, 320, 'Member card', 'floats over the canvas · selectedId', h=46))
    s.append(lbl(720, 360, 'TONNAGE STRIP — original · added · deducted · net', anchor='middle', cls='tiny2'))

    # sheets
    s.append(f'<rect class="furn" x="196" y="428" width="724" height="58" rx="6"/>')
    s.append(lbl(206, 448, 'SHEET STRIP — 8 sheets. Ticking one changes what is in scope; clicking one changes what is drawn.', cls='tiny2'))
    s.append(lbl(206, 470, 'Desktop only. This is the one surface with no substitute on a phone.', cls='tiny2 warn-t'))
    return figure('f-frame', ''.join(s), (980, 528),
        'The workspace is a frame, not a hierarchy: a rail and fixed furniture around two swappable slots, '
        'one holding one of nine sibling panels and the other holding the 2D drawing or the 3D model.',
        'Why there is no breadcrumb anywhere in LIFT. The work zone is <b>one screen with two slots</b>; the nine '
        'panels are siblings that swap in the same place and never nest, so &ldquo;where am I&rdquo; is answered by the '
        'rail rather than by a path.', minw=760)

# --------------------------------------------------------- fig 3: the gates
def fig_gates():
    s = [DEFS]
    s.append(f'<rect class="zone" x="24" y="34" width="440" height="470" rx="10"/>')
    s.append(f'<text class="zname" x="38" y="54" text-anchor="start">ADVISORY GATE — tells you, never stops you</text>')
    s.append(f'<rect class="zone" x="500" y="34" width="456" height="470" rx="10"/>')
    s.append(f'<text class="zname" x="514" y="54" text-anchor="start">HARD GATE — the only block in the product</text>')

    # advisory
    s.append(box(84, 74, 320, 'Bid-ready chip', 'three derived counts, read every render', h=50))
    ys = 158
    for i, (t, sub) in enumerate([('reviewCount > 0', 'members still to confirm'),
                                  ('unpricedCount > 0', 'a rate family left blank'),
                                  ('scale unknown', 'any sheet without a scale')]):
        y = ys + i * 70
        s.append(box(104, y, 280, t, sub, h=50))
        s.append(edge([(244, y - 20), (244, y)]))
    s.append(box(84, 388, 320, 'Not bid-ready', 'click routes to the first blocker', cls='box box-w', h=50))
    s.append(edge([(244, 368), (244, 388)]))
    s.append(lbl(244, 458, 'Review → Pricing → Scale, in that priority.', anchor='middle', cls='tiny2'))
    s.append(lbl(244, 474, 'Nothing is disabled. The bid pack is never blocked —', anchor='middle', cls='tiny2'))
    s.append(lbl(244, 488, 'it is stamped DRAFT instead.', anchor='middle', cls='tiny2'))

    # hard gate
    s.append(box(568, 74, 320, 'Press Export BOM', h=44))
    s.append(edge([(728, 118), (728, 146)]))
    s.append(diamond(728, 186, 250, 76, 'any sheet scale unknown?', ''))
    s.append(edge([(853, 186), (900, 186), (900, 330)]))
    s.append(lbl(866, 178, 'no'))
    s.append(edge([(728, 224), (728, 258)]))
    s.append(lbl(738, 246, 'yes'))
    s.append(diamond(728, 298, 250, 76, 'scope = All pages?', ''))
    s.append(edge([(603, 298), (586, 298), (586, 330)]))
    s.append(lbl(596, 290, 'no'))
    s.append(edge([(728, 336), (728, 386)]))
    s.append(lbl(738, 372, 'yes'))
    s.append(box(596, 386, 264, 'Blocked', 'red toast + “Open Scale”', cls='box box-b', h=50))
    s.append(box(530, 330, 112, 'Exports', cls='box box-ok', h=40))
    s.append(box(844, 330, 112, 'Exports', cls='box box-ok', h=40))
    s.append(lbl(728, 466, 'Selected pages is the escape hatch: the block needs an unknown', anchor='middle', cls='tiny2'))
    s.append(lbl(728, 480, 'scale AND All pages, so narrowing the scope always gets you out.', anchor='middle', cls='tiny2'))
    return figure('f-gates', ''.join(s), (980, 524),
        'Two gates of different strength: an advisory bid-ready chip that never stops you, and one hard block '
        'on export that requires both an unknown scale and All pages, with Selected pages as the escape hatch.',
        'The architecture&rsquo;s only real decision points. The advisory gate composes <b>three unrelated panels</b> into '
        'one chip and routes you to whichever is blocking — the closest thing LIFT has to a table of contents for its own '
        'workflow. The hard gate needs <b>both</b> conditions, so there is always a way through.', minw=760)

# ------------------------------------------------- fig 4: why the tree lies
def fig_mesh():
    s = [DEFS]
    LW, GAP = 140, 16
    xs = [30 + i * (LW + GAP) for i in range(6)]
    cxs = [x + LW / 2 for x in xs]
    leaves = ['BOM tab', 'Activity', 'Rules', 'Agents', 'Quantities', 'Export']
    parents = [('Home', 0, 1), ('Settings', 2, 3), ('Workspace', 4, 5)]
    s.append(box(400, 40, 180, 'Screen', h=40))
    for name, a, b in parents:
        pcx = (cxs[a] + cxs[b]) / 2
        s.append(box(pcx - 90, 150, 180, name, h=40))
        s.append(edge([(490, 80), (490, 116), (pcx, 116), (pcx, 150)], marker=None))
    for i, t in enumerate(leaves):
        s.append(box(xs[i], 270, LW, t, h=40))
        pa = parents[i // 2]
        pcx = (cxs[pa[1]] + cxs[pa[2]]) / 2
        s.append(edge([(pcx, 190), (pcx, 232), (cxs[i], 232), (cxs[i], 270)], marker=None))
    hops = [(1, 4, 380, 'An Activity row locates a member in Quantities'),
            (0, 5, 440, 'The home BOM tab exports through the Export panel'),
            (2, 4, 500, 'An automation rule is read back on the member card'),
            (3, 4, 560, 'An agent proposal patches a member directly')]
    for n, (a, b, depth, _t) in enumerate(hops, 1):
        x1, x2 = cxs[a], cxs[b]
        ax, ay = (x1 + x2) / 2, 155 + depth / 2
        s.append(f'<path class="hop" d="M{x1},310 Q{(x1+x2)/2},{depth} {x2},310" marker-end="url(#arrowA)"/>')
        s.append(f'<circle class="hopn" cx="{ax}" cy="{ay}" r="10"/>')
        s.append(f'<text class="hopt" text-anchor="middle" x="{ax}" y="{ay+4}">{n}</text>')
    for n, (_a, _b, _d, t) in enumerate(hops, 1):
        s.append(f'<circle class="hopn" cx="152" cy="{478+(n-1)*20}" r="9"/>')
        s.append(f'<text class="hopt" text-anchor="middle" x="152" y="{482+(n-1)*20}">{n}</text>')
        s.append(lbl(172, 483 + (n - 1) * 20, t, cls='tiny2'))
    s.append(lbl(490, 566, 'Four of roughly twenty named shortcuts. Each joins a leaf straight to another leaf, without',
                 'going back up through a parent \u2014 which is why almost nothing is really three clicks away.',
                 anchor='middle', cls='tiny2'))
    return figure('f-mesh', ''.join(s), (980, 610),
        'The hierarchy is only three levels deep, but about twenty named shortcuts connect leaves directly to '
        'other leaves, bypassing their parents entirely.',
        'The tree tells you where things live; these edges tell you how the product is actually used. A plain sitemap '
        'draws only the grey lines, which is why it would misdescribe LIFT \u2014 the amber ones are what make a shallow '
        'tree behave like a mesh.', minw=700)

# ------------------------------------------------------ fig 5: the phone IA
def fig_mobile():
    s = [DEFS]
    s.append(lbl(230, 52, 'DESKTOP', anchor='middle', cls='slotname'))
    s.append(lbl(760, 52, 'PHONE — below 760px', anchor='middle', cls='slotname'))
    rows = [('Project list, a column', 'A select', None),
            ('Home tabs, a tab strip', 'A bottom navigation of six', None),
            ('Settings sidebar of nine', 'Bottom nav of four + a More sheet of five', None),
            ('Module rail of nine panels', 'Bottom nav of four + a More sheet of six', None),
            ('Panel beside the drawing', 'The panel replaces the drawing', None),
            ('Every dropdown', 'A bottom sheet', None),
            ('The sheet strip', 'nothing — no substitute exists', 'bad')]
    for i, (a, b, kind) in enumerate(rows):
        y = 76 + i * 54
        s.append(box(40, y, 380, a, cls='box', h=40))
        s.append(box(570, y, 380, b, cls='box box-b' if kind else 'box', h=40))
        s.append(edge([(420, y + 20), (570, y + 20)], cls='edge' if not kind else 'edge bad',
                      marker='arrow' if not kind else 'arrowB'))
        if i == 0 or kind:
            s.append(lbl(495, y + 14, 'becomes' if not kind else 'is dropped', anchor='middle'))
    s.append(lbl(495, 468, 'Everything on this list has a substitute except the last. Sheet selection drives what is in scope for',
                 'the table, the canvas, the 3D view and the export — so a phone user works on whichever sheets were',
                 'selected on a desktop, with no way to see or change that.', anchor='middle', cls='tiny2'))
    return figure('f-mobile', ''.join(s), (980, 500),
        'Below 760px the information architecture is rebuilt rather than reflowed: containers swap for mobile '
        'equivalents, and the sheet strip is dropped with no substitute.',
        'Six containers swap; one is simply gone. Every other loss on this list has somewhere else to happen, which '
        'is what makes the last row the one structural casualty of the phone layout.', minw=700)

# ------------------------------------------------------------------- assembly
FIGS = [fig_zones(), fig_frame(), fig_gates(), fig_mesh(), fig_mobile()]

CSS = pathlib.Path('LIFT_IA_Map.html').read_text(encoding='utf-8')
CSS = CSS[CSS.index('<style>') + 7:CSS.index('</style>')]
# the flowchart keeps the family's tokens and frame, and drops the map's tree styles
_a = CSS.index('/* ---- the map itself ---- */')
_b = CSS.index('.colophon{')   # keep the colophon, responsive and print rules
CSS = CSS[:_a] + CSS[_b:]

DIAGRAM_CSS = """
/* ---- diagrams ----
   Inline SVG only: no libraries, no runtime, no external images. Strokes and
   arrowheads use currentColor so they follow the page foreground in both
   themes; amber is reserved for the one mark in each figure that carries the
   claim, and red for a genuine block. */
figure{margin:0 0 40px}
.figwrap{overflow-x:auto;border:1px solid var(--rule);border-radius:10px;background:var(--paper);padding:14px}
.dg{display:block;width:100%;height:auto;color:var(--steel)}
.dg text{font:500 13px/1 var(--font-head);fill:var(--ink)}
.dg .sm{font-size:11px;fill:var(--steel);font-weight:400}
.dg .tiny{font:400 10.5px/1 var(--font-mono);fill:var(--steel)}
.dg .tiny2{font:400 11.5px/1 var(--font-head);fill:var(--steel)}
.dg .sm2{font-size:10px;fill:var(--steel)}
.dg .lbl{font:400 11px/1 var(--font-mono);fill:var(--steel)}
.dg .zname{font:700 10.5px/1 var(--font-head);letter-spacing:.1em;fill:var(--steel)}
.dg .slotname{font:700 10.5px/1 var(--font-head);letter-spacing:.1em;fill:var(--steel)}
.dg .box{fill:var(--paper);stroke:var(--rule);stroke-width:1.5}
.dg .box-a{fill:var(--accent-soft);stroke:var(--accent)}
.dg .box-w{fill:var(--amber-soft);stroke:var(--amber)}
.dg .box-b{fill:var(--bad-soft);stroke:var(--bad)}
.dg .box-ok{fill:var(--ok-soft);stroke:var(--ok)}
.dg .zone{fill:var(--paper-2);stroke:var(--rule);stroke-dasharray:5 5}
.dg .slot{fill:none;stroke:var(--rule);stroke-width:1.5;stroke-dasharray:5 5}
.dg .slot.solid{fill:var(--paper);stroke-dasharray:none}
.dg .ghost{fill:var(--paper);stroke:var(--rule-soft);stroke-width:1.5}
.dg .furn{fill:var(--paper);stroke:var(--rule);stroke-width:1.5}
.dg .tile{fill:var(--paper-2);stroke:var(--rule)}
.dg .tile.on{fill:var(--amber-soft);stroke:var(--amber)}
.dg .tile.setup{fill:var(--paper-2);stroke:var(--rule);stroke-dasharray:3 3}
.dg .st{font-weight:700;letter-spacing:.08em}
.dg .dia{fill:var(--paper);stroke:var(--steel);stroke-width:1.5}
.dg .split{stroke:var(--rule);stroke-width:3;stroke-linecap:round}
.dg .edge{fill:none;stroke:currentColor;stroke-width:1.5}
.dg .edge.dash{stroke-dasharray:5 4;opacity:.75}
.dg .edge.key{stroke:var(--amber);stroke-width:2.5;color:var(--amber)}
.dg .edge.bad{stroke:var(--bad);color:var(--bad)}
.dg .hop{fill:none;stroke:var(--amber);stroke-width:2;color:var(--amber)}
.dg .amberfill{fill:var(--amber)}
.dg .badfill{fill:var(--bad)}
.dg .key-t{fill:var(--amber-ink);font-weight:500}\n.dg .hopn{fill:var(--amber-soft);stroke:var(--amber);stroke-width:1.5}\n.dg .hopt{font:700 11px/1 var(--font-head);fill:var(--amber-ink)}
.dg .warn-t{fill:var(--bad)}
figcaption{font-size:15.5px;color:var(--ink-2);line-height:1.55;padding-top:12px;max-width:74ch}
figcaption b{font-family:var(--font-head);font-weight:500;color:var(--ink)}
.legend{display:flex;flex-wrap:wrap;gap:8px 22px;margin:0 0 26px;padding:12px 14px;border:1px solid var(--rule);
  border-radius:8px;background:var(--paper-2);font:400 13.5px/1.5 var(--font-head);color:var(--ink-2)}
.legend i{display:inline-block;width:26px;height:0;border-top:2px solid var(--steel);vertical-align:middle;margin-right:7px}
.legend i.k{border-top-color:var(--amber);border-top-width:3px}
.legend i.d{border-top-style:dashed}
.legend i.b{border-top-color:var(--bad)}
@media print{figure{break-inside:avoid}.figwrap{border:0;padding:0;overflow:visible}}
"""

SECTIONS = [('f-zones', 'Zones and doors'), ('f-frame', 'The work frame'), ('f-gates', 'The two gates'),
            ('f-mesh', 'Why the tree lies'), ('f-mobile', 'The phone rebuild')]
toc = '\n'.join(f'    <li><a href="#{i}"><span class="num">{n+1}</span>{E(t)}</a></li>'
                for n, (i, t) in enumerate(SECTIONS))

HEAD = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%231c2431'/%3E%3Crect x='6' y='8' width='9' height='6' rx='1' fill='%23f7b21c'/%3E%3Crect x='18' y='8' width='8' height='6' rx='1' fill='%23fbfbf9'/%3E%3Crect x='12' y='19' width='9' height='6' rx='1' fill='%23fbfbf9'/%3E%3C/svg%3E">
<title>LIFT Navigation Flow</title>
<meta name="description" content="The LIFT v2 information architecture drawn as a flow: zones, doors, slots, gates and the shortcuts that bypass the tree.">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700&family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,600;1,8..60,400&family=JetBrains+Mono:wght@400;500&display=swap">
<style>
"""

BODY = """</style>
</head>
<body>
<a class="skip" href="#main">Skip to the diagrams</a>

<header class="masthead">
  <div class="masthead-in">
    <div>
      <div class="brand">LIFT &middot; Structural steel takeoff &middot; Navigation flow</div>
      <h1>The same architecture, drawn.</h1>
      <p>Five diagrams of how someone moves through LIFT v2: the three zones and the four doors between them,
      the one screen that is a frame rather than a hierarchy, the only two gates in the product, the shortcuts
      that make a shallow tree behave like a mesh, and what the phone layout rebuilds. The
      <a href="LIFT_IA_Map.html">information architecture map</a> is this structure as a sitemap; this is the graph.</p>
    </div>
    <div class="meta">LIFT v2 prototype &middot; 5,470 lines<br>Drawn 2026-09-13<br>5 figures &middot; inline SVG</div>
  </div>
</header>

<div class="frame">
<nav class="toc" aria-label="Figures">
  <h2>Figures</h2>
  <ol>
__TOC__
  </ol>
</nav>

<main id="main">
<p class="lede">Every node and every edge below traces to <code>LIFT_Sample_v2.dc.html</code>. Where a diagram
and the prototype disagree, the prototype is right and this is a bug.</p>

<div class="legend">
  <span><i></i>a move the reader makes</span>
  <span><i class="d"></i>one-way &mdash; nothing comes back</span>
  <span><i class="k"></i>the claim of that figure</span>
  <span><i class="b"></i>blocked, or dropped entirely</span>
</div>

__FIGS__

<p class="colophon">LIFT navigation flow &middot; geometry generated by <code>build_ia_flowchart.py</code> from the
verified inventory in <code>LIFT_Sample_v2.dc.html</code> (5,470 lines) &middot; hand-authored inline SVG, no libraries
and no external images &middot; companions: <a href="LIFT_IA_Map.html">IA map</a>,
<a href="LIFT_Manual.html">field manual</a>, <a href="LIFT_Case_Study.html">case study</a>,
<a href="LIFT_Walkthrough.html">walkthrough</a>, <a href="LIFT_Service_Design.html">service design</a></p>
</main>
</div>
"""

SPY = """
<script>
(function(){
  var figs=[].slice.call(document.querySelectorAll('main figure[id]'));
  if(!('IntersectionObserver' in window))return;
  var seen=new Set(),current=null;
  function pick(){
    var first=null;
    var atEnd=window.scrollY+window.innerHeight>=document.documentElement.scrollHeight-2;
    if(atEnd){first=figs[figs.length-1];}
    else{for(var i=0;i<figs.length;i++){if(seen.has(figs[i])){first=figs[i];break}}}
    if(!first||first===current)return;current=first;
    [].forEach.call(document.querySelectorAll('.toc [aria-current]'),function(a){a.removeAttribute('aria-current')});
    var a=document.querySelector('.toc a[href="#'+first.id+'"]');if(!a)return;
    a.setAttribute('aria-current','true');
    /* Move the rail's own scrollTop rather than calling scrollIntoView, which
       walks up to the nearest scrollable ancestor. Below 980px the rail is
       static rather than its own scroll container, so that ancestor is the
       document, and the page would be dragged back to the contents on every
       change. scrollTop is inert when the rail does not scroll. */
    var nav=document.querySelector('.toc');
    if(nav&&nav.scrollHeight>nav.clientHeight){
      var nb=nav.getBoundingClientRect(),ab=a.getBoundingClientRect();
      if(ab.top<nb.top)nav.scrollTop+=ab.top-nb.top;
      else if(ab.bottom>nb.bottom)nav.scrollTop+=ab.bottom-nb.bottom;
    }
  }
  var io=new IntersectionObserver(function(es){
    es.forEach(function(e){e.isIntersecting?seen.add(e.target):seen.delete(e.target)});
    pick();
  },{rootMargin:'0px 0px -55% 0px'});
  figs.forEach(function(f){io.observe(f)});
  addEventListener('scroll',pick,{passive:true});
})();
</script>
</body>
</html>
"""

FIGS = [fig_zones(), fig_frame(), fig_gates(), fig_mesh(), fig_mobile()]
page = HEAD + CSS + DIAGRAM_CSS + BODY.replace('__TOC__', toc).replace('__FIGS__', '\n\n'.join(FIGS)) + SPY
OUT.write_text(page, encoding='utf-8')

scan = re.sub(r'<script.*?</script>', '', page, flags=re.S)  # selector strings are not anchors
ids = set(re.findall(r'\bid="([^"]+)"', scan))
dead = [h for h in re.findall(r'href="#([^"]+)"', scan) if h not in ids]
print(f'wrote {OUT.name}: {len(page):,} chars, {len(FIGS)} figures, dead anchors: {dead or "none"}')
