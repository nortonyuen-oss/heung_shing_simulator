"""The parks in colour, and the game's pictures of them, day and night: python park_paint.py [victoria] OUT [--only park1-01,..] [--looks day,night] [--samples 48]

Paving, grass and water, the town's flag, the boards' words, the wear of some years out of doors, and the lamps after dark (all of them steady)."""
import math
import os
import random
import sys
import types

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', 'shuntak'), os.path.join(HERE, '..', 'harbourcity')]
import ferry as F
import bpy
import city as C
import looks
import importlib.util
spec = importlib.util.spec_from_file_location('paint_hc', os.path.join(HERE, '..', 'harbourcity', 'paint.py')); H = importlib.util.module_from_spec(spec); spec.loader.exec_module(H)
import ship_age
import vehicle_kit as K
from looks import COOL, WARM, glowing

FLAG = os.path.join(HERE, '..', 'flag', 'flag-B.png')
# faded, grime, rust, flaking paint, as ship_age.AGE
AGE = {'stone': (.1, .55, 0, 0), 'stone2': (.1, .6, 0, 0), 'deck': (.1, .55, 0, 0), 'rubber': (.35, .5, 0, .05), 'rubber2': (.35, .5, 0, .05), 'sand': (.1, .35, 0, 0), 'court': (.30, .45, 0, .06), 'courtred': (.30, .45, 0, .06), 'track': (.30, .5, 0, .04), 'line': (.1, .5, 0, .05), 'wood': (.35, .5, 0, .05), 'iron': (.2, .4, .35, 0), 'green': (.3, .4, .3, .08), 'red': (.35, .35, .2, .06),
       'yellow': (.35, .35, .2, .06), 'blue': (.35, .35, .2, .06), 'orange': (.35, .35, .1, .04), 'steel': (.1, .45, .35, 0), 'white': (.1, .4, .15, .03), 'wall': (.15, .65, .05, .05), 'roof': (.25, .6, .05, .04), 'roof2': (.3, .6, .05, .05), 'board': (.2, .4, 0, 0), 'granite': (.1, .6, 0, 0), 'bronze': (.15, .6, 0, 0), 'hedge': (0, .2, 0, 0), 'tile': (.1, .4, 0, 0),
       'walk': (.1, .6, 0, 0), 'canvas': (.1, .45, 0, 0), 'vault': (.15, .6, .12, .03), 'tennis': (.3, .45, 0, .05), 'tennisout': (.3, .45, 0, .05), 'sail': (.05, .2, 0, 0)}


