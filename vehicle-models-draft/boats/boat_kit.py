"""Tools for the fishing boats: a hull lofted from tables, bulwarks, decks, houses with raked walls, spars, rigging, nets.

Metres, true to scale. X from the stern (0) to the bow, Y to port (+) and starboard (-), Z above the water."""
import math
import os
import random
import sys

import bpy  # first: mathutils comes with it
import numpy as np
from mathutils import Vector as V
from scipy.interpolate import PchipInterpolator

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, '..', 'jumbo'), os.path.join(HERE, '..', 'kit')]
import vehicle_kit as K
from ship_kit import UP, Batch, tyre  # noqa: F401

SIDES = (1, -1)


def table(points):
    """a smooth curve through [(x, value)] that never overshoots; flat beyond its ends."""
    xs, ys = zip(*points)
    f = PchipInterpolator(xs, ys)
    return lambda x: float(f(min(max(x, xs[0]), xs[-1])))


def lerp(a, b, t):
    return a + (b - a) * t


class Hull:
    """stern, stem: [(z, x)] the two ends seen from the side; rail: [(x, z)] the top edge; and half breadths against x at
    the rail, the waterline and the bottom. flare: how much of the way out to the rail the side has come at mid height."""

    def __init__(self, stern, stem, rail, top, water, bottom, flare, keel=-1.2, boot=.35, band=None):
        self.stern, self.stem, self.rail = table(stern), table(stem), table(rail)
        self.L = stem[-1][1]
        n = lambda t: table([(x / self.L, v) for x, v in t])
        self.top, self.water, self.bottom, self.flare = n(top), n(water), n(bottom), n(flare)
        self.keel, self.boot, self.band = keel, boot, band and n(band)                     # band: the share of the side painted 'band', from the rail down

    def zr(self, u):
        return self.rail(u * self.L)

    def x(self, u, z):
        return lerp(self.stern(z), self.stem(z), u)

    def u(self, x, z):
        a, b = self.stern(z), self.stem(z)
        return (x - a) / (b - a)

    def half(self, u, z):
        r = self.zr(u)
        w, t = self.water(u), self.top(u)
        f = PchipInterpolator([self.keel, 0, r * .5, r], [self.bottom(u), w, lerp(w, t, self.flare(u)), t])
        return float(f(min(max(z, self.keel), r)))

    def at(self, u, z, side=1, out=0.0):
        return V((self.x(u, z), side * (self.half(u, z) + out), z))

    def edge(self, side, x0=None, x1=None, dz=0.0, out=0.0, n=60):
        """points along the rail."""
        u0 = 0 if x0 is None else x0 / self.L
        u1 = 1 if x1 is None else x1 / self.L
        return [self.at(u, self.zr(u), side, out) + V((0, 0, dz)) for u in np.linspace(u0, u1, n)]

    def line(self, side, share, x0=0, x1=None, out=.03, n=70):
        """a plank's edge: a line `share` of the way from the boot top to the rail."""
        us = np.linspace(x0 / self.L, 1 if x1 is None else x1 / self.L, n)
        return [self.at(u, lerp(self.boot, self.zr(u), share), side, out) for u in us]

    def skin(self, b, paint='hull', boot='boot', n=84):
        us = [.5 - .5 * math.cos(math.pi * i / n) for i in range(n + 1)]
        us = [lerp(i / n, u, .6) for i, u in enumerate(us)]
        split = lambda u: lerp(self.zr(u), self.boot, self.band(u)) if self.band else self.zr(u)
        parts = [(boot, lambda u: np.linspace(self.keel, self.boot, 5)), (paint, lambda u: np.linspace(self.boot, split(u), 13))]
        if self.band: parts.append(('band', lambda u: np.linspace(split(u), self.zr(u), 7)))
        for mat, zs in parts:
            for s in SIDES:
                grid = [[self.at(u, z, s) for z in zs(u)] for u in us]
                sheet(b, mat, grid, flip=s < 0)
            for u, turn in ((0, False), (1, True)):                      # the transom, and the narrow face of the stem
                z = zs(u)
                sheet(b, mat, [[self.at(u, h, -1) for h in z], [self.at(u, h, 1) for h in z]], flip=turn)
            b.soft.add(mat)

    def deck(self, b, mat, x0, x1, z, inset=.1, n=30, planks=None):
        """a deck at height z(x) from side to side."""
        rows = []
        for x in np.linspace(x0, x1, n):
            h = z(x); u = min(max(self.u(x, h), 0), 1)
            w = max(self.half(u, h) - inset, .02)
            rows.append([V((x, -w, h)), V((x, 0, h + .02 * w)), V((x, w, h))])
        sheet(b, mat, rows, flip=True)
        return rows

    def fender(self, b, x, z, side, r, w=.2):
        """a tyre hung over her side, clear of the planking however much it flares."""
        u = x / self.L; out = max(self.half(u, h) for h in (z - r, z, z + r)) - self.half(u, z)
        tyre(b, self.at(u, z, side, out + w * .35), (0, side, 0), r, w)

    def bulkhead(self, b, mat, x, z0, z1, inset=.12, face=1):
        """a wall across her inside the planking, looking forward (1) or aft (-1)."""
        rows = [[V((x, y * max(.02, self.half(min(max(self.u(x, z), 0), 1), z) - inset), z)) for y in (-1, 1)] for z in np.linspace(z0, z1, 6)]
        sheet(b, mat, rows, flip=face > 0)

    def lining(self, b, mat, x0, x1, z, t=.12, n=40):
        """the inside of the bulwark, from the deck up to the rail."""
        for s in SIDES:
            rows = []
            for x in np.linspace(x0, x1, n):
                u = x / self.L; r = self.zr(u); d = z(x)
                for _ in range(5): d = z(self.x(u, d))                       # her ends rake, so the foot stands further in than the rail
                d = min(d - .02, r - .01)
                rows.append([self.at(u, d, s, -t), self.at(u, r, s, -t)])
            sheet(b, mat, rows, flip=s > 0)


