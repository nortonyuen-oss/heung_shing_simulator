"""維園 as six lots of 80 m, two across and three deep: everything in them at the size it is in life, so fewer things than in the real park of 19 ha.

python victoria.py [--look grey] [--out DIR] [--only view,view] [--samples 40]      `all` is the park as it stands when the six are laid together
Each lot has its own walk all round, so it also stands alone. Metres, Z up; a lot's far corner is x 0, y 80. Sizes: README.md."""
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE]
import parks as P
from parks import B, C, K, V, arc, band, basketball, bench, circle, disc, fence, flood, goal, hedge, hoop, kerb, lamp, line, litter, man, net, patch, pavilion, prism, rounded, roundabout, sign, springer, swings, tubes, turn, vending

W, EDGE = 80.0, 3.2                                         # a lot, and the walk round it
P.DAY.update({'pond': ((.03, .22, .24), .08), 'turf': ((.16, .30, .05), .95), 'bowl': ((.13, .32, .07), .95), 'tennis': ((.04, .17, .38), .8), 'tennisout': ((.05, .24, .14), .8), 'canvas': ((.80, .80, .76), .6), 'vault': ((.56, .60, .62), .35), 'walk': ((.50, .44, .35), .9), 'sail': ((.80, .78, .72), .6)})
GREY = {'pond': .28, 'turf': .46, 'bowl': .43, 'tennis': .32, 'tennisout': .38, 'canvas': .80, 'vault': .66, 'walk': .60, 'sail': .82}


def spline(pts, step=8, closed=False):
    """a smooth way through the points."""
    n = len(pts); q = [pts[k % n] for k in range(-1, n + 2)] if closed else [pts[0], *pts, pts[-1]]; out = []
    for a, b, c, d in zip(q, q[1:], q[2:], q[3:]):
        for k in range(step): t = k / step; out.append(tuple(.5 * (2 * b[i] + (c[i] - a[i]) * t + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t * t + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * t ** 3) for i in (0, 1)))
    return out if closed else out + [tuple(pts[-1])]


class Lot:
    """one lot's ground: lawn, the walk round it, what is taken, and the trees in what is left."""
    def __init__(self, b, rnd, hill=None):
        self.b, self.rnd, self.hill, self.taken, self.ways = b, rnd, hill, [], 0
        b.box('curb', (0, 0, -.6), (W, W, -.05)); b.box('lawn', (.3, .3, -.6), (W - .3, W - .3, 0)); e, i = [(.3, .3), (W - .3, .3), (W - .3, W - .3), (.3, W - .3)], [(EDGE, EDGE), (W - EDGE, EDGE), (W - EDGE, W - EDGE), (EDGE, W - EDGE)]
        band(b, 'walk', [(*p, .02) for p in i], [(*p, .02) for p in e]); band(b, 'curb', [(x + (.18 if x < 40 else -.18), y + (.18 if y < 40 else -.18), .14) for x, y in i], [(*p, .14) for p in i])
        for p, q in zip(i, i[1:] + i[:1]): b.poly('curb', [(*p, 0), (*q, 0), (*q, .14), (*p, .14)])
    def z(self, x, y):
        if not self.hill: return 0
        hx, hy, r, h = self.hill; d = math.hypot(x - hx, y - hy) / r; return h * (1 if d < .42 else .5 + .5 * math.cos(math.pi * (d - .42) / .58) if d < 1 else 0)
    def rect(self, x0, y0, x1, y1, g=.6): self.taken.append(lambda x, y, r: x0 - g - r < x < x1 + g + r and y0 - g - r < y < y1 + g + r)
    def round(self, cx, cy, q, g=.6): self.taken.append(lambda x, y, r: math.hypot(x - cx, y - cy) < q + g + r)
    def way(self, pts, w=2.6, m='walk', smooth=True):
        """a path: a ribbon along its line, a kerb each side where it crosses the lawn."""
        c = spline(pts) if smooth else pts; self.ways += 1; z = .022 + .0015 * self.ways; n = []
        for k in range(len(c)): a, q = V((*c[max(0, k - 1)], 0)), V((*c[min(len(c) - 1, k + 1)], 0)); d = (q - a).normalized(); n.append(V((-d.y, d.x, 0)) * w / 2)
        for k in range(len(c) - 1):
            p, q = [V((*c[j], self.z(*c[j]) + z + (.12 if self.hill and 0 < self.z(*c[j]) else 0))) for j in (k, k + 1)]; self.b.poly(m, [p - n[k], q - n[k + 1], q + n[k + 1], p + n[k]])
        self.taken.append(lambda x, y, r: any(math.hypot(x - u, y - v) < w / 2 + .5 + r for u, v in c))
    def free(self, x, y, r): return EDGE + .9 + r < x < W - EDGE - .9 - r and EDGE + .9 + r < y < W - EDGE - .9 - r and not any(t(x, y, r) for t in self.taken)
    def plant(self, n, h=(6.5, 10), gap=4.6, near=None, flowers=.35):
        """trees where there is room, low ones to the front, and shrubs under and between them."""
        stand = []
        for _ in range(n * 60):
            if len(stand) >= n: break
            x, y = self.rnd.uniform(4, 76), self.rnd.uniform(4, 76); t = self.rnd.uniform(*h) * (.72 if y < 16 else .86 if y < 30 else 1)
            if self.free(x, y, .5) and all(math.hypot(x - u, y - v) > gap for u, v in stand): stand.append((x, y)); q = self.rnd.random(); (P.flame if q < .09 else P.palm if q < .16 else C.tree)(self.b, x, y, self.z(x, y), *((t * .8, self.rnd) if q < .09 else (self.rnd, t) if q < .16 else (t, self.rnd)))
        for _ in range(round(n * 9)):
            x, y = self.rnd.uniform(4, 76), self.rnd.uniform(4, 76); r = self.rnd.uniform(.35, .7)
            if self.free(x, y, r * .5): P.shrubs(self.b, x - .31 - r, y - .31 - r, x + .31 + r, y + .31 + r, self.z(x, y), self.rnd, 2, (.35, .7), flowers)
    def furnish(self, every=16):
        """lamps and benches along the walk round the lot."""
        for k in range(5):
            t = 8 + 16 * k
            for x, y, a in ((t, EDGE + .5, math.pi), (t, W - EDGE - .5, 0), (EDGE + .5, t, math.pi / 2), (W - EDGE - .5, t, -math.pi / 2)):
                lamp(self.b, x, y); u, v = (x + 5, y) if y in (EDGE + .5, W - EDGE - .5) else (x, y + 5)
                if k < 4: patch(self.b, 'walk', u - 1.3, v - 1.3, u + 1.3, v + 1.3, .018); bench(self.b, u, v, a); self.rect(u - 1.2, v - 1.2, u + 1.2, v + 1.2, 0)


