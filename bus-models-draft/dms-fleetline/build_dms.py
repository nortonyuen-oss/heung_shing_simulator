"""Daimler Fleetline DMS (the 「倫敦寶」, CMB XF class) in Blender, the hard-surface vehicle way, a step at a time:

1. blueprint   - the four views (make_blueprint.py) as reference images at true size, the sizes locked;
2. blockout    - the body as one box and the wheels as cylinders: proportions only;
3. loop cuts   - the body's section swept along the bus with a cut at every window pillar and band,
   + extrude     the windows and doors inset and pushed in, the wheel arches cut, one wheel made and copied;
4. bevel       - the front and rear corners and the roof's edge rounded, every hard edge bevelled,
   + smooth      smooth normals (by angle, weighted), the tyres' shoulders rounded;
5. UV + paint  - UVs unwrapped, and materials: paint, glass, rubber, lights, tyres, wheels.

Run with Blender's Python (bpy):  python build_dms.py <out_dir> [--samples N] [--quick]
Writes dms.blend, dms_cmb.glb, dms_london.glb and renders of each step into <out_dir>.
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
import dms_spec as S  # noqa: E402

ARGS = sys.argv[1:]
OUT = os.path.abspath(ARGS[0] if ARGS else os.path.join(HERE, 'out'))
SAMPLES = int(ARGS[ARGS.index('--samples') + 1]) if '--samples' in ARGS else 64
QUICK = '--quick' in ARGS
LIVERY = ARGS[ARGS.index('--livery') + 1] if '--livery' in ARGS else 'cmb'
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


def material(name, color, rough=0.5, metal=0.0, emit=None, emit_strength=0.0, coat=0.0):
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
    m.diffuse_color = (*color, 1)
    return m


def materials():
    return {
        'paint': material('Paint lower', S.LIVERIES[LIVERY]['lower'], rough=0.3, coat=0.6),
        'paint_upper': material('Paint upper', S.LIVERIES[LIVERY]['upper'], rough=0.3, coat=0.6),
        'rubber': material('Window rubber', (0.012, 0.012, 0.012), rough=0.6),
        'glass': material('Glass', (0.015, 0.022, 0.03), rough=0.04),
        'door': material('Door glass', (0.02, 0.03, 0.035), rough=0.06),
        'skirt': material('Skirt black', (0.02, 0.02, 0.02), rough=0.5),
        'bumper': material('Bumper', (0.05, 0.05, 0.055), rough=0.45),
        'wheelwell': material('Wheel well', (0.03, 0.03, 0.03), rough=0.8),
        'tyre': material('Tyre', (0.016, 0.016, 0.016), rough=0.85),
        'rim': material('Rim', (0.62, 0.63, 0.65), rough=0.3, metal=1.0),
        'hub': material('Hub', (0.25, 0.25, 0.26), rough=0.4, metal=1.0),
        'head': material('Headlamp', (0.9, 0.9, 0.85), rough=0.1, emit=(1.0, 0.95, 0.82), emit_strength=1.5),
        'amber': material('Indicator', (0.9, 0.45, 0.05), rough=0.2, emit=(1.0, 0.5, 0.05), emit_strength=0.4),
        'tail': material('Tail lamp', (0.5, 0.02, 0.02), rough=0.2, emit=(1.0, 0.05, 0.03), emit_strength=0.8),
        'dest': material('Destination', (0.01, 0.01, 0.01), rough=0.2, emit=(1.0, 0.75, 0.3), emit_strength=0.25),
        'grille': material('Engine grille', (0.04, 0.04, 0.045), rough=0.6),
        'mirror': material('Mirror', (0.03, 0.03, 0.03), rough=0.3),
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
MAT_ORDER = ['paint', 'paint_upper', 'rubber', 'glass', 'door', 'skirt', 'wheelwell', 'dest', 'grille', 'tail']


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

    def recess(faces, frame, depth, inner_mat, frame_mat='rubber'):
        if not faces:
            return
        r = bmesh.ops.inset_region(bm, faces=faces, thickness=frame, depth=0.0, use_even_offset=True)
        for f in r['faces']:
            f.material_index = mi[frame_mat]
        r2 = bmesh.ops.inset_region(bm, faces=faces, thickness=0.004, depth=-depth, use_even_offset=True)
        for f in r2['faces']:
            f.material_index = mi[frame_mat]
        for f in faces:
            f.material_index = mi[inner_mat]

    for side in (1, -1):
        for a, b in S.UPPER_BAYS:
            recess(side_faces(a, b, S.Z_UPPER_SILL, S.Z_UPPER_HEAD, side), 0.035, 0.03, 'glass')
    for a, b in S.NEAR_LOWER:
        recess(side_faces(a, b, S.Z_LOWER_SILL, S.Z_LOWER_HEAD, 1), 0.035, 0.03, 'glass')
    for a, b in S.NEAR_DOORS:
        recess(side_faces(a, b, S.BODY_BOTTOM - 0.01, S.Z_DOOR_HEAD, 1), 0.03, 0.06, 'door')
    recess(side_faces(*S.OFF_CAB, S.Z_LOWER_SILL, S.Z_DOOR_HEAD, -1), 0.035, 0.03, 'glass')
    for a, b in S.OFF_LOWER:
        recess(side_faces(a, b, S.Z_LOWER_SILL, S.Z_LOWER_HEAD, -1), 0.035, 0.03, 'glass')
    # livery: the upper colour above the line, a black rubbing strip round the bottom
    for f in bm.faces:
        c = f.calc_center_median()
        if f.material_index != 0:
            continue
        if c.z > S.Z_LIVERY:
            f.material_index = mi['paint_upper']
        elif c.z < S.Z_SKIRT and abs(f.normal.z) < 0.5:
            f.material_index = mi['skirt']

    mesh = bpy.data.meshes.new('DMS body')
    bm.to_mesh(mesh)
    bm.free()
    for k in MAT_ORDER:
        mesh.materials.append(M['clay'] if stage == 'cuts' else M[k])
    obj = bpy.data.objects.new('DMS body', mesh)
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


def body_cuts(body, M, stage):
    """The ends' windows, the destination box and grille pressed in, the wheel arches cut out."""
    use = (lambda k: M['clay']) if stage == 'cuts' else (lambda k: M[k])
    fx, rx = S.FRONT_X, S.REAR_X
    def pane(spec, x, mat, name, depth=0.06):
        z0, z1 = spec['z']; half = spec['y'] - spec['mullion'] / 2
        for sgn in (-1, 1):
            cut(body, (depth, half, z1 - z0), (x, sgn * (spec['mullion'] / 2 + half / 2), (z0 + z1) / 2), use(mat), name)
    def slab(y0, y1, z0, z1, x, mat, name, depth=0.06):
        cut(body, (depth, y1 - y0, z1 - z0), (x, (y0 + y1) / 2, (z0 + z1) / 2), use(mat), name)
    pane(S.WINDSCREEN, fx, 'glass', 'Windscreen')
    pane(S.UPPER_SCREEN, fx, 'glass', 'Upper screen')
    d = S.DESTINATION; slab(-d['y'], d['y'], *d['z'], fx, 'dest', 'Destination')
    a_, b_ = S.SIDE_BOXES['y']
    for sgn in (-1, 1):
        slab(min(sgn * a_, sgn * b_), max(sgn * a_, sgn * b_), *S.SIDE_BOXES['z'], fx, 'dest', 'Side box', 0.04)
    w = S.REAR_UPPER_WINDOW; slab(-w['y'], w['y'], *w['z'], rx, 'glass', 'Rear upper window')
    w = S.REAR_NUMBER; slab(-w['y'], w['y'], *w['z'], rx, 'dest', 'Rear number')
    # the lower deck's back sits in, above the engine box, under the upper deck
    r = S.REAR_RECESS
    cut(body, (2 * r['depth'], 2 * r['y'], r['z'][1] - r['z'][0]), (rx, 0, sum(r['z']) / 2), use('paint'), 'Rear recess')
    w = S.REAR_LOWER_WINDOW; slab(-w['y'], w['y'], *w['z'], rx + r['depth'], 'glass', 'Rear lower window')
    # the engine bay: louvres on the nearside, the radiator grille on the offside
    g = S.NEAR_LOUVRE; cut(body, (g['x'][1] - g['x'][0], 0.06, g['z'][1] - g['z'][0]), (sum(g['x']) / 2, S.WIDTH / 2, sum(g['z']) / 2), use('grille'), 'Louvres')
    g = S.OFF_GRILLE; cut(body, (g['x'][1] - g['x'][0], 0.08, g['z'][1] - g['z'][0]), (sum(g['x']) / 2, -S.WIDTH / 2, sum(g['z']) / 2), use('grille'), 'Radiator grille')
    for ax in (S.FRONT_AXLE_X, S.REAR_AXLE_X):
        cut(body, (S.ARCH_RADIUS, S.WIDTH + 0.4), (ax, 0, S.WHEEL_RADIUS), use('wheelwell'), 'Wheel arch', rotation=(math.radians(90), 0, 0), shape='cyl')


