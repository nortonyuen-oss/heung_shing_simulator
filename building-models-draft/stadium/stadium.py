"""香城大球場 (after the Hong Kong Stadium of 1994, So Kon Po): two arches of 244 m carry two white membrane roofs over green stands.

python stadium.py [--look grey|day|night] [--out DIR] [--only view,view] [--samples 40] [--scale 1] [--save]

True to scale, in metres, on a lot of 200 x 260 (ten tiles by thirteen). Z up from the street, the entrance faces -Y. How it was measured: README.md."""
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', 'shuntak'), os.path.join(HERE, '..', 'harbourcity')]
import ferry as F
import city as C
import looks
import paint
import boat_kit as B
import vehicle_kit as K
from mathutils import Vector as V
from ship_kit import Batch, Face

WID, LEN = 200.0, 260.0; CX, CY = 100.0, 138.0              # the lot; the centre spot. u and v are measured from there
PZ, CZ = 3.0, 8.5                                           # the pitch; the concourse at the top of the great steps
HU, HV, RC = 39.3, 70.0, 9.0                                # half the turf with its track, its rounded corners
ROW, N0 = .90, 14                                           # the lower tier, all the way round
OFF = 3 + ROW * N0; LOW = PZ + .9 + .33 * N0                # its outer edge, its top
NB = 30                                                     # rows of the end stand at the back
U0, Z0, UP = 49.5, 14.2, .56                                # the upper tiers: inner edge, its height, rise a row
VE = 84.0                                                   # where the side stands and the roofs end
BAYS = 17                                                   # of a roof
FEET, LEAN, CROWN = (-122.5, 119.0), (30.5, 40.4), 57.0     # an arch: its feet, its distance from the middle at the foot and at the top, its height
P = lambda u, v, z: (CX + u, CY + v, z)

DAY = {'turf': ((.085, .21, .035), .95), 'turf2': ((.070, .175, .03), .95), 'line': ((.80, .82, .80), .8), 'track': ((.045, .05, .055), .9), 'seat': ((.026, .105, .078), .5), 'seat2': ((.036, .13, .097), .5), 'tread': ((.40, .40, .38), .85), 'aisle': ((.56, .53, .44), .85), 'fascia': ((.60, .60, .57), .6), 'wall': ((.52, .51, .47), .7), 'tile': ((.58, .56, .51), .6),
       'membrane': ((.60, .60, .58), .5), 'membrane2': ((.52, .52, .50), .5), 'under': ((.62, .58, .42), .7), 'truss': ((.76, .77, .77), .4), 'pylon': ((.66, .68, .70), .5), 'step': ((.56, .53, .44), .85), 'riser': ((.43, .41, .35), .9), 'floor': ((.50, .47, .42), .9), 'brick': ((.34, .13, .08), .9), 'red': ((.52, .035, .02), .45), 'redrail': ((.60, .03, .03), .35),
       'white': ((.74, .75, .75), .45), 'glass': ((.05, .16, .14), .08), 'glass2': ((.07, .20, .17), .08), 'mull': ((.55, .57, .57), .4), 'dark': ((.035, .04, .045), .5), 'screen': ((.015, .02, .03), .25), 'steel': ((.34, .35, .36), .45), 'rail': ((.60, .62, .62), .4), 'grass': ((.085, .17, .04), .95), 'net': ((.78, .78, .78), .7), 'lampglass': ((.80, .82, .80), .3), 'flood': ((.86, .90, .92), .25), 'louvre': ((.05, .055, .06), .5),
       'ring1': ((.03, .20, .55), .35), 'ring2': ((.02, .30, .12), .35), 'ring3': ((.75, .30, .02), .35), 'ring4': ((.55, .03, .03), .35), 'ring5': ((.38, .40, .42), .35), 'banner': ((.55, .03, .03), .7), 'deck': ((.48, .47, .44), .8), 'pod': ((.42, .42, .40), .6), 'shop': ((.1, .1, .1), .3)}
DAY.update({f'{n}_{k}': DAY[n] for n in ('glass', 'glass2') for k in looks.LIT})

out = lambda v: 89.0 - 29.0 * (abs(v) / VE) ** 2.1          # the outer edge of a side stand
inn = lambda v: U0 - 2.5 * (abs(v) / VE) ** 2
ztop = lambda v: Z0 + UP * int((out(v) - inn(v)) / ROW)
wall = lambda u: -100.0 - 9.0 * (u / 78) ** 2               # the red wall at the head of the steps


def arch(v, s):
    """the middle line of an arch's truss."""
    a, c = FEET; t = min(1, max(0, (v - a) / (c - a))); base = 10.5 + 9.5 * t; h = base + (CROWN - 15) * (1 - abs(2 * t - 1) ** 2.35); k = (h - base) / (CROWN - 15)
    return V((CX + s * (LEAN[0] + (LEAN[1] - LEAN[0]) * k), CY + v, h))


def ring(off, n=7):
    """the turf's outline, grown by off: closed, always the same number of points."""
    r = RC + off; cu, cv = HU - RC, HV - RC; pts = []
    for (sx, sy), a0 in (((1, -1), -90), ((1, 1), 0), ((-1, 1), 90), ((-1, -1), 180)): pts += [(sx * cu + r * math.cos(math.radians(a0 + 90 * k / n)), sy * cv + r * math.sin(math.radians(a0 + 90 * k / n))) for k in range(n + 1)]
    full = []
    for k, q in enumerate(pts):
        w = pts[(k + 1) % len(pts)]; d = math.dist(q, w); m = {7: 5, 15: 8, 23: 5, 31: 8}.get(k, 1); full += [(q[0] + (w[0] - q[0]) * i / m, q[1] + (w[1] - q[1]) * i / m) for i in range(m)]
    return full


SEATS = []                                                  # every stretch of seats, for the crowd: from, to, which way they face


def row(b, a, c, z, rise, seats, mat='seat'):
    """one row between two lines of points (inner a, outer c): the riser, the tread, and the seats on the stretches named in seats."""
    for i in range(len(a) - 1):
        b.poly('tread', [P(*a[i], z - rise), P(*a[i + 1], z - rise), P(*a[i + 1], z), P(*a[i], z)]); b.poly('tread', [P(*a[i], z), P(*a[i + 1], z), P(*c[i + 1], z), P(*c[i], z)])
        L = math.dist(a[i], a[i + 1]); g = min(.5, .62 / max(L, .1)); m = lambda p, q, t: (p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t)
        if not seats[i]: continue
        t0, t1 = (g if seats[i] & 2 else 0), 1 - (g if seats[i] & 4 else 0)
        if t1 - t0 < .05: continue
        f0, f1, k0, k1 = m(m(a[i], a[i + 1], t0), m(c[i], c[i + 1], t0), .42), m(m(a[i], a[i + 1], t1), m(c[i], c[i + 1], t1), .42), m(m(a[i], a[i + 1], t0), m(c[i], c[i + 1], t0), .86), m(m(a[i], a[i + 1], t1), m(c[i], c[i + 1], t1), .86); s, h = z + .40, z + .78
        q0, q1 = m(f0, k0, .5), m(f1, k1, .5); SEATS.append((P(*q0, s), P(*q1, s), math.atan2(f0[1] - k0[1], f0[0] - k0[0])))
        b.poly(mat, [P(*f0, z + .22), P(*f1, z + .22), P(*f1, s), P(*f0, s)]); b.poly(mat, [P(*f0, s), P(*f1, s), P(*k1, s), P(*k0, s)]); b.poly(mat + '2' if mat == 'seat' else mat, [P(*k0, s), P(*k1, s), P(*k1, h), P(*k0, h)])
        b.poly(mat, [P(*k0, h), P(*k1, h), P(*m(k1, f1, -.2), h), P(*m(k0, f0, -.2), h)])
        for p, q, e in ((f0, k0, t0), (f1, k1, t1)): b.poly(mat, [P(*p, z + .2), P(*q, z + .2), P(*q, h), P(*p, s)])


