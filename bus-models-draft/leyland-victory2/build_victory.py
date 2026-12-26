"""Leyland Victory II, Alexander CB body (KMB, CMB, NLB; 1978 - 81) in Blender, the hard-surface vehicle way, a step at a time:

1. blueprint   - the four views (make_blueprint.py) as reference images at true size, the sizes locked;
2. blockout    - the body as one box and the wheels as cylinders: proportions only;
3. loop cuts   - the body's section swept along the bus with a cut at every window pillar and band,
   + extrude     the windows and doors inset and pushed in, the wheel arches cut, one wheel made and copied;
4. bevel       - the front and rear corners and the roof's edge rounded, every hard edge bevelled,
   + smooth      smooth normals (by angle, weighted), the tyres' shoulders rounded;
5. UV + paint  - UVs unwrapped, and materials: paint, glass, rubber, lights, tyres, wheels.

Run with Blender's Python (bpy):  python build_victory.py <out_dir> [--samples N] [--quick] [--livery grey|kmb|cmb]
Writes victory.blend, victory_<livery>.glb and renders of each step into <out_dir>.
The front leans back a little as it rises (Norton: 車頭微微斜入去), the upper deck's back swept out like wings.
"""
import json
import math
import os
import sys

import bpy  # first: bmesh and mathutils come with it
import bmesh
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import victory_spec as S  # noqa: E402

ARGS = sys.argv[1:]
OUT = os.path.abspath(ARGS[0] if ARGS else os.path.join(HERE, 'out'))
SAMPLES = int(ARGS[ARGS.index('--samples') + 1]) if '--samples' in ARGS else 64
QUICK = '--quick' in ARGS
SHAPE_ONLY = '--shape' in ARGS      # the finished bus alone, saved and not rendered: for overlaying on the drawing
LIVERY = ARGS[ARGS.index('--livery') + 1] if '--livery' in ARGS else 'grey'
LV = S.LIVERIES[LIVERY]
CMB = LIVERY.startswith('cmb')
os.makedirs(OUT, exist_ok=True)


# ── scene ─────────────────────────────────────────────────────────────────────────────────────────────
def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = SAMPLES
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 1600
    scene.render.resolution_y = 900
    scene.render.resolution_percentage = 50 if QUICK else 100
    scene.render.film_transparent = False
    # Standard, not AgX: AgX takes a bus red towards pink
    scene.view_settings.view_transform = 'Standard'
    world = bpy.data.worlds.new('Sky')
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes['Background']
    bg.inputs['Color'].default_value = (0.62, 0.72, 0.86, 1)
    bg.inputs['Strength'].default_value = 0.9
    return scene


def material(name, color, rough=0.5, metal=0.0, emit=None, emit_strength=0.0, coat=0.0, alpha=1.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (*color, 1)
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    if coat:
        p.inputs['Coat Weight'].default_value = coat
        p.inputs['Coat Roughness'].default_value = 0.05
    if emit:
        p.inputs['Emission Color'].default_value = (*emit, 1)
        p.inputs['Emission Strength'].default_value = emit_strength
    if alpha < 1:
        p.inputs['Alpha'].default_value = alpha
        m.surface_render_method = 'BLENDED'
    m.diffuse_color = (*color, alpha)
    return m


def materials():
    return {
        'paint': material('Paint body', LV['body'], rough=0.3, coat=0.6),
        'paint_roof': material('Paint roof', LV.get('roof', LV['body']), rough=0.3, coat=0.6),
        'paint_skirt': material('Paint skirt', LV.get('skirt', LV['body']), rough=0.3, coat=0.6),
        'rubber': material('Window rubber', (0.012, 0.012, 0.012), rough=0.6),
        'glass': material('Glass', (0.02, 0.035, 0.04), rough=0.03, alpha=0.42),
        'door': material('Door glass', (0.02, 0.03, 0.035), rough=0.06),
        'skirt': material('Skirt black', (0.02, 0.02, 0.02), rough=0.5),
        'bumper': material('Bumper', LV['bumper'], rough=0.3, coat=0.6) if 'bumper' in LV else material('Bumper', (0.05, 0.05, 0.055), rough=0.45),
        'grille_bar': material('Grille bars', (0.05, 0.05, 0.055), rough=0.45),
        'wheelwell': material('Wheel well', (0.03, 0.03, 0.03), rough=0.8),
        'tyre': material('Tyre', (0.016, 0.016, 0.016), rough=0.85),
        'rim': material('Rim', LV['rim'], rough=0.35, coat=0.3) if 'rim' in LV else material('Rim', (0.62, 0.63, 0.65), rough=0.3, metal=1.0),
        'hub': material('Wheel dish', tuple(c * 0.7 for c in LV['rim']), rough=0.45) if 'rim' in LV else material('Wheel dish', (0.30, 0.31, 0.32), rough=0.45, metal=0.3),
        'door_frame': material('Door frame', LV['body'], rough=0.3, coat=0.6) if LIVERY == 'grey' else material('Door frame', LV['door'], rough=0.3, coat=0.6) if 'door' in LV else material('Door frame', (0.72, 0.73, 0.75), rough=0.35, metal=0.8),
        'head': material('Headlamp', (0.9, 0.9, 0.85), rough=0.1, emit=(1.0, 0.95, 0.82), emit_strength=1.5),
        'amber': material('Indicator', (0.9, 0.45, 0.05), rough=0.2, emit=(1.0, 0.5, 0.05), emit_strength=0.4),
        'tail': material('Tail lamp', (0.5, 0.02, 0.02), rough=0.2, emit=(1.0, 0.05, 0.03), emit_strength=0.8),
        'dest': material('Destination', (0.008, 0.008, 0.008), rough=0.25),
        'grille': material('Engine grille', (0.04, 0.04, 0.045), rough=0.6),
        'mirror': material('Mirror', LV.get('mirror', (0.03, 0.03, 0.03)), rough=0.3),
        'side_lamp': material('Side lamp', LV.get('side_lamp', (0.9, 0.45, 0.05)), rough=0.2),
        'alu': material('Aluminium', (0.80, 0.81, 0.83), rough=0.22, metal=1.0),
        'line': material('Black line', (0.012, 0.012, 0.014), rough=0.5),
        'seam': material('Panel joint', (0.01, 0.01, 0.012), rough=0.7) if LIVERY == 'grey' else material('Panel joint', (0.05, 0.03, 0.02), rough=0.7, alpha=0.32),     # painted over: a shade, no black line
        'plate_front': material('Plate front', (0.85, 0.85, 0.82), rough=0.4),
        'plate_rear': material('Plate rear', (0.85, 0.65, 0.05), rough=0.4),
        'blind': material('Blind', (0.85, 0.85, 0.80), rough=0.5, emit=(1.0, 0.98, 0.9), emit_strength=0.15),
        'chassis': material('Chassis', (0.025, 0.025, 0.028), rough=0.7),
        'floor': material('Floor', (0.10, 0.075, 0.06), rough=0.8),
        'ceiling': material('Lining cream', (0.70, 0.66, 0.55), rough=0.7),
        'seat': material('Seat vinyl', LV.get('seat', (0.28, 0.06, 0.04)), rough=0.5),
        'lamp': material('Saloon light', (0.9, 0.95, 1.0), rough=0.3, emit=(0.95, 0.98, 1.0), emit_strength=3.0),
        'head_lens': material('Lamp lens', (0.92, 0.92, 0.88), rough=0.05, emit=(1.0, 0.97, 0.88), emit_strength=0.8),
        'mirror_glass': material('Mirror glass', (0.85, 0.87, 0.9), rough=0.02, metal=1.0),
        'clay': material('Clay', (0.55, 0.55, 0.55), rough=0.6),
        'ground': material('Ground', (0.32, 0.32, 0.33), rough=0.9),
    }


def add_ground(M):
    bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, 0))
    g = bpy.context.object
    g.name = 'Ground'
    g.data.materials.append(M['ground'])
    return g


def add_lights():
    sun = bpy.data.lights.new('Sun', 'SUN')
    sun.energy = 3.2
    sun.angle = math.radians(4)
    o = bpy.data.objects.new('Sun', sun)
    o.rotation_euler = (math.radians(50), math.radians(10), math.radians(140))
    bpy.context.scene.collection.objects.link(o)
    fill = bpy.data.lights.new('Fill', 'AREA')
    fill.energy = 1500
    fill.size = 8
    f = bpy.data.objects.new('Fill', fill)
    f.location = (12, 10, 9)
    f.rotation_euler = (math.radians(55), 0, math.radians(130))
    bpy.context.scene.collection.objects.link(f)


def collection(name):
    c = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(c)
    return c


def link_only(obj, coll):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    coll.objects.link(obj)


# ── step 1: the blueprint as reference images ─────────────────────────────────────────────────────────
def add_blueprints(coll):
    bp_dir = os.path.join(HERE, 'blueprint')
    info = json.load(open(os.path.join(bp_dir, 'blueprint.json')))
    m = info['margin_m']
    placed = []

    def ref(name, key, location, rotation):
        img = bpy.data.images.load(os.path.join(bp_dir, info[key]['file']))
        e = bpy.data.objects.new(name, None)
        e.empty_display_type = 'IMAGE'
        e.data = img
        e.empty_display_size = max(info[key]['width_m'], info[key]['height_m'])
        e.empty_image_offset = (-0.5, -0.5)
        e.location = location
        e.rotation_euler = rotation
        e.show_in_front = False
        e.empty_image_side = 'FRONT'
        coll.objects.link(e)
        placed.append(name)

    near, off = info['nearside'], info['offside']
    ref('Blueprint nearside', 'nearside', (near['center'][0], 3.2, near['center'][2]), (math.radians(90), 0, math.radians(180)))
    ref('Blueprint offside', 'offside', (off['center'][0], -3.2, off['center'][2]), (math.radians(90), 0, 0))
    ref('Blueprint front', 'front', (S.FRONT_X + 2.0, 0, -m + info['front']['height_m'] / 2), (math.radians(90), 0, math.radians(90)))
    ref('Blueprint rear', 'rear', (S.REAR_X - 2.0, 0, -m + info['rear']['height_m'] / 2), (math.radians(90), 0, math.radians(-90)))
    return placed


# ── step 2: blockout ─────────────────────────────────────────────────────────────────────────────────
def blockout(coll, M):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, (S.HEIGHT + S.BODY_BOTTOM) / 2))
    body = bpy.context.object
    body.name = 'Blockout body'
    body.scale = (S.LENGTH, S.WIDTH, S.HEIGHT - S.BODY_BOTTOM)
    body.data.materials.append(M['clay'])
    link_only(body, coll)
    wheels = []
    for ax in (S.FRONT_AXLE_X, S.REAR_AXLE_X):
        for side in (1, -1):
            bpy.ops.mesh.primitive_cylinder_add(radius=S.WHEEL_RADIUS, depth=S.TYRE_WIDTH,
                                                location=(ax, side * (S.WIDTH / 2 - 0.16), S.WHEEL_RADIUS),
                                                rotation=(math.radians(90), 0, 0))
            w = bpy.context.object
            w.name = 'Blockout wheel'
            w.data.materials.append(M['tyre'])
            link_only(w, coll)
            wheels.append(w)
    return [body] + wheels


# ── step 3: the body from loop cuts and extrudes ─────────────────────────────────────────────────────
MAT_ORDER = ['paint', 'paint_roof', 'paint_skirt', 'alu', 'rubber', 'glass', 'door', 'skirt', 'wheelwell', 'dest', 'grille', 'tail']