def cage(b, pts, h=4.0, gap=2.6):
    """a court's fence of posts and rails: at this lot's 9 px a metre its wire would only be specks."""
    for p, q in zip(pts, pts[1:]):
        p, q = V((*p, 0)), V((*q, 0)); n = max(1, round((q - p).length / gap)); up = V((0, 0, h)); [b.tube('mesh', [p.lerp(q, k / n), p.lerp(q, k / n) + up], .045, 5) for k in range(n + 1)]; [b.tube('mesh', [p + up * t, q + up * t], .032, 4) for t in (.03, .35, .68, 1)]


def shelter(b, x, y, a, l=8.0, w=3.0, m='roof2'):
    """a flat shelter on posts with a bench under it, 2.8 m to the eaves."""
    at = turn(x, y, a); prism(b, 'walk', at, -l / 2 - .3, -w / 2 - .3, 0, l / 2 + .3, w / 2 + .3, .06); prism(b, m, at, -l / 2 - .5, -w / 2 - .5, 2.8, l / 2 + .5, w / 2 + .5, 2.98); n = round(l / 2.6)
    for k in range(n + 1): [b.tube('white', [at(-l / 2 + l * k / n, v, 0), at(-l / 2 + l * k / n, v, 2.8)], .07, 7) for v in (-w / 2, w / 2)]
    for k in range(n): q = at(-l / 2 + l * (k + .5) / n, w / 2 - .6, 0); bench(b, q[0], q[1], a, .06)


def pitch(b, cx, cy, l=40.0, w=20.0):
    """a five-a-side pitch of 40 x 20 m, its length along y, 1 m of margin, its fence."""
    x0, y0, x1, y1 = cx - w / 2 - 1, cy - l / 2 - 1, cx + w / 2 + 1, cy + l / 2 + 1; patch(b, 'court', x0, y0, x1, y1, .03); ln = lambda p, closed=False: line(b, p, .045, .08, 'line', closed)
    ln([(cx - w / 2, cy - l / 2), (cx + w / 2, cy - l / 2), (cx + w / 2, cy + l / 2), (cx - w / 2, cy + l / 2)], True); ln([(cx - w / 2, cy), (cx + w / 2, cy)]); ln(arc(cx, cy, 3, 0, 2 * math.pi))
    for s in (-1, 1): e = cy + s * l / 2; ln([(cx - 1.5 - 6 * math.cos(t), e - s * 6 * math.sin(t)) for t in [math.pi / 2 * k / 8 for k in range(9)]] + [(cx + 1.5 + 6 * math.sin(t), e - s * 6 * math.cos(t)) for t in [math.pi / 2 * k / 8 for k in range(9)]]); goal(b, cx, e, s * math.pi / 2 * -1)
    return x0, y0, x1, y1


