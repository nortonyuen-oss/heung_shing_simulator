"""紅帆船 three-masted Chinese junk with red battened sails, true to scale (metres).

python junk.py [--look grey|day|night] [--out DIR] [--only view,view] [--samples 40] [--save]

The Duk Ling (鴨靈號), measured from two photographs, one from her starboard beam and one from her starboard quarter: both
cameras solved together with her three masts on her centreline, her transom square across her and the life rings on it
(76 cm) for the scale. She comes out 19.2 m from the stern gallery to the tip of the bow; what is written of her says 18 m
or 70 ft. The two photographs, taken years apart, put her masts and sails within about half a metre of each other."""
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

L, TOP = 19.2, 12.7

DAY = {'hull': ((.055, .026, .014), .7), 'wale': ((.013, .010, .009), .65), 'red': ((.36, .040, .016), .6), 'boot': ((.018, .014, .013), .7), 'plank': ((.12, .052, .022), .7), 'inner': ((.10, .045, .02), .75), 'cap': ((.20, .10, .045), .65), 'dark': ((.016, .012, .010), .65),
       'deck': ((.22, .12, .06), .8), 'canopy': ((.50, .26, .19), .75), 'house': ((.12, .055, .025), .65), 'frame': ((.10, .045, .02), .6), 'glass': ((.02, .03, .035), .1), 'mast': ((.030, .020, .015), .55), 'spar': ((.10, .05, .025), .7), 'bamboo': ((.36, .25, .12), .6),
       'sail': ((.60, .070, .026), .85), 'bunt': ((.42, .034, .015), .85), 'patch': ((.42, .038, .018), .9), 'patch2': ((.64, .125, .055), .9), 'sign': ((.05, .02, .012), .5), 'flap': ((.62, .56, .46), .85), 'rope': ((.10, .08, .06), .9), 'line': ((.50, .45, .36), .9), 'wire': ((.03, .03, .03), .6), 'iron': ((.05, .045, .04), .55), 'steel': ((.4, .4, .4), .4), 'rubber': ((.012, .012, .012), .85),
       'float': ((.78, .17, .03), .5), 'white': ((.78, .77, .72), .5), 'seat': ((.26, .13, .06), .6), 'sack': ((.46, .36, .22), .9), 'lamp': ((.85, .85, .8), .2), 'bulb': ((.9, .85, .7), .15)}

H = B.Hull(stern=[(-1.2, 4.1), (0, 3.22), (1.0, 2.42), (1.55, 1.62), (1.95, 1.22), (2.6, .30), (2.85, 0), (4, -.05)], stem=[(-1.2, 15.9), (0, 17.07), (1.04, 17.63), (1.7, 18.12), (2.5, 18.8), (3.2, 19.2)],
           rail=[(0, 2.85), (1, 2.60), (3, 2.10), (5, 1.62), (6.8, 1.28), (8.4, 1.07), (10, .97), (11.2, 1.05), (12.6, 1.22), (13.9, 1.42), (15.2, 1.72), (16.6, 2.15), (18, 2.58), (19.2, 2.86)],
           top=[(0, 2.12), (1, 2.26), (3, 2.50), (6, 2.70), (9, 2.75), (12, 2.66), (14.5, 2.45), (16.5, 2.20), (17.8, 1.90), (18.6, 1.42), (19.2, .62)],
           water=[(0, 1.72), (1.9, 2.18), (5, 2.55), (9.2, 2.58), (13.6, 1.98), (16.7, 1.0), (19.2, .06)],
           bottom=[(0, .4), (4, 1.3), (9, 1.5), (14, .7), (19.2, .04)], flare=[(0, .52), (3, .62), (9, .70), (14, .55), (17, .34), (19.2, .16)], keel=-1.2, boot=0)
