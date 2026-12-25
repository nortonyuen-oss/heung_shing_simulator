"""Step 1: the blueprint. Draws the side, front, rear and top views from metrobus_spec.py at 100 px a metre,
for Blender's reference images and the alignment check. Run: python make_blueprint.py <out_dir>"""
import json
import os
import sys

from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import metrobus_spec as S  # noqa: E402

PX = 100
MARGIN = 0.5
INK = (30, 60, 140)
FAINT = (150, 170, 210)
PAPER = (245, 247, 252)


def canvas(width_m, height_m):
    w = int(round((width_m + 2 * MARGIN) * PX)); h = int(round((height_m + 2 * MARGIN) * PX))
    return Image.new('RGB', (w, h), PAPER), w, h


def side_view(out):
    img, w, h = canvas(S.LENGTH, S.HEIGHT)
    d = ImageDraw.Draw(img)
    X = lambda x: (S.FRONT_X - x + MARGIN) * PX               # seen from the nearside: the front on the left
    Z = lambda z: h - (z + MARGIN) * PX
    d.line([(0, Z(0)), (w, Z(0))], fill=FAINT, width=2)
    # outline: the section's height at the side, the roof's rounded line above
    d.rounded_rectangle([X(S.FRONT_X), Z(S.HEIGHT), X(S.REAR_X), Z(S.BODY_BOTTOM)], radius=int(0.18 * PX), outline=INK, width=3)
    for z in (S.Z_SKIRT, S.Z_LOWER_SILL, S.Z_LOWER_HEAD, S.Z_UPPER_SILL, S.Z_UPPER_HEAD, S.Z_CANTRAIL):
        d.line([(X(S.FRONT_X), Z(z)), (X(S.REAR_X), Z(z))], fill=FAINT, width=1)
    for x in S.STATIONS:
        d.line([(X(x), Z(S.BODY_BOTTOM)), (X(x), Z(S.HEIGHT))], fill=FAINT, width=1)
    for a, b in S.BAYS:
        d.rectangle([X(b), Z(S.Z_UPPER_HEAD), X(a), Z(S.Z_UPPER_SILL)], outline=INK, width=2)
        if (a, b) not in (S.FRONT_DOOR, S.CENTRE_DOOR):
            d.rectangle([X(b), Z(S.Z_LOWER_HEAD), X(a), Z(S.Z_LOWER_SILL)], outline=INK, width=2)
    for a, b in (S.FRONT_DOOR, S.CENTRE_DOOR):
        d.rectangle([X(b), Z(S.Z_LOWER_HEAD), X(a), Z(S.BODY_BOTTOM)], outline=INK, width=3)
        d.line([(X((a + b) / 2), Z(S.Z_LOWER_HEAD)), (X((a + b) / 2), Z(S.BODY_BOTTOM))], fill=INK, width=1)
    for ax in (S.FRONT_AXLE_X, S.REAR_AXLE_X):
        d.ellipse([X(ax) - S.ARCH_RADIUS * PX, Z(0.5) - S.ARCH_RADIUS * PX, X(ax) + S.ARCH_RADIUS * PX, Z(0.5) + S.ARCH_RADIUS * PX], outline=FAINT, width=2)
        d.ellipse([X(ax) - S.WHEEL_RADIUS * PX, Z(S.WHEEL_RADIUS) - S.WHEEL_RADIUS * PX, X(ax) + S.WHEEL_RADIUS * PX, Z(S.WHEEL_RADIUS) + S.WHEEL_RADIUS * PX], outline=INK, width=3)
        d.line([(X(ax), Z(-0.25)), (X(ax), Z(1.3))], fill=INK, width=1)
    # dimensions
    d.line([(X(S.FRONT_X), Z(-0.3)), (X(S.REAR_X), Z(-0.3))], fill=INK, width=1)
    d.text((X(0.6), Z(-0.28)), f'{S.LENGTH:.2f} m', fill=INK)
    d.text((X(S.FRONT_AXLE_X) + 10, Z(-0.2)), f'wheelbase {S.WHEELBASE:.3f} m', fill=INK)
    d.line([(X(S.REAR_X) + 20, Z(0)), (X(S.REAR_X) + 20, Z(S.HEIGHT))], fill=INK, width=1)
    d.text((X(S.REAR_X) + 4, Z(S.HEIGHT / 2)), f'{S.HEIGHT:.2f}', fill=INK)
    d.text((10, 10), 'MCW Metrobus Mk II - nearside (schematic)', fill=INK)
    img.save(os.path.join(out, 'blueprint_side.png'))
    return dict(file='blueprint_side.png', w=w, h=h, width_m=w / PX, height_m=h / PX,
                center=[S.FRONT_X + MARGIN - w / PX / 2, 0, -MARGIN + h / PX / 2])


