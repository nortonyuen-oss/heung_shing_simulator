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
LIVERY = ARGS[ARGS.index('--livery') + 1] if '--livery' in ARGS else 'grey'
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
        'paint': material('Paint lower', S.LIVERIES[LIVERY]['lower'], rough=0.3, coat=0.6),
        'paint_upper': material('Paint upper', S.LIVERIES[LIVERY]['upper'], rough=0.3, coat=0.6),
        'rubber': material('Window rubber', (0.012, 0.012, 0.012), rough=0.6),
        'glass': material('Glass', (0.02, 0.035, 0.04), rough=0.03, alpha=0.42),
        'door': material('Door glass', (0.02, 0.03, 0.035), rough=0.06),
        'skirt': material('Skirt black', (0.02, 0.02, 0.02), rough=0.5),
        'bumper': material('Bumper', (0.05, 0.05, 0.055), rough=0.45),
        'wheelwell': material('Wheel well', (0.03, 0.03, 0.03), rough=0.8),
        'tyre': material('Tyre', (0.016, 0.016, 0.016), rough=0.85),
        'rim': material('Rim', (0.62, 0.63, 0.65), rough=0.3, metal=1.0),
        'hub': material('Wheel dish', (0.30, 0.31, 0.32), rough=0.45, metal=0.3),
        'head': material('Headlamp', (0.9, 0.9, 0.85), rough=0.1, emit=(1.0, 0.95, 0.82), emit_strength=1.5),
        'amber': material('Indicator', (0.9, 0.45, 0.05), rough=0.2, emit=(1.0, 0.5, 0.05), emit_strength=0.4),
        'tail': material('Tail lamp', (0.5, 0.02, 0.02), rough=0.2, emit=(1.0, 0.05, 0.03), emit_strength=0.8),
        'dest': material('Destination', (0.008, 0.008, 0.008), rough=0.25),
        'grille': material('Engine grille', (0.04, 0.04, 0.045), rough=0.6),
        'mirror': material('Mirror', (0.03, 0.03, 0.03), rough=0.3),
        'alu': material('Aluminium', (0.80, 0.81, 0.83), rough=0.22, metal=1.0),
        'seam': material('Panel joint', (0.01, 0.01, 0.012), rough=0.7),
        'plate_front': material('Plate front', (0.85, 0.85, 0.82), rough=0.4),
        'plate_rear': material('Plate rear', (0.85, 0.65, 0.05), rough=0.4),
        'blind': material('Blind', (0.85, 0.85, 0.80), rough=0.5, emit=(1.0, 0.98, 0.9), emit_strength=0.15),
        'chassis': material('Chassis', (0.025, 0.025, 0.028), rough=0.7),
        'floor': material('Floor', (0.10, 0.075, 0.06), rough=0.8),
        'ceiling': material('Lining cream', (0.70, 0.66, 0.55), rough=0.7),
        'seat': material('Seat vinyl', (0.28, 0.06, 0.04), rough=0.5),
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
MAT_ORDER = ['paint', 'paint_upper', 'alu', 'rubber', 'glass', 'door', 'skirt', 'wheelwell', 'dest', 'grille', 'tail']


