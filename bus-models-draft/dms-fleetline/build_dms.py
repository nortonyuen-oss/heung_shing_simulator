"""Daimler Fleetline DMS, China Motor Bus XF class (倫敦寶), in Blender: rebuilt the Guy Arab's way
(../guy-arab-lx/build_lx.py, whose general functions these are), every size from dms_spec.py.

1. blueprint   - the four views (make_blueprint.py) as reference images at true size;
2. blockout    - the body as one box and the wheels as cylinders: proportions only;
3. cuts        - the body's section swept along the bus; windows, doors, the space over the engine box cut in; the ends pushed to
                 their measured profiles (dms_spec.shape): the brow over the windscreen, the curved screen, the leaning back;
                 the engine box a piece of its own, its corners and top edges rounded;
4. smooth      - bevels, smooth normals;
5. UV + paint  - UVs unwrapped, and materials.

Run with Blender's Python (bpy):  python build_dms.py <out_dir> [--samples N] [--quick] [--shape] [--livery cmb|kmb|grey]
Writes dms.blend, dms_<livery>.glb and renders of each step into <out_dir>.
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
sys.path.insert(1, os.path.join(HERE, '..', 'leyland-victory2'))      # markings.py: the lettering, shared
import dms_spec as S  # noqa: E402

ARGS = sys.argv[1:]
OUT = os.path.abspath(ARGS[0] if ARGS else os.path.join(HERE, 'out'))
SAMPLES = int(ARGS[ARGS.index('--samples') + 1]) if '--samples' in ARGS else 64
QUICK = '--quick' in ARGS
SHAPE_ONLY = '--shape' in ARGS      # the finished bus alone, saved and not rendered: for overlaying on the drawing
LIVERY = ARGS[ARGS.index('--livery') + 1] if '--livery' in ARGS else 'cmb'
LV = S.LIVERIES[LIVERY]
BOXES, BOX_PANEL = LV.get('boxes', S.BOXES), LV.get('box_panel', S.BOX_PANEL)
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
        'amber': material('Indicator', (0.85, 0.22, 0.02), rough=0.2, emit=(1.0, 0.25, 0.02), emit_strength=0.25),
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
        'rim_grey': material('Frame grey', (0.30, 0.31, 0.32), rough=0.5, metal=0.3),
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
    a grid of the same rows and columns. The rows near the top follow the roof's curve across. Openings are cut later."""
    H, B = S.HEIGHT, S.BODY_BOTTOM
    rows = [B, 0.38, 0.42, 0.55, 0.72, 0.9, 1.1, 1.25, 1.34, 1.42, 1.50, 1.60, 1.70, 1.79, 1.87, 1.95, 2.02, 2.09, 2.16, 2.24, 2.29, 2.330, 2.345, 2.360, 2.375, 2.385, 2.390, 2.395, 2.400, 2.415,
            2.44, 2.54, 2.64, 2.77, 2.90, 3.0, 3.10, 3.17, S.Z_WAIST, 3.30, 3.40, 3.52, 3.64, 3.76, 3.88, 3.95]
    rows += [4.02, 4.08, 4.13, 4.17, 4.21, 4.24, 4.265, 4.29, 4.305, 4.32, 4.333, 4.345, 4.355, 4.363, 4.370, 4.376, H]
    half = [i / 10 for i in range(8)] + [0.76, 0.80, 0.84, 0.86, 0.88, 0.895, 0.908, 0.92, 0.932, 0.944, 0.955, 0.965, 0.974, 0.982, 0.989, 0.994, 0.998, 1.0]
    cols = [-c for c in reversed(half[1:])] + half
    xs = [S.REAR_X + e for e in (0, .004, .012, .024, .04, .06, .08, .10, .125, .15, .175, .20, .24, .29, .35, .435)]
    xs += [S.X(d) for d in (8.55, 7.5, 6.6, 5.4, 4, 2.5, 1.2, 0.7)]
    xs += [S.FRONT_X - e for e in (.50, .44, .38, .32, .27, .22, .18, .15, .125, .11, .095, .08, .065, .05, .036, .024, .013, .005, 0)]

    def height(c, row):
        """the z of a grid row on column c: rows above 3.95 are heights measured under the roof's curve"""
        if row <= 3.95:
            return row
        top = S.roof_z(c * S.side_half_width(S.Z_CANTRAIL))
        lo, hi = 3.95, top
        for _ in range(40):
            z = (lo + hi) / 2
            t = (z - 3.95) / (top - 3.95); t = t * t * (3 - 2 * t)
            lo, hi = (z, hi) if z + (H - top) * t < row else (lo, z)
        return (lo + hi) / 2
    grid = [[(c * S.side_half_width(height(c, r)), height(c, r)) for c in cols] for r in rows]
    nr, nc = len(rows), len(cols)
    ring = [(0, j) for j in range(nc)] + [(i, nc - 1) for i in range(1, nr)] + [(nr - 1, j) for j in range(nc - 2, -1, -1)] + [(i, 0) for i in range(nr - 2, 0, -1)]
    bm = bmesh.new()
    sweep = [[bm.verts.new((x, *grid[i][j])) for i, j in ring] for x in xs]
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
    return skin_object('DMS body', bm, M, stage)


def skin_object(name, bm, M, stage):
    """a painted skin that is cut later: every material slot, the paint on all of it"""
    bm.normal_update()
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for k in MAT_ORDER:
        mesh.materials.append(M['clay'] if stage == 'cuts' else M[k])
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def cowl_plan(inset, front=-0.001):
    """the engine box's plan, moved in by `inset`: its two back corners rounded; from the nearside's front round to the offside's"""
    hw, r = S.WIDTH / 2 - inset, max(0.004, S.COWL['round'] - inset * 0.55)
    xe = S.REAR_X + inset
    arc = [(xe + r - r * math.sin(a), hw - r + r * math.cos(a)) for a in (math.pi / 2 * k / 6 for k in range(7))]
    side = [(S.WALL_X + front, hw)] + [(S.X(d), hw) for d in (8.9, 9.0, 9.1, 9.2)]
    half = side + arc
    return half + [(x, -y) for x, y in reversed(half)]


def cowl_mesh(M, stage):
    """the box over the engine: loops of its plan stacked up, the top edges rounded, the top sloping down to the back"""
    top, r = S.COWL['top'], S.COWL['edge']
    levels = [(z, 0.0) for z in (S.BODY_BOTTOM, 0.6, 0.8, 1.0, 1.1, 1.2, 1.3, 1.4, 1.5)]
    levels += [(top - r + r * math.sin(a), r * (1 - math.cos(a))) for a in (math.pi / 2 * k / 7 for k in range(8))]
    bm = bmesh.new()
    loops = [[bm.verts.new((x, y, z + S.cowl_drop(S.LENGTH / 2 - x, z))) for x, y in cowl_plan(e)] for z, e in levels]
    n = len(loops[0])
    for a, b in zip(loops, loops[1:]):
        for i in range(n):
            j = (i + 1) % n; bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(loops[0]); bm.faces.new(loops[-1])
    return skin_object('DMS cowl', bm, M, stage)


def cowl_cuts(cowl, M, stage):
    use = (lambda k: M['clay']) if stage == 'cuts' else (lambda k: M[k])
    cut_with(cowl, side_prism('Radiator', [(S.X(d), z) for d, z in S.GRILLE], 0.02, 0.05, use('grille'), -1))


def exit_outline(grow=0.0):
    """the emergency exit: its sides lean in, its top corners are round, its foot is square on the waist; (y, z)"""
    p = S.REAR_PANEL; (z0, z1), r = p['z'], p['corner'] + grow
    pts = round_poly([(-p['foot'] - grow, z0), (p['foot'] + grow, z0), (p['head'] + grow, z1 + grow), (-p['head'] - grow, z1 + grow)], r)
    top = [q for q in pts if q[1] > (z0 + z1) / 2]
    return [(-p['foot'] - grow, z0), (p['foot'] + grow, z0)] + top


def exit_panel(M, stage, coll):
    """the emergency exit in the upper deck's back, standing a little proud, its window right through"""
    use = (lambda k: M['clay']) if stage == 'cuts' else (lambda k: M[k])
    p, w = S.REAR_PANEL, S.REAR_UPPER_WINDOW
    o = front_prism('DMS panel', exit_outline(), 0, S.REAR_X - p['proud'], S.REAR_X + 0.02, use('paint')); link_only(o, coll)
    o.data.materials.clear()
    for k in MAT_ORDER:
        o.data.materials.append(use(k))
    cut_with(o, rr_prism('Exit window', -w['y'], w['y'], *w['z'], 0.10, S.REAR_X - 0.3, S.REAR_X + 0.3, use('paint'), bpy.context.scene.collection))
    return o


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


def prism(name, pts, by, mat):
    """the flat outline pts pushed through `by`"""
    bm = bmesh.new()
    a = [bm.verts.new(p) for p in pts]; b = [bm.verts.new(Vector(p) + Vector(by)) for p in pts]
    bm.faces.new(a); bm.faces.new(list(reversed(b)))
    for i in range(len(pts)):
        j = (i + 1) % len(pts); bm.faces.new((a[i], a[j], b[j], b[i]))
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


def finely(pts, step=0.06):
    """a closed outline with points along its straights, so that shape() can bend it with the skin"""
    out = []
    for (ya, za), (yb, zb) in zip(pts, pts[1:] + pts[:1]):
        k = max(1, int(math.hypot(yb - ya, zb - za) / step))
        out += [(ya + (yb - ya) * i / k, za + (zb - za) * i / k) for i in range(k)]
    return out


