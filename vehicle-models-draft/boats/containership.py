"""貨櫃船 12,000 TEU twin-island container ship, true to scale (metres).

python containership.py [--look grey|day|night] [--pose full|half|empty] [--out DIR] [--only view,view] [--samples 40] [--save]

Measured from one photograph of a shipbuilder's model, from off her starboard quarter: the camera was worked back from her
containers, which are a standard size (to 2 pixels), and her length and beam then came out at the published 334 x 48.4 m.
Her port side is the starboard side mirrored; the foredeck, what stands between the hatches and what is under water are
estimates. She floats at her painted waterline when full, higher when half laden and empty."""
import math
import os
import random
import sys

import bpy
import numpy as np
from mathutils import Vector as V

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE]
import boat_kit as B
from boat_kit import SIDES, lerp, table
import boat_look as Y
import vehicle_kit as K

L, BEAM, DECK, HATCH, KEEL = 334.0, 48.4, 11.1, 12.9, -15.5
B.REACH = 420
DAY = {'hull': ((.012, .085, .045), .45), 'boot': ((.16, .035, .022), .6), 'deck': ((.10, .13, .11), .8), 'hatch': ((.20, .22, .21), .7), 'lash': ((.34, .35, .34), .6), 'white': ((.78, .79, .76), .4), 'green': ((.012, .11, .06), .45),
       'box': ((.014, .20, .070), .5), 'box2': ((.010, .115, .055), .5), 'boxblue': ((.018, .075, .20), .5), 'boxrust': ((.26, .055, .022), .55), 'boxgrey': ((.40, .41, .40), .5), 'boxsand': ((.42, .27, .09), .5), 'mark': ((.72, .74, .70), .5), 'glass': ((.02, .03, .035), .12), 'frame': ((.6, .61, .58), .5), 'dark': ((.012, .014, .014), .8), 'steel': ((.55, .56, .55), .35), 'iron': ((.05, .05, .05), .6), 'pipe': ((.62, .63, .60), .5),
       'float': ((.80, .16, .03), .5), 'floor': ((.05, .20, .09), .8), 'wire': ((.06, .06, .06), .5), 'lamp': ((.85, .85, .8), .3), 'bulb': ((.9, .85, .7), .3), 'navred': ((.5, .02, .02), .3), 'navgreen': ((.02, .4, .1), .3), 'gear': ((.22, .24, .23), .6)}
RISE = {'port': 0.0, 'full': 0.0, 'half': 2.4, 'empty': 5.2}      # how much higher she floats

# ── her bays: where each begins, how many tiers its outermost rows and the others carry, how many rows across, 20 ft boxes? ──
BOX40, BOX20, WIDE, TIER, ROW = 12.19, 6.06, 2.38, 2.591, 2.5
BAYS = [(1.6, 9, 10, 19, 0), (16.3, 10, 11, 19, 0), (30.8, 10, 11, 19, 1), (45.3, 10, 11, 19, 0), (69.9, 6, 9, 19, 2)] \
    + [(79.3 + 14.3 * k, 10, 11, 19, k % 2) for k in range(8)] + [(206.9, 9, 10, 19, 0), (221.1, 9, 10, 19, 1), (235.4, 8, 9, 19, 1), (249.6, 8, 9, 19, 1), (263.8, 8, 9, 19, 1), (278.1, 8, 8, 19, 1), (292.3, 8, 8, 17, 0)]
LASH = [(.55, 5), (15.05, 5), (29.6, 5), (44.1, 5), (58.6, 5), (78.0, 5)] + [(92.6 + 14.3 * k, 5) for k in range(8)] + [(205.6, 5), (220.1, 5), (234.4, 5), (248.7, 4), (262.9, 4), (277.1, 4), (291.4, 3), (305.6, 2)]   # the bridges between them, by tiers high


class Shell(B.Hull):
    """full amidships, a hard bilge, a flared bow."""

    def half(self, u, z):
        w = self.water(u)
        if z <= 0: return max(.02, w * (1 - min(1, z / self.keel) ** 7 * (1 - self.bottom(u))))
        r = self.zr(u); t = z / r; k = self.flare(u)
        return max(.02, lerp(w, self.top(u), min(1, t) ** k))


