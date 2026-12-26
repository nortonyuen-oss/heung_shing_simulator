"""Dennis Dragon S3N (Duple Metsec), Kowloon Motor Bus, not air-conditioned, in Blender: built the Condor's way
(../dennis-condor-da/build_condor.py, whose general functions these are), every size from dragon_spec.py, which was measured off photographs
of three real buses, solved together and laid flat.

1. lines       - the four views (make_lines.py) as reference images at true size;
2. blockout    - the body as one box and the wheels as cylinders: proportions only;
3. cuts        - the body's section swept along the bus; the screens, the boxes, the grille and the louvres cut into its ends; the ends
                 pushed to their measured profiles (dragon_spec.shape); then the sides' openings, each window on its own; last of all the
                 front's narrowing (dragon_spec.tapered);
4. smooth      - bevels, smooth normals;
5. UV + paint  - UVs unwrapped, and materials.

Run with Blender's Python (bpy):  python build_dragon.py <out_dir> [--samples N] [--quick] [--shape] [--no-render] [--livery grey]
Writes dragon.blend, dragon_<livery>.glb and renders of each step into <out_dir>.
"""
import json
import math
import os
import sys

import bpy  # first: bmesh and mathutils come with it
import bmesh
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import dragon_spec as S  # noqa: E402

ARGS = sys.argv[1:]
OUT = os.path.abspath(ARGS[0] if ARGS else os.path.join(HERE, 'out', 'grey'))
SAMPLES = int(ARGS[ARGS.index('--samples') + 1]) if '--samples' in ARGS else 64
QUICK = '--quick' in ARGS
NO_RENDER = '--no-render' in ARGS   # the files alone (.blend, .glb), no pictures
SHAPE_ONLY = '--shape' in ARGS      # the finished bus alone, saved and not rendered: for overlaying on the drawing
LIVERY = ARGS[ARGS.index('--livery') + 1] if '--livery' in ARGS else 'grey'
LV = S.LIVERIES[LIVERY]
os.makedirs(OUT, exist_ok=True)
FX, RX, HW = S.FRONT_X, S.REAR_X, S.WIDTH / 2


# ── scene ─────────────────────────────────────────────────────────────────────────────────────────────────────────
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
        'frame': material('Window frame', (0.045, 0.047, 0.050), rough=0.45, metal=0.3),
        'smoke_red': material('Smoked lamp red', (0.085, 0.014, 0.014), rough=0.18, coat=1.0),
        'smoke_amber': material('Smoked lamp amber', (0.085, 0.034, 0.014), rough=0.18, coat=1.0),
        'door_lamp': material('Door lamp', (0.20, 0.21, 0.22), rough=0.25),
        'side_lamp': material('Side lamp', LV.get('side_lamp', (0.9, 0.45, 0.05)), rough=0.2),
        'pole': material('Handrail', LV['pole'], rough=0.35, coat=0.4) if 'pole' in LV else material('Handrail', (0.80, 0.81, 0.83), rough=0.22, metal=1.0),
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
        'louvre': material('Louvres', LV.get('louvre', LV['body']), rough=0.4),
        'rib': material('Hood ribs', LV.get('rib', LV['body']), rough=0.3, coat=0.4),
        **{'ink_' + k: material('Paint ' + k, c, rough=0.3, coat=0.6) for k, c in LV.get('colours', {}).items()},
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


# ── steps 1 and 2: the drawing, the blockout ──────────────────────────────────────────────────────────────────────
def add_blueprints(coll):
    bp_dir = os.path.join(HERE, 'blueprint')
    info = json.load(open(os.path.join(bp_dir, 'lines.json')))
    mid = -info['margin_m'] + info['front']['height_m'] / 2
    n, o = info['nearside']['center'][0], info['offside']['center'][0]
    for key, loc, turn in (('nearside', (n, 3.2, mid), 180), ('offside', (o, -3.2, mid), 0), ('front', (FX + 2.0, 0, mid), 90), ('rear', (RX - 2.0, 0, mid), -90)):
        e = bpy.data.objects.new('Lines ' + key, None)
        e.empty_display_type = 'IMAGE'; e.data = bpy.data.images.load(os.path.join(bp_dir, info[key]['file']))
        e.empty_display_size = max(info[key]['width_m'], info[key]['height_m']); e.empty_image_offset = (-0.5, -0.5)
        e.location = loc; e.rotation_euler = (math.radians(90), 0, math.radians(turn)); e.empty_image_side = 'FRONT'
        coll.objects.link(e)


def blockout(coll, M):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, (S.HEIGHT + S.BODY_BOTTOM) / 2))
    body = bpy.context.object; body.name = 'Blockout body'; body.scale = (S.LENGTH, S.WIDTH, S.HEIGHT - S.BODY_BOTTOM)
    body.data.materials.append(M['clay']); link_only(body, coll)
    out = [body]
    for ax in S.AXLES:
        for side in (1, -1):
            bpy.ops.mesh.primitive_cylinder_add(radius=S.WHEEL_RADIUS, depth=S.TYRE_WIDTH, location=(ax, side * (HW - 0.16), S.WHEEL_RADIUS), rotation=(math.radians(90), 0, 0))
            w = bpy.context.object; w.name = 'Blockout wheel'; w.data.materials.append(M['tyre']); link_only(w, coll); out.append(w)
    return out


# ── step 3: the body ──────────────────────────────────────────────────────────────────────────────────────────────
INKS = ['ink_' + k for k in LV.get('colours', {})]
MAT_ORDER = ['paint', 'paint_roof', 'paint_skirt', 'alu', 'rubber', 'glass', 'door', 'skirt', 'wheelwell', 'dest', 'grille', 'tail', *INKS]


def body_mesh(M, stage):
    """The body's skin on one regular grid: its outline (floor, sides, roof) swept along the bus, both ends closed by a grid of the same
    rows and columns, a row at every bend of the ends' profiles. The rows near the top follow the roof's curve across."""
    H, B, U = S.HEIGHT, S.BODY_BOTTOM, S.Z_UNDER
    knots = sorted({round(z, 4) for z, _ in S.FRONT_PROFILE + S.REAR_PROFILE + S.SIDE_PROFILE if B < z < H} | {U, B, H})
    rows = [knots[0]]
    for z in knots[1:]:      # nothing thinner than 4 mm, nothing taller than 7 cm (2.5 cm by the lip and in the roof's turn)
        step = 0.02 if 2.18 < z < 2.40 or z > 3.95 else 0.025 if 1.2 < z < 1.5 else 0.07
        k = max(1, math.ceil((z - rows[-1]) / step - 1e-6)); a = rows[-1]
        if z - a > 0.004:
            rows += [a + (z - a) * i / k for i in range(1, k + 1)]
    half = [i / 14 for i in range(11)] + [0.76, 0.80, 0.83, 0.855, 0.875, 0.895, 0.912, 0.927, 0.940, 0.952, 0.963, 0.973, 0.982, 0.989, 0.994, 0.998, 1.0]
    cols = [-c for c in reversed(half[1:])] + half
    xs = [RX + e for e in (0, .003, .009, .018, .03, .045, .06, .08, .10, .12, .14, .18, .24, .32, .42, .55, .75)]
    xs += [S.X(d) for d in (9.6, 8.6, 7.5, 6.4, 5.2, 4, 2.8, 1.8, 1.5, 1.1)]
    xs += [FX - e for e in (.75, .62, .50, .42, .34, .27, .21, .16, .12, .09, .075, .06, .045, .03, .018, .009, .003, 0)]

    def height(c, row):
        """the z of a grid row on column c: rows above U are heights measured under the roof's curve"""
        if row <= U:
            return row
        lo, hi = U, S.roof_z(c * S.side_half_width(S.Z_CANTRAIL))
        for _ in range(40):
            z = (lo + hi) / 2
            lo, hi = (z, hi) if S.under_roof(c * S.side_half_width(z), z) < row else (lo, z)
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
    return skin_object('Dragon body', bm, M, stage)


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


def cut_with(target, cutter):
    mod = target.modifiers.new(cutter.name, 'BOOLEAN')
    mod.operation = 'DIFFERENCE'; mod.solver = 'EXACT'; mod.object = cutter; mod.material_mode = 'TRANSFER'
    bpy.context.view_layer.objects.active = target
    bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.data.objects.remove(cutter, do_unlink=True)


def mesh_object(name, bm, mat, coll):
    me = bpy.data.meshes.new(name)
    bm.normal_update()
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    me.materials.append(mat)
    o = bpy.data.objects.new(name, me)
    coll.objects.link(o)
    return o


# ── outlines, cutters and frames ──────────────────────────────────────────────────────────────────────────────────
def rect(a, b, z0, z1):
    return [(a, z0), (b, z0), (b, z1), (a, z1)]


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


def finely(pts, step=0.06):
    """a closed outline with points along its straights, so that shape() can bend it with the skin"""
    out = []
    for (ya, za), (yb, zb) in zip(pts, pts[1:] + pts[:1]):
        k = max(1, int(math.hypot(yb - ya, zb - za) / step))
        out += [(ya + (yb - ya) * i / k, za + (zb - za) * i / k) for i in range(k)]
    return out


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


def prism(name, pts, by, mat):
    """the flat outline pts pushed through `by`"""
    bm = bmesh.new()
    a = [bm.verts.new(p) for p in pts]; b = [bm.verts.new(Vector(p) + Vector(by)) for p in pts]
    bm.faces.new(a); bm.faces.new(list(reversed(b)))
    for i in range(len(pts)):
        j = (i + 1) % len(pts); bm.faces.new((a[i], a[j], b[j], b[i]))
    return mesh_object(name, bm, mat, bpy.context.scene.collection)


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


def corners(s, inset=0.0):
    return rect(-s['half'] + inset, s['half'] - inset, s['z'][0] + inset, s['z'][1] - inset)


def peaked(s, inset=0.0):
    """the upper screen's outline: a square whose head rises to a peak in the middle"""
    h, (z0, z1) = s['half'] - inset, s['z']
    return [(-h, z0 + inset), (h, z0 + inset), (h, z1 - inset), (0.0, s['peak'] - inset), (-h, z1 - inset)]


