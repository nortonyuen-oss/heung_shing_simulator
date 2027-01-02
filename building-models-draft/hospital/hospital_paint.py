"""香城醫院 in colour: rain streaks on the white tiles, and the wards after dark (all lamps steady): cool white rooms, warm ones between, the red sign of 急症室."""
import civic_paint as P
from looks import glowing, strips


def lights(M, obs, coll, T):
    P.rooms(M, obs, {'teal': 1.0, 'teal2': 1.1}); strip = strips(coll); W, C = P.WHITE, P.COOL
    glowing(M, 'black', (.80, .94, 1.0), 1.25); glowing(M, 'red', (1.0, .05, .03), 1.5); M['black'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.5, .6, .65, 1)
    # the base: its bays from behind the piers, the forecourt's edge
    strip((T.LEFT + 2, T.FRONT - 3.2, 6.6), (T.RIGHT - 2, T.FRONT - 3.2, 6.6), (0, 1, -.55), 24, W, .8); strip((T.RIGHT + 3.2, T.FRONT + 2, 6.6), (T.RIGHT + 3.2, 62, 6.6), (-1, 0, -.55), 24, W, .8); strip((T.RIGHT + 3.2, 86, 6.6), (T.RIGHT + 3.2, T.BACK - 2, 6.6), (-1, 0, -.55), 12, W, .8)
    # the tall block's head, where the name is, from the terrace below it
    x0, y0, x1, y1, n = T.T; z = T.POD + 5 * T.H
    strip((x0 + 2, y0 - 5, z - 9), (x1 - 2, y0 - 5, z - 9), (0, 1, 1.25), 34, W, .8); strip((x1 + 4, y0 + 2, T.POD + 20), (x1 + 4, y1 - 4, T.POD + 20), (-1, 0, .9), 20, W, .8)
    # the wings' walls, faintly from the roof of the base; the ambulances' porch, white and bright
    for m in (T.A, T.R): strip((m[0] + 2, m[1] - 1.6, T.POD + .4), (m[2] - 2, m[1] - 1.6, T.POD + .4), (0, .3, 1), 30, W)
    strip((T.R[2] + 1.4, T.R[1] + 2, T.POD + .4), (T.R[2] + 1.4, T.R[3] - 2, T.POD + .4), (-.3, 0, 1), 30, W)
    x0, y0, x1, y1 = T.AMB; strip((x0 + 4, y0 + 2, 5.1), (x0 + 4, y1 - 2, 5.1), (0, 0, -1), 95, C, 2.5); strip((x1 + 4, y0 + 1, 4.4), (x1 + 4, y1 - 1, 4.4), (-1, 0, .5), 16, W)
    strip((75, 8.4, .8), (89, 8.4, .8), (0, 1, .9), 26, W, .4)                                   # the name by the corner
    for a, c, y in ((17, 27, 29.4), (98, 106, 8.5)): strip((a, y, 2.9), (c, y, 2.9), (0, 0, -1), 30, W)
    P.lamps(M, coll, T.LAMPS)


def dress(M, obs, coll, look, T):
    P.leaves(M)
    for n in M:
        if n.split('_')[0] in ('teal', 'teal2'): P.sky(M[n], (.16, .30, .33), .6)
    if look == 'day': P.indoors(M)
    if look == 'night': lights(M, obs, coll, T)
    P.weather(M, {'joint': (.1, .4, 0, 0), 'tile': (.04, .34, .04, 0), 'tile2': (.05, .4, .03, 0), 'sill': (.02, .2, 0, 0)}, ('tile2', 'panel', 'hut', 'unit'), ('deck', 'flag'), .45); P.city.weather(M, ('tile', 'sill'), (), .38)
