"""Honda Odyssey Absolute (RB3, 2008-2013), true to scale.
python build_odyssey.py [--livery grey] [--samples N] [--only name,name] [--no-render] [--no-save]
Published: 4,800 x 1,800 x 1,545 mm, wheelbase 2,830, track 1,560, tyres 225/45R18 (README.md has the sources).
Windows, doors, lamps, bumpers: solved from two photographs of an Absolute and the game's old picture together.
"""
import math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'kit'))
import vehicle_kit as K, car_parts as P
from vehicle_kit import Vector, box, bmesh, bpy, curve, dense, grown, patch, ribbon, rounded, smooth_line
from car_parts import SIDES, arch, cut, outline, ring, smooth

L, W, H, WB = 4.800, 1.800, 1.545, 2.830
FRONT_AXLE = 1.466; REAR_AXLE = FRONT_AXLE - WB
R, TW, RIM, OUT = 0.330, 0.225, 0.232, 0.780 + 0.105
ARCH = 0.350
LIVERIES = {'grey': dict(paint=dict(color=(0.42, 0.43, 0.44), rough=0.34, coat=0.22), number=None),
            'pearl': dict(paint=dict(color=(0.80, 0.80, 0.765), rough=0.26, coat=1.0), number='SK 2268', seat=(0.035, 0.035, 0.038))}      # pearl white

# ── the lower body: outlines from the sill up to the belt (and the bonnet's edge) ──
half_z = curve([(0.165, 0.830), (0.20, 0.858), (0.26, 0.872), (0.36, 0.880), (0.50, 0.894), (0.62, 0.8985), (0.74, 0.894), (0.86, 0.872), (0.95, 0.838), (1.01, 0.812)])
nose_z = curve([(0.165, 2.330), (0.22, 2.385), (0.32, 2.400), (0.44, 2.398), (0.55, 2.385), (0.64, 2.360), (0.71, 2.315), (0.78, 2.235), (0.86, 2.12), (1.01, 1.95)])
tail_z = curve([(0.165, -2.300), (0.22, -2.350), (0.32, -2.385), (0.45, -2.400), (0.56, -2.392), (0.62, -2.352), (0.80, -2.338), (0.95, -2.300), (1.01, -2.262)])
belt = curve([(-2.40, 1.010), (-2.10, 1.045), (-1.70, 1.060), (-1.10, 1.040), (0.0, 0.990), (1.00, 0.955), (1.35, 0.945), (1.70, 0.890), (2.00, 0.808), (2.20, 0.735), (2.32, 0.680), (2.42, 0.640)])
narrow = lambda x: 0.045 * smooth(1.4, 2.3, x) + 0.040 * smooth(-1.1, -2.3, x)
FRONT_END, REAR_END = (0.84, 2.75, 3.0), (0.62, 3.3, 3.3)

# ── the glasshouse: s 0 at the belt, 1 at the gutter ──
gh_half = curve([(0.0, 0.806), (0.25, 0.768), (0.5, 0.727), (0.75, 0.684), (1.0, 0.640)])
gutter = curve([(-2.3, 1.390), (-1.9, 1.428), (-1.3, 1.452), (-0.6, 1.456), (-0.1, 1.450), (0.35, 1.420), (0.75, 1.355), (1.2, 1.24)])
screen_x = curve([(0.0, 1.560), (0.15, 1.400), (0.35, 1.170), (0.6, 0.900), (0.8, 0.710), (1.0, 0.535)])
back_x = curve([(0.0, -2.262), (0.12, -2.232), (0.4, -2.150), (0.7, -2.055), (1.0, -1.960)])

