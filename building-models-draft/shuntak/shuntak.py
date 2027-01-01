"""信德中心 Shun Tak Centre: the two towers, their podium and the car park between them (the piers are a model of their own).

python shuntak.py [--look grey] [--out DIR] [--only view,view] [--samples 40] [--scale 1] [--save]

True to scale, in metres. X runs west along the harbour front (left to right seen from the sea), Y inland, Z up from the
street; 0, 0 is the north-east corner of the east tower. How it was measured: README.md."""
import math
import os
import random
import sys

import bpy  # first: mathutils comes with it
from mathutils import Vector as V

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..', '..', 'vehicle-models-draft')
sys.path[:0] = [os.path.join(ROOT, d) for d in ('boats', 'jumbo', 'kit')]
import boat_kit as B
import vehicle_kit as K
import looks
from ship_kit import Batch, Face

B.REACH = 700                                               # (from above the camera stands at a quarter of it: clear of the roofs)
DECK = 18.5                                                 # the podium's roof, where the towers' red frames stand
FRAME, MID0, MID1, GLASS, TOP = 20.1, 68.9, 74.8, 120.2, 127.0   # above it: the frame's head, the belt at the middle, the last glass, the parapet
NARROW, WIDE = 39.1, 51.1                                  # a tower's two faces: 23 panes in three bays, 30 in five
EAST, WEST = (0, 0, NARROW, WIDE), (153.2, 10.3, WIDE, NARROW)   # x, y, across, deep: the same tower, turned a quarter
PX0, PX1, PY0, PY1 = -23.0, 213.6, -5.0, 60.0             # the podium
WING = 40.3, 150.0                                         # where its two closed fronts end; between them it stands back

DAY = {
    'pane': ((.085, .175, .27), .10), 'pane2': ((.12, .225, .33), .10), 'pane3': ((.055, .12, .195), .10), 'open': ((.02, .025, .03), .5), 'mull': ((.62, .66, .70), .45),
    'red': ((.48, .013, .024), .5), 'infill': ((.075, .08, .085), .7), 'dark': ((.03, .032, .036), .8), 'para': ((.50, .49, .46), .8), 'metal': ((.40, .42, .43), .42), 'seam': ((.30, .32, .34), .6),
    'white': ((.74, .74, .71), .7), 'deck': ((.36, .36, .34), .9), 'stone': ((.66, .61, .52), .8), 'smoke': ((.06, .08, .10), .15), 'louvre': ((.14, .145, .15), .6), 'street': ((.24, .24, .24), .95),
    'plant': ((.52, .53, .53), .7), 'board': ((.50, .03, .05), .5), 'board2': ((.03, .07, .30), .5), 'steel': ((.55, .57, .58), .4), 'green': ((.72, .74, .73), .6),
}
DAY.update({f'{n}_{k}': DAY[n] for n in ('pane', 'pane2', 'pane3') for k in looks.LIT})            # the panes of the rooms still at work after dark


def faces(box):
    """the four walls of a tower: a Face with 0, 0 at the foot of its left end, its length and its bays."""
    x, y, w, d = box; n = lambda q: 3 if q == NARROW else 5
    return [((x, y, DECK), (1, 0, 0), (0, -1, 0), w, n(w)), ((x + w, y, DECK), (0, 1, 0), (1, 0, 0), d, n(d)), ((x + w, y + d, DECK), (-1, 0, 0), (0, 1, 0), w, n(w)), ((x, y + d, DECK), (0, -1, 0), (-1, 0, 0), d, n(d))]


class Side(Face):
    """a wall of a tower. Every second one is a hair smaller, so that two walls' beams never share a plane at the corner."""
    def __init__(self, b, origin, right, out, odd):
        super().__init__(b, origin, right, out); self.e = .045 if odd else 0

    def box(self, mat, u0, u1, v0, v1, d0, d1):
        e = self.e; super().box(mat, u0 + e, u1 - e, v0 + e, v1 - e, d0 + e, d1 - e)


