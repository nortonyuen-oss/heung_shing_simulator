"""超級遊艇 three-decked superyacht with an upright bow, true to scale (metres): a ship that calls, not one of the player's.

python superyacht.py [--look grey|day|night] [--out DIR] [--only view,view] [--samples 40] [--save]

Measured from one photograph of her port side: the camera was worked back from the horizon, her stem and stern, both rails
of her foredeck and her published size (60 m long, 11 m broad). Lines that should be level come out level to 10 cm from end
to end. Her starboard side is the port one mirrored; the transom, what stands on her decks and all under water are estimates."""
import math
import os
import sys

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE]
import boat_kit as B
import boat_look as Y
from boat_kit import SIDES, V, K, lerp, table
from yacht import seat

L, TOP = 60.0, 19.3

DAY = {'hull': ((.80, .81, .81), .18), 'boot': ((.010, .011, .014), .4), 'white': ((.80, .80, .78), .24), 'roof': ((.76, .76, .74), .45), 'soffit': ((.62, .62, .60), .5), 'teak': ((.44, .27, .15), .62), 'caulk': ((.10, .065, .045), .7), 'glass': ((.008, .010, .013), .05), 'pane': ((.008, .010, .013), .05),
       'black': ((.012, .012, .014), .22), 'frame': ((.05, .055, .06), .35), 'recess': ((.16, .16, .16), .7), 'steel': ((.62, .63, .65), .22), 'iron': ((.03, .032, .036), .45), 'wire': ((.30, .30, .31), .35), 'cushion': ((.70, .68, .63), .85), 'pillow': ((.26, .32, .36), .85), 'timber': ((.30, .16, .075), .5),
       'canvas': ((.66, .64, .58), .85), 'float': ((.82, .82, .80), .35), 'pool': ((.05, .34, .40), .08), 'flagred': ((.62, .03, .012), .7), 'line': ((.20, .20, .21), .6), 'rope': ((.70, .68, .60), .9), 'lamp': ((.9, .88, .8), .2), 'bulb': ((.9, .88, .8), .15), 'navred': ((.5, .01, .01), .2), 'navgreen': ((.01, .35, .08), .2)}

poly = lambda P: (lambda x: float(np.interp(x, [p[0] for p in Q], [p[1] for p in Q]))) if (Q := sorted(P)) else None
# ── her sides: half breadth at the rail and at the water, the stem seen from the side, the tops of hull and upper works ──
STEM = table([(-3, 54.5), (-1.6, 57.2), (0, 58.93), (.66, 59.2), (.95, 59.5), (2, 59.87), (5.4, 60), (6.6, 59.93)])
BEAM = table([(0, 4.65), (3, 4.95), (10, 5.36), (16, 5.42), (43, 5.40), (45, 5.25), (47.5, 4.97), (49, 4.74), (51.6, 4.02), (54.2, 2.90), (57, 1.72), (58.4, 1.10), (59.4, .60), (60, .07)])
WATER = table([(0, 4.4), (8, 5.1), (20, 5.3), (36, 5.2), (42, 4.55), (48, 3.15), (54, 1.45), (58, .42), (60, .03)])
HULLTOP = poly([(.5, .93), (1.84, 1.46), (2.52, 1.99), (5.06, 3.72), (5.5, 4.0), (5.9, 4.20), (6.7, 4.34), (14.95, 4.41)])
LINE = 5.45                                                                                 # the black line all along her under the upper deck
RAIL = table([(8.77, 6.50), (9.4, 6.74), (10.3, 6.90), (13, 7.05), (16.7, 7.12), (33, 7.10), (38, 7.05), (42, 6.97), (45, 6.90), (48.9, 6.79), (52.9, 6.62), (56.9, 6.34), (59.2, 6.16), (60, 6.02)])
UNDER = poly([(8.77, 6.46), (9.4, 6.05), (10.5, 5.68), (15, LINE), (60, LINE)])
TAIL = table([(8.77, 4.45), (9.5, 4.85), (11, 5.15), (14, 5.38), (16, 5.42)])                # the upper deck draws in aft
FLUSH = (17.0, 33.1)                                                                        # here the house of the upper deck stands out to her side
EAVE = 8.28


def side(x, z, s=1, out=0.0):
    """a point of her side; the stem leans, so everything near it moves with it."""
    t, w = BEAM(x) if x > 16 or z < LINE - .02 else TAIL(x), WATER(x)
    if z < 0: k = min(1, -z / 2.6); y = w * ((1 - k ** 2.4) ** .5 * .75 + .25 * (1 - k)) + .02
    else: y = lerp(w, t, min(1, z / 5.2) ** lerp(.55, 1.05, min(1, max(0, (x - 30) / 25))))
    if z > 6.2: y -= .10 * min(1, (z - 6.2) / 2.0)
    q = max(0, (x - 46) / 14) ** 2
    return V((x - (60 - STEM(min(z, 6.6))) * q, s * (max(.0, y) + out), z))


def strip(b, mat, lo, hi, out=.03, m=4, n=90, surf=side, both=False, knots=()):
    """what lies on her side between two lines: windows, stripes, plating."""
    lo, hi = sorted(lo), sorted(hi); x0, x1 = lo[0][0], lo[-1][0]; f, g = poly(lo), poly(hi)
    xs = sorted({round(float(v), 4) for v in [*np.linspace(x0, x1, n), *(p[0] for p in lo + hi if x0 <= p[0] <= x1)]})
    for s in SIDES:
        rows = [[surf(x, lerp(f(x), g(x), j / m), s, out) for j in range(m + 1)] for x in xs]; B.sheet(b, mat, rows, flip=s < 0)
        if both: B.sheet(b, mat, [[p - V((0, s * .04, 0)) for p in r] for r in rows], flip=s > 0)


def patch(b, mat, pts, out=.03, n=8, m=5):
    """a four-cornered piece of her side, bent to it: pts go round it."""
    p = [np.array(q) for q in pts]; at = lambda u, v: lerp(lerp(p[0], p[1], u), lerp(p[3], p[2], u), v)
    turn = (p[1] - p[0])[0] * (p[3] - p[0])[1] - (p[1] - p[0])[1] * (p[3] - p[0])[0] > 0
    for s in SIDES: B.sheet(b, mat, [[side(*at(i / n, j / m), s, out) for j in range(m + 1)] for i in range(n + 1)], flip=(s < 0) == turn)


def edge(b, mat, pts, r=.012, out=.012, n=60):
    f = poly(pts); xs = np.linspace(min(p[0] for p in pts), max(p[0] for p in pts), n)
    for s in SIDES: b.tube(mat, [side(x, f(x), s, out) for x in xs], r, 5)


