"""大型寺廟 (after the Wong Tai Sin temple): a great hall with two orange roofs, a prayer court between tiled galleries, a gateway over a flight of steps, and the pavilions beside it.

python temple.py [--look grey|day|night] [--out DIR] [--only view,view] [--samples 40] [--scale 1] [--save]

True to scale, in metres, on a lot of 80 x 80 (four tiles each way). Z up from the forecourt; everything faces -Y. How it was measured: README.md."""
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
from ship_kit import Batch, Face, Roof

LX = LY = 80.0; CX = 30.0                                   # the lot; the line the hall, the court and the gate stand on
UP, HALL = 3.0, 3.9                                         # the court above the forecourt; the hall's own floor
FRONT, STEP0 = 28.0, 17.0                                   # the court's front wall; the foot of the steps
GY = 29.4                                                   # the gateway
NAMES = {'hall': '大雄寶殿', 'gate': ('納福', '香城福地', '呈祥'), 'round': '師道經', 'pair': ('勸善', '存心'), 'annex': '善緣堂', 'green': '香城福苑'}

DAY = {'stone': ((.56, .505, .42), .8), 'stone2': ((.45, .405, .34), .85), 'white': ((.66, .62, .54), .7), 'flag': ((.43, .375, .30), .8), 'flag2': ((.37, .325, .265), .8), 'joint': ((.17, .145, .115), .9), 'mat': ((.36, .255, .22), .85), 'gable': ((.27, .022, .016), .6), 'pot': ((.14, .17, .20), .5),
       'otile': ((.74, .295, .04), .45), 'oridge': ((.58, .20, .03), .45), 'gtile': ((.015, .24, .175), .4), 'gridge': ((.02, .17, .13), .45), 'btile': ((.33, .21, .06), .5), 'bridge2': ((.50, .33, .08), .4), 'red': ((.52, .025, .02), .5), 'fascia': ((.48, .03, .02), .5), 'soffit': ((.05, .09, .10), .8),
       'column': ((.50, .02, .018), .35), 'beam': ((.015, .16, .16), .5), 'blue': ((.02, .07, .26), .5), 'gold': ((.68, .42, .07), .35), 'lattice': ((.13, .035, .02), .6), 'dark': ((.03, .018, .014), .8), 'cream': ((.66, .58, .44), .75), 'sign': ((.36, .012, .014), .5), 'panel': ((.62, .57, .47), .7), 'carved': ((.10, .125, .11), .65),
       'bronze': ((.085, .075, .05), .45), 'relief': ((.20, .26, .215), .7), 'lamp_r': ((.72, .03, .02), .5), 'lamp_y': ((.82, .56, .05), .5), 'pad': ((.42, .02, .035), .6), 'water': ((.03, .075, .065), .08), 'rock': ((.33, .31, .28), .9), 'glass': ((.05, .075, .08), .1), 'mural': ((.55, .26, .05), .6), 'cloth': ((.80, .78, .72), .7), 'wire': ((.06, .06, .06), .6), 'plaster': ((.60, .55, .46), .8), 'deck': ((.40, .39, .37), .85), **{n: parks.DAY[n] for n in ('flower', 'flower2')}}
DAY.update({f'glass_{k}': DAY['glass'] for k in looks.LIT})
SEEN = set()                                                # where a post already stands, so that two runs of railing share their corner
LAMPS = []                                                  # and the garden's stone lamps
LANTERNS = []                                               # where the lanterns hang, for the night


class Mapped:
    """a batch that writes some materials under other names: the ship's roofs drawn with this temple's tiles and ridges."""
    def __init__(self, b, names): self.b, self.n = b, names
    def __getattr__(self, k):
        f = getattr(self.b, k)
        return f if k in ('m', 'soft', 'posts') else lambda mat, *a, **w: f(self.n.get(mat, mat), *a, **w)


# ── roofs ──
def beasts(b, mat, a, c, n, h=.32):
    """the little figures riding a ridge."""
    a, c = V(a), V(c)
    for k in range(n): p = a.lerp(c, (k + .5) / n); b.tube(mat, [p, p + V((0, 0, h))], [h * .42, h * .22], 5); b.ball(mat, p + V((0, 0, h * 1.1)), h * .26, 5, 4)


def ridge(b, mat, a, c, h=.55, w=.34, gourd=True, curl=.9):
    """the main ridge: a raised band, its two ends curling up, a gourd in the middle and dragons between."""
    a, c = V(a), V(c); d = (c - a).normalized(); L = (c - a).length; s = V((-d.y, d.x, 0)) * w / 2
    b.plate(mat, [a - s, c - s, c + s, a + s], V((0, 0, h))); b.plate('gold', [a - s * 1.35 + V((0, 0, h * .42)), c - s * 1.35 + V((0, 0, h * .42)), c + s * 1.35 + V((0, 0, h * .42)), a + s * 1.35 + V((0, 0, h * .42))], V((0, 0, h * .16)))
    for p, e in ((a, -d), (c, d)): b.tube(mat, [p - e * .5 + V((0, 0, h * .7)), p + e * .15 + V((0, 0, h + curl * .35)), p + e * .30 + V((0, 0, h + curl * .8)), p - e * .05 + V((0, 0, h + curl * 1.15))], [h * .5, h * .42, h * .26, .05], 6)
    if gourd:
        m = (a + c) / 2; b.lathe(mat, m.x, m.y, [(.30, m.z + h), (.34, m.z + h + .25), (.15, m.z + h + .5), (.25, m.z + h + .72), (.10, m.z + h + .95), (.16, m.z + h + 1.1), (.02, m.z + h + 1.5)], 8)
        for p, e in ((a, d), (c, -d)):                       # a dragon on each half
            q = [p + e * L * t + V((0, 0, h + .16 + .20 * abs(math.sin(t * 40)))) for t in [.10 + .30 * k / 12 for k in range(13)]]; b.tube(mat, q, [.07] + [.15] * 11 + [.2], 5)


def tiled(b, eave, top, z0, z1, mat='otile', rid='oridge', sag=.25, lift=.5, run=3.0, horn=(.55, .75), pitch=.54, sides=('front', 'back', 'left', 'right'), hips=('fl', 'fr', 'bl', 'br'), r=.14, steps=4):
    m = Mapped(b, {'gold': rid, 'red': 'fascia'}); q = Roof(m, eave, top, z0, z1, sag, lift, run, horn, pitch)
    for s in sides: q.side(s, mat=mat, eave_bulbs=False, steps=steps)
    for c in hips:
        q.hip(c, r, bell=False, bulbs=False); ex, ey = eave[0 if c[1] == 'l' else 2], eave[1 if c[0] == 'f' else 3]; tx, ty = top[0 if c[1] == 'l' else 2], top[1 if c[0] == 'f' else 3]
        f = lambda t: (ex + (tx - ex) * t, ey + (ty - ey) * t, q.z(t, 0) + .2)
        if (tx - ex) ** 2 + (ty - ey) ** 2 > 2: beasts(b, rid, f(.04), f(.42), 4, .30)
    return q


