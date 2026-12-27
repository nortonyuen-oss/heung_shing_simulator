"""C-Train (長春 2011, 觀塘綫): the cab car (--car cab) and the pantograph car (--car mid).

The front is read off a photograph of the real train on the Kwun Tong line, scaled by the car's published width
(3.12 m) and height (3.698 m): the dark face with a way out down its middle, windscreens each side with the displays
over them, the red smile with the headlamps at its ends and the mark in the middle, all in a broad silver surround;
the silver bumper, and a skirt each side of the coupler. The lengths (23.09 / 21.6 m) are published too. The
door places follow the A01's (one platform fits both); the coolers, the windows' exact widths and the running gear are
estimates.

  python build_ctrain.py --livery grey|mtr --car cab|mid [--only front,...] [--no-render]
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
for k in 'part box rod disc tube tor textmesh material black dark shut rub tint lamp red trim steel steel2 chrome alloy screen amber white body roof'.split():
    globals()[k] = N[k]
frame = material('Cab  |  silver surround', 'C9CDD1', .35, .30)
mask = material('Mask  |  anthracite', '3B3E45', .25, .30)
band = material('Cab  |  crimson', 'C8203F', .10, .28)
boss = material('Cab  |  mark boss', 'B81A35', .15, .25)
led = material('Lens  |  display red', 'FF4A32', 0, .4)
line = material('Enamel  |  waist line', 'C8322F', .15, .32)
bright = material('Chrome  |  lamp bowl', 'D9DEE2', .85, .16)

L = 23.09 if cab else 21.60
widths = [[.80, 1.500], [.95, 1.530], [1.20, 1.555], [1.55, 1.560], [1.80, 1.558], [3.20, 1.478], [3.27, 1.470]]
arc = [[0, 3.698], [.30, 3.692], [.65, 3.668], [.95, 3.625], [1.15, 3.575], [1.30, 3.515], [1.395, 3.450], [1.448, 3.375], [1.470, 3.270]]
doors = [4.59, 8.54, 12.49, 16.44, 20.39] if cab else [L / 2 + 4.05 * k for k in (-2, -1, 0, 1, 2)]
PZ = (1.88, 2.98)
gaps = [((doors[0] - .70 + 1.98) / 2, doors[0] - .70 - 1.98)] if cab else [((doors[0] - .70 + .14) / 2, doors[0] - .84)]
gaps += [((a + b) / 2, b - a - 1.40) for a, b in zip(doors, doors[1:])] + [((doors[-1] + .70 + L - .14) / 2, L - .84 - doors[-1])]
spec = dict(L=L, cab=cab, x0=1.02 if cab else 0, sole=.80, widths=widths, arc=arc, doors=doors, door_half=.70, door_z=(1.10, 3.13),
            door_pane=.50, pane_z=PZ, panes=[(c - (w - .34) / 2, c + (w - .34) / 2, *PZ) for c, w in gaps],
            crew=(1.12, 1.84) if cab else None, saloon=(2.02 if cab else .10, L - .10), desk=.86,
            bogies=[3.93, 19.16] if cab else [L / 2 - 7.28, L / 2 + 7.28],
            boxes=[[6.58, 1.76], [8.42, 1.73], [10.5, 2.29], [12.88, 2.15], [15.15, 2.16], [16.94, 1.18]] if cab else [[L / 2 + d, w] for d, w in ((-4.3, 1.7), (-2.2, 2.1), (0, 1.9), (2.2, 2.1), (4.3, 1.7))],
            coolers=[(7.2, 3.3), (16.9, 3.3)] if cab else [(4.6, 3.3), (15.9, 3.3)], hatches=[(3.6, .8), (12.0, 1.0), (21.4, .8)] if cab else [(1.6, .8), (20.2, .8)],
            pantograph=None if cab else (10.2, 3.66, 1.05, 1),
            joints=[2.02] if cab else [])
if LIVERY != 'grey':
    spec['bands'] = [(rect(-1, 1.66, L + 1, 1.80), line)]


def front():
    BACK, R = 1.02, .16
    W = N['W']
    lean = [[.30, .13], [.60, .05], [.95, .0], [1.60, .0], [2.0, .035], [2.6, .12], [3.0, .20], [3.25, .275], [3.40, .35], [3.52, .45], [3.62, .60], [3.69, .80], [3.70, .84]]
    f = C.profile(lean)
    X = lambda y, z: min(BACK - .01, f(z) + .20 * (abs(y) / 1.40) ** 2.4)

    side = [(1.30, .30), (1.44, .42), (1.50, .62)] + [(w, z) for z, w in widths]
    raw = Polygon(side + [(y, z) for y, z in arc[::-1][1:]] + [(-y, z) for y, z in arc[1:]][:-1] + [(-y, z) for y, z in side[::-1]])
    section = raw.buffer(-.10, join_style='mitre').buffer(.10, quad_segs=8).buffer(.0005)

    part('01_Cab_shell')
    over = lambda y, z: mask if z > 3.30 and abs(y) < 1.415 else frame
    way = Polygon([(-.62, 1.035), (.62, 1.035), (.80, .30), (.82, .0), (-.82, .0), (-.80, .30)])      # the coupler's opening
    face = T.edge_round(N, over, section, X, R, BACK, n=9, clip=lambda y, z: way.buffer(.01).contains(Point(y, z)))
    face = face.difference(way)

    low = [(0, 1.225), (.30, 1.236), (.64, 1.292), (.90, 1.395), (1.12, 1.575), (1.255, 1.80), (1.335, 2.10), (1.350, 2.50), (1.340, 2.90), (1.315, 3.24), (1.30, 3.50), (1.28, 3.9)]
    panel = C.both(C.curve(low) + [(0, 3.9)]).intersection(face)
    smile = Polygon([(y / 20, 1.550 + .150 * (abs(y / 20) / 1.20) ** 2) for y in range(-28, 29)] + [(1.4, 1), (-1.4, 1)]).intersection(panel)
    door = rounded(-.605, 1.045, .605, 3.285, .06)
    windows = [C.half(q, .685, 1.965, 1.245, 2.925, .05).intersection(panel.buffer(-.055)) for q in (-1, 1)]
    signs = [C.half(q, .685, 2.985, 1.225, 3.185, .03) for q in (-1, 1)]
    pane = rounded(-.345, 2.150, .345, 2.880, .04)
    lamps = [g for q in (-1, 1) for g in whole(smile.buffer(-.030).intersection(C.side_of(q, .665, 1.18)))]
    top_lamp = Polygon([(-.10, 3.385), (.10, 3.385), (.085, 3.435), (-.085, 3.435)])
    cut = union(windows + signs + [pane] + lamps + [top_lamp])

    skin(N, frame, face.difference(panel), X)
    skin(N, mask, panel.difference(smile).difference(cut), X)
    skin(N, band, smile.difference(cut), X)
    joint = lambda l, w=.006, d=.002: skin(N, shut, l.buffer(w).intersection(face).difference(cut), X, d)
    joint(door.exterior, .008)
    joint(panel.exterior.intersection(rect(-3, 1, 3, 3.45)), .004)
    for q in (-1, 1):
        joint(LineString([(q * .60, .80), (q * 1.70, .80)]), .005)
        joint(LineString([(q * .62, 1.04), (q * .62, 1.24)]), .005)

    part('06_Roundel')
    C.badge(N, X, boss, 1.385, .112)
    part('07_Windscreens')
    for w in windows + [pane]:
        C.glazing(N, X, w)
    part('04_Displays')
    for w in signs:
        C.display(N, X, w)
    C.words(N, X, led, '觀塘', -.955, 3.085, .30, .130)
    C.digits(N, X, amber, '001', .955, 3.085, .125, .130)

    part('02_Lanterns')
    for g in lamps:
        q = 1 if g.centroid.x > 0 else -1
        C.bowl(N, X, g, bright, [(q * .775, 1.432, .070, lamp), (q * .935, 1.500, .046, red)])
    skin(N, chrome, top_lamp.difference(top_lamp.buffer(-.010)), X, .002)
    skin(N, lamp, top_lamp.buffer(-.010), X, -.002)

    part('08_Lower_beam')
    box(black, (.78, 0, .72), .40, 1.60, .62, .03, 2)
    box(dark, (.20, 0, 1.00), .14, 1.20, .07, .02, 0, .010)
    for q in (-1, 1):
        box(steel2, (.30, q * .50, .90), .10, .16, .10, .012, 0, .006)
    B.rim(N, frame, Polygon([(-.62, 1.035), (.62, 1.035), (.80, .30), (-.80, .30)]), lambda y, z, d: (X(y, z) - d, y, z), 0, -.10, True)

    part('03_Wipers')
    for q in (-1, 1):
        C.wiper(N, X, q, (.965, 1.865), (.742, 2.350), (.722, 2.060, 2.800))


B.build(N, spec)
if cab:
    front()
root = bpy.data.objects.new(f'C-Train {CAR}', None)
bpy.context.scene.collection.objects.link(root)
T.finish(N, root, L)
for k, v in (('design', 'ctrain'), ('livery', LIVERY), ('length_m', L), ('width_m', 3.12), ('height_m', 3.698)):
    root[k] = v
if LIVERY == 'grey':
    T.grey_model((mask,), {band: .16, boss: .10})
else:
    T.tint_material(body, 'BFC3C4', .45, .34)
    T.tint_material(roof, 'A3A5A4', .40, .45)
T.output(HERE, f'ctrain_{CAR}', LIVERY, L, 3.9 if cab else 4.6)
