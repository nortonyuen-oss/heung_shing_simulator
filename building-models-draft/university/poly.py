"""香城理工大學: red brick ranges with long strips of window meeting at a great round brick tower, a court on a podium behind, and a tall block with a drum of glass on its head.

python poly.py [--look grey|day|night] [--out DIR] [--only view,view] [--samples 40] [--scale 1] [--save]

True to scale, in metres, on a lot of 120 x 120 (six tiles by six). Z up from the pavement; the round tower stands at the corner nearest the viewer (+X, -Y). What was measured: README.md."""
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

LX = LY = 120.0
H, POD = 4.2, 5.0                                            # a floor; the podium the campus stands on
NAME, LATIN = '香城理工大學', ('THE', 'HEUNG SHING', 'POLYTECHNIC', 'UNIVERSITY')
TALL_BLOCK = (34.0, 78.0, 66.0, 104.0, 13)                   # 李超人樓, after the campaign's tycoon
RND = (100.0, 20.0, 6.0, 35.0)                               # the round tower: x, y, radius, top

DAY = {'sign': ((.80, .79, .75), .5), 'brick': ((.36, .125, .065), .85), 'brick2': ((.31, .10, .055), .85), 'plum': ((.19, .048, .038), .75), 'seam': ((.23, .075, .045), .9), 'seam2': ((.12, .035, .03), .9), 'glass': ((.03, .05, .06), .12), 'sky': ((.03, .17, .22), .10), 'sky2': ((.05, .23, .28), .12), 'mull': ((.07, .06, .055), .5), 'louvre': ((.085, .06, .045), .6), 'coping': ((.44, .36, .29), .8), 'concrete': ((.44, .42, .38), .85),
       'pave': ((.40, .21, .14), .9), 'pave2': ((.50, .35, .24), .9), 'joint': ((.23, .12, .08), .9), 'inner': ((.05, .05, .05), .8), 'deck': ((.27, .25, .22), .95), 'turf': ((.10, .20, .045), .95), 'canopy': ((.10, .27, .28), .15), 'white': ((.80, .79, .75), .5), 'steel': ((.44, .46, .47), .4), 'dark': ((.03, .032, .035), .7), 'black': ((.035, .037, .04), .5), 'red': ((.55, .03, .03), .5), 'road': ((.17, .17, .165), .9), 'line': ((.72, .70, .62), .8),
       'bench': ((.32, .17, .07), .6), 'iron': ((.03, .035, .035), .5), 'tile': ((.66, .65, .61), .55), 'tile2': ((.35, .15, .09), .85), 'sill': ((.72, .71, .675), .6)}
DAY.update({f'{n}_{k}': DAY[n] for n in ('glass', 'sky', 'sky2') for k in looks.LIT})


def courses(f, u0, u1, z0, z1, d=0.0, step=.7, mat='seam'):
    for k in range(1, int((z1 - z0) / step) + 1): f.box(mat, u0, u1, z0 + step * k - .022, z0 + step * k + .022, d - .02, d + .010)


def strips(b, f, L, z0, n, late, ends=(1.2, 1.2), mat='brick', h=H, lo=1.35, hi=2.95, glass=('glass',), pane=1.25, U=0.0):
    """a brick wall with a ribbon of dark windows on every floor."""
    f.b = b; t = .45; a, c = ends
    for k in range(n + 1):
        v0 = z0 if k == 0 else z0 + (k - 1) * h + hi; v1 = z0 + k * h + lo if k < n else z0 + n * h; f.box(mat, U, L - U, v0, v1, -t, 0); courses(f, 0, L, v0, v1)
        if k == n: break
        z = z0 + k * h; [f.box(mat, p, q, z + lo, z + hi, -t, 0) for p, q in ((U, a), (L - c, L - U)) if q > p]; m = max(1, round((L - a - c) / pane)); on = looks.floor(late, m + 6); g = glass[late.randrange(len(glass))]
        for i in range(m): p, q = a + (L - a - c) * i / m, a + (L - a - c) * (i + 1) / m; f.box(g + (f'_{on[i]}' if on[i] else ''), p, q, z + lo, z + hi, -t - .05, -t + .05); f.box('mull', p - .05, p + .05, z + lo, z + hi, -t, -t + .16)
        f.box('coping', a - .05, L - c + .05, z + lo - .12, z + lo, -.2, .10)