def hull(b):
    xs = [*np.linspace(.5, 14.95, 40), *np.linspace(15.2, 44, 40), *(60 - 16 * (1 - np.linspace(0, 1, 40)) ** 1.6)]
    top = lambda x: LINE if x > 14.95 else HULLTOP(x)
    for s in SIDES:
        B.sheet(b, 'boot', [[side(x, z, s) for z in np.linspace(-2.6, .22 + .22 * max(0, (x - 42) / 12) ** 2 * (x < 54) + .22 * (x >= 54), 9)] for x in xs], flip=s < 0)
        B.sheet(b, 'hull', [[side(x, z, s) for z in np.linspace(.22 + .22 * max(0, (x - 42) / 12) ** 2 * (x < 54) + .22 * (x >= 54), top(x), 16)] for x in xs], flip=s < 0)
        ys = [x for x in xs if x > 15.0]; B.sheet(b, 'hull', [[side(x, z, s) for z in np.linspace(LINE, RAIL(x), 7)] for x in ys], flip=s < 0)
        zs = np.linspace(8.77, 15.2, 26); B.sheet(b, 'hull', [[side(x, z, s) for z in np.linspace(max(UNDER(x), LINE), RAIL(x), 7)] for x in zs], flip=s < 0)
        zs = np.linspace(*FLUSH, 30); B.sheet(b, 'hull', [[side(x, z, s) for z in np.linspace(RAIL(x), EAVE, 5)] for x in zs], flip=s < 0)
        b.poly('hull', [side(FLUSH[0], RAIL(17), s), side(16.35, RAIL(16.35), s), side(FLUSH[0], EAVE, s)][::1 if s < 0 else -1])
    b.soft |= {'hull', 'boot'}
    w = lambda y, z: V((.5, y, z)); B.sheet(b, 'boot', [[V((.5, y * side(.5, z).y, z)) for z in np.linspace(-2.6, .22, 8)] for y in np.linspace(-1, 1, 9)]); B.sheet(b, 'hull', [[V((.5, y * side(.5, z).y, z)) for z in np.linspace(.22, .93, 4)] for y in np.linspace(-1, 1, 9)])
    for lo, hi, m in ((-2.6, .44, 'boot'), (.44, 6.02, 'hull')): B.sheet(b, m, [[V((side(60, z).x + .02 * (1 - abs(t)), t * side(60, z).y, z)) for z in np.linspace(lo, hi, 18)] for t in (-1, 0, 1)], flip=True)
    # the stripes at the water, the black line, the knuckle at the bow, her windows
    edge(b, 'boot', [(15.0, LINE), (59.9, LINE)], .022, .0); edge(b, 'line', [(44.5, .90), (49.5, 1.29), (55.6, 1.68), (59.4, 2.02)], .009, .002)
    strip(b, 'boot', [(16.2, .53), (40, .49), (49.5, .70), (55.5, .58), (57.2, .57), (59.1, .55)], [(16.2, .76), (40, .77), (49.5, .97), (55.5, .86), (59.1, .80)], .02)
    strip(b, 'glass', [(53.5, 5.36), (52.7, 5.03), (51.1, 4.70), (47.4, 4.65), (46.3, 4.38), (45.07, 3.98), (41, 3.86), (35.2, 3.76), (34.4, 3.80), (32.04, 4.30)], [(53.5, 5.37), (33.8, 5.34), (32.04, 4.31)])
    strip(b, 'glass', [(29.68, 5.32), (28.07, 4.36), (13.5, 4.43), (13.06, 4.58)], [(29.68, 5.33), (14.95, 5.42), (13.06, 4.59)], both=True)
    strip(b, 'glass', [(27.6, 4.19), (26.6, 3.84), (18.1, 3.80), (17.1, 4.19)], [(27.6, 4.2), (17.1, 4.2)]); strip(b, 'glass', [(47.33, 2.42), (46.06, 2.14), (45.06, 2.02), (41, 1.93), (24.3, 1.62), (23.7, 1.68), (21.83, 2.36)], [(47.33, 2.43), (21.83, 2.37)])
    strip(b, 'glass', [(33.0, 7.32), (31.3, 7.32), (29.1, 7.12), (27.8, 6.62), (19.1, 6.66), (18.75, 7.30)], [(33.0, 8.24), (19.85, 8.24), (18.75, 7.31)])
    # the light cut edge under each window
    for P in ([(53.6, 5.30), (52.7, 4.97), (51.1, 4.63), (47.4, 4.58), (46.3, 4.31), (45.07, 3.91), (41, 3.79), (35.2, 3.69), (34.3, 3.73), (32.0, 4.22)], [(28.2, 4.28), (13.3, 4.36)], [(27.7, 4.12), (26.6, 3.77), (18.1, 3.73), (17.0, 4.12)], [(47.4, 2.35), (46.06, 2.07), (45.06, 1.95), (41, 1.86), (24.3, 1.55), (23.6, 1.61), (21.75, 2.30)], [(31.3, 7.25), (29.0, 7.05), (27.75, 6.55), (19.1, 6.59)]): edge(b, 'white', P, .035, -.012)
    for x in np.arange(35, 51, 2.35): edge(b, 'frame', [(x, 0)], .0) if False else [b.tube('frame', [side(x, z, s, .036) for z in (poly([(51.1, 4.72), (47.4, 4.67), (46.3, 4.40), (45.07, 4.0), (35, 3.80)])(x), 5.33)], .010, 4) for s in SIDES]
    for x in np.arange(16.6, 28, 2.3): [b.tube('frame', [side(x, z, s, .036) for z in (4.42, 5.38)], .010, 4) for s in SIDES]
    for x in np.arange(20.6, 32.9, 2.45): [b.tube('frame', [side(x, z, s, .036) for z in (6.66 if x < 27.8 else 7.34, 8.22)], .010, 4) for s in SIDES]
    # openings for her lines, small ports, the anchor in its steel pocket, the doors in her side
    strip(b, 'recess', [(58.1, 5.38), (57.7, 5.18), (55.6, 5.14), (55.1, 5.21), (54.8, 5.38)], [(58.1, 5.39), (54.8, 5.39)], .036); strip(b, 'recess', [(51.4, 5.38), (51.0, 5.21), (48.1, 5.19), (47.45, 5.38)], [(51.4, 5.39), (47.45, 5.39)], .040)
    for x in (56.8, 56.2, 50.2, 49.4, 48.6): [b.ball('steel', side(x, 5.27, s, .02), .07, 8, 6) for s in SIDES]
    for x in (51.22, 49.18): patch(b, 'frame', [(x + .30, 2.98), (x - .30, 2.98), (x - .30, 3.32), (x + .30, 3.32)], .022); patch(b, 'glass', [(x + .25, 3.03), (x - .25, 3.03), (x - .25, 3.27), (x + .25, 3.27)])
    patch(b, 'glass', [(28.01, 3.28), (27.47, 3.28), (27.47, 3.57), (28.01, 3.57)]); patch(b, 'frame', [(57.28, .44), (55.50, .44), (55.60, 2.18), (57.28, 2.24)], .028); patch(b, 'steel', [(57.18, .50), (55.62, .50), (55.72, 2.02), (57.18, 2.08)], .040)
    for s in SIDES:
        c = side(56.4, 1.6, s, .10); b.tube('iron', [c + V((0, 0, .35)), c - V((0, 0, .45))], .07, 8); b.tube('iron', [c + V((.42, 0, -.20)), c + V((.18, 0, -.50)), c + V((-.18, 0, -.50)), c + V((-.42, 0, -.20))], [.03, .09, .09, .03], 8)
        for P in ([(16.09, 6.95), (13.71, 6.95), (13.71, 6.0), (16.09, 6.0)], [(16.0, 4.36), (15.05, 4.36), (15.05, 3.40), (16.0, 3.40)], [(43.5, 3.3), (39.8, 3.3), (39.8, 2.75), (43.5, 2.75)][:0]):
            if P: q = [side(x, z, s, .003) for x, z in P]; [b.tube('line', [q[i], q[(i + 1) % 4]], .006, 4) for i in range(4)]
    # the wing of the bridge swells out of her side
    for s in SIDES:
        low, high = poly([(32.0, 6.62), (33.8, 5.92), (40.2, 5.98), (42.9, 6.82)]), poly([(32.0, 6.64), (33, RAIL(33) - .02), (42, RAIL(42) - .06), (42.9, 6.84)])
        R = [[side(x, lerp(low(x), high(x), t), s, .42 * math.sin(math.pi * (x - 32) / 10.9) ** .6 * t ** .7 if 32 < x < 42.9 else 0) for t in np.linspace(0, 1, 8)] for x in np.linspace(32.0, 42.9, 34)]
        B.sheet(b, 'hull', R, flip=s < 0); B.sheet(b, 'white', [[r[-1], side(x, RAIL(x), s, -.02)] for r, x in zip(R, np.linspace(32, 42.9, 34))], flip=s < 0)
        bul = lambda x, z: side(x, z, s, .42 * math.sin(math.pi * (x - 32) / 10.9) ** .6 * ((z - low(x)) / (high(x) - low(x))) ** .7 + .012)
        q = [bul(x, z) for x, z in ((40.15, 6.65), (34.34, 6.66))]; B.sheet(b, 'black', [[bul(x, lerp(6.55, 6.65, t)) for t in (0, 1)] for x in np.linspace(34.6, 40.15, 16)], flip=s < 0)
    # louvres where her side rises to the sun deck
    for k in range(9): t = (k + .5) / 9; z = lerp(7.25, 8.18, t); edge(b, 'line', [(lerp(17.0, 17.75, t), z), (lerp(18.2, 19.2, t), z)], .014, .008, 3)
    # below the water: a skeg, two rudders, two screws
    b.plate('boot', [(4, -.15, -.6), (4, -.15, -2.9), (16, -.15, -2.9), (18, -.15, -2.4)], (0, .3, 0))
    for s in SIDES: b.plate('boot', [(2.0, s * 2.2 - .08, -.6), (2.1, s * 2.2 - .08, -2.7), (3.2, s * 2.2 - .08, -2.7), (3.4, s * 2.2 - .08, -.6)], (0, .16, 0)); b.tube('steel', [(4.2, s * 2.2, -1.75), (10.5, s * 2.2, -1.5)], .11, 10); b.tube('steel', [(4.05, s * 2.2, -1.75), (4.25, s * 2.2, -1.75)], .95, 20)


