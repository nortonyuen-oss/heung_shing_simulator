"""雙桅帆船 two-masted cruising ketch under sail, true to scale (metres).

python ketch.py [--look grey|day|night] [--out DIR] [--only view,view] [--samples 40] [--save]

Measured from one photograph taken from her starboard quarter: the camera was worked back from the horizon, her two masts,
the three pairs of spreaders, the corners of her transom and both her rails, with the guard rail (62 cm) for the scale and
the usual breadth of such boats (a quarter of the length) to steady it. It fits within a few pixels aloft and one along the
hull. Her length, about 18.5 m, is good to perhaps a metre; her port side, the deck forward and all under water are estimates."""
import math
import os
import random
import sys

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE]
import boat_kit as B
import boat_look as Y
from boat_kit import SIDES, V, K, lerp, table
from yacht import seat

L, TOP = 18.5, 18.6

DAY = {'hull': ((.82, .73, .54), .3), 'boot': ((.012, .03, .035), .5), 'stripe': ((.80, .79, .74), .4), 'white': ((.78, .76, .70), .35), 'roof': ((.70, .67, .60), .6), 'teak': ((.40, .19, .085), .6), 'cap': ((.26, .095, .032), .35), 'caulk': ((.06, .035, .025), .7),
       'glass': ((.012, .018, .022), .08), 'frame': ((.62, .60, .56), .3), 'canvas': ((.70, .55, .36), .85), 'clear': ((.30, .28, .24), .15), 'sail': ((.85, .80, .66), .85), 'tan': ((.62, .47, .30), .85), 'seam': ((.60, .56, .47), .85), 'spar': ((.72, .70, .64), .35), 'steel': ((.62, .63, .65), .22),
       'iron': ((.04, .04, .045), .45), 'wire': ((.10, .10, .11), .4), 'rope': ((.55, .50, .42), .9), 'line': ((.55, .50, .42), .9), 'cushion': ((.10, .16, .24), .85), 'dinghy': ((.62, .62, .60), .5), 'orange': ((.80, .20, .04), .5), 'float': ((.80, .80, .77), .5), 'flagred': ((.62, .03, .012), .7),
       'lamp': ((.9, .88, .8), .2), 'bulb': ((.9, .88, .8), .15), 'navred': ((.5, .01, .01), .2), 'navgreen': ((.01, .35, .08), .2)}

NOSE, REAR = 18.45, 1.0                                                                    # the ends of her rail; the transom slopes aft from it to the water
S = lambda x: (x - REAR) / (NOSE - REAR) * NOSE
W = lambda x: (x - 1.7) / (16.4 - 1.7) * NOSE
H = B.Hull(stern=[(-.95, 5.2), (-.4, 3.0), (0, 1.7), (.3, .85), (.6, .28), (.84, .02), (.90, .04), (1.57, 1.0)],
           stem=[(-.95, 12.5), (-.4, 15.0), (0, 16.4), (.12, 16.64), (.49, 17.13), (.93, 17.56), (1.56, 18.05), (2.05, 18.45)],
           rail=[(S(x), z) for x, z in ((1.0, 1.57), (4.5, 1.57), (8.8, 1.65), (13.2, 1.80), (16.2, 1.93), (18.45, 2.05))],
           top=[(S(x), y) for x, y in ((1.0, 1.14), (2.6, 1.70), (4.5, 2.11), (7, 2.31), (9, 2.34), (11.2, 2.10), (13.2, 1.67), (16.2, .86), (17.6, .40), (18.45, .05))],
           water=[(W(x), y) for x, y in ((1.7, .10), (4, 1.45), (7, 2.02), (9, 2.05), (12, 1.45), (14.8, .55), (16.4, .03))],
           bottom=[(0, .06), (6, .6), (9, .7), (13, .3), (18.45, .02)], flare=[(0, .40), (4, .62), (9, .74), (13, .58), (16.5, .42), (18.45, .3)], keel=-.95, boot=.10)