def side_windows():
    """every side window: (side, outline, kind)"""
    out = [(side, rect(a, b, S.Z_UPPER_SILL, S.Z_UPPER_HEAD), 'slide') for side in (1, -1) for a, b in S.UPPER_BAYS]
    out += [(1, rect(a, b, S.Z_LOWER_SILL, S.Z_LOWER_HEAD), 'slide' if b - a > 1 else 'plain') for a, b in S.NEAR_LOWER]
    for bays, kind in ((S.OFF_LOWER, 'slide'), (S.OFF_SPLIT, 'split'), ([S.OFF_EXIT], 'plain')):
        out += [(-1, rect(a, b, S.Z_LOWER_SILL, S.Z_LOWER_HEAD), kind) for a, b in bays]
    return out + [(-1, rect(*S.OFF_CAB, *S.CAB['z']), 'cab')]


def side_box(e):
    """a spec's d and z ranges as an outline (x, z)"""
    return rect(S.X(e['d'][1]), S.X(e['d'][0]), *e['z'])


# ── the openings ──────────────────────────────────────────────────────────────────────────────────────────────────
def end_cuts(body, M, stage):
    """what is pressed into the plain body's two ends, before shape() gives them their form"""
    use = (lambda k: M['clay']) if stage == 'cuts' else (lambda k: M[k])
    tmp = bpy.context.scene.collection
    front = lambda name, b, r, dep, mat: cut_with(body, rr_prism(name, *b, r, FX - dep, FX + 0.2, use(mat), tmp))
    back = lambda name, b, r, dep, mat: cut_with(body, rr_prism(name, *b, r, RX - 0.2, RX + dep, use(mat), tmp))
    s = S.SCREEN; cut_with(body, front_prism('Windscreen', corners(s), s['corner'], FX - 0.030, FX + 0.2, use('glass')))
    s = S.UPPER_SCREEN; cut_with(body, front_prism('Upper screen', peaked(s), s['corner'], FX - 0.030, FX + 0.2, use('glass')))
    front('Destination', S.DEST, 0.05, 0.035, 'dest')
    p = S.PANEL_SIDE; front('Lamp panel', (-p, p, *S.LAMP_PANEL), 0.004, 0.010, 'skirt')
    g = S.GRILLE; front('Grille', (-g['y'], g['y'], S.LAMP_PANEL[0] + 0.012, S.LAMP_PANEL[1] - 0.012), 0.006, 0.050, 'grille')
    g = S.GRILLE_SLOT; front('Grille slot', (-g['y'], g['y'], *g['z']), 0.010, 0.030, 'grille')
    l = S.FRONT_LOUVRES
    for a, b in l['y']:
        for z in l['z']:
            front('Louvre', (a, b, z - l['h'] / 2, z + l['h'] / 2), 0.003, 0.022, 'grille')
    for w in (S.REAR_UPPER_WINDOW, S.REAR_LOWER_WINDOW):
        back('Rear window', (-w['y'], w['y'], *w['z']), w['corner'], 0.022, 'glass')
    n = S.REAR_NUMBER; back('Rear number', (*n['y'], *n['z']), n['corner'], 0.030, 'dest')
    n = S.REAR_VENT; back('Rear glass', (*n['y'], *n['z']), n['corner'], 0.020, 'dest')
    n = S.REAR_SOCKET; back('Rear socket', (*n['y'], *n['z']), 0.008, 0.020, 'grille')
    e = S.ENGINE_LOUVRES
    for a, b in e['y']:
        (z0, z1), m, k = e['z'], e['rows'], e['cols']; pz, py = (z1 - z0) / m, (b - a) / k
        for i in range(m):
            for j in range(k):
                back('Louvre', (a + j * py + 0.004, a + (j + 1) * py - 0.004, z0 + i * pz + 0.006, z0 + (i + 1) * pz - 0.006), 0.002, 0.012, 'paint')


def side_cuts(body, M, stage):
    """the sides' openings, in the shape before the front narrows: every edge upright, whatever the front does beside it"""
    use = (lambda k: M['clay']) if stage == 'cuts' else (lambda k: M[k])
    for side, pts, _ in side_windows():
        cut_with(body, side_prism('Side window', pts, S.WINDOW_CORNER, 0.030, use('glass'), side))
    for a, b in S.NEAR_DOORS:
        cut_with(body, side_prism('Door', rect(a, b, S.Z_DOOR_FOOT, S.Z_DOOR_HEAD), 0.012, 0.085, use('glass'), 1))
    n = S.SIDE_NUMBER; cut_with(body, side_prism('Side number', side_box(n), n['corner'], 0.030, use('dest'), 1))
    for side in (1, -1):
        for l in S.LOUVRES[side]:
            cut_with(body, side_prism('Louvres', side_box(l), 0.006, 0.040 if l['dark'] else 0.012, use('grille' if l['dark'] else 'paint'), side))
        for a, b in S.VENTS[side]:      # the slanting slots, a row of small cuts at once
            n = max(2, round((b - a) / S.VENT_PITCH)); z0, z1 = S.VENT_Z; bm = bmesh.new()
            for k in range(n):
                d = a + (b - a) * (k + 0.5) / n; t = 0.016 * side
                quad = [(S.X(d + t) - 0.0085, z0), (S.X(d + t) + 0.0085, z0), (S.X(d - t) + 0.0085, z1), (S.X(d - t) - 0.0085, z1)]
                p, q = ([bm.verts.new((x, side * y, z)) for x, z in quad] for y in (HW - 0.014, HW + 0.1))
                bm.faces.new(p); bm.faces.new(list(reversed(q)))
                for i in range(4):
                    j = (i + 1) % 4; bm.faces.new((p[i], p[j], q[j], q[i]))
            cut_with(body, mesh_object('Vents', bm, use('grille'), bpy.context.scene.collection))
    cut_with(body, side_prism('Lock', side_box(S.LOCK), 0.010, 0.050, use('grille'), -1))
    cut_with(body, side_prism('Exit handle', side_box(S.EXIT_HANDLE), 0.010, 0.030, use('paint'), -1))
    f = S.FILLER
    cut(body, (f['r'], 0.08), (S.X(f['d']), -HW, f['z']), use('grille'), 'Filler', rotation=(math.radians(90), 0, 0), shape='cyl')
    for ax in S.AXLES:
        cut(body, (S.ARCH_RADIUS, S.WIDTH + 0.4), (ax, 0, S.ARCH_Z), use('wheelwell'), 'Wheel arch', rotation=(math.radians(90), 0, 0), shape='cyl')
        cut(body, (2 * S.ARCH_RADIUS, S.WIDTH + 0.4, 0.5), (ax, 0, S.ARCH_Z - 0.25), use('wheelwell'), 'Wheel arch foot')
    # the skirt climbs behind the last axle, and hangs less low ahead of the front one
    d0, z0, d1, z1 = S.TAIL_RISE; e = 0.5; zz = z1 + e * (z1 - z0) / (d1 - d0)
    pts = [(S.X(d0), 0.0), (S.X(d0), z0), (S.X(d1) - e, zz), (S.X(d1) - e, 0.0)]
    cut_with(body, prism('Tail rise', [(x, -HW - 0.2, z) for x, z in pts], (0, S.WIDTH + 0.4, 0), use('wheelwell')))
    d, z = S.SKIRT_FRONT
    cut(body, (d + 0.5, S.WIDTH + 0.4, 0.4), (S.X(d) + (d + 0.5) / 2, 0, z - 0.2), use('wheelwell'), 'Under the bumper')


# ── one wheel, copied ─────────────────────────────────────────────────────────────────────────────────────────────
def lathe(name, prof, mat, coll, seg=72):
    """a profile of (radius, y) turned round the Y axis"""
    bm = bmesh.new()
    rings = [[bm.verts.new((r * math.cos(2 * math.pi * i / seg), y, r * math.sin(2 * math.pi * i / seg))) for i in range(seg)] if r > 0 else [bm.verts.new((0, y, 0))] for r, y in prof]
    for a, b in zip(rings, rings[1:]):
        for i in range(seg):
            j = (i + 1) % seg
            q = (a[i % len(a)], a[j % len(a)], b[j % len(b)], b[i % len(b)]); bm.faces.new(tuple(dict.fromkeys(q)))
    return mesh_object(name, bm, mat, coll)


