"""A boat's line drawing from her measured model, hidden lines left out: python lines.py BOAT OUT.png TITLE [--dims FILE.json]

Four square views (port side, above, ahead, astern) to one scale. A line is drawn where the depth jumps, where a surface
turns sharply and where one material meets another. FILE.json holds the sizes written on it, boat metres in each view:
[["port", [x, y, z], [x, y, z], "text", dx, dy], ...] with dx, dy moving the text, in pixels of the finished page."""
import argparse
import importlib
import json
import math
import os
import sys
import tempfile

import bpy
import cv2
import numpy as np
from mathutils import Vector as V
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE]
import boat_kit as B

SS = 2
REACH, FAR, STEP = 60, 200, .035                          # where the camera stands, what counts as nothing there, how deep a step is drawn (metres)
FONT = '/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc'
TINT = {'glass': (214, 224, 232), 'clear': (232, 238, 242), 'tint': (214, 224, 232), 'smoke': (214, 224, 232)}


def flat(name, wire):
    """a material that glows with what `wire` puts on it: its colour is a measurement, not paint."""
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear()
    o, e = t.nodes.new('ShaderNodeOutputMaterial'), t.nodes.new('ShaderNodeEmission'); t.links.new(e.outputs[0], o.inputs[0]); wire(t, e); return m


def normal(t, e):
    g, a = t.nodes.new('ShaderNodeNewGeometry'), t.nodes.new('ShaderNodeVectorMath'); a.operation = 'MULTIPLY_ADD'; a.inputs[1].default_value = (.5,) * 3; a.inputs[2].default_value = (.5,) * 3
    t.links.new(g.outputs['Normal'], a.inputs[0]); t.links.new(a.outputs[0], e.inputs['Color'])


def depth(t, e):
    c = t.nodes.new('ShaderNodeCameraData'); t.links.new(c.outputs['View Z Depth'], e.inputs['Color'])


def which(obs):
    def wire(t, e): i = t.nodes.new('ShaderNodeObjectInfo'); t.links.new(i.outputs['Object Index'], e.inputs['Color'])
    for k, o in enumerate(obs): o.pass_index = k + 1
    return wire


def read(path, size):
    i = bpy.data.images.load(path); i.colorspace_settings.name = 'Non-Color'; a = np.empty(size[0] * size[1] * 4, np.float32); i.pixels.foreach_get(a); bpy.data.images.remove(i)
    return a.reshape(size[1], size[0], 4)[::-1, :, :3]


def measure(obs, way, at, wide, size, mats):
    """depth, normals and material over the picture, one ray a pixel."""
    sc = bpy.context.scene; cam = bpy.data.objects.new('Lines', bpy.data.cameras.new('Lines')); sc.collection.objects.link(cam); sc.camera = cam
    way = V(way); cam.data.type = 'ORTHO'; cam.data.clip_end = 3000; w, h = size; cam.data.ortho_scale = wide * max(1, h / w)
    q = (-way).to_track_quat('-Z', 'Y') if abs(way.z) < .9 else V((0, 0, -1)).to_track_quat('-Z', 'Y')
    cam.rotation_euler = q.to_euler(); cam.location = V(at) + way * REACH
    sc.render.resolution_x, sc.render.resolution_y = w, h; sc.render.resolution_percentage = 100; sc.cycles.samples = 1; sc.render.filter_size = .01; sc.cycles.use_denoising = False
    sc.world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0
    sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_depth = '32'; sc.view_layers[0].use_pass_combined = True
    out = []
    with tempfile.TemporaryDirectory() as d:
        for k, m in enumerate(mats):
            for o in obs: o.data.materials.clear(); o.data.materials.append(m)
            sc.render.filepath = f'{d}/{k}.exr'; bpy.ops.render.render(write_still=True); out.append(read(sc.render.filepath, size))
    z = out[0][..., 0].copy(); z[z <= 0] = FAR
    return z, out[1] * 2 - 1, np.rint(out[2][..., 0]).astype(int)