def rim(b, x0, y0, x1, y1, z, h=1.1, mat='brick', top='deck', bare=''):
    b.box(top, (x0 + .2, y0 + .2, z - .5), (x1 - .2, y1 - .2, z + .05))
    for s, (f, L) in Q.sides((x0, y0, x1, y1)).items():
        if s in bare: continue
        f.b = b; e = .4 if s in 'lr' else 0; f.box(mat, e, L - e, z, z + h, -.4, 0); f.box('coping', e, L - e, z + h, z + h + .14, -.5, .08)


def screen(b, x0, y0, x1, y1, z, h=2.9):
    """the slatted screen round the plant on a roof."""
    for s, (f, L) in Q.sides((x0, y0, x1, y1)).items():
        f.b = b; [f.box('louvre', 0, L, z + .25 + .34 * k, z + .36 + .34 * k, -.12, .0) for k in range(int(h / .34))]; n = max(1, round(L / 2.6)); [f.box('louvre', L * k / n - .1, L * k / n + .1, z, z + h, -.2, .03) for k in range(n + 1)]; f.box('louvre', 0, L, z + h - .12, z + h + .05, -.25, .06); f.box('dark', .3, L - .3, z + .2, z + h - .2, -.5, -.45)


def block(b, x0, y0, x1, y1, n, late, z0=POD, skip='', plant=True, ends=(1.2, 1.2), rnd=None):
    """a range: brick, ribbons, the screen on top."""
    top = z0 + n * H; b.box('inner', (x0 + .6, y0 + .6, z0), (x1 - .6, y1 - .6, top - .2))
    for s, (f, L) in Q.sides((x0, y0, x1, y1)).items():
        if s not in skip: strips(b, f, L, z0, n, late, ends, U=.45 if s in 'lr' else 0)
    rim(b, x0, y0, x1, y1, top)
    if plant: screen(b, x0 + .5, y0 + .5, x1 - .5, y1 - .5, top + .6); C.roof(b, x0 + 1.5, y0 + 1.5, x1 - 1.5, y1 - 1.5, top, round(x0 * 7 + y0), share=1.0)
    return top


def drum(b, x, y, r, z0, z1, mat='plum', rail=True):
    """a round stair tower of dark brick, a rail round its top."""
    at = lambda q, a, z: (x + q * math.cos(a), y + q * math.sin(a), z); N = 56; b.tube(mat, [(x, y, z0), (x, y, z1)], r, N); [b.tube('seam2', [(x, y, z), (x, y, z + .05)], r + .012, N, caps=False) for z in np.arange(z0 + .9, z1, .9)]; b.tube('coping', [(x, y, z1), (x, y, z1 + .2)], r + .1, N); b.tube('deck', [(x, y, z1 + .2), (x, y, z1 + .24)], r - .5, N)
    if rail: [b.tube('steel', [at(r - .2, math.pi * 2 * k / N, z1 + h) for k in range(N + 1)], .05, 4) for h in (.75, 1.25)]; [b.tube('steel', [at(r - .2, math.pi * 2 * k / 24, z1 + .2), at(r - .2, math.pi * 2 * k / 24, z1 + 1.25)], .05, 4) for k in range(24)]


def corner(b, late, rnd):
    """the two ranges that meet at the round tower, as seen from the road."""
    x, y, r, top = RND
    block(b, 32, 14, 93, 31, 5, late, ends=(1.2, 1.2)); block(b, 89, 27, 106, 92, 5, late, ends=(1.2, 1.2)); z = POD + 5 * H
    b.box('brick2', (90, 19, 0), (101, 30, z + .9)); drum(b, x, y, r, 0, top); b.box('deck', (90.4, 19.4, z + .9), (100.6, 29.6, z + .95))
    for x0, y0, x1, y1 in ((32, 14, 93, 31), (89, 27, 106, 92)): podium(b, x0, y0, x1, y1, late)
    drum(b, 33.5, 31.5, 4.3, 0, 31); drum(b, 88.0, 92.5, 4.6, 0, 31.5)


