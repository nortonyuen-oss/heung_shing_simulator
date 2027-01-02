"""港澳碼頭 the Macau Ferry Terminal: the sea half of Shun Tak Centre. Two piers, the terminal with its roof helipad, the office tower.

python ferry.py [--look grey] [--out DIR] [--only view,view] [--samples 40] [--scale 1] [--save]

Metres, the same X and Y as shuntak.py (the podium's sea wall is y = -5), but Z from the water: the street and both quays are at 3."""
import math
import random
import sys

import shuntak as T
import looks
import boat_kit as B
import vehicle_kit as K
from ship_kit import Batch, Face
from mathutils import Vector as V

Q = 3.3                                                     # the quays
IN, OUT = (-22.0, 212.0, -105.0, -61.0), (-22.0, 214.0, -194.5, -156.0)   # x, x, y, y of the inner and the outer pier
HX0, HX1, HY0, HY1 = 18.2, 175.6, -100.5, -65.5            # the terminal
GAP = 47.0, 88.0                                            # where its front stands back, black
PAD = 17.2, 131.0, -97.0, -62.8, 36.0                       # the helipad: x, x, y, y and its top
OX0, OX1, OY0, OY1, ROOF = -3.0, 205.0, -184.0, -166.5, 11.3    # the long hall on the outer pier

DAY = {**T.DAY, 'quay': ((.34, .32, .29), .9), 'pile': ((.22, .21, .19), .9), 'blue': ((.03, .18, .48), .5), 'green': ((.02, .24, .15), .5), 'brown': ((.26, .10, .075), .7), 'yellow': ((.72, .46, .02), .5), 'pad': ((.06, .17, .12), .85),
       'mark': ((.75, .75, .70), .7), 'ring': ((.75, .62, .05), .7), 'black': ((.016, .018, .022), .25), 'pane': ((.05, .085, .12), .12), 'pane2': ((.07, .115, .155), .12), 'pane3': ((.03, .055, .08), .12), 'vault': ((.16, .30, .27), .25), 'rail': ((.07, .20, .42), .5), 'grid': ((.36, .38, .38), .6)}

DAY.update({f'{n}_{k}': DAY[n] for n in ('pane', 'pane2', 'pane3') for k in looks.LIT})


def side(b, s, x, y):
    """a wall facing one way: n, s, e, w. u runs along X or Y as it is, or against it where the wall is read from the other side."""
    return Face(b, *{'n': ((0, y, 0), (1, 0, 0), (0, -1, 0)), 's': ((0, y, 0), (-1, 0, 0), (0, 1, 0)), 'e': ((x, 0, 0), (0, -1, 0), (-1, 0, 0)), 'w': ((x, 0, 0), (0, 1, 0), (1, 0, 0))}[s])


class Slant(Face):
    """a wall at any angle to the axes."""
    def box(self, mat, u0, u1, v0, v1, d0, d1): self.plate(mat, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)], d0, d1)


def quay(b, x0, x1, y0, y1, nose):
    """a pier on piles, its two ends cut to a blunt point; fenders along both sides."""
    my = (y0 + y1) / 2; w = (y1 - y0) * .26
    ring = [(x0, my - w), (x0 + nose * .45, y0 + 2), (x0 + nose, y0), (x1 - nose, y0), (x1 - nose * .45, y0 + 2), (x1, my - w), (x1, my + w), (x1 - nose, y1), (x0 + nose, y1), (x0, my + w)]
    b.plate('quay', [(x, y, Q - 1.6) for x, y in ring], (0, 0, 1.6)); b.plate('pile', [(x * .995 + .45, y * .995 - .45, .35) for x, y in ring], (0, 0, 1.5))
    for (ax, ay), (bx, by) in zip(ring, ring[1:] + ring[:1]):
        n = max(1, round(math.hypot(bx - ax, by - ay) / 5.5))
        for k in range(n): t = k / n; b.tube('pile', [(ax + (bx - ax) * t, ay + (by - ay) * t, -1.5), (ax + (bx - ax) * t, ay + (by - ay) * t, Q + .15)], .32, 6)
    return ring