H = Shell([(KEEL, 26), (-9, 17), (-3, 14.5), (0, 11), (2.4, 5), (4.0, .35), (6, 0), (DECK, 0)], [(KEEL, 308), (-10, 314), (-3, 317), (0, 319), (4, 323.2), (8, 328.6), (DECK, 332.4), (13.0, L)],
          [(0, DECK), (297, DECK), (306, DECK + .1), (318, 12.6), (L, 13.0)],
          [(0, 23.6), (6, 24.1), (14, 24.2), (292, 24.2), (297.5, 23.3), (303, 21.6), (308, 19.6), (316, 15.8), (322.5, 11.8), (328, 7.4), (331.6, 3.6), (L, .5)],
          [(0, 15), (12, 18.5), (30, 22.3), (55, 24.0), (75, 24.2), (222, 24.2), (240, 23.8), (258, 21.6), (276, 16.6), (296, 9.2), (314, 3.0), (326, .9), (L, .25)],
          [(0, .02), (40, .12), (70, .55), (100, .92), (215, .92), (250, .6), (290, .15), (320, .02), (L, .02)],
          [(0, .5), (35, .6), (70, 1), (240, 1), (267, 1.2), (294, 1.6), (317, 1.8), (L, 1.5)], keel=KEEL, boot=0.0)


def hull(b, up):
    # her side, the paint line where it was put, whatever she floats at
    us = [*np.linspace(0, .12, 16), *np.linspace(.14, .72, 24), *np.linspace(.735, 1, 46)]
    for mat, zs in (('boot', lambda u: np.linspace(KEEL, 0, 15)), ('hull', lambda u: np.linspace(0, H.zr(u), 13))):
        for s in SIDES: B.sheet(b, mat, [[H.at(u, z, s) for z in zs(u)] for u in us], flip=s < 0)
        for u, turn in ((0, False), (1, True)): z = zs(u); B.sheet(b, mat, [[H.at(u, h, -1) for h in z], [H.at(u, h, 1) for h in z]], flip=turn)
        b.soft.add(mat)
    n, m = 22, 14                                          # the bulb
    B.sheet(b, 'boot', [[V((304 + 22.7 * math.sin(math.pi / 2 * t), 3.6 * abs(math.cos(math.pi / 2 * t)) ** .8 * math.cos(a), -10.0 + 4.4 * abs(math.cos(math.pi / 2 * t)) ** .8 * math.sin(a))) for a in np.linspace(0, 2 * math.pi, n)] for t in np.linspace(-1, 1, 2 * m)])
    b.plate('boot', [(1.2, -.5, 1.5), (1.2, -.5, -15.2), (7.0, -.5, -15.6), (7.8, -.5, -8.2), (9, -.5, 2.5)], (0, 1.0, 0))
    b.tube('steel', [(8.2, 0, -11.0), (10.2, 0, -11.0), (19, 0, -11)], [.5, 1.1, 1.6], 14)
    for k in range(5): a = 2 * math.pi * k / 5; c, d = math.cos(a), math.sin(a); b.poly('steel', [(8.8, -.4 * d, -11 + .4 * c), (9.8, .4 * d, -11 - .4 * c), (10.0, 4.7 * c + .9 * d, -11 + 4.7 * d - .9 * c), (8.8, 4.7 * c - .9 * d, -11 + 4.7 * d + .9 * c)])
    H.deck(b, 'deck', .6, 303, lambda x: DECK - .02, .15, 60); z = lambda x: DECK - .02; H.deck(b, 'floor', 303, 332, z, .2, 26); H.lining(b, 'hull', 297, 333.4, z, .22, 40)
    for s in SIDES:
        b.tube('hull', [H.at(u, H.zr(u) + .02, s, .04) for u in np.linspace(0, 1, 90)], .16, 6)
        # mooring ports in her quarter, the hawse and its anchor, draught marks
        for x, z, w, h in ((13, 6.2, 1.9, 1.1), (18.6, 6.6, 1.5, 1.0), (7.5, 5.8, .8, .5), (.9, 7.6, .5, .5)): patch(b, 'dark', s, x, z, w, h)
        for x, w in ((309, 1.5), (314, 1.2), (320, 1.2)): patch(b, 'dark', s, x, 11.8, w, .55)
        c = H.at(H.u(316.5, 7.8), 7.8, s, .1); b.ball('iron', c, .95, 12, 8); b.tube('iron', [c + V((0, s * .5, .5)), c + V((-.5, s * .7, -2.4))], .28, 8); b.tube('iron', [c + V((-1.7, s * .55, -1.5)), c + V((-.5, s * .75, -2.6)), c + V((.8, s * .75, -1.5))], .3, 8)


def patch(b, mat, s, x, z, w, h, out=.03):
    """a flat dark opening bent to her side."""
    R = [[H.at(H.u(x - w / 2 + w * i / 4, z + v), z + v, s, out) for v in (0, h)] for i in range(5)]; B.sheet(b, mat, R, flip=s < 0)


def rail(b, pts, h=1.05, gap=2.4):
    B.pipe_rail(b, pts, h, gap, .035, (.5, 1))