def podium(b, x0, y0, x1, y1, late):
    """under a range: brick piers, dark shopfronts and car park louvres set back between them."""
    b.box('inner', (x0 + 2, y0 + 2, 0), (x1 - 2, y1 - 2, POD - .4)); b.box('concrete', (x0 - .25, y0 - .25, POD - .7), (x1 + .25, y1 + .25, POD))
    for s, (f, L) in Q.sides((x0, y0, x1, y1)).items():
        f.b = b; n = max(2, round(L / 6.2)); q = L / n
        for k in range(n + 1): u = min(max(q * k, .6), L - .6); (s in 'lr' and k in (0, n)) or f.box('brick2', u - .6, u + .6, 0, POD - .7, -1.2, 0); courses(f, u - .6, u + .6, 0, POD - .7)
        for k in range(n): f.box('glass' + ('_warm' if late.random() < .55 else ''), q * k + .6, q * (k + 1) - .6, .9, POD - .7, -1.6, -1.5); f.box('brick2', q * k + .6, q * (k + 1) - .6, 0, .9, -1.6, -1.2); [f.box('mull', q * k + .6 + (q - 1.2) * i / 3 - .05, q * k + .6 + (q - 1.2) * i / 3 + .05, .9, POD - .7, -1.5, -1.38) for i in (1, 2)]


def tall(b, late, rnd):
    """the tall block at the back: brick and blue glass in bands, a green terrace, a drum of glass over it on columns."""
    x0, y0, x1, y1, n = TALL_BLOCK; z0 = POD + 4.6; h = 3.9; top = z0 + n * h
    for x in (x0 + 2, (x0 + x1) / 2, x1 - 2): [b.tube('concrete', [(x, y, 0), (x, y, z0)], 1.1, 14) for y in (y0 + 2, y1 - 2)]
    b.box('inner', (x0 + 6, y0 + 5, 0), (x1 - 6, y1 - 5, z0)); b.box('concrete', (x0, y0, z0 - .6), (x1, y1, z0)); b.box('inner', (x0 + .7, y0 + .7, z0), (x1 - .7, y1 - .7, top - .2))
    for s, (f, L) in Q.sides((x0, y0, x1, y1)).items():
        f.b = b; cut = L * .36 if s in 'fr' else 0
        strips(b, f, L, z0, n, late, (0.45 if s in 'lr' else 0, 0.45 if s in 'lr' else 0), 'brick', h, 1.55, 3.45, ('sky', 'sky2', 'sky'), 1.7, .45 if s in 'lr' else 0); [f.box('white', -.3, L + .3, z0 + h * k + 1.42, z0 + h * k + 1.56, 0, .55) for k in range(n)]
        if cut: a, c = (L * .30, L * .44) if s == 'f' else (L * .56, L * .70); f.box('inner', a, c, z0, top, 0, .03); [f.box('sky' + (f'_{late.choice(looks.LIT)}' if late.random() < .4 else ''), a + .1, c - .1, z0 + h * k + .35, z0 + h * (k + 1) - .1, .03, .10) for k in range(n)]; [f.box('plum', a, c, z0 + h * k - .1, z0 + h * k + .35, .03, .3) for k in range(n + 1)]
    rim(b, x0, y0, x1, y1, top, 1.2, top='turf')
    for s in 'fr': f, L = Q.sides((x0, y0, x1, y1))[s]; f.b = b; f.box('plum', -.02, L + .02, top - .45, top + 3.3, -.5, .22); f.box('coping', -.1, L + .1, top + 3.3, top + 3.5, -.6, .32)          # the band that carries the name
    [C.bed(b, a, c, d, e, top, rnd) for a, c, d, e in ((36, 80, 43, 83), (57, 80, 64, 82.5), (36, 98, 40, 102))]
    cx, cy, r = 52, 90, 12.6; zc = top + 5.0; zt = zc + 15.5; N = 44; ring = lambda m, q, a, c: b.tube(m, [(cx, cy, a), (cx, cy, c)], q, N); at = lambda q, a, z: (cx + q * math.cos(a), cy + q * math.sin(a), z)
    ring('glass', 9.0, top, zc); [b.tube('concrete', [at(r - 1.6, math.pi * 2 * k / 10, top), at(r - 1.6, math.pi * 2 * k / 10, zc)], .55, 10) for k in range(10)]; ring('concrete', r - .1, zc - .4, zc); ring('inner', r - .6, zc, zt)
    for z, e, m in ((0, 1.5, 'plum'), (5.0, 6.4, 'plum'), (9.9, 11.2, 'plum'), (12.3, 13.0, 'louvre'), (15.0, 16.2, 'plum')): ring(m, r, zc + z, zc + e); ring('coping', r + .08, zc + e, zc + e + .14)
    for lo, hi, rows in ((1.64, 5.0, 2), (6.54, 9.9, 2), (11.34, 12.3, 1), (13.1, 15.0, 1)):
        on = looks.floor(late, N + 8)
        for k in range(N):
            a0, a1 = math.pi * 2 * k / N, math.pi * 2 * (k + 1) / N
            for i in range(rows): v0, v1 = zc + lo + (hi - lo) * i / rows, zc + lo + (hi - lo) * (i + 1) / rows; m = ('sky', 'sky2')[late.random() < .4]; b.poly(m + (f'_{on[k]}' if on[k] else ''), [at(r - .15, a0, v0), at(r - .15, a1, v0), at(r - .15, a1, v1), at(r - .15, a0, v1)])
            b.tube('mull', [at(r - .1, a0, zc + lo), at(r - .1, a0, zc + hi)], .06, 4)
        if rows == 2: ring('mull', r - .08, zc + (lo + hi) / 2 - .05, zc + (lo + hi) / 2 + .05)
    ring('deck', r - .5, zc + 16.2, zc + 16.26); C.chiller(b, cx - 4, cy - 3, zc + 16.2, 4.6, 2.6, 2); C.chiller(b, cx + 3, cy + 4, zc + 16.2, 4.6, 2.6, 2); C.hut(b, cx + 2, cy - 4, zc + 16.2, 5, 4, 2.6); C.aerial(b, cx - 5, cy + 4, zc + 16.2, 6); [b.tube('steel', [at(r - .4, math.pi * 2 * k / 44, zc + 17.3) for k in range(45)], .06, 4)]
    return top


