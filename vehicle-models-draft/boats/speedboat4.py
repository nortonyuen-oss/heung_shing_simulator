"""快艇 4 A white open speedboat with a dark hull: a wheel on a low console, three lidded boxes, one big outboard.

python speedboat4.py [--look grey|day|night] [--out DIR] [--only view,view] [--samples 40] [--save]

Measured from two photographs taken from nearly one spot, the cameras worked out on the skiff beside her; her length of
about 7 m follows from the same jerry can that set the skiffs' scale. Her starboard side is the port side mirrored; the
well under the engine and all of her below the water are estimates."""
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

L, FLOOR = 7.0, .22
H = B.Hull([(-.35, .15), (0, .06), (.74, 0)], [(-.35, 4.9), (-.18, 5.5), (0, 5.85), (.3, 6.35), (.62, 6.78), (.92, L)], [(0, .74), (3, .74), (5, .79), (6.3, .87), (L, .92)],
           [(0, 1.02), (.8, 1.10), (2, 1.18), (3.4, 1.22), (4.6, 1.21), (5.3, 1.15), (5.8, 1.03), (6.2, .83), (6.5, .62), (6.75, .40), (6.92, .21), (L, .11)],
           [(0, .92), (2, 1.0), (3.5, .96), (4.5, .84), (5.3, .60), (5.9, .32), (6.6, .09), (L, .04)], [(0, .45), (3, .40), (4.6, .24), (5.8, .08), (L, .01)], [(0, .68), (3, .66), (5, .62), (L, .6)], keel=-.35, boot=.05, band=[(0, .30), (4, .30), (6, .33), (L, .42)])
DAY = {'hull': ((.022, .028, .036), .35), 'band': ((.62, .63, .61), .4), 'boot': ((.05, .06, .06), .55), 'inside': ((.70, .70, .67), .5), 'lip': ((.68, .69, .67), .5), 'edge': ((.62, .63, .61), .45), 'chest': ((.72, .72, .69), .45), 'chestlid': ((.77, .77, .74), .45), 'seam': ((.05, .06, .07), .8), 'shell': ((.74, .74, .71), .4),
       'pad': ((.42, .46, .52), .7), 'dark': ((.015, .017, .02), .7), 'rubrail': ((.03, .03, .035), .55), 'line': ((.60, .61, .59), .5), 'canyellow': ((.55, .40, .14), .5), 'cap': ((.45, .02, .03), .5), 'float': ((.80, .20, .10), .55), 'steel': ((.58, .59, .59), .3), 'iron': ((.03, .03, .035), .55), 'white': ((.75, .75, .72), .5),
       'rubber': ((.02, .02, .021), .8), 'rope': ((.10, .11, .12), .9), 'strap': ((.60, .60, .57), .9), 'motor': ((.030, .045, .075), .28), 'motorleg': ((.045, .055, .075), .4), 'trim': ((.45, .47, .50), .35), 'lens': ((.05, .06, .07), .1), 'bulb': ((.9, .85, .7), .3), 'glass': ((.05, .06, .07), .1), 'navred': ((.5, .02, .02), .3), 'navgreen': ((.02, .4, .1), .3)}


def loft(b, mat, rings, flip=False, lid=True):
    B.sheet(b, mat, [r + r[:1] for r in rings], flip=flip)
    if lid: b.poly(mat, rings[-1] if flip else rings[-1][::-1])


def slab(x0, x1, w, y, z, r=.06, n=4):
    """a level rounded rectangle, counter-clockwise from above."""
    out = []
    for cx, cy, a0 in ((x1 - r, w - r, 0), (x0 + r, w - r, 1), (x0 + r, -w + r, 2), (x1 - r, -w + r, 3)): out += [V((cx + r * math.cos(a), y + cy + r * math.sin(a), z)) for a in [a0 * math.pi / 2 + q * math.pi / 2 / n for q in range(n + 1)]]
    return out