def body_mesh(M, stage):
    """The section swept along every station (the loop cuts), the ends capped and rounded, the windows
    and doors inset and pushed in. stage 'cuts' stops before the bevels and the materials."""
    section = S.cross_section(roof_segments=8)
    n = len(section)
    bm = bmesh.new()
    rings = []
    for x in S.STATIONS:
        rings.append([bm.verts.new((x, y, z)) for (y, z) in section])
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((a[i], a[j], b[j], b[i]))
    rear_cap = bm.faces.new(list(reversed(rings[0])))
    front_cap = bm.faces.new(rings[-1])
    bm.normal_update()
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    # rounded ends: the caps' edges (not the bottom one) bevelled into the plan corners and the dome
    def cap_edges(cap):
        return [e for e in cap.edges if not all(abs(v.co.z - S.BODY_BOTTOM) < 1e-6 for v in e.verts)]
    bmesh.ops.bevel(bm, geom=cap_edges(front_cap), offset=S.FRONT_ROUND, segments=6, profile=0.5, affect='EDGES', clamp_overlap=True)
    bmesh.ops.bevel(bm, geom=cap_edges(rear_cap), offset=S.REAR_ROUND, segments=6, profile=0.5, affect='EDGES', clamp_overlap=True)
    bm.normal_update()
    # a cut round the whole body at the livery line, so the ends take the two colours too
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-4, plane_co=(0, 0, S.Z_LIVERY), plane_no=(0, 0, 1))
    bm.normal_update()

    mi = {k: i for i, k in enumerate(MAT_ORDER)}

    def side_faces(x0, x1, z0, z1, side):
        out = []
        for f in bm.faces:
            c = f.calc_center_median()
            if abs(f.normal.y) < 0.9 or (f.normal.y > 0) != (side > 0):
                continue
            if x0 < c.x < x1 and z0 < c.z < z1:
                out.append(f)
        return out

    def window(faces, inner_mat, corner=0.07, depth=0.035):
        """one face for the opening, its corners rounded, then a black rubber ring, a bright frame,
        and the glass pushed in"""
        faces = [f for f in faces if f.is_valid]
        if not faces:
            return
        f = faces[0] if len(faces) == 1 else bmesh.ops.dissolve_faces(bm, faces=faces)['region'][0]
        # the rubber ring first: the face inside it has clean corners, joined only to the ring, so
        # rounding them cannot pull at the body round the opening
        r = bmesh.ops.inset_individual(bm, faces=[f], thickness=0.012, depth=0.0, use_even_offset=True)
        for g in r['faces']:
            g.material_index = mi['rubber']
        # the in-line points other cuts left on the opening's edge go: nothing then sits between a
        # corner and its rounding
        flat = []
        for loop in f.loops:
            a = (loop.link_loop_prev.vert.co - loop.vert.co); b = (loop.link_loop_next.vert.co - loop.vert.co)
            if a.length > 1e-6 and b.length > 1e-6 and a.normalized().dot(b.normalized()) < -0.999:
                flat.append(loop.vert)
        if flat:
            c0, n0 = f.calc_center_median().copy(), f.normal.copy()
            bmesh.ops.dissolve_verts(bm, verts=flat)
            bm.normal_update()
            f = min((g for g in bm.faces if g.normal.dot(n0) > 0.99), key=lambda g: (g.calc_center_median() - c0).length)
        corners = []
        for loop in f.loops:
            a = (loop.link_loop_prev.vert.co - loop.vert.co); b = (loop.link_loop_next.vert.co - loop.vert.co)
            if a.length > 1e-6 and b.length > 1e-6 and abs(a.normalized().dot(b.normalized())) < 0.5:
                corners.append(loop.vert)
        if corners:
            c0, area0, n0 = f.calc_center_median().copy(), f.calc_area(), f.normal.copy()
            bmesh.ops.bevel(bm, geom=corners, offset=corner, segments=5, profile=0.5, affect='VERTICES', clamp_overlap=True)
            bm.normal_update()
            f = min((g for g in bm.faces if g.normal.dot(n0) > 0.99 and g.calc_area() > 0.8 * area0),
                    key=lambda g: (g.calc_center_median() - c0).length)
        for thickness, mat, d in ((0.022, 'alu', 0.006), (0.006, 'rubber', -depth)):
            r = bmesh.ops.inset_individual(bm, faces=[f], thickness=thickness, depth=d, use_even_offset=True)
            for g in r['faces']:
                g.material_index = mi[mat]
        f.material_index = mi[inner_mat]

    for side in (1, -1):
        for a, b in S.UPPER_BAYS:
            window(side_faces(a, b, S.Z_UPPER_SILL, S.Z_UPPER_HEAD, side), 'glass')
    for a, b in S.NEAR_LOWER:
        window(side_faces(a, b, S.Z_LOWER_SILL, S.Z_LOWER_HEAD, 1), 'glass')
    for a, b in S.NEAR_DOORS:
        window(side_faces(a, b, S.BODY_BOTTOM - 0.01, S.Z_DOOR_HEAD, 1), 'glass', corner=0.03, depth=0.07)
    for a, b in S.OFF_CAB:
        window(side_faces(a, b, S.Z_LOWER_SILL, S.Z_DOOR_HEAD, -1), 'glass')
    for a, b in S.OFF_LOWER:
        window(side_faces(a, b, S.Z_LOWER_SILL, S.Z_LOWER_HEAD, -1), 'glass')
    # livery: the upper colour above the line, a black rubbing strip round the bottom
    for f in bm.faces:
        c = f.calc_center_median()
        if f.material_index != 0:
            continue
        if c.z > S.Z_LIVERY:
            f.material_index = mi['paint_upper']
        elif c.z < S.Z_SKIRT and abs(f.normal.z) < 0.5:
            f.material_index = mi['skirt']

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


def side_prism(name, pts, mat, side):
    """a prism through one side, its outline pts (x, z): the wing's raked window"""
    bm = bmesh.new()
    y0, y1 = side * (S.WIDTH / 2 - 0.05), side * (S.WIDTH / 2 + 0.2)
    a = [bm.verts.new((x, y0, z)) for x, z in pts]
    b = [bm.verts.new((x, y1, z)) for x, z in pts]
    bm.faces.new(a); bm.faces.new(list(reversed(b)))
    for i in range(len(pts)):
        j = (i + 1) % len(pts)
        bm.faces.new((a[i], a[j], b[j], b[i]))
    return mesh_object(name, bm, mat, bpy.context.scene.collection)


