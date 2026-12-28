"""蝦拖 shrimp trawler, 28 m, true to scale (metres).

python shrimp.py [--look grey|day] [--pose port|work] [--out DIR] [--only view,view] [--samples 40] [--save]

Sizes read off a photograph taken square to a boat's side, scaled by the men on her deck; the shape of her ends and her
breadth from three others. pose: her two arms hoisted beside the mast (port), or let down either side of her (work)."""
import math
import os
import sys

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE]
import boat_kit as B
import boat_look as Y
from boat_kit import SIDES, V, K, lerp, table

L = 28.0
MAST, MAST_TOP = 16.3, 17.6

DAY = {'bulb': ((.9, .85, .7), .15), 'hull': ((.012, .075, .062), .5), 'boot': ((.23, .065, .04), .75), 'strake': ((.03, .10, .085), .6), 'cap': ((.25, .16, .10), .8),
       'white': ((.76, .76, .70), .5), 'side': ((.70, .69, .60), .6), 'trim': ((.33, .05, .028), .55), 'lining': ((.20, .10, .06), .8), 'deck': ((.17, .15, .12), .85),
       'updeck': ((.11, .17, .14), .8), 'frame': ((.55, .56, .54), .4), 'glass': ((.02, .035, .04), .08), 'door': ((.05, .17, .12), .5), 'mast': ((.30, .055, .035), .6), 'spar': ((.035, .06, .055), .6),
       'oldspar': ((.36, .33, .27), .85), 'iron': ((.07, .065, .06), .5), 'gear': ((.33, .06, .035), .55), 'pipe': ((.42, .43, .42), .35), 'steel': ((.5, .5, .5), .35), 'wire': ((.035, .035, .035), .6),
       'rope': ((.42, .38, .29), .9), 'rubber': ((.012, .012, .012), .85), 'tarp': ((.50, .49, .42), .85), 'shade': ((.03, .035, .035), .9), 'barrel': ((.02, .07, .32), .4), 'barrel2': ((.05, .25, .36), .45),
       'crate': ((.42, .07, .03), .6), 'crate2': ((.05, .16, .30), .6), 'net': ((.03, .13, .09), .95), 'pinknet': ((.55, .05, .09), .9), 'float': ((.72, .16, .02), .5), 'lamp': ((.85, .85, .8), .2),
       'flag': ((.60, .02, .02), .7), 'plant': ((.05, .17, .03), .9), 'board': ((.24, .19, .13), .85)}

updeck = table([(0, 3.95), (4, 3.72), (9, 3.46), (14, 3.34), (19, 3.38), (24, 3.55), (28, 3.72)])
main = table([(0, 1.45), (8, 1.15), (18, 1.05), (28, 1.4)])

H = B.Hull(stern=[(-1.2, 2.4), (0, 1.1), (1.3, .5), (2.6, 0), (4, -.3)], stem=[(-1.2, 24.6), (0, 26.0), (1.8, 26.8), (3.9, 28.0)],
           rail=[(0, 2.6), (3, 2.32), (9, 1.93), (14.5, 1.80), (17.2, 1.92), (19, 2.38), (21.2, 2.92), (24.5, 3.45), (28, 3.9)],
           top=[(0, 2.75), (2, 2.98), (7, 3.30), (14, 3.42), (20, 3.32), (23.5, 2.85), (25.6, 2.05), (27.1, 1.12), (28, .40)],
           water=[(0, 2.25), (3, 2.7), (9, 3.0), (16, 2.95), (20.5, 2.15), (24, 1.05), (26.5, .36), (28, .05)],
           bottom=[(0, .8), (4, 1.2), (10, 1.7), (17, 1.5), (23, .4), (28, .04)], flare=[(0, .62), (14, .66), (22, .42), (28, .34)])


