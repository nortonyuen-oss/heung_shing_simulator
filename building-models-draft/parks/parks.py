"""The town's parks and sports grounds, each on the lot it has in the game, everything in them at the size it is in life.

python parks.py [--look grey] [--out DIR] [--only view,view] [--samples 40]      all ten on one table, as they stand in PARKS
In metres, Z up. A park's far corner (the top of its picture) is x 0, y LEN: what is tall stands along x 0 and y LEN. Sizes: README.md."""
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', 'shuntak'), os.path.join(HERE, '..', 'harbourcity')]
import ferry as F
import city as C
import boat_kit as B
import vehicle_kit as K
from mathutils import Vector as V
from ship_kit import Batch

T = 20.0
FLAGS, SIGNS, FLOODS = [], [], []                           # where the town's flag flies, the boards to letter, the floodlights: park_paint.py
MEN = []                                                    # a man of 1.7 m here and there, for the drawing only
DAY = {'pavers': ((.40, .15, .10), .9), 'pavers2': ((.34, .13, .09), .9), 'stone': ((.52, .47, .38), .9), 'stone2': ((.44, .40, .33), .9), 'lawn': ((.09, .19, .04), .95), 'hedge': ((.05, .13, .025), .9), 'rubber': ((.42, .12, .08), .9), 'rubber2': ((.05, .16, .34), .9), 'sand': ((.62, .48, .28), .95), 'asphalt': ((.30, .30, .28), .9),
       'court': ((.05, .22, .15), .8), 'courtred': ((.42, .10, .05), .8), 'line': ((.80, .82, .80), .8), 'track': ((.44, .12, .07), .9), 'water': ((.02, .30, .48), .06), 'tile': ((.62, .68, .68), .4), 'lane': ((.02, .05, .25), .6),
       'wood': ((.26, .13, .05), .6), 'iron': ((.04, .05, .05), .5), 'green': ((.03, .14, .08), .5), 'red': ((.52, .035, .02), .4), 'yellow': ((.72, .42, .02), .4), 'blue': ((.03, .12, .42), .4), 'orange': ((.70, .20, .02), .4), 'steel': ((.45, .47, .48), .3), 'white': ((.74, .75, .74), .5), 'wall': ((.60, .55, .43), .8), 'deck': ((.44, .43, .40), .9),
       'roof': ((.04, .11, .22), .5), 'roof2': ((.03, .17, .13), .5), 'board': ((.66, .64, .56), .6), 'boardpost': ((.05, .10, .08), .5), 'dark': ((.035, .04, .045), .5), 'glass': ((.05, .12, .14), .1), 'bronze': ((.09, .065, .035), .35), 'granite': ((.40, .38, .34), .7), 'rope': ((.10, .10, .12), .7), 'flower': ((.46, .045, .03), .8), 'flower2': ((.62, .22, .30), .8), 'net': ((.75, .75, .75), .7), 'man': ((.6, .05, .04), .6), 'mesh': ((.13, .25, .19), .5)}


class At:
    """a batch moved to where a park stands on the table."""
    def __init__(self, b, x, y): self.b, self.o = b, V((x, y, 0))
    def poly(self, m, p): self.b.poly(m, [V(q) + self.o for q in p])
    def box(self, m, a, c): self.b.box(m, V(a) + self.o, V(c) + self.o)
    def tube(self, m, p, *a, **k): self.b.tube(m, [V(q) + self.o for q in p], *a, **k)
    def ball(self, m, p, *a, **k): self.b.ball(m, V(p) + self.o, *a, **k)


circle = lambda x, y, r, n, z, a0=0.0: [(x + r * math.cos(a0 + 2 * math.pi * k / n), y + r * math.sin(a0 + 2 * math.pi * k / n), z) for k in range(n)]
turn = lambda x, y, a: (lambda u, v, z: (x + u * math.cos(a) - v * math.sin(a), y + u * math.sin(a) + v * math.cos(a), z))         # a thing's own axes, turned by a


def prism(b, m, at, u0, v0, z0, u1, v1, z1):
    """a box in a thing's own axes."""
    p = [at(u, v, z) for z in (z0, z1) for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))]
    for q in ((3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)): b.poly(m, [p[i] for i in q])


def disc(b, m, x, y, r, z0, z1, n=20, side=None):
    lo, hi = circle(x, y, r, n, z0), circle(x, y, r, n, z1); b.poly(m, hi)
    for k in range(n): b.poly(side or m, [lo[k], lo[(k + 1) % n], hi[(k + 1) % n], hi[k]])


def rounded(x0, y0, x1, y1, r, z, n=8):
    out = []
    for cx, cy, a in ((x1 - r, y0 + r, -90), (x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90), (x0 + r, y0 + r, 180)): out += [(cx + r * math.cos(math.radians(a + 90 * k / n)), cy + r * math.sin(math.radians(a + 90 * k / n)), z) for k in range(n + 1)]
    return out


def band(b, m, inner, outer):
    for k in range(len(inner)): j = (k + 1) % len(inner); b.poly(m, [inner[k], outer[k], outer[j], inner[j]])


# ── what stands in a park; all sizes those of the real thing ──
def bench(b, x, y, a, z=0, back=True, m='wood'):
    """1.8 m long, the seat at .43, the back at .85."""
    at = turn(x, y, a)
    for k in range(3): prism(b, m, at, -.9, -.24 + .17 * k, z + .40, .9, -.10 + .17 * k, z + .45)
    if back:
        for k in range(2): prism(b, m, at, -.9, .27, z + .56 + .17 * k, .9, .31, z + .69 + .17 * k)
    for u in (-.75, .75): prism(b, 'iron', at, u - .04, -.24, z, u + .04, .28, z + .40); prism(b, 'iron', at, u - .03, .27, z + .4, u + .03, .33, z + .86) if back else None


def litter(b, x, y, z=0): b.tube('green', [(x, y, z), (x, y, z + .85)], .24, 10); b.tube('iron', [(x, y, z + .85), (x, y, z + .95)], [.27, .16], 10)


def lamp(b, x, y, z=0, h=4.2):
    """a park lamp: a ball of glass on a post."""
    C.LAMPS.append((x, y, z + h + .22)); b.tube('boardpost', [(x, y, z), (x, y, z + .5), (x, y, z + h)], [.11, .07, .05], 8); b.ball('lamp', (x, y, z + h + .22), .24, 10, 8)


def sign(b, x, y, a, w=1.8, h=1.0, top=2.2, z=0, text=''):
    at = turn(x, y, a); SIGNS.append((at, w, h, z + top - h / 2, text, 'dark')); prism(b, 'board', at, -w / 2, -.04, z + top - h, w / 2, .04, z + top)
    for s in (-1, 1): prism(b, 'boardpost', at, s * w / 2 - .05, -.06, z, s * w / 2 + .05, .06, z + top + .08)


def kerb(b, x0, y0, x1, y1, h=.45, w=.25, m='curb', fill='soil'): b.box(m, (x0, y0, 0), (x1, y1, h)); b.box(fill, (x0 + w, y0 + w, h - .05), (x1 - w, y1 - w, h + .04))


def shrubs(b, x0, y0, x1, y1, z, rnd, n, r=(.35, .6), flowers=.0):
    for _ in range(n): q = rnd.uniform(*r); u, v = rnd.uniform(x0 + .3, x1 - .3), rnd.uniform(y0 + .3, y1 - .3); b.ball(rnd.choice(('leaf', 'leaf2', 'leaf3')), (u, v, z + q * .55), q, 7, 5, .8); [b.ball(m, (u + q * .8 * math.cos(k * 1.05 + u), v + q * .8 * math.sin(k * 1.05 + u) * (k > 0), z + q * (.75 + .5 * (k % 2))), q * .30, 5, 4) for m in [rnd.choice(('flower', 'flower2'))] for k in range(6)] if rnd.random() < flowers * 2 else None


def hedge(b, x0, y0, x1, y1, z0=0, h=.8):
    b.box('hedge', (x0, y0, z0), (x1, y1, z0 + h))


def flame(b, x, y, z, h, rnd):
    """a flame tree: wide, flat and red on top."""
    b.tube('trunk', [(x, y, z), (x + .1, y, z + h * .55)], [.24, .15], 7); [b.tube('trunk', [(x + .1, y, z + h * .52), (x + .1 + math.cos(a) * h * .26, y + math.sin(a) * h * .26, z + h * .74)], [.13, .06], 5) for a in (.4, 1.9, 3.3, 4.9)]
    for k in range(64): a, q = rnd.uniform(0, 6.28), rnd.random() ** .55; up = rnd.random(); b.ball('flower' if up > .38 else rnd.choice(('leaf', 'leaf2')), (x + math.cos(a) * h * .44 * q, y + math.sin(a) * h * .44 * q, z + h * (.68 + .17 * (1 - q * q) + .07 * up)), h * rnd.uniform(.055, .09), 6, 4, .7)