def console(b, y=.0):
    z = FLOOR; R = [slab(4.42, 5.02, .40, y, z, .07), slab(4.43, 4.97, .39, y, z + .55, .07)]
    top = [V((p.x, p.y, z + .82 - .24 * (p.x - 4.43) / .54)) for p in slab(4.44, 4.93, .38, y, 0, .07)]; loft(b, 'shell', R + [top], True); b.soft.add('shell')
    f = lambda x, yy, o: V((x, y + yy, z + .82 - .24 * (x - 4.43) / .54 + o)); b.poly('iron', [f(4.50, -.30, .006), f(4.72, -.30, .006), f(4.72, .02, .006), f(4.50, .02, .006)])
    for yy in (-.24, -.14, -.04): b.tube('steel', [f(4.61, yy, .004), f(4.61, yy, .016)], .036, 14); b.tube('lens', [f(4.61, yy, .010), f(4.61, yy, .018)], .029, 14)
    b.tube('dark', [f(4.78, .22, .0), f(4.78, .22, .008)], .05, 14)
    c, n = V((4.36, y + .06, z + .98)), V((-.75, 0, .66)); u, v = V((0, 1, 0)), n.cross(V((0, 1, 0))); b.tube('iron', [f(4.50, .06, 0), c], [.05, .03], 10); b.tube('iron', [c + (u * math.cos(t) + v * math.sin(t)) * .185 for t in np.linspace(0, 2 * math.pi, 29)], .016, 7, caps=False)
    for t in (.5, 2.6, 4.71): b.tube('iron', [c, c + (u * math.cos(t) + v * math.sin(t)) * .18], [.02, .012], 6)
    # the throttle on her starboard cheek
    b.box('iron', (4.52, y - .47, z + .40), (4.76, y - .39, z + .66)); b.tube('iron', [(4.62, y - .47, z + .54), (4.62, y - .51, z + .54)], .075, 14); b.tube('iron', [(4.62, y - .495, z + .54), (4.52, y - .50, z + .80)], [.020, .016], 7); b.tube('iron', [(4.515, y - .54, z + .81), (4.515, y - .43, z + .81)], .024, 9); b.tube('dark', [(4.50, y - .398, z + .30), (4.50, y - .405, z + .30)], .03, 12)
    b.tube('rope', [(4.60, y - .41, z + .42), (4.56, y - .46, z + .22), (4.40, y - .44, z + .10), (4.30, y - .30, z + .03)], .010, 5)

# her fictional number, and one steady lamp by night
LAMPS = [('point', (.12, .74, 1.86), None, Y.WARM, 7), ('spot', (.30, .55, 2.30), (.75, -.30, -1), Y.WARM, 40), ('spot', (4.30, 0, 1.12), (.55, 0, -1), Y.WARM, 7)]
def names(): return [Y.at_bow(H, 'HS 50927', 5.35, .36, .13, 'pale')]


