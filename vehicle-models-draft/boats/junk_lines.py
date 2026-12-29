"""The red-sailed junk's line drawing, side, above, ahead and astern, from the measurements in junk.py: python junk_lines.py OUT.png"""
import math
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

import junk as J
from junk import H, HALF, MASTS, SAILS, lerp

K, W, HT, SS = 84, 2160, 3330, 2                                            # pixels a metre
F = lambda s: ImageFont.truetype('/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc', s * SS)
im = Image.new('RGB', (W * SS, HT * SS), 'white'); d = ImageDraw.Draw(im); INK, FINE, SEA, RED = (20, 24, 30), (120, 128, 138), (40, 110, 190), (150, 40, 25)
side = lambda x, y, z: (250 + x * K, 1290 - z * K); top = lambda x, y, z: (250 + x * K, 1750 - y * K)      # her starboard side, bow to the right
bow = lambda x, y, z: (560 + y * K, 3160 - z * K); stern = lambda x, y, z: (1500 - y * K, 3160 - z * K)


def line(view, pts, w=2, c=INK, fill=None):
    P = [tuple(v * SS for v in view(*p)) for p in pts]
    if fill: d.polygon(P, fill=fill)
    d.line(P, fill=c, width=w * SS, joint='curve')


def mirror(view, P, w=2, c=INK):
    for s in (1, -1): line(view, [(x, s * y, z) for x, y, z in P], w, c)


def ring(view, c, r, plane, w=2, col=INK, **k):
    a = np.linspace(0, 6.2832, 33); x, y, z = c
    line(view, [(x + r * math.cos(t), y, z + r * math.sin(t)) if plane == 'xz' else (x, y + r * math.cos(t), z + r * math.sin(t)) if plane == 'yz' else (x + r * math.cos(t), y + r * math.sin(t), z) for t in a], w, col, **k)


def box(view, x0, y0, z0, x1, y1, z1, w=2, c=INK, fill=None):
    if view is side: P = [(x0, 0, z0), (x1, 0, z0), (x1, 0, z1), (x0, 0, z1), (x0, 0, z0)]
    elif view is top: P = [(x0, y0, 0), (x1, y0, 0), (x1, y1, 0), (x0, y1, 0), (x0, y0, 0)]
    else: P = [(0, y0, z0), (0, y1, z0), (0, y1, z1), (0, y0, z1), (0, y0, z0)]
    line(view, P, w, c, fill)


xs = lambda a, b, n=70: np.linspace(a, b, n)
at = lambda f, a, b: [tuple(p) for p in J.along(f, a, b, 1)]
# ── the side ──
for n, rows in SAILS.items():
    (a, c), (t, u) = rows[0], rows[-1]; edge = [r[0] for r in rows] + [r[1] for r in rows[::-1]]
    line(side, [(x, 0, z) for x, z in edge + edge[:1]], 3, RED, (252, 240, 236))
    for i, (p, q) in enumerate(rows): line(side, [(p[0], 0, p[1]), (q[0], 0, q[1])], 5 if i in (0, 3) else 3, RED)
    for k in range(1, 8):
        s = k / 8; line(side, [(lerp(r[0][0], r[1][0], s), 0, lerp(r[0][1], r[1][1], s)) for r in rows], 1, (226, 178, 168))
for n, (a, c, r0, r1) in MASTS.items():
    z0 = {'main': 3.2, 'fore': 1.9, 'mizzen': 3.9}[n]; f = lambda z: (lerp(a[0], c[0], (z - a[2]) / (c[2] - a[2])), lerp(r0, r1, (z - a[2]) / (c[2] - a[2])))
    zs = (z0, SAILS[n][3][1][1]); up = SAILS[n][0]; ztop = lerp(up[1][1], up[0][1], (up[1][0] - c[0]) / (up[1][0] - up[0][0]))
    for lo, hi in (zs, (ztop, c[2])):
        for s in (1, -1): line(side, [(f(z)[0] + s * f(z)[1], 0, z) for z in (lo, hi)], 2)
    line(side, [(f(z)[0], 0, z) for z in (zs[1], ztop)], 1, FINE); line(side, [(c[0] - r1, 0, c[2]), (c[0] + r1, 0, c[2])], 2)
