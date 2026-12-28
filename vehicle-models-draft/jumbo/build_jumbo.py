"""珍寶海鮮舫 Jumbo Floating Restaurant, true to scale (metres).

python build_jumbo.py [--look grey|day|night] [--out DIR] [--only view,view] [--samples 48] [--save]

Every size below was measured from photographs: three cameras (a front view and two from the air) were solved together
with the ship's published length of 76 m, and each point read back from two of them. See README.md for what is a guess."""
import argparse
import json
import math
import os
import sys

import bpy
from mathutils import Vector as V

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, '..', 'kit')]
import vehicle_kit as K
import ship_age
import ship_night as night
from ship_back import back
from ship_kit import UP, Batch, Face, Roof, globes, posy, railing, string, tyre

BRUSH = os.path.join(HERE, '..', 'kit', 'fonts', 'sign-brush.ttf')
BOLD = '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'

# ── sizes ──
HALF, DEEP = 37.85, 17.82                   # the third floor: half its length, and its depth
BAY = 2 * HALF / 15                         # fifteen bays along the front
IN12 = 1.27                                 # the two lower floors stand this far behind the third
END12 = 37.55
MID = 8.9                                   # the line the roof house and the pagoda stand on
F1, F2, F3, DECK = 2.1, 5.45, 9.0, 13.1     # floors (F1: the ends' terrace; the promenade is at PROM)
PROM = 1.2


def col(k):
    return -HALF + BAY * k


# ── painted panels ──
def beam_panel(f, u0, u1, v0, v1, d, half=False):
    """the painted beam over the windows: a blue ground, banded ends, a dark middle with a red and gold flower."""
    m, h, w = (u0 + u1) / 2, v1 - v0, u1 - u0
    f.box('paintblue', u0, u1, v0, v1, d, d + .03)
    for s in (-1, 1):
        for k, (a, mat) in enumerate(((.5, 'paintnavy'), (.42, 'paintpale'), (.35, 'paintnavy'))):
            x = m + s * w * a
            tip = m + s * w * (a - .1)
            f.plate(mat, [(x, v0 + .04), (tip, (v0 + v1) / 2), (x, v1 - .04), (x - s * w * .05, v1 - .04), (tip - s * w * .05, (v0 + v1) / 2), (x - s * w * .05, v0 + .04)][::s], d + .03, d + .04)
    f.plate('paintred', [(m - w * .24, (v0 + v1) / 2), (m - w * .17, v1 - .05), (m + w * .17, v1 - .05), (m + w * .24, (v0 + v1) / 2), (m + w * .17, v0 + .05), (m - w * .17, v0 + .05)], d + .03, d + .05)
    for k in (-1, 0, 1):
        r = min(h * .3, w * .06) * (1 if k == 0 else .7)
        x = m + k * w * .1
        f.plate('gild', [(x + r * math.cos(a * math.pi / 4), (v0 + v1) / 2 + r * math.sin(a * math.pi / 4)) for a in range(8)], d + .05, d + .07 + .004 * k)


def low_panel(f, u0, u1, v0, v1, d):
    """the panel under the windows: pale blue, a navy arrow at each end, gilt scrolls in the middle."""
    m, h, w, c = (u0 + u1) / 2, v1 - v0, u1 - u0, (v0 + v1) / 2
    f.box('paintsky', u0, u1, v0, v1, d, d + .03)
    f.box('paintpale', u0, u1, v1 - .05, v1, d + .03, d + .045); f.box('paintpale', u0, u1, v0, v0 + .05, d + .03, d + .045)
    for s in (-1, 1):
        a, b = m + s * w * .49, m + s * w * .33
        f.plate('paintnavy', [(a, c - h * .3), (b + s * .12, c - h * .3), (b - s * .08, c), (b + s * .12, c + h * .3), (a, c + h * .3)][::s], d + .03, d + .045)
        f.plate('paintsky', [(a, c - h * .13), (b + s * .16, c - h * .13), (b + s * .06, c), (b + s * .16, c + h * .13), (a, c + h * .13)][::s], d + .045, d + .055)
    n = 7
    for k in range(n):                                # the scrolls: overlapping rounds, larger towards the middle
        x = m + (k - (n - 1) / 2) * w * .085
        r = h * (.34 - .05 * abs(k - (n - 1) / 2))
        y = c + (.06 if k % 2 else -.05) * h
        f.plate('gild', [(x + r * 1.1 * math.cos(a * math.pi / 5), y + r * math.sin(a * math.pi / 5)) for a in range(10)], d + .03, d + .05 + .01 * (k % 2))
        f.plate('paintred' if k % 2 else 'paintnavy', [(x + r * .4 * math.cos(a * math.pi / 3), y + r * .4 * math.sin(a * math.pi / 3)) for a in range(6)], d + .05, d + .075)


def lattice_strip(f, u0, u1, v0, v1, d):
    """the narrow carved strip between two windows."""
    f.box('carve', u0, u1, v0, v1, d, d + .06)
    w = u1 - u0
    n = max(2, round((v1 - v0) / .32))
    for i in range(n):
        y = v0 + (v1 - v0) * (i + .5) / n
        m = (u0 + u1) / 2
        r = w * .34
        f.plate('gild' if i % 2 else 'paintpale', [(m - r, y), (m, y + r * 1.2), (m + r, y), (m, y - r * 1.2)], d + .06, d + .08)


def window(f, u0, u1, v0, v1, d, glass='glass', frame='frame', bars=(), t=.07):
    f.box(glass, u0, u1, v0, v1, d - .04, d)
    for a in ((u0, u0 + t, v0, v1), (u1 - t, u1, v0, v1), (u0, u1, v0, v0 + t), (u0, u1, v1 - t, v1)):
        f.box(frame, *a, d - .04, d + .05)
    for kind, at in bars:
        if kind == 'v': f.box(frame, at - t * .4, at + t * .4, v0, v1, d - .02, d + .035)
        else: f.box(frame, u0, u1, at - t * .4, at + t * .4, d - .02, d + .035)


def column(f, u, v0, v1, r=.17, d=0.0, bulbs=False):
    p = f.p(u, 0, d)
    f.b.lathe('column', p.x, p.y, [(r, v0), (r, v1)], 14)
    if bulbs:
        f.bulbs(u, v0 + .15, u, v1 - .15, d + r + .04, .36, .05)


def storey(f, cols, v0, eave, d=0.0, glass='glass', skip=()):
    """a floor of the long front: columns, painted beam, pairs of windows, painted panel below."""
    for i, (a, c) in enumerate(zip(cols, cols[1:])):
        if i in skip:
            continue
        a, c = a + .17, c - .17
        half = c - a < BAY * .7
        low_panel(f, a, c, v0 + .04, v0 + .7, d)
        f.box('wall', a, c, v0 + .7, eave, d - .1, d - .01)
        top = v0 + 2.2 if eave - v0 > 3.1 else v0 + 2.2
        beam_panel(f, a + .04, c - .04, top + .08, min(top + .72, eave - .06), d)
        if eave - top > .85: f.box('plaster', a, c, top + .72, eave, d - .01, d + .02)
        if half:
            window(f, a + .05, c - .05, v0 + .74, top, d, glass, bars=(('h', v0 + 1.02),))
        else:
            m = (a + c) / 2
            window(f, a + .04, m - .15, v0 + .74, top, d, glass); window(f, m + .15, c - .04, v0 + .74, top, d, glass)
            lattice_strip(f, m - .14, m + .14, v0 + .72, top + .05, d)


def white_window(f, u0, u1, v0, v1, d, n=1):
    """the pale blinds behind black glazing bars on the short ends."""
    f.box('blind', u0, u1, v0, v1, d - .05, d)
    w = (u1 - u0) / n
    for i in range(n):
        a = u0 + w * i
        for q in ((a, a + .05), (a + w - .05, a + w), (a + w * .3 - .02, a + w * .3 + .02), (a + w * .7 - .02, a + w * .7 + .02)):
            f.box('ink', *q, v0, v1, d, d + .03)
        for z in (v0, v0 + (v1 - v0) * .33, v0 + (v1 - v0) * .72, v1 - .04):
            f.box('ink', a, a + w, z, z + .04, d, d + .03)


def moon_gate(b, x, y, z, r, open_side):
    """the round gate at the end of the promenade, ringed with bulbs."""
    pts = [V((x + r * math.cos(a), y, z + r + .1 + r * math.sin(a))) for a in [math.radians(-52 + 284 * k / 40) for k in range(41)]]
    b.tube('rail', pts, .07, 6)
    b.tube('panel', [p + V((0, -.03, 0)) + (p - V((x, y, z + r + .1))).normalized() * .1 for p in pts], .05, 6)
    string(b, [p + V((0, -.1, 0)) for p in pts], .33, .055)


def hex_gate(b, x, y, z, w, h):
    """the six-sided gate over a landing."""
    P = [(-w * .24, 0), (-w * .5, h * .5), (-w * .24, h), (w * .24, h), (w * .5, h * .5), (w * .24, 0)]
    pts = [V((x + a, y, z + c)) for a, c in P]
    b.tube('rail', pts, .06, 6)
    string(b, [p + V((0, -.1, 0)) for p in pts], .33, .055)


def bush(b, x, y, z, r):
    b.lathe('pot', x, y, [(r * .4, z), (r * .55, z + r * .7)], 10)
    import random
    q = random.Random(int(x * 100))
    for i in range(7):
        b.ball('leaf', (x + q.uniform(-.4, .4) * r, y + q.uniform(-.4, .4) * r, z + r * (1 + q.uniform(0, .9))), r * q.uniform(.45, .65), 7, 5)


