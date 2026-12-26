"""The line drawing (線稿) the grey model is built from: both sides, 九巴's offside with its slanted stairs, the front and the back, drawn from
e500_spec.py, 100 px to the metre, for Blender's reference images and the alignment check.
Run: python make_lines.py <out_dir>"""
import json
import math
import os
import sys

from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import e500_spec as S  # noqa: E402

PX, MARGIN = 100, 0.5
INK, FAINT, PAPER = (30, 60, 140), (150, 168, 208), (245, 247, 252)


def rr(a, b, z0, z1, r=0.0, n=6):
    r = min(r, abs(b - a) / 2, (z1 - z0) / 2); a, b = min(a, b), max(a, b)
    if r <= 0:
        return [(a, z0), (b, z0), (b, z1), (a, z1)]
    out = []
    for cx, cz, t in ((b - r, z0 + r, -90), (b - r, z1 - r, 0), (a + r, z1 - r, 90), (a + r, z0 + r, 180)):
        out += [(cx + r * math.cos(math.radians(t + 90 * i / n)), cz + r * math.sin(math.radians(t + 90 * i / n))) for i in range(n + 1)]
    return out


def ring(c, z, r, n=40):
    return [(c + r * math.cos(2 * math.pi * i / n), z + r * math.sin(2 * math.pi * i / n)) for i in range(n)]


def side_lines(key):
    """[(points (d, z), closed, weight)] weight 3 outline, 2 openings, 1 joints"""
    out, near = [], key.startswith('near'); here = 1 if near else -1; e = S.SIDES[key]
    dd = lambda x: S.LENGTH / 2 - x
    dbox = lambda d, z, r=0.0, w=2: out.append((rr(d[0], d[1], z[0], z[1], r), True, w))
    zs = [0.33 + (S.HEIGHT - 0.33) * i / 300 for i in range(301)]
    front = [(S.interp(S.FRONT_PROFILE, z), z) for z in zs]
    back = [(S.interp(S.REAR_PROFILE, z), z) for z in reversed(zs) if z >= S.skirt_z(S.REAR_D) - 0.01]
    foot = [(d, S.skirt_z(d)) for d in (S.REAR_D, S.TAIL_RISE[0])]
    for ax in reversed(S.AXLES):
        c, r = dd(ax), S.ARCH_RADIUS
        foot += [(c + r, S.skirt_z(c + r))] + [(c + r * math.cos(math.radians(a)), S.ARCH_Z + r * math.sin(math.radians(a))) for a in range(0, 181, 6)] + [(c - r, S.BODY_BOTTOM)]
    out.append((front + back + foot + [(S.FRONT_RISE[2], S.FRONT_RISE[3]), (S.FRONT_RISE[0], S.FRONT_RISE[1])], True, 3))
    for which, d, z0, z1 in S.SEAMS_V + ([(1, S.NEAR_SEAM[key], 0.25, 1.300)] if near else []):
        if which * here >= 0:
            for ax in S.AXLES:
                if abs(d - dd(ax)) < S.ARCH_RADIUS and z0 < 1:
                    z0 = S.ARCH_Z + math.sqrt(S.ARCH_RADIUS ** 2 - (d - dd(ax)) ** 2)
            out.append(([(d, z0), (d, z1)], False, 1))
    for which, z, d0, d1 in S.SEAMS_H:
        if which * here >= 0:
            out.append(([(d0, z), (d1, z)], False, 1))
    out += [(pts, True, 2) for pts in e['bands']] + [(pts, True, 1) for pts in e['panes']]
    g = S.HIGH_GRILLE; dbox(g['d'], g['z']); a, b, c, f = g['door']; dbox((a, b), (c, f), 0, 1)
    for k in range(1, g['blades']):
        d = g['d'][0] + (g['d'][1] - g['d'][0]) * k / g['blades']; out.append(([(d, g['z'][0]), (d, g['z'][1])], False, 1))
    out.append((S.LOW_GRILLE[here], True, 2))
    for s, d, z in S.LATCHES:
        if s == here:
            dbox((d - .032, d + .032), (z - .013, z + .013), 0.01, 1)
    for s, d0, d1, z in S.SLOTS:
        if s == here:
            dbox((d0, d1), (z - .011, z + .011), 0, 2)
    for d, z in S.SIDE_INDICATOR[here] + ([S.NEAR_INDICATOR[key]] if near else []):
        out.append((ring(d, z, 0.045), True, 2))
    if near:
        for a, b in S.NEAR_DOORS:
            d0, d1 = dd(b), dd(a); m = (d0 + d1) / 2; dbox((d0, d1), (S.Z_DOOR_FOOT, S.Z_DOOR_HEAD), 0, 3)
            for l0, l1 in ((d0 + .062, m - .072), (m + .072, d1 - .062)):
                dbox((l0, l1), (S.Z_DOOR_FOOT + .14, S.Z_DOOR_HEAD - .11), 0.01, 2)
            out.append(([(m, S.Z_DOOR_FOOT), (m, S.Z_DOOR_HEAD)], False, 2))
    else:
        dbox(S.FUEL_FLAP['d'], S.FUEL_FLAP['z'], 0.025); dbox(S.LIFT_MARK['d'], S.LIFT_MARK['z'], 0, 1)
        if key == 'plain':
            dbox(S.CAB_HATCH['d'], S.CAB_HATCH['z'], 0.02, 1); d0, d1 = S.CAB['d']; u = S.CAB['upright']; z0, z1 = S.Z_LOWER
            out += [([(u, z0), (u, z1)], False, 1), ([(d0, S.CAB['bar']), (d1, S.CAB['bar'])], False, 1)] + [([(d, z0), (d, z1)], False, 1) for d in S.SIDES[key]['blank']]
    for ax in S.AXLES:
        for r, w in ((S.WHEEL_RADIUS, 3), (0.300, 1), (0.16, 1)):
            out.append((ring(dd(ax), S.WHEEL_RADIUS, r), True, w))
    for d0, d1, z in S.ROOF_PODS:
        out.append(([(d0, S.HEIGHT), (d0 + .09, z), (d1 - .09, z), (d1, S.HEIGHT)], False, 1))
    return out