def stern(b):
    # the platform at the water, the rubbing piece along her quarter
    for s in SIDES:
        rows = [[side(x, .45, s, .0), side(x, .55, s, .17), side(x, .84, s, .17), side(x, .93, s, .0)] for x in np.linspace(.5, 16.1, 30)]; B.sheet(b, 'hull', rows, flip=s < 0); b.poly('hull', rows[0] if s < 0 else rows[0][::-1])
        q = [side(1.9, .9, s), side(1.9, HULLTOP(1.9), s), V((side(1.9, 1.4, s).x, side(1.9, 1.4, s).y - s * .32, HULLTOP(1.9) + .01)), V((side(1.9, 1.4, s).x, side(1.9, 1.4, s).y - s * .32, .9))]; b.poly('white', q if s < 0 else q[::-1])
        patch(b, 'glass', [(6.17, 3.41), (6.89, 3.43), (4.47, 1.86), (3.75, 1.88)]); patch(b, 'recess', [(5.22, 3.66), (5.90, 3.70), (3.59, 1.90), (2.68, 1.92)]); patch(b, 'recess', [(6.81, 3.43), (10.42, 3.43), (10.12, 3.76), (7.4, 3.74)])
        for x in (7.6, 8.4, 9.2, 9.9): b.ball('steel', side(x, 3.55, s, .02), .07, 8, 6)
        # the quarter as a wall with a stair within it
        xs = np.linspace(1.9, 14.95, 40); inn = lambda x: side(x, HULLTOP(x), s).y - s * .32
        B.sheet(b, 'white', [[side(x, HULLTOP(x), s), V((side(x, HULLTOP(x), s).x, inn(x), HULLTOP(x) + .01))] for x in xs], flip=s < 0)
        B.sheet(b, 'white', [[V((x, inn(x), HULLTOP(x) + .01)), V((x, inn(x), min(HULLTOP(x), .9 if x < 6 else 3.3)))] for x in xs], flip=s < 0)
        for k in range(12): x, z = lerp(5.9, 2.5, (k + 1) / 12), lerp(3.35, .95, (k + 1) / 12); y0, y1 = sorted((s * 3.05, inn(4) + s * .0)); b.box('white', (x, y0, z - .25), (x + .36, y1, z)); b.box('teak', (x + .02, y0 + .06, z), (x + .32, y1 - .06, z + .015))
        b.tube('steel', [(2.6, s * 3.1, 1.9), (5.9, s * 3.1, 4.3), (6.3, s * 3.1, 4.32)], .022, 7)
    b.box('white', (.52, -4.6, .5), (2.7, 4.6, .92)); b.box('teak', (.62, -4.45, .92), (2.6, 4.45, .95)); [b.box('caulk', (.62, y - .008, .95), (2.6, y + .008, .953)) for y in np.arange(-4.2, 4.3, .30)]
    # the door of her garage between the stairs, her name goes on it
    q = [V((2.62, -3.05, .92)), V((2.62, 3.05, .92)), V((3.0, 3.05, 1.35)), V((3.0, -3.05, 1.35))]; b.poly('white', q[::-1]); b.poly('white', [V((3.0, -3.05, 1.35)), V((3.0, 3.05, 1.35)), V((4.6, 3.05, 3.42)), V((4.6, -3.05, 3.42))][::-1])
    b.poly('white', [V((4.6, -3.05, 3.42)), V((4.6, 3.05, 3.42)), V((6.2, 3.05, 3.42)), V((6.2, -3.05, 3.42))][::-1])
    for s in SIDES: q = [V((2.62, s * 3.05, .92)), V((3.0, s * 3.05, 1.35)), V((4.6, s * 3.05, 3.42)), V((6.2, s * 3.05, 3.42)), V((6.2, s * 3.05, .92))]; b.poly('white', q if s < 0 else q[::-1])
    P = lambda y, t: V((lerp(3.0, 4.6, t) - .012, y, lerp(1.35, 3.42, t) + .006)); q = [P(-2.7, .06), P(2.7, .06), P(2.7, .94), P(-2.7, .94)]; [b.tube('line', [q[i], q[(i + 1) % 4]], .008, 4) for i in range(4)]
    # the after deck: teak, seats, a table, a rail across
    b.box('teak', (5.9, -4.9, 3.26), (14.2, 4.9, 3.34)); [b.box('caulk', (6.0, y - .008, 3.34), (14, y + .008, 3.343)) for y in np.arange(-4.6, 4.7, .24)]
    seat(b, 'cushion', [(6.5, -2.8), (7.4, -2.8), (7.4, 2.8), (6.5, 2.8)], 3.45, 3.80); seat(b, 'cushion', [(6.35, -2.8), (6.6, -2.8), (6.6, 2.8), (6.35, 2.8)], 3.6, 4.15); b.box('white', (6.4, -2.8, 3.34), (7.4, 2.8, 3.46))
    for s in SIDES: seat(b, 'cushion', [(8.6, s * 3.7 - .4), (10.8, s * 3.7 - .4), (10.8, s * 3.7 + .4), (8.6, s * 3.7 + .4)], 3.45, 3.80); b.box('teak', (8.8, s * 1.0 - .45, 3.70), (10.6, s * 1.0 + .45, 3.76)); b.box('white', (9.5, s * 1.0 - .1, 3.34), (9.9, s * 1.0 + .1, 3.70)); b.tube('white', [(12.35, s * 4.55, 3.34), (12.35, s * 4.55, 5.8)], .17, 16)
    for y in (-1.9, 0, 1.9): seat(b, 'pillow', [(6.62, y - .28), (6.78, y - .28), (6.78, y + .28), (6.62, y + .28)], 3.82, 4.12)
    b.box('glass', (14.2, -5.33, 3.34), (14.26, 5.33, 5.5)); [b.box('frame', (14.17, y - .03, 3.34), (14.22, y + .03, 5.5)) for y in np.linspace(-4.6, 4.6, 7)]
    fence(b, [V((6.05, y, 3.42)) for y in np.linspace(-2.95, 2.95, 7)], .95)