def body_mesh(M, stage):
    """The body's skin on one regular grid: its outline (floor, sides, roof) swept along the bus, both ends closed by
    a grid of the same rows and columns. The rows near the top follow the roof's curve across, so that when shape()
    pushes the ends to their profiles the brow and the rear tip come out as clean curved lines. Windows are cut later."""
    H, B = S.HEIGHT, S.BODY_BOTTOM
    rows = [B, 0.40, 0.52, 0.60, 0.75, 1.0, 1.20, 1.32, S.Z_LOWER_SILL, 1.60, 1.8, 2.0, 2.10, 2.20, 2.27, 2.31, S.Z_LIVERY, 2.60, 2.77, 2.94, 3.07, S.Z_WAIST]
    rows += [3.23 + 0.045 * i for i in range(20)] + [4.12 + 0.0125 * i for i in range(17)] + [4.33, H]
    half = [i / 10 for i in range(8)] + [0.76, 0.80, 0.84, 0.86, 0.88, 0.90, 0.92, 0.94, 0.955, 0.97, 0.98, 0.99, 0.997, 1.0]
    cols = [-c for c in reversed(half[1:])] + half
    xs = [S.REAR_X + e for e in (0, .008, .02, .035, .055, .08)] + [S.X(d) for d in (9.555, 9.525, 9.50, 9.48, 9.4665, 9.4575, 9.4485, 9.4395, 9.43, 9.41, 9.385, 9.355, 9.32, 9.28, 9.235, 9.19)]
    xs += [S.X(9.0), S.X(8.0), S.X(7.70), S.X(6), S.X(4), S.X(2.5), S.X(1.2)]
    xs += [S.FRONT_X - e for e in (.43, .36, .29, .23, .19, .16, .13, .10, .075, .05, .03, .015, .006, 0)]

    def height(c, row):
        """the z of a grid row on column c: rows above 3.55 are heights measured under the roof's curve"""
        if row <= 3.55:
            return row
        top = S.roof_z(c * S.side_half_width(S.Z_CANTRAIL))
        lo, hi = 3.55, top
        for _ in range(40):
            z = (lo + hi) / 2
            t = (z - 3.55) / (top - 3.55); t = t * t * (3 - 2 * t)
            lo, hi = (z, hi) if z + (H - top) * t < row else (lo, z)
        return (lo + hi) / 2
    grid = [[(c * S.side_half_width(height(c, r)), height(c, r)) for c in cols] for r in rows]
    nr, nc = len(rows), len(cols)
    ring = [(0, j) for j in range(nc)] + [(i, nc - 1) for i in range(1, nr)] + [(nr - 1, j) for j in range(nc - 2, -1, -1)] + [(i, 0) for i in range(nr - 2, 0, -1)]
    bm = bmesh.new()
    sweep = [[bm.verts.new((S.X(S.wing_station(S.LENGTH / 2 - x, grid[i][j][1])), *grid[i][j])) for i, j in ring] for x in xs]
    n = len(ring)
    for a, b in zip(sweep, sweep[1:]):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((a[i], a[j], b[j], b[i]))
    for x, edge in ((xs[0], sweep[0]), (xs[-1], sweep[-1])):
        at = dict(zip(ring, edge))
        for i in range(nr):
            for j in range(nc):
                if (i, j) not in at:
                    at[(i, j)] = bm.verts.new((x, *grid[i][j]))
        for i in range(nr - 1):
            for j in range(nc - 1):
                bm.faces.new((at[(i, j)], at[(i, j + 1)], at[(i + 1, j + 1)], at[(i + 1, j)]))
    bm.normal_update()
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mi = {k: i for i, k in enumerate(MAT_ORDER)}
    for f in bm.faces:
        f.material_index = mi['paint']
    mesh = bpy.data.meshes.new('Victory body')
    bm.to_mesh(mesh)
    bm.free()
    for k in MAT_ORDER:
        mesh.materials.append(M['clay'] if stage == 'cuts' else M[k])
    obj = bpy.data.objects.new('Victory body', mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def cut(target, cutter_dims, location, mat, name, rotation=(0, 0, 0), shape='box', M=None):
    if shape == 'box':
        bpy.ops.mesh.primitive_cube_add(size=1, location=location, rotation=rotation)
        c = bpy.context.object
        c.scale = cutter_dims
    else:
        bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=cutter_dims[0], depth=cutter_dims[1], location=location, rotation=rotation)
        c = bpy.context.object
    c.name = name
    c.data.materials.append(mat)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    mod = target.modifiers.new(name, 'BOOLEAN')
    mod.operation = 'DIFFERENCE'
    mod.solver = 'EXACT'
    mod.object = c
    mod.material_mode = 'TRANSFER'
    bpy.context.view_layer.objects.active = target
    bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.data.objects.remove(c, do_unlink=True)


def round_poly(pts, r, seg=5):
    """a convex polygon's corners rounded to about r"""
    out = []
    n = len(pts)
    for i in range(n):
        p, a, b = Vector(pts[i]), Vector(pts[i - 1]), Vector(pts[(i + 1) % n])
        u, v = (a - p).normalized(), (b - p).normalized()
        p0, p1 = p + u * r, p + v * r
        for k in range(seg + 1):
            t = k / seg
            # a conic close to a circle's arc
            w = 0.7071
            den = (1 - t) ** 2 + 2 * w * t * (1 - t) + t * t
            out.append(tuple((p0 * (1 - t) ** 2 + p * 2 * w * t * (1 - t) + p1 * t * t) / den))
    return out


def inset_poly(pts, d):
    """a convex polygon moved in by d all round"""
    c = sum((Vector(p) for p in pts), Vector((0, 0))) / len(pts)
    lines = []
    for i in range(len(pts)):
        a, b = Vector(pts[i]), Vector(pts[(i + 1) % len(pts)])
        nrm = Vector((-(b - a).y, (b - a).x)).normalized()
        if nrm.dot(c - a) < 0:
            nrm = -nrm
        lines.append((a + nrm * d, (b - a).normalized()))
    out = []
    for i in range(len(pts)):
        (p, u), (q, v) = lines[i - 1], lines[i]
        t = ((q - p).x * v.y - (q - p).y * v.x) / (u.x * v.y - u.y * v.x)
        out.append(tuple(p + u * t))
    return out


def side_plane(pts):
    """the flat plane a side window lies in: the side's half width between the opening's foot and head"""
    z0, z1 = min(z for _, z in pts), max(z for _, z in pts)
    w0, w1 = S.side_half_width(z0), S.side_half_width(z1)
    return lambda z: w0 + (w1 - w0) * (z - z0) / (z1 - z0)


def side_prism(name, pts, r, depth, mat, side):
    """a cutter through one side: the outline pts (x, z), corners rounded, its floor `depth` in, parallel to the side"""
    hw = side_plane(pts)
    line = round_poly(pts, r)
    bm = bmesh.new()
    a = [bm.verts.new((x, side * (hw(z) - depth), z)) for x, z in line]
    b = [bm.verts.new((x, side * (S.WIDTH / 2 + 0.2), z)) for x, z in line]
    bm.faces.new(a); bm.faces.new(list(reversed(b)))
    for i in range(len(line)):
        j = (i + 1) % len(line)
        bm.faces.new((a[i], a[j], b[j], b[i]))
    return mesh_object(name, bm, mat, bpy.context.scene.collection)


def side_ring(name, pts, r, band, y_in, y_out, mat, side, coll):
    """a flat frame lying in a side opening: from pts in by band, between y_in behind the side and y_out proud of it"""
    hw = side_plane(pts)
    out, inn = round_poly(pts, r), round_poly(inset_poly(pts, band), max(0.01, r - band * 0.6))
    n = len(out)
    bm = bmesh.new()
    V = lambda line, o: [bm.verts.new((x, side * (hw(z) + o), z)) for x, z in line]
    O0, O1, I0, I1 = V(out, y_in), V(out, y_out), V(inn, y_in), V(inn, y_out)
    for i in range(n):
        j = (i + 1) % n
        for q in ((O1[i], O1[j], I1[j], I1[i]), (O0[j], O0[i], I0[i], I0[j]), (O0[i], O0[j], O1[j], O1[i]), (I0[j], I0[i], I1[i], I1[j])):
            bm.faces.new(q)
    return mesh_object(name, bm, mat, coll)


def rect(a, b, z0, z1):
    return [(a, z0), (b, z0), (b, z1), (a, z1)]


def side_windows():
    """every side window: (side, outline, kind)"""
    out = []
    for side in (1, -1):
        out += [(side, rect(a, b, S.Z_UPPER_SILL, S.Z_UPPER_HEAD), 'cross') for a, b in S.UPPER_BAYS]
        w = S.WING_WINDOW
        out.append((side, [(S.X(w['d1_sill']), S.Z_UPPER_SILL), (S.X(w['d0']), S.Z_UPPER_SILL), (S.X(w['d0']), S.Z_UPPER_HEAD), (S.X(w['d1_head']), S.Z_UPPER_HEAD)], 'bar'))
    out += [(1, rect(a, b, S.Z_LOWER_SILL, S.Z_LOWER_HEAD), 'cross' if b - a > 0.7 else 'bar') for a, b in S.NEAR_LOWER]
    out += [(-1, rect(a, b, S.Z_LOWER_SILL, S.Z_LOWER_HEAD), 'cross' if b - a > 0.7 else 'bar') for a, b in S.OFF_LOWER]
    out += [(-1, rect(a, b, S.Z_LOWER_SILL, S.Z_DOOR_HEAD - 0.02), 'bar') for a, b in S.OFF_CAB]
    return out


def body_cuts(body, M, stage):
    """Every opening pressed into the plain body, before shape() gives the ends their form."""
    use = (lambda k: M['clay']) if stage == 'cuts' else (lambda k: M[k])
    lx = S.LOWER_REAR_X
    tmp = bpy.context.scene.collection
    for side, pts, _ in side_windows():
        cut_with(body, side_prism('Side window', pts, S.WINDOW_CORNER, 0.03, use('glass'), side))
    for a, b in S.NEAR_DOORS:
        cut_with(body, side_prism('Door', rect(a, b, S.BODY_BOTTOM + 0.05, S.Z_DOOR_HEAD), 0.02, 0.07, use('glass'), 1))
    g, x = S.OFF_VENT, sum(S.OFF_VENT['x']) / 2
    for a, b in ((g['x'][0], x - 0.02), (x + 0.02, g['x'][1])):
        cut_with(body, side_prism('Engine vent', rect(a, b, *g['z']), 0.01, 0.03, use('grille'), -1))
    n = S.SIDE_NUMBER
    cut_with(body, side_prism('Side number', rect(S.X(n['d'][1]), S.X(n['d'][0]), *n['z']), 0.05, 0.04, use('dest'), 1))
    # the back
    r = S.REAR_UPPER_PANEL
    cut_with(body, rr_prism('Rear panel', -r['y'], r['y'], *r['z'], r['corner'], lx - 0.3, lx + r['depth'], use('paint'), tmp))
    w = S.REAR_UPPER_WINDOW
    cut_with(body, rr_prism('Rear upper window', -w['y'], w['y'], *w['z'], 0.09, lx - 0.3, lx + r['depth'] + 0.03, use('glass'), tmp))
    w = S.REAR_NUMBER
    cut_with(body, rr_prism('Rear number', *w['y'], *w['z'], 0.05, lx - 0.3, lx + 0.05, use('dest'), tmp))
    for y0, y1 in S.REAR_LOWER_WINDOWS:
        cut_with(body, rr_prism('Rear lower window', y0, y1, *S.REAR_LOWER_Z, 0.07, lx - 0.3, lx + 0.03, use('glass'), tmp))
    front_cuts(body, use)
    for ax in (S.FRONT_AXLE_X, S.REAR_AXLE_X):
        cut(body, (S.ARCH_RADIUS, S.WIDTH + 0.4), (ax, 0, S.WHEEL_RADIUS), use('wheelwell'), 'Wheel arch', rotation=(math.radians(90), 0, 0), shape='cyl')