def xieshan(b, eave, z0, along='x', d1=.42, slope=.48, mat='otile', rid='oridge', inset=None, lift=.5, h=.5, gourd=True, pitch=.54, run=3.0, horn=(.55, .75), over=.55):
    """a hip-and-gable roof: hipped skirts all round, and from their top two slopes up to the ridge with a gable at each end. Returns the ridge's height."""
    x0, y0, x1, y1 = eave; half = ((y1 - y0) if along == 'x' else (x1 - x0)) / 2; a = half * d1; i = a * .9 if inset is None else inset
    mid = (x0 + i, y0 + a, x1 - i, y1 - a) if along == 'x' else (x0 + a, y0 + i, x1 - a, y1 - i); z1 = z0 + a * slope; z2 = z1 + (half - a) * slope * 1.5
    tiled(b, eave, mid, z0, z1, mat, rid, .2, lift, run, horn, pitch); m = Mapped(b, {'gold': rid, 'red': 'fascia'})
    def gable(at, lo, hi, c):
        """the wall under the ends of the two slopes, cut to their sagging line."""
        T = (.06, .25, .5, .75, 1); top = lambda t: max(z1 + .02, q.z(t, 9) - .22)
        return [[at(e + (c - e) * t, z1), at(e + (c - e) * w, z1), at(e + (c - e) * w, top(w)), at(e + (c - e) * t, top(t))][::1 if e == lo else -1] for e in (lo, hi) for t, w in zip(T, T[1:])]
    if along == 'x':
        c = (y0 + y1) / 2; e = (mid[0] - over, mid[1], mid[2] + over, mid[3]); q = Roof(m, e, (e[0], c, e[2], c), z1, z2, .2, 0, 1, (0, 0), pitch); [q.side(s, mat=mat, eave_bulbs=False, steps=4) for s in ('front', 'back')]
        for x, s in ((mid[0], -1), (mid[2], 1)):
            [b.plate('gable', p, (-s * .2, 0, 0)) for p in gable(lambda u, z: (x, u, z), mid[1], mid[3], c)]; b.plate('gold', [(x + s * .05, c - .8, z1 + (z2 - z1) * .38), (x + s * .05, c + .8, z1 + (z2 - z1) * .38), (x + s * .05, c, z1 + (z2 - z1) * .74)], (-s * .1, 0, 0))
            for ya in (mid[1], mid[3]): b.tube(rid, [(x + s * over * .9, ya + (c - ya) * t, q.z(t, 9) + .12) for t in (0, .2, .4, .6, .8, 1)], .15, 6)
        ridge(b, rid, (e[0], c, z2 - .1), (e[2], c, z2 - .1), h, .34, gourd)
    else:
        c = (x0 + x1) / 2; e = (mid[0], mid[1] - over, mid[2], mid[3] + over); q = Roof(m, e, (c, e[1], c, e[3]), z1, z2, .2, 0, 1, (0, 0), pitch); [q.side(s, mat=mat, eave_bulbs=False, steps=4) for s in ('left', 'right')]
        for y, s in ((mid[1], -1), (mid[3], 1)):
            [b.plate('gable', p, (0, -s * .2, 0)) for p in gable(lambda u, z: (u, y, z), mid[0], mid[2], c)]
            for xa in (mid[0], mid[2]): b.tube(rid, [(xa + (c - xa) * t, y + s * over * .9, q.z(t, 9) + .12) for t in (0, .2, .4, .6, .8, 1)], .15, 6)
        ridge(b, rid, (c, e[1], z2 - .1), (c, e[3], z2 - .1), h, .34, gourd)
    return z2 + h


def under(b, wall, eave, z0, z1, gap=1.25):
    """the painted beam and the bracket sets between a wall's line and the eaves over it."""
    x0, y0, x1, y1 = wall; out = min(wall[0] - eave[0], wall[1] - eave[1]); h = z1 - z0
    for o, n, L, r in (((x0, y0), (0, -1), x1 - x0, (1, 0)), ((x1, y1), (0, 1), x1 - x0, (-1, 0)), ((x0, y1), (-1, 0), y1 - y0, (0, -1)), ((x1, y0), (1, 0), y1 - y0, (0, 1))):
        w = Face(b, (*o, 0), (*r, 0), (*n, 0)); w.box('beam', -.15, L + .15, z0, z0 + h * .42, -.25, .12); w.box('blue', -.1, L + .1, z0 + h * .42, z1, -.25, .02); m = max(1, round(L / 2.4))
        for k in range(m): u = L * (k + .5) / m; w.box('gold', u - L / m * .30, u + L / m * .30, z0 + h * .12, z0 + h * .31, .1, .15); w.box('blue', u - L / m * .46, u - L / m * .36, z0 + h * .08, z0 + h * .35, .1, .14); w.box('blue', u + L / m * .36, u + L / m * .46, z0 + h * .08, z0 + h * .35, .1, .14)
        m = max(2, round(L / gap))
        for k in range(m + 1):
            u = L * k / m
            for j, (e, c) in enumerate(((.30, 'beam'), (.55, 'gold'), (.80, 'beam'))): zz = z0 + h * (.46 + .18 * j); w.box(c, u - .10 - .09 * j, u + .10 + .09 * j, zz, zz + h * .15, 0, out * e)


# ── the parts that come again and again ──
def once(*p):
    k = tuple(round(v, 1) for v in p); new = k not in SEEN; SEEN.add(k); return new


def post(b, x, y, z0, z1, r=.28, mat='column', foot='stone'):
    if not once(x, y, z0, 9): return
    b.tube(foot, [(x, y, z0), (x, y, z0 + .28)], [r * 1.5, r * 1.25], 10); b.tube(mat, [(x, y, z0 + .28), (x, y, z1)], r, 12)
    if mat == 'column': b.tube('gold', [(x, y, z1 - .9), (x, y, z1 - .55)], r * 1.05, 12)


def balustrade(b, pts, z, mat='white', h=1.05, gap=1.7, knob=True):
    """a carved stone balustrade: posts with a bud on each, a rail and a pierced panel between."""
    for a, c in zip(pts, pts[1:]):
        a, c = (V(p) if len(p) == 3 else V((*p, z)) for p in (a, c)); L = (c - a).length; n = max(1, round(L / gap)); d = (c - a) / n; s = V((-d.y, d.x, 0)).normalized()
        for k in range(n + 1):
            p = a + d * k
            if not once(*p): continue
            b.tube(mat, [p, p + V((0, 0, h + .12))], .16, 4)
            if knob: b.ball(mat, p + V((0, 0, h + .26)), .17, 6, 5, 1.25)
        for k in range(n):
            p, q = a + d * (k + .07), a + d * (k + .93)
            for z0, z1, t in ((0, .16, .11), (.24, .66, .06), (.80, .96, .10)): b.plate(mat, [p + s * t + V((0, 0, z0)), q + s * t + V((0, 0, z0)), q + s * t + V((0, 0, z1)), p + s * t + V((0, 0, z1))], -s * 2 * t)
            for t in (.25, .5, .75): m = p.lerp(q, t); b.tube(mat, [m + V((0, 0, .6)), m + V((0, 0, .82))], .07, 5)


def steps(b, x0, x1, y0, z0, y1, z1, mat='stone', rise=.16):
    """a flight up from (y0, z0) to (y1, z1)."""
    n = max(1, round((z1 - z0) / rise))
    for k in range(n): a = y0 + (y1 - y0) * k / n; b.box(mat, (x0, a, z0 + (z1 - z0) * k / n - (.3 if k == 0 else 0)), (x1, y1, z0 + (z1 - z0) * (k + 1) / n)); b.box('joint', (x0 + .01, a - .012, z0 + (z1 - z0) * (k + 1) / n - .07), (x1 - .01, a, z0 + (z1 - z0) * (k + 1) / n - .035))


def paved(b, x0, y0, x1, y1, z, t, mat='flag', gap=2.0):
    """a paved floor with its joints."""
    b.box(mat, (x0, y0, z - t), (x1, y1, z))
    for k in range(1, round((x1 - x0) / gap)): x = x0 + k * (x1 - x0) / round((x1 - x0) / gap); b.box('joint', (x - .055, y0 + .05, z - .05), (x + .055, y1 - .05, z + .006))
    for k in range(1, round((y1 - y0) / gap)): y = y0 + k * (y1 - y0) / round((y1 - y0) / gap); b.box('joint', (x0 + .05, y - .055, z - .05), (x1 - .05, y + .055, z + .006))


def lattice(b, w, u0, u1, z0, z1, d=0.0, leaves=4):
    """a row of lattice doors."""
    w.box('dark', u0, u1, z0, z1, d - .15, d); n = leaves; s = (u1 - u0) / n
    for k in range(n + 1): u = u0 + s * k; w.box('lattice', u - .07, u + .07, z0, z1, d, d + .08)
    for v in (z0 + .05, z0 + (z1 - z0) * .32, z1 - .08): w.box('lattice', u0, u1, v - .07, v + .07, d, d + .07)
    w.box('lattice', u0, u1, z0, z0 + (z1 - z0) * .30, d, d + .04)
    for k in range(n):
        for j in (1, 2): u = u0 + s * (k + j / 3); w.box('gold', u - .025, u + .025, z0 + (z1 - z0) * .34, z1 - .12, d, d + .05)


def lantern(b, x, y, z, r=.42, mat='lamp_r'):
    LANTERNS.append((x, y, z)); b.ball(mat, (x, y, z), r, 10, 7, .84); b.tube('gold', [(x, y, z + r * .74), (x, y, z + r * .98)], r * .34, 8); b.tube('gold', [(x, y, z - r * .95), (x, y, z - r * .72)], r * .30, 8); b.tube('lamp_y', [(x, y, z - r * 1.9), (x, y, z - r * .95)], [.03, .07], 5)


def burner(b, x, y, z, k=1.0):
    """a bronze furnace for joss paper: eight sides, a mouth, a roof and a second little one over it."""
    b.lathe('bronze', x, y, [(1.15 * k, z), (1.15 * k, z + .35), (.85 * k, z + .45), (.85 * k, z + 1.75 * k)], 8); b.lathe('bronze', x, y, [(1.55 * k, z + 1.7 * k), (1.5 * k, z + 1.85 * k), (.75 * k, z + 2.35 * k), (.55 * k, z + 2.4 * k), (.55 * k, z + 2.8 * k), (.85 * k, z + 2.8 * k), (.25 * k, z + 3.3 * k), (.12 * k, z + 3.7 * k)], 8)
    b.box('dark', (x - .32 * k, y - .9 * k, z + .7), (x + .32 * k, y - .7 * k, z + 1.35 * k))