def mast(b, x, y, z=Q, h=17):
    b.tube('white', [(x, y, z), (x, y, z + h)], [.28, .16], 8); b.box('steel', (x - 1.1, y - .9, z + h), (x + 1.1, y + .9, z + h + .35))


def gangway(b, x, y, s, L=24):
    """the covered way along the quay and the yellow frames that swing the gangplanks out. s: +1 when the sea is toward +y."""
    b.box('yellow', (x, y - 1.3, Q + 3.5), (x + L, y + 1.3, Q + 3.85)); b.box('yellow', (x + .2, y - .7, Q + 3.85), (x + L - .2, y + .7, Q + 4.15))
    for k in range(7):
        u = x + .4 + k * (L - .8) / 6
        for d in (-1.1, 1.1): b.tube('yellow', [(u, y + d, Q), (u, y + d, Q + 3.6)], .13, 6)
    for u in (x + L * .3, x + L * .7):
        for d in (-1.7, 1.7): b.tube('yellow', [(u + d, y + s * 2.8, Q), (u + d, y + s * 2.8, Q + 6.4)], .20, 6)
        b.box('yellow', (u - 2.0, y + s * 2.55, Q + 6.2), (u + 2.0, y + s * 3.05, Q + 6.7)); b.box('steel', (u - .9, min(y + s * 1.2, y + s * 5.2), Q + 1.0), (u + .9, max(y + s * 1.2, y + s * 5.2), Q + 1.2))