def draw(z, n, k, names, px):
    """the drawn picture: px, pixels a metre."""
    far = FAR - 50; ink = np.zeros(z.shape); fine = np.zeros(z.shape)
    for ax in (0, 1):
        a = lambda A, i: np.roll(A, -i, ax)
        jump = np.abs(a(z, 1) - z); bend = np.abs(a(z, 1) - 2 * z + a(z, -1)); cut = (bend > STEP) & (jump > STEP) & ((bend > .6 * jump) | (STEP < .05))
        out = (a(z, 1) > far) != (z > far); same = ~out & (z < far)
        turn = same & ((a(n, 1) * n).sum(-1) < math.cos(math.radians(24))); mat = same & (a(k, 1) != k)
        for m, t in ((cut | out, ink), (turn | mat, fine)):
            m = m.copy(); m[-2:], m[:2] = False, False; m[:, -2:], m[:, :2] = False, False; t[m] = 1
    ink = cv2.dilate(ink, np.ones((2, 2)))
    im = np.full(z.shape + (3,), 255.)
    for i, nm in enumerate(names):
        if nm in TINT: im[k == i + 1] = TINT[nm]
    for m, c in ((fine, (92, 100, 110)), (ink, (20, 24, 30))): im = im * (1 - m[..., None]) + np.array(c) * m[..., None]
    return im.astype(np.uint8)


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('boat'); ap.add_argument('out'); ap.add_argument('title'); ap.add_argument('--dims'); ap.add_argument('--ship', action='store_true'); ap.add_argument('--note', default='1:1 實際尺寸（米），按相片反推鏡頭量度'); ap.add_argument('--scale', type=int, default=62)
    ap.add_argument('--box', default='-1,21,-3,3,-2.6,20'); a = ap.parse_args()                     # x, y and z the views reach over
    global REACH, FAR, STEP
    if a.ship: REACH, FAR, STEP = 400, 900, .10
    M = importlib.import_module(a.boat); coll = M.build('grey'); obs = [o for o in coll.objects if o.type == 'MESH']; names = [o.data.materials[0].name.split('.')[0] for o in obs]
    x0, x1, y0, y1, z0, z1 = map(float, a.box.split(',')); K = a.scale; px = K * SS; G = 60
    mats = [flat('Depth', depth), flat('Normal', normal), flat('Which', which(obs))]; c = ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
    w, h, b = round((x1 - x0) * K), round((z1 - z0) * K), round((y1 - y0) * K)
    W, H = w + 2 * b + 4 * G, h + b + 3 * G + 60; page = Image.new('RGB', (W * SS, H * SS), 'white'); d = ImageDraw.Draw(page)
    place = {'port': (G, 90 + G), 'top': (G, 90 + G + h + G), 'bow': (2 * G + w, 90 + G), 'stern': (3 * G + w + b, 90 + G)}
    way = {'port': (0, 1, 0), 'top': (0, 0, 1), 'bow': (1, 0, 0), 'stern': (-1, 0, 0)}; size = {'port': (w, h), 'top': (w, b), 'bow': (b, h), 'stern': (b, h)}
    flat_at = {'port': lambda p: (x1 - p[0], z1 - p[2]), 'top': lambda p: (x1 - p[0], p[1] - y0), 'bow': lambda p: (p[1] - y0, z1 - p[2]), 'stern': lambda p: (y1 - p[1], z1 - p[2])}
    for v in ('port', 'top', 'bow', 'stern'):
        s = tuple(q * SS for q in size[v]); I = draw(*measure(obs, way[v], c, s[0] / px, s, mats), names, px)
        if v == 'top': I = I[::-1, ::-1]                                                 # her bow to the left, her port side below, under the side view
        page.paste(Image.fromarray(I), tuple(q * SS for q in place[v]))
    T = lambda x, y, t, s, a_, c_: d.text((x * SS, y * SS), t, font=ImageFont.truetype(FONT, s * SS), fill=c_, anchor=a_)
    at = lambda v, p: tuple(place[v][i] + flat_at[v](p)[i] * K for i in (0, 1)); BLUE, SEA = (30, 60, 120), (40, 110, 190)
    T(30, 28, a.title, 46, 'la', (20, 24, 30)); T(W - 30, 42, a.note, 28, 'ra', (110, 118, 128))
    for v, t in (('port', '左舷'), ('top', '俯視'), ('bow', '船頭'), ('stern', '船尾')):
        x, y = place[v]; T(x - 20, y - 30, t, 32, 'la', (20, 24, 30))
        if v != 'top': q = y + z1 * K; d.line([v_ * SS for v_ in (x, q, x + size[v][0], q)], fill=SEA, width=SS)
    for v, p, q, t, dx, dy in json.load(open(a.dims)) if a.dims else []:
        P, Q = at(v, p), at(v, q); d.line([c_ * SS for c_ in (*P, *Q)], fill=BLUE, width=SS)
        for x, y in (P, Q): d.line([c_ * SS for c_ in ((x, y - 10, x, y + 10) if abs(P[1] - Q[1]) < 1 else (x - 10, y, x + 10, y))], fill=BLUE, width=SS)
        T((P[0] + Q[0]) / 2 + dx, (P[1] + Q[1]) / 2 + dy, t, 28, 'mm', BLUE)
    page.resize((W, H), Image.LANCZOS).save(a.out)


if __name__ == '__main__':
    main()