def truss(f, w, n, z0, z1, foot, head, out=.35, post=1.15):
    """a storey of the red frame: beams top and bottom, a post a bay, a brace in each end bay falling from the corner."""
    f.box('red', -out, w + out, z0, z0 + foot, -.9, out); f.box('red', -out, w + out, z1 - head, z1, -.9, out)
    at = bays(w, n)
    for u in at: f.box('red', u - post / 2, u + post / 2, z0 + .02, z1 - .02, -.88, out - .03)
    lo, hi = z0 + foot, z1 - head
    for a, c in ((at[0], at[1]), (at[-1], at[-2])):
        s = 1 if c > a else -1; u0, u1 = a + s * post / 2, c - s * post / 2; t = .8
        f.plate('red', [(u0, hi), (u0 + s * t * 1.5, hi), (u1, lo + t * .5), (u1, lo), (u1 - s * t * 1.5, lo), (u0, hi - t * .5)][::s], -.55, out - .12)


def bays(w, n):
    """the posts: the end bays are the wider ones."""
    e = .575
    if n == 3: k = (w - 2 * e) / 3; return [e, e + k, w - e - k, w - e]
    a, c = (w - 2 * e) * .235, (w - 2 * e) * .53 / 3
    return [e, e + a, e + a + c, e + a + 2 * c, w - e - a, w - e]


def curtain(b, f, w, z0, z1, cols, rows, rnd, late):
    """the glass wall: square panes, two rows a storey; some a shade off, here and there one open."""
    cu, cv = w / cols, (z1 - z0) / rows
    for j in range(rows):
        if j % 2 == 0: on = looks.floor(late, cols)
        for i in range(cols):
            r = rnd.random(); m = 'open' if (j % 2 == 0 and r < .022) else 'pane2' if r < .22 else 'pane3' if r < .36 else 'pane'
            b.poly(f'{m}_{on[i]}' if on[i] and m != 'open' else m, [f.p(u, v, 0) for u, v in ((i * cu, z0 + j * cv), ((i + 1) * cu, z0 + j * cv), ((i + 1) * cu, z0 + (j + 1) * cv), (i * cu, z0 + (j + 1) * cv))])
    for i in range(cols + 1): f.box('mull', i * cu - .07, i * cu + .07, z0, z1, 0, .13)
    for j in range(rows + 1): f.box('mull', 0, w, z0 + j * cv - (.09 if j % 2 == 0 else .06), z0 + j * cv + (.09 if j % 2 == 0 else .06), 0, .10)


def tower(b, box, seed):
    x, y, w, d = box; rnd = random.Random(seed); late = random.Random(seed + 50)
    b.box('dark', (x + 1.6, y + 1.6, 0), (x + w - 1.6, y + d - 1.6, DECK + TOP - 2.2))                       # the core behind everything open
    for i, (o, right, out, L, n) in enumerate(faces(box)):
        f = Side(b, o, right, out, i % 2); cols = 23 if L == NARROW else 30; at = bays(L, n)
        # the red frame: the braced storey, one closed with panels, three of open car decks
        beams = (20.1, 13.5, 9.7, 6.3, 2.1)
        truss(f, L, n, beams[1] - 1.0, FRAME, 1.0, 1.2)
        for u in at: f.box('red', u - .6, u + .6, -DECK, 13.0, -.9, .32)
        for z in beams[2:]: f.box('red', -.35, L + .35, z - 1.0, z + .1, -.9, .35)
        f.box('red', -.35, L + .35, -.2, .5, -.9, .35)
        f.box('infill', .4, L - .4, beams[2] + .1, beams[1] - 1.0, -.7, -.35)
        for z in (beams[3] + .1, beams[4] + .1, .5, beams[1]): f.box('para', .4, L - .4, z, z + .95, -1.3, -.95)
        # the two heights of glass, the belts between and above
        curtain(b, f, L, FRAME, MID0, cols, 30, rnd, late); curtain(b, f, L, MID1, GLASS, cols, 28, rnd, late)
        for z0, z1 in ((FRAME, MID0), (MID1, GLASS)):                       # the corner strip: white on the east tower, red on the west
            for u in (-.06, L - .30): Face(b, o, right, out).box('white' if box is EAST else 'red', u, u + .36, z0 + .01, z1 - .01, .01, .17 + .02 * (i % 2))
        truss(f, L, n, MID0, MID1, 1.25, 1.2, .55)
        f.box('louvre', at[1], at[-2], MID0 + 1.2, MID1 - 1.1, -1.0, -.6); f.box('para', .4, L - .4, MID0 + 1.2, MID0 + 2.1, -1.5, -1.1)
        truss(f, L, n, GLASS, TOP, 2.2, .9, .45); f.box('red', -.75, L + .75, GLASS, GLASS + 1.9, -.9, .75)
        f.box('louvre', .5, L - .5, GLASS + 2.0, TOP - .8, -1.25, -.9)
    z = DECK + TOP
    b.box('deck', (x + .6, y + .6, z - 1.6), (x + w - .6, y + d - .6, z - 1.1))
    for o, right, out, L, n in faces(box): Face(b, o, right, out).box('steel', 1.2, L - 1.2, TOP, TOP + .18, -1.5, -1.3)
    return z - 1.1