rail = lambda x: H.rail(S(max(x, REAR)))
deck = lambda x: rail(x) - .06
half = lambda x: H.top(S(x) / NOSE)
MAIN, MIZ = ((10.30, 0, 1.6), (10.42, 0, 18.25), .125, .085), ((5.10, 0, 1.4), (5.25, 0, 14.5), .095, .065)
# the sails: tack, clew, head; where the booms point, she runs with the wind on her port quarter
BOOM, BOOM2 = ((10.12, 0, 3.22), (4.75, -2.0, 3.56)), ((4.95, 0, 3.22), (1.55, -.75, 3.42))
STAY = ((19.72, 0, 2.45), (10.55, 0, 17.95)); INNER = ((14.25, 0, 2.05), (10.50, 0, 13.0))
# the trunk of her cabins: half its breadth, the height of its top; the cockpit is let into it
trunk = table([(1.9, .56), (3, .80), (5, 1.02), (7.5, 1.12), (9, 1.12), (11, 1.0), (12.6, .78), (13.5, .52)])
crown = table([(1.9, 2.16), (2.4, 2.18), (3.5, 2.12), (5.2, 2.07), (7.0, 2.02), (8.7, 2.05), (10.5, 2.02), (12.8, 2.14), (13.5, 2.02)])
WELL, SOLE = (5.35, 7.85), 1.25
BIMINI = (2.8, 6.9)


def along(f, x0, x1, side, out=0.0, n=60):
    P = []
    for x in np.linspace(x0, x1, n):
        z = f(x); u = H.u(x, z)
        if u <= 0: P = [H.at(0, z, side, out)]; continue
        P.append(H.at(min(u, 1), z, side, out))
        if u >= 1: break
    return [p for i, p in enumerate(P) if not i or (p - P[i - 1]).length > .03]


def hull(b):
    n = 96; us = [lerp(i / n, .5 - .5 * math.cos(math.pi * i / n), .7) for i in range(n + 1)]
    for mat, lo, hi, m in (('boot', lambda u: H.keel, lambda u: H.boot, 8), ('hull', lambda u: H.boot, H.zr, 16)):
        for s in SIDES: B.sheet(b, mat, [[H.at(u, z, s) for z in np.linspace(lo(u), hi(u), m)] for u in us], flip=s < 0)
        b.soft.add(mat)
        z = np.linspace(lo(1), hi(1), 14); B.sheet(b, mat, [[H.at(1, h, y / 2) for h in z] for y in range(-2, 3)], flip=True)
    z = np.linspace(-.9, .84, 14); B.sheet(b, 'hull', [[H.at(0, h, y / 5) for h in z] for y in range(-5, 6)])
    z = np.linspace(.84, 1.56, 10); B.sheet(b, 'white', [[H.at(0, h, y / 5) for h in z] for y in range(-5, 6)]); b.soft.add('white')
    for s in SIDES:
        b.tube('stripe', [p for p in along(lambda x: .15, 1.2, 16.6, s, .004)], .028, 6)
        B.sweep(b, 'cap', H.edge(s, 0, NOSE, .015, -.03), .13, .07); B.sweep(b, 'cap', [H.at(H.u(p.x, p.z - .10), p.z - .10, s, .015) for p in H.edge(s, 0, NOSE - .4, 0, 0)], .05, .10)
    B.sweep(b, 'cap', [H.at(0, 1.57, y) + V((0, 0, .015)) for y in np.linspace(-1, 1, 9)], .12, .07)
    # two steps down her sloping transom, teak on them, and a hand rail
    out = V((-.72, 0, .70)).normalized()
    pad = lambda y, z, d: V((H.stern(z), y, z)) + out * d
    for z0, z1, y0, y1 in ((1.06, 1.26, -.52, .25), (1.31, 1.54, -.52, .06)): b.plate('teak', [pad(y0, z0, .012), pad(y0, z1, .012), pad(y1, z1, .012), pad(y1, z0, .012)][::-1], out * .02)
    b.tube('steel', [pad(-.80, 1.12, 0), pad(-.82, 1.22, .16), V((1.0, -.90, 2.28)), V((1.12, -.92, 2.40)), V((1.28, -.93, 2.33)), V((1.32, -.95, 1.55))], .016, 8)
    for y in (-.60, .40): b.tube('steel', [pad(y, .92, .0), pad(y, .95, .08), pad(y - .10, 1.10, .10), pad(y - .10, 1.13, 0)], .012, 6)
    # fin, skeg and rudder
    for x0, x1, x2, x3, z, w, m in ((6.4, 9.6, 9.0, 7.0, -2.35, .20, 'boot'), (3.0, 4.2, 4.0, 3.2, -1.9, .10, 'boot')): b.plate(m, [(x0, -w / 2, -.6), (x3, -w / 2, z), (x2, -w / 2, z), (x1, -w / 2, -.6)], (0, w, 0))
    H.deck(b, 'teak', 1.02, 18.2, deck, .06, 60)
    for s in SIDES:
        for k in range(1, 6): b.tube('caulk', [V((x, s * max(.02, half(x) - .06 - k * .13), deck(x) + .014)) for x in np.linspace(1.3, 16.0 - k * .9, 40)], .005, 4, caps=False)
    # the bowsprit, a plank between two rails, her anchor on it
    b.plate('teak', [(17.6, -.30, 2.02), (19.75, -.12, 2.14), (19.75, .12, 2.14), (17.6, .30, 2.02)], (0, 0, .06)); b.tube('spar', [(17.4, 0, 1.98), (19.85, 0, 2.12)], .06, 10); b.tube('wire', [(19.7, 0, 2.10), (17.2, 0, .55)], .012, 5)
    b.tube('steel', [(19.55, -.10, 2.10), (18.75, -.12, 1.80)], .03, 8); b.plate('steel', [(19.3, -.36, 1.86), (18.85, -.14, 1.94), (18.85, -.10, 1.72)], (.02, .01, .02)); b.plate('steel', [(19.3, .12, 1.86), (18.85, -.10, 1.94), (18.85, -.14, 1.72)], (.02, .01, .02))


