"""香城醫院: white-tiled ward wings round a tall entrance block, on a two-storey base, a courtyard behind. The layout is the game's own old picture's, whose lines ran at
different slants; here every wall is upright and square and every floor the same height.

python hospital.py [--look grey|day|night] [--out DIR] [--only view,view] [--samples 40] [--scale 1] [--save]

True to scale, in metres, on a lot of 120 x 120 (six tiles by six). Z up from the pavement, the front faces -Y. What was measured and what was chosen: README.md."""
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', 'shuntak'), os.path.join(HERE, '..', 'harbourcity'), os.path.join(HERE, '..', 'parks')]
import ferry as F
import city as C
import looks
import parks
import boat_kit as B
import boat_look as Y
import vehicle_kit as K
from mathutils import Vector as V
from ship_kit import Batch, Face

LX = LY = 120.0
POD, H = 8.6, 4.0                                            # the roof of the base (ground floor and a service floor); a ward floor
RIM = 1.5                                                    # the parapet over the top floor
FRONT, RIGHT, LEFT, BACK = 34.0, 104.0, 5.0, 115.0           # the base
#        x0    y0    x1     y1   floors
A = (5.0, 35.0, 27.0, 55.0, 6)                                # the left front wing
W = (5.0, 55.0, 42.0, 115.0, 7)                               # the long left block behind it
J = (42.0, 84.0, 58.0, 110.0, 7)
T = (33.0, 50.0, 62.0, 78.0, 8)                               # the tall entrance block with the name
E = (62.0, 56.0, 80.0, 84.0, 5)
R = (80.0, 35.0, 104.0, 82.0, 6)                              # the right front wing
G = (84.0, 82.0, 102.6, 95.0, 6)                              # the glazed stair and lift lobby between the right wings
N = (80.0, 95.0, 104.0, 115.0, 6)
I = (58.0, 104.0, 80.0, 115.0, 6)
AMB = (104.0, 64.0, 113.6, 84.0)                              # the ambulance porch
NAME, LATIN = '香城醫院', ('HEUNG SHING', 'HOSPITAL')

DAY = {'tile': ((.66, .65, .61), .55), 'tile2': ((.57, .56, .525), .6), 'seam': ((.40, .395, .37), .8), 'sill': ((.72, .71, .675), .6), 'inner': ((.10, .11, .11), .8), 'teal': ((.018, .115, .125), .12), 'teal2': ((.028, .155, .160), .14), 'mull': ((.13, .19, .19), .5), 'panel': ((.38, .385, .37), .7), 'deck': ((.215, .195, .165), .95),
       'flag': ((.52, .47, .395), .85), 'joint': ((.27, .24, .20), .9), 'steel': ((.30, .33, .33), .45), 'canopy': ((.10, .25, .26), .15), 'dark': ((.03, .032, .035), .8), 'red': ((.56, .022, .025), .5), 'black': ((.035, .037, .04), .5), 'white': ((.78, .78, .76), .5), 'yellow': ((.66, .43, .05), .6), 'road': ((.17, .17, .165), .9),
       'tyre': ((.02, .02, .02), .8), 'bench': ((.32, .17, .07), .6), 'iron': ((.03, .035, .035), .5), 'flower': ((.46, .045, .03), .8), 'flower2': ((.62, .22, .30), .8), 'hedge': ((.05, .13, .025), .9)}
DAY.update({f'{n}_{k}': DAY[n] for n in ('teal', 'teal2') for k in looks.LIT})
LAMPS = []


def sides(m, z=0.0):
    """the four walls of a mass seen from outside, with their lengths: front, right, back, left."""
    x0, y0, x1, y1 = m[:4]; return {'f': (Face(None, (x0, y0, z), (1, 0, 0), (0, -1, 0)), x1 - x0), 'r': (Face(None, (x1, y0, z), (0, 1, 0), (1, 0, 0)), y1 - y0), 'b': (Face(None, (x1, y1, z), (-1, 0, 0), (0, 1, 0)), x1 - x0), 'l': (Face(None, (x0, y1, z), (0, -1, 0), (-1, 0, 0)), y1 - y0)}


def tiles(f, u0, u1, z0, z1, d=0.0, a=2.0, v=1.3333):
    """the joints of the wall's big tiles."""
    for k in range(1, round((u1 - u0) / a)): u = u0 + (u1 - u0) * k / round((u1 - u0) / a); f.box('seam', u - .03, u + .03, z0, z1, d - .02, d + .012)
    for k in range(1, round((z1 - z0) / v)): z = z0 + (z1 - z0) * k / round((z1 - z0) / v); f.box('seam', u0, u1, z - .03, z + .03, d - .02, d + .012)


