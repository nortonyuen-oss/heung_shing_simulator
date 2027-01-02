"""Hong Kong's container lorries, true to scale: a cab-over tractor on two axles and its skeletal trailer, with a 40-foot box, one or two 20-foot ones, or nothing.
python build_lorry.py [--livery box40|box20|twin20|bare|greyBox40|greyBox20|greyTwin20|greyBare] [--bend DEGREES] [--samples N] [--only name,name] [--no-render] [--no-save]
--bend turns the tractor on the kingpin: the game has eight ways round, each straight, bent left and bent right (45 degrees).
Boxes by the ISO standard (12.192 / 6.058 x 2.438 x 2.591, high ones 2.896). Cab, deck height and the trailer's axles: one photograph solved against its 40-foot box
(rms half a pixel); wheelbase, length and width as published (README.md). No maker's badge.
"""
import math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'kit'))
import vehicle_kit as K, car_parts as P
from mathutils import Matrix
from vehicle_kit import Vector, bmesh, box, curve, patch, ribbon, rounded, smooth_line
from car_parts import SIDES, arch, cut, ring, smooth

NOSE, WB, HALF = 1.390, 3.300, 1.245                            # all x measured from the front axle; the cab's half width
BOX, W2 = -2.050, 1.219                                          # the front of the load; half a box's width
L, H = 15.700, 4.300
FA = L / 2 - NOSE
R, TW, RIM = 0.520, 0.280, 0.290                                 # 11R22.5
DECK, L40, L20, GAP = 1.390, 12.192, 6.058, 0.076
PIN, BEND = (-WB + 0.300, 0.0, 1.150), float(sys.argv[sys.argv.index('--bend') + 1]) if '--bend' in sys.argv else 0.0     # the kingpin; how far the tractor is turned on it
ARCH, ARCH_Z, BACK = 0.640, 0.520, -0.520
A = lambda pts: [(x + FA, z) for x, z in pts]
at = lambda x, y, z: (x + FA, y, z)
coat = lambda color, rough=0.30, c=0.6: dict(color=color, rough=rough, coat=c)
flat = lambda color, rough=0.5: dict(color=color, rough=rough)
G = dict(paint=dict(color=(0.42, 0.43, 0.44), rough=0.34, coat=0.22), number=None, trailer=flat((0.26, 0.27, 0.28)), guard=flat((0.50, 0.51, 0.52)), boxes=(flat((0.40, 0.41, 0.42)), flat((0.50, 0.51, 0.52))))
YELLOW, BLUE, RED = flat((0.78, 0.40, 0.015)), flat((0.012, 0.16, 0.42)), flat((0.46, 0.05, 0.03))
RUST, GREEN, NAVY, GREY_ = flat((0.27, 0.062, 0.036), 0.62), flat((0.012, 0.125, 0.066), 0.6), flat((0.020, 0.085, 0.24), 0.6), flat((0.40, 0.42, 0.43), 0.6)
LIVERIES = {'box40': dict(load='40', paint=coat((0.48, 0.008, 0.012)), trailer=BLUE, guard=YELLOW, boxes=(RUST,), number='HS 4020', axles=2, name=None),
            'hsl40': dict(load='40', paint=coat((0.012, 0.17, 0.075)), trailer=YELLOW, guard=flat((0.60, 0.60, 0.58)), boxes=(GREEN,), number='HS 2338', axles=3, name=True),
            'box20': dict(load='20', paint=coat((0.80, 0.80, 0.79)), trailer=YELLOW, guard=YELLOW, boxes=(NAVY,), number='TN 2061', axles=2, name=None),
            'twin20': dict(load='2x20', paint=coat((0.012, 0.16, 0.46)), trailer=RED, guard=RED, boxes=(GREY_, RUST), number='LX 3318', axles=3, name=None),
            'bare': dict(load='', paint=coat((0.80, 0.80, 0.79)), trailer=YELLOW, guard=YELLOW, boxes=(), number='MP 7045', axles=3, name=None),
            'greyBox40': dict(G, load='40', axles=2), 'greyBox20': dict(G, load='20', axles=2), 'greyTwin20': dict(G, load='2x20', axles=3), 'greyBare': dict(G, load='', axles=3)}

nose_z = curve([(0.66, 1.330), (0.95, 1.325), (1.20, 1.318), (1.45, 1.305), (1.62, 1.285), (1.72, 1.260), (1.80, 1.235), (2.10, 1.140), (2.40, 1.038), (2.55, 0.980), (2.64, 0.930), (2.72, 0.845), (2.76, 0.78)])
half_z = curve([(0.66, 1.235), (0.95, 1.245), (1.50, 1.245), (1.80, 1.240), (2.10, 1.225), (2.40, 1.205), (2.60, 1.180), (2.70, 1.150), (2.76, 1.110)])
depth = curve([(0.66, 0.34), (1.60, 0.36), (1.90, 0.46), (2.76, 0.52)])
SCREEN = rounded([(-1.090, 1.840), (-0.55, 1.790), (0.0, 1.775), (0.55, 1.790), (1.090, 1.840), (1.030, 2.555), (0.50, 2.600), (0.0, 2.615), (-0.50, 2.600), (-1.030, 2.555)], [0.09, 0.2, 0.2, 0.2, 0.09, 0.10, 0.2, 0.2, 0.2, 0.10])
DOOR_GLASS = rounded(A([(0.925, 1.800), (0.900, 1.930), (0.765, 2.520), (0.100, 2.560), (0.075, 2.030), (0.50, 1.895)]), [0.02, 0.04, 0.08, 0.06, 0.05, 0.3])


def block(name, x0, x1, y0, y1, z0, z1, mat, C, bevel=0.0, **k):
    return K.solid(name, (abs(x1 - x0), abs(y1 - y0), abs(z1 - z0)), at((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), mat, C, bevel=bevel, **k)


def bar(name, a, b, r, mat, C, sides=8):
    a, b = Vector(at(*a)), Vector(at(*b)); bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=sides, radius1=r, radius2=r, depth=(b - a).length, matrix=Matrix.Translation((a + b) / 2) @ (b - a).to_track_quat('Z', 'Y').to_matrix().to_4x4())
    K.finish(bm, name, mat, C).data.set_sharp_from_angle(angle=math.radians(50))


