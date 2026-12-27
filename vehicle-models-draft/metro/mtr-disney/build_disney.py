"""Disneyland Resort line train (改自 M-Train, 迪士尼綫 2005): the cab car (--car cab) and the pantograph car (--car mid).

The sides are worked out from the perspective of four photographs from the platforms: three doors a side with oval
windows, hung outside on a white beam; three windows with red frames between them, at .12, .50 and .88 of the way; the
dark blue below with its yellow ribbon and stars. The front is read off one photograph taken from the corner of the
platform, scaled by the published width (3.11 m) and height (3.7 m), so its heights are good and its depth is an
estimate; what the platform's fence hides (the lower left of the front) is taken from the other side. The lengths are
the M-Train's (22.85 / 22.0 m).

  python build_disney.py --livery grey|mtr --car cab|mid [--only front,...] [--no-render]
"""
import math
import random
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
import train_kit as T                                                      # noqa: E402
import bpy                                                                 # noqa: E402
import shapely.affinity as aff                                             # noqa: E402
N = T.tools()
import cab_front as C                                                      # noqa: E402
import car_body as B                                                       # noqa: E402
from shapely.geometry import LineString, Point, Polygon, box as rect       # noqa: E402

LIVERY, CAR = T.arg('--livery', 'grey'), T.arg('--car', 'cab')
cab = CAR == 'cab'
rounded, skin, whole = T.rounded, T.skin, T.whole
union = T.sh.unary_union
for k in 'part box rod disc tube grid black dark shut rub lamp red trim steel steel2 chrome amber white body roof'.split():
    globals()[k] = N[k]
m = N['material']
shell = m('Cab  |  white', 'E9EAEC', .05, .26)
navy = m('Cab  |  royal blue', '202C78', .15, .24)
gold = m('Cab  |  sun yellow', 'F0B010', .05, .30)
crimson = m('Cab  |  crimson', 'B71F3C', .10, .26)
boss = m('Cab  |  mark boss', 'A01B36', .25, .20)
mask = m('Mask  |  windscreen black', '17181C', .20, .16)
silver = m('Cab  |  bumper silver', 'B9BEC4', .55, .28)
low = m('Paint  |  night blue', '262A63', .15, .30)
ribbon = m('Paint  |  ribbon yellow', 'E3C22A', .05, .34)
stars = m('Paint  |  stars', 'DDE8F6', .05, .40)
frames = m('Paint  |  frame red', 'BE1E38', .10, .28)
roofblue = m('Paint  |  roof blue', '243585', .20, .30)

L = 22.85 if cab else 22.0
D, DW = 7.90, .78
doors = [L - 3.10 - D * k for k in (2, 1, 0)]
widths = [[.87, 1.500], [1.00, 1.530], [1.30, 1.552], [1.80, 1.555], [2.30, 1.546], [3.12, 1.485], [3.36, 1.455]]
arc = [[0, 3.700], [.30, 3.692], [.65, 3.665], [.95, 3.615], [1.12, 3.580], [1.27, 3.535], [1.37, 3.480], [1.430, 3.420], [1.455, 3.360]]


def mickey(x, z=2.395):
    return union([Point(x, z).buffer(.320, quad_segs=24)] + [Point(x + q * .325, z + .330).buffer(.192, quad_segs=20) for q in (-1, 1)])


def star(x, z, r):
    pts = [(r * (1 if i % 2 == 0 else .16) * math.cos(math.pi * i / 4), r * (1 if i % 2 == 0 else .16) * math.sin(math.pi * i / 4)) for i in range(8)]
    return Polygon([(x + a, z + b) for a, b in pts])


gap = D - 2 * DW
panes = [mickey(x + DW + gap * t) for x in doors[:-1] for t in (.124, .500, .876)]
wave = lambda x: 1.375 + .13 * math.sin((x - L) * 2 * math.pi / D + .6)
thick = lambda x: (.012 + .060 * (1 + math.cos((x - L) * 2 * math.pi / D - .4))) * (min(1, max(0, (x - 1.12) / 1.3)) if cab else 1)
TOP = lambda x: 1.78 if not cab else 1.78 - .33 * max(0, (3.1 - x) / 2.0) ** 1.4
a0 = 1.0 if cab else -.2
xs = [a0 + .1 * i for i in range(int((L + .2 - a0) / .1) + 2)]
blue_area = Polygon([(x, TOP(x)) for x in xs] + [(xs[-1], .97), (xs[0], .97)])
if cab:
    lift = lambda x: max(0, (3.6 - x) / 3) * .10
    ribbon_area = Polygon([(x, wave(x) - lift(x) + thick(x)) for x in xs] + [(x, wave(x) - lift(x) - thick(x)) for x in xs[::-1]]).buffer(0)
else:
    ribbon_area = Polygon([(x, wave(x) + thick(x)) for x in xs] + [(x, wave(x) - thick(x)) for x in xs[::-1]]).buffer(0)
