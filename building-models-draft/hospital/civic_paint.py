"""What 香城醫院, 會議展覽中心 and the two universities share when painted: the trees' olive, rooms seen lit through their glass, the street lamps."""
import math

import bpy
from mathutils import Vector as V

import boat_look as Y
import city
import looks
import ship_age
from looks import glowing

WARM, COOL, WHITE = (1.0, .70, .36), (.84, .95, 1.0), (1.0, .93, .82)
LEAVES = ('leaf', (.072, .130, .032)), ('leaf2', (.145, .200, .050)), ('leaf3', (.038, .074, .021))
# material: (faded, grime, rust, flaking paint), as ship_age.AGE
AGE = {'tile': (.05, .55, .06, 0), 'tile2': (.06, .65, .06, 0), 'sill': (.05, .55, .05, 0), 'panel': (.10, .55, .05, 0), 'deck': (.15, .8, 0, 0), 'flag': (.15, .6, 0, 0), 'pave': (.15, .6, 0, 0), 'pave2': (.15, .6, 0, 0), 'canopy': (.1, .4, 0, 0), 'bench': (.3, .4, 0, .06), 'white': (.05, .35, .05, 0), 'coping': (.10, .6, 0, 0), 'concrete': (.10, .65, .06, 0),
       'road': (.15, .6, 0, 0), 'asphalt': (.15, .6, 0, 0), 'turf': (.2, .4, 0, 0), 'steel': (.05, .35, .10, 0), 'red': (.15, .3, 0, 0), 'yellow': (.2, .4, 0, .1), 'line': (.2, .5, 0, .2)}


def sky(m, pale, k=.5):
    """broad paler patches in the glass: clouds."""
    p = m.node_tree.nodes['Principled BSDF']; c = tuple(p.inputs['Base Color'].default_value)[:3]; q = ship_age.Nodes(m); q.l.new(q.mix(q.math('MULTIPLY', q.ramp(q.noise(.06, (1, 1, 1.5), 4, .55, off=9), .44, .68), k), c, pale), p.inputs['Base Color'])


def patched(m, other, k, size=1.1, stretch=(1, 1, .14)):
    """a surface mended in patches, some newer than others."""
    p = m.node_tree.nodes['Principled BSDF'].inputs['Base Color']; q = ship_age.Nodes(m); was = p.links[0].from_socket if p.links else tuple(p.default_value)[:3]
    q.l.new(q.mix(q.math('MULTIPLY', q.ramp(q.noise(size, stretch, 5, .68, off=6), .44, .66), k), was, other), p)


def rooms(M, obs, kinds, warm=WARM, cool=COOL):
    """lit rooms. kinds: {glass: how bright}."""
    for g, f in kinds.items():
        for t, c, e in (('warm', warm, .78), ('cool', cool, .62), ('dim', warm, .22)):
            if f'{g}_{t}' in M: glowing(M, f'{g}_{t}', c, e * f); obs.get(f'{g}_{t}') and setattr(obs[f'{g}_{t}'], 'visible_diffuse', False)
    Y.ship_night.dusk(bpy.context.scene)


def lamps(M, coll, garden=(), watts=1100, small=230, color=(1.0, .74, .42)):
    """the street lamps (city.light) and the lanterns (hospital.lantern) burning."""
    if 'lamp' in M: glowing(M, 'lamp', (1.0, .80, .50), 2.2)
    for k, at in enumerate(dict.fromkeys(city.LAMPS)):
        d = bpy.data.lights.new(f'Street {k}', 'SPOT'); d.energy = watts; d.color = color; d.spot_size = math.radians(140); d.spot_blend = .8; d.shadow_soft_size = .4; o = bpy.data.objects.new(d.name, d); o.location = V(at) - V((0, 0, .15)); coll.objects.link(o)
    for k, at in enumerate(dict.fromkeys(garden)):
        d = bpy.data.lights.new(f'Lantern {k}', 'POINT'); d.energy = small; d.color = color; d.shadow_soft_size = .3; o = bpy.data.objects.new(d.name, d); o.location = V(at) + V((0, 0, .75)); coll.objects.link(o)


def leaves(M):
    for n, c in LEAVES:
        if n in M: M[n].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*c, 1)


def indoors(M, e=.05):
    """by day: a lamp left on here and there."""
    for n in M:
        if n.endswith('_warm'): glowing(M, n, WARM, e)


def weather(M, own, walls, roofs, k=.7):
    table = {**city.AGE, **AGE, **own}
    if 'tile' in M: ship_age.age({'wall tile': M['tile']}, .9, {'wall tile': table.pop('tile')}, ())             # (ship_age's 'tile' is a mossy roof's)
    ship_age.age(M, .9, table, ()); city.ground(M); city.weather(M, walls, roofs, k)
