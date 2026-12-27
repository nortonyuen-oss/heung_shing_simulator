"""Hong Kong Tramways double-deck tram (the 1949 body as rebuilt from 1987), true to scale.
python build_tram.py [--livery grey] [--samples N] [--only name,name] [--no-render] [--no-save]
Published: length 8,890, width 1,981, roof 4,572, over the resistor box 4,877, wheelbase 2,591, gauge 1,067 mm (README.md has the sources).
The windows, doors and fittings are placed from the game's own tram art (scripts/source-art/tramways/original), measured against those.
X 0 is the middle of the tram; the doors are on the nearside only, the trolley pole trails.
"""
import math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'kit'))
import vehicle_kit as K, car_parts as P
from mathutils import Matrix
from vehicle_kit import Vector, bmesh, box, patch, ribbon, rounded
from car_parts import SIDES, cut, ring

L, HALF, ROOF, BOX = 8.890, 0.9905, 4.572, 4.877
WB, GAUGE, R = 2.591, 1.067, 0.400
END, CORNER, BOW = 4.236, 0.140, 0.135                          # where the end's corner begins, its radius, how far the end bows
EAVE, FOOT, RAISED = 4.440, 0.430, 0.740
UP, LOW, CAB = (3.270, 4.240), (1.560, 2.500), (1.740, 2.540)    # the windows' sill and head: upper deck, saloon, cab and platform
FLOOR, DECK = 0.860, 2.690
BAYS = [-4.105, -3.600, -2.685, -1.555, -0.425, 0.715, 1.855, 2.995, 3.640, 4.105]   # the upper deck's window posts
DOOR_R, DOOR_F = (-4.030, -3.230), (2.740, 3.620)
DOOR_Z = (0.600, 2.500)
GREY = dict(paint=dict(color=(0.42, 0.43, 0.44), rough=0.34, coat=0.22), number=None)
LIVERIES = {'grey': GREY}


def block(name, x0, x1, y0, y1, z0, z1, mat, C, bevel=0.0, **k):
    return K.solid(name, (abs(x1 - x0), abs(y1 - y0), abs(z1 - z0)), ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), mat, C, bevel=bevel, **k)


def bar(name, a, b, r, mat, C, sides=10, r2=None):
    a, b = Vector(a), Vector(b); bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=sides, radius1=r, radius2=r if r2 is None else r2, depth=(b - a).length, matrix=Matrix.Translation((a + b) / 2) @ (b - a).to_track_quat('Z', 'Y').to_matrix().to_4x4())
    K.finish(bm, name, mat, C).data.set_sharp_from_angle(angle=math.radians(50))


def body_plan(inset=0.0):
    return K.plan(END - inset, -END + inset, lambda x: HALF - 0.004 - inset, CORNER, CORNER, BOW, BOW)


def windows(s, bm, M, C, view, sg, posts, z, nm, vent=None, radius=0.045, post=0.050, edge=0.040):
    """a run of windows in one frame: posts gives the frame's outer edges and the posts between; vent: the transom's height."""
    z0, z1 = z
    band = box(posts[0], z0 - edge, posts[-1], z1 + edge, 0.075)
    cut(bm, band, view, sg)
    holes, n = [], len(posts) - 1
    for k in range(n):
        a = posts[k] + (edge if k == 0 else post / 2); b = posts[k + 1] - (edge if k == n - 1 else post / 2)
        rows = [(z0, z1)] if vent is None else [(z0, vent - 0.022), (vent + 0.022, z1)]
        for lo, hi in rows: holes.append(box(a, lo, b, hi, radius if vent is None else 0.028))
    patch(s, band, view, sg, M['frame'], C, f'{nm} frame', lift=0.006, holes=holes, edge=0.016)
    patch(s, band, view, sg, M['glass'], C, f'{nm} glass', lift=-0.012)
    for k, h in enumerate(holes): ribbon(s, h, view, sg, 0.010, M['rubber'], C, f'{nm} seal {k}', lift=0.0065, closed=True, step=0.04)
    return holes


