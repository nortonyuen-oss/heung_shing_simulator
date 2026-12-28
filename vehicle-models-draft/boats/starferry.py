"""天星小輪 Star Ferry of the 1950s-60s, 36.8 m over her belting and 9.2 m broad, true to scale (metres).

python starferry.py [--look grey|day|night] [--out DIR] [--only view,view] [--samples 40] [--save]
python starferry_lines.py OUT.png        her line drawing, from the tables below

Measured from three photographs at once: one taken square to her side, one from ahead and one off her bow, whose cameras were
worked back from her life rings (76 cm across), windows and masts; the three agree within a few pixels of each other.
She is double ended: one side is modelled from end to end and turned half round for the other."""
import math
import os
import sys

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE]
import boat_kit as B
import boat_look as Y
from boat_kit import V, K, lerp

L, TOP = 36.84, 11.2
C = L / 2

DAY = {'hull': ((.012, .074, .018), .45), 'boot': ((.30, .045, .018), .7), 'band': ((.030, .135, .036), .42), 'cap': ((.13, .075, .05), .85), 'white': ((.80, .80, .77), .4), 'lining': ((.72, .56, .30), .55),
       'trim': ((.024, .113, .030), .45), 'deck': ((.17, .13, .10), .85), 'updeck': ((.36, .40, .43), .7), 'floor': ((.24, .10, .06), .7), 'ceil': ((.70, .66, .54), .7), 'frame': ((.20, .12, .07), .5), 'glass': ((.02, .03, .035), .08),
       'plastic': ((.80, .79, .74), .5), 'spar': ((.78, .78, .75), .4), 'side': ((.78, .74, .62), .45), 'ink': ((.012, .012, .014), .5), 'float': ((.62, .05, .03), .5), 'board': ((.30, .13, .05), .5), 'iron': ((.03, .028, .026), .55),
       'steel': ((.5, .5, .5), .35), 'pipe': ((.62, .62, .58), .4), 'wire': ((.04, .04, .04), .6), 'rope': ((.55, .52, .42), .9), 'rubber': ((.012, .012, .012), .85), 'sheet': ((.015, .25, .20), .8), 'lamp': ((.85, .85, .8), .2), 'bulb': ((.9, .85, .7), .15)}

# heights against the distance from her middle: she sheers up to both ends
sheer = lambda a, d: (lambda x: a + d * (min(abs(x), 18.5) / 17) ** 2)
BELT, RAIL, UNDER, DECK2, ROOF = sheer(.62, .57), sheer(1.45, .45), sheer(2.86, .41), sheer(3.26, .37), sheer(5.42, .17)
MAIN = sheer(.92, .35)
at_h = lambda f, d: (lambda x: f(x) + d)


# her side from above: how far out it is (y) at each distance aft of the stem (d). Never straight: it runs out in one long
# curve from stem to stem and the two sides meet at an edge.
NOSE = ((0, 0), (.11, .30), (.27, .60), (.55, .98), (1.16, 1.51), (2.06, 2.11), (3.26, 2.66), (4.96, 3.17), (6.96, 3.62), (9.46, 3.98), (13.46, 4.17), (17.46, 4.21))


class Ring:
    """an outline, her port side from the +X end's tip to the other's; places on it by distance from that tip."""

    def __init__(self, half, beam, n=60):
        self.half = half; d, y = np.array(NOSE).T; s = np.concatenate([[0], np.cumsum(np.hypot(np.diff(d), np.diff(y)))]); t = np.linspace(0, s[-1], n)
        d, y = B.PchipInterpolator(s, d)(t), B.PchipInterpolator(s, y)(t); q = [(half * (1 - a / 17.46), beam * c / 4.21) for a, c in zip(d, y)]
        self.p = np.array(q + [(-x, y) for x, y in q[-2::-1]]); d = np.hypot(*np.diff(self.p, axis=0).T)
        self.s = np.concatenate([[0], np.cumsum(d)]); self.S = self.s[-1]

    def y(self, x):
        return float(np.interp(-x, -self.p[:, 0], self.p[:, 1]))

    def of(self, x):
        return float(np.interp(-x, -self.p[:, 0], self.s))

    def at(self, s, out=0.0):
        x, y = (float(np.interp(s, self.s, self.p[:, k])) for k in (0, 1))
        a, c = (np.array([np.interp(q, self.s, self.p[:, k]) for k in (0, 1)]) for q in (max(s - .12, 0), min(s + .12, self.S)))
        t = c - a
        if s < .12: t = np.array([0, 1.0])
        if s > self.S - .12: t = np.array([0, -1.0])
        t = t / np.hypot(*t); n = np.array([t[1], -t[0]])      # outward, looking along from the +X tip round the port side
        return x, y, n[0], n[1]


