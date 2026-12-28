"""拖網漁船 stern / pair trawler, a steel boat of 32 m, true to scale (metres).

python trawler.py [--look grey|day] [--out DIR] [--only view,view] [--samples 40] [--save]

Hull, bridge and bow from two photographs of steel boats (scaled by the draught marks on one's stem), the open stern and the
size of the red gallows from two taken from right astern, scaled by her breadth."""
import math
import os
import sys

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE]
import boat_kit as B
import boat_look as Y
from boat_kit import SIDES, V, K, lerp, table

L, TOP = 32.0, 14.6

DAY = {'bulb': ((.9, .85, .7), .15), 'hull': ((.010, .016, .045), .4), 'boot': ((.26, .05, .04), .7), 'strake': ((.018, .024, .055), .45), 'cap': ((.30, .30, .28), .7), 'band': ((.30, .31, .28), .85),
       'white': ((.78, .78, .74), .45), 'trim': ((.36, .035, .035), .5), 'lining': ((.24, .05, .04), .7), 'deck': ((.13, .11, .09), .85), 'updeck': ((.26, .06, .05), .75),
       'frame': ((.50, .51, .50), .4), 'glass': ((.02, .03, .04), .08), 'door': ((.36, .30, .20), .6), 'gear': ((.38, .035, .035), .5), 'iron': ((.06, .055, .05), .5), 'pipe': ((.36, .30, .25), .5),
       'steel': ((.5, .5, .5), .35), 'wire': ((.04, .04, .04), .6), 'rope': ((.50, .45, .33), .9), 'rubber': ((.012, .012, .012), .85), 'net': ((.03, .12, .10), .95), 'net2': ((.05, .06, .06), .95),
       'float': ((.72, .16, .02), .5), 'lamp': ((.85, .85, .8), .2), 'barrel': ((.02, .07, .32), .4), 'crate': ((.42, .07, .03), .6), 'crate2': ((.05, .16, .30), .6), 'flag': ((.60, .02, .02), .7), 'tarp': ((.02, .10, .28), .8)}

H = B.Hull(stern=[(-1.2, 2.0), (0, .7), (1.2, .2), (2.4, 0), (5, -.3)], stem=[(-1.2, 27.8), (0, 28.8), (1.6, 29.5), (3.4, 30.6), (5.35, 32.0)],
           rail=[(0, 2.05), (2.6, 2.12), (5.2, 2.62), (10, 2.72), (14, 2.85), (17.5, 3.45), (21, 4.25), (25.5, 4.85), (32, 5.35)],
           top=[(0, 3.32), (2, 3.48), (8, 3.66), (16, 3.68), (22, 3.50), (26, 3.05), (29, 2.25), (31, 1.42), (32, .86)],
           water=[(0, 2.7), (3, 3.05), (10, 3.42), (17, 3.35), (22.5, 2.55), (27, 1.25), (30, .48), (32, .16)],
           bottom=[(0, 1.2), (4, 1.6), (11, 2.2), (18, 2.0), (25, .6), (32, .08)], flare=[(0, .62), (15, .66), (23, .44), (29, .30), (32, .26)], boot=1.0)
main = table([(0, 1.2), (10, 1.15), (20, 1.5), (32, 2.4)])
AFT, HOLD = 3.72, 2.62                                        # the after net deck; the deck round the houses
fore = table([(11, HOLD), (15, 2.7), (19, 3.3), (24, 4.05), (32, 4.7)])