def hull(b):
    H.skin(b)
    for s in SIDES:
        for k, share in enumerate((.10, .38, .66)): B.sweep(b, 'strake', H.line(s, share, .15, 27.6, .012), .035, .055)
        B.sweep(b, 'cap', H.edge(s, 0, 17.4, .05, -.04), .26, .11)
        B.sweep(b, 'trim', H.edge(s, 17.4, 28, .06, -.04), .28, .13)
        B.sweep(b, 'strake', H.edge(s, .1, 27.8, -.16, .02), .07, .13)                 # the wale under the rail
    B.sweep(b, 'cap', [H.at(0, H.zr(0), -1, -.02) + V((.04, 0, .05)), H.at(0, H.zr(0), 1, -.02) + V((.04, 0, .05))], .26, .11)
    B.sweep(b, 'strake', [H.at(1, z, 0) * 1 + V((.05, 0, 0)) for z in np.linspace(-.6, 3.8, 14)], .16, .16)   # the stem post
    H.lining(b, 'lining', .15, 21, main)
    H.deck(b, 'deck', .5, 21, main, .1)
    b.poly('lining', [H.at(0, main(0), -1, -.1) + V((.15, 0, 0)), H.at(0, main(0), 1, -.1) + V((.15, 0, 0)), H.at(0, H.zr(0), 1, -.1) + V((.13, 0, 0)), H.at(0, H.zr(0), -1, -.1) + V((.13, 0, 0))][::-1])
    # the rudder's head
    b.box('iron', (.55, -.05, .1), (.95, .05, 1.1))


def side(x):
    """half breadth of the upper deck."""
    return max(min(H.top(x / L) - .24, 3.12), .12)


def upper(b):
    xs = np.linspace(.25, 27.92, 60)
    top = [[V((x, y * side(x), updeck(x) + .06 * (1 - y * y))) for y in np.linspace(-1, 1, 7)] for x in xs]
    B.sheet(b, 'updeck', top, flip=True); B.sheet(b, 'side', [[p - V((0, 0, .1)) for p in r] for r in top])
    for s in SIDES:
        B.sweep(b, 'trim', [(x, s * (side(x) + .04), updeck(x) - .13) for x in np.linspace(.2, 20.5, 40)], .12, .34)
        B.sweep(b, 'trim', [(x, s * (side(x) + .02), updeck(x) + .02) for x in np.linspace(20.5, 27.9, 18)], .10, .12)
        # the white side between the bulwark and the deck above: canvas aft, planks ahead
        def wall(x0, x1, mat, n, bulge=0.0, inset=0.0):
            rows = []
            for i, x in enumerate(np.linspace(x0, x1, n)):
                r = H.rail(x); lo = min(r + .02, updeck(x) - .02)
                w0 = H.top(x / L) - .17 - inset; w1 = side(x) - inset
                rows.append([V((x, s * (lerp(w0, w1, t) + bulge * math.sin(math.pi * t) * abs(math.sin(math.pi * i / 6))), lerp(lo, updeck(x) - .05, t))) for t in np.linspace(0, 1, 6)])
            B.sheet(b, mat, rows, flip=s < 0); B.sheet(b, mat, [[p - V((0, s * .05, 0)) for p in r] for r in rows], flip=s > 0)
            b.soft.add(mat)
            return rows
        wall(8.9, 13.4, 'tarp', 25, .05, .12)
        wall(13.4, 27.6, 'side', 52)
        for x in np.linspace(9.6, 12.8, 4): B.rope(b, H.at(x / L, H.rail(x), s, .02), (x + .25, s * (side(x) + .06), updeck(x) - .1), r=.016)
        for x in (18.7, 20.1, 21.5):                                          # portholes
            z = lerp(H.rail(x), updeck(x), .55); y = lerp(H.top(x / L) - .17, side(x), .55)
            b.tube('frame', [(x, s * (y - .02), z), (x, s * (y + .035), z)], .15, 16); b.tube('glass', [(x, s * y, z), (x, s * (y + .045), z)], .105, 16)
        # the posts of the open deck, leaning in, and a knee at each head
        for x, dx in ((1.0, .15), (1.75, .12), (3.7, -.1), (5.6, -.15), (7.6, -.15), (8.75, 0)):
            foot = H.at(x / L, H.rail(x), s, -.08) + V((0, 0, .08)); head = V((x + dx, s * (side(x) - .08), updeck(x) - .22))
            B.spar(b, 'trim', foot, head, .2, .2, .26, .30)
        for x in (13.5, 16.9):                                              # two strong ones where the mast's stays and the arms pull
            B.spar(b, 'trim', H.at(x / L, H.rail(x), s, .02) + V((0, 0, -.35)), (x, s * (side(x) + .12), updeck(x) + .55), .26, .26, .34, .3)
        # rails: right aft, along the house and up to the bow
        B.pipe_rail(b, [(x, s * (side(x) - .06), updeck(x) + .02) for x in np.linspace(.35, 9.4, 9)], .82, 1.3, bars=(.36, .68, 1))
        B.pipe_rail(b, [(x, s * (side(x) - .06), updeck(x) + .02) for x in np.linspace(9.4, 22.6, 12)], .78, 1.5)
    B.sweep(b, 'trim', [(.2, -side(.2) - .04, updeck(0) - .13), (.2, side(.2) + .04, updeck(0) - .13)], .12, .34)
    B.pipe_rail(b, [(.35, y * (side(.3) - .06), updeck(0) + .02) for y in np.linspace(-1, 1, 5)], .82, 1.3, bars=(.36, .68, 1))
    # deck beams seen under the open deck, and the engine casing's after wall
    for x in np.arange(1.2, 9, 1.3): b.box('trim', (x, -side(x), updeck(x) - .30), (x + .16, side(x), updeck(x) - .08))
    b.box('side', (9.3, -1.9, main(9)), (9.42, 1.9, updeck(9) - .06)); b.box('door', (9.24, -.4, main(9)), (9.31, .4, main(9) + 1.75))


