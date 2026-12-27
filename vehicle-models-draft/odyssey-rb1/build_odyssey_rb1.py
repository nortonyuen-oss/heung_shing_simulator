"""Honda Odyssey Absolute (RB1, 2003-2008), 2WD on 18-inch wheels, true to scale.
python build_odyssey_rb1.py [--livery green] [--samples N] [--only name,name] [--no-render] [--no-save]
Published: 4,770 x 1,800 x 1,550 mm, wheelbase 2,830, tyres 225/45R18 (README.md has the sources).
The nose, the side windows, doors, sills and wheels: solved from two photographs of one car together against those sizes.
The tail is not in either of them beyond the edge of its lamp.
"""
import math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'kit'))
import vehicle_kit as K, car_parts as P
from vehicle_kit import bmesh, box, curve, patch, ribbon, rounded, smooth_line
from car_parts import SIDES, arch, cut, ring, smooth

L, W, H, WB = 4.770, 1.800, 1.550, 2.830
FRONT_AXLE = 1.450; REAR_AXLE = FRONT_AXLE - WB
R, TW, RIM, OUT = 0.330, 0.225, 0.232, 0.875
ARCH = 0.356
LIVERIES = {'grey': dict(paint=dict(color=(0.42, 0.43, 0.44), rough=0.34, coat=0.22), number=None),
            'green': dict(paint=dict(color=(0.0036, 0.0210, 0.0125), rough=0.24, metal=0.25, coat=1.0), number='TF 9853')}       # forest green pearl

half_z = curve([(0.165, 0.838), (0.20, 0.866), (0.26, 0.880), (0.36, 0.888), (0.50, 0.896), (0.62, 0.8985), (0.74, 0.893), (0.86, 0.876), (0.95, 0.850), (1.01, 0.822)])
nose_z = curve([(0.165, 2.310), (0.22, 2.365), (0.32, 2.368), (0.44, 2.366), (0.55, 2.342), (0.64, 2.306), (0.70, 2.258), (0.76, 2.190), (0.86, 2.10), (1.01, 1.95)])
tail_z = curve([(0.165, -2.310), (0.22, -2.350), (0.32, -2.380), (0.44, -2.385), (0.56, -2.372), (0.62, -2.350), (0.80, -2.340), (0.95, -2.318), (1.01, -2.296)])
belt = curve([(-2.40, 1.035), (-2.00, 1.050), (-1.30, 1.043), (-0.60, 1.026), (0.0, 1.004), (0.60, 0.978), (1.00, 0.955), (1.25, 0.934), (1.50, 0.888), (1.70, 0.838), (1.90, 0.785), (2.10, 0.738), (2.25, 0.700), (2.40, 0.664)])
narrow = lambda x: 0.045 * smooth(1.4, 2.3, x) + 0.030 * smooth(-1.4, -2.3, x)
FRONT_END, REAR_END = (0.82, 2.75, 3.0), (0.50, 3.4, 3.4)

gh_half = curve([(0.0, 0.812), (0.25, 0.775), (0.5, 0.736), (0.75, 0.696), (1.0, 0.650)])
gutter = curve([(-2.3, 1.412), (-1.9, 1.432), (-1.2, 1.455), (-0.5, 1.461), (0.0, 1.455), (0.35, 1.430), (0.60, 1.405), (1.80, 1.380)])
screen_x = curve([(0.0, 1.790), (0.12, 1.690), (0.25, 1.550), (0.50, 1.225), (0.79, 0.890), (0.93, 0.690), (1.0, 0.560)])
back_x = curve([(0.0, -2.296), (0.25, -2.268), (0.5, -2.232), (0.75, -2.185), (1.0, -2.125)])

