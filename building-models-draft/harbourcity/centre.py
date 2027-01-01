"""海洋中心 Ocean Centre: the white horseshoe of Harbour City, open to the sea, with a straight block behind it on Canton Road.

python centre.py [--look grey] [--out DIR] [--only view,view] [--samples 40] [--scale 1] [--save]

True to scale, in metres. X runs south along the shore (left to right seen from the sea), Y inland from the sea wall (0), Z up
from the water; the street is at 4.5. It stands between the Gateway (north, one tile off) and the pier (south, next door). How it was measured: README.md."""
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', 'shuntak')]
import ferry as F
import city as C
import gateway as G
import looks
import paint
import terminal as P
import boat_kit as B
import vehicle_kit as K
from mathutils import Vector as V
from ship_kit import Batch

Q, LEN, DEEP = 4.5, 120.0, 100.0                            # the street; the lot
POD, TOP, FLOORS = 22.0, 65.0, 14                           # the mall's roof, the top of the walls, the office floors
CX, CY, R0, R1 = 71.5, 31.0, 31.0, 47.0                     # the horseshoe: its middle, its inner and outer radius
FRONT, MALL = 12.0, 8.5                                     # the ends of its legs, the mall's front
X0, X1 = 11.8, 119.4                                        # the mall's ends
REAR = (24.5, 77.0, 119.0, 97.6)                            # the straight block
Z0 = POD + 1.3; H = (TOP - 1.3 - Z0) / FLOORS
LEG, ARC = 6, 36
FOOT = 0.0                                                  # how far down the sea wall goes (the game's picture, on land, shows little of it: game.py)

DAY = {**G.DAY, 'white': ((.84, .85, .84), .6), 'wall': ((.80, .80, .77), .7), 'bronze': ((.045, .040, .036), .12), 'bronze2': ((.075, .062, .050), .14), 'panel': ((.27, .18, .13), .5), 'lime': ((.34, .38, .07), .5), 'lime2': ((.48, .48, .14), .5), 'shutter': ((.60, .61, .60), .6), 'sail': ((.66, .64, .58), .8)}
DAY.update({f'{n}_{k}': DAY[n] for n in ('bronze', 'bronze2', 'tint', 'tint2') for k in looks.LIT if n in DAY})
for n in ('tint', 'tint2'): DAY.update({n: P.DAY[n], **{f'{n}_{k}': P.DAY[n] for k in looks.LIT}})


def path(r):
    """one side of the horseshoe on the map, from the north leg's end round to the south leg's."""
    a = [(CX - r, FRONT + (CY - FRONT) * k / LEG) for k in range(LEG)]
    return a + [(CX - r * math.cos(math.pi * k / ARC), CY + r * math.sin(math.pi * k / ARC)) for k in range(ARC + 1)] + [(CX + r, FRONT + (CY - FRONT) * k / LEG) for k in range(LEG)][::-1]