def crane(b, x, y, z, s):
    """a bronze crane on a tortoise's back, on a carved block."""
    b.box('carved', (x - .85, y - .6, z), (x + .85, y + .6, z + .25)); b.box('carved', (x - .7, y - .48, z + .25), (x + .7, y + .48, z + .8)); b.box('carved', (x - .85, y - .6, z + .8), (x + .85, y + .6, z + .95)); z += .95
    b.ball('bronze', (x, y, z + .2), .55, 9, 6, .6); b.tube('bronze', [(x + s * .4, y - .05, z + .25), (x + s * .75, y - .1, z + .55)], [.16, .12], 6); b.tube('bronze', [(x, y, z + .4), (x, y, z + 1.0)], .05, 5); b.ball('bronze', (x, y, z + 1.15), .28, 8, 6, .9)
    b.tube('bronze', [(x + s * .15, y, z + 1.3), (x + s * .32, y - .05, z + 1.6), (x + s * .22, y - .05, z + 1.95), (x + s * .5, y - .1, z + 2.0)], [.10, .07, .07, .03], 6)
    for e in (-1, 1): b.plate('bronze', [(x - s * .1, y + e * .15, z + 1.2), (x + s * .15, y + e * .2, z + 1.3), (x - s * .1, y + e * .95, z + 2.15), (x - s * .45, y + e * .75, z + 1.9), (x - s * .5, y + e * .4, z + 1.5)], (0, 0, .06))


def lion(b, x, y, z, s=1, k=1.0, mat='carved'):
    b.box(mat, (x - .55 * k, y - .8 * k, z), (x + .55 * k, y + .8 * k, z + .8 * k)); z += .8 * k
    b.ball(mat, (x, y + .25 * k, z + .45 * k), .45 * k, 8, 6, 1.0); b.ball(mat, (x, y - .2 * k, z + .75 * k), .40 * k, 8, 6, 1.15); b.ball(mat, (x, y - .35 * k, z + 1.3 * k), .42 * k, 8, 6, .95)
    for e in (-1, 1): b.tube(mat, [(x + e * .22 * k, y - .45 * k, z), (x + e * .2 * k, y - .4 * k, z + .8 * k)], .12 * k, 5)


def lamp(b, x, y, z):
    """a stone garden lamp: a post, a lit chamber, a little roof."""
    LAMPS.append((x, y, z + 1.75)); b.box('carved', (x - .28, y - .28, z), (x + .28, y + .28, z + .2)); b.tube('carved', [(x, y, z + .2), (x, y, z + 1.4)], .13, 8); b.box('carved', (x - .30, y - .30, z + 1.4), (x + .30, y + .30, z + 1.52)); b.box('lamp', (x - .21, y - .21, z + 1.52), (x + .21, y + .21, z + 1.95)); b.lathe('carved', x, y, [(.46, z + 1.95), (.40, z + 2.05), (.10, z + 2.35), (.03, z + 2.55)], 4)


def potted(b, x, y, z, rnd):
    """a clipped shrub in a glazed pot."""
    b.lathe('pot', x, y, [(.34, z), (.48, z + .35), (.50, z + .62), (.42, z + .66)], 10); [b.ball(m, (x + rnd.uniform(-.2, .2), y + rnd.uniform(-.2, .2), z + h), r, 7, 5) for m, h, r in (('leaf3', .9, .46), ('leaf', 1.2, .44), ('leaf2', 1.55, .32))]


def rockery(b, x, y, z, rnd, n=7, r=1.0):
    for _ in range(n): q = rnd.uniform(.4, 1) * r; b.ball('rock', (x + rnd.uniform(-1, 1) * r * 1.6, y + rnd.uniform(-1, 1) * r * 1.2, z + q * .5), q, 6, 4, rnd.uniform(.9, 1.7))


def parasol(b, x, y, z, r=1.5): b.tube('wire', [(x, y, z), (x, y, z + 2.4)], .04, 5); b.lathe('cloth', x, y, [(r, z + 2.2), (r * .5, z + 2.55), (.05, z + 2.8)], 8)


# ── the temple ──
def hall(b):
    """the great hall: a red colonnade on every side, two roofs, the upper one hip-and-gable."""
    ex, col, inner = (15.0, 56.8, 45.0, 77.8), (17.3, 59.1, 42.7, 75.5), (20.6, 62.4, 39.4, 75.3); z = HALL
    paved(b, 15.9, 57.6, 44.1, 77.2, z, z, 'stone', 1.6); steps(b, 22.6, 37.4, 55.2, UP, 57.7, z, rise=.15); balustrade(b, [(22.4, 57.8), (16.1, 57.8), (16.1, 77.0)], z); balustrade(b, [(37.6, 57.8), (43.9, 57.8), (43.9, 77.0)], z)
    b.plate('relief', [(28.6, 55.15, UP + .1), (31.4, 55.15, UP + .1), (31.4, 57.6, z + .08), (28.6, 57.6, z + .08)], (0, 0, -.1)); eave, beam = 11.0, 9.3
    xs = [col[0], 22.0, 26.7, 33.3, 38.0, col[2]]; ys = [col[1], 63.2, 67.3, 71.4, col[3]]
    for x in xs:
        for y in (ys[0], ys[-1]): post(b, x, y, z, beam + .2, .32)
    for y in ys[1:-1]: [post(b, x, y, z, beam + .2, .32) for x in (xs[0], xs[-1])]
    under(b, col, ex, beam, eave)
    for a, c in zip(xs, xs[1:]):                            # gilt fretwork under the beam
        for s, x in ((1, a), (-1, c)): b.plate('gold', [(x + s * .3, 59.08, beam), (x + s * 1.3, 59.08, beam), (x + s * .3, 59.08, beam - .75)], (0, .08, 0))
    b.box('dark', (inner[0], inner[1] + .2, z), (inner[2], inner[3], eave)); w = Face(b, (inner[0], inner[1], 0), (1, 0, 0), (0, -1, 0))
    for a, c in zip(xs[1:-1], xs[2:-1]): lattice(b, w, a - inner[0] + .2, c - inner[0] - .2, z + .05, beam - .8, 0, 6 if c - a > 5 else 4)
    for x in xs[1:-1]: post(b, x, inner[1], z, beam + .4, .30)
    for s, x in ((-1, inner[0]), (1, inner[2])):
        w = Face(b, (x, inner[1 if s > 0 else 3], 0), (0, s, 0), (s, 0, 0)); [w.box('cream', u0, u1, z, eave - 1.5, -.1, .05) for u0, u1 in ((0, 12.9),)]
        for k in range(3): lattice(b, w, 1.2 + 3.9 * k, 4.1 + 3.9 * k, z + 1.3, beam - 1.2, .05, 4)
    top = (20.2, 62.0, 39.8, 72.6); tiled(b, ex, top, eave, 13.7, lift=.75, run=4.5, horn=(.8, 1.0), pitch=.62); uw = (21.0, 62.8, 39.0, 71.8); ue = (17.6, 59.4, 42.4, 75.2); uz = 15.9
    b.box('beam', (uw[0], uw[1], 13.0), (uw[2], uw[3], uz + .8)); b.box('oridge', (uw[0] - .5, uw[1] - .5, 13.5), (uw[2] + .5, uw[3] + .5, 13.95)); under(b, uw, (18.6, 60.4, 41.4, 74.2), 14.0, uz, 1.15)
    for x in (21.0, 25.4, 34.6, 39.0): b.tube('column', [(x, uw[1] - .1, 13.9), (x, uw[1] - .1, 14.9)], .24, 8)
    return xieshan(b, ue, uz, 'x', .44, .50, inset=3.0, lift=.8, run=4.5, horn=(.8, 1.05), h=.7, pitch=.62, over=.7)