def roofs(b, ze, zw):
    """the plant rooms, and the boards whose lettering is still to be settled."""
    x, y, w, d = EAST; cx, cy = x + w / 2, y + d / 2
    b.box('plant', (cx - 9, cy - 9, ze), (cx + 9, cy + 9, ze + 5.2)); b.box('deck', (cx - 9.3, cy - 9.3, ze + 5.2), (cx + 9.3, cy + 9.3, ze + 5.5))
    for s in (-1, 1): b.box('plant', (cx - 3, cy + s * 15 - 2.4, ze), (cx + 3, cy + s * 15 + 2.4, ze + 2.4))
    b.tube('steel', [(cx + 4, cy, ze + 5.5), (cx + 4, cy, ze + 17.5)], [.16, .05], 6)
    x, y, w, d = WEST; cx, cy = x + w / 2, y + d / 2
    b.box('white', (cx - 12.6, cy - 6.6, zw), (cx + 12.6, cy + 6.6, zw + 4.8)); b.box('board', (cx - 13.4, cy - 7.3, zw + 4.8), (cx + 13.4, cy + 7.3, zw + 12.6))
    b.box('deck', (cx - 13.0, cy - 6.9, zw + 12.6), (cx + 13.0, cy + 6.9, zw + 12.75)); b.tube('steel', [(cx, cy, zw + 12.7), (cx, cy, zw + 19)], [.14, .05], 6)
    for s in (-1, 1):
        for k in range(3): b.box('plant', (cx + s * 18.5 - 2.2, cy - 9 + 7 * k, zw), (cx + s * 18.5 + 2.2, cy - 4.6 + 7 * k, zw + 2.2))


def port(f, u, v, r, mat='smoke', rim='seam'):
    """a round window with its cross bars."""
    ring = [(u + r * math.cos(t), v + r * math.sin(t)) for t in (2 * math.pi * k / 32 for k in range(32))]
    f.b.poly(mat, [f.p(*p, .06) for p in ring])
    f.rod(rim, ring + ring[:2], .16, .1, 4)
    if r > 2: f.box('metal', u - .28, u + .28, v - r, v + r, .05, .2); f.box('metal', u - r + .1, u + r - .1, v - .09, v + .09, .07, .16)


def panels(f, u0, u1, z0, z1, mat='metal', step=3.0):
    """a wall of sheet metal with its upright seams."""
    f.box(mat, u0, u1, z0, z1, -.5, 0); n = max(1, round((u1 - u0) / step))
    for k in range(1, n): u = u0 + (u1 - u0) * k / n; f.box('seam', u - .05, u + .05, z0 + .5, z1 - .9, 0, .03)
    f.box('white', u0 - .05, u1 + .05, z1 - .85, z1 + .02, -.56, .25); f.box('white', u0 - .05, u1 + .05, z0 - .02, z0 + .45, -.56, .15)


