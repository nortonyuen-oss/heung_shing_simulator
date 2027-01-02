"""What a container terminal is put together from, true to scale in metres: the quay crane, the yard's gantry crane, the lamp mast, boxes, lorries.

Measured from photographs of the terminals at Kwai Chung: one camera was worked back from fourteen containers (a standard
size) and the horizon, to about a pixel; the yard crane's span then came out at 23.7 m, a maker's own figure being 23.6."""
import math
import random

from mathutils import Vector as V

BOX40, BOX20, WIDE, TIER = 12.19, 6.06, 2.44, 2.591
COLOURS = ('rust', 'rust2', 'blue', 'navy', 'sky', 'grey', 'white', 'green', 'teal', 'orange', 'red')
LADEN = ('rust',) * 7 + ('rust2',) * 5 + ('blue',) * 4 + ('navy',) * 3 + ('sky',) * 3 + ('grey',) * 4 + ('white',) * 4 + ('green',) * 4 + ('teal',) + ('orange',) * 2 + ('red',) * 3
EMPTY = ('white',) * 7 + ('sky',) * 6 + ('teal',) * 4 + ('green',) * 5 + ('grey',) * 3 + ('rust',) * 3 + ('navy',) * 2


MASTS, RTGS, CRANES, SIGNS, GLOWS = [], [], [], [], []       # where the lamps, the names and the washes of light go: for port_paint
EXTRA = (MASTS, RTGS, CRANES, SIGNS, GLOWS)


class At:
    """a place to build at: x, y, z and a quarter turn; what is put there is written into the batch where it stands."""

    def __init__(self, b, x=0.0, y=0.0, z=0.0, turn=0):
        self.b, self.o, self.c, self.s, self.turn = b, V((x, y, z)), *((1, 0), (0, 1), (-1, 0), (0, -1))[turn % 4], turn % 4

    def p(self, q): return self.o + V((q[0] * self.c - q[1] * self.s, q[0] * self.s + q[1] * self.c, q[2]))
    def v(self, q): return V((q[0] * self.c - q[1] * self.s, q[0] * self.s + q[1] * self.c, q[2]))
    def box(self, m, a, c): self.b.box(m, self.p(a), self.p(c))
    def tube(self, m, pts, r, *k, **w): self.b.tube(m, [self.p(q) for q in pts], r, *k, **w)
    def mesh(self, m, pts, faces): self.b.mesh(m, [self.p(q) for q in pts], faces)
    def poly(self, m, pts): self.b.poly(m, [self.p(q) for q in pts])
    def plate(self, m, pts, d): self.b.plate(m, [self.p(q) for q in pts], self.v(d))
    def ball(self, m, c, *k): self.b.ball(m, self.p(c), *k)

    def beam(self, m, p, q, w, h=None):
        """a girder of rectangular section from p to q: w across, h deep."""
        p, q, h = V(p), V(q), h or w; t = (q - p).normalized(); a = t.cross(V((0, 0, 1))); a = a.normalized() if a.length > 1e-3 else V((1, 0, 0)); u = a.cross(t)
        c = [e + a * (i * w / 2) + u * (j * h / 2) for e in (p, q) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        self.mesh(m, c, [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)])

    def rail(self, m, pts, h=1.1, gap=2.0, r=.045):
        """a handrail."""
        for k in (h, h * .52): self.tube(m, [(x, y, z + k) for x, y, z in pts], r, 4)
        seen = []
        for p, q in zip(pts, pts[1:]):
            p, q = V(p), V(q); n = max(1, round((q - p).length / gap))
            for i in range(n + 1):
                e = p.lerp(q, i / n)
                if all((e - o).length > .05 for o in seen): seen.append(e); self.tube(m, [e, e + V((0, 0, h))], r, 4)


