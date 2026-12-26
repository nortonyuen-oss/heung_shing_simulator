"""The Alexander Dennis Enviro500 MMC in Blender, every size from e500_spec.py, which was measured off photographs.
The general functions are the Dragon's (../dennis-dragon-ctb/build_ctbdragon.py).

1. lines       - the four views (make_lines.py) as reference images at true size;
2. blockout    - the body as one box and the wheels as cylinders: proportions only;
3. cuts        - the body's section swept along the bus; the black glazing, the screens, the lamps' pods and the grille cut into its ends; the ends
                 pushed to their measured profiles (e500_spec.shape); then the sides' openings, true and upright;
4. smooth      - bevels, smooth normals;
5. UV + paint  - UVs unwrapped, and materials.

Run with Blender's Python (bpy):  python build_e500.py <out_dir> [--samples N] [--quick] [--shape] [--no-render] [--livery <a name from e500_liveries.py>]
Writes e500.blend, e500_<livery>.glb and renders of each step into <out_dir>.
"""
import json
import math
import os
import sys

import bpy  # first: bmesh and mathutils come with it
import bmesh
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import e500_spec as S  # noqa: E402
from e500_liveries import BUSES, LIVERIES  # noqa: E402

ARGS = sys.argv[1:]
LIVERY = ARGS[ARGS.index('--livery') + 1] if '--livery' in ARGS else 'grey'
OUT = os.path.abspath(ARGS[0] if ARGS and not ARGS[0].startswith('--') else os.path.join(HERE, 'out', LIVERY))
SAMPLES = int(ARGS[ARGS.index('--samples') + 1]) if '--samples' in ARGS else 64
QUICK = '--quick' in ARGS
NO_RENDER = '--no-render' in ARGS   # the files alone (.blend, .glb), no pictures
SHAPE_ONLY = '--shape' in ARGS      # the finished bus alone, saved and not rendered: for overlaying on the photographs
LV = LIVERIES[LIVERY]
S.DEST = LV.get('dest', S.DEST)      # the display's opening
OFF = LV['off']                     # the offside's glass: 'plain', or 九巴's slant 'kmb'
NEAR = 'near_kmb' if OFF == 'kmb' else 'near'
SIDES = ((1, S.SIDES[NEAR]), (-1, S.SIDES[OFF]))
os.makedirs(OUT, exist_ok=True)
FX, RX, HW = S.FRONT_X, S.REAR_X, S.WIDTH / 2
LENGTH_HALF = S.LENGTH / 2


# ── scene ──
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
        'hub': material('Wheel dish', LV.get('hub', tuple(c * 0.7 for c in LV['rim'])), rough=0.45) if 'rim' in LV else material('Wheel dish', (0.30, 0.31, 0.32), rough=0.45, metal=0.3),
        'door_frame': material('Door frame', LV['body'], rough=0.3, coat=0.6) if LIVERY.startswith('grey') else material('Door frame', LV['door'], rough=0.3, coat=0.6) if 'door' in LV else material('Door frame', (0.72, 0.73, 0.75), rough=0.35, metal=0.8),
        'head': material('Headlamp', (0.9, 0.9, 0.85), rough=0.1, emit=(1.0, 0.95, 0.82), emit_strength=1.5),
        'amber': material('Indicator', (0.85, 0.22, 0.02), rough=0.2, emit=(1.0, 0.25, 0.02), emit_strength=0.25),
        'tail': material('Tail lamp', (0.5, 0.02, 0.02), rough=0.2, emit=(1.0, 0.05, 0.03), emit_strength=0.8),
        'dest': material('Destination', (0.008, 0.008, 0.008), rough=0.25),
        'grille': material('Engine grille', (0.04, 0.04, 0.045), rough=0.6),
        'mirror': material('Mirror', LV.get('mirror', (0.03, 0.03, 0.03)), rough=0.3),
        'side_lamp': material('Side lamp', LV.get('side_lamp', (0.9, 0.45, 0.05)), rough=0.2),
        'alu': material('Aluminium', (0.80, 0.81, 0.83), rough=0.22, metal=1.0),
        'line': material('Black line', (0.012, 0.012, 0.014), rough=0.5),
        'seam': material('Panel joint', (0.01, 0.01, 0.012), rough=0.7) if LIVERY.startswith('grey') else material('Panel joint', (0.05, 0.03, 0.02), rough=0.7, alpha=0.32),     # painted over: a shade, no black line
        'bead': material('Mouldings', LV.get('bead', LV['body']), rough=0.3, coat=0.6),
        'hub_cap': material('Hub cover', LV.get('hub', LV.get('rim', (0.62, 0.63, 0.65))), rough=0.4),
        'door_foot': material('Door foot', LV.get('door_foot', (0.36, 0.36, 0.36)), rough=0.35),
        'surround': material('Screen surround', LV.get('surround', LV['body']), rough=0.3, coat=0.6),
        'grille_paint': material('Grille paint', LV.get('grille', LV['body']), rough=0.3, coat=0.6),
        'louvre_rim': material('Louvre frame', LV.get('louvre', LV['body']), rough=0.4),
        'dark_lens': material('Smoked lens', (0.05, 0.012, 0.012), rough=0.12, coat=1.0),
        'dark_amber': material('Smoked amber', (0.10, 0.022, 0.010), rough=0.12, coat=1.0),
        'grab': material('Grab rails', LV.get('grab', (0.36, 0.36, 0.36)), rough=0.35),
        'plate_front': material('Plate front', (0.85, 0.85, 0.82), rough=0.4),
        'plate_rear': material('Plate rear', (0.85, 0.65, 0.05), rough=0.4),
        'blind': material('Blind', (0.85, 0.85, 0.80), rough=0.5, emit=(1.0, 0.98, 0.9), emit_strength=0.15),
        'chassis': material('Chassis', (0.025, 0.025, 0.028), rough=0.7),
        'floor': material('Floor', (0.10, 0.075, 0.06), rough=0.8),
        'ceiling': material('Lining cream', (0.70, 0.66, 0.55), rough=0.7),
        'seat': material('Seat vinyl', LV.get('seat', (0.10, 0.06, 0.16)), rough=0.5),
        'lamp': material('Saloon light', (0.9, 0.95, 1.0), rough=0.3, emit=(0.95, 0.98, 1.0), emit_strength=3.0),
        'head_lens': material('Lamp lens', (0.92, 0.92, 0.88), rough=0.05, emit=(1.0, 0.97, 0.88), emit_strength=0.8),
        'rim_grey': material('Frame grey', (0.30, 0.31, 0.32), rough=0.5, metal=0.3),
        'mirror_glass': material('Mirror glass', (0.85, 0.87, 0.9), rough=0.02, metal=1.0),
        'clay': material('Clay', (0.55, 0.55, 0.55), rough=0.6),
        'louvre': material('Louvres', LV.get('louvre', LV['body']), rough=0.4),
        'rib': material('Hood ribs', LV.get('rib', LV['body']), rough=0.3, coat=0.4),
        **{'ink_' + k: material('Paint ' + k, c, rough=0.3, coat=0.6) for k, c in LV.get('colours', {}).items()},
        'gloss': material('Black glazing', (0.006, 0.0065, 0.008), rough=0.16, coat=0.25),
        'pod': material('Lamp pod', LV.get('pod', (0.014, 0.014, 0.016)), rough=0.2, coat=0.6),
        'end_dome': material('Dome black', LV.get('dome', (0.03, 0.03, 0.034)), rough=0.35, coat=0.3),
        'leaf': material('Door leaf', (0.055, 0.056, 0.06), rough=0.4),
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


# ── steps 1 and 2: the drawing, the blockout ──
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


# ── outlines, cutters and frames ──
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
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    mod = target.modifiers.new(name, 'BOOLEAN')
    mod.operation = 'DIFFERENCE'
    mod.solver = 'MANIFOLD'
    mod.object = c
    mod.material_mode = 'TRANSFER'
    bpy.context.view_layer.objects.active = target
    bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.data.objects.remove(c, do_unlink=True)


def cut_with(target, cutter):
    mod = target.modifiers.new(cutter.name, 'BOOLEAN')
    mod.operation = 'DIFFERENCE'; mod.solver = 'MANIFOLD'; mod.object = cutter; mod.material_mode = 'TRANSFER'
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


def front_prism(name, pts, r, x0, x1, mat):
    line = finely(round_poly(pts, r) if r else pts)
    bm = bmesh.new()
    a = [bm.verts.new((x0, y, z)) for y, z in line]; b = [bm.verts.new((x1, y, z)) for y, z in line]
    bm.faces.new(a); bm.faces.new(list(reversed(b)))
    for i in range(len(line)):
        j = (i + 1) % len(line); bm.faces.new((a[i], a[j], b[j], b[i]))
    return mesh_object(name, bm, mat, bpy.context.scene.collection)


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
        parts.append(lathe('Hub', [(0.118, f - 0.024), (0.112, f + 0.012), (0.104, f + 0.020), (0.072, f + 0.022), (0.068, f + 0.034), (0.060, f + 0.040), (0.0, f + 0.041)], use('hub_cap'), coll, 48))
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
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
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