def ribbon(f, u0, u1, z0, z1, z2, posts=6.5, d=-.6):
    """a storey of the shops: louvred to the sill, smoked glass above, white columns in front."""
    f.box('louvre', u0, u1, z0, z1, d - .4, d); f.box('white', u0, u1, z1 - .12, z1 + .22, d, d + .25); f.box('smoke', u0, u1, z1 + .2, z2, d - .5, d - .1)
    n = max(1, round((u1 - u0) / 2.2))
    for k in range(1, n): u = u0 + (u1 - u0) * k / n; f.box('mull', u - .05, u + .05, z1 + .2, z2, d - .1, d)
    for k in range(int((u1 - u0) / 9) + 1): f.rod('white', [(min(u0 + .6 + 9 * k, u1 - .6), z0), (min(u0 + .6 + 9 * k, u1 - .6), z2)], .52, .1, 12)


def podium(b):
    lo, slab = 7.8, 1.3
    b.box('dark', (PX0 + 1.4, PY0 + 1.8, lo), (WING[0] - 1, PY1 - 1.6, DECK - 1)); b.box('dark', (WING[1] + 1, PY0 + 1.8, lo), (PX1 - 1.6, PY1 - 1.6, DECK - 1)); b.box('dark', (WING[0] - 2, 9.2, lo), (WING[1] + 2, PY1 - 1.6, DECK - 1))
    for x0, x1, y0 in ((PX0, WING[0], PY0), (WING[0], WING[1], 8.0), (WING[1], PX1, PY0)):
        b.box('deck', (x0 + .3, y0 + .3, DECK - 1.2), (x1 - .3, PY1 - .3, DECK - .6)); b.box('para', (x0 + .04, y0 + .04, lo - slab), (x1 - .04, PY1 - .04, lo + .05))
    N = lambda y: Face(b, (0, y, 0), (1, 0, 0), (0, -1, 0))
    f = N(PY0); panels(f, PX0, WING[0], lo, DECK); panels(f, WING[1], PX1, lo, DECK)
    for x in (5.5, 30.0, 160.0, 196.6): port(f, x, 13.3, 3.2)
    f = N(8.0); f.box('metal', WING[0], WING[1], DECK - 2.4, DECK, -.5, .1); ribbon(f, WING[0] + .3, WING[1] - .3, lo, 11.6, DECK - 2.4); f.box('white', WING[0], WING[1], lo - .5, lo + .3, -.5, .3)
    for x, s in ((WING[0], 1), (WING[1], -1)): panels(Face(b, (x + .05 * s, 0, 0), (0, s, 0), (s, 0, 0)), *((PY0 + .05, 8.0) if s > 0 else (-8.0, -PY0 - .05)), lo, DECK)
    # the east end: the same sheet metal, a strip of glass; the west end is the front door to the road
    f = Face(b, (PX0 - .05, 0, 0), (0, -1, 0), (-1, 0, 0)); panels(f, -14, -PY0, lo, DECK); ribbon(f, -PY1 + .5, -14, lo, 11.6, DECK - 2.4); f.box('metal', -PY1, -14, DECK - 2.4, DECK, -.5, .1); f.box('white', -PY1, -PY0, lo - .5, lo + .3, -.5, .25)
    f = Face(b, (PX1 + .05, 0, 0), (0, 1, 0), (1, 0, 0)); f.box('metal', PY0 + .04, PY1 - .04, DECK - 2.42, DECK - .01, -.6, .15); f.box('white', PY0 - .04, PY1 + .04, DECK - .5, DECK + .05, -.66, .3); f.box('metal', PY0 + .04, PY1 - .04, lo - 1.45, lo + .48, -.57, .15)
    for u0, u1 in ((PY0 + .4, 11.6), (11.6, 28.2), (42.2, PY1 - .4)): ribbon(f, u0, u1, lo + .5, 12.2, DECK - 2.4)
    # the stone wall with the name, its corners cut back, four portholes and the stepped head above the roof
    out = [(28.8, -.5), (30.6, .9), (40.0, .9), (41.8, -.5)]
    for (u0, d0), (u1, d1) in zip(out, out[1:]): b.poly('stone', [f.p(u0, 0, d0), f.p(u1, 0, d1), f.p(u1, DECK - 2.0, d1), f.p(u0, DECK - 2.0, d0)])
    for z in range(1, 10): f.box('seam', 30.6, 40.0, z * 1.8 - .03, z * 1.8 + .03, .9, .93)
    g = Face(b, (PX1 + .9, 0, 0), (0, 1, 0), (1, 0, 0))
    for u in (32.6, 38.0):
        for v in (9.6, 15.0): port(g, u, v, .62)
        port(g, u, 4.4, .62)
    f.plate('stone', [(29.4, DECK), (41.4, DECK), (41.4, DECK + 5.6), (39.0, DECK + 5.6), (33.6, DECK + 2.2), (29.4, DECK + 2.2)], -1.6, .2); port(Face(b, (PX1 + .2, 0, 0), (0, 1, 0), (1, 0, 0)), 39.2, DECK + 3.2, .6)
    # the south side, along the road
    f = Face(b, (0, PY1, 0), (-1, 0, 0), (0, 1, 0)); f.box('metal', -PX1, -PX0, DECK - 2.4, DECK, -.6, .15); f.box('white', -PX1, -PX0, DECK - .5, DECK + .03, -.66, .3); f.box('metal', -PX1 + .05, -PX0 - .05, lo - 1.45, lo + .47, -.57, .15)
    for k in range(12): u = -PX1 + .4 + k * (PX1 - PX0 - .8) / 12; ribbon(f, u, u + (PX1 - PX0 - .8) / 12, lo + .5, 12.2, DECK - 2.4)
    # the parapet round the roof, and the ground floor: columns, walls set back, the long signs over the way in
    for x0, x1, y in ((PX0, WING[0], PY0), (WING[1], PX1, PY0), (WING[0], WING[1], 8.0), (PX0, PX1, PY1)): b.tube('steel', [(x0 + .4, y + (.4 if y < 50 else -.4), DECK + .9), (x1 - .4, y + (.4 if y < 50 else -.4), DECK + .9)], .05, 4)
    b.box('street', (PX0, PY0, 0), (PX1, PY1, .15)); b.box('dark', (PX0 + 8, 5, .15), (PX1 - 9, PY1 - 6, lo - slab)); 
    for k in range(13): x = 42 + 8.4 * k; b.box('para', (x, 10.6, .15), (x + 5.2, 12, lo - slab - .02)); b.box('louvre', (x + 5.2, 11.2, .15), (x + 8.4, 11.6, lo - slab - .02))
    for k in range(31):
        x = PX0 + 1.3 + (PX1 - PX0 - 2.6) * k / 30
        if not WING[0] < x < WING[1]: b.tube('white', [(x, PY0 + 1.2, 0), (x, PY0 + 1.2, lo - slab)], .55, 12)
        else: b.tube('white', [(x, 9.2, 0), (x, 9.2, lo - slab)], .55, 12)
        b.tube('white', [(x, PY1 - 1.2, 0), (x, PY1 - 1.2, lo - slab)], .55, 12)
    for k in range(9):
        y = PY0 + 1.2 + (PY1 - PY0 - 2.4) * k / 8
        for x in (PX0 + 1.2, PX1 - 1.2): b.tube('white', [(x, y, 0), (x, y, lo - slab)], .55, 12)
    f = Face(b, (PX1 + .1, 0, 0), (0, 1, 0), (1, 0, 0)); f.box('white', PY0 + 1, 28.0, 4.9, 6.5, -.2, .25); f.box('green', 13.0, 27.6, 3.4, 4.7, -.5, -.1)


