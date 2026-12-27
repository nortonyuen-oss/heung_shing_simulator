"""The Hong Kong light rail car: one body for all the phases, with its narrowed ends, flat back and doors on the left only.

It is drawn in the photos' own measure, and made real at the end (`K` metres to each): 20.2 m over the couplers, 19.4 m
over the bumpers, 2.65 m wide, 3.415 m to the roof (3.693 m to the first cars' coolers), axles 1.9 m apart.

Measures (see README.md) come from a camera solved for each photo: s metres back from the front end, y left, z up from
the rail. The middle part (s J0..J1) is straight; each end is a flat-sided wedge that narrows to HE half wide.

  Car(N, spec)   N: train_kit.tools(); everything is drawn as outlines on its sheets:
    side sheet   (s, z) on the left (q = 1) or the right (q = -1), through the wedges
    end sheet    (y, z) on the front (e = 0, s = X(y, z)) or on the back (e = 1)
"""
import math
import sys
from pathlib import Path

import bpy                                                                 # noqa: F401  (first: it brings mathutils)
import shapely as sh
from shapely.geometry import LineString, Point, Polygon, box as rect

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / 'metro'))
import car_body as B                                                       # noqa: E402
import train_kit as T                                                      # noqa: E402

rounded, whole, union = T.rounded, T.whole, sh.unary_union

K = .9435                                            # real metres to one of the measures here
L, J0, J1 = 20.20, 1.87, 18.17
HW, HE = 1.325 / K, .70                                  # half widths: the middle, the two ends
SOLE, SILL, HEAD, CANT = .92, 1.84, 3.04, 3.20       # bottom of the body; bottom and top of the window band; side's top
SKIRT = .49
DOORS, DH, DZ = (4.68, 10.02, 15.36), .90, (.95, 3.02)
LEFT = [(2.07, 3.55), (5.72, 7.20), (7.50, 8.98), (11.06, 12.54), (12.84, 14.32), (16.49, 17.97)]
RIGHT = [(2.82 + 1.804 * k - .69, 2.82 + 1.804 * k + .69) for k in range(9)]
FIXED = {-1: (0, 5, 8), 1: ()}                       # windows without the opening part
PANE = (1.915, 2.965)
BOGIES, AXLE, WHEEL = (4.34, 15.70), .95 / K, .35 / K
MID = [(1.315, CANT), (1.300, 3.27), (1.235, 3.36), (1.110, 3.45), (.940, 3.525), (.700, 3.575), (.400, 3.605), (0, 3.62)]
MID = [(y * HW / 1.325, z) for y, z in MID]
SQUARE = [(.695, CANT), (.695, 3.35), (.695, 3.50), (.682, 3.56), (.640, 3.60), (.500, 3.618), (.250, 3.632), (0, 3.64)]
ROUND = [(.695, CANT), (.687, 3.31), (.660, 3.40), (.610, 3.465), (.530, 3.51), (.400, 3.54), (.200, 3.56), (0, 3.565)]
PEAK = [(.695, CANT), (.695, 3.33), (.690, 3.42), (.660, 3.47), (.580, 3.505), (.400, 3.545), (.200, 3.575), (0, 3.59)]
BACK = [(.695, CANT), (.690, 3.32), (.670, 3.42), (.620, 3.49), (.540, 3.53), (.400, 3.56), (.200, 3.58), (0, 3.59)]


def lerp(a, b, t):
    return a + (b - a) * t


def width(z):
    return HW if z >= 1.05 else HW - .02 * (1.05 - z) / .13


def half(s):
    return lerp(HE, HW, s / J0) if s < J0 else lerp(HW, HE, (s - J1) / (L - J1)) if s > J1 else HW


