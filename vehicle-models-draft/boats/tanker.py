"""油輪 A 1950s oil tanker, true to scale (metres): bridge amidships, engines aft.

python tanker.py [--look grey|day|night] [--out DIR] [--only view,view] [--samples 40] [--save]

Measured from one photograph of a museum model, from off her starboard bow: the camera was worked back from her straight
waterline, the pairs of masts and the two sides of her houses, the scale set by the usual length of her kind, about
170 m (an estimate: no published figures were found for her). Her beam then came out at 21.6 m by itself. Her port side is the starboard side mirrored; what the
photograph hides (the after side of the houses, the far deck, the propeller) is an estimate."""
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Vector as V

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE]
import boat_kit as B
from boat_kit import SIDES, lerp, table
import boat_look as Y
import vehicle_kit as K

L, HB, DECK, KEEL = 173.0, 10.8, 4.9, -7.2                    # x runs from 0, but her stern stands at 2.3: she is 170.7 m long
END = 2.3
XU, UX = (lambda x: (x - END) / (L - END)), (lambda u: END + u * (L - END))               # along her: metres to a share of her length, and back
B.REACH = 230
DAY = {'hull': ((.010, .011, .012), .35), 'boot': ((.16, .012, .022), .5), 'white': ((.78, .78, .74), .42), 'deck': ((.055, .19, .10), .75), 'teak': ((.21, .10, .065), .8), 'grey': ((.30, .32, .31), .6), 'black': ((.012, .013, .014), .5), 'red': ((.20, .012, .03), .45),
       'glass': ((.02, .03, .035), .12), 'frame': ((.55, .55, .51), .5), 'dark': ((.012, .014, .014), .8), 'steel': ((.52, .53, .52), .35), 'iron': ((.05, .05, .05), .6), 'pipe': ((.60, .60, .56), .5), 'cargo': ((.62, .47, .16), .5), 'brass': ((.55, .38, .12), .35),
       'float': ((.74, .73, .68), .5), 'wood': ((.30, .15, .06), .7), 'wire': ((.06, .06, .06), .5), 'lamp': ((.85, .85, .8), .3), 'bulb': ((.9, .85, .7), .3), 'navred': ((.5, .02, .02), .3), 'navgreen': ((.02, .4, .1), .3), 'gear': ((.16, .17, .16), .6), 'rope_': ((.32, .28, .20), .9), 'flag': ((.55, .03, .03), .8)}


class Shell(B.Hull):
    """a full ship-shape hull; her houses stand on her sides, so the rail climbs and falls, but the side below keeps one shape."""
    ref = staticmethod(table([(0, 10.2), (20, 9), (30, 7), (45, DECK), (130, DECK), (138, 6.2), (148, 8.3), (160, 9.6), (L, 11.5)]))

    def half(self, u, z):
        w = self.water(u)
        if z <= 0: return max(.03, w * (1 - min(1, z / self.keel) ** 5 * (1 - self.bottom(u))))
        return max(.03, lerp(w, self.top(u), min(1, z / float(self.ref(UX(u)))) ** self.flare(u)))


SHEER = lambda x: 1.0 * max(0, (30 - x) / 30) ** 1.6                              # how the after decks climb to the stern
H = Shell([(KEEL, 14), (-3, 12), (-1, 9.8), (.5, 6.9), (2.5, 4.9), (5, 3.3), (7.4, 2.6), (11.5, END)], [(KEEL, 162.6), (-6.4, 164.8), (-3.8, 166.3), (0, 167.3), (4, 168.9), (8, 171.2), (10.1, 172.2), (11.5, L)],
          *([((x - a) / (z - a) * L, v) for x, v in t] for a, z, t in (
          (END, L, [(0, 9.4), (8, 9.05), (16, 8.72), (30, 8.4), (37.6, 8.4), (39.6, 6.6), (42, 5.35), (45.2, DECK), (93.4, DECK), (94.8, 5.6), (96, 7.2), (97, 8.0), (109.2, 8.0), (111.6, 6.5), (114, 5.35), (117, DECK), (131, DECK), (134.7, 5.5), (138.5, 6.4), (142.1, 7.2), (147.9, 8.5), (154.9, 9.15), (162.5, 10.1), (169.6, 11.0), (L, 11.5)]),
          (END, L, [(END, 2.0), (3.5, 4.3), (6, 6.1), (9.8, 7.7), (14.5, 9.0), (21, 10.3), (27.5, HB), (130, HB), (140, 10.6), (148, 10.0), (155, 8.5), (160, 7.0), (165, 5.0), (170, 2.3), (L, .25)]),
          (7.4, 167.3, [(0, .1), (5.6, .2), (10, 2.7), (15, 5.2), (24.8, 7.6), (33, 8.7), (43.4, 10.0), (52, HB), (128, HB), (139, 10.6), (142.6, 10.2), (146, 9.6), (149.4, 8.6), (153.7, 7.0), (157.8, 5.1), (161.8, 3.1), (164.8, 1.6), (167.3, .25)]),
          (14, 162.6, [(0, 0), (14, 0), (24.5, .49), (36.5, .86), (50, .95), (128, .95), (135, .88), (142.5, .73), (149.4, .55), (158, .26), (162.6, .1)]),
          (END, L, [(0, .9), (30, 1), (128, 1), (140, 1.1), (155, 1.4), (L, 1.3)]))), keel=KEEL, boot=0.0)
LINE = table([(0, 6.2), (12, 5.75), (26, 5.4), (39, 5.1), (45.2, DECK), (L, DECK)])           # where the black ends and the white begins aft
HB_AT = lambda x, z: H.half(H.u(x, z), z)
FC = table([(147, 7.9), (151, 8.0), (156, 8.5), (161, 9.0), (165, 9.45), (168.5, 9.9), (L, 10.4)])   # the forecastle deck