def screen_outline(s, inset=0.0):
    """a screen's four corners across the front, narrower at the head; (y, z)"""
    (z0, z1) = s['z']
    pts = [(-s['foot'], z0), (s['foot'], z0), (s['head'], z1), (-s['head'], z1)]
    return inset_poly(pts, inset) if inset else pts


def front_prism(name, pts, r, x0, x1, mat):
    line = finely(round_poly(pts, r) if r else pts)
    bm = bmesh.new()
    a = [bm.verts.new((x0, y, z)) for y, z in line]; b = [bm.verts.new((x1, y, z)) for y, z in line]
    bm.faces.new(a); bm.faces.new(list(reversed(b)))
    for i in range(len(line)):
        j = (i + 1) % len(line); bm.faces.new((a[i], a[j], b[j], b[i]))
    return mesh_object(name, bm, mat, bpy.context.scene.collection)


def front_ring(name, pts, r, band, x0, x1, mat, coll):
    """a frame round a screen, `band` wide, inside pts"""
    seg = 6
    out, inn = round_poly(pts, r, seg), round_poly(inset_poly(pts, band), max(0.01, r - band * 0.6), seg)
    def both(i):
        j = (i + 1) % len(out); k = max(1, int(math.dist(out[i], out[j]) / 0.06))
        return [[tuple(p + (q - p) * t / k for p, q in zip(line[i], line[j])) for line in (out, inn)] for t in range(k)]
    pairs = [p for i in range(len(out)) for p in both(i)]
    bm = bmesh.new()
    V = lambda which, x: [bm.verts.new((x, *p[which])) for p in pairs]
    O0, O1, I0, I1 = V(0, x0), V(0, x1), V(1, x0), V(1, x1); n = len(pairs)
    for i in range(n):
        j = (i + 1) % n
        for q in ((O1[i], O1[j], I1[j], I1[i]), (O0[j], O0[i], I0[i], I0[j]), (O0[i], O0[j], O1[j], O1[i]), (I0[j], I0[i], I1[i], I1[j])):
            bm.faces.new(q)
    return mesh_object(name, bm, mat, coll)


def front_strip(name, p, q, w, x0, x1, mat, coll):
    """a bar across the front from p to q, (y, z) each, in short lengths"""
    p, q = Vector(p), Vector(q); n = max(1, int((q - p).length / 0.06))
    v = (q - p).normalized(); v = Vector((-v.y, v.x)) * w / 2
    bm = bmesh.new(); rows = []
    for i in range(n + 1):
        c = p + (q - p) * i / n
        rows.append([bm.verts.new((x, *(c + k * v))) for x, k in ((x0, -1), (x0, 1), (x1, 1), (x1, -1))])
    for a, b in zip(rows, rows[1:]):
        for i in range(4):
            j = (i + 1) % 4; bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(rows[0]); bm.faces.new(list(reversed(rows[-1])))
    return mesh_object(name, bm, mat, coll)


def side_windows():
    """every side window: (side, outline, bars)"""
    out = []
    at = lambda d, z: S.X(S.unshape(d, z))
    z0, z1 = S.Z_UPPER_SILL, S.Z_UPPER_HEAD
    f, l, c = S.UPPER_FIRST, S.UPPER_LAST, S.OFF_CAB
    for side in (1, -1):
        out += [(side, rect(a, b, z0, z1), 'upper') for a, b in S.UPPER_BAYS]
        out.append((side, [(S.X(f['d1']), z0), (at(f['d0_sill'], z0), z0), (at(f['d0_head'], z1), z1), (S.X(f['d1']), z1)], 'upper'))
        out.append((side, [(at(l['d1_sill'], z0), z0), (S.X(l['d0']), z0), (S.X(l['d0']), z1), (at(l['d1_head'], z1), z1)], 'plain'))
    out += [(1, rect(a, b, S.Z_LOWER_SILL, S.Z_LOWER_HEAD), 'lower') for a, b in S.NEAR_LOWER]
    out += [(-1, rect(a, b, S.Z_LOWER_SILL, S.Z_LOWER_HEAD), 'lower' if b - a > 0.9 else 'upright' if b - a > 0.7 else 'plain') for a, b in S.OFF_LOWER]
    z0, z1 = c['z']
    out.append((-1, [(S.X(c['d1']), z0), (at(c['d0_sill'], z0), z0), (at(c['d0_head'], z1), z1), (S.X(c['d1']), z1)], 'cab'))
    return out


def corner_of(pts):
    """the corner radius a window's size takes"""
    return min(S.WINDOW_CORNER, 0.36 * (max(x for x, _ in pts) - min(x for x, _ in pts)))


def body_cuts(body, M, stage):
    """Every opening pressed into the plain body, before shape() gives the ends their form."""
    use = (lambda k: M['clay']) if stage == 'cuts' else (lambda k: M[k])
    rx, tmp = S.REAR_X, bpy.context.scene.collection
    # the lower deck stops short of the upper one's back: open under the overhang
    cut(body, (1.0, S.WIDTH + 0.4, S.OVERHANG_Z), (S.WALL_X - 0.5, 0, S.OVERHANG_Z / 2), use('paint'), 'Overhang')
    for side, pts, _ in side_windows():
        cut_with(body, side_prism('Side window', pts, corner_of(pts), 0.03, use('glass'), side))
    for a, b in S.NEAR_DOORS:
        cut_with(body, side_prism('Door', rect(a, b, S.DOOR_FOOT, S.Z_DOOR_HEAD), 0.02, 0.085, use('glass'), 1))
    f = S.FUEL_RECESS
    cut_with(body, side_prism('Fuel recess', rect(S.X(f['d'][1]), S.X(f['d'][0]), *f['z']), 0.02, 0.05, use('grille'), -1))
    n = S.SIDE_NUMBER
    cut_with(body, side_prism('Side number', rect(S.X(n['d'][1]), S.X(n['d'][0]), *n['z']), 0.03, 0.04, use('dest'), 1))
    # the back
    w = S.REAR_UPPER_WINDOW
    cut_with(body, rr_prism('Rear upper window', -w['y'], w['y'], *w['z'], 0.10, rx - 0.3, rx + 0.014, use('glass'), tmp))
    w = S.REAR_NUMBER
    cut_with(body, rr_prism('Rear number', *w['y'], *w['z'], 0.05, rx - 0.3, rx + 0.05, use('dest'), tmp))
    w = S.REAR_LOWER_WINDOW
    cut_with(body, rr_prism('Rear lower window', -w['y'], w['y'], *w['z'], 0.11, S.WALL_X - 0.3, S.WALL_X + 0.03, use('glass'), tmp))
    # the front
    fx = S.FRONT_X
    for s, name in ((S.SCREEN, 'Windscreen cut'), (S.UPPER_SCREEN, 'Upper screen cut')):
        cut_with(body, front_prism(name, screen_outline(s), s['corner'], fx - 0.030, fx + 0.2, use('glass')))
    for box in BOXES:
        cut_with(body, rr_prism('Destination cut', *box, 0.045, fx - 0.05, fx + 0.2, use('dest'), tmp))
    # the pressed hollow under the screen: its floor slopes out to the foot
    pts = S.STEP_RECESS; bm = bmesh.new()
    a = [bm.verts.new((fx - (0.045 if z > 1.1 else 0.004), y, z)) for y, z in pts]; b = [bm.verts.new((fx + 0.1, y, z)) for y, z in pts]
    bm.faces.new(a); bm.faces.new(list(reversed(b)))
    for i in range(4):
        j = (i + 1) % 4; bm.faces.new((a[i], a[j], b[j], b[i]))
    cut_with(body, mesh_object('Hollow', bm, use('paint'), tmp))
    for ax in (S.FRONT_AXLE_X, S.REAR_AXLE_X):
        cut(body, (S.ARCH_RADIUS, S.WIDTH + 0.4), (ax, 0, S.WHEEL_RADIUS), use('wheelwell'), 'Wheel arch', rotation=(math.radians(90), 0, 0), shape='cyl')
        cut(body, (2 * S.ARCH_RADIUS, S.WIDTH + 0.4, 0.30), (ax, 0, S.WHEEL_RADIUS - 0.15), use('wheelwell'), 'Wheel arch foot')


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
    cyl(0.275, T + 0.004, 0, 'rim')                  # the rim's lip
    cyl(0.250, T - 0.04, 0, 'hub')                    # the dish, set in
    for i in range(8):                               # hand holes
        a = 2 * math.pi * (i + 0.5) / 8
        bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.04, depth=0.01, location=(0.200 * math.cos(a), (T - 0.04) / 2 + 0.002, 0.200 * math.sin(a)), rotation=(math.radians(90), 0, 0))
        o = bpy.context.object; o.data.materials.append(use('wheelwell')); parts.append(o)
    cyl(0.165, T - 0.02, 0, 'rim', 48)                # the hub boss
    for i in range(10):                              # wheel nuts
        a = 2 * math.pi * i / 10
        bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.019, depth=0.04, location=(0.138 * math.cos(a), (T - 0.02) / 2 + 0.015, 0.138 * math.sin(a)), rotation=(math.radians(90), 0, 0))
        o = bpy.context.object; o.data.materials.append(use('alu')); parts.append(o)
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


# ── the small parts ───────────────────────────────────────────────────────────────────────────────────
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


def steps_of(a, b, n):
    return [a + (b - a) * i / n for i in range(n + 1)]


