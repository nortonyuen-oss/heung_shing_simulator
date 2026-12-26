"""Measures building pictures as drawn at zoom 1, against the first art set (house_style.REFERENCE).

  python3 -I scripts/source-art/houseStyle/survey.py [picture.png ...]

With no pictures it measures the reference itself: every building picture in Models/{residential,
commercial,industrial,government} but the sets that take the finish (their assets.json names) - the
first art set and what was drawn to match it, the source of REFERENCE.

  L     mean luminance               warm  mean R - B (sunlight's warmth)
  p05   luminance, 5th percentile    fine  small detail (|L - blur 1 px|)
  blot  broad patches (|blur 6 - blur 24|), the weathering a wall shows from afar
"""
import os
import re
import sys

import numpy as np
from PIL import Image, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from house_style import REFERENCE, TILE_WORLD_PX, blur, luminance  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))


def lot_of(path):
    m = re.search(r'(?:house)?(\d)x\d', path)
    return int(m.group(1)) if m else 2


def measure(path):
    im = Image.open(path).convert('RGBA')
    im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox())
    w = TILE_WORLD_PX * lot_of(path)
    im = im.resize((w, max(1, round(im.height * w / im.width))), Image.LANCZOS)
    a = np.asarray(im, np.float64) / 255
    inner = np.asarray(Image.fromarray(((a[..., 3] > 0.9) * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(7))) > 0
    rgb = a[..., :3]
    L = luminance(rgb)
    return {
        'L': L[inner].mean(), 'p05': np.percentile(L[inner], 5), 'warm': (rgb[..., 0] - rgb[..., 2])[inner].mean(),
        'fine': np.abs(L - blur(L, 1.0))[inner].mean(), 'blot': np.abs(blur(L, 6) - blur(L, 24))[inner].mean(),
    }


def first_set():
    import glob
    import json
    finished = set()
    for table in ('gradeAOffices', 'nathanRoad'):
        assets = json.load(open(os.path.join(ROOT, 'scripts', 'source-art', table, 'assets.json'), encoding='utf8'))['assets']
        for spec in (assets.values() if isinstance(assets, dict) else assets):
            finished.add(spec['name'])
    out = []
    for zone in ('residential', 'commercial', 'industrial', 'government'):
        for path in glob.glob(os.path.join(ROOT, 'Models', zone, '**', '*.png'), recursive=True):
            name = os.path.splitext(os.path.basename(path))[0]
            if name.removesuffix('_m') not in finished and not name.endswith('_m'):
                out.append(path)
    return sorted(out)


def main():
    paths = sys.argv[1:] or first_set()
    keys = ['L', 'p05', 'warm', 'fine', 'blot']
    rows = [(os.path.basename(p), measure(p)) for p in paths]
    print(f"{'picture':34s}" + ''.join(f'{k:>7s}' for k in keys))
    for name, m in rows:
        print(f'{name[:34]:34s}' + ''.join(f'{m[k]:7.3f}' for k in keys))
    print(f"{'mean of %d' % len(rows):34s}" + ''.join(f"{np.mean([m[k] for _, m in rows]):7.3f}" for k in keys))
    print(f"{'first set (REFERENCE)':34s}" + ''.join(f'{REFERENCE[k]:7.3f}' for k in keys))


if __name__ == '__main__':
    main()
