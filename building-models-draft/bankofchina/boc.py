"""中銀大廈 Bank of China Tower: a square cut by its diagonals into four shafts, which stop one after another.

python boc.py [--look grey|day|night] [--out DIR] [--only view,view] [--samples 40] [--scale 1] [--save]

True to scale, in metres, on a lot of 100 x 100 (five tiles). Z up from the pavement. The shaft whose outer wall faces -Y
stops after one bay, +X two, -X three, +Y five; a bay is thirteen floors, braced with an X. How it was measured: README.md."""
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', 'shuntak'), os.path.join(HERE, '..', 'harbourcity')]
import ferry as F
import city as C
import looks
import paint
import boat_kit as B
import vehicle_kit as K
from mathutils import Vector as V
from shapely.geometry import LineString, Polygon, box as Box
from ship_kit import Batch

LEN = 100.0; CX = CY = 50.0; S = 26.0                       # the lot; the tower's middle and half its width
Z0, BAY = 27.0, 54.0                                        # the foot of the glass; a bay
UNDER = Z0 - 12.0                                           # the underside of the granite box over the recessed ground floors
PLINTH = 6.4
RISE = {'n': 1, 'w': 2, 's': 5, 'e': 3}                     # bays each shaft stands, by the side its outer wall faces (as ferry.side's names)
ROUND = 'nwse'                                              # the sides in turn, left to right round the tower seen from outside
NOTCH = .35                                                 # how far from the middle the masts stand, of the way to a corner
MAST = 367.4
NEON = 1.0                                                  # the line of light along every member
PIER, BAR = 2.6, 2.2                                        # the corner's white strip on each wall; a brace
COLS, ROWS = 40, 39                                         # panes across a wall, and up a bay
Z = lambda n: Z0 + BAY * n

DAY = {'column': ((.80, .80, .78), .45), 'slot': ((.12, .13, .14), .6), 'neon': ((.86, .87, .87), .4), 'white': ((.80, .80, .78), .45), 'granite': ((.60, .59, .57), .6), 'granite2': ((.20, .20, .21), .6), 'seam': ((.22, .22, .22), .8), 'mull': ((.58, .62, .64), .35), 'glass': ((.10, .19, .27), .10), 'glass2': ((.13, .23, .31), .12), 'glass3': ((.08, .15, .22), .10),
       'smoke': ((.030, .038, .045), .2), 'shop': ((.045, .085, .08), .15), 'bronze': ((.05, .04, .035), .3), 'louvre': ((.12, .13, .14), .6), 'beacon': ((.45, .05, .04), .4), 'mast': ((.84, .85, .85), .4), 'road': ((.075, .078, .082), .9), 'mark': ((.62, .47, .08), .8), 'stone': ((.44, .43, .41), .8), 'step': ((.52, .51, .49), .8), 'water': ((.03, .09, .11), .06), 'rock': ((.13, .10, .08), .8), 'lawn': ((.07, .17, .03), .9), 'flower': ((.38, .07, .20), .8), 'steel': ((.30, .31, .32), .4)}
DAY.update({f'{n}_{k}': DAY[n] for n in ('glass', 'glass2', 'glass3', 'shop', 'bronze') for k in looks.LIT})


def rooms(rnd, cols, low=False):
    """which rooms of a floor are lit after hours: a few, now and then a whole floor; the lowest floors nearly all."""
    q = rnd.random(); share = .9 if low else .7 if q < .07 else .22 if q < .55 else .04; tone = 'cool' if low or rnd.random() < .7 else 'warm'; out = []
    while len(out) < cols: out += [(tone if rnd.random() < .8 else 'dim') if rnd.random() < share else None] * rnd.randint(1, 5)
    return out[:cols]


