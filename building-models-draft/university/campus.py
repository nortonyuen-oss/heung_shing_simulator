"""香城大學: the old main building. A long front of brick and stucco, colonnades between pavilions with little domes, a clock tower over the middle and, behind, a hall between four courts.

python campus.py [--look grey|day|night] [--out DIR] [--only view,view] [--samples 40] [--scale 1] [--save]

True to scale, in metres, on a lot of 120 x 120 (six tiles by six). Z up from the pavement, the front faces -Y. What was measured: README.md."""
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE] + [os.path.join(HERE, '..', d) for d in ('shuntak', 'harbourcity', 'parks', 'hospital', 'legco')]
import ferry as F
import city as C
import looks
import parks
import hospital as Q
import legco as G
import boat_kit as B
import boat_look as Y
import vehicle_kit as K
import numpy as np
from mathutils import Vector as V
from ship_kit import Batch, Face

LX = LY = 120.0
CX, FY, HALF, DEEP = 60.0, 30.0, 42.0, 78.0                  # the axis, the front wall, half the front, the depth
F1, F2, CAP, ENT, TOP = 5.2, 10.3, 14.6, 16.0, 17.2           # the first and second floors, the colonnade's capitals, the cornice, the balustrade
NAME, LATIN = '香城大學', 'THE UNIVERSITY OF HEUNG SHING'

DAY = {'stucco': ((.66, .57, .50), .8), 'stucco2': ((.58, .50, .44), .8), 'trim': ((.76, .73, .67), .7), 'joint': ((.33, .27, .23), .9), 'brick': ((.33, .115, .075), .85), 'brick2': ((.27, .09, .06), .85), 'granite': ((.50, .47, .42), .7), 'inner': ((.16, .11, .09), .85), 'wood': ((.13, .055, .03), .6), 'glass': ((.035, .05, .055), .12), 'roof': ((.075, .08, .09), .8), 'seam': ((.14, .145, .155), .8),
       'metal': ((.42, .52, .54), .45), 'rib': ((.33, .42, .44), .5), 'terra': ((.40, .17, .10), .85), 'pave': ((.44, .24, .16), .9), 'pave2': ((.53, .36, .24), .9), 'face': ((.03, .035, .04), .4), 'gilt': ((.62, .42, .12), .35), 'iron': ((.03, .035, .035), .5), 'steel': ((.44, .46, .47), .4), 'deck': ((.27, .25, .22), .95), 'bench': ((.36, .15, .06), .6), 'black': ((.035, .037, .04), .5), 'crest': ((.35, .05, .04), .5),
       'tile': ((.66, .65, .61), .55), 'tile2': ((.57, .53, .48), .7), 'sill': ((.72, .70, .65), .6)}
DAY.update({f'glass_{k}': DAY['glass'] for k in looks.LIT})


class Side(Face):
    """one side of the building, u from its left end to the right, d out of the wall."""
    def poly(self, m, pts): self.b.poly(m, [self.p(*q) for q in pts])


def side(b, x, y, right, out): return Side(b, (CX + x, FY + y, 0), right, out)


def lit(late, p=.4): return 'glass' + (f'_{late.choice(looks.LIT)}' if late.random() < p else '')


def pane(w, u, r, z0, z1, d, late, rows=3, cols=2, p=.4, frame='wood'):
    """a square-headed window let into the wall."""
    w.box(lit(late, p), u - r, u + r, z0, z1, d - .04, d); [w.box(frame, u - r + 2 * r * k / cols - .05, u - r + 2 * r * k / cols + .05, z0, z1, d, d + .06) for k in range(cols + 1)]; [w.box(frame, u - r, u + r, z0 + (z1 - z0) * k / rows - .04, z0 + (z1 - z0) * k / rows + .04, d, d + .06) for k in range(rows + 1)]


def hole(w, mat, u0, u1, z0, z1, holes, d0=-.5, d1=0.0):
    """a wall with square openings [(u0, u1, z0, z1)], all in one row."""
    e = u0
    for a, c, lo, hi in sorted(holes): w.box(mat, e, a, z0, z1, d0, d1); w.box(mat, a, c, z0, lo, d0, d1); w.box(mat, a, c, hi, z1, d0, d1); e = c
    w.box(mat, e, u1, z0, z1, d0, d1)


def rustic(w, u0, u1, z0, z1, d, step=.62):
    for k in range(1, int((z1 - z0) / step) + 1): w.box('joint', u0, u1, z0 + step * k - .025, z0 + step * k + .025, d, d + .008)


def ground(w, u0, u1, n, late, door=(), d=0.0, r=.95):
    """the ground floor: channelled stucco, segment-headed windows with their keystones."""
    q = (u1 - u0) / n; hs = [(u0 + q * (k + .5) - r, u0 + q * (k + .5) + r, 0.3 if k in door else 1.25, 3.95) for k in range(n)]; hole(w, 'stucco', u0, u1, 0, F1 - .35, hs, d - .6, d); w.box('granite', u0, u1, 0, .55, d, d + .10)
    for k, (a, c, lo, hi) in enumerate(hs):
        u = (a + c) / 2; pane(w, u, r, lo, hi, d - .42, late, 3, 3); w.poly('stucco', [(a, hi + .01, d + .005), (a, hi - .30, d + .005), (u - r * .5, hi - .08, d + .005), (u, hi + .01, d + .005)]); w.poly('stucco', [(u, hi + .01, d + .005), (u + r * .5, hi - .08, d + .005), (c, hi - .30, d + .005), (c, hi + .01, d + .005)])
        w.box('trim', u - .2, u + .2, hi - .05, hi + .6, d, d + .14); [w.box('trim', u + s * (r + .22) - .22, u + s * (r + .22) + .22, hi - .35, hi + .12, d, d + .07) for s in (-1, 1)]; w.box('trim', a - .2, c + .2, lo - .16, lo, d, d + .16) if lo > 1 else None
    for a, c in zip([u0] + [h[1] for h in hs], [h[0] for h in hs] + [u1]): rustic(w, a, c, .55, F1 - .5, d)
    w.box('trim', u0, u1, F1 - .35, F1, d - .6, d + .28)


def rail(w, u0, u1, z0, z1, d, k=.42): G.balusters(w, u0, u1, z0, z1, d, 'trim', k)


