"""The game's pictures of the ship: python game.py OUT [--only a,b] [--samples 40]

Four views at the game's angle (30 degrees down, along the map's diagonals), on 1024 px squares: day, and night:
two halves of her bulbs lit in turn, then put together (steady()), as she must not flicker (2026-12-29). The hull is cut at the waterline; the night frames carry the light on the
water in front of the ship. Writes ts_floatingRestaurant1_<view>[__lit|__litb].png and views.json (where the ship meets the
water, in pixels). A night frame needs the day picture of its view in OUT.
The night pictures go in scripts/source-art/shipNights/; node scripts/relight-ship-nights.js makes the game's from them."""
import argparse
import json
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Vector as V
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE]
import build_jumbo as B
import ship_night as night

SIZE, ACROSS = 1024, 80.0                                    # pixels, metres
# view: where the camera stands, the way the entrance faces on the screen
VIEWS = {'a': ((1, -1), 'sw'), 'b': ((-1, -1), 'se'), 'c': ((-1, 1), 'ne'), 'd': ((1, 1), 'nw')}
HULL = (-38.0, -3.4, 38.0, 21.4)                             # the ship on the water: x0, y0, x1, y1
CENTRE = V((0, (HULL[1] + HULL[3]) / 2, 0))


def steady(lit, other):
    """One night picture of the two: each point as bright as the brighter; the second file is removed."""
    a, b = (np.asarray(Image.open(f).convert('RGBA')).astype(np.float32) / 255 for f in (lit, other))
    al = np.maximum(a[..., 3], b[..., 3]); c = np.maximum(a[..., :3] * a[..., 3:], b[..., :3] * b[..., 3:]) / np.maximum(al, 1e-4)[..., None]
    Image.fromarray((np.dstack([np.clip(c, 0, 1), al]) * 255 + .5).astype(np.uint8)).save(lit, optimize=True); os.remove(other)


def camera(at):
    look = V((at[0], at[1], math.sqrt(2) * math.tan(math.radians(30)))).normalized()
    cd = bpy.data.cameras.new('Game'); o = bpy.data.objects.new('Game', cd); bpy.context.scene.collection.objects.link(o)
    cd.type = 'ORTHO'; cd.ortho_scale = ACROSS; cd.clip_end = 1000
    o.rotation_euler = (-look).to_track_quat('-Z', 'Y').to_euler(); o.location = CENTRE + V((0, 0, 1.0)) + look * 200
    bpy.context.view_layer.update()
    return o


def pixel(cam, p):
    q = cam.matrix_world.inverted() @ V(p)
    return [round(SIZE / 2 + q.x * SIZE / ACROSS, 1), round(SIZE / 2 - q.y * SIZE / ACROSS, 1)]


def render(path, samples):
    sc = bpy.context.scene
    sc.cycles.samples = samples; sc.render.filepath = path; bpy.ops.render.render(write_still=True)
    return np.asarray(Image.open(path).convert('RGBA')).astype(np.float32) / 255


def near(day, lit):
    """keep the light on the water within a tile and a half of the hull: past that is somebody's quay."""
    hull = np.asarray(Image.open(day).convert('RGBA'))[..., 3] > 127
    im = np.asarray(Image.open(lit).convert('RGBA')).astype(np.float32)
    foot = np.where(hull.any(0), SIZE - 1 - hull[::-1].argmax(0), -1).astype(np.float32); on = np.flatnonzero(foot >= 0)
    foot = np.interp(np.arange(SIZE), on, foot[on]); foot = np.convolve(np.pad(foot, 30, 'edge'), np.ones(61) / 61, 'valid')
    d = np.arange(SIZE)[:, None] - foot[None]
    k = np.clip((250 - d) / 190, 0, 1); k = k * k * (3 - 2 * k)
    im[..., 3] *= np.where(hull, 1, k)
    Image.fromarray((im + .5).clip(0, 255).astype(np.uint8)).save(lit, optimize=True)


def plane(name, mat):
    me = bpy.data.meshes.new(name); me.from_pydata([(-300, -300, 0), (300, -300, 0), (300, 300, 0), (-300, 300, 0)], [], [(0, 1, 2, 3)]); me.materials.append(mat)
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o


