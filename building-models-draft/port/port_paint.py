"""The container terminal in colour: 香城國際貨櫃碼頭's names, a working port's wear, and its lights after dark, all of them steady.

After a dusk photograph of Kwai Chung: white floodlight from the masts, amber lamps along the yard cranes that light their
own orange frames, the white buildings washed cool from below, a few white lamps along the quay cranes' booms."""
import math

import bpy
from mathutils import Vector as V

import civic_paint as P
import vehicle_kit as K
from looks import glowing, strips, SANS
import boat_look as Y

CRANES = {'red': {'crane': (.29, .020, .034), 'houseback': (.29, .020, .034), 'stay': (.20, .03, .04)},
          'navy': {'crane': (.018, .034, .085), 'houseback': (.018, .034, .085), 'stay': (.016, .026, .055)}}
FLOOD, AMBER, WHITE, COOL = (1.0, .90, .72), (1.0, .56, .20), (1.0, .93, .82), (.82, .92, 1.0)
# material: (faded, grime, rust, flaking paint), as ship_age.AGE; boxes have been round the world, the plant is kept up
AGE = {**{f'c_{n}': (.28, .34, .30, .05) for n in ('rust', 'rust2', 'blue', 'navy', 'sky', 'green', 'teal', 'orange', 'red')}, 'c_white': (.10, .34, .34, 0), 'c_grey': (.15, .36, .30, 0),
       'crane': (.16, .30, .10, 0), 'rtg': (.18, .32, .12, 0), 'house': (.05, .30, .10, 0), 'houseroof': (.05, .45, .05, 0), 'mast': (.05, .25, .10, 0), 'wall': (.04, .36, .03, 0), 'wall2': (.05, .40, .03, 0), 'whiteroof': (.05, .40, .05, 0), 'deck': (.10, .6, 0, 0),
       'concrete': (.10, .50, 0, 0), 'concrete2': (.10, .6, 0, 0), 'asphalt': (.15, .45, 0, 0), 'curb': (.1, .5, 0, 0), 'cope': (.10, .55, .10, 0), 'quayface': (.10, .7, .15, 0), 'line': (.15, .45, 0, .18), 'lineyellow': (.2, .45, 0, .18), 'yellow': (.2, .4, .12, .05), 'hatch': (.2, .5, .25, .05), 'shutter': (.2, .4, .05, 0), 'steel': (.05, .3, .05, 0),
       'trailerblue': (.2, .4, .2, .05), 'traileryellow': (.2, .4, .2, .05), 'trailerred': (.2, .4, .2, .05)}


def stains(M):
    """oil and tyre marks where the lorries run: darker, drawn out, on the concrete only."""
    import ship_age
    for n in ('concrete', 'concrete2'):
        if n not in M: continue
        p = M[n].node_tree.nodes['Principled BSDF'].inputs['Base Color']; q = ship_age.Nodes(M[n]); was = p.links[0].from_socket if p.links else tuple(p.default_value)[:3]
        out = q.mix(q.math('MULTIPLY', q.ramp(q.noise(.16, detail=6, rough=.66, off=4), .48, .70), .34), was, (.17, .16, .14)); out = q.mix(q.math('MULTIPLY', q.ramp(q.noise(.05, detail=3, off=19), .46, .62), .25), out, (.44, .42, .37)); q.l.new(out, p)


def names(M, coll, look, T, name):
    """the port's name on the freight station, its letters on the cranes and the tower, the line's on its own green boxes."""
    def paint(n, c, glow):
        m = K.material(n, c, .5)
        if look == 'night': p = m.node_tree.nodes['Principled BSDF']; p.inputs['Emission Color'].default_value = (*c, 1); p.inputs['Emission Strength'].default_value = glow; m.cycles.emission_sampling = 'NONE'
        return m
    navy, red, pale = paint('Sign navy', (.010, .045, .20), .9), paint('Sign red', (.50, .012, .020), 1.2), paint('Sign pale', (.62, .68, .60), .08)
    cut, all_ = {}, {}                                                                                      # each line of lettering is cut once and copied to wherever it stands; one mesh to a colour
    def put(text, font, h, at, right, out, m, w=.02):
        if (text, h) not in cut:
            K.letters(text, font, h, lambda u, v: V((u, v, 0)), m, coll, 'Cut', weight=w, solid=w > 0); o = next(o for o in coll.objects if o.name.startswith('Cut')); bm = o.matrix_world.copy()
            cut[text, h] = [tuple(bm @ v.co) for v in o.data.vertices], [tuple(q.vertices) for q in o.data.polygons]; bpy.data.objects.remove(o)
        vs, fs = cut[text, h]; r, o, c = V(right), V(out), V(at) + V(out) * .07; P_, F_ = all_.setdefault(m.name, (m, [], []))[1:]; k = len(P_)
        P_.extend((c.x + r.x * u, c.y + r.y * u, c.z + v) for u, v, _ in vs); F_.extend(tuple(k + i for i in f) for f in fs)
    def spaced(text, h, pitch, at, right, out, m, w):
        for i, c in enumerate(text): put(c, Y.ZH, h * (.98 if c != '國' else .94), V(at) + V(right) * pitch * (i - (len(text) - 1) / 2), right, out, m, w)
    for a in T.SIGNS:
        kind, p, right, out = a[:4]; p = V(p); up = V((0, 0, 1))
        if kind == 'cfs': spaced('香城國際貨櫃碼頭', 3.5, 5.0, p + up * .95, right, out, navy, .022); put('HEUNG SHING INTERNATIONAL TERMINALS', SANS, 1.35, p - up * 2.15, right, out, red, .008)
        elif kind == 'cfsend': spaced('香城國際', 3.5, 4.5, p + up * .1, right, out, navy, .022)
        elif kind == 'tower': put('HSIT', SANS, 2.3, p, right, out, navy, .01)
        elif kind == 'house': put('HSIT', SANS, 2.2, p + up * .2, right, out, navy, .01); put(f'{a[4]:02d}', SANS, 1.0, p - up * 1.9 + V(right) * 4.6, right, out, red, .01)
        elif kind == 'wall': spaced('香城國際貨櫃碼頭', 1.45, 1.95, p + up * .12, right, out, navy, .018); put('HEUNG SHING INTERNATIONAL TERMINALS', SANS, .56, p - up * 1.12, right, out, red, 0)
        elif kind == 'line': put('香城海運', Y.ZH, 1.05, p + up * .30, right, out, pale, .02); put('HEUNG SHING LINE', SANS, .46, p - up * .62, right, out, pale, .008)

    for n, (m, vs, fs) in all_.items(): me = bpy.data.meshes.new(n); me.from_pydata(vs, [], fs); me.materials.append(m); coll.objects.link(bpy.data.objects.new(n, me))