FRONT_GLASS = rounded([(0.872, 0.972), (0.007, 1.018), (-0.185, 1.402), (0.060, 1.396), (0.340, 1.352), (0.560, 1.282), (0.688, 1.218)], [0.02, 0.02, 0.02, 0.4, 0.4, 0.3, 0.02])
LIGHT = rounded([(1.262, 0.950), (0.905, 0.972), (0.752, 1.196), (0.800, 1.206)], [0.025, 0.012, 0.01, 0.01])
DOOR_GLASS = rounded([(-0.178, 1.026), (-1.138, 1.056), (-1.085, 1.408), (-0.300, 1.408)], [0.02, 0.02, 0.02, 0.02])
QUARTER = rounded([(-1.330, 1.064), (-1.935, 1.074), (-1.990, 1.110), (-1.905, 1.390), (-1.200, 1.408)], [0.02, 0.05, 0.05, 0.05, 0.02])
BAND = [(-0.012, 1.012), (-1.326, 1.056), (-1.196, 1.418), (-0.196, 1.414)]
SCREEN = [(-0.672, 1.045), (-0.55, 1.012), (-0.30, 0.985), (0.0, 0.976), (0.30, 0.985), (0.55, 1.012), (0.672, 1.045), (0.562, 1.425), (0.30, 1.452), (0.0, 1.460), (-0.30, 1.452), (-0.562, 1.425)]
REAR_SCREEN = rounded([(-0.700, 1.090), (-0.35, 1.068), (0.0, 1.062), (0.35, 1.068), (0.700, 1.090), (0.590, 1.400), (-0.590, 1.400)], [0.05, 0.02, 0.02, 0.02, 0.05, 0.05, 0.05])


