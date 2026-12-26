"""機場快綫 (Airport Express) cars for the game's surface metro, from the Blender renders.

ael_car_sprites.py renders the front and middle cars from eight ways round (640 px a view, 16 px
across a metre along a map axis) and, with --mask, the same views flat: window glass red, the white
lamp lenses green. This turns them into the game's metro car pictures, as
scripts/prepare-metro-train-assets.py does for the M-Train and K-Train, as the 'ael' design (metro.js METRO_TRAIN_DESIGNS):

- the front car's eight views are the cab cars: fall_cabNear (its cab to the SE, the near end of a
  car lying down-right), fall_cabFar (NW), rise_cabNear (SW), rise_cabFar (NE), horiz_cabR (E),
  horiz_cabL (W), vert_cabNear (S), vert_cabFar (N); the middle car's SE, SW, E and S views the mids;
- each the size of the game's cars: a 24 m car drawn the 22.5 m of the slot an MTR car fills (the
  game draws every car 1.3 times that, METRO_SURFACE.carDrawScale), on a 512-px tile - 0.75 of the
  render. The cross-section scales with it, so the car keeps its proportions;
- the anchor (where the car's middle sits on the rails) is the render's middle, its origin;
- the diagonal views sheared for the slopes and turned for the crossovers by the M-Train's own
  `sheared` / `yawed`;
- `_lit`: the windows lit at night (the mask's glass), as the M-Train's are drawn;
- `lamps`: the white lamp lenses the cab views show (not cabFar, a cab facing away).

Writes Models/metroTrain/car_ael_<name>.png (+ _lit) and metro-train-art-ael.js.

Run after the renders:
  Blender -b -P scripts/blender/ael_car_sprites.py -- --cars front,middle
  Blender -b -P scripts/blender/ael_car_sprites.py -- --cars front,middle --mask --samples 16
  .venv/bin/python -B scripts/blender/ael_game_art.py
"""
import importlib.util
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'scripts/source-art/ael'
OUT = ROOT / 'Models/metroTrain'
ART_JS = ROOT / 'metro-train-art-ael.js'

spec = importlib.util.spec_from_file_location('metro_train', ROOT / 'scripts/prepare-metro-train-assets.py')
mt = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mt)

RENDER_PX_M_AXIS = float(np.hypot(16, 8))     # the render's px a metre along a map axis
SCALE = (mt.CAR_M / 24.0) * (mt.PX_M_AXIS / RENDER_PX_M_AXIS)

VIEWS = {
    'fall_cabNear': ('front', 'se'), 'fall_cabFar': ('front', 'nw'), 'fall_mid': ('middle', 'se'),
    'rise_cabNear': ('front', 'sw'), 'rise_cabFar': ('front', 'ne'), 'rise_mid': ('middle', 'sw'),
    'horiz_cabR': ('front', 'e'), 'horiz_cabL': ('front', 'w'), 'horiz_mid': ('middle', 'e'),
    'vert_cabNear': ('front', 's'), 'vert_cabFar': ('front', 'n'), 'vert_mid': ('middle', 's'),
}


def resized(im):
    """Scaled by SCALE with the alpha premultiplied (no dark fringe)."""
    w, h = im.size
    size = (round(w * SCALE), round(h * SCALE))
    return im.convert('RGBa').resize(size, Image.LANCZOS).convert('RGBA')


def load_view(car, d):
    art = Image.open(SRC / car / f'ael_{car}_{d}.png').convert('RGBA')
    mask = Image.open(SRC / car / f'ael_{car}_{d}_mask.png').convert('RGBA')
    assert art.size == mask.size, (car, d)
    cx, cy = art.size[0] / 2, art.size[1] / 2          # the car's origin, the render's middle
    art, mask = resized(art), resized(mask)
    a = np.asarray(art)
    ys, xs = np.nonzero(a[..., 3] > 0)
    box = (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)
    return {'img': art.crop(box), 'mask': mask.crop(box), 'ax': cx * SCALE - box[0], 'ay': cy * SCALE - box[1]}


def lit_from(car):
    """The night light: the glass of the mask (red, as far as the car itself covers it), warm white
    with the picture's own colour faintly through, as the M-Train's lit_of() draws it."""
    a = np.asarray(car['img']).astype(np.float32)
    m = np.asarray(car['mask']).astype(np.float32)
    glass = (m[..., 0] / 255.0) * (m[..., 3] / 255.0)
    glass = np.clip((glass - 0.25) / 0.5, 0, 1)
    glass = np.asarray(Image.fromarray((glass * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.5)), np.float32) / 255.0
    out = np.zeros(a.shape, np.float32)
    out[..., :3] = mt.LIT_RGB * 0.75 + a[..., :3] * 0.25
    out[..., 3] = glass * (a[..., 3] / 255.0) * 235
    return Image.fromarray(out.clip(0, 255).astype(np.uint8), 'RGBA')


