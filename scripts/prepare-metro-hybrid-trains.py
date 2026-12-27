"""地鐵車款 (Norton 2026-12-25: 可揀車款，參考現在輕鐵的選擇方式): the trains of Norton's hybrid sheets.

scripts/source-art/mtr/original/<train>/<train>-{front,middle}-hybrid-transparent.png - one 2048 x 1024
sheet a car, eight 512-px cells (N NE E SE / S SW W NW, named by the way the car's +X end, the front
car's cab, points on screen). (The zip they came in also has each train's rear car - the front's own
pictures - and a magenta copy of each.) For each train, in the game's metro picture names
(prepare-metro-train-assets.py), its own design (metro.js METRO_TRAIN_DESIGNS):

- the front car's views the cab cars: fall_cabNear (SE), fall_cabFar (NW), rise_cabNear (SW),
  rise_cabFar (NE), horiz_cabR (E), horiz_cabL (W), vert_cabNear (S), vert_cabFar (N); the middle car's
  SE, SW, E and S its mids;
- each cleaned: the pieces standing apart from the car dropped (the pantographs' heads and arms float
  free of their bases in the sheets), the magenta the sheets were keyed from taken off the edges;
- the diagonal views sheared so the car's bottom edge runs at exactly 2:1;
- all of a train's views scaled alike, so its side view is the 22.5 m of an MTR car's slot on a 512-px
  tile (the game draws every car 1.3 times that, METRO_SURFACE.carDrawScale);
- the anchor (where the car's middle sits on the rails) of a middle car as the M-Train's
  (anchor_y), a cab car's set by its gangway end against the middle car's;
- the slopes' and crossovers' pictures by the M-Train's `sheared` / `yawed`;
- `_lit`: the windows lit at night - the glass found by the train's own colour (GLASS) on the car's
  side, not on its roof, under-frame or cab front;
- `lamps`: the bright lamps on a cab front facing the viewer.

Writes Models/metroTrain/car_<train>_<name>.png (+ _lit) and metro-train-art-hybrid.js.
  .venv/bin/python -B scripts/prepare-metro-hybrid-trains.py [--debug DIR] [trains...]
"""
import importlib.util
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'scripts/source-art/mtr/original'
OUT = ROOT / 'Models/metroTrain'
ART_JS = ROOT / 'metro-train-art-hybrid.js'

spec = importlib.util.spec_from_file_location('metro_train', ROOT / 'scripts/prepare-metro-train-assets.py')
mt = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mt)

TRAINS = ['mtrain', 'ktrain', 'ctrain', 'sp1900', 'tcl', 'qtrain', 'rtrain', 'strain', 'disney']
MODELLED = ['mtrain', 'ctrain', 'rtrain', 'qtrain', 'strain', 'tcl', 'ktrain', 'sp1900', 'disney']      # their pictures come from 3D models now (scripts/blender/metro_glb_game_art.py): left alone unless named
DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
VIEWS = {
    'fall_cabNear': ('front', 'SE'), 'fall_cabFar': ('front', 'NW'), 'fall_mid': ('middle', 'SE'),
    'rise_cabNear': ('front', 'SW'), 'rise_cabFar': ('front', 'NE'), 'rise_mid': ('middle', 'SW'),
    'horiz_cabR': ('front', 'E'), 'horiz_cabL': ('front', 'W'), 'horiz_mid': ('middle', 'E'),
    'vert_cabNear': ('front', 'S'), 'vert_cabFar': ('front', 'N'), 'vert_mid': ('middle', 'S'),
}
SIDE_LEN = mt.CAR_M * mt.PX_M_DIAG_H          # a car's side view on a 512-px tile (407 px)


