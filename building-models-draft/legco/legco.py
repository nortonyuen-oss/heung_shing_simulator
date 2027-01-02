"""立法局大樓 (after the old Supreme Court of 1912, later the Legislative Council): a granite block with a colonnade on every side, two tiled roofs and a dome.

python legco.py [--look grey|day|night] [--out DIR] [--only view,view] [--samples 40] [--scale 1] [--save]

True to scale, in metres, on a lot of 80 x 60 (four tiles by three). Z up from the pavement, the pediment faces -Y. How it was measured: README.md."""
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
import vehicle_kit as K
from mathutils import Vector as V
from ship_kit import Batch, Face

LX, LY = 80.0, 60.0; CX, FY = 40.0, 13.5                    # the lot; the middle of the front
BAY, MID, END = 4.43, 11.07, 33.22                          # a bay, the last pilaster of the middle part, the corner piers
Y0, Y1 = 1.4, 36.6; SIDE = (Y1 - Y0) / 8                     # the rows of columns, front and back; a bay of the ends
FLOOR, RAIL, CAP, ENT, CORN, TOP = 6.3, 7.65, 9.72, 10.45, 11.95, 14.25        # the verandah and its balustrade, the capitals, the entablature, the cornice, the top of the parapet
DECK = 11.95; WIN = 30.1, 14.85, 4.9, 33.1                  # a wing's roof storey: out, in, front, back
EAVE, RIDGE = 15.6, 21.0; EX0, EX1, EY0, EY1, RX, RY0, RY1 = 13.9, 32.1, 3.2, 35.2, 22.9, 10.3, 28.1
BX, BY0, BY1, BTOP = 11.5, 10.3, 38.0, 19.2                 # the block under the dome
DY, DFOOT, RIM, CUP = 19.0, 18.3, 25.4, 33.2                 # the dome: its middle, foot, springing, the foot of the lantern
PEAK = 16.25

DAY = {'granite': ((.64, .585, .50), .8), 'granite2': ((.55, .50, .43), .8), 'trim': ((.70, .65, .565), .75), 'joint': ((.20, .18, .15), .9), 'inner': ((.47, .43, .37), .85), 'floor': ((.30, .15, .10), .8), 'deck': ((.36, .35, .33), .85), 'rooftile': ((.060, .050, .048), .55), 'hiptile': ((.20, .085, .055), .6), 'ridge': ((.040, .036, .036), .5),
       'bracket': ((.045, .028, .02), .7), 'slab': ((.36, .33, .27), .8), 'dome': ((.235, .20, .165), .7), 'rib': ((.33, .29, .24), .7), 'glass': ((.03, .04, .045), .1), 'wood': ((.10, .045, .025), .6), 'statue': ((.50, .47, .42), .7), 'white': ((.74, .74, .73), .5), 'yellow': ((.60, .42, .08), .5), 'pale': ((.52, .50, .46), .9), 'bench': ((.36, .18, .07), .6), 'iron': ((.03, .035, .035), .5), 'glaze': ((.045, .075, .072), .15)}
DAY.update({f'glass_{k}': DAY['glass'] for k in looks.LIT})
POLES = []                                                  # where the town's flag flies


class Wall(Face):
    """an upright face of the building: its middle in the building's own metres, n the way it looks; u to the reader's right."""
    def __init__(self, b, x, y, n): super().__init__(b, (CX + x, FY + y, 0), (-n[1], n[0], 0), (*n, 0))
    def poly(self, m, pts): self.b.poly(m, [self.p(*q) for q in pts])


def box(b, m, x0, y0, z0, x1, y1, z1): b.box(m, (CX + x0, FY + y0, z0), (CX + x1, FY + y1, z1))


def arch(w, mat, u, half, r, foot, spring, top, d0, d1, n=14, ring='trim', sill=None):
    """a stretch of wall `half` wide each way with a round-headed opening, d0 (in) to d1 (out) thick, and the stones round its head."""
    a = [(math.cos(math.pi * k / n), math.sin(math.pi * k / n)) for k in range(n + 1)]; c = [(u + r * x, spring + r * y) for x, y in a]
    for s in (-1, 1): w.box(mat, u + s * r, u + s * half, foot, spring, d0, d1)
    for d, s in ((d1, 1), (d0, -1)):
        for p, q in zip(c, c[1:]): w.poly(mat, [(*q, d), (*p, d), (p[0], top, d), (q[0], top, d)][::s])
        for s2 in (-1, 1): w.poly(mat, [(u + s2 * r, spring, d), (u + s2 * half, spring, d), (u + s2 * half, top, d), (u + s2 * r, top, d)][::s * s2])
    for p, q in zip(c, c[1:]): w.poly('inner', [(*p, d1), (*q, d1), (*q, d0), (*p, d0)])
    w.poly(mat, [(u - half, top, d0), (u + half, top, d0), (u + half, top, d1), (u - half, top, d1)])
    e = [(u + (r + .42) * x, spring + (r + .42) * y) for x, y in a]
    for k in range(n): w.poly(ring, [(*c[k + 1], d1 + .05), (*c[k], d1 + .05), (*e[k], d1 + .05), (*e[k + 1], d1 + .05)]); w.poly(ring, [(*e[k + 1], d1 + .05), (*e[k], d1 + .05), (*e[k], d1), (*e[k + 1], d1)])
    w.box(ring, u - .2, u + .2, spring + r - .02, spring + r + .55, d1, d1 + .14)
    for s in (-1, 1): w.box(ring, u + s * (r - .06), u + s * half, spring - .22, spring, d1, d1 + .08)


