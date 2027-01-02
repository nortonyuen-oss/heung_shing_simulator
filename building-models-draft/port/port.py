"""The container terminal in modules, true to scale in metres: one lot of the game's map is 20 m, a whole module 80 x 60.

python port.py MODULE [--look grey|day|night] [--pose down|up] [--crane red|navy] [--out DIR] [--only view,view] [--samples 40] [--scale 1]
MODULE: quay, yard, yardb, yardc, empty, gate, office, cfs, park, quayhalf, yardhalf, parkhalf, lane, crane, rtg, mast, terminal

x runs along the quay, y inland from the water's edge (y = 0), z up from the paving. Lorries have a way everywhere: every
module keeps 8.5 m clear at both its ends, so that two of them leave a road 17 m wide from the gate to the quay, 4 m
clear along its other two sides (8 m between two rows), and a lorry lane under each of the yard's gantry cranes."""
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE] + [os.path.join(HERE, '..', d) for d in ('shuntak', 'harbourcity', 'parks', 'hospital')]
import ferry as F
import city as C
import looks
import parks
import hospital as Q
import boat_kit as B
import boat_look as Y
import vehicle_kit as K
import parts as P
from parts import At, container, stack, lorry, tractor, chassis, mast, rtg, crane, BOX40, BOX20, WIDE, TIER, LADEN, EMPTY, SPAN, GAUGE
from mathutils import Vector as V
from ship_kit import Batch, Face

LX, LY = 80.0, 60.0                                          # a whole module
CLEAR = 8.5                                                  # left free at each end for the road across
RAIL = 3.5                                                   # the water-side crane rail from the quay's edge
LAND = RAIL + GAUGE

COOL, WARM, WHITE = (.82, .92, 1.0), (1.0, .72, .38), (1.0, .93, .82)                                     # washes of light

boxes = {'rust': (.20, .045, .030), 'rust2': (.30, .085, .045), 'blue': (.022, .10, .27), 'navy': (.012, .03, .10), 'sky': (.06, .36, .55), 'grey': (.36, .39, .41), 'white': (.66, .65, .60), 'green': (.012, .12, .065), 'teal': (.06, .30, .24), 'orange': (.62, .17, .025), 'red': (.45, .022, .025)}
DAY = {**{'c_' + n: (c, .55) for n, c in boxes.items()}, 'c_bar': ((.50, .50, .48), .5), 'c_gap': ((.03, .03, .03), .8),
       'crane': ((.33, .018, .035), .5), 'house': ((.74, .74, .71), .5), 'houseback': ((.33, .018, .035), .5), 'houseroof': ((.78, .78, .75), .55), 'louvre': ((.30, .31, .31), .6), 'machine': ((.16, .17, .17), .6), 'stay': ((.20, .03, .04), .5), 'rope': ((.03, .03, .03), .6), 'wheel': ((.07, .07, .07), .5), 'warn': ((.6, .6, .58), .5), 'warnlamp': ((.6, .03, .02), .4),
       'rtg': ((.62, .12, .025), .5), 'genset': ((.55, .10, .025), .5), 'yellow': ((.72, .44, .03), .5), 'black': ((.03, .03, .03), .6), 'mast': ((.74, .75, .73), .5), 'floodbox': ((.50, .52, .52), .5), 'flood': ((.80, .82, .80), .2),
       'concrete': ((.34, .325, .29), .95), 'concrete2': ((.30, .29, .26), .95), 'joint': ((.20, .19, .17), .95), 'asphalt': ((.115, .115, .11), .95), 'line': ((.68, .67, .60), .8), 'lineyellow': ((.62, .42, .05), .8), 'curb': ((.42, .41, .38), .9), 'cope': ((.46, .45, .41), .9), 'fender': ((.02, .02, .02), .8), 'quayface': ((.25, .24, .215), .95), 'rail': ((.09, .085, .08), .5), 'iron': ((.05, .05, .05), .6),
       'wall': ((.70, .70, .66), .6), 'wall2': ((.58, .58, .55), .6), 'glass': ((.02, .04, .05), .1), 'pane': ((.03, .055, .065), .1), 'greenglass': ((.03, .14, .12), .1), 'deck': ((.33, .32, .29), .95), 'whiteroof': ((.74, .75, .73), .5), 'steel': ((.55, .57, .57), .4), 'white': ((.74, .74, .71), .5), 'dark': ((.03, .032, .035), .7), 'shutter': ((.13, .25, .36), .55), 'fence': ((.42, .44, .44), .5), 'inner': ((.05, .05, .05), .9),
       'cabred': ((.42, .02, .02), .35), 'cabwhite': ((.72, .72, .70), .35), 'cabblue': ((.02, .12, .36), .35), 'cabgreen': ((.02, .20, .07), .35), 'chassis': ((.05, .05, .05), .6), 'trailerblue': ((.02, .16, .42), .5), 'traileryellow': ((.68, .36, .02), .5), 'trailerred': ((.40, .03, .02), .5), 'tyre': ((.02, .02, .02), .9), 'hub': ((.30, .30, .29), .5), 'tank': ((.42, .43, .43), .4), 'amber': ((.85, .62, .30), .3), 'tube': ((.85, .88, .86), .3), 'lampglass': ((.8, .8, .75), .2),
       'hatch': ((.10, .20, .17), .7), 'mark': ((.74, .74, .70), .6)}
DAY.update({f'{n}_{k}': DAY[n] for n in ('pane', 'greenglass') for k in looks.LIT})
CABS = ('cabred', 'cabred', 'cabred', 'cabwhite', 'cabwhite', 'cabblue', 'cabgreen'); TRAILERS = ('traileryellow', 'traileryellow', 'trailerblue', 'trailerblue', 'trailerred', 'chassis')


# ── the paving ──
def paving(b, x0, y0, x1, y1, lane=True, front=False):
    """concrete slabs five metres square; the road lines at the two ends and along the back."""
    b.box('curb', (x0, y0, -.8), (x1, y1, -.05)); b.box('concrete', (x0, y0, -.05), (x1, y1, 0))
    for k in range(1, round((x1 - x0) / 5)): b.box('joint', (x0 + 5 * k - .05, y0, -.03), (x0 + 5 * k + .05, y1, .004))
    for k in range(1, round((y1 - y0) / 5)): b.box('joint', (x0, y0 + 5 * k - .05, -.03), (x1, y0 + 5 * k + .05, .004))


