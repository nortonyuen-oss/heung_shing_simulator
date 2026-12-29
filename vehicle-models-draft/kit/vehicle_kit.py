"""Shared tools for the small road vehicles' 3D models (taxis, minibuses, cars, vans, lorries).

Axes as the buses': X along the vehicle, front at +X; Y the nearside (left) at +; Z up; metres, true to scale.

A body is one or more Surf: a smooth sheet made from a formula. Everything on it (glass, lamps, seams, mouldings) is
cut out of, or laid on, that same sheet, so it follows the curve exactly:
  split()  - cuts a convex outline into the sheet, seen along an axis, and gives the faces inside it;
  patch()  - a copy of the sheet inside an outline, moved out by `lift`;
  ribbon() - a strip of a given width and height along a line drawn on the sheet;
  sweep()  - a section run along a line in space (bumpers, gutters).
"""
import math
import os

import bpy  # first: bmesh and mathutils come with it
import bmesh
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

AXES = {'side': (0, 2, 1), 'end': (1, 2, 0), 'top': (0, 1, 2)}      # drawn across, drawn up, looked along


# ── scene ──
def reset_scene(samples=48):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.unit_settings.system = 'METRIC'
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('Sky')
    sc.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes['Background']
    bg.inputs['Color'].default_value = (0.90, 0.93, 0.97, 1)
    bg.inputs['Strength'].default_value = 0.42
    return sc


def material(name, color, rough=0.5, metal=0.0, coat=0.0, alpha=1.0, emit=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (*color, 1)
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    p.inputs['Coat Weight'].default_value = coat
    p.inputs['Coat Roughness'].default_value = 0.06
    if emit:
        p.inputs['Emission Color'].default_value = (*color, 1)
        p.inputs['Emission Strength'].default_value = emit
    if alpha < 1:
        p.inputs['Alpha'].default_value = alpha
        m.surface_render_method = 'BLENDED'
    m.diffuse_color = (*color, alpha)
    return m


# ── outlines ──
def rounded(points, radius, steps=5):
    """a convex outline with its corners rounded; radius: one number or one a corner."""
    n, out = len(points), []
    rs = radius if isinstance(radius, (list, tuple)) else [radius] * n
    for i, p in enumerate(points):
        p, a, b, r = Vector(p), Vector(points[i - 1]), Vector(points[(i + 1) % n]), rs[i]
        if r <= 0:
            out.append(tuple(p)); continue
        u, v = (a - p), (b - p)
        half = u.angle(v) / 2
        d = min(r / math.tan(half), u.length * 0.49, v.length * 0.49)
        r = d * math.tan(half)
        c = p + (u.normalized() + v.normalized()).normalized() * (r / math.sin(half))
        s, e = p + u.normalized() * d - c, p + v.normalized() * d - c
        turn = s.angle_signed(e)
        for k in range(steps + 1):
            out.append(tuple(c + Matrix.Rotation(-turn * k / steps, 2) @ s))
    return out


def grown(points, d):
    """a convex outline moved out by d."""
    n = len(points)
    area = sum(points[i - 1][0] * points[i][1] - points[i][0] * points[i - 1][1] for i in range(n))
    sgn = 1 if area > 0 else -1
    out = []
    for i in range(n):
        p, a, b = Vector(points[i]), Vector(points[i - 1]), Vector(points[(i + 1) % n])
        e1, e2 = (p - a), (b - p)
        if e1.length < 1e-7 or e2.length < 1e-7:
            continue
        n1 = Vector((e1.y, -e1.x)).normalized() * sgn
        n2 = Vector((e2.y, -e2.x)).normalized() * sgn
        m = (n1 + n2)
        out.append(tuple(p + m * (d / max(1e-6, (1 + n1.dot(n2))))))
    return out


def box(x0, z0, x1, z1, r=0.0):
    pts = [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]
    return rounded(pts, r) if r else pts


def smooth_line(points, step=0.03):
    """a Catmull-Rom curve through the points, sampled about every `step`."""
    P = [Vector(p) for p in points]
    P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]
    out = []
    for i in range(1, len(P) - 2):
        n = max(1, round((P[i + 1] - P[i]).length / step))
        for k in range(n):
            t = k / n
            out.append(tuple(0.5 * ((2 * P[i]) + (P[i + 1] - P[i - 1]) * t + (2 * P[i - 1] - 5 * P[i] + 4 * P[i + 1] - P[i + 2]) * t * t
                                    + (3 * P[i] - P[i - 1] - 3 * P[i + 1] + P[i + 2]) * t ** 3)))
    out.append(tuple(P[-2]))
    return out