def palm(b, x, y, z, rnd, h=None):
    h = h or rnd.uniform(5.5, 7.5); t = V((x, y, z + h)); b.tube('trunk', [(x, y, z), t], [.20, .13], 6); a0 = rnd.random()
    for k in range(9):
        a = 2 * math.pi * (k + a0) / 9; d = V((math.cos(a), math.sin(a), 0)); n = V((-d.y, d.x, 0)) * .36; p = [t, t + d * 1.0 + V((0, 0, .6)), t + d * 1.9 + V((0, 0, .15)), t + d * 2.5 + V((0, 0, -.9))]
        for i, (w0, w1) in enumerate(((.3, 1), (1, .8), (.8, .1))): b.poly('leaf2' if k % 2 else 'leaf', [p[i] - n * w0, p[i] + n * w0, p[i + 1] + n * w1, p[i + 1] - n * w1])


def rails(b, at, pts, h=.9, m='steel'):
    for z in (h, h * .5): b.tube(m, [at(u, v, w + z) for u, v, w in pts], .025, 5)
    for u, v, w in pts: b.tube(m, [at(u, v, w), at(u, v, w + h)], .03, 5)


def chute(b, at, pts, w=.5, m='steel'):
    """a slide's bed with its raised sides."""
    for (u0, v0, z0), (u1, v1, z1) in zip(pts, pts[1:]):
        b.poly(m, [at(u0, v0 - w / 2, z0), at(u1, v1 - w / 2, z1), at(u1, v1 + w / 2, z1), at(u0, v0 + w / 2, z0)])
        for s in (-1, 1): q = [at(u0, v0 + s * w / 2, z0), at(u1, v1 + s * w / 2, z1), at(u1, v1 + s * w / 2, z1 + .20), at(u0, v0 + s * w / 2, z0 + .20)]; b.poly(m, q); b.poly(m, [at(u, v + s * .025, z) for u, v, z in ((u0, v0 + s * w / 2, z0 - .03), (u1, v1 + s * w / 2, z1 - .03), (u1, v1 + s * w / 2, z1 + .20), (u0, v0 + s * w / 2, z0 + .20))][::-1])
    for s in (-1, 1): b.tube('red', [at(u, v + s * w / 2, z + .22) for u, v, z in pts], .035, 5)


def slide(b, x, y, a, h=1.5):
    """ladder, a platform at 1.5 m and a steel chute: 4.3 m from end to end."""
    at = turn(x, y, a); prism(b, 'blue', at, -.45, -.4, h - .06, .45, .4, h)
    for u in (-.42, .42):
        for v in (-.38, .38): b.tube('blue', [at(u, v, 0), at(u, v, h + .9)], .04, 6)
    for v in (-.38, .38): b.tube('yellow', [at(-.42, v, h + .9), at(.42, v, h + .9)], .035, 5); b.tube('yellow', [at(-1.35, v, 0), at(-.45, v, h)], .04, 5); b.tube('red', [at(-1.25, v, .9), at(-.45, v, h + .9)], .03, 5)
    for k in range(1, 7): t = k / 7; b.box('yellow', *(V(at(-1.35 + .9 * t, 0, h * t)) + V((s * .30, s * .30, s * .02)) for s in (-1, 1))) if abs(math.sin(2 * a)) > .1 else prism(b, 'yellow', at, -1.35 + .9 * t - .09, -.38, h * t - .02, -1.35 + .9 * t + .09, .38, h * t + .02)
    chute(b, at, [(.45, 0, h), (.9, 0, h - .25), (2.2, 0, .42), (2.6, 0, .28), (2.95, 0, .26)])


def roundabout(b, x, y, r=1.2):
    """2.4 m across, its rail at .9."""
    disc(b, 'steel', x, y, r, .10, .18, 20); b.tube('iron', [(x, y, 0), (x, y, .95)], .08, 8); b.tube('red', circle(x, y, r * .55, 16, .92) + circle(x, y, r * .55, 16, .92)[:1], .03, 5)
    for k in range(8): a = 2 * math.pi * k / 8; c, s = math.cos(a), math.sin(a); b.tube('yellow' if k % 2 else 'blue', [(x + c * r * .9, y + s * r * .9, .18), (x + c * r * .9, y + s * r * .9, .75), (x + c * r * .5, y + s * r * .5, .92), (x, y, .95)], .025, 5)


def swings(b, x, y, a, n=2, h=2.3):
    at = turn(x, y, a); w = 1.6 * n + .4; b.tube('green', [at(-w / 2, 0, h), at(w / 2, 0, h)], .05, 6)
    for s in (-1, 1):
        for v in (-.9, .9): b.tube('green', [at(s * w / 2, v, 0), at(s * w / 2, 0, h)], .045, 6)
    for k in range(n):
        u = (k - (n - 1) / 2) * 1.6
        for e in (-.24, .24): b.tube('steel', [at(u + e, 0, h), at(u + e, 0, .48)], .015, 4)
        prism(b, 'red' if k % 2 else 'blue', at, u - .26, -.11, .44, u + .26, .11, .49)


def chess(b, x, y):
    """a stone table .8 m square and its four stools."""
    b.tube('granite', [(x, y, 0), (x, y, .66)], .16, 8); b.box('granite', (x - .4, y - .4, .66), (x + .4, y + .4, .74)); b.box('dark', (x - .26, y - .26, .74), (x + .26, y + .26, .745))
    for u, v in ((.85, 0), (-.85, 0), (0, .85), (0, -.85)): b.tube('granite', [(x + u, y + v, 0), (x + u, y + v, .44)], .17, 8)


def vending(b, x, y, a, m='red'): at = turn(x, y, a); prism(b, m, at, -.5, -.38, 0, .5, .38, 1.85); prism(b, 'glass', at, -.42, -.40, .75, .2, -.38, 1.7)


def pavilion(b, x, y, r=2.6, m='roof', z=0):
    """a six-sided Chinese pavilion 5.2 m across, 2.7 under the eaves, its tip at 5."""
    a0 = math.pi / 6; disc(b, 'stone', x, y, r + .35, z, z + .30, 6); P = circle(x, y, r - .35, 6, z + .30, a0)
    lo = circle(x, y, r + .55, 6, z + 3.05, a0); mid = circle(x, y, r * .62, 6, z + 3.55, a0); hi = circle(x, y, .22, 6, z + 4.65, a0)
    for k in range(6):
        j = (k + 1) % 6; p, q = V(P[k]), V(P[j]); b.tube('red', [p, p + V((0, 0, 2.7))], .13, 8); b.tube('red', [p + V((0, 0, 2.55)), q + V((0, 0, 2.55))], .09, 5)
        e = (V(lo[k]) + V(lo[j])) / 2 - V((0, 0, .06)); c = (V(mid[k]) + V(mid[j])) / 2
        for u, w in (((V(lo[k]), e, c), (V(lo[k]), c, V(mid[k]))), ((e, V(lo[j]), V(mid[j])), (e, V(mid[j]), c))): b.poly(m, u); b.poly(m, w); b.poly('red', [q - V((0, 0, .07)) for q in u[::-1]])
        b.poly(m, [mid[k], mid[j], hi[j], hi[k]]); b.tube(m, [lo[k], mid[k], hi[k]], [.10, .09, .08], 5)
        if k not in (4,): d = q - p; f = V((0, 0, .42)); i = (V((x, y, 0)) - (p + q) / 2); i.z = 0; i = i.normalized() * .4; b.poly('wood', [p + f, q + f, q + f + i, p + f + i]); b.poly('wood', [p + f + i, q + f + i, q + i, p + i])
    b.tube(m, [(x, y, z + 4.6), (x, y, z + 4.85), (x, y, z + 5.15)], [.2, .14, .02], 8)


def fence(b, pts, h=1.1, m='green', gap=.5, closed=False):
    """an iron park fence: two rails and its bars."""
    pts = pts + pts[:1] if closed else pts
    for p, q in zip(pts, pts[1:]):
        p, q = V((*p, 0)), V((*q, 0)); n = max(1, round((q - p).length / gap))
        for z in (h, .15): b.tube(m, [p + V((0, 0, z)), q + V((0, 0, z))], .03, 4)
        for k in range(n + 1): c = p.lerp(q, k / n); b.tube(m, [c, c + V((0, 0, h + (.06 if k % 4 == 0 else 0)))], .045 if k % 4 == 0 else .018, 4)


