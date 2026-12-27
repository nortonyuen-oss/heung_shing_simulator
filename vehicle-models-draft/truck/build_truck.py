"""Isuzu NPR 5.5-tonne truck (wide cab), true to scale, with the bodies seen on Hong Kong's streets.
python build_truck.py [--livery basic|logistic|fish|gas|greyFish|greySteel|greyAlu|greyGas] [--samples N] [--only name,name] [--no-render] [--no-save]
Published: wheelbase 3,365, length 5,985, width 2,115 mm; cab 2,040 wide, 2,265 high, front overhang 1,110, tracks 1,680 / 1,650, tyres 215/75 R17.5
(README.md has the sources). Cab and fish body: solved from four photographs of one truck together, against that wheelbase.
"""
import math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'kit'))
import vehicle_kit as K, car_parts as P
from mathutils import Matrix
from vehicle_kit import Vector, bmesh, box, curve, patch, ribbon, rounded, smooth_line
from car_parts import SIDES, arch, cut, ring, smooth

FRONT, REAR, WB = 1.110, 4.900, 3.365                            # the ends measured from the front axle
L, H = FRONT + REAR, 3.030
FA = L / 2 - FRONT; RA = FA - WB
R, TW, RIM = 0.384, 0.215, 0.222
OUT_F, OUT_R = 0.947, 1.055
ARCH, ARCH_Z = 0.500, 0.420
BACK = -0.620                                                    # the cab's back
HALF, X0, X1, Z0 = 1.090, -0.780, -4.850, 0.860                  # the body: half width, front, back, foot
A = lambda pts: [(x + FA, z) for x, z in pts]
at = lambda x, y, z: (x + FA, y, z)
GREY = dict(paint=dict(color=(0.42, 0.43, 0.44), rough=0.34, coat=0.22), number=None)
coat = lambda color, rough=0.30, c=0.6: dict(color=color, rough=rough, coat=c)
WHITE, BLUE = (0.80, 0.80, 0.79), (0.010, 0.140, 0.510)
LIVERIES = {'basic': dict(body='steel', paint=coat((0.030, 0.190, 0.560)), box=coat(BLUE), number='KU 4387', materials=dict(sign=dict(name='Lift label', color=(0.85, 0.55, 0.02), rough=0.5)), words=True),
            'logistic': dict(body='alu', paint=coat(WHITE), panel=coat((0.010, 0.120, 0.430), 0.38, 0.3), number='MB 2076', words=True),
            'fish': dict(body='fish', paint=coat(BLUE), number='LN 5318', materials=dict(tank=dict(name='Tank paint', color=(0.110, 0.400, 0.500), rough=0.5), roof=dict(name='Bare steel', color=(0.40, 0.39, 0.36), rough=0.45, metal=0.55),
                         hose_blue=dict(name='Drain hose', color=(0.014, 0.060, 0.330), rough=0.5), tap=dict(name='Pump red', color=(0.42, 0.020, 0.015), rough=0.5), hose=dict(name='Hose', color=(0.07, 0.07, 0.065), rough=0.6), wood=dict(name='Plank', color=(0.30, 0.24, 0.17), rough=0.8))),
            'gas': dict(body='gas', paint=coat(WHITE), box=coat((0.013, 0.300, 0.640)), number='TM 8038', words=True),
            'greyFish': dict(GREY, body='fish'), 'greySteel': dict(GREY, body='steel'), 'greyAlu': dict(GREY, body='alu'), 'greyGas': dict(GREY, body='gas')}

nose_z = curve([(0.58, 1.015), (0.70, 1.060), (0.85, 1.076), (1.10, 1.080), (1.28, 1.070), (1.36, 1.052), (1.42, 1.030), (1.60, 0.972), (1.85, 0.888), (2.08, 0.806), (2.17, 0.766), (2.215, 0.735)])
half_z = curve([(0.58, 0.985), (0.85, 1.006), (1.15, 1.008), (1.36, 0.996), (1.60, 0.968), (1.90, 0.924), (2.12, 0.888), (2.215, 0.868)])
depth = curve([(0.58, 0.28), (1.30, 0.30), (1.50, 0.40), (2.215, 0.42)])
SCREEN = rounded([(-0.892, 1.436), (-0.45, 1.394), (0.0, 1.382), (0.45, 1.394), (0.892, 1.436), (0.824, 2.118), (0.40, 2.150), (0.0, 2.160), (-0.40, 2.150), (-0.824, 2.118)], [0.09, 0.2, 0.2, 0.2, 0.09, 0.09, 0.2, 0.2, 0.2, 0.09])
DOOR_GLASS = rounded(A([(0.822, 1.345), (0.795, 1.420), (0.530, 2.105), (-0.198, 2.118), (-0.188, 1.612), (0.20, 1.545)]), [0.02, 0.03, 0.05, 0.05, 0.04, 0.3])


def block(name, x0, x1, y0, y1, z0, z1, mat, C, bevel=0.0, **k):
    return K.solid(name, (abs(x1 - x0), abs(y1 - y0), abs(z1 - z0)), at((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), mat, C, bevel=bevel, **k)


def bar(name, a, b, r, mat, C, sides=8):
    a, b = Vector(at(*a)), Vector(at(*b)); bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=sides, radius1=r, radius2=r, depth=(b - a).length, matrix=Matrix.Translation((a + b) / 2) @ (b - a).to_track_quat('Z', 'Y').to_matrix().to_4x4())
    K.finish(bm, name, mat, C).data.set_sharp_from_angle(angle=math.radians(50))


def wheel(nm, x, sg, sn, M, C, rear):
    """a 17.5-inch steel wheel: the front one's hub stands out, the back ones are twins, their dish turned in."""
    t, c = R - RIM, at(x, sg * (OUT_R if rear else OUT_F), R)
    tyre = [(RIM - 0.004, 0.004), (RIM + 0.008, 0.010), (RIM + t * 0.4, 0.010), (R - 0.030, 0.0), (R - 0.008, -0.014), (R, -0.034), (R, -TW + 0.034), (R - 0.008, -TW + 0.014), (RIM + t * 0.4, -TW - 0.006), (RIM - 0.01, -TW + 0.004)]
    for k in range(2 if rear else 1):
        cc = (c[0], c[1] - sg * 0.245 * k, c[2])
        K.lathe(tyre, cc, sg, M['tyre'], C, f'Tyre {nm} {sn} {k}')
        for j in range(4): K.lathe([(R + 0.0005, -0.050 - j * 0.036), (R + 0.0005, -0.058 - j * 0.036)], cc, sg, M['dark'], C, f'Tyre groove {nm} {sn} {k}{j}')
    if rear:
        prof, hole, hz, nut, nz = [(0, -0.045), (0.062, -0.045), (0.074, -0.060), (0.078, -0.128), (0.150, -0.138), (0.176, -0.122), (0.198, -0.060), (0.207, -0.012), (0.224, 0.010), (0.234, 0.002), (0.226, -0.03)], 0.166, -0.128, 0.112, -0.134
    else:
        prof, hole, hz, nut, nz = [(0, 0.046), (0.040, 0.046), (0.056, 0.036), (0.062, 0.010), (0.128, 0.004), (0.146, -0.014), (0.176, -0.034), (0.196, -0.020), (0.206, -0.004), (0.224, 0.010), (0.234, 0.002), (0.226, -0.03)], 0.166, -0.025, 0.098, 0.008
    K.lathe(prof, c, sg, M['wheel'], C, f'Rim {nm} {sn}')
    for k in range(8):
        a = math.radians(22.5 + 45 * k)
        K.lathe([(0, 0), (0.017, 0), (0.017, -0.008)], (c[0] + hole * math.cos(a), c[1] + sg * (hz + 0.006), c[2] + hole * math.sin(a)), sg, M['dark'], C, f'Rim hole {nm} {sn} {k}', 14)
    for k in range(6):
        a = math.radians(60 * k)
        K.lathe([(0, 0.016), (0.012, 0.016), (0.014, 0)], (c[0] + nut * math.cos(a), c[1] + sg * nz, c[2] + nut * math.sin(a)), sg, M['wheel'], C, f'Wheel nut {nm} {sn} {k}', 8)