def dashes(b, m, x0, y0, x1, y1, on=3.0, off=4.0, w=.15):
    n = V((x1 - x0, y1 - y0)); L = n.length; n /= L; k = 0.0; z = .012
    while k < L - .5:
        a, c = V((x0, y0)) + n * k, V((x0, y0)) + n * min(L, k + on); s = V((-n.y, n.x)) * w / 2; b.mesh(m, [(a.x - s.x, a.y - s.y, z), (c.x - s.x, c.y - s.y, z), (c.x + s.x, c.y + s.y, z), (a.x + s.x, a.y + s.y, z)], [(0, 1, 2, 3)]); k += on + off


def solid(b, m, x0, y0, x1, y1, w=.15): dashes(b, m, x0, y0, x1, y1, 1e4, 1, w)


def arrow(b, x, y, d, m='line'):
    """a lane arrow pointing along y (d = 1 inland, -1 seaward)."""
    b.mesh(m, [(x - .1, y - 1.6 * d, .012), (x + .1, y - 1.6 * d, .012), (x + .1, y + .4 * d, .012), (x + .42, y + .4 * d, .012), (x, y + 1.7 * d, .012), (x - .42, y + .4 * d, .012), (x - .1, y + .4 * d, .012)], [tuple(range(7)) if d > 0 else tuple(range(7))[::-1]])


def ends(b, x1, y0=4.0, y1=56.0, left=True, right=True):
    """the half of the road across that each module carries at its ends: one lane, its middle line on the boundary; lorries keep to the left."""
    for on, x, s in ((left, 0, 1), (right, x1, -1)):
        if not on: continue
        solid(b, 'line', x + s * .12, y0, x + s * .12, y1, .12); dashes(b, 'line', x + s * 4.1, y0, x + s * 4.1, y1); arrow(b, x + s * 2.1, (y0 + y1) / 2 - 9 * s, -s); arrow(b, x + s * 2.1, (y0 + y1) / 2 + 15 * s, -s)


def fence(b, x0, x1, y):
    n = round((x1 - x0) / 4)
    for k in range(n + 1): x = x0 + (x1 - x0) * k / n; b.box('fence', (x - .05, y - .05, 0), (x + .05, y + .05, 2.6))
    for z in (.3, 1.4, 2.5): b.box('fence', (x0, y - .03, z), (x1, y + .03, z + .06))


# ── the modules ──
def quay(b, rnd, x1=80.0):
    """the quay's edge: cope, fenders, bollards and ladders; the crane rails; four lanes under the cranes, room for the hatch covers behind, four lanes more."""
    b.box('quayface', (0, -.06, -3.2), (x1, .9, -.08)); paving(b, 0, 0, x1, LY); b.box('cope', (0, -.1, -.2), (x1, 1.15, .06)); b.box('cope', (0, -.1, .06), (x1, .35, .32))
    for k in range(round(x1 / 10)):
        x = 5 + 10 * k; b.box('fender', (x - .95, -.75, -2.9), (x + .95, 0, -.25)); b.box('iron', (x - 1.1, -.95, -2.8), (x + 1.1, -.72, -.35))
        if k % 2 == 0: b.tube('iron', [(x + 5, .72, .05), (x + 5, .72, .5)], [.28, .2], 10); b.tube('iron', [(x + 5, .72, .5), (x + 5, .72, .72)], [.36, .36], 10)
    for k in range(round(x1 / 40)): x = 20 + 40 * k; [b.box('yellow', (x + e, -.12, -2.8), (x + e + .08, 0, .2)) for e in (-.3, .22)]; [b.box('yellow', (x - .3, -.1, -2.6 + .35 * i), (x + .3, -.04, -2.54 + .35 * i)) for i in range(8)]
    for y in (RAIL, LAND): b.box('joint', (0, y - .45, 0), (x1, y + .45, .008)); b.box('rail', (0, y - .07, 0), (x1, y + .07, .05))
    solid(b, 'lineyellow', 0, 1.9, x1, 1.9); solid(b, 'lineyellow', 0, LAND - 2.6, x1, LAND - 2.6); solid(b, 'lineyellow', 0, LAND + 2.4, x1, LAND + 2.4)
    for y in (6.3, 22.3): solid(b, 'line', 0, y, x1, y)
    for y in (10.3, 14.3, 18.3): dashes(b, 'line', 0, y, x1, y)
    for x in (18.5, x1 - 18.5) if x1 > 50 else (x1 / 2,): hatching(b, x - 8, 32.5, x + 8, 41.0)
    solid(b, 'line', 0, 43.5, x1, 43.5); solid(b, 'line', 0, 59.0, x1, 59.0); [dashes(b, 'line', 0, y, x1, y) for y in (47.4, 55.1)]; solid(b, 'lineyellow', 0, 51.25, x1, 51.25)
    if x1 > 50:
        for k in range(2): b.box('hatch', (11.5, 33.2, .25 + .95 * k), (24.4, 40.4, 1.05 + .95 * k)); [b.box('hatch', (11.47 + 2.11 * i, 33.1, .15 + .95 * k), (11.77 + 2.11 * i, 40.5, 1.12 + .95 * k)) for i in range(7)]
        a = At(b, x1 - 18.5, 36.7); [a.box('yellow', (-5.9, s * .75 - .12, .1), (5.9, s * .75 + .12, .45)) for s in (-1, 1)]; a.box('yellow', (-2.2, -.95, .45), (2.2, .95, 1.1)); [a.box('yellow', (s * 6 - .16, -1.2, .05), (s * 6 + .16, 1.2, .45)) for s in (-1, 1)]


def hatching(b, x0, y0, x1, y1):
    for p, q in (((x0, y0), (x1, y0)), ((x1, y0), (x1, y1)), ((x1, y1), (x0, y1)), ((x0, y1), (x0, y0))): solid(b, 'lineyellow', *p, *q, .2)
    h = y1 - y0; n = int((x1 - x0 + h) / 2.2)
    for k in range(1, n): u = x0 + 2.2 * k; xa, xb = max(x0, u - h), min(x1, u); solid(b, 'lineyellow', xa, y0 + (u - xa), xb, y0 + (u - xb), .14) if xb > xa else None


