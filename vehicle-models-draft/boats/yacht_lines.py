"""The flybridge motor yacht's line drawing, side, above, ahead and astern, from the measurements in yacht.py: python yacht_lines.py OUT.png"""
import math
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

import yacht as M
from yacht import H, L, NOSE, lerp

K, W, HT, SS = 82, 2160, 2560, 2                                            # pixels a metre
F = lambda s: ImageFont.truetype('/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc', s * SS)
im = Image.new('RGB', (W * SS, HT * SS), 'white'); d = ImageDraw.Draw(im); INK, FINE, SEA, GLASS = (20, 24, 30), (120, 128, 138), (40, 110, 190), (214, 224, 232)
side = lambda x, y, z: (2010 - x * K, 860 - z * K); top = lambda x, y, z: (2010 - x * K, 1370 + y * K)     # her port side, bow to the left
bow = lambda x, y, z: (600 + y * K, 2360 - z * K); stern = lambda x, y, z: (1560 - y * K, 2360 - z * K)


def line(view, pts, w=2, c=INK, fill=None):
    P = [tuple(v * SS for v in view(*p)) for p in pts]
    if fill: d.polygon(P, fill=fill)
    d.line(P, fill=c, width=w * SS, joint='curve')


def mirror(view, P, w=2, c=INK, fill=None):
    for s in (1, -1): line(view, [(x, s * y, z) for x, y, z in P], w, c, fill)


xs = lambda a, b, n=70: np.linspace(a, b, n)
curve = lambda view, f, a, b, w=2, c=INK, n=70: line(view, [(x, 0, f(x)) for x in xs(a, b, n)], w, c)
poly = lambda view, P, w=2, c=INK, fill=None: line(view, [(x, 0, z) for x, z in P + P[:1]], w, c, fill)
def ell(x, z, w, h, tilt=0): return [(x + w / 2 * math.cos(a), z + tilt * w / 2 * math.cos(a) + h / 2 * math.sin(a)) for a in np.linspace(0, 6.2832, 41)[:-1]]
def rect(view, x0, x1, y0, y1, w=2, c=INK, fill=None): line(view, [(x0, y0, 0), (x1, y0, 0), (x1, y1, 0), (x0, y1, 0), (x0, y0, 0)], w, c, fill)
def slab(view, y0, y1, z0, z1, w=2, c=INK, fill=None): line(view, [(0, y0, z0), (0, y1, z0), (0, y1, z1), (0, y0, z1), (0, y0, z0)], w, c, fill)


