"""舢舨 3 A white fibreglass harbour skiff: a tall blue board before her outboard, ice boxes, thin tyres hung on her sides.

python sanpan3.py [--look grey|day|night] [--out DIR] [--only view,view] [--samples 40] [--save]

Measured from three photographs taken from nearly one spot, together with the pale blue skiff moored beside her: the same
cameras, her own hatches as level rectangles, a 20 litre jerry can for the scale (about 6.8 m long, give or take a
tenth). Her outboard stands hidden behind the board in every picture: an ordinary 40 horsepower one is an estimate."""
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Vector as V

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE]
import boat_kit as B
from boat_kit import SIDES, lerp
import boat_look as Y
import skiff_kit as S
import vehicle_kit as K

L, FLOOR = 6.8, .28
H = B.Hull([(-.32, .10), (0, .05), (.68, 0)], [(-.32, 4.9), (-.15, 5.45), (0, 5.8), (.25, 6.16), (.6, 6.58), (.86, L)], [(0, .64), (2.5, .62), (4.5, .67), (6, .78), (L, .86)],
           [(0, .98), (.6, 1.06), (1.4, 1.12), (2.6, 1.15), (3.8, 1.15), (4.5, 1.10), (5.1, 1.00), (5.7, .78), (6.2, .48), (6.55, .22), (L, .06)],
           [(0, .84), (1.5, .92), (3, .91), (4, .84), (5, .62), (5.7, .33), (6.4, .09), (L, .03)], [(0, .55), (3, .50), (4.5, .32), (5.7, .10), (L, .01)], [(0, .62), (3, .60), (4.5, .66), (5.5, .72), (6.3, .60), (L, .5)], keel=-.32, boot=.04)
OFF = -.06
HATCH = ((1.24, 1.72, .30, .31), (1.98, 2.52, .37, .38), (2.72, 3.32, .41, .42), (3.62, 4.10, .43, .40), (4.32, 5.02, .37, .40))
TYRES = ((1, 1.35, .10), (1, 2.25, .10), (1, 3.75, .10), (-1, 1.75, .10), (-1, 2.85, .10))
DAY = {'hull': ((.66, .67, .64), .45), 'boot': ((.28, .31, .28), .6), 'inside': ((.70, .71, .68), .55), 'lip': ((.68, .69, .66), .55), 'edge': ((.60, .61, .58), .55), 'hatch': ((.72, .73, .70), .5), 'board': ((.012, .055, .40), .45), 'oldspar': ((.36, .25, .14), .85), 'crate': ((.48, .32, .17), .8), 'greenbox': ((.015, .11, .075), .5),
       'chest': ((.66, .67, .62), .5), 'chestlid': ((.74, .75, .71), .5), 'seam': ((.05, .06, .07), .8), 'canyellow': ((.66, .46, .02), .45), 'cangreen': ((.03, .26, .06), .45), 'cap': ((.45, .02, .03), .5), 'iron': ((.03, .03, .035), .6), 'steel': ((.58, .59, .59), .3), 'pole': ((.62, .62, .60), .4), 'cloth': ((.06, .06, .08), .95),
       'strap': ((.44, .16, .15), .9), 'rubber': ((.02, .02, .021), .8), 'rope': ((.45, .42, .34), .9), 'pvc': ((.68, .68, .66), .4), 'motor': ((.05, .06, .08), .35), 'motorleg': ((.10, .11, .12), .45), 'trim': ((.5, .5, .5), .4), 'bulb': ((.9, .85, .7), .3), 'glass': ((.05, .06, .07), .1)}

# her fictional number, and one steady lamp by night
LAMPS = [('point', (1.28, -.06, 3.05), None, Y.WARM, 9), ('spot', (1.30, -.06, 2.80), (.35, 0, -1), Y.WARM, 90)]
def names(): return [Y.at_bow(H, 'HS 31642', 5.45, .42, .13, 'slate')]