def hull(b):
    us = sorted({*np.linspace(0, .10, 16), *np.linspace(.1, .9, 60), *np.linspace(.9, 1, 22), *(XU(x) for x in (37.6, 38.2, 39, 39.6, 40.5, 41.2, 42, 43.5, 45.2, 93.4, 94, 94.8, 95.4, 96, 96.5, 97, 109.2, 110, 110.8, 111.6, 112.4, 113.2, 114, 115.5, 117, 131, 134.7, 138.5, 142, 145, 147.9))})
    top = lambda u: H.zr(u); mid = lambda u: min(top(u), LINE(UX(u))) if UX(u) < 120 else top(u)
    for mat, zs, U in (('boot', lambda u: np.linspace(KEEL, 0, 13), us), ('hull', lambda u: np.linspace(0, mid(u), 11), us), ('white', lambda u: np.linspace(mid(u), max(top(u), mid(u) + 1e-4), 5), [u for u in us if UX(u) <= 45.3]), ('white', lambda u: np.linspace(mid(u), max(top(u), mid(u) + 1e-4), 5), [u for u in us if 93.3 <= UX(u) <= 117.1])):
        for s in SIDES: B.sheet(b, mat, [[H.at(u, z, s) for z in zs(u)] for u in U], flip=s < 0)
        for u, turn in ((0, False), (1, True)):
            if u in U: z = zs(u); B.sheet(b, mat, [[H.at(u, h, -1) for h in z], [H.at(u, h, 1) for h in z]], flip=turn)
        b.soft.add(mat)
    # the white line between black and red; the rounded edge of every side
    for s in SIDES:
        B.sheet(b, 'white', [[H.at(u, z, s, .012) for z in (-.09, .09)] for u in us], flip=s < 0)
        b.tube('white', [H.at(u, H.zr(u), s, -.02) for u in us if UX(u) <= 45.3], .09, 6); b.tube('white', [H.at(u, H.zr(u), s, -.02) for u in us if 93.3 <= UX(u) <= 117.1], .09, 6); b.tube('hull', [H.at(u, H.zr(u), s, -.02) for u in us if UX(u) >= 117], .09, 6); b.tube('hull', [H.at(u, H.zr(u), s, -.02) for u in us if 45 <= UX(u) <= 93.6], .07, 6)
        for x in np.arange(14, 37.5, 2.35): port(b, s, x, 6.35 + .8 * SHEER(x) + .02 * (x < 20), .24)
        for x in (97.6, 100.9, 104.2, 106.9): port(b, s, x, 6.35, .24)
        for x, z in ((150.6, 7.4), (145, 5.6), (165.4, 9.6), (95.4, 5.35), (112.2, 5.4), (41.5, 5.1)): port(b, s, x, z, .3, 'iron')
        for k in range(3): B.sheet(b, 'white', [[H.at(H.u(x, z), z, s, .02) for z in (lerp(8.55, 10.15, t) - .3 * k * lerp(.35, 1, t) - .05, lerp(8.55, 10.15, t) - .3 * k * lerp(.35, 1, t) + .05)] for t in np.linspace(0, 1, 12) for x in (lerp(160.8 + k * .5, 171.2 - k * .25, t),)], flip=s < 0)
        A = lambda x, z, o=.22: H.at(H.u(x, z), z, s, o)     # the anchor, housed against her side
        b.ball('iron', A(167.0, 6.7, -.15), .55, 12, 8); b.tube('steel', [A(167.0, 6.7), A(166.6, 5.0)], .17, 8); b.tube('steel', [A(165.7, 5.9), A(165.9, 5.1), A(166.55, 4.85), A(167.3, 5.0), A(167.7, 5.7)], .19, 8)
        for x0, x1 in ((40, 128),): b.plate('boot', [H.at(H.u(x, -5.9), -5.9, s, -.05) for x in (x0, x1)] + [H.at(H.u(x, -5.9), -5.9, s, .55) - V((0, 0, .45)) for x in (x1, x0)], (0, 0, .06))   # bilge keel
    # rudder, its post, the screw
    b.plate('boot', [(3.5, -.28, -1.2), (3.0, -.28, -6.9), (6.6, -.28, -7.0), (7.2, -.28, -3.4), (6.9, -.28, -1.0)], (0, .56, 0)); b.tube('hull', [(5.2, 0, -1.2), (5.4, 0, 1.4)], .3, 10)
    b.tube('brass', [(8.2, 0, -4.2), (9.2, 0, -4.2), (13.2, 0, -4.2)], [.28, .55, .8], 14)
    for k in range(4): a = math.pi * k / 2 + .4; c, d = math.cos(a), math.sin(a); b.poly('brass', [(8.7, -.3 * d, -4.2 + .3 * c), (9.3, .3 * d, -4.2 - .3 * c), (9.5, 2.5 * c + .75 * d, -4.2 + 2.5 * d - .75 * c), (9.3, 2.85 * c, -4.2 + 2.85 * d), (8.6, 2.5 * c - .75 * d, -4.2 + 2.5 * d + .75 * c)])
    H.deck(b, 'deck', 38, 149, lambda x: DECK - .01, .06, 70); H.deck(b, 'deck', 148.2, 171.8, FC, .1, 26); H.bulkhead(b, 'white', 148.2, DECK - .05, 7.95, .05, face=-1)
    H.lining(b, 'grey', 131.5, 148.2, lambda x: DECK, .1, 18); H.lining(b, 'white', 148.2, 171.8, FC, .1, 26)
    for s in SIDES:
        for x in np.arange(150.5, 171, 1.75): p, q = H.at(H.u(x, H.zr(XU(x)) - .1), H.zr(XU(x)) - .1, s, -.12), H.at(H.u(x, FC(x)), FC(x), s, -.55); r = H.at(H.u(x, FC(x)), FC(x), s, -.12); b.plate('white', [p, q, r], (.07, 0, 0))


def port(b, s, x, z, r, mat='glass'):
    """a round hole in her side, with its rim."""
    c = H.at(H.u(x, z), z, s); P = lambda k, q, out: H.at(H.u(x + q * math.cos(k), z + q * math.sin(k)), z + q * math.sin(k), s, out); ks = [2 * math.pi * i / 14 for i in range(14)]
    f = [P(k, r, .03) for k in ks]; b.poly(mat, f if s < 0 else f[::-1]); b.tube('white' if mat == 'iron' else 'frame', [P(k, r, .02) for k in ks + ks[:1]], .05, 5)


def rail(b, pts, h=1.05, gap=1.9, mat='iron'):
    B.pipe_rail(b, pts, h, gap, .03, (.36, .68, 1), mat)


def screen(b, front, foot, top, wall, half=HB, back=2.4, n=46, t=.22):
    """the curved front of a house, side to side, its upper edge swept down to the wings. front(y), top(y); -> a point on it."""
    ys = [half * math.sin(math.pi / 2 * k) for k in np.linspace(-1, 1, n)]; at = lambda y, z, o=0.0: V((front(y) + o, y, z))
    B.sheet(b, wall, [[at(y, z) for z in np.linspace(foot, top(y), 7)] for y in ys]); B.sheet(b, wall, [[at(y, z, -t) for z in (foot, top(y))] for y in ys], flip=True)
    for z in (lambda y: foot, top): B.sheet(b, wall, [[at(y, z(y)), at(y, z(y), -t)] for y in ys], flip=z is not top)
    b.tube(wall, [at(y, top(y), -t / 2) for y in ys], .14, 6); b.soft.add(wall)
    for s in SIDES:                                          # it turns the corner and runs aft along her side
        x = front(half); f = [(x - back, half * s, foot), (x, half * s, foot), (x, half * s, top(half)), (x - back, half * s, top(half))]; b.plate(wall, f, (0, -s * t, 0))
    return at


def pane(b, at, front, y, w, z0, z1, mat='glass'):
    """a window in a curved front."""
    f = [at(y - w / 2, z0, .035), at(y + w / 2, z0, .035), at(y + w / 2, z1, .035), at(y - w / 2, z1, .035)]; b.poly(mat, f); b.tube('frame', f + f[:1], .045, 4)


def plan(front, x0, half, n=30, sides=None, inset=0.0):
    """the outline (anticlockwise) of a deck behind a curved front; sides(x): the half breadth along her."""
    ys = np.linspace(-half + inset, half - inset, n); F = [(front(y) - inset, y) for y in ys]; xs = np.linspace(x0, front(half) - .4, 14) if sides else [x0]
    return F + [(x, (sides(x) if sides else half) - inset) for x in xs[::-1]] + [(x, -(sides(x) if sides else half) + inset) for x in xs]