def ribbon(b, pts, side, rnd, late, blank=(), split=(), z0=Z0, floors=FLOORS, h=H):
    """a wall of white bands and strips of window. side: 1 if the outside is to the right of the way along pts. blank: pieces without windows; split: piers at the start of these."""
    n = len(pts) - 1; nr = []
    for k in range(n): (ax, ay), (bx, by) = pts[k], pts[k + 1]; l = math.hypot(bx - ax, by - ay); nr.append((side * (by - ay) / l, -side * (bx - ax) / l))
    def off(k, d):
        a, c = nr[max(0, k - 1)], nr[min(n - 1, k)]; x, y = a[0] + c[0], a[1] + c[1]; q = math.hypot(x, y); x, y = x / q, y / q; s = d / (x * c[0] + y * c[1]); return pts[k][0] + x * s, pts[k][1] + y * s
    O, I = [off(k, .42) for k in range(n + 1)], [off(k, -.25) for k in range(n + 1)]; turn = (lambda p: p) if side > 0 else (lambda p: p[::-1])
    def band(k, lo, hi, m='white'): a, c, e, g = I[k], I[k + 1], O[k + 1], O[k]; F_ = [(0, 1, 2, 3), (4, 7, 6, 5), (3, 2, 6, 7)] + ([(0, 3, 7, 4)] if k == 0 else []) + ([(1, 5, 6, 2)] if k == n - 1 else []); b.mesh(m, [(*p, z) for z in (lo, hi) for p in (a, c, e, g)], [tuple(f) if side < 0 else tuple(f[::-1]) for f in F_])
    for f in range(floors):
        z = z0 + f * h; on = looks.floor(late, n + 6)
        for k in range(n):
            if k in blank: continue
            band(k, z - .02, z + 1.45); m = rnd.choice(('bronze', 'bronze', 'bronze2')); m = f'{m}_{on[k]}' if on[k] else m; a, c = pts[k], pts[k + 1]; b.poly(m, turn([(*a, z + 1.4), (*c, z + 1.4), (*c, z + h), (*a, z + h)]))
            for t in (0, .5): x, y = a[0] + (c[0] - a[0]) * t + nr[k][0] * .08, a[1] + (c[1] - a[1]) * t + nr[k][1] * .08; b.tube('mull', [(x, y, z + 1.4), (x, y, z + h)], .07, 4, False)
    for k in blank: band(k, z0 - .02, z0 + floors * h + .01)
    for k in split: x, y = off(k, .12); d = nr[min(k, n - 1)]; u = (-d[1], d[0]); b.plate('white', [(x + u[0] * s * .55 + d[0] * t, y + u[1] * s * .55 + d[1] * t, z0) for s, t in ((-1, -.3), (1, -.3), (1, .28), (-1, .28))], (0, 0, floors * h))
    for k in range(n): band(k, z0 + floors * h - .01, TOP); band(k, z0 - .5, z0 + .02)
    for k in range(n): a, c = I[k], I[k + 1]; b.poly('smoke', turn([(*a, POD), (*c, POD), (*c, z0 - .45), (*a, z0 - .45)]))


def horseshoe(b, rnd, late):
    inn, out = path(R0), path(R1); n = len(inn) - 1; zr = TOP - 1.1; ends = {0, n - 1}; part = {3, n - 3}
    ribbon(b, inn, 1, rnd, late, ends, part); ribbon(b, out, -1, rnd, late, ends, part | {LEG + 4, n - LEG - 4})
    for k in range(n): a, c, e, g = inn[k], inn[k + 1], out[k + 1], out[k]; b.poly('plant', [(*p, zr) for p in (a, c, e, g)][::-1]); b.poly('dark', [(*p, Z0 - .5) for p in (a, c, e, g)])
    for x0, x1 in ((CX - R1, CX - R0), (CX + R0, CX + R1)):                      # the legs' ends to the sea: three dark strips from top to bottom
        f = F.side(b, 'n', 0, FRONT); w, m, g = 3.2, 1.6, 1.6; b.box('white', (x0 - .45, FRONT - .03, TOP - 2.4), (x1 + .45, FRONT + .5, TOP + .02)); f.box('white', x0 - .45, x1 + .45, Z0 - .52, Z0 + .6, -.4, .35)
        at = [x0 + m + k * (w + g) for k in range(3)]; edge = [x0 - .45] + [q for a in at for q in (a, a + w)] + [x1 + .45]
        for a, c in zip(edge[::2], edge[1::2]): f.box('white', a, c, Z0 + .5, TOP - 2.3, -.4, .35)
        b.box('smoke', (x0 + .3, FRONT + .3, POD), (x1 - .3, FRONT + .6, Z0 - .4))
        for a in at:
            for k in range(FLOORS):
                z = Z0 + .6 + k * (TOP - 2.9 - Z0) / FLOORS; h = (TOP - 2.9 - Z0) / FLOORS; on = late.random(); q = '_warm' if on < .22 else '_cool' if on < .36 else ''
                for j in range(3): u = a + w * j / 3; b.poly('bronze' + q, [f.p(x, y, -.12) for x, y in ((u, z + h * .42), (u + w / 3, z + h * .42), (u + w / 3, z + h), (u, z + h))]); b.poly('panel' if (k + j) % 3 else 'bronze2', [f.p(x, y, -.12) for x, y in ((u, z), (u + w / 3, z), (u + w / 3, z + h * .42), (u, z + h * .42))])
                f.box('mull', a, a + w, z - .06, z + .06, -.12, 0); f.box('mull', a, a + w, z + h * .42 - .04, z + h * .42 + .04, -.12, -.02)
            for j in (1, 2): f.box('mull', a + w * j / 3 - .05, a + w * j / 3 + .05, Z0 + .6, TOP - 2.3, -.12, .02)
    # the roof
    for x0 in (CX - R1 + 1.5, CX + R0 + 1.5): C.roof(b, x0, 15, x0 + 13, 31, zr, int(x0), (), .8)
    for k in range(3, ARC - 2, 3):
        a = math.pi * k / ARC; r = 39 + rnd.uniform(-2, 2); x, y = CX - r * math.cos(a), CY + r * math.sin(a); rnd.choice((lambda: C.chiller(b, x, y, zr, 4.4, 2.6, 1.9), lambda: C.chiller(b, x, y, zr, 2.6, 4.4, 1.9), lambda: C.vent(b, x, y, zr), lambda: C.hut(b, x, y, zr, 4, 3.4, 2.7), lambda: C.tank(b, x, y, zr, 1.3, 2.2)))()
    for r in (R0 + 2.2, R0 + 2.9): b.tube('pipe', [(CX - r * math.cos(math.pi * k / 24), CY + r * math.sin(math.pi * k / 24), zr + .35) for k in range(2, 23)], .14, 6)


