#!/usr/bin/env python3
"""彌敦道 (Nathan Road) buildings: the painted day and night renders into game art.

    python3 -I scripts/source-art/nathanRoad/prep.py [--only B13,B07]

For each asset in assets.json:
  - an `eraseLabel` box [x0, y0, x1, y1] has the generator's caption (B13's "B13") painted out of
    both renders: the light strokes in the box are filled from the wall around them;
  - the night render takes the day render's alpha, so the two stage to the same pixels (the release
    staging trims each picture by its own alpha); where the night had nothing under the day's
    silhouette it gets the day art darkened;
  - both are cropped to the day silhouette and padded to a power of two (bottom-aligned, centred);
  - the day art goes to Models/commercial/<lot>x<lot>/<name>.png, the night art to night/<name>.png,
    which scripts/bake-night-textures.js turns into the four night variants.

  - the day art takes the house finish (../houseStyle/house_style.py): the first art set's shadows,
    small detail and weathering (these renders came spotless and soft). The night art does not: the
    night bake makes the facade from the day art, and takes only the lights from the painting.

The art is already square on a 2:1 plate with grey paving: no squaring or re-tinting here.
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(HERE.parent / 'houseStyle'))
import house_style  # noqa: E402


def pow2(n):
    p = 1
    while p < n:
        p *= 2
    return p


def luminance(rgb):
    return rgb[..., 0] * 0.299 + rgb[..., 1] * 0.587 + rgb[..., 2] * 0.114


def erase_label(img, box):
    """Fill the light strokes inside box from their surroundings (alpha untouched)."""
    x0, y0, x1, y1 = box
    region = img[y0:y1, x0:x1].astype(float)
    alpha = region[..., 3] > 128
    lum = luminance(region[..., :3])
    base = np.median(lum[alpha]) if alpha.any() else 0
    mask = alpha & (lum > max(90, base + 45))
    # one pixel more round each stroke: its antialiased edge
    grown = mask.copy()
    grown[1:] |= mask[:-1]
    grown[:-1] |= mask[1:]
    grown[:, 1:] |= mask[:, :-1]
    grown[:, :-1] |= mask[:, 1:]
    mask = grown & alpha
    known = alpha & ~mask
    rgb = region[..., :3]
    for _ in range(200):
        if not mask.any():
            break
        acc = np.zeros_like(rgb)
        cnt = np.zeros(mask.shape)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                if dx == 0 and dy == 0:
                    continue
                k = np.roll(np.roll(known, dy, 0), dx, 1)
                v = np.roll(np.roll(rgb, dy, 0), dx, 1)
                acc += v * k[..., None]
                cnt += k
        fill = mask & (cnt > 0)
        rgb[fill] = acc[fill] / cnt[fill][:, None]
        known |= fill
        mask &= ~fill
    region[..., :3] = rgb
    img[y0:y1, x0:x1] = np.clip(np.round(region), 0, 255).astype(np.uint8)
    return int((alpha & (lum > max(90, base + 45))).sum())


def main():
    only = None
    if '--only' in sys.argv:
        only = set(sys.argv[sys.argv.index('--only') + 1].split(','))
    table = json.loads((HERE / 'assets.json').read_text(encoding='utf8'))['assets']
    (HERE / 'night').mkdir(exist_ok=True)
    for aid, spec in table.items():
        if only and aid not in only:
            continue
        day = np.array(Image.open(HERE / 'original' / f'{aid}-day-rot0.png').convert('RGBA'))
        night = np.array(Image.open(HERE / 'original' / f'{aid}-night-rot0.png').convert('RGBA'))
        assert day.shape == night.shape, f'{aid}: day {day.shape} and night {night.shape} differ'
        erased = []
        if spec.get('eraseLabel'):
            erased = [erase_label(day, spec['eraseLabel']), erase_label(night, spec['eraseLabel'])]
        a = day[..., 3]
        empty = (night[..., 3] < 128) & (a > 0)
        night[empty, :3] = (day[empty, :3].astype(float) * 0.3).astype(np.uint8)
        night[..., 3] = a
        ys, xs = np.nonzero(a > 0)
        m = 2
        x0, x1 = max(0, xs.min() - m), min(a.shape[1], xs.max() + 1 + m)
        y0, y1 = max(0, ys.min() - m), min(a.shape[0], ys.max() + 1 + m)
        w, h = x1 - x0, y1 - y0
        W, H = pow2(w), pow2(h)
        lot = spec['lot']
        out_day = ROOT / 'Models' / 'commercial' / f'{lot}x{lot}' / f"{spec['name']}.png"
        out_night = HERE / 'night' / f"{spec['name']}.png"
        for src, dst in ((day, out_day), (night, out_night)):
            canvas = np.zeros((H, W, 4), np.uint8)
            ox = (W - w) // 2
            canvas[H - h:, ox:ox + w] = src[y0:y1, x0:x1]
            if dst == out_day:
                canvas = house_style.finish(canvas, spec['name'], house_style.shown_scale(canvas, lot),
                                            house_style.STYLES['nathanRoad'])
            Image.fromarray(canvas, 'RGBA').save(dst, optimize=True)
        print(f'{aid} -> {spec["name"]} {lot}x{lot}: content {w}x{h} on {W}x{H}'
              + (f', label strokes painted out {erased}' if erased else ''))


if __name__ == '__main__':
    main()
