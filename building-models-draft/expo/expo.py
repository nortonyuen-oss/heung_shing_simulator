"""香城會議展覽中心: a great roof like a sea bird's wings over halls stacked three high, its beak out over a bowed glass front.

python expo.py [--look grey|day|night] [--out DIR] [--only view,view] [--samples 40] [--scale 1] [--save]

True to scale, in metres, on a lot of 200 x 200 (ten tiles by ten). Z up from the pavement, the front (the beak) faces -Y. What was measured: README.md."""
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE] + [os.path.join(HERE, '..', d) for d in ('shuntak', 'harbourcity', 'parks', 'hospital')]
import ferry as F
import city as C
import looks
import parks
import hospital as Q
import boat_kit as B
import boat_look as Y
import vehicle_kit as K
import numpy as np
from mathutils import Vector as V
from ship_kit import Batch, Face

LX = LY = 200.0
CX, Y0 = 100.0, 20.0                                         # the axis; the roof's own zero on it
NAME, LATIN = '香城會議展覽中心', 'HEUNG SHING CONVENTION AND EXHIBITION CENTRE'
TEAL = ('blue', 'blue2')

DAY = {'skin': ((.60, .605, .60), .38), 'skin2': ((.50, .51, .515), .42), 'rib': ((.34, .35, .355), .5), 'fascia': ((.44, .45, .455), .4), 'soffit': ((.22, .23, .235), .6), 'slot': ((.02, .035, .04), .2), 'blue': ((.012, .13, .19), .08), 'blue2': ((.02, .19, .25), .10), 'clear': ((.07, .17, .19), .08), 'mullion': ((.42, .46, .47), .5), 'band': ((.68, .68, .66), .55), 'band2': ((.52, .525, .515), .6),
       'grey': ((.34, .35, .35), .7), 'deck': ((.27, .26, .235), .95), 'flag': ((.50, .46, .39), .85), 'joint': ((.27, .24, .20), .9), 'steel': ((.44, .46, .47), .4), 'dark': ((.025, .03, .035), .6), 'inner': ((.06, .07, .07), .8), 'canopy': ((.16, .30, .32), .15), 'gold': ((.72, .42, .07), .25), 'red': ((.42, .05, .04), .5), 'black': ((.035, .037, .04), .5), 'road': ((.17, .17, .165), .9), 'line': ((.72, .70, .62), .8),
       'tile': ((.66, .65, .61), .55), 'tile2': ((.57, .56, .525), .6), 'seam': ((.40, .395, .37), .8), 'sill': ((.72, .71, .675), .6), 'bench': ((.32, .17, .07), .6), 'iron': ((.03, .035, .035), .5)}
DAY.update({f'{n}_{k}': DAY[n] for n in ('blue', 'blue2', 'clear') for k in looks.LIT})


def curve(*p):
    """a smooth line through [(y, value)]."""
    from scipy.interpolate import PchipInterpolator
    f = PchipInterpolator([q[0] for q in p], [q[1] for q in p]); lo, hi = p[0][0], p[-1][0]; return lambda y: float(f(min(max(y, lo), hi)))


# the lower wings: how far out they reach, how high their edge and their root stand, by the distance from the beak
OUT = curve((12, 37), (16, 47), (23, 58), (34, 69), (50, 79), (72, 86), (98, 88), (130, 83), (152, 75), (172, 64)); BROW = curve((12, 35.5), (22, 40), (38, 43.5), (58, 42), (84, 36.5), (110, 34.5), (138, 37), (172, 43)); ROOT = curve((12, 36), (30, 41), (46, 45), (70, 43.5), (110, 42), (172, 44)); ROOT_X = 31.0
# the upper wings, out of the back of the beak
CROWN = curve((-13, 62.5), (10, 59), (40, 53), (70, 48.5), (112, 46.5), (174, 50.5)); REACH = curve((13, 37), (38, 37), (47, 41), (60, 53), (78, 63), (102, 67), (126, 61), (146, 47), (160, 30), (169, 14), (174, .2)); LIFT = curve((13, 0), (44, 0), (52, 3.2), (64, 7.0), (88, 7.6), (118, 5.6), (150, 4.6), (174, 6.5)); HUMP = curve((-13, 0), (30, 0), (62, 3.6), (100, 5.4), (140, 3.4), (174, 0)); NOSE = curve((-13, 26), (16, 11), (46, 0))
INNER = curve((12, 36.6), (20, 33), (32, 28))


