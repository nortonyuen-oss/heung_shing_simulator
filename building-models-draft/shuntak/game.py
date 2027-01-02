"""The game's pictures of a building as large as several lots: python game.py shuntak|ferry|terminal|gateway OUT [--only a,b] [--looks day,night] [--samples 40]

Four views at the game's angle (30 degrees down, along the map's diagonals). The picture is drawn whole, then cut into
square lots of four tiles by where each visible point stands, so that the pieces join without a seam and each sorts on
its own among the buildings round it. Writes OUT/<name>-<view><part>.png and OUT/night/ of the same names, all on
power-of-two canvases, and OUT/<name>.json: where each piece's lot corners lie, in its pixels.

view: a, the front (sea) side faces lower left; b, lower right; c, upper right; d, upper left."""
import argparse
import importlib
import json
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Vector as V
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', 'harbourcity'), os.path.join(HERE, '..', 'bankofchina'), os.path.join(HERE, '..', 'hsbc'), os.path.join(HERE, '..', 'ifc'), os.path.join(HERE, '..', 'connaught'), os.path.join(HERE, '..', 'stadium'), os.path.join(HERE, '..', 'legco'), os.path.join(HERE, '..', 'temple'), os.path.join(HERE, '..', 'hospital'), os.path.join(HERE, '..', 'expo'), os.path.join(HERE, '..', 'university'), os.path.join(HERE, '..', 'timessquare')]
import shuntak as T
import boat_kit as B
import city
import vehicle_kit as K
import importlib.util
spec = importlib.util.spec_from_file_location('boat_lines', os.path.join(HERE, '..', '..', 'vehicle-models-draft', 'boats', 'lines.py')); L = importlib.util.module_from_spec(spec); spec.loader.exec_module(L)

TILE, DIAG = 20.0, 20 * math.sqrt(2); PART = 4; ACROSS = 1024                  # metres a tile; pixels across a four-tile lot
PX = ACROSS / (PART * DIAG)                                                     # pixels a metre
# view: where the camera stands. X runs west, the front looks to -Y
VIEWS = {'a': (1, -1), 'b': (-1, -1), 'c': (-1, 1), 'd': (1, 1)}


def rig(at, centre, size):
    look = V((*at, math.sqrt(2) * math.tan(math.radians(30)))).normalized(); cd = bpy.data.cameras.new('Game'); o = bpy.data.objects.new('Game', cd); bpy.context.scene.collection.objects.link(o)
    cd.type = 'ORTHO'; cd.ortho_scale = max(size) / PX; cd.clip_end = 3000; o.rotation_euler = (-look).to_track_quat('-Z', 'Y').to_euler(); o.location = centre + look * 900
    sc = bpy.context.scene; sc.camera = o; sc.render.resolution_x, sc.render.resolution_y = size; sc.render.resolution_percentage = 100; bpy.context.view_layer.update(); return o, look


def shot(path, samples, reuse=False):
    sc = bpy.context.scene; sc.cycles.samples = samples; sc.render.filepath = path
    if not (reuse and os.path.exists(path)): bpy.ops.render.render(write_still=True)
    return np.asarray(Image.open(path).convert('RGBA')).astype(np.float32) / 255


def bloom(rgb, al, k, named, lamps, tint):
    """the soft light round the lines of light, over the building and a little way out into the air."""
    import cv2
    lamp = np.array([lamps.get(q, 0.0) for q in named] + [0.0], np.float32)[np.clip(k - 1, -1, len(named) - 1)]; lamp[k < 1] = 0
    soft = sum(w * cv2.GaussianBlur(lamp, (0, 0), s * PX / 7.24) for s, w in ((3.2, .55), (9, .42), (26, .30))).clip(0, 1); g = soft[..., None] * np.array(tint, np.float32); out = 1 - (1 - rgb * al[..., None]) * (1 - g)
    a = np.maximum(al, np.where(soft > .012, soft, 0)); return np.clip(out / np.maximum(a, 1e-3)[..., None], 0, 1), a