def carpark(b):
    """the decks between the towers, each a step back from the one below, and the ramp's long white wall on top."""
    x0, x1 = EAST[2] + .8, WEST[0] - .8; y1 = PY1 - 2
    b.box('dark', (x0 + .05, 24, DECK - .6), (x1 - .05, y1 - 1, DECK + 7.15))
    for k, (y, a, c) in enumerate(((17.0, 0, 0), (18.8, 2, 0), (20.6, 2, 9))):
        z = DECK + .2 + 3.5 * k
        b.box('deck', (x0 + a, y, z - .5), (x1 - c, y1, z)); b.box('white', (x0 + a - .03, y - .15, z - .7), (x1 - c + .03, y + .12, z + 1.15))
        b.box('white', (x0 + a - .03, y1 - .12, z - .7), (x1 - c + .03, y1 + .15, z + 1.15))
        for i in range(13): x = x0 + 4 + i * (x1 - x0 - 8) / 12; b.box('para', (x - .4, y + 1.6, z), (x + .4, y + 2.4, z + 3.0)); b.box('para', (x - .4, y1 - 2.4, z), (x + .4, y1 - 1.6, z + 3.0))
    z = DECK + 7.2
    b.plate('white', [(x0 + 7, 23.4, z), (x1 - 14, 23.4, z), (x1 - 14, 23.4, z + 4.9), (x0 + 19, 23.4, z + 4.9), (x0 + 7, 23.4, z + 2.0)], (0, .4, 0))
    b.box('para', (x0 + 19, 23.8, z), (x1 - 14, y1 - 6, z + 4.3)); b.box('deck', (x0 + 19, 23.8, z + 4.3), (x1 - 14, y1 - 6, z + 4.45)); b.box('white', (x0 + 18.95, y1 - 6.4, z), (x1 - 13.95, y1 - 5.9, z + 4.9))
    for s in range(24): x = x0 + 20 + s * (x1 - x0 - 35) / 23; b.tube('steel', [(x, 24.0, z + 4.8), (x, 24.0, z + 6.3)], .05, 4)
    b.tube('steel', [(x0 + 20, 24.0, z + 6.3), (x1 - 15, 24.0, z + 6.3)], .06, 4)