def deck(b):
    """what the containers stand on: hatches, their coamings, the pedestals at the side, the lashing bridges."""
    for x, lo, hi, rows, kind in BAYS:
        n = BOX20 if kind == 2 else BOX40; w = min(21.2, rows * ROW / 2 - 2.5)
        b.box('gear', (x + .1, -w + .3, DECK - .05), (x + n - .1, w - .3, HATCH - .75))
        k = 4
        for i in range(k): y0, y1 = -w + 2 * w * i / k + .06, -w + 2 * w * (i + 1) / k - .06; b.box('hatch', (x - .1, y0, HATCH - .75), (x + n + .1, y1, HATCH - .06)); [b.box('gear', (x + n * q, y0 + .3, HATCH - .06), (x + n * q + .12, y1 - .3, HATCH - .03)) for q in (.25, .5, .75)]
        for s in SIDES:                                      # the outermost rows stand on legs over the walkway
            q = (rows * ROW / 2 - 1.25) * s
            for px in ((x + .3, x + n - .3) if kind == 2 else (x + .3, x + n / 2, x + n - .3)):
                b.box('lash', (px - .25, q - 1.2, HATCH - .45), (px + .25, q + 1.2, HATCH - .04)); b.box('lash', (px - .22, q + s * .75 - .18, DECK - .05), (px + .22, q + s * .75 + .18, HATCH - .4))
    for x, tiers in LASH:
        w = min(H.half(H.u(x, DECK), DECK) - .15, 24.1); top = HATCH + tiers * TIER - .5
        for s in SIDES:                                      # the tall plated ends
            b.box('lash', (x - .62, s * w - .16, DECK - .05), (x + .62, s * w + .16, top)); b.box('lash', (x - 1.15, s * w - .2, HATCH - .5), (x + 1.15, s * w + .2, HATCH + .1)); b.ball('dark', (x, s * (w + .1), HATCH + 1.2), .26, 8, 5)
            for k in range(3): b.box('dark', (x - .4, s * w - .19, top - .55 - .38 * k), (x + .4, s * w + .19, top - .35 - .38 * k))
        ys = np.arange(-math.floor((w - 1) / 5) * 5, w, 5)
        for y in ys:
            for d in (-.42, .42): b.box('lash', (x + d - .1, y - .14, DECK), (x + d + .1, y + .14, top - .9))
        for k in range(0, tiers):
            z = HATCH + k * TIER + (.0 if k == 0 else -.1); b.box('lash', (x - .55, -w + .2, z - .14), (x + .55, w - .2, z))
            if k: rail_(b, x, w, z)
        for y0, y1 in zip(ys, ys[1:]):                       # braces
            if int(round(y0 / 5)) % 3 == 0: b.tube('lash', [(x, y0, DECK + .5), (x, y1, HATCH + (tiers - 1) * TIER - .3)], .10, 5); b.tube('lash', [(x, y1, DECK + .5), (x, y0, HATCH + (tiers - 1) * TIER - .3)], .10, 5)
    for s in SIDES:                                          # her rails along the side, the gangway stowed outside it
        for a, c in ((1.5, 58), (72, 190), (207, 304)): rail(b, [H.at(H.u(x, DECK), DECK, s, -.12) for x in np.linspace(a, c, round((c - a) / 4))], 1.05, 3.2)
        for k in range(2): b.tube('steel', [(174, s * 24.35, DECK + .1 + .9 * k), (190, s * 24.35, DECK + .1 + .9 * k)], .09, 6)
        b.box('steel', (173.5, s * 24.45 - .3, DECK - .25), (190.5, s * 24.45 + .3, DECK - .08)); [b.tube('steel', [(x, s * 24.35, DECK), (x, s * 24.35, DECK + 1)], .05, 5) for x in np.linspace(174, 190, 11)]


def rail_(b, x, w, z):
    for d in (-.52, .52): b.tube('lash', [(x + d, -w + .3, z + 1.0), (x + d, w - .3, z + 1.0)], .045, 5)


PAINTS = [('box', .60), ('box2', .13), ('boxblue', .08), ('boxrust', .08), ('boxgrey', .06), ('boxsand', .05)]     # her line's green, and boxes carried for others