def wall(b, f, L, z0, floors, strips, late, lo=1.10, hi=2.95, h=H, pane=1.5, joints=True):
    """a wall of ward floors: solid bands, strips of window set back between them. strips: [(u0, u1)], the same on every floor, or a function of the floor."""
    f.b = b; top = z0 + floors * h; t = .38; U = .38 if abs(f.n.x) > .5 else 0                     # (the side walls stand between the front and the back)
    for k in range(floors + 1):
        a = z0 if k == 0 else z0 + (k - 1) * h + hi; c = z0 + k * h + lo if k < floors else top; s = strips(min(k, floors - 1)) if callable(strips) else strips
        f.box('tile', U, L - U, a, c, -t, 0)
        if joints: [f.box('seam', L * i / max(1, round(L / 2)) - .03, L * i / max(1, round(L / 2)) + .03, a, c, -.02, .012) for i in range(1, max(1, round(L / 2)))]; f.box('seam', 0, L, (a + c) / 2 - .03, (a + c) / 2 + .03, -.02, .012)
        if k == floors: break
        z = z0 + k * h; edge = [U] + [q for p in s for q in p] + [L - U]
        for u0, u1 in zip(edge[::2], edge[1::2]):
            if u1 - u0 > .01: f.box('tile', u0, u1, z + lo, z + hi, -t, 0); [f.box('seam', u0 + (u1 - u0) * i / max(1, round((u1 - u0) / 2)) - .03, u0 + (u1 - u0) * i / max(1, round((u1 - u0) / 2)) + .03, z + lo, z + hi, -.02, .012) for i in range(1, max(1, round((u1 - u0) / 2)))]
        for u0, u1 in s:
            n = max(1, round((u1 - u0) / pane)); on = looks.floor(late, n + 6)
            for i in range(n):
                a_, c_ = u0 + (u1 - u0) * i / n, u0 + (u1 - u0) * (i + 1) / n; m = 'teal2' if late.random() < .35 else 'teal'; f.box(f'{m}_{on[i]}' if on[i] else m, a_, c_, z + lo, z + hi, -t - .05, -t + .04)
                if i: f.box('mull', a_ - .06, a_ + .06, z + lo, z + hi, -t, -t + .13)
            f.box('mull', u0, u1, z + lo + .62, z + lo + .70, -t, -t + .11); f.box('sill', u0 - .12, u1 + .12, z + lo - .16, z + lo, -.1, .14)


def crown(b, m, z, rim=RIM, mat='deck', w=.55, bare=''):
    """a flat roof: gravel inside a parapet with its coping. bare: sides a higher block already closes."""
    x0, y0, x1, y1 = m[:4]; b.box(mat, (x0 + .2, y0 + .2, z - .6), (x1 - .2, y1 - .2, z + .05))
    for s, (f, L) in sides(m).items():
        if s in bare: continue
        f.b = b; e = w if s in 'lr' else 0; f.box('tile', e, L - e, z - .02, z + rim, -w, 0); tiles(f, 0, L, z, z + rim, 0, 2.0, rim); f.box('sill', e and e - .1, L - (e and e - .1), z + rim, z + rim + .16, -w - .1, .10)


def mass(b, m, strips, late, z0=POD, rim=RIM, bare='', **k):
    """a ward block: a dark core, its walls, its roof. strips: {side: spans}; a side left out has no windows, one given None is not seen at all."""
    x0, y0, x1, y1, n = m; top = z0 + n * H; b.box('inner', (x0 + .5, y0 + .5, z0 - .5), (x1 - .5, y1 - .5, top - .3))
    for s, (f, L) in sides(m).items():
        q = strips.get(s, [])
        if q is not None: wall(b, f, L, z0, n, q, late, **k)
    crown(b, m, top, rim, bare=bare); return top


def garden(b, x0, y0, x1, y1, z, rnd, ring=True):
    """a clipped hedge round a bed on a roof."""
    b.box('curb', (x0, y0, z), (x1, y1, z + .35)); b.box('soil', (x0 + .2, y0 + .2, z + .3), (x1 - .2, y1 - .2, z + .42))
    spots = [(x0 + .6 + k * 1.0, y) for k in range(int((x1 - x0 - .6))) for y in (y0 + .6, y1 - .6)] + [(x, y0 + .6 + k * 1.0) for k in range(int((y1 - y0 - .6))) for x in (x0 + .6, x1 - .6)]
    if not ring: spots = [(rnd.uniform(x0 + .5, x1 - .5), rnd.uniform(y0 + .5, y1 - .5)) for _ in range(round((x1 - x0) * (y1 - y0) / .9))]
    for x, y in spots: b.ball(rnd.choice(('leaf', 'leaf', 'leaf2', 'leaf3')), (x + rnd.uniform(-.12, .12), y + rnd.uniform(-.12, .12), z + .75), rnd.uniform(.48, .68), 7, 5, .85)