def dense(points, step=0.03, closed=False):
    out, pts = [], list(points) + ([points[0]] if closed else [])
    for a, b in zip(pts, pts[1:]):
        a, b = Vector(a), Vector(b)
        n = max(1, math.ceil((b - a).length / step))
        out += [tuple(a.lerp(b, k / n)) for k in range(n)]
    if not closed:
        out.append(tuple(pts[-1]))
    return out


def curve(table):
    """a smooth function through (x, value) points."""
    xs = [p[0] for p in table]
    ys = [p[1] for p in table]
    n = len(xs)
    d = [(ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]) for i in range(n - 1)]
    m = [d[0]] + [0 if d[i - 1] * d[i] <= 0 else 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]) for i in range(1, n - 1)] + [d[-1]]

    def f(x):
        if x <= xs[0]: return ys[0]
        if x >= xs[-1]: return ys[-1]
        i = next(k for k in range(n - 1) if x <= xs[k + 1])
        h = xs[i + 1] - xs[i]
        t = (x - xs[i]) / h
        return ((1 + 2 * t) * (1 - t) ** 2 * ys[i] + t * (1 - t) ** 2 * h * m[i] + t * t * (3 - 2 * t) * ys[i + 1] + t * t * (t - 1) * h * m[i + 1])
    return f


# ── the plan outline: front centre -> nearside -> rear centre ──
def plan(front, rear, half, r_front, r_rear, bow_front=0.0, bow_rear=0.0, step=0.04, corner=9, across=8):
    """half: a function of x (the half width). The front end bows out by bow_front at the middle.
    Always the same number of points for the same `corner`, `across` and side count, so outlines can be lofted."""
    n_side = plan.sides
    pts = []
    hf, hr = half(front - r_front), half(rear + r_rear)
    for k in range(across):
        y = (hf - r_front) * k / across
        pts.append((front + bow_front * (1 - (y / hf) ** 2) - bow_front * (1 - ((hf - r_front) / hf) ** 2), y))
    for k in range(corner):
        a = math.pi / 2 * k / corner
        pts.append((front - r_front + r_front * math.cos(a), hf - r_front + r_front * math.sin(a)))
    x0, x1 = front - r_front, rear + r_rear
    for k in range(n_side):
        x = x0 + (x1 - x0) * k / n_side
        pts.append((x, half(x)))
    for k in range(corner):
        a = math.pi / 2 * k / corner
        pts.append((rear + r_rear - r_rear * math.sin(a), hr - r_rear + r_rear * math.cos(a)))
    for k in range(across + 1):
        y = (hr - r_rear) * (1 - k / across)
        pts.append((rear - bow_rear * (1 - (y / hr) ** 2) + bow_rear * (1 - ((hr - r_rear) / hr) ** 2), y))
    return pts


plan.sides = 90


class Surf:
    """a sheet: verts and faces, its smooth normals kept for everything made from it."""

    def __init__(self, verts, faces):
        self.v = [Vector(p) for p in verts]
        self.f = faces
        bm = bmesh.new()
        vs = [bm.verts.new(p) for p in self.v]
        for f in faces:
            try:
                bm.faces.new([vs[i] for i in f])
            except ValueError:
                pass
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        bmesh.ops.dissolve_degenerate(bm, dist=1e-5, edges=bm.edges)
        bm.normal_update()
        self.bm = bm
        tri = bm.copy()
        bmesh.ops.triangulate(tri, faces=tri.faces)
        tri.normal_update()
        tri.verts.ensure_lookup_table(); tri.faces.ensure_lookup_table()
        self.tri = tri
        self.tree = BVHTree.FromBMesh(tri)

    def normal(self, p):
        q, n, i, _ = self.tree.find_nearest(p)
        if i is None:
            return Vector((0, 0, 1))
        vs = self.tri.faces[i].verts
        a, b, c = (v.co for v in vs)
        area = (b - a).cross(c - a)
        d = area.length_squared or 1e-12
        w = [(b - q).cross(c - q).dot(area) / d, (c - q).cross(a - q).dot(area) / d, (a - q).cross(b - q).dot(area) / d]
        s = sum((v.normal * k for v, k in zip(vs, w)), Vector())
        return s.normalized() if s.length > 1e-6 else n

    def hit(self, u, v, view, sign):
        """the point of the sheet seen at (u, v) from outside, along the view's axis."""
        a, b, c = AXES[view]
        o, d = Vector((0, 0, 0)), Vector((0, 0, 0))
        o[a], o[b], o[c] = u, v, 20 * sign
        d[c] = -sign
        q, n, i, _ = self.tree.ray_cast(o, d)
        return q


