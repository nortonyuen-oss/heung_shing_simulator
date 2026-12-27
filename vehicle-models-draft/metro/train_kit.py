"""Tools for the metro cars built on Norton's own models (mtr-a01/, kcr-e44/).

A car keeps his body (doors, windows, saloon, bogies, roof), and gets a new cab front. The solid shapes (box, rod,
disc, tube, textmesh ...) and materials are his, from mtr-a01/source/model.py: s metres back from the nose, y left, z up
from the rail. A front is a sheet, a formula s = X(y, z); everything on it is an outline drawn in (y, z) with shapely,
cut up small and laid on the sheet, so windows, colours and lamps follow its curve and meet without gaps.

  python <car>/build_<car>.py [--livery grey] [--only front,...] [--no-render] [--samples 40]
"""
import math
import os
import sys
from pathlib import Path

import bpy
import shapely as sh
from shapely.geometry import LineString, Point, Polygon, box as rect
from mathutils import Matrix, Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / 'kit'))
import vehicle_kit as K                                                    # noqa: E402  (the lights and the pictures)

A = sys.argv[1:]
arg = lambda n, d: type(d)(A[A.index(n) + 1]) if n in A else d


def tools():
    """The names of his model.py: materials, solids, the A01's tables. (Its first part only: nothing is built.)"""
    src = HERE / 'mtr-a01/source/model.py'
    text = src.read_text().split('# Cab corner cheek and front fascia')[0]
    ns, cwd = {'__file__': str(src), '__name__': 'a01'}, os.getcwd()
    exec(compile(text, str(src), 'exec'), ns)
    os.chdir(cwd)
    return ns