def trunks(b):
    def rows(x0, x1, n): return [[V((x, y * trunk(x), h)) for y, h in ((-1.05, deck(x)), (-.97, crown(x) - .06), (-.90, crown(x)), (-.45, crown(x) + .035), (0, crown(x) + .05), (.45, crown(x) + .035), (.90, crown(x)), (.97, crown(x) - .06), (1.05, deck(x)))] for x in np.linspace(x0, x1, n)]
    for x0, x1, n in ((1.9, WELL[0], 12), (WELL[1], 13.5, 18)):
        R = rows(x0, x1, n); B.sheet(b, 'white', [r[:3] for r in R], flip=True); B.sheet(b, 'roof', [r[2:7] for r in R], flip=True); B.sheet(b, 'white', [r[6:] for r in R], flip=True)
        for r, turn in ((R[0], False), (R[-1], True)): B.sheet(b, 'white', [[V((p.x, p.y, deck(p.x) - .02)) for p in r], r], flip=turn)
    b.soft.add('roof')
    # the sloped after face with its hatch, the cockpit let in amidships
    b.plate('glass', [(1.885, -.46, 1.80), (1.885, -.46, 2.06), (1.885, -.04, 2.06), (1.885, -.04, 1.80)], (-.012, 0, 0))
    x0, x1 = WELL; R = rows(x0, x1, 8); inn = lambda x: trunk(x) - .20
    B.sheet(b, 'white', [r[:3] for r in R], flip=True); B.sheet(b, 'white', [r[6:] for r in R], flip=True)
    for s in SIDES:
        xs = np.linspace(x0, x1, 8); B.sheet(b, 'teak', [[V((x, s * trunk(x) * .90, crown(x))), V((x, s * inn(x), crown(x)))] for x in xs], flip=s < 0); B.sheet(b, 'white', [[V((x, s * inn(x), crown(x))), V((x, s * inn(x), SOLE))] for x in xs], flip=s < 0)
        seat(b, 'cushion', [(x0 + .5, s * .67 - .18), (x1 - .1, s * .67 - .18), (x1 - .1, s * .67 + .18), (x0 + .5, s * .67 + .18)], 1.62, 1.74)
        b.box('white', (x0 + .5, min(s * .52, s * .86), SOLE), (x1 - .1, max(s * .52, s * .86), 1.62))
    b.box('teak', (x0, -.95, SOLE - .04), (x1, .95, SOLE)); B.sheet(b, 'white', [[V((x0, y, z)) for z in (SOLE, crown(x0))] for y in (-.95, .95)], flip=True); B.sheet(b, 'white', [[V((x1, y, z)) for z in (SOLE, crown(x1))] for y in (-.95, .95)])
    b.box('white', (5.75, -.16, SOLE), (5.98, .16, 2.12)); b.tube('steel', [(6.06, .42 * math.cos(t), 2.12 + .42 * math.sin(t)) for t in np.linspace(0, 6.284, 29)], .016, 6)
    for k in range(6): t = math.pi * k / 3; b.tube('steel', [(6.06, 0, 2.12), (6.06, .42 * math.cos(t), 2.12 + .42 * math.sin(t))], .009, 4)
    b.box('teak', (6.6, -.32, 1.85), (7.35, .32, 1.90)); b.box('white', (6.9, -.06, SOLE), (7.05, .06, 1.85)); b.box('iron', (x1 - .02, -.42, 1.35), (x1 + .0, .30, 2.15))
    for s in SIDES:
        for x, w, h in ((2.75, .42, .15), (3.75, .42, .15), (4.75, .36, .15), (8.6, .42, .16), (9.6, .42, .16), (10.6, .36, .15), (11.6, .30, .14)):
            z = lerp(deck(x), crown(x), .56); y = lambda q, h_: V((q, s * trunk(q) * lerp(1.05, .97, (h_ - deck(q)) / (crown(q) - .06 - deck(q))) + s * .008, h_)); P = lambda k: [y(x + dx * k, z + dz * k) for dx, dz in ((-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2))]
            for k, m, o in ((1.0, 'glass', .012), (1.18, 'frame', .004)): q = [p + V((0, s * o, 0)) for p in P(k)]; b.poly(m, q[::-1] if s > 0 else q)
        B.sweep(b, 'teak', [V((x, s * trunk(x) * .80, crown(x) + .10)) for x in np.linspace(8.6, 12.2, 16)], .035, .04); [b.box('teak', (x - .04, s * trunk(x) * .80 - .02, crown(x)), (x + .04, s * trunk(x) * .80 + .02, crown(x) + .09)) for x in np.linspace(8.7, 12.1, 5)]
    for x, w in ((3.6, .30), (8.9, .28), (12.75, .30)): b.box('steel', (x - w, -w, crown(x) + .03), (x + w, w, crown(x) + .075)); b.box('glass', (x - w + .05, -w + .05, crown(x) + .07), (x + w - .05, w - .05, crown(x) + .085))