def hull(b):
    H.skin(b)
    for s in SIDES:
        B.sweep(b, 'cap', H.edge(s, 0, 32, .02, 0), .20, .10)
        B.sweep(b, 'strake', H.line(s, .33, 1.2, 24, .05, 60), .16, .16)                     # half round fender bars
        B.sweep(b, 'strake', H.line(s, .62, .6, 13, .05, 40), .16, .16)
        for share in (.15, .5, .8): B.sweep(b, 'hull', H.line(s, share, .3, 31.6, .006), .015, .03)          # welded seams
        # the after part's bulwark is stiffened outside, a rib a metre, with a pale band of cement along the stern
        for x in np.arange(5.6, 16.5, 1.05):
            top = H.zr(x / L) - .05; lo = lerp(H.boot, H.zr(x / L), .36)
            B.spar(b, 'strake', H.at(x / L, lo, s, .06), H.at(x / L, top, s, .10), .09, .09, .14, .20)
        for x in (7.1, 11.3): b.box('iron', H.at(x / L, 1.95, s, -.03) - V((.34, 0, 0)), H.at(x / L, 2.12, s, .02) + V((.34, 0, 0)))       # freeing ports
        B.sweep(b, 'band', H.line(s, .82, 0, 3.4, .04, 16), .09, .42)
    B.sweep(b, 'band', [H.at(0, 1.86, y, .05) - V((.05, 0, 0)) if y in (1, -1) else V((H.x(0, 1.86) - .05, y * H.half(0, 1.86), 1.86)) for y in (-1, 1)], .10, .48)
    B.sweep(b, 'cap', [H.at(0, H.zr(0), -1), H.at(0, H.zr(0), 1)], .30, .14)
    B.sweep(b, 'cap', [H.at(1, H.zr(1), -1), H.at(1, H.zr(1), 1)], .20, .10)
    H.lining(b, 'lining', .15, 14, main, .10); H.lining(b, 'lining', 14, 31.9, fore, .10)
    H.deck(b, 'deck', .3, 14, main, .1); H.deck(b, 'updeck', 10.6, 31.85, fore, .1, 50)
    H.bulkhead(b, 'lining', .22, 1.2, 2.0, .1)
    b.box('iron', (.25, -.06, -.2), (.5, .06, 1.0))
    # the hold's break: the bulkhead below the deck ahead
    b.box('white', (10.55, -3.45, main(10)), (10.7, 3.45, HOLD)); b.box('door', (10.48, -1.6, main(10)), (10.56, -.8, main(10) + 1.75)); b.box('door', (10.48, .8, main(10)), (10.56, 1.6, main(10) + 1.75))