# The window glass, by each train's own colour (rgb float arrays; lum = their mean, sat = max - min):
# most are dark grey; the K- and C-Trains' a dark blue (the C-Train's black window band not lit with it),
# the S-Train's glass and its dark window band one (its reflections broke the glass up);
# the 東涌綫 train's a light blue; the 迪士尼綫's a dark teal (its Mickey windows too).
def glass_of(train, r, g, b, lum, sat):
    if train == 'tcl':
        return (b - r > 30) & (b > 105) & (lum < 205)
    if train == 'disney':
        return (lum < 125) & (g - r > 15) & (b - r > 10)
    if train in ('ktrain', 'ctrain'):
        return (lum < 110) & (b - r > 4) & (sat < 90)
    if train == 'strain':      # (its glass and the dark band round it as one: the band lit with it)
        return (lum < 120) & (sat < 60)
    return (lum < 105) & (sat < 60)


def cell(sheet, d):
    a = np.asarray(sheet)
    H, W = a.shape[:2]
    cw, ch = W // 4, H // 2
    i = DIRS.index(d)
    return a[(i // 4) * ch:(i // 4 + 1) * ch, (i % 4) * cw:(i % 4 + 1) * cw].copy()


def label(mask):
    """8-connected components: (labels, sizes) with sizes[k - 1] the size of label k."""
    h, w = mask.shape
    lab = np.zeros((h, w), np.int32)
    sizes = []
    for y0, x0 in zip(*np.nonzero(mask)):
        if lab[y0, x0]:
            continue
        n = len(sizes) + 1
        stack = [(y0, x0)]
        lab[y0, x0] = n
        count = 0
        while stack:
            y, x = stack.pop()
            count += 1
            for yy in (y - 1, y, y + 1):
                for xx in (x - 1, x, x + 1):
                    if 0 <= yy < h and 0 <= xx < w and mask[yy, xx] and not lab[yy, xx]:
                        lab[yy, xx] = n
                        stack.append((yy, xx))
        sizes.append(count)
    return lab, sizes


def clean(a):
    """The car alone (what stands apart from it dropped, with its faint edge), the magenta off its edges."""
    a = a.astype(np.float32)
    al = a[..., 3]
    al[al < 10] = 0
    lab, sizes = label(al > 24)
    if sizes:
        body = lab == (int(np.argmax(sizes)) + 1)
        keep = np.asarray(Image.fromarray(body.astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(5))) > 0
        al[~keep] = 0
    # (the magenta: on the edge, where the car meets the transparency, the red and blue over the green)
    solid = al > 250
    inner = np.asarray(Image.fromarray(solid.astype(np.uint8) * 255).filter(ImageFilter.MinFilter(5))) > 0
    edge = (al > 0) & ~inner
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    spill = np.clip(np.minimum(r, b) - g, 0, None) * edge
    a[..., 0] = r - spill
    a[..., 2] = b - spill
    a[..., 3] = al
    return a.clip(0, 255).astype(np.uint8)


def bottom_slope(a):
    al = a[..., 3] > 100
    ys, xs = np.nonzero(al)
    x0, x1 = xs.min(), xs.max()
    cols = np.arange(int(x0 + 0.25 * (x1 - x0)), int(x0 + 0.75 * (x1 - x0)))
    bottoms = np.array([np.nonzero(al[:, x])[0].max() for x in cols], np.float32)
    k, c = np.polyfit(cols, bottoms, 1)
    res = bottoms - (k * cols + c)
    keep = np.abs(res) < 2.5 * np.median(np.abs(res)) + 1
    return float(np.polyfit(cols[keep], bottoms[keep], 1)[0])


def sheared_to(img, target):
    """Sheared upright about the picture's middle until its bottom edge runs at `target`."""
    a = np.asarray(img)
    sh = target - bottom_slope(a)
    if abs(sh) < 0.003:
        return img
    w, h = img.size
    pad = int(abs(sh) * w / 2) + 2
    canvas = Image.new('RGBA', (w, h + 2 * pad), (0, 0, 0, 0))
    canvas.paste(img, (0, pad))
    out = canvas.convert('RGBa').transform(canvas.size, Image.AFFINE, (1, 0, 0, -sh, 1, sh * w / 2), resample=Image.BICUBIC).convert('RGBA')
    # (the same height again, the middle kept where it was)
    return out.crop((0, pad, w, pad + h)) if pad else out


def resized(img, k):
    return img.convert('RGBa').resize((max(1, round(img.size[0] * k)), max(1, round(img.size[1] * k))), Image.LANCZOS).convert('RGBA')


def bbox(img):
    ys, xs = np.nonzero(np.asarray(img)[..., 3] > 100)
    return int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1


def crop_to_alpha(img):
    ys, xs = np.nonzero(np.asarray(img)[..., 3] > 0)
    box = (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)
    return img.crop(box), box


def column_extent(al):
    solid = al > 200
    h = solid.shape[0]
    has = solid.any(0)
    top = np.where(has, solid.argmax(0), 0)
    bot = np.where(has, h - 1 - solid[::-1].argmax(0), 0)
    return has, top, bot


# (the body's light paint: the R-Train's grey a little darker than the rest)
LIGHT_MIN = {'rtrain': 112}
# (how far down the side the glass goes, of the car's height in its columns: the dark skirt below the
# S-Train's and the R-Train's windows is no glass)
GLASS_LOW = {'strain': 0.66, 'rtrain': 0.68}


def windows(train, img, name):
    """The glass on the car's side: its colour, under the roof (each patch's middle below 0.3 of the
    car's height in its columns), above the under-frame (the lowest of the body's light paint in each
    column), off the cab's front; none seen end-on."""
    a = np.asarray(img).astype(np.float32)
    rgb, al = a[..., :3], a[..., 3]
    h, w = al.shape
    out = np.zeros((h, w), bool)
    if name.startswith('vert'):
        return out
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    lum = rgb.mean(2)
    sat = rgb.max(2) - rgb.min(2)
    glass = (al > 200) & glass_of(train, r, g, b, lum, sat)
    light = (al > 200) & (lum > LIGHT_MIN.get(train, 140)) & (sat < 60)
    has, top, bot = column_extent(al)
    for x in np.nonzero(light.any(0))[0]:
        low = np.nonzero(light[:, x])[0].max()
        glass[low + 1:, x] = False
    glass[:, ~light.any(0)] = False
    # off the cab's front: its last 16% of the car's length on screen (a streamlined nose's glass too)
    xs = np.nonzero(has)[0]
    x0, x1 = xs.min(), xs.max()
    nose = int(round(0.16 * (x1 - x0)))
    if 'cabNear' in name and name.startswith('fall') or 'cabR' in name:
        glass[:, x1 - nose:] = False
    if 'cabNear' in name and name.startswith('rise') or 'cabL' in name:
        glass[:, :x0 + nose + 1] = False
    # (the cab at the far end: its front faces away, its windscreen out of sight)
    lab, sizes = label(glass)
    span = np.maximum(1, bot - top)
    for k, size in enumerate(sizes, 1):
        ys, xs_ = np.nonzero(lab == k)
        rel = float(np.mean((ys - top[xs_]) / span[xs_]))
        if size < 4 or rel < 0.3 or rel > GLASS_LOW.get(train, 1):
            out[ys, xs_] = False
        else:
            out[ys, xs_] = True
    return out


def lit_layer(train, img, name):
    win = windows(train, img, name)
    # (opened - the door seams' thin lines away - then closed over the glass's reflections)
    m = Image.fromarray(win.astype(np.uint8) * 255).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3))
    m = m.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.MinFilter(3))
    m = np.asarray(m.filter(ImageFilter.GaussianBlur(0.6)), np.float32) / 255.0
    a = np.asarray(img).astype(np.float32)
    out = np.zeros(a.shape, np.float32)
    out[..., :3] = mt.LIT_RGB * 0.75 + a[..., :3] * 0.25
    out[..., 3] = np.clip(m * (a[..., 3] / 255.0), 0, 1) * 235
    return Image.fromarray(out.clip(0, 255).astype(np.uint8), 'RGBA')


