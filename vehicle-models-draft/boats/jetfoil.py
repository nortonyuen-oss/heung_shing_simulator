"""噴射水翼船 jetfoil: the 27 m waterjet hydrofoil of the Hong Kong - Macau run, true to scale (metres).

python jetfoil.py [--look grey|day|night] [--pose port|fly] [--out DIR] [--only view,view] [--samples 40] [--save]

port: afloat on her hull, as she lies at the pier; fly: up on her foils. Only the water moves: the foils are down in both.
Measured from four photographs (both sides, her port quarter, her stern) whose cameras were worked back together, to four
pixels, from what she has on both sides alike and her published length (27.36 m, foils down). Her beam then came out at 8.7 m
over the guards and her depth at 2.6 m (published: 8.53 m moulded, 2.59 m). The roof from above, the foredeck and all under water are estimates.

Heights below are above the foot of her transom; build() moves them to stand on the water."""
import math
import os
import sys

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE]
import boat_kit as B
import boat_look as Y
from boat_kit import SIDES, V, K, lerp, table

L, BEAM = 27.4, 8.53
WATER = {'port': .75, 'fly': -2.45}                       # where the water stands against her
TOP = 14.4                                                # her highest aerial over the water, on her foils
FIT = 1.019                                               # what brings the lengths below to her published one

DAY = {'hull': ((.62, .022, .014), .28), 'boot': ((.010, .012, .018), .34), 'white': ((.80, .80, .78), .28), 'black': ((.013, .016, .024), .30), 'roof': ((.56, .022, .015), .42), 'deck': ((.20, .21, .22), .8), 'grip': ((.25, .10, .09), .85),
       'panel': ((.50, .52, .53), .45), 'louvre': ((.006, .007, .008), .6), 'glass': ((.030, .034, .040), .08), 'frame': ((.020, .022, .028), .4), 'recess': ((.010, .011, .013), .8), 'rib': ((.50, .018, .012), .4), 'steel': ((.42, .43, .43), .38), 'foil': ((.34, .33, .30), .42),
       'iron': ((.03, .032, .036), .5), 'wire': ((.45, .45, .45), .4), 'pipe': ((.78, .78, .76), .3), 'rope': ((.58, .52, .40), .9), 'float': ((.80, .10, .02), .45), 'raft': ((.78, .78, .75), .35), 'lamp': ((.9, .88, .8), .2), 'bulb': ((.9, .88, .8), .15), 'amber': ((.85, .32, .03), .3),
       'navred': ((.5, .01, .01), .2), 'navgreen': ((.01, .35, .08), .2), 'flagred': ((.62, .03, .012), .7)}

lin = lambda P: (lambda x, X=[p[0] for p in P], Z=[p[1] for p in P]: float(np.interp(x, X, Z)))
# ── her hull: keel, chine, guard and gunwale against x ──
TIP = 26.85
KEEL = lin([(.8, 0), (4.4, 0), (4.9, -.88), (6, -1.02), (9, -1.20), (12, -1.27), (18, -1.24), (20.5, -1.08), (21.8, -.85), (22.7, -.58), (23.2, -.22), (23.47, .15), (24.57, .64), (25.6, 1.35), (26.4, 2.0), (TIP, 2.36)])
SLOT = lin([(23.5, 0), (24.0, .34), (24.6, .56), (TIP, .60)])                               # the bow is open: the forward strut swings up into it
CHZ = lin([(.8, .02), (4.4, .02), (4.9, -.80), (6, -.90), (12, -1.06), (17, -1.0), (20, -.72), (22.5, -.05), (24.5, .95), (25.8, 1.70), (TIP, 2.39)])
CHY = table([(.8, 3.93), (8, 3.82), (14, 3.70), (17, 3.38), (19.5, 2.78), (21.5, 2.05), (23, 1.60), (24.5, 1.42), (26, 1.22), (TIP, .72)])
GZ = lin([(.8, 1.27), (17, 1.40), (20.5, 1.58), (23, 1.80), (25, 2.04), (TIP, 2.45)])         # the steel guard along her side
GY = table([(.8, 4.17), (4.6, 4.25), (15, 4.27), (18, 4.22), (20, 4.05), (22, 3.65), (24, 2.95), (25.4, 2.18), (26.3, 1.45), (TIP, .76)])
DZ = lin([(19.45, 2.42), (TIP, 2.51)])
DY = table([(17, 4.30), (19.45, 4.41), (21, 4.36), (22.5, 4.12), (24, 3.55), (25, 2.98), (25.6, 2.50), (26.07, 2.0), (26.5, 1.45), (26.72, 1.08), (TIP, .78)])
RB = lin([(.8, .10), (6, .12), (12, .16), (15.2, .23), (19.1, .62), (22.2, 1.20), (24, 1.62), (25.3, 1.97), (26.2, 2.18), (TIP, 2.40)])   # red above, black below
STEP = 19.45                                              # forward of here the side stands up to the foredeck


def half(x, z):
    """half breadth of the hull at x and height z."""
    q = [(KEEL(x), SLOT(x)), (max(CHZ(x), KEEL(x) + .01), max(CHY(x), SLOT(x) + .01)), (max(GZ(x), CHZ(x) + .05), GY(x)), (max(DZ(x), GZ(x) + .05), DY(x))]
    return float(np.interp(z, [p[0] for p in q], [p[1] for p in q]))


side = lambda x, z, s=1, out=0.0: V((x, s * (half(x, z) + out), z))
# the lower and the upper house lean in a little
LOWY = lambda z: lerp(4.20, 3.93, (z - 1.95) / 1.9)
UPY = lambda z: lerp(3.50, 3.05, (z - 3.95) / 1.80)
low = lambda x, z, s=1, out=0.0: V((x, s * (LOWY(z) + out), z))
up = lambda x, z, s=1, out=0.0: V((x, s * (UPY(z) - .26 * max(0, (x - 16.4) / 3.2) * min(1, (z - 3.9) / 2) + out), z))
LTOP = lin([(4.6, 3.84), (17.65, 4.00)])                  # the lower house's roof, the balcony's floor
STRIPE = lin([(3.9, 5.72), (12, 5.83), (19.6, 6.02)])     # the foot of the white line under her roof
SILL = lin([(3.9, 4.68), (19.6, 4.84)])


