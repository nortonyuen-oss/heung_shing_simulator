"""render_sprites.py [--livery cmb|white|nwfb|w970] [--samples N] [--out DIR] : the Dennis Condor DA model -> the game's four 256 px traffic views.
The same script as the DMS's and the LX's (../guy-arab-lx/render_sprites.py), the same camera, light and colours.

Opens out/condor-<livery>/condor.blend and renders the finished bus (collection '5 Condor') from a fixed orthographic camera
at the game's 2:1 isometric angle, the bus turned to each of the four headings:
  NE / NW drive away from the viewer (the rear in view), SE / SW come towards it (the front in view);
  NE and SE show the offside, NW and SW the nearside with the doors - as the game's other buses do.
Scale and placing follow the game's other 10 m buses (scripts/source-art/buses/skew-bus.py):
  across the picture, (length + width) at 16.22 px a metre; up, 1.33 times that;
  the footprint's centre rendered at (128, 200), as cmbClassicA has it, then the picture set
  bottom-centre on its canvas as the game's bus art is; the sprite's origin at (0.5, 0.82).
Rendered at 4x, the alpha made solid inside the body (the windows are glass), then scaled down.
The lamps (headlamps, tail stacks) are projected with the same camera and written as the game's
TRAFFIC_LIGHT_ANCHOR_OVERRIDES entry: [dx, dy] from the origin at the sprite's scale, ', 0' when hidden.
"""
import bpy
import json, math, os, sys
import numpy as np
from mathutils import Vector, Matrix
from bpy_extras.object_utils import world_to_camera_view

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import condor_spec as S

ARGS = sys.argv[1:]
def arg(name, default):
    return type(default)(ARGS[ARGS.index(name) + 1]) if name in ARGS else default
SAMPLES = arg('--samples', 64)
OUT = arg('--out', os.path.join(HERE, '..', '..', 'Models', 'traffic', 'bus'))
INFO = OUT if '--out' in sys.argv else os.path.join(HERE, 'out', 'sprites')
LIVERY = arg('--livery', 'cmb')
BASE = {'cmb': 'cmbDennisCondorDa', 'white': 'cmbDennisCondorDaWhite', 'nwfb': 'nwfbDennisCondorDa', 'w970': 'cmbDennisCondorDa970'}[LIVERY]
BLEND = arg('--blend', os.path.join(HERE, 'out', 'condor-' + LIVERY, 'condor.blend'))

CANVAS, SS = 256, 4                         # the sprite, and the supersampling
PX_PER_M = 236 / (12 + 2.55)                # across: the KMB double-decker's 16.22 px a metre
HEIGHT_PX_PER_M = 1.33 * PX_PER_M           # up
SPRITE_SCALE = 0.18816                      # the game draws every bus at this scale
ORIGIN_Y = 0.82
FOOT_CENTRE = (128, 200)                    # where cmbClassicA's footprint centre sits

ELEV = math.radians(30)                     # asin(1/2): the 2:1 ground
ORTHO_PX_PER_M = PX_PER_M / math.cos(math.radians(45))
ORTHO_SCALE = CANVAS / ORTHO_PX_PER_M
Z_STRETCH = HEIGHT_PX_PER_M / (math.cos(ELEV) * ORTHO_PX_PER_M)

bpy.ops.wm.open_mainfile(filepath=BLEND)
scene = bpy.context.scene
keep = bpy.data.collections['5 Condor']
for coll in bpy.data.collections:
    coll.hide_render = coll != keep
for ob in scene.objects:
    if ob.type in ('MESH', 'EMPTY') and keep not in ob.users_collection:
        ob.hide_render = True

# the glass: darker and more solid at this size, as the game's other buses' windows are
for mat in bpy.data.materials:
    if mat.use_nodes and getattr(mat, 'surface_render_method', '') == 'BLENDED':
        for node in mat.node_tree.nodes:
            if node.type == 'BSDF_PRINCIPLED':
                node.inputs['Alpha'].default_value = max(node.inputs['Alpha'].default_value, 0.8)

# the paints: no gloss (it greyed the roof); China Motor Bus's blue and cream as its other sprites have them
# (Norton 2026-12-25: 個藍色係咪可以深啲match返原本啲模型 / 顏色 align 返之前啲模型)
CREAM, BLUE = (0.87, 0.73, 0.46), (0.008, 0.17, 0.58)
GREEN, ORANGE = (0.010, 0.27, 0.125), (0.86, 0.165, 0.022)       # First Bus's, as bright as its Enviro500's
SPRITE_PAINT = {'cmb': {'Paint body': BLUE, 'Paint roof': CREAM, 'Paint cream': CREAM, 'Mirror': BLUE},
                'nwfb': {'Paint roof': GREEN, 'Paint green': GREEN, 'Paint orange': ORANGE}}.get(LIVERY, {})