def yard(b, rnd, x1=80.0, cranes=((1.5, .30, 14.5), (3.5, .72, 10.0)), full=1.0, lit=True, lorries=((0, 14), (1, 70))):
    """two blocks of boxes back to back, each six rows across under its gantry crane with a lorry lane beside them."""
    paving(b, 0, 0, x1, LY); half = x1 < 50; x0 = 7.3 if half else CLEAR; n = 2 if half else 5; step = BOX40 + .5
    for k, (y0, s) in enumerate(((5.0, 1), (55.0, -1))):                                                      # where each crane's outer wheels run, and which way the rows go from it
        for y in (y0, y0 + s * SPAN): b.box('concrete2', (0, y - .9, 0), (x1, y + .9, .006)); [solid(b, 'lineyellow', 0, y + e, x1, y + e, .1) for e in (-.95, .95)]
        for i in range(n):
            base = rnd.choice((2, 3, 3, 4, 4, 4, 5))
            for r in range(6):
                t = max(0, min(5, round((base + rnd.choice((-1, 0, 0, 0, 1))) * full))) if rnd.random() < .5 + .45 * full else 0; y = y0 + s * (1.25 + 2.84 * r); stack(At(b), x0 + step * i, y if s > 0 else y - WIDE, t, rnd)
        for i in range(n + 1): solid(b, 'line', x0 + step * i - .25, y0 + s * 1.2, x0 + step * i - .25, y0 + s * 18.2, .12)
        e = y0 + s * 20.9; dashes(b, 'line', 0, e - s * 2.05, x1, e - s * 2.05); i, trolley, hook = cranes[k]
        if i is not None: rtg(At(b, x0 + step * i - .25 if i == int(i) else x0 + step * (int(i) + .5), y0, 0, 0 if s > 0 else 2), trolley, hook)
    solid(b, 'line', 0, 30, x1, 30); solid(b, 'line', 0, .12, x1, .12, .12); solid(b, 'line', 0, LY - .12, x1, LY - .12, .12); [dashes(b, 'line', 0, y, x1, y) for y in (3.7, LY - 3.7)]; ends(b, x1)
    for lane, x in lorries if not half else (): a = At(b, x, 25.9 if lane == 0 else 34.1, 0, 2 if lane == 0 else 0); lorry(a, rnd.choice(LADEN), rnd.choice(CABS))
    if lit: mast(At(b, 6.6, 30.0))


def yardb(b, rnd): yard(b, rnd, cranes=((3.5, .15, 9.0), (1.5, .5, 15.5)), full=.85, lorries=((0, 46), (1, 38)))
def yardc(b, rnd): yard(b, rnd, cranes=((2.5, .62, 15.5), (2.5, .2, 12.0)), full=.62, lorries=((1, 54),))


def empty(b, rnd, x1=80.0):
    """empty boxes, packed close and five to seven high, and the lifting truck that stacks them."""
    paving(b, 0, 0, x1, LY); n, step = 5, BOX40 + .5
    for y0, s in ((4.6, 1), (55.4, -1)):
        for i in range(n):
            top = rnd.choice((5, 6, 6, 7))
            for r in range(7): t = max(2, top - (0 if r < 4 else r - 3) - rnd.choice((0, 0, 1))); y = y0 + s * 2.5 * r; stack(At(b), CLEAR + step * i, y if s > 0 else y - WIDE, t, rnd, EMPTY, twenty=0)
    ends(b, x1); [dashes(b, 'line', CLEAR, y, x1 - CLEAR, y) for y in (26, 34)]; solid(b, 'line', 0, .12, x1, .12, .12); solid(b, 'line', 0, LY - .12, x1, LY - .12, .12); handler(At(b, 44, 30.0, 0, 3)); mast(At(b, 6.6, 30.0))


def handler(a):
    """the empty-box stacker: a big forklift, its mast forward at x = 0."""
    a.box('rtg', (-6.4, -1.5, .9), (-.7, 1.5, 2.1)); a.box('rtg', (-6.6, -1.6, 1.2), (-4.4, 1.6, 3.0)); a.box('glass', (-4.1, -.9, 2.9), (-2.3, .9, 4.4)); a.box('white', (-4.2, -1.0, 4.4), (-2.2, 1.0, 4.6)); [a.box('white', (x, y, 2.1), (x + .12, y + .12, 4.4)) for x in (-4.2, -2.35) for y in (-1, .88)]
    P.wheels(a, -1.2, 2.0, .85, .5, True); P.wheels(a, -5.2, 1.6, .7, .5); [a.box('dark', (-.5, s * .9 - .16, .3), (-.1, s * .9 + .16, 13.5)) for s in (-1, 1)]; [a.box('dark', (-.45, -.9, z), (-.15, .9, z + .25)) for z in (.5, 4.5, 9, 13.2)]
    a.box('yellow', (.0, -6.0, 9.6), (.35, 6.0, 10.1)); a.box('yellow', (-.05, -1.4, 8.4), (.3, 1.4, 11.2)); container(At(a.b, *a.p((1.6, -BOX40 / 2, 7.3)), a.turn + 1), 0, -WIDE / 2 + 0, 0, 'white')