def slab(b, mat, P, z0, z1, top=None):
    """a deck of thickness: P its outline, z1 a height or z(x)."""
    hi = z1 if callable(z1) else lambda x: z1; d = hi(60) - z0
    n = len(P); lo = [(x, y, hi(x) - d) for x, y in P]; up = [(x, y, hi(x)) for x, y in P]
    b.mesh(mat, lo + up, [tuple(range(n))[::-1]] + [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]); b.mesh(top or mat, [(x, y, z + .004) for x, y, z in up], [tuple(range(n))])


def sweepdown(y0, z0, y1, z1):
    """the upper edge of a front: level at z1 inside y1, falling in a hollow curve to z0 at y0."""
    def f(y):
        t = min(1, max(0, (y0 - abs(y)) / (y0 - y1))); return z0 + (z1 - z0) * (1 - math.sqrt(max(0, 1 - t ** 2.2)))
    return f


def lifeboat(b, s, x0, x1, y, z, legs=.95):
    """an open wooden boat on its chocks under two davits, thwarts in her."""
    N, M = 17, 9; rows = []; half = lambda t: 1.25 * max(.02, math.sin(math.pi * min(max(t, 0), 1)) ** .55); sheer = lambda t: .30 * (2 * t - 1) ** 2
    for out, mat, turn in ((1.0, 'float', False), (.93, 'wood', True)):
        rows = [[V((lerp(x0, x1, t), y + half(t) * out * math.sin(a), z + 1.05 + sheer(t) - 1.15 * out * math.cos(a) ** .8 * (.55 + .45 * math.sin(math.pi * t)))) for a in np.linspace(-math.pi / 2, math.pi / 2, M)] for t in np.linspace(0, 1, N)]; B.sheet(b, mat, rows, flip=turn)
    for d in SIDES: b.tube('white', [(lerp(x0, x1, t), y + d * half(t), z + 1.05 + sheer(t)) for t in np.linspace(0, 1, N)], .07, 5)
    for t in (.2, .35, .5, .65, .8): x = lerp(x0, x1, t); b.box('float', (x - .13, y - half(t) * .95, z + .78), (x + .13, y + half(t) * .95, z + .84))
    for t in (.16, .84):
        x = lerp(x0, x1, t); g = y - s * 1.75; b.tube('white', [(x, g, z - legs), (x, g, z + .9), (x, g + s * .25, z + 2.1), (x, g + s * .9, z + 2.8), (x, y, z + 3.0)], [.17, .16, .14, .12, .10], 8); b.tube('wire', [(x, y, z + 2.95), (x, y, z + 1.0)], .035, 4); b.box('iron', (x - .18, y - .8, z - legs), (x + .18, y + .8, z - .05))


def hatch(b, x, y, z=DECK, r=.85, h=.62):
    """a tank hatch: a drum with its lid and handwheel."""
    b.tube('white', [(x, y, z), (x, y, z + h)], r, 18); b.tube('white', [(x, y, z + h), (x, y, z + h + .1)], r + .1, 18); b.tube('iron', [(x, y, z + h), (x, y, z + h + .35)], .06, 5); b.tube('iron', [(x - .35, y, z + h + .35), (x + .35, y, z + h + .35)], .05, 5)


def vent(b, x, y, z, h, r=.28, mush=1.9):
    b.tube('white', [(x, y, z), (x, y, z + h)], r, 12); b.lathe('white', x, y, [(r * mush * .92, z + h - .1), (r * mush, z + h + .08), (r * mush * .75, z + h + .32), (.05, z + h + .4)], 14)


def valves(b, x, y, z=DECK, n=2):
    for k in range(n): c = (x + .55 * k, y + .15 * (k % 2)); b.tube('iron', [(*c, z), (*c, z + 1.0)], .10, 6); b.tube('iron', [(*c, z + 1.0), (*c, z + 1.07)], .3, 10)


def bitts(b, x, y, z):
    b.box('white', (x - .9, y - .3, z), (x + .9, y + .3, z + .12)); [b.tube('white', [(x + d, y, z), (x + d, y, z + .7)], .2, 10) for d in (-.5, .5)]


def stairs(b, p, q, w=.8, mat='white'):
    """a ladder with treads and handrails from p up to q."""
    p, q = V(p), V(q); o = V((0, w / 2, 0))
    for d in (-1, 1): b.tube(mat, [p + o * d, q + o * d], .06, 5); b.tube(mat, [p + o * d + V((0, 0, .9)), q + o * d + V((0, 0, .9))], .03, 5)
    n = max(4, round((q.z - p.z) / .3))
    for k in range(n): c = p.lerp(q, (k + .5) / n); b.box(mat, c - o - V((.12, 0, .02)), c + o + V((.12, 0, .02)))


# ── aft: poop, boat deck, the funnel ─────────────────────────────────────────
POOP, BOATS, ROOF = 7.4, 10.2, 13.5
AF = lambda y: 39.3 - 3.6 * (abs(y) / HB) ** 2.4                                     # the upper front; the lower stands a little before it
AL = lambda y: 40.2 - 1.8 * (abs(y) / HB) ** 2.4