def body_cuts(body, M, stage):
    """The wings at the upper deck's back, the ends' windows and boxes, the grille, the arches."""
    use = (lambda k: M['clay']) if stage == 'cuts' else (lambda k: M[k])
    fx, rx, lx = S.FRONT_X, S.REAR_X, S.LOWER_REAR_X
    tmp = bpy.context.scene.collection
    round_top_edge(body, fx, S.CAP_DOME, 1, use('paint_upper'))   # the cap's crown
    # the back: the lower deck square at lx; above the waist the sides sweep back to the roof's end (the wings)
    bm = bmesh.new()
    prof = [(rx - 0.5, -0.5), (lx, -0.5), (lx, S.Z_WAIST), (rx, S.HEIGHT + 0.02), (rx, S.HEIGHT + 0.5), (rx - 0.5, S.HEIGHT + 0.5)]
    a = [bm.verts.new((x, -S.WIDTH, z)) for x, z in prof]; b = [bm.verts.new((x, S.WIDTH, z)) for x, z in prof]
    bm.faces.new(a); bm.faces.new(list(reversed(b)))
    for i in range(len(prof)):
        j = (i + 1) % len(prof); bm.faces.new((a[i], a[j], b[j], b[i]))
    cut_with(body, mesh_object('Wing profile', bm, use('paint_upper'), tmp))
    round_top_edge(body, rx, 0.14, -1, use('paint_upper'))
    # between the wings the back is set in, the window in it; the roof runs on over it
    r = S.REAR_UPPER_PANEL
    cut(body, (0.8, 2 * r['y'], r['z'][1] - r['z'][0]), (lx + r['depth'] - 0.4, 0, sum(r['z']) / 2), use('paint_upper'), 'Wing recess')
    back = lx + r['depth']
    w = S.REAR_UPPER_WINDOW
    cut_with(body, rr_prism('Rear upper window', -w['y'], w['y'], *w['z'], 0.06, back - 0.3, back + 0.035, use('glass'), tmp))
    w = S.REAR_NUMBER
    cut(body, (0.12, 2 * w['y'], w['z'][1] - w['z'][0]), (lx, 0, sum(w['z']) / 2), use('dest'), 'Rear number')
    for y0, y1 in S.REAR_LOWER_WINDOWS:
        cut_with(body, rr_prism('Rear lower window', y0, y1, *S.REAR_LOWER_Z, 0.07, lx - 0.3, lx + 0.035, use('glass'), tmp))
    # the wing's last side window, its back edge raked
    ww = S.WING_WINDOW
    for side in (1, -1):
        cut_with(body, side_prism('Wing window', [(S.X(ww['d0']), S.Z_UPPER_SILL), (S.X(ww['d1_sill']), S.Z_UPPER_SILL),
                                                  (S.X(ww['d1_head']), S.Z_UPPER_HEAD), (S.X(ww['d0']), S.Z_UPPER_HEAD)], use('rubber'), side))
    front_cuts(body, use)
    # round the front corners, beside the windscreen: the quarter lights
    q = S.QUARTER_LIGHTS
    for side in (1, -1):
        cut(body, (q['d'][1] - q['d'][0], 0.30, q['z'][1] - q['z'][0]), (S.X(sum(q['d']) / 2), side * S.WIDTH / 2, sum(q['z']) / 2), use('glass'), 'Quarter light')
    g = S.OFF_VENT
    cut(body, (g['x'][1] - g['x'][0], 0.06, g['z'][1] - g['z'][0]), (sum(g['x']) / 2, -S.WIDTH / 2, sum(g['z']) / 2), use('grille'), 'Engine vent')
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
    cyl(0.345, T + 0.004, 0, 'rim')                  # the rim's lip
    cyl(0.33, T - 0.04, 0, 'hub')                    # the dish, set in
    for i in range(8):                               # hand holes
        a = 2 * math.pi * (i + 0.5) / 8
        bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.04, depth=0.01, location=(0.245 * math.cos(a), (T - 0.04) / 2 + 0.002, 0.245 * math.sin(a)), rotation=(math.radians(90), 0, 0))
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
    use = (lambda k: M['clay']) if stage == 'cuts' else (lambda k: M[k])
    lx = S.LOWER_REAR_X
    parts = []
    a = S.REAR_APRON
    parts.append(box_part('Rear apron', (0.10, S.WIDTH - 0.02, a['z'][1] - a['z'][0]), (lx - 0.03, 0, sum(a['z']) / 2), use('bumper'), coll, 0.03))
    tl = S.TAIL_LIGHTS
    for sgn in (-1, 1):   # each corner: an amber lamp over two red, in a black surround
        h = (tl['z'][1] - tl['z'][0]) / 3
        parts.append(box_part('Tail surround', (0.03, tl['w'] + 0.03, tl['z'][1] - tl['z'][0] + 0.03), (lx - 0.008, sgn * tl['y'], sum(tl['z']) / 2), use('chassis'), coll, 0.008))
        for k, mat in enumerate(('tail', 'tail', 'amber')):
            parts.append(box_part('Tail lamp', (0.03, tl['w'], h - 0.012), (lx - 0.02, sgn * tl['y'], tl['z'][0] + (k + 0.5) * h), use(mat), coll, 0.006))
    # window sliders: a top-light bar across the wider side windows
    def slider(a, b, z, side):
        parts.append(box_part('Slider bar', (b - a - 0.06, 0.03, 0.022), ((a + b) / 2, side * (S.side_half_width(z) - 0.035), z), use('alu'), coll, 0))
        parts.append(box_part('Slider mullion', (0.022, 0.03, 0.18), ((a + b) / 2, side * (S.side_half_width(z) - 0.035), z + 0.09), use('alu'), coll, 0))
    for side in (1, -1):
        for a, b in S.UPPER_BAYS:
            slider(a, b, S.Z_UPPER_HEAD - 0.20, side)
    for side, bays in ((1, S.NEAR_LOWER), (-1, S.OFF_LOWER)):
        for a, b in bays:
            if b - a > 0.8:
                slider(a, b, S.Z_LOWER_HEAD - 0.20, side)
    # the engine vent's slats on the offside
    g = S.OFF_VENT
    for i in range(5):
        parts.append(box_part('Vent slat', (g['x'][1] - g['x'][0] - 0.04, 0.03, 0.014), (sum(g['x']) / 2, -S.WIDTH / 2 + 0.02, g['z'][0] + 0.03 + i * (g['z'][1] - g['z'][0] - 0.06) / 4), use('bumper'), coll, 0))
    # the glass behind the wing windows and the quarter lights
    ww = S.WING_WINDOW
    for side in (1, -1):
        x0, x1 = S.X(ww['d1_head']), S.X(ww['d0'])
        parts.append(box_part('Wing glass', (x1 - x0, 0.01, S.Z_UPPER_HEAD - S.Z_UPPER_SILL), ((x0 + x1) / 2, side * (S.WIDTH / 2 - 0.06), (S.Z_UPPER_SILL + S.Z_UPPER_HEAD) / 2), use('glass'), coll, 0))
    return parts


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