def details(M, coll, stage):
    """the side windows' black rubber and bright bars, the doors, the hatches, vents and boxes along the sides"""
    use = (lambda k: M['clay']) if stage == 'cuts' else (lambda k: M[k])
    P = []
    over = 'paint_roof' if 'step' in LV else 'paint'      # the colour above the lower windows' heads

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
        P.append(side_ring('Window rubber', pts, corner_of(pts), S.GASKET, -0.03, 0.010, use('rubber'), side, coll))
        inner = inset_poly(pts, S.GASKET - 0.006)
        if kind != 'plain':
            P.append(side_ring('Window frame', inner, corner_of(pts) * 0.8, 0.018, -0.031, 0.002, use('alu'), side, coll))
        z0, z1 = inner[0][1], inner[2][1]
        across = lambda z: [(inner[k][0] + (inner[3 - k][0] - inner[k][0]) * (z - z0) / (z1 - z0), z) for k in (0, 1)]
        t = {'upper': 0.30, 'lower': 0.49, 'upright': 0.49}.get(kind)
        if t:      # the rail inside, thinner than the frames
            bar(pts, *across(z0 + t * (z1 - z0)), side, 0.013)
        xm = sum(p[0] for p in inner) / 4
        if kind in ('upper', 'lower', 'upright'):
            bar(pts, (xm, z0), (xm, z1), side, 0.026)
        if kind == 'cab':
            c = S.OFF_CAB
            bar(pts, *across(c['bar']), side, 0.030)
            bar(pts, (S.X(c['upright']), c['bar']), (S.X(c['upright']), z1), side, 0.030)
    y = S.WIDTH / 2

    def outline(side, d0, d1, z0, z1, w=0.009, r=0.03, yy=None):
        """a hatch's joint: a rounded rectangle"""
        pts = round_poly(rect(d0, d1, z0, z1), r, 4)
        P.append(ribbon('Hatch line', [(S.X(d), side * (yy or S.side_half_width(z)), z) for d, z in pts + pts[:2]], (0, side, 0), w, use('seam'), coll))
    # the doors: the leaves' blue between their long round-ended glasses, the gaps between the leaves, the post, the sill
    yf = y - 0.052
    for (a, b), lights in zip(S.NEAR_DOORS, S.DOOR_LIGHTS):
        d0, d1 = S.LENGTH / 2 - b, S.LENGTH / 2 - a
        lz0, lz1 = S.DOOR_LIGHT_Z
        edges = [d0] + [v for l in lights for v in l] + [d1]
        for k in range(0, len(edges), 2):
            u, v = edges[k], edges[k + 1]
            P.append(part('Door stile', (v - u, 0.030, S.Z_DOOR_HEAD - S.DOOR_FOOT), (S.X((u + v) / 2), yf, (S.Z_DOOR_HEAD + S.DOOR_FOOT) / 2), use('door_frame'), coll, 0.004))
        for u, v in lights:
            P.append(part('Door foot', (v - u, 0.030, lz0 - S.DOOR_FOOT), (S.X((u + v) / 2), yf, (lz0 + S.DOOR_FOOT) / 2), use('door_frame'), coll))
            P.append(part('Door top', (v - u, 0.030, S.Z_DOOR_HEAD - lz1), (S.X((u + v) / 2), yf, (S.Z_DOOR_HEAD + lz1) / 2), use('door_frame'), coll))
            P.append(side_ring('Door light', rect(S.X(v) - 0.006, S.X(u) + 0.006, lz0 - 0.006, lz1 + 0.006), 0.07, 0.016, -0.075, -0.032, use('rubber'), 1, coll))
        for (_, u), (v, _) in zip(lights, lights[1:]):
            wide = v - u > 0.1
            for q in ((u + 0.028, v - 0.028) if wide else ((u + v) / 2,)):
                P.append(part('Door gap', (0.012, 0.012, S.Z_DOOR_HEAD - S.DOOR_FOOT - 0.01), (S.X(q), yf + 0.012, (S.Z_DOOR_HEAD + S.DOOR_FOOT) / 2), use('rubber'), coll))
            if wide:
                P.append(part('Door post', (v - u - 0.085, 0.030, S.Z_DOOR_HEAD - S.DOOR_FOOT), (S.X((u + v) / 2), yf + 0.022, (S.Z_DOOR_HEAD + S.DOOR_FOOT) / 2), use('door_frame'), coll, 0.006))
        for xx, ww in ((a + 0.003, 0.006), (b - 0.003, 0.006)):      # the doorway's painted sides and top
            P.append(part('Door reveal', (ww, 0.082, S.Z_DOOR_HEAD - S.DOOR_FOOT - 0.004), (xx, y - 0.042, (S.Z_DOOR_HEAD + S.DOOR_FOOT) / 2), use('door_frame'), coll))
        P.append(part('Door reveal', (b - a, 0.082, 0.006), ((a + b) / 2, y - 0.042, S.Z_DOOR_HEAD - 0.003), use('door_frame'), coll))
        P.append(part('Door sill', (d1 - d0, 0.05, 0.028), ((a + b) / 2, y - 0.022, S.DOOR_FOOT - 0.012), use('alu'), coll, 0.004))
        # the raised rim round the opening
        P.append(ribbon('Door rim', [(S.X(d0 + 0.004), y, 0.40), (S.X(d0 + 0.004), y, S.Z_DOOR_HEAD + 0.05), (S.X(d1 + 0.045), y, S.Z_DOOR_HEAD + 0.05), (S.X(d1 + 0.045), y, 0.40)], (0, 1, 0), 0.010, use('seam'), coll))
        P.append(rod('Door handrail', 0.016, (a + 0.08, y - 0.25, 0.62), (a + 0.08, y - 0.25, 2.20), use('alu'), coll))
    u, v = S.DOOR_LIGHTS[0][2][0], S.DOOR_LIGHTS[0][3][1]
    P.append(part('Door rail', (v - u, 0.020, 0.045), (S.X((u + v) / 2), yf + 0.022, 1.52), use('door_frame'), coll, 0.008))
    n = S.SIDE_NUMBER
    P.append(side_ring('Side number rubber', rect(S.X(n['d'][1]), S.X(n['d'][0]), *n['z']), 0.03, 0.022, -0.03, 0.008, use('rubber'), 1, coll))
    n = S.SIDE_BLANK
    P.append(side_ring('Side blank rim', rect(S.X(n['d'][1]), S.X(n['d'][0]), *n['z']), 0.03, 0.014, -0.002, 0.007, use(over), 1, coll))
    P.append(part('Fuel flap', (0.13, 0.01, 0.10), (S.X(sum(S.FUEL_RECESS['d']) / 2), -y + 0.044, 0.80), use('paint'), coll, 0.01))
    for h in S.HATCHES:
        outline(*h)
    for side, d, z in S.VENTS:
        P.append(part('Vent', (0.085, 0.014, 0.034), (S.X(d), side * y, z), use(over), coll, 0.006))
        P.append(part('Vent mouth', (0.060, 0.004, 0.014), (S.X(d), side * (y + 0.0075), z - 0.006), use('line'), coll))
    for side, (d0, d1) in ((-1, S.SLATS['d']), (1, (7.75, 7.92))):
        for k in range(3):
            d = d0 + 0.025 + k * 0.045; z0, z1 = S.SLATS['z']; s = -0.045 if side < 0 else 0.045
            P.append(ribbon('Slat', [(S.X(d + s), side * y, z0 + 0.02), (S.X(d), side * y, z1 - 0.02)], (0, side, 0), 0.014, use('seam'), coll))
    l = S.SIDE_LAMP
    for side in (1, -1):
        for k, (w, dep) in enumerate(((0.062, 0.022), (0.046, 0.046))):
            P.append(box_part('Side lamp', (w, dep, l['z'][1] - l['z'][0] - 0.016 * k), (S.X(S.unshape(l['d'], 2.47)), side * (y + dep / 2 - 0.006), sum(l['z']) / 2), use('amber' if k else 'chassis'), coll, 0.018))
    return P