def rear(b, rnd, late):
    x0, y0, x1, y1 = REAR; zr = TOP - 1.1; cut = lambda a, c, n: [a + (c - a) * k / n for k in range(n + 1)]
    for y, s in ((y0, 1), (y1, -1)): ribbon(b, [(x, y) for x in cut(x0, x1, 28)], s, rnd, late, {0, 1, 26, 27}, {8, 14, 20} if s < 0 else {7, 21})
    for x, s in ((x0, 'e'), (x1, 'w')):                     # its ends: a wall with two columns of small windows
        f = F.side(b, s, x + (-.03 if s == 'e' else .03), 0); q = (lambda a, c: (-c, -a)) if s == 'e' else (lambda a, c: (a, c)); b.box('white', (min(x + (-.03 if s == 'e' else .03), x + (.5 if s == 'e' else -.5)), y0 - .45, POD), (max(x + (-.03 if s == 'e' else .03), x + (.5 if s == 'e' else -.5)), y1 + .45, TOP + .02))
        for k in range(FLOORS):
            for a in (y0 + 4.2, y0 + 12.2):
                z = Z0 + k * H + 1.2; on = late.random(); f.box('wall', *q(a - .25, a + 4.25), z - .25, z + 1.7, 0, .16); b.poly('bronze' + ('_warm' if on < .2 else '_cool' if on < .3 else ''), [f.p(u, v, .17) for u, v in zip((*q(a, a + 4), *q(a, a + 4)[::-1]), (z, z, z + 1.45, z + 1.45))]); f.box('mull', *q(a + 1.95, a + 2.05), z, z + 1.45, .17, .24)
        for a in (y0 + 2.6, y0 + 10.2, y0 + 17.8): f.box('white', *q(a - .4, a + .4), POD, TOP - .02, 0, .3)
    b.box('plant', (x0 + .3, y0 + .3, zr - .4), (x1 - .3, y1 - .3, zr)); C.roof(b, x0 + 2, y0 + 2, x1 - 2, y1 - 2, zr, 4, ((60, y0 + 5, 84, y1 - 4),), 1.0)
    b.box('wall', (61, y0 + 6, zr), (83, y1 - 5, zr + 4.2)); b.box('plant', (60.6, y0 + 5.6, zr + 4.2), (83.4, y1 - 4.6, zr + 4.5)); [b.box('louvre', (63 + 5 * k, y0 + 5.9, zr + 1), (66.4 + 5 * k, y0 + 6.05, zr + 3.4)) for k in range(4)]; C.aerial(b, 72, y0 + 10, zr + 4.5, 6)


