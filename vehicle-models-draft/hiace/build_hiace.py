"""Toyota HiAce panel van (H200, long wheelbase, standard roof), true to scale.
python build_hiace.py [--livery grey] [--samples N] [--only name,name] [--no-render] [--no-save]
Published: 4,695 x 1,695 x 1,980 mm, wheelbase 2,570, overhangs 1,050 / 1,075, track 1,470 / 1,465, tyres 195R15 (README.md
has the sources). Windows, doors, lamps, bumpers: solved from the two sides of the game's old picture against the length,
width and height; that picture draws the front wheel too far back, so the wheels stand where the maker puts them.
"""
import math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'kit'))
import vehicle_kit as K, car_parts as P
from vehicle_kit import box, curve, patch, ribbon, rounded, smooth_line
from car_parts import SIDES, arch, cut, ring, smooth

L, W, H, WB = 4.695, 1.695, 1.980, 2.570
FRONT_AXLE = L / 2 - 1.050; REAR_AXLE = FRONT_AXLE - WB
R, TW, RIM, OUT = 0.345, 0.195, 0.191, 0.735 + 0.090
ARCH = 0.400
LIVERIES = {'grey': dict(paint=dict(color=(0.42, 0.43, 0.44), rough=0.34, coat=0.22), number=None)}

nose_z = curve([(0.215, 2.255), (0.26, 2.300), (0.34, 2.333), (0.45, 2.346), (0.60, 2.3475), (0.72, 2.338), (0.85, 2.326), (1.00, 2.300), (1.12, 2.255), (1.22, 2.195), (1.33, 2.115), (1.42, 2.035), (1.60, 1.855), (1.75, 1.690), (1.85, 1.555), (1.90, 1.450), (1.93, 1.330), (1.950, 1.150), (1.958, 0.980)])
tail_z = curve([(0.215, -2.290), (0.27, -2.330), (0.36, -2.3475), (0.52, -2.3475), (0.60, -2.325), (0.66, -2.308), (0.95, -2.304), (1.25, -2.290), (1.50, -2.256), (1.85, -2.180), (1.90, -2.150), (1.93, -2.105), (1.950, -2.030), (1.958, -1.960)])
half_z = curve([(0.215, 0.800), (0.27, 0.822), (0.36, 0.836), (0.55, 0.844), (0.90, 0.8475), (1.08, 0.844), (1.20, 0.832), (1.32, 0.812), (1.50, 0.777), (1.70, 0.733), (1.85, 0.700), (1.89, 0.684), (1.92, 0.655), (1.945, 0.605), (1.958, 0.545)])
narrow = lambda x: 0.022 * smooth(1.2, 2.2, x) + 0.012 * smooth(-1.5, -2.2, x)

SCREEN = [(-0.668, 1.410), (-0.52, 1.372), (-0.28, 1.344), (0.0, 1.336), (0.28, 1.344), (0.52, 1.372), (0.668, 1.410), (0.592, 1.860), (0.30, 1.878), (0.0, 1.884), (-0.30, 1.878), (-0.592, 1.860)]
DOOR_GLASS = rounded([(1.655, 1.302), (0.672, 1.410), (0.585, 1.838), (1.030, 1.846), (1.180, 1.800), (1.400, 1.615)], [0.02, 0.05, 0.03, 0.1, 0.1, 0.1])


def toyota(s, y, z, sign, w, M, C, name, lift):
    """three ovals: the ring, the one across and the one upright."""
    h = w * 0.68
    for k, (cz, rx, rz, t) in enumerate(((z, w / 2, h / 2, 0.10), (z + h * 0.20, w * 0.30, h * 0.24, 0.07), (z - h * 0.02, w * 0.135, h * 0.44, 0.07))):
        ribbon(s, ring(y, cz, rx, rz, 32), 'end', sign, w * t, M['bright'], C, f'{name} {k}', lift=lift, closed=True, step=0.012)