def gate(b, rnd):
    """the lorries' way in: eight lanes under a white folded canopy, a booth to each; the glass office with its round corner; the road side is y = 60.
    The lanes draw in to one mouth, as wide as the city road's carriageway and in the middle of a tile (MOUTH), so the road outside can fork into it."""
    paving(b, 0, 0, LX, LY); cx0, cx1, y0, y1 = 25.5, 70.5, 20.5, 34.5; n, pitch = 8, 5.4
    b.box('asphalt', (cx0 - .6, 8, 0), (cx1 + .6, y1 + 4.5, .006)); mouth(b, cx0 - .6, cx1 + .6, y1 + 4.5, cx0 + .9 + pitch * 3)
    for k in range(n + 1):
        x = cx0 + .9 + pitch * k
        if k < n: lane(b, x + 1.0, pitch - 2.0, k, n)
        b.box('curb', (x - .9, y0 - 3, 0), (x + .9, y1 + 3, .2)); [b.box('yellow' if i % 2 else 'black', (x - .9, y1 + 3 - .5 * (i + 1), .2), (x + .9, y1 + 3 - .5 * i, .235)) for i in range(4)]; [b.box('yellow' if i % 2 else 'black', (x - .9, y0 - 3 + .5 * i, .2), (x + .9, y0 - 3 + .5 * (i + 1), .235)) for i in range(4)]
        for y in (y0 + 2, y1 - 2): b.box('whiteroof', (x - .2, y - .2, .2), (x + .2, y + .2, 8.2))
        if 0 < k: booth(b, x, y0 + 8.5); barrier(b, x, y0 + 4.5, -1)
    z = 8.2                                                                                                  # the canopy, folded like paper, a ridge to a lane
    for k in range(n):
        x = cx0 + .9 + pitch * k; m = x + pitch / 2; ya, yb = y0 - 1.2, y1 + 1.2
        b.mesh('whiteroof', [(x, ya, z), (x, yb, z), (m, yb + .9, z + 1.5), (m, ya - .9, z + 1.5), (x + pitch, ya, z), (x + pitch, yb, z)], [(0, 3, 2, 1), (3, 4, 5, 2)]); b.mesh('wall2', [(x, ya, z - .12), (x, yb, z - .12), (m, yb + .9, z + 1.38), (m, ya - .9, z + 1.38), (x + pitch, ya, z - .12), (x + pitch, yb, z - .12)], [(0, 1, 2, 3), (3, 2, 5, 4)])
        for y in (ya, yb): b.tube('steel', [(x, y, z), (m, y + (.9 if y > y0 else -.9), z + 1.5), (x + pitch, y, z)], .11, 5)
        b.box('wall2', (m - 1.7, y1 - .4, 5.9), (m + 1.7, y1 - .15, 7.0)); b.box('lampglass', (m - .35, y1 - .16, 6.15), (m + .35, y1 - .1, 6.75)); [b.tube('steel', [(m + e, y1 - .28, 7.0), (m + e, y1 - .28, z + .6)], .05, 4) for e in (-1.3, 1.3)]
    for y in (y0 + 2, y1 - 2): b.box('whiteroof', (cx0 + .7, y - .2, z - .55), (cx0 + 1.1 + pitch * n, y + .2, z - .1))
    office_glass(b, 8.9, 24.0, 21.5, 39.5, rnd)
    b.box('wall', (4.6, 57.6, 0), (23.4, 58.1, 3.3)); b.box('wall2', (4.3, 57.45, 0), (23.7, 58.25, .5)); P.SIGNS.append(('wall', (14.0, 58.12, 2.15), (-1, 0, 0), (0, 1, 0))); P.GLOWS.append(((5, 59.3, .3), (23, 59.3, .3), (0, -1, 1.1), 26, WHITE))
    for y in (y0 + 3, (y0 + y1) / 2, y1 - 3): b.box('tube', (cx0 + 1.4, y - .09, 8.2 - .62), (cx1 - 1.4, y + .09, 8.2 - .5)); P.GLOWS.append(((cx0 + 1.4, y, 8.2 - .7), (cx1 - 1.4, y, 8.2 - .7), (0, 0, -1), 95, WHITE))
    P.GLOWS.append(((cx0, y0 - 6, .8), (cx1, y0 - 6, .8), (0, .8, 1), 20, WHITE)); P.GLOWS.append(((cx0, y1 + 6, .8), (cx1, y1 + 6, .8), (0, -.8, 1), 20, WHITE))
    for k, (x, y) in enumerate(((6, 37.5), (4, 20), (1, 41.5))): lorry(At(b, cx0 + .9 + pitch * (x + .5), y, 0, 1 if x < 3 else 3), rnd.choice(LADEN), rnd.choice(CABS))
    fence(b, 0, MOUTH - 5.9, LY - .5); fence(b, MOUTH + 5.9, LX, LY - .5); ends(b, LX, 2, 54); mast(At(b, 73.6, 13)); bed(b, 9, 46, 22, 57, rnd, 2); bed(b, 63.5, 51, 75.5, 57.4, rnd, 2)


def lane(b, x, w, k, n):
    d = 1 if k < 3 else -1; arrow(b, x + w / 2, 11.5, d); dashes(b, 'line', x - 1.0, 8.5, x - 1.0, 17.0) if k else None


MOUTH = 50.0                                                                                                 # the middle of the gate's third tile


def mouth(b, xa, xb, y0, split):
    """from eight lanes to the two of the road: kerbs bending in on both sides, the yellow edge lines of the city's roads, out on the left and in on the right of a white line."""
    half, y1 = 5.0, LY; ease = lambda t: t * t * (3 - 2 * t); N = 14; ys = [y0 + (y1 - 3.5 - y0) * k / N for k in range(N + 1)] + [y1]
    edge = lambda a, c: [(a + (c - a) * ease(min(1, k / N)), y) for k, y in enumerate(ys)]
    L, R, C = edge(xa, MOUTH - half), edge(xb, MOUTH + half), edge(split, MOUTH)
    for k in range(len(ys) - 1):
        b.plate('asphalt', [(*L[k], 0), (*R[k], 0), (*R[k + 1], 0), (*L[k + 1], 0)], (0, 0, .006))
        for E, s in ((L, 1), (R, -1)): b.plate('curb', [(E[k][0] - s * .45, E[k][1], 0), (E[k][0], E[k][1], 0), (E[k + 1][0], E[k + 1][1], 0), (E[k + 1][0] - s * .45, E[k + 1][1], 0)][::s], (0, 0, .18)); solid(b, 'lineyellow', E[k][0] + s * .5, E[k][1], E[k + 1][0] + s * .5, E[k + 1][1], .16)
        solid(b, 'line', *C[k], *C[k + 1], .16)
    for x, d in ((MOUTH - 2.5, 1), (MOUTH + 2.5, -1)): arrow(b, x, LY - 5.5, d)
    for s in (-1, 1): b.box('whiteroof', (MOUTH + s * 5.75 - .22, LY - .75, 0), (MOUTH + s * 5.75 + .22, LY - .3, 2.3))


def booth(b, x, y):
    b.box('wall', (x - .75, y - 1.5, .2), (x + .75, y + 1.5, 1.3)); b.box('glass', (x - .7, y - 1.45, 1.3), (x + .7, y + 1.45, 2.4)); b.box('wall', (x - .95, y - 1.7, 2.4), (x + .95, y + 1.7, 2.65)); [b.box('wall', (x + i * .7 - .05, y + j * 1.45 - .05, 1.3), (x + i * .7 + .05, y + j * 1.45 + .05, 2.4)) for i in (-1, 1) for j in (-1, 1)]


def barrier(b, x, y, s):
    b.box('yellow', (x - .2, y - .2, .2), (x + .2, y + .2, 1.25)); [b.box('red' if False else ('white' if i % 2 else 'cabred'), (x + s * (.2 + .55 * i), y - .05, 1.05), (x + s * (.2 + .55 * (i + 1)), y + .05, 1.17)) for i in range(6)]