def after(b):
    """the net deck over the open stern, the gallows on it."""
    w = 3.3
    b.box('updeck', (.55, -w, AFT - .06), (10.7, w, AFT))
    for x in (.55, 4.2, 7.6, 10.5): b.tube('gear', [(x, -w, AFT - .17), (x, w, AFT - .17)], .16, 12)
    for s in SIDES:
        b.tube('gear', [(.55, s * w, AFT - .17), (10.7, s * w, AFT - .17)], .16, 12)
        for x in (1.2, 4.2, 7.6): B.spar(b, 'gear', H.at(x / L, H.zr(x / L), s, -.12), (x + .1, s * (w - .02), AFT - .2), .22, .22, .28, .28)
        b.plate('gear', [(.7, s * w, AFT - .25), (1.7, s * w, AFT - .25), (.95, s * (w - .02), 2.2), (.7, s * (w - .02), 2.2)], (0, -s * .06, 0))
        B.pipe_rail(b, [(x, s * w, AFT) for x in np.linspace(.6, 10.6, 8)], .95, 1.4, bars=(.35, .68, 1), r=.026, mat='pipe')
        # the gallows' legs and the ladder up each
        foot, head = V((5.6, s * 2.85, AFT)), V((4.75, s * 1.02, 11.5))
        b.tube('gear', [foot, head], [.20, .17], 14); b.tube('gear', [foot - V((0, 0, .02)), foot + V((0, 0, .12))], .36, 14)
        b.tube('gear', [V((7.4, s * 2.95, AFT)), foot.lerp(head, .23)], .10, 10)
        o = V((-.24, s * .10, .02))
        for d in (o, o + V((-.02, s * .30, 0))): b.tube('gear', [foot + d, head + d], .018, 5)
        for t in np.linspace(.03, .97, 26): p = foot.lerp(head, t) + o; b.tube('gear', [p, p + V((-.02, s * .30, 0))], .012, 4)
        b.plate('gear', [head + V((0, 0, -.1)), foot.lerp(head, .90), V((4.8, s * .35, 11.42))], (.07, 0, 0))
        b.tube('pipe', [(4.4, s * 1.18, 11.6), (4.3, s * 1.22, 14.6)], [.02, .008], 5); b.tube('pipe', [(5.2, s * 1.18, 11.6), (5.2, s * 1.26, 13.9)], [.02, .008], 5)
        b.tube('iron', [(4.8, s * .75, 11.3), (4.8, s * .75, 11.05)], .03, 5); B.block(b, (4.8, s * .75, 10.88), .15); B.block(b, (4.8, s * .75, 10.6), .11)
        B.block(b, (4.95, s * .38, 10.95), .14); B.rope(b, (4.8, s * .75, 10.8), (6.9, s * .75, AFT + 1.0), .1, .022, 'wire')
        B.rope(b, (4.95, s * .38, 10.85), (.4, s * 1.4, 2.4), .4, .022, 'wire')
        for q in (.55, 1.0): B.lamp(b, (4.4, s * q, 11.42), (-.8, s * .2, -.6), 'steel', .13)
    # its head: a box beam with a railed platform
    b.box('gear', (4.55, -1.24, 11.38), (5.0, 1.24, 11.66)); b.box('gear', (4.2, -1.3, 11.66), (5.3, 1.3, 11.71))
    ring = [(4.22, -1.28, 11.7), (5.28, -1.28, 11.7), (5.28, 1.28, 11.7), (4.22, 1.28, 11.7), (4.22, -1.28, 11.7)]
    B.pipe_rail(b, ring, .85, .85, bars=(.5, 1), r=.028, mat='gear')
    for y in (-.7, .7): b.tube('iron', [(4.75, y, 12.5), (4.75, y, 12.6)], .05, 8); b.ball('lamp', (4.75, y, 12.67), .07, 8, 5)
    # the third leg, forward, a wide ladder
    a, c = V((9.6, 0, AFT)), V((5.05, 0, 11.5)); o = V((0, .24, 0))
    for d in (o, -o): B.spar(b, 'gear', a + d, c + d, .10, .10, .16, .14)
    for t in np.linspace(.03, .97, 24): p = a.lerp(c, t); b.tube('gear', [p - o, p + o], .028, 6)
    # nets on the after deck, their floats, the net drum and winches
    B.heap(b, 'net', 2.6, 1.5, AFT, 1.75, 1.45, .85, 1, strands=18); B.heap(b, 'net2', 2.7, -1.5, AFT, 1.75, 1.45, .9, 2, strands=18); B.heap(b, 'net', 7.9, 1.7, AFT, 1.1, 1.1, .6, 5, strands=18)
    for k in range(12): t = k / 11; B.buoy(b, (1.2 + 2.8 * t, .15 * math.sin(k * 2.1), AFT + .62 + .1 * math.sin(k)), .16)
    B.drum(b, (6.9, 0, AFT + .72), (0, 1, 0), .56, 2.0, 'net2', 'gear', AFT)
    for s in SIDES: B.drum(b, (8.6, -s * 1.0, HOLD + .75 + AFT - HOLD), (0, 1, 0), .5, 1.0, 'wire', 'gear', AFT)
    b.box('gear', (8.9, -2.7, AFT), (9.7, -1.9, AFT + .8)); B.crate(b, 9.6, 2.5, AFT, 'crate', n=3); B.crate(b, 10.1, 2.4, AFT, 'crate2', n=2)
    B.net(b, 'net', [(.5, -2.9, AFT + .85), (.5, -.3, AFT + .8), (.15, -.5, 1.9), (.12, -2.8, 1.75)], 24, 16, .012, .25, .06, 4)
    # what stands on the working deck below
    for x, y, m, n in ((2.0, 2.2, 'crate', 5), (2.8, 2.3, 'crate2', 4), (3.7, -2.4, 'crate', 4), (5.0, 2.3, 'crate', 3)): B.crate(b, x, y, main(x) + .02, m, n=n)
    b.box('gear', (6.0, -1.0, main(6)), (7.6, 1.0, main(6) + .45))