# the painted bands on her side, against x: over the red, under the red; and the rubbing strakes
red = table([(1.5, 1.55), (2.5, 1.30), (5, .76), (6.7, .33), (8.5, .13), (10.4, .11), (12.5, .46), (14.2, .85), (15.8, 1.10), (17.6, 1.20)])
low = table([(3, -.06), (9, -.04), (11, .03), (13.5, .30), (15.5, .52), (17.4, .64)])
wale = table([(0, 2.62), (.9, 2.39), (3, 1.88), (5, 1.45), (6.8, 1.07), (8.4, .88), (10.4, .82), (12.4, 1.0), (13.9, 1.2), (15.5, 1.5), (17, 1.78), (18.6, 2.2)])
# over the rail: her planked bulwark aft, the hand rail that runs on from it, and the wings of her bow
bulwark = lambda x: (3.52 - .20 * x if x < .84 else BUL(x))
BUL = table([(.84, 2.98), (3.1, 2.66), (4.3, 2.38), (5.95, 1.95)])
hand = table([(0, 3.55), (.8, 3.41), (2.9, 2.90), (4.8, 2.65), (6.8, 2.31), (8.25, 2.20), (10.1, 2.17), (11.45, 2.28)])
wing = table([(14.6, 0), (16.2, .12), (18, .28), (19.2, .34)])
poop = table([(0, 2.42), (3, 2.05), (6, 1.95)]); waist = table([(5.9, .80), (13.5, .80), (15, 1.15), (17, 1.65), (19.2, 2.2)])
POSTS = (6.9, 8.5, 10.2, 11.45, 12.45); HALF = 1.95
edge = lambda x: lerp(3.08, 2.97, max(0, (x - 9) / 5.6))                                  # the canopy's edge, and its crown over that
FRONT = lambda y: 13.95 + 1.35 * (1 - (abs(y) / HALF) ** 2.4)
MASTS = {'main': ((12.18, 0, 0), (11.65, 0, 12.6), .20, .11), 'fore': ((17.25, 0, 1.4), (17.75, 0, 9.6), .145, .075), 'mizzen': ((.62, 0, 2.3), (1.02, 0, 7.9), .10, .06)}
# the sails, seen from the side: each spar's after and forward end, from the yard down to the boom
SAILS = {'main': [((9.50, 11.6), (12.70, 8.90)), ((7.00, 9.10), (13.03, 7.75)), ((6.00, 6.60), (13.45, 6.40)), ((5.25, 4.18), (14.05, 4.12))],
         'fore': [((16.60, 8.72), (18.15, 6.98)), ((15.30, 7.02), (18.48, 6.24)), ((14.75, 5.34), (18.83, 5.16)), ((14.47, 3.74), (19.80, 4.08))],
         'mizzen': [((-.30, 8.02), (1.35, 6.25)), ((-1.27, 6.82), (1.48, 6.02)), ((-1.50, 5.68), (1.68, 5.52)), ((-1.80, 4.52), (2.00, 4.72))]}
PATCHES = {'main': [(0, .24, .33, .50, .74, 'patch'), (1, .55, .66, .22, .40, 'patch2'), (2, .74, .83, .32, .50, 'patch'), (2, .22, .29, .55, .80, 'patch2')],
           'fore': [(0, .34, .46, .52, .76, 'patch2'), (2, .24, .36, .28, .48, 'patch')], 'mizzen': [(1, .18, .32, .32, .60, 'patch')]}   # mends: panel, from the leech, down, cloth
SIDE = {'main': -.30, 'fore': -.24, 'mizzen': -.19}                                       # they hang to starboard of the masts
RINGS = ((1.55, 3.27), (-.75, 3.27))
TYRES = ((6.15, .72, .37), (6.95, .65, .37), (8.6, .62, .34), (10.65, .60, .37), (11.4, .63, .37), (13.35, .98, .43), (15.75, 1.42, .43))
BEAM = 18.35


def on(f, u):
    """the height of the line f (against x) where the station u crosses it."""
    z = f(u * L)
    for _ in range(12): z = f(H.x(u, z))
    return min(z, H.zr(u))


def side_y(x):
    return H.top(x / L)


def along(f, x0, x1, side, out=0.0, n=60):
    """points on her planking along the line f."""
    P = []
    for x in np.linspace(x0, x1, n):                                                       # it ends on the corner of her transom and of her bow
        z = f(x); u = H.u(x, z)
        if u <= 0: P = [H.at(0, z, side, out)]; continue
        P.append(H.at(min(u, 1), z, side, out))
        if u >= 1: break
    return [p for i, p in enumerate(P) if not i or (p - P[i - 1]).length > .03]


def over(f, x0, x1, side, out=0.0, n=40):
    """points above the rail, straight up from it."""
    P = []
    for x in np.linspace(x0, x1, n): P.append(V((x, side * (side_y(x) + out), f(x))))
    return P