def aft(b):
    side = lambda x: HB_AT(x, 9.5 + SHEER(x))
    # the poop front down to the main deck, the poop deck behind it
    at = screen(b, AL, DECK - .05, lambda y: 8.4, 'white', HB - .1, .3)
    slab(b, 'white', plan(AL, END + .9, HB, sides=lambda x: HB_AT(x, POOP + SHEER(x)), inset=.15), POOP - .15, lambda x: POOP + SHEER(x), 'teak')
    for s in SIDES: stairs(b, (AL(7.4) + 1.9, s * 7.4, DECK), (AL(7.4) + .05, s * 7.4, 8.2)); b.box('dark', (AL(2.5) - .1, s * 2.6 - .4, DECK + .15), (AL(2.5) + .04, s * 2.6 + .4, DECK + 2.0))
    # the cabins along the gallery
    I = [(5, -4.2), (12, -6.6), (22, -7.7), (36.2, -7.7), (38.2, -4), (38.2, 4), (36.2, 7.7), (22, 7.7), (12, 6.6), (5, 4.2)]; w = B.house(b, 'white', I, I, [POOP + SHEER(x) for x, _ in I], [BOATS - .5 + SHEER(x) for x, _ in I])
    for f, n in ((w[2], 5), (w[6], 5), (w[1], 3), (w[7], 3), (w[4], 4)):
        for k in range(n): a = (k + .5) / n; f.window(a - .3 / f.w, a + .3 / f.w, .5, .8, f=.06)
    for f in (w[2], w[6]): f.door(.02, .02 + .8 / f.w, .80, 'frame', False)
    # the boat deck over it on its pillars, the edge a deep white band
    slab(b, 'white', plan(AF, END + .2, HB, sides=side, inset=.02), BOATS - .62, lambda x: BOATS + SHEER(x), 'teak')
    for s in SIDES:
        for x in (4.2, 7.0, 10.6, 14.6, 19, 24.1, 29.0, 33.4): z = H.zr(XU(x)); h = HB_AT(x, z); b.plate('white', [(x - .28, s * (h - .02), z - .1), (x + .28, s * (h - .02), z - .1), (x + .28, s * (side(x) - .04), BOATS - .55 + SHEER(x)), (x - .28, s * (side(x) - .04), BOATS - .55 + SHEER(x))], (0, -s * .18, 0))
        rail(b, [(x, s * (side(x) - .15), BOATS + SHEER(x)) for x in np.linspace(END + .5, 20, 12)]); rail(b, [(x, s * (side(x) - .15), BOATS + SHEER(x)) for x in np.linspace(28.5, 31.5, 2)])
        lifeboat(b, s, 18.8, 26.2, s * 7.5, BOATS + .1, .15); b.box('gear', (23.0, s * 9.4 - .5, BOATS), (26.8, s * 9.4 + .5, BOATS + .5)); B.drum(b, (24.8, s * 9.4, BOATS + .9), (1, 0, 0), .5, 1.6, 'rope_', 'gear', BOATS + .3)
        B.sheet(b, 'white', [[V((x, s * side(x), BOATS + SHEER(x) + z)) for z in (-.1, lerp(.12, .9, max(0, (x - 28) / 6)) if x > 28 else .12)] for x in np.linspace(END + .2, 33.72, 40)], flip=s < 0)
    rail(b, [(END + .5, -side(END + .5) + .1, BOATS + .95), (END + .3, 0, BOATS + .95), (END + .5, side(END + .5) - .1, BOATS + .95)])
    top = sweepdown(HB, 11.1, 6.1, ROOF); at = screen(b, AF, BOATS - .65, top, 'white', HB, 1.9)
    for y in (-4.8, -2.4, 0, 2.4, 4.8): pane(b, at, AF, y, .55, 11.6, 12.25)
    # the house on it: broad behind the front, narrow round the engine casing
    C = [(31.4, -3.2)] + [(AF(y) - .2, y) for y in np.linspace(-6.1, 6.1, 12)] + [(31.4, 3.2)]; C = [(31.4, -6.1)] + C[1:-1] + [(31.4, 6.1)]; w = B.house(b, 'white', C, C, BOATS, ROOF - .35); slab(b, 'white', B.grow(C, .02), ROOF - .4, ROOF - .32, 'teak')
    w[-1].door(.12, .19, .82, 'frame', False); w[-1].door(.81, .88, .82, 'frame', False)
    D = [(21.6, -3.1), (31.5, -3.1), (31.5, 3.1), (21.6, 3.1)]; B.house(b, 'white', D, D, BOATS, 12.3); E = [(15.4, -3.8), (23, -5.1), (23, 5.1), (15.4, 3.8)]; B.house(b, 'white', E, E, BOATS, 12.6); slab(b, 'deck', B.grow(E, .06), 12.56, 12.64); b.box('deck', (22.9, -3.1, 12.28), (31.5, 3.1, 12.34))
    b.box('deck', (31.5, 3.2, ROOF - .3), (34.2, 6.0, 14.1)); b.box('white', (31.45, 3.15, ROOF - .3), (34.25, 6.05, 14.0))
    G = [(30.0, -2.0), (33.8, -2.0), (33.8, 2.0), (30.0, 2.0)]; B.house(b, 'white', G, [(30.3, -.9), (33.5, -.9), (33.5, .9), (30.3, .9)], ROOF - .4, 14.5)                             # the skylight
    for s in SIDES:
        for k in range(4): b.box('glass', (30.7 + .75 * k, s * 1.5 - .2, 13.75), (31.15 + .75 * k, s * 1.5 + .2, 13.98))
    rail(b, [(31.5, -6.0, ROOF - .3), (31.5, -3.2, ROOF - .3)]); rail(b, [(31.5, 6.0, ROOF - .3), (31.5, 3.2, ROOF - .3)])
    funnel(b)
    for x, y, z, h in ((29.6, -2.5, 12.3, 2.3), (34.6, -4.6, ROOF - .3, 1.7), (29.6, 2.5, 12.3, 2.3), (34.6, 5.4, ROOF - .3, 1.6), (14.4, -4.6, BOATS + .4, 2.7), (14.4, 4.6, BOATS + .4, 2.7)): vent(b, x, y, z, h)
    b.tube('white', [(29.2, -3.4, BOATS), (27.3, -3.4, 19.2)], [.13, .07], 8); b.tube('white', [(29.2, 3.4, BOATS), (27.3, 3.4, 19.2)], [.13, .07], 8)
    for s in SIDES: b.tube('wire', [(27.3, s * 3.4, 19.0), (20, s * 6.2, BOATS + .1)], .03, 4); b.tube('wire', [(27.3, s * 3.4, 19.0), (35.6, s * 6, ROOF)], .03, 4)
    # her stern: capstan, fairleads, the ensign's staff
    z = BOATS + .85; b.tube('gear', [(9, 0, z), (9, 0, z + 1.1)], [.75, .55], 14); b.tube('gear', [(9, 0, z + 1.1), (9, 0, z + 1.25)], .7, 14)
    for s in SIDES: bitts(b, 6.6, s * 3.6, z); bitts(b, 11.6, s * 5.2, z - .2); B.drum(b, (11.2, s * 2.6, z + .7), (0, 1, 0), .6, 1.4, 'rope_', 'gear', z - .1)
    b.tube('wood', [(5.0, 0, BOATS + .85), (3.9, 0, 15.6)], [.09, .05], 7)
    # the lifebelt boat, a raft over the stern gallery
    for s in SIDES: b.tube('float', [(4.0, s * 2.2 - .7, z + .25), (4.0, s * 2.2 + .7, z + .25)], .3, 10)


def funnel(b):
    """an oval, upright, narrowing a little, its top higher forward."""
    c, N = V((22.9, 0, 0)), 40; a, d = 4.2, 2.45
    def ring(z0, z1, k0=1.0, k1=1.0): return [[V((c.x + .02 * (z - 11) + a * k * math.cos(t), d * k * math.sin(t), z + rise * math.cos(t))) for z, k, rise in ((z0, k0, sl(z0)), (z1, k1, sl(z1)))] for t in np.linspace(0, 2 * math.pi, N + 1)]
    sl = lambda z: max(0, (z - 12)) / 5.2 * .7
    k = lambda z: 1 - .022 * (z - 11)
    for mat, z0, z1 in (('black', 11.0, 13.0), ('red', 13.0, 13.9), ('white', 13.9, 16.0), ('red', 16.0, 16.75), ('black', 16.75, 17.6)): B.sheet(b, mat, ring(z0, z1, k(z0), k(z1))); b.soft.add(mat)
    B.sheet(b, 'black', ring(17.6, 17.95, k(17.6), .72)); B.sheet(b, 'dark', ring(17.95, 17.2, .72, .70), flip=False); r = ring(17.3, 17.3, .71, .71); b.mesh('dark', [p[0] for p in r[:-1]], [tuple(range(N))])
    for x, y in ((24.2, -.7), (24.2, .7), (21.6, 0)): b.tube('dark', [(x, y, 16.5), (x, y, 18.4)], .42, 12)
    b.tube('black', [p[0] for p in ring(17.95, 17.95, .72, .72)], .09, 5)