def make_wheel(M, coll, stage, deep=False):
    """one wheel, built round the Y axis with its face at +Y: a rounded tyre with its tread, a steel wheel dished in from the rim, hand
    holes, the raised ring with ten nuts, the hub standing out of it. `deep`: the twins' outer wheel, its disc far in and the axle's end reaching out"""
    use = (lambda k: M['clay']) if stage == 'cuts' else (lambda k: M[k])
    R, h, parts = S.WHEEL_RADIUS, S.TYRE_WIDTH / 2, []
    wall = [(0.298, h - 0.030), (0.310, h - 0.008), (0.345, h + 0.002), (0.400, h + 0.004), (0.440, h - 0.004), (0.468, h - 0.020), (0.488, h - 0.040), (R - 0.004, h - 0.062)]
    tread = []
    for y in (0.045, 0.0, -0.045):      # three grooves round it
        tread += [(R, y + 0.007), (R - 0.012, y + 0.005), (R - 0.012, y - 0.005), (R, y - 0.007)]
    parts.append(lathe('Tyre', wall + tread + [(r, -y) for r, y in reversed(wall)], use('tyre'), coll, 96))
    f = h - 0.012      # the rim's lip, its well, the disc rising to the nuts
    lip = [(0.300, f - 0.050), (0.303, f - 0.004), (0.297, f), (0.288, f - 0.004), (0.280, f - 0.022)]
    if deep:
        q = f - 0.170      # where the nuts sit
        parts.append(lathe('Rim', lip + [(0.274, f - 0.050), (0.268, f - 0.110), (0.262, q - 0.014), (0.252, q - 0.026)], use('rim'), coll))
        parts.append(lathe('Disc', [(0.254, q - 0.026), (0.225, q - 0.024), (0.190, q - 0.008), (0.172, q), (0.112, q)], use('hub'), coll))
        parts.append(lathe('Hub', [(0.114, q - 0.004), (0.110, q + 0.085), (0.104, q + 0.094), (0.082, q + 0.096), (0.078, q + 0.104), (0.0, q + 0.106)], use('hub'), coll, 48))
    else:
        q = f - 0.018
        parts.append(lathe('Rim', lip + [(0.262, f - 0.036), (0.252, f - 0.066), (0.244, f - 0.074)], use('rim'), coll))
        parts.append(lathe('Disc', [(0.246, f - 0.074), (0.222, f - 0.066), (0.198, f - 0.040), (0.180, f - 0.022), (0.172, f - 0.018), (0.122, f - 0.018), (0.116, f - 0.022)], use('hub'), coll))
        parts.append(lathe('Hub', [(0.118, f - 0.024), (0.112, f + 0.012), (0.104, f + 0.020), (0.072, f + 0.022), (0.068, f + 0.034), (0.060, f + 0.040), (0.0, f + 0.041)], use('rim'), coll, 48))
    parts.append(lathe('Back', [(0.300, -f), (0.0, -f)], use('wheelwell'), coll))
    for i in range(8):      # hand holes, lying in the disc's slope
        a = 2 * math.pi * (i + 0.5) / 8; r = 0.2125
        o = lathe('Hand hole', [(0.0, 0.0015), (0.021, 0.0015), (0.024, -0.004)], use('wheelwell'), coll, 20)
        o.matrix_world = Matrix.Translation((r * math.cos(a), q - 0.014 if deep else f - 0.053, r * math.sin(a))) @ Vector((0, 1, 0)).rotation_difference(Vector((math.cos(a) * 0.72, 0.69, math.sin(a) * 0.72))).to_matrix().to_4x4()
        parts.append(o)
    for i in range(10):
        a = 2 * math.pi * i / 10; x, z = 0.148 * math.cos(a), 0.148 * math.sin(a)
        parts.append(rod('Nut', 0.0165, (x, q - 0.002, z), (x, q + 0.024, z), use('alu'), coll, 6)); parts.append(rod('Stud', 0.009, (x, q + 0.018, z), (x, q + 0.036, z), use('alu'), coll, 8))
    for o in parts:
        o.data.transform(o.matrix_world); o.matrix_world = Matrix.Identity(4)
    return join(parts, 'Wheel', coll)


def place_wheels(flat, deep, coll):
    """The two wheels, linked copies (Alt+D): singles on the front and middle axles, twins on the driven one. The two masters come first."""
    out = HW - S.TYRE_WIDTH / 2 - 0.045; inner = out - S.TYRE_WIDTH - 0.03; placed, more = [], []
    for master, axles, ys in ((flat, (S.FRONT_AXLE_X, S.MIDDLE_AXLE_X), (out,)), (deep, (S.DRIVEN_AXLE_X,), (out, inner))):
        for k, (x, y, side) in enumerate((ax, y, side) for ax in axles for side in (1, -1) for y in ys):
            w = master if k == 0 else master.copy()
            if k:
                coll.objects.link(w)
            w.location = (x, side * y, S.WHEEL_RADIUS); w.rotation_euler = (0, 0, 0 if side > 0 else math.pi)   # the rim faces out
            (more if k else placed).append(w)
    return placed + more


# ── the parts ─────────────────────────────────────────────────────────────────────────────────────────────────────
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


def steps_of(a, b, n):
    return [a + (b - a) * i / n for i in range(n + 1)]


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


def strap(name, pts, nrms, width, lift, mat, coll):
    """a thin band laid along pts, the skin's own outward direction at each: joints and mouldings over curves"""
    bm = bmesh.new(); rows = []
    for i, (p, n) in enumerate(zip(pts, nrms)):
        n = Vector(n).normalized(); a, b = Vector(pts[max(0, i - 1)]), Vector(pts[min(len(pts) - 1, i + 1)])
        v = (b - a).normalized().cross(n) * width / 2
        rows.append([bm.verts.new(Vector(p) + k * v + n * h) for k, h in ((-1, -0.004), (-1, lift * 0.6), (-0.6, lift), (0.6, lift), (1, lift * 0.6), (1, -0.004))])
    for a, b in zip(rows, rows[1:]):
        for i in range(6):
            j = (i + 1) % 6; bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(rows[0]); bm.faces.new(list(reversed(rows[-1])))
    return mesh_object(name, bm, mat, coll)


# ── along the sides ───────────────────────────────────────────────────────────────────────────────────────────────
def details(M, coll, stage):
    """along the sides, in the finished shape: the windows' rubber and opening lights, the doors, the vents, lamps and flaps"""
    use = (lambda k: M['clay']) if stage == 'cuts' else (lambda k: M[k])
    P = []
    seen = lambda side, d, z, o=0.0: (S.X(d), side * (S.side_half_width(z) + o), z)

    def bar(pts, a, b, side, w=0.022, mat='frame', out=-0.013):
        """a glazing bar on the glass from a to b, (x, z) each"""
        hw = side_plane(pts); a, b = Vector(a), Vector(b)
        u = (b - a).normalized(); v = Vector((-u.y, u.x)) * w / 2
        bm = bmesh.new(); q = [a - v, b - v, b + v, a + v]
        lo = [bm.verts.new((p.x, side * (hw(p.y) - 0.031), p.y)) for p in q]; hi = [bm.verts.new((p.x, side * (hw(p.y) + out), p.y)) for p in q]
        bm.faces.new(lo); bm.faces.new(list(reversed(hi)))
        for i in range(4):
            j = (i + 1) % 4; bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
        P.append(mesh_object('Window bar', bm, use(mat), coll))
    for side, pts, kind in side_windows():
        P.append(side_ring('Window rubber', pts, S.WINDOW_CORNER, S.GASKET, -0.030, 0.007, use('rubber'), side, coll))
        i = S.GASKET - 0.004; x0, x1 = pts[0][0] + i, pts[1][0] - i; z0, z1 = pts[0][1] + i, pts[2][1] - i; xm = (x0 + x1) / 2
        P.append(side_ring('Window frame', inset_poly(pts, i), S.WINDOW_CORNER * 0.75, 0.020, -0.031, -0.004, use('frame'), side, coll))
        if kind == 'slide':      # two panes, one sliding behind the other: the front half stands proud of the back half
            f = xm if side > 0 else xm
            bar(pts, (f + 0.016, z0 + 0.018), (f + 0.016, z1 - 0.018), side, 0.030, 'frame', -0.008); bar(pts, (f - 0.012, z0 + 0.018), (f - 0.012, z1 - 0.018), side, 0.026, 'frame', -0.019)
            for z in (z0 + 0.026, z1 - 0.026):
                bar(pts, (f + 0.016, z), (x1 - 0.018, z), side, 0.016, 'frame', -0.010)
        elif kind == 'split':
            for z in S.SPLIT_RAILS:
                bar(pts, (x0 + 0.016, z), (x1 - 0.016, z), side, 0.026)
            bar(pts, (xm - 0.05, S.SPLIT_RAILS[0]), (xm - 0.05, S.SPLIT_RAILS[1]), side, 0.024)
        elif kind == 'cab':
            z = S.CAB['bar']; u = S.X(S.CAB['upright'])
            bar(pts, (x0 + 0.016, z), (x1 - 0.016, z), side, 0.028); bar(pts, (u, z), (u, z1 - 0.018), side, 0.030)

    # the doors: two leaves each, bright frames, metal feet; the shut gap's rubber; the gutter over the doorway
    yf = HW - 0.056; F, T = S.Z_DOOR_FOOT, S.Z_DOOR_HEAD
    for (a, b), leaves, rail in zip(S.NEAR_DOORS, S.DOOR_LEAVES, S.DOOR_RAILS):
        flat = lambda n, d0, d1, z0, z1, mat, dy=0.0, dep=0.032: P.append(part(n, (abs(d1 - d0), dep, z1 - z0), (S.X((d0 + d1) / 2), yf + dy, (z0 + z1) / 2), use(mat), coll, 0.003))
        d0, d1 = S.LENGTH / 2 - b, S.LENGTH / 2 - a; w = 0.036 if d0 > 1 else 0.030
        flat('Door frame', d0, d1, T - 0.030, T, 'rubber', -0.004)
        for l0, l1 in leaves:
            flat('Door stile', l0, l0 + w, F + 0.02, T - 0.03, 'alu'); flat('Door stile', l1 - w, l1, F + 0.02, T - 0.03, 'alu')
            flat('Door top', l0 + w, l1 - w, T - 0.075, T - 0.03, 'alu'); flat('Door foot', l0 + w, l1 - w, F + 0.02, F + S.DOOR_KICK, 'rim_grey', -0.004)
            flat('Door bottom', l0 + w, l1 - w, F + 0.02, F + 0.055, 'alu')
            flat('Door kick rail', l0 + w, l1 - w, F + S.DOOR_KICK - 0.012, F + S.DOOR_KICK + 0.014, 'alu')
            P.append(rod('Door handle', 0.011, (S.X(l0 + 0.075), yf - 0.05, F + 0.62), (S.X(l1 - 0.075), yf - 0.05, F + 1.10), use('pole'), coll, 8))
        (_, u), (v, _) = leaves
        flat('Door gap', u, v, F + 0.02, T - 0.03, 'rubber', -0.004)
        for xx, ww in ((a + 0.004, 0.008), (b - 0.004, 0.008)):
            P.append(part('Door reveal', (ww, 0.080, T - F - 0.004), (xx, HW - 0.043, (T + F) / 2), use('paint'), coll))
        P.append(part('Door sill', (d1 - d0 + 0.02, 0.075, 0.030), ((a + b) / 2, HW - 0.028, F - 0.010), use('alu'), coll, 0.004))
        r0, r1 = rail; z0, z1 = S.Z_DOOR_RAIL      # the gutter
        P.append(part('Door gutter', (r1 - r0, 0.044, z1 - z0), (S.X((r0 + r1) / 2), HW + 0.018, (z0 + z1) / 2), use('paint'), coll, 0.007))
    n = S.SIDE_NUMBER; P.append(side_ring('Side number rubber', side_box(n), n['corner'], 0.016, -0.030, 0.006, use('rubber'), 1, coll))
    # the louvres: thin blades
    for side in (1, -1):
        for l in S.LOUVRES[side]:
            (d0, d1), (z0, z1), n = l['d'], l['z'], l['slats']; pz = (z1 - z0) / n
            for k in range(n):
                P.append(part('Louvre', (d1 - d0 - 0.004, 0.026, 0.012 if l['dark'] else 0.010), (S.X((d0 + d1) / 2), side * (HW - (0.010 if l['dark'] else 0.004)), z0 + pz * (k + 0.5)), use('paint'), coll, 0, (side * math.radians(-35), 0, 0)))
            P.append(side_ring('Louvre rim', side_box(l), 0.006, 0.010, -0.012, 0.004, use('paint'), side, coll))
    P.append(side_ring('Lock rim', side_box(S.LOCK), 0.010, 0.012, -0.02, 0.003, use('paint'), -1, coll))
    P.append(part('Lock', (0.05, 0.03, 0.11), (S.X(sum(S.LOCK['d']) / 2 - 0.02), -HW + 0.030, sum(S.LOCK['z']) / 2 - 0.02), use('rim_grey'), coll, 0.004))
    e = S.EXIT_HANDLE; P.append(side_ring('Exit handle rim', side_box(e), 0.010, 0.010, -0.02, 0.003, use('paint'), -1, coll))
    P.append(part('Exit handle', (0.11, 0.022, 0.024), (S.X(sum(e['d']) / 2), -HW + 0.006, sum(e['z']) / 2), use('chassis'), coll, 0.005, (0, math.radians(38), 0)))
    b = S.BRIGHT_STEP
    for side in (1, -1):
        P.append(rod('Bright handle', 0.013, (S.X(b['d'][0]), side * (HW + 0.020), b['z']), (S.X(b['d'][1]), side * (HW + 0.020), b['z']), use('alu'), coll, 14))
        for d in (b['d'][0] + 0.02, b['d'][1] - 0.02):
            P.append(rod('Bright handle foot', 0.009, (S.X(d), side * (HW - 0.01), b['z']), (S.X(d), side * (HW + 0.020), b['z']), use('alu'), coll, 10))

    def round_thing(name, side, d, z, r, dep, mat, verts=32):
        y = S.side_half_width(z); P.append(rod(name, r, (S.X(d), side * (y - 0.02), z), (S.X(d), side * (y + dep), z), use(mat), coll, verts))
    f = S.FILLER
    round_thing('Filler neck', -1, f['d'], f['z'], f['r'] * 0.62, -0.012, 'chassis')
    bpy.ops.mesh.primitive_torus_add(major_radius=f['r'], minor_radius=0.007, major_segments=36, minor_segments=8, location=(S.X(f['d']), -HW, f['z']), rotation=(math.radians(90), 0, 0))
    o = bpy.context.object; o.name = 'Filler rim'; o.data.materials.append(use('paint')); link_only(o, coll); P.append(o)
    for d, z in S.DOOR_BUTTONS:      # oval lenses
        for r, dep, mat in ((1.0, 0.010, 'rubber'), (0.86, 0.020, 'door_lamp')):
            round_thing('Door lamp', 1, d, z, 0.078 * r, dep, mat); P[-1].scale = (1, 1.16, 1) if abs(P[-1].matrix_basis.to_3x3().col[1].z) > 0.7 else (1.16, 1, 1)
    for side, d, z in S.VENT_LAMPS:      # small hooded lamps
        round_thing('Lamp', side, d, z, 0.020, 0.022, 'chassis', 16); P.append(part('Lamp hood', (0.060, 0.040, 0.010), (S.X(d), side * (HW + 0.016), z + 0.022), use('paint'), coll, 0.004, (side * math.radians(-14), 0, 0)))
    g = S.EMERGENCY_GUTTER; P.append(part('Exit gutter', (g['d'][1] - g['d'][0], 0.044, 0.022), (S.X(sum(g['d']) / 2), -HW - 0.016, g['z']), use('paint'), coll, 0.007))
    i = S.SIDE_INDICATOR
    for side in (1, -1):
        for w, h, dep, mat in ((i['w'], i['h'], 0.014, 'chassis'), (i['w'] - 0.035, i['h'] - 0.035, 0.030, 'amber')):
            P.append(box_part('Side indicator', (w, 2 * dep, h), (S.X(i['d']), side * HW, i['z']), use(mat), coll, 0.012))
    # the arches' turned lips
    for ax in S.AXLES:
        for side in (1, -1):
            r = S.ARCH_RADIUS + 0.010
            arc = [(r * math.cos(a), S.ARCH_Z + r * math.sin(a)) for a in (math.pi * k / 40 for k in range(41))]
            x0 = S.X(S.LENGTH / 2 - ax + r); foot = [max(S.BODY_BOTTOM, S.skirt_z(S.LENGTH / 2 - (ax + sg * r))) + 0.004 for sg in (1, -1)]
            pts = [(ax + r, foot[0])] + [(ax + u, z) for u, z in arc] + [(ax - r, foot[1])]
            P.append(strap('Arch lip', [(x, side * HW, z) for x, z in pts], [(0, side, 0)] * len(pts), 0.020, 0.006, use('paint'), coll))
    # the mouldings along the sides, the gutter over the upper windows
    for z, d0, d1 in S.BEADS + [S.GUTTER]:
        for side in (1, -1):
            P.append(strap('Moulding', [seen(side, d, z) for d in (max(d0, 0.40), d1)], [(0, side, 0)] * 2, 0.020, 0.008, use('paint'), coll))
    return P


