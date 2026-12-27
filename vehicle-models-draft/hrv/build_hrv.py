"""Honda HR-V (third generation, 2021 on), true to scale.
python build_hrv.py [--livery grey] [--samples N] [--only name,name] [--no-render] [--no-save]
Published: 4,335 x 1,790 x 1,590 mm, wheelbase 2,610, track 1,535 / 1,540, tyres 225/50R18 (README.md has the sources).
Windows, doors, lamps, cladding: solved from the two sides of the game's old picture against those sizes.
"""
import math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'kit'))
import vehicle_kit as K, car_parts as P
from vehicle_kit import bmesh, box, curve, patch, ribbon, rounded, smooth_line
from car_parts import SIDES, arch, cut, ring, smooth

L, W, H, WB = 4.335, 1.790, 1.590, 2.610
FRONT_AXLE = 1.253; REAR_AXLE = FRONT_AXLE - WB
R, TW, RIM, OUT = 0.341, 0.225, 0.232, 0.769 + 0.108
ARCH = 0.392
LIVERIES = {'grey': dict(paint=dict(color=(0.42, 0.43, 0.44), rough=0.34, coat=0.22), number=None)}

half_z = curve([(0.190, 0.845), (0.25, 0.868), (0.34, 0.880), (0.50, 0.886), (0.65, 0.890), (0.78, 0.894), (0.88, 0.888), (0.95, 0.872), (1.00, 0.848), (1.05, 0.818), (1.10, 0.790)])
nose_z = curve([(0.190, 2.045), (0.24, 2.095), (0.32, 2.135), (0.45, 2.150), (0.60, 2.160), (0.72, 2.163), (0.79, 2.150), (0.84, 2.115), (0.90, 2.050), (1.05, 1.95)])
tail_z = curve([(0.190, -2.030), (0.25, -2.095), (0.35, -2.145), (0.46, -2.1675), (0.55, -2.158), (0.62, -2.122), (0.80, -2.108), (0.96, -2.098), (1.04, -2.075), (1.10, -2.020), (1.13, -1.985)])
belt = curve([(-2.2, 1.115), (-1.75, 1.140), (-1.30, 1.115), (-0.80, 1.070), (0.0, 1.040), (1.00, 1.035), (1.35, 1.018), (1.65, 0.985), (1.90, 0.930), (2.05, 0.880), (2.18, 0.835)])
narrow = lambda x: 0.040 * smooth(1.25, 2.1, x) + 0.035 * smooth(-1.1, -2.1, x)
FRONT_END, REAR_END = (0.62, 3.0, 3.0), (0.56, 3.1, 3.0)

gh_half = curve([(0.0, 0.802), (0.25, 0.757), (0.5, 0.705), (0.75, 0.650), (1.0, 0.592)])
gutter = curve([(-2.0, 1.330), (-1.7, 1.400), (-1.4, 1.446), (-1.0, 1.480), (-0.4, 1.499), (0.1, 1.499), (0.45, 1.472), (0.8, 1.395), (1.2, 1.28)])
screen_x = curve([(0.0, 1.330), (0.15, 1.200), (0.35, 1.030), (0.6, 0.845), (0.8, 0.710), (1.0, 0.585)])
back_x = curve([(0.0, -1.985), (0.15, -1.935), (0.4, -1.815), (0.7, -1.645), (1.0, -1.475)])

# one dark window from the mirror to the tail pillar, its rear corner drawn up to a point; the glass lies inside it
WINDOW = [(0.930, 1.078), (-0.900, 1.105), (-1.130, 1.132), (-1.335, 1.205), (-1.330, 1.240), (-1.060, 1.385), (-0.850, 1.428), (-0.200, 1.452), (0.140, 1.450), (0.430, 1.375), (0.740, 1.195)]
FRONT_GLASS = rounded([(0.860, 1.092), (-0.200, 1.104), (-0.265, 1.434), (0.130, 1.434), (0.415, 1.362), (0.700, 1.195)], [0.03, 0.01, 0.01, 0.2, 0.2, 0.2])
DOOR_GLASS = rounded([(-0.290, 1.106), (-0.900, 1.122), (-0.985, 1.150), (-0.985, 1.392), (-0.840, 1.414), (-0.350, 1.432)], [0.01, 0.05, 0.02, 0.02, 0.05, 0.01])
SCREEN = [(-0.665, 1.105), (-0.55, 1.068), (-0.30, 1.040), (0.0, 1.032), (0.30, 1.040), (0.55, 1.068), (0.665, 1.105), (0.508, 1.462), (0.30, 1.484), (0.0, 1.492), (-0.30, 1.484), (-0.508, 1.462)]
REAR_SCREEN = rounded([(-0.625, 1.215), (-0.40, 1.192), (0.0, 1.184), (0.40, 1.192), (0.625, 1.215), (0.500, 1.430), (-0.500, 1.430)], [0.05, 0.02, 0.02, 0.02, 0.05, 0.03, 0.03])