def build(look='grey', pose='port'):
    K.reset_scene(40); coll = bpy.data.collections.new('Sanpan 3'); bpy.context.scene.collection.children.link(coll); b = B.Batch()
    S.shell(b, H, FLOOR, 5.95, lip=.08, bay=.40)
    for x0, x1, w0, w1 in HATCH: S.hatch(b, x0, x1, w0, w1, OFF, FLOOR, .055)
    # the blue board, standing across her before the engine, and the pole lashed to it
    x, z = 1.05, FLOOR; P = [V((x, y, zz)) for y, zz in ((-.44, z), (.24, z), (.24, 1.70), (.21, 1.76), (-.41, 1.76), (-.44, 1.70))]; b.plate('board', P, (.13, 0, 0)); b.box('oldspar', (.72, -.40, z), (1.05, -.34, z + .5)); b.box('oldspar', (.72, .14, z), (1.05, .20, z + .5))
    q = x + .18; b.tube('pole', [(q, -.08, z + .09), (q, -.06, 2.85)], .021, 9); b.tube('iron', [(q, -.08, z + .07), (q, -.08, z + .13)], .035, 9); b.tube('iron', [(q, -.074, 1.0), (q, -.074, 1.03)], .026, 9); b.tube('iron', [(q, -.06, 2.85), (q, -.06, 2.91)], .028, 9); b.ball('bulb', (q, -.06, 2.94), .035, 9, 7)
    # a jacket hung over the pole, folds and all
    rows = []
    for k, t in enumerate(np.linspace(0, 1, 9)):
        w = lerp(.13, .085, t) + .012 * math.sin(k * 2.1); rows.append([V((q + .035 + .028 * math.cos(3 * a + k * .5) + .05 * math.sin(a), -.12 + w * math.cos(a) - .03 * t, 1.84 - .80 * t)) for a in np.linspace(0, 2 * math.pi, 19)])
    B.sheet(b, 'cloth', rows); b.soft.add('cloth'); b.ball('cloth', (q + .03, -.08, 1.86), .125, 12, 8, .7); b.tube('cloth', [(q + .06, .02, 1.86), (q + .075, .06, 1.62), (q + .06, .05, 1.38)], [.06, .055, .04], 9)
    # the rod from the board's foot to the mooring posts; the posts, their bar and the red strap round them
    b.tube('steel', [(q + .02, -.09, z + .07), (2.62, -.09, z + .072), (3.92, -.09, z + .074)], .012, 7); b.ball('steel', (2.62, -.09, z + .075), .022, 8, 6)
    for s in SIDES: b.tube('steel', [(3.94, OFF + s * .18, z + .05), (3.94, OFF + s * .18, z + .40)], .026, 10); b.tube('steel', [(3.94, OFF + s * .10, z + .28), (3.94, OFF + s * .34, z + .28)], .022, 10); b.box('steel', (3.87, OFF + s * .18 - .06, z + .05), (4.01, OFF + s * .18 + .06, z + .066))
    ring = [V((3.94 + .05 * math.sin(a), OFF + .22 * math.cos(a), z + .20)) for a in np.linspace(0, 2 * math.pi, 25)]
    for h in (0, .035): B.sweep(b, 'strap', [p + V((0, 0, h)) for p in ring[:-1]], .012, .065, closed=True)
    for s in SIDES: a, c = V((3.98, OFF + s * .20, z + .20)), V((5.72, s * (H.half(H.u(5.72, .75), .75) - .03), H.rail(5.72) + .03)); B.sweep(b, 'strap', [a, a.lerp(c, .5) - V((0, 0, .03)), c], .055, .008)
    # what lies about: a wooden stool, cans, a battery, ice boxes with boards on them
    b.box('crate', (1.36, -.86, z), (1.39, -.60, z + .32)); b.box('crate', (1.66, -.86, z), (1.69, -.60, z + .32)); b.box('crate', (1.35, -.87, z + .32), (1.70, -.59, z + .345))
    S.can(b, 1.16, .44, z, 'canyellow', .30, .22, .42); S.can(b, .72, .66, z, 'cangreen', .34, .20, .26, .5); b.box('iron', (1.40, .30, z), (1.60, .48, z + .20)); b.box('pvc', (1.39, .295, z + .20), (1.61, .485, z + .215)); [b.tube('steel', [(1.5, y, z + .21), (1.5, y, z + .235)], .012, 7) for y in (.34, .44)]
    b.box('chest', (1.66, .50, z), (2.18, .93, z + .33)); b.box('oldspar', (1.70, .53, z + .33), (2.06, .72, z + .37)); b.box('oldspar', (1.72, .74, z + .33), (2.04, .91, z + .37))
    S.chest(b, 2.24, 2.62, .72, .98, z, .44, 'greenbox', 'chestlid', hinge=False); S.chest(b, 2.22, 2.50, .42, .69, z, .24, 'oldspar', 'chestlid', hinge=False)
    b.tube('pvc', [(2.42, -.93, z), (2.30, -.99, z + .30)], .035, 10); b.box('oldspar', (2.22, -.78, z), (2.44, -.66, z + .14)); b.box('oldspar', (1.98, -.80, z), (2.20, -.67, z + .10)); B.coil(b, 2.1, -.72, z + .14, .10, 3, .012)
    # a coil on the rail, ropes, the tyres
    for s, x, d in TYRES: S.tyre(b, H, x, s, .25, .10, d)
    B.rope(b, (3.98, OFF + .22, z + .10), (3.0, .5 * 2 * H.half(H.u(3.0, .6), .6) - .04, H.rail(3.0) + .02), .06, .014); S.cleat(b, 6.32, 0, H.rail(6.32) + .04, 1.0, False)
    for s in SIDES: b.tube('rope', [(.06, s * .90, H.rail(0) + .02), (.10, s * .84, H.rail(0) + .07), (.05, s * .80, H.rail(0) + .02)], .014, 6); B.rope(b, (.08, s * .86, H.rail(0)), (.60, s * .42, z + .05), .03, .011)
    S.outboard(b, -.03, 0, .64, 1.0)
    B.finish(b, DAY, look, coll, LAMPS, names(), age=.42, weed=(.0, .10), table=S.AGE, wet=('hull', 'boot'))
    return coll


if __name__ == '__main__':
    B.run(build, 'sanpan3', L, 2.6, 2.95, {'near': ((.62, -.55, .62), 4.6, (1.7, 0, .75), (1600, 1100)), 'fore': ((.8, .5, .7), 4.6, (4.9, 0, .45), (1600, 1100)),
        'port': ((0, 1, 0), 9.4, (3.0, 0, 1.1), (1600, 800)), 'starboard': ((0, -1, 0), 9.4, (3.0, 0, 1.1), (1600, 800)), 'top': ((0, 0, 1), 9.4, (3.0, 0, 0), (1600, 720))}, HERE)      # (her outboard behind the stern and all)