def shell(M, C, LV):
    zs = [FOOT, 0.45, 0.60, 0.74, 0.90, 1.10, 1.30, 1.50, 1.70, 1.90, 2.10, 2.30, 2.50, 2.70, 2.90, 3.10, 3.30, 3.50, 3.70, 3.90, 4.10, 4.24, 4.33]
    rows = [[(x, y, z) for x, y in body_plan()] for z in zs]
    r = 0.110                                                    # the eaves rounded over
    rows += [[(x, y, EAVE - r + r * math.sin(a)) for x, y in body_plan(r * (1 - math.cos(a)))] for a in (math.pi / 2 * k / 6 for k in range(1, 7))]
    s = K.loft(rows, lambda x, y, yi: (ROOF - EAVE) * (1 - (y / max(0.05, yi)) ** 2) * P.smooth(0.0, 0.75, yi) * P.smooth(0.0, 0.85, END + 0.10 - abs(x)), across=28)
    bm = s.bm.copy()
    # the skirt is lifted over the truck
    for sg in (1, -1): cut(bm, [(-2.780, 0.30), (2.780, 0.30), (2.400, RAISED), (-2.400, RAISED)], 'side', sg)
    for sg, sn in SIDES:
        windows(s, bm, M, C, 'side', sg, BAYS, UP, f'Upper {sn}', vent=3.990)
        windows(s, bm, M, C, 'side', sg, BAYS[2:7], LOW, f'Saloon {sn}', vent=2.250)
        windows(s, bm, M, C, 'side', sg, [3.740, 4.110], CAB, f'Cab side {sn}', edge=0.034)
    windows(s, bm, M, C, 'side', -1, BAYS[:2], CAB, 'Platform side', edge=0.034)
    for sg, nm in ((1, 'front'), (-1, 'rear')):
        windows(s, bm, M, C, 'end', sg, [-0.820, -0.375, 0.375, 0.820], UP, f'Upper {nm}', vent=3.990)
        windows(s, bm, M, C, 'end', sg, [-0.820, -0.330, 0.330, 0.820], CAB, f'Lower {nm}')
    for a, b in (DOOR_R, DOOR_F): cut(bm, box(a, FOOT - 0.1, b, DOOR_Z[1], 0.0), 'side', 1)
    # the roof is bare metal inside the eaves' curve
    roof = lambda f: f.calc_center_median().z > EAVE - 0.012 and f.normal.z > 0.80
    top = bm.copy(); bmesh.ops.delete(top, geom=[f for f in top.faces if not roof(f)], context='FACES'); K.finish(top, 'Roof', M['roof'], C, s)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if roof(f)], context='FACES')
    P.lining(bm, s, M['lining'], C)
    K.finish(bm, 'Body', M['paint'], C, s)
    # mouldings: under the upper windows' panel, over the saloon, at the waist, along the foot
    for sg, sn in SIDES:
        for k, (z, w) in enumerate(((2.625, 0.040), (1.440, 0.026), (0.800, 0.020))):
            runs = [(-4.10, 4.10)] if z > 2.55 or sg == -1 else [(DOOR_R[1] + 0.05, DOOR_F[0] - 0.05), (DOOR_F[1] + 0.05, 4.10)]
            for j, (a, b) in enumerate(runs): ribbon(s, [(a, z), (b, z)], 'side', sg, w, M['paint'], C, f'Moulding {k}{j} {sn}', lift=0.012 if k == 0 else 0.007, step=0.2)
        ribbon(s, [(-4.10, 4.318), (4.10, 4.318)], 'side', sg, 0.024, M['paint'], C, f'Gutter {sn}', lift=0.014, step=0.2)
        for k, x in enumerate((-2.685, -1.555, -0.425, 0.715, 1.855)):                                              # panel joints
            ribbon(s, [(x, 2.66), (x, 3.21)], 'side', sg, 0.006, M['cup'], C, f'Panel joint {k} {sn}', lift=0.001); ribbon(s, [(x, 0.83), (x, 1.42)], 'side', sg, 0.006, M['cup'], C, f'Low joint {k} {sn}', lift=0.001)
    for sg, nm in ((1, 'front'), (-1, 'rear')):
        ribbon(s, [(-0.84, 2.625), (0.84, 2.625)], 'end', sg, 0.040, M['paint'], C, f'Moulding {nm}', lift=0.012); ribbon(s, [(-0.84, 4.318), (0.84, 4.318)], 'end', sg, 0.024, M['paint'], C, f'Gutter {nm}', lift=0.014)
    for k, x in enumerate((-3.45, -2.10, -0.95, 0.95, 2.10, 3.45)):                                                 # roof sheets
        ribbon(s, [(x, -0.86), (x, 0.86)], 'top', 1, 0.022, M['roof'], C, f'Roof joint {k}', lift=0.005)
    return s