def gallery(b, s, rnd):
    """the long gallery down one side of the court: carved stone columns to the court, a wall behind."""
    x = CX + s * 11.9; e = (x - 2.45, 33.4, x + 2.45, 57.2); z = UP; ez = z + 3.7; inn, out = CX + s * 10.1, CX + s * 13.5
    b.box('stone', (x - 1.9, 31, 0), (x + 1.9, 57.0, z + .15)); n = 8
    for k in range(n + 1): y = 33.8 + 22.6 * k / n; post(b, inn, y, z + .1, ez - .3, .30, 'carved')
    b.box('beam', (inn - .16, 33, ez - .55), (inn + .16, 57, ez + .05)); b.box('blue', (inn - .18, 33, ez - .36), (inn + .18, 57, ez - .20))
    for k in range(n): y = 33.8 + 22.6 * (k + .5) / n; b.box('gold', (inn - .20, y - .8, ez - .34), (inn + .20, y + .8, ez - .22))
    b.box('plaster', (out - .15, 31, 0 if s < 0 else z), (out + .15, 57, ez + .3))
    for k in range(n): y = 33.8 + 22.6 * (k + .5) / n; w = Face(b, (out + s * .15, y + s * -1.0, 0), (0, s, 0), (s, 0, 0)); lattice(b, w, 0, 2.0, z + 1.1, z + 2.7, 0, 4); w = Face(b, (out - s * .15, y + s * 1.0, 0), (0, -s, 0), (-s, 0, 0)); w.box('mural', 0, 2.0, z + .7, z + 2.8, 0, .05)
    m = Mapped(b, {'gold': 'oridge', 'red': 'fascia'}); q = Roof(m, e, (x, e[1], x, e[3]), ez, ez + 1.75, .2, 0, 1, (0, 0), .54); [q.side(k, mat='otile', eave_bulbs=False, steps=4) for k in ('left', 'right')]; ridge(b, 'oridge', (x, e[1], ez + 1.65), (x, e[3], ez + 1.65), .32, .28, False, .3)


def shrine(b, s, coll, mats):
    """the two-roofed pavilion at the front end of a gallery, a guardian in relief on its face."""
    x, y, z = CX + s * 12.2, 30.9, UP; h = 2.35; b.box('stone', (x - 2.8, y - 2.9, 0), (x + 2.8, y + 2.8, z + .25)); b.box('plaster', (x - h + .4, y - h + .4, z), (x + h - .4, y + h - .4, z + 6.3))
    for a in (-1, 1): [post(b, x + a * h, y + c * h, z + .2, z + 3.5, .28, 'carved') for c in (-1, 1)]
    w = Face(b, (x, y - h + .4, 0), (1, 0, 0), (0, -1, 0)); w.box('beam', -1.75, 1.75, z + .6, z + 3.5, 0, .05); w.box('mural', -1.5, 1.5, z + .75, z + 3.3, .05, .12)
    P = lambda m, pts, d0, d1: w.plate(m, [(u, z + .8 + v) for u, v in pts], d0, d1); R = lambda m, pts, r, d: w.rod(m, [(u, z + .8 + v) for u, v in pts], r, d)
    P('blue', [(-.85, .0), (.85, .0), (1.0, .9), (.62, 1.55), (-.62, 1.55), (-1.0, .9)], .12, .24); P('red', [(-.55, .05), (.55, .05), (.42, 1.45), (-.42, 1.45)], .24, .33); P('beam', [(-.20, .05), (.20, .05), (.26, .75), (-.26, .75)], .33, .38)        # a door guardian in high relief: robe, breastplate, belt, crown, halberd
    for v in (.35, .75, 1.15): P('gold', [(-.50, v), (.50, v), (.48, v + .09), (-.48, v + .09)], .33, .40)
    for e in (-1, 1): R('blue', [(e * .5, 1.45), (e * .95, 1.1), (e * .62, .85)], .17, .30); R('gold', [(e * .30, .02), (e * .42, .12)], .14, .30); P('red', [(e * .85, 1.35), (e * 1.3, 1.7), (e * 1.15, 1.1), (e * 1.4, .7), (e * .95, .8)], .12, .18)
    w.b.ball('panel', w.p(0, z + 2.52, .30), .25, 9, 7, 1.15); P('dark', [(-.16, 1.66), (.16, 1.66), (0, 1.25)], .36, .48); P('gold', [(-.34, 1.95), (.34, 1.95), (.44, 2.2), (.16, 2.16), (0, 2.42), (-.16, 2.16), (-.44, 2.2)], .24, .40); R('gold', [(-s * 1.12, .0), (-s * 1.12, 2.35)], .045, .28); P('gold', [(-s * 1.12 - .2, 2.0), (-s * 1.12 + .2, 2.0), (-s * 1.12, 2.5)], .24, .30)
    e = (x - 3.15, y - 3.15, x + 3.15, y + 3.15); under(b, (x - h, y - h, x + h, y + h), e, z + 3.3, z + 4.15, 1.1); tiled(b, e, (x - 1.9, y - 1.9, x + 1.9, y + 1.9), z + 4.15, z + 4.95, lift=.5, run=1.8, horn=(.45, .7))
    for w in (Face(b, (x, y - 1.95, 0), (1, 0, 0), (0, -1, 0)), Face(b, (x + s * 1.95, y, 0), (0, s, 0), (s, 0, 0))): w.box('panel', -1.45, 1.45, z + 5.1, z + 5.95, -.05, .04); w.box('red', -1.95, -1.45, z + 5.0, z + 6.0, -.05, .06); w.box('red', 1.45, 1.95, z + 5.0, z + 6.0, -.05, .06)
    e2 = (x - 2.9, y - 2.9, x + 2.9, y + 2.9); under(b, (x - 1.9, y - 1.9, x + 1.9, y + 1.9), e2, z + 5.95, z + 6.7, 1.0); xieshan(b, e2, z + 6.7, 'x', .5, .5, lift=.5, run=1.8, horn=(.45, .7), h=.35, gourd=False, over=.3)
    sign(NAMES['pair'][s > 0], .62, (x, y - 1.99, z + 5.53), (1, 0, 0), (0, -1, 0), 'gold', coll, mats)


def gateway(b, coll, mats):
    """the gateway: four granite piers, three openings, blue and gold beams, and seven roofs stepping up to the middle."""
    z = UP; xs = [CX - 8.9, CX - 3.35, CX + 3.35, CX + 8.9]; y = GY
    for x in xs: b.box('stone2', (x - .85, y - .75, z - .2), (x + .85, y + .75, z + .45)); b.box('stone', (x - .62, y - .55, z + .45), (x + .62, y + .55, z + 6.3)); [b.box('gold', (x - .2, y - e * .56 - .02, z + 1.6 + .62 * k), (x + .2, y - e * .56 + .02, z + 2.0 + .62 * k)) for e in (1,) for k in range(6)]

    def bay(x0, x1, lift, name):
        m = (x0 + x1) / 2; w = Face(b, (m, y, 0), (1, 0, 0), (0, -1, 0)); h = (x1 - x0) / 2; zb = z + 4.5
        for d0, d1 in ((-.40, .40),):
            w.box('beam', -h, h, zb, zb + .62, d0, d1); w.box('red', -h, h, zb + .62, zb + 1.12, d0 + .1, d1 - .1); w.box('beam', -h, h, zb + 1.12, zb + 1.75, d0, d1)
            for e, dd in ((1, .40), (-1, -.40)):
                for v in (zb, zb + 1.13): w.box('blue', -h * .62, h * .62, v + .10, v + .52, dd, dd + e * .04); w.box('gold', -h * .42, h * .42, v + .2, v + .42, dd, dd + e * .07)
                n = max(3, round(h * 1.6))
                for k in range(n): u = -h + 2 * h * (k + .5) / n; w.box('gold', u - h / n * .7, u + h / n * .7, zb + .68, zb + 1.06, dd - e * .1, dd - e * .04)
        for a in (-1, 1): w.plate('gold', [(a * h, zb), (a * (h - 1.1), zb), (a * h, zb - .7)], -.1, .1)
        q = h - .75; top = zb + 1.75 + lift; w.box('beam', -q, q, zb + 1.7, top + .55, -.34, .34); w.box('panel', -q + .55, q - .55, zb + 1.95, top + .1, -.38, .38)
        for a in (-1, 1): w.box('blue', a * q, a * (q - .42), zb + 1.75, top + .5, -.40, .40)
        sign(name, min(1.0, (2 * q - 1.3) / len(name) * .92), (m, y - .40, (zb + 1.95 + top + .1) / 2), (1, 0, 0), (0, -1, 0), 'gold', coll, mats)
        e = (m - q - .75, y - 1.55, m + q + .75, y + 1.55); under(b, (m - q, y - .34, m + q, y + .34), e, top + .25, top + 1.15, .8); return xieshan(b, e, top + 1.15, 'x', .5, .55, lift=.45, run=1.6, horn=(.45, .75), h=.38, gourd=False, over=.25, pitch=.36)
    bay(xs[0], xs[1], 1.75, NAMES['gate'][0]); peak = bay(xs[1], xs[2], 2.35, NAMES['gate'][1]); bay(xs[2], xs[3], 1.75, NAMES['gate'][2])
    for k, x in enumerate(xs):                              # the small roofs over the piers
        h = z + 7.15 + (.5 if k in (1, 2) else 0); x += (-.25, 0, 0, .25)[k]; b.box('beam', (x - .7, y - .5, z + 6.25), (x + .7, y + .5, h - .6)); e = (x - 1.15, y - 1.25, x + 1.15, y + 1.25); under(b, (x - .6, y - .45, x + .6, y + .45), e, h - .65, h, .6); tiled(b, e, (x - .25, y - .1, x + .25, y + .1), h, h + .85, lift=.3, run=1.0, horn=(.35, .5), pitch=.36, r=.10); ridge(b, 'oridge', (x - .35, y, h + .8), (x + .35, y, h + .8), .2, .2, False, .3)
    return peak