def parapet(w, u0, u1, n, d=-.35):
    """the balustrade round the roof, a pedestal every bay."""
    q = (u1 - u0) / n; w.box('trim', u0, u1, ENT - .62, ENT - .25, -.7, .55); w.box('trim', u0, u1, ENT - .25, ENT, -.7, .80); w.box('stucco', u0, u1, CAP + .35, ENT - .6, -.7, .10)
    for k in range(n): rail(w, u0 + q * k + .35, u0 + q * (k + 1) - .35, ENT, TOP, d)
    for k in range(n + 1): u = min(max(u0 + q * k, u0 + .35), u1 - .35); w.box('trim', u - .35, u + .35, ENT, TOP + .1, d - .35, d + .35); w.box('trim', u - .42, u + .42, TOP + .1, TOP + .22, d - .42, d + .42)


def loggia(w, u0, u1, n, late, door=()):
    """a colonnade two floors high on the ground floor's wall, brick rooms behind it, an iron balcony half way up."""
    q = (u1 - u0) / n; ground(w, u0, u1, n, late, door); w.box('deck', u0, u1, F1 - .3, F1 + .02, -3.0, 0); hole(w, 'brick', u0, u1, F1, ENT - .5, [], -3.4, -3.0); w.box('stucco2', u0, u1, ENT - .6, ENT - .3, -3.2, 0); w.box('deck', u0, u1, F2 - .28, F2, -3.0, -.55); w.box('trim', u0, u1, F2 - .34, F2 + .03, -.62, -.48)
    for k in range(n):
        u = u0 + q * (k + .5)
        for z in (F1, F2): w.box('trim', u - .98, u + .98, z + .02, z + 3.45, -3.0, -2.93); pane(w, u, .80, z + .05, z + 3.25, -2.9, late, 4, 2, .5); w.box('trim', u - 1.15, u + 1.15, z + 3.45, z + 3.65, -3.0, -2.8)
        rail(w, u - q / 2 + .55, u + q / 2 - .55, F1, F1 + 1.0, -.05)
        a, c = u - q / 2 + .42, u + q / 2 - .42; pts = [(a + (c - a) * i / 8, F2 + 1.05 + .32 * math.cos(math.pi * 2 * i / 8)) for i in range(9)]; w.rod('iron', pts, .045, -.5, 4); w.rod('iron', [(a, F2 + .12), (c, F2 + .12)], .04, -.5, 4); [w.rod('iron', [(a + (c - a) * i / 16, F2 + .1), (a + (c - a) * i / 16, F2 + 1.05 + .32 * math.cos(math.pi * 2 * i / 16))], .022, -.5, 3) for i in range(1, 16)]; w.rod('trim', [(u + .36 * math.cos(t), F2 + .62 + .36 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 13)], .05, -.5, 4)
    for k in range(n + 1):
        u = min(max(u0 + q * k, u0 + .1), u1 - .1); w.box('trim', u - .56, u + .56, F1, F1 + 1.15, -.56, .36)
        w.b.tube('trim', [w.p(u, z, -.12) for z in (F1 + 1.15, F1 + 1.35, F1 + 1.5)], [.54, .55, .46], 16); w.b.tube('granite', [w.p(u, z, -.12) for z in (F1 + 1.5, F1 + 4.5, CAP - .1)], [.44, .43, .37], 16)
        for s in (-1, 1): w.b.tube('trim', [w.p(u + s * .38, CAP + .05, -.55), w.p(u + s * .38, CAP + .05, .31)], .19, 8)
        w.box('trim', u - .5, u + .5, CAP + .16, CAP + .36, -.6, .36)


def quoins(w, u0, u1, z0, z1, d, mat='stucco'): w.box(mat, u0, u1, z0, z1, d - .5, d); rustic(w, u0, u1, z0, z1, d)


def brickwork(w, u0, u1, n, late, d=0.0, tall=True):
    """two floors of brick between stucco strips, a window to each on both floors."""
    q = (u1 - u0) / n; hs = [u0 + q * (k + .5) for k in range(n)]; r = min(.85, q * .30)
    for z0, z1, lo, hi in ((F1, F2, F1 + 1.1, F1 + 3.9), (F2, CAP + .4, F2 + .85, F2 + 3.5)): hole(w, 'brick', u0, u1, z0, z1, [(u - r, u + r, lo, hi) for u in hs], d - .5, d); [(pane(w, u, r, lo, hi, d - .3, late, 3, 2), w.box('trim', u - r - .22, u + r + .22, lo - .2, lo, d, d + .16), w.box('trim', u - r - .2, u + r + .2, hi, hi + .26, d, d + .10)) for u in hs]
    w.box('stucco', u0, u1, F2 - .2, F2 + .15, d, d + .08)


def cupola(b, x, y, z, big):
    """a small domed turret: eight columns on a square foot; the corner ones stand on arched stages."""
    c = lambda r, a, h: (CX + x + r * math.cos(a), FY + y + r * math.sin(a), h); at = lambda m, prof, n=16: b.tube(m, [(CX + x, FY + y, h) for _, h in prof], [r for r, _ in prof], n)
    if big:                                                  # the corner pavilions: a square stage with an arch on each face, buttressed, then a drum
        b.box('stucco', (CX + x - 2.5, FY + y - 2.5, z), (CX + x + 2.5, FY + y + 2.5, z + 1.0)); [b.box('trim', (CX + x + i * 2.5 - .45, FY + y + j * 2.5 - .45, z), (CX + x + i * 2.5 + .45, FY + y + j * 2.5 + .45, z + 1.5)) or b.ball('trim', (CX + x + i * 2.5, FY + y + j * 2.5, z + 1.85), .42, 10, 7) for i in (-1, 1) for j in (-1, 1)]
        for n in ((0, -1), (1, 0), (0, 1), (-1, 0)):
            w = Side(b, (CX + x + n[0] * 1.75, FY + y + n[1] * 1.75, 0), (-n[1], n[0], 0), (*n, 0)); G.arch(w, 'stucco', 0, 1.75 if n[1] else 1.29, .78, z + 1.0, z + 3.3, z + 4.9, -.45, 0, 10); [w.box('trim', s * 1.32 - .2, s * 1.32 + .2, z + 1.0, z + 4.1, 0, .42) for s in (-1, 1)]; w.b.tube('trim', [w.p(1.9 * math.cos(t), z + 4.25 + 1.1 * math.sin(t), .18) for t in np.linspace(0, math.pi, 9)], .24, 5); w.box('dark', -.75, .75, z + 1.0, z + 3.3, -1.2, -1.1)
        b.box('trim', (CX + x - 2.0, FY + y - 2.0, z + 4.9), (CX + x + 2.0, FY + y + 2.0, z + 5.3)); at('stucco', [(1.75, z + 5.3), (1.65, z + 6.9)], 12); at('trim', [(1.95, z + 6.9), (1.95, z + 7.15)], 16); h = z + 7.15; R = 1.5
    else:
        b.box('stucco', (CX + x - 1.9, FY + y - 1.9, z), (CX + x + 1.9, FY + y + 1.9, z + .9)); b.box('trim', (CX + x - 2.05, FY + y - 2.05, z + .9), (CX + x + 2.05, FY + y + 2.05, z + 1.1)); at('dark', [(.95, z + 1.1), (.95, z + 3.5)], 8)
        for k in range(8): a = math.pi / 4 * (k + .5); b.tube('trim', [c(1.42, a, t) for t in (z + 1.1, z + 1.3, z + 3.3, z + 3.5)], [.27, .22, .20, .27], 8); b.box('stucco', tuple(p - .16 for p in c(1.1, a, 0)[:2]) + (z + 1.1,), tuple(p + .16 for p in c(1.1, a, 0)[:2]) + (z + 3.5,))
        at('trim', [(1.85, z + 3.5), (1.85, z + 3.95)], 16); h = z + 3.95; R = 1.6
    at('stucco', [(R * math.cos(t), h + R * 1.02 * math.sin(t)) for t in np.linspace(0, math.pi / 2 * .96, 9)], 20); [b.tube('trim', [c(R * math.cos(t) + .02, math.pi / 4 * k, h + R * 1.02 * math.sin(t)) for t in np.linspace(0, 1.45, 7)], .05, 4) for k in range(8)]; b.ball('trim', (CX + x, FY + y, h + R + .15), .26, 8, 6); b.tube('steel', [(CX + x, FY + y, h + R), (CX + x, FY + y, h + R + (5.6 if big else 4.6))], [.07, .035], 6)


