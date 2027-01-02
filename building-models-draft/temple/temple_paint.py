"""大型寺廟 in colour: weather on the stone and the tiles, and the lights after dark (all of them steady): gold on the orange roofs, sea-green on
the green ones, warm lanterns in the court, a little blue-white on the steps."""
import math

import bpy
from mathutils import Vector as V

import boat_look as Y
import city
import ship_age
from looks import glowing, strips

# material: (faded, grime, rust, flaking paint), as ship_age.AGE. Kept in good repair, but open to the rain and the incense
AGE = {'stone': (.08, .55, 0, 0), 'stone2': (.08, .6, 0, 0), 'white': (.06, .5, 0, 0), 'flag': (.15, .6, 0, 0), 'flag2': (.15, .65, 0, 0), 'otile': (.22, .42, 0, 0), 'oridge': (.18, .45, 0, 0), 'gtile': (.20, .42, 0, 0), 'gridge': (.15, .4, 0, 0), 'btile': (.2, .5, 0, 0), 'red': (.25, .35, 0, .08), 'fascia': (.25, .35, 0, .10),
       'column': (.18, .30, 0, .06), 'beam': (.18, .35, 0, .05), 'blue': (.18, .35, 0, .05), 'gold': (.10, .30, .05, 0), 'lattice': (.2, .3, 0, 0), 'cream': (.10, .55, 0, 0), 'plaster': (.10, .6, 0, 0), 'panel': (.06, .4, 0, 0), 'carved': (.1, .4, 0, 0), 'relief': (.1, .5, 0, 0), 'bronze': (.1, .35, .15, 0), 'mural': (.15, .3, 0, .04), 'deck': (.1, .7, 0, 0), 'rock': (.1, .5, 0, 0), 'cloth': (.1, .3, 0, 0)}
WARM, GOLD, AMBER, TEAL, MOON = (1.0, .74, .40), (1.0, .68, .24), (1.0, .58, .20), (.30, 1.0, .84), (.62, .82, 1.0)


def tiles(m, other, k, size=1.1):
    """a roof mended in patches, and darker towards its eaves where the rain runs."""
    p = m.node_tree.nodes['Principled BSDF'].inputs['Base Color']; q = ship_age.Nodes(m); was = p.links[0].from_socket if p.links else tuple(p.default_value)[:3]
    q.l.new(q.mix(q.math('MULTIPLY', q.ramp(q.noise(size, (1, 1, .14), 5, .68, off=6), .44, .66), k), was, other), p)