def fence(b, feet, h, r=.022):
    """a steel rail on posts with two wires."""
    for p in feet: b.tube('steel', [p, p + V((0, 0, h))], r * .8, 7)
    b.tube('steel', [p + V((0, 0, h)) for p in feet], r, 7)
    for k in (.35, .68): b.tube('steel', [p + V((0, 0, h * k)) for p in feet], r * .4, 5)


def upper(b):
    """the upper deck: her foredeck and bulwarks, the bridge, the open deck aft."""
    fd = table([(8.8, 6.05), (43, 6.02), (50, 5.85), (60, 5.35)]); inn = lambda x, s: side(x, RAIL(x), s).y - s * (.24 if x > 16 else .16)
    xs = [*np.linspace(9.0, 44, 60), *(59.55 - 15.55 * (1 - np.linspace(0, 1, 36)) ** 1.6)]
    for s in SIDES:
        I = [V((side(x, RAIL(x), s).x, s * max(.02, s * inn(x, s)), RAIL(x) + .015)) for x in xs]
        B.sheet(b, 'white', [[side(x, RAIL(x), s), p] for x, p in zip(xs, I)], flip=s < 0); B.sheet(b, 'white', [[p, V((p.x, p.y, fd(x)))] for x, p in zip(xs, I)], flip=s < 0)
    B.sheet(b, 'white', [[V((side(x, 6.1).x, t * (side(x, 6.1).y + .01), RAIL(x) + .017)) for t in (-1, 0, 1)] for x in (59.3, 59.55, 59.8, 60)], flip=True); b.soft.add('white')
    B.sheet(b, 'teak', [[V((x, t * abs(inn(x, 1)), fd(x))) for t in np.linspace(-1, 1, 7)] for x in xs], flip=True); B.sheet(b, 'soffit', [[V((x, t * side(x, UNDER(x) + .01).y, UNDER(x))) for t in np.linspace(-1, 1, 7)] for x in np.linspace(8.77, 16, 16)])
    B.sheet(b, 'hull', [[V((8.77, t * side(8.77, 6.48).y, z)) for z in (6.44, 6.52)] for t in np.linspace(-1, 1, 5)]); B.sheet(b, 'white', [[V((x, t * side(8.9, 6.48).y, z)) for x, z in ((8.77, 6.51), (9.02, 6.62), (9.02, 6.0))] for t in np.linspace(-1, 1, 5)], flip=True)
    for k in np.arange(-17, 18): y = k * .30; X = [x for x in xs if abs(inn(x, 1)) > abs(y) + .05]; [b.tube('caulk', [V((x, y, fd(x) + .004)) for x in X if a <= x <= c], .007, 4, caps=False) for a, c in ((9, 16.5), (40.2, 60)) if len([x for x in X if a <= x <= c]) > 1]
    # before the bridge: a settee round two tables, the raised hatch over the tender's well, winches, the jack staff
    b.box('white', (43.0, -3.3, 6.0), (43.9, 3.3, 6.42)); seat(b, 'cushion', [(43.0, -3.3), (43.9, -3.3), (43.9, 3.3), (43.0, 3.3)], 6.42, 6.60); seat(b, 'cushion', [(42.75, -3.3), (43.05, -3.3), (43.05, 3.3), (42.75, 3.3)], 6.5, 7.0)
    for s in SIDES:
        b.box('white', (43.9, s * 2.9 - .45, 5.95), (46.9, s * 2.9 + .45, 6.40)); seat(b, 'cushion', [(43.9, s * 2.9 - .45), (46.9, s * 2.9 - .45), (46.9, s * 2.9 + .45), (43.9, s * 2.9 + .45)], 6.40, 6.58); b.box('teak', (44.6, s * 1.0 - .5, 6.42), (46.2, s * 1.0 + .5, 6.48)); b.box('white', (45.2, s * 1.0 - .12, 5.95), (45.6, s * 1.0 + .12, 6.42))
        for x in (43.3, 44.4, 45.5): seat(b, 'pillow', [(x, s * 3.22 - .09), (x + .5, s * 3.22 - .09), (x + .5, s * 3.22 + .09), (x, s * 3.22 + .09)], 6.60, 6.92)
        b.lathe('steel', 56.4, s * .75, [(.24, fd(56.4)), (.22, fd(56) + .22), (.14, fd(56) + .32), (.20, fd(56) + .52), (0, fd(56) + .55)], 14); b.box('white', (57.2, s * .45 - .15, fd(57)), (57.8, s * .45 + .15, fd(57) + .3))
        for x in (54.6, 48.4): b.tube('steel', [(x - .3, s * (BEAM(x) - .55), fd(x) + .22), (x + .3, s * (BEAM(x) - .55), fd(x) + .22)], .05, 8); [b.tube('steel', [(x + d, s * (BEAM(x) - .55), fd(x)), (x + d, s * (BEAM(x) - .55), fd(x) + .24)], .045, 8) for d in (-.15, .15)]
        # small screens at the sides of the bridge, the ladder up behind it
        b.box('white', (33.1, min(s * 4.0, s * 5.29), 6.0), (33.25, max(s * 4.0, s * 5.29), EAVE))
    B.sheet(b, 'white', [[V((x, y * w, fd(x) + h)) for y, h in ((-1, 0), (-1, .52), (-.94, .60), (.94, .60), (1, .52), (1, 0))] for x, w in ((49.3, 1.75), (51.5, 1.70), (54.0, 1.35))], flip=True)
    for x, w, f in ((49.3, 1.75, True), (54.0, 1.35, False)): q = [V((x, y * w, fd(x) + h)) for y, h in ((-1, 0), (-1, .52), (-.94, .60), (.94, .60), (1, .52), (1, 0))]; b.poly('white', q if f else q[::-1])
    b.tube('line', [V((51.6, y, fd(51.6) + .612)) for y in (-1.6, 1.6)], .008, 4); b.tube('steel', [(58.9, 0, fd(59) + .0), (58.9, 0, 7.35)], .03, 8)
    # the bridge: glass leaning out at the top, round in front
    n = 60

    def ring(front, w, z):
        out = []
        for i in range(n + 1):
            a = math.pi * i / n; t = math.sin(a) ** .8; f = max(0, 1 - max(0, (t - .45) / .55) ** 2.6) ** .5; out.append(V((lerp(33.2, front, t), (-1 if a < math.pi / 2 else 1) * w * f, z)))
        return out
    A, C, D, E = ring(41.9, 4.10, 6.0), ring(41.0, 4.02, 7.10), ring(40.1, 4.0, 7.13), ring(41.2, 4.12, 8.22)
    for p, q, m in ((A, C, 'white'), (C, D, 'white'), (D, E, 'pane')): B.sheet(b, m, [[u, v] for u, v in zip(p, q)])
    b.soft |= {'glass', 'pane'}
    for i in (8, 13, 18, 23, 27, 33, 37, 42, 47, 52): b.tube('frame', [D[i] + (D[i] - V((36, 0, 7.1))).normalized() * .01, E[i] + (E[i] - V((36, 0, 8.2))).normalized() * .01], .022, 6)
    # the open deck aft of it
    b.box('glass', (17.6, -5.28, 6.05), (17.66, 5.28, EAVE)); [b.box('frame', (17.56, y - .03, 6.05), (17.62, y + .03, EAVE)) for y in np.linspace(-4.7, 4.7, 7)]
    b.lathe('teak', 14.3, 0, [(1.05, 6.74), (1.05, 6.80), (0, 6.80)], 28); b.lathe('white', 14.3, 0, [(.35, 6.05), (.14, 6.3), (.14, 6.74)], 14)
    for k in range(8): t = math.pi * k / 4 + .39; c = V((14.3 + 1.55 * math.cos(t), 1.55 * math.sin(t), 0)); b.box('cushion', (c.x - .24, c.y - .24, 6.36), (c.x + .24, c.y + .24, 6.52)); b.box('cushion', (c.x + .20 * math.cos(t) - .12, c.y + .20 * math.sin(t) - .12, 6.5), (c.x + .20 * math.cos(t) + .12, c.y + .20 * math.sin(t) + .12, 6.92))
    seat(b, 'cushion', [(10.0, -3.2), (10.9, -3.2), (10.9, 3.2), (10.0, 3.2)], 6.2, 6.52); seat(b, 'cushion', [(9.85, -3.2), (10.1, -3.2), (10.1, 3.2), (9.85, 3.2)], 6.4, 6.92); b.box('teak', (11.5, -1.0, 6.42), (12.2, 1.0, 6.47)); b.box('white', (11.75, -.2, 6.05), (11.95, .2, 6.42))
    F = [V((x, s * (TAIL(x) - .20), RAIL(x) + .01)) for s, X in ((-1, np.linspace(15.6, 10.2, 5)), (1, np.linspace(10.2, 15.6, 5))) for x in X]; fence(b, F[:5] + [V((9.75, y, 6.80)) for y in np.linspace(-4.2, 4.2, 6)] + F[5:], .60)
    a, c = V((9.3, 0, 6.7)), V((8.0, 0, 9.0)); b.tube('steel', [a, c], [.035, .02], 8); d = (a - c).normalized()
    fly = lambda u, t: c + d * (.06 + 1.05 * t) + V((-.55 * u + .08 * math.sin(4.5 * u), 1.25 * u, -.75 * u * u - .06 * t * u)); R = [[fly(u, t) for t in np.linspace(0, 1, 5)] for u in np.linspace(0, 1, 14)]; B.sheet(b, 'flagred', R); B.sheet(b, 'flagred', [[p + V((.005, 0, 0)) for p in r] for r in R], flip=True)
    for o in (-.008, .013): b.tube('white', [fly(u, t) + V((o, 0, 0)) for u, t in [(u, .03) for u in np.linspace(.02, .98, 9)] + [(.98, t) for t in (.3, .6, .97)] + [(u, .97) for u in np.linspace(.98, .02, 9)]], .035, 4)


