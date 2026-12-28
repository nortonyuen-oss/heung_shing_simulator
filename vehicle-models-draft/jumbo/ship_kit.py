"""Mesh tools for the floating restaurant: one mesh per material, tiled roofs with upturned corners, railings, lamps.

Metres, true to scale. X along the ship (left to right seen from the entrance), Y from the entrance front (0) to the
back, Z above the water."""
import math

import bpy  # first: bmesh and mathutils come with it
import bmesh
from mathutils import Vector

V = Vector
UP = V((0, 0, 1))


class Batch:
    """everything drawn in one material goes into one mesh."""

    def __init__(self):
        self.m = {}
        self.soft = set()
        self.posts = set()

    def _g(self, mat):
        return self.m.setdefault(mat, ([], []))

    def mesh(self, mat, verts, faces):
        v, f = self._g(mat)
        n = len(v)
        v.extend(tuple(p) for p in verts)
        f.extend(tuple(i + n for i in q) for q in faces)

    def poly(self, mat, pts):
        self.mesh(mat, pts, [tuple(range(len(pts)))])

    def box(self, mat, a, b):
        x0, y0, z0 = (min(p, q) for p, q in zip(a, b))
        x1, y1, z1 = (max(p, q) for p, q in zip(a, b))
        self.mesh(mat, [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)],
                  [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])

    def plate(self, mat, pts, d):
        """a flat outline (convex or not) given thickness: `d` is the vector to its other side."""
        n = len(pts)
        P = [V(p) for p in pts]
        d = V(d)
        nrm = sum(((P[i]).cross(P[(i + 1) % n]) for i in range(n)), V((0, 0, 0)))
        if nrm.dot(d) > 0:
            P = P[::-1]
        self.mesh(mat, P + [p + d for p in P], [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] +
                  [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)])

    def tube(self, mat, pts, r, sides=6, caps=True, flat=1.0):
        """a rod along pts; r: one radius or one for each point; flat: its height as a share of its width."""
        P = [V(p) for p in pts]
        R = r if isinstance(r, (list, tuple)) else [r] * len(P)
        vs, fs = [], []
        for i, p in enumerate(P):
            t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
            a = t.cross(UP)
            a = a.normalized() if a.length > 1e-4 else V((1, 0, 0))
            b = a.cross(t)
            for k in range(sides):
                w = 2 * math.pi * (k + .5) / sides
                vs.append(p + a * math.cos(w) * R[i] + b * math.sin(w) * R[i] * flat)
        for i in range(len(P) - 1):
            for k in range(sides):
                a, b = i * sides + k, i * sides + (k + 1) % sides
                fs.append((a, b, b + sides, a + sides))
        if caps:
            fs.append(tuple(range(sides))[::-1]); n = (len(P) - 1) * sides
            fs.append(tuple(range(n, n + sides)))
        self.mesh(mat, vs, fs)
        if sides >= 6: self.soft.add(mat)

    def ball(self, mat, c, r, seg=8, rings=5, squash=1.0):
        c = V(c)
        vs = [c + V((0, 0, -r * squash))]
        for j in range(1, rings):
            a = -math.pi / 2 + math.pi * j / rings
            for k in range(seg):
                w = 2 * math.pi * k / seg
                vs.append(c + V((r * math.cos(a) * math.cos(w), r * math.cos(a) * math.sin(w), r * math.sin(a) * squash)))
        vs.append(c + V((0, 0, r * squash)))
        fs = [(0, 1 + (k + 1) % seg, 1 + k) for k in range(seg)]
        for j in range(rings - 2):
            for k in range(seg):
                a, b = 1 + j * seg + k, 1 + j * seg + (k + 1) % seg
                fs.append((a, b, b + seg, a + seg))
        n = 1 + (rings - 2) * seg
        fs += [(n + k, n + (k + 1) % seg, len(vs) - 1) for k in range(seg)]
        self.mesh(mat, vs, fs)
        self.soft.add(mat)

    def lathe(self, mat, x, y, prof, seg=16):
        """prof [(radius, z)] from the bottom up, turned about an upright line."""
        vs, fs = [], []
        for r, z in prof:
            vs += [(x + r * math.cos(2 * math.pi * k / seg), y + r * math.sin(2 * math.pi * k / seg), z) for k in range(seg)]
        for j in range(len(prof) - 1):
            for k in range(seg):
                a, b = j * seg + k, j * seg + (k + 1) % seg
                fs.append((a, b, b + seg, a + seg))
        fs.append(tuple(range(seg))[::-1]); fs.append(tuple(range((len(prof) - 1) * seg, len(prof) * seg)))
        self.mesh(mat, vs, fs)
        self.soft.add(mat)

    def write(self, mats, coll):
        out = {}
        for name, (vs, fs) in self.m.items():
            me = bpy.data.meshes.new(name)
            me.from_pydata(vs, [], fs)
            me.validate()
            me.materials.append(mats[name])
            if name in self.soft:
                me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
                me.set_sharp_from_angle(angle=math.radians(38))
            me.update()
            ob = bpy.data.objects.new(name, me)
            coll.objects.link(ob)
            out[name] = ob
        return out