# ── one wheel, copied ────────────────────────────────────────────────────────────────────────────────
def make_wheel(M, coll, stage):
    """one wheel, built round the Y axis with its face at +Y: a rounded tyre, a deep-dish steel wheel
    with its hand holes, the hub, ten nuts and a hub cap"""
    use = (lambda k: M['clay']) if stage == 'cuts' else (lambda k: M[k])
    parts = []
    T = S.TYRE_WIDTH
    def cyl(r, depth, y, mat, verts=64):
        bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=depth, location=(0, y, 0), rotation=(math.radians(90), 0, 0))
        o = bpy.context.object; o.data.materials.append(use(mat)); parts.append(o); return o
    tyre = cyl(S.WHEEL_RADIUS, T, 0, 'tyre', 72)
    if stage == 'final':
        b = tyre.modifiers.new('Tyre shoulder', 'BEVEL'); b.width = 0.09; b.segments = 6; b.limit_method = 'ANGLE'
    # tread grooves round the crown
    for k in (-1, 0, 1):
        bpy.ops.mesh.primitive_torus_add(major_radius=S.WHEEL_RADIUS - 0.002, minor_radius=0.008, major_segments=72, minor_segments=6, location=(0, k * 0.06, 0), rotation=(math.radians(90), 0, 0))
        o = bpy.context.object; o.data.materials.append(use('wheelwell')); parts.append(o)
    cyl(0.315, T + 0.004, 0, 'rim')                  # the rim's lip
    cyl(0.285, T - 0.04, 0, 'hub')                    # the dish, set in
    for i in range(8):                               # hand holes
        a = 2 * math.pi * (i + 0.5) / 8
        bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.04, depth=0.01, location=(0.215 * math.cos(a), (T - 0.04) / 2 + 0.002, 0.215 * math.sin(a)), rotation=(math.radians(90), 0, 0))
        o = bpy.context.object; o.data.materials.append(use('wheelwell')); parts.append(o)
    cyl(0.15, T - 0.02, 0, 'rim', 48)                # the hub boss
    for i in range(10):                              # wheel nuts
        a = 2 * math.pi * i / 10
        bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.017, depth=0.04, location=(0.12 * math.cos(a), (T - 0.02) / 2 + 0.015, 0.12 * math.sin(a)), rotation=(math.radians(90), 0, 0))
        o = bpy.context.object; o.data.materials.append(use('hub')); parts.append(o)
    cyl(0.075, T + 0.06, 0, 'hub', 32)               # hub cap
    for p in parts:
        bpy.context.view_layer.objects.active = p
        for mod in list(p.modifiers):
            bpy.ops.object.modifier_apply(modifier=mod.name)
        bpy.ops.object.select_all(action='DESELECT')
        p.select_set(True)
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.select_all(action='DESELECT')
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = tyre
    bpy.ops.object.join()
    wheel = bpy.context.object
    wheel.name = 'Wheel'
    link_only(wheel, coll)
    return wheel


def place_wheels(wheel, coll):
    """The one wheel, linked copies (Alt+D): singles at the front, twins at the rear."""
    spots = []
    out = S.WIDTH / 2 - 0.16
    for side in (1, -1):
        spots.append((S.FRONT_AXLE_X, side * out, side))
        spots.append((S.REAR_AXLE_X, side * out, side))
        spots.append((S.REAR_AXLE_X, side * (out - S.TYRE_WIDTH - 0.02), side))
    placed = []
    for k, (x, y, side) in enumerate(spots):
        w = wheel if k == 0 else wheel.copy()
        if k:
            coll.objects.link(w)
        w.location = (x, y, S.WHEEL_RADIUS)
        w.rotation_euler = (0, 0, 0 if side > 0 else math.pi)   # the rim faces out
        placed.append(w)
    return placed


# ── the small parts: lights, bumpers, mirrors ─────────────────────────────────────────────────────────
def box_part(name, dims, loc, mat, coll, bevel=0.01):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.object
    o.name = name
    o.scale = dims
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.data.materials.append(mat)
    if bevel:
        b = o.modifiers.new('Bevel', 'BEVEL'); b.width = bevel; b.segments = 3
    link_only(o, coll)
    return o


def details(M, coll, stage):
    """the side windows' black rubber and bright bars, the lamps at the back, the vent's slats"""
    use = (lambda k: M['clay']) if stage == 'cuts' else (lambda k: M[k])
    lx = S.LOWER_REAR_X
    P = []

    def bar(pts, a, b, side, w=0.022):
        """a bright glazing bar on the glass from a to b, (x, z) each"""
        hw = side_plane(pts)
        a, b = Vector(a), Vector(b)
        u = (b - a).normalized(); v = Vector((-u.y, u.x)) * w / 2
        bm = bmesh.new()
        q = [a - v, b - v, b + v, a + v]
        lo = [bm.verts.new((p.x, side * (hw(p.y) - 0.031), p.y)) for p in q]; hi = [bm.verts.new((p.x, side * (hw(p.y) - 0.012), p.y)) for p in q]
        bm.faces.new(lo); bm.faces.new(list(reversed(hi)))
        for i in range(4):
            j = (i + 1) % 4; bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
        P.append(mesh_object('Window bar', bm, use('alu'), coll))
    for side, pts, kind in side_windows():
        P.append(side_ring('Window rubber', pts, S.WINDOW_CORNER, S.GASKET, -0.03, 0.010, use('rubber'), side, coll))
        inner = inset_poly(pts, S.GASKET - 0.004)
        P.append(side_ring('Window frame', inner, S.WINDOW_CORNER * 0.7, 0.014, -0.031, -0.008, use('alu'), side, coll))
        z0, z1 = inner[0][1], inner[2][1]; zm = z0 + (0.55 if len({x for x, _ in pts}) > 2 else 0.47) * (z1 - z0)
        t = (zm - z0) / (z1 - z0)
        xa, xb = inner[0][0] + (inner[3][0] - inner[0][0]) * t, inner[1][0] + (inner[2][0] - inner[1][0]) * t
        bar(pts, (xa, zm), (xb, zm), side, 0.018)
        if kind == 'cross':
            xm = (xa + xb) / 2
            bar(pts, (xm, z0), (xm, z1), side, 0.030)
    tl = S.TAIL_LIGHTS
    for sgn in (-1, 1):   # each side: an amber lamp over two red, in a black surround
        h = (tl['z'][1] - tl['z'][0]) / 3
        P.append(box_part('Tail surround', (0.03, tl['w'] + 0.02, tl['z'][1] - tl['z'][0] + 0.02), (lx - 0.004, sgn * tl['y'], sum(tl['z']) / 2), use('chassis'), coll, 0.008))
        for k, mat in enumerate(('tail', 'tail', 'amber')):
            P.append(box_part('Tail lamp', (0.03, tl['w'] - 0.02, h - 0.012), (lx - 0.016, sgn * tl['y'], tl['z'][0] + (k + 0.5) * h), use(mat), coll, 0.006))
    g = S.OFF_VENT
    for i in range(6):
        P.append(box_part('Vent slat', (g['x'][1] - g['x'][0] - 0.04, 0.03, 0.014), (sum(g['x']) / 2, -S.WIDTH / 2 + 0.016, g['z'][0] + 0.03 + i * (g['z'][1] - g['z'][0] - 0.06) / 5), use('paint'), coll, 0))
    n = S.SIDE_NUMBER
    pts = rect(S.X(n['d'][1]), S.X(n['d'][0]), *n['z'])
    P.append(side_ring('Side number rubber', pts, 0.05, 0.03, -0.03, 0.008, use('rubber'), 1, coll))
    for side, d, z, w, h in S.FLAPS:
        P.append(side_ring('Flap', rect(S.X(d) - w / 2, S.X(d) + w / 2, z - h / 2, z + h / 2), min(w, h) * 0.42, 0.016, -0.004, 0.005, use('chassis'), side, coll))
    line = ribbon('Cab step', [(S.X(d), -S.WIDTH / 2, 0.83) for d in (0.95, 1.2, 1.48)], (0, -1, 0), 0.02, use('seam'), coll); P.append(line)
    for d, z in S.FILLERS:
        P.append(rod('Filler', 0.065, (S.X(d), S.WIDTH / 2 - 0.01, z), (S.X(d), S.WIDTH / 2 + 0.008, z), use('chassis'), coll, 24))
    for side in (1, -1):
        P.append(box_part('Side lamp', (0.10, 0.03, 0.10), (S.X(0.53), side * (S.side_half_width(2.46) + 0.008), 2.46), use('side_lamp' if 'side_lamp' in LV else 'amber'), coll, 0.015))
        for d in (1.29, 4.25, 8.76):
            P.append(rod('Side marker', 0.022, (S.X(d), side * (S.side_half_width(2.37) - 0.01), 2.37), (S.X(d), side * (S.side_half_width(2.37) + 0.012), 2.37), use('line' if 'side_lamp' in LV else 'amber'), coll, 12))
    return P


# ── the detail pass: trims, doors, front and back fittings, chassis ───────────────────────────────────
def part(name, dims, loc, mat, coll, bevel=0.0, rot=(0, 0, 0)):
    """box_part with a turn"""
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object
    o.name = name
    o.scale = dims
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.data.materials.append(mat)
    if bevel:
        b = o.modifiers.new('Bevel', 'BEVEL'); b.width = bevel; b.segments = 2
    link_only(o, coll)
    return o


def rod(name, r, p0, p1, mat, coll, verts=12):
    """a cylinder from p0 to p1: poles, rails, axles"""
    a, b = Vector(p0), Vector(p1)
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=(b - a).length, location=(a + b) / 2)
    o = bpy.context.object
    o.name = name
    o.rotation_euler = (b - a).to_track_quat('Z', 'Y').to_euler()
    o.data.materials.append(mat)
    link_only(o, coll)
    return o


def ribbon(name, pts, nrm, width, mat, coll):
    """a thin dark line laid on the skin through pts, `nrm` the skin's outward direction: the joints between panels"""
    bm = bmesh.new()
    rows = []
    for i, p in enumerate(pts):
        a, b = Vector(pts[max(0, i - 1)]), Vector(pts[min(len(pts) - 1, i + 1)])
        v = (b - a).normalized().cross(Vector(nrm)) * width / 2
        rows.append([bm.verts.new(Vector(p) + k * v + Vector(nrm) * 0.0018) for k in (-1, 1)])
    for (a, b), (c, e) in zip(rows, rows[1:]):
        bm.faces.new((a, b, e, c))
    return mesh_object(name, bm, mat, coll)