def nose_wing(body, M, C, LV, fr, on):
    """one broad bright bar across a black mesh, long level lamps, round fog lamps: solved from a photograph of the nose."""
    for sg in (1, -1):
        s = lambda pts: [(sg * y, z) for y, z in pts]
        lamp = rounded(s([(0.410, 0.602), (0.620, 0.614), on(2.030, 0.645), on(1.935, 0.690), on(1.935, 0.706), (0.700, 0.716), (0.478, 0.712)]), [0.012, 0.04, 0.025, 0.012, 0.012, 0.03, 0.02])
        patch(body, lamp, 'end', 1, M['reflector'], C, f'Lamp bed {sg}', lift=0.002, where=fr)
        patch(body, ring(sg * 0.522, 0.672, 0.036, 0.034), 'end', 1, M['bowl'], C, f'Projector bowl {sg}', lift=0.004, where=fr)
        patch(body, ring(sg * 0.522, 0.672, 0.025, 0.024), 'end', 1, M['mirror_glass'], C, f'Projector {sg}', lift=0.006, where=fr)
        ribbon(body, ring(sg * 0.522, 0.672, 0.037, 0.035), 'end', 1, 0.007, M['bright'], C, f'Projector ring {sg}', lift=0.007, closed=True, step=0.02)
        ribbon(body, rounded(s([(0.595, 0.636), (0.720, 0.644), (0.748, 0.670), (0.720, 0.700), (0.595, 0.700)]), 0.022), 'end', 1, 0.008, M['bright'], C, f'High beam {sg}', lift=0.006, closed=True, step=0.02)
        patch(body, rounded(s([(0.768, 0.654), (0.800, 0.657), (0.822, 0.690), (0.768, 0.700)]), 0.008), 'end', 1, M['bright'], C, f'Indicator {sg}', lift=0.004, where=fr)
        patch(body, lamp, 'end', 1, M['headlens'], C, f'Head lens {sg}', lift=0.010, where=fr)
        ribbon(body, lamp, 'end', 1, 0.005, M['seam'], C, f'Lamp edge {sg}', lift=0.006, closed=True, step=0.02)
        patch(body, rounded(s([(0.567, 0.294), (0.700, 0.290), (0.698, 0.386), (0.541, 0.380)]), 0.012), 'end', 1, M['grey'], C, f'Fog bezel {sg}', lift=0.004, where=fr)
        patch(body, ring(sg * 0.633, 0.341, 0.041, 0.033), 'end', 1, M['lens'], C, f'Fog lamp {sg}', lift=0.010, edge=0.008, where=fr)
        ribbon(body, ring(sg * 0.633, 0.341, 0.044, 0.036), 'end', 1, 0.006, M['bright'], C, f'Fog ring {sg}', lift=0.010, closed=True, step=0.02)
        ribbon(body, smooth_line(s([(0.722, 0.391), (0.780, 0.398), (0.822, 0.406)])), 'end', 1, 0.012, M['paint'], C, f'Bumper crease {sg}', lift=0.007)
        ribbon(body, smooth_line(s([(0.440, 0.372), (0.452, 0.325), (0.478, 0.262), (0.530, 0.232)])), 'end', 1, 0.022, M['paint'], C, f'Lip fin {sg}', lift=0.018)
        ribbon(body, s([(0.03, 0.697), (0.425, 0.690)]), 'end', 1, 0.011, M['bright'], C, f'Grille top line {sg}', lift=0.010)
        # the wing: one deep bright bar, cut slantwise at its tips
        patch(body, s([(0.0, 0.614), (0.250, 0.612), (0.385, 0.618), (0.412, 0.655), (0.250, 0.662), (0.0, 0.666)]), 'end', 1, M['bright'], C, f'Wing {sg}', lift=0.018, edge=0.020, where=fr)
        ribbon(body, smooth_line(s([(0.0, 0.640), (0.250, 0.637), (0.395, 0.637)])), 'end', 1, 0.004, M['cup'], C, f'Wing groove {sg}', lift=0.0186)
    opening = [(0.300, 0.545), (0.392, 0.600), (0.436, 0.700), (0.250, 0.710), (0.0, 0.713)]
    opening = opening + [(-y, z) for y, z in opening[-2::-1]]
    patch(body, opening, 'end', 1, M['dark'], C, 'Grille', lift=0.002, where=fr)
    P.mesh(body, opening, M, C, 'Grille mesh', 0.030)
    P.honda(body, 0.0, 0.638, 1, 0.098, M, C, 'Badge', 0.024)
    intake = [(0.470, 0.262), (0.445, 0.352), (0.285, 0.424)]
    intake = rounded(intake + [(-y, z) for y, z in intake[::-1]], [0.02, 0.03, 0.03, 0.03, 0.03, 0.02])
    patch(body, intake, 'end', 1, M['dark'], C, 'Air intake', lift=0.002, where=fr)
    P.mesh(body, intake, M, C, 'Intake mesh', 0.036)
    P.plate('Front', (body.hit(0, 0.40, 'end', 1).x + 0.012, 0, 0.400), 1, M, C, LV['number'])
    ribbon(body, smooth_line([(-0.80, 0.215), (-0.5, 0.208), (0.0, 0.205), (0.5, 0.208), (0.80, 0.215)]), 'end', 1, 0.060, M['paint'], C, 'Front lip', lift=0.018)