def wheelhouse(b):
    z0, z1 = updeck(13) + .04, 5.34
    w = 1.78
    foot = [(10.6, -w), (15.0, -w), (15.75, -1.12), (16.0, 0), (15.75, 1.12), (15.0, w), (10.6, w)]
    foot = [(10.6, -w), (15.0, -w), (15.72, -.95), (15.72, .95), (15.0, w), (10.6, w)]
    head = [(11.5, -w + .08), (14.86, -w + .08), (15.52, -.92), (15.52, .92), (14.86, w - .08), (11.5, w - .08)]
    W = B.house(b, 'white', foot, head, z0, z1)
    lo, hi = .50, .86
    for k, m in ((0, 1), (4, -1)):
        q = W[k]; f = (lambda s: s) if m > 0 else (lambda s: 1 - s)
        rng = lambda a, c: (min(f(a), f(c)), max(f(a), f(c)))
        for a, c in ((.30, .385), (.41, .495)): q.window(*rng(a, c), lo + .03, hi, f=.04)
        q.door(*rng(.545, .685), .84)
        q.window(*rng(.735, .95), lo, hi, bars=1)
        q.window(*rng(.17, .25), lo + .03, hi, f=.04)
        q.plate('white', *rng(.02, .98), .40, .425, 0, .03)
        B.ring_buoy(b, q, f(.44), .24, .27)
    W[1].windows(1, lo, hi, .14); W[3].windows(1, lo, hi, .14); W[2].windows(3, lo, hi, .1, .1)
    for q in (W[1], W[2], W[3]): q.plate('white', 0, 1, .40, .425, 0, .03)
    W[5].door(.40, .60, .80)
    B.roof(b, head, z1, .34, .10, 'white', 'trim', .10)
    # the top cabin, set back, with its own low front
    up = [(11.9, -1.05), (14.2, -1.05), (14.6, -.6), (14.6, .6), (14.2, 1.05), (11.9, 1.05)]
    T = B.house(b, 'white', up, [(x - .16 * (x > 13), y * .94) for x, y in up], z1 + .1, z1 + .58)
    for q in (T[1], T[2], T[3]): q.windows(1, .3, .78, .12, f=.03)
    T[0].window(.60, .80, .3, .78, f=.03); T[4].window(.20, .40, .3, .78, f=.03)
    B.roof(b, up, z1 + .56, .05, .05, 'white', 'white', .05)
    # the light mast: a tapering white box, its arms, lamps, radar and aerials
    x, z = 12.7, z1 + .62
    b.mesh('white', [(x - .32, -.14, z), (x + .22, -.14, z), (x + .22, .14, z), (x - .32, .14, z), (x - .42, -.07, z + 1.95), (x - .22, -.07, z + 1.95), (x - .22, .07, z + 1.95), (x - .42, .07, z + 1.95)],
           [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)])
    b.box('white', (x - .1, -.2, z + .72), (x + .62, .2, z + .78)); B.radar(b, x + .36, 0, z + .78, 1.7, .9, base=.26)
    b.box('white', (x - .25, -.16, z + 1.34), (x + .36, .16, z + 1.39)); B.dome(b, x + .14, 0, z + 1.39, .2, .26)
    b.tube('pipe', [(x - .3, -.75, z + 1.72), (x - .3, .75, z + 1.72)], .02, 6)
    for y in (-.75, -.4, .4, .75): b.ball('lamp', (x - .3, y, z + 1.80), .06, 8, 5); b.tube('iron', [(x - .3, y, z + 1.70), (x - .3, y, z + 1.76)], .05, 8)
    for y, h in ((-.9, 3.2), (.95, 2.6), (.6, 1.7)): b.tube('white', [(11.9, y, z - .1), (11.85, y, z + h)], .012, 5)
    B.yagi(b, 11.75, -.35, z - .1, 1.9, .4)
    for y in (-1.25, 1.25): B.lamp(b, (15.55, y, z1 + .22), (1, .12 * y, -.35))
    b.tube('steel', [(14.4, .25, z1 + .72), (14.75, .25, z1 + .74)], [.04, .13], 10)           # the horn
    b.tube('iron', [(10.95, .75, z0), (10.95, .75, z1 + .75), (10.75, .75, z1 + .98)], .13, 12)           # the funnel
    b.box('steel', (13.0, -1.0, z1 + .16), (13.55, -.62, z1 + .52))