def build(livery, C):
    LV = LIVERIES[livery]
    M = P.materials(LV['paint'])
    zs = [0.215, 0.225, 0.24, 0.27, 0.31, 0.36, 0.42, 0.50, 0.56, 0.60, 0.66, 0.72, 0.80, 0.88, 0.95, 1.02, 1.08, 1.14, 1.20, 1.26, 1.32, 1.38, 1.44, 1.50, 1.56, 1.62, 1.68, 1.74, 1.80, 1.85, 1.875, 1.895, 1.912, 1.926, 1.938, 1.947, 1.953, 1.958]
    s0 = K.loft([[(x, y, z) for x, y in P.outline(nose_z(z), tail_z(z), half_z(z), (0.36, 3.3, 2.6), (0.15, 3.6, 3.2), narrow)] for z in zs], lambda x, y, yi: 0.022 * ((yi / 0.545) ** 2 - (y / 0.545) ** 2))
    seam = lambda line, view, sign, nm, w=0.007, **k: ribbon(s0, line, view, sign, w, M['seam'], C, nm, lift=0.0006, **k)
    press = lambda line, view, sign, nm, w=0.010, **k: ribbon(s0, line, view, sign, w, M['cup'], C, nm, lift=0.0008, **k)
    on = lambda x, z: (s0.hit(x, z, 'side', 1).y, z)
    fr, bk = (lambda c: c.x > 1.6), (lambda c: c.x < -1.6)

    bm = s0.bm.copy()
    P.cut_arches(bm, (FRONT_AXLE, REAR_AXLE), ARCH, R)
    for sg in (1, -1): cut(bm, DOOR_GLASS, 'side', sg)
    cut(bm, SCREEN, 'end', 1, lambda c: c.x > 1.0)
    P.clad(bm, s0, ((1.950, 9, 0.795), (FRONT_AXLE + 0.2, 1.950, 0.400), (-9, -2.170, 0.585)), M['clad'], C, out=0.008)
    P.lining(bm, s0, M['lining'], C)
    K.finish(bm, 'Body', M['paint'], C, s0)

    # ── glass ──
    for sg, sn in SIDES:
        patch(s0, DOOR_GLASS, 'side', sg, M['glass'], C, f'Door glass {sn}', lift=-0.004)
        ribbon(s0, DOOR_GLASS, 'side', sg, 0.024, M['rubber'], C, f'Door glass rubber {sn}', lift=0.002, closed=True)
    patch(s0, SCREEN, 'end', 1, M['glass'], C, 'Windscreen', lift=-0.003, where=lambda c: c.x > 1.0)
    ribbon(s0, SCREEN, 'end', 1, 0.026, M['rubber'], C, 'Windscreen rubber', lift=0.002, closed=True)
    ribbon(s0, smooth_line([(-0.62, 1.366), (-0.35, 1.322), (0.0, 1.308), (0.35, 1.322), (0.62, 1.366)]), 'end', 1, 0.050, M['black'], C, 'Cowl', lift=0.004)
    P.wiper(s0, -0.02, -0.56, 1.372, 1.425, M, C, 0); P.wiper(s0, 0.55, 0.02, 1.400, 1.372, M, C, 1)

    # ── doors, rails, gutters, pressings ──
    for sg, sn in SIDES:
        side = lambda line, nm, **k: seam(line, 'side', sg, f'{nm} {sn}', **k)
        side(smooth_line([(1.880, 1.290), (1.905, 1.10), (1.905, 0.800)]), 'Front door front')
        side(smooth_line([(1.790, 1.330), (1.460, 1.660), (1.230, 1.842), (1.050, 1.888), (0.520, 1.890)]), 'Front door frame', step=0.03)
        side(smooth_line([(0.520, 1.890), (0.545, 1.400), (0.520, 1.050), (0.600, 0.860), (0.760, 0.690), (0.870, 0.560)]), 'Front door rear')
        side([(0.386, 1.890), (0.386, 0.345)], 'Sliding door front'); side([(-0.872, 1.890), (-0.872, 0.345)], 'Sliding door rear')
        side([(0.386, 0.345), (-0.872, 0.345)], 'Sliding door foot')
        ribbon(s0, [(1.180, 1.898), (-2.120, 1.898)], 'side', sg, 0.012, M['paint'], C, f'Gutter {sn}', lift=0.012); side([(1.180, 1.885), (-2.120, 1.885)], 'Gutter shadow', w=0.010)
        # the blanked windows' pressings, and the crease under them
        press(rounded([(0.330, 1.850), (-0.815, 1.850), (-0.815, 1.330), (0.170, 1.330), (0.290, 1.440)], [0.05, 0.05, 0.05, 0.10, 0.10]), 'side', sg, f'Sliding door panel {sn}', closed=True)
        press(rounded([(-0.930, 1.850), (-2.030, 1.838), (-2.130, 1.330), (-0.930, 1.330)], [0.05, 0.08, 0.06, 0.05]), 'side', sg, f'Rear quarter panel {sn}', closed=True)
        press([(1.86, 1.015), (0.55, 1.015)], 'side', sg, f'Waist line front {sn}', w=0.006); press([(0.35, 1.015), (-2.14, 1.015)], 'side', sg, f'Waist line {sn}', w=0.006)
        press(smooth_line([(0.33, 0.520), (0.20, 0.560), (-0.10, 0.572), (-0.82, 0.572)]), 'side', sg, f'Lower crease {sn}', w=0.008)
        # the slide's rail in its recess
        press(box(-2.120, 1.050, -0.905, 1.125, 0.015), 'side', sg, f'Rail recess {sn}', closed=True, w=0.006)
        ribbon(s0, [(-0.900, 1.088), (-2.030, 1.088)], 'side', sg, 0.022, M['dark'], C, f'Slide rail {sn}', lift=0.0015)
        K.solid(f'Rail end {sn}', (0.022, 0.014, 0.075), s0.hit(-0.905, 1.088, 'side', sg), M['black'], C, bevel=0.003)
        P.handle(s0, 0.690, 1.120, sg, sn, 0, M, C, 'black', long=0.17)
        patch(s0, box(0.215, 1.045, 0.325, 1.215, 0.03), 'side', sg, M['cup'], C, f'Slide handle cup {sn}', lift=0.0015)
        q = s0.hit(0.270, 1.130, 'side', sg)
        K.solid(f'Slide handle {sn}', (0.045, 0.030, 0.150), (q.x, q.y + sg * 0.014, q.z), M['black'], C, bevel=0.010)
        patch(s0, rounded(box(1.765, 0.870, 1.825, 0.905), 0.016), 'side', sg, M['amber'], C, f'Side repeater {sn}', lift=0.012, edge=0.012)
        for i, cx in enumerate((FRONT_AXLE, REAR_AXLE)):
            ribbon(s0, arch(cx, ARCH + 0.004, R), 'side', sg, 0.020, M['paint'], C, f'Arch lip {i} {sn}', lift=0.007)
            press(arch(cx, ARCH + 0.085, R)[4:-4], 'side', sg, f'Arch pressing {i} {sn}', w=0.006)
        P.mirror(s0.hit(1.560, 1.345, 'side', sg), sg, sn, (0.130, 0.190, 0.250), M, C, shell='black', out=0.150, up=0.085, back=0.02)
        ribbon(s0, [(1.640, 1.318), (1.470, 1.336)], 'side', sg, 0.07, M['black'], C, f'Mirror foot {sn}', lift=0.006)
    for k, y in enumerate((-0.45, -0.30, -0.15, 0.0, 0.15, 0.30, 0.45)):
        ribbon(s0, [(0.90, y), (-1.95, y)], 'top', 1, 0.022, M['paint'], C, f'Roof rib {k}', lift=0.004)

    # ── nose ──
    for sg in (1, -1):
        s = lambda pts: [(sg * y, z) for y, z in pts]
        seam(smooth_line(s([(0.700, 1.365), (0.690, 1.250), (0.665, 1.130), (0.655, 1.010)])), 'end', 1, f'Bonnet side {sg}')
        lamp = rounded(s([(0.445, 0.802), (0.650, 0.804), on(1.975, 0.822), on(1.960, 0.992), (0.640, 1.000), (0.428, 0.992)]), [0.015, 0.02, 0.01, 0.01, 0.02, 0.015])
        patch(s0, lamp, 'end', 1, M['reflector'], C, f'Lamp bed {sg}', lift=0.002, where=fr)
        patch(s0, ring(sg * 0.545, 0.898, 0.078, 0.074), 'end', 1, M['mirror_glass'], C, f'Reflector {sg}', lift=0.004, where=fr)
        ribbon(s0, ring(sg * 0.545, 0.898, 0.080, 0.076), 'end', 1, 0.007, M['bright'], C, f'Reflector ring {sg}', lift=0.007, closed=True, step=0.02)
        patch(s0, ring(sg * 0.545, 0.898, 0.020, 0.018), 'end', 1, M['bowl'], C, f'Bulb {sg}', lift=0.006, where=fr)
        patch(s0, rounded(s([(0.655, 0.850), (0.715, 0.855), (0.715, 0.945), (0.655, 0.945)]), 0.012), 'end', 1, M['amber'], C, f'Indicator {sg}', lift=0.005, where=fr)
        ribbon(s0, s([(0.640, 0.812), (0.632, 0.992)]), 'end', 1, 0.007, M['bright'], C, f'Lamp divider {sg}', lift=0.006)
        patch(s0, lamp, 'end', 1, M['headlens'], C, f'Head lens {sg}', lift=0.010, where=fr)
        ribbon(s0, lamp, 'end', 1, 0.008, M['black'], C, f'Lamp edge {sg}', lift=0.009, closed=True, step=0.02)
        patch(s0, rounded(s([(0.500, 0.350), (0.700, 0.360), (0.690, 0.500), (0.520, 0.480)]), 0.02), 'end', 1, M['dark'], C, f'Fog blank {sg}', lift=0.010, where=fr)
        for k in range(3):
            ribbon(s0, s([(0.525, 0.385 + k * 0.035), (0.680, 0.392 + k * 0.035)]), 'end', 1, 0.008, M['black'], C, f'Fog blank bar {sg} {k}', lift=0.014)
    seam(smooth_line([(-0.655, 1.010), (-0.42, 1.004), (0.0, 1.002), (0.42, 1.004), (0.655, 1.010)]), 'end', 1, 'Bonnet front')
    patch(s0, [(-0.425, 0.800), (0.425, 0.800), (0.412, 0.994), (-0.412, 0.994)], 'end', 1, M['dark'], C, 'Grille', lift=0.002, where=fr)
    ribbon(s0, smooth_line([(-0.412, 0.930), (0.0, 0.924), (0.412, 0.930)]), 'end', 1, 0.040, M['steel'], C, 'Grille upper bar', lift=0.014)
    ribbon(s0, smooth_line([(-0.420, 0.822), (0.0, 0.816), (0.420, 0.822)]), 'end', 1, 0.034, M['steel'], C, 'Grille lower bar', lift=0.014)
    for sg in (1, -1): ribbon(s0, [(sg * 0.402, 0.812), (sg * 0.396, 0.940)], 'end', 1, 0.034, M['steel'], C, f'Grille end {sg}', lift=0.013)
    ribbon(s0, [(-0.38, 0.872), (0.38, 0.872)], 'end', 1, 0.008, M['black'], C, 'Grille slat', lift=0.008)
    toyota(s0, 0.0, 1.052, 1, 0.125, M, C, 'Badge', 0.008)
    patch(s0, rounded([(-0.420, 0.545), (0.420, 0.545), (0.470, 0.690), (-0.470, 0.690)], 0.02), 'end', 1, M['dark'], C, 'Intake', lift=0.010, where=fr)
    for k in range(4): ribbon(s0, [(-0.43 - k * 0.008, 0.575 + k * 0.030), (0.43 + k * 0.008, 0.575 + k * 0.030)], 'end', 1, 0.008, M['black'], C, f'Intake bar {k}', lift=0.015)
    ribbon(s0, smooth_line([(-0.72, 0.735), (0.0, 0.728), (0.72, 0.735)]), 'end', 1, 0.012, M['clad'], C, 'Bumper crease', lift=0.014)
    P.plate('Front', (s0.hit(0, 0.42, 'end', 1).x + 0.020, 0, 0.430), 1, M, C, LV['number'])

    # ── tail: two doors, their windows blanked ──
    for sg in (1, -1):
        s = lambda pts: [(sg * y, z) for y, z in pts]
        seam(smooth_line(s([(0.622, 1.878), (0.655, 1.700), (0.692, 1.400), (0.700, 1.190)])), 'end', -1, f'Rear door side top {sg}'); seam(s([(0.700, 1.190), (0.700, 0.605)]), 'end', -1, f'Rear door side {sg}')
        press(rounded(s([(0.030, 1.840), (0.560, 1.836), (0.622, 1.300), (0.030, 1.300)]), 0.05), 'end', -1, f'Rear door panel {sg}', closed=True)
        lamp = s([(0.722, 0.668), on(-2.215, 0.672), on(-2.190, 1.150), (0.735, 1.185)])
        patch(s0, lamp, 'end', -1, M['tail'], C, f'Tail lamp {sg}', lift=0.014, edge=0.014, where=bk)
        patch(s0, s([(0.735, 0.840), on(-2.235, 0.840), on(-2.230, 0.905), (0.735, 0.905)]), 'end', -1, M['amber'], C, f'Tail indicator {sg}', lift=0.0155, where=bk)
        patch(s0, s([(0.735, 0.755), on(-2.235, 0.755), on(-2.235, 0.825), (0.735, 0.825)]), 'end', -1, M['lens'], C, f'Reverse lamp {sg}', lift=0.0155, where=bk)
        K.solid(f'Hinge {sg}', (0.020, 0.030, 0.075), s0.hit(sg * 0.683, 1.560, 'end', -1), M['paint'], C, bevel=0.004)
        patch(s0, rounded(s([(0.470, 0.400), (0.690, 0.405), (0.690, 0.440), (0.470, 0.435)]), 0.008), 'end', -1, M['tail'], C, f'Reflector {sg}', lift=0.012, edge=0.004, where=bk)
        K.solid(f'Bumper step {sg}', (0.080, 1.30 / 2, 0.012), (-2.318, sg * 0.33, 0.586), M['clad'], C, bevel=0.003)
    seam([(0.0, 1.880), (0.0, 0.605)], 'end', -1, 'Rear doors middle', w=0.009)
    seam([(-0.700, 0.605), (0.700, 0.605)], 'end', -1, 'Rear doors foot'); seam([(-0.622, 1.880), (0.622, 1.880)], 'end', -1, 'Rear doors top')
    q = s0.hit(0, 1.868, 'end', -1)
    K.solid('Stop lamp', (0.030, 0.200, 0.030), (q.x - 0.010, 0, 1.868), M['tail'], C, bevel=0.006)
    toyota(s0, 0.0, 1.112, -1, 0.125, M, C, 'Rear badge', 0.006)
    ribbon(s0, [(-0.255, 0.990), (0.255, 0.990)], 'end', -1, 0.045, M['grey'], C, 'Plate garnish', lift=0.022)
    press(rounded([(-0.245, 0.640), (0.245, 0.640), (0.245, 0.965), (-0.245, 0.965)], 0.03), 'end', -1, 'Plate recess', closed=True, w=0.008)
    P.plate('Rear', (s0.hit(0, 0.80, 'end', -1).x - 0.007, 0, 0.810), -1, M, C, LV['number'], tall=True)
    K.letters('HIACE', 'sans', 0.036, K.on_sheet(s0, 0.500, 1.090, 'end', -1), M['bright'], C, 'Name', width=0.170)

    for nm, cx in (('front', FRONT_AXLE), ('rear', REAR_AXLE)):
        for sg, sn in SIDES:
            P.wheel(nm, (cx, sg * OUT, R), sg, sn, M, C, R, TW, RIM, steel=True, well=ARCH + 0.004, floor=0.23)

    # ── under and inside ──
    for i, (x0, x1) in enumerate(((2.05, FRONT_AXLE + ARCH), (FRONT_AXLE - ARCH, REAR_AXLE + ARCH), (REAR_AXLE - ARCH, -2.20))):
        K.solid(f'Floor pan {i}', (abs(x1 - x0), 1.46, 0.04), ((x0 + x1) / 2, 0, 0.255), M['dark'], C)
    K.solid('Axle tunnel', (4.2, 0.80, 0.14), (-0.05, 0, 0.300), M['dark'], C)
    S = K.solid
    S('Partition', (0.03, 1.36, 1.05), (0.40, 0, 1.33), M['carpet'], C); S('Cab floor', (1.55, 1.50, 0.02), (1.18, 0, 0.80), M['carpet'], C)
    S('Dashboard', (0.40, 1.34, 0.20), (1.780, 0, 1.225), M['trim'], C, bevel=0.06); S('Instrument hood', (0.20, 0.40, 0.05), (1.690, -0.36, 1.345), M['trim'], C, bevel=0.02)
    for y, nm, w in ((-0.38, 'Driver', 0.50), (0.38, 'Passenger', 0.50), (0.0, 'Middle', 0.24)):
        P.seat(nm, 0.78, y, 0.98, w, M, C, tall=0.54 if w > 0.3 else 0.44, rest=w > 0.3)
    P.steering((1.400, -0.38, 1.270), M, C, tilt=42)
    return C


if __name__ == '__main__':
    P.run(HERE, 'hiace', build, L, H)