def mall(b, rnd, late):
    """the white mall at its feet: a box at the north end, then a long strip with a green band, garage doors below."""
    b.box('quay', (0, 0, FOOT), (LEN, DEEP - .2, Q)); b.box('road', (.3, 2.0, Q), (LEN - .3, 7.4, Q + .05)); b.box('wall', (0, 0, Q), (LEN, .7, Q + 1.0)); b.box('stone', (.3, .7, Q), (LEN - .3, 2.0, Q + .16)); b.box('pave', (.3, 7.4, Q), (LEN - .3, 12, Q + .16)); b.box('pave', (.3, 12, Q), (X0, DEEP - .5, Q + .14)); b.box('pave', (X0, 96, Q), (LEN - .3, DEEP - .5, Q + .14))
    for k in range(30): b.box('mark', (4 * k + 1, 4.6, Q + .05), (4 * k + 3, 4.8, Q + .07))
    b.box('dark', (X0 + .6, MALL + 3.2, Q), (X1 - .3, 97, POD - 1)); b.box('tan', (X0 + .1, MALL + 1.5, POD - 1), (X1 - .05, 97.3, POD)); f = F.side(b, 'n', 0, MALL); box = 40.0
    # the north box, over an open ground floor
    f.box('white', X0, box, 11.6, POD + 1.0, -3.6, 0); b.box('wall', (X0 + .2, MALL + 3.2, Q), (X0 + .6, 97.5, 11.7))
    for k in range(3): u = X0 + 2 + 2.9 * k; f.box('mull', u - .12, u + 1.32, 14.0, 20.2, 0, .1); f.box('tint', u, u + 1.2, 14.1, 20.1, 0, .14)
    for k, w in enumerate((3.4, 3.4, 3.4)):
        u = X0 + 12 + 5.4 * k; on = paint.shop(late, 3); f.box('mull', u - .15, u + w + .15, 12.8, 20.6, 0, .1)
        for j in range(3): f.box('tint2' + (f'_{on[j]}' if on[j] else ''), u + w * j / 3 + .06, u + w * (j + 1) / 3 - .06, 12.9, 20.5, 0, .16)
    for k in range(5): b.box('white', (X0 + .6 + 6.7 * k, MALL + .5, Q), (X0 + 1.5 + 6.7 * k, MALL + 1.5, 11.7))
    P.shops(F.side(b, 'n', 0, MALL + 3.2), X0 + 1, box - 1, Q, random.Random(3))
    # the strip: parapet, green glass set back, a ledge, garage doors
    f.box('white', box, X1, 18.6, POD + 1.0, -3.6, -.3); f.box('white', box, X1, 11.4, 13.2, -3.6, 0); f.box('mull', box, X1, 13.2, 18.6, -3.6, -2.3); n = round((X1 - box - 8) / .8); rows = ('lime', 'lime', 'lime2', 'bronze', 'lime')
    f.box('tint2', box + .3, box + 7.6, 13.3, 18.5, -3, -2.1)
    for k in range(n): u = box + 8 + .8 * k; f.box(rnd.choice(rows), u + .05, u + .75, 13.3, 18.5, -2.6, -2.1 + rnd.choice((0, .12, .25)))
    for k in range(7): u = box + 11.3 * k; f.box('white', u - .01, u + .9, Q, 11.5, -2.8, -.5); f.box('white', u + .9, u + 11.3, 9.8, 11.5, -2.8, -1.1)
    for k in range(7):
        a, c = box + 11.3 * k + 1.3, min(X1 - .4, box + 11.3 * k + 10.9)
        if k % 3 == 1: f.box('shutter', a, c, Q, 9.8, -2.8, -1.5); [f.box('seam', a, c, Q + .6 * j, Q + .6 * j + .06, -1.5, -1.45) for j in range(1, 9)]
        elif k % 3 == 2: f.box('wall', a, c, Q, 9.8, -2.8, -1.5); f.box('door', a + 1, a + 2.4, Q + .16, Q + 2.6, -1.5, -1.42); f.box('louvre', a + 4, a + 8, 7, 9, -1.5, -1.4)
        else: P.shops(F.side(b, 'n', 0, MALL + 1.6), a, c, Q, rnd)
    # the end walls, and the front on Canton Road (estimated)
    for x, s in ((X0, 'e'), (X1, 'w')):
        g = F.side(b, s, x, 0); g.box('white', *((-97.8, -MALL - 3.6) if s == 'e' else (MALL + 3.6, 97.8)), 11.6, POD + 1, -.4, .05 if s == 'w' else .02)
        if s == 'e': [g.box('tint', -92 + 8 * k, -87.5 + 8 * k, 13.6, 19.4, 0, .12) for k in range(10)]; P.shops(g, -95, -14, Q, random.Random(6))
        else: g.box('wall', MALL + 1.6, 97.75, Q, 11.7, -.4, 0); [g.box('tint', 30 + 8 * k, 34.5 + 8 * k, 13.6, 19.4, 0, .12) for k in range(7)]; [g.box('louvre', 20 + 14 * k, 27 + 14 * k, 6.5, 9.5, 0, .08) for k in range(5)]
    for k in range(7): y = 27.8 + 8 * k; b.tube('pipe', [(X1 + .32, y, Q + .2), (X1 + .32, y, POD + .6)], .15, 6)            # the blank south wall: drains, air conditioners, a duct
    w = F.side(b, 'w', X1, 0)
    for k in range(13): u = 24 + 5.4 * k; w.box('unit', u, u + 1.5, 10.0, 11.1, .05, .85); w.box('fan', u + .25, u + 1.2, 10.12, 10.98, .85, .9)
    for k in range(3): w.box('tint', 15.5 + 4.2 * k, 18.2 + 4.2 * k, 14.2, 18.8, 0, .12)
    w.box('unit', 66, 67.5, 9.6, POD - .4, .05, 1.1)
    g = F.side(b, 's', 0, 97.8); g.box('white', -X1 - .08, -X0 + .08, 18.4, POD + 1.02, -2, .04); g.box('white', -X1 - .08, -X0 + .08, 10.4, 12.2, -2, .3); on = [v for _ in range(10) for v in paint.shop(late, 3)]
    for k in range(30): u = -X1 + .4 + 3.56 * k; g.box('tint2' + (f'_{on[k]}' if on[k] else ''), u, u + 3.3, 12.2, 18.4, -1.2, -.6); g.box('white', u + 3.3, u + 3.56, 12.2, 18.4, -1.2, -.2)
    P.shops(g, -X1 + 1, -78, Q, random.Random(8), -.1); P.shops(g, -58, -X0 - 1, Q, random.Random(9), -.1); g.box('tint2_warm', -76.5, -59.5, Q + .2, 10.2, -1.6, -1); g.box('white', -77, -59, 9.2, 10.0, 0, 3.4); [g.box('white', u - .3, u + .3, Q, 9.3, 2.4, 3.0) for u in (-76, -68, -60)]


