"""SUPERSEDED (2026-12-27) by scripts/prepare-light-rail-assets.py: the cars are 3D models now (vehicle-models-draft/lightrail).

輕鐵 car designs (Norton, 2026-12-06: 我想好似巴士咁俾多幾款輕鐵玩家選擇): the game's pictures of each design,
from Norton's 8-direction sheets in scripts/source-art/lightRail/original/designs/ (kept as they are: on
black, NW N NE over W E over SW S SE, each labelled, a footer under them).

Every design is drawn as the one car the game had until then (the Comeng atlas,
HeungShing_LRV_Comeng_PhaseI_8Dir_atlas.png; its script is this file in git before 2026-12-06): each view
squared as that car's were and then made that car's size - its side's and its end's x spans and its wall
(REF) - so every design stands on the track as long, as wide and as tall as the others, a pair's two cars
meet, and the lamps sit where that car's did (LAMPS, read by hand off it, from the footprint's middle).

輕鐵只有一邊有門 (Norton): the doors are on the car's left, in all eight views of every sheet. A pair's second
car (coupled back to back) is drawn mirrored in the game, so its doors are on the same side
(light-rail-lines.js); nothing here is mirrored for it.

Fixed on the way in - slips in every one of the sheets:
- E (side on, its cab to the right): the roof's pantograph and boxes in the W view's order, not turned round
  (the pantograph stood over the front half, over the back half in every other view): the roof between its
  end caps turned end for end.
- N (end on, its back to the viewer): the pantograph at the far end of the roof (the front): the roof's
  pantograph moved down to the near end and its boxes up (turn_end_roof).

Per view, as the atlas car's (scripts/prepare-tram-assets.py's squaring, Norton-approved):
- The four diagonal views: the two slopes off the art's own straight lines and the near corner where the
  end's lines give way to the side's (scripts/source-art/buses/bus-detect.py); the roof's far edge off the
  outline where nothing stands on it, its near edge the brightest line under it (the cant rail's
  highlight). Squared column by column (the wall upright, the roof laid at 0.5 each way, what stands on it
  upright), then made REF's car. The fall views are squared as rise views, flipped, and flipped back.
- The side views: true side elevations, the roof's near edge the brightest row under its top; length, wall
  and roof made REF's.
- The end views: the end face's top found off the art (the destination board's top over the windscreen at
  the cab; the upper red lamps' at the back), then made REF's width, wall and length down the screen.
`pins` in DESIGNS set any of these by hand where the reading goes wrong.

Writes Models/lightRail/lrv_<design>_<view>.png (power-of-two canvases, an 8-px clear margin, colour carried
out under clear pixels; diagonal views tilted for a ramp too, _r / _l), light-rail-art.js, and to
scripts/source-art/lightRail/squared/<design>/ (gitignored) the squared pictures, *_check.png overlays and
contact.png (the eight round one spot, on the footprint, at the game's size x2).
Run: .venv/bin/python -B scripts/prepare-light-rail-assets-v2.py
"""
import importlib.util
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
SHEETS = ROOT / 'scripts/source-art/lightRail/original/designs'
OUT = ROOT / 'scripts/source-art/lightRail/squared'
GAME = ROOT / 'Models/lightRail'
ART_JS = ROOT / 'light-rail-art.js'
GUTTER = 8


def _load(name, rel):
    spec = importlib.util.spec_from_file_location(name, ROOT / rel)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


bd = _load('bus_detect', 'scripts/source-art/buses/bus-detect.py')
sq = _load('square_bus', 'scripts/source-art/buses/square-bus.py')

# The designs, in the buying list's order (light-rail-lines.js LIGHT_RAIL_DESIGNS has their figures).
DESIGNS = {
    'comeng1988': dict(sheet='lrv-comeng-1988.png'),         # 第一期 Comeng, 1988 原裝
    'kawasaki1992': dict(sheet='lrv-kawasaki-1992.png'),     # 第二期 Kawasaki, 1992 原裝
    'comengKcr': dict(sheet='lrv-comeng-kcr.png'),           # 第一期 Comeng, 九鐵色 (1997-)
    'goninanKcr': dict(sheet='lrv-goninan-kcr.png'),         # 第三期 Goninan, 九鐵色
    'kawasakiKcr': dict(sheet='lrv-kawasaki-kcr.png'),       # 第二期 Kawasaki, 九鐵色 (2002-2007)
    'phase4Mtr': dict(sheet='lrv-phase4-mtr.png',            # 第四期 UGL/CSR, 港鐵色 (2009-)
                      pins={'vert_front': {'near': 140}}),   # (its board sits in a black mask)
    'comengRefurb': dict(sheet='lrv-comeng-refurb.png'),     # 翻新第一期, 港鐵色 (2011-); two doors (Norton: 用2對門先)
}
DEFAULT_DESIGN = 'comeng1988'

SHEET_ORDER = ('NW', 'N', 'NE', 'W', 'E', 'SW', 'S', 'SE')
# each sheet view as the game's: rise_* down-left to up-right, fall_* down-right to up-left, horiz_* side on,
# vert_* end on; _front / _rear the end toward the viewer (horiz: the way its cab points)
VIEW_OF = {'NE': 'rise_rear', 'SW': 'rise_front', 'NW': 'fall_rear', 'SE': 'fall_front',
           'E': 'horiz_right', 'W': 'horiz_left', 'S': 'vert_front', 'N': 'vert_rear'}

