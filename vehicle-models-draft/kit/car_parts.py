"""What cars and vans share, on top of vehicle_kit: bodies whose ends round off in plan, spoked and pressed wheels,
mirrors, wipers, seats, plates, the grey model's materials and the ten views."""
import math, os, sys

import vehicle_kit as K
from vehicle_kit import Surf, Vector, bmesh, bpy, box, patch, ribbon, rounded, split, sweep

SIDES = ((1, 'N'), (-1, 'O'))


def smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def outline(xf, xr, half, front, rear, taper=lambda x: 0.0, n=26, sides=84):
    """half a car's outline seen from above, nose centre -> nearside -> tail centre. Each end is a superellipse
    (depth, p across, q along): how far back the end reaches before the side begins, and how square it is."""
    (df, pf, qf), (dr, pr, qr) = front, rear
    pts, s0, s1 = [], xf - df, xr + dr
    for k in range(n):
        a = math.pi / 2 * k / n
        y, c = math.sin(a) ** (2 / pf), max(0.0, math.cos(a)) ** (2 / qf)
        x = s0 + df * c
        pts.append((x, (half - taper(x)) * y))
    for k in range(sides):
        x = s0 + (s1 - s0) * k / sides
        pts.append((x, half - taper(x)))
    for k in range(n + 1):
        a = math.pi / 2 * (1 - k / n)
        y, c = max(0.0, math.sin(a)) ** (2 / pr), max(0.0, math.cos(a)) ** (2 / qr)
        x = s1 - dr * c
        pts.append((x, (half - taper(x)) * y))
    return pts


def lower_body(heights, z0, z1, z_nose, half, nose, tail, belt, front, rear, narrow, crown=0.075):
    """the body up to its belt. heights: the rows below z0; above it they climb to belt(x), and end in a rounded shoulder
    along the bonnet. z_nose: where the top row meets the nose, whose belt lies lower than the sides'."""
    rows = [[(x, y, z) for x, y in outline(nose(z), tail(z), half(z), front, rear, narrow)] for z in heights]
    for t in (0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.88, 0.94, 1.0):
        zs, zf = z0 + (z1 - z0) * t, z0 + (z_nose - z0) * t
        rows.append([(x, y, z0 + (belt(x) - z0) * t) for x, y in outline(nose(zf), tail(zs), half(zs), front, rear, narrow)])
    base = rows[-1]
    for inset, up in ((0.010, 0.010), (0.028, 0.020), (0.055, 0.028), (0.090, 0.034)):
        row = []
        for x, y, z in base:
            k = smooth(0.95, 1.30, x)
            row.append((x - inset * k * 0.9 * smooth(1.7, 2.3, x), max(0.0, y - inset * k * smooth(0.0, 0.3, y)), z + up * k))
        rows.append(row)
    return K.loft(rows, lambda x, y, yi: crown * smooth(0.9, 1.6, x) * ((yi / 0.8) ** 2 - (y / 0.8) ** 2))


def cabin(belt, gutter, half, screen_x, back_x, taper, crown=0.040, across=0.54):
    """the glasshouse, s 0 at the belt to 1 at the gutter, and the roof rounded over it."""
    rows = []
    foot = lambda x: belt(x) - 0.035 * smooth(0.9, 1.3, x)
    for s, inset, up in [(k / 14, 0, 0) for k in range(15)] + [(1, 0.006, 0.013), (1, 0.018, 0.025), (1, 0.038, 0.035), (1, 0.066, 0.043), (1, 0.100, 0.049)]:
        pts = outline(screen_x(s) - inset * 1.5, back_x(s) + inset * 0.6, half(s) - inset, (0.50 - 0.06 * s, 3.6, 2.6), (0.45, 3.3, 3.0), lambda x: taper(x, s))
        rows.append([(x, y, foot(x) + s * (gutter(x) - foot(x)) + up) for x, y in pts])
    return K.loft(rows, lambda x, y, yi: crown * ((yi / across) ** 2 - (y / across) ** 2))