# ── amidships: the bridge ────────────────────────────────────────────────────
MF = lambda y: 111.7 - 2.8 * (abs(y) / HB) ** 2.4
ML = lambda y: 110.8 - 1.7 * (abs(y) / HB) ** 2.4


def bridge(b):
    at = screen(b, ML, DECK - .05, lambda y: 8.0, 'white', HB - .1, .3)
    slab(b, 'white', plan(ML, 96.6, HB, inset=.15), 7.0, 7.2, 'teak'); b.box('white', (96.4, -HB + .1, DECK), (96.7, HB - .1, 8.0))
    for s in SIDES:
        for x in (97.0, 101.8, 106.6): b.box('white', (x - .3, s * HB - s * .02, 7.9), (x + .3, s * (HB - .22), 8.95))
        lifeboat(b, s, 98.3, 105.7, s * 8.8, 9.9, .55)
        rail(b, [(96.9, s * (HB - .1), 9.35), (98.3, s * (HB - .1), 9.35)]); rail(b, [(96.9, s * (HB - .1), 9.35), (96.9, s * 5.6, 9.35)])
    stairs(b, (113.4, 0, DECK + .8), (110.95, 0, 7.4)); b.box('dark', (110.6, -.55, 7.0), (110.86, .55, 8.02))                    # one ladder in the middle, from the raised walk
    I = [(97.6, -7.7), (108.4, -7.7), (109.6, -4), (109.6, 4), (108.4, 7.7), (97.6, 7.7)]; w = B.house(b, 'white', I, I, 7.2, 8.95)
    for f in (w[0], w[4]): [f.window(a - .028, a + .028, .35, .75, f=.06) for a in (.2, .4, .6, .8)]
    w[5].door(.2, .26, .85, 'frame', False); w[5].door(.74, .80, .85, 'frame', False)
    slab(b, 'white', plan(MF, 96.5, HB, inset=.02), 8.9, 9.35, 'teak')
    top = sweepdown(HB, 12.9, 5.0, 16.0); at = screen(b, MF, 9.05, top, 'white', HB, 2.6)
    for y in (-9.2, -7.4, -5.5, -3.1, -1.25, 1.25, 3.1, 5.5, 7.4, 9.2): pane(b, at, MF, y, .6, 10.65, 11.4)
    for k in range(9): y = (k - 4) * .88 + (.35 if k == 8 else -.35 if k == 0 else 0); pane(b, at, MF, y, .66, 13.55, 14.45)
    for s in SIDES: b.box('glass', (107.6, s * (HB + .015) - .01, 11.6), (108.6, s * (HB + .015) + .01, 12.1))
    # the officers' house behind the front, the bridge deck on it, the wheelhouse on that
    P = [(100.0, -4.1), (107.8, -4.3), (109.6, -4.1), (109.6, 4.1), (107.8, 4.3), (100.0, 4.1)]; w = B.house(b, 'white', P, P, 9.35, 11.4)
    for f in (w[0], w[4]): [f.window(a - .035, a + .035, .42, .76, f=.06) for a in (.22, .5, .78)]
    w[5].door(.3, .4, .85, 'frame', False); [w[5].window(a - .035, a + .035, .42, .76, f=.06) for a in (.12, .6, .85)]
    slab(b, 'white', plan(MF, 106.0, HB, inset=.25), 11.35, 11.55, 'teak'); b.box('teak', (100.0, -4.1, 11.4), (106.2, 4.3, 11.56)); b.box('white', (99.9, -4.2, 11.3), (106.1, 4.4, 11.5))
    for s in SIDES:                                          # its low bulwark: along the house, and across to the wing
        b.box('white', (99.9, s * 4.4, 11.4), (104.9, s * 4.28, 12.45)); b.box('white', (106.0, s * HB, 11.4), (106.15, s * 4.4, 12.6)); rail(b, [(100.1, s * 4.3, 12.4), (101.9, s * 4.3, 12.4)], .6)
    b.box('white', (99.92, -4.27, 11.4), (100.05, 4.27, 12.43)); stairs(b, (100.6, 3.75, 11.55), (103.0, 3.75, 14.5), .7)
    W = [(101.6, -3.0), (107.2, -3.6), (111.0, -4.4), (111.0, 4.4), (107.2, 3.6), (101.6, 3.0)]; w = B.house(b, 'white', W, W, 11.55, 14.4)
    for f in (w[0], w[4]): [f.window(a - .06, a + .06, .42, .74, f=.06) for a in (.25, .85)]
    for f, a in ((w[1], .12), (w[3], .88)): f.window(a - .08, a + .08, .42, .74, f=.06); f.door(*sorted((lerp(a, .5, .55), lerp(a, .5, 1.1))), .62, 'frame')
    for a in (.25, .75): w[5].window(a - .06, a + .06, .45, .74, f=.06)
    R_ = [(101.2, -3.2), (107.2, -3.9)] + [(MF(y) - .15, y) for y in np.linspace(-5.2, 5.2, 10)] + [(107.2, 3.9), (101.2, 3.2)]; slab(b, 'white', R_, 14.35, 14.6, 'teak')
    rail(b, [(108.6, -4.1, 14.6), (107.2, -3.7, 14.6), (101.4, -3.0, 14.6), (101.4, 3.0, 14.6), (107.2, 3.7, 14.6), (108.6, 4.1, 14.6)], .95, 1.6)
    # on the roof: the mast with its rungs and lamps, compass, direction finder, searchlight, signal lockers
    b.tube('white', [(104.3, 0, 14.6), (104.1, 0, 22.2)], [.62, .38], 14); b.tube('white', [(104.1, 0, 22.2), (104.1, 0, 22.35)], .95, 14); b.tube('white', [(104.1, 0, 22.3), (104.05, 0, 24.2)], [.16, .1], 8); b.box('iron', (103.85, -.75, 24.2), (104.2, .75, 24.4)); b.box('white', (103.2, -1.6, 21.4), (103.35, 1.6, 21.5))
    for k in range(6): z = 17.4 + .8 * k; b.tube('white', [(104.3, -.85, z), (104.3, .85, z)], .05, 5); [b.ball('float', (104.35, d * .9, z + .12), .13, 7, 5) for d in SIDES]
    for z in (22.9, 23.7): b.ball('lamp', (104.35, 0, z), .2, 8, 6)
    b.box('white', (104.9, -1.3, 19.4), (105.1, 1.3, 19.65)); b.tube('white', [(104.4, 0, 19.2), (105, 0, 19.4)], .12, 6)
    b.tube('iron', [(108.9, -1.0, 14.6), (108.9, -1.0, 17.6)], .06, 6); b.tube('iron', [(108.9, -1.0 + .55 * math.cos(t), 18.15 + .55 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 18)], .05, 5)
    b.tube('wood', [(109.6, 0, 14.6), (109.6, 0, 15.7)], .28, 12); b.ball('brass', (109.6, 0, 15.8), .26, 10, 7); b.box('white', (105.6, 1.9, 14.6), (106.9, 2.9, 15.4)); b.tube('white', [(108.6, 3.2, 14.6), (108.6, 3.2, 15.7)], .1, 6); b.ball('white', (108.6, 3.2, 15.9), .34, 10, 7)
    for s in SIDES: b.ball('navred' if s > 0 else 'navgreen', (108.6, s * (HB + .12), 12.6), .2, 10, 7); b.box('white', (107.4, s * HB, 12.3), (109.0, s * (HB + .3), 12.36)); b.tube('wire', [(104.1, 0, 22.2), (100, s * 4.2, 12.4)], .03, 4)