def trims(M, coll, stage):
    """the joints between the panels along the sides and over the roof; the mudflaps"""
    use = (lambda k: M['clay']) if stage == 'cuts' else (lambda k: M[k])
    P = []
    line = lambda pts, nrm, w=0.008: P.append(ribbon('Panel joint', pts, nrm, w, use('seam'), coll))
    dd = lambda x: S.LENGTH / 2 - x
    for side in (1, -1):
        on = lambda d, z: (S.X(d), side * S.side_half_width(z), z)
        for which, d, z0, z1 in S.SEAMS_V:
            if which * side < 0:
                continue
            for ax in S.AXLES:
                if abs(d - dd(ax)) < S.ARCH_RADIUS + 0.02 and z0 < 1:
                    z0 = S.ARCH_Z + math.sqrt((S.ARCH_RADIUS + 0.022) ** 2 - (d - dd(ax)) ** 2)
            line([on(d, z) for z in steps_of(z0, z1, 10)], (0, side, 0))
        for which, z, d0, d1 in S.SEAMS_H:
            if which * side < 0:
                continue
            gaps = [(dd(b) - 0.004, dd(a) + 0.004) for a, b in S.NEAR_DOORS if side > 0]
            for ax in S.AXLES:
                if z < S.ARCH_Z + S.ARCH_RADIUS + 0.02:
                    h = math.sqrt((S.ARCH_RADIUS + 0.022) ** 2 - (z - S.ARCH_Z) ** 2); gaps.append((dd(ax) - h, dd(ax) + h))
            at = d0
            for a, b in sorted(gaps) + [(d1, d1)]:
                if min(a, d1) - at > 0.03:
                    line([on(at, z), on(min(a, d1), z)], (0, side, 0))
                at = max(at, b)
    for h in S.HATCHES:
        pts = round_poly(rect(h[1], h[2], h[3], h[4]), 0.02, 3)
        line([(S.X(d), h[0] * HW, z) for d, z in pts + pts[:2]], (0, h[0], 0))
    e = S.EMERGENCY; pts = round_poly(rect(*e['d'], *e['z']), 0.04, 4)
    line([(S.X(d), -S.side_half_width(z), z) for d, z in pts + pts[:2]], (0, -1, 0), 0.011)
    for z in (0.95, 1.30, 1.95):
        P.append(part('Hinge', (0.022, 0.016, 0.07), (S.X(e['d'][0] - 0.004), -HW, z), use('paint'), coll, 0.004))
    P.append(part('Exit catch', (0.050, 0.026, 0.018), (S.X(1.0 * e['d'][0] + 0.02), -HW - 0.006, 1.02), use('chassis'), coll, 0.005))
    w = S.side_half_width(S.Z_CANTRAIL)
    ys = [w * math.sin(math.pi / 2 * k / 24) for k in range(-24, 25)]
    def roof_normal(y):
        a, b = max(-w, y - 0.004), min(w, y + 0.004); t = Vector((0, b - a, S.roof_z(b) - S.roof_z(a))); return (0, -t.z, t.y)
    for d in S.PILLARS:
        P.append(strap('Roof joint', [(S.X(d), y, S.roof_z(y)) for y in ys], [roof_normal(y) for y in ys], 0.045, 0.005, use('paint_roof'), coll))
    for d in (0.58, S.REAR_D - 0.58):      # where the front dome and the back's meet the roof, and the small fairing at each end of the gutter
        P.append(strap('Dome joint', [(S.X(d), y, S.roof_z(y)) for y in ys], [roof_normal(y) for y in ys], 0.050, 0.007, use('paint_roof'), coll))
    for d in (0.42, S.REAR_D - 0.32):
        for side in (1, -1):
            bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, radius=1, location=(S.X(d), side * (S.side_half_width(S.Z_CANTRAIL) - 0.026), S.Z_CANTRAIL + 0.055))
            o = bpy.context.object; o.name = 'Gutter fairing'; o.scale = (0.085, 0.034, 0.045); o.data.materials.append(use('paint_roof')); link_only(o, coll); P.append(o)
    for ax in S.AXLES:
        for side in (1, -1):
            P.append(part('Mudflap', (0.012, 0.36, 0.24), (ax - S.ARCH_RADIUS - 0.02, side * (HW - 0.2), 0.36), use('tyre'), coll))
    return P