def ends(s, M, C, LV):
    for sg, nm in ((1, 'front'), (-1, 'rear')):
        blind = box(-0.420, 2.820, 0.420, 3.110, 0.030)
        patch(s, box(-0.475, 2.770, 0.475, 3.160, 0.045), 'end', sg, M['paint'], C, f'Blind box {nm}', lift=0.032, edge=0.040)
        patch(s, blind, 'end', sg, M['blind'], C, f'Blind {nm}', lift=0.034); ribbon(s, blind, 'end', sg, 0.014, M['black'], C, f'Blind edge {nm}', lift=0.038, closed=True)
        for y in (0.740, -0.740):
            for t, z, mat in (('Turn lamp', 1.290, 'amber'), ('Side lamp', 1.120, 'lens') if sg == 1 else ('Tail lamp', 1.120, 'tail')):
                q = s.hit(y, z, 'end', sg); n = s.normal(q); w = '1' if y > 0 else '-1'
                bar(f'{t} base {nm} {w}', q - n * 0.01, q + n * 0.018, 0.062, M['black'], C, 24); K.finish(dome(q + n * 0.016, n, 0.052, 0.030), f'{t} {w}' if t == 'Tail lamp' else f'{t} {nm} {w}', M[mat], C)
        # bumper: a channel following the end, wrapping its corners
        line = [(x * sg, y * sg) for x, y in body_plan() if x > END - 0.16]; line = [(x, -y) for x, y in line[:0:-1]] + line
        path = [Vector((x, y, 0.715)) for x, y in line]
        K.sweep(path, [(-0.02, -0.085), (0.070, -0.085), (0.085, -0.070), (0.085, -0.018), (0.066, -0.010), (0.066, 0.010), (0.085, 0.018), (0.085, 0.070), (0.070, 0.085), (-0.02, 0.085)], M['iron'], C, f'Bumper {nm}', smooth=False, depth=lambda o: 0.12 + 0.88 * abs(o.x) ** 1.5)
        # the lifeguard: a slatted tray across, close over the rails
        for k in range(5):
            z, x = 0.375 - k * 0.050, END + 0.035 - k * 0.012
            K.tube([(sg * (x + 0.125 * (1 - (y / 0.80) ** 2)), y, z) for y in [-0.80 + 0.1 * j for j in range(17)]], 0.014, M['iron'], C, f'Lifeguard slat {k} {nm}', 6)
        for y in (-0.78, -0.40, 0.0, 0.40, 0.78): x = END + 0.02 + 0.125 * (1 - (y / 0.80) ** 2); bar(f'Lifeguard stay {nm} {y}', (sg * x, y, 0.660), (sg * (x - 0.035), y, 0.160), 0.013, M['iron'], C, 6)
        block(f'Coupling pocket {nm}', sg * 4.300, sg * 4.462, -0.095, 0.095, 0.680, 0.750, M['dark'], C, bevel=0.01)
    # one big headlamp low in the middle of the dash
    q = s.hit(0, 1.290, 'end', 1)
    lathe_x([(0.0, 0.0), (0.140, 0.0), (0.150, 0.030), (0.152, 0.075), (0.140, 0.092), (0.122, 0.088)], q, M['bright'], C, 'Headlamp shell'); lathe_x([(0.0, 0.050), (0.060, 0.056), (0.122, 0.084)], q, M['reflector'], C, 'Headlamp bowl'); lathe_x([(0.0, 0.112), (0.070, 0.104), (0.124, 0.086)], q, M['headlens'], C, 'Head lens')
    P.wiper(s, 0.02, 0.24, 1.800, 2.240, M, C, 0, base=(0.10, 1.720))