def base(b, late, rnd):
    """the two lowest floors: deep bays between broad piers, glass below and a grey panel above."""
    b.box('inner', (LEFT + 1, FRONT + 1, 0), (RIGHT - 1, BACK - 1, POD - .4)); m = (LEFT, FRONT, RIGHT, BACK)
    for s, (f, L) in sides(m).items():
        f.b = b; n = round(L / 5.8); q = L / n; U = 1.1 if s in 'lr' else 0
        for k in range(n + 1):
            if U and k in (0, n): continue
            u = min(max(k * q, .65), L - .65); f.box('tile', u - .65, u + .65, .5, 7.0, -1.1, 0); tiles(f, u - .65, u + .65, .5, 7.0, 0, 9, 1.3); f.box('tile2', u - .75, u + .75, 0, .5, -1.1, .08)
        f.box('tile', U, L - U, 7.0, POD, -1.1, 0); tiles(f, 0, L, 7.0, POD, 0, 2.0, .8); f.box('sill', U, L - U, 6.86, 7.0, -.9, .06)
        for k in range(n):
            a, c = k * q + .65, (k + 1) * q - .65; f.box('panel', a, c, 4.3, 7.0, -1.1, -.55); [f.box('seam', a, c, z - .04, z + .04, -.6, -.53) for z in (5.2, 6.1)]; f.box('sill', a, c, 4.1, 4.3, -.9, -.45)
            on = looks.floor(late, 8)
            for i in range(3): a_, c_ = a + (c - a) * i / 3, a + (c - a) * (i + 1) / 3; f.box('teal' + (f'_{on[i]}' if on[i] else '_warm' if s == 'f' else ''), a_, c_, .25, 4.1, -1.0, -.8); f.box('mull', a_ - .07, a_ + .07, .2, 4.1, -.85, -.68)
            f.box('mull', a, c, 2.9, 3.02, -.85, -.68); f.box('tile2', a, c, 0, .25, -1.0, -.5)
    b.box('deck', (LEFT + 1.1, FRONT + 1.1, POD - .5), (RIGHT - 1.1, BACK - 1.1, POD - .02))
    for s, a, c in (('f', 22.0, 28.5), ('f', 58.0, 75.0)):
        f, L = sides(m)[s]; f.b = b; f.box('tile', a, c, POD - .02, POD + 1.1, -.45, 0); f.box('sill', a, c, POD + 1.1, POD + 1.24, -.55, .1)


def entrance(b, late, rnd):
    """the porch before the tall block: a glass roof on a deep white frame, the emergency department's name on its face; the hall behind it as high as the base."""
    x0, x1, y0 = 34.0, 62.0, 25.5; b.box('tile', (x0, y0, 5.0), (x1, y0 + 1.0, 7.4)); f = Face(b, (x0, y0, 0), (1, 0, 0), (0, -1, 0)); tiles(f, 0, x1 - x0, 5.0, 7.4, 0, 2.0, 1.2); b.box('sill', (x0 - .12, y0 - .12, 7.4), (x1 + .12, y0 + 1.1, 7.56))
    for x in (x0, x1 - 1.0): b.box('tile', (x, y0 + 1, 5.0), (x + 1.0, FRONT, 7.4)); b.box('sill', (x - .1, y0 + 1, 7.4), (x + 1.1, FRONT, 7.56))
    for x in (x0 + .9, x0 + 9.6, x1 - 9.6, x1 - .9): b.box('tile', (x - .9, y0, 0), (x + .9, y0 + 1.6, 5.0)); b.box('tile2', (x - 1, y0 - .1, 0), (x + 1, y0 + 1.7, .5))
    z0, z1 = 7.6, 9.8; rise = lambda y: z0 + (z1 - z0) * (y - y0 - 1) / (FRONT + 5 - y0 - 1); b.poly('canopy', [(x0 + 1, y0 + 1, z0), (x1 - 1, y0 + 1, z0), (x1 - 1, FRONT + 5, z1), (x0 + 1, FRONT + 5, z1)])
    for k in range(10): x = x0 + 1 + (x1 - x0 - 2) * k / 9; b.tube('steel', [(x, y0 + 1, z0 + .05), (x, FRONT + 5, z1 + .05)], .13, 4)
    for k in range(5): y = y0 + 1 + (FRONT + 4 - y0) * k / 4; b.tube('steel', [(x0 + 1, y, rise(y) + .06), (x1 - 1, y, rise(y) + .06)], .11, 4)
    f = Face(b, (x0 + 1, FRONT - .1, 0), (1, 0, 0), (0, -1, 0)); L = x1 - x0 - 2
    for k in range(13): a = L * k / 13; f.box('teal_warm', a + .05, a + L / 13 - .05, .2, 4.9, 0, .06); f.box('mull', a - .06, a + .06, 0, 5.0, 0, .2)
    f.box('mull', 0, L, 3.0, 3.14, 0, .18); b.box('joint', (x0 + 2, y0 + 1.5, 0), (x1 - 2, FRONT - .3, .04))
    # the roof of the hall, in front of the tall block
    b.box('tile', (x0 - .5, FRONT + 5, POD - .1), (x1 + .5, FRONT + 5.6, POD + 1.5))


def tall(b, late, rnd):
    """the entrance block: blank tiled walls, one column of windows with its fins, the name over it."""
    x0, y0, x1, y1, n = T; top = POD + n * H; L = x1 - x0; c = L / 2 + .6; mid = lambda k: [(c - 5.2, c + 5.2)] if k < 5 else []
    b.box('inner', (x0 + .5, y0 + .5, POD - .5), (x1 - .5, y1 - .5, top - .3)); f = sides(T)
    wall(b, *f['f'], POD, n, mid, late); wall(b, *f['l'], POD, n, [(3, 6.4)], late); wall(b, *f['r'], POD, n, lambda k: [(3, 9)] if k > 5 else [], late); wall(b, *f['b'], POD, n, [(2, L - 2)], late); crown(b, T, top, 2.2)
    g = f['f'][0]; g.b = b
    for u in (c - 6.3, c + 5.9): g.box('tile', u, u + .4, POD, POD + 5 * H, 0, .7)
    for u in (5.1, 6.0): g.box('dark', u, u + .18, POD + 5, POD + 5 * H - 1, 0, .03)
    g.box('panel', c + 8.1, c + 9.7, POD + 2.5, POD + 5 * H - 1, 0, .05); [g.box('tile2', c + 8.1, c + 9.7, POD + 2.5 + .5 * k, POD + 2.7 + .5 * k, .05, .09) for k in range(31)]
    for u in (0, L - 1.3): g.box('tile', u, u + 1.3, POD, top + 2.2, 0, .5); g.box('sill', u - .1, u + 1.4, top + 2.2, top + 2.5, -.6, .6)
    C.chiller(b, x0 + 9, y0 + 8, top + .05, 4.6, 2.6, 1.9); C.chiller(b, x0 + 15, y0 + 8, top + .05, 4.6, 2.6, 1.9); C.hut(b, x0 + 21, y0 + 19, top, 9, 6, 3.4); C.tank(b, x0 + 6, y0 + 21, top, 1.5, 2.6); C.tank(b, x0 + 10, y0 + 21, top, 1.5, 2.6); C.pipes(b, [(x0 + 4, y0 + 13, top), (x0 + 22, y0 + 13, top)], 2); C.aerial(b, x0 + 25, y0 + 21, top + 3.5, 5)


