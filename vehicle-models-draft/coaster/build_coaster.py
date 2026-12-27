"""The Hong Kong public light bus: Toyota Coaster, true to scale, in two generations.
python build_coaster.py [--livery greyC|greyA|greyB] [--samples N] [--only name,name] [--no-render] [--no-save]
greyC - the current Coaster (B70) with the destination box, 19 seats
greyA - the older Coaster (B50) with the destination box, 16 seats
greyB - the older one without the box, black bumpers (kept for school buses)
Writes out/<livery>/coaster.blend, coaster_<livery>.glb and the pictures.

Published: B70 6,990 x 2,080 x 2,635 mm; B50 6,990 x 2,025 x 2,580 mm; wheelbase 3,935 mm (README.md has the sources).
The B70's windows, doors, lamps and box are measured from two street photographs solved together against those sizes;
the B50's from a head-on photograph, one of its roof and nearside, and several of its tail.
"""
import math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'kit'))
import vehicle_kit as K
from vehicle_kit import Vector, bmesh, box, bpy, curve, grown, patch, plan, ribbon, rounded, smooth_line, split, sweep

A = sys.argv[1:]
arg = lambda n, d: type(d)(A[A.index(n) + 1]) if n in A else d
LIVERY, SAMPLES, ONLY = arg('--livery', 'greyC'), arg('--samples', 32), [x for x in arg('--only', '').split(',') if x]
OUT = os.path.join(HERE, 'out', LIVERY); os.makedirs(OUT, exist_ok=True)
GREY = (0.42, 0.43, 0.44)
BLACK = (0.022, 0.022, 0.024)
LIVERIES = {'greyC': dict(new=True, box=True, body=GREY, roof=GREY, bumper=GREY),
            'greyA': dict(new=False, box=True, body=GREY, roof=GREY, bumper=GREY),
            'greyB': dict(new=False, box=False, body=GREY, roof=GREY, bumper=BLACK)}
CREAM, RED, GREEN, WHITE = (0.80, 0.69, 0.40), (0.42, 0.012, 0.022), (0.008, 0.28, 0.095), (0.86, 0.86, 0.84)
YELLOW, BLUE, INK = (0.85, 0.56, 0.05), (0.02, 0.10, 0.42), (0.02, 0.02, 0.022)
# cards on the red vans' windscreens: y0, z0, y1, z1, card, ink, words, arrows (the reader's right is +y)
LIVERIES.update({
    'redNew': dict(new=True, box=True, body=CREAM, roof=RED, bumper=CREAM, plate='WB 3128', seat=(0.05, 0.07, 0.14), led=True, blind=(0.012, 0.012, 0.014), sign=[('香港仔 華富邨', 0, 2.522, 0.170, 0.88), ('ABERDEEN   WAH FU EST.', 0, 2.373, 0.055, 0.74)],
                   cards=[(-0.80, 1.405, -0.08, 1.575, WHITE, BLUE, '香港仔', True), (0.00, 1.405, 0.36, 1.600, WHITE, RED, '華富邨', False), (0.40, 1.405, 0.79, 1.530, YELLOW, RED, '薄扶林道', False), (0.40, 1.565, 0.74, 1.690, GREEN, WHITE, '瑪麗醫院', False), (0.02, 1.635, 0.34, 1.750, RED, WHITE, '香港大學', False)], back=('香港仔', WHITE, RED)),
    'greenNew': dict(new=True, box=True, body=CREAM, roof=GREEN, bumper=GREEN, plate='VC 2683', seat=(0.20, 0.018, 0.025), led=True, blind=(0.012, 0.012, 0.014), sign=[('51S', -0.305, 2.489, 0.215, 0.31), ('香港仔', 0.165, 2.530, 0.165, 0.52), ('ABERDEEN', 0.165, 2.378, 0.060, 0.48)], cards=[], back=('51S 香港仔', YELLOW, INK)),
    'redOld': dict(new=False, box=True, body=CREAM, roof=RED, bumper=CREAM, plate='DX 1862', seat=(0.10, 0.12, 0.16), led=False, blind=(0.30, 0.008, 0.014), sign=[('觀塘 旺角', 0, 2.455, 0.170, 0.70), ('KWUN TONG  MONG KOK', 0, 2.305, 0.045, 0.62)],
                   cards=[(-0.78, 1.345, -0.08, 1.515, WHITE, RED, '旺角', True), (0.00, 1.345, 0.34, 1.555, RED, WHITE, '觀塘', False), (0.40, 1.345, 0.82, 1.470, YELLOW, BLUE, '裕民坊', False), (0.44, 1.505, 0.80, 1.630, GREEN, WHITE, '通宵', False), (0.02, 1.590, 0.32, 1.700, WHITE, BLUE, '黃大仙', False)], back=('旺角', WHITE, RED)),
    'greenOld': dict(new=False, box=True, body=CREAM, roof=GREEN, bumper=GREEN, plate='DC 2683', seat=(0.10, 0.12, 0.16), led=False, blind=(0.006, 0.045, 0.028), sign=[('403A', -0.245, 2.425, 0.095, 0.185), ('沙田市中心', 0.125, 2.450, 0.115, 0.44), ('（新城市廣場）', 0.125, 2.315, 0.060, 0.40)], disc=(-0.245, 2.425, 0.122), cards=[], back=('403A 沙田', YELLOW, INK)),
})
SCHOOL, PURPLE = (0.84, 0.42, 0.012), (0.350, 0.055, 0.290)
# school private light buses: no destination box, one sliding door, a purple band under the windows
LIVERIES.update({
    'schoolNew': dict(new=True, box=False, slide=True, body=SCHOOL, roof=SCHOOL, bumper=SCHOOL, band=PURPLE, plate='HV 2683', seat=(0.04, 0.09, 0.24), card='香城小學', seats='十九座位'),
    'schoolOld': dict(new=False, box=False, slide=True, body=SCHOOL, roof=SCHOOL, bumper=SCHOOL, band=PURPLE, plate='LK 3128', seat=(0.04, 0.09, 0.24), card='香城小學', seats='十六座位'),
})
LV = LIVERIES[LIVERY]
SLIDE = LV.get('slide', False)
SCREEN_FOOT = 1.352 if LV['new'] else 1.290
NEW, BOX = LV['new'], LV['box']

# -- sizes --
LENGTH, WIDTH, HEIGHT, WHEELBASE = (6.990, 2.080, 2.635, 3.935) if NEW else (6.990, 2.025, 2.580, 3.935)
END = LENGTH / 2
FRONT_AXLE = 2.283 if NEW else END - 1.165
REAR_AXLE = FRONT_AXLE - WHEELBASE
WHEEL_R, WHEEL_W, WHEEL_OUT, ARCH_R = 0.380, 0.190, 0.965 if NEW else 0.945, 0.440
if NEW:
    ROOF_LINE, ROOF_NOSE, WAIST, HEAD = 2.262, 2.215, 1.396, 2.250
    half_z = curve([(0.34, 1.000), (0.50, 1.024), (0.80, 1.038), (1.10, 1.038), (1.396, 1.028), (1.85, 1.008), (2.25, 0.985), (2.36, 0.970), (2.46, 0.935), (2.53, 0.885), (2.575, 0.815), (2.60, 0.720), (2.610, 0.620)])
    front_z = curve([(0.34, 3.462), (0.46, 3.490), (0.58, 3.488), (0.70, 3.462), (0.92, 3.440), (1.15, 3.405), (1.34, 3.350), (1.70, 3.235), (2.05, 3.115), (2.22, 3.050), (2.32, 2.985), (2.42, 2.870), (2.50, 2.720), (2.56, 2.550), (2.595, 2.380), (2.610, 2.230)])
    rear_z = curve([(0.34, -3.455), (0.50, -3.482), (1.10, -3.482), (1.50, -3.462), (2.10, -3.410), (2.30, -3.380), (2.42, -3.330), (2.52, -3.240), (2.58, -3.120), (2.610, -2.960)])
    taper = curve([(-3.4, 0.024), (-2.7, 0.004), (-2.0, 0.0), (1.8, 0.0), (2.5, 0.006), (3.0, 0.018), (3.4, 0.030)])
    CORNER, BOW, CROWN = 0.20, 0.080, 0.058
    DOOR, DOOR_TOP, DOOR_FOOT = (1.262, 0.475), 2.055, 0.375
    DOOR_GLASS = (1.250, 2.005)
    PANES = {1: [(0.300, -1.105), (-1.157, -2.557), (-2.609, -3.300)], -1: [(1.862, 0.434), (0.382, -1.042), (-1.094, -2.510), (-2.562, -3.200)]}
    SLIDERS = {1: [-0.42, -1.86], -1: [1.15, -0.33, -1.80]}
    SCREEN = rounded([(-0.945, 1.352), (0.945, 1.352), (0.880, 2.195), (-0.880, 2.195)], 0.085)
    REAR_WINDOWS = dict(quarter=rounded([(0.655, 1.420), (0.860, 1.420), (0.838, 2.080), (0.655, 2.080)], 0.04), door=box(-0.020, 1.420, 0.525, 2.080, 0.075), back=rounded([(-0.885, 1.400), (-0.135, 1.400), (-0.135, 2.100), (-0.860, 2.100)], 0.05))
    CAB = {1: rounded([(3.085, 1.420), (1.930, 1.420), (1.930, 2.215), (2.770, 2.215)], [0.05, 0.03, 0.03, 0.16]), -1: rounded([(2.930, 1.410), (2.115, 1.410), (2.115, 2.165), (2.705, 2.165)], [0.06, 0.06, 0.05, 0.16])}
    LOWER = rounded([(3.110, 1.335), (2.360, 1.335), (2.800, 1.080), (3.110, 1.010)], [0.02, 0.04, 0.10, 0.02])
    NARROW = box(1.340, 1.430, 1.850, 2.215, 0.03)
