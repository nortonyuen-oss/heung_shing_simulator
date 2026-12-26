#!/usr/bin/env python3
"""霓虹招牌: Norton's neon signs (N01-N18, day and night, drawn for one view) for the game.

    python3 -I scripts/source-art/neonSigns/prep.py

Reads original/Nxx-day-rot0.png and Nxx-night-rot0.png, crops each sign to its two pictures'
outline together, shrinks it to fit SIGN_MAX px and pads it to a power of two (centred), then packs
them all on two sheets of ATLAS px:
  Models/neonSigns/neonSigns.png      the day pictures
  Models/neonSigns/neonSigns_lit.png  the night pictures, each in the same place
One sheet a state, so the signs of a whole street draw in one batch between the buildings (36
textures would break it at every sign). Models/neonSigns is a fixed-canvas folder in the release
staging, so the staged sheets keep this canvas and the frames below stay true.

It also writes building-sign-art.js (BUILDING_SIGN_ART), read by building-signs.js:
  face    the wall the sign hangs on, by where its brackets are: 'left' (brackets on its right -
          the building's left-hand face) or 'right'
  flat    true when the sign lies along that wall (its edges slope the wall's way), false when it
          sticks out from it over the street
  anchor  the point that touches the wall: the middle of the sign's edge on its brackets' side
  ends    the middle of its left and right edges: a flat sign used to stick out from the other wall
          (a sign along the left-hand wall is drawn the way one sticking out of the right-hand wall
          is) hangs from the end nearer that wall
  body    the day picture's outline (x0, y0, x1, y1), to keep signs from running into each other
  frame   where its canvas sits on the sheets; anchor, ends and body are in that canvas's px
  width, height, scale   canvas size, and the canvas px per original px (to keep one size rule)
"""
import json
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
ORIGINAL = os.path.join(HERE, 'original')
OUT = os.path.join(ROOT, 'Models', 'neonSigns')
ART_JS = os.path.join(ROOT, 'building-sign-art.js')
SIGN_MAX = 256
MARGIN = 2
ATLAS = 1024

# The wall each sign hangs on, by its brackets (or the pole of N18): Norton's sheet, 2026-12-21.
FACE = {
    'N01': 'left', 'N02': 'right', 'N03': 'right', 'N04': 'left', 'N05': 'right', 'N06': 'left',
    'N07': 'left', 'N08': 'left', 'N09': 'right', 'N10': 'left', 'N11': 'left', 'N12': 'left',
    'N13': 'left', 'N14': 'right', 'N15': 'right', 'N16': 'left', 'N17': 'left', 'N18': 'left',
}
WHAT = {
    'N01': '酒樓', 'N02': '押', 'N03': '酒店', 'N04': '賓館', 'N05': '金行', 'N06': '鐘錶',
    'N07': '卡拉OK', 'N08': '夜總會', 'N09': '海鮮酒家', 'N10': '電器音響', 'N11': '中西藥房',
    'N12': '戲院', 'N13': '茶餐廳', 'N14': '麻雀館', 'N15': '桑拿浴室', 'N16': '百貨公司',
    'N17': '上海理髮', 'N18': '商場 賓館 酒樓',
}


def pow2(n):
    p = 1
    while p < n:
        p *= 2
    return p


def edge_slope(alpha, which):
    """The slope (screen y per x) of the sign's bottom (or top) edge over its middle half."""
    ys, xs = np.nonzero(alpha)
    x0, x1 = xs.min(), xs.max()
    cols = range(int(x0 + (x1 - x0) * 0.25), int(x0 + (x1 - x0) * 0.75) + 1)
    pts = []
    for c in cols:
        rows = np.nonzero(alpha[:, c])[0]
        if rows.size:
            pts.append((c, rows.max() if which == 'bottom' else rows.min()))
    if len(pts) < 4:
        return 0.0
    return float(np.polyfit([p[0] for p in pts], [p[1] for p in pts], 1)[0])


def pack(sizes):
    """Shelf-pack the canvases (all SIGN_MAX tall or less) on an ATLAS square, tallest first."""
    order = sorted(sizes, key=lambda n: (-sizes[n][1], -sizes[n][0], n))
    spots, x, y, shelf = {}, 0, 0, 0
    for n in order:
        w, h = sizes[n]
        if x + w > ATLAS:
            x, y, shelf = 0, y + shelf, 0
        if y + h > ATLAS:
            sys.exit(f'the signs do not fit on a {ATLAS} px sheet')
        spots[n] = (x, y)
        x, shelf = x + w, max(shelf, h)
    return spots


