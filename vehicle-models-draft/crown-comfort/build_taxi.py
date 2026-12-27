"""The Hong Kong taxi: Toyota Crown Comfort (YXS10), true to scale.
python build_taxi.py [--livery grey] [--samples N] [--only name,name] [--no-render]
Writes out/<livery>/taxi.blend, taxi_<livery>.glb and the pictures (six views, four angles).

Published: 4,695 x 1,695 x 1,525 mm, wheelbase 2,785 mm (README.md has the sources). Everything else below is a
proportion judged by eye until a drawing or square-on photographs are traced.
"""
import math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'kit'))
import vehicle_kit as K
from vehicle_kit import Surf, Vector, box, bmesh, bpy, curve, dense, grown, patch, plan, ribbon, rounded, smooth_line, split, sweep

A = sys.argv[1:]
arg = lambda n, d: type(d)(A[A.index(n) + 1]) if n in A else d
LIVERY, SAMPLES, ONLY = arg('--livery', 'grey'), arg('--samples', 40), [x for x in arg('--only', '').split(',') if x]
OUT = os.path.join(HERE, 'out', LIVERY); os.makedirs(OUT, exist_ok=True)

# ── liveries: the Transport Department's colours by operating area; each its own registration ──
SILVER, WHITE = dict(color=(0.50, 0.51, 0.52), rough=0.38, metal=0.5, coat=0.2), dict(color=(0.76, 0.76, 0.74), rough=0.36, coat=0.2)
LIVERIES = {
    'grey': dict(body=(0.42, 0.43, 0.44), roof=dict(color=(0.42, 0.43, 0.44), rough=0.32, coat=0.5)),
    'red': dict(body=(0.56, 0.008, 0.012), roof=SILVER, ink=(0.60, 0.010, 0.012), plate='HF 3128'),       # urban
    'green': dict(body=(0.004, 0.165, 0.052), roof=WHITE, ink=(0.004, 0.16, 0.05), plate='YL 721'),        # New Territories
    'blue': dict(body=(0.018, 0.290, 0.700), roof=WHITE, ink=(0.012, 0.09, 0.55), plate='CW 506'),         # Lantau
}
LV = LIVERIES[LIVERY]

# ── sizes ──
LENGTH, WIDTH, HEIGHT, WHEELBASE = 4.695, 1.695, 1.525, 2.785
FRONT_AXLE = LENGTH / 2 - 0.775                     # front overhang 0.775, rear 1.135 (by eye)
REAR_AXLE = FRONT_AXLE - WHEELBASE
WHEEL_R, WHEEL_W, WHEEL_OUT = 0.315, 0.185, 0.785
ARCH_R = 0.352
half_z = curve([(0.20, 0.792), (0.30, 0.816), (0.42, 0.829), (0.55, 0.8355), (0.72, 0.832), (0.86, 0.819), (0.96, 0.805)])
front_z = curve([(0.20, 2.200), (0.32, 2.245), (0.55, 2.272), (0.70, 2.266), (0.80, 2.246)])
rear_z = curve([(0.20, -2.170), (0.32, -2.215), (0.55, -2.262), (0.75, -2.262), (0.95, -2.236)])
taper = curve([(-2.3, 0.070), (-1.9, 0.034), (-1.3, 0.008), (-0.5, 0.0), (0.8, 0.0), (1.5, 0.016), (2.0, 0.050), (2.3, 0.080)])
top_x = curve([(-2.27, 0.915), (-2.10, 0.936), (-1.70, 0.950), (-1.40, 0.946), (0.0, 0.930), (0.95, 0.930), (1.30, 0.905), (1.80, 0.852), (2.10, 0.808), (2.27, 0.772)])
gh_half = curve([(0.0, 0.775), (0.35, 0.744), (0.7, 0.696), (1.0, 0.640)])      # the glasshouse: 0 at the waist, 1 at the gutter
gutter = curve([(-1.3, 1.402), (-0.9, 1.438), (-0.35, 1.456), (0.05, 1.450), (0.45, 1.412)])
SIDE_GLASS = {
    'front': rounded([(0.925, 0.985), (0.055, 0.985), (0.055, 1.400), (0.425, 1.392)], [0.02, 0.03, 0.035, 0.09]),
    'rear': rounded([(-0.055, 0.985), (-1.010, 0.985), (-0.955, 1.385), (-0.055, 1.400)], [0.03, 0.03, 0.07, 0.035]),
}
SCREEN = rounded([(-0.690, 0.990), (0.690, 0.990), (0.572, 1.398), (-0.572, 1.398)], 0.04)
BACKLIGHT = rounded([(-0.650, 1.000), (0.650, 1.000), (0.545, 1.375), (-0.545, 1.375)], 0.06)


