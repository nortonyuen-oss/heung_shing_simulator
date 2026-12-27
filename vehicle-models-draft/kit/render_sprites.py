"""render_sprites.py --blend F --collection C --base NAME --out DIR --info DIR --length L --width W --scale S [--samples N]
A small vehicle's model -> the game's four 256 px traffic views, with the buses' camera, light and colours
(bus-models-draft/enviro500-mmc-hd/render_sprites.py): 2:1 ground, seen from the south-east.
NE / NW drive away (the rear in view), SE / SW come nearer; NE and SE show the offside, NW and SW the nearside.
(length + width) fills FILL px across; the picture is set bottom-centre. Writes NAME-sprites.json (originY: the point of the
picture that rides the lane) and NAME-lamps.json (the game's TRAFFIC_LIGHT_ANCHOR_OVERRIDES entry).
"""
import json, math, os, sys
import bpy
import numpy as np
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
from PIL import Image

A = sys.argv[1:]
arg = lambda n, d: type(d)(A[A.index(n) + 1]) if n in A else d
BASE, OUT, INFO = arg('--base', ''), arg('--out', ''), arg('--info', '')
L, W, SCALE, SAMPLES = arg('--length', 1.0), arg('--width', 1.0), arg('--scale', 1.0), arg('--samples', 48)
HIDE = [h for h in arg('--hide', 'Aerial').split(',') if h]
CANVAS, SS, FILL = 256, 4, arg('--fill', 240.0)
FOOT = arg('--foot', 180.0)                     # where the footprint's centre is drawn: lower for what stands tall
LIFT = arg('--lift', 6.0)                       # the lane's point sits this many px under the footprint's centre, as the old art's did
ELEV = math.radians(30)
PX = FILL / (L + W)
Z_K = 1.33 / (math.cos(ELEV) / math.cos(math.radians(45)))   # up: the buses' 1.33 times across
ORTHO = PX / math.cos(math.radians(45))

bpy.ops.wm.open_mainfile(filepath=arg('--blend', ''))
sc = bpy.context.scene
keep = bpy.data.collections[arg('--collection', '')]
for o in list(sc.objects):
    if o.name not in keep.all_objects or o.name in HIDE:
        o.hide_render = True
for m in bpy.data.materials:
    if not m.use_nodes: continue
    p = m.node_tree.nodes.get('Principled BSDF')
    if not p: continue
    if m.surface_render_method == 'BLENDED':
        p.inputs['Alpha'].default_value = max(0.82, p.inputs['Alpha'].default_value)
    if m.name.startswith('Paint'):              # no gloss: it greys the colour at this size
        p.inputs['Coat Weight'].default_value = 0; p.inputs['Specular IOR Level'].default_value = 0.15
        p.inputs['Roughness'].default_value = 0.55; p.inputs['Metallic'].default_value = 0
pivot = bpy.data.objects.new('Sprite pivot', None); sc.collection.objects.link(pivot)
for o in keep.all_objects:
    if o.parent is None: o.parent = pivot
pivot.scale = (1, 1, Z_K)                       # never saved: the model stays true to scale
GROW = arg('--grow', '')                        # a piece drawn larger for its lettering to read: 'k:x,y,z:prefix,prefix'
if GROW:
    k, at, names = GROW.split(':'); k, at = float(k), Vector([float(c) for c in at.split(',')])
    for o in keep.all_objects:
        if o.name.startswith(tuple(names.split(','))):
            for v in o.data.vertices: v.co = at + (v.co - at) * k
cd = bpy.data.cameras.new('Sprite'); cd.type = 'ORTHO'; cd.ortho_scale = CANVAS / ORTHO
cam = bpy.data.objects.new('Sprite', cd); sc.collection.objects.link(cam); sc.camera = cam
az = math.radians(-45)
look = Vector((math.cos(ELEV) * math.cos(az), math.cos(ELEV) * math.sin(az), math.sin(ELEV)))
cam.location = look * 40; cam.rotation_euler = (-look).to_track_quat('-Z', 'Y').to_euler()
cd.shift_y = (FOOT - CANVAS / 2) / CANVAS         # the footprint's centre at y 180: room for the roof above
sd = bpy.data.lights.new('Sprite sun', 'SUN'); sd.energy = 2.1; sd.color = (1.0, 0.97, 0.9); sd.angle = math.radians(8)
sun = bpy.data.objects.new('Sprite sun', sd); sc.collection.objects.link(sun)
sun.rotation_euler = (-Vector((0.15, -0.75, 1.0))).to_track_quat('-Z', 'Y').to_euler()
bg = sc.world.node_tree.nodes['Background']
bg.inputs['Color'].default_value = (1.0, 0.96, 0.9, 1); bg.inputs['Strength'].default_value = 0.42
sc.cycles.samples = SAMPLES
sc.render.film_transparent = True
sc.render.resolution_x = sc.render.resolution_y = CANVAS * SS
sc.render.image_settings.color_mode = 'RGBA'