else:
    ROOF_LINE, ROOF_NOSE, WAIST, HEAD = 2.115, 2.135, 1.335, 2.070
    half_z = curve([(0.34, 0.970), (0.50, 0.992), (0.80, 1.003), (1.15, 1.003), (1.35, 0.996), (1.75, 0.966), (2.10, 0.930), (2.24, 0.905), (2.35, 0.862), (2.43, 0.800), (2.48, 0.715), (2.505, 0.610)])
    front_z = curve([(0.34, 3.460), (0.46, 3.488), (0.62, 3.486), (0.72, 3.440), (0.95, 3.400), (1.12, 3.355), (1.28, 3.290), (1.70, 3.110), (2.08, 2.945), (2.20, 2.860), (2.32, 2.735), (2.41, 2.590), (2.47, 2.430), (2.505, 2.260)])
    rear_z = curve([(0.34, -3.450), (0.55, -3.478), (1.10, -3.478), (1.50, -3.448), (2.08, -3.370), (2.24, -3.325), (2.35, -3.250), (2.43, -3.150), (2.48, -3.030), (2.505, -2.900)])
    taper = curve([(-3.4, 0.030), (-2.7, 0.006), (-2.0, 0.0), (1.8, 0.0), (2.5, 0.010), (3.0, 0.034), (3.4, 0.060)])
    CORNER, BOW, CROWN = 0.20, 0.100, 0.068
    DOOR, DOOR_TOP, DOOR_FOOT = (1.075, 0.135), 2.000, 0.385
    DOOR_GLASS = (0.980, 1.945)
    PANES = {1: [(0.045, -1.490), (-1.585, -3.120)], -1: [(1.760, 0.190), (0.095, -1.475), (-1.570, -3.120)]}
    SLIDERS = {1: [-0.72, -2.35], -1: [0.975, -0.69, -2.345]}
    SCREEN = rounded([(-0.935, 1.290), (0.935, 1.290), (0.830, 2.085), (-0.830, 2.085)], 0.07)
    REAR_WINDOWS = dict(quarter=rounded([(0.655, 1.350), (0.855, 1.350), (0.825, 1.985), (0.655, 1.985)], 0.04), door=box(-0.020, 1.350, 0.525, 1.985, 0.075), back=rounded([(-0.880, 1.330), (-0.135, 1.330), (-0.135, 2.000), (-0.845, 2.000)], 0.05))
    CAB = {1: rounded([(2.985, 1.215), (2.760, 1.215), (2.330, WAIST), (2.330, HEAD), (2.660, HEAD)], [0.04, 0.10, 0.03, 0.03, 0.10]), -1: rounded([(2.985, 1.215), (2.760, 1.215), (2.000, WAIST), (2.000, HEAD), (2.660, HEAD)], [0.04, 0.10, 0.04, 0.04, 0.10])}
# the tables give the middle of each end; plan() wants where the bow starts
front_mid, rear_mid = front_z, rear_z
front_z = lambda z: front_mid(z) - BOW * 0.64
rear_z = lambda z: rear_mid(z) + 0.031
NARROW = NARROW if NEW else box(1.180, WAIST, 2.285, HEAD, 0.03)
BAND = (1.105, 1.335) if NEW else (1.020, 1.255)
SIDES = ((1, 'N'), (-1, 'O'))
FRONT, BACK = (lambda c: c.x > 2.5), (lambda c: c.x < -2.9)


def shell():
    top = 2.610 if NEW else 2.505
    n = 34
    zs = sorted({round(0.34 + (2.2 - 0.34) * k / n, 4) for k in range(n + 1)} | {round(2.2 + (top - 2.2) * math.sin(math.pi / 2 * k / 14), 4) for k in range(15)})
    rows = []
    for z in zs:
        r = CORNER + max(0, z - 2.2) * 0.45
        rows.append([(x, y, z) for x, y in plan(front_z(z), rear_z(z), lambda x: half_z(z) - taper(x), r, 0.17 + max(0, z - 2.2) * 0.5, BOW, 0.045)])
    e = 0.62 if NEW else 0.61
    return K.loft(rows, lambda x, y, yi: CROWN * ((yi / e) ** 2 - (y / e) ** 2) * (0.45 if NEW else 1.0), across=22)


def arch(cx, r=ARCH_R, n=30):
    return [(cx + r * math.cos(a), WHEEL_R + r * math.sin(a)) for a in (math.pi * k / n for k in range(n + 1))]


def leaf(i):
    w = (DOOR[0] - DOOR[1]) / 2
    a = DOOR[0] - i * w
    return a - (0.062 if NEW else 0.075), a - w + (0.062 if NEW else 0.075)


