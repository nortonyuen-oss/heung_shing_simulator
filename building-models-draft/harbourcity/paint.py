"""海港城 in colour: the sign and the big screen, the weather on the walls, and the lights after dark (all of them steady)."""
import math

import bpy
from mathutils import Vector as V

import vehicle_kit as K
import boat_look as Y
import city
import looks
import ship_age
from looks import COOL, TUBE, WARM, glowing, strips
from ship_kit import Batch, Face

# material: (faded, grime, rust, flaking paint), as ship_age.AGE. The pier is of 1966, the towers of the nineties, the terraces new.
AGE = {**{k: looks.AGE[k] for k in ('deck', 'plant', 'quay', 'pile', 'brown', 'steel', 'louvre', 'mark', 'stone')}, 'white': (.03, .35, .04, 0), 'wall': (.06, .45, .14, .05), 'fin': (.06, .48, .16, .04), 'frame': (.10, .50, .45, .08), 'tarmac': (.2, .75, 0, 0), 'paving': (.1, .6, 0, 0), 'road': (.1, .6, 0, 0),
       'pink': (.25, .50, .03, 0), 'pink2': (.25, .55, .03, 0), 'band': (.15, .45, .04, 0), 'belt': (.1, .5, .05, 0), 'shutter': (.2, .7, .15, .05), 'sail': (.05, .35, 0, 0), 'lime': (.2, .25, 0, 0), 'lime2': (.2, .25, 0, 0), 'panel': (.2, .3, 0, 0), 'awn1': (.35, .5, 0, 0), 'awn2': (.35, .5, 0, 0), 'awn3': (.35, .5, 0, 0), 'awn4': (.35, .5, 0, 0), 'tan': (.15, .75, 0, 0), 'flag': (.25, .2, 0, 0)}
WALLS = 'granite', 'granite2', 'step', 'pink', 'pink2', 'band', 'belt', 'shutter', 'plant', 'stone', 'hut', 'unit', 'pile', 'louvre', 'brown'
ROOFS = 'tarmac', 'tan', 'deck', 'road', 'paving', 'quay', 'pave'
GLASS = {'bronze': (.17, .17, .18), 'bronze2': (.19, .18, .17), 'deep': (.20, .30, .38), 'deep2': (.20, .30, .38), 'sea': (.16, .38, .32), 'sea2': (.18, .42, .36), 'sea3': (.10, .26, .22), 'tint': (.14, .30, .30), 'tint2': (.16, .36, .34), 'glass': (.34, .50, .62), 'glass2': (.38, .54, .64), 'glass3': (.26, .42, .54)}

ROUND = {'glass': (.16, .30, .33), 'glass2': (.20, .36, .39), 'glass3': (.26, .44, .47)}                # behind the round windows: dark teal


def sky(m, pale):
    """the glass mirrors clouds: broad paler patches, and more of the sky the higher it is."""
    p = m.node_tree.nodes['Principled BSDF']; c = tuple(p.inputs['Base Color'].default_value)[:3]; q = ship_age.Nodes(m)
    out = q.mix(q.math('MULTIPLY', q.ramp(q.noise(.055, (1, 1, 1.5), 4, .55, off=9), .46, .68), .55), c, pale); out = q.mix(q.ramp(q.z, 20, 130, 0, .30), out, tuple(v * .9 for v in pale)); q.l.new(out, p.inputs['Base Color'])


def heights(m, top):
    p = m.node_tree.nodes['Principled BSDF'].inputs['Base Color']; q = ship_age.Nodes(m); was = p.links[0].from_socket
    low = q.mix(q.math('MULTIPLY', q.math('SUBTRACT', 1, q.ramp(q.z, 10, top * .55)), q.math('ADD', .35, q.math('MULTIPLY', q.ramp(q.noise(.05, (1, 1, .22), 3, .5, off=4), .45, .56), .5))), was, (.045, .085, .13))
    q.l.new(q.mix(q.ramp(q.z, top * .45, top, 0, .45), low, (.34, .44, .51)), p)


def lawn(m, k=.5):
    p = m.node_tree.nodes['Principled BSDF']; c = tuple(p.inputs['Base Color'].default_value)[:3]; q = ship_age.Nodes(m); q.l.new(q.mix(q.ramp(q.noise(1.4, detail=5, rough=.75), .34, .66), tuple(v * k for v in c), tuple(v * 1.35 for v in c)), p.inputs['Base Color'])


