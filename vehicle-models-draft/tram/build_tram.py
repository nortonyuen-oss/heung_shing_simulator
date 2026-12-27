"""Hong Kong Tramways double-deck tram (the 1949 body as rebuilt from 1987), true to scale.
python build_tram.py [--livery grey] [--samples N] [--only name,name] [--no-render] [--no-save]
Published: length 8,890, width 1,981, roof 4,572, over the resistor box 4,877, wheelbase 2,591, gauge 1,067 mm (README.md has the sources).
Everything else is measured from four photographs of trams 31, 32, 110 and 148 solved together against those: most points within 2 cm.
X 0 is the middle of the tram; it has a doorway at each corner; the trolley pole trails.
"""
import math, os, sys
import bpy
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'kit'))
import vehicle_kit as K, car_parts as P
from mathutils import Matrix
from vehicle_kit import Vector, bmesh, box, patch, ribbon, rounded
from car_parts import SIDES, cut, ring

L, HALF, ROOF, BOX = 8.890, 0.9905, 4.572, 4.877
WB, GAUGE, R = 2.591, 1.067, 0.400
END, CORNER, BOW = 4.239, 0.085, 0.145                          # where the end's corner begins, its radius, how far the end bows
EAVE, FOOT, RAISED = 4.445, 0.325, 0.575
UP, LOW = (3.470, 4.330), (1.695, 2.570)                        # sill and head along the sides: upper deck, saloon
UP_END, LOW_END = (3.540, 4.235), (1.690, 2.500)                # and at the ends
UP_BAR, LOW_BAR = 4.137, 2.305                                  # the bar under the vents
FLOOR, DECK, SILL = 0.840, 2.690, 1.680
BAYS = [-4.095, -3.465, -2.880, -1.880, -0.870, 0.180, 1.210, 2.255, 3.290, 4.115]   # the upper deck's window posts
SALOON = [-1.585, -0.880, 0.180, 1.210, 1.970]
DOOR_R, DOOR_F, DOOR_Z = (-3.760, -2.980), (3.370, 4.100), (0.430, 2.535)
GREY = dict(paint=dict(color=(0.42, 0.43, 0.44), rough=0.34, coat=0.22), number=None)
LIVERIES = {'grey': GREY}
# the painted trams: art/<livery>.png holds the four sides flat, 200 px a metre (made by art/make_art.py from the game's own first pictures)
WORN = dict(frame=dict(name='Window frame', color=(0.76, 0.66, 0.47), rough=0.45), roof=dict(name='Roof metal', color=(0.30, 0.29, 0.285), rough=0.6, metal=0.2), seat=dict(name='Seat', color=(0.105, 0.040, 0.022), rough=0.55),
            pole=dict(name='Grab pole', color=(0.62, 0.40, 0.03), rough=0.4), floor=dict(name='Floor', color=(0.060, 0.045, 0.035), rough=0.8), lining=dict(name='Lining', color=(0.11, 0.075, 0.050), rough=0.8))
LIVERIES['hss'] = dict(paint=dict(color=(0.010, 0.060, 0.085), rough=0.34, coat=0.22), art='hss', materials=WORN)
LIVERIES['lan'] = dict(paint=dict(color=(0.75, 0.08, 0.40), rough=0.34, coat=0.22), art='lan', wrap=True, saloon={1: SALOON[2:], -1: SALOON[:3]}, materials=WORN)
ATLAS, PX = (2200, 1960), 200


