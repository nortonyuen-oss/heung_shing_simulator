"""Pieces of a cab front, laid on its sheet s = X(y, z) (train_kit.skin): used by the C-Train, the R-Train and the rest."""
from shapely.geometry import LineString, Point, Polygon, box as rect

import car_body as B
import train_kit as T

skin, whole, rounded = T.skin, T.whole, T.rounded
OUT = (-1, 0, 0)


def curve(knots, n=10):
    """A smooth line through the knots, from the middle outwards and up."""
    import numpy as np
    from scipy.interpolate import PchipInterpolator
    t = np.concatenate([[0], np.cumsum([((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2) ** .5 for a, b in zip(knots, knots[1:])])])
    fy, fz = (PchipInterpolator(t, [k[i] for k in knots]) for i in (0, 1))
    return [(float(fy(v)), float(fz(v))) for v in np.linspace(0, t[-1], n * len(knots))]


def profile(knots):
    """[(z, s), ...] -> how far back the front leans at a height."""
    from scipy.interpolate import PchipInterpolator
    f = PchipInterpolator(*zip(*knots))
    lo, hi = knots[0][0], knots[-1][0]
    return lambda z: float(f(min(hi, max(lo, z))))


def both(right):
    """An outline from its right half, from the middle outwards."""
    return Polygon([(-y, z) for y, z in right[::-1]] + list(right)).buffer(0)


def half(q, y0, z0, y1, z1, r):
    """A rounded rectangle on one side of the middle."""
    return rounded(min(q * y0, q * y1), z0, max(q * y0, q * y1), z1, r)


def side_of(q, y0, y1):
    return rect(min(q * y0, q * y1), -9, max(q * y0, q * y1), 9)


def joint(N, X, line, face, w=.006, d=.002, m=None):
    skin(N, m or N['shut'], line.buffer(w).intersection(face), X, d)


def glazing(N, X, outline, seal=.022, m=None):
    inner = outline.buffer(-seal)
    skin(N, N['rub'], outline.difference(inner), X, .003)
    skin(N, m or N['tint'], inner, X, -.006)


def display(N, X, outline):
    inner = outline.buffer(-.014)
    skin(N, N['rub'], outline.difference(inner), X, .003)
    skin(N, N['screen'], inner, X, -.004)


def words(N, X, m, label, y, z, w, h, d=.001):
    N['textmesh'](m, label, lambda a, b: (X(y + a, z + b) - d + .002, y + a, z + b), w, h, OUT)


def digits(N, X, m, number, y, z, pitch, h):
    for i, ch in enumerate(number):
        words(N, X, m, ch, y + (i - (len(number) - 1) / 2) * pitch, z, h * (.61 if ch == '0' else .48), h)


def badge(N, X, m, z, r):
    """The mark in white on a boss."""
    s = X(0, z)
    N['lathe'](m, (s - .003, 0, z), 0, [(.004, r), (-.004, r * .965), (-.012, r * .70), (-.015, .0005)], 40)
    skin(N, N['white'], T.roundel(0, z, r * 1.3), lambda y, z: s, .0205)


def badge_on(N, X, m, z, r, d=.014):
    """The same mark on a front that leans: its boss follows the sheet."""
    p = Point(0, z).buffer(r, quad_segs=16)
    skin(N, m, p, X, d)
    B.rim(N, m, p, lambda y, z, k: (X(y, z) - k, y, z), 0, d, False)
    skin(N, N['white'], T.roundel(0, z, r * 1.3), X, d + .003)


def bowl(N, X, g, m, lamps, deep=.05):
    """A lamp glass of outline g: its bowl, a bright rim, and round lamps [(y, z, r, material)] in it."""
    skin(N, m, g, X, -deep)
    B.rim(N, N['chrome'], g, lambda y, z, d: (X(y, z) - d, y, z), .001, -deep, True)
    skin(N, N['trim'], g.difference(g.buffer(-.012)), X, .003)
    for y, z, r, k in lamps:
        p = Point(y, z)
        skin(N, N['chrome'], p.buffer(r + .013).difference(p.buffer(r)).intersection(g), X, -.012)
        skin(N, k, p.buffer(r).intersection(g), X, -.008)


def wiper(N, X, q, foot, knee, blade, gap=.034):
    """A double-armed wiper on side q: foot and knee (y, z); the blade (y, bottom, top)."""
    g = lambda y, z, d: (X(q * y, z) - d, q * y, z)
    N['disc'](N['dark'], g(*foot, .012), 0, .026, .046, 16)
    for o in (0, gap):
        N['rod'](N['black'], g(foot[0] - o, foot[1], .044), g(knee[0] - o * .3, knee[1], .050), .009, 8)
    N['rod'](N['rub'], g(blade[0], blade[1], .022), g(blade[0], blade[2], .022), .012)
    N['disc'](N['dark'], g(*knee, .046), 0, .018, .036, 12)


def lettering(text, y, z, h, font='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'):
    """Any words as an outline (y, z) centred there, h metres tall (read from left to right by who looks at the front)."""
    import cv2
    import numpy as np
    from PIL import Image, ImageDraw, ImageFont
    f = ImageFont.truetype(font, 300)
    a, b, c, d = f.getbbox(text)
    im = Image.new('L', (c - a + 20, d - b + 20))
    ImageDraw.Draw(im).text((10 - a, 10 - b), text, font=f, fill=255)
    lines, tree = cv2.findContours(np.asarray(im), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    k = h / (d - b)
    at = lambda line: [(y + (p[0][0] - im.width / 2) * k, z - (p[0][1] - im.height / 2) * k) for p in line]
    solid = T.sh.unary_union([Polygon(at(l)).buffer(0) for l, t in zip(lines, tree[0]) if t[3] < 0 and len(l) > 3])
    holes = T.sh.unary_union([Polygon(at(l)).buffer(0) for l, t in zip(lines, tree[0]) if t[3] >= 0 and len(l) > 3])
    return solid.difference(holes).simplify(h / 200)