def gable(w, u, half, z, h, d, back, mat='stucco', badge=True):
    """a pediment: its triangle, raking cornices, a wreath."""
    w.plate(mat, [(u - half, z), (u + half, z), (u, z + h)], back, d); L = math.hypot(half, h)
    for s in (-1, 1): w.plate('trim', [(u + s * (half + .5), z - .05), (u + s * (half + .5), z + .38), (u, z + h + .55), (u, z + h + .08)], back, d + .45)
    w.box('trim', u - half - .4, u + half + .4, z - .3, z, back, d + .45)
    if badge: w.rod('trim', [(u + h * .30 * math.cos(t), z + h * .42 + h * .30 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 17)], .12, d + .06, 5); [w.rod('trim', [(u + s * h * (.5 + .5 * i / 5), z + h * (.25 - .1 * i / 5)) for i in range(6)], .11, d + .05, 4) for s in (-1, 1)]


def pavilion(b, x, y, n, half, late, corner=True):
    """a face of a pavilion: stucco all the way up, a broad window and over it a round-headed three-light one under a small gable."""
    w = Side(b, (CX + x, FY + y, 0), (-n[1], n[0], 0), (*n, 0)); ground(w, -half, half, 1 if half < 3.4 else 2, late, r=1.05 if corner else .7); hi = F2 + 2.6
    hole(w, 'stucco', -half, half, F1, F2, [(-half * .55, half * .55, F1 + 1.0, F1 + 4.0)], -.5, 0); pane(w, 0, half * .55, F1 + 1.0, F1 + 4.0, -.3, late, 2, 3, .5, 'trim'); w.box('trim', -half * .55 - .3, half * .55 + .3, F1 + .78, F1 + 1.0, 0, .2); w.box('trim', -half, half, F2 - .25, F2 + .05, 0, .16)
    G.arch(w, 'stucco', 0, half, half * .30, F2, hi, CAP + .4, -.5, 0, 10); r = half * .30; pts = [(-r, F2 + .8), (r, F2 + .8)] + [(r * math.cos(t), hi + r * math.sin(t)) for t in np.linspace(0, math.pi, 11)]; w.poly(lit(late), [(*q, -.3) for q in pts]); w.box('stucco', -r, r, F2, F2 + .8, -.45, -.02); w.box('wood', -.05, .05, F2 + .8, hi + r, -.3, -.24); w.box('wood', -r, r, hi - .05, hi + .05, -.3, -.24)
    for s in (-1, 1): w.box('trim', s * half * .62 - .22, s * half * .62 + .22, F2 + .8, hi, 0, .2); w.box(lit(late), s * half * .46 - .2, s * half * .46 + .2, F2 + .9, hi - .1, .0, .03)
    for s in (-1, 1): a, c = sorted((s * half, s * half * .58)); rustic(w, a, c, F1, F2 - .3, 0); rustic(w, *sorted((s * half, s * half * .75)), F2 + .1, CAP + .3, 0)
    w.box('stucco', -half, half, CAP + .35, ENT - .6, -.7, .1); w.box('trim', -half - .5, half + .5, ENT - .64, ENT - .23, -.72, .56); w.box('trim', -half - .7, half + .7, ENT - .23, ENT + .02, -.72, .81); gable(w, 0, half * .74, ENT - .1, 1.7, .5, -.6, badge=False); w.b.tube('trim', [w.p(half * .36 * math.cos(t), hi + .5 + half * .36 * math.sin(t), .1) for t in np.linspace(0, math.pi, 9)], .16, 5)
    w.box('stucco', -half, half, ENT, TOP, -.7, -.05); w.box('trim', -half - .1, half + .1, TOP, TOP + .22, -.8, .05); return w