def build():
    M = materials()
    C = bpy.data.collections.new('Coaster'); bpy.context.scene.collection.children.link(C)
    plan.sides = 120
    body = shell()
    S = K.solid
    seam = lambda line, view, sign, nm, w=0.008: ribbon(body, line, view, sign, w, M['seam'], C, nm, lift=0.0006)

    # -- the shell: arches and windows cut out, the roof its own colour --
    bm = body.bm.copy()
    cut = lambda poly, view, sg: bmesh.ops.delete(bm, geom=split(bm, poly, view, sg), context='FACES')
    panes = {sg: [(f'{i}', box(b, WAIST + 0.03, a, HEAD - 0.03, 0.035)) for i, (a, b) in enumerate(PANES[sg])] + [('cab', CAB[sg])] for sg in (1, -1)}
    if NEW:
        panes[1].append(('lower', LOWER))
    panes[1].append(('narrow', NARROW))
    for i in (() if SLIDE else (0, 1)):
        panes[1].append((f'door{i}', box(leaf(i)[1], DOOR_GLASS[0], leaf(i)[0], DOOR_GLASS[1], 0.05)))
    if SLIDE:
        panes[1].append(('door0', box(DOOR[1] + 0.085, WAIST + 0.03, DOOR[0] - 0.085, HEAD - 0.03, 0.05)))
    for sg in (1, -1):
        for cx in (FRONT_AXLE, REAR_AXLE):
            cut(arch(cx) + [(cx - ARCH_R, 0.2), (cx + ARCH_R, 0.2)], 'side', sg)
        for _, p in panes[sg]:
            cut(p, 'side', sg)
    cut(SCREEN, 'end', 1)
    for p in REAR_WINDOWS.values():
        cut(p, 'end', -1)
    inner = bm.copy()
    # the roof's colour comes a little lower over the windscreen than along the sides
    for z in sorted({ROOF_LINE, ROOF_NOSE} | (set(BAND) if 'band' in LV else set())):
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-5, plane_co=(0, 0, z), plane_no=(0, 0, 1))
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-5, plane_co=(2.80, 0, 0), plane_no=(1, 0, 0))
    for f in bm.faces:
        c = f.calc_center_median()
        f.material_index = 1 if c.z > (ROOF_NOSE if c.x > 2.80 else ROOF_LINE) else 2 if 'band' in LV and BAND[0] < c.z < BAND[1] else 0
    K.finish(bm, 'Body', [M['paint'], M['roof'], M['band']], C, body)
    for v, n in {v: body.normal(v.co) for v in inner.verts}.items():
        v.co -= n * 0.030
    K.finish(inner, 'Lining', M['lining'], C, body, flip=True)

    glazing(M, C, body, panes)
    door(M, C, body, seam)

    # -- the driver's door, offside --
    if NEW:
        seam([(1.995, 2.235), (1.995, 0.86)], 'side', -1, 'Driver door back')
        seam(smooth_line([(1.995, 2.235), (2.560, 2.235), (2.760, 2.170), (2.900, 1.900), (3.080, 1.400), (3.120, 1.150), (3.120, 0.360)], 0.04), 'side', -1, 'Driver door front')
        hx, hz = 2.10, 1.140
    else:
        seam([(1.93, 2.085), (1.93, 1.0), (1.925, 0.62)], 'side', -1, 'Driver door back')
        seam(smooth_line([(3.02, 1.13), (2.93, 1.00), (2.86, 0.86)], 0.03), 'side', -1, 'Driver door front')
        hx, hz = 2.095, 1.085
    patch(body, box(hx - 0.085, hz - 0.035, hx + 0.085, hz + 0.035, 0.03), 'side', -1, M['black'], C, 'Driver handle cup', lift=0.001)
    S('Driver handle', (0.130, 0.022, 0.026), body.hit(hx, hz + 0.004, 'side', -1) + Vector((0, -0.008, 0)), M['black' if NEW else 'bright'], C, bevel=0.006)

    # -- sides: feature lines, vents, lamps, flaps --
    base, rise = (0.770, 0.990) if NEW else (0.900, 0.985)
    for sg, sn in SIDES:
        start = DOOR[1] - 0.05 if sg == 1 else (3.05 if NEW else 1.87)
        hump = lambda cx: [(cx + 0.66, base), (cx + 0.56, base + 0.02), (cx + 0.36, rise - 0.03), (cx + 0.20, rise), (cx - 0.20, rise), (cx - 0.36, rise - 0.03), (cx - 0.56, base + 0.02), (cx - 0.66, base)]
        runs = [([(start, base)] if not (NEW and sg == -1) else [(3.10, base + 0.05)] + hump(FRONT_AXLE)) + hump(REAR_AXLE) + [(-3.30, base)]]
        if NEW and sg == 1:
            runs.append([(3.10, base + 0.05)] + hump(FRONT_AXLE) + [(DOOR[0] + 0.03, base)])
        for i, r in enumerate(runs):                # a pressed step: a dark line with a raised lip over it
            seam(smooth_line(r, 0.03), 'side', sg, f'Side step {i} {sn}', 0.006)
            ribbon(body, smooth_line([(x, z + 0.016) for x, z in r], 0.03), 'side', sg, 0.022, M['paint'], C, f'Side step lip {i} {sn}', lift=0.006)
        for i, cx in enumerate((FRONT_AXLE, REAR_AXLE)):
            ribbon(body, arch(cx, ARCH_R + 0.010), 'side', sg, 0.026, M['paint'], C, f'Arch lip {i} {sn}', lift=0.010)
        if NEW:
            vents = [(0.920, 0.513, 0.375, 0.105)] if sg == -1 else [(0.02, 0.513, 0.30, 0.105)]
        else:
            vents = [((-0.42 if sg == 1 else 0.72), 0.655, 0.29, 0.135)]
        for vx, vz, hw, hh in vents:
            patch(body, box(vx - hw, vz - hh, vx + hw, vz + hh, 0.02), 'side', sg, M['dark'], C, f'Vent {sn}', lift=0.001)
            if NEW:                                 # upright slots in two rows
                k = int(hw / 0.026)
                for j in range(-k, k + 1):
                    ribbon(body, [(vx + j * 0.0255, vz - hh + 0.01), (vx + j * 0.0255, vz + hh - 0.01)], 'side', sg, 0.012, M['paint'], C, f'Vent bar {j} {sn}', lift=0.006)
                ribbon(body, [(vx - hw, vz), (vx + hw, vz)], 'side', sg, 0.020, M['paint'], C, f'Vent middle {sn}', lift=0.007)
            else:
                for j in range(8):
                    ribbon(body, [(vx - hw + 0.01, vz - hh + 0.025 + j * 0.0315), (vx + hw - 0.01, vz - hh + 0.025 + j * 0.0315)], 'side', sg, 0.016, M['paint'], C, f'Vent bar {j} {sn}', lift=0.006)
            ribbon(body, box(vx - hw - 0.01, vz - hh - 0.01, vx + hw + 0.01, vz + hh + 0.01, 0.02), 'side', sg, 0.012, M['paint'], C, f'Vent frame {sn}', lift=0.007, closed=True)
        lamps = [(1.745, 0.640, 'lens'), (1.745, 0.545, 'amber'), (-0.62, 0.480, 'amber'), (-3.02, 0.560, 'amber')] if NEW else [(-0.90, 0.700, 'amber'), (-2.98, 0.700, 'amber')]
        for i, (x, z, m) in enumerate(lamps):
            h = 0.032 if m == 'lens' else 0.020
            patch(body, box(x - 0.05, z - h, x + 0.05, z + h, 0.008), 'side', sg, M[m], C, f'Side lamp {i} {sn}', lift=0.010, edge=0.010)
        for i, (a, b, c, d) in enumerate([(-2.90, 1.12, -3.08, 1.26)] if NEW and sg == 1 else [] if NEW else [(-2.72, 0.95, -2.95, 1.17)] if sg == 1 else [(-0.10, 0.52, -0.70, 0.80)]):
            ribbon(body, box(c, b, a, d, 0.02), 'side', sg, 0.006, M['seam'], C, f'Flap {i} {sn}', lift=0.0006, closed=True)
        ribbon(body, [(2.60, ROOF_LINE), (-3.24, ROOF_LINE)], 'side', sg, 0.014, M['roof'], C, f'Drip rail {sn}', lift=0.008)

    (nose_new if NEW else nose_old)(M, C, body, seam)
    tail(M, C, body, seam)
    roof(M, C, body)
    mirrors(M, C, body)
    if 'plate' in LV:
        (school if SLIDE else livery)(M, C, body)
        plates(M, C)
    wheels(M, C)
    # -- under and inside --
    for i, (a, b) in enumerate(((3.05, FRONT_AXLE + ARCH_R), (FRONT_AXLE - ARCH_R, REAR_AXLE + ARCH_R), (REAR_AXLE - ARCH_R, -3.24))):
        S(f'Floor pan {i}', (abs(a - b), 1.78, 0.05), ((a + b) / 2, 0, 0.385), M['dark'], C)
    S('Chassis', (6.3, 1.05, 0.12), (0, 0, 0.44), M['dark'], C)
    interior(M, C)
    return C


def glazing(M, C, body, panes):
    band = M['black_glass'] if NEW or SLIDE else M['alloy']
    for sg, sn in SIDES:
        x0, x1 = PANES[sg][0][0], PANES[sg][-1][1]
        numbered = [p for n, p in panes[sg] if n.isdigit()]
        patch(body, box(x1 - 0.034, WAIST, x0 + 0.034, HEAD, 0.05), 'side', sg, band, C, f'Window band {sn}', lift=0.0015, holes=numbered)
        if NEW and sg == 1:                         # one black field from the windscreen pillar to the door, its foot swept down
            upper = rounded([(3.050, WAIST - 0.002), (DOOR[0] + 0.022, WAIST - 0.002), (DOOR[0] + 0.022, HEAD), (2.835, HEAD)], [0.0, 0.01, 0.01, 0.20])
            lower = rounded([(3.150, 0.965), (2.780, 1.035), (1.950, WAIST), (3.050, WAIST)], [0.02, 0.16, 0.0, 0.0])
            patch(body, upper, 'side', 1, band, C, 'Cab band N', lift=0.0015, holes=[CAB[1], NARROW])
            patch(body, lower, 'side', 1, band, C, 'Quarter band N', lift=0.0015, holes=[LOWER])
        else:
            patch(body, grown(CAB[sg], 0.030), 'side', sg, M['rubber'] if NEW else band, C, f'Cab band {sn}', lift=0.0015, holes=[CAB[sg]])
            if sg == 1:
                patch(body, grown(NARROW, 0.030), 'side', 1, band, C, 'Side window band N', lift=0.0015, holes=[NARROW])
        for nm, p in panes[sg]:
            patch(body, p, 'side', sg, M['glass'], C, f'Glass {nm} {sn}', lift=-0.008)
            if not nm.startswith('door'):
                ribbon(body, p, 'side', sg, 0.012, M['rubber'], C, f'Glass rubber {nm} {sn}', lift=0.002, closed=True)
        for i, x in enumerate(SLIDERS[sg]):
            ribbon(body, [(x, WAIST + 0.03), (x, HEAD - 0.03)], 'side', sg, 0.018 if NEW else 0.030, M['rubber' if NEW or SLIDE else 'alloy'], C, f'Slider {i} {sn}', lift=0.001)
        for i, x in enumerate([2.20] if NEW and sg == 1 else [] if NEW else [1.73] if sg == 1 else [2.52]):
            ribbon(body, [(x, (WAIST if NEW or sg == 1 else 1.25) + 0.02), (x, HEAD - 0.03)], 'side', sg, 0.018 if NEW else 0.028, M['rubber' if NEW or SLIDE else 'alloy'], C, f'Cab bar {i} {sn}', lift=0.001)
        if NEW and sg == -1:
            ribbon(body, [(2.12, 1.975), (2.83, 1.975)], 'side', -1, 0.040, M['rubber'], C, 'Driver window rail', lift=0.001)
    patch(body, SCREEN, 'end', 1, M['glass'], C, 'Windscreen', lift=-0.007)
    ribbon(body, SCREEN, 'end', 1, 0.060 if NEW else 0.045, M['black_glass' if NEW else 'rubber'], C, 'Windscreen rubber', lift=0.004, closed=True, step=0.03)
    for nm, p in REAR_WINDOWS.items():
        patch(body, p, 'end', -1, M['glass'], C, f'Rear glass {nm}', lift=-0.007)
        ribbon(body, p, 'end', -1, 0.034, M['rubber'], C, f'Rear rubber {nm}', lift=0.004, closed=True, step=0.03)


