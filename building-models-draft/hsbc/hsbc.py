"""滙豐總行大廈 (1 Queen's Road Central, 1985): floors hung from trusses between eight masts, three bays deep, each bay its own height.

python hsbc.py [--look grey|day|night] [--out DIR] [--only view,view] [--samples 40] [--scale 1] [--save]

True to scale, in metres, on a lot of 80 x 80 (four tiles). Z up from the pavement, the front (the square and the harbour)
faces -Y, X to the reader's right as seen from there. How it was measured: README.md."""
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', 'shuntak'), os.path.join(HERE, '..', 'harbourcity'), os.path.join(HERE, '..', 'bankofchina')]
import ferry as F
import city as C
import looks
import paint
import boat_kit as B
import boat_look as Y
import vehicle_kit as K
from mathutils import Vector as V
from ship_kit import Batch, Face

LEN = 80.0; CX = CY = 40.0
FL = 3.9                                                    # a storey
T = (32.0, 67.1, 98.3, 125.6, 149.0)                        # the trusses' lower chords; each truss is two storeys high
TR = 7.8
MAST, MX, MY = 19.15, 2.4, 2.55                             # the masts' middles from the building's, and their columns' from theirs
TIP = 32.2                                                  # the ends of the trusses
ROW = tuple(CY + 16.2 * k for k in (-1.5, -.5, .5, 1.5))    # the four rows of masts, front to back
TOP = (T[3], T[4], T[4], T[2])                              # the last truss of each row
BAY = (T[3], T[4], T[2])                                    # the roof of each bay
LOW = 5.0                                                   # the underside of the lowest hung glass: the plaza runs on beneath
RING = (58.0, CY, 9.0, 10.5, 164.5, 169.0)                  # the helicopter deck: its middle, half its straight length, its radius, its band

WHITE = ((.66, .68, .70), .42)
DAY = {'neon': WHITE, 'mast': WHITE, 'column': WHITE, 'core': ((.030, .038, .045), .2), 'ringlight': ((.36, .35, .34), .5), 'white': ((.62, .64, .66), .45), 'panel': ((.50, .525, .555), .5), 'panel2': ((.45, .475, .505), .5), 'seam': ((.22, .23, .24), .8), 'glass': ((.055, .085, .12), .12), 'glass2': ((.075, .11, .15), .14), 'glass3': ((.11, .16, .19), .18),
       'mull': ((.30, .32, .34), .4), 'ledge': ((.46, .48, .50), .5), 'smoke': ((.030, .038, .045), .2), 'stairglass': ((.13, .21, .22), .12), 'flight': ((.66, .70, .70), .5), 'rib': ((.50, .49, .47), .55), 'steel': ((.34, .35, .36), .45),
       'deck': ((.33, .33, .32), .85), 'stone': ((.44, .43, .41), .7), 'granite2': ((.20, .20, .21), .6), 'bronze': ((.16, .075, .035), .35), 'flower': ((.55, .07, .05), .8), 'shop': ((.05, .085, .09), .15), 'lawn': ((.085, .17, .04), .95), 'mark': ((.72, .72, .70), .7), 'step': ((.50, .49, .47), .75)}
DAY.update({f'{n}_{k}': DAY[n] for n in ('glass', 'glass2', 'glass3', 'shop') for k in looks.LIT})


def span(a, c, step):
    n = max(1, round((c - a) / step)); return [a + (c - a) * k / n for k in range(n + 1)]