FRONT_GLASS = rounded([(1.030, 0.985), (-0.050, 1.010), (-0.135, 1.400), (0.120, 1.394), (0.410, 1.330), (0.760, 1.160)], [0.02, 0.02, 0.025, 0.25, 0.4, 0.4])
DOOR_GLASS = rounded([(-0.205, 1.022), (-1.105, 1.064), (-1.035, 1.408), (-0.285, 1.404)], [0.02, 0.02, 0.025, 0.02])
QUARTER = rounded([(-1.235, 1.062), (-1.640, 1.085), (-1.860, 1.240), (-1.830, 1.365), (-1.720, 1.398), (-1.145, 1.410)], [0.02, 0.12, 0.06, 0.04, 0.05, 0.02])
BAND = [(-0.035, 0.998), (-1.165, 1.045), (-1.100, 1.424), (-0.10, 1.418), (-0.100, 1.300)]          # black round the B pillar and the rear door's frame
SCREEN = [(-0.690, 1.040), (-0.60, 1.000), (-0.35, 0.975), (0.0, 0.968), (0.35, 0.975), (0.60, 1.000), (0.690, 1.040), (0.562, 1.412), (0.35, 1.440), (0.0, 1.448), (-0.35, 1.440), (-0.562, 1.412)]
REAR_SCREEN = rounded([(-0.705, 1.085), (-0.50, 1.058), (-0.25, 1.044), (0.0, 1.040), (0.25, 1.044), (0.50, 1.058), (0.705, 1.085), (0.575, 1.395), (-0.575, 1.395)], [0.04, 0.02, 0.02, 0.02, 0.02, 0.02, 0.04, 0.05, 0.05])


def body_sheet():
    return P.lower_body((0.165, 0.18, 0.20, 0.225, 0.26, 0.30, 0.35, 0.40, 0.45, 0.50), 0.50, 1.01, 0.70, half_z, nose_z, tail_z, belt, FRONT_END, REAR_END, narrow)


def glasshouse():
    return P.cabin(belt, gutter, gh_half, screen_x, back_x, lambda x, s: 0.012 * smooth(0.0, 1.4, x) + (0.040 + 0.02 * s) * smooth(-1.1, -2.3, x))