def lower_body():
    levels = [('z', z, 0.0) for z in (0.20, 0.225, 0.26, 0.31, 0.37, 0.43, 0.49, 0.55)]
    levels += [('t', t, 0.0) for t in (0.12, 0.25, 0.38, 0.51, 0.64, 0.75)]
    levels += [('t', t, i) for t, i in ((0.84, 0.0015), (0.905, 0.006), (0.950, 0.015), (0.980, 0.028), (0.995, 0.044), (1.0, 0.060))]
    rows = []
    for kind, h, inset in levels:
        zg = h if kind == 'z' else 0.55 + h * 0.36
        pts = plan(front_z(min(zg, 0.55 + (0.25 * h if kind == 't' else 0))) - inset, rear_z(zg) + inset, lambda x: half_z(zg) - taper(x) - inset,
                   0.17 - inset * 0.6, 0.15 - inset * 0.6, 0.055, 0.035)
        rows.append([(x, y, h if kind == 'z' else 0.55 + h * (top_x(x) - 0.55)) for x, y in pts])
    return loft(rows, lambda x, y, yi: 0.030 * ((yi / 0.8) ** 2 - (y / 0.8) ** 2))


def glasshouse():
    rows = []
    for s, inset, up in [(k / 12, 0, 0) for k in range(13)] + [(1, 0.004, 0.012), (1, 0.013, 0.023), (1, 0.028, 0.032), (1, 0.050, 0.039), (1, 0.080, 0.044)]:
        bend = 0.035 * math.sin(math.pi * s)
        fx, rx = 1.065 + (0.420 - 1.065) * s + bend * 0.6 - inset * 1.2, -1.625 + (-1.190 + 1.625) * s - bend + inset * 1.2
        pts = plan(fx, rx, lambda x: gh_half(s) - inset - 0.02 * max(0, (x - 0.1)) ** 1.5 - 0.02 * max(0, -x - 0.7) ** 1.5, 0.065 - inset * 0.3, 0.095 - inset * 0.5, 0.075, 0.055)
        rows.append([(x, y, 0.915 + s * (gutter(x) - 0.915) + up) for x, y in pts])
    return loft(rows, lambda x, y, yi: 0.026 * ((yi / 0.56) ** 2 - (y / 0.56) ** 2))


def loft(rows, crown, across=20):
    """rows of half outlines -> both sides, and a lid across the top."""
    v, f, n = [], [], len(rows[0])
    for sg in (1, -1):
        base = len(v)
        v += [(x, sg * y, z) for r in rows for x, y, z in r]
        for a in range(len(rows) - 1):
            for i in range(n - 1):
                q = [base + a * n + i, base + a * n + i + 1, base + (a + 1) * n + i + 1, base + (a + 1) * n + i]
                f.append(q if sg == 1 else q[::-1])
    base, top = len(v), rows[-1]
    for x, yi, z in top:
        v += [(x, yi * (1 - 2 * j / across), z + crown(x, yi * (1 - 2 * j / across), yi)) for j in range(across + 1)]
    w = across + 1
    for i in range(n - 1):
        for j in range(across):
            f.append([base + i * w + j, base + (i + 1) * w + j, base + (i + 1) * w + j + 1, base + i * w + j + 1])
    s = Surf(v, f)
    # outward everywhere
    if s.normal((0, 5, 0.6)).y < 0 or s.normal((0, -5, 0.6)).y > 0 or s.normal((0, 0, 9)).z < 0:
        print('NORMALS', s.normal((0, 5, .6)), s.normal((0, -5, .6)), s.normal((0, 0, 9)))
    return s


def arch(cx, r=ARCH_R, n=28):
    return [(cx + r * math.cos(a), WHEEL_R + r * math.sin(a)) for a in (math.pi * k / n for k in range(n + 1))]