# ── one wheel, copied ────────────────────────────────────────────────────────────────────────────────
def make_wheel(M, coll, stage):
    use = (lambda k: M['clay']) if stage == 'cuts' else (lambda k: M[k])
    parts = []
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=S.WHEEL_RADIUS, depth=S.TYRE_WIDTH, rotation=(math.radians(90), 0, 0))
    tyre = bpy.context.object; tyre.data.materials.append(use('tyre')); parts.append(tyre)
    if stage == 'final':
        b = tyre.modifiers.new('Tyre shoulder', 'BEVEL'); b.width = 0.07; b.segments = 5; b.limit_method = 'ANGLE'
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=0.31, depth=S.TYRE_WIDTH + 0.01, rotation=(math.radians(90), 0, 0))
    rim = bpy.context.object; rim.data.materials.append(use('rim')); parts.append(rim)
    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.13, depth=S.TYRE_WIDTH + 0.05, rotation=(math.radians(90), 0, 0))
    hub = bpy.context.object; hub.data.materials.append(use('hub')); parts.append(hub)
    for i in range(8):                     # wheel nuts
        a = 2 * math.pi * i / 8
        bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.018, depth=0.03, location=(0.2 * math.cos(a), (S.TYRE_WIDTH + 0.01) / 2 + 0.01, 0.2 * math.sin(a)), rotation=(math.radians(90), 0, 0))
        nut = bpy.context.object; nut.data.materials.append(use('hub')); parts.append(nut)
    for p in parts:
        bpy.context.view_layer.objects.active = p
        for mod in list(p.modifiers):
            bpy.ops.object.modifier_apply(modifier=mod.name)
        # the parts' turn (on their side, the axle across the bus) and places go into their meshes, so the
        # wheel's own rotation is free for steering it round to face out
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
    fx, rx = S.FRONT_X, S.REAR_X
    parts = []
    parts.append(box_part('Front bumper', (0.12, S.WIDTH - 0.06, 0.24), (fx + 0.03, 0, 0.43), use('bumper'), coll, 0.03))
    parts.append(box_part('Rear bumper', (0.12, S.WIDTH - 0.06, 0.24), (rx - 0.03, 0, 0.43), use('bumper'), coll, 0.03))
    def disc(name, r, loc, mat, axis='x'):
        rot = (0, math.radians(90), 0) if axis == 'x' else (math.radians(90), 0, 0)
        bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=r, depth=0.04, location=loc, rotation=rot)
        o = bpy.context.object; o.name = name; o.data.materials.append(mat); link_only(o, coll); parts.append(o)
    for sgn in (-1, 1):
        disc('Headlamp', S.HEADLIGHTS['r'], (fx + 0.005, sgn * S.HEADLIGHTS['y'], S.HEADLIGHTS['z']), use('head'))
        disc('Sidelight', S.SIDELIGHTS['r'], (fx + 0.005, sgn * S.SIDELIGHTS['y'], S.SIDELIGHTS['z']), use('amber'))
        parts.append(box_part('Indicator', (0.03, 0.10, 0.07), (fx + 0.005, sgn * S.INDICATORS['y'], S.INDICATORS['z']), use('amber'), coll, 0.008))
        tl = S.TAIL_LIGHTS
        for k in range(3):   # a stack of three round lamps, as on the XF's back
            z = tl['z'][0] + 0.08 + k * (tl['z'][1] - tl['z'][0] - 0.16) / 2
            disc('Tail lamp', 0.045, (rx - 0.005, sgn * tl['y'], z), use('tail' if k else 'amber'))
        arm = box_part('Mirror arm', (0.04, 0.30, 0.03), (fx - 0.10, sgn * (S.WIDTH / 2 + 0.13), 2.35), use('bumper'), coll, 0.008)
        head = box_part('Mirror', (0.05, 0.20, 0.32), (fx - 0.08, sgn * (S.WIDTH / 2 + 0.30), 2.18), use('mirror'), coll, 0.02)
        parts += [arm, head]
    # the doors: glazed leaves in a painted frame, two panes a leaf, a kick panel at the foot
    y = S.WIDTH / 2 - 0.045
    for a, b in S.NEAR_DOORS:
        wdt = b - a; zc = (S.Z_DOOR_HEAD + S.BODY_BOTTOM) / 2; hgt = S.Z_DOOR_HEAD - S.BODY_BOTTOM - 0.06
        for k in range(1, 4):
            xk = a + wdt * k / 4
            parts.append(box_part('Door bar', (0.07 if k == 2 else 0.05, 0.03, hgt), (xk, y, zc), use('paint'), coll, 0.005))
        parts.append(box_part('Door seam', (0.015, 0.035, hgt), (a + wdt / 2, y, zc), use('rubber'), coll, 0))
        parts.append(box_part('Door kick panel', (wdt - 0.06, 0.03, 0.25), ((a + b) / 2, y, S.BODY_BOTTOM + 0.16), use('paint'), coll, 0.005))
    # window sliders: a top-light bar across the side windows (not the front ones)
    def slider(a, b, z, side):
        parts.append(box_part('Slider bar', (b - a - 0.06, 0.03, 0.025), ((a + b) / 2, side * (S.side_half_width(z) - 0.03), z), use('rubber'), coll, 0))
        parts.append(box_part('Slider mullion', (0.025, 0.03, 0.18), ((a + b) / 2, side * (S.side_half_width(z) - 0.03), z + 0.09), use('rubber'), coll, 0))
    for side in (1, -1):
        for a, b in S.UPPER_BAYS[1:-1]:
            slider(a, b, S.Z_UPPER_HEAD - 0.20, side)
    for a, b in [S.NEAR_LOWER[0], S.NEAR_LOWER[2]]:
        slider(a, b, S.Z_LOWER_HEAD - 0.20, 1)
    for a, b in [S.OFF_LOWER[0], S.OFF_LOWER[1]]:
        slider(a, b, S.Z_LOWER_HEAD - 0.20, -1)
    # the engine cover on the back, with a louvre pair either side
    ec = S.ENGINE_COVER
    parts.append(box_part('Engine cover', (0.04, 2 * ec['y'], ec['z'][1] - ec['z'][0]), (rx - 0.01, 0, sum(ec['z']) / 2), use('paint'), coll, 0.02))
    for sgn in (-1, 1):
        for i in range(4):
            parts.append(box_part('Louvre', (0.03, 0.32, 0.025), (rx - 0.035, sgn * 0.55, ec['z'][0] + 0.25 + i * 0.09), use('grille'), coll, 0.004))
    for i in range(6):
        g = S.OFF_GRILLE
        parts.append(box_part('Grille slat', (g['x'][1] - g['x'][0] - 0.06, 0.03, 0.02), (sum(g['x']) / 2, -S.WIDTH / 2 + 0.02, g['z'][0] + 0.06 + i * (g['z'][1] - g['z'][0] - 0.12) / 5), use('bumper'), coll, 0))
    return parts


