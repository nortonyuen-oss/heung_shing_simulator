"""The metro cars made as true-scale 3D models (vehicle-models-draft/metro/) -> the eight views the
game's pictures are cut from. The camera, its scale (640 px a view, 16 px across a metre along a map
axis, the car's middle on the rails in the picture's middle) and the sun's angle are
ael_car_sprites.py's; metro_glb_game_art.py makes the game's pictures from them.

With --mask the same views flat: the saloon's window glass red (what is lit at night), the two
headlamps green; everything else black. The driver's windows stay dark, and the MTR car's single lamp
over the cab is left out: the game has room for two.

The model files are not changed; the pantograph car keeps its pantograph up.

  python scripts/blender/metro_glb_sprites.py <car> <out dir> [--mask] [--samples N] [--dirs SE,SW]
  (bpy as a module, or: blender -b -P scripts/blender/metro_glb_sprites.py -- <car> <out dir> ...)
"""
import math
import os
import sys
from pathlib import Path

import bpy

ROOT = Path(__file__).resolve().parents[2]
MODELS = ROOT / 'vehicle-models-draft/metro'
# each car's model, and how far forward (m from its middle) the saloon's windows go
CARS = {
    'm_cab': ('mtr-a01/A01A_G02.glb', 9.6), 'm_mid': ('mtr-a01/A01C_G02.glb', 99),
    'mtrain_cab': ('mtr-m-refurb/out/mtr/mtrain_cab.glb', 9.6), 'mtrain_mid': ('mtr-m-refurb/out/mtr/mtrain_mid.glb', 99),
    'ctrain_cab': ('mtr-c-train/out/mtr/ctrain_cab.glb', 9.5), 'ctrain_mid': ('mtr-c-train/out/mtr/ctrain_mid.glb', 99),
    'rtrain_cab': ('mtr-r-train/out/mtr/rtrain_cab.glb', 9.6), 'rtrain_mid': ('mtr-r-train/out/mtr/rtrain_mid.glb', 99),
    'qtrain_cab': ('mtr-q-train/out/mtr/qtrain_cab.glb', 9.3), 'qtrain_mid': ('mtr-q-train/out/mtr/qtrain_mid.glb', 99),
    'strain_cab': ('mtr-s-train/out/mtr/strain_cab.glb', 99), 'strain_mid': ('mtr-s-train/out/mtr/strain_mid.glb', 99),
    'ktrain_cab': ('mtr-k-train/out/mtr/ktrain_cab.glb', 9.7), 'ktrain_mid': ('mtr-k-train/out/mtr/ktrain_mid.glb', 99),
    'tcl_cab': ('mtr-tung-chung/out/mtr/tcl_cab.glb', 9.3), 'tcl_mid': ('mtr-tung-chung/out/mtr/tcl_mid.glb', 99),
    'ael_cab': ('mtr-airport-express/out/mtr/ael_cab.glb', 9.6), 'ael_mid': ('mtr-airport-express/out/mtr/ael_mid.glb', 99),
    'sp1900_cab': ('mtr-sp1900/out/mtr/sp1900_cab.glb', 9.45), 'sp1900_mid': ('mtr-sp1900/out/mtr/sp1900_mid.glb', 99),
    'disney_cab': ('mtr-disney/out/mtr/disney_cab.glb', 9.4), 'disney_mid': ('mtr-disney/out/mtr/disney_mid.glb', 99),
    'k_cab': ('kcr-e44/KCR144_Y01.glb', 9.9), 'k_mid': ('kcr-e44/KCR244_Y01.glb', 99),
}
RES, PX_PER_M = 640, 16.0 / math.cos(math.radians(45))
ELEVATION, AZIMUTH = math.radians(30), math.radians(45)
DIRECTIONS = {'N': 180, 'NE': 135, 'E': 90, 'SE': 45, 'S': 0, 'SW': -45, 'W': -90, 'NW': -135}

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
opt = lambda name, default: argv[argv.index(name) + 1] if name in argv else default
CAR, OUT = argv[0], Path(argv[1])
MASK = '--mask' in argv
SAMPLES = int(opt('--samples', 16 if MASK else 96))
DIRS = opt('--dirs', 'N,NE,E,SE,S,SW,W,NW' if CAR.endswith('cab') else 'SE,SW,E,S').split(',')
OUT.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
bpy.ops.import_scene.gltf(filepath=str(MODELS / CARS[CAR][0]))
root = next(o for o in scene.objects if o.parent is None)
root.rotation_mode = 'XYZ'