def strip(b, mat, x0, x1, lo, hi, surf, out=.0, n=40, m=1):
    """what lies on her side between two lines."""
    f, g = (h if callable(h) else (lambda x, h=h: h) for h in (lo, hi))
    for s in SIDES: B.sheet(b, mat, [[surf(x, lerp(f(x), g(x), j / m), s, out) for j in range(m + 1)] for x in np.linspace(x0, x1, n + 1)], flip=s < 0)


def pane(b, x0, x1, z0, z1, surf, f=.045, r=.12):
    """one window with rounded corners in a dark frame."""
    def ring(d, out, s):
        P = []; q = r + d
        for cx, cz, a0 in ((x1 - r, z1(x1) - r, 0), (x0 + r, z1(x0) - r, 90), (x0 + r, z0(x0) + r, 180), (x1 - r, z0(x1) + r, 270)):
            for k in range(5): a = math.radians(a0 + 22.5 * k); P.append(surf(cx + q * math.cos(a), cz + q * math.sin(a), s, out))
        return P
    for s in SIDES:
        g = ring(0, .012, s); o, i = ring(f, .030, s), ring(0, .030, s); n = len(g)
        b.poly('glass', g[::-1] if s > 0 else g)
        for A, C in ((o, i), (i, g), (ring(f, 0, s), o)): b.mesh('frame', A + C, [((k, (k + 1) % n, (k + 1) % n + n, k + n))[::-1 if s > 0 else 1] for k in range(n)])


def quad(b, mat, pts, s):
    b.poly(mat, pts if s > 0 else pts[::-1])


def hull(b):
    xs = [*np.linspace(.80, 4.5, 12), 4.8, 5.1, 5.6, *np.linspace(6.2, STEP, 34), *(TIP - (TIP - STEP) * (1 - np.linspace(0, 1, 42)[1:]) ** 1.25)]
    top = lambda x: DZ(x) if x >= STEP else GZ(x)
    for s in SIDES:
        rows = []
        for x in xs:
            k, c, r = KEEL(x), max(CHZ(x), KEEL(x) + .01), max(RB(x), CHZ(x) + .02)
            rows.append([side(x, z, s) for z in (*np.linspace(k, c, 5), *np.linspace(c, r, 6)[1:])])
        B.sheet(b, 'boot', rows, flip=s < 0)
        red = lambda x: [side(x, z, s) for z in np.linspace(max(RB(x), CHZ(x) + .02), max(GZ(x), RB(x) + .03), 6)]
        B.sheet(b, 'hull', [red(x) for x in xs], flip=s < 0)
        F = [x for x in xs if x >= STEP - 1e-6]; B.sheet(b, 'hull', [[side(x, z, s) for z in np.linspace(max(GZ(x), RB(x) + .03), DZ(x), 5)] for x in F], flip=s < 0)
        # the open slot in the bow
        G = [x for x in xs if x >= 23.5]; B.sheet(b, 'recess', [[V((x, s * SLOT(x), KEEL(x))), V((x, s * SLOT(x), 2.40))] for x in G], flip=s > 0)
        b.poly('hull', [V((TIP, s * q, z)) for q, z in ((.60, 2.36), (.74, 2.40), (.78, 2.51), (0, 2.51), (0, 2.40), (.60, 2.40))][::1 if s > 0 else -1])
        # the guard, a steel tube on brackets, and the cleats over it
        b.tube('steel', [side(x, GZ(x), s, .05) for x in np.linspace(3.5, 22.9, 46)], .055, 8)
        for x in np.arange(5.6, 19, .62): b.plate('hull', [side(x, GZ(x) - .02, s, .0), side(x, GZ(x) - .20, s, .0), side(x, GZ(x) - .03, s, .09)], (.03, 0, 0))
        for x in (6.0, 7.4, 13.4, 19.0): p = side(x, GZ(x) + .10, s, .02); b.tube('iron', [p - V((.19, 0, 0)), p + V((.19, 0, 0))], .032, 6); b.tube('iron', [p - V((0, 0, .1)), p], .045, 6)
        b.tube('white', [side(x, DZ(x) + .02, s, .0) for x in F] + [V((TIP + .02, s * .5, 2.53)), V((TIP + .02, 0, 2.53))], .035, 6)
        # the end of the raised side; there she is boarded
        q = [side(STEP, z, s) for z in np.linspace(GZ(STEP), DZ(STEP), 4)]; b.poly('hull', (q + [V((STEP, s * 3.3, DZ(STEP))), V((STEP, s * 3.3, GZ(STEP)))])[::1 if s > 0 else -1])
    b.poly('recess', [V((23.5, 0, 2.40)), V((24.6, -.56, 2.40)), V((TIP, -.60, 2.40)), V((TIP, .60, 2.40)), V((24.6, .56, 2.40))])
    b.soft |= {'hull', 'boot'}
    # the transom: red, white above, the dark slot the after strut swings through
    P = lambda y, z: V((lerp(.83, .79, z / 1.25), y * half(.8, max(z, .03)), z))
    for m, z0, z1 in (('boot', 0, .10), ('hull', .10, 1.25), ('white', 1.25, 1.62)):
        b.poly(m, [P(-1, z0), P(-1, z1), P(1, z1), P(1, z0)][::-1])
    b.box('recess', (.70, -.68, .02), (.86, .68, 1.62))
    for s in SIDES: b.box('white', (.66, s * .74 - .05, .05), (.86, s * .74 + .05, 1.62))