def hull(b):
    n = 96; us = [lerp(i / n, .5 - .5 * math.cos(math.pi * i / n), .65) for i in range(n + 1)]
    cuts = [lambda u: H.keel, lambda u: min(on(low, u), on(red, u)), lambda u: on(red, u), lambda u: max(on(wale, u) - .02, on(red, u)), H.zr]
    for mat, lo, hi, m in (('boot', *cuts[0:2], 7), ('red', *cuts[1:3], 7), ('wale', *cuts[2:4], 6), ('hull', *cuts[3:5], 5)):
        for s in SIDES: B.sheet(b, mat, [[H.at(u, z, s) for z in np.linspace(lo(u), hi(u), m)] for u in us], flip=s < 0)
        b.soft.add(mat)
    z = np.linspace(H.keel, H.zr(0), 26); B.sheet(b, 'wale', [[H.at(0, h, -1) for h in z], [H.at(0, h, 1) for h in z]])
    z = np.linspace(H.keel, H.zr(1), 20); B.sheet(b, 'wale', [[H.at(1, h, -1) for h in z], [H.at(1, h, 1) for h in z]], flip=True)
    for s in SIDES:
        B.sweep(b, 'cap', H.edge(s, 5.9, 19.2, .03, 0), .24, .09); B.sweep(b, 'wale', H.edge(s, 0, 6.1, .0, .03), .12, .14)
        B.sweep(b, 'plank', along(wale, 0, 19.2, s, .04), .10, .13); B.sweep(b, 'wale', along(lambda x: wale(x) - .28, 0, 19.2, s, .035), .10, .15)
        B.sweep(b, 'cap', along(lambda x: red(x) + .05, 1.2, 19.2, s, .03), .07, .09)
        for x in np.arange(1.2, 17.8, .55): z = wale(x) - .11; q = H.at(H.u(x, z), z, s, .0); b.ball('iron', q, .035, 6, 4)
        # her stern's corner timbers, and the bow's: two heavy planks either side of the flat face
        B.sweep(b, 'wale', [H.at(0, z, s, -.02) - V((.03, 0, 0)) for z in np.linspace(-1.1, 2.8, 24)], .14, .12, up=V((1, 0, 0)))
        B.sweep(b, 'wale', [H.at(1, z, s, .01) + V((.03, 0, 0)) for z in np.linspace(-.6, 2.86, 16)], .12, .12, up=V((1, 0, 0)))
    for y in (-1.35, -.48, .48, 1.35): B.sweep(b, 'hull', [V((H.stern(z) - .03, y * lerp(.86, 1, z / 2.7), z)) for z in np.linspace(-.5, 2.62, 20)], .11, .10, up=V((1, 0, 0)))
    B.sheet(b, 'hull', [[V((H.stern(z) - .035, y, z)) for z in np.linspace(1.98, 2.62, 6)] for y in np.linspace(-1.78, 1.78, 9)])
    # the rudder, under water, its post up through the counter
    b.plate('wale', [(3.0, -.05, .15), (4.05, -.05, -1.15), (4.0, -.05, -1.9), (2.5, -.05, -1.9), (2.35, -.05, -.4)], (0, .10, 0)); b.tube('wale', [(3.45, 0, -1.1), (1.35, 0, 2.3)], .10, 8)
    H.deck(b, 'deck', .15, 5.95, poop, .10, 24); H.deck(b, 'deck', 5.9, 18.1, waist, .10, 50); H.lining(b, 'inner', 5.9, 19.0, waist, .10); H.bulkhead(b, 'inner', 5.95, .8, 1.95, .10, 1)