def trims(M, coll, stage):
    use = (lambda k: M['clay']) if stage == 'cuts' else (lambda k: M[k])
    fx, rx, W2 = S.FRONT_X, S.REAR_X, S.WIDTH / 2
    P = []
    L = S.LENGTH - 0.24
    for side in (1, -1):
        # the bright moulding along the livery line, the rain gutter at the cantrail
        m0 = S.LOWER_REAR_X + 0.02; m1 = fx - 0.12
        P.append(part('Moulding', (m1 - m0, 0.014, 0.028), ((m0 + m1) / 2, side * (W2 + 0.006), S.Z_LIVERY), use('alu'), coll, 0.004))
        P.append(part('Gutter', (L, 0.02, 0.022), (0, side * (S.side_half_width(S.Z_CANTRAIL) + 0.008), S.Z_CANTRAIL + 0.03), use('alu'), coll, 0.004))
        # the rubbing strip, broken at the doors on the nearside
        spans = [(S.LOWER_REAR_X + 0.12, fx - 0.12)]
        if side > 0:
            spans = []
            edge = S.LOWER_REAR_X + 0.12
            for a, b in sorted(S.NEAR_DOORS):
                spans.append((edge, a - 0.02)); edge = b + 0.02
            spans.append((edge, fx - 0.12))
        arches = [(ax - S.ARCH_RADIUS - 0.03, ax + S.ARCH_RADIUS + 0.03) for ax in (S.FRONT_AXLE_X, S.REAR_AXLE_X)]
        def broken(spans, gaps):
            out = []
            for a, b in spans:
                pieces = [(a, b)]
                for g0, g1 in gaps:
                    nxt = []
                    for p0, p1 in pieces:
                        if g1 <= p0 or g0 >= p1:
                            nxt.append((p0, p1))
                        else:
                            if g0 > p0: nxt.append((p0, g0))
                            if g1 < p1: nxt.append((g1, p1))
                    pieces = nxt
                out += pieces
            return out
        spans = broken(spans, arches)
        for a, b in spans:
            if b - a > 0.05:
                P.append(part('Rubbing strip', (b - a, 0.025, 0.06), ((a + b) / 2, side * (W2 + 0.01), 0.62), use('bumper'), coll, 0.008))
        # panel joints: a dark line at every pillar, between the decks and below the lower windows
        bays = sorted(S.UPPER_BAYS)
        for (a0, a1), (b0, b1) in zip(bays, bays[1:]):
            x = (a1 + b0) / 2
            P.append(part('Panel joint', (0.007, 0.004, S.Z_UPPER_SILL - S.Z_LIVERY - 0.06), (x, side * (W2 + 0.001), (S.Z_UPPER_SILL + S.Z_LIVERY) / 2), use('seam'), coll))
        lower = sorted(S.NEAR_LOWER + S.NEAR_DOORS) if side > 0 else sorted(S.OFF_LOWER + S.OFF_CAB)
        for (a0, a1), (b0, b1) in zip(lower, lower[1:]):
            x = (a1 + b0) / 2
            z0 = 0.66
            if any(abs(x - ax) < S.ARCH_RADIUS + 0.05 for ax in (S.FRONT_AXLE_X, S.REAR_AXLE_X)):
                z0 = S.WHEEL_RADIUS + S.ARCH_RADIUS + 0.04     # above the arch, not across it
            P.append(part('Panel joint', (0.007, 0.004, S.Z_LOWER_SILL - z0 - 0.04), (x, side * (W2 + 0.001), (S.Z_LOWER_SILL + z0) / 2), use('seam'), coll))
            P.append(part('Panel joint', (0.007, 0.004, S.Z_LIVERY - S.Z_LOWER_HEAD - 0.04), (x, side * (W2 + 0.001), (S.Z_LIVERY + S.Z_LOWER_HEAD) / 2), use('seam'), coll))
        gaps = arches + ([(a - 0.03, b + 0.03) for a, b in S.NEAR_DOORS] if side > 0 else [])
        for a, b in broken([(S.LOWER_REAR_X + 0.15, fx - 0.15)], gaps):
            P.append(part('Panel joint', (b - a, 0.004, 0.007), ((a + b) / 2, side * (W2 + 0.001), 1.18), use('seam'), coll))
        # mudflaps behind the wheels
        for ax in (S.FRONT_AXLE_X, S.REAR_AXLE_X):
            P.append(part('Mudflap', (0.012, 0.34, 0.30), (ax - S.ARCH_RADIUS - 0.02, side * (W2 - 0.2), 0.30), use('tyre'), coll))
    # across the ends
    P.append(part('Moulding', (0.014, S.WIDTH - 0.24, 0.028), (fx + 0.006, 0, S.Z_LIVERY), use('alu'), coll, 0.004))
    # roof vents
    # the wings' crease: a line down each wing, from the roof's end curving in to the waist
    for side in (1, -1):
        pts = [(S.REAR_X + 0.05 + 0.10 * t * t, S.HEIGHT - 0.25 - (S.HEIGHT - 0.25 - S.Z_WAIST - 0.05) * t) for t in (0, 0.25, 0.5, 0.75, 1.0)]
        for (x0, z0), (x1, z1) in zip(pts, pts[1:]):
            P.append(rod('Wing crease', 0.006, (x0, side * (W2 + 0.001), z0), (x1, side * (W2 + 0.001), z1), use('seam'), coll, 6))
    for x in (2.0, -1.6):
        P.append(part('Roof vent', (0.50, 0.50, 0.06), (x, 0, S.HEIGHT + 0.01), use('paint_upper'), coll, 0.02))
    return P