UP2 = Ring(17.46, 4.21); LOW = Ring(17.90, 4.30); BELTR = Ring(18.05, 4.33)


def px(p):
    """a place along her side, from the photograph square to it (91 m off: what curves away from the camera looks smaller)."""
    x0 = x = (993 - p) * .01779
    for _ in range(5): x = x0 * (1 + (4.21 - UP2.y(x)) / 91)
    return x


class Half:
    """one side of her, turned r = 1 or -1 about her middle."""

    def __init__(self, b, r): self.b, self.r = b, r

    def p(self, x, y, z): return V((C + self.r * x, self.r * y, z))

    def on(self, ring, s, z, out=0.0):
        x, y, nx, ny = ring.at(s); h = z(x) if callable(z) else z
        return self.p(x + nx * out, y + ny * out, h)

    def out(self, ring, s):
        x, y, nx, ny = ring.at(s); return V((self.r * nx, self.r * ny, 0))

    def box(self, mat, a, c):
        a, c = self.p(*a), self.p(*c); self.b.box(mat, V([min(p) for p in zip(a, c)]), V([max(p) for p in zip(a, c)]))

    def tube(self, mat, pts, r, n=8, **k): self.b.tube(mat, [self.p(*p) for p in pts], r, n, **k)

    def strip(self, mat, ring, s0, s1, lo, hi, t=.06, step=.28):
        if s1 - s0 < .004: return
        S = np.linspace(s0, s1, max(2, math.ceil((s1 - s0) / step) + 1))
        for o, flip in ((0, False), (-t, True)): B.sheet(self.b, mat, [[self.on(ring, s, lo, o), self.on(ring, s, hi, o)] for s in S], flip=flip)
        for f in (lo, hi): B.sheet(self.b, mat, [[self.on(ring, s, f, 0), self.on(ring, s, f, -t)] for s in S])
        for s in (s0, s1): B.sheet(self.b, mat, [[self.on(ring, s, f, 0), self.on(ring, s, f, -t)] for f in (lo, hi)])

    def wall(self, mat, ring, s0, s1, lo, hi, holes=()):
        """a plated side with openings (from, to, sill, head) cut in it."""
        at = s0
        for a, c, zl, zh in sorted(holes, key=lambda h: h[0]):
            self.strip(mat, ring, at, a, lo, hi); self.strip(mat, ring, a, c, lo, zl); self.strip(mat, ring, a, c, zh, hi); at = c
        self.strip(mat, ring, at, s1, lo, hi)

    def frame(self, mat, ring, a, c, zl, zh, w=.05, out=.012):
        for z in (zl, zh): B.sweep(self.b, mat, [self.on(ring, s, z, out) for s in np.linspace(a, c, 5)], w, w)
        for s in (a, c): B.spar(self.b, mat, self.on(ring, s, zl, out), self.on(ring, s, zh, out), w)

    def lifering(self, ring, s, z, r=.31, tube=.085):
        c = self.on(ring, s, z, .11); n = self.out(ring, s); a = n.cross(B.UP); k = 20
        P = lambda i, q=r: c + a * q * math.cos(6.2832 * i / k) + B.UP * q * math.sin(6.2832 * i / k)
        self.b.tube('plastic', [P(i) for i in range(k + 1)], tube, 8, caps=False)
        for i in (2.5, 7.5, 12.5, 17.5): self.b.tube('rope', [P(i, r - .1) + n * .02, P(i) + n * .10, P(i, r + .1) + n * .02], .018, 4)