# The atlas car, squared (its rise_rear, the reference then): px, and the game's size for it
REF = dict(side_x=264.0, end_x=56.7, wall=114.3)
# the rails (under the wheels) this far below the footprint's middle in every diagonal view, so a pair's
# two pictures - a front view and a rear one, the second mirrored - stand on one line (Norton 2026-12-11:
# 好似兩卡沒有對齊一直線); the median of the views as the footprint put them, px at REF's size
RAILS_UNDER_ANCHOR = 28.85
LRV_M = (20.2, 2.65)
DRAW_SCALE = 0.85              # Norton, 2026-11-15: at the world's 20 m a tile, 再細少少
LRV_CAR_TILES = LRV_M[0] / 20 * DRAW_SCALE
TILE_X_PX = 100 / 2            # a tile edge's x span at TILE_WIDTH 100
SQRT2 = np.sqrt(2)
SCALE = LRV_CAR_TILES * TILE_X_PX / REF['side_x']

# The atlas car's lamps, px from the footprint's middle at SCALE (heads: the cab's two headlamps; tails:
# the back's two upper red lamps - where each shows)
LAMPS = {
    'rise_front': {'heads': [(-153.3, 26.1), (-120.6, 42.8)]},
    'rise_rear': {'tails': [(-151.4, -42.8), (-116.4, -25.5)]},
    'fall_front': {'heads': [(149.5, 25.1), (118.2, 43.1)]},
    'fall_rear': {'tails': [(150.9, -44.2), (113.9, -26.8)]},
    'horiz_left': {'heads': [(-183.7, -12.8)], 'tails': [(179.5, -87.0)]},
    'horiz_right': {'heads': [(182.8, -17.2)], 'tails': [(-178.7, -86.0)]},
    'vert_front': {'heads': [(-22.0, 64.8), (23.2, 64.8)]},
    'vert_rear': {'tails': [(-21.2, -0.8), (20.9, -0.8)]},
}


# ── the sheet ───────────────────────────────────────────────────────────────────────────────────────
def grow(mask, n):
    for _ in range(n):
        mask = mask | np.roll(mask, 1, 0) | np.roll(mask, -1, 0) | np.roll(mask, 1, 1) | np.roll(mask, -1, 1)
    return mask


def cut_views(path):
    """The sheet's eight cars, keyed off the black: {sheet view: RGBA picture}. Each car's own outline (the
    biggest blob, its antialiased rim kept), never a straight cut through the sheet."""
    rgb = np.asarray(Image.open(path).convert('RGB'))
    H, W, _ = rgb.shape
    mask = rgb.max(2) > 6
    rule = [y for y in range(int(0.8 * H), H) if mask[y].mean() > 0.7]    # the footer's rule
    mask[rule[0] if rule else int(0.86 * H):] = False
    comps = [c for c in sq.components(grow(mask, 3)) if c[0] > 8000 and c[1][3] - c[1][1] > 100]
    assert len(comps) == 8, (path.name, [c[1] for c in comps])
    comps.sort(key=lambda c: c[2][1])
    rows = [comps[:3], comps[3:5], comps[5:]]
    ordered = [c for row in rows for c in sorted(row, key=lambda c: c[2][0])]
    out = {}
    for name, (_, (x0, y0, x1, y1), _) in zip(SHEET_ORDER, ordered):
        sub = rgb[y0:y1, x0:x1]
        alpha = np.clip((sub.max(2).astype(np.int16) - 3) * 40, 0, 255).astype(np.uint8)
        alpha[~grow(sq.largest(alpha > 128), 2)] = 0
        a = np.dstack([sub, alpha])
        a[alpha == 0, :3] = 0
        img = Image.fromarray(a, 'RGBA')
        out[name] = img.crop(img.getbbox())
    return out


def turn_side_roof(img):
    """A side view's roof between its end caps turned end for end (the E views kept the W views' order)."""
    a = np.asarray(img).copy()
    al = a[..., 3] > 100
    xs = np.nonzero(al.any(0))[0]
    x0, x1 = int(xs[0]), int(xs[-1])
    spans = np.array([(np.nonzero(r)[0][-1] - np.nonzero(r)[0][0]) if r.any() else 0 for r in al])
    top = int(np.nonzero(spans > 0.9 * (x1 - x0))[0][0])        # the body's top: the roof's near edge
    margin = int(0.09 * (x1 - x0))
    m0, m1 = x0 + margin, x1 + 1 - margin                          # (about the body's middle)
    a[:top + 2, m0:m1] = a[:top + 2, m0:m1][:, ::-1].copy()
    return Image.fromarray(a, 'RGBA')


