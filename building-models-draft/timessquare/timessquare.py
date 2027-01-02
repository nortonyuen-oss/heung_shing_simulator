"""時代廣場: two office towers on a fourteen-storey mall of pink-brown granite, its corner cut back for a square with a clock tower; the great arched window, the bowed window on the splayed wall beside it.

python timessquare.py [--look grey|day|night] [--out DIR] [--only view,view] [--samples 40] [--scale 1] [--save]

True to scale, in metres, on a lot of 80 x 140 (four tiles by seven). Z up from the pavement, the front faces -Y; the square is at the corner nearest the viewer (+X, -Y).
What was measured and what is guessed: README.md. Points are given as they were measured, from the first tower's corner over the entrance: w() moves them onto the lot."""
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE] + [os.path.join(HERE, '..', d) for d in ('shuntak', 'harbourcity', 'parks', 'hospital', 'landmarks')]
import ferry as F
import city as C
import looks
import parks
import boat_kit as B
import boat_look as Y
import vehicle_kit as K
import numpy as np
from mathutils import Vector as V
from ship_kit import Batch, Face
from kit import arch, disc, rect, slabs

LX, LY, OX, OY = 80.0, 140.0, 42.0, 13.0
ST, FL = 4.5, 3.9                                            # a storey of the mall; of the offices
TOP1, TOP2, MALL, BAYTOP, SIDE = 193.9, 168.8, 41.0, 52.4, 49.0
T1 = [(-19.6, 0), (0, 0), (3.4, 3.2), (3.7, 19.1), (-7.5, 30.3), (-7.5, 33.5), (-11.5, 37.5), (-25.6, 37.5), (-29.6, 33.5), (-29.6, 10)]
T2 = [(-33, 66.9), (-19.8, 66.9), (-16.9, 69.6), (-16.9, 92.3), (-1.7, 107.5), (10, 107.5), (13.1, 110.6), (13.1, 123), (10, 126), (-20, 126), (-36, 110), (-36, 69.9)]
ARCH_, BAY_, END_ = (6.0, 34.9), (17.1, 46.9), (23.5, 52.0)   # the arched wall ends, the splayed wall ends, the long side begins
CLOCK = (20.5, -2.6)
w = lambda p: (p[0] + OX, p[1] + OY)

DAY = {'granite': ((.42, .29, .225), .6), 'granite2': ((.50, .365, .29), .55), 'seam': ((.25, .165, .125), .8), 'ledge': ((.50, .37, .30), .55), 'mould': ((.47, .335, .265), .55), 'glass': ((.075, .20, .30), .08), 'glass2': ((.10, .25, .36), .08), 'glass3': ((.06, .16, .24), .10), 'curtain': ((.15, .34, .38), .07), 'curtain2': ((.19, .40, .44), .07), 'mull': ((.34, .40, .40), .4), 'dark': ((.045, .05, .06), .5), 'louvre': ((.05, .045, .042), .6), 'slot': ((.02, .022, .026), .5),
       'bronze': ((.16, .10, .055), .4), 'letter': ((.22, .15, .09), .35), 'copper': ((.10, .17, .15), .5), 'gold': ((.58, .38, .10), .35), 'face': ((.86, .84, .76), .5), 'black': ((.03, .032, .035), .5), 'steel': ((.44, .46, .47), .4), 'deck': ((.33, .32, .30), .9), 'inner': ((.05, .05, .05), .8), 'pave': ((.43, .32, .27), .85), 'pave2': ((.55, .44, .38), .85), 'joint': ((.27, .19, .16), .9), 'shop': ((.06, .07, .07), .12), 'soffit': ((.52, .44, .36), .6), 'spot': ((.9, .85, .7), .4),
       'screen': ((.06, .08, .10), .25), 'poster': ((.60, .62, .60), .4), 'sign': ((.80, .78, .70), .5), 'white': ((.78, .77, .74), .5), 'red': ((.55, .03, .03), .5), 'bench': ((.32, .17, .07), .6), 'skylight': ((.10, .22, .25), .1)}
DAY.update({f'{n}_{k}': DAY[n] for n in ('glass', 'glass2', 'glass3', 'curtain', 'curtain2', 'shop') for k in looks.LIT})


