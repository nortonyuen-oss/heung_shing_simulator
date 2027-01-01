"""二期國金款高樓 (after Two International Finance Centre, 2003): four broad bays stepping in as they rise, lower blocks in the notched corners, a crown of curved fins.

python ifc.py [--look grey|day|night] [--out DIR] [--only view,view] [--samples 40] [--scale 1] [--save]

True to scale, in metres, on a lot of 80 x 80 (four tiles). Z up from the pavement, the front faces -Y. How it was measured: README.md."""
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

LEN = 80.0; CX = CY = 40.0
FL = 4.4                                                    # a storey
SAG = 1.6                                                   # how far a bay's face bows out
BAY = 13.5                                                  # half a bay's width; the notch beside it runs to SLOT, where the corner block begins
SLOT = 15.3
# (from which storey, how far out): the bays, the corner blocks; the notch lies BACK behind the corner block
BAYS = ((0, 28.0), (54, 27.1), (78, 24.4), (85, 21.8), (88, 19.3), (90, None))
CORNERS = ((0, 25.4), (40, 24.5), (68, 23.5), (76, 21.3), (83, 18.5), (87, None))
BACK = 1.8
LOUVRES = (30, 31, 52, 53, 66, 67)                          # the plant floors' dark bands
TOP = 412.0
FIN = ((19.1, 396.0), (18.9, 398.0), (18.0, 401.0), (16.6, 404.0), (14.7, 407.0), (12.3, 409.8), (9.1, TOP)), ((15.2, 396.0), (15.1, 398.0), (14.9, 401.0), (14.0, 404.0), (12.6, 407.0), (10.8, 409.8), (8.7, TOP))    # a fin's outer and inner edges: out from the middle, height

DAY = {'glass': ((.10, .18, .26), .08), 'glass2': ((.13, .22, .30), .08), 'glass3': ((.17, .26, .33), .10), 'mull': ((.62, .65, .67), .35), 'line': ((.58, .61, .63), .4), 'rack': ((.60, .66, .64), .4), 'spandrel': ((.27, .36, .42), .25), 'louvre': ((.035, .04, .045), .5), 'fin': ((.80, .81, .80), .4), 'white': ((.72, .73, .73), .45),
       'steel': ((.34, .35, .36), .45), 'deck': ((.33, .33, .32), .85), 'stone': ((.46, .44, .41), .6), 'granite2': ((.20, .20, .21), .55), 'step': ((.48, .47, .45), .75), 'smoke': ((.030, .038, .045), .2), 'shop': ((.06, .09, .09), .12), 'lawn': ((.085, .17, .04), .95), 'mark': ((.72, .72, .70), .7)}
DAY.update({f'{n}_{k}': DAY[n] for n in ('glass', 'glass2', 'glass3', 'shop') for k in looks.LIT})


class Wall:
    """an upright face: u to the reader's right from its middle, v up, d out. A bay's face is bent: its edges lie SAG behind its middle."""
    def __init__(self, b, x, y, n, bent=False): self.b, self.o, self.n = b, V((CX + x, CY + y, 0)), V((*n, 0)); self.r = V((-n[1], n[0], 0)); self.sag = SAG if bent else 0
    def p(self, u, v, d=0): return self.o + self.r * u + self.n * (d - self.sag * (u / BAY) ** 2) + V((0, 0, v))
    def cut(self, u0, u1): n = max(1, round((u1 - u0) / 3)) if self.sag else 1; return [(u0 + (u1 - u0) * k / n, u0 + (u1 - u0) * (k + 1) / n) for k in range(n)]
    def quad(self, m, u0, u1, v0, v1, d=0):
        for a, c in self.cut(u0, u1): self.b.poly(m, [self.p(a, v0, d), self.p(c, v0, d), self.p(c, v1, d), self.p(a, v1, d)])
    def bar(self, m, u0, u1, v0, v1, d0, d1):
        if not self.sag or u1 - u0 < 1.5: a, c = self.p(u0, v0, d0), self.p(u1, v1, d1); return self.b.box(m, [min(a[i], c[i]) for i in range(3)], [max(a[i], c[i]) for i in range(3)])
        q = self.cut(u0, u1); edge = [q[0][0], *(c for _, c in q)]; line = lambda v, d, us: [self.p(u, v, d) for u in us]
        self.quad(m, u0, u1, v0, v1, d1)
        self.b.poly(m, line(v1, d1, edge) + line(v1, d0, edge[::-1])); self.b.poly(m, line(v0, d0, edge) + line(v0, d1, edge[::-1]))
        for u, s in ((u0, 1), (u1, -1)): self.b.poly(m, [self.p(u, v, d) for v, d in ((v0, d0), (v0, d1), (v1, d1), (v1, d0))][::s])