def cab(M, C, LV):
    zs = [0.58, 0.60, 0.64, 0.69, 0.75, 0.82, 0.90, 0.98, 1.06, 1.14, 1.22, 1.28, 1.32, 1.36, 1.39, 1.42, 1.46, 1.52, 1.60, 1.68, 1.76, 1.84, 1.92, 2.00, 2.06, 2.11, 2.15, 2.185, 2.215]
    def row(z, inset=0.0, up=0.0):
        return [(x, y, z + up) for x, y in P.outline(nose_z(z) + FA - inset * 1.3, BACK + FA + 0.045 * smooth(1.5, 2.2, z) + inset, half_z(z) - inset, (depth(z), 4.0, 3.2), (0.14, 4.0, 3.4), lambda x: 0.022 * smooth(-0.25, BACK, x - FA), sides=70)]
    s = K.loft([row(z) for z in zs] + [row(2.215, i, u) for i, u in ((0.008, 0.012), (0.024, 0.024), (0.05, 0.034), (0.09, 0.040))], lambda x, y, yi: 0.012 * (1 - (y / max(0.05, yi)) ** 2) * smooth(0.0, 0.4, yi))
    seam = lambda line, view, sg, nm, w=0.008, **k: ribbon(s, line, view, sg, w, M['seam'], C, nm, lift=0.0006, **k)
    press = lambda line, view, sg, nm, w=0.010, **k: ribbon(s, line, view, sg, w, M['cup'], C, nm, lift=0.0008, **k)
    fr = lambda c: c.x > FA + 0.5
    bm = s.bm.copy()
    P.cut_arches(bm, (FA,), ARCH, ARCH_Z)
    for sg in (1, -1): cut(bm, DOOR_GLASS, 'side', sg)
    cut(bm, SCREEN, 'end', 1)
    REAR_GLASS = rounded(box(-0.42, 1.50, 0.42, 1.92), 0.06); cut(bm, REAR_GLASS, 'end', -1)
    P.lining(bm, s, M['lining'], C)
    K.finish(bm, 'Cab', M['paint'], C, s)
    patch(s, SCREEN, 'end', 1, M['glass'], C, 'Windscreen', lift=-0.003); ribbon(s, SCREEN, 'end', 1, 0.034, M['rubber'], C, 'Windscreen rubber', lift=0.003, closed=True)
    patch(s, REAR_GLASS, 'end', -1, M['glass'], C, 'Rear glass', lift=-0.003); ribbon(s, REAR_GLASS, 'end', -1, 0.030, M['rubber'], C, 'Rear glass rubber', lift=0.003, closed=True)
    P.wiper(s, -0.12, -0.74, 1.440, 1.500, M, C, 0, base=(-0.28, 1.385)); P.wiper(s, 0.72, 0.10, 1.470, 1.440, M, C, 1, base=(0.56, 1.385))
    for sg, sn in SIDES:
        side = lambda line, nm, **k: seam(line, 'side', sg, f'{nm} {sn}', **k)
        patch(s, DOOR_GLASS, 'side', sg, M['glass'], C, f'Door glass {sn}', lift=-0.004); ribbon(s, DOOR_GLASS, 'side', sg, 0.034, M['rubber'], C, f'Door glass rubber {sn}', lift=0.003, closed=True, step=0.02)
        side(smooth_line(A([(0.905, 0.590), (0.905, 0.95), (0.900, 1.30), (0.865, 1.440), (0.760, 1.760), (0.610, 2.130), (0.560, 2.178), (0.480, 2.190)])), 'Door front')
        side(smooth_line(A([(0.480, 2.190), (0.0, 2.196), (-0.215, 2.190), (-0.262, 2.150), (-0.270, 1.60), (-0.270, 0.930)])), 'Door rear')
        side(A([(0.905, 0.592), (0.470, 0.592)]), 'Door foot')
        press(smooth_line(A([(0.880, 1.130), (0.40, 1.165), (-0.255, 1.180)])), 'side', sg, f'Door crease {sn}', w=0.008)
        patch(s, rounded(A(box(-0.205, 1.110, -0.098, 1.325)), 0.030), 'side', sg, M['black'], C, f'Handle cup {sn}', lift=0.003, edge=0.004)
        q = s.hit(-0.150 + FA, 1.217, 'side', sg); K.solid(f'Handle {sn}', (0.036, 0.022, 0.170), (q.x, q.y + sg * 0.012, q.z), M['black'], C, bevel=0.008)
        patch(s, rounded(A([(0.640, 0.700), (0.830, 0.700), (0.830, 0.800), (0.700, 0.810), (0.640, 0.775)]), 0.012), 'side', sg, M['black'], C, f'Side lamp bed {sn}', lift=0.010, edge=0.010)
        patch(s, rounded(A(box(0.672, 0.718, 0.818, 0.782)), 0.010), 'side', sg, M['lens'], C, f'Side lamp {sn}', lift=0.013)
        # the arch in black, and the step before it with its amber reflector
        ribbon(s, arch(FA, ARCH + 0.026, ARCH_Z, 40)[2:-1], 'side', sg, 0.062, M['clad'], C, f'Arch {sn}', lift=0.022)
        block(f'Step {sn}', 0.900, 0.455, sg * 0.830, sg * 1.000, 0.505, 0.585, M['clad'], C, bevel=0.012); block(f'Step reflector {sn}', 0.780, 0.620, sg * 0.985, sg * 1.004, 0.530, 0.562, M['amber'], C, bevel=0.004)
        for k in range(6): block(f'Step rib {k} {sn}', 0.880 - k * 0.07, 0.855 - k * 0.07, sg * 0.84, sg * 0.985, 0.584, 0.590, M['black'], C)
        ribbon(s, A([(-0.45, 2.080), (-0.45, 1.560)]), 'side', sg, 0.045, M['black'], C, f'Breather {sn}', lift=0.012)
        # wheel housing, its flap behind
        w = K.lathe([(0.0, -0.36), (ARCH + 0.004, -0.36), (ARCH + 0.004, 0.010)], at(0, sg * 0.985, ARCH_Z), sg, M['dark'], C, f'Wheel well {sn}', 48)
        wm = bmesh.new(); wm.from_mesh(w.data); bmesh.ops.bisect_plane(wm, geom=wm.verts[:] + wm.edges[:] + wm.faces[:], plane_co=(0, 0, 0.56), plane_no=(0, 0, -1), clear_outer=True); wm.to_mesh(w.data); wm.free()
        block(f'Front flap {sn}', -0.505, -0.520, sg * 0.700, sg * 0.960, 0.260, 0.800, M['clad'], C, bevel=0.004)
        # mirror on its arm from the corner of the front
        a, near = s.hit(sg * 0.800, 1.375, 'end', 1), sg == 1; mx, my = (1.270, 1.140) if near else (1.020, 1.235); m = Vector(at(mx, sg * my, 1.630))
        K.solid(f'Mirror foot {sn}', (0.070, 0.150, 0.050), a, M['paint'], C, bevel=0.015)
        K.tube([a, a + Vector((0.050, sg * 0.05, 0.010)), Vector(at(mx + 0.045, sg * (my - 0.030), 1.385)), Vector(at(mx + 0.020, sg * my, 1.440)), m], 0.013, M['black'], C, f'Mirror arm {sn}')
        P.egg(f'Mirror {sn}', (0.085, 0.200, 0.310), m, M['black'], C, square=4.2); K.solid(f'Mirror glass {sn}', (0.008, 0.170, 0.265), m - Vector((0.043, 0, 0)), M['mirror_glass'], C, bevel=0.003)
        if near:
            r = Vector(at(1.400, 1.030, 1.530)); K.tube([Vector(at(mx + 0.045, my - 0.030, 1.385)), r], 0.010, M['black'], C, 'Round mirror arm'); P.egg('Round mirror', (0.070, 0.175, 0.175), r, M['black'], C, square=2.0)
        # lamps: the turn lamp over the main one, in one tall cluster
        e = lambda pts: [(sg * y, z) for y, z in pts]
        lamp = rounded(e([(0.715, 1.085), (0.800, 1.140), (0.985, 1.205), (0.992, 0.715), (0.715, 0.705)]), [0.02, 0.10, 0.01, 0.01, 0.02])
        patch(s, lamp, 'end', 1, M['reflector'], C, f'Lamp bed {sg}', lift=0.002, where=fr)
        patch(s, ring(sg * 0.835, 0.812, 0.078, 0.082), 'end', 1, M['mirror_glass'], C, f'Reflector {sg}', lift=0.004, where=fr); ribbon(s, ring(sg * 0.835, 0.812, 0.080, 0.084), 'end', 1, 0.008, M['bowl'], C, f'Reflector ring {sg}', lift=0.006, closed=True, step=0.02)
        patch(s, rounded(e([(0.750, 0.955), (0.905, 0.955), (0.905, 1.060), (0.750, 1.040)]), 0.03), 'end', 1, M['amber'], C, f'Turn lamp {sg}', lift=0.004, where=fr)
        ribbon(s, e([(0.712, 0.922), (0.990, 0.930)]), 'end', 1, 0.014, M['bowl'], C, f'Lamp divider {sg}', lift=0.009)
        patch(s, lamp, 'end', 1, M['headlens'], C, f'Head lens {sg}', lift=0.011, where=fr); ribbon(s, lamp, 'end', 1, 0.010, M['black'], C, f'Lamp edge {sg}', lift=0.010, closed=True, step=0.02)
        seam(e([(0.695, 1.330), (0.695, 0.690)]), 'end', 1, f'Front panel side {sg}'); seam(e([(0.880, 1.345), (0.695, 1.332)]), 'end', 1, f'Front corner {sg}')
        # the grille's end slots
        for k, z in enumerate((0.968, 0.846)): patch(s, rounded(box(min(sg * 0.400, sg * 0.660), z - 0.022, max(sg * 0.400, sg * 0.660), z + 0.022), 0.008), 'end', 1, M['dark'], C, f'Grille end slot {k} {sg}', lift=0.002, where=fr)
        for k, z in enumerate((0.968, 0.846)):
            for j in range(5): ribbon(s, [(sg * (0.440 + j * 0.045), z - 0.020), (sg * (0.440 + j * 0.045), z + 0.020)], 'end', 1, 0.008, M['black'], C, f'Slot bar {k}{j} {sg}', lift=0.004)
    seam([(-0.695, 1.330), (0.695, 1.330)], 'end', 1, 'Front panel top')
    for k, z in enumerate((0.982, 0.862)):
        patch(s, rounded(box(-0.235, z - 0.024, 0.235, z + 0.024), 0.008), 'end', 1, M['dark'], C, f'Grille slot {k}', lift=0.002, where=fr)
        for j in range(10): ribbon(s, [(-0.2025 + j * 0.045, z - 0.022), (-0.2025 + j * 0.045, z + 0.022)], 'end', 1, 0.008, M['black'], C, f'Slot mid bar {k}{j}', lift=0.004)
    for k, z in enumerate((0.922, 0.796)): ribbon(s, [(-0.670, z), (0.670, z)], 'end', 1, 0.052, M['paint'], C, f'Grille bar {k}', lift=0.016)
    patch(s, rounded(box(-0.690, 0.640, 0.690, 0.750), 0.02), 'end', 1, M['dark'], C, 'Under the grille', lift=0.003, where=fr)
    K.letters('ISUZU', 'sans', 0.062, K.on_sheet(s, 0.0, 1.135, 'end', 1, lift=0.006), M['bright'], C, 'Maker', width=0.330, weight=0.012)

    # ── bumper: its own piece, square at the corners ──
    zb = [0.380, 0.387, 0.405, 0.43, 0.46, 0.52, 0.58, 0.625, 0.648, 0.656]
    pull = {0.380: 0.045, 0.387: 0.024, 0.405: 0.008, 0.648: 0.010, 0.656: 0.030}
    b = K.loft([[(x, y, z) for x, y in P.outline(1.100 + FA - pull.get(z, 0.0), 0.50 + FA, 0.992 - pull.get(z, 0.0) * 0.8, (0.26, 3.8, 3.0), (0.02, 9, 9), sides=20)] for z in zb], lambda x, y, yi: 0.0)
    bm = b.bm.copy(); bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=at(0.905, 0, 0), plane_no=(-1, 0, 0), clear_outer=True); K.finish(bm, 'Bumper', M['paint'], C, b)
    for sg in (1, -1):
        e = lambda y0, z0, y1, z1, r: rounded(box(min(sg * y0, sg * y1), z0, max(sg * y0, sg * y1), z1), r)
        patch(b, e(0.690, 0.468, 0.880, 0.552, 0.015), 'end', 1, M['black'], C, f'Fog lamp bed {sg}', lift=0.002); patch(b, e(0.705, 0.480, 0.865, 0.540, 0.012), 'end', 1, M['lens'], C, f'Fog lamp {sg}', lift=0.005)
        patch(b, e(0.340, 0.500, 0.520, 0.600, 0.020), 'end', 1, M['dark'], C, f'Tow hole {sg}', lift=0.002); ribbon(b, e(0.340, 0.500, 0.520, 0.600, 0.020), 'end', 1, 0.010, M['paint'], C, f'Tow hole lip {sg}', lift=0.006, closed=True)
    P.plate('Front', at(1.110, 0, 0.520), 1, M, C, LV['number'], tall=False)

    # ── inside ──
    S = K.solid
    S('Cab floor', (1.35, 1.80, 0.03), at(0.10, 0, 0.99), M['carpet'], C); S('Dashboard', (0.34, 1.62, 0.24), at(0.780, 0, 1.310), M['trim'], C, bevel=0.06); S('Instrument hood', (0.22, 0.44, 0.07), at(0.700, -0.45, 1.445), M['trim'], C, bevel=0.02)
    for y, nm, w in ((-0.48, 'Driver', 0.50), (0.50, 'Passenger', 0.48), (0.06, 'Middle', 0.40)): P.seat(nm, -0.36 + FA, y, 1.17, w, M, C, tall=0.60, lean=-8)
    P.steering(at(0.400, -0.48, 1.480), M, C, tilt=36, r=0.205)
    return s