class Plane:
    """a flat wall or roof at any slope: u to the reader's right, v up it, d out of it."""
    def __init__(self, b, o, r, t): self.b, self.o, self.r, self.t = b, V(o), V(r).normalized(), V(t); self.t = (self.t - self.r * self.t.dot(self.r)).normalized(); self.n = self.r.cross(self.t)
    def p(self, u, v, d=0.0): return self.o + self.r * u + self.t * v + self.n * d
    def at(self, q): q = V(q) - self.o; return q.dot(self.r), q.dot(self.t)
    def area(self, mat, shape, d, thick=0.0):
        for g in getattr(shape, 'geoms', [shape]):
            if g.geom_type != 'Polygon' or g.area < .02: continue
            pts = [self.p(u, v, d) for u, v in Polygon(g.exterior).simplify(1e-4).exterior.coords[:-1]]
            if thick:
                if Polygon(g.exterior).exterior.is_ccw is False: pts = pts[::-1]
                self.b.plate(mat, pts, self.n * thick)
            else: self.b.poly(mat, pts if Polygon(g.exterior).exterior.is_ccw else pts[::-1])
    def bar(self, mat, a, c, w, d0, d1, clip=None):
        """a flat member along a line of the plane."""
        a, c = V(a), V(c); q = LineString([tuple(a), tuple(c)]).buffer(w / 2, cap_style=2, join_style=2); self.area(mat, q.intersection(clip) if clip is not None else q, d0, d1 - d0)
    def brace(self, a, c, clip=None, w=BAR, up=0.0):
        """up: how much prouder than its neighbours, so that two which cross are not in one plane."""
        self.bar('white', a, c, w, -.25, .34 + up, clip)
        a, c = V(a), V(c); k = (c - a).normalized(); k = V((-k.y, k.x))
        for s in (-.19, .19): self.bar('seam', a + k * w * s, c + k * w * s, .10, .345 + up, .365 + up, clip)
        self.bar('neon', a, c, NEON, .345 + up, .46 + up, clip)
    def glaze(self, shape, pw, ph, u0, v0, rnd, late, floors=3, cols=4):
        """panes of pw x ph between thin bars, clipped to an outline; lit in rooms of `cols` panes and floors of three rows."""
        x0, y0, x1, y1 = shape.bounds; i0, j0 = math.floor((x0 - u0) / pw), math.floor((y0 - v0) / ph); i1, j1 = math.ceil((x1 - u0) / pw), math.ceil((y1 - v0) / ph)
        for j in range(j0 // floors, j1 // floors + 1):
            on = rooms(late, (i1 - i0) * 2 + 4, v0 == 0 and j in (1, 2) and y0 < 1)
            for k, i in enumerate(range(i0, i1, cols)):
                m = rnd.choice(('glass', 'glass', 'glass2', 'glass3'))
                self.area(m, Box(u0 + i * pw, v0 + j * floors * ph, u0 + (i + cols) * pw, v0 + (j + 1) * floors * ph).intersection(shape), -.12)
                for h in range(cols):                                                     # what shows of a lit room at night is its ceiling: one low strip at the head of the floor
                    if on[k * cols + h]: self.area(f'{m}_{on[k * cols + h]}', Box(u0 + (i + h) * pw, v0 + ((j + 1) * floors - .80) * ph, u0 + (i + h + 1) * pw, v0 + ((j + 1) * floors - .12) * ph).intersection(shape), -.10)
        for i in range(i0, i1 + 1): self.area('mull', Box(u0 + i * pw - .065, y0, u0 + i * pw + .065, y1).intersection(shape), -.05)
        for j in range(j0, j1 + 1): w = .11 if j % floors == 0 else .065; self.area('mull', Box(x0, v0 + j * ph - w, x1, v0 + j * ph + w).intersection(shape), -.045)


corner = {'n': (CX - S, CY - S), 'w': (CX + S, CY - S), 's': (CX + S, CY + S), 'e': (CX - S, CY + S)}        # each wall's left end, seen from outside
after = lambda s, k=1: ROUND[(ROUND.index(s) + k) % 4]


def wall(b, s, rnd, late):
    """a shaft's outer wall, its X braces, and its sloping roof up to the middle of the tower."""
    a, c = corner[s], corner[after(s)]; n = RISE[s]; f = Plane(b, (*a, Z0), (c[0] - a[0], c[1] - a[1], 0), (0, 0, 1)); w, h = 2 * S, BAY * n
    f.glaze(Box(0, 0, w, h), (w - 2 * PIER) / COLS, BAY / ROWS, PIER, 0, rnd, late)
    for u in (PIER / 2, w - PIER / 2): f.bar('white', (u, 0), (u, h), PIER, -.25, .42)
    for u in (PIER - .5, w - PIER + .5): f.bar('neon', (u, .6), (u, h - .8), NEON, .425, .54)
    for k in range(n): e = PIER * .8; f.brace((e, BAY * k + e * .9), (w - e, BAY * (k + 1) - e * .9)); f.brace((e, BAY * (k + 1) - e * .9), (w - e, BAY * k + e * .9), up=.03)
    for k in range(1, n + 1):
        if k in (2, 4) or n < 3: z = BAY * (k - .5) + 7.5; f.area('louvre', Box(w * .36, z, w * .64, z + 1.3), .02)                                     # the plant floors' slots
    f.bar('mull', (0, h - .15), (w, h - .15), .3, -.05, .2)
    A, E, M = V((*a, Z(n))), V((*c, Z(n))), V((CX, CY, Z(n + .5))); g = Plane(b, A, E - A, M - A); top = Polygon([g.at(A), g.at(E), g.at(M)])
    if n == 5: P, Q = A.lerp(M, 1 - NOTCH), E.lerp(M, 1 - NOTCH); top = Polygon([g.at(q) for q in (A, E, Q, P)])
    long = g.at(M)[1]; g.glaze(top, (w - 2 * PIER) / COLS, long / 28, PIER, 0, rnd, late)
    g.bar('white', g.at(A), g.at(E), .9, -.2, .15, top)
    return g


def inner(b, s, rnd, late):
    """where the shaft after this one stops lower (or higher), the wall between them stands free above the lower roof."""
    t = after(s); lo, hi = sorted((RISE[s], RISE[t])); q = V((*corner[t], 0)); m = V((CX, CY, 0))
    if RISE[s] > RISE[t]: o, r = q, m - q                    # seen from the lower shaft's side: the tower's middle is to the right
    else: o, r = m, q - m
    f = Plane(b, (o.x, o.y, Z0), r, (0, 0, 1)); L = r.length; mid = o is m; at = lambda c, z: ((0 if mid else L) if c else (L if mid else 0), BAY * z)   # c: on the middle column, else on the corner
    shape = Polygon([at(0, lo), at(1, lo + .5), at(1, hi + .5), at(0, hi)])
    if hi == 5:                                                                                     # the top's corner is cut away from the mast's foot down
        x = NOTCH * L if mid else L - NOTCH * L; shape = Polygon([at(0, lo), at(1, lo + .5), (at(1, 0)[0], Z(5.5) - Z0 - 26), (x, BAY * (5.5 - .5 * NOTCH)), at(0, hi)])
    f.glaze(shape, L / 28, BAY / ROWS, 0, 0, rnd, late)
    pad = shape.buffer(.01)
    for k in range(lo, hi + 1): f.brace(at(0, k), at(1, k + .5), pad.buffer(BAR * .45) if k == hi else pad, BAR if k < hi else 1.5)
    for k in range(lo, hi): f.brace(at(0, k + 1), at(1, k + .5), pad, up=.03)
    f.bar('neon', (at(0, lo)[0], at(0, lo)[1] + .75), (at(1, lo + .5)[0], at(1, lo + .5)[1] + .75), NEON, .46, .58, pad)                    # clear of the lower roof
    for c, w in ((0, PIER), (1, PIER * .7)):
        u = at(c, 0)[0]; z0, z1 = BAY * (lo + .5 * c), BAY * hi if not c else min(BAY * (hi + .5), Z(5.5) - Z0 - 26); q = 1 if u < 1 else -1; f.bar('white', (u + q * w / 2, z0), (u + q * w / 2, z1), w, -.25, .42); f.bar('neon', (u + q * (w - .5), z0 + 1), (u + q * (w - .5), z1 - 1), NEON, .425, .54)
    if hi == 5: z = BAY * 5 + 3; u0, u1 = sorted((L * .30, L * .62)) if mid else sorted((L * .38, L * .70)); f.area('slot', Box(u0, z, u1, z + 1.5).intersection(shape), .02)


def crown(b):
    """the open corner at the top: its floor, the middle column rising through it, the two masts and the frame that ties the three."""
    n = RISE['s']; A, E, M = V((*corner['s'], Z(n))), V((*corner['e'], Z(n))), V((CX, CY, Z(n + .5))); P, Q = A.lerp(M, 1 - NOTCH), E.lerp(M, 1 - NOTCH); low = V((CX, CY, Z(5.5) - 26))
    b.plate('white', [P, Q, low], (Q - P).cross(low - P).normalized() * .4); b.tube('column', [(CX, CY, Z(1.5)), M + V((0, 0, .6))], 1.35, 8)
    for a, c in ((P, Q), (P, low), (Q, low)): b.tube('white', [a, c], .75, 6)
    for p in (P, Q):
        h = MAST - p.z; up = lambda q: p + V((0, 0, h * q)); b.tube('mast', [p - V((0, 0, 3)), up(.28), up(.30), up(.62), up(.64), up(1)], [1.05, .95, .62, .55, .36, .28], 10)
        b.box('steel', (p.x - 1.5, p.y - .12, p.z + h * .52), (p.x, p.y + .12, p.z + h * .52 + .3)); b.tube('mast', [p, M], .62, 8); b.tube('mast', [V((p.x, p.y, M.z + .3)), M + V((0, 0, .3))], .62, 8)
    b.tube('mast', [V((P.x, P.y, M.z + .3)), V((Q.x, Q.y, M.z + .3))], .7, 8)
    b.ball('beacon', (P.x, P.y, MAST + .3), .5, 8, 6); b.ball('beacon', (Q.x, Q.y, MAST + .3), .5, 8, 6)


def base(b, rnd, late):
    """a granite box with square windows, held on four battered corner piers; behind them the tall glass of the banking halls."""
    x0, y0, x1, y1 = CX - S, CY - S, CX + S, CY + S; r = 4.2
    b.box('granite', (x0 + .4, y0 + .4, UNDER), (x1 - .4, y1 - .4, Z0)); b.box('smoke', (x0 + r, y0 + r, PLINTH), (x1 - r, y1 - r, UNDER + .5)); b.box('granite', (x0 + r - 1.4, y0 + r - 1.4, 0), (x1 - r + 1.4, y1 - r + 1.4, PLINTH))
    for s in ROUND:
        a, c = corner[s], corner[after(s)]; f = Plane(b, (*a, 0), (c[0] - a[0], c[1] - a[1], 0), (0, 0, 1)); w = 2 * S
        f.bar('white', (0, Z0 - 1.1), (w, Z0 - 1.1), 2.2, -.4, .45); f.bar('white', (0, UNDER + 1.75), (w, UNDER + 1.75), 3.5, -.4, .45)
        for z in (Z0 - .5, Z0 - 1.9, UNDER + .5, UNDER + .9, UNDER + 3.0): f.bar('seam', (4.5, z), (w - 4.5, z), .12, .455, .47)
        for k in range(8): u = 2.0 + (w - 4.0) * k / 7; f.bar('white', (u, UNDER + 3.4), (u, Z0 - 2.1), 1.5 if 0 < k < 7 else 4.0, -.4, .43)
        for k in range(7):
            p = (w - 4.0) / 7; u = 2.0 + p * k + .75; q = p - 1.5; on = late.random(); m = 'bronze' + ('_warm' if on < .05 else '_dim' if on < .14 else ''); f.area(m, Box(u, UNDER + 3.4, u + q, Z0 - 2.1), -.2)
            for j in range(1, 4): f.bar('mull', (u + q * j / 4, UNDER + 3.4), (u + q * j / 4, Z0 - 2.1), .16, -.19, .02); f.bar('mull', (u, UNDER + 3.4 + (Z0 - 2.1 - UNDER - 3.4) * j / 4), (u + q, UNDER + 3.4 + (Z0 - 2.1 - UNDER - 3.4) * j / 4), .16, -.19, .02)
        for u in (2.4, w - 2.4): f.bar('white', (u, PLINTH - .2), (u, UNDER + .1), 4.8, -4.6, .41)                                                              # the piers, then their battered feet
        for u0, u1 in ((-1.6, 5.4), (w - 5.4, w + 1.6)):
            lo, hi = [f.p(u, 1.5, 1.7) for u in (u0, u1)], [f.p(u, PLINTH + 1.2, .42) for u in (u0 + 1.6 if u0 < 0 else u0, u1 if u0 < 0 else u1 - 1.6)]; b.poly('granite', [lo[0], lo[1], hi[1], hi[0]]); b.poly('granite2', [f.p(u0, 0, 1.7), f.p(u1, 0, 1.7), lo[1], lo[0]]); q = u1 if u0 < 0 else u0
            side = [f.p(q, 0, 1.7), f.p(q, 1.5, 1.7), f.p(q, PLINTH + 1.2, .42), f.p(q, PLINTH + 1.2, -1), f.p(q, 0, -1)]; b.poly('granite', side if u0 < 0 else side[::-1])
        if s == 's': door(f, w, late)
        else:
            d = -r + .05; n = 9; f.bar('granite2', (5, UNDER - 3.0), (w - 5, UNDER - 3.0), 1.3, d, d + .5)
            for k in range(n + 1):
                u = 5.2 + (w - 10.4) * k / n; f.bar('white', (u, PLINTH), (u, UNDER - 3.6), .85, d, d + .8); q = V((u, UNDER - 2.9)); f.area('white', Polygon([(q.x, q.y - .75), (q.x + .6, q.y), (q.x, q.y + .75), (q.x - .6, q.y)]), d + .55)
                if k < n: on = late.random(); m = 'shop' + ('_warm' if on < .25 else '_dim' if on < .7 else ''); f.area(m, Box(u + .7, PLINTH + .3, u + (w - 10.4) / n - .7, UNDER - 4.1), d + .2)
            for k in range(4): u = 12 + (w - 24) * k / 3; f.area('smoke', Box(u - .9, 2.6, u + .9, 4.6), -r + 1.45)


def door(f, w, late):
    """the way in, on the side of the tallest shaft: banded stone, a tall window and a glass canopy sloping down over the doors."""
    d = -4.1; m = w / 2
    for u0, u1 in ((5, m - 9), (m + 9, w - 5)):
        for k in range(9): f.area('granite2' if k % 2 else 'stone', Box(u0, 15 * k / 9, u1, 15 * (k + 1) / 9), d + .1, .25)
    f.area('shop_warm', Box(m - 9, 6, m + 9, UNDER), d + .1); [f.bar('mull', (m - 9 + 18 * k / 12, 6), (m - 9 + 18 * k / 12, UNDER), .2, d + .1, d + .35) for k in range(13)]; f.area('shop_warm', Box(m - 8, .2, m + 8, 4.4), d + .3); f.bar('granite2', (m - 9, 5.2), (m + 9, 5.2), 1.6, d, d + 1)
    a, e, c, g = f.p(m - 9, 10.5, d + .3), f.p(m + 9, 10.5, d + .3), f.p(m + 9, 5.6, 3.4), f.p(m - 9, 5.6, 3.4); f.b.plate('glass2', [a, e, c, g], (0, 0, .2)); f.b.tube('white', [g, c], .35, 6)
    for k in range(10): t = k / 9; f.b.tube('steel', [a.lerp(e, t) + V((0, 0, .25)), g.lerp(c, t) + V((0, 0, .25))], .12, 4)
    for u in (m - 8.5, m + 8.5): f.b.tube('white', [f.p(u, 0, 3.0), f.p(u, 5.7, 3.0)], .28, 8)


def dome(b, x, y, z, r, rnd):
    """a clipped round tree."""
    b.tube('trunk', [(x, y, z), (x, y, z + 2)], .22, 6); b.ball('leaf', (x, y, z + 1.6 + r), r, 12, 8, 1.05)
    for _ in range(26): a, e = rnd.uniform(0, 6.283), rnd.uniform(-.5, 1.45); b.ball(rnd.choice(('leaf', 'leaf2', 'leaf3')), (x + math.cos(a) * math.cos(e) * r * .9, y + math.sin(a) * math.cos(e) * r * .9, z + 1.6 + r + math.sin(e) * r * .92), r * .26, 6, 4)


def garden(b, rnd):
    """the lot: falling water and rocks at both sides, a forecourt with the drive behind, steps and beds in front (partly estimated)."""
    C.lot(b, 0, 0, LEN, LEN, 0); x0, x1, y0, y1 = CX - S, CX + S, CY - S, CY + S
    for s in (-1, 1):                                       # the water gardens: a dark still pool, falls stepping down to it, a round tree on an island
        q = lambda u, v, z: (CX + s * u, v, z); bx = lambda m, u0, v0, z0, u1, v1, z1: b.box(m, q(u0, v0, z0), q(u1, v1, z1))
        bx('granite2', 30, 22, 0, 46.5, 52, .8); bx('water', 30.8, 22.8, .8, 45.7, 51.2, .84)
        bx('granite2', 34.5, 31, .8, 44, 43, 1.9); bx('lawn', 35.1, 31.6, 1.9, 43.4, 42.4, 2.0); dome(b, CX + s * 39.2, 37, 2.0, 3.6, rnd)
        for _ in range(24): b.ball(rnd.choice(('leaf', 'leaf3')), q(rnd.uniform(35.6, 42.9), rnd.uniform(32, 42), 2.2), rnd.uniform(.4, .7), 6, 4, .8)
        for _ in range(14): b.ball('rock', q(rnd.uniform(31.5, 44.5), 51.5 + rnd.uniform(-1.6, 1.2), 1.2), rnd.uniform(.6, 1.3), 5, 4, .9)
        for k in range(6): bx('granite2', 36, 53 + 2.4 * k, 0, 45.5, 55.4 + 2.4 * k, 1.2 + .6 * k); bx('water', 36.6, 53.1 + 2.4 * k, 1.2 + .6 * k, 44.9, 55.3 + 2.4 * k, 1.25 + .6 * k)
        for k in range(10): bx('step', 30.5, 53 + 1.45 * k, 0, 35.4, 54.45 + 1.45 * k, .36 * (k + 1))
        bx('stone', 30.5, 67.6, 0, 46.5, 77, 3.7); bx('stone', 46.6, 22, 0, 47.4, 77, 4.6)
        for k in range(3): C.tree(b, CX + s * (33.5 + 5 * k), 72.5, 3.7, rnd.uniform(6, 7.5), rnd)
    X = CX + 38                                             # the bronze rock-like figure before the two-bay wall
    for dx, dy, r, t in ((-2, 0, 2.3, 2.0), (1.5, .6, 2.6, 2.4), (0, -1, 1.8, 4.2), (2.6, 1.2, 1.5, 4.6)): b.ball('rock', (X + dx, 13 + dy, t), r, 5, 4, .95)
    b.box('stone', (X - 5.5, 9.5, 0), (X + 5.5, 16.5, .5))
    for k in range(3): x = CX + 33 + 4 * k; b.tube('steel', [(x, 5, 0), (x, 5, 15)], [.16, .09], 6)
    # in front: broad steps, beds, trees
    for k in range(4): b.box('step', (CX - 15 - k, 14.5 - k * .9, 0), (CX + 15 + k, 24, .9 - .22 * k))
    for x in (CX - 40, CX - 27, CX + 19): C.bed(b, x, 9, x + 8, 15.5, 0, rnd, 1)
    for k in range(5): C.bed(b, 5 + 19 * k, 2, 17 + 19 * k, 4.6, 0, rnd, 2)
    # behind: the drive, the clipped trees, a flower bed
    b.box('road', (.9, 80, 0), (LEN - .9, 88.5, .06))
    for y in (80.4, 88.1): b.box('mark', (1, y - .09, .06), (LEN - 1, y + .09, .08))
    b.box('stone', (20, 90, 0), (96, 98.4, .9)); b.box('lawn', (20.5, 90.5, .9), (95.5, 97.9, 1.0))
    for k in range(7): dome(b, 29 + 10 * k, 94.2, .9, 3.1, rnd)
    for k in range(40): b.ball('flower' if k % 3 else 'leaf2', (21 + 74 * rnd.random(), 91.2 + rnd.random() * .7, 1.1), .38, 5, 4, .8)
    for x in (4, 34, 66, 96): C.light(b, x, 7.4, 0, (0, -1)); C.light(b, x, 79, 0, (0, 1))


def build(look='grey', pose='port'):
    import bpy
    K.reset_scene(40); coll = bpy.data.collections.new('Bank of China Tower'); bpy.context.scene.collection.children.link(coll); b = Batch(); rnd, late = random.Random(31), random.Random(7)
    base(b, rnd, late)
    for s in ROUND: wall(b, s, rnd, late); inner(b, s, rnd, late)
    crown(b); garden(b, rnd)
    B.GREY = {'smoke': .10, 'slot': .14, 'louvre': .14, 'seam': .22, 'mull': .44, 'water': .18, **{n + k: g for n, g in (('glass', .17), ('glass2', .20), ('glass3', .14), ('shop', .15), ('bronze', .09)) for k in ('', *('_' + q for q in looks.LIT))}}
    M = B.materials({**DAY, **C.MATS}, look); obs = b.write(M, coll)
    if look != 'grey': paint.dress(M, obs, coll, look, sys.modules[__name__])
    return coll


LOT, BASE, TALL, PIECES = (0.0, 0.0, LEN, LEN), 0.0, 372, ((0, 0, 5, 5),)
ACROSS, HIGH = 819.2, 4096                                 # the game's picture: 1024 pixels across the five tiles
GLOW = {'neon': 1.0, 'mast': 1.0, 'column': .55}, (.42, .82, 1.0)          # what shines enough at night to have a halo (game.py), and its colour
PAGE = dict(title='中銀大廈　線稿', note='一格地 20 米，成幅地 5 × 5 格；花園同正面石級係估計', box=(-3, 103, -3, 103, -3, 372), scale=6, names={'north': '正面：升 1 格嗰條', 'west': '右面：升 2 格嗰條', 'top': '俯視（下邊係正面）', 'south': '背面：升 5 格，大門', 'east': '左面：升 3 格嗰條'}, dims=(
    ('north', (24, 0, 340), (76, 0, 340), '52 米', 0, -18), ('north', (8, 0, 0), (8, 0, MAST), '桅頂 367 米', 92, 0), ('north', (92, 0, 0), (92, 0, 315), '塔頂 315 米', -96, 0), ('west', (0, 16, Z0), (0, 16, Z(1)), '一格 54 米', -84, 0), ('west', (0, 16, 0), (0, 16, Z0), '27 米', -52, 0), ('top', (0, -2, 0), (100, -2, 0), '100 米', 0, 18)))
VIEWS = {
    **{n: (w, 430, (50, 50, 184), (900, 2000)) for n, w in (('north', (0, -1, 0)), ('south', (0, 1, 0)), ('west', (1, 0, 0)), ('east', (-1, 0, 0)))}, 'top': ((0, 0, 1), 130, (50, 50, 0), (1300, 1300)),
    **{f'g_{n}': ((x * .612, y * .612, .5), 420, (50, 50, 158), (1000, 2000)) for n, x, y in (('a', 1, -1), ('b', -1, -1), ('c', -1, 1), ('d', 1, 1))},
    'base': ((.62, -.74, .25), 92, (50, 46, 16), (1700, 1100)), 'crown': ((.45, -.75, .35), 105, (50, 52, 318), (1100, 1300)), 'door': ((-.45, .85, .22), 92, (50, 56, 14), (1700, 1000)),
}

if __name__ == '__main__':
    B.views = lambda *a: {}; stage = K.stage
    def lowered(*a): st = stage(*a); st.objects['Floor'].location.z = -.85; return st
    K.stage = lowered
    B.REACH = 900; B.run(build, 'boc', 100, 100, 370, VIEWS, HERE)