# ── the parts ──
def hull(b):
    x, y0, y1 = 37.5, -.85, 18.2
    b.box('hull', (-x, y0, -1.2), (x, y1, PROM - .3))
    b.box('hulldeck', (-x, y0 + .02, PROM - .32), (x, y1 - .02, PROM - .28))
    b.box('hulltrim', (-x - .04, y0 - .04, .62), (x + .04, y1 + .04, .72))
    for s in (-1, 1):
        for y in (4.6, 15.8):
            tyre(b, (s * x, y, .45), (s, 0, 0), .5)
    # the promenade before the entrance front, and its green skirt
    E = [(-29.95, -1.1), (-27.1, -1.15), (-25.4, -2.1), (-15.3, -2.15), (-14.1, -3.3), (-7.55, -3.3), (-6.5, -2.25), (0, -2.25)]
    edge = E[:-1] + [(-x_, y_) for x_, y_ in E[-2::-1]]
    inner = [(-29.95, 3.2), (29.95, 3.2)]
    b.plate('promdeck', [(p[0], p[1], PROM - .06) for p in edge] + [(inner[1][0], inner[1][1], PROM - .06), (inner[0][0], inner[0][1], PROM - .06)], (0, 0, -.12))
    for p, q in zip(edge, edge[1:]):
        P, Q = V((*p, 0)), V((*q, 0))
        n = V(((Q - P).y, -(Q - P).x, 0)).normalized() * .05
        b.plate('red', [P + n + UP * (PROM - .16), Q + n + UP * (PROM - .16), Q + n + UP * (PROM + .02), P + n + UP * (PROM + .02)], -n)
        b.plate('hull', [P + UP * .55, Q + UP * .55, Q + UP * (PROM - .16), P + UP * (PROM - .16)], -n * 2)
        b.tube('hulltrim', [P + n * 1.5 + UP * .5, Q + n * 1.5 + UP * .5], .05, 6)
        string(b, [P + n * 2.4 + UP * (PROM - .1), Q + n * 2.4 + UP * (PROM - .1)], .38, .055)
    for s in (-1, 1):
        # the ends' terrace, one metre up, and the ramp down to the promenade
        a, c = sorted((s * 37.85, s * 32.08))
        b.box('promdeck', (a, -1.18, F1 - .15), (c, 19.1, F1)); b.box('hull', (a, -1.12, .55), (c, 19.05, F1 - .15))
        b.mesh('promdeck', [(s * 32.08, -1.1, F1), (s * 29.95, -1.1, PROM), (s * 29.95, 3.2, PROM), (s * 32.08, 3.2, F1)], [(0, 1, 2, 3)])
        b.plate('hull', [(s * 32.08, -1.1, .55), (s * 29.95, -1.1, .55), (s * 29.95, -1.1, PROM), (s * 32.08, -1.1, F1)], (0, .1, 0))
        railing(b, [(s * 37.8, 4.4, F1), (s * 37.8, -1.12, F1), (s * 35.4, -1.12, F1)], bulbs=True)
        railing(b, [(s * 33.1, -1.12, F1), (s * 32.05, -1.12, F1), (s * 29.95, -1.05, PROM)], bulbs=True)
        railing(b, [(s * 37.8, 7.3, F1), (s * 37.8, 19.0, F1)])
        moon_gate(b, s * 34.25, -1.2, F1 - .05, 1.18, s)
        # promenade railing to the landing, the landing one step down, its railing and the six-sided gate
        R = [(s * p[0], p[1] + .06, PROM) for p in E[:4]]
        railing(b, R)
        railing(b, [(s * -E[3][0], E[3][1] + .06, PROM), (s * 14.1, -3.24, PROM - .25), (s * 12.05, -3.24, PROM - .25)])
        railing(b, [(s * 9.55, -3.24, PROM - .25), (s * 7.55, -3.24, PROM - .25), (s * 6.5, -2.2, PROM), (s * 3.9, -2.2, PROM)])
        railing(b, [(s * 14.6, -.35, PROM), (s * 7.4, -.9, PROM)])
        hex_gate(b, s * 10.8, -3.35, PROM - .3, 2.95, 2.1)
        # the landing's own float with tyres either side of the gate
        a, c = sorted((s * 13.75, s * 7.6))
        b.box('hull', (a, -4.35, -.8), (c, -2.2, .45)); b.box('hulldeck', (a, -4.33, .45), (c, -2.2, .47))
        for q0, q1 in ((13.75, 12.1), (9.4, 7.6)):
            b.box('hull', (s * q0, -4.42, -.5), (s * q1, -3.9, .92))
            for t in (.27, .75):
                tyre(b, (s * (q0 + (q1 - q0) * t), -4.42, .35), (0, -1, 0), .42)
        # the stage at the corner: low outside, three steps up to the round gate
        a, c = sorted((s * 37.65, s * 31.6))
        b.box('hull', (a, -2.95, -1.1), (c, -1.1, .62)); b.box('stage', (a, -2.95, .62), (c, -1.1, .68))
        for k in range(4):
            b.box('stage', (s * (35.7 - .32 * k), -2.94 + .004 * k, .6 + .01 * k), (s * (31.6 + .004 * k), -1.1, .9 + .22 * k))
        b.box('hull', (s * 34.75, -2.98, -1.0), (s * 31.58, -1.1, 1.4))
        for k in range(4):
            b.tube('panel', [(s * 37.55, -1.2 - .55 * k, .68), (s * 37.55, -1.2 - .55 * k, 1.65)], .025, 5)
        for z in (1.1, 1.4, 1.65):
            b.tube('panel', [(s * 37.55, -1.2, z), (s * 37.55, -2.85, z)], .025, 5)
        for t in (32.6, 34.2):
            tyre(b, (s * t, -2.98, .35), (0, -1, 0), .42)
        for q, y, z, h in ((35.6, -.75, F1, 2.6), (32.45, -.75, F1, 2.6), (14.5, -1.9, PROM, 2.4), (6.9, -1.9, PROM, 2.4)):
            globes(b, s * q, y, z, h)
        for q in (28.3, 25.0, 21.9, 17.6, 12.6, 9.2):
            posy(b, s * q, -.5, PROM, 2.45, 1.1)
        for q, y, r in ((28.6, .75, .5), (24.9, .7, .45), (16.2, .7, .5), (11.6, .7, .55), (8.0, .6, .5)):
            bush(b, s * q, y, PROM, r)
    railing(b, [(-3.9, -2.2, PROM), (3.9, -2.2, PROM)], 'low', gap=1.3, h=.85)
    # the lotus platform: petals at both ends, a narrow leaf between them
    half = [(0, .95), (1.2, 1.0), (2.1, 1.15), (2.5, 1.75), (2.9, 1.95), (3.3, 1.75), (3.7, 1.9), (4.15, 1.6), (4.25, 1.15), (3.95, .75), (3.5, .45), (3.3, 0)]
    out = [(-x_, y_) for x_, y_ in half[::-1]] + half[1:]
    b.plate('hull', [(x_, -2.25 - y_, .45) for x_, y_ in out], (0, 0, .14))
    b.tube('hulltrim', [(x_, -2.25 - y_, .62) for x_, y_ in out], .05, 6)
    for s in (-1, 1):
        for x_, y_, r, w in ((2.75, 1.0, .5, .4), (3.55, .95, .48, .4), (3.15, 1.35, .42, .35)):
            b.lathe('petal', s * x_, -2.25 - y_, [(r, .59), (r * .8, .66), (r * .25, .72)], 12)
    for k in range(9):
        x_ = (k - 4) * .52
        b.lathe('gold', x_, -2.95, [(.1, .59), (.16, .74), (.06, .95), (.11, 1.02), (.03, 1.12)], 8)