def front(b, late):
    """the front, from the left corner to the right."""
    w = side(b, 0, 0, (1, 0, 0), (0, -1, 0))
    for s in (-1, 1):
        a, c = sorted((s * 36, s * 16.2)); loggia(w, a, c, 7, late, door=(3,)); parapet(w, a, c, 7); [w.box('stucco', min(u, u + s2 * .5), max(u, u + s2 * .5), F1, CAP + .4, -3, 0) for u, s2 in ((a, -1), (c, 1))]
        pavilion(b, s * 39.5, -1.0, (0, -1), 3.5, late); cupola(b, s * 39, 2.2, TOP, True)
    m = side(b, 0, -1.2, (1, 0, 0), (0, -1, 0))
    for s in (-1, 1):
        a, c = sorted((s * 16.2, s * 11.4)); ground(m, a, c, 1, late); quoins(m, a, a + .9, F1, CAP + .4, .1); quoins(m, c - .9, c, F1, CAP + .4, .1); u = (a + c) / 2
        for lo, hi in ((F1 + 1.1, F1 + 3.9), (F2 + .8, F2 + 3.5)): z0, z1 = (F1, F2) if lo < F2 else (F2, CAP + .4); hole(m, 'stucco', a + .9, c - .9, z0, z1, [(u - .8, u + .8, lo, hi)], -.5, 0); pane(m, u, .8, lo, hi, -.3, late); m.box('trim', u - 1.05, u + 1.05, lo - .2, lo, 0, .18); m.box('trim', u - 1.0, u + 1.0, hi, hi + .3, 0, .14)
        m.box('stucco', a, c, CAP + .35, ENT - .6, -.7, .1); m.box('trim', a - .3, c + .3, ENT - .62, ENT - .25, -.7, .55); m.box('trim', a - .45, c + .45, ENT - .25, ENT, -.7, .80); gable(m, u, 1.9, ENT - .1, 1.4, .5, -.6, badge=False); m.box('stucco', a, c, ENT, TOP, -4.2, -.05); cupola(b, s * 13.8, 1.1, TOP, False)
        a, c = sorted((s * 11.4, s * 6.2)); ground(m, a, c, 2, late); brickwork(m, a, c, 2, late); parapet(m, a, c, 2)
    # the middle: a gabled bay of stucco, its oriel, the porch with the terrace over it
    p = side(b, 0, -2.6, (1, 0, 0), (0, -1, 0)); hole(p, 'stucco', -6.2, 6.2, 0, F1, [], -.5, 0); w0 = 6.2
    for z0, z1, lo, hi in ((F1, F2, F1 + .3, F1 + 3.7), (F2, CAP + .4, F2 + .7, F2 + 2.7)):
        for s in (-1, 1): a, c = sorted((s * 6.2, s * 1.9)); u = s * 3.7; G.arch(p, 'stucco', u, 2.15, .78, z0, hi, z1, -.5, 0, 10); pts = [(u - .78, lo), (u + .78, lo)] + [(u + .78 * math.cos(t), hi + .78 * math.sin(t)) for t in np.linspace(0, math.pi, 11)]; p.poly(lit(late), [(*q, -.3) for q in pts]); p.box('stucco', u - .78, u + .78, z0, lo, -.45, -.02); p.box('wood', u - .05, u + .05, lo, hi + .78, -.3, -.24); p.box('wood', u - .78, u + .78, hi - .05, hi + .05, -.3, -.24)
        p.box('stucco', -1.56, 1.56, z0, z1, -.5, 0)
    for u in (-5.75, -2.0, 2.0, 5.75): p.box('stucco', u - .36, u + .36, F1, CAP + .3, 0, .28); p.box('trim', u - .46, u + .46, CAP - .1, CAP + .35, 0, .4); p.box('trim', u - .46, u + .46, F1, F1 + .7, 0, .38)
    p.box('wood', -.95, .95, F1 + .05, F1 + 3.3, 0, .06); pane(p, 0, .8, F1 + .2, F1 + 3.1, .08, late, 4, 2, 1); p.box('trim', -1.3, 1.3, F1 + 3.3, F1 + 3.6, 0, .4)
    for q in (.0,): p.plate('stucco', [(-1.35, F2 - .2), (1.35, F2 - .2), (1.35, F2 + 3.9), (-1.35, F2 + 3.9)], 0, .9); p.box('brick', -1.1, 1.1, F2 - .1, F2 + .9, .9, .95); pane(p, 0, 1.1, F2 + 1.1, F2 + 3.5, .92, late, 3, 3, 1, 'trim'); p.box('trim', -1.5, 1.5, F2 + 3.9, F2 + 4.1, 0, 1.05); p.plate('trim', [(-1.35, F2 - .2), (1.35, F2 - .2), (.5, F2 - .95), (-.5, F2 - .95)], 0, .8)
    p.box('stucco', -6.2, 6.2, CAP + .35, ENT - .6, -.7, .1); p.box('trim', -6.6, 6.6, ENT - .62, ENT - .25, -.7, .55); gable(p, 0, 6.3, ENT, 3.0, .3, -7.5); [b.tube('trim', [p.p(s * 6.6, ENT + .3, 0), p.p(s * 6.6, ENT + 1.0, 0), p.p(s * 6.6, ENT + 1.9, 0)], [.4, .5, .1], 8) for s in (-1, 1)]
    for s in (-1, 1): b.poly('roof', [p.p(s * 6.7, ENT + .3, .3), p.p(0, ENT + 3.45, .3), p.p(0, ENT + 3.45, -7.5), p.p(s * 6.7, ENT + .3, -7.5)][::s]); b.box('stucco', (CX + s * 6.2 - .3, FY - 2.6, 0), (CX + s * 6.2 + .3, FY + 1, ENT))
    o = side(b, 0, -9.6, (1, 0, 0), (0, -1, 0)); G.arch(o, 'stucco', 0, 2.5, 1.75, 0, 2.5, F1 - .2, -.9, 0, 14); [G.arch(o, 'stucco', s * 4.35, 1.85, 1.15, 0, 2.9, F1 - .2, -.9, 0, 12) for s in (-1, 1)]; [o.box('trim', u - .38, u + .38, 0, F1 - .4, 0, .34) for u in (-5.9, -2.4, 2.4, 5.9)]; [rustic(o, a, c, 0, F1 - .6, .005) for a, c in ((-6.2, -5.5), (5.5, 6.2), (-3.2, -1.75), (1.75, 3.2))]
    for s in (-1, 1): e = side(b, s * 6.21, -6.1, (0, s, 0), (s, 0, 0)); G.arch(e, 'stucco', 0, 3.49, 1.5, 0, 2.6, F1 - .2, -.9, 0, 12)
    b.box('stucco2', (CX - 5.9, FY - 9.3, F1 - .5), (CX + 5.9, FY - 2.6, F1 - .1)); b.box('terra', (CX - 5.7, FY - 9.1, F1 - .1), (CX + 5.7, FY - 2.6, F1)); b.box('trim', (CX - 6.5, FY - 9.95, F1 - .25), (CX + 6.5, FY - 2.6, F1 - .05)); gable(o, 0, 1.9, F1 - .2, 1.0, .35, -.3, badge=False)
    [rail(o, a, c, F1, F1 + 1.05, -.35) for a, c in ((-5.6, -2.2), (2.2, 5.6))]; [o.box('trim', u - .36, u + .36, F1, F1 + 1.2, -.7, 0) for u in (-5.85, -2.0, 2.0, 5.85)]
    for s in (-1, 1): e = side(b, s * 5.85, -6.1, (0, s, 0), (s, 0, 0)); rail(e, -3.0, 3.2, F1, F1 + 1.05, 0)
    for k in range(3): b.box('granite', (CX - 7 - .4 * (2 - k), FY - 10.6 - .4 * (2 - k), .14 * k), (CX + 7 + .4 * (2 - k), FY - 2.6, .14 * (k + 1)))


