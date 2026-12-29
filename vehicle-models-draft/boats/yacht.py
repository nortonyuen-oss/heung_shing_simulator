"""機動遊艇 flybridge motor yacht, true to scale (metres).

python yacht.py [--look grey|day|night] [--pose port|navy] [--out DIR] [--only view,view] [--samples 40] [--save]

A 72 ft boat of the kind built about 2012, measured from one photograph taken almost square to her port side: the camera
was worked back from what she has on both sides (hard top posts, arch, swimming platform, cockpit rails, the bow rail all
round) and from her published size, 22.35 m over the pulpit and 5.49 m broad. It fits within two pixels. Her starboard
side is her port side mirrored; the transom, the flying bridge from above and what is under water are estimates."""
import math
import os
import sys

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE]
import boat_kit as B
import boat_look as Y
from boat_kit import SIDES, V, K, lerp, table

L, TOP = 22.35, 7.6

DAY = {'hull': ((.80, .80, .78), .22), 'boot': ((.012, .022, .06), .4), 'stripe': ((.015, .02, .04), .3), 'white': ((.80, .80, .78), .25), 'shell': ((.80, .80, .78), .22), 'nonslip': ((.66, .65, .61), .7), 'glass': ((.008, .016, .024), .06), 'smoke': ((.055, .024, .032), .12), 'tint': ((.012, .015, .020), .12),
       'teak': ((.40, .175, .085), .6), 'caulk': ((.06, .035, .025), .7), 'tan': ((.52, .33, .19), .7), 'cream': ((.66, .58, .47), .75), 'steel': ((.62, .63, .65), .2), 'iron': ((.05, .05, .055), .4), 'rubber': ((.02, .02, .022), .7), 'tube': ((.50, .52, .53), .55), 'motor': ((.012, .012, .015), .3),
       'beige': ((.60, .47, .36), .6), 'navred': ((.5, .01, .01), .2), 'navgreen': ((.01, .35, .08), .2), 'grip': ((.70, .16, .04), .6), 'flagred': ((.62, .03, .012), .7), 'lamp': ((.9, .88, .8), .2), 'bulb': ((.9, .88, .8), .15)}

NOSE, REAR = 22.07, 2.65                                                                   # the ends of her deck edge; the pulpit goes on to L
S = lambda x: (x - REAR) / (NOSE - REAR) * NOSE                                            # a place along the deck edge, as the hull's tables count it
W = lambda x: (x - 1.52) / (18.9 - 1.52) * NOSE                                            # and along the waterline
H = B.Hull(stern=[(-1.2, 1.5), (.2, 1.5), (.52, 1.58), (.78, 1.73), (1.12, 1.93), (1.53, 2.19), (1.74, 2.33), (1.98, 2.50), (2.06, 2.65)],
           stem=[(-1.2, 15.0), (-.6, 17.2), (0, 18.9), (.17, 19.19), (.43, 19.69), (.79, 20.08), (1.27, 20.57), (1.74, 21.02), (2.1, 21.45), (2.36, 21.75), (2.66, 22.07)],
           rail=[(S(x), z) for x, z in ((2.65, 2.06), (3.4, 2.18), (4.9, 2.27), (8.0, 2.39), (11.3, 2.51), (14.4, 2.59), (17.4, 2.67), (20.5, 2.69), (22.07, 2.66))],
           top=[(S(x), y) for x, y in ((2.65, 2.50), (4, 2.60), (8, 2.72), (11, 2.70), (13, 2.62), (15, 2.48), (17, 2.32), (19, 1.93), (20.5, 1.33), (21.6, .70), (22.07, .10))],
           water=[(W(x), y) for x, y in ((1.52, 2.22), (5, 2.36), (10, 2.32), (13, 1.98), (16, 1.15), (18, .38), (18.9, .03))],
           bottom=[(0, .5), (12, .4), (22.07, .02)], flare=[(0, .74), (10, .72), (15, .60), (19, .40), (22.07, .30)], keel=-1.2, boot=.12)