def dress(M, C, name):
    """the flat art on everything painted, laid straight on from the side each face looks to."""
    for key in ('paint', 'leaf', 'blind') + (('wrap',) if LIVERIES[name].get('wrap') else ()):
        img = bpy.data.images.load(os.path.join(HERE, 'art', name + ('_vinyl.png' if key == 'wrap' else '.png')), check_existing=True); m = M[key]; t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = img; img.packed_file or img.pack(); p = m.node_tree.nodes['Principled BSDF']; m.node_tree.links.new(t.outputs['Color'], p.inputs['Base Color'])
        if key == 'wrap': m.node_tree.links.new(t.outputs['Alpha'], p.inputs['Alpha'])
        for o in C.objects:
            if o.type != 'MESH' or m.name not in o.data.materials: continue
            me = o.data; uv = (me.uv_layers.active or me.uv_layers.new(name='Art')).data
            for f in me.polygons:
                n = f.normal; end = abs(n.x) > abs(n.y) if max(abs(n.x), abs(n.y)) > 0.3 else abs(f.center.x) > END
                if key == 'leaf': end = False
                for li in f.loop_indices:
                    x, y, z = me.vertices[me.loops[li].vertex_index].co; sg = (1 if n.x > 0 else -1) if end else (1 if f.center.y > 0 else -1)
                    if end: u, v = min(1.99, max(0.01, 1 + sg * y)) * PX + 1790, (4.45 - z) * PX + (0 if sg == 1 else 910)
                    else: u, v = min(8.88, max(0.01, 4.445 - sg * x)) * PX, (4.45 - z) * PX + (0 if sg == 1 else 910)
                    if key == 'blind': u, v = 20 + (sg * y + 0.34) * 340 / 0.68, (2.975 - z) * 102 / 0.205 + 1840
                    uv[li].uv = (u / ATLAS[0], 1 - v / ATLAS[1]) if key != 'wrap' else ((u - 460) / 850, 1 - (v % 910 - 340) / 240)


def block(name, x0, x1, y0, y1, z0, z1, mat, C, bevel=0.0, **k):
    return K.solid(name, (abs(x1 - x0), abs(y1 - y0), abs(z1 - z0)), ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), mat, C, bevel=bevel, **k)


def bar(name, a, b, r, mat, C, sides=10, r2=None):
    a, b = Vector(a), Vector(b); bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=sides, radius1=r, radius2=r if r2 is None else r2, depth=(b - a).length, matrix=Matrix.Translation((a + b) / 2) @ (b - a).to_track_quat('Z', 'Y').to_matrix().to_4x4())
    K.finish(bm, name, mat, C).data.set_sharp_from_angle(angle=math.radians(50))


def body_plan(inset=0.0):
    return K.plan(END - inset, -END + inset, lambda x: HALF - 0.004 - inset, CORNER, CORNER, BOW, BOW)