def build():
    M = materials()
    C = bpy.data.collections.new('Taxi'); bpy.context.scene.collection.children.link(C)
    body, gh = lower_body(), glasshouse()
    seam = lambda s, line, view, sign, nm, w=0.007: ribbon(s, line, view, sign, w, M['seam'], C, nm, lift=0.0006)

    # ── the body ──
    bm = body.bm.copy()
    for cx in (FRONT_AXLE, REAR_AXLE):
        for sg in (1, -1):
            hole = arch(cx) + [(cx - ARCH_R, 0.1), (cx + ARCH_R, 0.1)]
            bmesh.ops.delete(bm, geom=split(bm, hole, 'side', sg), context='FACES')
    cab = [f for f in bm.faces if -1.52 < f.calc_center_median().x < 0.98 and f.calc_center_median().z > 0.91 and abs(f.calc_center_median().y) < 0.71]
    bmesh.ops.delete(bm, geom=cab, context='FACES')
    K.finish(bm, 'Body', M['paint'], C, body)
    bm = gh.bm.copy()
    for sg in (1, -1):
        for p in SIDE_GLASS.values():
            bmesh.ops.delete(bm, geom=split(bm, p, 'side', sg), context='FACES')
    bmesh.ops.delete(bm, geom=split(bm, SCREEN, 'end', 1), context='FACES')
    bmesh.ops.delete(bm, geom=split(bm, BACKLIGHT, 'end', -1), context='FACES')
    inner = bm.copy()
    K.finish(bm, 'Glasshouse', M['roof'], C, gh)
    for v, n in {v: gh.normal(v.co) for v in inner.verts}.items():
        v.co -= n * 0.022
    K.finish(inner, 'Lining', M['lining'], C, gh, flip=True)

    # ── glass, its rubbers and bright frames ──
    for sg, sn in ((1, 'N'), (-1, 'O')):
        for nm, p in SIDE_GLASS.items():
            patch(gh, p, 'side', sg, M['glass'], C, f'Glass {nm} {sn}', lift=-0.007)
            ribbon(gh, p, 'side', sg, 0.020, M['rubber'], C, f'Rubber {nm} {sn}', lift=0.002, closed=True, step=0.02)
            ribbon(gh, grown(p, 0.014), 'side', sg, 0.009, M['bright'], C, f'Bright {nm} {sn}', lift=0.004, closed=True, step=0.02)
        ribbon(gh, [(-0.765, 0.985), (-0.735, 1.392)], 'side', sg, 0.026, M['rubber'], C, f'Quarter bar {sn}', lift=0.002)
        # between the doors' windows: the black pillar; the gutter over the doors
        ribbon(gh, [(0.985, 0.945), (0.965, 0.990), (0.455, 1.405), (0.38, 1.424), (0.0, 1.432), (-0.5, 1.432), (-0.93, 1.416), (-1.03, 1.36), (-1.085, 0.985)], 'side', sg, 0.006, M['seam'], C, f'Door frame seam {sn}', lift=0.0006)
        seam(gh, [(0.0, 0.94), (0.0, 1.430)], 'side', sg, f'B seam {sn}')
        ribbon(gh, [(0.30, 1.442), (0.0, 1.450), (-0.5, 1.450), (-0.95, 1.434), (-1.08, 1.40)], 'side', sg, 0.012, M['bright'], C, f'Gutter {sn}', lift=0.006)
    for p, sg, nm in ((SCREEN, 1, 'Windscreen'), (BACKLIGHT, -1, 'Rear screen')):
        patch(gh, p, 'end', sg, M['glass'], C, nm, lift=-0.006)
        ribbon(gh, p, 'end', sg, 0.026, M['rubber'], C, nm + ' rubber', lift=0.003, closed=True, step=0.02)
        ribbon(gh, grown(p, 0.016), 'end', sg, 0.008, M['bright'], C, nm + ' bright', lift=0.005, closed=True, step=0.02)
    for k in range(11):      # the demister's wires
        z = 1.045 + k * 0.029
        w = 0.60 - (z - 1.0) * 0.26
        ribbon(gh, [(-w, z), (w, z)], 'end', -1, 0.0025, M['wire'], C, f'Demister {k}', lift=-0.004)

    # ── seams of the doors, bonnet and boot ──
    for sg, sn in ((1, 'N'), (-1, 'O')):
        seam(body, smooth_line([(1.035, 0.925), (1.045, 0.78), (1.040, 0.55), (1.010, 0.36), (0.985, 0.262)], 0.02), 'side', sg, f'Front door front {sn}')
        seam(body, [(0.0, 0.925), (0.0, 0.262)], 'side', sg, f'B post {sn}')
        a = [(REAR_AXLE + (ARCH_R + 0.045) * math.cos(t), WHEEL_R + (ARCH_R + 0.045) * math.sin(t)) for t in (math.radians(d) for d in range(66, 6, -4))]
        seam(body, [(-1.085, 0.925), (-1.075, 0.80)] + a + [(-0.803, 0.262)], 'side', sg, f'Rear door back {sn}')
        seam(body, [(0.985, 0.262), (-0.803, 0.262)], 'side', sg, f'Sill {sn}')
        # the rub strip along the waist of the door
        for i, (x0, x1) in enumerate(((FRONT_AXLE - ARCH_R - 0.03, 0.006), (-0.006, REAR_AXLE + ARCH_R + 0.03), (REAR_AXLE - ARCH_R - 0.03, -2.02))):
            ribbon(body, [(x0, 0.500), (x1, 0.500)], 'side', sg, 0.042, M['black'], C, f'Rub strip {i} {sn}', lift=0.013)
        for i, cx in enumerate((FRONT_AXLE, REAR_AXLE)):
            ribbon(body, arch(cx, ARCH_R + 0.006), 'side', sg, 0.016, M['paint'], C, f'Arch lip {i} {sn}', lift=0.006)
        for i, x in enumerate((0.115, -0.905)):         # the door handles, their pulls and locks
            patch(body, box(x - 0.090, 0.735, x + 0.090, 0.795, 0.012), 'side', sg, M['black'], C, f'Handle cup {i} {sn}', lift=0.001)
            q = body.hit(x, 0.772, 'side', sg)
            K.solid(f'Handle {i} {sn}', (0.150, 0.020, 0.030), q + Vector((0, sg * 0.008, 0)), M['bright'], C, bevel=0.006)
        q = body.hit(-1.72, 0.79, 'side', 1)
        patch(body, box(1.105, 0.600, 1.165, 0.632, 0.006), 'side', sg, M['amber'], C, f'Side repeater {sn}', lift=0.008, edge=0.008)
    ribbon(body, rounded(box(-1.785, 0.655, -1.625, 0.790), 0.03), 'side', 1, 0.005, M['seam'], C, 'Fuel flap', lift=0.0006, closed=True)
    # bonnet: along the wings, and its front edge over the grille and lamps
    for sg in (1, -1):
        seam(body, smooth_line([(1.02, sg * 0.700), (1.5, sg * 0.690), (2.0, sg * 0.655), (2.17, sg * 0.635)], 0.03), 'top', 1, f'Bonnet side {sg}')
        ribbon(body, smooth_line([(1.10, sg * 0.36), (1.6, sg * 0.385), (2.18, sg * 0.36)], 0.03), 'top', 1, 0.030, M['paint'], C, f'Bonnet crease {sg}', lift=0.003)
        K.solid(f'Washer {sg}', (0.022, 0.03, 0.012), body.hit(1.30, sg * 0.25, 'top', 1) + Vector((0, 0, 0.004)), M['black'], C, bevel=0.003)
    patch(body, box(0.99, -0.70, 1.10, 0.70, 0.02), 'top', 1, M['black'], C, 'Cowl grille', lift=0.003)
    # boot lid: from the rear screen, down beside the lamps
    for sg in (1, -1):
        seam(body, smooth_line([(-1.72, sg * 0.690), (-2.0, sg * 0.672), (-2.17, sg * 0.640)], 0.03), 'top', 1, f'Boot side {sg}')
        seam(body, [(sg * 0.565, 0.895), (sg * 0.565, 0.605)], 'end', -1, f'Boot edge {sg}')
    seam(body, [(-0.565, 0.605), (0.565, 0.605)], 'end', -1, 'Boot foot')
    seam(body, [(-1.715, -0.69), (-1.715, 0.69)], 'top', 1, 'Boot front')

    # ── the nose ──
    front = lambda c: c.x > 1.9
    seam(body, dense([(-0.66, 0.768), (0.66, 0.768)]), 'end', 1, 'Bonnet front')
    g = rounded([(-0.355, 0.580), (0.355, 0.580), (0.372, 0.752), (-0.372, 0.752)], 0.018)
    patch(body, g, 'end', 1, M['dark'], C, 'Grille', lift=0.002)
    ribbon(body, g, 'end', 1, 0.020, M['bright'], C, 'Grille frame', lift=0.018, closed=True)
    for k in range(7):
        z = 0.602 + k * 0.0215
        w = 0.350 + (z - 0.58) * 0.1
        ribbon(body, [(-w, z), (w, z)], 'end', 1, 0.008, M['black'], C, f'Grille bar {k}', lift=0.014)
    for k in range(-8, 9):
        ribbon(body, [(k * 0.041, 0.590), (k * 0.042, 0.744)], 'end', 1, 0.004, M['black'], C, f'Grille upright {k}', lift=0.010)
    e = body.hit(0, 0.672, 'end', 1)
    for r, h in (((0.040, 0.027), 0.0),):
        ring = [(r[0] * math.cos(a), 0.672 + r[1] * math.sin(a)) for a in (2 * math.pi * k / 28 for k in range(28))]
        ribbon(body, ring, 'end', 1, 0.007, M['bright'], C, 'Badge', lift=0.024, closed=True, step=0.02)
    for sg in (1, -1):
        s = lambda pts: [(sg * y, z) for y, z in pts]
        lamp = rounded(s([(0.380, 0.578), (0.846, 0.582), (0.846, 0.745), (0.380, 0.758)]), 0.012)
        patch(body, lamp, 'end', 1, M['rubber'], C, f'Lamp bed {sg}', lift=0.003, where=front, clip=(0, 2.078, 1))
        patch(body, rounded(s([(0.40, 0.598), (0.655, 0.600), (0.655, 0.735), (0.40, 0.740)]), 0.012), 'end', 1, M['lens'], C, f'Head lens {sg}', lift=0.012, edge=0.012, where=front)
        patch(body, rounded(s([(0.672, 0.602), (0.838, 0.606), (0.838, 0.725), (0.672, 0.733)]), 0.010), 'end', 1, M['lens'], C, f'Corner lens {sg}', lift=0.012, edge=0.012, where=front, clip=(0, 2.088, 1))
        # the lamp behind the lens: a square bowl with its two chambers; the corner lamp's amber bulb
        for y0, y1 in ((0.412, 0.525), (0.533, 0.643)):
            q = rounded(s([(y0, 0.610), (y1, 0.610), (y1, 0.727), (y0, 0.729)]), 0.016)
            ribbon(body, q, 'end', 1, 0.005, M['bright'], C, f'Reflector {sg} {y0}', lift=0.014, closed=True, step=0.02)
        ribbon(body, s([(0.470, 0.618), (0.470, 0.720)]), 'end', 1, 0.040, M['bright'], C, f'Bulb {sg}', lift=0.0135)
        patch(body, rounded(s([(0.690, 0.625), (0.752, 0.627), (0.752, 0.700), (0.690, 0.703)]), 0.01), 'end', 1, M['amber'], C, f'Indicator bulb {sg}', lift=0.0135, where=front)
        patch(body, box(min(sg * 0.47, sg * 0.63), 0.262, max(sg * 0.47, sg * 0.63), 0.322, 0.01), 'end', 1, M['fog'], C, f'Bumper lamp {sg}', lift=0.004, where=front)
    patch(body, box(-0.40, 0.245, 0.40, 0.335, 0.015), 'end', 1, M['dark'], C, 'Air intake', lift=0.002, where=front)
    for k in range(3):
        ribbon(body, [(-0.39, 0.267 + k * 0.023), (0.39, 0.267 + k * 0.023)], 'end', 1, 0.007, M['black'], C, f'Intake bar {k}', lift=0.008)

    # ── bumpers: one section round each end ──
    sec = [(0.0, 0.0), (0.045, 0.004), (0.066, 0.022), (0.075, 0.060), (0.075, 0.098), (0.066, 0.128), (0.040, 0.146), (0.0, 0.152)]
    DX = {True: LENGTH / 2 - 0.0815 - front_z(0.388) - 0.0355, False: -LENGTH / 2 + 0.0815 - rear_z(0.400) + 0.0225}
    thin = lambda o: 0.24 + 0.76 * min(1, abs(o.x) * 1.5)      # full across the end, just proud along the sides
    def end_line(z, front_end):
        pts = plan(front_z(z) + DX[front_end], rear_z(z) + DX[front_end], lambda x: half_z(z) - taper(x), 0.17, 0.15, 0.055, 0.035)
        half = [p for p in pts if (p[0] > FRONT_AXLE + ARCH_R + 0.035 if front_end else p[0] < REAR_AXLE - ARCH_R - 0.10)]
        near = [(x, y, z) for x, y in half]
        off = [(x, -y, z) for x, y in half]
        return off[::-1] + near[1:] if front_end else near + off[::-1][1:]
    for nm, z, fr in (('Front bumper', 0.388, True), ('Rear bumper', 0.400, False)):
        L = [Vector(p) for p in end_line(z, fr)]
        n = len(L)
        sweep(L, sec, M['black'], C, nm, depth=thin)
        fine = [(o * 1.0 + 0.0015, u) for o, u in ((0.074, 0.070), (0.080, 0.074), (0.080, 0.084), (0.074, 0.088))]
        sweep(L, fine, M['black'], C, nm + ' bead', depth=thin)

    # ── the tail ──
    back = lambda c: c.x < -1.9
    for sg in (1, -1):
        s = lambda y0, z0, y1, z1, r=0.008: box(min(sg * y0, sg * y1), z0, max(sg * y0, sg * y1), z1, r)
        patch(body, s(0.590, 0.612, 0.842, 0.888, 0.014), 'end', -1, M['rubber'], C, f'Tail bed {sg}', lift=0.003, where=back, clip=(0, -2.092, -1))
        for nm, z0, z1, m in (('Tail indicator', 0.793, 0.880, 'amber'), ('Reverse lamp', 0.712, 0.786, 'lens'), ('Tail lamp', 0.620, 0.705, 'tail')):
            patch(body, s(0.598, z0, 0.838, z1), 'end', -1, M[m], C, f'{nm} {sg}', lift=0.014, edge=0.013, where=back, clip=(0, -2.102, -1))
        patch(body, s(0.30, 0.215, 0.42, 0.24, 0.004), 'end', -1, M['dark'], C, f'Rear foot {sg}', lift=0.001, where=back)
    ribbon(body, [(-0.285, 0.812), (0.285, 0.812)], 'end', -1, 0.030, M['bright'], C, 'Boot bar', lift=0.026)
    patch(body, box(-0.235, 0.640, 0.235, 0.795, 0.02), 'end', -1, M['recess'], C, 'Plate recess', lift=0.0015)
    e = body.hit(0, 0.858, 'end', -1)
    ribbon(body, [(0.042 * math.cos(a), 0.858 + 0.028 * math.sin(a)) for a in (2 * math.pi * k / 28 for k in range(28))], 'end', -1, 0.007, M['bright'], C, 'Rear badge', lift=0.005, closed=True, step=0.02)
    q = body.hit(0, 0.715, 'end', -1)
    K.solid('Rear plate', (0.008, 0.330, 0.140), q + Vector((-0.012, 0, 0)), M['plate_rear'], C, bevel=0.002)
    K.solid('Front plate', (0.008, 0.330, 0.140), (LENGTH / 2 - 0.003, 0, 0.352), M['plate_front'], C, bevel=0.002)
    K.tube([(-1.9, -0.45, 0.235), (-2.12, -0.46, 0.225), (-2.24, -0.46, 0.215)], 0.021, M['steel'], C, 'Exhaust')

    # ── mirrors, wipers, aerial, the roof sign ──
    for sg, sn in ((1, 'N'), (-1, 'O')):
        q = gh.hit(0.86, 1.005, 'side', sg)
        K.solid(f'Mirror foot {sn}', (0.10, 0.07, 0.055), q + Vector((0.0, sg * 0.025, -0.004)), M['black'], C, bevel=0.015)
        K.solid(f'Mirror {sn}', (0.085, 0.185, 0.125), q + Vector((-0.005, sg * 0.135, 0.030)), M['black'], C, bevel=0.028, rot=(0, 0, sg * math.radians(-8)))
        K.solid(f'Mirror glass {sn}', (0.004, 0.155, 0.098), q + Vector((-0.049, sg * 0.137, 0.031)), M['mirror_glass'], C, bevel=0.001, rot=(0, 0, sg * math.radians(-8)))
    for i, (y0, y1) in enumerate(((-0.06, -0.56), (0.42, -0.02))):          # the wipers rest towards the nearside
        pts = [gh.hit(y0 + (y1 - y0) * k / 8, 1.006 + 0.040 * k / 8, 'end', 1) for k in range(9)]
        pts = [p + gh.normal(p) * 0.014 for p in pts]
        K.tube(pts, 0.006, M['black'], C, f'Wiper blade {i}', 6)
        base = gh.hit(y0 + 0.03, 0.965, 'end', 1)
        K.tube([base + Vector((0.03, 0, 0.0)), pts[4] + Vector((0.012, 0, 0.004))], 0.007, M['black'], C, f'Wiper arm {i}', 6)
    top = gh.hit(-0.02, 0, 'top', 1)
    K.solid('Sign foot', (0.150, 0.560, 0.022), top + Vector((0, 0, 0.008)), M['black'], C, bevel=0.006)
    K.solid('Roof sign', (0.130, 0.520, 0.125), top + Vector((0, 0, 0.080)), M['sign'], C, bevel=0.012, taper=(0.55, 0.88))
    p = gh.hit(0.36, 0.55, 'top', 1)
    if p: K.tube([p, p + Vector((-0.34, 0.0, 0.33))], 0.0035, M['steel'], C, 'Aerial', 6)

    if LIVERY != 'grey':
        lettering(M, C, body, top)

    # ── wheels ──
    tyre = [(0.190, 0.012), (0.205, 0.004), (0.250, 0.0), (0.285, -0.004), (0.303, -0.014), (0.312, -0.032), (WHEEL_R, -0.055), (WHEEL_R, -0.130), (0.303, -0.171), (0.25, -0.185), (0.19, -0.180)]
    rim = [(0.0, -0.012), (0.030, -0.012), (0.036, -0.020), (0.052, -0.026), (0.062, -0.040), (0.095, -0.044), (0.120, -0.030), (0.146, -0.024), (0.160, -0.036), (0.172, -0.040), (0.180, -0.016), (0.186, 0.004), (0.193, 0.010), (0.196, 0.004), (0.192, -0.03)]
    for nm, cx in (('front', FRONT_AXLE), ('rear', REAR_AXLE)):
        for sg, sn in ((1, 'N'), (-1, 'O')):
            c = (cx, sg * WHEEL_OUT, WHEEL_R)
            K.lathe(tyre, c, sg, M['tyre'], C, f'Tyre {nm} {sn}')
            K.lathe(rim, c, sg, M['steel'], C, f'Rim {nm} {sn}')
            for k in range(8):                                # the pressed wheel's openings
                a = math.radians(22.5 + 45 * k)
                h = K.lathe([(0.0, 0.0), (0.017, 0.0), (0.017, -0.006)], (cx + 0.133 * math.cos(a), sg * (WHEEL_OUT - 0.0245), WHEEL_R + 0.133 * math.sin(a)), sg, M['dark'], C, f'Rim hole {nm} {sn} {k}', 14)
            for k in range(5):
                a = math.radians(90 + 72 * k)
                K.lathe([(0.0, 0.010), (0.008, 0.010), (0.009, 0.0)], (cx + 0.078 * math.cos(a), sg * (WHEEL_OUT - 0.044), WHEEL_R + 0.078 * math.sin(a)), sg, M['steel'], C, f'Wheel nut {nm} {sn} {k}', 8)
            well = K.lathe([(0.0, -0.33), (ARCH_R + 0.012, -0.33), (ARCH_R + 0.012, 0.012)], c, sg, M['dark'], C, f'Wheel well {nm} {sn}', 40)
            wm = bmesh.new(); wm.from_mesh(well.data)
            bmesh.ops.bisect_plane(wm, geom=wm.verts[:] + wm.edges[:] + wm.faces[:], plane_co=(0, 0, 0.215), plane_no=(0, 0, -1), clear_outer=True)
            wm.to_mesh(well.data); wm.free()
            K.solid(f'Mud flap {nm} {sn}', (0.012, 0.18, 0.19), (cx - ARCH_R - 0.004, sg * 0.715, 0.215), M['black'], C, bevel=0.003)

    # ── under and inside ──
    for i, (x0, x1) in enumerate(((2.05, FRONT_AXLE + ARCH_R), (FRONT_AXLE - ARCH_R, REAR_AXLE + ARCH_R), (REAR_AXLE - ARCH_R, -2.03))):
        K.solid(f'Floor pan {i}', (abs(x1 - x0), 1.44, 0.04), ((x0 + x1) / 2, 0, 0.235), M['dark'], C)
    K.solid('Axle tunnel', (4.1, 0.86, 0.10), (0, 0, 0.27), M['dark'], C)
    interior(M, C)
    return C