# ── the detail pass ───────────────────────────────────────────────────────────────────────────────────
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
    """the joints between the body's panels, along the sides and round the ends; CMB's black lines; the mudflaps"""
    use = (lambda k: M['clay']) if stage == 'cuts' else (lambda k: M[k])
    P = []
    line = lambda pts, nrm, w=0.009: P.append(ribbon('Panel joint', pts, nrm, w, use('seam'), coll))
    painted = LV.get('lines', ())
    axles = (S.FRONT_AXLE_X, S.REAR_AXLE_X)
    for side in (1, -1):
        on = lambda d, z: (S.X(S.unshape(d, z)), side * S.side_half_width(z), z)
        for which, d, z0, z1 in S.SEAMS_V:
            if which * side < 0:
                continue
            for ax in axles:
                if abs(S.X(d) - ax) < S.ARCH_RADIUS + 0.01 and z0 < 1:
                    z0 = S.WHEEL_RADIUS + math.sqrt((S.ARCH_RADIUS + 0.012) ** 2 - (S.X(d) - ax) ** 2)
            line([on(d, z) for z in steps_of(z0, z1, 10)], (0, side, 0))
        for which, z, d0, d1 in S.SEAMS_H:
            if which * side < 0:
                continue
            gaps = [(S.LENGTH / 2 - b - 0.02, S.LENGTH / 2 - a + 0.05) for a, b in S.NEAR_DOORS if side > 0 and z < S.Z_DOOR_HEAD + 0.05]
            for ax in axles:
                if z < S.WHEEL_RADIUS + S.ARCH_RADIUS:
                    h = math.sqrt(S.ARCH_RADIUS ** 2 - (z - S.WHEEL_RADIUS) ** 2) + 0.01; c = S.LENGTH / 2 - ax; gaps.append((c - h, c + h))
            at = d0
            for a, b in sorted(gaps) + [(d1, d1)]:
                if min(a, d1) - at > 0.04:
                    line([on(d, z) for d in steps_of(at, min(a, d1), max(2, int((min(a, d1) - at) / 0.08)))], (0, side, 0))
                at = max(at, b)
        for ax in axles:
            P.append(part('Mudflap', (0.012, 0.36, 0.26), (ax - S.ARCH_RADIUS - 0.02, side * (S.WIDTH / 2 - 0.2), 0.37), use('tyre'), coll))
        # the edge of the engine box, on the body's side panel
        pts = S.COWL['seam']
        P.append(ribbon('Cowl joint', [(S.X(d), side * S.WIDTH / 2, z) for d, z in pts], (0, side, 0), 0.013, use('seam'), coll))
    for z in painted:      # right round: in short lengths at the corners
        w = S.side_half_width(z)
        near = [-0.006] + [0.0045 * i for i in range(48)]
        along = [S.REAR_X + e for e in near] + steps_of(S.REAR_X + 0.23, S.FRONT_X - 0.23, 150) + [S.FRONT_X - e for e in reversed(near)]
        across = [-w + e for e in near] + steps_of(-w + 0.23, w - 0.23, 40) + [w - e for e in reversed(near)]
        for side in (1, -1):
            P.append(ribbon('Black line', [(x, side * (w + 0.002), z) for x in along], (0, side, 0), 0.024, use('line'), coll))
        for x, nx in ((S.FRONT_X + 0.002, 1), (S.REAR_X - 0.002, -1)):
            P.append(ribbon('Black line', [(x, y, z) for y in across], (nx, 0, 0), 0.024, use('line'), coll))
    # the front's joints and the back's
    j = S.FRONT_JOINTS
    w = S.WIDTH / 2 - 0.004
    for z in j['z']:
        line([(S.FRONT_X, y, z) for y in steps_of(-w, w, 60)], (1, 0, 0))
    for sg in (-1, 1):
        line([(S.FRONT_X, sg * j['y'], z) for z in steps_of(0.35, j['z'][1], 14)], (1, 0, 0))
        line([(S.FRONT_X, sg * j['upper_y'], z) for z in steps_of(2.41, 3.22, 14)], (1, 0, 0))
        line([(S.REAR_X, sg * S.REAR_JOINT_Y, z) for z in steps_of(2.28, 3.22, 10)], (-1, 0, 0))
    return P


def bumpers(M, coll, stage):
    """the engine box's fittings, laid on it as it is: its two ribs, the black channel, the engine's cover, the louvred door, the radiator's
    bars, the lamps; the front's towing eyes"""
    use = (lambda k: M['clay']) if stage == 'cuts' else (lambda k: M[k])
    y, rx = S.WIDTH / 2, S.REAR_X
    P = []
    for z0, z1 in S.RIBS:      # a rib follows the box's plan, round-faced
        plan = [(x, yy) for x, yy in cowl_plan(0.0) if x < S.X(8.86)]
        plan = [(S.X(8.665), y)] + plan + [(S.X(8.665), -y)]
        bm = bmesh.new(); rows = []
        for i, (x, yy) in enumerate(plan):
            a, b = Vector(plan[max(0, i - 1)]), Vector(plan[min(len(plan) - 1, i + 1)])
            t = (b - a).normalized(); nrm = Vector((t.y, -t.x))
            rows.append([bm.verts.new((x + nrm.x * o, yy + nrm.y * o, z)) for o, z in ((-0.01, z0), (0.012, z0), (0.022, z0 + 0.018), (0.022, z1 - 0.018), (0.012, z1), (-0.01, z1))])
        for a, b in zip(rows, rows[1:]):
            for i in range(6):
                j = (i + 1) % 6; bm.faces.new((a[i], a[j], b[j], b[i]))
        bm.faces.new(rows[0]); bm.faces.new(list(reversed(rows[-1])))
        P.append(mesh_object('Rib', bm, use('paint'), coll))
    (d0, d1), (z0, z1) = S.REAR_BAR['d'], S.REAR_BAR['z']
    P.append(part('Rear bar', (d1 - d0 + 0.03, 2 * y + 0.02, z1 - z0), (S.X((d0 + d1) / 2 + 0.015), 0, (z0 + z1) / 2), use('bumper'), coll, 0.010))
    # the engine's cover: its joint, the raised panel, the handle, the hinges at the top
    c = S.ENGINE_COVER
    pts = finely(round_poly(rect(-c['y'], c['y'], *c['z']), 0.09))
    P.append(ribbon('Cover joint', [(rx, yy, z) for yy, z in pts + pts[:1]], (-1, 0, 0), 0.011, use('seam'), coll))
    py, pz0, pz1 = c['panel']
    P.append(rr_ring('Cover panel', -py, py, pz0, pz1, 0.03, 0.022, rx - 0.012, rx + 0.004, use('paint'), coll))
    P.append(part('Cover catch', (0.012, 0.17, 0.075), (rx - 0.002, 0.0, 0.700), use('chassis'), coll, 0.008))
    P.append(part('Cover handle', (0.03, 0.11, 0.020), (rx - 0.012, 0.0, 0.690), use('alu'), coll, 0.008))
    # the nearside's louvred door
    l = S.LOUVRE_DOOR
    pts = finely(round_poly([(S.X(d), z) for d, z in rect(*l['d'], *l['z'])], 0.09), 0.1)
    P.append(ribbon('Louvre door joint', [(x, y, z) for x, z in pts + pts[:1]], (0, 1, 0), 0.012, use('seam'), coll))
    for a, b in l['rows']:
        P.append(rr_side('Louvre panel', l['slats'][0][0] - 0.02, l['slats'][1][1] + 0.02, a, b, y, use('paint'), coll))
        for u, v in l['slats']:
            for k in range(4):
                z = a + 0.035 + k * (b - a - 0.07) / 3
                P.append(part('Louvre', (v - u, 0.018, 0.016), (S.X((u + v) / 2), y + 0.004, z + 0.012), use('paint'), coll, 0.004))
                P.append(part('Louvre mouth', (v - u - 0.02, 0.008, 0.014), (S.X((u + v) / 2), y + 0.002, z - 0.003), use('line'), coll))
    P.append(side_ring('Radiator frame', [(S.X(d), z) for d, z in S.GRILLE], 0.03, 0.018, -0.03, 0.008, use('paint'), -1, coll))
    d0, d1, z0, z1 = S.GRILLE[1][0] + 0.045, S.GRILLE[0][0] - 0.035, S.GRILLE[0][1], S.GRILLE[2][1]
    for d in steps_of(d0, d1, 9):
        P.append(part('Radiator bar', (0.013, 0.022, z1 - z0 - 0.03), (S.X(d), -y + 0.014, (z0 + z1) / 2), use('grille_bar'), coll, 0.004))
    t = S.TAIL_LIGHTS      # from the top: a red reflector, amber, two red, white
    for sg in (-1, 1):
        P.append(rod('Reflector', 0.044, (rx + 0.01, sg * t['y'], t['z'][0]), (rx - 0.010, sg * t['y'], t['z'][0]), use('chassis'), coll, 6))
        P.append(rod('Reflector', 0.036, (rx + 0.01, sg * t['y'], t['z'][0]), (rx - 0.014, sg * t['y'], t['z'][0]), use('tail'), coll, 6))
        for z, mat in zip(t['z'][1:], ('amber', 'tail', 'tail', 'head_lens')):
            P.append(rod('Tail lamp base', t['r'] + 0.010, (rx + 0.01, sg * t['y'], z), (rx - 0.012, sg * t['y'], z), use('alu'), coll, 28))
            bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=t['r'], location=(rx - 0.012, sg * t['y'], z))
            o = bpy.context.object; o.name = 'Tail lamp'; o.scale = (0.7, 1, 1); o.data.materials.append(use(mat)); link_only(o, coll); P.append(o)
    # the ledge over the engine box, along the wall
    P.append(part('Wall ledge', (0.030, 2 * y - 0.03, 0.035), (S.WALL_X - 0.010, 0, S.COWL['top'] + 0.022), use('paint'), coll, 0.010))
    P.append(part('Cover hinge', (0.05, 0.13, 0.03), (S.WALL_X - 0.04, -0.62, S.COWL['top'] + 0.020), use('chassis'), coll, 0.006))
    return P


def rr_side(name, d0, d1, z0, z1, y, mat, coll):
    """a thin raised rim on the nearside"""
    return side_ring(name, rect(S.X(d1), S.X(d0), z0, z1), 0.02, 0.010, -0.002, 0.005, mat, 1, coll)