def sun(b):
    """the sun deck: the long white body over the bridge, the arches, the hard top, the mast."""
    lo = poly([(42.55, 8.44), (41.6, 8.26), (40.8, EAVE - .03), (19.7, EAVE), (15.8, 8.52), (14.05, 9.04)]); hi = table([(14.05, 9.10), (15, 9.35), (17, 9.55), (19.8, 9.78), (21.6, 9.86), (31, 9.86), (34, 9.75), (36.6, 9.44), (39.2, 9.38), (40.4, 9.20), (41.4, 8.96), (42.2, 8.70), (42.55, 8.52)])
    hb = table([(14.05, 4.45), (15.5, 4.85), (18, 5.12), (32, 5.20), (35, 5.02), (38, 4.42), (40, 3.55), (41.4, 2.45), (42.2, 1.35), (42.55, .25)]); FLOOR = 8.82
    xs = [*np.linspace(14.05, 36, 50), *(42.55 - 6.55 * (1 - np.linspace(0, 1, 34)) ** 1.7)]
    for s in SIDES:
        sec = lambda x: [V((x, s * w, z)) for w, z in ((hb(x) * .94, lo(x)), (hb(x), lerp(lo(x), hi(x), .16)), (hb(x) * 1.004, lerp(lo(x), hi(x), .45)), (hb(x) * .996, lerp(lo(x), hi(x), .85)), (max(.02, hb(x) - .06), hi(x)))]
        B.sheet(b, 'white', [sec(x) for x in xs], flip=s < 0); q = lambda x: V((x, s * max(.02, hb(x) - .30), hi(x) + .01)); Q = [x for x in xs if x <= 39.6]
        B.sheet(b, 'white', [[sec(x)[-1], q(x)] for x in Q], flip=s < 0); B.sheet(b, 'white', [[q(x), V((x, q(x).y, FLOOR))] for x in Q], flip=s < 0)
        Z = np.linspace(17.0, 33.3, 30); B.sheet(b, 'white', [[side(x, EAVE, s), V((x, s * hb(x) * .985, lerp(lo(x), hi(x), .12)))] for x in Z], flip=s < 0)
        q = [*sec(14.05), V((14.05, 0, 9.10)), V((14.05, 0, 9.04))]; b.poly('white', q if s < 0 else q[::-1])
        edge_ = [V((x, s * (hb(x) * 1.004 + .004), lo(x) + .05)) for x in np.linspace(19.8, 33, 20)]; b.tube('line', edge_, .012, 4)
    F = [x for x in xs if x >= 39.5]; B.sheet(b, 'white', [[V((x, t * max(.02, hb(x) - .06), hi(x) + .24 * (1 - t * t) * min(1, (42.6 - x) / 1.4))) for t in np.linspace(-1, 1, 15)] for x in F], flip=True)
    B.sheet(b, 'white', [[V((39.5, t * 3.4, z)) for z in (FLOOR, hi(39.5) + .22 * (1 - t * t))] for t in np.linspace(-1, 1, 9)])
    Q = [x for x in xs if x <= 39.6]; B.sheet(b, 'teak', [[V((x, t * (hb(x) - .30), FLOOR)) for t in np.linspace(-1, 1, 7)] for x in Q], flip=True); B.sheet(b, 'soffit', [[V((x, t * hb(x) * .94, lo(x))) for t in np.linspace(-1, 1, 9)] for x in xs])
    for k in np.arange(-15, 16): y = k * .30; [b.tube('caulk', [V((x, y, FLOOR + .004)) for x in (a, c)], .007, 4, caps=False) for a, c in ((14.9, 20), (31.5, 38.5)) if abs(y) < hb(c if c > 30 else a) - .4]
    # the arches and their long black windows
    ARCH = 4.72; plane = lambda x, z, s, out: V((x, s * (ARCH + out - .10 * (z - 9.7)), z)); f_hi = [(33.85, 9.80), (33.4, 10.08), (32.2, 10.48), (30.1, 11.16), (28.7, 11.50), (21.2, 11.50), (19.5, 9.74)]
    strip(b, 'white', [(33.85, 9.70), (19.5, 9.70)], f_hi, 0, 3, 40, plane); strip(b, 'white', [(33.85, 9.70), (19.5, 9.70)], f_hi, -.22, 3, 40, lambda x, z, s, o: plane(x, z, -s, o)) if False else None
    for s in SIDES:
        f, g = poly(f_hi), 9.70; X = sorted({*np.linspace(19.5, 33.85, 40), 33.4, 32.2, 30.1, 28.7, 21.2}); I = lambda x, z: plane(x, z, s, -.24)
        B.sheet(b, 'white', [[I(x, lerp(g, f(x), t)) for t in (0, .5, 1)] for x in X], flip=s > 0); B.sheet(b, 'white', [[plane(x, f(x), s, 0), I(x, f(x))] for x in X], flip=s < 0)
    g_hi, g_lo = [(30.7, 9.90), (29.3, 10.49), (27.3, 10.88), (25, 11.00), (22.8, 11.05), (21.55, 9.88)], [(30.7, 9.88), (21.55, 9.87)]
    strip(b, 'glass', g_lo, g_hi, .012, 2, 40, plane); strip(b, 'glass', g_lo, g_hi, -.252, 2, 40, lambda x, z, s, o: plane(x, z, s, o)); edge2 = poly(g_hi)
    for s in SIDES:
        for x in (24.0, 26.4, 28.6): b.tube('frame', [plane(x, z, s, .016) for z in (9.90, edge2(x) - .03)], .010, 4)
    # the hard top, its dark skylight
    ht = table([(19.3, 4.5), (20.5, 4.72), (28, 4.74), (30, 4.35), (31.3, 3.2), (32.0, 1.7), (32.25, .3)]); u = poly([(19.3, 11.60), (20.1, 11.20), (30, 11.22), (32.25, 11.42)]); e = table([(19.3, 11.66), (21, 11.72), (28, 11.68), (31, 11.52), (32.25, 11.46)]); crown = table([(19.3, 11.72), (21, 12.08), (25, 12.18), (29, 11.98), (32.25, 11.48)])
    X = [*np.linspace(19.3, 28, 24), *(32.25 - 4.25 * (1 - np.linspace(0, 1, 24)) ** 1.6)]
    B.sheet(b, 'white', [[V((x, t * ht(x), lerp(e(x), crown(x), (1 - abs(t) ** 2.4)))) for t in np.linspace(-1, 1, 21)] for x in X], flip=True); B.sheet(b, 'soffit', [[V((x, t * ht(x) * .95, u(x))) for t in np.linspace(-1, 1, 9)] for x in X])
    for s in SIDES: B.sheet(b, 'white', [[V((x, s * ht(x) * .95, u(x))), V((x, s * ht(x), e(x)))] for x in X], flip=s < 0)
    B.sheet(b, 'white', [[V((19.3, t * ht(19.3) * .97, z)) for z in (11.60, 11.70)] for t in np.linspace(-1, 1, 7)])
    B.sheet(b, 'pane', [[V((x, t * min(2.7, ht(x) * .60), lerp(e(x), crown(x), 1 - (abs(t) * min(2.7, ht(x) * .60) / ht(x)) ** 2.4) + .035)) for t in np.linspace(-1, 1, 11)] for x in np.linspace(20.2, 29.3, 30)], flip=True)
    for s in SIDES: b.box('black', (30.7, s * 1.6 - .16, 11.84), (31.1, s * 1.6 + .16, 11.90))
    # under it: the bar, posts, seats; before it a pool, sun beds, a glass screen
    b.box('timber', (30.0, -1.9, FLOOR), (30.35, 1.9, 11.2)); b.box('white', (31.0, -1.7, FLOOR), (31.5, 1.7, 9.85)); b.box('teak', (30.9, -1.8, 9.85), (31.6, 1.8, 9.90))
    for s in SIDES:
        b.tube('white', [(30.6, s * 3.3, FLOOR), (30.6, s * 3.3, 11.3)], .09, 12); seat(b, 'cushion', [(22.5, s * 3.5 - .5), (28.5, s * 3.5 - .5), (28.5, s * 3.5 + .5), (22.5, s * 3.5 + .5)], 8.95, 9.25)
        for x in (37.2, 38.2): seat(b, 'cushion', [(x - .4, s * 1.6 - .85), (x + .4, s * 1.6 - .85), (x + .4, s * 1.6 + .85), (x - .4, s * 1.6 + .85)], 8.95, 9.14)
        for x in (15.6, 17.75): seat(b, 'cushion', [(x - .95, s * 2.6 - .4), (x + .95, s * 2.6 - .4), (x + .95, s * 2.6 + .4), (x - .95, s * 2.6 + .4)], 8.95, 9.12); b.box('white', (x - .9, s * 2.6 - .35, FLOOR), (x + .9, s * 2.6 + .35, 8.96))
        b.tube('steel', [V((x, s * (hb(x) - .22), hi(x) + .30)) for x in np.linspace(34.2, 38.8, 10)], .018, 6); q = [V((34.2, s * (hb(34.2) - .22), hi(34.2))), V((38.8, s * (hb(38.8) - .22), hi(38.8)))]
        for x in np.linspace(34.2, 38.8, 5): b.tube('steel', [V((x, s * (hb(x) - .22), hi(x))), V((x, s * (hb(x) - .22), hi(x) + .30))], .014, 6)
    b.lathe('white', 34.6, 0, [(1.45, FLOOR), (1.45, 9.32), (1.38, 9.40), (1.12, 9.40), (1.08, 9.24)], 32); b.lathe('pool', 34.6, 0, [(1.10, 9.25), (0, 9.26)], 32)
    G = [V((x, s * (hb(x) - .22), hi(x) + .005)) for s, X in ((-1, np.linspace(19.2, 15.2, 5)), (1, np.linspace(15.2, 19.2, 5))) for x in X]; fence(b, G[:5] + [V((14.75, y, 9.28)) for y in np.linspace(-4.2, 4.2, 6)] + G[5:], .75)
    # the mast: a white foot, the black fin leaning aft, domes, radars, the pole with its yards
    fin = lambda m, P, w0, w1: ([b.poly(m, [V((x, s * lerp(w0, w1, min(1, max(0, (z - 12.1) / 3.3))), z)) for x, z in (P if s < 0 else P[::-1])]) for s in SIDES], [b.poly(m, [V((p[0], -lerp(w0, w1, min(1, max(0, (p[1] - 12.1) / 3.3))), p[1])), V((q[0], -lerp(w0, w1, min(1, max(0, (q[1] - 12.1) / 3.3))), q[1])), V((q[0], lerp(w0, w1, min(1, max(0, (q[1] - 12.1) / 3.3))), q[1])), V((p[0], lerp(w0, w1, min(1, max(0, (p[1] - 12.1) / 3.3))), p[1]))][::-1]) for p, q in zip(P, P[1:] + P[:1])])
    fin('white', [(25.6, 12.10), (25.5, 12.42), (21.1, 13.50), (19.9, 13.50), (22.5, 12.10)][::-1], 1.0, .7); fin('black', [(25.4, 12.44), (25.2, 12.75), (21.4, 14.95), (19.75, 15.38), (21.0, 13.60), (21.9, 13.30)][::-1], .42, .22)
    for s in SIDES: b.box('black', (21.2, min(0, s * 1.6), 13.42), (22.6, max(0, s * 1.6), 13.50)); b.lathe('black', 21.9, s * 1.35, [(.42, 13.50), (.66, 13.66), (.68, 14.25), (.60, 14.62), (.40, 14.88), (.18, 14.98), (0, 15.0)], 22)
    b.box('black', (22.9, -.45, 14.42), (24.3, .45, 14.50)); b.lathe('float', 23.55, 0, [(.26, 14.50), (.32, 14.72), (.26, 14.98), (.10, 15.12), (0, 15.14)], 16); b.box('float', (21.8, -.13, 15.14), (25.0, .13, 15.30)) if False else b.box('float', (23.40, -1.6, 15.14), (23.70, 1.6, 15.30))
    b.box('black', (19.6, -.5, 15.34), (22.0, .5, 15.42)); b.lathe('float', 21.6, 0, [(.18, 15.42), (.20, 15.62), (.08, 15.74), (0, 15.75)], 12); b.box('float', (21.50, -.65, 15.74), (21.70, .65, 15.85))
    b.tube('black', [(20.0, 0, 15.3), (19.95, 0, 17.6)], [.18, .12], 10)
    for z, r in ((16.29, 1.25), (17.60, .75)): b.box('black', (19.6, -r, z - .04), (20.6, r, z + .04))
    for y, z0, z1 in ((0, 17.6, 19.25), (.6, 17.6, 18.5), (-.6, 17.6, 18.7), (1.1, 16.3, 17.1), (-1.1, 16.3, 17.0)): b.tube('iron', [(20.0, y, z0), (20.0, y, z1)], .022, 6)
    for z in (15.9, 16.9): b.ball('lamp', (20.25, 0, z), .08, 10, 7)
    for s in SIDES: b.tube('wire', [(18.9 + .8, s * 3.6, 11.75), (18.0, s * 3.6, 16.6)], .014, 5)
    c = V((20.1, -1.15, 16.2)); fl = lambda u, t: c + V((-.02 - .75 * u, .06 * math.sin(5 * u), -.08 - .50 * t - .16 * u * u)); R = [[fl(u, t) for t in np.linspace(0, 1, 4)] for u in np.linspace(0, 1, 9)]; B.sheet(b, 'flagred', R); B.sheet(b, 'flagred', [[p + V((0, .004, 0)) for p in r] for r in R], flip=True)
    for o, f in ((-.008, False), (.012, True)):                                              # the flag of the port she visits
        for k in range(5): t0 = 2 * math.pi * k / 5 + .3; pts = [fl(.5 + r * math.cos(t0) - q * math.sin(t0), .5 + (r * math.sin(t0) + q * math.cos(t0)) * 1.4) + V((0, o, 0)) for r, q in ((0, 0), (.11, -.05), (.21, 0), (.11, .06))]; b.poly('white', pts[::-1] if f else pts)
    for s in SIDES: b.box('black', (40.55, s * 4.3 - .12, RAIL(40.5)), (40.85, s * 4.3 + .12, RAIL(40.5) + .22)) if False else b.ball('navred' if s > 0 else 'navgreen', side(41.0, RAIL(41) + .10, s, -.1), .10, 10, 7)


