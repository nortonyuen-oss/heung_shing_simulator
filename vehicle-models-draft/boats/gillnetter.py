"""小型刺網／延繩釣船 gill net and long line boat, 14 m, true to scale (metres).

python gillnetter.py [--look grey|day] [--out DIR] [--only view,view] [--samples 40] [--save]

One wooden boat in one good photograph (scaled by the fisher standing on deck): high after house with shutters, a cage of
wire traps on its roof, an awning over the working deck, a flat raking bow with a tyre on it."""
import math
import os
import random
import sys

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE]
import boat_kit as B
import boat_look as Y
from boat_kit import SIDES, V, K, lerp, table

L, TOP = 14.0, 8.4

DAY = {'bulb': ((.9, .85, .7), .15), 'hull': ((.012, .20, .50), .45), 'boot': ((.33, .05, .03), .65), 'strake': ((.010, .16, .42), .5), 'cap': ((.02, .24, .50), .55), 'lining': ((.03, .24, .40), .7), 'deck': ((.27, .20, .13), .85), 'updeck': ((.36, .36, .30), .8),
       'white': ((.80, .69, .42), .5), 'trim': ((.46, .10, .015), .5), 'frame': ((.76, .68, .44), .5), 'glass': ((.02, .03, .035), .1), 'door': ((.01, .14, .42), .5), 'shut': ((.012, .16, .46), .5), 'plastic': ((.76, .77, .76), .35), 'iron': ((.07, .06, .05), .55),
       'rust': ((.20, .085, .04), .85), 'pipe': ((.55, .55, .53), .35), 'steel': ((.5, .5, .5), .35), 'gear': ((.55, .04, .02), .5), 'wire': ((.04, .04, .04), .6), 'wire2': ((.33, .36, .36), .5), 'rope': ((.60, .57, .46), .9), 'rubber': ((.012, .012, .012), .85),
       'tarp': ((.01, .15, .48), .75), 'tarp2': ((.68, .22, .03), .8), 'shade': ((.02, .022, .022), .9), 'net': ((.03, .13, .10), .95), 'sack': ((.70, .66, .64), .8), 'float': ((.72, .16, .03), .5), 'cork': ((.72, .71, .66), .7), 'lamp': ((.85, .85, .8), .2),
       'barrel': ((.01, .10, .55), .35), 'crate': ((.60, .05, .02), .5), 'crate2': ((.03, .20, .42), .5), 'green': ((.18, .55, .02), .5), 'flag': ((.62, .02, .02), .7), 'cloth': ((.16, .085, .05), .95)}

H = B.Hull(stern=[(-1.0, 2.6), (0, 1.65), (.8, .75), (1.5, .22), (2.2, 0), (4, -.2)], stem=[(-1.0, 11.4), (0, 12.35), (1.0, 13.1), (2.1, 14.0)],
           rail=[(0, 2.15), (2.5, 1.72), (5.5, 1.36), (9, 1.36), (11.8, 1.62), (14, 2.05)],
           top=[(0, 1.75), (1.5, 2.0), (5, 2.18), (8.5, 2.14), (11, 1.85), (12.8, 1.36), (14, .95)],
           water=[(0, 1.05), (2, 1.45), (5.5, 1.92), (8.5, 1.78), (11, 1.12), (12.8, .55), (14, .26)],
           bottom=[(0, .3), (3, .7), (7, 1.1), (10.5, .55), (14, .10)], flare=[(0, .62), (7, .64), (11, .48), (14, .40)], keel=-1.0, boot=.24)
main = table([(0, 1.15), (6, .72), (10, .74), (14, 1.35)])
roof = table([(0, 3.52), (8, 3.12)])


def hull(b):
    H.skin(b, n=64)
    for s in SIDES:
        B.sweep(b, 'cap', H.edge(s, 0, 14, .02, 0), .22, .10)
        B.sweep(b, 'strake', H.edge(s, 0, 14, -.18, .035), .09, .10); B.sweep(b, 'strake', H.line(s, .55, .25, 13.6, .03), .08, .09); B.sweep(b, 'strake', H.line(s, .24, .3, 13.4, .015), .04, .05)
        for x in (7.0, 8.4, 9.8): b.box('iron', H.at(x / L, main(x) + .05, s, -.02) - V((.10, 0, 0)), H.at(x / L, main(x) + .10, s, .02) + V((.10, 0, 0)))
        # the bow's cheeks: the sides run on past the flat face as two planks
        P = [H.at(1, z, s, .0) for z in np.linspace(-.2, 2.05, 8)]; B.sweep(b, 'strake', [p + V((.05, 0, 0)) for p in P], .10, .16, up=V((0, 1, 0)))
    B.sweep(b, 'cap', [H.at(0, H.zr(0), -1), H.at(0, H.zr(0), 1)], .26, .11); B.sweep(b, 'cap', [H.at(1, H.zr(1), -1), H.at(1, H.zr(1), 1)], .30, .12)
    H.lining(b, 'lining', .1, 13.95, main, .10); H.deck(b, 'deck', .25, 13.9, main, .1, 40)
    H.bulkhead(b, 'lining', 13.6, 1.25, 1.95, .1, -1); b.box('iron', (1.05, -.05, -.6), (1.4, .05, .6))


