"""The M-Train's (白頭) and the 黃頭's game pictures, from the renders of their true-scale 3D models.

metro_glb_sprites.py renders the cab car and the pantograph car of each from eight and four ways
round, and with --mask the same views flat. This makes the game's pictures of them, by the 機場快綫's
own steps (ael_game_art.py): the size of the slot a car fills (22.5 m of a 512-px tile, drawn 1.3 times
in the game), its proportions the model's; sheared for the slopes, turned for the crossovers; the
saloon's windows lit at night; the headlamps' places. A train of three is cab, pantograph car, cab:
A01A - A01C - A01A, and 144 - 244 - 144 turned round.

They take the places of the pictures made from the 2D sheets (prepare-metro-train-assets.py, whose
steps the other designs still use): Models/metroTrain/car_<name>.png and car_k_<name>.png (+ _lit)
and metro-train-art.js.

  for car in m_cab m_mid k_cab k_mid: metro_glb_sprites.py <car> <renders> ; the same with --mask
  python -B scripts/blender/metro_glb_game_art.py <renders>
"""
import importlib.util
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('ael_art', ROOT / 'scripts/blender/ael_game_art.py')
ael = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ael)
mt = ael.mt

BODY_M = {'m': 23.08, 'k': 23.77}      # each car's body, drawn the slot's length


def load_view(folder, livery, car, d):
    ael.SCALE = (mt.CAR_M / BODY_M[livery]) * (mt.PX_M_AXIS / ael.RENDER_PX_M_AXIS)
    art, mask = (Image.open(folder / f'{livery}_{car}_{d}{end}.png').convert('RGBA') for end in ('', '_mask'))
    cx, cy = art.size[0] / 2, art.size[1] / 2
    art, mask = ael.resized(art), ael.resized(mask)
    ys, xs = np.nonzero(np.asarray(art)[..., 3] > 0)
    box = (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)
    assert box[0] > 0 and box[1] > 0 and box[2] < art.size[0] and box[3] < art.size[1], (car, d, 'cut off')
    return {'img': art.crop(box), 'mask': mask.crop(box), 'ax': cx * ael.SCALE - box[0], 'ay': cy * ael.SCALE - box[1]}


def lamps_from(mask):
    """ael_game_art.py's, the lenses first made a pixel bigger: turned or sheared, a small one was lost."""
    a = np.asarray(mask).copy()
    a[..., 1] = np.asarray(mask.getchannel('G').point(lambda v: min(255, v * 2)).filter(ImageFilter.MaxFilter(3)))
    a[..., 3] = 255
    return ael.lamps_from(Image.fromarray(a))


def side_lamp(c, name):
    """Where the near headlamp is in a side view: metres forward, up and towards the viewer on the model."""
    forward, up, near = (11.93, 1.2, 0.93) if name.startswith('k_') else (11.52, 0.8, 0.93)
    livery = 'k' if name.startswith('k_') else 'm'
    px = (mt.CAR_M / BODY_M[livery]) * (mt.PX_M_AXIS / ael.RENDER_PX_M_AXIS) * 16 * 2 ** 0.5      # pixels a metre across the screen
    side = 1 if name.endswith('cabR') else -1
    return [float(c['ax'] + side * forward * px), float(c['ay'] - up * px * 0.866 + near * px * 0.5)]


def main():
    folder = Path(sys.argv[1])
    out = {}
    for livery, pre in (('m', ''), ('k', 'k_')):
        cars = {}
        for name, (car, d) in ael.VIEWS.items():
            c = load_view(folder, livery, 'cab' if car == 'front' else 'mid', d)
            c['kind'] = name.split('_')[0]
            c['lit'] = ael.lit_from(c)
            cars[name] = c
        for name in [n for n in cars if cars[n]['kind'] in ('fall', 'rise')]:
            base = cars[name]
            turns = {f'up{g}': (lambda c, grade=grade: mt.sheared(c, grade, 1)) for g, grade in mt.GRADES.items()}
            turns |= {f'dn{g}': (lambda c, grade=grade: mt.sheared(c, grade, -1)) for g, grade in mt.GRADES.items()}
            turns |= {'ys': lambda c: mt.yawed(c, True), 'yf': lambda c: mt.yawed(c, False)}
            for end, fn in turns.items():
                cars[f'{name}_{end}'] = {**ael.with_layers(base, fn), 'kind': base['kind']}
        out |= {pre + name: c for name, c in cars.items()}
    art = {}
    for name in sorted(out):
        c = out[name]
        path, lit_path = f'Models/metroTrain/car_{name}.png', f'Models/metroTrain/car_{name}_lit.png'
        lamps = lamps_from(c['mask']) if 'cab' in name and 'cabFar' not in name else []      # (not a cab facing away)
        if 'horiz_cab' in name:      # (from the side its lamps are edge on: the near one's place, off the model)
            lamps = [side_lamp(c, name)]
        (img, lit), anchor, lamps, size = mt.on_canvas(c['kind'], [c['img'], c['lit']], [float(c['ax']), float(c['ay'])], lamps)
        img.save(ROOT / path, optimize=True)
        lit.save(ROOT / lit_path, optimize=True)
        art[name] = {'path': path, 'key': f'metro_car_{name}', 'size': size, 'anchor': [round(anchor[0], 1), round(anchor[1], 1)],
                     'lit': {'path': lit_path, 'key': f'metro_car_{name}_lit'}}
        if lamps:
            art[name]['lamps'] = lamps
        print(name, c['img'].size, size, art[name]['anchor'], lamps or '')
    mt.ART_JS.write_text(
        '// Generated by scripts/blender/metro_glb_game_art.py - the M-Train\'s (白頭) and the 黃頭\'s (k_) cars, from\n'
        '// their 3D models: each picture and the pixel where the car\'s middle sits on the rails (a 512-px tile\'s\n'
        '// scale; draw at TILE_WIDTH / 512).\n'
        f'const METRO_TRAIN_ART = Object.freeze({json.dumps(art, indent=2, ensure_ascii=False)});\n\n'
        "if (typeof module !== 'undefined' && module.exports) module.exports = { METRO_TRAIN_ART };\n", encoding='utf-8')
    print('wrote', len(art), 'pictures')


if __name__ == '__main__':
    main()