def sash(w, u, r, foot, spring, d, glass, n=10, bars=True):
    """a round-headed window or door in the wall behind: dark wood, panes."""
    c = [(u + r * math.cos(math.pi * k / n), spring + r * math.sin(math.pi * k / n)) for k in range(n + 1)]; pts = [(u - r, foot), (u + r, foot), *c]
    w.poly(glass, [(*q, d) for q in pts])
    for p, q in zip(pts[1:], pts[2:] + pts[:1]): w.b.tube('wood', [w.p(*p, d), w.p(*q, d)], .07, 4)
    if bars: w.box('wood', u - .045, u + .045, foot, spring + r, d - .02, d + .05); [w.box('wood', u - r, u + r, v - .04, v + .04, d - .02, d + .05) for v in (spring, (foot + spring) / 2)]


def balusters(w, u0, u1, z0, z1, d, mat='trim', k=.40):
    """a run of stone balusters between two pedestals."""
    w.box(mat, u0, u1, z0, z0 + .22, d - .19, d + .19); w.box(mat, u0, u1, z1 - .24, z1, d - .22, d + .22); n = max(1, round((u1 - u0) / k)); h = z1 - z0 - .46
    for i in range(n): u = u0 + (u1 - u0) * (i + .5) / n; w.b.tube(mat, [w.p(u, z0 + .22 + h * t, d) for t in (0, .12, .36, .78, 1)], [.075, .085, .125, .06, .09], 6, caps=False)


def column(w, u):
    """an Ionic column, unfluted, on a round base."""
    w.b.tube('trim', [w.p(u, v) for v in (.25, .5, .62, .8)], [.98, 1.0, .88, .84], 20); w.box('trim', u - 1.02, u + 1.02, 0, .27, -1.0, 1.0)
    w.b.tube('granite', [w.p(u, v) for v in (.8, 3.4, 6.6, CAP + .1)], [.80, .79, .73, .67], 20)
    w.b.tube('trim', [w.p(u, CAP - .12), w.p(u, CAP)], .73, 20)
    for s in (-1, 1): w.b.tube('trim', [w.p(u + s * .70, CAP + .26, -.74), w.p(u + s * .70, CAP + .26, .74)], .31, 12); w.b.tube('joint', [w.p(u + s * .70, CAP + .26, .74), w.p(u + s * .70, CAP + .26, .755)], .13, 8)
    w.box('trim', u - .74, u + .74, CAP + .14, CAP + .50, -.72, .72); w.box('trim', u - .86, u + .86, CAP + .50, ENT, -.84, .84)


def pier(w, u, half=.84, d0=-.84, d1=.84):
    """a square pier or pilaster."""
    w.box('granite', u - half, u + half, 0, ENT, d0, d1); w.box('trim', u - half - .16, u + half + .16, 0, .8, d0, d1 + .16)
    for v, h, o in ((CAP - .1, .12, .06), (CAP + .14, .22, .10), (ENT - .28, .28, .18)): w.box('trim', u - half - o, u + half + o, v, v + h, d0, d1 + o)


def verandah(w, bays, lit, first=True):
    """the bays of a colonnade: below an arcade, above a balustrade before the open floor."""
    for u, half in bays:
        arch(w, 'granite', u, half, 1.36, 0, 4.05, FLOOR, -.62, .10); w.box('trim', u - half, u + half, FLOOR - .30, FLOOR, -.62, .26)
        balusters(w, u - half + .72, u + half - .72, FLOOR, RAIL, -.12)
        for v in (2.0, 3.0): [w.box('joint', u + s * 1.4, u + s * half, v, v + .035, .10, .106) for s in (-1, 1)]