def flank(b, s, late):
    """a long side: pavilion, colonnade, a brick bay under a gable, colonnade, the taller rooms at the back."""
    w = side(b, s * HALF, 0, (0, s, 0), (s, 0, 0)); R = lambda a, c: (a, c) if s > 0 else (-c, -a)                    # (the left side is read from the back to the front)
    pavilion(b, s * (HALF + 1.0), 2.45, (s, 0), 2.94, late)
    for a, c, n in ((6, 25, 7), (36, 55, 7)): a, c = R(a, c); loggia(w, a, c, n, late, door=(3,)); parapet(w, a, c, n); [w.box('stucco', u - .25, u + .25, F1, CAP + .4, -3, 0) for u in (a, c)]
    a, c = R(25, 36); g = side(b, s * (HALF + .8), 0, (0, s, 0), (s, 0, 0)); ground(g, a, c, 3, late); brickwork(g, a + 1.1, c - 1.1, 3, late); quoins(g, a, a + 1.1, F1, CAP + .4, .06); quoins(g, c - 1.1, c, F1, CAP + .4, .06); g.box('stucco', a, c, CAP + .35, ENT - .6, -.7, .1); g.box('trim', a - .3, c + .3, ENT - .62, ENT - .25, -.7, .55); g.box('trim', a - .4, c + .4, ENT - .25, ENT, -.7, .8); gable(g, (a + c) / 2, 4.2, ENT + .02, 2.3, .3, -.85); g.box('stucco', a, c, ENT + .01, TOP, -.8, -.1)
    a, c = R(55, 78); ground(w, a, c, 7, late); brickwork(w, a, c, 7, late); parapet(w, a, c, 7)