def off_grid(v, axis):
    """a cut's edge moved off the body's own grid lines by a millimetre or two: lying on one, it leaves slivers"""
    while any(abs(v - g) < 0.0012 for g in GRID[axis]):
        v += 0.0015
    return v


# ── step 3: the body ──
INKS = ['ink_' + k for k in LV.get('colours', {})]
MAT_ORDER = ['paint', 'paint_roof', 'paint_skirt', 'alu', 'rubber', 'glass', 'door', 'skirt', 'wheelwell', 'dest', 'grille', 'tail', 'gloss', 'pod', *INKS]


def body_mesh(M, stage):
    """The body's skin on one regular grid: its outline (floor, sides, roof) swept along the bus, both ends closed by a grid of the same rows and
    columns, a row at every bend of the ends' profiles. The rows near the top follow the roof's curve across."""
    H, B, U = S.HEIGHT, S.BODY_BOTTOM, S.Z_UNDER
    knots = sorted({round(z, 4) for z, _ in S.FRONT_PROFILE + S.REAR_PROFILE + S.SIDE_PROFILE + S.REAR_ROUNDS if B < z < H} | {U, B, H})
    rows = [knots[0]]
    for z in knots[1:]:
        step = 0.02 if z > 4.05 else 0.04 if z > 3.2 or 1.45 < z < 2.05 else 0.07
        k = max(1, math.ceil((z - rows[-1]) / step - 1e-6)); a = rows[-1]
        if z - a > 0.004:
            rows += [a + (z - a) * i / k for i in range(1, k + 1)]
    global GRID; half = [i / 16 for i in range(10)] + [0.62, 0.67, 0.71, 0.74, 0.77, 0.80, 0.83, 0.855, 0.875, 0.895, 0.912, 0.927, 0.940, 0.952, 0.963, 0.973, 0.982, 0.989, 0.994, 0.998, 1.0]
    cols = [-c for c in reversed(half[1:])] + half; GRID = ([c * HW for c in cols], rows)
    xs = [RX + e for e in (0, .003, .009, .018, .03, .045, .06, .08, .10, .125, .15, .18, .21, .24, .27, .30, .33, .36, .42, .50, .60, .72, .86, 1.02, 1.2, 1.4)]
    xs += [S.X(d) for d in (9.6, 8.6, 7.5, 6.4, 5.2, 4, 2.8, 2.1)]
    xs += [FX - e for e in (1.6, 1.4, 1.2, 1.02, .86, .72, .60, .50, .42, .34, .27, .21, .175, .14, .12, .10, .08, .06, .045, .03, .018, .009, .003, 0)]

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
    return skin_object('E500 body', bm, M, stage)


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


# ── the openings ──
def end_line(half, front=True, both=True):
    """a half outline as the whole one, on the plain box"""
    pts = S.whole(half) if both else half
    pts = [p for i, p in enumerate(pts) if both is False or p[0] or i in (0, len(half) - 1)]
    return [(S.flat_y(y, z, front), z) for y, z in S.smooth_line(pts)]


def side_at(pts):
    return [(S.X(d), z) for d, z in pts]


def end_cuts(body, M, stage):
    """what is let into the plain body's two ends, before shape() gives them their form"""
    use = (lambda k: M['clay']) if stage == 'cuts' else (lambda k: M[k])
    tmp = bpy.context.scene.collection
    clear = lambda pts: [(off_grid(y, 0), off_grid(z, 1)) for y, z in pts]
    front = lambda name, pts, dep, mat: cut_with(body, front_prism(name, clear(pts), 0, FX - dep, FX + 0.2, use(mat)))
    back = lambda name, pts, dep, mat: cut_with(body, front_prism(name, clear(pts), 0, RX - 0.2, RX + dep, use(mat)))
    pair = lambda pts: (pts, [(-y, z) for y, z in reversed(pts)])
    front('Front glazing', end_line(S.FRONT_BLACK), 0.004, 'gloss')
    front('Windscreen', end_line(S.SCREEN), 0.010, 'glass'); front('Upper screen', end_line(S.UPPER_SCREEN), 0.010, 'glass')
    y0, y1, z0, z1 = S.DEST; front('Destination', rr_points(y0, y1, z0, z1, 0.02), 0.012, 'dest')
    for pts in pair(S.LAMP_POD):
        front('Lamp pod', end_line(pts, True, False), 0.012, 'pod')
    front('Plate well', end_line(S.PLATE_WELL), 0.014, 'paint')
    back('Rear glazing', end_line(S.REAR_BLACK, False), 0.004, 'gloss')
    w = S.REAR_WINDOW; back('Rear window', rr_points(-w['y'], w['y'], *w['z'], w['corner']), 0.010, 'glass')
    back('Grille', end_line(S.GRILLE, False), 0.034, 'grille')
    for pts in pair(S.TAIL_POD):
        back('Tail pod', end_line(pts, False, False), 0.010, 'pod')
    back('Plate well', end_line(S.REAR_PLATE_WELL, False), 0.014, 'paint')


def side_cuts(body, M, stage):
    """the sides' openings, in the finished shape: every edge true, whatever the front does beside it"""
    use = (lambda k: M['clay']) if stage == 'cuts' else (lambda k: M[k])
    put = lambda name, pts, r, dep, mat, side: cut_with(body, side_prism(name, side_at(pts), r, dep, use(mat), side))
    for side, e in SIDES:
        for pts in e['bands']:
            put('Side glazing', pts, 0.008, 0.004, 'gloss', side)
        for pts in e['panes']:
            put('Side window', pts, 0.006, 0.010, 'glass', side)
        g = S.HIGH_GRILLE; put('High grille', S.box(*g['d'], *g['z']), 0.012, 0.040, 'grille', side)
        put('Low grille', S.LOW_GRILLE[side], 0.012, 0.030, 'grille', side)
    for a, b in S.NEAR_DOORS:
        cut_with(body, side_prism('Door', rect(a, b, S.Z_DOOR_FOOT, S.Z_DOOR_HEAD), 0.012, 0.075, use('glass'), 1))
    for name, e in (('Fuel flap', S.FUEL_FLAP), ('Lift mark', S.LIFT_MARK)):
        put(name, S.box(*e['d'], *e['z']), 0.025 if name == 'Fuel flap' else 0.006, 0.050 if name == 'Fuel flap' else 0.012, 'grille' if name == 'Fuel flap' else 'paint', -1)
    e = S.LIFT_MARK; put('Lift mark', S.box(8.0 + (8.37 - 8.0), 8.52, *e['z']), 0.006, 0.012, 'paint', 1)
    for s, d0, d1, z in S.SLOTS:
        put('Finger slot', S.box(d0, d1, z - 0.011, z + 0.011), 0.008, 0.020, 'grille', s)
    for ax in S.AXLES:
        cut(body, (S.ARCH_RADIUS, S.WIDTH + 0.4), (ax, 0, S.ARCH_Z), use('wheelwell'), 'Wheel arch', rotation=(math.radians(90), 0, 0), shape='cyl')
        cut(body, (2 * S.ARCH_RADIUS, S.WIDTH + 0.4, 0.5), (ax, 0, S.ARCH_Z - 0.25), use('wheelwell'), 'Wheel arch foot')
    d0, z0, d1, z1 = S.TAIL_RISE
    pts = [(S.X(d0), 0.0), (S.X(d0), z0), (S.X(d1), z1), (S.X(d1) - 0.5, z1 + 0.5 * (z1 - z0) / (d1 - d0)), (S.X(d1) - 0.5, 0.0)]
    cut_with(body, prism('Tail rise', [(x, -HW - 0.2, z) for x, z in pts], (0, S.WIDTH + 0.4, 0), use('wheelwell')))
    d0, z0, d1, z1 = S.FRONT_RISE; k = (z1 - z0) / (d1 - d0)
    cut_with(body, prism('Front rise', [(S.X(d), -HW - 0.2, z) for d, z in ((d0 - 0.5, 0.0), (d0 - 0.5, z0 - 0.5 * k), (d1, z1), (d1, 0.0))], (0, S.WIDTH + 0.4, 0), use('wheelwell')))


