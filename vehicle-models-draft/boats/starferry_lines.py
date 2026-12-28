"""The Star Ferry's line drawing, side, above and ahead, from the measurements in starferry.py: python starferry_lines.py OUT.png"""
import math
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

import starferry as S
from starferry import BELT, BELTR, DECK2, LOW, PANES, RAIL, RINGS, ROOF, UNDER, UP2, px

K, W, H, SS = 60, 2400, 2620, 2                                            # pixels a metre
F = lambda s: ImageFont.truetype('/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc', s * SS)
im = Image.new('RGB', (W * SS, H * SS), 'white'); d = ImageDraw.Draw(im); INK, FINE = (20, 24, 30), (110, 118, 128)
side = lambda x, y, z: (W / 2 - x * K, 860 - z * K); top = lambda x, y, z: (W / 2 - x * K, 1330 + y * K); front = lambda x, y, z: (560 + y * K, 2470 - z * K)
VIEWS = (side, top, front)


def line(view, pts, w=2, c=INK): d.line([tuple(v * SS for v in view(*p)) for p in pts], fill=c, width=w * SS, joint='curve')


def along(ring, z, a=None, b=None, out=0, n=160, at=lambda x: None):
    P = []
    for s in np.linspace(0 if a is None else a, ring.S if b is None else b, n): x, y, nx, ny = ring.at(s); P.append((x + nx * out, y + ny * out, z(x) if callable(z) else z))
    return P


def both(P, w=2, c=INK, ahead=True):
    """on her near side, and from ahead on both sides of her stem (the near end only)."""
    line(side, P, w, c)
    if ahead:
        for s in (1, -1):
            Q = [(x, s * y, z) for x, y, z in P if (x > 4)] if s > 0 else [(-x, -y, z) for x, y, z in P if x < -4]
            if len(Q) > 1: line(front, Q, w, c)


def rect(ring, p, q, lo, hi, w=2):
    a, b = ring.of(px(p)), ring.of(px(q)); lo_, hi_ = along(ring, lo, a, b, n=8), along(ring, hi, a, b, n=8); both(lo_ + hi_[::-1] + lo_[:1], w)


up = lambda f, h: (lambda x: f(x) + h)
for ring, z, out in ((UP2, ROOF, 0), (UP2, DECK2, 0), (UP2, UNDER, 0), (LOW, RAIL, 0), (BELTR, up(BELT, .1), .27), (BELTR, up(BELT, -.1), .27)): both(along(ring, z, out=out), 3 if out == 0 else 2)
for p, q in PANES + ((866, 896), (1072, 1098)): rect(UP2, p, q, up(DECK2, .83), up(DECK2, 1.57))
for p, q, e, k in ((508, 852, 508, 1), (1112, 1472, 1472, -1)):                 # the open galleries
    a, b = UP2.of(px(p)), UP2.of(px(q)); lo = []
    for x, y, z in along(UP2, DECK2, a, b, n=60): t = min(1, max(0, 1 - k * (px(e) - x) / 1.35)); lo.append((x, y, S.lerp(z + .42, z + 1.38, 1 - math.sqrt(max(0, 1 - t ** 2.2)))))
    hi = along(UP2, up(DECK2, 1.63), a, b, n=60); both(lo + hi[::-1] + lo[:1])
    for h in (.62, .88): both(along(UP2, up(DECK2, h), UP2.of(px(p + 22)), UP2.of(px(q - 22)), n=12), 1, FINE)
    for t in (.25, .5, .75): s = S.lerp(a, b, t); both([along(UP2, up(DECK2, h), s, s, n=1)[0] for h in (.42, 1.63)], 1)
for p in RINGS:
    s = UP2.of(px(p)); x, y, nx, ny = UP2.at(s); z = DECK2(x) + .39
    for r in (.395, .225): both([(x + nx * .11 + ny * r * math.cos(t), y + ny * .11 - nx * r * math.cos(t), z + r * math.sin(t)) for t in np.linspace(0, 6.284, 25)], 1)
