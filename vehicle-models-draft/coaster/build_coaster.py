"""The Hong Kong public light bus: Toyota Coaster (B50), true to scale.
python build_coaster.py [--livery greyA|greyB] [--samples N] [--only name,name] [--no-render] [--no-save]
Two versions of one body: A - the roof box with the destination, a raised roof, body-coloured front bumper, sliding windows;
B - no box, black bumpers, five plain windows a side.
Writes out/<livery>/coaster.blend, coaster_<livery>.glb and the pictures.

Published: 6,990 x 2,025 x 2,580 mm, wheelbase 3,935 mm (README.md has the sources). Everything else is a proportion
judged by eye until a drawing or square-on photographs are traced.
"""
import math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'kit'))
import vehicle_kit as K
from vehicle_kit import Vector, bmesh, box, bpy, curve, grown, patch, plan, ribbon, rounded, smooth_line, split, sweep

A = sys.argv[1:]
arg = lambda n, d: type(d)(A[A.index(n) + 1]) if n in A else d
LIVERY, SAMPLES, ONLY = arg('--livery', 'greyA'), arg('--samples', 32), [x for x in arg('--only', '').split(',') if x]
OUT = os.path.join(HERE, 'out', LIVERY); os.makedirs(OUT, exist_ok=True)
GREY = (0.42, 0.43, 0.44)
LIVERIES = {'greyA': dict(version='A', body=GREY, roof=GREY), 'greyB': dict(version='B', body=GREY, roof=GREY)}
LV = LIVERIES[LIVERY]
VA = LV['version'] == 'A'

# ── sizes ──
LENGTH, WIDTH, HEIGHT, WHEELBASE = 6.990, 2.025, 2.580, 3.935
END = LENGTH / 2
FRONT_AXLE = END - 1.165                            # overhangs 1.165 and 1.890 (by eye)
REAR_AXLE = FRONT_AXLE - WHEELBASE
WHEEL_R, WHEEL_W, WHEEL_OUT, ARCH_R = 0.380, 0.190, 0.945, 0.440
ROOF_LINE = 2.125                                   # the roof's colour starts here
half_z = curve([(0.34, 0.970), (0.50, 0.992), (0.80, 1.003), (1.15, 1.003), (1.35, 0.996), (1.75, 0.958), (2.10, 0.914), (2.24, 0.888), (2.35, 0.842), (2.43, 0.775), (2.48, 0.690), (2.505, 0.590)])
front_z = curve([(0.34, 3.361), (0.48, 3.403), (0.72, 3.403), (0.95, 3.376), (1.12, 3.331), (1.28, 3.266), (1.70, 3.076), (2.08, 2.903), (2.24, 2.806), (2.35, 2.701), (2.43, 2.571), (2.48, 2.431), (2.505, 2.291)])
rear_z = curve([(0.34, -3.390), (0.55, -3.418), (1.10, -3.418), (1.50, -3.392), (2.08, -3.325), (2.24, -3.285), (2.35, -3.215), (2.43, -3.120), (2.48, -3.010), (2.505, -2.900)])
taper = curve([(-3.4, 0.030), (-2.7, 0.006), (-2.0, 0.0), (1.8, 0.0), (2.5, 0.014), (3.0, 0.050), (3.4, 0.090)])
WAIST, HEAD = 1.335, 2.045                          # the side windows' foot and head
CAB = rounded([(2.985, 1.215), (2.760, 1.215), (2.000, WAIST), (2.000, HEAD), (2.640, HEAD)], [0.04, 0.10, 0.04, 0.04, 0.07])
DOOR = (1.860, 1.105)                               # the passengers' door, nearside, behind the front wheel
PANES = {'A': {1: [(1.00, 0.02), (-0.03, -1.11), (-1.16, -2.24), (-2.29, -3.10)], -1: [(1.78, 0.60), (0.55, -0.63), (-0.68, -1.86), (-1.91, -3.10)]},
         'B': {1: [(1.00, 0.20), (0.15, -0.65), (-0.70, -1.50), (-1.55, -2.30), (-2.35, -3.10)], -1: [(1.78, 0.84), (0.79, -0.16), (-0.21, -1.14), (-1.19, -2.12), (-2.17, -3.10)]}}[LV['version']]
SCREEN = rounded([(-0.865, 1.285), (0.865, 1.285), (0.785, 2.035), (-0.785, 2.035)], 0.09)
BACK = rounded([(-0.760, 1.335), (0.760, 1.335), (0.705, 2.000), (-0.705, 2.000)], 0.08)