def shell(b, late):
    """everything between the pavement and the cornice, on the four sides."""
    g = lambda share=.5: 'glass' + ('_warm' if late.random() < share else '')
    wx, _, wy0, wy1 = WIN; fc = [(s * (MID + BAY * (k + .5)), BAY / 2) for s in (-1, 1) for k in range(5)]; mc = [(BAY * k, BAY / 2) for k in range(-2, 3)]
    box(b, 'inner', -wx, wy0, 0, wx, wy1, ENT); box(b, 'granite2', -END - 1.4, Y0 - 1.5, -.3, END + 1.4, Y1 + 1.5, .18); box(b, 'floor', -END, Y0, FLOOR - .28, END, Y1, FLOOR - .02)
    for front in (True, False):
        y, n = (Y0, (0, -1)) if front else (Y1, (0, 1)); w = Wall(b, 0, y, n); back = Wall(b, 0, wy0 if front else wy1, n); verandah(w, fc, late)
        for s in (-1, 1):
            for k in range(1, 5): column(w, s * (MID + BAY * k))
            pier(w, s * MID, .84, -3.4, .62)
        for u, half in mc:                                  # the middle: pilasters, arches, round-headed windows, a wall
            arch(w, 'granite', u, half, 1.36, 0, 4.05, FLOOR, -.62, .10); w.box('trim', u - half, u + half, FLOOR - .30, FLOOR, -.62, .30)
            arch(w, 'granite', u, half, .86, FLOOR, 8.85, ENT, -.62, .10, 12); balusters(w, u - .84, u + .84, FLOOR, RAIL - .1, -.05); sash(w, u, .88, FLOOR, 8.85, -.55, g(.6))
        for k in range(4): pier(w, BAY * (k - 1.5), .62, -.3, .42)
        for u, _ in fc + mc: sash(back, u, .95, .2, 3.1, .03, g(.75))
        for i, (u, _) in enumerate(fc):
            if i % 5 == 4: w2 = back; w2.b.tube('wood', [w2.p(u, 8.9, 0), w2.p(u, 8.9, .08)], .62, 16); w2.b.tube(g(.3), [w2.p(u, 8.9, .08), w2.p(u, 8.9, .10)], .5, 16)
            else: sash(back, u, .80, FLOOR + .1, 8.6, .03, g(.45))
    for s in (-1, 1):
        w = Wall(b, s * END, (Y0 + Y1) / 2, (s, 0)); back = Wall(b, s * wx, (Y0 + Y1) / 2, (s, 0)); bays = [(SIDE * (k - 3.5), SIDE / 2) for k in range(8)]; verandah(w, bays, late)
        for k in range(1, 8): column(w, SIDE * (k - 4))
        for i, (u, _) in enumerate(bays):
            if abs(u) < (wy1 - wy0) / 2 - 1: sash(back, u, .95, .2, 3.1, .03, g(.75)); sash(back, u, .80, FLOOR + .1, 8.6, .03, g(.45)) if i not in (1, 6) else back.box('wood', u - .6, u + .6, 7.4, 9.0, 0, .07)
        for v in (-9.6, 0, 9.6): back.b.tube('iron', [back.p(v, FLOOR, .1), back.p(v, ENT, .1)], .07, 5)
        for y in (Y0, Y1): box(b, 'granite', s * END - .86, y - .86, 0, s * END + .86, y + .86, ENT); box(b, 'trim', s * END - 1.02, y - 1.02, 0, s * END + 1.02, y + 1.02, .8); [box(b, 'trim', s * END - .86 - o, y - .86 - o, v, s * END + .86 + o, y + .86 + o, v + h) for v, h, o in ((CAP - .1, .12, .06), (CAP + .14, .22, .10), (ENT - .28, .28, .18))]
    # the beam over the columns, the teeth under the cornice, the cornice
    e = lambda m, o, z0, z1: box(b, m, -END - o, Y0 - o, z0, END + o, Y1 + o, z1)
    e('granite', .74, ENT, ENT + .55); e('trim', .82, ENT + .55, ENT + .66); e('granite', .74, ENT + .66, CORN - .42); e('trim', .98, CORN - .42, CORN - .26); e('trim', 1.62, CORN - .14, CORN + .06); e('trim', 1.78, CORN + .06, CORN + .26)
    for s, L, n, o in ((1, END, (0, -1), Y0), (-1, END, (0, 1), Y1)):
        w = Wall(b, 0, o, n); m = round(2 * L / .46); [w.box('trim', -L - .9 + (2 * L + 1.8) * k / m - .12, -L - .9 + (2 * L + 1.8) * k / m + .12, CORN - .30, CORN - .12, .7, 1.32) for k in range(m + 1)]
    for s in (-1, 1):
        w = Wall(b, s * END, (Y0 + Y1) / 2, (s, 0)); L = (Y1 - Y0) / 2; m = round(2 * L / .46); [w.box('trim', -L - .9 + (2 * L + 1.8) * k / m - .12, -L - .9 + (2 * L + 1.8) * k / m + .12, CORN - .30, CORN - .12, .7, 1.32) for k in range(m + 1)]
    box(b, 'deck', -END - .6, Y0 - .6, CORN, END + .6, Y1 + .6, CORN + .30)


def parapet(b):
    """pedestals over the columns, balusters between, on both wings; the middle of the front has the pediment, the back the block's own wall."""
    z = CORN + .26
    def run(w, us, d=.66, e=0.0):
        for a, c in zip(us, us[1:]): balusters(w, a + .62, c - .62, z + .42, TOP - .1, d)
        w.box('granite', us[0], us[-1], z, z + .44, d - .36, d + .36)
        for u in us: w.box('granite', u - .62, u + .62, z, TOP - .22, d - .40, d + .40); w.box('trim', u - .72 + e, u + .72 - e, TOP - .22 + e, TOP - e, d - .50 + e, d + .50 - e)
    for s in (-1, 1):
        for y, n in ((Y0, (0, -1)), (Y1, (0, 1))): w = Wall(b, 0, y, n); run(w, sorted(s * (MID + .9 + (END - MID - .5) * k / 5) for k in range(6)))
        run(Wall(b, s * END, (Y0 + Y1) / 2, (s, 0)), [(SIDE * (k - 4)) * 1.012 for k in range(9)], e=.012)