def works(b):
    """what stands on her rail: the bulwark aft, the stern gallery, the hand rail, the wings and the head beam of her bow."""
    for s in SIDES:
        for x0, x1 in ((0, .84), (.84, 5.95)):
            xs = np.linspace(x0 + 1e-3, x1 - 1e-3, 24)
            for o, m in ((0, 'plank'), (-.07, 'inner')): B.sheet(b, m, [[V((x, s * (side_y(x) + o), z)) for z in np.linspace(H.rail(x) - .04, bulwark(x), 5)] for x in xs], flip=(s < 0) != (o < 0))
            for k in (.33, .66): B.sweep(b, 'hull', [V((x, s * (side_y(x) + .012), lerp(H.rail(x), bulwark(x), k))) for x in xs[1:-1]], .03, .025)
            B.sweep(b, 'cap', [V((x, s * (side_y(x) - .03), bulwark(x) + .02)) for x in xs], .13, .06)
        B.sweep(b, 'plank', [V((5.95, s * (side_y(5.95) - .02), z)) for z in (1.42, 2.40)], .14, .14, up=V((0, 1, 0)))
        B.sweep(b, 'cap', over(hand, 0, 11.45, s, -.04, 60), .11, .10)
        for x in (.86, 2.0, 3.1, 4.3, 5.2): B.sweep(b, 'plank', [V((x, s * (side_y(x) - .05), z)) for z in (bulwark(x), hand(x))], .09, .09, up=V((0, 1, 0)))
        B.spar(b, 'plank', (5.98, s * (side_y(6) - .05), hand(6) - .04), (6.85, s * 2.12, 1.30), .08)
        # the wings: her sides carried up over the rail to the tip
        xs = np.linspace(14.6, L, 30); at = lambda x, t, o: H.at(x / L, H.zr(x / L), s, o) + V((0, 0, wing(x) * t))
        for o, m in ((0, 'dark'), (-.06, 'inner')): B.sheet(b, m, [[at(x, t, o) for t in np.linspace(-.02, 1, 4)] for x in xs], flip=(s < 0) != (o < 0))
        B.sweep(b, 'dark', [at(x, 1, -.03) + V((0, 0, .02)) for x in xs], .12, .07)
    q = H.at(1, H.zr(1), 1); B.sheet(b, 'dark', [[V((q.x + .02, y, q.z + h)) for h in (-.05, .36)] for y in (-.64, .64)], flip=False); B.sheet(b, 'inner', [[V((q.x - .05, y, q.z + h)) for h in (-.05, .36)] for y in (-.64, .64)], flip=True); b.box('dark', (q.x - .08, -.70, q.z + .32), (q.x + .06, .70, q.z + .40))
    # the head beam, across her bow and out past both sides, tyres on its ends
    z = 2.68; b.box('dark', (BEAM - .13, -1.78, z - .12), (BEAM + .13, 1.78, z + .12))
    for s in SIDES:
        B.tyre(b, (BEAM + .05, s * 1.88, z - .05), (0, s, 0), .36, .20); b.tube('rubber', [(BEAM - .60, s * 1.98, z - .48), (BEAM + .02, s * 1.92, z - .30)], .13, 12); B.rope(b, (BEAM - .2, s * 1.95, z - .36), (BEAM - .1, s * 1.76, z + .12), r=.02)
    # the stern gallery: boards behind, three rails and their posts in front, the two life rings
    x = -.02; b.box('dark', (x + .05, -2.05, 2.88), (x + .09, 2.05, 3.52)); b.box('cap', (x - .10, -2.18, 2.80), (x + .12, 2.18, 2.93)); b.box('cap', (x - .06, -2.16, 3.50), (x + .08, 2.16, 3.60)); b.box('plank', (x - .03, -2.1, 3.20), (x + .05, 2.1, 3.26))
    for y in (-2.1, -1.25, -.42, .42, 1.25, 2.1): b.box('plank', (x - .05, y - .05, 2.9), (x + .07, y + .05, 3.52))
    for y, h in RINGS:
        for k in range(24):
            w0, w1 = 2 * math.pi * k / 24, 2 * math.pi * (k + 1) / 24
            b.tube('white' if k % 6 == 0 else 'float', [(x - .12, y + .315 * math.cos(w), h + .315 * math.sin(w)) for w in (w0, w1)], .065, 8)
    b.box('sign', (-.115, -.30, 2.97), (-.07, 1.10, 3.49)); b.box('cap', (-.122, -.33, 2.94), (-.065, 1.13, 2.975)); b.box('cap', (-.122, -.33, 3.485), (-.065, 1.13, 3.52))
    for y in (-1.7, 1.7): B.sweep(b, 'plank', [(x + .02, y, 3.5), (x + .02, y, 3.95)], .08, .08, up=V((1, 0, 0)))


def canopy(b):
    """the hard awning over her waist, rounded at the front, its posts, side cloths and lamps."""
    m = 18; ys = [HALF * math.sin(math.pi / 2 * k / m) for k in range(-m, m + 1)]; n = 24
    crown = lambda x, y: edge(x) + .17 * (1 - (abs(y) / HALF) ** 2)
    rows = [[V((lerp(5.3, FRONT(y), i / n), y, crown(lerp(5.3, FRONT(y), i / n), y))) for y in ys] for i in range(n + 1)]
    B.sheet(b, 'canopy', rows, flip=True); B.sheet(b, 'inner', [[p - V((0, 0, .06)) for p in r] for r in rows]); b.soft.add('canopy')
    rim = [r[0] for r in rows] + rows[-1][1:-1] + [r[-1] for r in rows[::-1]] + rows[0][1:-1][::-1]; B.sweep(b, 'cap', [p - V((0, 0, .04)) for p in rim], .07, .12, closed=True)
    foot = lambda x: H.rail(x) + .05
    for s in SIDES:
        y = s * (HALF - .06)
        for x in POSTS + (5.45,): B.sweep(b, 'plank', [V((x, s * min(side_y(x) - .1, 2.30 if x > 6 else 1.9), foot(x) if x > 6 else 1.9)), V((x, y, edge(x) - .02))], .13, .13, up=V((0, 1, 0)))
        B.sweep(b, 'plank', [V((13.95, s * 2.0, foot(13.9))), V((13.9, y, edge(13.9)))], .09, .09, up=V((0, 1, 0)))
        B.sweep(b, 'plank', [V((x, y, edge(x) - .13)) for x in np.linspace(5.4, 13.95, 12)], .07, .14)
        for x in (6.15, 7.6, 9.2, 10.9): B.sweep(b, 'plank', [V((x, -y if s > 0 else y, edge(x) - .12)), V((x, 0, edge(x) + .06))], .06, .09)
        # small floodlights standing on it
        for x in (5.95, 7.7, 9.55, 11.5): b.box('iron', (x - .03, s * 1.5 - .03, edge(x)), (x + .03, s * 1.5 + .03, edge(x) + .20)); b.box('iron', (x - .17, s * 1.5 - .09, edge(x) + .18), (x + .17, s * 1.5 + .09, edge(x) + .29)); b.box('lamp', (x - .14, s * 1.59, edge(x) + .20), (x + .14, s * 1.60, edge(x) + .27))
        # the side cloths, laced from the eave to the hand rail, patched and slack
        for x0, x1, f, seed in ((6.98, 11.40, lambda x: hand(x) + .05, 1), (12.55, 13.90, lambda x: 2.42, 5)):
            P = [[V((x, s * (lerp(side_y(x) - .02 if x < 12 else 2.10, HALF + .02, t) + .035 * math.sin(3.1 * x + seed) * math.sin(math.pi * t) + .02 * math.sin(9 * x + 4 * t)), lerp(f(x) + .02 * math.sin(6 * x), edge(x) - .03, t))) for t in np.linspace(0, 1, 7)] for x in np.linspace(x0, x1, 40 if x1 - x0 > 2 else 14)]
            B.sheet(b, 'flap', P, flip=s < 0); B.sheet(b, 'flap', [[p - V((0, s * .012, 0)) for p in r] for r in P], flip=s > 0); b.soft.add('flap')
        for x in (6.0, 8.0, 10.0, 12.0, 13.6): B.hang(b, (x, s * 1.35, edge(x) + .02), .28)