def build(livery, C):
    LV = LIVERIES[livery]
    M = P.materials(LV['paint'], alloy=dict(name='Dark alloy', color=(0.20, 0.20, 0.205), rough=0.32, metal=0.7), smoke=dict(name='Smoked lens', color=(0.035, 0.030, 0.032), rough=0.03, alpha=0.62, coat=1.0), visor=dict(name='Door visor', color=(0.075, 0.075, 0.08), rough=0.18, coat=0.5))
    body = P.lower_body((0.165, 0.18, 0.20, 0.225, 0.26, 0.30, 0.35, 0.40, 0.45, 0.50), 0.50, 1.01, 0.72, half_z, nose_z, tail_z, belt, FRONT_END, REAR_END, narrow)
    gh = P.cabin(belt, gutter, gh_half, screen_x, back_x, lambda x, s: 0.012 * smooth(0.0, 1.4, x) + (0.040 + 0.02 * s) * smooth(-1.2, -2.3, x))
    seam = lambda s, line, view, sign, nm, w=0.006, **k: ribbon(s, line, view, sign, w, M['seam'], C, nm, lift=0.0006, **k)
    on = lambda x, z: (body.hit(x, z, 'side', 1).y, z)       # a point of the side, for outlines drawn from the end
    fr, bk = (lambda c: c.x > 1.2), (lambda c: c.x < -1.2)

    # ── shells, their openings ──
    bm = body.bm.copy()
    P.cut_arches(bm, (FRONT_AXLE, REAR_AXLE), ARCH, R)
    lid = [f for f in bm.faces if f.normal.z > 0.8 and -2.10 < f.calc_center_median().x < 1.30 and abs(f.calc_center_median().y) < 0.74 and f.calc_center_median().z > 0.8]
    bmesh.ops.delete(bm, geom=lid, context='FACES')
    K.finish(bm, 'Body', M['paint'], C, body)
    bm = gh.bm.copy()
    for sg in (1, -1):
        for p in (FRONT_GLASS, LIGHT, DOOR_GLASS, QUARTER): cut(bm, p, 'side', sg)
    cut(bm, SCREEN, 'end', 1, lambda c: c.x > 0.3); cut(bm, REAR_SCREEN, 'end', -1, bk)
    P.lining(bm, gh, M['lining'], C)
    K.finish(bm, 'Glasshouse', M['paint'], C, gh)

    # ── glass ──
    for sg, sn in SIDES:
        patch(gh, BAND, 'side', sg, M['gloss'], C, f'Pillars {sn}', lift=0.0015, holes=[DOOR_GLASS])
        for nm, p, m in (('front', FRONT_GLASS, 'glass'), ('light', LIGHT, 'glass'), ('door', DOOR_GLASS, 'privacy'), ('quarter', QUARTER, 'privacy')):
            patch(gh, p, 'side', sg, M[m], C, f'Glass {nm} {sn}', lift=-0.004)
        ribbon(gh, FRONT_GLASS, 'side', sg, 0.012, M['rubber'], C, f'Front rubber {sn}', lift=0.001, closed=True)
        ribbon(gh, LIGHT, 'side', sg, 0.014, M['rubber'], C, f'Light rubber {sn}', lift=0.001, closed=True)
        ribbon(gh, [(0.893, 0.966), (0.722, 1.214)], 'side', sg, 0.036, M['gloss'], C, f'Light bar {sn}', lift=0.003)
        ribbon(gh, QUARTER, 'side', sg, 0.012, M['rubber'], C, f'Quarter rubber {sn}', lift=0.002, closed=True)
        ribbon(gh, smooth_line([(0.880, 0.962), (0.0, 1.008), (-1.300, 1.054)]), 'side', sg, 0.012, M['visor'], C, f'Belt moulding {sn}', lift=0.006)
        ribbon(gh, [(-1.116, 1.440), (-1.292, 1.045)], 'side', sg, 0.007, M['seam'], C, f'Rear door seam top {sn}', lift=0.0025)
        ribbon(gh, [(-0.246, 1.440), (-0.155, 1.012)], 'side', sg, 0.007, M['seam'], C, f'B seam top {sn}', lift=0.0025)
        ribbon(gh, smooth_line([(0.735, 1.230), (0.560, 1.318), (0.340, 1.388), (0.060, 1.428), (-0.240, 1.440), (-1.116, 1.440)]), 'side', sg, 0.006, M['seam'], C, f'Door frame seam {sn}', lift=0.0008)
        # the smoked rain visors along the tops of both doors
        ribbon(gh, smooth_line([(0.690, 1.226), (0.545, 1.290), (0.335, 1.358), (0.060, 1.399), (-0.190, 1.405)]), 'side', sg, 0.050, M['visor'], C, f'Visor front {sn}', lift=0.014)
        ribbon(gh, [(-0.300, 1.408), (-1.095, 1.410)], 'side', sg, 0.050, M['visor'], C, f'Visor rear {sn}', lift=0.014)
        ribbon(gh, smooth_line([(0.34, sg * 0.655), (0.0, sg * 0.645), (-0.6, sg * 0.638), (-1.3, sg * 0.632), (-2.02, sg * 0.605)]), 'top', 1, 0.014, M['rubber'], C, f'Roof ditch {sn}', lift=0.0015)
    patch(gh, SCREEN, 'end', 1, M['glass'], C, 'Windscreen', lift=-0.003, where=lambda c: c.x > 0.3)
    ribbon(gh, SCREEN, 'end', 1, 0.022, M['rubber'], C, 'Windscreen rubber', lift=0.002, closed=True)
    patch(gh, REAR_SCREEN, 'end', -1, M['privacy'], C, 'Rear screen', lift=0.002, where=bk)
    ribbon(gh, REAR_SCREEN, 'end', -1, 0.010, M['seam'], C, 'Rear screen edge', lift=0.003, closed=True)
    ribbon(gh, smooth_line([(-0.64, 1.008), (-0.35, 0.968), (0.0, 0.958), (0.35, 0.968), (0.64, 1.008)]), 'end', 1, 0.050, M['black'], C, 'Cowl', lift=0.004)
    P.wiper(gh, -0.02, -0.60, 1.008, 1.040, M, C, 0); P.wiper(gh, 0.55, 0.02, 1.020, 1.008, M, C, 1)
    P.wiper(gh, 0.02, 0.34, 1.105, 1.120, M, C, 'rear', sign=-1, base=(0.02, 1.075))

    # ── doors, handles, sills ──
    for sg, sn in SIDES:
        seam(body, smooth_line([(1.028, 0.945), (1.028, 0.80), (1.032, 0.55), (1.036, 0.260)]), 'side', sg, f'Front door front {sn}')
        seam(body, smooth_line([(-0.155, 1.000), (-0.130, 0.80), (-0.066, 0.45), (-0.055, 0.260)]), 'side', sg, f'B seam {sn}')
        q = [(REAR_AXLE + (ARCH + 0.040) * math.cos(t), R + (ARCH + 0.040) * math.sin(t)) for t in (math.radians(d) for d in range(60, 0, -4))]
        seam(body, smooth_line([(-1.292, 1.035), (-1.262, 0.90), (-1.215, 0.76)]) + q + [(REAR_AXLE + ARCH + 0.045, 0.260)], 'side', sg, f'Rear door seam {sn}')
        seam(body, [(1.036, 0.260), (REAR_AXLE + ARCH + 0.045, 0.260)], 'side', sg, f'Sill seam {sn}')
        P.handle(body, 0.109, 0.887, sg, sn, 0, M, C, 'bright'); P.handle(body, -1.032, 0.917, sg, sn, 1, M, C, 'bright')
        for i, cx in enumerate((FRONT_AXLE, REAR_AXLE)):
            ribbon(body, arch(cx, ARCH + 0.006, R), 'side', sg, 0.014, M['paint'], C, f'Arch lip {i} {sn}', lift=0.005)
        ribbon(body, smooth_line([(1.075, 0.431), (0.4, 0.418), (-0.3, 0.418), (-0.965, 0.426)]), 'side', sg, 0.022, M['paint'], C, f'Door moulding {sn}', lift=0.010)
        ribbon(body, [(1.020, 0.430), (0.835, 0.4255)], 'side', sg, 0.017, M['bright'], C, f'Moulding badge {sn}', lift=0.0125)
        ribbon(body, [(1.070, 0.212), (REAR_AXLE + ARCH + 0.040, 0.205)], 'side', sg, 0.075, M['paint'], C, f'Sill extension {sn}', lift=0.016)
        seam(body, smooth_line([(REAR_AXLE - ARCH - 0.004, 0.476), (-1.95, 0.484), (-2.150, 0.488)]), 'side', sg, f'Rear skirt line {sn}')
        ribbon(body, smooth_line([(REAR_AXLE - ARCH * 0.93, 0.205), (-1.95, 0.215), (-2.200, 0.235)]), 'side', sg, 0.050, M['paint'], C, f'Rear skirt {sn}', lift=0.014)
        seam(body, smooth_line([(FRONT_AXLE + ARCH * 0.72, R + ARCH * 0.76), (1.760, 0.672), (1.925, 0.697)]), 'side', sg, f'Bumper seam {sn}')
        P.mirror(gh.hit(0.845, 1.010, 'side', sg), sg, sn, (0.155, 0.230, 0.155), M, C, foot='visor', out=0.165, up=0.040, back=-0.05)
        ribbon(gh, [(0.900, 0.990), (0.790, 1.010)], 'side', sg, 0.05, M['black'], C, f'Mirror sail {sn}', lift=0.004)
    ribbon(body, rounded(box(-1.800, 0.770, -1.640, 0.925), 0.035), 'side', 1, 0.005, M['seam'], C, 'Fuel flap', lift=0.0006, closed=True)

    # ── bonnet and nose ──
    for sg in (1, -1):
        seam(body, smooth_line([(1.42, sg * 0.715), (1.70, sg * 0.710), (1.95, sg * 0.670), (2.10, sg * 0.590), (2.18, sg * 0.480)]), 'top', 1, f'Bonnet side {sg}')
        ribbon(body, smooth_line([(1.50, sg * 0.44), (1.8, sg * 0.41), (2.15, sg * 0.35)]), 'top', 1, 0.026, M['paint'], C, f'Bonnet crease {sg}', lift=0.003)
    seam(body, smooth_line([(-0.46, 0.722), (-0.25, 0.730), (0.0, 0.733), (0.25, 0.730), (0.46, 0.722)]), 'end', 1, 'Bonnet front')
    nose_wing(body, M, C, LV, fr, on)
    tail(body, gh, M, C, LV, bk, on, seam)

    # ── wheels: seven plain spokes in dark alloy ──
    shapes = [P.bar(0.040, 90 + k * 360 / 7, 0.038, 0.226, 90 + k * 360 / 7, 0.070) for k in range(7)]
    for nm, cx in (('front', FRONT_AXLE), ('rear', REAR_AXLE)):
        for sg, sn in SIDES:
            P.wheel(nm, (cx, sg * (OUT - 0.010), R), sg, sn, M, C, R, TW, RIM, shapes, dish=0.034, well=ARCH + 0.006, face='alloy')

    # ── under and inside ──
    for i, (x0, x1) in enumerate(((1.95, FRONT_AXLE + ARCH), (FRONT_AXLE - ARCH, REAR_AXLE + ARCH), (REAR_AXLE - ARCH, -1.95))):
        K.solid(f'Floor pan {i}', (abs(x1 - x0), 1.58, 0.04), ((x0 + x1) / 2, 0, 0.200), M['dark'], C)
    K.solid('Axle tunnel', (3.9, 0.90, 0.10), (0, 0, 0.235), M['dark'], C)
    S = K.solid
    S('Cabin floor', (3.2, 1.60, 0.02), (-0.50, 0, 0.36), M['carpet'], C); S('Bulkhead', (0.03, 1.56, 0.55), (1.18, 0, 0.62), M['carpet'], C)
    S('Dashboard', (0.62, 1.46, 0.18), (0.98, 0, 0.83), M['trim'], C, bevel=0.06); S('Instrument hood', (0.24, 0.44, 0.06), (0.80, -0.36, 0.935), M['trim'], C, bevel=0.03)
    for y, nm in ((-0.37, 'Driver'), (0.37, 'Passenger')):
        P.seat(nm, 0.02, y, 0.52, 0.52, M, C); P.seat('Middle ' + nm, -0.90, y, 0.54, 0.54, M, C)
    P.seat('Back', -1.72, 0, 0.56, 1.12, M, C, tall=0.52, deep=0.42)
    S('Boot floor', (0.45, 1.36, 0.02), (-2.02, 0, 0.60), M['carpet'], C)
    P.steering((0.52, -0.37, 0.89), M, C)
    return C