def pitch(b):
    o = ring(0); b.poly('track', [P(*q, PZ - .05) for q in o]); inner = ring(-4.2, 7)
    for k in range(18):
        v0, v1 = -HV + 4.2 + (2 * HV - 8.4) * k / 18, -HV + 4.2 + (2 * HV - 8.4) * (k + 1) / 18; b.poly('turf' if k % 2 else 'turf2', [P(-35.1, v0, PZ), P(35.1, v0, PZ), P(35.1, v1, PZ), P(-35.1, v1, PZ)])
    w = .09; z = PZ + .03; L = lambda u0, v0, u1, v1: b.poly('line', [P(min(u0, u1) - w, min(v0, v1) - w, z), P(max(u0, u1) + w, min(v0, v1) - w, z), P(max(u0, u1) + w, max(v0, v1) + w, z), P(min(u0, u1) - w, max(v0, v1) + w, z)])
    def arc(u, v, r, a0, a1, n=36):
        for k in range(n): t0, t1 = (math.radians(a0 + (a1 - a0) * (k + e) / n) for e in (0, 1)); b.poly('line', [P(u + (r + e) * math.cos(t), v + (r + e) * math.sin(t), z) for t, e in ((t0, w), (t1, w), (t1, -w), (t0, -w))])
    for s in (-1, 1): L(s * 34, -52.5, s * 34, 52.5); L(-34, s * 52.5, 34, s * 52.5)
    L(-34, 0, 34, 0); arc(0, 0, 9.15, 0, 360); arc(0, 0, .25, 0, 360, 8)
    for s in (-1, 1):
        for h, d in ((20.16, 16.5), (9.16, 5.5)): L(-h, s * 52.5, -h, s * (52.5 - d)); L(h, s * 52.5, h, s * (52.5 - d)); L(-h, s * (52.5 - d), h, s * (52.5 - d))
        arc(0, s * 41.5, 9.15, -90 * s - 53, -90 * s + 53, 12); arc(0, s * 41.5, .2, 0, 360, 8)
        for u in (-3.66, 3.66): b.tube('white', [P(u, s * 52.6, PZ), P(u, s * 52.6, PZ + 2.44)], .1, 6); b.tube('net', [P(u, s * 52.6, PZ + 2.44), P(u, s * 54.6, PZ)], .04, 4)
        b.tube('white', [P(-3.66, s * 52.6, PZ + 2.44), P(3.66, s * 52.6, PZ + 2.44)], .1, 6)
        for k in range(9): u = -3.66 + 7.32 * k / 8; b.tube('net', [P(u, s * 52.6, PZ + 2.4), P(u, s * 54.6, PZ + .05)], .02, 3)
    for s in (-1, 1): b.box('dark', P(s * 36.6 - .9, -12 - 3.2, PZ), P(s * 36.6 + .9, -12 + 3.2, PZ + 2.0)); b.box('dark', P(s * 36.6 - .9, 12 - 3.2, PZ), P(s * 36.6 + .9, 12 + 3.2, PZ + 2.0)) if s < 0 else None
    for q, w2 in zip(o, o[1:] + o[:1]): b.poly('fascia', [P(*q, PZ - .05), P(*w2, PZ - .05), P(*w2, PZ + 1.0), P(*q, PZ + 1.0)])


def lower(b):
    """the lower tier, round the whole turf; the end stand at the back goes on upward."""
    n = len(ring(0)); aisle = [0] * n
    for k in range(n): aisle[k] = 7                                                              # every stretch of the outline is a block, a stair at both ends
    short = [math.dist(a, c) < 6 for a, c in zip(ring(8), ring(8)[1:] + ring(8)[:1])]
    for k in range(n): aisle[k] = (1 | 2 * (k % 3 == 0) | 4 * (k % 3 == 2)) if short[k] else 7
    shut = lambda q: q + q[:1]; front = ring(3); base = ring(0)
    for a, c, a2, c2 in zip(base, shut(base)[1:], front, shut(front)[1:]): b.poly('floor', [P(*a, PZ + .9), P(*c, PZ + .9), P(*c2, PZ + .9), P(*a2, PZ + .9)])
    for r in range(N0): row(b, shut(ring(3 + ROW * r)), shut(ring(3 + ROW * (r + 1))), PZ + .9 + .33 * (r + 1), .33, aisle)
    b.tube('rail', [P(*q, PZ + 1.9) for q in shut(ring(.3))], .05, 4)
    # the end stand
    v0 = HV + OFF + 2.2; w = lambda r: 43 + r * .22; cuts = [-1, -.72, -.44, -.15, .15, .44, .72, 1]; z = LOW + 1.1
    line = lambda r: [(w(r) * c, v0 + ROW * r) for c in cuts]
    b.poly('floor', [P(-52, HV + OFF - 12, LOW), P(52, HV + OFF - 12, LOW), P(52, v0, LOW), P(-52, v0, LOW)]) if 0 else None
    b.box('floor', P(-44, HV + OFF, LOW - .4), P(44, v0, LOW)); a = line(0); b.poly('fascia', [P(*a[0], LOW), P(*a[-1], LOW), P(*a[-1], z), P(*a[0], z)])
    for r in range(NB): row(b, line(r), line(r + 1), z + .48 * (r + 1), .48, [7] * 7)
    top = z + .48 * NB; vb = v0 + ROW * NB
    for k, c in enumerate(cuts[1:-1]):                                                          # the ways in, half-way up
        u = w(11) * c; vv = v0 + ROW * 9; zz = z + .48 * 10; b.box('fascia', P(u - 1.5, vv, zz - 1), P(u + 1.5, vv + 4.0, zz + 2.5)); b.box('dark', P(u - 1.0, vv - .05, zz + .1), P(u + 1.0, vv + .2, zz + 2.1))
    b.box('tile', P(-w(NB), vb, 0), P(w(NB), vb + .6, top + 1.2)); b.box('floor', P(-w(NB) + 4, vb + .6, top - .6), P(w(NB) - 4, vb + 8, top)); b.box('wall', P(-w(NB) + 5, vb + .6, 0), P(w(NB) - 5, vb + 7.4, top - .6)); C.fence(b, P(-w(NB) + 4, vb + 7.8, 0)[:2], P(w(NB) - 4, vb + 7.8, 0)[:2], top, 'rail')
    for s in (-1, 1): b.poly('tile', [P(s * w(0), v0, LOW - 6), P(s * w(NB), vb + .6, LOW - 6), P(s * w(NB), vb + .6, top + .9), P(s * w(0), v0, z + .9)]); b.tube('rail', [P(s * w(0), v0, z + 1.5), P(s * w(NB), vb, top + 1.5)], .06, 4)
    for s in (-1, 1):                                                                           # the two screens
        u = s * 12.2; b.box('pod', P(u - 9.2, vb + 1.2, top + 2.2), P(u + 9.2, vb + 3.6, top + 12.2)); b.box('screen', P(u - 8.4, vb + 1.1, top + 3.4), P(u + 8.4, vb + 1.25, top + 11.2)); b.box('white', P(u - 9.5, vb + .8, top + 12.0), P(u + 9.5, vb + 4.0, top + 12.5))
        for q in (-6, 6): b.box('steel', P(u + q - .35, vb + 2, top - .5), P(u + q + .35, vb + 3, top + 2.4))
    b.box('white', P(-2.2, vb + 1.2, top + 1), P(2.2, vb + 3.2, top + 7.5)); b.box('white', P(-34, vb + .9, top + 1.1), P(-23.5, vb + 2.2, top + 3.2)); b.box('white', P(23.5, vb + .9, top + 1.1), P(34, vb + 2.2, top + 3.2))


