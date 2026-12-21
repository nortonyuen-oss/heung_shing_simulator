"""House finish: a newly delivered building render brought to the look of the game's first art set.

The first set (2026-05, 103 pictures across the four zones) is drawn with deep warm shadows, crisp
small detail and weathered walls: rain streaks under every sill, a mottled render. Later renders came
out softer, cleaner and, the Grade A offices, cooler, so beside the first set they read as another
game's (Norton, 2026-12-21: 新舊建築嘅紋理精細度同老化程度有差異 - unify the design language, no remakes).
This pass moves a render toward the first set without touching its shape or its alpha:

  tone    the darkest twentieth of the picture deepened toward the first set's, the lights kept;
  warmth  a touch of the first set's warm sunlight (red up, blue down, on the lit pixels);
  detail  small-scale local contrast (an unsharp mask a shown pixel wide);
  grime   dirt run down the walls from every dark detail (sill, ledge, window head): a downward
          smear of the picture's own darkness, streaky across and stronger in patches, kept off the
          paved plate the building stands on (vertical streaks on the ground read as rain);
  mottle  broad, faint patches of the render a little darker or lighter.

Scales are in shown pixels (the picture as drawn at zoom 1), so a 1x1 walk-up and a 4x4 tower weather
alike. The noise is seeded by the picture's name: a re-run gives the same pixels.

Used by scripts/source-art/gradeAOffices/fit.py and scripts/source-art/nathanRoad/prep.py as their
last step; survey.py measures pictures against the first set (REFERENCE below came from it). A new
art set: measure it, add a STYLES entry, call finish() in its prep script, measure again.
"""
import zlib

import numpy as np

TILE_WORLD_PX = 160          # a tile's width in world px (zoom 1)
# the first art set at zoom 1 (survey.py, 103 pictures): mean luminance, warmth (R - B), small detail,
# broad blotchiness; the 5th percentile's target a touch under its 0.154 (set by eye on the street)
REFERENCE = {'p05': 0.150, 'L': 0.447, 'warm': 0.084, 'fine': 0.056, 'blot': 0.080}

STYLES = {
    # 彌敦道: post-war walk-ups and 60s-70s blocks, rendered spotless and soft
    'nathanRoad': {'tone': 0.2, 'warm': 0.0, 'detail': 0.7, 'grime': 0.55, 'run': 10.0, 'mottle': 0.045},
    # Grade A offices: modern towers, kept clean-ish, but in the same light as the rest
    'gradeAOffices': {'tone': 0.6, 'warm': 0.035, 'detail': 0.45, 'grime': 0.22, 'run': 7.0, 'mottle': 0.02},
}


def _blur1(a, r, axis):
    if r <= 0:
        return a
    k = np.arange(-int(3 * r + 1), int(3 * r + 1) + 1)
    k = np.exp(-k * k / (2.0 * r * r))
    k /= k.sum()
    p = len(k) // 2
    pad = [(0, 0)] * a.ndim
    pad[axis] = (p, p)
    a = np.pad(a, pad, mode='edge')
    return np.apply_along_axis(lambda v: np.convolve(v, k, 'valid'), axis, a)


def blur(a, rx, ry=None):
    """Gaussian blur, rx across and ry down (px)."""
    ry = rx if ry is None else ry
    return _blur1(_blur1(a, ry, 0), rx, 1)


def noise(shape, cell_x, cell_y, rng):
    """Smooth value noise in [-1, 1]: random cells of cell_x x cell_y px, smoothstepped between."""
    h, w = shape
    gy, gx = int(np.ceil(h / cell_y)) + 2, int(np.ceil(w / cell_x)) + 2
    g = rng.uniform(-1, 1, (gy, gx))
    ys = np.arange(h) / cell_y
    xs = np.arange(w) / cell_x
    y0, x0 = ys.astype(int), xs.astype(int)
    fy, fx = ys - y0, xs - x0
    fy, fx = fy * fy * (3 - 2 * fy), fx * fx * (3 - 2 * fx)
    a = g[y0][:, x0] * (1 - fx) + g[y0][:, x0 + 1] * fx
    b = g[y0 + 1][:, x0] * (1 - fx) + g[y0 + 1][:, x0 + 1] * fx
    return a * (1 - fy[:, None]) + b * fy[:, None]