def wards(b, late, rnd):
    """the wings and what stands on their roofs."""
    # the left front wing
    t = mass(b, A, {'f': [(1.6, 20.4)], 'r': [(1.6, 18.0)], 'l': [(2.0, 18.0)], 'b': None}, late, bare='b'); garden(b, 9, 38, 20, 46, t, rnd); C.chiller(b, 13, 51, t, 4.6, 2.6, 1.8); C.vent(b, 23, 41, t); C.vent(b, 23, 45, t)
    # the long block: a floor higher, the plant of the whole hospital on top
    t = mass(b, W, {'f': [(23.5, 35.5)], 'r': lambda k: [(4, 27)], 'l': [(3, 13), (17, 29), (33, 45), (48, 57)], 'b': [(2, 35)]}, late, rim=1.9)
    for k in range(9): b.box('tile', (6.0 + 1.25 * k, 54.1, t - 5.0), (6.5 + 1.25 * k, 56.2, t + 2.6))
    b.box('tile2', (5.6, 55.2, t - 5.2), (17.0, 56.4, t + 2.3))
    [C.chiller(b, 11 + 7.2 * i, 62 + 5 * j, t, 6.0, 3.6, 2.5) for i in range(2) for j in range(3)]; [C.chiller(b, 11 + 6.2 * i, 103 + 5.4 * j, t, 5.2, 3.6, 2.5) for i in range(4) for j in range(2)]
    C.hut(b, 31, 66, t, 11, 9, 3.6); C.hut(b, 14, 84, t, 10, 7, 3.2); [C.tank(b, 23 + 4 * k, 79, t, 1.6, 2.8) for k in range(2)]; C.pipes(b, [(21, 62, t), (24, 62, t), (24, 92, t), (34, 92, t)], 3); C.pipes(b, [(8, 78, t), (20, 78, t), (20, 98, t)], 2); C.duct(b, 27, 73, 29, 96, t); garden(b, 33, 76, 39, 94, t, rnd); [C.vent(b, 9 + 3 * k, 92, t) for k in range(4)]
    for x, y in ((28, 100), (30.5, 100)): b.tube('pipe', [(x, y, t), (x, y, t + 6.5)], .55, 12)
    # the block by the courtyard
    t = mass(b, J, {'f': [(2, 6.5), (9.5, 14)], 'r': [(2, 8), (11, 17), (19, 24.5)], 'b': [(2, 14)], 'l': None}, late, rim=2.2); garden(b, 45, 88, 55, 97, t, rnd); C.chiller(b, 49, 104, t, 4.6, 2.6, 2)
    # the low one beside the tall block
    t = mass(b, E, {'f': [(1.2, 17.0)], 'b': [(2, 16)], 'r': None, 'l': None}, late, bare='r'); [C.chiller(b, 66 + 5.2 * k, 61, t, 4.2, 2.6, 1.9) for k in range(3)]; garden(b, 64, 76, 78, 82, t, rnd, False); C.broadleaf(b, 68, 79, t + .3, 5.0, rnd); C.broadleaf(b, 74.5, 79, t + .3, 4.2, rnd); [b.box('flag', (64 + 3.5 * k, 67, t), (67.3 + 3.5 * k, 74, t + .08)) for k in range(4)]
    # the right front wing
    t = mass(b, R, {'f': [(2.0, 21.6)], 'r': [(2.0, 5.6), (8.0, 36.0), (39.5, 44.5)], 'l': [(2, 19), (52, 60)][:1], 'b': None}, late); garden(b, 84, 38.5, 97, 47.5, t, rnd); C.hut(b, 92, 57, t, 9, 7, 1.9); C.chiller(b, 92, 57, t + 2.1, 6, 4, 1.2); C.hut(b, 92, 73, t, 11, 7, 1.9); C.chiller(b, 92, 73, t + 2.1, 7.5, 4, 1.2); C.duct(b, 89, 62, 91, 68, t); C.pipes(b, [(96, 62, t), (96, 68, t)], 3); [C.vent(b, 84 + 2.2 * k, 52, t) for k in range(3)]
    f = sides(R)['r'][0]; f.b = b; f.box('sill', 7.4, 36.6, POD + 6 * H - .55, POD + 6 * H - .25, 0, 1.3)        # a long hood over the top floor
    # the glazed lobby
    x0, y0, x1, y1, n = G; t = POD + n * H - 1.2; b.box('inner', (x0, y0, POD), (x1 - 1, y1, t - .4)); f = Face(b, (x1, y0, 0), (0, 1, 0), (1, 0, 0))
    for k in range(n):
        z = POD + k * H; f.box('tile', 0, 13, z, z + .55, -.4, .28); f.box('sill', 0, 13, z + .55, z + .68, -.4, .36); on = looks.floor(late, 14)
        for i in range(8): u = 13 * i / 8; f.box('teal2' + (f'_{on[i]}' if on[i] else ''), u, u + 13 / 8, z + .6, z + H, -.3, -.05); f.box('mull', u - .07, u + .07, z + .6, z + H, -.1, .08)
        f.box('mull', 0, 13, z + 2.4, z + 2.52, -.1, .06)
    f.box('tile', 0, 13, t - .3, t + 1.3, -.5, .3); b.box('deck', (x0, y0, t - .2), (x1 - .3, y1, t)); C.chiller(b, 93, 88.5, t, 4.6, 2.6, 1.8)
    wall(b, Face(b, (x0, y1, 0), (0, -1, 0), (-1, 0, 0)), 13, POD, n, [(2, 11)], late)
    # the rear wings round the courtyard
    t = mass(b, N, {'r': [(2.2, 17.8)], 'b': [(2, 22)], 'l': [(11, 18)], 'f': None}, late); [C.chiller(b, 88 + 5.4 * i, 104 + 4.4 * j, t, 4.8, 3.2, 2.1) for i in range(2) for j in range(2)]; C.tank(b, 84, 100, t, 1.4, 2.4); C.pipes(b, [(83, 103, t), (83, 111, t), (86, 111, t)], 3)
    f = sides(N)['r'][0]; f.b = b; [f.box('tile', u, u + 1.45, t - 1, t + 3.2, -1.2, .06) for u in (-.05, 18.6)]; b.box('tile', (80.6, 95.1, t), (82.0, 104, t + 3.2))
    t = mass(b, I, {'f': [(2, 5), (7, 10), (12, 15), (17, 20)], 'b': [(2, 20)], 'l': None, 'r': None}, late, bare='r'); [C.chiller(b, 62.5 + 5.6 * k, 108.5, t, 4.4, 2.6, 1.8) for k in range(3)]; garden(b, 59.4, 112.2, 78.6, 113.6, t, rnd, False)
    # a glazed bridge over the courtyard, the garden below
    b.box('inner', (58, 92, POD + 2 * H + .3), (80, 95, POD + 3 * H)); b.box('tile', (58, 91.8, POD + 2 * H), (80, 95.2, POD + 2 * H + .5)); b.box('tile', (58, 91.7, POD + 3 * H - .1), (80, 95.3, POD + 3 * H + .4))
    f = Face(b, (58, 92, 0), (1, 0, 0), (0, -1, 0)); [(f.box('teal2' + ('_warm' if k % 3 == 0 else ''), 2 * k, 2 * k + 2, POD + 2 * H + .5, POD + 3 * H - .1, 0, .05), f.box('mull', 2 * k - .06, 2 * k + .06, POD + 2 * H + .5, POD + 3 * H, .05, .15)) for k in range(11)]
    b.box('flag', (58.3, 84.3, POD), (79.7, 103.7, POD + .06)); C.bed(b, 62, 97.5, 76, 101.5, POD, rnd); C.broadleaf(b, 66, 99.5, POD + .7, 6.5, rnd); C.broadleaf(b, 72, 99.5, POD + .7, 6, rnd)
    wall(b, Face(b, (80, 82, 0), (0, 1, 0), (-1, 0, 0)), .01, POD, 1, [], late, joints=False)