def terminal(b):
    lo, hi = 13.9, 21.1                                    # the grey belt with the round windows
    b.box('dark', (HX0 + 5, HY0 + 7, Q), (HX1 - 5, HY1 - 4, lo)); b.box('white', (HX0 + 2.9, HY0 + .3, 10.7), (HX1 - 4.6, HY1 - .3, 11.5)); b.box('brown', (HX0 + 2.9, HY0 + 2.2, 11.45), (HX1 - 4.6, HY1 - 2.2, lo + .05))
    b.box('deck', (HX0 + .3, HY0 + .3, hi - .9), (HX1 - .3, HY1 - .3, hi - .35)); b.box('dark', (HX0 + 1.2, HY0 + 1.2, lo), (HX1 - 1.2, HY1 - 1.2, hi - .9)); b.box('para', (HX0 + .1, HY0 + .1, lo + .1), (HX1 - .1, HY1 - .1, lo + .5))
    f = side(b, 'n', 0, HY0); T.panels(f, HX0, GAP[0], lo, hi); T.panels(f, GAP[1], HX1, lo, hi)
    for x in (94.6, 100.1, 105.7, 111.3, 134.1, 139.7, 167.8): T.port(f, x, 17.3, 2.0)
    f = side(b, 'n', 0, HY0 + 2.2)
    for k in range(40): T.port(f, HX0 + 6 + 3.6 * k, 12.7, .42)
    # the ends: a brown wall with little portholes between two white bands
    for s, x, a, c in (('e', HX0 - .05, -HY1, -HY0), ('w', HX1 + .05, HY0, HY1)):
        f = side(b, s, x, 0); u0, u1 = min(a, c) + .05, max(a, c) - .05; f.box('white', u0, u1, lo - .03, lo + 1.5, -.6, .1); f.box('white', u0, u1, hi - 1.5, hi + .03, -.6, .1); f.box('brown', u0, u1, lo + 1.5, hi - 1.5, -1.6, -.9)
        for k in range(17): T.port(Face(b, f.p(0, 0, -.95), f.r, f.n), u0 + 3.0 + k * (u1 - u0 - 6.0) / 16, lo + 3.7, .55)
    f = side(b, 's', 0, HY1); T.panels(f, -GAP[0], -HX0, lo, hi); T.panels(f, -HX1, -GAP[1], lo, hi)
    for x in (100.1, 111.3, 134.1, 150.0, 167.8): T.port(f, -x, 17.3, 2.0)
    # the ground floor: blue columns, brown waiting rooms, offices
    for k in range(15):
        x = HX0 + 6 + 10.4 * k
        for y in (HY0 + 2.2, HY0 + 12, HY1 - 2.2): b.tube('blue', [(x, y, Q), (x, y, 10.8)], .62, 12)
    for x0, x1, m in ((60, 84, 'white'), (92, 108, 'brown'), (111, 124, 'brown'), (146, 158, 'white'), (28, 40, 'white')):
        b.box(m, (x0, HY0 + 3.6, Q), (x1, HY0 + 7.4, Q + 4.0)); b.box('white', (x0 - .5, HY0 + 2.9, Q + 4.0), (x1 + .5, HY0 + 7.6, Q + 4.5)); side(b, 'n', 0, HY0 + 3.6).box('smoke', x0 + 1, x1 - 1, Q + 1.3, Q + 2.9, -.1, .06)
        b.box(m, (x0, HY1 - 7.4, Q), (x1, HY1 - 3.6, Q + 4.0)); b.box('white', (x0 - .5, HY1 - 7.6, Q + 4.0), (x1 + .5, HY1 - 2.9, Q + 4.5)); side(b, 's', 0, HY1 - 3.6).box('smoke', -x1 + 1, -x0 - 1, Q + 1.3, Q + 2.9, -.1, .06)
    # the storey on its roof, set back: brown rooms under a white parapet with a blue rail; its front steps out round the pavilion
    top = 27.5
    for pts in ([(21.5, -97.5), (47.5, -97.5), (47.5, -67.5), (21.5, -67.5)], [(97, -96.5), (128, -96.5), (131, -98.2), (143, -98.2), (146, -96.5), (169.5, -96.5), (169.5, -67.5), (97, -67.5)]):
        cx, cy = (sum(p[i] for p in pts) / len(pts) for i in (0, 1)); small = [(x + (1.2 if x < cx else -1.2), y + (1.2 if y < cy else -1.2)) for x, y in pts]
        b.plate('brown', [(x, y, hi - .4) for x, y in small], (0, 0, 4.2)); b.plate('white', [(x, y, 24.6) for x, y in pts], (0, 0, top - 25.45)); b.plate('deck', [(x, y, top - .85) for x, y in small], (0, 0, .25))
        for (ax, ay), (bx, by) in zip(pts, pts[1:] + pts[:1]):
            L = math.hypot(bx - ax, by - ay); u = V((bx - ax, by - ay, 0)) / L; f = Slant(b, (ax, ay, 0), u, (u.y, -u.x, 0)); f.box('white', .01, L - .01, top - .85, top, -.3, .01); f.box('rail', .05, L - .05, top + .75, top + .9, -.25, -.12); f.box('rail', .05, L - .05, top, top + .12, -.26, -.10)
            for k in range(round(L / 2) + 1): f.box('rail', min(.1 + 2 * k, L - .2), min(.2 + 2 * k, L - .1), top, top + .8, -.24, -.13)
    # the black lift and plant tower in the middle, where a name is written to the harbour
    b.box('black', (50, -91.5, Q), (90.5, -74, PAD[4] - 1.9)); b.box('black', (GAP[0] + .2, HY0 + 6, 11.4), (GAP[1] - .2, HY1 - 1.4, hi - .2)); b.box('black', (50.5, -96.2, 26.5), (71, -91.6, 34.4)); b.box('black', (47.6, -97, hi - .3), (51.4, -91, 34.4)); [b.tube('white', [(x, -95.6, hi - .5), (x, -95.6, 26.6)], .48, 12) for x in (58, 69.5)]; b.box('white', (76, -92.2, 21), (86, -90, 24.6))
    # the eight-sided pavilion
    n, r, cx, cy = 8, 11.5, 145.0, -84.0; ring = [(cx + r * math.cos(math.pi * (2 * k + 1) / n), cy + r * .92 * math.sin(math.pi * (2 * k + 1) / n)) for k in range(n)]; inn = [(cx + (x - cx) * .45, cy + (y - cy) * .45) for x, y in ring]
    b.plate('white', [(x, y, top - .7) for x, y in [(cx + (x - cx) * .82, cy + (y - cy) * .82) for x, y in ring]], (0, 0, 2.6))
    for k in range(n):
        q = (k + 1) % n; b.poly('vault', [(*ring[k], top + 1.5), (*ring[q], top + 1.5), (*inn[q], top + 4.6), (*inn[k], top + 4.6)]); b.poly('white', [(*ring[q], top + 1.45), (*ring[k], top + 1.45), (*inn[k], top + 1.45), (*inn[q], top + 1.45)])
        for t in range(5):
            m = lambda P: tuple(P[k][i] + (P[q][i] - P[k][i]) * t / 5 for i in (0, 1)); b.tube('mull', [(*m(ring), top + 1.55), (*m(inn), top + 4.66)], .09, 4)
    b.plate('vault', [(x, y, top + 4.5) for x, y in inn], (0, 0, .3))


