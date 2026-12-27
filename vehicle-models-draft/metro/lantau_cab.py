"""The cab the Tung Chung line and Airport Express trains share (Adtranz/CAF 1997): a big raked glass front, the way out
between two black rails, the red lamp units, a smooth nose, and the cab's own side: door, quarter light, louvres.

  front(N, spec, p)     p: paints: dict(shell, roof, bar) of materials
Read off: the front from a nearly head-on photograph of a Tung Chung line train, scaled by the published width (3.096 m);
the side and how far the front leans from a side-on photograph of an Airport Express train passing.
"""
from shapely.geometry import LineString, Point, Polygon, box as rect

import cab_front as C
import car_body as B
import train_kit as T

skin, whole, rounded, union = T.skin, T.whole, T.rounded, T.sh.unary_union

BACK = 2.80
WIDTHS = [[.81, 1.480], [.95, 1.508], [1.20, 1.538], [1.60, 1.548], [2.20, 1.540], [3.25, 1.458], [3.36, 1.442]]
ARC = [[0, 3.700], [.30, 3.692], [.65, 3.668], [.95, 3.625], [1.15, 3.575], [1.28, 3.520], [1.36, 3.466], [1.412, 3.412], [1.442, 3.360]]


def soft(pts, r):
    return Polygon(pts).buffer(-r, join_style='mitre').buffer(r, quad_segs=8)