def tail(b):
    """the high stern hung out over the transom, its red board, the steps down each side."""
    A = lambda s: [(0, 4.24, 1.93), (.19, 4.13, 2.92), (2.62, 4.13, 2.92), (4.02, 4.20, 1.30), (.79, 4.17, 1.25), (.74, 4.18, 1.62)]
    X = lambda z: lerp(2.62, 4.02, (2.92 - z) / 1.62)         # the edge that slopes down with the steps
    for s in SIDES:
        F = lambda x, z: V((x, s * lerp(4.24, 4.13, max(0, (z - 1.93))), z))
        quad(b, 'black', [F(.0, 1.95), F(.19, 2.92), F(2.62, 2.92), F(X(1.95), 1.95)][::-1], s)
        quad(b, 'white', [F(.0, 1.93), F(.0, 1.95), F(X(1.95), 1.95), V((4.02, s * 4.22, 1.27)), V((.79, s * 4.17, 1.25)), V((.74, s * 4.18, 1.62))][::-1], s)
        y0, y1 = 3.30, 4.10
        for k in range(8): z = lerp(1.32, 2.92, (k + 1) / 8); x = lerp(4.05, 2.62, (k + 1) / 8); b.box('panel', (x - .18, s * y0, z - .20), (x + .10, s * y1, z)); b.box('deck', (x - .16, s * (y0 + .04), z), (x + .08, s * (y1 - .04), z + .012))
        quad(b, 'black', [V((2.5, s * 3.32, 1.3)), V((4.62, s * 3.32, 1.3)), V((4.62, s * 3.32, 3.84)), V((2.5, s * 3.32, 3.84))][::-1], s)
        b.box('deck', (4.0, s * 3.3, 1.24), (4.75, s * 4.2, 1.30))
        # her rails: up beside the steps, along the quarter, up the edge of the board
        R = lambda h: [V((4.05, s * 4.12, 1.34 + h)), V((2.62, s * 4.06, 2.94 + h)), V((.62, s * 4.04, 2.94 + h))]
        for h in (.88, .58, .28): b.tube('pipe', R(h), .026, 7)
        for p, h in ((R(0)[0], .88), (R(0)[0].lerp(R(0)[1], .5), .88), (R(0)[1], .88), (V((1.6, s * 4.05, 2.94)), .88), (V((.64, s * 4.04, 2.94)), .88)): b.tube('pipe', [p, p + V((0, 0, h))], .028, 7)
        W = [V((.20, s * 4.10, 2.94)), V((.30, s * 2.34, 3.92)), V((.30, s * 2.34, 4.72)), V((.20, s * 3.62, 3.92))]; b.plate('white', W, (.05, 0, 0))
        b.tube('pipe', [V((.25, s * 4.10, 3.0)), V((.25, s * 3.62, 3.95)), V((.32, s * 2.34, 4.76)), V((.32, 0, 4.76))], .03, 7)
        y = -1.55 + s * 1.45; b.tube('hull', [V((.02, y, 2.22)), V((-.20, y, 2.18))], .07, 10)
        b.tube('amber', [V((.30, s * 3.92, 2.93)), V((.30, s * 3.92, 3.12))], .05, 8)
    C = [(0, -4.24, 1.93), (0, 4.24, 1.93), (.19, 4.13, 2.92), (.30, 2.34, 3.92), (.30, -2.34, 3.92), (.19, -4.13, 2.92)]
    b.poly('hull', [V(C[i]) for i in (0, 1, 2, 5)][::-1]); b.poly('hull', [V(C[i]) for i in (5, 2, 3, 4)][::-1]); b.poly('white', [V((0, 4.24, 1.93)), V((0, -4.24, 1.93)), V((.74, -4.18, 1.62)), V((.74, 4.18, 1.62))][::-1])
    b.poly('black', [V((.34, y, z)) for _, y, z in C][0:6]); b.box('deck', (.32, -4.05, 2.86), (2.62, 4.05, 2.92))
    for y in (-1.5, 0, 1.5): b.tube('pipe', [(.32, y, 3.9), (.32, y, 4.76)], .024, 6)
    b.tube('pipe', [(.32, -2.3, 4.36), (.32, 2.3, 4.36)], .02, 6)
    # the ensign on its raking staff
    a, c = V((.32, 0, 4.3)), V((-.58, 0, 6.85)); b.tube('white', [a, c], [.055, .04], 8); d = (a - c).normalized()
    fly = lambda u, t: c + d * (.10 + .62 * t) + V((-.95 * u, .10 * math.sin(5 * u), -.16 * u * u)); R = [[fly(u, t) for t in np.linspace(0, 1, 4)] for u in np.linspace(0, 1, 10)]
    B.sheet(b, 'flagred', R); B.sheet(b, 'flagred', [[p + V((0, .006, 0)) for p in r] for r in R], flip=True)
    for o in (-.012, .018):                                                                  # the flag of Hong Kong: five petals
        for k in range(5): t0 = 2 * math.pi * k / 5 + .3; b.poly('white', [fly(.5 + (r * math.cos(t0) - q * math.sin(t0)) * .66, .5 + r * math.sin(t0) + q * math.cos(t0)) + V((0, o, 0)) for r, q in ((.02, 0), (.18, -.09), (.34, 0), (.18, .11))][::1 if o < 0 else -1])