def front_and_back(M, coll, stage):
    use = (lambda k: M['clay']) if stage == 'cuts' else (lambda k: M[k])
    rx, wx = S.REAR_X, S.WALL_X
    P = []
    p, w = S.REAR_PANEL, S.REAR_UPPER_WINDOW
    back = rx - p['proud']
    P.append(rr_ring('Rear upper gasket', -w['y'], w['y'], *w['z'], 0.10, 0.030, back - 0.008, rx + 0.014, use('rubber'), coll))
    P.append(rr_ring('Rear upper frame', -w['y'] + 0.026, w['y'] - 0.026, w['z'][0] + 0.026, w['z'][1] - 0.026, 0.08, 0.016, back, rx + 0.014, use('alu'), coll))
    P.append(part('Rear upper rail', (0.018, 2 * w['y'] - 0.06, 0.020), (rx + 0.004, 0, w['z'][0] + 0.115), use('alu'), coll))
    for y in (-0.36, 0.0, 0.36):
        P.append(part('Rear upper bar', (0.018, 0.020, w['z'][1] - w['z'][0] - 0.16), (rx + 0.004, y, (w['z'][0] + w['z'][1]) / 2 + 0.05), use('alu'), coll))
    def up(grow):      # up one side, over, down the other
        o = exit_outline(grow); o = o[1:] + o[:1]
        return [(a[0] + (b[0] - a[0]) * i / 12, a[1] + (b[1] - a[1]) * i / 12) for a, b in zip(o, o[1:]) for i in range(12)] + o[-1:]
    P.append(ribbon('Exit joint', [(back - 0.002, y, z) for y, z in up(-0.006)], (-1, 0, 0), 0.012, use('seam'), coll))
    P.append(part('Exit rail', (0.004, 2 * p['foot'] - 0.05, 0.008), (back - 0.001, 0, 3.425), use('seam'), coll))
    for off in (0.010, 0.005, 0.0):
        P.append(ribbon('Exit gutter', [(rx - 0.004 - off, y, z) for y, z in up(0.030)], (-1, 0, 0), 0.010 + (0.010 - off), use('paint_roof'), coll))
    for y in (-0.60, 0.0, 0.60):
        P.append(part('Exit hinge', (0.016, 0.07, 0.022), (back - 0.004, y, p['z'][1] - 0.018), use('paint_roof'), coll, 0.005))
    P.append(part('Exit handle', (0.020, 0.022, 0.10), (back - 0.010, -0.755, 3.56), use('chassis'), coll, 0.006))
    n = S.REAR_NUMBER
    P.append(rr_ring('Rear number rubber', *n['y'], *n['z'], 0.05, 0.026, rx - 0.010, rx + 0.05, use('rubber'), coll))
    h = S.REAR_PLATE; r = (h['z'][1] - h['z'][0]) / 2 - 0.001
    P.append(rr_prism('Plate surround', -h['y'], h['y'], *h['z'], r, rx - 0.010, rx + 0.004, use('chassis'), coll))
    P.append(rr_prism('Rear plate', -h['y'] + 0.016, h['y'] - 0.016, h['z'][0] + 0.016, h['z'][1] - 0.016, r - 0.016, rx - 0.014, rx, use('plate_rear'), coll))
    w = S.REAR_LOWER_WINDOW
    P.append(rr_ring('Rear lower gasket', -w['y'], w['y'], *w['z'], 0.11, 0.034, wx - 0.010, wx + 0.03, use('rubber'), coll))
    # chassis: the Gardner across the back, the shaft forward of it, the tanks between the axles
    for ax in (S.FRONT_AXLE_X, S.REAR_AXLE_X):
        P.append(rod('Axle', 0.07, (ax, -1.0, S.WHEEL_RADIUS), (ax, 1.0, S.WHEEL_RADIUS), use('chassis'), coll))
    P.append(part('Differential', (0.40, 0.40, 0.35), (S.REAR_AXLE_X, 0.35, S.WHEEL_RADIUS), use('chassis'), coll, 0.03))
    P.append(part('Fuel tank', (1.0, 0.45, 0.30), (S.X(3.6), -0.82, 0.50), use('chassis'), coll, 0.04))
    P.append(part('Battery box', (0.7, 0.40, 0.28), (S.X(3.3), 0.85, 0.50), use('chassis'), coll, 0.02))
    for y in (-0.45, 0.45):
        P.append(part('Frame rail', (S.LENGTH - 1.2, 0.10, 0.20), (0, y, 0.43), use('chassis'), coll))
    P.append(part('Engine foot', (0.55, 1.6, 0.16), (S.X(9.02), 0, 0.33), use('chassis'), coll, 0.04))
    P.append(rod('Exhaust', 0.05, (S.X(8.9), -0.6, 0.30), (S.X(9.36), -0.85, 0.30), use('chassis'), coll))
    return P


def interior(M, coll):
    """Two saloons, seen through the glass: floors, ceilings, seats, the stairs, the cab, poles and lights."""
    P = []
    fx, rx = S.FRONT_X, S.REAR_X
    ZL, ZU = 0.62, 2.50            # the two floors
    iw = S.WIDTH / 2 - 0.09
    back = S.WALL_X + 0.05
    stair = (S.X(S.STAIRS[1]), S.X(S.STAIRS[0]))
    P.append(part('Lower floor', (fx - back - 0.25, 2 * iw, 0.06), ((fx + back) / 2 - 0.12, 0, ZL - 0.03), M['floor'], coll))
    P.append(part('Lower ceiling', (fx - back - 0.45, 2 * iw, 0.06), ((fx + back) / 2 - 0.20, 0, ZU - 0.09), M['ceiling'], coll))
    P.append(part('Upper floor', (S.LENGTH - 0.75, 2 * iw, 0.02), (0, 0, ZU - 0.01), M['floor'], coll))
    P.append(part('Upper ceiling', (S.LENGTH - 1.0, 1.80, 0.03), (0.0, 0, 4.24), M['ceiling'], coll))
    for side in (1, -1):
        y = side * iw
        doors = sorted(S.NEAR_DOORS) if side > 0 else [(S.X(0.3), S.X(0.2))]
        edge = back
        for a, b in doors + [(fx - 0.25, fx)]:
            if a - edge > 0.05:
                P.append(part('Lining', (a - edge, 0.01, S.Z_LOWER_SILL - 1.12), ((a + edge) / 2, y, (S.Z_LOWER_SILL + 1.12) / 2), M['ceiling'], coll))
            edge = max(edge, b)
        P.append(part('Lining', (S.LENGTH - 1.0, 0.01, S.Z_UPPER_SILL - ZU), (0, side * (iw - 0.03), (S.Z_UPPER_SILL + ZU) / 2), M['ceiling'], coll))
        for zc, dx in ((ZU - 0.125, 0.3), (4.215, 0.0)):
            P.append(part('Ceiling light', (S.LENGTH - 1.8, 0.08, 0.01), (dx, side * 0.55, zc), M['lamp'], coll))
        for ax in (S.FRONT_AXLE_X, S.REAR_AXLE_X):
            P.append(part('Wheel well', (1.16, 0.02, 0.80), (ax, side * (S.WIDTH / 2 - 0.52), 0.66), M['wheelwell'], coll))
            P.append(part('Wheel box', (1.25, 0.42, 0.55), (ax, side * (iw - 0.21), ZL + 0.27), M['wheelwell'], coll, 0.03))

    def seat(x, y, zf, wdt=0.86):
        P.append(part('Seat', (0.42, wdt, 0.10), (x, y, zf + 0.42), M['seat'], coll, 0.03))
        P.append(part('Seat back', (0.08, wdt, 0.55), (x - 0.22, y, zf + 0.72), M['seat'], coll, 0.03, rot=(0, math.radians(-8), 0)))
        P.append(part('Seat frame', (0.06, 0.06, 0.38), (x - 0.05, y, zf + 0.19), M['chassis'], coll))
        P.append(part('Grab rail', (0.03, wdt - 0.08, 0.03), (x - 0.27, y, zf + 1.02), M['alu'], coll, 0.008))
    # upper deck: rows down both sides, none over the stairs, a bench at the back
    x = fx - 0.95
    while x > rx + 1.2:
        seat(x, 0.62, ZU)
        if not (stair[0] - 0.2 < x < stair[1] + 0.3):
            seat(x, -0.62, ZU)
        x -= 0.74
    seat(rx + 0.62, 0.0, ZU, wdt=1.9)
    # lower deck: the cab, the seats between the doors, the stairs, then the back
    P.append(part('Cab partition', (0.03, 0.98, 1.0), (S.X(1.72), -0.64, ZL + 0.5), M['ceiling'], coll))
    P.append(part('Dashboard', (0.30, 1.05, 0.28), (fx - 0.36, -0.58, 1.18), M['chassis'], coll, 0.03))
    P.append(part('Driver seat', (0.45, 0.50, 0.10), (fx - 1.08, -0.62, ZL + 0.45), M['seat'], coll, 0.03))
    P.append(part('Driver seat back', (0.08, 0.50, 0.60), (fx - 1.33, -0.62, ZL + 0.80), M['seat'], coll, 0.03, rot=(0, math.radians(-12), 0)))
    bpy.ops.mesh.primitive_torus_add(major_radius=0.25, minor_radius=0.018, location=(fx - 0.62, -0.62, 1.42), rotation=(0, math.radians(-35), 0))
    o = bpy.context.object; o.name = 'Steering wheel'; o.data.materials.append(M['chassis']); link_only(o, coll); P.append(o)
    P.append(rod('Steering column', 0.03, (fx - 0.62, -0.62, 1.42), (fx - 0.42, -0.62, 1.0), M['chassis'], coll))
    P.append(part('Fare box', (0.28, 0.28, 0.80), (S.X(0.95), 0.05, ZL + 0.45), M['chassis'], coll, 0.02))
    for x in (S.X(2.55), S.X(3.25)):
        seat(x, 0.62, ZL)
    for x in (S.X(2.10), S.X(2.80), S.X(3.50)):
        seat(x, -0.62, ZL)
    x = S.X(5.60)
    while x > back + 0.7:
        seat(x, 0.62, ZL)
        seat(x, -0.62, ZL)
        x -= 0.74
    seat(back + 0.35, 0.0, ZL + 0.12, wdt=2.1)
    n = 9
    run, rise = (stair[1] - stair[0]) / n, (ZU - ZL) / n
    for i in range(n):
        top = ZL + (i + 1) * rise
        P.append(part('Stair', (run + 0.005, 0.60, top - ZL), (stair[1] - (i + 0.5) * run, -(iw - 0.30), (ZL + top) / 2), M['floor'], coll))
    P.append(part('Stair screen', (stair[1] - stair[0], 0.02, 1.0), ((stair[0] + stair[1]) / 2, -(iw - 0.64), ZU + 0.5), M['ceiling'], coll))
    for d in (1.65, 3.70, 5.10, 6.6, 7.9):
        P.append(rod('Pole', 0.018, (S.X(d), 0.22, ZL), (S.X(d), 0.22, ZU - 0.12), M['alu'], coll))
    for d in (1.2, 3.0, 5.6, 7.6):
        P.append(rod('Pole', 0.018, (S.X(d), 0.22, ZU), (S.X(d), 0.22, 4.22), M['alu'], coll))
    for side in (1, -1):
        P.append(rod('Ceiling rail', 0.014, (back + 0.4, side * 0.28, ZU - 0.24), (fx - 1.7, side * 0.28, ZU - 0.24), M['alu'], coll))
        P.append(rod('Ceiling rail', 0.014, (rx + 0.7, side * 0.28, 4.12), (fx - 0.8, side * 0.28, 4.12), M['alu'], coll))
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


