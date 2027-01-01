"""海運大廈 Ocean Terminal: the finger pier of Harbour City, with the terraces at its sea end, the car ramp drum and the front door.

python terminal.py [--look grey] [--out DIR] [--only view,view] [--samples 40] [--scale 1] [--save]

True to scale, in metres. X runs out to sea from the sea wall (0) to the pier's end (381), Y across it from the north quay's
edge (0) to the south one (74), Z up from the water; the quays are at 4.5. How it was measured: README.md."""
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', 'shuntak')]
import shuntak as T
import ferry as F
import looks
import paint
import boat_kit as B
import vehicle_kit as K
from ship_kit import Batch

Q, L, W = 4.5, 381.0, 74.0
X0, X1, N, S = -19.0, 307.2, 11.0, 62.2                     # the old building: its ends, and the two walls of windows
ROOF, TOP, LEDGE = 23.0, 24.2, 9.2                          # the car park, the head of the fins, the roof of the sheds along the quays
BAY = 7.62
SLABS = ((11.3, 368.0), (15.8, 363.0), (20.3, 356.5), (26.0, 349.0))   # the terraces: level, sea end
EN, ES, EX = 5.0, 64.0, 320.0                               # the new wing: north, south, landward
DRUM = 20.5, -23.0, 18.2, 20.4                              # the spiral ramp: middle, radius, top
LAND = -19.0                                                # as much of the shore as goes with it

DAY = {**F.DAY, 'white': ((.84, .85, .84), .6), 'wall': ((.80, .80, .77), .7), 'fin': ((.80, .81, .79), .6), 'tint': ((.05, .17, .17), .12), 'tint2': ((.09, .25, .24), .12), 'lawn': ((.115, .135, .030), .95), 'hedge': ((.07, .115, .025), .95), 'clear': ((.30, .38, .40), .1), 'tarmac': ((.25, .24, .23), .95),
       'car1': ((.02, .022, .028), .3), 'car2': ((.72, .72, .70), .3), 'car3': ((.25, .26, .28), .3), 'car4': ((.38, .02, .02), .3), 'carglass': ((.03, .04, .05), .15), 'shop': ((.62, .42, .18), .4), 'awn1': ((.45, .05, .04), .8), 'awn2': ((.03, .20, .12), .8), 'awn3': ((.03, .07, .22), .8), 'awn4': ((.62, .38, .06), .8), 'flag': ((.50, .02, .04), .8), 'screen': ((.03, .03, .035), .3), 'paving': ((.38, .37, .36), .9), 'frame': ((.78, .78, .76), .5)}
DAY.update({f'{n}_{k}': DAY[n] for n in ('tint', 'tint2') for k in looks.LIT})


def pier(b):
    b.box('quay', (0, .01, Q - 1.6), (L, W - .01, Q)); b.box('pile', (.5, .9, .3), (L - .9, W - .9, Q - 1.6))
    for x0, x1, y in ((46, L, 0), (4, L, W)):
        for k in range(int((x1 - x0) / 5.5) + 1): x = x0 + k * 5.5; b.tube('pile', [(x, y, -1.5), (x, y, Q + .1)], .32, 6)
    for k in range(15): b.tube('pile', [(L, 2 + 5 * k, -1.5), (L, 2 + 5 * k, Q + .1)], .36, 6)
    for k in range(24):
        for y in (1.1, W - 1.1): b.tube('pile', [(52 + 14 * k, y, Q), (52 + 14 * k, y, Q + .6)], [.3, .38], 8)