def cage(b, pts, h=4.0, gap=3.0):
    """the wire fence round a court: posts, three rails, the mesh drawn as thin wires."""
    for p, q in zip(pts, pts[1:]):
        p, q = V((*p, 0)), V((*q, 0)); L = (q - p).length; n = max(1, round(L / gap)); up = V((0, 0, h))
        for k in range(n + 1): c = p.lerp(q, k / n); b.tube('mesh', [c, c + up], .045, 5)
        for t in (.02, .5, 1): b.tube('mesh', [p + up * t, q + up * t], .03, 4)
        m = round(L / .9)
        for k in range(m): c, d = p.lerp(q, k / m), p.lerp(q, (k + 1) / m); b.tube('mesh', [c, d + up * .5], .009, 3); b.tube('mesh', [d, c + up * .5], .009, 3); b.tube('mesh', [c + up * .5, d + up], .009, 3); b.tube('mesh', [d + up * .5, c + up], .009, 3)


def hoop(b, x, y, a):
    """a basketball stand: the board 1.8 x 1.05, the ring at 3.05."""
    at = turn(x, y, a); b.tube('blue', [at(-1.0, 0, 0), at(-1.0, 0, 2.9), at(.1, 0, 3.3)], .09, 8); prism(b, 'white', at, .1, -.9, 2.9, .15, .9, 3.95); b.tube('red', [at(.15, 0, 3.05)] + [at(.52 + .225 * math.cos(w), .225 * math.sin(w), 3.05) for w in [math.pi + 2 * math.pi * k / 12 for k in range(13)]], .02, 4)
    for s in (-1, 1): b.tube('red', [at(.155, s * .3, 3.05), at(.155, s * .3, 3.5)], .02, 4)
    b.tube('red', [at(.155, -.3, 3.5), at(.155, .3, 3.5)], .02, 4)


def goal(b, x, y, a, w=3.0, h=2.0):
    """a five-a-side goal, 3 x 2 m."""
    at = turn(x, y, a); b.tube('white', [at(0, -w / 2, 0), at(0, -w / 2, h), at(0, w / 2, h), at(0, w / 2, 0)], .05, 6)
    for s in (-1, 1): b.tube('white', [at(0, s * w / 2, h), at(-.6, s * w / 2, h), at(-1.0, s * w / 2, 0), at(0, s * w / 2, 0)], .025, 4)
    b.tube('white', [at(-1.0, -w / 2, 0), at(-1.0, w / 2, 0)], .025, 4)
    for k in range(13): v = -w / 2 + w * k / 12; b.tube('net', [at(0, v, h), at(-.6, v, h), at(-1, v, 0)], .008, 3)
    for z in (.5, 1, 1.5): b.tube('net', [at(-1 + .4 * z / h, -w / 2, z), at(-1 + .4 * z / h, w / 2, z)], .008, 3)


def line(b, pts, z, w=.05, m='line', closed=False):
    pts = pts + pts[:1] if closed else pts
    for p, q in zip(pts, pts[1:]): p, q = V((p[0], p[1], z)), V((q[0], q[1], z)); d = (q - p).normalized(); n = V((-d.y, d.x, 0)) * w / 2; b.poly(m, [p - n, q - n, q + n, p + n])


def arc(x, y, r, a0, a1, n=20): return [(x + r * math.cos(a0 + (a1 - a0) * k / n), y + r * math.sin(a0 + (a1 - a0) * k / n)) for k in range(n + 1)]


def basketball(b, cx, cy, z=.03, L=28.0, W=15.0, m='line', w=.05):
    """the markings of a full court, along x."""
    line(b, [(cx - L / 2, cy - W / 2), (cx + L / 2, cy - W / 2), (cx + L / 2, cy + W / 2), (cx - L / 2, cy + W / 2)], z, w, m, True); line(b, [(cx, cy - W / 2), (cx, cy + W / 2)], z, w, m); line(b, arc(cx, cy, 1.8, 0, 2 * math.pi), z, w, m)
    for s in (-1, 1):
        e = cx + s * L / 2; f = lambda u, v: (e - s * u, cy + v); line(b, [f(0, -2.45), f(5.8, -2.45), f(5.8, 2.45), f(0, 2.45)], z, w, m); line(b, [f(5.8 + 1.8 * math.cos(t), 1.8 * math.sin(t)) for t in [math.pi * (k / 16 - .5) for k in range(17)]], z, w, m)
        t0 = math.asin(6.6 / 6.75); line(b, [f(0, -6.6)] + [f(1.575 + 6.75 * math.cos(t), 6.75 * math.sin(t)) for t in [-t0 + 2 * t0 * k / 24 for k in range(25)]] + [f(0, 6.6)], z, w, m)


def flood(b, x, y, a, h=10.0):
    """a court's floodlight: two lamps on a 10 m pole."""
    at = turn(x, y, a); FLOODS.append((at(.35, 0, h + .1), at(14, 0, 0))); b.tube('steel', [at(0, 0, 0), at(0, 0, h)], [.14, .08], 8); b.tube('steel', [at(0, -.7, h), at(0, .7, h)], .05, 5)
    for v in (-.5, .5): prism(b, 'steel', at, .0, v - .26, h + .02, .30, v + .26, h + .30); prism(b, 'lamp', at, .30, v - .22, h + .05, .33, v + .22, h + .27)


def flagpole(b, x, y, h, z=0): b.tube('white', [(x, y, z), (x, y, z + h)], [.07, .04], 7); b.ball('yellow', (x, y, z + h + .08), .11, 8, 6); FLAGS.append((x, y, z + h - .15))


def springer(b, x, y, a, m): at = turn(x, y, a); b.tube('steel', [at(0, 0, 0), at(0, 0, .35)], .10, 8); prism(b, m, at, -.42, -.12, .35, .42, .12, .62); prism(b, m, at, .22, -.08, .6, .42, .08, .95); b.tube('iron', [at(.18, -.25, .82), at(.18, .25, .82)], .02, 4)


def man(b, x, y): MEN.append((x, y))


def lot(b, w, l, m, edge='curb'): b.box(edge, (0, 0, -.6), (w, l, -.05)); b.box(m, (.3, .3, -.6), (w - .3, l - .3, 0))


def patch(b, m, x0, y0, x1, y1, z=.015): b.poly(m, [(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)])


# ── the parks ──
def sitting_out(b, rnd):
    """休憩處: a planted corner, a slide, chess tables, a gate."""
    lot(b, T, T, 'pavers'); kerb(b, .6, 13.2, 13.0, 19.4); kerb(b, .6, 5.5, 5.2, 13.18)
    for x, y, h in ((2.8, 17.0, 7.6), (7.6, 16.6, 6.6), (11.2, 17.2, 5.6), (2.8, 11.2, 6.2)): C.tree(b, x, y, .45, h, rnd)
    shrubs(b, .8, 13.4, 12.8, 19.2, .45, rnd, 46, flowers=.12); shrubs(b, .8, 5.7, 5.0, 13.2, .45, rnd, 24, flowers=.12)
    for x0, y0, x1, y1 in ((.3, .3, 7.4, 1.9), (12.6, .3, 19.7, 1.9), (18.1, 1.9, 19.7, 19.7)): patch(b, 'lawn', x0, y0, x1, y1)
    slide(b, 15.2, 15.6, -math.pi / 2); patch(b, 'rubber', 13.5, 11.2, 17.0, 18.6, .02); chess(b, 8.0, 6.2); chess(b, 11.6, 6.2); chess(b, 8.0, 9.4)
    for x in (7.5, 10.5): bench(b, x, 12.55, 0)
    bench(b, 5.9, 8.0, math.pi / 2); bench(b, 17.4, 8.4, -math.pi / 2); bench(b, 17.4, 5.6, -math.pi / 2); litter(b, 12.6, 12.6); litter(b, 17.3, 3.2); vending(b, 14.0, 19.2, 0); sign(b, 6.0, 4.0, 0)
    for x in (7.9, 12.1): b.box('wall', (x - .25, .35, 0), (x + .25, .85, 2.5))
    b.poly('wall', [(7.5, .3, 2.5), (12.5, .3, 2.5), (10, .3, 3.5)]); b.poly('wall', [(12.5, .9, 2.5), (7.5, .9, 2.5), (10, .9, 3.5)]); b.poly('red', [(7.4, .2, 2.5), (10, .2, 3.6), (10, 1.0, 3.6), (7.4, 1.0, 2.5)]); b.poly('red', [(10, .2, 3.6), (12.6, .2, 2.5), (12.6, 1.0, 2.5), (10, 1.0, 3.6)]); b.box('board', (8.5, .24, 2.45), (11.5, .32, 2.95)); SIGNS.append((turn(10, .28, 0), 3.0, .5, 2.70, '香城休憩處', 'dark'))
    lamp(b, 6.2, 12.3); lamp(b, 17.3, 10.6); man(b, 10.0, 4.0); man(b, 13.0, 9.0)


