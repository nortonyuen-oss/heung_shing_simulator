"""Square the Grade A office renders (A02-A24) to their commercial lots.

  python3 scripts/source-art/gradeAOffices/fit.py [--only A02,A16] [--debug DIR]

Sources: original/<id>.png as Norton delivered them (prompt pack: original/prompts.md), one tower on
its paved base plate, transparent background. assets.json holds, per render, the lot it grows on,
the output name (commercialBuildingN-XX-TIER), the base plate's bottom corners L F R (render px) and
the slopes measured on the building's own horizontal lines (magnitudes, strong measurements only).

Per render:
  1. alpha: the renders carry ~252 for opaque and thousands of alpha-1 specks; [8, 250] -> [0, 255].
  2. paving: the red brick of the plate toned to Norton's grey (the typhoon shelter promenade's
     'grey': luminance x (1.02, 1.0, 0.95) x 1.12). The brick is found by colour inside the plate,
     closed over its mortar lines, and grown from the front edges, so the podium stone, the hydrants,
     the bins and the planters keep their colour.
  3. squaring: as for the gold coast hotel, an up-down skew about the front corner (verticals stay
     vertical) and an x:y scale, never a perspective warp. The renders' towers come out flatter than
     their plates (perspective, or a lower camera); each side takes the mean of its building and
     plate slopes, but never leaves the plate more than 10% off 2:1. A08, A18 and A22 were drawn
     from the lowest camera: their towers stay about 0.40-0.41 (2:1 is 0.5).
  4. the lot: 1024 wide, the lot's diamond 8 px in from each side, its bottom 8 px above the
     canvas's; the canvas 1024 or 2048 high (powers of two). A square plate's front corner sits on
     the lot's. The 3x4 plates (A16, A18) take a 4x4 lot: the long side spans a whole edge of it,
     the plate's back flush with the lot's back, and the strip left open in front lies on a faint
     ground pad over the whole lot, so the sprite fit still reads the full lot. They are also
     written mirrored (<name>_m.png): the art for the odd map turns, when the long side runs along
     the other diagonal (zone-mirror-art.js).
  5. the house finish (../houseStyle/house_style.py): the first art set's shadows, warm light, small
     detail and a light weathering, so the towers stand in the same city as the older buildings.

No night art: the windows are lit later with the building light calibrator."""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'houseStyle'))
import house_style  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..', '..')
WIDTH, MARGIN = 1024, 8
HALF = (WIDTH - 2 * MARGIN) / 2
PAD_A, PAD_RGB = 36, (92, 88, 82)
GREY = {'tint': (1.02, 1.0, 0.95), 'gain': 1.12}
SLOPE_FLOOR = 0.302          # the slope search's lower bound: a hit there is no measurement


def clean_alpha(rgba):
    a = rgba[..., 3].astype(float)
    rgba = rgba.copy()
    rgba[..., 3] = np.clip((a - 8) / (250 - 8) * 255, 0, 255).round().astype(np.uint8)
    rgba[rgba[..., 3] == 0] = 0
    return rgba


def hsv(rgb):
    r, g, b = [rgb[..., i] / 255 for i in range(3)]
    mx = np.maximum(np.maximum(r, g), b); mn = np.minimum(np.minimum(r, g), b); d = mx - mn + 1e-9
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    s = np.where(mx > 0, (mx - mn) / (mx + 1e-9), 0)
    return h, s, mx


def polygon_mask(size, pts):
    m = Image.new('L', size, 0); ImageDraw.Draw(m).polygon([tuple(p) for p in pts], fill=255)
    return np.asarray(m) > 0


def grow(mask, size):
    return np.asarray(Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(size))) > 0


def shrink(mask, size):
    return np.asarray(Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(size))) > 0


