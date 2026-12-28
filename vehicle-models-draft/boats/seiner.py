"""圍網燈光船 light purse seiner, 26 m, true to scale (metres).

python seiner.py [--look grey|day] [--out DIR] [--only view,view] [--samples 40] [--save]

Side sizes from a photograph taken square to a boat hauling her net (scaled by the men on deck); the broad flat bow, the
mast, boom and power block from another taken ahead of one; the fish lamps along the roof from a night picture."""
import math
import os
import sys

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE]
import boat_kit as B
import boat_look as Y
from boat_kit import SIDES, V, K, lerp, table

L, TOP = 26.0, 10.2

DAY = {'hull': ((.008, .085, .31), .4), 'boot': ((.26, .045, .035), .7), 'band': ((.40, .40, .37), .85), 'strake': ((.012, .045, .22), .5), 'cap': ((.36, .33, .27), .8), 'lining': ((.36, .35, .31), .85),
       'deck': ((.20, .19, .17), .85), 'updeck': ((.34, .37, .35), .75), 'white': ((.74, .74, .69), .45), 'enamel': ((.80, .80, .76), .35), 'trim': ((.02, .27, .20), .45), 'fascia': ((.24, .02, .05), .5), 'frame': ((.60, .60, .58), .4),
       'glass': ((.02, .03, .04), .08), 'door': ((.20, .42, .50), .5), 'mast': ((.012, .03, .12), .45), 'gear': ((.36, .06, .03), .55), 'iron': ((.06, .055, .05), .5), 'pipe': ((.40, .35, .29), .45),
       'steel': ((.5, .5, .5), .35), 'wire': ((.04, .04, .04), .6), 'rope': ((.55, .52, .42), .9), 'rubber': ((.012, .012, .012), .85), 'net': ((.016, .017, .018), .95), 'cork': ((.72, .70, .62), .8), 'float': ((.72, .13, .02), .5),
       'lamp': ((.85, .85, .8), .2), 'bulb': ((.9, .85, .7), .15), 'barrel': ((.02, .07, .40), .4), 'crate': ((.50, .06, .02), .6), 'crate2': ((.05, .16, .30), .6), 'flag': ((.62, .02, .02), .7), 'sheet': ((.02, .16, .13), .8)}

H = B.Hull(stern=[(-1.2, 1.7), (0, .45), (1.1, .12), (2.15, 0), (4, -.2)], stem=[(-1.2, 22.4), (0, 23.5), (1.6, 24.4), (3.9, 26.0)],
           rail=[(0, 2.2), (5, 1.88), (11, 1.62), (14.5, 1.72), (18, 2.22), (21.7, 3.0), (26, 3.75)],
           top=[(0, 2.62), (2, 2.86), (8, 3.18), (15, 3.25), (19.5, 3.15), (22.5, 2.72), (24.6, 2.12), (26, 1.62)],
           water=[(0, 2.1), (3, 2.55), (9, 2.95), (15, 2.8), (19.5, 1.85), (23, .85), (26, .10)],
           bottom=[(0, .7), (4, 1.1), (10, 1.8), (16, 1.5), (21, .5), (26, .04)], flare=[(0, .62), (13, .64), (20, .40), (26, .20)],
           band=[(0, .16), (12, .20), (17, .28), (21, .42), (26, .56)])
main = table([(0, 1.25), (9, .95), (16, 1.05), (21, 1.95), (26, 2.85)])
BRIDGE, ROOF = 3.42, 5.78