def spoiler(gh, M, C, half, x0, x1, sweep_back, drop, lamp=0.115, thick=0.030, deep_end=0.020):
    """the roof's own line carried on behind the rear screen, its ends turned down the pillars."""
    bm, rows, n = bmesh.new(), [], 28
    for k in range(n + 1):
        y = -half + 2 * half * k / n
        e = abs(y) / half
        xa = x0 + 0.03 * e ** 3
        top = gh.hit(xa, y * 0.90, 'top', 1)
        if top is None: raise ValueError('the spoiler starts behind the roof')
        zt = top.z - drop * e ** 5
        xb = x1 + sweep_back * e ** 2.6
        zb, th = zt - 0.026 - 0.004 * (1 - e), thick + deep_end * e ** 4
        rows.append([bm.verts.new(p) for p in ((xa + 0.02, y, zt + 0.002), ((xa + xb) / 2, y, zt + 0.001), (xb + 0.012, y, zb + 0.012), (xb, y, zb), (xb + 0.010, y, zb - th * 0.55), ((xa + xb) / 2 - 0.01, y, zb - th * 0.55), (xa - 0.02, y, zt - 0.075))])
        if k == n // 2: mid = (xb, zb)
    m = len(rows[0])
    for a, b in zip(rows, rows[1:]):
        for k in range(m): bm.faces.new((a[k], b[k], b[(k + 1) % m], a[(k + 1) % m]))
    bm.faces.new(rows[0]); bm.faces.new(rows[-1][::-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    K.finish(bm, 'Spoiler', M['paint'], C).data.set_sharp_from_angle(angle=math.radians(40))
    K.solid('Stop lamp', (0.010, lamp * 2, 0.012), (mid[0] + 0.002, 0, mid[1] + 0.002), M['tail'], C, bevel=0.003)


def honda(s, y, z, sign, h, M, C, name, lift):
    """the H in its frame."""
    fr = rounded([(y - h * 0.50, z - h * 0.42), (y + h * 0.50, z - h * 0.42), (y + h * 0.60, z + h * 0.42), (y - h * 0.60, z + h * 0.42)], h * 0.16)
    ribbon(s, fr, 'end', sign, h * 0.075, M['bright'], C, name, lift=lift, closed=True, step=0.01)
    for q in (-1, 1):
        ribbon(s, [(y + q * h * 0.20, z - h * 0.40), (y + q * h * 0.32, z + h * 0.40)], 'end', sign, h * 0.13, M['bright'], C, f'{name} H {q}', lift=lift, step=0.01)
    ribbon(s, [(y - h * 0.24, z - h * 0.02), (y + h * 0.24, z - h * 0.02)], 'end', sign, h * 0.12, M['bright'], C, f'{name} bar', lift=lift, step=0.01)


def ring(cx, cz, rx, rz, n=28):
    return [(cx + rx * math.cos(2 * math.pi * k / n), cz + rz * math.sin(2 * math.pi * k / n)) for k in range(n)]


def arch(cx, r, z, n=32):
    return [(cx + r * math.cos(math.pi * k / n), z + r * math.sin(math.pi * k / n)) for k in range(n + 1)]


def cut_arches(bm, axles, r, z):
    for cx in axles:
        for sg in (1, -1):
            hole = arch(cx, r, z) + [(cx - r, 0.05), (cx + r, 0.05)]
            bmesh.ops.delete(bm, geom=split(bm, hole, 'side', sg), context='FACES')


def clad(bm, surf, bands, mat, coll, out=0.007):
    """the unpainted lower body: everything under a level given for each stretch (x0, x1, z), standing a little proud."""
    for x in {x for x0, x1, z in bands for x in (x0, x1) if abs(x) < 9}:
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(x, 0, 0), plane_no=(1, 0, 0))
    for x0, x1, z in bands:
        near = [f for f in bm.faces if x0 <= f.calc_center_median().x < x1]
        geom = near + list({e for f in near for e in f.edges}) + list({v for f in near for v in f.verts})
        bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(0, 0, z), plane_no=(0, 0, 1))
    low = lambda f: any(x0 <= f.calc_center_median().x < x1 and f.calc_center_median().z < z for x0, x1, z in bands)
    lower = bm.copy()
    bmesh.ops.delete(lower, geom=[f for f in lower.faces if not low(f)], context='FACES')
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if low(f)], context='FACES')
    move = {v: surf.normal(v.co) for v in lower.verts}
    for v, n in move.items(): v.co += n * out
    K.finish(lower, 'Cladding', mat, coll, surf)