def helipad(b):
    x0, x1, y0, y1, z = PAD; mid = 51.4, 97.2
    for a, c in ((x0, mid[0]), (mid[1], x1)): b.box('pad', (a, y0, z - .35), (c, y1, z))
    b.box('pad', (mid[0], y0, z - .35), (mid[1], -84.5, z)); b.box('pad', (mid[0], -75, z - .35), (mid[1], y1, z)); b.box('pad', (mid[0], -84.5, z - .35), (54, -75, z)); b.box('pad', (94, -84.5, z - .35), (mid[1], -75, z))
    for k in range(6): x = 56 + 6.3 * k; b.box('plant' if k % 2 else 'white', (x, -83.6, z - 2.2), (x + 5, -76, z - .6))
    for x in (x0 + .5, mid[0], mid[1], x1 - .5): b.box('mark', (x - .28, y0 + .3, z), (x + .28, y1 - .3, z + .03))
    for cx, cy in ((34.3, -80.5), (114.1, -79.8)):
        for r, m, w in ((6.2, 'ring', .9),):
            for k in range(36): a, c = math.pi * 2 * k / 36, math.pi * 2 * (k + 1) / 36; b.poly(m, [(cx + q * math.cos(t), cy + q * math.sin(t), z + .035) for q, t in ((r - w, a), (r, a), (r, c), (r - w, c))])
        for d in (-1.5, 1.5): b.box('mark', (cx + d - .3, cy - 2.2, z), (cx + d + .3, cy + 2.2, z + .04))
        b.box('mark', (cx - 1.3, cy - .3, z), (cx + 1.3, cy + .3, z + .037))
    # the lattice it lies on, the safety net round it, and the tall white columns
    lo = z - 1.9
    for y in (y0 + .6, y0 + 11.6, y1 - 11.6, y1 - .6):
        for h in (lo, z - .5): b.tube('white', [(x0 + .6, y, h), (x1 - .6, y, h)], .16, 6)
        for k in range(38): u = x0 + .6 + 3 * k; b.tube('white', [(u, y, lo), (min(u + 1.5, x1 - .6), y, z - .5), (min(u + 3, x1 - .6), y, lo)], .09, 4)
    for k in range(13):
        x = x0 + .6 + k * (x1 - x0 - 1.2) / 12
        for h in (lo, z - .5): b.tube('white', [(x, y0 + .6, h), (x, y1 - .6, h)], .14, 6)
        for j in range(8): a = y0 + .6 + j * (y1 - y0 - 1.2) / 8; d = (y1 - y0 - 1.2) / 8; b.tube('white', [(x, a, lo), (x, a + d / 2, z - .5), (x, a + d, lo)], .08, 4)
    for s, L0, L1, c in (('n', x0, x1, y0), ('s', -x1, -x0, y1), ('e', -y1, -y0, x0), ('w', y0, y1, x1)):
        f = side(b, s, c, c); g = 1.2 if s in 'ns' else .04; f.box('steel', L0 - g, L1 + g, z - .45, z - .38, .05, 1.19); f.box('mull', L0 - g - (.1 if s in 'ns' else 1.1), L1 + g + (.1 if s in 'ns' else 1.1), z - .5, z - .2, 1.2, 1.3)
    for x in (19.4, 33.5, 44.5, 95.4, 106.7, 118, 129.3): b.tube('white', [(x, -98.9, 20.5), (x, -98.9, lo + .1)], .48, 12); b.tube('white', [(x, -98.9, lo), (x, y0 + .6, lo)], .2, 6)
    for x in (19.5, 31, 42.5, 95.4, 106.7, 118, 129.3): b.tube('white', [(x, -66.8, 20.5), (x, -66.8, lo + .1)], .48, 12)
    for y in (-89, -77.5): b.tube('white', [(19.6, y, 20.5), (19.6, y, lo + .1)], .45, 12); b.tube('white', [(129.3, y, 20.5), (129.3, y, lo + .1)], .45, 12)
    # the steel stair at the north-east corner
    for x in (22.5, 27.5):
        for y in (-104, -101.2): b.tube('steel', [(x, y, 20.9), (x, y, z + .6)], .13, 4); [b.tube('steel', [(x, -104, 21 + 2.5 * k), (x, -101.2, 23.5 + 2.5 * k)], .07, 4) for k in range(6)]
    for k in range(6):
        a = 21 + 2.5 * k; u0, u1 = (22.6, 27.4) if k % 2 else (27.4, 22.6); b.plate('steel', [(u0, -103.9, a), (u1, -103.9, a + 2.4), (u1, -103.9, a + 2.62), (u0, -103.9, a + .22)], (0, 1.2, 0)); b.box('steel', (22.5, -102.4, a + 2.4), (27.5, -101.2, a + 2.5))