# ── the front, in detail ─────────────────────────────────────────────────────────────────────────────
FRONT = {}
FRONT['dest_blind'], FRONT['dest_number'] = ((y0 + 0.022, y1 - 0.022, z0 + 0.022, z1 - 0.022) for y0, y1, z0, z1 in BOXES)
ROUTE = S.BUSES.get(LIVERY, S.BUSES['cmb'])
FLEET, PLATE = ROUTE['fleet'], ROUTE['plate']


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
    rows = ((ROUTE['en'], en_font, h * 0.27), (ROUTE['zh'], zh_font, h * 0.67))
    for text, font, cy in rows:
        font = font.font_variant(size=int(font.size * min(1.0, 0.92 * w / d.textlength(text, font=font))))
        bw = d.textlength(text, font=font)
        d.text(((w - bw) / 2, cy), text, font=font, fill=(240, 240, 232), anchor='lm')
    blind = os.path.join(tex, 'blind_destination.png'); im.save(blind)
    y0, y1, z0, z1 = FRONT['dest_number']
    w, h = 330, int(330 * (z1 - z0) / (y1 - y0))
    im = Image.new('RGB', (w, h), LV.get('blind', (12, 12, 12))); d = ImageDraw.Draw(im)
    num_font = num_font.font_variant(size=int(300 * min(0.86 * h / 219, 0.78 * w / d.textlength(ROUTE['number'], font=num_font))))      # (219: a 300 figure's height)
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
        vs = [bm.verts.new((fx - 0.014, y, z)) for y, z in ((y0, z0), (y1, z0), (y1, z1), (y0, z1))]
        f = bm.faces.new(vs); f.material_index = k
        for loop in f.loops:
            loop[uv].uv = ((loop.vert.co.y - y0) / (y1 - y0), (loop.vert.co.z - z0) / (z1 - z0))
    me = bpy.data.meshes.new('DMS blinds'); bm.to_mesh(me); bm.free()
    me.materials.append(image_material('Blind destination', blind))
    me.materials.append(image_material('Blind number', number))
    o = bpy.data.objects.new('DMS blinds', me); coll.objects.link(o)
    return o


def front_detail(M, coll, stage):
    use = (lambda k: M['clay']) if stage == 'cuts' else (lambda k: M[k])
    fx = S.FRONT_X
    P = []
    s = S.SCREEN; z0, z1 = s['z']
    half = lambda s, z: s['foot'] + (s['head'] - s['foot']) * (z - s['z'][0]) / (s['z'][1] - s['z'][0])
    P.append(front_ring('Screen rubber', screen_outline(s), s['corner'], 0.036, fx - 0.032, fx + 0.008, use('rubber'), coll))
    P.append(front_ring('Screen frame', screen_outline(s, 0.032), s['corner'] - 0.02, 0.018, fx - 0.032, fx + 0.001, use('alu'), coll))
    P.append(front_strip('Screen mullion', (0, z0 + 0.035), (0, z1 - 0.035), s['mullion'], fx - 0.031, fx + 0.001, use('alu'), coll))
    z = z0 + 0.175      # the driver's pane sits on a low bar; the other pane has an opening light at the head
    P.append(front_strip('Screen bar', (-half(s, z) + 0.045, z), (-0.01, z), 0.024, fx - 0.031, fx - 0.002, use('alu'), coll))
    z = z1 - 0.200
    P.append(front_strip('Screen bar', (0.01, z), (half(s, z) - 0.045, z), 0.020, fx - 0.031, fx - 0.002, use('alu'), coll))
    s = S.UPPER_SCREEN; z0, z1 = s['z']
    P.append(front_ring('Upper rubber', screen_outline(s), s['corner'], 0.032, fx - 0.032, fx + 0.008, use('rubber'), coll))
    P.append(front_ring('Upper frame', screen_outline(s, 0.028), s['corner'] - 0.02, 0.014, fx - 0.032, fx - 0.001, use('alu'), coll))
    P.append(front_strip('Upper mullion', (0, z0 + 0.03), (0, z1 - 0.03), s['mullion'], fx - 0.031, fx, use('alu'), coll))
    for sg in (-1, 1):
        for z in (s['bar'], z1 - 0.045):
            P.append(front_strip('Upper light', (sg * 0.02, z), (sg * (half(s, z) - 0.05), z), 0.020, fx - 0.031, fx - 0.001, use('alu'), coll))
    y0, y1, z0, z1 = BOX_PANEL
    if LIVERY == 'kmb':      # one long black box
        P.append(rr_ring('Box panel rim', y0, y1, z0, z1, 0.05, 0.046, fx - 0.004, fx + 0.009, use('rubber'), coll))
        P.append(front_strip('Box divider', (0.178, z0 + 0.03), (0.178, z1 - 0.03), 0.056, fx - 0.004, fx + 0.009, use('rubber'), coll))
    else:
        P.append(rr_ring('Box panel rim', y0, y1, z0, z1, 0.05, 0.014, fx - 0.004, fx + 0.008, use('paint_roof'), coll))
        P.append(part('Box ledge', (0.018, y1 - y0, 0.016), (fx + 0.004, (y0 + y1) / 2, z0), use('paint_roof'), coll, 0.004))
    for box in BOXES:
        P.append(rr_ring('Destination rubber', *box, 0.045, 0.022, fx - 0.04, fx + 0.008, use('rubber'), coll))

    def wiper(pivot, tip, back=0.2):
        n = 6; a, b = Vector(pivot), Vector(tip)
        for k in range(n):      # in short lengths, to lie along the curved glass
            P.append(rod('Wiper arm', 0.008, a + (b - a) * k / n, a + (b - a) * (k + 1) / n, use('chassis'), coll, 8))
        side = (b - a).cross(Vector((1, 0, 0))).normalized() * 0.018
        for k in range(1, n):
            P.append(rod('Wiper blade', 0.010, a + (b - a) * k / n + side, a + (b - a) * (k + 1) / n + side, use('rubber'), coll, 8))
        P.append(rod('Wiper pivot', 0.022, a - Vector((0.03, 0, 0)), a + Vector((0.012, 0, 0)), use('chassis'), coll, 16))
    wiper((fx + 0.020, -0.66, 2.305), (fx + 0.020, -0.20, 2.02))
    wiper((fx + 0.020, 0.10, 1.365), (fx + 0.020, 0.66, 1.300))

    def lamp(name, y, z, r, lens, x=fx - 0.048, bezel=0.020):
        """a round lamp: housing, reflector, a domed lens, a chrome ring in a raised painted rim"""
        turn = (0, math.radians(90), 0)
        def add(o, n, mat):
            o.name = name + ' ' + n; o.data.materials.append(use(mat)); link_only(o, coll); P.append(o)
        bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=r + 0.012, depth=0.04, location=(x + 0.03, y, z), rotation=turn); add(bpy.context.object, 'housing', 'chassis')
        bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=r, location=(x + 0.050, y, z))
        o = bpy.context.object; o.scale = (0.22, 1, 1); add(o, 'lens', lens)
        bpy.ops.mesh.primitive_torus_add(major_radius=r + 0.006, minor_radius=0.011, major_segments=40, minor_segments=8, location=(x + 0.055, y, z), rotation=turn); add(bpy.context.object, 'ring', 'alu')
        bpy.ops.mesh.primitive_torus_add(major_radius=r + 0.012 + bezel / 2, minor_radius=bezel, major_segments=40, minor_segments=8, location=(x + 0.045, y, z), rotation=turn); add(bpy.context.object, 'rim', 'paint')
    h, i = S.HEADLIGHTS, S.SIDELIGHTS
    for sg in (-1, 1):
        lamp('Headlamp', sg * h['y'], h['z'], h['r'], 'head_lens')
        lamp('Side light', sg * i['y'], i['z'], i['r'], 'head_lens', bezel=0.010)
        # the mirrors: long oval heads on bent arms from the front corners
        y = S.WIDTH / 2
        a, b, c = (fx - 0.16, sg * (y - 0.01), 2.30), (fx - 0.10, sg * (y + 0.12), 2.34), (fx - 0.06, sg * (y + 0.13), 2.16)
        P.append(rod('Mirror arm', 0.012, a, b, use('mirror'), coll)); P.append(rod('Mirror arm', 0.012, b, c, use('mirror'), coll))
        for n, wd, ht, dep, xm, mat in (('head', 0.092, 0.150, 0.030, 0.050, 'mirror'), ('glass', 0.078, 0.134, 0.006, 0.076, 'mirror_glass')):      # ovals
            bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=1.0, location=(fx - xm, sg * (y + 0.13), 2.11))
            o = bpy.context.object; o.name = 'Mirror ' + n; o.scale = (dep, wd, ht); o.data.materials.append(use(mat)); link_only(o, coll); P.append(o)
        P.append(part('Bolt', (0.006, 0.03, 0.03), (fx + 0.002, sg * 0.72, 0.62), use('seam'), coll))
    P.append(part('Binnacle', (0.14, 0.46, 0.14), (fx - 0.42, -0.62, 1.40), use('chassis'), coll, 0.03))
    return P