def under_line(bm, surf, line, mat, coll, name):
    """a second colour under a line drawn along the sides, [(x, z)] from the nose back: its faces, cut out of the body."""
    for x, _ in line[1:-1]:
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(x, 0, 0), plane_no=(1, 0, 0))
    low = set()
    for (x0, z0), (x1, z1) in zip(line, line[1:]):
        near = [f for f in bm.faces if x1 <= f.calc_center_median().x < x0]
        geom = near + list({e for f in near for e in f.edges}) + list({v for f in near for v in f.verts})
        slope = (z1 - z0) / (x1 - x0)
        bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(x0, 0, z0), plane_no=(-slope, 0, 1))
        low |= {f for f in bm.faces if x1 <= f.calc_center_median().x < x0 and f.calc_center_median().z < z0 + slope * (f.calc_center_median().x - x0)}
    for f in bm.faces: f.tag = f in low
    lower = bm.copy()
    bmesh.ops.delete(lower, geom=[f for f in lower.faces if not f.tag], context='FACES')
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.tag], context='FACES')
    K.finish(lower, name, mat, coll, surf)


def cut(bm, poly, view, sign, where=None):
    bmesh.ops.delete(bm, geom=split(bm, poly, view, sign, where), context='FACES')


def lining(bm, surf, mat, coll, depth=0.022):
    inner = bm.copy()
    for v, n in {v: surf.normal(v.co) for v in inner.verts}.items():
        v.co -= n * depth
    K.finish(inner, 'Lining', mat, coll, surf, flip=True)


# ── wheels ──
def spokes(shapes, centre, sign, y0, y1, thick, mat, coll, name):
    """flat bars in the wheel's plane: each shape a closed outline [(radius, angle in degrees)]; the face dishes in
    from y1 at the rim to y0 at the hub."""
    bm = bmesh.new()
    reach = max(r for s in shapes for r, _ in s)
    for s in shapes:
        rows = []
        for back in (0, thick):
            row = []
            for r, a in s:
                a = math.radians(a)
                y = y0 + (y1 - y0) * (r / reach) ** 2 - back
                row.append(bm.verts.new((centre[0] + r * math.cos(a), centre[1] + sign * y, centre[2] + r * math.sin(a))))
            rows.append(row)
        bm.faces.new(rows[0])
        n = len(s)
        for k in range(n):
            bm.faces.new((rows[0][k], rows[0][(k + 1) % n], rows[1][(k + 1) % n], rows[1][k]))
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return K.finish(bm, name, mat, coll, smooth=False)


def bar(r0, a0, w0, r1, a1, w1, bend=0.0, n=6):
    """one bar's outline from (r0, a0) to (r1, a1), its widths in metres; bend swings the middle, in degrees."""
    L, R = [], []
    for k in range(n + 1):
        t = k / n
        r, a, w = r0 + (r1 - r0) * t, a0 + (a1 - a0) * t + bend * math.sin(math.pi * t), w0 + (w1 - w0) * t
        d = math.degrees(math.asin(min(0.99, w / 2 / r)))
        L.append((r, a - d)); R.append((r, a + d))
    return L + R[::-1]


