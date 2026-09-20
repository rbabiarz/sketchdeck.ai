#!/usr/bin/env python3
"""Build the in-app help index from LIFT_Manual.html.

Reads the field manual and writes the <script id="lift-help-index"> line in
LIFT_Sample_v4.dc.html. Run it whenever the manual changes:

    python3 build_help_index.py            # rewrite the index in the app
    python3 build_help_index.py --check    # diff against the index in the app

The index carries every section (with the intro paragraph under its heading as
its definition), every control, every glossary term and every shortcut, plus
the manual pages themselves so the drawer can read them without leaving the app.
"""
import html as H, json, re, sys

MANUAL = 'LIFT_Manual.html'
APP = 'LIFT_Sample_v4.dc.html'

# Words people use for a panel that its title does not contain. Single words;
# the search stems them the same way it stems the query.
ALIASES = {
    's5-1': ['takeoff', 'table', 'members', 'qty', 'quantity'],
    's5-2': ['flags', 'flagged', 'confidence', 'approve', 'reject', 'queue', 'unsure'],
    's5-3': ['cope', 'copes', 'holes', 'moment', 'moments', 'framing', 'labor'],
    's5-4': ['bill', 'materials'],
    's5-5': ['price', 'cost', 'rate', 'rates', 'labor', 'labour', 'hours', 'margin'],
    's5-6': ['powerfab', 'strumis', 'excel', 'pdf', 'csv', 'tekla', 'sds2', 'bluebeam', 'download'],
    's5-7': ['calibrate', 'calibration', 'ruler', 'measure'],
    's5-8': ['schedule', 'mark', 'marks', 'conflict', 'conflicts', 'camber', 'studs'],
    's5-9': ['level', 'floor', 'floors', 'storey', 'story', 'stories', 'elevation'],
    's5-10': ['copilot', 'ai', 'chat', 'agent', 'ask', 'ask lift', 'scope'],
    's5-11': ['revision', 'delta', 'graph', 'impact', 'narrative', 'change order'],
    's2-1': ['nav', 'navigation', 'my work', 'header'],
    's2-2': ['my work', 'inbox', 'projects', 'table', 'saved view', 'views', 'filter', 'filters', 'sort', 'group', 'columns', 'bulk', 'undo', 'classic', 'cards', 'deadline', 'pinned'],
    's2-4': ['overview', 'brief', 'health', 'attention', 'precedent', 'landing'],
    's3-7': ['lifecycle', 'status', 'state', 'won', 'lost', 'no-bid', 'submitted', 'archived', 'archive', 'snapshot', 'deadline', 'overdue'],
    's3-2': ['upload', 'pdf', 'drawings', 'import'],
    's3-3': ['revision', 'delta', 'version', 'change', 'addendum'],
    's3-4': ['align', 'alignment', 'register', 'nudge'],
    's3-5': ['search', 'palette', 'command', 'jump'],
    's4-4': ['2d', 'canvas', 'plan', 'drawing', 'layers', 'layer', 'markups', 'dimensions', 'hotspot', 'hotspots', 'go to', 'grid'],
    's2-5': ['sheets', 'sheet', 'metadata', 'collection', 'collections', 'version', 'versions', 'superseded', 'title block', 'bulk'],
    's5-12': ['sheet', 'metadata', 'title block', 'properties', 'discipline', 'quality', 'confirm', 'conflict'],
    's5-13': ['reference', 'references', 'callout', 'callouts', 'detail', 'section', 'dangling', 'link', 'links', 'trail', 'appears on'],
    's4-5': ['3d', 'model', 'orbit'],
    's4-8': ['layout', 'splitter', 'divider', 'dock', 'stack', 'fullscreen', 'resize'],
    's6': ['profile', 'organization', 'rules', 'api', 'sso', 'team', 'account', 'template', 'templates', 'quality', 'ai quality', 'share links', 'links'],
    's2-7': ['precedent', 'precedents', 'similar', 'find similar', 'dna', 'benchmark', 'benchmarks', 'reference', 'compare', 'customer', 'insight'],
    's3-1': ['bid', 'new bid', 'customer', 'template', 'gc'],
    's5-14': ['markup', 'markups', 'cloud', 'note', 'exclusion', 'measurement', 'verify'],
    's5-15': ['rfi', 'rfis', 'question', 'engineer', 'answer', 'applied'],
    's7': ['keys', 'keyboard', 'hotkeys'],
}

def text(s):
    # Tags go, entities unescape, line breaks fold; the manual's own spacing stays.
    s = re.sub(r'<[^>]+>', '', s)
    return re.sub(r'\s*\n\s*', ' ', H.unescape(s)).strip()