def bridge(b):
    """the glazed way over the water to the podium, and the short one out to the far pier."""
    for x0, x1, y0, y1, piles in ((45.0, 87.0, HY1 - .5, T.PY0 + 13.2, (-52, -38, -24, -10)), (49.0, 71.0, -166.0, HY0 + 7, (-116, -131, -146))):
        for z0, z1 in ((15.7, 16.9), (19.9, 21.2)): b.box('white', (x0, y0, z0), (x1, y1, z1))
        b.box('smoke', (x0 + .7, y0, 16.8), (x1 - .7, y1, 20.0)); b.box('deck', (x0 + .5, y0, 21.2), (x1 - .5, y1, 21.3)); L = y1 - y0
        for s, x in (('e', x0 + .7), ('w', x1 - .7)):
            f = side(b, s, x, 0); a, c = (-y1, -y0) if s == 'e' else (y0, y1); n = round(L / 2.2)
            for k in range(n + 1): u = a + (c - a) * k / n; f.box('mull', u - .05, u + .05, 16.9, 19.9, 0, .12)
        for u in (x0 + .1, x1 - .1): b.box('rail', (u - .07, y0, 22.0), (u + .07, y1, 22.12)); [b.box('rail', (u - .05, y0 + 2 * k, 21.2), (u + .05, y0 + 2 * k + .1, 22.0)) for k in range(int(L / 2))]
        for y in piles:
            for k in range(3): x = x0 + 4 + (x1 - x0 - 8) * k / 2; b.tube('blue', [(x, y, -1.5), (x, y, 14.8)], .75, 12)
            b.box('para', (x0 + 1, y - .9, 14.7), (x1 - 1, y + .9, 15.7))