def lower(b):
    """the lower house, flush with her side, and the foredeck house under its round roof."""
    x0, x1 = 4.62, 17.65; W = lambda x: 2.09 + .09 * (x - 4.6) / 13
    strip(b, 'hull', x0, x1, lambda x: GZ(x) - .02, W, lambda x, z, s, o: low(x, max(z, 1.95), s, o) if z > 1.95 else side(x, GZ(x), s, o - .04 * 0).lerp(low(x, 1.95, s, o), max(0, (z - GZ(x)) / (1.95 - GZ(x)))), m=4)
    strip(b, 'black', x0, x1, W, LTOP, low, m=3)
    # the white field for her line's name, its front edge a sweep
    f = lambda x: lerp(1.42, W(x) - .005, 1) if x < 9.3 else lerp(1.42, W(x), .5 + .5 * math.cos(math.pi * (x - 9.3) / 2.1))
    strip(b, 'white', x0, 11.4, lambda x: 1.40, f, lambda x, z, s, o: V((x, s * (lerp(half(x, GZ(x)), LOWY(1.95), min(1, max(0, (z - GZ(x)) / (1.95 - GZ(x))))) if z < 1.95 else s * 0 + LOWY(z)) + s * .012, z)), n=50, m=4)
    for k in range(5): a = 8.55 + 1.815 * k; pane(b, a, a + 1.60, lambda x: 2.28 + .012 * (x - 8), lambda x: 3.14 + .022 * (x - 8), low)
    for s in SIDES:
        for z, x in ((x_, 4.66) for x_ in (2.5, 2.85, 3.2, 3.55)): b.tube('iron', [low(x, z, s, .02), low(x + .28, z, s, .03)], .018, 5)
        quad(b, 'black', [V((x0, s * 3.32, 1.3)), side(x0, 1.3, s), low(x0, 1.95, s), low(x0, LTOP(x0), s), V((x0, s * 3.32, LTOP(x0)))], s)
        quad(b, 'black', [low(x1, 1.45, s) * 1, low(x1, LTOP(x1), s), V((x1, s * 3.1, LTOP(x1))), V((x1, s * 3.1, 1.45))][::-1], s)
        for x in (8.1, 11.9, 15.4, 16.7): p = low(x, 1.98, s, .01); b.box('iron', p - V((.05, .015, .05)), p + V((.05, .015, .05)))
        # where she is boarded: a deck let into her side, two doors
        b.box('deck', (x1, s * 3.1, 1.40), (STEP, s * 4.24, 1.48)); quad(b, 'black', [V((x1, s * 3.12, 1.46)), V((STEP + .4, s * 3.12, 1.46)), V((STEP + .4, s * 3.12, 4.0)), V((x1, s * 3.12, 4.0))][::-1], s)
        b.box('frame', (18.0, s * 3.10, 1.50), (18.85, s * 3.16, 3.45)); b.ball('glass', (18.42, s * 3.15, 2.85), .17, 12, 7)
        b.tube('pipe', [V((19.86, s * 4.05, 2.45)), V((19.72, s * 4.02, 3.98))], .045, 8)
    b.box('black', (x0, -3.32, 1.3), (x1, 3.32, 3.83)); strip(b, 'black', x0, x1, lambda x: 0, lambda x: 1, lambda x, t, s, o: V((x, s * lerp(low(x, LTOP(x)).y, 3.3, t), LTOP(x))), n=8)
    for s in SIDES: b.tube('pipe', [low(x, LTOP(x) + .01, s, .0) for x in np.linspace(x0, 16.4, 12)], .022, 6)
    # the foredeck and its house: windows all round, leaning in, under a broad brim
    n = 48; deck = []
    for x in np.linspace(STEP - .02, TIP - .03, 30): deck.append([V((x, t * (half(x, DZ(x)) - .05), DZ(x) - .03)) for t in np.linspace(-1, 1, 7)])
    B.sheet(b, 'deck', deck, flip=True)
    def ring(front, w, back, z, p=2.5):
        out = []
        for i in range(n + 1): a = math.pi * i / n - math.pi / 2; c, q = max(0, math.cos(a)), math.sin(a); out.append(V((back + (front - back) * c ** (2 / p), w * math.copysign(abs(q) ** (2 / p), q), z)))
        return out
    bk = 20.2; lo, hi = ring(24.95, 3.55, bk, 2.42), ring(24.15, 3.42, bk, 3.76)
    mix = lambda t: [p.lerp(q, t) for p, q in zip(lo, hi)]
    for t0, t1, m in ((0, .24, 'black'), (.24, .93, 'glass'), (.93, 1, 'black')): B.sheet(b, m, [[p, q] for p, q in zip(mix(t0), mix(t1))])
    for s in SIDES: b.poly('black', [V((bk, s * 3.55, 2.42)), V((bk, s * 3.42, 3.96)), V((STEP, s * 3.2, 3.96)), V((STEP, s * 3.3, 2.42))][::1 if s > 0 else -1])
    c = V((22, 0, 3)); P, Q = mix(.22), mix(.94)
    for i in (3, 7, 11, 16, 21, 27, 32, 37, 41, 45): o = (P[i] - V((c.x, 0, P[i].z))).normalized() * .012; b.tube('frame', [P[i] + o, Q[i] + o], .045, 6)
    return ring