# ── one wheel, copied; along the sides ──
def place_wheels(flat, deep, coll):
    """The two wheels, linked copies (Alt+D): singles on the front and tag axles, twins on the driven one between them. The two masters come first."""
    out = HW - S.TYRE_WIDTH / 2 - 0.040; inner = out - S.TYRE_WIDTH - 0.03; placed, more = [], []
    for master, axles, ys in ((flat, (S.FRONT_AXLE_X, S.TAG_AXLE_X), (out,)), (deep, (S.DRIVEN_AXLE_X,), (out, inner))):
        for k, (x, y, side) in enumerate((ax, y, side) for ax in axles for side in (1, -1) for y in ys):
            w = master if k == 0 else master.copy()
            if k:
                coll.objects.link(w)
            w.location = (x, side * y, S.WHEEL_RADIUS); w.rotation_euler = (0, 0, 0 if side > 0 else math.pi)   # the rim faces out
            (more if k else placed).append(w)
    return placed + more


def details(M, coll, stage):
    """along the sides, in the finished shape: the doors, the grilles' blades, lamps, flaps and latches, the arches' lips"""
    use = (lambda k: M['clay']) if stage == 'cuts' else (lambda k: M[k])
    P = []; add = P.append
    on = lambda side, d, z, o=0.0: (S.X(d), side * (S.side_half_width(z) + o), z)
    lie = lambda name, side, d0, d1, z0, z1, thick, proud, mat, bev=0.004: add(part(name, (d1 - d0, thick, z1 - z0), (S.X((d0 + d1) / 2), side * (S.side_half_width((z0 + z1) / 2) + proud - thick / 2), (z0 + z1) / 2), use(mat), coll, bev))
    # the driver's window: an upright and a rail, the front half's upper pane sliding
    c = S.CAB; d0, d1 = c['d']
    z0, z1 = S.Z_LOWER; u = c['upright'] if OFF == 'plain' else 0.890
    lie('Cab bar', -1, u - 0.018, u + 0.018, z0 + .01, z1 - .01, 0.014, 0.0, 'rubber', 0.002)
    if OFF == 'plain':
        lie('Cab bar', -1, d0 + 0.03, d1 - .01, c['bar'] - 0.014, c['bar'] + 0.014, 0.014, 0.0005, 'rubber', 0.002)
    else:
        lie('Cab bar', -1, d0 + 0.03, 1.31, c['bar'] - 0.014, c['bar'] + 0.014, 0.014, 0.0005, 'rubber', 0.002)
    h = S.CAB_HATCH      # the cabinet's hatch, in the black behind the cab
    if OFF == 'plain':
        for a, b, p, q in ((h['d'][0], h['d'][1], h['z'][1] - .012, h['z'][1]), (h['d'][0], h['d'][1], h['z'][0], h['z'][0] + .012), (h['d'][0], h['d'][0] + .012, *h['z']), (h['d'][1] - .012, h['d'][1], *h['z'])):
            lie('Hatch frame', -1, a, b, p, q, 0.012, 0.002, 'rim_grey', 0.002)
        add(rod('Hatch lock', 0.045, on(-1, 2.52, 1.50, -0.01), on(-1, 2.52, 1.50, 0.003), use('rim_grey'), coll, 28))
    # the doors: two leaves each, dark frames round tall panes, a wide rubber where they meet
    yf = HW - 0.040; F, T = S.Z_DOOR_FOOT, S.Z_DOOR_HEAD
    for a, b in S.NEAR_DOORS:
        flat = lambda n, d0, d1, z0, z1, mat, dy=0.0, dep=0.030: add(part(n, (abs(d1 - d0), dep, z1 - z0), (S.X((d0 + d1) / 2), yf + dy, (z0 + z1) / 2), use(mat), coll, 0.004))
        d0, d1 = S.LENGTH / 2 - b, S.LENGTH / 2 - a; mid = (d0 + d1) / 2; w = 0.050
        flat('Door frame', d0, d1, T - 0.055, T, 'leaf', 0.006)
        for l0, l1 in ((d0 + 0.012, mid - 0.022), (mid + 0.022, d1 - 0.012)):
            flat('Door stile', l0, l0 + w, F + 0.02, T - 0.055, 'leaf'); flat('Door stile', l1 - w, l1, F + 0.02, T - 0.055, 'leaf')
            flat('Door top', l0 + w, l1 - w, T - 0.110, T - 0.055, 'leaf'); flat('Door foot', l0 + w, l1 - w, F + 0.02, F + 0.140, 'leaf')
        flat('Door gap', mid - 0.024, mid + 0.024, F + 0.02, T - 0.055, 'rubber', 0.004)
        for sg in (-1, 1):      # the front door's grab rails: in from the hinge, then down beside the gap
            p = [(mid + sg * 0.60, 1.300), (mid + sg * 0.34, 1.290), (mid + sg * 0.24, 1.255), (mid + sg * 0.165, 1.180), (mid + sg * 0.120, 1.060), (mid + sg * 0.095, 0.720)] if d0 < 1 else []
            for (u, v), (s, t) in zip(p, p[1:]):
                add(rod('Door grab', 0.013, (S.X(u), yf - 0.035, v), (S.X(s), yf - 0.035, t), use('grab'), coll, 10))
        for xx, ww in ((a + 0.004, 0.008), (b - 0.004, 0.008)):
            add(part('Door reveal', (ww, 0.070, T - F - 0.004), (xx, HW - 0.038, (T + F) / 2), use('paint'), coll))
        add(part('Door sill', (d1 - d0 + 0.01, 0.060, 0.022), ((a + b) / 2, HW - 0.026, F + 0.002), use('alu'), coll, 0.004))
    # the grilles: upright blades high up, a fine mesh low down
    g = S.HIGH_GRILLE; (d0, d1), (z0, z1), n = g['d'], g['z'], g['blades']
    for side in (1, -1):
        for k in range(n):
            d = d0 + (d1 - d0) * (k + 0.5) / n
            add(part('Blade', (0.030, 0.012, z1 - z0 - 0.004), on(side, d, (z0 + z1) / 2, -0.014), use('louvre'), coll, 0.002, (0, 0, side * math.radians(18))))
        pts = S.LOW_GRILLE[side]; za, zb = min(z for _, z in pts), max(z for _, z in pts)
        for k in range(1, 20):
            z = za + (zb - za) * k / 20; lo = min(d for d, _ in pts)
            if side < 0 and z > 1.17:
                lo += (z - 1.17) / (1.44 - 1.17) * 0.045
            add(part('Mesh bar', (11.630 - lo - 0.004, 0.010, 0.006), on(side, (lo + 11.630) / 2, z, -0.012), use('grille_bar'), coll))
        for z in (2.62, 2.05):
            lie('Flap hinge', side, g['door'][0] - 0.014, g['door'][0] + 0.006, z - 0.055, z + 0.055, 0.020, 0.008, 'paint')
        for z in (1.48, 0.55):
            lie('Flap hinge', side, 10.962, 10.982, z - 0.05, z + 0.05, 0.020, 0.008, 'paint')
        lie('Latch', side, 11.518, 11.546, 1.880, 1.945, 0.016, 0.004, 'chassis'); d, z = S.SIDE_LOCK
        add(rod('Side lock', 0.030, on(side, d, z, -0.01), on(side, d, z, 0.003), use('rim_grey'), coll, 24)); add(rod('Side lock', 0.014, on(side, d, z, -0.01), on(side, d, z, 0.005), use('chassis'), coll, 16))
        for dz in S.SIDE_INDICATOR[side] + ([S.NEAR_INDICATOR[NEAR]] if side > 0 else []):      # round amber lamps in black bezels
            for r, o, m in ((0.045, 0.010, 'chassis'), (0.030, 0.018, 'side_lamp')):
                add(rod('Side lamp', r, on(side, *dz, -0.01), on(side, *dz, o), use(m), coll, 28))
        add(rod('Mirror stop', 0.034, on(side, 0.60, 2.62, -0.01), on(side, 0.60, 2.62, 0.025), use('chassis'), coll, 20))
    for dz in S.DOOR_CALLS:
        add(rod('Door call', 0.036, on(1, *dz, -0.01), on(1, *dz, 0.006), use('rim_grey'), coll, 24)); add(rod('Door call', 0.018, on(1, *dz, -0.01), on(1, *dz, 0.010), use('chassis'), coll, 20))
    d, z = S.OFF_LOCK; add(rod('Cab lock', 0.030, on(-1, d, z, -0.01), on(-1, d, z, 0.004), use('alu'), coll, 24)); add(rod('Cab lock', 0.012, on(-1, d, z, -0.01), on(-1, d, z, 0.006), use('chassis'), coll, 12))
    for side, d, z in S.LATCHES:
        lie('Latch', side, d - 0.032, d + 0.032, z - 0.013, z + 0.013, 0.016, 0.003, 'chassis')
    f = S.FUEL_FLAP; add(rod('Fuel cap', 0.055, on(-1, sum(f['d']) / 2, 0.625, -0.050), on(-1, sum(f['d']) / 2, 0.625, -0.022), use('rim_grey'), coll, 24))
    e = S.EXIT; d0, d1 = e['d']      # the emergency door: a bright channel along its head
    lie('Exit channel', -1, d0 - 0.005, d1 + 0.015, S.Z_LOWER[1] + 0.002, S.Z_LOWER[1] + 0.020, 0.016, 0.006, 'alu', 0.002)
    for ax in S.AXLES:      # the arches' black lips
        for side in (1, -1):
            r = S.ARCH_RADIUS + 0.004
            arc = [(r * math.cos(t), S.ARCH_Z + r * math.sin(t)) for t in (math.pi * k / 48 for k in range(49))]
            foot = [S.skirt_z(S.LENGTH / 2 - (ax + sg * r)) + 0.004 for sg in (1, -1)]
            pts = [(ax + r, foot[0])] + [(ax + u, z) for u, z in arc] + [(ax - r, foot[1])]
            add(strap('Arch lip', [(x, side * HW, z) for x, z in pts], [(0, side, 0)] * len(pts), 0.030, 0.008, use('rubber'), coll))
    return P


