"""信德中心 in colour: the signs, the weather on the walls, and the lights after dark (all of them steady)."""
import math
import os

import bpy
from mathutils import Vector as V

import vehicle_kit as K
import boat_look as Y
import city
import ship_age
from ship_kit import Face

LIT = ('warm', 'cool', 'dim')                             # a room's light, seen through its panes
# material: (faded, grime, rust, flaking paint), as ship_age.AGE. Kept up, but forty years by the sea.
AGE = {'red': (.30, .55, .22, .10), 'metal': (.10, .55, .12, 0), 'white': (.05, .55, .10, 0), 'para': (.10, .70, .05, 0), 'deck': (.15, .75, 0, 0), 'stone': (.08, .45, 0, 0), 'plant': (.10, .6, .15, 0), 'infill': (.2, .5, 0, 0),
       'quay': (.1, .8, .1, 0), 'pile': (.1, .8, .2, 0), 'blue': (.35, .5, .35, .15), 'green': (.35, .6, .15, .15), 'brown': (.25, .6, .05, .05), 'yellow': (.30, .5, .40, .15), 'pad': (.45, .7, 0, 0), 'mark': (.1, .5, 0, .08), 'ring': (.3, .5, 0, .08), 'vault': (.2, .5, .1, 0), 'rail': (.3, .4, .3, .1), 'grid': (.1, .6, .1, 0), 'steel': (.1, .5, .5, 0),
       'louvre': (.15, .35, 0, 0), 'street': (.1, .6, 0, 0), 'board': (.15, .2, 0, 0)}
WARM, COOL, TUBE = (1.0, .72, .40), (.86, .95, 1.0), (.90, 1.0, .96)
SONG = next((p for p in ('/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf') if os.path.exists(p)), Y.ZH)
SANS = next((p for p in ('/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf') if os.path.exists(p)), Y.ZH)


def floor(rnd, cols):
    """which panes of an office floor are lit after hours: a whole floor now and then, else a few rooms."""
    full, out, i = rnd.random(), [], 0
    share = .92 if full < .16 else .10 if full > .72 else .42; tone = 'cool' if rnd.random() < .55 else 'warm'
    while len(out) < cols:
        n = rnd.randint(2, 6); on = rnd.random() < share; k = tone if rnd.random() < .8 else 'dim'
        out += [k if on else None] * n
    return out[:cols]


def ground():
    """the towers stand on a pavement, not in the sea the boats are photographed on."""
    Y.ship_night.water = lambda shift=0, base=None: K.material('Ground', (.17, .175, .175), .9)


def signs(M, coll, T, look):
    def paint(n, c, glow, rough=.5):
        m = K.material(n, c, rough)
        if look == 'night': p = m.node_tree.nodes['Principled BSDF']; p.inputs['Emission Color'].default_value = (*c, 1); p.inputs['Emission Strength'].default_value = glow; m.cycles.emission_sampling = 'NONE'
        return m
    white, teal, red = paint('Sign white', (.82, .80, .74), .85), paint('Sign teal', (.015, .36, .32), .75), paint('Sign red', (.55, .02, .03), 1.6)
    k = [0]

    def put(text, font, h, at, right, out, m, weight=0.0):
        k[0] += 1; f = Face(None, at, right, out); place = lambda u, v: f.p(u, v)
        K.letters(text, font, h, place, m, coll, f'Sign {k[0]}', weight=weight, solid=weight > 0)

    x, y, w, d = T.WEST; cx, cy, z = x + w / 2, y + d / 2, T.DECK + T.TOP - 1.1 + 8.7
    for s in (-1, 1):
        put('SHUN TAK', SONG, 3.05, (cx, cy + s * 7.36, z), (-s, 0, 0), (0, s, 0), white)
        put('信德', Y.ZH, 5.0, (cx + s * 13.46, cy, z), (0, s, 0), (s, 0, 0), white, .02)
    f = lambda u, v, o: (T.PX1 + o, u, v)
    put('信德中心', Y.ZH, 1.45, f(35.3, 13.0, .96), (0, 1, 0), (1, 0, 0), teal, .03); put('Shun Tak Centre', SONG, 1.0, f(35.3, 11.4, .96), (0, 1, 0), (1, 0, 0), teal)
    put('港澳碼頭', Y.ZH, .95, f(16.6, 3.58, .06), (0, 1, 0), (1, 0, 0), red, .03); put('Macau Ferry Terminal', SANS, .68, f(23.0, 3.70, .06), (0, 1, 0), (1, 0, 0), red)