def ground_floor(b):
    f = Face(b, (0, IN12, 0), (1, 0, 0), (0, -1, 0))
    e = 4.8
    for s in (-1, 1): b.box('core', (s * 32.75, IN12 + .1, PROM - .2), (s * 4.97, DEEP - .4, e + .5))
    b.box('core', (-4.97, 2.8, PROM - .2), (4.97, DEEP - .4, e + .5))
    b.box('core', (-34.6, 5.2, F1), (34.6, DEEP - 2.4, e + .5))
    for s in (-1, 1):                                    # terrace posts and the rooms behind
        for x, y in ((END12, IN12), (END12, 5.1), (END12, 12.7), (END12, DEEP - .3), (35.2, IN12)):
            b.lathe('column', s * x, y, [(.17, F1), (.17, e + .5)], 14)
        q = Face(b, (s * 34.6, MID, 0), (0, s, 0), (s, 0, 0))
        for u in (-2.2, .2, 2.6):
            window(q, u, u + 1.9, F1 + 1.0, F1 + 2.35, .03)
    for face, front in ((f, True),):
        for s in (-1, 1):
            def span(a, c):                              # bay positions counted from the ship's end, on either side
                p, r = s * (HALF - BAY * a), s * (HALF - BAY * c)
                return min(p, r) + .17, max(p, r) - .17
            for n in range(1, 7):
                column(face, s * (HALF - BAY * n), PROM, e + .4, d=.02)
            for n in range(1, 6):
                a, c = span(n, n + 1)
                m = (a + c) / 2
                face.box('wall', a, c, PROM, e + .4, -.1, .0)
                if front and n == 1:                      # the red carved screen
                    face.box('screen', a, c, 1.35, e - .1, 0, .06)
                    for i in range(9):
                        u = a + (c - a) * (i + .5) / 9
                        for v in (2.0, 2.75, 3.5, 4.2):
                            r = .17
                            face.plate('screenhi', [(u - r, v), (u, v + r * 1.5), (u + r, v), (u, v - r * 1.5)], .06, .1)
                        face.box('screenhi', u - .015, u + .015, 1.4, e - .15, .06, .085)
                elif front and n == 3:                    # the side door with gilt panels, up five red steps
                    face.box('dark', m - 1.2, m + 1.2, 2.1, 4.35, 0, .02)
                    face.box('door', m - .04, m + .04, 2.1, 4.35, .02, .06)
                    for q in (-1.2, 1.12): face.box('door', m + q, m + q + .08, 2.1, 4.35, .02, .1)
                    face.box('door', m - 1.2, m + 1.2, 4.3, 4.45, .0, .12)
                    for t in (-1, 1):
                        u = m + t * 1.75
                        face.box('panel', u - .46, u + .46, 2.0, 4.45, 0, .07); face.box('gild', u - .3, u + .3, 2.3, 4.25, .07, .11)
                        for v in (2.7, 3.3, 3.9): face.plate('ink', [(u + .2 * math.cos(a_ * math.pi / 4), v + .24 * math.sin(a_ * math.pi / 4)) for a_ in range(8)], .11, .14)
                    for i in range(5):
                        face.box('step', m - 2.15 + .004 * i, m + 2.15 - .004 * i, PROM - .02 - .004 * i, PROM + .18 * (5 - i), 0, .42 + .27 * i)
                    for t in (-1, 1):
                        face.plate('step', [(m + t * 2.2 - .05, PROM), (m + t * 2.2 + .05, PROM), (m + t * 2.2 + .05, 2.3), (m + t * 2.2 - .05, 2.3)], 0, 1.0)
                else:
                    face.box('redwall', a, c, PROM, 2.5, 0, .03)
                    window(face, a + .08, m - .1, 2.58, 4.1, .02, 'blind', 'door'); window(face, m + .1, c - .08, 2.58, 4.1, .02, 'blind', 'door')
                    if front and n == 5:                 # the purple awning sign
                        face.box('awning2', a - .1, c + .1, 4.15, 4.45, .02, .3)
                    beam_panel(face, a, c, 4.2, 4.75, 0)
            if front:                                    # the round carving beside the entrance
                a, c = sorted((s * 7.4, s * 5.1))
                face.box('redwall', a, c, PROM, e + .4, -.05, .0)
                m = s * 6.32
                ring = lambda r: [(m + r * math.cos(i * math.pi / 16), 3.1 + r * math.sin(i * math.pi / 16)) for i in range(32)]
                face.plate('screenhi', ring(1.05), .0, .1); face.plate('gild', ring(.88), .1, .14); face.plate('screen', ring(.55), .14, .2)
                for i in range(9): face.plate('gild', [(m + (.72 + .1 * math.cos(q * math.pi / 3)) * math.cos(i * .698) + .1 * math.sin(q * math.pi / 3) * math.sin(i * .698), 3.1 + (.72 + .1 * math.cos(q * math.pi / 3)) * math.sin(i * .698) - .1 * math.sin(q * math.pi / 3) * math.cos(i * .698)) for q in range(6)], .14, .19)
    R = Roof(b, (-39.0, -.1, 39.0, 18.95), (-37.6, IN12, 37.6, DEEP - .3), 4.86, 5.45, lift=.3, horn=(1.0, .8))
    gap = (39.0 - 5.0, 39.0 + 5.0)
    R.side('front', gap); R.side('back', (4.4, 73.6)); R.side('left'); R.side('right')
    R.soffit((-37.4, IN12, 37.4, DEEP - .4), gap=(-5, 5), back=34.6)
    for c in ('fl', 'fr', 'bl', 'br'): R.hip(c, .1)


def second_floor(b):
    e = 8.4
    b.box('core', (-32.9, IN12 + .1, F2), (32.9, DEEP - .4, F3)); b.box('core', (-35.0, 4.6, F2), (35.0, DEEP - 2.4, F3))
    b.box('promdeck', (-37.55, IN12, F2 - .1), (37.55, DEEP - .3, F2))
    for face, front in ((Face(b, (0, IN12, 0), (1, 0, 0), (0, -1, 0)), True),):
        for s in (-1, 1):
            xs = [s * (HALF - BAY * n) for n in range(1, 7)]
            column(face, s * END12, F2, e + .3, bulbs=front)
            for x in xs: column(face, x, F2, e + .3, bulbs=front)
            a, c = sorted((s * (HALF - BAY), s * (HALF - 2 * BAY)))            # the flower panel, next to the open corner
            a, c = a + .17, c - .17
            m, v = (a + c) / 2, 7.25
            low_panel(face, a, c, F2 + .04, F2 + .7, 0)
            face.box('plaster', a, c, F2 + .7, e, -.1, .0)
            oct_ = lambda w, h, q: [(m - w, v - h + q), (m - w + q, v - h), (m + w - q, v - h), (m + w, v - h + q), (m + w, v + h - q), (m + w - q, v + h), (m - w + q, v + h), (m - w, v + h - q)]
            face.plate('paintred', oct_(1.72, 1.02, .4), .0, .05); face.plate('paintsky', oct_(1.62, .93, .36), .05, .07)
            import random
            q = random.Random(7)
            for i in range(44):
                u, w = m + q.gauss(0, .62), v + q.gauss(-.05, .3)
                if abs(u - m) > 1.35 or abs(w - v) > .75: continue
                r = q.uniform(.1, .2)
                face.plate(q.choice(('petal2', 'petal2', 'leaf', 'paintred', 'gild')), [(u + r * math.cos(t * math.pi / 4), w + r * math.sin(t * math.pi / 4)) for t in range(8)], .07, .08 + .0016 * i)
            cs = sorted(s * (HALF - BAY * n) for n in range(2, 7))
            storey(face, cs, F2, e, glass='glass')
            if front:
                h = sorted((s * (HALF - 6 * BAY), s * 4.95)); storey(face, h, F2, e, glass='pane')
    for s in (-1, 1):
        q = Face(b, (s * 35.0, MID, 0), (0, s, 0), (s, 0, 0))
        for u in (-4.0, -1.2, 1.6, 4.0): window(q, u, u + 2.1, F2 + .8, F2 + 2.4, .03)
        for y in (5.09, 12.73): b.lathe('column', s * END12, y, [(.17, F2), (.17, e + .3)], 14)
        railing(b, [(s * (HALF - BAY), IN12 - .02, F2), (s * END12, IN12 - .02, F2), (s * END12, DEEP - .3, F2), (s * (HALF - BAY), DEEP - .3, F2)], gap=1.2, h=.95)
        for x, y in ((36.0, 2.5), (34.0, 2.6)): posy(b, s * x, y, F2 + 1.9, .35)
    R = Roof(b, (-39.0, -1.45, 39.0, 19.2), (-37.6, 0.0, 37.6, DEEP), 8.47, 9.05, lift=.3, horn=(1.0, .9))
    R.side('front', (34.0, 44.0)); R.side('back', (4.4, 73.6)); R.side('left'); R.side('right')
    R.soffit((-37.4, IN12, 37.4, DEEP - .4), gap=(-5, 5), back=34.6)
    for c in ('fl', 'fr', 'bl', 'br'): R.hip(c, .1)


def third_floor(b):
    e = 12.36
    b.box('core', (-36.85, .1, F3), (36.85, DEEP - .1, DECK - .1))
    b.box('promdeck', (-37.85, 0, F3 - .1), (37.85, DEEP, F3 + .02))
    for face, front in ((Face(b, (0, 0, 0), (1, 0, 0), (0, -1, 0)), True),):
        for k in range(16):
            if front and 7 <= k <= 8: continue
            column(face, col(k), F3, e, bulbs=front)
        if front:
            storey(face, [col(k) for k in range(7)], F3, e); storey(face, [-col(k) for k in range(6, -1, -1)], F3, e)
            storey(face, [col(6), -5.05], F3, e); storey(face, [5.05, col(9)], F3, e)
    for s in (-1, 1):                                    # the short ends: seven blinds behind a balcony
        f = Face(b, (s * 36.9, MID + .01, 0), (0, s, 0), (s, 0, 0))
        u = [v - MID for v in (.1, 5.09, 12.73, 17.72)]
        f.box('wall', u[0], u[3], F3, e, -.1, -.01)
        for (a, c), n in zip(zip(u, u[1:]), (2, 3, 2)):
            white_window(f, a + .15, c - .15, F3 + .55, F3 + 2.35, 0, n)
            for i in range(n):
                w = (c - a - .3) / n
                beam_panel(f, a + .15 + w * i + .05, a + .15 + w * (i + 1) - .05, F3 + 2.45, F3 + 3.1, 0)
            f.box('plaster', a, c, F3 + 3.1, e, -.01, .02)
        for v in u[1:3]: column(f, v, F3, e, bulbs=True)
        for y in (5.09, 12.73): b.lathe('column', s * 37.7, y, [(.12, F3), (.12, e)], 12)
        railing(b, [(s * 37.35, .2, F3), (s * 37.35, 1.5, F3), (s * 37.8, 1.5, F3), (s * 37.8, DEEP - .1, F3)], gap=1.2, h=.95)
    R = Roof(b, (-39.0, -1.55, 39.0, 19.35), (-37.75, -.08, 37.75, DEEP + .08), 12.43, 13.05, lift=.3, horn=(1.0, .85))
    for w in ('front', 'left', 'right'): R.side(w)
    R.side('back', (11.2, 66.8))
    for c in ('fl', 'fr', 'bl', 'br'): R.hip(c)
    R.soffit((-36.8, .05, 36.8, DEEP - .05), back=27.8)
    b.box('deck', (-37.8, -.1, DECK - .1), (37.8, DEEP + .1, DECK))
    b.box('red', (-37.95, -.14, DECK - .08), (37.95, -.02, DECK + .14)); b.box('red', (-37.95, DEEP + .02, DECK - .08), (37.95, DEEP + .14, DECK + .14))
    for s in (-1, 1): b.box('red', (s * 37.95, -.14, DECK - .08), (s * 37.83, DEEP + .14, DECK + .14))
    railing(b, [(-37.85, DEEP, DECK), (-37.85, -.02, DECK), (37.85, -.02, DECK), (37.85, DEEP, DECK)], 'red', gap=BAY / 4, h=1.2)
    for s in (-1, 1): railing(b, [(s * 24.6, DEEP - .05, DECK), (s * 37.75, DEEP - .05, DECK)], gap=1.25)
    string(b, [(-37.8, -.2, DECK - .02), (37.8, -.2, DECK - .02)], .38, .035, 'glowred')
    for k in range(20):
        x = -36.1 + 3.8 * k
        if abs(x) < 37: posy(b, x, 1.0, DECK, 1.85)
    for s in (-1, 1):
        for y in (4.4, 7.4): posy(b, s * 36.6, y, DECK, 1.85)


