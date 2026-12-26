"""ADL Enviro500 MMC, KMB (三軸, 12 m, 城市脈搏 red) in Blender - from the Trident's build (build_alx.py), its front curved and
raked by warp_front; built the way the DMS and the LX were, the hard-surface vehicle way, a step at a time:

1. blueprint   - the four views (make_blueprint.py) as reference images at true size, the sizes locked;
2. blockout    - the body as one box and the wheels as cylinders: proportions only;
3. loop cuts   - the body's section swept along the bus with a cut at every window pillar and band,
   + extrude     the windows and doors inset and pushed in, the wheel arches cut, one wheel made and copied;
4. bevel       - the front and rear corners and the roof's edge rounded, every hard edge bevelled,
   + smooth      smooth normals (by angle, weighted), the tyres' shoulders rounded;
5. UV + paint  - UVs unwrapped, and materials: paint, glass, rubber, lights, tyres, wheels.

Run with Blender's Python (bpy):  python build_e5.py <out_dir> [--samples N] [--quick]
Writes e5.blend, e5_e5.glb (KMB livery) and renders of each step into <out_dir>.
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
import e5_spec as S  # noqa: E402

ARGS = sys.argv[1:]
OUT = os.path.abspath(ARGS[0] if ARGS else os.path.join(HERE, 'out'))
SAMPLES = int(ARGS[ARGS.index('--samples') + 1]) if '--samples' in ARGS else 64
QUICK = '--quick' in ARGS
LIVERY = ARGS[ARGS.index('--livery') + 1] if '--livery' in ARGS else 'e5'
LV = S.LIVERIES[LIVERY]
WHITE = LIVERY == 'white'
NWFB = LIVERY == 'nwfb'
N5 = getattr(S, 'E5', False) and NWFB     # 新巴's farewell livery on the Enviro500
if N5:   # its front, and its offside plain: no KMB slant over the stairs
    S.FRONT.update(S.N5_FRONT)
    S.OFF_UPPER_BAYS = S.UPPER_BAYS
    S.OFF_LOWER = S.OFF_LOWER_PLAIN + S.OFF_LOWER[1:]
    S.REAR_INTAKE, S.REAR_LOW_INTAKE = S.N5_REAR_INTAKE, S.N5_REAR_LOW_INTAKE
CTB = LIVERY == 'ctb'
C5 = getattr(S, 'E5', False) and LIVERY == 'ctb5'   # 城巴's livery on the Enviro500
L5 = getattr(S, 'E5', False) and LIVERY == 'nlb'    # 新大嶼山巴士's
if L5:   # the offside plain
    S.OFF_UPPER_BAYS = S.UPPER_BAYS
    S.OFF_LOWER = S.OFF_LOWER_PLAIN + S.OFF_LOWER[1:]
if C5:   # its bands' heights, the offside plain
    S.Z_BLUE, S.Z_RED = S.C5_LEVELS['blue'], S.C5_LEVELS['red']
    S.Z_LIVERY = S.Z_RED
    S.SIDE_LEVELS = sorted(set(S.SIDE_LEVELS + [S.Z_BLUE, S.Z_RED]))
    S.PINSTRIPE = S.C5_PINSTRIPE
    S.OFF_UPPER_BAYS = S.UPPER_BAYS
    S.OFF_LOWER = S.OFF_LOWER_PLAIN + S.OFF_LOWER[1:]
KMB = LIVERY == 'kmb'
E5 = getattr(S, 'E5', False)   # the Enviro500 MMC: KMB's red, its own front and back
OL = CTB or KMB or E5    # the Olympian's own liveries (and the shared paths they take)
ALX = getattr(S, 'ALX', False)   # the Trident's ALX500 body: its front and back
Z_LIVERY = S.NWFB_LIVERY if NWFB else S.Z_LIVERY
INK = LV.get('blind', (240, 240, 232))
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
        'glass': material('Glass', (0.006, 0.008, 0.009) if N5 else (0.02, 0.035, 0.04), rough=0.03, alpha=0.78 if N5 else 0.42),   # 新巴's tinted dark
        'door': material('Door glass', (0.02, 0.03, 0.035), rough=0.06),
        'skirt': material('Skirt black', (0.02, 0.02, 0.02), rough=0.5),
        'bumper': material('Bumper', LV['green'] if N5 else LV['band'] if C5 else (0.02, 0.02, 0.022) if L5 else LV['red'] if KMB or E5 else LV['band'] if CTB else (0.05, 0.05, 0.055) if not NWFB else LV['roof'], rough=0.45),   # Citybus: the blue skirt's   # NWFB's green
        'wheelwell': material('Wheel well', (0.03, 0.03, 0.03), rough=0.8),
        'tyre': material('Tyre', (0.016, 0.016, 0.016), rough=0.85),
        'rim': material('Rim', (0.62, 0.63, 0.65), rough=0.3, metal=1.0) if KMB or E5 else material('Rim', (0.40, 0.018, 0.022), rough=0.45) if CTB else material('Rim', (0.78, 0.75, 0.64), rough=0.35) if not NWFB else material('Rim', (0.62, 0.63, 0.65), rough=0.3, metal=1.0),   # cream on the CMB's (DA1 model), steel on NWFB's
        'hub': material('Wheel dish', (0.62, 0.63, 0.65), rough=0.3, metal=1.0) if CTB else material('Wheel dish', (0.70, 0.67, 0.56), rough=0.4) if not NWFB else material('Wheel dish', (0.40, 0.41, 0.42), rough=0.4, metal=0.6),
        'head': material('Headlamp', (0.9, 0.9, 0.85), rough=0.1, emit=(1.0, 0.95, 0.82), emit_strength=1.5),
        'amber': material('Indicator', (0.9, 0.45, 0.05), rough=0.2, emit=(1.0, 0.5, 0.05), emit_strength=0.4),
        'tail': material('Tail lamp', (0.5, 0.02, 0.02), rough=0.2, emit=(1.0, 0.05, 0.03), emit_strength=0.8),
        'dest': material('Destination', (0.008, 0.008, 0.008), rough=0.25),
        'grille': material('Engine grille', (0.04, 0.04, 0.045), rough=0.6),
        'mirror': material('Mirror', (0.03, 0.03, 0.03), rough=0.3),
        'alu': material('Aluminium', (0.80, 0.81, 0.83), rough=0.22, metal=1.0),
        'slant_silver': material('Slant silver', S.SLANT_SILVER if hasattr(S, 'SLANT_SILVER') else (0.7, 0.7, 0.7), rough=0.3, metal=0.4, coat=0.6),
        'stair_glass': material('Stair glazing', (0.008, 0.009, 0.011), rough=0.05, coat=1.0),   # the MMC's, over the stairs: dark, glossy
        'seam': material('Panel joint', (0.01, 0.01, 0.012), rough=0.7),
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
        'stripe': material('Stripe white', (0.86, 0.86, 0.84), rough=0.3, coat=0.6),
        'roof': material('Roof', LV.get('roof', LV['upper']), rough=0.55),   # matt: a glossy green roof mirrors the sky white
        'band': material('Band blue', LV.get('band', (0.01, 0.42, 0.62)), rough=0.3, coat=0.6),
        'red': material('Paint red', LV.get('red', (0.7, 0.02, 0.02)), rough=0.3, coat=0.6),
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
    f.visible_camera = False      # the 11 m bus brings the hero camera near enough to see it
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
    bp_dir = os.path.join(HERE, 'blueprint_kmb' if KMB else 'blueprint')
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
    for ax in S.AXLES:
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
MAT_ORDER = ['paint', 'paint_upper', 'alu', 'rubber', 'glass', 'door', 'skirt', 'wheelwell', 'dest', 'grille', 'tail', 'roof', 'band', 'red']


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
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-4, plane_co=(0, 0, Z_LIVERY), plane_no=(0, 0, 1))
    if OL:     # the red band and the blue under it, round the ends too; the roof white above the windows
        for z in (S.Z_BLUE, S.Z_UPPER_BAND[1]):
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-4, plane_co=(0, 0, z), plane_no=(0, 0, 1))
    if ALX:    # the front's black panel and the windscreen's surround: their edges, round the corners
        for z in (S.FRONT['black'][2], *S.FRONT['screen_black']):
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-4, plane_co=(0, 0, z), plane_no=(0, 0, 1))
    if NWFB:   # the green roof's edge, round the ends too
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-4, plane_co=(0, 0, S.Z_UPPER_BAND[1]), plane_no=(0, 0, 1))
    bm.normal_update()

    mi = {k: i for i, k in enumerate(MAT_ORDER)}

    def side_faces(x0, x1, z0, z1, side):
        out = []
        for f in bm.faces:
            c = f.calc_center_median()
            # on that side of the bus, facing out (a face's normal alone can be turned by an inset)
            if abs(f.normal.y) < 0.9 or (f.normal.y > 0) != (side > 0) or (c.y > 0) != (side > 0):
                continue
            if x0 < c.x < x1 and z0 < c.z < z1:
                out.append(f)
        return out

    def window(faces, inner_mat, corner=0.09, depth=0.035, ring=0.05, frame=0.004):
        """one face for the opening, its corners rounded, then a black rubber ring, a bright frame,
        and the glass pushed in"""
        faces = [f for f in faces if f.is_valid]
        if not faces:
            return
        f = faces[0] if len(faces) == 1 else bmesh.ops.dissolve_faces(bm, faces=faces)['region'][0]
        # the rubber ring first: the face inside it has clean corners, joined only to the ring, so
        # rounding them cannot pull at the body round the opening
        r = bmesh.ops.inset_individual(bm, faces=[f], thickness=ring, depth=0.0, use_even_offset=True)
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
        for thickness, mat, d in ((frame, 'alu', 0.004), (0.012, 'rubber', -depth)):
            r = bmesh.ops.inset_individual(bm, faces=[f], thickness=thickness, depth=d, use_even_offset=True)
            for g in r['faces']:
                g.material_index = mi[mat]
        f.material_index = mi[inner_mat]

    for side in (1, -1):
        for a, b in (getattr(S, 'OFF_UPPER_BAYS', S.UPPER_BAYS) if side < 0 else S.UPPER_BAYS):
            window(side_faces(a, b, S.Z_UPPER_SILL, S.Z_UPPER_HEAD, side), 'glass')
    for a, b in S.NEAR_LOWER:
        window(side_faces(a, b, S.Z_LOWER_SILL, S.Z_LOWER_HEAD, 1), 'glass')
    for a, b in S.NEAR_DOORS:
        window(side_faces(a, b, S.BODY_BOTTOM - 0.01, S.Z_DOOR_HEAD, 1), 'glass', corner=0.03, depth=0.07, ring=0.012, frame=0.022)
    for a, b in S.OFF_CAB:
        window(side_faces(a, b, S.Z_LOWER_SILL, S.Z_DOOR_HEAD, -1), 'glass', corner=0.05)
    for a, b in S.OFF_LOWER:
        window(side_faces(a, b, S.Z_LOWER_SILL, S.Z_LOWER_HEAD, -1), 'glass')
    # livery: cream above the line; the windows' black bands, from the first window of a run to its last
    bands = [(a, b, S.Z_LOWER_BAND, 1) for a, b in S.NEAR_BANDS] + [(a, b, S.Z_LOWER_BAND, -1) for a, b in S.OFF_BANDS]
    bands += [(*S.UPPER_BAND, S.Z_UPPER_BAND, sd) for sd in (1, -1)] if S.UPPER_BAND else []
    for f in bm.faces:
        c = f.calc_center_median()
        if f.material_index != 0:
            continue
        if N5:   # 新巴: white above the lower windows and the ends all the way down; orange below; green round the
            # roof's edge (its flat top white) and along the ends' foot
            side = abs(c.y) > S.WIDTH / 2 - 0.12 and abs(f.normal.x) < 0.5
            if c.z > S.Z_UPPER_BAND[1]:
                f.material_index = mi['roof']   # the roof all green (Norton: 新巴個頂好似全綠色)
            elif side and c.z > S.Z_UPPER_HEAD + 0.01:   # the green over the upper windows, up into the roof's edge
                f.material_index = mi['roof']
            elif side and any(lo - 0.03 < c.z < hi + 0.03 for lo, hi in ((S.Z_UPPER_SILL, S.Z_UPPER_HEAD),) + (((S.Z_LOWER_SILL, S.Z_LOWER_HEAD),) if c.x > S.X(S.N5_REAR_WHITE) else ())):
                f.material_index = mi['rubber']   # the pillars between the panes black, the windows one dark band (Norton)
            elif abs(f.normal.x) > 0.5:
                f.material_index = mi['roof'] if c.z < S.Z_RED else mi['paint_upper']
            elif c.z > S.Z_LOWER_HEAD - 0.02 or (side and c.x < S.X(S.N5_REAR_WHITE) and c.z > S.N5_REAR_CORNER['z'][1] - 0.02):
                f.material_index = mi['paint_upper']   # the back corner's panel white down to the green wedge
        elif (C5 or L5) and abs(c.y) > S.WIDTH / 2 - 0.12 and abs(f.normal.x) < 0.5 and any(lo - 0.03 < c.z < hi + 0.03 for lo, hi in ((S.Z_UPPER_SILL, S.Z_UPPER_HEAD),) + (((S.Z_LOWER_SILL, S.Z_LOWER_HEAD),) if c.x > S.X(S.N5_REAR_WHITE) else ())):
            f.material_index = mi['rubber']   # 城巴's windows one black band each deck, as on 6300
        elif L5 and c.z < S.Z_UPPER_SILL and (f.normal.x < -0.5 or (abs(f.normal.x) < 0.5 and c.x < S.X(6.0))):
            f.material_index = mi['band']     # 新大嶼山巴士's back half mint below the upper windows (round the arches, the back)
        elif OL and not (abs(f.normal.y) > 0.9 and any(a - 0.06 < c.x < b + 0.06 and z[0] < c.z < z[1] and (c.y > 0) == (sd > 0) for a, b, z, sd in bands)):
            f.material_index = mi['roof'] if c.z > S.Z_UPPER_BAND[1] and (not E5 or f.normal.z > 0.9) else mi['band'] if c.z < S.Z_BLUE else mi['red'] if c.z < S.Z_RED else 0
        elif not NWFB and abs(f.normal.y) > 0.9 and any(a - 0.06 < c.x < b + 0.06 and z[0] < c.z < z[1] and (c.y > 0) == (sd > 0) for a, b, z, sd in bands):
            f.material_index = mi['rubber']
        elif NWFB and c.z > S.Z_UPPER_BAND[1] and f.normal.z < 0.93:
            # the green round the roof's curved edge and the domes, the flat top white (Norton: 新巴綠色車頂唔係成塊綠色)
            f.material_index = mi['roof']
        elif c.z > Z_LIVERY or (NWFB and abs(f.normal.x) > 0.5):   # NWFB: the ends white all the way down
            f.material_index = mi['paint_upper']

    if ALX:   # the front's faces, the corners' too, black in the panel and round the windscreen (2106, KN 5992)
        b, sb = S.FRONT['black'], S.FRONT['screen_black']
        for f in bm.faces:
            c = f.calc_center_median()
            if f.normal.x > 0.35 and c.x > S.FRONT_X - 0.5 and (b[2] < c.z < b[3] or sb[0] < c.z < sb[1]):
                f.material_index = mi['rubber']
    mesh = bpy.data.meshes.new('Body')
    bm.to_mesh(mesh)
    bm.free()
    for k in MAT_ORDER:
        mesh.materials.append(M['clay'] if stage == 'cuts' else M[k])
    obj = bpy.data.objects.new('DA body', mesh)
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
    dome = use('roof' if NWFB or OL else 'paint_upper')     # NWFB: the domes green with the roof's edge
    round_top_edge(body, fx, S.FRONT_DOME, 1, use('rubber') if E5 else dome, S.FRONT_DOME_X)
    round_top_edge(body, rx, S.REAR_DOME, -1, use('roof') if N5 else use('paint_upper') if E5 else dome, S.REAR_DOME_X)
    def slab(y0, y1, z0, z1, x, mat, name, depth=0.06):
        cut(body, (depth, y1 - y0, z1 - z0), (x, (y0 + y1) / 2, (z0 + z1) / 2), use(mat), name)
    front_cuts(body, use)
    tmp = bpy.context.scene.collection
    w = S.REAR_UPPER_WINDOW
    cut_with(body, rr_prism('Rear upper window', -w['y'], w['y'], *w['z'], 0.06, rx - 0.2, rx + 0.035, use('glass'), tmp))
    w = S.REAR_NUMBER; slab(-w['y'], w['y'], *w['z'], rx, 'dest', 'Rear number')
    # the two dark windows over the engine
    for y0, y1 in S.REAR_LOWER_WINDOWS:
        cut_with(body, rr_prism('Rear lower window', y0, y1, *S.REAR_LOWER_Z, 0.06, rx - 0.2, rx + 0.035, use('door'), tmp))
    for ax in S.AXLES:
        cut(body, (S.ARCH_RADIUS, S.WIDTH + 0.4), (ax, 0, S.WHEEL_RADIUS), use('wheelwell'), 'Wheel arch', rotation=(math.radians(90), 0, 0), shape='cyl')
    # a stray point the window's rounding can throw far off (the ALX500's, by the centre exit, at z -85896): gone
    bm = bmesh.new(); bm.from_mesh(body.data)
    stray = [v for v in bm.verts if v.co.z < S.BODY_BOTTOM - 0.05 or v.co.z > S.HEIGHT + 0.02 or abs(v.co.y) > S.WIDTH / 2 + 0.05]
    if stray:
        print('stray points removed', len(stray), flush=True)
        bmesh.ops.delete(bm, geom=stray, context='VERTS'); bm.to_mesh(body.data)
    bm.free()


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
    if OL:
        # Citybus's (686, 333, 889; KMB's the same in steel): a deep red steel wheel, smaller in the tyre, the black wall wide round it;
        # a raised lip, ten round holes, a raised boss, a bright ring over the nuts and a bright hub cap
        F = T / 2
        def ring(R, r, y, mat):
            bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=64, minor_segments=10, location=(0, y, 0), rotation=(math.radians(90), 0, 0))
            o = bpy.context.object; o.data.materials.append(use(mat)); parts.append(o)
        cyl(0.30, 0.006, F + 0.003, 'rim')               # the dish's face
        ring(0.295, 0.018, F + 0.006, 'rim')             # the lip
        for i in range(10):
            a = 2 * math.pi * (i + 0.5) / 10
            bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.033, depth=0.004, location=(0.215 * math.cos(a), F + 0.007, 0.215 * math.sin(a)), rotation=(math.radians(90), 0, 0))
            o = bpy.context.object; o.data.materials.append(use('wheelwell')); parts.append(o)
        bpy.ops.mesh.primitive_cone_add(vertices=48, radius1=0.17, radius2=0.14, depth=0.04, location=(0, F + 0.025, 0), rotation=(math.radians(-90), 0, 0))
        o = bpy.context.object; o.data.materials.append(use('rim')); parts.append(o)     # the boss, standing out
        ring(0.115, 0.016, F + 0.046, 'alu')             # the nut ring
        for i in range(10):
            a = 2 * math.pi * i / 10
            bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.016, depth=0.03, location=(0.115 * math.cos(a), F + 0.055, 0.115 * math.sin(a)), rotation=(math.radians(90), 0, 0))
            o = bpy.context.object; o.data.materials.append(use('alu')); parts.append(o)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=12, radius=0.07, location=(0, F + 0.05, 0))
        o = bpy.context.object; o.scale = (1, 0.5, 1); o.data.materials.append(use('alu')); parts.append(o)   # the hub cap
    for p in ([] if OL else [0]):
      cyl(0.345, T + 0.004, 0, 'rim')                  # the rim's lip
      cyl(0.33, T - 0.04, 0, 'rim' if CTB else 'hub')                    # the dish, set in
      for i in range(8):                               # hand holes
          a = 2 * math.pi * (i + 0.5) / 8
          bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.04, depth=0.01, location=(0.245 * math.cos(a), (T - 0.04) / 2 + 0.002, 0.245 * math.sin(a)), rotation=(math.radians(90), 0, 0))
          o = bpy.context.object; o.data.materials.append(use('wheelwell')); parts.append(o)
      cyl(0.15, T - 0.02, 0, 'hub' if CTB else 'rim', 48)                # the hub boss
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
    """The one wheel, linked copies (Alt+D): singles at the front and on the tag axle, twins on the driven one."""
    spots = []
    out = S.WIDTH / 2 - 0.16
    for side in (1, -1):
        spots.append((S.FRONT_AXLE_X, side * out, side))
        spots.append((S.DRIVEN_AXLE_X, side * out, side))
        spots.append((S.DRIVEN_AXLE_X, side * (out - S.TYRE_WIDTH - 0.02), side))
        spots.append((S.REAR_AXLE_X, side * out, side))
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
    z0, z1 = S.REAR_BUMPER
    parts.append(box_part('Rear bumper', (0.12, S.WIDTH - 0.04, z1 - z0), (rx - 0.04, 0, (z0 + z1) / 2), use('bumper'), coll, 0.03))
    # the back's lamp stacks: an upright box each side, amber over red over red (DA13)
    tl = S.TAIL_LIGHTS
    h = tl['z'][1] - tl['z'][0]
    for sgn in (-1, 1):
        y = sgn * tl['y']
        parts.append(box_part('Rear lamp housing', (0.04, tl['w'] + 0.03, h + 0.03), (rx - 0.01, y, sum(tl['z']) / 2), use('chassis'), coll, 0.012))
        stack = (('amber', 0.34), ('tail', 0.33), ('tail', 0.33))
        if ALX:   # three round lamps a side, Dennis's (round, not the Volvo's square), amber over red over red
            seq = ('tail', 'amber', 'tail', 'tail') if E5 else ('amber', 'tail', 'tail')
            for k, mat in enumerate(seq):
                zc = tl['z'][1] - h * (k + 0.5) / len(seq)
                bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=tl['r'], depth=0.03, location=(rx - 0.028, y, zc), rotation=(0, math.radians(90), 0))
                o = bpy.context.object; o.name = 'Rear lamp lens'; o.data.materials.append(use(mat)); link_only(o, coll); parts.append(o)
                bpy.ops.mesh.primitive_torus_add(major_radius=tl['r'] + 0.004, minor_radius=0.008, major_segments=32, minor_segments=6, location=(rx - 0.042, y, zc), rotation=(0, math.radians(90), 0))
                o = bpy.context.object; o.name = 'Rear lamp ring'; o.data.materials.append(use('alu')); link_only(o, coll); parts.append(o)
            stack = ()
        for k, (mat, share) in enumerate(stack):
            top = tl['z'][1] - h * sum(x for _, x in stack[:k])
            parts.append(box_part('Rear lamp lens', (0.02, tl['w'], h * share - 0.012), (rx - 0.03, y, top - h * share / 2), use(mat), coll, 0.008))
    # window sliders: a top-light bar across the side windows (the photos show one on every window)
    def slider(a, b, z, side):
        parts.append(box_part('Slider bar', (b - a - 0.06, 0.03, 0.022), ((a + b) / 2, side * (S.side_half_width(z) - 0.035), z), use('alu'), coll, 0))
    if E5:
        return parts      # flush glazing: no top lights
    for side in (1, -1):
        for a, b in S.UPPER_BAYS:
            slider(a, b, S.Z_UPPER_HEAD - 0.22, side)
    for a, b in S.NEAR_LOWER[1:]:
        slider(a, b, S.Z_LOWER_HEAD - 0.20, 1)
    for a, b in S.OFF_CAB:
        slider(a, b, S.Z_LOWER_HEAD - 0.20, -1)
    for a, b in S.OFF_LOWER:
        if b - a > 0.6:
            slider(a, b, S.Z_LOWER_HEAD - 0.20, -1)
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
    arches = [(ax - S.ARCH_RADIUS - 0.03, ax + S.ARCH_RADIUS + 0.03) for ax in S.AXLES]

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
    s0, s1 = S.STRIPE
    rise = S.STRIPE_RISE
    xr0, xr1 = S.X(rise['d'][0]), S.X(rise['d'][1])     # the step up, front and back of it
    for side in (1, -1):
        y = side * (W2 + 0.003)
        P.append(part('Gutter', (L, 0.02, 0.022), (0, side * (S.side_half_width(S.Z_CANTRAIL) + 0.008), S.Z_CANTRAIL + 0.03), use('alu'), coll, 0.004))
        # the white stripe: along the lower deck, broken at the doors (not at the arches: it runs above them),
        # then a step up near the back and on to the corner
        doors = [(a - 0.01, b + 0.01) for a, b in S.NEAR_DOORS] if side > 0 else []
        if (CTB or C5) and S.PINSTRIPE:     # the white line between the red and the blue, broken at the doors and the arches
            for p0, p1 in (S.C5_PINSTRIPES if C5 else [S.PINSTRIPE]):
              for a, b in broken([(rx + 0.10, fx - 0.10)], doors + arches):
                P.append(part('Pinstripe', (b - a, 0.006, p1 - p0), ((a + b) / 2, y, (p0 + p1) / 2), use('stripe'), coll))
        if WHITE or NWFB:
            # DA16: the blue band the length of the bus, and the skirt, broken at the arches and the doors
            b0, b1 = S.WHITE_BAND
            if WHITE:
                P.append(part('Band', (S.LENGTH - 0.22, 0.006, b1 - b0), (0, y, (b0 + b1) / 2), use('band'), coll))
            k0, k1 = S.WHITE_SKIRT
            for a, b in (broken([(rx + 0.10, fx - 0.10)], doors + arches) if WHITE else []):   # NWFB: orange to the bottom
                P.append(part('Skirt band', (b - a, 0.006, k1 - k0), ((a + b) / 2, y, (k0 + k1) / 2), use('band'), coll))
        for a, b in ([] if WHITE or NWFB or OL else broken([(xr0, fx - 0.10)], doors)):
            P.append(part('Stripe', (b - a, 0.006, s1 - s0), ((a + b) / 2, y, (s0 + s1) / 2), use('stripe'), coll))
        dz = rise['z'][0] - s0; dx = xr0 - xr1
        ang = math.atan2(dz, dx)
        if not (WHITE or NWFB or OL):
            P.append(part('Stripe', (math.hypot(dx, dz) + 0.02, 0.006, s1 - s0), ((xr0 + xr1) / 2, y, (s0 + s1) / 2 + dz / 2), use('stripe'), coll, rot=(0, -ang, 0)))
            P.append(part('Stripe', (xr1 - (rx + 0.12), 0.006, s1 - s0), ((xr1 + rx + 0.12) / 2, y, rise['z'][0] + (s1 - s0) / 2), use('stripe'), coll))
        # panel joints: a dark line at every pillar, between the decks and below the lower windows
        bays = sorted(S.UPPER_BAYS)
        for (a0, a1), (b0, b1) in zip(bays, bays[1:]):
            x = (a1 + b0) / 2
            P.append(part('Panel joint', (0.007, 0.004, S.Z_UPPER_BAND[0] - S.Z_LOWER_BAND[1] - 0.06), (x, side * (W2 + 0.001), (S.Z_UPPER_BAND[0] + S.Z_LOWER_BAND[1]) / 2), use('seam'), coll))
        lower = sorted(S.NEAR_LOWER + S.NEAR_DOORS) if side > 0 else sorted(S.OFF_LOWER + S.OFF_CAB)
        for (a0, a1), (b0, b1) in zip(lower, lower[1:]):
            x = (a1 + b0) / 2
            z0 = 0.66
            if any(abs(x - ax) < S.ARCH_RADIUS + 0.05 for ax in S.AXLES):
                z0 = S.WHEEL_RADIUS + S.ARCH_RADIUS + 0.04     # above the arch, not across it
            P.append(part('Panel joint', (0.007, 0.004, S.STRIPE[0] - z0 - 0.04), (x, side * (W2 + 0.001), (S.STRIPE[0] + z0) / 2), use('seam'), coll))
        # mudflaps behind the front wheels and the tag axle's
        for ax in (S.FRONT_AXLE_X, S.REAR_AXLE_X):
            P.append(part('Mudflap', (0.012, 0.34, 0.30), (ax - S.ARCH_RADIUS - 0.02, side * (W2 - 0.2), 0.30), use('tyre'), coll))
        # the air conditioning's grilles, high on the back corners: a black panel, louvred
        x0, x1 = S.REAR_INTAKE['x']; z0, z1 = S.REAR_INTAKE['z']
        P.append(part('Intake', (x1 - x0, 0.010, z1 - z0), ((x0 + x1) / 2, side * (W2 + 0.002), (z0 + z1) / 2), use('grille'), coll, 0.004))
        for k in range(9):
            zk = z0 + 0.06 + k * (z1 - z0 - 0.12) / 8
            P.append(part('Intake louvre', (x1 - x0 - 0.06, 0.012, 0.018), ((x0 + x1) / 2, side * (W2 + 0.006), zk), use('chassis'), coll))
    for sg in ((1, -1) if E5 else (-1,) if ALX else ()):   # the radiator's grille, low on the back corner (the MMC's both sides)
        x0, x1 = S.REAR_LOW_INTAKE['x']; z0, z1 = S.REAR_LOW_INTAKE['z']
        P.append(part('Low intake', (x1 - x0, 0.010, z1 - z0), ((x0 + x1) / 2, sg * (W2 + 0.002), (z0 + z1) / 2), use('grille'), coll, 0.004))
        for k in range(6):
            P.append(part('Low intake louvre', (x1 - x0 - 0.06, 0.012, 0.018), ((x0 + x1) / 2, sg * (W2 + 0.006), z0 + 0.06 + k * (z1 - z0 - 0.12) / 5), use('chassis'), coll))
    if E5 and not (N5 or C5 or L5):    # the offside's slant, in the glazing: a red pillar upstairs, the stairs' glass between the decks run
        # into the lower windows, a red pillar downstairs where the glazing ends, a silver band under the windows
        def flat(name, pts, y, mats, inset=0.0):    # a plate 6 mm thick on the body
            bm = bmesh.new()
            f = bm.faces.new([bm.verts.new((S.X(d), y, z)) for d, z in pts])
            if f.normal.y > 0:
                f.normal_flip()
            if inset:
                for g in bmesh.ops.inset_individual(bm, faces=[f], thickness=inset, depth=0.0)['faces']:
                    g.material_index = 1
            ex = bmesh.ops.extrude_face_region(bm, geom=list(bm.faces))
            bmesh.ops.translate(bm, vec=(0, 0.006, 0), verts=[v for v in ex['geom'] if isinstance(v, bmesh.types.BMVert)])
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            bm.normal_update()
            me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
            for m in mats:
                me.materials.append(m)
            o = bpy.data.objects.new(name, me); coll.objects.link(o); P.append(o)
        sl, w = S.slant, S.SLANT_PILLAR
        def band(name, front, back, z0, z1, y, mats, inset=0.0):   # between two slant lines (d at z = 2.30)
            flat(name, [(sl(front, z0), z0), (sl(back, z0), z0), (sl(back, z1), z1), (sl(front, z1), z1)], y, mats, inset)
        y = -(W2 + 0.030)
        # upstairs: the red pillar on A, through the long front window
        band('Upper slant pillar', S.SLANT_A - w / 2, S.SLANT_A + w / 2, S.Z_UPPER_SILL - 0.04, S.Z_UPPER_HEAD + 0.05, y, [use('rubber' if N5 else 'paint_upper')])   # 新巴's glazing all black
        # between the decks: the stairs' glass, A to B, down over the lower windows' head
        band('Stair glass', S.SLANT_B, S.SLANT_A, *S.STAIR_GLASS_Z, -(W2 + 0.004), [use('stair_glass')])
        # downstairs: the glazing ends on B; the red pillar in front of it, the cab-side window ahead
        band('Lower slant pillar', S.SLANT_B - w, S.SLANT_B, S.Z_LOWER_SILL - 0.04, S.Z_LOWER_HEAD + 0.05, y, [use('paint')])
        # under the lower windows: the silver band, A to B, to the skirt
        if not N5:   # 新巴's orange all along
            band('Slant band', S.SLANT_B, S.SLANT_A, S.Z_SKIRT + 0.01, S.Z_LOWER_SILL - 0.04, -(W2 + 0.004), [use('slant_silver')])
    # the stripe across the front, under the windscreen, and across the back lower down (DA13)
    if KMB:   # the louvres over the lower windows (80, 36, 6)
        for side in (1, -1):
            for a, b in (S.NEAR_LOWER if side > 0 else S.OFF_LOWER + S.OFF_CAB):
                n = max(1, int((b - a - 0.10) / 0.32))
                for k in range(n):
                    xk = a + 0.08 + (b - a - 0.16) * (k + 0.5) / n
                    P.append(part('Vent slot', (0.20, 0.008, 0.035), (xk, side * (W2 + 0.002), S.Z_LOWER_BAND[1] + 0.10), use('grille'), coll))
    elif CTB:
        p0, p1 = S.PINSTRIPE
        for x in (fx + 0.003, rx - 0.003):
            P.append(part('Pinstripe', (0.006, S.WIDTH - 0.20, p1 - p0), (x, 0, (p0 + p1) / 2), use('stripe'), coll))
    elif WHITE or NWFB:
        for x, sg in ((fx + 0.003, 1), (rx - 0.003, -1)):
            for z0, z1 in ((S.WHITE_BAND, S.WHITE_SKIRT) if WHITE else ()):   # NWFB: the green bumpers alone
                P.append(part('Band', (0.006, S.WIDTH - 0.22, z1 - z0), (x, 0, (z0 + z1) / 2), use('band'), coll))
    elif not E5:
        P.append(part('Stripe', (0.006, S.WIDTH - 0.22, s1 - s0), (fx + 0.003, 0, (s0 + s1) / 2), use('stripe'), coll))
        P.append(part('Stripe', (0.006, S.WIDTH - 0.32, 0.08), (rx - 0.003, 0, 1.29), use('stripe'), coll))
    # the fuel filler's flap, low on the offside (DA35 model)
    P.append(part('Fuel flap', (0.14, 0.012, 0.14), (S.X(3.95), -(W2 + 0.004), 1.03), use('bumper'), coll, 0.01))
    return P


def front_and_back(M, coll, stage):
    use = (lambda k: M['clay']) if stage == 'cuts' else (lambda k: M[k])
    fx, rx = S.FRONT_X, S.REAR_X
    P = []
    r = S.REAR_PLATE
    P.append(part('Rear plate', (0.02, 2 * r['y'], r['z'][1] - r['z'][0]), (rx - (0.105 if CTB else 0.012), 0, sum(r['z']) / 2), use('plate_rear'), coll, 0.004))
    w = S.REAR_UPPER_WINDOW
    P.append(rr_ring('Rear upper gasket', -w['y'] - 0.02, w['y'] + 0.02, w['z'][0] - 0.02, w['z'][1] + 0.02, 0.08, 0.035, rx - 0.012, rx + 0.002, use('rubber'), coll))
    if not ALX: P.append(part('Rear upper mullion', (0.02, 0.025, w['z'][1] - w['z'][0]), (rx + 0.03, 0.0, sum(w['z']) / 2), use('alu'), coll))
    z0, z1 = S.REAR_LOWER_Z
    for y0, y1 in S.REAR_LOWER_WINDOWS:
        P.append(rr_ring('Rear lower gasket', y0 - 0.02, y1 + 0.02, z0 - 0.02, z1 + 0.02, 0.08, 0.035, rx - 0.012, rx + 0.002, use('rubber'), coll))
    # the engine's door: its outline, two handles, the maker's name across it, a grille at the bottom
    e = S.ENGINE_DOOR
    if E5:    # the MMC's: the engine's grille right across the lower deck, black, louvred
        g = S.REAR_GRILLE
        P.append(rr_prism('Rear grille', -g['y'], g['y'], *g['z'], 0.05, rx - 0.02, rx + 0.004, use('grille'), coll))
        n = 14
        for k in range(n):
            zk = g['z'][0] + 0.05 + k * (g['z'][1] - g['z'][0] - 0.10) / (n - 1)
            P.append(part('Rear grille louvre', (0.014, 2 * g['y'] - 0.08, 0.022), (rx - 0.012, 0, zk), use('chassis'), coll))
    for z in ([] if E5 else e['z']):
        P.append(part('Engine door joint', (0.004, 2 * e['y'], 0.008), (rx - 0.001, 0, z), use('seam'), coll))
    for sg in (() if E5 else (-1, 1)):
        P.append(part('Engine door joint', (0.004, 0.008, e['z'][1] - e['z'][0]), (rx - 0.001, sg * e['y'], sum(e['z']) / 2), use('seam'), coll))
        P.append(part('Engine door handle', (0.03, 0.10, 0.03), (rx - 0.012, sg * (e['y'] - 0.18), e['z'][1] - 0.12), use('alu'), coll, 0.006))
    if not E5: P.append(part('Engine grille', (0.012, 2 * e['y'] - 0.20, 0.20), (rx - 0.004, 0, e['z'][0] + 0.16), use('grille'), coll, 0.004))
    for k in ([] if E5 else range(5)):
        P.append(part('Engine grille bar', (0.014, 2 * e['y'] - 0.24, 0.012), (rx - 0.006, 0, e['z'][0] + 0.08 + k * 0.04), use('chassis'), coll))
    bpy.ops.object.text_add(location=(rx - 0.004, 0, e['z'][1] - 0.30), rotation=(math.radians(90), 0, math.radians(-90)))
    if E5: bpy.context.object.location = (rx - 0.004, -0.70, 3.24)   # ENVIRO500, small, beside the display
    t = bpy.context.object; t.data.body = getattr(S, 'REAR_BADGE', 'DENNIS'); t.data.size = 0.075; t.data.extrude = 0.003; t.data.align_x = 'CENTER'
    t.data.space_character = 1.3
    t.data.materials.append(use('alu'))
    bpy.ops.object.convert(target='MESH')
    t = bpy.context.object; t.name = 'Rear badge'; link_only(t, coll); P.append(t)
    m = getattr(S, 'REAR_MARKERS', None) if KMB else None
    if m:   # the dark markers either side of the upper window (39A)
        for sg in (-1, 1):
            P.append(part('Rear marker', (0.03, 0.10, m['z'][1] - m['z'][0]), (rx - 0.01, sg * m['y'], sum(m['z']) / 2), use('chassis'), coll, 0.01))
    r = S.REAR_NUMBER
    P.append(part('Rear route number', (0.01, 2 * r['y'] - 0.06, r['z'][1] - r['z'][0] - 0.05), (rx + 0.026, 0, sum(r['z']) / 2), use('chassis'), coll))
    g = S.NEAR_NUMBER
    # the side route number stands inside the small window behind the front door
    if g: P.append(part('Side route number', (g['x'][1] - g['x'][0], 0.01, g['z'][1] - g['z'][0]), (sum(g['x']) / 2, S.WIDTH / 2 - 0.10, sum(g['z']) / 2), use('chassis'), coll))
    # the doors: the front one narrow (two leaves), the centre exit four; frames, rails, seals, gear
    y = S.WIDTH / 2 - 0.045
    for a, b in S.NEAR_DOORS:
        wdt = b - a; hgt = S.Z_DOOR_HEAD - S.BODY_BOTTOM - 0.04; zc = S.BODY_BOTTOM + 0.02 + hgt / 2
        leaves = 2 if ALX or wdt <= 0.8 else 4     # the ALX500's: two glazed leaves each (2309)
        for k in range(leaves + 1):
            xk = a + 0.02 + (wdt - 0.04) * k / leaves
            P.append(part('Door stile', (0.055 if k in (0, leaves) else 0.045, 0.035, hgt), (xk, y, zc), use('chassis' if OL else 'paint'), coll, 0.006))
        for z in (S.BODY_BOTTOM + 0.04, S.BODY_BOTTOM + 0.36, S.Z_DOOR_HEAD - 0.04):
            P.append(part('Door rail', (wdt - 0.04, 0.035, 0.05), ((a + b) / 2, y, z), use('chassis' if OL else 'paint'), coll, 0.006))
        P.append(part('Door seal', (0.02, 0.045, hgt), (a + wdt / 2, y, zc), use('rubber'), coll))
        P.append(part('Door gear', (wdt, 0.06, 0.07), ((a + b) / 2, S.WIDTH / 2 + 0.02, S.Z_DOOR_HEAD + 0.06), use('chassis' if OL else 'bumper'), coll, 0.01))
        for xr in (a + 0.06, b - 0.06):
            P.append(rod('Door handrail', 0.016, (xr, S.WIDTH / 2 - 0.20, 0.62), (xr, S.WIDTH / 2 - 0.20, 2.30), use('alu'), coll))
        # the step inside the door
        P.append(part('Door step', (wdt - 0.06, 0.30, 0.03), ((a + b) / 2, S.WIDTH / 2 - 0.20, 0.45), use('alu'), coll, 0.006))
    # chassis: the engine across the back, the gearbox ahead of it, a short shaft to the driven axle, the tag
    # axle behind, the tank, the exhaust out at the back
    for ax in S.AXLES:
        P.append(rod('Axle', 0.07, (ax, -1.0, S.WHEEL_RADIUS), (ax, 1.0, S.WHEEL_RADIUS), use('chassis'), coll))
    P.append(part('Differential', (0.40, 0.40, 0.35), (S.DRIVEN_AXLE_X, 0.0, S.WHEEL_RADIUS), use('chassis'), coll, 0.03))
    P.append(part('Engine', (0.75, 1.6, 0.70), (rx + 0.55, 0.0, 0.75), use('chassis'), coll, 0.04))
    P.append(part('Gearbox', (0.5, 0.40, 0.35), (rx + 1.15, 0.30, 0.55), use('chassis'), coll, 0.03))
    P.append(rod('Propshaft', 0.05, (rx + 1.4, 0.25, 0.55), (S.DRIVEN_AXLE_X - 0.2, 0.0, S.WHEEL_RADIUS), use('chassis'), coll))
    P.append(part('Fuel tank', (1.0, 0.45, 0.32), (S.X(4.0), -0.82, 0.50), use('chassis'), coll, 0.04))
    P.append(part('Frame rail', (S.LENGTH - 0.6, 0.10, 0.20), (0, 0.45, 0.42), use('chassis'), coll))
    P.append(part('Frame rail', (S.LENGTH - 0.6, 0.10, 0.20), (0, -0.45, 0.42), use('chassis'), coll))
    P.append(rod('Exhaust', 0.05, (rx + 0.6, -0.6, 0.32), (rx - 0.02, -0.85, 0.30), use('chassis'), coll))
    return P


def interior(M, coll):
    """Two saloons, seen through the glass: floors, ceilings, seats, the stairs, the cab, poles and lights."""
    P = []
    fx, rx = S.FRONT_X, S.REAR_X
    ZL, ZU = 0.62, 2.52            # the two floors
    iw = S.WIDTH / 2 - 0.05
    back = rx + 0.05
    stair = S.STAIRS               # the offside bay with no window
    # floors and ceilings
    P.append(part('Lower floor', (fx - back - 0.1, 2 * iw, 0.06), ((fx + back) / 2 - 0.05, 0, ZL - 0.03), M['floor'], coll))
    fb = fx - 0.06                  # the lower deck runs right to the front
    P.append(part('Lower ceiling', (fb - back, 2 * iw, 0.10), ((fb + back) / 2, 0, ZU - 0.07), M['ceiling'], coll))
    P.append(part('Upper floor', (S.LENGTH - 0.25, 2 * iw, 0.02), (0, 0, ZU - 0.01), M['floor'], coll))
    P.append(part('Upper ceiling', (S.LENGTH - 0.3, 2.2, 0.04), (0, 0, 4.17), M['ceiling'], coll))
    # cream lining under the windows, inside
    for side in (1, -1):
        y = side * (S.WIDTH / 2 - 0.035)
        # below the lower windows: above the wheel arches only, and not behind the doors
        gaps = sorted(S.NEAR_DOORS) if side > 0 else []
        edge = back
        for a, b in gaps + [(fb, fx)]:
            if a - edge > 0.05:
                P.append(part('Lining', (a - edge, 0.01, S.Z_LOWER_SILL - 1.16), ((a + edge) / 2, y, (S.Z_LOWER_SILL + 1.16) / 2), M['ceiling'], coll))
            edge = b
        # the wheel wells' inner walls
        for ax in S.AXLES:
            P.append(part('Wheel well', (1.30, 0.02, 1.15), (ax, side * (S.WIDTH / 2 - 0.50), 0.58), M['wheelwell'], coll))
        P.append(part('Lining', (S.LENGTH - 0.3, 0.01, S.Z_UPPER_SILL - ZU), (0, y, (S.Z_UPPER_SILL + ZU) / 2), M['ceiling'], coll))
        P.append(part('Lining', (fx - back - 0.15, 0.01, ZU - S.Z_DOOR_HEAD), ((fx + back) / 2 - 0.05, y, (ZU + S.Z_DOOR_HEAD) / 2), M['ceiling'], coll))
        # light strips
        for zc in (ZU - 0.125, 4.145):
            P.append(part('Ceiling light', (S.LENGTH - 1.2, 0.08, 0.01), (0, side * 0.55, zc), M['lamp'], coll))
        # wheel boxes inside
        for ax in S.AXLES:
            P.append(part('Wheel box', (1.25, 0.42, 0.55), (ax, side * (iw - 0.21), ZL + 0.27), M['wheelwell'], coll, 0.03))

    def seat(x, y, zf, wdt=0.86):
        P.append(part('Seat', (0.42, wdt, 0.10), (x, y, zf + 0.42), M['seat'], coll, 0.03))
        P.append(part('Seat back', (0.08, wdt, 0.55), (x - 0.22, y, zf + 0.72), M['seat'], coll, 0.03, rot=(0, math.radians(-8), 0)))
        P.append(part('Seat frame', (0.06, 0.06, 0.38), (x - 0.05, y, zf + 0.19), M['chassis'], coll))
        P.append(part('Grab rail', (0.03, wdt - 0.08, 0.03), (x - 0.27, y, zf + 1.02), M['alu'], coll, 0.008))

    # upper deck: rows all the way down both sides, none over the stairwell, a bench at the back
    x = fx - 0.75
    while x > rx + 0.9:
        seat(x, 0.66, ZU)
        if not (stair[0] - 0.2 < x < stair[1] + 0.3):
            seat(x, -0.66, ZU)
        x -= 0.74
    seat(rx + 0.55, 0.0, ZU, wdt=2.2)
    # lower deck: the cab on the offside behind the windscreen, the front door opposite; seats from the front
    # wheel back, the stairs, the engine's box under the back seat
    P.append(part('Cab partition', (0.03, 1.00, 1.0), (S.X(1.40), -0.70, ZL + 0.5), M['ceiling'], coll))
    P.append(part('Cab screen', (0.85, 0.03, 0.9), (S.X(0.95), -0.18, ZL + 0.45), M['ceiling'], coll))
    P.append(part('Dashboard', (0.35, 1.05, 0.30), (fx - 0.30, -0.65, 1.15), M['chassis'], coll, 0.03))
    P.append(part('Driver seat', (0.45, 0.50, 0.10), (fx - 0.95, -0.68, ZL + 0.45), M['seat'], coll, 0.03))
    P.append(part('Driver seat back', (0.08, 0.50, 0.60), (fx - 1.20, -0.68, ZL + 0.80), M['seat'], coll, 0.03, rot=(0, math.radians(-12), 0)))
    bpy.ops.mesh.primitive_torus_add(major_radius=0.23, minor_radius=0.02, location=(fx - 0.55, -0.68, 1.40), rotation=(0, math.radians(-55), 0))
    o = bpy.context.object; o.name = 'Steering wheel'; o.data.materials.append(M['chassis']); link_only(o, coll); P.append(o)
    P.append(rod('Steering column', 0.03, (fx - 0.55, -0.68, 1.40), (fx - 0.30, -0.68, 0.9), M['chassis'], coll))
    P.append(part('Fare box', (0.30, 0.30, 0.95), (S.X(1.15), 0.05, ZL + 0.48), M['chassis'], coll, 0.02))
    for d in (2.05, 2.75):
        if not (E5 and stair[0] - 0.1 < S.X(d) < stair[1] + 0.3):
            seat(S.X(d), -0.66, ZL)
        seat(S.X(d), 0.66, ZL)
    x = S.X(5.15)
    while x > back + 1.3:
        seat(x, 0.66, ZL)
        if x < stair[0] - 0.1:
            seat(x, -0.66, ZL)
        x -= 0.74
    P.append(part('Engine box', (0.95, 2 * iw, 0.45), (back + 0.48, 0, ZL + 0.22), M['wheelwell'], coll, 0.03))
    seat(back + 0.40, 0.0, ZL + 0.40, wdt=2.2)
    # the stairs: up from the back of the bay towards the front, on the offside (the E500 MMC's under its slant)
    n = 9
    run = (stair[1] - stair[0]) / n
    rise = (ZU - ZL) / n
    for i in range(n):
        top = ZL + (i + 1) * rise
        cx = (stair[0] + (i + 0.5) * run) if E5 else (stair[1] - (i + 0.5) * run)
        P.append(part('Stair', (run + 0.005, 0.60, top - ZL), (cx, -(iw - 0.30), (ZL + top) / 2), M['floor'], coll))
    if E5:   # the handrail along the stairs, by the window
        P.append(rod('Stair handrail', 0.016, (stair[0] + 0.1, -(iw - 0.04), ZL + 0.95), (stair[1] - 0.1, -(iw - 0.04), ZU + 0.85), M['alu'], coll))
    P.append(part('Stair screen', (stair[1] - stair[0], 0.02, 1.0), ((stair[0] + stair[1]) / 2, -(iw - 0.62), ZU + 0.5), M['ceiling'], coll))
    # yellow-free, bright poles in the aisle, both decks, and a ceiling rail each side
    for xs in (S.X(1.70), S.X(3.40), S.X(4.60), S.X(6.5), S.X(8.1)):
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


def round_top_edge(body, x_end, r, sgn, mat, rx=None):
    """the front (or back) dome: the roof's end edge cut round to radius r. The cutter is the corner
    quadrant beyond the radius' centre, less the cylinder."""
    rx = rx or r                      # the dome's reach along the roof: an elliptic edge when it is more than r
    cx, cz = x_end - sgn * rx, S.HEIGHT - r
    bpy.ops.mesh.primitive_cube_add(size=1, location=(cx + sgn * 0.6, 0, cz + 0.6))
    box = bpy.context.object
    box.scale = (1.2, S.WIDTH + 0.6, 1.2)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    box.data.materials.append(mat)
    bpy.ops.mesh.primitive_cylinder_add(vertices=128, radius=r, depth=S.WIDTH + 1.0, location=(cx, 0, cz), rotation=(math.radians(90), 0, 0))
    cyl = bpy.context.object
    cyl.scale = (rx / r, 1, 1)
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
    # the exact boolean can leave a sliver standing up off the roof's side edge (the 11 m KMB's front): its
    # points above the roof go, with the thin faces they carry
    bm = bmesh.new(); bm.from_mesh(body.data)
    high = [v for v in bm.verts if v.co.z > S.HEIGHT + 0.02]
    if high:
        bmesh.ops.delete(bm, geom=high, context='VERTS')
        bm.to_mesh(body.data)
    bm.free()