def shell(b):
    """the plating under the belting: round as the deck above, sharp at the water."""
    pts = BELTR.p; half = BELTR.half
    def at(i, k):
        x, y = pts[i]; q = x / half; zb = BELT(x); z = lerp(-1.2, 0, k + 1) if k < 0 else zb * k
        yw = min(3.95 * (1 - abs(q) ** 2.9), .97 * y) * (1 if k >= 0 else 1 + .45 * k); f = max(k, 0) ** 1.25
        return q * lerp(17.45 + .4 * min(k, 0), half, f), lerp(yw, y, f), z
    for r in (1, -1):
        h = Half(b, r)
        for mat, ks in (('boot', (-1, -.6, -.2, 0, .12)), ('hull', np.linspace(.12, 1, 9))): B.sheet(b, mat, [[h.p(*at(i, k)) for k in ks] for i in range(len(pts))]); b.soft.add(mat)
    # the belting: a heavy timber round her
    for r in (1, -1):
        h = Half(b, r); S = np.linspace(0, BELTR.S, 90)
        B.sweep(b, 'cap', [h.on(BELTR, s, BELT, .10) for s in S], .34, .20)
        z = BELT(18); h.b.plate('cap', [h.p(18.0, -.42, z - .1), h.p(18.41, -.12, z - .1), h.p(18.41, .12, z - .1), h.p(18.0, .42, z - .1)], (0, 0, .2))
        for s in np.arange(1, BELTR.S, 2.3): B.spar(b, 'iron', h.on(BELTR, s, at_h(BELT, -.11), .275), h.on(BELTR, s, at_h(BELT, .11), .275), .05)


def across(b, mat, ring, z, inset=.05, camber=0.0, flip=True, m=6):
    rows = [[V((C + x, y0 * max(y - inset, .001), z(x) + camber * (1 - y0 * y0) * min(1, y / 3))) for y0 in np.linspace(-1, 1, m + 1)] for x, y in ring.p]
    B.sheet(b, mat, rows, flip=not flip)


