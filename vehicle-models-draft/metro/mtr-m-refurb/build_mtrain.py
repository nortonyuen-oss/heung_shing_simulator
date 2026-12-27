"""新版 M-Train: the Metro-Cammell car after its 1998-2001 refurbishment, on Norton's A01A body.

Its new glass-fibre front, read off photographs of the real train (heights from the old frame's openings, which it
kept): a dark mask over the two windscreens and the wide way out between them, a silver panel with the lamp over the
door, a red band with round ends and the MTR's mark on a red boss, a silver surround and apron, and at the foot a dark
slot each side with the headlamp and the tail lamp in it, over a silver lip. The middle car (--car mid) is his A01C
unchanged in shape.

The livery (--livery mtr): silver all over, as in the photographs: no line and no dark panels along the side.
"""
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
import train_kit as T                                                      # noqa: E402
from train_kit import Point, Polygon, rect, rounded, skin      # noqa: E402

LIVERY, CAR = T.arg('--livery', 'grey'), T.arg('--car', 'cab')
N = T.tools()
L = N['L']
box, rod, disc, tube, part, material, textmesh = (N[k] for k in ('box', 'rod', 'disc', 'tube', 'part', 'material', 'textmesh'))
rub, black, dark, steel, steel2, alloy, chrome, lamp, red, tint, shut, white, screen, trim, amber = (N[k] for k in (
    'rub', 'black', 'dark', 'steel', 'steel2', 'alloy', 'chrome', 'lamp', 'red', 'tint', 'shut', 'white', 'screen', 'trim', 'amber'))
cab = CAR == 'cab'
root = T.load_car(HERE.parent / f"mtr-a01/A01{'A' if cab else 'C'}_G02.glb", ('01_', '02_', '03_', '04_', '05_', '06_') if cab else ())
root.name = f"Heung Shing | M-Train refurbished • {'cab' if cab else 'pantograph'} car"

frame = material('Cab  |  silver surround', 'C9CDD0', .35, .30)
mask = material('Mask  |  cab dark grey', '3B3F45', .10, .32)
band = material('Cab  |  red band', 'C8203F', .10, .28)

boss = material('Cab  |  mark boss', 'B81A35', .15, .25)
led = material('Lens  |  display red', 'FF4A32', 0, .4)

