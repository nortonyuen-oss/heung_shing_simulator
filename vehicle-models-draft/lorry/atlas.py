"""The game's pictures of the container lorries: python atlas.py OUT_DIR POSES.js [--samples N] [--only hsl40,box40] [--pack] [--tmp DIR]

One sheet for all five liveries, 24 poses each - eight ways round, and each of them straight, bent left and bent right - in cells of 128 px, 16 to
a row: 2048 x 1024 near, half that in the middle and a quarter far off. True to scale by the game's own camera (20 m a tile, 2:1 ground), times GROW:
every vehicle in the streets is drawn a little over its size, the buses 1.16 times. Near, two of the sheet's pixels are one of the map's.
Pose = way + 8 * (0 straight, 1 bent left, 2 bent right); way k: the tractor's heading, 45 degrees each, k = 0 down the map's columns, 2 up its rows.
Two can run at once with the same --tmp, each on its own liveries; --pack then only puts the pictures there into the sheet. POSES.js gets, for each, the kingpin's place in the cell (what rides the lane) and the lamps' from it, in the map's pixels, 0 after a hidden one."""
import json, math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', 'kit')]
A = sys.argv[1:]; arg = lambda n, d: type(d)(A[A.index(n) + 1]) if n in A else d
OUT, JS, N, TMP = A[0], A[1], arg('--samples', 24), arg('--tmp', ''); ORDER = ['hsl40', 'box40', 'twin20', 'box20', 'bare']; ONLY = [] if '--pack' in A else [x for x in arg('--only', '').split(',') if x] or ORDER; sys.argv = sys.argv[:1]
import bpy
import numpy as np
from mathutils import Matrix, Vector
from bpy_extras.object_utils import world_to_camera_view
from PIL import Image
import build_lorry as B
import vehicle_kit as K

GROW, CELL, PER, CANVAS, SS = 1.10, 128, 2.0, 256, 4
PXM = 50 / (20 / math.sqrt(2)) * GROW * PER                         # the sheet's pixels to a metre across the screen
LOOK = Vector((math.cos(math.radians(30)) * math.sqrt(.5), -math.cos(math.radians(30)) * math.sqrt(.5), .5))
TMP = TMP or OUT; os.makedirs(TMP, exist_ok=True); os.makedirs(OUT, exist_ok=True)


def setting(samples):
    sc = bpy.context.scene; sc.cycles.samples = samples; sc.render.film_transparent = True; sc.render.resolution_x = sc.render.resolution_y = CANVAS * SS; sc.render.image_settings.color_mode = 'RGBA'
    for m in bpy.data.materials:
        p = m.node_tree.nodes.get('Principled BSDF') if m.use_nodes else None
        if not p: continue
        if m.surface_render_method == 'BLENDED': p.inputs['Alpha'].default_value = max(.82, p.inputs['Alpha'].default_value)
        if m.name.startswith('Paint'): p.inputs['Coat Weight'].default_value = 0; p.inputs['Specular IOR Level'].default_value = .15; p.inputs['Roughness'].default_value = .55; p.inputs['Metallic'].default_value = 0
    cd = bpy.data.cameras.new('Sprite'); cd.type = 'ORTHO'; cd.ortho_scale = CANVAS / PXM; cam = bpy.data.objects.new('Sprite', cd); sc.collection.objects.link(cam); sc.camera = cam
    cam.location = LOOK * 60; cam.rotation_euler = (-LOOK).to_track_quat('-Z', 'Y').to_euler()
    sd = bpy.data.lights.new('Sprite sun', 'SUN'); sd.energy, sd.color, sd.angle = 2.1, (1.0, .97, .9), math.radians(8); sun = bpy.data.objects.new('Sprite sun', sd); sc.collection.objects.link(sun)
    sun.rotation_euler = (-Vector((.15, -.75, 1.0))).to_track_quat('-Z', 'Y').to_euler()
    bg = sc.world.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (1.0, .96, .9, 1); bg.inputs['Strength'].default_value = .42
    return sc, cam


def centre(o): return sum((o.matrix_world @ v.co for v in o.data.vertices), Vector()) / len(o.data.vertices)