for a, c, sill, holes in ((248, 490, 2.17, ((300, 358), (372, 486))), (697, 903, 1.92, ((728, 836), (864, 892))), (1027, 1290, 1.92, ((1064, 1092), (1118, 1270))), (1475, 1735, 2.17, ((1482, 1612), (1624, 1674), (1684, 1728)))):
    for p, q in holes: rect(LOW, p, q, S.sheer(sill - .1, .25), up(UNDER, -.1))
    for p in (a, c): s = LOW.of(px(p)); both([along(LOW, f, s, s, n=1)[0] for f in (RAIL, UNDER)])
for s in (0, 2.1, 4.4, LOW.S - 4.4, LOW.S - 2.1, LOW.S): both([along(LOW, f, s, s, n=1)[0] for f in (RAIL, UNDER)], 2)
for z0, z1 in ((.88, 2.9), (3.26, 5.4)):
    a, b = px(905), px(1025); line(side, [(a, 0, z0), (b, 0, z0), (b, 0, z1), (a, 0, z1), (a, 0, z0)], 3)
    for t in (.27, .5, .74): line(side, [(S.lerp(a, b, t), 0, z) for z in (z0, z1)], 1)
for p in (727, 818, 1167, 1260):
    for r in (.43, .23): line(side, [(px(p) + r * math.cos(t), 0, 1.34 + r * math.sin(t)) for t in np.linspace(0, 6.284, 30)], 2)
# under the belting: her stems, water and keel lines
for s in (1, -1): line(side, [(s * 18.05, 0, BELT(18)), (s * 17.72, 0, .5), (s * 17.45, 0, 0), (s * 17.05, 0, -1.2)], 3)
line(side, [(-17.05, 0, -1.2), (17.05, 0, -1.2)], 3); line(side, [(-17.45, 0, 0), (17.45, 0, 0)], 1, (40, 110, 190))
for k in (0, .33, .66):
    P = []
    for x, y in BELTR.p:
        q = x / BELTR.half; f = k ** 1.25; P.append((q * S.lerp(17.45, 18.05, f), S.lerp(min(3.95 * (1 - abs(q) ** 2.9), .97 * y), y, f), BELT(x) * k))
    for s in (1, -1): line(front, [(x, s * y, z) for x, y, z in P if x > 0], 2 if k == 0 else 1, INK if k else (40, 110, 190))
line(front, [(18.05, 0, BELT(18)), (17.45, 0, 0), (17, 0, -1.2)], 3)
# roof, funnel, masts, rafts
cr = lambda x, y=0: ROOF(x) + .24 * (1 - (y / 4.21) ** 2)
line(side, [(x, 0, cr(x)) for x in np.linspace(-17.3, 17.3, 60)], 1); line(front, [(17, y, cr(17, y) - .03) for y in np.linspace(-4.21, 4.21, 30)], 1)
for v in (side, front):
    w = 1.03 if v is side else .78
    for z in (6.1, 6.74, 7.2): line(v, [(-w, -w, z), (w, w, z)], 2)
    for t in (-w, w): line(v, [(t, t, cr(0)), (t, t, 7.2)], 2)
for s in (1, -1):
    x = 12.9 * s; line(side, [(x, 0, cr(x)), (x, 0, 11.3)], 4); line(side, [(x, 0, 9.2), (x - 1.35 * s, 0, cr(x))], 2); line(side, [(x, 0, 9.4), (1.1 * s, 0, 7.15)], 1, FINE); line(side, [(x, 0, 9.4), (17.2 * s, 0, 5.78)], 1, FINE)