strake = table([(2.5, 1.70), (5.6, 1.84), (8.8, 1.97), (11.3, 2.05), (15.1, 2.12), (18.7, 2.21), (20.5, 2.33), (21.6, 2.42)])
deck = lambda x: H.rail(S(max(x, REAR))) - .05                                             # her side decks
half = lambda x: H.top(S(x) / NOSE)                                                        # out to the deck edge
COCKPIT = 1.50
# the deck house from above: half its outline at the sill and at the head of the upper windows, from its after end round to the front
SILL = [(4.88, 2.06), (7, 2.09), (9, 2.09), (11, 2.03), (12.5, 1.88), (14, 1.55), (15.2, 1.05), (15.8, .55), (16.0, 0)]
HEAD = [(4.95, 2.02), (7, 2.03), (9, 2.01), (10.8, 1.93), (12.0, 1.75), (13.1, 1.42), (13.85, .98), (14.2, .50), (14.32, 0)]
sill = 3.15
arc = table([(5.0, 3.14), (6.9, 3.16), (7.46, 3.35), (8.37, 3.55), (9.46, 3.69), (10.43, 3.77), (12.3, 3.78), (13.9, 3.73), (14.4, 3.70)])      # the head of the upper windows
wing = table([(4.88, 2.73), (5.4, 2.99), (5.83, 3.12), (6.9, 3.15)])                       # the top of the house's after ends, beside the cockpit
LOWER = [(12.58, 2.92), (11.62, 2.98), (10.62, 3.02), (9.32, 3.06), (6.87, 3.06), (5.87, 2.61), (6.81, 2.45), (8.09, 2.47), (9.34, 2.56), (10.63, 2.69), (11.63, 2.78)]
# the flying bridge from above, its upper and lower edges
FLY = [(2.55, 0), (2.57, 1.2), (2.66, 1.85), (2.95, 2.18), (3.6, 2.30), (5, 2.33), (9, 2.32), (10.4, 2.24), (11.6, 2.02), (12.6, 1.70), (13.5, 1.22), (14.15, .66), (14.40, 0)]
up = table([(2.55, 3.78), (3.1, 3.83), (4.2, 3.97), (5.2, 4.09), (6.5, 4.25), (7.4, 4.35), (8.6, 4.46), (9.95, 4.54), (10.9, 4.53), (11.75, 4.38), (12.7, 4.16), (13.6, 3.92), (14.4, 3.74)])
low = table([(2.55, 3.64), (2.85, 3.57), (3.94, 3.54), (5.07, 3.43), (5.72, 3.28), (6.3, 3.18), (6.9, 3.16), (7.46, 3.36), (8.37, 3.56), (9.46, 3.70), (10.43, 3.78), (12.3, 3.79), (13.9, 3.74), (14.4, 3.70)])
floor = lambda x: up(x) - .04 if x < 5.35 else 3.70                                        # the boat deck aft, and the bridge itself
# the hard top: above, below, and half its breadth
ROOF = table([(5.55, 5.86), (5.9, 5.98), (6.6, 6.05), (8.1, 6.12), (9.6, 6.14), (10.6, 6.09), (11.05, 6.00)]); LIP = table([(5.55, 5.72), (6.25, 5.62), (7.4, 5.56), (8.1, 5.63), (9, 5.70), (9.9, 5.79), (11.05, 5.95)])
WIDE = table([(5.55, .55), (5.62, 1.05), (5.85, 1.55), (6.3, 1.86), (7.2, 1.98), (8.6, 1.96), (9.6, 1.84), (10.3, 1.60), (10.75, 1.18), (10.98, .68), (11.05, .30)])
ARCH = [(7.34, 5.62), (7.06, 5.21), (6.79, 4.82), (6.56, 4.41), (6.42, 4.10), (5.19, 4.02), (5.30, 4.27), (5.46, 4.45), (5.96, 4.86), (6.39, 5.23), (6.62, 5.44), (6.66, 5.62)]
PORTS = [(19.18, 1.62, .82, .22, -.10), (16.88, 1.50, .58, .20, -.05), (15.67, 1.46, .62, .21, -.05), (14.89, 1.43, .62, .21, -.05), (3.45, 1.06, .60, .21, 0), (2.76, 1.04, .60, .21, 0)]
PANES = [(10.42, 10.78), (10.81, 11.17), (11.21, 11.57), (11.62, 12.03)]; VENT = (5.12, 1.08, 1.52, .24)
RAIL = table([(3.73, 2.36), (4.9, 2.41), (6.5, 2.48), (8.04, 2.54), (8.54, 2.69), (9.0, 2.80), (9.5, 2.90), (9.95, 2.96), (10.7, 3.01), (12, 3.04), (14.4, 3.08), (17.8, 3.13), (19.6, 3.18), (22.35, 3.28)])
rail_y = lambda x: half(x) - .07 if x < 21.4 else lerp(half(21.4) - .07, .02, ((x - 21.4) / (L - 21.4)) ** 1.6)
POSTS = (4.9, 6.49, 8.04, 9.62, 11.19, 12.82, 14.44, 16.05, 17.75, 19.3, 20.55, 21.4)


def through(P, n):
    """n + 1 points along a smooth line through P, close where P is close."""
    from scipy.interpolate import PchipInterpolator
    t = np.arange(len(P)); f = [PchipInterpolator(t, [p[i] for p in P]) for i in (0, 1)]
    return [(float(f[0](v)), float(f[1](v))) for v in np.linspace(0, len(P) - 1, n + 1)]


SILL_LINE, HEAD_LINE = through(SILL, 80), through(HEAD, 80)


def on(x, z, side, out=0.0):
    return H.at(H.u(x, z), z, side, out)


def patch(b, mat, lo, hi, xs, put, side, m=4):
    """a piece of the surface put(x, z) between the lines lo(x) and hi(x)."""
    B.sheet(b, mat, [[put(x, z) for z in np.linspace(lo(x), hi(x), m)] for x in xs], flip=side < 0)


def oval(b, mat, x, z, w, h, tilt, side, out, n=18):
    """an oval port light lying on her side."""
    xs = [x - w / 2 * math.cos(math.pi * i / n) for i in range(n + 1)]; e = lambda q: h / 2 * max(0, 1 - ((q - x) / w * 2) ** 2) ** .5
    patch(b, mat, lambda q: z + tilt * (q - x) - e(q) - 1e-4, lambda q: z + tilt * (q - x) + e(q) + 1e-4, xs, lambda q, h_: on(q, h_, side, out), side)


def wall_y(x, z):
    """half the breadth of the deck house at x and height z."""
    t = min(max((z - sill) / .6, 0), 1); f = lambda P: float(np.interp(x, [p[0] for p in P], [p[1] for p in P]))
    return lerp(f(SILL_LINE), f(HEAD_LINE), t)


