"""the tram liveries laid flat: the game's first tram pictures (scripts/source-art/tramways/original) straightened out,
their windows and doors taken away, and put together as one sheet a livery, 200 px a metre.
    python make_art.py            -> hss.png, lan.png, nightday.png   (needs opencv, numpy, pillow)
sheet: nearside 0,0; offside 0,910 (1780 x 910 each); front 1790,0; rear 1790,910 (400 x 910); destination box 20,1840 (340 x 102).
on lan the portrait is cut out and set on the blank wall between the saloon's windows and a door, so that every window stays."""
import os
import sys
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, '..', '..', '..', 'scripts', 'source-art', 'tramways', 'original')
PX, W, H, TOP = 200, 1778, 890, 4.45
Z = [4.44, 4.375, 3.425, 2.64, 1.695, 0.43]
# x at the left end, px a metre, the x the levels were read at, (y, y) of every level in Z
SIDE = {'hss': ('tramStyle01', 213, 93.2, (225, 1018), [(233, 505), (262, 527), (396, 650), (532, 773), (650, 895), (806, 1040)]),
        'lan': ('tramStyle02', 400.4, 94.5, (424, 1228), [(500, 212), (533, 262), (665, 395), (777, 522), (902, 646), (1075, 822)]),
        'nightday': ('tramStyle03', 488.5, 85.8, (510, 1240), [(470, 218), (492, 247), (614, 378), (716, 468), (846, 599), (985, 742)])}
LOWER = {'hss': (0.67, 0.585), 'lan': (0.455, 0.590), 'nightday': (0.60, 0.60)}            # this height of the picture's skirt comes to that height of the tram
row = lambda z: int(round((TOP - z) * PX))
col = lambda u: int(round(u * PX))


def side(k):
    f, x0, m, (xa, xb), lv = SIDE[k]; im = cv2.imread(os.path.join(SRC, f + '.png'), cv2.IMREAD_UNCHANGED)
    U, V = np.meshgrid((np.arange(W) + .5) / PX, TOP - (np.arange(H) + .5) / PX)
    a, b = LOWER[k]; V = np.where(V < 1.65, 1.65 + (V - 1.65) * (1.65 - a) / (1.65 - b), V)
    zs = np.array(Z[::-1]); y = [np.interp(V, zs, [l[i] for l in lv[::-1]]) for i in (0, 1)]
    for i in (0, 1): y[i] = np.where(V < Z[-1], lv[-1][i] + (Z[-1] - V) * (lv[-1][i] - lv[-2][i]) / (Z[-2] - Z[-1]), y[i])
    X = x0 + m * U; Y = y[0] + (y[1] - y[0]) * (X - xa) / (xb - xa)
    return cv2.remap(im[..., :3], X.astype('f4'), Y.astype('f4'), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)


def smooth_fill(im, mask):
    """what is around the hole run smoothly across it."""
    m = mask > 0; q = 4; small = cv2.resize(im, None, fx=1 / q, fy=1 / q, interpolation=cv2.INTER_AREA).astype('f4'); ms = cv2.resize(mask, (small.shape[1], small.shape[0]), interpolation=cv2.INTER_AREA) > 0
    ms = cv2.dilate(ms.astype('u1'), np.ones((3, 3))) > 0; f = cv2.inpaint(small.clip(0, 255).astype('u1'), ms.astype('u1'), 5, cv2.INPAINT_TELEA).astype('f4')
    for _ in range(3000):
        b = cv2.blur(f, (3, 3)); f[ms] = b[ms]
    big = cv2.resize(f, (im.shape[1], im.shape[0]), interpolation=cv2.INTER_CUBIC); soft = cv2.GaussianBlur(cv2.dilate(mask, np.ones((5, 5))).astype('f4') / 255, (0, 0), 2.0)[..., None]
    noise = np.random.default_rng(3).normal(0, 1.5, im.shape[:2])[..., None]; o = im * (1 - soft) + (big + noise) * soft; o[m] = (big + noise)[m]
    return o.clip(0, 255).astype('u1')