# ── the front, in detail (the Condor's Duple Metsec front: flat, one black box for the route, a low grille)
FRONT = S.FRONT
ROUTE = LV['route']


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
    """the screens, the route box and the grille pressed into the front, round-cornered"""
    fx = S.FRONT_X
    tmp = bpy.context.scene.collection
    back = fx - (0.13 if ALX else 0.035)     # the ALX500's glass wraps the rounded corners: cut deeper
    for y0, y1 in FRONT['screen_panes']:
        cut_with(body, rr_prism('Windscreen cut', y0, y1, *FRONT['screen_z'], 0.05, back, fx + 0.2, use('glass'), tmp))
    for y0, y1 in FRONT['upper_panes']:
        cut_with(body, rr_prism('Upper screen cut', y0, y1, *FRONT['upper_z'], 0.07, back, fx + 0.2, use('glass'), tmp))
    cut_with(body, rr_prism('Route box cut', *FRONT['dest_box'], 0.05, fx - 0.05, fx + 0.2, use('dest'), tmp))
    if FRONT['grille']:
        cut_with(body, rr_prism('Grille cut', *FRONT['grille'], 0.03, fx - 0.05, fx + 0.2, use('grille'), tmp))


def c_arrow(d, cx, cy, r, red=(215, 25, 30, 255), streaks=True):
    """Citybus's mark: a red C open to the right, a white arrow in it pointing left, red streaks trailing right"""
    t = r * 0.42
    d.arc([cx - r, cy - r, cx + r, cy + r], 40, 320, fill=red, width=int(t))
    a = r * 0.55                               # the arrow, in the C's mouth, pointing left
    d.polygon([(cx - a * 0.55, cy), (cx + a * 0.35, cy - a * 0.75), (cx + a * 0.35, cy + a * 0.75)], fill=red)
    if streaks:
        for k, (dy, ln) in enumerate(((-0.62, 1.7), (-0.30, 2.1), (0.02, 2.4))):
            y = cy + dy * r
            d.polygon([(cx + r * 0.55, y - r * 0.09), (cx + r * ln, y - r * 0.02), (cx + r * ln, y + r * 0.02), (cx + r * 0.55, y + r * 0.09)], fill=red)