def nose_bars(body, M, C, LV, fr, on):
    """the grille of three bright bars, and lamps swept back to a point."""
    for sg in (1, -1):
        s = lambda pts: [(sg * y, z) for y, z in pts]
        # head lamps: a long wedge back round the corner
        lamp = [(0.400, 0.600), (0.560, 0.612), on(1.900, 0.700), on(1.830, 0.748), (0.700, 0.742), (0.445, 0.700)]
        lamp = rounded(s(lamp), [0.01, 0.05, 0.02, 0.01, 0.08, 0.015])
        patch(body, lamp, 'end', 1, M['reflector'], C, f'Lamp bed {sg}', lift=0.002, where=fr)
        patch(body, lamp, 'end', 1, M['headlens'], C, f'Head lens {sg}', lift=0.010, where=fr)
        for y, z, a in ((0.535, 0.662, 0.050), (0.660, 0.690, 0.046)):
            ribbon(body, ring(sg * y, z, a, a * 0.6), 'end', 1, 0.007, M['bright'], C, f'Head lamp ring {sg} {y}', lift=0.009, closed=True, step=0.02)
            patch(body, ring(sg * y, z, a * 0.62, a * 0.38), 'end', 1, M['mirror_glass'], C, f'Projector {sg} {y}', lift=0.006, where=fr)
        patch(body, rounded(s([(0.765, 0.700), (0.832, 0.713), (0.836, 0.738), (0.770, 0.730)]), 0.006), 'end', 1, M['amber'], C, f'Indicator {sg}', lift=0.0075, where=fr)
        ribbon(body, lamp, 'end', 1, 0.005, M['seam'], C, f'Lamp edge {sg}', lift=0.006, closed=True, step=0.02)
        # fog lamps in the bumper's corners
        patch(body, rounded(s([(0.560, 0.300), (0.770, 0.318), (0.770, 0.372), (0.600, 0.378)]), 0.018), 'end', 1, M['dark'], C, f'Fog recess {sg}', lift=0.002, where=fr)
        patch(body, ring(sg * 0.665, 0.341, 0.036, 0.028), 'end', 1, M['lens'], C, f'Fog lamp {sg}', lift=0.008, edge=0.008, where=fr)
    # grille: three bright bars that rise to the lamps, the badge in the middle
    grille = rounded([(-0.300, 0.520), (0.300, 0.520), (0.385, 0.600), (0.430, 0.700), (0.0, 0.712), (-0.430, 0.700), (-0.385, 0.600)], [0.04, 0.04, 0.05, 0.012, 0.8, 0.012, 0.05])
    patch(body, grille, 'end', 1, M['dark'], C, 'Grille', lift=0.002)
    for k, (z, w, up) in enumerate(((0.697, 0.425, 0.0), (0.648, 0.405, 0.014), (0.600, 0.380, 0.022), (0.545, 0.330, 0.030))):
        ribbon(body, smooth_line([(-w, z + up), (-w * 0.6, z + up * 0.25), (0.0, z), (w * 0.6, z + up * 0.25), (w, z + up)]), 'end', 1, 0.015, M['bright'], C, f'Grille bar {k}', lift=0.016)
    P.honda(body, 0.0, 0.640, 1, 0.060, M, C, 'Badge', 0.022)
    intake = rounded([(-0.300, 0.250), (0.300, 0.250), (0.420, 0.420), (-0.420, 0.420)], [0.03, 0.03, 0.04, 0.04])
    patch(body, intake, 'end', 1, M['dark'], C, 'Air intake', lift=0.002)
    for k in range(4):
        z = 0.285 + k * 0.034
        w = 0.300 + (z - 0.25) * 0.65
        ribbon(body, [(-w, z), (w, z)], 'end', 1, 0.007, M['black'], C, f'Intake bar {k}', lift=0.006)
    P.plate('Front', (body.hit(0, 0.40, 'end', 1).x + 0.016, 0, 0.410), 1, M, C, LV['number'])
    ribbon(body, smooth_line([(-0.80, 0.205), (-0.5, 0.195), (0.0, 0.190), (0.5, 0.195), (0.80, 0.205)]), 'end', 1, 0.045, M['paint'], C, 'Front lip', lift=0.012)