def terraces(b, rnd):
    """the roof of the base either side of the entrance block: beds, plant, a glass roof over the clinic."""
    z = POD; b.box('tile', (28.2, 47, z), (32.9, 54.4, z + .5)); b.poly('canopy', [(28.2, 46.8, z + .6), (33, 46.8, z + .6), (33, 54.6, z + 2.0), (28.2, 54.6, z + 2.0)]); b.box('canopy', (28.2, 54.5, z + .5), (33, 54.6, z + 2.0)); [b.tube('steel', [(28.2 + 1.2 * k, 46.8, z + .64), (28.2 + 1.2 * k, 54.6, z + 2.04)], .09, 4) for k in range(5)]
    [C.chiller(b, 29.4, 37.8 + 3.3 * k, z, 2.6, 2.4, 1.7) for k in range(2)]; garden(b, 32.0, 39.8, 36, 45, z, rnd, False); C.broadleaf(b, 34, 43, z + .3, 4.4, rnd); garden(b, 27.6, 34.9, 33.5, 36.4, z, rnd, False)
    garden(b, 64, 35.2, 79, 38, z, rnd, False); C.broadleaf(b, 77, 41.5, z, 4.6, rnd); garden(b, 74.6, 40, 79.2, 43, z, rnd, False); [C.chiller(b, 66 + 4.6 * k, 50, z, 3.6, 2.4, 1.7) for k in range(3)]; C.pipes(b, [(64, 46, z), (78, 46, z)], 2); garden(b, 64, 40.5, 71, 43.5, z, rnd)


