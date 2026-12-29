"""單桅帆船 large single-masted deck-saloon cruising yacht, sails furled, true to scale (metres).

python sloop.py [--look grey|day|night] [--out DIR] [--only view,view] [--samples 40] [--save]

Measured from one photograph taken off her starboard bow: the camera was worked back from the horizon, the mast, three
pairs of spreaders, the stanchions along both sides, her rail and her waterline. Scale: a man on her side deck and the
published length of the large cruising yachts she looks like (24.4 m hull, 6.3 m broad); her hull comes out 24.6 m long,
within a few pixels everywhere. Her port side, the cockpit, the stern and all under water are estimates."""
import math
import os
import sys

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE]
import boat_kit as B
import boat_look as Y
from boat_kit import SIDES, V, K, lerp, table
from yacht import seat, tender

L, TOP = 24.6, 31.4

DAY = {'hull': ((.80, .81, .80), .18), 'boot': ((.012, .014, .018), .45), 'stripe': ((.05, .07, .10), .3), 'white': ((.80, .80, .77), .28), 'roof': ((.74, .73, .70), .55), 'teak': ((.42, .235, .115), .62), 'caulk': ((.06, .035, .025), .7), 'glass': ((.010, .014, .018), .06),
       'frame': ((.05, .055, .06), .35), 'steel': ((.62, .63, .65), .22), 'iron': ((.03, .032, .036), .45), 'spar': ((.80, .80, .78), .25), 'wire': ((.22, .22, .23), .35), 'rope': ((.70, .68, .60), .9), 'line': ((.70, .68, .60), .9), 'sail': ((.80, .79, .74), .8), 'seam': ((.60, .59, .55), .85),
       'canvas': ((.66, .64, .58), .85), 'cushion': ((.56, .53, .46), .85), 'float': ((.80, .80, .77), .5), 'tube': ((.50, .52, .54), .5), 'nonslip': ((.50, .50, .49), .8), 'cream': ((.62, .57, .48), .7), 'motor': ((.02, .02, .024), .3), 'grip': ((.80, .20, .04), .5), 'flagred': ((.62, .03, .012), .7),
       'lamp': ((.9, .88, .8), .2), 'bulb': ((.9, .88, .8), .15), 'navred': ((.5, .01, .01), .2), 'navgreen': ((.01, .35, .08), .2)}

NOSE, REAR = 24.6, .55                                                                      # the ends of her rail; under it the stern swells out aft to x 0
S = lambda x: (x - REAR) / (NOSE - REAR) * NOSE
W = lambda x: (x - 2.1) / (23.4 - 2.1) * NOSE
H = B.Hull(stern=[(-.7, 7.0), (-.3, 4.2), (0, 2.1), (.1, 1.45), (.2, .85), (.45, .30), (.8, .03), (1.1, .10), (1.54, .55)],
           stem=[(-.7, 20.8), (-.3, 22.7), (0, 23.4), (.2, 23.5), (.93, 23.98), (1.55, 24.36), (1.80, 24.50), (2.02, 24.6)],
           rail=[(S(x), z) for x, z in ((.55, 1.54), (4.5, 1.57), (10.5, 1.58), (14.5, 1.68), (18.5, 1.80), (22.8, 1.95), (24.6, 2.02))],
           top=[(S(x), y) for x, y in ((.55, 1.40), (2.5, 2.02), (4.5, 2.50), (6.6, 2.86), (8.6, 3.08), (10.6, 3.16), (12.6, 3.10), (14.7, 2.88), (16.7, 2.50), (18.7, 2.02), (20.7, 1.46), (22.8, .80), (24.0, .36), (24.6, .06))],
           water=[(W(x), y) for x, y in ((2.1, .9), (4, 1.9), (7, 2.6), (10.5, 2.82), (14, 2.45), (18, 1.45), (21.5, .55), (23.4, .03))],
           bottom=[(0, .4), (6, 1.3), (11, 1.4), (17, .6), (24.6, .02)], flare=[(0, .55), (8, .72), (14, .66), (20, .50), (24.6, .35)], keel=-.7, boot=.16)
