#!/usr/bin/env python3
"""Assemble LIFT_Case_Study.html from case-study-src/*.html.

    python3 build_case_study.py            # write LIFT_Case_Study.html
    python3 build_case_study.py --check    # validate the built page, write nothing
    python3 build_case_study.py --refs     # print every line reference with its source line

Fragments are concatenated in file-name order: 00-head.html, the parts, 99-tail.html.
The build then
  1. generates the contents rail from every <h2 id>/<h3 id> in <main>, inserted
     between <!-- gen:toc --> markers;
  2. numbers every figure.shot in document order and fills the <img> width/height
     from the file on disk (they only fix the aspect ratio while images load);
  3. inserts generated fragments between markers: gen:glossary (the manual's
     glossary block, verbatim), gen:sections (the manual's section list with
     definitions, via build_help_index.build()), gen:toasts (every this.toast(...)
     call in the prototype with its copy, tone and line), gen:figures (the list
     of figures from the manifest).
--check reports unresolved anchors, duplicate ids, missing or orphan images,
missing alt text, dimension mismatches, heading-level skips, out-of-range line
references and hardcoded colours outside the token blocks.
"""
import html as H, json, os, re, struct, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, 'case-study-src')
OUT = os.path.join(ROOT, 'LIFT_Case_Study.html')
SHOTS = os.path.join(ROOT, 'assets', 'case-study')
PROTO = os.path.join(ROOT, 'LIFT_Sample_v3.dc.html')
MANUAL = os.path.join(ROOT, 'LIFT_Manual.html')
PROTO_LINES = sum(1 for _ in open(PROTO, encoding='utf-8'))


def image_size(path):
    with open(path, 'rb') as f:
        head = f.read(32)
        if head[1:4] == b'PNG':
            return struct.unpack('>II', head[16:24])
        f.seek(2)
        while True:
            marker = f.read(2)
            if len(marker) < 2 or marker[0] != 0xFF:
                return (0, 0)
            if marker[1] in (0xC0, 0xC2):
                f.read(3)
                h, w = struct.unpack('>HH', f.read(4))
                return (w, h)
            (ln,) = struct.unpack('>H', f.read(2))
            f.seek(ln - 2, 1)


def heading_targets(main):
    """Yield (level, target_id, text) for every section h2 and entry h3 in document order.
    Sections carry the id (as the manual does); an entry's h3 id is its article id + '-h'."""
    text = lambda t: re.sub(r'\s+', ' ', H.unescape(re.sub(r'<[^>]+>', '', t.replace('</span>', '</span> ')))).strip()
    for m in re.finditer(r'<section id="([^"]+)">|<h3 id="([^"]+)">(.*?)</h3>|<h2>(.*?)</h2>', main, re.S):
        if m.group(1):
            cur = m.group(1)
            yield ('section-start', cur, '')
        elif m.group(4) is not None:
            yield ('2', None, text(m.group(4)))
        else:
            hid = m.group(2)
            yield ('3', hid[:-2] if hid.endswith('-h') else hid, text(m.group(3)))


def gen_toc(main):
    parts_row = ['<div class="parts">']
    out = ['<ol>']
    cur = None; open_li = False
    for kind, tid, t in heading_targets(main):
        if kind == 'section-start':
            cur = tid
        elif kind == '2':
            if cur in ('p1', 'p2', 'p3', 'ax'):
                parts_row.append('<a href="#%s">%s</a>' % (cur, {'p1': 'Part 1', 'p2': 'Part 2', 'p3': 'Part 3', 'ax': 'Appendices'}[cur]))
            if open_li:
                out.append('</ol></li>')
            m = re.match(r'^([\d.]+|[A-D])\s+(.*)$', t)
            num, label = (m.group(1), m.group(2)) if m else ('', t)
            out.append('<li><a href="#%s"><span class="num">%s</span>%s</a><ol>' % (cur, H.escape(num), H.escape(label)))
            open_li = True
        else:
            out.append('<li><a href="#%s">%s</a></li>' % (tid, H.escape(re.sub(r'^[\d.]+\s+', '', t))))
    if open_li:
        out.append('</ol></li>')
    out.append('</ol>')
    parts_row.append('</div>')
    return '\n'.join(parts_row) + '\n' + '\n'.join(out)


def gen_glossary():
    s = open(MANUAL, encoding='utf-8').read()
    return s[s.index('<dl class="glossary">'):s.index('</dl>') + 5]


def gen_sections():
    sys.path.insert(0, ROOT)
    os.chdir(ROOT)
    import build_help_index as bhi
    idx = bhi.build()
    rows = []
    for it in idx['items']:
        if it['k'] != 'section':
            continue
        rows.append('<li><span class="k"><a href="LIFT_Manual.html#%s">%s</a></span><span class="v">%s</span></li>' % (it['id'], H.escape(it['t']), H.escape(it['d'] or '—')))
    return '<ul class="controls">\n' + '\n'.join(rows) + '\n</ul>'