# ── step 4: bevels and smooth normals ────────────────────────────────────────────────────────────────
def shape_ends(objs):
    """every point through the spec's shape(): the plan corners, the ends' profiles, the brow, the curved screen"""
    for o in objs:
        if o.type != 'MESH':
            continue
        mw = o.matrix_world; inv = mw.inverted()
        if o.name.startswith('DMS body'):
            # the glass and the other cut faces are single big faces: a cut every few centimetres across the front, up and down too
            bm = bmesh.new(); bm.from_mesh(o.data)
            planes = [((0, i * 0.08 + 0.001, 0), (0, 1, 0)) for i in range(-15, 16)] + [((0, 0, 1.40 + 0.05 * i), (0, 0, 1)) for i in range(18)] + [((0, 0, 3.34 + 0.08 * i), (0, 0, 1)) for i in range(8)]
            for co, no in planes:
                fs = [f for f in bm.faces if f.calc_center_median().x > S.X(0.12) and f.calc_center_median().z > 1.3 and f.calc_area() > 0.004 and abs(f.normal.x) > 0.5]
                geom = list({v for f in fs for v in f.verts}) + list({e for f in fs for e in f.edges}) + fs
                bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-4, plane_co=co, plane_no=no)
            bm.to_mesh(o.data); bm.free()
        for v in o.data.vertices:
            v.co = inv @ Vector(S.shape(*(mw @ v.co)))
        o.data.update()


def paint_bands(body):
    """the upper colour, above a level line cut round the finished shape; `step`: a higher line round the front"""
    mi = {k: i for i, k in enumerate(MAT_ORDER)}
    step = LV.get('step') or dict(side=LV.get('z_roof', 9.0), front=LV.get('z_roof', 9.0), d=0.0)
    bm = bmesh.new(); bm.from_mesh(body.data)
    for co, no in (((0, 0, step['side']), (0, 0, 1)), ((0, 0, step['front']), (0, 0, 1)), ((S.X(step['d']), 0, 0), (1, 0, 0))):
        across = [(v.co - Vector(co)).dot(Vector(no)) for v in bm.verts]
        bm.verts.index_update()
        near = lambda f: no[2] or 2.2 < f.calc_center_median().z < 2.5
        fs = [f for f in bm.faces if f.material_index == mi['paint'] and min(across[v.index] for v in f.verts) < -1e-5 and max(across[v.index] for v in f.verts) > 1e-5 and near(f)]
        geom = list({v for f in fs for v in f.verts}) + list({e for f in fs for e in f.edges}) + fs
        bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-5, plane_co=co, plane_no=no)
    for f in bm.faces:
        c = f.calc_center_median()
        if f.material_index == mi['paint'] and c.z > (step['front'] if S.LENGTH / 2 - c.x < step['d'] else step['side']):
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


def kmb_crest(n=256):
    """KMB's old round badge as the four-view has it: a green wreath on cream, a red wheel of nine in the middle, simplified"""
    from PIL import Image, ImageDraw
    k = n * 4; c = k / 2
    im = Image.new('RGBA', (k, k)); d = ImageDraw.Draw(im)
    disc = lambda r, fill: d.ellipse((c - r * c, c - r * c, c + r * c, c + r * c), fill=(*fill, 255))
    green, cream, red = S.INK['green'], S.INK['cream'], S.INK['red']
    for i in range(20):
        a = 2 * math.pi * i / 20; x, y = c + 0.80 * c * math.sin(a), c - 0.80 * c * math.cos(a); r = 0.17 * c
        d.ellipse((x - r, y - r, x + r, y + r), fill=(*green, 255))
    disc(0.84, green); disc(0.70, cream); disc(0.60, green); disc(0.44, cream)
    w = 0.075 * c
    for a in (0, math.pi / 2):
        x, y = 0.34 * c * math.cos(a), 0.34 * c * math.sin(a); d.line((c - x, c - y, c + x, c + y), fill=(*red, 255), width=int(2 * w))
    d.ellipse((c - 0.36 * c, c - 0.36 * c, c + 0.36 * c, c + 0.36 * c), outline=(*red, 255), width=int(w))
    d.polygon([(c - 0.62 * c, c + 0.72 * c), (c + 0.62 * c, c + 0.72 * c), (c + 0.72 * c, c + 0.98 * c), (c - 0.72 * c, c + 0.98 * c)], fill=(*green, 255))
    return im.resize((n, n), Image.LANCZOS)


def lettering(coll):
    """the marks as flat pieces just off the skin, each with its own picture; they go through shape() with the body"""
    import markings as K
    from PIL import Image, ImageDraw, ImageFilter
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
            return (S.FRONT_X + off, t, h) if face == 'front' else (S.REAR_X - off, t, h)
        vs = [[bm.verts.new(at(i, j)) for j in range(nv + 1)] for i in range(nu + 1)]
        for i in range(nu):
            for j in range(nv):
                f = bm.faces.new((vs[i][j], vs[i + 1][j], vs[i + 1][j + 1], vs[i][j + 1]))
                for loop, (p, q) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))):
                    loop[uv].uv = (p / nu, q / nv)
        objs.append(mesh_object('Lettering ' + name, bm, decal_material('Lettering ' + name, path), coll))

    bold = lambda im: Image.merge('RGBA', (*im.split()[:3], im.split()[3].filter(ImageFilter.MaxFilter(5))))      # painted with a broad brush
    if LIVERY != 'kmb':
        bus = K.china_motor_bus(I['white'])
        fleet = K.text([(FLEET, K.LATIN, 0.95, 0.5, 0.5)], (420, 128), I['white'])
        h = 1.06 * bus.height / bus.width
        lay('cmb_near', bus, 'near', (0.36, 1.42), (2.372, 2.372 + h))
        lay('cmb_off', bus, 'off', (1.44, 0.38), (2.375, 2.375 + h))
        lay('fleet_near', fleet, 'near', (1.605, 1.915), (1.565, 1.660))
        lay('fleet_off', fleet, 'off', (1.840, 1.520), (1.600, 1.698))
        lay('fleet_front', fleet, 'front', (-1.020, -0.700), (1.208, 1.306))
        lay('fleet_rear', fleet, 'rear', (1.080, 0.760), (2.400, 2.498))
        crest = K.crest()
        lay('crest_near', crest, 'near', (3.050, 3.300), (0.940, 1.190))
        lay('crest_off', crest, 'off', (4.525, 4.275), (1.040, 1.290))
        lay('entrance', bold(K.text([('上', K.CHINESE, 0.9, 0.5, 0.5)], (160, 160), I['white'])), 'near', (2.020, 2.240), (1.190, 1.410))
        lay('exit', bold(K.text([('落', K.CHINESE, 0.9, 0.5, 0.5)], (160, 160), I['white'])), 'near', (5.300, 5.520), (1.170, 1.390))
        lay('capacity', K.text([('LICENSED PASSENGER CAPACITY', K.LATIN, 0.36, 0.5, 0.26), ('乘客限額  上層  下層  企位', K.CHINESE, 0.36, 0.5, 0.74)], (900, 130), I['red']), 'near', (2.340, 2.980), (1.330, 1.420))
        lay('emergency', K.text([('EMERGENCY EXIT 太平門', K.CHINESE, 0.60, 0.5, 0.5)], (900, 110), I['red']), 'off', (8.480, 8.080), (1.350, 1.399))
    else:
        kmb = K.text([('KMB', K.LATIN, 0.9, 0.5, 0.5)], (900, 300), I['cream']); kmb = bold(kmb.crop(kmb.getbbox()).resize((900, 270)))      # wide, as drawn
        lay('kmb_off', kmb, 'off', (4.840, 4.040), (1.740, 1.985))
        lay('kmb_rear', kmb, 'rear', (0.400, -0.400), (1.045, 1.285))
        crest = kmb_crest()
        lay('crest_near', crest, 'near', (5.880, 6.140), (0.980, 1.240))
        lay('crest_off', crest, 'off', (5.180, 4.920), (0.980, 1.240))
        lay('crest_front', crest, 'front', (-0.080, 0.080), (1.182, 1.342))
        sign = lambda zh, en, ink: bold(K.text([(zh, K.CHINESE, 0.88, 0.20, 0.5), (en, K.LATIN, 0.26, 0.68, 0.76)], (520, 190), ink))
        lay('entrance', sign('上', 'ENTRANCE', I['green']), 'near', (0.560, 1.040), (2.395, 2.570))
        lay('exit', sign('落', 'EXIT', I['red']), 'near', (4.150, 4.630), (2.395, 2.570))
        for name, zh, en, ink, d, z in (('entrance_side', '上', 'ENTRANCE', I['green'], (1.610, 1.800), (0.930, 1.155)), ('exit_side', '落', 'EXIT', I['red'], (5.300, 5.500), (1.160, 1.395))):
            tile = Image.new('RGBA', (256, 300)); ImageDraw.Draw(tile).rectangle((0, 0, 255, 238), fill=(*I['cream'], 255))
            tile.alpha_composite(bold(K.text([(zh, K.CHINESE, 0.66, 0.5, 0.39)], (256, 300), ink))); tile.alpha_composite(K.text([(en, K.LATIN, 0.15, 0.5, 0.90)], (256, 300), I['cream']))
            lay(name, tile, 'near', d, z)
        lay('capacity', K.text([('LICENSED PASSENGER CAPACITY', K.LATIN, 0.36, 0.5, 0.26), ('乘客限額  上層  下層  企位', K.CHINESE, 0.36, 0.5, 0.74)], (900, 130), I['cream']), 'near', (2.040, 2.620), (1.350, 1.434))
        square = Image.new('RGBA', (256, 256), (*I['red'], 255)); d = ImageDraw.Draw(square)      # the red squares at the corners, as drawn
        d.ellipse((74, 42, 182, 150), outline=(*I['white'], 255), width=26); d.polygon([(100, 158), (156, 158), (196, 214), (60, 214)], fill=(*I['white'], 255))
        for face, sg in (('front', 1), ('front', -1), ('rear', -1), ('rear', 1)):
            y0, y1 = sorted((sg * 0.840, sg * 1.080), reverse=face == 'rear')
            lay(f'square_{face}_{"near" if sg > 0 else "off"}', square, face, (y0, y1), (2.620, 2.860))
        fleet = K.text([(FLEET, K.LATIN, 0.95, 0.5, 0.5)], (300, 128), I['red'])
        lay('fleet_front', fleet, 'front', (-0.110, 0.110), (2.480, 2.574))
        lay('fleet_near', K.text([(FLEET, K.LATIN, 0.95, 0.5, 0.5)], (300, 128), I['cream']), 'near', (1.660, 1.860), (1.580, 1.665))
        lay('fleet_off', K.text([(FLEET, K.LATIN, 0.95, 0.5, 0.5)], (300, 128), I['cream']), 'off', (1.820, 1.620), (1.600, 1.685))
        lay('fleet_rear', fleet, 'rear', (0.900, 0.700), (2.400, 2.485))
        lay('emergency', K.text([('EMERGENCY EXIT 太平門', K.CHINESE, 0.60, 0.5, 0.5)], (900, 110), I['red']), 'rear', (0.250, -0.250), (3.140, 3.201))
    y0, y1, z0, z1 = S.PLATE
    plate = Image.new('RGBA', (620, 140), (*I['white'], 255)); plate.alpha_composite(K.text([(PLATE, K.LATIN, 0.8, 0.5, 0.5)], (620, 140), I['black']))
    lay('plate_front', plate, 'front', (y0, y1), (z0, z1), 0.008)
    lay('plate_rear', K.text([(PLATE, K.LATIN, 0.95, 0.5, 0.5)], (620, 120), I['black']), 'rear', (0.255, -0.255), (2.396, 2.494), 0.016)
    route = K.text([(ROUTE['number'], K.LATIN, 0.95, 0.5, 0.5)], (420, 260), I['blind'])
    back = Image.new('RGBA', route.size, (12, 12, 12, 255)); back.alpha_composite(route)
    (a, b), (z0, z1) = S.SIDE_NUMBER['d'], S.SIDE_NUMBER['z']
    lay('route_near', back, 'near', (a + 0.025, b - 0.025), (z0 + 0.025, z1 - 0.025), -0.012)
    route = K.text([(ROUTE['number'], K.LATIN, 0.62, 0.5, 0.5)], (250, 310), I['blind'])
    back = Image.new('RGBA', route.size, (12, 12, 12, 255)); back.alpha_composite(route)
    (a, b), (z0, z1) = S.REAR_NUMBER['y'], S.REAR_NUMBER['z']
    lay('route_rear', back, 'rear', (b - 0.025, a + 0.025), (z0 + 0.025, z1 - 0.025), -0.012)
    return objs