def roofs(b, late, rnd):
    """the flat roofs in a ring, what stands on them, the hall between the courts."""
    Bx = lambda m, x0, y0, z0, x1, y1, z1: b.box(m, (CX + x0, FY + y0, z0), (CX + x1, FY + y1, z1))
    for x0, y0, x1, y1 in ((-41.3, .7, 41.3, 18), (-41.3, 18, -24, 77.3), (24, 18, 41.3, 77.3), (-24, 66, 24, 77.3)): Bx('roof', x0, y0, ENT - .6, x1, y1, ENT + .05)
    for k in range(1, 27): x = -41 + 82 * k / 27; Bx('seam', x - .04, 1, ENT, x + .04, 17.6, ENT + .07)
    for s in (-1, 1): [Bx('seam', min(s * 24.3, s * 41), 18 + 3.1 * k - .04, ENT, max(s * 24.3, s * 41), 18 + 3.1 * k + .04, ENT + .07) for k in range(1, 12)]
    Bx('inner', -41, 1, 0, -38.8, 77, ENT - .8); Bx('inner', 38.8, 1, 0, 41, 77, ENT - .8)                                # (behind the verandahs' walls nothing is seen)
    for s in (-1, 1): Bx('inner', *(sorted((s * 24.6, s * 38.4))[0], 4, 0, sorted((s * 24.6, s * 38.4))[1], 76, ENT - .8))
    Bx('inner', -38.4, 4, 0, 38.4, 17.4, ENT - .8); Bx('inner', -24, 66.6, 0, 24, 76.6, ENT - .8)
    # the walls to the courts: three floors of arches, a balustrade over them
    def court(x, y, right, out, L, n, floors=3):
        w = side(b, x, y, right, out); q = L / n; w.box('inner', 0, L, 0, ENT - .8, -2.2, -2.0)
        for k in range(n):
            for i, (z0, z1) in enumerate(((0, F1), (F1, F2), (F2, ENT - .6))[:floors]): u = q * (k + .5); G.arch(w, 'stucco', u, q / 2, min(1.15, q * .33), z0 + (.0 if i == 0 else .9), z1 - 2.1, z1, -.4, 0, 8); [w.box('stucco', u - q / 2, u + q / 2, z0, z0 + .9, -.3, -.02)] if i else None; w.box('wood', u - .8, u + .8, z0 + .1, z0 + 2.9, -2.0, -1.94); pane(w, u, .62, z0 + .2, z0 + 2.7, -1.9, late, 3, 2, .5)
        for z in (F1, F2): w.box('trim', 0, L, z - .15, z + .1, 0, .12)
        w.box('trim', 0, L, ENT - .6, ENT, -.6, .3); m = max(1, round(L / 5)); [rail(w, L * k / m + .25, L * (k + 1) / m - .25, ENT, ENT + 1.0, -.2) for k in range(m)]; [w.box('trim', min(max(L * k / m, .25), L - .25) - .25, min(max(L * k / m, .25), L - .25) + .25, ENT, ENT + 1.15, -.45, .05) for k in range(m + 1)]
    for s in (-1, 1):
        court(s * 24, 18 if s > 0 else 66, (0, s, 0), (-s, 0, 0), 48, 11) if False else court(s * 24, 66 if s > 0 else 18, (0, -s, 0), (-s, 0, 0), 48, 11)
        x0, x1 = sorted((s * 8.4, s * 24)); court(x1, 18, (-1, 0, 0), (0, 1, 0), 15.6, 4); court(x0, 66, (1, 0, 0), (0, -1, 0), 15.6, 4)
        Bx('terra', x0, 39.5, 0, x1, 43.5, F1); w = side(b, x0, 39.5, (1, 0, 0), (0, -1, 0)); G.balusters(w, 0, 15.6, F1, F1 + 1, -.2, 'trim', .42); G.balusters(side(b, x1, 43.5, (-1, 0, 0), (0, 1, 0)), 0, 15.6, F1, F1 + 1, -.2, 'trim', .42)           # the link between the two courts of a side
        for y0, y1 in ((18.4, 39.3), (43.7, 65.6)):
            Bx('terra', x0 + .2, y0, 0, x1 - .2, y1, .1); C.bed(b, CX + x0 + 4.0, FY + y0 + 4.2, CX + x1 - 3.0, FY + y1 - 4.2, .1, rnd); [parks.palm(b, CX + x, FY + y, .8, rnd, rnd.uniform(9, 12)) for x, y in ((x0 + 5.5, y0 + 6), (x1 - 4.6, y1 - 6.5), (x0 + 6.4, y1 - 7.5))]; C.broadleaf(b, CX + x1 - 5.4, FY + y0 + 8, .8, 7.6, rnd)
    # the hall: brick sides with tall round-headed windows, a pale metal roof
    Bx('inner', -7.6, 18, 0, 7.6, 66, 13); zr = 13.4
    for s in (-1, 1):
        w = side(b, s * 8.2, 42, (0, s, 0), (s, 0, 0)); n = 9; q = 47.0 / n
        for k in range(n):
            u = -23.5 + q * (k + .5); G.arch(w, 'brick', u, q / 2, 1.2, F1 + 1.2, 10.2, zr - .4, -.6, 0, 10); w.box('stucco', u - q / 2, u + q / 2, 0, F1 + 1.2, -.6, .02); pts = [(u - 1.2, F1 + 1.2), (u + 1.2, F1 + 1.2)] + [(u + 1.2 * math.cos(t), 10.2 + 1.2 * math.sin(t)) for t in np.linspace(0, math.pi, 11)]; w.poly('glass_warm' if late.random() < .8 else 'glass', [(*p, -.35) for p in pts]); w.box('wood', u - .05, u + .05, F1 + 1.2, 11.4, -.35, -.28); [w.box('wood', u - 1.2, u + 1.2, z - .04, z + .04, -.35, -.28) for z in (8, 10.2)]; w.box('stucco', u + q / 2 - .32, u + q / 2 + .32, 0, zr - .4, 0, .3)
        w.box('trim', -23.6, 23.6, zr - .4, zr, -.6, .5); E = 8.9; b.poly('metal', [(CX + s * E, FY + 18, zr), (CX + s * E, FY + 66, zr), (CX, FY + 66, 19.2), (CX, FY + 18, 19.2)][::s]); [b.tube('rib', [(CX + s * E, FY + 18 + 48 * k / 60, zr + .04), (CX, FY + 18 + 48 * k / 60, 19.24)], .045, 4) for k in range(61)]
    for y, n in ((17.9, -1), (66.1, 1)): w = side(b, 0, y, (-n, 0, 0), (0, n, 0)); w.plate('stucco', [(-8.9, zr - 1), (8.9, zr - 1), (8.9, zr), (0, 19.2), (-8.9, zr)], -.5, 0); [w.plate('trim', [(s * 9.3, zr - .1), (s * 9.3, zr + .35), (0, 19.75), (0, 19.25)], -.6, .2) for s in (-1, 1)]
    b.tube('trim', [(CX, FY + 18, 19.25), (CX, FY + 66, 19.25)], .16, 6)
    # the rooms added over the back corners, under low hipped roofs
    for s in (-1, 1):
        x0, x1 = sorted((s * 25, s * 40.6)); z = ENT + 3.3; Bx('stucco', x0, 55, ENT, x1, 76.5, z); E = .9; c = ((x0 + x1) / 2, 65.75); q = [(x0 - E, 55 - E), (x1 + E, 55 - E), (x1 + E, 76.5 + E), (x0 - E, 76.5 + E)]; r0, r1 = (c[0], 62.5, z + 2.0), (c[0], 69, z + 2.0); P = [(CX + x, FY + y, z + .15) for x, y in q]; r0, r1 = ((CX + r0[0], FY + r0[1], r0[2]), (CX + r1[0], FY + r1[1], r1[2])); [b.poly('roof', f) for f in ((P[0], P[1], r0), (P[1], P[2], r1, r0), (P[2], P[3], r1), (P[3], P[0], r0, r1))]; Bx('trim', x0 - E, 55 - E, z - .05, x1 + E, 76.5 + E, z + .15); [b.tube('seam', [p, r], .08, 4) for p, r in zip(P, (r0, r0, r1, r1))]; b.tube('seam', [r0, r1], .1, 4)
        for f, L in (Q.sides((CX + x0, FY + 55, CX + x1, FY + 76.5)).values()): w = Side(b, f.o, f.r, f.n); [pane(w, L * (k + .5) / round(L / 3.2), .75, ENT + .9, ENT + 2.6, .03, late) for k in range(round(L / 3.2))]
        for y in (21, 24.5, 28, 31.5): C.chiller(b, CX + s * 39, FY + y, ENT, 1.6, 2.4, 1.5)
        [C.chiller(b, CX + s * (19 + 2.4 * k), FY + 3.0, ENT, 1.9, 1.2, 1.3) for k in range(7)]; [Bx('stucco', s * x - .5, y - .5, ENT, s * x + .5, y + .5, ENT + 1.9) or Bx('trim', s * x - .62, y - .62, ENT + 1.9, s * x + .62, y + .62, ENT + 2.1) for x, y in ((9, 8), (22, 12), (34, 40), (34, 50), (30, 14))]
    Bx('stucco', -24, 67, ENT, 24, 76, ENT + 3.0); Bx('roof', -24.6, 66.4, ENT + 3.0, 24.6, 76.6, ENT + 3.3); w = side(b, -24, 67, (1, 0, 0), (0, -1, 0)); [pane(w, 48 * (k + .5) / 15, .75, ENT + .9, ENT + 2.5, .03, late) for k in range(15)]; C.roof(b, CX - 24, FY + 67, CX + 24, FY + 76, ENT + 3.3, 5, share=.45)
    w = side(b, HALF - .6, DEEP, (-1, 0, 0), (0, 1, 0)); ground(w, 0, 82.8, 22, late); brickwork(w, 0, 82.8, 22, late); parapet(w, 0, 82.8, 16)