def boats(b, rnd):
    """1/6: the model boat pool of 954 sq m, the bandstand with its 100 seats, a pavilion on a knoll."""
    t = Lot(b, rnd, (60.0, 59.0, 13.0, 2.6)); hx, hy, hr, hh = t.hill; R = [[(hx + hr * q * math.cos(a), hy + hr * q * math.sin(a)) for a in [2 * math.pi * k / 40 for k in range(40)]] for q in (1, .88, .78, .68, .58, .48, .42)]
    for lo, hi in zip(R, R[1:]): band(b, 'lawn', [(*p, t.z(*p) + .004) for p in hi], [(*p, t.z(*p) + .004) for p in lo])
    b.poly('stone', [(*p, hh + .01) for p in R[-1]]); pavilion(b, hx, hy, 2.9, 'roof2', hh); t.round(hx, hy, 5.2); t.taken.append(lambda x, y, r: 0 < (x - hx) - (y - hy) < 26 and abs((x - hx) + (y - hy)) < 7 + r)                      # the knoll seen clear from the front
    raw = [(12, 2), (18, 9), (30, 11.5), (38, 7.5), (47, 10.5), (56, 9), (60, 1), (55, -7.5), (43, -9), (34, -5.5), (25, -9.5), (15, -7)]; s = spline(raw, 6, True); area = abs(sum(a[0] * c[1] - c[0] * a[1] for a, c in zip(s, s[1:] + s[:1]))) / 2; f = math.sqrt(954 / area); mx, my = 36, 1.5
    pond = [(41 + (x - mx) * f, 21.5 + (y - my) * f) for x, y in s]; n = len(pond)
    out = lambda d: [(x + d * (pond[(k + 1) % n][1] - pond[k - 1][1]) / max(1e-6, math.dist(pond[(k + 1) % n], pond[k - 1])) * sg, y - d * (pond[(k + 1) % n][0] - pond[k - 1][0]) / max(1e-6, math.dist(pond[(k + 1) % n], pond[k - 1])) * sg) for k, (x, y) in enumerate(pond)]; sg = 1 if sum(a[0] * c[1] - c[0] * a[1] for a, c in zip(s, s[1:] + s[:1])) > 0 else -1
    b.poly('pond', [(*p, .06) for p in pond]); band(b, 'stone', [(*p, .42) for p in pond], [(*p, .42) for p in out(.5)]); band(b, 'walk', [(*p, .028) for p in out(.5)], [(*p, .028) for p in out(3.0)])
    for ring, z0 in ((pond, .06), (out(.5), 0)):
        for k in range(n): p, q = ring[k], ring[(k + 1) % n]; b.poly('stone', [(*p, z0), (*q, z0), (*q, .42), (*p, .42)]); b.poly('stone', [(*q, z0), (*p, z0), (*p, .42), (*q, .42)])
    rim = out(3.0); t.taken.append(lambda x, y, r: any(math.hypot(x - u, y - v) < 3.6 + r for u, v in rim) or sum((a[1] > y) != (c[1] > y) and x < (c[0] - a[0]) * (y - a[1]) / (c[1] - a[1]) + a[0] for a, c in zip(pond, pond[1:] + pond[:1])) % 2)
    for x, y, a, m in ((27, 22, .5, 'red'), (36, 25, 2.2, 'blue'), (45, 18, 1.1, 'yellow'), (52, 24, 2.9, 'green'), (57, 19, .2, 'orange')):        # the boats are models, a metre long
        at = turn(x, y, a); b.poly(m, [at(-.5, -.13, .2), at(.25, -.13, .2), at(.6, 0, .2), at(.25, .13, .2), at(-.5, .13, .2)]); [b.poly(m, [at(*p, .2), at(*q, .2), at(q[0] * .9, q[1] * .6, .06), at(p[0] * .9, p[1] * .6, .06)]) for p, q in (((-.5, -.13), (.25, -.13)), ((.25, -.13), (.6, 0)), ((.6, 0), (.25, .13)), ((.25, .13), (-.5, .13)))]; b.tube('white', [at(.1, 0, .2), at(.1, 0, 1.5)], .02, 4)
        for u in ([at(.07, 0, .3), at(-.5, 0, .3), at(.07, 0, 1.45)], [at(.13, 0, .3), at(.55, 0, .25), at(.13, 0, 1.25)]): b.poly('sail', u); b.poly('sail', u[::-1])
    cx, cy = 23.0, 64.0; disc(b, 'stone', cx, cy, 8.52, 0, .9, 40); t.round(cx, cy, 9); seat = (cx, cy - 2)                                            # the stage, 228 sq m
    for k, r in enumerate((9.1, 9.7)): z = .6 - .3 * k; a = [math.pi * (1.22 + .56 * j / 16) for j in range(17)]; band_ = [[(cx + q * math.cos(i), cy + q * math.sin(i), z) for i in a] for q in (r - .62, r)]; [(b.poly('stone2', [band_[0][j], band_[1][j], band_[1][j + 1], band_[0][j + 1]]), b.poly('stone2', [(*band_[1][j][:2], 0), (*band_[1][j + 1][:2], 0), band_[1][j + 1], band_[1][j]])) for j in range(16)]
    posts = [(cx + 7.6 * math.cos(a), cy + 7.6 * math.sin(a)) for a in [math.pi * k / 3 + math.pi / 6 for k in range(6)]]; top = [V((x, y, 5.2 if k in (3, 4) else 4.4)) for k, (x, y) in enumerate(posts)]; peak = V((cx, cy, 7.6))
    for (x, y), e in zip(posts, top): b.tube('white', [(x, y, .9), e], .13, 8)
    for k in range(6):                                                                   # the canopy, drawn tight between its mast and its posts
        p, q = top[k], top[(k + 1) % 6]; N, grid = 8, []
        for i in range(N + 1): u = i / N; grid.append([peak.lerp(p.lerp(q, j / N), u) - V((0, 0, 1.1 * math.sin(math.pi * u) * .9 + .55 * u * math.sin(math.pi * j / N))) + (V((cx, cy, 0)) - (p + q) / 2 + V((0, 0, (p.z + q.z) / 2))) * .16 * u * math.sin(math.pi * j / N) for j in range(N + 1)])
        for i in range(N):
            for j in range(N): f4 = [grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]]; b.poly('canvas', f4); b.poly('canvas', [v - V((0, 0, .06)) for v in f4[::-1]])
    b.tube('white', [(cx, cy, 7.2), (cx, cy, 8.3)], [.10, .03], 6); b.poly('walk', [(cx + 17.5 * math.cos(a), cy + 17.5 * math.sin(a), .03) for a in [math.pi * (1.22 + .56 * j / 20) for j in range(21)]] + [(cx + 9 * math.cos(a), cy + 9 * math.sin(a), .03) for a in [math.pi * (1.78 - .56 * j / 20) for j in range(21)]])
    for row in range(5):                                                                 # a hundred seats, twenty to a row
        r = 11.6 + 1.15 * row
        for k in range(20): a = math.pi * (1.5 + .25 * (k - 9.5) / 9.5); at = turn(cx + r * math.cos(a), cy + r * math.sin(a), a + math.pi / 2); prism(b, 'blue', at, -.22, -.2, .40, .22, .2, .45); prism(b, 'blue', at, -.22, -.24, .45, .22, -.20, .82); b.tube('steel', [at(0, 0, 0), at(0, 0, .4)], .05, 5)
    t.taken.append(lambda x, y, r: math.hypot(x - cx, y - cy) < 18 + r and y < cy - 3 or 0 < (x - cx) - (y - cy) < 38 and abs((x - cx) + (y - cy)) < 11 + r)
    t.way([(3, 40), (12, 41), (24, 45.5), (36, 44), (48, 40), (62, 38), (77, 41)], 3.0); t.way([(44, 42), (43, 54), (44, 66), (40, 77)], 2.6); t.way([(62, 38), (66, 43.5), (62, 48), (59.5, 54)], 2.0); t.way([(40, 42), (41, 36), (41, 34)], 2.6)
    for x, y in ((14, 43.5), (30, 47.5), (47, 43), (58, 40.8), (41.3, 60), (68, 42.8)): lamp(b, x, y)
    for x, y, a in ((20, 42.0, math.pi), (52, 37.2, math.pi), (45.8, 60, -math.pi / 2)): bench(b, x, y, a); t.rect(x - 1, y - 1, x + 1, y + 1, 0)
    t.furnish(); t.plant(64, gap=4.1); [man(b, x, y) for x, y in ((30, 40), (22, 66), (20, 50), (41, 34))]


