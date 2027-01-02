"""香城大學 in colour: a century of weather on the cream stucco and the brick; after dark (all lamps steady) lamps in the loggias, the front washed from the square, the clock lit."""
import math

import civic_paint as P
from looks import glowing, strips

AGE = {'stucco': (.10, .60, .03, 0), 'stucco2': (.10, .65, .03, 0), 'trim': (.08, .60, .03, 0), 'brick': (.18, .45, 0, 0), 'brick2': (.18, .45, 0, 0), 'granite': (.1, .6, 0, 0), 'inner': (.1, .4, 0, 0), 'wood': (.2, .3, 0, .05), 'roof': (.15, .6, 0, 0), 'metal': (.1, .6, .15, 0), 'terra': (.2, .45, 0, 0)}


def lights(M, obs, coll, T):
    P.rooms(M, obs, {'glass': .95}, warm=(1.0, .62, .22), cool=(1.0, .86, .62)); strip = strips(coll); W, warm, amber = (1.0, .84, .60), (1.0, .68, .30), (1.0, .56, .13); at = lambda x, y, z: (T.CX + x, T.FY + y, z)
    # the loggias, two floors, from their ceilings: the front's two, the sides'
    for s in (-1, 1):
        a, c = sorted((s * 35.5, s * 16.8))
        for z, w in ((T.F2 - .35, 190), (T.CAP - .2, 210)): strip(at(a, 1.3, z), at(c, 1.3, z), (0, .7, -1), w, amber, .6)
        for y0, y1 in ((7, 28), (38, 58)):
            for z, w in ((T.F2 - .35, 105), (T.CAP - .2, 120)): strip(at(s * (T.HALF - 1.3), y0, z), at(s * (T.HALF - 1.3), y1, z), (-s * .7, 0, -1), w, amber, .6)
        # the walls from the square and the lanes
        strip(at(s * 41, -4.5, .6), at(s * 17, -4.5, .6), (0, 1, .95), 52, W, .5); strip(at(s * (T.HALF + 4.2), 2, .6), at(s * (T.HALF + 4.2), 74, .6), (-s, 0, 1.0), 44, W, .5)
        for x, y, r, z in ((s * 39, 2.2, 3.0, T.TOP + .3), (s * 13.6, 1.0, 2.6, T.TOP + .3)):                    # the cupolas
            for n in ((0, -1), (s, 0), (0, 1)): strip(at(x + n[0] * r - abs(n[1]) * .7, y + n[1] * r - abs(n[0]) * .7, z), at(x + n[0] * r + abs(n[1]) * .7, y + n[1] * r + abs(n[0]) * .7, z), (-n[0] * .30, -n[1] * .30, 1), 150, amber, .4)
    strip(at(-9, -12.5, .6), at(9, -12.5, .6), (0, 1, .9), 34, W, .5); strip(at(-5.6, -8.9, T.F1 - .5), at(5.6, -8.9, T.F1 - .5), (0, .4, -1), 60, (.92, .96, 1.0), .8); strip(at(-5.5, -7.5, T.F1 + 1.2), at(5.5, -7.5, T.F1 + 1.2), (0, 1, 1.3), 62, W, .5)
    # the clock tower: its walls from the roof, the belfry and the lantern from within, the dials
    for n in ((0, -1), (1, 0), (0, 1), (-1, 0)):
        side = (-n[1], n[0]); p = lambda u, d, z, n=n, side=side: at(side[0] * u + n[0] * d, 12 + side[1] * u + n[1] * d, z)
        strip(p(-2.6, 7.0, 20.2), p(2.6, 7.0, 20.2), (-n[0] * .6, -n[1] * .6, 1), 70, W, .5); strip(p(-1.9, 4.1, 30.9), p(1.9, 4.1, 30.9), (-n[0] * .5, -n[1] * .5, 1), 300, amber, .4); strip(p(-1.2, 1.5, 31.4), p(1.2, 1.5, 31.4), (0, 0, 1), 150, amber, .6); strip(p(-1, 2.9, 36.8), p(1, 2.9, 36.8), (-n[0] * .5, -n[1] * .5, 1), 240, amber, .4)
    M['face'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.85, .78, .60, 1); glowing(M, 'face', (1.0, .95, .84), 1.25); M['gilt'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.03, .02, .015, 1)
    # the courts, by the lamps on their galleries; the name by the gate
    for s in (-1, 1):
        for z, w in ((T.F1 - .8, 26), (T.F2 - .5, 24), (T.ENT - 1.0, 24)): strip(at(s * 22, 20, z), at(s * 22, 64, z), (s * .5, 0, -1), w, warm)
    strip(at(10, -29.6, .4), at(28, -29.6, .4), (0, 1, .9), 26, W, .4)
    P.lamps(M, coll, T.Q.LAMPS, 900, 260)


def dress(M, obs, coll, look, T):
    P.leaves(M)
    if look == 'day': P.indoors(M)
    if look == 'night': lights(M, obs, coll, T)
    P.weather(M, AGE, ('stucco', 'stucco2', 'trim', 'granite', 'hut', 'unit'), ('deck', 'roof', 'pave', 'metal'), .7); P.city.weather(M, ('brick', 'brick2'), ('terra',), .5); P.patched(M['brick'], (.25, .085, .06), .45, .9, (1, 1, 1))