def sheet(b, mat, grid, flip=False):
    n, m = len(grid), len(grid[0])
    fs = []
    for i in range(n - 1):
        for j in range(m - 1):
            q = (i * m + j, (i + 1) * m + j, (i + 1) * m + j + 1, i * m + j + 1)
            fs.append(q[::-1] if flip else q)
    b.mesh(mat, [p for row in grid for p in row], fs)


def sweep(b, mat, pts, w, h, closed=False, up=UP):
    """a timber of section w (level) x h (upright) along pts, mitred at the corners."""
    P = [V(p) for p in pts]
    n = len(P); rows = []
    for i, p in enumerate(P):
        a = P[i - 1] if closed or i else p
        c = P[(i + 1) % n] if closed or i < n - 1 else p
        d1, d2 = (p - a), (c - p)
        d1 = d1.normalized() if d1.length > 1e-6 else d2.normalized()
        d2 = d2.normalized() if d2.length > 1e-6 else d1
        t = (d1 + d2).normalized()
        o = t.cross(up)
        o = o.normalized() if o.length > 1e-4 else V((0, 1, 0))
        k = min(1 / max(.35, t.dot(d1)), 2.0)
        v = o.cross(t).normalized()
        o = o * w / 2 * k; v = v * h / 2
        rows.append([p - o - v, p + o - v, p + o + v, p - o + v])
    vs = [q for r in rows for q in r]; fs = []
    for i in range(n if closed else n - 1):
        j = (i + 1) % n
        for k in range(4):
            fs.append((i * 4 + k, i * 4 + (k + 1) % 4, j * 4 + (k + 1) % 4, j * 4 + k))
    if not closed: fs += [(3, 2, 1, 0), (n * 4 - 4, n * 4 - 3, n * 4 - 2, n * 4 - 1)]
    b.mesh(mat, vs, fs)


def spar(b, mat, a, c, w0, w1=None, h0=None, h1=None):
    """a squared timber from a to c, tapering."""
    a, c = V(a), V(c); w1 = w0 if w1 is None else w1; h0 = h0 or w0; h1 = h1 or w1
    t = (c - a).normalized(); o = t.cross(UP); o = o.normalized() if o.length > 1e-4 else V((0, 1, 0)); v = o.cross(t)
    vs = []
    for p, w, h in ((a, w0, h0), (c, w1, h1)):
        vs += [p - o * w / 2 - v * h / 2, p + o * w / 2 - v * h / 2, p + o * w / 2 + v * h / 2, p - o * w / 2 + v * h / 2]
    b.mesh(mat, vs, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])


def rope(b, a, c, sag=0.0, r=.018, mat='rope', n=10):
    a, c = V(a), V(c)
    if not sag: b.tube(mat, [a, c], r, 4, caps=False); return
    b.tube(mat, [a.lerp(c, i / n) - V((0, 0, sag * 4 * (i / n) * (1 - i / n))) for i in range(n + 1)], r, 4, caps=False)