def brow(b, ring):
    """the balconies beside the bridge, the round roof of the foredeck house, the red slope up to the bridge's windows."""
    n = 48; edge = ring(24.48, 3.86, 20.6, 0, 2.35); Z = lambda x: lin([(16.4, 4.02), (20.9, 4.04), (21.8, 3.95), (22.7, 3.83), (24.5, 3.77)])(x)
    rim = [V((x, -4.16, 0)) for x in np.linspace(16.45, 19.6, 6)] + [V((lerp(19.6, 20.6, t), -lerp(4.16, 3.86, t * t * (3 - 2 * t)), 0)) for t in (.25, .5, .75)] + edge + [V((lerp(20.6, 19.6, t), lerp(3.86, 4.16, t * t * (3 - 2 * t)), 0)) for t in (.25, .5, .75)] + [V((x, 4.16, 0)) for x in np.linspace(19.6, 16.45, 6)]
    T = [V((p.x, p.y, Z(p.x))) for p in rim]; U = [p - V((0, 0, .10)) for p in T]
    B.sheet(b, 'white', [[q, p] for p, q in zip(T, U)]); m = len(rim)
    inn = [V((min(p.x, 23.6) if abs(p.y) < 2 else p.x, p.y * .8, p.z - .10)) for p in T]; b.mesh('black', U, [(i, i + 1, m - 2 - i, m - 1 - i) for i in range(m // 2 - 1)])
    # from the rim in to the foot of the bridge's front
    sill = lambda t: V((lerp(20.12, 21.30, 1 - abs(t) ** 1.7), 2.90 * t, 5.07))
    I = [i for i, p in enumerate(T) if p.x >= 20.55]; k = len(I); rows = []
    for j, i in enumerate(I):
        t = -1 + 2 * j / (k - 1); s = sill(t); r = T[i]; row = []
        for u in np.linspace(0, 1, 13):
            p = r.lerp(s, u); d = r.z + (s.z - r.z) * (.10 * u + .90 * u ** 2.1); row.append(V((p.x, p.y, d)))
        rows.append(row)
    B.sheet(b, 'hull', rows)
    for s in SIDES:
        a = rows[0 if s < 0 else -1]; w = [V((19.4, s * 3.16, 4.0)), V((19.4, s * 2.95, 5.07))]
        for p, q in zip(a, a[1:]): b.poly('hull', [p, q, V((19.5, s * lerp(3.35, 2.95, min(1, (q.z - 4) / 1.07)), q.z)), V((19.5, s * lerp(3.35, 2.95, min(1, (p.z - 4) / 1.07)), p.z))][::1 if s < 0 else -1])
        b.tube('white', [p + V((0, s * .01, .01)) for p in a], .028, 6)
        b.poly('grip', [V((16.45, s * 3.3, 4.025)), V((20.6, s * 3.3, 4.045)), V((20.5, s * 3.86, 4.045)), V((19.6, s * 4.14, 4.04)), V((16.45, s * 4.14, 4.025))][::1 if s > 0 else -1])
        # the balcony's rail, coming down aft in a curve
        q = lambda x: s * (4.10 if x < 19.6 else lerp(4.10, 3.84, (x - 19.6) / 1.0)); H = lin([(16.5, .06), (16.9, .36), (17.6, .80), (18.2, 1.0), (20.7, 1.0)])
        X = [16.5, 16.9, 17.3, 17.7, 18.2, 18.9, 19.6, 20.1, 20.6]
        for h in (1, .66, .30): b.tube('pipe', [V((x, q(x), 4.04 + H(x) * h)) for x in X], .026, 7)
        for x in (17.4, 18.3, 19.45, 20.55): b.tube('pipe', [V((x, q(x), 4.04)), V((x, q(x), 4.04 + H(x)))], .028, 7)
        ringbuoy(b, V((18.6, s * 3.46, 4.46)), V((0, s, 0)))
    b.soft |= {'hull'}
    # what stands on the round roof: two red boxes with lamps, studs along the brow, a step for the crew
    b.box('hull', (23.35, -1.05, 3.85), (24.05, -.25, 4.50)); b.box('iron', (24.05, -.95, 4.12), (24.08, -.35, 4.42)); b.box('hull', (22.62, .30, 3.95), (23.2, .85, 4.32))
    for y in (-.84, -.48): b.tube('lamp', [(24.07, y, 4.28), (24.10, y, 4.28)], .10, 10)
    for i in range(17, 42, 3): p = T[i]; b.tube('hull', [p + V((-.16, 0, 0)), p + V((-.16, 0, .13))], .03, 6)


def ringbuoy(b, c, n, r=.29):
    a = n.cross(B.UP).normalized()
    for k in range(24): b.tube('raft' if k % 6 in (0, 1) else 'float', [c + n * .06 + a * r * math.cos(w) + B.UP * r * math.sin(w) for w in (2 * math.pi * k / 24, 2 * math.pi * (k + 1) / 24)], .072, 7)


def raft(b, x0, x1, y, z, r):
    """a life raft in its white drum, lying along her side."""
    q = x1 - x0; P = [(0, .55), (.05, .86), (.13, 1), (.47, 1), (.47, 1.06), (.53, 1.06), (.53, 1), (.87, 1), (.95, .86), (1, .55)]
    b.tube('raft', [(x0 + q * u, y, z + r) for u, _ in P], [r * k for _, k in P], 18)
    for u in (.27, .38, .62, .73): b.tube('iron', [(x0 + q * u - .012, y, z + r), (x0 + q * u + .012, y, z + r)], r * 1.025, 18)
    for u in (.25, .75): b.box('steel', (x0 + q * u - .05, y - r * .8, z - .06), (x0 + q * u + .05, y + r * .8, z + .10))


def upper(b):
    """the upper house, the bridge, the after intakes, the two funnels."""
    x0, x1 = 3.90, 19.60; EDGE = lambda x: STRIPE(x) + .20; RT = lambda x: STRIPE(x) + .47
    strip(b, 'hull', x0, 19.45, lambda x: 3.86 if x < 4.6 else LTOP(x), SILL, up, m=2); strip(b, 'black', x0, x1, SILL, STRIPE, up, m=2)
    strip(b, 'white', x0, x1, STRIPE, EDGE, up, .035); strip(b, 'hull', x0, x1, EDGE, RT, up, .02)
    for g in (STRIPE,):
        for s in SIDES: B.sheet(b, 'white', [[up(x, g(x), s, .0), up(x, g(x), s, .035)] for x in np.linspace(x0, x1, 20)], flip=s < 0)
    for k in range(7): a = 4.42 + 1.72 * k; pane(b, a, a + 1.50, lambda x: SILL(x) + .07, lambda x: STRIPE(x) - .07, up)
    for z in np.arange(4.12, 4.66, .085):                                                    # the ribbed plating under the windows
        for s in SIDES: b.tube('rib', [up(x, z + .009 * (x - 7), s, .012) for x in np.linspace(7.1, 15.2, 6)], .022, 5, flat=.8)
    strip(b, 'frame', 17.30, 18.02, 4.10, 5.62, up, .02, 4)
    for s in SIDES:
        raft(b, 14.5, 16.2, s * 3.92, 4.10, .40); raft(b, 5.42, 6.88, s * 3.90, 3.96, .36)
        for x in (14.25, 16.35): b.tube('pipe', [(x, s * 3.88, 4.0), (x, s * 3.88, 4.86)], .03, 7)
        [b.tube('iron', [(x, s * 3.42, 4.05), (x, s * 3.10, 6.3)], .02, 5) for x in (18.45, 18.80)]; [b.tube('iron', [(18.45, s * lerp(3.42, 3.10, t), lerp(4.05, 6.3, t)), (18.80, s * lerp(3.42, 3.10, t), lerp(4.05, 6.3, t))], .015, 5) for t in np.linspace(.08, .95, 8)]
        b.box('louvre', (13.2, s * 2.9, EDGE(13) + .02), (14.4, s * 3.06, EDGE(13) + .24))
    # the bridge: three panes each side of a blunt point, leaning back
    HD = lambda t: V((lerp(19.60, 20.86, 1 - abs(t) ** 1.7), 2.79 * t, 6.02)); SL = lambda t: V((lerp(20.12, 21.30, 1 - abs(t) ** 1.7), 2.90 * t, 5.07)); T = np.linspace(-1, 1, 31)
    n = lambda t: (V((21.3, 2.90 * t, 0)) - V((17.0, 0, 0))).normalized()
    B.sheet(b, 'black', [[SL(t), SL(t).lerp(HD(t), .10)] for t in T]); B.sheet(b, 'glass', [[SL(t).lerp(HD(t), .10), SL(t).lerp(HD(t), .94)] for t in T]); B.sheet(b, 'black', [[SL(t).lerp(HD(t), .94), HD(t)] for t in T])
    for t in np.linspace(-1, 1, 7): b.tube('frame', [SL(t) + n(t) * .01, HD(t) + n(t) * .01], .045, 6)
    for t in np.linspace(-.83, .83, 6): b.tube('iron', [HD(t) + n(t) * .05, SL(t).lerp(HD(t), .42) + n(t) * .05 + V((0, .22, 0))], .014, 4)
    for s in SIDES: b.poly('black', [up(19.3, 4.85, s), SL(s), HD(s), up(19.3, 6.0, s)][::1 if s > 0 else -1])
    # the roof: its edge white then red, the top cambered
    O = lambda t, o, z: V((lerp(19.60, 20.86, 1 - abs(t) ** 1.7) + o, (2.79 + o * .5) * t, z))
    B.sheet(b, 'white', [[O(t, .06, 6.00), O(t, .10, 6.20)] for t in T]); B.sheet(b, 'white', [[HD(t), O(t, .06, 6.00)] for t in T]); B.sheet(b, 'hull', [[O(t, .09, 6.20), O(t, -.12, 6.44)] for t in T])
    for t in np.linspace(-.92, .92, 8): p = O(t, .10, 6.18); b.box('raft', p - V((.10, .13, .06)), p + V((.10, .13, .07)))
    cam = lambda x, t: V((x, t * (abs(up(x, RT(x)).y) + .02), RT(x) + .15 * (1 - t * t)))
    B.sheet(b, 'roof', [[cam(x, t) for t in np.linspace(-1, 1, 15)] for x in np.linspace(x0, 19.6, 24)], flip=True)
    B.sheet(b, 'roof', [[V((O(t, -.12, 0).x, O(t, -.12, 0).y, 6.44)), V((19.55, t * 2.66, 6.49 + .15 * (1 - t * t)))] for t in T], flip=False); b.soft.add('roof')
    b.poly('black', [up(x0, 3.86, 1), up(x0, RT(x0), 1), up(x0, RT(x0), -1), up(x0, 3.86, -1)][::-1])
    for y in (-1.45, 1.45): B.sheet(b, 'grip', [[cam(x, (y + d) / 2.95) + V((0, 0, .012)) for d in (-.28, .28)] for x in np.linspace(5.6, 14.6, 14)], flip=True)
    for x, w in ((7.2, .9), (9.6, .7), (12.6, .9)): b.box('panel', (x, -w / 2, 6.2), (x + w, w / 2, RT(x) + .27)); b.box('louvre', (x + w, -w * .38, RT(x) + .16), (x + w + .01, w * .38, RT(x) + .24))
    # the after intakes: louvres over grey panels
    a0, a1, w = 1.22, 4.02, 3.36; b.box('black', (a0, -w, 3.72), (a1, w, 5.27)); b.box('hull', (a0 - .02, -w - .02, 3.66), (a1 + .02, w + .02, 3.76)); b.box('black', (1.6, -3.3, 2.9), (4.62, 3.3, 3.72)); b.box('deck', (a0 + .1, -w + .1, 5.27), (a1, w - .1, 5.285))
    for s in SIDES:
        y = s * (w + .012)
        for k in range(3):
            p, q = lerp(a0, a1, k / 3) + .05, lerp(a0, a1, (k + 1) / 3) - .05
            quad(b, 'panel', [V((p, y, 3.80)), V((p, y, 4.56)), V((q, y, 4.56)), V((q, y, 3.80))], s); b.tube('steel', [(p, y, 4.18), (q, y, 4.18)], .012, 5); quad(b, 'louvre', [V((p, y, 4.62)), V((p, y, 5.20)), V((q, y, 5.20)), V((q, y, 4.62))], s)
            for z in np.linspace(4.68, 5.14, 6): b.tube('frame', [(p, y, z), (q, y, z)], .014, 4)
        for k in range(1, 3): x = lerp(a0, a1, k / 3); b.tube('white', [(x, s * (w + .03), 3.76), (x, s * (w + .03), 4.58)], .035, 6)
        b.box('hull', (a0 - .03, s * w - .04, 3.7), (a0 + .06, s * w + .04, 4.60)); ringbuoy(b, V((3.36, s * 3.34, 3.28)), V((0, s, 0)), .31)
        # the funnels: raked in front, notched behind, a grille in each flank
        P = [(5.18, 6.20), (4.08, 7.24), (2.54, 7.23), (3.12, 6.78), (2.84, 6.24), (2.98, 5.26), (4.10, 5.26), (4.10, 6.10)]; yi, yo = s * 1.72, s * 2.52
        F = lambda y, k=1.0: [V((x, y - s * .10 * max(0, z - 6.2) * k * 0, z)) for x, z in P]
        A, C = F(yi), F(yo); m = len(P)
        quad(b, 'hull', C[::-1], -s); quad(b, 'hull', A, -s)
        for i in range(m): q = [A[i], A[(i + 1) % m], C[(i + 1) % m], C[i]]; quad(b, 'recess' if i in (2, 3, 4) else 'hull', q[::-1], s)
        for i in (2, 3): d = V((.16, 0, 0)); quad(b, 'black', [C[i] + V((0, s * .012, 0)), C[i + 1] + V((0, s * .012, 0)), C[i + 1] + d + V((0, s * .012, 0)), C[i] + d + V((0, s * .012, 0))][::-1], -s)
        b.box('louvre', (3.42, s * 2.515, 6.45), (3.98, s * 2.53, 7.02)); [b.box('rib', (x - .018, s * 2.52, 6.45), (x + .018, s * 2.555, 7.02)) for x in np.linspace(3.46, 3.94, 6)]


def aloft(b):
    """the white cowl over the bridge, radar, mast and aerials, lamps."""
    z = 6.55; lo = [(15.12, 1.0), (18.93, 1.45)]; ring = lambda a, c, w0, w1, h, r=.35: [V(p) for p in ((a, -w0 + r, h), (a + r, -w0, h), (c - r, -w1, h), (c, -w1 + r, h), (c, w1 - r, h), (c - r, w1, h), (a + r, w0, h), (a, w0 - r, h))]
    R = [ring(15.10, 18.80, 1.0, 1.2, z), ring(15.55, 18.68, .92, 1.1, z + .36), ring(16.10, 18.45, .78, .9, 7.30), ring(16.22, 18.33, .70, .82, 7.37)]
    for p, q in zip(R, R[1:]): b.mesh('white', p + q, [(i, (i + 1) % 8, (i + 1) % 8 + 8, i + 8) for i in range(8)])
    b.poly('white', R[-1]); b.box('hull', (15.0, -1.12, 6.4), (18.9, 1.3, z + .02))
    for s in SIDES:
        for k in range(4): b.box('louvre', (16.4, s * .8, 6.78 + .09 * k), (16.95, s * (1.02 - .04 * k), 6.82 + .09 * k))
    b.lathe('white', 17.42, 0, [(.17, 7.35), (.14, 7.6), (.14, 7.82), (.34, 7.88), (.38, 8.02), (.24, 8.14), (.12, 8.22)], 16); c, q = math.cos(.35), math.sin(.35); a = V((c, q, 0)) * .95
    B.sweep(b, 'white', [V((17.42, 0, 8.29)) - a, V((17.42, 0, 8.29)) + a], .14, .12)
    b.tube('iron', [(18.1, .45, 7.37), (18.1, .45, 7.62)], .02, 6); b.tube('raft', [(18.0, .45, 7.66), (18.25, .45, 7.66), (18.38, .45, 7.67)], [.04, .06, .15], 10)
    # the mast rakes aft; its arm, aerials and stays
    foot, top = V((16.15, 0, 7.2)), V((15.24, 0, 10.95)); at = lambda z: foot.lerp(top, (z - 7.2) / 3.75)
    b.tube('white', [foot, top], [.19, .10], 12); p = at(10.1); b.tube('white', [p + V((-.05, -1.02, 0)), p + V((-.05, 1.02, 0))], .035, 7); b.tube('white', [at(10.55) + V((-.34, 0, 0)), at(10.55) + V((.30, 0, 0))], .03, 6)
    for y, h in ((-.92, 1.35), (.92, 1.25)): b.tube('pipe', [p + V((-.05, y, 0)), p + V((-.05, y, h))], .014, 5)
    b.tube('pipe', [at(10.55) + V((-.32, 0, 0)), at(10.55) + V((-.32, 0, 1.1))], .014, 5)
    for z_, r in ((10.98, .08), (11.16, .065), (10.72, .07)): b.tube('iron', [at(z_) - V((0, 0, .08)), at(z_) - V((0, 0, .03))], r, 8); b.ball('lamp', at(z_) + V((0, 0, .02)), r, 8, 6)
    for s in SIDES:
        for x in (12.9, 14.3): b.tube('wire', [p + V((-.05, s * .98, 0)), (x, s * 2.85, 6.3)], .010, 4)
        b.tube('wire', [at(9.4), (18.7, s * .9, 7.3)], .010, 4)
        b.ball('navred' if s > 0 else 'navgreen', (19.15, s * 2.86, 6.62), .085, 10, 7); b.box('iron', (19.0, s * 2.80 - .06, 6.45), (19.1, s * 2.80 + .06, 6.75))
        b.tube('pipe', [(18.6, s * 2.1, 6.55), (18.6, s * 2.1, 7.9 + .4 * s)], .012, 5)
    # the searchlight in its cage
    for x, y in ((19.05, -1.60), (19.05, -.45), (19.95, -1.60), (19.95, -.45)): b.tube('pipe', [(x, y, 6.5), (x, y, 7.12)], .02, 6)
    for z_ in (6.82, 7.12): b.tube('pipe', [(19.05, -.45, z_), (19.95, -.45, z_), (19.95, -1.60, z_), (19.05, -1.60, z_)], .018, 6)
    b.box('hull', (19.35, -1.18, 6.5), (19.6, -.88, 6.72)); b.tube('white', [(19.10, -1.03, 6.88), (19.55, -1.03, 6.88)], .13, 12); b.tube('hull', [(19.55, -1.03, 6.88), (19.78, -1.03, 6.89)], [.15, .27], 14); b.tube('lamp', [(19.782, -1.03, 6.89), (19.79, -1.03, 6.89)], .24, 14)
    # the after light pole
    b.tube('white', [(10.0, -.85, 6.35), (9.97, -.85, 8.05)], [.06, .035], 8); b.tube('amber', [(9.97, -.85, 8.05), (9.97, -.85, 8.25)], .075, 10); b.tube('amber', [(10.1, -.85, 7.85), (10.1, -.85, 8.02)], .06, 8); b.tube('navred', [(9.84, -.85, 7.66), (9.84, -.85, 7.80)], .05, 8); b.tube('pipe', [(9.84, -.85, 7.66), (10.1, -.85, 7.84)], .015, 5)
    b.tube('pipe', [(6.0, -2.0, 6.3), (6.0, -2.0, 7.6)], .012, 5)


def foredeck(b):
    xs = [*np.linspace(21.0, 25.8, 11), 26.2, 26.5, 26.7, 26.8]; e = lambda x, s, h: V((x, s * (half(x, DZ(x)) - .06), DZ(x) + h))
    for s in SIDES:
        P = [e(20.15, s, .06), e(20.5, s, .30), e(20.85, s, .66), e(21.15, s, .88)] + [e(x, s, .90) for x in xs[1:]] + [V((TIP - .02, s * .4, 3.41)), V((TIP - .02, 0, 3.41))]
        b.tube('pipe', P, .028, 7); b.tube('wire', [e(x, s, .58) for x in xs[1:]] + [V((TIP - .02, 0, 3.09))], .011, 4); b.tube('wire', [e(x, s, .30) for x in xs[1:]] + [V((TIP - .02, 0, 2.81))], .011, 4)
        for x in (21.2, 22.6, 24.0, 25.2, 26.1, 26.7): b.tube('pipe', [e(x, s, 0), e(x, s, .90)], .026, 7); (x < 25.6 and b.tube('pipe', [e(x + .35, s, 0) - V((0, s * .12, 0)), e(x, s, .62)], .018, 6))
        p = e(22.0, s, 0); b.plate('white', [p + V((-.26, -s * .02, 0)), p + V((.26, -s * .02, 0)), p + V((.14, -s * .02, .36)), p + V((-.14, -s * .02, .36))], (0, s * .06, 0)); b.tube('iron', [p + V((0, s * .05, .22)), p + V((0, s * .07, .22))], .08, 10)
        for x, y in ((25.5, 1.35), (26.1, .95)): b.tube('iron', [(x, s * y, DZ(x) - .03), (x, s * y, DZ(x) + .26)], .06, 8); b.tube('iron', [(x, s * y - .14, DZ(x) + .18), (x, s * y + .14, DZ(x) + .18)], .035, 6)
        B.coil(b, 25.0, s * 2.0, DZ(25) - .03, .24, 5, .03)
    b.box('panel', (24.95, -.62, 2.46), (26.75, .62, 2.50)); b.box('white', (25.2, -.40, 2.50), (25.75, .40, 2.78)); b.tube('steel', [(25.48, -.55, 2.86), (25.48, .55, 2.86)], .13, 12)


def foils(b):
    """the struts and the foils, fore and aft: all under water when she lies at the pier."""
    wing = lambda c, t: [(0, 0), (c * .06, t * .32), (c * .25, t * .5), (c * .55, t * .44), (c, 0), (c * .55, -t * .30), (c * .25, -t * .30), (c * .06, -t * .22)]
    def strut(x, y, z0, z1, c0, c1, t, rake=0.0, mat='foil'):
        """leading edge at x, chord aft of it."""
        A, C = ([V((x + r - q, y + h, z)) for q, h in ((p[0], p[1] * (1 if p[1] > 0 else 1.6)) for p in wing(c, t))] for z, c, r in ((z0, c0, 0), (z1, c1, rake)))
        n = len(A); b.mesh(mat, A + C, [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)] + [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))])
    def foil(x, z, span, c0, c1, t, sweep, drop=0.0):
        S = []
        for y in np.linspace(-span / 2, span / 2, 13): k = abs(y) / (span / 2); c = lerp(c0, c1, k); S.append([V((x - sweep * k - q, y, z - drop * k + h)) for q, h in wing(c, t * lerp(1, .6, k))])
        B.sheet(b, 'foil', [r + r[:1] for r in S], flip=False); b.poly('foil', S[0]); b.poly('foil', S[-1][::-1])
    strut(24.60, 0, .72, -4.25, 1.18, .95, .24, -.18); b.box('foil', (23.36, -.09, -.35), (23.62, .09, .35)); foil(24.55, -4.30, 5.4, 1.25, .75, .17, .35); b.ball('foil', (24.2, 0, -4.30), .24, 10, 7, .8)
    for s in SIDES:
        strut(5.65, s * 4.28, .62, -4.30, 1.05, .95, .24)
        q = [(5.56, .50), (5.42, .82), (5.22, 1.14), (5.02, 1.14), (4.62, .84), (4.42, .52)]; b.plate('hull', [V((x + .12, s * 4.0, z)) for x, z in q], (0, s * .62, 0)); b.box('hull', (4.52, s * 3.8, .40), (5.72, s * 4.64, .56))
    strut(8.75, 0, -.95, -4.05, 1.60, 1.45, .42); b.tube('foil', [(9.35, 0, -4.05), (9.05, 0, -4.05), (7.6, 0, -4.05), (6.9, 0, -4.05)], [.38, .46, .40, .12], 14); foil(8.35, -4.30, 9.6, 1.35, 1.0, .20, 2.55)
    b.soft.add('foil')