def hull(b):
    n = 96; us = [lerp(i / n, .5 - .5 * math.cos(math.pi * i / n), .7) for i in range(n + 1)]
    for mat, lo, hi, m in (('boot', lambda u: H.keel, lambda u: H.boot, 7), ('hull', lambda u: H.boot, H.zr, 15)):
        for s in SIDES: B.sheet(b, mat, [[H.at(u, z, s) for z in np.linspace(lo(u), hi(u), m)] for u in us], flip=s < 0)
        b.soft.add(mat)
        for u, turn in ((0, False), (1, True)): z = np.linspace(lo(u), hi(u), 14); B.sheet(b, mat, [[H.at(u, h, y / 6) for h in z] for y in range(-6, 7)], flip=turn)
    for s in SIDES:
        b.tube('stripe', [on(x, .215, s, .002) for x in np.linspace(1.7, 18.9, 60)], .022, 6, caps=False)
        b.tube('steel', [on(x, strake(x), s, .006) for x in np.linspace(2.45, 21.6, 90)], .024, 6)
        B.sweep(b, 'white', [p for p in H.edge(s, 0, NOSE, .0, -.03)], .09, .05)
        for p in PORTS: oval(b, 'steel', p[0], p[1], p[2] + .07, p[3] + .06, p[4], s, .006); oval(b, 'glass', *p, s, .014)
        for x0, x1 in PANES: patch(b, 'glass', lambda x: .62, lambda x: 1.43, np.linspace(x0, x1, 4), lambda x, z: on(x, z, s, .012), s, 6)
        patch(b, 'steel', lambda x: .57, lambda x: 1.48, np.linspace(10.37, 12.08, 8), lambda x, z: on(x, z, s, .005), s, 6)
        oval(b, 'iron', *VENT, 0, s, .006); x, z, w, h = VENT
        for q in np.linspace(x - w * .42, x + w * .42, 19):
            e = h / 2 * (1 - ((q - x) / w * 2) ** 2) ** .5 * .9; b.tube('steel', [on(q - e * .3, z - e, s, .014), on(q + e * .3, z + e, s, .014)], .010, 4)
        for x0, x1 in ((5.95, 9.78), (3.82, 4.30), (3.07, 3.13), (2.12, 2.42)): b.tube('stripe', [on(x, 1.02 + .02 * (x - 2), s, .003) for x in np.linspace(x0, x1, 12)], .014, 4)
    # the swimming platform
    P = [(1.75, 2.22), (.55, 2.22), (.22, 2.10), (.05, 1.80), (0, 1.3)]; P = P + [(x, -y) for x, y in P[::-1]]
    b.plate('white', [(x, y, .26) for x, y in P[::-1]], (0, 0, .19)); T = [(max(x, .12) if x < 1 else x, y * .955) for x, y in P]; b.plate('teak', [(x, y, .45) for x, y in T[::-1]], (0, 0, .012))
    for y in np.arange(-1.9, 1.95, .19): b.box('caulk', (.18 if abs(y) < 1.6 else .4, y - .006, .461), (1.6, y + .006, .4645))
    b.box('white', (.35, -2.0, .02), (1.6, 2.0, .28))


def topsides(b):
    """her decks, the cockpit, the coach roof forward."""
    H.deck(b, 'nonslip', 5.55, 21.85, deck, .04, 60)
    for s in SIDES:
        # the cockpit's coamings and the way down to the platform
        xs = np.linspace(2.64, 5.6, 14); w = 2.02
        B.sheet(b, 'white', [[V((x, s * w, deck(x))), V((x, s * (half(x) - .04), deck(x)))] for x in xs], flip=s < 0)
        B.sheet(b, 'beige', [[V((x, s * w, COCKPIT)), V((x, s * w, deck(x)))] for x in xs], flip=s > 0)
        for i, z in enumerate((.80, 1.14, 1.48, 1.82)):
            x = H.stern(z); b.box('white', (x - .30, min(s * 1.42, s * 2.12), z - .34 if i else .46), (x + .25, max(s * 1.42, s * 2.12), z - .02)); b.box('teak', (x - .29, min(s * 1.45, s * 2.09), z - .02), (x + .2, max(s * 1.45, s * 2.09), z))
        b.tube('steel', [V((H.stern(z) - o, s * 1.34, z + h)) for z, o, h in ((.62, .1, .0), (.75, .12, .45), (1.3, .12, .62), (1.95, .1, .62), (2.02, -.2, .55), (2.0, -.35, .1))], .020, 8)
    b.box('teak', (2.7, -2.02, COCKPIT - .05), (5.75, 2.02, COCKPIT))
    for y in np.arange(-1.9, 1.95, .19): b.box('caulk', (3.55, y - .006, COCKPIT), (5.6, y + .006, COCKPIT + .004))
    # the transom's locker door
    for z0, z1, y in ((.62, 1.62, 1.22),): b.tube('stripe', [V((H.stern(z) - .006, q, z)) for q, z in ((-y, z0), (-y, z1), (y, z1), (y, z0), (-y, z0))], .012, 4)
    # her settee round the stern, its table
    seat(b, 'tan', [(2.72, -1.35), (3.35, -1.35), (3.35, 1.35), (2.72, 1.35)], COCKPIT, 1.96); seat(b, 'tan', [(2.62, -1.42), (2.86, -1.42), (2.86, 1.42), (2.62, 1.42)], 1.90, 2.50)
    for s in SIDES: seat(b, 'tan', [(2.72, s * 1.38 - .13), (3.42, s * 1.38 - .13), (3.42, s * 1.38 + .13), (2.72, s * 1.38 + .13)], 1.90, 2.40)
    b.box('teak', (3.62, -.75, 2.12), (4.36, .75, 2.17)); b.tube('steel', [(4.0, 0, COCKPIT), (4.0, 0, 2.12)], .06, 10)
    # the coach roof forward of the windscreen, with its sun beds
    half_c = table([(12.4, 1.66), (14, 1.63), (15, 1.62), (16, 1.58), (17.5, 1.42), (18.6, 1.05), (19.1, .62), (19.35, .05)]); crown = lambda x: 3.08 - .035 * (x - 15.7) - (.0 if x < 18.7 else .42 * ((x - 18.7) / .65) ** 2)
    rows = []
    for x in np.concatenate([np.linspace(12.4, 18.6, 24), np.linspace(18.7, 19.35, 9)]):
        w, z, d = half_c(x), crown(x), deck(x) - .02
        rows.append([V((x, y * w, h)) for y, h in ((-1.10, d), (-1.02, lerp(d, z, .7)), (-.93, z - .02), (-.5, z + .02), (0, z + .03), (.5, z + .02), (.93, z - .02), (1.02, lerp(d, z, .7)), (1.10, d))])
    B.sheet(b, 'white', rows, flip=True); b.soft.add('white')
    for s in SIDES: seat(b, 'tan', [(16.15, min(s * .04, s * 1.12)), (17.95, min(s * .04, s * .92)), (17.95, max(s * .04, s * .92)), (16.15, max(s * .04, s * 1.12))], 2.98, 3.17)
    b.box('steel', (18.25, -.28, 3.0), (18.75, .28, 3.035)); b.box('glass', (18.29, -.24, 3.03), (18.71, .24, 3.045))
    # the windlass, her anchor under the bow, cleats
    b.lathe('steel', 20.55, 0, [(.13, 2.64), (.13, 2.74), (.07, 2.78), (.12, 2.90), (.0, 2.92)], 14); b.box('teak', (20.8, -.10, 2.645), (21.9, .10, 2.66)); b.tube('steel', [(20.6, 0, 2.70), (21.9, 0, 2.70)], .02, 6)
    b.box('steel', (21.65, -.11, 2.60), (22.18, .11, 2.70)); b.tube('iron', [(22.05, 0, 2.55), (21.55, 0, 1.95)], .045, 8)
    for s in SIDES: b.plate('iron', [(21.62, 0, 2.02), (21.95, s * .20, 2.18), (21.62, s * .30, 1.90), (21.42, 0, 1.80)], (.03, 0, -.02))
    for x in (4.0, 9.0, 15.6, 20.3):
        for s in SIDES: p = V((x, s * (half(x) - .11), deck(x) + .10)); b.tube('steel', [p - V((.17, 0, 0)), p + V((.17, 0, 0))], .02, 6); [b.tube('steel', [p + V((d, 0, 0)), p + V((d, 0, -.1))], .018, 6) for d in (-.06, .06)]