def sign(text, h, at, right, out, mat, coll, mats):
    f = Face(None, at, right, out); sign.k += 1; K.letters(text, Y.ZH, h, lambda u, v: f.p(u, v, .03), mats[mat], coll, f'Sign {sign.k}', weight=.03, solid=True)


sign.k = 0


def boards(b, coll, mats):
    """the hall's name over the middle bay, three round boards, the couplets on the columns."""
    w = Face(b, (CX, 58.75, 0), (1, 0, 0), (0, -1, 0))
    t = math.radians(14); up, out = V((0, -math.sin(t), math.cos(t))), V((0, -math.cos(t), -math.sin(t))); at = V((CX, 57.15, 9.45)); x = V((1, 0, 0))       # the great board, hung from the eaves and tilted to those below it
    def board(m, u, v, d0, d1): b.plate(m, [at + x * a + up * c + out * d0 for a, c in ((-u, -v), (u, -v), (u, v), (-u, v))], out * (d1 - d0))
    board('gold', 3.85, 1.14, -.12, .06); board('sign', 3.58, .90, .06, .10); sign.k += 1
    K.letters(NAMES['hall'], Y.ZH, 1.56, lambda a, c: at + x * a * 1.06 + up * c + out * .13, mats['gold'], coll, f'Sign {sign.k}', weight=.02, solid=True); [b.tube('wire', [at + x * e * 3.2 + up * 1.1, (CX + e * 3.2, 57.9, 11.0)], .05, 5) for e in (-1, 1)]
    for t, u in zip(NAMES['round'], (-5.65, 0, 5.65)):
        v = 8.05 if u else 7.0; p = w.p(u, v, .1); b.tube('gold', [p, p + V((0, -.12, 0))], .92, 20); b.tube('sign', [p, p + V((0, -.18, 0))], .80, 20); sign(t, .95, (CX + u, 58.45, v), (1, 0, 0), (0, -1, 0), 'gold', coll, mats)
    for x in (26.7, 33.3, 22.0, 38.0): b.box('dark', (x - .30, 58.72, HALL + .6), (x + .30, 58.80, 8.2)); [b.box('gold', (x - .16, 58.68, HALL + .9 + .47 * k), (x + .16, 58.73, HALL + 1.2 + .47 * k)) for k in range(7)]


def court(b, rnd):
    """the prayer court: furnaces, cranes, lions and troughs of incense before the hall; the kneeling place with its rails; lanterns over all."""
    paved(b, 20.0, FRONT, 40.0, 57.3, UP, 1.0, 'flag', 2.0); b.box('mat', (23.6, 32.6, UP), (37.6, 46.4, UP + .04))
    for x in (21.9, 38.1): burner(b, x, 52.6, UP)
    for s in (-1, 1): crane(b, CX + s * 4.6, 54.2, UP, -s); lion(b, CX + s * 8.9, 55.2, UP, s); burner(b, CX + s * 8.9, 48.9, UP, .72)
    for k in range(3):
        x = CX - 5.2 + 5.2 * k; b.box('carved', (x - 2.1, 51.2, UP), (x + 2.1, 52.0, UP + .75)); [b.tube('lamp_y', [(u, 51.6 + rnd.uniform(-.25, .25), UP + .7), (u + rnd.uniform(-.1, .1), 51.6, UP + 1.5)], .025, 4) for u in [x - 1.9 + 3.8 * j / 17 for j in range(18)]]
    for y, x0, x1 in ((49.6, 22.4, 37.6), (46.7, 23.4, 37.8)):
        n = 9; d = (x1 - x0) / n
        for k in range(n):
            if y < 48 and k in (4,): continue
            a = x0 + d * k; [b.tube('bronze', [(u, y, UP), (u, y, UP + 1.0)], .07, 5) for u in (a + .1, a + d - .1)]; b.box('red' if k % 2 else 'cloth', (a + .15, y - .03, UP + .35), (a + d - .15, y + .03, UP + .92))
    for x in (23.3,): [b.tube('bronze', [(x, y, UP), (x, y, UP + 1.0)], .06, 5) for y in range(33, 47, 2)]; b.tube('bronze', [(x, 33, UP + .95), (x, 46.5, UP + .95)], .05, 5); b.tube('bronze', [(x, 33, UP + .5), (x, 46.5, UP + .5)], .04, 5)
    for j in range(6):
        for i in range(7):
            if rnd.random() < .82: x, y = 24.9 + 1.9 * i + rnd.uniform(-.2, .2), 33.9 + 2.05 * j + rnd.uniform(-.2, .2); b.plate('pad', [(x - .32, y - .26, UP + .05), (x + .32, y - .26, UP + .05), (x + .32, y + .26, UP + .05), (x - .32, y + .26, UP + .05)], (0, 0, .2))
    for j in range(7):                                      # strings of lanterns across, red and yellow by turns
        y = 34.6 + 2.9 * j; z = UP + 4.3; n = 9; pts = [(20.9 + 18.2 * k / 20, y, z + .9 - .55 * math.sin(math.pi * k / 20)) for k in range(21)]; b.tube('wire', pts, .025, 4)
        for k in range(n): t = (k + .5) / n; lantern(b, 20.9 + 18.2 * t, y, z + .9 - .55 * math.sin(math.pi * t) - .62, .40, 'lamp_r' if (k + j) % 2 else 'lamp_y')
    for k in range(13): lantern(b, 18.3 + 1.95 * k, 59.9, 8.5, .28)


def front(b, rnd):
    """the steps with the carved slab, the forecourt, the twelve figures round it and the wall to the street."""
    x0, x1 = CX - 7.4, CX + 7.4; m0, m1, mid = CX - 1.5, CX + 1.5, UP * .5; ya, yb = 21.3, 22.9
    for a, c in ((x0, m0), (m1, x1)): steps(b, a, c, STEP0, 0, ya, mid); b.box('stone', (a, ya, 0), (c, yb, mid)); steps(b, a, c, yb, mid, FRONT - .8, UP); b.box('stone', (a, FRONT - .8, 0), (c, FRONT + .1, UP))
    sl = lambda y: UP * (y - STEP0) / (FRONT - .8 - STEP0)
    b.plate('relief', [(m0 + .3, STEP0, .25), (m1 - .3, STEP0, .25), (m1 - .3, FRONT - .8, UP + .25), (m0 + .3, FRONT - .8, UP + .25)], (0, 0, -.9)); b.box('stone', (m0, FRONT - .8, 0), (m1, FRONT + .1, UP))
    for k in range(34): y = STEP0 + .5 + (FRONT - 1.8 - STEP0) * k / 33; x = CX + .75 * math.sin(k * .85); b.ball('relief', (x, y, sl(y) + .27), .30, 6, 4, .7)
    for x, mat in ((m0 + .12, 'relief'), (m1 - .12, 'relief'), (x0 - .1, 'white'), (x1 + .1, 'white')):
        p = [(x, STEP0, .1), (x, FRONT - .8, UP + .1)]; b.plate('stone2', [(x - .22, STEP0 - .2, 0), (x - .22, FRONT - .8, 0), (x - .22, FRONT - .8, UP + .1), (x - .22, STEP0 - .2, .1)], (.44, 0, 0)); balustrade(b, p, 0, mat, .85 if mat == 'white' else .55, 1.5)
    for s in (-1, 1):                                       # the court's front wall either side of the steps, carved green beds before it
        xa, xb = sorted((CX + s * 7.6, CX + s * 15.3)); b.box('stone', (xa, FRONT - .2, 0), (xb, FRONT + .5, UP)); balustrade(b, [(CX + s * 7.7, FRONT), (CX + s * 9.3, FRONT)], UP); b.box('stone2', (xa + .3, 24.4, 0), (xb - .2, FRONT - .2, .8)); parks.shrubs(b, xa + .5, 24.6, xb - .4, FRONT - .4, .8, rnd, 24, (.35, .6), .1); [lion(b, CX + s * 9.3, 21.8, 0, s, 1.25, 'bronze')]
    paved(b, 12.0, 1.4, 57.0, 24.4, .02, .8, 'flag', 2.2)
    for k in range(12):                                     # twelve bronze figures on blocks, round the forecourt
        a = math.radians(196 + 148 * k / 11); x, y = CX + 12.6 * math.cos(a), 14.6 + 10.6 * math.sin(a); b.box('carved', (x - .5, y - .5, 0), (x + .5, y + .5, .8)); b.lathe('bronze', x, y, [(.38, .8), (.34, 1.3), (.26, 1.9), (.30, 2.15), (.12, 2.3)], 8); b.ball('bronze', (x, y, 2.5), .24, 7, 5, 1.1); [(b.tube('bronze', [(x + e * .12, y, 2.65), (x + e * (.2 if k % 3 else .12), y, 2.9 if k % 3 else 3.15)], [.08, .03], 5), b.tube('bronze', [(x + e * .24, y, 1.95), (x + e * .38, y - .12, 1.55), (x, y - .36, 1.5)], [.12, .11, .08], 5)) for e in (-1, 1)]; b.tube('bronze', [(x, y - .1, 2.45), (x, y - .36, 2.4)], [.13, .07], 5)
    balustrade(b, [(12.4, 1.8), (24.6, 1.8)], 0); balustrade(b, [(35.4, 1.8), (56.6, 1.8)], 0); [lion(b, CX + s * 6.2, 1.9, 0, s, 1.0, 'stone2') for s in (-1, 1)]