rnd = random.Random(7)
sky = []
for i in range(int((L - a0) * 13)):
    x = a0 + .3 + (L - a0 - .5) * rnd.random()
    z = 1.375 - .20 * math.sin((x - L) * 2 * math.pi / (D / 2) + 1.1) + rnd.gauss(0, .055)
    if 1.03 < z < TOP(x) - .06:
        sky.append(star(x, z, rnd.choice((.018, .022, .028, .036, .052))))
sky = union(sky)
bands = [(sky, stars), (ribbon_area, ribbon), (blue_area, low)] + ([(rect(-1, 0, 2.05, 9), shell)] if cab else [])
oval = lambda c: aff.scale(Point(c, 2.485).buffer(1, quad_segs=28), .255, .475)
BACK = 1.10
spec = dict(L=L, cab=cab, x0=BACK if cab else 0, sole=.87, widths=widths, arc=arc, doors=doors, door_half=DW, door_z=(1.10, 3.11), door_d=.030, door_edge=.075, door_seal=.040, door_lines=False,
            door_pane=.5, pane_z=(2.0, 3.0), door_hole=oval, panes=panes, frame_w=.055, frame_m=frames, pane_seal=.014, hole_seal=.012,
            crew=(1.24, 1.94) if cab else None, crew_top=3.10, crew_pane=rounded(1.40, 1.86, 1.78, 2.96, .09), crew_rails=False, saloon=(2.10 if cab else .10, L - .10), desk=1.05, bands=bands,
            joints=[x + DW + gap * t for x in doors[:-1] for t in (.315, .690)], fascia=(3.12, 3.36, .055, body), fascia_from=1.16 if cab else 0,
            bogies=[3.55, L - 3.2] if cab else [3.2, L - 3.2],
            boxes=[[L / 2 + d, w] for d, w in ((-3.8, 1.7), (-1.8, 1.9), (.2, 1.7), (2.2, 1.9), (4.0, 1.5))],
            coolers=[(5.6, 3.6), (L - 5.3, 3.6)], hump=(1.08, .10), hump_m=m('Paint  |  roof slate', '3A3F55', .25, .42), ribs=(1.00, 1.15),
            roof_paint=[(4, 8, roofblue)], drip=-1, pantograph=None if cab else (11.0, 3.66, 1.05, 1), coupler_cab=not cab)


