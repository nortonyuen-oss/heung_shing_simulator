"""skew-bus.py [--debug DIR] [name ...] : a 2x2 bus sheet -> the game's four 256 px traffic views and lamps,
by Norton's method (2026-12-06: skew到左右斜邊角度一致然後改xy比例): per view, an up-down skew about the
middle so the long side and the end face slope alike, then the x:y scale that makes both 26.57 deg (2:1).
Verticals stay vertical; no perspective, no cutting into pieces - a raked front stays as drawn.

The two slopes come from the art's own straight lines (window rows, bands, grilles, bumpers' tops; see
bus-detect.py - an outline's bottom is tilted by number plates and bumpers). Each view is then
scaled so the bus is its length across: (length + 2.5 m) at the KMB double-decker's 16.22 px a metre.
Lamps: on the end faces at a share of the body's height, carried through the same transform from the
corners bus-detect.py finds; written to <base>-lamps.json for TRAFFIC_LIGHT_ANCHOR_OVERRIDES.
Params: bus-params.json (source, base, lengthM, widthM, originY; per-view pins: down/up slopes, Ax). A sheet
with "method": "box" goes through bus-box.py instead (one box for every view, the game's height).
"""
import json, math, os, sys, importlib.util
import numpy as np
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
def load(name, file):
    spec = importlib.util.spec_from_file_location(name, os.path.join(HERE, file))
    module = importlib.util.module_from_spec(spec); spec.loader.exec_module(module); return module
sq = load('square_bus', 'square-bus.py')
bx = load('bus_detect', 'bus-detect.py')
bb = load('bus_box', 'bus-box.py')

CANVAS, PX_PER_M, SPRITE_SCALE = 256, 236 / (12 + 2.55), 0.18816
MAX_HEIGHT = 248
HEIGHT_PX_PER_M = 1.33 * PX_PER_M     # up, as the game's bus art is drawn (the KMB's)
HEAD_SHARE, TAIL_SHARE = 0.16, 0.20      # lamp heights as a share of the body (the 新巴's, measured)

def skew(img, down, up):
    """square-bus.py's square(), also returning the point mapping (x, y) -> output."""
    s1, s2 = down, up
    d = 1 / (s1 + s2); c = (s2 - s1) / (2 * (s1 + s2))
    w, h = img.size; cx = w / 2
    ys = [d * y + c * (x - cx) for x in (0, w) for y in (0, h)]
    T = -min(ys) + 2; H = int(math.ceil(max(ys) + T + 2))
    data = (1, 0, 0, -c / d, 1 / d, (c * cx - T) / d)
    out = img.convert('RGBa').transform((w, H), Image.AFFINE, data, resample=Image.BICUBIC).convert('RGBA')
    return out, (lambda p: (p[0], d * p[1] + c * (p[0] - cx) + T)), d