def houses(b):
    # the after house, a deck lower, its roof carried on as a balcony
    w = 2.35; z0, z1 = HOLD - .02, 5.2
    P = [(12.2, -w), (17.2, -w), (17.2, w), (12.2, w)]
    W = B.house(b, 'white', P, P, z0, z1)
    for k in (0, 2):
        q = W[k]; m = (lambda s: s) if k == 0 else (lambda s: 1 - s)
        for i in range(5): a = m(.19 + .15 * i); c = m(.27 + .15 * i); q.window(min(a, c), max(a, c), .50, .78, f=.04)
        a, c = m(.02), m(.155); q.door(min(a, c), max(a, c), .80)
        q.plate('trim', 0, 1, 0, .045, 0, .03)
    W[3].door(.42, .58, .80); W[3].window(.12, .28, .5, .78); W[3].window(.72, .88, .5, .78)
    b.box('trim', (11.2, -w - .45, z1), (17.4, w + .45, z1 + .12))
    edge = [(17.1, -w - .4, z1 + .12), (11.25, -w - .4, z1 + .12), (11.25, w + .4, z1 + .12), (17.1, w + .4, z1 + .12)]
    B.pipe_rail(b, edge, .95, 1.1, bars=(.33, .66, 1))
    for s in SIDES: b.tube('pipe', [(11.35, s * (w + .3), HOLD), (11.35, s * (w + .3), z1)], .05, 8)
    B.raft(b, 13.2, 1.5, z1 + .12); B.raft(b, 13.2, -1.5, z1 + .12); B.aircon(b, 12.0, 0, z1 + .12)
    b.tube('iron', [(14.7, 0, z1), (14.7, 0, z1 + 2.4), (14.45, 0, z1 + 2.7)], .19, 14); b.box('white', (14.3, -.42, z1), (15.1, .42, z1 + 1.35)); b.box('trim', (14.28, -.44, z1 + .95), (15.12, .44, z1 + 1.12))
    # the bridge
    w = 2.62; z0, z1 = 2.6, 7.05
    foot = [(16.4, -w), (20.7, -w), (21.55, -1.72), (21.55, 1.72), (20.7, w), (16.4, w)]
    head = [(16.4, -w), (20.98, -w), (21.95, -1.76), (21.95, 1.76), (20.98, w), (16.4, w)]             # its front leans out over its foot
    W = B.house(b, 'white', foot, head, z0, z1)
    lo, hi = .70, .88
    W[2].windows(4, lo, hi, .10, .13, f=.05); W[1].windows(1, lo, hi, .18, f=.05); W[3].windows(1, lo, hi, .18, f=.05)
    for k in (0, 4):
        q = W[k]; m = (lambda s: s) if k == 0 else (lambda s: 1 - s)
        for i in range(4): a = m(.42 + .142 * i); c = m(.53 + .142 * i); q.window(min(a, c), max(a, c), lo, hi, f=.045)
        a, c = m(.17), m(.34); lo2 = (5.32 - z0) / (z1 - z0)
        q.plate('door', min(a, c), max(a, c), lo2, .90, 0, .04); q.plate('glass', lerp(a, c, .25), lerp(a, c, .75), .77, .87, .04, .05)
        B.ring_buoy(b, q, m(.70), .30, .34); q.plate('trim', 0, 1, 0, .03, 0, .03)
    for k in (1, 2, 3): W[k].plate('trim', 0, 1, 0, .03, 0, .03)
    B.roof(b, head, z1, .36, .16, 'white', 'trim', .04)
    cap = B.grow(head, .22)                                                                  # the white coaming above the red line
    Q = B.house(b, 'white', cap, B.grow(head, .02), z1 + .16, z1 + .62)
    b.plate('white', [(x, y, z1 + .60) for x, y in B.grow(head, .02)], (0, 0, .03))
    B.pipe_rail(b, [(x, y, z1 + .62) for x, y in B.grow(head, -.08)] + [(B.grow(head, -.08)[0][0], B.grow(head, -.08)[0][1], z1 + .62)], .55, 1.3, bars=(1,))
    z = z1 + .63
    B.light_mast(b, 18.4, 0, z, 5.6, ((.20, .5, False), (.42, .75, True), (.62, .72, True), (.82, .66, True)), .27, .10)
    b.box('white', (18.4, -.25, z + 1.2), (19.2, .25, z + 1.26)); B.radar(b, 18.95, 0, z + 1.26, 2.0, 1.1); B.dome(b, 17.1, -1.6, z, .42, .85); b.tube('pipe', [(17.1, -1.6, z - .1), (17.1, -1.6, z)], .3, 12)
    for y in (-1.9, 1.9): b.box('iron', (21.55, y - .24, z + .15), (21.66, y + .24, z + .45)); b.box('lamp', (21.66, y - .2, z + .19), (21.68, y + .2, z + .41)); b.tube('pipe', [(21.5, y, z), (21.55, y, z + .2)], .02, 5)
    for x, y, h, lean in ((20.9, -2.3, 4.6, .8), (20.6, 2.3, 3.4, 0), (16.8, 2.2, 5.0, -.8), (16.9, -.9, 3.6, 0)): b.tube('steel', [(x, y, z), (x + lean, y, z + h)], [.018, .006], 5)
    B.flag(b, (16.8, .6, z), 1.7, 'flag', .85, .55)


