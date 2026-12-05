"""The scenery behind the map's far edges (map-backdrop.js) from Norton's strips.

Run with .venv/bin/python -B scripts/prepare-backdrop-assets.py

Sources: scripts/source-art/backdrops/original/*.png, 2172 x 724 side-on strips with a transparent
sky, generated from his prompts (2026-12-05). For each: bodies made fully opaque (the generator
left them ~98%), the near-transparent sky haze cleared, the dangling cable ends past the outermost
pylons cut away, the empty sky above cropped off, then halved (premultiplied, so no dark fringe)
and written as WebP to UI/backdrops/. The two harbour pictures share one crop so day and night
stay in register; the mid hills and the coast are stored with their mirror alongside. Prints the
sizes map-backdrop.js's BACKDROP_LAYERS lists.
"""
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'scripts/source-art/backdrops/original'
OUT = ROOT / 'UI/backdrops'
SCALE = 0.5

LAYERS = {
    'far-mountains': 'far-mountains.png',
    'mid-hills': 'mid-hills-pylons.png',
    'near-canopy': 'near-canopy.png',
    'coast': 'coast-calm.png',
    'harbour-day': 'harbour-day.png',
    'harbour-night': 'harbour-night.png',
}
# Columns (source pixels) outside the outermost pylons: nothing hangs in the sky there.
CABLE_FREE = {'mid-hills': (222, 1952)}
# Strips whose ends do not meet: stored as the picture and its mirror side by side, so the pair
# repeats without a seam (the far mountains and the regenerated canopy meet as they are).
MIRRORED = {'mid-hills', 'coast'}


def clean(name, rgba):
    a = rgba[..., 3].astype(np.int32)
    a = np.where(a >= 230, 255, a)
    a = np.where(a < 12, 0, a)
    rgba[..., 3] = a.astype(np.uint8)
    if name in CABLE_FREE:
        left, right = CABLE_FREE[name]
        h = rgba.shape[0]
        for x in list(range(0, left)) + list(range(right, rgba.shape[1])):
            column = rgba[:, x, 3]
            y = h - 1
            while y > 0 and column[y] > 40:
                y -= 1
            rgba[: y + 1, x] = 0  # everything above the hill's own top in this column
    return rgba


def top_of(rgba):
    rows = np.nonzero((rgba[..., 3] > 16).any(axis=1))[0]
    return max(0, int(rows[0]) - 4)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    pictures = {name: clean(name, np.asarray(Image.open(SOURCE / file).convert('RGBA')).copy())
                for name, file in LAYERS.items()}
    tops = {name: top_of(rgba) for name, rgba in pictures.items()}
    shared = min(tops['harbour-day'], tops['harbour-night'])
    tops['harbour-day'] = tops['harbour-night'] = shared
    for name, rgba in pictures.items():
        crop = Image.fromarray(rgba[tops[name]:]).convert('RGBa')
        size = (round(crop.width * SCALE), round(crop.height * SCALE))
        small = crop.resize(size, Image.LANCZOS).convert('RGBA')
        if name in MIRRORED:
            pair = Image.new('RGBA', (small.width * 2, small.height))
            pair.paste(small, (0, 0))
            pair.paste(small.transpose(Image.FLIP_LEFT_RIGHT), (small.width, 0))
            small, size = pair, pair.size
        target = OUT / f'{name}.webp'
        small.save(target, 'WEBP', quality=88, alpha_quality=100, method=6)
        print(f"{name}: {size[0]} x {size[1]} ({target.stat().st_size // 1024} KB)")


if __name__ == '__main__':
    main()
