"""Tung Chung line train (Adtranz/CAF 1998): the cab car (--car cab) and the pantograph car (--car mid).

The front is the one it shares with the Airport Express (lantau_cab.py). The doors' (five, at an even 4.5 m) and
windows' places, the cream and the red line and where they sweep down behind the cab are worked out from the
perspective of a photograph from the footpath at Tung Chung; the lengths (24.6 / 22.5 m), width (3.096 m) and height
(3.7 m) are published. The roof and the underframe are estimates.

  python build_tcl.py --livery grey|mtr --car cab|mid [--only front,...] [--no-render]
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
from shapely.geometry import Polygon, box as rect                          # noqa: E402

LIVERY, CAR = T.arg('--livery', 'grey'), T.arg('--car', 'cab')
cab = CAR == 'cab'
m = N['material']
shell = m('Cab  |  slate silver', '7C828B', .45, .28)
bar = m('Cab  |  crimson', 'C41E36', .10, .26)
roof = m('Paint  |  roof grey', '615D5A', .20, .50)
cream = m('Paint  |  cream', 'CFCBB9', .20, .36)
line = m('Paint  |  crimson line', 'C22A3C', .12, .30)
cyan = m('Glass  |  blue green', '5A9FAB', .10, .10)

L = 24.60 if cab else 22.50
P = 4.50
doors = [L - P / 2 - P * k for k in (4, 3, 2, 1, 0)]
if cab:
    low = [(5.55, 0.0), (5.66, .81), (6.02, 1.22), (6.40, 1.52), (6.85, 1.74), (7.40, 1.82)]
    area = lambda pts, z: Polygon(C.curve(pts) + [(99, z), (99, 0), (pts[0][0], 0)])
    bands = [(area(low, 1.82), cream), (Polygon([(7.05, 1.80), (7.30, 1.88), (7.75, 1.93), (99, 1.93), (99, 1.80)]), line)]
else:
    bands = [(rect(-1, 0, 40, 1.82), cream), (rect(-1, 1.82, 40, 1.93), line)]
PZ = (2.20, 3.08)
spec = dict(L=L, cab=cab, x0=F.BACK if cab else 0, sole=.81, widths=F.WIDTHS, arc=F.ARC, doors=doors, door_half=.86, door_z=(1.12, 3.34), door_d=-.012, way_w=.010,
            door_pane=.38, pane_z=PZ, door_r=.09, pane_r=.09, panes=[(x - P / 2 - .74, x - P / 2 + .74, *PZ) for x in doors[1:]], sash=2.80, door_lines=False,
            crew=None, saloon=(2.95 if cab else .10, L - .10), desk=1.75, bands=bands,
            bogies=[5.10, L - 2.65] if cab else [2.75, L - 2.75],
            boxes=[[L / 2 + d, w] for d, w in ((-4.2, 1.8), (-2.0, 2.1), (.2, 1.9), (2.4, 2.1), (4.6, 1.7))],
            coolers=[(6.6, 4.2), (L - 5.2, 4.2)], hump=(1.12, .06), hump_m=roof, ribs=(1.02, 1.16),
            roof_paint=[(0, 6, roof)], drip=-1, pantograph=None if cab else (11.2, 3.66, 1.05, 1), coupler_cab=not cab,
            skirts=[(7.1, L - 4.6, .42, cream), (2.82, 3.25, .42, shell)] if cab else [(4.7, L - 4.7, .42, cream)])
B.build(N, spec)
if cab:
    F.front(N, spec, dict(shell=shell, roof=roof, bar=bar, pane=cyan))
root = bpy.data.objects.new(f'Tung Chung line {CAR}', None)
bpy.context.scene.collection.objects.link(root)
T.finish(N, root, L)
for k, v in (('design', 'tcl'), ('livery', LIVERY), ('length_m', L), ('width_m', 3.096), ('height_m', 3.7)):
    root[k] = v
if LIVERY == 'grey':
    T.grey_model(('Mask  |  windscreen black',), {bar: .16, 'Cab  |  mark boss': .10, line: .16, cream: .60, roof: .26})
else:
    T.tint_material(N['body'], '7C828B', .45, .28)
T.output(HERE, f'tcl_{CAR}', LIVERY, L, 3.8 if cab else 4.6)