def wheel(nm, c, sg, sn, M, C, R, W, rim_r, shapes=None, hub=0.062, dish=0.045, well=0.36, steel=False, face='wheel', rim=None, floor=0.21):
    """tyre, rim, spokes, brake disc and the well round them. c: the hub at the tyre's outer face."""
    t = R - rim_r
    K.lathe([(rim_r - 0.004, 0.006), (rim_r + 0.006, 0.010), (rim_r + t * 0.35, 0.008), (R - 0.022, 0.0), (R - 0.006, -0.016), (R, -0.040), (R, -W + 0.036),
             (R - 0.006, -W + 0.014), (rim_r + t * 0.4, -W - 0.004), (rim_r - 0.01, -W + 0.004)], c, sg, M['tyre'], C, f'Tyre {nm} {sn}')
    for k in range(3):
        K.lathe([(R + 0.0005, -0.065 - k * W * 0.22), (R + 0.0005, -0.073 - k * W * 0.22)], c, sg, M['dark'], C, f'Tyre groove {nm} {sn} {k}')
    if steel:
        rr = rim_r / 0.196
        prof = [(0.0, -0.010), (0.030, -0.010), (0.036, -0.018), (0.052, -0.024), (0.062, -0.038), (0.095, -0.042), (0.120, -0.028), (0.146, -0.022), (0.160, -0.034), (0.172, -0.038),
                (0.180, -0.014), (0.186, 0.006), (0.193, 0.012), (0.196, 0.006), (0.192, -0.03)]
        K.lathe([(r * rr, y) for r, y in prof], c, sg, M[face], C, f'Rim {nm} {sn}')
        for k in range(12):
            a = math.radians(15 + 30 * k)
            K.lathe([(0.0, 0.0), (0.0125 * rr, 0.0), (0.0125 * rr, -0.006)], (c[0] + 0.133 * rr * math.cos(a), c[1] - sg * 0.0225, c[2] + 0.133 * rr * math.sin(a)), sg, M['dark'], C, f'Rim hole {nm} {sn} {k}', 14)
        for k in range(6):
            a = math.radians(90 + 60 * k)
            K.lathe([(0.0, 0.012), (0.009, 0.012), (0.010, 0.0)], (c[0] + 0.078 * rr * math.cos(a), c[1] - sg * 0.041, c[2] + 0.078 * rr * math.sin(a)), sg, M[face], C, f'Wheel nut {nm} {sn} {k}', 8)
    else:
        K.lathe([(rim_r - 0.020, -0.014), (rim_r - 0.012, 0.0), (rim_r - 0.002, 0.007), (rim_r + 0.003, 0.002), (rim_r - 0.004, -0.012), (rim_r - 0.022, -0.05), (rim_r - 0.030, -W + 0.02)], c, sg, M[rim or face], C, f'Rim {nm} {sn}')
        spokes(shapes, (c[0], c[1], c[2]), sg, -dish, -0.012, 0.030, M[face], C, f'Spokes {nm} {sn}')
        K.lathe([(0.0, -dish + 0.010), (hub * 0.45, -dish + 0.010), (hub * 0.52, -dish + 0.004), (hub * 0.95, -dish + 0.003), (hub, -dish - 0.02)], c, sg, M[face], C, f'Hub {nm} {sn}', 32)
        for k in range(5):
            a = math.radians(90 + 72 * k)
            K.lathe([(0.0, 0.0), (0.0085, 0.0), (0.0085, -0.004)], (c[0] + hub * 0.76 * math.cos(a), c[1] - sg * (dish - 0.0052), c[2] + hub * 0.76 * math.sin(a)), sg, M['dark'], C, f'Wheel nut {nm} {sn} {k}', 10)
        K.lathe([(0.0, -0.085), (rim_r * 0.68, -0.085), (rim_r * 0.68, -0.105)], c, sg, M['steel'], C, f'Brake disc {nm} {sn}', 40)
        K.lathe([(0.0, -0.13), (rim_r - 0.03, -0.13)], c, sg, M['dark'], C, f'Wheel back {nm} {sn}', 40)
    w = K.lathe([(0.0, -0.36), (well, -0.36), (well, 0.012)], (c[0], c[1], c[2]), sg, M['dark'], C, f'Wheel well {nm} {sn}', 48)
    wm = bmesh.new(); wm.from_mesh(w.data)
    bmesh.ops.bisect_plane(wm, geom=wm.verts[:] + wm.edges[:] + wm.faces[:], plane_co=(0, 0, floor), plane_no=(0, 0, -1), clear_outer=True)
    wm.to_mesh(w.data); wm.free()


# ── pieces on the outside ──
def egg(name, size, centre, mat, coll, rot=(0, 0, 0), square=2.6, steps=28):
    """a rounded shell: a superellipsoid."""
    from mathutils import Euler, Matrix
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=steps, v_segments=steps // 2, radius=1)
    e = 2 / square
    f = lambda v: math.copysign(abs(v) ** e, v)
    for v in bm.verts:
        lat = math.asin(max(-1, min(1, v.co.z))); lon = math.atan2(v.co.y, v.co.x)
        v.co = Vector((f(math.cos(lat)) * f(math.cos(lon)) * size[0] / 2, f(math.cos(lat)) * f(math.sin(lon)) * size[1] / 2, f(math.sin(lat)) * size[2] / 2))
    bm.transform(Matrix.Translation(centre) @ Euler(rot).to_matrix().to_4x4())
    bm.normal_update()
    return K.finish(bm, name, mat, coll)