def dome(at, n, r, h, steps=20):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=steps, v_segments=12, radius=1)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(0, 0, -1), clear_outer=True)
    bm.transform(Matrix.Translation(at) @ n.to_track_quat('Z', 'Y').to_matrix().to_4x4() @ Matrix.Diagonal((r, r, h, 1))); bm.normal_update(); return bm


def lathe_x(profile, centre, mat, C, name, steps=40):
    """a profile [(radius, out)] turned about the tram's own axis."""
    bm, rows = bmesh.new(), []
    for r, x in profile: rows.append([bm.verts.new((centre[0] + x, centre[1] + r * math.cos(2 * math.pi * k / steps), centre[2] + r * math.sin(2 * math.pi * k / steps))) for k in range(steps)] if r > 1e-6 else [bm.verts.new((centre[0] + x, centre[1], centre[2]))])
    for a, b in zip(rows, rows[1:]):
        for k in range(steps):
            f = list(dict.fromkeys([a[k % len(a)], a[(k + 1) % len(a)], b[(k + 1) % len(b)], b[k % len(b)]]))
            if len(f) > 2: bm.faces.new(f)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if sum(f.normal.x * f.calc_area() for f in bm.faces) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    K.finish(bm, name, mat, C).data.set_sharp_from_angle(angle=math.radians(40))


def doors(s, M, C):
    y = HALF - 0.040
    a, b = DOOR_F; z0, z1 = DOOR_Z; w = (b - a) / 2
    for k in range(2):                                           # the exit: two folding leaves, a tall window over a short one in each
        x0, x1 = a + 0.020 + k * w, a + w - 0.004 + k * w
        for nm, u0, u1, v0, v1 in (('foot', x0, x1, z0, z0 + 0.10), ('mid', x0, x1, 1.500, 1.590), ('head', x0, x1, z1 - 0.10, z1 - 0.01), ('jamb a', x0, x0 + 0.095, z0, z1 - 0.01), ('jamb b', x1 - 0.095, x1, z0, z1 - 0.01)):
            d = 0.0 if nm.startswith('jamb') else 0.002
            block(f'Exit door {k} {nm}', u0, u1, y - 0.030 + d, y - d, v0, v1, M['door'], C, bevel=0.004)
        block(f'Exit door glass {k}', x0 + 0.05, x1 - 0.05, y - 0.018, y - 0.012, z0 + 0.05, z1 - 0.05, M['glass'], C)
    block('Exit step', a, b, 0.55, HALF - 0.010, z0 - 0.050, z0 - 0.004, M['iron'], C); block('Exit step edge', a + 0.02, b - 0.02, HALF - 0.055, HALF - 0.004, z0 - 0.003, z0 + 0.006, M['nosing'], C)
    for nm, (p, q) in (('Entrance', DOOR_R), ('Exit', DOOR_F)):  # jambs and the panel under the sill
        for j, x in enumerate((p, q)): block(f'{nm} jamb {j}', x - 0.018, x + 0.018, HALF - 0.075, HALF + 0.002, FOOT, DOOR_Z[1] + 0.018, M['paint'], C, bevel=0.005)
        block(f'{nm} head', p + 0.02, q - 0.02, HALF - 0.073, HALF, DOOR_Z[1] - 0.018, DOOR_Z[1] + 0.016, M['paint'], C, bevel=0.004)
    block('Exit valance', a + 0.018, b - 0.018, HALF - 0.030, HALF - 0.006, FOOT, z0 - 0.052, M['paint'], C)
    # the entrance is open: two steps up to the platform, a turnstile
    p, q = DOOR_R
    for k, (yy, zz) in enumerate(((HALF - 0.010, 0.460), (HALF - 0.290, 0.660))):
        block(f'Entrance step {k}', p + 0.018, q - 0.018, 0.30, yy, max(FOOT, zz - 0.050 - k * 0.15), zz, M['iron'], C); block(f'Entrance nosing {k}', p + 0.03, q - 0.03, yy - 0.050, yy + 0.002, zz + 0.0005, zz + 0.008, M['nosing'], C)
    x = -3.630
    bar('Turnstile post', (x, 0.36, FLOOR), (x, 0.36, 1.880), 0.030, M['rail'], C); block('Turnstile head', x - 0.09, x + 0.09, 0.27, 0.45, 1.660, 1.860, M['iron'], C, bevel=0.03)
    for k in range(3): t = math.radians(120 * k + 20); bar(f'Turnstile arm {k}', (x, 0.42, 1.760), (x + 0.42 * math.cos(t) * 0.5, 0.60, 1.760 + 0.36 * math.sin(t)), 0.017, M['rail'], C)
    bar('Entrance rail', (p + 0.10, HALF - 0.09, 0.90), (p + 0.10, HALF - 0.09, 2.30), 0.018, M['rail'], C); bar('Entrance rail far', (q - 0.10, HALF - 0.09, 0.90), (q - 0.10, HALF - 0.09, 2.30), 0.018, M['rail'], C)