def trims(M, coll, stage):
    """the joints between the panels; the panes' joints; the roof's seams and hatch; the mudflaps"""
    use = (lambda k: M['clay']) if stage == 'cuts' else (lambda k: M[k])
    P = []
    line = lambda pts, nrm, w=0.007, mat='seam': P.append(ribbon('Panel joint', pts, nrm, w, use(mat), coll))
    dd = lambda x: S.LENGTH / 2 - x
    for side in (1, -1):
        on = lambda d, z: (S.X(d), side * S.side_half_width(z), z)
        for which, d, z0, z1 in S.SEAMS_V + [(1, S.NEAR_SEAM[NEAR], 0.25, 1.300)]:
            if which * side < 0:
                continue
            for ax in S.AXLES:
                if abs(d - dd(ax)) < S.ARCH_RADIUS + 0.02 and z0 < 1:
                    z0 = S.ARCH_Z + math.sqrt((S.ARCH_RADIUS + 0.022) ** 2 - (d - dd(ax)) ** 2)
            spans = [(z0, z1)]
            if d == S.CORNER_JOINT and side < 0:      # clear of the cab's glass
                spans = [(z0, S.Z_LOWER[0]), (S.Z_LOWER[1], z1)]
            for a, b in spans:
                line([on(d, z) for z in steps_of(a, b, 10)], (0, side, 0))
        for which, z, d0, d1 in S.SEAMS_H:
            if which * side >= 0:
                line([on(d, z) for d in steps_of(d0, d1, 12)], (0, side, 0))
        box = lambda pts, w=0.007: line([on(d, z) for d, z in pts], (0, side, 0), w)
        a, b, c, e = S.HIGH_GRILLE['door']; box([(a, c), (b, c), (b, e), (a, e), (a, c)])
        if side < 0:
            q = [(1.260, 1.065), (1.540, 1.065), (1.540, 1.245), (1.260, 1.245), (1.260, 1.065)]; box(q)
            if OFF == 'plain':
                for d in SIDES[1][1]['blank']:
                    P.append(part('Pane joint', (0.010, 0.010, S.Z_LOWER[1] - S.Z_LOWER[0] - 0.01), (S.X(d), -HW + 0.004, sum(S.Z_LOWER) / 2), use('rubber'), coll))
    for d0, d1 in S.DOOR_HOODS:
        line([(S.X(d), HW, z) for d, z in ((d0, 2.365), (d1, 2.365))], (0, 1, 0), 0.012, 'chassis')
    w = S.side_half_width(S.Z_CANTRAIL)
    ys = [w * math.sin(math.pi / 2 * k / 24) for k in range(-24, 25)]
    def roof_normal(y):
        a, b = max(-w, y - 0.004), min(w, y + 0.004); t = Vector((0, b - a, S.roof_z(b) - S.roof_z(a))); return (0, -t.z, t.y)
    for d in (1.70, 4.60, 7.29, 10.07):
        P.append(strap('Roof joint', [(S.X(d), y, S.roof_z(y)) for y in ys], [roof_normal(y) for y in ys], 0.030, 0.003, use('paint_roof'), coll))
    for d0, d1, z1 in S.ROOF_PODS:      # the hatch's fairing: low, on the driver's half, its edges sloping
        y0, y1 = S.ROOF_POD_Y; bm = bmesh.new(); r = [[], []]
        for lvl, (g, z) in enumerate(((0.0, S.HEIGHT - 0.045), (0.09, z1))):
            for d, y in ((d0 + g, y0 + g), (d1 - g, y0 + g), (d1 - g, y1 - g), (d0 + g, y1 - g)):
                r[lvl].append(bm.verts.new((S.X(d), y, z)))
        bm.faces.new(r[1]); bm.faces.new(list(reversed(r[0])))
        for i in range(4):
            j = (i + 1) % 4; bm.faces.new((r[0][i], r[0][j], r[1][j], r[1][i]))
        o = mesh_object('Roof hatch', bm, use('paint_roof'), coll); b = o.modifiers.new('Bevel', 'BEVEL'); b.width = 0.03; b.segments = 3; P.append(o)
    for ax in S.AXLES:
        for side in (1, -1):
            P.append(part('Mudflap', (0.012, 0.36, 0.26), (ax - S.ARCH_RADIUS - 0.02, side * (HW - 0.2), 0.33), use('tyre'), coll))
    return P


def mirrors(M, coll, stage):
    """oval heads: the kerb side's hangs ahead of the front on a long arm, the driver's beside the cab's window (in the finished shape)"""
    use = (lambda k: M['clay']) if stage == 'cuts' else (lambda k: M[k])
    P = []
    for side, m in S.MIRRORS.items():
        (d, zr), (hd, hy, hz) = m['root'], m['head']; w, h = S.MIRROR['w'], S.MIRROR['h']
        x = S.X(hd); root = Vector((S.X(d), side * (HW - 0.01), zr)); out = Vector((S.X(d) + 0.05, side * (HW + 0.055), zr)); top = Vector((x - 0.01, hy, zr - (0.01 if side > 0 else 0.03)))
        P.append(part('Mirror foot', (0.11, 0.050, 0.13), (S.X(d), side * (HW + 0.015), zr - 0.01), use('mirror'), coll, 0.012))
        for a, b in ((root, out), (out, top), (top, Vector((x - 0.01, hy, hz + h - 0.02))), (out + Vector((0, 0, -0.06)), top + Vector((0, 0, -0.045)))):
            P.append(rod('Mirror arm', 0.012, a, b, use('mirror'), coll))
        for p in (out, top):
            bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=0.0135, location=p); o = bpy.context.object; o.name = 'Mirror joint'; o.data.materials.append(use('mirror')); link_only(o, coll); P.append(o)
        for name, k, x0, x1, mat in (('head', 1.0, x - 0.040, x + 0.045, 'mirror'), ('glass', 0.88, x - 0.044, x - 0.030, 'mirror_glass')):
            o = rr_prism('Mirror ' + name, hy - w * k, hy + w * k, hz - h * k, hz + h * k, 0.070 * k, x0, x1, use(mat), coll)
            if name == 'head' and stage == 'final':
                b = o.modifiers.new('Bevel', 'BEVEL'); b.width = 0.026; b.segments = 3; b.limit_method = 'ANGLE'
            P.append(o)
    return P


# ── the front and the back: laid on the plain box's ends, bent with them ──
def lamp(name, y, z, r, face, out, mat, M, coll, use):
    """a round lamp: a dark bowl, a bright rim, a domed lens"""
    s = 1 if out > 0 else -1; P = []; n = 32
    for nm, prof, m in ((name + ' rim', [(r, -0.012), (r, 0.004), (r * 0.94, 0.008), (r * 0.86, 0.004), (r * 0.86, -0.012)], 'chassis'), (name + ' lens', [(r * 0.87, -0.004), (r * 0.84, 0.006), (r * 0.60, 0.012), (r * 0.3, 0.0145), (0.0, 0.015)], mat)):
        bm = bmesh.new(); rings = [[bm.verts.new((face + s * h, y + q * math.cos(2 * math.pi * i / n), z + q * math.sin(2 * math.pi * i / n))) for i in range(n)] if q > 0 else [bm.verts.new((face + s * h, y, z))] for q, h in prof]
        for a, b in zip(rings, rings[1:]):
            for i in range(n):
                j = (i + 1) % n; bm.faces.new(tuple(dict.fromkeys((a[i % len(a)], a[j % len(a)], b[j % len(b)], b[i % len(b)]))))
        P.append(mesh_object(nm, bm, use(m), coll))
    return P