def load_car(glb, drop=()):
    """His car, without the parts whose names start with one of `drop`; its materials those of tools()."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(glb))
    new = [o for o in bpy.data.objects if o not in before]
    root = next(o for o in new if o.parent is None)
    for o in new:
        if o.type != 'MESH':
            continue
        for s in o.material_slots:
            base = s.material.name.rsplit('.', 1)[0] if s.material.name[-4:-3] == '.' else s.material.name
            if base in bpy.data.materials:
                s.material = bpy.data.materials[base]
    for o in new:
        if o.name.startswith(tuple(drop)) and o is not root:
            bpy.data.objects.remove(o, do_unlink=True)
    return root


def repaint(names, mat, x0, x1, z0, z1, over=('Enamel  |  warm white',)):
    """A colour on the car's sides between two heights and two places along it (metres from its middle): the panels
    are cut along the edges, and what was painted in one of `over` is painted `mat`."""
    import bmesh
    for ob in [o for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith(tuple(names))]:
        slots = [s.material.name for s in ob.material_slots]
        old = {i for i, n in enumerate(slots) if n in over}
        at = ob.location
        ys = [v.co.x + at.x for v in ob.data.vertices]
        if not old or min(ys) > x1 or max(ys) < x0:
            continue
        if mat not in slots:
            ob.data.materials.append(bpy.data.materials[mat])
            slots.append(mat)
        k = slots.index(mat)
        bm = bmesh.new()
        bm.from_mesh(ob.data)
        for co, no in (((x0, 0, 0), (1, 0, 0)), ((x1, 0, 0), (1, 0, 0)), ((0, 0, z0), (0, 0, 1)), ((0, 0, z1), (0, 0, 1))):
            faces = [f for f in bm.faces if f.material_index in old]
            geom = list({e for f in faces for e in f.edges}) + list({v for f in faces for v in f.verts}) + faces
            bmesh.ops.bisect_plane(bm, geom=geom, plane_co=Vector(co) - at, plane_no=no, dist=1e-5)
        for f in bm.faces:
            c = f.calc_center_median() + at
            if f.material_index in old and x0 < c.x < x1 and z0 < c.z < z1:
                f.material_index = k
        bm.to_mesh(ob.data)
        bm.free()


def door_centres():
    """The passenger doorways' places along the car, front to back, from his doors' nodes."""
    at = {}
    for o in bpy.data.objects:
        if o.name.startswith('Door_L_'):
            at.setdefault(o.name.split('_')[2], []).append(o.location.x)
    return sorted((sum(v) / len(v) for v in at.values()), reverse=True)


def tint_material(name, hexa, metal=None, rough=None):
    p = bpy.data.materials[name].node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = tuple((int(hexa[i:i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4)) + (1,)
    if metal is not None:
        p.inputs['Metallic'].default_value = metal
    if rough is not None:
        p.inputs['Roughness'].default_value = rough


def pull_back(name, where, by):
    """Move the points of a part back `by` metres where where(s-from-the-middle x, y, z) says so."""
    ob = bpy.data.objects[name]
    for v in ob.data.vertices:
        p = v.co + ob.location
        if where(*p):
            v.co.x -= by


def finish(ns, root, L):
    """What was drawn with the tools -> meshes on the car (his model.py's own last step)."""
    for name, (v, f, a, mm) in ns['meshdata'].items():
        me = bpy.data.meshes.new(name)
        me.from_pydata(v, [], f)
        for m in mm:
            me.materials.append(ns['mats'][m])
        me.polygons.foreach_set('material_index', [i for i, s in a])
        me.polygons.foreach_set('use_smooth', [s for i, s in a])
        me.validate()
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        ob.parent = root


def rounded(x0, z0, x1, z1, r):
    return rect(x0, z0, x1, z1).buffer(-r, join_style='mitre').buffer(r, quad_segs=8)


def skin(ns, m, shape, X, d=0.0, step=0.07):
    """An outline (y, z) laid on the sheet s = X(y, z), d proud of it."""
    shape = shape.simplify(0.0005)
    if shape.is_empty:
        return
    y0, z0, y1, z1 = shape.bounds
    vs, fs, seen = [], [], {}

    def at(p):
        key = (round(p[0], 5), round(p[1], 5))
        if key not in seen:
            seen[key] = len(vs)
            vs.append((X(*key) - d, *key))
        return seen[key]
    j0, j1 = math.floor(y0 / step), math.ceil(y1 / step)
    for i in range(math.floor(z0 / step), math.ceil(z1 / step)):
        row = shape.intersection(rect(y0 - 1, i * step, y1 + 1, (i + 1) * step))
        if row.is_empty:
            continue
        for j in range(j0, j1):
            cell = row.intersection(rect(j * step, i * step, (j + 1) * step, (i + 1) * step))
            for part in whole(cell):
                if part.area < 1e-8:
                    continue
                for t in sh.get_parts(sh.constrained_delaunay_triangles(part)):
                    q = list(sh.geometry.polygon.orient(t, -1).exterior.coords)[:3]
                    f = tuple(at(p) for p in q)
                    if len(set(f)) == 3:
                        fs.append(f)          # (his add() turns every face round and mirrors s: these face forward)
    ns['add'](m, vs, fs, True)


def edge_round(ns, m, outline, X, r, back, n=7, clip=None, near=None, rows_near=0):
    """From the front sheet's edge round to the sides: `outline` (y, z) is the body's section, r the radius, `back`
    the s where the body begins. clip(y, z): leave out the points where it says so; m may be a function of (y, z). near(y, z): the
    material of the first `rows_near` rows instead, those next to the front sheet."""
    line = sh.geometry.polygon.orient(outline, 1).exterior
    N = round(line.length / 0.03)
    pts = [line.interpolate(i / N, normalized=True).coords[0] for i in range(N)]       # evenly along it: no kinks
    normals = []
    for i in range(N):
        a, b = pts[i - 2], pts[(i + 2) % N]
        t = Vector((b[0] - a[0], b[1] - a[1])).normalized()
        normals.append((t.y, -t.x))
    rows = []
    for k in range(n + 1):
        a = math.pi / 2 * k / n
        row = []
        for (y, z), (ny, nz) in zip(pts, normals):
            g = r * (1 - math.sin(a))
            p = (y - ny * g, z - nz * g)
            inner = (y - ny * r, z - nz * r)
            row.append((min(back, X(*inner) + r * (1 - math.cos(a))), *p))
        rows.append(row)
    rows.append([(back, y, z) for y, z in pts])
    vs = [p for row in rows for p in row]
    fs = {}
    pick = m if callable(m) else lambda y, z: m
    for k in range(len(rows) - 1):
        for i in range(N):
            j = (i + 1) % N
            if clip and (clip(*pts[i]) or clip(*pts[j])):
                continue
            mid = ((pts[i][0] + pts[j][0]) / 2, (pts[i][1] + pts[j][1]) / 2)
            fs.setdefault((near if near and k < rows_near else pick)(*mid), []).append((k * N + i, k * N + j, (k + 1) * N + j, (k + 1) * N + i))
    for mat, faces in fs.items():
        ns['add'](mat, vs, faces, True)
    return Polygon([(y - ny * r, z - nz * r) for (y, z), (ny, nz) in zip(pts, normals)]).buffer(0)


def roundel(cy, cz, h):
    """The MTR mark, h metres tall: two bows back to back on an upright, as his A01's."""
    k = h / 0.274
    out = [LineString([(cy, cz - 0.137 * k), (cy, cz + 0.137 * k)])]
    for q in (-1, 1):
        out.append(LineString([(cy + 0.099 * k * math.cos(a), cz + q * k * (0.137 - 0.099 * math.sin(a))) for a in [math.pi * i / 22 for i in range(23)]]))
    return sh.unary_union([s.buffer(0.017 * k, cap_style='flat') for s in out])


GREYS = {'body': 0.50, 'mask': 0.075, 'dark': 0.05, 'glass': 0.02}


def grey_model(masks=(), tones=None):
    """灰模: every paint a grey, the glass dark; `masks`: materials to keep dark; `tones`: {material: its grey}."""
    for m in bpy.data.materials:
        p = m.node_tree.nodes.get('Principled BSDF') if m.use_nodes else None
        if not p:
            continue
        c = p.inputs['Base Color'].default_value
        lum = 0.21 * c[0] + 0.72 * c[1] + 0.07 * c[2]
        if m.name.startswith('Glass'):
            g = GREYS['glass']
            p.inputs['Alpha'].default_value = 0.72
        elif m.name in masks:
            g = GREYS['mask']
        elif m.name in (tones or {}):
            g = tones[m.name]
        elif m.name.startswith(('Enamel', 'Cab', 'Porcelain', 'Paint')):
            g = GREYS['body']
        elif 'indicator' in m.name:
            g = 0.6
        elif m.name.startswith('Lens'):
            g = 0.75 if 'projector' in m.name else 0.22
        else:
            g = min(0.5, max(0.03, lum))
        p.inputs['Base Color'].default_value = (g, g, g, 1)
        p.inputs['Metallic'].default_value = min(0.3, p.inputs['Metallic'].default_value)
        p.inputs['Emission Strength'].default_value = 0


def whole(shape):
    """every polygon of a shape, however it is nested."""
    if shape.geom_type == 'Polygon':
        return [shape]
    return [q for g in getattr(shape, 'geoms', ()) for q in whole(g)]


def views(L, H):
    mid, t = (0, 0, H * 0.5), (0, 0, H * 0.30)
    a = L * 1.10
    far = L * 2.85
    v = {'nearside': ((0, 1, 0), a, mid, (2000, 380)), 'offside': ((0, -1, 0), a, mid, (2000, 380)), 'top': ((0, 0, 1), a, (0, 0, 1), (2000, 330)),
         'front': ((1, 0, 0), 4.6, mid, (800, 800)), 'rear': ((-1, 0, 0), 4.6, mid, (800, 800)),
         'cab': ((1, 0.62, 0.22), 9.0, (L / 2 - 1.3, 0, H * 0.5), (1000, 1000), 50),
         'a_front_near': ((1, 0.75, 0.38), far, t, (1600, 672), 82), 'a_front_off': ((1, -0.75, 0.38), far, t, (1600, 672), 82),
         'a_rear_near': ((-1, 0.75, 0.38), far, t, (1600, 672), 82), 'a_rear_off': ((-1, -0.75, 0.38), far, t, (1600, 672), 82)}
    return v


def output(folder, name, livery, L, H):
    """The .blend and .glb, then the pictures."""
    out = Path(folder) / 'out' / livery
    out.mkdir(parents=True, exist_ok=True)
    if '--no-save' not in A:
        bpy.context.preferences.filepaths.save_version = 0      # (no .blend1 beside it)
        bpy.ops.wm.save_as_mainfile(filepath=str(out / f'{name}.blend'), compress=True)
        bpy.ops.export_scene.gltf(filepath=str(out / f'{name}.glb'), export_format='GLB', export_yup=True, export_extras=True, export_texcoords=False)
    if '--no-render' in A:
        return
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.samples, sc.cycles.use_denoising = arg('--samples', 32), True
    sc.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('Sky')
    sc.world, w.use_nodes = w, True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0.90, 0.93, 0.97, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = 0.42
    K.stage(L, K.material('Ground', (0.62, 0.63, 0.65), rough=0.9))
    only = [x for x in arg('--only', '').split(',') if x]
    pics = Path(arg('--pics', str(out)))
    pics.mkdir(parents=True, exist_ok=True)
    for n, v in views(L, H).items():
        if not only or n in only:
            K.shoot(str(pics / f'{n}.png'), *v)