def bowls(b, rnd):
    """2/6: two bowling greens of six rinks each, 35 x 29 m; a playground; a sitting-out garden."""
    t = Lot(b, rnd)
    for x0 in (8.2, 42.8):
        x1, y0, y1 = x0 + 29, 39.5, 74.5; patch(b, 'walk', x0 - 2, y0 - 2, x1 + 2, y1 + 1.6, .03); b.box('hedge', (x0 - 1, y0 - 1, 0), (x1 + 1, y0 - .5, .55)); b.box('hedge', (x0 - 1, y1 + .5, 0), (x1 + 1, y1 + 1, .55)); [b.box('hedge', (x, y0 - .49, 0), (x + .5, y1 + .49, .55)) for x in (x0 - 1, x1 + .5)]
        band(b, 'dark', [(x0, y0, .04), (x1, y0, .04), (x1, y1, .04), (x0, y1, .04)], [(x0 - .45, y0 - .45, .04), (x1 + .45, y0 - .45, .04), (x1 + .45, y1 + .45, .04), (x0 - .45, y1 + .45, .04)]); b.box('bowl', (x0, y0, 0), (x1, y1, .10))
        for k in range(7): x = x0 + .1 + 4.8 * k; [b.box('white', (x - .05, y - .03, .1), (x + .05, y + .03, .45)) for y in (y0 + .2, y1 - .2)]; line(b, [(x, y0 + .3), (x, y1 - .3)], .105, .035) if 0 < k < 6 else None
        for k in range(6): x = x0 + 2.5 + 4.8 * k; [(b.box('board', (x - .22, y - .03, .3), (x + .22, y + .03, .75)), b.tube('iron', [(x, y, .05), (x, y, .3)], .03, 4)) for y in (y0 - .3, y1 + .3)]
    t.rect(6, 37.4, 74, 76.2, .2); shelter(b, 22.7, 35.6, 0, 12, 2.4); shelter(b, 57.3, 35.6, 0, 12, 2.4); t.rect(16, 33.8, 29.4, 37.2); t.rect(50.6, 33.8, 64, 37.2)
    for x, y, a in ((6.0, 38.2, math.pi / 4), (40, 38.2, math.pi / 2), (74, 38.2, 3 * math.pi / 4), (74, 75.8, -3 * math.pi / 4), (40, 75.8, -math.pi / 2), (6.0, 75.8, -math.pi / 4)): flood(b, x, y, a, 9)
    b.poly('rubber2', [(*p, .03) for p in spline([(7, 10), (14, 7), (23, 8.5), (32, 7), (37, 13), (34, 20), (36, 27), (27, 30.5), (18, 28), (9, 30), (6.5, 21)], 7, True)]); b.poly('rubber', [(*p, .034) for p in spline([(9, 11), (15, 9), (20, 12), (17, 17), (10, 16)], 6, True)]); b.poly('rubber', [(*p, .034) for p in spline([(26, 9), (33, 9.5), (34, 16), (28, 18), (24, 14)], 6, True)])
    tubes(b, 21, 23.5); net(b, 29.6, 13.3, 2.7, 4.0); roundabout(b, 13.6, 12.8, 1.2); [springer(b, *q) for q in ((19.5, 11.5, .4, 'yellow'), (22, 14.6, 2, 'red'), (9.5, 24, 4, 'blue'))]; t.rect(6, 6.5, 37.5, 31, .4)
    t.way([(39.6, 2), (40, 12), (39.4, 24), (40, 38)], 2.8); t.way([(40, 20), (50, 21), (58, 17), (66, 20), (78, 19)], 2.4); t.way([(58, 17), (57, 9), (58, 2)], 2.2); t.way([(3, 33), (16, 32.6), (40, 32.8), (60, 32.4), (77, 33)], 2.2); disc(b, 'stone', 58, 18, 5.4, 0, .05, 30); t.round(58, 18, 5.4); pavilion(b, 58, 18, 2.9, 'roof2')
    for x, y, a in ((42.2, 15, -math.pi / 2), (42.2, 26, -math.pi / 2), (53.2, 23.6, .6), (64, 14, -2), (47, 19, math.pi)): bench(b, x, y, a); t.rect(x - .9, y - .9, x + .9, y + .9, 0)
    for x, y in ((38, 7), (41.8, 20.5), (38, 30.6), (49, 23), (66, 22), (56, 7), (70, 31), (8, 32)): lamp(b, x, y)
    swings(b, 11.5, 20.2, math.pi / 2, 2); t.furnish(); t.plant(34, gap=3.9); [man(b, x, y) for x, y in ((40, 10), (24, 50), (60, 62), (30, 20), (62, 20))]


