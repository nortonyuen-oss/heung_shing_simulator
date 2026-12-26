"""Step 1: the blueprint. Draws the nearside, offside, front and rear views from victory_spec.py at 100 px a
metre, for Blender's reference images and the alignment check. Run: python make_blueprint.py <out_dir>"""
import json
import os
import sys

from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import victory_spec as S  # noqa: E402

PX = 100
MARGIN = 0.5
INK = (30, 60, 140)
FAINT = (160, 178, 215)
PAPER = (245, 247, 252)


def canvas(width_m, height_m):
    w = int(round((width_m + 2 * MARGIN) * PX)); h = int(round((height_m + 2 * MARGIN) * PX))
    return Image.new('RGB', (w, h), PAPER), w, h


def side_view(out, near=True):
    img, w, h = canvas(S.LENGTH, S.HEIGHT)
    d = ImageDraw.Draw(img)
    # nearside seen from +Y: the front on the left; offside seen from -Y: the front on the right
    X = (lambda x: (S.FRONT_X - x + MARGIN) * PX) if near else (lambda x: (x - S.REAR_X + MARGIN) * PX)
    Z = lambda z: h - (z + MARGIN) * PX
    box = lambda a, b, z0, z1, width=2: d.rectangle([min(X(a), X(b)), Z(z1), max(X(a), X(b)), Z(z0)], outline=INK, width=width)
    d.line([(0, Z(0)), (w, Z(0))], fill=FAINT, width=2)
    zs = [S.BODY_BOTTOM + (S.HEIGHT - S.BODY_BOTTOM) * i / 200 for i in range(201)]
    outline = [(S.X(S.interp(S.FRONT_PROFILE, z)), z) for z in zs] + [(S.X(S.interp(S.REAR_PROFILE, z)), z) for z in reversed(zs)]
    outline = [(x, S.shape(x, 0.0, z)[2] if z < 0.75 else z) for x, z in outline] + [(S.X(S.TAIL_LIFT['d0']), S.BODY_BOTTOM)]
    d.polygon([(X(x), Z(z)) for x, z in outline], outline=INK, width=3)
    for (z0, d0), (z1, d1) in zip(S.WING_EDGE, S.WING_EDGE[1:]):
        d.line([(X(S.X(d0)), Z(z0)), (X(S.X(d1)), Z(z1))], fill=INK, width=1)
    box(S.X(S.FRONT_BUMPER['d']), S.X(0), *S.FRONT_BUMPER['z'])
    box(S.X(S.LENGTH), S.X(S.REAR_APRON['d']), S.REAR_APRON['z'][0] + S.TAIL_LIFT['up'], S.REAR_APRON['z'][1])
    for z in S.SIDE_LEVELS[1:]:
        d.line([(X(S.FRONT_X), Z(z)), (X(S.REAR_X), Z(z))], fill=FAINT, width=1)
    for x in S.STATIONS:
        d.line([(X(x), Z(S.BODY_BOTTOM)), (X(x), Z(S.HEIGHT))], fill=FAINT, width=1)
    for a, b in S.UPPER_BAYS:
        box(a, b, S.Z_UPPER_SILL, S.Z_UPPER_HEAD)
    if near:
        for a, b in S.NEAR_LOWER:
            box(a, b, S.Z_LOWER_SILL, S.Z_LOWER_HEAD)
        for a, b in S.NEAR_DOORS:
            box(a, b, S.BODY_BOTTOM, S.Z_DOOR_HEAD, 3)
            d.line([(X((a + b) / 2), Z(S.Z_DOOR_HEAD)), (X((a + b) / 2), Z(S.BODY_BOTTOM))], fill=INK, width=1)
    else:
        for a, b in S.OFF_CAB:
            box(a, b, S.Z_LOWER_SILL, S.Z_DOOR_HEAD)
        for a, b in S.OFF_LOWER:
            box(a, b, S.Z_LOWER_SILL, S.Z_LOWER_HEAD)
        g = S.OFF_VENT
        box(*g['x'], *g['z'], 1)
    ww = S.WING_WINDOW
    pts = [(S.X(ww['d0']), S.Z_UPPER_SILL), (S.X(ww['d1_sill']), S.Z_UPPER_SILL), (S.X(ww['d1_head']), S.Z_UPPER_HEAD), (S.X(ww['d0']), S.Z_UPPER_HEAD)]
    d.polygon([(X(x), Z(z)) for x, z in pts], outline=INK, width=2)
    for ax in (S.FRONT_AXLE_X, S.REAR_AXLE_X):
        r = S.WHEEL_RADIUS * PX
        d.ellipse([X(ax) - r, Z(S.WHEEL_RADIUS) - r, X(ax) + r, Z(S.WHEEL_RADIUS) + r], outline=INK, width=3)
        d.line([(X(ax), Z(-0.25)), (X(ax), Z(1.3))], fill=INK, width=1)
    d.text((10, 10), 'Leyland Victory II - ' + ('nearside' if near else 'offside'), fill=INK)
    d.text((X(0), Z(-0.3)), f'{S.LENGTH:.2f} m  /  wheelbase {S.WHEELBASE:.3f} m  /  height {S.HEIGHT:.2f} m', fill=INK)
    name = 'blueprint_nearside.png' if near else 'blueprint_offside.png'
    img.save(os.path.join(out, name))
    cx = (S.FRONT_X + MARGIN - w / PX / 2) if near else (S.REAR_X - MARGIN + w / PX / 2)
    return dict(file=name, w=w, h=h, width_m=w / PX, height_m=h / PX, center=[cx, 0, -MARGIN + h / PX / 2])


