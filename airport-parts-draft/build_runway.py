"""Second-runway segment (6x6 lot), drawn in code from the lot's own ground plane, once per map rotation.
Run: python3 airport-parts-draft/build_runway.py   (needs numpy + Pillow)
The runway runs along the lot's logical ROW axis; each view is the same ground projected for that rotation,
so the four pictures are exact turns of one another (no redrawn proportions)."""
import numpy as np
from PIL import Image
W, H, TILE_W, TILE_H, SS = 787, 409, 131.2, 68.0, 3
OUT = 'Models/airPort/runway/6x6/airportRunway6-rot%d.png'

def noise(shape, scale, rng):
    small = rng.random((shape[0] // scale + 2, shape[1] // scale + 2))
    im = Image.fromarray((small * 255).astype('uint8')).resize((shape[1], shape[0]), Image.BICUBIC)
    return np.asarray(im).astype(float) / 255.0

def lot_coords(rot, w, h):
    ys, xs = np.mgrid[0:h, 0:w]
    s = (xs + 0.5 - w / 2) / (TILE_W / 2 * SS)
    d = (ys + 0.5) / (TILE_H / 2 * SS)
    vc, vr = (s + d) / 2 - 3, (d - s) / 2 - 3            # centred viz coords
    if rot == 0: r, c = vr, vc
    elif rot == 1: r, c = -vc, vr
    elif rot == 2: r, c = -vr, -vc
    else: r, c = vc, -vr
    return r + 3, c + 3, (np.abs(s) + np.abs(d - 6) <= 6.0)   # (row, col, inside the diamond)

def build(rot):
    rng = np.random.default_rng(7)
    w, h = W * SS, H * SS
    row, col, inside = lot_coords(rot, w, h)
    n1, n2, n3 = noise((h, w), 3, rng), noise((h, w), 11, rng), noise((h, w), 37, rng)
    img = np.zeros((h, w, 3))
    # grass everywhere, then the runway strip (cols 1.2..4.8: shoulders 1.2-1.5 / 4.5-4.8, runway 1.5..4.5)
    grass = np.stack([62 + 40 * n2, 88 + 38 * n2, 44 + 22 * n2], -1) * (0.9 + 0.2 * n1[..., None])
    asphalt_v = 70 + 12 * n2 + 6 * n3 + 14 * (n1 - 0.5)
    asphalt = np.stack([asphalt_v, asphalt_v + 1, asphalt_v + 3], -1)
    shoulder_v = 96 + 14 * n2 + 12 * (n1 - 0.5)
    shoulder = np.stack([shoulder_v, shoulder_v, shoulder_v - 4], -1)
    img[:] = grass
    on_sh = (col > 1.2) & (col < 4.8); img[on_sh] = shoulder[on_sh]
    on_rw = (col > 1.5) & (col < 4.5); img[on_rw] = asphalt[on_rw]
    # taxiway-style yellow edge of the shoulder, white runway edge lines, dashed centre line
    def band(x, lo, hi): return (x > lo) & (x < hi)
    for lo, hi in ((1.18, 1.22), (4.78, 4.82)):
        m = band(col, lo, hi); img[m] = (150, 130, 60)
    for lo, hi in ((1.6, 1.68), (4.32, 4.4)):
        m = band(col, lo, hi) & (n1 > 0.08); img[m] = (225, 225, 220)
    dash = band(col, 2.96, 3.04) & ((row % 1.6) < 0.8) & (n1 > 0.06); img[dash] = (228, 228, 222)
    # touchdown-zone bars every 3 tiles on both sides of the centre line
    for lo, hi in ((2.2, 2.7), (3.3, 3.8)):
        bar = band(col, lo, hi) & ((row % 3.0) > 1.2) & ((row % 3.0) < 1.45) & (n1 > 0.08); img[bar] = (222, 222, 216)
    # tyre rubber near the touchdown zone, and faint oil stains
    rub = band(col, 2.2, 3.8) & (n3 > 0.72); img[rub] = img[rub] * 0.92
    # curb and fence on the lot's rim, as the airport art has
    rim = np.minimum.reduce([row, 6 - row, col, 6 - col]); m = rim < 0.09; img[m] = (118, 102, 86) * (0.85 + 0.3 * n1[m][:, None])
    m = (rim >= 0.09) & (rim < 0.13); img[m] = img[m] * 0.7
    # soft ambient shading, light from the upper left as in the other art
    shade = 1.0 + 0.04 * (np.sin(row * 0.9) * 0.3)
    img = np.clip(img * shade[..., None], 0, 255)
    rgba = np.zeros((h, w, 4), 'uint8'); rgba[..., :3] = img.astype('uint8'); rgba[..., 3] = (inside * 255).astype('uint8')
    out = Image.fromarray(rgba).resize((W, H), Image.LANCZOS)
    return out

if __name__ == '__main__':
    for r in range(4):
        build(r).save(OUT % r)
        print(OUT % r)
