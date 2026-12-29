"""舢舨 1 A fibreglass harbour skiff, pale blue inside: six floor hatches, a mooring post, her outboard wrapped in cloth.

python sanpan1.py [--look grey|day|night] [--out DIR] [--only view,view] [--samples 40] [--save]

Measured from three photographs taken from nearly one spot: her hatches, taken as level rectangles, gave the cameras; the
two sides of her rail, taken as alike, gave its height. A jerry can in the boat beside her set the scale (about 6.9 m
long, give or take a tenth). Her outboard's shape under the cloth and all of her below the water are estimates."""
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

L, FLOOR = 6.9, .27
H = B.Hull([(-.32, .10), (0, .05), (.66, 0)], [(-.32, 5.0), (-.15, 5.62), (0, 5.95), (.25, 6.28), (.55, 6.68), (.82, L)], [(0, .60), (2.5, .60), (4.5, .64), (6, .73), (L, .82)],
           [(0, 1.02), (.7, 1.11), (1.5, 1.17), (2.6, 1.21), (3.6, 1.22), (4.4, 1.17), (5.0, 1.07), (5.6, .89), (6.1, .66), (6.5, .40), (6.75, .20), (L, .08)],
           [(0, .86), (1.5, .95), (3, .95), (4, .87), (5, .66), (5.8, .42), (6.3, .24), (L, .03)], [(0, .55), (3, .50), (4.5, .32), (5.8, .10), (L, .01)], [(0, .62), (3, .60), (4.5, .66), (5.5, .74), (6.4, .72), (L, .5)], keel=-.32, boot=.04)
HATCH = ((.30, .95, .50, .51), (1.07, 1.78, .50, .51), (1.90, 2.84, .52, .52), (3.28, 3.94, .47, .47), (4.27, 4.90, .47, .46), (5.10, 5.70, .37, .31))
OFF = .10                                                     # the hatches lie a little to port of her middle
DAY = {'hull': ((.62, .63, .60), .45), 'boot': ((.30, .33, .30), .6), 'inside': ((.055, .30, .70), .5), 'lip': ((.09, .36, .74), .5), 'edge': ((.72, .73, .70), .5), 'hatch': ((.12, .42, .78), .5), 'pvc': ((.42, .60, .74), .4), 'cloth': ((.20, .45, .62), .9), 'oldspar': ((.36, .34, .30), .85),
       'steel': ((.55, .56, .56), .3), 'iron': ((.05, .05, .05), .6), 'brass': ((.50, .40, .22), .35), 'rubber': ((.02, .02, .021), .8), 'rope': ((.05, .05, .06), .9), 'white': ((.75, .75, .72), .5), 'motor': ((.05, .07, .10), .35), 'motorleg': ((.10, .11, .12), .45), 'trim': ((.5, .5, .5), .4), 'bulb': ((.9, .85, .7), .3), 'glass': ((.05, .06, .07), .1), 'seam': ((.05, .06, .07), .8)}

# her fictional number, and one steady lamp by night
LAMPS = [('point', (1.02, .02, 1.90), None, Y.WARM, 9), ('spot', (1.05, .02, 1.74), (.35, 0, -1), Y.WARM, 44)]
def names(): return [Y.at_bow(H, 'HS 20718', 5.55, .40, .13, 'slate')]


