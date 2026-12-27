"""新版 M-Train: the Metro-Cammell car after its 1998-2001 refurbishment, on Norton's A01A body.

Its new glass-fibre front keeps the old frame's openings (two windscreens, the way out between them): a dark mask over
the whole face in a silver surround, displays at the windscreens' tops, a red band under them with the headlamps in its
ends, and the lamp clusters below the apron. The middle car is his A01C unchanged in shape.
"""
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
import train_kit as T                                                      # noqa: E402
from train_kit import Point, Polygon, rect, rounded, skin      # noqa: E402

LIVERY = T.arg('--livery', 'grey')
N = T.tools()
L = N['L']
box, rod, disc, tube, part, material, textmesh = (N[k] for k in ('box', 'rod', 'disc', 'tube', 'part', 'material', 'textmesh'))
rub, black, dark, steel, steel2, alloy, chrome, lamp, red, tint, shut, white, screen, trim, amber = (N[k] for k in (
    'rub', 'black', 'dark', 'steel', 'steel2', 'alloy', 'chrome', 'lamp', 'red', 'tint', 'shut', 'white', 'screen', 'trim', 'amber'))
root = T.load_car(HERE.parent / 'mtr-a01/A01A_G02.glb', ('01_', '02_', '03_', '04_', '05_', '06_'))
T.pull_back('20_Interior', lambda x, y, z: x > L / 2 - .45 and z > 3.3, .16)      # (the cab's ceiling came through the new corners)
root.name = 'Heung Shing | M-Train refurbished • cab car'

frame = material('Cab  |  silver surround', 'C9CDD0', .35, .30)
mask = material('Mask  |  cab dark grey', '3B3F45', .10, .32)
band = material('Cab  |  red band', 'D8232A', .10, .28)

BACK, R = 0.80, 0.075


def X(y, z):
    """How far back the front is: the old one's lean and dome, bowed a little towards the sides."""
    return N['inset'](max(z, 0.99)) * 0.96 + 0.11 * (max(0, abs(y) - 0.70) / 0.80) ** 2


side = [(N['W'](z), z) for z in (0.86, 0.95, 1.1, 1.28, 1.5, 1.72, 2.2, 2.7, 3.27)]
roof = [(y, z) for y, z in N['arc'][::-1]]
half = side + roof
section = Polygon(half + [(-y, z) for y, z in half[::-1][1:]])
section = section.buffer(-0.09, join_style='mitre').buffer(0.09, quad_segs=6)

part('01_Cab_shell')
face = T.edge_round(N, frame, section, X, R, BACK, clip=lambda y, z: abs(y) < .72 and z < 1)
notch = Polygon([(-0.72, 0.5), (-0.70, 1.0), (0.70, 1.0), (0.72, 0.5)])
face = face.difference(notch)

# the mask: the whole face inside a thin silver edge, its foot's corners round
foot = 1.09
panel = face.buffer(-0.022).intersection(rect(-3, foot, 3, 5))
panel = panel.buffer(-0.17).buffer(0.17, quad_segs=10).union(panel.intersection(rect(-3, 2, 3, 5)))
red_band = panel.intersection(rect(-3, 1.185, 3, 1.485))

windows = [rounded(min(q * .73, q * 1.44), 2.005, max(q * .73, q * 1.44), 3.335, .075) for q in (-1, 1)]
glass = T.sh.unary_union(windows)
heads = [Point(q * y, 1.335).buffer(r, quad_segs=12) for q in (-1, 1) for y, r in ((1.165, .088), (1.345, .066))]
holes = T.sh.unary_union(heads)
top_lamp = Point(0, 3.555).buffer(.088, quad_segs=12)
mark = T.roundel(0, 1.335, .235)