def entrance(b):
    # the name board, a box standing out of the wall
    b.box('red', (-4.95, -.3, 5.65), (4.95, 1.5, 9.15)); b.box('core', (-4.95, .9, PROM), (4.95, 2.2, 12.3)) if 0 else None
    f = Face(b, (0, -.3, 0), (1, 0, 0), (0, -1, 0))
    f.box('mosaic', -4.95, 4.95, 5.65, 9.15, 0, .05)
    f.box('board', -4.38, 4.35, 6.27, 8.62, .05, .1)
    for q in ((-4.95, 4.95, 5.65, 5.72), (-4.95, 4.95, 9.08, 9.15), (-4.95, -4.88, 5.65, 9.15), (4.88, 4.95, 5.65, 9.15),
              (-4.44, 4.41, 6.2, 6.27), (-4.44, 4.41, 8.62, 8.69), (-4.44, -4.38, 6.2, 8.69), (4.35, 4.41, 6.2, 8.69)):
        f.box('gild', *q, .05, .13)
    import random
    q = random.Random(3)
    for i in range(420):                                  # the painted border
        side = q.random()
        u, v = (q.uniform(-4.8, 4.8), q.choice((q.uniform(5.78, 6.14), q.uniform(8.75, 9.02)))) if side < .78 else (q.choice((q.uniform(-4.84, -4.5), q.uniform(4.47, 4.84))), q.uniform(5.8, 9.0))
        r = q.uniform(.05, .1)
        f.plate(q.choice(('gild', 'paintsky', 'paintred', 'paintnavy', 'paintpale', 'leaf')), [(u + r * 1.3 * math.cos(t * math.pi / 3), v + r * math.sin(t * math.pi / 3)) for t in range(6)], .05, .06 + .0001 * i)
    for s in (-1, 1):                                    # the box's red sides in gilt frames
        g = Face(b, (s * 4.95, .55, 0), (0, s, 0), (s, 0, 0))
        for w in ((-.8, .8, 5.7, 5.85), (-.8, .8, 8.95, 9.1), (-.8, -.65, 5.7, 9.1), (.65, .8, 5.7, 9.1)): g.box('mosaic', *w, 0, .04)
    # the wall behind, from the board up to the third floor's roof: pink, with two gilt posts and the red and gold ball
    b.box('pink', (-5.0, -.75, 10.75), (5.0, .2, 12.36))
    g = Face(b, (0, -.75, 0), (1, 0, 0), (0, -1, 0))
    g.box('hulltrim', -4.1, 4.1, 10.82, 11.05, 0, .05)
    for s in (-1, 1):
        g.box('gild', s * 5.05, s * 4.15, 10.8, 12.3, 0, .1)
        for i in range(12): g.plate('gold', [(s * 4.6 + .13 * math.cos(t) + .22 * (i % 3 - 1), 10.98 + .36 * (i // 3) + .14 * math.sin(t)) for t in [k * math.pi / 3 for k in range(6)]], .1, .15)
        for i in range(9):                                # low gilt relief: towers and waves
            u = s * (.9 + .27 * i); h = .12 + .16 * abs(math.sin(i * 1.7 + 1))
            g.box('gild', u - .1, u + .1, 11.08, 11.12 + h, 0, .05)
    c = V((0, -.85, 11.75))
    b.mesh('paintred', *_disc(c, .52, .12)); b.ball('gold', c + V((0, -.12, 0)), .26, 12, 8)
    for s in (-1, 1): b.ball('gold', c + V((s * .24, -.08, -.55)), .17, 8, 6)
    # the porch roof
    R = Roof(b, (-6.3, -1.95, 6.3, 0.0), (-5.0, -.75, 5.0, 0.0), 9.45, 10.82, sag=.45, lift=.35, run=2.2, horn=(.9, 1.05))
    R.side('front')
    for s, w in ((-1, 'left'), (1, 'right')): R.side(w)
    R.hip('fl', .13); R.hip('fr', .13)
    b.poly('soffit', [(-6.2, -1.9, 9.38), (6.2, -1.9, 9.38), (6.2, .0, 9.38), (-6.2, .0, 9.38)])
    b.box('mosaic', (-4.95, -.25, 9.15), (4.95, 0, 9.4))
    b.box('red', (-5.0, -.7, 9.4), (5.0, 0.0, 10.8))
    # the way in: a platform and steps, doors at the back, lattice side walls, a gilt lintel
    b.box('step', (-4.95, .1, PROM - .1), (4.95, 5.0, 1.75))
    for i in range(3): b.box('step', (-3.75 + .004 * i, -.12 - .33 * i, PROM - .1 - .004 * i), (3.75 - .004 * i, .4, 1.75 - .18 * (i + 1) + .02))
    b.box('dark', (-2.5, 2.6, 1.75), (2.5, 2.7, 4.9))
    for s in (-1, 1):
        b.box('red', (s * 4.95, .3, PROM), (s * 4.85, 2.8, 5.7))
        A, B = V((s * 2.5, 2.4, 1.75)), V((s * 3.85, 1.25, 1.75))
        d = (B - A); n = V((-d.y, d.x, 0)).normalized() * (-.06 if s > 0 else .06)
        b.plate('latt', [A, B, B + UP * 3.0, A + UP * 3.0], n)
        for i in range(5):
            for j in range(9):
                p = A + d * ((i + .5) / 5) + UP * (.18 + .33 * j) + n * (-.2 if False else 1.05)
                u = d.normalized()
                b.plate('ink', [p + u * .1 - UP * .1, p + u * .1 + UP * .1, p - u * .1 + UP * .1, p - u * .1 - UP * .1], n * .15)
        b.box('door', (s * .9, 2.5, 1.75), (s * .98, 2.6, 4.6)); b.box('door', (s * 2.42, 2.45, 1.75), (s * 2.5, 2.6, 4.9))
        b.box('blind', (s * 1.0, 2.55, 1.9), (s * 1.75, 2.6, 4.2))
    b.box('dark', (-4.9, .6, 4.75), (4.9, 2.8, 5.6))
    g = Face(b, (0, .55, 0), (1, 0, 0), (0, -1, 0))
    g.box('ink', -3.6, 3.6, 4.55, 5.2, -.1, .05)
    for i in range(9):
        u = -2.4 + .6 * i
        g.plate('gild', [(u - .28, 4.75), (u, 5.08), (u + .28, 4.75), (u, 4.88)], .05, .09)
    g.box('gild', -3.6, 3.6, 4.5, 4.57, -.1, .1); g.box('gild', -3.6, 3.6, 5.18, 5.24, -.1, .1)
    for i in range(9): g.box('paintred', -3.1 + .75 * i, -3.0 + .75 * i, 5.24, 5.62, 0, .08)
    for s in (-1, 1): dragon(b, s)


def _disc(c, r, t, n=20):
    vs = [c + V((r * math.cos(2 * math.pi * k / n), 0, r * math.sin(2 * math.pi * k / n))) for k in range(n)]
    vs += [v + V((0, -t, 0)) for v in vs]
    return vs, [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(k, k + n, (k + 1) % n + n, (k + 1) % n) for k in range(n)]


def dragon(b, s):
    """a gilt dragon wound about its column, the head out towards the middle."""
    x, y = s * 4.15, .15
    b.lathe('ink', x, y, [(.62, 1.75), (.62, 1.95), (.5, 2.05), (.42, 2.15)], 16)
    b.lathe('mosaic', x, y, [(.27, 2.1), (.27, 5.6)], 14)
    for i in range(9): b.lathe('gild', x, y, [(.27, 2.2 + .38 * i), (.31, 2.25 + .38 * i), (.31, 2.31 + .38 * i), (.27, 2.36 + .38 * i)], 14)
    pts, rad = [], []
    n = 70
    for i in range(n + 1):
        t = i / n
        w = s * (t * 2.6 * 2 * math.pi) - math.pi / 2 - .5 * s
        r = .42 + .06 * math.sin(t * 9)
        pts.append(V((x + r * math.cos(w), y + r * math.sin(w), 2.15 + 2.3 * t))); rad.append(.06 + .15 * min(1, t * 3) * (1 if t < .92 else .9))
    head = [pts[-1] + V(p) for p in ((-s * .25, -.25, .2), (-s * .45, -.45, .3), (-s * .75, -.6, .2), (-s * 1.05, -.7, .02))]
    b.tube('gold', pts + head, rad + [.2, .24, .2, .1], 8)
    for i in range(2, n, 2):                               # the crest along its back
        o = (pts[i] - V((x, y, pts[i].z))).normalized()
        b.tube('gild', [pts[i] + o * rad[i] * .8, pts[i] + o * (rad[i] + .15) + UP * .05], [.05, .01], 4)
    h = head[1]
    for a in (-1, 1):
        b.tube('gild', [h + V((0, a * .1, .15)), h + V((s * .3, a * .22, .5)), h + V((s * .62, a * .26, .62))], [.05, .035, .01], 5)     # horns
        b.tube('gild', [head[3] + V((0, a * .06, .02)), head[3] + V((-s * .25, a * .25, .1)), head[3] + V((-s * .2, a * .5, .25))], [.025, .018, .006], 4)     # whiskers
    b.tube('gold', [h + V((0, 0, -.12)), head[2] + V((0, 0, -.22)), head[3] + V((s * .1, 0, -.2))], [.12, .1, .05], 6)
    b.ball('paintred', head[2] + V((0, -.12, .12)), .06, 6, 5)
    for t, a in ((.35, 0.4), (.6, -1.2), (.85, 2.6)):       # claws
        p = pts[int(n * t)]; o = (p - V((x, y, p.z))).normalized()
        q = p + o * .45 + UP * .1
        b.tube('gold', [p, p + o * .3 - UP * .1, q], [.09, .07, .05], 6)
        for c in (-1, 0, 1): b.tube('gild', [q, q + o * .16 + V((-o.y, o.x, 0)) * .13 * c - UP * .06], [.03, .008], 4)


def pavilion(b, s):
    x, y, r = s * 35.15, 14.5, 3.28
    for dx in (-2.35, 0, 2.35):
        for dy in (-2.35, 0, 2.35):
            if dx or dy: b.lathe('column', x + dx, y + dy, [(.14, DECK), (.14, 16.4)], 12)
    for dx, dy, rx, ry in ((0, -2.35, 1, 0), (0, 2.35, 1, 0), (-2.35, 0, 0, 1), (2.35, 0, 0, 1)):
        a, c = V((x + dx - rx * 2.3, y + dy - ry * 2.3, 0)), V((x + dx + rx * 2.3, y + dy + ry * 2.3, 0))
        n = V((ry * .04, rx * .04, 0))
        b.box('frieze', a - n + UP * 15.65, c + n + UP * 16.35)
        if not (dy < 0 or dx * s < 0): continue
    b.box('glass', (x - 2.0, y - 2.0, DECK + .02), (x + 2.0, y + 2.0, 15.7))
    for i in range(8):
        u = -2.0 + 4.0 * i / 7
        for p in ((x + u, y - 2.02), (x + u, y + 2.02), (x - 2.02, y + u), (x + 2.02, y + u)): b.box('door', (p[0] - .05, p[1] - .05, DECK), (p[0] + .05, p[1] + .05, 15.7))
    b.box('red', (x - 2.06, y - 2.06, DECK), (x + 2.06, y + 2.06, DECK + .55))
    R = Roof(b, (x - r, y - r, x + r, y + r), (x - .16, y - .16, x + .16, y + .16), 16.38, 20.0, sag=.66, lift=.35, run=2.4, horn=(1.0, 1.15), power=2.6)
    for w in ('front', 'back', 'left', 'right'): R.side(w, steps=10)
    for c in ('fl', 'fr', 'bl', 'br'): R.hip(c, .13)
    R.soffit((x - 2.3, y - 2.3, x + 2.3, y + 2.3))
    b.lathe('gold', x, y, [(.34, 19.85), (.36, 20.05), (.2, 20.2), (.26, 20.35), (.14, 20.5)], 14)
    b.lathe('spire', x, y, [(.14, 20.5), (.3, 20.85), (.3, 21.05), (.13, 21.45), (.12, 21.5)], 14)
    b.ball('gold', (x, y, 21.68), .16, 10, 8)
    string(b, [(x, y, 21.9), (x, y, 21.95)], 1, .06)
    # the covered way from the pavilion to the roof house
    P = [V((s * 21.6, 8.95, 0)), V((s * 26, 9.0, 0)), V((s * 30.5, 9.2, 0)), V((s * 32.6, 9.55, 0)), V((s * 34.0, 10.4, 0)), V((s * 34.8, 11.6, 0)), V((s * 35.0, 12.2, 0))]
    Q = [P[0]]
    for i in range(len(P) - 1):                              # smooth the bend
        a, c = P[max(0, i - 1)], P[min(len(P) - 1, i + 2)]
        for k in range(1, 7):
            t = k / 6
            Q.append(.5 * ((2 * P[i]) + (P[i + 1] - a) * t + (2 * a - 5 * P[i] + 4 * P[i + 1] - c) * t * t + (3 * P[i] - a - 3 * P[i + 1] + c) * t ** 3))
    w, top, n = 1.18, .36, 10
    vs, fs, sides = [], [], ([], [])
    for i, p in enumerate(Q):
        d = (Q[min(i + 1, len(Q) - 1)] - Q[max(i - 1, 0)]).normalized(); o = V((-d.y, d.x, 0))
        for k in range(n + 1):
            a = math.pi * k / n
            q = p + o * w * math.cos(a)
            vs.append((q.x, q.y, 15.18 + top * math.sin(a)))
        for j, t in ((0, 1), (1, -1)): sides[j].append(p + o * w * t)
    for i in range(len(Q) - 1):
        for k in range(n):
            a = i * (n + 1) + k; fs.append((a, a + 1, a + n + 2, a + n + 1))
    b.mesh('canopy', vs, fs); b.soft.add('canopy')
    for line in sides:
        b.tube('canopytrim', [p + UP * 15.1 for p in line], .1, 6)
        string(b, [p + UP * 14.96 for p in line], .36)
        L = 0
        for p, q in zip(line, line[1:]):
            L += (q - p).length
            if L > 2.6: L = 0; b.tube('column', [q + UP * DECK, q + UP * 15.2], .045, 6)


def shutters(b, f, u0, u1, v0, v1, gap=.42):
    """the roof house's dark timber wall: posts, upright shutters, a glazed strip above."""
    f.box('timber', u0, u1, v0, v1, -.1, 0)
    f.box('timberhi', u0, u1, v1 - .55, v1 - .45, 0, .06); f.box('timberhi', u0, u1, v0, v0 + .35, 0, .05)
    n = max(1, round((u1 - u0) / gap))
    for i in range(n):
        a = u0 + (u1 - u0) * i / n; w = (u1 - u0) / n
        if i % 4 == 0: f.box('timberhi', a - .06, a + .06, v0, v1, 0, .1)
        f.box('glass' if i % 2 else 'timberhi', a + w * .2, a + w * .8, v0 + .5, v1 - .7, 0, .03)


def lattice_wall(b, f, u0, u1, v0, v1):
    """white with a black pattern of six-sided rings."""
    f.box('latt', u0, u1, v0, v1, 0, .04)
    r = .2
    nu, nv = max(1, round((u1 - u0) / (r * 2.2))), max(1, round((v1 - v0) / (r * 2.2)))
    for i in range(nu):
        for j in range(nv):
            u, v = u0 + (u1 - u0) * (i + .5) / nu, v0 + (v1 - v0) * (j + .5) / nv
            H = [(u + r * math.cos(k * math.pi / 3), v + r * math.sin(k * math.pi / 3)) for k in range(6)]
            f.plate('ink', H, .04, .05); f.plate('latt', [((p - u) * .66 + u, (q - v) * .66 + v) for p, q in H], .05, .06)


def roof_house(b):
    e = 16.62
    x, y0, y1 = 21.4, 5.65, 12.15
    b.box('core', (-x + .1, y0 + .1, DECK), (x - .1, y1 - .1, e + .3)); b.box('core', (-6.4, 4.5, DECK), (6.4, 13.3, e + .3))
    for f, o in ((Face(b, (0, y0, 0), (1, 0, 0), (0, -1, 0)), 1), (Face(b, (0, y1, 0), (-1, 0, 0), (0, 1, 0)), -1)):
        for a, c in ((-x, -6.5), (6.5, x)):
            shutters(b, f, a, c, DECK, e)
            f.b.plate('awning', [f.p(a + .8, 16.35, .05), f.p(c - .3, 16.35, .05), f.p(c - .3, 15.75, 1.0), f.p(a + .8, 15.75, 1.0)], (0, 0, -.05))
            f.box('awning', a + .8, c - .3, 15.6, 15.76, .95, 1.0)
    for f in (Face(b, (0, 4.4, 0), (1, 0, 0), (0, -1, 0)), Face(b, (0, 13.4, 0), (-1, 0, 0), (0, 1, 0))):
        shutters(b, f, -6.5, 6.5, DECK, e)
        f.b.plate('awning2', [f.p(-5.6, 16.3, .05), f.p(5.6, 16.3, .05), f.p(5.6, 15.95, .7), f.p(-5.6, 15.95, .7)], (0, 0, -.05))
    for s in (-1, 1):
        for y0_, y1_ in ((4.4, y0), (y1, 13.4)): b.box('timber', (s * 6.5, y0_, DECK), (s * 6.4, y1_, e))
        f = Face(b, (s * x, MID, 0), (0, s, 0), (s, 0, 0))
        h = (y1 - y0) / 2
        f.box('red', -h, h, DECK, DECK + .6, 0, .05)
        lattice_wall(b, f, -h + .9, -1.15, DECK + .6, e - .1); lattice_wall(b, f, 1.15, h - .9, DECK + .6, e - .1)
        lattice_wall(b, f, -1.15, 1.15, 15.75, e - .1)
        f.box('dark', -1.15, 1.15, DECK, 15.75, 0, .03)
        for u in (-h, -1.2, 1.2, h): f.box('red', u - .09, u + .09, DECK, e, 0, .1)
        for u in (-h + .1, h - .85): f.box('timber', u, u + .75, DECK + .6, e, 0, .05)
    R = Roof(b, (-22.35, 4.3, 22.35, 13.5), (-20.3, 6.35, 20.3, 11.45), e, 18.05, sag=.3, lift=.4, run=2.6, horn=(1.05, 1.2))
    R.side('front'); R.side('back'); R.side('left'); R.side('right')
    for c in ('fl', 'fr', 'bl', 'br'): R.hip(c, .13)
    R.soffit((-x, y0, x, y1))
    b.box('rooftop', (-20.3, 6.35, 17.8), (20.3, 11.45, 18.02))
    ring = [(-20.3, 6.35, 18.12), (20.3, 6.35, 18.12), (20.3, 11.45, 18.12), (-20.3, 11.45, 18.12), (-20.3, 6.35, 18.12)]
    b.tube('gold', ring, .12, 6); string(b, [(a, c, d + .16) for a, c, d in ring], .38, .05)
    pagoda(b, e)


def panels(b, f, u0, u1, v0, v1, w=.86, frieze=.38):
    """a pagoda storey's wall: red-brown panels each with a small cross-shaped lattice, a carved frieze above."""
    f.box('timber', u0, u1, v0, v1, -.1, 0)
    n = max(1, round((u1 - u0) / w)); w = (u1 - u0) / n
    for i in range(n):
        a = u0 + w * i
        f.box('pagodapanel', a + .06, a + w - .06, v0 + .1, v1 - frieze - .08, 0, .03)
        m, v, r = a + w / 2, (v0 + v1 - frieze) / 2, w * .2
        f.plate('ink', [(m - r, v - r), (m + r, v - r), (m + r, v + r), (m - r, v + r)], .03, .04)
        f.box('gild', m - .02, m + .02, v - r * 1.3, v + r * 1.3, .04, .055); f.box('gild', m - r * 1.3, m + r * 1.3, v - .02, v + .02, .04, .055)
    f.box('frieze', u0, u1, v1 - frieze, v1, 0, .04)
    for i in range(n * 2):
        a = u0 + w / 2 * (i + .5)
        f.plate(('gild', 'paintsky', 'paintred')[i % 3], [(a - w * .2, v1 - frieze * .5), (a, v1 - .05), (a + w * .2, v1 - frieze * .5), (a, v1 - frieze + .05)], .04, .06)


def gable(b, face, half, z0, z1, out, slope='tile', lift=1.2, back=None):
    """a gable roof running straight in from a wall line: `face` looks out at the gable, `half` its half width, `out` how
    far the tiles pass the gable wall, `back` how far they run in behind it."""
    prof = [(1, 0), (.8, .11), (.6, .26), (.4, .46), (.2, .71), (0, 1)]         # hollow, as the slope below runs on into it
    pt = lambda k, d, h=0: face.p(k * half, z0 + (z1 - z0) * next(q for p, q in prof if p == abs(k)) + h, d)
    L = [-p for p, _ in prof] + [p for p, _ in prof[-2::-1]]
    # the wall in the gable: pink, a red key pattern
    face.b.plate('pink', [pt(k, 0) for k in L], -face.n * .05)
    h = z1 - z0
    for i in range(-2, 3):
        for j in range(3):
            u, v = i * half * .2, z0 + h * (.13 + .17 * j)
            if abs(u) > half * (.62 - .23 * j): continue
            r = min(half * .1, h * .085)
            face.plate('paintred', [(u - r, v), (u, v + r), (u + r, v), (u, v - r)], .0, .03); face.plate('pink', [(u - r * .5, v), (u, v + r * .5), (u + r * .5, v), (u, v - r * .5)], .03, .04)
    # tiles: ribs down the slope, spaced along the ridge
    n = max(2, round((back + out) / .38))
    for s in (-1, 1):
        vs, fs = [], []
        cols = [(i + q, hh) for i in range(n) for q, hh in ((0, 0), (.5, 0), (.58, .07), (.75, .1), (.92, .07))] + [(n, 0)]
        for q, hh in cols:
            d = out - (out + back) * q / n
            for k, _ in prof: vs.append(pt(s * k, d, hh))
        m = len(prof)
        for i in range(len(cols) - 1):
            for j in range(m - 1):
                a = i * m + j; fs.append((a, a + 1, a + 1 + m, a + m))
        face.b.mesh(slope, vs, fs)
    # the gold boards on the rakes and the ridge with its horn
    for s in (-1, 1):
        P = [pt(s * k, out, .06) for k, _ in prof]
        face.b.tube('gold', P, .13, 6, flat=1.5); string(face.b, [p + face.n * .15 + UP * .1 for p in P], .36, .05)
    run = min(back, 1.3) + out + .3
    ridge = [face.p(0, z1 + .1, -back)] + [face.p(0, z1 + .1 + lift * (.25 * (i / 9) ** 2 + .75 * (i / 9) ** 5), out + .3 - run * (1 - i / 9)) for i in range(10)]
    face.b.tube('gold', ridge, [.12] * 7 + [.13, .1, .07, .02], 6, flat=1.3)
    string(face.b, [p + UP * .2 for p in ridge[1:]], .33, .05)


def pagoda(b, e):
    F = lambda y, s: Face(b, (0, y, 0), (-s, 0, 0), (0, s, 0))                       # s -1 the front, +1 the back
    S = lambda x, s: Face(b, (s * x, MID, 0), (0, s, 0), (s, 0, 0))
    # first roof, over the middle of the house
    R = Roof(b, (-7.42, 2.95, 7.42, 14.85), (-5.1, 5.2, 5.1, 12.6), e, 18.1, sag=.3, lift=.4, run=2.6, horn=(1.0, 1.15))
    R.all(); R.soffit((-6.4, 4.4, 6.4, 13.4))
    # first storey: the middle, and lower wings either side
    z0, z1 = 17.9, 19.92
    b.box('core', (-5.0, 5.3, z0), (5.0, 12.5, 20.3)); b.box('core', (-7.6, 6.7, z0), (7.6, 11.1, 20.3))
    for s in (-1, 1):
        panels(b, F(MID + s * 3.7, s), -5.1, 5.1, z0 + .1, z1)
        for a, c in ((-7.7, -5.1), (5.1, 7.7)): panels(b, F(MID + s * 2.3, s), a, c, z0 + .1, z1)
        panels(b, S(7.7, s), -2.3, 2.3, z0 + .1, z1)
        for x, y in ((5.1, 3.7), (7.7, 2.3)):
            for t in (-1, 1): b.lathe('column', t * x, MID + s * y, [(.14, z0), (.14, z1)], 10)
        for t in (-1, 1): panels(b, Face(b, (t * 5.1, MID + s * 3.0, 0), (0, t, 0), (t, 0, 0)), -.7, .7, z0 + .1, z1, 1.4)
    # second roof: the middle's skirt, and over each wing a skirt with a small gable on it
    z = 19.92
    R = Roof(b, (-6.05, 4.34, 6.05, 13.46), (-3.87, 6.5, 3.87, 11.3), z, 21.42, sag=.3, lift=.4, run=2.4, horn=(.8, 1.05)); R.all(); R.soffit((-5.1, 5.2, 5.1, 12.6))
    W = Roof(b, (-8.7, 5.6, 8.7, 12.2), (-6.4, 7.75, 6.4, 10.05), z - .04, 21.2, sag=.3, lift=.4, run=2.2, horn=(.85, 1.05))
    W.side('left'); W.side('right'); W.side('front', (4.2, 13.2)); W.side('back', (4.2, 13.2))
    for c in ('fl', 'fr', 'bl', 'br'): W.hip(c)
    W.soffit((-7.7, 6.6, 7.7, 11.2), z=z - .08)
    for s in (-1, 1): gable(b, S(6.35, s), 1.2, 21.15, 22.25, .2, lift=1.6, back=2.6)
    # second storey
    z0, z1 = 21.2, 23.25
    b.box('core', (-3.8, 6.55, z0), (3.8, 11.25, 23.3))
    for s in (-1, 1):
        panels(b, F(MID + s * 2.4, s), -3.87, 3.87, z0 + .15, z1); panels(b, S(3.87, s), -2.4, 2.4, z0 + .15, z1)
        for t in (-1, 1): b.lathe('column', t * 3.87, MID + s * 2.4, [(.14, z0), (.14, z1)], 10)
    # top roof: a skirt, and two gables crossing over it
    R = Roof(b, (-5.6, 5.35, 5.6, 12.45), (-2.35, 7.3, 2.35, 10.5), 23.24, 24.62, sag=.35, lift=.45, run=2.6, horn=(1.0, 1.15))
    R.all(); R.soffit((-3.87, 6.5, 3.87, 11.3))
    for s in (-1, 1):
        gable(b, F(MID + s * 1.6, s), 2.35, 24.6, 26.7, .22, lift=1.1, back=1.7); gable(b, S(2.35, s), 1.6, 24.6, 26.3, .22, lift=1.5, back=2.4)
    b.lathe('gold', 0, MID, [(.55, 26.6), (.55, 26.85), (.38, 26.95), (.42, 27.15), (.28, 27.3)], 14)
    b.lathe('spire', 0, MID, [(.28, 27.3), (.27, 27.7), (.42, 28.1), (.42, 28.6), (.24, 28.95), (.24, 29.1), (.16, 29.3), (.09, 31.2)], 14)
    b.ball('gold', (0, MID, 31.28), .13, 10, 8); b.ball('bulb', (0, MID, 31.45), .1, 8, 6)


def truss(b, P, mat='steel', r=.05):
    for p, q in P: b.tube(mat, [p, q], r, 5)


def signs(b):
    # JUMBO: five letters of one stroke width, on a steel frame leaning on struts
    from shapely.geometry import LineString
    from shapely.ops import unary_union
    x0, z0, h, y, w = -20.15, 18.78, 3.07, 6.35, .6
    T = h
    arc = lambda cx, cz, rx, rz, a0, a1, n=12: [(cx + rx * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cz + rz * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]
    r = w / 2
    ring = lambda wd, q: [(r, q), (r, T - q)] + arc(q, T - q, q - r, q - r, 180, 90, 6) + arc(wd - q, T - q, q - r, q - r, 90, 0, 6) + arc(wd - q, q, q - r, q - r, 0, -90, 6) + arc(q, q, q - r, q - r, -90, -180, 6)
    L = [(0, 1.62, [[(1.62 - r, T - r), (1.62 - r, .82)] + arc(.81, .82, .81 - r, .82 - r, 0, -165)]),
         (1.97, 1.72, [[(r, T - r), (r, .82)] + arc(.86, .82, .86 - r, .82 - r, 180, 360) + [(1.72 - r, T - r)]]),
         (4.03, 2.2, [[(r, r), (r, T - r), (1.1, .95), (2.2 - r, T - r), (2.2 - r, r)]]),
         (6.6, 1.65, [[(r, r), (r, T - r), (.95, T - r)] + arc(.95, T - r - .61, .7 - r, .61, 90, -90) + [(r, T - r - 1.22)], [(.95, T - r - 1.22)] + arc(.95, r + .625, .7 - r, .625, 90, -90) + [(r, r)]]),
         (8.6, 1.62, [ring(1.62, .78)])]
    for off, wd, strokes in L:
        g = unary_union([LineString(s).buffer(r, quad_segs=5, cap_style='square' if off != 8.6 else 'round', join_style='round') for s in strokes])
        for mat, gg, d0, d1 in (('ink', g.buffer(.05), 0, .3), ('jumbo', g.buffer(-.02), .3, .36)):
            extrude(b, mat, gg, lambda u, v: V((x0 + off + u, y, z0 + v)), V((0, -1, 0)), d0, d1)
    ys, x1 = y + .15, x0 + 10.3
    R = []
    for i in range(9):
        x = x0 - .1 + (x1 - x0 + .2) * i / 8
        R += [((x, ys, 18.05), (x, ys, 21.9))]
        if i % 2 == 0: R += [((x, ys, 21.6), (x, ys + 2.9, 18.1)), ((x, ys, 19.9), (x, ys + 1.5, 19.85)), ((x, ys, 18.2), (x, ys + 2.9, 18.1))]
        if i < 8:
            xn = x0 - .1 + (x1 - x0 + .2) * (i + 1) / 8
            R += [((x, ys, 18.1 if i % 2 else 21.8), (xn, ys, 21.8 if i % 2 else 18.1))]
    for z in (18.6, 19.7, 20.8, 21.9): R += [((x0 - .1, ys, z), (x1 + .1, ys, z))]
    truss(b, R, r=.045)
    # 珍寶: the two brush characters down a tall frame, traced from their neon
    J = json.load(open(os.path.join(HERE, 'sign_zhenbao.json'), encoding='utf-8'))
    from shapely.geometry import Polygon
    y = 6.1
    for ch, x0, x1, z0, z1 in (('珍', 13.35, 16.5, 23.0, 27.1), ('寶', 13.35, 16.5, 18.5, 22.6)):
        q = lambda u, v: V((x0 + (x1 - x0) * u, y, z0 + (z1 - z0) * v))
        g = unary_union([Polygon(p['pts']).buffer(0) for p in J[ch] if not p['hole']])
        for p in J[ch]:
            if p['hole']: g = g.difference(Polygon(p['pts']).buffer(0))
        for mat, gg, d0, d1 in (('zhenedge', g, 0, .28), ('zhen', g.buffer(-.012), .28, .32)): extrude(b, mat, gg, q, V((0, -1, 0)), d0, d1)
    a, c, yf, yb, R = 12.3, 17.65, 6.3, 11.6, []
    xs = [a, a + (c - a) / 2, c]
    zs = [18.05 + 9.0 * i / 8 for i in range(9)]
    for x in xs:
        R += [((x, yf, 18.0), (x, yf, 27.05)), ((x, yf + .9, 18.0), (x, yf + .9, 26.2)), ((x, yf, 27.05), (x, yb, 22.6)), ((x, yb, 18.0), (x, yb, 22.6)), ((x, yf, 22.5), (x, yb, 22.6)),
              ((x, yf, 18.1), (x, yb, 18.1)), ((x, yf, 18.1), (x, yb, 22.6)), ((x, yf, 22.5), (x, yb, 18.1)), ((x, yf, 22.5), (x, yf + 3, 24.85)), ((x, yf + 3, 24.85), (x, yf + 3, 20.3))]
    for i, z in enumerate(zs):
        R += [((a, yf, z), (c, yf, z))]
        if i < 8 and i % 2 == 0:
            for p, q in ((xs[0], xs[1]), (xs[1], xs[2])): R += [((p, yf, z), (q, yf, zs[i + 2])), ((q, yf, z), (p, yf, zs[i + 2]))]
    for z, yy in ((27.05, yf), (22.6, yb), (24.85, yf + 3), (18.1, yb)): R += [((a, yy, z), (c, yy, z))]
    truss(b, R, r=.05)
    b.box('hull', (8.9, 9.6, 18.0), (12.0, 11.3, 20.6)); b.box('ac', (8.95, 11.4, 18.0), (10.3, 12.2, 19.2))    # the green plant room behind


def extrude(b, mat, g, place, n, d0, d1):
    """a shapely shape stood up in space: its front, and its edges."""
    import shapely
    for poly in (g.geoms if hasattr(g, 'geoms') else [g]):
        if poly.is_empty or poly.area < 1e-6: continue
        poly = shapely.geometry.polygon.orient(poly.simplify(.002))
        tri = shapely.constrained_delaunay_triangles(poly)
        for t in tri.geoms:
            P = [place(*q) + n * d1 for q in list(t.exterior.coords)[:3]]
            if (P[1] - P[0]).cross(P[2] - P[0]).dot(n) < 0: P.reverse()
            b.poly(mat, P); b.poly(mat, [p + n * (d0 - d1) for p in P[::-1]])
        for ring in [poly.exterior, *poly.interiors]:
            c = [place(*q) for q in ring.coords]
            for p, q in zip(c, c[1:]): b.poly(mat, [p + n * d0, q + n * d0, q + n * d1, p + n * d1][::1])


# ── looks ──
DAY = {   # colour, roughness, metal
    'tile': ((.014, .27, .09), .3), 'gold': ((.72, .36, .02), .35), 'goldcap': ((.62, .30, .06), .5), 'gild': ((.66, .40, .10), .4), 'red': ((.52, .025, .03), .5),
    'soffit': ((.16, .03, .025), .7), 'column': ((.30, .015, .025), .4), 'rail': ((.50, .03, .045), .5), 'panel': ((.78, .72, .62), .6), 'cap': ((.86, .86, .84), .5),
    'wall': ((.20, .04, .04), .7), 'redwall': ((.33, .035, .03), .6), 'plaster': ((.74, .71, .74), .7), 'pink': ((.74, .42, .55), .6), 'core': ((.035, .02, .02), .8),
    'glass': ((.02, .025, .03), .08), 'pane': ((.42, .42, .48), .2), 'blind': ((.76, .70, .56), .6), 'frame': ((.20, .15, .15), .5), 'ink': ((.02, .018, .02), .5), 'dark': ((.03, .012, .012), .5),
    'door': ((.17, .02, .02), .5), 'carve': ((.13, .10, .13), .6), 'latt': ((.72, .70, .72), .5), 'screen': ((.36, .05, .025), .6), 'screenhi': ((.52, .12, .04), .6), 'step': ((.17, .025, .02), .6),
    'paintblue': ((.16, .42, .52), .5), 'paintsky': ((.18, .48, .74), .5), 'paintnavy': ((.02, .03, .15), .5), 'paintpale': ((.62, .74, .80), .5), 'paintred': ((.42, .02, .03), .5),
    'mosaic': ((.07, .10, .10), .5), 'frieze': ((.10, .16, .16), .6), 'timber': ((.085, .035, .035), .7), 'timberhi': ((.17, .075, .07), .6), 'pagodapanel': ((.20, .055, .06), .6),
    'awning': ((.015, .06, .32), .6), 'awning2': ((.16, .03, .07), .6), 'hull': ((.012, .135, .06), .45), 'hulldeck': ((.03, .12, .07), .7), 'hulltrim': ((.06, .32, .20), .5),
    'promdeck': ((.24, .19, .14), .8), 'deck': ((.16, .11, .09), .8), 'stage': ((.30, .27, .22), .8), 'rooftop': ((.55, .50, .42), .8), 'rubber': ((.015, .015, .016), .8),
    'canopy': ((.30, .42, .28), .5), 'canopytrim': ((.25, .55, .50), .5), 'spire': ((.60, .015, .03), .3), 'white': ((.85, .84, .80), .4), 'steel': ((.72, .74, .76), .45),
    'jumbo': ((.10, .56, .46), .4), 'zhen': ((.55, .30, .12), .5), 'zhenedge': ((.36, .10, .03), .5), 'board': ((.44, .012, .035), .45), 'letter': ((.86, .74, .42), .4),
    'petal': ((.80, .52, .18), .5), 'petal2': ((.70, .22, .12), .6), 'leaf': ((.03, .13, .035), .8), 'pot': ((.28, .10, .05), .7),
    'pinkwall': ((.72, .42, .52), .55), 'whitewall': ((.70, .72, .74), .55), 'bluewall': ((.55, .68, .76), .55), 'greenwall': ((.09, .19, .035), .6), 'greenframe': ((.03, .13, .045), .6), 'greenroof': ((.12, .24, .06), .6),
    'greentin': ((.03, .36, .14), .45), 'whitetin': ((.72, .72, .70), .45), 'tinroof': ((.34, .36, .38), .5), 'shelf': ((.30, .23, .17), .75), 'brownroof': ((.06, .03, .025), .6), 'alu': ((.62, .65, .68), .35), 'alupanel': ((.36, .38, .36), .6),
    'kitchen': ((.05, .06, .065), .12), 'kitchen2': ((.035, .04, .045), .12), 'kitchen3': ((.02, .022, .024), .3), 'tubelight': ((.30, .33, .33), .3),
    'ac': ((.66, .66, .60), .5), 'tarp': ((.012, .20, .14), .6), 'tread': ((.22, .20, .17), .8), 'shutterred': ((.20, .03, .03), .5), 'shuttergreen': ((.02, .10, .045), .5),
    'globe': ((.88, .88, .86), .25), 'amber': ((.62, .22, .03), .2), 'bulb': ((.80, .62, .36), .3), 'glowred': ((.45, .02, .02), .4)}
METAL = {'gold': .35, 'gild': .3, 'goldcap': .2}
GREY = {'glass': .06, 'dark': .05, 'core': .05, 'ink': .10, 'rubber': .07, 'blind': .62, 'panel': .66, 'cap': .72, 'latt': .66, 'tile': .30, 'gold': .52, 'gild': .5, 'jumbo': .24, 'zhen': .24, 'zhenedge': .2, 'letter': .7, 'board': .24,
        'globe': .75, 'bulb': .7, 'steel': .55, 'hull': .26, 'column': .28, 'red': .3, 'rail': .34, 'timber': .2, 'spire': .3}


def materials(look, age=1.0):
    out = {}
    for n, (c, r) in DAY.items():
        if look == 'grey':
            lum = .3 * c[0] + .6 * c[1] + .1 * c[2]
            g = GREY.get(n, .2 + .42 * lum ** .55)       # the day colour's own lightness, evened out
            out[n] = K.material(n, (g, g, g * 1.02), .55 if n != 'glass' else .15)
        else:
            out[n] = K.material(n, c, r, METAL.get(n, 0), coat=.25 if n == 'tile' else 0)
    if look == 'night': night.glow(out)
    if look != 'grey': ship_age.age(out, age)
    return out


def build(look='grey', age=1.0):
    sc = K.reset_scene(48)
    coll = bpy.data.collections.new('Jumbo'); sc.collection.children.link(coll)
    b = Batch()
    hull(b); ground_floor(b); second_floor(b); third_floor(b); entrance(b); roof_house(b); signs(b)
    for s in (-1, 1): pavilion(b, s)
    back(b, F1, F2, F3, DECK, PROM, DEEP)
    M = materials(look, age)
    b.write(M, coll)
    K.FONTS['brush'] = BRUSH
    front = lambda x, z, y=-.41: K.on_plane((x, y, z), (1, 0, 0), (0, 0, 1))
    for i, ch in enumerate('舫鮮海寶珍'):
        K.letters(ch, 'brush', 1.4, front(-3.0 + 1.52 * i, 7.7), M['letter'], coll, 'Board ' + ch, width=1.32)
    K.letters('JUMBO FLOATING RESTAURANT', BOLD, .3, front(-.02, 6.63), M['letter'], coll, 'Board Latin', width=7.75)
    K.letters('A48V', BOLD, .5, K.on_plane((-37.87, .75, 1.25), (0, -1, 0), (0, 0, 1)), M['cap'], coll, 'Number', width=1.5)
    if look == 'night':
        L = bpy.data.collections.new('Night lamps'); sc.collection.children.link(L)
        night.lights(coll.objects, L, F1, F2, F3, DECK, PROM, MID); night.dusk(sc)
    return coll


# ── pictures ──
VIEWS = {   # look from, metres across, target, size
    'front': ((0, -1, 0), 84, (0, 0, 14.6), (2400, 1040)), 'back': ((0, 1, 0), 84, (0, 0, 14.6), (2400, 1040)),
    'left': ((-1, 0, 0), 33, (0, 8.6, 14.6), (900, 1040)), 'right': ((1, 0, 0), 33, (0, 8.6, 14.6), (900, 1040)),
    'top': ((0, 0, 1), 84, (0, 7.4, 0), (2400, 760)),
    'a_front_left': ((-.62, -.72, .42), 82, (0, 8, 11.5), (1600, 1000)), 'a_front_right': ((.62, -.72, .42), 82, (0, 8, 11.5), (1600, 1000)),
    'a_back_left': ((-.62, .72, .42), 82, (0, 8, 11.5), (1600, 1000)), 'a_back_right': ((.62, .72, .42), 82, (0, 8, 11.5), (1600, 1000)),
    'entrance': ((-.25, -1, .12), 17, (0, 0, 7.0), (1200, 1000)), 'corner': ((-.7, -.75, .35), 22, (-33, 1, 7.5), (1200, 1000)), 'pagoda': ((-.45, -.85, .32), 26, (0, 6, 23.2), (1200, 1000)),
    'tin': ((.35, 1, .22), 24, (17, 19, 7.6), (1200, 1000)),
    'game': ((1, -1, .816), 80, (0, 7, 11), (1600, 1200))}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--look', default='grey'); ap.add_argument('--out', default=os.path.join(HERE, 'out')); ap.add_argument('--only'); ap.add_argument('--samples', type=int, default=48); ap.add_argument('--save', action='store_true'); ap.add_argument('--scale', type=float, default=1.0); ap.add_argument('--age', type=float, default=1.0)
    a = ap.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else None)
    coll = build(a.look, a.age)
    os.makedirs(a.out, exist_ok=True)
    tri = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in coll.objects)
    print('objects', len(coll.objects), 'triangles', tri)
    if a.save:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(a.out, f'jumbo_{a.look}.blend'), compress=True)
        for o in coll.objects: o.select_set(True)
        cut = []                                             # a .glb cannot hold the ageing: plain colours for it
        for m in bpy.data.materials:
            if m.use_nodes and 'Principled BSDF' in m.node_tree.nodes:
                i = m.node_tree.nodes['Principled BSDF'].inputs['Base Color']
                for l in list(i.links): cut.append((m, l.from_socket, i)); m.node_tree.links.remove(l)
        bpy.ops.export_scene.gltf(filepath=os.path.join(a.out, f'jumbo_{a.look}.glb'), use_selection=True, export_draco_mesh_compression_enable=False)
        for m, p, i in cut: m.node_tree.links.new(p, i)
    if a.only == 'none': return
    sc = bpy.context.scene
    sc.cycles.samples = a.samples; sc.cycles.max_bounces = 4
    water = night.water() if a.look == 'night' else K.material('Water', (.30, .33, .35) if a.look == 'grey' else (.05, .13, .13), .35)
    stage = K.stage(60, water)
    stage.objects['Floor'].scale = (5, 5, 1)
    stage.objects['Sun'].rotation_euler = (V((.45, .75, -1.0))).to_track_quat('-Z', 'Y').to_euler(); stage.objects['Sun'].data.energy = 2.6; stage.objects['Sun'].data.angle = math.radians(4)
    stage.objects['Fill'].rotation_euler = (V((-.7, .5, -.6))).to_track_quat('-Z', 'Y').to_euler()
    if a.look == 'night':
        for o in list(stage.objects):
            if o.type == 'LIGHT': bpy.data.objects.remove(o)
    for n, (look, w, t, size) in VIEWS.items():
        if a.only and n not in a.only.split(','): continue
        d = V(look).normalized()
        if a.look != 'night': stage.objects['Sun'].rotation_euler = (V((.45, -.75 if look[1] > 0 else .75, -1.0))).to_track_quat('-Z', 'Y').to_euler()
        cam_t = V(t) + d * 60                                 # the kit's camera stands 30 m off: too near for a ship
        K.shoot(os.path.join(a.out, f'{a.look}_{n}.png'), look, w, cam_t if n != 'top' else V((t[0], t[1], 60)), tuple(round(s * a.scale) for s in size))
        if a.look == 'night': night.bloom(os.path.join(a.out, f'night_{n}.png'), a.scale)


if __name__ == '__main__':
    main()