def sky(m):
    """the glass mirrors a sky with clouds in it: broad paler patches, drawn out sideways."""
    p = m.node_tree.nodes['Principled BSDF']; c = tuple(p.inputs['Base Color'].default_value)[:3]; q = ship_age.Nodes(m)
    a = q.ramp(q.noise(.055, (1, 1, 1.5), 4, .55, off=9), .46, .68); out = q.mix(q.math('MULTIPLY', a, .55), c, (.25, .36, .43)); b = q.ramp(q.z, 20, 145, 0, .30)
    out = q.mix(b, out, (.11, .27, .42)); w = q.math('MULTIPLY', q.ramp(q.noise(.55, (1, 1, .05), 5, .65, off=5), .46, .70), .42); q.l.new(q.mix(w, out, (.10, .15, .18)), p.inputs['Base Color'])


def glowing(M, n, c, s):
    p = M[n].node_tree.nodes['Principled BSDF']; p.inputs['Emission Color'].default_value = (*c, 1); p.inputs['Emission Strength'].default_value = s; M[n].cycles.emission_sampling = 'NONE'


def strips(coll):
    k = [0]

    def strip(a, c, to, per, color, w=.5):
        """a long lamp from a to c shining along `to`; per: watts a metre."""
        from mathutils import Matrix
        a, c, to = V(a), V(c), V(to).normalized(); L = (c - a).length; k[0] += 1
        d = bpy.data.lights.new(f'Lamp {k[0]}', 'AREA'); d.color = color; d.energy = per * L; d.shape = 'RECTANGLE'; d.size = L; d.size_y = w
        o = bpy.data.objects.new(d.name, d); coll.objects.link(o); o.location = (a + c) / 2; o.visible_camera = o.visible_glossy = False
        x = (c - a).normalized(); z = -to; y = z.cross(x).normalized(); z = x.cross(y); o.rotation_euler = Matrix((x, y, z)).transposed().to_euler()
    return strip


