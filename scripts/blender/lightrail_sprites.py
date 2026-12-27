"""The light rail cars' true-scale models (vehicle-models-draft/lightrail/out/<livery>/lrv_<design>[_R].blend) -> the game's
pictures: Models/lightRail/lrv_<id>_[m_]<view>.png, and <info dir>/<id>[_m].json for scripts/prepare-light-rail-assets.py.

  python scripts/blender/lightrail_sprites.py <id> [--mirrored] --info DIR [--out DIR] [--samples N] [--views rise_front,...]

The views: rise_* the car down-left to up-right on the screen, fall_* down-right to up-left, horiz_* side on, vert_* end on;
_front / _rear the end toward the viewer (horiz: the way its cab points); _r / _l on a ramp, its screen-right / left end up.
--mirrored: the car with its doors on the other side (the _R model), a pair's second.

The light, the camera's angle and the glass are the metro cars' (metro_glb_sprites.py). In the city a car is LRV_TILES of a
tile long (a pair fits the station's platforms), which is 0.7 of the buses' and trams' pixels a metre; across and up it is
drawn CROSS times that, so it does not look a toy beside them. The model files are never changed.
"""
import json
import math
import sys
from pathlib import Path

import bpy
import numpy as np
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Vector
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
MODELS = {
    'comeng1988': 'orange/lrv_comeng', 'kawasaki1992': 'orange/lrv_kawasaki', 'comengKcr': 'kcr/lrv_comeng', 'goninanKcr': 'kcr/lrv_goninan',
    'kawasakiKcr': 'kcr/lrv_kawasaki', 'phase4Mtr': 'mtr/lrv_phase4', 'comengRefurb': 'mtr/lrv_refurb', 'phase5Mtr': 'mtr/lrv_phase5',
}
LRV_M, SIDE_X, CROSS = (20.2, 2.65), 215.0, 1.3        # SIDE_X: the car's length across the screen in a diagonal view, px
UP = 1.33 / (math.cos(math.radians(30)) / math.cos(math.radians(45)))      # as tall for its width as the buses
SS, ELEVATION, AZIMUTH = 4, math.radians(30), math.radians(45)
SIZE = {'rise': (512, 256), 'fall': (512, 256), 'horiz': (512, 256), 'vert': (128, 256)}
HEADING = {'rise_front': 0, 'vert_front': 45, 'fall_front': 90, 'horiz_right': 135, 'rise_rear': 180, 'vert_rear': 225, 'fall_rear': 270, 'horiz_left': 315}
RAMP = 0.13                                              # on a ramp: px up for a px along (the ramp's own picture)
SHADOW, SHADOW_ALPHA = (22, 22, 26), 0.6

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
opt = lambda name, default: argv[argv.index(name) + 1] if name in argv else default
ID, MIRRORED = argv[0], '--mirrored' in argv
OUT, INFO, SAMPLES = Path(opt('--out', ROOT / 'Models/lightRail')), Path(opt('--info', '.')), int(opt('--samples', 10))
VIEWS = [v + t for v in HEADING for t in (('', '_r', '_l') if v[:4] in ('rise', 'fall') else ('',))]
VIEWS = opt('--views', ','.join(VIEWS)).split(',')
OUT.mkdir(parents=True, exist_ok=True)
INFO.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.open_mainfile(filepath=str(ROOT / 'vehicle-models-draft/lightrail/out' / f"{MODELS[ID]}{'_R' if MIRRORED else ''}.blend"))
scene = bpy.context.scene
root = next(o for o in scene.objects if o.type == 'EMPTY' and o.name.startswith('Light rail'))
for o in list(scene.objects):
    if o.type in ('LIGHT', 'CAMERA'):
        bpy.data.objects.remove(o)
meshes = [o for o in root.children_recursive if o.type == 'MESH']
bpy.context.view_layer.update()