def trims(M, coll, stage):
    """the joints between the body's panels, along the sides and round the ends; the mudflaps"""
    use = (lambda k: M['clay']) if stage == 'cuts' else (lambda k: M[k])
    P = []
    line = lambda pts, nrm, w=0.010: P.append(ribbon('Panel joint', pts, nrm, w, use('seam'), coll))
    steps = lambda a, b, n: [a + (b - a) * i / n for i in range(n + 1)]
    arch = lambda x, ax: abs(x - ax) < S.ARCH_RADIUS + 0.01
    for side in (1, -1):
        on = lambda x, z: (x, side * S.side_half_width(z), z)
        doors = S.NEAR_DOORS if side > 0 else []
        for d in S.PILLARS:
            x = S.X(d); foot = S.BODY_BOTTOM + (S.TAIL_LIFT['up'] * min(1, max(0, (d - 7.7) / 1.6)))
            for ax in (S.FRONT_AXLE_X, S.REAR_AXLE_X):
                if arch(x, ax):
                    foot = S.WHEEL_RADIUS + math.sqrt(max(0.0, (S.ARCH_RADIUS + 0.01) ** 2 - (x - ax) ** 2)) + 0.01
            for z0, z1, n in ((foot, S.Z_LOWER_SILL - 0.01, 3), (S.Z_LOWER_HEAD + 0.02, S.Z_WAIST, 6), (S.Z_UPPER_HEAD + 0.015, S.Z_CANTRAIL, 2)):
                line([on(x, z) for z in steps(z0, z1, n)], (0, side, 0))
        for z in (z for z in S.JOINTS if z not in LV.get('lines', ())):
            edges = [S.X(9.62)]
            for a, b in sorted(doors):
                if z < S.Z_DOOR_HEAD:
                    edges += [a - 0.01, b + 0.01]
            if side < 0 and S.Z_LOWER_HEAD < z < S.Z_DOOR_HEAD:
                edges += [S.OFF_CAB[-1][0] - 0.01]
            else:
                edges += [S.X(0.05)]
            for a, b in zip(edges[::2], edges[1::2]):
                line([on(x, z) for x in steps(a, b, max(2, int((b - a) / 0.06)))], (0, side, 0))
        for ax in (S.FRONT_AXLE_X, S.REAR_AXLE_X):
            P.append(part('Mudflap', (0.012, 0.34, 0.22), (ax - S.ARCH_RADIUS - 0.02, side * (S.WIDTH / 2 - 0.2), 0.35), use('tyre'), coll))
    for z in LV.get('lines', ()):      # CMB's black lines, right round: in short lengths at the corners
        w = S.side_half_width(z)
        near = [0.004 * i for i in range(46)]
        along = [S.REAR_X + e for e in near] + steps(S.REAR_X + 0.19, S.FRONT_X - 0.19, 150) + [S.FRONT_X - e for e in reversed(near)]
        across = [-w + e for e in near] + steps(-w + 0.19, w - 0.19, 40) + [w - e for e in reversed(near)]
        for side in (1, -1):
            P.append(ribbon('Black line', [(x, side * (w + 0.002), z) for x in along], (0, side, 0), 0.022, use('line'), coll))
        for x, nx in ((S.FRONT_X + 0.002, 1), (S.LOWER_REAR_X - 0.002, -1)):
            P.append(ribbon('Black line', [(x, y, z) for y in across], (nx, 0, 0), 0.022, use('line'), coll))
    # round the ends
    painted = LV.get('lines', ())
    for z in (z for z in (S.Z_WAIST, 2.43) if z not in painted):
        w = S.side_half_width(z)
        line([(S.FRONT_X, y, z) for y in steps(-w, w, 60)], (1, 0, 0))
    for z in (z for z in (S.Z_WAIST, 2.22, 1.44) if z not in painted):
        w = S.side_half_width(z)
        line([(S.LOWER_REAR_X, y, z) for y in steps(-w, w, 60)], (-1, 0, 0))
    for y in (-S.REAR_JOINT_Y, S.REAR_JOINT_Y):
        line([(S.LOWER_REAR_X, y, z) for z in steps(S.REAR_APRON['z'][1], S.Z_WAIST, 20)], (-1, 0, 0))
    return P


def bumpers(M, coll, stage):
    """the black bumper and the deep black apron at the back, each wrapped round its corners: rounded in plan"""
    use = (lambda k: M['clay']) if stage == 'cuts' else (lambda k: M[k])
    w = S.WIDTH / 2 + 0.008
    P = []
    for name, d0, d1, (z0, z1) in (('Bumper', 0.0, S.FRONT_BUMPER['d'], S.FRONT_BUMPER['z']), ('Rear apron', S.REAR_APRON['d'], S.LENGTH, S.REAR_APRON['z'])):
        xo, xi = (S.X(d0), S.X(d1)) if name == 'Bumper' else (S.X(d1), S.X(d0))
        sg = 1 if xo > xi else -1
        r = 0.13
        pts = [(xi, -w)] + [(xo - sg * r + sg * r * math.sin(a), -w + r - r * math.cos(a)) for a in (math.pi / 2 * k / 6 for k in range(7))]
        pts += [(x, -y) for x, y in reversed(pts)]
        bm = bmesh.new()
        lo = [bm.verts.new((x, y, z0)) for x, y in pts]; hi = [bm.verts.new((x, y, z1)) for x, y in pts]
        bm.faces.new(lo); bm.faces.new(list(reversed(hi)))
        for i in range(len(pts)):
            j = (i + 1) % len(pts); bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
        o = mesh_object(name, bm, use('bumper'), coll)
        if stage != 'cuts':
            b = o.modifiers.new('Bevel', 'BEVEL'); b.width = 0.012; b.segments = 3; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(50)
        P.append(o)
    if LIVERY == 'grey':     # KMB's is lettered on the panel over the grille, CMB's with the rest (lettering)
        P.append(part('Front plate', (0.012, 0.52, 0.12), (S.X(-0.004), 0.20, 0.50), use('plate_front'), coll, 0.003))
    P.append(part('Towing eye', (0.02, 0.10, 0.06), (S.X(-0.003), -0.55, 0.40), use('chassis'), coll, 0.01))
    return P


def front_and_back(M, coll, stage):
    use = (lambda k: M['clay']) if stage == 'cuts' else (lambda k: M[k])
    fx, lx = S.FRONT_X, S.LOWER_REAR_X
    P = []
    r = S.REAR_UPPER_PANEL; back = lx + r['depth']
    w = S.REAR_UPPER_WINDOW
    P.append(rr_ring('Rear upper gasket', -w['y'], w['y'], *w['z'], 0.09, 0.035, back - 0.010, back + 0.03, use('rubber'), coll))
    for y in w['mullions']:
        P.append(part('Rear upper mullion', (0.02, 0.035, w['z'][1] - w['z'][0] - 0.05), (back + 0.02, y, sum(w['z']) / 2), use('alu'), coll))
    P.append(rr_ring('Rear panel edge', -r['y'], r['y'], *r['z'], r['corner'], 0.010, back - 0.003, back + 0.006, use('seam'), coll))
    for y0, y1 in S.REAR_LOWER_WINDOWS:
        z0, z1 = S.REAR_LOWER_Z
        P.append(rr_ring('Rear lower gasket', y0, y1, z0, z1, 0.07, 0.035, lx - 0.010, lx + 0.03, use('rubber'), coll))
        P.append(part('Rear lower bar', (0.02, 0.03, z1 - z0 - 0.05), (lx + 0.02, (y0 + y1) / 2, (z0 + z1) / 2), use('alu'), coll))
    rn = S.REAR_NUMBER
    P.append(rr_ring('Rear number rubber', *rn['y'], *rn['z'], 0.05, 0.03, lx - 0.008, lx + 0.05, use('rubber'), coll))
    P.append(part('Rear route number', (0.01, rn['y'][1] - rn['y'][0] - 0.06, rn['z'][1] - rn['z'][0] - 0.06), (lx + 0.047, 0, sum(rn['z']) / 2), use('dest'), coll))
    # the plate in its pressed panel under the windows
    h = S.REAR_HANDLE
    P.append(rr_ring('Plate panel', -h['y'], h['y'], *h['z'], 0.08, 0.010, lx - 0.003, lx + 0.004, use('seam'), coll))
    P.append(part('Rear plate', (0.012, 0.50, 0.11), (lx - 0.004, 0, sum(h['z']) / 2), use('plate_rear'), coll, 0.003))
    # door gear housings above the doors, the doors' leaves: frames, mid rail, kick panels, rubber seals
    y = S.WIDTH / 2 - 0.045
    for a, b in S.NEAR_DOORS:
        wdt = b - a; hgt = S.Z_DOOR_HEAD - S.BODY_BOTTOM - 0.04; zc = S.BODY_BOTTOM + 0.02 + hgt / 2
        n = 3 if wdt < 0.8 else 5
        for k in range(n):
            xk = a + 0.02 + (wdt - 0.04) * k / (n - 1)
            P.append(part('Door stile', (0.055 if k in (0, n - 1) else 0.045, 0.035, hgt), (xk, y, zc), use('door_frame'), coll, 0.006))
        for z in (S.BODY_BOTTOM + 0.04, S.BODY_BOTTOM + 0.36, S.Z_DOOR_HEAD - 0.04):
            P.append(part('Door rail', (wdt - 0.04, 0.035, 0.05), ((a + b) / 2, y, z), use('door_frame'), coll, 0.006))
        P.append(part('Door kick panel', (wdt - 0.06, 0.03, 0.30), ((a + b) / 2, y - 0.004, S.BODY_BOTTOM + 0.20), use('door_frame'), coll))
        for xr in (a + 0.08, b - 0.08):
            P.append(rod('Door handrail', 0.016, (xr, S.WIDTH / 2 - 0.25, 0.62), (xr, S.WIDTH / 2 - 0.25, 2.30), use('alu'), coll))
        # the steps up: the Victory's floor is high
        for k, zz in enumerate((0.42, 0.62)):
            P.append(part('Door step', (wdt - 0.06, 0.30 - 0.12 * k, 0.04), ((a + b) / 2, S.WIDTH / 2 - 0.18 - 0.12 * k, zz), use('floor'), coll))
    # chassis: the Gardner 6LXB up front beside the cab, the gearbox and shaft back to the rear axle
    for ax in (S.FRONT_AXLE_X, S.REAR_AXLE_X):
        P.append(rod('Axle', 0.07, (ax, -1.0, S.WHEEL_RADIUS), (ax, 1.0, S.WHEEL_RADIUS), use('chassis'), coll))
    P.append(part('Engine', (1.20, 0.65, 0.75), (S.X(0.95), 0.05, 0.85), use('chassis'), coll, 0.04))
    P.append(part('Gearbox', (0.70, 0.40, 0.40), (S.X(2.20), 0.05, 0.62), use('chassis'), coll, 0.03))
    P.append(rod('Propeller shaft', 0.05, (S.X(2.55), 0.05, 0.55), (S.REAR_AXLE_X + 0.2, 0.05, S.WHEEL_RADIUS), use('chassis'), coll))
    P.append(part('Differential', (0.40, 0.40, 0.35), (S.REAR_AXLE_X, 0.05, S.WHEEL_RADIUS), use('chassis'), coll, 0.03))
    P.append(part('Fuel tank', (1.0, 0.45, 0.32), (S.X(4.6), -0.82, 0.48), use('chassis'), coll, 0.04))
    P.append(part('Battery box', (0.7, 0.40, 0.30), (S.X(5.6), 0.85, 0.48), use('chassis'), coll, 0.02))
    P.append(part('Frame rail', (S.LENGTH - 1.0, 0.10, 0.20), (0, 0.45, 0.42), use('chassis'), coll))
    P.append(part('Frame rail', (S.LENGTH - 1.0, 0.10, 0.20), (0, -0.45, 0.42), use('chassis'), coll))
    P.append(rod('Exhaust', 0.05, (S.X(1.2), -0.6, 0.40), (S.X(2.6), -1.05, 0.30), use('chassis'), coll))
    return P