LOT = -24.7, -12.5, 215.3, 67.5                             # the twelve by four tiles it stands on in the game


def town(b, ze, zw):
    """the plant on its roofs and the pavement round it."""
    import city as C
    rnd = random.Random(21); x, y, w, d = EAST; cx, cy = x + w / 2, y + d / 2
    C.roof(b, x + 2.2, y + 2.2, x + w - 2.2, y + d - 2.2, ze + .02, 5, [(cx - 9.3, cy - 9.3, cx + 9.3, cy + 9.3), (cx - 3, cy - 17.4, cx + 3, cy - 12.6), (cx - 3, cy + 12.6, cx + 3, cy + 17.4)], 1.5)
    C.chiller(b, cx - 4, cy - 3, ze + 5.5, 7.5, 2.6); C.chiller(b, cx - 4, cy + 2, ze + 5.5, 7.5, 2.6); C.tank(b, cx + 5.5, cy + 5, ze + 5.5); C.hut(b, cx + 6, cy - 5.5, ze + 5.5, 4, 4, 2.6)
    x, y, w, d = WEST; cx, cy = x + w / 2, y + d / 2
    C.roof(b, x + 2.2, y + 2.2, x + w - 2.2, y + d - 2.2, zw + .02, 9, [(cx - 13.4, cy - 7.5, cx + 13.4, cy + 7.5), *((cx + s * 18.5 - 2.4, cy - 9.2, cx + s * 18.5 + 2.4, cy + 9.6) for s in (-1, 1))], 1.4)
    # the podium's roof round the towers, and the long roof over the car park
    a, e = EAST, WEST; z = DECK - .58
    for k, (x0, x1, t) in enumerate(((PX0, WING[0] + 2, a), (WING[1] - 2, PX1, e))):
        C.roof(b, x0 + 1, PY0 + 1, x1 - 1, PY1 - 1, z, 31 + k, [(t[0] - 1.5, t[1] - 1.5, t[0] + t[2] + 1.5, t[1] + t[3] + 1.5), *([(PX1 - 4, 27, PX1, 44)] if k else [])], .7)
    C.roof(b, EAST[2] + 21, 25, WEST[0] - 16, PY1 - 9, DECK + 11.67, 44, (), .55)
    # the lot: paving, beds and trees along both roads and in the forecourt, railings at the kerb, lamps
    X0, Y0, X1, Y1 = LOT; C.lot(b, X0, Y0, X1, Y1, -.02)
    for k in range(13):
        u = X0 + 9 + (X1 - X0 - 18) * k / 12
        if k % 3 != 1: C.bed(b, u - 4.5, Y1 - 4.6, u + 4.5, Y1 - 2.2, 0, rnd, 2); C.fence(b, (u - 6, Y1 - 1.1), (u + 6, Y1 - 1.1), 0)
        else: C.light(b, u, Y1 - 2, 0, (0, -1)); b.box('bin', (u + 2, Y1 - 3, 0), (u + 2.8, Y1 - 2.2, 1.1)); b.tube('hydrant', [(u - 2, Y1 - 2, 0), (u - 2, Y1 - 2, .9)], [.3, .2], 8)
        if u < WING[0] + 2 or u > WING[1] - 2:
            if k % 2: C.bed(b, u - 5, Y0 + 2, u + 5, Y0 + 4.4, 0, rnd, 2)
            else: C.light(b, u, Y0 + 2, 0, (0, 1))
    for u in (50, 72, 95, 118, 140): C.bed(b, u - 7, -4.5, u + 7, -.5, 0, rnd, 3); C.fence(b, (u - 9, Y0 + 1.2), (u + 7, Y0 + 1.2), 0)
    for u in (61, 83.5, 106.5, 129): C.light(b, u, -7, 0, (0, 1)); C.light(b, u, 4, 0, (0, -1)); C.bed(b, u - 2, -3.6, u + 2, -1.2, 0, rnd, 0)


