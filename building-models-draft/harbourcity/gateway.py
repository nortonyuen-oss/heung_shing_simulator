"""港威大廈 The Gateway: three of the glass towers of Harbour City, the curved pink gate between two of them, and the mall along the sea wall.

python gateway.py [--look grey] [--out DIR] [--only view,view] [--samples 40] [--scale 1] [--save]

True to scale, in metres. X runs south along the shore (left to right seen from the sea), Y inland from the sea wall (0), Z up
from the water; the street is at 4.5. The pier (terminal.py) begins 128 metres south of this one's end. How it was measured: README.md."""
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', 'shuntak')]
import ferry as F
import looks
import paint
import terminal as P
import boat_kit as B
import vehicle_kit as K
from mathutils import Vector as V
from ship_kit import Batch

Q, LEN, POD, FRONT, BACK = 4.5, 240.0, 17.5, 13.5, 64.0     # the street, the lot's length, the mall's roof, its front and back
TOP = 129.0
A, D1, D2 = 30.5, (31.0, 39.5), (118.5, 36.5)               # half a tower's length; the two dark towers' middles
G = (208.0, 35.5)                                           # the green one's
GATE = (32.0, 106.0, 12.5, 32.0, 21.5, 65.0), (54.4, 83.6, 53.4)      # x, x, y, y, foot, top; the opening: x, x, head
PITCH = 74 / 18
FOOT = 0.0                                                  # how far down the sea wall goes (the game's picture, on land, shows little of it: game.py)

DAY = {**F.DAY, **{k: P.DAY[k] for k in ('shop', 'awn1', 'awn2', 'awn3', 'awn4', 'car1', 'car2', 'car3', 'car4', 'carglass')}, 'mullion': ((.17, .24, .29), .4), 'mullgreen': ((.10, .30, .24), .4), 'pink': ((.60, .37, .29), .75), 'pink2': ((.53, .32, .25), .75), 'band': ((.60, .46, .38), .5), 'belt': ((.24, .24, .25), .6), 'deep': ((.012, .035, .055), .10), 'deep2': ((.02, .06, .09), .10), 'sea': ((.01, .20, .15), .12), 'sea2': ((.03, .30, .23), .12), 'sea3': ((.006, .09, .075), .12),
       'tan': ((.42, .33, .26), .9), 'paving': ((.40, .30, .25), .9), 'road': ((.19, .19, .19), .95), 'wall': ((.70, .70, .67), .7)}
DAY.update({f'{n}_{k}': DAY[n] for n in ('deep', 'deep2', 'sea', 'sea2', 'sea3') for k in looks.LIT})


def outline(a, b, bow, cut, step, flat=0):
    """a tower's plan, counter-clockwise: four bowed sides and four cut corners, in steps about `step` long. Each point: x, y, and whether the piece after it is a corner."""
    pts = []; H = [(-a, a, 0), (-b, b, 1), (-a, a, 2), (-b, b, 3)]
    for lo, hi, k in H:
        l = (hi - lo) / 2 - cut; n = max(2, round(2 * l / step)); far = b if k % 2 == 0 else a; w = bow if k % 2 == 0 else bow * .6
        for i in range(n + 1):
            u = -l + 2 * l * i / n; v = far - w * (u / l) ** 2
            if flat: v = far - w * (round(abs(u) / l * flat) / flat) ** 2
            p = ((u, -v), (v, u), (-u, v), (-v, -u))[k]; pts.append((*p, i == n))
    return pts


def grow(pts, cx, cy, d):
    """the outline moved out by d, on the map."""
    n, out = len(pts), []
    for i in range(n):
        (ax, ay, _), (bx, by, _) = pts[i - 1], pts[(i + 1) % n]; l = math.hypot(bx - ax, by - ay); out.append((cx + pts[i][0] + d * (by - ay) / l, cy + pts[i][1] - d * (bx - ax) / l))
    return out