def front_and_back(M, coll, stage):
    use = (lambda k: M['clay']) if stage == 'cuts' else (lambda k: M[k])
    fx, lx = S.FRONT_X, S.LOWER_REAR_X
    P = []
    P.append(part('Rear plate', (0.02, 0.52, 0.11), (lx - 0.085, -0.40, 0.50), use('plate_rear'), coll, 0.004))
    r = S.REAR_UPPER_PANEL; back = lx + r['depth']
    w = S.REAR_UPPER_WINDOW
    P.append(rr_ring('Rear upper gasket', -w['y'] - 0.02, w['y'] + 0.02, w['z'][0] - 0.02, w['z'][1] + 0.02, 0.07, 0.035, back - 0.012, back + 0.002, use('rubber'), coll))
    for y in w['mullions']:
        P.append(part('Rear upper mullion', (0.02, 0.03, w['z'][1] - w['z'][0]), (back + 0.02, y, sum(w['z']) / 2), use('rubber'), coll))
    # the recess's frame: a bright edge round the set-in panel
    P.append(rr_ring('Wing recess edge', -r['y'] - 0.01, r['y'] + 0.01, r['z'][0] - 0.01, r['z'][1] + 0.01, 0.06, 0.02, back - 0.005, back + 0.004, use('alu'), coll))
    for y0, y1 in S.REAR_LOWER_WINDOWS:
        z0, z1 = S.REAR_LOWER_Z
        P.append(rr_ring('Rear lower gasket', y0 - 0.02, y1 + 0.02, z0 - 0.02, z1 + 0.02, 0.09, 0.035, lx - 0.012, lx + 0.002, use('rubber'), coll))
    rn = S.REAR_NUMBER
    P.append(part('Rear route number', (0.01, 2 * rn['y'] - 0.06, rn['z'][1] - rn['z'][0] - 0.06), (lx + 0.046, 0, sum(rn['z']) / 2), use('blind'), coll))
    P.append(part('Rear step handle', (0.04, 0.55, 0.05), (lx - 0.02, 0, 0.95), use('alu'), coll, 0.01))
    # door gear housings above the doors, the doors' leaves: frames, mid rail, kick panels, rubber seals
    y = S.WIDTH / 2 - 0.045
    for a, b in S.NEAR_DOORS:
        wdt = b - a; hgt = S.Z_DOOR_HEAD - S.BODY_BOTTOM - 0.04; zc = S.BODY_BOTTOM + 0.02 + hgt / 2
        n = 3 if wdt < 0.8 else 5
        for k in range(n):
            xk = a + 0.02 + (wdt - 0.04) * k / (n - 1)
            P.append(part('Door stile', (0.055 if k in (0, n - 1) else 0.045, 0.035, hgt), (xk, y, zc), use('paint'), coll, 0.006))
        for z in (S.BODY_BOTTOM + 0.04, S.BODY_BOTTOM + 0.36, S.Z_DOOR_HEAD - 0.04):
            P.append(part('Door rail', (wdt - 0.04, 0.035, 0.05), ((a + b) / 2, y, z), use('paint'), coll, 0.006))
        P.append(part('Door kick panel', (wdt - 0.06, 0.03, 0.30), ((a + b) / 2, y - 0.004, S.BODY_BOTTOM + 0.20), use('paint'), coll))
        P.append(part('Door gear', (wdt, 0.06, 0.07), ((a + b) / 2, S.WIDTH / 2 + 0.02, S.Z_DOOR_HEAD + 0.06), use('bumper'), coll, 0.01))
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
    P.append(part('Upper floor', (S.LENGTH - 0.25, 2 * iw, 0.02), (0, 0, ZU - 0.01), M['floor'], coll))
    P.append(part('Upper ceiling', (S.LENGTH - 0.3, 2.2, 0.04), (0, 0, 4.17), M['ceiling'], coll))
    # cream lining under the windows, inside
    for side in (1, -1):
        y = side * (S.WIDTH / 2 - 0.035)
        # below the lower windows: above the wheel arches only, and not behind the doors
        gaps = sorted(S.NEAR_DOORS) if side > 0 else []
        edge = back
        for a, b in gaps + [(fx - 0.1, fx)]:
            if a - edge > 0.05:
                P.append(part('Lining', (a - edge, 0.01, S.Z_LOWER_SILL - 1.16), ((a + edge) / 2, y, (S.Z_LOWER_SILL + 1.16) / 2), M['ceiling'], coll))
            edge = b
        # the wheel wells' inner walls
        for ax in (S.FRONT_AXLE_X, S.REAR_AXLE_X):
            P.append(part('Wheel well', (1.30, 0.02, 1.15), (ax, side * (S.WIDTH / 2 - 0.50), 0.58), M['wheelwell'], coll))
        P.append(part('Lining', (S.LENGTH - 0.3, 0.01, S.Z_UPPER_SILL - ZU), (0, y, (S.Z_UPPER_SILL + ZU) / 2), M['ceiling'], coll))
        P.append(part('Lining', (fx - back - 0.15, 0.01, ZU - S.Z_DOOR_HEAD), ((fx + back) / 2 - 0.05, y, (ZU + S.Z_DOOR_HEAD) / 2), M['ceiling'], coll))
        # light strips
        for zc in (ZU - 0.125, 4.145):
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
    seat(S.LOWER_REAR_X + S.REAR_UPPER_PANEL['depth'] + 0.55, 0.0, ZU, wdt=2.0)   # clear of the wings' recess
    # lower deck: the cab, the seats between the doors, the stairs, then the back
    P.append(part('Cab partition', (0.03, 1.05, 1.0), (S.X(1.42), -0.68, ZL + 0.5), M['ceiling'], coll))
    P.append(part('Dashboard', (0.35, 1.05, 0.30), (fx - 0.30, -0.65, 1.15), M['chassis'], coll, 0.03))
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
        P.append(rod('Pole', 0.018, (xs, 0.22, ZU), (xs, 0.22, 4.15), M['alu'], coll))
    for side in (1, -1):
        P.append(rod('Ceiling rail', 0.014, (rx + 0.6, side * 0.28, ZU - 0.20), (fx - 1.6, side * 0.28, ZU - 0.20), M['alu'], coll))
        P.append(rod('Ceiling rail', 0.014, (rx + 0.6, side * 0.28, 4.08), (fx - 0.4, side * 0.28, 4.08), M['alu'], coll))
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