def deflector(M, C):
    """the wind deflector on the cab's roof: a skirt as wide as the roof, the hump on it narrower in front."""
    top = curve([(-0.310, 2.957), (-0.060, 2.812), (0.180, 2.625), (0.420, 2.395), (0.560, 2.292), (0.700, 2.236)])
    wide = curve([(-0.310, 0.795), (-0.10, 0.735), (0.180, 0.625), (0.420, 0.520), (0.700, 0.420)])
    n, m, rows, bm = 34, 24, [], bmesh.new()
    for i in range(n + 1):
        x = 0.700 - 1.015 * i / n
        h, w1, w0 = top(x) - 2.205, wide(x), 0.885 * (1 - 0.30 * smooth(0.45, 0.72, x))
        half = [(w0, 0.0), (w0, 0.25 * min(0.10, h * 0.5)), (w0 - 0.012, min(0.075, h * 0.45))]
        k = min(0.075, h * 0.45); rest = h - k
        for j in range(1, 9):       # up the side: in at the waist, then the hump's own flank
            t = j / 8; half.append((w0 - 0.012 - (w0 - 0.012 - w1) * smooth(0.0, 0.62, t), k + rest * 0.86 * t))
        half += [(w1 - 0.020, k + rest * 0.945), (w1 - 0.060, k + rest * 0.985), (w1 - 0.130, h), (w1 * 0.55, h + 0.012), (0.0, h + 0.020)]
        rows.append([bm.verts.new(at(x, y, 2.205 + z)) for y, z in half] + [bm.verts.new(at(x, -y, 2.205 + z)) for y, z in half[-2::-1]])
    for a, b in zip(rows, rows[1:]):
        for k in range(len(a) - 1): bm.faces.new((a[k], a[k + 1], b[k + 1], b[k]))
    # the back edge turned in: a thin shell, open behind
    lip = [bm.verts.new((v.co.x + 0.012, v.co.y * 0.965, 2.205 + (v.co.z - 2.205) * 0.965)) for v in rows[-1]]
    deep = [bm.verts.new((v.co.x + 0.260, v.co.y * 0.66, 2.205 + (v.co.z - 2.205) * 0.55)) for v in rows[-1]]
    dark = []
    for k in range(len(lip) - 1): bm.faces.new((rows[-1][k], rows[-1][k + 1], lip[k + 1], lip[k])); dark.append(bm.faces.new((lip[k], lip[k + 1], deep[k + 1], deep[k])))
    dark.append(bm.faces.new(deep))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in dark: f.material_index = 1
    ob = K.finish(bm, 'Wind deflector', [M['paint'], M['dark']], C); ob.data.set_sharp_from_angle(angle=math.radians(48))
    for sg in (1, -1):
        for k in (0, 1): K.solid(f'Deflector bolt {k} {sg}', (0.016, 0.010, 0.016), at(-0.02 + 0.16 * k, sg * 0.882, 2.262), M['black'], C, bevel=0.003)