def office_glass(b, x0, y0, x1, y1, rnd):
    """two storeys of green glass with a round corner, a thin white roof on top."""
    r = 5.0; c = (x1 - r, y1 - r); O = [(x0, y0), (x1, y0), (x1, y1 - r)] + [(c[0] + r * math.cos(t), c[1] + r * math.sin(t)) for t in [math.pi / 2 * k / 8 for k in range(1, 8)]] + [(x1 - r, y1), (x0, y1)]
    def ring(m, g, z0, z1): Z = [((x - (x0 + x1) / 2) * g + (x0 + x1) / 2, (y - (y0 + y1) / 2) * g + (y0 + y1) / 2, z0) for x, y in O]; b.plate(m, Z, (0, 0, z1 - z0))
    ring('wall2', 1.0, 0, .5); ring('greenglass', .985, .5, 3.9); ring('wall', 1.015, 3.9, 4.5); ring('greenglass', .985, 4.5, 7.9); ring('wall', 1.06, 7.9, 8.5); ring('deck', 1.0, 8.5, 8.56)
    late = random.Random(12)
    for (xa, ya), (xb, yb) in zip(O, O[1:] + O[:1]):
        L = math.hypot(xb - xa, yb - ya); n = max(1, round(L / 1.9))
        for k in range(n): x, y = xa + (xb - xa) * k / n, ya + (yb - ya) * k / n; [b.box('steel', (x - .05, y - .05, z), (x + .05, y + .05, z + 3.4)) for z in (.5, 4.5)]; q, w = (x + (xb - xa) / n, y + (yb - ya) / n), V((yb - ya, xa - xb)) / L * -.02; [b.mesh('greenglass_' + late.choice(('warm', 'cool', 'cool', 'dim')), [(x - w.x, y - w.y, z), (q[0] - w.x, q[1] - w.y, z), (q[0] - w.x, q[1] - w.y, z + 3.2), (x - w.x, y - w.y, z + 3.2)], [(0, 1, 2, 3)]) for z in (.6, 4.55) if late.random() < .62]
    C.chiller(b, x0 + 4, y0 + 4, 8.56, 4, 2.4, 1.7); C.hut(b, x0 + 9, y0 + 4, 8.56, 3.4, 3, 2.4); C.vent(b, x0 + 3, y0 + 9, 8.56)


def bed(b, x0, y0, x1, y1, rnd, trees=2):
    b.box('curb', (x0, y0, 0), (x1, y1, .3)); b.box('soil', (x0 + .3, y0 + .3, .25), (x1 - .3, y1 - .3, .36))
    for _ in range(round((x1 - x0) * (y1 - y0) / 1.6)): b.ball(rnd.choice(('leaf', 'leaf2', 'leaf2', 'leaf3')), (rnd.uniform(x0 + .7, x1 - .7), rnd.uniform(y0 + .7, y1 - .7), .62), rnd.uniform(.4, .7), 6, 4, .8)
    for k in range(trees): C.broadleaf(b, x0 + (x1 - x0) * (k + .5) / trees if x1 - x0 > y1 - y0 else (x0 + x1) / 2, (y0 + y1) / 2 if x1 - x0 > y1 - y0 else y0 + (y1 - y0) * (k + .5) / trees, .35, rnd.uniform(6, 7.5), rnd)


def rows(f, W, z0, floors, h, n, late, sill=1.0, head=.55, side=1.2, gap=.5, glass='pane', each=3):
    """strip windows: n groups of panes across a wall W wide, floor upon floor."""
    w = (W - 2 * side + gap) / n - gap
    for i in range(floors):
        z = z0 + h * i; lit = late.random()
        for k in range(n):
            u = side + (w + gap) * k; t = ('_' + late.choice(looks.LIT)) if late.random() < (.75 if lit < .3 else .28) else ''; f.box(glass + t, u, u + w, z + sill, z + h - head, -.05, .03); f.box('wall', u - .1, u + w + .1, z + sill - .16, z + sill, 0, .18)
            for j in range(1, each): f.box('wall2', u + w * j / each - .05, u + w * j / each + .05, z + sill, z + h - head, 0, .07)


def faces(b, x0, y0, x1, y1): return [(Face(b, (x0, y0, 0), (1, 0, 0), (0, -1, 0)), x1 - x0), (Face(b, (x1, y0, 0), (0, 1, 0), (1, 0, 0)), y1 - y0), (Face(b, (x1, y1, 0), (-1, 0, 0), (0, 1, 0)), x1 - x0), (Face(b, (x0, y1, 0), (0, -1, 0), (-1, 0, 0)), y1 - y0)]