def court(b, rnd, late):
    """the garden on the mall's roof, in the arms of the horseshoe: a restaurant with a curved front, white sails, planters."""
    z = POD; n = 12; arc = lambda r, k: (CX - r * math.cos(math.radians(14 + 92 * k / n)), CY + r * math.sin(math.radians(14 + 92 * k / n))); on = paint.shop(late, n)
    for k in range(n):
        a, c, e, g = arc(16, k), arc(16, k + 1), arc(28.4, k + 1), arc(28.4, k); b.poly('sail', [(*p, z + 4.4) for p in (a, c, e, g)][::-1]); b.mesh('white', [(*p, q) for q in (z + 3.7, z + 4.4) for p in (a, c)], [(0, 1, 3, 2)]); b.poly('tint2' + (f'_{on[k]}' if on[k] else ''), [(*arc(16.5, k), z), (*arc(16.5, k + 1), z), (*arc(16.5, k + 1), z + 3.8), (*arc(16.5, k), z + 3.8)]); b.tube('white', [(*arc(16.4, k), z), (*arc(16.4, k), z + 3.8)], .1, 4)
    for p, q in ((0, 0), (n, n)): a, c = arc(16, p), arc(28.4, p); b.mesh('white', [(*a, z), (*c, z), (*c, z + 4.4), (*a, z + 4.4)], [(0, 1, 2, 3)])
    for x, y in ((60, 18), (67, 18), (74, 18), (86, 20), (93, 20), (86, 27), (93, 27), (88, 36), (80, 40)):                 # sails on poles
        w = 3.1; top, low = z + 4.1, z + 3.0; cs = [(x - w, y - w), (x + w, y - w), (x + w, y + w), (x - w, y + w)]; [b.poly('sail', p) for i in range(4) for p in ([(*cs[i], low), (*cs[(i + 1) % 4], low), (x, y, top)],)]; [b.tube('mull', [(*c, z), (*c, low)], .07, 4) for c in cs]
        for dx, dy in ((-1.5, -1.3), (1.5, -1.3), (-1.5, 1.4), (1.5, 1.4)): b.box('brown', (x + dx - .5, y + dy - .5, z + .7), (x + dx + .5, y + dy + .5, z + .78)); b.tube('dark', [(x + dx, y + dy, z), (x + dx, y + dy, z + .7)], .08, 4); [b.box('black', (x + dx + e - .22, y + dy - .22, z), (x + dx + e + .22, y + dy + .22, z + .45)) for e in (-.9, .9)]
    b.box('pave', (CX - R0 + .5, MALL + 3, z), (CX + R0 - .5, CY + 2, z + .04)); C.bed(b, 42, 10.6, 62, 12.2, z, rnd, 4); C.bed(b, 64, 10.6, 82, 12.2, z, rnd, 3); C.bed(b, 84, 10.6, 101, 12.2, z, rnd, 4); C.bed(b, 97, 15, 99.5, 30, z, rnd); C.bed(b, 42.5, 15, 45, 27, z, rnd); C.bed(b, 62, 22.5, 79, 24.3, z, rnd, 2)
    C.tree(b, 84, 46, z, 7, rnd); C.tree(b, 91, 43, z, 6, rnd)
    for a, c in (((X0 + .6, MALL + .5), (40, MALL + .5)), ((40, MALL + .8), (X1 - .3, MALL + .8))): C.fence(b, a, c, z + 1, 'mull', .9)