def shell():
    zs = [0.34, 0.37, 0.42, 0.50, 0.60, 0.70, 0.80, 0.90, 1.00, 1.10, 1.20, 1.30, 1.40, 1.50, 1.60, 1.70, 1.80, 1.90, 2.00, 2.08, 2.14, 2.20, 2.26, 2.31, 2.355, 2.395, 2.43, 2.457, 2.48, 2.495, 2.505]
    rows = []
    for z in zs:
        r = 0.27 if z < 2.2 else 0.27 + (z - 2.2) * 0.4
        rows.append([(x, y, z) for x, y in plan(front_z(z), rear_z(z), lambda x: half_z(z) - taper(x), r, 0.17 + max(0, z - 2.2) * 0.5, 0.125, 0.045)])
    return K.loft(rows, lambda x, y, yi: 0.068 * ((yi / 0.59) ** 2 - (y / 0.59) ** 2), across=22)


def arch(cx, r=ARCH_R, n=30):
    return [(cx + r * math.cos(a), WHEEL_R + r * math.sin(a)) for a in (math.pi * k / n for k in range(n + 1))]


def build():
    M = materials()
    C = bpy.data.collections.new('Coaster'); bpy.context.scene.collection.children.link(C)
    plan.sides = 120
    body = shell()
    S = K.solid
    seam = lambda line, view, sign, nm, w=0.008: ribbon(body, line, view, sign, w, M['seam'], C, nm, lift=0.0006)
    sides = ((1, 'N'), (-1, 'O'))
    front, back = (lambda c: c.x > 2.6), (lambda c: c.x < -2.9)

    # ── the shell: arches and windows cut out, the roof its own colour ──
    bm = body.bm.copy()
    cut = lambda poly, view, sg: bmesh.ops.delete(bm, geom=split(bm, poly, view, sg), context='FACES')
    pane = lambda x0, x1: box(min(x0, x1), WAIST, max(x0, x1), HEAD, 0.045)
    panes = {sg: [(f'{i}', pane(*p)) for i, p in enumerate(PANES[sg])] + [('cab', CAB)] for sg in (1, -1)}
    leaf = lambda i: (DOOR[0] - 0.045 - i * 0.365, DOOR[0] - 0.045 - i * 0.365 - 0.300)
    for i in (0, 1):
        panes[1].append((f'door{i}', box(leaf(i)[1], 0.98, leaf(i)[0], 1.985, 0.05)))
    for sg in (1, -1):
        for cx in (FRONT_AXLE, REAR_AXLE):
            cut(arch(cx) + [(cx - ARCH_R, 0.2), (cx + ARCH_R, 0.2)], 'side', sg)
        for _, p in panes[sg]:
            cut(p, 'side', sg)
    cut(SCREEN, 'end', 1); cut(BACK, 'end', -1)
    inner = bm.copy()
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-5, plane_co=(0, 0, ROOF_LINE), plane_no=(0, 0, 1))
    for f in bm.faces:
        f.material_index = 1 if f.calc_center_median().z > ROOF_LINE else 0
    K.finish(bm, 'Body', [M['paint'], M['roof']], C, body)
    for v, n in {v: body.normal(v.co) for v in inner.verts}.items():
        v.co -= n * 0.030
    K.finish(inner, 'Lining', M['lining'], C, body, flip=True)
    for sg, sn in sides:
        ribbon(body, [(2.70, ROOF_LINE), (-3.24, ROOF_LINE)], 'side', sg, 0.020, M['roof'], C, f'Drip rail {sn}', lift=0.010)

    # ── glass ──
    for sg, sn in sides:
        x0, x1 = PANES[sg][0][0], PANES[sg][-1][1]
        patch(body, box(x1 - 0.035, WAIST - 0.035, x0 + 0.035, HEAD + 0.035, 0.06), 'side', sg, M['rubber'], C, f'Window band {sn}', lift=0.0015, holes=[p for n, p in panes[sg] if n.isdigit()])
        patch(body, grown(CAB, 0.032), 'side', sg, M['rubber'], C, f'Cab band {sn}', lift=0.0015, holes=[CAB])
        for nm, p in panes[sg]:
            patch(body, p, 'side', sg, M['glass'], C, f'Glass {nm} {sn}', lift=-0.008)
            if VA and nm.isdigit():                 # sliding windows: a bright bar down the middle, a rail across the head
                a, b = PANES[sg][int(nm)]
                m = (a + b) / 2
                ribbon(body, [(m, WAIST + 0.01), (m, HEAD - 0.01)], 'side', sg, 0.024, M['bright'], C, f'Slider {nm} {sn}', lift=0.002)
            if not VA and nm.isdigit():             # the tilting upper light
                a, b = PANES[sg][int(nm)]
                ribbon(body, [(a - 0.02, HEAD - 0.20), (b + 0.02, HEAD - 0.20)], 'side', sg, 0.014, M['rubber'], C, f'Light bar {nm} {sn}', lift=0.001)
        ribbon(body, [(2.52, WAIST - 0.07), (2.52, HEAD)], 'side', sg, 0.026, M['rubber'], C, f'Cab bar {sn}', lift=0.001)
    for p, sg, nm in ((SCREEN, 1, 'Windscreen'), (BACK, -1, 'Rear screen')):
        patch(body, p, 'end', sg, M['glass'], C, nm, lift=-0.007)
        ribbon(body, p, 'end', sg, 0.050, M['rubber'], C, nm + ' rubber', lift=0.004, closed=True, step=0.03)

    # ── the passengers' door: two folding leaves ──
    x0, x1 = DOOR
    ribbon(body, [(x0, 0.385), (x0, 2.075), (x1, 2.075), (x1, 0.385)], 'side', 1, 0.020, M['rubber'], C, 'Door frame', lift=0.002)
    ribbon(body, [((x0 + x1) / 2, 0.385), ((x0 + x1) / 2, 2.075)], 'side', 1, 0.030, M['rubber'], C, 'Door meeting edge', lift=0.004)
    for i in (0, 1):
        a, b = leaf(i)
        ribbon(body, box(b, 0.98, a, 1.985, 0.05), 'side', 1, 0.024, M['rubber'], C, f'Door rubber {i}', lift=0.003, closed=True)
        ribbon(body, [((a + b) / 2, 0.62), ((a + b) / 2, 0.90)], 'side', 1, 0.004, M['seam'], C, f'Door crease {i}')
    patch(body, box(x1 + 0.01, 0.375, x0 - 0.01, 0.415), 'side', 1, M['bright'], C, 'Door step edge', lift=0.006)
    # ── the driver's door, offside ──
    seam([(1.93, 2.085), (1.93, 1.0), (1.925, 0.62)], 'side', -1, 'Driver door back')
    seam(smooth_line([(3.02, 1.13), (2.93, 1.00), (2.86, 0.86)], 0.03), 'side', -1, 'Driver door front')
    seam([(1.93, 2.085), (2.60, 2.085)], 'side', -1, 'Driver door top')
    patch(body, box(2.02, 1.055, 2.17, 1.115, 0.012), 'side', -1, M['black'], C, 'Driver handle cup', lift=0.001)
    q = body.hit(2.095, 1.09, 'side', -1)
    S('Driver handle', (0.12, 0.022, 0.026), q + Vector((0, -0.008, 0)), M['bright'], C, bevel=0.006)

    # ── sides: feature lines, vents, lamps, flaps ──
    for sg, sn in sides:
        for i, (a, b) in enumerate((((1.05 if sg == 1 else 1.87), REAR_AXLE + ARCH_R + 0.05), (REAR_AXLE - ARCH_R - 0.05, -3.25))):
            seam([(a, 0.900), (b, 0.900)], 'side', sg, f'Skirt line {i} {sn}', 0.006)
        ribbon(body, smooth_line([(REAR_AXLE + ARCH_R + 0.05, 0.900), (REAR_AXLE + 0.33, 0.965), (REAR_AXLE, 0.985), (REAR_AXLE - 0.33, 0.965), (REAR_AXLE - ARCH_R - 0.05, 0.900)], 0.03), 'side', sg, 0.006, M['seam'], C, f'Skirt arch {sn}', lift=0.0006)
        for i, cx in enumerate((FRONT_AXLE, REAR_AXLE)):
            ribbon(body, arch(cx, ARCH_R + 0.010), 'side', sg, 0.026, M['paint'], C, f'Arch lip {i} {sn}', lift=0.010)
        vx = 0.36 if sg == 1 else 0.72
        patch(body, box(vx - 0.29, 0.520, vx + 0.29, 0.790, 0.02), 'side', sg, M['dark'], C, f'Vent {sn}', lift=0.001)
        for k in range(8):
            z = 0.545 + k * 0.0315
            ribbon(body, [(vx - 0.28, z), (vx + 0.28, z)], 'side', sg, 0.016, M['paint'], C, f'Vent bar {k} {sn}', lift=0.006)
        ribbon(body, box(vx - 0.30, 0.510, vx + 0.30, 0.800, 0.02), 'side', sg, 0.012, M['paint'], C, f'Vent frame {sn}', lift=0.007, closed=True)
        for i, x in enumerate((2.86, -0.62, -2.98)):
            patch(body, box(x - 0.045, 0.665, x + 0.045, 0.705, 0.008), 'side', sg, M['amber'], C, f'Side lamp {i} {sn}', lift=0.010, edge=0.010)
        for i, (a, b, c, d) in enumerate(((-0.35, 0.52, -0.90, 0.80), (-2.72, 0.95, -2.95, 1.17)) if sg == 1 else ((-0.10, 0.52, -0.70, 0.80),)):
            ribbon(body, box(c, b, a, d, 0.02), 'side', sg, 0.006, M['seam'], C, f'Flap {i} {sn}', lift=0.0006, closed=True)
        seam([(1.80 if sg == -1 else 1.05, 0.44), (REAR_AXLE + ARCH_R + 0.02, 0.44)], 'side', sg, f'Sill {sn}', 0.006)

    # ── the nose ──
    g = rounded([(-0.470, 0.775), (0.470, 0.775), (0.520, 0.900), (-0.520, 0.900)], 0.03)
    patch(body, g, 'end', 1, M['dark'], C, 'Grille', lift=0.002)
    ribbon(body, g, 'end', 1, 0.014, M['black' if VA else 'bright'], C, 'Grille frame', lift=0.010, closed=True)
    for k in range(4):
        z = 0.800 + k * 0.026
        w = 0.465 + (z - 0.775) * 0.4
        ribbon(body, [(-w, z), (w, z)], 'end', 1, 0.010, M['black'], C, f'Grille bar {k}', lift=0.012)
    ring = [(0.062 * math.cos(a), 1.055 + 0.042 * math.sin(a)) for a in (2 * math.pi * k / 28 for k in range(28))]
    ribbon(body, ring, 'end', 1, 0.010, M['bright'], C, 'Badge', lift=0.008, closed=True, step=0.02)
    seam([(-0.72, 1.200), (0.72, 1.200)], 'end', 1, 'Nose panel top')
    for sg in (1, -1):
        s = lambda pts: [(sg * y, z) for y, z in pts]
        clip = lambda x: dict(where=front, clip=(0, x, 1))
        patch(body, rounded(s([(0.500, 0.752), (0.990, 0.745), (0.990, 0.948), (0.545, 0.925)]), 0.025), 'end', 1, M['rubber'], C, f'Lamp bed {sg}', lift=0.003, **clip(3.035))
        patch(body, rounded(s([(0.516, 0.765), (0.765, 0.762), (0.765, 0.926), (0.556, 0.914)]), 0.022), 'end', 1, M['lens'], C, f'Head lens {sg}', lift=0.014, edge=0.013, where=front)
        patch(body, rounded(s([(0.778, 0.762), (0.985, 0.758), (0.985, 0.936), (0.778, 0.926)]), 0.018), 'end', 1, M['lens'], C, f'Corner lens {sg}', lift=0.014, edge=0.013, **clip(3.047))
        for y, r in ((0.645, 0.062), (0.728, 0.030)):
            circ = [(sg * y + r * math.cos(a), 0.842 + r * math.sin(a)) for a in (2 * math.pi * k / 24 for k in range(24))]
            ribbon(body, circ, 'end', 1, 0.006, M['bright'], C, f'Reflector {sg} {y}', lift=0.0165, closed=True, step=0.02)
        patch(body, rounded(s([(0.800, 0.790), (0.900, 0.790), (0.900, 0.900), (0.800, 0.898)]), 0.02), 'end', 1, M['amber'], C, f'Indicator bulb {sg}', lift=0.0155, where=front)
        patch(body, box(min(sg * 0.64, sg * 0.78), 0.445, max(sg * 0.64, sg * 0.78), 0.515, 0.012), 'end', 1, M['fog'], C, f'Bumper lamp {sg}', lift=0.052 if VA else 0.056, edge=0.02, where=front)

    # ── bumpers ──
    def end_line(z, fr, dx, stop):
        pts = plan(front_z(z) + (dx if fr else 0), rear_z(z) + (0 if fr else dx), lambda x: half_z(z) - taper(x), 0.27, 0.17, 0.125, 0.045)
        half = [(x, y, z) for x, y in pts if (x > stop if fr else x < stop)]
        off = [(x, -y, z) for x, y, z in half]
        return off[::-1] + half[1:] if fr else half + off[::-1][1:]
    thin = lambda o: 0.72 + 0.28 * min(1, abs(o.x) * 1.5)
    fsec = [(0.0, 0.0), (0.030, 0.004), (0.046, 0.030), (0.050, 0.120), (0.050, 0.270), (0.040, 0.315), (0.014, 0.330), (0.0, 0.332)]
    rsec = [(0.0, 0.0), (0.045, 0.004), (0.062, 0.030), (0.066, 0.100), (0.066, 0.190), (0.056, 0.222), (0.0, 0.232)]
    sweep(end_line(0.385, True, 0.0, FRONT_AXLE + ARCH_R + 0.03), fsec, M['paint' if VA else 'black'], C, 'Front bumper', depth=thin)
    sweep(end_line(0.385, False, 0.0, REAR_AXLE - ARCH_R - 0.52), rsec, M['black'], C, 'Rear bumper', depth=thin)
    fx = max(v.co.x for v in bpy.data.objects['Front bumper'].data.vertices)
    if VA:
        S('Intake', (0.01, 0.86, 0.060), (fx - 0.004, 0, 0.435), M['dark'], C, bevel=0.004)
    S('Front plate', (0.008, 0.430, 0.110), (fx + 0.004, 0, 0.580 if VA else 0.520), M['plate_front'], C, bevel=0.002)

    # ── the tail: the emergency door, lamps ──
    seam([(0.610, 0.640), (0.610, 1.250)], 'end', -1, 'Emergency door left'); seam([(-0.610, 0.640), (-0.610, 1.250)], 'end', -1, 'Emergency door right')
    seam([(-0.610, 0.640), (0.610, 0.640)], 'end', -1, 'Emergency door foot')
    for sg in (1, -1):
        s = lambda y0, z0, y1, z1, r=0.010: box(min(sg * y0, sg * y1), z0, max(sg * y0, sg * y1), z1, r)
        patch(body, s(0.780, 0.690, 0.990, 1.130, 0.02), 'end', -1, M['rubber'], C, f'Tail bed {sg}', lift=0.003, where=back, clip=(0, -3.300, -1))
        for nm, z0, z1, m in (('Tail indicator', 0.985, 1.118, 'amber'), ('Tail lamp', 0.815, 0.975, 'tail'), ('Reverse lamp', 0.702, 0.805, 'lens')):
            patch(body, s(0.790, z0, 0.985, z1), 'end', -1, M[m], C, f'{nm} {sg}', lift=0.016, edge=0.015, where=back, clip=(0, -3.309, -1))
        patch(body, s(0.60, 2.165, 0.66, 2.195, 0.008), 'end', -1, M['tail'], C, f'High lamp {sg}', lift=0.010, edge=0.008, where=back)
    q = body.hit(0, 0.83, 'end', -1)
    patch(body, box(-0.27, 0.745, 0.27, 0.915, 0.02), 'end', -1, M['recess'], C, 'Plate recess', lift=0.0015)
    S('Rear plate', (0.008, 0.430, 0.110), q + Vector((-0.010, 0, 0)), M['plate_rear'], C, bevel=0.002)
    S('Rear handle', (0.03, 0.12, 0.035), body.hit(-0.50, 1.08, 'end', -1) + Vector((-0.012, 0, 0)), M['black'], C, bevel=0.008)
    patch(body, box(-0.27, 2.140, 0.27, 2.205, 0.02), 'end', -1, M['dark'], C, 'Rear vent', lift=0.002)
    for k in range(3):
        ribbon(body, [(-0.26, 2.155 + k * 0.018), (0.26, 2.155 + k * 0.018)], 'end', -1, 0.007, M['roof'], C, f'Rear vent bar {k}', lift=0.007)
    K.tube([(-3.0, -0.60, 0.33), (-3.30, -0.62, 0.32), (-3.44, -0.62, 0.31)], 0.030, M['steel'], C, 'Exhaust')

    roof(M, C, body)

    # ── mirrors and wipers ──
    for sg, sn in sides:
        q = body.hit(2.93, 1.255, 'side', sg)
        head = q + Vector((0.16, sg * 0.165, 0.10))
        K.tube([q + Vector((0, -sg * 0.01, -0.02)), q + Vector((0.09, sg * 0.09, 0.0)), head + Vector((0, 0, -0.10))], 0.012, M['black'], C, f'Mirror arm {sn}', 8)
        K.tube([q + Vector((-0.02, -sg * 0.01, 0.10)), q + Vector((0.08, sg * 0.09, 0.14)), head + Vector((0, 0, 0.08))], 0.010, M['black'], C, f'Mirror stay {sn}', 8)
        S(f'Mirror {sn}', (0.075, 0.185, 0.320), head, M['black'], C, bevel=0.030, rot=(0, 0, sg * math.radians(-10)))
        S(f'Mirror glass {sn}', (0.004, 0.155, 0.285), head + Vector((-0.0385, sg * 0.0065, 0)), M['mirror_glass'], C, bevel=0.001, rot=(0, 0, sg * math.radians(-10)))
    for i, (y0, y1) in enumerate(((-0.08, -0.72), (0.66, 0.04))):
        pts = [body.hit(y0 + (y1 - y0) * k / 8, 1.315 + 0.050 * k / 8, 'end', 1) for k in range(9)]
        pts = [p + body.normal(p) * 0.018 for p in pts]
        K.tube(pts, 0.008, M['black'], C, f'Wiper blade {i}', 6)
        b = body.hit(y0 - 0.02, 1.225, 'end', 1)
        K.tube([b, b + body.normal(b) * 0.03, pts[4] + Vector((0.012, 0, 0.004))], 0.009, M['black'], C, f'Wiper arm {i}', 6)

    wheels(M, C)
    # ── under and inside ──
    for i, (a, b) in enumerate(((3.00, FRONT_AXLE + ARCH_R), (FRONT_AXLE - ARCH_R, REAR_AXLE + ARCH_R), (REAR_AXLE - ARCH_R, -3.24))):
        S(f'Floor pan {i}', (abs(a - b), 1.76, 0.05), ((a + b) / 2, 0, 0.385), M['dark'], C)
    S('Chassis', (6.3, 1.05, 0.12), (0, 0, 0.44), M['dark'], C)
    interior(M, C)
    return C