def lights(M, obs, coll, T, name):
    P.rooms(M, obs, {'pane': 1.0, 'greenglass': 1.0}); strip = strips(coll); k = [0]
    for n, c, e in (('flood', FLOOD, 6.0), ('lampglass', WHITE, 2.6), ('warnlamp', (1.0, .05, .03), 3.0), ('amber', AMBER, 5.0), ('tube', COOL, 2.2)):
        if n in M: glowing(M, n, c, e)
    def spot(at, to, watts, color, size=120, soft=.5, blend=.7):
        k[0] += 1; d = bpy.data.lights.new(f'Flood {k[0]}', 'SPOT'); d.energy = watts; d.color = color; d.spot_size = math.radians(size); d.spot_blend = blend; d.shadow_soft_size = soft
        o = bpy.data.objects.new(d.name, d); o.location = V(at); o.rotation_euler = (V(to) - V(at)).to_track_quat('-Z', 'Y').to_euler(); coll.objects.link(o)
    for x, y, z in T.MASTS: spot((x, y, z + 1.0), (x, y, 0), 240000, FLOOD, 140, 1.2, .9)
    for (x, y, z), d in T.RTGS:                                                                              # the amber lamps under its beams, lighting its own legs and the lane
        for e in (.10, .37, .63, .90):
            for s in (-1, 1): q = V((x + s * 2.6, y, z)) + V(d) * e; spot(q + V((0, 0, -.3)), q - V((s * .6, 0, 20)), 9000, AMBER, 150, .3)
    for (x, y, z), pose in T.CRANES:
        for s in (-1, 1): strip((x + s * 4.0, y + 1.5, 42.0), (x + s * 4.0, y + 23, 42.0), (0, 0, -1), 700, AMBER, .6); strip((x + s * 11.6, y + 2, 14.9), (x + s * 11.6, y + 22.5, 14.9), (-s, 0, .9), 170, AMBER, .5)
        strip((x - 7, y - 5.5, 47), (x + 7, y - 5.5, 47), (0, 1, .55), 420 if pose == 'down' else 110, FLOOD, .6); strip((x + 7.6, y + 10, 46.2), (x + 7.6, y + 21, 46.2), (-1, 0, .7), 30, COOL); strip((x - 7.6, y + 10, 46.2), (x - 7.6, y + 21, 46.2), (1, 0, .7), 30, COOL); strip((x - 4, y + 25.5, 46.2), (x + 4, y + 25.5, 46.2), (0, -1, .7), 26, COOL)
        if pose == 'down': [spot((x + s * 5.3, y - 2.6 - u, 41.6), (x + s * 5.0, y - 2.6 - u, 0), 26000, FLOOD, 120) for s in (-1, 1) for u in (14, 34, 52)]
        else: strip((x - 3, y - 9, 44), (x + 3, y - 9, 44), (0, .12, 1), 90, FLOOD)
    for a in T.GLOWS: strip(*a)


def dress(M, obs, coll, look, T, name):
    P.leaves(M); C = CRANES[T.CRANE]
    for n, c in C.items():
        if n in M: M[n].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*c, 1)
    for n in M:
        if n.split('_')[0] in ('pane', 'greenglass'): P.sky(M[n], (.16, .27, .33) if n[0] == 'p' else (.16, .40, .34), .6)
    if look == 'day': P.indoors(M)
    names(M, coll, look, T, name); stains(M)
    if look == 'night': lights(M, obs, coll, T, name)
    P.weather(M, AGE, ('wall', 'wall2', 'unit', 'hut'), ('deck', 'whiteroof', 'houseroof'), .40)