def front(M, coll, stage):
    use = (lambda k: M['clay']) if stage == 'cuts' else (lambda k: M[k])
    P = []; add = P.append; G = FX - 0.004      # G: the glazing's face
    fy = lambda pts: [(S.flat_y(y, z), z) for y, z in pts]; fine_line = lambda pts, step=0.05: S.smooth_line(pts, False, step)
    line = lambda pts, w=0.007, x=FX, mat='seam': add(ribbon('Front joint', [(x + 0.0005, *p) for p in fy(fine_line(pts))], (1, 0, 0), w, use(mat), coll))
    both = lambda pts, *a, **k: [line([(sg * y, z) for y, z in pts], *a, **k) for sg in (1, -1)]
    mirror = lambda half: half + [(-y, z) for y, z in reversed(half) if y > 0]
    for z in S.FRONT_LINES:      # the joints in the black
        w = next(y for (y, zz), (_, z2) in zip(S.FRONT_BLACK[6:], S.FRONT_BLACK[7:]) if zz <= z <= z2) - 0.01
        line([(-w, z), (w, z)], 0.010, G, 'rim_grey')
    line([(-1.035, S.FRONT_DOME), (1.035, S.FRONT_DOME)], 0.008, G, 'rim_grey')
    line(mirror(S.HOOD_LINE), 0.008); both(S.FRONT_SEAM, 0.008)
    ridge = fy(fine_line(mirror(S.FRONT_RIDGE), 0.04)); add(strap('Nose lip', [(FX, *p) for p in ridge], [(1, 0, 0)] * len(ridge), 0.040, 0.014, use('paint'), coll))
    for sg in (-1, 1):
        y, z = S.FRONT_BOLT; add(rod('Nose bolt', 0.012, (FX - 0.01, sg * y, z), (FX + 0.004, sg * y, z), use('chassis'), coll, 14))
        # from the pod's foot round the corner to the panel behind it
        pts = [(FX + 0.0005, S.flat_y(sg * y, S.CORNER_SEAM_Z), S.CORNER_SEAM_Z) for y in steps_of(1.112, 1.262, 10)]
        add(ribbon('Front joint', pts, (1, 0, 0), 0.007, use('seam'), coll))
        pts = [(FX - e, sg * (HW + 0.0005), S.CORNER_SEAM_Z) for e in steps_of(0.0, 0.165, 10)]; add(ribbon('Front joint', pts, (0, sg, 0), 0.007, use('seam'), coll))
        for (y, z), r in zip(S.LAMPS, (S.LAMP_R, S.LAMP_R, S.LAMP_R * 0.92)):
            P.extend(lamp('Headlamp', S.flat_y(sg * y, z), z, r, FX - 0.012, 1, 'head_lens', M, coll, use))
    for (py, pz), (ty, tz) in S.WIPERS:
        a, b = Vector((G + 0.030, py, pz)), Vector((G + 0.018, ty, tz)); n = 14
        for k in range(n):
            add(rod('Wiper arm', 0.009, a + (b - a) * k / n, a + (b - a) * (k + 1) / n, use('chassis'), coll, 8))
        u = (b - a).normalized(); c = a + (b - a) * 0.62 + Vector((-0.006, 0, -0.022))
        for k in range(16):
            add(rod('Wiper blade', 0.009, c + u * (-0.42 + 0.84 * k / 16), c + u * (-0.42 + 0.84 * (k + 1) / 16), use('rubber'), coll, 8))
        add(rod('Wiper post', 0.030, (G - 0.01, py, pz), (G + 0.034, py, pz), use('chassis'), coll, 18))
    # the passengers' rail behind the upper screen
    pts = [(FX - 0.10, y, S.UPPER_RAIL) for y in steps_of(-1.0, 1.0, 30)]
    for a, b in zip(pts, pts[1:]):
        add(rod('Upper rail', 0.016, a, b, use('grab'), coll, 10))
    add(rod('Upper rail', 0.016, (FX - 0.10, 0, 3.24), (FX - 0.10, 0, S.UPPER_RAIL), use('grab'), coll, 10))
    add(rr_prism('Front plate', *S.PLATE, 0.012, FX - 0.018, FX - 0.004, use('plate_front'), coll))
    return P


def back(M, coll, stage):
    use = (lambda k: M['clay']) if stage == 'cuts' else (lambda k: M[k])
    P = []; add = P.append; G = RX + 0.004
    fy = lambda pts: [(S.flat_y(y, z, False), z) for y, z in pts]; fine_line = lambda pts, step=0.05: S.smooth_line(pts, False, step)
    line = lambda pts, w=0.007, x=RX, mat='seam': add(ribbon('Rear joint', [(x - 0.0005, *p) for p in fy(fine_line(pts))], (-1, 0, 0), w, use(mat), coll))
    mirror = lambda half: half + [(-y, z) for y, z in reversed(half) if y > 0]
    line([(-1.035, S.REAR_DOME), (1.035, S.REAR_DOME)], 0.008, G, 'rim_grey')
    line([(-1.115, S.REAR_SEAM), (1.115, S.REAR_SEAM)])
    n = S.REAR_NUMBER; add(rr_ring('Display edge', -n['y'], n['y'], *n['z'], 0.01, 0.006, G - 0.0015, G + 0.01, use('rim_grey'), coll))
    u = S.UPPER_LIGHTS
    for sg in (-1, 1):
        for y, mat in zip(u['y'], ('amber', 'tail')):
            P.extend(lamp('Upper lamp', sg * y, u['z'], u['r'], RX, -1, mat, M, coll, use))
        add(part('Lamp tab', (0.012, 0.09, 0.008), (RX - 0.002, sg * u['y'][0], S.REAR_SEAM - 0.012), use('chassis'), coll))
    y, z = S.REAR_CAMERA; add(rod('Rear camera', 0.042, (RX + 0.01, y, z), (RX - 0.018, y, z), use('chassis'), coll, 24)); add(rod('Rear camera', 0.020, (RX, y, z), (RX - 0.028, y, z), use('mirror_glass'), coll, 20))
    y, z = S.REAR_HANDLE; add(part('Rear handle', (0.020, 0.125, 0.045), (RX, y, z), use('chassis'), coll, 0.008))
    for y, z in S.REAR_BOLTS:
        for sg in ((1, -1) if y else (1,)):
            add(rod('Rear bolt', 0.012, (RX + 0.01, S.flat_y(sg * y, z, False), z), (RX - 0.004, S.flat_y(sg * y, z, False), z), use('alu'), coll, 14))
    # the engine's grille: two sets of slats, the plain strip between them
    gy = lambda z: S.interp([(b, a) for a, b in S.GRILLE[1:-1]], z)
    p0, p1 = S.GRILLE_PLAIN; z0, z1 = S.GRILLE[0][1], S.GRILLE[-1][1]; gx = RX + 0.012
    strips = lambda name, z, h, mat, turn: [add(part(name, (0.034, (y1 - y0) + 0.002, h), (gx, (y0 + y1) / 2, z), use(mat), coll, 0, (0, math.radians(turn), 0))) for y0, y1 in [(a, b) for a, b in zip(steps_of(-gy(z) + 0.012, gy(z) - 0.012, 18), steps_of(-gy(z) + 0.012, gy(z) - 0.012, 18)[1:])]]
    for lo, hi, k in ((p1, z1, 12), (z0, p0, 9)):
        for i in range(k):
            strips('Slat', lo + (hi - lo) * (i + 0.5) / k, 0.014, 'grille_bar', -40)
    bm = bmesh.new(); ys = steps_of(-1.0, 1.0, 36); rows = [[bm.verts.new((RX + 0.004, t * (gy(z) - 0.008), z)) for t in ys] for z in steps_of(p0, p1, 4)]
    for a, b in zip(rows, rows[1:]):
        for i in range(36):
            bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    add(mesh_object('Grille strip', bm, use('skirt'), coll))
    h = S.GRILLE_HINGES
    for y in h['y']:
        for z in h['z']:
            add(part('Grille hinge', (0.016, 0.100, 0.014), (RX, y, z), use('rim_grey'), coll, 0.003))
    line([(-gy(1.785) + .01, 1.785), (gy(1.785) - .01, 1.785)], 0.006, RX + 0.004, 'chassis')
    for sg in (-1, 1):
        line([(sg * y, z) for y, z in S.REAR_CORNER_SEAM]); line([(sg * y, z) for y, z in S.REAR_BUMPER_SEAM], 0.008)
        z = 1.630; pts = [(RX - 0.0005, S.flat_y(sg * y, z, False), z) for y in steps_of(1.140, 1.226, 8)]; add(ribbon('Rear joint', pts, (-1, 0, 0), 0.007, use('seam'), coll))
        pts = [(RX + e, sg * (HW + 0.0005), z) for e in steps_of(0.0, 0.24, 12)]; add(ribbon('Rear joint', pts, (0, sg, 0), 0.007, use('seam'), coll))
        for y, z, mat in S.TAIL_LAMPS:
            P.extend(lamp('Tail lamp', S.flat_y(sg * y, z, False), z, S.TAIL_R, RX + 0.010, -1, mat, M, coll, use))
        y, z, r = S.REAR_REFLECTOR; add(rod('Reflector', r, (RX + 0.012, sg * y, z), (RX + 0.004, sg * y, z), use('tail'), coll, 28))
    lip = fy(fine_line(mirror(S.REAR_LIP), 0.04)); add(strap('Boot lip', [(RX, *p) for p in lip], [(-1, 0, 0)] * len(lip), 0.026, 0.010, use('paint'), coll))
    y, z = S.REAR_CATCH; add(part('Boot catch', (0.030, 0.105, 0.050), (RX, y, z), use('chassis'), coll, 0.008))
    add(rr_prism('Rear plate', *S.REAR_PLATE, 0.012, RX + 0.004, RX + 0.018, use('plate_rear'), coll))
    return P