def boxes(b, pose, marks):
    """her containers, each one a box; her line's name on the green ones that show their sides. marks: {length: lettering}."""
    R = random.Random(7); n = 0
    for i, (x, lo, hi, rows, kind) in enumerate(BAYS):
        long = [(0, BOX40)] if kind == 0 else [(0, BOX20)] if kind == 2 else [(0, BOX20), (BOX40 - BOX20, BOX20)]; high = []
        for r in range(rows):
            edge = min(r, rows - 1 - r); t = hi if edge else lo
            if kind == 2: t = (6, 8, 9)[min(edge, 2)]
            high.append(0 if pose == 'empty' else half(i, edge, r, t) if pose == 'half' else t)
        for r in range(rows):
            y = (r - (rows - 1) / 2) * ROW
            for k in range(high[r]):
                for dx, ln in long:
                    z = HATCH + k * TIER; u = R.random(); c = 'box'
                    for m, w in PAINTS:
                        c = m
                        if u < w: break
                        u -= w
                    b.box(c, (x + dx + .03, y - WIDE / 2, z), (x + dx + ln - .03, y + WIDE / 2, z + TIER - .11)); n += 1
                    if c not in ('box', 'box2') or not marks: continue
                    for s, q in ((-1, r - 1), (1, r + 1)):
                        if 0 <= q < rows and high[q] > k: continue
                        vs, fs = marks[ln]; b.mesh('mark', [V((x + dx + ln / 2 - s * p[0], y + s * (WIDE / 2 + .03), z + TIER / 2 - .05 + p[1])) for p in vs], fs)
    return n


def flat(text, font, height, width):
    """a line of lettering as points and faces on a level sheet."""
    o = K.letters(text, font, height, lambda u, v: V((u, v, 0)), bpy.data.materials.get('Flat') or bpy.data.materials.new('Flat'), bpy.context.scene.collection, 'Flat', weight=.015 if font == ZH else 0, width=width, fine=2, solid=font == ZH)
    out = [(v.co.x, v.co.y) for v in o.data.vertices], [tuple(p.vertices) for p in o.data.polygons]; bpy.data.objects.remove(o); return out


