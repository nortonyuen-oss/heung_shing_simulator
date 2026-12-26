"""The line drawing (線稿) the grey model is built from: the nearside, offside, front and back drawn from condor_spec.py, 100 px to
the metre, for Blender's reference images, the alignment check, and laying over the flattened photographs.
Run: python make_lines.py <out_dir>"""
import json
import math
import os
import sys

from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import condor_spec as S  # noqa: E402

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


def side_lines(near=True):
    """[(points (d, z), closed, weight)] weight 3 outline, 2 openings, 1 joints"""
    out, here = [], 1 if near else -1
    dd = lambda x: S.LENGTH / 2 - x
    box = lambda b, z0, z1, r=0.0, w=2: out.append((rr(dd(b[1]), dd(b[0]), z0, z1, r), True, w))
    dbox = lambda d, z, r=0.0, w=2: out.append((rr(d[0], d[1], z[0], z[1], r), True, w))
    zs = [S.H(0.34) + (S.HEIGHT - S.H(0.34)) * i / 300 for i in range(301)]
    front = [(S.interp(S.FRONT_PROFILE, z), z) for z in zs]
    back = [(S.interp(S.REAR_PROFILE, z), z) for z in reversed(zs) if z >= S.skirt_z(S.REAR_D) - 0.01]
    foot = [(d, S.skirt_z(d)) for d in (S.D(11.20), S.D(9.55))]
    for ax in reversed(S.AXLES):
        c, r = dd(ax), S.ARCH_RADIUS
        foot += [(c + r, S.skirt_z(c + r))] + [(c + r * math.cos(math.radians(a)), S.ARCH_Z + r * math.sin(math.radians(a))) for a in range(0, 181, 6)] + [(c - r, S.BODY_BOTTOM)]
    out.append((front + back + foot + [(S.D(0.20), S.BODY_BOTTOM), (S.D(0.20), S.H(0.34))], True, 3))
    for which, d, z0, z1 in S.SEAMS_V:
        if which * here >= 0:
            for ax in S.AXLES:
                if abs(d - dd(ax)) < S.ARCH_RADIUS and z0 < 1:
                    z0 = S.ARCH_Z + math.sqrt(S.ARCH_RADIUS ** 2 - (d - dd(ax)) ** 2)
            out.append(([(d, z0), (d, z1)], False, 1))
    gaps = lambda z: sorted([(dd(ax) - math.sqrt(S.ARCH_RADIUS ** 2 - (z - S.ARCH_Z) ** 2), dd(ax) + math.sqrt(S.ARCH_RADIUS ** 2 - (z - S.ARCH_Z) ** 2)) for ax in S.AXLES if z < S.ARCH_Z + S.ARCH_RADIUS]
                            + [(dd(b), dd(a)) for a, b in S.NEAR_DOORS if near and z < S.Z_DOOR_HEAD])
    for z, d0, d1 in [(z, a, b) for w, z, a, b in S.SEAMS_H if w * here >= 0] + S.BEADS:
        at = d0
        for a, b in gaps(z) + [(d1, d1)]:
            if min(a, d1) - at > 0.03:
                out.append(([(at, z), (min(a, d1), z)], False, 1))
            at = max(at, b)
    for b in S.UPPER_BANDS:
        box(b, *S.Z_UPPER_BAND, 0.02, 1)
    for b in (S.NEAR_BANDS if near else S.OFF_BANDS):
        box(b, *S.Z_LOWER_BAND, 0.02, 1)
    for b in S.UPPER_BAYS:
        box(b, S.Z_UPPER_SILL, S.Z_UPPER_HEAD, S.WINDOW_CORNER)
        out.append(([(dd(b[1]) + 0.04, S.HOPPER['upper']), (dd(b[0]) - 0.04, S.HOPPER['upper'])], False, 1))
        m = dd(sum(b) / 2); out.append(([(m, S.HOPPER['upper']), (m, S.Z_UPPER_HEAD - 0.03)], False, 1))
    for b in (S.NEAR_LOWER if near else S.OFF_LOWER + [S.OFF_EXIT]):
        box(b, S.Z_LOWER_SILL, S.Z_LOWER_HEAD, S.WINDOW_CORNER)
        if b[1] - b[0] > 1:
            out.append(([(dd(b[1]) + 0.04, S.HOPPER['lower']), (dd(b[0]) - 0.04, S.HOPPER['lower'])], False, 1))
            m = dd(sum(b) / 2); out.append(([(m, S.HOPPER['lower']), (m, S.Z_LOWER_HEAD - 0.03)], False, 1))
    dbox(S.INTAKE['d'], S.INTAKE['z'])
    dbox(S.SLOT[here]['d'], S.SLOT[here]['z'])
    (d0, d1), (z0, z1), c = S.ENGINE_SIDE['d'], S.ENGINE_SIDE['z'], S.ENGINE_SIDE['cut']
    out.append(([(d1, z0), (d0 + 2 * c, z0), (d0, z0 + c), (d0, z1), (d1, z1)], False, 2))
    i = S.SIDE_INDICATOR; dbox((i['d'] - i['w'] / 2, i['d'] + i['w'] / 2), (i['z'] - i['h'] / 2, i['z'] + i['h'] / 2), 0.03)
    if near:
        for b, leaves, rail in zip(S.NEAR_DOORS, S.DOOR_LEAVES, S.DOOR_RAILS):
            box(b, S.Z_DOOR_FOOT, S.Z_DOOR_HEAD, 0, 3)
            for l in leaves:
                dbox(l, (S.Z_DOOR_FOOT + 0.02, S.Z_DOOR_HEAD - 0.02), 0, 2)
                dbox((l[0] + 0.045, l[1] - 0.045), (S.Z_DOOR_FOOT + S.DOOR_KICK, S.Z_DOOR_HEAD - 0.07), 0.02, 1)
            dbox(rail, S.H(2.345, 2.40), 0, 1)
        for d, z in S.DOOR_BUTTONS + [(S.FILLER['d'], S.FILLER['z'])]:
            out.append((ring(d, z, S.FILLER['r']), True, 2))
    else:
        box(S.OFF_CAB, *S.CAB['z'], S.WINDOW_CORNER)
        out.append(([(dd(S.OFF_CAB[1]), S.CAB['bar']), (dd(S.OFF_CAB[0]), S.CAB['bar'])], False, 1))
        dbox(S.EMERGENCY['d'], S.EMERGENCY['z'], 0.04, 1)
        dbox(S.EQUIPMENT['d'], S.EQUIPMENT['z']); dbox(S.EQUIPMENT_PLATE['d'], S.EQUIPMENT_PLATE['z'], 0, 1)
        dbox(S.ENGINE_VENT['d'], S.ENGINE_VENT['z'])
        for _, a, b, z0, z1 in S.HATCHES:
            dbox((a, b), (z0, z1), 0.02, 1)
    for ax in S.AXLES:
        for r, w in ((S.WHEEL_RADIUS, 3), (0.275, 1), (0.16, 1)):
            out.append((ring(dd(ax), S.WHEEL_RADIUS, r), True, w))
    return out