def outer(b):
    """the long low hall on the far pier."""
    x0, x1, y0, y1, z = OX0, OX1, OY0, OY1, ROOF; fz = z - 2.1
    pts = [(x0 + 5.5, y1), (x0, y0 + 5), (x0 + 1.5, y0), (x1 - 2, y0), (x1, y0 + 2), (x1, y1 - 4), (x1 - 9, y1), (181, y1), (175, y1 - 2.5), (128, y1 - 2.5), (122, y1)]
    b.plate('metal', [(x, y, fz) for x, y in pts], (0, 0, 2.1)); cx, cy = 101, -175
    b.plate('deck', [(x + (.5 if x < cx else -.5), y + (.5 if y < cy else -.5), z) for x, y in pts], (0, 0, .06))
    b.box('dark', (x0 + 12, y0 + 5.5, Q), (x1 - 6, y1 - 4.5, fz)); b.box('white', (x0 + 2, y0 + .6, 6.9), (x1 - 2, y1 - 1.5, 7.4))
    for s, y, a, c in (('n', y0 + 3.4, x0 + 5, x1 - 5), ('s', y1 - 4.4, -x1 + 11, -x0 - 9)):
        f = side(b, s, 0, y); f.box('smoke', a, c, 7.4, fz, -.4, 0); n = round((c - a) / 2.6)
        for k in range(n + 1): u = a + (c - a) * k / n; f.box('mull', u - .05, u + .05, 7.4, fz, 0, .1)
    f = side(b, 'n', 0, y0 + 3.2); f.box('white', 152, 184, 7.4, fz, -.2, .02); [T.port(f, 156 + 5.6 * k, 8.3, .75) for k in range(5)]
    for x, L in ((12, 12), (150, 26), (180, 9), (192, 9)): b.box('white', (x, y0 + 3.6, Q), (x + L, y0 + 7.4, Q + 3.1)); side(b, 'n', 0, y0 + 3.6).box('smoke', x + 1, x + L - 1, Q + 1.2, Q + 2.5, -.1, .05)
    for k in range(18):
        x = x0 + 6 + 11.2 * k
        for y in (y0 + 1.4, y1 - 3): b.tube('green', [(x, y, Q), (x, y, fz)], .36, 8)
        b.box('blue', (x - 1.1, OUT[2] - .9, Q - 2.6), (x + 1.1, OUT[2] + .2, Q - .3)); b.box('blue', (x - 1.1, OUT[3] - .2, Q - 2.6), (x + 1.1, OUT[3] + .9, Q - .3))
    for x in (13, 93.5, 138, 184):                              # the green stair heads, a round window in each
        b.box('green', (x, -177, z), (x + 6.6, y1 + .02, z + 3.9)); b.box('green', (x, y1, Q), (x + 6.6, -157.5, z + 3.9)); b.box('deck', (x + .3, -176.7, z + 3.9), (x + 6.3, -157.8, z + 4.0)); T.port(side(b, 'n', 0, -177), x + 3.3, z + 1.9, .9)
        for y in (-174.5, -170, -165.5, -161): b.box('plant', (x + .8, y - .9, z + 4.0), (x + 5.8, y + .9, z + 4.5))
    for x in (29, 36, 77.5, 84.5, 157, 163, 169, 175):        # skylights
        for p, q in (((-2.6, -1.6), (2.6, -1.6)), ((2.6, -1.6), (2.6, 1.6)), ((2.6, 1.6), (-2.6, 1.6)), ((-2.6, 1.6), (-2.6, -1.6))): b.poly('vault', [(x + p[0], -179 + p[1], z + .06), (x + q[0], -179 + q[1], z + .06), (x, -179, z + 1.9)])


def office(b):
    """the tower on the far pier: a dark grid of windows coming to a point over the sea, between white stair towers with sloping green heads."""
    top, lo = 29.4, 7.4; rnd, late = random.Random(4), random.Random(12); A, N, C, back = (44.0, -178.0), (56.5, -194.0), (70.0, -177.5), -170.0
    body = [A, N, C, (C[0], back), (A[0], back)]; b.plate('black', [(x, y, Q) for x, y in body], (0, 0, top - Q - .7)); b.plate('deck', [(x, y, top - .75) for x, y in body], (0, 0, .2))
    for (ax, ay), (bx, by) in zip(body, body[1:] + body[:1]):
        L = math.hypot(bx - ax, by - ay); u = V((bx - ax, by - ay, 0)) / L; f = Slant(b, (ax, ay, 0), u, (u.y, -u.x, 0)); n = round(L / 1.15)
        f.box('grid', 0, L, top - .8, top + .4, -.4, .16)
        for k in range(n + 1): f.box('grid', k * L / n - .10, k * L / n + .10, lo, top - .1, -.1, .14)
        for j in range(20):
            z, h = lo + j * (top - lo) / 20, (top - lo) / 20; f.box('grid', 0, L, z - .11, z + .11, -.1, .12)
            if j % 2 == 0: on = looks.floor(late, n + 6)
            for k in range(n): m = ('pane', 'pane', 'pane', 'pane2', 'pane3')[rnd.randrange(5)]; b.poly(f'{m}_{on[k]}' if on[k] else m, [f.p(u, v, .03) for u, v in ((k * L / n, z), ((k + 1) * L / n, z), ((k + 1) * L / n, z + h), (k * L / n, z + h))])
    for (ax, ay), (bx, by), t in ((A, N, .55), (N, C, .52)):     # two green fins
        u = V((bx - ax, by - ay, 0)).normalized(); f = Slant(b, (ax + (bx - ax) * t, ay + (by - ay) * t, 0), u, (u.y, -u.x, 0)); f.box('green', -.75, .75, Q, top + .9, -.2, .75)
    b.box('white', (49.3, -176.5, top - .6), (65.7, -167.5, 32.6)); b.box('deck', (49.6, -176.2, 32.6), (65.4, -167.8, 32.7)); b.tube('steel', [(57, -183, top - .6), (57, -183, top + 6)], [.3, .12], 6)
    for x0, y0, w in ((40, -165, 3.2), (45.3, -171.6, 4), (65.7, -171.6, 4), (71, -165, 3.2)):
        z0, z1, y1 = 35.2, 37.8, y0 + 4.8
        b.plate('white', [(x0, y0, Q), (x0, y1, Q), (x0, y1, z1), (x0, y0, z0)], (w, 0, 0)); b.poly('green', [(x0 - .15, y0 - .2, z0 + .12), (x0 + w + .15, y0 - .2, z0 + .12), (x0 + w + .15, y1 + .1, z1 + .12), (x0 - .15, y1 + .1, z1 + .12)])
    for x0, x1 in ((42.2, 46.5), (68.5, 72.2)): b.box('green', (x0, -169.5, Q), (x1, -162.0, 34.3)); b.box('deck', (x0, -169.3, 34.3), (x1, -162.2, 34.38))