def canvas(b):
    """the awning over the cockpit and the spray hood before it, on bent tubes."""
    top = table([(2.8, 3.07), (4.3, 3.04), (6.0, 2.90), (6.9, 2.80)]); w = table([(2.8, .78), (4, .92), (5.5, 1.08), (6.9, 1.14)])
    fold = lambda x, v: V((x, v * w(x), top(x) - lerp(.14, .20, (x - 2.8) / 4.1) * abs(v) ** 3.2)); vs = np.linspace(-1, 1, 17)
    A = [[fold(x, v) for v in vs] for x in np.linspace(*BIMINI, 18)]; front = [(6.9, 2.80, 1.14, .20), (7.35, 2.70, 1.14, .22), (7.65, 2.56, 1.12, .20), (8.45, crown(8.45) + .02, 1.04, .02)]
    C = [[V((x, v * h, z - d * abs(v) ** 3.2)) for v in vs] for x, z, h, d in front[:2]]; G = [[V((x, v * h, z - d * abs(v) ** 3.2)) for v in vs] for x, z, h, d in front[1:]]
    for R, m in ((A, 'canvas'), (C, 'canvas'), (G, 'clear')): B.sheet(b, m, R, flip=True); B.sheet(b, m, [[p - V((0, 0, .02)) for p in r] for r in R]); b.soft.add(m)
    for r in (G[0], G[1], G[-1]): b.tube('canvas', r, .022, 6)
    for k in (0, 5, 11, 16): b.tube('canvas', [r[k] for r in G], .018, 6)
    for s in SIDES:
        k = 0 if s < 0 else -1; b.tube('canvas', [r[k] for r in A + C], .025, 6)
        # clear side of the hood
        q = [G[0][k], G[1][k], V((8.1, s * 1.06, crown(8.1) + .02)), V((7.25, s * 1.06, crown(7.25) + .02)), C[0][k]]; b.poly('clear', q if s > 0 else q[::-1]); b.poly('clear', [p - V((0, s * .01, 0)) for p in (q[::-1] if s > 0 else q)]); b.tube('canvas', [C[0][k], q[3]], .025, 6)
        for x, d in ((2.85, .25), (4.2, -.35), (5.6, .1)): p = fold(x, s); b.tube('steel', [p, V((x + d, s * (trunk(x + d) * .98), crown(x + d)))], .014, 6)
        b.tube('steel', [fold(4.2, v) - V((0, 0, .03)) for v in vs], .014, 6) if s > 0 else None


def cloth(b, mat, tack, clew, head, belly, hollow=.0, roach=.0, seams=9, mast=None, seed=0, n=40, m=22):
    """a three-cornered sail; belly: how far the wind carries its middle, and which way (a vector); seams run across it."""
    T, C, D, w = V(tack), V(clew), V(head), V(belly)

    def at(s, t):                                                                         # s: from the luff aft; t: from the foot up
        a, c = T.lerp(D, t), C.lerp(D, t); p = a.lerp(c, s); back = (c - a) * s
        p += (C - T).normalized() * roach * math.sin(math.pi * t) * s * s
        f = math.sin(math.pi * min(1, s ** .75)) * (1 - t) ** .8 * min(1, .35 + 3 * t); p += w * f
        return p + w.normalized() * .02 * math.sin(11 * s + 7 * t + seed) * (1 - t) + V((0, 0, -hollow * math.sin(math.pi * s) * (1 - t) ** 6))
    grid = [[at(s, t) for t in np.linspace(0, .995, n + 1)] for s in np.linspace(0, 1, m + 1)]; o = w.normalized() * .010
    B.sheet(b, mat, grid); B.sheet(b, mat, [[p + o for p in r] for r in grid], flip=True); b.soft.add(mat)
    for k in range(1, seams):
        t = (k / seams) ** 1.08
        for d in (-.004, .014): b.tube('seam', [at(s, min(.99, t + .02 * math.sin(math.pi * s))) + w.normalized() * d for s in np.linspace(.01, .99, 13)], .007, 4, caps=False)
    for P in ([at(1, t) for t in np.linspace(0, .99, 24)], [at(s, 0) for s in np.linspace(0, 1, 16)]): b.tube('seam', P, .012, 5)
    return at