def lower(b, h):
    """the main deck: bulwark, side plates and their openings, posts, the gangway doors."""
    o = LOW.of
    h.wall('band', LOW, 0, LOW.S, BELT, RAIL); B.sweep(b, 'trim', [h.on(LOW, s, RAIL, .0) for s in np.linspace(0, LOW.S, 90)], .13, .07)
    b.tube('trim', [h.on(LOW, s, lambda x: lerp(BELT(x), RAIL(x), .55), .01) for s in np.linspace(o(12), o(-12), 60)], .02, 5)
    hi = at_h(UNDER, .02)
    # the plated-in lengths abreast her cabins
    for a, c, sill, holes in ((248, 490, 2.17, ((300, 358), (372, 486))), (697, 903, 1.92, ((728, 836), (864, 892))), (1027, 1290, 1.92, ((1064, 1092), (1118, 1270))), (1475, 1735, 2.17, ((1482, 1612), (1624, 1674), (1684, 1728)))):
        h.wall('band', LOW, o(px(a)), o(px(c)), at_h(RAIL, -.02), hi, [(o(px(p)), o(px(q)), sheer(sill - .1, .25), at_h(UNDER, -.10)) for p, q in holes])
    for p in (572, 600, 1388, 1430): h.b.tube('trim', [h.on(LOW, o(px(p)), RAIL, -.06), h.on(LOW, o(px(p)), hi, -.06)], .045, 8)
    for d in (0, 2.1, 4.4):                                               # the stanchions round her open ends
        for s in {d, LOW.S - d} if d else {0}: B.spar(b, 'trim', h.on(LOW, s, RAIL, -.05), h.on(LOW, s, hi, -.05), .11)
    for s, e in ((1.4, 2.1), (LOW.S - 1.4, LOW.S - 2.1)): b.tube('iron', [h.on(LOW, s, at_h(RAIL, .15), -.5), h.on(LOW, e, hi, -.3)], .03, 6)
    for a, c in ((500, 697), (1295, 1475)):                               # chains across the openings
        for z in (.25, .5): B.rope(b, h.on(LOW, o(px(a)), at_h(RAIL, z)), h.on(LOW, o(px(c)), at_h(RAIL, z)), .06, .014, 'pipe')
    # the lower gangway door, standing proud of her side, its battens and rails
    a, c = o(px(905)), o(px(1025)); f = lambda q: (lambda x: q)
    h.b.plate('trim', [h.on(LOW, s, f(z), .02) for s, z in ((a, .88), (c, .88), (c, 2.90), (a, 2.90))], h.out(LOW, a) * .12)
    for t in np.linspace(.08, .92, 7): B.spar(b, 'band', h.on(LOW, lerp(a, c, t), f(.98), .16), h.on(LOW, lerp(a, c, t), f(2.8), .16), .06)
    for z in (.84, 2.96): B.spar(b, 'iron', h.on(LOW, a - .5, f(z), .12), h.on(LOW, c + .5, f(z), .12), .07)
    # tyres and the rolled canvas between them
    for p, q in ((727, 818), (1167, 1260)):
        for t in (p, q): B.tyre(b, h.on(LOW, o(px(t)), 1.34, .15), h.out(LOW, o(px(t))), .43, .2); B.rope(b, h.on(LOW, o(px(t)), 1.75, .15), h.on(LOW, o(px(t)), 2.05, .02), r=.02)
        b.tube('sheet', [h.on(LOW, o(px(lerp(p, q, t))), 1.72 - .06 * math.sin(3.14 * t), .07) for t in np.linspace(.05, .95, 8)], [.05] + [.15] * 6 + [.05], 8)
    # the open deck at her end: bollards, windlass, rope, buoys, ventilators, the cabin front
    z = MAIN(15)
    b.lathe('iron', C + h.r * 15.0, h.r * .75, [(.34, z), (.22, z + .15), (.16, z + .5), (.30, z + .62), (.34, z + .8), (.12, z + .95)], 14)
    for y in (-1.85, 1.85):
        for d in (0, .55): b.lathe('iron', C + h.r * (14.2 + d), h.r * y, [(.13, z), (.13, z + .55), (.19, z + .56), (.19, z + .66)], 12)
    B.heap(b, 'iron', C + h.r * 16.1, h.r * .3, z + .1, .9, 1.7, .75, 3, strands=6)
    for k in range(5): B.coil(b, C + h.r * 15.1, -h.r * 1.5, z + .07 * k, .42 - .02 * k, 2, .035)
    for y in (-2.1, 2.1):                                              # cowl ventilators beside the cabin
        h.tube('lining', [(13.2, y, MAIN(13)), (13.2, y, 2.3), (13.3, y, 2.55), (13.6, y, 2.62)], [.16, .16, .22, .30], 14); h.tube('ink', [(13.58, y, 2.62), (13.62, y, 2.62)], .26, 14)
    P = [h.p(x, y, 0) for x, y in ((0, 1.5), (0, -1.5), (12.9, -1.5), (12.9, 1.5))]; P = [(p.x, p.y) for p in P]
    W = B.house(b, 'lining', P, P, .8, 3.0); W[2].windows(3, .42, .88, .22, .22, f=.05)
    for k in (1, 3): W[k].windows(7, .42, .85, .5, .75, f=.05)
    for y in (-.95, 0, .95):
        for t in range(16): a0, a1 = (6.2832 * (t + j) / 16 for j in (0, 1)); h.tube('float' if t % 4 else 'plastic', [(13.02, y + .3 * math.cos(w), MAIN(13) + .42 + .3 * math.sin(w)) for w in (a0, a1)], .07, 7)
    for x in np.arange(1.8, 12, 1.15):                                    # seats along the side
        for a, c, m in (((x, 2.15, 1.42), (x + .42, 3.6, 1.47), 'board'), ((x, 2.15, 1.47), (x + .05, 3.6, 1.95), 'board')): h.box(m, a, c)


RINGS = (69, 98, 133, 168, 210, 251, 295, 341, 388, 431, 476, 624, 672, 720, 766, 813, 865, 1107, 1160, 1209, 1258, 1305, 1350, 1500, 1546, 1590, 1636, 1680, 1729, 1770, 1812, 1849, 1884, 1914)
PANES = ((62, 82), (98, 130), (140, 173), (182, 220), (238, 270), (284, 327), (336, 378), (387, 428), (447, 480), (1495, 1528), (1548, 1590), (1600, 1642), (1653, 1695), (1711, 1742), (1760, 1800), (1810, 1848), (1857, 1887), (1903, 1924))