def rect(im, *boxes):
    m = np.zeros(im.shape[:2], 'u1')
    for u0, u1, z0, z1 in boxes: m[max(0, row(z1)):max(0, row(z0)), max(0, col(u0)):col(u1)] = 255
    return m


def fold(im, box, a, b):
    """fill a hole with the strip a..b beside it, folded to and fro so that no edge shows."""
    u0, u1, z0, z1 = box; a, b = col(a), col(b); n = b - a
    x = np.arange(max(0, col(u0)), min(W, col(u1))); ref = b if col(u0) >= b - 2 else a
    t = np.abs(x - ref) % (2 * n); t = np.where(t >= n, 2 * n - 1 - t, t); sx = (b - 1 - t) if ref == b else (a + t)
    r = slice(row(z1), min(H, row(z0))); im[r, x[0]:x[-1] + 1] = im[r][:, sx]


def skirt(im, line):
    """under the picture's skirt: the sheet above it, folded down."""
    xs, ys = zip(*[(col(u), row(z)) for u, z in line]); e = np.interp(np.arange(W), xs, ys).astype(int)
    for x in range(W):
        y = np.arange(e[x], H); im[y, x] = im[2 * e[x] - 1 - y, x]


def paste(art, im, src, at, k=1.0):
    """a sparkle taken from src (u0, u1, z0, z1) and put, by its own light only, at (u, z)."""
    u0, u1, z0, z1 = src; p = art[row(z1):row(z0), col(u0):col(u1)].astype('f4'); h, w = p.shape[:2]
    edge = np.median(np.concatenate([p[0], p[-1], p[:, 0], p[:, -1]]), axis=0); yy, xx = np.mgrid[0:h, 0:w]; fade = np.clip(2.4 * (1 - np.hypot((xx - w / 2) / (w / 2), (yy - h / 2) / (h / 2))), 0, 1)[..., None]
    x, y = col(at[0]) - w // 2, row(at[1]) - h // 2; t = im[y:y + h, x:x + w].astype('f4'); im[y:y + h, x:x + w] = (t + (p - edge).clip(0) * fade * k).clip(0, 255).astype('u1')


def upper(im):
    """the band of the upper windows: from the line above it to the line below."""
    a, b = row(4.405), row(3.395); t = np.linspace(0, 1, b - a)[:, None, None]; g = lambda y: cv2.GaussianBlur(im[y - 1:y + 2].mean(0, keepdims=True).astype('f4'), (41, 1), 0)
    im[a:b] = (g(a) * (1 - t) + g(b + 1) * t).clip(0, 255).astype('u1')


# the front, read off three-times crops: crop's corner; x of the left edge, the middle, the right edge; then lines (y at x, y at x, how far the middle sags) for each height
FRONT = {'hss': (1000, 470, 0, (48, 425, 628), (110, 630), {3.42: (558, 390, 17), 2.60: (872, 702, 15), 1.655: (1228, 1053, 16), 1.165: (1448, 1262, 10), 0.70: (1602, 1412, 26)}),
         'nightday': (300, 420, 0, (68, 268, 603), (70, 560), {3.42: (436, 602, 18), 3.06: (589, 756, 22), 2.60: (714, 882, 28), 1.655: (1052, 1212, 27), 0.70: (1385, 1545, 26)}),
         'lan': (200, 450, 700, (767, 1000, 1335), (765, 1305), {3.42: (490, 658, 20), 2.60: (802, 960, 22), 1.655: (1174, 1332, 24), 0.70: (1537, 1738, 32)})}
OFF = {'hss': [('q', [(288, 565), (540, 490), (540, 660), (288, 742)]), ('c', 432, 1422, 70), ('c', 150, 1460, 38), ('c', 152, 1540, 38), ('c', 625, 1303, 34), ('c', 627, 1378, 36)],
       'nightday': [('q', [(160, 640), (396, 716), (396, 830), (160, 750)]), ('c', 258, 1337, 74), ('c', 80, 1262, 38), ('c', 78, 1330, 40), ('c', 518, 1417, 40), ('c', 515, 1487, 42)],
       'lan': [('q', [(845, 566), (1226, 672), (1226, 880), (845, 772)]), ('c', 968, 1512, 82), ('c', 773, 1418, 46), ('c', 771, 1498, 50), ('c', 1245, 1607, 38), ('c', 1243, 1682, 38)]}