def skin(w, u0, u1, k0, k1, rnd, late, louvred=False, teeth=0.0):
    """storeys k0 to k1 of curtain wall: panes, a pale spandrel and two lines at each floor, and a bright bar at every 1.35 m."""
    n = max(1, round((u1 - u0) / 1.35)); at = [u0 + (u1 - u0) * k / n for k in range(n + 1)]
    for k in range(k0, k1):
        z = FL * k; on = looks.floor(late, n // 3 + 1)
        for j in range(0, n, 3):
            m = rnd.choice(('glass', 'glass', 'glass2', 'glass3')); w.quad(f'{m}_{on[j // 3]}' if on[j // 3] else m, at[j], at[min(j + 3, n)], z, z + FL)
        if louvred and k in LOUVRES: w.quad('louvre', u0 + 1.35, u1 - 1.35, z + .9, z + FL - .2, .03)
        w.quad('spandrel', u0, u1, z, z + 1.0, .04); w.bar('line', u0, u1, z + 1.0, z + 1.16, 0, .16); w.bar('line', u0, u1, z - .02, z + .14, 0, .16)
    for u in at: w.bar('mull', u - .09, u + .09, FL * k0, FL * k1 + teeth, 0, .34)


def tower(b, rnd, late):
    way = ((0, -1), (1, 0), (0, 1), (-1, 0)); place = lambda n, out: (n[0] * out, n[1] * out)
    back = lambda k: max(o for s, o in CORNERS if o and (s <= k)) if False else [o for s, o in CORNERS if o and s <= k][-1] - BACK
    for n in way:
        for (k0, out), (k1, _) in zip(BAYS, BAYS[1:]):
            w = Wall(b, *place(n, out), n, True); skin(w, -BAY, BAY, k0, k1, rnd, late, True, .9)
            cuts = sorted({k0, k1, *(s for s, _ in CORNERS if k0 < s < k1)})
            for c0, c1 in zip(cuts, cuts[1:]):                                                          # the bay's cheeks, back to the notch
                edge = out - SAG; deep = edge - back(min(c0, 86))
                for s in (-1, 1): m = (-n[1] * s, n[0] * s); q = Wall(b, n[0] * (edge - deep / 2) + m[0] * BAY, n[1] * (edge - deep / 2) + m[1] * BAY, m); skin(q, -deep / 2, deep / 2, c0, c1, rnd, late)
            inner = ([o for _, o in BAYS if o and o < out] or [out - 3])[0]; w.bar('white', -BAY, BAY, FL * k1 - .1, FL * k1 + .25, inner - out - .4, .1)
    for sx in (-1, 1):
        for sy in (-1, 1):
            for (k0, out), (k1, _) in zip(CORNERS, CORNERS[1:]):
                mid = (SLOT + out) / 2; h = (out - SLOT) / 2; r = out - BACK
                for n, x, y in (((0, sy), sx * mid, sy * out), ((sx, 0), sx * out, sy * mid)): skin(Wall(b, x, y, n), -h, h, k0, k1, rnd, late, teeth=.7)
                for n, x, y in (((-sx, 0), sx * SLOT, sy * (out - BACK / 2)), ((0, -sy), sx * (out - BACK / 2), sy * SLOT)): skin(Wall(b, x, y, n), -BACK / 2, BACK / 2, k0, k1, rnd, late)
                g = (BAY + SLOT) / 2
                for n, x, y in (((0, sy), sx * g, sy * r), ((sx, 0), sx * r, sy * g)): skin(Wall(b, x, y, n), BAY - g, g - BAY, k0, k1, rnd, late)
                b.box('white', (min(CX + sx * (BAY - 1), CX + sx * (out - .2)), min(CY + sy * (BAY - 1), CY + sy * (out - .2)), FL * k1 - .3), (max(CX + sx * (BAY - 1), CX + sx * (out - .2)), max(CY + sy * (BAY - 1), CY + sy * (out - .2)), FL * k1 - .02))
            # between the corner block's roof and the crown: the notch, open, and dark glass behind it
            b.box('spandrel', (min(CX + sx * 12, CX + sx * 16.9), min(CY + sy * 12, CY + sy * 16.9), FL * 87 - .2), (max(CX + sx * 12, CX + sx * 16.9), max(CY + sy * 12, CY + sy * 16.9), FL * 89 + .4))


def crown(b):
    """nine curved fins to a side, the two outer ones short; the plant and the cleaning crane inside."""
    z = FL * 90; b.box('deck', (CX - 16.5, CY - 16.5, FL * 88), (CX + 16.5, CY + 16.5, FL * 89)); b.box('deck', (CX - 15, CY - 15, FL * 89), (CX + 15, CY + 15, z - .6))
    for n in ((0, -1), (1, 0), (0, 1), (-1, 0)):
        w = Wall(b, 0, 0, n, True)
        for k in range(9):
            u = (k - 4) * 3.05; cut = 407.0 if k in (0, 8) else 413; out, inn = [q for q in FIN[0] if q[1] <= cut], [q for q in FIN[1] if q[1] <= cut]
            if k in (0, 8): out[-1] = (14.2, 406.6)
            b.plate('fin', [w.p(u - .44, v, d) for d, v in [(19.2, z - 2.6), *out, *reversed(inn), (15.4, z - 2.6)]], w.r * .88)
        for v, d in ((z + .6, 15.0), (z + 5.0, 14.7), (z + 9.0, 13.2)): b.tube('fin', [w.p(-12.4, v, d), w.p(12.4, v, d)], .22, 6)
        for s in (-1, 1): b.tube('steel', [w.p(s * 12, z - .6, 12), w.p(s * 12, z + 8, 12)], .25, 6)
        b.tube('steel', [w.p(-12, z + 8, 12), w.p(12, z + 8, 12)], .25, 6)
    b.box('white', (CX - 9, CY - 8, z - .6), (CX + 7, CY + 9, z + 5.2)); b.box('louvre', (CX - 9.05, CY - 7, z + .4), (CX + 7.05, CY + 8, z + 3.8)); b.box('louvre', (CX - 8, CY - 8.05, z + .4), (CX + 6, CY + 9.05, z + 3.8)); b.box('steel', (CX - 3, CY - 4, z + 5.2), (CX + 3, CY + 3, z + 7.6))
    b.ball('white', (CX - 6, CY - 9.6, z + 6.6), 1.9, 14, 6, .5); b.tube('steel', [(CX - 6, CY - 9.6, z - .6), (CX - 6, CY - 9.6, z + 6)], .25, 6)
    b.tube('steel', [(CX + 8, CY + 6, z), (CX + 8, CY + 6, z + 9)], .5, 8); b.tube('steel', [(CX + 2, CY + 2, z + 8.6), (CX + 17.5, CY + 13.5, z + 9.6)], .42, 6)


def foot(b, rnd, late):
    """the bottom: a tall glass lobby, racks of sunshades over it; the paving, a canopy at the front, trees (the ground is estimated: the real one stands in a shopping mall)."""
    C.lot(b, 0, 0, LEN, LEN, 0); b.box('step', (CX - 31, CY - 31, 0), (CX + 31, CY + 31, .35))
    for n in ((0, -1), (1, 0), (0, 1), (-1, 0)):
        w = Wall(b, n[0] * 28.0, n[1] * 28.0, n, True)
        for k in range(6): u = -BAY + 27 * k / 6; w.quad('shop_warm' if late.random() < .7 else 'shop', u, u + 4.5, .35, 8.4, .40)
        for k in range(7): u = -BAY + 27 * k / 6; w.bar('stone', u - .55, u + .55, 0, 8.8, 0, .9)
        w.bar('stone', -BAY - .5, BAY + .5, 8.2, 9.2, 0, 1.0)
        for k in range(8): w.bar('rack', -BAY + .3, BAY - .3, 10.6 + 2.2 * k, 10.8 + 2.2 * k, .3, 1.7)
        for k in range(7): u = -BAY + .4 + 26.2 * k / 6; w.bar('rack', u - .12, u + .12, 9.2, 26.4, .3, 1.5)
        for s in (-1, 1):
            q = Wall(b, n[0] * 25.4 + w.r.x * s * 20.35, n[1] * 25.4 + w.r.y * s * 20.35, n); q.quad('granite2', -5.1, 5.1, 0, 4.4, .36)
            for u in (-3.4, 0, 3.4): q.quad('shop_cool' if rnd.random() < .5 else 'shop', u - 1.4, u + 1.4, .5, 3.9, .40)
    w = Wall(b, 0, -28.0, (0, -1)); w.bar('white', -8, 8, 5.4, 5.8, .9, 7.0); w.bar('steel', -8.1, 8.1, 5.0, 5.45, 6.7, 7.1)
    for u in (-7, -2.4, 2.4, 7): b.tube('steel', [w.p(u, 0, 6.6), w.p(u, 5.3, 6.6)], .2, 8); b.tube('steel', [w.p(u, 9, .9), w.p(u, 5.8, 6.4)], .09, 5)
    for x0, y0, x1, y1 in ((5, 4, 24, 7), (56, 4, 75, 7), (4, 74, 30, 76.6), (50, 74, 76, 76.6), (3.4, 14, 6.4, 34), (3.4, 46, 6.4, 66), (73.6, 14, 76.6, 34), (73.6, 46, 76.6, 66)):
        C.bed(b, x0, y0, x1, y1, 0, rnd, max(2, round(max(x1 - x0, y1 - y0) / 7)))
    for x in range(28, 54, 3): b.tube('steel', [(x, 3.0, 0), (x, 3.0, .9)], .22, 8)
    for x in (4, 27, 53, 76): C.light(b, x, 2.0, 0, (0, 1)); C.light(b, x, 78.2, 0, (0, -1))
    for y in (27, 53): C.light(b, 1.8, y, 0, (1, 0)); C.light(b, 78.2, y, 0, (-1, 0))


def build(look='grey', pose='port'):
    import bpy
    K.reset_scene(40); coll = bpy.data.collections.new('IFC tower'); bpy.context.scene.collection.children.link(coll); b = Batch(); rnd, late = random.Random(2003), random.Random(8)
    tower(b, rnd, late); crown(b); foot(b, rnd, late)
    B.GREY = {'mull': .62, 'line': .52, 'rack': .58, 'spandrel': .34, 'louvre': .07, 'fin': .74, 'white': .62, 'steel': .36, **{n + k: g for n, g in (('glass', .15), ('glass2', .18), ('glass3', .22), ('shop', .12)) for k in ('', *('_' + q for q in looks.LIT))}}
    M = B.materials({**DAY, **C.MATS}, look); obs = b.write(M, coll)
    if look != 'grey': paint.dress(M, obs, coll, look, sys.modules[__name__])
    return coll


ACROSS, HIGH = 1024, 4096
NEON, CROWNED = 1.0, True                                  # lit as in paint.crowned_night
GLOW = {'fin': .40, 'rack': .16}, (1.0, .88, .62)           # what shines enough at night to have a halo (game.py)
LOT, BASE, TALL, PIECES = (0.0, 0.0, LEN, LEN), 0.0, 420, ((0, 0, 4, 4),)
PAGE = dict(title='二期國金款高樓　線稿', note='一格地 20 米，成幅地 4 × 4 格；四面一樣，地面佈置係估計', box=(-15, 95, -15, 95, -3, 416), scale=6, names={'north': '正面', 'west': '側面（另外兩面一樣）', 'top': '俯視（下邊係正面）'}, dims=[('north', (-7, 0, 0), (-7, 0, TOP), '頂 412 米', 0, 0), ('west', (0, -7, 0), (0, -7, FL * 90), '玻璃幕牆頂 396 米', 0, 0), ('top', (0, -1, 0), (80, -1, 0), '地 80 米', 0, 16), ('top', (12, 83, 0), (68, 83, 0), '塔身 56 米', 0, -16), ('top', (-5, CY - BAY, 0), (-5, CY + BAY, 0), '弧面 27 米', 0, 0)])
VIEWS = {
    **{n: (w, 440, (40, 40, 206), (1000, 4000)) for n, w in (('north', (0, -1, 0)), ('west', (1, 0, 0)))}, 'top': ((0, 0, 1), 105, (40, 40, 0), (1300, 1300)),
    **{f'g_{n}': ((x * .612, y * .612, .5), 440, (40, 40, 178), (1000, 3500)) for n, x, y in (('a', 1, -1), ('b', -1, -1))},
    'crown': ((-.55, -.70, .46), 96, (40, 40, 372), (1400, 1400)), 'base': ((-.45, -.85, .30), 96, (40, 30, 16), (1700, 1000)), 'notch': ((-.66, -.70, .22), 82, (30, 30, 300), (1200, 1400)),
}

if __name__ == '__main__':
    B.views = lambda *a: {}; stage = K.stage
    def lowered(*a): st = stage(*a); st.objects['Floor'].location.z = -.85; return st
    K.stage = lowered
    B.REACH = 1100; B.run(build, 'ifc', 80, 80, 412, VIEWS, HERE)