def wall(b, s, rnd, late):
    """one long side: sheds along the quay, a row of tall windows between columns, and the screen of fins over them."""
    sgn = 1 if s == 'n' else -1; face, shed, fins = (N, 8.4, 8.6) if s == 'n' else (S, 65.0, 64.8); f = F.side(b, s, 0, face); u = (lambda a, c: (a, c)) if s == 'n' else (lambda a, c: (-c, -a))
    d = abs(face - shed); a0 = 24.0 if s == 'n' else 2.0
    f.box('wall', *u(a0, X1), Q, LEDGE - .35, -.5, d); f.box('deck', *u(a0 - .3, X1 + .3), LEDGE - .35, LEDGE, -.5, d + .5)
    bays = int((X1 - a0) / BAY); start = X1 - bays * BAY
    for k in range(bays):
        x = start + k * BAY; f.box('wall', *u(x - .62, x + .62), LEDGE, 18.9, 0, 1.5); lo = 14.6 if rnd.random() < .22 else 11.2; m = rnd.choice(('tint', 'tint', 'tint2')); on = paint.shop(late, 5)
        for j in range(5):
            a, c = x + .62 + j * (BAY - 1.24) / 5, x + .62 + (j + 1) * (BAY - 1.24) / 5; q = u(a, c); b.poly(f'{m}_{on[j]}' if on[j] else m, [f.p(p, v, .05) for p, v in ((q[0], lo), (q[1], lo), (q[1], 18.9), (q[0], 18.9))])
            if j: f.box('mull', *u(a - .05, a + .05), lo, 18.9, .04, .14)
        for v in range(1, 4): z = lo + v * (18.9 - lo) / 4; f.box('mull', *u(x + .62, x + BAY - .62), z - .05, z + .05, .05, .13)
        for j in range(8): a = x + (j + .5) * BAY / 8; f.box('fin', *u(a - .15, a + .15), 18.8, TOP, 1.5, 2.4)
        g = F.side(b, s, 0, shed)                            # the sheds: a door, a few windows, a dark bay
        for j in range(3):
            a = x + .5 + j * 2.4; r = rnd.random()
            if r < .22: g.box('dark', *u(a, a + 2.2), Q, 7.9, -.3, .06)
            elif r < .5: g.box('smoke', *u(a + .3, a + 1.8), 6.0, 7.4, -.2, .06)
            elif r < .66: g.box('louvre', *u(a + .5, a + 1.6), Q, 6.8, -.2, .06)
    f.box('wall', *u(X1 - .62, X1 - .01), LEDGE, 18.9, 0, 1.5); f.box('wall', *u(a0 - .01, X1), 18.9, 19.3, 0, 1.5); f.box('wall', *u(a0 + .01, X1 - .02), 19.3, TOP - .4, 0, 1.0); f.box('fin', *u(a0, X1), TOP - .35, TOP - .1, 1.0, 2.3); f.box('fin', *u(a0, X1), 21.2, 21.45, 1.0, 2.3)
    for k in range(0, bays, 2): x = start + k * BAY + 1; f.box('steel', *u(x - .3, x + .3), 19.6, 20.1, 2.4, 3.0)      # the floodlights on the fins
    y = face - sgn * 1.6
    for z in (LEDGE + .35, LEDGE + .8): b.tube('steel', [(a0 + 3, y, z), (X1 - 3, y, z)], .14, 6)
    for x in ((206, 236, 266) if s == 'n' else (150, 190, 230, 262)):                                                    # the ways aboard, folded back along the ledge
        y0, y1 = sorted((face - sgn * 2.3, face - sgn * 5.0)); b.box('wall', (x, y0, LEDGE + 1.3), (x + 11, y1, LEDGE + 4)); b.box('smoke', (x + .8, y0 - .04, LEDGE + 2.5), (x + 9.5, y1 + .04, LEDGE + 3.3)); b.box('steel', (x + 1, y0 + .4, Q), (x + 1.7, y1 - .3, LEDGE + 1.3)); b.box('steel', (x + 8.5, y0 + .4, Q), (x + 9.2, y1 - .3, LEDGE + 1.3)); b.box('wall', (x + 9, y0 - .5, LEDGE + .8), (x + 11.6, y1 + .5, LEDGE + 4.6))


def shops(f, u0, u1, z, rnd, d=.05, step=5.4):
    """shop fronts under a wall: lit glass, a coloured board over each, an awning now and then."""
    n = max(1, int((u1 - u0) / step)); w = (u1 - u0) / n
    for k in range(n):
        a, c = u0 + w * k + .3, u0 + w * (k + 1) - .3; f.box('shop' if rnd.random() < .75 else 'smoke', a, c, z + .3, z + 2.9, d - .2, d); f.box(rnd.choice(('awn1', 'awn2', 'awn3', 'awn4', 'white', 'black')), a, c, z + 2.95, z + 3.75, d - .2, d + .22); [f.box('mull', a + (c - a) * t - .05, a + (c - a) * t + .05, z + .3, z + 2.9, d, d + .1) for t in (0.02, .35, .68, .98)]
        if rnd.random() < .45: m = rnd.choice(('awn1', 'awn2', 'awn4')); f.b.poly(m, [f.p(a, z + 2.95, d + .2), f.p(c, z + 2.95, d + .2), f.p(c, z + 2.35, d + 1.7), f.p(a, z + 2.35, d + 1.7)][::-1]); f.b.poly(m, [f.p(a, z + 2.93, d + .2), f.p(c, z + 2.93, d + .2), f.p(c, z + 2.33, d + 1.7), f.p(a, z + 2.33, d + 1.7)])


def car(b, x, y, a, rnd, z0=ROOF):
    m = rnd.choice((*['car1'] * 6, *['car2'] * 5, *['car3'] * 5, 'car4')); c, s = math.cos(a), math.sin(a); l, w = rnd.uniform(2.1, 2.4), .9; van = rnd.random() < .12
    P = lambda u, v, z: (x + u * c - v * s, y + u * s + v * c, z0 + z)
    b.plate(m, [P(-l, -w, .3), P(l, -w, .3), P(l, w, .3), P(-l, w, .3)], (0, 0, .6)); h = 1.95 if van else 1.45; a0, a1, c0, c1 = (-l + .1, l - .7, -l + .2, l - 1.1) if van else (-l + .5, l - 1.2, -l + 1.1, l - 2.0)
    lo = [P(a0, -w + .06, .88), P(a1, -w + .06, .88), P(a1, w - .06, .88), P(a0, w - .06, .88)]; hi = [P(c0, -w + .2, h), P(c1, -w + .2, h), P(c1, w - .2, h), P(c0, w - .2, h)]
    for k in range(4): q = (k + 1) % 4; b.poly('carglass', [lo[k], lo[q], hi[q], hi[k]])
    b.plate(m, hi, (0, 0, .06))