def house(b):
    half = lambda x: H.top(x / L) - .07
    xs = [.22, 1.6, 3.2, 5.05]
    foot = [(x, -half(x)) for x in xs] + [(x, half(x)) for x in xs[::-1]]; head = [(x, y * .985) for x, y in foot]
    z0 = [H.rail(x) - .05 for x in xs]; z1 = [roof(x) for x in xs]
    W = B.house(b, 'white', foot, head, z0 + z0[::-1], z1 + z1[::-1])
    # the fore part, a little narrower, with the door
    w = 1.72; P = [(5.0, -w), (7.75, -w), (7.75, w), (5.0, w)]
    F = B.house(b, 'white', P, P, [main(5), main(7.75), main(7.75), main(5)], [roof(5), roof(7.75), roof(7.75), roof(5)])
    for q, m in ((F[0], lambda s: s), (F[2], lambda s: 1 - s)):
        at = lambda a, c: (min(m(a), m(c)), max(m(a), m(c)))
        q.plate('glass', *at(.44, .56), .04, .80, .0, .01); q.plate('door', *at(.17, .44), .03, .83, 0, .05); q.plate('frame', *at(.14, .60), .83, .86, 0, .06); q.plate('frame', *at(.57, .60), .03, .83, 0, .05)
        for k in (0, 1): b.tube('steel', [q.p(m(.015 + .10 * k), .30, .06), q.p(m(.015 + .10 * k), .97, .06)], .014, 5)            # the ladder to the roof
        for t in np.linspace(.36, .94, 6): b.tube('steel', [q.p(m(.015), t, .06), q.p(m(.115), t, .06)], .012, 5)
    F[1].windows(3, .56, .80, .22, .16, f=.05); F[1].plate('door', .40, .60, .03, .46, 0, .04)
    # shutters, a long shelf over and under them, and the porthole right aft
    for k, m in ((2, lambda s: s), (4, lambda s: 1 - s)):
        q = W[k]; at = lambda a, c: (min(m(a), m(c)), max(m(a), m(c)))
        q.plate('white', *at(-.55, .72), .33, .37, 0, .04); q.plate('white', *at(-.55, .72), .80, .84, 0, .04)
        q.plate('glass', *at(.10, .44), .44, .73, 0, .01); q.plate('shut', *at(.02, .30), .42, .76, .02, .05)
        q = W[1 if k == 2 else 5]; at = lambda a, c: (min(m(a), m(c)), max(m(a), m(c)))
        q.plate('glass', *at(.30, .66), .44, .73, 0, .01); q.plate('shut', *at(.42, .78), .42, .76, .02, .05)
        for t in (.50, .59, .68): q.plate('strake', *at(.44, .76), t, t + .012, .05, .055)
        q = W[0 if k == 2 else 6]; c = m(.40); b.tube('shut', [q.p(c, .55, 0), q.p(c, .55, .05)], .17, 18); b.tube('glass', [q.p(c, .55, .02), q.p(c, .55, .055)], .115, 18)
    W[7].window(.18, .38, .42, .72, 'shut', f=.05); W[7].window(.62, .82, .42, .72, 'shut', f=.05)
    # the roof: planked, a cream edge, the orange band beneath
    E = [(.12, -half(.2) - .04), (5.1, -half(5) - .04), (7.9, -w - .1), (7.9, w + .1), (5.1, half(5) + .04), (.12, half(.2) + .04)]
    z = [roof(p[0]) for p in E]
    vs = [V((x, y, h + d)) for d in (0, .06) for (x, y), h in zip(E, z)]; n = len(E)
    b.mesh('white', vs, [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)])
    b.mesh('updeck', [V((x * .99 + .03, y * .97, h + .065)) for (x, y), h in zip(E, z)], [tuple(range(n))])
    ring = [V((x, y, h - .11)) for (x, y), h in zip(E, z)]; B.sweep(b, 'trim', ring, .03, .15, closed=True)
    return lambda x: roof(x) + .07