def block(b, p, r=.13, mat='iron'):
    """a pulley block."""
    b.ball(mat, p, r, 8, 6, 1.35)


def tackle(b, a, c, share=.5, r=.02, parts=3, spread=.12, mat='wire'):
    """a lift: several parts of thin rope from a to a block, one thick wire on to c."""
    a, c = V(a), V(c); m = a.lerp(c, share); o = (c - a).cross(UP).normalized()
    for i in range(parts):
        k = (i - (parts - 1) / 2) * spread
        b.tube(mat, [a + o * k * .5, m + o * k], r * .6, 4, caps=False)
    block(b, m, .15); block(b, a, .12)
    b.tube(mat, [m, c], r * 1.5, 5, caps=False)


def pipe_rail(b, pts, h=.85, gap=1.3, r=.022, bars=(.5, 1), mat='pipe', posts=True):
    """a rail of steel pipe: uprights on pts' line, bars at shares of its height."""
    P = [V(p) for p in pts]
    for s in bars: b.tube(mat, [p + V((0, 0, h * s)) for p in P], r, 6)
    if not posts: return
    d = 0; last = None
    for p, q in zip(P, P[1:]):
        L = (q - p).length; n = max(1, round(L / gap))
        for k in range(n + (q is P[-1])):
            c = p.lerp(q, k / n); b.tube(mat, [c, c + V((0, 0, h))], r, 6)


class Wall:
    """one flat wall between two uprights that may lean: a, c its foot from left to right seen from outside; d, e its head."""

    def __init__(self, b, a, c, e, d):
        self.b, self.q = b, [V(p) for p in (a, c, e, d)]
        a, c, e, d = self.q
        self.n = (c - a).cross(d - a).normalized()
        self.w, self.h = ((c - a).length + (e - d).length) / 2, ((d - a).length + (e - c).length) / 2

    def p(self, s, t, out=0.0):
        a, c, e, d = self.q
        return a.lerp(c, s).lerp(d.lerp(e, s), t) + self.n * out

    def plate(self, mat, s0, s1, t0, t1, d0, d1):
        lo = [self.p(s, t, d0) for s, t in ((s0, t0), (s1, t0), (s1, t1), (s0, t1))]
        self.b.plate(mat, lo, self.n * (d1 - d0))

    def window(self, s0, s1, t0, t1, frame='frame', glass='glass', f=.05, bars=0):
        """a pane in a raised frame; f: the frame's width in metres."""
        fs, ft = f / self.w, f / self.h
        self.plate(glass, s0, s1, t0, t1, .004, .014)
        self.plate(frame, s0 - fs, s1 + fs, t1, t1 + ft, 0, .035); self.plate(frame, s0 - fs, s1 + fs, t0 - ft, t0, 0, .05)
        self.plate(frame, s0 - fs, s0, t0, t1, 0, .035); self.plate(frame, s1, s1 + fs, t0, t1, 0, .035)
        for k in range(bars):
            m = lerp(s0, s1, (k + 1) / (bars + 1)); self.plate(frame, m - fs * .4, m + fs * .4, t0, t1, 0, .03)

    def windows(self, n, t0, t1, edge=.12, gap=.12, **kw):
        """n panes across; edge and gap in metres."""
        e, g = edge / self.w, gap / self.w
        w = (1 - 2 * e - (n - 1) * g) / n
        for k in range(n):
            s = e + k * (w + g); self.window(s, s + w, t0, t1, **kw)

    def door(self, s0, s1, t1, mat='door', glass=True):
        self.plate(mat, s0, s1, .02, t1, 0, .035)
        f = .05 / self.w
        self.plate('frame', s0 - f, s0, 0, t1, 0, .05); self.plate('frame', s1, s1 + f, 0, t1, 0, .05); self.plate('frame', s0 - f, s1 + f, t1, t1 + .05 / self.h, 0, .05)
        if glass: self.plate('glass', lerp(s0, s1, .22), lerp(s0, s1, .78), t1 * .62, t1 * .9, .035, .042)
        self.b.ball('iron', self.p(lerp(s0, s1, .88), t1 * .48, .06), .035, 6, 4)


