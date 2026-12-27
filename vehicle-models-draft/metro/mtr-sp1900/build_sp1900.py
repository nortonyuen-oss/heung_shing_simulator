"""SP1900 (近畿車輛/川崎 2001, 屯馬綫): the cab car (--car cab) and the pantograph car (--car mid).

The front is read off a head-on photograph of E203 at a platform, scaled by the published width (3.1 m): the round
dark glass cut off at the top by the roof, the destination panel over the windscreen, the lamps in its lower corners,
the oval mark, the two covers and the two arched joints of the nose. How far it leans is an estimate from two
photographs taken from above and from the side. The sides - five doors at an even 3.85 m, the windows, the cab door,
the blue band and the skirts all along - are worked out from the perspective of a photograph from the next platform
and a side-on one of a first class car. The lengths (24.82 / 23.216 m) are the ones most sources give.

  python build_sp1900.py --livery grey|mtr --car cab|mid [--only front,...] [--no-render]
"""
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

FONT = '/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc'
LIVERY, CAR = T.arg('--livery', 'grey'), T.arg('--car', 'cab')
cab = CAR == 'cab'
rounded, skin, whole = T.rounded, T.skin, T.whole
union = T.sh.unary_union
for k in 'part box rod disc tube black dark shut rub lamp red trim steel steel2 chrome amber white body roof'.split():
    globals()[k] = N[k]
m = N['material']
shell = m('Cab  |  nose silver', 'C4C7CB', .50, .28)
mask = m('Mask  |  windscreen black', '2B2D33', .22, .20)
crown = m('Mask  |  crown grey', '4A484A', .20, .42)
boss = m('Cab  |  mark red', 'C0203A', .10, .26)
blue = m('Paint  |  royal blue', '27397F', .20, .28)
leaf = m('Paint  |  door red', 'C01F2C', .12, .28)
yellow = m('Paint  |  safety yellow', 'E8B820', .05, .40)
sign = m('Lens  |  display red', 'FF4A3C', 0, .4)
smoke = m('Chrome  |  lamp bowl', '5A6064', .5, .25)

L = 24.82 if cab else 23.216
P = 3.85
doors = [5.72 + P * k for k in range(5)] if cab else [L / 2 + P * k for k in (-2, -1, 0, 1, 2)]
DW, PZ = .70, (2.16, 2.96)
widths = [[.85, 1.520], [1.00, 1.540], [1.40, 1.550], [2.00, 1.550], [2.60, 1.535], [3.07, 1.500], [3.50, 1.440]]
arc = [[0, 3.990], [.30, 3.985], [.65, 3.955], [.95, 3.900], [1.12, 3.850], [1.26, 3.775], [1.36, 3.690], [1.420, 3.600], [1.440, 3.500]]
BACK = 2.05
panes = [(x - P / 2 - .82, x - P / 2 + .82, *PZ) for x in doors[1:]] + [(doors[-1] + 1.02, doors[-1] + 2.42, *PZ)]
panes += [(3.18, 4.72, *PZ)] if cab else [(doors[0] - 2.42, doors[0] - 1.02, *PZ)]
leaves = union([rect(x - DW, 0, x + DW, 9) for x in doors])
band = Polygon([(3.10, 3.2), (40, 3.2), (40, 2.0), (3.02, 2.0)]) if cab else rect(-1, 2.0, 40, 3.2)
bands = [(leaves, leaf), (band, blue)] + ([(rect(-1, 0, 2.95, 9), shell)] if cab else [])
sashes = [doors[1] - P / 2, doors[3] - P / 2, doors[-1] + 1.72]
spec = dict(L=L, cab=cab, x0=BACK if cab else 0, sole=.85, widths=widths, arc=arc, doors=doors, door_half=DW, door_z=(1.12, 3.07), door_d=-.020, way_w=.028, door_lines=False,
            door_pane=.42, pane_z=PZ, door_r=.09, pane_r=.12, panes=panes, sash=2.66, sash_m=trim, sash_for=lambda p: any(abs(p.centroid.x - x) < .3 for x in sashes),
            crew=(2.20, 2.84) if cab else None, crew_top=3.07, crew_pane=rounded(2.36, 2.10, 2.70, 2.98, .05), crew_rails=False,
            saloon=(3.00 if cab else .10, L - .10), desk=1.30, bands=bands, fascia=(3.095, 3.50, .030, blue), fascia_from=2.06 if cab else 0,
            bogies=[4.35, L - 3.7] if cab else [3.7, L - 3.7],
            boxes=[[L / 2 + d, w] for d, w in ((-4.4, 1.9), (-2.1, 2.1), (.2, 1.9), (2.4, 2.1), (4.6, 1.7))],
            coolers=[(4.2, 3.6), (L - 4.4, 3.6)] if cab else [(5.4, 3.6), (L - 4.4, 3.6)], hump=(1.20, .12), hump_m=steel2, ribs=[.08 + .11 * i for i in range(11)],
            roof_paint=[(5, 8, m('Paint  |  roof edge', 'BBBBB8', .40, .32))], drip=-1, pantograph=None if cab else (2.3, 3.95, 1.05, 1), coupler_cab=not cab,
            skirts=[(BACK - .17 if cab else .06, L - .06, .38, body)])