def tower(b, late):
    """the clock tower over the middle: brick with stucco corners, a dial under a gable on each face, the open belfry, the lantern and its dome."""
    X, Yc = 0.0, 12.0; at = lambda m, prof, n=16: b.tube(m, [(CX + X, FY + Yc, h) for _, h in prof], [r for r, _ in prof], n); bx = lambda m, r, z0, z1: b.box(m, (CX - r, FY + Yc - r, z0), (CX + r, FY + Yc + r, z1)); H = 3.3
    b.box('stucco', (CX - 6.4, FY + 7.2, ENT), (CX + 6.4, FY + 17.6, 19.6)); b.box('roof', (CX - 6.6, FY + 7.0, 19.6), (CX + 6.6, FY + 17.8, 19.9)); w = side(b, 0, 7.2, (1, 0, 0), (0, -1, 0)); w.box('wood', -.7, .7, ENT, ENT + 2.5, 0, .05); [pane(w, u, .8, ENT + .9, ENT + 2.7, .03, late) for u in (-4.4, 4.4)]
    bx('brick', H, 16, 26.0); bx('stucco', H + .12, 16, 20.6); bx('trim', H + .3, 20.6, 20.9)
    for n in ((0, -1), (1, 0), (0, 1), (-1, 0)):
        w = Side(b, (CX + n[0] * H, FY + Yc + n[1] * H, 0), (-n[1], n[0], 0), (*n, 0)); [quoins(w, a, a + .85, 20.9, 25.6, .12) for a in (-H - .1, H - .75)]
        w.box('stucco', -H - .1, H + .1, 25.6, 30.0, -.4, .12); rustic(w, -H - .1, H + .1, 25.8, 30.0, .12); w.b.tube('trim', [w.p(0, 27.9, .1), w.p(0, 27.9, .32)], 1.72, 32); w.b.tube('face', [w.p(0, 27.9, .3), w.p(0, 27.9, .36)], 1.45, 32)
        for k in range(12): a = math.pi * 2 * k / 12; w.b.tube('gilt', [w.p(1.12 * math.sin(a), 27.9 + 1.12 * math.cos(a), .38), w.p(1.34 * math.sin(a), 27.9 + 1.34 * math.cos(a), .38)], .055, 4)
        for a, L, r in ((math.radians(305), .8, .07), (math.radians(60), 1.15, .05)): w.b.tube('gilt', [w.p(0, 27.9, .4), w.p(L * math.sin(a), 27.9 + L * math.cos(a), .4)], r, 4)
        gable(w, 0, H - .1, 30.0, 1.7, .25, -1.2, badge=False); q = H + (.5 if n[1] else -.52); w.box('trim', -q, q, 29.7, 30.05, -.5, .5)
        # the belfry's open arch between its columns
        e = Side(b, (CX + n[0] * 2.25, FY + Yc + n[1] * 2.25, 0), (-n[1], n[0], 0), (*n, 0)); G.arch(e, 'stucco', 0, 2.25 if n[1] else 1.74, .85, 31.2, 34.2, 36.2, -.5, 0, 10); [e.b.tube('trim', [e.p(s * 1.4, z, .34) for z in (31.3, 31.6, 34.3, 34.6)], [.3, .24, .21, .3], 10) for s in (-1, 1)]; e.b.tube('trim', [e.p(1.95 * math.cos(t), 34.9 + 1.2 * math.sin(t), .3) for t in np.linspace(0, math.pi, 9)], .26, 5)
    [b.box('trim', (CX + i * 2.95 - .45, FY + Yc + j * 2.95 - .45, 30), (CX + i * 2.95 + .45, FY + Yc + j * 2.95 + .45, 31.9)) or b.tube('trim', [(CX + i * 2.95, FY + Yc + j * 2.95, z) for z in (31.9, 32.3, 33.0)], [.42, .5, .05], 8) for i in (-1, 1) for j in (-1, 1)]
    bx('stucco', 2.6, 30.0, 31.2); bx('dark', .5, 31.2, 35.6); bx('trim', 2.6, 36.2, 36.6); at('stucco', [(2.0, 36.6), (1.95, 37.3)], 8); at('trim', [(2.1, 37.3), (2.1, 37.5)], 8); at('dark', [(.8, 37.5), (.8, 39.6)], 8)
    for k in range(8): a = math.pi / 4 * (k + .5); b.tube('trim', [(CX + 1.55 * math.cos(a), FY + Yc + 1.55 * math.sin(a), z) for z in (37.5, 37.7, 39.4, 39.6)], [.28, .23, .21, .28], 8)
    at('trim', [(1.95, 39.6), (1.95, 40.0)], 16); at('stucco', [(1.7 * math.cos(t), 40.0 + 1.8 * math.sin(t)) for t in np.linspace(0, 1.5, 9)], 20); b.ball('trim', (CX, FY + Yc, 42.0), .3, 8, 6); b.tube('steel', [(CX, FY + Yc, 41.8), (CX, FY + Yc, 48.5)], [.09, .04], 6)


