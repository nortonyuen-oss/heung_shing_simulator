"""Step 1: the blueprint. Draws the nearside, offside, front and rear views from dms_spec.py at 100 px a
metre, for Blender's reference images and the alignment check. Run: python make_blueprint.py <out_dir>"""
import json
import os
import sys

from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import dms_spec as S  # noqa: E402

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
    poly = lambda pts, width=2: d.polygon([(X(S.X(p)), Z(z)) for p, z in pts], outline=INK, width=width)
    outline = [(S.interp(S.FRONT_PROFILE, z), z) for z in zs] + [(S.interp(S.REAR_PROFILE, z), z) for z in reversed(zs) if z >= S.OVERHANG_Z]
    top = S.COWL['top']      # in under the upper deck, down the lower deck's back, over the engine box
    outline += [(S.REAR_D, S.OVERHANG_Z), (S.WALL_D, S.OVERHANG_Z), (S.WALL_D, top), (S.REAR_D - 0.09, top - 0.09), (S.REAR_D, top - 0.17), (S.REAR_D, S.BODY_BOTTOM)]
    poly(outline, 3)
    here = 1 if near else -1
    for which, p, z0, z1 in S.SEAMS_V:
        if which * here >= 0:
            d.line([(X(S.X(p)), Z(z0)), (X(S.X(p)), Z(z1))], fill=FAINT, width=1)
    for which, z, d0, d1 in S.SEAMS_H:
        if which * here >= 0:
            d.line([(X(S.X(d0)), Z(z)), (X(S.X(d1)), Z(z))], fill=FAINT, width=1)
    for z in (S.Z_LIVERY, S.Z_WAIST):
        d.line([(X(S.X(0.05)), Z(z)), (X(S.REAR_X), Z(z))], fill=INK, width=1)
    f, l, c = S.UPPER_FIRST, S.UPPER_LAST, S.OFF_CAB
    z0, z1 = S.Z_UPPER_SILL, S.Z_UPPER_HEAD
    poly([(f['d1'], z0), (f['d0_sill'], z0), (f['d0_head'], z1), (f['d1'], z1)])
    poly([(l['d0'], z0), (l['d1_sill'], z0), (l['d1_head'], z1), (l['d0'], z1)])
    for a, b in S.UPPER_BAYS:
        box(a, b, z0, z1)
    for a, b in (S.NEAR_LOWER if near else S.OFF_LOWER):
        box(a, b, S.Z_LOWER_SILL, S.Z_LOWER_HEAD)
    if near:
        for (a, b), lights in zip(S.NEAR_DOORS, S.DOOR_LIGHTS):
            box(a, b, S.DOOR_FOOT, S.Z_DOOR_HEAD, 3)
            for u, v in lights:
                box(S.X(v), S.X(u), *S.DOOR_LIGHT_Z, 1)
        n = S.SIDE_NUMBER
        box(S.X(n['d'][1]), S.X(n['d'][0]), *n['z'])
        n = S.LOUVRE_DOOR
        box(S.X(n['d'][1]), S.X(n['d'][0]), *n['z'], 1)
        for z in n['rows']:
            for u, v in n['slats']:
                box(S.X(v), S.X(u), *z, 1)
    else:
        z0, z1 = c['z']
        poly([(c['d1'], z0), (c['d0_sill'], z0), (c['d0_head'], z1), (c['d1'], z1)])
        poly(S.GRILLE)
        n = S.FUEL_RECESS
        box(S.X(n['d'][1]), S.X(n['d'][0]), *n['z'], 1)
    for which, d0, d1, z0, z1 in S.HATCHES:
        if which == here:
            box(S.X(d1), S.X(d0), z0, z1, 1)
    d.line([(X(S.X(p)), Z(z)) for p, z in S.COWL['seam']], fill=INK, width=1)
    for ax in (S.FRONT_AXLE_X, S.REAR_AXLE_X):
        r = S.WHEEL_RADIUS * PX
        d.ellipse([X(ax) - r, Z(S.WHEEL_RADIUS) - r, X(ax) + r, Z(S.WHEEL_RADIUS) + r], outline=INK, width=3)
        d.line([(X(ax), Z(-0.25)), (X(ax), Z(1.3))], fill=INK, width=1)
    d.text((10, 10), 'Daimler Fleetline DMS (China Motor Bus XF) - ' + ('nearside' if near else 'offside'), fill=INK)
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
    zs = [S.BODY_BOTTOM + (S.Z_CANTRAIL - S.BODY_BOTTOM) * i / 60 for i in range(61)]
    half = [(S.side_half_width(z), z) for z in zs]
    w1 = half[-1][0]
    roof = [(w1 * (1 - i / 30), S.roof_z(w1 * (1 - i / 30))) for i in range(61)]
    d.polygon([(Y(y), Z(z)) for y, z in half + roof + [(-y, z) for y, z in reversed(half)]], outline=INK, width=3)
    for z in (S.Z_LIVERY, S.Z_WAIST):
        d.line([(Y(-S.side_half_width(z)), Z(z)), (Y(S.side_half_width(z)), Z(z))], fill=INK, width=1)
    poly = lambda pts, width=2: d.polygon([(Y(y), Z(z)) for y, z in pts], outline=INK, width=width)
    if front:
        for s in (S.SCREEN, S.UPPER_SCREEN):
            z0, z1 = s['z']
            poly([(-s['foot'], z0), (s['foot'], z0), (s['head'], z1), (-s['head'], z1)])
            d.line([(Y(0), Z(z0)), (Y(0), Z(z1))], fill=INK, width=2)
        for b in (*S.BOXES, S.BOX_PANEL):
            rect(*b)
        poly(S.STEP_RECESS, 1)
        rect(*S.PLATE, 1)
        for z in S.FRONT_JOINTS['z']:
            d.line([(Y(-S.WIDTH / 2), Z(z)), (Y(S.WIDTH / 2), Z(z))], fill=FAINT, width=1)
        for sg in (-1, 1):
            for l in (S.HEADLIGHTS, S.SIDELIGHTS):
                circ(sg * l['y'], l['z'], l['r'])
        d.text((10, 10), 'front', fill=INK)
    else:
        p = S.REAR_PANEL; z0, z1 = p['z']
        poly([(-p['foot'], z0), (p['foot'], z0), (p['head'], z1), (-p['head'], z1)], 1)
        for s in (S.REAR_UPPER_WINDOW, S.REAR_LOWER_WINDOW, S.REAR_PLATE, S.ENGINE_COVER):
            rect(-s['y'], s['y'], *s['z'])
        rect(*S.REAR_NUMBER['y'], *S.REAR_NUMBER['z'])
        p, z0, z1 = S.ENGINE_COVER['panel']; rect(-p, p, z0, z1, 1)
        rect(-S.WIDTH / 2, S.WIDTH / 2, *S.REAR_BAR['z'])
        d.line([(Y(-S.WIDTH / 2), Z(S.OVERHANG_Z)), (Y(S.WIDTH / 2), Z(S.OVERHANG_Z))], fill=INK, width=2)
        d.line([(Y(-S.WIDTH / 2), Z(S.COWL['top'])), (Y(S.WIDTH / 2), Z(S.COWL['top']))], fill=INK, width=2)
        for sg in (-1, 1):
            for z in S.TAIL_LIGHTS['z']:
                circ(sg * S.TAIL_LIGHTS['y'], z, S.TAIL_LIGHTS['r'])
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