# ── her colours: a white flash on the quarter, names ──
def flash(b):
    for k, (a, w) in enumerate(((4.05, .30), (3.45, .20), (3.02, .11))):
        for s in SIDES: B.sheet(b, 'white', [[side(a - 1.25 * t, lerp(1.20, .16, t), s, .014), side(a - w - 1.25 * t, lerp(1.20, .16, t), s, .014)] for t in np.linspace(0, 1, 8)], flip=s > 0)


def names(dz=0.0):
    up_ = V((0, 0, 0))
    field = lambda x0, z0: [(lambda s: lambda u, v: low(x0 - s * u, max(z0 + v, 1.0), s, .035) + up_ if z0 + v > 1.95 else V((x0 - s * u, s * (lerp(half(x0, GZ(x0)), LOWY(1.95), max(0, (z0 + v - GZ(x0)) / (1.95 - GZ(x0)))) + .030), z0 + v)) + up_)(s) for s in SIDES]
    bow = [(lambda s: lambda u, v: side(20.35 - s * u, 2.10 + v, s, .02) + up_)(s) for s in SIDES]
    wall = [(lambda s: lambda u, v: up(10.9 - s * u, 4.40 + v, s, .050) + up_)(s) for s in SIDES]
    board = lambda z0: [lambda u, v: V((np.interp(z0 + v, [1.93, 2.92, 3.92], [0, .19, .30]) - .022, -u, z0 + v)) + up_]
    quarter = [(lambda s: lambda u, v: V((1.45 - s * u, s * (lerp(4.24, 4.13, .5 + v) + .02), 2.43 + v)) + up_)(s) for s in SIDES]
    N = [('香城噴射', .40, 'ink', field(8.05, 1.80)), ('HEUNG SHING JET', .155, 'ink', field(6.12, 1.73)), ('海燕', .30, 'pale', bow), ('HEUNG SHING JET', .36, 'pale', wall),
            ('海燕', .46, 'pale', board(3.38)), ('HOI YIN', .30, 'pale', board(2.86)), ('HONG KONG', .22, 'pale', board(2.43)), ('929', .34, 'pale', quarter)]
    return [(t, h, c, [(lambda f: lambda u, v: f(u / FIT, v / FIT) * FIT + V((0, 0, dz)))(f) for f in P]) for t, h, c, P in N]