def build(livery, C):
    LV = LIVERIES[livery]
    M = P.materials(LV['paint'], smoke=dict(name='Smoked lens', color=(0.05, 0.06, 0.07), rough=0.03, alpha=0.30, coat=1.0))
    body = P.lower_body((0.190, 0.205, 0.225, 0.25, 0.28, 0.32, 0.37, 0.42, 0.46, 0.50, 0.55), 0.55, 1.05, 0.835, half_z, nose_z, tail_z, belt, FRONT_END, REAR_END, narrow, crown=0.055)
    gh = P.cabin(belt, gutter, gh_half, screen_x, back_x, lambda x, s: 0.010 * smooth(0.0, 1.2, x) + (0.050 + 0.045 * s) * smooth(-0.7, -1.9, x), across=0.50)
    seam = lambda s, line, view, sign, nm, w=0.006, **k: ribbon(s, line, view, sign, w, M['seam'], C, nm, lift=0.0006, **k)
    on = lambda x, z: (body.hit(x, z, 'side', 1).y, z)       # a point of the side, for outlines drawn from the end
    fr, bk = (lambda c: c.x > 1.2), (lambda c: c.x < -1.2)

    # ── shells, their openings ──
    bm = body.bm.copy()
    P.cut_arches(bm, (FRONT_AXLE, REAR_AXLE), ARCH, R)
    lid = [f for f in bm.faces if f.normal.z > 0.8 and -1.78 < f.calc_center_median().x < 1.02 and abs(f.calc_center_median().y) < (0.72 if f.calc_center_median().x > -0.9 else 0.56) and f.calc_center_median().z > 0.85]
    bmesh.ops.delete(bm, geom=lid, context='FACES')
    P.clad(bm, body, ((1.60, 9, 0.386), (-1.72, 1.60, 0.338), (-9, -1.72, 0.500)), M['clad'], C)
    K.finish(bm, 'Body', M['paint'], C, body)
    bm = gh.bm.copy()
    for sg in (1, -1): cut(bm, WINDOW, 'side', sg)
    cut(bm, SCREEN, 'end', 1, lambda c: c.x > 0.3); cut(bm, REAR_SCREEN, 'end', -1, bk)
    P.lining(bm, gh, M['lining'], C)
    K.finish(bm, 'Glasshouse', M['paint'], C, gh)

    # ── glass ──
    for sg, sn in SIDES:
        patch(gh, WINDOW, 'side', sg, M['gloss'], C, f'Window surround {sn}', lift=0.001, holes=[FRONT_GLASS, DOOR_GLASS])
        patch(gh, FRONT_GLASS, 'side', sg, M['glass'], C, f'Glass front {sn}', lift=-0.003)
        patch(gh, DOOR_GLASS, 'side', sg, M['privacy'], C, f'Glass door {sn}', lift=-0.003)
        ribbon(gh, WINDOW, 'side', sg, 0.010, M['rubber'], C, f'Window rubber {sn}', lift=0.003, closed=True)
        ribbon(gh, smooth_line([(0.44, sg * 0.545), (0.1, sg * 0.545), (-0.5, sg * 0.530), (-1.0, sg * 0.500), (-1.34, sg * 0.455)]), 'top', 1, 0.017, M['black'], C, f'Roof ditch {sn}', lift=0.002)
    patch(gh, SCREEN, 'end', 1, M['glass'], C, 'Windscreen', lift=-0.003, where=lambda c: c.x > 0.3)
    ribbon(gh, SCREEN, 'end', 1, 0.024, M['rubber'], C, 'Windscreen rubber', lift=0.002, closed=True)
    patch(gh, REAR_SCREEN, 'end', -1, M['privacy'], C, 'Rear screen', lift=0.002, where=bk)
    ribbon(gh, REAR_SCREEN, 'end', -1, 0.020, M['gloss'], C, 'Rear screen edge', lift=0.003, closed=True)
    ribbon(gh, smooth_line([(-0.62, 1.062), (-0.35, 1.022), (0.0, 1.012), (0.35, 1.022), (0.62, 1.062)]), 'end', 1, 0.060, M['black'], C, 'Cowl', lift=0.004)
    P.wiper(gh, -0.02, -0.58, 1.060, 1.100, M, C, 0); P.wiper(gh, 0.52, 0.02, 1.075, 1.060, M, C, 1)
    P.wiper(gh, 0.02, 0.32, 1.232, 1.245, M, C, 'rear', sign=-1, base=(0.02, 1.205))
    P.spoiler(gh, M, C, 0.520, -1.330, -1.535, 0.050, 0.055, lamp=0.10, thick=0.022, deep_end=0.010)
    q = gh.hit(-1.10, 0, 'top', 1)
    P.egg('Aerial fin', (0.17, 0.036, 0.060), (q.x, 0, q.z + 0.012), M['paint'], C, rot=(0, math.radians(10), 0), square=2.2)

    # ── doors, handles, cladding ──
    for sg, sn in SIDES:
        a = lambda cx, d0, d1, r: [(cx + r * math.cos(math.radians(d)), R + r * math.sin(math.radians(d))) for d in range(d0, d1, 5 if d1 > d0 else -5)]
        seam(body, smooth_line([(0.945, 1.030), (0.925, 0.90), (0.880, 0.70), (0.845, 0.50), (0.835, 0.342)]), 'side', sg, f'Front door front {sn}')
        seam(body, smooth_line([(-0.262, 1.045), (-0.262, 0.80), (-0.240, 0.345)]), 'side', sg, f'B seam {sn}')
        seam(body, smooth_line([(-1.060, 1.085), (-1.045, 1.010), (-1.000, 0.900), (-0.985, 0.780)]) + a(REAR_AXLE, 36, 4, ARCH + 0.090) + [(REAR_AXLE + ARCH + 0.088, 0.345)], 'side', sg, f'Rear door seam {sn}')
        P.handle(body, -0.110, 0.968, sg, sn, 0, M, C)
        for i, cx in enumerate((FRONT_AXLE, REAR_AXLE)):
            ribbon(body, arch(cx, ARCH + 0.030, R), 'side', sg, 0.064, M['clad'], C, f'Arch cladding {i} {sn}', lift=0.009)
        P.mirror(body.hit(0.700, 1.000, 'side', sg), sg, sn, (0.150, 0.230, 0.150), M, C, foot='gloss', out=0.105, up=0.150, back=-0.03)
        seam(body, smooth_line([(REAR_AXLE - (ARCH + 0.062) * 0.66, R + (ARCH + 0.062) * 0.75), (-1.730, 0.790), (-1.800, 0.900), (-1.830, 0.985)]), 'side', sg, f'Bumper seam {sn}')
        seam(body, smooth_line([(FRONT_AXLE + (ARCH + 0.062) * 0.60, R + (ARCH + 0.062) * 0.80), (1.600, 0.780), (1.690, 0.860)]), 'side', sg, f'Front bumper seam {sn}')
    ribbon(body, rounded(box(-1.690, 0.870, -1.535, 1.015), 0.035), 'side', 1, 0.005, M['seam'], C, 'Fuel flap', lift=0.0006, closed=True)

    # ── bonnet and nose ──
    for sg in (1, -1):
        s = lambda pts: [(sg * y, z) for y, z in pts]
        seam(body, smooth_line([(1.10, sg * 0.790), (1.40, sg * 0.785), (1.65, sg * 0.755), (1.85, sg * 0.680), (1.98, sg * 0.560), (2.04, sg * 0.400)]), 'top', 1, f'Bonnet side {sg}')
        ribbon(body, smooth_line([(1.20, sg * 0.50), (1.6, sg * 0.47), (1.95, sg * 0.40)]), 'top', 1, 0.026, M['paint'], C, f'Bonnet crease {sg}', lift=0.003)
        lamp = rounded(s([(0.385, 0.782), (0.520, 0.742), on(1.830, 0.752), on(1.760, 0.800), on(1.660, 0.908), on(1.790, 0.872), (0.560, 0.830), (0.400, 0.806)]), [0.005, 0.02, 0.03, 0.03, 0.006, 0.03, 0.03, 0.004])
        patch(body, lamp, 'end', 1, M['gloss'], C, f'Lamp bed {sg}', lift=0.002, where=fr)
        for y in (0.500, 0.580, 0.660):
            patch(body, ring(sg * y, 0.779, 0.030, 0.021), 'end', 1, M['mirror_glass'], C, f'Projector {sg} {y}', lift=0.004, where=fr)
        patch(body, lamp, 'end', 1, M['smoke'], C, f'Head lens {sg}', lift=0.010, where=fr)
        # the running lamp: a white line along the top that turns down at the corner
        ribbon(body, smooth_line(s([(0.400, 0.798), (0.560, 0.820), on(1.880, 0.848), on(1.780, 0.874)])), 'end', 1, 0.017, M['lens'], C, f'Running lamp {sg}', lift=0.012)
        ribbon(body, lamp, 'end', 1, 0.005, M['seam'], C, f'Lamp edge {sg}', lift=0.006, closed=True, step=0.02)
        # the bumper's corner: a black wedge with the fog lamp in it
        patch(body, rounded(s([(0.480, 0.380), (0.790, 0.380), (0.735, 0.445), (0.560, 0.470)]), 0.012), 'end', 1, M['clad'], C, f'Fog recess {sg}', lift=0.010, edge=0.010, where=fr)
        ribbon(body, s([(0.600, 0.425), (0.710, 0.418)]), 'end', 1, 0.020, M['lens'], C, f'Fog lamp {sg}', lift=0.014)
    seam(body, smooth_line([(-0.42, 0.822), (-0.2, 0.834), (0.0, 0.838), (0.2, 0.834), (0.42, 0.822)]), 'end', 1, 'Bonnet front', w=0.009)
    grille = rounded([(-0.300, 0.600), (0.300, 0.600), (0.450, 0.665), (0.500, 0.722), (0.385, 0.796), (0.0, 0.818), (-0.385, 0.796), (-0.500, 0.722), (-0.450, 0.665)], [0.03, 0.03, 0.03, 0.02, 0.02, 0.6, 0.02, 0.02, 0.03])
    patch(body, grille, 'end', 1, M['dark'], C, 'Grille', lift=0.0015)
    for k, (z, w) in enumerate(((0.796, 0.36), (0.771, 0.41), (0.746, 0.45), (0.721, 0.485), (0.696, 0.465), (0.671, 0.440), (0.646, 0.390), (0.621, 0.330))):
        ribbon(body, smooth_line([(-w, z - 0.004), (0.0, z + 0.004), (w, z - 0.004)]), 'end', 1, 0.013, M['paint'], C, f'Grille slat {k}', lift=0.010)
    P.honda(body, 0.0, 0.745, 1, 0.088, M, C, 'Badge', 0.020)
    patch(body, [(-0.560, 0.380), (0.560, 0.380), (0.430, 0.552), (-0.430, 0.552)], 'end', 1, M['clad'], C, 'Lower grille', lift=0.006, edge=0.006, where=fr)
    ribbon(body, smooth_line([(-0.56, 0.292), (0.0, 0.282), (0.56, 0.292)]), 'end', 1, 0.020, M['bright'], C, 'Skid strip', lift=0.016)
    P.plate('Front', (body.hit(0, 0.48, 'end', 1).x + 0.014, 0, 0.480), 1, M, C, LV['number'])

    # ── tail ──
    for sg in (1, -1):
        s = lambda pts: [(sg * y, z) for y, z in pts]
        lamp = s([(0.420, 0.985), (0.520, 0.952), on(-1.960, 0.965), on(-1.800, 1.062), on(-1.870, 1.066), (0.440, 1.062)])
        patch(body, lamp, 'end', -1, M['tail'], C, f'Tail lamp {sg}', lift=0.010, edge=0.010, where=bk)
        patch(body, rounded(s([(0.470, 0.992), (0.560, 0.970), (0.690, 0.976), on(-1.940, 1.020), (0.480, 1.022)]), 0.006), 'end', -1, M['gloss'], C, f'Tail smoke {sg}', lift=0.0120, where=bk)
        patch(body, rounded(s([(0.590, 0.978), (0.680, 0.983), (0.680, 0.998), (0.590, 0.996)]), 0.004), 'end', -1, M['lens'], C, f'Reverse lamp {sg}', lift=0.0135, where=bk)
        patch(body, rounded(s([(0.485, 0.990), (0.565, 0.978), (0.565, 0.996), (0.490, 1.004)]), 0.004), 'end', -1, M['amber'], C, f'Tail indicator {sg}', lift=0.0135, where=bk)
        ribbon(body, s([(0.578, 1.066), (0.578, 0.952)]), 'end', -1, 0.007, M['seam'], C, f'Tail split {sg}', lift=0.0145)
        seam(gh, smooth_line(s([(0.525, 1.420), (0.650, 1.230), (0.665, 1.150)])), 'end', -1, f'Tailgate side top {sg}')
        seam(body, smooth_line(s([(0.578, 0.950), (0.575, 0.800), (0.560, 0.700), (0.500, 0.612)])), 'end', -1, f'Tailgate side {sg}')
        patch(body, rounded(s([(0.440, 0.412), (0.640, 0.420), (0.640, 0.440), (0.440, 0.432)]), 0.006), 'end', -1, M['tail'], C, f'Reflector {sg}', lift=0.014, edge=0.005, where=bk)
        ribbon(body, smooth_line(s([(0.330, 0.885), (0.400, 0.790), (0.420, 0.700)])), 'end', -1, 0.008, M['cup'], C, f'Recess edge {sg}', lift=0.0012)
        K.tube([(-1.90, sg * 0.52, 0.215), (-2.085, sg * 0.52, 0.205)], 0.034, M['steel'], C, f'Tail pipe {sg}', 20)
    patch(body, box(-0.440, 1.028, 0.440, 1.066), 'end', -1, M['gloss'], C, 'Lamp bar', lift=0.006, edge=0.006, where=bk)
    ribbon(body, [(-0.43, 1.050), (0.43, 1.050)], 'end', -1, 0.012, M['tail'], C, 'Lamp bar red', lift=0.012)
    seam(body, [(-0.500, 0.612), (0.500, 0.612)], 'end', -1, 'Tailgate foot')
    P.honda(body, 0.0, 1.035, -1, 0.092, M, C, 'Rear badge', 0.016)
    patch(body, rounded([(-0.360, 0.250), (0.360, 0.250), (0.440, 0.345), (-0.440, 0.345)], 0.02), 'end', -1, M['steel'], C, 'Diffuser', lift=0.015, edge=0.006, where=bk)
    P.plate('Rear', (body.hit(0, 0.79, 'end', -1).x - 0.008, 0, 0.795), -1, M, C, LV['number'], tall=True)
    K.letters('HR-V', 'sans', 0.030, K.on_sheet(body, -0.420, 0.660, 'end', -1), M['bright'], C, 'Name', width=0.130)

    # ── wheels: five spokes, each a pair of blades ──
    shapes = [P.bar(0.045, 90 + 72 * k + q * 16, 0.034, 0.224, 90 + 72 * k + q * 11, 0.030, bend=-q * 5) for k in range(5) for q in (-1, 1)]
    for nm, cx in (('front', FRONT_AXLE), ('rear', REAR_AXLE)):
        for sg, sn in SIDES:
            P.wheel(nm, (cx, sg * (OUT - 0.010), R), sg, sn, M, C, R, TW, RIM, shapes, dish=0.036, well=ARCH + 0.004, rim='gloss')

    # ── under and inside ──
    for i, (x0, x1) in enumerate(((1.70, FRONT_AXLE + ARCH), (FRONT_AXLE - ARCH, REAR_AXLE + ARCH), (REAR_AXLE - ARCH, -1.78))):
        K.solid(f'Floor pan {i}', (abs(x1 - x0), 1.56, 0.04), ((x0 + x1) / 2, 0, 0.225), M['dark'], C)
    K.solid('Axle tunnel', (3.6, 0.90, 0.10), (-0.05, 0, 0.262), M['dark'], C)
    S = K.solid
    S('Cabin floor', (2.7, 1.56, 0.02), (-0.45, 0, 0.42), M['carpet'], C); S('Bulkhead', (0.03, 1.52, 0.55), (0.92, 0, 0.68), M['carpet'], C)
    S('Dashboard', (0.46, 1.42, 0.18), (0.78, 0, 0.90), M['trim'], C, bevel=0.06); S('Instrument hood', (0.20, 0.40, 0.05), (0.66, -0.36, 1.005), M['trim'], C, bevel=0.02)
    for y, nm in ((-0.37, 'Driver'), (0.37, 'Passenger')):
        P.seat(nm, -0.08, y, 0.60, 0.52, M, C, tall=0.56)
    P.seat('Back', -0.96, 0, 0.62, 1.16, M, C, tall=0.50, deep=0.46)
    S('Boot floor', (0.75, 1.20, 0.02), (-1.55, 0, 0.72), M['carpet'], C)
    P.steering((0.36, -0.37, 0.97), M, C)
    return C


if __name__ == '__main__':
    P.run(HERE, 'hrv', build, L, H)