def prism(name, poly, x0, x1, mat, C):
    """a section (y, z) drawn out along the vehicle."""
    bm = bmesh.new(); a, b = [[bm.verts.new(at(x, y, z)) for y, z in poly] for x in (x0, x1)]; n = len(poly)
    bm.faces.new(a); bm.faces.new(b[::-1])
    for k in range(n): bm.faces.new((a[k], b[k], b[(k + 1) % n], a[(k + 1) % n]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return K.finish(bm, name, mat, C, smooth=False)


def wheel(nm, x, sg, sn, M, C, twin, out=1.225):
    """a 22.5-inch steel wheel: ten round holes, ten nuts; the front one's hub stands out, twins are dished in."""
    t, c = R - RIM, at(x, sg * out, R); tyre = [(RIM - 0.004, 0.004), (RIM + 0.010, 0.012), (RIM + t * 0.45, 0.014), (R - 0.040, 0.0), (R - 0.010, -0.016), (R, -0.040), (R, -TW + 0.040), (R - 0.010, -TW + 0.016), (RIM + t * 0.4, -TW - 0.008), (RIM - 0.01, -TW + 0.004)]
    for k in range(2 if twin else 1):
        cc = (c[0], c[1] - sg * 0.330 * k, c[2]); K.lathe(tyre, cc, sg, M['tyre'], C, f'Tyre {nm} {sn} {k}')
        for j in range(4): K.lathe([(R + 0.0005, -0.062 - j * 0.048), (R + 0.0005, -0.074 - j * 0.048)], cc, sg, M['dark'], C, f'Tyre groove {nm} {sn} {k}{j}')
    if twin: prof, hole, hz, nut, nz = [(0, 0.000), (0.075, 0.000), (0.095, -0.020), (0.100, -0.160), (0.185, -0.172), (0.225, -0.150), (0.255, -0.075), (0.268, -0.014), (0.290, 0.012), (0.302, 0.002), (0.292, -0.04)], 0.212, -0.158, 0.142, -0.166
    else: prof, hole, hz, nut, nz = [(0, 0.085), (0.060, 0.085), (0.085, 0.070), (0.092, 0.018), (0.170, 0.010), (0.195, -0.014), (0.230, -0.040), (0.255, -0.026), (0.268, -0.006), (0.290, 0.012), (0.302, 0.002), (0.292, -0.04)], 0.215, -0.030, 0.136, 0.014
    K.lathe(prof, c, sg, M['wheel'], C, f'Rim {nm} {sn}')
    for k in range(10):
        a = math.radians(36 * k); K.lathe([(0, 0), (0.024, 0), (0.024, -0.010)], (c[0] + hole * math.cos(a), c[1] + sg * (hz + 0.008), c[2] + hole * math.sin(a)), sg, M['dark'], C, f'Rim hole {nm} {sn} {k}', 14)
        a = math.radians(18 + 36 * k); K.lathe([(0, 0.022), (0.015, 0.022), (0.017, 0)], (c[0] + nut * math.cos(a), c[1] + sg * nz, c[2] + nut * math.sin(a)), sg, M['wheel'], C, f'Wheel nut {nm} {sn} {k}', 8)


def guard(nm, xs, sg, sn, mat, C, y0=0.60, y1=1.235, r=0.600, lip=0.045):
    """a round mudguard over each axle, its edge turned down."""
    for i, x in enumerate(xs):
        rows, bm = [], bmesh.new()
        for k in range(21):
            a = math.radians(8 + 164 * k / 20); rows.append([bm.verts.new(at(x + (r + d) * math.cos(a), sg * y, R + 0.02 + (r + d) * math.sin(a))) for y, d in ((y0, 0), (y1 - 0.02, 0), (y1, -0.014), (y1, -lip))])
        for a, b in zip(rows, rows[1:]):
            for k in range(3): bm.faces.new((a[k], a[k + 1], b[k + 1], b[k]))
        K.finish(bm, f'Mudguard {nm}{i} {sn}', mat, C).data.set_sharp_from_angle(angle=math.radians(40))


def cab(M, C, LV):
    zs = [0.66, 0.70, 0.78, 0.86, 0.95, 1.04, 1.13, 1.22, 1.31, 1.40, 1.49, 1.56, 1.62, 1.67, 1.72, 1.76, 1.80, 1.86, 1.94, 2.02, 2.10, 2.18, 2.26, 2.34, 2.42, 2.49, 2.55, 2.60, 2.64, 2.68, 2.72, 2.76]
    def row(z, inset=0.0, up=0.0):
        return [(x, y, z + up) for x, y in P.outline(nose_z(z) + FA - inset * 1.3, BACK + FA + inset, half_z(z) - inset, (depth(z), 3.8, 3.0), (0.10, 5.0, 4.0), lambda x: 0.0, sides=90)]
    s = K.loft([row(z) for z in zs] + [row(2.76, i, u) for i, u in ((0.03, 0.020), (0.07, 0.036), (0.12, 0.046))], lambda x, y, yi: 0.015 * (1 - (y / max(0.05, yi)) ** 2))
    seam = lambda line, view, sg, nm, w=0.011, **k: ribbon(s, line, view, sg, w, M['seam'], C, nm, lift=0.0008, **k)
    fr = lambda c: c.x > FA + 0.6
    bm = s.bm.copy(); P.cut_arches(bm, (FA,), ARCH, ARCH_Z)
    for sg in (1, -1): cut(bm, DOOR_GLASS, 'side', sg)
    cut(bm, SCREEN, 'end', 1); REAR_GLASS = rounded(box(-0.45, 1.90, 0.45, 2.35), 0.06); cut(bm, REAR_GLASS, 'end', -1)
    P.lining(bm, s, M['lining'], C); K.finish(bm, 'Cab', M['paint'], C, s)
    patch(s, SCREEN, 'end', 1, M['glass'], C, 'Windscreen', lift=-0.003); ribbon(s, SCREEN, 'end', 1, 0.050, M['rubber'], C, 'Windscreen rubber', lift=0.003, closed=True)
    patch(s, REAR_GLASS, 'end', -1, M['glass'], C, 'Rear glass', lift=-0.003); ribbon(s, REAR_GLASS, 'end', -1, 0.036, M['rubber'], C, 'Rear glass rubber', lift=0.003, closed=True)
    for k, (y0, y1, b) in enumerate(((-0.34, -0.96, -0.84), (0.30, -0.26, -0.18), (0.94, 0.36, 0.44))): P.wiper(s, y1, y0, 1.845, 1.900, M, C, k, base=(b, 1.740)); block(f'Washer bar {k}', 1.268, 1.300, b - 0.02, b + 0.24, 1.690, 1.722, M['black'], C, bevel=0.010)
    ribbon(s, [(-1.06, 2.650), (-0.5, 2.690), (0, 2.700), (0.5, 2.690), (1.06, 2.650)], 'end', 1, 0.060, M['black'], C, 'Brow', lift=0.018)
    for sg, sn in SIDES:
        side = lambda line, nm, **k: seam(line, 'side', sg, f'{nm} {sn}', **k)
        patch(s, DOOR_GLASS, 'side', sg, M['glass'], C, f'Door glass {sn}', lift=-0.004); ribbon(s, DOOR_GLASS, 'side', sg, 0.046, M['rubber'], C, f'Door glass rubber {sn}', lift=0.003, closed=True, step=0.02)
        ribbon(s, smooth_line(A([(0.780, 2.540), (0.45, 2.585), (0.08, 2.585)])), 'side', sg, 0.075, M['glass'], C, f'Rain shield {sn}', lift=0.026)
        side(smooth_line(A([(0.980, 1.200), (0.985, 1.55), (0.975, 1.80), (0.935, 2.08), (0.825, 2.520), (0.765, 2.620), (0.650, 2.660)])), 'Door front'); side(A([(0.650, 2.660), (-0.015, 2.660), (-0.020, 1.430), (0.400, 1.200), (0.980, 1.200)]), 'Door rear')
        ribbon(s, smooth_line(A([(0.960, 1.740), (0.55, 1.815), (-0.01, 1.870)])), 'side', sg, 0.012, M['cup'], C, f'Door crease {sn}', lift=0.0008)
        side(A([(-0.40, 2.520), (-0.40, 1.560)]), 'Corner panel'); patch(s, rounded(A(box(-0.30, 1.72, -0.13, 2.36)), 0.05), 'side', sg, M['cup'], C, f'Vent panel {sn}', lift=0.002, edge=0.003); ribbon(s, A([(-0.32, 2.560), (-0.07, 2.560)]), 'side', sg, 0.055, M['black'], C, f'Breather {sn}', lift=0.016)
        patch(s, rounded(A(box(0.035, 1.480, 0.205, 1.560)), 0.03), 'side', sg, M['black'], C, f'Handle cup {sn}', lift=0.003, edge=0.004); q = s.hit(0.120 + FA, 1.525, 'side', sg); K.solid(f'Handle {sn}', (0.190, 0.026, 0.038), (q.x, q.y + sg * 0.016, q.z), M['black'], C, bevel=0.010)
        patch(s, rounded(A(box(0.640, 1.140, 0.780, 1.205)), 0.012), 'side', sg, M['amber'], C, f'Side lamp {sn}', lift=0.016, edge=0.012)
        ribbon(s, arch(FA, ARCH + 0.040, ARCH_Z, 40)[3:-1], 'side', sg, 0.100, M['grey'], C, f'Arch {sn}', lift=0.030)
        # the steps before the wheel, in the cab's colour, two treads let into them
        block(f'Step box {sn}', 1.060, 0.620, sg * 0.800, sg * 1.225, 0.270, 0.690, M['paint'], C, bevel=0.018)
        for k, z in enumerate((0.335, 0.560)): block(f'Step {k} {sn}', 0.980, 0.690, sg * 1.120, sg * 1.236, z, z + 0.110, M['dark'], C, bevel=0.010); block(f'Tread {k} {sn}', 0.990, 0.680, sg * 1.130, sg * 1.242, z - 0.014, z + 0.016, M['steel'], C, bevel=0.004)
        w = K.lathe([(0.0, -0.46), (ARCH + 0.004, -0.46), (ARCH + 0.004, 0.010)], at(0, sg * 1.215, ARCH_Z), sg, M['dark'], C, f'Wheel well {sn}', 48)
        wm = bmesh.new(); wm.from_mesh(w.data); bmesh.ops.bisect_plane(wm, geom=wm.verts[:] + wm.edges[:] + wm.faces[:], plane_co=(0, 0, 0.64), plane_no=(0, 0, -1), clear_outer=True); wm.to_mesh(w.data); wm.free()
        block(f'Front flap {sn}', -0.655, -0.672, sg * 0.860, sg * 1.215, 0.240, 1.000, M['clad'], C, bevel=0.004)
        # mirrors: a tall one and a square one on one arm before the door, a round one over the nearside corner
        a, b = s.hit(sg * 1.08, 2.560, 'end', 1), s.hit(sg * 1.10, 1.780, 'end', 1); m = Vector(at(1.120, sg * 1.470, 2.260)); u, d = Vector(at(1.160, sg * 1.380, 2.560)), Vector(at(1.160, sg * 1.380, 1.820))
        K.tube([a, u, d, b], 0.014, M['black'], C, f'Mirror arm {sn}'); P.egg(f'Mirror {sn}', (0.110, 0.230, 0.420), m, M['black'], C, square=4.2); K.solid(f'Mirror glass {sn}', (0.010, 0.195, 0.370), m - Vector((0.054, 0, 0)), M['mirror_glass'], C, bevel=0.003)
        n = Vector(at(1.120, sg * 1.450, 1.915)); P.egg(f'Low mirror {sn}', (0.100, 0.210, 0.200), n, M['black'], C, square=3.6); K.solid(f'Low mirror glass {sn}', (0.010, 0.175, 0.165), n - Vector((0.049, 0, 0)), M['mirror_glass'], C, bevel=0.003)
        # lamps on the front
        e = lambda pts: [(sg * y, z) for y, z in pts]
        horn = rounded(e([(0.930, 1.020), (1.215, 1.020), (1.215, 1.390), (1.160, 1.385), (1.060, 1.240)]), [0.02, 0.01, 0.01, 0.02, 0.08]); patch(s, horn, 'end', 1, M['amber'], C, f'Turn lamp {sn}', lift=0.006, where=fr, edge=0.006)
        patch(s, rounded(A([(1.02, 1.020), (1.19, 1.020), (1.19, 1.300), (1.02, 1.400)]), 0.010), 'side', sg, M['amber'], C, f'Turn lamp side {sn}', lift=0.006)
        seam(e([(0.880, 1.700), (0.880, 0.990)]), 'end', 1, f'Front panel side {sn}')
    if not LV['number']: pass
    seam([(-1.10, 1.650), (1.10, 1.650)], 'end', 1, 'Front panel top')
    # the grille: dark, three bright bars across it, a plain boss where the badge would be
    patch(s, rounded(box(-0.715, 0.900, 0.715, 1.390), 0.03), 'end', 1, M['dark'], C, 'Grille bed', lift=0.002, where=fr)
    for k, (z, w, h) in enumerate(((1.325, 0.690, 0.085), (1.155, 0.690, 0.085), (0.975, 0.690, 0.085))): ribbon(s, [(-w, z), (w, z)], 'end', 1, h, M['bright'], C, f'Grille bar {k}', lift=0.022)
    for k, z in enumerate((1.245, 1.215, 1.075, 1.045)): ribbon(s, [(-0.50, z), (0.50, z)], 'end', 1, 0.016, M['black'], C, f'Grille slat {k}', lift=0.010)
    K.lathe([(0, 0.030), (0.085, 0.030), (0.100, 0.018), (0.104, 0.0)], (0, 0, 0), 1, M['bowl'], C, 'Boss', 32); o = C.objects['Boss']
    for v in o.data.vertices: x, y, z = v.co; v.co = at(1.345 + y, x, 1.290 + z)
    # bumper: its own piece, lamps let into it
    zb = [0.255, 0.266, 0.290, 0.33, 0.38, 0.46, 0.54, 0.62, 0.69, 0.74, 0.775, 0.800, 0.812]; pull = {0.255: 0.060, 0.266: 0.032, 0.290: 0.012, 0.800: 0.008, 0.812: 0.030}
    b = K.loft([[(x, y, z) for x, y in P.outline(NOSE + FA - pull.get(z, 0.0), 0.50 + FA, HALF - pull.get(z, 0.0) * 0.8, (0.34, 3.6, 2.9), (0.02, 9, 9), sides=24)] for z in zb], lambda x, y, yi: 0.0)
    bm = b.bm.copy(); bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=at(1.065, 0, 0), plane_no=(-1, 0, 0), clear_outer=True); K.finish(bm, 'Bumper', M['paint'], C, b)
    fb = lambda c: c.x > FA + 1.08
    patch(b, rounded(box(-0.62, 0.590, 0.62, 0.715), 0.02), 'end', 1, M['dark'], C, 'Bumper grille', lift=0.002, where=fb); ribbon(b, [(-1.10, 0.300), (1.10, 0.300)], 'end', 1, 0.070, M['grey'], C, 'Bumper foot', lift=0.008)
    for sg in (1, -1):
        e = lambda pts: [(sg * y, z) for y, z in pts]; lamp = rounded(e([(0.665, 0.535), (1.040, 0.560), (1.085, 0.720), (0.670, 0.730)]), [0.05, 0.05, 0.03, 0.04])
        patch(b, lamp, 'end', 1, M['reflector'], C, f'Lamp bed {sg}', lift=0.002, where=fb)
        for k, (y, r) in enumerate(((0.770, 0.062), (0.935, 0.055))): patch(b, ring(sg * y, 0.638, r, r * 1.05), 'end', 1, M['mirror_glass'], C, f'Reflector {k} {sg}', lift=0.005, where=fb)
        patch(b, lamp, 'end', 1, M['headlens'], C, f'Head lens {sg}', lift=0.011, where=fb); ribbon(b, lamp, 'end', 1, 0.012, M['black'], C, f'Lamp edge {sg}', lift=0.010, closed=True, step=0.02)
        for k, y in enumerate((0.36, 0.96)): patch(b, rounded(box(min(sg * y, sg * (y + 0.15)), 0.400, max(sg * y, sg * (y + 0.15)), 0.470), 0.018), 'end', 1, M['dark'], C, f'Tow hole {k} {sg}', lift=0.002, where=fb)
    P.plate('Front', at(NOSE + 0.008, 0, 0.440), 1, M, C, LV['number'], tall=True)
    # ── inside ──
    S = K.solid; S('Cab floor', (1.70, 2.30, 0.04), at(0.30, 0, 1.24), M['carpet'], C); S('Dashboard', (0.40, 2.16, 0.34), at(0.930, 0, 1.620), M['trim'], C, bevel=0.07); S('Bunk', (0.42, 2.20, 0.30), at(-0.340, 0, 1.55), M['trim'], C, bevel=0.05)
    for y, nm in ((-0.62, 'Driver'), (0.62, 'Passenger')): P.seat(nm, 0.02 + FA, y, 1.52, 0.52, M, C, tall=0.66, lean=-8)
    P.steering(at(0.620, -0.62, 1.880), M, C, tilt=32, r=0.225)
    return s


def deflector(M, C):
    """the wind deflector on the cab's roof: a wide hump rising to the back, open behind, its skirt as wide as the roof."""
    top = curve([(-0.540, 3.500), (-0.250, 3.465), (0.020, 3.385), (0.260, 3.265), (0.460, 3.120), (0.620, 2.965), (0.730, 2.850), (0.800, 2.790)]); wide = curve([(-0.540, 1.160), (-0.200, 1.130), (0.200, 1.060), (0.500, 0.970), (0.800, 0.860)])
    n, rows, bm, z0 = 30, [], bmesh.new(), 2.735
    for i in range(n + 1):
        x = 0.800 - 1.340 * i / n; h, w1, w0 = top(x) - z0, wide(x), 1.165 * (1 - 0.20 * smooth(0.45, 0.82, x)); k = min(0.085, h * 0.45); rest = h - k; half = [(w0, 0.0), (w0, k * 0.5), (w0 - 0.012, k)]
        for j in range(1, 9): t = j / 8; half.append((w0 - 0.012 - (w0 - 0.012 - w1) * smooth(0.0, 0.70, t), k + rest * 0.86 * t))
        half += [(w1 - 0.026, k + rest * 0.945), (w1 - 0.080, k + rest * 0.985), (w1 - 0.170, h), (w1 * 0.55, h + 0.016), (0.0, h + 0.026)]
        rows.append([bm.verts.new(at(x, y, z0 + z)) for y, z in half] + [bm.verts.new(at(x, -y, z0 + z)) for y, z in half[-2::-1]])
    for a, b in zip(rows, rows[1:]):
        for k in range(len(a) - 1): bm.faces.new((a[k], a[k + 1], b[k + 1], b[k]))
    lip = [bm.verts.new((v.co.x + 0.016, v.co.y * 0.965, z0 + (v.co.z - z0) * 0.965)) for v in rows[-1]]; deep = [bm.verts.new((v.co.x + 0.420, v.co.y * 0.70, z0 + (v.co.z - z0) * 0.55)) for v in rows[-1]]; dark = []
    for k in range(len(lip) - 1): bm.faces.new((rows[-1][k], rows[-1][k + 1], lip[k + 1], lip[k])); dark.append(bm.faces.new((lip[k], lip[k + 1], deep[k + 1], deep[k])))
    dark.append(bm.faces.new(deep)); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in dark: f.material_index = 1
    K.finish(bm, 'Wind deflector', [M['paint'], M['dark']], C).data.set_sharp_from_angle(angle=math.radians(48))


def tractor(M, C, LV):
    cab(M, C, LV); deflector(M, C); xr = -WB
    for sg, sn in SIDES:
        block(f'Frame rail {sn}', 1.100, xr - 0.900, sg * 0.385, sg * 0.465, 0.720, 0.990, M['black'], C, bevel=0.006); wheel('front', 0.0, sg, sn, M, C, False); wheel('rear', xr, sg, sn, M, C, True)
        guard('rear', (xr,), sg, sn, M['clad'], C); block(f'Rear flap {sn}', xr - 0.600, xr - 0.616, sg * 0.620, sg * 1.225, 0.200, 0.620, M['clad'], C, bevel=0.004)
        block(f'Tail lamp {sn}', xr - 0.900, xr - 0.935, sg * 0.520, sg * 0.840, 0.700, 0.800, M['tail'], C, bevel=0.006); block(f'Tail indicator {sn}', xr - 0.900, xr - 0.936, sg * 0.840, sg * 0.930, 0.700, 0.800, M['amber'], C, bevel=0.006); block(f'Tail stay {sn}', xr - 0.860, xr - 0.905, sg * 0.42, sg * 0.94, 0.730, 0.775, M['black'], C)
    block('Fuel tank', -1.000, -2.150, 0.560, 1.200, 0.330, 0.900, M['steel'], C, bevel=0.10); [block(f'Tank strap {k}', x + 0.03, x - 0.03, 0.552, 1.208, 0.322, 0.908, M['black'], C, bevel=0.10) for k, x in enumerate((-1.25, -1.90))]
    block('Silencer', -0.860, -1.420, -1.200, -0.620, 0.360, 1.000, M['steel'], C, bevel=0.07); [block(f'Silencer slot {k}', -0.960, -1.320, -1.198, -1.206, 0.560 + 0.055 * k, 0.580 + 0.055 * k, M['dark'], C) for k in range(7)]
    block('Battery box', -1.560, -2.150, -1.170, -0.560, 0.480, 0.900, M['black'], C, bevel=0.02); [bar(f'Air tank {k}', (-1.58, -0.84, 0.36 + 0), (-2.16, -0.84, 0.36), 0.115, M['steel'], C, 20) for k in (0,)]
    block('Cat walk', -0.760, -2.350, -0.560, 0.560, 0.995, 1.020, M['steel'], C); block('Catch', -0.700, -0.900, -0.300, 0.300, 1.000, 1.500, M['dark'], C, bevel=0.02)
    for k, y in enumerate((-0.16, 0.0, 0.16)): p = Vector(at(-0.90, y, 1.46)); K.tube([p, p + Vector((-0.25, 0, -0.34)), p + Vector((-0.75, 0, -0.36)), p + Vector((-1.20, 0, -0.14))], 0.016, M[('tail', 'black', 'amber')[k]], C, f'Air line {k}', 6)
    block('Engine', 0.90, -0.60, -0.37, 0.37, 0.480, 1.200, M['dark'], C, bevel=0.05); bar('Front axle', (0, -1.0, 0.500), (0, 1.0, 0.500), 0.070, M['dark'], C); bar('Rear axle', (xr, -1.0, R), (xr, 1.0, R), 0.100, M['dark'], C, 12); P.egg('Differential', (0.56, 0.50, 0.56), at(xr, 0, R), M['dark'], C)
    bm = bmesh.new(); pts = [(-0.02, 0.44), (-0.30, 0.46), (-0.62, 0.34), (-0.86, 0.16)]; poly = [(xr + 0.72 + x, y) for x, y in pts] + [(xr + 0.72 + x, -y) for x, y in pts[::-1]]     # the fifth wheel
    a, b = [[bm.verts.new(at(x, y, z)) for x, y in poly] for z in (1.090, 1.150)]; n = len(poly); bm.faces.new(a); bm.faces.new(b[::-1]); [bm.faces.new((a[k], b[k], b[(k + 1) % n], a[(k + 1) % n])) for k in range(n)]; bmesh.ops.recalc_face_normals(bm, faces=bm.faces); K.finish(bm, 'Fifth wheel', M['dark'], C, smooth=False); block('Fifth wheel foot', xr + 0.45, xr - 0.15, -0.46, 0.46, 0.980, 1.095, M['dark'], C)


def trailer(M, C, LV):
    """the skeleton: two beams, a thin neck over the tractor, cross members out to the twist locks, its legs, the yellow frame along each side and the lamp beam behind."""
    short = LV['load'] == '20'; ends = L20 + 1.25 if short else L40; x0, x1 = BOX + 0.02, BOX - ends - 0.060; neck = x0 - 2.500; axles = [x1 + d for d in ((1.35, 2.60) if LV['axles'] == 2 else (1.20, 2.51, 3.82))] if not short else [x1 + 1.15, x1 + 2.40]
    for sg, sn in SIDES:
        y0, y1 = sg * 0.400, sg * 0.540
        block(f'Neck {sn}', x0 - 0.05, neck, y0, y1, 1.165, DECK - 0.03, M['trailer'], C, bevel=0.004); prism_side(f'Gooseneck {sn}', [(neck, 1.170), (neck - 0.45, 0.960), (neck - 0.45, DECK - 0.03), (neck, DECK - 0.03)], y0, y1, M['trailer'], C)
        for nm, z in (('Lower flange', 0.930), ('Upper flange', DECK - 0.055)): block(f'{nm} {sn}', neck - 0.45, x1 + 0.10, y0, y1, z, z + 0.030, M['trailer'], C)
        block(f'Web {sn}', neck - 0.45, x1 + 0.10, sg * 0.462, sg * 0.478, 0.940, DECK - 0.04, M['trailer'], C); [block(f'Web rib {k} {sn}', x + 0.008, x - 0.008, y0, y1, 0.950, DECK - 0.05, M['trailer'], C) for k, x in enumerate([neck - 0.9 - 0.9 * i for i in range(int((neck - 0.9 - x1) / 0.9))])]
        for k, x in enumerate(axles): wheel(f'trailer {k}', x, sg, sn, M, C, True)
        guard('trailer', axles, sg, sn, M['trailer' if LV['number'] else 'clad'], C, r=0.585); block(f'Trailer flap {sn}', axles[0] - 0.600, axles[0] - 0.616, sg * 0.620, sg * 1.225, 0.160, 0.640, M['clad'], C, bevel=0.004)
        leg = neck - 0.95 if not short else neck - 0.30; block(f'Leg {sn}', leg + 0.07, leg - 0.07, sg * 0.800, sg * 0.940, 0.420, 1.280, M['trailer'], C, bevel=0.006); block(f'Leg foot {sn}', leg + 0.05, leg - 0.05, sg * 0.820, sg * 0.920, 0.300, 0.430, M['dark'], C); block(f'Shoe {sn}', leg + 0.14, leg - 0.14, sg * 0.740, sg * 1.000, 0.265, 0.300, M['dark'], C, bevel=0.006); bar(f'Leg brace {sn}', (leg, sg * 0.87, 0.62), (leg - 0.75, sg * 0.48, 1.06), 0.030, M['trailer'], C)
        # the side frame between the legs and the axles
        a, b = leg - (0.55 if not short else 0.25), axles[-1] + 0.72
        if a - b > 0.5:
            for nm, z, h in (('top', 1.010, 0.085), ('foot', 0.520, 0.085)): block(f'Side frame {nm} {sn}', a, b, sg * 1.190, sg * 1.235, z, z + h, M['guard'], C, bevel=0.004)
            n = max(2, round((a - b) / 0.95)); [block(f'Side frame post {k} {sn}', x + 0.035, x - 0.035, sg * 1.192, sg * 1.232, 0.56, 1.06, M['guard'], C) for k, x in enumerate([a - 0.036 - (a - b - 0.072) * k / n for k in range(n + 1)])]; [block(f'Side frame stay {k} {sn}', x + 0.03, x - 0.03, sg * 0.48, sg * 1.200, 1.010, 1.070, M['trailer'], C) for k, x in enumerate((a - 0.1, b + 0.1))]
        # lamps behind
        block(f'Lamp bed {sn}', x1 + 0.03, x1 - 0.030, sg * 0.580, sg * 1.120, 0.985, 1.150, M['trailer'], C, bevel=0.006)
        for k, (y, m) in enumerate(((0.680, 'lens'), (0.845, 'tail'), (1.010, 'amber'))): K.lathe([(0, 0.014), (0.056, 0.012), (0.066, 0.0)], (0, 0, 0), 1, M[m], C, f'Tail lamp {k} {sn}', 24); o = C.objects[f'Tail lamp {k} {sn}']; [setattr(v, 'co', Vector(at(x1 - 0.030 - v.co.y, sg * y + v.co.x, 1.068 + v.co.z))) for v in o.data.vertices]; o.data.flip_normals()
        block(f'Bumper stay {sn}', x1 + 0.10, x1 - 0.010, sg * 0.400, sg * 0.520, 0.470, 1.150, M['trailer'], C)
    lock = [BOX - d for d in ((0.10, L40 - 0.10) + (() if LV['load'] == '40' else (L20 - 0.10, L20 + GAP + 0.10)))] if not short else [BOX - 1.25 - 0.10, x1 + 0.16]
    for k, x in enumerate(lock): block(f'Bolster {k}', x + 0.085, x - 0.085, -1.215, 1.215, 1.215 if x > neck - 0.3 else 1.150, DECK - 0.004, M['trailer'], C, bevel=0.006); [K.solid(f'Twist lock {k} {sg}', (0.10, 0.06, 0.07), at(x, sg * 1.130, DECK + 0.030), M['dark'], C, bevel=0.016) for sg in (1, -1) if not LV['load']]
    n = int((x0 - x1) / 1.5); [block(f'Cross member {k}', x0 - 0.9 - 1.5 * k + 0.03, x0 - 0.9 - 1.5 * k - 0.03, -0.47, 0.47, 1.190, 1.320, M['trailer'], C) for k in range(n)]
    block('Rear beam', x1 + 0.10, x1 - 0.020, -1.235, 1.235, 1.190, DECK - 0.010, M['trailer'], C, bevel=0.006); [block(f'Reflector strip {k}', x1 - 0.019, x1 - 0.024, -1.20 + 0.24 * k, -1.20 + 0.24 * k + 0.235, 1.255, 1.320, M['chevron_red' if k % 2 else 'chevron_white'], C) for k in range(10)]
    block('Under-run bar', x1 + 0.10, x1 - 0.030, -1.225, 1.225, 0.440, 0.580, M['trailer'], C, bevel=0.008); block('Long vehicle board', x1 - 0.030, x1 - 0.036, -0.90, 0.90, 0.455, 0.565, M['plate_rear'], C)
    if LV['number']: K.letters('LONG VEHICLE 長車', 'zh', 0.075, K.on_plane(at(x1 - 0.0368, 0, 0.510), (0, -1, 0), (0, 0, 1)), M['black_ink'], C, 'Long vehicle', width=1.30, weight=0.008)
    block('Plate board', x1 + 0.02, x1 - 0.020, -0.300, 0.300, 0.700, 0.960, M['trailer'], C); P.plate('Rear', at(x1 - 0.026, 0, 0.830), -1, M, C, LV['number'], tall=False, size=(0.52, 0.112))
    [bar(f'Trailer axle {k}', (x, -1.0, R), (x, 1.0, R), 0.085, M['dark'], C, 12) for k, x in enumerate(axles)]; [block(f'Spring {k} {sg}', x + 0.50, x - 0.50, sg * 0.43, sg * 0.53, 0.640, 0.930, M['dark'], C, bevel=0.10) for k, x in enumerate(axles) for sg in (1, -1)]; [bar(f'Brake {k}{sg}', (x + 0.15, sg * 0.34, 0.62), (x + 0.40, sg * 0.34, 0.62), 0.095, M['dark'], C, 14) for k, x in enumerate(axles) for sg in (1, -1)]
    return short, axles


def prism_side(name, poly, y0, y1, mat, C):
    """a section (x, z) drawn out across the vehicle."""
    bm = bmesh.new(); a, b = [[bm.verts.new(at(x, y, z)) for x, z in poly] for y in (y0, y1)]; n = len(poly)
    bm.faces.new(a); bm.faces.new(b[::-1]); [bm.faces.new((a[k], b[k], b[(k + 1) % n], a[(k + 1) % n])) for k in range(n)]
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return K.finish(bm, name, mat, C, smooth=False)


def container(nm, x0, long, tall, mat, M, C, LV):
    """an ISO box, its doors behind: corner posts and castings, rails, the side's folds (a 40-foot side has 44 to its length), four locking bars."""
    x1, z0, z1, w = x0 - long, DECK, DECK + tall, W2; pitch, d = 0.278, 0.036
    for sg, sn in SIDES:
        block(f'{nm} top rail {sn}', x0 - 0.10, x1 + 0.10, sg * (w - 0.060), sg * (w - 0.002), z1 - 0.070, z1 - 0.008, mat, C); block(f'{nm} foot rail {sn}', x0 - 0.10, x1 + 0.10, sg * (w - 0.050), sg * (w - 0.002), z0 + 0.012, z0 + 0.165, mat, C)
        for k, x in enumerate((x0 - 1.0, x0 - 2.1) if long > 9 else (long and (x0 - long / 2 + 1.02, x0 - long / 2 - 1.02))): (long < 9) and block(f'{nm} fork pocket {k} {sn}', x + 0.18, x - 0.18, sg * (w - 0.03), sg * (w - 0.0005), z0 + 0.025, z0 + 0.14, M['dark'], C)
        n = round((long - 0.36) / pitch); p = (long - 0.36) / n; line = []
        for k in range(n): a = x0 - 0.18 - p * k; line += [(a, 0.012), (a - p * 0.26, 0.012), (a - p * 0.50, 0.012 + d), (a - p * 0.76, 0.012 + d)]
        line.append((x1 + 0.18, 0.012)); bm = bmesh.new(); rows = [[bm.verts.new(at(x, sg * (w - y), z)) for x, y in line] for z in (z0 + 0.16, z1 - 0.065)]; [bm.faces.new((rows[0][k], rows[0][k + 1], rows[1][k + 1], rows[1][k])) for k in range(len(line) - 1)]
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.normal_update(); (sum(f.normal.y for f in bm.faces) * sg < 0) and bmesh.ops.reverse_faces(bm, faces=bm.faces); K.finish(bm, f'{nm} side {sn}', mat, C, smooth=False)
        for e, x in (('front', x0), ('rear', x1)):
            s_ = -1 if e == 'front' else 1; block(f'{nm} post {e} {sn}', x + s_ * 0.004, x + s_ * 0.175, sg * (w - 0.155), sg * (w - 0.004), z0 + 0.118, z1 - 0.118, mat, C, bevel=0.010)
            for k, z in ((0, z0), (1, z1 - 0.118)): block(f'{nm} casting {e} {k} {sn}', x, x + s_ * 0.178, sg * (w - 0.162), sg * w, z, z + 0.118, mat, C, bevel=0.008); block(f'{nm} casting eye {e} {k} {sn}', x + s_ * 0.055, x + s_ * 0.125, sg * (w - 0.01), sg * (w + 0.0012), z + 0.032, z + 0.088, M['dark'], C); block(f'{nm} casting end {e} {k} {sn}', x + s_ * 0.01, x - s_ * 0.0012, sg * (w - 0.115), sg * (w - 0.045), z + 0.032, z + 0.088, M['dark'], C)
    bm = bmesh.new(); n = round((long - 0.3) / 0.21); p = (long - 0.2) / n; line = []                       # the roof, folded across
    for k in range(n): a = x0 - 0.10 - p * k; line += [(a, 0.0), (a - p * 0.5, 0.0), (a - p * 0.58, 0.020), (a - p * 0.92, 0.020)]
    line.append((x1 + 0.10, 0.0)); rows = [[bm.verts.new(at(x, y, z1 - 0.030 + z)) for x, z in line] for y in (-w + 0.05, w - 0.05)]; [bm.faces.new((rows[0][k], rows[1][k], rows[1][k + 1], rows[0][k + 1])) for k in range(len(line) - 1)]
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.normal_update(); (sum(f.normal.z for f in bm.faces) < 0) and bmesh.ops.reverse_faces(bm, faces=bm.faces); K.finish(bm, f'{nm} roof', mat, C, smooth=False)
    # front wall
    block(f'{nm} front sill', x0 - 0.004, x0 - 0.09, -w + 0.15, w - 0.15, z0 + 0.012, z0 + 0.150, mat, C); block(f'{nm} front header', x0 - 0.004, x0 - 0.09, -w + 0.15, w - 0.15, z1 - 0.090, z1 - 0.008, mat, C); n = 9; p = (2 * w - 0.30) / n; line = []
    for k in range(n): a = -w + 0.15 + p * k; line += [(a, 0.012), (a + p * 0.28, 0.012), (a + p * 0.5, 0.055), (a + p * 0.78, 0.055)]
    line.append((w - 0.15, 0.012)); bm = bmesh.new(); rows = [[bm.verts.new(at(x0 - x, y, z)) for y, x in line] for z in (z0 + 0.145, z1 - 0.085)]; [bm.faces.new((rows[0][k], rows[0][k + 1], rows[1][k + 1], rows[1][k])) for k in range(len(line) - 1)]; K.finish(bm, f'{nm} front wall', mat, C, smooth=False)
    # the doors
    block(f'{nm} door sill', x1 + 0.10, x1 + 0.004, -w + 0.15, w - 0.15, z0 + 0.012, z0 + 0.135, mat, C); block(f'{nm} door header', x1 + 0.10, x1 + 0.004, -w + 0.15, w - 0.15, z1 - 0.115, z1 - 0.008, mat, C)
    for sg, sn in SIDES:
        y0, y1 = sg * 0.010, sg * (w - 0.155); block(f'{nm} door {sn}', x1 + 0.075, x1 + 0.045, y0, y1, z0 + 0.145, z1 - 0.120, mat, C); [block(f'{nm} door rib {k} {sn}', x1 + 0.050, x1 + 0.022, sg * 0.060, sg * (w - 0.205), z, z + 0.075, mat, C, bevel=0.008) for k, z in enumerate([z0 + 0.30 + (tall - 0.72) * i / 4 for i in range(5)])]
        for k, y in enumerate((0.215, 0.800)):
            bar(f'{nm} lock bar {k} {sn}', (x1 - 0.010, sg * y, z0 + 0.060), (x1 - 0.010, sg * y, z1 - 0.050), 0.017, M['lockbar'], C); [block(f'{nm} bar guide {k}{j} {sn}', x1 + 0.045, x1 - 0.030, sg * (y - 0.045), sg * (y + 0.045), z - 0.022, z + 0.022, mat, C) for j, z in enumerate((z0 + 0.20, z0 + 0.95, z0 + tall * 0.62, z1 - 0.20))]
            block(f'{nm} bar handle {k} {sn}', x1 - 0.020, x1 - 0.036, sg * y, sg * (y + 0.38 * (1 if k == 0 else -1)), z0 + 1.02, z0 + 1.055, M['lockbar'], C, bevel=0.004)
        [block(f'{nm} hinge {k} {sn}', x1 + 0.04, x1 - 0.012, sg * (w - 0.215), sg * (w - 0.110), z - 0.04, z + 0.04, mat, C, bevel=0.006) for k, z in enumerate([z0 + 0.28 + (tall - 0.56) * i / 3 for i in range(4)])]


def bent(C, angle):
    """the tractor turned about the kingpin, as on a bend: angle in degrees, to its left when positive."""
    if angle:
        p = Vector(at(*PIN)); t = Matrix.Translation(p) @ Matrix.Rotation(math.radians(angle), 4, 'Z') @ Matrix.Translation(-p)
        for o in C.objects: o.data.transform(t); o.data.update()


def build(livery, C, bend=None):
    bend = BEND if bend is None else bend; LV = LIVERIES[livery]; M = P.materials(LV['paint'], trailer=dict(LV['trailer'], name='Trailer'), guard=dict(LV['guard'], name='Side frame'), chevron_red=dict(name='Chevron red', color=(0.42, 0.010, 0.010), rough=0.5), chevron_white=dict(name='Chevron white', color=(0.72, 0.72, 0.70), rough=0.5), lockbar=dict(name='Lock bar', color=(0.48, 0.48, 0.47), rough=0.45, metal=0.5), **{f'box{k}': dict(c, name=f'Box {k}') for k, c in enumerate(LV['boxes'])})
    tractor(M, C, LV); bent(C, bend); trailer(M, C, LV)
    if LV['load'] == '40': container('Box', BOX, L40, 2.896, M['box0'], M, C, LV)
    elif LV['load'] == '20': container('Box', BOX - 1.25, L20, 2.591, M['box0'], M, C, LV)
    elif LV['load']: [container(f'Box {k}', BOX - (L20 + GAP) * k, L20, 2.591, M[f'box{k}'], M, C, LV) for k in (0, 1)]
    if LV['name']: names(M, C)
    if LV['boxes'] and LV['number']: worn()
    return C


def names(M, C):
    """香城海運's own box and lorry: the line's name along both sides, across the doors and on the cab's doors."""
    ink = K.material('Line white', (0.72, 0.76, 0.70), 0.6); mid, z = BOX - L40 / 2, DECK + 2.896 / 2
    for sg, sn in SIDES:
        on = lambda x, v, d: K.on_plane(at(x, sg * (W2 + d), v), (-sg, 0, 0), (0, 0, 1))
        K.letters('香城海運', 'zh', 1.02, on(mid, z + 0.42, 0.004), ink, C, f'Line name {sn}', weight=0.012); K.letters('HEUNG SHING LINE', 'sans', 0.50, on(mid, z - 0.62, 0.004), ink, C, f'Line name en {sn}')
    K.letters('香城海運', 'zh', 0.34, K.on_plane(at(BOX - L40 - 0.045, 0.60, DECK + 2.25), (0, -1, 0), (0, 0, 1)), ink, C, 'Line name door', weight=0.006)


def worn():
    """boxes that have been round the world a few times; the lorries are washed."""
    import importlib.util
    spec = importlib.util.spec_from_file_location('ship_age', os.path.join(HERE, '..', 'jumbo', 'ship_age.py')); S = importlib.util.module_from_spec(spec); spec.loader.exec_module(S)
    import bpy
    S.age({m.name: m for m in bpy.data.materials}, 0.8, {m.name: (0.25, 0.30, 0.34, 0.04) for m in bpy.data.materials if m.name.startswith('Box ')}, ())


if __name__ == '__main__':
    stage = K.stage
    def wide(*a): c = stage(*a); c.objects['Floor'].scale = (8, 8, 1); return c
    K.stage = wide
    P.run(HERE, 'lorry', build, L, H)