def house(b, mat, foot, head, z0, z1):
    """a house on an outline of (x, y) (anticlockwise from above), its head another; -> its walls. z0, z1: heights or one
    for each corner."""
    n = len(foot)
    Z0 = z0 if isinstance(z0, (list, tuple)) else [z0] * n
    Z1 = z1 if isinstance(z1, (list, tuple)) else [z1] * n
    lo = [V((x, y, z)) for (x, y), z in zip(foot, Z0)]; hi = [V((x, y, z)) for (x, y), z in zip(head, Z1)]
    b.mesh(mat, lo + hi, [tuple(range(n, 2 * n))] + [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)])
    return [Wall(b, lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i]) for i in range(n)]


def grow(poly, d):
    """an outline (anticlockwise) moved out by d."""
    out = []
    n = len(poly)
    for i in range(n):
        p, a, c = V((*poly[i], 0)), V((*poly[i - 1], 0)), V((*poly[(i + 1) % n], 0))
        n1 = (p - a).normalized().cross(UP); n2 = (c - p).normalized().cross(UP)
        m = (n1 + n2).normalized(); k = d / max(.4, m.dot(n1)); q = p + m * k
        out.append((q.x, q.y))
    return out


def roof(b, poly, z, over=.3, t=.09, top='white', fascia='trim', camber=.12):
    """a cambered roof with a painted edge."""
    P = grow(poly, over); n = len(P)
    cx, cy = sum(p[0] for p in P) / n, sum(p[1] for p in P) / n
    b.plate(fascia, [(x, y, z) for x, y in P], (0, 0, t))
    ring = [V((lerp(x, cx, .04), lerp(y, cy, .06), z + t)) for x, y in P]; mid = [V((lerp(x, cx, .45), lerp(y, cy, .5), z + t + camber)) for x, y in P]
    b.mesh(top, ring + mid, [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)] + [tuple(range(n, 2 * n))]); b.soft.add(top)


def awning(b, x0, x1, half, z0, z1, posts, deck, mat='tarp', sag=.10, frame='pipe', bays=3):
    """a canvas on a frame of pipes: posts [(x, foot z)]."""
    n, m = 14, 10; rows = []
    for i in range(n + 1):
        t = i / n; row = []
        for j in range(m + 1):
            y = lerp(-half, half, j / m)
            row.append(V((lerp(x0, x1, t), y, lerp(z0, z1, t) + .16 * (1 - (y / half) ** 2) - sag * abs(math.sin(math.pi * bays * t)))))
        rows.append(row)
    sheet(b, mat, rows, flip=True)
    sheet(b, mat, [[p - V((0, 0, .012)) for p in r] for r in rows]); b.soft.add(mat)
    for s in SIDES:
        b.tube(frame, [(x0, s * half, z0), (x1, s * half, z1)], .025, 6)
        for x in posts: b.tube(frame, [(x, s * half * .97, deck(x)), (x, s * half * .97, lerp(z0, z1, (x - x0) / (x1 - x0)))], .025, 6)
    for x in (x0, x1): b.tube(frame, [(x, y * half, lerp(z0, z1, (x - x0) / (x1 - x0)) + .16 * (1 - y * y)) for y in np.linspace(-1, 1, 9)], .025, 6)


# ── gear and clutter ──
def drum(b, p, axis, r, w, core='rope', side='gear', posts=None):
    """a winch drum: two flanges and the wire on it."""
    p, a = V(p), V(axis).normalized()
    b.tube(side, [p - a * w / 2, p - a * (w / 2 - .05)], r, 18); b.tube(side, [p + a * (w / 2 - .05), p + a * w / 2], r, 18)
    b.tube(core, [p - a * (w / 2 - .05), p + a * (w / 2 - .05)], r * .72, 16)
    b.tube('iron', [p - a * (w / 2 + .12), p + a * (w / 2 + .12)], r * .16, 8)
    if posts is not None:
        for s in SIDES:
            q = p + a * s * (w / 2 + .09); o = a.cross(UP) * r * .75
            b.plate(side, [q - o - V((0, 0, q.z - posts)), q + o - V((0, 0, q.z - posts)), q + o * .35 + V((0, 0, r * .3)), q - o * .35 + V((0, 0, r * .3))], a * s * .05)


def barrel(b, x, y, z, mat='barrel', r=.29, h=.88):
    b.lathe(mat, x, y, [(r * .94, z), (r, z + .04), (r, z + h * .33), (r * 1.04, z + h * .35), (r, z + h * .37), (r, z + h * .66), (r * 1.04, z + h * .68), (r, z + h * .70), (r, z + h - .05), (r * .9, z + h)], 14)