# twelve by eight tiles of sea, two out from the podium's lot (the glazed way crosses those two); the cut between its two
# rows of pieces runs down the middle of the channel, so that a jetfoil in it stands between them
LOT = T.LOT[0], T.LOT[1] - 200, T.LOT[2], T.LOT[1] - 40
ACROSS, EDGE, DROP, TALL, BASE, WIDE, HIGH = 1024, 320, 176, 45, 0.0, 2048, 2048


def town(b):
    """plant on the roofs; what stands about on two working quays."""
    import city as C
    rnd = random.Random(33); top = 27.5
    C.roof(b, 23, -96, 46.3, -69, top - .6, 3, (), .9); C.roof(b, 98.5, -95, 131.5, -69, top - .6, 12, (), 1.2); C.roof(b, 157.5, -95, 168, -69, top - .6, 15, (), 1.2)
    for a, c, k in ((21, 30, 1), (38, 43, 2), (72, 92, 3), (101, 137, 4), (146, 156, 5), (177, 183, 6), (192, 202, 7)): C.roof(b, a, -183, c, -169.5, ROOF + .06, 50 + k, [(x - 3, -181, x + 3, -177) for x in (29, 36, 77.5, 84.5)], .75)
    C.roof(b, 46.5, -56, 85.5, -14, 21.31, 61, (), .28); C.roof(b, 50.5, -158, 69.5, -103, 21.31, 62, (), .3)
    C.chiller(b, 54, -172.5, 32.7, 4.6, 2.6, 1.7); C.chiller(b, 61, -172.5, 32.7, 4.6, 2.6, 1.7); C.vent(b, 50, -180, 28.9); C.vent(b, 64, -180, 28.9)
    for x0, x1, y0, y1 in ((IN[0], IN[1], IN[2], IN[3]), (OUT[0], OUT[1], OUT[2], OUT[3])):                 # bollards, tyres, railings, and the clutter of a pier
        for k in range(26):
            x = x0 + 27 + (x1 - x0 - 54) * k / 25
            for y, s in ((y0 + .9, -1), (y1 - .9, 1)): b.tube('pile', [(x, y, Q), (x, y, Q + .55)], [.28, .36], 8); b.tube('dark', [(x + 2, y + s * 1.0, Q - 1.1), (x + 2, y + s * 1.35, Q - 1.1)], .75, 10)
    for x, y in ((-10, -84), (-16, -90), (203, -84), (207, -80), (-14, -170), (-9, -177), (208, -170), (207, -176)):
        for _ in range(3):
            u, v = x + rnd.uniform(-3, 3), y + rnd.uniform(-3, 3); w, h = rnd.uniform(.9, 1.8), rnd.uniform(.7, 1.5); b.box(rnd.choice(('blue', 'green', 'white', 'brown', 'yellow')), (u - w / 2, v - .6, Q), (u + w / 2, v + .6, Q + h))
    for x, y in ((-15, -80), (205, -91)): C.hut(b, x, y, Q, 4.5, 3.5, 2.7)
    for a, c in (((-21, -90), (-21, -76)), ((211, -90), (211, -76)), ((-21, -183), (-21, -168)), ((213, -183), (213, -168))): C.fence(b, a, c, Q, 'rail')
    for x in (-6, 197): C.light(b, x, -86, Q, (1, 0), 7)