def interior(M, coll):
    """Two saloons, seen through the glass: floors, ceilings, seats, the stairs, the cab, poles and lights."""
    P = []
    fx, rx = S.FRONT_X, S.REAR_X
    ZL, ZU = 0.62, 2.52            # the two floors
    iw = S.WIDTH / 2 - 0.05
    back = S.LOWER_REAR_X + 0.05
    stair = (S.X(S.STAIRS[1]), S.X(S.STAIRS[0]))  # the offside's blank panel, behind the cab
    # floors and ceilings
    P.append(part('Lower floor', (fx - back - 0.1, 2 * iw, 0.06), ((fx + back) / 2 - 0.05, 0, ZL - 0.03), M['floor'], coll))
    P.append(part('Lower ceiling', (fx - back - 0.1, 2 * iw, 0.10), ((fx + back) / 2 - 0.05, 0, ZU - 0.07), M['ceiling'], coll))
    P.append(part('Upper floor', (9.20, 2.26, 0.02), (0, 0, ZU - 0.01), M['floor'], coll))
    P.append(part('Upper ceiling', (8.60, 1.80, 0.04), (0.05, 0, 4.10), M['ceiling'], coll))
    # cream lining under the windows, inside
    for side in (1, -1):
        y = side * (S.WIDTH / 2 - 0.055)
        # below the lower windows: above the wheel arches only, and not behind the doors
        gaps = sorted(S.NEAR_DOORS) if side > 0 else []
        edge = back
        for a, b in gaps + [(fx - 0.1, fx)]:
            if a - edge > 0.05:
                P.append(part('Lining', (a - edge, 0.01, S.Z_LOWER_SILL - 1.16), ((a + edge) / 2, y, (S.Z_LOWER_SILL + 1.16) / 2), M['ceiling'], coll))
            edge = b
        # the wheel wells' inner walls
        for ax in (S.FRONT_AXLE_X, S.REAR_AXLE_X):
            P.append(part('Wheel well', (1.12, 0.02, 0.80), (ax, side * (S.WIDTH / 2 - 0.50), 0.64), M['wheelwell'], coll))
        P.append(part('Lining', (8.90, 0.01, S.Z_UPPER_SILL - ZU), (0, side * (S.WIDTH / 2 - 0.09), (S.Z_UPPER_SILL + ZU) / 2), M['ceiling'], coll))
        P.append(part('Lining', (fx - back - 0.15, 0.01, ZU - S.Z_DOOR_HEAD), ((fx + back) / 2 - 0.05, y, (ZU + S.Z_DOOR_HEAD) / 2), M['ceiling'], coll))
        # light strips
        for zc in (ZU - 0.125, 4.075):
            P.append(part('Ceiling light', (S.LENGTH - 1.2, 0.08, 0.01), (0, side * 0.55, zc), M['lamp'], coll))
        # wheel boxes inside
        for ax in (S.FRONT_AXLE_X, S.REAR_AXLE_X):
            P.append(part('Wheel box', (1.25, 0.42, 0.55), (ax, side * (iw - 0.21), ZL + 0.27), M['wheelwell'], coll, 0.03))

    def seat(x, y, zf, wdt=0.86):
        P.append(part('Seat', (0.42, wdt, 0.10), (x, y, zf + 0.42), M['seat'], coll, 0.03))
        P.append(part('Seat back', (0.08, wdt, 0.55), (x - 0.22, y, zf + 0.72), M['seat'], coll, 0.03, rot=(0, math.radians(-8), 0)))
        P.append(part('Seat frame', (0.06, 0.06, 0.38), (x - 0.05, y, zf + 0.19), M['chassis'], coll))
        P.append(part('Grab rail', (0.03, wdt - 0.08, 0.03), (x - 0.27, y, zf + 1.02), M['alu'], coll, 0.008))

    # upper deck: rows all the way down both sides, none over the stairwell, a bench at the back
    x = fx - 0.75
    while x > rx + 1.25:
        seat(x, 0.66, ZU)
        if not (stair[0] - 0.2 < x < stair[1] + 0.3):
            seat(x, -0.66, ZU)
        x -= 0.74
    seat(S.LOWER_REAR_X + S.REAR_UPPER_PANEL['depth'] + 0.55, 0.0, ZU, wdt=1.9)
    # lower deck: the cab, the seats between the doors, the stairs, then the back
    P.append(part('Cab partition', (0.03, 0.94, 1.0), (S.X(1.50), -0.66, ZL + 0.5), M['ceiling'], coll))
    P.append(part('Dashboard', (0.35, 0.95, 0.30), (fx - 0.34, -0.62, 1.15), M['chassis'], coll, 0.03))
    P.append(part('Driver seat', (0.45, 0.50, 0.10), (fx - 1.05, -0.68, ZL + 0.45), M['seat'], coll, 0.03))
    P.append(part('Driver seat back', (0.08, 0.50, 0.60), (fx - 1.30, -0.68, ZL + 0.80), M['seat'], coll, 0.03, rot=(0, math.radians(-12), 0)))
    bpy.ops.mesh.primitive_torus_add(major_radius=0.23, minor_radius=0.02, location=(fx - 0.62, -0.68, 1.35), rotation=(0, math.radians(-55), 0))
    o = bpy.context.object; o.name = 'Steering wheel'; o.data.materials.append(M['chassis']); link_only(o, coll); P.append(o)
    P.append(rod('Steering column', 0.03, (fx - 0.62, -0.68, 1.35), (fx - 0.35, -0.68, 0.9), M['chassis'], coll))
    P.append(part('Fare box', (0.30, 0.30, 0.95), (fx - 1.6, -0.15, ZL + 0.48), M['chassis'], coll, 0.02))
    # the engine's cover in the cab, beside the driver
    P.append(part('Engine cover', (1.05, 0.55, 0.62), (S.X(0.85), 0.12, ZL + 0.31), M['ceiling'], coll, 0.05))
    for x in (S.X(1.95), S.X(2.60)):
        seat(x, 0.66, ZL)
    x = S.X(4.35)
    while x > back + 0.6:
        seat(x, 0.66, ZL)
        seat(x, -0.66, ZL)
        x -= 0.74
    seat(back + 0.35, 0.0, ZL, wdt=2.2)
    # the stairs: up from the front of the bay towards the back, on the offside
    n = 9
    run = (stair[1] - stair[0]) / n
    rise = (ZU - ZL) / n
    for i in range(n):
        top = ZL + (i + 1) * rise
        P.append(part('Stair', (run + 0.005, 0.60, top - ZL), (stair[1] - (i + 0.5) * run, -(iw - 0.30), (ZL + top) / 2), M['floor'], coll))
    P.append(part('Stair screen', (stair[1] - stair[0], 0.02, 1.0), ((stair[0] + stair[1]) / 2, -(iw - 0.62), ZU + 0.5), M['ceiling'], coll))
    # yellow-free, bright poles in the aisle, both decks, and a ceiling rail each side
    for xs in (S.X(1.6), S.X(3.6), S.X(5.3), S.X(6.9), S.X(8.3)):
        P.append(rod('Pole', 0.018, (xs, 0.22, ZL), (xs, 0.22, ZU - 0.12), M['alu'], coll))
    for xs in (S.X(1.0), S.X(3.0), S.X(5.6), S.X(7.6)):
        P.append(rod('Pole', 0.018, (xs, 0.22, ZU), (xs, 0.22, 4.09), M['alu'], coll))
    for side in (1, -1):
        P.append(rod('Ceiling rail', 0.014, (rx + 0.6, side * 0.28, ZU - 0.20), (fx - 1.6, side * 0.28, ZU - 0.20), M['alu'], coll))
        P.append(rod('Ceiling rail', 0.014, (rx + 0.6, side * 0.28, 4.02), (fx - 0.5, side * 0.28, 4.02), M['alu'], coll))
    return P


def join(parts, name, coll):
    """apply each part's modifiers, then one object per group: fewer nodes in the file"""
    parts = [p for p in parts if p.type == 'MESH']
    for p in parts:
        bpy.ops.object.select_all(action='DESELECT')
        p.select_set(True); bpy.context.view_layer.objects.active = p
        for mod in list(p.modifiers):
            bpy.ops.object.modifier_apply(modifier=mod.name)
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    bpy.ops.object.select_all(action='DESELECT')
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    o = bpy.context.object
    o.name = name
    link_only(o, coll)
    return o


# ── the front, in detail (as on the CMB XF: one destination box, the route number beside it) ─────────
_w, _u, _d = S.WINDSCREEN, S.UPPER_SCREEN, S.DESTINATION
FRONT = dict(
    panes=[(-_w['y'], -0.004), (0.004, _w['y'])],           # the two halves of the windscreen, their rubbers meeting
    upper_panes=[(-_u['y'], -_u['mullion'] / 2), (_u['mullion'] / 2, _u['y'])],
    screen_z=_w['z'], upper_z=_u['z'],
    dest_box=(-_d['y'], _d['y'], *_d['z']),
    dest_blind=(-0.55, 0.20, 2.61, 2.87), dest_number=(0.25, 0.55, 2.61, 2.87),
)
FRONT['boxes'] = [FRONT['dest_box']]
ROUTE = S.BUSES.get(LIVERY, S.BUSES['kmb'])
FLEET, PLATE = ROUTE['fleet'], ROUTE['plate']        # off the buses and models photographed
if CMB:
    FRONT['boxes'] = S.CMB_BOXES
    FRONT['dest_blind'], FRONT['dest_number'] = ((y0 + 0.03, y1 - 0.03, z0 + 0.03, z1 - 0.03) for y0, y1, z0, z1 in S.CMB_BOXES)


def rr_points(y0, y1, z0, z1, r, seg=6, step=0.09):
    """a rounded rectangle in the Y-Z plane, anticlockwise seen from +X, points along its straights every `step` so
    shape() can bend it with the skin"""
    r = max(0.002, min(r, (y1 - y0) / 2 - 1e-4, (z1 - z0) / 2 - 1e-4))
    pts = []
    for (cy, cz, a0) in ((y1 - r, z0 + r, -90), (y1 - r, z1 - r, 0), (y0 + r, z1 - r, 90), (y0 + r, z0 + r, 180)):
        for i in range(seg + 1):
            a = math.radians(a0 + 90 * i / seg)
            pts.append((cy + r * math.cos(a), cz + r * math.sin(a)))
    out = []
    for (ya, za), (yb, zb) in zip(pts, pts[1:] + pts[:1]):
        k = max(1, int(math.hypot(yb - ya, zb - za) / step))
        out += [(ya + (yb - ya) * i / k, za + (zb - za) * i / k) for i in range(k)]
    return out


def mesh_object(name, bm, mat, coll):
    me = bpy.data.meshes.new(name)
    bm.normal_update()
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    me.materials.append(mat)
    o = bpy.data.objects.new(name, me)
    coll.objects.link(o)
    return o


def rr_prism(name, y0, y1, z0, z1, r, x0, x1, mat, coll):
    bm = bmesh.new()
    pts = rr_points(y0, y1, z0, z1, r)
    a = [bm.verts.new((x0, y, z)) for y, z in pts]
    b = [bm.verts.new((x1, y, z)) for y, z in pts]
    bm.faces.new(a); bm.faces.new(list(reversed(b)))
    n = len(pts)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((a[i], a[j], b[j], b[i]))
    return mesh_object(name, bm, mat, coll)


def rr_ring(name, y0, y1, z0, z1, r, band, x0, x1, mat, coll):
    """a rounded-rectangle frame: gaskets, bezels, the destination box's surround"""
    bm = bmesh.new()
    out = rr_points(y0, y1, z0, z1, r)
    cy, cz, hy, hz = (y0 + y1) / 2, (z0 + z1) / 2, (y1 - y0) / 2, (z1 - z0) / 2
    ry, rz = max(0.004, r - band), max(0.004, r - band)

    def inward(y, z):
        """the point `band` in along the frame's own normal"""
        dy, dz = y - cy, z - cz
        ey, ez = max(0.0, abs(dy) - (hy - r)), max(0.0, abs(dz) - (hz - r))
        L = math.hypot(ey, ez) or 1.0
        return (y - math.copysign(band * ey / L, dy), z - math.copysign(band * ez / L, dz))
    inn = [inward(y, z) for y, z in out]
    n = len(out)
    O0 = [bm.verts.new((x0, y, z)) for y, z in out]; O1 = [bm.verts.new((x1, y, z)) for y, z in out]
    I0 = [bm.verts.new((x0, y, z)) for y, z in inn]; I1 = [bm.verts.new((x1, y, z)) for y, z in inn]
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((O1[i], O1[j], I1[j], I1[i]))   # front
        bm.faces.new((O0[j], O0[i], I0[i], I0[j]))   # back
        bm.faces.new((O0[i], O0[j], O1[j], O1[i]))   # outer wall
        bm.faces.new((I0[j], I0[i], I1[i], I1[j]))   # inner wall
    return mesh_object(name, bm, mat, coll)