def masts(b):
    for a, c, r0, r1 in (MAIN, MIZ):
        a, c = V(a), V(c); b.tube('spar', [a, a.lerp(c, .7), c], [r0, r0, r1], 14, flat=1.0); b.box('iron', tuple(c + V((-.14, -.05, -.05))), tuple(c + V((.16, .05, .05)))); b.lathe('white', a.x, 0, [(r0 * 1.7, crown(a.x) + .0), (r0 * 1.6, crown(a.x) + .12), (r0, crown(a.x) + .20)], 14)
    on = lambda M, z: V(M[0]).lerp(V(M[1]), (z - M[0][2]) / (M[1][2] - M[0][2]))
    SPREAD = ((MAIN, 8.34, 1.79), (MAIN, 13.83, 1.03), (MIZ, 8.69, 1.24)); tips = {}
    for i, (M, z, h) in enumerate(SPREAD):
        for s in SIDES: q = on(M, z) + V((-.10, s * h, .06)); b.tube('spar', [on(M, z), q], [.035, .022], 8); tips[i, s] = q
    # shrouds, stays, the wire from mast to mast, the after stays of the mizzen
    r = .010; plate = lambda x, s: V((x, s * (half(x) - .02), rail(x) + .04))
    for s in SIDES:
        top, mid, low = on(MAIN, 18.0), on(MAIN, 13.7), on(MAIN, 8.2)
        for P in ([top, tips[1, s], tips[0, s], plate(10.2, s)], [mid, tips[0, s], plate(10.0, s)], [low, plate(11.1, s)], [low, plate(9.3, s)], [on(MIZ, 14.2), tips[2, s], plate(5.0, s)], [on(MIZ, 8.5), plate(5.8, s)], [on(MIZ, 8.5), plate(4.2, s)], [on(MIZ, 14.3), plate(1.35, s)]):
            for p, q in zip(P, P[1:]): b.tube('wire', [p, q], r, 5)
        for x in (10.2, 10.0, 11.1, 9.3, 5.0, 5.8, 4.2): p = plate(x, s); b.tube('steel', [p - V((0, 0, .04)), p + V((0, 0, .32))], .020, 6)
    b.tube('wire', [STAY[0], STAY[1]], r, 5); b.tube('wire', [INNER[0], INNER[1]], r, 5); b.tube('wire', [on(MAIN, 18.15), on(MIZ, 14.4)], r, 5)
    for p in (STAY[0], INNER[0]): q = V(p); b.tube('steel', [q, q + V((0, 0, .18))], .08, 10)
    # booms, their lifts and sheets
    for (a, c), rr in ((BOOM, .085), (BOOM2, .06)):
        a, c = V(a), V(c); b.tube('spar', [a, c], rr, 12); b.tube('iron', [a, a.lerp(c, .02)], rr * 1.1, 10); b.tube('iron', [c.lerp(a, .02), c], rr * 1.1, 10)
    c = V(BOOM[1]); p = V(BOOM[0]).lerp(c, .55); B.rope(b, p, (7.7, -1.2, crown(7.7) + .05), r=.010); B.rope(b, p + V((.1, 0, 0)), (7.9, .3, crown(7.9) + .30), r=.010); B.block(b, p - V((0, 0, .14)), .06); b.tube('steel', [V(BOOM[0]).lerp(c, .22) - V((0, 0, .06)), (10.2, 0, 2.45)], .03, 8)
    c = V(BOOM2[1]); B.rope(b, c, (1.25, -.35, 1.75), r=.010); B.rope(b, c, (1.25, .35, 1.75), r=.010); B.block(b, c - V((0, 0, .12)), .05); B.rope(b, c, on(MIZ, 14.2), r=.006)
    # the staysail's own little boom
    b.tube('spar', [(14.15, 0, 2.92), (10.75, -.55, 3.05)], .045, 10); b.tube('spar', [(14.2, 0, 2.05), (14.15, 0, 2.95)], .05, 10); B.rope(b, (10.9, -.52, 3.02), (11.0, 0, crown(11) + .05), r=.008)
    # up the masts: lights, radar, the wind generator, aerials
    b.tube('wire', [on(MAIN, 18.2) + V((-.10, 0, 0)), on(MAIN, 18.2) + V((-.12, 0, 1.35))], .008, 5); q = on(MAIN, 18.3); b.tube('iron', [q, q + V((.42, 0, .10))], .010, 5); b.ball('lamp', q + V((0, 0, .08)), .05, 8, 6); b.ball('lamp', on(MAIN, 11.5) + V((.17, 0, 0)), .05, 8, 6)
    q = on(MIZ, 8.98) + V((.20, 0, 0)); b.box('iron', tuple(q + V((-.14, -.05, -.10))), tuple(q + V((.10, .05, -.06)))); b.lathe('float', q.x + .18, 0, [(.20, q.z - .08), (.25, q.z - .02), (.25, q.z + .10), (.18, q.z + .16), (0, q.z + .17)], 18)
    q = on(MIZ, 8.3) + V((.14, 0, 0)); b.tube('iron', [q, q - V((0, 0, .55))], .055, 8)
    q = V(MIZ[1]); g = q + V((0, 0, .85)); b.tube('iron', [q, g], .022, 8); b.tube('float', [g + V((-.10, 0, .04)), g + V((.26, 0, .04))], [.07, .04], 10); b.plate('float', [g + V((.26, 0, .02)), g + V((.42, 0, .0)), g + V((.42, 0, .20)), g + V((.30, 0, .18))], (0, .01, 0))
    for k in range(3): t = 2 * math.pi * k / 3 + .5; e = V((0, math.cos(t), math.sin(t))); n = V((0, -math.sin(t), math.cos(t))); c = g + V((-.12, 0, .04)); b.plate('float', [c + e * .06 - n * .035, c + e * .56 - n * .012, c + e * .56 + n * .012, c + e * .06 + n * .035], (-.012, 0, 0))