# ── boxes ──
def _shell(n):
    """a container's pressed walls and roof, n metres long: (points, faces), its corner at the origin, lying along x."""
    P, F = [], []
    def strip(line, a, c):                                 # the folded line, swept from a to c
        k = len(P); m = len(line); P.extend([tuple(V(q) + V(a)) for q in line] + [tuple(V(q) + V(c)) for q in line]); return [(k + i, k + i + 1, k + m + i + 1, k + m + i) for i in range(m - 1)]
    e, t, d = .16, TIER, .05; L = n - 2 * e; c = max(6, round(L / .56)); f = [(e + L * (i + u) / c, w) for i in range(c) for u, w in ((0, 0), (.3, 0), (.5, 1), (.8, 1))] + [(e + L, 0)]
    F += strip([(x, .03 + d * w, 0) for x, w in f], (0, 0, .15), (0, 0, t - .1)); F += [q[::-1] for q in strip([(x, WIDE - .03 - d * w, 0) for x, w in f], (0, 0, .15), (0, 0, t - .1))]
    F += strip([(x, 0, t - .03 - .035 * w) for x, w in f], (0, .08, 0), (0, WIDE - .08, 0))
    def bx(a, b):
        k = len(P); (x0, y0, z0), (x1, y1, z1) = a, b; P.extend([(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]); F.extend(tuple(k + i for i in q) for q in ((0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)))
    for x in (0, n - e): [bx((x, y, 0), (x + e, y + .14, t)) for y in (0, WIDE - .14)]; bx((x, 0, t - .13), (x + e, WIDE, t)); bx((x, 0, 0), (x + e, WIDE, .16))
    for y in (0, WIDE - .1): bx((0, y, 0), (n, y + .1, .16)); bx((0, y, t - .11), (n, y + .1, t))
    bx((.03, .1, .1), (.09, WIDE - .1, t - .1)); bx((n - .09, .1, .1), (n - .03, WIDE - .1, t - .1)); return P, F


SHELL = {}


def container(a, x, y, z, colour, n=BOX40, doors=1):
    """a box with its corner at (x, y, z), lying along x; doors: which end they are at."""
    if n not in SHELL: SHELL[n] = _shell(n)
    P, F = SHELL[n]; a.mesh('c_' + colour, [(x + p, y + q, z + r) for p, q, r in P], F); e = x + n if doors > 0 else x; s = .03 if doors > 0 else -.03
    if colour == 'green' and n > 8: [SIGNS.append(('line', a.p((x + n * .5, y + (WIDE if q > 0 else 0), z + TIER / 2)), a.v((-q, 0, 0)), a.v((0, q, 0)))) for q in (-1, 1)]
    for k in (.42, .86, 1.58, 2.02): a.tube('c_bar', [(e + s * .2, y + k, z + .2), (e + s * .2, y + k, z + TIER - .18)], .035, 4)
    a.box('c_gap', (e - .01, y + WIDE / 2 - .015, z + .15), (e + s * .3, y + WIDE / 2 + .015, z + TIER - .13))


def stack(a, x, y, tiers, rnd, mix=LADEN, z=0.0, twenty=.16):
    """a pile of boxes on one slot: now and then two short ones in place of a long one."""
    for k in range(tiers):
        h = z + k * (TIER + .02); c = rnd.choice(mix)
        if k == 0 and rnd.random() < twenty and tiers < 4:
            container(a, x, y, h, c, BOX20, -1); container(a, x + BOX40 - BOX20, y, h, rnd.choice(mix), BOX20, 1)
        else: container(a, x, y, h, c, BOX40, rnd.choice((-1, 1)))


# ── lorries ──
def wheels(a, x, half, r=.5, w=.3, twin=False):
    for s in (-1, 1): y0, y1 = s * half, s * (half - (w * 2 if twin else w)); a.tube('tyre', [(x, y0, r), (x, y1, r)], r, 12); a.tube('hub', [(x, y0 + s * .012, r), (x, y0 - s * .03, r)], r * .52, 10)


def tractor(a, cab='cabred'):
    """a cab-over tractor on two axles, its nose at x = 0, running to -x, with the wind deflector on its roof (the yard's plain copy of vehicle-models-draft/lorry)."""
    a.box('chassis', (-5.6, -.42, .62), (-.3, .42, .95)); wheels(a, -1.45, 1.22); wheels(a, -4.65, 1.24, twin=True)
    P = [(-.02, .55), (.0, 1.0), (-.05, 1.75), (-.42, 2.85), (-2.25, 2.95), (-2.25, .95), (-2.0, .95), (-1.95, .55)]; a.plate(cab, [(x, -1.23, z) for x, z in P], (0, 2.46, 0))
    a.mesh(cab, [(-.55, -1.1, 2.86), (-.55, 1.1, 2.86), (-2.3, 1.2, 2.94), (-2.3, -1.2, 2.94), (-1.2, -1.0, 3.3), (-1.2, 1.0, 3.3), (-2.3, 1.15, 3.72), (-2.3, -1.15, 3.72)], [(0, 1, 5, 4), (4, 5, 6, 7), (3, 7, 6, 2), (0, 4, 7, 3), (1, 2, 6, 5)])
    a.mesh('glass', [(-.045, -1.1, 1.82), (-.045, 1.1, 1.82), (-.375, 1.04, 2.78), (-.375, -1.04, 2.78)], [(0, 1, 2, 3)]); [a.mesh('glass', [(-1.45, s * 1.24, 1.85), (-.35, s * 1.24, 1.8), (-.62, s * 1.24, 2.68), (-1.45, s * 1.24, 2.7)], [(0, 1, 2, 3)] if s < 0 else [(3, 2, 1, 0)]) for s in (-1, 1)]
    a.box('dark', (-.03, -.8, 1.0), (.03, .8, 1.5)); a.box('tank', (-3.5, -1.18, .5), (-2.6, -.5, 1.1)); a.box('tank', (-3.6, .5, .5), (-2.6, 1.18, 1.1)); [a.box('lampglass', (.0, s * .92 - .2, .74), (.03, s * .92 + .2, .94)) for s in (-1, 1)]


def chassis(a, x=-3.95, z=0.0, colour='chassis', n=12.4, legs=True):
    """a skeletal trailer, its front end at x, running to -x."""
    for s in (-1, 1): a.box(colour, (x - n, s * .55 - .09, z + 1.0), (x, s * .55 + .09, z + 1.38))
    for u in (0.1, .33, .62, .99): a.box(colour, (x - n * u - .12, -1.2, z + 1.16), (x - n * u + .12, 1.2, z + 1.4))
    for u in (n - 3.9, n - 2.6, n - 1.3): wheels(a if not z else At(a.b, *(a.p((0, 0, z))), a.turn), x - u, 1.22, .48, twin=True)
    if legs: [a.box('dark', (x - 2.6, s * .7 - .07, z + .15), (x - 2.4, s * .7 + .07, z + 1.05)) for s in (-1, 1)]


def lorry(a, load=None, cab='cabred', rnd=None):
    """a tractor and its trailer, 16.4 m from nose to tail; load: a container's colour, or None."""
    tractor(a, cab); chassis(a, legs=False)
    if load: container(a, -3.95 - 12.3, -WIDE / 2, 1.42, load)


# ── the lamp mast ──
def mast(a, h=39.5, foot=4.0, top=2.5, lit=True):
    """a white lattice mast: its feet striped yellow and black, a platform and rings of floodlights at the top."""
    MASTS.append(a.p((0, 0, h))); half = lambda z: (foot + (top - foot) * min(1, z / h)) / 2; C = ((-1, -1), (1, -1), (1, 1), (-1, 1)); n = 13
    for i, j in C:
        for k in range(8): z0, z1 = .5 + .75 * k, .5 + .75 * (k + 1); a.beam('yellow' if k % 2 else 'black', (i * half(z0), j * half(z0), z0), (i * half(z1), j * half(z1), z1), .34)
        a.beam('mast', (i * half(6.5), j * half(6.5), 6.5), (i * half(h), j * half(h), h), .28); a.box('yellow', (i * half(0) - .55, j * half(0) - .55, 0), (i * half(0) + .55, j * half(0) + .55, .5))
    for k in range(n + 1):
        z = .9 + (h - 1.2) * k / n; w = half(z); z1 = .9 + (h - 1.2) * (k + 1) / n; w1 = half(z1)
        for (i, j), (p, q) in zip(C, C[1:] + C[:1]):
            a.beam('mast', (i * w, j * w, z), (p * w, q * w, z), .15)
            if k < n: a.beam('mast', (i * w, j * w, z), (p * w1, q * w1, z1), .12); a.beam('mast', (p * w, q * w, z), (i * w1, j * w1, z1), .12)
    for z in (h * .34, h * .67): a.box('mast', (-half(z) - .2, -half(z) - .2, z), (half(z) + .2, half(z) + .2, z + .14)); a.rail('mast', [(i * (half(z) + .2), j * (half(z) + .2), z + .14) for i, j in C + C[:1]])
    a.box('mast', (-2.4, -2.4, h), (2.4, 2.4, h + .22)); a.rail('mast', [(i * 2.35, j * 2.35, h + .2) for i, j in C + C[:1]], gap=1.2)
    for z, r in ((h + 1.5, 2.3), (h + 3.0, 1.5)):
        for i, j in C: a.beam('mast', (i * .7, j * .7, h), (i * .7, j * .7, z + .2), .14)
        a.tube('mast', [(r * math.cos(t * math.pi / 6), r * math.sin(t * math.pi / 6), z) for t in range(13)], .07, 4)
        for t in range(12 if r > 2 else 8):
            g = 2 * math.pi * t / (12 if r > 2 else 8); d = V((math.cos(g), math.sin(g), 0)); p = d * r + V((0, 0, z)); s = V((-d.y, d.x, 0)); u = V((0, 0, 1))
            a.mesh('floodbox', [p + s * i * .33 + u * (j * .26) + d * k for k in (0, .34) for i, j in C], [(3, 2, 1, 0), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]); a.mesh('flood', [p + s * i * .3 + u * (j * .23) + d * .35 for i, j in C], [(0, 1, 2, 3)])


# ── the yard's gantry crane ──
SPAN, RTG_TOP = 23.6, 24.6


def rtg(a, trolley=.35, hook=14.0, load=None):
    """a rubber-tyred gantry crane over six rows and a lorry lane. It spans y from 0 to 23.6, straddling x = 0; trolley: how far along the span, hook: the spreader's height."""
    X = 3.7; RTGS.append((a.p((0, 0, 22.9)), a.v((0, SPAN, 0))))
    for s in (-1, 1): [a.box('amber', (s * (X - .62) - .2, y - .45, 22.66), (s * (X - .62) + .2, y + .45, 22.88)) for y in (2.8, 7.3, 11.8, 16.3, 20.8)]; [a.box('amber', (s * (X + 1.3) - .06, y - .35, 23.9), (s * (X + 1.3) + .06, y + .35, 24.2)) for y in (1.5, 8.4, 15.2, 22.1)]
    for y in (0, SPAN):
        o = 1 if y else -1
        for x in (-5.0, -3.4, 3.4, 5.0): a.tube('tyre', [(x, y - .3, .78), (x, y + .3, .78)], .78, 14); a.tube('hub', [(x, y - .32, .78), (x, y + .32, .78)], .4, 10)
        for x in (-4.2, 4.2): a.box('rtg', (x - 1.3, y - .34, 1.35), (x + 1.3, y + .34, 1.75)); a.box('rtg', (x - .5, y - .4, 1.6), (x + .5, y + .4, 2.1))
        a.box('rtg', (-5.0, y - .42, 2.0), (5.0, y + .42, 2.95))                                              # the sill
        for s in (-1, 1):
            a.beam('rtg', (s * X, y, 2.9), (s * X, y, 22.9), .82, .95); a.beam('rtg', (s * X, y, 9.5), (0, y, 3.0), .3); a.beam('rtg', (s * X, y, 18.5), (0, y, 22.9), .28)
        a.box('rtg', (-X, y - .3, 22.5), (X, y + .3, 23.3)); a.box('rtg', (-X, y - .2, 9.3), (X, y + .2, 9.8))
        if y == 0: a.box('genset', (-2.7, y - 1.75, 2.0), (1.5, y - .42, 4.7)); a.box('dark', (-2.3, y - 1.78, 2.5), (-.6, y - 1.74, 4.2)); a.tube('dark', [(-1.9, y - 1.1, 4.7), (-1.9, y - 1.1, 5.9)], .14, 8)
        else: a.box('genset', (-1.3, y + .42, 2.1), (2.3, y + 1.45, 4.4))
        a.rail('rtg', [(-4.6, y + o * .5, 2.95), (4.6, y + o * .5, 2.95)])
    for s in (-1, 1):
        a.box('rtg', (s * X - .42, -.9, 22.9), (s * X + .42, SPAN + .9, 24.5)); a.box('steel', (s * X - .08, -.6, 24.5), (s * X + .08, SPAN + .6, 24.62)); a.box('rtg', (s * (X + .42), -.9, 24.3), (s * (X + 1.25), SPAN + .9, 24.38)); a.rail('rtg', [(s * (X + 1.2), -.9, 24.38), (s * (X + 1.2), SPAN + .9, 24.38)], gap=2.4)
    for k in range(5):                                                                                       # the ladder up one leg
        z = 3 + 4.0 * k; a.box('rtg', (X + .45, -1.0, z + 3.6), (X + 1.75, .4, z + 3.7)); a.beam('rtg', (X + .7 + (k % 2) * .7, -.9, z), (X + .7 + (k % 2) * .7, .3, z + 3.6), .5, .08); a.rail('rtg', [(X + 1.7, -1.0, z + 3.7), (X + 1.7, .4, z + 3.7)], gap=1.4)
    y = 2.6 + (SPAN - 5.2) * trolley
    a.box('rtg', (-X - .3, y - 2.6, 24.62), (X + .3, y + 2.6, 25.0)); a.box('machine', (-2.9, y - 1.9, 25.0), (-.4, y + 1.6, 26.5)); a.box('white', (.3, y - 1.7, 25.0), (2.9, y + 1.1, 26.9)); a.tube('machine', [(-2.4, y + 2.1, 25.7), (1.8, y + 2.1, 25.7)], .5, 12); a.rail('rtg', [(-X, y - 2.6, 25), (X, y - 2.6, 25), (X, y + 2.6, 25), (-X, y + 2.6, 25), (-X, y - 2.6, 25)])
    cabin(a, X - 2.9, y + 2.9, 20.3); spreader(a, 0, y, hook, 24.6, load)


def cabin(a, x, y, z, w=1.9, d=2.2, h=2.3):
    """the driver's cabin, hanging, glass in front and below."""
    a.box('white', (x - w / 2, y - d / 2, z + h - .25), (x + w / 2, y + d / 2, z + h)); a.box('glass', (x - w / 2 + .06, y - d / 2 + .06, z + .1), (x + w / 2 - .06, y + d / 2 - .06, z + h - .25)); a.box('white', (x - w / 2, y - d / 2, z), (x + w / 2, y + d / 2, z + .55))
    for i in (-1, 1): [a.box('white', (x + i * (w / 2 - .05) - .05, y + j * (d / 2 - .05) - .05, z), (x + i * (w / 2 - .05) + .05, y + j * (d / 2 - .05) + .05, z + h)) for j in (-1, 1)]
    for i in (-.6, .6): a.beam('dark', (x + i, y, z + h), (x + i, y, z + h + 1.5), .12)


def spreader(a, x, y, z, top, load=None):
    """the lifting frame on its ropes, a 40 ft box long; load: the colour of the box it holds."""
    for s in (-1, 1):
        a.box('yellow', (x - 5.9, y + s * .75 - .12, z), (x + 5.9, y + s * .75 + .12, z + .35)); a.box('yellow', (x + s * 6.0 - .16, y - 1.2, z - .1), (x + s * 6.0 + .16, y + 1.2, z + .3))
        for t in (-1, 1): a.tube('rope', [(x + s * 1.5, y + t * .6, z + 1.2), (x + s * 2.1, y + t * 1.1, top)], .035, 4); a.tube('rope', [(x + s * 1.2, y + t * .6, z + 1.2), (x + s * 1.7, y + t * 1.1, top)], .035, 4)
    a.box('yellow', (x - 2.2, y - .95, z + .35), (x + 2.2, y + .95, z + 1.0)); a.box('machine', (x - 1.4, y - .6, z + 1.0), (x + 1.4, y + .6, z + 1.35))
    if load: container(a, x - BOX40 / 2, y - WIDE / 2, z - TIER - .1, load)


# ── the quay crane ──
GAUGE, LEGS, DECK, APEX, REACH, BACK = 24.4, 20.0, 44.0, 67.0, 63.0, 23.0         # rail to rail, leg to leg along the quay, the portal beams' foot, the top, beyond the water-side rail, behind the land-side rail
GX, HINGE, RAISE = 4.2, (-2.6, 42.9), 80                                          # the twin girders' half spacing, where the boom turns (y, z), how steeply it stands when raised


def crane(a, pose='down', trolley=-34.0, hook=22.0, load=None, number=3):
    """a ship-to-shore crane. The water-side rail is y = 0, the land-side rail y = 24.4, the sea towards -y; it stands across x = 0."""
    X = LEGS / 2; f = 'crane'; CRANES.append((a.p((0, 0, 0)), pose))
    for s in (-1, 1): [a.box('amber', (s * GX - .3, y - .5, HINGE[1] - 1.32), (s * GX + .3, y + .5, HINGE[1] - 1.12)) for y in (4.5, 12, 19.5)]; [a.box('amber', (s * (X + .62) - .12, y - .35, 13.6), (s * (X + .62) + .12, y + .35, 14.0)) for y in (5, 12, 19)]
    for y in (0, GAUGE):
        for s in (-1, 1):                                                                                     # eight wheels to a corner, under their balancing beams
            for k in range(8): x = s * X + (k - 3.5) * 1.12; a.tube('wheel', [(x, y - .17, .36), (x, y + .17, .36)], .36, 12)
            for k in (-1, 1): a.box(f, (s * X + k * 2.24 - 1.75, y - .3, .62), (s * X + k * 2.24 + 1.75, y + .3, 1.45)); a.box('machine', (s * X + k * 2.24 - .5, y - .75, .7), (s * X + k * 2.24 + .5, y - .3, 1.3))
            a.box(f, (s * X - 3.1, y - .42, 1.5), (s * X + 3.1, y + .42, 2.35)); a.box(f, (s * X - .8, y - .6, 2.2), (s * X + .8, y + .6, 3.4)); a.box('yellow', (s * (X + 4.7) - .25, y - .25, .55), (s * (X + 4.7) + .25, y + .25, 1.1))
            a.beam(f, (s * X, y, 3.2), (s * X, y, DECK + 1.1), 1.5, 1.7)                                      # the legs
            a.plate(f, [(s * (X - .7), y - .7, 5.3), (s * (X - 3.0), y - .7, 5.3), (s * (X - .7), y - .7, 8.0)], (0, 1.4, 0)); a.plate(f, [(s * (X - .7), y - .5, DECK), (s * (X - 3.4), y - .5, DECK), (s * (X - .7), y - .5, DECK - 3.4)], (0, 1.0, 0))
        a.box(f, (-X - .79, y - .75, 3.3), (X + .79, y + .75, 5.4)); a.box(f, (-X - 1.1, y - .89, DECK), (X + 1.1, y + .89, DECK + 2.2))                       # sill and portal beam
        o = -1 if y == 0 else 1; a.rail(f, [(-X, y + o * .7, DECK + 2.2), (X, y + o * .7, DECK + 2.2)])
    for s in (-1, 1):
        a.box(f, (s * X - .55, .8, 12.9), (s * X + .55, GAUGE - .8, 14.3)); a.rail(f, [(s * (X + .5), .9, 14.3), (s * (X + .5), GAUGE - .9, 14.3)]); a.beam(f, (s * X, .5, DECK - 1), (s * X, GAUGE - .6, 15.0), .95)   # the tie and the long brace
        a.box(f, (s * X - .4, .8, DECK + .3), (s * X + .4, GAUGE - .8, DECK + 1.5))
        a.beam(f, (s * X, 0, DECK + 2.1), (s * 5.0, .8, APEX), 1.05); a.beam(f, (s * 5.0, 1.0, APEX - .3), (s * 6.3, GAUGE, DECK + 2.2), .78); a.beam(f, (s * 8.1, .3, DECK + 10.6), (s * 5.66, 12.4, DECK + 12.6), .4)            # the tall frame
        # the fixed girders, from the hinge back over the yard
        a.box(f, (s * GX - .6, HINGE[0], HINGE[1] - 1.1), (s * GX + .6, GAUGE + BACK, HINGE[1] + 1.0)); a.box(f, (s * (GX + .6), 1, HINGE[1] + .8), (s * (GX + 1.7), GAUGE + BACK, HINGE[1] + .9)); a.rail(f, [(s * (GX + 1.65), 1.2, HINGE[1] + .9), (s * (GX + 1.65), GAUGE + BACK, HINGE[1] + .9)], gap=2.6)
        for y in (GAUGE, 0): a.box(f, (s * GX - .5, y - .6, HINGE[1] + .9), (s * GX + .5, y + .6, DECK + .1))
    a.box(f, (-8.5, .2, DECK + 10.1), (8.5, .6, DECK + 11.0)); a.box(f, (-5.9, .1, APEX - .6), (5.9, 1.6, APEX + .9)); a.box(f, (-6.3, -1.1, APEX + .9), (6.3, 2.6, APEX + 1.02)); a.rail(f, [(-6.3, -1.1, APEX + 1), (6.3, -1.1, APEX + 1), (6.3, 2.6, APEX + 1), (-6.3, 2.6, APEX + 1), (-6.3, -1.1, APEX + 1)], gap=1.6)
    for x in (-3.4, -1.6, 1.6, 3.4): a.tube('machine', [(x - .28, .4, APEX + 1.9), (x + .28, .4, APEX + 1.9)], .85, 14); a.box(f, (x - .45, .1, APEX + 1), (x - .33, .7, APEX + 2)); a.box(f, (x + .33, .1, APEX + 1), (x + .45, .7, APEX + 2))
    a.tube('warn', [(5.6, 1.9, APEX + 1), (5.6, 1.9, APEX + 3.6)], .06, 5); a.ball('warnlamp', (5.6, 1.9, APEX + 3.7), .22, 8, 6)
    # behind: the end platform, the cable loops
    y = GAUGE + BACK; a.box(f, (-GX - .6, y - 1.0, HINGE[1] - 1.0), (GX + .6, y, HINGE[1] + .9)); a.box(f, (-6.4, y - 5.5, HINGE[1] - 1.5), (6.4, y + .9, HINGE[1] - 1.35)); a.rail(f, [(-6.4, y - 5.5, HINGE[1] - 1.35), (-6.4, y + .9, HINGE[1] - 1.35), (6.4, y + .9, HINGE[1] - 1.35), (6.4, y - 5.5, HINGE[1] - 1.35)])
    a.box('machine', (-2.4, y - 2.9, HINGE[1] - .2), (2.4, y - 1.2, HINGE[1] + 1.5)); a.box(f, (-GX, GAUGE + 9, HINGE[1] - .6), (GX, GAUGE + 10, HINGE[1] + .5))
    for k in range(7): a.tube('dark', [(-GX - 1.0, y - 1 - 2.1 * k - 1.05 + 1.05 * math.cos(t), HINGE[1] - .9 - 2.3 * math.sin(t)) for t in (0, .5, 1.1, 1.57, 2.0, 2.6, math.pi)], .07, 4)
    house(a, number); stairs(a, X); reel(a, X)
    for s in (-1, 1): [a.box('flood', (s * (GX + 1.65) - .24, y - .24, HINGE[1] + 2.0), (s * (GX + 1.65) + .24, y + .24, HINGE[1] + 2.45)) for y in (GAUGE + 4, GAUGE + 13, GAUGE + 22)]; a.box('flood', (s * 5.6 - .3, -1.3, APEX + 1.9), (s * 5.6 + .3, -.9, APEX + 2.5))
    boom(a, pose)
    ty = trolley if pose == 'down' else GAUGE + 13.0; z = HINGE[1] - 1.1                                     # the trolley under the girders
    for s in (-1, 1): a.box('machine', (s * GX - .55, ty - 3.0, z - .75), (s * GX + .2, ty + 3.0, z - .05))
    a.box('machine', (-GX, ty - 3.1, z - 1.15), (GX, ty - 2.5, z - .3)); a.box('machine', (-GX, ty + 2.5, z - 1.15), (GX, ty + 3.1, z - .3)); a.box('machine', (-2.6, ty - 2.5, z - .95), (2.6, ty + 2.5, z - .7)); cabin(a, 3.0, ty + 4.3, z - 3.6)
    a.box('machine', (2.0, ty + 2.5, z - 1.2), (4.0, ty + 5.2, z - .95)); spreader(a, 0, ty, hook if pose == 'down' else 33.0, z - .9, load if pose == 'down' else None)


def house(a, number):
    """the machinery house between the legs of the tall frame: white, its landward wall in the crane's own colour."""
    x, y0, y1, z0, z1 = 4.9, 9.2, 22.3, DECK + 2.6, DECK + 8.3; a.box('crane', (-x - .9, y0 - .8, z0 - .35), (x + .9, y1 + 1.6, z0)); a.box('house', (-x, y0, z0), (x, y1, z1)); a.box('houseback', (-x + .02, y1, z0), (x - .02, y1 + .12, z1 - .25)); a.box('houseroof', (-x - .15, y0 - .15, z1), (x + .15, y1 + .3, z1 + .18))
    a.rail('house', [(-x, y0, z1 + .18), (x, y0, z1 + .18), (x, y1, z1 + .18), (-x, y1, z1 + .18), (-x, y0, z1 + .18)], gap=1.9); a.rail('crane', [(-x - .85, y0 - .7, z0), (-x - .85, y1 + 1.5, z0), (x + .85, y1 + 1.5, z0), (x + .85, y0 - .7, z0)]); a.box('dark', (-1.4, y1 + .12, z0 + .1), (-.2, y1 + .17, z0 + 2.3))
    for s in (-1, 1): SIGNS.append(('house', a.p((s * x, (y0 + y1) / 2, (z0 + z1) / 2)), a.v((0, s, 0)), a.v((s, 0, 0)), number))
    for s in (-1, 1): a.box('crane', (s * GX - .4, y0, HINGE[1] + 1.0), (s * GX + .4, y1, z0 - .3)); [a.box('louvre', (s * x - .03, y0 + 1.2 + 9.6 * k, z0 + 3.6), (s * x + .03, y0 + 2.6 + 9.6 * k, z0 + 4.8)) for k in (0, 1)]
    for k in (-1, 1): a.box('houseroof', (2.2 * k - .7, y0 + 3.2, z1 + .18), (2.2 * k + .7, y0 + 4.6, z1 + .75))


def stairs(a, X):
    """flights and landings zigzag up the land-side leg on the right, and the lift beside them."""
    y = GAUGE; n = 8; z0, z1 = 3.4, DECK + 1.5; h = (z1 - z0) / n; x0, x1 = X + 1.0, X + 2.5
    for k in range(n):
        z = z0 + h * (k + 1); a.box('crane', (X + .6, y - 1.9, z - .1), (x1 + .1, y + 1.9, z)); a.rail('crane', [(X + .8, y - 1.9, z), (x1 + .05, y - 1.9, z), (x1 + .05, y + 1.9, z), (X + .8, y + 1.9, z)], gap=1.6); s = 1 if k % 2 else -1
        a.beam('crane', (x0 + .7, y + s * 1.7, z - h), (x0 + .7, y - s * 1.7, z), .85, .16); [a.tube('crane', [(x0 + .7 + e, y + s * 1.7, z - h + 1), (x0 + .7 + e, y - s * 1.7, z + 1)], .045, 4) for e in (-.45, .45)]
    a.box('crane', (-X - 2.0, y - .8, 3.4), (-X - .8, y + .8, 5.6)); [a.beam('crane', (-X - 1.8 + 1.0 * i, y - .7 + 1.4 * j, 3.4), (-X - 1.8 + 1.0 * i, y - .7 + 1.4 * j, DECK + 2), .12) for i in (0, 1) for j in (0, 1)]; a.box('machine', (-X - 1.95, y - .75, 30), (-X - .85, y + .75, 32.4))


def reel(a, X):
    """the power cable's drum on the water side."""
    for s, r in ((-.5, 2.3), (.5, 2.3), (0, 1.3)): a.tube('machine' if s else 'dark', [(-X + 2.6 + s - .06 - (0 if s else .4), -1.5, 8.6), (-X + 2.6 + s + .06 + (0 if s else .4), -1.5, 8.6)], r, 24)
    a.beam('crane', (-X + .5, -.9, 8.6), (-X + 4.2, -.9, 8.6), .3)


def boom(a, pose):
    """the boom, hinged over the quay's edge: level over a ship, or folded up out of the ships' way."""
    hy, hz = HINGE; L = REACH + hy; t = math.radians(RAISE if pose == 'up' else 0); c, s_ = math.cos(t), math.sin(t)
    R = lambda x, u, w: (x, hy - u * c + w * s_, hz + u * s_ + w * c)                                       # u along the boom, w above it
    def bx(m, x0, x1, u0, u1, w0, w1, w2=None):
        w2 = w0 if w2 is None else w2; a.mesh(m, [R(x0, u0, w0), R(x1, u0, w0), R(x1, u1, w2), R(x0, u1, w2), R(x0, u0, w1), R(x1, u0, w1), R(x1, u1, w1), R(x0, u1, w1)], [(0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)])
    f = 'crane'
    for s in (-1, 1):
        bx(f, s * GX - .6, s * GX + .6, .5, L - 9, -1.1, 1.0); bx(f, s * GX - .6, s * GX + .6, L - 9, L, -1.1, 1.0, -.3); bx('machine', s * GX - .35, s * GX + .35, -.3, .9, -.7, .7); w = s * (GX + 1.65)
        bx(f, min(s * (GX + .6), w), max(s * (GX + .6), w), 2, L, .82, .92); [a.tube(f, [R(w, 2, .9 + k), R(w, L, .9 + k)], .045, 4) for k in (.55, 1.1)]; [a.tube(f, [R(w, 2 + (L - 2) * k / 24, .9), R(w, 2 + (L - 2) * k / 24, 2.0)], .045, 4) for k in range(25)]
        for u in (.40, .80): bx(f, s * GX - .25, s * GX + .25, L * u - .9, L * u + .9, 1.0, 2.1)
    for u, d in ((.12, .8), (.40, 1.0), (.64, .9), (.80, 1.0)): bx(f, -GX, GX, L * u - d / 2, L * u + d / 2, .1, 1.3)
    bx(f, -GX - .6, GX + .6, L - 1.3, L, -.5, 1.0); bx(f, -6.2, 6.2, L - 4.6, L + .5, 1.0, 1.1); [a.tube(f, [R(-6.2, L + .5, 1.1 + k), R(6.2, L + .5, 1.1 + k)], .045, 4) for k in (.55, 1.1)]; [a.tube(f, [R(-6.2 + 1.55 * k, L + .5, 1.1), R(-6.2 + 1.55 * k, L + .5, 2.2)], .045, 4) for k in range(9)]
    for x in (-2.4, 2.4): a.tube('machine', [R(x - .3, L - 2, 1.9), R(x + .3, L - 2, 1.9)], .75, 12)
    for k in range(6): [a.mesh('floodbox', [R(s * (GX + 1.0) + i * .3, L * (.1 + .15 * k) + j * .3, e) for e in (-.2, .1) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]) or a.mesh('flood', [R(s * (GX + 1.0) + i * .26, L * (.1 + .15 * k) + j * .26, -.22) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(0, 1, 2, 3)]) for s in (-1, 1)]
    for k in range(7): [bx('flood', s * (GX + 1.65) - .24, s * (GX + 1.65) + .24, 3 + 9.2 * k - .24, 3 + 9.2 * k + .24, 2.05, 2.5) for s in (-1, 1)]            # lamps along the walkways
    for s in (-1, 1):                                                                                        # the stays: straight when it is down, folded when it is up
        for u, e in ((.40, 4.9), (.80, 5.3)):
            p, q = V((s * e, -.2, APEX + .3)), V(R(s * GX, L * u, 2.0))
            if pose == 'up': k = 9.0 if u < .5 else 20.0; m = V((s * (e + .6), -2.2 - (2.5 if u > .5 else .8), APEX + .3 - k)); pts = (p, m, q)
            else: pts = (p, q)
            for g in (-.16, .16): [a.beam('stay', V(i) + V((g, 0, 0)), V(j) + V((g, 0, 0)), .13, .3) for i, j in zip(pts, pts[1:])]
