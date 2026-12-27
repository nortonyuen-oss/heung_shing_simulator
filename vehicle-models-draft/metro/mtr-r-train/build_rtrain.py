"""R-Train (現代樂鐵 2021, 東鐵綫): the cab car (--car cab) and the pantograph car (--car mid).

The front is read off a photograph of D036 at a platform, scaled by the car's published width (3.22 m): the dark face
running up into the roof, the way out down its middle with a window in it, windscreens each side with the displays
over them, the lamps in the dark corners, the red line that comes down the edge of the face and widens into the smile
with the red LED bows, the mark, the silver nose with its bumper, and the dark skirt that hides the coupler. The
lengths (25.0 / 24.136 m) and the height over all (4.18 m) are published too. The sides - the doors at an even 4.65 m,
the windows, the cab door, the dark blocks round them, the red along the roof's edge and the dark skirt - are worked
out from the perspective of a second photograph, of set 16 in a siding. The roof's middle is an estimate.

  python build_rtrain.py --livery grey|mtr --car cab|mid [--only front,...] [--no-render]
"""
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
import train_kit as T                                                      # noqa: E402
import bpy                                                                 # noqa: E402
N = T.tools()
import cab_front as C                                                      # noqa: E402
import car_body as B                                                       # noqa: E402
from shapely.geometry import LineString, Point, Polygon, box as rect       # noqa: E402

FONT = '/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc'
LIVERY, CAR = T.arg('--livery', 'grey'), T.arg('--car', 'cab')
cab = CAR == 'cab'
rounded, skin, whole = T.rounded, T.skin, T.whole
union = T.sh.unary_union
for k in 'part box rod disc tube material black dark shut rub lamp red trim steel steel2 chrome amber white body roof'.split():
    globals()[k] = N[k]
frame = material('Cab  |  silver nose', 'C5CAD0', .35, .28)
mask = material('Mask  |  blue graphite', '363C48', .30, .20)
band = material('Cab  |  crimson', 'B8193F', .10, .26)
boss = material('Cab  |  mark boss', 'C11F42', .15, .22)
skirt = material('Cab  |  skirt', '454B54', .20, .42)
led = material('Lens  |  tail LED', 'FF3A1E', 0, .35)
sign = material('Lens  |  display red', 'FF5A40', 0, .4)
bright = material('Chrome  |  lamp bowl', 'C9D3D6', .75, .20)
dots = material('Chrome  |  lamp dots', '7E8A90', .4, .35)

L = 25.00 if cab else 24.136
widths = [[.84, 1.545], [1.00, 1.580], [1.30, 1.605], [1.70, 1.610], [2.20, 1.605], [3.30, 1.520], [3.38, 1.510]]
arc = [[0, 3.980], [.30, 3.973], [.65, 3.945], [.95, 3.893], [1.15, 3.835], [1.32, 3.758], [1.43, 3.665], [1.490, 3.555], [1.510, 3.380]]
P = 4.65
doors = [L - (24.136 / 2 - P * k) for k in (-2, -1, 0, 1, 2)]                   # from the gangway end, the same in every car
PZ = (1.94, 2.98)
start = 2.0 if cab else .14
panes = [(x - P / 2 - .80, x - P / 2 + .80, *PZ) for x in doors[1:]]
block = material('Paint  |  anthracite', '4C4F56', .30, .28)
leaf = material('Paint  |  door black', '2A2C31', .30, .24)
edge_red = material('Paint  |  crimson line', '9E2438', .15, .32)
edge_dark = material('Paint  |  roof graphite', '3E4147', .25, .36)
spec = dict(L=L, cab=cab, x0=1.00 if cab else 0, sole=.84, widths=widths, arc=arc, doors=doors, door_half=.84, door_z=(1.10, 3.22), door_d=.030, door_r=.13, pane_r=.11, door_lines=False,
            door_pane=.42, pane_z=PZ, panes=panes, crew=(1.06, 1.84) if cab else None, crew_pane_r=.17, saloon=(start if cab else .10, L - .10), desk=.80,
            bogies=[4.30, L - 3.9] if cab else [3.9, L - 3.9],
            boxes=[[L / 2 + d, w] for d, w in ((-4.6, 2.0), (-2.2, 2.3), (.2, 2.0), (2.5, 2.2), (4.8, 1.8))],
            coolers=[(4.9, 3.9), (L - 5.2, 3.9)] if cab else [(5.0, 3.9), (18.9, 3.9)], hump=(1.20, .12), hump_m=steel2,
            hatches=[(12.8, 1.2)] if cab else [(1.7, .9), (22.4, .9)], ribs=[.08 + .11 * i for i in range(12)], drip=-1,
            roof_paint=[(6, 8, edge_red, 1.62, 1.30, body) if cab else (6, 8, edge_red), (4, 6, edge_dark)], skirts=[((1.0 if cab else .1), L - .1, .40, skirt)],
            pantograph=None if cab else (11.2, 3.94, 1.15, 1), coupler_cab=not cab, joints=[])