def others(b, late, rnd):
    """the lower blocks about the court: the library with its garden roof, two stepped ranges at the back with their own round towers."""
    z = block(b, 6, 40, 30, 66, 3, late, plant=False); podium(b, 6, 40, 30, 66, late)
    b.box('turf', (7, 41, z), (29, 65, z + .25)); b.box('deck', (13, 46, z + .25), (23, 56, z + .4)); [b.box('canopy', (13.3 + 3.25 * i, 46.3 + 3.25 * j, z + .4), (16.2 + 3.25 * i, 49.2 + 3.25 * j, z + 1.0)) for i in range(3) for j in range(3)]; block(b, 24, 58, 29, 64, 1, late, z, plant=False, ends=(.8, .8)); C.bed(b, 8, 59, 20, 63.5, z + .2, rnd)
    block(b, 72, 96, 106, 113, 6, late); podium(b, 72, 96, 106, 113, late); drum(b, 72.5, 96.5, 4.3, 0, 36)
    z = block(b, 8, 84, 26, 112, 4, late); podium(b, 8, 84, 26, 112, late); drum(b, 27, 84.5, 4.0, 0, 27)
    # bridges on brick piers from range to range
    for x0, y0, x1, y1 in ((17, 66, 21, 84), (30, 45, 33, 49), (66, 98, 72.5, 102)): b.box('brick', (x0, y0, POD + H - .5), (x1, y1, POD + H + 1.0)); b.box('coping', (x0 - .1, y0, POD + H + 1.0), (x1 + .1, y1, POD + H + 1.12)); b.box('canopy', (x0 - .3, y0, POD + H + 3.0), (x1 + .3, y1, POD + H + 3.15)); [b.box('mull', (x, y - .06, POD + H + 1), (x + .12, y + .06, POD + H + 3)) for x in (x0, x1 - .12) for y in np.arange(y0 + .5, y1, 2.2)]


