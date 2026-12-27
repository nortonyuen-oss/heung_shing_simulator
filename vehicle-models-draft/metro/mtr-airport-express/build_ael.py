"""Airport Express (Adtranz/CAF 1997): the cab car (--car cab) and the pantograph car (--car mid).

The front is the one it shares with the Tung Chung line train (lantau_cab.py). The side - the two doors, the windows,
the dark band, the teal and cream and the white fan, the skirts, the bogies - is measured straight off a side-on
photographs of trains passing, scaled by the car's published length (24.6 / 22.5 m) and height (3.7 m).

  python build_ael.py --livery grey|mtr --car cab|mid [--only front,...] [--no-render]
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
import lantau_cab as F                                                     # noqa: E402
from shapely.geometry import Polygon                                       # noqa: E402

LIVERY, CAR = T.arg('--livery', 'grey'), T.arg('--car', 'cab')
cab = CAR == 'cab'
m = N['material']
shell = m('Cab  |  airport blue', '0F55B8', .35, .24)
bar = m('Cab  |  crimson', 'C41E36', .10, .26)
roof = m('Paint  |  roof grey', '6F6B66', .20, .50)
band = m('Paint  |  window band', '3E4249', .25, .28)
teal = m('Paint  |  teal', '0B8C86', .20, .30)
cream = m('Paint  |  cream', 'C9C5B4', .20, .36)
fan = m('Paint  |  fan white', 'EFECDD', .10, .34)
cyan = m('Glass  |  blue green', '5A9FAB', .10, .10)

L = 24.60 if cab else 22.50
D = 9.35                                                 # between the two doors
doors = [L - 6.05 - D, L - 6.05] if cab else [(L - D) / 2, (L + D) / 2]
PZ = (2.10, 2.94)
glass = [(d + .02, d + 1.23) for d in (11.0 - 9.20 + doors[0] + 1.52 * i for i in range(4))]         # four between the doors
back = lambda d: [(d + 1.95, d + 3.20), (d + 3.49, d + 4.74), (d + 5.03, min(d + 6.28, L - .24))]
glass += back(doors[1])
glass += [(3.15, 4.35), (4.65, 5.85), (6.13, 7.36)] if cab else [(L - b, L - a) for a, b in back(doors[1])]
low, mid, high = 1.61, 1.85, (2.05, 3.02)
if cab:
    wide = lambda pts, z: Polygon(C.curve(pts) + [(99, z), (99, 0), (pts[0][0], 0)])
    teal_area = wide([(4.07, 0.0), (4.17, .81), (4.75, 1.26), (5.24, 1.56), (5.79, 1.76), (6.34, 1.85)], mid)
    cream_area = wide([(5.75, 0.0), (5.84, .81), (6.19, 1.03), (6.68, 1.34), (6.95, 1.50), (7.20, 1.61)], low)
    rays = [((5.10, 1.60), (5.04, 1.50), (6.80, 1.42), (7.17, 1.60)), ((5.07, 1.487), (4.99, 1.45), (6.38, 1.185), (6.64, 1.35)),
            ((4.95, 1.42), (4.92, 1.38), (5.89, .87), (6.10, 1.02)), ((4.89, 1.353), (4.79, 1.31), (5.51, .80), (5.80, .80))]
    white = T.sh.unary_union([Polygon(r) for r in rays] + [Polygon([(4.30, 1.61), (5.05, 1.61), (4.66, 1.40)])]).buffer(0)
    spec_bands = [(white, fan), (cream_area, cream), (teal_area, teal), (T.rounded(2.98, high[0], 40, high[1], .06), band)]
else:
    spec_bands = [(T.sh.geometry.box(-1, 0, 40, low), cream), (T.sh.geometry.box(-1, low, 40, mid), teal), (T.sh.geometry.box(-1, high[0], 40, high[1]), band)]
spec = dict(L=L, cab=cab, x0=F.BACK if cab else 0, sole=.81, widths=F.WIDTHS, arc=F.ARC, doors=doors, door_half=.74, door_z=(1.12, 3.34), door_d=-.012, way_w=.010,
            door_pane=.34, door_shift=.17, pane_z=PZ, door_r=.05, pane_r=.06, panes=[(a, b, *PZ) for a, b in glass], door_lines=False,
            crew=None, saloon=(2.95 if cab else .10, L - .10), desk=1.75, bands=spec_bands,
            bogies=[5.45, L - 2.55] if cab else [2.75, L - 2.75],
            boxes=[[L / 2 + d, w] for d, w in ((-4.2, 1.8), (-2.0, 2.1), (.2, 1.9), (2.4, 2.1), (4.6, 1.7))],
            coolers=[(6.6, 4.2), (L - 5.2, 4.2)], hump=(1.12, .06), hump_m=roof, ribs=(1.02, 1.16),
            roof_paint=[(0, 6, roof)], drip=-1, pantograph=None if cab else (11.2, 3.66, 1.05, 1), coupler_cab=not cab,
            skirts=[(7.45, L - 4.5, .42, cream), (2.82, 3.62, .42, shell)] if cab else [(4.7, L - 4.7, .42, cream)])
B.build(N, spec)
if cab:
    F.front(N, spec, dict(shell=shell, roof=roof, bar=bar, pane=cyan))
root = bpy.data.objects.new(f'Airport Express {CAR}', None)
bpy.context.scene.collection.objects.link(root)
T.finish(N, root, L)
for k, v in (('design', 'ael'), ('livery', LIVERY), ('length_m', L), ('width_m', 3.096), ('height_m', 3.7)):
    root[k] = v
if LIVERY == 'grey':
    T.grey_model(('Mask  |  windscreen black',), {bar: .16, 'Cab  |  mark boss': .10, band: .14, teal: .30, cream: .56, fan: .62, roof: .26})
else:
    T.tint_material(N['body'], '0F55B8', .35, .24)
T.output(HERE, f'ael_{CAR}', LIVERY, L, 3.8 if cab else 4.6)