def lamps():
    """The two headlamps and the back's two upper red lamps, in the car's own metres (left, right)."""
    found = {'heads': [], 'tails': []}
    for o in meshes:
        for i, m in enumerate(o.data.materials):
            which = 'heads' if m.name == 'Lens  |  projector' else 'tails' if m.name in ('Lens  |  stop',) else None
            if which:
                for p in o.data.polygons:
                    if p.material_index == i:
                        c = root.matrix_world.inverted() @ o.matrix_world @ p.center
                        if (c.x > 8) == (which == 'heads') and abs(c.x) > 8:
                            found[which].append((c, p.area))
    out = {}
    for which, faces in found.items():
        out[which] = []
        for side in (1, -1):
            mine = [(c, a) for c, a in faces if c.y * side > 0.05]
            top = max(c.z for c, _ in mine)
            if which == 'tails':
                mine = [(c, a) for c, a in mine if c.z > top - 0.2]
            area = sum(a for _, a in mine)
            out[which].append(sum((c * a for c, a in mine), Vector()) / area)
    return out


LAMPS = lamps()
for m in bpy.data.materials:                      # small and from far: the glass more solid, the shine down
    p = m.node_tree.nodes.get('Principled BSDF') if m.use_nodes else None
    if not p:
        continue
    if m.name.startswith('Glass'):
        p.inputs['Alpha'].default_value = max(0.68, p.inputs['Alpha'].default_value)
    elif not m.name.startswith(('Lens', 'Diffuser', 'LED')):
        p.inputs['Roughness'].default_value = max(0.45, p.inputs['Roughness'].default_value)
        p.inputs['Metallic'].default_value = min(0.35, p.inputs['Metallic'].default_value)
    if 'Coat Weight' in p.inputs:
        p.inputs['Coat Weight'].default_value = 0

r = scene.render
r.engine = 'CYCLES'
scene.cycles.samples, scene.cycles.use_adaptive_sampling, scene.cycles.use_denoising = SAMPLES, False, False
r.resolution_percentage, r.film_transparent = 100, True
r.image_settings.file_format, r.image_settings.color_mode = 'PNG', 'RGBA'
scene.view_settings.view_transform, scene.view_settings.look = 'Standard', 'None'
scene.view_settings.exposure, scene.view_settings.gamma = 0, 1
world = bpy.data.worlds.new('Sprite world')
scene.world = world
world.use_nodes = True
world.node_tree.nodes['Background'].inputs[0].default_value = (0.80, 0.86, 0.95, 1)
world.node_tree.nodes['Background'].inputs[1].default_value = 0.62
sun = bpy.data.lights.new('sun', 'SUN')
sun.energy, sun.angle, sun.color = 2.6, math.radians(3), (1.0, 0.965, 0.90)
lamp = bpy.data.objects.new('sun', sun)
lamp.rotation_euler = (math.pi / 2 - math.radians(42), 0, AZIMUTH + math.pi / 2)
scene.collection.objects.link(lamp)
cam_data = bpy.data.cameras.new('ortho')
cam_data.type, cam_data.clip_end = 'ORTHO', 400
cam = bpy.data.objects.new('camera', cam_data)
cam.location = (120 * math.cos(ELEVATION) * math.cos(AZIMUTH), 120 * math.cos(ELEVATION) * math.sin(AZIMUTH), 120 * math.sin(ELEVATION))
cam.rotation_euler = (math.pi / 2 - ELEVATION, 0, AZIMUTH + math.pi / 2)
scene.collection.objects.link(cam)
scene.camera = cam
ACROSS = SIDE_X / LRV_M[0]                       # px a metre across the screen along a map axis
PX = ACROSS / math.cos(math.radians(45))         # px a metre square on


def bleed(img):
    """The colour of the picture's edge carried out under its clear pixels (no dark fringe when it is drawn small)."""
    a = np.asarray(img).astype(np.float32)
    known = a[..., 3] >= 32
    rgb = a[..., :3] * known[..., None]
    while not known.all():
        acc, cnt = np.zeros_like(rgb), np.zeros(known.shape, np.float32)
        for d, ax in ((1, 0), (-1, 0), (1, 1), (-1, 1)):
            acc += np.roll(rgb * known[..., None], d, ax)
            cnt += np.roll(known, d, ax)
        new = ~known & (cnt > 0)
        rgb[new] = acc[new] / cnt[new][:, None]
        known |= new
    a[..., :3] = np.where((a[..., 3] >= 32)[..., None], a[..., :3], rgb)
    return Image.fromarray(a.clip(0, 255).round().astype(np.uint8), 'RGBA')