def door(M, C, body, seam):
    """two folding leaves with a cream header over them"""
    x0, x1 = DOOR
    if SLIDE:                                       # one sliding leaf, its window in the black band
        patch(body, box(x1 + 0.006, WAIST, x0 - 0.006, HEAD), 'side', 1, M['black_glass'], C, 'Door band', lift=0.0015, holes=[box(x1 + 0.085, WAIST + 0.03, x0 - 0.085, HEAD - 0.03, 0.05)])
        ribbon(body, [(x0, DOOR_FOOT), (x0, HEAD + 0.02), (x1, HEAD + 0.02), (x1, DOOR_FOOT)], 'side', 1, 0.012, M['seam'], C, 'Door frame', lift=0.002)
        ribbon(body, [(x1 - 0.05, WAIST - 0.02), (-2.95, WAIST - 0.02)], 'side', 1, 0.012, M['black'], C, 'Door rail', lift=0.004)
        z = sum(BAND) / 2
        patch(body, box(x0 - 0.20, z - 0.055, x0 - 0.07, z + 0.055, 0.02), 'side', 1, M['black'], C, 'Door handle cup', lift=0.002)
        patch(body, box(x1 + 0.01, DOOR_FOOT - 0.012, x0 - 0.01, DOOR_FOOT + 0.028), 'side', 1, M['bright'], C, 'Door step edge', lift=0.008)
        return
    ribbon(body, [(x0, DOOR_FOOT), (x0, DOOR_TOP), (x1, DOOR_TOP), (x1, DOOR_FOOT)], 'side', 1, 0.020, M['rubber'], C, 'Door frame', lift=0.002)
    ribbon(body, [((x0 + x1) / 2, DOOR_FOOT), ((x0 + x1) / 2, DOOR_TOP)], 'side', 1, 0.030, M['rubber'], C, 'Door meeting edge', lift=0.004)
    seam([(x0, DOOR_TOP), (x0, ROOF_LINE - 0.02)], 'side', 1, 'Door header front'); seam([(x1, DOOR_TOP), (x1, ROOF_LINE - 0.02)], 'side', 1, 'Door header back')
    for i in (0, 1):
        a, b = leaf(i)
        ribbon(body, box(b, DOOR_GLASS[0], a, DOOR_GLASS[1], 0.05), 'side', 1, 0.026, M['rubber'], C, f'Door rubber {i}', lift=0.003, closed=True)
        ribbon(body, box(b - 0.022, 0.440, a + 0.022, 0.800, 0.02), 'side', 1, 0.005, M['seam'], C, f'Door panel {i}', closed=True)
    a, b = leaf(0)
    ribbon(body, [(b + 0.02, 0.98 if NEW else 0.90), (b + 0.02, 1.17 if NEW else 0.80)], 'side', 1, 0.016, M['black'], C, 'Door pull', lift=0.020)
    patch(body, box(x1 + 0.01, DOOR_FOOT - 0.012, x0 - 0.01, DOOR_FOOT + 0.028), 'side', 1, M['bright'], C, 'Door step edge', lift=0.008)


def nose_new(M, C, body, seam):
    S = K.solid
    # the pressed line under the bonnet panel, running out over the lamps
    line = [(-0.985, 0.935), (-0.76, 0.890), (-0.60, 0.858), (0.0, 0.848), (0.60, 0.858), (0.76, 0.890), (0.985, 0.935)]
    seam(smooth_line(line, 0.03), 'end', 1, 'Nose line', 0.007)
    ribbon(body, smooth_line([(y, z - 0.018) for y, z in line], 0.03), 'end', 1, 0.028, M['paint'], C, 'Nose lip', lift=0.010)
    for sg in (1, -1):
        seam([(sg * 0.775, 0.895), (sg * 0.800, 1.310)], 'end', 1, f'Nose panel side {sg}')
    slot = [(-0.590, 0.872), (0.590, 0.872), (0.470, 0.925), (0.120, 0.962), (-0.120, 0.962), (-0.470, 0.925)]
    patch(body, slot, 'end', 1, M['dark'], C, 'Upper slot', lift=0.002, where=FRONT)
    ring = lambda ry, rz: [(ry * math.cos(a), 0.918 + rz * math.sin(a)) for a in (2 * math.pi * k / 32 for k in range(32))]
    patch(body, ring(0.092, 0.068), 'end', 1, M['black'], C, 'Badge back', lift=0.012, edge=0.010, where=FRONT)
    ribbon(body, ring(0.084, 0.061), 'end', 1, 0.011, M['bright'], C, 'Badge', lift=0.020, closed=True, step=0.02)
    ribbon(body, [(0.048 * math.cos(a), 0.938 + 0.022 * math.sin(a)) for a in (2 * math.pi * k / 24 for k in range(24))], 'end', 1, 0.008, M['bright'], C, 'Badge bar', lift=0.020, closed=True, step=0.02)
    ribbon(body, [(0.020 * math.cos(a), 0.913 + 0.044 * math.sin(a)) for a in (2 * math.pi * k / 24 for k in range(24))], 'end', 1, 0.008, M['bright'], C, 'Badge stem', lift=0.020, closed=True, step=0.02)
    g = rounded([(-0.560, 0.612), (0.560, 0.612), (0.612, 0.790), (-0.612, 0.790)], 0.02)
    patch(body, g, 'end', 1, M['dark'], C, 'Grille', lift=0.002, where=FRONT)
    for k in range(3):
        z = 0.655 + k * 0.045
        w = 0.500 + (z - 0.612) * 0.25
        ribbon(body, [(-w, z), (w, z)], 'end', 1, 0.016, M['black'], C, f'Grille bar {k}', lift=0.012)
    for sg in (1, -1):
        s = lambda pts: [(sg * y, z) for y, z in pts]
        clip = dict(where=FRONT, clip=(0, 3.150, 1))
        shape = [(0.600, 0.575), (0.700, 0.522), (1.040, 0.515), (1.040, 0.812), (0.600, 0.770)]
        patch(body, rounded(s(shape), 0.022), 'end', 1, M['rubber'], C, f'Lamp bed {sg}', lift=0.003, **clip)
        inner = [(0.614, 0.588), (0.706, 0.538), (1.030, 0.530), (1.030, 0.798), (0.614, 0.758)]
        patch(body, rounded(s(inner), 0.020), 'end', 1, M['reflector'], C, f'Lamp bowl {sg}', lift=0.006, where=FRONT, clip=(0, 3.165, 1))
        patch(body, rounded(s(inner), 0.020), 'end', 1, M['clear'], C, f'Head lens {sg}', lift=0.018, edge=0.013, where=FRONT, clip=(0, 3.165, 1))
        for y, z, r in ((0.725, 0.690, 0.056), (0.880, 0.700, 0.056)):
            circ = [(sg * y + r * math.cos(a), z + r * math.sin(a)) for a in (2 * math.pi * k / 24 for k in range(24))]
            ribbon(body, circ, 'end', 1, 0.010, M['bright'], C, f'Reflector {sg} {y}', lift=0.010, closed=True, step=0.02)
            patch(body, [(sg * y + r * 0.45 * math.cos(a), z + r * 0.45 * math.sin(a)) for a in (2 * math.pi * k / 20 for k in range(20))], 'end', 1, M['bright'], C, f'Bulb {sg} {y}', lift=0.011, where=FRONT)
        patch(body, rounded(s([(0.735, 0.555), (0.900, 0.552), (0.900, 0.606), (0.735, 0.606)]), 0.012), 'end', 1, M['amber'], C, f'Indicator {sg}', lift=0.010, where=FRONT)
        patch(body, rounded(s([(0.835, 1.115), (0.978, 1.115), (0.978, 1.305), (0.835, 1.318)]), 0.012), 'end' if sg == 1 else 'end', 1, M['black'], C, f'Mirror foot {sg}', lift=0.006, edge=0.006, where=FRONT)
        seam([(sg * 0.40, 1.275), (sg * 0.47, 1.275)], 'end', 1, f'Washer {sg}', 0.016)
    # the bumper: part of the body, its own colour below the lip
    for i, face in enumerate(([(-1.03, 0.350), (1.03, 0.350), (1.03, 0.492), (-1.03, 0.492)], [(-0.690, 0.492), (0.690, 0.492), (0.575, 0.572), (-0.575, 0.572)])):
        patch(body, face, 'end', 1, M['bumper'], C, f'Front bumper {i}', lift=0.004, where=FRONT, clip=(0, 3.150, 1))
    seam([(-0.60, 0.592), (0.60, 0.592)], 'end', 1, 'Bumper lip', 0.006)
    fx = body.hit(0, 0.455, 'end', 1).x
    S('Front plate', (0.008, 0.520, 0.111), (fx + 0.009, 0, 0.468), M['plate_front'], C, bevel=0.002)