def run(name, spec, debug=None):
    sheet = Image.open(os.path.join(HERE, 'original', spec['source'])).convert('RGBA')
    arr = np.asarray(sheet).copy()
    anchors, report = {}, {}
    views = {}
    for (x0, y0, x1, y1), view in zip(sq.views(arr[..., 3] > 128), ('TL', 'TR', 'BL', 'BR')):
        sub = arr[y0:y1, x0:x1].copy()
        keep = sq.largest(sub[..., 3] > 128)
        rim = keep.copy()
        for _ in range(2):
            rim = rim | np.roll(rim, 1, 0) | np.roll(rim, -1, 0) | np.roll(rim, 1, 1) | np.roll(rim, -1, 1)
        sub[~rim, 3] = 0
        sub = sq.clean_alpha(sub)
        img = Image.fromarray(sub); img = img.crop(img.getchannel('A').getbbox())
        pins = spec.get('pins', {}).get(view, {})
        box = bx.find_box(img, view, pins)
        face_left = bx.VIEWS[view]['face'] == 'left'
        side_s, face_s = box['sideSlope'], box['faceSlope']
        views[view] = (img, pins, box, face_left, side_s, face_s)
    # the bus's width runs at the back's slope in every view: a back is square to the side, while these
    # fronts are raked in (Norton: 個頭係往裡面有些少斜) - squaring a front would tip the whole bus up
    done = {}
    short = spec.get('shortSlope', float(np.mean([views[v][5] for v in ('TL', 'TR')])))
    # "method": "box" (bus-box.py): every view onto one box, the game's height for a double-decker
    if spec.get('method') == 'box':
        k = float(np.median([abs(v[2]['E'][0] - v[2]['C'][0]) for v in views.values()])) / (spec['lengthM'] + spec['widthM'])
        height_px = spec['heightM'] * k * HEIGHT_PX_PER_M / PX_PER_M
        length_px, width_px = spec['lengthM'] * k, spec['widthM'] * k
        # "shape": the box in game px - side across, end face across, body height - when the bus should
        # match the game's own buses rather than the metres (the KMB double-decker: 175, 57, 102)
        shape = spec.get('shape')
        if shape:
            to_art = k / PX_PER_M
            length_px, width_px, height_px = shape['side'] * to_art, shape['face'] * to_art, shape['height'] * to_art
        for view, (img, pins, box, face_left, side_s, face_s) in views.items():
            pad, lift = 60, 80
            size = (img.width + 2 * pad, img.height + 2 * pad + lift)
            canvas = Image.new('RGBA', size, (0, 0, 0, 0)); canvas.alpha_composite(img, (pad, pad + lift))
            moved = dict(box, **{key: (box[key][0] + pad, box[key][1] + pad + lift) for key in ('A', 'C', 'E')})
            tb = bb.target_box(face_left, moved['A'], length_px, width_px, height_px)
            warped = bb.warp(canvas, moved, tb, size)
            bbox = warped.getchannel('A').point(lambda v: 255 if v > 2 else 0).getbbox()
            report[view] = dict(dir=bx.VIEWS[view]['dir'], method='box', ends=[round(box['hFaceEnd']), round(box['hSideEnd'])])
            done[view] = (warped.crop(bbox), bbox, PX_PER_M / k, tb['A'], tb['C'], tb['E'], height_px)
        views = {}
    for view, (img, pins, box, face_left, side_s, face_s) in views.items():
        down, up = (short, side_s) if face_left else (side_s, short)
        down, up = pins.get('down', down), pins.get('up', up)
        out, to_out, d = skew(img, down, up)
        A, C, E = (to_out(box[k]) for k in ('A', 'C', 'E'))
        bbox = out.getchannel('A').point(lambda v: 255 if v > 2 else 0).getbbox()
        s = (spec['lengthM'] + spec['widthM']) * PX_PER_M / abs(E[0] - C[0])   # this view to the bus's length
        report[view] = dict(dir=bx.VIEWS[view]['dir'], slopes=[round(math.degrees(math.atan(v)), 1) for v in (down, up)],
                            stretch=round(d, 3))
        done[view] = (out.crop(bbox), bbox, s, A, C, E, box['hA'] * d)
    # an art drawn from a low eye comes out tall: the whole bus a little smaller then, every view alike, so
    # no view stands over MAX_HEIGHT (the KMB double-decker is 213)
    fit = min(1.0, MAX_HEIGHT / max(c.height * s for c, _, s, *_ in done.values()))
    for view, (cropped, bbox, s, A, C, E, body) in done.items():
        s *= fit
        small = cropped.convert('RGBa').resize((round(cropped.width * s), round(cropped.height * s)), Image.LANCZOS).convert('RGBA')
        a = np.asarray(small).copy(); a[a[..., 3] == 0, :3] = 0; small = Image.fromarray(a)
        sb = small.getchannel('A').getbbox(); small = small.crop(sb)
        px, py = (CANVAS - small.width) // 2, CANVAS - small.height
        final = Image.new('RGBA', (CANVAS, CANVAS), (0, 0, 0, 0)); final.alpha_composite(small, (px, py))
        direction = bx.VIEWS[view]['dir']
        out_dir = os.environ.get('BUS_OUT') or os.path.join(ROOT, 'Models', 'traffic', 'bus')
        final.save(os.path.join(out_dir, f'{spec["base"]}{direction.upper()}.png'), optimize=True)
        to_final = lambda p: ((p[0] - bbox[0]) * s - sb[0] + px, (p[1] - bbox[1]) * s - sb[1] + py)
        fA, fC, fE = to_final(A), to_final(C), to_final(E)
        body_h = body * s                   # the body's height (the back end's; a front may be raked)
        anchors[direction], lamp_px = lamps(view, fA, fC, fE, body_h, spec)
        report[view].update(size=small.size, fit=round(fit, 3))
        if debug:
            lit = Image.new('RGBA', (CANVAS * 2, CANVAS * 2), (40, 44, 52, 255))
            lit.alpha_composite(final.resize((CANVAS * 2, CANVAS * 2), Image.LANCZOS))
            dr = ImageDraw.Draw(lit)
            for P, Q in ((fA, fC), (fA, fE)):
                dr.line([(P[0] * 2, P[1] * 2), (Q[0] * 2, Q[1] * 2)], fill=(255, 0, 200, 200), width=2)
            for key, (x, y, on) in lamp_px.items():
                if key.startswith('deck'): continue
                col = (255, 255, 120, 255) if key.startswith('head') else (255, 40, 40, 255)
                dr.ellipse([x * 2 - 5, y * 2 - 5, x * 2 + 5, y * 2 + 5], outline=col if on else (120, 120, 120, 255), width=2)
            lit.convert('RGB').save(os.path.join(debug, f'{name}-{view}-lamps.jpg'), quality=85)
    json.dump(anchors, open(os.path.join(os.environ.get('BUS_OUT') or HERE, f'{spec["base"]}-lamps.json'), 'w'), indent=1)
    return report