def lit(m, s):
    p = m.node_tree.nodes['Principled BSDF']; c = p.inputs['Base Color']; e = p.inputs['Emission Color']; p.inputs['Emission Strength'].default_value = s; m.cycles.emission_sampling = 'NONE'
    if c.links: m.node_tree.links.new(c.links[0].from_socket, e)
    else: e.default_value = c.default_value


def screen(coll, look, x0, x1, y, z0, z1):
    """a harbour sunset on the big screen: no one's advertisement."""
    m = K.material('Sunset', (.5, .2, .2), .35); q = ship_age.Nodes(m); h = z1 - z0; p = m.node_tree.nodes['Principled BSDF']; out = q.mix(q.ramp(q.z, z0 + h * .28, z0 + h * .62), (.95, .42, .10), (.62, .13, .24)); out = q.mix(q.ramp(q.z, z0 + h * .55, z1), out, (.10, .09, .32))
    out = q.mix(q.math('MULTIPLY', q.ramp(q.noise(.35, (1, 1, 5), 4, .6), .48, .68), .5), out, (1.0, .62, .34)); q.l.new(out, p.inputs['Base Color'])
    sea, town = K.material('Sunset sea', (.30, .12, .13), .35), K.material('Sunset town', (.035, .025, .06), .5); b = Batch(); g = Face(b, (x1, y, 0), (-1, 0, 0), (0, 1, 0)); w = x1 - x0; R = lambda n, u0, u1, a, c, d: b.poly(n, [g.p(u, v, d) for u, v in ((u0, a), (u1, a), (u1, c), (u0, c))])
    R('a', 0, w, z0, z1, 0); R('b', 0, w, z0, z0 + h * .24, .02); u = 0
    for k, t in enumerate((.1, .16, .12, .22, .18, .3, .17, .24, .5, .2, .28, .19, .34, .22, .16, .25, .42, .2, .15, .26, .13, .18, .1, .14)): R('c', u, u + w / 24 - .06, z0 + h * .22, z0 + h * (.24 + t * .8), .03); u += w / 24
    for n in (m, sea, town):
        if look == 'night': lit(n, 1.25)
    b.write({'a': m, 'b': sea, 'c': town}, coll)


def terminal_signs(coll, look, T):
    x0, x1, y = T.LAND + .6, -.6, T.W - .4; m = K.material('Sign white', (.86, .86, .84), .5)
    if look == 'night': lit(m, 1.5)
    f = Face(None, ((x0 + x1) / 2, y + .09, 14.5), (-1, 0, 0), (0, 1, 0))
    K.letters('HARBOUR CITY', looks.SANS, .88, lambda u, v: f.p(u - 2.6, v - .02), m, coll, 'Sign en'); K.letters('海港城', Y.ZH, 1.0, lambda u, v: f.p(u + 5.2, v), m, coll, 'Sign zh', weight=.02, solid=True)
    screen(coll, look, x0 + .5, x1 - .5, y + .01, 16.0, 20.8)


def beads(coll, name, color, glow, pts):
    m = K.material(name, color, .4, emit=glow); m.cycles.emission_sampling = 'NONE'; b = Batch(); [b.ball('x', p, r) for p, r in pts]; b.write({'x': m}, coll)


def spots(coll, pts, watts, color, angle=130):
    for k, (at, to) in enumerate(pts):
        d = bpy.data.lights.new(f'Spot {k}', 'SPOT'); d.energy = watts; d.color = color; d.spot_size = math.radians(angle); d.spot_blend = .8; d.shadow_soft_size = .3; o = bpy.data.objects.new(d.name, d); o.location = at; o.rotation_euler = V(to).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = o.visible_glossy = False; coll.objects.link(o)


def shop(rnd, n):
    """a shopping mall's windows at night: nearly all of them lit."""
    k = rnd.random(); return ['cool' if k < .30 else 'warm' if k < .84 else 'dim' if k < .93 else None] * n