# ── her decks: the gangway fore and aft, pipes, masts and derricks ────────────
def decks(b):
    # aft: a low ridge along the middle, the raised gangway on trestles over it, bridge house to poop
    b.box('grey', (42.6, -1.25, DECK - .02), (96, 1.25, DECK + .38)); b.box('deck', (42.6, -1.2, DECK + .37), (96, 1.2, DECK + .40)); z = 7.35
    b.box('teak', (40.2, -1.0, z - .1), (96.4, 1.0, z)); [b.box('iron', (40.2, y - .06, z - .32), (96.4, y + .06, z - .02)) for y in (-1.0, 1.0)]
    xs = np.linspace(43, 94, 18)
    for x, q in zip(xs, [*xs[1:], None]):
        for y in (-.95, .95): b.tube('iron', [(x, y, DECK + .3), (x, y, z - .1)], .07, 6); q and b.tube('iron', [(x, y, DECK + .4), (q, y, z - .25)], .045, 5); q and b.tube('iron', [(q, y, DECK + .4), (x, y, z - .25)], .045, 5)
        b.tube('iron', [(x, -.95, z - .3), (x, .95, DECK + .5)], .045, 5)
    for y in (-1.0, 1.0): rail(b, [(40.3, y, z), (96.3, y, z)], 1.05, 1.7)
    for x in (59.5, 77, 88): b.tube('white', [(x, -2.0, DECK), (x, -2.0, DECK + 2.7), (x, -1.75, DECK + 3.3), (x, -1.15, DECK + 3.55), (x, -.6, DECK + 3.3), (x, -.35, DECK + 2.6)], .09, 7)
    for s in SIDES: stairs(b, (90.6, s * 1.6, DECK + .1), (92.6, s * 1.4, z), .7, 'iron')
    # the pump-room house before the poop
    P = [(42.2, -4.7), (45.4, -4.7), (45.4, -1.5), (42.2, -1.5)]; B.house(b, 'white', P, P, DECK, 7.3); B.house(b, 'white', P, [(42.7, -4.2), (44.9, -4.2), (44.9, -2.0), (42.7, -2.0)], 7.3, 7.75); [b.tube('iron', [(x, -3.1, 7.7), (x, -3.1, 8.0)], .18, 8) for x in (43.3, 44.3)]
    # cargo lines: two along her, four across to the connections at each side
    for y in (-3.9, -3.3, -2.7): b.tube('cargo', [(45.4, y, DECK + .42), (66.5 + (y + 3.9) * 1.5, y, DECK + .42)], .16, 8); [b.box('grey', (x - .1, y - .25, DECK), (x + .1, y + .25, DECK + .3)) for x in range(48, 66, 4)]; [b.tube('cargo', [(x - .06, y, DECK + .42), (x + .06, y, DECK + .42)], .26, 10) for x in range(50, 66, 5)]
    for x in (65.4, 66.2, 67.4, 68.2, 69.8, 70.6):
        b.tube('cargo', [(x, -8.0, DECK + .72), (x, 8.0, DECK + .72)], .17, 8); [b.tube('cargo', [(x, y - .07, DECK + .72), (x, y + .07, DECK + .72)], .29, 10) for y in (-8, -5.5, -2.8, 2.8, 5.5, 8)]
    for y in (-7.2, -4.4, 4.4, 7.2): b.box('grey', (65, y - .12, DECK), (71, y + .12, DECK + .5))
    # the pair of masts there, each with a derrick
    for s in SIDES:
        y = s * 5.6; b.box('white', (60.9, y - 1.0, DECK), (63.3, y + 1.0, DECK + .12)); b.tube('white', [(62.1, y, DECK), (62.2, y - s * .05, 8), (62.5, y - s * .15, 14.6)], [.82, .62, .42], 14); b.tube('white', [(62.5, y - s * .15, 14.6), (62.5, y - s * .15, 14.85)], .85, 14); b.tube('white', [(62.5, y - s * .15, 14.8), (62.5, y - s * .15, 17.2)], .1, 7); b.ball('lamp', (62.7, y, 15.15), .18, 8, 6)
        tip = V((71.6, y, 15.6)) if s > 0 else V((67.6, y + 1.2, 14.9)); root = V((62.9, y, 7.9)); derrick(b, root, tip, V((62.6, y, 14.4)), DECK)
    for x, y in ((54.6, 9.2), (78, 9.4), (91.6, 8.9), (86, 5.2), (74.2, 6.9)):
        for s in SIDES: hatch(b, x, s * y) if (x, s) != (74.2, -1) and (x, s) != (86, -1) else None
    for x, y in ((49, -7), (52.6, -5), (83.6, -7.5), (86, -8), (56, 7), (81, 6)): valves(b, x, y)
    b.tube('steel', [(75.4, -4.4, DECK + .75), (77.6, -4.4, DECK + .75)], .62, 14); b.box('gear', (75.2, -5.1, DECK), (77.8, -3.7, DECK + .5))      # a steam winch
    for s in SIDES:
        rail(b, [(x, s * (HB - .12), DECK) for x in np.linspace(45.6, 93.2, 13)], 1.05, 2.4); rail(b, [(x, s * (HB - .12), DECK) for x in np.linspace(117.4, 131, 5)], 1.05, 2.4); bitts(b, 57.4, s * 9.9, DECK); bitts(b, 114.8, s * 9.9, DECK); bitts(b, 122.5, s * 9.9, DECK)
        x = 79.6; b.tube('iron', [(x, s * 10.3, DECK), (x, s * 10.3, DECK + 2.4), (x, s * 10.8, DECK + 3.0), (x, s * 11.7, DECK + 3.0)], .09, 7)
    # the accommodation ladder let down her starboard side
    p, q = V((87.2, -11.4, DECK)), V((80.8, -11.6, .5)); b.box('steel', (86.8, -11.9, DECK - .08), (88.6, -10.7, DECK + .02)); rail(b, [(88.5, -11.8, DECK), (86.9, -11.8, DECK)], 1, 1.4, 'steel')
    for d in (-.4, .4): b.tube('steel', [p + V((0, d, 0)), q + V((0, d, 0))], .07, 5); b.tube('steel', [p + V((0, d, .95)), q + V((0, d, .95))], .035, 5)
    for k in range(18): c = p.lerp(q, (k + .5) / 18); b.box('steel', c - V((.14, .4, .02)), c + V((.14, .4, .02))); k % 3 == 0 and [b.tube('steel', [c + V((0, d, 0)), c + V((0, d, .95))], .03, 4) for d in (-.4, .4)]
    b.box('steel', (79.8, -12.0, .38), (81.0, -11.2, .48)); b.tube('wire', [(79.6, -11.7, DECK + 3), (80.6, -11.6, 1.4)], .03, 4)
    # forward: the raised walk from the bridge to the forecastle, widened at each end
    T = [(110.4, -4.3), (113.6, -4.3), (114.6, -3.9), (115.6, -1.6), (116.6, -1.25), (130.2, -1.25), (131.6, -1.6), (133.4, -2.4), (146, -2.4), (146, 2.4), (133.4, 2.4), (131.6, 1.6), (130.2, 1.25), (116.6, 1.25), (115.6, 1.6), (114.6, 3.9), (113.6, 4.3), (110.4, 4.3)]
    slab(b, 'black', T, DECK, DECK + .82, 'deck')
    for s in SIDES: rail(b, [(x, s * abs(y) - s * .08, DECK + .82) for x, y in T[1:9]], 1.0, 1.9); b.box('steel', (122, s * 1.25, DECK), (122.9, s * 1.7, DECK + .4))
    foremast(b)
    for s in SIDES: b.ball('bulb', (79.6, s * 11.6, DECK + 2.85), .16, 8, 6); [b.ball('bulb', (x, s * 9.4, 8.78), .13, 8, 6) for x in (99.4, 105)]; [b.ball('bulb', (62.5 + d * .55, s * 5.4, 14.5), .17, 8, 6) for d in SIDES]
    for d in SIDES: b.ball('bulb', (135.4 + d * .6, 0, 14.85), .18, 8, 6)
    for x, y in ((113.6, 9.0), (113.5, 6.6), (133.4, 8.6), (130, 4.2), (142.6, 4.4), (144.6, 6.2)):
        for s in SIDES: hatch(b, x, s * y) if (x, s) != (113.5, -1) else None
    for x, y, n in ((126.6, -7.4, 2), (127, 4.6, 4), (120.4, -5, 1)): valves(b, x, y, DECK, n)
    for x, y in ((113, 10.2), (143.4, 8.9)): b.tube('iron', [(x, -y, DECK + .08), (x, y, DECK + .08)], .06, 5)
    # the spare anchor lashed on deck
    c = V((121, 4.4, DECK + .35)); b.tube('brass', [c, c + V((2.4, -.6, 0))], .16, 8); b.tube('brass', [c + V((-.2, 1.3, .05)), c + V((-.35, 0, .05)), c + V((-.2, -1.3, .05))], [.1, .3, .1], 8); b.tube('wood', [c + V((2.0, -1.5, .1)), c + V((2.4, .5, .1))], .13, 7)


