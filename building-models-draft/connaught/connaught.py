"""康樂大廈款 (after Connaught Centre, now Jardine House, 1973): a pale slab with 1,748 round windows, standing on V-shaped legs, under a hipped roof.

python connaught.py [--look grey|day|night] [--out DIR] [--only view,view] [--samples 40] [--scale 1] [--save]

True to scale, in metres, on a lot of 60 x 60 (three tiles). Z up from the pavement, the long front faces -Y. How it was measured: README.md."""
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', 'shuntak'), os.path.join(HERE, '..', 'harbourcity')]
import ferry as F
import city as C
import looks
import paint
import boat_kit as B
import vehicle_kit as K
from mathutils import Vector as V
from ship_kit import Batch

LEN = 60.0; CX, CY = 30.0, 32.0
HX, HY, CUT = 23.7, 14.4, .95                               # half the plan, the cut-off corner
PITCH, FL, ROWS = 3.66, 3.40, 46                            # a window's panel; storeys of windows
R0 = 9.9                                                    # the foot of the first row
LIP = R0 + FL * ROWS + 1.7                                  # 168.0, the top of the walls
SILL, TOP = 6.4, 178.5                                      # the head of the openings between the legs
RAD, DEEP, N = 1.02, .50, 16                                # a window: radius, how far the glass lies in, its corners
BLIND = 14                                                  # the plant floor's row of dark windows
OPEN = {True: ((-14.6, 0.0, 14.6), 4.1, 6.0), False: ((-6.4, 6.4), 3.2, 5.0)}         # the openings of a long and a short side: middles, half widths above and below

DAY = {'panel': ((.50, .555, .56), .42), 'panel2': ((.455, .51, .52), .42), 'seam': ((.26, .27, .28), .7), 'ring': ((.74, .75, .75), .25), 'reveal': ((.42, .43, .44), .4), 'glass': ((.05, .11, .13), .06), 'glass2': ((.07, .15, .17), .06), 'glass3': ((.10, .19, .21), .08), 'blind': ((.015, .017, .02), .5),
       'roof': ((.47, .48, .47), .6), 'ledge': ((.62, .62, .61), .5), 'deck': ((.46, .38, .28), .85), 'timber': ((.33, .18, .09), .7), 'steel': ((.34, .35, .36), .45), 'white': ((.72, .73, .73), .45), 'stone': ((.46, .44, .41), .6), 'step': ((.48, .47, .45), .75), 'smoke': ((.030, .038, .045), .2),
       'shop': ((.06, .09, .09), .12), 'mull': ((.30, .31, .32), .4), 'rust': ((.36, .15, .08), .7), 'lawn': ((.085, .17, .04), .95), 'flag': ((.03, .30, .28), .8), 'louvre': ((.05, .055, .06), .5)}
DAY.update({f'{n}_{k}': DAY[n] for n in ('glass', 'glass2', 'glass3', 'shop') for k in looks.LIT})
RING = [(math.cos(2 * math.pi * (k + .5) / N), math.sin(2 * math.pi * (k + .5) / N)) for k in range(N)]


class Wall:
    """an upright face: u to the reader's right from its middle, v up, d out."""
    def __init__(self, b, x, y, n): self.b, self.o, self.n = b, V((CX + x, CY + y, 0)), V((*n, 0)); self.r = V((-n[1], n[0], 0))
    def p(self, u, v, d=0): return self.o + self.r * u + self.n * d + V((0, 0, v))
    def poly(self, m, pts): self.b.poly(m, [self.p(*q) for q in pts])
    def quad(self, m, u0, u1, v0, v1, d=0): self.poly(m, [(u0, v0, d), (u1, v0, d), (u1, v1, d), (u0, v1, d)])
    def bar(self, m, u0, u1, v0, v1, d0, d1): a, c = self.p(u0, v0, d0), self.p(u1, v1, d1); self.b.box(m, [min(a[i], c[i]) for i in range(3)], [max(a[i], c[i]) for i in range(3)])