def west(b, rnd):
    """the left side: a flat-roofed annexe against the gallery, a pond with a crooked bridge beside the hall, a lower terrace with seats."""
    b.box('deck', (0.6, 1.4, -.8), (80 - .6, 79.4, 0)); b.box('stone', (9.0, FRONT, 0), (15.4, 57.4, UP)); paved(b, 1.0, 1.4, 12.0, 36.0, .02, .8, 'flag2', 2.2)
    b.box('plaster', (11.2, 37.4, UP), (15.2, 51.0, UP + 3.1)); b.box('deck', (11.5, 37.7, UP + 3.1), (15.2, 50.7, UP + 3.25)); [C.chiller(b, 13.3, 40.4 + 4.0 * k, UP + 3.2, 1.9, 2.5, 1.2) for k in range(3)]
    e = (10.6, 36.8, 15.6, 51.6); tiled(b, e, (11.5, 37.7, 15.55, 50.7), UP + 2.9, UP + 3.6, lift=.15, run=1, horn=(.2, .25), sides=('front', 'back', 'left'), hips=('fl', 'bl'), steps=2, r=.1)
    w = Face(b, (11.2, 51.0, 0), (0, -1, 0), (-1, 0, 0)); [lattice(b, w, .7 + 3.2 * k, 2.9 + 3.2 * k, UP + .9, UP + 2.5, 0, 4) for k in range(4)]
    balustrade(b, [(9.2, 57.2), (9.2, FRONT + .2), (14.4, FRONT + .2)], UP)
    b.box('rock', (1.2, 59.0, 0), (14.6, 78.6, .55)); b.box('water', (1.8, 59.6, .2), (14.0, 78.0, .62)); z = .75; path = [(2.2, 61.0), (5.2, 64.0), (4.4, 68.4), (8.4, 71.2), (7.6, 74.8), (11.4, 77.2)]
    for a, c in zip(path, path[1:]):
        a, c = V((*a, z)), V((*c, z)); d = (c - a).normalized(); n = V((-d.y, d.x, 0)) * .85; k2 = .012 * (path.index((round(a.x, 1), round(a.y, 1))) % 2); b.plate('stone', [q + V((0, 0, k2)) for q in (a - n - d * .5, c - n + d * .5, c + n + d * .5, a + n - d * .5)], (0, 0, -.35)); [balustrade(b, [a + n * k, c + n * k], z, h=.6, gap=1.5) for k in (-.9, .9)]
    for x, y, r in ((12.2, 62.4, 1.3), (11.4, 66.6, .9), (2.9, 74.8, 1.3), (5.6, 76.6, .8), (9.3, 61.0, .7)): rockery(b, x, y, .6, rnd, 8, r)
    b.box('stone2', (1.0, 36.2, 0), (8.9, 58.4, .5)); parks.shrubs(b, 1.4, 36.6, 8.5, 58.0, .5, rnd, 90, (.4, .75), .12)
    for x, y, h in ((3.2, 39.6, 8.6), (6.4, 44.6, 7.2), (3.0, 49.8, 9.0), (6.2, 55.2, 7.6)): C.broadleaf(b, x, y, .5, h, rnd)
    C.bed(b, 1.2, 1.8, 3.8, 34.0, 0, rnd); [C.broadleaf(b, 2.5, y, .7, rnd.uniform(6.2, 7.6), rnd) for y in (5, 13, 21.5, 30)]
    for x, y in ((6.6, 8.2), (8.6, 15.0), (6.4, 22.4)): parasol(b, x, y, 0); [b.box('bronze', (x + u - .25, y + v - .25, 0), (x + u + .25, y + v + .25, .45)) for u, v in ((1.2, .2), (-1.1, .4), (.1, -1.2))]; b.tube('white', [(x, y, .0), (x, y, .75)], .55, 10)