def rig(b, pose):
    top = V((MAST - .25, 0, MAST_TOP))
    foot = V((MAST, 0, main(MAST)))
    at = lambda z: foot.lerp(top, (z - foot.z) / (top.z - foot.z))
    b.tube('mast', [foot, at(8), at(14), top], [.21, .20, .15, .11], 14)
    for z in (6.1, 11.0, 14.2, 16.8): b.tube('iron', [at(z - .06), at(z + .06)], .235 - .008 * z, 14)
    b.tube('iron', [top, top + V((0, 0, .5))], .02, 5); b.ball('lamp', at(12.4) + V((.24, 0, 0)), .09, 8, 5); b.box('iron', at(12.2) + V((0, -.05, 0)), at(12.28) + V((.3, .05, 0)))
    for z in np.arange(3.9, 12, .42): b.tube('iron', [at(z) + V((-.24, -.17, 0)), at(z) + V((-.24, .17, 0))], .013, 4)     # its rungs
    # two stiff struts from high on the mast down to her sides, and the wire stays
    for s in SIDES:
        b.tube('spar', [at(14.6) + V((-.1, s * .1, 0)), H.at(13.5 / L, H.rail(13.5), s, .06) + V((0, 0, .15))], [.06, .10], 8)
        for x, z, r in ((10.4, 16.7, .016), (11.6, 16.7, .016), (19.6, 16.7, .016), (21.0, 15.4, .014)): B.rope(b, at(z), (x, s * (side(x) - .02), updeck(x)), r=r, mat='wire')
        b.tube('wire', [at(11), (12.4, s * (side(12.4) + .02), updeck(12.4))], .012, 4)
    B.rope(b, at(16.9), (26.6, 0, updeck(26.6) + .3), .15, .02, 'wire'); B.garland(b, at(16.9), (26.6, 0, updeck(26.6) + .3), .15, 14)
    # the after boom, leaning out over the stern, held by a fan of wires
    bf, bt = V((7.6, 0, updeck(7.6))), V((2.8, 0, 12.8))
    b.tube('mast', [bf, bf.lerp(bt, .3)], .13, 12); b.tube('spar', [bf.lerp(bt, .3), bt], [.13, .09], 12)
    b.box('gear', bf + V((-.28, -.28, 0)), bf + V((.28, .28, .22)))
    B.block(b, bt + V((0, 0, .05)), .17)
    for s in SIDES:
        for x, y in ((.5, 1.0), (.5, .72), (2.6, 1.0), (4.9, 1.0)): B.rope(b, bt, (x, s * y * (side(x) - .04), updeck(x) + (.02 if x > 1 else .8)), r=.015, mat='wire')
        B.rope(b, bt + V((0, s * .06, 0)), at(16.7), .25, .015, 'wire')
    B.garland(b, bt, at(16.7), .25, 14)                                      # a string of bulbs from end to end, over the masts
    B.tackle(b, bt - V((0, 0, .15)), (1.6, 0, updeck(1.6) + .7), .82, .018)
    # the two arms and the drop beam at the end of each
    for s in SIDES:
        p = H.at(18.3 / L, H.rail(18.3), s, .10) + V((0, 0, .05))
        d = V((-.16, s * .86, .485)) if pose == 'work' else V((-.40, s * .135, .90))
        d.normalize(); tip = p + d * 12.4
        B.spar(b, 'spar', p, tip, .30, .24, .34, .28)
        B.spar(b, 'gear', p - d * .15, p + d * .7, .34, .34, .38, .38); B.spar(b, 'gear', tip - d * .9, tip + d * .12, .29, .29, .33, .33)
        b.tube('iron', [p + V((-.35, 0, -.05)), p + V((.35, 0, -.05))], .09, 10); b.box('gear', p + V((-.3, -.12, -.5)), p + V((.3, .12, .02)))
        e = tip + (V((.4, s * 5.4, -8.5)) if pose == 'work' else V((2.3, -s * .55, -9.6)))
        q = (e - tip).normalized()
        B.spar(b, 'spar', tip + q * .1, e, .24, .15, .28, .18); B.spar(b, 'gear', tip, tip + q * .8, .28, .28, .32, .32)
        # the knee plate between the two, barred like a grille
        a0, a1 = tip - d * 1.25, tip + q * 1.25
        if pose == 'work':
            b.tube('gear', [a0, a1], .05, 6)
            for k in range(1, 7): t = k / 7; b.tube('gear', [a0.lerp(tip, t), a1.lerp(tip, t)], .022, 4)
        B.tackle(b, at(17.1), tip, .60, .022, 4, .16)
        B.rope(b, tip - d * 4.6, (23.8, s * 1.9, updeck(23.8) + .5), .5 if pose == 'work' else .2, .016)
        B.rope(b, tip - d * 3.2, (5.4, s * side(5.4), updeck(5.4) + .7), .6 if pose == 'work' else .3, .016)
        if pose == 'work':
            for k in range(9): c = tip.lerp(e, .12 + .09 * k); B.rope(b, c, c + V((-3.4 + .2 * k, -s * (3.6 - .1 * k), -(c.z - .1) * .78)), .5, .008)
            B.net(b, 'pinknet', [H.at(.03, 2.7, s), H.at(.17, 2.5, s, .05), (-1.0, s * 6.4, .1), (-9.0, s * 5.0, .1)], 22, 26, .011, .5, .25, 3 + s)
    # the spreading beam: run out over the bow, or lashed along her port side
    a, c = (V((20.4, 3.35, 3.0)), V((34.2, 1.9, 5.05))) if pose == 'work' else (V((13.9, 3.62, 2.42)), V((26.9, 2.45, 4.12)))
    if pose == 'port': b.tube('oldspar', [a, V((20.6, 3.72, 3.18)), c], [.17, .17, .11], 10)
    else: b.tube('oldspar', [a, c], [.17, .11], 10); B.rope(b, at(12), c, .3, .018, 'wire'); B.rope(b, c, (30, 3, 0), 0, .018, 'wire')
    d = (c - (a if pose == 'work' else V((20.6, 3.72, 3.18)))).normalized(); b.tube('gear', [c - d * .5, c + d * .06], .14, 10); B.block(b, c + V((0, 0, .18)), .12)