def ambulance(b, x, y, z=0.0):
    """a van with a raised roof, its nose to +X."""
    P = [(0, .45), (5.9, .45), (5.9, 1.15), (5.0, 1.35), (4.25, 2.15), (3.8, 2.62), (0, 2.62)]; b.plate('white', [(x + u, y - 1.0, z + v) for u, v in P], (0, 2.0, 0)); b.box('red', (x - .01, y - 1.03, z + 1.0), (x + 4.9, y + 1.03, z + 1.25)); b.box('dark', (x + .0, y - 1.0, z + .3), (x + 5.8, y + 1.0, z + .46))
    b.plate('dark', [(x + 4.98, y - .88, z + 1.42), (x + 4.3, y - .88, z + 2.12), (x + 4.3, y + .88, z + 2.12), (x + 4.98, y + .88, z + 1.42)], (.06, 0, .05)); [b.box('dark', (x + 3.3, y + s * 1.0 - .03, z + 1.4), (x + 4.3, y + s * 1.0 + .03, z + 2.0)) for s in (-1, 1)]; b.box('blue', (x + 3.2, y - .6, z + 2.62), (x + 3.6, y + .6, z + 2.8))
    for u in (1.1, 4.7):
        for s in (-1, 1): b.tube('tyre', [(x + u, y + s * .78, z + .37), (x + u, y + s * 1.02, z + .37)], .37, 14); b.tube('steel', [(x + u, y + s * 1.02, z + .37), (x + u, y + s * 1.03, z + .37)], .2, 10)


def porch(b, late, rnd):
    """the ambulances' own way in, on the right: a roofed bay deep enough to drive under, a planted screen on top."""
    x0, y0, x1, y1 = AMB; b.box('road', (x0, y0 + 1.5, 0), (x1 + 5, y1 - 1.5, .05)); [b.box('yellow', (x0 + 1.2, y0 + 5 + 4.2 * k, .05), (x1 + 3.4, y0 + 5.15 + 4.2 * k, .07)) for k in range(4)]
    for y in (y0, y1 - 1.6): b.box('tile', (x0, y, 0), (x1, y + 1.6, 5.2)); tiles(Face(b, (x1, y, 0), (0, 1, 0), (1, 0, 0)), 0, 1.6, 0, 5.2, 0, 9, 1.33)
    tiles(Face(b, (x0, y0, 0), (1, 0, 0), (0, -1, 0)), 0, x1 - x0, 0, 7.6, 0, 2, 1.33); f = Face(b, (x1, y0, 0), (0, 1, 0), (1, 0, 0)); b.box('tile', (x0, y0, 5.2), (x1, y1, 7.6)); f.box('sill', -.1, y1 - y0 + .1, 7.6, 7.78, -.8, .12); tiles(f, 0, y1 - y0, 5.2, 7.6, 0, 2, 1.2); b.box('deck', (x0 + .2, y0 + .4, 7.6), (x1 - .7, y1 - .4, 7.66))
    f = Face(b, (x0, y0 + 1.6, 0), (0, 1, 0), (1, 0, 0)); [f.box('teal_warm', 2.8 * k + .1, 2.8 * k + 2.7, .2, 4.4, 0, .08) for k in range(6)]; [f.box('mull', 2.8 * k - .06, 2.8 * k + .06, 0, 5.2, 0, .2) for k in range(7)]
    for k in range(7): y = y0 + 1.2 + (y1 - y0 - 2.4) * k / 6; b.box('steel', (x0, y - .12, 9.4), (x1 - 1.2, y + .12, 9.65)); b.box('steel', (x1 - 1.5, y - .12, 7.6), (x1 - 1.2, y + .12, 9.5))
    b.box('steel', (x1 - 1.6, y0 + 1, 9.5), (x1 - 1.1, y1 - 1, 9.8)); garden(b, x0 + 1, y0 + 2, x1 - 2.4, y1 - 2, 7.6, rnd, False); ambulance(b, x1 - 3.6, y0 + 9.2)


def shelter(b, x0, x1, y):
    """a glass-roofed shelter with a bench."""
    n = 8; c = [(-1.5 + 3.0 * k / n, 2.75 + .55 * math.sin(math.pi * k / n)) for k in range(n + 1)]; b.mesh('canopy', [(x, y + u, z) for x in (x0, x1) for u, z in c], [(k, k + n + 1, k + n + 2, k + 1) for k in range(n)]); m = round((x1 - x0) / 2.2)
    for k in range(m + 1): x = x0 + (x1 - x0) * k / m; b.tube('steel', [(x, y + u, z + .03) for u, z in c], .07, 4)
    for s in (-1, 1): b.tube('steel', [(x0, y + s * 1.5, 2.75), (x1, y + s * 1.5, 2.75)], .09, 5); [b.tube('steel', [(x0 + (x1 - x0) * k / 2, y + s * 1.35, 0), (x0 + (x1 - x0) * k / 2, y + s * 1.35, 2.75)], .10, 6) for k in range(3)]
    b.box('bench', (x0 + 1, y + .6, .45), (x1 - 1, y + 1.0, .55)); [b.box('iron', (x - .05, y + .6, 0), (x + .05, y + 1.0, .45)) for x in (x0 + 1.4, x1 - 1.4)]