def hull(b):
    H.skin(b)
    for s in SIDES:
        B.sweep(b, 'cap', H.edge(s, 0, 26, .02, 0), .30, .13)
        B.sweep(b, 'strake', H.line(s, .60, .1, 19, .03, 60), .09, .11); B.sweep(b, 'strake', H.line(s, .22, .1, 21, .015, 60), .05, .06)
        for x in (3.2, 8.6, 13.0): b.box('iron', H.at(x / L, main(x) + .10, s, -.03) - V((.18, 0, 0)), H.at(x / L, main(x) + .2, s, .015) + V((.18, 0, 0)))
    B.sweep(b, 'cap', [H.at(0, H.zr(0), -1), H.at(0, H.zr(0), 1)], .30, .14); B.sweep(b, 'cap', [H.at(1, H.zr(1), -1), H.at(1, H.zr(1), 1)], .42, .16)
    H.lining(b, 'lining', .12, 25.9, main, .13, 60); H.deck(b, 'deck', .3, 25.85, main, .12, 60)
    H.bulkhead(b, 'lining', .17, 1.25, 2.15, .1); H.bulkhead(b, 'lining', 25.45, 2.8, 3.62, .1, -1)
    b.box('iron', (.25, -.05, -.3), (.55, .05, .9))


def house(b):
    w = 2.30
    # the lower house, almost to the rails
    P = [(.75, -w), (9.75, -w), (9.75, w), (.75, w)]
    W = B.house(b, 'white', P, P, [1.1, .9, .9, 1.1], BRIDGE - .1)
    zb = lambda s: lerp(1.1, .9, s)
    for k in (0, 2):
        q = W[k]; m = (lambda s: s) if k == 0 else (lambda s: 1 - s); at = lambda a, c: (min(m(a), m(c)), max(m(a), m(c)))
        for c in (.13, .33, .53, .73): q.window(*at(c, c + .085), .52, .80, f=.05); q.plate('frame', *at(c + .038, c + .047), .52, .80, .01, .03)
        for c in (.27, .53): q.window(*at(c, c + .055), .16, .30, f=.04)
        q.door(*at(.865, .945), .84, 'door')
    W[1].door(.42, .58, .84, 'door'); W[1].window(.12, .30, .48, .8); W[1].window(.70, .88, .48, .8); W[3].door(.22, .38, .82, 'door'); W[3].window(.6, .8, .5, .8)
    # the bridge deck
    D = [(.15, -2.95), (10.35, -2.95), (10.35, 2.95), (.15, 2.95)]
    b.plate('white', [(x, y, BRIDGE - .16) for x, y in D], (0, 0, .16)); b.box('updeck', (.25, -2.85, BRIDGE), (10.25, 2.85, BRIDGE + .02))
    ring = [(10.25, -2.85), (.25, -2.85), (.25, 2.85), (10.25, 2.85)]
    B.pipe_rail(b, [(x, y, BRIDGE) for x, y in ring], .98, 1.15, bars=(.34, .67, 1), r=.024); B.pipe_rail(b, [(10.25, y, BRIDGE) for y in (2.85, 1.0)], .98, .9, bars=(.34, .67, 1), r=.024); B.pipe_rail(b, [(10.25, y, BRIDGE) for y in (-1.0, -2.85)], .98, .9, bars=(.34, .67, 1), r=.024)
    for s in SIDES:
        for x in (.4, 3.6, 6.8, 9.9): b.tube('pipe', [(x, s * 2.80, H.rail(x)), (x, s * 2.80, BRIDGE - .15)], .035, 8)
    # the upper house with the wheelhouse at its fore end, whose front leans forward
    w = 1.92; z0, z1 = BRIDGE, ROOF
    foot = [(3.3, -w), (9.0, -w), (9.6, -1.25), (9.6, 1.25), (9.0, w), (3.3, w)]; head = [(3.3, -w), (9.22, -w), (9.95, -1.28), (9.95, 1.28), (9.22, w), (3.3, w)]
    W = B.house(b, 'white', foot, head, z0, z1)
    W[2].windows(3, .50, .84, .12, .14, f=.055); W[1].windows(1, .50, .84, .14, f=.05); W[3].windows(1, .50, .84, .14, f=.05)
    for k in (0, 4):
        q = W[k]; m = (lambda s: s) if k == 0 else (lambda s: 1 - s); at = lambda a, c: (min(m(a), m(c)), max(m(a), m(c)))
        q.window(*at(.885, .975), .50, .84, f=.05); q.door(*at(.72, .84), .87, 'door'); q.plate('door', *at(.60, .715), .02, .87, 0, .02)
        for c in (.10, .39): q.window(*at(c, c + .115), .56, .80, f=.05); q.plate('frame', *at(c + .052, c + .063), .56, .80, .01, .03)
        B.ring_buoy(b, q, m(.30), .55, .3) if k else None
    for y in (-1, 1): b.box('steel', (10.02, y * 1.95 - .3, BRIDGE + .05), (10.12, y * 1.95 + .3, BRIDGE + .2)); 
    for s in SIDES:                                                       # a life ring on the rail each side of the wheelhouse front
        c = V((10.30, s * 1.75, BRIDGE + .55)); r = .33
        for k in range(20): t0, t1 = (6.2832 * (k + j) / 20 for j in (0, 1)); b.tube('white' if k % 5 == 0 else 'float', [c + V((0, r * math.cos(t), r * math.sin(t))) for t in (t0, t1)], .065, 8)
    W[5].door(.4, .6, .84, 'door')
    # the roof runs on aft over the open deck
    R = [(.35, -2.72), (9.45, -2.72), (10.35, -1.5), (10.35, 1.5), (9.45, 2.72), (.35, 2.72)]
    b.plate('fascia', [(x, y, z1) for x, y in R], (0, 0, .13)); Q = B.grow(R, -.04)
    B.house(b, 'trim', Q, B.grow(R, -.30), z1 + .13, z1 + .36); b.plate('updeck', [(x, y, z1 + .35) for x, y in B.grow(R, -.30)], (0, 0, .02))
    for s in SIDES:
        for x in (.55, 2.0): b.tube('white', [(x, s * 2.6, BRIDGE), (x, s * 2.6, z1)], .06, 8)
    z = z1 + .37
    # on the roof: the leaning light mast, radar, air conditioners, raft, foam boxes, horn
    b.mesh('white', [(8.3, -.35, z), (9.4, -.35, z), (9.4, .35, z), (8.3, .35, z), (8.35, -.28, z + .45), (9.0, -.28, z + .45), (9.0, .28, z + .45), (8.35, .28, z + .45)], [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)])
    B.spar(b, 'white', (8.85, 0, z + .3), (7.65, 0, z + 2.45), .30, .16, .34, .18)
    for t, w in ((.45, .42), (.70, .5), (.93, .36)):
        c = V((8.85, 0, z + .3)).lerp(V((7.65, 0, z + 2.45)), t); b.box('white', c + V((-.07, -w, 0)), c + V((.07, w, .04)))
        for s in SIDES: b.ball('lamp', c + V((0, s * (w - .05), .13)), .06, 8, 5); b.tube('iron', [c + V((0, s * (w - .05), .03)), c + V((0, s * (w - .05), .08))], .05, 8)
    B.dome(b, 9.25, 0, z + .5, .34, .26); b.box('white', (8.9, -.2, z + .44), (9.5, .2, z + .5)); B.radar(b, 8.7, 1.05, z, 1.5, .7, base=.5)
    B.aircon(b, 6.6, -1.6, z, -1); B.aircon(b, 5.1, -1.6, z, -1, .95, .8); B.aircon(b, 6.4, 1.6, z, 1); B.raft(b, 3.2, -.95, z); B.raft(b, 3.2, .95, z)
    for x, y in ((7.4, .9), (6.5, .3), (4.6, .9), (1.6, .2)): b.box('white', (x - .5, y - .35, z), (x + .5, y + .35, z + .42))
    b.tube('steel', [(9.6, -.9, z + .28), (9.95, -.9, z + .3)], [.05, .15], 10); b.tube('steel', [(9.55, -.9, z), (9.6, -.9, z + .28)], .03, 6)
    for x, y, h in ((7.0, -2.2, 2.9), (4.2, 2.2, 3.4), (9.4, 2.0, 2.4)): b.tube('steel', [(x, y, z), (x - .15, y, z + h)], [.016, .006], 5)
    b.tube('gear', [(.9, 0, BRIDGE), (.8, 0, 8.7)], [.05, .035], 8); B.flag(b, (.82, 0, 6.9), 1.75, 'flag', .95, .62); B.yagi(b, 2.2, -1.6, z, 1.7, .8)
    b.tube('iron', [(4.3, 0, z), (4.3, 0, z + .95), (4.05, 0, z + 1.2)], .15, 12)
    # fish lamps: a rack of big enamelled shades along each side of the roof, a second row under the after end
    for s in SIDES:
        y = s * 2.98
        for h in (z1 + .30, z1 + 1.02): b.tube('pipe', [(1.0, y, h), (9.3, y, h)], .026, 8)
        for x in np.linspace(1.0, 9.3, 7): b.tube('pipe', [(x, s * 2.6, z1 + .1), (x, y, z1 + .30), (x, y, z1 + 1.04)], .024, 6)
        for x in np.linspace(1.35, 8.95, 13): B.reflector(b, (x, y + s * .02, z1 + .92), (.12, s * .86, -.52))
        for x in (1.0, 1.75, 2.5): B.reflector(b, (x, s * 2.75, z1 - .12), (0, s * .5, -.86), .23)
    for y in (-1.6, 1.6): B.lamp(b, (10.3, y, z1 + .3), (1, .1 * y, -.5), 'steel', .16)