# ── the front ─────────────────────────────────────────────────────────────────────────────────────────────────────
def front(M, coll, stage):
    use = (lambda k: M['clay']) if stage == 'cuts' else (lambda k: M[k])
    P = []; add = P.append
    line = lambda pts, w=0.009: add(ribbon('Front joint', [(FX + 0.0015, *p) for p in pts], (1, 0, 0), w, use('seam'), coll))
    strip = lambda name, p, q, w, x0, x1, mat: add(front_strip(name, p, q, w, FX + x0, FX + x1, use(mat), coll))
    s, r = S.SCREEN, S.SCREEN_RIM; z0, z1 = s['z']; h = s['half']
    add(front_ring('Screen moulding', corners(r), r['corner'], 0.022, FX - 0.004, FX + 0.008, use('paint'), coll))
    add(front_ring('Screen rubber', corners(s), s['corner'], 0.040, FX - 0.032, FX + 0.010, use('rubber'), coll))
    strip('Screen mullion', (0, z0 + 0.034), (0, z1 - 0.034), s['mullion'], -0.031, 0.006, 'frame')
    strip('Screen rail', (-h + 0.05, s['rail']), (-0.026, s['rail']), 0.036, -0.031, -0.002, 'frame')      # the driver's side: a pane below
    add(front_ring('Screen light', rect(0.034, h - 0.044, s['bar'], z1 - 0.038), 0.030, 0.020, FX - 0.032, FX - 0.002, use('frame'), coll))      # the other: an opening light above
    u = S.UPPER_SCREEN; z0, z1 = u['z']; h = u['half']; at = lambda y, lo, hi: lo + (hi - lo) * (1 - abs(y) / h)
    add(front_ring('Upper rubber', peaked(u), u['corner'], 0.036, FX - 0.032, FX + 0.009, use('rubber'), coll))
    add(front_ring('Upper frame', peaked(u, 0.032), u['corner'] - 0.02, 0.014, FX - 0.032, FX, use('frame'), coll))
    strip('Upper mullion', (0, z0 + 0.032), (0, u['peak'] - 0.032), u['mullion'], -0.031, 0.004, 'frame')
    for sg in (-1, 1):
        strip('Upper bar', (sg * (h - 0.045), at(h - 0.045, *u['bar'])), (sg * 0.022, at(0.022, *u['bar'])), 0.034, -0.031, -0.002, 'frame')
        for y in u['lights']:
            strip('Upper light', (sg * y, at(y, *u['bar'])), (sg * y, at(y, z1, u['peak']) - 0.034), 0.024, -0.031, -0.006, 'frame')
    # the destination box: one glass in a pressed, round-cornered surround
    y0, y1, z0, z1 = S.DEST_RIM
    add(rr_ring('Box surround', y0, y1, z0, z1, 0.075, 0.030, FX - 0.010, FX + 0.010, use('paint'), coll))
    add(rr_ring('Box rubber', *S.DEST, 0.05, 0.020, FX - 0.036, FX + 0.008, use('rubber'), coll))
    across = lambda z, y0, y1: [(y, z) for y in steps_of(y0, y1, max(2, int(abs(y1 - y0) / 0.012)))]
    for z in S.Z_BROW_LINES:      # the two pressed lines over and under the box
        pts = across(z, -HW + 0.10, HW - 0.10); add(strap('Brow line', [(FX, *p) for p in pts], [(1, 0, 0)] * len(pts), 0.016, 0.005, use('paint'), coll))
    line(across(S.Z_DASH, -HW + 0.004, HW - 0.004), 0.011)
    pts = across(S.Z_DASH_BEAD, -HW + 0.09, HW - 0.09); add(strap('Dash bead', [(FX, *p) for p in pts], [(1, 0, 0)] * len(pts), 0.020, 0.007, use('paint'), coll))
    for sg in (-1, 1):      # the dash joint round the corners to the sides' panels
        add(ribbon('Front joint', [(x, sg * (HW + 0.0015), S.Z_DASH) for x in steps_of(FX - 0.002, S.X(S.unshape(0.30, S.Z_DASH)), 24)], (0, sg, 0), 0.010, use('seam'), coll))
        add(ribbon('Front joint', [(S.X(S.unshape(0.30, z)), sg * (HW + 0.0015), z) for z in steps_of(0.49, S.Z_DASH, 14)], (0, sg, 0), 0.009, use('seam'), coll))
    hd, (l0, l1) = S.HOOD, S.LAMP_PANEL
    for sg in (-1, 1):
        for a, b in ((hd['z'][0], l0), (l1, hd['z'][1])):
            line([(sg * hd['y'], z) for z in steps_of(a, b, 8)], 0.012)
        line([(sg * hd['y'], z) for z in steps_of(l0, l1, 12)], 0.006)
        strip('Grille post', (sg * (S.GRILLE['y'] + 0.012), l0 + 0.006), (sg * (S.GRILLE['y'] + 0.012), l1 - 0.006), 0.020, -0.012, 0.002, 'skirt')
    for y in (-0.33, 0.33):
        add(rod('Hood catch', 0.011, (FX - 0.01, y, S.Z_DASH - 0.022), (FX + 0.006, y, S.Z_DASH - 0.022), use('chassis'), coll, 12))
    # the cream louvres' hoods; the black grille's five bars
    l = S.FRONT_LOUVRES
    for a, b in l['y']:
        for z in l['z']:
            strip('Louvre hood', (a - 0.004, z + l['h'] / 2 + 0.006), (b + 0.004, z + l['h'] / 2 + 0.006), 0.018, -0.004, 0.010, 'paint')
    g = S.GRILLE
    for z in g['bars']:
        strip('Grille bar', (-g['y'], z), (g['y'], z), 0.022, -0.046, 0.002, 'skirt'); strip('Grille edge', (-g['y'] + 0.004, z + 0.012), (g['y'] - 0.004, z + 0.012), 0.004, -0.012, 0.004, 'rim_grey')
    # the lamps: square, an indicator over a clear lamp outside each
    l, i = S.HEADLIGHTS, S.INDICATORS
    for sg in (-1, 1):
        y0, y1, z0, z1 = sg * l['y'] - l['w'] / 2, sg * l['y'] + l['w'] / 2, *l['z']
        add(rr_prism('Lamp housing', y0 - 0.012, y1 + 0.012, z0 - 0.012, z1 + 0.012, 0.020, FX - 0.03, FX - 0.004, use('chassis'), coll))
        add(rr_ring('Lamp rim', y0, y1, z0, z1, 0.016, 0.010, FX - 0.02, FX + 0.004, use('alu'), coll)); add(rr_prism('Lamp lens', y0 + 0.009, y1 - 0.009, z0 + 0.009, z1 - 0.009, 0.010, FX - 0.02, FX + 0.001, use('head_lens'), coll))
        y0, y1, z0, z1 = sg * i['y'] - i['w'] / 2, sg * i['y'] + i['w'] / 2, *i['z']; m = (z0 + z1) / 2
        add(rr_prism('Indicator', y0 - 0.008, y1 + 0.008, z0 - 0.008, z1 + 0.008, 0.012, FX - 0.03, FX + 0.002, use('chassis'), coll))
        for a, b, mat in ((z0 + 0.002, m - 0.005, 'head_lens'), (m + 0.005, z1 - 0.002, 'amber')):
            add(rr_prism('Indicator lens', y0 + 0.002, y1 - 0.002, a, b, 0.008, FX - 0.03, FX + 0.014, use(mat), coll))
    add(rr_prism('Front plate', *S.PLATE, 0.008, FX - 0.004, FX + 0.007, use('plate_front'), coll))
    y, z = S.BUMPER_HOLES
    for sg in (-1, 1):
        add(rod('Bumper hole', 0.019, (FX - 0.01, sg * y, z), (FX + 0.002, sg * y, z), use('grille'), coll, 16))
        for yy, zz in ((0.72, 0.435), (0.72, 0.330), (0.92, 0.435), (0.92, 0.330)):
            add(rod('Bumper bolt', 0.009, (FX - 0.01, sg * yy, zz), (FX + 0.004, sg * yy, zz), use('paint_skirt'), coll, 10))
    for (py, pz), (ty, tz) in S.WIPERS:      # the driver's hangs from the brow, the other stands on the dash
        n, a, b = 10, Vector((FX + 0.024, py, pz)), Vector((FX + 0.020, ty, tz)); side = (b - a).cross(Vector((1, 0, 0))).normalized() * 0.016
        for k in range(n):
            add(rod('Wiper arm', 0.007, a + (b - a) * k / n, a + (b - a) * (k + 1) / n, use('chassis'), coll, 8))
            if k > 2:
                add(rod('Wiper blade', 0.009, a + (b - a) * k / n + side, a + (b - a) * (k + 1) / n + side, use('rubber'), coll, 8))
        add(part('Wiper motor', (0.045, 0.10, 0.030), (FX + 0.010, py, pz), use('chassis'), coll, 0.008))
    return P


def mirrors(M, coll, stage):
    """round-ended heads on short bent arms from the front corners, by the first windows"""
    use = (lambda k: M['clay']) if stage == 'cuts' else (lambda k: M[k])
    P = []
    for sg in (-1, 1):
        root, bend, x, y = (S.X(0.44), sg * (HW - 0.02), 2.055), (S.X(0.26), sg * (HW + 0.07), 2.045), S.X(0.17), sg * (HW + 0.09)
        for dz in (0.0, -0.05):
            a, b = (Vector(p) + Vector((0, 0, dz)) for p in (root, bend)); c = Vector((x + 0.01, y, 1.975 + dz))
            P.append(rod('Mirror arm', 0.010, a, b, use('mirror'), coll)); P.append(rod('Mirror arm', 0.010, b, c, use('mirror'), coll))
        for name, w, z0, z1, x0, x1, mat in (('head', 0.088, 1.660, 1.985, x - 0.030, x + 0.030, 'mirror'), ('glass', 0.074, 1.674, 1.971, x - 0.033, x - 0.029, 'mirror_glass')):
            o = rr_prism('Mirror ' + name, y - w, y + w, z0, z1, 0.073, x0, x1, use(mat), coll)
            if name == 'head' and stage == 'final':
                b = o.modifiers.new('Bevel', 'BEVEL'); b.width = 0.022; b.segments = 3; b.limit_method = 'ANGLE'
            P.append(o)
    return P