def chassis(M, coll, stage):
    use = (lambda k: M['clay']) if stage == 'cuts' else (lambda k: M[k])
    P = [rod('Axle', 0.07, (ax, -0.95, S.WHEEL_RADIUS), (ax, 0.95, S.WHEEL_RADIUS), use('chassis'), coll) for ax in S.AXLES]
    P.append(part('Differential', (0.42, 0.42, 0.38), (S.DRIVEN_AXLE_X, -0.25, S.WHEEL_RADIUS), use('chassis'), coll, 0.03))
    for y in (-0.45, 0.45):
        P.append(part('Frame rail', (S.LENGTH - 1.6, 0.10, 0.16), (-0.1, y, 0.34), use('chassis'), coll))
    P.append(part('Fuel tank', (1.1, 0.50, 0.26), (S.X(6.4), -0.80, 0.36), use('chassis'), coll, 0.04))
    P.append(part('Battery box', (0.9, 0.42, 0.24), (S.X(6.3), 0.84, 0.36), use('chassis'), coll, 0.02))
    P.append(part('Sump', (0.80, 1.3, 0.20), (S.X(11.00), 0, 0.46), use('chassis'), coll, 0.05))
    P.append(rod('Exhaust', 0.055, (S.X(10.6), -0.75, 0.42), (S.X(11.80), -0.85, 0.42), use('chassis'), coll))
    return P


# ── inside ──
def interior(M, coll):
    """Two saloons, seen through the glass: the low floor to the driven axle and the podium behind it, seats, the stairs behind the cab, poles, lights"""
    P = []; add = P.append; X = S.X
    ZL, ZH, ZU, ZC = 0.40, 0.74, 2.60, 4.27      # the low floor, the podium, the upper floor, the upper ceiling
    iw = HW - 0.10; back_d = 10.92; step_d = 6.90; clear = S.ARCH_RADIUS + 0.03
    def slab(name, d0, d1, z, h=0.05):
        cuts = [d0] + [v for ax in S.AXLES for v in (S.LENGTH / 2 - ax - clear, S.LENGTH / 2 - ax + clear) if d0 < v < d1] + [d1]
        add(part(name, (d1 - d0, 2 * (HW - 0.72), h), (X((d0 + d1) / 2), 0, z - h / 2), M['floor'], coll))
        for a, b in zip(cuts[::2], cuts[1::2]):
            for side in (1, -1):
                if b - a > 0.02:
                    add(part(name, (b - a, iw - HW + 0.72, h), (X((a + b) / 2), side * (iw + HW - 0.72) / 2, z - h / 2), M['floor'], coll))
    slab('Lower floor', 0.45, step_d, ZL); slab('Podium', step_d, back_d, ZH)
    add(part('Podium step', (0.02, 2 * iw, ZH - ZL), (X(step_d), 0, (ZH + ZL) / 2), M['floor'], coll))
    lay = lambda name, d0, d1, w, z, h, mat: add(part(name, (d1 - d0, w, h), (X((d0 + d1) / 2), 0, z), M[mat], coll))
    lay('Lower ceiling', 0.60, back_d, 2 * iw, ZU - 0.16, 0.05, 'ceiling'); lay('Upper floor', 0.50, 11.55, 2 * iw, ZU - 0.01, 0.02, 'floor'); lay('Upper ceiling', 0.95, 11.35, 1.76, ZC, 0.03, 'ceiling')
    add(part('Engine bulkhead', (0.03, 2 * iw, ZU - ZH), (X(back_d + 0.03), 0, (ZH + ZU) / 2), M['ceiling'], coll))
    for side in (1, -1):
        edge = 0.45
        for a, b in ([(S.LENGTH / 2 - q, S.LENGTH / 2 - p) for p, q in S.NEAR_DOORS] if side > 0 else []) + [(back_d, back_d)]:
            if a - edge > 0.05:
                add(part('Lining', (a - edge, 0.01, 0.20), (X((a + edge) / 2), side * iw, 1.20), M['ceiling'], coll))
            edge = max(edge, b)
        for a, b in [(0.75, 11.35)] if side > 0 or OFF == 'plain' else [(0.75, 1.80), (4.20, 11.35)]:
            add(part('Lining', (b - a, 0.01, 3.25 - ZU), (X((a + b) / 2), side * (iw - 0.02), (3.25 + ZU) / 2), M['ceiling'], coll))
        for z, d0, d1 in ((ZU - 0.19, 1.2, 10.4), (ZC - 0.022, 1.5, 10.9)):
            add(part('Ceiling light', (d1 - d0, 0.08, 0.01), (X((d0 + d1) / 2), side * 0.60, z), M['lamp'], coll))
        add(part('Air duct', (9.9, 0.20, 0.12), (X(6.1), side * 0.98, ZC - 0.09), M['ceiling'], coll, 0.03))
        for ax in S.AXLES:
            add(part('Wheel box', (2 * clear, 0.66, 0.62), (ax, side * (iw - 0.33 + 0.0), 1.10 + 0.0), M['wheelwell'], coll)) if False else add(part('Wheel box', (2 * clear, 0.02, 0.75), (ax, side * (HW - 0.71), 0.75), M['wheelwell'], coll))
            add(part('Wheel box', (2 * clear, 0.62, 0.02), (ax, side * (HW - 0.41), 1.13), M['wheelwell'], coll))

    def seat(d, y, zf, wdt=0.86):
        box_up = zf < 1 and any(abs(X(d) - ax) < clear + 0.20 for ax in S.AXLES); zf = 0.90 if box_up else zf
        add(part('Seat', (0.42, wdt, 0.10), (X(d), y, zf + 0.42), M['seat'], coll, 0.03))
        add(part('Seat back', (0.08, wdt, 0.66), (X(d + 0.22), y, zf + 0.76), M['seat'], coll, 0.03, rot=(0, math.radians(-8), 0)))
        if not box_up:
            add(part('Seat frame', (0.06, 0.06, 0.38), (X(d + 0.05), y, zf + 0.19), M['chassis'], coll))
        add(part('Grab rail', (0.03, wdt - 0.08, 0.03), (X(d + 0.27), y, zf + 1.09), M['alu'], coll, 0.008))
    stair = (2.35, 4.10)
    d = 1.20
    while d < 10.4:      # upstairs: rows down both sides, none over the stairs, a bench at the back
        seat(d, 0.66, ZU)
        if not stair[0] - 0.35 < d < stair[1] + 0.25:
            seat(d, -0.66, ZU)
        d += 0.76
    seat(11.10, 0.0, ZU, 2.0)
    add(part('Cab partition', (0.03, 0.98, 1.70), (X(1.56), -0.66, ZL + 0.85), M['chassis'], coll))
    add(part('Dashboard', (0.30, 1.16, 0.26), (X(0.52), -0.56, 1.14), M['chassis'], coll, 0.05))
    add(part('Dashboard', (0.22, 1.00, 0.20), (X(0.50), 0.55, 1.02), M['chassis'], coll, 0.05))
    add(part('Driver seat', (0.45, 0.50, 0.10), (X(1.16), -0.66, 1.02), M['seat'], coll, 0.03)); add(part('Driver seat', (0.30, 0.34, 0.60), (X(1.16), -0.66, 0.70), M['chassis'], coll, 0.03))
    add(part('Driver seat back', (0.08, 0.50, 0.72), (X(1.40), -0.66, 1.42), M['seat'], coll, 0.03, rot=(0, math.radians(-10), 0)))
    bpy.ops.mesh.primitive_torus_add(major_radius=0.23, minor_radius=0.018, location=(X(0.76), -0.66, 1.34), rotation=(0, math.radians(-30), 0))
    o = bpy.context.object; o.name = 'Steering wheel'; o.data.materials.append(M['chassis']); link_only(o, coll); add(o)
    add(rod('Steering column', 0.03, (X(0.76), -0.66, 1.34), (X(0.60), -0.66, 1.02), M['chassis'], coll))
    add(part('Fare box', (0.26, 0.28, 0.95), (X(1.10), 0.02, ZL + 0.48), M['chassis'], coll, 0.02))
    for d in (2.45, 3.25):
        seat(d, 0.68, ZL, 0.82)
    d = 5.95
    while d < 10.2:
        z = ZL if d < step_d - 0.2 else ZH
        seat(d, 0.68, z, 0.82); seat(d, -0.68, z, 0.82); d += 0.78
    seat(10.60, 0.0, ZH, 2.0)
    # the stairs behind the cab, up from the back towards the front under the slant, the lower ones in the photographs' dark case
    n = 8; run, rise = (stair[1] - stair[0]) / n, (ZU - ZL) / n
    for i in range(n):
        top = ZL + (i + 1) * rise; d = stair[1] - (i + 0.5) * run
        add(part('Stair', (run + 0.03, 0.62, 0.04), (X(d), -(iw - 0.32), top - 0.02), M['floor'], coll)); add(part('Stair', (0.02, 0.62, rise), (X(d + run / 2), -(iw - 0.32), top - rise / 2), M['chassis'], coll))
    add(part('Stair case', (stair[1] - stair[0] + 0.3, 0.02, ZU - ZL - 0.2), (X(sum(stair) / 2), -(iw - 0.66), (ZL + ZU) / 2), M['chassis'], coll))
    add(part('Stair screen', (stair[1] - stair[0], 0.02, 0.95), (X(sum(stair) / 2), -(iw - 0.66), ZU + 0.475), M['chassis'], coll))
    if OFF == 'kmb':      # the stairs' glass is near black: a dark lining close behind it
        bm = bmesh.new(); bm.faces.new([bm.verts.new((X(d), -(HW - 0.050), z)) for d, z in S.SIDES['kmb']['bands'][1]]); add(mesh_object('Stair lining', bm, M['chassis'], coll))
    for d in (1.85, 4.20, 5.62, 7.3, 8.8, 10.0):
        add(rod('Pole', 0.018, (X(d), 0.26, ZL if d < step_d else ZH), (X(d), 0.26, ZU - 0.18), M['grab'], coll))
    for d in (1.55, 3.1, 4.6, 6.1, 7.6, 9.1, 10.6):
        add(rod('Pole', 0.018, (X(d), 0.22, ZU), (X(d), 0.22, ZC), M['grab'], coll))
    for side in (1, -1):
        add(rod('Ceiling rail', 0.014, (X(1.8), side * 0.30, ZU - 0.30), (X(10.4), side * 0.30, ZU - 0.30), M['grab'], coll))
        for band, ps, z0, z1 in (('Pillar', S.NEAR_PILLARS[NEAR] if side > 0 else S.OFF_PILLARS if OFF == 'plain' else [4.300] + S.KMB_PILLARS, *S.Z_UPPER), ('Pillar', [S.NEAR_SEAM[NEAR], 6.950, 8.460, 9.900] if side > 0 else [6.050, 7.290, 8.752] if OFF == 'plain' else S.KMB_PILLARS[:4], *S.Z_LOWER)):
            for d in ps:      # the body's pillars behind the glass, aluminium grey
                add(part(band, (0.070, 0.045, z1 - z0), (X(d), side * (S.side_half_width((z0 + z1) / 2) - 0.045), (z0 + z1) / 2), M['rim_grey'], coll, 0, (side * math.atan((S.side_half_width(z0) - S.side_half_width(z1)) / (z1 - z0)), 0, 0)))
    return P