def main():
    os.makedirs(OUT, exist_ok=True)
    art = {}
    canvases = {}
    for n in sorted(FACE):
        day = Image.open(os.path.join(ORIGINAL, f'{n}-day-rot0.png')).convert('RGBA')
        night = Image.open(os.path.join(ORIGINAL, f'{n}-night-rot0.png')).convert('RGBA')
        if day.size != night.size:
            sys.exit(f'{n}: day {day.size} and night {night.size} differ')
        a = np.maximum(np.array(day.getchannel('A')), np.array(night.getchannel('A'))) > 8
        ys, xs = np.nonzero(a)
        box = (max(0, xs.min() - MARGIN), max(0, ys.min() - MARGIN),
               min(day.width, xs.max() + 1 + MARGIN), min(day.height, ys.max() + 1 + MARGIN))
        cw, ch = box[2] - box[0], box[3] - box[1]
        k = min(1.0, SIGN_MAX / max(cw, ch))
        w, h = max(1, round(cw * k)), max(1, round(ch * k))
        W, H = pow2(w), pow2(h)
        ox, oy = (W - w) // 2, (H - h) // 2
        written = {}
        for suffix, im in (('', day), ('_lit', night)):
            piece = im.crop(box).resize((w, h), Image.LANCZOS)
            canvas = Image.new('RGBA', (W, H), (0, 0, 0, 0))
            canvas.paste(piece, (ox, oy))
            written[suffix] = canvas
        canvases[n] = written
        # the anchor: the middle of the day picture's edge on its brackets' side, in canvas px
        alpha = np.array(written[''].getchannel('A')) > 128
        ys, xs = np.nonzero(alpha)
        face = FACE[n]
        edge = xs.max() if face == 'left' else xs.min()
        band = max(2, round((xs.max() - xs.min()) * 0.06))
        near = (xs >= edge - band) if face == 'left' else (xs <= edge + band)
        anchor = {'x': int(edge) + (1 if face == 'left' else 0), 'y': round(float(ys[near].mean()), 1)}
        x0, x1 = int(xs.min()), int(xs.max())
        left_near, right_near = xs <= x0 + band, xs >= x1 - band
        ends = {'left': {'x': x0, 'y': round(float(ys[left_near].mean()), 1)},
                'right': {'x': x1 + 1, 'y': round(float(ys[right_near].mean()), 1)}}
        body = {'x0': x0, 'y0': int(ys.min()), 'x1': x1 + 1, 'y1': int(ys.max()) + 1}
        # lying along the wall when its edges slope the wall's way (the left-hand wall runs down to
        # the right, +0.5 a px; the right-hand wall up to the right, -0.5), else sticking out
        orig_alpha = np.array(day.getchannel('A')) > 128
        slope = edge_slope(orig_alpha, 'bottom')
        if abs(slope) > 1.5:  # a blade's bottom bracket: read the top edge
            slope = edge_slope(orig_alpha, 'top')
        flat = slope > 0.2 if face == 'left' else slope < -0.2
        art[n] = {
            'what': WHAT[n], 'face': face, 'flat': bool(flat), 'slope': round(slope, 2),
            'width': W, 'height': H, 'anchor': anchor, 'ends': ends, 'body': body, 'scale': round(k, 5),
            'content': {'x': ox, 'y': oy, 'w': w, 'h': h},
        }
        print(f'{n} {WHAT[n]}: {W}x{H} face {face} {"flat" if flat else "out"} (slope {slope:.2f}) anchor {anchor}')
    spots = pack({n: (a['width'], a['height']) for n, a in art.items()})
    for suffix in ('', '_lit'):
        sheet = Image.new('RGBA', (ATLAS, ATLAS), (0, 0, 0, 0))
        for n, (x, y) in spots.items():
            sheet.paste(canvases[n][suffix], (x, y))
        sheet.save(os.path.join(OUT, f'neonSigns{suffix}.png'), optimize=True)
    for n, (x, y) in spots.items():
        art[n]['frame'] = {'x': x, 'y': y, 'w': art[n]['width'], 'h': art[n]['height']}
    sheets = {'file': 'Models/neonSigns/neonSigns.png', 'litFile': 'Models/neonSigns/neonSigns_lit.png',
              'width': ATLAS, 'height': ATLAS}
    with open(ART_JS, 'w', encoding='utf-8') as f:
        f.write('// 霓虹招牌: the signs\' pictures, as scripts/source-art/neonSigns/prep.py wrote them (do not edit;\n')
        f.write('// run the script). Read by building-signs.js.\n')
        f.write('const BUILDING_SIGN_ART = Object.freeze(')
        f.write(json.dumps(art, ensure_ascii=False, indent=2))
        f.write(');\n')
        f.write('const BUILDING_SIGN_SHEETS = Object.freeze(')
        f.write(json.dumps(sheets, ensure_ascii=False, indent=2))
        f.write(');\n')
        f.write("if (typeof module !== 'undefined' && module.exports) module.exports = { BUILDING_SIGN_ART, BUILDING_SIGN_SHEETS };\n")


if __name__ == '__main__':
    main()