# ── the back, the chassis ─────────────────────────────────────────────────────────────────────────────────────────
def back(M, coll, stage):
    use = (lambda k: M['clay']) if stage == 'cuts' else (lambda k: M[k])
    P = []; add = P.append
    line = lambda pts, w=0.009: add(ribbon('Rear joint', [(RX - 0.001, *p) for p in pts], (-1, 0, 0), w, use('seam'), coll))
    across = lambda z, y0, y1: [(y, z) for y in steps_of(y0, y1, max(2, int(abs(y1 - y0) / 0.05)))]
    up = lambda y, z0, z1: [(y, z) for z in steps_of(z0, z1, max(2, int((z1 - z0) / 0.05)))]
    shelf = lambda name, y0, y1, z0, z1, proud, mat='paint', deep=0.02: add(part(name, (proud + deep, y1 - y0, z1 - z0), (RX + (deep - proud) / 2, (y0 + y1) / 2, (z0 + z1) / 2), use(mat), coll, min(0.006, (z1 - z0) / 3)))
    for w, name in ((S.REAR_UPPER_WINDOW, 'upper'), (S.REAR_LOWER_WINDOW, 'lower')):
        y, (z0, z1), r = w['y'], w['z'], w['corner']; add(rr_ring(f'Rear {name} rubber', -y, y, z0, z1, r, 0.036, RX - 0.008, RX + 0.022, use('rubber'), coll))
    w = S.REAR_LOWER_WINDOW; add(front_strip('Rear glass bar', (0.0, w['z'][0] + 0.03), (0.0, w['z'][1] - 0.03), 0.030, RX + 0.022, RX + 0.004, use('rubber'), coll))
    for n, name, band in ((S.REAR_NUMBER, 'Number rubber', 0.020), (S.REAR_VENT, 'Rear glass rubber', 0.022)):
        add(rr_ring(name, *n['y'], *n['z'], n['corner'], band, RX - 0.008, RX + 0.030, use('rubber'), coll))
    for z in (S.BEADS[0][0], S.REAR_LEDGE):      # the moulding right across, and the ledge over the engine
        add(front_strip('Rear ledge', (-HW + 0.10, z), (HW - 0.10, z), 0.020, RX + 0.004, RX - 0.010, use('paint'), coll))
    line(across(2.205, -HW + 0.10, HW - 0.10), 0.006)
    h = S.REAR_HATCH; pts = rr_points(*h['y'], *h['z'], 0.04); line(pts + pts[:1], 0.008)
    e = S.ENGINE_DOOR; (z0, z1), y = e['z'], e['y']
    line(up(-y, z0, z1), 0.012); line(up(y, z0, z1), 0.012); line(across(z0, -y, y), 0.012); line(across(z1, -y, y), 0.012); line(across(e['split'], -y, y), 0.012)
    for sg in (-1, 1):
        line(up(sg * S.REAR_JOINT_Y, S.REAR_BUMPER['z'][1] + 0.01, S.REAR_LEDGE - 0.01), 0.010)
    for yy in (-0.62, 0.0, 0.62):
        shelf('Engine hinge', yy - 0.055, yy + 0.055, z1 - 0.010, z1 + 0.010, 0.010)
    e = S.ENGINE_LOUVRES      # small pressed louvres, three groups of them
    for a, b in e['y']:
        (z0, z1), m, k = e['z'], e['rows'], e['cols']; pz, py = (z1 - z0) / m, (b - a) / k
        for i in range(m):
            for j in range(k):
                add(part('Louvre', (0.016, py - 0.012, 0.005), (RX + 0.002, a + (j + 0.5) * py, z0 + (i + 0.62) * pz), use('paint'), coll, 0, (0, math.radians(-35), 0)))
    y, z = S.ENGINE_HANDLE
    add(rod('Engine handle', 0.038, (RX + 0.01, y, z), (RX - 0.006, y, z), use('chassis'), coll, 24)); add(part('Engine handle', (0.020, 0.10, 0.020), (RX - 0.010, y - 0.03, z), use('alu'), coll, 0.006))
    n = S.REAR_SOCKET; add(rr_ring('Socket rim', *n['y'], *n['z'], 0.010, 0.010, RX - 0.006, RX + 0.02, use('chassis'), coll))
    # the lamps: tall dark units low on either side and again by the upper window
    for t, lenses in ((S.TAIL_LIGHTS, ('smoke_red', 'smoke_amber', 'smoke_red')), (S.REAR_TOP_LAMPS, ('smoke_amber', 'smoke_red', 'smoke_red'))):
        (a, b), (z0, z1) = t['y'], t['z']; pitch = (z1 - z0 - 0.016) / len(lenses)
        for sg in (-1, 1):
            y0, y1 = sorted((sg * a, sg * b)); add(rr_prism('Tail stack', y0, y1, z0, z1, 0.014, RX - 0.012, RX + 0.030, use('chassis'), coll))
            for k, mat in enumerate(lenses):      # from the foot
                add(rr_prism('Tail lens', y0 + 0.012, y1 - 0.012, z0 + 0.008 + k * pitch + 0.005, z0 + 0.008 + (k + 1) * pitch - 0.005, 0.010, RX - 0.019, RX, use(mat), coll))
    return P


def chassis(M, coll, stage):
    use = (lambda k: M['clay']) if stage == 'cuts' else (lambda k: M[k])
    P = [rod('Axle', 0.07, (ax, -0.95, S.WHEEL_RADIUS), (ax, 0.95, S.WHEEL_RADIUS), use('chassis'), coll) for ax in S.AXLES]
    P.append(part('Differential', (0.42, 0.42, 0.38), (S.DRIVEN_AXLE_X, 0.25, S.WHEEL_RADIUS), use('chassis'), coll, 0.03))
    for y in (-0.45, 0.45):
        P.append(part('Frame rail', (S.LENGTH - 1.4, 0.10, 0.20), (-0.1, y, 0.46), use('chassis'), coll))
    P.append(part('Fuel tank', (1.3, 0.45, 0.32), (S.X(5.2), 0.82, 0.48), use('chassis'), coll, 0.04))
    P.append(part('Battery box', (0.9, 0.42, 0.30), (S.X(5.1), -0.84, 0.48), use('chassis'), coll, 0.02))
    P.append(part('Sump', (0.80, 1.3, 0.22), (S.X(10.40), 0, 0.50), use('chassis'), coll, 0.05))
    P.append(rod('Exhaust', 0.055, (S.X(10.2), -0.75, 0.40), (S.X(10.95), -0.85, 0.40), use('chassis'), coll))
    return P