def luminance(rgb):
    return rgb[..., 0] * 0.2126 + rgb[..., 1] * 0.7152 + rgb[..., 2] * 0.0722


def shown_scale(rgba, lot):
    """World px per picture px at zoom 1: the plate (the alpha's width) spans the lot."""
    xs = np.where((rgba[..., 3] > 24).any(0))[0]
    return lot * TILE_WORLD_PX / (xs[-1] - xs[0] + 1)


def _line_fit(xs, ys):
    return np.linalg.lstsq(np.stack([xs, np.ones_like(xs)], 1), ys, rcond=None)[0]


def ground_mask(rgba):
    """The paved plate the building stands on, where it shows: 1 on the ground, 0 elsewhere.

    The plate is the 2:1 diamond the silhouette's lower outline draws: its two front edges fitted as
    lines on the lowest opaque pixel of each column (a sign or a tree hanging past the plate is
    dropped and the line refitted). The building is every column with picture standing above the
    plate's back edges (runs narrower than a lamp post left out; two towers on a podium are one),
    and its footprint the plate shrunk about its centre to that width: the walls rise from the
    footprint's front edges, so the ground is the plate below them."""
    a = rgba[..., 3] > 128
    H, W = a.shape
    cols = np.where(a.any(0))[0]
    bottom = np.full(W, -1)
    bottom[cols] = H - 1 - np.argmax(a[::-1, cols], 0)
    fx = int(np.mean(np.where(bottom >= bottom.max() - 1)[0]))
    span = cols[-1] - cols[0]

    def edge(xs):
        xs = xs[bottom[xs] >= 0]
        k, c = _line_fit(xs.astype(float), bottom[xs].astype(float))
        for _ in range(3):
            keep = np.abs(bottom[xs] - (k * xs + c)) < 6
            if keep.sum() < 10:
                break
            xs = xs[keep]
            k, c = _line_fit(xs.astype(float), bottom[xs].astype(float))
        return k, c, xs
    lk, lc, lxs = edge(np.arange(max(cols[0], fx - int(span * 0.9)), fx - int(span * 0.06)))
    rk, rc, rxs = edge(np.arange(fx + int(span * 0.06), min(cols[-1], fx + int(span * 0.9)) + 1))
    Lx, Rx = lxs.min(), rxs.max()
    Ly, Ry = lk * Lx + lc, rk * Rx + rc
    Fx = (rc - lc) / (lk - rk)
    Fy = lk * Fx + lc
    Bx, By = Lx + Rx - Fx, Ly + Ry - Fy
    yy, xx = np.mgrid[0:H, 0:W].astype(float)
    front = np.where(xx <= Fx, lk * xx + lc, rk * xx + rc)
    back = np.where(xx <= Bx, Ly + (By - Ly) / max(Bx - Lx, 1) * (xx - Lx), By + (Ry - By) / max(Rx - Bx, 1) * (xx - Bx))
    plate = (xx >= Lx) & (xx <= Rx) & (yy <= front + 1) & (yy >= back - 2) & a
    standing = (a & (yy < back - 6)).sum(0) > max(12, 0.04 * H)
    runs, start = [], None
    for x in range(W + 1):
        on = x < W and standing[x]
        if on and start is None:
            start = x
        elif not on and start is not None:
            if x - start >= max(6, 0.03 * span):
                runs.append((start, x))
            start = None
    if not runs or runs[-1][1] - runs[0][0] < 8:
        return plate.astype(float)
    bx0, bx1 = runs[0][0], runs[-1][1]
    f = (bx1 - bx0) / max(Rx - Lx, 1)
    cx, cy = (Lx + Rx) / 2, (Ly + Ry) / 2
    fFx, fFy = cx + (Fx - cx) * f, cy + (Fy - cy) * f
    base = np.where(xx <= fFx, fFy + lk * (xx - fFx), fFy + rk * (xx - fFx))
    wall = (xx >= bx0) & (xx < bx1) & (yy < base)
    return (plate & ~wall).astype(float)