def reconstruct(seed, within):
    """The parts of `within` connected to `seed` (geodesic growth, 8-connected), found at half
    size and taken back up to full size."""
    small = lambda m: np.asarray(Image.fromarray((m * 255).astype(np.uint8)).resize((m.shape[1] // 2, m.shape[0] // 2), Image.BOX)) > 127
    w2, cur = small(within), small(seed) & small(within)
    while True:
        nxt = cur
        for _ in range(12):
            nxt = grow(nxt, 3) & w2
        if nxt.sum() == cur.sum():
            break
        cur = nxt
    up = np.asarray(Image.fromarray((cur * 255).astype(np.uint8)).resize((within.shape[1], within.shape[0]), Image.NEAREST)) > 0
    return grow(up, 3) & within


def plate_corners(asset):
    p = asset['plate']
    L, F, R = (np.array(p[k], float) for k in ('L', 'F', 'R'))
    return L, F, R, L + R - F


def plate_coords(asset, H, W):
    """Each pixel as a point of the plate's plane: a along F->L, b along F->R (0..1 on the plate)."""
    L, F, R, _ = plate_corners(asset)
    inv = np.linalg.inv(np.array([L - F, R - F]).T)
    ys, xs = np.mgrid[0:H, 0:W]
    q = np.stack([xs - F[0], ys - F[1]], -1) @ inv.T
    return q[..., 0], q[..., 1]


def paving_mask(rgba, asset):
    H, W = rgba.shape[:2]
    L, F, R, B = plate_corners(asset)
    a, b = plate_coords(asset, H, W)
    plate = (a >= -0.005) & (b >= -0.005) & (a <= 1.005) & (b <= 1.005)
    rgb = rgba[..., :3].astype(float)
    h, s, v = hsv(rgb)
    h = np.where(h > 180, h - 360, h)
    opaque = rgba[..., 3] > 200
    warm = (h <= 28) & (h >= -22)
    # the brick's own colour, from the front of the plate (always paving: the kerb excluded)
    front = plate & opaque & (np.minimum(a, b) > 0.04) & (np.minimum(a, b) < 0.12) & (np.maximum(a, b) < 0.92)
    sample = front & warm & (s >= 0.2)
    h10, h90 = np.percentile(h[sample], [10, 90])
    s10, s90 = np.percentile(s[sample], [10, 90])
    v10, v90 = np.percentile(v[sample], [10, 90])
    brick = (plate & opaque & (h >= h10 - 8) & (h <= h90 + 2 + asset.get('hueLift', 0)) & (s >= max(0.18, s10 - 0.05))
             & (s <= 0.78) & (v >= 0.22) & (v <= 0.95))
    # the building stands on its base: its front-right wall `a` of the plate in from the front-right
    # edge, its front-left wall `b` in from the front-left one, its far corners `back` in from the
    # back ones. Above the base, between those corners, is wall - never paving, whatever its colour
    base = asset.get('base', {})
    m_a, m_b, m_back = base.get('a', 0.27), base.get('b', 0.27), base.get('back', 0.12)
    left = F + (1 - m_back) * (L - F) + m_b * (R - F)
    right = F + m_a * (L - F) + (1 - m_back) * (R - F)
    xs = np.arange(W)[None, :]
    wall = (a > m_a) & (b > m_b) & (xs > left[0]) & (xs < right[0])
    # over the mortar lines (pale, a pixel or two) and back: one paved surface
    closed = shrink(grow(brick, 5), 5) & plate & opaque & ~wall
    # grown from every solid patch of brick (the panels the stone bands box in too), never from a
    # stray pixel of brick colour
    region = reconstruct(shrink(closed & brick, 7) | (front & brick), closed)
    # the forecourt of a recessed entrance lies inside that line: grown into its lowest strip
    # through the brick's own colour only (the stone of the wall beside it is yellower)
    # ('loose' where the wall is grey and the forecourt lit warm by the lobby: brick colour at all)
    if asset.get('forecourt', True):
        tight = brick if asset.get('forecourt') == 'loose' else (
            brick & (h >= h10 - 4) & (h <= h90) & (s >= s10) & (s <= s90 + 0.04)
            & (v >= v10 - 0.1) & (v <= v90 + 0.05))
        low = wall & (np.minimum(a, b) < min(m_a, m_b) + 0.15)
        court = shrink(grow(tight & low, 5), 5) & low & opaque
        region = reconstruct(region, region | court)
    # what is toned: the region's warm or grey pixels (mortar, shading) - never green, blue, glass
    # light or a saturated fitting
    tone = region & ((warm & (s <= 0.78)) | (s < 0.22))
    return tone, plate


def tone_grey(rgba, mask):
    out = rgba.copy()
    rgb = rgba[..., :3].astype(float)
    lum = rgb @ np.array([0.299, 0.587, 0.114])
    grey = np.clip(lum[..., None] * np.array(GREY['tint']) * GREY['gain'], 0, 255)
    # a soft edge, so a brick half in the mask does not keep a red rim
    soft = np.asarray(Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.7))).astype(float)[..., None] / 255
    soft = np.maximum(soft, mask[..., None])
    out[..., :3] = np.clip(rgb * (1 - soft) + grey * soft, 0, 255).round().astype(np.uint8)
    return out


def side_slopes(asset):
    """Each side's slope to square: the mean of the building's (its own side, or the other's when
    that is all there is) and the plate's."""
    L, F, R, _ = plate_corners(asset)
    plate = {'left': (F[1] - L[1]) / (F[0] - L[0]), 'right': (F[1] - R[1]) / (R[0] - F[0])}
    meas = {k: [v for v in asset['buildingSlopes'][k] if v > SLOPE_FLOOR] for k in ('left', 'right')}
    out = {}
    for side, other in (('left', 'right'), ('right', 'left')):
        vals = meas[side] or meas[other]
        building = float(np.median(vals)) if vals else plate[side]
        # ...but the plate ends no more than 10% off 2:1 (0.45..0.55, about the steepest plate of the
        # older commercial art), or it would hang over the road and its neighbours
        fit = float(np.clip((building + plate[side]) / 2, plate[side] / 1.1, plate[side] / 0.9))
        out[side] = {'plate': plate[side], 'building': building, 'fit': fit}
    return out


def warp(rgba, asset):
    """Square and place on the lot; returns the canvas and the plate's corners on it."""
    L, F, R, B = plate_corners(asset)
    sl = side_slopes(asset)
    a_, b_ = sl['left']['fit'], sl['right']['fit']
    d = 1 / (a_ + b_); c = (b_ - a_) / (2 * (a_ + b_))
    yb = lambda x, y: d * y + c * (x - F[0])          # both fitted sides now rise 0.5 a px
    square = asset['plan'] == f"{asset['lot']}x{asset['lot']}"
    long_right = not square and (R[0] - F[0]) > (F[0] - L[0])
    solid = rgba[..., 3] > 0
    cols = np.nonzero(solid.any(0))[0]
    first = solid[:, cols].argmax(0)                  # each column's topmost pixel
    top_b = float(yb(cols.astype(float), first.astype(float)).min())
    # the lot as wide as the canvas allows; a tower too tall for 2048 at full width takes a
    # narrower lot (the game fits the sprite by its lot, so only the margins change)
    for half in [HALF * k for k in np.arange(1.0, 0.5, -0.01)]:
        if square:
            u = half / ((R[0] - L[0]) / 2)
            anchor, ax = F, WIDTH / 2
        elif long_right:
            u = half / (R[0] - F[0])          # the long side spans a whole edge of the lot,
            anchor, ax = L, WIDTH / 2 - half   # its back flush with the lot's: the left corners meet
        else:
            u = half / (F[0] - L[0])
            anchor, ax = R, WIDTH / 2 + half
        ox = ax - u * anchor[0]
        for height in (1024, 2048):
            bottom = height - MARGIN
            DL, DF, DR, DT = (WIDTH / 2 - half, bottom - half / 2), (WIDTH / 2, bottom), (WIDTH / 2 + half, bottom - half / 2), (WIDTH / 2, bottom - half)
            ty = DF[1] if anchor is F else (DL[1] if anchor is L else DR[1])
            oy = ty - u * yb(*anchor)
            if u * top_b + oy >= 4:
                break
        if u * top_b + oy >= 4:
            break
    diamond = (DL, DF, DR, DT)
    # forward: X = u x + ox ; Y = u (d y + c (x - Fx)) + oy  ->  inverse for PIL
    # x = (X - ox) / u ; y = ((Y - oy) / u - c (x - Fx)) / d
    A_, B_, C_ = 1 / u, 0, -ox / u
    D_ = -c / (u * d); E_ = 1 / (u * d); F_ = (-oy / u) / d + (c / d) * (ox / u + F[0])
    arr = rgba.astype(float); al = arr[..., 3:] / 255
    pre = np.concatenate([arr[..., :3] * al, arr[..., 3:]], -1).round().astype(np.uint8)
    o = np.asarray(Image.fromarray(pre).transform((WIDTH, height), Image.AFFINE, (A_, B_, C_, D_, E_, F_), Image.BICUBIC)).astype(float)
    a = np.clip(o[..., 3:], 0, 255)
    pad = polygon_mask((WIDTH, height), diamond).astype(float)[..., None] * PAD_A * (1 - a / 255)
    a2 = a + pad
    rgbp = np.clip(o[..., :3], 0, None) + np.array(PAD_RGB, float) * pad / 255
    rgb = np.where(a2 > 0, rgbp / np.maximum(a2, 1e-6) * 255, 0)
    out = np.concatenate([np.clip(rgb, 0, 255), np.clip(a2, 0, 255)], -1).round().astype(np.uint8)
    out[out[..., 3] <= 2] = 0
    fwd = lambda p: (u * p[0] + ox, u * yb(*p) + oy)
    corners = {k: tuple(round(v, 1) for v in fwd(p)) for k, p in zip('LFRB', (L, F, R, B))}
    return Image.fromarray(out), corners, diamond, sl


def report(asset, corners, diamond, sl, size):
    DL, DF, DR, DT = diamond
    fitted = lambda s, side: s * 0.5 / sl[side]['fit']
    off = {k: round(corners[k][1] - t[1], 1) for k, t in zip('LFRB', (DL, DF, DR, DT))}
    print(f"{asset['id']} -> {asset['name']} {size[0]}x{size[1]}"
          f"  building L {fitted(sl['left']['building'], 'left'):.3f} R {fitted(sl['right']['building'], 'right'):.3f}"
          f"  plate L {fitted(sl['left']['plate'], 'left'):.3f} R {fitted(sl['right']['plate'], 'right'):.3f}"
          f"  plate corners vs lot (px, + = lower) {off}")


def main():
    only = None
    if '--only' in sys.argv:
        only = set(sys.argv[sys.argv.index('--only') + 1].split(','))
    debug = sys.argv[sys.argv.index('--debug') + 1] if '--debug' in sys.argv else None
    assets = json.load(open(os.path.join(HERE, 'assets.json')))['assets']
    for asset in assets:
        if asset.get('replacedBy'): continue   # its picture now comes from a model true to scale
        if only and asset['id'] not in only:
            continue
        rgba = clean_alpha(np.asarray(Image.open(os.path.join(HERE, 'original', asset['id'] + '.png')).convert('RGBA')))
        mask, plate = paving_mask(rgba, asset)
        toned = tone_grey(rgba, mask)
        if debug:
            os.makedirs(debug, exist_ok=True)
            vis = rgba.copy().astype(float)
            vis[mask, :3] = vis[mask, :3] * 0.4 + np.array([0, 255, 255]) * 0.6
            Image.fromarray(vis.astype(np.uint8)).save(os.path.join(debug, asset['id'] + '-mask.png'))
        im, corners, diamond, sl = warp(toned, asset)
        report(asset, corners, diamond, sl, im.size)
        px = np.asarray(im.convert('RGBA'))
        im = Image.fromarray(house_style.finish(px, asset['name'], house_style.shown_scale(px, asset['lot']),
                                                house_style.STYLES['gradeAOffices']), 'RGBA')
        folder = os.path.join(ROOT, 'Models', 'commercial', f"{asset['lot']}x{asset['lot']}")
        im.save(os.path.join(folder, asset['name'] + '.png'), optimize=True)
        if asset['plan'] != f"{asset['lot']}x{asset['lot']}":
            im.transpose(Image.FLIP_LEFT_RIGHT).save(os.path.join(folder, asset['name'] + '_m.png'), optimize=True)


if __name__ == '__main__':
    main()