def town(b, rnd):
    b.box('plant', (14, 55, POD), (26, 74, POD + 5)); b.box('louvre', (13.9, 57, POD + 1), (14.05, 72, POD + 4)); C.roof(b, 14.5, 55.5, 25.5, 73.5, POD + 5, 3, (), 1.2); C.roof(b, 13, 14, 23, 52, POD, 5, (), .9); C.roof(b, 27, 62, 37, 75, POD, 8, (), .8); C.roof(b, 105, 62, 118, 75, POD, 6, (), .9); C.roof(b, 14, 79, 23.5, 96, POD, 9, (), .8)
    a = math.radians(60); C.chiller(b, CX - 22 * math.cos(a), CY + 22 * math.sin(a), POD + 4.4); C.chiller(b, CX - 4, CY + 22, POD + 4.4); [C.vent(b, CX - 22 * math.cos(math.radians(q)), CY + 22 * math.sin(math.radians(q)), POD + 4.4) for q in (26, 40, 74, 100)]
    for y0 in (40, 50): C.bed(b, 116.6, y0, 118.4, y0 + 8, POD, rnd, 2)
    C.duct(b, 27, 60, 29, 74, POD)
    for k in range(6): C.light(b, 10 + 20 * k, 1.4, Q + .1, (0, 1), 8)
    for k in range(5): C.bed(b, 42 + 15.5 * k, 7.9, 50 + 15.5 * k, 9.1, Q + .16, rnd, 2)
    for k in range(6): C.bed(b, 1.2, 14 + 13.5 * k, 3.4, 24 + 13.5 * k, Q + .14, rnd, 0); [C.tree(b, 2.3, 16.5 + 13.5 * k + 5 * j, Q + .8, rnd.uniform(5, 6.6), rnd) for j in range(2)]
    for k in range(4): C.light(b, 9.4, 22 + 22 * k, Q + .1, (-1, 0), 7)
    for k, x in enumerate((9, 27, 34, 58, 77, 83, 104)): P.car(b, x, 3.3 if k % 2 else 6.1, math.pi * (k % 2), rnd, Q + .05)