# ── step 4: the ends pushed to shape; smooth normals ──
def shape_ends(objs):
    """every point through the spec's shape(): the plan corners, the ends' profiles, the bow across them"""
    for o in objs:
        if o.name.startswith('E500 body'):
            # the glass and the other cut floors are single big faces: a cut every few centimetres, up and down and across both ends
            bm = bmesh.new(); bm.from_mesh(o.data)
            inner = lambda f: abs(f.normal.x) > 0.5 and f.calc_area() > 0.0015 and abs(f.calc_center_median().x) > FX - 0.2 and min(abs(abs(v.co.x) - FX) for v in f.verts) > 0.001
            planes = [((0, sg * y + 0.0013, 0), (0, 1, 0)) for y in [0.08 * i for i in range(12)] + [0.96 + 0.035 * i for i in range(9)] for sg in ((1, -1) if y else (1,))]
            zs = [0.36 + 0.06 * i for i in range(48)] + [3.24 + 0.05 * i for i in range(13)] + [3.89 + 0.022 * i for i in range(23)]
            planes += [((0, 0, z + 0.0013), (0, 0, 1)) for z in zs]
            for co, no in planes:
                fs = [f for f in bm.faces if inner(f)]
                geom = list({v for f in fs for v in f.verts}) + list({e for f in fs for e in f.edges}) + fs
                bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-5, plane_co=co, plane_no=no)
            bm.to_mesh(o.data); bm.free()
        mw = o.matrix_world; inv = mw.inverted()
        for v in o.data.vertices:
            v.co = inv @ Vector(S.shape(*(mw @ v.co)))
        o.data.update()


# ── the liveries ──
def paint_regions(objs):
    """The livery (e500_liveries.py) over the finished shape: the painted faces are cut along each region's outline, then coloured by where they lie."""
    flat = {'top': lambda v: (LENGTH_HALF - v.x, v.y), 'front': lambda v: (v.y, v.z), 'rear': lambda v: (v.y, v.z)}
    for ink, face, pts, opt in LV.get('regions', []):
        to2 = flat.get(face, lambda v: (LENGTH_HALF - v.x, v.z)); d0, d1 = opt.get('d', {'front': (-1.0, 1.2), 'rear': (10.8, 13.0)}.get(face, (-1.0, 13.0)))
        side = {'near': 1, 'off': -1}.get(face, 0); us, vs = [p[0] for p in pts], [p[1] for p in pts]; edges = list(zip(pts, pts[1:] + pts[:1]))

        def within(u, v):
            n = False
            for (a, b), (c, d) in edges:
                if (b > v) != (d > v) and u < a + (v - b) * (c - a) / (d - b):
                    n = not n
            return n
        for o in objs:
            mats = [m.name if m else '' for m in o.data.materials]; key = 'Paint body' if ink == 'body' else 'Paint ' + ink
            if key not in mats:
                o.data.materials.append(bpy.data.materials[key]); mats.append(key)
            wet = {i for i, m in enumerate(mats) if m.startswith('Paint ') or m in opt.get('over', ())}; to = mats.index(key)
            bm = bmesh.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table()

            def reached(f):
                if f.material_index not in wet:
                    return False
                q = [to2(v.co) for v in f.verts]; ds = [LENGTH_HALF - v.co.x for v in f.verts]
                if max(ds) < d0 or min(ds) > d1 or max(a for a, _ in q) < min(us) or min(a for a, _ in q) > max(us) or max(b for _, b in q) < min(vs) or min(b for _, b in q) > max(vs):
                    return False
                if face == 'top' and min(b.co.z for b in f.verts) < 4.18:
                    return False
                return not side or max(v.co.y * side for v in f.verts) > 0
            pool = {f for f in bm.faces if reached(f)}

            def split(co, no, hit):
                """one plane through some of the faces; what comes of them goes back in the pool"""
                if not hit:
                    return
                geom = list({v for f in hit for v in f.verts}) + list({e for f in hit for e in f.edges}) + hit; pool.difference_update(hit)
                got = bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-5, plane_co=co, plane_no=no)
                pool.update(g for g in got['geom'] if isinstance(g, bmesh.types.BMFace) and g.is_valid and g.material_index in wet)

            def across(f, co, no):
                s = [(v.co - co).dot(no) for v in f.verts]; return min(s) < -1e-4 and max(s) > 1e-4
            for d in (d0, d1):
                co, no = Vector((LENGTH_HALF - d, 0, 0)), Vector((1, 0, 0)); split(co, no, [f for f in pool if across(f, co, no)])
            if side:      # a face over the roof's middle
                co, no = Vector((0, 0, 0)), Vector((0, 1, 0)); split(co, no, [f for f in pool if across(f, co, no)])
            for (a, b), (c, d) in edges:
                if math.hypot(c - a, d - b) < 1e-6:
                    continue
                co, no = (Vector((LENGTH_HALF - a, b, 0)), Vector((d - b, c - a, 0))) if face == 'top' else (Vector((0, a, b)), Vector((0, d - b, a - c))) if face in flat else (Vector((LENGTH_HALF - a, 0, b)), Vector((d - b, 0, c - a)))
                no.normalize(); lo_u, hi_u, lo_v, hi_v = min(a, c) - 1e-4, max(a, c) + 1e-4, min(b, d) - 1e-4, max(b, d) + 1e-4; hit = []
                for f in pool:
                    q = [to2(v.co) for v in f.verts]
                    if max(p[0] for p in q) > lo_u and min(p[0] for p in q) < hi_u and max(p[1] for p in q) > lo_v and min(p[1] for p in q) < hi_v and across(f, co, no):
                        hit.append(f)
                split(co, no, hit)
            for f in pool:
                m = f.calc_center_median(); d = LENGTH_HALF - m.x
                if d0 <= d <= d1 and (not side or m.y * side > 0) and within(*to2(m)):
                    f.material_index = to
            bm.to_mesh(o.data); bm.free()
    if LV.get('regions'):      # no paint underneath
        for o in objs:
            if o.name.startswith('E500 body'):
                black = MAT_ORDER.index('wheelwell')
                for f in o.data.polygons:
                    if f.normal.z < -0.9 and f.center.z < 0.60 and abs(f.center.y) < HW - 0.02 and f.material_index in [0, 1, 2] + [MAT_ORDER.index(k) for k in INKS]:
                        f.material_index = black