def cabin(b):
    """the steering shelter aft, round the mizzen: windows all round under a flat roof."""
    w = .98; P = [(.60, -w), (2.72, -w), (2.72, w), (.60, w)]; z0, z1 = 2.05, 3.84
    W = B.house(b, 'house', P, P, z0, z1)
    for k, n in ((0, 3), (1, 2), (2, 3), (3, 2)): W[k].windows(n, .66, .93, .09, .10, f=.035)
    for q in W: q.plate('frame', 0, 1, .58, .62, 0, .05)
    b.box('plank', (.45, -w - .14, z1), (2.88, w + .14, z1 + .07)); b.box('cap', (.43, -w - .16, z1 + .015), (2.90, w + .16, z1 + .05))
    b.box('iron', (.95, .30, z1 + .07), (1.35, .70, z1 + .22)); b.box('iron', (2.0, -.2, z1 + .07), (2.25, .05, z1 + .17)); b.tube('iron', [(1.9, .6, z1 + .07), (1.9, .6, z1 + 1.1)], .012, 5)
    # the wheel stands before it, a bench each side
    b.box('house', (3.05, -.18, 2.04), (3.25, .18, 2.95))
    for r in (.30,): b.tube('cap', [(3.32, r * math.cos(t), 2.95 + r * math.sin(t)) for t in np.linspace(0, 6.284, 25)], .025, 6)
    for k in range(8): t = math.pi * k / 4; b.tube('cap', [(3.32, 0, 2.95), (3.32, .40 * math.cos(t), 2.95 + .40 * math.sin(t))], .014, 5)
    for s in SIDES: b.box('seat', (3.5, s * 1.75, poop(4) + .38), (5.6, s * 2.25, poop(4) + .44)); b.box('house', (3.55, s * 1.85, poop(4)), (5.55, s * 2.2, poop(4) + .38))


def masts(b):
    for n, (a, c, r0, r1) in MASTS.items():
        a, c = V(a), V(c); b.tube('mast', [a, a.lerp(c, .55), c], [r0, lerp(r0, r1, .4), r1], 14); b.tube('iron', [c - V((0, 0, .22)), c - V((0, 0, .10))], r1 * 1.5, 12); b.lathe('iron', c.x, 0, [(r1 * 1.2, c.z), (r1 * 1.5, c.z + .05), (r1 * .5, c.z + .14)], 10)
        for s in SIDES: B.block(b, c + V((.05, s * r1 * 2.2, -.30)), .07)
        b.ball('bulb', c + V((0, 0, .20)), .075, 10, 7)
    # partners where they come through
    b.lathe('cap', 12.02, 0, [(.36, 3.12), (.36, 3.29), (.24, 3.33)], 16); b.box('cap', (17.0, -.35, 1.72), (17.6, .35, 1.9))


def at_mast(n, z):
    a, c = (V(p) for p in MASTS[n][:2]); return a.lerp(c, (z - a.z) / (c.z - a.z))