def end_view(out, front=True):
    img, w, h = canvas(S.WIDTH, S.HEIGHT)
    d = ImageDraw.Draw(img)
    Y = lambda y: (y + S.WIDTH / 2 + MARGIN) * PX
    Z = lambda z: h - (z + MARGIN) * PX
    d.line([(0, Z(0)), (w, Z(0))], fill=FAINT, width=2)
    pts = [(Y(y), Z(z)) for (y, z) in S.cross_section()]
    d.polygon(pts, outline=INK)
    d.line(pts + [pts[0]], fill=INK, width=3)
    rect = lambda y, z0, z1, width=2: d.rectangle([Y(-y), Z(z1), Y(y), Z(z0)], outline=INK, width=width)
    if front:
        rect(S.LOWER_SCREEN['y'], *S.LOWER_SCREEN['z'])
        rect(S.DESTINATION['y'], *S.DESTINATION['z'])
        s = S.UPPER_SCREEN
        d.rectangle([Y(-s['y']), Z(s['z'][1]), Y(-s['split']), Z(s['z'][0])], outline=INK, width=2)
        d.rectangle([Y(s['split']), Z(s['z'][1]), Y(s['y']), Z(s['z'][0])], outline=INK, width=2)
        hl = S.HEADLIGHTS
        for yy in hl['y']:
            for sgn in (-1, 1):
                d.ellipse([Y(sgn * yy) - hl['r'] * PX, Z(hl['z']) - hl['r'] * PX, Y(sgn * yy) + hl['r'] * PX, Z(hl['z']) + hl['r'] * PX], outline=INK, width=2)
        d.text((10, 10), 'front', fill=INK)
    else:
        rect(S.REAR_UPPER_WINDOW['y'], *S.REAR_UPPER_WINDOW['z'])
        rect(S.REAR_LOWER_WINDOW['y'], *S.REAR_LOWER_WINDOW['z'])
        rect(S.ENGINE_GRILLE['y'], *S.ENGINE_GRILLE['z'], width=1)
        tl = S.TAIL_LIGHTS
        for sgn in (-1, 1):
            d.rectangle([Y(sgn * tl['y'] - tl['w'] / 2), Z(tl['z'][1]), Y(sgn * tl['y'] + tl['w'] / 2), Z(tl['z'][0])], outline=INK, width=2)
        d.text((10, 10), 'rear', fill=INK)
    d.text((Y(-0.3), Z(-0.3)), f'{S.WIDTH:.2f} m', fill=INK)
    name = 'blueprint_front.png' if front else 'blueprint_rear.png'
    img.save(os.path.join(out, name))
    return dict(file=name, w=w, h=h, width_m=w / PX, height_m=h / PX)


def top_view(out):
    img, w, h = canvas(S.LENGTH, S.WIDTH)
    d = ImageDraw.Draw(img)
    X = lambda x: (x - S.REAR_X + MARGIN) * PX
    Y = lambda y: h - (y + S.WIDTH / 2 + MARGIN) * PX
    d.rounded_rectangle([X(S.REAR_X), Y(S.WIDTH / 2), X(S.FRONT_X), Y(-S.WIDTH / 2)], radius=int(S.FRONT_ROUND * PX), outline=INK, width=3)
    for ax in (S.FRONT_AXLE_X, S.REAR_AXLE_X):
        d.line([(X(ax), Y(-1.4)), (X(ax), Y(1.4))], fill=INK, width=1)
    d.text((10, 10), 'top (nearside at the top)', fill=INK)
    img.save(os.path.join(out, 'blueprint_top.png'))
    return dict(file='blueprint_top.png', w=w, h=h, width_m=w / PX, height_m=h / PX)


if __name__ == '__main__':
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    info = {'side': side_view(out), 'front': end_view(out, True), 'rear': end_view(out, False), 'top': top_view(out), 'px_per_m': PX, 'margin_m': MARGIN}
    sheet_parts = [Image.open(os.path.join(out, info[k]['file'])) for k in ('side', 'front', 'rear')]
    top = Image.open(os.path.join(out, info['top']['file']))
    W = sheet_parts[0].width + sheet_parts[1].width + sheet_parts[2].width
    sheet = Image.new('RGB', (W, sheet_parts[0].height + top.height), PAPER)
    x = 0
    for p in sheet_parts:
        sheet.paste(p, (x, 0)); x += p.width
    sheet.paste(top, (0, sheet_parts[0].height))
    sheet.save(os.path.join(out, 'blueprint_sheet.png'))
    with open(os.path.join(out, 'blueprint.json'), 'w') as f:
        json.dump(info, f, indent=1)
    print(json.dumps(info))