BLUE = (.10, .50, 1.0)
LAMPS = [('point', (x, y, 5.15), None, Y.WARM, 26) for x in (8.6, 11.6) for y in (-2.6, 2.6)] + [('point', (x, y, 8.15), None, Y.WARM, 26) for x in (11.6, 15.4) for y in (-2.6, 2.6)] + [('point', (x, y, 10.9), None, Y.WARM, 24) for x in (20.8, 24.5, 28.4) for y in (-2.6, 2.6)] \
    + [('point', (x, s * 1.9, 9.45), None, Y.WARM, 8) for x in (33.0, 36.2) for s in SIDES] + [('point', (34.6, 0, 9.75), None, (.12, .75, .95), 16), ('point', (45.2, 0, 6.95), None, Y.WARM, 14), ('point', (43.9, 1.9, 6.95), None, Y.WARM, 9), ('point', (43.9, -1.9, 6.95), None, Y.WARM, 9)] \
    + [('point', (x, s * (BEAM(x) - .55), RAIL(x) - .55), None, Y.WARM, 5) for x in (35.5, 38.5, 48.0, 51.0, 54.0) for s in SIDES] + [('spot', (43.6, s * 1.8, 6.7), (-2.6, -s * .3, 1.7), Y.WARM, 45) for s in SIDES] \
    + [('point', (4.4, s * 3.9, 2.9), None, Y.WARM, 9) for s in SIDES] + [('point', (1.7, y, 1.7), None, Y.WARM, 9) for y in (-2.4, 2.4)] + [('spot', (26.4, 0, 12.7), (-4.2, 0, 1.6), Y.WARM, 40), ('spot', (18.6, 0, 12.2), (1.2, 0, 5), Y.WARM, 40)] \
    + [('point', (x, s * (WATER(x) + .75), .35), None, BLUE, 15) for x in (3, 8, 13, 18, 23, 28, 33, 38, 43, 48, 53) for s in SIDES] + [('point', (-.6, y, .35), None, BLUE, 15) for y in (-3.2, 0, 3.2)] \
    + [('point', (41.0, 5.7, 7.3), None, (1.0, .04, .02), 3), ('point', (41.0, -5.7, 7.3), None, (.03, 1.0, .25), 2.4)]