def low(x, y):
    """the lower wing's height."""
    x = abs(x); o = OUT(y); t = min(max((x - ROOT_X) / max(o - ROOT_X, .1), -.2), 1.0); return ROOT(y) * (1 - t) + BROW(y) * t - 7.0 * t * (1 - t) * min(1, max(0, (y - 20) / 50))


def high(u, v):
    """the upper roof at u (-1 to 1 across) and v (from the beak back): a point."""
    e = v + NOSE(v); w = REACH(e); edge = low(w, e) + LIFT(e); z = edge + (CROWN(v) - edge) * (1 - abs(u) ** 2.3) + HUMP(v) * math.sin(math.pi * abs(u)) ** 1.3; return V((u * w, v + NOSE(v) * u * u, z))


def over(x, y):
    """the underside of the roof above a point."""
    if abs(x) > 36.0 or y > 46: return low(x, y) - 1.1
    v = y
    for _ in range(8): v = y - NOSE(v) * (min(1, abs(x) / REACH(v + NOSE(v)))) ** 2
    return high(min(1, abs(x) / REACH(v + NOSE(v))), v).z - 1.1


W = lambda x, y, z: V((CX + x, Y0 + y, z))


def sheet(b, grid, mat, under='soffit', t=1.1, trim=None, edge='fascia', taper=.35):
    """a curved roof: its skin, its soffit, the fascia between. grid[i][j] points; trim(i, j): another material for a panel."""
    n, m = len(grid), len(grid[0]); up = [[None] * m for _ in range(n)]
    for i in range(n):
        for j in range(m):
            a = grid[min(i + 1, n - 1)][j] - grid[max(i - 1, 0)][j]; c = grid[i][min(j + 1, m - 1)] - grid[i][max(j - 1, 0)]; q = a.cross(c); q = q.normalized() if q.length > 1e-6 else V((0, 0, 1)); up[i][j] = q if q.z > 0 else -q
    for i in range(n - 1):
        for j in range(m - 1): b.poly(trim(i, j) if trim else mat, [grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]])
    low_ = [[grid[i][j] - up[i][j] * t for j in range(m)] for i in range(n)]; N = lambda i, j: i * m + j
    b.mesh(under, [p for r in low_ for p in r], [(N(i, j), N(i, j + 1), N(i + 1, j + 1), N(i + 1, j)) for i in range(n - 1) for j in range(m - 1)])
    rim = [(0, j) for j in range(m)] + [(i, m - 1) for i in range(n)] + [(n - 1, j) for j in range(m - 1, -1, -1)] + [(i, 0) for i in range(n - 1, -1, -1)]
    for (i, j), (k, l) in zip(rim, rim[1:]):
        if (grid[i][j] - grid[k][l]).length > 1e-5: b.poly(edge, [grid[i][j] + up[i][j] * .18, grid[k][l] + up[k][l] * .18, low_[k][l], low_[i][j]])
    return up


def seams(b, line, up, r=.07, mat='rib'): b.tube(mat, [p + q * .05 for p, q in zip(line, up)], r, 4)


