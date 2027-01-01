"""信德中心 in colour: the signs, the weather on the walls, and the lights after dark (all of them steady)."""
import math
import os

import bpy
from mathutils import Vector as V

import vehicle_kit as K
import boat_look as Y
import ship_age
from ship_kit import Face

LIT = ('warm', 'cool', 'dim')                             # a room's light, seen through its panes
# material: (faded, grime, rust, flaking paint), as ship_age.AGE. Kept up, but forty years by the sea.
AGE = {'red': (.14, .36, .10, .05), 'metal': (.10, .55, .12, 0), 'white': (.05, .55, .10, 0), 'para': (.10, .70, .05, 0), 'deck': (.15, .75, 0, 0), 'stone': (.08, .45, 0, 0), 'plant': (.10, .6, .15, 0), 'infill': (.2, .5, 0, 0),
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
    a = q.ramp(q.noise(.055, (1, 1, 1.5), 4, .55, off=9), .46, .68); out = q.mix(q.math('MULTIPLY', a, .55), c, (.34, .43, .51)); b = q.ramp(q.z, 20, 145, 0, .30)
    q.l.new(q.mix(b, out, (.15, .31, .48)), p.inputs['Base Color'])


def glowing(M, n, c, s):
    p = M[n].node_tree.nodes['Principled BSDF']; p.inputs['Emission Color'].default_value = (*c, 1); p.inputs['Emission Strength'].default_value = s; M[n].cycles.emission_sampling = 'NONE'


def night(M, obs, coll, T):
    for g in ('pane', 'pane2', 'pane3'):
        f = {'pane': 1.0, 'pane2': 1.2, 'pane3': .75}[g]
        glowing(M, g + '_warm', WARM, .74 * f); glowing(M, g + '_cool', COOL, .56 * f); glowing(M, g + '_dim', WARM, .22 * f)
    glowing(M, 'smoke', (1.0, .78, .50), .62); glowing(M, 'green', (.9, 1.0, .97), .75); glowing(M, 'board', (.60, .015, .025), .75)
    for n, o in obs.items():
        if n in ('smoke', 'green', 'board') or '_' in n: o.visible_diffuse = False
    Y.ship_night.dusk(bpy.context.scene); k = [0]

    def strip(a, c, to, per, color, w=.5):
        """a long lamp from a to c shining along `to`; per: watts a metre."""
        from mathutils import Matrix
        a, c, to = V(a), V(c), V(to).normalized(); L = (c - a).length; k[0] += 1
        d = bpy.data.lights.new(f'Lamp {k[0]}', 'AREA'); d.color = color; d.energy = per * L; d.shape = 'RECTANGLE'; d.size = L; d.size_y = w
        o = bpy.data.objects.new(d.name, d); coll.objects.link(o); o.location = (a + c) / 2; o.visible_camera = o.visible_glossy = False
        x = (c - a).normalized(); z = -to; y = z.cross(x).normalized(); z = x.cross(y); o.rotation_euler = Matrix((x, y, z)).transposed().to_euler()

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


def dress(M, obs, coll, look, T):
    signs(M, coll, T, look)
    if look == 'night': night(M, obs, coll, T)
    for n in M:
        if n.startswith('pane'): sky(M[n])
    ship_age.age(M, .8, AGE, ())