def sails(b):
    a, c = BOOM; up = V((0, 0, .13)); wind = V((.28, -.96, 0))                              # it blows from her port quarter and carries them out to starboard and forward
    cloth(b, 'sail', V(a) + up + V((.06, 0, 0)), V(c) + up + V((.12, 0, 0)), (10.30, -.10, 17.85), wind * .85, .06, .45, 11, seed=1)
    a, c = BOOM2; cloth(b, 'sail', V(a) + up + V((.04, 0, 0)), V(c) + up + V((.10, 0, 0)), (5.14, -.07, 13.95), wind * .50, .05, .25, 9, seed=3)
    lift = lambda t: V(STAY[0]).lerp(V(STAY[1]), t)
    cl = V((12.6, -1.75, 3.55)); cloth(b, 'sail', lift(.035), cl, lift(.975), V((.45, -.90, 0)) * 1.25, .30, -.10, 10, seed=5)
    lift = lambda t: V(INNER[0]).lerp(V(INNER[1]), t); cloth(b, 'tan', lift(.095), (10.95, -.52, 3.15), lift(.96), V((.35, -.93, 0)) * .55, .05, -.05, 8, seed=7)
    for x, y in ((9.2, -1.9),): B.rope(b, cl, (x, y, rail(x) + .10), r=.010); B.rope(b, cl, (11.5, 1.6, rail(11.5) + .10), .15, .008)


