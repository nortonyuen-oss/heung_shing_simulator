"""square-bus.py : the helpers skew-bus.py builds on - a 2x2 bus sheet (scripts/source-art/buses/original)
split into its four buses, the cut-out cleaned, and the first squaring method (square()).
It made the 新巴三軸 (Models/traffic/bus/nwfb*.png) until 2026-12-06; that bus now comes from skew-bus.py
with the other designs (bus-params.json: nwfbTriaxle), boxed to the KMB double-decker's shape.

Per view, the yacht-club method (memory: art-isometric-squaring-method): verticals stay vertical,
Y = d*y + c*(x - cx) with d = 1/(s1+s2), c = (s2-s1)/(2(s1+s2)), where s1 is the measured '\\' slope
and s2 the '/' slope (the long side and the front/rear face, traced on window rows and bumpers),
so both read 0.5. Then one scale for all four views (the bus's length matches the KMB double-decker's),
and the bus is set bottom-centre in 256x256, as the release staging trims and pads it anyway
(scripts/prepare-release-assets.js), so source and release art put it in the same place.
Alpha: the AI cut-out left the body at 251-254; it is made solid. Fully clear pixels lose their colour.

Sheet layout: TL = heading NE (rear lower-left), TR = NW, BL = SW (front lower-left), BR = SE.
"""
import json, math, os, sys
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
CANVAS = 256

def components(mask):
    """4-connected components of a mask, by row runs and union-find: [(size, (x0, y0, x1, y1), (cx, cy))],
    largest first."""
    H, W = mask.shape
    parent = []
    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]; i = parent[i]
        return i
    prev, runs = [], []
    for y in range(H):
        d = np.diff(np.concatenate([[0], mask[y].astype(np.int8), [0]]))
        cur = []
        for s, e in zip(np.nonzero(d == 1)[0], np.nonzero(d == -1)[0]):
            label = len(parent); parent.append(label)
            for ps, pe, pl in prev:
                if ps < e and s < pe:
                    a, b = find(label), find(pl)
                    if a != b: parent[max(a, b)] = min(a, b)
            cur.append((s, e, label)); runs.append((y, s, e, label))
        prev = cur
    stats = {}
    for y, s, e, label in runs:
        st = stats.setdefault(find(label), [0, W, H, -1, -1, 0.0, 0.0])
        n = e - s
        st[0] += n; st[1] = min(st[1], s); st[2] = min(st[2], y); st[3] = max(st[3], e - 1); st[4] = max(st[4], y)
        st[5] += (s + e - 1) / 2 * n; st[6] += y * n
    return sorted(((v[0], (v[1], v[2], v[3] + 1, v[4] + 1), (v[5] / v[0], v[6] / v[0])) for v in stats.values()),
                  key=lambda c: -c[0])

def views(alpha):
    """The four views' boxes (TL, TR, BL, BR): each bus's own outline, a few pixels round it. Not straight
    cuts through the sheet - where the two rows overlap in height (most 3:2 sheets) a cut at the middle
    took the top off the lower buses' roofs and the wheels off the upper ones (Norton, 2026-12-06:
    是不是圖片邊框大小緣故導致被硬cut)."""
    H, W = alpha.shape
    comps = components(alpha)[:4]
    assert len(comps) == 4 and comps[3][0] > comps[0][0] * 0.3, ('expected four buses', [c[0] for c in comps])
    comps.sort(key=lambda c: c[2][1])                     # by height: the top pair, then the bottom pair
    top, bottom = sorted(comps[:2], key=lambda c: c[2][0]), sorted(comps[2:], key=lambda c: c[2][0])
    pad = 3
    return [(max(0, x0 - pad), max(0, y0 - pad), min(W, x1 + pad), min(H, y1 + pad))
            for _, (x0, y0, x1, y1), _ in top + bottom]   # TL, TR, BL, BR