line(side, [(x, 0, H.rail(x)) for x in xs(0, 19.1)], 3)
line(side, [(H.stern(z), 0, z) for z in xs(-1.2, 2.85)], 3); line(side, [(H.stem(z), 0, z) for z in xs(-1.2, 2.86)] + [(19.12, 0, 3.24)], 3); line(side, [(4.1, 0, -1.2), (15.9, 0, -1.2)], 3)
line(side, [(-1.9, 0, 0), (20, 0, 0)], 1, SEA)
for f, a, b, w in ((J.wale, .4, 18.4, 2), (lambda x: J.wale(x) - .28, .9, 18.1, 2), (J.red, 1.62, 17.4, 3), (J.low, 3.3, 17.3, 2)): line(side, at(f, a, b), w, INK if f is not J.red else RED)
line(side, [(x, 0, J.bulwark(x)) for x in xs(0, .839, 8)] + [(x, 0, J.bulwark(x)) for x in xs(.841, 5.95)] + [(5.95, 0, H.rail(5.95))], 2)
for k in (.33, .66): line(side, [(x, 0, lerp(H.rail(x), J.bulwark(x), k)) for x in xs(.85, 5.95)], 1, FINE)
for h in (0, .09): line(side, [(x, 0, J.hand(x) + h - .05) for x in xs(0, 11.45)], 2)
line(side, [(x, 0, H.rail(x) + J.wing(x)) for x in xs(14.6, 19.12)], 3)
box(side, -.1, 0, 2.8, .1, 0, 3.6); box(side, .60, 0, 3.2, 2.72, 0, 3.84); box(side, .45, 0, 3.84, 2.88, 0, 3.91, 2, INK, 'white')
for x0, x1 in ((.80, 1.38), (1.50, 2.08), (2.18, 2.62)): box(side, x0, 0, 3.33, x1, 0, 3.72)
line(side, [(x, 0, J.edge(x)) for x in xs(5.3, 13.95, 20)] + [(15.3, 0, J.edge(15.3) + .02)], 3); line(side, [(x, 0, J.edge(x) + .17) for x in xs(5.3, 15.3, 20)], 2); line(side, [(5.3, 0, J.edge(5.3)), (5.3, 0, J.edge(5.3) + .17)], 2); line(side, [(15.3, 0, J.edge(15.3) + .17), (15.3, 0, J.edge(15.3))], 2)
for x in J.POSTS + (13.95,):
    for o in (-.06, .06): line(side, [(x + o, 0, H.rail(x) + .05), (x + o, 0, J.edge(x))], 2)