# ── inside ────────────────────────────────────────────────────────────────────────────────────────────────────────
def interior(M, coll):
    """Two saloons, seen through the glass: floors, ceilings, seats, the stairs, the cab, poles and lights."""
    P = []
    ZL, ZU, ZC = 0.68, 2.33, 4.135            # the two floors, the upper ceiling
    iw = HW - 0.09; back = S.X(10.15); X = S.X; dd = lambda x: S.LENGTH / 2 - x
    stair = (X(S.STAIRS[1]), X(S.STAIRS[0]))
    front_end = FX - 0.50; clear = S.ARCH_RADIUS + 0.03
    P.append(part('Lower floor', (front_end - back, 2 * (HW - 0.70), 0.06), ((front_end + back) / 2, 0, ZL - 0.03), M['floor'], coll))
    cuts = [back] + [v for ax in sorted(S.AXLES) for v in (ax - clear, ax + clear)] + [front_end]
    for a, b in zip(cuts[::2], cuts[1::2]):      # out to the sides between the arches
        for side in (1, -1):
            if b - a > 0.02:
                P.append(part('Lower floor', (b - a, iw - HW + 0.70, 0.06), ((a + b) / 2, side * (iw + HW - 0.70) / 2, ZL - 0.03), M['floor'], coll))
    P.append(part('Lower ceiling', (FX - back - 0.70, 2 * iw - 0.14, 0.06), ((FX + back) / 2 - 0.35, 0, ZU - 0.09), M['ceiling'], coll))
    P.append(part('Upper floor', (S.LENGTH - 0.95, 2 * iw - 0.14, 0.02), (-0.05, 0, ZU - 0.01), M['floor'], coll))
    P.append(part('Upper ceiling', (S.LENGTH - 1.2, 1.70, 0.03), (-0.05, 0, ZC), M['ceiling'], coll))
    P.append(part('Engine bulkhead', (0.03, 2 * iw, ZU - ZL), (back - 0.03, 0, (ZL + ZU) / 2), M['ceiling'], coll))
    for side in (1, -1):
        y = side * iw; edge = back
        for a, b in (sorted(S.NEAR_DOORS) if side > 0 else []) + [(X(0.60), FX)]:
            if a - edge > 0.05:
                P.append(part('Lining', (a - edge, 0.01, S.Z_LOWER_SILL - 1.16), ((a + edge) / 2, y, (S.Z_LOWER_SILL + 1.16) / 2), M['ceiling'], coll))
            edge = max(edge, b)
        P.append(part('Lining', (S.LENGTH - 1.0, 0.01, S.Z_UPPER_SILL - ZU), (0, side * (iw - 0.03), (S.Z_UPPER_SILL + ZU) / 2), M['ceiling'], coll))
        for zc, x, l in ((ZU - 0.125, (FX + back) / 2 - 0.3, FX - back - 1.4), (ZC - 0.022, 0.0, S.LENGTH - 1.8)):
            P.append(part('Ceiling light', (l, 0.08, 0.01), (x, side * 0.55, zc), M['lamp'], coll))
        for ax in S.AXLES:
            P.append(part('Wheel well', (2 * S.ARCH_RADIUS, 0.02, 0.95), (ax, side * (HW - 0.68), 0.72), M['wheelwell'], coll))

    def seat(x, y, zf, wdt=0.86):
        high = zf < 1 and any(abs(x - ax) < S.ARCH_RADIUS + 0.30 for ax in S.AXLES)      # over an arch: up on its box
        zf += 0.16 if high else 0.0
        P.append(part('Seat', (0.42, wdt, 0.10), (x, y, zf + 0.42), M['seat'], coll, 0.03))
        P.append(part('Seat back', (0.08, wdt, 0.46), (x - 0.21, y, zf + 0.67), M['seat'], coll, 0.03, rot=(0, math.radians(-8), 0)))
        if not high:
            P.append(part('Seat frame', (0.06, 0.06, 0.38), (x - 0.05, y, zf + 0.19), M['chassis'], coll))
        P.append(part('Grab rail', (0.03, wdt - 0.08, 0.03), (x - 0.24, y, zf + 0.92), M['alu'], coll, 0.008))
    x = FX - 1.25      # upper deck: rows down both sides, none over the stairs, a bench at the back
    while x > RX + 1.2:
        seat(x, 0.60, ZU)
        if not (stair[0] - 0.2 < x < stair[1] + 0.3):
            seat(x, -0.60, ZU)
        x -= 0.74
    seat(RX + 0.66, 0.0, ZU, wdt=1.9)
    # lower deck: the cab, a pair ahead of the exit, then back to the engine
    P.append(part('Cab partition', (0.03, 0.98, 1.1), (X(1.50), -0.64, ZL + 0.55), M['ceiling'], coll))
    P.append(part('Dashboard', (0.34, 0.98, 0.24), (X(0.52), -0.54, 1.20), M['chassis'], coll, 0.04))
    P.append(part('Driver seat', (0.45, 0.50, 0.10), (X(1.18), -0.62, ZL + 0.45), M['seat'], coll, 0.03))
    P.append(part('Driver seat back', (0.08, 0.50, 0.62), (X(1.43), -0.62, ZL + 0.80), M['seat'], coll, 0.03, rot=(0, math.radians(-12), 0)))
    bpy.ops.mesh.primitive_torus_add(major_radius=0.25, minor_radius=0.018, location=(X(0.74), -0.62, 1.46), rotation=(0, math.radians(-35), 0))
    o = bpy.context.object; o.name = 'Steering wheel'; o.data.materials.append(M['chassis']); link_only(o, coll); P.append(o)
    for sg in (1, -1):      # the front seats' rail upstairs, seen through the screen
        P.append(rod('Front rail', 0.016, (X(0.52), sg * 0.06, 3.47), (X(0.58), sg * 0.98, 3.47), M['pole'], coll))
    P.append(rod('Steering column', 0.03, (X(0.74), -0.62, 1.46), (X(0.54), -0.62, 1.05), M['chassis'], coll))
    P.append(part('Fare box', (0.28, 0.28, 0.80), (X(1.00), 0.05, ZL + 0.45), M['chassis'], coll, 0.02))
    for d in (1.85, 2.60):
        seat(X(d), 0.62, ZL); seat(X(d + 0.2), -0.62, ZL)
    d = 5.15
    while d < dd(back) - 1.1:
        seat(X(d), 0.62, ZL); seat(X(d), -0.62, ZL); d += 0.74
    seat(back + 0.40, 0.0, ZL + 0.12, wdt=2.1)
    n = 8; run, rise = (stair[1] - stair[0]) / n, (ZU - ZL) / n
    for i in range(n):
        top = ZL + (i + 1) * rise
        x = stair[1] - (i + 0.5) * run
        low = max(ZL, S.ARCH_Z + S.ARCH_RADIUS + 0.03) if abs(x - S.FRONT_AXLE_X) < S.ARCH_RADIUS + run else ZL      # the bottom ones stop above the front wheel
        if top - low > 0.02:
            P.append(part('Stair', (run + 0.005, 0.60, top - low), (x, -(iw - 0.30), (low + top) / 2), M['floor'], coll))
    P.append(part('Stair screen', (stair[1] - stair[0], 0.02, 0.95), ((stair[0] + stair[1]) / 2, -(iw - 0.64), ZU + 0.475), M['ceiling'], coll))
    for d in (1.45, 3.15, 4.75, 6.3, 7.9, 9.3):
        P.append(rod('Pole', 0.018, (X(d), 0.22, ZL), (X(d), 0.22, ZU - 0.12), M['pole'], coll))
    for d in (1.3, 3.2, 5.6, 7.6, 9.4):
        P.append(rod('Pole', 0.018, (X(d), 0.22, ZU), (X(d), 0.22, ZC), M['pole'], coll))
    for side in (1, -1):
        P.append(rod('Ceiling rail', 0.014, (back + 0.4, side * 0.28, ZU - 0.24), (FX - 1.7, side * 0.28, ZU - 0.24), M['alu'], coll))
        P.append(rod('Ceiling rail', 0.014, (RX + 0.8, side * 0.28, ZC - 0.12), (FX - 0.9, side * 0.28, ZC - 0.12), M['alu'], coll))
    return P


# ── step 4: the ends pushed to shape; the front narrowed; smooth normals ──────────────────────────────────────────
def shape_ends(objs):
    """every point through the spec's shape(): the plan corners, the ends' profiles, the brow, the bow across the front"""
    for o in objs:
        if o.name.startswith('Dragon body'):
            # the glass and the other cut floors are single big faces: a cut every few centimetres, up and down at both ends and across the front
            bm = bmesh.new(); bm.from_mesh(o.data)
            planes = [((0, i * 0.08 + 0.001, 0), (0, 1, 0), FX - 0.25) for i in range(-15, 16)] + [((0, 0, 1.38 + 0.05 * i), (0, 0, 1), None) for i in range(20)] + [((0, 0, 3.24 + 0.07 * i), (0, 0, 1), None) for i in range(13)]
            for co, no, only in planes:
                fs = [f for f in bm.faces if abs(f.normal.x) > 0.5 and f.calc_area() > 0.004 and abs(f.calc_center_median().x) > FX - 0.25 and (only is None or f.calc_center_median().x > only)]
                geom = list({v for f in fs for v in f.verts}) + list({e for f in fs for e in f.edges}) + fs
                bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-4, plane_co=co, plane_no=no)
            bm.to_mesh(o.data); bm.free()
        mw = o.matrix_world; inv = mw.inverted()
        for v in o.data.vertices:
            v.co = inv @ Vector(S.shape(*(mw @ v.co)))
        o.data.update()


def narrow(objs):
    """the front's narrowing, over everything but the wheels: the last change of shape"""
    for o in objs:
        mw = o.matrix_world; inv = mw.inverted()
        for v in o.data.vertices:
            v.co = inv @ Vector(S.tapered(*(mw @ v.co)))
        o.data.update()


def paint_regions(objs):
    """the livery's colours over the finished shape: the painted faces cut along each region's edges, then given its colour by where they lie"""
    for name, outline, half in LV.get('regions', []):
        pts = [(S.X(d), z) for d, z in outline]; n = len(pts)
        area = sum(pts[i][0] * pts[(i + 1) % n][1] - pts[(i + 1) % n][0] * pts[i][1] for i in range(n)); sg = 1 if area > 0 else -1
        planes = []      # each edge, its normal pointing out of the region
        for (x0, z0), (x1, z1) in zip(pts, pts[1:] + pts[:1]):
            planes.append((Vector((x0, 0, z0)), Vector((sg * (z1 - z0), 0, -sg * (x1 - x0))).normalized()))
        if half:
            planes += [(Vector((0, half, 0)), Vector((0, 1, 0))), (Vector((0, -half, 0)), Vector((0, -1, 0)))]
        for o in objs:
            mats = [m.name if m else '' for m in o.data.materials]
            key = 'Paint body' if name == 'body' else 'Paint ' + name
            if key not in mats:
                o.data.materials.append(bpy.data.materials[key]); mats.append(key)
            wet = {i for i, m in enumerate(mats) if m.startswith('Paint ')}; to = mats.index(key)
            bm = bmesh.new(); bm.from_mesh(o.data)
            for co, no in planes:      # only faces the region reaches, and only where an edge truly crosses them
                hit = []
                for f in bm.faces:
                    if f.material_index not in wet:
                        continue
                    if any(min((v.co - c).dot(m) for v in f.verts) > -1e-5 for c, m in planes):
                        continue
                    s = [(v.co - co).dot(no) for v in f.verts]
                    if min(s) < -1e-4 and max(s) > 1e-4:
                        hit.append(f)
                if hit:
                    geom = list({v for f in hit for v in f.verts}) + list({e for f in hit for e in f.edges}) + hit
                    bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-5, plane_co=co, plane_no=no)
            for f in bm.faces:
                if f.material_index in wet and all((f.calc_center_median() - c).dot(m) < 0 for c, m in planes):
                    f.material_index = to
            bm.to_mesh(o.data); bm.free()
    if LV.get('regions'):      # no paint underneath
        for o in objs:
            if o.name.startswith('Dragon body'):
                black = MAT_ORDER.index('wheelwell')
                for f in o.data.polygons:
                    if f.normal.z < -0.9 and f.center.z < 0.60 and abs(f.center.y) < HW - 0.02 and f.material_index in [0, 1, 2] + [MAT_ORDER.index(k) for k in INKS]:
                        f.material_index = black


def finish_surfaces(objs):
    for o in objs:
        if o.type != 'MESH':
            continue
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(35), keep_sharp_edges=True)
        if o.name.startswith('Dragon body'):   # flat glass: smooth normals across a big pane shade it in an X; the curved screens keep theirs
            for poly in o.data.polygons:
                if poly.material_index in (MAT_ORDER.index('glass'), MAT_ORDER.index('skirt')) and abs(poly.normal.y) > 0.9:
                    poly.use_smooth = False
        wn = o.modifiers.new('Weighted normals', 'WEIGHTED_NORMAL')
        wn.keep_sharp = True