class Face:
    """a wall seen from outside: u to the reader's right, v up, d out of the wall."""

    def __init__(self, b, origin, right, out):
        self.b, self.o, self.r, self.n = b, V(origin), V(right), V(out)

    def p(self, u, v, d=0.0):
        return self.o + self.r * u + UP * v + self.n * d

    def box(self, mat, u0, u1, v0, v1, d0, d1):
        self.b.box(mat, self.p(u0, v0, d0), self.p(u1, v1, d1))

    def plate(self, mat, pts, d0, d1):
        """an outline [(u, v)] standing from depth d0 to d1."""
        self.b.plate(mat, [self.p(u, v, d0) for u, v in pts], self.n * (d1 - d0))

    def rod(self, mat, pts, r, d=0.0, sides=6):
        self.b.tube(mat, [self.p(u, v, d) for u, v in pts], r, sides)

    def bulbs(self, u0, v0, u1, v1, d, gap=0.38, r=0.055):
        a, c = self.p(u0, v0, d), self.p(u1, v1, d)
        string(self.b, [a, c], gap, r)


def string(b, pts, gap=0.38, r=0.055, mat='bulb'):
    """light bulbs along a line, evenly spaced."""
    P = [V(p) for p in pts]
    L = [0.0]
    for p, q in zip(P, P[1:]):
        L.append(L[-1] + (q - p).length)
    n = max(1, round(L[-1] / gap))
    i = 0
    for k in range(n + 1):
        s = L[-1] * k / n
        while i < len(P) - 2 and s > L[i + 1]:
            i += 1
        t = (s - L[i]) / max(1e-9, L[i + 1] - L[i])
        b.ball(mat, P[i].lerp(P[i + 1], min(1, t)), r, 6, 4)


