"""The game's pictures of a boat: python game.py seiner|gillnetter|shrimp|trawler|starferry|junk|yacht|yacht:navy|containership:full|half|empty|tanker OUT [--samples 64] [--views a,b,c,d] [--looks day,night] [--scale 1]

Four views at the game's angle (30 degrees down, along the map's diagonals), all rendered, none mirrored (her name would read
backwards): day, and night - for a fishing boat two frames in which every lamp is a little brighter or dimmer and the water has
moved, for any other boat one steady picture. She is cut
at the waterline; the night frames carry the light on the water round her, fading out within a few metres. Writes
ts_<name>_<view>[__lit|__litb].png and <name>.json (her place on the water, in pixels). The ferry is the same seen
from either end, so two views are all of her: --views a,c.

The night as rendered is her own lamps on a dark hull; the game's is made from it: put the night pictures in
scripts/source-art/shipNights/ and the day ones in Models/, then node scripts/relight-ship-nights.js
(the hull at the night level of every building, her lamps laid over it)."""
import argparse
import importlib
import json
import math
import os
import sys

import bpy
import cv2
import numpy as np
from mathutils import Vector as V
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE]
import boat_kit as B
import boat_look as Y
night = Y.ship_night

# boat: her name in the game, beam, picture size (px; or width, height), metres across it, how far above the water its middle is
BOATS = {'seiner': ('fishingBoat1', 6.5, 512, 34.0, 3.2), 'gillnetter': ('fishingBoat2', 4.36, 256, 19.0, 2.6), 'shrimp': ('fishingBoat3', 6.84, 512, 35.0, 6.0), 'trawler': ('fishingBoat4', 7.36, 512, 38.0, 4.8),
         'starferry': ('starFerry', 9.2, 512, 43.0, 4.2), 'junk': ('redJunk', 5.4, 256, 22.0, 3.7),
         'yacht': ('speedboat1', 5.49, 256, 24.5, 2.4), 'yacht:navy': ('speedboat2', 5.49, 256, 24.5, 2.4),   # after the colon: her pose
         **{f'containership:{p}': (f'cargoShip01-{f}', 48.4, 1024, 284.0, 22.0) for p, f in (('full', 'FullLoad'), ('half', 'HalfLoad'), ('empty', 'Empty'))},
         'jetfoil:port': ('jetfoil1', 9.0, 512, 34.0, 3.4), 'jetfoil:fly': ('jetfoil1fly', 9.4, 512, 34.0, 5.4),   # afloat at the pier; up on her foils
         'tanker': ('oilTanker1', 21.6, 1024, 144.0, 9.0),
         'sanpan1': ('sanpan1', 2.48, 128, 9.2, .75), 'sanpan3': ('sanpan3', 2.45, 128, 9.2, 1.1), 'speedboat4': ('speedboat4', 2.48, 128, 9.2, .8),
         'superyacht': ('superYacht1', 11.0, 1024, 60.0, 7.6),
         'ketch': ('sailboat1', 4.7, 256, 26.0, 7.4), 'sloop': ('sailboat2', 6.32, (256, 512), 25.6, 12.6)}   # tall masts: a picture higher than it is broad
VIEWS = {'a': ((1, -1), 'se'), 'b': ((-1, 1), 'nw'), 'c': ((1, 1), 'sw'), 'd': ((-1, -1), 'ne')}      # where the camera stands; the way her bow points on the screen
REACH = 6.0                                                  # metres of lit water kept round the hull (a ship: a twenty-fifth of her length)


def plane(name, mat, r=300):
    me = bpy.data.meshes.new(name); me.from_pydata([(-r, -r, 0), (r, -r, 0), (r, r, 0), (-r, r, 0)], [], [(0, 1, 2, 3)]); me.materials.append(mat)
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o