def cut_with(target, cutter):
    mod = target.modifiers.new(cutter.name, 'BOOLEAN')
    mod.operation = 'DIFFERENCE'; mod.solver = 'EXACT'; mod.object = cutter; mod.material_mode = 'TRANSFER'
    bpy.context.view_layer.objects.active = target
    bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.data.objects.remove(cutter, do_unlink=True)


def front_cuts(body, use):
    """the screens, the destination box and the grille pressed into the front, round-cornered"""
    fx = S.FRONT_X
    tmp = bpy.context.scene.collection
    for y0, y1 in FRONT['panes']:
        cut_with(body, rr_prism('Windscreen cut', y0, y1, *FRONT['screen_z'], 0.09, fx - 0.035, fx + 0.2, use('glass'), tmp))
    for y0, y1 in FRONT['upper_panes']:
        cut_with(body, rr_prism('Upper screen cut', y0, y1, *FRONT['upper_z'], 0.09, fx - 0.035, fx + 0.2, use('glass'), tmp))
    for box in FRONT['boxes']:
        cut_with(body, rr_prism('Destination cut', *box, 0.06, fx - 0.06, fx + 0.2, use('dest'), tmp))
    g = S.GRILLE
    cut_with(body, rr_prism('Grille cut', -g['y'], g['y'], *g['z'], 0.07, fx - 0.06, fx + 0.2, use('grille'), tmp))


def blind_images():
    """the route blinds, white on black: written as images the blind faces carry"""
    from PIL import Image, ImageDraw, ImageFont
    tex = os.path.join(OUT, 'textures'); os.makedirs(tex, exist_ok=True)
    en_font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSansCondensed-Bold.ttf' if os.path.exists('/usr/share/fonts/truetype/dejavu/DejaVuSansCondensed-Bold.ttf') else '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 84)
    zh_font = ImageFont.truetype('/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc', 140)
    num_font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 300)
    y0, y1, z0, z1 = FRONT['dest_blind']
    w, h = 860, int(860 * (z1 - z0) / (y1 - y0))
    im = Image.new('RGB', (w, h), LV.get('blind', (12, 12, 12))); d = ImageDraw.Draw(im)
    zh_font = zh_font.font_variant(size=120); en_font = en_font.font_variant(size=92)
    rows = ((ROUTE['zh'], zh_font, h * 0.33), (ROUTE['en'], en_font, h * 0.76)) if LIVERY == 'grey' or LIVERY == 'kmb' else ((ROUTE['en'], en_font, h * 0.27), (ROUTE['zh'], zh_font, h * 0.67))
    for text, font, cy in rows:
        font = font.font_variant(size=int(font.size * min(1.0, 0.92 * w / d.textlength(text, font=font))))
        bw = d.textlength(text, font=font)
        d.text(((w - bw) / 2, cy), text, font=font, fill=(240, 240, 232), anchor='lm')
    blind = os.path.join(tex, 'blind_destination.png'); im.save(blind)
    y0, y1, z0, z1 = FRONT['dest_number']
    w, h = 330, int(330 * (z1 - z0) / (y1 - y0))
    im = Image.new('RGB', (w, h), LV.get('blind', (12, 12, 12))); d = ImageDraw.Draw(im)
    num_font = num_font.font_variant(size=int(300 * min(1.0 if not CMB else 0.86 * h / 219, (0.78 if CMB else 0.9) * w / d.textlength(ROUTE['number'], font=num_font))))      # (219: a 300 figure's height)
    bw = d.textlength(ROUTE['number'], font=num_font)
    d.text(((w - bw) / 2, h / 2), ROUTE['number'], font=num_font, fill=(240, 240, 232), anchor='lm')
    number = os.path.join(tex, 'blind_number.png'); im.save(number)
    return blind, number


def image_material(name, path):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    p = nt.nodes['Principled BSDF']
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(path)
    nt.links.new(t.outputs['Color'], p.inputs['Base Color'])
    nt.links.new(t.outputs['Color'], p.inputs['Emission Color'])
    p.inputs['Emission Strength'].default_value = 0.35
    p.inputs['Roughness'].default_value = 0.5
    return m


def blinds(coll):
    """the two blinds as flat faces with their own UVs (kept out of the smart unwrap)"""
    blind, number = blind_images()
    fx = S.FRONT_X
    bm = bmesh.new(); uv = bm.loops.layers.uv.new()
    for k, (y0, y1, z0, z1) in enumerate((FRONT['dest_blind'], FRONT['dest_number'])):
        vs = [bm.verts.new((fx - (0.014 if CMB else 0.052), y, z)) for y, z in ((y0, z0), (y1, z0), (y1, z1), (y0, z1))]
        f = bm.faces.new(vs); f.material_index = k
        for loop in f.loops:
            loop[uv].uv = ((loop.vert.co.y - y0) / (y1 - y0), (loop.vert.co.z - z0) / (z1 - z0))
    me = bpy.data.meshes.new('Victory blinds'); bm.to_mesh(me); bm.free()
    me.materials.append(image_material('Blind destination', blind))
    me.materials.append(image_material('Blind number', number))
    o = bpy.data.objects.new('Victory blinds', me); coll.objects.link(o)
    return o


def front_detail(M, coll, stage):
    use = (lambda k: M['clay']) if stage == 'cuts' else (lambda k: M[k])
    fx = S.FRONT_X
    P = []
    z0, z1 = FRONT['screen_z']
    for y0, y1 in FRONT['panes']:
        P.append(rr_ring('Screen gasket', y0, y1, z0, z1, 0.09, 0.028, fx - 0.036, fx + 0.010, use('rubber'), coll))
        P.append(rr_ring('Screen frame', y0 + 0.024, y1 - 0.024, z0 + 0.024, z1 - 0.024, 0.07, 0.016, fx - 0.036, fx - 0.006, use('alu'), coll))
    # the driver's half has a low bar, the nearside half a top light
    for (y0, y1), z in ((FRONT['panes'][0], _w['split']), (FRONT['panes'][1], _w['visor'])):
        P.append(part('Screen bar', (0.02, y1 - y0 - 0.06, 0.026), (fx - 0.024, (y0 + y1) / 2, z), use('alu'), coll))
    z0, z1 = FRONT['upper_z']
    for y0, y1 in FRONT['upper_panes']:
        P.append(rr_ring('Upper gasket', y0, y1, z0, z1, 0.09, 0.034, fx - 0.036, fx + 0.010, use('rubber'), coll))
        P.append(rr_ring('Upper frame', y0 + 0.030, y1 - 0.030, z0 + 0.030, z1 - 0.030, 0.07, 0.014, fx - 0.036, fx - 0.006, use('alu'), coll))
        for k in range(6):   # in short lengths: the screen bends into the cove
            ya, yb = (y0 + 0.04 + (y1 - y0 - 0.08) * i / 6 for i in (k, k + 1))
            P.append(part('Upper bar', (0.02, yb - ya + 0.002, 0.018), (fx - 0.024, (ya + yb) / 2, z0 + 0.45 * (z1 - z0)), use('alu'), coll))
            za, zb = (z0 + 0.04 + (z1 - z0 - 0.08) * i / 6 for i in (k, k + 1))
            P.append(part('Upper bar', (0.02, 0.028, zb - za + 0.002), (fx - 0.024, (y0 + y1) / 2, (za + zb) / 2), use('alu'), coll))
    for y0, y1, z0, z1 in FRONT['boxes']:
        P.append(rr_ring('Destination rubber', y0, y1, z0, z1, 0.06, 0.030, fx - 0.05, fx + 0.008, use('rubber'), coll))
    if len(FRONT['boxes']) == 1:
        P.append(part('Blind divider', (0.03, 0.03, z1 - z0 - 0.05), (fx - 0.04, 0.225, (z0 + z1) / 2), use('dest'), coll))
    # wipers: both hang from the top of the screen
    def wiper(pivot, tip):
        p0, p1 = Vector(pivot), Vector(tip)
        P.append(rod('Wiper arm', 0.009, p0, p1, use('chassis'), coll, 8))
        side = (p1 - p0).cross(Vector((1, 0, 0))).normalized() * 0.018
        P.append(rod('Wiper blade', 0.011, p0 + (p1 - p0) * 0.15 + side, p1 + side, use('rubber'), coll, 8))
        bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.025, depth=0.03, location=pivot, rotation=(0, math.radians(90), 0))
        o = bpy.context.object; o.name = 'Wiper pivot'; o.data.materials.append(use('chassis')); link_only(o, coll); P.append(o)
    wiper((fx + 0.022, -0.50, 2.26), (fx + 0.022, -0.12, 1.86))
    wiper((fx + 0.022, 0.10, 1.66), (fx + 0.022, -0.02, 2.02))
    # the grille: a bright surround, horizontal bars, a centre bar; the badge over it
    g = S.GRILLE; gz0, gz1 = g['z']
    P.append(rr_ring('Grille surround', -g['y'], g['y'], gz0, gz1, 0.07, 0.035, fx - 0.05, fx + 0.014, use('grille_bar'), coll))
    for i in range(9):
        z = gz0 + 0.05 + i * (gz1 - gz0 - 0.10) / 8
        P.append(part('Grille bar', (0.03, 2 * g['y'] - 0.04, 0.022), (fx - 0.035, 0, z), use('grille_bar'), coll))
    for y in (-g['y'] / 2, 0, g['y'] / 2):
        P.append(part('Grille upright', (0.03, 0.022, gz1 - gz0 - 0.04), (fx - 0.03, y, (gz0 + gz1) / 2), use('grille_bar'), coll))
    b = S.BADGE
    P.append(part('Badge', (0.02, 2 * b['y'], b['z'][1] - b['z'][0]), (fx + 0.008, 0, sum(b['z']) / 2), use('alu' if LIVERY == 'grey' else 'grille_bar'), coll, 0.008))
    def lamp(name, y, z, r, lens, x=fx - 0.045, ring=True):
        """a round lamp: housing, reflector, a domed lens, a chrome ring"""
        bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=r + 0.012, depth=0.04, location=(x + 0.02, y, z), rotation=(0, math.radians(90), 0))
        o = bpy.context.object; o.name = name + ' housing'; o.data.materials.append(use('chassis')); link_only(o, coll); P.append(o)
        bpy.ops.mesh.primitive_cone_add(vertices=40, radius1=r * 0.45, radius2=r, depth=0.03, location=(x + 0.045, y, z), rotation=(0, math.radians(90), 0))
        o = bpy.context.object; o.name = name + ' reflector'; o.data.materials.append(use('alu')); link_only(o, coll); P.append(o)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=r, location=(x + 0.058, y, z))
        o = bpy.context.object; o.name = name + ' lens'; o.scale = (0.22, 1, 1); o.data.materials.append(use(lens)); link_only(o, coll); P.append(o)
        if ring:
            bpy.ops.mesh.primitive_torus_add(major_radius=r + 0.006, minor_radius=0.011, major_segments=40, minor_segments=8, location=(x + 0.06, y, z), rotation=(0, math.radians(90), 0))
            o = bpy.context.object; o.name = name + ' ring'; o.data.materials.append(use('alu')); link_only(o, coll); P.append(o)

    h, ind = S.HEADLIGHTS, S.INDICATORS
    for sgn in (-1, 1):
        lamp('Headlamp', sgn * h['y'], h['z'], h['r'], 'head_lens')
        P.append(part('Lamp column', (0.024, 0.15, 0.27), (fx + 0.004, sgn * ind['y'], 1.10), use('chassis'), coll, 0.008))
        P.append(part('Indicator lens', (0.02, 0.12, 0.10), (fx + 0.018, sgn * ind['y'], ind['z']), use('amber'), coll, 0.01))
        P.append(part('Side light lens', (0.02, 0.12, 0.09), (fx + 0.018, sgn * ind['y'], ind['z'] - 0.12), use('head_lens'), coll, 0.01))
        # the mirrors on short arms from the windscreen's top corners
        zt = 2.24 if sgn < 0 else 2.12
        a = (fx - 0.03, sgn * (S.WIDTH / 2 - 0.02), zt); b = (fx + 0.06, sgn * (S.WIDTH / 2 + 0.11), zt)
        P.append(rod('Mirror arm', 0.012, a, b, use('mirror' if 'mirror' in LV else 'chassis'), coll))
        P.append(part('Mirror head', (0.05, 0.15, 0.27), (fx + 0.06, sgn * (S.WIDTH / 2 + 0.12), zt - 0.14), use('mirror' if 'mirror' in LV else 'chassis'), coll, 0.035))
        P.append(part('Mirror glass', (0.006, 0.12, 0.24), (fx + 0.033, sgn * (S.WIDTH / 2 + 0.12), zt - 0.14), use('mirror_glass'), coll, 0.02))
    # the cab: the binnacle and its dials, the ticket machine, the sun visor
    P.append(part('Binnacle', (0.14, 0.50, 0.18), (fx - 0.42, -0.68, 1.50), use('chassis'), coll, 0.03))
    for dy in (-0.12, 0.12):
        bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.055, depth=0.01, location=(fx - 0.495, -0.68 + dy, 1.54), rotation=(0, math.radians(90), 0))
        o = bpy.context.object; o.name = 'Dial'; o.data.materials.append(use('blind')); link_only(o, coll); P.append(o)
    P.append(part('Sun visor', (0.20, 0.70, 0.01), (fx - 0.15, -0.60, 2.26), use('dest'), coll, 0, rot=(0, math.radians(20), 0)))
    return P