def inside(M, C):
    h = HALF - 0.035
    block('Lower floor', -4.09, 4.09, -h, 0.28, FLOOR - 0.06, FLOOR, M['floor'], C); block('Lower floor near', -3.20, 2.70, 0.281, h, FLOOR - 0.06, FLOOR, M['floor'], C)
    block('Upper floor', -4.09, 4.09, -h, h, DECK - 0.09, DECK, M['floor'], C)
    block('Bulkhead rear', -3.210, -3.170, -h, -0.42, FLOOR, 2.59, M['lining'], C); block('Bulkhead rear near', -3.210, -3.170, 0.42, h, FLOOR, 2.59, M['lining'], C)
    block('Bulkhead front', 2.66, 2.70, 0.42, h, FLOOR, 2.59, M['lining'], C); block('Cab back', 3.05, 3.09, -h, 0.05, FLOOR, 2.59, M['lining'], C)
    for sg, sn in SIDES:                                         # benches along the saloon, pairs of seats upstairs
        block(f'Bench {sn}', -3.10, 1.90, sg * 0.50, sg * (h - 0.01), 1.230, 1.300, M['seat'], C, bevel=0.02); block(f'Bench foot {sn}', -3.10, 1.90, sg * 0.56, sg * (h - 0.012), FLOOR, 1.229, M['lining'], C); block(f'Bench back {sn}', -3.10, 1.90, sg * (h - 0.07), sg * (h - 0.012), 1.301, 1.540, M['seat'], C, bevel=0.01)
    for k in range(9):
        x = -3.30 + 0.80 * k
        for sg, y0, y1 in ((1, 0.12, 0.90), (-1, 0.36, 0.90)):
            block(f'Seat {k} {sg}', x, x + 0.42, sg * y0, sg * y1, DECK + 0.38, DECK + 0.45, M['seat'], C, bevel=0.02); block(f'Seat back {k} {sg}', x - 0.06, x - 0.005, sg * y0, sg * y1, DECK + 0.45, DECK + 0.92, M['seat'], C, bevel=0.02, rot=(0, math.radians(-8), 0)); block(f'Seat leg {k} {sg}', x + 0.10, x + 0.30, sg * (y0 + 0.10), sg * (y0 + 0.13), DECK, DECK + 0.38, M['iron'], C)
    for k, x in enumerate((-2.12, -0.99, 0.145, 1.285)):
        for sg, sn in SIDES: bar(f'Pole {k} {sn}', (x, sg * 0.46, FLOOR), (x, sg * 0.46, 2.60), 0.017, M['pole'], C)
    for k, x in enumerate((-2.52, -0.12, 2.28)): bar(f'Upper pole {k}', (x, -0.33, DECK), (x, -0.33, 4.50), 0.017, M['pole'], C)
    for k in range(7):                                           # the stair at the back, on the offside
        block(f'Stair {k}', -3.24 - 0.13 * k, -3.37 - 0.13 * k, -h + 0.01, -0.44, FLOOR + 0.24 * k, FLOOR + 0.24 * (k + 1), M['lining'], C)
    block('Controller', 3.62, 3.90, -0.22, 0.10, FLOOR, 1.86, M['cabinet'], C, bevel=0.03); block('Cab desk', 3.86, 4.16, -0.78, -0.30, FLOOR, 1.70, M['cabinet'], C, bevel=0.02)
    lz = 1.93; bar('Controller handle', (3.76, -0.06, 1.86), (3.76, -0.06, lz), 0.014, M['bright'], C); bar('Controller lever', (3.76, -0.06, lz), (3.62, -0.18, lz), 0.013, M['bright'], C)
    for sg, sn in SIDES:                                         # the rail across the windows
        bar(f'Window rail {sn}', (-3.58, sg * (h - 0.02), 3.420), (3.62, sg * (h - 0.02), 3.420), 0.009, M['rail'], C, 8); bar(f'Saloon rail {sn}', (-2.65, sg * (h - 0.02), 1.700), (1.82, sg * (h - 0.02), 1.700), 0.009, M['rail'], C, 8)