def build(look='grey', pose='port'):
    K.reset_scene(40); coll = bpy.data.collections.new('Sanpan 1'); bpy.context.scene.collection.children.link(coll); b = B.Batch()
    S.shell(b, H, FLOOR, 6.05)
    for x0, x1, w0, w1 in HATCH: S.hatch(b, x0, x1, w0, w1, OFF if x0 < 5 else .04, FLOOR)
    top = FLOOR + .07
    B.spar(b, 'oldspar', (1.01, .02, FLOOR), (.99, .02, 1.72), .085, .075); b.box('white', (1.035, -.02, 1.36), (1.06, .06, 1.52)); b.box('steel', (1.05, -.035, 1.40), (1.065, .075, 1.43))
    b.tube('pvc', [(1.62, .82, FLOOR + .07), (1.60 + 3.2, .72, FLOOR + .10)], .055, 14); b.tube('pvc', [(4.70, .7235, FLOOR + .099), (4.86, .718, FLOOR + .10)], .066, 14); b.tube('pvc', [(1.56, .82, FLOOR + .07), (1.68, .82, FLOOR + .07)], .066, 14); B.rope(b, (3.05, .70, FLOOR + .02), (3.05, .93, FLOOR + .10), r=.007); B.rope(b, (3.1, .72, FLOOR + .10), (3.0, .90, FLOOR + .16), r=.007)
    # the bar that locks two hatches, and its padlock
    b.tube('steel', [(3.52, OFF - .02, top + .02), (3.6, OFF - .02, top + .035), (4.92, OFF - .02, top + .03)], .012, 6); b.box('brass', (4.90, OFF - .05, top - .055), (4.935, OFF + .01, top + .0)); b.tube('steel', [(4.918, OFF - .038, top), (4.918, OFF - .036, top + .035), (4.918, OFF - .004, top + .035), (4.918, OFF - .002, top)], .006, 5); b.box('steel', (3.47, OFF - .05, top), (3.55, OFF + .01, top + .012))
    # a wire along the floor, round the hatches to the bow; the bow post; scuppers
    P = [(1.86, .66), (2.6, .665), (3.0, .60), (3.6, .62), (4.6, .60), (5.0, .52), (5.5, .42), (5.78, .33), (5.98, .12)]; b.tube('rope', [V((x, y, FLOOR + .015)) for x, y in P], .008, 5)
    for s in SIDES: b.tube('steel', [(6.02, s * .05, FLOOR), (6.02, s * .05, FLOOR + .15)], .018, 8); b.box('iron', (2.3, s * (H.half(H.u(2.3, FLOOR + .05), FLOOR + .05) - .105), FLOOR + .02), (2.38, s * (H.half(H.u(2.3, FLOOR + .05), FLOOR + .05) - .085), FLOOR + .08))
    b.tube('steel', [(6.02, -.13, FLOOR + .10), (6.02, .13, FLOOR + .10)], .013, 7); b.box('steel', (5.97, -.10, FLOOR), (6.07, .10, FLOOR + .012)); B.rope(b, (6.02, .0, FLOOR + .10), (L - .06, 0, H.rail(L) + .05), r=.02)
    # the outboard under its cloth, tied at the neck
    at = S.outboard(b, -.03, .02, .60, 1.05, wrap='cloth', tilt=.10); b.tube('rope', [at(.165 + .16 * math.cos(t), .115 * math.sin(t), .105) for t in np.linspace(0, 2 * math.pi, 15)], .014, 5, caps=False)
    B.rope(b, at(.02, .05, .10), (.98, .05, FLOOR + .10), .10, .011)
    b.ball('bulb', (.99, .02, 1.79), .035, 8, 6); b.tube('iron', [(.99, .02, 1.72), (.99, .02, 1.765)], .03, 8)
    B.finish(b, DAY, look, coll, LAMPS, names(), age=.42, weed=(.0, .10), table=S.AGE, wet=('hull', 'boot'))
    return coll


if __name__ == '__main__':
    B.run(build, 'sanpan1', L, 2.5, 1.9, {'near': ((.35, -.75, .62), 5.0, (1.6, 0, .6), (1600, 1100)), 'fore': ((.8, -.45, .75), 4.6, (5.2, 0, .45), (1600, 1100)),
        'port': ((0, 1, 0), 9.4, (3.0, 0, 0.7), (1600, 800)), 'starboard': ((0, -1, 0), 9.4, (3.0, 0, 0.7), (1600, 800)), 'top': ((0, 0, 1), 9.4, (3.0, 0, 0), (1600, 720))}, HERE)      # (her outboard behind the stern and all)