def tower(b, at, z0, floors, seed, green):
    """glass from top to bottom, a pale band at every floor. The dark ones' bands stop short of the corners."""
    cx, cy = at; pts = outline(A if not green else 32.5, 20.8, 3.4, 5.6, 1.55, 5 if green else 0); n = len(pts); rnd, late = random.Random(seed), random.Random(seed + 9)
    skin, out = grow(pts, cx, cy, 0), grow(pts, cx, cy, .42); head = TOP - (2.2 if green else 7.0); h = (head - z0) / floors; kinds = ('sea', 'sea', 'sea2', 'sea3') if green else ('deep', 'deep', 'deep', 'deep2')
    b.plate('dark', [(x, y, POD) for x, y in grow(pts, cx, cy, -3.0)], (0, 0, z0 - POD)); b.plate('dark', [(x, y, z0) for x, y in grow(pts, cx, cy, -.4)], (0, 0, head - z0))
    for k in range(0, n, 9):
        x, y = grow(pts, cx, cy, -1.2)[k]; b.tube('pink' if green else 'belt', [(x, y, Q), (x, y, z0)], 1.0, 8)
    for x, y in grow(pts, cx, cy, .06): b.tube('mullgreen' if green else 'mullion', [(x, y, z0), (x, y, head + (0 if green else 4))], .085, 4, False)
    ring = lambda m, z, t, r, skip: [b.mesh(m, [(*skin[i], z), (*skin[j], z), (*r[j], z), (*r[i], z), (*skin[i], z + t), (*skin[j], z + t), (*r[j], z + t), (*r[i], z + t)], [(0, 3, 2, 1), (4, 5, 6, 7), (3, 7, 6, 2)] + ([(0, 4, 7, 3)] if skip and pts[i - 1][2] else []) + ([(1, 2, 6, 5)] if skip and pts[j][2] else [])) for i in range(n) for j in [(i + 1) % n] if not (skip and pts[i][2])]
    for f in range(floors):
        z = z0 + f * h; on = looks.floor(late, n + 6); ring('pink' if green else 'band', z, .95 if green else .55, out, not green)
        for i in range(n):
            j = (i + 1) % n; m = rnd.choice(kinds); b.poly(f'{m}_{on[i]}' if on[i] else m, [(*skin[i], z), (*skin[j], z), (*skin[j], z + h), (*skin[i], z + h)])
    if green: ring('pink', head, 2.2, out, False)
    else:
        ring('belt', z0 - 3.6, 3.6, out, False); ring('band', head, 1.1, grow(pts, cx, cy, .75), True)
        for i in range(n): j = (i + 1) % n; b.poly('deep', [(*skin[i], head), (*skin[j], head), (*skin[j], TOP - 2.6), (*skin[i], TOP - 2.6)])
        ring('band', TOP - 2.6, .4, out, False)
        for z in (TOP - 1.5, TOP - .8, TOP - .1): b.tube('band', [(*p, z) for p in out + out[:1]], .11, 4)
        for i in range(0, n, 2): b.tube('band', [(*out[i], TOP - 2.3), (*out[i], TOP)], .09, 4)
    zr = TOP - (1.0 if green else 2.7); b.plate('tan', [(x, y, zr - .5) for x, y in grow(pts, cx, cy, -.1)], (0, 0, .5)); m = 'pink' if green else 'wall'          # the roof: plant rooms round an open well
    for x0, x1, y0, y1, t in ((-20, 21, -11, -8, 3.4), (-20, 21, 8, 11, 3.4), (-20, -16, -8, 8, 3.4), (4, 8, -8, 8, 3.4), (8, 21, -8, 8, 2.6), (11, 18, -5, 5, 5.2)): b.box(m, (cx + x0, cy + y0, zr), (cx + x1, cy + y1, zr + t))
    b.box('dark', (cx - 16, cy - 8, zr), (cx + 4, cy + 8, zr + .05)); [b.box('plant', (cx - 14.5 + 6.2 * k, cy - 6, zr), (cx - 10 + 6.2 * k, cy + 6, zr + 1.9)) for k in range(3)]
    for k in range(7): x = cx - 18 + 5.6 * k; b.box('louvre', (x, cy - 11.06, zr + .8), (x + 3.6, cy - 10.9, zr + 2.5)); b.box('louvre', (x, cy + 10.9, zr + .8), (x + 3.6, cy + 11.06, zr + 2.5))
    import city as C
    for y0, y1, s in ((-17.5, -11.6, 0), (11.6, 17.5, 1)): C.roof(b, cx - 21, cy + y0, cx + 21, cy + y1, zr, seed * 7 + s, (), 1.3)
    for s in (-1, 1): C.chiller(b, cx + s * 25, cy - 5, zr, 2.6, 4.6, 2); C.chiller(b, cx + s * 25, cy + 5, zr, 2.6, 4.6, 2)
    b.tube('steel', [(cx + 14, cy, zr + 5.2), (cx + 14, cy, zr + 12)], [.22, .08], 6)