def loft(rows, crown, across=20):
    """rows of half outlines -> both sides, and a lid across the top."""
    v, f, n = [], [], len(rows[0])
    for sg in (1, -1):
        base = len(v)
        v += [(x, sg * y, z) for r in rows for x, y, z in r]
        for a in range(len(rows) - 1):
            for i in range(n - 1):
                q = [base + a * n + i, base + a * n + i + 1, base + (a + 1) * n + i + 1, base + (a + 1) * n + i]
                f.append(q if sg == 1 else q[::-1])
    base, top = len(v), rows[-1]
    for x, yi, z in top:
        v += [(x, yi * (1 - 2 * j / across), z + crown(x, yi * (1 - 2 * j / across), yi)) for j in range(across + 1)]
    w = across + 1
    for i in range(n - 1):
        for j in range(across):
            f.append([base + i * w + j, base + (i + 1) * w + j, base + (i + 1) * w + j + 1, base + i * w + j + 1])
    s = Surf(v, f)
    # outward everywhere
    if s.normal((0, 5, 0.6)).y < 0 or s.normal((0, -5, 0.6)).y > 0 or s.normal((0, 0, 9)).z < 0:
        print('NORMALS turned')
    return s


def _faces_side(bm, view, sign, where=None):
    c = AXES[view][2]
    return [f for f in bm.faces if f.normal[c] * sign > 0.02 and (where is None or where(f.calc_center_median()))]


def split(bm, poly, view, sign, where=None):
    """cut a convex outline into the sheet and give the faces inside it."""
    a, b, _ = AXES[view]
    n = len(poly)
    area = sum(poly[i - 1][0] * poly[i][1] - poly[i][0] * poly[i - 1][1] for i in range(n))
    sg = 1 if area > 0 else -1
    lo = [min(p[k] for p in poly) - 1e-4 for k in (0, 1)]
    hi = [max(p[k] for p in poly) + 1e-4 for k in (0, 1)]
    inside = [f for f in _faces_side(bm, view, sign, where)
              if max(v.co[a] for v in f.verts) > lo[0] and min(v.co[a] for v in f.verts) < hi[0]
              and max(v.co[b] for v in f.verts) > lo[1] and min(v.co[b] for v in f.verts) < hi[1]]
    for i in range(n):
        p, q = poly[i - 1], poly[i]
        ex, ey = (q[0] - p[0]) * sg, (q[1] - p[1]) * sg
        if math.hypot(ex, ey) < 1e-6 or not inside:
            continue
        no, co = Vector((0, 0, 0)), Vector((0, 0, 0))
        no[a], no[b] = ey, -ex
        no.normalize()
        co[a], co[b] = p
        geom = set(inside)
        for f in inside:
            geom.update(f.verts); geom.update(f.edges)
        res = bmesh.ops.bisect_plane(bm, geom=list(geom), dist=1e-6, plane_co=co, plane_no=no)
        inside = [f for f in res['geom'] if isinstance(f, bmesh.types.BMFace) and (f.calc_center_median() - co).dot(no) < 0]
    return inside


def finish(bm, name, mat, coll, surf=None, smooth=True, flip=False):
    """a bmesh -> an object; its normals from the sheet it was cut from."""
    me = bpy.data.meshes.new(name)
    if flip:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = smooth
    if surf is not None and len(me.vertices):
        me.normals_split_custom_set_from_vertices([surf.normal(v.co) * (-1 if flip else 1) for v in me.vertices])
    for m in (mat if isinstance(mat, (list, tuple)) else [mat]):
        me.materials.append(m)
    ob = bpy.data.objects.new(name, me)
    coll.objects.link(ob)
    return ob