def seat(b, mat, poly, z0, z1, r=.05):
    """an upholstered block: its upper edge rounded."""
    n = len(poly); cx, cy = sum(p[0] for p in poly) / n, sum(p[1] for p in poly) / n
    ins = lambda d: [(x + (d if x < cx else -d), y + (d if y < cy else -d)) for x, y in poly]
    rings = [[V((x, y, z)) for x, y in ins(d)] for d, z in ((0, z0), (0, z1 - r), (r * .3, z1 - r * .3), (r, z1))]
    b.mesh(mat, [p for q in rings for p in q], [(k * n + i, k * n + (i + 1) % n, k * n + n + (i + 1) % n, k * n + n + i) for k in range(3) for i in range(n)] + [tuple(range(3 * n, 4 * n))])


def house(b):
    n = 80; lo, hi = through(SILL, n), through(HEAD, n)
    at = lambda i, z, s, out=0.0: V((lerp(lo[i][0], hi[i][0], t := min(max((z - sill) / .6, 0), 1.05)), s * (lerp(lo[i][1], hi[i][1], t) + out), z))
    for s in SIDES:
        base = [deck(p[0]) - .03 if p[0] > 5.6 else COCKPIT for p in lo]; top = [min(sill, wing(p[0])) for p in lo]
        B.sheet(b, 'white', [[at(i, z, s) for z in np.linspace(base[i], top[i], 5)] for i in range(n + 1)], flip=s > 0)
        B.sheet(b, 'beige', [[at(i, z, s, -.14) for z in np.linspace(base[i], top[i], 3)] for i in range(16)], flip=s < 0); B.sheet(b, 'white', [[at(i, top[i], s, -.14), at(i, top[i], s)] for i in range(16)], flip=s > 0)
        B.sheet(b, 'white', [[at(0, z, s, -.14), at(0, z, s)] for z in np.linspace(base[0], top[0], 4)], flip=s < 0)
        # the upper windows and the windscreen: one dark sheet under the arc
        k = [i for i in range(n + 1) if hi[i][0] > 6.9]; B.sheet(b, 'glass', [[at(i, z, s) for z in np.linspace(sill, max(sill, arc(hi[i][0])) + .04, 6)] for i in k], flip=s > 0)
        b.tube('white', [at(i, sill + .015, s, .012) for i in range(n + 1) if lo[i][0] > 6.6], .032, 6)
        for i in (min(range(n + 1), key=lambda i: abs(lo[i][0] - x)) for x in (15.45, 13.4)): b.tube('iron', [at(i, z, s, .002) for z in np.linspace(sill, 3.76, 5)], .022, 5)
        # the lower ones
        T = sorted(LOWER[:5] + [LOWER[5]]); U = sorted([LOWER[0], LOWER[5]] + LOWER[6:]); f = lambda P: (lambda x: float(np.interp(x, [p[0] for p in P], [p[1] for p in P])))
        patch(b, 'glass', f(U), f(T), np.linspace(5.87, 12.58, 60), lambda x, z: V((x, s * (wall_y(x, z) + .012), z)), -s, 6)
        b.tube('steel', [V((x, s * (wall_y(x, wing(x)) - .02), wing(x) + .06)) for x in np.linspace(4.95, 6.0, 8)], .018, 6)
    # the after end: glass doors in a white frame
    b.box('beige', (5.60, -2.0, COCKPIT), (5.68, 2.0, 3.45)); b.box('glass', (5.585, -1.25, COCKPIT + .08), (5.60, 1.5, 3.12))
    for y in (-1.25, -.33, .58, 1.5): b.box('steel', (5.57, y - .025, COCKPIT + .05), (5.60, y + .025, 3.15))
    for x in (15.35,): pass
    for s in SIDES: b.tube('iron', [V((15.98, s * .35, sill + .03)), V((15.2, s * .55, 3.47))], .012, 5); b.tube('iron', [V((15.5, s * .52, 3.36)), V((14.9, s * .60, 3.57))], .018, 5)


