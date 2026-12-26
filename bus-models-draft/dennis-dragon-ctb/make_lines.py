"""The line drawing (線稿) the grey model is built from: the nearside, offside, front and back drawn from ctbdragon_spec.py, 100 px to
the metre, for Blender's reference images, the alignment check, and laying over the flattened photographs.
Run: python make_lines.py <out_dir>"""
import json
import math
import os
import sys

from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ctbdragon_spec as S  # noqa: E402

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
    zs = [S.BUMPER['z'][0] + (S.HEIGHT - S.BUMPER['z'][0]) * i / 300 for i in range(301)]
    front = [(S.interp(S.FRONT_PROFILE, z), z) for z in zs]
    back = [(S.interp(S.REAR_PROFILE, z), z) for z in reversed(zs) if z >= S.skirt_z(S.REAR_D) - 0.01]
    foot = [(d, S.skirt_z(d)) for d in (S.REAR_D, S.TAIL_RISE[0])]
    for ax in reversed(S.AXLES):
        c, r = dd(ax), S.ARCH_RADIUS
        foot += [(c + r, S.skirt_z(c + r))] + [(c + r * math.cos(math.radians(a)), S.ARCH_Z + r * math.sin(math.radians(a))) for a in range(0, 181, 6)] + [(c - r, S.BODY_BOTTOM)]
    out.append((front + back + foot + [(S.FRONT_RISE[2], S.FRONT_RISE[3]), (S.FRONT_RISE[0], S.FRONT_RISE[1])], True, 3))
    for which, d, z0, z1 in S.SEAMS_V:
        if which * here >= 0:
            for ax in S.AXLES:
                if abs(d - dd(ax)) < S.ARCH_RADIUS and z0 < 1:
                    z0 = S.ARCH_Z + math.sqrt(S.ARCH_RADIUS ** 2 - (d - dd(ax)) ** 2)
            out.append(([(d, z0), (d, z1)], False, 1))
    gaps = lambda z: sorted([(dd(ax) - math.sqrt(S.ARCH_RADIUS ** 2 - (z - S.ARCH_Z) ** 2), dd(ax) + math.sqrt(S.ARCH_RADIUS ** 2 - (z - S.ARCH_Z) ** 2)) for ax in S.AXLES if z < S.ARCH_Z + S.ARCH_RADIUS]
                            + [(dd(b), dd(a)) for a, b in S.NEAR_DOORS if near and z < S.Z_DOOR_HEAD])
    for z, d0, d1 in [(z, a, b) for w, z, a, b in S.SEAMS_H if w * here >= 0] + [b[:3] for b in S.BEADS]:
        at = d0
        for a, b in gaps(z) + [(d1, d1)]:
            if min(a, d1) - at > 0.03:
                out.append(([(at, z), (min(a, d1), z)], False, 1))
            at = max(at, b)
    for w, z0, z1, d0, d1 in S.BARS:
        if w * here >= 0:
            dbox((d0, d1), (z0, z1))
    for b in S.UPPER_BAYS:
        box(b, S.Z_UPPER_SILL, S.Z_UPPER_HEAD)
    for b in (S.NEAR_LOWER if near else S.OFF_LOWER + [S.OFF_EXIT]):
        box(b, S.Z_LOWER_SILL, S.Z_LOWER_HEAD)
    dbox(S.INTAKE['d'], S.INTAKE['z'])
    dbox(S.SLOT[here]['d'], S.SLOT[here]['z'])
    (d0, d1), (z0, z1), c = S.ENGINE_SIDE['d'], S.ENGINE_SIDE['z'], S.ENGINE_SIDE['cut']
    out.append(([(d1, z0), (d0 + 1.5 * c, z0), (d0, z0 + c), (d0, z1), (d1, z1)], False, 2))
    i = S.SIDE_INDICATOR; dbox((i['d'] - i['w'] / 2, i['d'] + i['w'] / 2), (i['z'] - i['h'] / 2, i['z'] + i['h'] / 2), 0.03)
    if near:
        for b, leaves, rail in zip(S.NEAR_DOORS, S.DOOR_LEAVES, S.DOOR_RAILS):
            box(b, S.Z_DOOR_FOOT, S.Z_DOOR_HEAD, 0, 3)
            for l in leaves:
                dbox(l, (S.Z_DOOR_FOOT + 0.02, S.Z_DOOR_HEAD - 0.02), 0, 2)
                dbox((l[0] + 0.036, l[1] - 0.036), (S.Z_DOOR_FOOT + 0.15, S.Z_DOOR_HEAD - 0.075), 0.01, 1)
            dbox(rail, (2.316, 2.380), 0, 1)
        for d, z in S.DOOR_BOXES:
            dbox((d - 0.072, d + 0.072), (z - 0.075, z + 0.075), 0.012)
        n = S.SIDE_NUMBER; dbox(n['d'], n['z'], n['corner'])
    else:
        box(S.OFF_CAB, *S.CAB['z'], S.CAB_CORNER)
        out.append(([(dd(S.OFF_CAB[1]), S.CAB['bar']), (dd(S.OFF_CAB[0]), S.CAB['bar'])], False, 1))
        dbox(S.EMERGENCY['d'], S.EMERGENCY['z'], 0, 2)
        dbox(S.EQUIPMENT['d'], S.EQUIPMENT['z'])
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
        def screen(s, w=2):
            (h0, h1), (z0, z1) = s['half'], s['z']; c = s['corner'] * 0.6
            out.append(([(-h0 + c, z0), (h0 - c, z0), (h0 - c * .3, z0 + c * .3), (h0, z0 + c), (h1, z1 - c), (h1 - c * .3, z1 - c * .3), (h1 - c, z1), (0, s['peak']), (-h1 + c, z1), (-h1 + c * .3, z1 - c * .3), (-h1, z1 - c), (-h0, z0 + c), (-h0 + c * .3, z0 + c * .3)], True, w))
        for s in (S.SCREEN, S.UPPER_SCREEN):
            screen(s); line((0, s['z'][0]), (0, s['peak']), w=2)
        for z in S.UPPER_SCREEN['rails']:
            line((-1.06, z), (1.06, z))
        screen(S.SCREEN_RIM, 1)
        box(*S.DEST[:2], S.DEST[2:], 0.06, 1); box(*S.DEST_RIM[:2], S.DEST_RIM[2:], 0.08)
        line((-hw, S.Z_LIP), (hw, S.Z_LIP), w=2); line((-hw, S.Z_DASH), (hw, S.Z_DASH))
        for a, b in ((-hw, S.DEST_RIM[0]), (S.DEST_RIM[1], hw)):
            line((a, S.FRONT_BEADS[1]), (b, S.FRONT_BEADS[1]))
        line((-hw, S.FRONT_BEADS[0]), (hw, S.FRONT_BEADS[0]))
        h = S.HOOD; box(-h['y'], h['y'], h['z'], 0, 2)
        for z in S.GRILLE_TOP['z']:
            box(-S.GRILLE_TOP['y'], S.GRILLE_TOP['y'], z)
        g = S.GRILLE; (z0, z1), n = g['z'], g['rows']; box(-g['y'], g['y'], g['z'])
        for k in range(1, n):
            line((-g['y'], z0 + (z1 - z0) * k / n), (g['y'], z0 + (z1 - z0) * k / n), w=2)
        for sg in (-1, 1):
            for e, r in ((S.HEADLIGHTS, 0.03), (S.INDICATORS, 0.016), (S.FRONT_VENTS, 0.01)):
                box(sg * e['y'][0], sg * e['y'][1], e['z'], r)
            for e in (S.LAMP_PANEL, S.FOG_SLOTS):
                box(sg * e['y'][0], sg * e['y'][1], e['z'], 0.01, 1)
        box(*S.PLATE[:2], S.PLATE[2:]); box(*S.BUMPER_VENT[:2], S.BUMPER_VENT[2:], 0, 1)
        box(-hw, hw, S.BUMPER['z'], 0.02, 3)
        for a, b in S.WIPERS:
            line(a, b)
    else:
        w = S.REAR_UPPER_WINDOW; box(-w['y'], w['y'], w['z'], w['corner'])
        n = S.REAR_NUMBER; box(*n['y'], n['z'], 0.07); n = S.REAR_NUMBER_RIM; box(-n['y'], n['y'], n['z'], 0.05, 1)
        for z in S.REAR_LEDGES:
            line((-hw, z), (hw, z), w=2)
        p = S.REAR_PANEL; box(-p['y'], p['y'], p['z'], 0, 1)
        for p in (S.REAR_PLATE, S.REAR_PLATE_WELL):
            box(-p['y'], p['y'], p['z'], 0, 1)
        l = S.REAR_LOUVRES
        for sg in (-1, 1):
            line((sg * S.REAR_JOINT_Y, S.REAR_LEDGES[1]), (sg * S.REAR_JOINT_Y, S.REAR_LEDGES[0]))
            box(sg * l['y'][0], sg * l['y'][1], l['z'])
            for k in range(1, l['slats']):
                z = l['z'][0] + (l['z'][1] - l['z'][0]) * k / l['slats']; line((sg * (l['y'][0] + .03), z), (sg * (l['y'][1] - .03), z))
            for t in (S.TAIL_LIGHTS, S.UPPER_LIGHTS):
                box(sg * t['y'] - t['w'] / 2, sg * t['y'] + t['w'] / 2, t['z'], 0.02)
                for k in (1, 2):
                    z = t['z'][0] + (t['z'][1] - t['z'][0]) * k / 3; line((sg * t['y'] - t['w'] / 2, z), (sg * t['y'] + t['w'] / 2, z))
            for t in (S.TAIL_HOOD, S.TAIL_SHELF):
                box(sg * t['y'][0], sg * t['y'][1], t['z'], 0, 1)
        e = S.ENGINE_DOOR; box(-e['y'], e['y'], e['z']); line((-e['y'], e['split']), (e['y'], e['split']), w=2)
        box(*S.ENGINE_BADGE[:2], S.ENGINE_BADGE[2:], 0, 1)
        f = S.REAR_FILLER; box(f['y'] - f['w'] / 2, f['y'] + f['w'] / 2, f['z'], 0.01, 1)
        k = S.REAR_SOCKET; out.append((ring(k['y'], k['z'], k['r']), True, 1)); c = S.REAR_CATCH; box(*c['y'], c['z'], 0, 1)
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
    d.text((10, 8), f'Citybus 12 m Dennis Dragon / Duple Metsec - {key}', fill=INK)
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