def slope(b, tile, a, c, c2, a2, step=.52):
    """a tiled slope from the eave a-c up to the ridge a2-c2 (the same point for an end): one surface and its rolls."""
    a, c, c2, a2 = (V((CX + p[0], FY + p[1], p[2])) for p in (a, c, c2, a2)); b.poly(tile, [a, c, c2, a2] if (a2 - c2).length > .01 else [a, c, c2]); along = (c - a).normalized(); L = (c - a).length; up = (c - a).cross(a2 - a).normalized() * .05; up = up if up.z > 0 else -up
    lo, hi = (a2 - a).dot(along), (c2 - a).dot(along); rise = (a2 - a) - along * lo
    for k in range(1, int(L / step)):
        u = k * step; t = min(1, u / lo if u < lo else 1, (L - u) / (L - hi) if u > hi else 1)
        if t > .03: p = a + along * u + up; b.tube(tile, [p, p + rise * t], .10, 4, caps=False)


def wing(b, s, late):
    """one wing above the verandah: a storey of its own, black brackets, the hipped roof with a chimney at each end of the ridge."""
    out, inn, y0, y1 = WIN; x0, x1 = sorted((s * inn, s * out)); box(b, 'inner', x0, y0, DECK, x1, y1, EAVE - .1); g = lambda: 'glass' + ('_warm' if late.random() < .35 else '')
    for (x, y, n), m, half in (((s * out, (y0 + y1) / 2, (s, 0)), 8, 14.1), (((x0 + x1) / 2, y0, (0, -1)), 3, 7.6), (((x0 + x1) / 2, y1, (0, 1)), 3, 7.6)):
        w = Wall(b, x, y, n)
        for k in range(m): u = half * 2 * ((k + .5) / m - .5) * (1 if m > 3 else .95); w.box('wood', u - .62, u + .62, DECK + 1.25, DECK + 2.85, 0, .08); w.box(g(), u - .5, u + .5, DECK + 1.35, DECK + 2.75, .08, .10); w.box('wood', u - .04, u + .04, DECK + 1.3, DECK + 2.8, .09, .13)
        for k in range(round(half * 2 / 1.9) + 1): u = -half + .4 + (half * 2 - .8) * k / round(half * 2 / 1.9); w.plate('bracket', [(u - .11, EAVE - 1.0), (u + .11, EAVE - 1.0), (u + .11, EAVE - .16), (u - .11, EAVE - .16)], 0, .45); w.box('bracket', u - .11, u + .11, EAVE - .42, EAVE - .14, 0, 1.5)
    ex0, ex1 = sorted((s * EX0, s * EX1)); rx = s * RX; box(b, 'bracket', ex0, EY0, EAVE - .16, ex1, EY1, EAVE - .02); z, t = EAVE, RIDGE
    A, D, E, G = (ex0, EY0, z), (ex1, EY0, z), (ex1, EY1, z), (ex0, EY1, z); P, Q = (rx, RY0, t), (rx, RY1, t)
    slope(b, 'hiptile', A, D, P, P); slope(b, 'rooftile', D, E, Q, P); slope(b, 'hiptile', E, G, Q, Q); slope(b, 'rooftile', G, A, P, Q)
    at = lambda p, h=.08: (CX + p[0], FY + p[1], p[2] + h)
    for p, q in ((A, P), (D, P), (E, Q), (G, Q), (P, Q)): b.tube('ridge', [at(p), at(q)], .24, 6)
    for p, q in ((A, D), (D, E), (E, G), (G, A)): b.tube('ridge', [at(p, -.02), at(q, -.02)], .13, 5)
    for y, o in ((RY0, -1), (RY1, 1)):
        box(b, 'granite', rx - 1.0, y - o * .2 - .65, t - 1.2, rx + 1.0, y - o * .2 + .65, t + 1.75); box(b, 'trim', rx - 1.2, y - o * .2 - .85, t + 1.75, rx + 1.2, y - o * .2 + .85, t + 2.05); [box(b, 'joint', rx - .75 + .55 * k, y - o * .2 - .67, t + .9, rx - .4 + .55 * k, y - o * .2 + .67, t + 1.45) for k in range(3)]
        # the small gable that airs the roof, half way down the end slope
        q = y + o * 1.9; zz = t - .75; r = [(rx - 1.3, q, zz - .75), (rx + 1.3, q, zz - .75), (rx, q, zz + .25)]; back = (rx, y + o * .3, zz + .25); pt = lambda p: (CX + p[0], FY + p[1], p[2])
        b.poly('bracket', [pt(p) for p in r]); [b.poly('rooftile', [pt(r[2]), pt((rx + i * 1.75, q + o * .35, zz - 1.02)), pt((rx + i * 1.3, y + o * .3, zz - .75)), pt(back)]) for i in (-1, 1)]; [b.tube('ridge', [pt((rx, q + o * .35, zz + .30)), pt((rx + i * 1.75, q + o * .35, zz - .98))], .10, 5) for i in (-1, 1)]
        box(b, 'bracket', rx - 1.2, q - .1, zz - 1.55, rx + 1.2, q + .1, zz - .7)