info = {}
for view in VIEWS:
    base, tilt = (view[:-2], view[-1]) if view[-2:] in ('_r', '_l') else (view, None)
    W, H = SIZE[base.split('_')[0]]
    turn = math.radians(HEADING[base])
    to_right = math.cos(turn - AZIMUTH - math.pi / 2) > 0
    slope = 0 if tilt is None else (1 if (tilt == 'r') == to_right else -1) * RAMP * ACROSS / (PX * math.cos(ELEVATION))
    shear = Matrix.Identity(4)
    shear[2][0] = slope
    root.matrix_world = Matrix.Rotation(turn, 4, 'Z') @ shear @ Matrix.Diagonal((1, CROSS, CROSS * UP, 1))
    r.resolution_x, r.resolution_y = W * SS, H * SS
    cam_data.ortho_scale = max(W, H) / PX
    cam_data.shift_y = 0
    bpy.context.view_layer.update()
    car = lambda p: root.matrix_world @ Vector(p)

    def at(p):
        v = world_to_camera_view(scene, cam, car(p))
        return Vector((v.x * W, (1 - v.y) * H))

    box = [at((x, y, z)) for x in (-10.1, 10.1) for y in (-1.37, 1.37) for z in (0, 3.8)] + [at((5.3, y, 5.44)) for y in (-.84, .84)]
    low, high = max(p.y for p in box), min(p.y for p in box)
    cam_data.shift_y = (H / 2 - (low + high) / 2) / max(W, H)
    bpy.context.view_layer.update()
    raw = INFO / f"_{ID}{'_m' if MIRRORED else ''}_{view}.png"
    r.filepath = str(raw)
    bpy.ops.render.render(write_still=True)
    im = np.asarray(Image.open(raw).convert('RGBA')).astype(np.float32) / 255
    raw.unlink()
    pm = np.dstack([im[..., :3] * im[..., 3:], im[..., 3]]).reshape(H, SS, W, SS, 4).mean((1, 3))
    pm[..., :3] = np.where(pm[..., 3:] > 0, pm[..., :3] / np.maximum(pm[..., 3:], 1e-6), 0)
    img = Image.fromarray((pm.clip(0, 1) * 255).round().astype(np.uint8), 'RGBA')
    under = Image.new('L', (W * SS, H * SS), 0)
    foot = [at(p) * SS for p in ((-9.6, -1.25, 0), (9.6, -1.25, 0), (9.6, 1.25, 0), (-9.6, 1.25, 0))]
    ImageDraw.Draw(under).polygon([tuple(p) for p in foot], fill=round(255 * SHADOW_ALPHA))
    under = under.resize((W, H), Image.BOX).filter(ImageFilter.GaussianBlur(1))
    out = Image.new('RGBA', (W, H), SHADOW + (0,))
    out.putalpha(under)
    out.alpha_composite(img)
    x0, y0, x1, y1 = out.getchannel('A').getbbox()
    if min(x0, y0, W - x1, H - y1) < 3:
        print('CLIPPED', ID, view, (x0, y0, x1, y1))
    name = f"lrv_{ID}_{'m_' if MIRRORED else ''}{view}"
    bleed(out).save(OUT / f'{name}.png', optimize=True)
    entry = dict(size=[W, H], anchor=[round(c, 1) for c in at((0, 0, 0))])
    end = base.split('_')[1]
    seen = {'heads': end != 'rear', 'tails': end != 'front'}
    for which in ('heads', 'tails'):
        if seen[which]:
            pts = [at(p) for p in LAMPS[which]]
            if base.startswith('horiz'):        # the near one of the two
                pts = [max(pts, key=lambda p: p.y)]
            entry[which] = [[round(c, 1) for c in p] for p in pts]
    info[view] = entry
    print('SPRITE', name, (x0, y0, x1, y1), flush=True)
(INFO / f"{ID}{'_m' if MIRRORED else ''}.json").write_text(json.dumps(info, indent=1))