def podium_court(b, rnd):
    """the court: brick paving on the podium, a round planter with its seat, the glass roof over the steps, trees in beds."""
    [(b.box('brick2', (x0 + .1, y0 + .1, 0), (x1 - .1, y1 - .1, POD - .3)), b.box('pave', (x0, y0, POD - .3), (x1, y1, POD))) for x0, y0, x1, y1 in ((28, 29, 91, 98), (4, 64, 28, 84.2), (26, 98, 74, 112))]
    for k in range(1, 12): u = 31 + 5 * k; b.box('pave2', (u - .3, 31, POD - .05), (u + .3, 78, POD + .006)); b.box('pave2', (33, u - .3, POD - .05), (89, u + .3, POD + .007)) if u < 80 else None
    x, y = 72, 48; b.tube('brick2', [(x, y, POD), (x, y, POD + .5)], 8.2, 40); b.tube('pave2', [(x, y, POD + .5), (x, y, POD + .55)], 7.9, 40); b.tube('brick', [(x, y, POD + .5), (x, y, POD + 1.5)], 6.0, 36); b.tube('soil', [(x, y, POD + 1.5), (x, y, POD + 1.56)], 5.6, 32)
    for k in range(7): a = math.pi * 2 * k / 7; C.broadleaf(b, x + 3.2 * math.cos(a), y + 3.2 * math.sin(a), POD + 1.5, rnd.uniform(6, 8), rnd)
    [b.ball(rnd.choice(('leaf', 'leaf2', 'leaf3')), (x + 4.9 * math.cos(a), y + 4.9 * math.sin(a), POD + 1.8), .6, 6, 4, .8) for a in np.linspace(0, 6.1, 26)]
    # the stepped glass roof on white columns
    for k in range(5):
        p = [(44 + 2.6 * k, 62 - 2.6 * k), (54 + 2.6 * k, 72 - 2.6 * k), (56.6 + 2.6 * k, 69.4 - 2.6 * k), (46.6 + 2.6 * k, 59.4 - 2.6 * k)]; z = POD + 6.0 - .5 * k; b.plate('canopy', [(*q, z) for q in p], (0, 0, .12)); [b.tube('white', [(*p[i], z + .1), (*p[j], z + .1)], .10, 4) for i, j in ((0, 1), (1, 2), (2, 3), (3, 0))]; [b.tube('white', [(p[0][0] + (p[1][0] - p[0][0]) * t, p[0][1] + (p[1][1] - p[0][1]) * t, z + .12), (p[3][0] + (p[2][0] - p[3][0]) * t, p[3][1] + (p[2][1] - p[3][1]) * t, z + .12)], .06, 4) for t in (.2, .4, .6, .8)]
        [b.tube('white', [(*(np.array(p[0]) * (1 - t) + np.array(p[1]) * t), POD), (*(np.array(p[0]) * (1 - t) + np.array(p[1]) * t), z)], .16, 8) for t in (.12, .88)] if k % 2 == 0 else None
    for x0, y0, x1, y1, t in ((36, 34, 50, 37, 3), (54, 34, 68, 37, 3), (84, 58, 87.4, 74, 3), (36, 42, 39, 54, 2), (72, 70, 82, 76, 2), (7, 69, 15, 80, 2), (24, 70, 32, 74, 1), (28, 106, 64, 110, 6)):
        b.box('brick', (x0, y0, POD), (x1, y1, POD + .8)); b.box('soil', (x0 + .3, y0 + .3, POD + .75), (x1 - .3, y1 - .3, POD + .84)); [b.ball(rnd.choice(('leaf', 'leaf2', 'leaf3')), (rnd.uniform(x0 + .6, x1 - .6), rnd.uniform(y0 + .6, y1 - .6), POD + 1.1), rnd.uniform(.4, .65), 6, 4, .8) for _ in range(round((x1 - x0) * (y1 - y0) / 1.1))]
        for k in range(t): C.broadleaf(b, x0 + (x1 - x0) * ((k + .5) / t if x1 - x0 > y1 - y0 else .5), y0 + (y1 - y0) * ((k + .5) / t if y1 - y0 >= x1 - x0 else .5), POD + .8, rnd.uniform(5, 7), rnd)
    for x, y in ((42, 40), (56, 44), (86, 52), (64, 66), (78, 82), (20, 76)): Q.lantern(Lift(b), x, y, 4.4)
    for x, y in ((45, 40.5), (60, 40.5), (80, 66), (12, 82)): Q.bench(Lift(b), x, y)