def front():
    R = .13
    f = C.profile([(.30, .30), (.60, .18), (.83, .16), (1.30, .18), (1.60, .225), (1.90, .285), (2.40, .415), (2.90, .575), (3.20, .69), (3.42, .795), (3.55, .885), (3.64, .965), (3.70, 1.05)])
    X = lambda y, z: min(BACK - .01, f(z) + .20 * (abs(y) / 1.42) ** 3.0)
    side = [(1.40, .79)] + [(w, z) for z, w in widths]
    raw = Polygon(side + [(y, z) for y, z in arc[::-1][1:]] + [(-y, z) for y, z in arc[1:]][:-1] + [(-y, z) for y, z in side[::-1]])
    section = raw.buffer(-.10, join_style='mitre').buffer(.10, quad_segs=8).buffer(.0005)
    outer = [(0, 1.000), (.30, 1.022), (.60, 1.100), (.86, 1.255), (1.07, 1.500), (1.215, 1.820), (1.300, 2.20), (1.342, 2.65), (1.352, 3.05), (1.345, 3.35), (1.32, 3.60), (1.30, 3.9)]
    inner = [(0, 1.215), (.30, 1.236), (.58, 1.310), (.80, 1.445), (.995, 1.665), (1.140, 1.950), (1.235, 2.28), (1.288, 2.65), (1.308, 3.05), (1.308, 3.35), (1.29, 3.60), (1.27, 3.9)]

    part('01_Cab_shell')
    over = lambda y, z: navy if z > 3.47 else gold if z > 3.415 else navy if .97 < z < 1.45 else shell
    near = lambda y, z: navy if z > 3.47 else gold if z > 3.415 else navy if .97 < z < 1.45 else shell
    face = T.edge_round(N, over, section, X, R, BACK, n=10, near=near, rows_near=6)
    sun = C.both(C.curve(outer) + [(0, 3.9)]).intersection(face)
    dial = C.both(C.curve(inner) + [(0, 3.9)]).intersection(sun)
    edge = C.curve([(0, 1.285), (.26, 1.310), (.50, 1.395), (.700, 1.560)])
    smile = C.both(edge)
    lamps = [Point(q * 1.225, 1.175).buffer(.155, quad_segs=20) for q in (-1, 1)]
    around = [C.half(q, 1.045, .97, 1.8, 1.50, .0).intersection(Point(q * 1.30, 1.20).buffer(.245, quad_segs=16).union(Polygon([(q * 1.20, 1.425), (q * 1.8, 1.475), (q * 1.8, .97), (q * 1.24, .97)]))) for q in (-1, 1)]
    around = union(around).intersection(face)
    centre = Polygon([(-.375, 1.850), (.375, 1.850), (.410, 3.100), (-.410, 3.100)]).buffer(-.012, join_style='mitre').buffer(.012)
    half = [Polygon([(.700, 1.850), (.90, 1.850)] + C.curve([(.90, 1.850), (1.045, 1.960), (1.165, 2.20), (1.235, 2.55), (1.262, 2.90), (1.264, 3.085)]) + [(.715, 3.085)]).buffer(-.02).buffer(.02)]
    glasses = half + [aff.scale(half[0], -1, 1, origin=(0, 0))]
    clear = [g.buffer(-.030).intersection(rect(-3, 0, 3, 2.79)) for g in glasses + [centre]]
    eye = Point(.055, 2.935).buffer(.050)
    cut = union(glasses + [centre] + lamps)
    skin(N, shell, face.difference(sun).difference(around).difference(cut), X)
    skin(N, navy, around.difference(cut), X)
    skin(N, gold, sun.difference(dial).difference(cut), X)
    skin(N, crimson, smile.difference(cut), X, .0012)          # (laid on the blue: no seam to gape)
    skin(N, navy, dial.difference(cut), X)
    skin(N, mask, union(glasses + [centre]).difference(union(clear)).difference(eye), X)
    joint = lambda l, w=.006, k=None, d=.002: C.joint(N, X, l, face.difference(union(glasses + lamps)), w, d, k)
    way = LineString([(-.625, .87), (-.625, 2.2), (-.585, 3.405), (.585, 3.405), (.625, 2.2), (.625, .87)])
    joint(way, .008, black)
    joint(LineString([(-2, .845), (2, .845)]), .014, black)

    part('06_Roundel')
    C.badge_on(N, X, boss, 1.425, .108)
    part('07_Windscreens')
    for w in clear:
        C.glazing(N, X, w, .012)
    skin(N, chrome, eye, X, .002)
    skin(N, white, eye.buffer(-.012), X, .004)
    part('02_Lanterns')
    for g in lamps:
        c = g.centroid
        C.bowl(N, X, g, chrome, [(c.x, c.y, .108, lamp)], .02)
        skin(N, trim, g.difference(g.buffer(-.026)), X, .006)

    part('05_Bumper')                                    # the big silver beam right across, round at its ends
    rows, p, w, deep = [], 3.4, 1.485, .98
    levels = [(.800, .10), (.780, .045), (.735, .012), (.66, .0), (.57, .004), (.48, .030), (.40, .085), (.34, .165), (.31, .27)]
    ts = [math.pi * (i / 48 - .5) for i in range(49)]
    plan = lambda t, d, o=0.0: (deep - (deep - d + o) * abs(math.cos(t)) ** (2 / p), (w - d * .7 + o) * math.copysign(abs(math.sin(t)) ** (2 / p), t))
    for z, d in levels:
        rows.append([(s, y, z) for s, y in (plan(t, d) for t in ts)])
    vs = [v for r in rows for v in r]
    n = len(ts)
    fs = [(k * n + i, k * n + i + 1, (k + 1) * n + i + 1, (k + 1) * n + i) for k in range(len(rows) - 1) for i in range(n - 1)]
    N['add'](silver, vs, fs, True)
    N['add'](silver, rows[0], [tuple(range(n))], False)
    box(black, (.70, 0, .81), .70, 2.50, .07, .03, 2)
    for q in (-1, 1):                                    # the dark slots at its corners
        a = [plan(q * t, .0, .004) for t in (.66, .73, .80)]
        N['poly'](black, [(a[0][0], a[0][1], .70), (a[1][0], a[1][1], .725), (a[2][0], a[2][1], .70), (a[1][0], a[1][1], .52)], (-1, q, 0))
    part('08_Lower_beam')
    box(black, (1.05, 0, .60), .30, 2.5, .40, .03, 2)
    part('03_Wipers')
    for q in (-1, 1):
        C.wiper(N, X, q, (.86, 1.700), (.790, 2.300), (.775, 1.92, 2.62))
    for q in (-1, 1):                                    # the car's number on the shell's side
        W = N['W']
        num = aff.scale(C.lettering('2', 0, 0, .165), q, 1, origin=(0, 0))
        B.lay(N, shut, aff.translate(num, .985, 3.02), lambda x, z: (x, q * (W(z) + .003), z), (0, q, 0))


B.build(N, spec)
if cab:
    front()
root = bpy.data.objects.new(f'Disneyland Resort line {CAR}', None)
bpy.context.scene.collection.objects.link(root)
T.finish(N, root, L)
for k, v in (('design', 'disney'), ('livery', LIVERY), ('length_m', L), ('width_m', 3.11), ('height_m', 3.7)):
    root[k] = v
if LIVERY == 'grey':
    T.grey_model((mask,), {navy: .16, gold: .62, crimson: .22, boss: .10, silver: .45, low: .16, ribbon: .55, stars: .5, frames: .20, roofblue: .16, 'Paint  |  roof slate': .10})
else:
    T.tint_material(body, 'E4E5E6', .05, .28)
    T.tint_material(roof, '5A6076', .25, .42)
T.output(HERE, f'disney_{CAR}', LIVERY, L, 3.9 if cab else 4.6)