def gear(b):
    ends = []
    XS = (1.35, 2.9, 4.5, 5.85, 7.2, 8.9, 10.4, 12.0, 14.0, 15.4, 16.6)
    for s in SIDES:
        g = lambda x, h: V((x, s * (half(x) - .06), rail(x) + h))
        for x in XS: b.tube('steel', [g(x, 0), g(x, .62)], .012, 6)
        for h, r in ((.62, .007), (.33, .006)): b.tube('steel', [g(x, h) for x in np.linspace(1.35, 16.6, 50)], r, 5)
        # the pulpit out to the end of the bowsprit; the pushpit
        for h in (.62, .33): b.tube('steel', [g(16.6, h), V((18.4, s * .30, 2.05 + h)), V((19.6, s * .12, 2.16 + h)), V((19.75, 0, 2.16 + h))], .014, 7)
        for x, y, z in ((18.4, .30, 2.05), (19.6, .12, 2.14)): b.tube('steel', [(x, s * min(y, .12 if x > 19 else .22), z), (x, s * y, z + .62)], .013, 6)
        for h in (.62, .33): b.tube('steel', [g(1.35, h), V((1.08, s * .95, 1.60 + h)), V((1.06, s * .45, 1.60 + h))], .014, 7)
        b.tube('steel', [(1.06, s * .45, 1.58), (1.06, s * .45, 2.22)], .013, 6)
        for x in (1.7, 6.6, 12.9, 17.0): p = g(x, .06); b.tube('steel', [p - V((.13, 0, 0)), p + V((.13, 0, 0))], .016, 6)
        for x in (7.4, 8.2): b.lathe('steel', x, s * trunk(x) * .83, [(.09, crown(x)), (.07, crown(x) + .08), (.085, crown(x) + .15), (0, crown(x) + .16)], 12)
        q = V((16.5, s * (half(16.5) - .03), rail(16.5) + .40)); b.ball('navred' if s > 0 else 'navgreen', q, .045, 8, 6)
    # a teak ladder lashed along her starboard guard rail, the ring buoy on its post, the ensign to port
    y = lambda x: -(half(x) - .10)
    for h in (.16, .40): B.sweep(b, 'cap', [V((x, y(x), rail(x) + h)) for x in np.linspace(1.98, 3.7, 10)], .03, .07)
    for x in np.linspace(2.02, 3.66, 7): b.box('cap', (x - .035, y(x) - .03, rail(x) + .08), (x + .035, y(x) + .03, rail(x) + .50))
    x = 1.89; b.box('cap', (x - .04, y(x) - .03, rail(x)), (x + .04, y(x) + .03, rail(x) + .50)); [b.tube('float', [(x - .02 + .10 * math.cos(w), y(x) + .19 * math.cos(w), rail(x) + .74 + .25 * math.sin(w)) for w in np.linspace(-1.2, 4.34, 22)], .065, 10)]
    a, c = V((.98, .84, 1.62)), V((.66, .84, 3.14)); b.tube('teak', [a, c], [.02, .013], 8); d = (a - c).normalized()
    R = [[c + d * (.05 + .62 * t) + V((.30 * u + .06 * math.sin(4.5 * u), -.66 * u, -.30 * u * u - .06 * t * u)) for t in np.linspace(0, 1, 5)] for u in np.linspace(0, 1, 14)]; B.sheet(b, 'flagred', R); B.sheet(b, 'flagred', [[p + V((0, .004, 0)) for p in r] for r in R], flip=True)
    for o, f in ((-.006, False), (.010, True)):
        for k in range(5):
            t0 = 2 * math.pi * k / 5 + .3; P = [(.5 + (r * math.cos(t0) - q * math.sin(t0)) / .75, .5 + (r * math.sin(t0) + q * math.cos(t0)) / .62) for r, q in ((0, 0), (.10, -.045), (.17, 0), (.10, .05))]
            pts = [c + d * (.05 + .62 * t) + V((.30 * u + .06 * math.sin(4.5 * u), -.66 * u + o, -.30 * u * u - .06 * t * u)) for u, t in P]; b.poly('white', pts[::-1] if f else pts)
    # aerials on a pole at the port quarter; the dinghy bottom up before the mast; windlass, coils
    b.tube('steel', [(1.30, .98, 1.6), (1.30, .98, 3.45)], .02, 8); b.lathe('float', 1.30, .98, [(.13, 3.45), (.15, 3.50), (.15, 3.68), (.10, 3.78), (0, 3.80)], 14); b.tube('steel', [(1.3, .98, 3.0), (1.3, .60, 3.0)], .014, 6); b.ball('float', (1.3, .58, 3.05), .10, 10, 7)
    z = crown(12); rows = [[V((lerp(11.0, 13.2, t), v * .62 * (1 - .75 * max(0, (t - .45) / .55) ** 2.2), z + .06 + (.44 - .10 * t) * (1 - abs(v) ** 2.6))) for v in np.linspace(-1, 1, 13)] for t in np.linspace(0, 1, 14)]
    B.sheet(b, 'dinghy', rows, flip=True); b.soft.add('dinghy'); B.sheet(b, 'dinghy', [[V((p.x, p.y, z + .04)) for p in rows[0]], rows[0]]); b.tube('dinghy', [r[0] for r in rows] + [r[-1] for r in rows[::-1]], .035, 7)
    for x in (11.5, 12.5): b.tube('rope', [p + V((0, 0, .012)) for p in rows[round((x - 11) / 2.2 * 13)]], .012, 5)
    b.lathe('steel', 16.0, 0, [(.14, deck(16)), (.14, deck(16) + .16), (.09, deck(16) + .22), (.12, deck(16) + .34), (0, deck(16) + .36)], 14); b.box('white', (15.6, -.25, deck(15.6)), (15.85, .25, deck(15.8) + .22))
    b.tube('spar', [(9.0, -1.72, rail(9) + .20), (13.0, -1.52, rail(13) + .20)], .045, 10)
    for x, y in ((14.6, .5), (9.9, .9), (2.5, .5)): B.coil(b, x, y, (crown(x) if x < 13.5 else deck(x)) + .04, .20, 3, .018)