def sails(b):
    for name, rows in SAILS.items():
        k = {'main': 1, 'fore': .62, 'mizzen': .5}[name]; y0 = SIDE[name]; R = random.Random(len(name)); ph = [R.uniform(0, 6.28) for _ in range(8)]
        sag = .34 * k                                                                     # how far the wind bellies it out to port

        def at(i, s, t, rows=rows, y0=y0, sag=sag, ph=ph, k=k):
            """a point on the panel under spar i: s from the leech forward, t down to the next spar."""
            (a, c), (d, e) = rows[i], rows[i + 1]
            x, z = (lerp(lerp(a[j], c[j], s), lerp(d[j], e[j], s), t) for j in (0, 1))
            m = math.sin(math.pi * t); x += .045 * k * m * (8 * max(0, .25 - s) - 5 * max(0, s - .8))            # both edges hollow between the spars
            f = .034 * k * (math.sin(9 * s + 5 * t + ph[i]) + .8 * math.sin(23 * s - 6 * t + ph[i + 4]) + .5 * math.sin(41 * s + 9 * t + ph[i + 2])) * m
            return V((x, y0 - sag * math.sin(math.pi * s) ** .8 * (.55 + .45 * m) * min(1, (i + t) * .9 + .25) * .55 + f, z))
        n, m = 56, 12
        for i in range(len(rows) - 1):
            g = [[at(i, s, t) for t in np.linspace(0, 1, m + 1)] for s in np.linspace(0, 1, n + 1)]
            B.sheet(b, 'sail', g); B.sheet(b, 'sail', [[p - V((0, .012, 0)) for p in r] for r in g], flip=True)
        b.soft.add('sail')
        for i in range(len(rows) - 1):                                                    # the seams between its cloths, the mends, a darker tabling round the edges
            for s in np.linspace(0, 1, 9)[1:-1]:
                for o in (-.008, .020): b.tube('bunt', [at(i, s, t) + V((0, o, 0)) for t in np.linspace(.02, .98, 9)], .007 * k ** .5, 4, caps=False)
        for i, s0, s1, t0, t1, m in PATCHES[name]:
            for o, f in ((-.016, False), (.028, True)): B.sheet(b, m, [[at(i, s + .025 * (t - t0) / (t1 - t0) * (1 if i else -1), t + .05 * (s - s0) / (s1 - s0)) + V((0, o, 0)) for t in np.linspace(t0, t1, 5)] for s in np.linspace(s0, s1, 7)], flip=f)
        for i, (a, c) in enumerate(rows):                                                 # yard, battens and boom, on the side away from the mast
            p, q = V((a[0], y0, a[1])), V((c[0], y0, c[1])); d = (q - p).normalized(); r = (.085 if i in (0, 3) else .048) * (1 if name == 'main' else .72)
            path = [at(min(i, 2), s, 0 if i < 3 else 1) - V((0, .03 + r, 0)) for s in np.linspace(0, 1, 13)]; path[0] -= d * .16 * k + V((0, 0, 0)); path[-1] += d * .12 * k
            b.tube('spar' if i in (0, 3) else 'bamboo', path, r, 8)
            if i in (1, 2): b.tube('spar', [v + V((0, .06 + 2 * r, 0)) for v in path], r * .7, 6)
        # the foot of the sail lies gathered in loose folds along the boom
        for j, (w, h, seed) in enumerate(((.15, .14, 0), (.12, -.02, 2))):
            b.tube('bunt', [at(2, s, 1) + V((0, -.02 + .02 * math.sin(14 * s + seed), h * k + .03 * k * math.sin(21 * s + seed))) for s in np.linspace(.015, .99, 34)], [k * (w + .035 * math.sin(17 * s + 3 * j) + .02 * math.sin(37 * s)) * min(1, .5 + 6 * min(s, 1 - s)) for s in np.linspace(0, 1, 34)], 10)
        b.soft.add('bunt')
        # halyard, topping lifts down both faces, parrels, and the sheets from the ends of the spars
        head = V(MASTS[name][1]) - V((0, 0, .3)); a, c = rows[0]; y = V((lerp(a[0], c[0], .62), y0, lerp(a[1], c[1], .62)))
        [B.rope(b, head + V((0, d, 0)), y + V((0, d, 0)), r=.013) for d in (-.05, .02)]; B.block(b, head.lerp(y, .6), .10 * k ** .5); B.block(b, y + V((0, .02, .08)), .08 * k ** .5)
        for s in (.24, .74):
            p = at(2, s, 1); B.rope(b, head, p + V((0, -.42 * k - .14, .05)), r=.012); B.rope(b, head, p + V((0, .42 * k + .12, .05)), r=.012)
        for i in (1, 2, 3): z = lerp(rows[i][0][1], rows[i][1][1], .8); c = at_mast(name, z); r = MASTS[name][2]; b.tube('rope', [c + V(((r + .05) * math.cos(t), (r + .07) * math.sin(t) - .04, .02 * math.sin(3 * t))) for t in np.linspace(0, 6.284, 15)], .018, 5, caps=False)
        foot = {'main': V((4.6, .0, 3.0)), 'fore': V((13.4, 0, 3.22)), 'mizzen': V((-.02, 0, 3.98))}[name]
        if name == 'mizzen':
            for s in SIDES: B.block(b, (0, s * 1.7, 3.98), .07)
        for i in (1, 2, 3):
            e = V((rows[i][0][0], y0, rows[i][0][1])); q = foot + V((0, (-1.7 if i % 2 else 1.7) if name == 'mizzen' else (-.5 + .5 * (i - 1)), 0))
            if i == 3 or name != 'main': B.rope(b, e, q, r=.012)
            else: B.rope(b, e, V((rows[3][0][0] + .35, y0, rows[3][0][1] + .05)), .0, .010)
        B.block(b, V((rows[3][0][0] + .1, y0, rows[3][0][1] - .15)), .08)
        if name == 'main': B.block(b, foot, .10); B.sweep(b, 'plank', [V((4.6, -1.0, 2.95)), V((4.6, 1.0, 2.95))], .10, .10); [B.sweep(b, 'plank', [V((4.6, s * 1.0, poop(4.6))), V((4.6, s * 1.0, 2.98))], .09, .09, up=V((0, 1, 0))) for s in SIDES]
    # standing rigging: shrouds to the rail, stays fore and aft
    top = V(MASTS['main'][1]) - V((0, 0, .15))
    for s in SIDES:
        for x in (11.75, 12.2, 14.3): B.rope(b, top, (x, s * (side_y(x) - .06), H.rail(x) + .1), r=.016)
        B.rope(b, V(MASTS['fore'][1]) - V((0, 0, .15)), (16.6, s * (side_y(16.6) - .06), H.rail(16.6) + .15), r=.013); B.rope(b, V(MASTS['mizzen'][1]) - V((0, 0, .1)), (2.3, s * (side_y(2.3) - .08), hand(2.3)), r=.012)
    B.rope(b, V(MASTS['fore'][1]) - V((0, 0, .15)), (19.1, 0, 3.22), r=.014); B.rope(b, top, (17.25, 0, 3.0), r=.014)