def lights(M, obs, coll, T):
    M['gable'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.10, .010, .008, 1); Y.ship_night.dusk(bpy.context.scene); strip = strips(coll); U, H = T.UP, T.HALL
    for n, c, e in (('lamp_r', (1.0, .07, .02), .85), ('lamp_y', (1.0, .50, .05), .95), ('glass_warm', (1.0, .70, .34), .8), ('glass_dim', (1.0, .62, .28), .22), ('lamp', (1.0, .80, .48), 2.0), ('sign', (.60, .02, .015), .30), ('gold', (1.0, .58, .14), .16)):
        glowing(M, n, c, e); [setattr(obs[n], 'visible_diffuse', False) if n in obs else None]

    def roof(x0, y0, x1, y1, z, w, c, out=2.6, up=3.4, sides='fblr'):
        """lamps round a roof, turned on its slopes from a little way out."""
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        for s, a, e, n in (('f', (x0, y0 - out), (x1, y0 - out), (0, 1)), ('b', (x1, y1 + out), (x0, y1 + out), (0, -1)), ('l', (x0 - out, y1), (x0 - out, y0), (1, 0)), ('r', (x1 + out, y0), (x1 + out, y1), (-1, 0))):
            if s in sides: strip((*a, z + up), (*e, z + up), (n[0], n[1], -.62), w, c, .8)
    roof(15, 56.8, 45, 77.8, 11.0, 74, GOLD); roof(17.6, 59.4, 42.4, 75.2, 15.9, 78, GOLD, 2.4, 3.6)
    for s in (-1, 1): x = T.CX + s * 11.9; [strip((x + e * 4.6, 33.6, U + 7.4), (x + e * 4.6, 56.5, U + 7.4), (-e, 0, -.62), 30, GOLD, .8) for e in (-1, 1)]; x = T.CX + s * 12.2; roof(x - 2.9, 28.0, x + 2.9, 33.8, U + 5.4, 48, GOLD, 2.2, 3.0)
    roof(T.CX - 9, 28.0, T.CX + 9, 30.8, U + 8.2, 58, GOLD, 2.4, 3.6, 'fb'); roof(48, 69.1, 64, 78.3, U + 4.9, 34, GOLD); roof(47, 36.5, 56.4, 43.4, U + 3.6, 30, GOLD, 2, 3); roof(66.8, 69.6, 72.4, 75.2, U + 5.6, 34, GOLD, 2, 3); roof(10.6, 36.8, 15.6, 51.6, U + 2.9, 14, GOLD, 1.6, 2.4, 'fbl')
    roof(58.9, 46.1, 77.5, 61.3, U + 7.9, 64, TEAL)
    for k in range(8): a = math.pi * 2 * (k + .5) / 8; x, y = 67.4 + 6.9 * math.cos(a), 18.6 + 6.9 * math.sin(a); t = (-math.sin(a) * 1.5, math.cos(a) * 1.5); strip((x - t[0], y - t[1], 9.0), (x + t[0], y + t[1], 9.0), (-math.cos(a), -math.sin(a), -.7), 58, TEAL, .6)
    # the hall: under its eaves, and from the floor up the boards and the painted beams
    for a, c, n in (((17.5, 60.6), (42.5, 60.6), (0, 1)), ((18.9, 75), (18.9, 61), (1, 0)), ((41.1, 61), (41.1, 75), (-1, 0))): strip((*a, 9.1), (*c, 9.1), (n[0] * .55, n[1] * .55, -1), 74, AMBER, .6)
    strip((26.5, 55.6, 7.6), (33.5, 55.6, 7.6), (0, 1, 1), 60, WARM, .4)                # the great board
    strip((18, 57.9, H + .3), (42, 57.9, H + .3), (0, .45, 1), 30, WARM); strip((18.4, 59.6, 14.0), (41.6, 59.6, 14.0), (0, 1, .55), 18, WARM); strip((43.2, 60, H + .3), (43.2, 75, H + .3), (-.45, 0, 1), 18, WARM); strip((16.8, 60, H + .3), (16.8, 75, H + .3), (.45, 0, 1), 18, WARM)
    # the court, as if by its lanterns; the galleries round it
    for j in range(7): y = 34.6 + 2.9 * j; strip((21, y, U + 3.3), (39, y, U + 3.3), (0, 0, -1), 20, (1.0, .70, .42), 1.0)
    strip((21, 53.5, U + 4.5), (39, 53.5, U + 4.5), (0, .5, -1), 26, WARM, .8)
    for s in (-1, 1): x = T.CX + s * 11.9; strip((x, 33.8, U + 3.4), (x, 56.6, U + 3.4), (0, 0, -1), 26, WARM, .8); x = T.CX + s * 15.6; strip((x, 33.8, U + 3.3), (x, 56.4, U + 3.3), (-s, 0, -.8), 9, WARM)
    # the gateway and the guardians
    strip((T.CX - 9.4, 25.9, U + .2), (T.CX + 9.4, 25.9, U + .2), (0, 1, 1.15), 54, WARM, .8); strip((T.CX - 8, 30.6, U + 4.2), (T.CX + 8, 30.6, U + 4.2), (0, -.2, -1), 16, WARM)
    for s in (-1, 1): x = T.CX + s * 12.2; strip((x - 2, 26.0, U + .3), (x + 2, 26.0, U + .3), (0, 1, .9), 60, WARM, .6); strip((x + s * 5.0, 29, U + .4), (x + s * 5.0, 33, U + .4), (-s, 0, 1), 26, WARM)
    # the steps in moonlight blue, the forecourt by its lamps
    for x in (T.CX - 7.0, T.CX + 7.0): strip((x, 17.4, 3.2), (x, 27.2, 6.0), (-math.copysign(1, x - T.CX), 0, -.9), 34, MOON, .6)
    strip((T.CX - 1.2, 17.2, 2.6), (T.CX - 1.2, 27.0, 5.4), (.3, 0, -1), 14, MOON, .4)
    strip((18, 3.0, .4), (42, 3.0, .4), (0, 1, .5), 9, WARM)
    # the pavilions beside it
    for x0, x1, y, z, w in ((49.6, 62.4, 71.2, U + 3.9, 48), (48.6, 54.8, 37.4, U + 2.8, 40), (60.9, 75.5, 47.3, U + 3.5, 52), (60.9, 75.5, 47.3, U + 6.9, 44)): strip((x0, y, z), (x1, y, z), (0, .35, -1), w, AMBER, .5)
    for z, w in ((U + 3.5, 52), (U + 6.9, 44)): strip((76.3, 48.1, z), (76.3, 59.3, z), (-.35, 0, -1), w, AMBER, .5)
    for a in range(4): t = math.pi / 2 * a; x, y = 69.6 + 2.5 * math.cos(t), 72.4 + 2.5 * math.sin(t); strip((x - abs(math.sin(t)), y - abs(math.cos(t)), U + 3.5), (x + abs(math.sin(t)), y + abs(math.cos(t)), U + 3.5), (-math.cos(t), -math.sin(t), -.6), 40, WARM, .4)
    strip((65.2, 18.6, 3.9), (69.6, 18.6, 3.9), (0, 0, -1), 130, WARM, 3.0); strip((1.8, 62, 3.5), (1.8, 77, 3.5), (1, 0, -.8), 10, MOON)
    for k, p in enumerate(T.LAMPS):
        d = bpy.data.lights.new(f'Garden {k}', 'POINT'); d.energy = 230; d.color = (1.0, .74, .42); d.shadow_soft_size = .3; o = bpy.data.objects.new(d.name, d); o.location = V(p) + V((0, 0, .55)); coll.objects.link(o)


def dress(M, obs, coll, look, T):
    M['soil'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.06, .085, .03, 1)
    for n, c in (('leaf', (.090, .155, .035)), ('leaf2', (.175, .235, .055)), ('leaf3', (.045, .085, .022))): M[n].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*c, 1)         # the olive of the drawn trees
    if look == 'day': glowing(M, 'lamp_r', (.72, .03, .02), .10); glowing(M, 'lamp_y', (.82, .56, .05), .08)
    if look == 'night': lights(M, obs, coll, T)
    ship_age.age(M, .9, AGE, ()); tiles(M['otile'], (.46, .16, .028), .55); tiles(M['gtile'], (.010, .135, .105), .55); tiles(M['btile'], (.19, .12, .04), .5)
    city.dress(M); city.weather(M, ('stone', 'stone2', 'cream', 'plaster'), ('flag', 'flag2', 'deck', 'pave'), .7); city.weather(M, ('white', 'panel'), (), .45)