def office(b, rnd):
    """the white control tower, twelve storeys, and the long low building at its foot with the lorries' arched bays."""
    late = random.Random(5); paving(b, 0, 0, LX, LY); x0, y0, x1, y1 = 11.0, 12.0, 32.0, 30.0; H, n = 3.8, 12; top = H * n
    b.box('wall', (x0, y0, 0), (x1, y1, top)); b.box('wall', (x0 - .35, y0 - .35, top - 3.4), (x1 + .35, y1 + .35, top + 1.3)); b.box('deck', (x0 + .3, y0 + .3, top + .3), (x1 - .3, y1 - .3, top + .36)); b.box('inner', (x0 + .2, y0 + .2, top + .36), (x1 - .2, y1 - .2, top + .361))
    for f, W in faces(b, x0, y0, x1, y1): P.SIGNS.append(('tower', f.p(W - 4.9, top - 1.05, .35), f.r, f.n)); P.GLOWS.append((f.p(1, 1.2, 5.0), f.p(W - 1, 1.2, 5.0), -f.n * .55 + V((0, 0, 1)), 62, COOL)); P.GLOWS.append((f.p(1, top - 9, 3.0), f.p(W - 1, top - 9, 3.0), -f.n * .6 + V((0, 0, 1)), 26, COOL))
    for f, W in faces(b, x0, y0, x1, y1): rows(f, W, 4.4, n - 2, H, 5 if W > 20 else 4, late, 1.15, .75, 1.4, .9); f.box('pane', 1.2, W - 1.2, 1.0, 3.6, -.05, .03); [f.box('wall', 1.2 + (W - 2.4) * k / 6 - .1, 1.2 + (W - 2.4) * k / 6 + .1, 0, 4, 0, .15) for k in range(7)]; f.box('pane', 1.6, W - 9.0, top - 2.4, top - .5, .33, .39); [f.box('wall2', u, u + .7, 4.4, top - 3.4, 0, .28) for u in (0, W - .7)]
    C.hut(b, x0 + 6, y0 + 6, top + .36, 7, 6, 4.2); C.chiller(b, x0 + 15, y0 + 5, top + .36); C.chiller(b, x0 + 15, y0 + 9, top + .36); C.tank(b, x0 + 5, y0 + 13, top + .36); C.aerial(b, x0 + 8, y0 + 5, top + 4.6, 8); C.aerial(b, x0 + 17, y0 + 14, top + .36, 6); C.vent(b, x0 + 11, y0 + 14, top + .36)
    ax0, ay0, ax1, ay1, h = 32.0, 12.5, 71.0, 31.5, 9.2; b.box('wall', (ax0, ay0, 0), (ax1, ay1, h)); b.mesh('whiteroof', [(ax0, ay0 - .4, h), (ax0, ay1 + .4, h), (ax1 + .3, ay1 + .4, h), (ax1 + .3, ay0 - .4, h), (ax0, (ay0 + ay1) / 2, h + 1.7), (ax1 + .3, (ay0 + ay1) / 2, h + 1.7)], [(0, 3, 5, 4), (1, 4, 5, 2), (3, 2, 5), (0, 4, 1)])
    for k in range(1, 14): x = ax0 + (ax1 - ax0) * k / 14; b.beam if False else [At(b).beam('wall2', (x, ay0 - .3, h + .05), (x, (ay0 + ay1) / 2, h + 1.75), .12) , At(b).beam('wall2', (x, ay1 + .3, h + .05), (x, (ay0 + ay1) / 2, h + 1.75), .12)]
    f, W = faces(b, ax0, ay0, ax1, ay1)[2]
    for k in range(8):                                                                                       # the bays, arched, a shutter half down here and there
        u = 1.0 + (W - 2.0) * (k + .5) / 8; w = 3.7; A = [(u - w / 2, .05), (u + w / 2, .05), (u + w / 2, 4.2)] + [(u + w / 2 * math.cos(t), 4.2 + 1.5 * math.sin(t)) for t in [math.pi * j / 10 for j in range(1, 10)]] + [(u - w / 2, 4.2)]; f.plate('inner', A, 0, .04); f.box('curb', u - w / 2, u + w / 2, 0, 1.15, 0, .5); f.box('shutter', u - w / 2 + .05, u + w / 2 - .05, rnd.choice((1.2, 3.4, 4.0, 4.4)), 4.8, .05, .1); [f.box('wall2', u + s * (w / 2 + .32) - .14, u + s * (w / 2 + .32) + .14, 0, h, 0, .22) for s in (-1, 1)]
    P.GLOWS.append((f.p(1, 6.1, 1.6), f.p(W - 1, 6.1, 1.6), -f.n * .5 - V((0, 0, 1)), 60, WARM))
    f.box('wall2', 0, W, 6.3, 6.6, 0, .3); rows(f, W, 5.9, 1, 3.3, 8, late, 1.1, .6, 1.4, 1.3, each=2); g, W = faces(b, ax0, ay0, ax1, ay1)[0]; rows(g, W, 0, 2, 4.4, 9, late, 1.4, .8, 1.4, 1.3, each=2); g, W = faces(b, ax0, ay0, ax1, ay1)[1]; rows(g, W, 0, 2, 4.4, 4, late, 1.4, .8, 1.4, 1.3, each=2)
    for x, c in ((37.5, 'rust'), (52, 'sky'), (66.4, None)): lorry(At(b, x, 49.0, 0, 1), c, rnd.choice(CABS))
    cars(b, 11.0, 34.0, 8, rnd); cars(b, 11.0, 44.5, 8, rnd); ends(b, LX); solid(b, 'line', 0, .12, LX, .12, .12); fence(b, 0, LX, LY - .5); bed(b, 11, 53.5, 33, 58.5, rnd, 3); mast(At(b, 73.4, 46)); bed(b, 11, 5.5, 46, 9.5, rnd, 4)


def cars(b, x, y, n, rnd):
    for k in range(n + 1): solid(b, 'line', x + 2.6 * k, y, x + 2.6 * k, y + 5, .1)
    for k in range(n):
        if rnd.random() < .75: car(At(b, x + 2.6 * k + 1.3, y + 4.7, 0, 1), rnd.choice(('white', 'white', 'machine', 'black', 'steel', 'cabred', 'cabblue')))


def car(a, m):
    """a saloon, its nose at x = 0."""
    a.plate(m, [(x, -.88, z) for x, z in ((0, .3), (-.05, .72), (-1.15, .95), (-4.2, .98), (-4.4, .7), (-4.4, .3))], (0, 1.76, 0)); a.mesh('glass', [(-1.05, -.82, .94), (-1.05, .82, .94), (-4.0, .82, .97), (-4.0, -.82, .97), (-1.75, -.66, 1.43), (-1.75, .66, 1.43), (-3.3, .66, 1.45), (-3.3, -.66, 1.45)], [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]); a.box(m, (-3.32, -.68, 1.42), (-1.73, .68, 1.47)); P.wheels(a, -.85, .9, .31, .2); P.wheels(a, -3.5, .9, .31, .2)