def finish(rgba, name, shown, style):
    """rgba: HxWx4 uint8; name: seeds the noise; shown: shown_scale(); style: a STYLES entry."""
    rng = np.random.default_rng(zlib.crc32(name.encode()))
    out = rgba.astype(np.float64)
    alpha = out[..., 3] / 255.0
    solid = alpha > 0.9
    rgb = out[..., :3] / 255.0
    px = 1.0 / shown  # picture px in a shown px
    L = luminance(rgb)

    # tone: a curve on luminance (hue kept) taking the 5th percentile toward the reference's
    if style.get('tone'):
        p05, p50 = np.percentile(L[solid], 5), np.percentile(L[solid], 50)
        want = p05 + (REFERENCE['p05'] - p05) * style['tone']
        if want < p05 < p50:
            d = (p05 - want) / (1 - p05 / p50) ** 2
            t = np.clip(1 - L / p50, 0, 1)
            L2 = np.maximum(L - d * t * t, L * 0.35)
            rgb = rgb * (L2 / np.maximum(L, 1e-4))[..., None]
            L = L2

    if style.get('warm'):
        w = style['warm'] * np.clip((L - 0.15) / 0.5, 0, 1)
        rgb[..., 0] *= 1 + w
        rgb[..., 2] *= 1 - w

    # small detail, against the picture's own pixels only (no rim off the transparent background)
    if style.get('detail'):
        wsum = np.maximum(blur(alpha, px), 1e-3)
        soft = np.stack([blur(rgb[..., c] * alpha, px) / wsum for c in range(3)], -1)
        rgb = rgb + (rgb - soft) * style['detail']
        L = luminance(np.clip(rgb, 0, 1))

    if style.get('grime'):
        near = blur(L * alpha, 2.0 * px) / np.maximum(blur(alpha, 2.0 * px), 1e-3)
        dark = np.minimum(np.clip(near - L, 0, None) * solid / 0.12, 1)
        decay = np.exp(-1.0 / (style.get('run', 9.0) * px))
        run = np.zeros_like(dark)
        acc = np.zeros(dark.shape[1])
        for y in range(dark.shape[0]):  # each row takes what runs down from the rows above it
            acc = acc * decay + dark[y]
            run[y] = acc
        run = blur(run * (1 - decay), 0.6 * px, 0.3 * px)
        streaks = 0.55 + 0.45 * noise(L.shape, 1.6 * px, 40 * px, rng)
        patches = np.clip(0.6 + 0.7 * noise(L.shape, 30 * px, 24 * px, rng), 0.15, 1.3)
        g = np.clip(run * streaks * patches * 2.2, 0, 1) * style['grime']
        green = (rgb[..., 1] > rgb[..., 0] * 1.08) & (rgb[..., 1] > rgb[..., 2] * 1.08) & (rgb.max(-1) - rgb.min(-1) > 0.12)
        g *= np.clip((L - 0.08) / 0.3, 0, 1) * np.where(green, 0.2, 1.0)  # less on the dark, little on foliage
        g *= 1 - np.clip(blur(ground_mask(rgba), px), 0, 1)
        rgb = rgb * (1 - g[..., None] * np.array([0.93, 1.0, 1.12]))  # dirt is brown: blue goes first

    if style.get('mottle'):
        m = noise(L.shape, 14 * px, 11 * px, rng) * 0.6 + noise(L.shape, 5 * px, 4 * px, rng) * 0.4
        rgb = rgb * (1 + style['mottle'] * m)[..., None]

    out[..., :3] = np.clip(rgb, 0, 1) * 255
    out[..., :3] = np.where(alpha[..., None] > 0, out[..., :3], rgba[..., :3])
    return np.round(out).astype(np.uint8)