def derrick(b, root, tip, head, deck):
    b.tube('white', [root, tip], [.24, .15], 9); b.ball('iron', root, .3, 8, 6); b.tube('wire', [head, tip], .04, 4); B.block(b, tip - V((0, 0, .5)), .26); b.tube('wire', [tip, V((tip.x, tip.y, deck + .2))], .035, 4); m = root.lerp(tip, .62); b.tube('wire', [m, V((root.x + .3, root.y - 1.2, deck))], .03, 4)


def foremast(b):
    z = DECK + .82; b.lathe('white', 135.4, 0, [(1.35, z), (.95, z + 1.2), (.72, z + 3), (.58, z + 5.5), (.48, 15.1)], 18); b.soft.add('white'); b.tube('white', [(135.4, 0, 15.0), (135.4, 0, 15.25)], .8, 14); b.tube('white', [(135.4, 0, 15.2), (135.4, 0, 17.9)], .12, 7); b.tube('white', [(135.4, 0, 17.3), (135.4, 0, 17.4)], .4, 10); b.ball('lamp', (135.65, 0, 17.65), .22, 8, 6)
    derrick(b, V((136.0, 0, 7.8)), V((142.4, 0, 16.4)), V((135.8, 0, 14.9)), z)
    b.tube('steel', [(139.8, -1.5, z + .75), (139.8, .3, z + .75)], .6, 14); b.box('gear', (138.9, -1.7, z), (140.8, .5, z + .45)); b.tube('iron', [(139.8, -2.1, z + .75), (139.8, .9, z + .75)], .16, 8)


def forecastle(b):
    z = FC; f = [H.at(H.u(171.2, 11.2), 11.2, s, -.05) for s in SIDES]; b.poly('white', [f[1], f[0], V((172.7, 0, 11.38))])      # the breasthook
    # companion and ladders at its break
    b.box('white', (148.32, -2.6, 7.6), (151.8, 1.6, 7.98)); b.box('grey', (148.3, -.4, 7.95), (151.8, 1.5, 9.9)); rail(b, [(148.4, -9.3, 7.95), (148.4, -5.6, 7.95)], 1, 1.4); rail(b, [(148.4, -4.4, 7.95), (148.4, 4.4, 7.95)], 1, 1.4); rail(b, [(148.4, 5.6, 7.95), (148.4, 9.3, 7.95)], 1, 1.4)
    for s in SIDES: stairs(b, (145.8, s * 5, DECK), (148.3, s * 5, 7.95), .8, 'steel')
    for x, y, h in ((155.7, 0, 1.5), (155.7, -2.8, 1.5), (152.3, -5.6, 1.6), (152.3, 4.4, 1.6), (149.4, -7.4, 1.4), (149.4, 7.4, 1.4)): vent(b, x, y, z(x), h)
    for s in SIDES: bitts(b, 152.8, s * 7.7, z(152.8)); bitts(b, 157.8, s * 5.6, z(157.8)); bitts(b, 163.4, s * 4.2, z(163.4)); B.drum(b, (154.2, s * 1.9, z(154) + .7), (0, 1, 0), .62, 1.0, 'rope_', 'gear', z(154))
    # the windlass and its cables
    q = z(161); b.box('gear', (160.2, -2.0, q - .1), (162.8, 2.0, q + .4)); [B.drum(b, (161.4, y, q + 1.0), (0, 1, 0), .85, .7, 'iron', 'gear', q) for y in (-1.3, 1.3)]; b.tube('steel', [(161.4, -2.5, q + 1.0), (161.4, 2.5, q + 1.0)], .3, 12); b.box('gear', (160.0, -.6, q), (161.0, .6, q + 1.4))
    for s in SIDES: b.tube('iron', [(162.2, s * 1.3, q + .9), (165.2, s * 1.35, q + .75), (166.4, s * 1.3, z(166.4))], .13, 6); b.tube('gear', [(165.2, s * 1.35, z(165)), (165.2, s * 1.35, z(165) + .55)], .5, 12)
    b.box('white', (157.4, -1.0, z(158) - .1), (158.8, 1.0, z(158) + .5)); b.tube('iron', [(157.7, 0, z(158)), (157.7, 0, 14.6)], .06, 6); b.box('white', (168.8, -1.5, z(169) - .05), (170.4, 1.5, z(169) + .35)); [vent(b, 168.4, s * 1.7, z(168.4), .9, .16) for s in SIDES]
    b.tube('iron', [(171.4, 0, 10.3), (171.2, 0, 12.6), (171.6, 0, 13.3), (172.6, 0, 13.4), (172.9, 0, 12.7)], .09, 7)