def outline_section():
    zs = [S.BODY_BOTTOM + (S.Z_CANTRAIL - S.BODY_BOTTOM) * i / 80 for i in range(81)]
    half = [(S.side_half_width(z), z) for z in zs]; w = half[-1][0]
    ys = [w * math.cos(math.pi * i / 120) for i in range(121)]
    return half + [(y, S.roof_z(y)) for y in ys] + [(-y, z) for y, z in reversed(half)]


def end_lines(front=True):
    """[(points (y, z), closed, weight)], y to the nearside"""
    out = [(outline_section(), True, 3)]
    full = lambda half, w=2: out.append((S.smooth_line(S.whole(half)), True, w))
    pair = lambda pts, closed, w: [out.append(([(sg * y, z) for y, z in pts], closed, w)) for sg in (1, -1)]
    across = lambda half, w=1: out.append((S.smooth_line(half + [(-y, z) for y, z in reversed(half) if y > 0], False), False, w))
    box = lambda y0, y1, z0, z1, r=0.0, w=2: out.append((rr(y0, y1, z0, z1, r), True, w))
    if front:
        full(S.FRONT_BLACK, 3); full(S.SCREEN); full(S.UPPER_SCREEN); box(*S.DEST, 0.02)
        for z in S.FRONT_LINES + [S.FRONT_DOME]:
            out.append(([(-1.04, z), (1.04, z)], False, 1))
        pair(S.LAMP_POD, True, 2); across(S.HOOD_LINE); across(S.FRONT_RIDGE, 2); pair(S.FRONT_SEAM, False, 1); full(S.PLATE_WELL, 1); box(*S.PLATE)
        for y, z in S.LAMPS:
            pair(ring(y, z, S.LAMP_R), True, 2)
        pair([(1.112, S.CORNER_SEAM_Z), (S.WIDTH / 2, S.CORNER_SEAM_Z)], False, 1)
        out.extend((list(w), False, 1) for w in S.WIPERS)
    else:
        full(S.REAR_BLACK, 3); w = S.REAR_WINDOW; box(-w['y'], w['y'], *w['z'], w['corner']); n = S.REAR_NUMBER; box(-n['y'], n['y'], *n['z'], 0, 1)
        out.extend([([(-1.04, S.REAR_DOME), (1.04, S.REAR_DOME)], False, 1), ([(-1.115, S.REAR_SEAM), (1.115, S.REAR_SEAM)], False, 1)])
        full(S.GRILLE, 3); gy = lambda z: S.interp([(b, a) for a, b in S.GRILLE[1:-1]], z)
        for lo, hi, k in ((S.GRILLE_PLAIN[1], S.GRILLE[-1][1], 12), (S.GRILLE[0][1], S.GRILLE_PLAIN[0], 9)):
            for i in range(k):
                z = lo + (hi - lo) * (i + .5) / k; out.append(([(-gy(z) + .02, z), (gy(z) - .02, z)], False, 1))
        u = S.UPPER_LIGHTS
        for y in u['y']:
            pair(ring(y, u['z'], u['r']), True, 2)
        out.append((ring(*S.REAR_CAMERA, 0.042), True, 1)); pair(S.TAIL_POD, True, 2)
        for y, z, _ in S.TAIL_LAMPS:
            pair(ring(y, z, S.TAIL_R), True, 2)
        y, z, r = S.REAR_REFLECTOR; pair(ring(y, z, r), True, 1); pair(S.REAR_CORNER_SEAM + [(S.WIDTH / 2, 1.63)], False, 1); across(S.REAR_LIP, 2); pair(S.REAR_BUMPER_SEAM, False, 1); full(S.REAR_PLATE_WELL, 1); box(*S.REAR_PLATE)
    return out