def patch(surf, poly, view, sign, mat, coll, name, lift=0.002, holes=(), where=None, clip=None, edge=0.0):
    """the sheet inside an outline, moved out by lift; edge: a rim that many metres deep, for a raised piece;
    clip: (axis, value, side) keeps what lies on that side of a plane - where a lamp that wraps round a corner ends."""
    bm = surf.bm.copy()
    inside = set(split(bm, poly, view, sign, where))
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f not in inside], context='FACES')
    for h in holes:
        cut = split(bm, h, view, sign)
        bmesh.ops.delete(bm, geom=cut, context='FACES')
    if clip:
        no = Vector((0, 0, 0)); no[clip[0]] = -clip[2]
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-6, plane_co=-no * clip[1] * clip[2], plane_no=no, clear_outer=True)
    if not bm.faces:
        print('EMPTY PATCH', name); bm.free(); return None
    norm = {v: surf.normal(v.co) for v in bm.verts}
    for v, n in norm.items():
        v.co += n * lift
    ob = finish(bm, name, mat, coll, surf)
    if edge:
        rim = bmesh.new(); rim.from_mesh(ob.data)
        es = [e for e in rim.edges if len(e.link_faces) == 1]
        new = bmesh.ops.extrude_edge_only(rim, edges=es)
        for v in [g for g in new['geom'] if isinstance(g, bmesh.types.BMVert)]:
            v.co -= surf.normal(v.co) * edge
        keep = [g for g in new['geom'] if isinstance(g, bmesh.types.BMFace)]
        bmesh.ops.delete(rim, geom=[f for f in rim.faces if f not in keep], context='FACES')
        rim.normal_update()
        finish(rim, name + ' rim', mat, coll, smooth=False)
    return ob


def ribbon(surf, line, view, sign, width, mat, coll, name, lift=0.0015, closed=False, step=0.03, hit=None):
    """a strip along a line drawn on the sheet (seen along `view`), standing `lift` proud of it."""
    pts = dense(line, step, closed)
    qs = [q for q in ((hit or surf.hit)(u, v, view, sign) for u, v in pts) if q is not None]
    if len(qs) < 2:
        print('EMPTY RIBBON', name); return None
    return strip(surf, qs, width, mat, coll, name, lift, closed)