rail = lambda x: H.rail(S(max(x, REAR)))
deck = lambda x: rail(x) - .07
half = lambda x: H.top(min(1, S(x) / NOSE))
MAST = V((15.02, 0, 1.9)), V((13.85, 0, 31.3))
on = lambda z: MAST[0].lerp(MAST[1], (z - MAST[0].z) / (MAST[1].z - MAST[0].z))
BOOM = V((14.72, 0, 4.64)), V((5.05, 0, 4.95))
SPREAD = ((10.04, 2.51), (17.0, 2.20), (24.07, 1.36))
STAYS = (V((24.72, 0, 2.30)), on(30.6)), (V((23.76, 0, 2.14)), on(29.5))
XS = (2.0, 3.6, 5.2, 7.0, 8.7, 10.7, 12.9, 15.1, 17.4, 19.55, 21.7)                          # her stanchions
# the deck saloon: it runs from the cockpit to the mast, round at the front; for each level how far forward and how broad
AFT, F = 6.9, 7.4
LEVEL = {'foot': (14.95, 2.10), 'low': (14.88, 2.05), 'top': (14.30, 1.82), 'eave': (14.52, 1.92), 'over': (14.46, 1.89)}
prof = lambda t: max(0, 1 - max(0, (t - .42) / .58) ** 3.0) ** .5 * lerp(.90, 1, min(1, t / .42) ** .7)
low = table([(0, 2.02), (.09, 2.02), (.14, 1.84), (.23, 1.68), (.45, 1.66), (.66, 1.82), (.84, 2.08), (1, 2.42)])
high = table([(0, 2.03), (.09, 2.04), (.35, 2.32), (.68, 2.54), (.86, 2.72), (1, 2.90)])
crown = table([(6.9, 2.30), (8.5, 2.62), (10.5, 2.82), (13, 2.86), (14.6, 2.98)])
hump = table([(12.2, 0), (13.4, .26), (14.7, .50), (15.8, .46), (17.2, .34), (19, .16), (21, .02), (25, .0)])        # the teak-laid coach roof before the mast, over the deck
SOLE = 1.20
WELL = (2.9, 6.9)
coam = table([(1.6, 1.66), (2.4, 1.86), (4.8, 2.06), (6.9, 2.13)])
wide = table([(1.6, 1.15), (2.9, 1.48), (5, 1.78), (6.9, 1.90)])


def ring(level, z, n=72):
    """one level of the deck saloon, from her starboard after corner round the front to the port one."""
    f, w = LEVEL[level]; out = []
    for i in range(n + 1):
        a = math.pi * i / n; t = math.sin(a) ** .8; y = -1 if a < math.pi / 2 else 1
        out.append(V((lerp(AFT, f, t), y * w * prof(t), z(t))))
    return out


def along(z, x0, x1, side, out=0.0, n=70):
    P = []
    for x in np.linspace(x0, x1, n):
        h = z(x); u = H.u(x, h)
        if u < 0: continue
        P.append(H.at(min(u, 1), h, side, out))
        if u >= 1: break
    return P