def lettering(M, C, body, top):
    L = K.letters
    number = LV['plate'].split()[1]
    for sg, sn in ((1, 'N'), (-1, 'O')):
        on = lambda x, z: K.on_sheet(body, x, z, 'side', sg)
        way = -sg                                    # the reader's right along the vehicle
        x = 0.61                                     # the front door: 的士 over TAXI, then the fares card
        L('的士', 'zh', 0.088, on(x - way * 0.115, 0.702), M['white_ink'], C, f'Door zh {sn}', weight=0.012)
        L('TAXI', 'sans', 0.062, on(x - way * 0.115, 0.602), M['white_ink'], C, f'Door en {sn}', width=0.175)
        cx = x + way * 0.105
        patch(body, box(cx - 0.080, 0.566, cx + 0.080, 0.752, 0.008), 'side', sg, M['white_ink'], C, f'Fares card {sn}', lift=0.0015)
        for r in range(4):
            for c in range(3):
                u, z = cx + way * (c - 1) * 0.049, 0.729 - r * 0.0455
                patch(body, box(u - 0.019, z - 0.015, u + 0.019, z + 0.015), 'side', sg, M['red_ink' if (r + c) % 3 == 0 else 'grey_ink'], C, f'Fares {sn} {r}{c}', lift=0.0025)
        L(number, 'sans', 0.075, on(-1.900, 0.838), M['white_ink'], C, f'Wing number {sn}')
    # the roof sign reads the same from ahead and behind
    for sg, sn in ((1, 'front'), (-1, 'back')):
        lean = (-sg * 0.0293, 0, 0.125)
        place = K.on_plane(top + Vector((sg * 0.0528, 0, 0.081)), (0, sg, 0), lean)
        L('TAXI', 'sans', 0.070, lambda u, v: place(u - 0.095, v), M['ink'], C, f'Sign en {sn}', width=0.225)
        L('的士', 'zh', 0.082, lambda u, v: place(u + 0.125, v), M['ink'], C, f'Sign zh {sn}', weight=0.012)
    f, r = bpy.data.objects['Front plate'], bpy.data.objects['Rear plate']
    mid = lambda o: sum((v.co for v in o.data.vertices), Vector()) / len(o.data.vertices)
    L(LV['plate'], 'plate', 0.088, K.on_plane(mid(f) + Vector((0.0052, 0, 0)), (0, 1, 0), (0, 0, 1)), M['black_ink'], C, 'Front plate no', width=0.29)
    L(LV['plate'], 'plate', 0.088, K.on_plane(mid(r) - Vector((0.0052, 0, 0)), (0, -1, 0), (0, 0, 1)), M['black_ink'], C, 'Rear plate no', width=0.29)