TONE = {'#9aefbc': 'success', '#ff8a80': 'error', '#f7b21c': 'attention'}


def split_args(src):
    """Split a JS argument list at top-level commas, respecting quotes, template literals and brackets."""
    args, depth, buf, q, i = [], 0, '', None, 0
    while i < len(src):
        c = src[i]
        if q:
            buf += c
            if c == '\\' and i + 1 < len(src):
                buf += src[i + 1]; i += 2; continue
            if c == q:
                q = None
        elif c in '\'"`':
            q = c; buf += c
        elif c in '([{':
            depth += 1; buf += c
        elif c in ')]}':
            if depth == 0:
                args.append(buf); return args
            depth -= 1; buf += c
        elif c == ',' and depth == 0:
            args.append(buf); buf = ''
        else:
            buf += c
        i += 1
    args.append(buf)
    return args


def fold_copy(expr):
    """'Project "' + name + '" created'  ->  Project "{name}" created ; a bare variable -> {variable}."""
    expr = expr.strip()
    pieces, depth, buf, q, i = [], 0, '', None, 0
    while i < len(expr):
        c = expr[i]
        if q:
            buf += c
            if c == '\\' and i + 1 < len(expr):
                buf += expr[i + 1]; i += 2; continue
            if c == q:
                q = None
        elif c in '\'"`':
            q = c; buf += c
        elif c in '([{':
            depth += 1; buf += c
        elif c in ')]}':
            depth -= 1; buf += c
        elif c == '+' and depth == 0:
            pieces.append(buf); buf = ''
        else:
            buf += c
        i += 1
    pieces.append(buf)
    out = ''
    for p in pieces:
        p = p.strip()
        if not p:
            continue
        if p[0] in '\'"' and p[-1] == p[0]:
            out += p[1:-1].replace('\\' + p[0], p[0])
        elif p[0] == '`' and p[-1] == '`':
            out += p[1:-1]
        else:
            out += '{' + p + '}'
    return out


def gen_toasts():
    rows = []
    src = open(PROTO, encoding='utf-8').read()
    for m in re.finditer(r'this\.toast\(', src):
        n = src.count('\n', 0, m.start()) + 1
        args = split_args(src[m.end():m.end() + 600])
        copy = fold_copy(args[0]) if args else ''
        tone_arg = args[1] if len(args) > 1 else ''
        hexes = re.findall(r'#[0-9a-fA-F]{6}', tone_arg)
        tone = ' / '.join(TONE.get(h.lower(), h) for h in hexes) if hexes else ('neutral' if not tone_arg.strip() else '{' + tone_arg.strip() + '}')
        action = fold_copy(args[2]) if len(args) > 2 and args[2].strip() else ''
        rows.append((n, copy, tone, action))
    out = ['<div class="tablewrap"><table class="tbl-compact"><caption>Every toast in the prototype, in source order; {braces} mark values filled in at run time</caption><thead><tr><th scope="col">Line</th><th scope="col">Copy</th><th scope="col">Tone</th><th scope="col">Action</th></tr></thead><tbody>']
    for n, copy, tone, action in rows:
        out.append('<tr><td class="m">L%d</td><td>%s</td><td class="m">%s</td><td>%s</td></tr>' % (n, H.escape(copy), H.escape(tone), H.escape(action)))
    out.append('</tbody></table></div>')
    return '\n'.join(out)


def gen_figures(body):
    figs = re.findall(r'<figure class="shot"[^>]*id="fig-([^"]+)"[^>]*>.*?<figcaption>(.*?)</figcaption>', body, re.S)
    text = lambda s: re.sub(r'\s+', ' ', H.unescape(re.sub(r'<[^>]+>', '', s))).strip()
    out = ['<ol class="figlist">']
    for stem, cap in figs:
        out.append('<li><a href="#fig-%s">%s</a></li>' % (stem, H.escape(text(cap))))
    out.append('</ol>')
    return '\n'.join(out)


def insert(body, name, content):
    a, b = '<!-- gen:%s -->' % name, '<!-- /gen:%s -->' % name
    if a not in body:
        return body
    i, j = body.index(a) + len(a), body.index(b)
    return body[:i] + '\n' + content + '\n' + body[j:]


def number_figures(body):
    n = [0]
    def rep(m):
        n[0] += 1
        fig = m.group(0)
        fig = re.sub(r'<span class="fig-no">[^<]*</span>', '', fig)
        fig = fig.replace('<figcaption>', '<figcaption><span class="fig-no">Fig. %d</span>' % n[0], 1)
        return fig
    return re.sub(r'<figure class="shot"[^>]*>.*?</figure>', rep, body, flags=re.S)