def pediment(b):
    """the middle of the front: the low gable with its half-round window and figures, blindfolded Justice at the top, the stone-slated roof behind."""
    w = Wall(b, 0, Y0, (0, -1)); z, a = CORN + .26, MID + 1.9; tip = PEAK - .30; b_ = lambda m, pts, d0, d1: w.plate(m, pts, d0, d1)
    b_('granite', [(-a + .9, z), (a - .9, z), (0, tip - .35)], -1.0, .62)
    for s in (-1, 1): b_('trim', [(s * a, z), (s * a, z + .30), (0, tip + .30), (0, tip - .28), (s * (a - 1.6), z)], .2, 1.55); b_('trim', [(s * a, z + .30), (s * a, z + .48), (0, tip + .48), (0, tip + .30)], .1, 1.80)
    n = 14; r = 1.55; c = [(r * math.cos(math.pi * k / n), z + .25 + r * math.sin(math.pi * k / n)) for k in range(n + 1)]; w.poly('glass_warm', [(*q, .66) for q in c]); e = [(x * 1.28, z + .25 + (y - z - .25) * 1.28) for x, y in c]
    for k in range(n): w.poly('trim', [(*c[k + 1], .80), (*c[k], .80), (*e[k], .80), (*e[k + 1], .80)]); w.poly('trim', [(*e[k + 1], .80), (*e[k], .80), (*e[k], .6), (*e[k + 1], .6)])
    w.box('wood', -.05, .05, z + .25, z + .25 + r, .66, .72); w.box('wood', -r, r, z + .2, z + .32, .66, .74)
    for s in (-1, 1):                                       # Mercy and Truth lying along the arch, wreaths further out
        b.tube('statue', [w.p(s * 3.1, z + .55, .8), w.p(s * 2.45, z + .95, .95), w.p(s * 1.75, z + 1.75, 1.0)], [.25, .42, .33], 8); b.ball('statue', w.p(s * 1.55, z + 2.25, 1.0), .25, 8, 6); b.tube('statue', [w.p(s * 1.9, z + 1.6, 1.1), w.p(s * 1.05, z + 2.2, 1.05)], .12, 6); b.tube('statue', [w.p(s * 2.4, z + .8, 1.05), w.p(s * 3.3, z + .45, 1.0)], .17, 6)
        b.tube('statue', [w.p(s * 5.0 + .48 * math.cos(t), z + 1.1 + .48 * math.sin(t), .68) for t in [math.pi * 2 * k / 14 for k in range(15)]], .11, 5)
    b.ball('statue', w.p(0, z + 2.25, .9), .35, 8, 6); w.box('statue', -.55, .55, z + 2.1, z + 2.5, .6, .95)
    # Justice
    f = V(w.p(0, 0, .45)); up = lambda x, h, d=0.0: f + V((x, -d, PEAK + h)); w.box('trim', -.75, .75, PEAK - .5, PEAK + .55, -.3, 1.2); w.box('trim', -.5, .5, PEAK + .55, PEAK + .95, -.05, .95)
    b.tube('statue', [up(0, .95), up(0, 1.7), up(0, 2.45), up(0, 2.95), up(0, 3.25)], [.46, .40, .30, .36, .15], 12); b.ball('statue', up(0, 3.45), .22, 10, 7); b.tube('statue', [up(.3, 3.0), up(.62, 2.75, .25), up(.72, 3.15, .55)], .09, 6); b.tube('iron', [up(.40, 3.15, .55), up(1.04, 3.15, .55)], .03, 4)
    for s in (-1, 1): b.tube('iron', [up(.72 + s * .32, 3.15, .55), up(.72 + s * .32, 2.65, .55)], .018, 4); b.tube('statue', [up(.72 + s * .32, 2.65, .55), up(.72 + s * .32, 2.58, .55)], .17, 8)
    b.tube('statue', [up(-.3, 3.0), up(-.58, 2.5, .2), up(-.5, 2.1, .45)], .09, 6); b.tube('iron', [up(-.5, 2.1, .45), up(-.62, .95, .5)], .045, 5)
    y0, y1 = Y0 - .9, BY0 - .2; rise = (PEAK - z - .1) / a
    for s in (-1, 1):
        pt = lambda u, y: (CX + s * u, FY + y, PEAK + .05 - rise * u); b.poly('slab', [pt(0, y0), pt(a, y0), pt(a, y1), pt(0, y1)]); lay = lambda u0, v0, u1, v1, r: b.tube('joint' if r < .05 else 'slab', [V(pt(u0, v0)) + V((0, 0, .03)), V(pt(u1, v1)) + V((0, 0, .03))], r, 4)
        for k in range(1, 15): lay(a * k / 15, y0 + .9, a * k / 15, y1, .045)
        for k in range(1, 10): lay(0, y0 + .9 + (y1 - y0 - .9) * k / 10, a, y0 + .9 + (y1 - y0 - .9) * k / 10, .09)