# new, washed every morning: the least of a salt line at the water and grey in the corners
AGE = {'hull': (.3, .8, .10, 0), 'boot': (1.6, 2.4, .1, .3), 'white': (.3, 1.1, .12, 0), 'soffit': (.3, 1.0, .05, 0), 'teak': (2.0, 2.4, 0, 0), 'cushion': (.8, 1.2, 0, 0), 'black': (.6, 1.0, 0, 0), 'float': (.5, 1.2, 0, 0), 'steel': (.3, .8, .3, 0), 'iron': (.5, 1.5, .8, 0),
       'glass': (.2, .4, 0, 0), 'pane': (.2, .4, 0, 0), 'flagred': (.5, .6, 0, 0), 'recess': (.3, 1.0, .2, 0), 'timber': (.4, .6, 0, 0)}


def names():
    flank = lambda s: lambda u, v: side(30.45 - s * u, 6.28 + v, s, .018)
    door = lambda t0: lambda u, v: V((lerp(3.0, 4.6, t0 + v / 2.62) - .025, -u, lerp(1.35, 3.42, t0 + v / 2.62) + .02))
    return [('雲海  SEA OF CLOUDS', .34, 'slate', [flank(1), flank(-1)]), ('雲海', .62, 'slate', [door(.62)]), ('SEA OF CLOUDS', .26, 'slate', [door(.27)])]