def windows(s, bm, M, C, view, sg, posts, z, nm, vent=None, radius=0.045, post=0.075, edge=0.045, outer=0.090):
    """a run of windows in one frame: posts gives the frame's outer edges and the posts between; vent: the transom's height."""
    z0, z1 = z
    band = box(posts[0], z0 - edge, posts[-1], z1 + edge, outer)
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
    zs = [FOOT, 0.40, 0.50, 0.60, 0.74, 0.90, 1.10, 1.30, 1.50, 1.70, 1.90, 2.10, 2.30, 2.50, 2.70, 2.90, 3.10, 3.30, 3.50, 3.70, 3.90, 4.10, 4.24, 4.33]
    rows = [[(x, y, z) for x, y in body_plan()] for z in zs]
    r = 0.050                                                    # the eaves rounded over
    rows += [[(x, y, EAVE - r + r * math.sin(a)) for x, y in body_plan(r * (1 - math.cos(a)))] for a in (math.pi / 2 * k / 6 for k in range(1, 7))]
    s = K.loft(rows, lambda x, y, yi: (ROOF - EAVE) * (1 - (y / max(0.05, yi)) ** 2) * P.smooth(0.0, 0.75, yi) * P.smooth(0.0, 0.85, END + 0.10 - abs(x)), across=28)
    bm = s.bm.copy()
    # the skirt is lifted over the truck
    for sg in (1, -1): cut(bm, [(-2.090, 0.30), (2.010, 0.30), (1.470, RAISED), (-1.650, RAISED)], 'side', sg)
    for sg, sn in SIDES:
        windows(s, bm, M, C, 'side', sg, BAYS, UP, f'Upper {sn}', vent=UP_BAR); windows(s, bm, M, C, 'side', sg, LV['saloon'][sg] if LV.get('wrap') else SALOON, LOW, f'Saloon {sn}', vent=LOW_BAR)
        windows(s, bm, M, C, 'side', sg, [-4.125, -3.800], (1.720, 2.500), f'Platform side {sn}', edge=0.026, outer=0.070)
        for a, b in (DOOR_R, DOOR_F): cut(bm, rounded(box(a, DOOR_Z[0], b, DOOR_Z[1]), [0, 0, 0.09, 0.09]), 'side', sg)
    for sg, nm in ((1, 'front'), (-1, 'rear')):
        for k, (a, b) in enumerate(((-0.865, -0.500), (-0.395, 0.395), (0.500, 0.865))): windows(s, bm, M, C, 'end', sg, [a - 0.026, b + 0.026], UP_END, f'Upper {nm} {k}', edge=0.026, radius=0.075, outer=0.100)
        for k, (a, b) in enumerate(((-0.873, -0.348), (-0.270, 0.270), (0.348, 0.873))): windows(s, bm, M, C, 'end', sg, [a - 0.026, b + 0.026], LOW_END, f'Lower {nm} {k}', edge=0.026, radius=0.075, outer=0.100)
    # the roof is bare metal inside the eaves' curve
    roof = lambda f: f.calc_center_median().z > EAVE - 0.012 and f.normal.z > 0.80
    top = bm.copy(); bmesh.ops.delete(top, geom=[f for f in top.faces if not roof(f)], context='FACES'); K.finish(top, 'Roof', M['roof'], C, s)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if roof(f)], context='FACES')
    P.lining(bm, s, M['lining'], C)
    K.finish(bm, 'Body', M['paint'], C, s)
    # mouldings: between the decks, at the saloon's sill, over the skirt; the gutter
    gap = [(DOOR_R[1] + 0.03, DOOR_F[0] - 0.03)]
    for sg, sn in SIDES:
        for k, (z, w, runs) in enumerate(((2.635, 0.030, [(-4.15, 4.15)]), (1.607, 0.022, gap), (0.640, 0.016, gap))):
            for j, (a, b) in enumerate(runs): ribbon(s, [(a, z), (b, z)], 'side', sg, w, M['paint'], C, f'Moulding {k}{j} {sn}', lift=(0.003 if LV.get('wrap') else 0.010) if k == 0 else 0.006, step=0.2)
        ribbon(s, [(-4.15, 4.405), (4.15, 4.405)], 'side', sg, 0.022, M['paint'], C, f'Gutter {sn}', lift=0.014, step=0.2)
        for k, x in enumerate([] if LV.get('art') else BAYS[2:8]):                                                                             # panel joints
            ribbon(s, [(x, 2.69), (x, 3.40)], 'side', sg, 0.006, M['cup'], C, f'Panel joint {k} {sn}', lift=0.001); ribbon(s, [(x, 0.665), (x, 1.58)], 'side', sg, 0.006, M['cup'], C, f'Low joint {k} {sn}', lift=0.001)
        for x0, x1 in (DOOR_R, DOOR_F): ribbon(s, [(x0 - 0.03, 2.592), (x1 + (0.03 if x1 < 4 else 0.04), 2.592)], 'side', sg, 0.026, M['paint'], C, f'Door drip {x0} {sn}', lift=0.030)
    for sg, nm in ((1, 'front'), (-1, 'rear')):
        ribbon(s, [(-0.90, 2.635), (0.90, 2.635)], 'end', sg, 0.030, M['paint'], C, f'Moulding {nm}', lift=0.010); ribbon(s, [(-0.90, 4.405), (0.90, 4.405)], 'end', sg, 0.022, M['paint'], C, f'Gutter {nm}', lift=0.014)
    for k, x in enumerate((-3.45, -2.10, -0.95, 0.95, 2.10, 3.45)):                                                 # roof sheets
        ribbon(s, [(x, -0.86), (x, 0.86)], 'top', 1, 0.022, M['roof'], C, f'Roof joint {k}', lift=0.005)
    return s


