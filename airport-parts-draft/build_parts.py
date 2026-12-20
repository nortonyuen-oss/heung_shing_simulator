#!/usr/bin/env python3
"""Stage the uploaded airport parts (Models/airPort/parts/<name>/<name>-rot{n}.png) for the game.

The generated pictures' ground diamonds are steeper than the game's 2:1 projection (about 0.70 instead of
0.5). Each part is squashed vertically by one factor for all four of its pictures, so the lot's left and
right corners sit W/4 above its bottom corner (a square n x n lot W wide). Towers are already 2:1.
usage: build_parts.py <unzipped Models/airPort/parts dir> <repo Models/airPort/parts dir>
"""
import os, sys
from PIL import Image

PARTS = ['towerS', 'towerL', 'radar', 'lightmast', 'firestation', 'fuelfarm', 'carpark', 'terminalS', 'terminalM']

def corner_half_height(im):
    a = im.split()[3].load()
    w, h = im.size
    xs = [x for x in range(w) if any(a[x, y] > 128 for y in range(h))]
    def corner(x):
        ys = [y for y in range(h) if a[x, y] > 128]
        return max(ys) - 2
    left, right = corner(xs[0] + 2), corner(xs[-1] - 2)
    bottom = max(y for x in range(w) for y in range(h - 1, -1, -1) if a[x, y] > 128)
    return bottom - (left + right) / 2, xs[-1] - xs[0] + 1

def main(src, dst):
    for name in PARTS:
        ims = [Image.open(os.path.join(src, name, f'{name}-rot{r}.png')).convert('RGBA') for r in range(4)]
        ratios = []
        for im in ims:
            half, width = corner_half_height(im)
            ratios.append((width / 4) / half)
        f = sum(ratios) / 4
        if abs(f - 1) < 0.06: f = 1.0
        os.makedirs(os.path.join(dst, name), exist_ok=True)
        for r, im in enumerate(ims):
            out = im if f == 1.0 else im.resize((im.width, round(im.height * f)), Image.LANCZOS)
            bbox = out.getbbox()
            out = out.crop((0, bbox[1], out.width, out.height))  # drop empty sky, keep the width (diamond centred)
            out.save(os.path.join(dst, name, f'{name}-rot{r}.png'), optimize=True)
        print(name, 'factor', round(f, 3), [round(x, 3) for x in ratios])

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