def front(N, spec, p):
    part, box, rod = N['part'], N['box'], N['rod']
    shell, roof, bar = p['shell'], p['roof'], p['bar']
    black, shut, rub = N['black'], N['shut'], N['rub']
    mat = N['material']
    mask = mat('Mask  |  windscreen black', '1E2024', .20, .18)
    boss = mat('Cab  |  mark boss', 'B81A30', .15, .22)
    dim = mat('Chrome  |  lamp bowl', '8E8A84', .5, .25)
    R = .20
    f = C.profile([(.38, .34), (.44, .17), (.52, .06), (.66, .01), (.84, .0), (.95, .03), (1.02, .10), (1.33, 0.36), (1.64, 0.51), (1.95, 0.61), (2.26, 0.71), (2.57, 0.85), (2.88, 1.04), (3.19, 1.29), (3.35, 1.46), (3.50, 1.74), (3.60, 2.09), (3.66, 2.40), (3.70, 2.66)])
    X = lambda y, z: min(BACK - .01, f(z) + .15 * (abs(y) / 1.40) ** 2.6)
    side = [(1.14, .38), (1.34, .45), (1.44, .62)] + [(w, z) for z, w in WIDTHS]
    raw = Polygon(side + [(y, z) for y, z in ARC[::-1][1:]] + [(-y, z) for y, z in ARC[1:]][:-1] + [(-y, z) for y, z in side[::-1]])
    section = raw.buffer(-.12, join_style='mitre').buffer(.12, quad_segs=10).buffer(.0005)

    part('01_Cab_shell')
    top, red1, red0 = 3.235, 1.535, 1.200
    over = lambda y, z: roof if z > 3.47 else shell
    near = lambda y, z: roof if z > top else mask if z > red1 else bar if z > red0 + .05 else shell
    face = T.edge_round(N, over, section, X, R, BACK, n=10, near=near, rows_near=7)
    F = lambda *a: rect(*a).intersection(face)
    glass_zone = F(-3, red1, 3, top)
    windows = [soft([(q * .80, 1.86), (q * 1.24, 1.86), (q * 1.29, 1.96), (q * 1.245, 2.88), (q * .80, 2.88)], .05).intersection(face.buffer(-.012)) for q in (-1, 1)]
    pane = soft([(-.47, 1.66), (.47, 1.66), (.445, 2.90), (-.445, 2.90)], .03)
    trim = soft([(-.525, 1.61), (.525, 1.61), (.50, 2.955), (-.50, 2.955)], .02)
    units = [soft([(q * .745, 1.505), (q * 1.35, 1.505), (q * 1.35, 1.36), (q * 1.24, 1.235), (q * .745, 1.235)], .03).intersection(face) for q in (-1, 1)]
    lamps = [rounded(min(q * .775, q * 1.265), 1.268, max(q * .775, q * 1.265), 1.472, .035).intersection(face.buffer(-.01)) for q in (-1, 1)]
    cut = union(windows + lamps + [pane])
    side_red = union([soft([(q * .70, red1), (q * 1.6, red1), (q * 1.6, 1.42), (q * 1.36, 1.24), (q * 1.24, red0), (q * .70, red0)], .02) for q in (-1, 1)])
    red = F(-.70, red0, .70, red1).union(side_red.intersection(face))
    skin(N, roof, F(-3, top, 3, 9), X)
    skin(N, mask, glass_zone.difference(cut), X)
    skin(N, bar, red.difference(cut), X)
    skin(N, shell, F(-3, 0, 3, red1).difference(red), X)
    joint = lambda l, w=.006, k=None, d=.002: C.joint(N, X, l, face.difference(cut), w, d, k)
    joint(LineString([(-3, top), (3, top)]), .010, rub)
    joint(LineString([(-3, red1), (3, red1)]), .010, rub, .004)
    for q in (-1, 1):
        joint(LineString([(q * .72, red0), (q * 1.24, red0), (q * 1.36, 1.24), (q * 1.45, 1.36)]), .010, rub, .004)
        rail = Polygon([(q * .690, .985), (q * .735, .985), (q * .735, 3.50), (q * .690, 3.50)]).intersection(face)
        skin(N, rub, rail, X, .022)
        for y in (.690, .735):
            strip = [(q * y, .985 + .05 * i) for i in range(51)]
            N['grid'](rub, [[(X(*s) - d, *s) for s in strip] for d in (.022, -.004)], (0, 1 if (y > .7) == (q > 0) else -1, 0))
    joint(LineString([(-.69, .985), (.69, .985)]), .007, black)
    joint(trim.exterior, .010, rub, .004)
    nose = C.curve([(0, .912), (.60, .908), (1.02, .895), (1.10, .845), (1.13, .72), (1.17, .52), (1.18, .38)])
    joint(LineString([(-y, z) for y, z in nose[::-1]] + nose[1:]), .006)
    for q in (-1, 1):                                    # the towing eyes
        g = soft([(q * .54, .765), (q * .54, .845), (q * .60, .845), (q * .69, .805), (q * .60, .765)], .006)
        skin(N, black, g, X, .003)
    part('06_Roundel')
    C.badge_on(N, X, boss, 1.370, .160)
    part('07_Windscreens')
    for w in windows + [pane]:
        C.glazing(N, X, w, .016)

    part('02_Lanterns')
    for g in lamps:
        q = 1 if g.centroid.x > 0 else -1
        C.bowl(N, X, g, N['dark'], [(q * 1.185, 1.372, .062, N['red'])], .045)
        head = rounded(min(q * .805, q * 1.070), 1.292, max(q * .805, q * 1.070), 1.448, .02)
        skin(N, dim, head, X, -.024)
        skin(N, N['lamp'], head.buffer(-.024), X, -.018)
    part('08_Lower_beam')
    box(black, (1.75, 0, .62), 1.7, 2.2, .40, .03, 2)
    part('03_Wipers')
    for q in (-1, 1):
        C.wiper(N, X, q, (.90, 1.745), (.845, 2.42), (.835, 2.05, 2.78))

    # the cab's side: drawn on the shell between the glass front and the joint
    W = N['W']                                           # (s, z), read off the side-on photograph
    quarter = soft([(1.521, 1.736), (1.011, 1.736), (0.944, 1.829), (0.961, 2.015), (1.166, 2.294), (1.544, 3.162), (1.652, 3.193)], .025)
    light = soft([(1.493, 2.263), (1.178, 2.263), (1.497, 2.805), (1.544, 2.827)], .015)
    door = soft([(1.505, 1.10), (2.305, 1.10), (2.485, 3.32), (1.70, 3.32)], .07)
    pack = soft([(1.597, 1.751), (1.727, 3.193), (2.357, 3.193), (2.288, 2.433)], .02)
    look = soft([(1.709, 2.263), (1.788, 3.137), (2.316, 3.137), (2.254, 2.449), (2.033, 2.263)], .02)
    for q in (-1, 1):
        part('12_Crew_' + ('L' if q == 1 else 'R'))
        S = lambda x, z, d=0.0, q=q: (x, q * (W(z) + d), z)
        on = lambda m, shape, d: B.lay(N, m, shape, lambda x, z: S(x, z, d), (0, q, 0), du=.4)
        for g in (quarter, pack):
            on(mask, g, .004)
        for g in (light, look):
            on(p['pane'], g, .007)
        on(shut, door.buffer(.006).difference(door.buffer(-.006)), .003)
        on(rub, Polygon([(1.485, 1.10), (1.525, 1.10), (1.70, 3.22), (1.655, 3.22)]), .008)
        for a, b in ((1.60, 2.60), (2.87, 3.18)):         # the louvres
            on(shut, rounded(2.555, a, 2.755, b, .012), .004)
            for i in range(5):
                x = 2.575 + i * .040
                on(shell, rect(x - .009, a + .02, x + .009, b - .02), .009)
        for z in (1.32, 1.66):
            on(black, rounded(2.20, z, 2.25, z + .12, .012), .004)
        on(N['steel'], Point(2.65, 1.36).buffer(.045).difference(Point(2.65, 1.36).buffer(.030)), .004)
        for z, h in ((.70, .15), (.44, .12)):            # the steps up to the door
            on(black, rounded(1.66, z, 2.08, z + h, .02), .004)
            box(shell, (1.87, q * (W(.9) - (.0 if z > .6 else .10)), z - .010), .92, .09, .03, .01, 0)
        on(rub, rect(BACK - .012, .46, BACK + .004, 3.40), .003)
