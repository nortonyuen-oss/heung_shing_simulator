"""The line drawing (線稿) the grey model is built from: the nearside, offside, front and back drawn from dragon_spec.py, 100 px to
the metre, for Blender's reference images, the alignment check, and laying over the flattened photographs.
Run: python make_lines.py <out_dir>"""
import json
import math
import os
import sys

from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import dragon_spec as S  # noqa: E402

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
    line = lambda *p, w=1: out.append((list(p), False, w))
    foot0 = S.BUMPER['z'][0]
    zs = [foot0 + (S.HEIGHT - foot0) * i / 300 for i in range(301)]
    front = [(S.interp(S.FRONT_PROFILE, z), z) for z in zs]
    back = [(S.interp(S.REAR_PROFILE, z), z) for z in reversed(zs) if z >= S.skirt_z(S.REAR_D) - 0.01]
    foot = [(d, S.skirt_z(d)) for d in (S.LENGTH, S.TAIL_RISE[0])]
    for ax in reversed(S.AXLES):
        c, r = dd(ax), S.ARCH_RADIUS
        foot += [(c + r, S.skirt_z(c + r))] + [(c + r * math.cos(math.radians(a)), S.ARCH_Z + r * math.sin(math.radians(a))) for a in range(0, 181, 6)] + [(c - r, S.skirt_z(c - r))]
    out.append((front + back + foot, True, 3))
    for which, d, z0, z1 in S.SEAMS_V:
        if which * here >= 0:
            for ax in S.AXLES:
                if abs(d - dd(ax)) < S.ARCH_RADIUS and z0 < 1:
                    z0 = S.ARCH_Z + math.sqrt(S.ARCH_RADIUS ** 2 - (d - dd(ax)) ** 2)
            line((d, z0), (d, z1))
    gaps = lambda z: sorted([(dd(ax) - math.sqrt(S.ARCH_RADIUS ** 2 - (z - S.ARCH_Z) ** 2), dd(ax) + math.sqrt(S.ARCH_RADIUS ** 2 - (z - S.ARCH_Z) ** 2)) for ax in S.AXLES if z < S.ARCH_Z + S.ARCH_RADIUS]
                            + [(dd(b), dd(a)) for a, b in S.NEAR_DOORS if near and z < S.Z_DOOR_HEAD])
    for z, d0, d1 in [(z, a, b) for w, z, a, b in S.SEAMS_H if w * here >= 0] + S.BEADS + [S.GUTTER]:
        at = d0
        for a, b in gaps(z) + [(d1, d1)]:
            if min(a, d1) - at > 0.03:
                line((at, z), (min(a, d1), z))
            at = max(at, b)
    for b in S.UPPER_BAYS:
        box(b, S.Z_UPPER_SILL, S.Z_UPPER_HEAD, S.WINDOW_CORNER); m = dd(sum(b) / 2); line((m, S.Z_UPPER_SILL + 0.03), (m, S.Z_UPPER_HEAD - 0.03))
    for b in (S.NEAR_LOWER if near else S.OFF_LOWER + S.OFF_SPLIT + [S.OFF_EXIT]):
        box(b, S.Z_LOWER_SILL, S.Z_LOWER_HEAD, S.WINDOW_CORNER)
        if b[1] - b[0] > 1:
            m = dd(sum(b) / 2); line((m, S.Z_LOWER_SILL + 0.03), (m, S.Z_LOWER_HEAD - 0.03))
        elif b in S.OFF_SPLIT:
            for z in S.SPLIT_RAILS:
                line((dd(b[1]) + 0.04, z), (dd(b[0]) - 0.04, z))
    for l in S.LOUVRES[here]:
        dbox(l['d'], l['z'], 0, 2 if l['dark'] else 1)
        for k in range(1, l['slats']):
            z = l['z'][0] + (l['z'][1] - l['z'][0]) * k / l['slats']; line((l['d'][0], z), (l['d'][1], z))
    for a, b in S.VENTS[here]:
        n = max(2, round((b - a) / S.VENT_PITCH))
        for k in range(n):
            d = a + (b - a) * (k + 0.5) / n; line((d + 0.016 * here, S.VENT_Z[0]), (d - 0.016 * here, S.VENT_Z[1]))
    i = S.SIDE_INDICATOR; dbox((i['d'] - i['w'] / 2, i['d'] + i['w'] / 2), (i['z'] - i['h'] / 2, i['z'] + i['h'] / 2), 0.02)
    b = S.BRIGHT_STEP; dbox(b['d'], (b['z'] - .02, b['z'] + .02), 0.018, 1)
    for which, d, z in S.VENT_LAMPS:
        if which == here:
            out.append((ring(d, z, 0.022), True, 1))
    if near:
        for b, leaves, rail in zip(S.NEAR_DOORS, S.DOOR_LEAVES, S.DOOR_RAILS):
            box(b, S.Z_DOOR_FOOT, S.Z_DOOR_HEAD, 0, 3)
            for l in leaves:
                dbox(l, (S.Z_DOOR_FOOT + 0.02, S.Z_DOOR_HEAD - 0.02), 0, 2)
                dbox((l[0] + 0.045, l[1] - 0.045), (S.Z_DOOR_FOOT + S.DOOR_KICK, S.Z_DOOR_HEAD - 0.07), 0.02, 1)
            dbox(rail, S.Z_DOOR_RAIL, 0, 1)
        for d, z in S.DOOR_BUTTONS:
            out.append(([(d + 0.078 * math.cos(t * math.pi / 20), z + 0.09 * math.sin(t * math.pi / 20)) for t in range(40)], True, 2))
        n = S.SIDE_NUMBER; dbox(n['d'], n['z'], n['corner'])
    else:
        box(S.OFF_CAB, *S.CAB['z'], S.WINDOW_CORNER)
        line((dd(S.OFF_CAB[1]), S.CAB['bar']), (dd(S.OFF_CAB[0]), S.CAB['bar'])); line((S.CAB['upright'], S.CAB['bar']), (S.CAB['upright'], S.CAB['z'][1]))
        dbox(S.EMERGENCY['d'], S.EMERGENCY['z'], 0.02, 1); g = S.EMERGENCY_GUTTER; line((g['d'][0], g['z']), (g['d'][1], g['z']), w=2)
        dbox(S.LOCK['d'], S.LOCK['z']); dbox(S.EXIT_HANDLE['d'], S.EXIT_HANDLE['z'], 0, 1)
        out.append((ring(S.FILLER['d'], S.FILLER['z'], S.FILLER['r']), True, 2))
        for _, a, b, z0, z1 in S.HATCHES:
            dbox((a, b), (z0, z1), 0.02, 1)
    for ax in S.AXLES:
        for r, w in ((S.WHEEL_RADIUS, 3), (0.275, 1), (0.16, 1)):
            out.append((ring(dd(ax), S.WHEEL_RADIUS, r), True, w))
    return out