def pavilion_park(b, rnd):
    """邨小公園: the Chinese pavilion, a roundabout, a flame tree and a palm."""
    lot(b, T, T, 'pavers'); pavilion(b, 6.0, 14.6); kerb(b, 11.5, 15.2, 19.5, 19.5); flame(b, 16.4, 17.4, .45, 6.2, rnd); palm(b, 12.9, 17.6, .45, rnd, 7.2); shrubs(b, 11.7, 15.4, 19.3, 19.3, .45, rnd, 34, flowers=.15)
    kerb(b, .5, 4.0, 2.4, 10.4); shrubs(b, .7, 4.2, 2.2, 10.2, .45, rnd, 15, flowers=.1); C.tree(b, 1.5, 6.9, .45, 5.6, rnd)
    for x0, y0, x1, y1 in ((.3, .3, 7.6, .75), (12.4, .3, 19.7, .75), (19.25, .76, 19.7, 19.7)): b.box('curb', (x0, y0, 0), (x1, y1, .8))
    disc(b, 'rubber', 13.6, 8.4, 2.9, .0, .03, 28); roundabout(b, 13.6, 8.4)
    for x, y, a in ((3.1, 5.4, math.pi / 2), (3.1, 8.8, math.pi / 2), (12.9, 14.6, 0), (17.3, 14.6, 0), (18.4, 9.6, -math.pi / 2), (18.4, 6.2, -math.pi / 2)): bench(b, x, y, a)
    litter(b, 15.1, 14.7); litter(b, 3.1, 7.1); litter(b, 18.4, 4.0); vending(b, 10.7, 19.0, 0, 'white')
    for x in (7.9, 12.1): b.tube('iron', [(x, .55, 0), (x, .55, 3.0)], .07, 7)
    b.tube('iron', [(7.9, .55, 2.5), (12.1, .55, 2.5)], .05, 5); b.tube('iron', [(7.9 + 4.2 * k / 12, .55, 3.0 + .55 * math.sin(math.pi * k / 12)) for k in range(13)], .05, 5); b.box('dark', (8.6, .5, 2.5), (11.4, .6, 3.15)); SIGNS.append((turn(10, .55, 0), 2.8, .65, 2.82, '香城涼亭公園', 'gold')); sign(b, 14.6, 1.4, 0, 1.2, .8, 1.7)
    lamp(b, 10.2, 11.4); lamp(b, 18.4, 12.2); lamp(b, 4.0, 3.0); man(b, 9.6, 5.6); man(b, 9.2, 13.2)


def garden(b, rnd):
    """花園: lawn, one great tree, a stone path, benches and beds."""
    lot(b, T, T, 'lawn')
    for k in range(20):
        for j in range(4): y = .35 + .97 * k; x = 8.1 + .9 * j; b.box('stone' if (k + j) % 3 else 'stone2', (x + .03, y + .03, -.05), (x + .87, y + .94, .05))
    disc(b, 'stone', 9.9, 10.0, 3.4, -.05, .06, 28); disc(b, 'curb', 9.9, 10.0, 1.25, 0, .5, 20); disc(b, 'soil', 9.9, 10.0, 1.05, .4, .54, 20); shrubs(b, 8.95, 9.05, 10.85, 10.95, .5, rnd, 9, (.25, .42), .6)
    C.tree(b, 4.0, 15.8, 0, 9.4, rnd); C.tree(b, 15.8, 16.6, 0, 7.2, rnd); C.tree(b, 3.6, 8.0, 0, 5.6, rnd)
    for x0, y0, x1, y1 in ((1.2, 1.2, 6.4, 2.8), (13.6, 1.2, 18.8, 2.8), (17.2, 5.0, 18.8, 11.0)): kerb(b, x0, y0, x1, y1, .30, .18, 'stone'); shrubs(b, x0, y0, x1, y1, .30, rnd, round((x1 - x0) * (y1 - y0) * 2.0), (.22, .38), .55)
    for x, y in ((7.0, 17.0), (12.2, 18.0), (18.2, 13.6), (1.4, 12.2), (6.4, 5.2), (14.8, 5.4), (18.0, 18.2)): b.ball('leaf3', (x, y, .42), .75, 9, 6, .8)
    bench(b, 6.9, 11.3, math.pi / 2 + .3); bench(b, 6.9, 8.7, math.pi / 2 - .3); bench(b, 13.0, 11.3, -math.pi / 2 - .3); bench(b, 13.0, 8.7, -math.pi / 2 + .3); litter(b, 12.5, 6.7); litter(b, 7.3, 13.4); lamp(b, 7.3, 4.6); lamp(b, 12.6, 15.4); man(b, 10.0, 5.0)


def playground(b, rnd):
    """兒童遊樂場: a slide, a roundabout, springers, the estate's board."""
    lot(b, T, T, 'pavers')
    for x0, y0, x1, y1 in ((.3, .3, 7.8, .7), (12.2, .3, 19.7, .7), (19.3, .71, 19.7, 19.29), (.3, .71, .7, 19.29), (.3, 19.3, 19.7, 19.7)): b.box('curb', (x0, y0, 0), (x1, y1, .44))
    kerb(b, .7, 16.6, 13.4, 19.3); hedge(b, 1.0, 18.2, 13.1, 19.0, .45, 1.0); palm(b, 3.0, 17.5, .45, rnd, 6.0); palm(b, 11.6, 17.5, .45, rnd, 7.0); shrubs(b, 1.0, 16.8, 13.1, 18.1, .45, rnd, 22, (.3, .45), .3); kerb(b, .7, 2.2, 2.0, 9.0); hedge(b, .95, 2.5, 1.75, 8.7, .45, .7); C.tree(b, 1.35, 5.6, .45, 5.4, rnd)
    b.poly('rubber2', rounded(3.0, 9.4, 17.6, 15.9, 1.6, .02)); slide(b, 6.0, 13.0, 0); roundabout(b, 13.9, 12.7); b.poly('rubber', rounded(4.2, 2.6, 11.4, 7.6, 1.4, .02)); springer(b, 5.8, 5.0, .4, 'yellow'); springer(b, 7.9, 5.8, -.5, 'red'); springer(b, 9.8, 4.5, .9, 'blue')
    sign(b, 16.4, 18.4, 0, 2.4, 1.5, 2.9, text='香城兒童\n遊樂場'); bench(b, 18.4, 4.6, -math.pi / 2); bench(b, 18.4, 8.0, -math.pi / 2); bench(b, 14.2, 1.5, math.pi); bench(b, 2.9, 11.0, math.pi / 2); litter(b, 18.5, 6.3); litter(b, 14.0, 18.6); lamp(b, 18.4, 10.6); lamp(b, 2.9, 8.3); hedge(b, 12.6, 2.4, 17.0, 3.1, 0, .7); man(b, 12.6, 7.6); man(b, 10.8, 13.6)


def tower(b, x, y, a):
    """a timber play tower: a deck at 1.8 m under a little roof, a slide, a climbing wall."""
    at = turn(x, y, a); h = 1.8; prism(b, 'wood', at, -.9, -.9, h - .1, .9, .9, h)
    for u in (-.85, .85):
        for v in (-.85, .85): b.tube('wood', [at(u, v, 0), at(u, v, h + 2.0)], .07, 6)
    top = at(0, 0, h + 3.0); e = [at(u, v, h + 1.95) for u, v in ((-1.15, -1.15), (1.15, -1.15), (1.15, 1.15), (-1.15, 1.15))]
    for k in range(4): b.poly('roof2', [e[k], e[(k + 1) % 4], top]); b.poly('roof2', [e[(k + 1) % 4], e[k], top])
    for s in (-1, 1): rails(b, at, [(-.85, s * .85, h), (.85, s * .85, h)], .9, 'wood')
    chute(b, at, [(.9, 0, h), (1.4, 0, h - .3), (3.1, 0, .45), (3.6, 0, .28), (4.0, 0, .26)], .5, 'blue')
    prism(b, 'wood', at, -1.7, -.8, 0, -1.6, .8, .12); [prism(b, 'wood', at, -1.65 + .75 * t, -.8, h * t, -1.55 + .75 * t, .8, h * t + .1) for t in (.15, .32, .49, .66, .83, 1)]; [b.tube('wood', [at(-1.65, v, 0), at(-.85, v, h)], .05, 5) for v in (-.8, .8)]