def upper(b, s, late):
    """a side's upper tier: rows parallel to the touchline, cut by the curve of the outer wall; under it the boxes, behind it the decks and their raking columns."""
    M = 34; vs = [-VE + 2 * VE * k / M for k in range(M + 1)]; n = int((out(0) - inn(0)) / ROW)
    flip = (lambda q: q) if s > 0 else (lambda q: q[::-1])
    for r in range(n):
        ok = [v for v in vs if out(v) - inn(v) >= ROW * (r + 1) - 1e-6]
        if len(ok) < 2: continue
        e = ok[-1]; a, c = [[(s * (inn(v) + ROW * (r + q)), v) for v in ok] for q in (0, 1)]; row(b, a, c, Z0 + UP * (r + 1), UP, [1 | 2 * (k % 2 == 0) | 4 * (k % 2 == 1) for k in range((len(vs) - len(ok)) // 2, (len(vs) - len(ok)) // 2 + len(ok) - 1)])
    for v0, v1 in zip(vs, vs[1:]):
        A = lambda v, d, z: P(s * (inn(v) + d), v, z); O = lambda v, d, z: P(s * (out(v) + d), v, z); q = b.poly
        q('fascia', [A(v0, -.5, Z0 - 1.9), A(v1, -.5, Z0 - 1.9), A(v1, -.5, Z0 + 1.0), A(v0, -.5, Z0 + 1.0)]); q('fascia', [A(v0, -.5, Z0 + 1.0), A(v1, -.5, Z0 + 1.0), A(v1, 0, Z0 + 1.0), A(v0, 0, Z0 + 1.0)]); q('tread', [A(v0, 0, Z0 + 1), A(v1, 0, Z0 + 1), A(v1, 0, Z0), A(v0, 0, Z0)]); q('wall', [A(v0, -.5, Z0 - 1.9), A(v1, -.5, Z0 - 1.9), A(v1, 8, Z0 - 1.9), A(v0, 8, Z0 - 1.9)])
        lit = late.random() < .8; q('glass_warm' if lit else 'glass', [A(v0, 5.2, LOW), A(v1, 5.2, LOW), A(v1, 5.2, Z0 - 1.9), A(v0, 5.2, Z0 - 1.9)]); b.tube('mull', [A(v0, 5.1, LOW), A(v0, 5.1, Z0 - 1.9)], .12, 4); q('floor', [A(v0, -2, LOW), A(v1, -2, LOW), A(v1, 5.3, LOW), A(v0, 5.3, LOW)])
        # the outside
        t0, t1 = ztop(v0), ztop(v1); q('tile', [O(v0, .1, max(t0, t1) - 2.4), O(v1, .1, max(t0, t1) - 2.4), O(v1, .1, t1 + 1.5), O(v0, .1, t0 + 1.5)]); q('wall', [O(v0, -5, 0), O(v1, -5, 0), O(v1, -5, t1 - 2), O(v0, -5, t0 - 2)]); m = (t0 + t1) / 2
        for z in (CZ + .05, 15.0, 21.5, 28.0):
            if z > m - 3.2: continue
            q('floor', [O(v0, -5, z), O(v1, -5, z), O(v1, .5, z), O(v0, .5, z)]); q('wall', [O(v0, -5, z - .5), O(v1, -5, z - .5), O(v1, .5, z - .5), O(v0, .5, z - .5)]); q('tile', [O(v0, .5, z - .5), O(v1, .5, z - .5), O(v1, .5, z + 1.15), O(v0, .5, z + 1.15)]); q('tile', [O(v0, .25, z), O(v1, .25, z), O(v1, .25, z + 1.15), O(v0, .25, z + 1.15)]); q('fascia', [O(v0, .25, z + 1.15), O(v1, .25, z + 1.15), O(v1, .5, z + 1.15), O(v0, .5, z + 1.15)])
        for z in (.2, CZ + .15, 15.1, 21.6):
            if z < m - 6: k = late.random(); q('glass2_cool' if k < .35 else 'glass2_warm' if k < .6 else 'glass2', [O(v0 * .9 + v1 * .1, -4.9, z), O(v0 * .1 + v1 * .9, -4.9, z), O(v0 * .1 + v1 * .9, -4.9, z + 3.1), O(v0 * .9 + v1 * .1, -4.9, z + 3.1)])
    b.box('floor', P(min(s * 54.5, s * 60), -VE + .5, LOW - 1.2), P(max(s * 54.5, s * 60), VE - .5, LOW - .12))
    for k in range(0, M + 1, 2):
        v = vs[k]; t = ztop(v); u = out(v)
        for d in (-.45, .45): b.poly('wall', [P(s * (u - 5), v + d, 0), P(s * (u + 1.2), v + d, 0), P(s * (u + 1.2), v + d, t - .8), P(s * (u + 3.4), v + d, t + 3.2), P(s * (u + 2.2), v + d, t + 3.2), P(s * (u - 5), v + d, t - 2.6)][::1 if d * s > 0 else -1])
        b.poly('wall', [P(s * (u + 1.2), v - .45, 0), P(s * (u + 1.2), v + .45, 0), P(s * (u + 1.2), v + .45, t - .8), P(s * (u + 1.2), v - .45, t - .8)]); b.poly('wall', [P(s * (u + 1.2), v - .45, t - .8), P(s * (u + 1.2), v + .45, t - .8), P(s * (u + 3.4), v + .45, t + 3.2), P(s * (u + 3.4), v - .45, t + 3.2)])
    for e in (-1, 1):                                                                           # the two ends, cut off on a slant
        v = e * VE; t = ztop(v); b.poly('tile', [P(s * (inn(v) - .5), v, CZ - 3), P(s * (out(v) + .5), v, 0), P(s * (out(v) + .5), v, t + 1.5), P(s * inn(v), v, Z0 + 1.2)]); b.tube('rail', [P(s * inn(v), v, Z0 + 2.0), P(s * out(v), v, t + 2.3)], .07, 4)
        for z in (CZ + .2, 14.6): b.box('dark', P(min(s * (inn(v) + 4), s * (inn(v) + 7)), v - .15, z), P(max(s * (inn(v) + 4), s * (inn(v) + 7)), v + .15, z + 2.5))


def skin(v, t, s):
    """a point of a roof: t 0 at the arch, 1 at the outer edge, which hangs lower toward the ends."""
    a = arch(v, s); o = V(P(s * (out(v) + 4.2), v * 1.03, ztop(v) + 3.6 - 1.5 * (abs(v) / VE) ** 2)); q = a.lerp(o, t); q.z += 4.0 * (1 - abs(2 * t - 1) ** 2) * (1 - .35 * (abs(v) / VE) ** 2); return q


def roof(b, s):
    J, I = 10, 6; step = 2 * VE / BAYS
    for k in range(BAYS):
        v0 = -VE + step * k
        def at(i, j, dz=0): f = i / I; q = skin(v0 + step * f, .03 + .97 * j / J, s); q.z += dz + .95 * (1 - f) - 1.5 * math.sin(math.pi * f) * math.sin(math.pi * min(1, .15 + .85 * j / J)) ** .5; return q
        for i in range(I):
            for j in range(J): e, f, g, h = at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1); [(b.poly('membrane' if i else 'membrane2', tri), b.poly('under', [q - V((0, 0, .2)) for q in tri[::-1]])) for tri in ((e, f, g), (e, g, h))]
        for j in range(J): b.poly('membrane', [at(0, j), at(0, j + 1), at(0, j + 1, -.95), at(0, j, -.95)])                               # the lap over the next bay
    for k in range(BAYS + 1):                                                                    # ribs under it, and the ladder along the outer edge
        v = -VE + step * k; hi = [skin(v, t / 9, s) - V((0, 0, 1.5)) for t in range(10)]; lo = [skin(v, (t + .5) / 9, s) - V((0, 0, 2.6 * math.sin(math.pi * (t + .5) / 9) ** .6 + 1.5)) for t in range(9)]; b.tube('truss', hi, .17, 5); b.tube('truss', lo, .15, 5)
        for t in range(9): b.tube('truss', [hi[t], lo[t], hi[t + 1]], .08, 4, False)
        if k < BAYS:
            w = v + step; a, c = skin(v, 1, s), skin(w, 1, s); d = V((0, 0, 2.3)); i0, i1 = skin(v, .93, s) - d, skin(w, .93, s) - d; b.tube('truss', [a, c], .2, 5); b.tube('truss', [i0, i1], .17, 5); b.tube('truss', [a, i0], .1, 4); b.tube('truss', [a, (i0 + i1) / 2, c], .1, 4)
            for t in (.28, .62): b.tube('truss', [skin(v, t, s) - V((0, 0, 1.7)), skin(w, t, s) - V((0, 0, 1.7))], .1, 4)
    for v in (-VE, VE): b.tube('truss', [skin(v, t / 12, s) + V((0, 0, .1)) for t in range(13)], .22, 6)


def span(b, s):
    """an arch: three chords and the lacing between them, drawn in to a point at the feet, on tall concrete pylons at the front."""
    N = 52; a, c = FEET; mid = [arch(a + (c - a) * (.5 - .5 * math.cos(math.pi * k / N)), s) for k in range(N + 1)]; lean = V((LEAN[1] - LEAN[0], 0, CROWN - 15)); lean = V((s * lean.x, 0, lean.z)).normalized(); chords = [[], [], []]
    for k, p in enumerate(mid):
        t = (mid[min(N, k + 1)] - mid[max(0, k - 1)]).normalized(); side = t.cross(V((s, 0, 0)).cross(t)).normalized() if 0 else V((s * 1.0, 0, 0)); side = (side - t * side.dot(t)).normalized(); up = t.cross(side).normalized(); up = up if up.z > 0 or (abs(up.z) < .2 and up.y * (p.y - CY) > 0) else -up
        e = min(1.0, .16 + 1.6 * min(k, N - k) / N * 2); w, h = 2.05 * e, 3.5 * e; chords[0].append(p - side * w + up * h * .35); chords[1].append(p + side * w + up * h * .35); chords[2].append(p - up * h * .65)
    for q in chords: b.tube('truss', q, .30, 7)
    A, D, E = chords
    for k in range(N):
        for p, q in ((A, D), (D, E), (E, A)): b.tube('truss', [p[k], q[k]], .10, 4, False); b.tube('truss', [p[k], q[k + 1]] if k % 2 else [q[k], p[k + 1]], .10, 4, False)
    for k in range(8, N - 7, 2): q = E[k] - V((0, 0, .5)); b.box('steel', q - V((.45, .9, .35)), q + V((.45, .9, .35))); b.box('lampglass', q + V((-s * .45 - .06, -.8, -.3)), q + V((-s * .45 + .06, .8, .25)))
    if MATCH:                                                # a match's floodlights: banks of lamps hung along the arch, turned down at the pitch
        for k in range(9, N - 8, 3):
            q = E[k] - V((0, 0, 1.6)); t = (mid[k + 1] - mid[k - 1]).normalized(); n = V((-s * .93, 0, -.37)); u = n.cross(t).normalized(); u = u if u.z > 0 else -u; at = lambda i, j, d=0.0: q + t * i + u * j + n * (.5 + d)
            b.poly('steel', [at(-3.3, -1.45), at(3.3, -1.45), at(3.3, 1.45), at(-3.3, 1.45)]); b.poly('steel', [at(-3.3, 1.45), at(3.3, 1.45), at(3.3, -1.45), at(-3.3, -1.45)])
            FLARES.append((tuple(q + n * .8), (CX - s * 14, CY + (q.y - CY) * .62, PZ), 1.0, s))
            for i in range(5):
                for j in (-.68, .68): c = -2.56 + 1.28 * i; e = [at(c + .56 * math.cos(w), j + .56 * math.sin(w), .06) for w in [2 * math.pi * m / 10 for m in range(10)]]; b.poly('flood', e); b.poly('flood', e[::-1])
    f = mid[0]; x, y = f.x, f.y; r = lambda wx, wy, z, dy=0: [(x - wx, y - wy + dy, z), (x + wx, y - wy + dy, z), (x + wx, y + wy + dy, z), (x - wx, y + wy + dy, z)]; lo, hi = r(3.0, 4.6, 0, -1.0), r(.95, 1.1, 10.9)
    for k in range(4): m = (k + 1) % 4; b.poly('pylon', [lo[k], lo[m], hi[m], hi[k]])
    b.poly('pylon', hi); b.ball('steel', (x, y, 11.0), .85, 10, 6)
    g = mid[-1]; b.box('pylon', (g.x - 2.2, g.y - 2.6, 0), (g.x + 2.2, g.y + 2.2, g.z - .6)); b.ball('steel', (g.x, g.y, g.z - .4), .85, 10, 6)


def plaza(b, rnd):
    """the concourse, the red wall at its edge, the great steps down to the street, the sunk entrance in them and the tower of rings."""
    us = [-76 + 152 * k / 38 for k in range(39)]
    def inner(u):
        r = RC + OFF - .2; a = abs(u); cu = HU - RC
        return -(HV + OFF - .2) if a <= cu else -(HV - RC + math.sqrt(max(0, r * r - (a - cu) ** 2))) if a < cu + r else -(HV - RC)
    for a, c in zip(us, us[1:]): b.poly('floor', [P(a, wall(a), CZ), P(c, wall(c), CZ), P(c, inner(c), CZ), P(a, inner(a), CZ)]); b.poly('wall', [P(a, inner(a), LOW - 1), P(c, inner(c), LOW - 1), P(c, inner(c), CZ), P(a, inner(a), CZ)])
    b.tube('rail', [P(u, inner(u) - .3, CZ + 1.05) for u in us if abs(u) < 50], .06, 4); b.tube('rail', [P(u, inner(u) - .3, CZ + .6) for u in us if abs(u) < 50], .04, 4)
    for s in (-1, 1): b.poly('tile', [P(s * 76, wall(76), 0), P(s * 76, -61, 0), P(s * 76, -61, CZ + 1.1), P(s * 76, wall(76), CZ + 1.1)])
    # the red wall, a pavilion in its middle
    for a, c in zip(us, us[1:]):
        if min(abs(a), abs(c)) < 7.5: continue
        for d, n in ((0, 'red'), (1.2, 'red')): b.poly(n, [P(a, wall(a) + d, CZ), P(c, wall(c) + d, CZ), P(c, wall(c) + d, CZ + 2.9), P(a, wall(a) + d, CZ + 2.9)])
        b.poly('fascia', [P(a, wall(a) - 1.3, CZ + 3.3), P(c, wall(c) - 1.3, CZ + 3.3), P(c, wall(c) + 2.4, CZ + 3.6), P(a, wall(a) + 2.4, CZ + 3.6)]); b.poly('fascia', [P(a, wall(a) - 1.3, CZ + 3.0), P(c, wall(c) - 1.3, CZ + 3.0), P(c, wall(c) - 1.3, CZ + 3.3), P(a, wall(a) - 1.3, CZ + 3.3)]); b.box('fascia', P(a - .25, wall(a) - .35, CZ), P(a + .25, wall(a) + 1.5, CZ + 3.2)); b.box('louvre', P((a + c) / 2 - 1.4, wall(a) - .06, CZ + 2.15), P((a + c) / 2 + 1.4, wall(a) + .05, CZ + 2.6))
    v = wall(0) + 1.5; at = lambda r, k, n=12: (r * math.cos(2 * math.pi * k / n), v + r * .8 * math.sin(2 * math.pi * k / n))
    for k in range(12): p, q = at(7.6, k), at(7.6, k + 1); b.poly('red', [P(*p, CZ), P(*q, CZ), P(*q, CZ + 4.2), P(*p, CZ + 4.2)]); b.box('fascia', P(p[0] - .3, p[1] - .3, CZ), P(p[0] + .3, p[1] + .3, CZ + 4.4))
    b.poly('white', [P(*at(9.4, k), CZ + 4.9) for k in range(12)]); b.poly('fascia', [P(*at(9.4, k), CZ + 4.4) for k in range(12)][::-1])
    for k in range(12): p, q = at(9.4, k), at(9.4, k + 1); b.poly('white', [P(*p, CZ + 4.4), P(*q, CZ + 4.4), P(*q, CZ + 4.9), P(*p, CZ + 4.9)])
    for k, u in enumerate((-2.6, 0, 2.6)): b.tube('white', [P(u, v + 9.5, CZ), P(u, v + 9.5, CZ + 13.5)], [.11, .06], 6); b.box('banner' if k != 1 else 'white', P(u + .05, v + 9.45, CZ + 11.4), P(u + 2.3, v + 9.55, CZ + 13.2))
    # the steps
    n, deep = 35, 24.5; cut = lambda d: max(0, 15.0 * (d - 11.5) / (deep - 11.5)); ends = 75.8
    for r in range(n):
        d0, d1 = .2 + (deep - .2) * r / n, .2 + (deep - .2) * (r + 1) / n; z = CZ * (1 - (r + 1) / (n + 1)); h = CZ / (n + 1); g = cut(d1); flat = r % 7 == 6
        for s in (-1, 1):
            q = [g + (ends - g) * k / 14 for k in range(15)]
            for a, c in zip(q, q[1:]): w = [P(s * a, wall(a) - d0, z), P(s * c, wall(c) - d0, z), P(s * c, wall(c) - d1, z), P(s * a, wall(a) - d1, z)]; b.poly('aisle' if flat else 'step', w[::-s]); w = [P(s * a, wall(a) - d0, z + h), P(s * c, wall(c) - d0, z + h), P(s * c, wall(c) - d0, z), P(s * a, wall(a) - d0, z)]; b.poly('riser', w)
    for s in (-1, 1):
        q = [(s * ends, wall(ends), 0), (s * ends, wall(ends) - deep, 0), (s * ends, wall(ends) - deep, .9), (s * ends, wall(ends), CZ + .9)]; b.poly('tile', [P(*p) for p in q]); b.poly('wall', [P(u - s * .5, v, z) for u, v, z in q]); b.tube('fascia', [P(*q[3]), P(*q[2])], .35, 5)
        for j in range(4):                                                                       # planters with palms, toward the ends
            d = 2.0 + 5.9 * j; z = CZ * (1 - d / deep) - .7; u0, u1 = 50 + 2 * j, 73; lo, hi = wall(u0) - d, wall(u1) - d; vv = (lo + hi) / 2; b.box('curb', P(min(s * u0, s * u1), vv - 2.0, z - 1.2), P(max(s * u0, s * u1), vv + 1.6, z + .9)); b.box('grass', P(min(s * u0, s * u1) + .3, vv - 1.7, z + .8), P(max(s * u0, s * u1) - .3, vv + 1.3, z + 1.0))
            for k in range(4): palm(b, *P(s * (u0 + 2.5 + (u1 - u0 - 5) * (k + (.5 if j % 2 else 0)) / 3.5), vv - .2, z + .9), rnd)
        # the sunk way in: white walls under a red rail
        pts = [(s * 15.0, wall(15) - deep, 0), (0, wall(0) - 11.5, 0)]; (u0, v0, _), (u1, v1, _) = pts; zt = lambda t: 1.9 + (CZ * (1 - 11.5 / deep) + .2) * t; w = [P(u0, v0, 0), P(u1, v1, 0), P(u1, v1, zt(1)), P(u0, v0, zt(0))]; b.poly('white', w[::s]); b.tube('redrail', [P(u0, v0, zt(0) + .15), P(u0 + (u1 - u0) * .55, v0 + (v1 - v0) * .55, zt(.55) + .35), P(u1, v1, zt(1) + .35)], .34, 7)
        m = lambda t, e=0: (u0 + (u1 - u0) * t, v0 + (v1 - v0) * t - e); A, D = m(.42, .12), m(.66, .12); b.poly('screen', [P(*A, 1.2), P(*D, 1.2), P(*D, 3.9), P(*A, 3.9)][::s]); A, D = m(.72, .1), m(.97, .1); b.poly('glass_warm', [P(*A, 0), P(*D, 0), P(*D, 2.8), P(*A, 2.8)][::s])
    v = wall(0) - 21.5; post = lambda k, z: (lambda a, r: P(r * math.cos(a), v + r * math.sin(a), z))(2 * math.pi * k / 6, 2.0 + 1.9 * (z / 12.5) ** 1.5)
    b.tube('white', [P(0, v, 0), P(0, v, .9)], 3.6, 20); b.tube('rail', [(*P(3.5 * math.cos(a), v + 3.5 * math.sin(a), 0)[:2], 1.9) for a in [2 * math.pi * k / 20 for k in range(21)]], .07, 4)
    for k in range(6): b.tube('white', [post(k, .8), post(k, 4), post(k, 8), post(k, 12.5)], [.30, .27, .24, .2], 7)
    for j in range(10):
        z = 4.2 + .92 * j; r = 2.35 + 1.9 * (z / 12.5) ** 1.5; tilt = .5 * (-1 if j % 2 else 1); b.tube(f'ring{j * 2 % 5 + 1}', [P(r * math.cos(a), v + r * math.sin(a), z + tilt * math.cos(a + j)) for a in [2 * math.pi * k / 24 for k in range(25)]], .17, 6, False)


def palm(b, x, y, z, rnd):
    h = rnd.uniform(6.5, 9.0); t = V((x + rnd.uniform(-.3, .3), y + rnd.uniform(-.3, .3), z + h)); b.tube('trunk', [(x, y, z), t], [.24, .15], 6); a0 = rnd.random()
    for k in range(9): a = 2 * math.pi * (k + a0) / 9; d = V((math.cos(a), math.sin(a), 0)); n = V((-d.y, d.x, 0)) * .42; p = [t, t + d * 1.3 + V((0, 0, .75)), t + d * 2.5 + V((0, 0, .2)), t + d * 3.2 + V((0, 0, -1.1))]; [b.poly('leaf2' if k % 2 else 'leaf', [p[i] - n * w0, p[i] + n * w0, p[i + 1] + n * w1, p[i + 1] - n * w1]) for i, (w0, w1) in enumerate(((.3, 1), (1, .8), (.8, .1)))]


def club(b, late):
    """the glass drum at the end of the right-hand stand: three curved storeys under a white band."""
    cu, cv, ru, rv, n = 54.0, -92.5, 12.5, 8.0, 32; at = lambda k, e=0: (cu + (ru + e) * math.cos(2 * math.pi * k / n), cv + (rv + e) * math.sin(2 * math.pi * k / n))
    for k in range(n):
        for z0, z1, e, m in ((CZ - .1, CZ + .5, .25, 'white'), (CZ + .5, CZ + 4.2, 0, None), (CZ + 4.2, CZ + 4.9, .25, 'fascia'), (CZ + 4.9, CZ + 8.6, 0, None), (CZ + 8.6, CZ + 11.8, .5, 'white')):
            x = late.random(); g = m or ('glass2_warm' if x < .45 else 'glass2_cool' if x < .65 else 'glass2'); b.poly(g, [P(*at(k, e), z0), P(*at(k + 1, e), z0), P(*at(k + 1, e), z1), P(*at(k, e), z1)])
        b.tube('mull', [P(*at(k, .06), CZ + .5), P(*at(k, .06), CZ + 8.6)], .07, 4)
    b.poly('white', [P(*at(k, .5), CZ + 11.8) for k in range(n)]); b.poly('deck', [P(*at(k, -.5), CZ + 11.86) for k in range(n)])
    for z in (CZ + 4.3, CZ + .1): b.poly('fascia', [P(*at(k, .25), z) for k in range(n)][::-1])
    for z in (CZ + 2.6, CZ + 7.0): b.tube('mull', [P(*at(k, .05), z) for k in range(n + 1)], .06, 4, False)
    for k in range(5): u = cu - 7 + 2.6 * k; b.poly('white', [P(u, cv - 3.5, CZ + 11.9), P(u, cv + 3, CZ + 11.9), P(u, cv + 3, CZ + 14.6), P(u, cv - 3.5, CZ + 13.2)]); b.poly('white', [P(u + .2, cv - 3.5, CZ + 11.9), P(u + .2, cv + 3, CZ + 11.9), P(u + .2, cv + 3, CZ + 14.6), P(u + .2, cv - 3.5, CZ + 13.2)][::-1])
    C.chiller(b, CX + cu + 7.2, CY + cv + .5, CZ + 11.9, 3.8, 2.4, 1.9)


def ground(b, rnd):
    """the street side paved, the rest of the lot under trees, as on the hill it stands in."""
    b.box('curb', (0, 0, -.8), (WID, LEN, -.08)); b.box('brick', (.7, .7, -.8), (WID - .7, 14.5, 0)); b.box('pave', (.7, 14.5, -.8), (WID - .7, LEN - .7, 0)); S = lambda u, v: (CX + u, CY + v)
    def wood(u0, v0, u1, v1, gap=6.4):
        b.box('curb', (*S(u0, v0), 0), (*S(u1, v1), .6)); b.box('grass', (*S(u0 + .4, v0 + .4), .5), (*S(u1 - .4, v1 - .4), .75)); nu, nv = max(1, round((u1 - u0) / gap)), max(1, round((v1 - v0) / gap))
        for i in range(nu):
            for j in range(nv): C.tree(b, CX + u0 + (i + .5 + rnd.uniform(-.25, .25)) * (u1 - u0) / nu, CY + v0 + (j + .5 + rnd.uniform(-.25, .25)) * (v1 - v0) / nv, .6, rnd.uniform(7, 11), rnd)
        for _ in range(int((u1 - u0) * (v1 - v0) / 14)): b.ball(rnd.choice(('leaf', 'leaf2', 'leaf3')), (CX + rnd.uniform(u0 + 1, u1 - 1), CY + rnd.uniform(v0 + 1, v1 - 1), 1.0), rnd.uniform(.5, 1.1), 7, 4, .7)
    for s in (-1, 1):
        f = lambda a, c: (min(s * a, s * c), max(s * a, s * c)); a, c = f(79, 97); wood(a, -106, c, -62); a, c = f(76, 97); wood(a, 64, c, 118); a, c = f(56, 74); wood(a, 92, c, 118); a, c = f(78, 97); wood(a, -133, c, -112, 7)
        for v in range(-50, 60, 22): C.light(b, CX + s * 97.5, CY + v, 0, (-s, 0))
    for u in range(-90, 100, 30): C.light(b, CX + u, 1.8, 0, (0, 1))
    for u in range(-88, 92, 8): b.tube('steel', [(CX + u, 2.9, 0), (CX + u, 2.9, 1.0)], .12, 6)


def signs(coll, M):
    """the name down the pylons' street sides, over the way in and on the slanting edge of the left stand."""
    import boat_look as Y
    for s in (-1, 1):
        x, y = CX + s * LEAN[0], CY + FEET[0]; lean = (4.6 + 1.0 - 1.1) / 10.9
        for k, ch in enumerate('香城大球場'):
            z = 9.0 - 1.35 * k; yy = y - 1.1 - (10.9 - z) * lean - .06; f = Face(None, (x - .9, yy, z), (1, 0, 0), (0, -1, 0)); K.letters(ch, Y.ZH, .95, lambda u, v, f=f, yy=yy, z=z, x=x: V((x - .8 + u, yy + v * lean, z + v)), M['dark'], coll, f'Name {s}{k}')
        for k, ch in enumerate(('HEUNG', 'SHING', 'STADIUM')): z = 6.0 - .75 * k; yy = y - 1.1 - (10.9 - z) * lean - .06; K.letters(ch, looks.SANS, .33, lambda u, v, yy=yy, z=z, x=x: V((x + 1.15 + u, yy + v * lean, z + v)), M['dark'], coll, f'Name en {s}{k}')


# ── thirty years of weather ──
AGED = {'truss': (.05, .55, .30, .03), 'pylon': (.05, .55, .10, 0), 'tile': (.10, .55, .05, 0), 'fascia': (.10, .6, .06, 0), 'red': (.35, .5, .12, .08), 'redrail': (.35, .45, .2, .1), 'pod': (.1, .6, .2, 0), 'seat': (.25, .35, 0, 0), 'seat2': (.45, .35, 0, 0), 'mull': (.1, .5, .15, 0), 'steel': (.1, .5, .4, 0),
        'rail': (.1, .4, .3, 0), 'banner': (.3, .3, 0, 0), **{f'ring{k}': (.35, .4, .2, .08) for k in range(1, 6)}}


def wear(M):
    import ship_age
    for n in ('tile', 'fascia', 'pylon', 'riser', 'red'): C.weather(M, (n,), (), .75 if n in ('tile', 'riser') else .55)
    C.weather(M, (), ('floor', 'aisle', 'brick', 'tread'), .55)
    for n in ('membrane', 'membrane2'):                          # rain runs down the slope: streaks across the roof, dust settled in the hollows, dark toward the gutters
        m = M[n]; s = m.node_tree.nodes['Principled BSDF'].inputs['Base Color']; q = ship_age.Nodes(m); mul = lambda a, c, q=q: q.math('MULTIPLY', a, c); out = s.links[0].from_socket if s.links else tuple(s.default_value)[:3]
        far = q.ramp(q.math('ABSOLUTE', q.math('SUBTRACT', q.x, CX)), 48, 92); out = q.mix(.8, out, q.mix(q.ramp(q.noise(.07, (1, 1, 1), 5, .6, off=7), .34, .66), (.66, .62, .55), (1.05, 1.04, 1.01)), 'MULTIPLY')
        out = q.mix(mul(q.ramp(q.noise(.62, (.07, 1, .07), 5, .66, off=19), .45, .66), q.math('ADD', .42, mul(far, .42))), out, (.20, .185, .155)); out = q.mix(mul(q.ramp(q.noise(.5, detail=7, rough=.72, off=41), .54, .66), .42), out, (.22, .20, .155))
        a = q.n.new('ShaderNodeAmbientOcclusion'); a.samples = 6; a.inputs['Distance'].default_value = 1.8; out = q.mix(mul(q.ramp(a.outputs['AO'], .45, .95, 1.0, 0.0), .55), out, (.10, .095, .08)); q.l.new(out, s)
        q.l.new(q.mix(1.0, out, (1.0, .93, .74), 'MULTIPLY'), m.node_tree.nodes['Principled BSDF'].inputs['Emission Color'])       # after dark the light comes through the dirt as well
    for n in ('turf', 'turf2', 'grass'): paint.lawn(M[n], .72)
    for n in ('turf', 'turf2'):                                  # worn in front of the goals, along the middle and where the linesmen run
        s = M[n].node_tree.nodes['Principled BSDF'].inputs['Base Color']; q = ship_age.Nodes(M[n]); v = q.math('ABSOLUTE', q.math('SUBTRACT', q.y, CY)); u = q.math('ABSOLUTE', q.math('SUBTRACT', q.x, CX)); mul = lambda a, c, q=q: q.math('MULTIPLY', a, c)
        goal = mul(q.ramp(v, 38, 51), q.ramp(u, 4, 15, 1.0, 0.0)); mid = mul(q.ramp(v, 1, 9, 1.0, 0.0), .5); out = q.mix(mul(q.math('ADD', q.math('ADD', goal, mid), .18, True), q.ramp(q.noise(.35, detail=6, rough=.7, off=53), .46, .66)), s.links[0].from_socket, (.20, .18, .07)); q.l.new(out, s)


# ── a match night: the floodlights, the boxes and decks, the red wall under its lamps; all of them steady ──
NEON = 1.0
WHITE = (.93, 1.0, .95)


def lights(M, obs, coll, T):
    from looks import COOL, TUBE, WARM, glowing
    import ship_age
    paint.windows(M, obs, {'glass': 1.15, 'glass2': 1.15}, {'lampglass': ((.95, 1.0, 1.0), 9.0), **({'flood': ((.95, 1.0, 1.0), 14.0)} if MATCH else {})}); up = 2.1 if MATCH else 1.0; strip = looks.strips(coll); at = lambda q: V(P(*q))
    glowing(M, 'under', (1.0, .95, .74), .34); glowing(M, 'truss', (.90, .96, 1.0), .16)
    for n, k in (('membrane', 1.25), ('membrane2', 1.05)):         # the light under the cloth comes through it, most by the arch
        glowing(M, n, (1.0, .93, .70), k); q = ship_age.Nodes(M[n]); far = q.ramp(q.math('ABSOLUTE', q.math('SUBTRACT', q.x, CX)), 38, 92, 1.0, .50); q.l.new(q.math('MULTIPLY', q.math('MULTIPLY', far, q.ramp(q.noise(.06, detail=2, off=3), .3, .7, .75, 1.1)), k), M[n].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'])
    step = 2 * VE / 8
    for s in (-1, 1):
        for k in range(8):
            v0, v1 = -VE + step * (k + .1), -VE + step * (k + .9); a, c = skin(v0, .26, s) - V((0, 0, 3.2)), skin(v1, .26, s) - V((0, 0, 3.2)); m = (a + c) / 2; strip(a, c, at((s * 6, (v0 + v1) * .32, PZ)) - m, 330 * up, WHITE, 1.2)      # across the pitch
            strip(a, c, (s * .75, 0, -1), 40 * (1 + (up - 1) * .5), WHITE, 1.2)        # and down on the seats
        for k in range(5): v = -62 + 31 * k; a, c = arch(v - 8, s) - V((0, 0, 3)), arch(v + 8, s) - V((0, 0, 3)); strip(a, c, at((-s * 8, v * .7, PZ)) - (a + c) / 2, 210 * up, WHITE, 1.0)
        for z in (CZ + .05, 15.0, 21.5, 28.0):                   # the decks behind the stands
            for k in range(7):
                v0, v1 = -VE + 24 * k, -VE + 24 * (k + 1)
                if min(ztop(v0), ztop(v1)) - 4 > z: strip(P(s * (out(v0) - 2.2), v0 + .6, z + 4.6), P(s * (out(v1) - 2.2), v1 - .6, z + 4.6), (0, 0, -1), 15, WARM if z > 20 else TUBE)
        for k in range(7):                                       # the boxes' balcony
            v0 = -VE + 24 * k; strip(P(s * (U0 + 1.5), v0, Z0 - 2.1), P(s * (U0 + 1.5), v0 + 24, Z0 - 2.1), (0, 0, -1), 6, WARM)
        for k in range(5):                                       # the red wall, lit under its eaves on both sides; the steps below it
            u0, u1 = 8 + 13.4 * k, 8 + 13.4 * (k + 1); f = lambda d, z: (P(s * u0, wall(u0) + d, z), P(s * u1, wall(u1) + d, z)); strip(*f(-1.1, CZ + 2.95), (0, .55, -1), 30, WARM, .3); strip(*f(2.3, CZ + 3.2), (0, .5, -1), 20, WARM, .3); strip(*f(-12, 11), (0, 0, -1), 7, WARM, 2)
        x, y = CX + s * LEAN[0], CY + FEET[0]; strip((x - 2, y - 9, .8), (x + 2, y - 9, .8), (0, 1, .75), 65, COOL); strip((x - s * 7, y - 1, 6.0), (x - s * 7, y + 2, 6.0), (s, 0, .2), 120, COOL)
        u, v = 15.0 * .5, wall(8) - 18; strip(P(s * 4, v + 5, 4.6), P(s * 11, v - 3, 4.6), (0, 0, -1), 20, WARM)
    strip(P(-43, HV + OFF + 32, 36), P(43, HV + OFF + 32, 36), (0, -.9, -1), 16, WHITE, 1.2); strip(P(-5, wall(0) + 1.5, CZ + 4.2), P(5, wall(0) + 1.5, CZ + 4.2), (0, -.6, -1), 30, WARM)
    for k in range(6): a = 2 * math.pi * k / 6; paint.spots(coll, [(P(2.9 * math.cos(a), wall(0) - 21.5 + 2.9 * math.sin(a), 1.0), (-.12 * math.cos(a), -.12 * math.sin(a), 1))], 420, (1.0, .97, .92), 70)
    for k in range(1, 6): glowing(M, f'ring{k}', DAY[f'ring{k}'][0], .55)
    for a, c in (((-60, -92), (-30, -90)), ((30, -90), (42, -90)), ((66, -88), (74, -82))): strip(P(*a, CZ + 7), P(*c, CZ + 7), (0, 0, -1), 14, WARM, 2)


def board(coll, live):
    """the two screens: the pitch as a camera sees it, and the score of the city's own match, or who plays next."""
    import bpy, boat_look as Y
    vb = HV + OFF + 2.2 + ROW * NB; z0 = LOW + 1.1 + .48 * NB + 3.4; h, w = 7.8, 16.8; b = Batch(); col = {'g1': (.10, .42, .08), 'g2': (.13, .50, .10), 'w': (.95, .97, .95), 'blue': (.02, .07, .30), 'bar': (.55, .03, .05), 'crowd': (.10, .11, .14), 'amber': (1.0, .62, .08)}; M = {}
    for n, c in col.items(): m = M[n] = K.material('Board ' + n, c, .5); paint.lit(m, 1.1 if n != 'crowd' else .8)
    def at(cu, u, v, d=.02): return P(cu - w / 2 + u * w, vb + 1.1 - d, z0 + v * h)
    def q(n, cu, pts, d): b.poly(n, [at(cu, u, v, d) for u, v in pts])
    L, R = -12.2, 12.2; q('crowd', L, ((0, .74), (1, .74), (1, 1), (0, 1)), .02)
    for k in range(8): a, c = k / 8, (k + 1) / 8; f = lambda t: (.5 + (t - .5) * 1.5, .5 + (t - .5) * 1.0); q('g1' if k % 2 else 'g2', L, ((max(0, min(1, f(a)[0])), 0), (max(0, min(1, f(c)[0])), 0), (f(c)[1], .74), (f(a)[1], .74)), .02)
    for p in (((.49, 0), (.51, 0), (.506, .74), (.494, .74)), ((0, .715), (1, .715), (1, .74), (0, .74))): q('w', L, p, .04)
    ring_ = [(.5 + .15 * math.cos(t), .36 + .13 * math.sin(t)) for t in [2 * math.pi * k / 24 for k in range(25)]]; ins = [(.5 + .138 * math.cos(t), .36 + .112 * math.sin(t)) for t in [2 * math.pi * k / 24 for k in range(25)]]
    for k in range(24): q('w', L, (ring_[k], ring_[k + 1], ins[k + 1], ins[k]), .04)
    q('blue', R, ((0, 0), (1, 0), (1, 1), (0, 1)), .02); q('bar', R, ((0, .78), (1, .78), (1, 1), (0, 1)), .04); b.write(M, coll)
    def put(t, u, v, s, m, font): K.letters(t, font, s, lambda x, y: V(P(R - w / 2 + u * w + x, vb + 1.0, z0 + v * h + y)), M[m], coll, 'Board ' + t, weight=.02, solid=True)
    put('香城', .18, .48, 2.1, 'w', Y.ZH); put('曼城', .82, .48, 2.1, 'w', Y.ZH); put('2-1', .5, .48, 2.5, 'amber', looks.SANS) if live else put('對', .5, .48, 1.5, 'amber', Y.ZH)
    if live: put('78:00', .5, .15, 1.3, 'w', looks.SANS)
    put('香城大球場' if live else '下一場', .5, .89, 1.15, 'w', Y.ZH)


FLARES = []                                                  # a match's floodlights: where each bank hangs, the turf it is turned at, how bright, the arch's side
MATCH = False                                                # a match day, and its floodlights


def build(look='grey', pose='port'):
    global MATCH
    import bpy
    MATCH = pose == 'match'; FLARES.clear()
    K.reset_scene(40); coll = bpy.data.collections.new('Stadium'); bpy.context.scene.collection.children.link(coll); b = Batch(); rnd, late = random.Random(1994), random.Random(40); SEATS.clear()
    pitch(b); lower(b); ground(b, rnd); plaza(b, rnd); club(b, late)
    for s in (-1, 1): upper(b, s, late); roof(b, s); span(b, s)
    B.GREY = {'turf': .42, 'turf2': .38, 'line': .75, 'track': .18, 'seat': .20, 'seat2': .25, 'tread': .48, 'aisle': .62, 'fascia': .62, 'wall': .48, 'tile': .56, 'membrane': .60, 'membrane2': .54, 'under': .55, 'truss': .68, 'pylon': .60, 'step': .60, 'riser': .40, 'floor': .54, 'brick': .36, 'red': .26, 'redrail': .30, 'white': .66, 'mull': .5, 'dark': .07, 'screen': .05, 'steel': .36, 'rail': .55, 'grass': .36, 'net': .7, 'lampglass': .7, 'flood': .8, 'louvre': .07, 'banner': .3, 'pod': .4, 'deck': .5,
              **{f'ring{k}': .28 + .07 * k for k in range(1, 6)}, **{n + k: g for n, g in (('glass', .12), ('glass2', .15)) for k in ('', *('_' + q for q in looks.LIT))}}
    paint.AGE.update(AGED); M = B.materials({**DAY, **C.MATS}, look); obs = b.write(M, coll); signs(coll, M)
    if pose == 'match': import crowd; crowd.match(sys.modules[__name__], SEATS, coll, look)
    if look == 'night' or (look == 'day' and pose == 'match'): board(coll, pose == 'match')
    if look != 'grey': paint.dress(M, obs, coll, look, sys.modules[__name__]); wear(M)
    return coll


LOT, BASE, TALL, PIECES = (0.0, 0.0, WID, LEN), 0.0, 70, ((0, 0, 10, 13),)
ACROSS, HIGH, WIDE = 2048 * 8 / 23, 2048, 2048                # the game's picture: 2048 pixels across the 10 x 13 tiles
BARE = 'truss', 'ring', 'net', 'fan '
GLOW = {'lampglass': .9, 'flood': 2.6, 'glass2_warm': .22, 'glass2_cool': .22, 'glass_warm': .15, 'lamp': .5}, (1.0, .97, .88)
PAGE = dict(title='香城大球場　線稿', note='一格地 20 米，成幅地 10 × 13 格（200 × 260 米）', box=(-14, 214, -14, 274, -3, 66), scale=5, names={'north': '正面（大樓梯同入口）', 'west': '側面（右看台）', 'top': '俯視（下邊係正面）'}, dims=[
    ('north', (-8, 0, 0), (-8, 0, CROWN), '拱頂 57 米', 0, 0), ('west', (0, CY + FEET[0], 62), (0, CY + FEET[1], 62), '拱跨 241.5 米', 0, -16), ('top', (0, -6, 0), (WID, -6, 0), '200 米（10 格）', 0, 16), ('top', (-5, 0, 0), (-5, LEN, 0), '260 米', 0, 0), ('top', (CX - 93.2, 266, 0), (CX + 93.2, 266, 0), '兩邊屋頂外沿 186 米', 0, -16)])
VIEWS = {
    **{f'g_{n}': ((x * .612, y * .612, .5), 330, (100, 130, 14), (2200, 1500)) for n, x, y in (('a', 1, -1), ('b', -1, -1))},
    'board': ((.30, -.88, .36), 66, (100, 250, 36), (2000, 900)),
    'play': ((.10, -.72, .62), 56, (78, 108, 3), (2000, 1200)), 'end': ((.35, -.80, .42), 85, (100, 232, 26), (2000, 1000)), 'fans': ((.80, -.42, .42), 105, (48, 150, 22), (2000, 1100)),
    'gate': ((.25, -.88, .40), 120, (104, 40, 12), (2000, 1100)), 'bowl': ((.35, -.72, .60), 190, (100, 138, 12), (2000, 1200)), 'side': ((.94, -.22, .30), 200, (170, 120, 18), (2000, 1000)),
}

def main(build, name):
    B.views = lambda *a: {}; stage = K.stage
    def lowered(*a): st = stage(*a); st.objects['Floor'].location.z = -.85; return st
    K.stage = lowered
    B.REACH = 900; B.run(build, name, 200, 260, 60, VIEWS, HERE)


if __name__ == '__main__': main(build, 'stadium')
