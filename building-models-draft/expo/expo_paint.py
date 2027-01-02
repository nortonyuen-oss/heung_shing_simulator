"""香城會議展覽中心 in colour: weather on the white metal roofs, blue glass under them; after dark (all lamps steady) the great hall glows through its glass and the wings' undersides catch the light."""
import math

import civic_paint as P
from looks import glowing, strips

AGE = {'skin': (.05, .50, .10, 0), 'skin2': (.06, .55, .10, 0), 'rib': (.05, .4, .05, 0), 'fascia': (.05, .55, .08, 0), 'soffit': (.05, .4, 0, 0), 'band': (.05, .55, .06, 0), 'band2': (.06, .6, .06, 0), 'grey': (.1, .7, .08, 0), 'gold': (.05, .2, 0, 0)}


def lights(M, obs, coll, T):
    P.rooms(M, obs, {'blue': .85, 'blue2': .95, 'clear': 1.15}, cool=(.66, .92, 1.0)); strip = strips(coll); W, warm = P.WHITE, P.WARM; at = T.W
    # the hall in the bow: lamps inside its foot and head; the soffits of the beak and the wings, from the balconies and the terraces
    for p, q in zip(T.BOW[1:-2:2], T.BOW[3::2]):
        n = ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 42); L = math.hypot(*n); n = (n[0] / L, n[1] / L); off = lambda a, d, z: at(a[0] + n[0] * d, a[1] + n[1] * d, z)
        strip(off(p, 2.0, 24.2), off(q, 2.0, 24.2), (n[0] * .35, n[1] * .35, 1), 110, W, .8); strip(off(p, 3.4, 13.8), off(q, 3.4, 13.8), (-n[0], -n[1], -.9), 24, warm); strip(off(p, 2.4, 20.8), off(q, 2.4, 20.8), (-n[0], -n[1], -.9), 24, warm); strip(off(p, 2, 5.2), off(q, 2, 5.2), (0, 0, -1), 46, warm)
    for s in (-1, 1):
        for line in (T.FLANK, T.SIDE):
            for p, q in zip(line[:-1:2], line[2::2]):
                n = (q[1] - p[1], p[0] - q[0]); L = math.hypot(*n); n = (n[0] / L, n[1] / L); up = 27.4 if p[1] > 52 else 9.6; off = lambda a, d, z: at(s * (a[0] + n[0] * d), a[1] + n[1] * d, z)
                strip(off(p, 2.0, up), off(q, 2.0, up), (s * n[0] * .5, n[1] * .5, 1), 40, W, .8); strip(off(p, .6, 5.2), off(q, .6, 5.2), (0, 0, -1), 34, warm)
                if p[1] > 66: strip(off(p, 7.5, 1.2), off(q, 7.5, 1.2), (-s * n[0], -n[1], 1.1), 26, W)                 # the white blades of the halls
        for y in (80, 90, 100): strip(at(s * 80, y, 8.6), at(s * 80, y + 9, 8.6), (0, 0, -1), 46, W, 2)
    # the roofs, faintly, from the flat one between them
    for s in (-1, 1): strip(at(s * 40, 66, 52), at(s * 40, 150, 52), (s * .7, 0, -1), 16, (.80, .90, 1.0), 2)
    strip(at(-20, 140, 64), at(20, 140, 64), (0, -.5, -1), 34, (.80, .90, 1.0), 3); strip(at(-30, 20, 76), at(30, 20, 76), (0, .25, -1), 24, (.80, .90, 1.0), 3)
    # the gilt flower, the name
    for k in range(4): a = math.pi / 2 * k + .5; x, y = 100 + 5.2 * math.cos(a), 11.5 + 5.2 * math.sin(a); strip((x - .5, y, .6), (x + .5, y, .6), (-math.cos(a), -math.sin(a), 1.0), 190, W, .4)
    glowing(M, 'gold', (1.0, .62, .16), .12); strip((148, 21.5, .5), (172, 21.5, .5), (0, 1, .95), 26, W, .4)
    for k in range(5): strip(at(-54 + 24 * k, 168, 5.0), at(-46 + 24 * k, 168, 5.0), (0, 0, -1), 30, W)
    P.lamps(M, coll, (), 1500)


def dress(M, obs, coll, look, T):
    P.leaves(M)
    for n in M:
        g = n.split('_')[0]
        if g in ('blue', 'blue2', 'clear'): P.sky(M[n], (.16, .42, .50) if g != 'clear' else (.24, .40, .42), .5)
    if look == 'day': P.indoors(M)
    if look == 'night': lights(M, obs, coll, T)
    P.weather(M, AGE, ('band', 'band2', 'grey', 'fascia', 'hut', 'unit'), ('deck', 'flag'), .7); P.city.weather(M, (), ('skin', 'skin2'), .38)