def top(b, up):
    """the roof's load: a rail, the cage and its traps, the radar's stand, a small blue steering shelter."""
    for s in SIDES: B.pipe_rail(b, [(x, s * 1.72, up(x)) for x in np.linspace(.3, 5.6, 5)], .45, 1.0, bars=(1,), r=.018, mat='rust')
    B.pipe_rail(b, [(.3, y, up(.3)) for y in (-1.72, 0, 1.72)], .45, 1.0, bars=(1,), r=.018, mat='rust')
    x0, x1, y1, h = .4, 5.55, 1.62, 2.45
    for s in SIDES:
        for x in np.linspace(x0, x1, 4): b.tube('rust', [(x, s * y1, up(x)), (x, s * y1, up(x0) + h)], .02, 6)
        for t in (.28, .64, 1): b.tube('rust', [(x0, s * y1, up(x0) + h * t), (x1, s * y1, up(x0) + h * t)], .018, 6)
        B.net(b, 'rope', [(x0, s * y1, up(x0) + h), (x1, s * y1, up(x0) + h), (x1, s * (y1 + .02), up(x0) + .25), (x0, s * (y1 + .02), up(x0) + .25)], 13, 6, .008, .05, .05, 7 + s)
    for x in (x0, x1):
        for t in (.28, .64, 1): b.tube('rust', [(x, -y1, up(x0) + h * t), (x, y1, up(x0) + h * t)], .018, 6)
    B.net(b, 'rope', [(x0, -y1, up(x0) + h), (x0, y1, up(x0) + h), (x0, y1, up(x0) + .25), (x0, -y1, up(x0) + .25)], 9, 6, .008, .05, .05, 9)
    R = random.Random(4)
    for layer, n in enumerate((14, 11, 6)):
        for k in range(n):
            x = lerp(.9, 4.9, ((k * .618 + .3 * layer) % 1)); y = lerp(-1.2, 1.2, (k * .382 + .17 * layer) % 1)
            B.trap(b, (x, y, up(x) + .33 + .52 * layer), (R.uniform(-1, 1), R.uniform(-1, 1), R.uniform(-.3, .3)), .33, .52, R.random())
            for _ in range(2): b.tube('cork', [V((x + R.uniform(-.3, .3), y + R.uniform(-.3, .3), up(x) + .35 + .52 * layer + R.uniform(-.2, .25))) + V((d, 0, 0)) for d in (-.05, .05)], .04, 6)
    b.box('crate2', (4.3, -1.55, up(4.5)), (5.3, -1.15, up(4.5) + .45)); b.box('iron', (1.4, -1.66, up(1.8)), (2.5, -1.5, up(1.8) + .3))
    # the steering shelter and the radar on its tripod
    P = [(5.75, -.85), (7.35, -.85), (7.35, .85), (5.75, .85)]; z = up(6.5)
    S = B.house(b, 'shut', P, P, z - .03, z + .82); S[1].windows(2, .42, .85, .12, .1, f=.03); S[0].window(.4, .85, .42, .85, f=.03); S[2].window(.15, .6, .42, .85, f=.03)
    b.box('plastic', (5.65, -.95, z + .82), (7.45, .95, z + .87))
    q = V((6.3, 0, z + .87)); r = q + V((0, 0, 1.23))
    for x, y in ((-.35, -.3), (-.35, .3), (.35, -.3), (.35, .3)): b.tube('pipe', [q + V((x, y, 0)), r + V((x * .4, y * .4, 0))], .018, 6)
    b.box('plastic', r + V((-.25, -.25, 0)), r + V((.25, .25, .03))); b.lathe('plastic', r.x, r.y, [(.30, r.z + .03), (.33, r.z + .07), (.33, r.z + .22), (.27, r.z + .29), (.05, r.z + .31)], 20)
    b.box('pipe', q + V((-.05, -.45, .55)), q + V((.05, .45, .59)))
    for y in (-.4, .4): b.ball('lamp', q + V((0, y, .67)), .06, 8, 5)
    b.tube('plastic', [q + V((-.2, .35, 0)), q + V((-.7, .35, 3.4))], [.018, .006], 5); b.tube('plastic', [(4.6, -.2, up(4.6)), (4.6, -.2, up(4.6) + 2.9)], [.022, .012], 5); B.lamp(b, (7.5, .5, z + 1.0), (1, 0, -.4), 'steel', .10)
    B.heap(b, 'shade', 5.72, -.5, z + 1.18, .5, .6, .34, 6); B.flag(b, (5.7, .8, z + 1.1), 1.2, 'flag', .55, .38)
    b.tube('iron', [(5.4, 1.1, z), (5.4, 1.1, z + .8), (5.25, 1.1, z + .98)], .07, 10)