# ── the lettering ──
def decal_material(name, path, solid):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; p = nt.nodes['Principled BSDF']
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(path)
    nt.links.new(t.outputs['Color'], p.inputs['Base Color']); p.inputs['Roughness'].default_value = 0.35
    if solid:      # the displays: lit
        nt.links.new(t.outputs['Color'], p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = 0.60
    else:
        nt.links.new(t.outputs['Alpha'], p.inputs['Alpha']); m.surface_render_method = 'BLENDED'
    return m


def lettering(coll, skin):
    """the marks (e500_marks.pieces) as flat pieces just off the finished skin, each with its own picture"""
    if LIVERY not in BUSES:
        return []
    import e500_marks as G
    tex = os.path.join(OUT, 'textures'); os.makedirs(tex, exist_ok=True); objs = []
    bpy.context.view_layer.update(); tree = BVHTree.FromObject(skin, bpy.context.evaluated_depsgraph_get())
    for name, image, face, a, z, off, lit, fixed in G.pieces(LIVERY):
        path = os.path.join(tex, name + '.png'); image.save(path)
        bm = bmesh.new(); uv = bm.loops.layers.uv.new(); nu, nv = max(1, round(abs(a[1] - a[0]) / 0.05)), max(1, round(abs(z[1] - z[0]) / 0.04))

        def put(i, j):
            t, h = a[0] + (a[1] - a[0]) * i / nu, z[0] + (z[1] - z[0]) * j / nv
            if face == 'top':
                return S.X(t), h, S.roof_z(h) + off
            if face in ('near', 'off'):
                side = 1 if face == 'near' else -1; return S.X(t), side * (S.side_half_width(h) + off), h
            x, out = (S.shape(RX, t, h)[0], -1) if face == 'rear' else (S.shape(FX, t, h)[0], 1)
            if not fixed:      # onto the skin itself, down in the boxes
                u, v = (0.9 * t + 0.1 * (a[0] + a[1]) / 2, 0.8 * h + 0.2 * (z[0] + z[1]) / 2) if lit else (t, h)
                hit, nrm = tree.ray_cast(Vector((x + out * 0.5, u, v)), Vector((-out, 0, 0)), 0.8)[:2]
                if hit and lit:
                    x = hit.x
                elif hit:
                    return tuple(hit + (nrm if nrm.x * out > 0 else -nrm) * off)
            return x + out * off, t, h
        vs = [[bm.verts.new(put(i, j)) for j in range(nv + 1)] for i in range(nu + 1)]
        for i in range(nu):
            for j in range(nv):
                f = bm.faces.new((vs[i][j], vs[i + 1][j], vs[i + 1][j + 1], vs[i][j + 1]))
                for loop, (p, q) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))):
                    loop[uv].uv = (p / nu, q / nv)
        objs.append(mesh_object('Lettering ' + name, bm, decal_material('Lettering ' + name, path, lit), coll))
    return objs


def finish_surfaces(objs):
    for o in objs:
        if o.type != 'MESH':
            continue
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(35), keep_sharp_edges=True)
        if o.name.startswith('E500 body'):   # flat glass: smooth normals across a big pane shade it in an X; the curved screens keep theirs
            for poly in o.data.polygons:
                if poly.material_index in (MAT_ORDER.index('glass'), MAT_ORDER.index('skirt'), MAT_ORDER.index('dest'), MAT_ORDER.index('gloss')) and abs(poly.normal.y) > 0.9:
                    poly.use_smooth = False
        wn = o.modifiers.new('Weighted normals', 'WEIGHTED_NORMAL')
        wn.keep_sharp = True


# ── UVs, renders ──
def unwrap(objs):
    done = set()
    for o in objs:
        if o.type != 'MESH' or o.data.name in done or o.name.startswith('Lettering'):      # the lettering has its own
            continue
        done.add(o.data.name)
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.01)
        bpy.ops.object.mode_set(mode='OBJECT')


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


# ── all of it ──
def assemble(M, coll, stage):
    """the bus at one stage: (its skin, the rest joined, the wheels)"""
    body = body_mesh(M, stage); link_only(body, coll); end_cuts(body, M, stage)
    ends = join(front(M, coll, stage) + back(M, coll, stage), 'E500 ends', coll)
    shape_ends([body, ends]); side_cuts(body, M, stage)
    wheels = place_wheels(make_wheel(M, coll, stage), make_wheel(M, coll, stage, True), coll)
    sides = details(M, coll, stage) + trims(M, coll, stage) + mirrors(M, coll, stage) + chassis(M, coll, stage)
    if stage == 'cuts':      # flat: no bevels yet
        for o in sides:
            for mod in list(o.modifiers):
                o.modifiers.remove(mod)
    sides = join(sides, 'E500 sides', coll)
    if stage == 'final':
        paint_regions([body, ends, sides])
    det = [ends, sides] + ([join(interior(M, coll), 'E500 interior', coll)] + lettering(coll, body) if stage == 'final' else [])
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
    M['head_lens'] = material('Lamp glass', (0.55, 0.57, 0.57), rough=0.08, coat=1.0)
    M['tail'] = material('Tail glass', (0.42, 0.012, 0.012), rough=0.12, coat=1.0)
    M['amber'] = material('Amber glass', (0.62, 0.17, 0.01), rough=0.12, coat=1.0)
    M['rim'] = material('Rim', (0.62, 0.63, 0.65), rough=0.32, metal=0.9); M['hub'] = material('Wheel dish', (0.42, 0.43, 0.44), rough=0.4, metal=0.6); M['hub_cap'] = material('Hub cover', (0.16, 0.165, 0.17), rough=0.45, metal=0.4)
    add_ground(M)
    add_lights()
    stats = {}
    hero = camera('Cam hero', (FX + 7.5, 9.0, 3.4), (0.4, 0, 1.9), lens=36)
    rear34 = camera('Cam rear', (RX - 7.0, -8.0, 3.2), (-0.4, 0, 1.9), lens=36)
    if not SHAPE_ONLY and LIVERY == 'grey':
        steps(M, hero)
    fc = collection('5 E500')
    skins, det, wheels = assemble(M, fc, 'final')
    finish_surfaces(skins + det + wheels[:2])
    bus = [*skins, *det, *wheels]
    stats['final'] = report(bus)
    if not SHAPE_ONLY:
        unwrap(skins + det + wheels[:2])
        render(hero, os.path.join(OUT, 'step5_final_front34.png'))
        render(rear34, os.path.join(OUT, 'final_rear34.png'))
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'e500.blend'))
    if SHAPE_ONLY:
        print('STATS', json.dumps(stats), flush=True)
        return
    # the .blend keeps every step; the .glb the finished bus alone, at true scale
    bpy.ops.object.select_all(action='DESELECT')
    for o in bus:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, f'e500_{LIVERY}.glb'), use_selection=True, export_apply=True, export_format='GLB')
    stats['files'] = {f: os.path.getsize(os.path.join(OUT, f)) for f in ('e500.blend', f'e500_{LIVERY}.glb')}
    json.dump(stats, open(os.path.join(OUT, 'stats.json'), 'w'), indent=1)
    print('STATS', json.dumps(stats), flush=True)


main()