def ctb_blind_images():
    """Citybus's box: CITYBUS 城巴 on an orange strip top left, the place under it in Chinese and English, the
    number in the yellow-green of the dot-matrix (333, 686)"""
    from PIL import Image, ImageDraw, ImageFont
    tex = os.path.join(OUT, 'textures'); os.makedirs(tex, exist_ok=True)
    bold = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
    zh = '/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc'
    y0, y1, z0, z1 = FRONT['dest_blind']
    w, h = 900, int(900 * (z1 - z0) / (y1 - y0))
    im = Image.new('RGB', (w, h), (12, 12, 12)); d = ImageDraw.Draw(im)
    lh = int(h * 0.27)
    if KMB:   # KMB's: the place in Chinese over English, white, the number big and white beside it
        lh = -int(h * 0.16)
    elif ALX:   # the ALX500's display: the place in the dot-matrix's yellow-green, Chinese over English (2309)
        lh = -int(h * 0.16)
    else:
      d.rectangle([int(w * 0.03), int(h * 0.04), int(w * 0.80), int(h * 0.04) + lh], fill=(250, 165, 30))
      c_arrow(d, int(w * 0.03) + lh * 0.55, int(h * 0.04) + lh / 2, lh * 0.36, streaks=False)
      d.text((int(w * 0.03) + lh * 1.05, int(h * 0.04) + lh / 2), 'CITYBUS', font=ImageFont.truetype(bold, int(lh * 0.62)), fill=(200, 20, 25), anchor='lm')
      d.text((int(w * 0.62), int(h * 0.04) + lh / 2), '城巴', font=ImageFont.truetype(zh, int(lh * 0.70)), fill=(200, 20, 25), anchor='lm')
    big = KMB or ALX
    for text, font, cy in ((ROUTE['zh'], ImageFont.truetype(zh, int(h * (0.36 if big else 0.30))), h * (0.36 if big else 0.53)), (ROUTE['en'], ImageFont.truetype(bold, int(h * (0.26 if big else 0.20))), h * (0.72 if big else 0.83))):
        bw = d.textlength(text, font=font)
        if bw > w * 0.92:
            font = font.font_variant(size=int(font.size * w * 0.92 / bw)); bw = d.textlength(text, font=font)
        d.text((w * 0.5, cy) if KMB or ALX else (w * 0.04, cy), text, font=font, fill=tuple(LV['number']) if ALX else INK, anchor='mm' if KMB or ALX else 'lm')
    blind = os.path.join(tex, 'blind_destination.png'); im.save(blind)
    y0, y1, z0, z1 = FRONT['dest_number']
    w, h = 340, int(340 * (z1 - z0) / (y1 - y0))
    im = Image.new('RGB', (w, h), (12, 12, 12)); d = ImageDraw.Draw(im)
    f = ImageFont.truetype(bold, int(h * 0.62)); bw = d.textlength(ROUTE['number'], font=f)
    if bw > w * 0.88:
        f = ImageFont.truetype(bold, int(h * 0.62 * w * 0.88 / bw)); bw = d.textlength(ROUTE['number'], font=f)
    d.text(((w - bw) / 2, h / 2), ROUTE['number'], font=f, fill=LV['number'], anchor='lm')
    number = os.path.join(tex, 'blind_number.png'); im.save(number)
    return blind, number