edge = [tuple(H.at(u, H.zr(u))) for u in np.linspace(0, 1, 120)]
# ── the side ──
curve(side, lambda x: 0, -.4, 22.8, 1, SEA, 2)
E = [(p[0], p[2]) for p in edge]; line(side, [(x, 0, z) for x, z in E], 3)
line(side, [(H.stern(z), 0, z) for z in xs(-1.2, 2.06)], 3); line(side, [(H.stem(z), 0, z) for z in xs(-1.2, 2.66)], 3); line(side, [(1.5, 0, -1.2), (15, 0, -1.2)], 3)
curve(side, M.strake, 2.35, 21.65, 2); curve(side, lambda x: .12, 1.5, 19.1, 1, FINE, 2); curve(side, lambda x: .215, 1.5, 19.25, 2, INK, 2)
for p in M.PORTS: poly(side, ell(*p[:4], p[4]), 2, INK, GLASS)
for a, c in M.PANES: poly(side, [(a, .62), (c, .62), (c, 1.43), (a, 1.43)], 2, INK, GLASS)
x, z, w, h = M.VENT; poly(side, ell(x, z, w, h))
for q in xs(x - w * .42, x + w * .42, 19): e = h * .45 * (1 - ((q - x) / w * 2) ** 2) ** .5; line(side, [(q - e * .3, 0, z - e), (q + e * .3, 0, z + e)], 1, FINE)
for a, c in ((5.95, 9.78), (3.82, 4.30), (3.07, 3.13), (2.12, 2.42)): curve(side, lambda x: 1.02 + .02 * (x - 2), a, c, 2, INK, 2)
poly(side, [(0, .26), (1.55, .26), (1.55, .45), (0, .45)], 2); poly(side, [(.35, .26), (.35, .02), (1.5, .02)], 1, FINE)
# coach roof, deck house, windows
line(side, [(x, 0, 3.08 - .035 * (x - 15.7) - (0 if x < 18.7 else .42 * ((x - 18.7) / .65) ** 2)) for x in xs(16.0, 19.35)] + [(19.35, 0, 2.66)], 2); poly(side, [(16.15, 3.07), (17.95, 3.02), (17.95, 3.17), (16.15, 3.17)])
line(side, [(4.88, 0, 2.27), (4.88, 0, 2.73)] + [(x, 0, M.wing(x)) for x in xs(4.88, 6.9)] + [(x, 0, M.sill) for x in (6.9, 16.0)], 3)
a = [(x, M.arc(x)) for x in xs(6.9, 14.3)]; poly(side, [(6.9, M.sill), *a, (16.0, M.sill)], 3, INK, GLASS); poly(side, sorted(M.LOWER[:0]) or M.LOWER, 2, INK, GLASS)
line(side, [(13.4, 0, M.sill), (12.5, 0, 3.78)], 2); line(side, [(15.5, 0, 3.36), (14.9, 0, 3.57)], 2)
# the cockpit
poly(side, [(2.62, 2.1), (3.42, 2.2), (3.42, 2.4), (2.86, 2.4), (2.86, 2.5), (2.62, 2.5)], 1, FINE)
line(side, [(H.stern(z) - o, 0, z + h) for z, o, h in ((.62, .1, 0), (.75, .12, .45), (1.3, .12, .62), (1.95, .1, .62), (2.02, -.2, .55), (2.0, -.35, .1))], 2)
line(side, [(2.62, 0, 2.42), (2.07, 0, 3.32)], 2); poly(side, [(2.1, 3.27), (1.28, 3.14), (1.55, 2.62), (2.41, 2.76)], 2)
# the flying bridge
P = [(x, M.up(x)) for x in xs(2.55, 14.4, 90)]; Q = [(x, M.low(x)) for x in xs(14.4, 2.55, 90)]; poly(side, P + Q, 3, INK, 'white')
curve(side, lambda x: lerp(M.low(x), M.up(x), M.table([(5.4, .16), (7, .42), (8.5, .52), (11, .5), (13.6, .5)])(x)), 5.6, 13.6, 2)
poly(side, [(9.95, M.up(9.95)), (10.05, 4.75), (10.6, 4.87), (11.05, 4.86), (11.4, 4.44)] , 2)
A = M.ARCH; poly(side, A[:4] + [(6.45, M.up(6.45)), (5.2, M.up(5.2))] + A[6:], 3, INK, 'white')
for o in (-.12, 0, .12): line(side, [(9.43 + o, 0, M.up(9.43)), (9.43 + o, 0, 5.75)], 2)
line(side, [(10.04, 0, 4.3), (10.02, 0, 6.99)], 2)
curve(side, lambda x: M.up(x) + .27, 6.55, 9.95, 2); [line(side, [(x, 0, M.up(x)), (x, 0, M.up(x) + .27)], 1) for x in (7.4, 8.2, 9.0, 9.8)]
poly(side, [(x, M.ROOF(x)) for x in xs(5.55, 11.05)] + [(x, M.LIP(x)) for x in xs(11.05, 5.55)], 3, INK, 'white')
# aerials, the tender and its crane
D = [(.36, 6.10), (.365, 6.42), (.34, 6.62), (.25, 6.80), (.10, 6.88)]; poly(side, [(6.67 + r, z) for r, z in D] + [(6.67 - r, z) for r, z in D[::-1]], 2, INK, 'white'); poly(side, [(6.14, 6.98), (7.36, 6.98), (7.36, 7.12), (6.14, 7.12)]); line(side, [(6.75, 0, 6.88), (6.75, 0, 6.98)], 4)
poly(side, [(6.45, 6.03), (6.02, 6.0), (5.72, 6.9), (5.55, 7.55), (5.62, 7.57), (6.0, 6.95)], 2, INK, 'white')
for r in (.235, .10): poly(side, ell(3.52 + .6, 4.25, 2 * r, 2 * r)); poly(side, ell(3.52 - .6, 4.25, 2 * r, 2 * r))
poly(side, [(2.95, 3.97), (4.1, 3.97), (4.0, 4.3), (3.05, 4.3)], 1, FINE); poly(side, [(3.4, 4.55), (3.64, 4.55), (3.68, 4.95), (3.52, 5.08), (3.36, 4.95)], 2, INK, (90, 94, 100)); poly(side, [(3.46, 4.0), (3.58, 4.0), (3.6, 4.55), (3.44, 4.55)], 2)
line(side, [(3.12, 0, 4.4), (3.12, 0, 5.07), (3.92, 0, 5.07), (3.92, 0, 4.4)], 2); poly(side, [(4.55, M.up(4.55)), (4.89, M.up(4.89)), (4.89, 4.6), (4.55, 4.6)])
# rails and anchor
curve(side, M.RAIL, 3.73, L, 3); line(side, [(3.73, 0, M.RAIL(3.73)), (3.45, 0, 2.26), (3.22, 0, 1.98)], 2)
for x in M.POSTS: q = x - (.22 if x > 15.5 else 0); line(side, [(q, 0, M.deck(q) + .05), (x, 0, M.RAIL(x))], 2)
line(side, [(x, 0, (M.RAIL(x) + M.deck(min(x, NOSE))) / 2) for x in xs(16, 22.1)], 1, FINE); line(side, [(21.95, 0, 2.66), (L, 0, M.RAIL(L))], 2); line(side, [(22.1, 0, 2.6), (21.55, 0, 1.95), (21.4, 0, 1.8), (21.95, 0, 2.18)], 2)
# ── from above ──
mirror(top, edge, 3); line(top, [(edge[0][0], -edge[0][1], 0), edge[0]], 3)
P = [(1.75, 2.22), (.55, 2.22), (.22, 2.10), (.05, 1.80), (0, 1.3)]; line(top, [(x, y, 0) for x, y in P] + [(x, -y, 0) for x, y in P[::-1]], 3)
for y in np.arange(-1.9, 1.95, .19): line(top, [(.2, y, 0), (1.55, y, 0)], 1, (200, 190, 180))
mirror(top, [tuple(H.at(u, 0)) for u in np.linspace(0, 1, 60)], 1, SEA)
for s in (1, -1): [rect(top, H.stern(z) - .3, H.stern(z) + .25, s * 1.42, s * 2.12, 1, FINE) for z in (.8, 1.14, 1.48, 1.82)]
hc = M.table([(15, 1.62), (16, 1.58), (17.5, 1.42), (18.6, 1.05), (19.1, .62), (19.35, .05)]); mirror(top, [(x, 1.1 * hc(x), 0) for x in xs(14.6, 19.35)], 2)
for s in (1, -1): line(top, [(16.15, s * .04, 0), (17.95, s * .04, 0), (17.95, s * .92, 0), (16.15, s * 1.12, 0), (16.15, s * .04, 0)], 2)
rect(top, 18.25, 18.75, -.28, .28); line(top, [(20.42, 0, 0), (21.95, 0, 0)], 2)
G = [(x, y, 0) for x, y in M.SILL_LINE]; line(top, G + [(x, -y, 0) for x, y, _ in G[::-1]], 3, INK, GLASS); 
for x0, y0, x1, y1 in ((16.0, 0, 14.3, 0), (15.45, .85, 13.4, 1.2)): mirror(top, [(x0, y0, 0), (x1, y1, 0)], 2)
G = [(x, y, 0) for x, y in M.FLY_LINE]; line(top, G + [(x, -y, 0) for x, y, _ in G[::-1]], 3, INK, 'white')
foot = [(10.5 + .88 * math.cos(t), 2.12 * math.sin(t), 0) for t in xs(-math.pi / 2, math.pi / 2, 40)]; line(top, foot, 2); line(top, [(x - .36, y * .93, 0) for x, y, _ in foot], 2)
mirror(top, [(x, M.fly_y(x) - .17, 0) for x in xs(2.75, 10.5)], 1, FINE)
rect(top, 9.5, 10.14, -1.9, -.45, 2); rect(top, 3.3, 3.74, -.9, .9, 1, FINE)
B = [(-1.62, .82), (-1.3, .84), (.3, .84), (1.0, .72), (1.45, .42), (1.75, 0)]; line(top, [(3.52 + c, -a, 0) for a, c in B] + [(3.52 - c, -a, 0) for a, c in B[::-1]], 2, INK, 'white'); B = [(-1.62, .37), (.4, .37), (1.1, .2), (1.35, 0)]; line(top, [(3.52 + c, -a, 0) for a, c in B] + [(3.52 - c, -a, 0) for a, c in B[::-1]] + [(3.89, 1.62, 0)], 2); line(top, [(2.7, 1.62, 0), (4.34, 1.62, 0)], 2)
rect(top, 4.62, 4.82, -1.45, .75, 2, INK, 'white')
G = [(x, M.WIDE(x), 0) for x in [lerp(5.55, 11.05, .5 - .5 * math.cos(math.pi * i / 50)) for i in range(51)]]; G = [(5.55, 0, 0)] + G + [(11.05, 0, 0)]; line(top, G + [(x, -y, 0) for x, y, _ in G[::-1]], 3, INK, 'white')
rect(top, 7.6, 9.6, -1, 1, 2, INK, GLASS)
for x, y, r in ((6.67, .12, .365), (6.18, -.62, .21)): line(top, [(x + r * math.cos(t), y + r * math.sin(t), 0) for t in xs(0, 6.2832, 33)], 2)
line(top, [(6.14, .02, 0), (7.36, .22, 0)], 5); mirror(top, [(10.03, 2.15, 0), (10.13, 2.15, 0)], 4)
mirror(top, [(x, M.rail_y(x), 0) for x in xs(3.73, L)], 1, FINE)
# ── ahead and astern ──
wide = lambda z, a, c: max([H.half(u, z) for u in np.linspace(a, c, 50) if z <= H.zr(u)] or [0])
for v, near in ((bow, True), (stern, False)):
    line(v, [(0, -3.6, 0), (0, 3.6, 0)], 1, SEA)
    # the hard top, its legs, the bridge and the house behind them, then the hull over them
    G = [(0, y, lerp(M.ROOF(8), M.LIP(8) + .09, abs(y / 1.98) ** 5)) for y in xs(-1.98, 1.98, 50)]; line(v, G + [(0, 1.98, 5.62), (0, -1.98, 5.62), G[0]], 3)
    if near: mirror(v, [(0, 1.84, 4.5), (0, 1.80, 5.62)], 2)
    for y0, y1 in ((1.91, 2.09),): [slab(v, s * y0, s * y1, 3.80 if not near else 4.75, 5.62, 2, INK if not near else FINE) for s in (1, -1)]
    line(v, [(0, .12 + r, z) for r, z in D] + [(0, .12 - r, z) for r, z in D[::-1]], 2); slab(v, .02, .22, 6.98, 7.12); slab(v, -.83, -.41, 6.1, 6.55); slab(v, -.08, .08, 6.1, 7.57); mirror(v, [(0, 2.15, 4.3), (0, 2.14, 6.99)], 2)
    if near:
        S = [(0, y, 4.44 if abs(y) < .1 else 4.5) for y in (-2.05, 2.05)]; line(v, [(0, -2.1, 4.5), (0, -1.9, 4.84), (0, 1.9, 4.84), (0, 2.1, 4.5)], 2)
        Y = [(0, M.fly_y(x) * 1.0, M.up(x)) for x in xs(9.9, 14.4, 50)]; mirror(v, [(0, 2.33, 4.1)] + Y, 3); mirror(v, [(0, 2.33, 4.1)] + [(0, M.fly_y(x), M.low(x)) for x in xs(9, 14.4, 40)], 3)
        mirror(v, [(0, 2.09, M.sill), (0, 2.03, 3.62)], 2); line(v, [(0, -2.09, M.sill), (0, 2.09, M.sill)], 3); mirror(v, [(0, .02, M.sill), (0, .02, 3.70)], 1); mirror(v, [(0, 1.3, M.sill), (0, 1.0, 3.72)], 2)
        line(v, [(0, -1.75, 2.62), (0, -1.6, 3.08), (0, 1.6, 3.08), (0, 1.75, 2.62)], 2)
    else:
        slab(v, -2.33, 2.33, 3.58, 3.80, 3); slab(v, -1.62, 1.9, 4.02, 4.45, 2); slab(v, 1.35, 1.6, 4.4, 5.05, 2, INK, (90, 94, 100)); slab(v, -2.0, 2.0, 2.0, 3.45, 2)
        for a, c in ((-1.25, -.33), (-.33, .58), (.58, 1.5)): slab(v, a, c, 2.5, 3.12, 2, INK, GLASS)
        slab(v, -1.42, 1.42, 2.06, 2.50, 2, INK, 'white'); line(v, [(0, 0, 2.42), (0, 0, 3.32)], 3)
    hull = [(0, wide(z, 0, 1) if not near else wide(z, .3, 1), z) for z in list(xs(-1.2, 0, 14)) + list(xs(.05, 2.35 if not near else 2.50, 24))]; mirror(v, hull, 3); mirror(v, [(0, 0, -1.2), (0, hull[0][1], -1.2)], 3)
    if near:
        mirror(v, [(0, p[1], p[2]) for p in edge[40:]], 3); mirror(v, [(0, M.rail_y(x), M.RAIL(x)) for x in xs(8, L)], 2)
        for x in M.POSTS[4:]: mirror(v, [(0, M.half(x) - .07, M.deck(x)), (0, M.rail_y(x), M.RAIL(x))], 1, FINE)
        for u in (.80, .90, .96): mirror(v, [(0, H.half(u, z), z) for z in xs(-1.1, H.zr(u), 30)], 1, FINE)
        mirror(v, [tuple(M.on(x, M.strake(x), 1)) for x in xs(9, 21.6)], 1); line(v, [(0, 0, -1.2), (0, 0, 2.62)], 2)
        for x, z, w, h, t in M.PORTS[:4]: mirror(v, [tuple(M.on(x + w / 2 * math.cos(a), z + h / 2 * math.sin(a), 1)) for a in xs(0, 6.2832, 24)], 1, INK, GLASS)
        mirror(v, [(0, 0, 2.02), (0, .3, 1.9), (0, .2, 2.18), (0, 0, 2.1)], 2)
    else:
        T = [(0, H.half(0, z), z) for z in xs(-1.2, 2.06, 30)]; mirror(v, T, 3); line(v, [(0, -2.5, 2.06), (0, 2.5, 2.06)], 3); slab(v, -2.22, 2.22, .26, .45, 3, INK, 'white'); slab(v, -1.22, 1.22, .62, 1.62, 2)
        for s in (1, -1): [slab(v, s * 1.42, s * 2.12, z - .34 if i else .46, z, 2) for i, z in enumerate((.80, 1.14, 1.48, 1.82))]
        mirror(v, [(0, 1.34, .62), (0, 1.34, 2.57)], 2); mirror(v, [(0, 2.45, 2.2), (0, 2.5, 2.4), (0, 2.6, 2.55), (0, 2.68, 2.62)], 2)