def square(b, rnd):
    """the forecourt: brick paving in bands, palms before the colonnades, two spreading trees, a low wall with flower pots; a drive down either side."""
    b.box('curb', (0, 0, -.8), (LX, LY, -.06)); b.box('pave', (.8, .8, -.8), (LX - .8, LY - .8, 0))
    for k in range(1, 40): u = 3.0 * k; b.box('pave2', (u - .22, 5.0, -.05), (u + .22, FY - .2, .006)) if 15 < u < 105 else None
    for v in (8, 11, 14, 17, 20, 23): b.box('pave2', (15, v - .22, -.05), (105, v + .22, .007))
    for s in (-1, 1): x0, x1 = sorted((CX + s * 47.2, CX + s * 53.6)); b.box('asphalt', (x0, .8, -.05), (x1, LY - .8, .02)); [b.box('curb', (x - .14, .8, 0), (x + .14, LY - .8, .16)) for x in (x0, x1)]; [b.box('line', ((x0 + x1) / 2 - .08, 4 + 7 * k, .02), ((x0 + x1) / 2 + .08, 7.4 + 7 * k, .03)) for k in range(16)]
    b.box('asphalt', (13, 110.2, -.05), (107, 116.2, .018))
    for s in (-1, 1):
        x0, x1 = sorted((CX + s * 17.2, CX + s * 35.6)); Q.box_bed(b, x0, FY - 3.2, x1, FY - 1.0, rnd); [parks.palm(b, x0 + (x1 - x0) * (k + .5) / 6, FY - 2.1, .5, rnd, rnd.uniform(8.0, 9.6)) for k in range(6)]; [Q.bench(b, x0 + 2.4 + 4.5 * k, FY - 4.6) for k in range(4)]
        x = CX + s * 21; b.tube('tile2', [(x, 15, 0), (x, 15, .6)], 4.2, 24); b.tube('soil', [(x, 15, .6), (x, 15, .66)], 3.8, 24); [b.ball(rnd.choice(('leaf', 'leaf2', 'leaf3')), (x + 3.3 * math.cos(a), 15 + 3.3 * math.sin(a), .9), .5, 6, 4, .8) for a in np.linspace(0, 6.1, 20)]; C.broadleaf(b, x, 15, .5, 12.5, rnd)
        x0, x1 = sorted((CX + s * 44.2, CX + s * 46.4)); [(Q.box_bed(b, x0, y, x1, y + 15, rnd), [C.broadleaf(b, (x0 + x1) / 2, y + 3.5 + 8 * k, .5, rnd.uniform(6, 7.4), rnd) for k in range(2)]) for y in (40, 62, 84)]
        x0, x1 = sorted((CX + s * 54.6, CX + s * 58.6)); Q.box_bed(b, x0, 4, x1, 108, rnd); [C.broadleaf(b, (x0 + x1) / 2, 9 + 10.4 * k, .5, rnd.uniform(6.5, 9), rnd) for k in range(10)]
        # the wall along the street, pots on it
        x0, x1 = sorted((CX + s * 8.5, CX + s * 45.6)); b.box('stucco', (x0, 3.4, 0), (x1, 4.2, 1.2)); b.box('trim', (x0 - .05, 3.3, 1.2), (x1 + .05, 4.3, 1.38)); [(b.tube('terra', [(x0 + 1.5 + 3.4 * k, 3.8, 1.38), (x0 + 1.5 + 3.4 * k, 3.8, 1.85)], [.24, .34], 8), b.ball(('flower', 'flower2', 'leaf2')[k % 3], (x0 + 1.5 + 3.4 * k, 3.8, 2.1), .42, 7, 5)) for k in range(11)]
        x = CX + s * 7.4; b.box('stucco', (x - .9, 2.9, 0), (x + .9, 4.7, 3.4)); b.box('trim', (x - 1.1, 2.7, 3.4), (x + 1.1, 4.9, 3.7)); b.ball('trim', (x, 3.8, 4.3), .62, 12, 8)
        for y in (9.5, 21.5): [Q.lantern(b, CX + s * u, y, 4.6) for u in (11, 31, 43)]
    b.box('granite', (CX - 6.4, 1.0, 0), (CX + 6.4, 4.6, .05))
    b.box('granite', (CX + 10.5, 2.9, 0), (CX + 27.5, 4.5, 4.3)); b.box('trim', (CX + 10.2, 2.7, 4.3), (CX + 27.8, 4.7, 4.6)); Q.blossom(Face(b, (CX + 10.5, 2.9, 0), (1, 0, 0), (0, -1, 0)), b, 4.3, 3.0, .95, 'crest')
    Q.box_bed(b, 20, 112.6 + 4.2, 100, 119, rnd); [C.broadleaf(b, 24 + 8 * k, 118, .5, rnd.uniform(6, 8), rnd) for k in range(10)]


def signs(b, coll, mats):
    """the name on a stone panel by the gate."""
    f = Face(b, (CX + 19, 2.9, 0), (1, 0, 0), (0, -1, 0))
    for k, (v, text, font, h) in enumerate(((3.05, NAME, Y.ZH, 1.35), (1.45, LATIN, looks.SANS, .62))): K.letters(text, font, h, lambda a, c: f.p(a + (1.6 if k == 0 else 0), v + c, .03), mats['black'], coll, f'Sign {k}', weight=0)


def build(look='grey', pose='port'):
    import bpy
    K.reset_scene(40); coll = bpy.data.collections.new('University'); bpy.context.scene.collection.children.link(coll); b = Batch(); rnd, late = random.Random(1912), random.Random(8); C.LAMPS.clear(); Q.LAMPS.clear()
    square(b, rnd); front(b, late); [flank(b, s, late) for s in (1, -1)]; roofs(b, late, rnd); tower(b, late)
    B.GREY = {'stucco': .66, 'stucco2': .58, 'trim': .76, 'joint': .46, 'brick': .40, 'brick2': .36, 'granite': .60, 'inner': .2, 'wood': .22, 'roof': .30, 'seam': .38, 'metal': .62, 'rib': .5, 'terra': .42, 'pave': .48, 'pave2': .56, 'face': .1, 'gilt': .7, 'iron': .14, 'steel': .5, 'deck': .36, 'bench': .3, 'black': .1, 'crest': .3, 'dark': .1, 'tile': .66, 'tile2': .56, 'sill': .7, 'asphalt': .34, 'line': .6, **{n: .13 for n in DAY if n.startswith('glass')}}
    M = B.materials({**parks.DAY, **DAY, **{k: v for k, v in C.MATS.items() if k not in DAY}}, look); signs(b, coll, M); obs = b.write(M, coll)
    if look != 'grey':
        import campus_paint; campus_paint.dress(M, obs, coll, look, sys.modules[__name__])
    return coll


ACROSS, WIDE, HIGH = 1024 * 4 / 6, 1024, 1024                       # the game's picture
LOT, BASE, TALL, PIECES = (0.0, 0.0, LX, LY), 0.0, 50, ((0, 0, 6, 6),)
PAGE = dict(title='香城大學（本部大樓）　線稿', note='一格地 20 米，成幅地 6 × 6 格；左右對稱', box=(-4, 124, -4, 124, -2, 50), scale=9, names={'north': '正面', 'west': '右面', 'south': '背面（估計）', 'east': '左面', 'top': '俯視（下邊係正面）'}, dims=[
    ('north', (-2, 0, 0), (-2, 0, 41.8), '鐘樓頂 42 米', 90, 0), ('north', (18, 0, -1), (102, 0, -1), '正面闊 84 米', 0, 26), ('west', (0, 30, 1), (0, 108, 1), '深 78 米', 0, 34), ('top', (0, -2, 0), (120, -2, 0), '地 120 米', 0, 18)])
VIEWS = {**{f'g_{n}': ((x * .612, y * .612, .5), 152, (60, 60, 12), (1900, 1500)) for n, x, y in (('a', 1, -1), ('b', -1, -1))},
         'air': ((.10, -.86, .50), 118, (60, 62, 14), (1900, 1200)), 'middle': ((.36, -.90, .26), 52, (62, 28, 17), (1700, 1250)), 'corner': ((.66, -.70, .28), 48, (96, 34, 12), (1700, 1250)), 'courts': ((.45, -.40, .80), 86, (62, 72, 12), (1700, 1250)), 'back': ((.55, .72, .5), 150, (60, 62, 10), (1900, 1400))}

if __name__ == '__main__':
    B.views = lambda *a: {}; stage = K.stage
    def lowered(*a): st = stage(*a); st.objects['Floor'].location.z = -.85; return st
    K.stage = lowered
    B.REACH = 420; B.run(build, 'university', 120, 120, 50, VIEWS, HERE)