def bow(b):
    for x, y, z in ((3.0, 1.2, AFT - .06), (3.0, -1.2, AFT - .06), (7.0, 0, AFT - .06), (11.6, 0, 5.2), (13.5, 2.75, 5.2), (13.5, -2.75, 5.2), (16.0, 2.75, 5.2), (16.0, -2.75, 5.2)): B.hang(b, (x, y, z), .28)
    for s in SIDES:
        B.pipe_rail(b, [H.at(x / L, H.zr(x / L), s, -.05) for x in np.linspace(10.9, 24.0, 14)], .82, 1.3, bars=(.5, 1))
        # a pair of tall red cheeks each side of the stem, a sheave between
        for y in (.62, 1.18):
            pts = [(28.6, s * y, fore(28.6)), (29.6, s * y, H.zr(.95) + .75), (31.4, s * y, H.zr(.99) + .92), (32.55, s * y, H.zr(1) + .72), (32.75, s * y, H.zr(1) + .38), (32.4, s * y, H.zr(1) + .10), (31.6, s * y, H.zr(1) + .02)]
            b.plate('gear', pts, (0, s * .10, 0))
        b.tube('iron', [(32.3, s * .60, H.zr(1) + .45), (32.3, s * 1.24, H.zr(1) + .45)], .26, 16); b.tube('iron', [(30.9, s * .60, H.zr(1) + .55), (30.9, s * 1.24, H.zr(1) + .55)], .10, 10)
        B.rope(b, (32.45, s * .95, H.zr(1) + .3), (24.9, s * .95, fore(25) + .7), .1, .05)
        B.spar(b, 'gear', (27.4, s * 2.0, fore(27.4)), (27.4, s * 2.0, fore(27.4) + .85), .24); b.tube('gear', [(27.4, s * 1.6, fore(27.4) + .6), (27.4, s * 2.4, fore(27.4) + .6)], .07, 8)
        # a stockless anchor drawn up to the bow
        k = H.at(28.7 / L, 4.0, s, .12); b.tube('iron', [k + V((0, 0, .35)), k - V((0, 0, .75))], .06, 8); b.box('iron', k + V((-.55, -.08, -.95)), k + V((.55, .08, -.72)))
        for d in (-.45, .45): b.plate('iron', [k + V((d - .08, 0, -.8)), k + V((d + .08, 0, -.8)), k + V((d * 1.25, 0, -.12))], (0, s * .07, 0))
        for x, y in ((23.3, 1.9), (22.6, 2.2)): b.lathe('white', x, s * y, [(.13, fore(x)), (.13, fore(x) + .65), (.24, fore(x) + .75), (.24, fore(x) + .82), (.05, fore(x) + .9)], 12)       # mushroom vents
        for x, z, r in ((3.0, 1.35, .62), (6.4, 1.5, .62), (8.7, 1.5, .62), (12.4, 1.55, .62), (15.1, 1.7, .62), (17.8, 2.0, .66)):
            H.fender(b, x, z, s, r, .30); B.rope(b, H.at(x / L, z + r - .1, s, .30), H.at(x / L, H.zr(x / L), s, .06), r=.025)
    loop = [(28.0, 2.3, fore(28)), (28.0, 2.3, 6.0), (30.2, 1.6, 6.35), (31.7, .5, 6.45), (31.7, -.5, 6.45), (30.2, -1.6, 6.35), (28.0, -2.3, 6.0), (28.0, -2.3, fore(28))]
    b.tube('gear', loop, .035, 8); b.tube('gear', [V(p) - V((0, 0, .5)) for p in loop[1:7]], .024, 6)
    for i in (2, 3, 4, 5): b.tube('gear', [loop[i], (loop[i][0], loop[i][1], 4.9)], .028, 6)
    # the windlass: two drums of white rope
    for s in SIDES: B.drum(b, (24.7, s * .95, fore(24.7) + .72), (0, 1, 0), .62, 1.35, 'rope', 'gear', fore(24.7))
    b.box('gear', (24.2, -.22, fore(24)), (25.2, .22, fore(24) + 1.0)); b.box('gear', (25.6, -.6, fore(25.6)), (26.3, .6, fore(25.6) + .5))
    b.box('white', (22.6, -.7, fore(23)), (23.7, .7, fore(23) + .5)); b.box('trim', (22.5, -.8, fore(23) + .5), (23.8, .8, fore(23) + .58))
    B.coil(b, 28.8, 0, fore(28.8), .55, 5, .05)
    # the side decks: the red pen for fish boxes, barrels
    for s in SIDES:
        for x in (11.6, 12.3): B.barrel(b, x, s * 3.1, HOLD + .02)
        B.crate(b, 14.0, s * 3.05, HOLD + .04, 'crate', n=3); B.crate(b, 15.2, s * 3.05, HOLD + .04, 'crate2', n=2)
    for y in (-2.0, 0, 2.0): B.tyre(b, (-.05, y, 1.05), (-1, 0, .1), .5, .24)
    r = [H.at(u, H.zr(u) - .2, 1, .12) for u in (.72, .93)]; B.rope(b, r[0], r[1], .9, .03)