def crate(b, x, y, z, mat='crate', w=.62, d=.42, h=.28, turn=0.0, n=1):
    c, s = math.cos(turn), math.sin(turn)
    for k in range(n):
        q = [(x + c * u * w / 2 - s * v * d / 2, y + s * u * w / 2 + c * v * d / 2, z + k * (h + .01)) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        b.plate(mat, q, (0, 0, h * .9))
        b.plate(mat, [(x + (p[0] - x) * 1.05, y + (p[1] - y) * 1.05, p[2] + h * .86) for p in q], (0, 0, h * .14))


def heap(b, mat, x, y, z, rx, ry, h, seed=0, turn=0.0, n=30, m=11, strands=0):
    """a pile of net: a lumpy mound; strands: how many turns of its ropes lie over it."""
    R = random.Random(seed); ph = [R.uniform(0, 6.28) for _ in range(9)]

    def at(w, t):
        """w round it, t from its foot (0) to its middle (1)."""
        r = 1 - t; k = 1 + (.09 * math.sin(2 * w + ph[0]) + .06 * math.sin(5 * w + ph[1])) * min(1, 3 * r)
        u, v = r * math.cos(w), r * math.sin(w)
        lump = .13 * math.sin(6.1 * u + ph[2]) * math.cos(5.3 * v + ph[3]) + .09 * math.sin(11 * u + 7 * v + ph[4]) + .06 * math.sin(17 * v - 9 * u + ph[5])
        top = (1 - r ** 3.2) ** .75 * (1 + lump)
        u, v = rx * u * k, ry * v * k
        return V((x + u * math.cos(turn) - v * math.sin(turn), y + u * math.sin(turn) + v * math.cos(turn), z + h * top))
    sheet(b, mat, [[at(2 * math.pi * (i % n) / n, j / m) for i in range(n + 1)] for j in [m * (i / m) ** 1.5 for i in range(m + 1)]], flip=True); b.soft.add(mat)
    for q in range(strands):
        w0, r0 = R.uniform(0, 6.28), R.uniform(.12, .85); a = R.uniform(1.2, 3.6)
        b.tube('rope' if q % 3 == 0 else mat, [at(w0 + a * k / 26, min(.97, max(.06, r0 + .16 * math.sin(5 * k / 26 + q)))) + V((0, 0, .012)) for k in range(27)], .018, 3, caps=False)


def trap(b, p, axis, r=.3, w=.55, turn=0.0, mat='wire2'):
    """a round wire trap: hoops, the wires between and its funnel."""
    p, a = V(p), V(axis).normalized(); o = a.cross(UP); o = o.normalized() if o.length > .1 else V((1, 0, 0)); v = a.cross(o); n = 14
    c = lambda k, q, s: p + a * q * w / 2 + (o * math.cos(6.2832 * k / n + turn) + v * math.sin(6.2832 * k / n + turn)) * r * s
    for q, s in ((-1, 1), (-.33, 1.03), (.33, 1.03), (1, 1), (1, .55), (-1, .55), (.2, .3)): b.tube(mat, [c(k, q, s) for k in range(n + 1)], .008, 3, caps=False)
    for k in range(n):
        b.tube(mat, [c(k, -1, .1), c(k, -1, 1), c(k + 1, 0, 1.03), c(k, 1, 1), c(k, .2, .3)], .005, 3, caps=False); b.tube(mat, [c(k + 1, -1, 1), c(k, 0, 1.03), c(k + 1, 1, 1)], .005, 3, caps=False)


def net(b, mat, corner, n=26, m=14, r=.012, sag=.6, wave=.12, seed=1):
    """a net hung between four corners (two along the top, two along the foot), as threads."""
    R = random.Random(seed); ph = [R.uniform(0, 6.28) for _ in range(6)]
    a, c, e, d = (V(p) for p in corner)
    nrm = (c - a).cross(d - a).normalized()

    def at(s, t):
        p = a.lerp(c, s).lerp(d.lerp(e, s), t)
        return p - V((0, 0, sag * 4 * s * (1 - s) * (.35 + .65 * t))) + nrm * wave * (math.sin(9 * s + ph[0] + 3 * t) + .6 * math.sin(17 * s + ph[1])) * t
    for i in range(n + 1): b.tube(mat, [at(i / n, j / m) for j in range(m + 1)], r, 3, caps=False)
    for j in range(m + 1): b.tube(mat, [at(i / n, j / m) for i in range(n + 1)], r * (2.2 if j in (0, m) else 1), 3, caps=False)


def buoy(b, p, r=.19, mat='float'):
    b.ball(mat, p, r, 10, 7); b.tube('rope', [V(p) + V((0, 0, r * .9)), V(p) + V((0, 0, r * 1.5))], .02, 4)


def ring_buoy(b, wall, s, t, r=.34):
    c = wall.p(s, t, .07); a = (wall.p(1, 0) - wall.p(0, 0)).normalized(); v = wall.n.cross(a)
    for k in range(24):
        w0, w1 = 2 * math.pi * k / 24, 2 * math.pi * (k + 1) / 24
        b.tube('white' if k % 6 == 0 else 'float', [c + a * r * math.cos(w) + v * r * math.sin(w) for w in (w0, w1)], .065, 8)


def lamp(b, p, d, mat='steel', r=.12):
    """a floodlight."""
    p, d = V(p), V(d).normalized()
    b.tube(mat, [p, p + d * .16], [r * .45, r], 10); b.tube('lamp', [p + d * .16, p + d * .175], r * .9, 10)


def flag(b, p, h, mat, w=.55, d=.38, way=(-1, .25, 0), pole=.014):
    p = V(p); b.tube('pipe', [p, p + V((0, 0, h))], pole, 5)
    way = V(way).normalized(); o = way.cross(UP)
    rows = [[p + V((0, 0, h - .02 - d * t * (1 - .15 * s) - .10 * s * s)) + way * w * s + o * .06 * math.sin(6 * s) for t in (0, 1)] for s in np.linspace(0, 1, 8)]
    sheet(b, mat, rows); sheet(b, mat, [[q + o * .004 for q in r] for r in rows], flip=True)


def radar(b, x, y, z, span=1.9, turn=.5, mat='white', base=.35):
    b.lathe(mat, x, y, [(.14, z), (.17, z + base * .5), (.12, z + base)], 12)
    c, s = math.cos(turn), math.sin(turn); a = V((c, s, 0)) * span / 2
    sweep(b, mat, [V((x, y, z + base + .07)) - a, V((x, y, z + base + .07)) + a], .10, .13)


def dome(b, x, y, z, r=.28, h=.32, mat='white'):
    b.lathe(mat, x, y, [(r, z), (r * 1.02, z + h * .5), (r * .8, z + h * .85), (r * .3, z + h)], 14)


def yagi(b, x, y, z, h=1.6, turn=0.0):
    """a television aerial, as every boat that is a home has."""
    b.tube('pipe', [(x, y, z), (x, y, z + h)], .02, 5)
    c, s = math.cos(turn), math.sin(turn); p = V((x, y, z + h - .05)); a = V((c, s, 0)); o = V((-s, c, 0))
    b.tube('pipe', [p - a * .5, p + a * .5], .012, 4)
    for k in range(6): q = p + a * (-.45 + .18 * k); b.tube('pipe', [q - o * (.32 - .03 * k), q + o * (.32 - .03 * k)], .008, 4)


def reflector(b, p, d, r=.27, mat='enamel'):
    """one of the big lamps that bring the fish up: an enamelled shade, white inside, its bulb showing."""
    p, d = V(p), V(d).normalized()
    b.tube('iron', [p - d * .10, p + d * .02], r * .28, 10)
    b.tube(mat, [p, p + d * r * .55, p + d * r * .8], [r * .3, r * .85, r], 16, caps=False)
    b.tube('lamp', [p + d * r * .2, p + d * r * .74], [r * .3, r * .9], 16); b.ball('bulb', p + d * r * .62, r * .26, 8, 6)


def light_mast(b, x, y, z, h, tiers, r0=.24, r1=.09, lean=0.0, mat='white'):
    """a tapering white mast with arms on it: tiers [(share of its height, half length, lamps?)]."""
    top = V((x + lean, y, z + h)); foot = V((x, y, z))
    b.tube(mat, [foot, foot.lerp(top, .5), top], [r0, lerp(r0, r1, .5), r1], 12)
    for t, w, lit in tiers:
        c = foot.lerp(top, t)
        for s in SIDES:
            b.plate(mat, [c + V((-.09, 0, -.03)), c + V((.09, 0, -.03)), c + V((.05, s * w, .10)), c + V((-.05, s * w, .10))], (0, 0, .045))
            if lit: q = c + V((0, s * w * .93, .15)); b.tube('iron', [q, q + V((0, 0, .06))], .05, 8); b.ball('lamp', q + V((0, 0, .12)), .065, 8, 5)
    b.tube('iron', [top, top + V((0, 0, .1))], .06, 8); b.ball('lamp', top + V((0, 0, .18)), .07, 8, 5); b.tube('pipe', [top, top + V((0, 0, .95))], .01, 4)


def raft(b, x, y, z, w=1.15, r=.33):
    """a life raft in its white drum, across the boat."""
    b.tube('white', [(x, y - w / 2, z + r), (x, y - w / 2 + .06, z + r), (x, y + w / 2 - .06, z + r), (x, y + w / 2, z + r)], [r * .8, r, r, r * .8], 16)
    for s in (-.3, 0, .3): b.tube('iron', [(x, y + s * w - .015, z + r), (x, y + s * w + .015, z + r)], r * 1.02, 16)
    b.box('steel', (x - .3, y - w * .4, z), (x + .3, y + w * .4, z + .07))


def aircon(b, x, y, z, face=1, w=.82, h=.56, d=.3):
    b.box('white', (x - w / 2, y - d / 2, z + .05), (x + w / 2, y + d / 2, z + h)); q = y + face * d / 2
    b.tube('iron', [(x - .12, q, z + h * .54), (x - .12, q + face * .015, z + h * .54)], .21, 16)
    for k in (.09, .15, .2): b.tube('pipe', [(x - .12 + k * math.cos(t), q + face * .02, z + h * .54 + k * math.sin(t)) for t in np.linspace(0, 6.283, 17)], .006, 4)


def coil(b, x, y, z, R=.45, n=4, r=.035, mat='rope'):
    for k in range(n):
        q = R - .03 * (k % 2)
        b.tube(mat, [(x + q * math.cos(t), y + q * math.sin(t), z + r + 1.8 * r * k) for t in np.linspace(0, 6.283, 19)], r, 5)


def run(build, name, L, W, H, near, here):
    """the command line every boat shares."""
    import argparse
    ap = argparse.ArgumentParser(); ap.add_argument('--look', default='grey'); ap.add_argument('--pose', default='port'); ap.add_argument('--out', default=os.path.join(here, 'out')); ap.add_argument('--only')
    ap.add_argument('--samples', type=int, default=40); ap.add_argument('--scale', type=float, default=1.0); ap.add_argument('--save', action='store_true')
    a = ap.parse_args(); coll = build(a.look, a.pose); os.makedirs(a.out, exist_ok=True)
    print(name, 'triangles', sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in coll.objects if o.type == 'MESH'))
    if a.save:
        stem = os.path.join(a.out, f'{name}_{a.look}' + ('' if a.pose == 'port' else '_' + a.pose))
        bpy.ops.wm.save_as_mainfile(filepath=stem + '.blend', compress=True)
        for o in coll.objects: o.select_set(True)
        cut = []                                            # a .glb cannot carry the worn paint, worked out in the shader: the plain colours for it
        for m in bpy.data.materials:
            p = m.node_tree and m.node_tree.nodes.get('Principled BSDF')
            for l in list(p.inputs['Base Color'].links) if p else (): cut.append((m, l.from_socket, l.to_socket)); m.node_tree.links.remove(l)
        bpy.ops.export_scene.gltf(filepath=stem + '.glb', use_selection=True, export_draco_mesh_compression_enable=False)
        for m, p, i in cut: m.node_tree.links.new(p, i)
    if a.only != 'none': shoot(a.out, a.look, {**views(L, W, H), **near}, a.only.split(',') if a.only else None, a.samples, a.scale)