def interior(M, C):
    S = K.solid
    S('Cabin floor', (2.45, 1.50, 0.02), (-0.25, 0, 0.36), M['carpet'], C)
    S('Bulkhead', (0.03, 1.50, 0.55), (0.98, 0, 0.62), M['carpet'], C)
    S('Boot wall', (0.03, 1.50, 0.55), (-1.40, 0, 0.62), M['carpet'], C)
    S('Rear shelf', (0.33, 1.42, 0.02), (-1.47, 0, 0.905), M['trim'], C)
    S('Dashboard', (0.36, 1.46, 0.20), (0.83, 0, 0.83), M['trim'], C, bevel=0.04)
    S('Instrument hood', (0.20, 0.42, 0.07), (0.72, -0.36, 0.94), M['trim'], C, bevel=0.03)
    S('Meter', (0.05, 0.17, 0.06), (0.70, 0.02, 0.965), M['black'], C, bevel=0.008)
    for y, nm in ((-0.36, 'Driver'), (0.36, 'Passenger')):
        S(nm + ' cushion', (0.50, 0.52, 0.15), (0.22, y, 0.52), M['seat'], C, bevel=0.05)
        S(nm + ' back', (0.13, 0.50, 0.58), (-0.07, y, 0.83), M['seat'], C, bevel=0.05, rot=(0, math.radians(-14), 0))
        S(nm + ' headrest', (0.09, 0.27, 0.16), (-0.165, y, 1.185), M['seat'], C, bevel=0.04, rot=(0, math.radians(-10), 0))
    S('Rear cushion', (0.52, 0.90, 0.16), (-0.93, 0, 0.53), M['seat'], C, bevel=0.05)
    S('Rear back', (0.14, 1.30, 0.42), (-1.28, 0, 0.91), M['seat'], C, bevel=0.05, rot=(0, math.radians(-16), 0))
    c, t = Vector((0.50, -0.36, 0.915)), math.radians(62)
    ring = [c + Vector((-0.185 * math.sin(a) * math.cos(t), 0.185 * math.cos(a), 0.185 * math.sin(a) * math.sin(t))) for a in (2 * math.pi * k / 32 for k in range(32))]
    sec = [(0.013 * math.cos(2 * math.pi * k / 8), 0.013 * math.sin(2 * math.pi * k / 8)) for k in range(8)]
    sweep(ring, sec, M['black'], C, 'Steering wheel', closed=True)
    K.tube([c, c + Vector((0.28, 0, -0.14))], 0.03, M['black'], C, 'Steering column')
    for a in (0, math.pi, 1.5 * math.pi):
        K.tube([c, c + Vector((-0.18 * math.sin(a) * math.cos(t), 0.18 * math.cos(a), 0.18 * math.sin(a) * math.sin(t)))], 0.012, M['black'], C, f'Spoke {a:.1f}', 6)


