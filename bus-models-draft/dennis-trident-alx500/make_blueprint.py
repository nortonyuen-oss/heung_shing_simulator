"""Step 1: the blueprint. Draws the nearside, offside, front and rear views from alx_spec.py at 100 px a
metre, for Blender's reference images and the alignment check. Run: python make_blueprint.py <out_dir>"""
import json
import os
import sys

from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import alx_spec as S  # noqa: E402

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
    d.rounded_rectangle([min(X(S.FRONT_X), X(S.REAR_X)), Z(S.HEIGHT), max(X(S.FRONT_X), X(S.REAR_X)), Z(S.BODY_BOTTOM)], radius=int(S.FRONT_DOME * PX), outline=INK, width=3)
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
        if S.NEAR_NUMBER: box(*S.NEAR_NUMBER['x'], *S.NEAR_NUMBER['z'], 1)
    else:
        for a, b in S.OFF_CAB:
            box(a, b, S.Z_LOWER_SILL, S.Z_DOOR_HEAD)
        for a, b in S.OFF_LOWER:
            box(a, b, S.Z_LOWER_SILL, S.Z_LOWER_HEAD)
    box(*S.REAR_INTAKE['x'], *S.REAR_INTAKE['z'], 1)
    d.line([(X(S.FRONT_X), Z(S.STRIPE[0])), (X(S.REAR_X), Z(S.STRIPE[0]))], fill=INK, width=1)
    for ax in S.AXLES:
        r = S.WHEEL_RADIUS * PX
        d.ellipse([X(ax) - r, Z(S.WHEEL_RADIUS) - r, X(ax) + r, Z(S.WHEEL_RADIUS) + r], outline=INK, width=3)
        d.line([(X(ax), Z(-0.25)), (X(ax), Z(1.3))], fill=INK, width=1)
    d.text((10, 10), 'Dennis Condor, CMB DA1 - ' + ('nearside' if near else 'offside'), fill=INK)
    d.text((X(0), Z(-0.3)), f'{S.LENGTH:.2f} m  /  axles {S.FRONT_X - S.AXLES[0]:.2f}, {S.FRONT_X - S.AXLES[1]:.2f}, {S.FRONT_X - S.AXLES[2]:.2f} m back  /  height {S.HEIGHT:.2f} m', fill=INK)
    name = 'blueprint_nearside.png' if near else 'blueprint_offside.png'
    img.save(os.path.join(out, name))
    cx = (S.FRONT_X + MARGIN - w / PX / 2) if near else (S.REAR_X - MARGIN + w / PX / 2)
    return dict(file=name, w=w, h=h, width_m=w / PX, height_m=h / PX, center=[cx, 0, -MARGIN + h / PX / 2])


def end_view(out, front=True):
    img, w, h = canvas(S.WIDTH, S.HEIGHT)
    d = ImageDraw.Draw(img)
    # front seen from ahead: the nearside (+Y) on the right; the back seen from behind: the nearside on the left
    sg = 1 if front else -1
    Y = lambda y: (sg * y + S.WIDTH / 2 + MARGIN) * PX
    Z = lambda z: h - (z + MARGIN) * PX
    def rect(y0, y1, z0, z1, width=2):
        a, b = sorted((Y(y0), Y(y1)))
        d.rectangle([a, Z(z1), b, Z(z0)], outline=INK, width=width)
    circ = lambda y, z, r: d.ellipse([Y(y) - r * PX, Z(z) - r * PX, Y(y) + r * PX, Z(z) + r * PX], outline=INK, width=2)
    d.line([(0, Z(0)), (w, Z(0))], fill=FAINT, width=2)
    pts = [(Y(y), Z(z)) for (y, z) in S.cross_section()]
    d.line(pts + [pts[0]], fill=INK, width=3)
    F = S.FRONT
    if front:
        for y0, y1 in F['screen_panes']:
            rect(y0, y1, *F['screen_z'])
        for y0, y1 in F['upper_panes']:
            rect(y0, y1, *F['upper_z'])
        rect(*F['dest_box'])
        if F['grille']: rect(*F['grille'], 3)
        if F.get('black'): rect(*F['black'], 2)
        rect(-S.WIDTH / 2 + 0.02, S.WIDTH / 2 - 0.02, *F['bumper'])
        rect(*F['plate'], 1); rect(*F['vent'], 1)
        rect(-S.WIDTH / 2, S.WIDTH / 2, *S.STRIPE, 1)
        for s in (-1, 1):
            ind = F['indicator']
            if 'r' in F['headlamp']:
                for y in F['headlamps']:
                    circ(s * y, F['headlamp']['z'], F['headlamp']['r'])
            else:
                rect(s * F['headlamps'][0], s * F['headlamps'][1], F['headlamp']['z'] - F['headlamp']['h'] / 2, F['headlamp']['z'] + F['headlamp']['h'] / 2, 1)
            rect(s * ind['y'] - ind['w'] / 2, s * ind['y'] + ind['w'] / 2, ind['z'] - ind['h'] / 2, ind['z'] + ind['h'] / 2, 1)
        d.text((10, 10), 'front', fill=INK)
    else:
        for s in (S.REAR_UPPER_WINDOW, S.REAR_NUMBER, S.REAR_PLATE, S.ENGINE_DOOR):
            rect(-s['y'], s['y'], *s['z'])
        for y0, y1 in S.REAR_LOWER_WINDOWS:
            rect(y0, y1, *S.REAR_LOWER_Z)
        rect(-S.WIDTH / 2 + 0.02, S.WIDTH / 2 - 0.02, *S.REAR_BUMPER)
        tl = S.TAIL_LIGHTS
        for s in (-1, 1):
            rect(s * tl['y'] - tl['w'] / 2, s * tl['y'] + tl['w'] / 2, *tl['z'])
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