def night(M, obs, coll, T):
    for g in ('pane', 'pane2', 'pane3'):
        f = {'pane': 1.0, 'pane2': 1.2, 'pane3': .75}[g]
        glowing(M, g + '_warm', WARM, .74 * f); glowing(M, g + '_cool', COOL, .56 * f); glowing(M, g + '_dim', WARM, .22 * f)
    glowing(M, 'smoke', (1.0, .78, .50), .62); glowing(M, 'green', (.9, 1.0, .97), .75); glowing(M, 'board', (.60, .015, .025), .75)
    for n, o in obs.items():
        if n in ('smoke', 'green', 'board') or '_' in n: o.visible_diffuse = False
    Y.ship_night.dusk(bpy.context.scene);     strip = strips(coll)
    D = T.DECK
    for box in (T.EAST, T.WEST):
        for o, right, out, L, n in T.faces(box):
            o, r, u = V(o), V(right), V(out); at = lambda p, z, q: o + r * p + V((0, 0, z)) + u * q
            strip(at(0, .6, 5), at(L, .6, 5), -u * .55 + V((0, 0, 1)), 34, WARM)                        # up the red frame
            for z in (T.MID0 - .2, T.GLASS + .1): strip(at(0, z, 2.2), at(L, z, 2.2), -u * .8 + V((0, 0, 1)), 15, WARM)
            for z in (2.8, 6.0, 9.4): strip(at(1, z + .1, -1.5), at(L - 1, z + .1, -1.5), u * .5 - V((0, 0, 1)), 9, TUBE)   # the car decks in it
    x0, x1 = T.EAST[2] + 3, T.WEST[0] - 3
    for z in (3.3, 6.8): strip((x0, 21.5, D + z), (x1, 21.5, D + z), (0, -.3, -1), 14, TUBE); strip((x0, 55.5, D + z), (x1, 55.5, D + z), (0, .3, -1), 14, TUBE)
    strip((x0 + 15, 20.5, D + 7.6), (x1 - 12, 20.5, D + 7.6), (0, 1, .5), 4, TUBE)
    # the street floor, and the podium's walls washed from their feet
    for a, c, n in (((T.PX0 + 2, T.PY0 + 3.5), (T.WING[0], T.PY0 + 3.5), (0, -1)), ((T.WING[1], T.PY0 + 3.5), (T.PX1 - 2, T.PY0 + 3.5), (0, -1)), ((T.WING[0], 9.6), (T.WING[1], 9.6), (0, -1)), ((T.PX0 + 2, T.PY1 - 3), (T.PX1 - 2, T.PY1 - 3), (0, 1)),
                    ((T.PX1 - 3.5, T.PY0 + 2), (T.PX1 - 3.5, T.PY1 - 2), (1, 0)), ((T.PX0 + 3.5, T.PY0 + 2), (T.PX0 + 3.5, T.PY1 - 2), (-1, 0))):
        strip((*a, 6.1), (*c, 6.1), (n[0] * .35, n[1] * .35, -1), 26, WARM)
    for a, c in ((T.PX0, T.WING[0]), (T.WING[1], T.PX1)): strip((a, T.PY0 - 4, 5.5), (c, T.PY0 - 4, 5.5), (0, 1, 1.1), 22, COOL)
    strip((T.PX1 + 9, 29, 12), (T.PX1 + 9, 41.6, 12), (-1, 0, .1), 50, COOL, 2); strip((T.PX1 + 3.2, T.PY0, 6), (T.PX1 + 3.2, T.PY1, 6), (-1, 0, .9), 10, COOL)
    strip((T.WING[0], 4, 6), (T.WING[1], 4, 6), (0, 1, .7), 10, WARM); strip((T.PX0, T.PY1 + 4, 5.5), (T.PX1, T.PY1 + 4, 5.5), (0, -1, 1.0), 12, WARM)
    red = K.material('Beacon', (1, .03, .02), .4, emit=9.0); red.cycles.emission_sampling = 'NONE'      # one at the head of each mast, burning steadily
    for x, y, z in ((23.55, 25.55, T.DECK + T.TOP + 16.4), (178.75, 29.85, T.DECK + T.TOP + 17.9)):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=6, radius=.45, location=(x, y, z)); o = bpy.context.object; o.data.materials.append(red)
        for c in list(o.users_collection): c.objects.unlink(o)
        coll.objects.link(o)