def windows(M, obs, kinds, plain):
    for g, f in kinds.items():
        for t, c, e in (('warm', WARM, .74), ('cool', COOL, .56), ('dim', WARM, .22)):
            if f'{g}_{t}' in M: glowing(M, f'{g}_{t}', c, e * f)
    for n, (c, e) in plain.items(): glowing(M, n, c, e)
    for n, o in obs.items():
        if n in plain or '_' in n: o.visible_diffuse = False
    Y.ship_night.dusk(bpy.context.scene)


def terminal_night(M, obs, coll, T):
    windows(M, obs, {'tint': 1.0, 'tint2': 1.2, 'pane2': 1.3}, {'smoke': (WARM, .7)}); strip = strips(coll); q, violet = T.Q, (1.0, .22, .78)
    for s, y, a0 in ((-1, 8.6, 24.0), (1, 64.8, 2.0)):
        a, c = a0 + 1, T.X1 - 1
        strip((a, y + s * 1.0, 11.0), (c, y + s * 1.0, 11.0), (0, -s * .9, 1), 14, violet)              # the columns, washed violet from their feet
        n = int((c - a) / 15.24) + 1; x = [T.X1 - 15.24 * k + 1 for k in range(1, n + 1) if T.X1 - 15.24 * k > a + 1]; spots(coll, [((u, y + s * 2.2, 19.2), (0, -s * .75, 1)) for u in x], 1800, (.95, .97, 1.0), 120); beads(coll, f'Flood {s}', (.95, .97, 1.0), 6, [((u, y + s * .55, 20.0), .28) for u in x])
        strip((a, y + s * 1.2, 8.6), (c, y + s * 1.2, 8.6), (0, s * .5, -1), 9, WARM)                                        # under the eaves of the sheds
    for x in (20, 60, 118, 158, 196, 236, 274): strip((x - .1, 22.6, 32.7), (x - .1, 25.8, 32.7), (0, 0, -1), 620, WARM, 1.2)                 # the car park's masts
    strip((147, 44, 24.5), (292, 44, 24.5), (0, .5, 1), 9, COOL); strip((150, 46.5, 28.3), (290, 46.5, 28.3), (0, 0, -1), 7, TUBE)
    # the terraces: a line of light under every edge, as on the real ones
    line = []
    for (z, x1), (lo, hi) in zip(T.SLABS, ((T.EN, T.ES),) * 3 + ((T.EN, 28.5),)):
        line += [((T.EX, lo - .04, z - .32), (x1, lo - .04, z - .32)), ((x1 + .04, lo, z - .32), (x1 + .04, hi, z - .32)), ((x1, T.ES + .04, z - .32), (T.EX, T.ES + .04, z - .32))]
        strip((T.EX + 1, T.EN + 1.4, z - 1.35), (x1 - 2, T.EN + 1.4, z - 1.35), (0, .5, -1), 10, COOL); strip((T.EX + 1, T.ES - 1.4, z - 1.35), (x1 - 2, T.ES - 1.4, z - 1.35), (0, -.5, -1), 10, COOL); strip((x1 - 1.6, lo + 1, z - 1.35), (x1 - 1.6, hi - 1, z - 1.35), (-.4, 0, -1), 16, WARM)
    line += [((349.04, 41, 25.68), (349.04, 64, 25.68))]; strip((347.4, 42, 24.65), (347.4, 63, 24.65), (-.4, 0, -1), 16, WARM)
    m = K.material('Edge light', (.80, .92, 1.0), .4, emit=1.9); m.cycles.emission_sampling = 'NONE'; b = Batch(); [b.tube('x', [a, c], .13, 4) for a, c in line]; b.write({'x': m}, coll)
    strip((366, 1.6, 8.5), (366, 66, 8.5), (1, 0, -.35), 9, WARM); strip((337, 29, 27), (337, 41, 27), (1, 0, -.8), 20, WARM)
    # the drum, the porch, the quays
    cx, cy, r, h = T.DRUM; spots(coll, [((cx + (r + 5) * math.cos(a), cy + (r + 5) * math.sin(a), 2), (-math.cos(a), -math.sin(a), .9)) for a in [math.pi * 2 * k / 8 for k in range(8)]], 700, WARM); spots(coll, [((cx, cy, h + 7), (0, 0, -1))], 900, WARM, 150)
    strip((-9.5, 63.5, 13.2), (-9.5, 73, 13.2), (0, 0, -1), 110, WARM, 9); strip((-18, 79, 9), (-1, 79, 9), (0, -1, .5), 20, COOL); strip((4, 72, 9), (23, 72, 9), (0, -1, .6), 14, WARM)
    strip((-17, 3, 9), (22, 3, 9), (0, 1, .5), 14, WARM); strip((-24, 8, 7), (-24, 66, 7), (1, 0, .8), 12, WARM)
    beads(coll, 'Beacon', (1, .03, .02), 9, [((330, 55, 35.2), .35), ((147.1, 51.5, 39.6), .35), ((291.8, 51.5, 39.6), .35)])