def hull(b):
    H.skin(b, n=96)
    for s in SIDES:
        c = table([(.6, .72), (7, .90), (13, 1.04), (18.4, 1.16), (23.8, 1.36)]); b.tube('stripe', along(c, .9, 23.7, s, .002), .022, 6)
        b.tube('stripe', along(lambda x: .21, 1.4, 23.3, s, .002), .015, 5)
        B.sweep(b, 'teak', H.edge(s, 0, NOSE - .2, .015, -.03), .07, .06)
        for x, w in ((3.75, .58), (15.12, .56)):
            z = .81 if x < 5 else .93 if x < 12 else 1.02; g = lambda e, o: [H.at(H.u(x + dx * e, z + dz * e), z + dz * e, s, o) for dx, dz in ((-w / 2, -.12), (w / 2, -.12), (w / 2, .12), (-w / 2, .12))]
            q = g(1, .012); b.poly('glass', q if s < 0 else q[::-1]); q = g(1.14, .006); b.poly('frame', q if s < 0 else q[::-1])
        for x, z in ((8.4, .28), (11.2, .30)): b.ball('iron', H.at(H.u(x, z), z, s, .0), .05, 8, 6)
    # the transom: a boarding hatch in it, two davits with the tender hung across
    P = lambda y, z, d: V((H.stern(z) - d, y, z))
    for z0, z1, y0, y1 in ((.42, 1.30, -.70, .70),):
        q = [P(y0, z0, .012), P(y0, (z0 + z1) / 2, .012), P(y0, z1, .012), P(y1, z1, .012), P(y1, (z0 + z1) / 2, .012), P(y1, z0, .012)]
        for a, c in zip(q, q[1:] + q[:1]): b.tube('stripe', [a, c], .010, 5)
    for y in (-1.15, .15): b.tube('steel', [(1.2, y, 1.5), (1.05, y, 2.85), (.6, y, 3.2), (-.55, y, 3.15)], .045, 10); b.tube('wire', [(-.5, y, 3.15), (-.5, y, 2.2)], .012, 5)
    tender(b, -.55, 1.92, y=-.55, crane=False)
    H.deck(b, 'teak', .62, 24.4, deck, .05, 70)
    for s in SIDES:
        for k in range(1, 7): b.tube('caulk', [V((x, s * max(.02, half(x) - .06 - k * .14), deck(x) + .016)) for x in np.linspace(.8, 23.0 - k * 1.0, 46)], .005, 4, caps=False)
    # below the water: the fin with its bulb, the rudder
    b.plate('boot', [(9.6, -.16, -.5), (10.4, -.16, -3.0), (12.6, -.16, -3.0), (13.2, -.16, -.5)], (0, .32, 0))
    B.sheet(b, 'boot', [[V((x, r * math.cos(t), -3.0 + .8 * r * math.sin(t))) for t in np.linspace(0, 2 * math.pi, 17)] for x, r in ((9.3, .02), (9.6, .25), (10.6, .42), (12.2, .40), (13.2, .24), (13.6, .02))], flip=True)
    b.plate('boot', [(2.6, -.09, -.2), (3.0, -.05, -2.6), (3.9, -.05, -2.6), (4.2, -.09, -.35)], (0, .16, 0))