def round_top_edge(body, x_end, r, sgn, mat):
    """the front (or back) dome: the roof's end edge cut round to radius r. The cutter is the corner
    quadrant beyond the radius' centre, less the cylinder."""
    cx, cz = x_end - sgn * r, S.HEIGHT - r
    bpy.ops.mesh.primitive_cube_add(size=1, location=(cx + sgn * 0.6, 0, cz + 0.6))
    box = bpy.context.object
    box.scale = (1.2, S.WIDTH + 0.6, 1.2)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    box.data.materials.append(mat)
    bpy.ops.mesh.primitive_cylinder_add(vertices=128, radius=r, depth=S.WIDTH + 1.0, location=(cx, 0, cz), rotation=(math.radians(90), 0, 0))
    cyl = bpy.context.object
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    mod = box.modifiers.new('cut', 'BOOLEAN'); mod.operation = 'DIFFERENCE'; mod.solver = 'EXACT'; mod.object = cyl
    bpy.context.view_layer.objects.active = box
    bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.data.objects.remove(cyl, do_unlink=True)
    mod = body.modifiers.new('Dome', 'BOOLEAN'); mod.operation = 'DIFFERENCE'; mod.solver = 'EXACT'; mod.object = box
    mod.material_mode = 'TRANSFER'
    bpy.context.view_layer.objects.active = body
    bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.data.objects.remove(box, do_unlink=True)


# ── the front, in detail (as on the CMB XF: one destination box, the route number beside it) ─────────
FRONT = dict(
    panes=[(-1.13, -0.02), (0.02, 1.13)],           # the two halves of the windscreen
    upper_panes=[(-1.10, -0.03), (0.03, 1.10)],
    screen_z=S.WINDSCREEN['z'], upper_z=S.UPPER_SCREEN['z'],
    dest_surround=(-0.71, 0.71, 2.56, 3.00), dest_box=(-0.63, 0.63, 2.62, 2.94),
    dest_blind=(-0.58, 0.22, 2.66, 2.90), dest_number=(0.27, 0.58, 2.66, 2.90),
)
ROUTE = dict(en='SHEUNG SHUI', zh='上水', number='70X')


def rr_points(y0, y1, z0, z1, r, seg=6):
    """a rounded rectangle in the Y-Z plane, anticlockwise seen from +X"""
    r = max(0.002, min(r, (y1 - y0) / 2 - 1e-4, (z1 - z0) / 2 - 1e-4))
    pts = []
    for (cy, cz, a0) in ((y1 - r, z0 + r, -90), (y1 - r, z1 - r, 0), (y0 + r, z1 - r, 90), (y0 + r, z0 + r, 180)):
        for i in range(seg + 1):
            a = math.radians(a0 + 90 * i / seg)
            pts.append((cy + r * math.cos(a), cz + r * math.sin(a)))
    return pts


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
    inn = rr_points(y0 + band, y1 - band, z0 + band, z1 - band, max(0.004, r - band))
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
        cut_with(body, rr_prism('Windscreen cut', y0, y1, *FRONT['screen_z'], 0.06, fx - 0.035, fx + 0.2, use('glass'), tmp))
    for y0, y1 in FRONT['upper_panes']:
        cut_with(body, rr_prism('Upper screen cut', y0, y1, *FRONT['upper_z'], 0.06, fx - 0.035, fx + 0.2, use('glass'), tmp))
    cut_with(body, rr_prism('Destination cut', *FRONT['dest_box'], 0.03, fx - 0.05, fx + 0.2, use('dest'), tmp))
    g = S.GRILLE
    cut_with(body, rr_prism('Grille cut', -g['y'], g['y'], *g['z'], 0.04, fx - 0.06, fx + 0.2, use('grille'), tmp))