# ── pictures ──
METAL = {'iron': .5, 'pipe': .7, 'steel': .6, 'wire': .5}
GREY = {'glass': .16}


def hang(b, p, drop=.35):
    """a bulb on its flex under a tin shade."""
    p = V(p); q = p - V((0, 0, drop)); b.tube('wire', [p, q], .008, 4); b.tube('steel', [q + V((0, 0, .06)), q, q - V((0, 0, .07))], [.03, .06, .15], 10, caps=False); b.ball('bulb', q - V((0, 0, .09)), .055, 8, 6)


def garland(b, p, q, sag, n):
    """a string of n bulbs along a stay from p to q."""
    p, q = V(p), V(q)
    for k in range(n): t = (k + .5) / n; b.ball('bulb', p.lerp(q, t) - V((0, 0, sag * 4 * t * (1 - t) + .09)), .075, 8, 6)


def materials(day, look):
    out = {}
    for n, (c, r) in day.items():
        if look == 'grey':
            g = GREY.get(n, .2 + .42 * (.3 * c[0] + .6 * c[1] + .1 * c[2]) ** .55)
            out[n] = K.material(n, (g, g, g * 1.02), .55 if n != 'glass' else .15)
        else:
            out[n] = K.material(n, c, r, METAL.get(n, 0))
    return out


