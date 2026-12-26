"""Step 1: the blueprint. Draws the nearside, offside, front and rear views from lx_spec.py at 100 px a
metre, for Blender's reference images and the alignment check. Run: python make_blueprint.py <out_dir>"""
import json
import os
import sys

from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lx_spec as S  # noqa: E402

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
    for z in S.JOINTS + [S.Z_LIVERY]:
        d.line([(X(S.FRONT_X), Z(z)), (X(S.REAR_X), Z(z))], fill=FAINT, width=1)
    for p in S.PILLARS:
        d.line([(X(S.X(p)), Z(S.BODY_BOTTOM)), (X(S.X(p)), Z(S.HEIGHT))], fill=FAINT, width=1)
    f = S.UPPER_FIRST
    pts = [(f['d1'], S.Z_UPPER_SILL), (f['d0_sill'], S.Z_UPPER_SILL), (f['d0_head'], S.Z_UPPER_HEAD), (f['d1'], S.Z_UPPER_HEAD)]
    d.polygon([(X(S.X(p)), Z(z)) for p, z in pts], outline=INK, width=2)
    for a, b in S.UPPER_BAYS:
        box(a, b, S.Z_UPPER_SILL, S.Z_UPPER_HEAD)
    if near:
        for a, b in S.NEAR_LOWER:
            box(a, b, S.Z_LOWER_SILL, S.Z_LOWER_HEAD)
        for a, b in S.NEAR_DOORS:
            box(a, b, S.BODY_BOTTOM, S.Z_DOOR_HEAD, 3)
            d.line([(X((a + b) / 2), Z(S.Z_DOOR_HEAD)), (X((a + b) / 2), Z(S.BODY_BOTTOM))], fill=INK, width=1)
        (d0, d1), (z0, z1) = S.BAY['side_d'], S.BAY['side_z']
        box(S.X(d1), S.X(d0), z0, z1)
        d.line([(X(S.X(d0)), Z(S.BONNET_TOP)), (X(S.X(d1)), Z(S.BONNET_TOP))], fill=INK, width=1)
        n = S.SIDE_NUMBER
        box(S.X(n['d'][1]), S.X(n['d'][0]), *n['z'])
    else:
        c = S.OFF_CAB; z0, z1 = c['z']
        d.polygon([(X(S.X(p)), Z(z)) for p, z in ((c['d1'], z0), (c['d0_sill'], z0), (c['d0_head'], z1), (c['d1'], z1))], outline=INK, width=2)
        for a, b in S.OFF_LOWER:
            box(a, b, S.Z_LOWER_SILL, S.Z_LOWER_HEAD)
        for r in (S.DRIVER_DOOR, S.EMERGENCY_DOOR, S.FUEL_RECESS):
            box(S.X(r['d'][1]), S.X(r['d'][0]), *r['z'], 1)
        a, b, z0, z1 = S.DRIVER_DOOR['window']
        box(S.X(b), S.X(a), z0, z1)
    ww = S.WING_WINDOW
    pts = [(S.X(ww['d0']), S.Z_UPPER_SILL), (S.X(ww['d1_sill']), S.Z_UPPER_SILL), (S.X(ww['d1_head']), S.Z_UPPER_HEAD), (S.X(ww['d0']), S.Z_UPPER_HEAD)]
    d.polygon([(X(x), Z(z)) for x, z in pts], outline=INK, width=2)
    for ax in (S.FRONT_AXLE_X, S.REAR_AXLE_X):
        r = S.WHEEL_RADIUS * PX
        d.ellipse([X(ax) - r, Z(S.WHEEL_RADIUS) - r, X(ax) + r, Z(S.WHEEL_RADIUS) + r], outline=INK, width=3)
        d.line([(X(ax), Z(-0.25)), (X(ax), Z(1.3))], fill=INK, width=1)
    d.text((10, 10), 'Guy Arab V LX - ' + ('nearside' if near else 'offside'), fill=INK)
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
    ys = [-S.WIDTH / 2 + S.WIDTH * i / 80 for i in range(81)]
    pts = [(Y(y), Z(S.roof_z(y))) for y in ys] + [(Y(S.WIDTH / 2), Z(S.BODY_BOTTOM)), (Y(-S.WIDTH / 2), Z(S.BODY_BOTTOM))]
    d.line(pts + [pts[0]], fill=INK, width=3)
    if front:
        s = S.UPPER_SCREEN
        rect(-s['y'], -s['mullion'] / 2, *s['z']); rect(s['mullion'] / 2, s['y'], *s['z'])
        rect(*S.CAB['y'], *S.CAB['z']); rect(*S.BAY['y'], S.BONNET_TOP, S.CANOPY); rect(*S.SALOON_WINDOW['y'], *S.SALOON_WINDOW['z'], 1)
        for y0, y1, z0, z1 in S.BOXES:
            rect(y0, y1, z0, z1)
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