for mat in bpy.data.materials:
    if mat.use_nodes and (mat.name.startswith('Paint') or mat.name in ('Bumper', 'Rim', 'Hood ribs', 'Mirror')):
        for node in mat.node_tree.nodes:
            if node.type == 'BSDF_PRINCIPLED':
                if mat.name in SPRITE_PAINT:
                    node.inputs['Base Color'].default_value = (*SPRITE_PAINT[mat.name], 1)
                node.inputs['Coat Weight'].default_value = 0.0
                node.inputs['Specular IOR Level'].default_value = 0.15
                node.inputs['Roughness'].default_value = 0.55

# DA1's words fade from violet to lilac: at this size the thin strokes wash out, so one deep violet, a little bolder
if LIVERY == 'cmb':
    from PIL import ImageFilter
    from PIL import Image as Im
    for image in bpy.data.images:
        if image.name.startswith('aircon_'):
            w, h = image.size
            px = np.array(image.pixels[:], dtype=np.float32).reshape(h, w, 4)
            a = Im.fromarray((px[..., 3] * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(max(3, h // 45 | 1)))
            px[..., 3] = np.asarray(a, dtype=np.float32) / 255
            px[..., :3] = (0.27, 0.13, 0.50)
            image.pixels = px.ravel().tolist(); image.update()

# one pivot for the whole bus: turned for each heading, stretched up as the game's art is drawn
pivot = bpy.data.objects.new('Sprite pivot', None)
scene.collection.objects.link(pivot)
for ob in keep.all_objects:
    if ob.parent is None:
        ob.parent = pivot
# drawn as the game's hand-drawn buses are: a little shorter and much wider than the real bus
# (theirs are 0.25-0.30 as wide as long, a real 12 m bus 0.21; Norton, 2026-12-26)
LENGTH_K, WIDTH_K = 0.90, 1.25   # for the 2D sprites only: never saved; the .blend and .glb stay true to scale (INVENTORY.md)
pivot.scale = (LENGTH_K, WIDTH_K, Z_STRETCH)

# camera: from the south-east, looking down at 30 degrees
cam_data = bpy.data.cameras.new('Sprite camera')
cam_data.type = 'ORTHO'
cam_data.ortho_scale = ORTHO_SCALE
cam = bpy.data.objects.new('Sprite camera', cam_data)
scene.collection.objects.link(cam)
az = math.radians(-45)
look = Vector((math.cos(ELEV) * math.cos(az), math.cos(ELEV) * math.sin(az), math.sin(ELEV)))
cam.location = look * 40
cam.rotation_euler = (-look).to_track_quat('-Z', 'Y').to_euler()
scene.camera = cam
# the footprint's centre (the world origin) at FOOT_CENTRE: a shift of the frame
cam_data.shift_x = (CANVAS / 2 - FOOT_CENTRE[0]) / CANVAS
cam_data.shift_y = (FOOT_CENTRE[1] - CANVAS / 2) / CANVAS

# light: a warm sun from above, behind the viewer's left shoulder; a warm sky for the rest
# (a blue sky greyed the cream; at sprite size the game's art reads warm and deep)
for ob in scene.objects:
    if ob.type == 'LIGHT':
        ob.hide_render = True
sun_data = bpy.data.lights.new('Sprite sun', 'SUN')
sun_data.energy = 2.1
sun_data.color = (1.0, 0.97, 0.9)
sun_data.angle = math.radians(8)
sun = bpy.data.objects.new('Sprite sun', sun_data)
scene.collection.objects.link(sun)
sun_dir = Vector((0.15, -0.75, 1.0)).normalized()       # towards the sun
sun.rotation_euler = (-sun_dir).to_track_quat('-Z', 'Y').to_euler()
world = scene.world
bg = world.node_tree.nodes.get('Background')
if bg:
    bg.inputs['Color'].default_value = (1.0, 0.96, 0.9, 1)
    bg.inputs['Strength'].default_value = 0.42

scene.render.engine = 'CYCLES'
scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = True
scene.render.film_transparent = True
scene.render.resolution_x = scene.render.resolution_y = CANVAS * SS
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
scene.view_settings.view_transform = 'Standard'

def project(p):
    """a world point -> sprite pixels (x right, y down)."""
    v = world_to_camera_view(scene, cam, p)
    return v.x * CANVAS, (1 - v.y) * CANVAS

def heading_for(view):
    """the turn about Z that points the bus's front (+X) along the view's screen direction."""
    want = {'ne': (1, -1), 'nw': (-1, -1), 'se': (1, 1), 'sw': (-1, 1)}[view]
    for quarter in range(4):
        rot = quarter * math.pi / 2
        pivot.rotation_euler = (0, 0, rot)
        bpy.context.view_layer.update()
        a, b = project(pivot.matrix_world @ Vector((0, 0, 0))), project(pivot.matrix_world @ Vector((4, 0, 0)))
        dx, dy = b[0] - a[0], b[1] - a[1]
        if dx * want[0] > 0 and dy * want[1] > 0:
            return rot
    raise SystemExit(f'no heading for {view}')

def facing_viewer(normal_local):
    n = (pivot.matrix_world.to_3x3() @ Vector(normal_local)).normalized()
    return n.dot(look) > 0.05

# lamps in the model's own coordinates: front at +X, nearside (the vehicle's left) at +Y
FX, RX = S.FRONT_X, -S.FRONT_X
HL, TL = S.HEADLIGHTS, S.TAIL_LIGHTS
tail_z = sum(TL['z']) / 2
LAMPS = {
    'headL': ((FX + 0.02, HL['y'], HL['z']), (1, 0, 0), (0, 1, 0)),
    'headR': ((FX + 0.02, -HL['y'], HL['z']), (1, 0, 0), (0, -1, 0)),
    'tailL': ((RX - 0.02, TL['y'], tail_z), (-1, 0, 0), (0, 1, 0)),
    'tailR': ((RX - 0.02, -TL['y'], tail_z), (-1, 0, 0), (0, -1, 0)),
    # the game wants the deck tubes placed, never lit (巴士唔要光管)
    'deckUpL': ((FX - 1.0, 0, 3.7), None, None), 'deckUpR': ((RX + 1.0, 0, 3.7), None, None),
    'deckLoL': ((FX - 1.0, 0, 1.9), None, None), 'deckLoR': ((RX + 1.0, 0, 1.9), None, None),
}

def anchors(shift):
    ox, oy = CANVAS * 0.5 - shift[0], CANVAS * ORIGIN_Y - shift[1]
    out = {}
    for name, (p, face, side) in LAMPS.items():
        x, y = project(pivot.matrix_world @ Vector(p))
        entry = [round((x - ox) * SPRITE_SCALE, 2), round((y - oy) * SPRITE_SCALE, 2)]
        # lit when its end of the bus faces the viewer, or it sits on the corner by the side in view
        if face is None or not (facing_viewer(face) or facing_viewer(side)):
            entry.append(0)
        out[name] = entry
    return out

def finish(path_hi, path_out):
    from PIL import Image
    im = np.asarray(Image.open(path_hi).convert('RGBA')).astype(np.float32) / 255
    a = im[..., 3]
    # solid inside the body: glass over the empty sky must not let the road through
    solid = a > 0.5
    a = np.where(solid, 1.0, 0.0)
    rgb = im[..., :3] * a[..., None]                       # premultiply, then box-filter down
    h = CANVAS
    rgb = rgb.reshape(h, SS, h, SS, 3).mean(axis=(1, 3))
    a = a.reshape(h, SS, h, SS).mean(axis=(1, 3))
    rgb = np.where(a[..., None] > 0, rgb / np.maximum(a[..., None], 1e-6), 0)
    out = np.dstack([rgb, a])
    img = Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA')
    # set bottom-centre, as the release staging leaves the game's bus art (test/bus-designs.test.js)
    x0, y0, x1, y1 = img.getchannel('A').getbbox()
    shift = ((CANVAS - (x1 - x0)) // 2 - x0, CANVAS - y1)
    placed = Image.new('RGBA', img.size, (0, 0, 0, 0))
    placed.paste(img, shift)
    placed.save(path_out, optimize=True)
    return shift

os.makedirs(OUT, exist_ok=True)
lamps, report = {}, {}
for view in ('ne', 'nw', 'se', 'sw'):
    pivot.rotation_euler = (0, 0, heading_for(view))
    bpy.context.view_layer.update()
    hi = os.path.join(OUT, f'_{BASE}_{view}_hi.png')
    scene.render.filepath = hi
    bpy.ops.render.render(write_still=True)
    final = os.path.join(OUT, f'{BASE}{view.upper()}.png')
    shift = finish(hi, final)
    os.remove(hi)
    lamps[view] = anchors(shift)
    from PIL import Image
    box = Image.open(final).getchannel('A').getbbox()
    report[view] = dict(bbox=box, widthPx=box[2] - box[0], shift=shift)
    print('VIEW', view, box, flush=True)

ne_width = report['ne']['widthPx']
info = dict(base=BASE, originY=ORIGIN_Y, scale=SPRITE_SCALE, zStretch=round(Z_STRETCH, 4),
            orthoScale=round(ORTHO_SCALE, 4), views=report,
            # the NE picture's opaque width in tiles (the game's 10 m buses: 207 px -> 0.63)
            lengthTiles=round(ne_width / 207 * 0.63, 3))
os.makedirs(INFO, exist_ok=True)
json.dump(lamps, open(os.path.join(INFO, f'{BASE}-lamps.json'), 'w'), indent=1)
json.dump(info, open(os.path.join(INFO, f'{BASE}-sprites.json'), 'w'), indent=1)
print('SPRITES', json.dumps(info))