def window(w, u, v, wall, glass):
    """a panel with a round hole in it, a bright rim, the pane well in."""
    h, k = PITCH / 2, FL / 2
    def edge(c, s): q = min(h / abs(c) if c else 99, k / abs(s) if s else 99); return u + c * q, v + s * q
    out = []
    for i, (c, s) in enumerate(RING):
        out.append([edge(c, s)]); c2, s2 = RING[(i + 1) % N]; a, e = out[-1][0], edge(c2, s2)
        if abs(a[0] - e[0]) > 1e-4 and abs(a[1] - e[1]) > 1e-4: out[-1].append((u + math.copysign(h, c + c2), v + math.copysign(k, s + s2)))         # round the panel's corner
    at = lambda i, r, d: (u + RING[i % N][0] * r, v + RING[i % N][1] * r, d)
    for i in range(N):
        w.poly(wall, [at(i, RAD, 0), *((*q, 0) for q in out[i]), (*out[(i + 1) % N][0], 0), at(i + 1, RAD, 0)])
        w.poly('ring', [at(i, RAD, .07), at(i, RAD + .13, .07), at(i + 1, RAD + .13, .07), at(i + 1, RAD, .07)]); w.poly('ring', [at(i, RAD + .13, .07), at(i, RAD + .13, 0), at(i + 1, RAD + .13, 0), at(i + 1, RAD + .13, .07)])
        w.poly('reveal', [at(i, RAD, .07), at(i + 1, RAD, .07), at(i + 1, RAD - .06, -DEEP), at(i, RAD - .06, -DEEP)])
    w.poly(glass, [at(i, RAD - .05, -DEEP) for i in range(N)])


def office(late, n):
    """a floor after dark, as in the photographs: many dark, the lit ones in runs, white more often than yellow."""
    if late.random() < .34: return [None] * n
    yellow = late.random() < .30; return ['warm' if k and yellow else 'cool' if k == 'warm' else k for k in looks.floor(late, n)]


def slab(b, rnd, late):
    for n, out, half in (((0, -1), HY, HX), ((1, 0), HX, HY), ((0, 1), HY, HX), ((-1, 0), HX, HY)):
        w = Wall(b, n[0] * out, n[1] * out, n); cols = 12 if half == HX else 7; x0 = -cols * PITCH / 2; flat = half - CUT
        for r in range(ROWS):
            on = office(late, cols); tone = rnd.random() < .07
            for c in range(cols): k = rnd.choice(('glass', 'glass', 'glass2', 'glass3')); window(w, x0 + PITCH * (c + .5), R0 + FL * (r + .5), 'panel2' if tone else 'panel', 'blind' if r == BLIND else f'{k}_{on[c]}' if on[c] else k)
        for s in (-1, 1): u = sorted((s * flat, s * -x0)); w.quad('panel', *u, R0, LIP)
        w.quad('panel', x0, -x0, R0 + FL * ROWS, LIP); w.quad('panel', -flat, flat, SILL, R0)
        for r in range(ROWS + 1): w.quad('seam', -flat, flat, R0 + FL * r - .04, R0 + FL * r + .04, .012)
        for c in range(cols + 1): w.quad('seam', x0 + PITCH * c - .04, x0 + PITCH * c + .04, R0, LIP, .012)
        for r in (0, 15, 31): w.bar('ledge', -flat, flat, R0 + FL * r - .16, R0 + FL * r + .16, 0, .16)
        # the legs, and the openings between them
        mids, top, low = OPEN[half == HX];
        edges = [(-flat, -flat)]; [edges.extend(((m - low, m - top), (m + low, m + top))) for m in mids]; edges.append((flat, flat))
        for (a0, a1), (c0, c1) in zip(edges[::2], edges[1::2]): w.poly('panel', [(a0, 0, 0), (c0, 0, 0), (c1, SILL, 0), (a1, SILL, 0)])
        for m in mids:
            for s in (-1, 1): q = [(m + s * low, 0, 0), (m + s * low, 0, -3), (m + s * top, SILL, -3), (m + s * top, SILL, 0)]; w.poly('reveal', q[::-s])
            w.poly('reveal', [(m - top, SILL, -3), (m + top, SILL, -3), (m + top, SILL, 0), (m - top, SILL, 0)])
            for k in range(4): u = m - low + low * k / 2; w.quad('shop_warm' if late.random() < .75 else 'shop', u, u + low / 2, .2, SILL, -3.0)
            for k in range(5): u = m - low + low * k / 2; w.bar('mull', u - .08, u + .08, .2, SILL, -3, -2.8)
            w.bar('mull', m - low, m + low, 3.3, 3.5, -3, -2.8)
    for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):                                                                       # the cut-off corners
        a, c = (CX + sx * (HX - CUT), CY + sy * HY), (CX + sx * HX, CY + sy * (HY - CUT)); a, c = (a, c) if sx * sy < 0 else (c, a); b.poly('ledge', [(*a, 0), (*c, 0), (*c, LIP), (*a, LIP)])
    b.box('step', (CX - HX + 3, CY - HY + 3, 0), (CX + HX - 3, CY + HY - 3, .2))