FLOOD, WARM = Y.FLOOD, Y.WARM
LAMPS = [('spot', (135.6, 0, 14.6), (1.1 * d, 0, -1), FLOOD, 6000) for d in SIDES] + [('spot', (62.7, s * 5.4, 14.2), (1.1 * d, 0, -1), FLOOD, 4500) for s in SIDES for d in SIDES] \
    + [('spot', (s_[0], s * s_[1], 11.2), (-s_[2], -s * .75, .75), WARM, 480) for s_ in ((27.2, 8.2, .55),) for s in SIDES] + [('spot', (31.0, s * 4.8, 13.2), (-1, 0, -.9), WARM, 700) for s in SIDES] + [('spot', (15.2, 0, 13.0), (-1, 0, -.8), WARM, 900)] \
    + [('point', (x, s * y, 9.5), None, WARM, 60) for x, y in ((8, 6.2), (16, 8.3), (24, 9.2), (32, 9.3), (38.2, 6.0)) for s in SIDES] + [('point', (x, s * 9.4, 8.6), None, WARM, 70) for x in (99.4, 105) for s in SIDES] + [('point', (102, s * 7.0, 12.2), None, WARM, 130) for s in SIDES] \
    + [('point', (100.9, 0, 13.6), None, WARM, 150), ('point', (42.4, -5.4, 7.6), None, WARM, 90), ('point', (149.2, 2.4, 9.6), None, WARM, 170), ('point', (149.2, -4.4, 9.6), None, WARM, 120), ('point', (86.6, -12.2, 7.4), None, WARM, 130)] \
    + [('point', (x, 0, 8.7), None, WARM, 60) for x in range(47, 95, 8)] + [('point', (x, s * 10.6, 7.6), None, WARM, 110) for x in (79.6,) for s in SIDES] + [('spot', (113.4, s * 5, 6.0), (-1, 0, 1.1), WARM, 330) for s in SIDES]
# an old ship, painted often and not lately: rust from the seams, the scuppers and the hawse, soot round the funnel
AGE = {'hull': (.40, .70, .48, .15), 'boot': (.45, .80, .62, .35), 'white': (.20, .70, .40, .04), 'deck': (.40, .95, .52, .25), 'teak': (.45, .85, .05, .10), 'grey': (.30, .80, .55, .15), 'black': (.35, .60, .30, .10), 'red': (.40, .60, .25, .12), 'glass': (.05, .25, 0, 0), 'frame': (.1, .5, .3, 0),
       'steel': (.1, .6, .45, 0), 'iron': (.1, .5, .75, 0), 'pipe': (.1, .55, .7, 0), 'cargo': (.35, .65, .60, .15), 'brass': (.2, .6, 0, 0), 'float': (.35, .6, .10, .10), 'wood': (.4, .6, 0, .15), 'gear': (.35, .75, .60, .15), 'dark': (.2, .5, .2, 0)}
ZH, EN = Y.ZH, '/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf'


def names(coll):
    """painted on her: the name on both bows and across the round of her stern, the mark on her funnel, the warning on the bridge."""
    pale, ink = K.material('Paint pale', (.74, .75, .71), .55), K.material('Paint ink', (.03, .03, .035), .55); wine = K.material('Paint red', DAY['red'][0], .5); warn = K.material('Paint warn', (.55, .02, .02), .5)
    side = lambda s, x0, z0: lambda u, v: H.at(H.u(x0 - s * u, z0 + v), z0 + v, s, .05)
    def stern(z0):
        def at(u, v):                                        # where along her the side stands |u| off the middle
            z = z0 + v; a, b = 0.0, .12
            for _ in range(24): m = (a + b) / 2; a, b = (a, m) if H.half(m, z) > abs(u) else (m, b)
            return V((H.x(b, z) - .07, -u, z))
        return at
    c, a, d = 22.9, 4.2, 2.45
    def funnel(s, z0):
        def at(u, v):
            z = z0 + v; k = 1 - .022 * (z - 11) + .012; t = -s * u / (a * k); return V((c + .02 * (z - 11) + a * k * t, s * d * k * math.sqrt(1 - t * t), z))
        return at
    zh = lambda text, h, w, place, m, n: K.letters(text, ZH, h, place, m, coll, n, weight=.016, width=w, solid=True); en = lambda text, h, w, place, m, n: K.letters(text, EN, h, place, m, coll, n, width=w)
    for s in SIDES:
        zh('香城之光', 1.25, 5.9, side(s, 154.2, 7.5), pale, f'Bow {s}'); en('LIGHT OF HEUNG SHING', .52, 8.0, side(s, 154.2, 6.3), pale, f'Bow line {s}'); zh('香', 1.6, 1.6, funnel(s, 14.95), wine, f'Funnel {s}')
        for x in (24, 88, 157):                              # draught marks
            for k in range(6): z = .45 + k * .62; K.solid(f'Mark {s}{x}{k}', (.30, .05, .2), H.at(H.u(x, z), z, s, .03), pale, coll)
    zh('香城之光', 1.05, 5.0, stern(7.9), ink, 'Stern'); en('HEUNG SHING', .6, 4.6, stern(6.85), ink, 'Stern line')
    front = lambda z0: lambda u, v: V((MF(u) + .05, u, z0 + v)); zh('不准吸煙', .8, 3.7, front(12.45), warn, 'Warning'); en('NO SMOKING', .42, 3.7, front(11.75), warn, 'Warning line')


def build(look="grey", _=None):
    K.reset_scene(40); coll = bpy.data.collections.new('Tanker'); bpy.context.scene.collection.children.link(coll); b = B.Batch()
    hull(b); aft(b); bridge(b); decks(b); forecastle(b)
    if look != 'grey': names(coll)
    B.finish(b, DAY, look, coll, LAMPS, [], age=.88, weed=(-.4, .5), panes=((1.0, .70, .38), .9), table=AGE, wet=('hull',))
    return coll


if __name__ == '__main__':
    c = (L / 2, 0, 8)
    B.run(build, 'tanker', L, 22, 25, {'port': ((0, 1, 0), 181, c, (2400, 480)), 'starboard': ((0, -1, 0), 181, c, (2400, 480)), 'bow': ((1, 0, 0), 36, c, (1000, 1000)), 'stern': ((-1, 0, 0), 36, c, (1000, 1000)), 'top': ((0, 0, 1), 181, (L / 2, 0, 0), (2400, 400)),
        **{f'a_{e}_{n}': ((.62 * d, .74 * s, .42), 156, (L / 2, 0, 4), (1600, 860)) for e, d in (('bow', 1), ('stern', -1)) for n, s in (('port', 1), ('starboard', -1))},
        'near': ((.55, -.70, .42), 50, (24, 0, 9), (1600, 1100)), 'house': ((.58, -.70, .40), 40, (105, 0, 10), (1600, 1100)), 'fore': ((.45, -.72, .52), 58, (150, 0, 7), (1600, 1100)), 'deck': ((.35, -.75, .55), 56, (68, 0, 6), (1600, 1100))}, HERE)