def rig(b):
    """the mast ahead of the wheelhouse, its boom over the net deck and the power block hung from it."""
    foot, top = V((13.0, 0, main(13))), V((12.95, 0, 9.75)); at = lambda z: foot.lerp(top, (z - foot.z) / (top.z - foot.z))
    b.tube('mast', [foot, at(5), top], [.19, .17, .13], 14); b.tube('iron', [top, top + V((0, 0, .45))], .02, 5); b.ball('lamp', top + V((0, 0, .1)), .09, 8, 5)
    b.tube('mast', [at(9.55) + V((0, -.75, 0)), at(9.55) + V((0, .75, 0))], .05, 8)
    for z in (4.75, 9.3): b.tube('iron', [at(z - .1), at(z + .1)], .23, 14)
    for z in np.arange(2.6, 9.2, .42): b.tube('iron', [at(z) + V((-.2, -.16, 0)), at(z) + V((-.2, .16, 0))], .012, 4)
    a, c = at(4.75) + V((.25, 0, 0)), V((20.4, 0, 6.75)); d = (c - a).normalized()
    b.tube('mast', [a, a.lerp(c, .5), c], [.10, .13, .09], 12); b.tube('gear', [a, a + d * .7], .14, 12); b.tube('gear', [c - d * .5, c + d * .1], .13, 12)
    for y in (-.28, 0, .28): B.rope(b, at(9.35) + V((0, y, 0)), c + V((0, y * .5, .1)), .12, .018)
    B.block(b, c + V((0, 0, .22)), .17); B.block(b, at(9.3) + V((.3, 0, 0)), .16)
    for s in SIDES:
        for x, z, r in ((10.3, 9.4, .018), (15.6, 9.4, .016), (12.2, 9.4, .016)): B.rope(b, at(z), (x, s * (H.top(x / L) - .1 if x > 11 else 2.7), H.rail(x) if x > 11 else ROOF), 0, r, 'wire')
        B.rope(b, c, (16.8, s * 3.0, H.rail(16.8) + .1), .12, .016)
    B.rope(b, at(9.5), (25.6, 0, 3.8), .25, .018, 'wire'); B.rope(b, at(9.5), (7.7, 0, ROOF + 2.6), .2, .016, 'wire')
    # the power block: a rubber sheave between two cheeks in a cage of pipe
    p = c + V((0, 0, -1.15)); b.tube('iron', [c, c + V((0, 0, -.55))], .05, 8); b.tube('rubber', [p + V((0, -.24, 0)), p + V((0, -.06, 0)), p + V((0, .06, 0)), p + V((0, .24, 0))], [.44, .30, .30, .44], 20)
    for s in SIDES: b.tube('steel', [p + V((0, s * .24, 0)), p + V((0, s * .30, 0))], .48, 20); b.tube('iron', [p + V((0, s * .3, 0)), p + V((0, s * .42, 0))], .15, 12); b.plate('iron', [p + V((-.10, s * .33, 0)), p + V((.10, s * .33, 0)), p + V((.05, s * .15, .72)), p + V((-.05, s * .15, .72))], (0, s * .04, 0))
    for x in (-.55, .55): b.tube('pipe', [p + V((x * .3, -.42, .45)), p + V((x, -.40, .1)), p + V((x, -.40, -.35)), p + V((x, .40, -.35)), p + V((x, .40, .1)), p + V((x * .3, .42, .45))], .028, 8)
    # the net from the block down to its pile
    for k in range(18): t = 6.2832 * k / 18; b.tube('net', [p.lerp(V((18.1 + 1.5 * math.cos(t), 1.25 * math.sin(t), 2.0)), j / 8) + V((.05 - .5 * j / 8 * (1 - j / 8), .22 * math.sin(t) * (1 - j / 8), -.25 - 1.5 * j / 8 * (1 - j / 8))) for j in range(9)], .022, 4)
    # a second, light boom swung out to port, and the raking red derrick by the house
    b.tube('mast', [at(2.9) + V((.2, .1, 0)), V((19.2, 2.7, 4.5))], [.08, .05], 8); B.rope(b, at(9.2), (19.1, 2.65, 4.5), .15, .014, 'wire')
    B.spar(b, 'gear', (12.4, 1.1, main(12.4) + .3), (10.6, 1.1, 3.2), .18, .18, .28, .28)