CROWN = {'hss': (78, 58, 24), 'lan': (170, 62, 232), 'nightday': (212, 152, 30)}


def front(k):
    ox, oy, sh, (xl, xm, xr), (xa, xb), lines = FRONT[k]; im = cv2.imread(os.path.join(SRC, SIDE[k][0] + '.png'))[..., :3]
    big = cv2.resize(im[oy:oy + 640, ox:ox + 300], None, fx=3, fy=3, interpolation=cv2.INTER_CUBIC); m = np.zeros(big.shape[:2], 'u1')
    for o in OFF[k]:
        if o[0] == 'c': cv2.circle(m, (o[1] - sh, o[2]), o[3], 255, -1)
        else: cv2.fillPoly(m, [np.array([(x - sh, y) for x, y in o[1]])], 255)
    clean = smooth_fill(big, m); y = (np.arange(400) + .5) / PX - 1; c = np.polyfit([-.99, 0, .99], [xl, xm, xr], 2); X = np.polyval(c, y.clip(-.985, .985))
    out = np.zeros((H, 400, 3), 'u1'); zs = sorted(lines)

    def get(z0, z1, src):
        r = np.arange(row(z1), row(z0)); z = TOP - (r + .5) / PX
        ya, yb, yc = [np.interp(z, zs, [lines[q][i] for q in zs]) for i in (0, 1, 2)]; w = (X - xa) / (xb - xa); YY = ya[:, None] + (yb - ya)[:, None] * w[None] + yc[:, None] * (1 - (2 * w - 1) ** 2)[None]
        return r, cv2.remap(src, np.repeat((X - sh)[None], len(r), 0).astype('f4'), YY.astype('f4'), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    bands = [get(2.62, 3.41, clean), get(0.71, 1.63, clean)]
    for r, p in bands: out[r[0]:r[-1] + 1] = p
    line = lambda p: cv2.GaussianBlur(p.mean(0, keepdims=True).astype('f4'), (61, 1), 0)
    a, b = bands; t0, t1 = b[0][0], a[0][-1] + 1; t = np.linspace(0, 1, t0 - t1)[:, None, None]; out[t1:t0] = line(a[1][-12:-6]) * (1 - t) + line(b[1][6:12]) * t
    e = a[0][0]; t = np.linspace(0, 1, e)[:, None, None]; out[:e] = np.array(CROWN[k], 'f4') * (1 - t) + line(a[1][6:12]) * t
    out[b[0][-1] + 1:] = b[1][-1:]
    if k == 'nightday':                                          # the shore and the waves go on where the lamps were
        ink = {n: tuple(float(v) for v in np.median(out[y - 2:y + 3, x - 2:x + 3].reshape(-1, 3), 0)) for n, x, y in (('sea', 268, 662), ('gold', 95, 681), ('teal', 215, 728), ('town', 262, 625))}
        for cx, cy, rr, lines_ in ((188, 683, 63, [((120, 640), (252, 646), 'sea'), ((120, 672), (252, 672), 'gold'), ((120, 692), (252, 694), 'teal')]), (28, 690, 44, [((0, 640), (80, 648), 'sea'), ((0, 650), (80, 668), 'gold'), ((0, 672), (80, 694), 'teal')])):
            art = out.copy()
            for (x0, y0), (x1, y1), n in lines_: cv2.fillPoly(art, [np.array([(x0 - 20, y0), (x1 + 20, y1), (x1 + 20, 800), (x0 - 20, 800)])], ink[n], cv2.LINE_AA)
            if cx == 188: [cv2.rectangle(art, (x, y), (x + 11, 648), ink['town'], -1) for x, y in ((136, 628), (152, 634), (168, 622), (184, 630), (200, 634), (216, 626), (231, 632))]
            disc = np.zeros((H, 400), 'f4'); cv2.circle(disc, (cx, cy), rr, 1.0, -1); disc = cv2.GaussianBlur(disc, (0, 0), 1.2)[..., None]; out = (out * (1 - disc) + art * disc).astype('u1')
    return out


def blind(lines, ink, ground):
    """the destination box: 340 x 102."""
    im = Image.new('RGB', (340, 102), ground); d = ImageDraw.Draw(im)
    for text, size, face, xy in lines: d.text(xy, text, font=ImageFont.truetype(face, size), fill=ink, anchor='mm')
    return np.ascontiguousarray(np.array(im)[..., ::-1])


def portrait(a):
    """the portrait cut out of the picture: its pixels, how much of each is his, and where it was on the sheet."""
    y0, x0 = row(3.415), col(3.0); p = a[y0:row(1.0), x0:col(7.86)]; k = 1.8
    P = lambda pts: [(np.array(pts) / k).astype(int)]
    out = [(690, 95), (780, 40), (1000, 8), (1200, 20), (1330, 85), (1440, 170), (1495, 290), (1475, 385), (1410, 405), (1500, 480), (1600, 600), (1660, 645), (1745, 750), (1745, 822), (1480, 846), (1400, 725), (1390, 675), (1470, 645), (1340, 545), (1280, 560), (1235, 640), (1150, 590), (1110, 540),
           (1085, 575), (1150, 640), (1260, 700), (1150, 712), (1010, 726), (900, 704), (760, 694), (640, 662), (540, 650), (380, 650), (40, 640), (110, 480), (230, 400), (400, 395), (560, 395), (690, 355), (740, 370), (700, 180)]
    sure = [(780, 90), (1000, 40), (1200, 60), (1330, 130), (1440, 290), (1340, 370), (1390, 440), (1560, 610), (1640, 690), (1700, 790), (1500, 810), (1440, 730), (1560, 670), (1350, 520), (1240, 500), (1200, 510), (1080, 540), (1000, 690), (900, 670), (640, 630), (100, 610), (240, 430), (560, 430), (690, 390), (790, 400), (760, 200)]
    m = np.zeros(p.shape[:2], 'u1'); cv2.fillPoly(m, P(out), cv2.GC_PR_FGD); cv2.fillPoly(m, P(sure), cv2.GC_FGD); m[(m == 0)] = cv2.GC_BGD
    cv2.grabCut(p, m, None, np.zeros((1, 65)), np.zeros((1, 65)), 4, cv2.GC_INIT_WITH_MASK); on = np.isin(m, (1, 3)).astype('u1') * 255
    n, lab, st, _ = cv2.connectedComponentsWithStats(on); on = (lab == 1 + np.argmax(st[1:, 4])).astype('u1') * 255
    x = np.arange(p.shape[1]) * k; base = np.interp(x, [0, 540, 760, 1010, 1260, 1390, 1400, 1800], [625, 625, 670, 705, 690, 690, 900, 900]) / k       # fading out at the foot, as it did
    fa = cv2.GaussianBlur(on.astype('f4') / 255, (0, 0), 0.9) * np.clip((base[None] - np.arange(p.shape[0])[:, None]) / 22 + .5, 0, 1)
    was = np.zeros(a.shape[:2], 'u1'); area = np.zeros(p.shape[:2], 'u1'); cv2.fillPoly(area, P(out), 255); area = cv2.bitwise_or(cv2.dilate(area, np.ones((15, 15))), cv2.fillPoly(np.zeros(p.shape[:2], 'u1'), P([(1100, 540), (1240, 620), (1330, 520), (1520, 660), (1440, 790), (1470, 869), (1410, 869), (1410, 815), (1350, 795), (1225, 808), (1205, 740), (1120, 712)]), 255))
    was[y0:y0 + p.shape[0], x0:x0 + p.shape[1]] = area; return p.copy(), fa, was


def put(b, p, fa, u, z, sx, sy, door):
    size = (int(p.shape[1] * sx), int(p.shape[0] * sy)); f = cv2.resize(fa.astype('f4'), size, interpolation=cv2.INTER_AREA)[..., None]; t = cv2.resize(p, size, interpolation=cv2.INTER_AREA)
    y, x = row(z), col(u); f = f.copy(); f[row(2.60) - y:, col(door) - x:] = 0; f[row(2.02) - y:, col(door) - 24 - x:] = 0; q = b[y:y + size[1], x:x + size[0]]; h, w = q.shape[:2]; q[:] = q * (1 - f[:h, :w]) + t[:h, :w] * f[:h, :w]


def heart(im, x, y, r, c):
    t = np.linspace(0, 2 * np.pi, 60); p = np.stack([x + r * 16 * np.sin(t) ** 3 / 16, y - r * (13 * np.cos(t) - 5 * np.cos(2 * t) - 2 * np.cos(3 * t) - np.cos(4 * t)) / 16], 1)
    cv2.fillPoly(im, [(p * 16).astype(int)], c, cv2.LINE_AA, 4)


def make(k):
    a = side(k); upper(a)
    if k == 'hss':
        skirt(a, [(0, 0.345), (1.28, 0.345), (1.62, 0.63), (6.48, 0.63), (6.85, 0.345), (8.89, 0.325)])
        fold(a, (8.58, 8.89, 2.66, 3.40), 8.30, 8.58); fold(a, (8.58, 8.89, 0, 1.62), 8.18, 8.58)          # round the corner: the front's own art is on the front
        fold(a, (0, 1.04, 0, 2.70), 1.05, 1.70)                                       # the rear platform: the old flats go on
        fold(a, (1.72, 2.42, 1.635, 2.655), 1.05, 1.715); g = smooth_fill(a, rect(a, (1.90, 6.31, 1.635, 2.655))); f = np.clip((np.arange(W) - col(1.92)) / 95, 0, 1)[None, :, None]
        q = slice(row(2.67), row(1.62)); a[q] = (a[q] * (1 - f) + g[q] * f).astype('u1')
        up = 30; sky = a[row(1.92) + up:H, col(5.15):col(6.33)].copy(); fold(a, (7.10, 8.89, 1.58, 2.66), 6.87, 7.09)      # the front door: more flats above, more harbour below
        h, w = sky.shape[:2]; f = np.clip(np.minimum(np.arange(w) / 36, np.arange(w)[::-1] / 70), 0, 1)[None, :, None] * np.clip(np.arange(h) / 60, 0, 1)[:, None, None]
        x = col(7.02); n = col(8.17) - col(7.09); a[row(1.60):H, col(7.09):col(8.17)] = a[row(1.60):H, col(8.19)][:, None]; t = a[row(1.92):H - up, x:x + w]; t[:] = t * (1 - f) + sky * f
        a = smooth_fill(a, rect(a, (0.02, 0.24, 2.74, 2.93)))                          # the first picture's side lamp
        box = blind([], (0, 0, 0), (26, 24, 23)); pair = (a, a)
    elif k == 'nightday':
        fold(a, (8.70, 8.89, 0, 4.45), 8.45, 8.70); fold(a, (0, 0.27, 0, 0.98), 0.28, 0.70)                 # round the corners
        fold(a, (7.76, 8.89, 0, 2.66), 7.14, 7.77); fold(a, (7.76, 8.89, 1.12, 1.56), 7.58, 7.77); fold(a, (0.69, 1.725, 0, 1.46), 1.735, 1.86)           # the doors
        skirt(a, [(0, 0.47), (1.95, 0.47), (2.35, 0.65), (7.00, 0.64), (7.40, 0.47), (8.89, 0.47)])
        fold(a, (5.60, 7.13, 1.545, 2.62), 7.14, 7.77); a = smooth_fill(a, rect(a, (0.69, 1.725, 1.45, 2.665), (0.18, 0.70, 1.75, 2.66), (8.55, 8.89, 2.63, 2.88)))
        a[row(2.655):row(1.545), col(2.49):col(5.60)] = np.linspace(1, 0, row(1.545) - row(2.655))[:, None, None] * np.array((190, 104, 8)) + np.linspace(0, 1, row(1.545) - row(2.655))[:, None, None] * np.array((244, 222, 170))      # sky
        box = blind([], (0, 0, 0), (26, 24, 23)); pair = (a, a)
    else:
        fold(a, (8.72, 8.89, 0, 2.64), 8.45, 8.72); fold(a, (0, 0.27, 0, 0.98), 0.28, 0.70)                 # round the corners
        skirt(a, [(0, 0.555), (1.95, 0.555), (2.25, 0.65), (3.05, 0.63), (7.00, 0.62), (7.35, 0.555), (8.89, 0.555)])
        face, fa, was = portrait(a); s = [(0.72, 1.02, 3.05, 3.35), (4.45, 4.80, 2.86, 3.20), (3.55, 3.95, 2.95, 3.35)]; src = a.copy()
        hole = cv2.bitwise_or(was, rect(a, (2.52, 4.86, 1.66, 2.67), (0.72, 1.715, 0, 2.70), (0.20, 0.66, 1.80, 2.68), (7.79, 8.89, 0, 2.665), (8.62, 8.89, 2.74, 2.93)))
        hole[row(1.95):row(1.62), col(1.70):col(2.54)] = 0; hole[row(1.79):row(1.62), col(1.70):col(2.66)] = 0                                 # (the L of the title and its crown stay)
        a = smooth_fill(a, hole)
        wish = a[row(3.39):row(2.70), col(7.03):col(8.86)].copy(); fold(a, (4.80, 8.89, 2.66, 3.41), 3.55, 4.80)
        a = [a.copy(), a.copy()]
        for i, b in enumerate(a):                                                    # nearside, offside: the portrait stands on the blank wall behind (before) the saloon's windows
            put(b, face, fa, 4.975 + (0 if i == 0 else 0.385), 3.385, 0.61, 0.82, (7.425, 7.815)[i])      # (nothing of the sleeve on the door)
            u0, w = ((7.31, 1.38), (3.95, 1.64))[i]; t = cv2.resize(wish, (col(w), int(wish.shape[0] * (0.9 if i == 0 else 1))), interpolation=cv2.INTER_AREA); h, n = t.shape[:2]
            y = row(3.045) - h // 2; f = np.clip(np.minimum(np.minimum(np.arange(n), np.arange(n)[::-1])[None], np.minimum(np.arange(h), np.arange(h)[::-1])[:, None]) / 14, 0, 1)[..., None]; q = b[y:y + h, col(u0):col(u0) + n]; q[:] = q * (1 - f) + t * f
            for j, (at, z) in enumerate([((1.30, 2.10), .9), ((1.05, 1.25), 1), ((1.52, 0.80), .8), ((8.10, 1.45), 1), ((8.42, 0.85), .8), ((0.45, 2.30), .7), ((2.75 if i else 2.25, 2.33), .8)]):
                paste(src, b, s[j % 3], at, z)
        pair = a
        serif = '/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc'; serif = serif if os.path.exists(serif) else FONT
        box = blind([('Lan 生日快樂', 44, serif, (170, 49))], (250, 236, 205), (118, 10, 46)); [heart(box, x, 50, 14, (150, 214, 246)) for x in (28, 312)]
    f = front(k); rear = f.copy()
    sheet = np.zeros((1960, 2200, 3), 'u1')
    for y, e, a in ((0, f, pair[0]), (910, rear, pair[1])):
        sheet[y:y + H, :W] = a; sheet[y + H:y + 910, :W, :3] = a[-1:]; sheet[y:y + H, W:1784, :3] = a[:, -1:]; sheet[y:y + H, 1784:1790, :3] = e[:, :1]
        sheet[y:y + H, 1790:2190, :3] = e; sheet[y:y + H, 2190:, :3] = e[:, -1:]; sheet[y + H:y + 910, 1784:, :3] = 60
    sheet[1840:1942, 20:360, :3] = box
    cv2.imwrite(os.path.join(HERE, k + '.png'), sheet[..., :3], [cv2.IMWRITE_PNG_COMPRESSION, 9])
    return sheet


FONT = next((os.path.join(d, f) for d, _, fs in os.walk('/usr/share/fonts') for f in sorted(fs) if 'CJK' in f and 'Bold' in f), None) or next(os.path.join(d, f) for d, _, fs in os.walk('/usr/share/fonts') for f in fs if f.endswith('.ttc'))
if __name__ == '__main__':
    for k in sys.argv[1:] or SIDE: make(k)