def lawn(b, rnd):
    """3/6: the central lawn, 58 x 38 m, its jogging path, and the fountain plaza."""
    t = Lot(b, rnd); x0, y0, x1, y1 = 11, 30.6, 69, 68.6; b.poly('turf', rounded(x0, y0, x1, y1, 6, .012)); band(b, 'track', rounded(x0 - .8, y0 - .8, x1 + .8, y1 + .8, 6.8, .03), rounded(x0 - 3.2, y0 - 3.2, x1 + 3.2, y1 + 3.2, 9.2, .03)); t.rect(x0 - 3.2, y0 - 3.2, x1 + 3.2, y1 + 3.2, .3)
    line(b, rounded(x0 - 2, y0 - 2, x1 + 2, y1 + 2, 8, .035), .036, .07, 'line', True); cx, cy = 40, 14.4; disc(b, 'stone', cx, cy, 11.4, 0, .035, 48); t.round(cx, cy, 11.4)
    for r in (10.4, 8.2): b.poly('stone2', circle(cx, cy, r, 48, .037 + (11 - r) * .001)); b.poly('stone', circle(cx, cy, r - .5, 48, .0375 + (11 - r) * .001))
    ring = lambda r, z: circle(cx, cy, r, 44, z); band(b, 'granite', ring(5.5, .55), ring(6.0, .55)); [b.poly('granite', [ring(6, 0)[k], ring(6, 0)[(k + 1) % 44], ring(6, .55)[(k + 1) % 44], ring(6, .55)[k]]) for k in range(44)]; [b.poly('granite', [ring(5.5, 0)[(k + 1) % 44], ring(5.5, 0)[k], ring(5.5, .55)[k], ring(5.5, .55)[(k + 1) % 44]]) for k in range(44)]; b.poly('pond', ring(5.5, .38))
    disc(b, 'granite', cx, cy, 1.5, .3, .9, 20); b.tube('net', [(cx, cy, .9), (cx, cy, 3.0), (cx, cy, 4.4)], [.22, .14, .03], 7)                    # a jet of 4 m, and sixteen that lean in to it
    for k in range(16): a = 2 * math.pi * k / 16; b.tube('net', [(cx + math.cos(a) * (4.6 - 3.0 * s), cy + math.sin(a) * (4.6 - 3.0 * s), .4 + 6.4 * s * (1 - s) + .5 * s) for s in [j / 7 for j in range(8)]], [.07, .065, .06, .06, .055, .05, .05, .04], 5)
    for k in range(8):
        a = math.pi * (k + .5) / 4
        if k in (1, 2, 5, 6): bench(b, cx + 9.4 * math.cos(a), cy + 9.4 * math.sin(a), a - math.pi / 2)
        lamp(b, cx + 10.6 * math.cos(a + .33), cy + 10.6 * math.sin(a + .33))
    t.way([(2, 14), (16, 13), (30, 14.4)], 3.2); t.way([(50, 14.4), (64, 15.6), (78, 14)], 3.2); t.way([(40, 24), (40, 27.6)], 3.4, smooth=False); t.way([(40, 2), (40, 4)], 4.4, smooth=False)
    for x, y in ((14, 15.6), (24, 11.6), (57, 17.2), (67, 13), (6.0, 26.6), (74, 26)): lamp(b, x, y)
    for x in (16, 64): shelter(b, x, 22.6, 0, 8, 2.4); t.rect(x - 4.8, 20.6, x + 4.8, 24.6)
    t.furnish(); [C.tree(b, x + rnd.uniform(-.8, .8), 73.9, 0, rnd.uniform(6.2, 8.2), rnd) for x in range(8, 76, 7)]; [C.tree(b, 5.8, y + rnd.uniform(-.8, .8), 0, rnd.uniform(5.8, 7.6), rnd) for y in range(34, 70, 7)]; t.plant(44, gap=3.9); [man(b, x, y) for x, y in ((31, 20), (40, 50), (20, 60), (68, 28.6))]