def bridge(b):
    n = 110; P = through(FLY, n)
    N = []                                                                                 # which way is out, along the outline
    for i in range(n + 1):
        a, c = P[max(0, i - 1)], P[min(n, i + 1)]; d = V((c[0] - a[0], c[1] - a[1], 0)).normalized(); N.append(V((-d.y, d.x, 0)))
    N[0], N[-1] = V((-1, 0, 0)), V((1, 0, 0))
    put = lambda i, z, d, s: V((P[i][0] - N[i].x * d, s * max(0, P[i][1] - N[i].y * d), z))
    front = lambda x: min(1, max(0, (x - 10.6) / .7))                                      # forward of the bridge there is only the roof
    for s in SIDES:
        rows = []
        for i, (x, y) in enumerate(P):
            u, l = up(x), low(x); rows.append([put(i, lerp(l, u, t), d, s) for t, d in ((0, .16), (.10, .05), (.28, 0), (.6, .015), (.9, .05), (1, .09))])
        B.sheet(b, 'shell', rows, flip=s < 0)
        # the crease that runs down her shoulder and into the after end of the house
        b.tube('shell', [put(i, lerp(low(P[i][0]), up(P[i][0]), table([(5.4, .16), (7, .42), (8.5, .52), (11, .5), (13.6, .5)])(P[i][0])), .004, s) for i in range(n + 1) if 5.6 < P[i][0] < 13.6], .022, 6)
        aft = [i for i in range(n + 1) if P[i][0] < 10.75 and i]
        B.sheet(b, 'shell', [[put(i, up(P[i][0]), .09, s), put(i, up(P[i][0]) - .005, .19, s), put(i, floor(P[i][0]), .20, s)] for i in aft], flip=s < 0)
        # the smoked windscreen round the front of the bridge
        k = [i for i in range(n + 1) if 9.95 < P[i][0] < 10.62]
        rows = [[put(i, up(P[i][0]) - .01, .10, s), put(i, up(P[i][0]) + .34 * min(1, .35 + (P[i][0] - 9.95) / .45), .30, s)] for i in k]
        q0, q1 = rows[-1]; rows += [[V((lerp(q0.x, 11.42, math.sin(t)), q0.y * math.cos(t), q0.z)), V((lerp(q1.x, 11.05, math.sin(t)), q1.y * math.cos(t), q1.z))] for t in np.linspace(.18, math.pi / 2, 9)]
        for r in rows[-9:]: r[0].z = min(r[0].z, roof_z(r[0].x, r[0].y)) - .02
        B.sheet(b, 'smoke', rows, flip=s < 0); B.sheet(b, 'smoke', [[p + V((-.01, 0, 0)) for p in r] for r in rows], flip=s > 0); b.tube('steel', [r[1] for r in rows], .014, 6)
        # a low rail from it back to the arch
        A = [i for i in range(n + 1) if 6.45 < P[i][0] < 10.0]; b.tube('steel', [put(i, up(P[i][0]) + .27, .15, s) for i in A], .016, 6)
        for x in (7.4, 8.2, 9.0, 9.8): i = min(A, key=lambda i: abs(P[i][0] - x)); b.tube('steel', [put(i, up(x) - .02, .13, s), put(i, up(x) + .27, .15, s)], .013, 6)
        # the arch, the posts of the hard top
        b.plate('shell', [(x, s * 2.0 - .09, z) for x, z in ARCH[::-1]], (0, .18, 0)); cx, cz = 6.1, 4.8; b.plate('beige', [(lerp(cx, x, .86), s * 1.905 - .005, lerp(cz, z, .90)) for x, z in ARCH[::-1]], (0, .01, 0))
        for d in (-.12, 0, .12): b.tube('steel', [(9.43 + d, s * 1.84, 4.44), (9.43 + d, s * 1.80, 5.80)], .024, 8)
        b.tube('white', [(10.04, s * 2.16, 4.42), (10.02, s * 2.14, 6.99)], .012, 6); b.tube('steel', [(10.04, s * 2.17, 4.30), (10.04, s * 2.16, 4.62)], .026, 8)
        # the rail round the boat deck
        R = [i for i in range(4, n + 1) if P[i][0] < 5.3]
        for h in (.28, .55): b.tube('steel', [put(i, up(P[i][0]) + h, .22, s) for i in R if P[i][0] > 4.0], .016, 6)
        for x in (4.05, 4.65, 5.25): i = min(R, key=lambda i: abs(P[i][0] - x)); b.tube('steel', [put(i, up(x) - .02, .22, s), put(i, up(x) + .55, .22, s)], .016, 6)
        q = put(min(range(n + 1), key=lambda i: abs(P[i][0] - 10.42)), 4.31, .0, s); b.box('white', tuple(q - V((.07, .05, .05))), tuple(q + V((.07, .05, .05)))); b.ball('navred' if s > 0 else 'navgreen', q + V((.05, s * .035, 0)), .045, 10, 7)
    b.soft.add('shell'); b.soft.add('smoke')
    # the roof forward, the bridge's floor, the boat deck, the ceiling over the cockpit
    foot = lambda v: 10.5 + .88 * max(0, 1 - v * v) ** .5                                  # the roof starts under the foot of the screen
    B.sheet(b, 'shell', [[V((x := lerp(foot(v), 14.33, t), y := v * (fly_y(x) - .08), roof_z(x, y))) for v in np.sin(np.linspace(-1, 1, 25) * math.pi / 2)] for t in np.linspace(0, 1, 24)], flip=True)
    B.sheet(b, 'shell', [[V((x := foot(v), y := v * (fly_y(x) - .08), z)) for z in (3.68, roof_z(x, y))] for v in np.sin(np.linspace(-1, 1, 25) * math.pi / 2)], flip=False)
    B.sheet(b, 'nonslip', [[V((x, y * (fly_y(x) - .16), floor(x))) for y in (-1, 0, 1)] for x in np.linspace(2.62, 5.34, 14)], flip=True); B.sheet(b, 'teak', [[V((x, y * (fly_y(x) - .16), 3.70)) for y in (-1, 0, 1)] for x in np.linspace(5.35, 11.35, 24)], flip=True); B.sheet(b, 'white', [[V((x, y * (fly_y(x) - .42), 3.60)) for y in (-1, 0, 1)] for x in np.linspace(5.35, 11.35, 24)], flip=False); b.box('shell', (5.30, -2.1, 3.6), (5.36, 2.1, 4.06))
    for y in np.arange(-2.0, 2.05, .2): b.box('caulk', (5.4, y - .007, 3.70), (11.2, y + .007, 3.704))
    B.sheet(b, 'white', [[V((x, y * (fly_y(x) - .15), low(x) + .005)) for y in (-1, 0, 1)] for x in np.linspace(2.72, 6.2, 14)], flip=False)
    for s in SIDES: B.sheet(b, 'white', [[V((x, s * (fly_y(x) - .15), low(x) + .005)), V((x, s * min(fly_y(x) - .16, wall_y(x, low(x)) - .06), low(x) + .005))] for x in np.linspace(6.1, 14.25, 50)], flip=s > 0)      # her eaves
    for x in (3.4, 4.4, 5.2):                                                               # the lamps in the ceiling over the cockpit
        for y in (-1.3, 0, 1.3): b.lathe('bulb', x, y, [(.05, low(x) - .012), (.05, low(x) + .02)], 10)
    # what is on it: helm and seats forward, a settee and table, a bar
    b.plate('shell', [(10.40, .25, 3.70), (11.0, .25, 3.70), (11.0, .25, 4.56), (10.62, .25, 4.64), (10.36, .25, 4.40)][::-1], (0, 1.25, 0)); b.box('glass', (10.48, .45, 4.48), (10.60, 1.3, 4.58))
    b.tube('iron', [V((10.28 + .05 * math.cos(t), .88 + .19 * math.sin(t), 4.42 + .19 * math.cos(t))) for t in np.linspace(0, 6.283, 17)], .016, 6, caps=False)
    for y in (.52, 1.24): seat(b, 'cream', [(9.32, y - .29), (9.85, y - .29), (9.85, y + .29), (9.32, y + .29)], 3.98, 4.22); seat(b, 'cream', [(9.22, y - .29), (9.38, y - .29), (9.38, y + .29), (9.22, y + .29)], 4.1, 4.86); b.box('shell', (9.45, y - .15, 3.7), (9.72, y + .15, 3.98))
    for x0, x1, y0, y1 in ((9.5, 10.75, -1.9, -.45), (6.95, 9.2, -2.0, -1.38), (6.9, 7.5, -2.0, -.2)): seat(b, 'cream', [(x0, y0), (x1, y0), (x1, y1), (x0, y1)], 3.70, 4.12)
    for x0, x1, y0, y1 in ((6.95, 9.2, -2.08, -1.88), (6.72, 6.94, -2.0, -.2)): seat(b, 'tan', [(x0, y0), (x1, y0), (x1, y1), (x0, y1)], 4.0, 4.58)
    b.box('teak', (7.75, -1.2, 4.36), (8.9, -.45, 4.41)); b.tube('steel', [(8.3, -.82, 3.7), (8.3, -.82, 4.36)], .05, 10)
    b.box('shell', (6.9, 1.30, 3.70), (8.55, 1.98, 4.56)); b.box('iron', (6.98, 1.36, 4.56), (8.47, 1.92, 4.575))