def awning(b):
    """blue canvas over the working deck, a length of orange laced on ahead of it."""
    half = lambda x: lerp(1.98, 1.35, max(0, (x - 9) / 5)); z = table([(5.5, 4.28), (10.4, 4.0), (12.2, 4.02), (13.7, 4.12)])
    for m, x0, x1 in (('tarp', 5.45, 10.75), ('tarp2', 10.7, 13.7)):
        rows = [[V((x, y * half(x), z(x) + .30 * (1 - abs(y) ** 1.6) - .06 * abs(math.sin(2.1 * x)) - .05 * abs(y) * math.sin(5 * x))) for y in np.linspace(-1, 1, 13)] for x in np.linspace(x0, x1, 20)]
        B.sheet(b, m, rows, flip=True); B.sheet(b, m, [[p - V((0, 0, .012)) for p in r] for r in rows]); b.soft.add(m)
        for k in (0, -1):                                              # its hem, both faces
            for o in (0, .012): B.sheet(b, m, [[r[k] + V((0, o if k else -o, 0)), r[k] + V((0, o if k else -o, -.12 - .03 * math.sin(3 * i)))] for i, r in enumerate(rows)], flip=(k == 0) != (o == 0))
    for s in SIDES:
        b.tube('pipe', [(x, s * half(x), z(x) - .02) for x in np.linspace(5.4, 13.6, 14)], .02, 6)
        for x in (5.6, 7.9, 10.6, 12.4): b.tube('pipe', [(x + .15, s * (H.top(x / L) - .06), H.rail(x)), (x, s * half(x), z(x))], .02, 6)
    b.tube('pipe', [(5.5, 0, 4.55), (13.6, 0, 4.4)], .025, 6)
    b.tube('pipe', [(13.0, -.6, H.rail(13)), (12.95, -.6, 5.1)], .028, 6); b.tube('pipe', [(13.0, .6, H.rail(13)), (12.95, .6, 4.7)], .022, 6)