def truck(M, C):
    """a four-wheel truck of the Peckham kind: bar frames outside the wheels, springs over the axle boxes."""
    y = GAUGE / 2
    for a, nm in ((WB / 2, 'F'), (-WB / 2, 'R')):
        bar(f'Axle {nm}', (a, -0.80, R), (a, 0.80, R), 0.060, M['iron'], C, 16)
        for sg, sn in SIDES:
            c = (a, sg * (y + 0.090), R)
            K.lathe([(0.0, -0.010), (0.110, -0.010), (0.130, -0.030), (0.300, -0.045), (0.330, -0.010), (R - 0.012, 0.0), (R, -0.012), (R, -0.085), (R + 0.026, -0.098), (R + 0.024, -0.118), (0.330, -0.125), (0.0, -0.125)], c, sg, M['wheel'], C, f'Wheel {nm} {sn}')
            block(f'Axle box {nm} {sn}', a - 0.130, a + 0.130, sg * 0.660, sg * 0.850, R - 0.130, R + 0.140, M['iron'], C, bevel=0.022); block(f'Axle box lid {nm} {sn}', a - 0.090, a + 0.090, sg * 0.848, sg * 0.872, R - 0.085, R + 0.075, M['iron'], C, bevel=0.010)
            for d in (-1, 1):
                block(f'Horn guide {nm} {sn} {d}', a + d * 0.135, a + d * 0.180, sg * 0.690, sg * 0.780, R - 0.190, R + 0.250, M['iron'], C, bevel=0.006)
                x = a + d * 0.330
                for j in range(5): K.tube([(x + 0.062 * math.cos(t), sg * 0.735 + 0.062 * math.sin(t), 0.470 + j * 0.040) for t in (2 * math.pi * i / 14 for i in range(15))], 0.012, M['iron'], C, f'Spring {nm} {sn} {d}{j}', 6)
                block(f'Spring seat {nm} {sn} {d}', x - 0.085, x + 0.085, sg * 0.660, sg * 0.810, 0.420, 0.452, M['iron'], C, bevel=0.005)
            for d in (-1, 1): block(f'Brake shoe {nm} {sn} {d}', a + d * (R + 0.020), a + d * (R + 0.090), sg * 0.520, sg * 0.625, 0.300, 0.540, M['iron'], C, bevel=0.015)
    for sg, sn in SIDES:
        block(f'Truck top bar {sn}', -2.150, 2.150, sg * 0.700, sg * 0.770, 0.665, 0.735, M['iron'], C, bevel=0.008); block(f'Truck low bar {sn}', -1.100, 1.100, sg * 0.702, sg * 0.768, 0.215, 0.275, M['iron'], C, bevel=0.006)
        for d in (-1, 1): bar(f'Truss {sn} {d}', (d * 1.090, sg * 0.735, 0.245), (d * 1.60, sg * 0.735, 0.440), 0.022, M['iron'], C); bar(f'End hanger {sn} {d}', (d * 1.64, sg * 0.735, 0.440), (d * 2.12, sg * 0.735, 0.690), 0.022, M['iron'], C)
        for k, x in enumerate((-0.72, 0.0, 0.72)): block(f'Truck post {k} {sn}', x - 0.028, x + 0.028, sg * 0.704, sg * 0.766, 0.270, 0.670, M['iron'], C)
        block(f'Equipment box {sn}', -0.630, 0.630, sg * 0.560, sg * 0.840, 0.320, 0.650, M['iron'], C, bevel=0.015)
        for k, x in enumerate((-0.32, 0.32)): block(f'Equipment lid {k} {sn}', x - 0.27, x + 0.27, sg * 0.838, sg * 0.852, 0.360, 0.610, M['iron'], C, bevel=0.005)
    for nm, x in (('F', 0.72), ('R', -0.72)): bar(f'Motor {nm}', (x, -0.36, 0.420), (x, 0.36, 0.420), 0.235, M['iron'], C, 20)
    block('Underframe', -4.10, 4.10, -0.86, 0.24, 0.760, 0.800, M['dark'], C)