def cfs(b, rnd):
    """the freight station: a white block six floors high, strip windows, a deep blank parapet for the name, lorries backed up to the docks."""
    late = random.Random(9); paving(b, 0, 0, LX, LY); x0, y0, x1, y1 = 9.5, 9.0, 70.5, 37.0; top = 29.0
    b.box('wall', (x0, y0, 0), (x1, y1, top)); b.box('whiteroof', (x0 + .5, y0 + .5, top - .9), (x1 - .5, y1 - .5, top - .5)); [b.box('wall', p, q) for p, q in (((x0 - .15, y0 - .15, top - 6.2), (x1 + .15, y0 + .5, top + .5)), ((x0 - .15, y1 - .5, top - 6.2), (x1 + .15, y1 + .15, top + .5)), ((x0 - .15, y0 + .5, top - 6.2), (x0 + .5, y1 - .5, top + .5)), ((x1 - .5, y0 + .5, top - 6.2), (x1 + .15, y1 - .5, top + .5)))]
    for k, (f, W) in enumerate(faces(b, x0, y0, x1, y1)):
        if k in (0, 2): rows(f, W, 6.0, 4, 4.2, 10, late, 1.5, 1.0, 2.0, 1.1, each=4); [f.box('wall2', u - .35, u + .35, 0, top - 6.2, 0, .2) for u in [2.0 - .55 + (W - 4 + 1.1) / 10 * j for j in range(11)]]
        else: rows(f, W, 6.0, 4, 4.2, 3, late, 1.5, 1.2, 3.0, 4.0, each=2)
        if k != 2: [f.box('shutter', u - 2, u + 2, 0, 4.6, 0, .06) for u in ((8, 23, 38, 53) if k == 0 else (7, 21))]
    for k, (f, W) in enumerate(faces(b, x0, y0, x1, y1)): P.SIGNS.append(('cfs' if k in (0, 2) else 'cfsend', f.p(W / 2, top - 2.85, .18), f.r, f.n)); P.GLOWS.append((f.p(2, top - 8.0, 4.2), f.p(W - 2, top - 8.0, 4.2), -f.n * .62 + V((0, 0, 1)), 62, WHITE)); P.GLOWS.append((f.p(2, 6.4 if k == 2 else 1.0, 5.2), f.p(W - 2, 6.4 if k == 2 else 1.0, 5.2), -f.n * .55 + V((0, 0, 1)), 40, COOL))
    f, W = faces(b, x0, y0, x1, y1)[2]; P.GLOWS.append((f.p(1, 5.5, 2.4), f.p(W - 1, 5.5, 2.4), V((0, 0, -1)), 130, WHITE)); b.box('tube', (x0 + 2, y1 + 2.2, 5.52), (x1 - 2, y1 + 2.5, 5.6))
    for j in range(10): u = 2.0 + (W - 2.9) / 10 * (j + .42); f.box('inner', u - 1.9, u + 1.9, 1.25, 5.2, -.02, .03); f.box('shutter', u - 1.9, u + 1.9, rnd.choice((4.4, 3.6, 4.6, 1.3)), 5.2, .03, .08)
    b.box('curb', (x0 + 1, y1, 0), (x1 - 1, y1 + 2.6, 1.25)); [b.box('dark', (x0 + 2 + 2.6 * k, y1 + 2.6, .3), (x0 + 2.5 + 2.6 * k, y1 + 2.8, 1.2)) for k in range(23)]; b.box('wall2', (x0 + .6, y1, 5.6), (x1 - .6, y1 + 4.4, 5.85)); [b.box('steel', (x0 + .6, y1 + 4.2, 5.85), (x1 - .6, y1 + 4.4, 6.2))]
    for x, y, w, d, h in ((x0 + 6, y0 + 7, 9, 10, 4.0), (x1 - 6, y0 + 7, 9, 10, 4.0)): C.hut(b, x, y, top - .5, w, d, h)
    C.roof(b, x0 + 13, y0 + 2, x1 - 13, y1 - 2, top - .5, 77, share=.55)
    for j, c in ((0, 'white'), (2, 'rust'), (3, None), (5, 'blue'), (6, 'green'), (9, 'grey')): u = x1 - (2.0 + (W - 2.9) / 10 * (j + .42)); lorry(At(b, u, y1 + 2.9 + 16.4, 0, 1), c, rnd.choice(CABS)) if c else chassis(At(b, u, y1 + 2.9 + 12.6, 0, 1), 0, 0, 'trailerblue')
    for j in range(11): u = x1 - (2.0 + (W - 2.9) / 10 * (j - .08)); solid(b, 'line', u, y1 + 2.8, u, y1 + 17.5, .12)
    ends(b, LX); solid(b, 'line', 0, .12, LX, .12, .12); fence(b, 0, LX, LY - .5); mast(At(b, 73.4, 46))


def park(b, rnd, x1=80.0):
    """where the lorries wait: two rows of bays back to back, tractors, trailers and a few trailers piled one on another."""
    half = x1 < 50; paving(b, 0, 0, x1, LY); b.box('asphalt', (1, 1, 0), (x1 - 1, LY - 1.2, .006)); x0 = CLEAR + 1; n = int((x1 - 2 * x0) / 4.05)
    for y, s in ((7.0, 1), (53.0, -1)):
        for k in range(n + 1): solid(b, 'line', x0 + 4.05 * k, y, x0 + 4.05 * k, y + s * 17.5, .12)
        for k in range(n):
            x, t, c = x0 + 4.05 * (k + .5), rnd.random(), rnd.choice(TRAILERS); nose, turn = y + s * 17.1, 1 if s > 0 else 3
            if t < .36: lorry(At(b, x, nose, 0, turn), rnd.choice(LADEN), rnd.choice(CABS))
            elif t < .54: a = At(b, x, nose, 0, turn); tractor(a, rnd.choice(CABS)); chassis(a, colour=c, legs=False)
            elif t < .74: chassis(At(b, x, nose - s * 4, 0, turn), 0, 0, c)
            elif t < .84: [chassis(At(b, x, nose - s * 4, 0, turn), 0, .95 * i, c) for i in range(3)]
            elif t < .93: tractor(At(b, x, nose, 0, turn), rnd.choice(CABS))
    if not half: mast(At(b, 40, 30))
    b.box('curb', (x0, 29.4, 0), (x1 - x0, 30.6, .18)); ends(b, x1); fence(b, 0, x1, LY - .5); solid(b, 'line', 0, .12, x1, .12, .12)


def lane_(b, rnd):
    """one lot of the road between: paving and a pair of lanes."""
    paving(b, 0, 0, 20, 20)


MODULES = {'quay': (quay, 80, 60), 'yard': (yard, 80, 60), 'yardb': (yardb, 80, 60), 'yardc': (yardc, 80, 60), 'empty': (empty, 80, 60), 'gate': (gate, 80, 60), 'office': (office, 80, 60), 'cfs': (cfs, 80, 60), 'park': (park, 80, 60),
           'quayhalf': (lambda b, r: quay(b, r, 40.0), 40, 60), 'yardhalf': (lambda b, r: yard(b, r, 40.0, ((1.0, .4, 14.0), (None, 0, 0)), lit=False), 40, 60), 'parkhalf': (lambda b, r: park(b, r, 40.0), 40, 60), 'lane': (lane_, 20, 20),
           'crane': (lambda b, r: crane(At(b), POSE), 0, 0), 'rtg': (lambda b, r: rtg(At(b, 0, 0), .35, 14.0), 0, 0), 'mast': (lambda b, r: mast(At(b)), 0, 0)}