def build(look='grey', pose='port'):
    K.reset_scene(40); coll = bpy.data.collections.new('Speedboat 4'); bpy.context.scene.collection.children.link(coll); b = B.Batch()
    S.shell(b, H, FLOOR, 5.74, lip=.20, t=.12, bay=.14, crown=.05); r0 = H.rail(0)
    for s in SIDES:                                                                       # rubbing strakes and lines along her side; non-slip panels on the lip
        for h, w, m in ((.70, .035, 'rubrail'), (.615, .018, 'line'), (.36, .012, 'line')): b.tube(m, H.line(s, h, 0, None, .008, 70), w * .55, 6)
        for x0, x1 in ((.7, 1.6), (1.68, 2.6), (2.68, 3.6), (3.68, 4.6)): B.sheet(b, 'chestlid', [[V((x, s * (H.half(H.u(x, .74), H.rail(x)) - d), H.rail(x) + .017)) for d in (.045, .165)] for x in np.linspace(x0, x1, 6)], flip=s > 0)
    # her after end: the engine well between two moulded quarters, a hatch on each
    z = FLOOR
    for s in SIDES:
        q = lambda x0, x1, y0, y1, h: [V((x0, s * y0, h)), V((x1, s * y0, h)), V((x1, s * y1, h)), V((x0, s * y1, h))][::s]
        loft(b, 'inside', [q(.08, .98, .40, .98, z), q(.08, .92, .42, .95, r0 - .10), q(.05, .86, .45, .92, r0 - .02)], True); b.box('pad', (.28, min(s * .52, s * .82), r0 - .02), (.72, max(s * .52, s * .82), r0 - .005)); S.cleat(b, .13, s * .84, r0 + .012, .8, False)
    b.box('inside', (.08, -.45, z), (.50, .45, r0 - .22)); b.box('inside', (.50, -.45, z), (.56, .45, r0 - .10)); b.tube('white', [(.70, -.62, z + .16), (1.06, -.62, z + .16)], .13, 18); b.tube('dark', [(1.06, -.62, z + .16), (1.065, -.62, z + .16)], .10, 18)
    # three lidded boxes in a row, the foremost with a pad; a can, the big float
    for x0, x1 in ((1.72, 2.52), (2.53, 3.33), (3.34, 4.18)): S.chest(b, x0, x1, -.46, .40, z, .50, hinge=False, t=.12)
    b.box('pad', (3.46, -.36, z + .50), (4.06, .30, z + .512)); b.tube('rope', [(4.19, -.30, z + .44), (4.20, -.30, z + .20)], .010, 5)
    S.can(b, 2.02, .12, z + .50, 'canyellow', .30, .22, .42, .25); b.ball('float', (3.72, .76, z + .52), .29, 24, 16); b.tube('rope', [(3.72 - .292 * math.cos(t), .76, z + .52 + .292 * math.sin(t)) for t in np.linspace(.4, 3.6, 16)], .008, 5); b.tube('float', [(3.72, .76, z + .79), (3.72, .76, z + .87)], .045, 10)
    B.spar(b, 'oldspar' if 'oldspar' in DAY else 'rope', (1.05, .62, z + .72), (3.25, .90, z + .74), .035); b.tube('steel', [(3.25, .90, z + .74), (3.38, .915, z + .74), (3.42, .90, z + .66), (3.36, .89, z + .62)], .010, 6)
    console(b)
    # forward of the console: the open locker in the floor, a rope, the deck and her cleat; lamps
    b.box('inside', (5.12, -.30, z), (5.64, .28, z + .26)); b.poly('dark', [V((5.17, -.25, z + .264)), V((5.58, -.25, z + .264)), V((5.58, .23, z + .264)), V((5.17, .23, z + .264))]); B.sweep(b, 'shell', [V((x, y, z + .27)) for x, y in ((5.15, -.27), (5.60, -.27), (5.60, .25), (5.15, .25))], .035, .03, closed=True); S.cleat(b, 6.45, 0, H.rail(6.45) + .055, 1.5); B.coil(b, 5.20, .46, z + .02, .10, 4, .016, 'strap')
    B.rope(b, (6.45, .02, H.rail(6.45) + .13), (5.24, .50, z + .10), .02, .014); b.box('steel', (6.62, -.05, H.rail(6.6) + .045), (6.72, .05, H.rail(6.7) + .06)); [b.ball(m, (6.67, s * .035, H.rail(6.7) + .075), .026, 9, 7) for s, m in ((1, 'navred'), (-1, 'navgreen'))]
    b.tube('steel', [(.10, .74, r0), (.10, .74, r0 + .95)], .012, 7); b.ball('bulb', (.10, .74, r0 + .98), .030, 9, 7)
    S.tyre(b, H, 3.1, -1, .20, .09, .06); S.tyre(b, H, .42, -1, .20, .09, .04)
    at = S.outboard(b, -.03, 0, r0 - .02, 1.32); b.tube('rope', [at(-.02, .10, .20), (.25, .16, r0 + .10), (.40, .30, r0 - .10), (.52, .30, z + .12)], .020, 6)
    B.finish(b, DAY, look, coll, LAMPS, names(), age=.42, weed=(.0, .10), table=S.AGE, wet=('hull', 'boot'))
    return coll


if __name__ == '__main__':
    B.run(build, 'speedboat4', L, 2.6, 1.8, {'near': ((.35, -.75, .62), 5.2, (1.5, 0, .65), (1600, 1100)), 'fore': ((.75, -.55, .7), 4.8, (4.9, 0, .5), (1600, 1100)),
        'port': ((0, 1, 0), 9.4, (3.0, 0, 0.6), (1600, 800)), 'starboard': ((0, -1, 0), 9.4, (3.0, 0, 0.6), (1600, 800)), 'top': ((0, 0, 1), 9.4, (3.0, 0, 0), (1600, 720))}, HERE)      # (her outboard behind the stern and all)
