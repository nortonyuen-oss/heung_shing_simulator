"""The flag of Heung Shing, drawn as shapes: python flag.py [OUT_DIR]   writes each design as .svg and as a 1536 x 1024 .png.

Two by three. Only the town's own marks: harbour blue, the round 香 badge, the two waves, the incense tree's flower. README.md says what each stands for."""
import math
import os
import sys

from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__)); FONT = os.path.join(HERE, '..', '..', 'vehicle-models-draft', 'kit', 'fonts', 'sign-running.ttf')
W, H = 1536, 1024
BLUE, SEA, WHITE, GOLD = '#14479c', '#0c3178', '#f6f4ec', '#f0b62e'


def glyph(ch, cx, cy, size):
    """a character's outline as rings of points, its ink centred on cx, cy and size high."""
    f = TTFont(FONT); gs = f.getGlyphSet(); pen = DecomposingRecordingPen(gs); gs[f.getBestCmap()[ord(ch)]].draw(pen); rings, cur, at = [], [], None
    for op, a in pen.value:
        if op == 'moveTo': cur = [a[0]]; at = a[0]
        elif op == 'lineTo': cur.append(a[0]); at = a[0]
        elif op == 'qCurveTo':
            pts = list(a)
            for i in range(len(pts) - 1):
                c = pts[i]; e = pts[i + 1] if i == len(pts) - 2 else ((pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2)
                cur += [((1 - t) ** 2 * at[0] + 2 * t * (1 - t) * c[0] + t * t * e[0], (1 - t) ** 2 * at[1] + 2 * t * (1 - t) * c[1] + t * t * e[1]) for t in (.25, .5, .75, 1)]; at = e
        elif op == 'curveTo': b, c, e = a; cur += [tuple((1 - t) ** 3 * at[k] + 3 * t * (1 - t) ** 2 * b[k] + 3 * t * t * (1 - t) * c[k] + t ** 3 * e[k] for k in (0, 1)) for t in (.2, .4, .6, .8, 1)]; at = e
        elif op in ('closePath', 'endPath'): rings.append(cur)
    xs, ys = [p[0] for r in rings for p in r], [p[1] for r in rings for p in r]; k = size / (max(ys) - min(ys)); mx, my = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    return [[(cx + (x - mx) * k, cy - (y - my) * k) for x, y in r] for r in rings]


disc = lambda x, y, r, n=96: [(x + r * math.cos(2 * math.pi * k / n), y + r * math.sin(2 * math.pi * k / n)) for k in range(n)]


def wave(y, thick, rise=34, period=512, phase=0.0):
    """a band right across the flag."""
    f = lambda x: y + rise * math.sin(2 * math.pi * x / period + phase); xs = range(0, W + 1, 16)
    return [(x, f(x)) for x in xs] + [(x, f(x) + thick) for x in reversed(xs)]


def petal(cx, cy, r, a, w):
    """one broad petal with a pointed tip, as the incense tree's small flower has."""
    c, s = math.cos(a), math.sin(a); side = [(r * (.16 + .84 * t), w * r * math.sin(math.pi * t ** .8) ** 1.25) for t in [k / 24 for k in range(25)]]
    return [(cx + u * c - v * s, cy + u * s + v * c) for u, v in side + [(u, -v) for u, v in reversed(side)]]


def badge(x, y, r): return [(GOLD, [disc(x, y, r)]), (WHITE, [disc(x, y, r * .91)]), (BLUE, glyph('香', x, y - r * .01, r * 1.48))]


def harbour(): return [(BLUE, [[(0, 0), (W, 0), (W, H), (0, H)]]), (SEA, [wave(790, 400)]), (WHITE, [wave(770, 46)]), (WHITE, [wave(896, 34)]), *badge(W / 2, 400, 300)]


def incense():
    f = [(BLUE, [[(0, 0), (W, 0), (W, H), (0, H)]]), (GOLD, [[(0, 860), (W, 860), (W, 912), (0, 912)]])]; x, y = W / 2, 430
    f += [(WHITE, [petal(x, y, 330, math.radians(-90 + 72 * k), .36)]) for k in range(5)]; f += [(BLUE, [petal(x, y, 200, math.radians(-90 + 72 * k), .05)]) for k in range(5)]
    return f + [(GOLD, [disc(x + 120 * math.cos(math.radians(-54 + 72 * k)), y + 120 * math.sin(math.radians(-54 + 72 * k)), 24, 24) for k in range(5)]), (GOLD, [disc(x, y, 58)])]


def sunrise():
    """the sun behind the hill that looks like a lion, over the harbour."""
    ridge = [(0, 730), (180, 704), (330, 660), (440, 600), (505, 540), (540, 470), (566, 392), (600, 352), (668, 330), (742, 338), (790, 366), (806, 410), (796, 446), (850, 462), (930, 458), (1020, 470), (1110, 500), (1180, 548), (1236, 604), (1330, 656), (1440, 690), (W, 706), (W, 800), (0, 800)]
    return [(BLUE, [[(0, 0), (W, 0), (W, H), (0, H)]]), (GOLD, [disc(W / 2 + 190, 380, 230)]), (WHITE, [ridge]), (SEA, [wave(760, 400)]), (WHITE, [wave(860, 40)])]


FLAGS = {'A': harbour, 'B': incense, 'C': sunrise}


def save(shapes, path):
    """the same shapes as vectors and, drawn four times over and reduced, as pixels; holes by even-odd."""
    with open(path + '.svg', 'w') as f: f.write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}">\n' + ''.join(f'<path fill="{c}" fill-rule="evenodd" d="' + ''.join('M' + 'L'.join(f'{x:.1f} {y:.1f}' for x, y in r) + 'Z' for r in rings) + '"/>\n' for c, rings in shapes) + '</svg>\n')
    k = 3; im = Image.new('RGB', (W * k, H * k)); from PIL import ImageChops
    for c, rings in shapes:
        m = Image.new('1', im.size)
        for r in rings: q = Image.new('1', im.size); ImageDraw.Draw(q).polygon([(x * k, y * k) for x, y in r], fill=1); m = ImageChops.logical_xor(m, q)
        im.paste(c, (0, 0), m)
    im = im.resize((W, H), Image.LANCZOS); im.save(path + '.png', optimize=True); return im


if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else HERE
    for n, f in FLAGS.items(): save(f(), os.path.join(out, f'flag-{n}'))