spec['decals'] = [(rect(x - DW - .02, .995, x + DW + .02, 1.085), leaf, .004) for x in doors] + [(rect(x - .022, 1.14, x + .022, 3.055), yellow, -.010) for x in doors]
spec['marks'] = [('E203' if cab else 'P203', doors[-1] + 1.70, 1.55, .075, shut)]


def front():
    R = .30
    f = C.profile([(.38, .30), (.50, .16), (.70, .05), (.95, .0), (1.20, .015), (1.44, .055), (1.70, .125), (1.94, .215), (2.35, .40), (2.75, .61), (3.11, .82), (3.35, .98), (3.56, 1.15), (3.72, 1.33), (3.86, 1.56), (3.95, 1.80), (3.99, 2.0)])
    X = lambda y, z: min(BACK - .01, f(z) + .34 * (abs(y) / 1.25) ** 2.4)
    side = [(0, .50), (.80, .48), (1.12, .43), (1.34, .44), (1.46, .60)] + [(w, z) for z, w in widths]
    raw = Polygon(side + [(y, z) for y, z in arc[::-1][1:]] + [(-y, z) for y, z in arc[1:]][:-1] + [(-y, z) for y, z in side[:0:-1]])
    section = raw.buffer(-.14, join_style='mitre').buffer(.14, quad_segs=10).buffer(.0005)
    glass = C.both(C.curve([(0, 1.44), (.39, 1.497), (.58, 1.596), (.77, 1.737), (.925, 1.90), (1.08, 2.16), (1.160, 2.35), (1.200, 2.585), (1.182, 2.82), (1.133, 2.96), (1.065, 3.11),
                            (.990, 3.267), (.940, 3.41), (.894, 3.56), (.872, 3.71), (.865, 3.85), (.865, 4.2)]) + [(0, 4.2)])

    part('01_Cab_shell')
    top = lambda y, z: crown if z > 3.60 and abs(y) < .868 else shell
    face = T.edge_round(N, top, section, X, R, BACK, n=12)
    dial = glass.intersection(face)
    pane = dial.buffer(-.075).intersection(rect(-3, 1.975, 3, 3.045))
    pane = pane.buffer(-.03).buffer(.03)
    lamps = [g for q in (-1, 1) for g in whole(dial.buffer(-.035).intersection(rect(-3, 1.60, 3, 1.885)).intersection(C.side_of(q, .455, 1.6)))]
    panel = Polygon([(-.985, 3.150), (.985, 3.150), (.850, 3.530), (-.850, 3.530)]).intersection(dial.buffer(-.02))
    leds = rounded(-.545, 3.165, .435, 3.505, .012)
    eye = Point(-.755, 3.245).buffer(.068)
    square = rounded(-.835, 3.345, -.690, 3.480, .012)
    cut = union([pane, leds, eye] + lamps)
    skin(N, shell, face.difference(dial), X)
    skin(N, crown, dial.intersection(rect(-3, 3.575, 3, 9)).difference(cut), X)
    skin(N, mask, dial.intersection(rect(-3, 0, 3, 3.575)).difference(cut), X)
    joint = lambda l, w=.006, k=None, d=.002: C.joint(N, X, l, face.difference(cut), w, d, k)
    joint(panel.exterior, .007, black)
    joint(LineString([(-1.2, 3.112), (1.2, 3.112)]).intersection(dial), .010, black)
    joint(LineString([(-1.2, 3.575), (1.2, 3.575)]).intersection(dial), .005)
    joint(dial.exterior, .004, rub)
    outer = C.curve([(0, 1.932), (.60, 1.930), (.93, 1.905), (1.06, 1.76), (1.165, 1.54), (1.215, 1.25), (1.225, .90), (1.225, .40)])
    inner = C.curve([(0, 1.585), (.45, 1.565), (.72, 1.505), (.88, 1.40), (.985, 1.25), (1.025, 1.05), (1.035, .80), (1.040, .40)])
    for g, w in ((outer, .007), (inner, .006)):
        joint(LineString([(-y, z) for y, z in g[::-1]] + g[1:]), w, black)
    for q in (-1, 1):
        lid = rounded(min(q * .465, q * .705), .945, max(q * .465, q * .705), 1.205, .025)
        joint(lid.exterior, .004)
        disc(black, (X(q * .535, 1.10) - .003, q * .535, 1.10), 0, .010, .008, 10)
        joint(LineString([(q * 1.225, .80), (q * 1.6, .80)]), .005)
        box(shut, (X(q * .235, 1.77) - .001, q * .235, 1.77), .004, .105, .16, .006, 0)
    disc(steel, (X(0, 1.785) - .010, 0, 1.785), 0, .022, .024, 14)
    skin(N, shut, C.lettering('E203', 1.130, .640, .060), X, .002)

    part('06_Roundel')                                   # the mark on an oval
    oval = aff.scale(Point(0, 1.142).buffer(1, quad_segs=24), .232, .185)
    skin(N, boss, oval, X, .005)
    B.rim(N, boss, oval, lambda y, z, d: (X(y, z) - d, y, z), 0, .005, False)
    skin(N, white, T.roundel(0, 1.142, .250), X, .009)
    part('07_Windscreens')
    C.glazing(N, X, pane, .020)
    part('04_Displays')
    C.display(N, X, leds)
    skin(N, sign, C.lettering('屯 門', -.055, 3.385, .185, FONT), X, .001)
    skin(N, sign, C.lettering('TUEN MUN', -.055, 3.222, .062), X, .001)
    skin(N, trim, square.difference(square.buffer(-.012)), X, .002)
    skin(N, chrome, square.buffer(-.012), X, .001)
    part('02_Lanterns')
    C.bowl(N, X, eye, trim, [(-.755, 3.245, .050, lamp)], .02)
    for g in lamps:
        q = 1 if g.centroid.x > 0 else -1
        C.bowl(N, X, g, smoke, [(q * .575, 1.735, .070, lamp), (q * .735, 1.815, .042, red)], .05)

    part('08_Lower_beam')
    box(black, (1.30, 0, .66), 1.3, 2.4, .30, .03, 2)
    part('03_Wipers')
    at = lambda y, z, d: (X(y, z) - d, y, z)
    for q, foot, tip in ((-1, (-.235, 1.775), (-1.055, 2.40)), (1, (.235, 1.775), (.98, 2.50))):
        disc(dark, at(*foot, .012), 0, .028, .046, 16)
        line = lambda a, b, d: [at(foot[0] + (tip[0] - foot[0]) * t, foot[1] + (tip[1] - foot[1]) * t, d) for t in [a + (b - a) * i / 10 for i in range(11)]]
        tube(black, line(0, .62, .050), .013)
        tube(rub, line(.36, 1, .024), .012)


B.build(N, spec)
if cab:
    front()
root = bpy.data.objects.new(f'SP1900 {CAR}', None)
bpy.context.scene.collection.objects.link(root)
T.finish(N, root, L)
for k, v in (('design', 'sp1900'), ('livery', LIVERY), ('length_m', L), ('width_m', 3.1), ('height_m', 3.99)):
    root[k] = v
if LIVERY == 'grey':
    T.grey_model((mask,), {crown: .12, boss: .10, blue: .16, leaf: .30, yellow: .60, smoke: .2})
else:
    T.tint_material(body, 'AEB1B4', .45, .32)
    T.tint_material(roof, '857D78', .30, .46)
T.output(HERE, f'sp1900_{CAR}', LIVERY, L, 4.2 if cab else 5.0)
