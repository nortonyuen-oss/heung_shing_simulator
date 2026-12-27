"""The game pictures of the metro trains made as true-scale 3D models: the M-Train (白頭), the 黃頭 and the designs
rebuilt after them (DESIGNS), from the renders of their models.

metro_glb_sprites.py renders the cab car and the pantograph car of each from eight and four ways
round, and with --mask the same views flat. This makes the game's pictures of them, by the 機場快綫's
own steps (ael_game_art.py): the size of the slot a car fills (22.5 m of a 512-px tile, drawn 1.3 times
in the game), its proportions the model's; sheared for the slopes, turned for the crossovers; the
saloon's windows lit at night; the headlamps' places. A train of three is cab, pantograph car, cab:
A01A - A01C - A01A, and 144 - 244 - 144 turned round.

The M-Train and the 黃頭 take the places of the pictures made from the 2D sheets (prepare-metro-train-assets.py, whose
steps the other designs still use): Models/metroTrain/car_<name>.png and car_k_<name>.png (+ _lit)
and metro-train-art.js; the 機場快綫's are car_ael_<name>.png in metro-train-art-ael.js. The others are car_<design>_<name>.png in metro-train-art-hybrid.js, beside the designs
still made from sheets (prepare-metro-hybrid-trains.py, which leaves these alone).

  for car in m_cab m_mid ...: metro_glb_sprites.py <car> <renders> ; the same with --mask
  python -B scripts/blender/metro_glb_game_art.py <renders> [designs...]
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

# each design: its cab car's body, drawn the slot's length; and where its near headlamp is, metres forward, up and
# towards the viewer on the model (for the side views: the lamps are edge on there)
DESIGNS = {'m': (23.08, (11.52, 0.8, 0.93)), 'k': (23.77, (11.93, 1.2, 0.93)), 'mtrain': (23.08, (11.50, 0.725, 0.785)),
           'ctrain': (23.09, (11.50, 1.43, 0.775)), 'rtrain': (25.00, (12.35, 1.60, 0.86)), 'qtrain': (24.60, (12.13, 1.545, 0.885)),
           'strain': (22.77, (11.285, 1.505, 0.765)), 'ktrain': (23.23, (11.55, 1.377, 0.88)), 'tcl': (24.60, (11.88, 1.37, 0.94)),
           'ael': (24.60, (11.88, 1.37, 0.94)), 'sp1900': (24.82, (12.22, 1.735, 0.575)), 'disney': (22.85, (11.12, 1.175, 1.225))}
HYBRID_JS = ROOT / 'metro-train-art-hybrid.js'


def load_view(folder, livery, car, d):
    ael.SCALE = (mt.CAR_M / DESIGNS[livery][0]) * (mt.PX_M_AXIS / ael.RENDER_PX_M_AXIS)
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


def side_lamp(c, livery, name):
    body, (forward, up, near) = DESIGNS[livery]
    px = (mt.CAR_M / body) * (mt.PX_M_AXIS / ael.RENDER_PX_M_AXIS) * 16 * 2 ** 0.5      # pixels a metre across the screen
    side = 1 if name.endswith('cabR') else -1
    return [float(c['ax'] + side * forward * px), float(c['ay'] - up * px * 0.866 + near * px * 0.5)]


def pictures(folder, livery, pre):
    """Every picture of one design saved, and what the game's list says of each."""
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
    art = {}
    for name in sorted(cars):
        c = cars[name]
        path, lit_path = f'Models/metroTrain/car_{pre}{name}.png', f'Models/metroTrain/car_{pre}{name}_lit.png'
        lamps = lamps_from(c['mask']) if 'cab' in name and 'cabFar' not in name else []      # (not a cab facing away)
        if 'horiz_cab' in name:
            lamps = [side_lamp(c, livery, name)]
        (img, lit), anchor, lamps, size = mt.on_canvas(c['kind'], [c['img'], c['lit']], [float(c['ax']), float(c['ay'])], lamps)
        img.save(ROOT / path, optimize=True)
        lit.save(ROOT / lit_path, optimize=True)
        art[name] = {'path': path, 'key': f'metro_car_{pre}{name}', 'size': size, 'anchor': [round(anchor[0], 1), round(anchor[1], 1)],
                     'lit': {'path': lit_path, 'key': f'metro_car_{pre}{name}_lit'}}
        if lamps:
            art[name]['lamps'] = lamps
        print(pre + name, c['img'].size, size, art[name]['anchor'], lamps or '')
    return art


def listed(path):
    """A list file's text before its data, the data, and the text after."""
    text = path.read_text(encoding='utf-8')
    a, b = text.index('Object.freeze(') + len('Object.freeze('), text.rindex(');\n\nif')
    return text[:a], json.loads(text[a:b]), text[b:]


def main():
    folder, designs = Path(sys.argv[1]), sys.argv[2:] or list(DESIGNS)
    for livery in designs:
        own = livery in ('m', 'k', 'ael')
        path = ael.ART_JS if livery == 'ael' else mt.ART_JS if own else HYBRID_JS
        head, data, tail = listed(path)
        if livery == 'ael':
            data = pictures(folder, livery, 'ael_')
        elif own:
            pre = '' if livery == 'm' else 'k_'
            data |= {pre + name: v for name, v in pictures(folder, livery, pre).items()}
            data = dict(sorted(data.items()))
        else:
            data[livery] = pictures(folder, livery, f'{livery}_')
        path.write_text(head + json.dumps(data, indent=2 if own else 1, ensure_ascii=False) + tail, encoding='utf-8')
        print('wrote', livery, path.name)


if __name__ == '__main__':
    main()