def upper(b, h):
    """the upper deck: the green strake, the white side with its windows, its open galleries and life rings."""
    o = UP2.of; sill, head = at_h(DECK2, .83), at_h(DECK2, 1.57)
    h.strip('band', UP2, 0, UP2.S, UNDER, DECK2, t=.10); b.tube('trim', [h.on(UP2, s, UNDER, .015) for s in np.linspace(0, UP2.S, 90)], .035, 6)
    holes = [(o(px(p)), o(px(q)), sill, head) for p, q in PANES] + [(o(px(p)), o(px(q)), sill, head) for p, q in ((866, 896), (1072, 1098))]
    low = lambda x: DECK2(x) + .42
    def curved(end, way):
        """the sill of an open gallery: level, sweeping up to its head at the end toward her stem."""
        def f(x):
            t = min(1, max(0, 1 - way * (end - x) / 1.35)); return lerp(low(x), head(x) - .12, 1 - math.sqrt(max(0, 1 - t ** 2.2)))
        return f
    G = ((508, 852, curved(px(508), 1)), (1112, 1472, curved(px(1472), -1)))
    h.wall('white', UP2, 0, UP2.S, DECK2, ROOF, holes + [(o(px(p)), o(px(q)), f, at_h(DECK2, 1.63)) for p, q, f in G])
    for a, c, zl, zh in holes: h.frame('frame', UP2, a, c, zl, zh)
    for p, q, f in G:
        for z in (.62, .88): b.tube('spar', [h.on(UP2, s, at_h(DECK2, z), -.03) for s in np.linspace(o(px(p + 22)), o(px(q - 22)), 12)], .022, 6)
        for t in np.linspace(0, 1, 5)[1:-1]: s = lerp(o(px(p)), o(px(q)), t); b.tube('spar', [h.on(UP2, s, low, -.03), h.on(UP2, s, at_h(DECK2, 1.6), -.03)], .035, 8)
        e = p + 18 if p < 900 else q - 18; k = 1 if p < 900 else -1      # the ladder in its rounded corner
        for d in (0, 16): b.tube('spar', [h.on(UP2, o(px(e + k * d)), at_h(DECK2, .95), .02), h.on(UP2, o(px(e + k * d)), at_h(DECK2, 1.6), .02)], .02, 5)
    for p in RINGS: h.lifering(UP2, o(px(p)), at_h(DECK2, .39))
    # the upper gangway door
    a, c = o(px(905)), o(px(1025)); f = lambda q: (lambda x: q)
    b.plate('white', [h.on(UP2, s, f(z), .02) for s, z in ((a, 3.26), (c, 3.26), (c, 5.40), (a, 5.40))], h.out(UP2, a) * .12)
    for t in (0, .27, .5, .74, 1): B.spar(b, 'ink' if t in (0, 1) else 'steel', h.on(UP2, lerp(a, c, t), f(3.24), .15), h.on(UP2, lerp(a, c, t), f(5.42), .15), .05)
    B.spar(b, 'ink', h.on(UP2, a, f(5.44), .15), h.on(UP2, c, f(5.44), .15), .05)
    # a lamp on her stem
    q = h.p(17.54, 0, 3.72); b.box('ink', q - V((.08, .13, 0)), q + V((.08, .13, .62))); h.tube('lamp', [(17.62, 0, 3.86), (17.62, 0, 4.12)], .075, 10)
    # inside: benches in rows, tube lamps under the roof
    for x in np.arange(1.9, 13.5, 1.05):
        w = min(3.55, UP2.at(UP2.of(x + .6))[1] - .45)
        for s in (-1, 1): h.box('board', (x, s * .5, 3.75), (x + .42, s * w, 3.80)); h.box('board', (x, s * .5, 3.80), (x + .06, s * w, 4.25)); h.box('iron', (x + .1, s * 1.2, 3.4), (x + .3, s * 1.26, 3.75)); h.box('iron', (x + .1, s * (w - .5), 3.4), (x + .3, s * (w - .44), 3.75))
    for x in np.arange(2.6, 14, 2.8):
        for s in (-1, 1): h.box('lamp', (x - .5, s * 1.9 - .05, 5.28), (x + .5, s * 1.9 + .05, 5.34))