def gateway_night(M, obs, coll, T):
    windows(M, obs, {'deep': .9, 'deep2': 1.1, 'sea': .9, 'sea2': 1.1, 'sea3': .7}, {'smoke': (WARM, .85)}); strip = strips(coll)
    for (cx, cy), a, z in ((T.D1, T.A, 20), (T.D2, T.A, 20), (T.G, 32.5, 18.5)):
        for s in (-1, 1):
            strip((cx - a + 5, cy + s * 18.5, z), (cx + a - 5, cy + s * 18.5, z), (0, s * .3, -1), 16, WARM); strip((cx - a + 8, cy + s * 23.5, T.TOP - 9), (cx + a - 8, cy + s * 23.5, T.TOP - 9), (0, -s * .8, 1), 15, WARM); strip((cx + s * (a + 2.6), cy - 13, T.TOP - 9), (cx + s * (a + 2.6), cy + 13, T.TOP - 9), (-s * .8, 0, 1), 15, WARM)
            strip((cx - a + 6, cy + s * 24.5, 21.5), (cx + a - 6, cy + s * 24.5, 21.5), (0, -s * .55, 1), 16, WARM)
        strip((cx - 20, cy, T.TOP + 4), (cx + 20, cy, T.TOP + 4), (0, 0, -1), 5, COOL, 8)
    x0, x1, y0, y1, z0, z1 = T.GATE[0]
    for a, c in ((x0 + 1, 52), (86, x1 - 1)): strip((a, y0 - 5, 19), (c, y0 - 5, 19), (0, 1, 1.25), 85, WARM)
    strip((54, 15, 19), (84, 15, 19), (0, .35, 1), 60, WARM); strip((55, 26, 53), (83, 26, 53), (0, 0, -1), 18, WARM, 6)
    # the mall: its walls from above the pavement, the glass halls, the road
    for a, c in ((0, 30), (30, 105), (105, 152), (152, 240)): strip((a + .5, T.FRONT - 4.5, 7), (c - .5, T.FRONT - 4.5, 7), (0, 1, 1.0), 20, WARM); strip((a + .5, T.BACK + 4.5, 7), (c - .5, T.BACK + 4.5, 7), (0, -1, 1.0), 16, WARM)
    for a, c in ((0, 30), (30, 105), (105, 152), (152, 240)): strip((a + .5, T.FRONT + 1.5, 8.7), (c - .5, T.FRONT + 1.5, 8.7), (0, -.45, -1), 15, WARM); strip((a + .5, T.BACK - 1.2, 8.7), (c - .5, T.BACK - 1.2, 8.7), (0, .45, -1), 13, WARM)
    for x, s in ((-4, 1), (T.LEN + 4, -1)): strip((x, 16, 6), (x, 62, 6), (s, 0, 1), 16, WARM)
    beads(coll, 'Beacon', (1, .03, .02), 9, [((cx + 14, cy, T.TOP + d), .45) for (cx, cy), d in ((T.D1, 9.5), (T.D2, 9.5), (T.G, 11.2))])