def end_view(out, front=True):
    img, w, h = canvas(S.WIDTH, S.HEIGHT)
    d = ImageDraw.Draw(img)
    Y = lambda y: (y + S.WIDTH / 2 + MARGIN) * PX
    Z = lambda z: h - (z + MARGIN) * PX
    rect = lambda y0, y1, z0, z1, width=2: d.rectangle([Y(y0), Z(z1), Y(y1), Z(z0)], outline=INK, width=width)
    circ = lambda y, z, r: d.ellipse([Y(y) - r * PX, Z(z) - r * PX, Y(y) + r * PX, Z(z) + r * PX], outline=INK, width=2)
    d.line([(0, Z(0)), (w, Z(0))], fill=FAINT, width=2)
    pts = [(Y(y), Z(z)) for (y, z) in S.cross_section()]
    d.line(pts + [pts[0]], fill=INK, width=3)
    if front:
        for s in (S.WINDSCREEN, S.UPPER_SCREEN):
            rect(-s['y'], -s['mullion'] / 2, *s['z']); rect(s['mullion'] / 2, s['y'], *s['z'])
        rect(-S.DESTINATION['y'], S.DESTINATION['y'], *S.DESTINATION['z'])
        rect(-S.GRILLE['y'], S.GRILLE['y'], *S.GRILLE['z'])
        rect(-S.WIDTH / 2, S.WIDTH / 2, *S.FRONT_BUMPER['z'], 1)
        for sg in (-1, 1):
            circ(sg * S.HEADLIGHTS['y'], S.HEADLIGHTS['z'], S.HEADLIGHTS['r'])
        d.text((10, 10), 'front', fill=INK)
    else:
        for s in (S.REAR_UPPER_WINDOW, S.REAR_UPPER_PANEL):
            rect(-s['y'], s['y'], *s['z'])
        rect(*S.REAR_NUMBER['y'], *S.REAR_NUMBER['z'])
        for y0, y1 in S.REAR_LOWER_WINDOWS:
            rect(y0, y1, *S.REAR_LOWER_Z)
        rect(-S.WIDTH / 2, S.WIDTH / 2, *S.REAR_APRON['z'], 1)
        tl = S.TAIL_LIGHTS
        for sg in (-1, 1):
            rect(sg * tl['y'] - tl['w'] / 2, sg * tl['y'] + tl['w'] / 2, *tl['z'])
        d.text((10, 10), 'rear', fill=INK)
    name = 'blueprint_front.png' if front else 'blueprint_rear.png'
    img.save(os.path.join(out, name))
    return dict(file=name, w=w, h=h, width_m=w / PX, height_m=h / PX)


if __name__ == '__main__':
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    info = {'nearside': side_view(out, True), 'offside': side_view(out, False), 'front': end_view(out, True),
            'rear': end_view(out, False), 'px_per_m': PX, 'margin_m': MARGIN}
    a = Image.open(os.path.join(out, info['nearside']['file'])); b = Image.open(os.path.join(out, info['offside']['file']))
    f = Image.open(os.path.join(out, info['front']['file'])); r = Image.open(os.path.join(out, info['rear']['file']))
    sheet = Image.new('RGB', (f.width + a.width, a.height * 2), PAPER)
    sheet.paste(f, (0, 0)); sheet.paste(a, (f.width, 0)); sheet.paste(r, (0, a.height)); sheet.paste(b, (f.width, a.height))
    sheet.save(os.path.join(out, 'blueprint_sheet.png'))
    json.dump(info, open(os.path.join(out, 'blueprint.json'), 'w'), indent=1)
    print('ok')