def roof(M, C, body):
    S = K.solid
    if VA:
        # the raised roof: a shallow cover from the destination box to a lip over the rear screen
        rows = []
        for inset, z in ((0.0, 2.36), (0.0, 2.505), (0.006, 2.527), (0.020, 2.545), (0.045, 2.556), (0.080, 2.562)):
            rows.append([(x, y, z) for x, y in plan(2.52 - inset, -3.06 + inset, lambda x: 0.745 - inset, 0.10, 0.10, 0.03, 0.02)])
        cover = K.loft(rows, lambda x, y, yi: 0.010 * ((yi / 0.665) ** 2 - (y / 0.665) ** 2))
        K.finish(cover.bm.copy(), 'Roof cover', M['roof'], C, cover)
        for k in range(-3, 4):
            ribbon(cover, [(2.30, k * 0.185), (-2.78, k * 0.185)], 'top', 1, 0.022, M['roof'], C, f'Roof rib {k}', lift=0.007)
        ribbon(cover, [(-2.86, -0.62), (-2.86, 0.62)], 'top', 1, 0.010, M['seam'], C, 'Roof lip seam')
        ribbon(cover, [(1.55, -0.64), (1.55, 0.64)], 'top', 1, 0.008, M['seam'], C, 'Roof joint')
        # the destination box: its face leans back a little less than the windscreen
        bm = bmesh.new()
        sec = [(2.905, 2.100), (2.975, 2.150), (2.915, 2.450), (2.875, 2.512), (2.800, 2.550), (2.40, 2.566), (2.40, 2.100)]
        rowsv = []
        for y, k in ((-0.800, 0.0), (-0.785, 0.55), (-0.750, 0.85), (-0.700, 1.0), (0.700, 1.0), (0.750, 0.85), (0.785, 0.55), (0.800, 0.0)):
            rowsv.append([bm.verts.new((2.40 + (x - 2.40) * (0.86 + 0.14 * k), y, 2.100 + (z - 2.100) * (0.80 + 0.20 * k))) for x, z in sec])
        for a, b in zip(rowsv, rowsv[1:]):
            for i in range(len(sec)):
                bm.faces.new((a[i], a[(i + 1) % len(sec)], b[(i + 1) % len(sec)], b[i]))
        bm.faces.new(rowsv[0]); bm.faces.new(rowsv[-1][::-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        ob = K.finish(bm, 'Destination box', M['roof'], C); ob.data.set_sharp_from_angle(angle=math.radians(32))
        up = Vector((2.915 - 2.975, 0, 2.450 - 2.150)).normalized()
        out = Vector((up.z, 0, -up.x))
        mid = Vector((2.945, 0, 2.300))
        tilt = (0, -math.atan2(-up.x, up.z), 0)
        S('Destination frame', (0.020, 1.330, 0.262), mid + out * 0.004, M['black'], C, bevel=0.008, rot=tilt)
        S('Destination blind', (0.010, 1.260, 0.215), mid + out * 0.012, M['blind'], C, bevel=0.002, rot=tilt)
    else:
        for k in range(-3, 4):
            ribbon(body, [(2.05, k * 0.17), (-2.70, k * 0.17)], 'top', 1, 0.020, M['roof'], C, f'Roof rib {k}', lift=0.007)
        ribbon(body, [(1.62, -0.80), (1.62, 0.80)], 'top', 1, 0.008, M['seam'], C, 'Roof joint')
        p = rounded([(-0.56, 2.165), (0.56, 2.165), (0.54, 2.255), (-0.54, 2.255)], 0.025)
        patch(body, p, 'end', 1, M['dark'], C, 'Front vent', lift=0.003, where=lambda c: c.x > 2.4)
        ribbon(body, p, 'end', 1, 0.016, M['roof'], C, 'Front vent frame', lift=0.012, closed=True)
        for k in range(3):
            ribbon(body, [(-0.54, 2.185 + k * 0.024), (0.54, 2.185 + k * 0.024)], 'end', 1, 0.009, M['black'], C, f'Front vent bar {k}', lift=0.010)


def wheels(M, C):
    r = WHEEL_R
    tyre = [(0.205, 0.010), (0.222, 0.004), (0.290, 0.0), (0.345, -0.006), (0.366, -0.018), (0.376, -0.036), (r, -0.060), (r, -0.130), (0.366, -0.172), (0.30, -0.190), (0.205, -0.182)]
    out = [(0.0, 0.030), (0.052, 0.030), (0.060, 0.022), (0.062, -0.018), (0.086, -0.020), (0.128, -0.014), (0.158, -0.026), (0.178, -0.052), (0.190, -0.052), (0.198, -0.012), (0.205, 0.008), (0.212, 0.014), (0.216, 0.006), (0.210, -0.03)]
    dish = [(0.0, -0.020), (0.058, -0.020), (0.066, -0.030), (0.070, -0.105), (0.120, -0.112), (0.155, -0.102), (0.178, -0.088), (0.190, -0.050), (0.198, -0.012), (0.205, 0.008), (0.212, 0.014), (0.216, 0.006), (0.210, -0.03)]
    for nm, cx in (('front', FRONT_AXLE), ('rear', REAR_AXLE)):
        for sg, sn in ((1, 'N'), (-1, 'O')):
            c = (cx, sg * WHEEL_OUT, r)
            K.lathe(tyre, c, sg, M['tyre'], C, f'Tyre {nm} {sn}')
            K.lathe(out if nm == 'front' else dish, c, sg, M['steel'], C, f'Rim {nm} {sn}')
            if nm == 'rear':                                  # twin tyres
                K.lathe(tyre, (cx, sg * (WHEEL_OUT - 0.215), r), sg, M['tyre'], C, f'Inner tyre {sn}')
            y0, rh = (-0.036, 0.166) if nm == 'front' else (-0.0945, 0.160)
            for k in range(8):
                a = math.radians(22.5 + 45 * k)
                K.lathe([(0.0, 0.004), (0.017, 0.004), (0.017, -0.004)], (cx + rh * math.cos(a), sg * (WHEEL_OUT + y0 + 0.004), r + rh * math.sin(a)), sg, M['dark'], C, f'Rim hole {nm} {sn} {k}', 14)
            for k in range(6):
                a = math.radians(60 * k)
                yn = -0.017 if nm == 'front' else -0.110
                K.lathe([(0.0, 0.018), (0.011, 0.018), (0.012, 0.0)], (cx + 0.103 * math.cos(a), sg * (WHEEL_OUT + yn), r + 0.103 * math.sin(a)), sg, M['steel'], C, f'Wheel nut {nm} {sn} {k}', 6)
            well = K.lathe([(0.0, -0.45), (ARCH_R + 0.014, -0.45), (ARCH_R + 0.014, 0.020)], c, sg, M['dark'], C, f'Wheel well {nm} {sn}', 40)
            wm = bmesh.new(); wm.from_mesh(well.data)
            bmesh.ops.bisect_plane(wm, geom=wm.verts[:] + wm.edges[:] + wm.faces[:], plane_co=(0, 0, 0.365), plane_no=(0, 0, -1), clear_outer=True)
            wm.to_mesh(well.data); wm.free()
            K.solid(f'Mud flap {nm} {sn}', (0.012, 0.22, 0.25), (cx - ARCH_R - 0.002, sg * 0.855, 0.315), M['black'], C, bevel=0.003)


def interior(M, C):
    S = K.solid
    S('Cabin floor', (6.1, 1.86, 0.03), (-0.15, 0, 0.86), M['floor'], C)
    S('Dashboard', (0.46, 1.74, 0.30), (2.92, 0, 1.12), M['trim'], C, bevel=0.06)
    S('Instrument hood', (0.24, 0.50, 0.09), (2.76, -0.44, 1.295), M['trim'], C, bevel=0.03)
    S('Engine box', (0.80, 0.52, 0.30), (2.10, 0.02, 1.0), M['trim'], C, bevel=0.05)
    seat = lambda x, y, w, nm, m='seat': (S(nm + ' cushion', (0.42, w, 0.13), (x, y, 1.12), M[m], C, bevel=0.04), S(nm + ' back', (0.11, w, 0.62), (x - 0.25, y, 1.44), M[m], C, bevel=0.04, rot=(0, math.radians(-10), 0)),
                                          S(nm + ' foot', (0.26, w * 0.6, 0.22), (x, y, 0.97), M['trim'], C))
    seat(2.10, -0.48, 0.50, 'Driver')
    # sixteen passengers: two and one to a row, four across the back
    for i, x in enumerate((0.72, -0.12, -0.96, -1.80)):
        seat(x, -0.50, 0.84, f'Pair {i}')
        if i or True:
            seat(x, 0.66, 0.42, f'Single {i}')
    seat(-2.72, 0, 1.72, 'Back row')
    c, t = Vector((2.58, -0.48, 1.36)), math.radians(38)
    ring = [c + Vector((-0.205 * math.sin(a) * math.cos(t), 0.205 * math.cos(a), 0.205 * math.sin(a) * math.sin(t))) for a in (2 * math.pi * k / 32 for k in range(32))]
    sweep(ring, [(0.014 * math.cos(2 * math.pi * k / 8), 0.014 * math.sin(2 * math.pi * k / 8)) for k in range(8)], M['black'], C, 'Steering wheel', closed=True)
    K.tube([c, c + Vector((0.16, 0, -0.22))], 0.03, M['black'], C, 'Steering column')
    for a in (0, math.pi, 1.5 * math.pi):
        K.tube([c, c + Vector((-0.2 * math.sin(a) * math.cos(t), 0.2 * math.cos(a), 0.2 * math.sin(a) * math.sin(t)))], 0.012, M['black'], C, f'Spoke {a:.1f}', 6)
    S('Speed display', (0.06, 0.34, 0.12), (1.95, -0.10, 2.10), M['black'], C, bevel=0.01)      # facing the passengers, as the law asks
    K.tube([(1.02, 0.80, 0.90), (1.02, 0.80, 2.15)], 0.015, M['bright'], C, 'Door pole')


def materials():
    m = K.material
    body = LV['body']
    return dict(
        paint=m('Paint body', body, 0.36, coat=0.22), roof=m('Paint roof', LV['roof'], 0.36, coat=0.22), lining=m('Lining', (0.50, 0.49, 0.46), 0.8),
        glass=m('Glass', (0.03, 0.05, 0.055), 0.03, alpha=0.45), rubber=m('Rubber', (0.012, 0.012, 0.012), 0.6), black=m('Black plastic', (0.022, 0.022, 0.024), 0.5),
        dark=m('Dark', (0.008, 0.008, 0.009), 0.8), bright=m('Bright metal', (0.78, 0.79, 0.80), 0.2, metal=1.0), steel=m('Wheel silver', (0.60, 0.61, 0.63), 0.38, metal=0.6),
        seam=m('Panel gap', (0.012, 0.012, 0.013), 0.8), recess=m('Plate recess', tuple(c * 0.7 for c in body), 0.4),
        lens=m('Lamp lens', (0.86, 0.88, 0.88), 0.06, coat=1.0), amber=m('Amber lens', (0.80, 0.22, 0.015), 0.12, coat=1.0), tail=m('Red lens', (0.42, 0.008, 0.010), 0.12, coat=1.0),
        fog=m('Bumper lamp', (0.70, 0.72, 0.72), 0.12, coat=1.0), tyre=m('Tyre', (0.016, 0.016, 0.017), 0.85), mirror_glass=m('Mirror glass', (0.8, 0.83, 0.86), 0.03, metal=1.0),
        plate_front=m('Plate front', (0.86, 0.86, 0.84), 0.4), plate_rear=m('Plate rear', (0.88, 0.62, 0.03), 0.4), blind=m('Destination blind', LV.get('blind', (0.12, 0.12, 0.13)), 0.4),
        floor=m('Floor', (0.10, 0.10, 0.11), 0.8), trim=m('Trim', (0.10, 0.10, 0.11), 0.6), seat=m('Seat', LV.get('seat', (0.10, 0.12, 0.16)), 0.6),
        ground=m('Ground', (0.55, 0.56, 0.57), 0.9))


VIEWS = {
    'front': ((1, 0, 0), 3.4, (0, 0, 1.33), (800, 640)), 'rear': ((-1, 0, 0), 3.4, (0, 0, 1.33), (800, 640)),
    'nearside': ((0, 1, 0), 7.3, (0, 0, 1.33), (1600, 640)), 'offside': ((0, -1, 0), 7.3, (0, 0, 1.33), (1600, 640)),
    'top': ((0, 0, 1), 7.3, (0, 0, 0.5), (1600, 640)),
    'a_front_near': ((1, 0.85, 0.42), 14.6, (0, 0, 1.18), (1600, 1000), 62), 'a_front_off': ((1, -0.85, 0.42), 14.6, (0, 0, 1.18), (1600, 1000), 62),
    'a_rear_near': ((-1, 0.85, 0.42), 14.6, (0, 0, 1.18), (1600, 1000), 62), 'a_rear_off': ((-1, -0.85, 0.42), 14.6, (0, 0, 1.18), (1600, 1000), 62),
}
if __name__ == '__main__':
    K.reset_scene(SAMPLES)
    coll = build()
    pts = [o.matrix_world @ v.co for o in coll.objects if 'Mirror' not in o.name for v in o.data.vertices]
    print('SIZE', [(round(min(p[k] for p in pts), 3), round(max(p[k] for p in pts), 3)) for k in range(3)], 'faces', sum(len(o.data.polygons) for o in coll.objects))
    if '--no-save' not in A:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'coaster.blend'), compress=True)
        bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, f'coaster_{LIVERY}.glb'), export_format='GLB', export_apply=True)
    if '--no-render' not in A:
        K.stage(LENGTH, bpy.data.materials['Ground'])
        for nm, v in VIEWS.items():
            if not ONLY or nm in ONLY:
                K.shoot(os.path.join(OUT, nm + '.png'), *v)