def centre_night(M, obs, coll, T):
    windows(M, obs, {'bronze': .95, 'bronze2': 1.05, 'tint': 1.0, 'tint2': 1.15}, {'lime': ((.55, .58, .16), .26), 'lime2': ((.80, .76, .34), .34), 'smoke': (WARM, .5)}); strip = strips(coll); rose = (1.0, .50, .56)
    # a pale rose line round the top of the walls, and a wash up the ends of the two arms
    m = K.material('Edge light', rose, .4, emit=1.7); m.cycles.emission_sampling = 'NONE'; b = Batch(); z = T.TOP + .1
    for r, s in ((T.R0 - .5, 1), (T.R1 + .5, -1)): b.tube('x', [(x, y, z) for x, y in T.path(r)], .24, 5)
    for x in (T.CX - T.R1, T.CX + T.R0): b.tube('x', [(x - .5, T.FRONT - .1, z), (x + T.R1 - T.R0 + .5, T.FRONT - .1, z)], .24, 5); strip((x + .5, T.FRONT - 2.2, T.POD + 1.4), (x + 15.5, T.FRONT - 2.2, T.POD + 1.4), (0, .35, 1), 60, rose)
    x0, y0, x1, y1 = T.REAR; b.tube('x', [(x0 - .5, y0 - .5, z), (x0 - .5, y1 + .5, z), (x1 + .5, y1 + .5, z), (x1 + .5, y0 - .5, z)], .24, 5); b.write({'x': m}, coll)
    # the garden: under the restaurant's eaves, under the sails, between the trees
    arc = lambda r, d: (T.CX - r * math.cos(math.radians(d)), T.CY + r * math.sin(math.radians(d)), T.POD + 3.6)
    for k in range(5): strip(arc(14.8, 18 + 17 * k), arc(14.8, 33 + 17 * k), (0, -.3, -1), 42, WARM)
    for x, y in ((60, 18), (67, 18), (74, 18), (86, 20), (93, 20), (86, 27), (93, 27), (88, 36), (80, 40)): strip((x - 1.5, y, T.POD + 3.2), (x + 1.5, y, T.POD + 3.2), (0, 0, -1), 75, WARM, 1.5); strip((x - 1.5, y, T.POD + 1.2), (x + 1.5, y, T.POD + 1.2), (0, 0, 1), 45, WARM, 1.2)
    strip((43, T.MALL + 1.4, T.POD + 1.3), (101, T.MALL + 1.4, T.POD + 1.3), (0, .8, .6), 14, WARM)
    for k in range(6): a = math.radians(20 + 28 * k); strip((T.CX - 29 * math.cos(a) - 2, T.CY + 29 * math.sin(a), T.POD + .6), (T.CX - 29 * math.cos(a) + 2, T.CY + 29 * math.sin(a), T.POD + .6), (0, 0, 1), 22, WARM)
    # the street fronts
    strip((T.X0 + 1, T.MALL - 3.4, 8), (39, T.MALL - 3.4, 8), (0, 1, .75), 24, COOL); strip((T.X0 + 1, T.MALL + .6, 11.2), (39, T.MALL + .6, 11.2), (0, .3, -1), 26, WARM); strip((41, T.MALL - .9, 11.1), (T.X1 - 1, T.MALL - .9, 11.1), (0, .4, -1), 15, WARM); strip((41, T.MALL - .4, 13.6), (T.X1 - 1, T.MALL - .4, 13.6), (0, 1, .5), 5, (1.0, .95, .6)); strip((41, T.MALL - 3.4, 15), (T.X1 - 1, T.MALL - 3.4, 15), (0, 1, .9), 9, COOL)
    strip((T.X0 + 1, 100, 10), (T.X1 - 1, 100, 10), (0, -1, -.5), 18, WARM); strip((60, 99.5, 9), (76, 99.5, 9), (0, 0, -1), 24, WARM, 2); strip((T.X0 - 3, 14, 10), (T.X0 - 3, 95, 10), (1, 0, -.3), 15, WARM); strip((T.X1 + 3, 14, 7), (T.X1 + 3, 95, 7), (-1, 0, .5), 9, COOL)
    beads(coll, 'Beacon', (1, .03, .02), 9, [((72, y0 + 10, T.TOP + 9.6), .4)])