def tennis(b, rnd):
    """4/6: four tennis courts of 23.77 x 10.97 m; the indoor pool, 50 x 25 m under a vault."""
    t = Lot(b, rnd); x0, y0, x1, y1 = 8, 4.6, 72, 38.4; patch(b, 'tennisout', x0, y0, x1, y1, .03); t.rect(x0, y0, x1, y1, .2); cy = (y0 + y1) / 2; cage(b, [(39, y1), (x0, y1), (x0, y0), (x1, y0), (x1, y1), (41, y1)], 3.6)
    for k in range(4):
        cx = x0 + 8 + 16 * k; L, D = 23.77, 10.97; patch(b, 'tennis', cx - D / 2, cy - L / 2, cx + D / 2, cy + L / 2, .035); ln = lambda p, c=False: line(b, p, .045, .06, 'line', c); S = 4.115
        ln([(cx - D / 2, cy - L / 2), (cx + D / 2, cy - L / 2), (cx + D / 2, cy + L / 2), (cx - D / 2, cy + L / 2)], True); [ln([(cx + s * S, cy - L / 2), (cx + s * S, cy + L / 2)]) for s in (-1, 1)]; [ln([(cx - S, cy + s * 6.4), (cx + S, cy + s * 6.4)]) for s in (-1, 1)]; ln([(cx, cy - 6.4), (cx, cy + 6.4)]); [ln([(cx, cy + s * L / 2), (cx, cy + s * (L / 2 - .15))]) for s in (-1, 1)]
        for s in (-1, 1): b.tube('green', [(cx + s * 6.4, cy, 0), (cx + s * 6.4, cy, 1.07)], .05, 7)
        b.tube('white', [(cx - 6.4, cy, 1.05), (cx, cy, .914), (cx + 6.4, cy, 1.05)], .035, 4); [b.tube('net', [(cx - 6.4, cy, z), (cx + 6.4, cy, z)], .009, 3) for z in (.15, .35, .55, .75)]; [b.tube('net', [(cx - 6.4 + .4 * j, cy, .03), (cx - 6.4 + .4 * j, cy, 1.0)], .008, 3) for j in range(33)]
        q = cx + 7.3; [b.tube('green', [(q + u, cy + v, 0), (q + u * .6, cy + v * .6, 1.8)], .035, 5) for u in (-.4, .4) for v in (-.4, .4)]; b.box('green', (q - .28, cy - .28, 1.8), (q + .28, cy + .28, 1.87)); b.box('green', (q + .24, cy - .28, 1.87), (q + .28, cy + .28, 2.4))
    for x in (x0 - .5, 24, 40, 56, x1 + .5): [flood(b, x, y, a, 11) for y, a in ((y0 - .45, math.pi / 2 + (.5 if x > 60 else -.5 if x < 20 else 0)), (y1 + .5, -math.pi / 2 - (.5 if x > 60 else -.5 if x < 20 else 0)))]
    X0, Y0, X1, Y1, E, H = 8.0, 43.5, 72.0, 75.5, 5.2, 11.4; t.rect(X0 - 1.2, Y0 - 2.6, X1 + 1.2, Y1 + .4, .2); b.box('deck', (X0 - 1, Y0 - 1, 0), (X1 + 1, Y1 + .6, .25)); z = .25; N = 18                     # the hall
    b.box('tile', (X0 + .4, Y0 + .4, .25), (X1 - .4, Y1 - .4, .30)); P_ = (15, Y0 + 2.6, 65, Y0 + 27.6); patch(b, 'water', *P_, .33); band(b, 'white', [(P_[0], P_[1], .34), (P_[2], P_[1], .34), (P_[2], P_[3], .34), (P_[0], P_[3], .34)], [(P_[0] - .5, P_[1] - .5, .34), (P_[2] + .5, P_[1] - .5, .34), (P_[2] + .5, P_[3] + .5, .34), (P_[0] - .5, P_[3] + .5, .34)])
    for k in range(1, 10): y = P_[1] + 2.5 * k; b.tube('red' if k in (1, 9) else 'white', [(P_[0], y, .38), (P_[2], y, .38)], .06, 4)
    for k in range(10): y = P_[1] + 2.5 * (k + .5); line(b, [(P_[0] + 2, y), (P_[2] - 2, y)], .335, .25, 'lane')
    roof = lambda s: (Y0 - .6 + (Y1 - Y0 + 1.2) * s, E + (H - E) * math.sin(math.pi * (.10 + .80 * s)) ** 1.0 - (H - E) * math.sin(math.pi * .10))
    for k in range(N):
        (ya, za), (yb, zb) = roof(k / N), roof((k + 1) / N); m = 'glass' if k in (7, 8) else 'vault'; u0, u1 = X0 - 1.2, X1 + 1.2; b.poly(m, [(u0, ya, za), (u1, ya, za), (u1, yb, zb), (u0, yb, zb)]); b.poly('white', [(u0, yb, zb - .25), (u1, yb, zb - .25), (u1, ya, za - .25), (u0, ya, za - .25)]); [b.poly('white', [(u, ya, za - .25), (u, yb, zb - .25), (u, yb, zb), (u, ya, za)][::w]) for u, w in ((u0, -1), (u1, 1))]
    b.poly('white', [(X0 - 1.2, roof(0)[0], roof(0)[1] - .25), (X1 + 1.2, roof(0)[0], roof(0)[1] - .25), (X1 + 1.2, *roof(0)), (X0 - 1.2, *roof(0))])
    for k in range(17): x = X0 + (X1 - X0) * k / 16; b.tube('white', [(x, *q) for q in [(y_, z_ + .06) for y_, z_ in [roof(j / N) for j in range(N + 1)]]], .07, 4); b.tube('white', [(x, Y0, .25), (x, Y0, E - .1)], .10, 6); [b.tube('white', [(x + 2 * j, Y0, .25), (x + 2 * j, Y0, E - .1)], .04, 4) for j in (1,) if k < 16]
    for zz in (.35, 2.3, E - .2): b.tube('white', [(X0, Y0, zz), (X1, Y0, zz)], .06, 4)
    top = lambda y: next(za + (zb - za) * (y - ya) / (yb - ya) for (ya, za), (yb, zb) in zip([roof(j / N) for j in range(N)], [roof((j + 1) / N) for j in range(N)]) if ya <= y <= yb + 1e-6) - .25
    for X in (X0, X1):
        for j in range(13): y = Y0 + (Y1 - Y0) * j / 12; b.tube('white', [(X, y, .25), (X, y, top(y))], .07, 5)
        [b.tube('white', [(X, Y0, zz), (X, Y1, zz)], .05, 4) for zz in (2.3, 5.0)]; b.tube('white', [(X, Y0, 8), (X, Y1, 8)], .05, 4) if False else None
    b.box('wall', (X0, Y1 - .3, .25), (X1, Y1, E + .1)); b.box('wall', (X0 + .2, Y1 - 3.6, .3), (X1 - .2, Y1 - .3, 3.0))                                     # the changing rooms along the back
    b.box('deck', (36, Y0 - 2.4, 2.9), (44, Y0, 3.15)); [b.tube('white', [(x, Y0 - 2.1, 0), (x, Y0 - 2.1, 2.9)], .10, 7) for x in (36.5, 43.5)]; b.box('green', (37.6, Y0 - .06, .25), (42.4, Y0 + .04, 2.5)); P.SIGNS.append((turn(40, Y0 - 2.42, 0), 6.6, .7, 3.55, '維園泳池', 'board')); b.box('board', (36.6, Y0 - 2.38, 3.15), (43.4, Y0 - 2.3, 3.95))
    t.way([(2, 40.7), (78, 40.7)], 2.8, smooth=False); t.furnish(); t.plant(22, (5.5, 8), 3.2); [man(b, x, y) for x, y in ((20, 40.8), (40, 20), (55, 11), (30, 45))]


