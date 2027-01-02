"""The game's pictures of the container terminal: python port_game.py NAME OUT [--crane red|navy] [--pose down|up] [--px 7.24] [shuntak/game.py's own: --only a,b,c,d --looks day,night --samples N --whole --reuse]

NAME: any of port.py's modules, or terminal. The crane stands on its quay module's own lot (4 x 3), reaching out of it over the
sea and over the yard, so that the two pictures lie over each other by their lots' corners. --px: pixels a metre (7.24 = the
game's near level, 1024 across four tiles). --layers: in parts drawn apart, each lit and shaded by the rest, so that what moves
in the game goes between them: the ground (g) under the lorries and what stands on it (u) over those behind it; the crane with its
boom down in the sea views, its frame (u) behind the ship at the berth and its boom (b) over her."""
import math
import os
import sys
import types

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', 'shuntak')]
take = lambda flag, d: (sys.argv.pop(i), sys.argv.pop(i))[1] if flag in sys.argv and (i := sys.argv.index(flag)) else d
POSE, PX, NAME = take('--pose', 'down'), float(take('--px', 7.24)), sys.argv[1]
LAYERED = '--layers' in sys.argv and not sys.argv.remove('--layers')
if NAME == 'crane': sys.argv[1] = f'crane_{POSE}'
MODEL = sys.argv[1]; sys.argv[1] = 'port'                                          # (port.py reads the module's name from the command line too)
import port
sys.argv[1] = MODEL
TALL = {'quay': 6, 'quayhalf': 6, 'lane': 6, 'yard': 46, 'yardb': 46, 'yardc': 46, 'yardhalf': 30, 'empty': 46, 'gate': 46, 'office': 62, 'cfs': 46, 'park': 46, 'parkhalf': 8, 'crane': 70 if POSE == 'down' else 108, 'terminal': 72}


def build(look):
    if NAME == 'crane':
        import random
        port.MODULES['crane'] = (lambda b, r: port.crane(port.At(b, 40, port.RAIL), POSE), 80, 60)
    return port.build(look, POSE, NAME)


W, D = (320, 240) if NAME == 'terminal' else (80, 60) if NAME == 'crane' else port.MODULES[NAME][1:]
M = types.ModuleType(MODEL); M.build, M.LOT, M.BASE, M.TALL = build, (0.0, 0.0, float(W), float(D)), 0.0, TALL[NAME]; M.PIECES = ((0, 0, W // 20, D // 20),); M.ACROSS = PX * 4 * 20 * math.sqrt(2)
M.BARE = 'mast', 'fence', 'rope', 'c_bar', 'rail', 'joint', 'line', 'hatch', 'leaf', 'amber', 'flood'
M.GLOW = (({'flood': 1.3, 'lampglass': .5, 'tube': .7, 'greenglass_warm': .12, 'pane_warm': .10}, (1.0, .93, .78)), ({'amber': 1.2}, (1.0, .58, .22)), ({'warnlamp': 1.0}, (1.0, .10, .06)))
if NAME == 'crane': M.EDGE, M.DROP = round(26 * PX), round(4 * PX)
if NAME[:4] == 'quay': M.EDGE, M.DROP = round(1.5 * PX), round(3.2 * PX)                         # the fenders, and the quay's face down to the water
if NAME == 'terminal': M.EDGE, M.DROP, M.TALL = round(40 * PX), round(24 * PX), 96
size = 2 ** math.ceil(math.log2((W + D) * math.sqrt(2) / 2 * PX + 2 * getattr(M, 'EDGE', 0))); high = ((W + D) * math.sqrt(2) / 4 + M.TALL * .866) * PX + getattr(M, 'DROP', 0) + 40
M.WIDE, M.HIGH = size, 2 ** math.ceil(math.log2(high)); sys.modules[MODEL] = M

GROUND, OVER_SEA = .45, 1.5                                                          # metres: what is no higher is ground; what reaches further over the sea than the water-side rail is boom


def parted(coll, mine):
    """every mesh cut in two by its separate solids: (those for which mine(low corner, high corner) holds, the rest)."""
    import bpy, bmesh, numpy as np
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    yes, no = [], []
    for o in [o for o in coll.objects if o.type == 'MESH']:
        me = o.data; n = len(me.vertices); v = np.empty(n * 3, np.float32); me.vertices.foreach_get('co', v); v = v.reshape(n, 3) @ np.array(o.matrix_world.to_3x3()).T + np.array(o.matrix_world.translation)
        e = np.empty(len(me.edges) * 2, np.int32); me.edges.foreach_get('vertices', e); e = e.reshape(-1, 2); k, part = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)), directed=False)
        lo, hi = np.full((k, 3), 1e9), np.full((k, 3), -1e9); [np.minimum.at(lo[:, j], part, v[:, j]) for j in range(3)]; [np.maximum.at(hi[:, j], part, v[:, j]) for j in range(3)]
        keep = mine(lo, hi)[part]
        if keep.all(): yes.append(o); continue
        if not keep.any(): no.append(o); continue
        twin = o.copy(); twin.data = me.copy(); coll.objects.link(twin)
        for q, drop in ((o, ~keep), (twin, keep)):
            bm = bmesh.new(); bm.from_mesh(q.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.verts[i] for i in np.nonzero(drop)[0]], context='VERTS'); bm.to_mesh(q.data); bm.free()
        yes.append(o); no.append(twin)
    return yes, no


def layers(coll):
    if NAME == 'crane':                                                            # (not the cable's drum, low on the leg: the ship hides it)
        boom, frame = parted(coll, lambda lo, hi: (lo[:, 1] < port.RAIL - OVER_SEA) & ((lo[:, 2] > 20) | (hi[:, 1] < port.RAIL - 5))); return [('b', boom), ('u', frame)]
    low, high = parted(coll, lambda lo, hi: hi[:, 2] < GROUND); return [('g', low)] + ([('u', high)] if high else [])


def finish(layer, out, corners):
    """the ground runs on two pixels past its lot, so that the next one's joins it without a line between."""
    if layer != 'g': return out
    import cv2, numpy as np
    from scipy.ndimage import distance_transform_edt
    lot = np.zeros(out.shape[:2], np.uint8); cv2.fillConvexPoly(lot, (np.array(corners) * 16).round().astype(np.int32), 1, shift=4); solid = (out[..., 3] > .96) & (cv2.erode(lot, np.ones((3, 3), np.uint8)) > 0); wide = cv2.dilate(lot, np.ones((5, 5), np.uint8)) > 0
    far, at = distance_transform_edt(~solid, return_indices=True); near = wide & ~solid & (far < 7) & (out[..., 3] < .97); out[near] = out[at[0][near], at[1][near]]; return out


THIN = 'fence', 'mast', 'rope', 'c_bar', 'hatch', 'steel'                          # no outlines on what is thinner than an outline


def soft(ink):
    def drawn(rgb, z, n, k, names, **kw):
        import cv2, numpy as np
        m = np.array([q.startswith(THIN) for q in names] + [False])[np.clip(k - 1, -1, len(names) - 1)].astype(np.uint8); m = cv2.GaussianBlur(cv2.dilate(m, np.ones((3, 3), np.uint8)).astype(np.float32), (0, 0), .7)[..., None] * .82
        return ink(rgb, z, n, k, names, **kw) * (1 - m) + rgb * m
    return drawn


if __name__ == '__main__':
    import game
    if LAYERED: M.LAYERS, M.FINISH = layers, finish
    game.city.ink = soft(game.city.ink)
    game.main()