fly_y = lambda x: float(np.interp(x, [p[0] for p in FLY_LINE], [p[1] for p in FLY_LINE]))
FLY_LINE = through(FLY, 120)
def roof_z(x, y): return up(x) + (.10 * (1 - (y / max(.05, fly_y(x) - .08)) ** 2) if x < 14.3 else 0) - .005


def hard_top(b):
    xs = [lerp(5.55, 11.05, .5 - .5 * math.cos(math.pi * i / 40)) for i in range(41)]; vs = [math.sin(math.pi / 2 * t) for t in np.linspace(-1, 1, 19)]
    B.sheet(b, 'shell', [[V((x, v * WIDE(x), lerp(ROOF(x), LIP(x) + .09, abs(v) ** 5))) for v in vs] for x in xs], flip=True)
    under = lambda x, v: lerp(LIP(x) + .13, LIP(x), min(1, abs(v) ** 3)); B.sheet(b, 'white', [[V((x, v * WIDE(x) * .985, min(under(x, v), ROOF(x) - .08))) for v in vs] for x in xs])
    for s in SIDES: B.sheet(b, 'shell', [[V((x, s * WIDE(x) * .985, min(LIP(x), ROOF(x) - .08))), V((x, s * (WIDE(x) + .02), LIP(x) + .045)), V((x, s * WIDE(x), LIP(x) + .09))] for x in xs], flip=s < 0)
    for i, x in ((0, xs[0]), (-1, xs[-1])): B.sheet(b, 'shell', [[V((x, v * WIDE(x), min(under(x, v), ROOF(x) - .08))), V((x, v * WIDE(x), lerp(ROOF(x), LIP(x) + .09, abs(v) ** 5)))] for v in vs], flip=i != 0)
    b.box('tint', (7.6, -1.0, 6.115), (9.6, 1.0, 6.145))
    for x in (6.6, 7.6, 8.6, 9.6):
        for y in (-.9, .9): b.lathe('bulb', x, y, [(.05, LIP(x) + .095), (.05, LIP(x) + .13)], 10)
    # aerials: the big dome, the smaller one, the radar over them and the raked mast
    b.lathe('white', 6.67, .12, [(.24, 6.0), (.24, 6.09), (.36, 6.12), (.365, 6.42), (.34, 6.62), (.25, 6.80), (.10, 6.88), (.0, 6.89)], 24); b.lathe('white', 6.18, -.62, [(.14, 5.95), (.21, 6.05), (.21, 6.36), (.15, 6.53), (0, 6.60)], 20)
    b.tube('white', [(6.75, .12, 6.86), (6.75, .12, 7.0)], .09, 10); B.sweep(b, 'white', [V((6.14, .02, 7.05)), V((7.36, .22, 7.05))], .11, .12)
    for s in SIDES: b.plate('white', [(6.45, s * .05 - .03, 5.98), (6.02, s * .05 - .03, 5.98), (5.72, s * .05 - .03, 6.9), (5.55, s * .05 - .03, 7.55), (5.62, s * .05 - .03, 7.57), (6.0, s * .05 - .03, 6.95)][::-1], (0, .06, 0))
    b.box('white', (5.78, -.28, 6.86), (5.98, .28, 6.91)); b.ball('lamp', (5.58, 0, 7.60), .045, 10, 7); b.ball('lamp', (5.9, 0, 6.97), .045, 10, 7); B.dome(b, 5.88, .22, 6.91, .09, .12); b.lathe('iron', 5.88, -.22, [(.05, 6.91), (.05, 7.05), (.0, 7.06)], 8)
    # a boat's tender across the after end, her stern to port
    tender(b, 3.52, 3.95)