def braced_night(M, obs, coll, T):
    """中銀: a line of white light along every brace and column, few rooms lit, the granite base washed from below."""
    ice = (.72, .93, 1.0); windows(M, obs, {'glass': 1.7, 'glass2': 1.9, 'glass3': 1.5, 'shop': .55, 'bronze': .5}, {'smoke': (WARM, .05), 'slot': ((1.0, .80, .56), 1.1)}); strip = strips(coll)
    for n in ('neon', 'mast', 'column'): M[n].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.30, .36, .40, 1)
    
    for n in M:                                              # by night the glass is nearly black
        if n.startswith('glass') or n == 'mull': p = M[n].node_tree.nodes['Principled BSDF'].inputs['Base Color']; c = tuple(p.default_value); p.default_value = (*(v * .45 for v in c[:3]), 1)
    glowing(M, 'neon', ice, 2.4); glowing(M, 'mast', (.88, .97, 1.0), 2.2); glowing(M, 'column', ice, .85); glowing(M, 'beacon', (1, .03, .02), 7)
    x0, x1, y0, y1 = T.CX - T.S, T.CX + T.S, T.CY - T.S, T.CY + T.S
    for a, c, n in (((x0, y0), (x1, y0), (0, -1)), ((x1, y0), (x1, y1), (1, 0)), ((x1, y1), (x0, y1), (0, 1)), ((x0, y1), (x0, y0), (-1, 0))):
        at = lambda q, d, z: (q[0] + n[0] * d, q[1] + n[1] * d, z); strip(at(a, 5.5, 2.5), at(c, 5.5, 2.5), (-n[0] * .55, -n[1] * .55, 1), 24, (1.0, .93, .84)); strip(at(a, -.6, T.UNDER - .3), at(c, -.6, T.UNDER - .3), (-n[0] * .5, -n[1] * .5, -1), 34, (1.0, .94, .86))
    for s in (-1, 1): strip((T.CX + s * 46, 24, 3.4), (T.CX + s * 46, 66, 3.4), (-s, 0, .1), 12, WARM)
    strip((28, 77.5, 6), (72, 77.5, 6), (0, -1, .5), 22, WARM)


def hung_night(M, obs, coll, T):
    """滙豐: the trusses and the masts' rungs white with a blue edge, blue between the rungs, cool office floors, a red line round the helicopter deck."""
    ice, blue = (.80, .89, 1.0), (.10, .24, 1.0); windows(M, obs, {'glass': .95, 'glass2': 1.05, 'glass3': .9}, {'core': (blue, .16), 'stairglass': ((.45, .95, .85), .10), 'flight': ((.90, 1.0, .92), .62)}); strip = strips(coll)
    for n in M:
        if n.startswith('glass') or n == 'mull': p = M[n].node_tree.nodes['Principled BSDF'].inputs['Base Color']; c = tuple(p.default_value); p.default_value = (*(v * .5 for v in c[:3]), 1)
    glowing(M, 'neon', ice, 1.55); glowing(M, 'mast', ice, 1.15); glowing(M, 'column', (.45, .60, 1.0), .42); glowing(M, 'ringlight', (1.0, .05, .03), 5)
    for r, s, n in ((0, -1, 3), (3, 1, 2)):                  # the terraces behind the trusses, washed from their floors
        y = T.ROW[r] + s * (T.MY - 3.2)
        for z in T.T[:n]: strip((T.CX - 15, y, z + .5), (T.CX + 15, y, z + .5), (0, -s * .5, 1), 26, (.72, .82, 1.0))
    for k, (r, s) in enumerate(((0, -1), (1, -1), (2, 1), (3, 1))): strip((T.CX - 16, T.ROW[r] + s * (T.MY - 2), T.TOP[r] + .6), (T.CX + 16, T.ROW[r] + s * (T.MY - 2), T.TOP[r] + .6), (0, -s * .2, 1), 14, ice)
    for y in (T.ROW[0], T.CY, T.ROW[3]): strip((T.CX - 22, y, T.LOW - .9), (T.CX + 22, y, T.LOW - .9), (0, 0, -1), 42, (1.0, .93, .82), 2)          # the public floor under the building
    for x, s in ((T.CX - 37, 1), (T.CX + 37, -1)): strip((x, 14, 1.2), (x, 66, 1.2), (s * .5, 0, 1), 20, (.74, .76, 1.0))                            # the service towers from below
    strip((T.CX - 31, 9, 1.2), (T.CX - 24, 9, 1.2), (0, .5, 1), 30, (.80, .76, 1.0)); strip((T.CX + 24, 9, 1.2), (T.CX + 31, 9, 1.2), (0, .5, 1), 30, (.80, .76, 1.0))
    cx, cy, half, r, z0, z1 = T.RING; spots(coll, [((cx + 8, cy, z1 + 9), (0, 0, -1))], 700, WARM, 120); beads(coll, 'Beacon', (1, .03, .02), 7, [((cx - 13.4, cy + 2.4, 179), .45)])