def front():
    """The new cab front."""
    T.pull_back('20_Interior', lambda x, y, z: x > L / 2 - .45 and z > 3.3, .16)      # (the cab's ceiling came through the new corners)
    BACK, R = 0.80, 0.075
    W, Zr = N['W'], N['Z']

    def X(y, z):
        """How far back the front is: the old one's lean and dome, bowed a little towards the sides; the lip tucked in."""
        return N['inset'](max(z, 0.99)) * 0.96 + 0.11 * (max(0, abs(y) - 0.76) / 0.76) ** 2 + 0.05 * max(0, (0.62 - z) / 0.2) ** 2

    # the body's outline, the lip's corners rounder than the roof's
    half = [(W(z), z) for z in (0.42, 0.70, 0.95, 1.1, 1.28, 1.5, 1.72, 2.2, 2.7, 3.27)] + [(y, z) for y, z in N['arc'][::-1]]
    raw = Polygon(half + [(-y, z) for y, z in half[::-1][1:]])
    soft = lambda r: raw.buffer(-r, join_style='mitre').buffer(r, quad_segs=8)
    section = soft(.17).intersection(rect(-3, 0, 3, 1.2)).union(soft(.09).intersection(rect(-3, 1.2, 3, 5))).buffer(.0005)

    part('01_Cab_shell')
    dark_top = lambda y, z: mask if z > 3.3 and .80 < abs(y) < 1.41 else frame
    face = T.edge_round(N, dark_top, section, X, R, BACK, clip=lambda y, z: abs(y) < .70 and z < 1)
    face = face.difference(rect(-.68, 0, .68, 1.045))

    # the mask: over the whole face but its silver edges, up over the windscreens, not over the door
    edge = lambda q: [(q * (W(z) - .150), z) for z in (1.305, 1.5, 1.72, 2.2, 2.7, 3.27, 3.40)] + [(q * 1.41, 3.9)]
    panel = Polygon(edge(1) + edge(-1)[::-1])
    low = panel.buffer(-.20).buffer(.20, quad_segs=12).intersection(rect(-3, 0, 3, 2))
    panel = low.union(panel.intersection(rect(-3, 1.9, 3, 5))).intersection(face).difference(rect(-.80, 3.375, .80, 5))
    red_band = T.LineString([(-1.190, 1.530), (1.190, 1.530)]).buffer(.130, quad_segs=14)

    windows = [rounded(min(q * .800, q * 1.425), 2.010, max(q * .800, q * 1.425), 3.345, .030) for q in (-1, 1)]
    top_lamp = Point(0, 3.590).buffer(.100, quad_segs=12)
    slots = []
    for q in (-1, 1):
        a = Polygon([(q * y, z) for y, z in ((.68, .925), (1.43, .925), (1.43, .64), (.68, .64))])
        corner = a.buffer(-.13, join_style='mitre').buffer(.13, quad_segs=10)
        slots.append(corner.union(a.intersection(rect(-3, .79, 3, 1))).union(a.intersection(rect(-1.2, 0, 1.2, 1))))     # its outer lower corner round
    black_slots = T.sh.unary_union(slots)

    skin(N, frame, face.difference(panel).difference(T.sh.unary_union([top_lamp, black_slots])), X)
    skin(N, mask, panel.difference(T.sh.unary_union([red_band] + windows)), X)
    skin(N, band, red_band, X)
    skin(N, black, black_slots, X)
    # the joints: round the mask, the door's, the apron's over the lip
    joint = lambda line, w=.006, d=.002: skin(N, shut, line.buffer(w).intersection(face), X, d)
    joint(panel.exterior, .004)
    door = [T.LineString([(q * .755, 1.05), (q * .755, 3.375)]) for q in (-1, 1)]
    for l in door + [T.LineString([(-.80, 3.375), (.80, 3.375)])] + [T.LineString([(q * .80, 3.375), (q * .80, 3.9)]) for q in (-1, 1)]:
        joint(l, .007)
    for q in (-1, 1):
        joint(T.LineString([(q * 1.43, .925), (q * 1.60, .925)]), .006)
        # the pressed ledge across under the windscreen
        tube(mask, [(X(q * y, 1.700) - .004, q * y, 1.700 + .012 * (y - .8)) for y in (.80, 1.0, 1.2, 1.36)], .009)
        disc(black, (X(q * 1.32, 1.885) - .006, q * 1.32, 1.885), 0, .020, .024, 16)

    part('06_Roundel')
    at = lambda y, z: X(y, z)
    N['lathe'](boss, (at(0, 1.53) - .004, 0, 1.530), 0, [(0.004, .116), (-.004, .112), (-.012, .080), (-.015, .0005)], 40)
    skin(N, white, T.roundel(0, 1.530, .150), lambda y, z: X(0, 1.53), .0215)

    part('07_Windscreens')
    for q, w in zip((-1, 1), windows):
        inner = w.buffer(-.026)
        skin(N, rub, w.difference(inner), X, .005)
        skin(N, tint, inner.intersection(rect(-3, 1, 3, 3.062)), X, -.008)
        skin(N, rub, inner.intersection(rect(-3, 3.062, 3, 3.092)), X, .003)
        skin(N, screen, inner.intersection(rect(-3, 3.092, 3, 5)), X, -.006)
    part('04_Displays')
    OUT = (-1, 0, 0)
    textmesh(led, '觀塘', lambda y, z: (X(-1.112 + y, 3.203 + z) + .003, -1.112 + y, 3.203 + z), .34, .150, OUT)
    for i, ch in enumerate('001'):
        c = 1.112 + (i - 1) * .145
        textmesh(amber, ch, lambda y, z, c=c: (X(c + y, 3.203 + z) + .003, c + y, 3.203 + z), .092 if ch == '0' else .072, .150, OUT)

    part('02_Lanterns')
    s = X(0, 3.590)
    disc(trim, (s + .035, 0, 3.590), 0, .100, .085, 40, 1, .008)
    disc(chrome, (s - .006, 0, 3.590), 0, .086, .014, 40, 1, .004)
    disc(lamp, (s - .012, 0, 3.590), 0, .074, .014, 40, 1, .005)
    for q in (-1, 1):
        for y, w, m in ((.785, .165, lamp), (.985, .125, red)):
            f = X(q * y, .72)
            box(chrome, (f - .003, q * y, .725), .012, w + .018, .128, .012, 0, .003)
            box(m, (f - .009, q * y, .725), .012, w, .110, .010, 0, .004)

    # under the door: the hinge bar and what shows behind it
    part('08_Lower_beam')
    box(black, (.62, 0, .80), .40, 1.50, .46, .03, 2)
    box(dark, (.10, 0, .985), .10, 1.34, .075, .02, 0, .010)
    rod(steel2, (.055, -.60, 1.030), (.055, .60, 1.030), .014)
    for q in (-1, 1):
        box(steel2, (.045, q * .33, 1.020), .050, .20, .050, .012, 0, .006)

    part('03_Wipers')
    for q in (-1, 1):
        f = lambda y, z, d: (X(q * y, z) - d, q * y, z)
        disc(dark, f(1.170, 1.870, .012), 0, .028, .050, 16)
        for o in (0, .035):
            rod(black, f(1.170 - o, 1.870, .045), f(.900 - o * .4, 2.440, .052), .010, 8)
        rod(rub, f(.862, 2.120, .024), f(.862, 2.950, .024), .013)
        disc(dark, f(.885, 2.450, .050), 0, .020, .040, 12)


def livery():
    T.tint_material('Enamel  |  warm white', 'C6CCD2', .40, .34)
    T.tint_material('Roof  |  aluminium', '9A9896', .40, .45)


if cab:
    front()
T.finish(N, root, L)
for k, v in (('design', 'mtrain'), ('livery', LIVERY), ('body', f"A01{'A' if cab else 'C'} by Norton"), ('length_m', L)):
    root[k] = v
if LIVERY == 'grey':
    T.grey_model((mask,))
else:
    livery()
T.output(HERE, f'mtrain_{CAR}', LIVERY, L, 3.91 if cab else 4.2)