def tail(body, gh, M, C, LV, bk, on, seam):
    """the lamps' outer edge (red at the foot, smoked above, z 0.74 to 1.00) shows in a photograph of the side; the bright bar from lamp
    to lamp is a known part of this tailgate, its height and depth here are estimates, and so is the rest."""
    for sg in (1, -1):
        s = lambda pts: [(sg * y, z) for y, z in pts]
        patch(body, s([(0.600, 0.738), on(-2.000, 0.744), on(-2.030, 0.812), on(-2.120, 0.995), (0.690, 0.995), (0.625, 0.900)]), 'end', -1, M['tail'], C, f'Tail lamp {sg}', lift=0.010, edge=0.010, where=bk)
        upper = s([(0.640, 0.838), on(-2.055, 0.838), on(-2.125, 0.978), (0.702, 0.978), (0.650, 0.900)])
        patch(body, upper, 'end', -1, M['reflector'], C, f'Tail reflector {sg}', lift=0.0120, where=bk)
        patch(body, rounded(s([(0.705, 0.872), (0.765, 0.876), (0.765, 0.936), (0.715, 0.936)]), 0.010), 'end', -1, M['amber'], C, f'Tail indicator {sg}', lift=0.0128, where=bk)
        patch(body, upper, 'end', -1, M['smoke'], C, f'Tail smoke {sg}', lift=0.0145, where=bk)
        seam(gh, smooth_line(s([(0.615, 1.420), (0.690, 1.220), (0.712, 1.075)])), 'end', -1, f'Tailgate side top {sg}')
        seam(body, smooth_line(s([(0.690, 1.010), (0.622, 0.905), (0.596, 0.760), (0.590, 0.660), (0.540, 0.580), (0.490, 0.550)])), 'end', -1, f'Tailgate side {sg}')
        patch(body, rounded(s([(0.560, 0.440), (0.730, 0.450), (0.730, 0.474), (0.560, 0.464)]), 0.006), 'end', -1, M['tail'], C, f'Reflector {sg}', lift=0.006, edge=0.006, where=bk)
    seam(body, [(-0.490, 0.550), (0.490, 0.550)], 'end', -1, 'Tailgate foot')
    P.honda(body, 0.0, 0.975, -1, 0.068, M, C, 'Rear badge', 0.010)
    for sg in (1, -1):       # the bright bar, lamp to lamp
        patch(body, [(0.0, 0.846), (sg * 0.606, 0.842), (sg * 0.620, 0.892), (0.0, 0.902)], 'end', -1, M['bright'], C, f'Tailgate bar {sg}', lift=0.022, edge=0.020, where=bk)
    patch(body, rounded([(-0.260, 0.600), (0.260, 0.600), (0.290, 0.838), (-0.290, 0.838)], 0.02), 'end', -1, M['cup'], C, 'Plate recess', lift=0.0015)
    P.plate('Rear', (body.hit(0, 0.72, 'end', -1).x - 0.008, 0, 0.720), -1, M, C, LV['number'], tall=True)
    K.letters('ODYSSEY', 'sans', 0.032, K.on_sheet(body, 0.470, 0.690, 'end', -1), M['bright'], C, 'Name', width=0.225)
    K.letters('ABSOLUTE', 'sans', 0.018, K.on_sheet(body, -0.465, 0.690, 'end', -1), M['bright'], C, 'Grade', width=0.160)
    ribbon(body, smooth_line([(-0.78, 0.225), (-0.4, 0.215), (0.0, 0.212), (0.4, 0.215), (0.78, 0.225)]), 'end', -1, 0.060, M['paint'], C, 'Rear lip', lift=0.016)
    P.spoiler(gh, M, C, 0.590, -2.020, -2.215, 0.060, 0.050, lamp=0.12, thick=0.022, deep_end=0.012)
    for sg in (1, -1):
        for r, m, nm in ((0.040, 'bright', 'Tail pipe'), (0.034, 'dark', 'Tail pipe bore')):
            K.tube([(-2.10, sg * 0.56, 0.190), (-2.345 - (0.001 if m == 'dark' else 0), sg * 0.56, 0.186)], r, M[m], C, f'{nm} {sg}', 24)


if __name__ == '__main__':
    P.run(HERE, 'odyssey_rb1', build, L, H)
