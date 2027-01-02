"""The lorry after dark, for approval: python night.py OUT_DIR LIVERY… [--samples N]. In the game the lamps are drawn by the traffic code at each picture's lamp positions, as on every other vehicle."""
import math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', 'kit')]
import bpy
import build_lorry as B
import vehicle_kit as K
from mathutils import Vector

n = int(sys.argv[sys.argv.index('--samples') + 1]) if '--samples' in sys.argv else 16
args = [a for k, a in enumerate(sys.argv[1:], 1) if not a.startswith('--') and sys.argv[k - 1] != '--samples']; out = args[0]


def glow(name, color, strength):
    b = bpy.data.materials[name].node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value = (*color, 1); b.inputs['Emission Strength'].default_value = strength


def spot(c, name, at, to, watts, color, size, kind='SPOT'):
    l = bpy.data.lights.new(name, kind); l.energy, l.color = watts, color
    if kind == 'SPOT': l.spot_size, l.spot_blend, l.shadow_soft_size = math.radians(size), .7, .06
    else: l.size = size
    o = bpy.data.objects.new(name, l); o.location = at; o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler(); c.objects.link(o)


for livery in args[1:]:
    K.reset_scene(n); C = bpy.data.collections.new('Car'); bpy.context.scene.collection.children.link(C); B.build(livery, C); c = K.stage(B.L, bpy.data.materials['Ground']); c.objects['Floor'].scale = (8, 8, 1)
    for o in c.objects:
        if o.type == 'LIGHT': o.data.energy *= .10; o.data.color = (.55, .68, 1.0)
    for w in bpy.data.worlds:
        for q in (w.node_tree.nodes if w.node_tree else []):
            if q.type == 'BACKGROUND': q.inputs['Strength'].default_value *= .10
    glow('Head lens', (1, .93, .78), 5); glow('Reflector', (1, .93, .78), 14); glow('Red lens', (1, .03, .015), 7); glow('Amber lens', (1, .36, .03), .9)
    for s in (-1, 1): spot(c, f'Head {s}', B.at(1.45, s * .85, .80), B.at(12, s * 1.1, -.15), 900, (1, .92, .78), 46)
    for x in (4, -9): spot(c, f'Street {x}', (x, -7.5, 9), (x, 0, 0), 620, (1, .74, .44), .6, 'AREA')
    V = {'front': ((1, -.85, .42), B.L * 1.5), 'rear': ((-1, .85, .42), B.L * 1.5)}
    os.makedirs(out, exist_ok=True)
    for v, (look, d) in V.items(): K.shoot(f'{out}/{livery}_{v}.png', look, B.L * 1.20, (0, 0, B.H * .40), (1100, 620))