def blind_images():
    """the route blinds, white on black: written as images the blind faces carry"""
    from PIL import Image, ImageDraw, ImageFont
    tex = os.path.join(OUT, 'textures'); os.makedirs(tex, exist_ok=True)
    en_font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSansCondensed-Bold.ttf' if os.path.exists('/usr/share/fonts/truetype/dejavu/DejaVuSansCondensed-Bold.ttf') else '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 98)
    zh_font = ImageFont.truetype('/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc', 150)
    num_font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 300)
    y0, y1, z0, z1 = FRONT['dest_blind']
    w, h = 860, int(860 * (z1 - z0) / (y1 - y0))
    im = Image.new('RGB', (w, h), (12, 12, 12)); d = ImageDraw.Draw(im)
    for text, font, cy in ((ROUTE['en'], en_font, h * 0.30), (ROUTE['zh'], zh_font, h * 0.72)):
        bw = d.textlength(text, font=font)
        d.text(((w - bw) / 2, cy), text, font=font, fill=(240, 240, 232), anchor='lm')
    blind = os.path.join(tex, 'blind_destination.png'); im.save(blind)
    y0, y1, z0, z1 = FRONT['dest_number']
    w, h = 330, int(330 * (z1 - z0) / (y1 - y0))
    im = Image.new('RGB', (w, h), (12, 12, 12)); d = ImageDraw.Draw(im)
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
        vs = [bm.verts.new((fx - 0.045, y, z)) for y, z in ((y0, z0), (y1, z0), (y1, z1), (y0, z1))]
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
    for y0, y1 in FRONT['panes']:
        P.append(rr_ring('Screen gasket', y0 - 0.02, y1 + 0.02, FRONT['screen_z'][0] - 0.02, FRONT['screen_z'][1] + 0.02, 0.08, 0.035, fx - 0.002, fx + 0.012, use('rubber'), coll))
    for y0, y1 in FRONT['upper_panes']:
        P.append(rr_ring('Upper gasket', y0 - 0.02, y1 + 0.02, FRONT['upper_z'][0] - 0.02, FRONT['upper_z'][1] + 0.02, 0.08, 0.033, fx - 0.002, fx + 0.012, use('rubber'), coll))
        P.append(part('Top light bar', (0.02, y1 - y0 - 0.02, 0.02), (fx - 0.03, (y0 + y1) / 2, FRONT['upper_z'][1] - 0.14), use('alu'), coll))
    # the nearside half of the windscreen split low down (the lower pane opens)
    y0, y1 = FRONT['panes'][1]
    P.append(part('Screen split', (0.03, y1 - y0, 0.03), (fx - 0.01, (y0 + y1) / 2, S.WINDSCREEN['split']), use('rubber'), coll))
    P.append(rr_ring('Destination surround', *FRONT['dest_surround'], 0.05, 0.075, fx - 0.002, fx + 0.025, use('paint_upper'), coll))
    P.append(rr_ring('Destination trim', *FRONT['dest_box'], 0.03, 0.018, fx - 0.002, fx + 0.008, use('rubber'), coll))
    P.append(part('Blind divider', (0.04, 0.04, FRONT['dest_box'][3] - FRONT['dest_box'][2] - 0.02), (fx - 0.03, 0.245, sum(FRONT['dest_box'][2:]) / 2), use('dest'), coll))
    # wipers: both hang from the top of the screen
    def wiper(pivot, tip):
        p0, p1 = Vector(pivot), Vector(tip)
        P.append(rod('Wiper arm', 0.009, p0, p1, use('chassis'), coll, 8))
        side = (p1 - p0).cross(Vector((1, 0, 0))).normalized() * 0.018
        P.append(rod('Wiper blade', 0.011, p0 + (p1 - p0) * 0.15 + side, p1 + side, use('rubber'), coll, 8))
        bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.025, depth=0.03, location=pivot, rotation=(0, math.radians(90), 0))
        o = bpy.context.object; o.name = 'Wiper pivot'; o.data.materials.append(use('chassis')); link_only(o, coll); P.append(o)
    wiper((fx + 0.02, -0.55, 2.28), (fx + 0.02, -0.25, 1.75))
    wiper((fx + 0.02, 0.60, 2.28), (fx + 0.02, 0.90, 1.75))
    # the grille: a bright surround, horizontal bars, a centre bar; the badge over it
    g = S.GRILLE; gz0, gz1 = g['z']
    P.append(rr_ring('Grille surround', -g['y'] - 0.03, g['y'] + 0.03, gz0 - 0.03, gz1 + 0.03, 0.05, 0.035, fx - 0.004, fx + 0.018, use('alu'), coll))
    for i in range(9):
        z = gz0 + 0.05 + i * (gz1 - gz0 - 0.10) / 8
        P.append(part('Grille bar', (0.03, 2 * g['y'] - 0.04, 0.022), (fx - 0.035, 0, z), use('bumper'), coll))
    for y in (-g['y'] / 2, 0, g['y'] / 2):
        P.append(part('Grille upright', (0.03, 0.022, gz1 - gz0 - 0.04), (fx - 0.03, y, (gz0 + gz1) / 2), use('bumper'), coll))
    b = S.BADGE
    P.append(part('Badge', (0.02, 2 * b['y'], b['z'][1] - b['z'][0]), (fx + 0.008, 0, sum(b['z']) / 2), use('alu'), coll, 0.008))
    # panel joints on the front, the bumper and its plate
    for z in (1.55, 0.66):
        P.append(part('Front joint', (0.004, S.WIDTH - 0.20, 0.007), (fx + 0.001, 0, z), use('seam'), coll))
    bz0, bz1 = S.FRONT_BUMPER['z']
    P.append(part('Bumper', (0.12, S.WIDTH + 0.02, bz1 - bz0), (fx + 0.03, 0, (bz0 + bz1) / 2), use('bumper'), coll, 0.03))
    P.append(part('Plate backing', (0.01, 0.56, 0.15), (fx + 0.091, 0.20, 0.44), use('chassis'), coll, 0.004))
    P.append(part('Front plate', (0.01, 0.52, 0.12), (fx + 0.097, 0.20, 0.44), use('plate_front'), coll, 0.003))
    P.append(part('Towing eye', (0.02, 0.10, 0.06), (fx + 0.09, -0.55, 0.40), use('chassis'), coll, 0.01))

    def lamp(name, y, z, r, lens, x=fx, ring=True):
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
        P.append(part('Indicator housing', (0.04, 0.16, 0.10), (fx + 0.02, sgn * ind['y'], ind['z']), use('chassis'), coll, 0.02))
        P.append(part('Indicator lens', (0.02, 0.13, 0.075), (fx + 0.042, sgn * ind['y'], ind['z']), use('amber'), coll, 0.012))
        P.append(part('Marker lamp', (0.09, 0.025, 0.05), (fx - 0.07, sgn * (S.WIDTH / 2 + 0.01), 2.42), use('amber'), coll, 0.01))
        # mirrors on long arms from the windscreen's top corners
        a = (fx - 0.05, sgn * (S.WIDTH / 2 - 0.01), 2.36)
        b = (fx + 0.10, sgn * (S.WIDTH / 2 + 0.20), 2.38)
        c = (fx + 0.14, sgn * (S.WIDTH / 2 + 0.26), 2.16)
        P.append(rod('Mirror arm', 0.017, a, b, use('chassis'), coll))
        P.append(rod('Mirror arm', 0.017, b, c, use('chassis'), coll))
        P.append(part('Mirror base', (0.10, 0.04, 0.08), a, use('chassis'), coll, 0.015))
        P.append(part('Mirror head', (0.05, 0.20, 0.30), (fx + 0.15, sgn * (S.WIDTH / 2 + 0.26), 2.00), use('chassis'), coll, 0.035))
        P.append(part('Mirror glass', (0.006, 0.17, 0.27), (fx + 0.123, sgn * (S.WIDTH / 2 + 0.26), 2.00), use('mirror_glass'), coll, 0.02))
    # the cab: the binnacle and its dials, the ticket machine, the sun visor
    P.append(part('Binnacle', (0.14, 0.50, 0.18), (fx - 0.42, -0.68, 1.50), use('chassis'), coll, 0.03))
    for dy in (-0.12, 0.12):
        bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.055, depth=0.01, location=(fx - 0.495, -0.68 + dy, 1.54), rotation=(0, math.radians(90), 0))
        o = bpy.context.object; o.name = 'Dial'; o.data.materials.append(use('blind')); link_only(o, coll); P.append(o)
    P.append(part('Sun visor', (0.20, 0.70, 0.01), (fx - 0.15, -0.60, 2.26), use('dest'), coll, 0, rot=(0, math.radians(20), 0)))
    return P