def outline_section():
    zs = [S.BODY_BOTTOM + (S.Z_CANTRAIL - S.BODY_BOTTOM) * i / 80 for i in range(81)]
    half = [(S.side_half_width(z), z) for z in zs]; w = half[-1][0]
    ys = [w * math.cos(math.pi * i / 120) for i in range(121)]
    return half + [(y, S.roof_z(y)) for y in ys] + [(-y, z) for y, z in reversed(half)]


def end_lines(front=True):
    """[(points (y, z), closed, weight)], y to the nearside"""
    out = [(outline_section(), True, 3)]
    box = lambda y0, y1, z, r=0.0, w=2: out.append((rr(y0, y1, z[0], z[1], r), True, w))
    line = lambda *p, w=1: out.append((list(p), False, w))
    hw = S.WIDTH / 2
    if front:
        for s in (S.SCREEN, S.UPPER_SCREEN):
            box(-s['half'], s['half'], s['z'], s['corner'])
            line((0, s['z'][0]), (0, s['z'][1]), w=2); line((-s['half'], s['rail']), (s['half'], s['rail']))
        u = S.UPPER_SCREEN; line((-u['half'], u['bar']), (u['half'], u['bar']))
        for sg in (-1, 1):
            line((sg * u['half'] / 2, u['bar']), (sg * u['half'] / 2, u['z'][1]))
        r = S.SCREEN_RIM; box(-r['half'], r['half'], r['z'], r['corner'], 1)
        box(*S.DEST[:2], S.DEST[2:], 0.07); box(*S.DEST_RIM[:2], S.DEST_RIM[2:], 0.09, 1)
        b = S.BROW_LINES
        for sg in (-1, 1):
            line((sg * b['y'], b['z'][1]), (sg * b['y'], b['z'][0] + .1), (sg * (b['y'] - .03), b['z'][0] + .03), (sg * (b['y'] - .1), b['z'][0]), (sg * 0.86, b['z'][0]))
        line((-hw, S.Z_LIP), (hw, S.Z_LIP), w=2); line((-hw, S.Z_DASH), (hw, S.Z_DASH))
        h = S.HOOD; box(-h['y'], h['y'], h['z'], 0, 2)
        box(*S.FRONT_VENT[:2], S.FRONT_VENT[2:])
        for g in (S.GRILLE, S.GRILLE_LOW):
            (z0, z1), n, m = g['z'], g['rows'], g['cols']; pz = (z1 - z0 + 0.03) / n; py = (2 * g['y'] + 0.02) / m
            for i in range(n):
                for k in range(m):
                    y = -g['y'] + k * py; box(y, y + py - 0.02, (z0 + i * pz, z0 + (i + 1) * pz - 0.03), 0, 1)
        l, i = S.HEADLIGHTS, S.INDICATORS
        for sg in (-1, 1):
            out.append((ring(sg * l['y'], l['z'], l['r']), True, 2))
            box(sg * i['y'] - i['w'] / 2, sg * i['y'] + i['w'] / 2, (i['z'] - i['h'] / 2, i['z'] + i['h'] / 2), 0.015)
            box(sg * S.FOG_SLOTS['y'][0], sg * S.FOG_SLOTS['y'][1], S.FOG_SLOTS['z'], 0, 1)
            for z in S.LAMP_PANEL:
                line((sg * h['y'], z), (sg * hw, z))
        box(*S.PLATE[:2], S.PLATE[2:]); box(*S.FLEET[:2], S.FLEET[2:], 0, 1)
        box(-hw, hw, S.BUMPER['z'], 0.02, 3)
        for a, b in S.WIPERS:
            line(a, b)
    else:
        w = S.REAR_UPPER_WINDOW; box(-w['y'], w['y'], w['z'], w['corner'])
        n = S.REAR_NUMBER; box(*n['y'], n['z'], 0.05); n = S.REAR_NUMBER_RIM; box(-n['y'], n['y'], n['z'], 0.05, 1)
        for z in S.REAR_LEDGES:
            line((-hw, z), (hw, z), w=2)
        p = S.REAR_PANEL; box(-p['y'], p['y'], p['z'], 0, 1)
        p = S.REAR_PLATE; box(-p['y'], p['y'], p['z'])
        l = S.REAR_LOUVRES
        for sg in (-1, 1):
            box(sg * l['y'][0], sg * l['y'][1], l['z'])
            for k in range(1, l['slats']):
                z = l['z'][0] + (l['z'][1] - l['z'][0]) * k / l['slats']; line((sg * (l['y'][0] + .03), z), (sg * (l['y'][1] - .03), z))
            t = S.TAIL_LIGHTS; box(sg * t['y'] - t['w'] / 2, sg * t['y'] + t['w'] / 2, t['z'], 0.02)
            for k in (1, 2):
                z = t['z'][0] + (t['z'][1] - t['z'][0]) * k / 3; line((sg * t['y'] - t['w'] / 2, z), (sg * t['y'] + t['w'] / 2, z))
            t = S.TAIL_RECESS; box(sg * t['y'][0], sg * t['y'][1], t['z'], 0.04, 1)
        e = S.ENGINE_DOOR; box(-e['y'], e['y'], e['z']); line((-e['y'], e['split']), (e['y'], e['split']), w=2)
        box(*S.ENGINE_BADGE[:2], S.ENGINE_BADGE[2:], 0, 1)
        r = S.REAR_LAMP; box(r['y'] - .08, r['y'] + .08, r['z'], 0, 1)
        f = S.REAR_FILLER; box(f['y'] - f['w'] / 2, f['y'] + f['w'] / 2, f['z'], 0.01, 1)
        box(-hw, hw, S.REAR_BUMPER['z'], 0.02, 3)
    return out