def foredeck(b):
    z = updeck(24)
    # the bow: a heavy cross timber on the rails, cheeks for the anchor ropes, a pipe pulpit
    e = H.at(26.7 / L, H.rail(26.7), 1).y
    b.box('gear', (26.35, -e - .25, H.rail(26.7) + .08), (26.75, e + .25, H.rail(26.7) + .38))
    for s in SIDES:
        for y in (e + .12, e - .42):                            # a pair of rounded cheeks with a sheave between
            pts = [(26.2 + .75 * math.cos(w) * .5, s * y, H.rail(26.7) + .36 + .42 * math.sin(w)) for w in np.linspace(0, math.pi, 9)]
            b.plate('gear', pts, (0, s * .09, 0))
        b.tube('iron', [(26.2, s * (e - .36), H.rail(26.7) + .5), (26.2, s * (e + .12), H.rail(26.7) + .5)], .15, 12)
        B.spar(b, 'gear', (24.2, s * 2.25, z + .02), (24.2, s * 2.25, z + .72), .2)             # bollards
        B.spar(b, 'gear', (24.2, s * 1.9, z + .5), (24.2, s * 2.6, z + .5), .14)
        B.flag(b, (26.5, s * (e - .1), H.rail(26.7) + .3), 1.0, 'flag', .4, .3, (-1, s * .3, 0))
        # anchor hung on the bow
        k = H.at(25.0 / L, H.rail(25) - .1, s, .10); b.tube('iron', [k, k + V((0, 0, -1.0))], .04, 6); b.tube('iron', [k + V((-.42, 0, -.82)), k + V((0, 0, -1.02)), k + V((.42, 0, -.82))], .035, 6); b.tube('iron', [k + V((-.28, 0, -.1)), k + V((.28, 0, -.1))], .025, 6)
    loop = [(23.9, 2.35, z), (23.9, 2.35, z + .95), (25.2, 1.75, z + 1.05), (26.5, .9, z + 1.1), (26.9, 0, z + 1.12), (26.5, -.9, z + 1.1), (25.2, -1.75, z + 1.05), (23.9, -2.35, z + .95), (23.9, -2.35, z)]
    b.tube('pipe', loop, .03, 8); b.tube('pipe', [V(p) - V((0, 0, .45)) for p in loop[2:7]], .022, 6)
    for i in (2, 3, 5, 6): b.tube('pipe', [loop[i], (loop[i][0], loop[i][1], z)], .025, 6)
    # the windlass and the coiled anchor warp
    B.drum(b, (22.9, 0, z + .55), (0, 1, 0), .42, 1.5, posts=z)
    for s in SIDES: b.tube('gear', [(22.9, s * .86, z + .55), (22.9, s * 1.35, z + .55)], [.2, .14], 12); b.tube('gear', [(22.9, s * 1.35, z + .55), (22.9, s * 1.4, z + .55)], .22, 12)
    b.box('gear', (21.9, -.4, z), (22.4, .4, z + .55)); b.tube('iron', [(21.9, .15, z + .4), (21.7, .15, z + .75)], .05, 6)
    for k in range(5): R = .55 - .03 * k; b.tube('rope', [(25.0 + R * math.cos(w), .1 + R * math.sin(w), z + .1 + .07 * k) for w in np.linspace(0, 6.2, 18)], .045, 5)
    b.box('side', (20.1, -.55, updeck(20)), (21.2, .55, updeck(20) + .42)); b.box('trim', (20.02, -.63, updeck(20) + .42), (21.28, .63, updeck(20) + .5))                  # a hatch