def finish_surfaces(objs):
    for o in objs:
        if o.type != 'MESH':
            continue
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(35), keep_sharp_edges=True)
        if o.name.startswith('DMS body'):   # flat glass: smooth normals across a big pane shade it in an X; the curved screens keep theirs
            for poly in o.data.polygons:
                if poly.material_index == MAT_ORDER.index('glass') and poly.center.x < S.X(0.32):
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


def assemble(M, coll, stage):
    """the bus at one stage: (the skins, the rest joined, the wheels)"""
    body = body_mesh(M, stage); link_only(body, coll); body_cuts(body, M, stage)
    cowl = cowl_mesh(M, stage); link_only(cowl, coll); cowl_cuts(cowl, M, stage)
    panel = exit_panel(M, stage, coll)
    wheels = place_wheels(make_wheel(M, coll, stage), coll)
    det = details(M, coll, stage) + trims(M, coll, stage) + front_and_back(M, coll, stage) + front_detail(M, coll, stage)
    bump = bumpers(M, coll, stage)
    if stage == 'cuts':      # flat: no bevels yet
        for o in det + bump:
            for mod in list(o.modifiers):
                o.modifiers.remove(mod)
    det = [join(det, 'DMS details', coll)] + ([join(interior(M, coll), 'DMS interior', coll)] if stage == 'final' else [])
    shape_ends([body, panel] + det)
    return [body, cowl, panel], det + [join(bump, 'DMS engine box fittings', coll)], wheels


def steps(M, hero):
    """the steps before the finished bus: the drawing, the blockout, the cuts, the smoothing, each rendered"""
    refs = collection('1 Blueprint'); add_blueprints(refs)
    bc = collection('2 Blockout'); block = blockout(bc, M)
    render(hero, os.path.join(OUT, 'step2_blockout.png'))
    hide(block, True)
    cc = collection('3 Cuts (clay)')
    skins, det, wheels = assemble(M, cc, 'cuts')
    render(hero, os.path.join(OUT, 'step3_loopcuts_flat.png'))
    finish_surfaces(skins + det + wheels[:1])
    render(hero, os.path.join(OUT, 'step4_bevel_smooth.png'))
    hide([*skins, *det, *wheels], True)


def main():
    reset_scene()
    M = materials()
    # by day, unlit, as photographed: glass over a reflector
    M['head_lens'] = material('Lamp glass', (0.50, 0.52, 0.52), rough=0.08, coat=1.0)
    M['tail'] = material('Tail glass', (0.42, 0.012, 0.012), rough=0.12, coat=1.0)
    M['amber'] = material('Amber glass', (0.62, 0.13, 0.01), rough=0.12, coat=1.0)
    if 'lining' in LV:
        M['ceiling'] = material('Lining', LV['lining'], rough=0.7)
    add_ground(M)
    add_lights()
    stats = {}
    hero = camera('Cam hero', (S.FRONT_X + 7.5, 9.0, 3.4), (0.4, 0, 1.9), lens=38)
    rear34 = camera('Cam rear', (S.REAR_X - 7.0, -8.0, 3.2), (-0.4, 0, 1.9), lens=38)
    if not SHAPE_ONLY:
        steps(M, hero)

    # 5 final: materials, UVs
    fc = collection('5 DMS')
    skins, det, wheels = assemble(M, fc, 'final')
    for o in (skins[0], skins[2]):
        paint_bands(o)
    finish_surfaces(skins + det + wheels[:1])
    if not SHAPE_ONLY:
        unwrap(skins + det + wheels[:1])
    signs = blinds(fc)
    if LIVERY != 'grey':
        signs = join([signs] + lettering(fc), 'DMS signs', fc)
    shape_ends([signs])
    det.append(signs)   # after the unwrap: the blinds keep their own UVs
    bus = [*skins, *det, *wheels]
    stats['final'] = report(bus)
    if SHAPE_ONLY:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'dms.blend'))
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
             ('detail_rear_recess.png', (S.REAR_X - 2.6, 2.6, 2.1), (S.REAR_X + 0.3, 0.3, 1.7), 40)]
    for name, loc, tgt, lens in close:
        render(camera('Cam ' + name, loc, tgt, lens=lens), os.path.join(OUT, name))
    # orthographic views at the blueprint's own size (100 px a metre) for the alignment check
    info = json.load(open(os.path.join(HERE, 'blueprint', 'blueprint.json')))
    for key, y in (('nearside', 30), ('offside', -30)):
        sd = info[key]
        cam = camera('Cam ' + key, (sd['center'][0], y, sd['center'][2]), (sd['center'][0], 0, sd['center'][2]), ortho=max(sd['width_m'], sd['height_m']))
        render(cam, os.path.join(OUT, 'ortho_' + key + '.png'), (sd['w'], sd['h']))
    fr = info['front']; mid = -info['margin_m'] + fr['height_m'] / 2
    for key, x in (('front', 30), ('rear', -30)):
        render(camera('Cam ' + key, (x, 0, mid), (0, 0, mid), ortho=max(fr['width_m'], fr['height_m'])), os.path.join(OUT, f'ortho_{key}.png'), (fr['w'], fr['h']))

    # files: the .blend keeps every step; the .glb the finished bus alone
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'dms.blend'))
    bpy.ops.object.select_all(action='DESELECT')
    for o in bus:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, f'dms_{LIVERY}.glb'), use_selection=True, export_apply=True, export_format='GLB')
    stats['files'] = {f: os.path.getsize(os.path.join(OUT, f)) for f in ('dms.blend', f'dms_{LIVERY}.glb')}
    json.dump(stats, open(os.path.join(OUT, 'stats.json'), 'w'), indent=1)
    print('STATS', json.dumps(stats), flush=True)


main()