# ── step 4: bevels and smooth normals ────────────────────────────────────────────────────────────────
def shape_ends(objs):
    """every point through the spec's shape(): the ends' profiles, the brow, the cove, the wings, the rising tail"""
    for o in objs:
        if o.type != 'MESH':
            continue
        mw = o.matrix_world; inv = mw.inverted()
        if o.name.startswith('Victory body'):
            # the glass and the other cut faces are single big faces: a cut every few centimetres across the front
            bm = bmesh.new(); bm.from_mesh(o.data)
            for i in range(-13, 14):
                y = i * 0.08 + 0.001
                fs = [f for f in bm.faces if f.calc_center_median().x > S.X(0.12) and f.calc_center_median().z > S.Z_WAIST and f.calc_area() > 0.02]
                geom = list({v for f in fs for v in f.verts}) + list({e for f in fs for e in f.edges}) + fs
                bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-4, plane_co=(0, y, 0), plane_no=(0, 1, 0))
            bm.to_mesh(o.data); bm.free()
        for v in o.data.vertices:
            v.co = inv @ Vector(S.shape(*(mw @ v.co)))
        o.data.update()


def paint_bands(body):
    """the roof's and the skirt's colours, on a level line cut round the finished shape"""
    mi = {k: i for i, k in enumerate(MAT_ORDER)}
    bm = bmesh.new(); bm.from_mesh(body.data)
    for key, mat, sign in (('z_roof', 'paint_roof', 1), ('z_skirt', 'paint_skirt', -1)):
        z = LV.get(key)
        if z is None:
            continue
        fs = [f for f in bm.faces if f.material_index == mi['paint'] and min(v.co.z for v in f.verts) < z - 1e-5 and max(v.co.z for v in f.verts) > z + 1e-5]
        geom = list({v for f in fs for v in f.verts}) + list({e for f in fs for e in f.edges}) + fs
        bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-5, plane_co=(0, 0, z), plane_no=(0, 0, 1))
        for f in bm.faces:
            if f.material_index == mi['paint'] and (f.calc_center_median().z - z) * sign > 0:
                f.material_index = mi[mat]
    if LIVERY == 'nlb':
        L = S.NLB_LINE
        def cut(co, no):
            fs = [f for f in bm.faces if f.material_index == mi['paint'] and 2.15 < max(v.co.z for v in f.verts) and min(v.co.z for v in f.verts) < 2.56]
            geom = list({v for f in fs for v in f.verts}) + list({e for f in fs for e in f.edges}) + fs
            bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-5, plane_co=co, plane_no=no)
        for z in (L['side'], L['door'], L['front']):
            cut((0, 0, z), (0, 0, 1))
        for d in sorted({d for r in L['near'] + L['off'] for d in r}):
            cut((S.X(d), 0, 0), (1, 0, 0))
        for f in bm.faces:
            if f.material_index == mi['paint']:
                c = f.calc_center_median(); d = S.LENGTH / 2 - c.x
                line = L['front'] if d < L['front_d'] else L['door'] if any(a < d < b for a, b in L['near' if c.y > 0 else 'off']) else L['side']
                if c.z > line:
                    f.material_index = mi['paint_roof']
    bm.to_mesh(body.data); bm.free()


def decal_material(name, path):
    m = image_material(name, path)
    nt = m.node_tree; p = nt.nodes['Principled BSDF']; t = next(n for n in nt.nodes if n.type == 'TEX_IMAGE')
    p.inputs['Emission Strength'].default_value = 0.0
    p.inputs['Roughness'].default_value = 0.35
    nt.links.new(t.outputs['Alpha'], p.inputs['Alpha'])
    m.surface_render_method = 'BLENDED'
    return m


def lettering(coll):
    """KMB's marks as flat pieces just off the skin, each with its own picture; they go through shape() with the body"""
    import markings as K
    from PIL import Image
    tex = os.path.join(OUT, 'textures'); os.makedirs(tex, exist_ok=True)
    I = S.INK
    objs = []

    def lay(name, image, face, a, z, off=0.004):
        """face: near, off, front, rear. a: the piece's two ends, seen left then right: d on the sides, y at the ends"""
        path = os.path.join(tex, name + '.png'); image.save(path)
        bm = bmesh.new(); uv = bm.loops.layers.uv.new()
        nu, nv = max(1, round(abs(a[1] - a[0]) / 0.06)), max(1, round((z[1] - z[0]) / 0.05))
        def at(i, j):
            t, h = a[0] + (a[1] - a[0]) * i / nu, z[0] + (z[1] - z[0]) * j / nv
            if face in ('near', 'off'):
                side = 1 if face == 'near' else -1
                return (S.X(t), side * (S.side_half_width(h) + off), h)
            return (S.FRONT_X + off, t, h) if face == 'front' else (S.LOWER_REAR_X - off, t, h)
        vs = [[bm.verts.new(at(i, j)) for j in range(nv + 1)] for i in range(nu + 1)]
        for i in range(nu):
            for j in range(nv):
                f = bm.faces.new((vs[i][j], vs[i + 1][j], vs[i + 1][j + 1], vs[i][j + 1]))
                for loop, (p, q) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))):
                    loop[uv].uv = (p / nu, q / nv)
        o = mesh_object('Lettering ' + name, bm, decal_material('Lettering ' + name, path), coll)
        objs.append(o)

    if LIVERY == 'kmb':
        (d0, d1), z = S.KMB_MARK['d'], S.KMB_MARK['z']
        mark = K.kmb_mark(I['red'])
        lay('kmb_near', mark, 'near', (d0, d1), z)
        lay('kmb_off', mark, 'off', (d1, d0), z)
        number = K.text([(FLEET, K.LATIN, 0.9, 0.5, 0.5)], (400, 128), I['red'])
        lay('fleet_front', number, 'front', (-0.13, 0.13), (3.00, 3.083))
        lay('fleet_near', number, 'near', (2.36, 2.62), (1.335, 1.418))
        lay('fleet_off', number, 'off', (2.68, 2.42), (1.50, 1.583))
        lay('fleet_rear', number, 'rear', (-0.80, -1.02), (1.50, 1.57))
        lay('plate_front', K.text([(PLATE, K.LATIN, 0.9, 0.5, 0.5)], (620, 128), I['black']), 'front', (0.36, 0.82), (1.40, 1.495))
        lay('plate_rear', K.text([(PLATE, K.LATIN, 0.95, 0.5, 0.5)], (620, 128), I['black']), 'rear', (0.22, -0.22), (1.27, 1.36), 0.012)
        lay('ring_u', K.ringed('U', I['red']), 'front', (-0.92, -0.77), (1.39, 1.54))
        lay('entrance', K.text([('上', K.CHINESE, 0.62, 0.5, 0.36), ('ENTRANCE', K.NARROW, 0.17, 0.5, 0.86)], (260, 256), I['green']), 'near', (1.33, 1.59), (1.13, 1.386))
        lay('exit', K.text([('落', K.CHINESE, 0.62, 0.5, 0.36), ('EXIT', K.NARROW, 0.24, 0.5, 0.86)], (260, 256), I['red']), 'near', (4.02, 4.28), (1.13, 1.386))
        lay('emergency', K.text([('EMERGENCY EXIT 太平門', K.CHINESE, 0.8, 0.5, 0.5)], (900, 90), I['red']), 'off', (9.13, 8.63), (1.35, 1.40))
    elif LIVERY == 'nlb':       # the nearside off LD9, the rest off LD7
        fleet = K.text([(FLEET, K.LATIN, 0.95, 0.5, 0.5)], (300, 128), I['red'])
        lay('fleet_near', fleet, 'near', (0.76, 1.04), (2.385, 2.505))
        lay('fleet_off', fleet, 'off', (1.04, 0.76), (2.385, 2.505))
        crest = K.lantao_crest()
        lay('crest_near', crest, 'near', (5.45, 5.69), (1.08, 1.32))
        lay('crest_off', crest, 'off', (3.84, 3.60), (1.05, 1.29))
        lay('entrance', K.text([('上', K.CHINESE, 0.72, 0.5, 0.38), ('ENTRANCE', K.NARROW, 0.17, 0.5, 0.88)], (260, 256), I['white']), 'near', (1.36, 1.60), (1.17, 1.41))
        plate = Image.new('RGBA', (400, 130), (*I['white'], 255)); plate.alpha_composite(K.text([('NO EXIT', K.LATIN, 0.46, 0.5, 0.32), ('請勿落車', K.CHINESE, 0.36, 0.5, 0.75)], (400, 130), I['red']))
        lay('no_exit', plate, 'near', (1.35, 1.61), (1.07, 1.155))
        lay('exit', K.text([('落', K.CHINESE, 0.62, 0.5, 0.36), ('EXIT', K.NARROW, 0.24, 0.5, 0.86)], (260, 256), I['white']), 'near', (4.04, 4.28), (1.13, 1.37))
        plate = Image.new('RGBA', (620, 150), (*I['white'], 255)); plate.alpha_composite(K.text([(PLATE, K.LATIN, 0.8, 0.5, 0.5)], (620, 150), I['black']))
        lay('plate_front', plate, 'front', (0.02, 0.52), (0.50, 0.62), 0.045)
        lay('plate_rear', K.text([(PLATE, K.LATIN, 0.95, 0.5, 0.5)], (620, 128), I['black']), 'rear', (0.22, -0.22), (1.27, 1.36), 0.012)
    else:
        bus = K.china_motor_bus(I['white'])
        fleet = K.text([(FLEET, K.LATIN, 0.95, 0.5, 0.5)], (420, 128), I['white'])
        lay('cmb_off', bus, 'off', (3.60, 2.53), (2.305, 2.305 + 1.07 * bus.height / bus.width))
        lay('fleet_off', fleet, 'off', (2.22, 1.88), (2.315, 2.42))
        lay('cmb_near', bus, 'near', (2.98, 4.05), (2.305, 2.305 + 1.07 * bus.height / bus.width))
        lay('fleet_near', fleet, 'near', (2.33, 2.67), (2.315, 2.42))
        lay('fleet_front', fleet, 'front', (-0.98, -0.64), (1.43, 1.535))
        lay('fleet_rear', fleet, 'rear', (1.02, 0.72), (2.31, 2.40))
        crest = K.crest()
        lay('crest_near', crest, 'near', (4.54, 4.76), (1.00, 1.22))
        lay('crest_off', crest, 'off', (4.76, 4.54), (1.00, 1.22))
        lay('entrance', K.text([('上', K.CHINESE, 0.9, 0.5, 0.5)], (160, 160), I['white']), 'near', (1.36, 1.54), (1.05, 1.23))
        lay('exit', K.text([('落', K.CHINESE, 0.9, 0.5, 0.5)], (160, 160), I['white']), 'near', (2.66, 2.84), (1.05, 1.23))
        lay('grille_cmb', K.text([('C M B', K.LATIN, 0.95, 0.5, 0.5)], (400, 110), (225, 228, 230)), 'front', (0.48, 0.80), (1.235, 1.32), 0.0)
        if LIVERY == 'cmb':
            plate = Image.new('RGBA', (620, 150), (150, 18, 28, 255)); plate.alpha_composite(K.text([(PLATE, K.LATIN, 0.8, 0.5, 0.5)], (620, 150), I['white']))
            lay('plate_front', plate, 'front', (0.02, 0.52), (0.42, 0.54), 0.045)
        else:       # LV18: the plate over the grille; the hot line advert (seen on the nearside; the offside taken to be the same)
            plate = Image.new('RGBA', (620, 150), (*I['white'], 255)); plate.alpha_composite(K.text([(PLATE, K.LATIN, 0.8, 0.5, 0.5)], (620, 150), I['black']))
            lay('plate_front', plate, 'front', (0.42, 0.88), (1.37, 1.48))
            advert = K.hot_line(I['red'], I['black'])
            lay('hot_line_near', advert, 'near', (0.95, 8.65), (2.59, 3.15))
            lay('hot_line_off', advert, 'off', (8.65, 0.95), (2.59, 3.15))
        lay('plate_rear', K.text([(PLATE, K.LATIN, 0.95, 0.5, 0.5)], (620, 128), I['black']), 'rear', (0.22, -0.22), (1.27, 1.36), 0.012)
    # the route in the side's and the back's number boxes
    route = K.text([(ROUTE['number'], K.LATIN, 0.95, 0.5, 0.5)], (420, 260), I['blind'])
    if 'blind' in LV:
        red = Image.new('RGBA', route.size, (*LV['blind'], 255)); red.alpha_composite(route); route = red
    (a, b), (z0, z1) = S.SIDE_NUMBER['d'], S.SIDE_NUMBER['z']
    lay('route_near', route, 'near', (a + 0.05, b - 0.05), (z0 + 0.035, z1 - 0.035), -0.012)
    (a, b), (z0, z1) = S.REAR_NUMBER['y'], S.REAR_NUMBER['z']
    lay('route_rear', route, 'rear', (b - 0.05, a + 0.05), (z0 + 0.05, z1 - 0.05), -0.008)
    return objs