def block(b, late):
    """the square block that carries the dome: a step in front, round windows, big arched lights on its sides, a balustrade at the back."""
    box(b, 'granite', -BX, BY0, DECK, BX, Y1 - .6, DFOOT); box(b, 'granite', -BX, Y1 - .7, ENT, BX, BY1 - .6, DFOOT); box(b, 'deck', -BX + .6, BY0 + .6, DFOOT, BX - .6, BY1 - 1.1, DFOOT + .06)
    for o, z0, z1 in ((.18, 17.1, 17.3), (.34, 17.3, 17.55)): box(b, 'trim', -BX - o, BY0 - o, z0, BX + o, BY1 - .6 + o, z1)
    for x0, y0, x1, y1, e in ((-BX, BY0, BX, BY0 + .55, 0), (-BX + .005, BY0 + .5, -BX + .55, 27, .015), (BX - .55, BY0 + .5, BX - .005, 27, .015)): box(b, 'granite', x0, y0, DFOOT, x1, y1, BTOP - .2); box(b, 'trim', x0 - .1, y0 - .1, BTOP - .2, x1 + .1, y1 + .1, BTOP - e)
    for w, us in ((Wall(b, 0, BY1 - .9, (0, 1)), [-11.2 + 22.4 * k / 5 for k in range(6)]), *((Wall(b, s * (BX - .28), 32.2, (s, 0)), [-5.0, -.4, 4.2]) for s in (-1, 1))):
        for a, c in zip(us, us[1:]): balusters(w, a + .5, c - .5, DFOOT, BTOP - .05, 0)
        for u in us: w.box('granite', u - .5, u + .5, DFOOT, BTOP + .1 + .01 * (w.n.x + 1), -.3 - .01 * w.n.x, .3 + .01 * w.n.x)
    box(b, 'granite', -7.9, 8.1, DECK, 7.9, BY0 + .1, 17.5); box(b, 'trim', -8.1, 7.9, 16.5, 8.1, BY0, 16.75); [box(b, 'granite', *q) for q in ((-7.9, 8.1, 17.5, 7.9, 8.6, 18.4), (-7.9, 8.6, 17.5, -7.4, BY0 - .1, 18.4), (7.4, 8.6, 17.5, 7.9, BY0 - .1, 18.4))]; box(b, 'deck', -7.4, 8.6, 17.5, 7.4, BY0, 17.56)
    w = Wall(b, 0, BY0, (0, -1)); [(b.tube('trim', [w.p(s * 9.0, 16.1, 0), w.p(s * 9.0, 16.1, .1)], .82, 18), b.tube('glass_warm', [w.p(s * 9.0, 16.1, .1), w.p(s * 9.0, 16.1, .12)], .62, 18)) for s in (-1, 1)]
    w = Wall(b, 0, BY1 - .6, (0, 1)); [(sash(w, BAY * k, .8, 13.3, 15.4, .05, 'glass' + ('_warm' if late.random() < .5 else '')), w.box('trim', BAY * (k + .5) - .5, BAY * (k + .5) + .5, CORN + .3, 17.1, 0, .22)) for k in range(-2, 3)]
    for s in (-1, 1):
        w = Wall(b, s * BX, DY, (s, 0)); sash(w, -4.6, 1.3, DECK + .4, 15.0, .05, 'glass'); sash(w, 0, 1.6, DECK + .4, 15.0, .05, 'glass_warm', 14); sash(w, 4.6, 1.3, DECK + .4, 15.0, .05, 'glass')
        x0, x1 = sorted((s * BX, s * WIN[1])); box(b, 'deck', x0, 15.5, 14.0, x1, 22.5, 14.3); [box(b, 'glaze', x0 if s < 0 else x1 - .1, y, DECK, x0 + .1 if s < 0 else x1, y + 9, EAVE - .6) for y in (5, 24)]        # the link to the wing, the glass screens of later years
    rnd = random.Random(7); [C.chiller(b, CX + x, FY + y, DFOOT + .05, 2.6, 1.8, 1.4) for x, y in ((-8.2, 34.4), (-4.9, 34.4), (-1.6, 34.4), (6.4, 34.2))]; C.pipes(b, [(CX - 9.5, FY + 31.8, DFOOT), (CX + 4, FY + 31.8, DFOOT), (CX + 4, FY + 33.4, DFOOT)], 3); C.vent(b, CX + 9.2, FY + 32.5, DFOOT)