for x0, x1, f in ((6.98, 11.4, J.hand), (12.55, 13.9, lambda x: 2.42)): line(side, [(x0, 0, J.edge(x0)), *[(x, 0, f(x) + .05) for x in xs(x0, x1, 12)], (x1, 0, J.edge(x1))], 1, FINE)
for x in (5.95, 7.7, 9.55, 11.5): box(side, x - .17, 0, J.edge(x) + .18, x + .17, 0, J.edge(x) + .29, 1)
for x, z, r in J.TYRES: ring(side, (x, 0, z), r, 'xz', 2, fill='white'); ring(side, (x, 0, z), r * .56, 'xz')
box(side, J.BEAM - .13, 0, 2.56, J.BEAM + .13, 0, 2.80); ring(side, (J.BEAM + .05, 0, 2.63), .36, 'xz', 2, fill='white'); ring(side, (J.BEAM + .05, 0, 2.63), .2, 'xz')
for a, c in (((11.65, 12.45), (10.6, 1.05)), ((11.65, 12.45), (13, 1.3)), ((17.75, 9.45), (19.1, 3.22)), ((17.75, 9.45), (16.6, 2.3)), ((1.02, 7.8), (2.3, 3.0)), ((5.25, 4.18), (4.6, 3.0)), ((-1.8, 4.52), (0, 3.95)), ((14.47, 3.74), (13.4, 3.2))): line(side, [(a[0], 0, a[1]), (c[0], 0, c[1])], 1, FINE)
# ── from above ──
P = [tuple(H.at(u, H.zr(u))) for u in np.linspace(0, 1, 90)]; mirror(top, P, 3)
for x in (0, 1): p = H.at(x, H.zr(x)); line(top, [(p.x, -p.y, 0), (p.x, p.y, 0)], 3)
mirror(top, [tuple(H.at(u, 0)) for u in np.linspace(0, 1, 60)], 1, SEA)
box(top, .45, -1.12, 0, 2.88, 1.12, 0); box(top, 0, -2.0, 0, 0, 2.0, 0)
ys = xs(-HALF, HALF, 40); line(top, [(5.3, -HALF, 0)] + [(J.FRONT(y), y, 0) for y in ys] + [(5.3, HALF, 0), (5.3, -HALF, 0)], 3)
for y in (-1.5, 1.5):
    for x in (5.95, 7.7, 9.55, 11.5): box(top, x - .17, y - .09, 0, x + .17, y + .09, 0, 1)
for x, y in ((12.0, 0), (17.3, 0), (.72, 0)): ring(top, (x, y, 0), {12.0: .17, 17.3: .14, .72: .1}[x], 'xy', 3)
box(top, J.BEAM - .13, -1.78, 0, J.BEAM + .13, 1.78, 0); box(top, 15.82, -1.25, 0, 16.08, 1.25, 0)
for s in (1, -1): box(top, J.BEAM - .31, s * 1.78, 0, J.BEAM + .41, s * 1.98, 0)
for n, rows in SAILS.items(): line(top, [(rows[3][0][0], J.SIDE[n], 0), (rows[3][1][0], J.SIDE[n], 0)], 4, RED)
# ── ahead and astern ──
for v, u0, near in ((bow, 1, True), (stern, 0, False)):
    half = [(0, H.half(u0, z), z) for z in xs(-1.2, H.zr(u0), 40)]; mirror(v, half, 3); q = half[-1]; line(v, [(0, -q[1], q[2]), (0, q[1], q[2])], 3)
    # her widest outline, and her rail and stations toward the viewer
    big = [(0, max(H.half(u, z) if z <= H.zr(u) else 0 for u in np.linspace(0, 1, 60)), z) for z in xs(-1.2, 1.0, 30)]; mirror(v, big, 3)
    R = [tuple(H.at(u, H.zr(u))) for u in (np.linspace(.45, 1, 50) if near else np.linspace(0, .5, 50))]; mirror(v, R, 3)
    for u in ((.75, .87, .95) if near else (.12,)): mirror(v, [(0, H.half(u, z), z) for z in xs(-1.2, H.zr(u), 30)], 1, FINE)
    line(v, [(0, -3.6, 0), (0, 3.6, 0)], 1, SEA)
    for n, (a, c, r0, r1) in MASTS.items():
        if (n == 'mizzen') == near: continue
        lo = {'main': 3.2, 'fore': 2.9, 'mizzen': 3.9}[n]
        for s in (1, -1): line(v, [(0, s * lerp(r0, r1, (lo - a[2]) / (c[2] - a[2])), lo), (0, s * r1, c[2])], 2)
        y = J.SIDE[n]; z0, z1 = SAILS[n][3][0][1], SAILS[n][0][0][1]; line(v, [(0, y, z0), (0, y - .12, lerp(z0, z1, .4)), (0, y, z1)], 4, RED)