def build(look='grey', pose='port'):
    import bpy
    K.reset_scene(40); coll = bpy.data.collections.new('Ocean Centre'); bpy.context.scene.collection.children.link(coll); b = Batch(); rnd, late = random.Random(12), random.Random(5)
    mall(b, rnd, late); horseshoe(b, rnd, late); rear(b, rnd, late); court(b, rnd, late); town(b, rnd)
    B.GREY = {'smoke': .10, 'carglass': .10, 'shop': .16, 'dark': .05, 'lime': .30, 'lime2': .38, 'panel': .22, **{n + k: g for n, g in (('bronze', .10), ('bronze2', .14), ('tint', .17), ('tint2', .21)) for k in ('', *('_' + q for q in looks.LIT))}}
    M = B.materials({**DAY, **C.MATS}, look); obs = b.write(M, coll)
    if look != 'grey': paint.dress(M, obs, coll, look, sys.modules[__name__])
    return coll


# six by five tiles of land, all in one picture; the sea wall is on its front edge
LOT, BASE, TALL, PIECES, ACROSS, HIGH = (0.0, -.2, LEN, 99.8), Q, 76, ((0, 0, 6, 5),), 1024 * 8 / 11, 1024
PAGE = dict(title='海洋中心（海港城）　線稿', note='高度由海面計；廣東道嗰面同地下嗰層係估計', box=(-8, 130, -9, 104, -2, 86), names={'north': '西面（向海）', 'west': '南面', 'top': '俯視（下邊係海）', 'south': '東面（廣東道，估計）', 'east': '北面'}, scale=12, dims=(
    ('north', (24.5, 0, 81), (118.5, 0, 81), '94 米', 0, -18), ('north', (-4, 0, 0), (-4, 0, 65), '65 米', -46, 0), ('north', (-1, 0, 0), (-1, 0, 22), '22 米', -40, 0), ('west', (0, 12, 81), (0, 97.6, 81), '86 米', 0, -18),
    ('top', (40.5, -3, 0), (102.5, -3, 0), '馬蹄內闊 62 米', 0, 22), ('top', (125, 0, 0), (125, 100, 0), '100 米', 46, 0)))
VIEWS = {
    'north': ((0, -1, 0), 150, (60, 48, 38), (1600, 1000)), 'south': ((0, 1, 0), 150, (60, 48, 38), (1600, 1000)), 'west': ((1, 0, 0), 150, (60, 48, 38), (1600, 1000)), 'east': ((-1, 0, 0), 150, (60, 48, 38), (1600, 1000)), 'top': ((0, 0, 1), 150, (60, 50, 0), (1600, 1300)),
    **{f'a_{n}': ((x * .62, y * .74, .50), 190, (60, 48, 32), (1700, 1250)) for n, x, y in (('nw', 1, -1), ('ne', -1, -1), ('sw', 1, 1), ('se', -1, 1))},
    'court': ((-.12, -.80, .52), 92, (68, 26, 34), (1700, 1100)), 'mall': ((-.40, -.85, .26), 74, (38, 10, 20), (1700, 1000)),
}

if __name__ == '__main__':
    B.views = lambda *a: {}
    B.REACH = 700; B.run(build, 'centre', 120, 80, 100, VIEWS, HERE)