line(front, [(0, 0, cr(13)), (0, 0, 11.3)], 4); line(front, [(0, -.85, 9.5), (0, .85, 9.5)], 2)
for y in (-.8, .8): line(front, [(0, 0, 9.2), (0, y, cr(12))], 2)
for y in (-3.3, 3.3): line(front, [(0, 0, 9.2), (0, y, cr(12, y))], 1, FINE)
for p in (592, 823, 1144, 1389):
    x = px(p)
    line(side, [(x - .95, 0, cr(x, 2.95) + .03), (x + .95, 0, cr(x, 2.95) + .03), (x + .95, 0, cr(x, 2.95) + .69), (x - .95, 0, cr(x, 2.95) + .69), (x - .95, 0, cr(x, 2.95) + .03)], 2)
    for r in (1, -1): line(top, [(r * a, r * b, 0) for a, b in ((x - .95, 2.62), (x + .95, 2.62), (x + .95, 3.28), (x - .95, 3.28), (x - .95, 2.62))], 2)
# from above
for ring, out, w in ((UP2, 0, 3), (BELTR, .27, 3), (LOW, 0, 1)):
    P = along(ring, 0, out=out)
    for s in (1, -1): line(top, [(s * x, s * y, 0) for x, y, z in P], w)
line(top, [(1.03 * math.cos(t), .78 * math.sin(t), 0) for t in np.linspace(0, 6.284, 40)], 3)
for s in (1, -1):
    line(top, [(s * 12.9 + .2 * math.cos(t), .2 * math.sin(t), 0) for t in np.linspace(0, 6.284, 20)], 3); line(top, [(s * 1.03, 0, 0), (s * 17.46, 0, 0)], 1, FINE)
# sizes
T = lambda x, y, t, s=30, a='mm', c=(30, 60, 120): d.text((x * SS, y * SS), t, font=F(s), fill=c, anchor=a)
T(30, 30, '天星小輪 線稿', 46, 'la', INK); T(W - 30, 40, '1:1 實際尺寸（米），按三張相反推鏡頭量度', 28, 'ra', FINE)


def dim(x0, y0, x1, y1, t, dx=0, dy=0):
    d.line([v * SS for v in (x0, y0, x1, y1)], fill=(30, 60, 120), width=SS)
    for x, y in ((x0, y0), (x1, y1)): d.line([v * SS for v in ((x, y - 10, x, y + 10) if y0 == y1 else (x - 10, y, x + 10, y))], fill=(30, 60, 120), width=SS)
    T((x0 + x1) / 2 + dx, (y0 + y1) / 2 + dy, t)


a = side(18.42, 0, 0)[0]; dim(a, 975, W - a, 975, '全長 36.8（連護舷）', 0, 22); dim(side(17.46, 0, 0)[0], 135, side(-17.46, 0, 0)[0], 135, '上層 34.9', 0, -22)
dim(front(0, -4.6, 0)[0], 2565, front(0, 4.6, 0)[0], 2565, '闊 9.2', 0, 20); x = front(0, 5.6, 0)[0]
for z0, z1, t in ((0, 1.45, '1.45'), (1.45, 3.26, '1.8'), (3.26, 5.42, '2.2')): dim(x, 2470 - z0 * K, x, 2470 - z1 * K, t, 48)
dim(x + 130, 2470, x + 130, 2470 - 11.3 * K, '11.3', 48); 
for t, x, y in (('側面', 60, 200), ('俯視', 60, 1040), ('船頭', 190, 1760)): T(x, y, t, 32, 'la', INK)
for i, t in enumerate(('船頭船尾一樣，兩舷由頭到尾一條長弧，', '去到正中收成一條直棱，唔係圓頭。', '上層甲板同船舷兩頭微微翹起：中間 3.26 米，船頭 3.65 米。', '閘門稍為偏向左邊（由外面望），另一舷轉 180 度，一樣。', '比例尺：救生圈外徑 76 厘米。')): T(1130, 2000 + i * 52, t, 32, 'la', INK)
im.resize((W, H), Image.LANCZOS).save(sys.argv[1])
