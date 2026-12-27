"""Q-Train (青島四方 2022, 觀塘綫、將軍澳綫): the cab car (--car cab) and the pantograph car (--car mid).

The front is read off a head-on photograph of set 188 at its depot, scaled by the car's width; how far it leans, the
crew door and the dark panels off a photograph of A754 in the shed. The doors' and windows' places are worked out from
the perspective of a photograph taken from above (five doors at an even pitch, 4.51 m: one pitch all along the train).
The lengths (24.6 / 22.55 m) and height (3.7 m) are published. The far side of the roof and the underframe's boxes
are estimates.

  python build_qtrain.py --livery grey|mtr --car cab|mid [--only front,...] [--no-render]
"""
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
import train_kit as T                                                      # noqa: E402
import bpy                                                                 # noqa: E402
N = T.tools()
import car_body as B                                                       # noqa: E402
import smile_cab as F                                                      # noqa: E402
from shapely.geometry import box as rect                                   # noqa: E402

LIVERY, CAR = T.arg('--livery', 'grey'), T.arg('--car', 'cab')
cab = CAR == 'cab'
m = N['paints'] = F.paints(N)

L = 24.60 if cab else 22.55
P = 4.51
last = 2.255
doors = [L - last - P * k for k in (4, 3, 2, 1, 0)]
PZ, DW, GAP = (1.95, 2.85), .80, .42
widths = [[.84, 1.545], [1.00, 1.580], [1.30, 1.600], [1.70, 1.600], [2.20, 1.585], [3.16, 1.500], [3.24, 1.492]]
arc = [[0, 3.700], [.30, 3.692], [.65, 3.662], [.95, 3.612], [1.15, 3.560], [1.30, 3.500], [1.40, 3.430], [1.460, 3.345], [1.492, 3.240]]
spec = dict(L=L, cab=cab, x0=1.00 if cab else 0, sole=.84, widths=widths, arc=arc, doors=doors, door_half=DW, door_z=(1.10, 3.12), door_d=.030,
            door_pane=.40, pane_z=PZ, door_r=.13, pane_r=.09, panes=[(x - P / 2 - .73, x - P / 2 + .73, *PZ) for x in doors[1:]], sash=2.52,
            crew=(1.66, 2.48) if cab else None, crew_top=3.16, crew_rails=False, crew_pane_r=.17, saloon=(3.10 if cab else .10, L - .10), desk=.95,
            bogies=[3.45, L - 3.5] if cab else [3.5, L - 3.5],
            boxes=[[L / 2 + d, w] for d, w in ((-4.3, 1.7), (-2.2, 2.1), (0, 1.9), (2.2, 2.1), (4.3, 1.7))],
            coolers=[(5.2, 3.5), (L - 5.6, 3.5)], hump=(1.22, .10), hump_m=N['steel2'], ribs=[.08 + .11 * i for i in range(12)],
            roof_paint=[(5, 7, m['red'])], drip=-1, fascia=(3.13, 3.235, .045, N['body']), fascia_from=1.05 if cab else 0,
            pantograph=None if cab else (11.3, 3.66, 1.05, 1), door_lines=False,
            vents=[(2.56, 3.02, 1.34, 1.92, 14)] if cab else [])
dark, leaves = B.blocks(spec, 1.10 if cab else .42, GAP, 1.28, 2.99, .16)
leaves = leaves.union(T.sh.unary_union([rect(x - DW, 2.6, x + DW, 3.2) for x in doors]))
spec['bands'] = [(leaves, m['leaf']), (dark, m['panel'])]
spec['marks'] = [('A754' if cab else 'B754', doors[1] - P / 2 - .30, 1.58, .085, N['white'])] + ([('@', 1.36, 2.28, .17, m['boss'])] if cab else [])
if cab:
    spec['decals'] = [(T.rounded(2.60, 1.13, 2.76, 1.29, .015), m['band'], .003), (T.rounded(2.63, 1.15, 2.73, 1.27, .01), N['black'], .004)]

low = dict(
    lean=[(.36, .12), (.70, .03), (1.0, 0), (1.4, .02), (1.9, .09), (2.4, .19), (2.9, .33), (3.2, .45), (3.42, .58), (3.58, .72), (3.66, .84), (3.70, .96)], bow=.40, R=.18,
    foot=[(1.34, .38), (1.46, .46), (1.50, .62)], way=[(-.78, .90), (.78, .90), (.96, .30), (.96, .0), (-.96, .0), (-.96, .30)],
    red_z=(3.29, 3.47), skirt_z=.83, cap_z=3.42,
    outer=[(0, 1.165), (.40, 1.195), (.70, 1.262), (1.02, 1.395), (1.24, 1.590), (1.375, 1.860), (1.425, 2.250), (1.410, 2.700), (1.360, 3.050), (1.320, 3.300), (1.300, 3.50), (1.29, 3.9)],
    inner=[(0, 1.312), (.40, 1.335), (.70, 1.392), (.98, 1.500), (1.17, 1.670), (1.295, 1.900), (1.350, 2.250), (1.350, 2.700), (1.318, 3.050), (1.292, 3.300), (1.280, 3.50), (1.27, 3.9)],
    door=(.685, .605, .92, 3.41), groove=1.035, screen=(.755, 1.285, 2.12, 2.985), flare=-.03, pane=(.35, 2.32, 3.03), pane_trim=(.44, 2.04, 3.12),
    signs=[(-1, [(.70, 3.075), (1.245, 3.075), (1.215, 3.235), (.70, 3.285)]), (1, [(.70, 3.075), (1.245, 3.075), (1.215, 3.235), (.70, 3.285)])],
    lamp=[(1.25, 1.765), (1.05, 1.72), (.86, 1.645), (.77, 1.55), (.735, 1.42), (1.3, 1.42)], bulb=(.885, 1.545, .062),
    bows=(.735, 1.88), bow_w=.050, top_lamp=(.29, 3.495, 3.545), badge=(1.555, .145), dest=('調景嶺', -.975, 3.165, .115), set=('188', .975, 3.165, .125, .125),
    ribs=(1.02, 1.38, .72, .97), wipers=(-1, 1), wiper=((1.06, 1.96), (.80, 2.58), (.775, 2.18, 2.96)), number=None)

B.build(N, spec)
if cab:
    F.front(N, spec, low)
root = bpy.data.objects.new(f'Q-Train {CAR}', None)
bpy.context.scene.collection.objects.link(root)
T.finish(N, root, L)
for k, v in (('design', 'qtrain'), ('livery', LIVERY), ('length_m', L), ('width_m', 3.2), ('height_m', 3.7)):
    root[k] = v
if LIVERY == 'grey':
    T.grey_model((m['mask'], m['cap']), {m['band']: .16, m['red']: .16, m['boss']: .10, m['skirt']: .16, m['panel']: .14, m['leaf']: .07, m['bright']: .4, m['tail']: .1})
else:
    T.tint_material(N['body'], 'C0C4C8', .35, .30)
    T.tint_material(N['roof'], 'A3A4A3', .40, .45)
T.output(HERE, f'qtrain_{CAR}', LIVERY, L, 3.9 if cab else 4.6)