def nose_old(M, C, body, seam):
    S = K.solid
    seam([(-0.84, 1.215), (0.84, 1.215)], 'end', 1, 'Nose panel top')
    # one dark field from lamp to lamp, slats in the middle
    field = rounded([(-0.965, 0.640), (0.965, 0.640), (0.965, 0.862), (-0.965, 0.862)], 0.02)
    patch(body, field, 'end', 1, M['black'], C, 'Grille field', lift=0.003, where=FRONT, clip=(0, 3.120, 1))
    patch(body, rounded([(-0.445, 0.668), (0.445, 0.668), (0.500, 0.838), (-0.500, 0.838)], [0.06, 0.06, 0.02, 0.02]), 'end', 1, M['dark'], C, 'Grille', lift=0.005, where=FRONT)
    for k in range(4):
        z = 0.693 + k * 0.036
        w = 0.43 + (z - 0.668) * 0.32
        ribbon(body, [(-w, z), (w, z)], 'end', 1, 0.012, M['black'], C, f'Grille bar {k}', lift=0.014)
    for sg in (1, -1):
        s = lambda pts: [(sg * y, z) for y, z in pts]
        shape = rounded(s([(0.500, 0.662), (0.850, 0.660), (0.850, 0.840), (0.545, 0.846)]), 0.016)
        patch(body, shape, 'end', 1, M['reflector'], C, f'Lamp bowl {sg}', lift=0.008, where=FRONT)
        patch(body, shape, 'end', 1, M['clear'], C, f'Head lens {sg}', lift=0.020, edge=0.012, where=FRONT)
        for y in (0.605, 0.755):
            ribbon(body, [(sg * y + 0.062 * math.cos(a), 0.752 + 0.062 * math.sin(a)) for a in (2 * math.pi * k / 24 for k in range(24))], 'end', 1, 0.007, M['bright'], C, f'Reflector {sg} {y}', lift=0.012, closed=True, step=0.02)
        patch(body, rounded(s([(0.866, 0.745), (0.990, 0.745), (0.990, 0.842), (0.866, 0.842)]), 0.010), 'end', 1, M['amber'], C, f'Indicator {sg}', lift=0.020, edge=0.016, where=FRONT, clip=(0, 3.150, 1))
        patch(body, rounded(s([(0.866, 0.660), (0.990, 0.660), (0.990, 0.735), (0.866, 0.735)]), 0.010), 'end', 1, M['lens'], C, f'Side light {sg}', lift=0.020, edge=0.016, where=FRONT, clip=(0, 3.150, 1))
        seam([(sg * 0.36, 1.250), (sg * 0.42, 1.250)], 'end', 1, f'Washer {sg}', 0.016)
    face = [(-1.0, 0.350), (1.0, 0.350), (1.0, 0.606), (-1.0, 0.606)]
    patch(body, face, 'end', 1, M['bumper'], C, 'Front bumper', lift=0.004, where=FRONT, clip=(0, 3.100, 1))
    patch(body, box(-0.99, 0.608, 0.99, 0.632), 'end', 1, M['paint'], C, 'Bumper lip', lift=0.012, where=FRONT, clip=(0, 3.100, 1))
    fx = body.hit(0, 0.48, 'end', 1).x
    S('Front plate', (0.008, 0.520, 0.111), (fx + 0.009, 0, 0.490), M['plate_front'], C, bevel=0.002)


def tail(M, C, body, seam):
    """a narrow light, the emergency door with its own window, a wide light; low lamps; the plate under the door"""
    S = K.solid
    up = 0.045 if NEW else 0.0
    e = lambda line, nm, w=0.008: seam(line, 'end', -1, nm, w)
    top = 2.085 + 2.2 * up
    e([(0.605, 0.640), (0.605, top)], 'Emergency door hinge'); e([(-0.078, 0.640), (-0.078, top)], 'Emergency door edge'); e([(0.605, top), (-0.078, top)], 'Emergency door top')
    e([(0.605, 0.640), (-0.620, 0.640), (-0.620, 0.935), (-0.078, 0.935)], 'Lower panels')
    for i, z in enumerate((0.95, 1.80 + up)):
        S(f'Door hinge {i}', (0.025, 0.030, 0.090), body.hit(0.622, z, 'end', -1) + Vector((-0.010, 0, 0)), M['black'], C, bevel=0.006)
    oval = [(0.065 + 0.062 * math.cos(a), 1.145 + up + 0.088 * math.sin(a)) for a in (2 * math.pi * k / 32 for k in range(32))]
    patch(body, oval, 'end', -1, M['dark'], C, 'Emergency handle cup', lift=0.002)
    ribbon(body, oval, 'end', -1, 0.012, M['black'], C, 'Emergency handle rim', lift=0.006, closed=True, step=0.02)
    S('Emergency handle', (0.020, 0.030, 0.110), body.hit(0.065, 1.145 + up, 'end', -1) + Vector((-0.010, 0, 0)), M['steel'], C, bevel=0.006)
    q = body.hit(0.250, 2.045 + 2 * up, 'end', -1)
    K.tube([q, q + Vector((-0.10, 0, 0.0)), q + Vector((-0.16, 0, -0.06))], 0.008, M['paint'], C, 'Rear mirror arm', 8)
    S('Rear mirror', (0.030, 0.190, 0.115), q + Vector((-0.165, 0, -0.115)), M['paint'], C, bevel=0.014, rot=(0, math.radians(25), 0))
    for sg in (1, -1):
        s = lambda y0, z0, y1, z1, r=0.010: box(min(sg * y0, sg * y1), z0, max(sg * y0, sg * y1), z1, r)
        cl = lambda x: dict(where=BACK, clip=(0, x, -1))
        patch(body, s(0.640, 0.640, 1.04, 0.905, 0.02), 'end', -1, M['rubber'], C, f'Tail bed {sg}', lift=0.003, **cl(-3.350))
        for nm, y0, z0, y1, z1, m in (('Tail indicator', 0.652, 0.800, 1.03, 0.893, 'amber_pale'), ('Tail lamp', 0.820, 0.652, 1.03, 0.792, 'tail'), ('Brake lamp', 0.652, 0.652, 0.812, 0.792, 'tail')):
            patch(body, s(y0, z0, y1, z1), 'end', -1, M[m], C, f'{nm} {sg}', lift=0.016, edge=0.015, **cl(-3.360))
    patch(body, box(0.030, 0.690, 0.520, 0.850, 0.02), 'end', -1, M['recess'], C, 'Plate recess', lift=0.0015)
    S('Rear plate', (0.008, 0.330, 0.150), body.hit(0.275, 0.768, 'end', -1) + Vector((-0.010, 0, 0)), M['plate_rear'], C, bevel=0.002)
    S('Plate lamp', (0.030, 0.300, 0.022), body.hit(0.275, 0.868, 'end', -1) + Vector((-0.010, 0, 0)), M['black'], C, bevel=0.006)
    zs = [z for z in (0.355, 0.375, 0.420, 0.500, 0.560, 0.590, 0.605)]
    out = dict(zip(zs, (0.0, 0.028, 0.040, 0.044, 0.040, 0.026, 0.0)))
    z0 = 0.355
    pts = plan(front_z(0.48), rear_z(0.48), lambda x: half_z(0.48) - taper(x), CORNER, 0.17, BOW, 0.045)
    half = [(x, y, z0) for x, y in pts if x < REAR_AXLE - ARCH_R - 0.50]
    line = half + [(x, -y, z) for x, y, z in half][::-1][1:]
    sec = [(0.0 if out[z] == 0 else 0.0 + out[z] * 0.42, z - z0) for z in zs]
    sweep(line, sec, M['bumper'], C, 'Rear bumper', depth=lambda o: 0.55 + 0.45 * min(1, abs(o.x) * 1.5))
    K.tube([(-3.0, -0.60, 0.33), (-3.30, -0.62, 0.32), (-3.44, -0.62, 0.31)], 0.030, M['steel'], C, 'Exhaust')