def crowned_night(M, obs, coll, T):
    """二期國金款: the fins aglow in warm white, lamps at the foot and on every ledge washing the pale mullions upward, rows of office floors lit, a pale green lobby."""
    windows(M, obs, {'glass': 1.25, 'glass2': 1.35, 'glass3': 1.15, 'shop': 1.0}, {}); strip = strips(coll); white, cream = (1.0, .94, .84), (1.0, .91, .70)
    for n in M:
        if n.startswith('glass'): p = M[n].node_tree.nodes['Principled BSDF'].inputs['Base Color']; c = tuple(p.default_value); p.default_value = (*(v * .35 for v in c[:3]), 1)
        if n.startswith('shop'): glowing(M, n, (.84, 1.0, .86), .95)
    glowing(M, 'fin', cream, .5); q = ship_age.Nodes(M['fin']); q.l.new(q.math('ADD', .30, q.math('MULTIPLY', q.ramp(q.z, T.TOP + 1, T.FL * 90 + 1), .52)), M['fin'].node_tree.nodes['Principled BSDF'].inputs['Emission Strength']); glowing(M, 'rack', (.84, 1.0, .88), .30)
    for g, e in (('glass', .72), ('glass2', .80), ('glass3', .64)): glowing(M, g + '_cool', (1.0, .96, .80), e)
    for n in ((0, -1), (1, 0), (0, 1), (-1, 0)):
        r = (-n[1], n[0]); at = lambda u, d, z, n=n, r=r: (T.CX + r[0] * u + n[0] * d, T.CY + r[1] * u + n[1] * d, z)
        up = lambda u0, u1, d, z, w, lean=.10, c=white, n=n, at=at: strip(at(u0, d, z), at(u1, d, z), (-n[0] * lean, -n[1] * lean, 1), w, c, .6)
        for (_, out), (k, inner) in zip(T.BAYS, T.BAYS[1:]):
            if inner: up(-T.BAY + .6, T.BAY - .6, inner + .55, T.FL * k + .5, 70)
        for (_, out), (k, inner) in zip(T.CORNERS, T.CORNERS[1:]):
            for q in (-1, 1):
                if inner: up(*sorted((q * (T.SLOT + .2), q * (inner - .2))), inner + .6, T.FL * k + .5, 62)
                if k == T.CORNERS[1][0]: up(*sorted((q * (T.SLOT + .2), q * (out - .2))), out + 2.6, .9, 240, .07)
        up(-T.BAY, T.BAY, T.BAYS[0][1] + 3.4, 27, 170, .09); up(-T.BAY, T.BAY, T.BAYS[0][1] + 5, .9, 30, .2, (.84, 1.0, .88))
        up(-12, 12, 15.4, T.FL * 90 - .2, 75, -.3, cream); up(-12, 12, 21.0, T.FL * 90 - 1.6, 75, .12, cream)        # the crown, from inside and from its foot
    beads(coll, 'Beacon', (1, .03, .02), 7, [((T.CX + 8, T.CY + 6, T.FL * 90 + 9.6), .45)])