def outline_section(front=False):
    zs = [S.BODY_BOTTOM + (S.Z_CANTRAIL - S.BODY_BOTTOM) * i / 80 for i in range(81)]
    half = [(S.side_half_width(z), z) for z in zs]; w = half[-1][0]
    ys = [w * math.cos(math.pi * i / 120) for i in range(121)]
    return half + [(y, S.roof_z(y)) for y in ys] + [(-y, z) for y, z in reversed(half)]


def screen_outline(s, inset=0.0):
    """the upper screen: a square with its head raised to a peak in the middle"""
    h, (z0, z1), r = s['half'] - inset, s['z'], s['corner']
    out = rr(-h, h, z0 + inset, z1 - inset, r - inset)
    return [(y, z + (s['peak'] - s['z'][1]) * (1 - abs(y) / s['half']) if z > (z0 + z1) / 2 else z) for y, z in out[:14] + [(0.0, z1 - inset)] + out[14:]]


def end_lines(front=True):
    """[(points (y, z), closed, weight)], y to the nearside"""
    out = []
    box = lambda y0, y1, z, r=0.0, w=2: out.append((rr(y0, y1, z[0], z[1], r), True, w))
    line = lambda *p, w=1: out.append((list(p), False, w))
    hw = S.WIDTH / 2
    if front:
        s = S.SCREEN; box(-s['half'], s['half'], s['z'], s['corner']); line((0, s['z'][0]), (0, s['z'][1]), w=2)
        line((-s['half'], s['rail']), (0, s['rail'])); line((0, s['bar']), (s['half'], s['bar']))
        u = S.UPPER_SCREEN; out.append((screen_outline(u), True, 2)); line((0, u['z'][0]), (0, u['peak']), w=2)
        line((-u['half'], u['bar'][0]), (0, u['bar'][1]), (u['half'], u['bar'][0]))
        for sg in (-1, 1):
            for y in u['lights']:
                t = 1 - y / u['half']; line((sg * y, u['bar'][0] + (u['bar'][1] - u['bar'][0]) * t), (sg * y, u['z'][1] + (u['peak'] - u['z'][1]) * t))
        r = S.SCREEN_RIM; box(-r['half'], r['half'], r['z'], r['corner'], 1)
        box(*S.DEST[:2], S.DEST[2:], 0.05); box(*S.DEST_RIM[:2], S.DEST_RIM[2:], 0.07, 1)
        for z, w in ((S.Z_LIP, 2), (S.Z_BROW_LINES[0], 1), (S.Z_BROW_LINES[1], 1), (S.Z_DASH, 2), (S.Z_DASH_BEAD, 1)):
            line((-hw, z), (hw, z), w=w)
        h = S.HOOD; box(-h['y'], h['y'], h['z']); p = S.PANEL_SIDE; box(-p, p, S.LAMP_PANEL)
        for a, b in S.FRONT_LOUVRES['y']:
            for z in S.FRONT_LOUVRES['z']:
                box(a, b, (z - S.FRONT_LOUVRES['h'] / 2, z + S.FRONT_LOUVRES['h'] / 2), 0, 1)
        g = S.GRILLE
        for z in g['bars']:
            line((-g['y'], z), (g['y'], z))
        g = S.GRILLE_SLOT; box(-g['y'], g['y'], g['z'], 0.01, 1)
        for sg in (-1, 1):
            for l in (S.HEADLIGHTS, S.INDICATORS):
                box(sg * l['y'] - l['w'] / 2, sg * l['y'] + l['w'] / 2, l['z'], 0.01)
            i = S.INDICATORS; m = sum(i['z']) / 2; line((sg * i['y'] - i['w'] / 2, m), (sg * i['y'] + i['w'] / 2, m))
            out.append((ring(sg * S.BUMPER_HOLES[0], S.BUMPER_HOLES[1], 0.018), True, 1))
        box(*S.PLATE[:2], S.PLATE[2:]); box(-hw, hw, S.BUMPER['z'], 0.02, 3)
        for a, b in S.WIPERS:
            line(a, b)
        out = [([(y * S.taper(0.0, z), z) for y, z in pts], c, w) for pts, c, w in out]
    else:
        w = S.REAR_UPPER_WINDOW; box(-w['y'], w['y'], w['z'], w['corner']); w = S.REAR_LOWER_WINDOW; box(-w['y'], w['y'], w['z'], w['corner'])
        for b in (S.REAR_NUMBER, S.REAR_VENT):
            box(*b['y'], b['z'], b['corner'])
        box(*S.REAR_HATCH['y'], S.REAR_HATCH['z'], 0.04, 1); box(*S.REAR_SOCKET['y'], S.REAR_SOCKET['z'], 0.01, 1)
        for z in (S.BEADS[0][0], S.REAR_LEDGE):
            line((-hw, z), (hw, z), w=2)
        for sg in (-1, 1):
            for b in (S.REAR_TOP_LAMPS, S.TAIL_LIGHTS):
                box(sg * b['y'][0], sg * b['y'][1], b['z'], 0.012)
            line((sg * S.REAR_JOINT_Y, S.REAR_BUMPER['z'][1]), (sg * S.REAR_JOINT_Y, S.REAR_LEDGE))
        e = S.ENGINE_DOOR; box(-e['y'], e['y'], e['z']); line((-e['y'], e['split']), (e['y'], e['split']), w=2)
        for a, b in S.ENGINE_LOUVRES['y']:
            box(a, b, S.ENGINE_LOUVRES['z'], 0, 1)
        out.append((ring(*S.ENGINE_HANDLE, 0.035), True, 1)); box(-hw, hw, S.REAR_BUMPER['z'], 0.02, 3)
    return [(outline_section(), True, 3)] + out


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
    d.text((10, 8), f'Dennis Dragon S3N / Duple Metsec - {key}', fill=INK)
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