# ── the lettering ─────────────────────────────────────────────────────────────────────────────────────────────────
def decal_material(name, path, solid):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; p = nt.nodes['Principled BSDF']
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(path)
    nt.links.new(t.outputs['Color'], p.inputs['Base Color']); p.inputs['Roughness'].default_value = 0.35
    if solid:      # the blinds: lit from behind a little
        nt.links.new(t.outputs['Color'], p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = 0.30
    else:
        nt.links.new(t.outputs['Alpha'], p.inputs['Alpha']); m.surface_render_method = 'BLENDED'
    return m


def lettering(coll):
    """the marks as flat pieces just off the finished skin, each with its own picture. d and z on the finished bus, y across the front on the untapered one"""
    if LIVERY not in S.BUSES:
        return []
    import dragon_marks as G
    C, K, I, B = G.C, G.K, S.INK, S.BUSES[LIVERY]
    tex = os.path.join(OUT, 'textures'); os.makedirs(tex, exist_ok=True); objs = []

    def lay(name, image, face, a, z, off=0.004, solid=False):
        """face: near, off, front, rear. a: the piece's two ends as read, left then right: d on the sides, y at the ends"""
        path = os.path.join(tex, name + '.png'); image.save(path)
        bm = bmesh.new(); uv = bm.loops.layers.uv.new(); nu, nv = max(1, round(abs(a[1] - a[0]) / 0.05)), max(1, round(abs(z[1] - z[0]) / 0.04))
        def put(i, j):
            t, h = a[0] + (a[1] - a[0]) * i / nu, z[0] + (z[1] - z[0]) * j / nv
            if face in ('near', 'off'):
                side = 1 if face == 'near' else -1; return S.X(t), side * (S.side_half_width(h) * S.taper(t, h) + off), h
            if face == 'rear':
                return S.shape(RX, t, h)[0] - off, t, h
            return S.tapered(S.shape(FX, t, h)[0] + off, t, h)
        vs = [[bm.verts.new(put(i, j)) for j in range(nv + 1)] for i in range(nu + 1)]
        for i in range(nu):
            for j in range(nv):
                f = bm.faces.new((vs[i][j], vs[i + 1][j], vs[i + 1][j + 1], vs[i][j + 1]))
                for loop, (p, q) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))):
                    loop[uv].uv = (p / nu, q / nv)
        objs.append(mesh_object('Lettering ' + name, bm, decal_material('Lettering ' + name, path, solid), coll))
    px = lambda a, z, k: (max(8, int(abs(a[1] - a[0]) * k)), max(8, int(abs(z[1] - z[0]) * k)))
    red, brown = I['red'], I['brown']

    # the blinds and the plates; the back's plate sits behind the dark glass beside its number
    y0, y1, z0, z1 = S.DEST; a, z = (y0 + 0.018, y1 - 0.018), (z0 + 0.018, z1 - 0.018)
    lay('blind_front', G.blind_front(*px(a, z, 1000), B['zh'], B['en'], B['number']), 'front', a, z, -0.022, True)
    n = S.SIDE_NUMBER; a, z = (n['d'][0] + 0.02, n['d'][1] - 0.02), (n['z'][0] + 0.02, n['z'][1] - 0.02)
    lay('number_near', G.number_box(*px(a, z, 1000), B['number'], 0.70, 0.80, 0.72), 'near', a, z, -0.022, True)
    n = S.REAR_NUMBER; a, z = (n['y'][1] - 0.02, n['y'][0] + 0.02), (n['z'][0] + 0.02, n['z'][1] - 0.02)
    lay('number_rear', G.number_box(*px(a, z, 1000), B['number'], 0.56, 0.57), 'rear', a, z, -0.022, True)
    y0, y1, z0, z1 = S.PLATE; a, z = (y0 + 0.004, y1 - 0.004), (z0 + 0.004, z1 - 0.004)
    lay('plate_front', C.plate(*px(a, z, 1600), B['plate'], (226, 226, 220), False), 'front', a, z, 0.009)
    n = S.REAR_VENT; y, h = sum(n['y']) / 2, sum(n['z']) / 2; a, z = (y + 0.250, y - 0.250), (h - 0.052, h + 0.052)
    lay('plate_rear', C.plate(*px(a, z, 1600), B['plate'], (150, 108, 20), False), 'rear', a, z, -0.012)

    d0, d1, z0, z1 = S.MARKS['kmb']; mark = G.kmb(red, brown)
    lay('kmb_near', mark, 'near', (d0, d1), (z0, z1)); lay('kmb_off', mark, 'off', (d1 + 0.03, d0 + 0.03), (z0, z1))
    lay('depot', K.ringed(B['depot'], red), 'front', (-0.937, -0.843), (1.055, 1.149)); a, z = (-0.940, -0.840), (1.004, 1.034)
    lay('fleet', K.tinted(C.stretched(B['fleet'], K.LATIN, *px(a, z, 2000)), red), 'front', a, z)
    lay('person_near', G.person(brown), 'near', (1.445, 1.550), (1.150, 1.297)); lay('person_exit', G.person(brown, True), 'near', (4.780, 4.885), (1.150, 1.297))
    a, z = (1.330, 1.590), (1.060, 1.125); lay('entrance', G.lines(['請由此上車', 'ENTRANCE'], *px(a, z, 2000), brown, 0.5), 'near', a, z)
    a, z = (1.640, 2.260), (1.180, 1.290); lay('capacity', G.lines(['UPPER DECK SEATING CAPACITY', 'LOWER DECK SEATING CAPACITY', 'STANDING CAPACITY'], *px(a, z, 1500), brown), 'near', a, z)
    a, z = (0.230, -0.330), (3.468, 3.500); lay('exit_rear', G.lines(['EMERGENCY EXIT'], *px(a, z, 2000), brown, 0.5), 'rear', a, z)
    return objs


# ── step 5: UVs ───────────────────────────────────────────────────────────────────────────────────────────────────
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


# ── renders ───────────────────────────────────────────────────────────────────────────────────────────────────────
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
    if NO_RENDER:
        return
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


# ── all of it ─────────────────────────────────────────────────────────────────────────────────────────────────────
def assemble(M, coll, stage):
    """the bus at one stage: (its skin, the rest joined, the wheels)"""
    body = body_mesh(M, stage); link_only(body, coll); end_cuts(body, M, stage)
    ends = join(front(M, coll, stage) + back(M, coll, stage), 'Dragon ends', coll)
    shape_ends([body, ends]); side_cuts(body, M, stage)
    wheels = place_wheels(make_wheel(M, coll, stage), make_wheel(M, coll, stage, True), coll)
    sides = details(M, coll, stage) + trims(M, coll, stage) + mirrors(M, coll, stage) + chassis(M, coll, stage)
    if stage == 'cuts':      # flat: no bevels yet
        for o in sides:
            for mod in list(o.modifiers):
                o.modifiers.remove(mod)
    sides = join(sides, 'Dragon sides', coll)
    det = [ends, sides] + ([join(interior(M, coll), 'Dragon interior', coll)] if stage == 'final' else [])
    narrow([body, *det])
    if stage == 'final':
        paint_regions([body, ends, sides])
    return [body], det, wheels


def steps(M, hero):
    """the steps before the finished bus: the drawing, the blockout, the cuts, the smoothing, each rendered"""
    add_blueprints(collection('1 Lines'))
    block = blockout(collection('2 Blockout'), M)
    render(hero, os.path.join(OUT, 'step2_blockout.png'))
    hide(block, True)
    skins, det, wheels = assemble(M, collection('3 Cuts (clay)'), 'cuts')
    render(hero, os.path.join(OUT, 'step3_loopcuts_flat.png'))
    finish_surfaces(skins + det + wheels[:2])
    render(hero, os.path.join(OUT, 'step4_bevel_smooth.png'))
    hide([*skins, *det, *wheels], True)


def main():
    reset_scene()
    M = materials()
    # by day, unlit, as photographed: glass over a reflector
    M['head_lens'] = material('Lamp glass', (0.50, 0.52, 0.52), rough=0.08, coat=1.0)
    M['tail'] = material('Tail glass', (0.42, 0.012, 0.012), rough=0.12, coat=1.0)
    M['amber'] = material('Amber glass', (0.62, 0.13, 0.01), rough=0.12, coat=1.0)
    add_ground(M)
    add_lights()
    stats = {}
    hero = camera('Cam hero', (FX + 7.5, 9.0, 3.4), (0.4, 0, 1.9), lens=36)
    rear34 = camera('Cam rear', (RX - 7.0, -8.0, 3.2), (-0.4, 0, 1.9), lens=36)
    if not SHAPE_ONLY and LIVERY == 'grey':      # the steps are the same bus for every livery
        steps(M, hero)
    fc = collection('5 Dragon')
    skins, det, wheels = assemble(M, fc, 'final')
    finish_surfaces(skins + det + wheels[:2])
    marks = lettering(fc)
    bus = [*skins, *det, *wheels, *marks]
    stats['final'] = report(bus)
    if SHAPE_ONLY:
        bpy.ops.file.pack_all()
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'dragon.blend'))
        print('STATS', json.dumps(stats), flush=True)
        return
    unwrap(skins + det + wheels[:2])
    render(hero, os.path.join(OUT, 'step5_final_front34.png'))
    render(rear34, os.path.join(OUT, 'final_rear34.png'))
    for name, loc, tgt, lens in [('detail_front_straight.png', (FX + 6.0, 0.0, 1.9), (FX, 0.0, 1.9), 50),
                                 ('detail_front_brow.png', (FX + 2.6, 2.4, 1.9), (FX, 0.2, 2.1), 40),
                                 ('detail_front_lamps.png', (FX + 1.7, 1.2, 1.1), (FX, 0.35, 0.95), 38),
                                 ('detail_door_wheel.png', (S.FRONT_AXLE_X + 0.2, 4.4, 1.3), (S.FRONT_AXLE_X + 0.2, 0, 1.2), 38),
                                 ('detail_rear.png', (RX - 3.2, -2.0, 1.9), (RX, -0.2, 1.9), 38)]:
        render(camera('Cam ' + name, loc, tgt, lens=lens), os.path.join(OUT, name))
    bpy.ops.file.pack_all()
    # files: the .blend keeps every step; the .glb the finished bus alone, at true scale
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'dragon.blend'))
    bpy.ops.object.select_all(action='DESELECT')
    for o in bus:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, f'dragon_{LIVERY}.glb'), use_selection=True, export_apply=True, export_format='GLB')
    stats['files'] = {f: os.path.getsize(os.path.join(OUT, f)) for f in ('dragon.blend', f'dragon_{LIVERY}.glb')}
    json.dump(stats, open(os.path.join(OUT, 'stats.json'), 'w'), indent=1)
    print('STATS', json.dumps(stats), flush=True)


main()