def roof(b):
    """the car park on the roof, and the steel frame that once carried the great signs."""
    rnd = random.Random(7); b.box('wall', (X0 + .1, N + .1, Q), (X1 - .1, S - .1, ROOF - .4)); b.box('tarmac', (X0 + .3, N + .2, ROOF - .4), (X1 - .3, S - .2, ROOF))
    for a, c in (((X1 - .5, N), (X1, S)), ((X0, N), (X0 + .5, S))): b.box('wall', (*a, Q), (*c, TOP))
    for k in range(20): b.box('seam', (X1 - .02, N + 1.5 + 2.6 * k, LEDGE), (X1 + .05, N + 1.58 + 2.6 * k, TOP - .6))
    clear = [(44, 24, 104, 37), (150, 38, 297, 53.5), (286, 10, 308, 30)]
    for y, a in ((15.2, 0), (21.2, 0), (27.5, 0), (34.5, 0), (39.5, 0), (46, 0), (51.5, 0), (57.6, 0)):
        for k in range(104):
            x = 2 + 2.85 * k
            if x > 298 or rnd.random() < (.30 if x < 150 else .55 if x < 210 else .72) or any(p[0] - 2 < x < p[2] + 2 and p[1] - 2 < y < p[3] + 2 for p in clear): continue
            car(b, x, y, math.pi / 2 + rnd.uniform(-.03, .03) + math.pi * rnd.randrange(2), rnd)
        for k in range(105): x = .6 + 2.85 * k; b.box('mark', (x - .05, y - 2.4, ROOF), (x + .05, y + 2.4, ROOF + .02)) if x < 300 and not any(p[0] < x < p[2] and p[1] - 3 < y < p[3] + 3 for p in clear) else None
    # the ramp down in the middle
    b.box('dark', (48, 26.6, ROOF - .1), (94, 34.4, ROOF + .03)); b.plate('paving', [(52, 27, ROOF + .04), (102, 27, ROOF + .08), (102, 34, ROOF + .08), (52, 34, ROOF + .04)], (0, 0, .04))
    for y in (26.3, 30.3, 34.3): b.box('wall', (48, y, ROOF), (100, y + .3, ROOF + 1.15)); [b.box('rail', (48 + 2 * k, y + .05, ROOF + 1.1), (48.1 + 2 * k, y + .2, ROOF + 1.9)) for k in range(25)]; b.box('rail', (48, y + .02, ROOF + 1.85), (98, y + .2, ROOF + 1.95))
    b.box('wall', (100, 26, ROOF), (104, 30, ROOF + 3.2)); b.box('wall', (262, 17, ROOF), (267, 20.5, ROOF + 5.5)); b.box('wall', (267, 17, ROOF), (277, 20.5, ROOF + 1.6))
    for x in (20, 60, 118, 158, 196, 236, 274): b.tube('white', [(x, 24.2, ROOF), (x, 24.2, ROOF + 10)], [.2, .12], 8); b.box('white', (x - .3, 22.6, ROOF + 9.9), (x + .3, 25.8, ROOF + 10.2))
    a, c, hi, lo, n, dx = 42.0, 51.5, 39.2, 29.6, 16, (291.8 - 147.1) / 16          # the frame
    for k in range(n + 1):
        x = 147.1 + k * dx; b.tube('frame', [(x, a, ROOF), (x, a, lo)], .32, 6); b.tube('frame', [(x, c, ROOF), (x, c, hi)], .32, 6); b.tube('frame', [(x, a, lo), (x, c, hi)], .20, 6); b.tube('frame', [(x, a, lo), (x, c, lo)], .22, 6); b.tube('frame', [(x, (a + c) / 2, lo), (x, (a + c) / 2, (lo + hi) / 2)], .13, 4); b.tube('frame', [(x, (a + c) / 2, (lo + hi) / 2), (x, c, lo)], .13, 4); b.tube('frame', [(x, a, lo), (x, a - 2, lo + 1.2), (x, (a + c) / 2, lo + 2.2)], .11, 4)
        if k < n: b.tube('frame', [(x, c, lo), (x + dx, c, lo + (hi - lo) / 2), (x, c, hi)], .10, 4); b.tube('frame', [(x, a, lo), (x + dx, c, lo)], .11, 4); b.tube('frame', [(x, c, lo), (x + dx, a, lo)], .11, 4)
    for y, z in ((a, lo), (c, hi), (c, lo), (c, (lo + hi) / 2), ((a + c) / 2, (lo + hi) / 2), ((a + c) / 2, lo), (a - 2, lo + 1.2)): b.tube('frame', [(147.1, y, z), (291.8, y, z)], .2 if z in (hi, lo) else .13, 6)
    b.box('deck', (147.1, a + .4, lo - .9), (291.8, c - .4, lo - .7))
    b.box('wall', (168, 41.4, ROOF), (206, 51, ROOF + 5.4)); [b.box('seam', (168 + 6.3 * k, 41.32, ROOF), (168.15 + 6.3 * k, 41.45, ROOF + 5.4)) for k in range(7)]; b.box('wall', (226, 43, ROOF), (262, 43.5, ROOF + 2.2)); [b.box('plant', (x, 41, ROOF), (x + 5, 44.5, ROOF + 3.4)) for x in (268, 276)]
    for k in range(24):                                     # flags along the south edge
        x = 14 + 5.6 * k; b.tube('white', [(x, S + .6, TOP - .4), (x, S + .6, TOP + 5.6)], .09, 6); b.poly('flag', [(x, S + .6, TOP + 5.5), (x + 1.0, S + .8, TOP + 5.3), (x + 2.1, S + .6, TOP + 5.1), (x + 2.1, S + .6, TOP + 3.9), (x + 1.0, S + .8, TOP + 4.1), (x, S + .6, TOP + 4.3)])