# by night: (kind, place, which way, colour, watts)
LAMPS = [('spot', (4.15, s * q, 11.2), (-.30, s * .12, -.95), Y.FLOOD, 1100) for s in SIDES for q in (.55, 1.0)] + [('spot', (22.05, s * 1.9, 7.9), (1, 0, -.42), Y.FLOOD, 520) for s in SIDES] \
    + [('point', (x, y, z), None, Y.WARM, w) for x, y, z, w in ((3.0, 1.2, 3.15, 34), (3.0, -1.2, 3.15, 34), (7.0, 0, 3.15, 34), (11.6, 0, 4.75, 26), (13.5, 2.75, 4.7, 14), (13.5, -2.75, 4.7, 14), (16.0, 2.75, 4.7, 14), (16.0, -2.75, 4.7, 14), (15.6, 0, 6.6, 26))]


def build(look='grey', pose='port'):
    sc = K.reset_scene(48); coll = bpy.data.collections.new('Stern trawler'); sc.collection.children.link(coll)
    b = B.Batch(); hull(b); after(b); houses(b); bow(b)
    B.finish(b, DAY, look, coll, LAMPS, [Y.at_bow(H, '香城漁 32', 26.6, 3.75, .62), Y.at_bow(H, 'HS 3208A', 26.4, 3.1, .28), Y.astern(H, '香城漁 32　香城', 1.88, .34, 'ink')], age=1.15, weed=(.10, .45))
    return coll


if __name__ == '__main__':
    B.run(build, 'trawler', L, 9, TOP, {'near': ((.75, -.62, .42), 18, (21, 0, 5.2), (1600, 1100)), 'aft': ((-.75, -.62, .42), 16, (6, 0, 4.2), (1600, 1100))}, HERE)
