"""S-Train (長春 2016, 南港島綫, no driver): the end car with its pantograph (--car cab) and the middle car (--car mid).

The front is read off photographs of set 6 on the viaduct and of the train in its depot, scaled by the car's width;
the doors' and windows' places are worked out from the perspective of a photograph from the bridge over the bay (five
doors at an even pitch, 4.32 m), and so is the tall window beside the front seats: there is no cab and no cab door.
The lengths (22.77 / 21.6 m) and height (3.7 m) are published. The roof and the underframe's boxes are estimates.

  python build_strain.py --livery grey|mtr --car cab|mid [--only front,...] [--no-render]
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

LIVERY, CAR = T.arg('--livery', 'grey'), T.arg('--car', 'cab')
cab = CAR == 'cab'
m = N['paints'] = F.paints(N)

L = 22.77 if cab else 21.60
P = 4.32
doors = [L - P / 2 - P * k for k in (4, 3, 2, 1, 0)]
PZ, DW, GAP = (1.96, 2.86), .75, .40
widths = [[.84, 1.500], [1.00, 1.535], [1.30, 1.555], [1.70, 1.555], [2.20, 1.545], [3.12, 1.470], [3.20, 1.462]]
arc = [[0, 3.700], [.30, 3.692], [.65, 3.662], [.95, 3.612], [1.15, 3.558], [1.29, 3.495], [1.375, 3.430], [1.435, 3.330], [1.462, 3.200]]
panes = [(x - P / 2 - .66, x - P / 2 + .66, *PZ) for x in doors[1:]]
spec = dict(L=L, cab=cab, x0=.86 if cab else 0, sole=.84, widths=widths, arc=arc, doors=doors, door_half=DW, door_z=(1.10, 3.12), door_d=.030,
            door_pane=.36, pane_z=PZ, door_r=.13, pane_r=.09, panes=panes + ([(1.36, 1.80, 1.93, 3.00, .16)] if cab else []), sash=2.53, sash_for=lambda p: p.area > .8,
            crew=None, driverless=True, saloon=(.95 if cab else .10, L - .10),
            bogies=[3.45, L - 3.45], boxes=[[L / 2 + d, w] for d, w in ((-4.0, 1.7), (-1.95, 2.0), (.1, 1.8), (2.1, 1.9), (4.0, 1.6))],
            coolers=[(4.9, 3.3), (L - 5.4, 3.3)], hump=(1.20, .10), hump_m=N['steel2'], ribs=[.08 + .11 * i for i in range(12)],
            roof_paint=[(6, 8, m['red'], 1.72, 1.52, N['body']) if cab else (6, 8, m['red'])], drip=-1,
            pantograph=(11.4, 3.66, 1.05, 1) if cab else None, door_lines=False)
dark, leaves = B.blocks(spec, 2.02 if cab else .40, GAP, 1.58, 3.13, .13)
spec['bands'] = [(leaves, m['leaf']), (dark, m['panel'])]
spec['marks'] = [('A502' if cab else 'B502', doors[1] - P / 2 - .30, 1.76, .085, N['white'])] + ([('@', 1.06, 2.50, .17, m['boss'])] if cab else [])
if cab:
    spec['decals'] = [(T.rounded(1.62, 1.30, 1.80, 1.48, .015), m['band'], .003), (T.rounded(1.65, 1.32, 1.77, 1.46, .01), N['black'], .004)]

face = dict(
    lean=[(.28, .13), (.60, .05), (.95, 0), (1.3, .01), (1.8, .07), (2.3, .16), (2.8, .28), (3.1, .38), (3.32, .48), (3.50, .60), (3.62, .73), (3.70, .84)], bow=.30, R=.17,
    foot=[(1.20, .30), (1.36, .42), (1.45, .62)], way=[(-.66, .885), (.66, .885), (.80, .28), (.80, .0), (-.80, .0), (-.80, .28)],
    red_z=(3.34, 3.455), skirt_z=.75, skirt_m=m['frame'], cap_z=3.30,
    outer=[(0, 1.055), (.35, 1.075), (.62, 1.120), (.92, 1.235), (1.15, 1.425), (1.305, 1.690), (1.372, 2.050), (1.365, 2.500), (1.318, 2.950), (1.275, 3.250), (1.262, 3.50), (1.25, 3.9)],
    inner=[(0, 1.240), (.35, 1.252), (.62, 1.290), (.88, 1.388), (1.08, 1.545), (1.222, 1.770), (1.295, 2.080), (1.308, 2.500), (1.280, 2.950), (1.250, 3.250), (1.244, 3.50), (1.232, 3.9)],
    door=(.60, .565, .895, 3.28), groove=1.005, screen=(.665, 1.225, 1.945, 2.930), flare=-.035, pane=(.335, 2.19, 2.87), pane_trim=(.42, 2.11, 2.955),
    signs=[(1, [(.72, 3.035), (1.10, 3.035), (1.10, 3.190), (.72, 3.190)])], eye=(-1.125, 3.045, .050),
    lamp=[(.665, 1.605), (1.10, 1.605), (1.16, 1.63), (1.16, 1.2), (.665, 1.2)], bulb=(.765, 1.505, .058), bowl=N['dark'],
    spots=[(.87 + .045 * i + .022 * (j % 2), 1.565 - .038 * j) for j in range(4) for i in range(5 - j)],
    bows=(.665, 1.72), bow_w=.036, top_lamp=(.17, 3.415, 3.455), badge=(1.390, .122), set=('006', .91, 3.112, .105, .110),
    wipers=(-1,), wiper=((.88, 1.80), (.70, 2.36), (.685, 2.02, 2.80)))

B.build(N, spec)
if cab:
    N['part']('24_Front_consoles')                       # no driver: white cupboards under the side windscreens
    for q in (-1, 1):
        N['box'](N['white'], (.98, q * .98, 1.66), .44, .74, 1.14, .05, 2, .02)
    F.front(N, spec, face)
root = bpy.data.objects.new(f'S-Train {CAR}', None)
bpy.context.scene.collection.objects.link(root)
T.finish(N, root, L)
for k, v in (('design', 'strain'), ('livery', LIVERY), ('length_m', L), ('width_m', 3.11), ('height_m', 3.7)):
    root[k] = v
if LIVERY == 'grey':
    T.grey_model((m['mask'], m['cap']), {m['band']: .16, m['red']: .16, m['boss']: .10, m['skirt']: .16, m['panel']: .14, m['leaf']: .07, m['bright']: .4, m['tail']: .1})
else:
    T.tint_material(N['body'], 'C0C4C8', .35, .30)
    T.tint_material(N['roof'], '9C9D9C', .40, .45)
T.output(HERE, f'strain_{CAR}', LIVERY, L, 4.6 if cab else 3.9)
