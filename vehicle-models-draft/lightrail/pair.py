"""A pair back to back: the car with doors on the left leading, the one with doors on the right behind it, turned round.

  python pair.py <design> <livery> <out dir>      -> pair_doors.png (the platform side), pair_far.png, pair_angle.png
"""
import sys
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import lrv_body as R                                                       # noqa: E402
import vehicle_kit as K                                                    # noqa: E402

design, livery, out = sys.argv[1:4]
PITCH = 20.2                                                               # from one car's middle to the other's, coupled
bpy.ops.wm.read_factory_settings(use_empty=True)
for hand, sx, turn in (('', 1, 0), ('_R', -1, 3.14159265)):
    path = HERE / 'out' / livery / f'lrv_{design}{hand}.blend'
    with bpy.data.libraries.load(str(path)) as (src, dst):
        dst.objects = [o for o in src.objects]
    new = [o for o in dst.objects if o]
    for o in new:
        bpy.context.scene.collection.objects.link(o)
    root = next(o for o in new if o.parent is None)
    root.location.x, root.rotation_euler.z = sx * PITCH / 2, turn
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.samples, sc.cycles.use_denoising = 16, True
sc.view_settings.view_transform = 'Standard'
w = bpy.data.worlds.new('Sky')
sc.world, w.use_nodes = w, True
w.node_tree.nodes['Background'].inputs[0].default_value = (.90, .93, .97, 1)
w.node_tree.nodes['Background'].inputs[1].default_value = .42
L = 2 * PITCH
K.stage(L, K.material('Ground', (.62, .63, .65), rough=.9))
Path(out).mkdir(parents=True, exist_ok=True)
for n, v in {'pair_doors': ((0, 1, 0), L * 1.04, (0, 0, 2.98), (2400, 400)), 'pair_far': ((0, -1, 0), L * 1.04, (0, 0, 2.98), (2400, 400)),
             'pair_angle': ((.62, 1, .42), L * 1.75, (0, 0, 2.0), (2400, 900), 62)}.items():
    K.shoot(f'{out}/{n}.png', *v)