def chassis(M, C):
    for sg, sn in SIDES:
        block(f'Frame rail {sn}', 0.950, -4.700, sg * 0.355, sg * 0.425, 0.620, 0.830, M['black'], C, bevel=0.006)
        wheel('front', 0.0, sg, sn, M, C, False); wheel('rear', -WB, sg, sn, M, C, True)
        # the mudguard over the twins, on its stay, and the flap
        rows, bm = [], bmesh.new()
        for k in range(25):
            a = math.radians(4 + 172 * k / 24); r = 0.475
            rows.append([bm.verts.new(at(-WB + (r + d) * math.cos(a), sg * y, R + 0.030 + (r + d) * math.sin(a))) for y, d in ((0.560, 0), (1.045, 0), (1.080, -0.012), (1.080, -0.036))])
        for a, b in zip(rows, rows[1:]):
            for k in range(3): bm.faces.new((a[k], a[k + 1], b[k + 1], b[k]))
        K.finish(bm, f'Mudguard {sn}', M['clad'], C).data.set_sharp_from_angle(angle=math.radians(40))
        block(f'Rear flap {sn}', -WB - 0.478, -WB - 0.492, sg * 0.580, sg * 1.050, 0.220, 0.460, M['clad'], C, bevel=0.004)
        for k, x in enumerate((-0.9, -2.75, -4.10)): block(f'Body bearer {k} {sn}', x + 0.03, x - 0.03, sg * 0.40, sg * 1.02, 0.800, Z0, M['black'], C)
    for k, x in enumerate((-0.75, -1.7, -2.6, -3.9, -4.65)): block(f'Cross member {k}', x + 0.04, x - 0.04, -0.40, 0.40, 0.650, 0.800, M['black'], C)
    bar('Front axle', (0, -0.80, 0.400), (0, 0.80, 0.400), 0.050, M['dark'], C); bar('Rear axle', (-WB, -0.95, R), (-WB, 0.95, R), 0.070, M['dark'], C, 12)
    P.egg('Differential', (0.42, 0.40, 0.42), at(-WB, 0, R), M['dark'], C); bar('Propeller shaft', (-0.4, 0, 0.560), (-WB, 0, 0.430), 0.045, M['dark'], C)
    block('Engine', 0.55, -0.95, -0.34, 0.34, 0.480, 0.930, M['dark'], C, bevel=0.05)
    block('Fuel tank', -1.35, -2.15, -0.98, -0.47, 0.400, 0.760, M['steel'], C, bevel=0.06); block('Battery box', -1.45, -1.90, 0.47, 0.93, 0.500, 0.780, M['black'], C, bevel=0.02)
    block('Exhaust box', -0.72, -1.22, 0.16, 0.56, 0.440, 0.740, M['steel'], C, bevel=0.07)
    block('Air tank', -2.30, -2.75, 0.46, 0.72, 0.470, 0.730, M['black'], C, bevel=0.09)


def tail_lamps(M, C, x, y0, y1, z0, z1, frame='steel'):
    for sg in (1, -1):
        block(f'Tail lamp bed {sg}', x + 0.02, x - 0.006, sg * (y0 - 0.02), sg * (y1 + 0.02), z0 - 0.02, z1 + 0.02, M[frame], C, bevel=0.004)
        w = (y1 - y0) / 4
        for a, b, mat, nm in ((0, 1, 'lens', 'Reverse lamp'), (1, 3, 'tail', 'Tail lamp'), (3, 4, 'amber', 'Tail indicator')):
            block(f'{nm} {sg}', x, x - 0.016, sg * (y0 + w * a), sg * (y0 + w * b), z0, z1, M[mat], C, bevel=0.003)


def rear_bar(M, C):
    """the frame's own tail: under-run bar with its chevrons, lamps and plate."""
    block('Under-run bar', -4.76, -4.84, -0.98, 0.98, 0.440, 0.540, M['black'], C, bevel=0.008)
    for sg in (1, -1):
        block(f'Bar stay {sg}', -4.62, -4.78, sg * 0.36, sg * 0.42, 0.500, 0.800, M['black'], C)
        for k in range(6): block(f'Chevron {k} {sg}', -4.838, -4.844, sg * (0.56 + 0.068 * k), sg * (0.628 + 0.068 * k), 0.448, 0.532, M['chevron_red' if k % 2 else 'chevron_yellow'], C)
    tail_lamps(M, C, -4.80, 0.560, 0.900, 0.640, 0.760, 'black')
    for sg in (1, -1): block(f'Lamp stay {sg}', -4.70, -4.79, sg * 0.40, sg * 0.90, 0.690, 0.730, M['black'], C)