class Wall:
    """an upright wall between two points of the plan, seen from outside: u from its left end, v up, d out. bow: how far its middle stands out."""
    def __init__(self, b, p, q, lot=True):
        p, q = (V((*(w(e) if lot else e), 0)) for e in (p, q)); self.b, self.o, self.L = b, p, (q - p).length; self.r = (q - p) / self.L; self.n = V((self.r.y, -self.r.x, 0))
    def p(self, u, v, d=0.0): return self.o + self.r * u + self.n * d + V((0, 0, v))
    def quad(self, m, u0, u1, v0, v1, d=0.0): self.b.poly(m, [self.p(u0, v0, d), self.p(u1, v0, d), self.p(u1, v1, d), self.p(u0, v1, d)])
    def bar(self, m, u0, u1, v0, v1, d0, d1):
        c = [self.p(u, v, d) for d in (d0, d1) for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))]; self.b.mesh(m, c, [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
    def sheet(self, m, polys, d=0.0):
        for q in slabs(polys): self.b.poly(m, [self.p(u, v, d) for u, v in q])
    def rim(self, m, P, d0, d1):
        for a, c in zip(P, list(P[1:]) + [P[0]]): self.b.poly(m, [self.p(*a, d0), self.p(*c, d0), self.p(*c, d1), self.p(*a, d1)])
    def ring(self, m, outer, inner, d0, d1): self.sheet(m, [outer, inner], d1); self.rim(m, outer, d0, d1); self.rim(m, inner, d0, d1)
    def rod(self, m, pts, r, d=0.0, sides=5): self.b.tube(m, [self.p(u, v, d) for u, v in pts], r, sides)


def spans(z, outer, holes):
    """where a level line runs on the wall: inside its outline, outside its openings."""
    def cross(P): return sorted(x0 + (x1 - x0) * (z - y0) / (y1 - y0) for (x0, y0), (x1, y1) in zip(P, list(P[1:]) + [P[0]]) if (y0 - z) * (y1 - z) < 0)
    x = cross(outer); out = [(x[0], x[-1])] if x else []
    for h in holes:
        y = cross(h)
        if y: out = [s for a, c in out for s in ((a, min(c, y[0])), (max(a, y[-1]), c)) if s[1] - s[0] > .05]
    return out


def granite(f, outer, holes=(), step=ST, base=0.0, ledges=True, d=0.0):
    """a granite wall: to every storey one tall pale course of square slabs under a ledge, and thin courses below it."""
    f.sheet('granite', [outer, *holes], d); z0, z1 = min(v for _, v in outer), max(v for _, v in outer)
    for k in range(int((z0 - base) / step) - 1, int((z1 - base) / step) + 2):
        z = base + step * k; pale = (z - step * .30, z)
        if pale[1] > z0 and pale[0] < z1:
            m = (pale[0] + pale[1]) / 2
            if m < z1 and m > z0:
                for a, c in spans(m, outer, holes): f.quad('granite2', a, c, max(pale[0], z0), min(pale[1], z1), d + .012); [f.quad('seam', u - .03, u + .03, max(pale[0], z0), min(pale[1], z1), d + .02) for u in np.arange(a + 1.5, c - .4, 1.5)]
        for j in range(5):
            v = z - step * .30 - step * .14 * j
            if z0 < v < z1: [f.quad('seam', a, c, v - .035, v + .035, d + .018) for a, c in spans(v, outer, holes)]
        if ledges and z0 + .1 < z < z1 - .1: [f.bar('ledge', a, c, z - .06, z + .12, d, d + .16) for a, c in spans(z, outer, holes)]


def strips(f, u0, u1, z0, n, late, lo=1.05, hi=2.95, mech=(), m=('glass', 'glass', 'glass2', 'glass3')):
    """office storeys: a band of blue glass and a band of granite to each."""
    for k in range(n):
        z = z0 + FL * k
        if k in mech: f.quad('dark', u0, u1, z + .3, z + FL - .3, .03); continue
        f.quad('granite', u0, u1, z, z + lo, .03); f.quad('granite', u0, u1, z + hi, z + FL, .03); f.quad('seam', u0, u1, z + lo * .5 - .03, z + lo * .5 + .03, .045)
        g = max(1, round((u1 - u0) / 1.5)); on = looks.floor(late, g + 1); kind = m[late.randrange(len(m))]
        for i in range(g): a, c = u0 + (u1 - u0) * i / g, u0 + (u1 - u0) * (i + 1) / g; f.quad(kind + (f'_{on[i]}' if on[i] else ''), a, c, z + lo, z + hi, -.06); i and f.quad('mull', a - .05, a + .05, z + lo, z + hi, -.02)
        f.bar('ledge', u0, u1, z + lo - .10, z + lo, -.06, .12)


def mouth(f, P):
    """the dark opening high on a glass face, its slats behind."""
    f.sheet('slot', [P], .11); f.rim('mull', P, 0, .30); [f.bar('black', a, c, z - .07, z + .07, .11, .2) for z in np.arange(140, TOP1, .8) for a, c in spans(z, P, ())]


def curtain(f, u0, u1, z0, z1, late, mech=(), v=FL / 2):
    """a wall all of glass in a fine grid."""
    g = max(1, round((u1 - u0) / 1.45)); n = max(1, round((z1 - z0) / v)); H = (z1 - z0) / n
    for k in range(n):
        on = looks.floor(late, g + 1) if k % 2 == 0 else on
        for i in range(g):
            a, c = u0 + (u1 - u0) * i / g, u0 + (u1 - u0) * (i + 1) / g; z = z0 + H * k; m = (a + c) / 2, z + H / 2
            kind = 'dark' if any(abs(m[1] - q) < H / 2 for q in mech) else late.choice(('curtain', 'curtain', 'curtain2')) + (f'_{on[i]}' if on[i] and k % 2 == 0 and late.random() < .6 else ''); f.quad(kind, a, c, z, z + H, 0)
    for k in range(n + 1): f.bar('mull', u0, u1, z0 + H * k - .05, z0 + H * k + .05, 0, .07)
    for i in range(g + 1): u = u0 + (u1 - u0) * i / g; f.bar('mull', u - .045, u + .045, z0, z1, 0, .09)


def crown(f, top, u0=0.0, u1=None, dark=7.6, drop=10.4):
    u1 = f.L if u1 is None else u1; f.quad('granite', u0, u1, top - drop - .5, top, .03); f.quad('dark', u0, u1, top - drop, top - 2.4, .06); [f.bar('black', u - .08, u + .08, top - drop, top - 2.4, .06, .22) for u in np.arange(u0 + 1.5, u1 - .5, 1.5)]; f.bar('ledge', u0, u1, top - 2.4, top - 2.1, 0, .2); f.bar('ledge', u0, u1, top - .3, top, -.7, .12)


def roofing(b, P, z, rnd, seed, share=1.0, parapet=1.4):
    """a tower's head: the roof within its parapet, plant, the gantry that cleans the windows."""
    at = [w(p) for p in P]
    for q in slabs([at]): b.poly('deck', [(x, y, z - parapet) for x, y in q])
    for a, c in zip(P, P[1:] + P[:1]): f = Wall(b, a, c); f.quad('granite', .0, f.L, z - parapet, z, -.7)
    return at


def panes(f, P, d, step=1.35, v=1.5, late=None, m='glass3'):
    """an opening filled with glass: lit here and there by the bay, a grid over it."""
    f.sheet(m, [P], d); z0, z1 = min(y for _, y in P), max(y for _, y in P); u0, u1 = min(x for x, _ in P), max(x for x, _ in P); turn = [(y, x) for x, y in P]
    for z in np.arange(z0 + v, z1, v): [f.bar('mull', a, c, z - .05, z + .05, d, d + .10) for a, c in spans(z, P, ())]
    for u in np.arange(u0 + step, u1 - .2, step): [f.bar('mull', u - .05, u + .05, a, c, d, d + .10) for a, c in spans(u, turn, ())]


def tower_one(b, rnd, late):
    f = [Wall(b, p, q) for p, q in zip(T1, T1[1:] + T1[:1])]; z0 = 68.0; n = 30; top = z0 + n * FL                # the offices: 30 storeys of windows, 68 to 185 m
    # the stone face that carries the name: windows over its right half, the rest bare to the top
    g = f[0]; cut = g.L - 9.6; louv = [rect(g.L - 9.5, g.L - 7.0, 59.6, 66.2), rect(g.L - 8.4, g.L - 6.0, 48.4, 51.6), rect(g.L - 9.5, g.L - 4.6, 9.3, 13.0), rect(g.L - 12.0, g.L - 10.7, 9.4, 13.0)]; door = rect(g.L - 7.8, g.L + .01, -.01, 7.5)
    granite(g, [(0, 0), (g.L, 0), (g.L, z0), (cut, z0), (cut, TOP1), (0, TOP1)], [*louv, door])
    for i, h in enumerate(louv):
        (a, v0), (c, v1) = h[0], h[2]; g.quad('louvre' if i < 3 else 'shop', a, c, v0, v1, -.35); g.rim('seam', h, 0, -.35)
        [g.bar('black', a, c, v - .05, v + .05, -.35, -.1) for v in np.arange(v0 + .45, v1, .45)] if i < 3 else None
        i < 2 and g.bar('granite', (a + c) / 2 - .1, (a + c) / 2 + .1, v0, v1, -.35, -.05)
    strips(g, cut, g.L, z0, n, late); crown(g, TOP1, cut); g.bar('seam', cut - .12, cut + .04, z0, TOP1, 0, .05)
    # the splayed corner
    g = f[1]; k0 = 3; granite(g, rect(0, g.L, 7.5, z0 + FL * k0)); strips(g, 0, g.L, z0 + FL * k0, n - k0, late, mech=(11,)); crown(g, TOP1)
    for k in (0, 1): [f[1].bar('ledge', e - .10, e + .10, 7.5, TOP1, -.1, .05) for e in (0, f[1].L)]
    # the glass face, its stone edge toothed
    g = f[2]
    granite(g, rect(0, g.L, 7.5, 24.0)); curtain(g, .5, g.L, 24.0, TOP1 - 2.4, late, (124.6,)); mouth(g, [(2.4, 173.4), (4.4, 171.4), (8.6, 167.6), (13.4, 165.0), (13.4, 177.6), (8.0, 177.0), (2.4, 175.2)]); g.bar('granite', 0, .55, 24, TOP1 - 2.4, -.1, .14); g.bar('granite', 0, g.L, TOP1 - 2.4, TOP1, -.5, .10); g.bar('ledge', 0, g.L, TOP1 - .3, TOP1, -.7, .16)
    for k in range(13): z = 25.0 + FL * k; g.bar('granite2', .5, 1.6, z, z + FL / 2, 0, .13)
    for g, lo in zip(f[3:], (41, 19, 19, 19, 19, 18, 0)):                                                      # the sides away from the square: the same bands (not seen in any photograph)
        granite(g, rect(0, g.L, lo, z0 - FL * 2)); strips(g, 0, g.L, z0 - FL * 2, n + 2, late, mech=(16,)); crown(g, TOP1)
    at = roofing(b, T1, TOP1, rnd, 5); x, y = w((-15, 19)); b.box('hut', (x - 6, y - 7, TOP1 - 1.4), (x + 6, y + 7, TOP1 + 2.6)); b.box('deck', (x - 6.2, y - 7.2, TOP1 + 2.6), (x + 6.2, y + 7.2, TOP1 + 2.9)); [C.chiller(b, x + dx, y + dy, TOP1 - 1.4, 4.4, 2.6, 2) for dx, dy in ((-9.4, 6), (-9.4, 1), (8.2, -8), (8.6, -3.5), (-3, -12), (3, 13))]; gantry(b, x + 6, y - 11, TOP1 - 1.4, (1, -.4)); C.aerial(b, x - 2, y + 3, TOP1 + 2.9, 5)
    return f


def gantry(b, x, y, z, to):
    """the crane that lowers the window cleaners' cradle."""
    d = V((*to, 0)).normalized(); b.box('steel', (x - 1.2, y - 1.2, z), (x + 1.2, y + 1.2, z + 2.4)); p = V((x, y, z + 2.6)); b.tube('steel', [p - d * 2.5, p + d * 8 + V((0, 0, 1.6))], [.35, .22], 6); q = p + d * 8 + V((0, 0, 1.6)); s = V((-d.y, d.x, 0)); b.tube('steel', [q - s * 1.6, q + s * 1.6], .16, 5)


def tower_two(b, rnd, late):
    f = [Wall(b, p, q) for p, q in zip(T2, T2[1:] + T2[:1])]; z0 = MALL; n = 30; mech = (19,)
    for i, g in enumerate(f):
        if i in (0, 6): curtain(g, 0, g.L, z0, TOP2 - 2.4, late, (115.7,)); i == 6 and mouth(g, [(1.8, 148.6), (3.6, 146.8), (6.8, 143.8), (10.6, 141.8), (10.6, 152.6), (6.0, 152.0), (1.8, 150.4)]); g.bar('granite', 0, g.L, TOP2 - 2.4, TOP2, -.5, .1); g.bar('ledge', 0, g.L, TOP2 - .3, TOP2, -.7, .16); continue
        strips(g, 0, g.L, z0, n, late, mech=mech); crown(g, TOP2)
    roofing(b, T2, TOP2, rnd, 6); z = TOP2 - 1.4
    for (x0, y0), (x1, y1) in (((-32, 76), (-21, 98)), ((-14, 113), (4, 122))): x0, y0, x1, y1 = *w((x0, y0)), *w((x1, y1)); b.box('hut', (x0, y0, z), (x1, y1, z + 3.8)); b.box('deck', (x0 - .2, y0 - .2, z + 3.8), (x1 + .2, y1 + .2, z + 4.1)); C.roof(b, x0 + .6, y0 + .6, x1 - .6, y1 - .6, z + 4.1, round(x0), share=.8)
    for x, y in ((-26, 71), (-26, 103), (-22, 108), (8, 115), (8, 120)): C.chiller(b, *w((x, y)), z, 4.4, 2.6, 2)
    gantry(b, *w((-20, 86)), z, (1, .2)); gantry(b, *w((0, 110.6)), z, (.2, -1))


def arched(b, late):
    """the wall with the great arched window over the way in."""
    f = Wall(b, T1[3], ARCH_); A = arch(5.9, 9.6, 16.6, 28.8); low = rect(3.3, 9.5, 7.6, 16.7); H = [(1.1, 16.6), (3.3, 16.6), (3.3, 7.6), (9.5, 7.6), (9.5, 14.8), (10.7, 14.8), (10.7, 28.8), *A[3:]]
    granite(f, [(0, 7.5), (f.L, 7.5), (f.L, MALL), (0, 45.5)], [H]); panes(f, H, -1.5); f.rim('mould', H, 0, -1.5)
    for r, d in ((1.15, .28), (.55, .46)):                                                                    # its moulding, two steps
        o = [(5.9 + (4.8 + r) * math.cos(t), 28.8 + (4.8 + r) * math.sin(t)) for t in np.linspace(0, math.pi, 25)]; i = [(5.9 + 4.8 * math.cos(t), 28.8 + 4.8 * math.sin(t)) for t in np.linspace(math.pi, 0, 25)]; f.ring('mould', [(10.7 + r, 14.8), *o, (1.1 - r, 16.6), (1.1, 16.6), *i, (10.7, 14.8)], [(0, 0), (0, 0), (0, 0)], 0, d) if 0 else (f.sheet('mould', [[(10.7 + r, 14.8), *o, (1.1 - r, 16.6), (1.1, 16.6), *i, (10.7, 14.8)]], d), f.rim('mould', [(10.7 + r, 14.8), *o, (1.1 - r, 16.6), (1.1, 16.6), *i, (10.7, 14.8)], 0, d))
    for r in (1.6, 3.2): f.rod('copper', [(5.9 + r * math.cos(t), 28.8 + r * math.sin(t)) for t in np.linspace(0, math.pi, 17)], .10, -1.3)
    for k in range(1, 12): t = math.pi * k / 12; f.rod('copper', [(5.9 + 1.6 * math.cos(t), 28.8 + 1.6 * math.sin(t)), (5.9 + 4.7 * math.cos(t), 28.8 + 4.7 * math.sin(t))], .07, -1.3, 4)
    for a, c, z in ((.2, 3.5, 15.3), (9.2, 11.9, 13.6)): f.bar('mould', a, c, z, z + 1.2, 0, .9); f.bar('mould', a - .15, c + .15, z + .9, z + 1.25, 0, 1.2); f.bar('mould', a + .3, c - .3, z - .6, z, 0, .5)
    f.bar('mould', 0, f.L, 7.4, 8.5, 0, .7); f.bar('ledge', 0, f.L, 8.2, 8.6, 0, 1.0)
    # the medallion before it, on two columns
    for r, d0, d1, m in ((2.75, .3, 1.5, 'mould'), (2.1, 1.5, 1.62, 'bronze')): P = [(6.2 + r * math.cos(t), 11.0 + r * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 33)[:-1]]; f.sheet(m, [P], d1); f.rim(m, P, d0, d1); f.sheet(m, [P], d0)
    import hospital as Q; Q.blossom(type('G', (), {'b': b, 'p': lambda s, u, v, d=0: f.p(u, v, d), 'plate': lambda s, m, pts, d0, d1: b.plate(m, [f.p(u, v, d0) for u, v in pts], f.n * (d1 - d0)), 'box': lambda s, *a: f.bar(*a), 'n': f.n, 'r': f.r, 'o': f.o})(), b, 6.2, 11.0, 1.55, 'gold', 1.66)
    for u in (3.4, 9.4): b.tube('granite2', [f.p(u, 0, .9), f.p(u, 8.4, .9)], .75, 16); b.tube('mould', [f.p(u, 0, .9), f.p(u, .5, .9)], .95, 16)
    f.quad('shop_warm', .3, f.L - .2, 0, 7.4, -2.6); [f.bar('bronze', u - .07, u + .07, 0, 7.4, -2.6, -2.45) for u in np.arange(.4, f.L, 1.5)]; f.bar('bronze', .3, f.L - .2, 3.0, 3.25, -2.6, -2.4); f.bar('soffit', 0, f.L, 7.3, 7.45, -2.7, .2)


def splayed(b, late):
    """the wall set across the corner: the bowed window high on it, the video screen, the shop under."""
    f = Wall(b, ARCH_, BAY_); L = f.L; zz = [(0, 7.0), (L, 7.0), (L, 57.0), (L - .9, 57.4), (11.6, 54.6), (11.6, BAYTOP), (0, BAYTOP)]; c, h = 7.9, 4.7; hole = rect(c - h, c + h, 36.4, 50.8); scr = rect(4.0, 12.6, 9.0, 13.9)
    granite(f, zz, [hole, scr]); f.rim('seam', hole, 0, -1.0); f.quad('inner', c - h, c + h, 36.4, 50.8, -1.0); louv = (12.6, 15.0, 52.0, 53.6); f.quad('louvre', *louv, .04)
    bow = lambda u: 1.7 * (1 - ((u - c) / (h - 1.0)) ** 2); us = np.linspace(c - h + 1.0, c + h - 1.0, 11); k5 = np.linspace(36.4, 50.8, 11)
    on = [looks.floor(late, 12) for _ in range(5)]
    for i, (a, e) in enumerate(zip(us, us[1:])):
        for k, (z, y) in enumerate(zip(k5, k5[1:])): m = late.choice(('curtain', 'curtain2', 'glass2')) + (f'_{on[k // 2][i]}' if on[k // 2][i] else ''); b.poly(m, [f.p(a, z, bow(a)), f.p(e, z, bow(e)), f.p(e, y, bow(e)), f.p(a, y, bow(a))])
    for a in us: b.tube('mull', [f.p(a, 36.4, bow(a) + .03), f.p(a, 50.8, bow(a) + .03)], .07, 4)
    for z in k5: b.tube('mull', [f.p(a, z, bow(a) + .03) for a in us], .06, 4)
    for s in (-1, 1):                                                                                          # a notched edge to each side, a small window in every notch
        for k in range(5): z = 36.4 + 2.88 * k; e = sorted((c + s * h, c + s * (h - 1.1))); f.bar('granite', *e, z + 1.5, z + 2.88, -1.0, .05); f.quad('glass3', *e, z, z + 1.5, -.35); f.bar('granite', *sorted((c + s * h, c + s * (h + 1.0))), z + 1.6, z + 2.75, 0, .10)
    for z0, z1, r in ((50.8, 51.5, .7), (51.5, 52.1, 1.1), (52.1, 52.5, 1.5), (35.7, 36.4, 1.0), (35.1, 35.7, .65), (34.6, 35.1, .3)): q = np.linspace(c - h - r * .6, c + h + r * .6, 15); g = lambda u: max(0.05, (1.7 + r) * (1 - ((u - c) / (h + r * .6 + .25)) ** 2)); b.plate('mould', [f.p(u, z0, g(u)) for u in q] + [f.p(q[-1], z0, -.3), f.p(q[0], z0, -.3)], (0, 0, z1 - z0))
    f.quad('screen', 4.0, 12.6, 9.0, 13.9, -.05); f.ring('steel', rect(3.6, 13.0, 8.6, 14.3), scr, -.1, .25)
    f.bar('mould', 0, L, 6.4, 7.2, -.5, .5); f.quad('shop_warm', .6, L - .6, .3, 6.4, -.5); [f.bar('granite2', u - .55, u + .55, 0, 6.4, -.6, .1) for u in np.linspace(.55, L - .55, 5)]; [f.bar('bronze', u - .05, u + .05, .3, 4.8, -.5, -.4) for u in np.arange(1.8, L - 1, 1.3)]
    # the glass half-round at the wall's end
    x, y = w(BAY_); N = 12; x, y = x + .25, y - .1; at = lambda r, k, z: (x + r * math.cos(math.radians(-150 + 210 * k / N)), y + r * math.sin(math.radians(-150 + 210 * k / N)), z)
    for k in range(N): [b.poly(late.choice(('curtain', 'curtain2')) + ('_cool' if late.random() < .5 else ''), [at(1.35, k, z), at(1.35, k + 1, z), at(1.35, k + 1, z + 1.8), at(1.35, k, z + 1.8)]) for z in np.arange(32, 49.9, 1.8)]
    for z in np.arange(32, 50.1, 1.8): b.tube('steel', [at(1.4, k, z) for k in range(N + 1)], .07, 4)
    for k in (0, 4, 8, 12): b.tube('steel', [at(1.4, k, 32), at(1.4, k, 50)], .07, 4)
    b.lathe('steel', x, y, [(.3, 29.2), (.9, 30.0), (.6, 30.5), (1.3, 31.2), (1.45, 32)], 14); b.tube('granite', [(x, y, 0), (x, y, 29.2)], .7, 12); b.tube('steel', [(x, y, 50), (x, y, 50.5)], 1.5, 14)


def mall(b, rnd, late):
    """the rest of the mall: the long side on the shopping street, the back street, the roofs. Only the near end of the long side was photographed."""
    bx = [(.0, 34.9), ARCH_]; f = Wall(b, (-7.5, 35.4), ARCH_); granite(f, rect(0, f.L, 40, BAYTOP)); [(f.quad('glass2' if k % 2 else 'glass', .6, f.L - 2.6, 42.2 + 3.4 * k, 44.2 + 3.4 * k, .05), [f.quad('mull', u - .05, u + .05, 42.2 + 3.4 * k, 44.2 + 3.4 * k, .07) for u in np.arange(2, f.L - 3, 1.5)]) for k in range(3)]
    for p, q, top, kind in ((BAY_, (19.6, 52.0), 57.0, 'plain'), ((19.6, 52.0), END_, SIDE, 'few'), (END_, (23.5, 127.0), SIDE, 'long'), ((23.5, 127), (-36, 127), MALL, 'back'), ((-36, 127), (-36, 44), MALL, 'back'), ((-36, 44), (-36, 18), 20.0, 'back'), ((-36, 18), (-29.6, 9.9), 20.0, 'plain'), ((-36, 44), (-7.5, 44), MALL, 'high')):
        f = Wall(b, p, q); L = f.L; z0 = 20.0 if kind == 'high' else 0; holes = []
        if kind == 'few': holes = [rect(L / 2 - .9, L / 2 + .9, z + 1.2, z + 3.1) for z in np.arange(9, top - 4, ST)]
        if kind == 'long': holes = [rect(u, u + 2.0, z + 1.2, z + 3.1) for z in np.arange(13.5, top - 4, ST) for u in (*np.arange(2.2, 15, 4.0), *np.arange(34, L - 3, 8.0))]
        if kind in ('back', 'high'): holes = [rect(u, u + 2.4, z + 1.2, z + 3.0) for z in np.arange(z0 + 9, top - 4, ST) for u in np.arange(3, L - 4, 9.0)]
        floor = 6.4 if kind in ('long', 'back', 'few') else z0
        granite(f, rect(0, L, floor, top), holes); [(f.quad('glass3' + (f'_{late.choice(looks.LIT)}' if late.random() < .55 else ''), a, c, v0, v1, -.3), f.rim('seam', h, 0, -.3)) for h in holes for (a, v0), (c, v1) in [(h[0], h[2])]]
        if floor > 1:
            f.bar('mould', 0, L, 5.8, 6.6, -.6, .6); n = max(1, round(L / 7)); s = L / n; [f.bar('granite2', max(0, s * k - .6), min(L, s * k + .6), 0, 5.8, -.7, .1) for k in range(n + 1)]
            for k in range(n): a, c = s * k + .6, s * (k + 1) - .6; dark = kind == 'back' and k % 3 == 2; f.quad('louvre' if dark else 'shop_warm' if late.random() < .7 else 'shop_cool', a, c, .3, 5.8, -.6); [f.bar('bronze', u - .05, u + .05, .3, 5.8, -.6, -.5) for u in np.arange(a + 1.4, c, 1.45)]; dark or f.bar('sign' if k % 2 else 'bronze', a + .5, c - .5, 4.5, 5.3, -.6, -.35)
            if kind == 'long':                                                                                # piers up the front, show windows over the pavement
                [f.bar('granite2', u - .7, u + .7, 6.6, top, 0, .55) for u in (.7, 18.2, 32.6, 48.6, 62.0, L - .7)]
                [(f.bar('bronze', u, u + 5.2, 8.0, 12.2, 0, .5), f.quad('poster' if k % 2 else 'shop_warm', u + .3, u + 4.9, 8.3, 11.9, .52)) for k, u in enumerate((3.0, 10.6, 35.4, 41.4, 51.0, 56.0 - .2, 64.4))]
            kind == 'long' and [f.bar('mould', u, u + 3.0, 15.5, 27.5, .0, .25) or f.quad('poster', u + .3, u + 2.7, 15.9, 27.1, .27) for u in (20.5, 27.0)]
    # roofs
    up = lambda P, z, m='deck': [b.poly(m, [(*w(q), z) for q in s]) for s in slabs([P])]
    up([(-29.6, 12), (-7.5, 30.3), (3.7, 19.1), ARCH_, (6, 44), (-36, 44), (-36, 18)], 19.0); up([(-7.5, 30.3), (3.7, 19.1), ARCH_, (-7.5, 35.4)], MALL - 1.2); up([(-29.6, 33), (-7.5, 30), (-7.5, 44), (-36, 44)], 19.2)
    up([(-7.5, 35.4), ARCH_, BAY_, (19.6, 52), (19.6, 66), (-7.5, 66)], BAYTOP - 1.3); up([(19.6, 52), END_, (23.5, 127), (13.1, 127), (13.1, 66), (19.6, 66)], SIDE - 1.2); up([(-36, 44), (-7.5, 44), (-7.5, 66), (13.1, 66), (13.1, 127), (-36, 127)], MALL - 1.2)
    for p, q, lo, hi in (((19.6, 66), (-7.5, 66), MALL - 1.2, BAYTOP), ((-7.5, 66), (-7.5, 35.4), MALL - 1.2, BAYTOP), ((13.1, 126), (13.1, 66), MALL - 1.2, SIDE), ((23.5, 127), (13.1, 127), MALL, SIDE), ((-7.5, 44), (-7.5, 30.3), 19, MALL), ((19.6, 52), (19.6, 66), SIDE - 1.2, BAYTOP)): g = Wall(b, p, q); granite(g, rect(0, g.L, lo, hi))
    for p, q, z in ((T1[3], ARCH_, MALL), ((-7.5, 35.4), ARCH_, BAYTOP), (ARCH_, (11, 40.3), BAYTOP), (END_, (23.5, 127), SIDE), ((23.5, 127), (-36, 127), MALL), ((-36, 127), (-36, 44), MALL), ((-36, 44), (-7.5, 44), MALL), ((-36, 44), (-36, 18), 20), ((-36, 18), (-29.6, 9.9), 20)): g = Wall(b, p, q); g.quad('granite', 0, g.L, z - 1.4, z, -.5) if p != T1[3] else None; g.bar('ledge', 0, g.L, z - .05, z + .15, -.6, .1) if p != T1[3] else b.poly('ledge', [g.p(0, 45.6, .1), g.p(g.L, MALL + .1, .1), g.p(g.L, MALL + .1, -.6), g.p(0, 45.6, -.6)])
    g = Wall(b, (11.6, 40.9), BAY_); x0, y0 = w((11.0, 47)); b.box('hut', (x0 - 1, y0 - .5, BAYTOP - 1.3), (x0 + 6.5, y0 + 9, 56.6)); b.box('deck', (x0 - 1.2, y0 - .7, 56.6), (x0 + 6.7, y0 + 9.2, 56.9))
    for x, y, X_, Y_, z, s in ((-6, 48, 8, 64, BAYTOP - 1.3, 1.0), (-34, 46, -9, 64.5, MALL - 1.2, 1.0), (-15, 71, 11.5, 90, MALL - 1.2, 1.0), (1, 92, 12, 105, MALL - 1.2, 1.0), (14.5, 68, 22.5, 125, SIDE - 1.2, .9), (-35, 20, -31, 42, 19.2, .8)): C.roof(b, *w((x, y)), *w((X_, Y_)), z, round(x * 3 + y), share=s)
    x0, y0, x1, y1 = *w((-5.5, 37.5)), *w((5.0, 46)); b.box('steel', (x0, y0, BAYTOP - 1.3), (x1, y1, BAYTOP - .6)); [b.poly('skylight', [(x0 + (x1 - x0) * k / 6 + .1, y0 + .2, BAYTOP - .5 + (.9 if k % 2 else 0)), (x0 + (x1 - x0) * (k + 1) / 6 - .1, y0 + .2, BAYTOP - .5 + (0 if k % 2 else .9)), (x0 + (x1 - x0) * (k + 1) / 6 - .1, y1 - .2, BAYTOP - .5 + (0 if k % 2 else .9)), (x0 + (x1 - x0) * k / 6 + .1, y1 - .2, BAYTOP - .5 + (.9 if k % 2 else 0))]) for k in range(6)]


def entrance(b, late):
    """under the tower's corner: the way in behind great round columns, the long ledge over it, the picture box on the glass side."""
    A, Bp, G = T1[1], T1[2], T1[3]; a = Wall(b, (-7.8, 0), A); c = Wall(b, A, Bp); g = Wall(b, Bp, G)
    P = [(-7.8, 0), A, Bp, G]; out = lambda d, e=0: [(-7.8, -d), (d * .4, -d), (3.4 + d, 3.2 - d * .45), (3.7 + d, 19.1)]
    for d, z0, z1, m in ((.55, 7.5, 7.9, 'mould'), (1.0, 7.9, 8.5, 'ledge'), (.4, 8.5, 9.0, 'mould')): q = out(d) + [(3.4, 19.1), (3.1, 3.4), (-.2, .3), (-7.8, .3)]; b.plate(m, [(*w(p), z0) for p in q], (0, 0, z1 - z0))
    ceil = [(-7.8, 0), A, Bp, G, (-6, 19.1), (-7.8, 19.1)]; [b.poly('soffit', [(*w(p), 7.5) for p in q]) for q in slabs([ceil])]
    for p in ((-6.9, 1.2), (-.6, 1.3), (2.3, 4.0), (2.5, 11.2), (2.6, 18.0)): x, y = w(p); b.tube('granite2', [(x, y, 0), (x, y, 7.5)], 1.05, 20); b.tube('mould', [(x, y, 0), (x, y, .6)], 1.3, 20); b.tube('mould', [(x, y, 7.0), (x, y, 7.5)], 1.25, 20)
    for p, q in (((-7.8, 5.5), (-2.4, 5.5)), ((-2.4, 5.5), (-1.4, 6.6)), ((-1.4, 6.6), (-1.4, 19.1)), ((-7.8, 0), (-7.8, 5.5))):
        f = Wall(b, p, q); f.quad('shop_warm', 0, f.L, 0, 7.5, 0); [f.bar('bronze', u - .07, u + .07, 0, 7.5, 0, .12) for u in np.arange(0, f.L + .1, max(1.2, f.L / max(1, round(f.L / 1.5))))]; f.bar('bronze', 0, f.L, 3.0, 3.25, 0, .15)
    for x, y in [(-6, 3.5), (-3.5, 3.5), (-1, 4.2), (.6, 6.6), (.6, 9), (.6, 11.6), (.6, 14.2), (.6, 16.8), (-4.8, 1.6), (-2.6, 1.6), (1.9, 7.8), (1.9, 14.6)]: p = w((x, y)); b.tube('spot', [(*p, 7.42), (*p, 7.5)], .22, 8)
    # the box that carries the great picture; the dark band below it
    u0, u1, z0, z1, d = 2.4, 15.6, 12.6, 23.4, 1.5; g.bar('mould', u0, u1, z0, z1, 0, d); g.quad('poster', u0 + .3, u1 - .3, z0 + .5, z1 - .3, d + .03); g.ring('bronze', rect(u0 + .1, u1 - .1, z0 + .3, z1 - .1), rect(u0 + .35, u1 - .35, z0 + .55, z1 - .35), d, d + .12)
    for e, v0, v1 in ((.5, z0 - .5, z0 + .1), (.9, z0 - 1.0, z0 - .5), (.3, z0 - 1.5, z0 - 1.0)): g.bar('ledge' if e == .9 else 'mould', u0 - e, u1 + e, v0, v1, 0, d + e)
    g.bar('dark', 1.2, 15.7, 8.9, 11.0, 0, .5); [g.bar('bronze', u - .05, u + .05, 8.9, 11.0, .5, .62) for u in np.arange(1.2, 15.8, 1.45)]; g.bar('gold', 1.2, 15.7, 10.95, 11.1, .4, .7)


def clock(b):
    """the clock tower in the square: an eight-sided plinth of granite, a cage of bronze with bells in it, a clock to each side."""
    x, y = w(CLOCK); oct_ = lambda r, t=math.pi / 8: [(x + r * math.cos(t + math.pi / 4 * k), y + r * math.sin(t + math.pi / 4 * k)) for k in range(8)]; lid = lambda m, r, z0, z1: b.plate(m, [(*p, z0) for p in oct_(r)], (0, 0, z1 - z0))
    lid('granite', 2.9, 0, .7); lid('granite2', 2.35, .7, 3.5); lid('mould', 2.75, 3.5, 3.85); lid('ledge', 2.5, 3.85, 4.1); lid('granite', 1.9, 4.1, 4.3)
    for s, (dx, dy) in enumerate(((0, -1), (1, 0), (0, 1), (-1, 0))): f = Face(b, (x + dx * 2.17, y + dy * 2.17, 0), (-dy, dx, 0), (dx, dy, 0)); f.box('bronze', -.55, .55, 1.5, 2.7, 0, .06); f.box('gold', -.38, .38, 1.68, 2.52, .05, .09)
    at = lambda r, a, z: (x + r * math.cos(a), y + r * math.sin(a), z); R = 1.45
    for k in range(8): a = math.pi / 8 + math.pi / 4 * k; b.tube('bronze', [at(R, a, 4.3), at(R, a, 6.1)], .11, 6)
    for z, r in ((6.1, R), (6.7, 1.38), (7.15, 1.12), (7.5, .72)): b.tube('bronze', [at(r, math.pi * 2 * k / 20, z) for k in range(21)], .07, 5)
    for k in range(12): a = math.pi * 2 * k / 12; b.tube('bronze', [at(R * math.cos(t), a, 6.1 + 1.65 * math.sin(t)) for t in np.linspace(0, math.pi / 2, 7)], .05, 4)
    b.ball('gold', (x, y, 7.95), .2, 10, 7); b.lathe('bronze', x, y, [(.75, 5.35), (.62, 5.6), (.5, 6.0), (.2, 6.25)], 12); [b.lathe('copper', *at(.85, math.pi * 2 * k / 6, 0)[:2], [(.2, 6.15), (.16, 6.35), (.06, 6.5)], 8) for k in range(6)]
    for k in range(4): a = -math.pi / 2 + math.pi / 2 * k; n = V((math.cos(a), math.sin(a), 0)); c = V(at(1.5, a, 5.75)); b.tube('bronze', [c - n * .15, c + n * .22], .66, 22); b.tube('face', [c + n * .22, c + n * .25], .56, 22); r = V((-n.y, n.x, 0)); [b.tube('black', [c + n * .27, c + n * .27 + (r * math.sin(t) + V((0, 0, math.cos(t)))) * q], e, 4) for t, q, e in ((1.15, .30, .04), (5.4, .44, .03))]; [b.tube('black', [c + n * .26 + (r * math.sin(t) + V((0, 0, math.cos(t)))) * .42, c + n * .26 + (r * math.sin(t) + V((0, 0, math.cos(t)))) * .52], .025, 4) for t in np.arange(12) * math.pi / 6]


def square(b, rnd):
    """the lot: brick-red pavement round the building, the square of pink granite three steps up, trees in beds along the street."""
    b.box('curb', (0, 0, -.8), (LX, LY, -.06)); b.box('pave', (.8, .8, -.8), (LX - .8, LY - .8, 0)); [b.box('joint', (4.0 * k - .05, .8, -.05), (4.0 * k + .05, LY - .8, .005)) for k in range(1, 20)]; [b.box('joint', (.8, 4.0 * k - .05, -.05), (LX - .8, 4.0 * k + .05, .006)) for k in range(1, 35)]
    c = w((9, 15)); ring = lambda r, e=0.0: [(max(-8.5 + OX, min(LX - 4.0 - e, c[0] + r * math.cos(t))), max(3.2 + e, c[1] + r * math.sin(t))) for t in np.linspace(-2.45, 1.05, 40)] + [w((18, 46)), w((5, 34)), w((-8.5, 3))]
    for k, r in enumerate((30.6, 29.8, 29.0)): b.plate('pave' if k % 2 else 'pave2', [(x, y, -.05) for x, y in ring(r, .6 * k)], (0, 0, .05 + .15 * (k + 1)))
    z = .45; b.plate('pave2', [(x, y, z - .02) for x, y in ring(28.6, 1.5)], (0, 0, .03))
    for r in (7, 12, 17, 22): q = [p for p in ((c[0] + r * math.cos(t), c[1] + r * math.sin(t)) for t in np.linspace(-1.9, .75, 30)) if p[1] > 4 and p[0] < LX - 5]; [b.poly('pave', [(*q[i], z + .02), (*q[i + 1], z + .02), (q[i + 1][0] + (q[i + 1][0] - c[0]) / r * 1.1, q[i + 1][1] + (q[i + 1][1] - c[1]) / r * 1.1, z + .02), (q[i][0] + (q[i][0] - c[0]) / r * 1.1, q[i][1] + (q[i][1] - c[1]) / r * 1.1, z + .02)]) for i in range(len(q) - 1)]
    for x0, y0, x1, y1, t in ((67, 37, 72, 53, 3), (68.5, 60, 72.5, 74, 2), (68.5, 84, 72.5, 98, 2), (68.5, 108, 72.5, 122, 2), (6, 3.5, 20, 7.5, 3), (1.8, 18, 4.6, 32, 2)): C.bed(b, x0, y0, x1, y1, 0, rnd); [C.broadleaf(b, x0 + (x1 - x0) * ((k + .5) / t if x1 - x0 > y1 - y0 else .5), y0 + (y1 - y0) * ((k + .5) / t if y1 - y0 >= x1 - x0 else .5), .7, rnd.uniform(6.5, 8.5), rnd) for k in range(t)]
    for x, y in ((56, 24), (60, 30), (63, 38)): b.tube('granite2', [(x, y, z), (x, y, z + .5)], 1.3, 18); b.tube('soil', [(x, y, z + .5), (x, y, z + .54)], 1.0, 14); C.broadleaf(b, x, y, z + .4, rnd.uniform(5, 6.4), rnd)
    for x, y, a in ((52, 12, 0), (66, 27, 1.2), (57, 35, .8)): b.box('granite2', (x - 1.6, y - .35, z), (x + 1.6, y + .35, z + .45))
    for x, y, to in ((30, 2.0, (0, 1)), (52, 2.0, (0, 1)), (77.6, 22, (-1, 0)), (77.6, 56, (-1, 0)), (77.6, 79, (-1, 0)), (77.6, 103, (-1, 0)), (77.6, 128, (-1, 0)), (2.2, 42, (1, 0)), (2.2, 74, (1, 0)), (2.2, 106, (1, 0)), (26, 138, (0, -1)), (56, 138, (0, -1)), (8, 1.9, (0, 1))): C.light(b, x, y, 0, to, 7.5)
    for k in range(9): b.tube('steel', [(77.8, 30 + 2.2 * k, 0), (77.8, 30 + 2.2 * k, .95)], .16, 8)
    # the wrought iron lamps with curled arms
    for x, y in ((44.5, 4.6), (70.5, 15.5)): b.tube('black', [(x, y, .3), (x, y, 7.2)], [.14, .08], 8); q = [(x + 1.15 * (1 - math.cos(t)), y, 7.2 + 1.15 * math.sin(t)) for t in np.linspace(0, math.pi, 12)]; b.tube('black', q, .07, 6); b.lathe('black', x + 2.3, y, [(.55, 6.75), (.4, 7.0), (.1, 7.25)], 12); b.ball('lamp', (x + 2.3, y, 6.72), .34, 8, 5, .6)


NAME, LATIN = '時代廣場', 'TIMES SQUARE'


def signs(b, coll, mats):
    """on the stone face: the name down it in bronze, the English under; over the shops; on the picture box a picture of the town's own."""
    n = [0]; f = Wall(b, T1[0], T1[1])
    def put(text, font, h, f, u, v, m, d=.10, weight=0.0): n[0] += 1; K.letters(text, font, h, lambda a, c: f.p(u + a, v + c, d), mats[m], coll, f'Sign {n[0]}', weight=weight, solid=weight > 0)
    for k, t in enumerate(NAME): put(t, Y.ZH, 3.7, f, f.L - 10.2, 40.9 - 5.0 * k, 'letter', .34, .03)
    put(LATIN, looks.SONG, 1.45, f, f.L - 9.7, 21.3, 'letter', .30, .02)
    g = Wall(b, ARCH_, BAY_); put(NAME + '  ' + LATIN, Y.ZH, .62, g, 8.15, 6.8, 'letter', .53, .01)


def build(look='grey', pose='port'):
    import bpy
    K.reset_scene(40); coll = bpy.data.collections.new('Times Square'); bpy.context.scene.collection.children.link(coll); b = Batch(); rnd, late = random.Random(1994), random.Random(46); C.LAMPS.clear()
    square(b, rnd); tower_one(b, rnd, late); tower_two(b, rnd, late); arched(b, late); splayed(b, late); mall(b, rnd, late); entrance(b, late); clock(b)
    B.GREY = {'granite': .52, 'granite2': .60, 'seam': .36, 'ledge': .66, 'mould': .58, 'mull': .44, 'dark': .10, 'louvre': .12, 'slot': .06, 'bronze': .18, 'letter': .14, 'copper': .3, 'gold': .5, 'face': .9, 'black': .06, 'steel': .5, 'deck': .38, 'inner': .12, 'pave': .46, 'pave2': .56, 'joint': .36, 'soffit': .6, 'spot': .9, 'screen': .12, 'poster': .74, 'sign': .8, 'white': .84, 'red': .3, 'bench': .3, 'skylight': .2,
              **{n: {'glass': .17, 'glass2': .20, 'glass3': .14, 'curtain': .24, 'curtain2': .28, 'shop': .14}[n.split('_')[0]] for n in DAY if n.split('_')[0] in ('glass', 'glass2', 'glass3', 'curtain', 'curtain2', 'shop')}}
    M = B.materials({**parks.DAY, **DAY, **{k: v for k, v in C.MATS.items() if k not in DAY}}, look); signs(b, coll, M); obs = b.write(M, coll)
    if look != 'grey':
        import timessquare_paint; timessquare_paint.dress(M, obs, coll, look, sys.modules[__name__])
    return coll


ACROSS, WIDE, HIGH = 1024, 1024, 2048
LOT, BASE, TALL, PIECES = (0.0, 0.0, LX, LY), 0.0, 200, ((0, 0, 3, 3), (3, 0, 4, 1), (3, 1, 4, 2), (3, 2, 4, 3), (0, 3, 4, 7))
PAGE = dict(title='時代廣場　線稿', note='一格地 20 米，成幅地 4 × 7 格；廣場喺正面右手角', box=(-24, 104, -12, 146, -2, 203), scale=7, names={'north': '正面（左下）', 'west': '右面（右下，商店街嗰邊；前段有相，後段估計）', 'south': '背面（估計）', 'east': '左面（估計）', 'top': '俯視（右下角係廣場）'}, dims=[
    ('north', (-10, 0, 0), (-10, 0, TOP1), '一座 193.9 米', 0, -30), ('north', (90, 0, 0), (90, 0, TOP2), '二座 168.8 米', 0, 40), ('west', (0, 131 + 12, 0), (0, 131 + 12, SIDE), '商場 49 米', 0, 0),
    ('top', (0, -5, 0), (80, -5, 0), '地 80 米（4 格）', 0, 20), ('top', (-10, 0, 0), (-10, 140, 0), '地 140 米（7 格）', 0, 0)])
VIEWS = {**{f'g_{n}': ((x * .612, y * .612, .5), 292, (40, 70, 72), (1500, 2100)) for n, x, y in (('a', 1, -1), ('b', -1, -1), ('c', -1, 1), ('d', 1, 1))},
         'corner': ((.66, -.72, .22), 92, (50, 30, 24), (1700, 1350)), 'arch': ((.80, -.56, .20), 62, (54, 42, 24), (1500, 1400)), 'crown': ((.66, -.70, .30), 76, (36, 40, 176), (1400, 1300)), 'heads': ((.60, -.68, .42), 120, (30, 70, 140), (1500, 1500)), 'clock': ((.62, -.74, .26), 24, (61, 12, 4), (1300, 1100))}

if __name__ == '__main__':
    B.views = lambda *a: {}; stage = K.stage
    def lowered(*a): st = stage(*a); st.objects['Floor'].location.z = -.85; return st
    K.stage = lowered
    B.REACH = 700; B.run(build, 'timessquare', LX, LY, TOP1, VIEWS, HERE)