def turn_end_roof(img, near):
    """An end-on view from behind: its roof, far end to near, in the order the other views give - the sheets
    drew the pantograph at the far end (the front) and the boxes nearer. Between the roof's far end and the
    end face (`near`) the roof is cut where nothing stands on it: the boxes go up to the far end as drawn,
    the pantograph (its arms reaching over what is beyond it, as they reached over the far end) down by the
    end face, plain roof laid where they were."""
    a = np.asarray(img).copy()
    al = a[..., 3] > 100
    h, w = al.shape
    lum = a[..., :3].astype(float).mean(2)
    cols = slice(int(0.3 * w), int(0.7 * w))
    spans = np.array([(np.nonzero(r)[0][-1] - np.nonzero(r)[0][0]) if r.any() else 0 for r in al])
    body = spans[int(near) + 5]
    top = int(np.nonzero(al[:, cols].any(1))[0][0])                  # the pantograph's head
    roof_top = int(np.nonzero(spans >= 0.8 * body)[0][0])           # the roof's far end
    # nothing on the roof across the middle: its grey, even (a pantograph's bar is even too, but red)
    sat = (a[..., :3].max(2).astype(int) - a[..., :3].min(2).astype(int))[:, cols]
    plain = (lum[:, cols].std(1) < 9) & al[:, cols].all(1) & (sat.mean(1) < 22)
    plain[:roof_top] = False
    pieces, y = [], top
    while y < near:
        if plain[y]:
            y += 1
            continue
        y0 = y
        while y < near and not plain[y]:
            y += 1
        pieces.append((y0, y))
    pieces = [p for p in pieces if p[1] - p[0] >= 4]
    if len(pieces) < 2 or pieces[0][0] > roof_top:
        return img, None
    panto, boxes = pieces[0], (pieces[1][0], pieces[-1][1])
    gap_far, gap_near, hb = boxes[0] - panto[1], int(near) - boxes[1], boxes[1] - boxes[0]
    # the pantograph's own pixels: everything over the roof's far end (its head and arms), and on the roof
    # its red-brown or dark parts - in the rounded cap only where they carry on down from the arms above
    # (the cap's own dark outline is not the pantograph's)
    pr, pg = a[..., 0].astype(int), a[..., 1].astype(int)
    looks = al & ((pr - pg > 25) | (lum < 95))
    cap_end = roof_top
    while cap_end < near and spans[cap_end] < 0.97 * body:
        cap_end += 1
    cap_end = min(int(near), cap_end + 2)
    own = np.zeros_like(al)
    own[top:roof_top] = al[top:roof_top]
    for y in range(roof_top, panto[1]):
        if y < cap_end:
            above = own[y - 1]
            own[y] = looks[y] & (above | np.roll(above, 1) | np.roll(above, -1))
        else:
            own[y] = looks[y]
    own[:, :int(0.12 * w)] = False
    own[:, int(0.88 * w):] = False
    # plain roof: the typical colour of each column over the rows with nothing on them
    plain_rows = np.nonzero(plain[roof_top:int(near)])[0] + roof_top
    filler = np.median(a[plain_rows], axis=0).round().astype(np.uint8) if len(plain_rows) else a[panto[1]]
    out = a.copy()
    out[:roof_top] = 0                                               # (the head and arms move)
    out[cap_end:int(near)] = filler
    # the rounded far end as it was, the pantograph's pixels in it filled across from the roof beside them
    for y in range(roof_top, cap_end):
        row = out[y].astype(float)
        hole = own[y]
        good = al[y] & ~hole
        if hole.any() and good.sum() >= 2:
            xs = np.nonzero(good)[0]
            for ch in range(3):
                row[hole, ch] = np.interp(np.nonzero(hole)[0], xs, row[good, ch])
        out[y] = row.round().astype(np.uint8)
    y_boxes = cap_end + max(0, gap_near - (cap_end - roof_top))
    out[y_boxes:y_boxes + hb] = a[boxes[0]:boxes[1]]
    shift = (int(near) - panto[1])                                   # the pantograph's piece, down to the face
    for y in range(top, panto[1]):
        ty = y + shift
        if 0 <= ty < h:
            out[ty][own[y]] = a[y][own[y]]
    return Image.fromarray(out, 'RGBA'), dict(roof_top=roof_top, panto=panto, boxes=boxes, shift=shift)


# ── the diagonal views (squared as rise views: the near end at the lower left) ─────────────────────
def diag_geometry(img, front, pins):
    """A rise view: its slopes (y down a px across), the near corner, the roof's near edge over it and its
    far edges - as the atlas's roof_geometry, read off any livery."""
    b = bd.find_box(img, 'BL' if front else 'TL', {})
    a = np.asarray(img)
    al = a[..., 3] > 100
    H, W = al.shape
    s_side, s_end = pins.get('s_side', -b['sideSlope']), pins.get('s_end', b['faceSlope'])
    xc = float(pins.get('corner', b['A'][0]))
    face_x = xc - b['C'][0]
    cols = np.arange(int(xc + 0.08 * W), int(0.95 * W))
    tops = np.array([np.argmax(al[:, x]) for x in cols], float)
    far0 = float(np.percentile(tops - s_side * (cols - xc), 85))     # (columns with nothing on the roof)
    depth0 = face_x * (abs(s_side) + abs(s_end))                     # the roof's depth from the end's width
    lum = a[..., :3].astype(float).mean(2)
    best = (-1.0, depth0)
    xs = cols[::2]
    for off in np.arange(0.4 * depth0, 1.8 * depth0, 1.0):
        ys = np.round(far0 + off + s_side * (xs - xc)).astype(int)
        ok = (ys >= 0) & (ys < H)
        on = al[ys[ok], xs[ok]]
        if on.any():
            v = float(lum[ys[ok], xs[ok]][on].mean())
            if v > best[0]:
                best = (v, off)
    yc = float(pins.get('yc', far0 + best[1]))
    x1 = float(np.nonzero(al.any(0))[0].max())
    cols2 = np.arange(int(xc) + 5, int(xc + 0.6 * (x1 - xc)))
    depth = np.array([yc + s_side * (x - xc) - np.argmax(al[:, x]) for x in cols2])
    lo = np.percentile(depth, 10)
    D = float(depth[(depth >= lo) & (depth <= lo + 10)].mean())
    x0 = xc - D / (s_end - s_side)
    return dict(s_side=float(s_side), s_end=float(s_end), xc=xc, yc=yc, x0=float(x0), x1=x1, depth=D)


def edges_of(g, s_side, s_end, xs):
    """The roof's near edge and far edge over each column, for slopes (s_side, s_end) about g's corner."""
    xc, yc, x0, x1 = g['xc'], g['yc'], g['x0'], g['x1']
    near = np.where(xs >= xc, yc + s_side * (xs - xc), yc + s_end * (xs - xc))
    ry = yc + s_end * (x0 - xc)                         # the end's far roof corner
    qy = yc + s_side * (x1 - xc)                        # the far end's near roof corner
    tx = x0 + (x1 - xc)                                 # the roof's far corner
    far = np.where(xs <= tx, ry + s_side * (xs - x0), qy + s_end * (xs - x1))
    return near, np.minimum(far, near)