def saloon(b):
    foot = ring('foot', lambda t: 0); [setattr(p, 'z', deck(p.x) - .05) for p in foot]
    lo, hi = ring('low', low), ring('top', high); eave = ring('eave', lambda t: high(t) + .015); over = ring('over', lambda t: high(t) + .115)
    B.sheet(b, 'white', [[a, c] for a, c in zip(foot, lo)]); B.sheet(b, 'glass', [[a, c] for a, c in zip(lo, hi)]); b.soft.add('glass')
    for a, c, m in ((hi, eave, 'white'), (eave, over, 'white')): B.sheet(b, m, [[p, q] for p, q in zip(a, c)])
    b.tube('white', eave, .03, 8); b.tube('white', lo, .022, 6)
    # its roof, teak within a white edge
    n = len(over) - 1; rows = []
    for i in range(n // 2 + 1):
        a, c = over[i], over[n - i]; rows.append([V((a.x, lerp(a.y, c.y, k / 14), lerp(a.z, crown(a.x) + .02, 1 - abs(k / 7 - 1) ** 2.6))) for k in range(15)])
    B.sheet(b, 'white', rows, flip=True); b.soft.add('white')
    B.sheet(b, 'teak', [[p + V((0, 0, .012)) for p in r[2:13]] for r in rows if 8.1 < r[0].x < 14.15], flip=True)
    for k in range(3, 12): b.tube('caulk', [r[k] + V((0, 0, .016)) for r in rows if 8.15 < r[0].x < 14.1], .005, 4, caps=False)
    # panes: slender bars in the long window
    for i in (9, 14, 20, 27, 45, 52, 58, 63): b.tube('frame', [lo[i], hi[i]], .016, 6)
    for x, w in ((9.0, .0), (11.6, .27), (13.2, .27)):
        if w: b.box('steel', (x - w, -w, crown(x) + .02), (x + w, w, crown(x) + .07)); b.box('glass', (x - w + .04, -w + .04, crown(x) + .06), (x + w - .04, w - .04, crown(x) + .08))
    for s in SIDES: b.tube('steel', [(8.6, s * 1.25, crown(8.6) + .06), (8.65, s * 1.25, crown(8.6) + .13), (12.9, s * 1.12, crown(12.9) + .13), (12.95, s * 1.12, crown(12.9) + .06)], .014, 6)
    # the folded spray hood over the way below
    fold = lambda x, z, w, d: [V((x, v * w, z - d * abs(v) ** 3)) for v in np.linspace(-1, 1, 13)]; R = [fold(9.72, 2.74, .70, .06), fold(9.76, 3.10, .68, .10), fold(9.9, 3.18, .68, .10), fold(10.5, 3.12, .66, .12), fold(10.68, 2.84, .66, .06)]
    B.sheet(b, 'canvas', R, flip=True); b.soft.add('canvas')
    for s in SIDES: b.tube('steel', [(9.76, s * .68, 3.02), (8.5, s * .72, 2.98), (8.2, s * .74, 2.58)], .014, 6)
    b.box('frame', (6.93, -.42, 1.45), (7.0, .42, 2.35))
    # the bulkhead at the cockpit end
    B.sheet(b, 'white', [[V((AFT, p.y, SOLE)), V((AFT, p.y, crown(AFT) + .02 - .2 * abs(p.y / 1.8) ** 2.6))] for p in [V((0, y, 0)) for y in np.linspace(-1.72, 1.72, 11)]], flip=True)
    # the coach roof before the mast
    R = []
    for x in np.linspace(12.2, 21, 52):
        w = min(half(x) - .62, table([(12.2, 2.35), (14.3, 2.12), (16, 1.80), (18, 1.25), (21, .55)])(x)); R.append([V((x, v * w, deck(x) + .012 + hump(x) * (1 - abs(v) ** 4.5))) for v in np.linspace(-1, 1, 19)])
    B.sheet(b, 'white', R, flip=True); B.sheet(b, 'teak', [[p + V((0, 0, .008)) for p in r[2:17]] for r in R], flip=True)
    for k in range(3, 16): b.tube('caulk', [r[k] + V((0, 0, .013)) for r in R], .005, 4, caps=False)
    top = lambda x: deck(x) + hump(x) + .012
    b.lathe('white', on(2.4).x, 0, [(.62, 2.12), (.58, 2.26), (.32, 2.34), (.27, 2.40)], 24)
    for x, w in ((16.9, .33), (19.0, .30)): b.box('steel', (x - w, -w, top(x) - .02), (x + w, w, top(x) + .045)); b.box('glass', (x - w + .05, -w + .05, top(x) + .03), (x + w - .05, w - .05, top(x) + .055))


def cockpit(b):
    x0, x1 = WELL; xs = np.linspace(1.6, x1, 26); inn = lambda x: wide(x) - .34
    for s in SIDES:
        rows = [[V((x, s * (wide(x) + .06), deck(x) - .02)), V((x, s * wide(x), coam(x) - .05)), V((x, s * (wide(x) - .06), coam(x))), V((x, s * inn(x), coam(x)))] for x in xs]; B.sheet(b, 'white', rows, flip=s < 0)
        B.sheet(b, 'white', [[V((x, s * inn(x), coam(x))), V((x, s * inn(x), SOLE if x >= x0 else coam(x) - .02))] for x in xs if x >= x0 - .1], flip=s < 0)
        q = [rows[-1][0], rows[-1][1], rows[-1][2], rows[-1][3], V((x1, s * inn(x1), deck(x1)))]; b.poly('white', q if s < 0 else q[::-1]); b.poly('white', [p - V((.01, 0, 0)) for p in (q[::-1] if s < 0 else q)])
        # the seats, forward round the table; the helm places aft
        f = lambda u, v: (u, s * v); q = [f(4.85, .72), f(6.75, .72), f(6.75, 1.34), f(4.85, 1.22)]; b.box('white', (4.85, min(s * .72, s * 1.4), SOLE), (6.75, max(s * .72, s * 1.4), 1.58)); seat(b, 'cushion', q if s > 0 else q[::-1], 1.58, 1.70)
        q = [f(4.85, 1.24), f(6.75, 1.36), f(6.75, 1.50), f(4.85, 1.38)]; seat(b, 'cushion', q if s > 0 else q[::-1], 1.70, 2.14)
        b.box('white', (3.62, s * .92 - .16, SOLE), (3.86, s * .92 + .16, 2.10)); b.box('frame', (3.66, s * .92 - .13, 2.10), (3.86, s * .92 + .13, 2.20)); c = V((3.52, s * .92, 2.08)); b.tube('steel', [c + V((-.02, .52 * math.cos(t), .52 * math.sin(t))) for t in np.linspace(0, 6.284, 33)], .015, 6)
        for k in range(6): t = math.pi * k / 3; b.tube('steel', [c, c + V((-.02, .52 * math.cos(t), .52 * math.sin(t)))], .008, 4)
        for x in (4.55, 6.2): b.lathe('steel', x, s * (wide(x) - .18), [(.12, coam(x)), (.085, coam(x) + .10), (.11, coam(x) + .20), (0, coam(x) + .21)], 14)
    b.box('teak', (x0, -1.55, SOLE - .04), (x1, 1.55, SOLE)); b.box('teak', (5.0, -.36, 1.86), (6.45, .36, 1.92)); b.box('white', (5.2, -.09, SOLE), (6.2, .09, 1.86))
    b.box('white', (2.3, -1.15, SOLE), (x0 + .02, 1.15, coam(2.6) - .06)); seat(b, 'cushion', [(2.35, -1.05), (3.0, -1.05), (3.0, 1.05), (2.35, 1.05)], coam(2.6) - .06, coam(2.6) + .06)
    B.sheet(b, 'white', [[V((1.6, y * 1.15, deck(1.6) - .02)), V((1.62, y * 1.12, coam(1.7))), V((2.36, y * 1.10, coam(2.4) - .03))] for y in np.linspace(-1, 1, 5)], flip=True)


def rig(b):
    a, c = MAST; b.tube('spar', [a, on(20), c], [.20, .19, .13], 18, flat=.72); b.box('spar', tuple(c + V((-.35, -.06, -.12))), tuple(c + V((.30, .06, .02)))); b.tube('stripe', [on(3) + V((-.215, 0, 0)), on(29.5) + V((-.155, 0, 0))], .018, 5)
    tips = {}
    for i, (z, h) in enumerate(SPREAD):
        for s in SIDES: tips[i, s] = q = on(z) + V((-.36 * h, s * h, .05)); b.tube('spar', [on(z) + V((-.05, 0, 0)), q], [.075, .035], 10, flat=.45)
    foot = lambda s, dx=0, dy=0: V((13.95 + dx, s * (half(13.95) - .10 - dy), rail(13.95) - .02))
    for s in SIDES:
        for P, r in (([on(30.3), tips[2, s], tips[1, s], tips[0, s], foot(s)], .014), ([on(23.7), tips[1, s]], .010), ([on(16.7), tips[0, s]], .010), ([on(9.7), foot(s, .25, .15)], .012), ([c + V((-.3, 0, 0)), V((1.0, s * 1.28, 1.6))], .010), ([on(23.9), V((9.2, s * (half(9.2) - .12), 1.62))], .007)):
            for p, q in zip(P, P[1:]): b.tube('wire', [p, q], r, 6)
        for d in ((0, 0), (.25, .15)): p = foot(s, *d); b.tube('steel', [p, p + V((0, 0, .42))], .028, 8)
    # her two headsails, rolled on their stays; the drums under them
    for (p, q), r in zip(STAYS, (.085, .070)):
        d = (q - p).normalized(); b.tube('sail', [p + d * .55, p + d * 1.6, p.lerp(q, .5), q - d * .5], [.05, r, r * .9, .035], 12); b.tube('wire', [p, q], .012, 6); b.tube('iron', [p + d * .18, p + d * .42], .13, 16); b.tube('seam', [p.lerp(q, t) + V((math.cos(t * 160) * r, math.sin(t * 160) * r, 0)) * .97 for t in np.linspace(.06, .95, 640)], .006, 4)
    # the boom, deep and round, with the corner of the mainsail that stands out of the mast
    a, c = BOOM; d = (c - a).normalized(); up = V((0, 0, 1)); n = 14
    R = [[a + d * x + V((0, .17 * k * math.cos(t), .235 * k * math.sin(t))) for t in np.linspace(0, 2 * math.pi, n + 1)] for x, k in ((0, .55), (.15, .9), (.6, 1), (9.2, 1), (9.55, .93), (9.72, .7), (9.78, .15))]; B.sheet(b, 'spar', R); b.soft.add('spar')
    q = [on(6.65) + V((-.17, 0, 0)), on(4.95) + V((-.17, 0, 0)), a + d * 1.35 + up * .22, a + d * 1.22 + up * .34]
    for o, f in ((.012, 0), (-.012, 1)): p = [v + V((0, o, 0)) for v in q]; b.poly('sail', p if f else p[::-1])
    b.tube('iron', [a + d * 3.35 - up * .26, V((14.62, 0, 2.60))], .055, 10); b.tube('iron', [a, on(4.72)], .10, 10)
    for dy in (-.1, .1): B.rope(b, c - d * .55 - up * .2, (4.55, dy * 2.2, 2.2), r=.012)
    B.block(b, c - d * .55 - up * .3, .07); B.rope(b, a + d * 5.9 - up * .22, (9.4, .3, 3.15), r=.009); b.tube('wire', [c - up * -.1, on(30.9)], .006, 4)
    # on the fore side of the mast: the pole, two domes of the radar, lamps; aerials at the top
    f = lambda z, o=.24: on(z) + V((o, 0, 0)); b.tube('spar', [f(2.85, .30), f(13.3, .30)], .075, 12); b.tube('iron', [f(13.2, .30), f(13.45, .30)], .085, 10); b.tube('iron', [f(2.6, .30), f(2.9, .30)], .085, 10)
    for z, r in ((16.45, .33), (15.45, .33)): p = f(z, .50); b.box('spar', tuple(p + V((-.4, -.08, -.14))), tuple(p + V((.1, .08, -.08)))); b.lathe('float', p.x, 0, [(r * .85, z - .08), (r, z), (r, z + .12), (r * .8, z + .22), (0, z + .25)], 20)
    for z in (12.6, 21.5): b.ball('lamp', f(z, .20), .07, 10, 7)
    b.ball('lamp', c + V((-.05, 0, .10)), .06, 10, 7); b.tube('wire', [c + V((-.2, 0, 0)), c + V((-.22, 0, .85))], .008, 5); b.tube('iron', [c + V((.2, 0, .02)), c + V((.62, 0, .16))], .010, 5); b.tube('iron', [c + V((.62, 0, .16)), c + V((.62, 0, .34))], .010, 5)


def gear(b):
    for s in SIDES:
        g = lambda x, h: V((x, s * (half(x) - .07), rail(x) + h))
        for x in XS: b.tube('steel', [g(x, -.03), g(x, .78)], .014, 7)
        for h, r in ((.77, .006), (.42, .005)): b.tube('steel', [g(x, h) for x in np.linspace(2.0, 23.0, 60)], r, 5)
        # an open pulpit each side of the stays, the pushpit aft
        b.tube('steel', [g(22.9, 0), g(23.0, .74), V((23.3, s * .60, 2.80)), V((23.75, s * .42, 2.82)), V((24.0, s * .36, 2.70)), V((24.05, s * .30, 2.0))], .018, 8); b.tube('steel', [g(23.0, .42), V((24.03, s * .33, 2.42))], .013, 6)
        b.tube('steel', [g(2.0, .78), g(1.2, .80), V((.75, s * 1.38, 2.36)), V((.72, s * .85, 2.36)), V((.72, s * .85, 1.56))], .018, 8); b.tube('steel', [g(2.0, .42), g(1.2, .43), V((.75, s * 1.38, 1.98)), V((.72, s * .85, 1.98))], .013, 6); b.tube('steel', [V((.78, s * 1.36, 1.5)), V((.75, s * 1.38, 2.36))], .015, 6)
        for x in (1.5, 8.0, 14.0, 23.2): p = g(x, .05) - V((0, s * .02, 0)); b.tube('steel', [p - V((.17, 0, 0)), p + V((.17, 0, 0))], .022, 8)
        b.ball('navred' if s > 0 else 'navgreen', V((23.75, s * .42, 2.76)), .06, 10, 7)
        for x in (7.6, 8.6): b.lathe('steel', x, s * 2.45, [(.10, deck(x)), (.07, deck(x) + .08), (.09, deck(x) + .16), (0, deck(x) + .17)], 12)
    # the stem head: anchor, its rollers, the short sprit
    b.plate('iron', [(23.7, -.24, 2.04), (25.15, -.15, 2.12), (25.15, .15, 2.12), (23.7, .24, 2.04)], (0, 0, .07)); b.tube('spar', [(24.6, 0, 2.21), (26.35, 0, 2.27)], .075, 12)
    b.tube('steel', [(25.0, .16, 2.10), (24.55, .16, 1.62)], .035, 8); b.plate('steel', [(25.05, .16, 1.72), (24.62, -.05, 1.46), (24.52, .16, 1.38), (24.62, .37, 1.46)], (.03, 0, .035)); b.lathe('steel', 22.0, 0, [(.17, deck(22)), (.15, deck(22) + .15), (.09, deck(22) + .22), (.13, deck(22) + .34), (0, deck(22) + .36)], 14)
    b.box('steel', (20.6, -.36, deck(20.6)), (21.3, .36, deck(21) + .06))
    # ring buoy and raft at the stern, the ensign, coils of line
    b.tube('float', [(.98, 1.45 + .05 * math.cos(t), 2.12 + .27 * math.sin(t)) if 0 else (1.35 + .27 * math.cos(t), -1.80, 2.10 + .27 * math.sin(t)) for t in np.linspace(-1.2, 4.34, 22)], .07, 10)
    a, c = V((.70, .60, 1.56)), V((.42, .62, 4.05)); b.tube('teak', [a, c], [.022, .014], 8); d = (a - c).normalized()
    fly = lambda u, t, o=0.: c + d * (.06 + .74 * t) + V((-.30 * u + .06 * math.sin(4.5 * u) + o, .72 * u, -.38 * u * u - .06 * t * u))
    R = [[fly(u, t) for t in np.linspace(0, 1, 5)] for u in np.linspace(0, 1, 14)]; B.sheet(b, 'flagred', R); B.sheet(b, 'flagred', [[p + V((.004, 0, 0)) for p in r] for r in R], flip=True)
    for o, f in ((-.008, True), (.012, False)):
        for k in range(5):
            t0 = 2 * math.pi * k / 5 + .3; P = [(.5 + (r * math.cos(t0) - q * math.sin(t0)) / .80, .5 + (r * math.sin(t0) + q * math.cos(t0)) / .74) for r, q in ((0, 0), (.12, -.05), (.20, 0), (.12, .06))]; pts = [fly(u, t, o) for u, t in P]; b.poly('white', pts[::-1] if f else pts)
    for x, y in ((16.2, .75), (16.2, -.75), (2.0, .6)): B.coil(b, x, y, (deck(x) + hump(x) if x > 10 else coam(x)) + .03, .18, 3, .018)


LAMPS = [('point', (x, y, 2.05), None, Y.WARM, 9) for x in (5.6,) for y in (-.55, .55)] + [('point', (3.3, 0, 2.25), None, Y.WARM, 8), ('point', (8.9, 0, 3.05), None, Y.WARM, 4)] + [('point', (x, s * (half(x) - .45), deck(x) + .30), None, Y.WARM, 2.0) for x in (8.4, 10.6, 12.8, 16.6) for s in SIDES] \
    + [('spot', (14.75, s * .55, 2.65), (-.35, -s * .28, 6), Y.WARM, 70) for s in SIDES] + [('spot', (12.0, s * .5, 3.1), (-.3, -s * .5, 1.6), Y.WARM, 16) for s in SIDES] + [('spot', (15.3, 0, 12.5), (3.0, 0, -9), Y.WARM, 60), *[('spot', (lerp(15.02, 13.85, (z - 1.9) / 29.4) + .05, s * h * .75, z - .1), (.25, -s * h * .22, -5), Y.WARM, w) for z, h, w in ((10.04, 2.51, 45), (17.0, 2.20, 45), (24.07, 1.36, 30)) for s in SIDES], ('point', (.35, 0, 1.0), None, Y.WARM, 5)] \
    + [('point', (23.6, .85, 2.8), None, (1.0, .04, .02), 2), ('point', (23.6, -.85, 2.8), None, (.03, 1.0, .25), 1.6)]
# washed and polished: a little salt and grey in the corners, her teak silvering, a faint line at the water
AGE = {'hull': (.5, 1.2, .25, 0), 'boot': (2.0, 3.0, .2, .4), 'white': (.5, 1.5, .25, 0), 'teak': (2.2, 3.0, 0, 0), 'sail': (1.2, 1.6, 0, 0), 'canvas': (1.4, 1.8, 0, 0), 'spar': (.4, 1.2, .25, 0), 'cushion': (1.2, 1.6, 0, 0), 'tube': (1.5, 2.5, 0, 0), 'float': (1.0, 1.8, 0, 0),
       'steel': (.3, 1.0, .5, 0), 'iron': (.5, 2.0, 1.0, 0), 'glass': (.2, .6, 0, 0), 'motor': (1.2, 1.5, 0, 0), 'flagred': (.7, .8, 0, 0), 'stripe': (1.2, 1.5, 0, 0), 'rope': (1.0, 2.0, 0, 0)}


def names():
    a, c = BOOM; d = (c - a).normalized()

    def boom(x, z):                                                                        # along the round side of the boom
        def side(s): return lambda u, v: (lambda t: a + d * (x + (u if s > 0 else -u)) + V((0, s * (.17 * math.cos(t) + .030), .235 * math.sin(t))))(math.asin(max(-.95, min(.95, (z + v) / .235))))
        return side
    top = lambda x: lambda s: lambda u, v: H.at(H.u(x[s > 0] - s * u, 1.42 + v), 1.42 + v, s, .008)
    b = boom({1: 3.0, -1: 0}[1], -.085); left = lambda s: (lambda u, v: b(s)(u if s > 0 else u - 4.6, v))
    q = top((16.05, 17.75))
    return [('追風  WINDCHASER', .20, 'slate', [left(1), left(-1)]), ('追風 WINDCHASER', .15, 'slate', [q(1), q(-1)])]


def build(look='grey', pose='port'):
    K.reset_scene(40); coll = bpy.data.collections.new('Sloop'); bpy.context.scene.collection.children.link(coll); b = B.Batch()
    hull(b); saloon(b); cockpit(b); rig(b); gear(b)
    B.finish(b, DAY, look, coll, LAMPS, names(), age=.18, weed=(.0, .13), panes=((1.0, .66, .34), .45, True), table=AGE)
    return coll


if __name__ == '__main__':
    c = (12.2, 0, 14.4)
    B.run(build, 'sloop', L, 6.4, TOP, {'port': ((0, 1, 0), 36.5, c, (2000, 2000)), 'starboard': ((0, -1, 0), 36.5, c, (2000, 2000)), 'bow': ((1, 0, 0), 36.5, c, (700, 2000)), 'stern': ((-1, 0, 0), 36.5, c, (700, 2000)), 'top': ((0, 0, 1), 30, (12.2, 0, 0), (2400, 720)),
        **{f'a_{e}_{n}': ((.75 * d, .62 * s, .42), 38, (12.0, 0, 13.6), (1300, 1300)) for e, d in (('bow', 1), ('stern', -1)) for n, s in (('port', 1), ('starboard', -1))},
        'near': ((.62, -.72, .40), 15, (14.5, 0, 2.6), (1600, 1100)), 'aft': ((-.72, -.62, .42), 12, (4.2, 0, 2.2), (1600, 1100))}, HERE)
