"""立法局大樓 in colour: a century of weather on the granite and the tiles, and the lights after dark (all of them steady)."""
import math

import bpy
from mathutils import Vector as V

import boat_look as Y
import city
import ship_age
from looks import glowing, strips

# material: (faded, grime, rust, flaking paint), as ship_age.AGE
AGE = {'granite': (.10, .55, .03, 0), 'granite2': (.10, .7, .03, 0), 'trim': (.08, .55, .02, 0), 'inner': (.10, .45, 0, 0), 'floor': (.2, .4, 0, 0), 'deck': (.1, .75, 0, 0), 'slab': (.15, .7, 0, 0), 'dome': (.15, .6, 0, 0), 'rib': (.15, .5, 0, 0), 'rooftile': (.15, .35, 0, 0), 'hiptile': (.25, .45, 0, 0), 'ridge': (.1, .3, 0, 0), 'statue': (.1, .6, 0, 0),
       'wood': (.25, .3, 0, .05), 'bracket': (.2, .3, 0, 0), 'pale': (.1, .5, 0, 0), 'bench': (.3, .4, 0, .06), 'white': (.1, .35, .1, .03), 'glaze': (0, .3, 0, 0)}
WARM, GOLD, COOL = (1.0, .70, .30), (1.0, .66, .22), (.95, .93, .86)


def tiles(m, other, k):
    """a roof mended in patches: courses run down the slope, some newer than others."""
    p = m.node_tree.nodes['Principled BSDF'].inputs['Base Color']; q = ship_age.Nodes(m); was = p.links[0].from_socket if p.links else tuple(p.default_value)[:3]
    q.l.new(q.mix(q.math('MULTIPLY', q.ramp(q.noise(1.1, (1, 1, .12), 5, .68, off=6), .44, .64), k), was, other), p)


def lights(M, obs, coll, T):
    for n, (c, e) in {'glass_warm': ((1.0, .62, .24), .85), 'glass_cool': ((1.0, .80, .52), .6), 'glass_dim': ((1.0, .62, .24), .2)}.items(): glowing(M, n, c, e)
    obs['glass_warm'].visible_diffuse = False; Y.ship_night.dusk(bpy.context.scene); strip = strips(coll); at = lambda x, y, z: (T.CX + x, T.FY + y, z); wx, _, wy0, wy1 = T.WIN
    # the arcade and the verandah over it, lit from their ceilings on all four sides
    for z, c, w in ((T.FLOOR - .45, WARM, 62), (T.ENT - .15, (1.0, .76, .40), 36)):
        for y, n in (((T.Y0 + wy0) / 2, 1), ((T.Y1 + wy1) / 2, -1)):
            for a, b in ((-T.END + 1, -T.MID - 1), (-T.MID + 1, T.MID - 1), (T.MID + 1, T.END - 1)): strip(at(a, y, z), at(b, y, z), (0, n * .5, -1), w * (.25 if z > 8 and abs(a) < 12 else 1), c, .8)
        for s in (-1, 1): strip(at(s * (T.END + wx) / 2, T.Y0 + 1, z), at(s * (T.END + wx) / 2, T.Y1 - 1, z), (-s * .5, 0, -1), w, c, .8)
    # the parapet and the eaves from behind, the gaps between the wings and the dome's block
    for s in (-1, 1):
        strip(at(s * 31.9, 4, T.DECK + .6), at(s * 31.9, 34, T.DECK + .6), (-s * .7, 0, 1), 12, WARM)
        for y, n in ((3.3, 1), (34.7, -1)): strip(at(s * 14, y, T.DECK + .6), at(s * 31, y, T.DECK + .6), (0, n * .7, 1), 12, WARM)
        strip(at(s * 13.2, 6, T.DECK + .6), at(s * 13.2, 33, T.DECK + .6), (-s, 0, .8), 10, WARM)
    # the dome: floods on the block's roof turned on the drum, a ring behind its cornice, lamps at the lantern's foot
    for k in range(16):
        a, b = (math.pi * 2 * (k + e) / 16 for e in (.1, .9)); m = (a + b) / 2; p = lambda r, a, z: at(r * math.cos(a), T.DY + r * math.sin(a), z)
        strip(p(8.45, a, T.DFOOT + .4), p(8.45, b, T.DFOOT + .4), (-math.cos(m) * .5, -math.sin(m) * .5, 1), 16, GOLD, .4); strip(p(7.9, a, T.DFOOT + 1.95), p(7.9, b, T.DFOOT + 1.95), (-math.cos(m) * .5, -math.sin(m) * .5, 1), 44, GOLD, .3); strip(p(8.0, a, T.RIM + .15), p(8.0, b, T.RIM + .15), (-math.cos(m) * .30, -math.sin(m) * .30, 1), 62, GOLD, .3)
    for k in range(4): a = math.pi / 2 * k + .3; x, y = 2.3 * math.cos(a), 2.3 * math.sin(a); strip(at(x - .3, T.DY + y, T.CUP - .1), at(x + .3, T.DY + y, T.CUP - .1), (-math.cos(a) * .55, -math.sin(a) * .55, 1), 260, GOLD, .3)
    for sx in (-1, 1):                                      # from the heads of the four pylons, up the dome
        for sy in (-1, 1): x, y = sx * 7.6, sy * 7.6; strip(at(x - .4, T.DY + y, 23.4), at(x + .4, T.DY + y, 23.4), (-sx * .62, -sy * .62, .8), 420, GOLD, .6)
    # the front, washed faintly from the square; Justice and the gable
    strip(at(-34, -7.5, 1.2), at(34, -7.5, 1.2), (0, 1, .75), 20, COOL, 1); strip(at(-T.END - 4.4, 2, 1.2), at(-T.END - 4.4, 36, 1.2), (1, 0, 1.1), 11, COOL, 1); strip(at(T.END + 4.4, 2, 1.2), at(T.END + 4.4, 36, 1.2), (-1, 0, 1.1), 11, COOL, 1)
    strip(at(-9, -2.6, 11.5), at(9, -2.6, 11.5), (0, .8, 1), 26, COOL)
    glowing(M, 'lamp', (1.0, .80, .50), 2.2)
    for k, p in enumerate(dict.fromkeys(city.LAMPS)):
        d = bpy.data.lights.new(f'Street {k}', 'SPOT'); d.energy = 900; d.color = (1.0, .72, .40); d.spot_size = math.radians(140); d.spot_blend = .8; d.shadow_soft_size = .4; o = bpy.data.objects.new(d.name, d); o.location = V(p) - V((0, 0, .15)); coll.objects.link(o)


def dress(M, obs, coll, look, T):
    for n, c in (('leaf', (.058, .108, .030)), ('leaf2', (.115, .160, .045)), ('leaf3', (.030, .062, .020))): M[n].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*c, 1)         # the olive of the drawn trees
    if look == 'day':
        glowing(M, 'glass_warm', WARM, .05)
    if look == 'night': lights(M, obs, coll, T)
    ship_age.age(M, .9, AGE, ()); tiles(M['rooftile'], (.145, .070, .045), .55); tiles(M['hiptile'], (.085, .050, .040), .55); tiles(M['slab'], (.17, .15, .12), .5)
    city.dress(M); city.weather(M, ('granite', 'granite2', 'inner', 'hut', 'unit'), ('deck', 'pave'), .8); city.weather(M, ('trim', 'statue', 'rib'), (), .55); city.weather(M, ('dome',), (), .8)