def round_night(M, obs, coll, T):
    """康樂大廈款: floodlit from the foot, so that every window's rim is a silver ring, brighter toward the top; rows of offices lit, white with some yellow; a bright lobby behind the legs."""
    windows(M, obs, {'glass': 1.5, 'glass2': 1.6, 'glass3': 1.4, 'shop': 1.1}, {}); strip = strips(coll); wash = (.74, .95, .90)
    for n in M:
        if n.startswith('glass'): p = M[n].node_tree.nodes['Principled BSDF'].inputs['Base Color']; c = tuple(p.default_value); p.default_value = (*(v * .35 for v in c[:3]), 1)
    for g, e in (('glass', .95), ('glass2', 1.05), ('glass3', .85)): glowing(M, g + '_cool', (.93, 1.0, .95), e); glowing(M, g + '_warm', (1.0, .78, .34), e * .9); glowing(M, g + '_dim', (.70, .86, .84), .17)
    for n, c, lo, hi in (('ring', (.84, .93, 1.0), .08, .78), ('reveal', (.84, .93, 1.0), .05, .52), ('panel', wash, .0, .17), ('panel2', wash, .0, .155), ('ledge', wash, .0, .22), ('roof', wash, .0, .10)):
        glowing(M, n, c, lo); q = ship_age.Nodes(M[n]); q.l.new(q.math('ADD', lo, q.math('MULTIPLY', q.ramp(q.z, T.R0, T.LIP), hi - lo)), M[n].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'])
    for n, out, half in (((0, -1), T.HY, T.HX), ((1, 0), T.HX, T.HY), ((0, 1), T.HY, T.HX), ((-1, 0), T.HX, T.HY)):
        r = (-n[1], n[0]); at = lambda u, d, z, n=n, r=r: (T.CX + r[0] * u + n[0] * d, T.CY + r[1] * u + n[1] * d, z)
        for a, c in ((-half + 1, -half * .35), (half * .35, half - 1)): strip(at(a, out + 3.2, .9), at(c, out + 3.2, .9), (-n[0] * .25, -n[1] * .25, 1), 60, (1.0, .95, .88))
        strip(at(-half + 2, out - 1.5, T.SILL - .2), at(half - 2, out - 1.5, T.SILL - .2), (0, 0, -1), 24, WARM); strip(at(-half + 4, out - 1.0, T.LIP - 1.0), at(half - 4, out - 1.0, T.LIP - 1.0), (-n[0], -n[1], .9), 14, (1.0, .86, .66))        # the lobby behind the legs; the glass storey under the roof
    strip((T.CX - 4, T.CY - T.HY - 6, 2.7), (T.CX + 4, T.CY - T.HY - 6, 2.7), (0, 0, -1), 40, WARM, 2)
    beads(coll, 'Beacon', (1, .03, .02), 7, [((T.CX + 11.5, T.CY - 2, T.TOP + 4.7), .4)])


def dress(M, obs, coll, look, T):
    pier, arc = hasattr(T, 'DRUM'), hasattr(T, 'REAR')
    if pier: terminal_signs(coll, look, T)
    for n in M:
        g = n.split('_')[0]
        if g in GLASS: sky(M[n], tuple(v * (.16 if look == 'night' and hasattr(T, 'NEON') else 1) for v in GLASS[g]))
    if hasattr(T, 'CROWNED') and look == 'day':              # darker below, where it mirrors the town; brighter toward the sky
        for n in M:
            if n.startswith('glass'): heights(M[n], T.TOP)
    for n in ('lawn', 'hedge'):
        if n in M: lawn(M[n])
    if 'clear' in M: M['clear'].node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = .30
    if look == 'day':                                       # lamps left on indoors, as in the city's other buildings
        glowing(M, 'shop', WARM, .22)
        for n in M:
            if n.endswith('_warm'): glowing(M, n, WARM, .16 if n[:4] in ('tint', 'pane') else .05)
    if look == 'night':
        glowing(M, 'shop', WARM, .95); M['shop'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.3, .2, .1, 1)
        glowing(M, 'lamp', (1.0, .80, .50), 2.2)
        for k, at in enumerate(dict.fromkeys(city.LAMPS)):
            d = bpy.data.lights.new(f'Street {k}', 'SPOT'); d.energy = 1500; d.color = WARM; d.spot_size = math.radians(140); d.spot_blend = .8; d.shadow_soft_size = .4; o = bpy.data.objects.new(d.name, d); o.location = V(at) - V((0, 0, .15)); coll.objects.link(o)
        (T.lights if hasattr(T, 'lights') else round_night if hasattr(T, 'ROUND') else crowned_night if hasattr(T, 'CROWNED') else hung_night if hasattr(T, 'HUNG') else braced_night if hasattr(T, 'NEON') else terminal_night if pier else centre_night if arc else gateway_night)(M, obs, coll, T)
    ship_age.age(M, .9, AGE, ()); city.dress(M); city.weather(M, WALLS, ROOFS); city.weather(M, ('wall', 'frame') if hasattr(T, 'CROWNED') else ('wall', 'fin', 'frame'), (), .70); city.weather(M, ('white',), (), .50 if arc else .35)
    if hasattr(T, 'HUNG'): city.weather(M, ('panel', 'panel2', 'rib', 'ledge'), (), .55)
    if hasattr(T, 'CROWNED'): city.weather(M, ('spandrel', 'line'), (), .45)
    if hasattr(T, 'ROUND'): city.weather(M, ('panel', 'panel2', 'ledge', 'roof'), (), .36)