def lamps(view, A, C, E, body_h, spec):
    f = (C[0] - A[0], C[1] - A[1])
    v = bx.VIEWS[view]; front = v['end'] == 'front'
    near, far = (('L', 'R') if v['dir'] in ('sw', 'nw') else ('R', 'L'))
    head_h, tail_h = body_h * HEAD_SHARE, body_h * TAIL_SHARE
    on_face = lambda base, t, hh: (base[0] + f[0] * t, base[1] + f[1] * t - hh)
    face_kind, other_kind = ('head', 'tail') if front else ('tail', 'head')
    face_h, other_h = (head_h, tail_h) if front else (tail_h, head_h)
    pts = {
        f'{face_kind}{near}': on_face(A, 0.14, face_h) + (1,),
        f'{face_kind}{far}': on_face(A, 0.86, face_h) + (1,),
        f'{other_kind}{near}': on_face(E, 0.02, other_h) + (1,),
        f'{other_kind}{far}': on_face(E, 0.86, other_h) + (0,),
    }
    sv = (E[0] - A[0], E[1] - A[1])
    for deck, share in (('Up', 0.74), ('Lo', 0.42)):
        pts[f'deck{deck}L'] = (A[0] + sv[0] * 0.88, A[1] + sv[1] * 0.88 - body_h * share, 0)
        pts[f'deck{deck}R'] = (A[0] + sv[0] * 0.12, A[1] + sv[1] * 0.12 - body_h * share, 0)
    out = {}
    for key in ['headL', 'headR', 'tailL', 'tailR', 'deckUpL', 'deckUpR', 'deckLoL', 'deckLoR']:
        x, y, on = pts[key]
        dx, dy = round((x - CANVAS / 2) * SPRITE_SCALE, 2), round((y - spec['originY'] * CANVAS) * SPRITE_SCALE, 2)
        out[key] = [dx, dy] if on else [dx, dy, 0]
    return out, pts

if __name__ == '__main__':
    args = sys.argv[1:]; debug = None
    if '--debug' in args:
        i = args.index('--debug'); debug = args[i + 1]; del args[i:i + 2]; os.makedirs(debug, exist_ok=True)
    params = json.load(open(os.environ.get('BUS_PARAMS') or os.path.join(HERE, 'bus-params.json')))
    for name in (args or list(params)):
        print(name, json.dumps(run(name, params[name], debug)))