def build(look='grey', pose='port'):
    import bpy
    import city
    K.reset_scene(40); coll = bpy.data.collections.new('Macau Ferry Terminal'); bpy.context.scene.collection.children.link(coll); b = Batch()
    quay(b, *IN, 26); quay(b, *OUT, 20); terminal(b); helipad(b); bridge(b); outer(b); office(b); town(b)
    for x, y in ((-13, -93), (-11, -76), (202, -93), (199, -75), (-13, -183), (209, -182)): mast(b, x, y)
    for x in (-9, 92, 128, 177): gangway(b, x, IN[2] + 2.2, -1)
    for x in (-9, 92, 128, 177): gangway(b, x, IN[3] - 1.9, 1)
    for x in (21, 101.5, 145): gangway(b, x, OUT[3] - 4.0, 1)
    for x, y in ((-6, -88), (-4, -78), (194, -90), (190, -78)): b.box('brown', (x - 2, y - 1.5, Q), (x + 2, y + 1.5, Q + 2.4)); b.box('para', (x - 2.2, y - 1.7, Q + 2.4), (x + 2.2, y + 1.7, Q + 2.6))
    B.GREY = {'smoke': .10, 'black': .09, 'dark': .05, **{n + k: g for n, g in (('pane', .12), ('pane2', .15), ('pane3', .10)) for k in ('', *('_' + q for q in looks.LIT))}}
    M = B.materials({**DAY, **city.MATS}, look); obs = b.write(M, coll)
    if look != 'grey': looks.dress(M, obs, coll, look, sys.modules[__name__])
    return coll


W = math.ceil(IN[1] - IN[0])
PAGE = dict(title='港澳碼頭　線稿', note='高度由海面計；兩條連接橋同南面部分係估計', box=(-28, 220, -200, 14, -3, 47), names={'north': '北面（向海）', 'west': '西面', 'top': '俯視（下邊係海）', 'south': '南面（向信德中心）', 'east': '東面'}, dims=(
    ('top', (-22, -198.5, 0), (214, -198.5, 0), '外碼頭長 236 米', 0, 22), ('top', (18.2, -106, 0), (175.6, -106, 0), '客運大樓 157 米', 40, 24), ('top', (217, -194.5, 0), (217, -61, 0), '133', 0, -80), ('top', (17.2, -59, 0), (131, -59, 0), '直升機坪 114 × 34 米', -95, -22),
    ('top', (200, -105, 0), (200, -156, 0), '水道 51 米', -84, 0), ('north', (-26, 0, 0), (-26, 0, 36), '36 米', 52, -60), ('west', (0, -199, 0), (0, -199, 37.8), '38 米', 52, -90), ('west', (0, -194.5, -1.5), (0, 8, -1.5), '連行人橋 203 米', 0, 20)))
C = (94, -98, 14)
VIEWS = {
    'north': ((0, -1, 0), 250, (94, -100, 20), (2400, 560)), 'south': ((0, 1, 0), 250, (94, -100, 20), (2400, 560)), 'west': ((1, 0, 0), 232, (94, -92, 20), (2400, 600)), 'east': ((-1, 0, 0), 232, (94, -92, 20), (2400, 600)), 'top': ((0, 0, 1), 250, (94, -93, 0), (2400, 2100)),
    **{f'a_{n}': ((x * .62, y * .74, .50), 300, (96, -98, 10), (1700, 1100)) for n, x, y in (('nw', 1, -1), ('ne', -1, -1), ('sw', 1, 1), ('se', -1, 1))},
    'near': ((-.35, -.85, .32), 120, (62, -140, 18), (1700, 1100)), 'heli': ((-.55, -.55, .42), 120, (80, -84, 22), (1700, 1000)),
}

if __name__ == '__main__':
    B.views = lambda *a: {}
    B.run(build, 'ferry', 233, 205, 40, VIEWS, T.HERE)