def deck(b):
    for x, y in ((10.05, 0), (.4, 0), (5, 2.7), (5, -2.7)): B.hang(b, (x, y, BRIDGE - .16), .22)
    B.hang(b, (1.8, 0, ROOF), .3)
    z = main(18)
    B.heap(b, 'net', 17.7, 0, z, 2.7, 2.0, 1.45, 11, strands=40)
    R = np.random.default_rng(5)                                       # the cork line, a white coil along the edge of the pile
    B.heap(b, 'net', 15.3, 1.5, main(15.3), 1.0, 1.2, .8, 12, strands=10)
    line = [V((17.7 + 2.55 * math.cos(t) * (.8 + .1 * math.sin(5 * t)), 1.95 * math.sin(t) * (.8 + .1 * math.sin(3 * t)), z + .62 + .35 * math.sin(4 * t) * .4 + .28 * max(0, math.cos(t)))) for t in np.linspace(2.2, 5.6, 64)]
    for p, q in zip(line, line[1:]): b.tube('cork', [p.lerp(q, .1), p.lerp(q, .8)], .085, 8)
    for k in range(5): B.coil(b, 15.2, -1.9, main(15.2) + .15 * k, .42 - .02 * k, 2, .035)
    # the winch at the mast's foot with its warping heads
    b.box('iron', (13.3, -.75, main(13.4)), (14.1, .75, main(13.4) + .55)); 
    for s in SIDES: b.tube('gear', [(13.7, s * .75, main(13.4) + .75), (13.7, s * .85, main(13.4) + .75), (13.7, s * 1.2, main(13.4) + .75), (13.7, s * 1.3, main(13.4) + .75)], [.32, .2, .2, .32], 14); b.box('gear', (13.4, s * .35 - .06, main(13.4) + .5), (14.0, s * .35 + .06, main(13.4) + 1.1))
    b.tube('rope', [(13.7, -.6, main(13.4) + .75), (13.7, .6, main(13.4) + .75)], .25, 14)
    # baskets, drums, boxes between mast and house
    for x, y, m in ((11.0, 2.5, 'barrel'), (11.7, 2.55, 'barrel'), (11.1, -2.45, 'barrel')): B.barrel(b, x, y, main(x), m)
    for x, y, m, n in ((12.5, -2.4, 'crate', 5), (13.3, -2.45, 'crate', 4), (12.6, 2.45, 'crate2', 3), (10.6, -1.3, 'crate2', 3), (14.3, 2.5, 'crate', 3)): B.crate(b, x, y, main(x) + .02, m, n=n)
    # the bow: rail, bollards, windlass, anchor
    z = main(24)
    B.pipe_rail(b, [H.at(x / L, H.rail(x), s, -.02) + V((0, 0, .05)) for s, xs in ((1, np.linspace(20.5, 25.5, 5)), (-1, np.linspace(25.5, 20.5, 5))) for x in xs], .62, 1.2, bars=(1,), r=.026)
    B.drum(b, (23.9, 0, z + .55), (0, 1, 0), .4, 1.3, posts=z)
    for s in SIDES:
        B.spar(b, 'gear', (24.9, s * 1.35, main(25)), (24.9, s * 1.35, H.rail(25) + .45), .2); B.spar(b, 'gear', (24.9, s * .95, H.rail(25) + .22), (24.9, s * 1.75, H.rail(25) + .22), .12)
        b.tube('iron', [(25.95, s * .8, H.rail(26) + .24), (25.95, s * 1.25, H.rail(26) + .24)], .13, 12); 
        for y in (.75, 1.3): b.box('iron', (25.8, s * y - .03, H.rail(26)), (26.12, s * y + .03, H.rail(26) + .38))
        for x, dz in ((1.1, .75), (4.5, .72), (9.4, .72), (14.2, .7), (18.6, .85)): H.fender(b, x, H.rail(x) - dz, s, .42, .2); B.rope(b, H.at(x / L, H.rail(x) - dz + .36, s, .16), H.at(x / L, H.rail(x), s, .06), r=.02)
    k = V((26.12, .6, 2.9)); b.tube('iron', [k + V((0, 0, .9)), k - V((.10, 0, .35))], .045, 6); b.tube('iron', [k + V((-.05, -.42, -.12)), k + V((-.10, 0, -.36)), k + V((-.05, .42, -.12))], .04, 6)
    for y in (-1.4, 1.4): B.tyre(b, (.0, y, 1.5), (-1, 0, .1), .42, .2)
    for x in (12.0, 16.2): b.tube('pipe', [(x, -2.9, H.rail(x)), (x - .1, -2.9, H.rail(x) + 1.9)], .02, 5)              # boat hooks and a dip net's handle