def holdout():
    m = bpy.data.materials.new('Holdout'); m.use_nodes = True; t = m.node_tree
    h = t.nodes.new('ShaderNodeHoldout'); t.links.new(h.outputs[0], t.nodes['Material Output'].inputs['Surface']); return m


def steady(lit, other):
    """one night picture of the two, each point as bright as the brighter: only the fishing boats' lights twinkle."""
    a, b = (np.asarray(Image.open(f).convert('RGBA')).astype(np.float32) / 255 for f in (lit, other))
    al = np.maximum(a[..., 3], b[..., 3]); c = np.maximum(a[..., :3] * a[..., 3:], b[..., :3] * b[..., 3:]) / np.maximum(al, 1e-4)[..., None]
    Image.fromarray((np.dstack([np.clip(c, 0, 1), al]) * 255 + .5).astype(np.uint8)).save(lit, optimize=True); os.remove(other)


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('boat'); ap.add_argument('out'); ap.add_argument('--samples', type=int, default=64); ap.add_argument('--views', default='a,b,c,d'); ap.add_argument('--looks', default='day,night'); ap.add_argument('--scale', type=int, default=1)
    a = ap.parse_args(); os.makedirs(a.out, exist_ok=True)
    n, beam, size, ACROSS, mid = BOATS[a.boat]; WPX, HPX = size if isinstance(size, tuple) else (size, size); WPX, HPX = WPX * a.scale, HPX * a.scale; PM = WPX / ACROSS; name, _, pose = a.boat.partition(':'); mod = importlib.import_module(name); L = mod.L
    far, sea_r, reach = max(200, L * 1.2), max(300, L * 2.5), max(REACH, L / 25)
    out = lambda v, s='': os.path.join(a.out, f'ts_{n}_{v}{s}.png')
    meta = {}

    def camera(at):
        look = V((at[0], at[1], math.sqrt(2) * math.tan(math.radians(30)))).normalized()
        cd = bpy.data.cameras.new('Game'); o = bpy.data.objects.new('Game', cd); bpy.context.scene.collection.objects.link(o)
        cd.type = 'ORTHO'; cd.sensor_fit = 'HORIZONTAL'; cd.ortho_scale = ACROSS; cd.clip_end = 5 * far
        o.rotation_euler = (-look).to_track_quat('-Z', 'Y').to_euler(); o.location = V((L / 2, 0, mid)) + look * far
        bpy.context.view_layer.update(); return o

    def pixel(cam, p):
        q = cam.matrix_world.inverted() @ V(p); return [round(WPX / 2 + q.x * PM, 1), round(HPX / 2 - q.y * PM, 1)]

    def offing(cam):
        """how far each pixel's place on the water is from the hull's rectangle, metres."""
        o, x, y = (np.array(pixel(cam, p), float) for p in ((0, 0, 0), (100, 0, 0), (0, 100, 0)))
        M = np.linalg.inv(np.stack([(x - o) / 100, (y - o) / 100], 1))
        g = np.stack(np.meshgrid(np.arange(WPX) + .5, np.arange(HPX) + .5), -1) - o
        w = g @ M.T; dx = np.maximum(np.maximum(-w[..., 0], w[..., 0] - L), 0); dy = np.maximum(np.abs(w[..., 1]) - beam / 2, 0)
        return np.hypot(dx, dy)

    def render(path, samples):
        sc = bpy.context.scene; sc.cycles.samples = samples; sc.render.filepath = path; bpy.ops.render.render(write_still=True)
        return np.asarray(Image.open(path).convert('RGBA')).astype(np.float32) / 255

    for look in a.looks.split(','):
        mod.build(look, pose or 'port'); sc = bpy.context.scene
        sc.render.resolution_x, sc.render.resolution_y = WPX, HPX; sc.render.film_transparent = True; sc.cycles.max_bounces = 4; sc.render.filter_size = 1.2
        cut = plane('Waterline', holdout(), sea_r)
        if look == 'day':
            st = B.K.stage(60, B.K.material('Unused', (.3, .3, .3))); bpy.data.objects.remove(st.objects['Floor']); sun = st.objects['Sun']; fill = st.objects['Fill']
            sun.data.energy = 3.2; sun.data.angle = math.radians(3)
        else:
            sea = [plane(f'Sea {k}', night.water(5.0 * k, Y.SEA), sea_r) for k in (0, 1)]
            bg = sc.world.node_tree.nodes['Background']; sky = bg.inputs['Strength'].default_value
        for v in a.views.split(','):
            at, facing = VIEWS[v]; cam = sc.camera = camera(at)
            c = sorted((pixel(cam, p) for p in ((0, -beam / 2, 0), (L, -beam / 2, 0), (L, beam / 2, 0), (0, beam / 2, 0))), key=lambda p: p[0])
            if look == 'day':
                # the light always from the viewer's left, as on the game's buildings
                r = V((-at[1], at[0], 0)).normalized(); f = V((-at[0], -at[1], 0)).normalized()
                sun.rotation_euler = (r * .75 + f * .55 + V((0, 0, -1.15))).to_track_quat('-Z', 'Y').to_euler(); fill.rotation_euler = (-r * .8 + f * .6 + V((0, 0, -.5))).to_track_quat('-Z', 'Y').to_euler()
                im = render(out(v), a.samples); on = np.flatnonzero((im[..., 3] > .5).any(1))
                edge = max(im[0, :, 3].max(), im[-1, :, 3].max(), im[:, 0, 3].max(), im[:, -1, 3].max())
                if edge > .02: print('CUT OFF at the picture\'s edge:', v)
                meta[f'{n}_{v}'] = {'facing': facing, 'left': c[0], 'front': max(c[1:3], key=lambda p: p[1]), 'right': c[3], 'top': int(on[0])}
                continue
            d = offing(cam); k = np.clip((reach - d) / (reach - .5), 0, 1); k = k * k * (3 - 2 * k)
            fade = lambda q: np.clip(np.minimum(np.arange(q), np.arange(q)[::-1]) / (WPX * .05), 0, 1); k *= fade(HPX)[:, None] * fade(WPX)[None]
            for i, s in enumerate(('__lit', '__litb')):
                Y.flicker(i)
                cut.hide_render, sea[0].hide_render, sea[1].hide_render = False, True, True; bg.inputs['Strength'].default_value = sky
                render(out(v, s), a.samples); night.bloom(out(v, s), WPX / 1024)
                ship = np.asarray(Image.open(out(v, s)).convert('RGBA')).astype(np.float32) / 255
                cut.hide_render = True; sea[i].hide_render = False; bg.inputs['Strength'].default_value = 0
                tmp = os.path.join(a.out, f'water_{n}.png'); w = render(tmp, max(24, a.samples // 2)); os.remove(tmp)
                # the water's picture is light on black: as bright as it is, so opaque
                # and part of it spread, for the light the water itself scatters into the shadow of her side
                wide = cv2.GaussianBlur(w[..., :3], (0, 0), PM * 1.0); c = .4 * w[..., :3] + .75 * wide
                al = np.clip(c.max(-1) * 1.1 - .02, 0, .8) * k; rgb = c / np.maximum(c.max(-1, keepdims=True), 1e-3)
                A = ship[..., 3]; T = A + al * (1 - A)
                C = (ship[..., :3] * A[..., None] + rgb * (al * (1 - A))[..., None]) / np.maximum(T[..., None], 1e-4)
                Image.fromarray((np.dstack([np.clip(C, 0, 1), T]) * 255 + .5).astype(np.uint8)).save(out(v, s), optimize=True)
            if not n.startswith('fishingBoat'): steady(out(v, '__lit'), out(v, '__litb'))
    json.dump(meta, open(os.path.join(a.out, f'{n}.json'), 'w'), indent=1); print(json.dumps(meta))


if __name__ == '__main__':
    main()