def hood(M, C, front, back, half, half_back, lean, blind, radius):
    """the destination box: a rounded frame that slopes away behind into the roof. front/back: (x, foot, top)"""
    bm = bmesh.new()
    def ring(x, z0, z1, w, r, lean=0.0):
        p = rounded([(-w, z0), (w, z0), (w, z1), (-w, z1)], r)
        return [bm.verts.new((x - lean * (z - z0) / (z1 - z0), y, z)) for y, z in p]
    (xf, a0, a1), (xb, b0, b1) = front, back
    n = 9
    rings = [ring(xf - 0.030, a0 + 0.030, a1 - 0.030, half - 0.030, radius, lean), ring(xf, a0 + 0.018, a1 - 0.018, half - 0.018, radius, lean), ring(xf - 0.006, a0 + 0.004, a1 - 0.004, half - 0.004, radius, lean), ring(xf - 0.025, a0, a1, half, radius, lean)]
    for k in range(1, n + 1):
        t = k / n
        s = t * t * (3 - 2 * t) if not NEW else t
        rings.append(ring(xf - 0.025 + (xb - xf) * t, a0 + (b0 - a0) * min(1, t * 1.4), a1 + (b1 - a1) * s, half + (half_back - half) * t, radius, lean * (1 - t)))
    for p, q in zip(rings, rings[1:]):
        m = len(p)
        for i in range(m):
            bm.faces.new((p[i], p[(i + 1) % m], q[(i + 1) % m], q[i]))
    bm.faces.new(rings[0]); bm.faces.new(rings[-1][::-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = K.finish(bm, 'Destination box', M['roof'], C); ob.data.set_sharp_from_angle(angle=math.radians(35))
    w, z0, z1 = blind
    def plate(nm, grow, dx, mat, r):
        b = bmesh.new()
        at = lambda y, z, d: (xf - lean * (z - a0) / (a1 - a0) + d, y, z)
        p = rounded([(-w - grow, z0 - grow), (w + grow, z0 - grow), (w + grow, z1 + grow), (-w - grow, z1 + grow)], r)
        f, k = [b.verts.new(at(y, z, dx)) for y, z in p], [b.verts.new(at(y, z, -0.034)) for y, z in p]
        b.faces.new(f); b.faces.new(k[::-1])
        for i in range(len(p)):
            b.faces.new((f[i], k[i], k[(i + 1) % len(p)], f[(i + 1) % len(p)]))
        bmesh.ops.recalc_face_normals(b, faces=b.faces)
        o = K.finish(b, nm, M[mat], C); o.data.set_sharp_from_angle(angle=math.radians(30))
    plate('Destination frame', 0.026, 0.004, 'black', 0.045)
    plate('Destination blind', 0.0, 0.007, 'blind', 0.030)


def roof(M, C, body):
    r = lambda pts, nm, w=0.008, mat='seam', lift=0.0008: ribbon(body, pts, 'top', 1, w, M[mat], C, nm, lift=lift)
    if NEW:
        for i, x in enumerate((1.62, -0.92)):
            r([(x, -0.86), (x, 0.86)], f'Roof joint {i}')
        if not BOX:                                 # a gloss black brow with one long slit
            patch(body, rounded([(-0.930, 2.222), (0.930, 2.222), (0.800, 2.500), (-0.800, 2.500)], [0.01, 0.01, 0.06, 0.06]), 'end', 1, M['black_glass'], C, 'Brow', lift=0.003, where=FRONT)
            patch(body, box(-0.56, 2.395, 0.56, 2.425, 0.012), 'end', 1, M['dark'], C, 'Brow slit', lift=0.006, where=FRONT)
            ribbon(body, [(-0.58, 2.436), (0.58, 2.436)], 'end', 1, 0.016, M['black'], C, 'Brow lip', lift=0.014)
        for sg in (1, -1) if BOX else ():           # the air slits either side of the box
            patch(body, rounded([(sg * 0.665, 2.318), (sg * 0.865, 2.318), (sg * 0.850, 2.350), (sg * 0.680, 2.362)][::sg], 0.010), 'end', 1, M['dark'], C, f'Brow slit {sg}', lift=0.002, where=FRONT)
            ribbon(body, smooth_line([(sg * 0.640, 2.335), (sg * 0.690, 2.376), (sg * 0.850, 2.366), (sg * 0.890, 2.330)], 0.02), 'end', 1, 0.018, M['roof'], C, f'Brow lip {sg}', lift=0.014)
        if BOX:
            hood(M, C, (3.120, 2.262, 2.712), (2.380, 2.262, 2.590), 0.565, 0.500, 0.012, (0.490, 2.318, 2.660), 0.045)
    else:
        r([(1.05, -0.84), (1.05, 0.84)], 'Roof joint front'); r([(-2.80, -0.82), (-2.80, 0.82)], 'Roof joint back')
        for sg in (1, -1):
            for y in (0.26, 0.40, 0.56):
                r([(0.95, sg * y), (-2.70, sg * y)], f'Roof rib {sg} {y}', 0.026, 'roof', 0.007)
        if BOX:
            hood(M, C, (2.975, 2.190, 2.655), (2.300, 2.190, 2.530), 0.595, 0.560, 0.050, (0.400, 2.250, 2.600), 0.100)
        else:
            p = rounded([(-0.56, 2.165), (0.56, 2.165), (0.54, 2.255), (-0.54, 2.255)], 0.025)
            patch(body, p, 'end', 1, M['dark'], C, 'Front vent', lift=0.003, where=FRONT)
            ribbon(body, p, 'end', 1, 0.016, M['roof'], C, 'Front vent frame', lift=0.012, closed=True)
            for k in range(3):
                ribbon(body, [(-0.54, 2.185 + k * 0.024), (0.54, 2.185 + k * 0.024)], 'end', 1, 0.009, M['black'], C, f'Front vent bar {k}', lift=0.010)


def mirrors(M, C, body):
    S = K.solid
    for sg, sn in SIDES:
        turn = (0, 0, sg * math.radians(-10))
        if NEW:                                     # black heads on a bent arm from the foot in the corner panel
            f = body.hit(sg * 0.915, 1.285, 'end', 1)
            head = Vector((3.480, 1.030, 1.520)) if sg == 1 else Vector((3.110, -1.170, 1.540))
            K.tube([f, f + Vector((0.07, sg * 0.05, 0.03)), Vector((head.x + 0.02, head.y, head.z - 0.27)), Vector((head.x, head.y, head.z - 0.16))], 0.015, M['black'], C, f'Mirror arm {sn}', 8)
            S(f'Mirror {sn}', (0.090, 0.200, 0.370), head, M['black'], C, bevel=0.040, rot=turn)
            S(f'Mirror glass {sn}', (0.004, 0.165, 0.330), head + Vector((-0.046, sg * 0.008, 0)), M['mirror_glass'], C, bevel=0.001, rot=turn)
            if sg == 1:
                c = Vector((3.560, 0.900, 1.330))
                K.tube([Vector((head.x + 0.02, head.y, head.z - 0.27)), c], 0.012, M['black'], C, 'Round mirror arm', 8)
                S('Round mirror', (0.060, 0.170, 0.170), c, M['black'], C, bevel=0.028, rot=(0, math.radians(20), 0))
        else:                                       # cream heads high on the pillar
            q = body.hit(2.780, 1.900, 'side', sg)
            head = q + Vector((0.075, sg * 0.160, -0.005))
            K.tube([q, q + Vector((0.05, sg * 0.07, 0.02)), head + Vector((0.02, 0, 0))], 0.010, M['black'], C, f'Mirror arm {sn}', 8)
            m = M['paint'] if BOX else M['black']
            S(f'Mirror {sn}', (0.070, 0.160, 0.270), head, m, C, bevel=0.026, rot=turn)
            S(f'Mirror glass {sn}', (0.004, 0.130, 0.235), head + Vector((-0.036, sg * 0.006, 0)), M['mirror_glass'], C, bevel=0.001, rot=turn)
    foot = 1.352 if NEW else 1.290
    for i, (y0, y1) in enumerate(((-0.02, -0.72), (0.80, 0.12))):
        pts = [body.hit(y0 + (y1 - y0) * k / 8, foot + 0.030 + 0.030 * k / 8, 'end', 1) for k in range(9)]
        pts = [p + body.normal(p) * 0.018 for p in pts]
        K.tube(pts, 0.008, M['black'], C, f'Wiper blade {i}', 6)
        b = body.hit(y0 + 0.05, foot - 0.075, 'end', 1)
        K.tube([b, b + body.normal(b) * 0.03, pts[4] + Vector((0.012, 0, 0.004))], 0.010, M['black'], C, f'Wiper arm {i}', 6)


def livery(M, C, body):
    L = K.letters
    ink = {}
    def col(c, rough=0.45):
        return ink.setdefault(c, K.material(f'Sign {len(ink)}', c, rough))
    # -- the roof's sides, as the law has them: what it is and how many seats --
    seats, z, h = (('PUBLIC LIGHT BUS 19 SEATS', '公 共 小 型 巴 士 十 九 座 位'), 2.375, 0.092) if NEW else (('PUBLIC LIGHT BUS 16 SEATS', '公 共 小 型 巴 士 十 六 座 位'), 2.245, 0.092)
    for sg, sn in SIDES:
        for text, font, x, w in ((seats[0], 'plate', 0.62, 1.85), (seats[1], 'zh', -1.16, 1.52)):
            x = x if sg == 1 else -x - 0.12
            L(text, font, h if font == 'plate' else h * 1.35, K.on_sheet(body, x, z, 'side', sg, 0.004), M['white'], C, f'Roof words {font} {sn}', weight=0.0 if font == 'plate' else 0.010, width=w)
    # -- the destination: a green van's number and place, a red van's places alone --
    xf, a0, a1, lean = (3.120, 2.262, 2.712, 0.012) if NEW else (2.975, 2.190, 2.655, 0.050)
    face = lambda y0, z0, d: (lambda u, v: Vector((xf - lean * (z0 + v - a0) / (a1 - a0) + d, y0 + u, z0 + v)))
    if 'disc' in LV:
        y, zc, r = LV['disc']
        bm = bmesh.new(); at = face(y, zc, 0.0085)
        bm.faces.new([bm.verts.new(at(r * math.cos(a), r * math.sin(a))) for a in (2 * math.pi * k / 40 for k in range(40))])
        K.finish(bm, 'Destination disc', M['orange'], C)
    for i, (text, y, zc, h, w) in enumerate(LV['sign']):
        m = M['led'] if LV['led'] else M['ink'] if 'disc' in LV and i == 0 else M['white']
        latin = text.isascii()
        L(text, 'plate' if latin else 'zh', h, face(y, zc, 0.0100), m, C, f'Destination words {i}', weight=0.0 if latin else 0.016, width=w)
    # -- the cards behind a red van's windscreen --
    def card(i, y0, z0, y1, z1, back, front, text, arrows, sg=1):
        patch(body, box(min(y0, y1), z0, max(y0, y1), z1, 0.008), 'end', sg, col(back), C, f'Card {i}', lift=-0.003)
        w, h, my, mz = abs(y1 - y0), z1 - z0, (y0 + y1) / 2, (z0 + z1) / 2
        L(text, 'zh', h * 0.70, K.on_sheet(body, my, mz, 'end', sg, 0.0015), col(front), C, f'Card words {i}', weight=0.022 if len(text) < 4 else 0.006,      # heavier strokes break up the busy characters
          width=(w * 0.56 if arrows else w * 0.86))
        if arrows:
            for s in (1, -1):
                tip, foot = my + s * w * 0.46, my + s * w * 0.36
                patch(body, [(foot, mz - h * 0.26), (tip, mz), (foot, mz + h * 0.26)][::s], 'end', sg, col(GREEN), C, f'Card arrow {i} {s}', lift=0.0005)
    for i, c in enumerate(LV['cards']):
        card(i, *c)
    text, front, back = LV['back'][0], LV['back'][2], LV['back'][1]
    low = 1.450 if NEW else 1.375
    card('back', -0.70, low, -0.26, low + 0.170, back, front, text, False, -1)
    # -- papers at the edge of the windscreen, and a round sticker --
    top = 2.03 if NEW else 1.93
    for i, (y0, y1, a, b) in enumerate(((0.70, 0.80, 0.0, -0.14), (0.71, 0.81, -0.16, -0.30))):
        patch(body, box(y0, top + b, y1, top + a), 'end', 1, col(WHITE), C, f'Paper {i}', lift=-0.003)
    patch(body, [(0.745 + 0.058 * math.cos(a), top + 0.075 + 0.058 * math.sin(a)) for a in (2 * math.pi * k / 28 for k in range(28))], 'end', 1, col(GREEN), C, 'Round sticker', lift=-0.003)
    # -- small notices --
    a, b = leaf(0)
    for i, ch in enumerate('自動門'):
        L(ch, 'zh', 0.075, K.on_sheet(body, (a + b) / 2, DOOR_GLASS[0] + 0.42 - i * 0.12, 'side', 1, -0.005), M['white'], C, f'Door words {i}', weight=0.01)
    up = 0.045 if NEW else 0.0
    L('緊急出口', 'zh', 0.052, K.on_sheet(body, 0.335, 1.185 + up, 'end', -1), M['red_ink'], C, 'Exit words', weight=0.016)
    L('EMERGENCY EXIT', 'plate', 0.030, K.on_sheet(body, 0.335, 1.125 + up, 'end', -1), M['red_ink'], C, 'Exit words 2')
    patch(body, [(0.765 + 0.062 * math.cos(a), 1.170 + up + 0.062 * math.sin(a)) for a in (2 * math.pi * k / 28 for k in range(28))], 'end', -1, M['roof'], C, 'Licence disc', lift=0.0015)


def school(M, C, body):
    L, z = K.letters, sum(BAND) / 2
    for sg, sn in SIDES:
        for text, font, x, w, h in (('SCHOOL PRIVATE LIGHT BUS', 'plate', -0.62 if sg == 1 else -2.28, 1.22, 0.115), ('學校私家小巴', 'zh', -2.05 if sg == 1 else -0.55, 1.10, 0.150)):
            if NEW and sg == 1:
                x += 0.18
            L(text, font, h, K.on_sheet(body, x, z, 'side', sg, 0.004), M['white'], C, f'School words {font} {sn}', weight=0.0 if font == 'plate' else 0.012, width=w)
        L(LV['seats'], 'zh', 0.065, K.on_sheet(body, -3.00, 0.690 if NEW else 0.800, 'side', sg), M['ink'], C, f'Seats {sn}', weight=0.010)
        blue = M['curtain']                         # curtains drawn back beside the pillars
        for i, (a, b) in enumerate(PANES[sg]):
            for j, (u, v) in enumerate(((a - 0.05, a - 0.20), (b + 0.05, b + 0.20))):
                patch(body, box(min(u, v), WAIST + 0.032, max(u, v), HEAD - 0.032), 'side', sg, blue, C, f'Curtain {i} {j} {sn}', lift=-0.006)
                for k in (1, 2):
                    x = u + (v - u) * k / 3
                    ribbon(body, [(x, WAIST + 0.035), (x, HEAD - 0.035)], 'side', sg, 0.012, M['curtain_fold'], C, f'Curtain fold {i} {j} {k} {sn}', lift=-0.004)
    low = SCREEN_FOOT + 0.055
    patch(body, box(-0.20, low, 0.62, low + 0.200, 0.01), 'end', 1, M['white'], C, 'School card', lift=-0.003)
    L(LV['card'], 'zh', 0.135, K.on_sheet(body, 0.21, low + 0.100, 'end', 1, 0.0015), M['red_ink'], C, 'School card words', weight=0.006, width=0.70)
    L('學校私家小巴', 'zh', 0.095, K.on_sheet(body, -0.36, z, 'end', -1, 0.004), M['white'], C, 'School words rear', weight=0.010, width=0.50)
    L('緊急出口', 'zh', 0.050, K.on_sheet(body, 0.335, 0.985, 'end', -1), M['red_ink'], C, 'Exit words', weight=0.014)


def plates(M, C):
    L = K.letters
    for nm, d, h, w in (('Front plate', 1, 0.080, 0.42), ('Rear plate', -1, 0.0, 0.0)):
        vs = [v.co for v in bpy.data.objects[nm].data.vertices]
        c = sum(vs, Vector()) / len(vs)
        x = (max if d == 1 else min)(v.x for v in vs) + d * 0.0012
        if d == 1:
            L(LV['plate'], 'plate', h, K.on_plane((x, c.y, c.z), (0, 1, 0), (0, 0, 1)), M['ink'], C, 'Front plate no', width=w)
        else:                                       # the rear one in two rows
            for i, t in enumerate(LV['plate'].split()):
                L(t, 'plate', 0.055, K.on_plane((x, c.y, c.z + (0.034 if i == 0 else -0.034)), (0, -1, 0), (0, 0, 1)), M['ink'], C, f'Rear plate no {i}', width=0.115 if i == 0 else 0.235)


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
            count, hole = (5, 0.027) if NEW else (8, 0.017)
            for k in range(count):
                a = math.radians(90 + 360 / count * k)
                K.lathe([(0.0, 0.004), (hole, 0.004), (hole, -0.004)], (cx + rh * math.cos(a), sg * (WHEEL_OUT + y0 + 0.004), r + rh * math.sin(a)), sg, M['dark'], C, f'Rim hole {nm} {sn} {k}', 14)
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
    # nineteen passengers in the new one, sixteen in the old: two and one to a row, four across the back
    pairs, singles = ((1.25, 0.45, -0.35, -1.15, -1.95), (1.66, -0.05, -0.70, -1.34, -1.98)) if NEW else ((0.72, -0.12, -0.96, -1.80), (-0.25, -0.80, -1.35, -1.90))
    for i, x in enumerate(pairs):
        seat(x, -0.50, 0.84, f'Pair {i}')
    for i, x in enumerate(singles):
        seat(x, 0.66, 0.42, f'Single {i}')
    seat(-2.72, 0, 1.72, 'Back row')
    c, t = Vector((2.58, -0.48, 1.36)), math.radians(38)
    ring = [c + Vector((-0.205 * math.sin(a) * math.cos(t), 0.205 * math.cos(a), 0.205 * math.sin(a) * math.sin(t))) for a in (2 * math.pi * k / 32 for k in range(32))]
    sweep(ring, [(0.014 * math.cos(2 * math.pi * k / 8), 0.014 * math.sin(2 * math.pi * k / 8)) for k in range(8)], M['black'], C, 'Steering wheel', closed=True)
    K.tube([c, c + Vector((0.16, 0, -0.22))], 0.03, M['black'], C, 'Steering column')
    for a in (0, math.pi, 1.5 * math.pi):
        K.tube([c, c + Vector((-0.2 * math.sin(a) * math.cos(t), 0.2 * math.cos(a), 0.2 * math.sin(a) * math.sin(t)))], 0.012, M['black'], C, f'Spoke {a:.1f}', 6)
    S('Speed display', (0.06, 0.34, 0.12), (1.95, -0.10, 2.10), M['black'], C, bevel=0.01)      # facing the passengers, as the law asks
    K.tube([(DOOR[1] - 0.06, 0.80, 0.90), (DOOR[1] - 0.06, 0.80, 2.15)], 0.015, M['bright'], C, 'Door pole')


def materials():
    m = K.material
    body = LV['body']
    return dict(
        paint=m('Paint body', body, 0.36, coat=0.22), roof=m('Paint roof', LV['roof'], 0.36, coat=0.22), lining=m('Lining', (0.50, 0.49, 0.46), 0.8),
        glass=m('Glass', (0.03, 0.05, 0.055), 0.03, alpha=0.45), rubber=m('Rubber', (0.012, 0.012, 0.012), 0.6), black=m('Black plastic', (0.022, 0.022, 0.024), 0.5),
        dark=m('Dark', (0.008, 0.008, 0.009), 0.8), bright=m('Bright metal', (0.78, 0.79, 0.80), 0.2, metal=1.0), steel=m('Wheel silver', (0.60, 0.61, 0.63), 0.38, metal=0.6),
        bumper=m('Paint bumper', LV['bumper'], 0.40, coat=0.15), alloy=m('Window frame', (0.50, 0.51, 0.52), 0.40, metal=0.5), black_glass=m('Black glass band', (0.010, 0.011, 0.012), 0.12, coat=0.6),
        clear=m('Lamp glass', (0.92, 0.94, 0.95), 0.04, alpha=0.22, coat=1.0), reflector=m('Lamp bowl', (0.30, 0.32, 0.34), 0.25, metal=0.6), amber_pale=m('Clear over amber lens', (0.55, 0.26, 0.16), 0.12, coat=1.0),
        band=m('Paint band', LV.get('band', body), 0.36, coat=0.22), curtain=m('Curtain', (0.02, 0.14, 0.42), 0.8), curtain_fold=m('Curtain fold', (0.012, 0.08, 0.26), 0.8),
        white=m('White lettering', (0.86, 0.86, 0.84), 0.45), ink=m('Black ink', (0.012, 0.012, 0.013), 0.5), red_ink=m('Red ink', (0.50, 0.012, 0.018), 0.5), orange=m('Orange disc', (0.80, 0.32, 0.02), 0.5),
        led=m('Amber LEDs', (0.95, 0.30, 0.02), 0.5, emit=1.6),
        seam=m('Panel gap', (0.012, 0.012, 0.013), 0.8), recess=m('Plate recess', tuple(c * 0.7 for c in body), 0.4),
        lens=m('Lamp lens', (0.86, 0.88, 0.88), 0.06, coat=1.0), amber=m('Amber lens', (0.80, 0.22, 0.015), 0.12, coat=1.0), tail=m('Red lens', (0.42, 0.008, 0.010), 0.12, coat=1.0),
        fog=m('Bumper lamp', (0.70, 0.72, 0.72), 0.12, coat=1.0), tyre=m('Tyre', (0.016, 0.016, 0.017), 0.85), mirror_glass=m('Mirror glass', (0.8, 0.83, 0.86), 0.03, metal=1.0),
        plate_front=m('Plate front', (0.86, 0.86, 0.84), 0.4), plate_rear=m('Plate rear', (0.88, 0.62, 0.03), 0.4), blind=m('Destination blind', LV.get('blind', (0.12, 0.12, 0.13)), 0.4),
        floor=m('Floor', (0.10, 0.10, 0.11), 0.8), trim=m('Trim', (0.10, 0.10, 0.11), 0.6), seat=m('Seat', LV.get('seat', (0.10, 0.12, 0.16)), 0.6),
        ground=m('Ground', (0.55, 0.56, 0.57), 0.9))


VIEWS = {
    'front': ((1, 0, 0), 3.55, (0, 0, 1.36), (800, 640)), 'rear': ((-1, 0, 0), 3.55, (0, 0, 1.36), (800, 640)),
    'nearside': ((0, 1, 0), 7.3, (0, 0, 1.33), (1600, 640)), 'offside': ((0, -1, 0), 7.3, (0, 0, 1.33), (1600, 640)),
    'top': ((0, 0, 1), 7.3, (0, 0, 0.5), (1600, 640)),
    'a_front_near': ((1, 0.85, 0.42), 14.6, (0, 0, 1.18), (1600, 1000), 62), 'a_front_off': ((1, -0.85, 0.42), 14.6, (0, 0, 1.18), (1600, 1000), 62),
    'a_rear_near': ((-1, 0.85, 0.42), 14.6, (0, 0, 1.18), (1600, 1000), 62), 'a_rear_off': ((-1, -0.85, 0.42), 14.6, (0, 0, 1.18), (1600, 1000), 62),
}
if __name__ == '__main__':
    K.reset_scene(SAMPLES)
    coll = build()
    pts = [o.matrix_world @ v.co for o in coll.objects if 'mirror' not in o.name.lower() for v in o.data.vertices]
    print('SIZE', [(round(min(p[k] for p in pts), 3), round(max(p[k] for p in pts), 3)) for k in range(3)], 'faces', sum(len(o.data.polygons) for o in coll.objects))
    if '--no-save' not in A:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'coaster.blend'), compress=True)
        bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, f'coaster_{LIVERY}.glb'), export_format='GLB', export_apply=True)
    if '--no-render' not in A:
        K.stage(LENGTH, bpy.data.materials['Ground'])
        for nm, v in VIEWS.items():
            if not ONLY or nm in ONLY:
                K.shoot(os.path.join(OUT, nm + '.png'), *v)