def head(b):
    """over the walls: an open gutter, a storey of glass set back, the hipped roof with its flat top."""
    o = lambda i: [(CX - HX + i + CUT, CY - HY + i), (CX + HX - i - CUT, CY - HY + i), (CX + HX - i, CY - HY + i + CUT), (CX + HX - i, CY + HY - i - CUT), (CX + HX - i - CUT, CY + HY - i), (CX - HX + i + CUT, CY + HY - i), (CX - HX + i, CY + HY - i - CUT), (CX - HX + i, CY - HY + i + CUT)]
    e, i = o(0), o(.7)
    for k in range(8): m = (k + 1) % 8; b.poly('ledge', [(*e[k], LIP), (*e[m], LIP), (*i[m], LIP), (*i[k], LIP)]); b.poly('ledge', [(*i[m], LIP - 1.4), (*i[k], LIP - 1.4), (*i[k], LIP), (*i[m], LIP)])
    b.poly('deck', [(*q, LIP - 1.4) for q in i])
    x, y = 20.4, 11.1; b.box('smoke', (CX - x, CY - y, LIP - 1.4), (CX + x, CY + y, LIP + 1.9))
    for s in (-1, 1):
        for k in range(8): u = -x + 2 * x * (k + .5) / 8; b.box('rust', (CX + u - .6, CY + s * y - .12, LIP - 1.4), (CX + u + .6, CY + s * y + .12, LIP + 1.9))
        for k in range(4): u = -y + 2 * y * (k + .5) / 4; b.box('rust', (CX + s * x - .12, CY + u - .6, LIP - 1.4), (CX + s * x + .12, CY + u + .6, LIP + 1.9))
        for k in range(9): u = -16 + 4 * k; b.tube('white', [(CX + u, CY + s * 12.3, LIP - 1.3), (CX + u, CY + s * 12.6, LIP + .9), (CX + u, CY + s * 14.5, LIP + 1.1)], .09, 5)
    ex, ey, z0, z1 = 21.7, 12.4, LIP + 1.9, LIP + 2.8; b.box('ledge', (CX - ex, CY - ey, z0), (CX + ex, CY + ey, z1)); b.box('seam', (CX - ex - .03, CY - ey - .03, z0 + .28), (CX + ex + .03, CY + ey + .03, z0 + .36))
    tx, ty, z2 = 14.5, 5.4, TOP; P = lambda sx, sy, t: (CX + sx * (ex + (tx - ex) * t), CY + sy * (ey + (ty - ey) * t), z1 + (z2 - z1) * t)
    for a, c in (((-1, -1), (1, -1)), ((1, -1), (1, 1)), ((1, 1), (-1, 1)), ((-1, 1), (-1, -1))):
        b.poly('roof', [P(*a, 0), P(*c, 0), P(*c, 1), P(*a, 1)]); out = V(((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, 1.0)).normalized() * .03
        for k in range(1, 9): t = k / 9; b.tube('seam', [V(P(*a, t)) + out, V(P(*c, t)) + out], .035, 4)
        n = 22 if a[1] == c[1] else 12
        for k in range(1, n): q = k / n; f = lambda t: V(P(*a, t)).lerp(V(P(*c, t)), q) + out; b.tube('seam', [f(0), f(1)], .025, 4)
        b.tube('ledge', [P(*a, 0), P(*a, 1)], .16, 6)
    b.box('deck', (CX - tx + .5, CY - ty + .5, z2 - .9), (CX + tx - .5, CY + ty - .5, z2 - .5))
    for a, c in (((-tx, -ty), (tx, -ty + .5)), ((-tx, ty - .5), (tx, ty)), ((-tx, -ty), (-tx + .5, ty)), ((tx - .5, -ty), (tx, ty)), ((-9.6, -ty), (-9.2, ty)), ((1.5, -ty), (1.9, ty))): b.box('ledge', (CX + a[0], CY + a[1], z2 - .9), (CX + c[0], CY + c[1], z2))
    for u, v in ((-13.6, -4.6), (13.6, -4.6), (-13.6, 4.6), (13.6, 4.6), (0, 4.9)): b.tube('steel', [(CX + u, CY + v, z2), (CX + u, CY + v, z2 + .8)], .1, 6); b.box('louvre', (CX + u - .45, CY + v - .35, z2 + .7), (CX + u + .45, CY + v + .35, z2 + 1.4))
    C.chiller(b, CX - 4.6, CY + .5, z2 - .5); C.hut(b, CX + 7.5, CY + 1.0, z2 - .5, 4.5, 3.6, 2.2); b.tube('white', [(CX + 11.5, CY - 2, z2 - .5), (CX + 11.5, CY - 2, z2 + 5)], .07, 5)


def foot(b, rnd):
    """the square in front: the covered way out of the middle opening, timber terraces, a round garden on the west, flagpoles on the east (laid out after the photographs, trimmed to the lot)."""
    C.lot(b, 0, 0, LEN, LEN, 0); y = CY - HY
    b.box('stone', (CX - 5.2, y - 11, 2.9), (CX + 5.2, y - .1, 3.6)); b.box('smoke', (CX - 3.9, y - 10, 3.58), (CX + 3.9, y - 1.2, 3.72))
    for k in range(1, 6): v = y - 10 + 8.8 * k / 6; b.box('steel', (CX - 3.9, v - .08, 3.7), (CX + 3.9, v + .08, 3.82))
    b.box('steel', (CX - .08, y - 10, 3.7), (CX + .08, y - 1.2, 3.82))
    for sx in (-1, 1):
        for v in (y - 10.3, y - 5.5): b.box('stone', (CX + sx * 4.7 - .35, v - .35, 0), (CX + sx * 4.7 + .35, v + .35, 2.9))
        b.box('timber', (min(CX + sx * 7, CX + sx * 23), y - 7.5, 0), (max(CX + sx * 7, CX + sx * 23), y - .4, .35)); C.fence(b, (CX + sx * 7.2, y - 7.3), (CX + sx * 22.8, y - 7.3), .35)
        for k in range(6):
            x, v = CX + sx * (9 + 2.6 * k), y - 5.6 + 2.6 * (k % 2); b.tube('white', [(x, v, .35), (x, v, 1.1)], .06, 5); b.tube('white', [(x, v, 1.08), (x, v, 1.16)], .55, 10)
            for a in range(4): q = math.pi / 2 * a + .7; b.box('steel', (x + math.cos(q) - .22, v + math.sin(q) - .22, .35), (x + math.cos(q) + .22, v + math.sin(q) + .22, .85))
    C.bed(b, 3, 3, 22, 6.4, 0, rnd, 2); C.bed(b, 38, 3, 57, 6.4, 0, rnd, 2); C.bed(b, 8, 52.5, 27, 56.5, 0, rnd, 4); C.bed(b, 33, 52.5, 52, 56.5, 0, rnd, 4)
    for s in range(12): a0, a1 = math.pi * 2 * s / 16, math.pi * 2 * (s + 1) / 16; b.tube('stone', [(56.4 + 2.2 * math.cos(a0), 30 + 2.2 * math.sin(a0), .3), (56.4 + 2.2 * math.cos(a1), 30 + 2.2 * math.sin(a1), .3)], .28, 6)
    for v in (21, 24.5, 30, 36, 40): b.ball('leaf', (56.5, v, .5), .8, 10, 6)
    for k, v in enumerate((26, 31, 36)): b.tube('steel', [(3.2, v, 0), (3.2, v, 11)], .1, 6); b.box('flag' if k == 1 else 'white', (3.25, v, 9.3), (3.3, v + 2.3, 10.8))
    C.bed(b, 2, 10, 4.6, 22, 0, rnd, 2); C.bed(b, 2, 42, 4.6, 51, 0, rnd, 2)
    for x in (4, 25, 35, 56): C.light(b, x, 1.7, 0, (0, 1)); C.light(b, x, 58.3, 0, (0, -1))
    for v in (14, 46): C.light(b, 58.4, v, 0, (-1, 0))


def build(look='grey', pose='port'):
    import bpy
    K.reset_scene(40); coll = bpy.data.collections.new('Connaught tower'); bpy.context.scene.collection.children.link(coll); b = Batch(); rnd, late = random.Random(1973), random.Random(52)
    slab(b, rnd, late); head(b); foot(b, rnd)
    B.GREY = {'panel': .56, 'panel2': .53, 'seam': .30, 'ring': .74, 'reveal': .42, 'blind': .03, 'roof': .55, 'ledge': .62, 'deck': .40, 'timber': .32, 'rust': .25, 'white': .62, 'steel': .36, 'mull': .32, 'flag': .4, 'louvre': .07, **{n + k: g for n, g in (('glass', .10), ('glass2', .13), ('glass3', .16), ('shop', .12)) for k in ('', *('_' + q for q in looks.LIT))}}
    M = B.materials({**DAY, **C.MATS}, look); obs = b.write(M, coll)
    if look != 'grey': paint.dress(M, obs, coll, look, sys.modules[__name__])
    return coll


ACROSS, HIGH = 1024 * 4 / 3, 4096                           # the game's picture: 1024 pixels across the three tiles
LOT, BASE, TALL, PIECES = (0.0, 0.0, LEN, LEN), 0.0, 188, ((0, 0, 3, 3),)
NEON, ROUND = 1.0, True                                    # lit as in paint.round_night
GLOW = {'ring': .12, 'glass_cool': .38, 'glass2_cool': .38, 'glass3_cool': .38, 'glass_warm': .26, 'glass2_warm': .26, 'glass3_warm': .26}, (.86, .94, .96)             # what shines enough at night to have a halo (game.py)
PAGE = dict(title='康樂大廈款　線稿', note='一格地 20 米，成幅地 3 × 3 格；大樓前後一樣、左右一樣', box=(-10, 72, -10, 72, -3, 184), scale=9, names={'north': '正面（長邊，12 隻窗）', 'west': '側面（短邊，7 隻窗）', 'top': '俯視（下邊係正面）'}, dims=[
    ('north', (-5, 0, 0), (-5, 0, TOP), '頂 178.5 米', 0, 0), ('west', (0, -5, R0), (0, -5, LIP), '46 行窗', 0, 0), ('top', (0, -2, 0), (60, -2, 0), '地 60 米', 0, 16), ('top', (CX - HX, 63, 0), (CX + HX, 63, 0), '47.4 米', 0, -16), ('top', (-4, CY - HY, 0), (-4, CY + HY, 0), '28.8 米', 0, 0)])
VIEWS = {
    **{f'g_{n}': ((x * .612, y * .612, .5), 205, (30, 30, 76), (1100, 2050)) for n, x, y in (('a', 1, -1), ('b', -1, -1))},
    'crown': ((-.50, -.72, .50), 62, (30, 32, 166), (1400, 1100)), 'base': ((.45, -.85, .32), 66, (30, 24, 8), (1700, 1000)), 'window': ((-.35, -.90, .22), 16, (42, 17, 100), (1100, 1100)),
}

if __name__ == '__main__':
    B.views = lambda *a: {}; stage = K.stage
    def lowered(*a): st = stage(*a); st.objects['Floor'].location.z = -.85; return st
    K.stage = lowered
    B.REACH = 700; B.run(build, 'connaught', 60, 60, 180, VIEWS, HERE)