def project(p):
    v = world_to_camera_view(sc, cam, p)
    return v.x * CANVAS, (1 - v.y) * CANVAS

def turn(view):
    want = {'ne': (1, -1), 'nw': (-1, -1), 'se': (1, 1), 'sw': (-1, 1)}[view]
    for q in range(4):
        pivot.rotation_euler = (0, 0, q * math.pi / 2); bpy.context.view_layer.update()
        a, b = project(pivot.matrix_world @ Vector()), project(pivot.matrix_world @ Vector((2, 0, 0)))
        if (b[0] - a[0]) * want[0] > 0 and (b[1] - a[1]) * want[1] > 0: return
    raise SystemExit('no heading')

def centre(name):
    o = bpy.data.objects[name]
    return sum((v.co for v in o.data.vertices), Vector()) / len(o.data.vertices)

ONE = 'Head lens' if 'Head lens' in bpy.data.objects else None      # (a tram has a single one)
LAMPS = {'headL': (centre(ONE or 'Head lens 1'), 1, 1), 'headR': (centre(ONE or 'Head lens -1'), 1, -1), 'tailL': (centre('Tail lamp 1'), -1, 1), 'tailR': (centre('Tail lamp -1'), -1, -1)}
faces = lambda n: (pivot.matrix_world.to_3x3() @ Vector(n)).normalized().dot(look) > 0.05

raw = {}
for view in ('ne', 'nw', 'se', 'sw'):
    turn(view)
    hi = os.path.join(INFO, f'_{BASE}_{view}.png'); os.makedirs(INFO, exist_ok=True)
    sc.render.filepath = hi; bpy.ops.render.render(write_still=True)
    im = np.asarray(Image.open(hi).convert('RGBA')).astype(np.float32) / 255; os.remove(hi)
    a = np.where(im[..., 3] > 0.5, 1.0, 0.0)
    rgb = (im[..., :3] * a[..., None]).reshape(CANVAS, SS, CANVAS, SS, 3).mean(axis=(1, 3))
    a = a.reshape(CANVAS, SS, CANVAS, SS).mean(axis=(1, 3))
    rgb = np.where(a[..., None] > 0, rgb / np.maximum(a[..., None], 1e-6), 0)
    img = Image.fromarray((np.clip(np.dstack([rgb, a]), 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA')
    x0, y0, x1, y1 = img.getchannel('A').getbbox()
    if x0 == 0 or y0 == 0 or x1 == CANVAS or y1 == CANVAS: print('CLIPPED', view, (x0, y0, x1, y1))
    dx, dy = (CANVAS - (x1 - x0)) // 2 - x0, CANVAS - y1
    out = Image.new('RGBA', img.size, (0, 0, 0, 0)); out.paste(img, (dx, dy))
    os.makedirs(OUT, exist_ok=True); out.save(os.path.join(OUT, f'{BASE}{view.upper()}.png'), optimize=True)
    fx, fy = project(pivot.matrix_world @ Vector())
    raw[view] = dict(box=(x1 - x0, y1 - y0), foot=(fx + dx, fy + dy),
                     lamps={k: (*project(pivot.matrix_world @ p), faces((e, 0, 0)) or faces((0, s, 0))) for k, (p, e, s) in LAMPS.items()}, shift=(dx, dy))
origin = round((sum(r['foot'][1] for r in raw.values()) / 4 + LIFT) / CANVAS, 3)
lamps = {v: {k: [round((x + r['shift'][0] - CANVAS / 2) * SCALE, 2), round((y + r['shift'][1] - CANVAS * origin) * SCALE, 2)] + ([] if lit else [0])
             for k, (x, y, lit) in r['lamps'].items()} for v, r in raw.items()}
json.dump(lamps, open(os.path.join(INFO, f'{BASE}-lamps.json'), 'w'), indent=1)
info = dict(base=BASE, originY=origin, scale=SCALE, pxPerMetre=round(PX, 3), views={v: dict(size=r['box'], foot=[round(c, 1) for c in r['foot']]) for v, r in raw.items()})
json.dump(info, open(os.path.join(INFO, f'{BASE}-sprites.json'), 'w'), indent=1)
print('SPRITES', json.dumps(info))