SEED = {'quay': 1, 'yard': 21, 'yardb': 22, 'yardc': 23, 'empty': 31, 'gate': 41, 'office': 51, 'cfs': 61, 'park': 73, 'quayhalf': 3, 'yardhalf': 24, 'parkhalf': 74}
POSE = 'down'
GREY = {**{'c_' + n: g for n, g in zip(boxes, (.34, .40, .36, .26, .50, .52, .66, .30, .44, .48, .36))}, 'c_bar': .5, 'c_gap': .1, 'crane': .44, 'house': .72, 'houseback': .44, 'houseroof': .74, 'louvre': .3, 'machine': .26, 'stay': .32, 'rope': .1, 'wheel': .12, 'warn': .5, 'warnlamp': .3, 'rtg': .50, 'genset': .44, 'yellow': .62, 'black': .1, 'mast': .74, 'floodbox': .5, 'flood': .7, 'concrete': .50, 'concrete2': .46, 'joint': .40, 'asphalt': .34, 'line': .70, 'lineyellow': .64, 'curb': .56,
        'cope': .60, 'fender': .08, 'quayface': .40, 'rail': .14, 'iron': .12, 'wall': .72, 'wall2': .60, 'glass': .12, 'pane': .15, 'greenglass': .2, 'deck': .42, 'whiteroof': .74, 'steel': .55, 'white': .72, 'dark': .1, 'shutter': .36, 'fence': .5, 'inner': .08, 'cabred': .42, 'cabwhite': .70, 'cabblue': .34, 'cabgreen': .38, 'chassis': .14, 'trailerblue': .36, 'traileryellow': .56, 'trailerred': .32, 'tyre': .05, 'hub': .4, 'tank': .5, 'lampglass': .7, 'amber': .6, 'tube': .7, 'hatch': .36, 'mark': .7}
GREY.update({n: GREY[n.split('_')[0]] for n in DAY if n.split('_')[0] in ('pane', 'greenglass')})


def terminal(b):
    """a whole terminal of 16 x 12 lots, as the planner lays it out: four cranes, two rows of yard, the back row."""
    rnd = random.Random(8); plan = (('quay',) * 4, ('yard', 'yardb', 'yard', 'yardc'), ('yardc', 'yard', 'yardb', 'yard'), ('cfs', 'empty', 'gate', 'office'))
    class Moved:
        def __init__(self, x, y): self.a = At(b, x, y)
        def __getattr__(self, n): return getattr(self.a, n)
        def box(self, m, p, q): self.a.box(m, p, q)
    for j, row in enumerate(plan):
        for i, n in enumerate(row): shifted(b, 80 * i, 60 * j, MODULES[n][0], random.Random(SEED[n] + 100 * i + 7 * j))
    for i in range(4): crane(At(b, 40 + 80 * i, RAIL), 'down' if i != 3 else 'up', -14.0 - 11 * i, 30.0 - 3 * i, 'rust' if i == 1 else None)


def shifted(b, x, y, make, rnd):
    """what `make` builds, moved by x, y."""
    was = [len(q) for q in P.EXTRA]; t = Batch(); make(t, rnd); b.soft |= t.soft; o = V((x, y, 0)); masts, rtgs, cranes, signs, glows = (q[n:] for q, n in zip(P.EXTRA, was))
    for q, n, new in zip(P.EXTRA, was, ([p + o for p in masts], [(V(p) + o, d) for p, d in rtgs], [(V(p) + o, d) for p, d in cranes], [(g[0], V(g[1]) + o, *g[2:]) for g in signs], [(V(g[0]) + o, V(g[1]) + o, *g[2:]) for g in glows])): q[n:] = new
    for m, (vs, fs) in t.m.items(): b.mesh(m, [(p[0] + x, p[1] + y, p[2]) for p in vs], fs)


def build(look='grey', pose='port', name=None):
    import bpy
    global POSE
    name = name or NAME; POSE = pose if pose in ('up', 'down') else 'down'; K.reset_scene(40); coll = bpy.data.collections.new('Port'); bpy.context.scene.collection.children.link(coll); b = Batch(); C.LAMPS.clear(); Q.LAMPS.clear(); [q.clear() for q in P.EXTRA]
    terminal(b) if name == 'terminal' else MODULES[name][0](b, random.Random(SEED.get(name, 1)))
    B.GREY = GREY; M = B.materials({**parks.DAY, **C.MATS, **DAY}, look); obs = b.write(M, coll)
    if look != 'grey':
        import port_paint; P.CRANE = CRANE; port_paint.dress(M, obs, coll, look, P, name)
    return coll


CRANE = sys.argv[sys.argv.index('--crane') + 1] if '--crane' in sys.argv else 'red'                          # one colour to a port: red or navy
if '--crane' in sys.argv: del sys.argv[sys.argv.index('--crane'):sys.argv.index('--crane') + 2]
NAME = next((a for a in sys.argv[1:] if a in MODULES or a == 'terminal'), 'yard')
if __name__ == '__main__':
    sys.argv.remove(NAME) if NAME in sys.argv else None
    B.views = lambda *a: {}; stage = K.stage
    def lowered(*a): st = stage(*a); st.objects['Floor'].location.z = -2.4 if NAME in ('terminal', 'quay', 'quayhalf') else -.82; return st
    if NAME in ('crane', 'rtg', 'mast'): lowered = stage
    K.stage = lowered; W, D = (320, 240) if NAME == 'terminal' else (MODULES[NAME][1] or 40, MODULES[NAME][2] or 40); g = lambda x, y: (x * .612, y * .612, .5)
    if NAME == 'terminal': VIEWS = {**{f'g_{n}': (g(x, y), 430, (160, 105, 12), (2400, 1500)) for n, x, y in (('a', 1, -1), ('b', -1, -1), ('c', -1, 1), ('d', 1, 1))}, 'sea': ((.25, -.9, .35), 380, (160, 60, 30), (2400, 1300)), 'yard': ((.55, -.7, .5), 160, (120, 90, 10), (2000, 1400))}
    elif NAME == 'crane': VIEWS = {'g_a': (g(1, -1), 150, (0, -8, 46), (1500, 1500)), 'g_c': (g(-1, 1), 150, (0, -8, 46), (1500, 1500)), 'head': ((.5, .7, .45), 60, (0, 12, 50), (1700, 1300)), 'foot': ((.55, .75, .30), 42, (2, 12, 9), (1700, 1100))}
    elif NAME == 'rtg': VIEWS = {'g_a': (g(1, -1), 44, (0, 11.8, 12), (1300, 1300)), 'g_c': (g(-1, 1), 44, (0, 11.8, 12), (1300, 1300))}
    elif NAME == 'mast': VIEWS = {'g_a': (g(1, -1), 56, (0, 0, 20), (700, 1300))}
    else: VIEWS = {**{f'g_{n}': (g(x, y), (W + D) * .78, (W / 2, D / 2, 8), (1500, 1150)) for n, x, y in (('a', 1, -1), ('b', -1, -1), ('c', -1, 1), ('d', 1, 1))}, 'near': ((.6, .7, .42), 62, (W / 2, D / 2, 6), (1700, 1100))}
    B.REACH = 700; B.run(build, NAME, W, D, 50, VIEWS, HERE)