def lamp_points(img, name):
    """The lamps on a cab front facing the viewer: small bright spots (white or red) in its nose -
    the two furthest apart of those, each its middle in the picture's px. Only on cabNear and the
    side views' cab end."""
    a = np.asarray(img).astype(np.float32)
    rgb, al = a[..., :3], a[..., 3]
    lum = rgb.mean(2)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    bright = (al > 220) & (((lum > 215) & (rgb.min(2) > 185)) | ((r > 200) & (g < 90) & (b < 90) & (r - g > 130)))
    has, top, bot = column_extent(al)
    xs = np.nonzero(has)[0]
    x0, x1 = xs.min(), xs.max()
    h = al.shape[0]
    region = np.zeros_like(bright)
    L = x1 - x0
    if name.startswith('fall') or 'cabR' in name:
        region[:, x1 - int(0.10 * L):] = True
    elif name.startswith('rise') or 'cabL' in name:
        region[:, :x0 + int(0.10 * L) + 1] = True
    else:    # vert cabNear: the front at the bottom
        rows = np.nonzero((al > 200).any(1))[0]
        region[int(rows.max() - 0.16 * (rows.max() - rows.min())):, :] = True
    # (not the very edge: highlights along the outline)
    inner = np.asarray(Image.fromarray(((al > 200) * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(5))) > 0
    spots = bright & region & inner
    lab, sizes = label(spots)
    blobs = []
    for k, size in enumerate(sizes, 1):
        if 2 <= size <= 80:
            ys, xs_ = np.nonzero(lab == k)
            blobs.append((size, float(xs_.mean()), float(ys.mean())))
    if not blobs:
        return []
    if len(blobs) == 1:
        return [[round(blobs[0][1], 1), round(blobs[0][2], 1)]]
    # the two furthest apart (the headlamps sit either side of the front; a logo in its middle)
    best = max(((p, q) for i, p in enumerate(blobs) for q in blobs[i + 1:]), key=lambda pq: (pq[0][1] - pq[1][1]) ** 2 + (pq[0][2] - pq[1][2]) ** 2)
    return [[round(p[1], 1), round(p[2], 1)] for p in best]


def dots(size, points):
    im = Image.new('RGBA', size, (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    for x, y in points:
        d.rectangle((x - 1, y - 1, x + 1, y + 1), fill=(0, 255, 0, 255))
    return im


def dot_points(img):
    a = np.asarray(img).astype(np.float32)
    on = (a[..., 1] > 60) & (a[..., 3] > 60)
    lab, sizes = label(on)
    pts = []
    for k, size in enumerate(sizes, 1):
        ys, xs = np.nonzero(lab == k)
        w = a[ys, xs, 3]
        pts.append((size, float((xs * w).sum() / w.sum()), float((ys * w).sum() / w.sum())))
    pts.sort(reverse=True)
    return [[round(x, 1), round(y, 1)] for _, x, y in pts[:2]]


def with_layers(car, fn):
    out = fn(car)
    for layer in ('lit', 'dots'):
        canvas = Image.new('RGBA', out['img'].size, (0, 0, 0, 0))
        out[layer] = canvas
        if not np.asarray(car[layer])[..., 3].any():
            continue
        moved = fn({**car, 'img': car[layer]})
        dx, dy = out['ax'] - moved['ax'], out['ay'] - moved['ay']
        assert abs(dx - round(dx)) < 1e-6 and abs(dy - round(dy)) < 1e-6, (dx, dy)
        canvas.alpha_composite(moved['img'], (int(round(dx)), int(round(dy))))
        out[layer] = canvas
    return out


def side_lines(img, s, side, band):
    """A car's roof and under-body lines (y = r + s x) by its `side` end: each line's r, from the
    columns `band` px in from that end (4 px off its corner). The roof is the body's top in each
    column (a run of 4 opaque px: no pantograph wire), the high part of it skipped (the pantograph's
    frame, the roof boxes); the under-body the body's lowest, the bogies below it skipped."""
    a = np.asarray(img)[..., 3] > 100
    h, w = a.shape
    xs = np.nonzero(a.any(0))[0]
    x0, x1 = xs.min(), xs.max()
    cols = range(x0 + 4, int(x0 + 4 + band)) if side == 'left' else range(int(x1 - 4 - band), x1 - 3)
    thick = a[:-3] & a[1:-2] & a[2:-1] & a[3:]
    tops, bots = [], []
    for x in cols:
        ys = np.nonzero(thick[:, x])[0]
        if len(ys):
            tops.append(ys.min() - s * x)
            bots.append(ys.max() + 3 - s * x)
    return float(np.percentile(tops, 70)), float(np.percentile(bots, 30))


# the cab views' nose: which end of the picture
NOSE_SIDE = {'fall_cabNear': 'right', 'fall_cabFar': 'left', 'rise_cabNear': 'left', 'rise_cabFar': 'right'}


def body_lines(img, s, nose):
    """A diagonal car's roof and under-body as lines (y = c + k x), fitted along its body - off its
    corners, off the nose (its last 22%), the pantograph and roof boxes above the roof and the bogies
    below the body left out: ((c, k) top, (c, k) bottom)."""
    a = np.asarray(img)[..., 3] > 100
    thick = a[:-3] & a[1:-2] & a[2:-1] & a[3:]
    xs = np.nonzero(a.any(0))[0]
    x0, x1 = xs.min(), xs.max()
    span = x1 - x0
    lo, hi = x0 + 0.06 * span, x1 - 0.06 * span
    if nose == 'right':
        hi = x1 - 0.22 * span
    elif nose == 'left':
        lo = x0 + 0.22 * span
    X, T, B = [], [], []
    for x in range(int(lo), int(hi)):
        ys = np.nonzero(thick[:, x])[0]
        if len(ys):
            X.append(x)
            T.append(ys.min())
            B.append(ys.max() + 3)
    X, T, B = (np.array(v, np.float64) for v in (X, T, B))
    lines = []
    for Y, pct in ((T, 70), (B, 30)):
        r = Y - s * X
        keep = np.abs(r - np.percentile(r, pct)) < 4
        k, c = np.polyfit(X[keep], Y[keep], 1)
        lines.append((c, k))
    return lines


def straightened(img, name):
    """(Norton 2026-12-25: 東涌綫的頭卡車身角度同路軌唔平行) A cab car drawn in a little perspective - its
    roof flatter than the track, the car taller toward its nose - straightened column by column: its
    roof and under-body lines laid along the track's slope, the body as tall as at its gangway end (as
    the middle car it joins). A picture within 0.012 of the track's slope is left as drawn. Returns
    the picture and where a point of the old one is on it (the lamps, found on the sharp original)."""
    kind = name.split('_')[0]
    s = 0.5 if kind == 'fall' else -0.5
    nose = NOSE_SIDE[name]
    (ct, kt), (cb, kb) = body_lines(img, s, nose)
    if max(abs(kt - s), abs(kb - s)) < 0.012:
        return img, lambda x, y: (x, y)
    pad = 40
    a = np.asarray(img).astype(np.float64)
    a = np.pad(a, ((pad, pad), (0, 0), (0, 0)))
    ct, cb = ct + pad, cb + pad
    h, w = a.shape[:2]
    xs = np.nonzero(a[..., 3].max(0) > 0)[0]
    xg = xs.min() if nose == 'right' else xs.max()
    top_g, bot_g = ct + kt * xg, cb + kb * xg
    # premultiplied, so the edges blend with nothing rather than with black
    pre = a.copy()
    pre[..., :3] *= a[..., 3:4] / 255.0
    out = np.zeros_like(a)
    ys = np.arange(h, dtype=np.float64)
    for x in range(w):
        yt, yb = ct + kt * x, cb + kb * x
        yt2, yb2 = top_g + s * (x - xg), bot_g + s * (x - xg)
        src = yt + (ys - yt2) * (yb - yt) / (yb2 - yt2)
        for ch in range(4):
            out[:, x, ch] = np.interp(src, ys, pre[:, x, ch], left=0, right=0)
    alpha = out[..., 3:4]
    out[..., :3] = np.where(alpha > 0, out[..., :3] * 255.0 / np.maximum(alpha, 1e-6), 0)
    res, box = crop_to_alpha(Image.fromarray(out.clip(0, 255).round().astype(np.uint8), 'RGBA'))

    def moved(x, y):
        yt, yb = ct + kt * x, cb + kb * x
        yt2, yb2 = top_g + s * (x - xg), bot_g + s * (x - xg)
        return x - box[0], yt2 + (y + pad - yt) * (yb2 - yt2) / (yb - yt) - box[1]
    return res, moved


def train_cars(train):
    sheets = {part: Image.open(SRC / train / f'{train}-{part}-hybrid-transparent.png').convert('RGBA') for part in ('front', 'middle')}
    imgs = {}
    for name, (part, d) in VIEWS.items():
        img = Image.fromarray(clean(cell(sheets[part], d)), 'RGBA')
        kind = name.split('_')[0]
        if kind in ('fall', 'rise'):
            img = sheared_to(img, 0.5 if kind == 'fall' else -0.5)
        imgs[name] = img
    # one scale for the train: its middle car's side the 22.5 m slot
    k = SIDE_LEN / (bbox(imgs['horiz_mid'])[2] - bbox(imgs['horiz_mid'])[0])
    cars = {}
    for name, img in imgs.items():
        img, _ = crop_to_alpha(resized(img, k))
        lamps = lamp_points(img, name) if ('cab' in name and 'cabFar' not in name) else []
        if name in NOSE_SIDE:
            img, moved = straightened(img, name)
            lamps = [[round(v, 1) for v in moved(x, y)] for x, y in lamps]
        cars[name] = {'img': img, 'kind': name.split('_')[0], 'lamps': lamps}
    # anchors: the middle cars' as the M-Train's; the cab cars' by their gangway end against them
    width_m = None
    for kind in ('fall', 'rise', 'horiz', 'vert'):
        mid = cars[f'{kind}_mid']
        if width_m is None:
            # the car's width as the diagonal views draw it, in metres
            x0, _, x1, _ = bbox(mid['img'])
            width_m = (x1 - x0) / (mt.PX_M_AXIS * 2 / np.sqrt(5)) - mt.CAR_M
        mid['ax'] = mid['img'].size[0] / 2
        if kind == 'rise':
            a = np.asarray(mid['img'])
            col = a[:, mid['img'].size[0] // 2, 3] > 128
            mid['ay'] = np.nonzero(col)[0].max() - width_m / 2 * mt.PX_M_AXIS / np.sqrt(5)
        else:
            mid['ay'] = mt.anchor_y(mid['img'], kind, width_m)
    for name, car in cars.items():
        if 'mid' in name:
            continue
        kind = car['kind']
        mid = cars[f'{kind}_mid']
        X0, Y0, X1, Y1 = bbox(car['img'])
        m0, n0, m1, n1 = bbox(mid['img'])
        # which end is the gangway's: (x side, y side) of the picture
        gang = {
            'fall_cabNear': ('left', 'top'), 'fall_cabFar': ('right', 'bottom'),
            'rise_cabNear': ('right', 'top'), 'rise_cabFar': ('left', 'bottom'),
            'horiz_cabR': ('left', 'bottom'), 'horiz_cabL': ('right', 'bottom'),
            'vert_cabNear': ('middle', 'top'), 'vert_cabFar': ('middle', 'bottom'),
        }[name]
        car['ax'] = {'left': X0 + (mid['ax'] - m0), 'right': X1 - (m1 - mid['ax']), 'middle': (X0 + X1) / 2 + (mid['ax'] - (m0 + m1) / 2)}[gang[0]]
        car['ay'] = Y0 + (mid['ay'] - n0) if gang[1] == 'top' else Y1 - (n1 - mid['ay'])
        if kind in ('fall', 'rise', 'horiz'):
            # (Norton 2026-12-25: 第一卡同第二卡既alignment - the sheets' cab and middle cars were drawn
            # apart, their ends a few px out, and a pantograph by the end lifts the box's top): the cab's
            # roof and under-body lines carried on from the middle car's, at the gangway end
            s = {'fall': 0.5, 'rise': -0.5, 'horiz': 0.0}[kind]
            # (measured just by the end: some sheets draw the cab in a little perspective, its roof
            # flatter than its under-body further along)
            band = 0.12 * (m1 - m0)
            cab_top, cab_bot = side_lines(car['img'], s, gang[0], band)
            mid_top, mid_bot = side_lines(mid['img'], s, gang[0], band)
            # (each line's height at the anchor: the cab's to be the middle car's)
            want = [(mid_top + s * mid['ax'] - mid['ay']), (mid_bot + s * mid['ax'] - mid['ay'])]
            car['ay'] = float(np.mean([cab_top + s * car['ax'] - want[0], cab_bot + s * car['ax'] - want[1]]))
    for name, car in cars.items():
        car['lit'] = lit_layer(train, car['img'], name)
        # (the lamps found before the picture was straightened, train_cars)
        lamps = car['lamps']
        car['dots'] = dots(car['img'].size, lamps)
    for name in [n for n in list(cars) if cars[n]['kind'] in ('fall', 'rise')]:
        base = cars[name]
        variants = {}
        for g, grade in mt.GRADES.items():
            variants[f'{name}_up{g}'] = with_layers(base, lambda c: mt.sheared(c, grade, 1))
            variants[f'{name}_dn{g}'] = with_layers(base, lambda c: mt.sheared(c, grade, -1))
        variants[f'{name}_ys'] = with_layers(base, lambda c: mt.yawed(c, True))
        variants[f'{name}_yf'] = with_layers(base, lambda c: mt.yawed(c, False))
        for vname, v in variants.items():
            v['kind'] = base['kind']
            v['lamps'] = dot_points(v['dots']) if base['lamps'] else []
            cars[vname] = v
    return cars, k, width_m


def debug_sheet(train, cars, path):
    """The straight views on grey, by day and with the night light, the lamps ringed."""
    names = ['fall_cabNear', 'fall_mid', 'fall_cabFar', 'rise_cabNear', 'rise_mid', 'rise_cabFar', 'horiz_cabR', 'horiz_mid', 'horiz_cabL', 'vert_cabNear', 'vert_mid', 'vert_cabFar']
    tiles = []
    for n in names:
        c = cars[n]
        day = Image.new('RGBA', c['img'].size, (150, 156, 150, 255))
        day.alpha_composite(c['img'])
        night = Image.new('RGBA', c['img'].size, (30, 34, 40, 255))
        dark = c['img'].copy()
        da = np.asarray(dark).astype(np.float32)
        da[..., :3] *= 0.35
        night.alpha_composite(Image.fromarray(da.astype(np.uint8), 'RGBA'))
        lit = np.asarray(c['lit']).astype(np.float32)
        na = np.asarray(night).astype(np.float32)
        na[..., :3] = np.clip(na[..., :3] + lit[..., :3] * (lit[..., 3:] / 255.0) * 0.9, 0, 255)
        night = Image.fromarray(na.astype(np.uint8), 'RGBA')
        d = ImageDraw.Draw(night)
        for x, y in c['lamps']:
            d.ellipse((x - 4, y - 4, x + 4, y + 4), outline=(255, 230, 0, 255))
        d2 = ImageDraw.Draw(day)
        d2.ellipse((c['ax'] - 3, c['ay'] - 3, c['ax'] + 3, c['ay'] + 3), outline=(255, 0, 0, 255))
        pair = Image.new('RGB', (c['img'].size[0], c['img'].size[1] * 2 + 2), (255, 255, 255))
        pair.paste(day.convert('RGB'), (0, 0))
        pair.paste(night.convert('RGB'), (0, c['img'].size[1] + 2))
        tiles.append(pair)
    W = sum(t.size[0] + 6 for t in tiles[:3])
    rows = [tiles[i:i + 3] for i in range(0, len(tiles), 3)]
    H = sum(max(t.size[1] for t in r) + 6 for r in rows)
    sheet = Image.new('RGB', (max(W, sum(t.size[0] + 6 for t in rows[-1])), H + 20), (255, 255, 255))
    ImageDraw.Draw(sheet).text((4, 2), train, fill=(0, 0, 0))
    y = 18
    for r in rows:
        x = 0
        for t in r:
            sheet.paste(t, (x, y))
            x += t.size[0] + 6
        y += max(t.size[1] for t in r) + 6
    sheet.save(path)


def main():
    args = sys.argv[1:]
    debug = None
    if '--debug' in args:
        i = args.index('--debug')
        debug = Path(args[i + 1])
        del args[i:i + 2]
        debug.mkdir(parents=True, exist_ok=True)
    trains = args or [t for t in TRAINS if t not in MODELLED]
    OUT.mkdir(parents=True, exist_ok=True)
    existing = {}
    if ART_JS.exists():
        text = ART_JS.read_text(encoding='utf-8')
        existing = json.loads(text[text.index('Object.freeze(') + len('Object.freeze('):text.rindex(');\n\nif')])
    art = dict(existing)
    for train in trains:
        cars, k, width_m = train_cars(train)
        if debug:
            debug_sheet(train, cars, debug / f'{train}.png')
        entry = {}
        for name in sorted(cars):
            c = cars[name]
            path = f'Models/metroTrain/car_{train}_{name}.png'
            lit_path = f'Models/metroTrain/car_{train}_{name}_lit.png'
            # (on its view's power-of-two canvas, as all the metro's cars: mipmapped, no blocky edges)
            (img, lit), anchor, lamps, size = mt.on_canvas(name.split('_')[0], [c['img'], c['lit']], [float(c['ax']), float(c['ay'])], c.get('lamps') or [])
            img.save(ROOT / path, optimize=True)
            lit.save(ROOT / lit_path, optimize=True)
            entry[name] = {'path': path, 'key': f'metro_car_{train}_{name}', 'size': size,
                           'anchor': [round(anchor[0], 1), round(anchor[1], 1)],
                           'lit': {'path': lit_path, 'key': f'metro_car_{train}_{name}_lit'}}
            if lamps:
                entry[name]['lamps'] = lamps
        art[train] = entry
        lamps = sum(1 for n in entry if entry[n].get('lamps'))
        print(f'{train}: {len(entry)} pictures, scale {k:.3f}, width {width_m:.2f} m, lamps on {lamps}')
    ART_JS.write_text(
        '// Generated by scripts/prepare-metro-hybrid-trains.py - the 地鐵車款 from Norton\'s hybrid sheets, and by\n'
        '// scripts/blender/metro_glb_game_art.py those from 3D models (its DESIGNS)\n'
        '// (metro.js METRO_TRAIN_DESIGNS): each design\'s pictures and the pixel where the car\'s middle sits\n'
        '// on the rails (a 512-px tile\'s scale, as metro-train-art.js). Loaded only for a train of the design.\n'
        f'const METRO_HYBRID_TRAIN_ART = Object.freeze({json.dumps({t: art[t] for t in TRAINS if t in art}, indent=1, ensure_ascii=False)});\n\n'
        "if (typeof module !== 'undefined' && module.exports) module.exports = { METRO_HYBRID_TRAIN_ART };\n",
        encoding='utf-8')
    print('wrote', ART_JS.relative_to(ROOT))


if __name__ == '__main__':
    main()
