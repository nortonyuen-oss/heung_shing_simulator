"""K-Train (現代樂鐵/三菱 2001, 觀塘綫/將軍澳綫): the cab car (--car cab) and the pantograph car (--car mid).

The front is read off a nearly head-on photograph, scaled by the published width (3.118 m): the flat dark face in its
silver surround, the way out down the middle under a silver panel with the amber lamp, the round lamp and the number,
the red bar with the lamps in its ends, and the two skirts either side of the coupler. The sides - the doors at an
even 4.4 m, the windows, the louvres, the cab door with the dark patch round its window, the red line and the cream
that sweeps down behind the first door - are worked out from the perspective of two photographs taken beside the line.
The lengths (23.23 / 22.0 m) and the height (3.698 m) are published. The roof's middle is an estimate.

  python build_ktrain.py --livery grey|mtr --car cab|mid [--only front,...] [--no-render]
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

LIVERY, CAR = T.arg('--livery', 'grey'), T.arg('--car', 'cab')
cab = CAR == 'cab'
rounded, skin, whole = T.rounded, T.skin, T.whole
union = T.sh.unary_union
for k in 'part box rod disc tube black dark shut rub lamp red trim steel steel2 chrome amber white body roof'.split():
    globals()[k] = N[k]
m = N['material']
shell = m('Cab  |  silver surround', 'B9BEC6', .40, .27)
mask = m('Mask  |  windscreen black', '25282E', .22, .18)
bar = m('Cab  |  crimson', 'B2203A', .12, .26)
boss = m('Cab  |  mark boss', 'A81C34', .15, .22)
skirt = m('Cab  |  skirt', '6E737B', .30, .36)
patch = m('Paint  |  slate patch', '5E636B', .25, .32)
cream = m('Paint  |  cream', 'D6CFB9', .15, .36)
line = m('Paint  |  crimson line', 'BC2338', .12, .30)
grille = m('Paint  |  grille', '7E807E', .25, .45)
sign = m('Lens  |  display red', 'FF5A40', 0, .4)

L = 23.23 if cab else 22.0
P = 4.40
doors = [L - P / 2 - P * k for k in (4, 3, 2, 1, 0)]
widths = [[.87, 1.505], [1.00, 1.535], [1.30, 1.556], [1.80, 1.559], [2.30, 1.550], [3.20, 1.478], [3.30, 1.464]]
arc = [[0, 3.698], [.30, 3.690], [.65, 3.662], [.95, 3.612], [1.12, 3.572], [1.27, 3.515], [1.37, 3.455], [1.430, 3.385], [1.464, 3.300]]
PZ = (1.99, 3.05)
SHELL = 1.83
if cab:
    low = [(4.88, 0.0), (4.95, .87), (5.22, 1.22), (5.58, 1.50), (6.02, 1.68), (6.55, 1.74)]
    bands = [(Polygon(C.curve(low) + [(99, 1.74), (99, 0), (4.88, 0)]), cream),
             (Polygon([(6.02, 1.68), (6.28, 1.80), (6.75, 1.84), (99, 1.84), (99, 1.735), (6.4, 1.735)]), line), (rect(-1, 0, SHELL, 9), shell)]
else:
    bands = [(rect(-1, 0, 40, 1.74), cream), (rect(-1, 1.74, 40, 1.84), line)]
capsule = rounded(.865, PZ[0], 1.255, PZ[1] + .02, .16)
slate = Polygon([(.50, 3.09), (1.30, 3.09), (1.30, 2.02), (1.08, 1.68), (.50, 1.68)]).buffer(-.05, join_style='mitre').buffer(.05, quad_segs=6)
if cab:
    bands.insert(0, (slate, patch))
spec = dict(L=L, cab=cab, x0=.60 if cab else 0, sole=.87, widths=widths, arc=arc, doors=doors, door_half=.80, door_z=(1.10, 3.20), door_d=-.012, way_w=.010, door_lines=False,
            door_pane=.36, pane_z=PZ, door_r=.15, pane_r=.09, panes=[(x - P / 2 - .74, x - P / 2 + .74, *PZ) for x in doors[1:]], sash=2.76, frame_w=.022, frame_m=grille,
            crew=(.62, 1.40) if cab else None, crew_top=3.32, crew_pane=capsule, crew_rails=False, saloon=(1.95 if cab else .10, L - .10), desk=.80, bands=bands,
            vents=[(1.99, 2.29, 1.98 + i * .275, 2.20 + i * .275, 6) for i in range(4)] if cab else [], vent_m=grille,
            bogies=[3.40, L - 3.2] if cab else [3.2, L - 3.2],
            boxes=[[L / 2 + d, w] for d, w in ((-3.8, 1.7), (-1.8, 1.9), (.2, 1.7), (2.2, 1.9), (4.0, 1.5))],
            coolers=[(5.0, 3.6), (L - 5.3, 3.6)], hump=(1.10, .10), hump_m=steel2, ribs=[.08 + .11 * i for i in range(10)],
            roof_paint=[(5, 8, m('Paint  |  roof edge', 'B4B6B8', .35, .32))], drip=-1, pantograph=None if cab else (11.0, 3.66, 1.05, 1), coupler_cab=True)
spec['marks'] = [('A461' if cab else 'B461', doors[1] - P / 2 - .3, 1.88, .075, shut)]
if cab:
    spec['decals'] = [(rect(SHELL - .005, .87, SHELL + .005, 3.30), rub, .002), (rounded(1.46, 1.10, 1.58, 1.40, .01), grille, .003), (rounded(1.485, 1.25, 1.555, 1.37, .006), black, .005),
                      (rounded(1.485, 1.13, 1.555, 1.22, .006), black, .005), (rect(.52, 3.385 - .10, 1.52, 3.40 - .09), black, .006)]


def front():
    BACK, R = .60, .15
    f = C.profile([(.20, .10), (.60, .03), (.87, .0), (1.20, .015), (1.60, .05), (2.10, .115), (2.70, .205), (3.10, .275), (3.34, .330), (3.50, .40), (3.60, .46), (3.698, .56)])
    X = lambda y, z: min(BACK - .01, f(z) + .11 * (abs(y) / 1.42) ** 2.6)
    side = [(1.20, .22), (1.40, .45), (1.490, .70)] + [(w, z) for z, w in widths]
    raw = Polygon(side + [(y, z) for y, z in arc[::-1][1:]] + [(-y, z) for y, z in arc[1:]][:-1] + [(-y, z) for y, z in side[::-1]])
    section = raw.buffer(-.09, join_style='mitre').buffer(.09, quad_segs=8).buffer(.0005)
    way = Polygon([(-.655, .855), (.655, .855), (.655, .0), (-.655, .0)])

    part('01_Cab_shell')
    over = lambda y, z: skirt if z < .87 else shell
    near = lambda y, z: skirt if z < .87 else mask if z > 3.30 and abs(y) > .665 else shell
    face = T.edge_round(N, over, section, X, R, BACK, n=10, near=near, rows_near=8, clip=lambda y, z: way.buffer(.01).contains(Point(y, z))).difference(way)
    dial = C.both(C.curve([(0, 1.164), (.60, 1.164), (1.13, 1.166), (1.25, 1.205), (1.345, 1.300), (1.388, 1.44), (1.398, 1.80), (1.375, 2.40), (1.330, 2.95), (1.285, 3.30), (1.26, 3.6), (1.24, 3.8)]) + [(0, 3.8)]).intersection(face)
    crown = rect(-.665, 3.345, .665, 9)
    glass = dial.difference(crown)
    windows = [Polygon([(q * .685, 1.86), (q * 1.335, 1.86), (q * 1.255, 2.83), (q * .685, 2.83)]).buffer(-.04, join_style='mitre').buffer(.04, quad_segs=6) for q in (-1, 1)]
    number = rounded(.800, 2.905, 1.250, 3.155, .025)
    eye = Point(-.865, 3.02).buffer(.082)
    top_lamp = Polygon([(-.235, 3.392), (.235, 3.392), (.195, 3.505), (-.195, 3.505)]).buffer(-.015, join_style='mitre').buffer(.015)
    beam = LineString([(-1.165, 1.377), (1.165, 1.377)]).buffer(.128, quad_segs=16)
    boxes = [C.half(q, .725, 1.283, 1.040, 1.471, .008) for q in (-1, 1)]
    tails = [Point(q * 1.172, 1.377).buffer(.088, quad_segs=12) for q in (-1, 1)]
    cut = union(windows + [number, eye, top_lamp, beam])

    skin(N, skirt, face.intersection(rect(-3, 0, 3, .87)), X)
    skin(N, shell, face.difference(glass).difference(rect(-3, 0, 3, .87)).difference(top_lamp), X)
    skin(N, mask, glass.difference(cut), X)
    skin(N, bar, beam.difference(union(boxes + tails)), X, .022)
    B.rim(N, bar, beam, lambda y, z, d: (X(y, z) - d, y, z), 0, .022, False)
    joint = lambda l, w=.006, k=None, d=.002: C.joint(N, X, l, face.difference(union(windows + [number, eye, top_lamp])).difference(beam), w, d, k)
    for q in (-1, 1):
        joint(LineString([(q * .630, .87), (q * .620, 3.310), (q * .665, 3.345)]), .008, black)
    joint(LineString([(-.620, 3.318), (.620, 3.318)]), .010, black)
    joint(crown.exterior, .005)
    joint(dial.exterior, .006, rub)
    joint(LineString([(-2, .87), (2, .87)]), .006)
    joint(LineString([(-2, .60), (2, .60)]), .005, steel)

    part('06_Roundel')
    s = X(0, 1.377) - .022
    N['lathe'](boss, (s, 0, 1.377), 0, [(.0, .130), (-.008, .124), (-.010, .0005)], 40)
    skin(N, white, T.roundel(0, 1.377, .150), lambda y, z: s, .013)
    part('07_Windscreens')
    for w in windows:
        C.glazing(N, X, w, .014)
    part('04_Displays')
    C.glazing(N, X, number, .012)
    skin(N, N['screen'], rounded(.905, 2.955, 1.150, 3.105, .01), X, .000)
    skin(N, sign, C.lettering('461', 1.027, 3.030, .100), X, .002)
    part('02_Lanterns')
    C.bowl(N, X, eye, trim, [(-.865, 3.02, .055, lamp)], .02)
    for g in boxes:
        q = 1 if g.centroid.x > 0 else -1
        skin(N, dark, g, X, -.020)
        B.rim(N, bar, g, lambda y, z, d: (X(y, z) - d, y, z), .022, -.020, True)
        l = C.half(q, .765, 1.305, 1.000, 1.449, .02)
        skin(N, chrome, l, X, -.012)
        skin(N, lamp, l.buffer(-.012), X, -.006)
    for g in tails:
        skin(N, m('Lens  |  tail dark', '7A0F1C', 0, .22), g, X, -.010)
        B.rim(N, bar, g, lambda y, z, d: (X(y, z) - d, y, z), .022, -.010, True)
        skin(N, red, Point(g.centroid).buffer(.045), X, -.004)
    skin(N, black, top_lamp, X, -.012)
    B.rim(N, shell, top_lamp, lambda y, z, d: (X(y, z) - d, y, z), 0, -.012, True)
    skin(N, amber, rounded(-.115, 3.405, .115, 3.492, .012), X, .000)

    part('08_Lower_beam')
    box(black, (.62, 0, .56), .10, 1.70, .62, .03, 2)
    B.rim(N, skirt, way.intersection(rect(-3, .26, 3, 9)), lambda y, z, d: (X(y, z) - d, y, z), 0, -.30, True)
    for q in (-1, 1):                                    # the skirt goes on along the side to the step holes
        low = lambda x, z, d=0.0: (x, q * (1.488 - .30 * ((.87 - z) / .65) ** 2.2 + d), z)
        hang = Polygon([(BACK - .02, .87), (1.70, .87), (1.56, .235), (BACK - .02, .235)])
        steps = [Polygon([(.86, z0), (1.26, z0), (1.30, z1), (.92, z1)]) for z0, z1 in ((.54, .72), (.29, .45))]
        B.lay(N, skirt, hang.difference(union(steps)), low, (0, q, 0))
        B.lay(N, skirt, hang.difference(union(steps)), lambda x, z: low(x, z, -.03), (0, -q, 0))
        for g in steps:
            B.rim(N, black, g, low, 0, -.10, True)
            B.lay(N, black, g, lambda x, z: low(x, z, -.10), (0, q, 0))
        disc(steel, low(.66, .33, .02), 1, .045, .05, 16)
    part('03_Wipers')
    for q in (-1, 1):
        C.wiper(N, X, q, (1.055, 1.640), (.830, 2.340), (.800, 1.960, 2.640))


B.build(N, spec)
if cab:
    front()
root = bpy.data.objects.new(f'K-Train {CAR}', None)
bpy.context.scene.collection.objects.link(root)
T.finish(N, root, L)
for k, v in (('design', 'ktrain'), ('livery', LIVERY), ('length_m', L), ('width_m', 3.118), ('height_m', 3.698)):
    root[k] = v
if LIVERY == 'grey':
    T.grey_model((mask,), {bar: .16, boss: .10, skirt: .26, patch: .18, line: .16, cream: .60, grille: .30})
else:
    T.tint_material(body, 'A3A49F', .35, .32)
    T.tint_material(roof, '8E8F8D', .35, .45)
T.output(HERE, f'ktrain_{CAR}', LIVERY, L, 3.9 if cab else 4.6)