def gate(b, late):
    """the pink gate: a wall of square windows, bowed in toward the land, with a way through it."""
    (x0, x1, y0, y1, z0, z1), (a, c, head) = GATE; n = 18; row = (z1 - z0) / 11; mid, half = (x0 + x1) / 2, (x1 - x0) / 2
    bow = lambda x: 8.0 * (1 - ((x - mid) / half) ** 2); X = [x0 + PITCH * k for k in range(n + 1)]; hole = lambda k, r: 6 <= k < 12 and r < 8          # (the opening is six windows wide and eight high)
    X[6], X[12] = a, c; X[:7] = [x0 + (a - x0) * k / 6 for k in range(7)]; X[6:13] = [a + (c - a) * k / 6 for k in range(7)]; X[12:] = [c + (x1 - c) * k / 6 for k in range(7)]; Z = [z0 + (head - z0) * r / 8 for r in range(9)] + [head + (z1 - head) * r / 3 for r in (1, 2, 3)]
    for k in range(n):
        (ax, ay), (bx, by) = ((x, y0 + bow(x)) for x in X[k:k + 2]); u = V((bx - ax, by - ay, 0)); l = u.length; u /= l; f = F.Slant(b, (ax, ay, 0), u, (u.y, -u.x, 0))
        for r in range(11):
            if hole(k, r): continue
            lo, hi = Z[r], Z[r + 1]; q, t = l * .25, (hi - lo) * .25
            for s in ((0, q, lo, hi), (l - q, l, lo, hi), (q, l - q, lo, lo + t), (q, l - q, hi - t, hi)): f.box('pink', *s, -.7, 0)
            on = late.random(); b.poly('deep_warm' if on < .25 else 'deep_cool' if on < .38 else 'deep', [f.p(p, v, -.6) for p, v in ((q, lo + t), (l - q, lo + t), (l - q, hi - t), (q, hi - t))])
        r0 = 8 if 6 <= k < 12 else 0; back = y1 + bow((ax + bx) / 2) * .0; b.mesh('pink2', [(ax, ay + .65, Z[r0]), (bx, by + .65, Z[r0]), (bx, back, Z[r0]), (ax, back, Z[r0]), (ax, ay + .65, z1 - .9), (bx, by + .65, z1 - .9), (bx, back, z1 - .9), (ax, back, z1 - .9)], [(0, 3, 2, 1), (4, 5, 6, 7), (2, 3, 7, 6), (0, 1, 5, 4)] + ([(3, 0, 4, 7)] if k in (0, 12) else []) + ([(1, 2, 6, 5)] if k in (5, 17) else []))
        b.box('pink', (ax, back - .6, z1 - .9), (bx, back, z1))
    b.box('tan', (62, 21.5, z1 - .9), (77, y1 - .7, z1 - .8))