# ── roofs ──
class Roof:
    """a tiled roof on a rectangle: eaves outside, ridge or wall line inside, corners turned up, a gold ridge on each hip.

    eave (x0, y0, x1, y1), top (x0, y0, x1, y1), z0 at the eaves, z1 at the top; sag: 0 straight, 1 very hollow;
    lift: how far the corners rise, over `run` metres of the eave; horn (out, up): the gold tip beyond the corner."""

    def __init__(self, b, eave, top, z0, z1, sag=0.35, lift=0.4, run=3.0, horn=(0.7, 1.2), pitch=0.38, power=2.0):
        self.b, self.e, self.t, self.z0, self.z1 = b, eave, top, z0, z1
        self.sag, self.lift, self.run, self.horn, self.pitch, self.power = sag, lift, run, horn, pitch, power

    def z(self, t, du):
        """height at the share t of the way in, du metres along the eave from the hip."""
        f = t * (1 - self.sag) + self.sag * t ** (self.power + 1 if self.power > 2 else 2)
        k = max(0.0, 1 - du / self.run)
        return self.z0 + (self.z1 - self.z0) * f + self.lift * k ** 2.2 * (1 - t) ** 1.6

    def side(self, which, gap=None, mat='tile', eave_bulbs=True, steps=5):
        """one slope; which: front, back, left, right. gap (a, b): left out between these along the eave."""
        ex0, ey0, ex1, ey1 = self.e
        tx0, ty0, tx1, ty1 = self.t
        if which == 'front':   A, d, n, L, S, kl, kr = V((ex0, ey0, 0)), V((1, 0, 0)), V((0, 1, 0)), ex1 - ex0, ty0 - ey0, tx0 - ex0, ex1 - tx1
        elif which == 'back':  A, d, n, L, S, kl, kr = V((ex1, ey1, 0)), V((-1, 0, 0)), V((0, -1, 0)), ex1 - ex0, ey1 - ty1, ex1 - tx1, tx0 - ex0
        elif which == 'left':  A, d, n, L, S, kl, kr = V((ex0, ey1, 0)), V((0, -1, 0)), V((1, 0, 0)), ey1 - ey0, tx0 - ex0, ey1 - ty1, ty0 - ey0
        else:                  A, d, n, L, S, kl, kr = V((ex1, ey0, 0)), V((0, 1, 0)), V((-1, 0, 0)), ey1 - ey0, ex1 - tx1, ty0 - ey0, ey1 - ty1
        spans = [(0, L)] if not gap else [(0, gap[0]), (gap[1], L)]
        b = self.b
        for u0, u1 in spans:
            if u1 - u0 < 0.05:
                continue
            ribs = max(1, round((u1 - u0) / self.pitch))
            pitch = (u1 - u0) / ribs
            cols = []                                   # a tile channel, then a round rib: five points a rib
            for i in range(ribs):
                for q, h in ((0.0, 0.0), (0.5, 0.0), (0.58, 0.07), (0.75, 0.1), (0.92, 0.07)):
                    cols.append((u0 + (i + q) * pitch, h))
            cols.append((u1, 0.0))
            vs, fs = [], []
            for u, h in cols:
                tm = min(1.0, u / kl if kl > 1e-6 else 1.0, (L - u) / kr if kr > 1e-6 else 1.0)
                for j in range(steps + 1):
                    t = tm * j / steps
                    du = min(u - kl * t, L - u - kr * t)
                    p = A + d * u + n * S * t
                    vs.append((p.x, p.y, self.z(t, max(0, du)) + h * min(1, tm * 6)))
            for i in range(len(cols) - 1):
                for j in range(steps):
                    a = i * (steps + 1) + j
                    c = a + steps + 1
                    fs.append((a, c, c + 1, a + 1))
            b.mesh(mat, vs, fs)
            for i in range(ribs):                       # the round ends of the ribs
                P = []
                for j, h in ((0.5, 0.0), (0.58, 0.07), (0.75, 0.1), (0.92, 0.07), (1.0, 0.0)):
                    u = u0 + (i + j) * pitch; p = A + d * u - n * 0.01
                    P.append(V((p.x, p.y, self.z(0, max(0, min(u, L - u))) + h * min(1, 6 * min(u / kl if kl > 1e-6 else 1, (L - u) / kr if kr > 1e-6 else 1)) + (0.012 if h else -0.03))))
                b.poly('red', P)
            # the red board under the tiles' edge, the boards under the roof, and the bulbs along it
            m = max(2, round((u1 - u0) / 0.6))
            edge = []
            for i in range(m + 1):
                u = u0 + (u1 - u0) * i / m
                p = A + d * u
                edge.append(V((p.x, p.y, self.z(0, min(u, L - u)))))
            vs, fs = [], []
            for p in edge:
                q = p + n * 0.09
                vs += [p + V((0, 0, 0.02)), p + V((0, 0, -0.15)), q + V((0, 0, -0.15)), q + V((0, 0, 0.0))]
            for i in range(m):
                a = i * 4
                fs += [(a, a + 1, a + 5, a + 4), (a + 1, a + 2, a + 6, a + 5), (a + 2, a + 3, a + 7, a + 6)]
            b.mesh('red', vs, fs)
            if eave_bulbs:
                string(b, [p - n * 0.03 + V((0, 0, -0.16)) for p in edge], self.pitch)
            if gap:                                    # the cut end of the roof
                for u in (u0, u1):
                    if 0 < u < L:
                        P = [A + d * u + n * S * t for t in (0, .25, .5, .75, 1)]
                        up = [V((p.x, p.y, self.z(t, 9) + .05)) for p, t in zip(P, (0, .25, .5, .75, 1))]
                        b.plate('red', [V((p.x, p.y, self.z0 - .12)) for p in (P[0], P[-1])] + up[::-1], d * (0.05 if u == u0 else -0.05))

    def soffit(self, inner, z=None, gap=None, back=None):
        """the boards under the eaves, from the edge in to the rectangle `inner`."""
        z = self.z0 - 0.06 if z is None else z
        ex0, ey0, ex1, ey1 = self.e; ix0, iy0, ix1, iy1 = inner
        b = self.b
        b.poly('soffit', [(ex0, ey0, z), (ix0, iy0, z), (ix0, iy1, z), (ex0, ey1, z)]); b.poly('soffit', [(ex1, ey0, z), (ex1, ey1, z), (ix1, iy1, z), (ix1, iy0, z)])
        if back:                                       # only at the two ends of the back
            b.poly('soffit', [(ex0, ey1, z), (ix0, iy1, z), (-back, iy1, z), (-back, ey1, z)]); b.poly('soffit', [(back, ey1, z), (back, iy1, z), (ix1, iy1, z), (ex1, ey1, z)])
        else: b.poly('soffit', [(ex0, ey1, z), (ix0, iy1, z), (ix1, iy1, z), (ex1, ey1, z)])
        if gap:
            b.poly('soffit', [(ex0, ey0, z), (gap[0], ey0, z), (gap[0], iy0, z), (ix0, iy0, z)]); b.poly('soffit', [(gap[1], ey0, z), (ex1, ey0, z), (ix1, iy0, z), (gap[1], iy0, z)])
        else:
            b.poly('soffit', [(ex0, ey0, z), (ex1, ey0, z), (ix1, iy0, z), (ix0, iy0, z)])

    def hip(self, corner, r=0.13, bell=True, bulbs=True, over=None):
        """the gold ridge down a corner ('fl', 'fr', 'bl', 'br') and its horn. over: points above the top to start from."""
        ex0, ey0, ex1, ey1 = self.e; tx0, ty0, tx1, ty1 = self.t
        E = V((ex0 if corner[1] == 'l' else ex1, ey0 if corner[0] == 'f' else ey1, 0))
        T = V((tx0 if corner[1] == 'l' else tx1, ty0 if corner[0] == 'f' else ty1, 0))
        out = (E - T); out.normalize()
        pts = [V(p) for p in (over or [])]
        n = 9
        for i in range(n + 1):
            t = 1 - i / n
            p = E.lerp(T, t)
            pts.append(V((p.x, p.y, self.z(t, 0) + 0.1)))
        k = len(pts)
        o, up = self.horn
        for i in range(1, 9):
            s = i / 8
            p = E + out * o * math.sin(s * 1.35) / math.sin(1.35)
            pts.append(V((p.x, p.y, self.z(0, 0) + 0.1 + up * s ** 1.55)))
        rad = [r] * (k - 2) + [r * 1.15] * 2 + [r * (1.15 - 1.0 * (i / 8) ** 1.2) for i in range(1, 9)]
        self.b.tube('gold', pts, rad, 6, flat=1.35)
        if bulbs:
            string(self.b, [p + V((0, 0, rr * 1.35 + 0.03)) for p, rr in zip(pts, rad)], 0.36, 0.05)
        if bell:                                        # the gilt fish head at the corner, and the bell under it
            c = E + out * 0.12
            z = self.z(0, 0) - 0.12
            self.b.tube('gold', [V((c.x, c.y, z)), V((c.x, c.y, z)) + out * 0.42 + V((0, 0, -0.02))], [0.13, 0.05], 6)
            c = E + out * 0.3
            self.b.tube('gold', [(c.x, c.y, z - 0.05), (c.x, c.y, z - 0.3)], 0.012, 4)
            self.b.lathe('white', c.x, c.y, [(0.14, z - 0.62), (0.12, z - 0.55), (0.07, z - 0.4), (0.03, z - 0.3)], 10)
        return pts

    def all(self, hips=True, **k):
        for w in ('front', 'back', 'left', 'right'):
            self.side(w, **k)
        if hips:
            for c in ('fl', 'fr', 'bl', 'br'):
                self.hip(c)


