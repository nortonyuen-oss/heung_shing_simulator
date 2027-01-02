"""香城會議展覽中心 in colour: weather on the white metal roofs, blue glass under them; after dark (all lamps steady) the great hall glows through its glass and the wings' undersides catch the light."""
import math

import civic_paint as P
from looks import glowing, strips

# kept clean: a light hand (Norton 2027-01-02)
AGE = {'skin': (0, .10, 0, 0), 'skin2': (0, .14, 0, 0), 'rib': (0, .15, 0, 0), 'fascia': (0, .18, 0, 0), 'soffit': (0, .2, 0, 0), 'band': (0, .18, 0, 0), 'band2': (0, .22, 0, 0), 'grey': (.04, .28, 0, 0), 'gold': (0, .1, 0, 0), 'deck': (.05, .35, 0, 0), 'flag': (.05, .25, 0, 0), 'panel': (0, .2, 0, 0), 'steel': (0, .15, 0, 0), 'white': (0, .15, 0, 0)}


def silver(m, dark, pale, metal=.55, rough=.30):
    """brushed metal sheets: cool, a soft sheen running down the curve, each sheet a little different."""
    p = m.node_tree.nodes['Principled BSDF']; q = P.ship_age.Nodes(m); p.inputs['Metallic'].default_value = metal; p.inputs['Roughness'].default_value = rough
    q.l.new(q.mix(q.ramp(q.noise(.035, (1, 1, 1), 2, .5, off=5), .34, .66), dark, pale), p.inputs['Base Color'])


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
    for s in (-1, 1): strip(at(s * 55, 40, 110), at(s * 55, 160, 110), (-s * .3, 0, -1), 62, (.80, .90, 1.0), 6)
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
    P.weather(M, AGE, ('band', 'band2', 'grey', 'hut', 'unit'), ('deck', 'flag'), .22)
    silver(M['skin'], (.33, .365, .40), (.48, .52, .56)); silver(M['skin2'], (.25, .28, .31), (.40, .435, .47)); silver(M['fascia'], (.28, .31, .34), (.36, .39, .42), .5, .35)