class Lift:
    """the batch raised to the podium."""
    def __init__(self, b, z=POD): self.b, self.z = b, V((0, 0, z))
    def box(self, m, a, c): self.b.box(m, V(a) + self.z, V(c) + self.z)
    def tube(self, m, p, *a, **k): self.b.tube(m, [V(q) + self.z for q in p], *a, **k)
    def ball(self, m, p, *a, **k): self.b.ball(m, V(p) + self.z, *a, **k)


def grounds(b, rnd):
    """the edge towards the roads: a brick wall, palms and shrubs; on the left the wide steps up to the court with the name beside them."""
    b.box('curb', (0, 0, -.8), (LX, LY, -.06)); b.box('pave', (.8, .8, -.8), (LX - .8, LY - .8, 0)); [(b.box('joint', (3.0 * k - .05, .8, -.05), (3.0 * k + .05, LY - .8, .005)), b.box('joint', (.8, 3.0 * k - .05, -.05), (LX - .8, 3.0 * k + .05, .005))) for k in range(1, 40)]
    for x0, y0, x1, y1 in ((36, 5, 90, 12), (109, 30, 115.5, 94), (108, 97, 115.5, 116), (1.5, 96, 6.5, 118)):
        b.box('brick', (x0, y0, 0), (x1, y1, .9)); b.box('coping', (x0 - .1, y0 - .1, .82), (x1 + .1, y1 + .1, .96)); b.box('soil', (x0 + .4, y0 + .4, .8), (x1 - .4, y1 - .4, .99)); w, d = x1 - x0, y1 - y0
        for _ in range(round(w * d / 1.3)): b.ball(rnd.choice(('leaf', 'leaf2', 'leaf3')), (rnd.uniform(x0 + .7, x1 - .7), rnd.uniform(y0 + .7, y1 - .7), 1.3), rnd.uniform(.5, .85), 6, 4, .8)
        n = round(max(w, d) / 5.4)
        for k in range(n): x, y = (x0 + w * (k + .5) / n, y0 + d * rnd.uniform(.35, .65)) if w > d else (x0 + w * rnd.uniform(.35, .65), y0 + d * (k + .5) / n); parks.palm(b, x, y, .9, rnd, rnd.uniform(6.5, 9)) if k % 2 else C.broadleaf(b, x, y, .9, rnd.uniform(6, 8), rnd)
    # shrubs and palms at the round tower's foot
    for a in np.linspace(-2.9, 1.3, 9): x, y = RND[0] + 9.2 * math.cos(a), RND[1] + 9.2 * math.sin(a); b.tube('brick', [(x, y, 0), (x, y, .7)], 1.5, 14); b.tube('soil', [(x, y, .7), (x, y, .74)], 1.3, 14); [b.ball(rnd.choice(('leaf', 'leaf2', 'leaf3')), (x + .7 * math.cos(t), y + .7 * math.sin(t), 1.0), .55, 6, 4) for t in (0, 1.6, 3.1, 4.7)]; parks.palm(b, x, y, .6, rnd, rnd.uniform(5, 6.6))
    # the steps, 20 m wide
    n = 14; x0, x1 = 6.0, 28.0
    for k in range(n): b.box('pave2' if k % 2 else 'pave', (x0, 24 + .9 * k, 0), (x1, 40, POD * (k + 1) / n))
    b.box('pave', (4.1, 36.6, 0), (28, 40.2, POD - .01)); [b.box('brick', (x - .5, 22.8, 0), (x + .5, 38, POD * 1.0 + .9)) if 0 else b.plate('brick', [(x - .5, 23, 0), (x - .5, 23, 1.1), (x - .5, 36.6, POD + 1.1), (x - .5, 40, POD + 1.1), (x - .5, 40, 0)], (1, 0, 0)) for x in (x0 - .5, x1 + .5)]; [b.tube('steel', [(x, 24, 1.0), (x, 36.6, POD + 1.0)], .05, 5) for x in (13.3, 20.6)]; [b.tube('steel', [(x, 24 + 12.6 * t, POD * t), (x, 24 + 12.6 * t, 1.0 + POD * t)], .05, 5) for x in (13.3, 20.6) for t in np.linspace(.04, 1, 6)]
    b.box('brick', (5, 8.5, 0), (28, 10.5, 5.2)); b.box('coping', (4.8, 8.3, 5.2), (28.2, 10.7, 5.4)); courses(Face(b, (5, 8.5, 0), (1, 0, 0), (0, -1, 0)), 0, 23, 0, 5.2); Q.box_bed(b, 4, 5.4, 29, 8.3, rnd)
    for x, y in ((34, 4), (60, 3.4), (86, 3.4), (116.6, 26), (117, 60), (117, 92)): C.light(b, x, y, 0, (0, -1) if y < 10 else (1, 0), 7.5)
    FLAGS[:] = [(31, 14, 12.0), (31, 17.5, 12.0)]; [b.tube('steel', [(x, y, 0), (x, y, z + .2)], [.12, .07], 8) for x, y, z in FLAGS]