# ── railings and lamps ──
def railing(b, pts, style='white', gap=1.25, h=1.0, z_end=None, bulbs=False, closed=False):
    """a Chinese balustrade along pts (each with its own floor height). style: 'white' red frame, white panels, white
    post caps; 'red' the roof deck's plain red bars with gold caps; 'low' the dark one before the entrance."""
    P = [V(p) for p in pts]
    if closed: P.append(P[0])
    for i, (p, q) in enumerate(zip(P, P[1:])):
        L = V((q.x - p.x, q.y - p.y, 0)).length
        n = max(1, round(L / gap))
        dr = V((q.x - p.x, q.y - p.y, 0)).normalized()
        nr = V((-dr.y, dr.x, 0))
        for k in range(n + 1):
            if k == n and i < len(P) - 2:
                continue
            c = p.lerp(q, k / n)
            post(b, c, dr, nr, style, h)
        for k in range(n):
            a, c = p.lerp(q, k / n), p.lerp(q, (k + 1) / n)
            bar(b, 'rail', a, c, nr, h, 0.09, 0.07)                      # the handrail
            bar(b, 'rail', a, c, nr, 0.1, 0.12, 0.08)
            if style == 'red':
                bar(b, 'rail', a, c, nr, h * 0.62, 0.05, 0.04); bar(b, 'rail', a, c, nr, h * 0.36, 0.05, 0.04)
                continue
            bar(b, 'rail', a, c, nr, h * 0.62, 0.07, 0.05)
            if style != 'low':
                for s0, s1 in ((0.1, 0.47), (0.53, 0.9)):                   # two white panels between the posts
                    bar(b, 'panel', a.lerp(c, s0), a.lerp(c, s1), nr, h * 0.36, h * 0.34, 0.035)
                m = a.lerp(c, 0.5)
                b.box('rail', m + V((-.03, -.03, .1)), m + V((.03, .03, h * .62)))
            for s in ((0.33, 0.67) if style != 'low' else (0.5,)):       # the little white cups between the rails
                m = a.lerp(c, s) + V((0, 0, h * 0.62))
                b.lathe('panel', m.x, m.y, [(0.03, m.z), (0.035, m.z + h * .14), (0.085, m.z + h * .3), (0.085, m.z + h * .34)], 6)
        if bulbs:
            string(b, [p + nr * -0.12 + V((0, 0, -0.03)), q + nr * -0.12 + V((0, 0, -0.03))], 0.4)