def build(livery, C):
    LV = LIVERIES[livery]
    M = P.materials(LV['paint'], **({'seat': dict(name='Seat trim', color=LV['seat'], rough=0.7)} if 'seat' in LV else {}))
    body, gh = body_sheet(), glasshouse()
    seam = lambda s, line, view, sign, nm, w=0.006, **k: ribbon(s, line, view, sign, w, M['seam'], C, nm, lift=0.0006, **k)
    on = lambda x, z: (body.hit(x, z, 'side', 1).y, z)       # a point of the side, for outlines drawn from the end
    fr, bk = (lambda c: c.x > 1.2), (lambda c: c.x < -1.2)

    # ── shells, their openings ──
    bm = body.bm.copy()
    P.cut_arches(bm, (FRONT_AXLE, REAR_AXLE), ARCH, R)
    # the tail's lower edge climbs over the tail pipes and across the middle
    for p in ([(-0.48, 0.05), (0.48, 0.05), (0.48, 0.345), (-0.48, 0.345)], [(0.48, 0.05), (0.72, 0.05), (0.62, 0.325), (0.48, 0.345)], [(-0.48, 0.05), (-0.72, 0.05), (-0.62, 0.325), (-0.48, 0.345)]):
        cut(bm, p, 'end', -1, lambda c: c.x < -2.0 and c.z < 0.5)
    lid = [f for f in bm.faces if f.normal.z > 0.8 and -2.12 < f.calc_center_median().x < 1.22 and abs(f.calc_center_median().y) < 0.74 and f.calc_center_median().z > 0.8]
    bmesh.ops.delete(bm, geom=lid, context='FACES')
    K.finish(bm, 'Body', M['paint'], C, body)
    bm = gh.bm.copy()
    for sg in (1, -1):
        for p in (FRONT_GLASS, DOOR_GLASS, QUARTER): cut(bm, p, 'side', sg)
    cut(bm, SCREEN, 'end', 1, lambda c: c.x > 0.3); cut(bm, REAR_SCREEN, 'end', -1, bk)
    P.lining(bm, gh, M['lining'], C)
    K.finish(bm, 'Glasshouse', M['paint'], C, gh)

    # ── glass ──
    for sg, sn in SIDES:
        patch(gh, BAND, 'side', sg, M['gloss'], C, f'Pillars {sn}', lift=0.0015, holes=[DOOR_GLASS])
        for nm, p, m in (('front', FRONT_GLASS, 'glass'), ('door', DOOR_GLASS, 'privacy'), ('quarter', QUARTER, 'privacy')):
            patch(gh, p, 'side', sg, M[m], C, f'Glass {nm} {sn}', lift=-0.004)
        ribbon(gh, FRONT_GLASS, 'side', sg, 0.012, M['rubber'], C, f'Front rubber {sn}', lift=0.001, closed=True)
        ribbon(gh, QUARTER, 'side', sg, 0.010, M['rubber'], C, f'Quarter rubber {sn}', lift=0.002, closed=True)
        ribbon(gh, [(0.690, 0.987), (0.545, 1.268)], 'side', sg, 0.020, M['gloss'], C, f'Quarter light bar {sn}', lift=0.002)
        ribbon(gh, [(1.135, 0.973), (0.0, 1.002), (-1.150, 1.052)], 'side', sg, 0.013, M['bright'], C, f'Belt moulding {sn}', lift=0.007)
        ribbon(gh, smooth_line([(1.02, 1.06), (0.62, 1.330), (0.22, 1.428), (-0.10, 1.434), (-1.06, 1.438), (-1.165, 1.43)]), 'side', sg, 0.006, M['seam'], C, f'Door frame seam {sn}', lift=0.0008)
        ribbon(gh, [(-1.165, 1.43), (-1.215, 1.045)], 'side', sg, 0.007, M['seam'], C, f'Rear door seam top {sn}', lift=0.0025)
        ribbon(gh, [(-0.205, 1.43), (-0.128, 1.00)], 'side', sg, 0.007, M['seam'], C, f'B seam top {sn}', lift=0.0025)
        ribbon(gh, smooth_line([(0.30, 0.655), (0.0, 0.640), (-0.6, 0.632), (-1.2, 0.625), (-1.85, 0.600)]) if sg == 1 else smooth_line([(0.30, -0.655), (0.0, -0.640), (-0.6, -0.632), (-1.2, -0.625), (-1.85, -0.600)]),
               'top', 1, 0.016, M['rubber'], C, f'Roof ditch {sn}', lift=0.0015)
    patch(gh, SCREEN, 'end', 1, M['glass'], C, 'Windscreen', lift=-0.003, where=lambda c: c.x > 0.3)
    ribbon(gh, SCREEN, 'end', 1, 0.022, M['rubber'], C, 'Windscreen rubber', lift=0.002, closed=True)
    patch(gh, REAR_SCREEN, 'end', -1, M['privacy'], C, 'Rear screen', lift=0.002, where=bk)
    ribbon(gh, REAR_SCREEN, 'end', -1, 0.008, M['seam'], C, 'Rear screen edge', lift=0.003, closed=True)
    ribbon(gh, [(-0.60, 0.975), (-0.35, 0.952), (0.0, 0.945), (0.35, 0.952), (0.60, 0.975)], 'end', 1, 0.085, M['black'], C, 'Cowl', lift=0.004)
    P.wiper(gh, -0.02, -0.62, 1.000, 1.040, M, C, 0); P.wiper(gh, 0.56, 0.02, 1.008, 1.000, M, C, 1)
    P.wiper(gh, 0.02, 0.36, 1.118, 1.132, M, C, 'rear', sign=-1, base=(0.02, 1.085))

    # ── doors, handles, sills ──
    for sg, sn in SIDES:
        seam(body, smooth_line([(1.060, 0.945), (1.045, 0.80), (1.015, 0.55), (0.985, 0.36), (0.965, 0.275)]), 'side', sg, f'Front door front {sn}')
        seam(body, smooth_line([(-0.128, 0.985), (-0.120, 0.80), (-0.090, 0.55), (-0.085, 0.275)]), 'side', sg, f'B seam {sn}')
        q = [(REAR_AXLE + (ARCH + 0.040) * math.cos(t), R + (ARCH + 0.040) * math.sin(t)) for t in (math.radians(d) for d in range(62, 0, -4))]
        seam(body, smooth_line([(-1.215, 1.040), (-1.190, 0.88), (-1.165, 0.74)]) + q + [(REAR_AXLE + ARCH + 0.045, 0.275)], 'side', sg, f'Rear door seam {sn}')
        seam(body, [(0.965, 0.275), (REAR_AXLE + ARCH + 0.045, 0.275)], 'side', sg, f'Sill seam {sn}')
        P.handle(body, 0.065, 0.882, sg, sn, 0, M, C, 'bright'); P.handle(body, -1.015, 0.925, sg, sn, 1, M, C, 'bright')
        for i, cx in enumerate((FRONT_AXLE, REAR_AXLE)):
            ribbon(body, arch(cx, ARCH + 0.006, R), 'side', sg, 0.014, M['paint'], C, f'Arch lip {i} {sn}', lift=0.005)
        # the crease along the foot of the doors, and the sill extension's edge
        ribbon(body, smooth_line([(0.88, 0.415), (0.2, 0.425), (-0.5, 0.440), (-0.93, 0.462)]), 'side', sg, 0.030, M['paint'], C, f'Door crease {sn}', lift=0.007)
        ribbon(body, [(1.06, 0.215), (REAR_AXLE + ARCH + 0.05, 0.215)], 'side', sg, 0.055, M['paint'], C, f'Sill extension {sn}', lift=0.014)
        ribbon(body, rounded(box(-1.720, 0.782, -1.545, 0.945), 0.035), 'side', 1, 0.005, M['seam'], C, 'Fuel flap', lift=0.0006, closed=True)
    for sg, sn in SIDES:
        q = gh.hit(0.985, 1.015, 'side', sg)
        P.mirror(q, sg, sn, (0.155, 0.235, 0.155), M, C, out=0.165, up=0.045, back=-0.06)
        ribbon(gh, [(1.09, 1.0), (0.90, 1.035)], 'side', sg, 0.05, M['black'], C, f'Mirror sail {sn}', lift=0.004)

    # ── bonnet and nose ──
    for sg in (1, -1):
        s = lambda pts: [(sg * y, z) for y, z in pts]
        seam(body, smooth_line([(1.42, sg * 0.752), (1.70, sg * 0.735), (1.95, sg * 0.685), (2.12, sg * 0.590), (2.20, sg * 0.480)]), 'top', 1, f'Bonnet side {sg}')
        ribbon(body, smooth_line([(1.45, sg * 0.46), (1.8, sg * 0.43), (2.18, sg * 0.36)]), 'top', 1, 0.026, M['paint'], C, f'Bonnet crease {sg}', lift=0.003)
    seam(body, smooth_line([(-0.46, 0.712), (-0.25, 0.722), (0.0, 0.726), (0.25, 0.722), (0.46, 0.712)]), 'end', 1, 'Bonnet front')
    nose_bars(body, M, C, LV, fr, on)

    # ── tail ──
    for sg in (1, -1):
        s = lambda pts: [(sg * y, z) for y, z in pts]
        whole = [(0.440, 0.800), (0.660, 0.806), on(-2.050, 0.832), on(-1.945, 0.944), (0.640, 0.938), (0.452, 0.940)]
        patch(body, s(whole), 'end', -1, M['tail'], C, f'Tail lamp {sg}', lift=0.010, edge=0.010, where=bk)
        patch(body, rounded(s([(0.655, 0.826), on(-2.080, 0.846), on(-2.000, 0.922), on(-2.110, 0.920), (0.690, 0.862)]), 0.008), 'end', -1, M['lens'], C, f'Tail clear {sg}', lift=0.0125, where=bk)
        patch(body, rounded(s([on(-2.150, 0.848), on(-2.110, 0.856), on(-2.100, 0.880), on(-2.140, 0.874)]), 0.006), 'end', -1, M['amber'], C, f'Tail indicator {sg}', lift=0.0140, where=bk)
        patch(body, s([(0.450, 0.814), (0.640, 0.822), (0.640, 0.846), (0.452, 0.838)]), 'end', -1, M['lens'], C, f'Reverse lamp {sg}', lift=0.0125, where=bk)
        ribbon(body, s([(0.647, 0.945), (0.640, 0.796)]), 'end', -1, 0.007, M['seam'], C, f'Tail split {sg}', lift=0.0145)
        seam(gh, smooth_line(s([(0.600, 1.400), (0.690, 1.180), (0.700, 1.060)])), 'end', -1, f'Tailgate side top {sg}')
        seam(body, smooth_line(s([(0.690, 1.000), (0.650, 0.940), (0.638, 0.800), (0.610, 0.650), (0.545, 0.572), (0.500, 0.542)])), 'end', -1, f'Tailgate side {sg}')
        patch(body, rounded(s([(0.555, 0.526), (0.735, 0.540), (0.735, 0.562), (0.555, 0.548)]), 0.006), 'end', -1, M['tail'], C, f'Reflector {sg}', lift=0.006, edge=0.006, where=bk)
        seam(body, smooth_line([(REAR_AXLE - ARCH * 0.76, R + ARCH * 0.79), (-1.780, 0.618), (-1.890, 0.690), (-2.030, 0.822)]), 'side', sg, f'Bumper seam {sg}')
        # the grey undertray turns down round each tail pipe
        patch(body, s([(0.0, 0.345), (0.480, 0.345), (0.480, 0.422), (0.0, 0.422)]), 'end', -1, M['grey'], C, f'Undertray {sg}', lift=0.008, edge=0.008, where=bk)
        patch(body, s([(0.480, 0.345), (0.620, 0.325), (0.655, 0.330), (0.570, 0.448), (0.500, 0.448), (0.480, 0.422)]), 'end', -1, M['grey'], C, f'Undertray turn {sg}', lift=0.008, edge=0.008, where=bk)
        patch(body, s([(0.620, 0.325), (0.683, 0.170), (0.735, 0.170), (0.655, 0.330)]), 'end', -1, M['grey'], C, f'Undertray end {sg}', lift=0.008, edge=0.008, where=bk)
        c = (-2.270, sg * 0.575, 0.272)
        K.tube([(-1.90, sg * 0.55, 0.285), c], 0.028, M['steel'], C, f'Exhaust {sg}')
        for r, m, nm in ((0.043, 'bright', 'Tail pipe'), (0.037, 'dark', 'Tail pipe bore')):
            K.tube([(-2.10, c[1], c[2]), (-2.300 - (0.001 if m == 'dark' else 0), c[1], c[2])], r, M[m], C, f'{nm} {sg}', 24)
    K.solid('Rear underside', (0.40, 1.20, 0.10), (-2.08, 0, 0.375), M['dark'], C)
    seam(body, [(-0.500, 0.542), (0.500, 0.542)], 'end', -1, 'Tailgate foot')
    seam(body, smooth_line([(-0.610, 0.650), (0.0, 0.605), (0.610, 0.650)]), 'end', -1, 'Tailgate fold')
    P.honda(body, 0.0, 0.985, -1, 0.062, M, C, 'Rear badge', 0.010)
    patch(body, rounded([(-0.265, 0.695), (0.265, 0.695), (0.300, 0.905), (-0.300, 0.905)], 0.02), 'end', -1, M['cup'], C, 'Plate recess', lift=0.0015)
    ribbon(body, smooth_line([(-0.40, 0.925), (0.0, 0.932), (0.40, 0.925)]), 'end', -1, 0.022, M['paint'], C, 'Plate garnish', lift=0.022)
    for sg in (1, -1):
        patch(body, [(sg * 0.268, 0.705), (sg * 0.290, 0.700), (sg * 0.325, 0.900), (sg * 0.300, 0.900)], 'end', -1, M['bright'], C, f'Plate side bright {sg}', lift=0.006)
    P.plate('Rear', (body.hit(0, 0.79, 'end', -1).x - 0.010, 0, 0.795), -1, M, C, LV['number'], tall=True)
    K.letters('ODYSSEY', 'sans', 0.034, K.on_sheet(body, 0.440, 0.680, 'end', -1), M['bright'], C, 'Name', width=0.235)
    K.letters('ABSOLUTE', 'sans', 0.017, K.on_sheet(body, -0.470, 0.680, 'end', -1), M['bright'], C, 'Grade', width=0.150)
    P.spoiler(gh, M, C, 0.605, -1.880, -2.110, 0.105, 0.075)

    # ── wheels: seven spokes, each forked ──
    shapes = []
    for k in range(7):
        a = 90 + k * 360 / 7
        shapes += [P.bar(0.050, a, 0.040, 0.128, a, 0.040), P.bar(0.110, a - 2, 0.026, 0.222, a - 14.5, 0.024, bend=-2.5), P.bar(0.110, a + 2, 0.026, 0.222, a + 14.5, 0.024, bend=2.5)]
    for nm, cx in (('front', FRONT_AXLE), ('rear', REAR_AXLE)):
        for sg, sn in SIDES:
            P.wheel(nm, (cx, sg * (OUT - 0.012), R), sg, sn, M, C, R, TW, RIM, shapes, dish=0.040, well=ARCH + 0.010)

    # ── under and inside ──
    for i, (x0, x1) in enumerate(((1.95, FRONT_AXLE + ARCH), (FRONT_AXLE - ARCH, REAR_AXLE + ARCH), (REAR_AXLE - ARCH, -1.90))):
        K.solid(f'Floor pan {i}', (abs(x1 - x0), 1.58, 0.04), ((x0 + x1) / 2, 0, 0.200), M['dark'], C)
    K.solid('Axle tunnel', (3.8, 0.90, 0.10), (0.05, 0, 0.235), M['dark'], C)
    S = K.solid
    S('Cabin floor', (3.1, 1.60, 0.02), (-0.55, 0, 0.36), M['carpet'], C); S('Bulkhead', (0.03, 1.56, 0.55), (1.12, 0, 0.62), M['carpet'], C)
    S('Dashboard', (0.52, 1.46, 0.20), (0.94, 0, 0.83), M['trim'], C, bevel=0.06); S('Instrument hood', (0.24, 0.44, 0.06), (0.80, -0.36, 0.945), M['trim'], C, bevel=0.03)
    for y, nm in ((-0.37, 'Driver'), (0.37, 'Passenger')):
        P.seat(nm, 0.02, y, 0.52, 0.52, M, C)
        P.seat('Middle ' + nm, -0.86, y, 0.54, 0.54, M, C)
    P.seat('Back', -1.66, 0, 0.56, 1.12, M, C, tall=0.52, deep=0.42)
    S('Boot floor', (0.55, 1.36, 0.02), (-1.98, 0, 0.60), M['carpet'], C)
    P.steering((0.50, -0.37, 0.90), M, C)
    return C


if __name__ == '__main__':
    P.run(HERE, 'odyssey', build, L, H)