def lift_tail(o):
    for v in o.data.vertices:
        v.co.z = S.shape(v.co.x, 0.0, v.co.z)[2] if v.co.x < 0 else v.co.z
    o.data.update()


def finish_surfaces(objs, body_bevel=True):
    for o in objs:
        if o.type != 'MESH':
            continue
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(35), keep_sharp_edges=True)
        if o.name.startswith('Victory body'):   # the glass flat: smooth normals across a big pane shade it in an X
            for poly in o.data.polygons:
                if poly.material_index == MAT_ORDER.index('glass'):
                    poly.use_smooth = False
        wn = o.modifiers.new('Weighted normals', 'WEIGHTED_NORMAL')
        wn.keep_sharp = True


# ── step 5: UVs ──────────────────────────────────────────────────────────────────────────────────────
def unwrap(objs):
    done = set()
    for o in objs:
        if o.type != 'MESH' or o.data.name in done:
            continue
        done.add(o.data.name)
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.01)
        bpy.ops.object.mode_set(mode='OBJECT')


# ── renders ──────────────────────────────────────────────────────────────────────────────────────────
def camera(name, loc, target, ortho=None, lens=40):
    cam = bpy.data.cameras.new(name)
    if ortho:
        cam.type = 'ORTHO'; cam.ortho_scale = ortho
    else:
        cam.lens = lens
    o = bpy.data.objects.new(name, cam)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    return o


def render(cam, path, res=None):
    scene = bpy.context.scene
    scene.camera = cam
    keep = (scene.render.resolution_x, scene.render.resolution_y, scene.render.resolution_percentage)
    if res:
        scene.render.resolution_x, scene.render.resolution_y = res
        scene.render.resolution_percentage = 100
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    scene.render.resolution_x, scene.render.resolution_y, scene.render.resolution_percentage = keep
    print('rendered', path, flush=True)


def hide(objs, hidden):
    for o in objs:
        o.hide_render = hidden
        o.hide_viewport = hidden


def report(objs):
    deps = bpy.context.evaluated_depsgraph_get()
    tris = 0; verts = 0
    for o in objs:
        if o.type != 'MESH':
            continue
        m = o.evaluated_get(deps).to_mesh()
        m.calc_loop_triangles()
        tris += len(m.loop_triangles); verts += len(m.vertices)
        o.evaluated_get(deps).to_mesh_clear()
    return {'triangles': tris, 'vertices': verts}


def steps(M, hero):
    """the steps before the finished bus: the drawing, the blockout, the cuts, the smoothing, each rendered"""
    # 1 blueprint
    refs = collection('1 Blueprint'); add_blueprints(refs)
    # 2 blockout
    bc = collection('2 Blockout'); block = blockout(bc, M)
    render(hero, os.path.join(OUT, 'step2_blockout.png'))
    hide(block, True)

    # 3 loop cuts + extrude, clay
    cc = collection('3 Cuts (clay)')
    body_c = body_mesh(M, 'cuts'); link_only(body_c, cc); body_cuts(body_c, M, 'cuts')
    wheel_c = make_wheel(M, cc, 'cuts'); wheels_c = place_wheels(wheel_c, cc)
    det_c = details(M, cc, 'cuts') + trims(M, cc, 'cuts') + front_and_back(M, cc, 'cuts') + front_detail(M, cc, 'cuts')
    for o in det_c:  # flat: no bevels yet
        for mod in list(o.modifiers):
            o.modifiers.remove(mod)
    det_c = [join(det_c, 'Details (clay)', cc)]
    shape_ends([body_c] + det_c)
    det_c.append(join(bumpers(M, cc, 'cuts'), 'Bumpers (clay)', cc)); lift_tail(det_c[-1])
    render(hero, os.path.join(OUT, 'step3_loopcuts_flat.png'))
    # 4 the same with bevels and smooth normals, still clay
    finish_surfaces([body_c] + det_c + [wheel_c])
    render(hero, os.path.join(OUT, 'step4_bevel_smooth.png'))
    hide([body_c, *wheels_c, *det_c], True)


def main():
    reset_scene()
    M = materials()
    add_ground(M)
    add_lights()
    stats = {}
    hero = camera('Cam hero', (S.FRONT_X + 7.5, 9.0, 3.4), (0.4, 0, 1.9), lens=38)
    rear34 = camera('Cam rear', (S.REAR_X - 7.0, -8.0, 3.2), (-0.4, 0, 1.9), lens=38)

    if not SHAPE_ONLY:
        steps(M, hero)

    # 5 final: materials, UVs
    fc = collection('5 Victory')
    body = body_mesh(M, 'final'); body.name = 'Victory body'; link_only(body, fc); body_cuts(body, M, 'final')
    wheel = make_wheel(M, fc, 'final'); wheels = place_wheels(wheel, fc)
    det = [join(details(M, fc, 'final') + trims(M, fc, 'final') + front_and_back(M, fc, 'final') + front_detail(M, fc, 'final'), 'Victory details', fc),
           join(interior(M, fc), 'Victory interior', fc)]
    shape_ends([body] + det)
    paint_bands(body)
    det.append(join(bumpers(M, fc, 'final'), 'Victory bumpers', fc)); lift_tail(det[-1])
    finish_surfaces([body] + det + [wheel])
    if not SHAPE_ONLY:
        unwrap([body] + det + [wheel])
    signs = blinds(fc)
    if LIVERY != 'grey':
        signs = join([signs] + lettering(fc), 'Victory signs', fc)
    shape_ends([signs])
    det.append(signs)   # after the unwrap: the blinds keep their own UVs
    stats['final'] = report([body] + det + wheels)

    if SHAPE_ONLY:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'victory.blend'))
        print('STATS', json.dumps(stats), flush=True)
        return
    render(hero, os.path.join(OUT, 'step5_final_front34.png'))
    render(rear34, os.path.join(OUT, 'final_rear34.png'))
    close = [('detail_front.png', (S.FRONT_X + 3.2, 2.2, 1.6), (S.FRONT_X, 0.1, 1.5), 45),
             ('detail_door_wheel.png', (S.FRONT_AXLE_X + 0.4, 4.2, 1.2), (S.FRONT_AXLE_X + 0.4, 0, 1.0), 40),
             ('detail_upper_deck.png', (S.X(4.0), 3.3, 3.75), (S.X(4.6), 0, 3.4), 35),
             ('detail_rear.png', (S.REAR_X - 3.0, -2.0, 1.8), (S.REAR_X, -0.2, 1.6), 45),
             ('detail_front_straight.png', (S.FRONT_X + 6.0, 0.0, 1.9), (S.FRONT_X, 0.0, 1.9), 50),
             ('detail_front_lamps.png', (S.FRONT_X + 1.6, 1.3, 0.95), (S.FRONT_X, 0.45, 0.9), 40),
             ('detail_rear_wings.png', (S.REAR_X - 3.0, 2.4, 4.4), (S.REAR_X + 0.4, 0.0, 3.5), 40),
             ('detail_side_front.png', (S.FRONT_X - 1.0, -4.0, 1.6), (S.FRONT_X - 0.6, 0.0, 1.6), 40)]
    for name, loc, tgt, lens in close:
        render(camera('Cam ' + name, loc, tgt, lens=lens), os.path.join(OUT, name))
    # orthographic views at the blueprint's own size (100 px a metre) for the alignment check
    info = json.load(open(os.path.join(HERE, 'blueprint', 'blueprint.json')))
    for key, y in (('nearside', 30), ('offside', -30)):
        sd = info[key]
        cam = camera('Cam ' + key, (sd['center'][0], y, sd['center'][2]), (sd['center'][0], 0, sd['center'][2]), ortho=max(sd['width_m'], sd['height_m']))
        render(cam, os.path.join(OUT, 'ortho_' + key + '.png'), (sd['w'], sd['h']))
    fr = info['front']
    front_cam = camera('Cam front', (30, 0, -info['margin_m'] + fr['height_m'] / 2), (0, 0, -info['margin_m'] + fr['height_m'] / 2), ortho=max(fr['width_m'], fr['height_m']))
    render(front_cam, os.path.join(OUT, 'ortho_front.png'), (fr['w'], fr['h']))
    rear_cam = camera('Cam back', (-30, 0, -info['margin_m'] + fr['height_m'] / 2), (0, 0, -info['margin_m'] + fr['height_m'] / 2), ortho=max(fr['width_m'], fr['height_m']))
    render(rear_cam, os.path.join(OUT, 'ortho_rear.png'), (fr['w'], fr['h']))

    # files: the .blend keeps every step; a .glb a livery, the finished bus alone
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'victory.blend'))
    def export(name):
        bpy.ops.object.select_all(action='DESELECT')
        for o in [body, *det, *wheels]:
            o.select_set(True)
        bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name), use_selection=True, export_apply=True, export_format='GLB')
    export(f'victory_{LIVERY}.glb')
    stats['files'] = {f: os.path.getsize(os.path.join(OUT, f)) for f in ('victory.blend', f'victory_{LIVERY}.glb')}
    json.dump(stats, open(os.path.join(OUT, 'stats.json'), 'w'), indent=1)
    print('STATS', json.dumps(stats), flush=True)


main()