def dome(b):
    """the drum with its engaged columns and lights, the ribbed dome, the lantern; four pylons with balls round it."""
    c = lambda r, a, z: (CX + r * math.cos(a), FY + DY + r * math.sin(a), z); up = lambda m, prof, n=48: b.tube(m, [(CX, FY + DY, z) for _, z in prof], [r for r, _ in prof], n)
    up('granite', [(8.0, DFOOT), (8.0, DFOOT + 1.5)]); up('trim', [(8.1, DFOOT + 1.5), (7.9, DFOOT + 1.8)]); up('granite', [(7.05, DFOOT + 1.8), (7.05, 24.3)]); up('trim', [(7.65, 24.2), (7.65, 24.55)]); up('trim', [(7.9, 24.75), (8.05, 25.1)]); up('trim', [(7.65, 24.55), (7.65, 24.75)]); up('trim', [(7.7, 25.1), (7.7, RIM)])
    for k in range(16):
        a = math.pi * 2 * (k + .5) / 16; b.tube('trim', [c(7.3, a, z) for z in (20.1, 20.4, 23.8, 24.2)], [.36, .30, .27, .38], 10); m = math.pi * 2 * k / 16; n = V((math.cos(m), math.sin(m), 0)); f = Face(b, c(7.06, m, 0), (-n.y, n.x, 0), n)
        pts = [(-.42, 21.2), (.42, 21.2)] + [(.42 * math.cos(math.pi * i / 8), 22.9 + .42 * math.sin(math.pi * i / 8)) for i in range(9)]; f.b.poly('glass_warm', [f.p(*q, .03) for q in pts]); [b.tube('trim', [f.p(*p, .02), f.p(*q, .02)], .07, 4) for p, q in zip(pts, pts[1:] + pts[:1])]
    R = 7.25; top = math.acos(1.3 / R); H = (CUP - RIM) / math.sin(top); prof = lambda t: (R * math.cos(t * top) * (1 - .055 * math.sin(math.pi * t)), RIM + H * math.sin(t * top)); up('dome', [prof(k / 20) for k in range(21)])
    for k in range(32): a = math.pi * 2 * k / 32; b.tube('rib', [c(prof(t / 14)[0] + .04, a, prof(t / 14)[1] + .03) for t in range(15)], [.13 - .05 * t / 14 for t in range(15)], 4, caps=False)
    for k in range(1, 15): r, z = prof(k / 15.5); b.tube('rib', [c(r + .02, math.pi * 2 * i / 48, z) for i in range(49)], .05, 4, caps=False)
    up('white', [(1.75, CUP - .35), (1.75, CUP - .1), (1.35, CUP + .1)], 20); up('trim', [(1.22, CUP), (1.22, CUP + .7)], 8); up('joint', [(.68, CUP + .7), (.68, CUP + 2.6)], 8); up('trim', [(1.25, CUP + 2.6), (1.35, CUP + 2.9), (.85, CUP + 3.1)], 8); up('trim', [(.80, CUP + 3.1), (.75, CUP + 3.9), (.35, CUP + 4.3)], 8); b.ball('trim', (CX, FY + DY, CUP + 4.55), .34, 10, 7); b.tube('trim', [(CX, FY + DY, CUP + 4.8), (CX, FY + DY, 38.8)], [.12, .04], 6)
    for k in range(8): a = math.pi * 2 * (k + .5) / 8; b.tube('trim', [c(1.02, a, CUP + .7), c(1.02, a, CUP + 2.6)], .17, 6); b.ball('trim', c(1.1, a, CUP + 3.2), .14, 6, 5)
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = sx * 6.95, DY + sy * 7.1; box(b, 'granite', x - 1.0, y - 1.0, DFOOT, x + 1.0, y + 1.0, 20.9); box(b, 'trim', x - 1.2, y - 1.2, 20.9, x + 1.2, y + 1.2, 21.2); b.tube('trim', [(CX + x, FY + y, 21.2), (CX + x, FY + y, 21.6)], [.8, .45], 12); b.ball('trim', (CX + x, FY + y, 22.2), .68, 12, 8); [b.ball('trim', (CX + x + i * .85, FY + y + j * .85, 21.45), .26, 7, 5) for i in (-1, 1) for j in (-1, 1)]