VIEWS = {'nearside': (lambda: side_lines(True), 1), 'offside': (lambda: side_lines(False), -1), 'front': (lambda: end_lines(True), 1), 'rear': (lambda: end_lines(False), -1)}


def draw(d, lines, px, to, weight=1.0, ink=INK, faint=FAINT):
    """`to` maps a line's (a, z) to pixels"""
    for pts, closed, w in sorted(lines, key=lambda l: l[2]):
        q = [to(*p) for p in pts]
        d.line(q + (q[:1] if closed else []), fill=faint if w == 1 else ink, width=max(1, int(round(weight * {3: 3, 2: 2, 1: 1}[w]))), joint='curve')


def view(out, key):
    make, sg = VIEWS[key]; side = key in ('nearside', 'offside'); span = S.LENGTH if side else S.WIDTH; ss = 3
    w, h = (int(round((v + 2 * MARGIN) * PX)) for v in (span, S.HEIGHT))
    im = Image.new('RGB', (w * ss, h * ss), PAPER); d = ImageDraw.Draw(im); p = PX * ss
    a0 = (lambda a: a if sg > 0 else span - a) if side else (lambda a: sg * a + span / 2)
    to = lambda a, z: ((a0(a) + MARGIN) * p, h * ss - (z + MARGIN) * p)
    d.line([(0, to(0, 0)[1]), (w * ss, to(0, 0)[1])], fill=FAINT, width=ss)
    draw(d, make(), p, to, ss)
    im = im.resize((w, h), Image.LANCZOS); d = ImageDraw.Draw(im)
    d.text((10, 8), f'Dennis Condor DA / Duple Metsec - {key}', fill=INK)
    d.text((10, h - 20), f'{S.LENGTH:.2f} m long, {S.WIDTH:.2f} m wide, {S.HEIGHT:.2f} m high' if side else '100 px = 1 m', fill=INK)
    name = f'lines_{key}.png'; im.save(os.path.join(out, name))
    cx = (S.FRONT_X + MARGIN - w / PX / 2) if key == 'nearside' else (S.REAR_X - MARGIN + w / PX / 2) if side else 0
    return dict(file=name, w=w, h=h, width_m=w / PX, height_m=h / PX, center=[cx, 0, -MARGIN + h / PX / 2])


if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    info = {k: view(out, k) for k in VIEWS}; info.update(px_per_m=PX, margin_m=MARGIN)
    a, b, f, r = (Image.open(os.path.join(out, info[k]['file'])) for k in ('nearside', 'offside', 'front', 'rear'))
    sheet = Image.new('RGB', (f.width + a.width, a.height * 2), PAPER)
    sheet.paste(f, (0, 0)); sheet.paste(a, (f.width, 0)); sheet.paste(r, (0, a.height)); sheet.paste(b, (f.width, a.height))
    sheet.save(os.path.join(out, 'lines_sheet.png'))
    json.dump(info, open(os.path.join(out, 'lines.json'), 'w'), indent=1); print('ok', S.LENGTH, S.HEIGHT)