# ── step 4: bevels and smooth normals ────────────────────────────────────────────────────────────────
def finish_surfaces(objs, body_bevel=True):
    for o in objs:
        if o.type != 'MESH':
            continue
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        if body_bevel and o.name.startswith('DMS body'):
            b = o.modifiers.new('Edge bevel', 'BEVEL')
            b.width = 0.008; b.segments = 2; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(35); b.harden_normals = True
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(35), keep_sharp_edges=True)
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
    det_c = details(M, cc, 'cuts')
    for o in det_c:  # flat: no bevels yet
        for mod in list(o.modifiers):
            o.modifiers.remove(mod)
    render(hero, os.path.join(OUT, 'step3_loopcuts_flat.png'))
    # 4 the same with bevels and smooth normals, still clay
    finish_surfaces([body_c] + det_c + [wheel_c])
    render(hero, os.path.join(OUT, 'step4_bevel_smooth.png'))
    hide([body_c, *wheels_c, *det_c], True)

    # 5 final: materials, UVs
    fc = collection('5 DMS')
    body = body_mesh(M, 'final'); body.name = 'DMS body'; link_only(body, fc); body_cuts(body, M, 'final')
    wheel = make_wheel(M, fc, 'final'); wheels = place_wheels(wheel, fc)
    det = details(M, fc, 'final')
    finish_surfaces([body] + det + [wheel])
    unwrap([body] + det + [wheel])
    stats['final'] = report([body] + det + wheels)

    render(hero, os.path.join(OUT, 'step5_final_front34.png'))
    render(rear34, os.path.join(OUT, 'final_rear34.png'))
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
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'dms.blend'))
    def export(name):
        bpy.ops.object.select_all(action='DESELECT')
        for o in [body, *det, *wheels]:
            o.select_set(True)
        bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name), use_selection=True, export_apply=True, export_format='GLB')
    export('dms_cmb.glb')
    # the same bus in London Transport red, as it ran before it came to Hong Kong
    for key, mat in (('lower', 'paint'), ('upper', 'paint_upper')):
        c = S.LIVERIES['london'][key]
        M[mat].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*c, 1)
        M[mat].diffuse_color = (*c, 1)
    render(hero, os.path.join(OUT, 'final_london_front34.png'))
    export('dms_london.glb')
    stats['files'] = {f: os.path.getsize(os.path.join(OUT, f)) for f in ('dms.blend', 'dms_cmb.glb', 'dms_london.glb')}
    json.dump(stats, open(os.path.join(OUT, 'stats.json'), 'w'), indent=1)
    print('STATS', json.dumps(stats), flush=True)


main()