def mirror(q, sg, sn, size, M, C, foot='black', shell='paint', out=0.13, up=0.06, turn=-10, back=0.0):
    """a door mirror from the point q where its foot leaves the body: size (deep, wide, tall)."""
    c = q + Vector((back, sg * out, up))
    K.tube([q + Vector((0.01, -sg * 0.02, 0.0)), q + Vector((0.0, sg * out * 0.42, up * 0.35)), c + Vector((0.01, -sg * size[1] * 0.15, -size[2] * 0.30))], 0.024, M[foot], C, f'Mirror arm {sn}')
    egg(f'Mirror {sn}', size, c, M[shell], C, rot=(0, 0, sg * math.radians(turn)), square=2.9)
    r = math.radians(turn) * sg
    d = Vector((-math.cos(r), -math.sin(r), 0))
    egg(f'Mirror surround {sn}', (0.03, size[1] * 0.93, size[2] * 0.90), c + d * (size[0] * 0.42), M['black'], C, rot=(0, 0, r), square=3.4)
    egg(f'Mirror glass {sn}', (0.03, size[1] * 0.84, size[2] * 0.78), c + d * (size[0] * 0.42 + 0.004), M['mirror_glass'], C, rot=(0, 0, r), square=3.6)


def handle(body, x, z, sg, sn, i, M, C, mat='paint', long=0.19):
    patch(body, ring(x, z, long * 0.36, 0.033, 24), 'side', sg, M['cup'], C, f'Handle cup {i} {sn}', lift=0.0015)
    qs = [body.hit(x + long * t, z + 0.004 - 0.010 * abs(t * 2) ** 2, 'side', sg) for t in (-0.5, -0.42, -0.25, 0, 0.25, 0.42, 0.5)]
    out = [0.004, 0.016, 0.027, 0.031, 0.027, 0.016, 0.004]
    K.sweep([q + body.normal(q) * o for q, o in zip(qs, out)], [(0.006 * math.cos(a), 0.0145 * math.sin(a)) for a in (2 * math.pi * k / 10 for k in range(10))], M[mat], C, f'Handle {i} {sn}')