def ends(s, M, C, LV):
    for sg, nm in ((1, 'front'), (-1, 'rear')):
        blind = box(-0.340, 2.770, 0.340, 2.975, 0.020)
        patch(s, box(-0.382, 2.730, 0.382, 3.015, 0.040), 'end', sg, M['black'], C, f'Blind box {nm}', lift=0.022, edge=0.030); patch(s, blind, 'end', sg, M['blind'], C, f'Blind {nm}', lift=0.024)
        def lamp(name, y, z, rr, mat):
            q = s.hit(y, z, 'end', sg); n = s.normal(q)
            bar(f'{name} base {nm}', q - n * 0.01, q + n * 0.012, rr + 0.009, M['black'], C, 24); K.finish(dome(q + n * 0.010, n, rr, 0.020), name if 'Tail lamp' in name else f'{name} {nm}', M[mat], C)
        for y in (0.858, -0.858):
            w = '1' if y > 0 else '-1'
            lamp(f'Side lamp {w}', y, 0.957, 0.034, 'lens'); lamp(f'Tail lamp {w}' if sg == -1 else f'Red lamp {w}', y, 0.846, 0.036, 'tail'); lamp(f'Turn lamp {w}', y * 0.878, 0.846, 0.036, 'amber')
        for k, z in enumerate((1.462, 1.360)): lamp(f'Upper red lamp {k}', -0.868 * sg, z, 0.038, 'tail')            # (a pair, on one side only)
        # the bumper: a deep black apron round the end
        line = [(x * sg, y * sg) for x, y in body_plan() if x > END - 0.17]; line = [(x, -y) for x, y in line[:0:-1]] + line
        K.sweep([Vector((x, y, 0.500)) for x, y in line], [(-0.02, -0.205), (0.062, -0.205), (0.074, -0.193), (0.074, 0.195), (0.060, 0.212), (-0.02, 0.212)], M['iron'], C, f'Bumper {nm}', smooth=False, depth=lambda o: 0.14 + 0.86 * abs(o.x) ** 1.5)
        block(f'Coupling pocket {nm}', sg * 4.390, sg * 4.440, -0.090, 0.090, 0.545, 0.595, M['dark'], C, bevel=0.006)
        for y in (0.62, -0.62): block(f'Bumper slot {nm} {y}', sg * 4.300, sg * 4.385, y - 0.10, y + 0.10, 0.395, 0.445, M['dark'], C, bevel=0.006)
        block(f'Lifeguard {nm}', sg * 3.60, sg * 3.64, -0.80, 0.80, 0.110, 0.460, M['iron'], C, bevel=0.01)
    for sg, sn in SIDES:                                         # a round mirror on an arm at each front corner
        m = Vector((4.300, sg * 1.130, 2.220))
        K.tube([Vector((4.130, sg * 0.975, 2.300)), Vector((4.170, sg * 1.080, 2.360)), Vector((4.270, sg * 1.130, 2.345)), m], 0.010, M['black'], C, f'Mirror arm {sn}', 8)
        P.egg(f'Mirror {sn}', (0.060, 0.170, 0.210), m, M['black'], C, square=2.3); P.egg(f'Mirror glass {sn}', (0.014, 0.145, 0.185), m - Vector((0.026, 0, 0)), M['mirror_glass'], C, square=2.3)
    # one big headlamp low in the middle of the dash
    q = s.hit(0, 1.002, 'end', 1)
    lathe_x([(0.0, 0.0), (0.140, 0.0), (0.150, 0.030), (0.152, 0.075), (0.140, 0.092), (0.122, 0.088)], q, M['bright'], C, 'Headlamp shell'); lathe_x([(0.0, 0.050), (0.060, 0.056), (0.122, 0.084)], q, M['reflector'], C, 'Headlamp bowl'); lathe_x([(0.0, 0.112), (0.070, 0.104), (0.124, 0.086)], q, M['headlens'], C, 'Head lens')
    P.wiper(s, 0.210, 0.02, 2.120, 2.440, M, C, 0, base=(-0.03, 2.500))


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
    """two leaves of half height in each doorway, open above; the jambs and the sill."""
    z0, z1 = DOOR_Z
    for nm, (a, b), split_ in (('Rear', DOOR_R, 0.50), ('Front', DOOR_F, 0.72)):
        for sg, sn in SIDES:
            y = HALF - 0.030; m = a + (b - a) * split_
            for k, (x0, x1) in enumerate(((a + 0.014, m - 0.004), (m + 0.004, b - 0.014))):
                block(f'{nm} door {k} {sn}', x0, x1, sg * (y - 0.026), sg * y, z0 + 0.020, SILL, M['leaf'], C, bevel=0.005); block(f'{nm} door cap {k} {sn}', x0, x1, sg * (y - 0.034), sg * (y + 0.004), SILL + 0.0005, SILL + 0.022, M['leaf'], C, bevel=0.005)
            for j, x in enumerate((a, b)): block(f'{nm} jamb {j} {sn}', x - 0.012, x + 0.012, sg * (HALF - 0.080), sg * (HALF - 0.005), z0, z1 - 0.09, M['paint'], C)
            block(f'{nm} sill {sn}', a + 0.013, b - 0.013, sg * (HALF - 0.120), sg * (HALF + 0.004), z0 - 0.030, z0 + 0.012, M['iron'], C, bevel=0.004)
            bar(f'{nm} rail {sn}', ((a + 0.06) if nm == 'Front' else (b - 0.06), sg * (HALF - 0.10), 1.10), ((a + 0.06) if nm == 'Front' else (b - 0.06), sg * (HALF - 0.10), 2.50), 0.016, M['rail'], C)
    x = -3.300
    bar('Turnstile post', (x, 0.36, 0.52), (x, 0.36, 1.880), 0.030, M['rail'], C); block('Turnstile head', x - 0.09, x + 0.09, 0.27, 0.45, 1.660, 1.860, M['iron'], C, bevel=0.03)
    for k in range(3): t = math.radians(120 * k + 20); bar(f'Turnstile arm {k}', (x, 0.42, 1.760), (x + 0.21 * math.cos(t), 0.60, 1.760 + 0.36 * math.sin(t)), 0.017, M['rail'], C)