def strip(surf, qs, width, mat, coll, name, lift=0.0015, closed=False):
    """the same, along points already on the sheet."""
    bm = bmesh.new()
    rows, n = [], len(qs)
    for i, q in enumerate(qs):
        a = qs[i - 1] if (i or closed) else q
        b = qs[(i + 1) % n] if (i < n - 1 or closed) else q
        t = (b - a).normalized()
        nn = surf.normal(q)
        s = nn.cross(t).normalized() * (width / 2)
        row = []
        for k, up in ((-1, -0.002), (-0.85, lift), (0.85, lift), (1, -0.002)):
            row.append(bm.verts.new(q + s * k + nn * up))
        rows.append(row)
    for i in range(n if closed else n - 1):
        r0, r1 = rows[i], rows[(i + 1) % n]
        for k in range(3):
            bm.faces.new((r0[k], r1[k], r1[k + 1], r0[k + 1]))
    if not closed:
        bm.faces.new(rows[0]); bm.faces.new(rows[-1][::-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return finish(bm, name, mat, coll, smooth=False)


def sweep(line, section, mat, coll, name, up=Vector((0, 0, 1)), closed=False, smooth=True, caps=True, depth=None):
    """a section [(out, up)] along a line in space; `out` is to the right of the line's direction.
    depth: a function of that direction, the share of `out` used there (a bumper is thin along the sides)."""
    bm = bmesh.new()
    L = [Vector(p) for p in line]
    rows, n = [], len(L)
    for i, p in enumerate(L):
        a = L[i - 1] if (i or closed) else p
        b = L[(i + 1) % n] if (i < n - 1 or closed) else p
        t = (b - a).normalized()
        o = t.cross(up).normalized()
        k = depth(o) if depth else 1
        rows.append([bm.verts.new(p + o * s * k + up * z) for s, z in section])
    m = len(section)
    for i in range(n if closed else n - 1):
        r0, r1 = rows[i], rows[(i + 1) % n]
        for k in range(m):
            bm.faces.new((r0[k], r1[k], r1[(k + 1) % m], r0[(k + 1) % m]))
    if caps and not closed:
        bm.faces.new(rows[0]); bm.faces.new(rows[-1][::-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = finish(bm, name, mat, coll, smooth=smooth)
    if smooth:
        ob.data.set_sharp_from_angle(angle=math.radians(35))
    return ob


def lathe(profile, centre, sign, mat, coll, name, steps=48):
    """profile [(radius, out)] turned about the Y axis through centre; out goes away from the vehicle."""
    bm = bmesh.new()
    rings = []
    for r, y in profile:
        if r < 1e-6:
            rings.append([bm.verts.new((centre[0], centre[1] + sign * y, centre[2]))]); continue
        rings.append([bm.verts.new((centre[0] + r * math.cos(2 * math.pi * k / steps), centre[1] + sign * y,
                                    centre[2] + r * math.sin(2 * math.pi * k / steps))) for k in range(steps)])
    for a, b in zip(rings, rings[1:]):
        for k in range(steps):
            q = [a[k % len(a)], a[(k + 1) % len(a)], b[(k + 1) % len(b)], b[k % len(b)]]
            q = list(dict.fromkeys(q))
            if len(q) > 2:
                bm.faces.new(q)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = finish(bm, name, mat, coll)
    ob.data.set_sharp_from_angle(angle=math.radians(35))
    return ob


def solid(name, size, centre, mat, coll, bevel=0.0, rot=(0, 0, 0), taper=None):
    """a box with rounded edges; taper: the top's size as a share of the bottom's (x, y)."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        if taper and v.co.z > 0:
            v.co.x *= taper[0]; v.co.y *= taper[1]
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    if bevel:
        bmesh.ops.bevel(bm, geom=bm.edges, offset=bevel, segments=3, profile=0.5, affect='EDGES')
    from mathutils import Euler
    bm.transform(Matrix.Translation(centre) @ Euler(rot).to_matrix().to_4x4())
    bm.normal_update()
    ob = finish(bm, name, mat, coll)
    ob.data.set_sharp_from_angle(angle=math.radians(40))
    return ob


def tube(points, radius, mat, coll, name, sides=10):
    sec = [(radius * math.cos(2 * math.pi * k / sides), radius * math.sin(2 * math.pi * k / sides)) for k in range(sides)]
    return sweep(points, sec, mat, coll, name)


# ── lettering ──
FONTS = {'zh': '/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc', 'sans': '/usr/share/fonts/truetype/crosextra/Carlito-Bold.ttf',
         'plate': '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf',
         # both under the SIL Open Font License, renamed; sign-kai holds only the characters the ice cream van uses
         'script': os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fonts', 'sign-script.ttf'), 'kai': os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fonts', 'sign-kai.ttf')}


def letters(string, font, height, place, mat, coll, name, weight=0.0, width=None, fine=None, solid=False):
    """a line of lettering `height` metres tall (its capitals), centred; place(u, v) -> the point for u to the reader's right, v up."""
    cu = bpy.data.curves.new(name, 'FONT')
    cu.body = string
    if font in ('kai', 'script'): cu.resolution_u = 3        # many curves to a character
    if fine: cu.resolution_u = fine
    cu.font = bpy.data.fonts.load(FONTS.get(font, font), check_existing=True)
    tmp = bpy.data.objects.new(name, cu)
    bpy.context.scene.collection.objects.link(tmp)
    def mesh(w):
        cu.offset = w
        tmp.update_tag(); bpy.context.view_layer.update()
        me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        return me, max(v.co.y for v in me.vertices) - min(v.co.y for v in me.vertices)
    if solid:                                                # thickened as one shape: the font's own offset leaves holes where thick strokes meet
        from shapely.geometry import Polygon
        from shapely.ops import unary_union
        thin = mesh(0)[0]; f = [Polygon([thin.vertices[i].co.xy for i in p.vertices]) for p in thin.polygons]; bpy.data.meshes.remove(thin)
        shape = unary_union([q.buffer(1e-5) for q in f if q.area > 0]).buffer(weight, join_style=2, mitre_limit=1.6).simplify(.002)
        out = bpy.data.curves.new(name, 'CURVE'); out.dimensions, out.fill_mode = '2D', 'BOTH'
        for q in getattr(shape, 'geoms', [shape]):
            for ring in (q.exterior, *q.interiors):
                pts = list(ring.coords)[:-1]; sp = out.splines.new('POLY'); sp.points.add(len(pts) - 1); sp.use_cyclic_u = True
                for k, (x, y) in enumerate(pts): sp.points[k].co = (x, y, 0, 1)
        bpy.data.objects.remove(tmp); cu, tmp = out, bpy.data.objects.new(name, out); bpy.context.scene.collection.objects.link(tmp); weight = 0.0
    me, tall = mesh(weight)
    if weight and tall > mesh(0)[1] + 2.5 * abs(weight) + 0.02:     # a busy character's thickened stroke shot out: leave it thin
        me = mesh(0)[0]
    bpy.data.objects.remove(tmp)
    xs, ys = [v.co.x for v in me.vertices], [v.co.y for v in me.vertices]
    k = height / (max(ys) - min(ys))
    kx = width / (max(xs) - min(xs)) if width else k
    cx, cy = (max(xs) + min(xs)) / 2, (max(ys) + min(ys)) / 2
    bm = bmesh.new(); bm.from_mesh(me); bpy.data.meshes.remove(me)
    pts = {v: place((v.co.x - cx) * kx, (v.co.y - cy) * k) for v in bm.verts}
    for v, p in pts.items():
        v.co = p
    bm.normal_update()
    return finish(bm, name, mat, coll, smooth=False)


def on_sheet(surf, u0, v0, view, sign, lift=0.0025):
    """place() for lettering on the body, reading left to right from outside."""
    way = {'side': -1, 'end': 1}[view] * sign
    def place(u, v):
        q = surf.hit(u0 + way * u, v0 + v, view, sign)
        return q + surf.normal(q) * lift
    return place


def on_plane(centre, right, up):
    centre, right, up = Vector(centre), Vector(right).normalized(), Vector(up).normalized()
    return lambda u, v: centre + right * u + up * v


# ── the views ──
def stage(length, ground):
    """the lights and the floor of the pictures (never saved with the model)."""
    sc = bpy.context.scene
    c = bpy.data.collections.new('Stage'); sc.collection.children.link(c)
    me = bpy.data.meshes.new('Floor')
    me.from_pydata([(-40, -40, 0), (40, -40, 0), (40, 40, 0), (-40, 40, 0)], [], [(0, 1, 2, 3)])
    me.materials.append(ground)
    c.objects.link(bpy.data.objects.new('Floor', me))
    for name, d, e, ang in (('Sun', (0.5, 0.55, 1.0), 1.7, 12), ('Fill', (0.6, -0.8, 0.7), 0.7, 40), ('Back', (-1, 0.1, 0.5), 0.45, 40)):
        l = bpy.data.lights.new(name, 'SUN'); l.energy = e; l.angle = math.radians(ang)
        o = bpy.data.objects.new(name, l)
        o.rotation_euler = (-Vector(d)).to_track_quat('-Z', 'Y').to_euler()
        c.objects.link(o)
    return c


def shoot(path, look, scale, target, size=(1500, 700), persp=None):
    """one picture: orthographic at `scale` metres across, or in perspective with a `persp` mm lens."""
    sc = bpy.context.scene
    cd = bpy.data.cameras.new('Cam'); cd.clip_end = 3000; cam = bpy.data.objects.new('Cam', cd); sc.collection.objects.link(cam)
    look = Vector(look).normalized()
    if persp:
        cd.lens = persp
        cam.location = Vector(target) + look * scale
    else:
        cd.type = 'ORTHO'; cd.ortho_scale = scale
        cam.location = Vector(target) + look * 30
    cam.rotation_euler = (-look).to_track_quat('-Z', 'Y').to_euler()
    if abs(look.z) > 0.99:
        cam.rotation_euler = (0, 0, 0)
    sc.camera = cam
    sc.render.resolution_x, sc.render.resolution_y = size
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(cam)