def stretch_across(img, g, ks, ke):
    """The side's columns stretched ks times, the end's ke times, about the corner (nothing moves up
    or down): one render's car brought to another's length and width."""
    if abs(ks - 1) < 1e-3 and abs(ke - 1) < 1e-3:
        return img, dict(g)
    a = np.asarray(img.convert('RGBa')).astype(np.float32)
    h, w = a.shape[:2]
    xc = g['xc']
    lo, hi = xc - xc * ke, xc + (w - 1 - xc) * ks
    W = int(np.ceil(hi - lo)) + 1
    xo = np.arange(W) + lo
    xi = np.where(xo >= xc, xc + (xo - xc) / ks, xc + (xo - xc) / ke)
    out = np.zeros((h, W, 4), np.float32)
    for y in range(h):
        for ch in range(4):
            out[y, :, ch] = np.interp(xi, np.arange(w), a[y, :, ch], left=0, right=0)
    im = Image.fromarray(out.clip(0, 255).round().astype(np.uint8), 'RGBa').convert('RGBA')
    fx = lambda x: (xc + (x - xc) * (ks if x >= xc else ke)) - lo
    return im, dict(g, s_side=g['s_side'] / ks, s_end=g['s_end'] / ke, xc=xc - lo, x0=fx(g['x0']), x1=fx(g['x1']))


def remap_columns(img, near, far, near_n, far_n, upright):
    """Each column moved up or down in three parts: under the roof's near edge as uprights, between its
    near and far edges from (far, near) to (far_n, near_n), above the far edge as uprights. Returns the
    picture cropped and the crop's (x, y) offset."""
    a = np.asarray(img).astype(np.float32) / 255.0
    h, w = a.shape[:2]

    def fwd(x, y):
        e, f, en, fn = near[x], far[x], near_n[x], far_n[x]
        if y >= e:
            return en + upright * (y - e)
        if y >= f:
            return fn + (en - fn) * (y - f) / max(e - f, 1e-6)
        return fn - upright * (f - y)

    y0 = int(np.floor(min(fwd(x, 0) for x in range(w)))) - 2
    y1 = int(np.ceil(max(fwd(x, h - 1) for x in range(w)))) + 2
    pm = a.copy()
    pm[..., :3] *= pm[..., 3:4]
    out = np.zeros((y1 - y0, w, 4), np.float32)
    yo = np.arange(y0, y1, dtype=np.float64)
    for x in range(w):
        e, f, en, fn = near[x], far[x], near_n[x], far_n[x]
        roof = max((en - fn) / max(e - f, 1e-6), 1e-6)
        yi = np.where(yo >= en, e + (yo - en) / upright, np.where(yo >= fn, f + (yo - fn) / roof, f - (fn - yo) / upright))
        ok = (yi >= 0) & (yi <= h - 1)
        for ch in range(4):
            out[ok, x, ch] = np.interp(yi[ok], np.arange(h), pm[:, x, ch])
    al = out[..., 3:4]
    out[..., :3] = np.where(al > 1e-4, out[..., :3] / np.maximum(al, 1e-4), 0)
    im = Image.fromarray((out.clip(0, 1) * 255).round().astype(np.uint8), 'RGBA')
    box = im.getbbox()
    return im.crop(box), (box[0], y0 + box[1])


def square_diag(img, g, upright=None):
    """A rise view squared: the roof's edges laid at 0.5 each way from the corner."""
    sin_e = np.sqrt(abs(g['s_side'] * g['s_end']))
    if upright is None:
        upright = np.cos(np.radians(30)) / np.sqrt(1 - sin_e ** 2)
    xs = np.arange(img.width, dtype=np.float64)
    near, far = edges_of(g, g['s_side'], g['s_end'], xs)
    near_n, far_n = edges_of(g, -0.5, 0.5, xs)
    out, (ox, oy) = remap_columns(img, near, far, near_n, far_n, upright)
    return out, dict(xc=g['xc'] - ox, yc=g['yc'] - oy, x0=g['x0'] - ox, x1=g['x1'] - ox, upright=upright)