def materials():
    m = K.material
    grey = LV['body']
    return dict(
        paint=m('Paint body', grey, 0.34, coat=0.22), roof=m('Paint roof', **LV['roof']), lining=m('Lining', (0.32, 0.31, 0.29), 0.8),
        glass=m('Glass', (0.03, 0.05, 0.055), 0.03, alpha=0.45), rubber=m('Rubber', (0.012, 0.012, 0.012), 0.6), black=m('Black plastic', (0.022, 0.022, 0.024), 0.5),
        dark=m('Dark', (0.008, 0.008, 0.009), 0.8), bright=m('Bright metal', (0.78, 0.79, 0.80), 0.18, metal=1.0), steel=m('Wheel silver', (0.60, 0.61, 0.63), 0.35, metal=0.7),
        seam=m('Panel gap', (0.012, 0.012, 0.013), 0.8), recess=m('Plate recess', tuple(c * 0.7 for c in grey), 0.4), wire=m('Demister', (0.25, 0.13, 0.06), 0.5),
        lens=m('Lamp lens', (0.86, 0.88, 0.88), 0.06, coat=1.0), amber=m('Amber lens', (0.80, 0.22, 0.015), 0.12, coat=1.0), tail=m('Red lens', (0.20, 0.004, 0.006), 0.12, coat=1.0),
        fog=m('Bumper lamp', (0.75, 0.55, 0.08), 0.15, coat=1.0), tyre=m('Tyre', (0.016, 0.016, 0.017), 0.85), mirror_glass=m('Mirror glass', (0.8, 0.83, 0.86), 0.03, metal=1.0),
        plate_front=m('Plate front', (0.86, 0.86, 0.84), 0.4), plate_rear=m('Plate rear', (0.88, 0.62, 0.03), 0.4), sign=m('Roof sign', (0.85, 0.85, 0.83), 0.35),
        carpet=m('Carpet', (0.03, 0.03, 0.032), 0.9), trim=m('Trim', (0.05, 0.05, 0.055), 0.6), seat=m('Seat', (0.09, 0.09, 0.10), 0.6),
        white_ink=m('Lettering white', (0.85, 0.85, 0.84), 0.4), ink=m('Lettering sign', LV.get('ink', grey), 0.4), black_ink=m('Lettering black', (0.01, 0.01, 0.01), 0.5),
        red_ink=m('Lettering red', (0.6, 0.02, 0.02), 0.5), grey_ink=m('Lettering grey', (0.30, 0.32, 0.34), 0.5),
        ground=m('Ground', (0.55, 0.56, 0.57), 0.9))