def rail(b, pts, z):
    """a clear balustrade with a white hand rail, leaning out."""
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        m = math.hypot(bx - ax, by - ay); ux, uy = (bx - ax) / m, (by - ay) / m; ox, oy = uy * .5, -ux * .5
        b.poly('clear', [(ax, ay, z), (bx, by, z), (bx + ox, by + oy, z + 1.1), (ax + ox, ay + oy, z + 1.1)]); b.tube('white', [(ax + ox, ay + oy, z + 1.15), (bx + ox, by + oy, z + 1.15)], .10, 4)
        for k in range(round(m / 2) + 1): x, y = ax + ux * min(2 * k, m), ay + uy * min(2 * k, m); b.tube('white', [(x, y, z), (x + ox, y + oy, z + 1.1)], .06, 4)


def terraces(b, late):
    """the new wing at the sea end: four decks, each shorter than the one below, glass between them."""
    def slab(x0, x1, y0, y1, z, mat='paving'):
        """a deck whose white edge falls away under it."""
        m = 1.1; up, dn = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)], [(x0, y0 + m), (x1 - m, y0 + m), (x1 - m, y1 - m), (x0, y1 - m)]
        b.mesh('white', [(x, y, z) for x, y in up] + [(x, y, z - .45) for x, y in up] + [(x, y, z - 1.25) for x, y in dn], [(0, 1, 2, 3), (4, 0, 3, 7), (11, 8, 4, 7), (8, 11, 10, 9)] + [q for k in range(3) for q in ((k, k + 4, k + 5, k + 1), (k + 4, k + 8, k + 9, k + 5))])
        b.box(mat, (x0 + .4, y0 + .4, z), (x1 - .4, y1 - .4, z + .06)); rail(b, [(x0, y0 + .15), (x1 - .15, y0 + .15), (x1 - .15, y1 - .15), (x0, y1 - .15)], z)
    def glass(x0, x1, y0, y1, z0, z1, north=True):
        b.box('dark', (x0, y0 + .2, z0), (x1 - .2, y1 - .2, z1))
        for s, o, a, c in (('n', y0, x0, x1), ('w', x1, y0, y1), ('s', y1, -x1, -x0)):
            if s == 'n' and not north: continue
            f = F.side(b, s, o, o); n = max(1, round((c - a) / 1.6)); on = sum((paint.shop(late, 5) for _ in range(n // 5 + 1)), [])
            for k in range(n): m = f'pane2_{on[k]}' if on[k] else 'pane2'; p, q = a + k * (c - a) / n, a + (k + 1) * (c - a) / n; b.poly(m, [f.p(u, v, .02) for u, v in ((p, z0), (q, z0), (q, z1), (p, z1))]); f.box('black' if k % 2 else 'mull', p - .09, p + .09, z0, z1, 0, .16)
    zs, xs = [s[0] for s in SLABS], [s[1] for s in SLABS]; NW, SW = 28.5, 41.0
    slab(EX, xs[0], EN, ES, zs[0]); slab(EX, xs[1], EN, ES, zs[1]); slab(EX, xs[2], EN, ES, zs[2]); slab(EX, xs[3], EN, NW, zs[3], 'lawn'); slab(EX, xs[3], SW, ES, zs[3])
    b.box('paving', (EX, NW - .8, zs[3] - 1.2), (336, SW + .8, zs[3] - .05))
    for k in range(3): glass(EX + .5, xs[k + 1] - 3.2, EN + 3, ES - 3, zs[k] + .06, zs[k + 1] - 1.25) if k < 2 else [glass(EX + .5, xs[3] - 3.2, y0, y1, zs[2] + .06, zs[3] - 1.25) for y0, y1 in ((EN + 3, NW - 2), (SW + 2, ES - 3))]
    b.box('dark', (EX + .5, NW - 2, zs[2]), (336, SW + 2, zs[3] - 1.3))
    for k in range(11): z = zs[3] - .5 * (k + 1); b.box('paving', (336 + 1.2 * k, NW, zs[2] + .05), (337.25 + 1.2 * k, SW, z))      # the steps down between the two roofs
    for y in (NW - .05, SW + .05): b.plate('white', [(336, y, zs[3] + .9), (349.5, y, zs[2] + 1.2), (349.5, y, zs[2] + 1.05), (336, y, zs[3] + .75)], (0, .1, 0))
    glass(EX + 32, 364, 14, 60, Q + 2.6, zs[0] - 1.25); b.box('black', (EX + .5, 10.5, Q), (EX + 36, 60, zs[0] - 1.2)); [b.tube('white', [(EX + 3 + 8.5 * k, y, Q), (EX + 3 + 8.5 * k, y, zs[0] - 1.1)], .42, 10) for k in range(6) for y in (EN + 3, ES - 3)]
    for (x0, x1, y0, y1) in ((323.5, 332, 20, 26.5), (324, 333, 42.5, 50)):
        b.box('black', (x0, y0, zs[3]), (x1, y1, zs[3] + 5.6)); b.box('plant', (x0 + .5, y0 + .5, zs[3] + 5.6), (x1 - .5, y1 - .5, zs[3] + 5.9)); [b.box('louvre', (x0 - .04, y0 - .04, zs[3] + 1 + .6 * k), (x1 + .04, y1 + .04, zs[3] + 1.12 + .6 * k)) for k in range(7)]
    b.plate('white', [(296, 29, 28.2), (334, 29, 29.2), (334, 42, 29.2), (296, 42, 28.2)], (0, 0, .5)); [b.tube('white', [(x, y, ROOF), (x, y, 28.4)], .22, 8) for x in (298, 309, 321) for y in (30, 41)]
    b.box('white', (X1, 28, 19.6), (EX + .6, 60, ROOF - .05)); b.box('paving', (X1, 28.3, ROOF - .05), (EX + .6, 59.7, ROOF + .02)); b.box('dark', (X1, 30, Q), (EX + .5, 58, 19.6)); b.box('wall', (X1, 29.9, Q), (EX + .5, 30, 19.6)); b.box('wall', (X1, 58, Q), (EX + .5, 58.1, 19.6)); rail(b, [(X1, 28.2), (EX, 28.2)], ROOF); rail(b, [(EX, 59.8), (X1, 59.8)], ROOF)
    b.tube('white', [(330, 55, zs[3]), (330, 55, zs[3] + 9)], [.3, .1], 8); [b.box('white', (330 - w, 54.9, zs[3] + h), (330 + w, 55.1, zs[3] + h + .2)) for w, h in ((2.2, 5), (1.5, 6.5), (.9, 7.8))]
    b.box('wall', (363, .8, Q), (379.6, 67.2, 7)); b.box('lawn', (363.3, 1.1, 7), (379.3, 66.9, 7.08)); b.box('paving', (364.1, 9, 7), (375.6, 57, 7.5)); rail(b, [(363.2, 1.1), (379.3, 1.1), (379.3, 66.9), (363.2, 66.9)], 7.05)
    for x0, x1, y0, y1 in ((363.4, 371, 1.3, 2.9), (363.4, 371, 65, 66.7), (363.4, 364.4, 2.9, 8)): b.box('hedge', (x0, y0, 7), (x1, y1, 9.1))
    rnd = random.Random(3)
    for lv, xa, xb in ((7.5, 365.5, 375), (zs[0], 360.8, 366), (zs[1], 354.5, 361), (zs[2], 347, 354.6)):                        # tables and parasols
        for k in range(18):
            x, y = rnd.uniform(xa, xb), rnd.uniform(10, 57)
            if lv == zs[2] and NW - 2 < y < SW + 2: continue
            b.tube('steel', [(x, y, lv), (x, y, lv + .8)], [.1, .5], 8); [b.box('dark', (x + dx - .25, y + dy - .25, lv), (x + dx + .25, y + dy + .25, lv + .5)) for dx, dy in ((.8, 0), (-.8, 0), (0, .8), (0, -.8))]
            if k % 3 == 0: b.tube('steel', [(x, y, lv + .8), (x, y, lv + 2.6)], .05, 4); b.lathe('white', x, y, [(1.5, lv + 2.35), (.05, lv + 2.9)], 8)


def drum(b, late):
    """the round car ramp standing in the water, and its bridge to the roof."""
    cx, cy, r, h = DRUM; n = 32; P = lambda q, k, z: (cx + q * math.cos(2 * math.pi * k / n), cy + q * math.sin(2 * math.pi * k / n), z)
    b.tube('pile', [(cx, cy, -1.5), (cx, cy, .8)], r + 2.2, 24); b.plate('pile', [(cx + 8, cy + 6, -1), (cx + 30, cy + 16, -1), (cx + 28, cy + 23, -1), (cx, cy + 23, -1)], (0, 0, 2.2)); b.lathe('dark', cx, cy, [(r - 1.4, .6), (r - 1.4, h - .4)], 64)
    for z0, z1 in ((.7, 3.4), (9.6, 12.6), (18.6, h + .9)): b.lathe('wall', cx, cy, [(r - 1.5, z0), (r, z0), (r, z1), (r - .5, z1), (r - .5, z1 - .9)], 64)
    for z0, z1 in ((3.4, 9.6), (12.6, 18.6)):
        for k in range(n):
            on = paint.shop(late, 2)
            for j in range(2): a, c = k + j / 2, k + (j + 1) / 2; b.poly(('tint_' + on[j]) if on[j] else 'tint', [P(r - .75, c, z0), P(r - .75, a, z0), P(r - .75, a, z1), P(r - .75, c, z1)][::-1])
            b.plate('wall', [P(r - .8, k - .13, z0 - .01), P(r - .8, k + .13, z0 - .01), P(r + .25, k + .12, z0 - .01), P(r + .25, k - .12, z0 - .01)], (0, 0, z1 - z0 + .02)); b.plate('mull', [P(r - .8, k + .48, z0), P(r - .8, k + .52, z0), P(r - .55, k + .52, z0), P(r - .55, k + .48, z0)], (0, 0, z1 - z0)); b.plate('mull', [P(r - .8, k + .1, (z0 + z1) / 2), P(r - .8, k + .9, (z0 + z1) / 2), P(r - .55, k + .9, (z0 + z1) / 2), P(r - .55, k + .1, (z0 + z1) / 2)], (0, 0, .2))
    b.lathe('tarmac', cx, cy, [(r - .55, h + .05), (r - .6, h + .12), (5.5, h + .5)], 64); b.mesh('dark', [P(q, k / 2, h + .62 - .03 * q) for k in range(3, 18) for q in (7.2, 13.5)], [(2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2) for k in range(14)]); [b.poly('wall', [P(q, k / 2, h + .1), P(q, k / 2 + .5, h + .1), P(q, k / 2 + .5, h + 1.3), P(q, k / 2, h + 1.3)]) for k in range(3, 17) for q in (7.1, 13.6)]; b.lathe('wall', cx, cy, [(5.6, h - 2), (5.6, h + 1.6), (5.1, h + 1.6), (5.1, h + .6), (.02, h + .6)], 32); b.lathe('deck', cx, cy, [(5.0, h + .7), (.02, h + 1.0)], 32)
    y0, y1 = cy + 14.5, N + .2                                  # up to the roof
    b.plate('wall', [(2, y0, h - 1.4), (2, y1, ROOF - 1.4), (2, y1, ROOF - .1), (2, y0, h - .1)], (13, 0, 0)); b.plate('tarmac', [(2.4, y0, h - .08), (14.6, y0, h - .08), (14.6, y1, ROOF - .02), (2.4, y1, ROOF - .02)], (0, 0, .05))
    for x in (2, 14.6): b.plate('wall', [(x, y0, h - .2), (x, y1, ROOF - .2), (x, y1, ROOF + 1.0), (x, y0, h + .9)], (.4, 0, 0))
    for y in (-3, 4): b.box('wall', (4, y - .6, 0), (5.2, y + .6, h + .4)); b.box('wall', (12, y - .6, 0), (13.2, y + .6, h + .4))


def door(b, late):
    """the strip of shore that goes with it, and the front door on the square: steps up under a great sign."""
    b.box('quay', (LAND, 0, 0), (.02, W, Q)); b.box('pave', (LAND + .3, .3, Q), (-.02, W - .3, Q + .12)); f = F.side(b, 's', 0, S + 1.0)
    b.box('wall', (X0 + .04, N - .02, Q), (24.2, N + 1, TOP - .03)); b.box('wall', (X0 + .04, S - 1, Q), (2, S + .02, TOP - .03)); g = F.side(b, 'n', 0, N - .02)
    for k in range(5): a = X0 + 3 + 8 * k; [g.box('tint', a, a + 5.6, z, z + 2.6, -.2, .06) for z in (12, 16.5)]
    # the glass rooms at the corner
    b.box('wall', (2, S - 1, 9.4), (24, 68.4, 10)); b.box('wall', (2, S - 1, 20.4), (24, 68.4, 21.2)); b.box('wall', (2, S - 1, 15), (24, 68.4, 15.6)); b.box('dark', (2.3, S - 1, 10), (23.7, 67.9, 20.4)); b.box('brown', (3, S + 1, Q), (23, 67, 9.4))
    for z0, z1 in ((10, 15), (15.6, 20.4)):
        h = F.side(b, 's', 0, 68.1); on = sum((paint.shop(late, 4) for _ in range(5)), [])
        for k in range(12): a = -24 + 22 * k / 12; b.poly('tint2_' + on[k] if on[k] else 'tint2', [h.p(u, v, .02) for u, v in ((a, z0), (a + 22 / 12, z0), (a + 22 / 12, z1), (a, z1))]); h.box('mull', a - .06, a + .06, z0, z1, 0, .16)
        b.box('tint2', (23.9, S - 1, z0), (24.02, 68.1, z1))
    # the porch: two rows of square columns, the steps, the sign
    x0, x1 = LAND + .6, -.6; y0, y1 = S - 2, W - .4; lo, hi = 13.4, 21.6
    b.box('dark', (x0 + 1, S - 1.2, Q), (x1 - 1, S + .08, lo)); b.box('white', (x0, y0 + 1.5, lo), (x1, y1, lo + .7)); b.box('wall', (x0 + .2, y0 + 1.5, lo + .7), (x1 - .2, y1 - .2, hi - .2)); b.box('white', (x0, y0 + 1.5, hi - .5), (x1, y1, hi)); s = F.side(b, 's', 0, y1 - .2)
    s.box('black', -x1, -x0, lo + .7, lo + 2.1, 0, .25); s.box('screen', -x1 + .4, -x0 - .4, lo + 2.5, hi - .7, 0, .18); [b.box('mark', (x0 + 7, y0 + 3 + 1.8 * k, lo - .04), (x1 - 7, y0 + 4 + 1.8 * k, lo + .02)) for k in range(5)]
    for x in (x0 + 1.2, x0 + 4.6, x1 - 6.8, x1 - 1.2):
        for y in (y0 + 5, y1 - 1): b.box('white', (x - .55, y - .55, Q), (x + .55, y + .55, lo + .1))
    for k in range(14): b.box('stone', (x0 + 5.2, S - .5, Q + .32 * k), (x1 - 7.4, y1 - 1.6 - .68 * k, Q + .32 * (k + 1)))
    for x in (x1 - 5.8, x1 - 3.9): b.plate('steel', [(x, y1 - 1.6, Q + .1), (x, S, Q + 4.6), (x, S, Q + 5.5), (x, y1 - 1.6, Q + 1)], (1.5, 0, 0))


def town(b):
    """a working quay: lorries, crates, lamps; plant on the old roof's landward end."""
    import city as C
    rnd = random.Random(14); C.roof(b, X0 + 1.5, N + 3, 0, S - 3, ROOF, 9, (), 1.1); C.hut(b, 300, 33, ROOF, 4, 3.4, 2.8)
    for x, y, a in ((72, 4.0, 1), (131, 4.2, 1), (182, 3.9, -1), (286, 4.1, 1), (330, 3.6, 1), (343, 3.6, 1), (96, 70, -1), (172, 70.2, 1), (246, 69.8, -1), (327, 69.6, 1), (341, 69.6, 1)):          # lorries
        m = rnd.choice(('car2', 'car2', 'white', 'yellow', 'blue')); b.box(m, (x - 3.4, y - 1.2, Q + 1.0), (x + 2.2 * 1, y + 1.2, Q + 3.7)); b.box('dark', (x - 3.3, y - 1.0, Q + .25), (x + 4.3, y + 1.0, Q + 1.0)); b.box('car2', (x + 2.4, y - 1.1, Q + .6), (x + 4.4, y + 1.1, Q + 2.9)); b.box('carglass', (x + 3.3, y - 1.13, Q + 1.8), (x + 4.44, y + 1.13, Q + 2.6))
    for x, y in ((112, 5), (158, 4.6), (213, 5.2), (262, 4.8), (58, 69), (128, 69.6), (206, 69.4), (290, 69.8), (313, 5), (313, 69)):
        for _ in range(4): u, v = x + rnd.uniform(-3, 3), y + rnd.uniform(-1, 1); w, h = rnd.uniform(.9, 1.9), rnd.uniform(.7, 1.6); b.box(rnd.choice(('blue', 'green', 'white', 'brown', 'yellow')), (u - w / 2, v - .6, Q), (u + w / 2, v + .6, Q + h))
    for k in range(9): C.light(b, 46 + 33 * k, 2.2, Q, (0, 1), 8); C.light(b, 46 + 33 * k, W - 2.2, Q, (0, -1), 8)
    C.fence(b, (LAND + .5, .4), (-.5, .4), Q + .12, 'rail')
    g = F.side(b, 'e', X0, 0)                               # the wall on the land side: windows of the stairs and offices, pipes, grilles
    for k in range(9):
        for z in (12.0, 16.5, 20.4): g.box('tint' if (k * 3 + int(z)) % 4 else 'tint_warm', -N - 5.4 - 5.2 * k, -N - 2.2 - 5.2 * k, z, z + (2.4 if z < 20 else 1.2), -.2, .08); g.box('wall', -N - 5.7 - 5.2 * k, -N - 1.9 - 5.2 * k, z - .35, z - .05, 0, .3)
        if k % 3 == 1: b.tube('pipe', [(X0 - .25, N + 7.1 + 5.2 * k, Q), (X0 - .25, N + 7.1 + 5.2 * k, TOP - .6)], .16, 6)
    for k in range(4): g.box('louvre', -N - 10 - 12 * k, -N - 4 - 12 * k, 6.2, 9.4, -.1, .1)
    g.box('wall', -S + .2, -N - .2, 10.2, 10.8, 0, .35)
    for x0, x1 in ((-18, -10.5), (-8.5, -1)): C.bed(b, x0, 2.0, x1, 4.6, Q + .12, rnd, 2)
    C.bed(b, 106, 26.6, 115, 34, ROOF, rnd, 2)               # the planter at the head of the ramp, and one at the foot of every lamp
    for x in (20, 60, 118, 158, 196, 236, 274): C.bed(b, x - 2.6, 23.2, x + 2.6, 25.2, ROOF, rnd)
    for (z, x1), ys in zip(SLABS, (((6.5, 16), (19, 30), (39, 50), (53, 62.5)), ((6.5, 14), (18, 27), (42, 51), (55, 62.5)), ((6.5, 15), (54, 62.5)), ((42.5, 50), (54, 62.5)))):            # green along the edges of the terraces
        for y0, y1 in ys: C.bed(b, x1 - 2.0, y0, x1 - .7, y1, z, rnd)
    shops(F.side(b, 's', 0, 65.0), -92, -25, Q, rnd); shops(F.side(b, 's', 0, 67.0), -22.5, -3.5, Q, rnd)            # restaurants on the south quay
    for k in range(20):
        x, y = 6 + 4.3 * k, 69.6 + .9 * (k % 2); b.tube('steel', [(x, y, Q), (x, y, Q + 2.7)], .06, 4); b.lathe(('white', 'white', 'awn4', 'awn1')[k // 5], x, y, [(1.55, Q + 2.4), (.05, Q + 3.0)], 8); b.tube('brown', [(x, y, Q), (x, y, Q + .8)], [.1, .6], 8); [b.box('brown', (x + dx - .25, y + dy - .25, Q), (x + dx + .25, y + dy + .25, Q + .5)) for dx, dy in ((.9, 0), (-.9, 0))]
    for x0 in (4, 34, 64): C.bed(b, x0, 71.7, x0 + 24, 72.6, Q, rnd)


def build(look='grey', pose='port'):
    import bpy
    import city
    K.reset_scene(40); coll = bpy.data.collections.new('Ocean Terminal'); bpy.context.scene.collection.children.link(coll); b = Batch(); rnd, late = random.Random(21), random.Random(5)
    pier(b); wall(b, 'n', rnd, late); wall(b, 's', rnd, late); roof(b); terraces(b, late); drum(b, late); door(b, late); town(b)
    B.GREY = {'carglass': .10, 'smoke': .10, 'black': .09, 'dark': .05, 'screen': .07, **{n + k: g for n, g in (('pane2', .15), ('tint', .12), ('tint2', .17)) for k in ('', *('_' + q for q in looks.LIT))}}
    M = B.materials({**DAY, **city.MATS}, look); obs = b.write(M, coll)
    if look != 'grey': paint.dress(M, obs, coll, look, sys.modules[__name__])
    return coll


# twenty by four tiles, one of them land, in five pieces; the drum's two by two tiles are north of it
LOT, BASE, TALL = (-19.5, -43.0, 380.5, 77.0), 0.0, 45
PIECES = *((4 * k, 2, 4 * k + 4, 6) for k in range(5)), (1, 0, 3, 2)
PAGE = dict(title='海運大廈　線稿', note='高度由海面計；南面泊船位、正門位置同新翼南面係估計', box=(-26, 388, -50, 80, -3, 44), names={'north': '北面', 'west': '西面（向海）', 'top': '俯視（上邊係南，右邊出海）', 'south': '南面（天星碼頭嗰邊）', 'east': '東面（岸邊）'}, scale=6, dims=(
    ('top', (0, -4, 0), (381, -4, 0), '碼頭長 381 米', 20, 22), ('top', (-19, 79, 0), (307.2, 79, 0), '舊樓', 0, 20), ('top', (320, 79, 0), (368, 79, 0), '新翼 48 米', 0, 20), ('top', (385, 0, 0), (385, 74, 0), '74', -2, 0), ('top', (36, -48, 0), (4, -48, 0), '圓筒車道 直徑 36 米', 255, -2),
    ('north', (-23, 0, 0), (-23, 0, 24.2), '24 米', -42, 0), ('north', (147.1, 0, 41.5), (291.8, 0, 41.5), '鐵架 145 米，頂離海面 39 米', 0, -18), ('north', (372, 0, 0), (372, 0, 26), '26 米', 40, -60), ('west', (0, 11, 42), (0, 62.2, 42), '51 米', 0, -16), ('west', (0, 0, -1.5), (0, 74, -1.5), '74 米', 0, 14)))
VIEWS = {
    'north': ((0, -1, 0), 424, (181, 20, 16), (2400, 420)), 'south': ((0, 1, 0), 424, (181, 20, 16), (2400, 420)), 'west': ((1, 0, 0), 140, (181, 15, 17), (1400, 520)), 'east': ((-1, 0, 0), 140, (181, 15, 17), (1400, 520)), 'top': ((0, 0, 1), 424, (181, 15, 0), (2400, 800)),
    **{f'a_{n}': ((x * .62, y * .74, .50), 380, (181, 20, 10), (1900, 1000)) for n, x, y in (('nw', 1, -1), ('ne', -1, -1), ('sw', 1, 1), ('se', -1, 1))},
    'terrace': ((.72, -.52, .42), 110, (345, 30, 14), (1700, 1100)), 'ramp': ((-.25, -.80, .42), 130, (42, 10, 12), (1700, 1100)), 'porch': ((.30, .85, .28), 90, (8, 66, 13), (1700, 1100)), 'deck': ((-.30, -.62, .55), 150, (215, 32, 20), (1700, 1100)),
}

if __name__ == '__main__':
    B.views = lambda *a: {}
    B.run(build, 'terminal', 400, 120, 40, VIEWS, HERE)