# by night: (kind, place, which way, colour, watts)
FISH = [(x, s * 3.02, ROOF + .90, s) for s in SIDES for x in np.linspace(1.35, 8.95, 13)]
LAMPS = [('spot', (x, y + s * .34, z - .26), (.10, s * .62, -.78), Y.FISH, 330) for x, y, z, s in FISH] \
    + [('spot', (x, s * 2.95, ROOF - .45), (0, s * .5, -.86), Y.FISH, 170) for s in SIDES for x in (1.0, 1.75, 2.5)] \
    + [('spot', (10.62, y, ROOF + .18), (1, .1 * y, -.42), Y.FLOOD, 420) for y in (-1.6, 1.6)] \
    + [('point', (x, y, BRIDGE - .45), None, Y.WARM, w) for x, y, w in ((10.6, 0, 30), (.4, 0, 22), (5, 2.7, 12), (5, -2.7, 12))] + [('point', (1.8, 0, ROOF - .5), None, Y.WARM, 46)]


def build(look='grey', pose='port'):
    sc = K.reset_scene(48); coll = bpy.data.collections.new('Light purse seiner'); sc.collection.children.link(coll)
    b = B.Batch(); hull(b); house(b); rig(b); deck(b)
    B.finish(b, DAY, look, coll, LAMPS, [Y.at_bow(H, '永順發', 21.9, 2.42, .56, 'navy'), Y.at_bow(H, 'HS 2618A', 21.4, 1.62, .28), Y.astern(H, '永順發', 1.62, .46), Y.astern(H, '香城', 1.12, .30)], weed=(.05, .30))
    return coll


if __name__ == '__main__':
    B.run(build, 'seiner', L, 9, TOP, {'near': ((.75, -.62, .42), 16, (18, 0, 3.6), (1600, 1100)), 'aft': ((-.75, -.62, .42), 14, (5, 0, 3.8), (1600, 1100))}, HERE)