def pier_signs(M, coll, look, F):
    """the helicopter company's name on the black box, a helicopter beside it."""
    from ship_kit import Batch
    m = K.material('Sign heli', (.80, .80, .76), .5); gold = K.material('Sign gold', (.72, .42, .06), .5)
    for q, g in ((m, 1.6), (gold, 1.5)):
        if look == 'night': p = q.node_tree.nodes['Principled BSDF']; p.inputs['Emission Color'].default_value = p.inputs['Base Color'].default_value; p.inputs['Emission Strength'].default_value = g; q.cycles.emission_sampling = 'NONE'
    f = Face(None, (0, -96.24, 0), (1, 0, 0), (0, -1, 0))
    K.letters('香城直升機', Y.ZH, 2.35, lambda u, v: f.p(64.3 + u, 31.9 + v), m, coll, 'Heli name', weight=.03, solid=True); K.letters('HEUNG SHING HELI', SANS, .98, lambda u, v: f.p(64.3 + u, 28.9 + v), m, coll, 'Heli name 2', solid=False)
    b = Batch(); g = Face(b, (53.7, -96.22, 30.7), (1, 0, 0), (0, -1, 0)); P = lambda pts, k='sign': b.poly(k, [g.p(u * .95, v * 1.0, .03) for u, v in pts])
    t = [math.pi * 2 * k / 20 for k in range(20)]; P([(-.55 + 1.15 * math.cos(a), .72 * math.sin(a)) for a in t]); P([(.1, -.15), (2.3, .18), (2.3, .40), (.1, .55)]); P([(2.05, .15), (2.45, .15), (2.75, 1.0), (2.4, 1.0)])      # body, boom, fin
    P([(-2.6, 1.15), (2.0, 1.15), (2.0, 1.33), (-2.6, 1.33)]); P([(-.45, .6), (-.15, .6), (-.15, 1.2), (-.45, 1.2)]); P([(-1.55, -1.12), (.55, -1.12), (.55, -.95), (-1.55, -.95)]); P([(-1.1, -1.0), (-.95, -1.0), (-.85, -.6), (-1.0, -.6)]); P([(.0, -1.0), (.15, -1.0), (.05, -.5), (-.1, -.5)])   # rotor, mast, skids
    P([(-2.3, -1.75), (2.5, -1.75), (2.9, -1.50), (-1.9, -1.50)], 'gold'); b.write({'sign': m, 'gold': gold}, coll)