def largest(mask):
    """Keep the biggest 4-connected blob (drops specks the cut-out left around a view)."""
    H, W = mask.shape
    lab = np.zeros((H, W), np.int32); sizes = {}; cur = 0
    for y, x in zip(*np.nonzero(mask)):
        if lab[y, x]: continue
        cur += 1; stack = [(y, x)]; lab[y, x] = cur; n = 0
        while stack:
            cy, cx = stack.pop(); n += 1
            for ny, nx in ((cy + 1, cx), (cy - 1, cx), (cy, cx + 1), (cy, cx - 1)):
                if 0 <= ny < H and 0 <= nx < W and mask[ny, nx] and not lab[ny, nx]:
                    lab[ny, nx] = cur; stack.append((ny, nx))
        sizes[cur] = n
    return lab == max(sizes, key=sizes.get)

def square(view, down_deg, up_deg):
    """Vertical shear + scale so the '\\' (down_deg) and '/' (up_deg) lines both slope 0.5."""
    s1, s2 = math.tan(math.radians(down_deg)), math.tan(math.radians(up_deg))
    d = 1 / (s1 + s2); c = (s2 - s1) / (2 * (s1 + s2))
    w, h = view.size; cx = w / 2
    ys = [d * y + c * (x - cx) for x in (0, w) for y in (0, h)]
    T = -min(ys) + 2; H = int(math.ceil(max(ys) + T + 2))
    data = (1, 0, 0, -c / d, 1 / d, (c * cx - T) / d)
    out = view.convert('RGBa').transform((w, H), Image.AFFINE, data, resample=Image.BICUBIC).convert('RGBA')
    return out.crop(out.getchannel('A').point(lambda a: 255 if a > 2 else 0).getbbox()), d

def clean_alpha(arr):
    a = arr[..., 3].astype(float)
    arr[..., 3] = np.clip(np.round(a * 255 / 250), 0, 255).astype(np.uint8)
    arr[arr[..., 3] == 0, :3] = 0
    return arr

def run(name, spec):
    sheet = Image.open(os.path.join(HERE, 'original', spec['source'])).convert('RGBA')
    arr = np.asarray(sheet).copy()
    boxes = views(arr[..., 3] > 128)
    squared = {}
    for (x0, y0, x1, y1), view in zip(boxes, ('TL', 'TR', 'BL', 'BR')):
        sub = arr[y0:y1, x0:x1].copy()
        keep = largest(sub[..., 3] > 128)
        # the blob plus its antialiased rim (2 px)
        rim = keep.copy()
        for _ in range(2):
            rim = rim | np.roll(rim, 1, 0) | np.roll(rim, -1, 0) | np.roll(rim, 1, 1) | np.roll(rim, -1, 1)
        sub[~rim, 3] = 0
        sub = clean_alpha(sub)
        img = Image.fromarray(sub); img = img.crop(img.getchannel('A').getbbox())
        v = spec['views'][view]
        out, d = square(img, v['down'], v['up'])
        squared[v['dir']] = out
        print(f'  {view} -> {v["dir"]}: stretch {d:.3f}, {img.size} -> {out.size}')
    # one scale for all four: the mean width to the target width
    k = spec['width'] / np.mean([im.width for im in squared.values()])
    os.makedirs(os.path.join(ROOT, 'Models', 'traffic', 'bus'), exist_ok=True)
    for direction, im in squared.items():
        small = im.convert('RGBa').resize((round(im.width * k), round(im.height * k)), Image.LANCZOS).convert('RGBA')
        assert small.width <= CANVAS and small.height <= CANVAS, (direction, small.size)
        a = np.asarray(small).copy(); a[a[..., 3] == 0, :3] = 0; small = Image.fromarray(a)
        small = small.crop(small.getchannel('A').getbbox())
        canvas = Image.new('RGBA', (CANVAS, CANVAS), (0, 0, 0, 0))
        canvas.alpha_composite(small, ((CANVAS - small.width) // 2, CANVAS - small.height))
        path = os.path.join(ROOT, 'Models', 'traffic', 'bus', f'{spec["base"]}{direction.upper()}.png')
        canvas.save(path, optimize=True)
        print(f'  {direction}: {small.size} -> {os.path.relpath(path, ROOT)}')

if __name__ == '__main__':
    sys.exit('square-bus.py is a library now: run skew-bus.py (bus-params.json) to make the bus art')