FLAGS = []


def knot(f, u, v, r, mat='sign', d=.35):
    """the badge: the town's five petals, each a loop, laced into a ring."""
    for k in range(5):
        a = math.pi / 2 + math.pi * 2 * k / 5; c, s = math.cos(a), math.sin(a); pts = [(u + r * (p * c - q * s), v + r * (p * s + q * c)) for p, q in ((.52 + .44 * math.cos(t), .30 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 21))]; f.b.tube(mat, [f.p(p, q, on(p, q) + d) for p, q in pts], .17, 6)


def on(u, v): return math.sqrt(max(0, RND[2] ** 2 - u * u)) - RND[2]                                              # how far the round wall falls back


def signs(b, coll, mats):
    """on the round tower: the badge, the name down it, the English under; on the wall by the steps, both again."""
    x, y, r, top = RND; n = [0]; q = math.sqrt(.5)
    f = Face(b, (x + r * q, y - r * q, 0), (q, q, 0), (q, -q, 0))
    def put(text, font, h, f, u, v, m, bend=False, w=0): n[0] += 1; K.letters(text, font, h, lambda a, c: f.p(u + a, v + c, (on(u + a, 0) if bend else 0) + .06), mats[m], coll, f'Sign {n[0]}', weight=w, solid=w > 0)
    knot(f, 0, top - 4.0, 2.1); [put(t, Y.ZH, 1.35, f, 0, top - 8.1 - 1.75 * k, 'sign', True, .03) for k, t in enumerate(NAME)]; [put(t, looks.SONG, 1.05, f, 0, top - 19.4 - 1.65 * k, 'sign', True, .02) for k, t in enumerate(LATIN)]
    for s in 'fr': f, L = Q.sides(TALL_BLOCK[:4])[s]; k = L / 32; f = f.__class__(b, f.o + f.n * .22, f.r, f.n); put('李超人樓', Y.ZH, 2.2 * k, f, L * .22, POD + 4.6 + 13 * 3.9 + 1.5, 'sign', w=.02); put('SUPERMAN LI TOWER', looks.SONG, 1.05 * k, f, L * .67, POD + 4.6 + 13 * 3.9 + 1.5, 'sign', w=.01)
    g = Face(b, (5, 8.5, 0), (1, 0, 0), (0, -1, 0)); put(NAME, Y.ZH, 1.5, g, 13.4, 3.6, 'sign', w=.02); put(' '.join(LATIN), looks.SANS, .62, g, 11.5, 1.9, 'sign')