def lamps_from(mask):
    """The white lamp lenses (green in the mask) the picture shows: up to two, the biggest, each its
    middle in the picture's px."""
    m = np.asarray(mask).astype(np.float32)
    on = (m[..., 1] > 110) & (m[..., 3] > 110) & (m[..., 1] > m[..., 0] + 40)
    seen = np.zeros_like(on)
    blobs = []
    for y0, x0 in zip(*np.nonzero(on)):
        if seen[y0, x0]:
            continue
        stack, comp = [(y0, x0)], []
        seen[y0, x0] = True
        while stack:
            y, x = stack.pop()
            comp.append((y, x))
            for yy, xx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1), (y + 1, x + 1), (y - 1, x - 1), (y + 1, x - 1), (y - 1, x + 1)):
                if 0 <= yy < on.shape[0] and 0 <= xx < on.shape[1] and on[yy, xx] and not seen[yy, xx]:
                    seen[yy, xx] = True
                    stack.append((yy, xx))
        if len(comp) >= 2:
            ys, xs = zip(*comp)
            blobs.append((len(comp), float(np.mean(xs)), float(np.mean(ys))))
    blobs.sort(reverse=True)
    return [[round(x, 1), round(y, 1)] for _, x, y in blobs[:2]]


def with_layers(car, fn):
    """`fn` (mt.sheared / mt.yawed with its arguments) on the picture and, the same way, on its mask
    and night light: each laid into the picture's own crop by the anchors (the transform is the same
    about the same anchor; only the crops differ)."""
    out = fn(car)
    for layer in ('mask', 'lit'):
        moved = fn({**car, 'img': car[layer]})
        canvas = Image.new('RGBA', out['img'].size, (0, 0, 0, 0))
        dx, dy = out['ax'] - moved['ax'], out['ay'] - moved['ay']
        assert abs(dx - round(dx)) < 1e-6 and abs(dy - round(dy)) < 1e-6, (dx, dy)
        canvas.alpha_composite(moved['img'], (int(round(dx)), int(round(dy))))
        out[layer] = canvas
    return out


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    cars = {}
    for name, (car, d) in VIEWS.items():
        c = load_view(car, d)
        c['kind'] = name.split('_')[0]
        c['lit'] = lit_from(c)
        cars[name] = c
    for name in [n for n in cars if cars[n]['kind'] in ('fall', 'rise')]:
        base = cars[name]
        for g, grade in mt.GRADES.items():
            cars[f'{name}_up{g}'] = {**with_layers(base, lambda c: mt.sheared(c, grade, 1)), 'kind': base['kind']}
            cars[f'{name}_dn{g}'] = {**with_layers(base, lambda c: mt.sheared(c, grade, -1)), 'kind': base['kind']}
        cars[f'{name}_ys'] = {**with_layers(base, lambda c: mt.yawed(c, True)), 'kind': base['kind']}
        cars[f'{name}_yf'] = {**with_layers(base, lambda c: mt.yawed(c, False)), 'kind': base['kind']}
    art = {}
    for name in sorted(cars):
        c = cars[name]
        path = f'Models/metroTrain/car_ael_{name}.png'
        lit_path = f'Models/metroTrain/car_ael_{name}_lit.png'
        # (a cab facing away shows no lamps)
        lamps = lamps_from(c['mask']) if 'cab' in name and 'cabFar' not in name else []
        # (on its view's power-of-two canvas, as all the metro's cars: mipmapped, no blocky edges)
        (img, lit), anchor, lamps, size = mt.on_canvas(name.split('_')[0], [c['img'], c['lit']], [float(c['ax']), float(c['ay'])], lamps)
        img.save(ROOT / path, optimize=True)
        lit.save(ROOT / lit_path, optimize=True)
        art[name] = {'path': path, 'key': f'metro_car_ael_{name}', 'size': size,
                     'anchor': [round(anchor[0], 1), round(anchor[1], 1)],
                     'lit': {'path': lit_path, 'key': f'metro_car_ael_{name}_lit'}}
        if lamps:
            art[name]['lamps'] = lamps
        print(name, c['img'].size, art[name]['anchor'], art[name].get('lamps', ''))
    ART_JS.write_text(
        '// Generated by scripts/blender/ael_game_art.py - the 機場快綫 (Airport Express) cars, the metro\'s\n'
        '// \'ael\' livery: each picture and the pixel where the car\'s middle sits on the rails (a 512-px\n'
        '// tile\'s scale, as metro-train-art.js; draw at TILE_WIDTH / 512). Loaded only for a train of it.\n'
        f'const METRO_AEL_TRAIN_ART = Object.freeze({json.dumps(art, indent=2, ensure_ascii=False)});\n\n'
        "if (typeof module !== 'undefined' && module.exports) module.exports = { METRO_AEL_TRAIN_ART };\n",
        encoding='utf-8')
    print('wrote', ART_JS.relative_to(ROOT), len(art), 'pictures; scale', round(SCALE, 4))


if __name__ == '__main__':
    sys.exit(main())