def side_guards(M, C, x0=-0.98, x1=-WB + 0.56):
    for sg, sn in SIDES:
        for k, z in enumerate((0.500, 0.680)): block(f'Side guard {k} {sn}', x0, x1, sg * 0.985, sg * 1.015, z - 0.035, z + 0.035, M['steel'], C, bevel=0.008)
        for k, x in enumerate((x0 - 0.20, x1 + 0.20)): block(f'Guard post {k} {sn}', x + 0.025, x - 0.025, sg * 0.955, sg * 0.985, 0.450, Z0, M['black'], C)


def fish(M, C, LV):
    """a live-fish truck: tanks down both sides of a gangway, thick walls, a steel roof on posts."""
    T, zt = 0.060, 1.880
    for sg, sn in SIDES:
        block(f'Side wall {sn}', X0, X1 + 0.052, sg * (HALF - T), sg * HALF, Z0, zt, M['box'], C, bevel=0.012)
        for k, x in enumerate((-0.815, -2.965, -4.815)): block(f'Post {k} {sn}', x + 0.030, x - 0.030, sg * 1.030, sg * 1.085, zt - 0.02, 2.760, M['steel'], C, bevel=0.004)
        for k, z in enumerate((2.200, 2.500)): bar(f'Rail {k} {sn}', (-0.82, sg * 1.055, z), (-4.81, sg * 1.055, z), 0.018, M['steel'], C)
        # tanks: a wall along the gangway, walls across, water, lids thrown up against the side
        block(f'Tank inner wall {sn}', -1.00, -4.02, sg * 0.350, sg * 0.400, 0.920, 1.560, M['tank'], C, bevel=0.008); block(f'Tank back wall {sn}', -4.02, -4.07, sg * 0.350, sg * 1.03, 0.920, 1.560, M['tank'], C, bevel=0.008)
        for k in range(4):
            x = -1.00 - k * 0.995; block(f'Tank wall {k} {sn}', x, x - 0.045, sg * 0.39, sg * 1.03, 0.920, 1.555, M['tank'], C)
            if k < 3:
                block(f'Water {k} {sn}', x - 0.04, x - 1.00, sg * 0.40, sg * 1.03, 1.30, 1.470, M['water'], C)
                K.solid(f'Tank lid {k} {sn}', (0.800, 0.022, 0.640), at(x - 0.50, sg * 0.935, 1.860), M['tank'], C, bevel=0.004, rot=(sg * math.radians(14), 0, 0))
                bar(f'Air pipe {k} {sn}', (x - 0.22, sg * 1.020, 2.500), (x - 0.22, sg * 0.980, 1.400), 0.012, M['hose'], C, 6)
        block(f'Cable box {sn}', -1.45, -2.95, sg * 0.80, sg * 1.02, 2.500, 2.700, M['steel'], C, bevel=0.004)
        for k in range(6): block(f'Cable box rib {k} {sn}', -1.62 - k * 0.24, -1.65 - k * 0.24, sg * 1.018, sg * 1.030, 2.505, 2.695, M['frame'], C)
        for k, x in enumerate((-1.42, -1.82, -2.68, -3.90, -4.03)): bar(f'Drain hose {k} {sn}', (x, sg * 1.02, Z0), (x + 0.012, sg * 1.03, 0.300 if k % 2 else 0.190), 0.026, M['hose_blue'], C)
        for k, x in enumerate((-1.42, -1.82, -2.68, -3.90, -4.03)): block(f'Drain tap {k} {sn}', x + 0.03, x - 0.03, sg * 1.0, sg * 1.062, 0.755, 0.805, M['tap'], C, bevel=0.008)
    block('Front wall', X0, X0 - T, -HALF + 0.03, HALF - 0.03, Z0, 2.330, M['box'], C, bevel=0.010); block('Tank front', -0.84, -1.00, -1.03, 1.03, 0.92, 2.060, M['tank'], C, bevel=0.006)
    block('Floor', X0, X1 + 0.052, -HALF + 0.02, HALF - 0.02, Z0, 0.930, M['tank'], C)
    # the roof: arched across, its edges folded down; the closed box of steel over the cab
    arc = [(1.100, 2.730), (1.085, 2.800), (1.000, 2.925), (0.975, 2.945)] + [(0.95 * math.cos(math.pi * k / 24), 2.950 + 0.060 * math.sin(math.pi * k / 24)) for k in range(1, 24)] + [(-0.975, 2.945), (-1.000, 2.925), (-1.085, 2.800), (-1.100, 2.730)]
    bm = bmesh.new(); rows = [[bm.verts.new(at(x, y * (1 - d * 0.03), z - d * 0.03)) for y, z in arc] for x, d in ((-0.610, 1), (-0.625, 0), (-2.9, 0), (-4.905, 0), (-4.920, 1))]
    faces = [bm.faces.new((a[k], a[k + 1], b[k + 1], b[k])) for a, b in zip(rows, rows[1:]) for k in range(len(arc) - 1)]
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if faces[len(arc) // 2].normal.z < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    ge = bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.016)
    ob = K.finish(bm, 'Roof', M['roof'], C); ob.data.set_sharp_from_angle(angle=math.radians(25))
    for sg, sn in SIDES:
        bar(f'Roof edge {sn}', (-0.63, sg * 1.092, 2.735), (-4.90, sg * 1.092, 2.735), 0.014, M['steel'], C)
        block(f'Shroud side {sn}', -0.625, -0.800, sg * 1.055, sg * 1.085, 2.330, 2.760, M['steel'], C, bevel=0.004)
    bm = bmesh.new(); poly = [(-1.07, 2.330), (1.07, 2.330)] + arc
    f0 = [bm.verts.new(at(-0.630, y * 0.985, z - 0.006)) for y, z in poly]; bm.faces.new(f0); K.finish(bm, 'Shroud front', M['steel'], C, smooth=False)
    block('Shroud floor', -0.636, -0.800, -1.06, 1.06, 2.325, 2.345, M['steel'], C)
    for k, y in enumerate((-0.80, -0.40, 0.0, 0.40, 0.80)): block(f'Roof purlin {k}', -0.80, -4.86, y - 0.025, y + 0.025, 2.900 + 0.035 * (1 - abs(y)), 2.945 + 0.045 * (1 - abs(y)), M['steel'], C)
    for k, x in enumerate((-2.96, -4.84)): block(f'Roof beam {k}', x + 0.025, x - 0.025, -1.03, 1.03, 2.800, 2.860, M['steel'], C, bevel=0.006)
    block('Pump', -1.10, -1.60, -0.30, 0.18, 2.300, 2.600, M['tap'], C, bevel=0.04); block('Pump shelf', -1.00, -1.75, -0.95, 0.95, 2.240, 2.280, M['steel'], C); K.lathe([(0, 0), (0.09, 0), (0.09, -0.12), (0, -0.12)], at(-1.35, -0.32, 2.45), -1, M['black'], C, 'Pump pulley', 24)
    # the tail: a cut-down gate, the bare steel panel under it, a plank for a step
    gate = [(-HALF, Z0 + 0.010), (HALF, Z0 + 0.010), (HALF, zt), (HALF - T, zt), (HALF - T, 1.450), (0.680, 1.450), (0.480, 1.135), (-0.480, 1.135), (-0.680, 1.450), (-HALF + T, 1.450), (-HALF + T, zt), (-HALF, zt)]
    def slab(poly, x0, x1, mat, nm):
        bm = bmesh.new(); a, b = [[bm.verts.new(at(x, y, z)) for y, z in poly] for x in (x0, x1)]
        bm.faces.new(a); bm.faces.new(b[::-1])
        for k in range(len(poly)): bm.faces.new((a[k], b[k], b[(k + 1) % len(poly)], a[(k + 1) % len(poly)]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return K.finish(bm, nm, mat, C, smooth=False)
    slab(gate, X1 + 0.05, X1, M['box'], 'Tail gate')
    trim = [(HALF - T, 1.450), (0.680, 1.450), (0.480, 1.135), (-0.480, 1.135), (-0.680, 1.450), (-HALF + T, 1.450)]
    for k, (a, b) in enumerate(zip(trim, trim[1:])): K.tube([at(X1 - 0.004, *a), at(X1 - 0.004, *b)], 0.016, M['frame'], C, f'Gate trim {k}', 6)
    slab([(-HALF + 0.004, Z0 + 0.010), (HALF - 0.004, Z0 + 0.010), (HALF - 0.004, 0.665), (1.065, 0.625), (1.000, 0.605), (0.460, 0.535), (-0.460, 0.535), (-1.000, 0.605), (-1.065, 0.625), (-HALF + 0.004, 0.665)], X1 + 0.045, X1 - 0.004, M['roof'], 'Tail panel')
    tail_lamps(M, C, X1 - 0.006, 0.530, 0.870, 0.705, 0.825)
    block('Plate recess', X1 + 0.01, X1 - 0.007, -0.270, 0.270, 0.600, 0.825, M['steel'], C, bevel=0.004)
    P.plate('Rear', at(X1 - 0.012, 0, 0.712), -1, M, C, LV['number'], tall=False)
    block('Step plank', -4.80, -4.99, -0.980, 0.980, 0.425, 0.485, M['wood'], C, bevel=0.012)
    for sg in (1, -1): block(f'Plank stay {sg}', -4.60, -4.96, sg * 0.36, sg * 0.44, 0.485, 0.640, M['hose_blue'], C)
    K.lathe([(0, 0.30), (0.20, 0.30), (0.255, 0.27), (0.265, 0.12), (0.275, 0.10), (0.275, -0.10), (0.265, -0.12), (0.255, -0.27), (0.20, -0.30), (0, -0.30)], (0, 0, 0), 1, M['hose_blue'], C, 'Drum', 32)
    ob = C.objects['Drum']
    for v in ob.data.vertices: x, y, z = v.co; v.co = at(-4.47 + x, 0.66 + z, 1.25 + y)
    ob.data.flip_normals()


def shell(M, C, z1, roof_mat, wall_mat, skip=()):
    """a closed body: walls, roof, floor."""
    for sg, sn in SIDES:
        if 'side' not in skip: block(f'Side panel {sn}', X0, X1, sg * (HALF - 0.035), sg * HALF, Z0, z1, M[wall_mat], C)
    block('Front panel', X0, X0 - 0.035, -HALF + 0.036, HALF - 0.036, Z0, z1, M[wall_mat], C); block('Floor', X0, X1, -HALF + 0.01, HALF - 0.01, Z0, Z0 + 0.06, M['steel'], C)


def steel(M, C, LV):
    """a sheet-steel body with side doors, and a tail lift folded up behind."""
    z1 = 2.985
    shell(M, C, z1, 'box', 'box')
    block('Roof', X0, X1, -HALF, HALF, z1 - 0.01, z1 + 0.025, M['box'], C, bevel=0.012)
    for sg, sn in SIDES:
        block(f'Roof rail {sn}', X0 + 0.01, X1 - 0.01, sg * (HALF - 0.05), sg * (HALF + 0.012), z1 - 0.045, z1 + 0.035, M['box'], C, bevel=0.012); block(f'Foot rail {sn}', X0 + 0.01, X1, sg * (HALF - 0.05), sg * (HALF + 0.008), Z0 - 0.03, Z0 + 0.045, M['box'], C, bevel=0.010)
        y = sg * (HALF + 0.002)
        def frame(x0, x1, za, zb, w, mat, nm, d=0.014):
            for k, (a, b, c, e) in enumerate(((x0, x1, zb - w, zb), (x0, x1, za, za + w), (x0, x0 - w, za + w, zb - w), (x1 + w, x1, za + w, zb - w))): block(f'{nm} frame {k} {sn}', a, b, y, y + sg * d, c, e, M[mat], C, bevel=0.003)
        # the crew's little door with its window, then (nearside) the tall loading door with its rods
        frame(-0.980, -1.600, 0.960, 2.560, 0.028, 'frame', 'Small door'); block(f'Small door glass {sn}', -1.110, -1.450, y - sg * 0.01, y + sg * 0.006, 1.800, 2.350, M['privacy'], C); frame(-1.090, -1.470, 1.780, 2.370, 0.022, 'frame', 'Door window', 0.016)
        block(f'Small door lock {sn}', -1.500, -1.565, y, y + sg * 0.022, 1.620, 1.720, M['black'], C, bevel=0.006)
        if sg == 1:
            frame(-1.720, -2.420, 0.930, 2.900, 0.032, 'frame', 'Loading door')
            for k, x in enumerate((-1.790, -2.350)): bar(f'Door rod {k}', (x, y + 0.028, 0.92), (x, y + 0.028, 2.91), 0.012, M['frame'], C)
            for k, z in enumerate((1.05, 1.65, 2.25, 2.80)): block(f'Rod clip {k}', -2.310, -2.390, y, y + 0.034, z - 0.02, z + 0.02, M['frame'], C, bevel=0.004)
            block('Rod handle', -2.200, -2.360, y + 0.02, y + 0.040, 1.380, 1.405, M['frame'], C, bevel=0.004)
        # the skirt behind the back wheels that carries the lamps
        block(f'Lamp skirt {sn}', -4.42, X1, sg * (HALF - 0.03), sg * HALF, 0.520, Z0, M['box'], C); block(f'Lamp skirt back {sn}', X1 + 0.03, X1, sg * 0.700, sg * HALF, 0.520, Z0 + 0.02, M['box'], C)
        bar(f'Side guard {sn}', (-0.95, sg * 1.02, 0.600), (-2.78, sg * 1.02, 0.600), 0.028, M['black'], C)
        for k, x in enumerate((-1.15, -2.55)): bar(f'Guard post {k} {sn}', (x, sg * 1.02, 0.600), (x, sg * 1.00, Z0), 0.022, M['black'], C)
    tail_lamps(M, C, X1 - 0.002, 0.735, 1.045, 0.690, 0.830, 'black')
    for sg in (1, -1): block(f'Tail post {sg}', X1 + 0.06, X1 - 0.003, sg * 1.000, sg * (HALF - 0.036), Z0 - 0.02, 2.770, M['box'], C)
    # over the lift: the header with its strip lamps
    block('Tail header', X1 + 0.02, X1 - 0.050, -HALF, HALF, 2.760, z1 + 0.03, M['box'], C, bevel=0.010)
    for k, z in enumerate((2.835, 2.925)): block(f'Header strip {k}', X1 - 0.045, X1 - 0.056, -0.98, 0.98, z - 0.010, z + 0.010, M['frame'], C)
    # the platform standing up
    xa, xb = X1 - 0.004, X1 - 0.060
    block('Lift platform', xa, xb, -1.010, 1.010, 0.930, 2.740, M['lift'], C, bevel=0.010)
    for k, z in enumerate((1.00, 1.28, 1.56, 1.84, 2.12, 2.40)): block(f'Lift rib {k}', xb, xb - 0.022, -0.99, 0.99, z - 0.014, z + 0.014, M['lift'], C, bevel=0.004)
    block('Lift lip', xb, xb - 0.030, -1.000, 1.000, 2.500, 2.735, M['lift_worn'], C, bevel=0.008)
    for sg in (1, -1):
        block(f'Lift upright {sg}', xb, xb - 0.045, sg * 0.560, sg * 0.700, 0.940, 2.500, M['lift'], C, bevel=0.010)
        K.tube([at(xb - 0.040, sg * 0.630, 1.060), at(-4.62, sg * 0.560, 0.560), at(-4.30, sg * 0.480, 0.640)], 0.045, M['lift'], C, f'Lift arm {sg}', 8)
        K.lathe([(0, 0.03), (0.050, 0.03), (0.055, 0.0), (0.055, -0.03), (0, -0.03)], at(xb - 0.075, sg * 0.760, 1.040), sg, M['frame'], C, f'Lift roller {sg}', 24)
    block('Lift sign', xb - 0.022, xb - 0.028, -0.330, 0.330, 2.170, 2.380, M['sign'], C); block('Under-run bar', -4.70, -4.78, -0.70, 0.70, 0.430, 0.520, M['lift'], C, bevel=0.010)
    P.plate('Rear', at(-4.795, 0, 0.690), -1, M, C, LV['number'], tall=False); block('Plate stay', -4.70, -4.79, -0.25, 0.25, 0.625, 0.755, M['black'], C)


def rear_doors(M, C, z1, mat, y=HALF - 0.075):
    """two doors, each with a locking rod and three hinges."""
    for sg in (1, -1):
        block(f'Rear door {sg}', X1 + 0.03, X1 - 0.012, sg * 0.006, sg * y, Z0 + 0.075, z1 - 0.075, M[mat], C, bevel=0.004)
        bar(f'Rear rod {sg}', (X1 - 0.034, sg * 0.130, Z0 + 0.03), (X1 - 0.034, sg * 0.130, z1 - 0.03), 0.014, M['frame'], C)
        for k in range(5): z = Z0 + 0.20 + k * (z1 - Z0 - 0.40) / 4; block(f'Rear rod clip {k} {sg}', X1 - 0.012, X1 - 0.046, sg * 0.105, sg * 0.155, z - 0.018, z + 0.018, M['frame'], C, bevel=0.004)
        block(f'Rear rod handle {sg}', X1 - 0.040, X1 - 0.056, sg * 0.130, sg * 0.420, 1.360, 1.388, M['frame'], C, bevel=0.005)
        for k in range(4): z = Z0 + 0.24 + k * (z1 - Z0 - 0.48) / 3; block(f'Rear hinge {k} {sg}', X1 - 0.010, X1 - 0.026, sg * (y - 0.150), sg * (HALF + 0.004), z - 0.028, z + 0.028, M['frame'], C, bevel=0.004)


def alu(M, C, LV):
    """panels in an aluminium frame, two doors behind."""
    z1 = 2.965
    shell(M, C, z1, 'panel', 'panel')
    block('Roof', X0, X1, -HALF, HALF, z1 - 0.02, z1 + 0.006, M['panel'], C)
    w = 0.075
    for sg, sn in SIDES:
        for nm, a, b in (('Top rail', z1 - w, z1 + 0.012), ('Foot rail', Z0 - 0.03, Z0 + 0.130)): block(f'{nm} {sn}', X0 + 0.012, X1 - 0.012, sg * (HALF - w), sg * (HALF + 0.012), a, b, M['frame'], C, bevel=0.018)
        for nm, x in (('front', X0 + 0.016), ('rear', X1 - 0.016 + w)): block(f'Corner post {nm} {sn}', x, x - w, sg * (HALF - w - 0.004), sg * (HALF + 0.016), Z0 - 0.036, z1 + 0.016, M['frame'], C, bevel=0.018)
        for k in range(1, 5): x = X0 + (X1 - X0) * k / 5; block(f'Panel joint {k} {sn}', x + 0.006, x - 0.006, sg * (HALF - 0.004), sg * (HALF + 0.002), Z0 + 0.13, z1 - w, M['cup'], C)
        for nm, x in (('front', X0), ('rear', X1)):
            K.solid(f'Corner cap {nm} {sn}', (0.105, 0.105, 0.105), at(x + (-0.035 if nm == 'front' else 0.035), sg * (HALF - 0.035), z1 - 0.030), M['frame'], C, bevel=0.030)
    for nm, x in (('front', X0 + 0.012), ('rear', X1 - 0.012 + w)):
        for t, a, b in (('top', z1 - w, z1 + 0.012), ('foot', Z0 - 0.03, Z0 + 0.075)): block(f'Rail {t} {nm}', x, x - w, -HALF + 0.05, HALF - 0.05, a, b, M['frame'], C, bevel=0.016)
    for k in range(1, 7): y = -HALF + 2 * HALF * k / 7; block(f'Roof bow {k}', X0 - 0.07, X1 + 0.07, y - 0.010, y + 0.010, z1, z1 + 0.012, M['panel'], C, bevel=0.004)
    rear_doors(M, C, z1, 'panel'); rear_bar(M, C); side_guards(M, C)
    P.plate('Rear', at(-4.848, 0, 0.610), -1, M, C, LV['number'], tall=False); block('Plate stay', -4.77, -4.842, -0.24, 0.24, 0.520, 0.680, M['black'], C)


def gas(M, C, LV):
    """a gas-cylinder truck: sheet sides slotted along the top, a drain slot at the foot of every bay, a low pitched roof."""
    z1 = 2.700; slots = [2.045 + 0.145 * k for k in range(4)]; hh = 0.040
    def wall(line, u0, u1, nm, foot=()):
        """a wall between u0 and u1 along line(u, z0, z1), its slots left open between two posts."""
        line(u0, u1, Z0, slots[0] - hh, nm + ' low'); line(u0, u1, slots[-1] + hh, z1, nm + ' top')
        for k in range(3): line(u0, u1, slots[k] + hh, slots[k + 1] - hh, f'{nm} bar {k}')
        s_ = 1 if u1 > u0 else -1
        for k, (a, b) in enumerate(((u0, u0 + s_ * 0.07), (u1 - s_ * 0.07, u1))):
            for j, z in enumerate(slots): line(a, b, z - hh, z + hh, f'{nm} post {k}{j}')
    for sg, sn in SIDES:
        f = lambda a, b, c, d, nm: block(f'{nm} {sn}', a, b, sg * (HALF - 0.035), sg * HALF, c, d, M['box'], C)
        edges = [X0, -1.780, -2.300, -2.820, -3.840, X1]
        for k, (a, b) in enumerate(zip(edges, edges[1:])):
            wall(f, a, b, f'Side {k}')
            m = (a + b) / 2; block(f'Foot slot {k} {sn}', m + 0.10, m - 0.10, sg * (HALF - 0.01), sg * (HALF + 0.002), 1.000, 1.060, M['dark'], C)
        y = sg * (HALF + 0.014)
        for k, x in enumerate((-1.800, -2.300, -2.800)): bar(f'Side door rod {k} {sn}', (x, y, Z0 + 0.02), (x, y, z1 - 0.02), 0.014, M['box'], C)
        block(f'Side door handle {sn}', -2.310, -2.480, y, y + sg * 0.016, 1.440, 1.468, M['frame'], C, bevel=0.004)
        block(f'Foot rail {sn}', X0, X1, sg * (HALF - 0.06), sg * (HALF + 0.006), Z0 - 0.04, Z0 + 0.03, M['box'], C, bevel=0.008)
        g = lambda a, b, c, d, nm: block(f'{nm} rear {sn}', X1 + 0.03, X1 - 0.004, sg * a, sg * b, c, d, M['box'], C)
        wall(g, 0.012, HALF - 0.036, 'Door'); block(f'Foot slot rear {sn}', X1, X1 - 0.006, sg * 0.40, sg * 0.70, 1.000, 1.060, M['dark'], C)
        bar(f'Rear rod {sn}', (X1 - 0.024, sg * 0.050, Z0), (X1 - 0.024, sg * 0.050, z1), 0.016, M['box'], C)
        h = lambda a, b, c, d, nm: block(f'{nm} front {sn}', X0, X0 - 0.03, sg * a, sg * b, c, d, M['box'], C)
        wall(h, 0.0, HALF - 0.036, 'Front')
    block('Floor', X0, X1, -HALF + 0.01, HALF - 0.01, Z0, Z0 + 0.05, M['steel'], C)
    bm = bmesh.new(); prof = [(-1.135, z1 - 0.045), (-1.135, z1 + 0.005), (0, z1 + 0.115), (1.135, z1 + 0.005), (1.135, z1 - 0.045)]
    a, b = [[bm.verts.new(at(x, y, z)) for y, z in prof] for x in (X0 + 0.05, X1 - 0.06)]
    bm.faces.new(a); bm.faces.new(b[::-1])
    for k in range(5): bm.faces.new((a[k], b[k], b[(k + 1) % 5], a[(k + 1) % 5]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); K.finish(bm, 'Roof', M['box'], C, smooth=False)
    # the load
    for i in range(10):
        for j in range(5):
            x, y = -0.99 - i * 0.40, -0.80 + j * 0.40
            z = 0.91; K.lathe([(0, 1.30), (0.05, 1.30), (0.055, 1.22), (0.12, 1.19), (0.165, 1.10), (0.170, 0.10), (0.150, 0.02), (0, 0.0)], (0, 0, 0), 1, M['cylinder'], C, f'Cylinder {i}{j}', 14)
            ob = C.objects[f'Cylinder {i}{j}']
            for v in ob.data.vertices: a_, b_, c_ = v.co; v.co = at(x + a_, y + c_, z + b_)
            ob.data.flip_normals()
    rear_bar(M, C); side_guards(M, C)
    P.plate('Rear', at(-4.848, 0, 0.610), -1, M, C, LV['number'], tall=False); block('Plate stay', -4.77, -4.842, -0.24, 0.24, 0.520, 0.680, M['black'], C)


def board(M, C, words, x, sg, z, w, h, ground, ink, name, rows=None, y=None, d=0.004):
    """a painted board on a flat face: on the side (sg, its middle at x), or on the tail (y given, x its plane)."""
    if y is None:
        block(name, x - w / 2, x + w / 2, sg * HALF, sg * (HALF + d), z - h / 2, z + h / 2, M[ground], C)
        place = lambda a, b: Vector(at(x - sg * a, sg * (HALF + d + 0.0008), z + b))
    else:
        block(name, x, x - d, y - w / 2, y + w / 2, z - h / 2, z + h / 2, M[ground], C)
        place = lambda a, b: Vector(at(x - d - 0.0008, y - a, z + b))
    for k, (text, font, dz, tall, wide, bold) in enumerate(rows or ((words, 'zh', 0.0, h * 0.62, w * 0.88, 0.012),)):
        K.letters(text, font, tall, lambda a, b, dz=dz: place(a, b + dz), M[ink], C, f'{name} words {k}', width=wide, weight=bold)


NO_SMOKING = (('NO SMOKING', 'sans', 0.062, 0.062, 0.500, 0.0), ('不准吸煙', 'zh', -0.058, 0.110, 0.480, 0.010))
FLAMMABLE = (('高度易燃物品', 'zh', 0.055, 0.092, 0.540, 0.010), ('HIGHLY FLAMMABLE GOODS', 'sans', -0.068, 0.058, 0.560, 0.0))


def words(M, C, LV):
    if LV['body'] == 'alu':
        for sg, sn in SIDES: board(M, C, '香城運輸有限公司', (X0 + X1) / 2, sg, 2.000, X0 - X1 - 0.130, 0.620, 'band', 'ink_red', f'Name board {sn}', (('香城運輸有限公司', 'zh', 0.0, 0.385, 3.440, 0.014),), d=0.006)
    if LV['body'] == 'gas':
        for sg, sn in SIDES: board(M, C, '', -4.350, sg, 1.800, 0.620, 0.290, 'warn', 'ink_white', f'No smoking {sn}', NO_SMOKING)
        board(M, C, '', X1 - 0.004, 0, 1.800, 0.620, 0.290, 'warn', 'ink_white', 'No smoking tail', NO_SMOKING, y=0.590); board(M, C, '', X1 - 0.004, 0, 1.800, 0.620, 0.290, 'warn', 'ink_white', 'Flammable goods', FLAMMABLE, y=-0.590)
    if LV['body'] == 'steel':
        K.letters('小心尾板', 'zh', 0.120, lambda a, b: Vector(at(X1 - 0.0895, -a, 2.275 + b)), M['black_ink'], C, 'Lift label words', width=0.560, weight=0.010)


def build(livery, C):
    LV = LIVERIES[livery]
    LV = dict(LV, box=LV.get('box', LV['paint']))
    more = dict(frame=dict(name='Aluminium', color=(0.60, 0.61, 0.62), rough=0.38, metal=0.7), roof=dict(name='Bare steel', color=(0.40, 0.40, 0.39), rough=0.45, metal=0.55), tank=dict(name='Tank paint', color=(0.34, 0.37, 0.38), rough=0.5),
                water=dict(name='Water', color=(0.03, 0.06, 0.06), rough=0.05, coat=0.8), hose=dict(name='Hose', color=(0.10, 0.10, 0.10), rough=0.6), hose_blue=dict(name='Drain hose', color=(0.22, 0.24, 0.27), rough=0.5), tap=dict(name='Pump red', color=(0.36, 0.30, 0.30), rough=0.5),
                wood=dict(name='Plank', color=(0.32, 0.29, 0.25), rough=0.8), lift=dict(name='Lift black', color=(0.030, 0.031, 0.034), rough=0.5), lift_worn=dict(name='Lift worn', color=(0.075, 0.070, 0.066), rough=0.65), sign=dict(name='Lift label', color=(0.60, 0.60, 0.58), rough=0.5),
                panel=dict(LV.get('panel', LV['paint']), name='Body panel'), box=dict(LV['box'], name='Body paint'), band=dict(name='Name band', color=(0.78, 0.78, 0.76), rough=0.4, coat=0.3), warn=dict(name='Warning red', color=(0.40, 0.018, 0.022), rough=0.4),
                ink_red=dict(name='Sign red', color=(0.42, 0.010, 0.010), rough=0.45), ink_white=dict(name='Sign white', color=(0.85, 0.85, 0.84), rough=0.45), chevron_red=dict(name='Chevron red', color=(0.42, 0.010, 0.010), rough=0.5), chevron_yellow=dict(name='Chevron yellow', color=(0.80, 0.52, 0.02), rough=0.5), cylinder=dict(name='Gas cylinder', color=(0.45, 0.46, 0.47), rough=0.45))
    more.update(LV.get('materials', {}))
    M = P.materials(LV['paint'], **more)
    cab(M, C, LV); chassis(M, C)
    if LV['body'] != 'gas': deflector(M, C)
    dict(fish=fish, steel=steel, alu=alu, gas=gas)[LV['body']](M, C, LV)
    if LV.get('words'): words(M, C, LV)
    return C


if __name__ == '__main__':
    P.run(HERE, 'truck', build, L, H)