def build(look='grey', pose='port'):
    import bpy
    K.reset_scene(40); coll = bpy.data.collections.new('Polytechnic'); bpy.context.scene.collection.children.link(coll); b = Batch(); rnd, late = random.Random(1972), random.Random(94); C.LAMPS.clear(); Q.LAMPS.clear()
    grounds(b, rnd); podium_court(b, rnd); corner(b, late, rnd); tall(b, late, rnd); others(b, late, rnd)
    x, y, r, top = RND; q = math.sqrt(.5); knot(Face(b, (x + r * q, y - r * q, 0), (q, q, 0), (q, -q, 0)), 0, top - 4.0, 2.1); w = Face(b, (5, 8.5, 0), (1, 0, 0), (0, -1, 0)); Q.blossom(w, b, 2.9, 3.3, 1.25, 'sign')
    B.GREY = {'brick': .48, 'brick2': .44, 'plum': .36, 'seam': .40, 'seam2': .28, 'mull': .24, 'louvre': .26, 'coping': .62, 'concrete': .58, 'pave': .50, 'pave2': .58, 'joint': .38, 'inner': .15, 'deck': .36, 'turf': .44, 'canopy': .3, 'white': .84, 'sign': .84, 'steel': .5, 'dark': .1, 'black': .1, 'red': .3, 'road': .3, 'line': .6, 'bench': .3, 'iron': .1, 'tile': .66, 'tile2': .44, 'sill': .7, **{n: .13 if n.startswith('glass') else .20 for n in DAY if n.split('_')[0] in ('glass', 'sky', 'sky2')}}
    M = B.materials({**parks.DAY, **DAY, **{k: v for k, v in C.MATS.items() if k not in DAY}}, look); signs(b, coll, M); obs = b.write(M, coll); import park_paint; park_paint.flags(coll, FLAGS, look)
    if look != 'grey':
        import poly_paint; poly_paint.dress(M, obs, coll, look, sys.modules[__name__])
    return coll


ACROSS, WIDE, HIGH = 1024 * 4 / 6, 1024, 1024                       # the game's picture
LOT, BASE, TALL, PIECES = (0.0, 0.0, LX, LY), 0.0, 92, ((0, 0, 6, 6),)
PAGE = dict(title='香城理工大學　線稿', note='一格地 20 米，成幅地 6 × 6 格；紅磚圓筒企喺轉角', box=(-4, 124, -4, 124, -2, 92), scale=9, names={'north': '正面（左下）', 'west': '右面（右下）', 'south': '背面（估計）', 'east': '左面（估計）', 'top': '俯視（右下角係圓筒）'}, dims=[
    ('north', (-2, 0, 0), (-2, 0, 82), '高座頂 82 米', 92, 0), ('north', (121, 0, 0), (121, 0, 35), '圓筒 35 米', -74, -60), ('top', (0, -2, 0), (120, -2, 0), '地 120 米', 0, 18)])
VIEWS = {**{f'g_{n}': ((x * .612, y * .612, .5), 168, (60, 60, 24), (1900, 1700)) for n, x, y in (('a', 1, -1), ('b', -1, -1))},
         'road': ((.72, -.66, .16), 96, (92, 32, 22), (1700, 1250)), 'court': ((.35, -.55, .75), 96, (58, 58, 14), (1700, 1250)), 'tall': ((.66, -.66, .30), 62, (52, 88, 62), (1700, 1250)), 'back': ((-.55, .72, .5), 168, (60, 62, 20), (1900, 1400)), 'steps': ((-.30, -.86, .42), 62, (26, 24, 8), (1700, 1250))}

if __name__ == '__main__':
    B.views = lambda *a: {}; stage = K.stage
    def lowered(*a): st = stage(*a); st.objects['Floor'].location.z = -.85; return st
    K.stage = lowered
    B.REACH = 420; B.run(build, 'polytechnic', 120, 120, 80, VIEWS, HERE)