def star(b, c, a, v, n, r, mat='ink'):
    q = [c + (a * math.sin(6.2832 * k / 10) + v * math.cos(6.2832 * k / 10)) * (r if k % 2 == 0 else r * .4) for k in range(10)]
    b.mesh(mat, [p + n * .02 for p in q] + [c + n * .02], [(k, (k + 1) % 10, 10) for k in range(10)] + [((k + 1) % 10, k, 10) for k in range(10)])


def top(b, h):
    """on the roof: rafts, air conditioners, lamp screens, mast."""
    z = lambda x, y=0: ROOF(x) + .24 * (1 - (y / 4.21) ** 2)
    for p, red in ((592, False), (823, True), (1144, True), (1389, True)):          # life rafts in their cradles
        x, y = px(p), 2.95; q = z(x, y) + .36
        for a, c, m in ((-.95, -.28, 'plastic'), (-.28, .28, 'float' if red else 'plastic'), (.28, .95, 'plastic')): h.tube(m, [(x + a, y, q), (x + c, y, q)], .33, 14)
        for a in (-.8, -.3, .3, .8): h.tube('steel', [(x + a - .02, y, q), (x + a + .02, y, q)], .345, 14)
        for a in (-.6, .6): h.box('steel', (x + a - .05, y - .32, z(x, 3.4) - .05), (x + a + .05, y + .32, q - .15))
    q = z(8.7, 1.2); h.box('plastic', (8.2, .6, q), (9.25, 1.7, q + .62)); h.tube('iron', [(8.72, 1.7, q + .32), (8.72, 1.72, q + .32)], .24, 16)
    for s in (-1, 1): h.box('ink', (9.35, s * 3.3 - .05, z(9.6, 3.3) - .05), (9.95, s * 3.3 + .28, z(9.6, 3.3) + .52))      # the screens of her side lights
    for x, y, w, d, k in ((4.0, -.4, 1.5, 1.0, .34), (6.4, .3, .9, .9, .5), (11.0, -1.0, .8, .8, .3)): q = z(x, y); h.box('white', (x, y, q - .06), (x + w, y + d, q + k))
    x = 12.9; q = z(x)                                                     # the mast, two legs aft of it, its yard and lamps
    h.tube('spar', [(x, 0, q - .05), (x, 0, q + .35), (x, 0, 8.6), (x, 0, 10.8)], [.21, .14, .11, .07], 12); h.tube('spar', [(x, 0, 10.8), (x, 0, 10.88)], .12, 10); h.tube('pipe', [(x, 0, 10.88), (x, 0, 11.3)], .014, 5)
    for s in (-1, 1): h.tube('spar', [(x, 0, 9.2), (x - 1.35, s * .8, z(x - 1.3, .8))], .045, 8); h.tube('wire', [(x, 0, 9.2), (x + .4, s * 3.3, z(x, 3.3))], .012, 4)
    h.tube('spar', [(x, -.85, 9.5), (x, .85, 9.5)], .032, 8); h.tube('spar', [(x - .6, -.25, 7.2), (x - .6, .25, 7.2)], .025, 6)
    for k, m in ((9.85, 'ink'), (8.1, 'ink')): h.tube(m, [(x + .16, 0, k - .16), (x + .16, 0, k + .02)], .10, 12); h.tube('lamp', [(x + .16, 0, k + .02), (x + .16, 0, k + .14)], .075, 12); h.tube(m, [(x + .16, 0, k + .14), (x + .16, 0, k + .2)], .10, 12); h.box('ink', (x - .02, -.2, k - .2), (x + .28, .2, k - .16))
    # her dressing lines, with bulbs on them
    for a, c, sag, n in (((x, 0, 9.4), (1.1, 0, 7.15), .55, 22), ((x, 0, 9.4), (17.2, 0, 5.78), .35, 11)): B.rope(b, h.p(*a), h.p(*c), sag, .012, 'wire', 14); B.garland(b, h.p(*a), h.p(*c), sag, n)