def community(b, rnd):
    """社區遊樂場, 40 m square: a timber tower, swings, a roundabout, a tree with a seat round it, a fence of iron."""
    lot(b, 2 * T, 2 * T, 'pavers'); fence(b, [(16.5, .8), (.8, .8), (.8, 39.2), (39.2, 39.2), (39.2, .8), (23.5, .8)])
    for x, y in ((16.5, .8), (23.5, .8)): b.box('granite', (x - .35, y - .35, 0), (x + .35, y + .35, 2.0)); b.ball('granite', (x, y, 2.2), .28, 10, 7)
    for x0, y0, x1, y1, n in ((1.4, 34.6, 26.0, 38.6, 3), (1.4, 8.0, 4.4, 33.4, 3), (33.0, 35.6, 38.6, 38.6, 1), (1.4, 1.4, 13.0, 3.2, 0), (27.0, 1.4, 38.6, 3.2, 0), (36.8, 8.0, 38.6, 30.0, 0)):
        kerb(b, x0, y0, x1, y1, .4); shrubs(b, x0, y0, x1, y1, .4, rnd, round((x1 - x0) * (y1 - y0) * .55), (.35, .65), .12)
        for k in range(n): t = (k + .5) / n; C.tree(b, *(((x0 + (x1 - x0) * t, (y0 + y1) / 2)) if x1 - x0 > y1 - y0 else ((x0 + x1) / 2, y0 + (y1 - y0) * t)), .4, rnd.uniform(6.2, 9.0), rnd)
    b.poly('rubber', rounded(6.2, 22.4, 21.6, 32.6, 2.4, .02)); tower(b, 10.4, 29.0, 0); swings(b, 18.2, 26.4, math.pi / 2, 2); slide(b, 10.2, 24.8, 0); b.poly('rubber2', rounded(23.0, 9.6, 33.4, 19.6, 3.0, .02)); roundabout(b, 28.2, 14.6, 1.3)
    for x, y, a, m in ((24.9, 17.8, .5, 'yellow'), (31.6, 17.6, 2.2, 'red'), (31.8, 11.4, 3.6, 'blue')): springer(b, x, y, a, m)
    b.box('wood', (25.0, 25.0, 0), (31.0, 31.0, .45)); b.box('soil', (25.6, 25.6, .4), (30.4, 30.4, .5)); C.tree(b, 28.0, 28.0, .45, 10.5, rnd); shrubs(b, 25.8, 25.8, 30.2, 30.2, .45, rnd, 14, (.3, .5), .3)
    for x, y, a in ((5.5, 12.0, math.pi / 2), (5.5, 17.5, math.pi / 2), (35.9, 12.0, -math.pi / 2), (35.9, 17.0, -math.pi / 2), (35.9, 26.0, -math.pi / 2), (9.0, 33.9, 0), (16.0, 33.9, 0), (10.0, 4.2, math.pi), (30.5, 4.2, math.pi)): bench(b, x, y, a)
    for x, y in ((5.5, 14.8), (35.9, 14.5), (12.5, 33.9), (24.6, 2.4)): litter(b, x, y)
    for x, y in ((22.5, 34.0), (35.6, 21.5), (5.6, 21.0), (14.6, 6.6), (26.0, 6.6), (22.0, 20.4)): lamp(b, x, y)
    chess(b, 11.0, 10.0); chess(b, 14.4, 10.0); chess(b, 11.0, 13.4); chess(b, 14.4, 13.4); sign(b, 24.9, 2.9, 0, 2.2, 1.3, 2.4, text='社區\n遊樂場'); sign(b, 29.6, 36.6, 0, 2.2, 1.3, 2.4); man(b, 20.0, 6.0); man(b, 19.0, 18.0); man(b, 23.0, 31.0)


def memorial(b, rnd):
    """紀念廣場, 40 m square: a statue in a railed bed, a stone balustrade, four flags, steps at the front corner."""
    W = 2 * T; lot(b, W, W, 'stone'); c = W / 2
    for k in range(1, 8): line(b, [(5 * k, .4), (5 * k, W - .4)], .012, .06, 'stone2'); line(b, [(.4, 5 * k), (W - .4, 5 * k)], .012, .06, 'stone2')
    b.poly('stone2', circle(c, c, 8.4, 48, .014)); b.poly('stone', circle(c, c, 7.9, 48, .018))
    posts = set()
    def balustrade(p, q):
        p, q = V((*p, 0)), V((*q, 0)); d = q - p; n = round(d.length / 5); u = d.normalized(); e = V((-u.y, u.x, 0))
        for z0, z1, w in ((0, .2, .22), (.85, 1.02, .2)): s = [p - e * w, q - e * w, q + e * w, p + e * w]; lo, hi = [v + V((0, 0, z0)) for v in s], [v + V((0, 0, z1)) for v in s]; b.poly('granite', hi); [b.poly('granite', [lo[i], lo[(i + 1) % 4], hi[(i + 1) % 4], hi[i]]) for i in range(4)]
        for k in range(n + 1):
            v = p.lerp(q, k / n)
            if (round(v.x, 1), round(v.y, 1)) in posts: continue
            posts.add((round(v.x, 1), round(v.y, 1))); b.box('granite', v - V((.3, .3, 0)), v + V((.3, .3, 1.25))); b.ball('granite', v + V((0, 0, 1.45)), .24, 9, 7)
        m = round(d.length / .42)
        for k in range(m): v = p.lerp(q, (k + .5) / m); b.tube('granite', [v + V((0, 0, .2)), v + V((0, 0, .5)), v + V((0, 0, .85))], [.06, .11, .06], 6)
    balustrade((1, 8), (1, 39)); balustrade((1, 39), (39, 39)); balustrade((39, 39), (39, 8)); balustrade((1, 1), (14, 1)); balustrade((26, 1), (39, 1)); balustrade((1, 1), (1, 8)); balustrade((39, 1), (39, 8))
    b.box('curb', (c - 4.2, c - 4.2, 0), (c + 4.2, c + 4.2, .3)); b.box('soil', (c - 3.9, c - 3.9, .2), (c + 3.9, c + 3.9, .34)); fence(b, [(c - 4.05, c - 4.05), (c + 4.05, c - 4.05), (c + 4.05, c + 4.05), (c - 4.05, c + 4.05)], 1.0, 'iron', .45, True)
    for s in (-1, 1): hedge(b, c - 3.6, c + s * 3.2 - .4, c + 3.6, c + s * 3.2 + .4, .3, .5); hedge(b, c + s * 3.2 - .4, c - 2.79, c + s * 3.2 + .4, c + 2.79, .3, .5)
    for r, z0, z1 in ((2.0, .3, .6), (1.7, .6, .9), (1.05, .9, 1.15), (.85, 1.15, 3.3), (1.05, 3.3, 3.55)): b.box('granite', (c - r, c - r, z0), (c + r, c + r, z1))
    z = 3.55; b.box('dark', (c - .55, c - .87, 1.7), (c + .55, c - .85, 2.6))                 # a standing figure, 2.3 m
    for s in (-1, 1): b.tube('bronze', [(c + s * .14, c, z), (c + s * .13, c, z + .55), (c + s * .11, c, z + 1.1)], [.10, .11, .15], 8); b.ball('bronze', (c + s * .14, c - .10, z + .05), .13, 8, 5, .6)
    b.tube('bronze', [(c, c, z + .55), (c, c, z + 1.05), (c, c, z + 1.5), (c, c, z + 1.88)], [.40, .27, .31, .13], 10); b.ball('bronze', (c, c, z + 2.10), .17, 10, 8, 1.2); b.tube('bronze', [(c - .30, c, z + 1.78), (c - .42, c - .05, z + 1.35), (c - .28, c - .25, z + 1.15)], [.10, .09, .07], 7); b.tube('bronze', [(c + .30, c, z + 1.78), (c + .46, c - .03, z + 1.35), (c + .40, c - .15, z + .95)], [.10, .09, .07], 7)
    for x, y, h in ((4.0, 32.0, 9), (8.0, 36.0, 11), (32.0, 36.0, 11), (36.0, 32.0, 9)): b.box('granite', (x - .45, y - .45, 0), (x + .45, y + .45, .4)); flagpole(b, x, y, h, .4)
    for x, y in ((6, 20), (6, 27), (13, 35), (27, 35), (34, 27), (34, 20), (6, 11), (34, 11)): kerb(b, x - 1.3, y - 1.3, x + 1.3, y + 1.3, .5, .2, 'granite'); C.tree(b, x, y, .5, rnd.uniform(4.8, 6.0), rnd); shrubs(b, x - 1.2, y - 1.2, x + 1.2, y + 1.2, .5, rnd, 7, (.25, .4), .2)
    for x, y, a in ((6, 23.5, math.pi / 2), (34, 23.5, -math.pi / 2), (17, 36.5, 0), (23, 36.5, 0), (6, 15.5, math.pi / 2), (34, 15.5, -math.pi / 2)): bench(b, x, y, a)
    for x, y in ((11, 11), (29, 11), (11, 29), (29, 29), (20, 34.5), (15, 3), (25, 3)):
        b.tube('iron', [(x, y, 0), (x, y, .6), (x, y, 3.4)], [.16, .08, .06], 8); b.tube('iron', [(x - .5, y, 3.3), (x + .5, y, 3.3)], .035, 5); [(b.ball('lamp', (x + u, y, 3.5 + w), .17, 9, 7), C.LAMPS.append((x + u, y, 3.5 + w))) for u, w in ((-.5, 0), (.5, 0), (0, .25))]
    man(b, 20, 6); man(b, 13.6, 20); man(b, 27, 14)