# ── sizes ──
BLUE = (30, 60, 120); T = lambda x, y, t, s=30, a='mm', c=BLUE: d.text((x * SS, y * SS), t, font=F(s), fill=c, anchor=a)
T(30, 30, '機動遊艇（飛橋式，72 呎）線稿', 46, 'la', INK); T(W - 30, 40, '1:1 實際尺寸（米），按左舷相片反推鏡頭量度', 28, 'ra', FINE)


def dim(p, q, t, dx=0, dy=0):
    (x0, y0), (x1, y1) = p, q; d.line([v * SS for v in (x0, y0, x1, y1)], fill=BLUE, width=SS)
    for x, y in (p, q): d.line([v * SS for v in ((x, y - 10, x, y + 10) if y0 == y1 else (x - 10, y, x + 10, y))], fill=BLUE, width=SS)
    T((x0 + x1) / 2 + dx, (y0 + y1) / 2 + dy, t)


X = lambda x: side(x, 0, 0)[0]; Z = lambda z: side(0, 0, z)[1]; Q = lambda z: bow(0, 0, z)[1]
dim((X(0), 1040), (X(L), 1040), '全長 22.35', 0, 24); dim((X(1.5), Z(-1.45)), (X(18.9), Z(-1.45)), '水線 17.4', 0, 20)
dim((90, Z(0)), (90, Z(7.6)), '7.6', -42); dim((2090, Z(0)), (2090, Z(6.14)), '6.1', 38); dim((2090, Z(0)), (2090, Z(-1.68)), '吃水 1.68', -10, 90) if 0 else None
dim((bow(0, -2.745, 0)[0], Q(-1.5)), (bow(0, 2.745, 0)[0], Q(-1.5)), '闊 5.49', 0, 22); dim((stern(0, 2.22, 0)[0], Q(-1.5)), (stern(0, -2.22, 0)[0], Q(-1.5)), '尾台 4.4', 0, 22)
x = stern(0, -3.5, 0)[0]
for a, c, t in ((0, 2.06, '2.06'), (2.06, 3.8, '1.74'), (3.8, 6.14, '2.34')): dim((x, Q(a)), (x, Q(c)), t, 52)
for t, x, y in (('左舷', 30, 110), ('俯視', 30, 1090), ('船頭', 120, 1660), ('船尾', 1120, 1660)): T(x, y, t, 32, 'la', INK)
im.resize((W, HT), Image.LANCZOS).save(sys.argv[1])