dark, doorway = B.blocks(spec, 1.02 if cab else .45, .42, 1.66, 3.20, .13)
spec['bands'] = [(doorway, leaf), (dark, block)]
spec['marks'] = [('D001' if cab else 'P001', doors[1] - P / 2 - .3, 1.78, .085, white)]


def front():
    BACK, R = 1.00, .18
    f = C.profile([(z, s * .62) for z, s in [(.20, .16), (.60, .05), (.95, .0), (1.30, .02), (1.70, .085), (2.20, .205), (2.70, .365), (3.10, .53), (3.40, .69), (3.62, .84), (3.80, 1.02), (3.92, 1.22), (3.98, 1.42)]])
    X = lambda y, z: min(BACK - .01, f(z) + .26 * (abs(y) / 1.42) ** 2.4)
    side = [(1.36, .20), (1.47, .32), (1.52, .60)] + [(w, z) for z, w in widths]
    raw = Polygon(side + [(y, z) for y, z in arc[::-1][1:]] + [(-y, z) for y, z in arc[1:]][:-1] + [(-y, z) for y, z in side[::-1]])
    section = raw.buffer(-.12, join_style='mitre').buffer(.12, quad_segs=10).buffer(.0005)

    outer = [(0, 1.120), (.30, 1.127), (.63, 1.165), (1.02, 1.295), (1.26, 1.490), (1.385, 1.780), (1.425, 2.10), (1.420, 2.60), (1.392, 3.05), (1.365, 3.38), (1.34, 3.7), (1.32, 4.2)]
    inner = [(0, 1.320), (.30, 1.332), (.63, 1.378), (1.00, 1.515), (1.225, 1.760), (1.335, 2.10), (1.372, 2.60), (1.372, 3.05), (1.365, 3.38), (1.34, 3.7), (1.32, 4.2)]
    part('01_Cab_shell')
    over = lambda y, z: skirt if z < .62 else mask if z > 3.42 else frame
    face = T.edge_round(N, over, section, X, R, BACK, n=10)
    panel = C.both(C.curve(outer) + [(0, 4.2)]).intersection(face)
    dial = C.both(C.curve(inner) + [(0, 4.2)]).intersection(panel)
    smile = panel.difference(dial)
    door = Polygon([(-.625, 1.045), (.625, 1.045), (.585, 3.655), (-.585, 3.655)]).buffer(-.07, join_style='mitre').buffer(.07, quad_segs=8)
    windows = [C.half(q, .675, 1.990, 1.345, 3.050, .05).intersection(dial.buffer(-.050)) for q in (-1, 1)]
    signs = [Polygon([(q * .675, 3.225), (q * 1.270, 3.225), (q * 1.235, 3.420), (q * .675, 3.490)]).buffer(-.03, join_style='mitre').buffer(.03) for q in (-1, 1)]
    pane = rounded(-.375, 2.460, .375, 3.070, .035)
    under = Polygon([(-1.6, 1.835), (-.66, 1.700), (.66, 1.700), (1.6, 1.835), (1.6, 1), (-1.6, 1)])
    lamps = [g for q in (-1, 1) for g in whole(dial.buffer(-.045).intersection(under).intersection(C.side_of(q, .685, 1.6)))]
    bows = [g for q in (-1, 1) for g in whole(smile.buffer(-.042).intersection(C.side_of(q, .675, 1.6)).intersection(rect(-3, 1, 3, 1.70)).buffer(.012))]
    top_lamp = Polygon([(-.16, 3.745), (.13, 3.745), (.105, 3.855), (-.145, 3.855)])
    cut = union(windows + signs + [pane] + lamps + bows + [top_lamp])

    foot = rect(-3, 0, 3, .62)
    skin(N, skirt, face.intersection(foot), X)
    skin(N, frame, face.difference(panel).difference(foot), X)
    skin(N, mask, dial.difference(cut), X)
    skin(N, band, smile.difference(cut), X)
    joint = lambda l, w=.006, m=None: C.joint(N, X, l, face.difference(cut), w, .002, m)
    joint(door.exterior, .009, black)
    edge = C.curve([(0, 1.008), (.60, 1.000), (1.10, .970), (1.26, .915), (1.335, .800), (1.350, .62)])
    bumper = LineString([(-y, z) for y, z in edge[::-1]] + edge[1:])
    joint(bumper, .006)
    joint(LineString([(-2, .62), (2, .62)]), .009, black)
    for q in (-1, 1):                                    # the covers over the coupler's fastenings
        joint(C.half(q, .33, .36, .62, .54, .01).exterior, .004)
        disc(steel, (X(q * .50, .47) - .004, q * .50, .47), 0, .012, .010, 12)
    skin(N, shut, C.lettering('D001', 1.06, 1.105, .085), X, .002)

    part('06_Roundel')
    C.badge(N, X, boss, 1.605, .130)
    part('07_Windscreens')
    for w in windows + [pane]:
        C.glazing(N, X, w, .026)
    part('04_Displays')
    for w in signs:
        C.display(N, X, w)
    skin(N, sign, C.lettering('羅湖', -.955, 3.345, .130, FONT), X, .001)
    C.digits(N, X, sign, '001', .955, 3.340, .125, .115)

    part('02_Lanterns')
    for g in lamps:
        q = 1 if g.centroid.x > 0 else -1
        C.bowl(N, X, g, bright, [(q * .860, 1.600, .078, lamp)], .035)
        spots = [Point(q * (.72 + i * .045), 1.44 + j * .045) for i in range(17) for j in range(10)]
        spots = union([p.buffer(.010, quad_segs=2) for p in spots if g.buffer(-.022).contains(p) and p.distance(Point(q * .86, 1.6)) > .105])
        skin(N, dots, spots, X, -.030)
    for g in bows:
        skin(N, black, g, X, .001)
    for q in (-1, 1):                                    # three rows of red along the smile
        a, b = LineString(C.curve(outer)), LineString(C.curve(inner))
        for r in (.36, .50, .64):
            line = LineString([(p.x + (m.x - p.x) * r, p.y + (m.y - p.y) * r) for p, m in ((a.interpolate(t / 60, normalized=True), b.interpolate(b.project(a.interpolate(t / 60, normalized=True)))) for t in range(40))])
            n = int(line.length / .034)
            pts = [line.interpolate(i * .034) for i in range(n)]
            skin(N, led, union([Point(q * p.x, p.y).buffer(.0095, quad_segs=3) for p in pts if p.x > .705 and any(g.buffer(-.012).contains(Point(q * p.x, p.y)) for g in bows)]), X, .004)
    skin(N, chrome, top_lamp.difference(top_lamp.buffer(-.012)), X, .002)
    skin(N, lamp, top_lamp.buffer(-.012), X, -.002)

    part('08_Lower_beam')
    box(black, (.86, 0, .62), .30, 2.3, .60, .03, 2)
    part('03_Wipers')
    for q in (-1, 1):
        C.wiper(N, X, q, (1.080, 1.900), (1.290, 2.560), (1.300, 2.160, 2.980), -.034)


B.build(N, spec)
if cab:
    front()
root = bpy.data.objects.new(f'R-Train {CAR}', None)
bpy.context.scene.collection.objects.link(root)
T.finish(N, root, L)
for k, v in (('design', 'rtrain'), ('livery', LIVERY), ('length_m', L), ('width_m', 3.22), ('height_m', 4.18)):
    root[k] = v
if LIVERY == 'grey':
    T.grey_model((mask,), {band: .16, boss: .10, skirt: .14, bright: .4, block: .14, leaf: .07, edge_red: .16, edge_dark: .12})
else:
    T.tint_material(body, 'BEC2C6', .35, .30)
    T.tint_material(roof, 'B4B3AE', .40, .42)
T.output(HERE, f'rtrain_{CAR}', LIVERY, L, 4.2 if cab else 5.0)