def basket(b, rnd):
    """籃球場, 40 m square: a full court of 28 x 15 in its wire fence, a strip of plaza in front."""
    W = 2 * T; lot(b, W, W, 'stone'); cx, cy = 20, 25; patch(b, 'courtred', cx - 16.2, cy - 9.7, cx + 16.2, cy + 9.7); patch(b, 'court', cx - 14, cy - 7.5, cx + 14, cy + 7.5, .02); basketball(b, cx, cy)
    x0, y0, x1, y1 = cx - 16.4, cy - 9.9, cx + 16.4, cy + 9.9; cage(b, [(18.4, y0), (x0, y0), (x0, y1), (x1, y1), (x1, y0), (21.6, y0)]); hoop(b, cx - 12.95 - .0, cy, 0); hoop(b, cx + 12.95, cy, math.pi)
    for x, y, a in ((x0 - .5, y0 - .5, math.pi / 4), (x1 + .5, y0 - .5, 3 * math.pi / 4), (x1 + .5, y1 + .5, -3 * math.pi / 4), (x0 - .5, y1 + .5, -math.pi / 4)): flood(b, x, y, a)
    for x, y, h in ((1.9, 8.2, 6.5), (1.9, 20, 6.0), (1.9, 32, 7.0), (12, 37.7, 7.2), (26, 37.7, 6.4), (37.6, 4.0, 5.4), (37.7, 37.7, 6.8)): kerb(b, x - 1.1, y - 1.1, x + 1.1, y + 1.1, .5, .2); C.tree(b, x, y, .5, h, rnd); shrubs(b, x - 1, y - 1, x + 1, y + 1, .5, rnd, 5, (.25, .4))
    for x, y, a in ((8, 12.6, 0), (13, 12.6, 0), (27, 12.6, 0), (32, 12.6, 0), (10, 2.2, math.pi), (30, 2.2, math.pi)): bench(b, x, y, a)
    for x in (16.0, 24.4): litter(b, x, 12.8)
    chess(b, 9, 7); chess(b, 13, 7); chess(b, 28, 7); vending(b, 35.6, 13.0, 0); vending(b, 36.9, 13.0, 0, 'blue'); sign(b, 24.6, 14.6, 0, 1.6, 1.0, 2.1); lamp(b, 5, 4); lamp(b, 20, 4); lamp(b, 33.6, 5); man(b, 20, 9); man(b, 17, 24); man(b, 26, 28)


def tubes(b, x, y):
    """the big play set: three decks, two open slides, a tube slide, a bridge; 12 x 9 m, 5 m to its caps."""
    at = turn(x, y, 0); D = ((-3.6, 1.6, 1.5, 'red'), (0, 1.6, 2.1, 'yellow'), (3.4, 1.6, 1.5, 'blue'), (0, -2.0, 1.2, 'yellow'))
    for u, v, h, m in D:
        prism(b, m, at, u - .9, v - .9, h - .1, u + .9, v + .9, h); [b.tube('steel', [at(u + p, v + q, 0), at(u + p, v + q, h + 2.1)], .06, 7) for p in (-.85, .85) for q in (-.85, .85)]; [rails(b, at, [(u - .85, v + s * .85, h), (u + .85, v + s * .85, h)], .9, m) for s in (-1, 1)]
    for u, v, h, m in D[:3]:
        e = [at(u + p, v + q, h + 2.1) for p, q in ((-1.15, -1.15), (1.15, -1.15), (1.15, 1.15), (-1.15, 1.15))]; t = at(u, v, h + 2.95); n = {'red': 'blue', 'yellow': 'red', 'blue': 'yellow'}[m]
        for k in range(4): b.poly(n, [e[k], e[(k + 1) % 4], t]); b.poly(n, [e[(k + 1) % 4], e[k], t])
    for u0, h0, u1, h1 in ((-2.7, 1.5, -.9, 2.1), (.9, 2.1, 2.5, 1.5)):
        for k in range(6): s, t = k / 6, (k + .8) / 6; b.poly('wood', [at(u0 + (u1 - u0) * s, 1.1, h0 + (h1 - h0) * s), at(u0 + (u1 - u0) * t, 1.1, h0 + (h1 - h0) * t), at(u0 + (u1 - u0) * t, 2.1, h0 + (h1 - h0) * t), at(u0 + (u1 - u0) * s, 2.1, h0 + (h1 - h0) * s)])
        [b.tube('yellow', [at(u0, v, h0 + .9), at(u1, v, h1 + .9)], .03, 5) for v in (1.05, 2.15)]
    for v in (.6, .9, 1.2): prism(b, 'yellow', at, -.6, -1.3 + (v - .6) * 1.5, 1.2 * 1 + (v - .6) * 1.2, .6, -.9 + (v - .6) * 1.5, 1.26 + (v - .6) * 1.2)
    for a0, u, v, h, m in ((math.pi, -4.5, 1.6, 1.5, 'orange'), (0, 4.3, 1.6, 1.5, 'red'), (-math.pi / 2, 0, -2.9, 1.2, 'steel')): q = at(u, v, 0); chute(b, turn(q[0], q[1], a0), [(0, 0, h), (.5, 0, h - .25), (h * 1.25, 0, .42), (h * 1.25 + .4, 0, .28), (h * 1.25 + .8, 0, .26)], .55, m)
    b.tube('blue', [at(.2, 2.5, 2.5), at(.3, 3.4, 2.4), at(1.4, 4.3, 1.9), at(2.8, 4.3, 1.3), at(3.9, 3.9, .7), at(4.9, 3.9, .5)], .42, 12)
    at2 = turn(x - 3.6, y + 2.5, math.pi / 2); [b.tube('steel', [at2(.1, s * .35, 1.5), at2(1.0, s * .35, 0)], .04, 5) for s in (-1, 1)]; [b.tube('steel', [at2(.1 + .9 * t, -.35, 1.5 * (1 - t)), at2(.1 + .9 * t, .35, 1.5 * (1 - t))], .03, 5) for t in (.1, .3, .5, .7, .9)]


def net(b, x, y, r=3.2, h=4.6):
    """a climbing net: a mast and its spider of rope."""
    b.tube('steel', [(x, y, 0), (x, y, h)], .09, 8); n = 8; f = circle(x, y, r, n, .1)
    for k in range(n): p, q = V(f[k]), V(f[(k + 1) % n]); t = V((x, y, h)); b.tube('red' if k % 2 else 'rope', [p, t], .028, 4); [b.tube('rope', [p.lerp(t, s), q.lerp(t, s)], .018, 4) for s in (.1, .22, .34, .46, .58, .7, .82)]