def build(look='grey', pose='port'):
    K.reset_scene(40); coll = bpy.data.collections.new('Superyacht'); bpy.context.scene.collection.children.link(coll); b = B.Batch()
    hull(b); stern(b); upper(b); sun(b)
    B.finish(b, DAY, look, coll, LAMPS, names(), age=.13, weed=(.0, .10), panes=((1.0, .66, .34), .42, True), table=AGE)
    return coll


if __name__ == '__main__':
    c = (30, 0, 7.6)
    B.run(build, 'superyacht', L, 11.2, TOP, {'port': ((0, 1, 0), 65, c, (2400, 900)), 'starboard': ((0, -1, 0), 65, c, (2400, 900)), 'bow': ((1, 0, 0), 25, c, (1000, 1000)), 'stern': ((-1, 0, 0), 25, c, (1000, 1000)), 'top': ((0, 0, 1), 65, (30, 0, 0), (2400, 520)),
        **{f'a_{e}_{n}': ((.62 * d, .74 * s, .40), 60, (30, 0, 5.8), (1600, 1050)) for e, d in (('bow', 1), ('stern', -1)) for n, s in (('port', 1), ('starboard', -1))},
        'near': ((-.70, .62, .42), 30, (13, 0, 6.0), (1600, 1100)), 'fore': ((.66, .66, .46), 32, (41, 0, 7.0), (1600, 1100))}, HERE)