def mall(b, late):
    """the long mall at the towers' feet: pink blocks with slit windows, glass halls between them, a road under its eaves."""
    b.box('quay', (0, 0, FOOT), (LEN, 79, Q)); b.box('road', (.3, 2.2, Q), (LEN - .3, 8.6, Q + .05)); b.box('pave', (.3, 8.6, Q), (LEN - .3, FRONT + 4, Q + .16)); b.box('pave', (.3, BACK - 2, Q), (LEN - .3, 70, Q + .16)); b.box('road', (.3, 70, Q), (LEN - .3, 78.7, Q + .05)); b.box('wall', (0, 0, Q), (LEN, .7, Q + 1.0)); b.box('stone', (.3, .7, Q), (LEN - .3, 2.2, Q + .16))
    for k in range(60): b.box('mark', (4 * k + 1, 5.3, Q + .05), (4 * k + 3, 5.5, Q + .07))
    solid = ((0, 13), (30, 53), (85, 105), (124, 152), (168, 205), (222, LEN)); halls = ((13, 30), (105, 124), (205, 222)); k = 0
    b.box('dark', (.5, FRONT + 4.5, Q), (LEN - .5, BACK - .5, POD - .9)); b.box('tan', (.02, FRONT + 4, POD - .9), (LEN - .02, BACK - .02, POD - .35))
    for s, y in (('n', FRONT), ('s', BACK)):
        f = F.side(b, s, 0, y); u = (lambda a, c: (a, c)) if s == 'n' else (lambda a, c: (-c, -a)); deep = 7 if s == 'n' else 2
        for a, c in (solid if s == 'n' else ((0, 70), (84, 160), (176, LEN))):
            f.box('pink', *u(a, c), 9.0, 10.6, -deep, 0); f.box('pink', *u(a, c), 15.0, POD, -deep, 0); f.box('shop' if (int(a) // 10) % 2 else 'smoke', *u(a + .2, c - .2), 10.6, 15.0, -deep, -.8); n = max(3, round((c - a) / 2.2)); w = (c - a) / n; f.box('dark', *u(a + 1, c - 1), Q, 9.0, -deep, -3.0)
            P.shops(f, *u(a + .8, c - .8), Q, random.Random(int(a * 7 + deep)), -2.95)
            for j in range(n + 1): p = a + w * j; f.box('pink', *u(max(a, p - .62), min(c, p + .62)), 10.6, 15.0, -2, 0)
            for j in range(0, n + 1, 4): p = min(c - .6, max(a + .6, a + w * j)); f.box('pink', *u(p - .6, p + .6), Q, 9.0, -1.6, -.2)
            for p in (a, c - .5): f.box('pink2', *u(p + .01, p + .49), 9.0, POD - .01, -deep, -.01)
            f.box('pink2', *u(a, c), POD - .5, POD - .1, 0, .14)
    for a, c in halls:
        f = F.side(b, 'n', 0, FRONT + 4.4); on = looks.floor(late, 20); n = 8
        for j in range(n): p, q = a + (c - a) * j / n, a + (c - a) * (j + 1) / n; b.poly(f'sea2_{on[j]}' if on[j] else 'sea2', [f.p(x, z, .02) for x, z in ((p, Q), (q, Q), (q, POD - .9), (p, POD - .9))]); f.box('mull', p - .06, p + .06, Q, POD - .9, 0, .18)
        for z in (8, 11.5, 15): f.box('mull', a, c, z - .07, z + .07, 0, .16)
        for x in (a + (c - a) * .32, a + (c - a) * .68): b.box('pink', (x - .8, FRONT + .3, Q), (x + .8, FRONT + 2, POD - .2))
        b.box('white', (a - 4, FRONT - 3.2, 8.3), (c + 3, FRONT + .2, 8.75)); [b.tube('white', [(a - 3 + j * (c - a + 5) / 3, FRONT - 2.7, Q), (a - 3 + j * (c - a + 5) / 3, FRONT - 2.7, 8.3)], .14, 6) for j in range(4)]
    for a, c in ((53, 85), (152, 168)):                     # the set-back stretches: under the gate, and where the road turns in
        b.box('pink', (a, 17.7, 9.4), (c, 18.1, POD + .6)); n = int((c - a) / 2.3); [b.box('smoke', (a + .9 + 2.3 * k, 17.6, 10.8), (a + 1.9 + 2.3 * k, 17.8, 15.2)) for k in range(n)]; b.box('pink', (a, FRONT, 8.6), (c, 17.9, 9.4))
    for x, s in ((.45, 'e'), (LEN - .45, 'w')):              # the mall's two ends
        f = F.side(b, s, x, 0); u0, u1 = (-BACK + .6, -FRONT - 1) if s == 'e' else (FRONT + 1, BACK - .6); f.box('pink', u0, u1, 9, POD - .9, -.3, .1); f.box('pink2', u0, u1, Q, 9, -.3, 0); [f.box('smoke', u0 + 1.5 + 2.4 * k, u0 + 2.5 + 2.4 * k, 10.6, 15, 0, .14) for k in range(19)]
    b.box('wall', (152.3, 24, POD), (168.5, 52, POD + 11.5)); b.box('plant', (152.6, 24.3, POD + 11.5), (168.2, 51.7, POD + 11.7)); [b.box('seam', (152.3 + 2 * j, 23.95, POD), (152.38 + 2 * j, 24.02, POD + 11.4)) for k in range(1) for j in range(9)]; [b.box('unit', (154 + 5 * i, 26 + 5 * j, POD + 11.7), (157.6 + 5 * i, 29.6 + 5 * j, POD + 14)) for i in range(3) for j in range(5)]


def town(b):
    """what stands on the mall's roof and along the sea wall."""
    import city as C
    rnd = random.Random(8)
    for x0, y0, x1, y1, s in ((1, 19, 12, 24, 1), (226, 19, 239, 24, 2), (150.5, 54, 171, 63, 3), (63.5, 53, 86, 62, 4)): C.roof(b, x0, y0, x1, y1, POD - .35, s, (), .8)
    for k in range(13): C.light(b, 10 + 18.3 * k, 1.5, Q + .1, (0, 1), 8)
    for k in range(18):                                     # planted beds along the pavements, and on the mall's roof
        x = 2 + 13.2 * k
        if not any(a - 5 < x + 5 and x < c + 4 for a, c in ((13, 30), (105, 124), (205, 222), (152, 168))): C.bed(b, x, 9.3, x + 10.5, 11.0, Q + .16, rnd, 3)
        C.bed(b, x, 66.4, x + 10.5, 68.6, Q + .16, rnd, 2)
    for a, c in ((1, 12), (31, 52), (125, 151), (169, 204), (223, 239)): C.bed(b, a, FRONT + .9, c, FRONT + 2.9, POD, rnd)
    for a, c in ((1, 29), (33, 69), (85, 100), (104, 148), (177, 205), (209, 238)): C.bed(b, a, BACK - 1.9, c, BACK - .6, POD, rnd)
    for a, c, y in ((63.5, 74, 46), (76, 86, 46), (63.5, 74, 50), (76, 86, 50)): C.bed(b, a, y, c, y + 2.6, POD - .35, rnd, 2)
    C.bed(b, 64, 24, 75, 26.5, GATE[0][5] - .8, rnd, 0)
    for k, x in enumerate((18, 24, 30, 62, 69, 112, 118, 140, 190, 211, 217, 232)): P.car(b, x, 3.9 if k % 3 else 7.0, math.pi * (k % 2), rnd, Q + .05)


def build(look='grey', pose='port'):
    import bpy
    import city
    K.reset_scene(40); coll = bpy.data.collections.new('The Gateway'); bpy.context.scene.collection.children.link(coll); b = Batch(); late = random.Random(5)
    mall(b, late); tower(b, D1, 24.4, 28, 1, False); tower(b, D2, 24.4, 28, 2, False); tower(b, G, 22.5, 33, 3, True); gate(b, late); town(b)
    B.GREY = {'smoke': .10, 'carglass': .10, 'shop': .16, 'dark': .05, **{n + k: g for n, g in (('deep', .09), ('deep2', .12), ('sea', .17), ('sea2', .21), ('sea3', .13)) for k in ('', *('_' + q for q in looks.LIT))}}
    M = B.materials({**DAY, **city.MATS}, look); obs = b.write(M, coll)
    if look != 'grey': paint.dress(M, obs, coll, look, sys.modules[__name__])
    return coll


# twelve by four tiles of land; the sea wall is on its front edge
LOT, BASE, TALL = (0.0, -.5, LEN, 79.5), Q, 142
PAGE = dict(title='港威大廈（海港城）　線稿', note='高度由海面計；向廣東道嗰邊同地下嗰層係估計', box=(-8, 250, -4, 82, -2, 142), names={'north': '西面（向海）', 'west': '南面', 'top': '俯視（下邊係海）', 'south': '東面（廣東道，估計）', 'east': '北面'}, scale=8, dims=(
    ('north', (0, 0, 138), (61.5, 0, 138), '深色塔 61 米', 0, -18), ('north', (176, 0, 138), (240, 0, 138), '綠色塔 65 米', 0, -18), ('north', (-5, 0, 0), (-5, 0, 129), '129 米', -46, 0), ('north', (32, 0, 68), (106, 0, 68), '拱門 74 米', 0, -20), ('west', (0, 15, 138), (0, 57, 138), '42 米', 0, -18),
    ('top', (0, -2.5, 0), (240, -2.5, 0), '240 米', 0, 20), ('top', (246, 0, 0), (246, 79, 0), '79', 0, 0)))
VIEWS = {
    'north': ((0, -1, 0), 266, (120, 38, 66), (2000, 1120)), 'south': ((0, 1, 0), 266, (120, 38, 66), (2000, 1120)), 'west': ((1, 0, 0), 150, (120, 38, 66), (1100, 1120)), 'east': ((-1, 0, 0), 150, (120, 38, 66), (1100, 1120)), 'top': ((0, 0, 1), 266, (120, 39, 0), (2000, 800)),
    **{f'a_{n}': ((x * .62, y * .74, .46), 300, (120, 38, 58), (1700, 1250)) for n, x, y in (('nw', 1, -1), ('ne', -1, -1), ('sw', 1, 1), ('se', -1, 1))},
    'gate': ((-.45, -.80, .36), 130, (72, 24, 40), (1700, 1100)), 'mall': ((-.35, -.85, .30), 90, (200, 16, 16), (1700, 900)), 'head': ((-.55, -.65, .50), 90, (100, 34, 116), (1700, 1000)),
}

if __name__ == '__main__':
    B.views = lambda *a: {}
    B.REACH = 700; B.run(build, 'gateway', 240, 140, 79, VIEWS, HERE)