def flares(rgb, al, banks, pix, tint):
    """floodlights seen from the town: a glare at each bank that faces the viewer, and a thin shaft of light down to the turf it is turned at."""
    import cv2
    H, W = al.shape; u = PX / 7.24; core, air, shaft = (np.zeros((H, W), np.float32) for _ in range(3))
    for p, q, e in banks:
        a, c = np.array(pix(p)[:2], np.float64), np.array(pix(q)[:2], np.float64); cv2.circle(core, tuple(int(round(v)) for v in a), max(1, round(4.5 * u)), float(e), -1); cv2.circle(air, tuple(int(round(v)) for v in a), max(1, round(13 * u)), float(e), -1)
        d = c - a; n = np.array((-d[1], d[0])) / max(1, np.hypot(*d)); one = np.zeros((H, W), np.float32)
        for k in range(14): s0, s1 = k / 14, (k + 1) / 14; w0, w1 = (5 + 40 * s0) * u, (5 + 40 * s1) * u; cv2.fillConvexPoly(one, np.array([a + d * s0 + n * w0, a + d * s1 + n * w1, a + d * s1 - n * w1, a + d * s0 - n * w0]).round().astype(np.int32), float(e * (1 - s0) ** 1.3))
        shaft = 1 - (1 - shaft) * (1 - .10 * cv2.GaussianBlur(one, (0, 0), 5 * u))
    soft = (.95 * cv2.GaussianBlur(core, (0, 0), 2.2 * u) + .60 * cv2.GaussianBlur(air, (0, 0), 11 * u) + .45 * cv2.GaussianBlur(air, (0, 0), 30 * u) + shaft).clip(0, 1) * np.where(al > .5, 1, .6)
    g = soft[..., None] * np.array(tint, np.float32); out = 1 - (1 - rgb * al[..., None]) * (1 - g); a = np.maximum(al, np.where(soft > .012, soft, 0)); return np.clip(out / np.maximum(a, 1e-3)[..., None], 0, 1), a


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('model'); ap.add_argument('out'); ap.add_argument('--only', default='a,b,c,d'); ap.add_argument('--looks', default='day,night'); ap.add_argument('--samples', type=int, default=32); ap.add_argument('--whole', action='store_true', help='keep the uncut picture too'); ap.add_argument('--reuse', action='store_true', help='cut again the pictures already rendered in OUT')
    a = ap.parse_args(); M = importlib.import_module(a.model); import looks; looks.ground()
    if hasattr(M, 'FOOT'): M.FOOT = M.BASE - 1.2
    global PX; PX = getattr(M, 'ACROSS', ACROSS) / (PART * DIAG); edge, drop = getattr(M, 'EDGE', 0), getattr(M, 'DROP', 0)         # a smaller scale, a margin round the lot and room below it, for what reaches out of the lot
    x0, y0, x1, y1 = M.LOT; base = getattr(M, 'BASE', -.82); nx, ny = round((x1 - x0) / TILE), round((y1 - y0) / TILE); cuts = getattr(M, 'PIECES', [(i, j, i + PART, j + PART) for j in range(0, ny, PART) for i in range(0, nx, PART)]); tall = getattr(M, 'TALL', 168)
    os.makedirs(os.path.join(a.out, 'night'), exist_ok=True); corners = {}
    for look in a.looks.split(','):
        coll = M.build(look); sc = bpy.context.scene; sc.render.film_transparent = True; sc.cycles.max_bounces = 4; sc.cycles.use_denoising = True
        obs = [o for o in coll.objects if o.type == 'MESH']; named = [o.data.materials[0].name.split('.')[0] for o in obs]
        if look == 'day':
            st = B.K.stage(300, B.K.material('Unused', (.3, .3, .3))); bpy.data.objects.remove(st.objects['Floor']); sun, fill = st.objects['Sun'], st.objects['Fill']; sun.data.energy = 3.3; sun.data.angle = math.radians(1.5)
        W = round((nx + ny) * PX * DIAG / 2); H = round(W / 2 + tall * math.cos(math.radians(30)) * PX) + 40; H += H % 2; lot = W; W += 2 * edge; H += drop
        kept = {}; layers = M.LAYERS(coll) if hasattr(M, 'LAYERS') else [('', None)]                                # LAYERS: the model in parts that are drawn apart, each lit and shaded by the rest: [(name, its objects)]
        if hasattr(M, 'LAYERS'): obs = [o for o in coll.objects if o.type == 'MESH']; named = [o.data.materials[0].name.split('.')[0] for o in obs]
        def only(part, rest): [setattr(o, rest, (o in part) == (rest == 'visible_camera')) for o in obs] if part is not None else None
        for v in a.only.split(','):
            at = VIEWS[v]; c = V(((x0 + x1) / 2, (y0 + y1) / 2, base)); up = (H / 2 - lot / 4 - 20 - drop) / PX                # the lot's front corner 20 px from the foot of the picture
            cam, way = rig(at, c + V((0, 0, up / math.cos(math.radians(30)))), (W, H)); inv = cam.matrix_world.inverted()
            pix = lambda p, inv=inv: ((inv @ V(p)).x * PX + W / 2, H / 2 - (inv @ V(p)).y * PX)
            if look == 'day':
                r = V((-at[1], at[0], 0)).normalized(); f = V((-at[0], -at[1], 0)).normalized()                       # the light from the viewer's left, as on the game's buildings
                sun.rotation_euler = (r * .75 + f * .55 + V((0, 0, -1.15))).to_track_quat('-Z', 'Y').to_euler(); fill.rotation_euler = (-r * .8 + f * .6 + V((0, 0, -.5))).to_track_quat('-Z', 'Y').to_euler()
            for layer, part in layers: only(part, 'visible_camera'); kept[v, layer] = shot(os.path.join(a.out, f'{a.model}{layer}-{v}-{look}-raw.png'), a.samples, a.reuse), cam, pix, part
        if hasattr(M, 'LAYERS'): [setattr(o, 'visible_camera', True) for o in obs]
        # depth, normals and which material, from the same cameras
        mats = [L.flat('Depth', L.depth), L.flat('Normal', L.normal), L.flat('Which', L.which(obs))]; sc.render.film_transparent = False
        for (v, layer), (im, cam, pix, part) in kept.items():
            only(part, 'hide_render'); sc.camera = cam; sc.cycles.samples = 1; sc.render.filter_size = .01; sc.cycles.use_denoising = False; sc.world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0; sc.view_settings.view_transform = 'Raw'
            keep = sc.render.image_settings.file_format; sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_depth = '32'; got = []
            for m in mats:
                for o in obs: o.data.materials.clear(); o.data.materials.append(m)
                sc.render.filepath = os.path.join(a.out, f'm{os.getpid()}.exr'); bpy.ops.render.render(write_still=True); got.append(L.read(sc.render.filepath, (W, H)))
            os.remove(os.path.join(a.out, f'm{os.getpid()}.exr')); z = got[0][..., 0].copy(); z[z <= 0] = 5000; n = got[1] * 2 - 1; k = np.rint(got[2][..., 0]).astype(int)
            rgb, al = im[..., :3], im[..., 3]
            bare = getattr(M, 'BARE', ())
            if look == 'day': rgb = city.grade(city.ink(rgb, z, n, k, named, bare=bare), (al > .5))
            else: rgb = city.ink(rgb, z, n, k, named, bare=bare)
            halo = getattr(M, 'GLOW', None) if look == 'night' else None
            for lamps, tint in (halo if halo and isinstance(halo[0], tuple) else [halo] if halo else []): rgb, al = bloom(rgb, al, k, named, lamps, tint)
            if look == 'night' and getattr(M, 'FLARES', None): rgb, al = flares(rgb, al, [(p, q, e) for p, q, e, s in M.FLARES if (1 if v == 'a' else -1) * s < 0], pix, (.96, 1.0, .97))
            # where each visible point stands: back along the ray
            R = np.array(cam.matrix_world.to_3x3()); o = np.array(cam.matrix_world.translation); u = (np.arange(W) + .5 - W / 2) / PX; w = (H / 2 - np.arange(H) - .5) / PX
            P = o + u[None, :, None] * R[:, 0] + w[:, None, None] * R[:, 1] - np.where(z < 4000, z, 900)[..., None] * R[:, 2]
            tx, ty = (P[..., 0] - x0) / TILE, (P[..., 1] - y0) / TILE; part = np.argmin([np.hypot(np.maximum(0, np.maximum(a0 - tx, tx - a1)), np.maximum(0, np.maximum(b0 - ty, ty - b1))) for a0, b0, a1, b1 in cuts], 0); part[(z > 4000) & (len(cuts) > 1)] = -1          # the piece it stands on, or the nearest
            import cv2
            if a.whole: Image.fromarray((np.dstack([rgb, al]) * 255 + .5).clip(0, 255).astype(np.uint8)).save(os.path.join(a.out, f'{a.model}{layer}-{v}-{look}.png'))
            for q, (a0, b0, a1, b1) in enumerate(cuts):
                m = cv2.dilate((part == q).astype(np.uint8), np.ones((5, 5), np.uint8)).astype(np.float32); A = al * m                       # two pixels over its neighbours': no seam
                cs = [pix((x0 + s * TILE, y0 + t * TILE, base)) for s, t in ((a0, b0), (a1, b0), (a1, b1), (a0, b1))]
                left, right, front = min(cs), max(cs), max(cs, key=lambda c: c[1]); cw, ch = (getattr(M, 'WIDE', 512), getattr(M, 'HIGH', 512)) if (a1 - a0) * (b1 - b0) <= 4 else (getattr(M, 'WIDE', 1024), getattr(M, 'HIGH', 2048 if tall > 60 else 1024))
                X, Y = round((left[0] + right[0]) / 2 - cw / 2), round(front[1] + 8 + drop - ch); out = np.zeros((ch, cw, 4), np.float32); sy, sx = max(0, Y), max(0, X); ey, ex = min(H, Y + ch), min(W, X + cw)
                out[sy - Y:ey - Y, sx - X:ex - X] = np.dstack([rgb, A])[sy:ey, sx:ex]; name = f'{a.model}{layer}-{v}{q + 1}'
                if hasattr(M, 'FINISH'): out = M.FINISH(layer, out, [(x - X, y - Y) for x, y in cs])
                Image.fromarray((out * 255 + .5).clip(0, 255).astype(np.uint8)).save(os.path.join(a.out, *(['night'] if look == 'night' else []), name + '.png'), optimize=True)
                corners[name] = {s: [round(e[0] - X, 2), round(e[1] - Y, 2)] for s, e in (('left', left), ('front', front), ('right', right))} | {'size': [cw, ch]}
            sc.render.image_settings.file_format = keep
            print('view', v, layer, look, flush=True)
    json.dump(corners, open(os.path.join(a.out, f'{a.model}-{"".join(a.only.split(","))}.json'), 'w'), indent=1)


if __name__ == '__main__':
    main()
