# Builds public/lab/trail/trail.woff2 from src/lib/trail/glyphs.json (five
# columns a glyph, bit 0 at the top, seven rows and a descender). The canvas
# text is drawn from the same file, so the page has one alphabet.
#   uv run --with fonttools --with brotli scripts/trail/font.py
import json, pathlib
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

root = pathlib.Path(__file__).resolve().parents[2]
glyphs = json.loads((root / 'src/lib/trail/glyphs.json').read_text())
P, ADV, EM = 128, 6, 8


def outline(cols):
    """The edges of the lit pixels, joined into closed loops (no seams between pixels)."""
    on = {(x, 6 - y) for x, c in enumerate(cols) for y in range(8) if c >> y & 1}
    edges = {}
    for x, y in on:  # clockwise, so filled
        for a, b, n in (((x, y), (x, y + 1), (x - 1, y)), ((x, y + 1), (x + 1, y + 1), (x, y + 1)),
                        ((x + 1, y + 1), (x + 1, y), (x + 1, y)), ((x + 1, y), (x, y), (x, y - 1))):
            if n not in on:
                edges.setdefault(a, []).append(b)
    loops = []
    while edges:
        start = next(iter(edges))
        loop, at, came = [start], start, None
        while True:
            outs = edges[at]
            # at a corner two pixels share, turn right so they stay two shapes
            i = 0
            if len(outs) > 1 and came:
                right = (came[1], -came[0])
                i = next((k for k, o in enumerate(outs) if (o[0] - at[0], o[1] - at[1]) == right), 0)
            to = outs.pop(i)
            if not outs:
                del edges[at]
            came = (to[0] - at[0], to[1] - at[1])
            if to == start:
                break
            loop.append(to)
            at = to
        loops.append([p for k, p in enumerate(loop) if not (
            (loop[k - 1][0] == p[0] == loop[(k + 1) % len(loop)][0]) or (loop[k - 1][1] == p[1] == loop[(k + 1) % len(loop)][1]))])
    return loops


names, cmap, table, metrics = ['.notdef'], {}, {}, {}
for ch, cols in {'.notdef': [127, 65, 65, 65, 127], **glyphs}.items():
    name = ch if ch == '.notdef' else f'u{ord(ch):04X}'
    pen = TTGlyphPen(None)
    for loop in outline(cols):
        pen.moveTo((loop[0][0] * P, loop[0][1] * P))
        for x, y in loop[1:]:
            pen.lineTo((x * P, y * P))
        pen.closePath()
    table[name], metrics[name] = pen.glyph(), (ADV * P, 0)
    if ch != '.notdef':
        names.append(name)
        cmap[ord(ch)] = name

fb = FontBuilder(EM * P, isTTF=True)
fb.setupGlyphOrder(names)
fb.setupCharacterMap(cmap)
fb.setupGlyf(table)
fb.setupHorizontalMetrics({n: (w, table[n].xMin if table[n].numberOfContours else 0) for n, (w, _) in metrics.items()})
fb.setupHorizontalHeader(ascent=7 * P, descent=-P)
fb.setupNameTable({'familyName': 'Trail', 'styleName': 'Regular'})
fb.setupOS2(sTypoAscender=7 * P, sTypoDescender=-P, sTypoLineGap=0, usWinAscent=7 * P, usWinDescent=P, sxHeight=5 * P, sCapHeight=7 * P)
fb.setupPost(isFixedPitch=1)
fb.font.flavor = 'woff2'
out = root / 'public/lab/trail/trail.woff2'
fb.save(out)
print(out, out.stat().st_size, 'bytes,', len(names), 'glyphs')