# ── step 4: bevels and smooth normals ────────────────────────────────────────────────────────────────
def rake_front(objs):
    """車頭微微斜入去, 上層好似 cap 帽: the lower deck's front leans back under the upper deck's, which stands forward"""
    x0 = S.X(S.RAKE_FADE)
    for o in objs:
        if o.type != 'MESH':
            continue
        mw = o.matrix_world; inv = mw.inverted()
        for v in o.data.vertices:
            w = mw @ v.co
            if w.x <= x0:
                continue
            if w.z >= S.CAP_LIP + S.CAP_LIP_H:
                lean = 0.0                                   # the cap: windows and dome, standing forward
            elif w.z > S.CAP_LIP:
                lean = S.CAP_TUCK / S.RAKE * (S.CAP_LIP + S.CAP_LIP_H - w.z) / S.CAP_LIP_H   # the lip's underside
            elif w.z >= S.CAP_FROM:
                lean = S.CAP_TUCK / S.RAKE                   # the destination panel, tucked in under the cap
            elif w.z > S.RAKE_TOP:
                f = (w.z - S.RAKE_TOP) / (S.CAP_FROM - S.RAKE_TOP)
                lean = 1.0 + f * (S.CAP_TUCK / S.RAKE - 1.0)
            else:
                lean = max(0.0, min(1.0, (w.z - S.RAKE_FROM) / (S.RAKE_TOP - S.RAKE_FROM)))
            k = min(1.0, (w.x - x0) / S.RAKE_FADE) * lean
            w.x -= S.RAKE * k
            v.co = inv @ w
        o.data.update()


def finish_surfaces(objs, body_bevel=True):
    for o in objs:
        if o.type != 'MESH':
            continue
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        if body_bevel and o.name.startswith('Victory body'):
            b = o.modifiers.new('Edge bevel', 'BEVEL')
            b.width = 0.008; b.segments = 2; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(35); b.harden_normals = True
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


def main():
    reset_scene()
    M = materials()
    add_ground(M)
    add_lights()
    stats = {}
    hero = camera('Cam hero', (S.FRONT_X + 7.5, 9.0, 3.4), (0.4, 0, 1.9), lens=38)
    rear34 = camera('Cam rear', (S.REAR_X - 7.0, -8.0, 3.2), (-0.4, 0, 1.9), lens=38)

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
    rake_front([body_c] + det_c)
    render(hero, os.path.join(OUT, 'step3_loopcuts_flat.png'))
    # 4 the same with bevels and smooth normals, still clay
    finish_surfaces([body_c] + det_c + [wheel_c])
    render(hero, os.path.join(OUT, 'step4_bevel_smooth.png'))
    hide([body_c, *wheels_c, *det_c], True)

    # 5 final: materials, UVs
    fc = collection('5 Victory')
    body = body_mesh(M, 'final'); body.name = 'Victory body'; link_only(body, fc); body_cuts(body, M, 'final')
    wheel = make_wheel(M, fc, 'final'); wheels = place_wheels(wheel, fc)
    det = [join(details(M, fc, 'final') + trims(M, fc, 'final') + front_and_back(M, fc, 'final') + front_detail(M, fc, 'final'), 'Victory details', fc),
           join(interior(M, fc), 'Victory interior', fc)]
    rake_front([body] + det)
    finish_surfaces([body] + det + [wheel])
    unwrap([body] + det + [wheel])
    signs = blinds(fc)
    rake_front([signs])
    det.append(signs)   # after the unwrap: the blinds keep their own UVs
    stats['final'] = report([body] + det + wheels)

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