def foot(b, rnd):
    """the square in front, paved in stripes, low planters and benches; trees at the sides and behind. Laid out after the photographs, trimmed to the lot."""
    C.lot(b, 0, 0, LX, LY, 0)
    for k in range(5): b.box('pale', (1.2, 2.6 + 2.2 * k, 0), (LX - 1.2, 2.9 + 2.2 * k, .03))
    for s in (-1, 1):
        for k in range(3): x = CX + s * (10 + 8.6 * k); C.bed(b, x - 3, 9.2, x + 3, 10.5, 0, rnd); bench(b, x, 7.9)
        C.bed(b, *sorted((CX + s * 38.6, CX + s * 24))[:1], 1.2, sorted((CX + s * 38.6, CX + s * 24))[1], 4.6, 0, rnd); C.broadleaf(b, CX + s * 35.2, 2.9, .7, 7.6, rnd); parks.palm(b, CX + s * 28.5, 2.9, .7, rnd, 7.2); C.broadleaf(b, CX + s * 31.6, 2.6, .7, 5.0, rnd)
        for v in (6.5, 54.5): C.light(b, CX + s * 36.8, v, 0, (-s, 0), 5.2)
    for x0, x1 in ((3, 27), (30, 50), (53, 77)): C.bed(b, x0, 54.3, x1, 58.4, 0, rnd); [C.broadleaf(b, x0 + (x1 - x0) * (k + .5) / 4, 56.3, .7, rnd.uniform(6.6, 8.2), rnd) for k in range(4)]
    for s in (-1, 1): C.bed(b, *sorted((CX + s * 36.3, CX + s * 38.9))[:1], 19, sorted((CX + s * 36.3, CX + s * 38.9))[1], 46, 0, rnd)
    for v in (17.2, 22.5): x, y = CX - 32.4, FY + v; b.tube('white', [(x, y, DECK + .2), (x, y, DECK + 9.0)], [.10, .05], 7); b.ball('yellow', (x, y, DECK + 9.1), .14, 8, 6); POLES.append((x, y, DECK + 8.8))


def bench(b, x, y):
    for v, z in ((0, .45), (.16, .45), (.32, .45), (.42, .68), (.46, .86)): b.box('bench', (x - .9, y + v - .06, z), (x + .9, y + v + .06, z + .05))
    for s in (-.8, .8): b.box('iron', (x + s - .04, y - .05, 0), (x + s + .04, y + .48, .45)); b.box('iron', (x + s - .04, y + .42, .45), (x + s + .04, y + .48, .9))


def build(look='grey', pose='port'):
    import bpy
    K.reset_scene(40); coll = bpy.data.collections.new('Legislative council'); bpy.context.scene.collection.children.link(coll); b = Batch(); rnd, late = random.Random(1912), random.Random(85); POLES.clear()
    shell(b, late); parapet(b); [wing(b, s, late) for s in (-1, 1)]; pediment(b); block(b, late); dome(b); foot(b, rnd)
    B.GREY = {'granite': .60, 'granite2': .55, 'trim': .68, 'joint': .32, 'inner': .48, 'floor': .30, 'deck': .44, 'rooftile': .24, 'hiptile': .33, 'ridge': .18, 'bracket': .12, 'slab': .50, 'dome': .36, 'rib': .46, 'wood': .14, 'statue': .64, 'bench': .3, 'iron': .1, 'glaze': .22, **{n: .10 for n in DAY if n.startswith('glass')}}
    M = B.materials({**DAY, **C.MATS}, look); obs = b.write(M, coll); import park_paint; park_paint.flags(coll, POLES, look, (.80, -.60))
    if look != 'grey':
        import legco_paint; legco_paint.dress(M, obs, coll, look, sys.modules[__name__])
    return coll


ACROSS, WIDE, HIGH = 1024 * 8 / 7, 1024, 1024               # the game's picture: 1024 pixels across the four tiles by three
LOT, BASE, TALL, PIECES = (0.0, 0.0, LX, LY), 0.0, 41, ((0, 0, 4, 3),)
GLOW = {'glass_warm': .22}, (1.0, .70, .34)                 # what shines enough at night to have a halo (game.py)
PAGE = dict(title='立法局大樓　線稿', note='一格地 20 米，成幅地 4 × 3 格；左右兩翼一樣', box=(-3, 83, -3, 63, -2, 42), scale=14, names={'north': '正面', 'west': '側面', 'south': '背面（中間一段係估計）', 'east': '另一側', 'top': '俯視（下邊係正面）'}, dims=[
    ('north', (1.2, 0, 0), (1.2, 0, 38.8), '38.8 米', 58, -60), ('north', (78.6, 0, 0), (78.6, 0, TOP), '14.25 米', -14, -130), ('top', (5, 12, 0), (75, 12, 0), '大樓 70 米', 0, 22), ('top', (1, FY - .3, 0), (1, FY + 38.4, 0), '38 米', 34, -215), ('top', (0, -1.5, 0), (80, -1.5, 0), '地 80 米', 0, 20)])
VIEWS = {**{f'g_{n}': ((x * .612, y * .612, .5), 100, (40, 30, 12), (1900, 1450)) for n, x, y in (('a', 1, -1), ('b', -1, -1))},
         'air': ((-.06, -.80, .60), 84, (40, 30, 14), (1900, 1300)), 'dome': ((-.50, -.70, .48), 36, (40, 30, 26), (1700, 1300)), 'porch': ((-.45, -.86, .22), 34, (37, 14, 10), (1700, 1200)), 'corner': ((-.72, -.66, .20), 26, (9, 16, 7.5), (1700, 1200)), 'back': ((.55, .72, .45), 88, (40, 30, 13), (1900, 1400))}

if __name__ == '__main__':
    B.views = lambda *a: {}; stage = K.stage
    def lowered(*a): st = stage(*a); st.objects['Floor'].location.z = -.85; return st
    K.stage = lowered
    B.REACH = 300; B.run(build, 'legco', 80, 60, 40, VIEWS, HERE)