def inside(M, C):
    h = HALF - 0.035
    block('Lower floor', -2.930, 3.300, -h, h, FLOOR - 0.06, FLOOR, M['floor'], C); block('Platform', -4.09, -2.931, -h, h, 0.460, 0.520, M['floor'], C); block('Cab floor', 3.301, 4.09, -h, h, 0.460, 0.520, M['floor'], C)
    block('Upper floor', -4.09, 4.09, -h, h, DECK - 0.09, DECK, M['floor'], C)
    for sg, sn in SIDES: block(f'Bulkhead rear {sn}', -2.940, -2.900, sg * 0.42, sg * h, 0.52, 2.56, M['lining'], C); block(f'Bulkhead front {sn}', 3.290, 3.330, sg * 0.30, sg * h, 0.52, 2.56, M['lining'], C)
    for sg, sn in SIDES:                                         # benches along the saloon, pairs of seats upstairs
        block(f'Bench {sn}', -1.70, 2.05, sg * 0.50, sg * (h - 0.01), 1.230, 1.300, M['seat'], C, bevel=0.02); block(f'Bench foot {sn}', -1.70, 2.05, sg * 0.56, sg * (h - 0.012), FLOOR, 1.229, M['lining'], C); block(f'Bench back {sn}', -1.70, 2.05, sg * (h - 0.07), sg * (h - 0.012), 1.301, 1.700, M['seat'], C, bevel=0.01)
    for k in range(9):
        x = -3.30 + 0.80 * k
        for sg, y0, y1 in ((1, 0.12, 0.90), (-1, 0.36, 0.90)):
            block(f'Seat {k} {sg}', x, x + 0.42, sg * y0, sg * y1, DECK + 0.38, DECK + 0.45, M['seat'], C, bevel=0.02); block(f'Seat back {k} {sg}', x - 0.06, x - 0.005, sg * y0, sg * y1, DECK + 0.45, DECK + 0.92, M['seat'], C, bevel=0.02, rot=(0, math.radians(-8), 0)); block(f'Seat leg {k} {sg}', x + 0.10, x + 0.30, sg * (y0 + 0.10), sg * (y0 + 0.13), DECK, DECK + 0.38, M['iron'], C)
    for k, x in enumerate((-1.30, -0.35, 0.70, 1.62)):
        for sg, sn in SIDES: bar(f'Pole {k} {sn}', (x, sg * 0.46, FLOOR), (x, sg * 0.46, 2.60), 0.017, M['pole'], C)
    for k, x in enumerate((-2.52, -0.12, 2.28)): bar(f'Upper pole {k}', (x, -0.33, DECK), (x, -0.33, 4.50), 0.017, M['pole'], C)
    for k in range(7):                                           # the stairs, behind the blank panels
        block(f'Rear stair {k}', -2.88 + 0.16 * k, -2.72 + 0.16 * k, -h + 0.01, -0.44, FLOOR + 0.24 * k, FLOOR + 0.24 * (k + 1), M['lining'], C); block(f'Front stair {k}', 3.27 - 0.16 * k, 3.11 - 0.16 * k, 0.44, h - 0.01, FLOOR + 0.24 * k, FLOOR + 0.24 * (k + 1), M['lining'], C)
    block('Controller', 3.72, 3.98, -0.22, 0.10, 0.52, 1.70, M['cabinet'], C, bevel=0.03); block('Cab desk', 3.98, 4.12, -0.26, 0.26, 0.52, 1.66, M['cabinet'], C, bevel=0.02)
    lz = 1.79; bar('Controller handle', (3.85, -0.06, 1.70), (3.85, -0.06, lz), 0.014, M['bright'], C); bar('Controller lever', (3.85, -0.06, lz), (3.70, -0.18, lz), 0.013, M['bright'], C)
    for sg, sn in SIDES:                                         # the rail across the windows
        bar(f'Window rail {sn}', (-4.05, sg * (h - 0.02), 3.620), (4.07, sg * (h - 0.02), 3.620), 0.009, M['rail'], C, 8); bar(f'Saloon rail {sn}', (-1.54, sg * (h - 0.02), 1.880), (1.92, sg * (h - 0.02), 1.880), 0.009, M['rail'], C, 8)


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
    block('Underframe', -2.89, 3.28, -0.90, 0.90, 0.760, 0.798, M['dark'], C)


