"""香城理工大學 in colour: forty years on red brick, green-blue glass in 李超人樓; after dark (all lamps steady) the white signs, classrooms lit in rows, the court and the glass drum."""
import math

import civic_paint as P
from looks import glowing, strips

AGE = {'brick': (.16, .50, 0, 0), 'brick2': (.16, .55, 0, 0), 'plum': (.14, .45, 0, 0), 'louvre': (.1, .5, .15, 0), 'inner': (.1, .4, 0, 0)}


def lights(M, obs, coll, T):
    P.rooms(M, obs, {'glass': 1.0, 'sky': .9, 'sky2': 1.0}, cool=(.84, .98, .96)); strip = strips(coll); W, warm = P.WHITE, P.WARM
    glowing(M, 'sign', (1.0, .93, .80), 1.0); M['sign'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.5, .5, .48, 1); 'sign' in obs and setattr(obs['sign'], 'visible_diffuse', False)
    x, y, r, top = T.RND
    for k in range(5): a = math.radians(-112 + 33.5 * k); q = lambda d, da=0: (x + (r + d) * math.cos(a + da), y + (r + d) * math.sin(a + da)); [strip((*q(d, -.06), z), (*q(d, .06), z), (-math.cos(a), -math.sin(a), k_), w, (1.0, .76, .46), 1) for d, z, k_, w in ((9, 7, .35, 230), (11, 17, .25, 260), (11, 28, -.05, 230))]          # the round tower, washed evenly from the road as in the night photographs
    # the ranges by the road: from the planting, and behind the piers under them
    strip((38, 11.4, 1.3), (88, 11.4, 1.3), (0, .28, 1), 52, (1.0, .74, .42), .5); strip((108.6, 32, 1.3), (108.6, 90, 1.3), (-.28, 0, 1), 52, (1.0, .74, .42), .5)
    strip((34, 14.8, 4.1), (90, 14.8, 4.1), (0, .3, -1), 22, W); strip((105.2, 32, 4.1), (105.2, 90, 4.1), (-.3, 0, -1), 22, W); strip((105.2, 98, 4.1), (105.2, 112, 4.1), (-.3, 0, -1), 22, W)
    # the court, the steps, the library's garden
    for y_ in (36, 50, 64, 76): strip((40, y_, T.POD + 5.5), (84, y_, T.POD + 5.5), (0, 0, -1), 13, warm, 2)
    strip((7, 23, 2.6), (27, 23, 2.6), (0, 1, .35), 24, W); strip((7, 39.2, T.POD + 3.8), (27, 39.2, T.POD + 3.8), (0, -.6, -1), 24, W); strip((6, 5.0, .9), (27, 5.0, .9), (0, 1, .7), 22, W, .4); strip((9, 43, T.POD + 15.2), (27, 43, T.POD + 15.2), (0, .5, -1), 16, warm)
    # 李超人樓: under it, its name's band, the drum's foot and its columns
    x0, y0, x1, y1, n = T.TALL_BLOCK; z = T.POD + 4.6 + n * 3.9
    strip((x0 + 2, y0 + 1.5, T.POD + 3.9), (x1 - 2, y0 + 1.5, T.POD + 3.9), (0, -.2, -1), 40, warm); strip((x1 - 1.5, y0 + 2, T.POD + 3.9), (x1 - 1.5, y1 - 2, T.POD + 3.9), (.2, 0, -1), 40, warm)
    for k in range(8): a = math.pi * 2 * k / 8; u = lambda d, da=0: (52 + d * math.cos(a + da), 90 + d * math.sin(a + da)); strip((*u(9.9, -.22), z + .5), (*u(9.9, .22), z + .5), (math.cos(a) * .25, math.sin(a) * .25, 1), 105, warm, .5)
    P.lamps(M, coll, T.Q.LAMPS, 1100)


def dress(M, obs, coll, look, T):
    P.leaves(M)
    for n in M:
        g = n.split('_')[0]
        if g in ('sky', 'sky2'): P.sky(M[n], (.20, .46, .52), .55)
    if look == 'day': P.indoors(M)
    if look == 'night': lights(M, obs, coll, T)
    P.weather(M, AGE, ('brick', 'brick2', 'plum', 'concrete', 'coping', 'hut', 'unit'), ('deck', 'pave', 'pave2'), .7)
    for n in ('brick', 'brick2'): P.patched(M[n], (.245, .080, .05), .45, .5, (1, 1, 1))