def roofs(b):
    for s in (-1, 1):                                        # the lower wings
        vs = [12 + 160 * (k / 64) ** 1.12 for k in range(65)]; g = [[W(s * (INNER(y) + (OUT(y) - INNER(y)) * j / 14), y, low(INNER(y) + (OUT(y) - INNER(y)) * j / 14, y)) for j in range(15)] for y in vs]
        up = sheet(b, g, 'skin', trim=lambda i, j: 'skin2' if j >= 12 or i >= 62 else 'skin')
        for i in range(2, 64, 2): seams(b, g[i], up[i], .05)
        for j in (4, 8, 12): seams(b, [r[j] for r in g], [r[j] for r in up], .07)
        for k in range(5): i = 40 + 2 * k; b.plate('slot', [g[i][11].lerp(g[i][12], f) + up[i][11] * .08 for f in (.35, .65)] + [g[i + 1][11].lerp(g[i + 1][12], f) + up[i][11] * .08 for f in (.65, .35)], (0, 0, .05))
    n, m = 72, 40; vs = [-13 + 187 * (k / n) ** 1.1 for k in range(n + 1)]; g = [[W(*high(2 * j / m - 1, v)) for j in range(m + 1)] for v in vs]
    up = sheet(b, g, 'skin', t=1.3, trim=lambda i, j: 'skin2' if i < 7 or min(j, m - 1 - j) < 2 else 'skin')
    for i in range(0, n + 1): seams(b, g[i], up[i], .05) if i < 8 or i % 2 == 0 else None
    for j in range(2, m - 1, 2): seams(b, [r[j] for r in (g[:8] if j not in (2, 20, 38) else g)], [r[j] for r in (up[:8] if j not in (2, 20, 38) else up)], .05 if j != 20 else .16)
    for i in range(12, 34, 6): [b.tube('rib', [g[i][j] + up[i][j] * .08 for j in rng], .16, 4) for rng in (range(3, 38),)]             # the bold ribs behind the beak
    for s in (1, -1):                                        # slots: along the beak's sides and the wings' rims
        for k in range(4): i, j = 2 + 2 * k, (2 if s < 0 else m - 3); q = [g[i][j].lerp(g[i + 1][j], .15), g[i][j].lerp(g[i + 1][j], .85), g[i][j + 1].lerp(g[i + 1][j + 1], .85), g[i][j + 1].lerp(g[i + 1][j + 1], .15)]; b.plate('slot', [p + up[i][j] * .06 for p in q], (0, 0, .05))
        for k in range(5): i, j = 44 + 4 * k, (3 if s < 0 else m - 4); q = [g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]]; c = sum(q, V((0, 0, 0))) / 4; b.plate('slot', [c + (p - c) * .8 + up[i][j] * .08 for p in q], (0, 0, .05))


def pane(late, base, lit=.5):
    return base + (f'_{late.choice(looks.LIT)}' if late.random() < lit else '')