def blind_images():
    """the route blinds, white on black: written as images the blind faces carry"""
    from PIL import Image, ImageDraw, ImageFont
    if OL:
        return ctb_blind_images()
    tex = os.path.join(OUT, 'textures'); os.makedirs(tex, exist_ok=True)
    en_font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSansCondensed-Bold.ttf' if os.path.exists('/usr/share/fonts/truetype/dejavu/DejaVuSansCondensed-Bold.ttf') else '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 98)
    zh_font = ImageFont.truetype('/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc', 150)
    num_font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 300)
    y0, y1, z0, z1 = FRONT['dest_blind']
    w, h = 860, int(860 * (z1 - z0) / (y1 - y0))
    im = Image.new('RGB', (w, h), (12, 12, 12)); d = ImageDraw.Draw(im)
    for text, font, cy in ((ROUTE['en'], en_font, h * 0.30), (ROUTE['zh'], zh_font, h * 0.72)):
        bw = d.textlength(text, font=font)
        if bw > w * 0.92:     # shrink to fit
            font = font.font_variant(size=int(font.size * w * 0.92 / bw)); bw = d.textlength(text, font=font)
        d.text(((w - bw) / 2, cy), text, font=font, fill=INK, anchor='lm')
    blind = os.path.join(tex, 'blind_destination.png'); im.save(blind)
    y0, y1, z0, z1 = FRONT['dest_number']
    w, h = 330, int(330 * (z1 - z0) / (y1 - y0))
    im = Image.new('RGB', (w, h), (12, 12, 12)); d = ImageDraw.Draw(im)
    bw = d.textlength(ROUTE['number'], font=num_font)
    if bw > w * 0.86:     # shrink to fit
        num_font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', int(300 * w * 0.86 / bw)); bw = d.textlength(ROUTE['number'], font=num_font)
    d.text(((w - bw) / 2, h / 2), ROUTE['number'], font=num_font, fill=INK, anchor='lm')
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