def finish(b, day, look, coll, lamps=(), names=(), age=1.0, weed=(.06, .34), panes=((1.0, .62, .26), .95), table=None, wet=None):
    """the materials and the meshes; in colour also the years on her, her lettering and, by night, her lights."""
    import boat_look as Y
    M = materials(day, look); obs = b.write(M, coll)
    if look != 'grey': Y.letter(names, coll)
    if look == 'night': Y.glow(M, panes); Y.lights(obs, coll, lamps); Y.ship_night.dusk(bpy.context.scene)
    if look != 'grey': Y.ship_age.age(M, age, table or Y.AGE, wet or Y.WET, weed)


def views(L, W, H):
    """six square views and four corners for a boat L long, W across her spread, H high."""
    c, m, k = (L / 2, 0, H / 2 - .4), L * 1.14, max(L * 1.14, H * 1.95)
    return {
        'port': ((0, 1, 0), m, c, (2400, round(2400 * (H + 3) / m))), 'starboard': ((0, -1, 0), m, c, (2400, round(2400 * (H + 3) / m))),
        'bow': ((1, 0, 0), max(W * 1.2, 10, H + 3), c, (900, round(900 * (H + 3) / max(W * 1.2, 10)))), 'stern': ((-1, 0, 0), max(W * 1.2, 10, H + 3), c, (900, round(900 * (H + 3) / max(W * 1.2, 10)))),
        'top': ((0, 0, 1), m, (L / 2, 0, 0), (2400, round(2400 * max(W * 1.15, 9) / m))),
        'a_bow_port': ((.75, .62, .42), k, c, (1600, 1100)), 'a_bow_starboard': ((.75, -.62, .42), k, c, (1600, 1100)),
        'a_stern_port': ((-.75, .62, .42), k, c, (1600, 1100)), 'a_stern_starboard': ((-.75, -.62, .42), k, c, (1600, 1100))}