def big_playground(b, rnd):
    """大型遊樂場, 60 m square: the play set, sand, a climbing net, roundabout and swings, a pavilion, lavatories, trees all round."""
    W = 3 * T; lot(b, W, W, 'pavers'); fence(b, [(26, .7), (.7, .7), (.7, 59.3), (59.3, 59.3), (59.3, .7), (34, .7)], 1.1, 'green', .6)
    beds = ((1.2, 52.4, 58.8, 58.8, 8), (1.2, 8, 6.6, 51, 6), (1.2, 1.2, 24.5, 5.4, 3), (35.5, 1.2, 58.8, 5.4, 1), (54.6, 9, 58.8, 24, 1), (54.6, 30, 58.8, 51, 3))
    for x0, y0, x1, y1, n in beds:
        kerb(b, x0, y0, x1, y1, .4); shrubs(b, x0, y0, x1, y1, .4, rnd, round((x1 - x0) * (y1 - y0) * .30), (.45, .85), .10)
        for k in range(n): t = (k + .5) / n; p = (x0 + (x1 - x0) * t, (y0 + y1) / 2 + rnd.uniform(-.8, .8)) if x1 - x0 > y1 - y0 else ((x0 + x1) / 2, y0 + (y1 - y0) * t); (flame if k % 4 == 2 else C.tree)(b, *p, .4, rnd.uniform(5.4, 7.0) if y1 < 10 else rnd.uniform(6.8, 9.6), rnd)
    b.poly('rubber2', rounded(10, 33, 31, 50, 4, .02)); tubes(b, 20, 40.5); b.box('wood', (35, 37, 0), (50, 49.5, .3)); patch(b, 'sand', 35.3, 37.3, 49.7, 49.2, .315)
    for x, y, a, m in ((38, 41, .4, 'yellow'), (41.5, 46, 2.0, 'red'), (46.5, 41.5, 4, 'blue'), (46, 46.4, 5, 'yellow')): springer(b, x, y, a, m)
    disc(b, 'rubber', 19, 22.5, 6.0, 0, .025, 32); net(b, 19, 22.5); disc(b, 'rubber', 33.0, 26.5, 3.4, 0, .025, 28); roundabout(b, 33, 26.5, 1.3); b.poly('rubber', rounded(27.5, 11.5, 37.5, 19.0, 1.5, .02)); swings(b, 32.5, 15.3, 0, 4); pavilion(b, 46.5, 20.5, 2.9)
    b.box('wall', (41, 28, 0), (50, 33, 3.0)); b.box('deck', (40.6, 27.6, 3.0), (50.4, 33.4, 3.25)); [b.box('green', (x, 27.95, 0), (x + .9, 28, 2.1)) for x in (42, 46.2, 48.4)]; [b.box('glass', (49.95, y, 2.1), (50.03, y + .9, 2.6)) for y in (28.8, 30.8)]
    for x, y, a in ((7.4, 14, math.pi / 2), (7.4, 21, math.pi / 2), (7.4, 28, math.pi / 2), (12, 31.5, 0), (26, 31.5, 0), (53.8, 12, -math.pi / 2), (53.8, 20, -math.pi / 2), (53.8, 36, -math.pi / 2), (53.8, 44, -math.pi / 2), (14, 51.4, 0), (24, 51.4, 0), (38, 51.4, 0), (47, 51.4, 0), (12, 6.4, math.pi), (19, 6.4, math.pi), (42, 6.4, math.pi), (50, 6.4, math.pi), (39.5, 22, math.pi / 2)): bench(b, x, y, a)
    for x, y in ((7.4, 17.5), (53.8, 16), (53.8, 40), (19, 51.4), (42.5, 51.4), (15.5, 6.6), (46, 6.6), (30, 30.8)): litter(b, x, y)
    for x, y in ((26, 7.5), (34, 7.5), (26, 28.5), (39, 34.5), (9, 32), (32, 50.6), (52.5, 33.5), (40, 12), (12, 12), (52.5, 51)): lamp(b, x, y)
    vending(b, 52.5, 28.6, 0); vending(b, 53.8, 28.6, 0, 'blue'); sign(b, 24.2, 7.2, 0, 2.4, 1.4, 2.6, text='香城\n遊樂場'); sign(b, 39.5, 27.0, 0, 1.6, 1.0, 2.1); [chess(b, x, y) for x, y in ((44, 11), (48, 11), (44, 14.5), (48, 14.5))]; [b.box('granite', (x - .4, .3, 0), (x + .4, 1.1, 2.3)) for x in (26, 34)]; man(b, 30, 5); man(b, 26, 25); man(b, 33, 44); man(b, 40, 17)


def athletics(b, rnd):
    """小型運動場, 60 m square: a track of four lanes round a hard pitch for five-a-side and basketball, steps to sit on."""
    W = 3 * T; lot(b, W, W, 'stone'); cx, cy = 30, 27; oval = lambda e, z: rounded(cx - 23.5 - e, cy - 14 - e, cx + 23.5 + e, cy + 14 + e, 12 + e, z, 12)
    b.poly('track', oval(4.88, .015)); b.poly('court', oval(0, .025)); [line(b, oval(1.22 * k, .03), .03, .07, 'line', True) for k in range(5)]
    line(b, [(cx - 19, cy - 10), (cx + 19, cy - 10), (cx + 19, cy + 10), (cx - 19, cy + 10)], .035, .08, 'line', True); line(b, [(cx, cy - 10), (cx, cy + 10)], .035, .08); line(b, arc(cx, cy, 3, 0, 2 * math.pi), .035, .08); [line(b, [(cx + s * (19 - 6 * math.cos(t)), cy + 6 * math.sin(t)) for t in [math.pi * (k / 16 - .5) for k in range(17)]], .035, .08) for s in (-1, 1)]
    for s in (-1, 1): goal(b, cx + s * 19, cy, 0 if s < 0 else math.pi)
    for u in (-9.3, 9.3):
        for s in (-1, 1): patch(b, 'courtred', cx + u - 2.45, cy + s * 10 - (0 if s < 0 else 5.8), cx + u + 2.45, cy + s * 10 + (5.8 if s < 0 else 0), .028); line(b, [(cx + u - 2.45, cy + s * 10), (cx + u - 2.45, cy + s * 4.2), (cx + u + 2.45, cy + s * 4.2), (cx + u + 2.45, cy + s * 10)], .036, .05, 'yellow'); hoop(b, cx + u, cy + s * 9.6, -s * math.pi / 2)
    n = 5
    for k in range(n): b.box('curb', (17, 49.0 + .8 * k, 0), (43, 49.0 + .8 * (k + 1) if k < n - 1 else 53.8, .42 * (k + 1)))
    rails(b, lambda u, v, z: (u, v, z), [(17 + 26 * k / 10, 53.7, 2.1) for k in range(11)], 1.0, 'blue'); flagpole(b, 14.0, 52.5, 9.5)
    fence(b, [(26, .7), (.7, .7), (.7, 59.3), (59.3, 59.3), (59.3, .7), (34, .7)], 2.4, 'blue', .6); [b.box('granite', (x - .5, .2, 0), (x + .5, 1.2, 2.9)) for x in (26, 34)]
    for k in range(2): fence(b, [(26.5, .7), (29.9, .7)] if k == 0 else [(30.1, .7), (33.5, .7)], 2.2, 'blue', .3)
    for x0, y0, x1, y1, m in ((1.3, 55, 58.7, 58.7, 8), (1.3, 1.3, 24, 4.2, 4), (36, 1.3, 58.7, 4.2, 4), (1.3, 46, 9, 54, 2), (51, 46, 58.7, 54, 2)):
        kerb(b, x0, y0, x1, y1, .4); shrubs(b, x0, y0, x1, y1, .4, rnd, round((x1 - x0) * (y1 - y0) * .32), (.4, .75), .06); [C.tree(b, x0 + (x1 - x0) * (k + .5) / m, (y0 + y1) / 2, .4, rnd.uniform(4.6, 5.8) if y1 < 9 else rnd.uniform(6.0, 8.4), rnd) for k in range(m)]
    for x, y, a in ((11.2, 51, 0), (47.5, 51, 0), (15, 5.1, math.pi), (21, 5.1, math.pi), (39, 5.1, math.pi), (45, 5.1, math.pi)): bench(b, x, y, a)
    for x, y in ((24.5, 5.4), (35.5, 5.4), (15.5, 48.6), (44.6, 48.6)): litter(b, x, y)
    for x, y, a in ((1.6, 6, math.pi / 4), (58.4, 6, 3 * math.pi / 4), (1.6, 44.6, -math.pi / 4), (58.4, 44.6, -3 * math.pi / 4)): flood(b, x, y, a, 12)
    sign(b, 37.6, 5.6, 0, 2.2, 1.0, 2.2, text='運動場'); man(b, 30, 6); man(b, 24, 25); man(b, 46, 30)