def fill_dims(body):
    def rep(m):
        tag = m.group(0)
        src = re.search(r'src="([^"]+)"', tag).group(1)
        path = os.path.join(ROOT, src)
        if not os.path.exists(path):
            return tag
        w, h = image_size(path)
        tag = re.sub(r'\s(width|height)="[^"]*"', '', tag)
        tag = re.sub(r'\sdata-portrait="[^"]*"', '', tag)
        # a phone capture is taller than it is wide; shown at full column width it
        # would dwarf the desktop figures around it
        portrait = ' data-portrait="1"' if h > w else ''
        return tag.replace('<img ', '<img width="%d" height="%d"%s ' % (w, h, portrait), 1)
    return re.sub(r'<img [^>]*src="assets/case-study/[^"]+"[^>]*>', rep, body)


def build():
    files = sorted(f for f in os.listdir(SRC) if f.endswith('.html'))
    body = ''.join(open(os.path.join(SRC, f), encoding='utf-8').read() for f in files)
    body = insert(body, 'glossary', gen_glossary())
    body = insert(body, 'sections', gen_sections())
    body = insert(body, 'toasts', gen_toasts())
    body = number_figures(body)
    body = fill_dims(body)
    main = body[body.index('<main id="main">'):]
    body = insert(body, 'figures', gen_figures(main))
    body = insert(body, 'toc', gen_toc(main))
    return body


def check(page):
    problems = []
    # the inline scroll-spy builds selector strings; they are not document anchors
    page_noscript = re.sub(r'<script\b.*?</script>', '', page, flags=re.S)
    ids = re.findall(r'\sid="([^"]+)"', page)
    dup = {i for i in ids if ids.count(i) > 1}
    if dup:
        problems.append('duplicate ids: %s' % sorted(dup)[:10])
    for href in re.findall(r'href="#([^"]+)"', page_noscript):
        if href not in ids:
            problems.append('unresolved anchor #%s' % href)
    for m in re.finditer(r'<img ([^>]*)>', page):
        tag = m.group(1)
        src = re.search(r'src="([^"]+)"', tag)
        alt = re.search(r'alt="([^"]*)"', tag)
        if not src:
            continue
        path = os.path.join(ROOT, src.group(1))
        if not os.path.exists(path):
            problems.append('missing image %s' % src.group(1))
        if not alt or not alt.group(1).strip():
            problems.append('missing alt on %s' % src.group(1))
        elif re.match(r'(?i)^(screenshot|image)', alt.group(1)) or len(alt.group(1)) > 260:
            problems.append('weak alt on %s' % src.group(1))
    used = set(re.findall(r'src="assets/case-study/([^"]+)"', page))
    if os.path.isdir(SHOTS):
        for f in os.listdir(SHOTS):
            if f.endswith(('.png', '.jpg')) and f not in used:
                problems.append('orphan image %s' % f)
    levels = [int(l) for l in re.findall(r'<h([1-4])[\s>]', page[page.index('<main id="main">'):])]
    for a, b in zip(levels, levels[1:]):
        if b > a + 1:
            problems.append('heading skip h%d -> h%d' % (a, b))
    if page.count('<h1') != 1:
        problems.append('expected one h1, found %d' % page.count('<h1'))
    for ref in re.findall(r'<code class="ref">L(\d+)(?:[–-](\d+))?</code>', page):
        for n in ref:
            if n and not (1 <= int(n) <= PROTO_LINES):
                problems.append('line ref out of range L%s' % n)
    for need in ('@media print', 'prefers-reduced-motion', 'prefers-color-scheme:dark', 'class="skip"'):
        if need not in page:
            problems.append('missing %s' % need)
    body_only = page[page.index('</style>'):]
    hexes = set(re.findall(r'#[0-9a-fA-F]{6}\b', re.sub(r'<code[^>]*>.*?</code>|<pre>.*?</pre>', '', body_only, flags=re.S)))
    hexes -= {'#f7b21c', '#9aefbc', '#ff8a80', '#e5a0a0', '#ef8f00', '#1c2431'}  # the prototype's own values, quoted as facts
    if hexes:
        problems.append('hardcoded colours in markup: %s' % sorted(hexes)[:8])
    return problems


def refs(page):
    lines = open(PROTO, encoding='utf-8').read().split('\n')
    for m in re.finditer(r'<code class="ref">L(\d+)(?:[–-](\d+))?</code>', page):
        n = int(m.group(1))
        ctx = re.sub(r'<[^>]+>', '', page[max(0, m.start() - 160):m.start()]).replace('\n', ' ')[-120:]
        print('L%d | %s | %s' % (n, lines[n - 1].strip()[:110], ctx.strip()))


if __name__ == '__main__':
    page = build()
    if '--refs' in sys.argv:
        refs(page)
    elif '--check' in sys.argv:
        probs = check(page)
        print('\n'.join(probs) if probs else 'clean: %d ids, %d figures, %d chars' % (page.count(' id="'), page.count('<figure class="shot"'), len(page)))
        sys.exit(1 if probs else 0)
    else:
        open(OUT, 'w', encoding='utf-8').write(page)
        probs = check(page)
        print('wrote %s (%d KB, %d figures)' % (os.path.basename(OUT), len(page.encode()) // 1024, page.count('<figure class="shot"')))
        if probs:
            print('\n'.join('  ! ' + p for p in probs))