def flags(coll, at, look, way=(.80, .60)):
    """the town's flag in the wind, 2.7 x 1.8 m, its foot toward the viewer's right; way: where the wind blows it."""
    if not at: return
    m = K.material('Flag', (.02, .06, .33), .8); n, l = m.node_tree.nodes, m.node_tree.links; p = n['Principled BSDF']
    if look != 'grey': t = n.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(FLAG, check_existing=True); t.extension = 'EXTEND'; l.new(t.outputs['Color'], p.inputs['Base Color']); l.new(t.outputs['Color'], p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = .10 if look == 'day' else .02
    for k, (x, y, z) in enumerate(at):
        N, W, H_ = 16, 2.7, 1.8; dx, dy = way; vs, fs = [], []
        for i in range(N + 1):
            u = i / N; s = .20 * u ** .7 * math.sin(7.5 * u + k); q = (x + .06 + dx * W * u * .95 - dy * s, y + dy * W * u * .95 + dx * s, z - .38 * u * u - .05 * math.sin(7 * u + k)); vs += [q, (q[0], q[1], q[2] - H_)]
        for i in range(N): fs.append((2 * i + 1, 2 * i + 3, 2 * i + 2, 2 * i))
        me = bpy.data.meshes.new(f'Flag {k}'); me.from_pydata(vs, [], fs); uv = me.uv_layers.new(); [setattr(uv.data[li], 'uv', ((v // 2) / N, 1 - v % 2)) for li, v in enumerate(v for f in fs for v in f)]
        for f in me.polygons: f.use_smooth = True
        me.materials.append(m); coll.objects.link(bpy.data.objects.new(f'Flag {k}', me))


def words(coll, signs, look):
    col = {'dark': K.material('Sign ink', (.03, .05, .05), .6), 'gold': K.material('Sign gold', (.80, .52, .12), .5), 'board': K.material('Sign blue', (.02, .07, .30), .6)}; k = 0
    if look == 'night': glowing({'g': col['gold']}, 'g', (.8, .52, .12), .5)
    for at, w, h, z, text, c in signs:
        rows = text.split('\n') if text else []
        for r, s in enumerate(rows):
            size = min(h * .80 / len(rows), w * .88 / len(s)); k += 1; v0 = z + (len(rows) / 2 - r - .5) * h * .9 / len(rows)
            K.letters(s, looks.Y.ZH, size, lambda u, v: at(u, -.10, v0 + v), col[c], coll, f'Sign {k}', weight=.02, solid=True)


def bricks(m, a, c, mortar, size=(.44, .22), turn=.7854):
    """paving laid in courses across the lot."""
    q = ship_age.Nodes(m); t = q.n.new('ShaderNodeTexBrick'); r = q.n.new('ShaderNodeVectorRotate'); r.inputs['Angle'].default_value = turn; q.l.new(q.pos, r.inputs['Vector']); q.l.new(r.outputs[0], t.inputs['Vector'])
    for n, v in (('Color1', a), ('Color2', c), ('Mortar', mortar)): t.inputs[n].default_value = (*v, 1)
    t.inputs['Scale'].default_value = 1; t.inputs['Brick Width'].default_value, t.inputs['Row Height'].default_value = size; t.inputs['Mortar Size'].default_value = .018
    patch = q.mix(.9, t.outputs['Color'], q.mix(q.ramp(q.noise(.35, detail=5, rough=.65, off=17), .32, .68), (.66, .62, .58), (1.16, 1.12, 1.06)), 'MULTIPLY'); stain = q.math('MULTIPLY', q.ramp(q.noise(.8, detail=7, rough=.72, off=31), .55, .68), .5)
    q.l.new(q.mix(stain, patch, (.10, .085, .07)), m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])


def dress(M, obs, coll, look, T):
    ship_age.age(M, .9, {k: v for k, v in AGE.items() if k in M}, ()); C.dress(M)
    C.weather(M, [n for n in ('wall', 'granite', 'roof', 'roof2') if n in M], [n for n in ('deck', 'stone', 'track', 'court', 'courtred', 'rubber', 'rubber2', 'walk', 'tennis', 'tennisout') if n in M], .55)
    if 'pavers' in M: bricks(M['pavers'], (.30, .105, .070), (.225, .080, .058), (.15, .085, .065))
    for n in ('lawn', 'hedge'):
        if n in M: H.lawn(M[n], .62)
    for n, a, c, w in (('turf', (.105, .20, .035), (.17, .265, .06), 0), ('bowl', (.075, .21, .045), (.115, .27, .06), 2.4)):   # the mown lawn; the greens, rolled in stripes
        if n not in obs: continue
        q = ship_age.Nodes(M[n]); f = q.ramp(q.noise(.22, detail=6, rough=.68, off=9), .36, .66)
        if w:
            s = q.n.new('ShaderNodeSeparateXYZ'); q.l.new(q.pos, s.inputs[0]); f = q.mix(.45, f, q.ramp(q.math('FRACT', q.math('DIVIDE', s.outputs['X'], 2 * w)), .48, .52))
        q.l.new(q.mix(f, a, c), M[n].node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    if 'pond' in obs:
        q = ship_age.Nodes(M['pond']); q.l.new(q.mix(q.ramp(q.noise(.16, detail=5, rough=.6, off=5), .36, .66), (.018, .15, .17), (.04, .235, .24)), M['pond'].node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    if 'water' in obs:
        q = ship_age.Nodes(M['water']); p = M['water'].node_tree.nodes['Principled BSDF']; a = q.ramp(q.noise(.9, detail=3, rough=.5, off=3), .44, .56); q.l.new(q.mix(a, (.015, .25, .44), (.05, .42, .58)), p.inputs['Base Color'])
    words(coll, T.SIGNS, look)
    if look != 'night': return
    looks.Y.ship_night.dusk(bpy.context.scene); glowing(M, 'lamp', (1.0, .84, .58), 3.2)
    for k, (x, y, z) in enumerate(dict.fromkeys(C.LAMPS)):
        d = bpy.data.lights.new(f'Lamp {k}', 'POINT'); d.energy = 620 if 'pavers' in obs else 330 if 'lawn' in obs else 240; d.color = WARM; d.shadow_soft_size = .3; o = bpy.data.objects.new(d.name, d); o.location = (x, y, z); coll.objects.link(o); o.visible_camera = False
    if 'lamp' in obs: obs['lamp'].visible_shadow = obs['lamp'].visible_diffuse = False
    if T.FLOODS: H.spots(coll, [(a, [q - p for p, q in zip(a, c)]) for a, c in T.FLOODS], 8500 if 'track' not in obs else 9500, (.93, .97, 1.0), 120)
    if 'water' in obs: q = M['water'].node_tree.nodes['Principled BSDF']; q.inputs['Emission Color'].default_value = (.03, .55, .62, 1); q.inputs['Emission Strength'].default_value = .42; obs['water'].visible_diffuse = False
    if 'glass' in obs: glowing(M, 'glass', (1.0, .86, .62), .8)
    for at, watts in {'park1-02': [((6, 14.6, 2.7), 120)], 'park3-01': [((46.5, 20.5, 2.7), 150), ((43, 27.2, 2.6), 90), ((48, 27.2, 2.6), 90)], 'swimmingPool3-01': [((17, 4.6, 2.3), 160), ((31, 9, 3.2), 140)],
                      'victoriaPark4-01': [((23, 64, 4.4), 520), ((60, 59, 5.3), 130)], 'victoriaPark4-module02': [((58, 18, 2.7), 130), ((15, 16, 7), 750), ((28, 20, 7), 750), *(((x, 35.2, 2.5), 60) for x in (19, 26, 54, 61))], 'victoriaPark4-module03': [*(((x, 22.4, 2.5), 60) for x in (14, 18, 62, 66)), ((40, 13, 1.4), 90)],
                      'victoriaPark4-module04': [((x, y, 4.6), 900) for x in (14, 27, 40, 53, 66) for y in (47, 58, 69)], 'victoriaPark4-module05': [((x, 27, 2.5), 90) for x in (33, 40, 47)], 'victoriaPark4-module06': [((62, 27, 2.7), 130), ((32.2, 12.6, 3.4), 420), ((30.4, 11.6, 5.2), 340)]}.get(T.ONE, []):
        d = bpy.data.lights.new('Inside', 'POINT'); d.energy = watts; d.color = WARM; d.shadow_soft_size = .2; o = bpy.data.objects.new(d.name, d); o.location = at; coll.objects.link(o); o.visible_camera = False


GLOW = (({'lamp': 1.0}, (1.0, .84, .56)), ({'water': .10}, (.20, .80, .90)))


def main():
    import parks as P
    import game
    args = sys.argv[1:]; names = [p[0] for p in P.PARKS]
    if args[0] == 'victoria': import victoria; P.PARKS = victoria.PARKS; names = [p[0] for p in P.PARKS]; args = args[1:]
    if '--only' in args: i = args.index('--only'); names = args[i + 1].split(','); del args[i:i + 2]
    out, args = args[0], args[1:]
    for n in names:
        s = next(p[2] for p in P.PARKS if p[0] == n); M = types.ModuleType(n); lot, wide = (448, 512) if s == 1 else (960, 1024)
        def build(look, n=n): P.ONE = n; return P.build(look, only=(n,))
        M.build = build; M.LOT, M.BASE, M.TALL, M.PIECES = (0.0, 0.0, 20.0 * s, 20.0 * s), 0.0, 14, ((0, 0, s, s),); M.ACROSS, M.EDGE, M.WIDE, M.HIGH = lot * 4 / s, 32, wide, wide
        M.BARE = 'mesh', 'net', 'iron', 'steel', 'rope', 'green', 'blue', 'yellow', 'red', 'boardpost', 'white', 'wood', 'line', 'lane', 'rubber'; M.GLOW = GLOW; sys.modules[n] = M
        sys.argv = ['game.py', n, out, '--only', 'a', *args]; game.main()


if __name__ == '__main__': main()