def holdout():
    m = bpy.data.materials.new('Holdout'); m.use_nodes = True; t = m.node_tree
    h = t.nodes.new('ShaderNodeHoldout'); t.links.new(h.outputs[0], t.nodes['Material Output'].inputs['Surface']); return m


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('out'); ap.add_argument('--only', default='a,b,c,d'); ap.add_argument('--samples', type=int, default=40); ap.add_argument('--looks', default='day,night')
    a = ap.parse_args(); os.makedirs(a.out, exist_ok=True)
    out = lambda v, s='': os.path.join(a.out, f'ts_floatingRestaurant1_{v}{s}.png')
    views = {}
    for look in a.looks.split(','):
        B.build(look); sc = bpy.context.scene
        sc.render.resolution_x = sc.render.resolution_y = SIZE; sc.render.film_transparent = True; sc.cycles.max_bounces = 4
        cut = plane('Waterline', holdout())
        if look == 'day':
            st = B.K.stage(60, B.K.material('Unused', (.3, .3, .3))); bpy.data.objects.remove(st.objects['Floor']); sun = st.objects['Sun']; fill = st.objects['Fill']
            sun.data.energy = 3.1; sun.data.angle = math.radians(3)
        else:
            sea = [plane(f'Sea {k}', night.water(5.0 * k, (0, 0, 0))) for k in (0, 1)]
            bg = sc.world.node_tree.nodes['Background']; sky = bg.inputs['Strength'].default_value
        for v in a.only.split(','):
            at, facing = VIEWS[v]
            cam = sc.camera = camera(at)
            x0, y0, x1, y1 = HULL
            c = sorted((pixel(cam, p) for p in ((x0, y0, 0), (x1, y0, 0), (x1, y1, 0), (x0, y1, 0))), key=lambda p: p[0])
            views[v] = {'facing': facing, 'left': c[0], 'right': c[3], 'front': max(c[1:3], key=lambda p: p[1])}
            if look == 'day':
                # the light always from the viewer's left, as on the game's buildings
                r = V((-at[1], at[0], 0)).normalized(); f = V((-at[0], -at[1], 0)).normalized()
                sun.rotation_euler = (r * .75 + f * .55 + V((0, 0, -1.15))).to_track_quat('-Z', 'Y').to_euler(); fill.rotation_euler = (-r * .8 + f * .6 + V((0, 0, -.5))).to_track_quat('-Z', 'Y').to_euler()
                render(out(v), a.samples)
                continue
            for k, s in enumerate(('__lit', '__litb')):
                night.twinkle({n: bpy.data.materials[n] for n in ('bulb', 'amber')}, k)
                cut.hide_render, sea[0].hide_render, sea[1].hide_render = False, True, True; bg.inputs['Strength'].default_value = sky
                render(out(v, s), a.samples); night.bloom(out(v, s), .55)
                ship = np.asarray(Image.open(out(v, s)).convert('RGBA')).astype(np.float32) / 255
                cut.hide_render = True; sea[k].hide_render = False; bg.inputs['Strength'].default_value = 0
                w = render(os.path.join(a.out, 'water.png'), 24)
                # the water's picture is light on black: as bright as it is, so opaque
                al = np.clip(w[..., :3].max(-1) * 1.15 - .03, 0, .85); rgb = w[..., :3] / np.maximum(w[..., :3].max(-1, keepdims=True), 1e-3)
                m = SIZE; yy = np.arange(m)[:, None] / m; xx = np.arange(m)[None] / m
                al *= np.clip((1 - yy) / .10, 0, 1) * np.clip(xx / .05, 0, 1) * np.clip((1 - xx) / .05, 0, 1)
                A = ship[..., 3]; T = A + al * (1 - A)
                C = (ship[..., :3] * A[..., None] + rgb * (al * (1 - A))[..., None]) / np.maximum(T[..., None], 1e-4)
                Image.fromarray((np.dstack([np.clip(C, 0, 1), T]) * 255 + .5).astype(np.uint8)).save(out(v, s), optimize=True)
                near(out(v), out(v, s))
            steady(out(v, '__lit'), out(v, '__litb'))
    if os.path.exists(os.path.join(a.out, 'water.png')): os.remove(os.path.join(a.out, 'water.png'))
    json.dump(views, open(os.path.join(a.out, 'views.json'), 'w'), indent=1); print(json.dumps(views))


if __name__ == '__main__':
    main()
