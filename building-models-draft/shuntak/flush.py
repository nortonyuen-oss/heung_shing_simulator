"""Faces lying in one plane on top of each other come out black in a render: python flush.py [ferry|terminal|gateway] lists those in the open."""
import collections
import sys

import importlib

sys.path.insert(0, __import__("os").path.join(__import__("os").path.dirname(__import__("os").path.abspath(__file__)), "..", "harbourcity")); M = importlib.import_module(sys.argv[1] if len(sys.argv) > 1 else "shuntak")
from mathutils import Vector as V
import bpy

coll = M.build('grey'); bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); by = collections.defaultdict(list)
for o in coll.objects:
    vs = o.data.vertices
    for p in o.data.polygons:
        a = max(range(3), key=lambda i: abs(p.normal[i]))
        if abs(p.normal[a]) < .9999: continue
        q = [vs[i].co for i in p.vertices]; u, v = [i for i in range(3) if i != a]; n = 1 if p.normal[a] > 0 else -1
        by[a, n, round(q[0][a], 3)].append((min(c[u] for c in q), max(c[u] for c in q), min(c[v] for c in q), max(c[v] for c in q), o.name.split('.')[0]))
k0 = lambda f, g: (f[4], g[4])
bad = collections.Counter(); eg = {}
for (a, n, at), L in by.items():
    L.sort(); u, v = [i for i in range(3) if i != a]
    for i, f in enumerate(L):
        for g in L[i + 1:]:
            if g[0] >= f[1] - .02: break
            b = max(f[0], g[0]), min(f[1], g[1]), max(f[2], g[2]), min(f[3], g[3])
            if b[1] - b[0] < .02 or b[3] - b[2] < .02: continue
            way = V((0, 0, 0)); way[a] = n; p = V((0, 0, 0)); p[a] = at + n * .004; p[u] = (b[0] + b[1]) / 2; p[v] = (b[2] + b[3]) / 2
            hit, where, nn, *_ = bpy.context.scene.ray_cast(dg, p, way)
            if (hit and (nn.dot(way) > 0 or 'mull' in k0(f, g) or 'dark' in k0(f, g))) or p.z < .2 or way.z < 0 or (hit and (where - p).length < 1.2): continue     # inside something, or seen only from below
            k = '-+'[n > 0] + 'xyz'[a], *sorted((f[4], g[4])); bad[k] += 1; eg[k] = [round(c, 2) for c in p], [round(c, 2) for c in b]
for k, c in bad.most_common(): print(c, *k, *eg[k])
print('flush faces in the open:', sum(bad.values())); sys.exit(bool(bad))