def football(b, rnd):
    """5/6: three five-a-side pitches of 40 x 20 m side by side, and the south pavilion plaza."""
    t = Lot(b, rnd); cy = 54.4
    for k in range(3): x0, y0, x1, y1 = pitch(b, 18 + 22 * k, cy)
    X0, X1 = 7.0, 73.0; cage(b, [(38.6, y0), (X0, y0), (X0, y1), (X1, y1), (X1, y0), (41.4, y0)]); [cage(b, [(x, y0), (x, y1)], 2.4) for x in (29, 51)]; t.rect(X0, y0, X1, y1, 1.0)
    for x in (X0 - .6, 29, 51, X1 + .6): d = .45 if x < 10 else -.45 if x > 70 else 0; flood(b, x, y0 - .6, math.pi / 2 - d, 12); flood(b, x, y1 + .6, -math.pi / 2 + d, 12)
    b.poly('stone', rounded(14, 7.5, 66, 30.5, 3, .03)); t.rect(14, 7.5, 66, 30.5, .3); [line(b, [(x, 7.7), (x, 30.3)], .033, .07, 'stone2') for x in range(18, 66, 4)]; [line(b, [(14.2, y), (65.8, y)], .033, .07, 'stone2') for y in range(11, 30, 4)]
    shelter(b, 40, 27.4, 0, 20, 4.0); t.way([(40, 2), (40, 8)], 5, smooth=False); t.way([(40, 30), (40, 33)], 4, smooth=False); t.way([(2, 19), (15, 19)], 3.2, smooth=False); t.way([(65, 19), (78, 19)], 3.2, smooth=False); t.way([(3, 32), (77, 32)], 2.2, smooth=False)
    for x in (21, 30, 50, 59):
        for y in (13.5, 21.5): kerb(b, x - 1.5, y - 1.5, x + 1.5, y + 1.5, .48, .28, 'granite'); C.tree(b, x, y, .48, rnd.uniform(5.2, 6.6), rnd); P.shrubs(b, x - 1.4, y - 1.4, x + 1.4, y + 1.4, .48, rnd, 7, (.25, .42), .4)
    for x in (25.5, 54.5): [bench(b, x, y, a) for y, a in ((12.5, 0), (22.5, math.pi))]; lamp(b, x, 17.5)
    for x, y in ((36, 9), (44, 9), (16, 29), (64, 29)): lamp(b, x, y)
    vending(b, 52.5, 29.2, 0); vending(b, 53.8, 29.2, 0, 'blue'); litter(b, 50.8, 29); sign(b, 33, 9.2, 0, 2.6, 1.4, 2.6, text='維多利亞\n公園'); t.furnish(); t.plant(34, gap=3.6); [man(b, x, y) for x, y in ((40, 17), (20, 50), (44, 60), (62, 45))]