def clutter(b):
    for x, y, z in ((19.4, 0, 5.45), (9.4, 0, 5.3), (3.0, 0, 3.62), (6.6, -1.8, 3.44), (6.6, 1.8, 3.44)): B.hang(b, (x, y, z), .30)
    for s in SIDES: B.lamp(b, (2.95, s * .16, 12.55), (.1, s * .35, -1), 'steel', .15)
    for s in SIDES: B.lamp(b, (11.05, s * 1.3, 5.62), (-1, .1 * s, -.4))
    B.awning(b, 16.9, 21.9, 2.25, 5.30, 5.42, (17.0, 19.4, 21.8), updeck)
    B.dome(b, 20.7, .4, 5.50, .3, .24)
    B.yagi(b, 21.8, -2.2, 5.3, 1.9, -.5)
    B.awning(b, 7.9, 10.9, 2.0, 5.22, 5.30, (8.0, 10.8), updeck, 'shade', .06)
    for x, y, m in ((17.5, 1.9, 'barrel'), (18.15, 1.95, 'barrel'), (18.8, 1.9, 'barrel2'), (17.4, -1.95, 'barrel2'), (18.05, -1.9, 'barrel'), (9.4, 1.75, 'barrel'), (8.7, 1.8, 'barrel2'), (9.45, -1.8, 'barrel')):
        B.barrel(b, x, y, updeck(x) + .04, m)
    for x, y, m, t, n in ((19.6, -1.8, 'crate', .1, 3), (19.7, 1.75, 'crate2', -.2, 2), (8.5, -1.7, 'crate', .2, 2), (6.9, 1.9, 'crate2', .05, 3), (20.5, -1.9, 'crate2', .4, 1)): B.crate(b, x, y, updeck(x) + .04, m, turn=t, n=n)
    b.box('steel', (16.55, -.9, updeck(16.5) + .04), (17.0, -.2, updeck(16.5) + .62)); b.tube('iron', [(16.99, -.55, updeck(16.5) + .33), (17.02, -.55, updeck(16.5) + .33)], .22, 14)           # an air conditioner
    # nets: heaped on the after deck, over the stern
    B.heap(b, 'net', 3.0, 1.0, updeck(3) + .03, 1.9, 1.15, .75, 1, strands=14); B.heap(b, 'pinknet', 2.9, -1.2, updeck(3) + .03, 1.7, .95, .6, 2, .15, strands=14); B.heap(b, 'net', 5.6, -1.3, updeck(5.6) + .03, 1.2, 1.0, .55, 3, strands=14)
    B.heap(b, 'shade', 5.6, 1.35, updeck(5.6) + .03, 1.1, .9, .5, 4, strands=14)
    B.net(b, 'pinknet', [(.5, -2.5, updeck(0) + .8), (5.2, -3.05, updeck(5) + .75), (6.2, -3.62, 1.5), (.3, -3.25, 1.7)], 34, 20, .012, .45, .10, 5)
    R = np.random.default_rng(3)
    for k in range(9): x = 1.6 + .55 * k * .8; B.buoy(b, (x, -2.2 + .3 * R.random(), updeck(x) + .55 + .15 * R.random()), .15)
    # the working deck: trawl winch, baskets, sorting boards
    B.drum(b, (6.6, 0, main(6) + .75), (0, 1, 0), .55, 2.4, posts=main(6)); b.box('gear', (5.6, -.5, main(6)), (6.0, .5, main(6) + .7))
    for x, y, m, n in ((2.0, 1.9, 'crate', 4), (2.8, 2.0, 'crate2', 3), (4.4, -2.1, 'crate', 3), (3.6, 1.9, 'crate', 2), (1.7, -1.6, 'crate2', 2)): B.crate(b, x, y, main(x) + .03, m, n=n)
    for x, y in ((7.9, 2.2), (8.3, -2.1)): B.barrel(b, x, y, main(x) + .03, 'barrel')
    for s in SIDES:
        for x in (1.0, 12.3, 15.6): H.fender(b, x, H.rail(x) - .62, s, .40, .2); B.rope(b, H.at(x / L, H.rail(x) - .25, s, .16), H.at(x / L, H.rail(x), s, .05), r=.02)
        r = [H.at(u, H.zr(u) - .1, s, .10) for u in np.linspace(.80, .95, 6)]; B.rope(b, r[0], r[-1], .8, .02)
    for y in (-1.6, 1.6): B.tyre(b, (.05, y, 1.7), (-1, 0, .15), .40, .2)
    # pot plants by the wheelhouse, washing under the awning: she is a home
    for x in (10.2, 10.0): B.heap(b, 'plant', x, 1.2 * (1 if x > 10.1 else -1), updeck(x) + .3, .24, .24, .42, 7); b.lathe('gear', x, 1.2 * (1 if x > 10.1 else -1), [(.13, updeck(x) + .04), (.19, updeck(x) + .34)], 10)
    B.flag(b, (12.3, 0, 7.9), 1.5, 'flag', .8, .52)