def glass(b, pts, z0, z1, late, mats=TEAL, step=3.0, rise=3.6, lit=.4, post='mullion', r=.10, out=0.0):
    """a wall of glass along a line; z1: its height, or a function of the point (the roof's underside)."""
    P = [V((*p, 0)) for p in pts]
    for a, c in zip(P, P[1:]):
        n = max(1, round((c - a).length / step)); q = (c - a).normalized(); o = V((q.y, -q.x, 0))
        for k in range(n):
            p0, p1 = a.lerp(c, k / n), a.lerp(c, (k + 1) / n); t0, t1 = (z1(p.x - CX, p.y - Y0) if callable(z1) else z1 for p in (p0, p1))
            if max(t0, t1) < z0 + .3: continue
            rows = max(1, round((max(t0, t1) - z0) / rise)); up = V((0, 0, 1))
            for i in range(rows):
                h0, h1 = z0 + rise * i, z0 + rise * (i + 1); q4 = [p0 + up * h0, p1 + up * h0, p1 + up * (min(h1, t1) if i < rows - 1 else t1), p0 + up * (min(h1, t0) if i < rows - 1 else t0)]; m = mats[(i // 1) % len(mats)] if len(mats) > 1 and late.random() < .75 else mats[0]; b.poly(pane(late, m, lit), q4)
                if i: b.tube(post, [p0 + up * min(h0, t0) + o * .1, p1 + up * min(h0, t1) + o * .1], r * .7, 4)
            b.tube(post, [p0 + up * z0 + o * .1, p0 + up * t0 + o * .1], r, 4)


def belt(b, pts, z0, z1, d, mat='band', back=.6):
    """a band of cladding following a line, d proud of it."""
    P = [V((*p, 0)) for p in pts]; T = [(P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized() for i in range(len(P))]; O = [p + V((t.y, -t.x, 0)) * d for p, t in zip(P, T)]; I = [p - V((t.y, -t.x, 0)) * back for p, t in zip(P, T)]; n = len(P); vs = [p + V((0, 0, z)) for L in (O, I) for z in (z0, z1) for p in L]
    b.mesh(mat, vs, [q for i in range(n - 1) for q in ((i, i + 1, n + i + 1, n + i), (2 * n + i + 1, 2 * n + i, 3 * n + i, 3 * n + i + 1), (n + i, n + i + 1, 3 * n + i + 1, 3 * n + i), (i + 1, i, 2 * n + i, 2 * n + i + 1))] + [(0, n, 3 * n, 2 * n), (n - 1, 3 * n - 1, 4 * n - 1, 2 * n - 1)])


def fine(pts, n=10, closed=False):
    """a smooth line through points."""
    from scipy.interpolate import PchipInterpolator
    P = np.array(pts, float); s = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; t = np.linspace(0, s[-1], n); return [(float(PchipInterpolator(s, P[:, 0])(u)), float(PchipInterpolator(s, P[:, 1])(u))) for u in t]


L = lambda pts: [(CX + x, Y0 + y) for x, y in pts]
BOW = [(29 * math.sin(a), 42 - 25 * math.cos(a)) for a in np.linspace(-math.radians(88), math.radians(88), 25)]      # the front hall's glass
FLANK = fine([(29, 42), (44, 42), (58, 50), (68, 64), (72, 84)], 15)
SIDE = fine([(72, 84), (73, 104), (68, 132), (60, 166)], 16)


def mirror(p): return [(-x, y) for x, y in p[::-1]]


def halls(b, late, rnd):
    """the body under the wings."""
    whole = BOW + FLANK[1:] + SIDE[1:]; ring = mirror(SIDE)[:-1] + mirror(FLANK)[:-1] + BOW + FLANK[1:] + SIDE[1:]; pts = L(ring); inn = [(CX + (x - CX) * .965, 125 + (y - 125) * .965) for x, y in pts]
    b.plate('inner', [(x, y, 6) for x, y in inn], (0, 0, 22)); b.plate('deck', [(x, y, 25.2) for x, y in pts], (0, 0, .5))
    for s in (1, -1):
        e = (lambda p: p) if s > 0 else mirror
        glass(b, L(e(FLANK)), 7.4, over, late, lit=.35); glass(b, L(e(SIDE)), 25.6, over, late, lit=.3)
    glass(b, L(BOW), 7.4, over, late, mats=('clear',), step=2.9, rise=4.0, lit=.62, r=.13)
    for x, y in BOW[2:-2:3]: b.tube('steel', [W(x * .96, (y - 42) * .96 + 42, 7), W(x * .96, (y - 42) * .96 + 42, over(x, y))], .42, 8)
    # ground floor: dark glass behind round columns, the band over it
    inner = L(fine([(x * .95, (y - 42) * .95 + 43.5) for x, y in ring], 70)); glass(b, inner, .2, 5.6, late, mats=('clear',), step=3.2, rise=2.7, lit=.75, post='mullion'); belt(b, inner, 0, .35, .2, 'band2'); belt(b, pts, 5.4, 7.4, 1.2, 'band'); b.plate('band2', [(x, y, 5.5) for x, y in pts], (0, 0, .4))
    cols = fine(ring, 62); [b.tube('band', [W(x, y + .3, 0), W(x, y + .3, 5.6)], .48, 10) for x, y in cols]
    for z in (6.05, 6.75): belt(b, pts, z - .035, z + .035, 1.22, 'seam')
    # the front's balconies, a broad one at the foot, two over it
    for z, d, e in ((7.4, 6.0, 46), (14.4, 4.4, 41), (21.4, 3.0, 41)):
        for run in (L(BOW), L([(28.6, 42), (e, 42.0)]), L([(-e, 42.0), (-28.6, 42)])):
            dd = d if len(run) > 2 else d - .05; belt(b, run, z, z + 1.9, dd, 'band', back=.2); belt(b, run, z + .9, z + .96, dd + .02, 'seam', back=-dd)
            P = [V((*p, 0)) for p in run]; T = [(P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized() for i in range(len(P))]; rail = [p + V((t.y, -t.x, 0)) * (dd - .25) for p, t in zip(P, T)]; b.tube('steel', [p + V((0, 0, z + 2.75)) for p in rail], .06, 4); [b.tube('steel', [p + V((0, 0, z + 1.9)), p + V((0, 0, z + 2.75))], .05, 4) for p in rail]
        [b.box('deck', (CX + min(s * 20, s * (e - .3)), Y0 + 41.5 - (d - .5), z + .6), (CX + max(s * 20, s * (e - .3)), Y0 + 42.2, z + .75)) for s in (1, -1)]
    # the sides: white blades over blue glass, three halls high, with a plain shoulder at either end
    for s in (1, -1):
        e = (lambda p: p) if s > 0 else mirror; flank = L(e(fine(FLANK[8:] + SIDE[1:12], 24))); glass(b, [(x + s * 1.6, y) for x, y in flank], 7.4, 25.4, late, step=4.5, rise=6.0, lit=.3)
        for k in range(10): z = 8.3 + 1.78 * k; belt(b, flank, z, z + .98, 2.5, 'band', back=-1.7)
        belt(b, flank, 25.3, 26.9, 2.7, 'band', back=0); belt(b, flank, 7.2, 8.0, 2.9, 'band', back=0)
        for part in (fine(FLANK[6:9], 5), fine(SIDE[10:14], 7)): q = L(e(part)); belt(b, q, 7.2, 27.4, 3.1, 'band2', back=.2); [belt(b, q, 7.2 + 1.45 * k - .04, 7.2 + 1.45 * k + .04, 3.13, 'seam', back=-3) for k in range(1, 14)]
        b.tube('band2', [W(s * 72, 133, 0), W(s * 72, 133, 29.5)], 6.2, 32); [b.tube('seam', [W(s * 72, 133, z), W(s * 72, 133, z + .08)], 6.23, 32) for z in np.arange(2, 29, 1.45)]; b.tube('deck', [W(s * 72, 133, 29.5), W(s * 72, 133, 29.56)], 5.6, 24)
        # the side door's canopy, a wave of white metal on raking struts
        c = [(y, 9.6 + 2.0 * math.sin(math.pi * (y - 78) / 34) + .8 * math.sin(2 * math.pi * (y - 78) / 34)) for y in np.linspace(78, 112, 15)]; sheet(b, [[W(s * (73 + 11.5 * j / 4), y, z + .9 * (j / 4) ** 2) for j in range(5)] for y, z in c], 'skin', t=.45)
        for y in (82, 90, 98, 106): b.tube('steel', [W(s * 75.4, y, 17.5), W(s * 82, y, 11.6)], .14, 6)
        glass(b, L(e([(75.9, 80), (75.9, 110)])) if s > 0 else [(CX - 75.9, Y0 + 110), (CX - 75.9, Y0 + 80)], .2, 7.2, late, step=3, rise=3.4, lit=.7)
    # the back: plain, towards whatever is linked to it later
    y = Y0 + 166; f = Face(b, (CX + 60, y, 0), (-1, 0, 0), (0, 1, 0)); b.box('grey', (CX - 60, y - 1, 0), (CX + 60, y, 30)); [f.box('seam', 0, 120, z - .04, z + .04, 0, .03) for z in np.arange(2, 30, 2)]; [f.box('dark', 8 + 12 * k, 15 + 12 * k, 0, 5, 0, .05) for k in range(9)]; [f.box('band', 7.5 + 12 * k, 15.5 + 12 * k, 5, 5.5, 0, .8) for k in range(9)]
    for a, c in ((-60, -38), (-38, -14), (-14, 14), (14, 38), (38, 60)): glass(b, [(CX + c, y - .4), (CX + a, y - .4)], 30, over, late, step=4, lit=.3)
    b.box('skin2', (CX - 33, Y0 + 138, 42.6), (CX + 33, Y0 + 166.5, 43.7))                     # the flat roof at the back, between the wings' roots
    # the long dark window between the wings
    for s in (1, -1):
        ys = np.linspace(49, 164, 40); line = [(CX + s * (REACH(v) - 4.2), Y0 + v) for v in ys]; line = line if s > 0 else line[::-1]
        for (x0, y0), (x1, y1) in zip(line, line[1:]):
            q = [(x, yy, low(x - CX, yy - Y0) - .2, low(REACH(yy - Y0), yy - Y0) + LIFT(yy - Y0) + .2) for x, yy in ((x0, y0), (x1, y1))]; b.poly(pane(late, 'blue', .3), [V((q[0][0], q[0][1], q[0][2])), V((q[1][0], q[1][1], q[1][2])), V((q[1][0], q[1][1], q[1][3])), V((q[0][0], q[0][1], q[0][3]))]); b.tube('mullion', [V((q[0][0], q[0][1], q[0][2])), V((q[0][0], q[0][1], q[0][3]))], .12, 4)
    # columns along the shoulder's terrace, under the wing
    for s in (1, -1):
        for x, v in fine(FLANK[9:] + SIDE[1:9], 8): b.tube('steel', [W(s * (x + 2.0), v, 26.8), W(s * (x + 2.0), v, low(x + 2, v) - .9)], .42, 10)


def flower(b, x, y, z, r, mat='gold'):
    """the town's flower, gilt, on its stand."""
    b.tube('red', [(x, y, z), (x, y, z + .5)], 4.0, 24); b.tube('red', [(x, y, z + .5), (x, y, z + 1.1)], 2.9, 24); b.tube('flag', [(x, y, z + 1.1), (x, y, z + 3.0)], [1.3, .9], 12); b.tube(mat, [(x, y, z + 3), (x, y, z + 4.4)], [.4, .25], 8); c = V((x, y, z + 4.6)); b.ball(mat, c, r * .2, 10, 8)
    for k in range(5):
        a = math.pi * 2 * k / 5 - math.pi / 2; d = V((math.cos(a), math.sin(a), 0)); s = V((-d.y, d.x, 0)); g = [[c + d * r * (.12 + .88 * i / 7) + s * r * .42 * math.sin(math.pi * (.08 + .88 * i / 7)) ** .8 * (j / 2 - 1) + V((0, 0, r * (.75 * (i / 7) ** 1.3 + .16 * (j / 2 - 1) ** 2 - .25 * (i / 7) ** 4))) for j in range(5)] for i in range(8)]; b.mesh(mat, [p for q in g for p in q], [(i * 5 + j, i * 5 + j + 1, i * 5 + j + 6, i * 5 + j + 5) for i in range(7) for j in range(4)])


FLAGS = []


def square(b, rnd):
    """the ground: the promenade before the beak with its trees, flags and the gilt flower, the coaches' lane on the right."""
    b.box('curb', (0, 0, -.8), (LX, LY, -.06)); b.box('flag', (.9, .9, -.8), (LX - .9, LY - .9, 0))
    for k in range(1, 50): u = 4.0 * k; b.box('joint', (u - .06, .9, -.05), (u + .06, LY - .9, .006)); b.box('joint', (.9, u - .06, -.05), (LX - .9, u + .06, .006))
    b.box('road', (184.5, .9, 0), (196.5, LY - .9, .05)); [b.box('line', (190.4, 47 + 7 * k, .05), (190.6, 50.5 + 7 * k, .065)) for k in range(-6, 21)]; [b.box('curb', (x - .15, .9, 0), (x + .15, LY - .9, .16)) for x in (184.5, 196.5)]
    for r_, w in ((46, 1.1), (54, .6), (62, 1.1)):                # rings of darker stone round the bow
        arc = [(CX + r_ * 1.05 * math.sin(a), Y0 + 42 - r_ * math.cos(a)) for a in np.linspace(-1.35, 1.35, 60)]; arc = [q for q in arc if q[1] > 1.5]; b.mesh('joint', [V((x + (x - CX) / r_ * d, y + (y - Y0 - 42) / r_ * d, .012)) for d in (-w, w) for x, y in arc], [(k, k + 1, k + 1 + len(arc), k + len(arc)) for k in range(len(arc) - 1)])
    for k in range(-6, 7): a = k * .2; b.tube('joint', [(CX + 40 * 1.05 * math.sin(a), Y0 + 42 - 40 * math.cos(a), .0), (CX + 61 * 1.05 * math.sin(a), max(1.5, Y0 + 42 - 61 * math.cos(a)), .0)], .28, 4)
    for x0, y0, w, d, h in ((4, 4, 22, 5, 9), (30, 4, 20, 5, 8.6), (54, 4, 16, 5, 9), (130, 4, 16, 5, 9), (150, 4, 20, 5, 8.6), (172, 4, 10, 5, 9)):
        n = max(1, round(w / 7)); Q.box_bed(b, x0, y0, x0 + w, y0 + d, rnd)
        for k in range(n) if not 142 < x0 < 180 else (): C.broadleaf(b, x0 + w * (k + .5) / n, y0 + d / 2, .6, h * rnd.uniform(.85, 1.05), rnd)
    for x0, y0, w, d, t in ((5, 18, 12, 9, 2), (24, 15, 14, 7, 2), (4, 36, 7, 22, 3), (4, 66, 5, 30, 4), (128, 16, 12, 7, 2), (4, 104, 5, 30, 4), (4, 142, 6, 26, 3)):
        Q.box_bed(b, x0, y0, x0 + w, y0 + d, rnd)
        for k in range(t): C.broadleaf(b, x0 + (w * (k + .5) / t if w > d else w / 2), y0 + (d * (k + .5) / t if d > w else d / 2), .6, rnd.uniform(7, 9), rnd)
    for k in range(12): Q.box_bed(b, 197.2, 4 + 16 * k, 199, 14 + 16 * k, rnd); C.broadleaf(b, 198, 9 + 16 * k, .5, 5.6, rnd)
    flower(b, 100, 11.5, 0, 2.9)
    FLAGS[:] = [(84, 9, 12.2), (88, 9, 13.2), (112, 9, 13.2), (116, 9, 12.2)]
    for x, y, z in FLAGS: b.tube('steel', [(x, y, 0), (x, y, z + .2)], [.12, .07], 8); b.ball('gold', (x, y, z + .3), .17, 8, 6)
    for x, y in ((28, 11), (52, 12), (76, 7), (124, 7), (148, 12), (172, 11), (20, 30), (180, 30), (12, 62), (12, 100), (12, 138), (12, 176)): C.light(b, x, y, 0, (0, -1) if y < 40 else (1, 0), 7.5)
    for y in (28, 56, 84, 126, 154, 180): C.light(b, 183.4, y, 0, (1, 0), 8)
    for x in (34, 46, 60, 66, 134, 140, 154, 166): Q.bench(b, x, 10.4)
    # the name on a stone wall at the near corner
    b.box('band2', (146, 24.5, 0), (174, 26, .6)); b.box('band', (147, 24.8, .6), (173, 25.8, 6.0)); b.box('sill', (146.8, 24.6, 6.0), (173.2, 26, 6.2)); Q.tiles(Face(b, (147, 24.8, 0), (1, 0, 0), (0, -1, 0)), 0, 26, .6, 6.0, 0, 2.6, 1.35)


def signs(b, coll, mats):
    n = [0]
    def put(text, font, h, f, u, v, m, w=.02): n[0] += 1; K.letters(text, font, h, lambda a, c: f.p(u + a, v + c, .05), mats[m], coll, f'Sign {n[0]}', weight=w, solid=w > 0)
    f = Face(b, (147, 24.8, 0), (1, 0, 0), (0, -1, 0)); put('香城會議', Y.ZH, 1.75, f, 15.6, 4.5, 'black'); put('展覽中心', Y.ZH, 1.75, f, 15.6, 2.3, 'black'); Q.blossom(f, b, 4.6, 3.2, 1.9)


def build(look='grey', pose='port'):
    import bpy
    K.reset_scene(40); coll = bpy.data.collections.new('Expo'); bpy.context.scene.collection.children.link(coll); b = Batch(); rnd, late = random.Random(1997), random.Random(71); C.LAMPS.clear(); Q.LAMPS.clear()
    square(b, rnd); halls(b, late, rnd); roofs(b)
    B.GREY = {'skin': .70, 'skin2': .60, 'rib': .46, 'fascia': .56, 'soffit': .34, 'slot': .1, 'mullion': .5, 'band': .70, 'band2': .60, 'grey': .46, 'deck': .36, 'flag': .52, 'joint': .36, 'steel': .5, 'dark': .1, 'inner': .15, 'canopy': .3, 'gold': .6, 'red': .28, 'black': .1, 'road': .3, 'line': .6, 'tile': .66, 'tile2': .58, 'seam': .46, 'sill': .7, 'bench': .3, 'iron': .1, **{n: .13 if n.startswith('blue') else .22 for n in DAY if n.split('_')[0] in ('blue', 'blue2', 'clear')}}
    M = B.materials({**parks.DAY, **DAY, **C.MATS}, look); signs(b, coll, M); obs = b.write(M, coll); import park_paint; park_paint.flags(coll, FLAGS, look)
    if look != 'grey':
        import expo_paint; expo_paint.dress(M, obs, coll, look, sys.modules[__name__])
    return coll


ACROSS, WIDE, HIGH = 2048 * 4 / 10, 2048, 2048                       # the game's picture
LOT, BASE, TALL, PIECES = (0.0, 0.0, LX, LY), 0.0, 66, ((0, 0, 10, 10),)
PAGE = dict(title='香城會議展覽中心　線稿', note='一格地 20 米，成幅地 10 × 10 格；左右對稱', box=(-6, 206, -6, 206, -2, 64), scale=6, names={'north': '正面（鳥喙向前）', 'west': '右面', 'south': '背面（估計）', 'east': '左面', 'top': '俯視（下邊係正面）'}, dims=[
    ('north', (-3, 0, 0), (-3, 0, 62.5), '頂 62 米', 62, 0), ('north', (12, 0, -1), (188, 0, -1), '屋頂闊 176 米', 0, 26), ('west', (0, 7, 1), (0, 194, 1), '屋頂長 187 米', 0, 34), ('top', (0, -3, 0), (200, -3, 0), '地 200 米', 0, 18)])
VIEWS = {**{f'g_{n}': ((x * .612, y * .612, .5), 262, (100, 100, 12), (1900, 1500)) for n, x, y in (('a', 1, -1), ('b', -1, -1))},
         'sea': ((.30, -.93, .20), 215, (100, 90, 26), (1900, 1000)), 'air': ((.78, -.48, .42), 230, (102, 100, 20), (1900, 1100)), 'front': ((.42, -.86, .30), 105, (100, 36, 26), (1700, 1250)), 'flank': ((.90, -.34, .28), 110, (172, 100, 20), (1700, 1250)), 'back': ((.55, .72, .48), 250, (100, 104, 14), (1900, 1300)), 'top': ((0, -.02, 1), 215, (100, 100, 0), (1300, 1300))}

if __name__ == '__main__':
    B.views = lambda *a: {}; stage = K.stage
    def lowered(*a): st = stage(*a); st.objects['Floor'].location.z = -.85; return st
    K.stage = lowered
    B.REACH = 700; B.run(build, 'expo', 200, 200, 60, VIEWS, HERE)