def roof(s, M, C):
    top = lambda x, y: s.hit(x, y, 'top', 1).z
    # the resistor box in the middle of the front half, louvred, on its feet
    a, b = 1.050, 2.450
    block('Resistor box', a, b, -0.420, 0.420, 4.640, BOX - 0.022, M['roof'], C, bevel=0.012); block('Resistor lid', a - 0.025, b + 0.025, -0.445, 0.445, BOX - 0.021, BOX, M['roof'], C, bevel=0.008)
    for sg in (1, -1):
        for k in range(12): x = a + 0.09 + k * (b - a - 0.18) / 11; block(f'Louvre {k} {sg}', x - 0.030, x + 0.030, sg * 0.4195, sg * 0.427, 4.690, 4.820, M['dark'], C)
        for x in (a + 0.12, b - 0.12): block(f'Resistor foot {x:.2f} {sg}', x - 0.03, x + 0.03, sg * 0.34, sg * 0.40, 4.500, 4.645, M['iron'], C)
    # hatches and a junction box
    for k, (x, y, w, d) in enumerate(((3.10, 0.0, 0.62, 0.62), (-3.05, 0.22, 0.70, 0.60))): block(f'Roof hatch {k}', x - w / 2, x + w / 2, y - d / 2, y + d / 2, top(x, y) - 0.03, top(x, y) + 0.040, M['roof'], C, bevel=0.010)
    block('Junction box', -2.44, -2.22, -0.38, -0.16, 4.52, 4.640, M['roof'], C, bevel=0.012)
    # the trolley: plank, turntable, springs, the pole trailing to the wire
    block('Trolley plank', -0.560, 0.560, -0.230, 0.230, 4.560, 4.605, M['iron'], C, bevel=0.008)
    for x in (-0.42, 0.42): block(f'Trolley bearer {x}', x - 0.04, x + 0.04, -0.30, 0.30, 4.520, 4.562, M['iron'], C)
    lz = 4.800
    K.solid('Trolley turntable', (0.30, 0.26, 0.10), (0, 0, 4.650), M['iron'], C, bevel=0.03); bar('Trolley mast', (0, 0, 4.66), (0, 0, lz), 0.060, M['iron'], C, 20)
    foot, tip = Vector((0.120, 0, lz)), Vector((-4.720, 0, 5.800)); d = (tip - foot).normalized()
    block('Trolley fork', -0.10, 0.20, -0.095, 0.095, lz - 0.055, lz + 0.055, M['iron'], C, bevel=0.02)
    for sg in (1, -1): bar(f'Trolley spring {sg}', (0.42, sg * 0.080, lz - 0.03), tuple(foot + d * 0.62 + Vector((0, sg * 0.055, -0.02))), 0.034, M['iron'], C, 12)
    block('Spring yoke', 0.40, 0.46, -0.13, 0.13, lz - 0.075, lz + 0.015, M['iron'], C, bevel=0.012)
    bar('Trolley pole', foot, tip, 0.032, M['iron'], C, 14, 0.019)
    K.solid('Trolley head', (0.19, 0.055, 0.085), tip + Vector((-0.03, 0, 0.035)), M['brass'], C, bevel=0.014)
    K.lathe([(0, 0.020), (0.058, 0.020), (0.046, 0.0), (0.058, -0.020), (0, -0.020)], tuple(tip + Vector((-0.05, 0, 0.070))), 1, M['brass'], C, 'Trolley wheel', 24)