LAMPS = [('point', (x, y, 2.50), None, Y.WARM, 8) for x in (5.6, 6.7) for y in (-.6, .6)] + [('point', (3.4, 0, 2.75), None, Y.WARM, 5), ('point', (1.4, 0, 2.2), None, Y.WARM, 6)] \
    + [('spot', a, d, Y.WARM, w) for a, d, w in (((9.2, -.6, 2.35), (-1.2, -1.4, 6), 90), ((14.6, -.6, 2.35), (-2.0, -.7, 5.5), 80), ((3.6, -.6, 2.35), (.2, -.2, 5), 45),          # her sails lit from the deck, on both their faces
        ((8.6, -3.0, 2.2), (-1.0, 1.0, 5.5), 110), ((15.4, -3.8, 1.6), (-1.9, 1.7, 5.2), 125), ((3.6, -2.3, 2.2), (.1, .9, 5), 60))] \
    + [('point', (16.9, .55, 2.35), None, (1.0, .04, .02), 2), ('point', (16.9, -.55, 2.35), None, (.03, 1.0, .25), 1.6)]

# looked after but lived in: sails and awning greyed by the sun, a little salt in the corners, a brown line at the water
AGE = {'hull': (.6, 1.3, .3, 0), 'boot': (2.0, 3.0, .2, .4), 'white': (.4, 1.1, .2, 0), 'roof': (.7, 2.2, .1, 0), 'teak': (2.0, 2.6, 0, 0), 'cap': (1.2, 1.6, 0, .4), 'sail': (.8, 1.2, 0, 0), 'tan': (1.4, 1.4, 0, 0), 'canvas': (1.6, 1.8, 0, 0), 'clear': (.4, 1.0, 0, 0), 'spar': (.5, 1.2, .3, 0),
       'steel': (.3, 1.0, .6, 0), 'iron': (.5, 2.0, 1.0, 0), 'glass': (.2, .6, 0, 0), 'dinghy': (1.2, 2.0, 0, 0), 'cushion': (1.2, 1.4, 0, 0), 'float': (1.0, 1.8, 0, 0), 'flagred': (.8, .9, 0, 0), 'rope': (1.0, 2.0, 0, 0)}


def names():
    quarter = lambda s: lambda u, v: H.at(H.u((1.80 if s > 0 else 1.14) - s * u, 1.325 + v), 1.325 + v, s, .006)
    aft = lambda y, z: lambda u, v: V((H.stern(z + v * .8) - .012, y - u, z + v * .8))
    return [('141550', .125, 'slate', [quarter(1), quarter(-1)]), ('海風', .15, 'slate', [aft(.62, 1.38)]), ('SEA BREEZE', .072, 'slate', [aft(.70, 1.262)])]


def build(look='grey', pose='port'):
    K.reset_scene(40); coll = bpy.data.collections.new('Ketch'); bpy.context.scene.collection.children.link(coll); b = B.Batch()
    hull(b); trunks(b); canvas(b); masts(b); sails(b); gear(b)
    B.finish(b, DAY, look, coll, LAMPS, names(), age=.21, weed=(.0, .14), panes=((1.0, .66, .34), .60), table=AGE)
    return coll


if __name__ == '__main__':
    B.run(build, 'ketch', L, 4.7, TOP, {'port': ((0, 1, 0), 22.6, (10.1, 0, 8.6), (2400, 2490)), 'starboard': ((0, -1, 0), 22.6, (10.1, 0, 8.6), (2400, 2490)), 'bow': ((1, 0, 0), 23.45, (9, 0, 8.6), (1000, 2490)), 'stern': ((-1, 0, 0), 23.45, (9, 0, 8.6), (1000, 2490)),
        'top': ((0, 0, 1), 22.6, (10.1, 0, 0), (2400, 960)), **{f'a_{e}_{n}': ((.75 * d, .62 * s, .42), 25, (9.6, 0, 8.6), (1300, 1300)) for e, d in (('bow', 1), ('stern', -1)) for n, s in (('port', 1), ('starboard', -1))},
        'near': ((-.62, -.72, .40), 13, (6.5, 0, 3.0), (1600, 1100)), 'fore': ((.70, -.62, .42), 12, (14.0, 0, 2.6), (1600, 1100))}, HERE)