def wiper(gh, y0, y1, z0, z1, M, C, i, view='end', sign=1, base=None):
    pts = [gh.hit(y0 + (y1 - y0) * k / 10, z0 + (z1 - z0) * k / 10, view, sign) for k in range(11)]
    pts = [p + gh.normal(p) * 0.013 for p in pts if p]
    if len(pts) < 3: print('NO WIPER', i); return
    K.tube(pts, 0.0055, M['black'], C, f'Wiper blade {i}', 6)
    b = gh.hit(*(base or (y0, z0 - 0.02)), view, sign)
    if b: K.tube([b + gh.normal(b) * 0.012, pts[len(pts) // 2] + gh.normal(pts[len(pts) // 2]) * 0.010], 0.007, M['black'], C, f'Wiper arm {i}', 6)


def plate(name, centre, sign, M, C, number, tall=False, lean=0.0, size=None):
    """a registration plate, white in front, yellow behind: one line 520 x 112, or two 300 x 210 (the grey model: blank)."""
    from mathutils import Euler
    w, h = size or ((0.300, 0.210) if tall else (0.420, 0.112))
    c = Vector(centre)
    K.solid(f'{name} plate', (0.007, w, h), c, M['plate_front' if sign == 1 else 'plate_rear'], C, bevel=0.002, rot=(0, lean, 0))
    if not number: return
    up = Euler((0, lean, 0)).to_matrix() @ Vector((0, 0, 1)); out = Euler((0, lean, 0)).to_matrix() @ Vector((sign, 0, 0))
    lines = number.split() if tall else [number]
    for k, t in enumerate(lines):
        z = (0.047 - 0.094 * k) if tall else 0
        K.letters(t, 'plate', 0.080 if tall else min(0.100, h * 0.72), K.on_plane(c + out * 0.0045 + up * z, (0, sign, 0), up), M['black_ink'], C, f'{name} plate no {k}', width=min(w * 0.88, len(t) * 0.056))


def mesh(body, poly, M, C, name, step, lift=0.006):
    """slanted bars both ways inside a convex outline."""
    def inside(p, q):
        t0, t1 = 0.0, 1.0
        n = len(poly); area = sum(poly[k][0] * poly[(k + 1) % n][1] - poly[(k + 1) % n][0] * poly[k][1] for k in range(n))
        for k in range(n):
            (ax, ay), (bx, by) = poly[k], poly[(k + 1) % n]
            f = lambda c: ((bx - ax) * (c[1] - ay) - (by - ay) * (c[0] - ax)) * (1 if area > 0 else -1)
            a, b = f(p), f(q)
            if a < 0 and b < 0: return None
            if a < 0: t0 = max(t0, a / (a - b))
            elif b < 0: t1 = min(t1, a / (a - b))
        at = lambda t: (p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t)
        return [at(t0), at(t1)] if t1 - t0 > 0.04 else None
    z0, z1 = min(z for _, z in poly), max(z for _, z in poly)
    for way in (1, -1):
        for k in range(-30, 31):
            seg = inside((k * step - way * (z1 - z0) * 0.9, z0), (k * step + way * (z1 - z0) * 0.9, z1))
            if seg: ribbon(body, seg, 'end', 1, 0.005, M['black'], C, f'{name} {way} {k}', lift=lift)


def seat(name, x, y, z, w, M, C, tall=0.60, lean=-14, rest=True, deep=0.50):
    r = math.radians
    K.solid(name + ' cushion', (deep, w, 0.15), (x + 0.24, y, z), M['seat'], C, bevel=0.05)
    K.solid(name + ' back', (0.13, w * 0.96, tall), (x - 0.06, y, z + tall / 2 + 0.02), M['seat'], C, bevel=0.05, rot=(0, r(lean), 0))
    if rest:
        for k in ((0,) if w < 0.7 else (-w * 0.27, w * 0.27)):
            K.solid(f'{name} headrest {k:.1f}', (0.09, 0.27, 0.17), (x - 0.06 + math.sin(r(lean)) * (tall / 2 + 0.11), y + k, z + tall + 0.12), M['seat'], C, bevel=0.04, rot=(0, r(lean), 0))


def steering(c, M, C, tilt=62, r=0.185):
    c, t = Vector(c), math.radians(tilt)
    P = lambda a, s: c + Vector((-s * math.sin(a) * math.cos(t), s * math.cos(a), s * math.sin(a) * math.sin(t)))
    sec = [(0.013 * math.cos(2 * math.pi * k / 8), 0.013 * math.sin(2 * math.pi * k / 8)) for k in range(8)]
    sweep([P(2 * math.pi * k / 32, r) for k in range(32)], sec, M['black'], C, 'Steering wheel', closed=True)
    K.tube([c, c + Vector((0.28, 0, -0.14))], 0.03, M['black'], C, 'Steering column')
    for a in (0, math.pi, 1.5 * math.pi):
        K.tube([c, P(a, r - 0.005)], 0.013, M['black'], C, f'Spoke {a:.1f}', 6)


def materials(paint=dict(color=(0.42, 0.43, 0.44), rough=0.34, coat=0.22), **more):
    m, k = K.material, tuple(c * 0.6 for c in paint['color'])
    d = dict(paint=m('Paint body', **paint), lining=m('Lining', (0.30, 0.29, 0.27), 0.8), cup=m('Handle cup', k, 0.45),
             glass=m('Glass', (0.02, 0.035, 0.038), 0.03, alpha=0.50), privacy=m('Privacy glass', (0.006, 0.010, 0.011), 0.03, alpha=0.82), rubber=m('Rubber', (0.012, 0.012, 0.012), 0.6),
             black=m('Black plastic', (0.022, 0.022, 0.024), 0.5), clad=m('Cladding', (0.030, 0.030, 0.032), 0.62), gloss=m('Gloss black', (0.008, 0.008, 0.009), 0.10, coat=0.6), dark=m('Dark', (0.008, 0.008, 0.009), 0.8),
             bright=m('Bright metal', (0.78, 0.79, 0.80), 0.18, metal=1.0), steel=m('Steel', (0.45, 0.46, 0.47), 0.4, metal=0.8), wheel=m('Wheel', (0.52, 0.53, 0.55), 0.30, metal=0.7),
             seam=m('Panel gap', (0.012, 0.012, 0.013), 0.8), wire=m('Demister', (0.25, 0.13, 0.06), 0.5), grey=m('Grey plastic', (0.16, 0.165, 0.175), 0.5),
             lens=m('Lamp lens', (0.82, 0.85, 0.86), 0.06, coat=1.0), bowl=m('Lamp bowl', (0.10, 0.11, 0.12), 0.2, metal=0.6), headlens=m('Head lens', (0.80, 0.86, 0.90), 0.03, alpha=0.22, coat=1.0), reflector=m('Reflector', (0.50, 0.52, 0.54), 0.22, metal=0.85), amber=m('Amber lens', (0.80, 0.22, 0.015), 0.12, coat=1.0), tail=m('Red lens', (0.30, 0.004, 0.007), 0.10, coat=1.0),
             tyre=m('Tyre', (0.016, 0.016, 0.017), 0.85), mirror_glass=m('Mirror glass', (0.8, 0.83, 0.86), 0.03, metal=1.0),
             plate_front=m('Plate front', (0.86, 0.86, 0.84), 0.4), plate_rear=m('Plate rear', (0.88, 0.62, 0.03), 0.4), black_ink=m('Lettering black', (0.01, 0.01, 0.01), 0.5),
             carpet=m('Carpet', (0.03, 0.03, 0.032), 0.9), trim=m('Trim', (0.05, 0.05, 0.055), 0.6), seat=m('Seat', (0.10, 0.10, 0.105), 0.7), ground=m('Ground', (0.55, 0.56, 0.57), 0.9))
    for n, a in more.items(): d[n] = m(**a)
    return d


def views(length, height):
    a, mid = length * 1.075, height / 2 + 0.02
    a, tall = (max(a, (height + 0.2) * 2.5), max(1.0, (height + 0.2) * 2.5 / a)) if height > 2.1 else (a, 1.0)      # a tall vehicle: further back
    t, d = (0, 0, height * 0.44), length * 2.05 * tall
    v = {'front': ((1, 0, 0), a * 0.5, (0, 0, mid), (800, 640)), 'rear': ((-1, 0, 0), a * 0.5, (0, 0, mid), (800, 640)), 'nearside': ((0, 1, 0), a, (0, 0, mid), (1600, 640)),
         'offside': ((0, -1, 0), a, (0, 0, mid), (1600, 640)), 'top': ((0, 0, 1), a, (0, 0, 0.5), (1600, 640))}
    for n, x, y in (('a_front_near', 1, 0.85), ('a_front_off', 1, -0.85), ('a_rear_near', -1, 0.85), ('a_rear_off', -1, -0.85)):
        v[n] = ((x, y, 0.42), d, t, (1600, 1000), 62)
    return v


def run(here, name, build, length, height):
    """build(livery) -> its collection; writes out/<livery>/<name>.blend, .glb and the pictures."""
    A = sys.argv[1:]
    arg = lambda n, d: type(d)(A[A.index(n) + 1]) if n in A else d
    livery, only = arg('--livery', 'grey'), [x for x in arg('--only', '').split(',') if x]
    out = os.path.join(here, 'out', livery); os.makedirs(out, exist_ok=True)
    K.reset_scene(arg('--samples', 40))
    C = bpy.data.collections.new('Car'); bpy.context.scene.collection.children.link(C)
    build(livery, C)
    vs = [v.co for o in C.objects if not o.name.startswith(('Mirror', 'Aerial')) for v in o.data.vertices]
    print('SIZE', [(round(min(v[k] for v in vs), 3), round(max(v[k] for v in vs), 3)) for k in range(3)], 'faces', sum(len(o.data.polygons) for o in C.objects))
    if '--no-save' not in A:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, name + '.blend'), compress=True)
        bpy.ops.export_scene.gltf(filepath=os.path.join(out, f'{name}_{livery}.glb'), export_format='GLB', export_apply=True)
    if '--no-render' not in A:
        K.stage(length, bpy.data.materials['Ground'])
        for n, v in views(length, height).items():
            if not only or n in only: K.shoot(os.path.join(out, n + '.png'), *v)