def build(livery, C):
    LV = LIVERIES[livery]
    more = dict(frame=dict(name='Window frame', color=(0.62, 0.62, 0.60), rough=0.45), roof=dict(name='Roof metal', color=(0.36, 0.37, 0.38), rough=0.55, metal=0.25), iron=dict(name='Iron', color=(0.055, 0.056, 0.060), rough=0.6),
                door=dict(name='Door leaf', color=(0.44, 0.45, 0.46), rough=0.4, metal=0.5), floor=dict(name='Floor', color=(0.13, 0.12, 0.11), rough=0.8), seat=dict(name='Seat', color=(0.22, 0.22, 0.225), rough=0.6), rail=dict(name='Hand rail', color=(0.62, 0.63, 0.64), rough=0.25, metal=0.8),
                pole=dict(name='Grab pole', color=(0.50, 0.50, 0.49), rough=0.4), nosing=dict(name='Step edge', color=(0.55, 0.55, 0.52), rough=0.6), cabinet=dict(name='Cab equipment', color=(0.26, 0.28, 0.30), rough=0.5), brass=dict(name='Brass', color=(0.42, 0.33, 0.18), rough=0.35, metal=0.8),
                blind=dict(name='Blind', color=(0.018, 0.018, 0.020), rough=0.35), wheel=dict(name='Tram wheel', color=(0.12, 0.12, 0.125), rough=0.45, metal=0.5))
    more.update(LV.get('materials', {}))
    M = P.materials(LV['paint'], **more)
    s = shell(M, C, LV); ends(s, M, C, LV); doors(s, M, C); inside(M, C); truck(M, C); roof(s, M, C)
    return C


def views(length, height):
    v = {n: (d, 15.4, (-0.20, 0, 2.95), (1600, 640)) for n, d in (('nearside', (0, 1, 0)), ('offside', (0, -1, 0)))}
    v.update({n: (d, 7.70, (0, 0, 2.95), (800, 640)) for n, d in (('front', (1, 0, 0)), ('rear', (-1, 0, 0)))}); v['top'] = ((0, 0, 1), 11.0, (-0.20, 0, 1.0), (1600, 640))
    for n, x, y in (('a_front_near', 1, 0.85), ('a_front_off', 1, -0.85), ('a_rear_near', -1, 0.85), ('a_rear_off', -1, -0.85)): v[n] = ((x, y, 0.42), 22.5, (-0.20, 0, 2.72), (1600, 1000), 62)
    return v


P.views = views
if __name__ == '__main__':
    P.run(HERE, 'tram', build, L, 5.850)