def gear(b):
    z = waist
    # benches and a long table under the canopy, boxes, the hatch aft
    for s in SIDES: b.box('seat', (6.6, s * 1.55, z(8) + .40), (12.6, s * 2.05, z(8) + .46)); b.box('house', (6.7, s * 1.70, z(8)), (12.5, s * 2.0, z(8) + .40)); b.box('house', (6.6, s * 2.03, z(8) + .46), (12.6, s * 2.09, z(8) + .85))
    for x in (7.4, 9.4): b.box('seat', (x, -.5, z(8) + .66), (x + 1.5, .5, z(8) + .72)); [b.box('house', (x + d, -.35, z(8)), (x + d + .08, .35, z(8) + .66)) for d in (.15, 1.25)]
    b.box('house', (11.2, -.5, z(8)), (11.7, .5, z(8) + .75)); b.box('white', (13.0, .4, z(13)), (13.7, 1.0, z(13) + .45))
    for s in SIDES: b.box('plank', (6.02, s * .35, .8), (6.32, s * 1.05, 1.18)); b.box('plank', (5.95, s * .35, .8), (6.14, s * 1.05, 1.55))
    # the windlass on her foredeck, the anchors at the head beam, the poles stowed along her starboard bow
    for s in SIDES: B.spar(b, 'plank', (15.95, s * .85, z(16)), (15.95, s * .85, z(16) + .85), .16)
    b.tube('cap', [(15.95, -1.25, z(16) + .62), (15.95, 1.25, z(16) + .62)], .13, 12); b.tube('rope', [(15.95, -.5, z(16) + .62), (15.95, .5, z(16) + .62)], .18, 14)
    for k in range(4): t = math.pi * k / 4; o = V((math.cos(t), 0, math.sin(t))) * .42; c = V((15.95, 1.1, z(16) + .62)); b.tube('cap', [c - o, c + o], .03, 6)
    for y, d in ((-.95, 0), (1.05, .15)):
        a, c = V((16.75 + d, y * 1.25, 2.30)), V((18.75 + d, y * .82, 3.02)); b.tube('iron', [a, c], .045, 8); t = (c - a).normalized()
        for s in SIDES: b.tube('iron', [c, c + V((-.16, s * .20, .14)), c + V((-.42, s * .30, .34))], [.05, .045, .02], 7)
        b.tube('iron', [a + t * .18 + V((0, -.42, 0)), a + t * .18 + V((0, .42, 0))], .03, 6)
    for k in range(4): b.tube('bamboo' if k % 2 else 'dark', [(13.6 + .35 * k, -2.42 - .05 * (k % 2), 1.72 + .09 * k), (18.15 + .22 * k, -2.0 + .07 * k, 2.86 + .03 * k)], [.055, .035], 7)
    B.heap(b, 'rope', 16.7, .3, z(16.8), .55, .45, .25, 4, strands=6); B.coil(b, 14.9, -.9, z(15), .32, 3, .03); B.coil(b, 14.8, .9, z(15), .28, 3, .03)
    for s in SIDES:
        for x, h, r in TYRES: H.fender(b, H.u(x, h) * L, h, s, r, .19); B.rope(b, H.at(H.u(x, h), h + r * .8, s, .16), H.at(x / L, H.rail(x), s, .06), r=.018, mat='line')
        for x in (.45, .85) if s < 0 else (): c = V((x, s * (side_y(x) + .10), 2.30)); b.box('sack', c - V((.14, .09, .25)), c + V((.14, .09, .25)))
        B.coil(b, 5.2, s * 1.2, poop(5), .25, 3, .025)