def pool(b, rnd):
    """游泳池, 60 m square: eight lanes of 50 x 20 m, a training pool, the changing rooms at the front left."""
    W = 3 * T; lot(b, W, W, 'deck')
    def basin(x0, y0, x1, y1, z=-.18): band(b, 'tile', [(x0, y0, .03), (x1, y0, .03), (x1, y1, .03), (x0, y1, .03)], [(x0 - .5, y0 - .5, .03), (x1 + .5, y0 - .5, .03), (x1 + .5, y1 + .5, .03), (x0 - .5, y1 + .5, .03)]); patch(b, 'water', x0, y0, x1, y1, .02)
    x0, y0, x1, y1 = 5, 29, 55, 49; basin(x0, y0, x1, y1)
    for k in range(1, 8): y = y0 + 2.5 * k; b.tube('red' if k in (1, 7) else 'white', [(x0, y, .06), (x1, y, .06)], .055, 5); [b.box('red', (x - .3, y - .07, 0), (x + .3, y + .07, .14)) for x in (10, 15, 45, 50)]
    for k in range(8): y = y0 + 2.5 * (k + .5); line(b, [(x0 + 2, y), (x1 - 2, y)], .024, .25, 'lane'); line(b, [(x0 + 2, y - .5), (x0 + 2, y + .5)], .024, .25, 'lane'); line(b, [(x1 - 2, y - .5), (x1 - 2, y + .5)], .024, .25, 'lane'); [(b.box('white', (x - .25, y - .25, 0), (x + .25, y + .25, .7)), b.box('blue', (x - .26, y - .26, .68), (x + .26, y + .26, .74))) for x in (x0 - 1.1, x1 + 1.1)]
    basin(36, 9, 54, 19); [b.tube('white', [(36, 9 + 2.5 * k, .06), (54, 9 + 2.5 * k, .06)], .05, 5) for k in (1, 2, 3)]
    b.box('wall', (5, 6, 0), (30, 15, 3.6)); b.box('deck', (4.6, 5.6, 3.6), (30.4, 15.4, 3.85)); b.box('wall', (4.6, 5.6, 3.85), (30.4, 5.85, 4.3)); b.box('wall', (4.6, 15.15, 3.85), (30.4, 15.4, 4.3)); b.box('wall', (4.6, 5.85, 3.85), (4.85, 15.15, 4.3)); b.box('wall', (30.15, 5.85, 3.85), (30.4, 15.15, 4.3))
    for x in (7, 10.5, 21.5, 25): b.box('glass', (x, 5.94, 2.0), (x + 2.2, 6.02, 2.9))
    for y in (7.4, 11.0): b.box('glass', (29.98, y, 2.0), (30.06, y + 2.2, 2.9))
    b.box('green', (15.5, 5.92, 0), (18.5, 6.02, 2.5)); b.box('deck', (14.6, 3.6, 2.5), (19.4, 6, 3.6)); [b.tube('white', [(x, 3.9, 0), (x, 3.9, 2.5)], .09, 7) for x in (15, 19)]; C.tank(b, 9, 11.5, 3.85); C.chiller(b, 20, 9.5, 3.85); [C.vent(b, x, 13, 3.85) for x in (13, 16, 25)]
    fence(b, [(14.5, .7), (.7, .7), (.7, 59.3), (59.3, 59.3), (59.3, .7), (19.5, .7)], 2.4, 'green', .6)
    for k in range(3): b.box('curb', (14, 52.4 + .8 * k, 0), (46, 53.2 + .8 * k, .42 * (k + 1)))
    for x, y in ((20, 27.2), (40, 50.8), (33, 14)):                                                      # the life guards' chairs
        at = turn(x, y, 0 if y > 50 else math.pi); [b.tube('white', [at(p, q, 0), at(p * .6, q * .6, 1.8)], .035, 5) for p in (-.5, .5) for q in (-.5, .5)]; prism(b, 'white', at, -.32, -.3, 1.8, .32, .3, 1.88); prism(b, 'white', at, -.32, .26, 1.88, .32, .32, 2.5); [b.tube('white', [at(-.42 + .0, -.5 + .2 * k / 1.5, .4 * (k + 1)), at(.42, -.5 + .2 * k / 1.5, .4 * (k + 1))], .02, 4) for k in range(4)]
    for x0, y0, x1, y1, m in ((1.3, 55.6, 58.7, 58.7, 8), (1.3, 1.3, 13, 3.0, 2), (21, 1.3, 58.7, 3.0, 5)):
        kerb(b, x0, y0, x1, y1, .4); shrubs(b, x0, y0, x1, y1, .4, rnd, round((x1 - x0) * (y1 - y0) * .4), (.35, .65), .08); [C.tree(b, x0 + (x1 - x0) * (k + .5) / m, (y0 + y1) / 2, .4, rnd.uniform(4.2, 5.2) if y1 < 9 else rnd.uniform(5.6, 7.8), rnd) for k in range(m)]
    for x, y, a in ((8, 51.4, 0), (51, 51.4, 0), (8, 17, math.pi), (14, 17, math.pi), (20, 17, math.pi), (26, 17, math.pi), (57.5, 12, -math.pi / 2), (57.5, 17, -math.pi / 2)): bench(b, x, y, a, m='white')
    for x, y, a in ((2.4, 25, 0), (2.4, 53, -math.pi / 4), (57.6, 53, -3 * math.pi / 4), (57.6, 25, math.pi), (33, 5, math.pi / 2)): flood(b, x, y, a, 10)
    [litter(b, x, y) for x, y in ((11, 17.2), (56, 21), (11, 51.5))]; [b.tube('steel', [(x, y, 0), (x, y, .9), (x + d, y, .9), (x + d, y, 0)], .03, 5) for x, y, d in ((4.6, 30.2, .9), (4.6, 47.8, .9), (54.5, 30.2, .9), (54.5, 47.8, .9))]; SIGNS.append((turn(17, 3.55, 0), 4.6, 1.0, 3.05, '香城泳池', 'board')); man(b, 17, 2.4); man(b, 33, 24); man(b, 47, 22)


# the key in the game, its name, tiles a side, how it is made, where it stands on the table
PARKS = (('sportField3-01', '小型運動場', 3, athletics, (0, 0)), ('swimmingPool3-01', '游泳池', 3, pool, (68, 0)), ('park3-01', '大型遊樂場', 3, big_playground, (136, 0)),
         ('park2-02', '社區遊樂場', 2, community, (0, 72)), ('park2-03-highScore', '紀念廣場', 2, memorial, (48, 72)), ('sportField3-02', '籃球場', 2, basket, (96, 72)),
         ('park1-01', '休憩處', 1, sitting_out, (146, 72)), ('park1-02', '涼亭小公園', 1, pavilion_park, (172, 72)), ('park1-03', '花園', 1, garden, (146, 98)), ('park1-04', '兒童遊樂場', 1, playground, (172, 98)))

SHADES = {'lawn': .40, 'hedge': .30, 'leaf': .33, 'leaf2': .39, 'leaf3': .27, 'flower': .48, 'flower2': .52, 'pavers': .46, 'stone': .56, 'stone2': .48, 'deck': .54, 'curb': .62, 'soil': .22, 'water': .30, 'lane': .12, 'court': .34, 'courtred': .42, 'track': .40, 'rubber': .36, 'rubber2': .32, 'sand': .50, 'line': .80, 'mesh': .22, 'lamp': .85, 'white': .74, 'dark': .08, 'glass': .10, 'man': .75}


def build(look='grey', pose='port', only=None):
    import bpy
    K.reset_scene(40); FLAGS.clear(); SIGNS.clear(); FLOODS.clear(); coll = bpy.data.collections.new('Parks'); bpy.context.scene.collection.children.link(coll); b = Batch(); MEN.clear(); C.LAMPS.clear()
    for n, _, s, make, (x, y) in PARKS:
        if only and n not in only: continue
        k = len(MEN); make(At(b, x, y) if not only or len(only) > 1 else b, random.Random(n)); MEN[k:] = [(x + p, y + q) for p, q in MEN[k:]]
    if look == 'grey' and not os.environ.get('NOBODY'):
        for x, y in MEN: b.tube('man', [(x, y, .85), (x, y, 1.15), (x, y, 1.45)], [.15, .17, .09], 8); b.ball('man', (x, y, 1.58), .12, 8, 6); [b.tube('man', [(x + s * .1, y, 0), (x + s * .09, y, .85)], [.07, .09], 6) for s in (-1, 1)]
    B.GREY = SHADES
    M = B.materials({**DAY, **C.MATS}, look); obs = b.write(M, coll); import park_paint as paint; paint.flags(coll, FLAGS, look)
    if look != 'grey': paint.dress(M, obs, coll, look, sys.modules[__name__])
    if look == 'grey' and 'man' in M: M['man'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.75, .05, .03, 1)
    return coll


def near(n):
    """the game's view of one park."""
    _, _, s, _, (x, y) = next(p for p in PARKS if p[0] == n); w = s * T; c = (x + w / 2, y + w / 2, 2.5 + .3 * s); return (.612, -.612, .5), w * 1.50, c, (1500, 1000)


def main(name='parks', size=(200, 132), whole=((.612, -.612, .5), 250, (98, 59, 2), (3000, 1750))):
    global PARKS
    B.views = lambda *a: {}; stage = K.stage
    def lowered(*a): st = stage(*a); st.objects['Floor'].location.z = -.65; return st
    K.stage = lowered; B.REACH = 600
    if os.environ.get('APART'): PARKS = tuple((*p[:4], (130 * (k % 4), 130 * (k // 4))) for k, p in enumerate(PARKS))     # one park to a picture
    B.run(build, name, *size, 12, {**{n: near(n) for n, *_ in PARKS}, 'all': whole}, HERE)


if __name__ == '__main__': main()