def glazing(b, x0, x1, y, s, z0, z1, rnd, late, pw=1.2, ledge=True):
    """hung office floors: glass from edge to edge, bars, and a sunshade at every floor. s: which way it looks along y."""
    xs = span(x0, x1, pw); n = max(1, round((z1 - z0) / FL)); h = (z1 - z0) / n; quad = lambda m, a, c, lo, hi, d: b.poly(m, [(u, y + s * d, v) for u, v in ((a, lo), (c, lo), (c, hi), (a, hi))][::1 if s < 0 else -1])
    for j in range(n):
        lo = z0 + h * j; on = looks.floor(late, (len(xs) + 2) // 3 + 1)
        for k in range(0, len(xs) - 1, 3):
            m = rnd.choice(('glass', 'glass', 'glass2', 'glass', 'glass3')); quad(f'{m}_{on[k // 3]}' if on[k // 3] else m, xs[k], xs[min(k + 3, len(xs) - 1)], lo, lo + h, 0)
        b.box('ledge', (x0, min(y, y + s * (1.0 if ledge else .25)), lo + h - .30), (x1, max(y, y + s * (1.0 if ledge else .25)), lo + h - .12)); quad('mull', x0, x1, lo + h - .55, lo + h - .30, .06)
        if ledge: b.box('mull', (x0, y + s * .96 - .03, lo + h - .12), (x1, y + s * .96 + .03, lo + h + .25))
    for u in xs: b.box('mull', (u - .06, min(y, y + s * .16), z0), (u + .06, max(y, y + s * .16), z1))


def mast(b, x, y, top):
    """four columns tied at every floor by haunched beams."""
    cs = [(x + i * MX, y + j * MY) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; n = int(top / FL)
    for cx, cy in cs: b.tube('column', [(cx, cy, 0), (cx, cy, top * .5), (cx, cy, top)], [.72, .62, .50], 12)
    for k in range(1, n + 1):
        z = top - FL * (n - k) - .2
        for q in range(4):
            a, c = V((*cs[q], 0)), V((*cs[(q + 1) % 4], 0)); r = c - a; pts = [(t, .0) for t in (0, 1)] + [(1 - t, -.55 - 1.0 * abs(2 * t - 1) ** 2.2) for t in (0, .12, .25, .5, .75, .88, 1)]; out = V((r.y, -r.x, 0)).normalized()
            b.plate('mast', [a + r * t + V((0, 0, z + v)) - out * .25 for t, v in pts][::-1], out * .5)
    b.box('core', (x - MX + .3, y - MY + .9, LOW), (x + MX - .3, y + MY - .9, top - TR))


def truss(b, y, z, thin=1.0):
    """hung from the tops of its two storeys: chords at the floor, ties sloping down to the middle and to both ends."""
    up = z + TR - .6
    for s in (-1, 1):
        m = CX + s * MAST; b.tube('neon', [(m - s * MX, y, up), (CX, y, z)], .58 * thin, 8); b.tube('neon', [(m + s * MX, y, up), (CX + s * TIP, y, z)], .52 * thin, 8)
        b.box('white', (CX + s * TIP - .55, y - .35, z - 1.1), (CX + s * TIP + .55, y + .35, z + .9))
    b.tube('neon', [(CX - TIP, y, z - .1), (CX + TIP, y, z - .1)], .46 * thin, 8); b.plate('neon', [(CX - 2.6, y - .36, z + 1.0), (CX + 2.6, y - .36, z + 1.0), (CX, y - .36, z - 1.2)][::-1], (0, .72, 0))


def hangers(b, y, lo, hi):
    b.tube('column', [(CX, y, lo), (CX, y, hi)], .30, 8)
    for x in (CX - TIP, CX + TIP): b.tube('white', [(x, y, lo if lo < 9 else lo - TR), (x, y, hi)], .26, 8)


def face(b, r, s, levels, first, rnd, late):
    """one outer side of a row of masts. levels: which trusses carry what shows there; first: where the lowest glass begins."""
    y = ROW[r] + s * MY; g = y - s * 1.5; lo = first
    for k in levels:
        z = T[k]; glazing(b, CX - MAST + MX + .6, CX + MAST - MX - .6, g, s, lo, z - .4, rnd, late); hangers(b, y + s * .1, lo - .6, z)
        for q in (-1, 1): a, c = sorted((CX + q * (MAST + MX + .7), CX + q * 24.8)); glazing(b, a, c, g - s * .3, s, lo, z - .4, rnd, late, .8, False)
        truss(b, y, z)
        if z < TOP[r] - 1:                                                                            # a double-height terrace behind the truss: floor, glass set back, the belly of what hangs above
            b.box('deck', (CX - TIP + .6, min(g - s * 5, g + s * .9), z - .4), (CX + TIP - .6, max(g - s * 5, g + s * .9), z)); glazing(b, CX - 24, CX + 24, g - s * 5, s, z, z + TR - .6, rnd, late, 1.6, False)
            b.box('panel2', (CX - 16.1, min(g - s * 5, g + s * .6), z + TR - 1.1), (CX + 16.1, max(g - s * 5, g + s * .6), z + TR - .6)); lo = z + TR - .6


def module(b, x0, y0, x1, y1, z0, z1, mat='panel'):
    """a service tower: smooth panels, a storey high."""
    b.box(mat, (x0, y0, z0), (x1, y1, z1))
    for z in span(z0, z1, FL)[1:-1]:
        for a, c in (((x0 - .03, y0 - .03), (x1 + .03, y0)), ((x0 - .03, y1), (x1 + .03, y1 + .03)), ((x0 - .03, y0), (x0, y1)), ((x1, y0), (x1 + .03, y1))): b.box('seam', (*a, z - .05), (*c, z + .05))
    for x in span(x0, x1, 3.2)[1:-1]: b.box('seam', (x - .04, y0 - .03, z0), (x + .04, y0, z1)); b.box('seam', (x - .04, y1, z0), (x + .04, y1 + .03, z1))
    for y in span(y0, y1, 3.2)[1:-1]: b.box('seam', (x0 - .03, y - .04, z0), (x0, y + .04, z1)); b.box('seam', (x1, y - .04, z0), (x1 + .03, y + .04, z1))


def stair(b, x0, y0, x1, y1, z0, z1, out):
    """a glazed escape stair: the flights show zigzag through the glass, on its outer face and its ends."""
    b.box('stairglass', (x0, y0, z0), (x1, y1, z1)); n = round((z1 - z0) / FL); h = (z1 - z0) / n; X = x1 if out > 0 else x0
    for x in (x0, x1):
        for y in (y0, y1): b.box('white', (x - .14, y - .14, z0), (x + .14, y + .14, z1 + .3))
    for k in range(n + 1): z = z0 + h * k; b.box('mull', (x0 - .1, y0 - .1, z - .10), (x1 + .1, y1 + .1, z + .10))
    for k in range(n):
        z = z0 + h * k; a, c = (y0 + .3, y1 - .3) if k % 2 else (y1 - .3, y0 + .3); b.tube('flight', [(X + out * .06, a, z + .2), (X + out * .06, c, z + h - .2)], .17, 4); u, w = (x0 + .3, x1 - .3) if k % 2 else (x1 - .3, x0 + .3)
        for y, s in ((y0, -1), (y1, 1)): b.tube('flight', [(u, y + s * .06, z + .2), (w, y + s * .06, z + h - .2)], .17, 4)


def slot(b, x, s, y0, y1, z0, z1, rnd, late):
    """the glazed recess between service towers, on an end wall looking along x."""
    n = round((z1 - z0) / FL); h = (z1 - z0) / n
    for k in range(n):
        m = rnd.choice(('glass', 'glass2', 'glass')); on = late.random(); m += '_warm' if on < .12 else '_cool' if on < .25 else ''; z = z0 + h * k
        b.poly(m, [(x, a, v) for a, v in ((y0, z), (y1, z), (y1, z + h), (y0, z + h))][::1 if s > 0 else -1]); b.box('ledge', (min(x, x + s * .5), y0, z - .12), (max(x, x + s * .5), y1, z + .12))


def ends(b, rnd, late):
    """the two end walls: in each bay a service tower and a glazed stair, hung outside the masts (the east one follows the photographs; the west is partly estimated)."""
    west = lambda x: CX + x; east = lambda x: CX - x
    for k in range(3):
        r, top = ROW[k], BAY[k]; f = r - MY + (1.0 if k == 0 else 3.2); e = ROW[k + 1] + (MY - .8 if k == 2 else 1.6)
        slot(b, east(27.5), -1, f + 1, e - 1, LOW, top, rnd, late); slot(b, west(27.5), 1, f + 1, e - 1, LOW, top, rnd, late)
        for q in (-1, 1): x0, x1 = sorted((CX + q * 24.2, CX + q * 27.45)); b.box('panel2', (x0, f + .6, LOW), (x1, e - .6, top))
        # east
        m, t = (f, f + 10.2) if k < 2 else (e - 8.2, f - .2); module(b, east(32.0), m, east(24.2), m + 8.2, 0, top + (5.6 if k != 2 else 3.6)); stair(b, east(33.4), t, east(28.4), t + 4.2, 0, top + 3.9, -1)
        # west
        if k == 0: module(b, west(24.2), f, west(28.0), f + 6, 0, top + 7.5); stair(b, west(28.2), f - .2, west(32.6), f + 5.2, 0, top + 1.5, 1); module(b, west(24.2), f + 6.6, west(32.2), f + 12.8, 0, top + 4)
        if k == 1: module(b, west(24.2), f - .4, west(34.2), f + 12.0, 0, top + 7.2); module(b, west(25.5), f + 1, west(30.5), f + 6, top + 7.2, top + 10.2, 'panel2')
        if k == 2: module(b, west(24.2), f, west(32.0), f + 8.2, 0, top + 6.4); stair(b, west(28.4), f + 10.0, west(33.4), f + 14.2, 0, top + 3.9, 1)
    for y in (ROW[1] + 4.2, ROW[2] - 1.4): module(b, east(29.0), y, east(24.8), y + 4.0, T[4] + 5.6, T[4] + 13.0)          # the tall heads behind the two cranes
    for r in (1, 2):                                                                                                     # the middle rows' brackets and hangers, seen between the service towers
        y = ROW[r] + (-MY if r == 1 else MY)
        for s in (-1, 1): b.tube('white', [(CX + s * TIP, y, LOW), (CX + s * TIP, y, TOP[r])], .26, 8)
        for z in T[:3 if r == 2 else 4]:
            for s in (-1, 1): m = CX + s * (MAST + MX); b.tube('neon', [(m, y, z + TR - .6), (CX + s * TIP, y, z)], .50, 8); b.tube('neon', [(m, y, z), (CX + s * TIP, y, z)], .44, 8); b.box('white', (CX + s * TIP - .55, y - .35, z - 1.1), (CX + s * TIP + .55, y + .35, z + .9))
    X, f = west(34.2), ROW[1] - MY + 2.8                                                                                # the stacks on the big west tower
    for j in range(7):
        for i in range(2): z = T[4] - 10 + 2.6 * j; b.tube('steel', [(X, f + 3 + 4.5 * i, z), (X + 1.1, f + 3 + 4.5 * i, z)], .55, 10)
    for z in (T[4] + 5.4, T[4] + 1.0, T[4] - 3.4, T[4] - 7.8):
        for u in (26.6, 28.2): b.box('smoke', (west(u), f - .05, z - .8), (west(u) + 1.1, f - .02, z + .8))


def crane(b, x, y, z, s):
    """a maintenance crane on a mast's head, its boom over the end wall."""
    for i in (-1, 1):
        for j in (-1, 1): b.tube('steel', [(x + i * MX, y + j * MY, z), (x + i * .7, y + j * .7, z + 2.0)], .22, 6)
    b.tube('steel', [(x, y, z + 1.4), (x, y, z + 2.6)], [2.1, 1.2], 12); b.box('panel2', (x - 2.1, y - 1.5, z + 2.6), (x + 2.1, y + 1.5, z + 5.4)); b.box('steel', (x - 2.4, y - 1.7, z + 2.5), (x + 2.4, y + 1.7, z + 2.8))
    b.tube('panel2', [(x - s * 4.6, y, z + 4.9), (x + s * 13.4, y, z + 5.3)], .78, 10)
    for d in (-.9, .9): b.tube('steel', [(x - s * 4.6, y + d, z + 6.1), (x + s * 13.4, y + d, z + 6.5)], .07, 4)
    for k in range(9): u = x - s * 4.6 + s * 18 * k / 8; b.tube('steel', [(u, y - .9, z + 5.2), (u, y - .9, z + 6.2)], .06, 4); b.tube('steel', [(u, y + .9, z + 5.2), (u, y + .9, z + 6.2)], .06, 4)


def stadium(cx, cy, half, r, n=14):
    """a running track's outline, anticlockwise."""
    return [(cx + half + r * math.cos(a), cy + r * math.sin(a)) for a in (-math.pi / 2 + math.pi * k / n for k in range(n + 1))] + [(cx - half + r * math.cos(a), cy + r * math.sin(a)) for a in (math.pi / 2 + math.pi * k / n for k in range(n + 1))]


def band(b, mat, lo, hi):
    """a wall between two outlines [(x, y, z)...] of as many points."""
    n = len(lo)
    for k in range(n): j = (k + 1) % n; b.poly(mat, [lo[k], lo[j], hi[j], hi[k]])


def helideck(b, rnd, late):
    cx, cy, half, r, z0, z1 = RING; at = lambda o, z: [(x, y, z) for x, y in o]; outer, inner, rim, under = stadium(cx, cy, half, r), stadium(cx, cy, half, r - .5), stadium(cx, cy, half, r - 1.0), stadium(cx, cy, half, r - 4.0)
    band(b, 'rib', at(outer, z0), at(outer, z1)); band(b, 'rib', at(rim, z0 - .8), at(outer, z0)); band(b, 'steel', at(under, z0 - 1.6), at(rim, z0 - .8)); b.poly('steel', at(under, z0 - 1.6)[::-1]); band(b, 'rib', at(inner, z1)[::-1], at(inner, z1 - 1.4)[::-1]); band(b, 'rib', at(outer, z1), at(inner, z1)); b.poly('deck', at(inner, z1 - 1.3))
    for z in (z0 + .05, z1 - .05): b.tube('ringlight', [(x, y, z) for x, y in stadium(cx, cy, half, r + .08) + [(cx + half, cy - r - .08)]], .17, 5)
    o = [V((*p, 0)) for p in outer + outer[:1]]; run = 0.0                                     # the band's ribs
    for p, q in zip(o, o[1:]):
        L = (q - p).length; n = max(1, round(L / .9)); d = (q - p).normalized(); out = V((d.y, -d.x, 0))
        for k in range(n):
            c = p + (q - p) * ((k + .5) / n) + out * .05
            if (c.x - cx) * (1 if c.y < cy else -1) > 10.2 or (c.x - cx) * (1 if c.y < cy else -1) < -9.6 or abs(c.y - cy) < r - .6: b.plate('seam', [c - d * .05 + V((0, 0, z0 + .15)), c + d * .05 + V((0, 0, z0 + .15)), c + d * .05 + V((0, 0, z1 - .15)), c - d * .05 + V((0, 0, z1 - .15))], out * .02)
    # the glass drum below it, its floors and bars
    g = stadium(cx + .5, cy, 7.0, 7.6); base = T[4]; n = 4; h = (z0 - 1.6 - base) / n
    for j in range(n):
        on = looks.floor(late, len(g))
        for k in range(len(g)): q = (k + 1) % len(g); m = rnd.choice(('glass', 'glass2', 'glass')); b.poly(f'{m}_{on[k]}' if on[k] else m, [(*g[k], base + h * j), (*g[q], base + h * j), (*g[q], base + h * (j + 1)), (*g[k], base + h * (j + 1))])
        ledge, back = stadium(cx + .5, cy, 7.0, 7.95), g; b.poly('ledge', at(ledge, base + h * (j + 1) - .1)); band(b, 'ledge', at(ledge, base + h * (j + 1) - .35), at(ledge, base + h * (j + 1) - .1)); b.poly('ledge', at(ledge, base + h * (j + 1) - .35)[::-1])
    for x, y in [p for a, c in zip(g, g[1:] + g[:1]) for p in ([a] if math.dist(a, c) < 3 else [(a[0] + (c[0] - a[0]) * k / 9, a[1] + (c[1] - a[1]) * k / 9) for k in range(9)])]: b.tube('mull', [(x, y, base), (x, y, z0 - 1.6)], .10, 4)
    # what holds the ring: struts fanning from the two west masts
    for y, s in ((ROW[1] - MY, -1), (ROW[2] + MY, 1)):
        m = CX + MAST; top = T[4] + TR
        for i in (-1, 1): b.tube('white', [(m + i * MX, y, top - .4), (m + i * .5, y - s * 1.0, z0 - .7)], .42, 8); b.tube('white', [(m + i * MX, y, top - 1), (m + i * 7.6, y - s * 2.2, z0 - 1.3)], .36, 8)
    # on the deck: the plant at one end, the landing circle at the other
    zd = z1 - 1.3; module(b, cx - 15.5, cy - 4, cx - 8.5, cy + 4.5, zd, zd + 4.6); b.tube('panel', [(cx - 10.6, cy - 2.6, zd + 4.6), (cx - 10.6, cy - 2.6, zd + 6.6)], 2.0, 18); b.box('panel2', (cx - 8.3, cy - 3, zd), (cx - 5.2, cy + 3.5, zd + 2.6))
    b.tube('steel', [(cx - 13.4, cy + 2.4, zd + 4.6), (cx - 13.4, cy + 2.4, 178.8)], [.16, .07], 6); b.ball('panel', (cx - 6.6, cy + 1.6, zd + 4.2), 1.5, 14, 8, .55); ring = [(cx + 8 + 5.4 * math.cos(a), cy + 5.4 * math.sin(a)) for a in (math.pi * 2 * k / 32 for k in range(32))]; less = [(cx + 8 + 4.9 * math.cos(a), cy + 4.9 * math.sin(a)) for a in (math.pi * 2 * k / 32 for k in range(32))]; band(b, 'mark', at(ring, zd + .03), at(less, zd + .03))


def ring(u, v, d, s):
    """a point on the helicopter deck's band: u along it to the reader's right from the middle of one long side, round the bend when it runs out; v up from its middle; d out from it."""
    cx, cy, half, r, z0, z1 = RING; r += d; z = (z0 + z1) / 2 + v
    if abs(u) <= half: return V((cx - s * u, cy + s * r, z))
    k = 1 if u > 0 else -1; a = (abs(u) - half) / (r - d); return V((cx - s * k * (half + r * math.sin(a)), cy + s * r * math.cos(a), z))


def sign(coll, look):
    """香城銀行 Heung Shing Banking Corporation, the city's own bank: along the ring, with a red and white lozenge, and in gold over the way in."""
    m = {n: K.material(f'Sign {n}', c, .5) for n, c in (('ink', (.03, .03, .035)), ('red', (.62, .015, .02)), ('pale', (.84, .84, .83)), ('gold', (.62, .40, .10)))}
    if look == 'night':
        m['ink'] = K.material('Sign lit', (.85, .90, .95), .5); m['gold'] = K.material('Sign gold lit', (.95, .66, .26), .5)
        for n, e in (('ink', 1.9), ('red', 1.7), ('pale', 1.7), ('gold', 1.3)): paint.lit(m[n], e)
    b = Batch()
    for s in (-1, 1):
        K.letters('香城銀行', Y.ZH, 3.3, lambda u, v: ring(u - 2.6, v, .32, s), m['ink'], coll, f'Bank {s}', weight=.015, solid=True); K.letters('HEUNG SHING BANKING CORPORATION', looks.SANS, 1.25, lambda u, v: ring(u + 20.2, v, .30, s), m['ink'], coll, f'Bank en {s}', width=19.6)
        w, h, q = 2.5, 1.85, lambda n, pts, d: b.poly(n, [ring(u + 7.3, v, d, s) for u, v in pts]); q('red', [(-w, 0), (0, -h), (w, 0), (0, h)], .30); q('pale', [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)], .34); q('red', [(-w / 2, 0), (0, -h / 2), (w / 2, 0), (0, h / 2)], .38)
    f = Face(b, (CX, ROW[0] - MY + .36, 7.35), (1, 0, 0), (0, -1, 0))
    K.letters('香城銀行', Y.ZH, 1.9, lambda u, v: f.p(u - 7.6, v), m['gold'], coll, 'Door', weight=.02, solid=True); K.letters('HEUNG SHING', looks.SANS, .80, lambda u, v: f.p(u + 7.8, v + .62), m['gold'], coll, 'Door en'); K.letters('BANKING CORPORATION', looks.SANS, .80, lambda u, v: f.p(u + 7.8, v - .62), m['gold'], coll, 'Door en 2')
    for x in (-7.7, 7.7): b.box('board', (CX + x - 7.2, ROW[0] - MY + .40, 6.05), (CX + x + 7.2, ROW[0] - MY + 1.6, 8.65))
    b.write({**m, 'board': K.material('Sign board', (.035, .030, .028), .4)}, coll)


def roofs(b, rnd):
    """each bay's roof stands at its last truss: terraces, the long shed on the front one, planting."""
    for k, z in enumerate(BAY): b.box('deck', (CX - TIP + .6, ROW[k] - MY + (.6 if k == 0 or k == 1 else 1.6), z - .5), (CX + TIP - .6, ROW[k + 1] + MY - (.6 if k > 0 else 1.6), z + .05))
    z = BAY[0]; y0, y1 = ROW[0] + 4.2, ROW[1] - MY - 1.2; x0, x1 = CX - 7, CX + 21                    # the shed: its roof rises to the back
    b.box('panel2', (x0, y0, z), (x1, y1, z + 3.4)); b.plate('panel', [(x0 - .4, y0 - .5, z + 3.4), (x1 + .2, y0 - .5, z + 3.4), (x1 + .2, y1 + .3, z + 6.0), (x0 - .4, y1 + .3, z + 6.0)], (0, 0, .25)); b.poly('panel2', [(x0, y1, z + 3.4), (x0, y0, z + 3.4), (x0, y1, z + 5.9)]); b.poly('panel2', [(x1, y0, z + 3.4), (x1, y1, z + 3.4), (x1, y1, z + 5.9)])
    for u in span(x0, x1, 2.4)[:-1]: b.box('glass', (u + .2, y0 - .04, z + .5), (u + 2.1, y0 - .01, z + 2.9)); b.plate('seam', [(u, y0 - .5, z + 3.67), (u + .08, y0 - .5, z + 3.67), (u + .08, y1 + .3, z + 6.27), (u, y1 + .3, z + 6.27)], (0, 0, .03))
    b.box('lawn', (x0 + 2, y0 - 2.2, z + .05), (x1 - 6, y0 - 1.0, z + .5))
    for k in range(5): b.ball(rnd.choice(('leaf', 'leaf2')), (CX - 5 + k * 1.6, ROW[1] + 5 + rnd.random() * 2, T[4] + 1.0), rnd.uniform(.8, 1.3), 6, 5, .9)
    z = BAY[2]; C.unit(b, CX - 8, ROW[3] - 9, z + .05, 5, 3.4, 2.2) if hasattr(C, 'unit') else b.box('panel2', (CX - 8, ROW[3] - 9, z), (CX - 1, ROW[3] - 4, z + 2.6)); b.box('panel2', (CX + 4, ROW[3] - 10, z), (CX + 14, ROW[3] - 4, z + 3.2))
    for r in range(4):                                                                                # the second plane of each row's last truss, and the ties over the masts
        z = TOP[r]; y = ROW[r] + (MY if r < 2 else -MY); truss(b, y, z, .85)
        for s in (-1, 1):
            m = CX + s * MAST; up = z + TR - .2
            for i, j in (((-1, -1), (1, 1)), ((-1, 1), (1, -1))): b.tube('white', [(m + i[0] * MX, ROW[r] + i[1] * MY, up), (m + j[0] * MX, ROW[r] + j[1] * MY, up)], .30, 6)
    for x, r, s in ((CX - MAST, 1, -1), (CX - MAST, 2, -1), (CX + MAST, 0, 1), (CX + MAST, 3, 1)): crane(b, x, ROW[r], TOP[r] + TR - .2, s)


def lion(b, x, y, z, s):
    """one of the two bronze lions, lying with its head up. s: which way it looks along x."""
    b.box('granite2', (x - 2.1, y - 1.1, z), (x + 2.1, y + 1.1, z + 1.1)); z += 1.1; q = lambda u, v, h: (x + s * u, y + v, z + h)
    for u, h, r, k in ((-1.45, .55, .62, .95), (-1.1, .62, .70, .95), (-.7, .66, .70, .9), (-.3, .68, .70, .9), (.1, .74, .74, .95), (.45, .88, .80, 1.05), (.72, 1.30, .74, 1.05), (.95, 1.62, .58, 1.05)): b.ball('bronze', q(u, 0, h), r, 14, 9, k)
    b.ball('bronze', q(1.42, 0, 1.52), .36, 10, 7, .85); [b.ball('bronze', q(.85, v, 2.12), .17, 8, 5, 1.1) for v in (-.34, .34)]
    for v in (-.45, .45): b.tube('bronze', [q(.5, v, .25), q(1.75, v, .2)], [.24, .17], 8); b.tube('bronze', [q(-1.3, v * 1.35, .3), q(-.5, v * 1.5, .2)], [.3, .17], 8)
    b.tube('bronze', [q(-1.8, .2, .5), q(-1.3, .95, .2), q(-.4, 1.0, .15)], .09, 6)


def plaza(b, rnd, late):
    """the ground is public: paving right through under the building, two escalators up into it, the lions, flower beds, trees (partly estimated)."""
    C.lot(b, 0, 0, LEN, LEN, 0)
    b.box('step', (CX - 33, ROW[0] - 5, 0), (CX + 33, ROW[3] + 5, .25)); b.box('shop', (CX - 9, ROW[1], .25), (CX + 9, ROW[2], LOW - .3)); b.box('smoke', (CX - 23.5, ROW[0] + 1.4, LOW - .5), (CX + 23.5, ROW[3] - 1.4, LOW + .3))
    for x in range(-22, 23, 4): b.box('ledge', (CX + x - .1, ROW[0] - 1.0, LOW - .75), (CX + x + .1, ROW[3] + 1.0, LOW - .5))
    for x, y0, y1 in ((CX - 12.5, ROW[0] + 3, ROW[1] + 6), (CX + 12.5, ROW[0] + 6, ROW[1] + 9)):     # the escalators
        for d in (-.9, .9): b.tube('steel', [(x + d, y0, .9), (x + d, y1, LOW + .6)], .22, 6)
        b.plate('seam', [(x - .8, y0, .4), (x + .8, y0, .4), (x + .8, y1, LOW), (x - .8, y1, LOW)], (0, 0, .12))
    for s in (-1, 1): lion(b, CX + s * 11, 7.4, 0, -s)
    for x0, x1 in ((6, 22), (58, 74)):
        b.box('granite2', (x0, 5.6, 0), (x1, 8.4, .8)); b.box('lawn', (x0 + .3, 5.9, .8), (x1 - .3, 8.1, .9))
        for _ in range(46): b.ball('flower' if rnd.random() < .7 else 'leaf2', (rnd.uniform(x0 + .5, x1 - .5), rnd.uniform(6.1, 7.9), 1.0), .34, 5, 4, .8)
    for x in range(25, 56, 3): b.tube('steel', [(x, 3.2, 0), (x, 3.2, .9)], .24, 8)
    for x in range(8, 74, 11): C.bed(b, x - 3, 73.6, x + 4, 76.4, 0, rnd, 1)
    for s, x in ((-1, 3.2), (1, 76.8)):
        for y in range(16, 72, 9): C.tree(b, x, y, 0, rnd.uniform(5, 6.5), rnd)
    for x in (4, 28, 52, 76): C.light(b, x, 2.2, 0, (0, 1)); C.light(b, x, 78.0, 0, (0, -1))


def build(look='grey', pose='port'):
    import bpy
    K.reset_scene(40); coll = bpy.data.collections.new('HSBC Building'); bpy.context.scene.collection.children.link(coll); b = Batch(); rnd, late = random.Random(85), random.Random(1)
    for r, y in enumerate(ROW): [mast(b, CX + s * MAST, y, TOP[r] + TR - .2) for s in (-1, 1)]
    face(b, 0, -1, (0, 1, 2, 3), LOW, rnd, late); face(b, 3, 1, (0, 1, 2), LOW, rnd, late)
    face(b, 1, -1, (4,), T[3] + .05, rnd, late); face(b, 2, 1, (3, 4), T[2] + .05, rnd, late)
    ends(b, rnd, late); roofs(b, rnd); helideck(b, rnd, late); plaza(b, rnd, late)
    B.GREY = {'smoke': .10, 'core': .10, 'ringlight': .45, 'seam': .24, 'mull': .30, 'stairglass': .24, 'ledge': .50, 'steel': .34, 'bronze': .22, **{n + k: g for n, g in (('glass', .15), ('glass2', .18), ('glass3', .22), ('shop', .15)) for k in ('', *('_' + q for q in looks.LIT))}}
    M = B.materials({**DAY, **C.MATS}, look); obs = b.write(M, coll)
    if look != 'grey': paint.dress(M, obs, coll, look, sys.modules[__name__]); sign(coll, look)
    return coll


NEON, HUNG = 1.0, True                                     # lit as in paint.hung_night
GLOW = (({'neon': .8, 'mast': .5, 'column': .12}, (.45, .66, 1.0)), ({'ringlight': 1.0}, (1.0, .10, .08)))
LOT, BASE, TALL, PIECES = (0.0, 0.0, LEN, LEN), 0.0, 184, ((0, 0, 4, 4),)
PAGE = dict(title='滙豐總行大廈　線稿', note='一格地 20 米，成幅地 4 × 4 格；西面同地面佈置部分係估計', box=(-15, 95, -15, 95, -3, 182), scale=9, names={'north': '正面（向皇后像廣場）', 'west': '西面（部分估計）', 'south': '背面（皇后大道中）', 'east': '東面', 'top': '俯視（下邊係正面）'}, dims=[
    ('north', (CX - TIP, 0, 180), (CX + TIP, 0, 180), '64.4 米', -60, -14), ('north', (-7, 0, 0), (-7, 0, 178.8), '頂 178.8 米', 0, 0), ('north', (CX - 16.75, 0, 9), (CX + 16.75, 0, 9), '桅柱之間 33.5 米', 0, -14), ('west', (0, -6, 0), (0, -6, T[3]), '前跨 125.6 米', 0, 0), ('west', (0, ROW[0], -1.5), (0, ROW[1], -1.5), '16.2 米', 0, 16), ('east', (0, 86, 0), (0, 86, T[2]), '後跨 98.3 米', 0, 0), ('top', (0, -1, 0), (80, -1, 0), '80 米', 0, 20)])
VIEWS = {
    **{n: (w, 205, (40, 40, 90), (1000, 2000)) for n, w in (('north', (0, -1, 0)), ('south', (0, 1, 0)), ('west', (1, 0, 0)), ('east', (-1, 0, 0)))}, 'top': ((0, 0, 1), 105, (40, 40, 0), (1300, 1300)),
    **{f'g_{n}': ((x * .612, y * .612, .5), 232, (40, 40, 77), (1160, 2000)) for n, x, y in (('a', 1, -1), ('b', -1, -1), ('c', -1, 1), ('d', 1, 1))},
    'base': ((-.45, -.85, .24), 74, (40, 20, 17), (1700, 1100)), 'crown': ((-.50, -.72, .48), 88, (42, 36, 150), (1500, 1300)), 'mid': ((-.35, -.9, .28), 62, (36, 14, 80), (1500, 1100)),
}

if __name__ == '__main__':
    B.views = lambda *a: {}; stage = K.stage
    def lowered(*a): st = stage(*a); st.objects['Floor'].location.z = -.85; return st
    K.stage = lowered
    B.REACH = 600; B.run(build, 'hsbc', 80, 80, 180, VIEWS, HERE)
