"""Post-process the 機場快綫 renders from ael_car_sprites.py (plain python3, Pillow + numpy).

  python3 scripts/blender/ael_sprite_sheets.py [--src scripts/source-art/ael]

Makes, for each car type:
  {car}/ael_{car}_{dir}_small.png   quarter size (160 px from 640) with a light sharpen
  {car}/ael_{car}_sheet.png         4x2 sheet of the full-size renders
                                    (row 1: N NE E SE, row 2: S SW W NW)
and for review only (not game files):
  review/ael_sheets_review.png      the three sheets on a grey ground, labelled
  review/ael_coupled_review.png     coupled test on track + sprites placed at the car pitch
  review/ael_game_scale.png         the coupled sprites on 100x50 tiles at 20 m a tile
"""

import argparse
import json
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
ap = argparse.ArgumentParser()
ap.add_argument('--src', default=os.path.join(ROOT, 'scripts', 'source-art', 'ael'))
args = ap.parse_args()
SRC = os.path.abspath(args.src)

CARS = ('front', 'middle', 'rear')
SHEET_ORDER = ('N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW')
SMALL = 4                 # 640 -> 160
GROUND = (196, 201, 196, 255)


def font(size):
    for path in ('/System/Library/Fonts/Helvetica.ttc', '/System/Library/Fonts/Supplemental/Arial.ttf'):
        if os.path.exists(path):
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def premultiplied(im):
    a = np.asarray(im.convert('RGBA')).astype(np.float32) / 255.0
    a[..., :3] *= a[..., 3:4]
    return a


def from_premultiplied(a):
    a = a.copy()
    alpha = np.clip(a[..., 3:4], 0, 1)
    a[..., :3] = np.clip(a[..., :3], 0, alpha)
    rgb = np.where(alpha > 1e-4, a[..., :3] / np.maximum(alpha, 1e-4), 0)
    out = np.concatenate([rgb, alpha], axis=-1)
    return Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA')


def resize_premultiplied(a, size, resample=Image.LANCZOS):
    chans = [np.asarray(Image.fromarray(a[..., c], 'F').resize(size, resample)) for c in range(4)]
    return np.stack(chans, axis=-1)


def shift_premultiplied(a, dx, dy, size):
    """Place a premultiplied sprite with its centre at canvas centre + (dx, dy), sub-pixel."""
    h, w = a.shape[:2]
    cw, ch = size
    ox = cw / 2 + dx - w / 2
    oy = ch / 2 + dy - h / 2
    chans = []
    for c in range(4):
        img = Image.fromarray(a[..., c], 'F')
        chans.append(np.asarray(img.transform((cw, ch), Image.AFFINE, (1, 0, -ox, 0, 1, -oy), resample=Image.BICUBIC)))
    return np.stack(chans, axis=-1)


def over(top, bottom):
    return top + bottom * (1 - top[..., 3:4])