def tender(b, x, z, y=0.0, crane=True):
    put = lambda a, c, h: V((x + c, y - a, z + h))                                            # a: from her middle toward her bow, which points to starboard
    for s in SIDES:
        P = [(-1.62, .60, .30), (-1.3, .60, .30), (0, .60, .30), (.7, .56, .33), (1.2, .40, .40), (1.52, .17, .46), (1.60, 0, .48)]
        b.tube('tube', [put(a, s * c, h) for a, c, h in P], [.06, .22, .235, .235, .22, .20, .195], 14); b.tube('tube', [put(-1.62, s * .6, .30), put(-1.75, s * .6, .30)], [.06, .01], 10)
        b.tube('iron', [put(a, s * (c + .225), h) for a, c, h in P[1:5]], .025, 6)
        b.box('teak', tuple(put(-.85, s * .3, -.20) + V((-.05, -.05, 0))), tuple(put(-.85, s * .3, .05) + V((.05, .05, 0)))); b.box('teak', tuple(put(.75, s * .3, -.12) + V((-.05, -.05, 0))), tuple(put(.75, s * .3, .12) + V((.05, .05, 0))))
    b.ball('tube', put(1.55, 0, .475), .205, 14, 10)
    B.sheet(b, 'white', [[put(a, -w, .22 + r), put(a, -w * .5, .06 + r), put(a, 0, -.04 + r), put(a, w * .5, .06 + r), put(a, w, .22 + r)] for a, w, r in ((-1.35, .5, 0), (.3, .5, 0), (.9, .42, .06), (1.3, .25, .16), (1.5, .04, .3))])
    b.box('cream', tuple(put(-.35, -.42, .24)), tuple(put(-.75, .42, .46))); b.box('white', tuple(put(-1.30, -.45, .1)), tuple(put(-1.36, .45, .5))); b.box('nonslip', tuple(put(1.0, -.45, .20)), tuple(put(-1.3, .45, .23)))
    b.box('white', tuple(put(.35, -.2, .2)), tuple(put(.05, .2, .72))); b.tube('iron', [put(.0, .14 * math.cos(t), .78 + .14 * math.sin(t)) for t in np.linspace(0, 6.283, 13)], .012, 5, caps=False)
    b.tube('steel', [put(-1.25, -.4, .4), put(-1.25, -.4, 1.12), put(-1.25, .4, 1.12), put(-1.25, .4, .4)], .02, 6)
    # its outboard, tilted
    b.tube('motor', [put(-1.48, 0, 1.10), put(-1.52, 0, .92), put(-1.55, 0, .66)], [.12, .18, .13], 12); b.tube('motor', [put(-1.55, 0, .68), put(-1.62, 0, .05)], [.08, .05], 8); b.tube('grip', [put(-1.56, 0, .02), put(-1.80, 0, .02)], [.13, .15], 14); b.tube('motor', [put(-1.80, 0, .02), put(-1.803, 0, .02)], .125, 14)
    if not crane: return
    # the crane that lifts it
    b.lathe('white', 4.72, -1.35, [(.20, 3.95), (.17, 4.3), (.17, 4.55), (0, 4.60)], 14); B.sweep(b, 'white', [V((4.72, -1.35, 4.62)), V((4.70, .75, 4.70))], .20, .18)