def flat_materials():
    """Every material a flat black, but the saloon's glass red and the headlamps green, by where they
    are along the car (its own coordinates, so they turn with it)."""
    front = CARS[CAR][1]
    for m in bpy.data.materials:
        glass, lamp = m.name.startswith('Glass  |  smoked'), m.name == 'Lens  |  projector'
        m.use_nodes = True
        nt = m.node_tree
        nt.nodes.clear()
        out, em = nt.nodes.new('ShaderNodeOutputMaterial'), nt.nodes.new('ShaderNodeEmission')
        nt.links.new(em.outputs[0], out.inputs['Surface'])
        em.inputs['Color'].default_value = (1, 0, 0, 1) if glass else (0, 1, 0, 1) if lamp else (0, 0, 0, 1)
        if not (glass or lamp):
            continue
        tc, sep, less = nt.nodes.new('ShaderNodeTexCoord'), nt.nodes.new('ShaderNodeSeparateXYZ'), nt.nodes.new('ShaderNodeMath')
        tc.object = root
        less.operation = 'LESS_THAN'
        less.inputs[1].default_value = front if glass else 1.8
        nt.links.new(tc.outputs['Object'], sep.inputs[0])
        nt.links.new(sep.outputs['X' if glass else 'Z'], less.inputs[0])
        nt.links.new(less.outputs[0], em.inputs['Strength'])


def game_paint():
    """Small and from far: the glass darker and more solid (the seats still show a little), the shine
    down (it greyed the paint), the roof as it is."""
    for m in bpy.data.materials:
        p = m.node_tree.nodes.get('Principled BSDF') if m.use_nodes else None
        if not p:
            continue
        if m.name.startswith('Glass'):
            p.inputs['Alpha'].default_value = 0.68
        elif not m.name.startswith(('Lens', 'Diffuser')):
            p.inputs['Roughness'].default_value = max(0.45, p.inputs['Roughness'].default_value)
            p.inputs['Metallic'].default_value = min(0.35, p.inputs['Metallic'].default_value)
            if m.name.startswith('Alloy'):      # (the air conditioners' sides, turned to the sun, burnt out white)
                p.inputs['Base Color'].default_value = tuple(v * 0.6 for v in p.inputs['Base Color'].default_value[:3]) + (1,)


flat_materials() if MASK else game_paint()

r = scene.render
r.engine = 'CYCLES'
scene.cycles.samples = SAMPLES
scene.cycles.use_adaptive_sampling = not MASK
scene.cycles.use_denoising = False
r.resolution_x = r.resolution_y = RES
r.resolution_percentage = 100
r.film_transparent = True
r.image_settings.file_format, r.image_settings.color_mode = 'PNG', 'RGBA'
scene.view_settings.view_transform = 'Standard'

world = bpy.data.worlds.new('World')
scene.world = world
world.use_nodes = True
world.node_tree.nodes['Background'].inputs[0].default_value = (0.80, 0.86, 0.95, 1)
world.node_tree.nodes['Background'].inputs[1].default_value = 0.62
sun = bpy.data.lights.new('sun', 'SUN')
sun.energy, sun.angle, sun.color = 2.6, math.radians(3), (1.0, 0.965, 0.90)
lamp = bpy.data.objects.new('sun', sun)
lamp.rotation_euler = (math.pi / 2 - math.radians(42), 0, AZIMUTH + math.pi / 2)      # fixed to the camera
scene.collection.objects.link(lamp)

cam_data = bpy.data.cameras.new('ortho')
cam_data.type, cam_data.ortho_scale, cam_data.clip_end = 'ORTHO', RES / PX_PER_M, 400
cam = bpy.data.objects.new('camera', cam_data)
cam.location = (120 * math.cos(ELEVATION) * math.cos(AZIMUTH), 120 * math.cos(ELEVATION) * math.sin(AZIMUTH), 120 * math.sin(ELEVATION))
cam.rotation_euler = (math.pi / 2 - ELEVATION, 0, AZIMUTH + math.pi / 2)
scene.collection.objects.link(cam)
scene.camera = cam

for d in DIRS:
    root.rotation_euler = (0, 0, math.radians(DIRECTIONS[d]) + AZIMUTH)
    r.filepath = str(OUT / f'{CAR}_{d.lower()}{"_mask" if MASK else ""}.png')
    bpy.ops.render.render(write_still=True)
    print('RENDERED', os.path.basename(r.filepath), flush=True)