def funnel(b):
    n = 32; oval = lambda k, z, g=0: V((C + (1.03 + g) * math.cos(6.2832 * k / n), (.78 + g) * math.sin(6.2832 * k / n), z))
    for mat, z0, z1, g in (('side', 5.45, 6.10, 0), ('ink', 6.10, 6.14, .02), ('white', 6.14, 6.74, 0), ('ink', 6.74, 7.2, .02)): B.sheet(b, mat, [[oval(k, z0, g), oval(k, z1, g)] for k in range(n + 1)]); b.soft.add('side')
    b.mesh('ink', [oval(k, 7.19, .02) for k in range(n)], [tuple(range(n))])
    for x in (-.45, .35): b.tube('iron', [(C + x, 0, 7.1), (C + x, 0, 7.42), (C + x + .22, 0, 7.55)], .15, 10)
    for s in (-1, 1):
        for x in (-.55, .55):
            y = .78 * math.sqrt(1 - (x / 1.03) ** 2); n_ = V((x / 1.03 ** 2, s * y / .78 ** 2, 0)).normalized(); star(b, V((C + x, s * y, 6.44)), n_.cross(B.UP), B.UP, n_, .19)
        star(b, V((C + s * 1.03, 0, 6.44)), V((0, 1, 0)), B.UP, V((s, 0, 0)), .19)


LAMPS = [('point', (C + x, y, 5.05), None, Y.FLOOD, 26) for x in np.arange(-13.5, 14, 3.0) for y in (-1.9, 1.9)] + [('point', (C + x, s * 2.9, 2.72), None, Y.WARM, 18) for x in np.arange(-10, 10.5, 4.0) for s in (-1, 1)] \
    + [('point', (C + s * 14.9, 0, 2.85), None, Y.FLOOD, 15) for s in (-1, 1)] + [('point', (C, s * 4.9, 5.3), None, Y.WARM, 10) for s in (-1, 1)] + [('point', (C + s * 11.8, 0, 7.6), None, Y.WARM, 16) for s in (-1, 1)]


def names(b):
    """星 HEUNG SHING STAR 香 near both ends of both sides, her port on each end."""
    out = []
    for r in (1, -1):
        h = Half(b, r)
        for text, height, s0, z in (('星HEUNG SHING STAR香', .30, 5.2, .27), ('星HEUNG SHING STAR香', .30, LOW.S - 5.2, .27), ('HEUNG SHING', .22, 0, .30)):
            def place(u, v, h=h, s0=s0, z=z):
                s = s0 + u; g = h if s >= 0 else Half(b, -h.r)               # round her end the other half begins
                if s < 0: s = LOW.S + s
                x, y, nx, ny = LOW.at(s); return g.p(x + nx * .035, y + ny * .035, RAIL(x) - z + v - height / 2)
            out.append((text, height, 'gold', [place]))
    return out


def build(look='grey', pose='port'):
    sc = K.reset_scene(48); coll = bpy.data.collections.new('Star Ferry'); sc.collection.children.link(coll)
    b = B.Batch(); shell(b)
    across(b, 'deck', LOW, MAIN, .06); across(b, 'ceil', UP2, at_h(UNDER, .02), .06, flip=False); across(b, 'floor', UP2, at_h(DECK2, .02), .06)
    across(b, 'ceil', UP2, at_h(ROOF, -.06), .06, .2, flip=False); across(b, 'updeck', UP2, ROOF, 0, .24, m=10); b.soft.add('updeck')
    b.box('white', (C - 1.1, -.85, 3.3), (C + 1.1, .85, 5.5)); funnel(b)
    for r in (1, -1): h = Half(b, r); lower(b, h); upper(b, h); top(b, h)
    B.finish(b, DAY, look, coll, LAMPS, names(b), age=.62, weed=(.03, .22), panes=((1.0, .74, .44), .45))
    return coll


if __name__ == '__main__':
    B.run(build, 'starferry', L, 9.6, TOP, {'near': ((.75, -.62, .42), 17, (28, 0, 4.0), (1600, 1100)), 'aft': ((.55, -.8, .30), 15, (C, 0, 4.0), (1600, 1100))}, HERE)