def roof(s, M, C):
    top = lambda x, y: s.hit(x, y, 'top', 1).z
    # the resistor box over the front: ribbed sides, every face leaning in, a plain plate to the front for the fleet number
    base, top_ = [(3.010, 0.500), (4.090, 0.500)], [(3.170, 0.430), (3.850, 0.430)]; za, zb = 4.565, BOX
    bm = bmesh.new(); lo, hi = [[bm.verts.new((x, y, z)) for x, y in ((q[0][0], q[0][1]), (q[1][0], q[1][1]), (q[1][0], -q[1][1]), (q[0][0], -q[0][1]))] for q, z in ((base, za), (top_, zb))]
    bm.faces.new(lo); bm.faces.new(hi)
    for k in range(4): bm.faces.new((lo[k], lo[(k + 1) % 4], hi[(k + 1) % 4], hi[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); K.finish(bm, 'Resistor box', M['louvre'], C, smooth=False)
    mix = lambda a, b, t: a + (b - a) * t
    for sg in (1, -1):
        for k in range(15): t = (k + 0.5) / 15; bar(f'Resistor rib {k} {sg}', (mix(3.030, 4.070, t), sg * 0.502, za), (mix(3.185, 3.835, t), sg * 0.432, zb), 0.012, M['resistor'], C, 6)
    for k in range(9): y = -0.40 + 0.10 * k; bar(f'Resistor rib rear {k}', (3.008, y * 1.12, za), (3.168, y, zb), 0.012, M['resistor'], C, 6)
    K.solid('Resistor lid', (0.71, 0.89, 0.016), (3.510, 0, zb + 0.004), M['resistor'], C, bevel=0.006)
    slope = math.atan2(0.240, zb - za); K.solid('Number plate', (0.014, 0.960, math.hypot(0.240, zb - za) + 0.01), (3.978, 0, (za + zb) / 2), M['number_plate'], C, bevel=0.005, rot=(0, -slope, 0))
    for sg in (1, -1):
        for x in (3.15, 3.85): block(f'Resistor foot {x:.2f} {sg}', x - 0.03, x + 0.03, sg * 0.34, sg * 0.40, 4.480, 4.570, M['iron'], C)
    # hatches and a junction box
    for k, (x, y, w, d) in enumerate(((1.75, 0.0, 0.60, 0.60), (-3.05, 0.22, 0.70, 0.60))): block(f'Roof hatch {k}', x - w / 2, x + w / 2, y - d / 2, y + d / 2, top(x, y) - 0.03, top(x, y) + 0.040, M['roof'], C, bevel=0.010)
    block('Junction box', -2.44, -2.22, -0.38, -0.16, 4.52, 4.640, M['roof'], C, bevel=0.012)
    # the trolley: plank, turntable, springs, the pole trailing to the wire
    block('Trolley plank', -1.220, -0.100, -0.230, 0.230, 4.560, 4.605, M['iron'], C, bevel=0.008)
    for x in (-1.08, -0.24): block(f'Trolley bearer {x}', x - 0.04, x + 0.04, -0.30, 0.30, 4.520, 4.562, M['iron'], C)
    lz = 4.800
    K.solid('Trolley turntable', (0.30, 0.26, 0.10), (-0.66, 0, 4.650), M['iron'], C, bevel=0.03); bar('Trolley mast', (-0.66, 0, 4.66), (-0.66, 0, lz), 0.060, M['iron'], C, 20)
    foot, tip = Vector((-0.540, 0, lz)), Vector((-4.900, 0, 5.850)); d = (tip - foot).normalized()
    block('Trolley fork', -0.76, -0.46, -0.095, 0.095, lz - 0.055, lz + 0.055, M['iron'], C, bevel=0.02)
    for sg in (1, -1): bar(f'Trolley spring {sg}', (-0.24, sg * 0.080, lz - 0.03), tuple(foot + d * 0.62 + Vector((0, sg * 0.055, -0.02))), 0.034, M['iron'], C, 12)
    block('Spring yoke', -0.26, -0.20, -0.13, 0.13, lz - 0.075, lz + 0.015, M['iron'], C, bevel=0.012)
    bar('Trolley pole', foot, tip, 0.032, M['iron'], C, 14, 0.019)
    K.solid('Trolley head', (0.19, 0.055, 0.085), tip + Vector((-0.03, 0, 0.035)), M['brass'], C, bevel=0.014)
    K.lathe([(0, 0.020), (0.058, 0.020), (0.046, 0.0), (0.058, -0.020), (0, -0.020)], tuple(tip + Vector((-0.05, 0, 0.070))), 1, M['brass'], C, 'Trolley wheel', 24)


def build(livery, C):
    LV = LIVERIES[livery]
    more = dict(frame=dict(name='Window frame', color=(0.62, 0.62, 0.60), rough=0.45), roof=dict(name='Roof metal', color=(0.36, 0.37, 0.38), rough=0.55, metal=0.25), iron=dict(name='Iron', color=(0.055, 0.056, 0.060), rough=0.6),
                leaf=dict(name='Door leaf', color=(0.36, 0.37, 0.38), rough=0.4), louvre=dict(name='Louvre', color=(0.05, 0.05, 0.055), rough=0.7), resistor=dict(name='Resistor box', color=(0.42, 0.42, 0.41), rough=0.5, metal=0.3), number_plate=dict(name='Number plate', color=(0.55, 0.56, 0.57), rough=0.45), floor=dict(name='Floor', color=(0.13, 0.12, 0.11), rough=0.8), seat=dict(name='Seat', color=(0.22, 0.22, 0.225), rough=0.6), rail=dict(name='Hand rail', color=(0.62, 0.63, 0.64), rough=0.25, metal=0.8),
                pole=dict(name='Grab pole', color=(0.50, 0.50, 0.49), rough=0.4), cabinet=dict(name='Cab equipment', color=(0.26, 0.28, 0.30), rough=0.5), brass=dict(name='Brass', color=(0.42, 0.33, 0.18), rough=0.35, metal=0.8),
                blind=dict(name='Blind', color=(0.018, 0.018, 0.020), rough=0.35), wheel=dict(name='Tram wheel', color=(0.12, 0.12, 0.125), rough=0.45, metal=0.5))
    more['wrap'] = dict(name='Paint vinyl', color=(0.5, 0.5, 0.5), rough=0.4)
    more.update(LV.get('materials', {}))
    M = P.materials(LV['paint'], **more)
    s = shell(M, C, LV); ends(s, M, C, LV); doors(s, M, C); inside(M, C); truck(M, C); roof(s, M, C)
    if LV.get('wrap'):                                           # vinyl over the saloon's windows, as on the first picture; the two bays wholly behind the portrait are not modelled
        for sg, sn in SIDES: patch(s, box(LV['saloon'][sg][0] - 0.02, LOW[0] - 0.05, LV['saloon'][sg][-1] + 0.02, LOW[1] + 0.05), 'side', sg, M['wrap'], C, f'Window vinyl {sn}', lift=0.0085)
    if LV.get('art'): dress(M, C, LV['art'])
    return C


def views(length, height):
    v = {n: (d, 15.4, (-0.20, 0, 2.95), (1600, 640)) for n, d in (('nearside', (0, 1, 0)), ('offside', (0, -1, 0)))}
    v.update({n: (d, 7.70, (0, 0, 2.95), (800, 640)) for n, d in (('front', (1, 0, 0)), ('rear', (-1, 0, 0)))}); v['top'] = ((0, 0, 1), 11.0, (-0.20, 0, 1.0), (1600, 640))
    for n, x, y in (('a_front_near', 1, 0.85), ('a_front_off', 1, -0.85), ('a_rear_near', -1, 0.85), ('a_rear_off', -1, -0.85)): v[n] = ((x, y, 0.42), 22.5, (-0.20, 0, 2.72), (1600, 1000), 62)
    return v


P.views = views
if __name__ == '__main__':
    P.run(HERE, 'tram', build, L, 5.850)