def sharpen_small(im):
    a = premultiplied(im)
    h, w = a.shape[:2]
    small = resize_premultiplied(a, (w // SMALL, h // SMALL))
    # Gaussian blur, sigma 0.6 px (separable, edge-clamped)
    k = np.exp(-0.5 * (np.arange(-2, 3) / 0.6) ** 2)
    k /= k.sum()
    blurred = small
    for axis in (0, 1):
        padded = np.pad(blurred, [(2, 2) if i == axis else (0, 0) for i in range(3)], mode='edge')
        n = blurred.shape[axis]
        blurred = sum(k[i] * np.take(padded, range(i, i + n), axis=axis) for i in range(5))
    sharp = small + 0.45 * (small - blurred)
    return from_premultiplied(np.clip(sharp, 0, 1))


def on_ground(im, colour=GROUND):
    bg = Image.new('RGBA', im.size, colour)
    bg.alpha_composite(im)
    return bg


def main():
    report = {}
    for name in sorted(os.listdir(SRC)):
        if name.startswith('ael_render_report_') and name.endswith('.json'):
            part = json.load(open(os.path.join(SRC, name)))
            report.setdefault('cars', {}).update(part.get('cars', {}))
            if 'coupled' in part:
                report['coupled'] = part['coupled']
    review = os.path.join(SRC, 'review')
    os.makedirs(review, exist_ok=True)
    sheets = {}
    for car in CARS:
        folder = os.path.join(SRC, car)
        cells = {}
        for d in SHEET_ORDER:
            path = os.path.join(folder, f'ael_{car}_{d.lower()}.png')
            if not os.path.exists(path):
                continue
            im = Image.open(path).convert('RGBA')
            cells[d] = im
            sharpen_small(im).save(os.path.join(folder, f'ael_{car}_{d.lower()}_small.png'), optimize=True)
        if len(cells) != len(SHEET_ORDER):
            print(f'{car}: {len(cells)} of 8 directions found, no sheet')
            continue
        cw, ch = cells['N'].size
        sheet = Image.new('RGBA', (cw * 4, ch * 2), (0, 0, 0, 0))
        for i, d in enumerate(SHEET_ORDER):
            sheet.alpha_composite(cells[d], ((i % 4) * cw, (i // 4) * ch))
        sheet.save(os.path.join(folder, f'ael_{car}_sheet.png'), optimize=True)
        sheets[car] = sheet
        print(f'{car}: sheet {sheet.size[0]}x{sheet.size[1]}, small sprites {cw // SMALL}x{ch // SMALL}')

    # ---- review: the three sheets, half size, labelled
    if sheets:
        scale = 0.5
        cw = int(640 * scale)
        title_h, label_h = 54, 30
        w = cw * 4
        h = title_h + len(sheets) * (label_h + cw * 2 + 12)
        board = Image.new('RGBA', (w, h), GROUND)
        dr = ImageDraw.Draw(board)
        dr.text((12, 12), 'Airport Express cars, 8 directions (half size; cells 640 px, 16 px across per metre)', fill=(30, 34, 38), font=font(22))
        y = title_h
        for car, sheet in sheets.items():
            dr.text((12, y + 4), car, fill=(30, 34, 38), font=font(20))
            y += label_h
            small = sheet.resize((w, cw * 2), Image.LANCZOS)
            board.alpha_composite(small, (0, y))
            for i, d in enumerate(SHEET_ORDER):
                x0, y0 = (i % 4) * cw, y + (i // 4) * cw
                dr.rectangle([x0, y0, x0 + cw - 1, y0 + cw - 1], outline=(150, 156, 150))
                dr.text((x0 + 8, y0 + 6), d, fill=(60, 66, 70), font=font(18))
            y += cw * 2 + 12
        board.convert('RGB').save(os.path.join(review, 'ael_sheets_review.png'), optimize=True)

    # ---- coupled: does a sprite per car at the car pitch match the one-shot render?
    coupled_cars = os.path.join(SRC, 'ael_coupled_ne_cars.png')
    coupled_track = os.path.join(SRC, 'ael_coupled_ne_test.png')
    if os.path.exists(coupled_cars) and all(os.path.exists(os.path.join(SRC, c, f'ael_{c}_ne.png')) for c in CARS):
        ref = Image.open(coupled_cars).convert('RGBA')
        size = ref.size
        pitch = report.get('coupled', {}).get('pitch_px', [24.6 * 16, -24.6 * 8])
        canvas = np.zeros((size[1], size[0], 4), np.float32)
        # farthest (up the screen) first: front, then middle, then rear
        for car, k in (('front', 1), ('middle', 0), ('rear', -1)):
            spr = premultiplied(Image.open(os.path.join(SRC, car, f'ael_{car}_ne.png')))
            canvas = over(shift_premultiplied(spr, k * pitch[0], k * pitch[1], size), canvas)
        placed = from_premultiplied(canvas)
        a_ref = np.asarray(ref).astype(np.float32)[..., 3] / 255
        a_put = canvas[..., 3]
        diff = np.abs(a_ref - a_put)
        cars_only = (a_ref > 0.6) | (a_put > 0.6)
        body = (a_ref > 0.9) & (a_put > 0.9)
        rgb_ref = np.asarray(ref).astype(np.float32)[..., :3] / 255
        rgb_put = np.asarray(placed).astype(np.float32)[..., :3] / 255
        rgb_diff = np.abs(rgb_ref - rgb_put).max(axis=-1)[body]
        stats = {
            'pitch_px': pitch,
            'alpha_mean_abs_diff_on_cars': round(float(diff[cars_only].mean()), 4),
            'alpha_pixels_off_by_more_than_0.5': int((diff > 0.5).sum()),
            'colour_mean_abs_diff_on_bodies': round(float(rgb_diff.mean()), 4),
            'colour_pixels_off_by_more_than_0.1': int((rgb_diff > 0.1).sum()),
        }
        print('coupled check:', json.dumps(stats))
        with open(os.path.join(review, 'ael_coupled_check.json'), 'w') as fh:
            json.dump(stats, fh, indent=1)

        heat = np.zeros((size[1], size[0], 4), np.uint8)
        heat[..., 0] = 220
        heat[..., 3] = (np.clip(diff * 3, 0, 1) * 255).astype(np.uint8)
        heat_img = on_ground(ref.copy())
        heat_img.alpha_composite(Image.fromarray(heat, 'RGBA'))

        track = on_ground(Image.open(coupled_track).convert('RGBA')) if os.path.exists(coupled_track) else on_ground(ref)
        panels = [('Coupled test: front + middle + rear on a straight NE track (one Blender render)', track),
                  ('Three separate NE sprites placed 24.6 m apart (393.6, -196.8 px)', on_ground(placed)),
                  ('Difference in alpha, red (x3): where the sprites and the one-shot render disagree', heat_img)]
        pad, label = 10, 34
        W = size[0]
        H = sum(label + size[1] + pad for _ in panels)
        board = Image.new('RGBA', (W, H), (236, 238, 236, 255))
        dr = ImageDraw.Draw(board)
        y = 0
        for text, im in panels:
            dr.text((12, y + 8), text, fill=(30, 34, 38), font=font(20))
            y += label
            board.alpha_composite(im, (0, y))
            y += size[1] + pad
        board.convert('RGB').save(os.path.join(review, 'ael_coupled_review.png'), optimize=True)

        # ---- the coupled sprites at game size on 100x50 tiles (20 m a tile)
        tile_w, tile_h = 100, 50
        variants = (('true size, 20 m a tile (x0.156)', 2.5 / 16), ('as big as the metro cars (1.3 times, x0.203)', 2.5 / 16 * 1.3))
        zoom = 2
        cols = []
        for text, f in variants:
            small = resize_premultiplied(canvas, (round(size[0] * f), round(size[1] * f)))
            spr = from_premultiplied(np.clip(small, 0, 1))
            gw, gh = 560, 300
            ground = Image.new('RGBA', (gw, gh), (182, 190, 170, 255))
            gd = ImageDraw.Draw(ground)
            cx, cy = gw / 2, gh / 2
            for i in range(-8, 9):
                for j in range(-8, 9):
                    x = cx + (i - j) * tile_w / 2
                    yy = cy + (i + j) * tile_h / 2
                    gd.polygon([(x, yy - tile_h / 2), (x + tile_w / 2, yy), (x, yy + tile_h / 2), (x - tile_w / 2, yy)], outline=(150, 160, 140))
            ground.alpha_composite(spr, (round(cx - spr.size[0] / 2), round(cy - spr.size[1] / 2)))
            ground = ground.resize((gw * zoom, gh * zoom), Image.NEAREST)
            cols.append((text, ground))
        W = sum(im.size[0] for _, im in cols) + 10 * (len(cols) - 1)
        H = cols[0][1].size[1] + 40
        board = Image.new('RGBA', (W, H), (236, 238, 236, 255))
        dr = ImageDraw.Draw(board)
        x = 0
        for text, im in cols:
            dr.text((x + 10, 8), text + ', shown at zoom 2', fill=(30, 34, 38), font=font(20))
            board.alpha_composite(im, (x, 40))
            x += im.size[0] + 10
        board.convert('RGB').save(os.path.join(review, 'ael_game_scale.png'), optimize=True)
    print('done ->', SRC)


main()