def rails(b):
    for s in SIDES:
        xs = np.concatenate([np.linspace(3.73, 21.3, 80), np.linspace(21.45, L, 12)]); T = [V((x, s * rail_y(x), RAIL(x))) for x in xs]; b.tube('steel', T, .020, 8)
        b.tube('steel', [T[0], V((3.45, s * rail_y(3.45), 2.26)), V((3.22, s * (rail_y(3.3) + .05), 1.98))], .020, 8)
        g = lambda x, t: V((x, s * lerp(half(min(x, NOSE)) - .07, rail_y(x), t), lerp(deck(min(x, NOSE)), RAIL(x), t)))
        b.tube('steel', [g(x, .5) for x in np.concatenate([np.linspace(16.05, 21.3, 30), np.linspace(21.4, 22.1, 6)])], .012, 6)
        for x in POSTS: lean = .22 if x > 15.5 else 0; a = g(x - lean, 0); b.tube('steel', [a, V((x, s * rail_y(x), RAIL(x)))], .015, 6)
        b.tube('steel', [V((21.95, s * .10, 2.66)), V((L - .03, s * .02, RAIL(L)))], .015, 6)
    for s in SIDES:                                                                        # little lamps along the side decks and down the steps
        for x in (6.2, 7.9, 9.6, 11.3, 13.0): b.ball('bulb', (x, s * (wall_y(x, 2.4) + .012), deck(x) + .16), .028, 8, 6)
        for z in (.80, 1.14, 1.48, 1.82): b.ball('bulb', (H.stern(z) - .06, s * 1.415, z + .07), .022, 6, 5)
    # the ensign over the stern
    a, c = V((2.62, 0, 2.42)), V((2.07, 0, 3.32)); b.tube('teak', [a, c], [.022, .014], 8); b.ball('steel', c, .025, 8, 6); d = (a - c).normalized()
    rows = [[c + d * (.06 + .52 * t) + V((-.82 * u, .07 * math.sin(5.5 * u) * (.3 + u), -.10 * u * u - .02 * t * u)) for t in np.linspace(0, 1, 5)] for u in np.linspace(0, 1, 14)]
    B.sheet(b, 'flagred', rows); B.sheet(b, 'flagred', [[p + V((0, .004, 0)) for p in r] for r in rows], flip=True)
    for o, f in ((-.006, False), (.010, True)):
        for k in range(5):
            t0 = 2 * math.pi * k / 5 + .3; petal = [(.0, .0), (.10, -.045), (.165, .0), (.10, .05)]
            P = [(.5 + (r * math.cos(t0) - q * math.sin(t0)) / .82, .5 + (r * math.sin(t0) + q * math.cos(t0)) / .52) for r, q in petal]
            pts = [c + d * (.06 + .52 * t) + V((-.82 * u, .07 * math.sin(5.5 * u) * (.3 + u) + o, -.10 * u * u - .02 * t * u)) for u, t in P]; b.poly('white', pts[::-1] if f else pts)


LAMPS = [('point', (x, y, 3.25), None, Y.WARM, 13) for x in (3.5, 4.9) for y in (-1.1, 1.1)] + [('point', (x, s * .95, 5.35), None, Y.WARM, 15) for x in (7.2, 9.3) for s in SIDES] \
    + [('point', (x, s * (wall_y(x, 2.4) + .20), deck(x) + .30), None, Y.WARM, 2.2) for x in (6.2, 7.9, 9.6, 11.3, 13.0) for s in SIDES] + [('point', (1.0, s * 1.25, 1.05), None, Y.WARM, 7) for s in SIDES] \
    + [('point', (19.9, 0, 3.05), None, Y.WARM, 6), ('point', (3.5, 0, 5.4), None, Y.WARM, 7), ('point', (10.55, 2.6, 4.32), None, (1.0, .04, .02), 3), ('point', (10.55, -2.6, 4.32), None, (.03, 1.0, .25), 2.2)] + [('spot', (14.95, s * .5, 3.70), (3.0, s * .15, -.75), Y.WARM, 26) for s in SIDES]
# a yacht is washed and polished: a little salt and grey in the corners, tea-coloured runs under what is bolted on, a faint line at the water
AGE = {'hull': (.5, 1.2, .25, 0), 'boot': (2.0, 3.0, .2, .5), 'white': (.5, 1.5, .25, 0), 'shell': (.5, 1.2, .22, 0), 'nonslip': (.8, 2.6, .1, 0), 'teak': (2.2, 3.0, 0, 0), 'tan': (1.4, 1.8, 0, 0), 'cream': (1.2, 2.0, 0, 0), 'beige': (.8, 1.6, 0, 0), 'tube': (1.5, 2.5, 0, 0),
       'steel': (.3, 1.0, .5, 0), 'iron': (.5, 2.0, 1.0, 0), 'glass': (.2, .6, 0, 0), 'smoke': (.3, .8, 0, 0), 'motor': (1.2, 1.5, 0, 0), 'flagred': (.7, .8, 0, 0), 'stripe': (1.2, 1.5, 0, 0)}    # for the small age she is given below, so that her white stays even and glossy


# pose 'navy': the same boat with a dark blue hull, a white line at the water and no number (140950 is the white one's)
NAVY = {'hull': ((.010, .024, .075), .16), 'boot': ((.16, .018, .014), .45), 'stripe': ((.74, .74, .70), .3)}


def names(number=True):
    num = lambda s: lambda u, v: on((4.08 if s > 0 else 3.20) - s * u, 1.39 + v, s, .012)
    def badge(s):
        def put(u, v): x = (6.72 if s > 0 else 6.52) - s * u; z = lerp(low(x), up(x), .56) + v; return V((x, s * (fly_y(x) + .008), z))
        return put
    return [('140950', .165, 'slate', [num(1), num(-1)])] * number + [('72', .15, 'slate', [badge(1), badge(-1)])]


def build(look='grey', pose='port'):
    K.reset_scene(40); coll = bpy.data.collections.new('Yacht'); bpy.context.scene.collection.children.link(coll); b = B.Batch()
    hull(b); topsides(b); house(b); bridge(b); hard_top(b); rails(b)
    navy = pose == 'navy'
    B.finish(b, {**DAY, **NAVY} if navy else DAY, look, coll, LAMPS, names(not navy), age=.16, weed=(.0, .11), panes=((1.0, .66, .34), .40, True), table=AGE)
    return coll


if __name__ == '__main__':
    B.run(build, 'yacht', L, 5.5, TOP, {'near': ((.62, .72, .40), 13, (12.5, 0, 3.6), (1600, 1100)), 'aft': ((-.72, .62, .42), 11, (3.6, 0, 2.9), (1600, 1100))}, HERE)