def build(look='grey', pose='port'):
    import city
    K.reset_scene(40); coll = bpy.data.collections.new('Shun Tak Centre'); bpy.context.scene.collection.children.link(coll); b = Batch()
    podium(b); carpark(b); tops = tower(b, EAST, 3), tower(b, WEST, 8); roofs(b, *tops); town(b, *tops)
    B.GREY = {**{n + k: g for n, g in (('pane', .20), ('pane2', .25), ('pane3', .16)) for k in ('', *('_' + q for q in looks.LIT))}, 'open': .03, 'smoke': .10}
    M = B.materials({**DAY, **city.MATS}, look); obs = b.write(M, coll)
    if look != 'grey': looks.dress(M, obs, coll, look, sys.modules[__name__])
    return coll


PAGE = dict(title='信德中心　線稿', note='量度自相片；南面同屋頂係估計', box=(-27, 219, -9, 64, -3, 166), names={'north': '北面（向海）', 'west': '西面（正門）', 'top': '俯視（下邊係海）', 'south': '南面（干諾道）', 'east': '東面'}, dims=(
    ('north', (PX0, 0, -1.5), (PX1, 0, -1.5), '平台全長 237 米', 0, 22), ('north', (0, 0, 163.5), (39.1, 0, 163.5), '39 米', -40, -22), ('north', (153.2, 0, 163.5), (204.3, 0, 163.5), '51 米', -40, -22),
    ('north', (121, 0, 0), (121, 0, DECK + TOP), '塔頂 145.5 米', -125, 0), ('north', (217, 0, 0), (217, 0, DECK), '18.5', 2, -112), ('west', (0, PY0, -1.5), (0, PY1, -1.5), '深 65 米', 0, 22),
    ('west', (0, 10.3, 163.5), (0, 49.4, 163.5), '39 米', -60, -22), ('top', (39.1, 30, 0), (153.2, 30, 0), '兩座塔相距 114 米', 0, -24), ('top', (PX0 - 2, PY0, 0), (PX0 - 2, PY1, 0), '65', -26, 0)))
C = ((PX0 + PX1) / 2, 27, 80)
VIEWS = {
    'north': ((0, -1, 0), 262, C, (2400, 1760)), 'south': ((0, 1, 0), 262, C, (2400, 1760)), 'west': ((1, 0, 0), 178, C, (1100, 1100)), 'east': ((-1, 0, 0), 178, C, (1100, 1100)), 'top': ((0, 0, 1), 262, C, (2400, 800)),
    **{f'a_{n}': ((x * .62, y * .74, .46), 276, (95, 27, 70), (1700, 1440)) for n, x, y in (('nw', 1, -1), ('ne', -1, -1), ('sw', 1, 1), ('se', -1, 1))},
    'near': ((.80, -.52, .20), 95, (190, 20, 30), (1700, 1200)), 'sign': ((.7, -.7, .35), 62, (178.75, 29.85, 148), (1700, 1000)), 'door': ((.95, .25, .16), 62, (PX1, 30, 20), (1700, 1100)),
}

if __name__ == '__main__':
    B.views = lambda *a: {}; looks.ground()
    B.run(build, 'shuntak', 237, 65, 152, VIEWS, HERE)