def queen(b, rnd):
    """6/6: two five-a-side pitches, a basketball court of 28 x 15 m, the Queen on her throne, a pavilion."""
    t = Lot(b, rnd); cy = 54.4
    for k in range(2): x0, y0, x1, y1 = pitch(b, 17 + 22 * k, cy)
    cage(b, [(26.6, y0), (6, y0), (6, y1), (50, y1), (50, y0), (29.4, y0)]); cage(b, [(28, y0), (28, y1)], 2.4); t.rect(6, y0, 50, y1, 1.0)
    for x in (5.4, 28, 50.6): d = .45 if x < 10 else -.45 if x > 50 else 0; flood(b, x, y0 - .6, math.pi / 2 - d, 12); flood(b, x, y1 + .6, -math.pi / 2 + d, 12)
    bx, by = 64.4, 59.0; patch(b, 'courtred', bx - 9.2, by - 16, bx + 9.2, by + 16, .03)
    class Turned:                                                                        # the court's markings run along x; here they run along y
        def poly(s, m, p): b.poly(m, [(bx - (v[1] - by), by + (v[0] - bx), v[2]) for v in p])
    patch(b, 'tennis', bx - 7.5, by - 14, bx + 7.5, by + 14, .034); basketball(Turned(), bx, by, .045); hoop(b, bx, by - 12.95, math.pi / 2); hoop(b, bx, by + 12.95, -math.pi / 2); cage(b, [(bx - 1.4, by - 16), (bx - 9.2, by - 16), (bx - 9.2, by + 16), (bx + 9.2, by + 16), (bx + 9.2, by - 16), (bx + 1.4, by - 16)]); t.rect(bx - 9.2, by - 16, bx + 9.2, by + 16, .9); [flood(b, x, y, a, 10) for x, y, a in ((bx - 9.7, by - 16.5, 1.0), (bx + 9.7, by - 16.5, 2.1), (bx + 9.7, by + 16.5, -2.1))]
    cx, cz = 28, 17.2; disc(b, 'stone', cx, cz, 11.6, 0, .035, 48); t.round(cx, cz, 11.6); b.poly('stone2', circle(cx, cz, 10.6, 48, .037)); b.poly('stone', circle(cx, cz, 10.1, 48, .038)); disc(b, 'curb', cx, cz, 5.6, 0, .35, 36); disc(b, 'soil', cx, cz, 5.3, .3, .38, 36); disc(b, 'stone', cx, cz, 3.1, .35, .42, 28)
    for k in range(34): a = 2 * math.pi * k / 34; P.shrubs(b, cx + 4.2 * math.cos(a) - .7, cz + 4.2 * math.sin(a) - .7, cx + 4.2 * math.cos(a) + .7, cz + 4.2 * math.sin(a) + .7, .36, rnd, 2, (.28, .45), .6)
    for r, z0, z1 in ((1.9, .4, .7), (1.6, .7, 1.0), (1.25, 1.0, 1.25), (1.05, 1.25, 3.2), (1.25, 3.2, 3.45)): b.box('granite', (cx - r, cz - r, z0), (cx + r, cz + r, z1))
    z = 3.45; b.box('bronze', (cx - .62, cz - .05, z), (cx + .62, cz + .85, z + .95)); b.box('bronze', (cx - .62, cz + .62, z + .95), (cx + .62, cz + .85, z + 2.5)); b.tube('bronze', [(cx, cz + .74, z + 2.45), (cx, cz + .74, z + 2.85)], [.55, .12], 10); [b.box('bronze', (cx + s * .62 - .10, cz - .25, z + .9), (cx + s * .62 + .10, cz + .7, z + 1.35)) for s in (-1, 1)]       # the throne, then the Queen, a life and a third
    b.tube('bronze', [(cx, cz + .25, z + .9), (cx, cz + .22, z + 1.5), (cx, cz + .25, z + 2.0), (cx, cz + .25, z + 2.2)], [.42, .30, .36, .12], 12); b.ball('bronze', (cx, cz + .22, z + 2.45), .20, 10, 8, 1.2); b.tube('bronze', [(cx, cz + .22, z + 2.62), (cx, cz + .22, z + 2.78)], [.13, .15], 8); b.tube('bronze', [(cx, cz + .05, z + 1.02), (cx, cz - .42, z + .95), (cx, cz - .60, z + .05)], [.44, .42, .56], 12); [b.tube('bronze', [(cx + s * .34, cz + .22, z + 1.9), (cx + s * .50, cz - .05, z + 1.45), (cx + s * .42, cz - .40, z + 1.32)], [.13, .11, .08], 7) for s in (-1, 1)]; b.box('dark', (cx - .65, cz - 1.07, 1.7), (cx + .65, cz - 1.05, 2.6))
    for k in range(8):
        a = 2 * math.pi * (k + .5) / 8
        if k not in (1, 2, 5, 6): bench(b, cx + 9.2 * math.cos(a), cz + 9.2 * math.sin(a), a - math.pi / 2)
        lamp(b, cx + 10.8 * math.cos(a + .25), cz + 10.8 * math.sin(a + .25))
    t.way([(28, 2), (28, 6)], 4.4, smooth=False); t.way([(28, 28), (28, 33)], 3.4, smooth=False); t.way([(2, 17.2), (17, 17.2)], 3.0, smooth=False); t.way([(39, 17.2), (48, 19), (60, 17), (78, 18)], 3.0); t.way([(52.4, 18.6), (52.8, 30), (52.4, 50), (52.6, 78)], 2.2); t.way([(52, 38.6), (78, 38.6)], 2.6, smooth=False); t.way([(3, 31.2), (52, 31.2)], 2.0, smooth=False)
    disc(b, 'stone', 62, 27, 5.0, 0, .05, 30); t.round(62, 27, 5.0); pavilion(b, 62, 27, 3.0, 'roof2'); t.way([(60.5, 17.2), (62, 23)], 2.2, smooth=False)
    for x, y in ((46, 20.6), (54.4, 28), (66, 20.2), (68, 36.6), (8, 19), (54.4, 45)): lamp(b, x, y)
    chess_at = ((70, 24), (70, 29)); [(P.chess(b, x, y), t.rect(x - 1.4, y - 1.4, x + 1.4, y + 1.4, .2)) for x, y in chess_at]; t.furnish(); t.plant(40, gap=3.7); [man(b, x, y) for x, y in ((28, 7.5), (20, 54), (62, 60), (50, 18))]


PARKS = (('victoriaPark4-01', '模型船池、音樂亭、小丘涼亭', 4, boats, (0, 160)), ('victoriaPark4-module02', '草地滾球場、遊樂場', 4, bowls, (80, 160)),
         ('victoriaPark4-module03', '中央草坪、噴水池廣場', 4, lawn, (0, 80)), ('victoriaPark4-module04', '網球場、室內泳池', 4, tennis, (80, 80)),
         ('victoriaPark4-module05', '足球場、南亭廣場', 4, football, (0, 0)), ('victoriaPark4-module06', '足球場、籃球場、女皇像', 4, queen, (80, 0)))

if __name__ == '__main__':
    P.PARKS = PARKS; P.SHADES.update(GREY); P.main('victoria', (160, 240), ((.612, -.612, .5), 300, (80, 120, 4), (2600, 1700)))