def east(b, rnd, coll, mats):
    """the right side: a small hall at the back, a bronze pavilion, a green-roofed hall on its terrace, an office block, and a garden with an eight-sided pavilion."""
    b.box('stone', (44.0, 36.0, 0), (79.2, 79.0, UP - .01)); paved(b, 44.2, 36.3, 79.0, 79.0, UP, .4, 'flag', 2.3); w = Face(b, (57.2, 36.0, 0), (1, 0, 0), (0, -1, 0)); [w.box('joint', 0, 22, UP * k / 4 - .02, UP * k / 4 + .02, 0, .01) for k in (1, 2, 3)]
    # the small hall behind
    x0, y0, x1, y1 = 49.4, 70.6, 62.6, 77.0; z = UP + .5; b.box('stone', (x0 - .9, y0 - 1.2, UP), (x1 + .9, y1 + .8, z)); b.box('cream', (x0, y0 + 1.4, z), (x1, y1, z + 4.3)); steps(b, 53.6, 58.4, y0 - 2.2, UP, y0 - 1.1, z)
    for k in range(6): post(b, x0 + (x1 - x0) * k / 5, y0, z, z + 3.6, .24)
    w = Face(b, (x0, y0 + 1.4, 0), (1, 0, 0), (0, -1, 0)); [lattice(b, w, (x1 - x0) * k / 5 + .35, (x1 - x0) * (k + 1) / 5 - .35, z, z + 3.1, 0, 4) for k in range(5)]
    e = (x0 - 1.4, y0 - 1.5, x1 + 1.4, y1 + 1.3); under(b, (x0, y0, x1, y1), e, z + 3.5, z + 4.4); xieshan(b, e, z + 4.4, 'x', .42, .5, lift=.45, run=2.4, h=.42); sign(NAMES['annex'], .62, (56, y0 - .42, z + 3.95), (1, 0, 0), (0, -1, 0), 'gold', coll, mats); b.box('sign', (54.7, y0 - .38, z + 3.5), (57.3, y0 - .25, z + 4.35))
    for k in range(5): lantern(b, x0 + (x1 - x0) * (k + .5) / 5, y0 - .5, z + 3.0, .28)
    # the bronze pavilion
    x, y, z = 69.6, 72.4, UP; b.box('white', (x - 3.2, y - 3.2, z), (x + 3.2, y + 3.2, z + .7)); balustrade(b, [(x - 1.0, y - 3.0), (x - 3.0, y - 3.0), (x - 3.0, y + 3.0), (x + 3.0, y + 3.0), (x + 3.0, y - 3.0), (x + 1.0, y - 3.0)], z + .7, h=.8, gap=1.5); steps(b, x - 1, x + 1, y - 4.1, z, y - 3.1, z + .7); z += .7
    b.box('bronze', (x - 1.3, y - 1.3, z), (x + 1.3, y + 1.3, z + 5.4)); [lattice(b, Face(b, (x - 1.3 * r[0] + 1.3 * n[0], y - 1.3 * r[1] + 1.3 * n[1], 0), (*r, 0), (*n, 0)), .2, 2.4, z + .1, z + 2.6, .02, 4) for r, n in (((1, 0), (0, -1)), ((0, -1), (-1, 0)), ((0, 1), (1, 0)))]
    [post(b, x + a * 2.0, y + c * 2.0, z, z + 2.9, .17, 'bronze', 'bronze') for a in (-1, 1) for c in (-1, 1)]; tiled(b, (x - 2.8, y - 2.8, x + 2.8, y + 2.8), (x - 1.5, y - 1.5, x + 1.5, y + 1.5), z + 3.1, z + 3.8, 'btile', 'bridge2', lift=.45, run=1.6, horn=(.4, .6), r=.1); tiled(b, (x - 2.4, y - 2.4, x + 2.4, y + 2.4), (x - .12, y - .12, x + .12, y + .12), z + 5.0, z + 7.2, 'btile', 'bridge2', lift=.45, run=1.6, horn=(.4, .6), r=.1); b.lathe('bridge2', x, y, [(.3, z + 7.1), (.4, z + 7.4), (.15, z + 7.7), (.25, z + 7.95), (.02, z + 8.5)], 8)
    # the green-roofed hall, two storeys
    x0, y0, x1, y1 = 60.6, 47.8, 75.8, 59.6; z = UP; b.box('stone', (x0 - 1.2, y0 - 1.2, z), (x1 + 1.2, y1 + 1.2, z + .45)); z += .45; b.box('cream', (x0 + .5, y0 + .5, z), (x1 - .5, y1 - .5, z + 7.6)); cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    for o, r, n, L in (((x0, y0), (1, 0), (0, -1), x1 - x0), ((x1, y0), (0, 1), (1, 0), y1 - y0), ((x1, y1), (-1, 0), (0, 1), x1 - x0), ((x0, y1), (0, -1), (-1, 0), y1 - y0)):
        w = Face(b, (*o, 0), (*r, 0), (*n, 0)); m = 5 if L > 13 else 4; s = L / m
        for k in range(m + 1): p = w.p(s * k, 0); post(b, p.x, p.y, z, z + 7.0, .25)
        for k in range(m): lattice(b, w, s * k + .45, s * (k + 1) - .45, z + .05, z + 2.9, -.46, 4); lattice(b, w, s * k + .45, s * (k + 1) - .45, z + 4.4, z + 6.3, -.46, 4)
        w.box('beam', -.1, L + .1, z + 3.1, z + 3.65, -.5, .1); w.box('stone', -.9 * (L > 13), L + .9 * (L > 13), z + 3.65, z + 3.95, -.5, .9); balustrade(b, [w.p(-.7, z + 3.95, .7), w.p(L + .7, z + 3.95, .7)], 0, 'red', .85, 1.6, False)
    e = (x0 - 1.7, y0 - 1.7, x1 + 1.7, y1 + 1.7); under(b, (x0, y0, x1, y1), e, z + 6.6, z + 7.5); tiled(b, e, (cx - 4.3, cy - 1.2, cx + 4.3, cy + 1.2), z + 7.5, z + 11.2, 'gtile', 'gridge', lift=.7, run=3.2, horn=(.7, .9)); ridge(b, 'gridge', (cx - 4.4, cy, z + 11.1), (cx + 4.4, cy, z + 11.1), .5); b.box('gtile', (cx - 4.3, cy - 1.2, z + 10.9), (cx + 4.3, cy + 1.2, z + 11.22))
    tiled(b, (cx - 4.3, cy - 1.2, cx + 4.3, cy + 1.2), (cx - 4.2, cy - .05, cx + 4.2, cy + .05), z + 11.15, z + 11.6, 'gtile', 'gridge', lift=0, run=1, horn=(.05, .05), sides=('front', 'back'), hips=())
    sign(NAMES['green'], .6, (cx, y0 - .14, z + 3.37), (1, 0, 0), (0, -1, 0), 'gold', coll, mats); steps(b, cx - 2.2, cx + 2.2, y0 - 2.3, UP, y0 - 1.1, z)
    # the office block under the court's edge: its roof is a terrace
    b.box('plaster', (45.6, 15.4, 0), (57.0, 36.2, UP)); paved(b, 45.6, 15.4, 57.0, 36.2, UP + .05, .1, 'flag2', 2.4); balustrade(b, [(45.8, 36.0), (45.8, 15.6), (56.8, 15.6), (56.8, 35.8)], UP); e = (47.0, 36.8, 56.4, 43.0); z = UP
    b.box('plaster', (48.2, 38.0, z), (55.2, 42.2, z + 3.5)); [post(b, x, 37.7, z, z + 3.1, .2) for x in (48.2, 50.5, 52.9, 55.2)]; w = Face(b, (48.2, 38.0, 0), (1, 0, 0), (0, -1, 0)); [lattice(b, w, .3 + 2.33 * k, 2.03 + 2.33 * k, z, z + 2.5, 0, 3) for k in range(3)]; under(b, (48.2, 37.8, 55.2, 42.2), (47.0, 36.8, 56.4, 43.2), z + 2.9, z + 3.6); xieshan(b, (47.0, 36.5, 56.4, 43.4), z + 3.6, 'x', .5, .5, lift=.4, run=2, h=.35, gourd=False)
    for w, L, n in ((Face(b, (45.6, 15.4, 0), (1, 0, 0), (0, -1, 0)), 11.4, 4), (Face(b, (57.0, 15.4, 0), (0, 1, 0), (1, 0, 0)), 20.8, 7)):
        for k in range(n): u = L * (k + .5) / n; w.box('white', u - .95, u + .95, .35, 2.45, 0, .1); w.box(random.Random(k + L).choice(('glass_warm', 'glass', 'glass_dim')), u - .8, u + .8, .5, 2.3, .05, .12); w.box('white', u - .04, u + .04, .5, 2.3, .1, .16)
        w.box('stone', -.1, L + .1, UP - .25, UP + .1, 0, .2)
    C.vent(b, 54.8, 18.2, UP); C.chiller(b, 48.6, 33.4, UP + .05, 3.4, 1.8, 1.3)
    # the garden
    paved(b, 57.0, 1.4, 79.0, 36.0, .02, .8, 'flag2', 2.2); steps(b, 74.4, 78.6, 30.4, 0, 36.3, UP); balustrade(b, [(74.3, 30.6, .1), (74.3, 36.1, UP + .1)], 0); balustrade(b, [(57.2, 36.3), (74.2, 36.3)], UP); balustrade(b, [(78.9, 36.6), (78.9, 78.8)], UP); balustrade(b, [(57.4, 1.8), (64.0, 1.8)], 0); balustrade(b, [(70.4, 1.8), (78.8, 1.8), (78.8, 30.2)], 0)
    octagon(b, 67.4, 18.6, 0, 4.9)
    for x0, y0, x1, y1, n in ((58.2, 27.4, 72.6, 34.8, 60), (58.2, 3.0, 62.4, 9.6, 18), (72.6, 3.0, 77.6, 10.4, 20), (58.2, 12.6, 60.8, 24.6, 20), (74.8, 13.0, 77.8, 27.4, 24)): b.box('curb', (x0, y0, 0), (x1, y1, .5)); b.box('soil', (x0 + .25, y0 + .25, .4), (x1 - .25, y1 - .25, .56)); parks.shrubs(b, x0 + .3, y0 + .3, x1 - .3, y1 - .3, .5, rnd, n, (.38, .7), .15)
    for x, y, h in ((60.6, 30.8, 8.4), (66.0, 31.4, 7.2), (70.8, 30.4, 8.0), (60.2, 6.2, 7.0), (75.2, 7.0, 7.6), (76.3, 20.6, 8.2)): C.broadleaf(b, x, y, .5, h, rnd)
    rockery(b, 63.4, 29.2, .5, rnd, 8, 1.1); parks.palm(b, 59.5, 18.6, .5, rnd, 6.4); parks.palm(b, 76.3, 15.2, .5, rnd, 5.8)
    for x0, y0, x1, y1 in ((60.0, 44.0, 64.0, 46.0), (72.4, 44.0, 76.4, 46.0), (47.0, 52.0, 49.4, 62.0), (64.6, 77.4, 66.2, 78.6)): C.bed(b, x0, y0, x1, y1, UP, rnd)
    C.broadleaf(b, 48.2, 54.6, UP + .7, 6.4, rnd); C.broadleaf(b, 48.2, 60.0, UP + .7, 7.0, rnd); [burner(b, x, 65.6, UP, .7) for x in (52.0, 60.0)]; b.box('pad', (55, 64.8, UP), (57, 65.8, UP + .15))