# by night: bulbs under the canopy, warm windows aft, and the lamps on the canopy turned up to her sails
LAMPS = [('point', (x, s * 1.0, 2.72), None, Y.WARM, 18) for x in (6.2, 8.4, 10.6, 12.9) for s in SIDES] + [('spot', (x, s * 1.75, 3.45), (tx - x, SIDE['main'] - s * 1.75, 5.4), Y.WARM, 130) for x, tx in ((6.6, 8.2), (9.6, 10.0), (12.4, 11.6)) for s in SIDES] \
    + [('spot', (15.3, s * 1.5, 2.6), (1.7, -.24 - s * 1.5, 3.9), Y.WARM, 62) for s in SIDES] + [('spot', (.5, s * 1.6, 3.75), (-.5, -.19 - s * 1.6, 2.4), Y.WARM, 20) for s in SIDES] \
    + [*[('point', (x, s * 3.1, 2.0), None, Y.AMBER, 15) for x in (7.6, 11.0, 14.2) for s in SIDES], ('point', (3.4, 0, 3.75), None, Y.WARM, 12), ('point', (-.75, .4, 3.75), None, Y.AMBER, 7), ('point', (16.2, 0, 3.4), None, Y.AMBER, 12)]


def build(look='grey', pose='port'):
    sc = K.reset_scene(48); coll = bpy.data.collections.new('Junk'); sc.collection.children.link(coll)
    b = B.Batch(); hull(b); works(b); canopy(b); cabin(b); masts(b); sails(b); gear(b)
    B.finish(b, DAY, look, coll, LAMPS, [('香城號', .34, 'gold', [lambda u, v: V((-.121, .40 - u, 3.23 + v))]), Y.at_bow(H, '香城號', 16.85, 2.02, .24, 'gold')], age=.85, weed=(.03, .24), panes=((1.0, .64, .30), .42))
    if look != 'grey': sailcloth(look)
    return coll


def sailcloth(look):
    """her sails: bleached toward the head and along the seams, tide-marked at the foot; by night the side cloths glow from within."""
    for n in ('sail', 'patch', 'patch2'):
        m = bpy.data.materials[n]; q = Y.ship_age.Nodes(m); p = m.node_tree.nodes['Principled BSDF']; was = p.inputs['Base Color'].links[0].from_socket; mul = lambda a, c: q.math('MULTIPLY', a, c)
        sun = q.ramp(q.math('ADD', q.z, mul(q.math('SUBTRACT', q.noise(.45, (1, 1, .7), 4, off=91), .5), 7.0)), 4.5, 11.0)
        out = q.mix(mul(sun, .42), was, (.74, .20, .085))
        out = q.mix(mul(q.ramp(q.noise(1.0, (4.5, 1, .30), 5, .65, off=71), .50, .74), .55), out, (.20, .022, .012))             # rain and tar run down it
        out = q.mix(mul(q.ramp(q.noise(1.0, (6.5, 1, .22), 4, .6, off=83), .56, .76), .50), out, (.78, .30, .15))              # and salt dries pale
        out = q.mix(mul(q.ramp(q.noise(.8, detail=7, rough=.7, off=95), .58, .70), .45), out, (.16, .03, .02))                  # mildew where it is stowed wet
        q.l.new(out, p.inputs['Base Color'])
    if look == 'night':
        p = bpy.data.materials['flap'].node_tree.nodes['Principled BSDF']; p.inputs['Emission Color'].default_value = (1.0, .62, .28, 1); p.inputs['Emission Strength'].default_value = .16


if __name__ == '__main__':
    B.run(build, 'junk', L, 7, TOP, {'port': ((0, 1, 0), 24.5, (9, 0, 6), (2400, 1450)), 'starboard': ((0, -1, 0), 24.5, (9, 0, 6), (2400, 1450)), 'top': ((0, 0, 1), 24.5, (9, 0, 0), (2400, 880)), 'near': ((.75, -.62, .42), 11, (15.5, 0, 2.4), (1600, 1100)), 'aft': ((-.75, -.62, .42), 11, (2.5, 0, 3), (1600, 1100))}, HERE)