def bar(b, mat, a, c, nr, z, h, w):
    """a level strip from a to c, centred at height z above them."""
    lo, hi = V((0, 0, z - h / 2)), V((0, 0, z + h / 2))
    o = nr * w / 2
    b.mesh(mat, [a - o + lo, a + o + lo, a + o + hi, a - o + hi, c - o + lo, c + o + lo, c + o + hi, c - o + hi],
           [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)])


def post(b, c, dr, nr, style, h):
    at = (round(c.x, 1), round(c.y, 1), round(c.z, 1))      # two lengths of railing share the post where they meet
    if at in b.posts: return
    b.posts.add(at)
    b.box('rail', c + V((-.055, -.055, 0)), c + V((.055, .055, h + 0.05)))
    if style == 'red':
        b.lathe('goldcap', c.x, c.y, [(0.075, c.z + h + .02), (0.08, c.z + h + .26), (0.05, c.z + h + .29)], 8)
    else:
        b.lathe('cap', c.x, c.y, [(0.07, c.z + h + .05), (0.085, c.z + h + .1), (0.085, c.z + h + .32), (0.06, c.z + h + .35)], 8)


def globes(b, x, y, z, h, mat='globe', r=0.17, spread=0.3, n=6):
    """a lamp post with a cluster of round lamps; z its foot, h its height to the top lamp."""
    b.tube('rail', [(x, y, z), (x, y, z + h - 0.1)], 0.04, 6)
    b.ball(mat, (x, y, z + h), r, 10, 7)
    for tier, (dz, sp, m) in enumerate(((-0.28, spread * .8, n // 2), (-0.55, spread * 1.15, n - n // 2 + 1))):
        for k in range(m):
            w = 2 * math.pi * (k + .5 * tier) / m
            c = V((x + sp * math.cos(w), y + sp * math.sin(w), z + h + dz))
            b.ball(mat, c, r, 10, 7)
            b.tube('rail', [(x, y, c.z - .08), c], 0.02, 4)


def posy(b, x, y, z, h, k=1.0):
    """the roof deck's gilt lamp: three arms with a lamp each and one on top."""
    b.tube('rail', [(x, y, z), (x, y, z + h)], 0.03, 6)
    for a in range(3):                                    # its splayed feet
        w = 2 * math.pi * a / 3
        b.tube('rail', [(x, y, z + .35), (x + .22 * math.cos(w), y + .22 * math.sin(w), z)], 0.018, 4)
    b.lathe('gold', x, y, [(0.03, z + h - .35), (0.12, z + h - .2), (0.03, z + h - .05)], 8)
    b.ball('amber', (x, y, z + h + .08), 0.11 * k, 8, 6)
    for a in range(4):
        w = 2 * math.pi * a / 4 + .4
        c = V((x + .27 * k * math.cos(w), y + .27 * k * math.sin(w), z + h - .12))
        b.tube('gold', [(x, y, z + h - .25), c], 0.02, 4)
        b.ball('amber', c, 0.11 * k, 8, 6)


def tyre(b, c, nr, r=0.45, w=0.2):
    """an old tyre hung on the hull; nr: out of the hull."""
    c, nr = V(c), V(nr).normalized()
    a = nr.cross(UP).normalized()
    pts = [c + nr * w * .6 + a * r * math.cos(2 * math.pi * k / 20) + UP * r * math.sin(2 * math.pi * k / 20) for k in range(20)]
    seg, vs, fs = 8, [], []
    for i, p in enumerate(pts):
        o = (p - c - nr * w * .6).normalized()
        for k in range(seg):
            t = 2 * math.pi * k / seg
            vs.append(p + o * .14 * math.cos(t) + nr * w * .6 * math.sin(t))
    for i in range(20):
        for k in range(seg):
            fs.append((i * seg + k, i * seg + (k + 1) % seg, (i + 1) % 20 * seg + (k + 1) % seg, (i + 1) % 20 * seg + k))
    b.mesh('rubber', vs, fs); b.soft.add('rubber')