poses = {x: json.load(open(f'{TMP}/{x}.json')) for x in ORDER if os.path.exists(f'{TMP}/{x}.json')}
for livery in ONLY:
    poses[livery] = [None] * 24
    for b, bend in enumerate((0, 45, -45)):
        K.reset_scene(N); C = bpy.data.collections.new('Car'); bpy.context.scene.collection.children.link(C); B.build(livery, C, bend); sc, cam = setting(N)
        turn = bpy.data.objects.new('Turn', None); sc.collection.objects.link(turn); pin = Vector(B.at(*B.PIN)); pin.z = 0
        for o in C.objects: o.matrix_world = Matrix.Translation(-pin) @ o.matrix_world; o.parent = turn
        spot = lambda p: (lambda v: (v.x * CANVAS, (1 - v.y) * CANVAS))(world_to_camera_view(sc, cam, p))
        side = lambda n, s: next(o for o in C.objects if o.name == f'{n} {s}')
        tails = sorted((o for o in C.objects if o.name.startswith('Tail lamp 1 ')), key=lambda o: -centre(o).y); heads = [side('Head lens', 1), side('Head lens', -1)]
        for k in range(8):
            turn.rotation_euler = (0, 0, math.radians(45 * k - bend)); bpy.context.view_layer.update(); p = f'{TMP}/_{livery}_{b}{k}.png'; sc.render.filepath = p; bpy.ops.render.render(write_still=True)
            im = np.asarray(Image.open(p).convert('RGBA')).astype(np.float32) / 255; os.remove(p); a = np.where(im[..., 3] > .5, 1.0, 0.0)
            rgb = (im[..., :3] * a[..., None]).reshape(CANVAS, SS, CANVAS, SS, 3).mean(axis=(1, 3)); a = a.reshape(CANVAS, SS, CANVAS, SS).mean(axis=(1, 3)); rgb = np.where(a[..., None] > 0, rgb / np.maximum(a[..., None], 1e-6), 0)
            img = Image.fromarray((np.clip(np.dstack([rgb, a]), 0, 1) * 255 + .5).astype(np.uint8), 'RGBA'); x0, y0, x1, y1 = img.getchannel('A').getbbox()
            if x1 - x0 > CELL or y1 - y0 > CELL: print('TOO LARGE', livery, b, k, x1 - x0, y1 - y0)
            dx, dy = (CELL - (x1 - x0)) // 2 - x0, (CELL - (y1 - y0)) // 2 - y0; cell = Image.new('RGBA', (CELL, CELL)); cell.paste(img, (dx, dy)); cell.save(f'{TMP}/{livery}-{b * 8 + k}.png')
            ox, oy = spot(Vector()); way = lambda deg, v: (Matrix.Rotation(math.radians(deg), 3, 'Z') @ Vector(v)).dot(LOOK) > .05; row = [round(ox + dx, 1), round(oy + dy, 1)]
            for objs, deg, e in ((heads, 45 * k, 1), (tails, 45 * k - bend, -1)):
                for o, s in zip(objs, (1, -1)):
                    x, y = spot(centre(o)); row += [round((x - ox) / PER, 1), round((y - oy) / PER, 1), int(way(deg, (e, 0, 0)) or way(deg, (0, s, 0)))]
            poses[livery][b * 8 + k] = row
    json.dump(poses[livery], open(f'{TMP}/{livery}.json', 'w')); print('DONE', livery, flush=True)

if all(x in poses for x in ORDER):
    sheet = Image.new('RGBA', (CELL * 16, CELL * 8))
    for i, livery in enumerate(ORDER):
        for j in range(24): n = i * 24 + j; sheet.paste(Image.open(f'{TMP}/{livery}-{j}.png'), (n % 16 * CELL, n // 16 * CELL))
    f = np.asarray(sheet).astype(np.float32)
    for name, q in (('near', 1), ('mid', 2), ('far', 4)):
        a = f[..., 3:] / 255; h, w = f.shape[0] // q, f.shape[1] // q; low = lambda t: t.reshape(h, q, w, q, -1).mean(axis=(1, 3)); al = low(a); rgb = np.where(al > 0, low(f[..., :3] * a) / np.maximum(al, 1e-6), 0)
        Image.fromarray((np.dstack([rgb, al * 255]) + .5).clip(0, 255).astype(np.uint8), 'RGBA').save(f'{OUT}/portLorries-{name}.png', optimize=True)
    text = ',\n'.join(f"  {x}: [\n" + ''.join(f"    {json.dumps(r)},\n" for r in poses[x]) + '  ]' for x in ORDER)
    open(JS, 'w').write("// Made by vehicle-models-draft/lorry/atlas.py: for each container lorry and each of its 24 poses, in the order of the sheet\n// (Models/traffic/lorry/portLorries-*.png): the kingpin's x, y in its 128 px cell, then headL, headR, tailL, tailR from the\n// kingpin, each x, y in the map's pixels and 1 lit or 0 hidden.\n"
                        f"const PORT_LORRY_POSES = Object.freeze({{\n{text},\n}});\n\nif (typeof module !== 'undefined' && module.exports) module.exports = {{ PORT_LORRY_POSES }};\n")