VIEWS = {'nearside': (lambda: side_lines('near'), 1), 'offside': (lambda: side_lines('plain'), -1), 'nearside_kmb': (lambda: side_lines('near_kmb'), 1), 'offside_kmb': (lambda: side_lines('kmb'), -1), 'front': (lambda: end_lines(True), 1), 'rear': (lambda: end_lines(False), -1)}


def draw(d, lines, px, to, weight=1.0, ink=INK, faint=FAINT):
    """`to` maps a line's (a, z) to pixels"""
    for pts, closed, w in sorted(lines, key=lambda l: l[2]):
        q = [to(*p) for p in pts]
        d.line(q + (q[:1] if closed else []), fill=faint if w == 1 else ink, width=max(1, int(round(weight * {3: 3, 2: 2, 1: 1}[w]))), joint='curve')


def view(out, key):
    make, sg = VIEWS[key]; side = key in ('nearside', 'offside', 'nearside_kmb', 'offside_kmb'); span = S.LENGTH if side else S.WIDTH; ss = 3
    w, h = (int(round((v + 2 * MARGIN) * PX)) for v in (span, S.HEIGHT))
    im = Image.new('RGB', (w * ss, h * ss), PAPER); d = ImageDraw.Draw(im); p = PX * ss
    a0 = (lambda a: a if sg > 0 else span - a) if side else (lambda a: sg * a + span / 2)
    to = lambda a, z: ((a0(a) + MARGIN) * p, h * ss - (z + MARGIN) * p)
    d.line([(0, to(0, 0)[1]), (w * ss, to(0, 0)[1])], fill=FAINT, width=ss)
    draw(d, make(), p, to, ss)
    im = im.resize((w, h), Image.LANCZOS); d = ImageDraw.Draw(im)
    d.text((10, 8), f'Alexander Dennis Enviro500 MMC, 12 m - {key}', fill=INK)
    d.text((10, h - 20), f'{S.LENGTH:.2f} m long, {S.WIDTH:.2f} m wide, {S.HEIGHT:.2f} m high' if side else '100 px = 1 m', fill=INK)
    name = f'lines_{key}.png'; im.save(os.path.join(out, name))
    cx = (S.FRONT_X + MARGIN - w / PX / 2) if key == 'nearside' else (S.REAR_X - MARGIN + w / PX / 2) if side else 0
    return dict(file=name, w=w, h=h, width_m=w / PX, height_m=h / PX, center=[cx, 0, -MARGIN + h / PX / 2])


if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    info = {k: view(out, k) for k in VIEWS}; info.update(px_per_m=PX, margin_m=MARGIN)
    a, b, n, c, f, r = (Image.open(os.path.join(out, info[k]['file'])) for k in ('nearside', 'offside', 'nearside_kmb', 'offside_kmb', 'front', 'rear'))
    sheet = Image.new('RGB', (f.width + a.width, a.height * 4), PAPER)
    for i, (e, s) in enumerate(((f, a), (r, b), (None, n), (None, c))):
        e and sheet.paste(e, (0, i * a.height)); sheet.paste(s, (f.width, i * a.height))
    sheet.save(os.path.join(out, 'lines_sheet.png'))
    json.dump(info, open(os.path.join(out, 'lines.json'), 'w'), indent=1); print('ok', S.LENGTH, S.HEIGHT)