def build():
    src = open(MANUAL, encoding='utf-8').read()
    body = src[src.index('<h2><span class="num">SECTION 0</span>'):]
    body = body[:body.index('</main>')] if '</main>' in body else body
    heads = list(re.finditer(r'<h2><span class="num">SECTION (\d+)</span>(.*?)</h2>|<h3 id="(s\d+-\d+)">(.*?)</h3>', body))
    order, titles, pages, sections, controls, table_controls = [], {}, {}, [], [], []
    cur_h2 = None
    for i, m in enumerate(heads):
        frag = body[m.end():heads[i + 1].start() if i + 1 < len(heads) else len(body)]
        frag = frag.split('</section>')[0].strip()   # the last heading in a section sees the closing tag before the next h2
        if m.group(1) is not None:
            sid, title = 's' + m.group(1), text(m.group(2)); cur_h2 = title; parent = None
        else:
            sid, title = m.group(3), text(m.group(4)); parent = cur_h2
        order.append(sid); titles[sid] = title
        # In-manual links stay as anchors; syncHelpDoc() turns them into in-drawer navigation.
        pages[sid] = {'id': sid, 't': title, 'p': parent, 'html': frag}
        # The definition is the first paragraph under the heading, after any "Screen ·" path line.
        intro = re.match(r'\s*(?:<p class="path">.*?</p>\s*)?<p(?: class="lede")?>(.*?)</p>', frag, re.S)
        d = text(intro.group(1)) if intro else ''
        sec = {'k': 'section', 'id': sid, 't': title, 'd': d}
        if sid in ALIASES: sec['a'] = ALIASES[sid]
        sections.append(sec)
        for k, v in re.findall(r'<li><span class="k">(.*?)</span><span class="v">(.*?)</span></li>', frag, re.S):
            controls.append({'k': 'control', 'id': sid, 't': text(k), 'd': text(v)})
        # Two-column tables (Column | What it holds) list controls too, named by the
        # header: "Column · Beam No". They come last in the index, after the shortcuts.
        for table in re.findall(r'<table>(.*?)</table>', frag, re.S):
            head = None
            for row in re.findall(r'<tr>(.*?)</tr>', table, re.S):
                cells = re.findall(r'<t([hd])[^>]*>(.*?)</t[hd]>', row, re.S)
                if len(cells) != 2: continue
                if cells[0][0] == 'h': head = text(cells[0][1]); continue
                if head is None: continue
                table_controls.append({'k': 'control', 'id': sid, 't': head + ' · ' + text(cells[0][1]), 'd': text(cells[1][1])})
    gl = body[body.index('<dl class="glossary">'):]; gl = gl[:gl.index('</dl>')]
    terms = [{'k': 'term', 'id': 's9', 't': text(dt), 'd': text(dd)} for dt, dd in re.findall(r'<dt[^>]*>(.*?)</dt>\s*<dd[^>]*>(.*?)</dd>', gl, re.S)]
    s7 = pages['s7']['html']
    shortcuts = [{'k': 'shortcut', 'id': 's7', 't': text(k), 'd': text(does) + ' · ' + text(where)}
                 for k, where, does in re.findall(r'<tr><td class="m">(.*?)</td><td>(.*?)</td><td>(.*?)</td></tr>', s7, re.S)]
    return {'items': sections + controls + terms + shortcuts + table_controls, 'titles': titles, 'pages': pages, 'order': order}

def current():
    for line in open(APP, encoding='utf-8'):
        if line.startswith('<script id="lift-help-index">'):
            raw = line[len('<script id="lift-help-index">window.LIFT_HELP_INDEX='):]
            return json.JSONDecoder().raw_decode(raw)[0]
    raise SystemExit('no help index line in ' + APP)

def main():
    idx = build()
    if '--check' in sys.argv:
        old = current()
        for key in ['order', 'titles']:
            print(key, 'identical' if old[key] == idx[key] else 'DIFFERS')
        for pid in idx['order']:
            if old['pages'].get(pid) != idx['pages'][pid]:
                o, n = old['pages'].get(pid, {}), idx['pages'][pid]
                print('page differs:', pid, {k: (str(o.get(k))[:80], str(n.get(k))[:80]) for k in set(o) | set(n) if o.get(k) != n.get(k)})
        strip = lambda it: {k: v for k, v in it.items() if k not in ('a',)}
        oi = [dict(strip(it), d=it['d'] if it['k'] != 'section' else '') for it in old['items']]
        ni = [dict(strip(it), d=it['d'] if it['k'] != 'section' else '') for it in idx['items']]
        print('items (ignoring section definitions and aliases):', 'identical' if oi == ni else 'DIFFERS')
        if oi != ni:
            for a, b in zip(oi, ni):
                if a != b: print('  first difference:\n   old', json.dumps(a)[:300], '\n   new', json.dumps(b)[:300]); break
            print('  counts old/new', len(oi), len(ni))
        missing = [(it['id'], it['t']) for it in idx['items'] if it['k'] == 'section' and not it['d']]
        print('sections without an intro paragraph:', len(missing)); [print('   ', m) for m in missing]
        return
    line = '<script id="lift-help-index">window.LIFT_HELP_INDEX=' + json.dumps(idx, ensure_ascii=False, separators=(',', ':')) + ';</script>\n'
    lines = open(APP, encoding='utf-8').readlines()
    hit = [i for i, l in enumerate(lines) if l.startswith('<script id="lift-help-index">')]
    if len(hit) != 1: raise SystemExit('expected exactly one help index line, found %d' % len(hit))
    lines[hit[0]] = line
    open(APP, 'w', encoding='utf-8').writelines(lines)
    print('wrote index: %d items, %d pages' % (len(idx['items']), len(idx['pages'])))

if __name__ == '__main__':
    main()