def deck(b):
    half = lambda x: lerp(1.98, 1.35, max(0, (x - 9) / 5))                                     # small lamps strung along the awning's hem
    for s in SIDES:
        for x in np.linspace(6.6, 13.3, 7): b.tube('wire', [(x, s * half(x), 4.02), (x, s * half(x), 3.84)], .008, 4); b.ball('bulb', (x, s * half(x), 3.80), .06, 8, 6)
    for x, y, z in ((8.6, 0, 4.12), (11.6, 0, 4.2), (-.03, 0, 3.45), (6.4, -1.95, 3.1), (6.4, 1.95, 3.1), (3.0, 0, 5.75)): B.hang(b, (x, y, z), .30)
    z = main
    # the hauler, tubs of line, sacks, the red tub, a stool
    b.box('steel', (9.0, -1.75, z(9)), (9.4, -1.35, z(9) + .85)); b.tube('steel', [(9.2, -1.62, z(9) + 1.0), (9.2, -1.5, z(9) + 1.0)], .26, 16); b.tube('rubber', [(9.2, -1.74, z(9) + 1.0), (9.2, -1.62, z(9) + 1.0)], .2, 16)
    b.lathe('crate', 12.05, 0, [(.45, z(12)), (.52, z(12) + .5), (.56, z(12) + .52), (.56, z(12) + .56), (.48, z(12) + .55), (.45, z(12) + .3)], 18)
    b.box('crate', (10.95, -1.0, z(11.6) + .02), (12.15, -.25, z(11.6) + .62)); b.box('crate', (10.9, -1.05, z(11.6) + .60), (12.2, -.20, z(11.6) + .68))
    R = random.Random(8)
    for k, (x, y, h) in enumerate(((10.6, -.9, 0), (10.7, -.2, 0), (10.9, .6, 0), (11.6, .5, 0), (10.8, -.6, .42), (11.0, .2, .42), (11.55, -.6, .62), (12.9, 0, .3))): B.heap(b, 'sack', x, y, z(x) + h, .42, .34, .42, 20 + k, R.uniform(0, 3), 24, 10)
    for x, y in ((8.1, 1.65), (5.45, -2.02)): B.barrel(b, x, y, z(x) if x > 6 else H.rail(x) - .1, 'barrel', .27, .6)
    for k, (x, y) in enumerate(((8.2, -1.6), (9.9, 1.5), (9.3, 1.45), (8.7, .9))): b.lathe('plastic' if k % 2 else 'crate2', x, y, [(.19, z(x)), (.24, z(x) + .28), (.26, z(x) + .29), (.21, z(x) + .27)], 14); B.coil(b, x, y, z(x) + .22, .14, 2, .02)
    b.box('green', (8.0, -1.0, z(8) + .24), (8.32, -.68, z(8) + .28))
    for x, y in ((8.02, -.98), (8.27, -.98), (8.02, -.73), (8.27, -.73)): b.box('green', (x, y, z(8)), (x + .04, y + .04, z(8) + .25))
    B.heap(b, 'net', 9.7, .1, z(9.7), .95, .8, .42, 31, strands=12)
    for x in (8.6, 10.2): b.box('white', (x, -.55, z(x) + .01), (x + .9, .55, z(x) + .10)) if x < 9 else None
    # a cloth over the rail, ropes, tyres; the big one and a cut tread on the bow
    p = H.at(9.0 / L, H.rail(9), -1, .06); rows = [[p + V((u, -.03 - .05 * abs(math.sin(5 * u)), .06 - t)) for t in np.linspace(0, .62 - .2 * abs(u), 5)] for u in np.linspace(-.3, .3, 9)]; B.sheet(b, 'cloth', rows); B.sheet(b, 'cloth', rows, flip=True)
    for s in SIDES:
        for x, dz, r in ((1.15, .55, .36), (1.95, .62, .44), (5.35, .58, .44), (9.9 if s > 0 else 11.4, .6, .40)):
            H.fender(b, x, H.rail(x) - dz, s, r, .2); B.rope(b, H.at(x / L, H.rail(x) - dz + r * .8, s, .16), H.at(x / L, H.rail(x), s, .05), r=.015)
        B.rope(b, H.at(.05, H.zr(.05) - .1, s, .08), H.at(5.3 / L, H.rail(5.3) - .05, s, .08), .45, .018)
        for x in (1.6, 5.2, 12.0): c = H.at(x / L, H.rail(x), s, -.05); b.tube('steel', [c, c + V((0, 0, .28))], .03, 6)
    B.tyre(b, (14.2, 0, 1.72), (1, 0, .55), .52, .26); B.tyre(b, (13.35, .65, 2.12), (0, .15, 1), .38, .2)
    for k in range(3): b.tube('rubber', [(13.2 + .12 * k, y, 2.15 + .10 * math.cos(2.2 * y)) for y in np.linspace(-.9, .3, 8)], .07, 6)
    b.tube('steel', [(12.6, -1.62, 1.95), (13.4, -1.35, 2.25)], .035, 6)
    k = V((13.2, 0, z(13.2))); b.box('gear', k + V((-.1, -.1, 0)), k + V((.1, .1, .85))); b.tube('iron', [k + V((0, -.45, .65)), k + V((0, .45, .65))], .05, 8)
    for y in (-.95, .95): B.tyre(b, (.05, y, 1.55), (-1, 0, .3), .34, .18)


# by night: (kind, place, which way, colour, watts)
LAMPS = [('point', (10.2, 2.35, 3.5), None, Y.AMBER, 60), ('point', (10.2, -2.35, 3.5), None, Y.AMBER, 60), ('point', (8.6, 0, 3.55), None, Y.AMBER, 42), ('point', (11.6, 0, 3.6), None, Y.AMBER, 34), ('point', (.02, 0, 2.95), None, Y.AMBER, 16), ('point', (6.4, -2.0, 2.75), None, Y.WARM, 9), ('point', (6.4, 2.0, 2.75), None, Y.WARM, 9),
         ('spot', (7.95, .5, 3.9), (1, 0, -.75), Y.FLOOD, 60), ('point', (3.0, 0, 5.2), None, Y.AMBER, 10)]


def build(look='grey', pose='port'):
    sc = K.reset_scene(48); coll = bpy.data.collections.new('Gill net boat'); sc.collection.children.link(coll)
    b = B.Batch(); hull(b); up = house(b); top(b, up); awning(b); deck(b)
    B.finish(b, DAY, look, coll, LAMPS, [Y.at_bow(H, '海利', 11.9, .82, .27, 'cream'), Y.at_bow(H, 'HS 1409', 11.0, 1.21, .14, 'cream'), Y.astern(H, '海利', 1.74, .27, 'cream'), Y.astern(H, '香城', 1.42, .18, 'cream')], weed=(.03, .20))
    return coll


if __name__ == '__main__':
    B.run(build, 'gillnetter', L, 7, TOP, {'near': ((.75, -.62, .42), 10, (9.5, 0, 2.6), (1600, 1100)), 'aft': ((-.75, -.62, .42), 10, (3.5, 0, 3), (1600, 1100)), 'p8': ((-.30, -1, .10), 15.5, (7, 0, 2.6), (1600, 1000))}, HERE)