class Car:
    def __init__(self, N, spec):
        self.N, self.spec = N, spec
        self.r = spec.get('corner', .04)
        P = spec['front']                                     # [(z, s), ...]: how the front leans, at its edge
        bow, rake = spec.get('bow', 0), spec.get('rake', [(SOLE, 0), (3.7, .10)])
        at = lambda k, z: N['interp'](k, z)
        self.X = (lambda y, z: at(P, z) - bow * max(0, 1 - (y / .75) ** 2), lambda y, z: L - at(rake, z) + .02 * max(0, 1 - (y / .75) ** 2))
        self.arcs = (spec['front_arc'], BACK)
        self.zs = sorted({round(SOLE + (CANT - SOLE) * k / 40, 3) for k in range(41)} | {z for z, s in P if SOLE < z < CANT})

    # ---- the sheets
    def S(self, q):
        return lambda s, z, d=0.0: (s, q * (width(z) * half(s) / HW + d), z)

    def roof_at(self, s, j):
        (a, c), k = MID[j], None
        if s < J0:
            k, (u, v) = 1 - s / J0, self.arcs[0][j]
        elif s > J1:
            k, (u, v) = (s - J1) / (L - J1), self.arcs[1][j]
        return (a, c) if k is None else (lerp(a, u, k), lerp(c, v, k))

    def ridge(self, s, y):
        """The roof's height at a place."""
        return self.N['interp'](sorted(self.roof_at(s, j) for j in range(len(MID))), abs(y))

    def edge(self, e):
        """Where an end's sheet meets the sides and the roof: [(s, y, z, normal y, normal z, place(s))], up the left half."""
        out = []
        places = [lambda s, z=z: (width(z) * half(s) / HW, z) for z in self.zs] + [lambda s, j=j: self.roof_at(s, j) for j in range(1, len(MID))]
        for at in places:
            s = 0.3 if e == 0 else L - .1
            for _ in range(30):
                s = self.X[e](*at(s))
            out.append([s, *at(s), at])
        for i, p in enumerate(out):
            a, b = out[max(0, i - 1)], out[min(len(out) - 1, i + 1)]
            t = math.hypot(b[1] - a[1], b[2] - a[2])
            p[3:3] = [(b[2] - a[2]) / t, -(b[1] - a[1]) / t] if i < len(out) - 1 else [0, 1]
        return out

    def end_outline(self, e):
        g = [(y - ny * self.r, z - nz * self.r) for s, y, z, ny, nz, at in self.edges[e]]
        g[0] = (g[0][0], SOLE)
        return Polygon(g + [(-y, z) for y, z in g[::-1]]).buffer(0)

    def lay(self, m, q, shape, d=0.0, **k):
        """On a side: cut at the two seams, where the side turns."""
        S = self.S(q)
        for a, b in ((-9, J0), (J0, J1), (J1, 99)):
            B.lay(self.N, m, shape.intersection(rect(a, -9, b, 9)), lambda s, z: S(s, z, d), (0, q, 0), **k)

    def cap(self, m, e, shape, d=0.0, step=.07):
        """On an end."""
        sg = 1 if e else -1
        B.lay(self.N, m, shape, lambda y, z: (self.X[e](y, z) + sg * d, y, z), (sg, 0, 0), step, step)

    def on(self, e):
        """An end's sheet as the pieces of cab_front.py want it (they face forward): only for the front."""
        return self.X[e]

    def rim(self, m, q, shape, d0, d1, inward=True):
        S = self.S(q)
        B.rim(self.N, m, shape, S, d0, d1, inward)

    def end_rim(self, m, e, shape, d0, d1, inward=True):
        sg = 1 if e else -1
        B.rim(self.N, m, shape, lambda y, z, d: (self.X[e](y, z) + sg * d, y, z), d0, d1, inward)

    # ---- the shell
    def shell(self, paint):
        """paint(kind, q or e) -> [(outline, material), ...], first come first served; the last covers all."""
        N, r = self.N, self.r
        self.edges = [self.edge(0), self.edge(1)]
        e0, e1 = ([p for p in E if p[2] <= CANT + 1e-6] for E in self.edges)
        self.side = Polygon([(p[0] + r, p[2]) for p in e0] + [(p[0] - r, p[2]) for p in e1[::-1]]).buffer(0)
        self.faces = [self.end_outline(0), self.end_outline(1)]
        n = 6
        for q in (1, -1):
            N['part']('11_Side_' + ('L' if q > 0 else 'R'))
            holes = union([g for g, *_ in self.holes[q]])
            self.painted(lambda m, g: self.lay(m, q, g), self.side.difference(holes), paint('side', q))
        for e in (0, 1):
            N['part']('01_Front' if e == 0 else '02_Back')
            holes = union([g for g, *_ in self.holes['fb'[e]]])
            self.painted(lambda m, g: self.cap(m, e, g), self.faces[e].difference(holes), paint('end', e))
            sg = 1 if e == 0 else -1
            for q in (1, -1):                                 # the rounded corner between them, over the roof too
                rows = [[] for _ in range(n + 1)]
                for s, y, z, ny, nz, at in self.edges[e]:
                    ya, za = y - ny * r, max(SOLE, z - nz * r)
                    a, c, b = (self.X[e](ya, za), ya, za), (s, y, z), (s + sg * r, *at(s + sg * r))
                    for k in range(n + 1):
                        t = k / n
                        p = [(1 - t) ** 2 * a[i] + 2 * t * (1 - t) * c[i] + t * t * b[i] for i in range(3)]
                        rows[k].append((p[0], q * p[1], p[2]))
                self.rounds = getattr(self, 'rounds', {})
                self.rounds[e, q] = rows
                pick = paint('corner', e)
                zz = [p[2] for p in self.edges[e]]
                for i in range(len(zz) - 1):
                    N['grid'](pick((zz[i] + zz[i + 1]) / 2, i >= len(self.zs) - 1), [[row[i], row[i + 1]] for row in rows], (-sg, q * .9, .3))
        N['part']('14_Roof')
        ends = [[p[0] for p in E[len(self.zs) - 1:]] for E in self.edges]
        cove, top = paint('roof', 0)
        for j in range(len(MID) - 1):
            for q in (1, -1):
                def row(j):
                    a, b = ends[0][j] + r, ends[1][j] - r
                    return [(s, q * self.roof_at(s, j)[0], self.roof_at(s, j)[1]) for s in [lerp(a, J0, k / 5) for k in range(6)] + [lerp(J0, J1, k / 8) for k in range(1, 9)] + [lerp(J1, b, k / 5) for k in range(1, 6)]]
                u, v = row(j), row(j + 1)
                for a, b, m in ((0, 5, paint('cab roof', 0)), (5, 13, (cove, top)), (13, 18, paint('cab roof', 1))):
                    N['grid'](m[0] if j < 3 else m[1], [u[a:b + 1], v[a:b + 1]], (0, q, 1))
        for q in (1, -1):
            for s in (J0, J1):                                # the seams, over the roof
                pts = [self.S(q)(s, z, .001) for z in (SOLE, 1.5, 2.2, 2.8, 3.1)] + [(s, q * y, z) for y, z in MID]
                N['tube'](N['shut'], pts, .009, 6)

    def corner_band(self, m, e, z0, z1, d=.0015):
        """A stripe round both corners of an end, between two heights, a hair proud."""
        N, sg = self.N, 1 if e == 0 else -1
        N['part']('01_Front' if e == 0 else '02_Back')
        for q in (1, -1):
            def ring(z):
                out = []
                for k, row in enumerate(self.rounds[e, q]):
                    col = sorted(((p[2], p[0], p[1]) for p in row if p[2] <= CANT + .02))
                    t = math.pi / 2 * k / (len(self.rounds[e, q]) - 1)
                    out.append((N['interp']([(c[0], c[1]) for c in col], z) - sg * d * math.cos(t), N['interp']([(c[0], c[2]) for c in col], z) + q * d * math.sin(t), z))
                return out
            n = max(1, round((z1 - z0) / .06))
            N['grid'](m, [ring(lerp(z0, z1, i / n)) for i in range(n + 1)], (-sg, q * .9, .1))

    def painted(self, put, shape, bands):
        for g, m in bands:
            put(m, shape if g is None else shape.intersection(g))
            if g is None:
                return
            shape = shape.difference(g)

    # ---- windows and doors
    def window(self, q, g, sash=None, seal=.030, frame=None, sm=None):
        N = self.N
        N['part']('16_Windows_' + ('L' if q > 0 else 'R'))
        S = self.S(q)
        inner = g.buffer(-seal)
        self.lay(N['rub'], q, g.difference(inner), -.004)
        self.lay(N['glass'], q, inner, -.010)
        self.rim(N['rub'], q, g, 0, -.05)
        if frame:
            self.lay(frame, q, g.buffer(.014).difference(g), .003)
        if sash:
            self.lay(sm or N['rub'], q, inner.intersection(rect(-9, sash - .020, 99, sash + .020)), .000)

    def side_windows(self, frame=None, sash=2.63):
        for q in (1, -1):
            for i, (a, b) in enumerate(LEFT if q > 0 else RIGHT):
                self.window(q, self.pane(a, b), None if i in FIXED[q] else sash, frame=frame)

    @staticmethod
    def pane(a, b):
        return rounded(a, PANE[0], b, PANE[1], .07)

    def cut(self):
        """The openings in the sides, and in the ends (added by the fronts)."""
        self.holes = {1: [(self.pane(a, b),) for a, b in LEFT] + [(rect(x - DH, DZ[0], x + DH, DZ[1]),) for x in DOORS],
                      -1: [(self.pane(a, b),) for a, b in RIGHT], 'f': [], 'b': []}

    def doors(self, m, pane=(1.93, 2.90), bands=None, edge=None):
        """Three double doors on the left, that swing and slide: flush with the side, a tall narrow window in each leaf."""
        N, S = self.N, self.S(1)
        for i, x in enumerate(DOORS):
            way = rect(x - DH, DZ[0], x + DH, DZ[1])
            N['part']('13_Doorway_L')
            B.rim(N, N['rub'], way, S, 0, -.09, True)
            N['box'](N['steel'], (x, HW - .03, DZ[0] - .012), DH * 2, .12, .03, .008, 2)
            for a in (-1, 1):
                N['part'](f"Door_L_{i + 1}_{'F' if a < 0 else 'B'}")
                e = sorted((x + a * .006, x + a * (DH - .022)))
                leaf = rect(e[0], DZ[0] + .015, e[1], DZ[1] - .015)
                c = (e[0] + e[1]) / 2 + a * .03
                hole = rounded(c - .235, pane[0], c + .235, pane[1], .10)
                self.painted(lambda k, g: self.lay(k, 1, g, .006), leaf.difference(hole), (bands(x) if bands else []) + [(None, m)])
                B.lay(N, N['inside'], leaf.difference(hole), lambda s, z: S(s, z, -.030), (0, -1, 0))
                self.lay(N['rub'], 1, hole.difference(hole.buffer(-.028)), .004)
                self.lay(N['glass'], 1, hole.buffer(-.028), -.002)
                for u in (e[0], e[1]):                        # the leaf's edges
                    B.lay(N, m, rect(0, leaf.bounds[1], 1, leaf.bounds[3]), lambda t, z, u=u: S(u, z, -.03 + .036 * t), (1 if u == e[1] else -1, 0, 0), du=1)
                k = x + a * .006
                self.lay(edge or N['rub'], 1, rect(min(k, k + a * .022), leaf.bounds[1], max(k, k + a * .022), leaf.bounds[3]), .009)

    def ribs(self, m, zs, r=.013, box=False):
        """The corrugated lower side: ribs along the middle part, between the doors on the left."""
        N = self.N
        for q in (1, -1):
            N['part']('12_Ribs_' + ('L' if q > 0 else 'R'))
            gaps = [J0 + .03] + ([v for x in DOORS for v in (x - DH - .05, x + DH + .05)] if q > 0 else []) + [J1 - .03]
            for a, b in zip(gaps[::2], gaps[1::2]):
                for z in zs:
                    y = width(z)
                    k = m(z) if callable(m) else m
                    N['grid'](k, [[(s, q * (y + d), z + h) for s in (a, b)] for d, h in ((-.001, -r * 1.5), (r, -r * .7), (r, r * .7), (-.001, r * 1.5))], (0, q, 0), smooth=False)
                    for s, t in ((a, -1), (b, 1)):
                        N['poly'](k, [(s, q * (y + d), z + h) for d, h in ((-.001, -r * 1.5), (r, -r * .7), (r, r * .7), (-.001, r * 1.5))], (t, 0, 0))

    # ---- below
    def skirt(self, m, line=None):
        """The grey apron: the two cut-up ends, the bogies' arches, the panels between."""
        N = self.N
        arch = lambda c: [(c - 1.36, SKIRT), (c - 1.12, .735), (c + 1.12, .735), (c + 1.36, SKIRT)]
        a, b = (arch(c) for c in BOGIES)
        g = Polygon([(.66, SOLE), (.84, .56), (.94, SKIRT)] + a + b + [(L - .94, SKIRT), (L - .84, .56), (L - .66, SOLE)])
        for q in (1, -1):
            N['part']('18_Apron_' + ('L' if q > 0 else 'R'))
            low = lambda s, z, d=0.0: (s, q * (width(SOLE) * half(s) / HW + d - .05 * ((SOLE - z) / (SOLE - SKIRT)) ** 2), z)
            for u, v in ((-9, J0), (J0, J1), (J1, 99)):
                p = g.intersection(rect(u, -9, v, 9))
                B.lay(N, m, p, low, (0, q, 0))
                B.lay(N, N['dark'], p, lambda s, z: low(s, z, -.03), (0, -q, 0))
            B.rim(N, m, g, lambda s, z, d: low(s, z, d), 0, -.03, False)
            for x in (6.55, 7.60, 8.65, 9.70, 10.75, 11.80, 12.85):
                B.lay(N, N['shut'], rect(x - .004, SKIRT + .01, x + .004, SOLE - .05), lambda s, z: low(s, z, .002), (0, q, 0))
            B.lay(N, line or N['line'], rect(J0, SOLE - .035, J1, SOLE - .004), lambda s, z: low(s, z, .006), (0, q, 0))
            for x in (9.18,):                                 # louvres in one panel
                for k in range(5):
                    B.lay(N, N['line'], rect(x - .16, .56 + k * .06, x + .16, .585 + k * .06), lambda s, z: low(s, z, .008), (0, q, 0))
        N['part']('10_Floor')
        plan = [(s, half(s) - .06) for s in (.18, J0, J1, L - .10)]
        for z, up in ((SOLE - .02, -1), (1.0, 1)):
            N['poly'](N['dark'] if up < 0 else N['floor'], [(s, y, z) for s, y in plan] + [(s, -y, z) for s, y in plan[::-1]], (0, 0, up))
        for e in (0, 1):                                      # below the ends
            s = .20 if e == 0 else L - .12
            N['poly'](N['dark'], [(s, -.62, SOLE), (s, .62, SOLE), (s, .52, .60), (s, -.52, .60)], (2 * e - 1, 0, 0))

    def bumper(self, m, side, e=0, z0=.86, z1=1.045, ribs=4):
        """A heavy ribbed beam across the end, and a block on each side of it."""
        N, sg = self.N, 1 if e else -1
        N['part']('05_Bumper_' + ('B' if e else 'F'))
        s0 = 0 if e == 0 else L
        out = []
        for k in range(-20, 21):                              # its face from above: bowed, the corners turned back
            y = .765 * k / 20
            t = max(0, (abs(y) - .60) / .165)
            out.append((s0 + sg * (.175 - .045 * (y / .765) ** 2 - .10 * t ** 2.2), y))
        n = ribs * 2 + 1
        rows = []
        for i in range(n):
            for v in (0, 1):
                z = lerp(z0, z1, (i + v) / n)
                d = 0 if i % 2 == 0 else .020
                rows.append([(s - sg * d if abs(y) < .64 else s, y, z) for s, y in out])
        N['grid'](m, rows, (sg, 0, 0), smooth=False)
        inner = [(s0 - sg * .10, y) for s, y in out]
        for z, up, k in ((z0, -1, rows[0]), (z1, 1, rows[-1])):
            N['poly'](m, [p for p in k] + [(s, y, z) for s, y in inner[::-1]], (0, 0, up))
        for j in (0, -1):
            N['poly'](m, [(out[j][0], out[j][1], z0), (inner[j][0], inner[j][1], z0), (inner[j][0], inner[j][1], z1), (out[j][0], out[j][1], z1)], (0, out[j][1], 0))
        N['box'](N['black'], (s0 + sg * .172, 0, lerp(z0, z1, .5)), .012, .20, .035)
        a, b = (.12, .70) if e == 0 else (L - .70, L - .12)
        for q in (1, -1):
            S = self.S(q)
            p = [S(s, SOLE + .1, d) for s in (a, b) for d in (-.02, .075)]
            z0b, z1b = z0 - .01, z1 + .02
            f = lambda i, z: (p[i][0], p[i][1], z)
            for ring, way in (((1, 3), (0, q, 0)), ((0, 1), (-1, 0, 0)), ((2, 3), (1, 0, 0))):
                N['poly'](side, [f(ring[0], z0b), f(ring[1], z0b), f(ring[1], z1b), f(ring[0], z1b)], way)
            for z, up in ((z0b, -1), (z1b, 1)):
                N['poly'](side, [f(0, z), f(1, z), f(3, z), f(2, z)], (0, 0, up))

    def coupler(self, e=0):
        N, sg = self.N, 1 if e else -1
        s0 = (0 if e == 0 else L) + sg * .315                 # it reaches .4 m past the bumper
        N['part']('33_Coupler_' + ('B' if e else 'F'))
        N['rod'](N['dark'], (s0 - sg * 1.2, 0, .62), (s0 + sg * .05, 0, .60), .07, 14)
        N['disc'](N['steel2'], (s0 - sg * .10, 0, .60), 0, .12, .10, 20)
        N['box'](N['dark'], (s0 + sg * .10, 0, .60), .22, .40, .26, .05, 0, .02)
        N['box'](N['steel2'], (s0 + sg * .23, -.09, .60), .06, .16, .18, .03, 0, .01)
        N['lathe'](N['steel2'], (s0 + sg * .20, .10, .60), 0, [(-sg * .04, .09), (sg * .10, .035)] if sg > 0 else [(-.10, .035), (.04, .09)], 16, 1, True)
        N['box'](N['dark'], (s0 + sg * .05, -.40, .60), .16, .30, .22, .03, 0, .015)
        for y in (-.55, -.24, .22, .34):                      # hoses
            N['tube'](N['rub'], [(s0 - sg * .10, y, .84), (s0 + sg * .02, y * .9, .52), (s0 + sg * .07, y * .5, .40), (s0 + sg * .08, y * .3, .50)], .016, 6)
        if e == 0:
            N['lathe'](N['alloy'], (.18, -.62, .72), 0, [(-.08, .085), (-.05, .05), (.05, .028)], 18, 1, True)      # the horn

    def bogie(self, c, k):
        N = self.N
        N['part'](f'30_Bogie_{k}')
        N['box'](N['dark'], (c, 0, .56), .60, 1.70, .26, .05, 1, .02)
        for q in (1, -1):
            N['box'](N['steel2'], (c, q * .93, .52), 2.40, .13, .16, .05, 1, .02)
            for a in (-1, 1):
                s = c + a * AXLE
                N['box'](N['steel2'], (s, q * .94, WHEEL), .30, .17, .24, .05, 1, .02)
                N['disc'](N['steel'], (s, q * 1.035, WHEEL), 1, .075, .03, 16)
                N['disc'](N['rub'], (c + a * .22, q * .98, .62), 2, .10, .20, 18)
                N['rod'](N['steel2'], (c + a * .50, q * 1.0, .40), (c + a * .34, q * 1.0, .74), .03)
            N['box'](N['steel'], (c, q * 1.0, .33), .50, .05, .09, .02, 1, .008)
        for a in (-1, 1):
            s = c + a * AXLE
            N['part'](f'31_Axle_{2 * k + (a > 0) - 1}')
            N['rod'](N['steel2'], (s, -.80, WHEEL), (s, .80, WHEEL), .07, 16)
            for q in (1, -1):
                N['lathe'](N['steel'], (s, q * .755, WHEEL), 1, [(-.075, .26), (-.070, WHEEL + .025), (-.052, WHEEL + .024), (-.036, WHEEL), (.055, WHEEL), (.062, WHEEL - .02), (.062, WHEEL - .07), (.045, WHEEL - .10), (.035, .13), (.075, .10), (.078, .0005)], 40, q, True)

    def underneath(self):
        N = self.N
        for k, c in enumerate(BOGIES):
            self.bogie(c, k + 1)
        N['part']('32_Chests')
        for x, l in ((7.0, 1.3), (8.7, 1.5), (10.6, 1.7), (12.4, 1.2)):
            N['box'](N['dark'], (x, 0, .60), l, 1.9, .46, .04, 1, .02)
            for q in (1, -1):
                N['box'](N['steel2'], (x, q * .98, .50), l - .1, .10, .28, .03, 1, .01)
        self.coupler(0)
        self.coupler(1)

    # ---- inside
    def saloon(self, seat, pole):
        N = self.N
        N['part']('20_Interior')
        N['box'](N['inside'], ((J0 + J1) / 2, 0, 3.10), J1 - J0, 2.4, .04, .03, 2, .01)
        N['box'](N['inside'], (J1 + .85, 0, 3.10), 1.7, 1.5, .04, .03, 2, .01)
        for q in (1, -1):
            N['box'](N['white'], ((J0 + J1) / 2, q * .62, 3.065), J1 - J0, .16, .03, .015, 0, .008)
            holes = union([g for g, *_ in self.holes[q]])
            wall = rect(J0, 1.0, J1, 3.1).difference(holes)
            S = self.S(q)
            B.lay(N, N['inside'], wall, lambda s, z: S(s, z, -.055), (0, -q, 0))
            tail = rect(J1, 1.0, L - .35, 3.1).difference(holes)
            B.lay(N, N['inside'], tail, lambda s, z: S(s, z, -.055), (0, -q, 0))
            N['rod'](N['chrome'], (J0 + .3, q * .62, 2.86), (J1 - .1, q * .62, 2.86), .018, 8)
        N['box'](N['inside'], (J0 + .05, 0, 2.05), .05, 2.50, 2.10, .04, 0, .015)
        N['box'](N['tint'], (J0 + .02, .35, 2.45), .012, .60, .80, .04, 0)
        N['part']('21_Seats')
        def chair(x, y, face):
            N['box'](seat, (x, y, 1.42), .44, .42, .09, .06, 2, .03)
            N['box'](seat, (x - face * .20, y, 1.76), .07, .42, .66, .08, 0, .025)
            N['rod'](N['steel'], (x, y, 1.0), (x, y, 1.40), .03, 8)
        for k in range(15):                                   # two and two along the doorless side, one by the doors
            x = 2.75 + k * 1.02
            for y in (-.98, -.54):
                chair(x, y, -1)
        for a, b in ((2.6, 3.4), (6.0, 8.8), (11.3, 14.1), (16.7, 19.0)):
            n = max(1, round((b - a) / .9))
            for k in range(n):
                chair(a + .3 + k * (b - a - .3) / n, .96 if b < 18 else .78, 1)
        N['part']('23_Grab_poles')
        for x in DOORS:
            for d in (-DH - .10, DH + .10):
                N['rod'](pole, (x + d, .78, 1.0), (x + d, .78, 3.08), .018, 10)
            N['rod'](pole, (x, .05, 1.0), (x, .05, 3.08), .018, 10)
        N['part']('24_Cab_desk')
        N['box'](N['dark'], (.78, 0, 1.52), .62, 1.30, .72, .10, 2, .03)
        N['box'](N['plastic'], (.80, 0, 1.91), .50, 1.10, .08, .05, 2, .02)
        for y in (-.30, 0, .30):
            N['disc'](N['alloy'], (.86, y, 1.955), 2, .06, .012, 20)
        N['box'](N['plastic'], (1.40, 0, 1.55), .46, .46, .10, .08, 2, .03)
        N['box'](N['plastic'], (1.62, 0, 1.95), .10, .46, .72, .08, 0, .03)

    # ---- the back, and the fittings on the sides
    def back(self, door, lampbox=None, number=None):
        """The flat back: the emergency door in the middle, a small route sign over it, tall lamps low at each side."""
        N, e = self.N, 1
        N['part']('02_Back')
        leaf = rounded(-.37, 1.07, .37, 3.12, .03)
        pane = rounded(-.265, 2.12, .265, 2.99, .035)
        sign = rounded(-.285, 3.195, .285, 3.455, .02)
        lamps = [rounded(min(q * .50, q * .645), 1.19, max(q * .50, q * .645), 1.53, .015) for q in (1, -1)]
        self.cap(N['shut'], e, leaf.exterior.buffer(.007), .002)
        for z in (1.45, 2.95):
            N['rod'](N['alloy'], (self.X[1](.37, z) + .015, .37, z - .07), (self.X[1](.37, z) + .015, .37, z + .07), .012, 8)
        g = pane.buffer(-.035)
        self.cap(N['rub'], e, pane.difference(g), .006)
        self.cap(N['glass'], e, g, .002)
        self.end_rim(N['rub'], e, pane, .006, -.03)
        self.cap(N['rub'], e, sign, .006)
        self.cap(N['screen'], e, sign.buffer(-.030), .008)
        for h, q in zip(lamps, (1, -1)):
            self.cap(N['rub'], e, h, .008)
            y = q * .5725
            for z, k in ((1.435, 'amber'), (1.335, 'red'), (1.245, 'lamp')):
                self.cap(N[k], e, rounded(y - .045, z - .040, y + .045, z + .040, .008), .012)
        N['disc'](N['alloy'], (self.X[1](-.28, 2.02) + .02, -.28, 1.98), 0, .025, .04, 14)
        N['rod'](N['alloy'], (self.X[1](-.28, 2.0) + .045, -.28, 1.98), (self.X[1](-.28, 2.0) + .045, -.28, 1.88), .009, 6)
        for q in (1, -1):                                     # the upright rails at the corners
            y = q * .655
            N['tube'](N['alloy'], [(self.X[1](y, z) + h, y, z) for z, h in ((1.08, .0), (1.10, .05), (2.10, .05), (2.12, .0))], .016)
        self.holes['b'].append((pane.buffer(-.01),))

    def back_windows(self, a=18.60, b=19.55, sash=None):
        for q in (1, -1):
            g = rounded(a, PANE[0], b, PANE[1] + .02, .05)
            self.holes[q].append((g,))
            self.tail_panes = getattr(self, 'tail_panes', []) + [(q, g, sash)]

    def fittings(self, arm=(.42, 3.44), mirror=(1.20, 3.02)):
        """Amber side lamps by the seams, mirrors on their arms, rain rails."""
        N = self.N
        for q in (1, -1):
            N['part']('17_Side_fittings_' + ('L' if q > 0 else 'R'))
            S = self.S(q)
            for x in (J0 + .055, J1 - .055):
                N['box'](N['amber'], S(x, 2.42, .020), .075, .05, .20, .012, 1, .012)
            a = S(arm[0], arm[1] - .06, 0)
            y0 = N['interp'](sorted((self.roof_at(arm[0], j)[1], self.roof_at(arm[0], j)[0]) for j in range(len(MID))), arm[1])
            foot = (arm[0], q * (y0 - .02), arm[1])
            tip = S(mirror[0], mirror[1], .20)
            tip = (tip[0], tip[1], arm[1] - .10)
            N['disc'](N['black'], (foot[0], foot[1] + q * .03, foot[2]), 1, .045, .10, 14)
            N['tube'](N['black'], [foot, (foot[0], foot[1] + q * .10, foot[2] + .01), (lerp(foot[0], tip[0], .9), tip[1] - q * .02, tip[2] + .03), tip, (tip[0] + .02, tip[1], mirror[1] + .15)], .018, 8)
            N['box'](N['black'], (tip[0] + .02, tip[1], mirror[1]), .09, .19, .36, .05, 0, .025)
            N['box'](N['reflect'], (tip[0] + .067, tip[1], mirror[1]), .006, .15, .31, .04, 0)

    # ---- on the roof
    def ridges(self, m, a=J0 + .05, b=J1 - .05, ys=(.12, .36, .60, .84), cove=((1.275, 3.31), (1.17, 3.415), (1.02, 3.495))):
        N = self.N
        N['part']('14_Roof')
        for q in (1, -1):
            for y in ys:
                N['rod'](m, (a, q * y, self.ridge(9, y) + .002), (b, q * y, self.ridge(9, y) + .002), .012, 6)
            for y, z in cove:
                y *= HW / 1.325
                N['rod'](m, (a, q * y, z), (b, q * y, z), .009, 6)

    def hump(self, a, b, w, h, m, slope=(.5, .9), sides=.22, louvres=(), dark=None, fans=(), name='A'):
        """A cooler: a flat top h over the ridge, its ends sloped back by `slope`, its sides in by `sides`; louvred
        openings [(from, to, bars), ...] in the slope of the sides."""
        N = self.N
        N['part']('15_Cooler_' + name)
        z0, t = self.ridge(9, w) - .03, 3.62 + h
        u = w - sides
        a2, b2 = a + slope[0], b - slope[1]
        N['poly'](m, [(a2, -u, t), (b2, -u, t), (b2, u, t), (a2, u, t)], (0, 0, 1))
        for q in (1, -1):
            N['poly'](m, [(a, q * w, z0), (b, q * w, z0), (b2, q * u, t), (a2, q * u, t)], (0, q, .4))
            at = lambda s, v, d=0.0: (s, q * (lerp(w, u, v) + d), lerp(z0, t, v) + d * .5)
            for c, d, n in louvres:
                N['poly'](dark or N['shut'], [at(c, .22, .003), at(d, .22, .003), at(d, .88, .003), at(c, .88, .003)], (0, q, .4))
                for k in range(n):
                    v = .22 + .66 * (k + .5) / n
                    N['rod'](m, at(c, v, .012), at(d, v, .012), .016, 6)
                N['rod'](m, at((c + d) / 2, .22, .014), at((c + d) / 2, .88, .014), .014, 6)
        N['poly'](m, [(a, -w, z0), (a, w, z0), (a2, u, t), (a2, -u, t)], (-1, 0, .5))
        N['poly'](m, [(b, -w, z0), (b, w, z0), (b2, u, t), (b2, -u, t)], (1, 0, .5))
        for s in (a2, b2):
            N['rod'](N['trim'], (s, -u, t), (s, u, t), .008, 6)
        for q in (1, -1):
            N['rod'](N['trim'], (a2, q * u, t), (b2, q * u, t), .008, 6)
        for x, r in fans:
            N['disc'](N['dark'], (x, 0, t + .002), 2, r, .012, 32)
            for i in range(1, 6):
                N['tor'](N['steel'], (x, 0, t + .012), 2, r * i / 5, .006, 28, 5)
            for i in range(3):
                k = i * math.pi / 3
                N['rod'](N['trim'], (x - r * math.cos(k), -r * math.sin(k), t + .014), (x + r * math.cos(k), r * math.sin(k), t + .014), .006, 6)

    def pantograph(self, arm, foot=4.05, knee=(2.80, 4.92), head=(4.45, 5.74)):
        """The single-arm pantograph behind the cab, its knee towards the front, up at the wire."""
        N = self.N
        rod, tube, box = N['rod'], N['tube'], N['box']
        z = self.ridge(3, 0) + .02
        N['part']('40_Pantograph_base')
        for x in (2.75, 4.75):
            for q in (-1, 1):
                N['lathe'](N['burg'], (x, q * .46, z + .08), 2, [(-.08, .045)] + [(-.07 + .02 * i, .062 if i % 2 else .040) for i in range(8)] + [(.08, .045)], 14, 1, True)
            rod(arm, (x, -.54, z + .19), (x, .54, z + .19), .030)
        for q in (-1, 1):
            rod(arm, (2.55, q * .40, z + .19), (4.95, q * .40, z + .19), .030)
        rod(arm, (4.12, .16, z + .27), (4.95, .16, z + .22), .075, 14)          # the springs
        rod(arm, (4.12, -.16, z + .27), (4.95, -.16, z + .22), .075, 14)
        box(arm, (foot, 0, z + .26), .26, .62, .15, .03, 2, .01)
        box(N['steel2'], (3.30, 0, z + .22), .34, .30, .12, .03, 2, .01)
        N['part']('41_Pantograph_arm')
        rod(arm, (foot, 0, z + .30), (knee[0], 0, knee[1]), .050, 14)
        rod(arm, (foot - .34, .10, z + .28), (knee[0] + .05, .08, knee[1] - .16), .018)
        rod(arm, (knee[0], -.20, knee[1]), (knee[0], .20, knee[1]), .042, 14)
        at = lambda t, y: (lerp(knee[0], head[0], t), y, lerp(knee[1], head[1] - .06, t))
        for q in (-1, 1):
            rod(arm, at(0, q * .16), at(1, q * .30), .022, 10)
        for t in (.33, .66):
            rod(arm, at(t, -lerp(.16, .30, t)), at(t, lerp(.16, .30, t)), .014, 8)
        rod(arm, (head[0], -.36, head[1] - .06), (head[0], .36, head[1] - .06), .020)
        N['part']('42_Pantograph_head')
        for a in (-1, 1):
            tube(N['shut'], [(head[0] + a * .19, y, head[1] + h) for y, h in ((-.88, -.22), (-.80, -.09), (-.62, 0), (.62, 0), (.80, -.09), (.88, -.22))], .018)
            box(N['black'], (head[0] + a * .19, 0, head[1] + .018), .038, 1.10, .024)
        for q in (-1, 1):
            rod(N['steel'], (head[0] - .19, q * .45, head[1] - .01), (head[0] + .19, q * .45, head[1] - .01), .013)