skin(N, frame, face.difference(panel), X)
skin(N, mask, panel.difference(T.sh.unary_union([red_band, glass, top_lamp])), X)
skin(N, band, red_band.difference(holes).difference(mark), X)
skin(N, white, mark, X)
# the joint between the mask and its surround, and the door's
skin(N, shut, panel.exterior.buffer(.005), X, .0015)
door = rounded(-.585, 1.03, .585, 3.405, .05)
part('05_Emergency_door')
skin(N, shut, door.exterior.buffer(.007).intersection(panel), X, .002)
for z in (1.62, 2.45, 3.22):
    box(dark, (X(.60, z) - .006, .607, z), .018, .034, .15, .008, 2)
box(steel2, (X(-.5, 2.0) - .010, -.49, 2.02), .020, .035, .17, .008, 2)

part('07_Windscreens')
for q, w in zip((-1, 1), windows):
    inner = w.buffer(-.030)
    skin(N, rub, w.difference(inner), X, .004)
    skin(N, tint, inner.intersection(rect(-3, 1, 3, 2.98)), X, -.010)
    skin(N, dark, inner.intersection(rect(-3, 2.98, 3, 5)), X, -.008)       # the displays, across the glass's top
    skin(N, screen, rounded(q * 1.085 - .285, 3.035, q * 1.085 + .285, 3.270, .012), X, -.005)
part('04_Displays')
OUT = (-1, 0, 0)
textmesh(amber, '觀塘', lambda y, z: (X(-1.085 + y, 3.152 + z) + .002, -1.085 + y, 3.152 + z), .34, .165, OUT)
for i, ch in enumerate('001'):
    c = 1.085 + (i - 1) * .145
    textmesh(amber, ch, lambda y, z, c=c: (X(c + y, 3.152 + z) + .002, c + y, 3.152 + z), .092 if ch == '0' else .072, .155, OUT)

part('02_Lanterns')
for q in (-1, 1):
    for y, r, m in ((1.165, .088, lamp), (1.345, .066, red)):
        s = X(q * y, 1.335)
        disc(rub, (s + .02, q * y, 1.335), 0, r, .044, 40, 1, .006)
        disc(chrome, (s + .004, q * y, 1.335), 0, r - .012, .020, 40, 1, .004)
        disc(m, (s - .004, q * y, 1.335), 0, r - .022, .018, 40, 1, .006)
s = X(0, 3.555)
disc(dark, (s + .035, 0, 3.555), 0, .088, .085, 40, 1, .008)
disc(chrome, (s - .004, 0, 3.555), 0, .070, .014, 40, 1, .004)
disc(lamp, (s - .010, 0, 3.555), 0, .060, .014, 40, 1, .005)

# under the apron: the dark beam, and the lamp clusters at its ends
part('08_Lower_beam')
box(black, (.52, 0, .93), .50, 2.96, .16, .04, 2, .012)
for q in (-1, 1):
    box(black, (.40, q * 1.02, .725), .50, .90, .27, .05, 0, .018)
    for y, m, k in ((.86, lamp, 1), (1.12, red, 1)):
        box(chrome, (.148, q * y, .735), .020, .225, .125, .040, 0, .004)
        box(m, (.139, q * y, .735), .016, .200, .100, .034, 0, .004)
    rod(steel2, (.16, q * .62, .62), (.16, q * 1.42, .62), .016)
rod(steel, (X(0, 1.0) - .02, -.60, 1.055), (X(0, 1.0) - .02, .60, 1.055), .016)

part('03_Wipers')
for q in (-1, 1):
    f = lambda y, z, d: (X(q * y, z) - d, q * y, z)
    disc(dark, f(1.27, 1.90, .010), 0, .030, .050, 16)
    tube(black, [f(1.27, 1.90, .04), f(1.16, 2.18, .055), f(1.02, 2.56, .055)], .011)
    rod(rub, f(1.12, 2.14, .026), f(.92, 2.90, .030), .013)

T.finish(N, root, L)
for k, v in (('design', 'mtrain'), ('livery', LIVERY), ('body', 'A01A by Norton'), ('height_m', 3.91)):
    root[k] = v
if LIVERY == 'grey':
    T.grey_model((mask,))
T.output(HERE, 'mtrain_cab', LIVERY, L, 3.91)