VIEWS = {   # look, metres across, target, picture
    'front': ((1, 0, 0), 2.3, (0, 0, 0.80), (800, 640)), 'rear': ((-1, 0, 0), 2.3, (0, 0, 0.80), (800, 640)),
    'nearside': ((0, 1, 0), 5.0, (0, 0, 0.80), (1600, 640)), 'offside': ((0, -1, 0), 5.0, (0, 0, 0.80), (1600, 640)),
    'top': ((0, 0, 1), 5.0, (0, 0, 0.5), (1600, 640)), 'under': None,
    'a_front_near': ((1, 0.85, 0.42), 9.5, (0, 0, 0.66), (1600, 1000), 62), 'a_front_off': ((1, -0.85, 0.42), 9.5, (0, 0, 0.66), (1600, 1000), 62),
    'a_rear_near': ((-1, 0.85, 0.42), 9.5, (0, 0, 0.66), (1600, 1000), 62), 'a_rear_off': ((-1, -0.85, 0.42), 9.5, (0, 0, 0.66), (1600, 1000), 62),
}
if __name__ == '__main__':
    K.reset_scene(SAMPLES)
    coll = build()
    lo = [min((o.matrix_world @ v.co)[k] for o in coll.objects if o.name not in ('Aerial',) and 'Mirror' not in o.name for v in o.data.vertices) for k in range(3)]
    hi = [max((o.matrix_world @ v.co)[k] for o in coll.objects if o.name not in ('Aerial', 'Roof sign', 'Sign foot') and 'Mirror' not in o.name for v in o.data.vertices) for k in range(3)]
    print('BUMPERS', [[round(min(v.co.x for v in bpy.data.objects[n].data.vertices), 4), round(max(v.co.x for v in bpy.data.objects[n].data.vertices), 4), round(max(v.co.y for v in bpy.data.objects[n].data.vertices), 4)] for n in ('Front bumper', 'Rear bumper')])
    print('SIZE', [round(h - l, 3) for l, h in zip(lo, hi)], 'low', round(lo[2], 3), 'faces', sum(len(o.data.polygons) for o in coll.objects))
    if '--no-save' not in A:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'taxi.blend'), compress=True)
        bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, f'taxi_{LIVERY}.glb'), export_format='GLB', export_apply=True)
    if '--no-render' not in A:
        K.stage(LENGTH, bpy.data.materials['Ground'])
        for nm, v in VIEWS.items():
            if v and (not ONLY or nm in ONLY):
                K.shoot(os.path.join(OUT, nm + '.png'), *v)