def level_wall(img, geo):
    """The wall made as tall at one end of the side as at the other. The sheets are drawn with a little
    perspective - the end nearer the viewer taller - so after squaring the roof's near edge lies at 0.5
    but the rails under the wheels steeper, a front view's more than a rear's; a pair's two cars (one of
    each, the second mirrored) then sat at different slopes (Norton 2026-12-11: 好似兩卡沒有對齊一直線).
    Under the roof's near edge every column is stretched so the rails run at 0.5 as well, the wall kept
    as tall as it is at the side's middle; the end takes the corner's stretch. Returns the picture (taller
    by a margin at the foot, nothing above it moved) and the rails' slope found."""
    a = np.asarray(img).astype(np.float32) / 255.0
    pad = 24
    a = np.concatenate([a, np.zeros((pad, a.shape[1], 4), np.float32)], axis=0)
    h, w = a.shape[:2]
    al = a[..., 3] > 200 / 255
    xc, yc, x1 = geo['xc'], geo['yc'], geo['x1']
    side = x1 - xc
    xs = np.arange(int(xc + side * 0.08), int(x1 - side * 0.08))
    xs = np.array([x for x in xs if al[:, x].any()])
    ys = np.array([np.nonzero(al[:, x])[0].max() for x in xs], float)
    # the rails: the line under the outline's lowest points (the wheels'), across the longest stretch
    best = None
    for i in range(0, len(xs), 2):
        for j in range(i + len(xs) // 3, len(xs), 2):
            s = (ys[j] - ys[i]) / (xs[j] - xs[i])
            b = ys[i] - s * xs[i]
            if np.all(ys <= s * xs + b + 0.6) and (best is None or xs[j] - xs[i] > best[2]):
                best = (s, b, xs[j] - xs[i])
    if best is None:
        return img, None
    s, b, _ = best
    edge = lambda x: yc - 0.5 * (x - xc)
    rail = lambda x: s * x + b
    wall = rail(xc + side / 2) - edge(xc + side / 2)
    stretch = lambda x: wall / max(rail(x) - edge(x), 1e-6)
    pm = a.copy()
    pm[..., :3] *= pm[..., 3:4]
    out = np.zeros_like(a)
    yo = np.arange(h, dtype=np.float64)
    for x in range(w):
        if x < xc:      # the end: its own roof edge, the corner's stretch
            e, f = yc - 0.5 * (xc - x), stretch(xc)
        else:
            xx = min(x, x1)
            e, f = edge(xx), stretch(xx)
        r_src = e + wall / f          # where the rails are in this column now
        yi = np.where(yo <= e, yo, np.where(yo <= e + wall, e + (yo - e) / f, r_src + (yo - e - wall)))
        ok = (yi >= 0) & (yi <= h - 1)
        for ch in range(4):
            out[ok, x, ch] = np.interp(yi[ok], np.arange(h), pm[:, x, ch])
    al = out[..., 3:4]
    out[..., :3] = np.where(al > 1e-4, out[..., :3] / np.maximum(al, 1e-4), 0)
    return Image.fromarray((out.clip(0, 1) * 255).round().astype(np.uint8), 'RGBA'), float(s)


def measure_diag(img, geo):
    """A squared rise view's sizes (px): the side's and the end's x span, the wall from the roof's near
    edge down to the rails - the line at 0.5 touching the wheels' bottoms all along the side."""
    al = np.asarray(img)[..., 3] > 100
    xc, yc = geo['xc'], geo['yc']
    low = [np.nonzero(al[:, x])[0].max() + 0.5 * (x - xc) for x in range(int(xc) + 10, int(geo['x1']) - 10) if al[:, x].any()]
    return dict(side_x=geo['x1'] - xc, end_x=xc - geo['x0'], wall=float(np.percentile(low, 95) - yc))


def footprint(geo, m):
    """A squared rise view's footprint and its middle, from the geometry every view shares once made REF's
    car - not from the picture's lowest pixels (a cab's coupler, low and out in front)."""
    x, y = geo['xc'], geo['yc'] + m['wall']
    sx, ex = m['side_x'], m['end_x']
    foot = [(x, y), (x + sx, y - 0.5 * sx), (x + sx - ex, y - 0.5 * (sx + ex)), (x - ex, y - 0.5 * ex)]
    return (x + (sx - ex) / 2, y - (sx + ex) / 4), foot


def diag_view(img, front, flip, pins):
    if flip:
        img = img.transpose(Image.FLIP_LEFT_RIGHT)
    g = diag_geometry(img, front, pins)
    xs = np.arange(img.width, dtype=float)
    near, far = edges_of(g, g['s_side'], g['s_end'], xs)
    lines = [(list(zip(xs, near)), (0, 255, 255, 255)), (list(zip(xs, far)), (255, 0, 255, 255))]
    first, geo = square_diag(img, g)
    m = measure_diag(first, geo)
    ks, ke = REF['side_x'] / m['side_x'], REF['end_x'] / m['end_x']
    up = geo['upright'] * REF['wall'] / m['wall']
    st, g2 = stretch_across(img, g, ks, ke)
    out, geo = square_diag(st, g2, upright=up)
    out, rails = level_wall(out, geo)
    m2 = measure_diag(out, geo)
    anchor, foot = footprint(geo, m2)
    # the footprint's middle set the same height over the wheels as every other view's
    al = np.asarray(out)[..., 3] > 200
    xs = [x for x in range(int(geo['xc'] + 0.12 * (geo['x1'] - geo['xc'])), int(geo['x1'] - 0.12 * (geo['x1'] - geo['xc']))) if al[:, x].any()]
    under = max(np.nonzero(al[:, x])[0].max() + 0.5 * (x - anchor[0]) for x in xs)
    dy = (under - RAILS_UNDER_ANCHOR) - anchor[1]
    anchor = (anchor[0], anchor[1] + dy)
    foot = [(fx, fy + dy) for fx, fy in foot]
    if flip:
        out, pts = flipped(out, [anchor] + foot)
        anchor, foot = pts[0], pts[1:5]
    info = dict(side=round(float(np.degrees(np.arctan(-g['s_side']))), 1), end=round(float(np.degrees(np.arctan(g['s_end']))), 1),
                stretch=[round(ks, 3), round(ke, 3), round(up, 3)], made={k: round(v, 1) for k, v in m2.items()},
                rails=None if rails is None else round(rails, 3))
    return out, anchor, foot, (img, lines), info


# ── the side and end-on views: rows moved in three bands ────────────────────────────────────────────
def remap_rows(img, near, far, f_wall, f_roof, fx):
    """Every column alike: x scaled by fx; under the row `near` the wall, scaled f_wall; between `far`
    and `near` the roof, f_roof; above `far` what stands on the roof, f_wall again. `near` lands at 0."""
    def fwd(y):
        if y >= near:
            return (y - near) * f_wall
        if y >= far:
            return -(near - y) * f_roof
        return -(near - far) * f_roof - (far - y) * f_wall
    W = int(round(img.width * fx))
    s = np.asarray(img.convert('RGBa').resize((W, img.height), Image.LANCZOS)).astype(np.float32) / 255.0
    top = fwd(0) - 2
    H = int(np.ceil(fwd(img.height - 1) - top)) + 3
    yo = np.arange(H) + top
    r_top = -(near - far) * f_roof
    yi = np.where(yo >= 0, near + yo / f_wall, np.where(yo >= r_top, near + yo / f_roof, far - (r_top - yo) / f_wall))
    out = np.zeros((H, W, 4), np.float32)
    ok = (yi >= 0) & (yi <= img.height - 1)
    for x in range(W):
        for ch in range(4):
            out[ok, x, ch] = np.interp(yi[ok], np.arange(img.height), s[:, x, ch])
    al = out[..., 3:4]
    out[..., :3] = np.where(al > 1e-4, out[..., :3] / np.maximum(al, 1e-4), 0)
    im = Image.fromarray((out.clip(0, 1) * 255).round().astype(np.uint8), 'RGBA')
    box = im.getbbox()
    return im.crop(box), lambda y: fwd(y) - top - box[1], box[0]


def side_rows(img, pins):
    """A side view's roof top (far, where nothing stands on it), its near edge (the brightest row just
    under: the cant rail's highlight) and the rails (the wheels' bottoms)."""
    a = np.asarray(img)
    al = a[..., 3] > 100
    h, w = al.shape
    tops = np.array([np.argmax(al[:, x]) for x in range(int(0.12 * w), int(0.88 * w))])
    far = float(np.percentile(tops, 85))
    lum = a[..., :3].astype(float).mean(2)
    mid = slice(int(0.15 * w), int(0.85 * w))
    near = max(range(int(far) + 2, int(far) + 30), key=lambda y: float(lum[y, mid][al[y, mid]].mean()) if al[y, mid].any() else 0.0)
    rail = float(np.nonzero(al[:, int(0.3 * w):int(0.7 * w)].any(1))[0].max())
    return float(pins.get('far', far)), float(pins.get('near', near)), float(pins.get('rail', rail))


def square_side(img, pins):
    """A side view: its length REF's side ground span x sqrt 2, its wall REF's, its roof the car's width seen
    down the screen."""
    far, near, rail = side_rows(img, pins)
    al = np.asarray(img)[..., 3] > 100
    xb = np.nonzero(al.any(0))[0]
    span = float(xb.max() - xb.min())
    fx = SQRT2 * REF['side_x'] / span
    f_wall = REF['wall'] / (rail - near)
    f_roof = REF['end_x'] / SQRT2 / (near - far)
    out, fwd, ox = remap_rows(img, near, far, f_wall, f_roof, fx)
    x0, x1, y = xb.min() * fx - ox, xb.max() * fx - ox, fwd(rail)
    depth = REF['end_x'] / SQRT2                       # the car's width, down the screen
    foot = [(x0, y), (x1, y), (x1, y - depth), (x0, y - depth)]
    w = img.width
    lines = [([(0, v), (w, v)], c) for v, c in ((far, (255, 0, 255, 255)), (near, (0, 255, 255, 255)), (rail, (255, 255, 0, 255)))]
    return out, ((x0 + x1) / 2, y - depth / 2), foot, lines, dict(rows=[far, near, rail], stretch=[round(fx, 3), round(f_wall, 3), round(f_roof, 3)])


def end_rows(img, front, pins):
    """An end-on view's end face top (`near`): at the cab, the destination board's top over the windscreen;
    at the back, the upper red lamps' top. Its rails: the wheels' lowest at the sides (not the coupler)."""
    a = np.asarray(img)
    al = a[..., 3] > 100
    h, w = al.shape
    lum = a[..., :3].astype(float).mean(2)
    near = None
    if front:
        cc = slice(int(0.2 * w), int(0.8 * w))
        dark = np.array([(lum[y, cc] < 60).mean() > 0.3 for y in range(h)])
        y = int(0.72 * h)
        while y > 0 and not dark[y]:
            y -= 1
        while y > 0 and dark[y]:
            y -= 1
        top, gap = y + 1, 0
        while y > 0 and not dark[y] and gap <= 12:
            y -= 1
            gap += 1
        if gap <= 12:
            while y > 0 and dark[y]:
                y -= 1
            top = y + 1
        near = top - 2
    else:
        r, g, b = (a[..., i].astype(int) for i in range(3))
        red = (r > 170) & (g < 90) & (b < 90) & al
        keep = np.zeros(w, bool)
        keep[int(0.1 * w):int(0.36 * w)] = True
        keep[int(0.64 * w):int(0.9 * w)] = True
        red[:, ~keep] = False
        rows = np.nonzero(red[int(0.35 * h):].sum(1) >= 4)[0]
        near = int(0.35 * h) + int(rows[0]) - 3
    side_cols = list(range(int(0.12 * w), int(0.3 * w))) + list(range(int(0.7 * w), int(0.88 * w)))
    rail = float(max(np.nonzero(al[:, x])[0].max() for x in side_cols))
    return float(pins.get('near', near)), float(pins.get('rail', rail))


def square_end(img, front, pins):
    """An end-on view: across, REF's width (its end's x span x sqrt 2); the near end's wall REF's height;
    the roof, from the near end to the far, the car's length seen down the screen (its side's x span / sqrt 2)."""
    near, rail = end_rows(img, front, pins)
    turned = None
    if not front:
        img, turned = turn_end_roof(img, int(near))
    a = np.asarray(img)
    al = a[..., 3] > 100
    w = a.shape[1]
    body = np.nonzero(al[int(near):].any(0))[0]
    width = float(body.max() - body.min())
    # the far end of the roof: its top just inside the rounded corners (the pantograph is in the middle)
    far = float(min(np.argmax(al[:, x]) for x in (int(0.2 * w), int(0.8 * w))))
    fx = SQRT2 * REF['end_x'] / width
    f_wall = REF['wall'] / (rail - near)
    f_roof = REF['side_x'] / SQRT2 / (near - far)
    out, fwd, ox = remap_rows(img, near, far, f_wall, f_roof, fx)
    x0, x1, y = body.min() * fx - ox, body.max() * fx - ox, fwd(rail)
    length = REF['side_x'] / SQRT2                     # the car's length, down the screen
    foot = [(x0, y), (x1, y), (x1, y - length), (x0, y - length)]
    lines = [([(0, v), (w, v)], c) for v, c in ((far, (255, 0, 255, 255)), (near, (0, 255, 255, 255)), (rail, (255, 255, 0, 255)))]
    return out, ((x0 + x1) / 2, y - length / 2), foot, (img, lines), dict(rows=[far, near, rail], turned=turned,
                                                                             stretch=[round(fx, 3), round(f_wall, 3), round(f_roof, 3)])


# ── output ──────────────────────────────────────────────────────────────────────────────────────────
# The shadow under the car (Norton, 2026-11-15: 貼圖底面好似有啲問題): the renders are clear under the
# body, between and past the bogies, so the road showed through; its footprint is laid dark behind it.
SHADOW_RGB, SHADOW_ALPHA, SHADOW_BLUR = (22, 22, 26), 0.72, 1.0


def with_shadow(img, foot, points):
    xs, ys = [p[0] for p in foot], [p[1] for p in foot]
    pad = 3
    x0, y0 = min(0, int(np.floor(min(xs))) - pad), min(0, int(np.floor(min(ys))) - pad)
    x1 = max(img.width, int(np.ceil(max(xs))) + pad)
    y1 = max(img.height, int(np.ceil(max(ys))) + pad)
    mask = Image.new('L', (x1 - x0, y1 - y0), 0)
    ImageDraw.Draw(mask).polygon([(x - x0, y - y0) for x, y in foot], fill=round(255 * SHADOW_ALPHA))
    mask = mask.filter(ImageFilter.GaussianBlur(SHADOW_BLUR))
    out = Image.new('RGBA', mask.size, SHADOW_RGB + (0,))
    out.putalpha(mask)
    out.alpha_composite(img, (-x0, -y0))
    return out, [(x - x0, y - y0) for x, y in points]


def game_texture(img):
    """A picture at its own size on a power-of-two canvas with an 8-px clear margin, the colour of its
    edge carried out under the clear pixels. Returns it and where the picture lands."""
    W, H = 1, 1
    while W < img.width + 2 * GUTTER:
        W *= 2
    while H < img.height + 2 * GUTTER:
        H *= 2
    canvas = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    ox, oy = (W - img.width) // 2, (H - img.height) // 2
    canvas.paste(img, (ox, oy))
    a = np.asarray(canvas).astype(np.float32)
    solid = a[..., 3] >= 32
    known = solid.copy()
    rgb = a[..., :3] * known[..., None]
    while not known.all():
        acc = np.zeros_like(rgb)
        cnt = np.zeros(known.shape, np.float32)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            acc += np.roll(np.roll(rgb * known[..., None], dy, 0), dx, 1)
            cnt += np.roll(np.roll(known, dy, 0), dx, 1)
        new = ~known & (cnt > 0)
        rgb[new] = acc[new] / cnt[new][:, None]
        known |= new
    a[..., :3] = np.where(solid[..., None], a[..., :3], rgb)
    return Image.fromarray(a.clip(0, 255).round().astype(np.uint8), 'RGBA'), (ox, oy)


# 上落橋 (docs/light-rail-design.md §4): on a ramp a car is drawn tilted as the ramp climbs - a diagonal
# view sheared about its anchor, the end to the screen's right raised ('_r') or its left ('_l').
RAMP_SHEAR = (2 * 6.656 / 4) * 10 / 256


def sheared(img, anchor, points, k):
    w, h = img.size
    ax = anchor[0]
    pad = int(np.ceil(abs(k) * max(ax, w - ax))) + 2
    out = img.convert('RGBa').transform((w, h + 2 * pad), Image.AFFINE, (1, 0, 0, k, 1, -k * ax - pad),
                                        resample=Image.BICUBIC).convert('RGBA')
    move = lambda x, y: (x, y - k * (x - ax) + pad)
    return out, move(*anchor), [move(x, y) for x, y in points]


def flipped(img, points):
    return img.transpose(Image.FLIP_LEFT_RIGHT), [(img.width - x, y) for x, y in points]


def check(img, lines, path, z=2):
    im = Image.new('RGBA', img.size, (128, 128, 128, 255))
    im.alpha_composite(img)
    d = ImageDraw.Draw(im)
    for pts, colour in lines:
        d.line(pts, fill=colour, width=1)
    im.resize((im.width * z, im.height * z), Image.NEAREST).save(path)


def contact(views, path):
    """All eight at their game size x2 round one point, on their footprint, as they would sit on one spot."""
    S = 2 * SCALE * 1.6
    order = ['rise_front', 'fall_front', 'vert_front', 'horiz_left', 'rise_rear', 'fall_rear', 'vert_rear', 'horiz_right']
    cell = 230
    c = Image.new('RGBA', (cell * 4, cell * 2), (110, 110, 112, 255))
    d = ImageDraw.Draw(c)
    k = REF['side_x'] / LRV_M[0] * S
    for i, name in enumerate(order):
        v = views[name]
        im = v['img'].convert('RGBa').resize((round(v['img'].width * S), round(v['img'].height * S)), Image.LANCZOS).convert('RGBA')
        cx, cy = (i % 4) * cell + cell // 2, (i // 4) * cell + int(cell * 0.62)
        L, W = LRV_M[0] * k, LRV_M[1] * k
        axis = {'rise': ((1, -0.5), (1, 0.5)), 'fall': ((1, 0.5), (1, -0.5)),
                'horiz': ((SQRT2, 0), (0, SQRT2 / 2)), 'vert': ((0, SQRT2 / 2), (SQRT2, 0))}[name.split('_')[0]]
        (ux, uy), (vx, vy) = axis
        pts = [(cx + sx * L / 2 * ux + sy * W / 2 * vx, cy + sx * L / 2 * uy + sy * W / 2 * vy) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        d.polygon(pts, outline=(255, 230, 0, 255))
        c.alpha_composite(im, (round(cx - v['anchor'][0] * S), round(cy - v['anchor'][1] * S)))
        for key in ('heads', 'tails'):
            for lx, ly in v['lamps'].get(key, []):
                px, py = cx + (lx - v['anchor'][0]) * S, cy + (ly - v['anchor'][1]) * S
                d.ellipse([px - 3, py - 3, px + 3, py + 3], outline=(255, 255, 120, 255) if key == 'heads' else (255, 40, 40, 255))
        d.text((cx - 40, (i // 4) * cell + 6), name, fill=(255, 255, 255, 255))
    c.save(path)


def entry(key, tex, anchor, lamps, ox, oy):
    return {'path': f'Models/lightRail/{key}.png', 'key': key, 'size': [tex.width, tex.height],
            'anchor': [round(float(anchor[0] + ox), 1), round(float(anchor[1] + oy), 1)],
            **{k: [[round(float(x + ox), 1), round(float(y + oy), 1)] for x, y in pts] for k, pts in lamps.items()},
            'scale': round(SCALE, 5)}


def make_design(design, spec):
    out_dir = OUT / design
    out_dir.mkdir(parents=True, exist_ok=True)
    pins = spec.get('pins', {})
    raw = cut_views(SHEETS / spec['sheet'])
    views = {}
    for sheet_view, name in VIEW_OF.items():
        img = raw[sheet_view]
        p = pins.get(name, {})
        kind = name.split('_')[0]
        if kind in ('rise', 'fall'):
            out, anchor, foot, (seen, lines), info = diag_view(img, name.endswith('front'), kind == 'fall', p)
        elif kind == 'horiz':
            if name == 'horiz_right':
                img = turn_side_roof(img)
            out, anchor, foot, lines, info = square_side(img, p)
            seen = img
        else:
            out, anchor, foot, (seen, lines), info = square_end(img, name.endswith('front'), p)
        check(seen, lines, out_dir / f'{name}_lines_check.png')
        views[name] = dict(img=out, anchor=anchor, foot=foot)
        print(f'  {design} {name}: {info}')
    art = {}
    for name, v in views.items():
        lamps = {k: [(v['anchor'][0] + dx, v['anchor'][1] + dy) for dx, dy in pts] for k, pts in LAMPS[name].items()}
        flat = [p for pts in lamps.values() for p in pts]
        img, moved = with_shadow(v['img'], v['foot'], [v['anchor']] + flat)
        v['img'], v['anchor'] = img, moved[0]
        i = 1
        for k in lamps:
            lamps[k] = moved[i:i + len(lamps[k])]
            i += len(lamps[k])
        v['lamps'] = lamps
        img.save(out_dir / f'{name}.png')
        tex, (ox, oy) = game_texture(img)
        key = f'lrv_{design}_{name}'
        tex.save(GAME / f'{key}.png')
        art[name] = entry(key, tex, v['anchor'], lamps, ox, oy)
        if name.startswith(('rise', 'fall')):
            for tag, k in (('r', RAMP_SHEAR), ('l', -RAMP_SHEAR)):
                simg, sanchor, spts = sheared(img, v['anchor'], [p for pts in lamps.values() for p in pts], k)
                stex, (sox, soy) = game_texture(simg)
                skey = f'{key}_{tag}'
                stex.save(GAME / f'{skey}.png')
                slamps, i = {}, 0
                for lk, lp in lamps.items():
                    slamps[lk] = spts[i:i + len(lp)]
                    i += len(lp)
                art[f'{name}_{tag}'] = entry(skey, stex, sanchor, slamps, sox, soy)
    contact(views, out_dir / 'contact.png')
    order = ['rise_front', 'rise_front_r', 'rise_front_l', 'rise_rear', 'rise_rear_r', 'rise_rear_l',
             'fall_front', 'fall_front_r', 'fall_front_l', 'fall_rear', 'fall_rear_r', 'fall_rear_l',
             'horiz_left', 'horiz_right', 'vert_front', 'vert_rear']
    return {k: art[k] for k in order}


def main():
    GAME.mkdir(parents=True, exist_ok=True)
    art = {}
    for design, spec in DESIGNS.items():
        print(design)
        art[design] = make_design(design, spec)
    ART_JS.write_text(
        '// Generated by scripts/prepare-light-rail-assets.py - the 輕鐵 car designs (Norton\'s sheets), each all\n'
        '// eight ways: rise_* the car down-left to up-right, fall_* down-right to up-left, horiz_* side on, vert_*\n'
        "// end on; _front / _rear the end toward the viewer (horiz: the way its cab points). anchor: the footprint's\n"
        "// middle on the ground; heads / tails: its lamps where they show; scale: to the game's size at TILE_WIDTH\n"
        '// 100. rise_* / fall_* with _r / _l: tilted on a ramp, its screen-right / screen-left end raised. Doors on\n'
        "// the car's left only: a pair's second car is drawn mirrored (light-rail-lines.js lightRailCarPicture).\n"
        f'const LIGHT_RAIL_ART = Object.freeze({json.dumps(art, indent=2, ensure_ascii=False)});\n'
        '// the design a car has when it has none (every car bought before the designs)\n'
        f"const LIGHT_RAIL_DEFAULT_DESIGN = '{DEFAULT_DESIGN}';\n"
        '// a car\'s drawn length along the track, in tiles\n'
        f'const LIGHT_RAIL_CAR_TILES = {LRV_CAR_TILES:.4f};\n\n'
        "if (typeof module !== 'undefined' && module.exports) module.exports = { LIGHT_RAIL_ART, LIGHT_RAIL_DEFAULT_DESIGN, LIGHT_RAIL_CAR_TILES };\n",
        encoding='utf-8')
    print('wrote', ART_JS.relative_to(ROOT), f'({len(art)} designs, scale {SCALE:.5f} at TILE_WIDTH 100)')


if __name__ == '__main__':
    main()