def lamps(dz=0.0):
    G = [('point', (x, s * 3.7, 3.55), None, Y.WARM, 14) for x in (18.5,) for s in SIDES] + [('point', (3.6, s * 3.75, 3.55), None, Y.WARM, 10) for s in SIDES] + [('spot', (18.8, 0, 7.55), (1.0, 0, -.45), Y.FLOOD, 26), ('point', (1.2, 0, 3.5), None, Y.WARM, 10)] \
        + [('point', (x, s * 4.6, 2.7), None, Y.WARM, 7) for x in (9.4, 13.0, 16.6) for s in SIDES] + [('point', (19.2, 3.1, 6.7), None, (1.0, .04, .02), 2.5), ('point', (19.2, -3.1, 6.7), None, (.03, 1.0, .25), 2)]
    return [(k, (p[0] * FIT, p[1] * FIT, p[2] * FIT + dz), w, c, q) for k, p, w, c, q in G]


# hosed down at the pier every night, but salt and rust get in at the corners
AGE = {'hull': (.30, .55, .16, .05), 'boot': (.5, .9, .25, .1), 'white': (.15, .55, .22, 0), 'black': (.30, .55, .12, 0), 'roof': (.5, .8, .10, .05), 'deck': (.4, .9, .2, 0), 'panel': (.2, .7, .3, 0), 'raft': (.2, .6, 0, 0), 'steel': (.2, .7, .4, 0), 'foil': (.2, .8, .5, 0), 'pipe': (.1, .4, .3, 0), 'glass': (.05, .2, 0, 0), 'iron': (.1, .5, .8, 0)}


def model(pose='port'):
    """all of her as meshes, standing on the water."""
    b = B.Batch(); hull(b); tail(b); brow(b, lower(b)); upper(b); aloft(b); foredeck(b); foils(b); flash(b); dz = -WATER[pose]
    for m, (vs, fs) in b.m.items(): vs[:] = [(x * FIT, y * FIT, z * FIT + dz) for x, y, z in vs]
    return b, dz


def build(look='grey', pose='port'):
    K.reset_scene(40); coll = bpy.data.collections.new('Jetfoil'); bpy.context.scene.collection.children.link(coll); b, dz = model(pose)
    B.finish(b, DAY, look, coll, lamps(dz), names(dz), age=.35, weed=(.02, .14) if pose == 'port' else (-9, -8), panes=((1.0, .74, .44), .75, True), table=AGE)
    return coll


if __name__ == '__main__':
    B.run(build, 'jetfoil', L, 9.4, TOP, {'near': ((-.62, .70, .36), 17, (5.0, 0, 3.6), (1600, 1100)), 'fore': ((.70, .62, .36), 17, (20.5, 0, 3.6), (1600, 1100))}, HERE)