def pier_night(M, obs, coll, F):
    for g, f in (('pane', 1.0), ('pane2', 1.2), ('pane3', .75)):
        for t, c, e in (('warm', WARM, .74), ('cool', COOL, .56), ('dim', WARM, .22)):
            if f'{g}_{t}' in M: glowing(M, f'{g}_{t}', c, e * f)
    glowing(M, 'smoke', (1.0, .80, .52), .70); glowing(M, 'vault', (.75, .95, 1.0), .16)
    for n, o in obs.items():
        if n in ('smoke', 'vault') or '_' in n: o.visible_diffuse = False
    Y.ship_night.dusk(bpy.context.scene); strip = strips(coll); Q = F.Q
    # the quays: a lamp at each mast, tubes along the covered ways and under the halls
    for x, y in ((-13, -93), (-11, -76), (202, -93), (199, -75), (-13, -183), (209, -182)): strip((x - 1, y, Q + 16.8), (x + 1, y, Q + 16.8), (0, 0, -1), 900, WARM, 1.6)
    for y, s in ((F.HY0 + 1.2, -1), (F.HY1 - 1.2, 1)): strip((F.HX0 + 4, y, 10.5), (F.HX1 - 4, y, 10.5), (0, s * .45, -1), 24, TUBE)
    for y, s in ((F.OY0 + 2, -1), (F.OY1 - 2, 1)): strip((F.OX0 + 4, y, 6.8), (F.OX1 - 4, y, 6.8), (0, s * .45, -1), 20, TUBE)
    # the terminal's belt washed from below, its upper storey, the glazed bridges
    strip((F.HX0, F.HY0 - 4, 8), (F.HX1, F.HY0 - 4, 8), (0, 1, 1.5), 17, COOL); strip((F.HX0, F.HY1 + 4, 8), (F.HX1, F.HY1 + 4, 8), (0, -1, 1.5), 15, COOL)
    for x, s in ((F.HX0 - 4, 1), (F.HX1 + 4, -1)): strip((x, F.HY0, 9), (x, F.HY1, 9), (s, 0, 1.3), 18, WARM)
    for a, c in ((22, 47), (97, 169)): strip((a, -98.6, 21.4), (c, -98.6, 21.4), (0, 1, .5), 15, WARM); strip((a, -66.4, 21.4), (c, -66.4, 21.4), (0, -1, .5), 12, WARM)
    strip((50, -100.5, 25), (71, -100.5, 25), (0, 1, .8), 26, COOL); strip((F.OX0 + 4, F.OY0 - 3, 7.5), (F.OX1 - 4, F.OY0 - 3, 7.5), (0, 1, .7), 9, COOL); strip((F.OX0 + 4, F.OY1 + 3, 7.5), (F.OX1 - 4, F.OY1 + 3, 7.5), (0, -1, .7), 9, COOL)
    # the helipad: floodlit from its edges, green lamps round it, all steady
    x0, x1, y0, y1, z = F.PAD
    for a, c, to in (((x0 + 2, y0 + .5), (x1 - 2, y0 + .5), (0, 1, -.10)), ((x0 + 2, y1 - .5), (x1 - 2, y1 - .5), (0, -1, -.10))): strip((*a, z + 1.6), (*c, z + 1.6), to, 30, COOL, .4)
    strip((x0 + 3, -80, z - 2.5), (x1 - 3, -80, z - 2.5), (0, 0, -1), 20, WARM, 8)
    # the office tower's white stairs and green fins
    for x, y, to in ((48, -198, (.1, 1, .9)), (66, -198, (-.1, 1, .9))): strip((x - 7, y, 5), (x + 7, y, 5), to, 70, COOL)
    strip((39, -158, 12), (75, -158, 12), (0, -1, 1.2), 45, WARM); strip((36, -173, 12), (36, -160, 12), (1, 0, 1.3), 40, WARM); strip((78, -173, 12), (78, -160, 12), (-1, 0, 1.3), 40, WARM)
    lamp, red = K.material('Pad lamp', (.1, 1, .45), .4, emit=7.0), K.material('Beacon', (1, .03, .02), .4, emit=9.0); k = 0
    for m in (lamp, red): m.cycles.emission_sampling = 'NONE'
    pts = [(x0 + 1 + (x1 - x0 - 2) * i / 12, y, z + .25, .32, lamp) for i in range(13) for y in (y0 + .9, y1 - .9)] + [(x, y0 + 1 + (y1 - y0 - 2) * i / 4, z + .25, .32, lamp) for i in range(1, 4) for x in (x0 + 1, x1 - 1)] + [(57, -183, 35.6, .45, red)]
    for x, y, h, rad, m in pts:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=5, radius=rad, location=(x, y, h)); o = bpy.context.object; o.data.materials.append(m)
        for c in list(o.users_collection): c.objects.unlink(o)
        coll.objects.link(o)


def dress(M, obs, coll, look, T):
    if hasattr(T, 'HX0'): pier_signs(M, coll, look, T)
    else: signs(M, coll, T, look)
    if look == 'night':
        glowing(M, 'lamp', (1.0, .80, .50), 2.2)
        for k, at in enumerate(dict.fromkeys(city.LAMPS)):                                                 # the street lamps, each its pool on the pavement
            d = bpy.data.lights.new(f'Street {k}', 'SPOT'); d.energy = 1500; d.color = WARM; d.spot_size = math.radians(140); d.spot_blend = .8; d.shadow_soft_size = .4; o = bpy.data.objects.new(d.name, d); o.location = V(at) - V((0, 0, .15)); coll.objects.link(o)
        (pier_night(M, obs, coll, T) if hasattr(T, 'HX0') else night(M, obs, coll, T))
    for n in M:
        if n.startswith('pane') and not hasattr(T, 'HX0'): sky(M[n])
    ship_age.age(M, .9, AGE, ()); city.dress(M); city.weather(M, ('metal', 'white', 'para', 'stone', 'plant', 'louvre', 'infill', 'red', 'hut', 'unit', 'board', 'grid', 'brown', 'green', 'blue', 'yellow', 'pile'), ('deck', 'street', 'pave', 'curb', 'quay', 'pad'))