# by night: (kind, place, which way, colour, watts)
LAMPS = [('spot', (3.0, 0, 12.2), (.12, 0, -1), Y.FLOOD, 1500), ('point', (3.0, 3.4, 3.1), None, Y.WARM, 40), ('point', (3.0, -3.4, 3.1), None, Y.WARM, 40), ('point', (19.4, 0, 4.85), None, Y.WARM, 46), ('point', (9.4, 0, 4.72), None, Y.WARM, 30), ('point', (3.0, 0, 3.15), None, Y.WARM, 46), ('point', (6.6, -1.8, 2.95), None, Y.WARM, 26), ('point', (6.6, 1.8, 2.95), None, Y.WARM, 26), ('point', (11.2, 0, 2.6), None, Y.WARM, 14)] \
    + [('spot', (15.95, s * 1.25, 5.48), (1, .1 * s, -.42), Y.FLOOD, 300) for s in SIDES] + [('spot', (10.8, s * 1.3, 5.55), (-1, .2 * s, -.30), Y.FLOOD, 420) for s in SIDES] + [('point', (16.6, 0, 12.0), None, Y.AMBER, 26)] \
    + [('point', p, None, Y.AMBER, 60) for p in ((21.5, 0, 9.6), (24.6, 0, 6.3), (9.5, 0, 9.5), (20.8, 3.6, 5.2), (20.8, -3.6, 5.2), (12.5, 4.0, 5.2), (12.5, -4.0, 5.2))]


def build(look='grey', pose='port'):
    sc = K.reset_scene(48)
    coll = bpy.data.collections.new('Shrimp trawler'); sc.collection.children.link(coll)
    b = B.Batch()
    hull(b); upper(b); wheelhouse(b); foredeck(b); clutter(b); rig(b, pose)
    B.finish(b, DAY, look, coll, LAMPS, [Y.at_bow(H, '好順利', 23.2, 2.35, .50), Y.at_bow(H, 'HS 2807', 23.0, 1.85, .24), Y.astern(H, '好順利', 2.05, .40), Y.astern(H, '香城', 1.55, .28)], weed=(.05, .30))
    return coll


if __name__ == '__main__':
    B.run(build, 'shrimp', L, 12, MAST_TOP, {'near': ((.75, -.62, .42), 16, (17, 0, 4.2), (1600, 1100)), 'aft': ((-.75, -.62, .42), 14, (5, 0, 3.6), (1600, 1100)), 'work': ((.72, -.62, .30), 46, (13, 0, 7.5), (1800, 1100))}, HERE)