line(bow, [(0, y, 3.02 + .17 * (1 - (abs(y) / HALF) ** 2)) for y in ys], 2); mirror(bow, [(x, J.side_y(x), H.rail(x) + J.wing(x)) for x in xs(14.6, 19.12)], 2)
box(bow, 0, -1.78, 2.56, 0, 1.78, 2.80, 2, INK, 'white'); box(bow, 0, -.64, 2.8, 0, .64, 3.24)
for s in (1, -1): box(bow, 0, s * 1.78, 2.27, 0, s * 1.98, 2.99, 2, INK, 'white')
line(stern, [(0, y, 3.02 + .17 * (1 - (abs(y) / HALF) ** 2)) for y in ys], 1, FINE); box(stern, 0, -1.12, 3.60, 0, 1.12, 3.91); box(stern, 0, -2.16, 2.8, 0, 2.16, 3.6, 3, INK, 'white'); line(stern, [(0, -2.1, 3.23), (0, 2.1, 3.23)]); line(stern, [(0, -2.18, 2.93), (0, 2.18, 2.93)])
for y in (-1.25, -.42, .42, 1.25): line(stern, [(0, y, 2.93), (0, y, 3.5)])
for y in (-1.35, -.48, .48, 1.35): line(stern, [(0, y * .86, 0), (0, y, 2.62)], 2)
for y, z in J.RINGS: ring(stern, (0, y, z), .38, 'yz', 2, fill='white'); ring(stern, (0, y, z), .25, 'yz')
line(stern, [(0, -1.95, 1.98), (0, 1.95, 1.98)], 2)
# ── sizes ──
BLUE = (30, 60, 120); T = lambda x, y, t, s=30, a='mm', c=BLUE: d.text((x * SS, y * SS), t, font=F(s), fill=c, anchor=a)
T(30, 30, '紅帆船（三桅中式帆船）線稿', 46, 'la', INK); T(W - 30, 40, '1:1 實際尺寸（米），按兩張相反推鏡頭量度', 28, 'ra', FINE)


def dim(p, q, t, dx=0, dy=0):
    (x0, y0), (x1, y1) = p, q; d.line([v * SS for v in (x0, y0, x1, y1)], fill=BLUE, width=SS)
    for x, y in (p, q): d.line([v * SS for v in ((x, y - 10, x, y + 10) if y0 == y1 else (x - 10, y, x + 10, y))], fill=BLUE, width=SS)
    T((x0 + x1) / 2 + dx, (y0 + y1) / 2 + dy, t)


X = lambda x: 250 + x * K; Z = lambda z: 1290 - z * K; Q = lambda z: 3160 - z * K
dim((X(0), 1428), (X(19.2), 1428), '船身 19.2', 0, 24); dim((X(3.22), Z(-.42)), (X(17.07), Z(-.42)), '水線 13.9', 0, 22)
dim((95, Z(0)), (95, Z(12.6)), '12.6', -48); dim((X(5.25), Z(3.72)), (X(14.05), Z(3.72)), '主帆腳 8.8', 0, -20) if 0 else None
dim((2050, Z(0)), (2050, Z(9.6)), '9.6', 48); dim((bow(0, -2.75, 0)[0], Q(-1.45)), (bow(0, 2.75, 0)[0], Q(-1.45)), '闊 5.5', 0, 22); dim((stern(0, 2.12, 0)[0], Q(-1.45)), (stern(0, -2.12, 0)[0], Q(-1.45)), '船尾 4.2', 0, 22)
x = stern(0, -3.5, 0)[0]
for a, c, t in ((0, 2.85, '2.85'), (2.85, 3.9, '1.05')): dim((x, Q(a)), (x, Q(c)), t, 52)
for t, x, y in (('右舷', 30, 110), ('俯視', 30, 1500), ('船頭', 120, 2060), ('船尾', 1120, 2060)): T(x, y, t, 32, 'la', INK)
im.resize((W, HT), Image.LANCZOS).save(sys.argv[1])