def lantern(b, x, y, h=5.6):
    LAMPS.append((x, y, h + .2)); b.tube('pole', [(x, y, 0), (x, y, .7)], [.26, .16], 8); b.tube('pole', [(x, y, .7), (x, y, h)], [.10, .07], 7); b.tube('lamp', [(x, y, h), (x, y, h + .55)], [.20, .30], 8); b.tube('pole', [(x, y, h + .55), (x, y, h + .75)], [.38, .08], 8)


def box_bed(b, x0, y0, x1, y1, rnd, h=0, dx=0.0):
    """a stone-edged bed, shrubs, and a tree h metres high."""
    b.box('tile2', (x0, y0, 0), (x1, y1, .6)); b.box('soil', (x0 + .35, y0 + .35, .5), (x1 - .35, y1 - .35, .66))
    for _ in range(round((x1 - x0) * (y1 - y0) / .85)): b.ball(rnd.choice(('leaf', 'leaf2', 'leaf2', 'leaf3')), (rnd.uniform(x0 + .7, x1 - .7), rnd.uniform(y0 + .7, y1 - .7), .92), rnd.uniform(.38, .62), 6, 4, .8)
    if h: C.broadleaf(b, (x0 + x1) / 2 + dx, (y0 + y1) / 2, .6, h, rnd)


def square(b, rnd):
    """the forecourt and the lane on the right: flagstones, beds, shelters, lamps, the name on a wall at the corner."""
    b.box('curb', (0, 0, -.8), (LX, LY, -.06)); b.box('flag', (.8, .8, -.8), (LX - .8, LY - .8, 0))
    for k in range(1, 48): u = 2.5 * k; b.box('joint', (u - .05, .8, -.05), (u + .05, FRONT if u < RIGHT else LY - .8, .006)) if u > .9 else None; b.box('joint', (.8 if u < FRONT else RIGHT, u - .05, -.05), (LX - .8, u + .05, .006))
    for x0, y0, w, d, h in ((3, 26, 5.5, 5, 7.6), (3, 15.5, 5, 4, 0), (15, 22, 6, 5, 7.8), (18.5, 11, 5, 4, 0), (29, 17.5, 6.5, 5.5, 8.0), (33, 7.5, 5, 4, 0), (45, 14.5, 5, 4, 6.2), (55, 7, 5, 4, 0), (66, 17, 6, 5, 7.6), (70, 3, 5, 3.6, 0), (84, 15, 6.5, 5.5, 8.2), (97, 22, 6.5, 5.5, 8.0), (109, 27, 5.5, 6, 7.6), (109, 46, 5.5, 6, 7.4), (109, 92, 5.5, 6, 7.8), (110, 106, 5, 6, 7.2)): box_bed(b, x0, y0, x0 + w, y0 + d, rnd, h)
    box_bed(b, 72, 9.6, 92, 13.6, rnd); box_bed(b, 77, 13.6, 82, 16, rnd, 5.6)
    b.box('tile', (74, 10.6, .5), (90, 11.5, 5.0)); f = Face(b, (74, 10.6, 0), (1, 0, 0), (0, -1, 0)); tiles(f, 0, 16, .6, 5.0, 0, 2, 1.1); b.box('sill', (73.85, 10.45, 5.0), (90.15, 11.65, 5.18))
    shelter(b, 17, 27, 29.4); shelter(b, 98, 106, 8.5)
    for x, y in ((9.5, 11), (11, 22.5), (27.5, 8), (42, 5), (53, 18), (64, 4.5), (80, 4), (94, 13), (107, 17.5), (116.5, 9), (116.8, 40), (116.8, 61), (116.8, 88), (116.8, 102)): lantern(b, x, y)
    for x, y in ((36.5, 15), (52, 12), (60, 21), (26, 14), (94, 19.5)): bench(b, x, y)
    for k in range(7): b.tube('steel', [(LX - 1.6, 66.5 + 2.4 * k, 0), (LX - 1.6, 66.5 + 2.4 * k, .9)], .12, 7) if not 2 < k < 5 else None


def bench(b, x, y):
    for v, z in ((0, .45), (.16, .45), (.32, .45), (.42, .68), (.46, .86)): b.box('bench', (x - 1, y + v - .06, z), (x + 1, y + v + .06, z + .05))
    for s in (-.8, .8): b.box('iron', (x + s - .04, y - .05, 0), (x + s + .04, y + .48, .45)); b.box('iron', (x + s - .04, y + .42, .45), (x + s + .04, y + .48, .9))


def blossom(f, b, u, v, r, mat='red', d=.05):
    """the town's flower as the hospital's badge: five petals round a cross."""
    for k in range(5):
        a = math.pi / 2 + k * math.pi * 2 / 5; c, s = math.cos(a), math.sin(a); pts = []
        for i in range(16): t = math.pi * 2 * i / 16; p, q = .56 + .44 * math.cos(t), .27 * math.sin(t) * (1 + .25 * math.cos(t)); pts.append((u + r * (p * c - q * s), v + r * (p * s + q * c)))
        f.plate(mat, pts, 0, d)
    f.box('tile', u - r * .09, u + r * .09, v - r * .26, v + r * .26, d, d + .03); f.box('tile', u - r * .26, u + r * .26, v - r * .09, v + r * .09, d, d + .031)