REACH = 40                                                # how far off the camera stands; a ship needs more


def shoot(out, look, VIEWS, only=None, samples=40, scale=1.0, length=40):
    sc = bpy.context.scene
    sc.cycles.samples = samples; sc.cycles.max_bounces = 4
    import boat_look as Y
    ground = K.material('Water', (.30, .33, .35), .35) if look == 'grey' else Y.ship_night.water(0, Y.SEA) if look == 'night' else Y.ship_night.water(0, (.025, .085, .085))
    stage = K.stage(length, ground)
    stage.objects['Floor'].scale = (REACH / 8, REACH / 8, 1)
    sun, fill = stage.objects['Sun'], stage.objects['Fill']
    sun.data.energy = 2.8; sun.data.angle = math.radians(4)
    if look == 'night': sun.hide_render = fill.hide_render = stage.objects['Back'].hide_render = True
    os.makedirs(out, exist_ok=True)
    for n, (d, w, t, size) in VIEWS.items():
        if only and n not in only: continue
        way = V(d).normalized(); r = UP.cross(way) if abs(way.z) < .99 else V((1, 0, 0))
        sun.rotation_euler = (r.normalized() * .6 - V((way.x, way.y, 0)) * .6 + V((0, 0, -1.0))).to_track_quat('-Z', 'Y').to_euler()   # over the viewer's left shoulder
        fill.rotation_euler = (-r.normalized() * .8 - V((way.x, way.y, 0)) * .5 + V((0, 0, -.5))).to_track_quat('-Z', 'Y').to_euler()
        K.shoot(os.path.join(out, f'{look}_{n}.png'), d, w, V(t) + way * REACH if n != 'top' else V((t[0], t[1], max(45, REACH / 4))), tuple(round(s * scale) for s in size))
        if look == 'night': Y.ship_night.bloom(os.path.join(out, f'night_{n}.png'), scale)