def octagon(b, x, y, z, r):
    """an eight-sided green-roofed pavilion of two tiers."""
    at = lambda q, k: (x + q * math.cos(math.pi * (2 * k + 1) / 8), y + q * math.sin(math.pi * (2 * k + 1) / 8)); b.lathe('stone', x, y, [(r * .98, z), (r * .98, z + .5)], 8)

    def tier(q0, q1, z0, z1, n=6):
        for k in range(8):
            a, c = V((*at(q0, k), 0)), V((*at(q0, k + 1), 0)); d, e = V((*at(q1, k), 0)), V((*at(q1, k + 1), 0)); m = max(4, round((c - a).length / .42)); S = lambda t: z0 + (z1 - z0) * (.72 * t + .28 * t * t)
            lift = lambda u, t: .42 * abs(2 * u - 1) ** 3 * (1 - t) ** 1.6; vs, fs, W = [], [], m * 4 + 1
            for i in range(W):
                u = i / (W - 1); h = .09 if i % 4 in (2, 3) else 0
                for j in range(n + 1): t = j / n; p = a.lerp(c, u).lerp(d.lerp(e, u), t); vs.append((p.x, p.y, S(t) + lift(u, t) + h))
            for i in range(W - 1):
                for j in range(n): p = i * (n + 1) + j; fs.append((p, p + n + 1, p + n + 2, p + 1))
            b.mesh('gtile', vs, fs); ed = [a.lerp(c, i / 8) + V((0, 0, z0 + lift(i / 8, 0) + .03)) for i in range(9)]; b.mesh('fascia', [q for p in ed for q in (p, p - V((0, 0, .2)))], [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(8)])
            pts = [d.lerp(a, t) + V((0, 0, S(1 - t) + lift(0, 1 - t) + .1)) for t in (0, .25, .5, .75, 1)]; o = (a - d).normalized(); b.tube('gridge', pts + [a + o * .3 + V((0, 0, z0 + .75)), a + o * .45 + V((0, 0, z0 + 1.15))], [.12] * 5 + [.10, .03], 6)
    for k in range(8):
        px, py = at(r * .74, k); post(b, px, py, z + .5, z + 4.1, .20); a, c = V((px, py, 0)), V((*at(r * .74, k + 1), 0)); d = (c - a).normalized(); w = Face(b, a, d, (d.y, -d.x, 0)); L = (c - a).length; w.box('beam', 0, L, z + 3.5, z + 4.0, -.12, .12); w.box('gold', L * .2, L * .8, z + 3.65, z + 3.85, .1, .15)
        if k not in (5,): balustrade(b, [a + V((0, 0, z + .5)), c + V((0, 0, z + .5))], 0, 'white', .7, 1.3, False)
        px, py = at(r * .42, k); b.tube('column', [(px, py, z + 4.9), (px, py, z + 5.9)], .14, 6)
    b.lathe('beam', x, y, [(r * .42, z + 5.0), (r * .42, z + 5.9)], 8); tier(r, r * .46, z + 4.1, z + 5.3); tier(r * .66, .12, z + 5.9, z + 7.9); b.lathe('gridge', x, y, [(.35, z + 7.8), (.45, z + 8.1), (.16, z + 8.4), (.28, z + 8.7), (.02, z + 9.3)], 8); b.lathe('bronze', x, y, [(.9, z + .5), (.9, z + 1.2)], 10)


def build(look='grey', pose='port'):
    import bpy
    K.reset_scene(40); coll = bpy.data.collections.new('Great temple'); bpy.context.scene.collection.children.link(coll); b = Batch(); rnd = random.Random(1921); LANTERNS.clear(); LAMPS.clear(); SEEN.clear()
    B.GREY = {'stone': .60, 'stone2': .50, 'white': .72, 'flag': .50, 'flag2': .44, 'joint': .32, 'mat': .42, 'otile': .46, 'oridge': .34, 'gtile': .30, 'gridge': .22, 'btile': .36, 'bridge2': .42, 'red': .22, 'fascia': .20, 'soffit': .14, 'column': .24, 'beam': .28, 'blue': .18, 'gold': .66, 'lattice': .16, 'dark': .07, 'cream': .64, 'sign': .2, 'panel': .62, 'carved': .20, 'bronze': .16, 'relief': .38, 'lamp_r': .30, 'lamp_y': .62,
              'pad': .26, 'water': .14, 'rock': .36, 'mural': .44, 'cloth': .7, 'wire': .1, 'plaster': .60, 'deck': .42, 'gable': .2, 'pot': .3, 'flower': .5, 'flower2': .6, **{n: .10 for n in DAY if n.startswith('glass')}}
    M = B.materials({**DAY, **C.MATS}, look); west(b, rnd); hall(b); court(b, rnd); front(b, rnd); east(b, rnd, coll, M); gateway(b, coll, M); boards(b, coll, M)
    for s in (-1, 1): gallery(b, s, rnd); shrine(b, s, coll, M)
    for x, y in [(13.6 + 2.5 * k, 2.7) for k in range(5)] + [(36.6 + 2.5 * k, 2.7) for k in range(8)] + [(44.6, 13.0 + 2.6 * k) for k in range(4)] + [(x, 23.5) for x in (13.4, 15.8, 44.6)]: potted(b, x, y, 0, rnd)
    for x, y in ((22.0, 31.2), (38.0, 31.2), (55.6, 45.2), (57.8, 52.4), (66.2, 44.9), (70.2, 44.9), (51.8, 68.9), (60.2, 68.9), (49.0, 17.0), (52.0, 17.0), (46.9, 20.4), (46.9, 25.4), (46.9, 30.4), (55.9, 22.0), (55.9, 27.0)): potted(b, x, y, UP, rnd)
    for x, y, z in ((12.8, 22.6, 0), (17.6, 8.0, 0), (43.4, 8.0, 0), (43.0, 22.6, 0), (55.6, 11.0, 0), (62.0, 24.8, 0), (72.2, 12.6, 0), (64.6, 4.4, 0), (72.9, 26.4, 0), (4.8, 11.4, 0), (4.8, 27.6, 0), (57.4, 47.0, UP), (57.4, 58.0, UP), (77.6, 44.6, UP), (68.2, 40.2, UP), (60.4, 40.2, UP), (65.6, 66.4, UP), (76.4, 66.4, UP), (48.0, 66.6, UP), (47.2, 46.6, UP)): lamp(b, x, y, z)
    b.box('curb', (0, 0, -.8), (LX, 1.45, -.04)); b.box('curb', (0, 78.9, -.8), (LX, LY, -.04)); b.box('curb', (0, 1.46, -.8), (1.1, 78.89, -.04)); b.box('curb', (78.9, 1.46, -.8), (LX, 78.89, -.04)); obs = b.write(M, coll)
    if look != 'grey':
        import temple_paint; temple_paint.dress(M, obs, coll, look, sys.modules[__name__])
    print('triangles', sum(len(o.data.loop_triangles) if o.data.calc_loop_triangles() is None else 0 for o in obs.values()))
    return coll


ACROSS, WIDE, HIGH = 1024, 1024, 1024                       # the game's picture
GLOW = {'lamp_r': .5, 'lamp_y': .5, 'glass_warm': .2, 'lamp': .5}, (1.0, .66, .30)   # what shines enough at night to have a halo (game.py)
LOT, BASE, TALL, PIECES = (0.0, 0.0, LX, LY), 0.0, 26, ((0, 0, 4, 4),)
PAGE = dict(title='大型寺廟　線稿', note='一格地 20 米，成幅地 4 × 4 格', box=(-3, 83, -3, 83, -2, 25), scale=14, names={'north': '正面', 'west': '右側', 'south': '背面', 'east': '左側', 'top': '俯視（下邊係正面）'}, dims=[
    ('north', (1.0, 0, 0), (1.0, 0, 21.7), '21.7 米', 58, -60), ('north', (15, 0, 23.6), (45, 0, 23.6), '大殿 30 米', 0, -20), ('north', (16.2, 0, 0), (16.2, 0, UP), '3 米', -36, -4), ('west', (0, 1.2, 0), (0, 1.2, 14.2), '牌坊 14.2 米', 100, -60), ('top', (20.3, 34, 0), (39.7, 34, 0), '內院 19 米', 0, 22), ('top', (47.4, 56.8, 0), (47.4, 77.8, 0), '21 米', -44, -60), ('top', (0, -1.5, 0), (80, -1.5, 0), '地 80 × 80 米', 0, 20)])
VIEWS = {**{f'g_{n}': ((x * .612, y * .612, .5), 116, (40, 40, 6), (1900, 1300)) for n, x, y in (('a', 1, -1), ('b', -1, -1))},
         'air': ((-.06, -.66, .75), 92, (40, 40, 5), (1900, 1700)), 'gate': ((.16, -.95, .26), 44, (30, 30, 6), (1800, 1100)), 'hall': ((-.30, -.86, .42), 40, (30, 56, 9), (1800, 1200)), 'side': ((.62, -.62, .48), 50, (64, 46, 6), (1800, 1300))}

if __name__ == '__main__':
    B.views = lambda *a: {}; stage = K.stage
    def lowered(*a): st = stage(*a); st.objects['Floor'].location.z = -.85; return st
    K.stage = lowered
    B.REACH = 300; B.run(build, 'temple', 80, 80, 26, VIEWS, HERE)