def signs(b, coll, mats):
    n = [0]
    def put(text, font, h, f, u, v, m, w=.03): n[0] += 1; K.letters(text, font, h, lambda a, c: f.p(u + a, v + c, .05), mats[m], coll, f'Sign {n[0]}', weight=w, solid=True)
    def name(h, f, u, v, gap=1.24, w=.012): [put(t, Y.ZH, h, f, u + (k - 1.5) * h * gap, v, 'black', w) for k, t in enumerate(NAME)]
    f = Face(b, (T[0], T[1], 0), (1, 0, 0), (0, -1, 0)); c = (T[2] - T[0]) / 2 + .6; z = POD + 5 * H
    name(3.1, f, c, z + 7.3); [put(t, looks.SANS, 1.45, f, c, z + 4.0 - 2.1 * k, 'black', 0) for k, t in enumerate(LATIN)]
    f = Face(b, (34, 25.5, 0), (1, 0, 0), (0, -1, 0)); put('急症室　ACCIDENT & EMERGENCY', Y.ZH, 1.25, f, 14, 6.2, 'red')
    f = Face(b, (AMB[2], AMB[1], 0), (0, 1, 0), (1, 0, 0)); put('救護車　AMBULANCE ONLY', Y.ZH, 1.15, f, 10, 6.4, 'red')
    f = Face(b, (74, 10.6, 0), (1, 0, 0), (0, -1, 0)); name(1.5, f, 9.6, 3.55, 1.35); put(' '.join(LATIN), looks.SANS, .78, f, 9.4, 1.6, 'black', 0)


def build(look='grey', pose='port'):
    import bpy
    K.reset_scene(40); coll = bpy.data.collections.new('Hospital'); bpy.context.scene.collection.children.link(coll); b = Batch(); rnd, late = random.Random(1937), random.Random(24); LAMPS.clear(); C.LAMPS.clear()
    square(b, rnd); base(b, late, rnd); entrance(b, late, rnd); wards(b, late, rnd); tall(b, late, rnd); terraces(b, rnd); porch(b, late, rnd)
    blossom(Face(b, (T[0], T[1], 0), (1, 0, 0), (0, -1, 0)), b, (T[2] - T[0]) / 2 + .6, POD + 5 * H + 11.6, 2.1); blossom(Face(b, (74, 10.6, 0), (1, 0, 0), (0, -1, 0)), b, 1.9, 3.0, 1.15)
    B.GREY = {'tile': .66, 'tile2': .58, 'seam': .44, 'sill': .72, 'inner': .2, 'mull': .30, 'panel': .46, 'deck': .36, 'flag': .54, 'joint': .36, 'steel': .36, 'canopy': .26, 'dark': .1, 'red': .22, 'black': .1, 'white': .74, 'yellow': .6, 'road': .3, 'tyre': .05, 'bench': .3, 'iron': .1, 'blue': .2, **{n: .14 if n.startswith('teal') else .17 for n in DAY if n.startswith('teal')}}
    M = B.materials({**parks.DAY, **DAY, **C.MATS}, look); signs(b, coll, M); obs = b.write(M, coll)
    if look != 'grey':
        import hospital_paint; hospital_paint.dress(M, obs, coll, look, sys.modules[__name__])
    return coll


ACROSS, WIDE, HIGH = 1024 * 4 / 6, 1024, 1024                       # the game's picture
LOT, BASE, TALL, PIECES = (0.0, 0.0, LX, LY), 0.0, 52, ((0, 0, 6, 6),)
PAGE = dict(title='香城醫院　線稿', note='一格地 20 米，成幅地 6 × 6 格；每層 4 米，每條邊都打直', box=(-4, 124, -4, 124, -2, 52), scale=9, names={'north': '正面', 'west': '右面（救護車入口）', 'south': '背面（估計）', 'east': '左面（估計）', 'top': '俯視（下邊係正面）'}, dims=[
    ('north', (-2, 0, 0), (-2, 0, POD + 8 * H + 2.5), '43 米', 52, 0), ('north', (121, 0, 0), (121, 0, POD + 6 * H + RIM), '34 米', -52, -60), ('top', (5, 32, 0), (104, 32, 0), '大樓 99 米', 0, 20), ('top', (2.5, 34, 0), (2.5, 115, 0), '81 米', 48, 0), ('top', (0, -2, 0), (120, -2, 0), '地 120 米', 0, 18)])
VIEWS = {**{f'g_{n}': ((x * .612, y * .612, .5), 152, (60, 60, 12), (1900, 1500)) for n, x, y in (('a', 1, -1), ('b', -1, -1))},
         'air': ((.12, -.80, .60), 130, (60, 56, 14), (1900, 1350)), 'door': ((.35, -.86, .36), 62, (50, 30, 14), (1700, 1250)), 'amb': ((.80, -.48, .36), 56, (104, 72, 12), (1700, 1250)), 'back': ((.55, .72, .55), 140, (58, 62, 12), (1900, 1400)), 'name': ((.25, -.92, .30), 34, (48, 50, 36), (1600, 1100))}

if __name__ == '__main__':
    B.views = lambda *a: {}; stage = K.stage
    def lowered(*a): st = stage(*a); st.objects['Floor'].location.z = -.85; return st
    K.stage = lowered
    B.REACH = 420; B.run(build, 'hospital', 120, 120, 50, VIEWS, HERE)