FLEET = LV['fleet']
PLATE = LV['plate']


def sign_images():
    """the small route numbers, the plates, the fleet name and numbers; lettering on a clear ground"""
    from PIL import Image, ImageDraw, ImageFont
    tex = os.path.join(OUT, 'textures')
    bold = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
    italic = '/usr/share/fonts/truetype/freefont/FreeSansBoldOblique.ttf'
    out = {}

    def draw(name, size, text, font, size_px, fg, bg=None, pad=0.0):
        w, h = size
        im = Image.new('RGBA', (w, h), bg or (0, 0, 0, 0)); d = ImageDraw.Draw(im)
        f = ImageFont.truetype(font, size_px)
        bw = d.textlength(text, font=f)
        if bw > w * (1 - pad):     # shrink to fit
            f = ImageFont.truetype(font, int(size_px * w * (1 - pad) / bw)); bw = d.textlength(text, font=f)
        d.text(((w - bw) / 2, h / 2), text, font=f, fill=fg, anchor='lm')
        path = os.path.join(tex, name + '.png'); im.save(path); out[name] = path

    draw('number_small', (360, 160), ROUTE['number'], bold, 130, (*INK, 255), (12, 12, 12, 255), 0.2)
    # the plates square, the letters over the number (DA1)
    def plate(name, bg):
        y0, y1, z0, z1 = FRONT['plate'] if name == 'plate_front' else (-S.REAR_PLATE['y'], S.REAR_PLATE['y'], *S.REAR_PLATE['z'])
        w = 400; h = int(w * (z1 - z0) / (y1 - y0))
        im = Image.new('RGBA', (w, h), bg); d = ImageDraw.Draw(im)
        f = ImageFont.truetype(bold, int(h * 0.40))
        a, b = PLATE.split()
        if OL and (CTB or name == 'plate_front'):   # one line, long and low (686, GK 9754); KMB's back plate square (49X)
            f = ImageFont.truetype(bold, int(h * 0.62)); bw = d.textlength(PLATE, font=f)
            if bw > w * 0.9: f = ImageFont.truetype(bold, int(h * 0.62 * w * 0.9 / bw))
            d.text((w / 2, h * 0.52), PLATE, font=f, fill=(15, 15, 15, 255), anchor='mm')
        else:
            d.text((w / 2, h * 0.29), a, font=f, fill=(15, 15, 15, 255), anchor='mm')
            d.text((w / 2, h * 0.72), b, font=f, fill=(15, 15, 15, 255), anchor='mm')
        d.rectangle([3, 3, w - 4, h - 4], outline=(15, 15, 15, 255), width=4)
        path = os.path.join(tex, name + '.png'); im.save(path); out[name] = path
    plate('plate_front', (232, 232, 226, 255))
    plate('plate_rear', (228, 172, 20, 255))
    draw('fleet', (400, 110), FLEET, bold, 90, (245, 245, 245, 255), None, 0.04)
    draw('fleet_dark', (400, 110), FLEET, bold, 90, (25, 25, 25, 255), None, 0.04)
    # China Motor Bus, the capitals bigger, white italic
    from PIL import Image as I2
    w, h = 1300, 200
    im = I2.new('RGBA', (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    big, small = ImageFont.truetype(italic, 170), ImageFont.truetype(italic, 120)
    words = [('C', big), ('hina ', small), ('M', big), ('otor ', small), ('B', big), ('us', small)]
    total = sum(d.textlength(t, font=f) for t, f in words); x = (w - total) / 2
    for t, f in words:
        d.text((x, h * 0.78), t, font=f, fill=(245, 245, 245, 255), anchor='ls'); x += d.textlength(t, font=f)
    if NWFB or OL:   # no China Motor Bus on a New World bus, or a Citybus
        im = I2.new('RGBA', (w, h), (0, 0, 0, 0))
    path = os.path.join(tex, 'fleetname.png'); im.save(path); out['fleetname'] = path
    # 空調巴士 / Air Conditioned Bus in purple on the cream: swooshes at the ends (DA1 model)
    out.update(aircon_images(tex))
    return out


def nwfb_logo(tex, name, size, on_orange):
    """新巴's mark as on the buses: green wave lines, an orange disc with a white i, 新巴 and FIRST BUS beside it
    (white on the orange side panel, dark on the white front)"""
    from PIL import Image, ImageDraw, ImageFont
    w, h = size
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    green = (255, 255, 255, 255) if on_orange else (0, 135, 85, 255)
    ink = (255, 255, 255, 255) if on_orange else (40, 30, 80, 255)
    s = h / 200
    cx = w / 2 - 40 * s                       # the disc's centre: the mark is centred on it
    for k in range(3):                        # the waves, left of the disc
        x0 = cx - 330 * s + k * 55 * s
        pts = [(x0 + i * 8 * s, h * 0.62 - 38 * s * math.sin(i / 25 * 2.2 * math.pi) * (0.4 + i / 50)) for i in range(26)]
        d.line(pts, fill=green, width=max(2, int(9 * s)))
    r = 62 * s
    d.ellipse([cx - r, h / 2 - r, cx + r, h / 2 + r], fill=(240, 120, 20, 255) if not on_orange else (255, 255, 255, 255))
    fi = ImageFont.truetype('/usr/share/fonts/truetype/liberation/LiberationSerif-BoldItalic.ttf', int(120 * s))
    d.text((cx, h / 2 + 4 * s), 'i', font=fi, fill=(255, 255, 255, 255) if not on_orange else (240, 120, 20, 255), anchor='mm')
    fz = ImageFont.truetype('/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc', int(88 * s))
    d.text((cx + r + 14 * s, h * 0.42), '新巴', font=fz, fill=ink, anchor='lm')
    fe = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', int(34 * s))
    d.text((cx + r + 18 * s, h * 0.80), 'FIRST BUS', font=fe, fill=ink, anchor='lm')
    p = os.path.join(tex, name); im.save(p)
    return p


def l5_images(tex, out):
    """新大嶼山巴士's two strips each side, cut from the trace: the offside's as traced (the back on the left), the
    nearside's mirrored (the front on the left, as side() reads it); the arches and the nearside's doors clear"""
    import numpy as np
    from PIL import Image, ImageDraw
    tr = Image.open(os.path.join(HERE, 'nlb_side_trace.png')).convert('RGBA')
    tz0, tz1 = S.L5_TRACE_Z; W, H = tr.size
    for key, R in (('upper', S.L5_UPPER), ('lower', S.L5_LOWER)):
        (d0, d1), (z0, z1) = R['d'], R['z']
        # the trace runs d 12.0 (left) to 0 (right), z tz1 (top) to tz0
        X = lambda dd: (12.0 - dd) / 12.0 * W; Y = lambda zz: (tz1 - zz) / (tz1 - tz0) * H
        off = tr.crop((int(X(d1)), int(Y(z1)), int(X(d0)), int(Y(z0))))
        for side in ('off', 'near'):
            im = off.copy() if side == 'off' else off.transpose(Image.FLIP_LEFT_RIGHT)
            w, h = im.size; k = w / (d1 - d0)
            # u from image-left: offside the back (d1), nearside the front (d0)
            U = (lambda dd: (d1 - dd) * k) if side == 'off' else (lambda dd: (dd - d0) * k)
            V = lambda zz: (z1 - zz) * k
            m = Image.new('L', im.size, 255); dm = ImageDraw.Draw(m)
            if key == 'lower':
                for ax in S.AXLES:
                    dd = S.FRONT_X - ax; r = S.ARCH_RADIUS + 0.05
                    dm.ellipse([U(dd) - r * k, V(S.WHEEL_RADIUS) - r * k, U(dd) + r * k, V(S.WHEEL_RADIUS) + r * k], fill=0)
                    dm.rectangle([U(dd) - r * k, V(S.WHEEL_RADIUS), U(dd) + r * k, h], fill=0)
            if side == 'near':
                for a, b in S.NEAR_DOORS:
                    da, db = S.FRONT_X - b, S.FRONT_X - a
                    dm.rectangle([min(U(da), U(db)), 0, max(U(da), U(db)), h], fill=0)
            im.putalpha(Image.fromarray(np.minimum(np.asarray(im.split()[3]), np.asarray(m))))
            p = os.path.join(tex, f'nlb_{key}_{side}.png'); im.save(p); out[f'l5_{key}_{side}'] = p
    out['aircon_side'] = out['l5_upper_near']; out['aircon_en'] = out['aircon_zh_a'] = out['aircon_zh_b'] = out['l5_lower_near']
    return out


def c5_images(tex, out):
    """城巴's marks: a red disc with the C cut through it and an arrow, by 城巴 and Citybus"""
    from PIL import Image, ImageDraw, ImageFont
    zh = '/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc'
    it = '/usr/share/fonts/truetype/liberation/LiberationSans-BoldItalic.ttf'
    red = (200, 16, 30, 255)
    def disc(d, r, cx, cy):
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=red)
        d.arc([cx - r * 0.62, cy - r * 0.62, cx + r * 0.62, cy + r * 0.62], 40, 320, fill=(255, 255, 255, 255), width=max(2, int(r * 0.26)))
        d.polygon([(cx + r * 0.20, cy - r * 0.16), (cx + r * 0.95, cy), (cx + r * 0.20, cy + r * 0.16)], fill=(255, 255, 255, 255))
    def mark(w, h, order):     # order: ('zh', 'disc', 'en') as it reads
        im = Image.new('RGBA', (int(h * 7), h), (0, 0, 0, 0)); d = ImageDraw.Draw(im); x = h * 0.05
        fz = ImageFont.truetype(zh, int(h * 0.62)); fe = ImageFont.truetype(it, int(h * 0.62))
        for k in order:
            if k == 'disc': disc(d, h * 0.42, x + h * 0.42, h / 2); x += h * 0.95
            else:
                t, f = ('城巴', fz) if k == 'zh' else ('CITYBUS' if k == 'EN' else 'Citybus', fe)
                d.text((x, h * 0.52), t, font=f, fill=red, anchor='lm'); x += d.textlength(t, font=f) + h * 0.12
        im = im.crop(im.getbbox()); k = min(w / im.width, h / im.height)
        im = im.resize((int(im.width * k), int(im.height * k)), Image.LANCZOS)
        fit = Image.new('RGBA', (w, h), (0, 0, 0, 0)); fit.alpha_composite(im, ((w - im.width) // 2, (h - im.height) // 2))
        return fit
    def save(im, name):
        p = os.path.join(tex, name); im.save(p); return p
    L = S.C5_LOGO; w = 1600; h = int(w * (L['z'][1] - L['z'][0]) / (L['near'][1] - L['near'][0]))
    out['aircon_side'] = save(mark(w, h, ('zh', 'disc', 'en')), 'ctb_mark_side.png')
    y0, y1, z0, z1 = S.C5_FRONT_LOGO; out['aircon_zh_a'] = save(mark(900, int(900 * (z1 - z0) / (y1 - y0)), ('zh', 'disc', 'en')), 'ctb_mark_front.png')
    r = S.C5_REAR_LOGO; out['aircon_zh_b'] = save(mark(1200, int(1200 * (r['z'][1] - r['z'][0]) / (2 * r['y'])), ('disc', 'EN', 'zh')), 'ctb_mark_rear.png')
    out['aircon_en'] = out['aircon_side']
    return out


def n5_images(tex, out):
    """新巴's farewell livery: the logo and 光榮告別新巴 · Farewell to NWFB, the waves, the front's mark, the back's
    mark and engine line, the corners' green"""
    from PIL import Image, ImageDraw, ImageFont
    zh = '/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc'
    bold = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
    oblique = '/usr/share/fonts/truetype/liberation/LiberationSans-BoldItalic.ttf'
    orange, green, ink = (231, 103, 10, 255), (0, 124, 77, 255), (60, 40, 110, 255)   # the paint's, in sRGB
    def save(im, name):
        p = os.path.join(tex, name); im.save(p); return p
    def mark(w, h):          # the logo over the farewell line, drawn wide, then fitted to the space
        W0, H0 = w, h; w = int(h * 5.0)
        im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
        logo = Image.open(nwfb_logo(tex, 'nwfb_logo_tmp.png', (int(h * 0.62 * 7), int(h * 0.62)), on_orange=False))
        im.alpha_composite(logo, (max(0, int(w * 0.02) - int(logo.width * 0.12)), 0))
        d = ImageDraw.Draw(im)
        fz = ImageFont.truetype(zh, int(h * 0.20)); fe = ImageFont.truetype(oblique, int(h * 0.17))
        x = w * 0.06
        d.text((x, h * 0.84), '光榮告別新巴', font=fz, fill=ink, anchor='lm'); x += d.textlength('光榮告別新巴', font=fz) + h * 0.10
        d.text((x, h * 0.84), '·  Farewell to NWFB', font=fe, fill=ink, anchor='lm')
        im = im.crop(im.getbbox()); k = min(W0 / im.width, H0 / im.height)
        im = im.resize((int(im.width * k), int(im.height * k)), Image.LANCZOS)
        fit = Image.new('RGBA', (W0, H0), (0, 0, 0, 0)); fit.alpha_composite(im, (0, (H0 - im.height) // 2))
        return fit
    def extent(L, k='near'):
        return L[k][1] - L[k][0], L['z'][1] - L['z'][0]
    dw, dz = extent(S.N5_LOGO); out['aircon_side'] = save(mark(2400, int(2400 * dz / dw)), 'nwfb_mark_side.png')
    # the waves: traced off a photo of 5839's offside, flattened to a side elevation (nwfb_wave_trace.png,
    # Norton: 將幅相既圖平板化然後轉成塗裝設計線稿); the photo itself not kept
    im = Image.open(os.path.join(HERE, 'nwfb_wave_trace.png'))
    out['aircon_en'] = save(im, 'nwfb_waves.png')
    y0, y1, z0, z1 = FRONT['logo']
    out['aircon_zh_a'] = nwfb_logo(tex, 'nwfb_logo_front.png', (900, int(900 * (z1 - z0) / (y1 - y0))), on_orange=False)
    r = S.N5_REAR_ENGINE; w = 1200; h = int(w * (r['z'][1] - r['z'][0]) / (2 * r['y']))
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.text((w / 2, h * 0.34), '環保引擎', font=ImageFont.truetype(zh, int(h * 0.42)), fill=green, anchor='mm')
    d.text((w / 2, h * 0.80), 'Environmentally Friendly Engine', font=ImageFont.truetype(bold, int(h * 0.20)), fill=green, anchor='mm')
    out['aircon_zh_b'] = save(im, 'nwfb_engine.png')
    r = S.N5_REAR_MARK; out['n5_rear_mark'] = save(mark(2000, int(2000 * (r['z'][1] - r['z'][0]) / (2 * r['y']))), 'nwfb_mark_rear.png')
    # the back corners, seen from the offside (the back on the left): white at the back, the green band, then
    # the orange showing through; the edge leaning back as it rises. The nearside's the mirror of it
    (a, b), (z0, z1) = S.N5_REAR_CORNER['d'], S.N5_REAR_CORNER['z']; w = 1000; h = int(w * (z1 - z0) / (b - a))
    X = lambda dd: (b - dd) / (b - a) * w
    Z = lambda zz: (z1 - zz) / (z1 - z0) * h
    Q = lambda pts: [(X(dd), Z(zz)) for dd, zz in pts]
    wt = (219, 219, 216, 255); ws = S.N5_REAR_WHITE + 0.17
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)   # clear: the body's orange round the wheel
    d.polygon(Q([(b, z1), (ws, z1), (ws, 0.40), (b, 0.31)]), fill=wt)                      # the white panel
    d.polygon(Q([(ws, z1), (10.48, z1), (ws, 0.40)]), fill=wt)                              # the white stripe
    d.polygon(Q([(ws, z1 - 0.02), (10.62, z1 - 0.02), (ws, 0.62)]), fill=green)            # the green wedge
    d.polygon(Q([(b, 1.00), (11.82, 1.00), (11.82, z0), (b, z0)]), fill=green)
    d.polygon(Q([(ws, 0.40), (b, 0.31), (b, z0), (ws, z0)]), fill=orange)   # orange under the white, at the foot              # the corner's green
    out['n5_rear_off'] = save(im, 'nwfb_rear_corner_off.png'); out['n5_rear_near'] = save(im.transpose(Image.FLIP_LEFT_RIGHT), 'nwfb_rear_corner_near.png')
    # the front corners, from the offside (the front on the right): the green skirt rising to the corner
    (a, b), (z0, z1) = S.N5_FRONT_CORNER['d'], S.N5_FRONT_CORNER['z']; w = 600; h = int(w * (z1 - z0) / (b - a))
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.polygon([(0, h * (1 - (0.36 - z0) / (z1 - z0))), (w, 0), (w, h), (0, h)], fill=green)
    out['n5_front_off'] = save(im, 'nwfb_front_corner_off.png'); out['n5_front_near'] = save(im.transpose(Image.FLIP_LEFT_RIGHT), 'nwfb_front_corner_near.png')
    return out


def aircon_images(tex):
    from PIL import Image, ImageDraw, ImageFont
    purple = tuple(int(round(255 * c ** (1 / 2.2))) for c in LV['lettering']) + (255,)
    serif = '/usr/share/fonts/truetype/liberation/LiberationSerif-BoldItalic.ttf'
    zh = '/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc'
    out = {}
    def swoosh(d, x0, x1, y0, y1, flip):
        # three strokes, each thicker at one end and curving up, stacked
        for k in range(3):
            yy = y0 + (y1 - y0) * (0.18 + 0.30 * k)
            pts = []
            for i in range(21):
                t = i / 20
                x = x0 + (x1 - x0) * (1 - t if flip else t)
                pts.append((x, yy - (y1 - y0) * 0.10 * math.sin(math.pi * t)))
            for i, (a, b) in enumerate(zip(pts, pts[1:])):
                w = int(round((y1 - y0) * (0.05 + 0.07 * (i / 20 if not flip else 1 - i / 20))))
                d.line([a, b], fill=purple, width=max(2, w))
    # the side: one long strip
    L = S.KMB_LOGO if KMB else S.CTB_LOGO if CTB else S.NWFB_LOGO if NWFB else S.WHITE_LETTERING if WHITE else S.SIDE_LETTERING
    (d0, d1), (z0, z1) = L['d'], L['z']
    w = 4000; h = int(round(w * (z1 - z0) / (d1 - d0)))
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    if KMB:
        # KMB's mark (80, 36): the red emblem, KMB in red outline-heavy capitals, 九巴服務 日日進步 under it
        red = (205, 30, 35, 255)
        im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
        u = h / 100
        x0 = w * 0.5 - 62 * u
        for k in range(3):                      # the emblem: three slanted strokes in a box, as the 九 of the badge
            d.line([(x0 + 4 * u + k * 9 * u, 58 * u), (x0 + 16 * u + k * 9 * u, 8 * u)], fill=red, width=int(5 * u))
        d.line([(x0, 10 * u), (x0 + 36 * u, 10 * u)], fill=red, width=int(5 * u))
        d.line([(x0, 58 * u), (x0 + 30 * u, 58 * u)], fill=red, width=int(5 * u))
        fk = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', int(58 * u))
        d.text((x0 + 40 * u, 34 * u), 'KMB', font=fk, fill=red, anchor='lm')
        fz = ImageFont.truetype(zh, int(20 * u))
        d.text((w * 0.5, 84 * u), '九巴服務  日日進步', font=fz, fill=red, anchor='mm')
        p = os.path.join(tex, 'kmb_side.png'); im.save(p); out['aircon_side'] = p
        blank = os.path.join(tex, 'blank.png'); Image.new('RGBA', (8, 8), (0, 0, 0, 0)).save(blank)
        out['aircon_en'] = out['aircon_zh_a'] = out['aircon_zh_b'] = blank
        return out
    if N5:
        return n5_images(tex, out)
    if C5:
        return c5_images(tex, out)
    if L5:
        return l5_images(tex, out)
    if E5:
        # 城市脈搏: KMB in white; the heartbeat line, a skyline drawn as a pulse, Heartbeat of the City / 城市脈搏
        white = (250, 250, 250, 255)
        bold = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
        def kmb(size, name):
            w, h = size
            im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
            f = ImageFont.truetype(bold, int(h * 0.95)); bw = d.textlength('KMB', font=f)
            if bw > w * 0.96: f = ImageFont.truetype(bold, int(h * 0.95 * w * 0.96 / bw))
            d.text((w / 2, h / 2), 'KMB', font=f, fill=white, anchor='mm')
            p = os.path.join(tex, name); im.save(p); return p
        (d0, d1), (z0, z1) = S.E5_LOGO['d'], S.E5_LOGO['z']
        out['aircon_side'] = kmb((1000, int(1000 * (z1 - z0) / (d1 - d0))), 'kmb_side.png')
        (d0, d1), (z0, z1) = S.E5_HEART['d'], S.E5_HEART['z']
        w = 3000; h = int(w * (z1 - z0) / (d1 - d0))
        im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
        base = h * 0.62; lw = max(3, int(h * 0.035))
        xs = [0.00, 0.10, 0.12, 0.15, 0.17, 0.20, 0.22, 0.24, 0.27, 0.29, 0.31, 0.33, 0.36, 0.38, 0.41, 0.43, 0.52]
        hs = [0.00, 0.00, 0.25, 0.25, 0.55, 0.55, 0.10, 0.80, -0.35, 0.95, 0.40, 0.40, 0.65, 0.65, 0.15, 0.00, 0.00]
        pts = [(x * w, base - k * h * 0.55) for x, k in zip(xs, hs)]
        d.line(pts, fill=white, width=lw, joint='curve')
        d.line([(0.52 * w, base), (0.98 * w, base)], fill=white, width=lw)
        d.text((0.55 * w, base - h * 0.10), 'Heartbeat of the City', font=ImageFont.truetype(bold, int(h * 0.20)), fill=white, anchor='ls')
        d.text((0.55 * w, base + h * 0.08), '城市脈搏', font=ImageFont.truetype(zh, int(h * 0.22)), fill=white, anchor='lt')
        p = os.path.join(tex, 'heartbeat.png'); im.save(p); out['aircon_en'] = p
        y0, y1, z0, z1 = FRONT['logo']
        out['aircon_zh_a'] = kmb((600, int(600 * (z1 - z0) / (y1 - y0))), 'kmb_front.png')
        r = S.REAR_LOGO
        out['aircon_zh_b'] = kmb((600, int(600 * (r['z'][1] - r['z'][0]) / (2 * r['y']))), 'kmb_rear.png')
        return out
    if CTB:
        def mark(size):
            # the side's and the back's: the C-arrow in a white disc, CITYBUS in red italic capitals, 城巴 (686, 19)
            w, h = size
            im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
            r = h * 0.46
            d.ellipse([h * 0.04, h / 2 - r, h * 0.04 + 2 * r, h / 2 + r], fill=(250, 250, 245, 255))
            c_arrow(d, h * 0.04 + r * 0.95, h / 2, r * 0.70, streaks=False)
            fe = ImageFont.truetype('/usr/share/fonts/truetype/freefont/FreeSansBoldOblique.ttf', int(h * 0.62))
            x = h * 0.04 + 2 * r + h * 0.10
            d.text((x, h * 0.55), 'CITYBUS', font=fe, fill=(205, 20, 25, 255), anchor='lm')
            x += d.textlength('CITYBUS', font=fe) + h * 0.12
            d.text((x, h * 0.52), '城巴', font=ImageFont.truetype(zh, int(h * 0.62)), fill=(205, 20, 25, 255), anchor='lm')
            return im
        p = os.path.join(tex, 'ctb_side.png'); mark((w, h)).save(p); out['aircon_side'] = p
        r = S.CTB_REAR_LOGO
        p = os.path.join(tex, 'ctb_rear.png'); mark((int(400 * 2 * r['y'] / (r['z'][1] - r['z'][0])), 400)).save(p); out['aircon_en'] = p
        y0, y1 = FRONT['arrows'][0]; z0, z1 = FRONT['arrow_z']
        im = Image.new('RGBA', (400, int(400 * (z1 - z0) / (y1 - y0))), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
        c_arrow(d, im.width * 0.36, im.height * 0.50, im.width * 0.33)
        p = os.path.join(tex, 'ctb_arrow.png'); im.save(p); out['aircon_zh_a'] = out['aircon_zh_b'] = p
        return out
    if NWFB:
        out['aircon_side'] = nwfb_logo(tex, 'nwfb_logo_side.png', (w, h), on_orange=True)
        out['aircon_en'] = nwfb_logo(tex, 'nwfb_logo_front.png', (1400, 200), on_orange=False)
        blank = os.path.join(tex, 'blank.png'); Image.new('RGBA', (8, 8), (0, 0, 0, 0)).save(blank)
        out['aircon_zh_a'] = out['aircon_zh_b'] = blank
        return out
    if WHITE:
        # DA16: AIR-CONDITIONED BUS in serif capitals, then 空調巴士 spaced out, the same way round both sides
        caps = '/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf'
        f = ImageFont.truetype(caps, int(h * 0.50))
        d.text((0, h * 0.62), 'AIR-CONDITIONED BUS', font=f, fill=purple, anchor='lm')
        fz = ImageFont.truetype(zh, int(h * 0.82))
        x = w * 0.645
        for ch in '空調巴士':
            d.text((x, h * 0.50), ch, font=fz, fill=purple, anchor='lm'); x += h * 1.08
        p = os.path.join(tex, 'aircon_side.png'); im.save(p); out['aircon_side'] = p
        im = Image.new('RGBA', (1400, 200), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
        d.text((700, 105), 'AIR-CONDITIONED BUS', font=ImageFont.truetype(caps, 120), fill=purple, anchor='mm')
        p = os.path.join(tex, 'aircon_en.png'); im.save(p); out['aircon_en'] = p
        for name, text in (('aircon_zh_a', '空調'), ('aircon_zh_b', '巴士')):
            im = Image.new('RGBA', (200, 400), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
            f = ImageFont.truetype(zh, 160)
            d.text((100, 100), text[0], font=f, fill=purple, anchor='mm'); d.text((100, 300), text[1], font=f, fill=purple, anchor='mm')
            p = os.path.join(tex, name + '.png'); im.save(p); out[name] = p
        return out
    swoosh(d, 0, w * 0.075, h * 0.15, h * 0.85, False)
    swoosh(d, w * 0.925, w, h * 0.15, h * 0.85, True)
    fz = ImageFont.truetype(zh, int(h * 0.62))
    x = w * 0.10
    for ch in '空調巴士':
        d.text((x, h * 0.55), ch, font=fz, fill=purple, anchor='lm'); x += h * 0.80
    fe = ImageFont.truetype(serif, int(h * 0.78))
    d.text((w * 0.905, h * 0.56), 'Air Conditioned Bus', font=fe, fill=purple, anchor='rm')
    p = os.path.join(tex, 'aircon_side.png'); im.save(p); out['aircon_side'] = p
    # the front and back: Air Conditioned Bus alone, and the four characters two a side of the route box
    im = Image.new('RGBA', (1400, 200), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.text((700, 105), 'Air Conditioned Bus', font=ImageFont.truetype(serif, 150), fill=purple, anchor='mm')
    p = os.path.join(tex, 'aircon_en.png'); im.save(p); out['aircon_en'] = p
    for name, text in (('aircon_zh_a', '空調'), ('aircon_zh_b', '巴士')):
        im = Image.new('RGBA', (200, 400), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
        f = ImageFont.truetype(zh, 160)
        d.text((100, 100), text[0], font=f, fill=purple, anchor='mm'); d.text((100, 300), text[1], font=f, fill=purple, anchor='mm')
        p = os.path.join(tex, name + '.png'); im.save(p); out[name] = p
    return out


def image_material(name, path, alpha=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    p = nt.nodes['Principled BSDF']
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(path)
    nt.links.new(t.outputs['Color'], p.inputs['Base Color'])
    if alpha:
        nt.links.new(t.outputs['Alpha'], p.inputs['Alpha'])
        m.surface_render_method = 'DITHERED'
        p.inputs['Roughness'].default_value = 0.35
    else:
        nt.links.new(t.outputs['Color'], p.inputs['Emission Color'])
        p.inputs['Emission Strength'].default_value = 0.35
        p.inputs['Roughness'].default_value = 0.5
    return m


def blinds(coll):
    """the blinds, numbers, plates and lettering as flat faces with their own UVs (kept out of the smart
    unwrap). Each is a rectangle: on an end (x fixed, u along y) or on a side (y fixed, u along x)."""
    blind, number = blind_images()
    im = sign_images()
    fx, rx = S.FRONT_X, S.REAR_X
    W2 = lambda z: S.side_half_width(z) + 0.003
    mats = [('Blind destination', blind, False), ('Blind number', number, False), ('Number small', im['number_small'], False),
            ('Plate front', im['plate_front'], False), ('Plate rear', im['plate_rear'], False),
            ('Fleet number', im['fleet'], True), ('Fleet name', im['fleetname'], True),
            ('Air-con side', im['aircon_side'], True), ('Air-con English', im['aircon_en'], True),
            ('Air-con 空調', im['aircon_zh_a'], True), ('Air-con 巴士', im['aircon_zh_b'], True),
            ('Fleet number dark', im['fleet_dark'], True)]
    if L5:   # 12..15: the sides' strips
        mats += [(f'NLB {k} {sd}', im[f'l5_{k}_{sd}'], True) for k in ('upper', 'lower') for sd in ('near', 'off')]
    if N5:   # 12..16: the back's mark, the corners
        mats += [('NWFB rear mark', im['n5_rear_mark'], True), ('NWFB rear corner near', im['n5_rear_near'], True),
                 ('NWFB rear corner off', im['n5_rear_off'], True), ('NWFB front corner near', im['n5_front_near'], True),
                 ('NWFB front corner off', im['n5_front_off'], True)]
    signs = []
    def end(k, x, y0, y1, z0, z1, facing):   # facing +1 front, -1 back (seen from behind, y runs the other way)
        ys = (y0, y1) if facing > 0 else (y1, y0)
        signs.append((k, [(x, ys[0], z0), (x, ys[1], z0), (x, ys[1], z1), (x, ys[0], z1)]))
    def side(k, x_front, x_back, z0, z1, sgn, y=None):  # read left to right: seen from the nearside the front is on the left
        xa, xb = (x_front, x_back) if sgn > 0 else (x_back, x_front)
        ya, yb = (sgn * W2(z0), sgn * W2(z1)) if y is None else (y, y)
        signs.append((k, [(xa, ya, z0), (xb, ya, z0), (xb, yb, z1), (xa, yb, z1)]))
    end(0, fx - 0.045, *FRONT['dest_blind'], 1)
    end(1, fx - 0.045, *FRONT['dest_number'], 1)
    r = S.REAR_NUMBER; end(2, rx - 0.004, -r['y'] + 0.03, r['y'] - 0.03, r['z'][0] + 0.025, r['z'][1] - 0.025, -1)
    g = S.NEAR_NUMBER
    if g: side(2, g['x'][1] - 0.01, g['x'][0] + 0.01, g['z'][0] + 0.01, g['z'][1] - 0.01, 1, y=S.WIDTH / 2 - 0.094)
    y0, y1, z0, z1 = FRONT['plate']; end(3, fx + (0.108 if OL else 0.016), y0, y1, z0, z1, 1)
    r = S.REAR_PLATE; end(4, rx - (0.116 if CTB else 0.023), -r['y'], r['y'], *r['z'], -1)
    # the lettering: the long strip both sides; China Motor Bus small over the front door's bay; the fleet
    # number by the front corner both sides, on the front under the windscreen and high on the back
    L = S.KMB_LOGO if KMB else S.CTB_LOGO if CTB else S.NWFB_LOGO if NWFB else S.WHITE_LETTERING if WHITE else S.SIDE_LETTERING
    (d0, d1), z = L['d'], L['z']
    for sg in (1, -1):
        if E5 and sg < 0: (d0, d1), z = S.E5_LOGO_OFF['d'], S.E5_LOGO_OFF['z']
        if N5: (d0, d1), z = S.N5_LOGO['near' if sg > 0 else 'off'], S.N5_LOGO['z']
        if C5: (d0, d1), z = S.C5_LOGO['near' if sg > 0 else 'off'], S.C5_LOGO['z']
        if L5:
            for j, R in enumerate((S.L5_UPPER, S.L5_LOWER)):
                side(12 + 2 * j + (0 if sg > 0 else 1), S.X(R['d'][0]), S.X(R['d'][1]), *R['z'], sg)
            continue
        side(7, S.X(d0), S.X(d1), *z, sg)
        if N5 or C5:
            continue
        side(6, S.X(S.FLEETNAME['d'][0]), S.X(S.FLEETNAME['d'][1]), *S.FLEETNAME['z'], sg)
        side(11 if NWFB or OL else 5, S.X(S.SIDE_FLEET['d'][0]), S.X(S.SIDE_FLEET['d'][1]), *S.SIDE_FLEET['z'], sg)
    if N5:    # the waves along both sides; the corners; the mark under the windscreen; the back's mark and engine line
        for sg in (1, -1):
            k = 'near' if sg > 0 else 'off'
            side(8, S.X(S.N5_WAVE[k][0]), S.X(S.N5_WAVE[k][1]), *S.N5_WAVE['z'], sg)
            for idx, C in ((13 if sg > 0 else 14, S.N5_REAR_CORNER),):   # the front corners: the bumper wraps them
                side(idx, S.X(C['d'][0]), S.X(C['d'][1]), *C['z'], sg)
        y0, y1, z0, z1 = FRONT['logo']; end(9, fx + 0.004, y0, y1, z0, z1, 1)
        r = S.N5_REAR_ENGINE; end(10, rx - 0.004, -r['y'], r['y'], *r['z'], -1)
        r = S.N5_REAR_MARK; end(12, rx - 0.004, -r['y'], r['y'], *r['z'], -1)
    elif L5:
        pass
    elif C5:    # the mark under the windscreen and under the back's window
        y0, y1, z0, z1 = S.C5_FRONT_LOGO; end(9, fx + 0.004, y0, y1, z0, z1, 1)
        r = S.C5_REAR_LOGO; end(10, rx - 0.004, -r['y'], r['y'], *r['z'], -1)
    elif E5:    # the heartbeat along both sides; KMB under the windscreen and under the back's grille
        for sg, H in ((1, S.E5_HEART), (-1, S.E5_HEART_OFF)):
            side(8, S.X(H['d'][0]), S.X(H['d'][1]), *H['z'], sg)
        y0, y1, z0, z1 = FRONT['logo']; end(9, fx + 0.004, y0, y1, z0, z1, 1)
        r = S.REAR_LOGO; end(10, rx - 0.004, -r['y'], r['y'], *r['z'], -1)
    elif KMB:
        pass      # KMB's ends carry no lettering
    elif CTB:   # the C-arrows either side of the route box; the Citybus name across the engine's door
        for k, (y0, y1) in zip((9, 10), FRONT['arrows']):
            end(k, fx - (0.044 if ALX else -0.003), y0, y1, *FRONT['arrow_z'], 1)
        r = S.CTB_REAR_LOGO; end(8, rx - 0.003, -r['y'], r['y'], *r['z'], -1)
    else:
        end(8, fx + 0.003, -0.62, 0.62, 3.03, 3.22, 1)
        end(9, fx + 0.003, -1.16, -0.86, 2.58, 3.00, 1)
        end(10, fx + 0.003, 0.86, 1.16, 2.58, 3.00, 1)
        end(8, rx - 0.003, -0.62, 0.62, 2.70, 2.86, -1)
        end(11 if WHITE or NWFB else 5, fx + 0.009, -1.12, -0.86, 1.48, 1.54, 1)
    end(11, rx - 0.003, 0.74, 1.08, 3.04, 3.13, -1)
    bm = bmesh.new(); uv = bm.loops.layers.uv.new()
    nu, nv = (16, 4) if E5 else (1, 1)     # the MMC's: a grid, for warp_front to bend
    for k, vs in signs:
        a, b, c, d = (Vector(v) for v in vs)
        grid = [[bm.verts.new(a.lerp(b, i / nu).lerp(d.lerp(c, i / nu), j / nv)) for i in range(nu + 1)] for j in range(nv + 1)]
        for j in range(nv):
            for i in range(nu):
                f = bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i])); f.material_index = k
                for loop, (u, v) in zip(f.loops, ((i / nu, j / nv), ((i + 1) / nu, j / nv), ((i + 1) / nu, (j + 1) / nv), (i / nu, (j + 1) / nv))):
                    loop[uv].uv = (u, v)
    bm.normal_update()
    me = bpy.data.meshes.new('Blinds'); bm.to_mesh(me); bm.free()
    for name, path, a in mats:
        me.materials.append(image_material(name, path, a))
    o = bpy.data.objects.new('DA blinds', me); coll.objects.link(o)
    return o


def front_detail(M, coll, stage):
    use = (lambda k: M['clay']) if stage == 'cuts' else (lambda k: M[k])
    fx = S.FRONT_X
    P = []
    # rubber gaskets round every pane; a bar across the windscreen low down; the black surround
    sx = fx
    for y0, y1 in ([] if ALX else FRONT['screen_panes']):
        P.append(rr_ring('Screen gasket', y0 - 0.02, y1 + 0.02, FRONT['screen_z'][0] - 0.02, FRONT['screen_z'][1] + 0.02, 0.07, 0.033, sx - 0.002, sx + 0.008, use('rubber'), coll))
        if FRONT['screen_bar']:
            P.append(part('Screen bar', (0.02, y1 - y0, 0.03), (sx - 0.02, (y0 + y1) / 2, FRONT['screen_bar']), use('alu'), coll))
    y0, y1 = FRONT['screen_panes'][0][0], FRONT['screen_panes'][-1][1]
    if not ALX: P.append(rr_ring('Screen surround', y0 - 0.06, y1 + 0.06, FRONT['screen_z'][0] - 0.05, FRONT['screen_z'][1] + 0.04, 0.09, 0.045, sx - 0.002, sx + 0.004, use('rubber'), coll))
    for y0, y1 in ([] if ALX else FRONT['upper_panes']):
        P.append(rr_ring('Upper gasket', y0 - 0.02, y1 + 0.02, FRONT['upper_z'][0] - 0.02, FRONT['upper_z'][1] + 0.02, 0.09, 0.033, fx - 0.002, fx + 0.012, use('rubber'), coll))
        # the upper screens' sliding top lights: a bar across and a short mullion
        if not OL: P.append(part('Top light bar', (0.02, y1 - y0 - 0.02, 0.022), (fx - 0.03, (y0 + y1) / 2, 3.86), use('alu'), coll))
    P.append(rr_ring('Route box trim', *FRONT['dest_box'], 0.05, 0.025, fx - 0.002, fx + 0.008, use('rubber'), coll))
    P.append(part('Route box divider', (0.01, 0.03, FRONT['dest_box'][3] - FRONT['dest_box'][2]), (fx - 0.045, (FRONT['dest_blind'][1] + FRONT['dest_number'][0]) / 2, sum(FRONT['dest_box'][2:]) / 2), use('rubber'), coll))
    # the grille: bright horizontal bars in a black frame; the slot vent above it
    if ALX:   # the black panel round the upper screen and the display, rubber-edged, the bar between them
        b = FRONT['black']
        if not E5: P.append(part('Screen pillar', (0.02, 0.04, FRONT['screen_z'][1] - FRONT['screen_z'][0]), (fx - 0.01, 0, sum(FRONT['screen_z']) / 2), use('rubber'), coll))
        if not E5: P.append(part('Upper screen pillar', (0.02, 0.04, FRONT['upper_z'][1] - FRONT['upper_z'][0]), (fx - 0.01, 0, sum(FRONT['upper_z']) / 2), use('rubber'), coll))
        # the panel joint along the top of the red, and the bumper's split from the panel above
        P.append(part('Front panel joint', (0.006, S.WIDTH - 0.26, 0.012), (fx + 0.002, 0, S.Z_RED - 0.10), use('seam'), coll))
        P.append(part('Front panel joint', (0.006, S.WIDTH - 0.26, 0.010), (fx + 0.002, 0, FRONT['bumper'][1] - 0.01), use('seam'), coll))
    y0, y1, z0, z1 = FRONT['grille'] or (0, 0, 0, 0)
    if FRONT['grille']: P.append(rr_ring('Grille frame', y0 - 0.02, y1 + 0.02, z0 - 0.02, z1 + 0.02, 0.04, 0.03, fx - 0.002, fx + 0.012, use('bumper'), coll))
    for k in (range(7) if FRONT['grille'] else ()):
        z = z0 + 0.05 + k * (z1 - z0 - 0.10) / 6
        P.append(part('Grille bar', (0.03, y1 - y0 - 0.04, 0.022), (fx - 0.02, (y0 + y1) / 2, z), use('red' if CTB else 'chassis' if KMB else 'alu'), coll, 0.004))
    v = FRONT['vent']
    if KMB:   # the black band right across, the lamps and grille in it; the panel over it louvred in three
        b0, b1 = FRONT['band']
        g0, g1 = FRONT['grille'][0] - 0.03, FRONT['grille'][1] + 0.03
        for y0, y1 in ((-S.WIDTH / 2 + 0.05, g0), (g1, S.WIDTH / 2 - 0.05)):   # either side of the grille, which is set in
            P.append(part('Front band', (0.012, y1 - y0, b1 - b0), (fx + 0.004, (y0 + y1) / 2, (b0 + b1) / 2), use('chassis'), coll, 0.008))
        for g in range(3):
            gy0 = v[0] + (v[1] - v[0]) * g / 3 + 0.03; gy1 = v[0] + (v[1] - v[0]) * (g + 1) / 3 - 0.03
            for k in range(5):
                P.append(part('Louvre', (0.02, gy1 - gy0, 0.022), (fx + 0.010, (gy0 + gy1) / 2, v[2] + 0.03 + k * (v[3] - v[2] - 0.06) / 4), use('grille'), coll, 0.004))
    if not (KMB or ALX): P.append(part('Front vent', (0.012, v[1] - v[0], v[3] - v[2]), (fx + 0.004, (v[0] + v[1]) / 2, (v[2] + v[3]) / 2), use('grille'), coll, 0.01))
    # the wipers, from the bottom of each pane
    def wiper(pivot, tip):
        p0, p1 = Vector(pivot), Vector(tip)
        P.append(rod('Wiper arm', 0.009, p0, p1, use('chassis'), coll, 8))
        side = (p1 - p0).cross(Vector((1, 0, 0))).normalized() * 0.018
        P.append(rod('Wiper blade', 0.011, p0 + (p1 - p0) * 0.15 + side, p1 + side, use('rubber'), coll, 8))
        bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.025, depth=0.03, location=pivot, rotation=(0, math.radians(90), 0))
        o = bpy.context.object; o.name = 'Wiper pivot'; o.data.materials.append(use('chassis')); link_only(o, coll); P.append(o)
    wiper((sx + 0.02, -0.85, FRONT['screen_z'][0] + 0.03), (sx + 0.02, -0.55, FRONT['screen_z'][1] - 0.10))
    wiper((sx + 0.02, 0.25, FRONT['screen_z'][0] + 0.03), (sx + 0.02, 0.55, FRONT['screen_z'][1] - 0.10))
    # the bumper: black, right across and round the corners; the plate on the panel, nearside
    z0, z1 = FRONT['bumper']
    if N5:   # 新巴's: deep, round the corners and back along the sides (Norton: wider and curved front bumper)
        P.append(part('Front bumper', (0.16, S.WIDTH + 0.05, z1 - z0), (fx + 0.03, 0, (z0 + z1) / 2), use('bumper'), coll, 0.07))
        for sg in (1, -1):   # the nearside's stops short of the front door (Norton: bumper唔好擋住門)
            back = fx - (0.75 if sg < 0 else min(0.75, fx - S.NEAR_DOORS[0][1] - 0.03))
            P.append(part('Front bumper wrap', (fx - back, 0.05, z1 - z0), ((fx + back) / 2 - 0.02, sg * (S.WIDTH / 2 + 0.005), (z0 + z1) / 2), use('bumper'), coll, 0.02))
    else:
        P.append(part('Front bumper', (0.12, S.WIDTH + 0.02, z1 - z0), (fx + 0.04, 0, (z0 + z1) / 2), use('bumper'), coll, 0.025))
    y0, y1, pz0, pz1 = FRONT['plate']
    P.append(part('Front plate', (0.01, y1 - y0, pz1 - pz0), (fx + (0.10 if OL else 0.008), (y0 + y1) / 2, (pz0 + pz1) / 2), use('plate_front'), coll, 0.003))
    P.append(part('Towing eye', (0.04, 0.10, 0.06), (fx + 0.12, -0.45, 0.38), use('chassis'), coll, 0.01))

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

    hl, ind = FRONT['headlamp'], FRONT['indicator']
    for sgn in (-1, 1):
        # two round lamps a side in a black panel, the amber indicator outboard
        hy = sorted(FRONT['headlamps']) or [0.0]; y0, y1 = hy[0], hy[-1]
        if CTB and not ALX:   # the Olympian's: one oblong lamp a side in the red band, a black surround, the indicator outboard
            P.append(part('Lamp surround', (0.02, y1 - y0 + 0.04, hl['h'] + 0.04), (fx + 0.006, sgn * (y0 + y1) / 2, hl['z']), use('chassis'), coll, 0.01))
            P.append(part('Headlamp lens', (0.02, y1 - y0, hl['h']), (fx + 0.014, sgn * (y0 + y1) / 2, hl['z']), use('head_lens'), coll, 0.012))
            P.append(part('Lamp divider', (0.022, 0.012, hl['h']), (fx + 0.016, sgn * (y0 + y1) / 2, hl['z']), use('chassis'), coll))
        elif not ALX:
          P.append(part('Lamp panel', (0.012, y1 - y0 + 0.18, 2 * hl['r'] + 0.06), (fx + 0.004, sgn * (y0 + y1) / 2, hl['z']), use('chassis'), coll, 0.012))
        for y in ([] if CTB and not ALX else FRONT['headlamps']):
            lamp('Headlamp', sgn * y, hl['z'], hl['r'], 'head_lens', x=fx - 0.03)
        if E5:
            # the MMC's lamps: a dark pod up each corner, leaning in at the foot, two lamps and the indicator in it
            c = FRONT['cluster']; cy = sgn * sum(c['y']) / 2; cz = sum(c['z']) / 2
            hgt = c['z'][1] - c['z'][0]; wid = c['y'][1] - c['y'][0]
            rot = (-sgn * c['lean'] * 2.2, 0, 0)
            P.append(part('Lamp pod', (0.05, wid, hgt), (fx + 0.012, cy, cz), use('paint') if N5 else use('chassis'), coll, 0.03, rot=rot))   # 新巴's orange
            up = Vector((0, sgn * math.sin(c['lean'] * 2.2), math.cos(c['lean'] * 2.2)))
            for k, (mat, r) in enumerate((('amber', 0.040), ('head_lens', 0.058), ('head_lens', 0.058))):
                pz = (0.32 - 0.30 * k) * hgt
                p = Vector((fx + 0.040, cy, cz)) + up * pz
                bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=r, location=p)
                o = bpy.context.object; o.name = 'Pod lamp'; o.scale = (0.30, 1, 1); o.data.materials.append(use(mat)); link_only(o, coll); P.append(o)
        else:
            P.append(part('Indicator housing', (0.03, ind['w'] + 0.02, ind['h'] + 0.02), (fx + 0.01, sgn * ind['y'], ind['z']), use('chassis'), coll, 0.012))
            P.append(part('Indicator lens', (0.02, ind['w'], ind['h']), (fx + 0.026, sgn * ind['y'], ind['z']), use('amber'), coll, 0.01))
        # mirrors: arms forward from the windscreen's top corners, the heads black
        a = (fx - 0.04, sgn * (S.WIDTH / 2 - 0.02), 2.60 if ALX else 2.40)
        b = (fx + 0.16, sgn * (S.WIDTH / 2 + 0.12), 2.52 if ALX else 2.36)
        P.append(rod('Mirror arm', 0.017, a, b, use('chassis'), coll))
        P.append(part('Mirror base', (0.08, 0.06, 0.08), a, use('chassis'), coll, 0.015))
        P.append(part('Mirror head', (0.05, 0.17, 0.28), (fx + 0.18, sgn * (S.WIDTH / 2 + 0.17), 2.20), use('mirror'), coll, 0.04))
        P.append(part('Mirror glass', (0.006, 0.14, 0.24), (fx + 0.153, sgn * (S.WIDTH / 2 + 0.17), 2.20), use('mirror_glass'), coll, 0.02))
    # the round kerb mirror, over the front door, looking down at it
    P.append(rod('Kerb mirror arm', 0.012, (fx - 0.10, S.WIDTH / 2, 2.30), (fx - 0.25, S.WIDTH / 2 + 0.16, 2.36), use('chassis'), coll))
    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.09, depth=0.03, location=(fx - 0.30, S.WIDTH / 2 + 0.19, 2.32), rotation=(math.radians(90), 0, 0))
    o = bpy.context.object; o.name = 'Kerb mirror'; o.data.materials.append(use('chassis')); link_only(o, coll); P.append(o)
    # in the cab: the instrument binnacle and its dials, the ticket machine, the sun visor
    P.append(part('Binnacle', (0.14, 0.50, 0.18), (fx - 0.40, -0.62, 1.42), use('chassis'), coll, 0.03))
    for dy in (-0.12, 0.12):
        bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.055, depth=0.01, location=(fx - 0.325, -0.62 + dy, 1.45), rotation=(0, math.radians(90), 0))
        o = bpy.context.object; o.name = 'Dial'; o.data.materials.append(use('blind')); link_only(o, coll); P.append(o)
    P.append(part('Ticket machine', (0.22, 0.25, 0.30), (S.X(1.15), 0.05, 1.62), use('chassis'), coll, 0.02))
    P.append(part('Sun visor', (0.20, 0.70, 0.01), (fx - 0.20, -0.62, 2.30), use('dest'), coll, 0, rot=(0, math.radians(20), 0)))
    return P


# ── the MMC's front: curved in plan and raked back, not a box (Norton: 車頭有曲面設計，且往內微微傾斜成流線型)
def rake_back(z):
    pts = S.RAKE
    if z <= pts[0][0]:
        return pts[0][1]
    for (z0, b0), (z1, b1) in zip(pts, pts[1:]):
        if z <= z1:
            t = (z - z0) / (z1 - z0)
            t = t * t * (3 - 2 * t)          # eased: the profile a curve through the points, not a polyline
            return b0 + (b1 - b0) * t
    return pts[-1][1]


def front_back(x, y, z):
    """how far a point is drawn back: nothing WARP_DEPTH behind the front, all of it at the front (eased between)"""
    x0 = S.FRONT_X - S.WARP_DEPTH
    t = (x - x0) / S.WARP_DEPTH
    if t <= 0:
        return 0.0
    t = min(t, 1.0)
    w = t * t * (3 - 2 * t)
    a = min(abs(y) / (S.WIDTH / 2), 1.15)
    return w * (S.PLAN_BACK * a ** 2.2 + rake_back(z))


def warp_front(objs):
    """bend the front: the bus is built square-ended, then every point near the front is drawn back by
    front_back - the corners more than the middle (a bow in plan), the top more than the bottom (the rake).
    The front is first cut finely across and up, so its flat faces can take the curve."""
    if not getattr(S, 'WARP_DEPTH', 0):
        return
    x0 = S.FRONT_X - S.WARP_DEPTH
    cuts = ([((0, y, 0), (0, 1, 0)) for y in [i * 0.10 - 1.30 for i in range(27)]]
            + [((0, 0, z), (0, 0, 1)) for z in [0.30 + i * 0.14 for i in range(30)]]
            + [((x, 0, 0), (1, 0, 0)) for x in [x0 + i * 0.10 for i in range(1, int(S.WARP_DEPTH / 0.10) + 1)]])
    for o in objs:
        if o.type != 'MESH':
            continue
        mw = o.matrix_world.copy(); inv = mw.inverted()
        bm = bmesh.new(); bm.from_mesh(o.data)
        for co, no in cuts:
            faces = [f for f in bm.faces if max((mw @ v.co).x for v in f.verts) > x0]
            if not faces:
                break
            geom = list({e for f in faces for e in f.edges}) + faces + list({v for f in faces for v in f.verts})
            # (in the object's own space: the cut's plane carried in)
            pc = inv @ Vector(co); pn = (mw.to_3x3().transposed() @ Vector(no)).normalized()
            bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-5, plane_co=pc, plane_no=pn)
        for v in bm.verts:
            p = mw @ v.co
            b = front_back(p.x, p.y, p.z)
            if b:
                p.x -= b
                v.co = inv @ p
        bm.normal_update()
        bm.to_mesh(o.data); bm.free()
        o.data.update()


# ── step 4: bevels and smooth normals ────────────────────────────────────────────────────────────────
def finish_surfaces(objs, body_bevel=True):
    for o in objs:
        if o.type != 'MESH':
            continue
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        if body_bevel and o.name.startswith('DA body'):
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
    det_c = details(M, cc, 'cuts') + trims(M, cc, 'cuts') + front_and_back(M, cc, 'cuts') + front_detail(M, cc, 'cuts')
    for o in det_c:  # flat: no bevels yet
        for mod in list(o.modifiers):
            o.modifiers.remove(mod)
    det_c = [join(det_c, 'Details (clay)', cc)]
    warp_front([body_c] + det_c)
    render(hero, os.path.join(OUT, 'step3_loopcuts_flat.png'))
    # 4 the same with bevels and smooth normals, still clay
    finish_surfaces([body_c] + det_c + [wheel_c])
    render(hero, os.path.join(OUT, 'step4_bevel_smooth.png'))
    hide([body_c, *wheels_c, *det_c], True)

    # 5 final: materials, UVs
    fc = collection('5 DA')
    body = body_mesh(M, 'final'); body.name = 'DA body'; link_only(body, fc); body_cuts(body, M, 'final')
    wheel = make_wheel(M, fc, 'final'); wheels = place_wheels(wheel, fc)
    det = [join(details(M, fc, 'final') + trims(M, fc, 'final') + front_and_back(M, fc, 'final') + front_detail(M, fc, 'final'), 'DA details', fc),
           join(interior(M, fc), 'DA interior', fc)]
    warp_front([body] + det)
    finish_surfaces([body] + det + [wheel])
    unwrap([body] + det + [wheel])
    signs = blinds(fc)
    warp_front([signs])
    det.append(signs)   # after the unwrap: the blinds keep their own UVs
    stats['final'] = report([body] + det + wheels)

    render(hero, os.path.join(OUT, 'step5_final_front34.png'))
    render(rear34, os.path.join(OUT, 'final_rear34.png'))
    close = [('detail_front.png', (S.FRONT_X + 3.2, 2.2, 1.6), (S.FRONT_X, 0.1, 1.5), 45),
             ('detail_tandem.png', (S.X(8.1), -4.6, 1.2), (S.X(8.1), 0, 1.0), 40),
             ('detail_upper_deck.png', (S.X(4.0), 3.3, 3.75), (S.X(4.6), 0, 3.4), 35),
             ('detail_rear.png', (S.REAR_X - 3.0, -2.0, 1.8), (S.REAR_X, -0.2, 1.6), 45),
             ('detail_front_straight.png', (S.FRONT_X + 6.0, 0.0, 1.9), (S.FRONT_X, 0.0, 1.9), 50),
             ('detail_front_lamps.png', (S.FRONT_X + 1.6, 1.3, 0.95), (S.FRONT_X, 0.45, 0.9), 40),
             ('detail_nearside_doors.png', (S.X(3.3), 5.2, 1.6), (S.X(3.3), 0, 1.4), 32)]
    for name, loc, tgt, lens in close:
        render(camera('Cam ' + name, loc, tgt, lens=lens), os.path.join(OUT, name))
    # orthographic views at the blueprint's own size (100 px a metre) for the alignment check
    info = json.load(open(os.path.join(HERE, 'blueprint_kmb' if KMB else 'blueprint', 'blueprint.json')))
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
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'e5.blend'))
    def export(name):
        bpy.ops.object.select_all(action='DESELECT')
        for o in [body, *det, *wheels]:
            o.select_set(True)
        bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name), use_selection=True, export_apply=True, export_format='GLB')
    export(f'e5_{LIVERY}.glb')
    stats['files'] = {f: os.path.getsize(os.path.join(OUT, f)) for f in ('e5.blend', f'e5_{LIVERY}.glb')}
    json.dump(stats, open(os.path.join(OUT, 'stats.json'), 'w'), indent=1)
    print('STATS', json.dumps(stats), flush=True)


main()