def half(i, edge, r, t):
    """half unloaded: the cranes have worked from the bridge aft and from her bow; the tops are stepped as they leave them."""
    if i in (5, 6, 9, 10, 14, 17, 18): return 0
    if i in (4, 7, 11, 15, 19): return min(t, 2 + (r // 4 + i) % 3)
    return min(t, 6 + ((r // 3 + 2 * i) % 3)) if edge else min(t, 5)


def casing(b):
    """the after island: the engine casing, twin funnels side by side."""
    x0, x1, z1 = 60.4, 69.4, 23.0
    P = [(x0, -23.9), (x1, -23.9), (x1, 23.9), (x0, 23.9)]; w = B.house(b, 'white', P, P, DECK - .05, z1)
    for f in (w[0], w[2]):                                   # openings in the lower house: the side doors of the stores, stairs behind
        for a in ((.22, .40, .03, .92), (.50, .92, .60, .90), (.50, .92, .27, .52), (.46, .60, .08, .19)): f.plate('dark', *a, .0, .03)
        for t in (.60, .27): f.plate('white', .74, .76, t, t + .25, .03, .06); B.pipe_rail(b, [f.p(.52, t, .08), f.p(.90, t, .08)], 1.0, 1.0, .03)
    b.box('floor', (x0 - .4, -24.1, z1), (x1 + .8, 24.1, z1 + .12)); rail(b, [(x0 - .3, -20, z1), (x0 - .3, -24, z1), (x1 + .7, -24, z1), (x1 + .7, 24, z1), (x0 - .3, 24, z1), (x0 - .3, 20, z1)])
    x0, x1 = 59.9, 68.8; Q = [(x0, -20.2), (x1, -20.2), (x1, 20.2), (x0, 20.2)]; z2 = 40.3; w = B.house(b, 'white', Q, Q, z1, z2)
    for s, f in ((-1, w[0]), (1, w[2])): f.door(.14 if s < 0 else .78, .22 if s < 0 else .86, .11, 'frame', False); f.plate('white', .93, 1.0, 0, .22, 0, .5)
    for f in (w[1], w[3]): [f.window(a - .008, a + .008, t, t + .05, f=.08) for a in np.linspace(.08, .92, 11) for t in (.25, .45, .65)]
    b.box('floor', (x0 - .5, -20.8, z2), (x1 + .5, 20.8, z2 + .15)); rail(b, [(x0 - .4, -20.7, z2), (x1 + .4, -20.7, z2), (x1 + .4, 20.7, z2), (x0 - .4, 20.7, z2), (x0 - .4, -20.7, z2)])
    for s in SIDES:                                          # the funnels: white, a green band, her star, two uptakes and small pipes
        y0, y1 = sorted((s * 9.2, s * 19.2)); F = [(60.2, y0), (67.5, y0), (67.5, y1), (60.2, y1)]; B.house(b, 'white', F, F, z2, 44.2); G = B.grow(F, .12); B.house(b, 'green', G, G, 44.0, 45.3)
        b.box('dark', (60.5, y0 + .3, 45.25), (67.2, y1 - .3, 45.34)); star(b, s, y0 if s < 0 else y1)
        for x, y in ((63.2, s * 16.2), (62.6, s * 12.2)): b.tube('steel', [(x, y, 44.6), (x, y, 47.7)], 1.45, 24, caps=False); b.tube('dark', [(x, y, 45.0), (x, y, 47.2)], 1.3, 24)
        for x, y, h in ((66.6, s * 17.6, 48.0), (66.4, s * 14.2, 47.0), (66.5, s * 11, 46.6)): b.tube('steel', [(x, y, 45), (x, y, h)], .3, 10)


def star(b, s, y):
    """her line's mark: an eight-pointed star of the harbour."""
    c = (63.8, y + s * .05, 42.2); P = []
    for k in range(16): r = (1.45 if k % 4 == 0 else 1.0) if k % 2 == 0 else .36; a = math.pi * k / 8; P.append((c[0] + r * math.sin(a), c[1], c[2] + r * math.cos(a)))
    for k in range(16): q = [c, P[k], P[(k + 1) % 16]]; b.poly('green', q if s > 0 else q[::-1])


def bridge(b):
    """the forward island: boats at deck height, the tower of cabins, the navigating bridge from side to side."""
    X0, X1 = 194.2, 204.6; z1, z2, z3, z4, z5 = DECK + 3.9, 23.7, 39.1, 42.9, 43.9
    P = [(X0, -23.9), (X1, -23.9), (X1, 23.9), (X0, 23.9)]; w = B.house(b, 'white', P, P, DECK - .05, z1)
    for f in (w[0], w[2]): [f.window(a, a + .06, .35, .6, f=.08) for a in (.12, .22, .66, .78)]
    for s in SIDES:
        for x in (X0 + .3, 199.4, X1 - .3): b.box('white', (x - .22, s * 23.5 - .22, z1), (x + .22, s * 23.5 + .22, z2))
        rail(b, [(X0 + .2, s * 17.2, z1), (X0 + .2, s * 23.8, z1), (X1 - .2, s * 23.8, z1), (X1 - .2, s * 17.2, z1)]); boat(b, s, z1)
        rail(b, [(X0, s * 20.6, z2 + .2), (X0, s * 24.1, z2 + .2), (X1, s * 24.1, z2 + .2), (X1, s * 20.6, z2 + .2)])
        # the stores crane on the boat deck
        c = V((195.6, s * 22.7, z2)); b.tube('white', [c, c + V((0, 0, 2.6))], .55, 12); b.tube('white', [c + V((0, 0, 2.6)), c + V((7.4, 0, 5.2))], [.34, .2], 8); b.tube('white', [c + V((.2, 0, 1.0)), c + V((3.6, 0, 3.6))], .16, 6); b.tube('wire', [c + V((7.4, 0, 5.2)), c + V((7.4, 0, 1.4))], .05, 4); b.ball('iron', c + V((7.4, 0, 1.2)), .28, 8, 5)
    I = [(X0 + .3, -17.0), (X1 - .3, -17.0), (X1 - .3, 17.0), (X0 + .3, 17.0)]; w = B.house(b, 'white', I, I, z1, z2)
    for f in (w[0], w[2]): f.door(.18, .28, .28, 'frame', False); f.plate('dark', .45, .85, .05, .55, 0, .02)
    b.box('white', (X0 - .2, -24.2, z2 - .35), (X1 + .2, 24.2, z2)); b.box('floor', (X0 - .2, -24.2, z2), (X1 + .2, 24.2, z2 + .15))
    T = [(X0 + .4, -20.8), (X1 - .6, -20.8), (X1 - .6, 20.8), (X0 + .4, 20.8)]; w = B.house(b, 'white', T, T, z2, z3 - .3)
    for f in (w[0], w[2]): [f.window(a, a + .055, t, t + .055, f=.08) for t in (.30, .50, .70, .88) for a in (.24, .36, .62)]
    for f in (w[1], w[3]): [f.window(a, a + .016, t, t + .06, f=.08) for t in (.10, .27, .44, .61, .78, .92) for a in np.linspace(.05, .93, 15)]
    # the navigating bridge: its wings reach her sides
    A = [(199.0, -24.2), (205.2, -24.2), (205.2, 24.2), (199.0, 24.2)]; C = [(198.0, -24.2), (205.8, -24.2), (205.8, 24.2), (198.0, 24.2)]
    b.box('white', (198.6, -24.2, z3 - .3), (205.6, 24.2, z3)); w = B.house(b, 'white', A, A, z3, z4)
    n = 26
    for f, k in ((w[1], n), (w[3], n), (w[0], 3), (w[2], 3)): f.windows(k, .42, .88, .35, .28, f=.07)
    b.box('white', (195.0, -9.5, z3), (199.0, 9.5, z4 - .2)); b.box('green', (198.2, -24.5, z4), (206.0, 24.5, z5)); b.box('floor', (198.4, -24.3, z5), (205.8, 24.3, z5 + .06)); b.box('white', (195.0, -9.5, z4 - .2), (199, 9.5, z4 + .1))
    for s in SIDES:                                          # the brackets under the wings, their rails
        for x in (199.4, 202.2, 204.6): q = [V((x, s * 20.8, z3 - .3)), V((x, s * 24.1, z3 - .3)), V((x, s * 20.8, z3 - 4.2))]; b.plate('white', q, (.25, 0, 0))
        rail(b, [(198.8, s * 24.4, z3 - .1), (205.6, s * 24.4, z3 - .1)], 1.1, 1.4); b.ball('navred' if s > 0 else 'navgreen', (203.6, s * 24.62, z4 - .5), .3, 10, 7)
    rail(b, [(198.4, -24.2, z5), (205.7, -24.2, z5), (205.7, 24.2, z5), (198.4, 24.2, z5), (198.4, -24.2, z5)], 1.0, 2.6)
    # masts on its roof: the great one amidships with the radars, one to each side
    mast(b, 200.6, 0, z5, 53.6, 1.7, (.42, .62, .82)); mast(b, 200.4, -13.5, z5, 50.6, 1.1, (.55, .8)); mast(b, 200.4, 9.0, z5, 50.4, 1.1, (.55, .8))
    for y, h in ((-18, 4.5), (-7, 5.6), (5, 6.2), (17, 5)): b.tube('pipe', [(204.6, y, z5), (204.6, y, z5 + h)], .05, 5)
    for x, y, r in ((203.4, -4.4, .95), (203.4, 4.6, .8), (202.5, 13.8, .7), (203, -19.4, .5)): b.tube('white', [(x, y, z5), (x, y, z5 + 1.0)], .22, 10); B.dome(b, x, y, z5 + 1.0, r, r * 1.6)
    ladder(b, (197.4, -8.2, z4 + .1), (200.0, -8.2, z4 + 5.4)); b.box('gear', (201, -11, z5), (203, -9, z5 + 1.3)); b.box('gear', (200, 17, z5), (202, 19, z5 + 1.1))


def ladder(b, p, q):
    p, q = V(p), V(q)
    for d in (-.4, .4): b.tube('white', [p + V((0, d, 0)), q + V((0, d, 0))], .07, 5)
    for k in range(9): c = p.lerp(q, (k + .5) / 9); b.tube('white', [c - V((0, .4, 0)), c + V((0, .4, 0))], .05, 4)


def mast(b, x, y, z, top, w, arms):
    """a lattice mast: three legs drawn together, yards, a radar."""
    t = V((x, y, top)); feet = [V((x + w * math.cos(a), y + w * math.sin(a), z)) for a in (0, 2.09, 4.19)]; m = lambda f, k: f.lerp(t + (f - V((x, y, z))) * .16, k)
    for f in feet: b.tube('white', [f, m(f, 1)], [.17, .11], 7)
    for k in (.2, .4, .6, .8, 1): q = [m(f, k) for f in feet]; [b.tube('white', [q[i], q[(i + 1) % 3]], .07, 5) for i in range(3)]; [b.tube('white', [m(feet[i], k - .2), q[(i + 1) % 3]], .05, 4) for i in range(3)]
    for k in arms: c = V((x, y, lerp(z, top, k))); r = w * 1.9; b.box('white', (x - .45, y - r, c.z - .05), (x + .45, y + r, c.z + .05)); [b.ball('lamp', c + V((.2, d * r * .9, .25)), .2, 8, 6) for d in SIDES]
    b.box('white', (x + .6, y - w * 1.5, lerp(z, top, arms[0]) + .5), (x + .85, y + w * 1.5, lerp(z, top, arms[0]) + .85)); b.tube('white', [(x + .7, y, lerp(z, top, arms[0])), (x + .7, y, lerp(z, top, arms[0]) + .5)], .2, 8)
    b.tube('pipe', [t, t + V((0, 0, 1.6))], .05, 5); b.ball('lamp', t + V((0, 0, .35)), .24, 8, 6)


def boat(b, s, z):
    """a covered lifeboat in its davits."""
    x0, x1, y = 196.4, 203.0, s * 21.6; rows = []
    for t in np.linspace(0, 1, 13):
        k = max(.02, math.sin(math.pi * t) ** .5); rows.append([V((lerp(x0, x1, t), y + 1.35 * k * math.cos(a), z + 3.0 + 1.35 * k * math.sin(a) * (1.0 if math.sin(a) > 0 else .9))) for a in np.linspace(0, 2 * math.pi, 17)])
    B.sheet(b, 'float', rows); b.soft.add('float'); b.box('white', (201.0, y - .6, z + 4.0), (202.4, y + .6, z + 4.65)); [b.box('glass', (201.2, y + d * .62 - .02, z + 4.15), (202.2, y + d * .62 + .02, z + 4.5)) for d in SIDES]
    for x in (197.6, 201.8): b.tube('white', [(x, s * 18.0, z), (x, s * 18.6, z + 5.6), (x, s * 21.6, z + 6.6), (x, s * 22.2, z + 6.2)], .26, 8); b.tube('wire', [(x, s * 21.8, z + 6.4), (x, s * 21.6, z + 4.2)], .05, 4); b.box('white', (x - .25, s * 21 - 1.6, z), (x + .25, s * 21 + 1.6, z + 1.7))


def fore(b):
    """the forecastle: a breakwater, windlasses and their chains, bollards, the foremast."""
    z = DECK
    for s in SIDES: q = [V((308.0, s * 18.6, z)), V((309.6, 0, z)), V((309.6, 0, z + 3.6)), V((308.0, s * 18.6, z + 3.0))]; b.plate('hull', q, (.16, 0, 0)); [b.plate('hull', [V((308.0 + 1.6 * (1 - t), s * 18.6 * t, z)), V((306.2 + 1.6 * (1 - t), s * 18.6 * t, z)), V((308.0 + 1.6 * (1 - t), s * 18.6 * t, z + 2.8))], (0, .12, 0)) for t in (.15, .4, .65, .9)]
    b.tube('white', [(306.6, 0, z), (306.6, 0, 25), (306.6, 0, 33.6)], [.62, .5, .34], 12); b.box('white', (305.9, -1.6, 29.4), (307.3, 1.6, 29.55)); rail(b, [(306, -1.5, 29.5), (307.2, -1.5, 29.5), (307.2, 1.5, 29.5), (306, 1.5, 29.5), (306, -1.5, 29.5)], .9, 1.5); b.ball('lamp', (307.0, 0, 33.9), .3, 8, 6); b.box('white', (306.4, -1.1, 32.2), (306.9, 1.1, 32.35))
    for s in SIDES:
        y = s * 6.0; b.box('gear', (315.2, y - 2.3, z), (318.0, y + 2.3, z + .5)); B.drum(b, (316.6, y - 1.0, z + 1.5), (0, 1, 0), 1.05, 1.5, 'rope_', 'gear', z + .4); B.drum(b, (316.6, y + 1.1, z + 1.5), (0, 1, 0), .95, 1.6, 'rope_', 'gear', z + .4); b.box('gear', (314.0, y - .6, z), (315.4, y + .6, z + 1.6))
        b.tube('iron', [(317.4, y - 1.0, z + 1.2), (320.4, y - s * .4, z + .5), (321.2, y - s * .3, z + .1)], .18, 6); b.tube('gear', [(321.2, y - s * .3, z), (321.2, y - s * .3, z + .6)], .55, 12)
        B.drum(b, (311.8, s * 12.2, z + 1.4), (0, 1, 0), 1.0, 2.0, 'rope_', 'gear', z + .2)
        for x in (311, 317.5, 323.5): w = H.half(H.u(x, z), z) - 1.7; [b.tube('iron', [(x + d, s * w, z), (x + d, s * w, z + 1.0)], .32, 10) for d in (-.65, .65)]
        for x, q in ((313, 8.2), (320, 9.6)): b.tube('white', [(x, s * q, z), (x, s * q, z + 1.5)], .3, 10); b.tube('white', [(x, s * q, z + 1.45), (x, s * q, z + 1.7)], .6, 12)
    b.box('white', (311.2, -1.6, z), (313.2, 1.6, z + 2.3)); b.box('dark', (311.15, -.4, z + .15), (311.2, .4, z + 2.0)); b.tube('pipe', [(331.4, 0, z), (331.4, 0, z + 5)], .07, 6)
    # the stern: winches under the last bay, the ensign staff
    for s in SIDES: B.drum(b, (.95, s * 9.5, DECK + 1.2), (0, 1, 0), .5, 2.0, 'rope_', 'gear', DECK)
    b.tube('pipe', [(.3, 0, DECK), (-.5, 0, DECK + 4.4)], .07, 6)


ZH, EN = Y.ZH, '/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf'
FLOOD, WARM = (1.0, .86, .62), (1.0, .72, .40)
LAMPS = [('spot', (200.4, y, 56), (2.6 * d, 0, -1), FLOOD, 15000) for y in (-9, 9) for d in SIDES] + [('spot', (64, y, 53), (2.4 * d, 0, -1), FLOOD, 8000) for y in (-9, 9) for d in SIDES] + [('spot', (306.0, 0, 35), (1, 0, -1.5), FLOOD, 5000)] \
    + [('spot', (64.6, s * 33, 20), (0, -s * .6, .9), WARM, 2600) for s in SIDES] + [('point', (199.4, s * 24.6, 21.8), None, WARM, 380) for s in SIDES] + [('point', (200, s * 29, 35), None, WARM, 500) for s in SIDES] \
    + [('point', (x, s * 26.6, HATCH + 3.4), None, WARM, 170) for x, _ in LASH[1:-1:2] for s in SIDES] + [('spot', (-9, y, 24), (1.2, 0, -.9), WARM, 1300) for y in (-12, 12)]
# steel paint after a few years at sea: rust from the seams, salt, the grey of the funnels' soot
AGE = {'hull': (.30, .60, .42, .10), 'boot': (.45, .8, .55, .3), 'white': (.10, .65, .38, 0), 'deck': (.3, .9, .45, .2), 'hatch': (.3, .85, .5, .2), 'lash': (.2, .7, .55, .1), 'gear': (.3, .7, .5, .1), 'green': (.3, .6, .1, 0), 'floor': (.3, .8, .3, .1),
       'box': (.35, .55, .22, .05), 'box2': (.35, .55, .25, .05), 'boxblue': (.4, .55, .25, .05), 'boxrust': (.4, .6, .2, .05), 'boxgrey': (.2, .7, .35, .05), 'boxsand': (.35, .6, .3, .05), 'mark': (.1, .4, .05, 0), 'float': (.4, .5, 0, 0), 'steel': (.1, .6, .3, 0), 'pipe': (.1, .5, .4, 0), 'glass': (.05, .25, 0, 0), 'frame': (.1, .5, .2, 0)}


def names(coll):
    """painted on her: the line's name along her sides, on both bows and across her stern."""
    m = K.material('Paint hull', (.76, .77, .73), .55); side = lambda s, x0, z0: lambda u, v: H.at(H.u(x0 - s * u, z0 + v), z0 + v, s, .05); back = lambda y0, z0: lambda u, v: V((H.stern(z0 + v) - .06, y0 - u, z0 + v))
    for s in SIDES:
        K.letters('HEUNG SHING', EN, 8.2, side(s, 151, 5.6), m, coll, f'Side {s}', width=118); K.letters('香城海運', ZH, 2.6, side(s, 291, 8.6), m, coll, f'Bow {s}', weight=.018, width=12.4, solid=True); K.letters('HEUNG SHING LINE', EN, 1.15, side(s, 291, 6.1), m, coll, f'Bow line {s}', width=14.6)
        for x in (13.5, 165, 300):                           # draught marks
            for k in range(8): z = .5 + k * .8; K.solid(f'Mark {s}{x}{k}', (.5, .06, .3), H.at(H.u(x, z), z, s, .03), m, coll)
    K.letters('香城海運', ZH, 2.5, back(0, 8.9), m, coll, 'Stern', weight=.018, width=12.4, solid=True); K.letters('HEUNG SHING LINE', EN, 1.2, back(0, 6.3), m, coll, 'Stern line', width=15.6)


def build(look='grey', pose='full'):
    K.reset_scene(40); coll = bpy.data.collections.new('Containership'); bpy.context.scene.collection.children.link(coll); b = B.Batch(); DAY.setdefault('rope_', ((.32, .28, .20), .9))
    hull(b, 0); deck(b); casing(b); bridge(b); fore(b); marks = look != 'grey' and {BOX40: flat('香城海運', ZH, 1.25, 6.2), BOX20: flat('HEUNG SHING', EN, .72, 4.6)}; print('containers', boxes(b, pose, marks))
    if look != 'grey': names(coll)
    B.finish(b, DAY, look, coll, LAMPS, [], age=.62, weed=(-.6, .7), panes=((1.0, .70, .38), .9), table=AGE)
    if RISE[pose]:
        for o in coll.objects: o.location.z += RISE[pose]
    return coll


if __name__ == '__main__':
    c = (L / 2, 0, 24)
    B.run(build, 'containership', L, 49, 54, {'port': ((0, 1, 0), 350, c, (2400, 460)), 'starboard': ((0, -1, 0), 350, c, (2400, 460)), 'bow': ((1, 0, 0), 66, c, (1000, 1000)), 'stern': ((-1, 0, 0), 66, c, (1000, 1000)), 'top': ((0, 0, 1), 350, (L / 2, 0, 0), (2400, 400)),
        **{f'a_{e}_{n}': ((.62 * d, .74 * s, .42), 300, (L / 2, 0, 16), (1600, 860)) for e, d in (('bow', 1), ('stern', -1)) for n, s in (('port', 1), ('starboard', -1))},
        'near': ((-.55, -.70, .42), 95, (75, 0, 24), (1600, 1100)), 'fore': ((.62, -.66, .42), 105, (285, 0, 20), (1600, 1100)), 'house': ((-.50, -.75, .36), 70, (199, 0, 28), (1600, 1100))}, HERE)
