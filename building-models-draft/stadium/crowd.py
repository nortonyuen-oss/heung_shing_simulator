"""A match at 香城大球場: a full house in the city's red, the visitors' corner in sky blue, twenty-two players and the referee, and the fans' long banners."""
import math
import os
import random
import sys

import numpy as np
from mathutils import Vector as V

import boat_look as Y
import vehicle_kit as K
from ship_kit import Batch

SHIRT = {'red': (.56, .025, .025), 'white': (.66, .66, .63), 'dark': (.035, .04, .055), 'yellow': (.72, .46, .05), 'blue': (.05, .11, .32), 'grey': (.24, .25, .26), 'sky': (.20, .50, .78)}
HOME, AWAY = (('red', .60), ('white', .13), ('dark', .11), ('yellow', .06), ('blue', .04), ('grey', .06)), (('sky', .74), ('white', .16), ('dark', .10))
SKIN = ((.50, .30, .19), (.58, .37, .25), (.40, .23, .14))
GAP = .62                                                      # a seat's share of a row, metres


def away(u, v): return v > 72 and u > 15                       # the visitors' corner, beside the back stand's right-hand screen


def boxes(at, lo, hi, w0, w1, turn, shift=0.0):
    """a tapered box over every point: from height lo to hi, half widths w0 (x, y) below and w1 above, turned by `turn`."""
    n = len(at); q = np.array([(-1, -1), (1, -1), (1, 1), (-1, 1)], float); c, s = np.cos(turn), np.sin(turn); vs = []
    for z, w in ((lo, w0), (hi, w1)):
        x, y = q[:, 0] * w[0] + shift, q[:, 1] * w[1]; vs.append(np.stack([at[:, None, 0] + x * c[:, None] - y * s[:, None], at[:, None, 1] + x * s[:, None] + y * c[:, None], np.broadcast_to((at[:, 2] + z)[:, None], (n, 4))], -1))
    v = np.concatenate(vs, 1).reshape(-1, 3); f = np.array([(4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]); return v, (f[None] + np.arange(n)[:, None, None] * 8).reshape(-1, 4)


def put(name, color, parts, coll):
    import bpy
    v, f, n = [], [], 0
    for a, b in parts: v.append(a); f.append(b + n); n += len(a)
    me = bpy.data.meshes.new(name); me.from_pydata(np.concatenate(v).tolist(), [], np.concatenate(f).tolist()); me.materials.append(K.material('fan ' + name, color, .8)); o = bpy.data.objects.new('Fan ' + name, me); coll.objects.link(o)


def seats(rows, coll, clear):
    """rows: stretches of seats (from, to, which way they face); clear(x, y, z): the places the banners take."""
    rnd = random.Random(8); people = []
    for a, c, face in rows:
        a, c = V(a), V(c); n = max(1, int((c - a).length / GAP))
        for k in range(n):
            p = a.lerp(c, (k + .5) / n)
            if rnd.random() > .965 or clear(p.x, p.y, p.z): continue
            kinds = AWAY if away(p.x - 100, p.y - 138) else HOME; r = rnd.random(); shirt = kinds[-1][0]
            for name, share in kinds:
                if r < share: shirt = name; break
                r -= share
            people.append((p.x + rnd.uniform(-.07, .07), p.y + rnd.uniform(-.07, .07), p.z + (.40 if rnd.random() < .30 else 0) + rnd.uniform(-.05, .05), face + rnd.uniform(-.3, .3), shirt, rnd.random(), rnd.randrange(3)))
    at = np.array([p[:3] for p in people]); turn = np.array([p[3] for p in people]); shirt = np.array([p[4] for p in people]); up = np.array([p[5] for p in people]) < .20; tone = np.array([p[6] for p in people])
    for name, color in SHIRT.items():
        m = shirt == name
        if m.any(): put('shirt ' + name, color, [boxes(at[m], -.12, .56, (.17, .21), (.13, .24), turn[m])], coll)
    for k, color in enumerate(SKIN):
        m = tone == k; put(f'skin {k}', color, [boxes(at[m], .60, .80, (.09, .08), (.10, .09), turn[m])] + [boxes(at[m & up] + np.stack([-np.sin(turn[m & up]), np.cos(turn[m & up]), 0 * turn[m & up]], -1) * s * .25, .45, 1.08, (.05, .05), (.05, .05), turn[m & up]) for s in (-1, 1)], coll)
    put('hair', (.018, .015, .014), [boxes(at, .78, .87, (.11, .10), (.08, .08), turn, -.02)], coll); return at, turn


# ── the players ──
KITS = {'home': ('red', 'white', 'red'), 'visit': ('sky', 'white', 'sky'), 'keeper': ('lime', 'dark', 'lime'), 'keeper2': ('orange', 'dark', 'orange'), 'ref': ('black', 'black', 'black')}
# u, v from the centre spot, side, heading (degrees, 0 along +u), what they do. The city attacks the goal by the entrance, down its left wing: the part of the pitch the game's view looks into.
PLAYERS = [(-1.5, -51.0, 'keeper2', 120, 'set'), (-7.0, -45.0, 'visit', 125, 'run'), (-2.0, -41.0, 'visit', 130, 'run2'), (-13.5, -42.5, 'visit', 110, 'run2'), (-21.5, -39.5, 'visit', 100, 'run'), (-26.5, -31.5, 'visit', 55, 'run'), (-16.5, -30.0, 'visit', 160, 'run2'), (-20.5, -18.5, 'visit', 215, 'run'), (-27.5, -9.0, 'visit', 265, 'run2'), (-12.0, -13.0, 'visit', 250, 'run'), (-22.0, 9.0, 'visit', 270, 'run'),
           (-29.0, -28.5, 'home', 305, 'kick'), (-10.0, -43.0, 'home', 290, 'run'), (-17.5, -38.5, 'home', 300, 'run'), (-4.5, -37.0, 'home', 265, 'run2'), (-12.5, -33.5, 'home', 280, 'run2'), (-24.5, -20.5, 'home', 275, 'run'), (-16.0, -20.5, 'home', 270, 'run'), (-31.0, -12.5, 'home', 280, 'run2'), (-19.0, 2.0, 'home', 275, 'run2'), (-28.5, 17.0, 'home', 275, 'set'), (0.0, 47.0, 'keeper', 270, 'set'),
           (-20.0, -25.0, 'ref', 285, 'run'), (-35.0, -36.5, 'ref', 0, 'flag'), (35.0, 12.0, 'ref', 180, 'flag')]
BALL = (-27.6, -31.0, .5)
WING = -1 if '--only' in sys.argv and sys.argv[sys.argv.index('--only') + 1:][:1] == ['b'] else 1          # the game's view b sees the other wing: the attack goes down that one


def man(b, at, side, heading, act):
    shirt, shorts, socks = ('fan kit ' + k for k in KITS[side]); a = math.radians(heading); f, r, up = V((math.cos(a), math.sin(a), 0)), V((math.sin(a), -math.cos(a), 0)), V((0, 0, 1)); o = V(at); lean = {'run': .13, 'run2': .13, 'kick': -.10}.get(act, .02)
    p = lambda x, y, z: o + f * (x + lean * z) + r * y + up * z; skin = 'fan kit skin'
    legs = {'run': ((.42, .30, .18), (-.16, -.62, .46)), 'run2': ((-.16, -.60, .44), (.40, .32, .18)), 'kick': ((.06, .02, .08), (.45, .86, .48)), 'set': ((.10, .02, .07), (.08, -.02, .07)), 'flag': ((.04, .0, .07), (.04, 0, .07))}[act]; w = .22 if act == 'set' else .12
    for s, (knee, foot, z) in zip((-1, 1), legs): b.tube(shorts, [p(0, s * .10, .95), p(knee * .75, s * w, .62)], [.14, .12], 6); b.tube(skin, [p(knee * .75, s * w, .62), p(knee, s * w, .50)], .075, 5); b.tube(socks, [p(knee, s * w, .50), p(foot, s * w, z)], [.075, .055], 5); b.ball('fan kit boot', p(foot + .06, s * w, z - .03), .085, 6, 4)
    b.tube(shirt, [p(0, 0, .90), p(0, 0, 1.22), p(0, 0, 1.50)], [.17, .20, .17], 8)
    for s in (-1, 1):
        swing = {'run': -s, 'run2': s, 'kick': .6}.get(act, .3) * .34; e, h = (p(swing * .6, s * .32, 1.22), p(swing * 1.5 + .05, s * .30, 1.12 + abs(swing) * .3)) if act != 'flag' or s < 0 else (p(.1, .42, 1.45), p(.15, .62, 1.75)); b.tube(shirt, [p(0, s * .20, 1.45), e], [.085, .075], 5); b.tube(skin, [e, h], .05, 5)
        if act == 'flag' and s > 0: b.tube('fan kit boot', [h, h + up * .5 + r * .1], .02, 4); b.poly('fan kit orange', [h + up * .5 + r * .1, h + up * .5 + r * .62, h + up * .12 + r * .58, h + up * .12 + r * .05])
    b.ball(skin, p(.03, 0, 1.69), .125, 8, 6); b.ball('fan kit boot', p(-.01, 0, 1.75), .12, 8, 5, .8)


# ── the banners ──
RUN = os.path.join(os.path.dirname(os.path.abspath(K.__file__)), 'fonts', 'sign-running.ttf')    # a running hand, under the SIL Open Font License
GLYPH = {'加': (0.557, 0.019, 0.802), '勁': (0.672, 0.019, 0.75), '城': (0.914, 0.017, 0.896), '揪': (0.708, 0.017, 0.752), '曼': (0.859, 0.018, 0.76), '油': (0.67, 0.017, 0.688), '香': (0.879, 0.018, 0.733)}      # of an em: each character's height, the middle of it above the line's, its width
RED, WHITE, YELLOW, AMBER, SKY, NIGHT, BLOOD = (.56, .012, .015), (.84, .84, .80), (.86, .56, .012), (.74, .36, .008), (.16, .46, .76), (.030, .012, .018), (.20, .008, .012)


def banner(coll, name, text, o, right, up, w, h, tall, look, ruffle=.04, kind='towel', glow=0, tail=True):
    """a cloth w by h round the point o, held out over the heads, with a line of brush lettering `tall` metres high.
    kind: 'towel', black and blood red in slashes with a red hem; 'gold', black on yellow; 'sky', the visitors'."""
    o, right, up = V(o), V(right).normalized(), V(up).normalized(); n = right.cross(up); k = 2 * math.pi / 9.0; wave = lambda u: ruffle * math.sin(k * u + 1.1); at = lambda u, v, d=0.0: o + right * u + up * v + n * (wave(u) + d); b = Batch(); N = max(6, int(w / .8)); H = h / 2
    cloth, hem, ink = {'towel': (NIGHT, RED, WHITE), 'gold': (YELLOW, NIGHT, NIGHT), 'sky': (SKY, WHITE, WHITE)}[kind]; e = .045 * h
    strip = lambda m, f0, f1, d, u0=-w / 2, u1=w / 2, N=N: [b.poly(m, [at(a, f0(a), d), at(c, f0(c), d), at(c, f1(c), d), at(a, f1(a), d)]) for a, c in ((u0 + (u1 - u0) * i / N, u0 + (u1 - u0) * (i + 1) / N) for i in range(N)) if f1(a) - f0(a) > .002 or f1(c) - f0(c) > .002]
    strip('c', lambda u: -H, lambda u: H, 0)
    cut = lambda v: max(-H, min(H, v))
    if kind == 'towel':                                        # shards of red across the black
        for m, c, s0, s1, a in (('d', -.36 * w, 3.2 * h, 1.0 * h, 1), ('r', -.17 * w, .55 * h, .9 * h, 1), ('d', .16 * w, 1.3 * h, .5 * h, -1), ('r', .36 * w, .20 * h, .55 * h, -1), ('d', .44 * w, 1.0 * h, .9 * h, 1)):
            b.poly(m, [at(max(-w / 2, min(w / 2, u)), v, .02 if m == 'd' else .03) for u, v in ((c - s0 / 2 - a * .5 * h, -H), (c + s1 / 2 - a * .5 * h, -H), (c + s0 / 2 + a * .5 * h, H), (c - s1 / 2 + a * .5 * h, H))])
    elif kind == 'gold': strip('d', lambda u: -H, lambda u: cut(-H + .16 * h + .10 * h * math.sin(u * .25)), .02)
    for s in (-1, 1): strip('e', lambda u, s=s: s * (H - e / 2) - e / 2, lambda u, s=s: s * (H - e / 2) + e / 2, .05); b.poly('e', [at(s * w / 2 - s * q, v, .05) for q, v in ((0, -H), (e, -H), (e, H), (0, H))][::s]); b.tube('p', [at(s * w / 2, -H - .2), at(s * w / 2, H + .2)], .07, 5)
    M = {'c': (cloth, 'cloth'), 'd': (BLOOD if kind == 'towel' else AMBER, 'shard'), 'r': ((.40, .010, .014), 'slash'), 'e': (hem, 'hem'), 'i': (ink, 'ink'), 'p': ((.45, .43, .38), 'pole')}; mats = {}
    for q, (c, label) in M.items():
        m = mats[q] = K.material(f'fan {label} {name}', c, .85)
        if glow and q != 'p': p = m.node_tree.nodes['Principled BSDF']; p.inputs['Emission Color'].default_value = (*c, 1); p.inputs['Emission Strength'].default_value = glow; m.cycles.emission_sampling = 'NONE'        # the cloth takes the floodlights full on
    lift = .16; step = tall * 1.0; badge = kind != 'sky' and w > 20; x0 = -(len(text) - 1) / 2 * step + (tall * .26 if badge else 0)
    for i, ch in enumerate(text):                              # each character a little larger, lower or more tilted than the last, as the brush went
        size, drop, turn = ((1.14, .02, .05), (.98, -.04, -.03), (1.10, .05, .06), (1.16, -.01, -.02))[i % 4]; c, s = math.cos(turn), math.sin(turn); uc = x0 + i * step
        gh, gy, gw = GLYPH[ch]; K.letters(ch, RUN, tall * size * gh, lambda u, v, c=c, s=s, uc=uc, drop=drop + gy: at(uc + u * c - v * s, drop * tall + u * s + v * c, lift), mats['i'], coll, f'Banner {name} {i}', weight=.016, solid=True)
    if tail and w > 20:                                        # the last stroke flies off along the cloth, and dries
        u0 = x0 + (len(text) - 1) * step + tall * .22; L = w / 2 - u0 - .5; y = lambda t: -.30 * h - .09 * h * math.sin(math.pi * min(1, t * 1.25)) + .17 * h * t * t; W = lambda t: .085 * h * (1 - t) ** .55 * (.55 + .45 * math.sin(math.pi * min(1, .25 + t))); Q = 14
        rnd = random.Random(7)
        for j in range(5):
            lo, hi = -1 + .4 * j, -1 + .4 * (j + 1); end = (1.0, .72, .93, .62, .84)[j]
            for q in range(Q): t0, t1 = end * q / Q, end * (q + 1) / Q; dry = .06 + .30 * max(0, t0 - .35); g = lambda t, z: at(u0 + L * t, y(t) + W(t) * z, lift); b.poly('i', [g(t0, lo + dry * .4), g(t1, lo + dry * .4), g(t1, hi - dry * .4 + .02), g(t0, hi - dry * .4 + .02)])
    if badge:                                                  # the city's own round badge, no association's
        uc, R = -w / 2 + h * .52, h * .36; disc = lambda m, r, d: b.poly(m, [at(uc + r * math.cos(2 * math.pi * q / 28), r * math.sin(2 * math.pi * q / 28), d + ruffle * .2) for q in range(28)]); disc('i', R, .07); disc('e' if kind == 'towel' else 'c', R * .90, .09); disc('i', R * .84, .11); disc('e', R * .66, .13)
        mats['b'] = K.material(f'fan badge {name}', cloth if kind == 'gold' else WHITE, .8); K.letters('香', RUN, R * 1.0, lambda u, v: at(uc + u, v, .16 + ruffle * .2), mats['b'], coll, f'Badge {name}', weight=.02, solid=True)
    b.write({q: mats[q] for q in b.m}, coll)


def match(T, rows, coll, look):
    glow = .13 if look == 'night' else 0; P = T.P; ROW, UP = T.ROW, T.UP
    # where the two long banners lie: on the left stand, and on the back stand
    mid, r0, r1 = 12.0, 5, 15; d = ROW * (r0 + r1) / 2; side = (P(-(T.inn(mid) + d), mid, T.Z0 + UP * ((r0 + r1) / 2 + .5) + 1.15), (0, 1, 0), (-ROW, 0, UP), 43.0, (r1 - r0) * math.hypot(ROW, UP) - .6)
    far = [(text, kind, v, P(T.inn(v) + d, v, side[0][2])) for text, kind, v in (('香城勁揪', 'towel', 34.0), ('香城加油', 'gold', -14.0))]                       # and facing them on the right stand, for the city seen the other way round
    vb, zb = T.HV + T.OFF + 2.2, T.LOW + 1.1; q0, q1, ub = 15, 25, -21.5; back = (P(ub, vb + ROW * (q0 + q1) / 2, zb + .48 * ((q0 + q1) / 2 + .5) + 1.15), (1, 0, 0), (0, ROW, .48), 42.0, (q1 - q0) * math.hypot(ROW, .48) - .6)
    def clear(x, y, z):
        u, v = x - T.CX, y - T.CY
        if z < T.LOW + 1.2 and abs(u) > T.inn(v) - 1.95 and abs(v) < T.VE and z > T.LOW - 2.4: return True                 # under the boxes' balcony
        if v > vb + ROW * 8.5 and v < vb + ROW * 13.6 and any(abs(u - (43 + 11 * .22) * q) < 1.9 for q in (-.72, -.44, -.15, .15, .44, .72)): return True          # the ways in
        return (ROW * r0 < abs(u) - T.inn(v) < ROW * r1 and z_upper(u) and any(abs(v - m) < 21.7 for m in ([mid] if u < 0 else [f[2] for f in far]))) or (abs(u - ub) < 21.2 and vb + ROW * q0 < v < vb + ROW * q1)
    z_upper = lambda u: abs(u) > T.U0 - 3
    at, turn = seats([((*a[:2], a[2]), c, f) for a, c, f in rows], coll, clear); print('spectators', len(at))
    banner(coll, 'side', '香城勁揪', *side, 7.6, look, glow=glow or .10); banner(coll, 'back', '香城加油', *back, 7.2, look, kind='gold', glow=glow)
    for k, (v, w) in enumerate(((-58, '香城加油'), (-36, '香城勁揪'), (38, '香城加油'), (60, '香城勁揪'))): banner(coll, f'small {k}', w, P(-(T.inn(v) - .5) + .22, v, T.Z0 - .45), (0, 1, 0), (0, 0, 1), 13.0, 2.6, 2.3, look, .02, ('gold', 'towel')[k % 2], glow)
    for text, kind, v, o in far: banner(coll, 'far ' + kind, text, o, (0, -1, 0), (ROW, 0, UP), *side[3:], (7.6, 7.2)[kind == 'gold'], look, kind=kind, glow=glow or (.10 if kind == 'towel' else 0))
    for k, (v, w) in enumerate(((-58, '香城加油'), (-36, '香城勁揪'), (38, '香城加油'), (60, '香城勁揪'))): banner(coll, f'far small {k}', w, P(T.inn(v) - .5 - .22, v, T.Z0 - .45), (0, -1, 0), (0, 0, 1), 13.0, 2.6, 2.3, look, .02, ('gold', 'towel')[k % 2], glow)
    banner(coll, 'visitors', '曼城', P(30, vb - .15, zb - .1), (1, 0, 0), (0, 0, 1), 8.0, 2.0, 1.9, look, .02, 'sky', glow)
    rnd = random.Random(3); b = Batch()
    for i in rnd.sample(range(len(at)), 90):                     # flags on sticks
        p = V(at[i]); a = rnd.uniform(-.5, .9); f = V((math.cos(a), math.sin(a), 0)); h = rnd.uniform(1.9, 2.6); s = V((rnd.uniform(-.3, .3), rnd.uniform(-.3, .3), h)); w = 'sky' if away(p.x - T.CX, p.y - T.CY) else rnd.choice(('red', 'red', 'red', 'white', 'yellow')); b.tube('fan pole', [p + V((0, 0, .6)), p + s], .03, 4); g = [p + s + f * (1.7 * j / 4) + V((0, 0, .12 * math.sin(j * 1.9 + i))) for j in range(5)]
        for q, c in zip(g, g[1:]): b.poly('fan flag ' + w, [q, c, c - V((0, 0, 1.1)), q - V((0, 0, 1.1))])
    for i in rnd.sample(range(len(at)), 420):                    # towels held up over the head
        p = V(at[i]); a = turn[i]; f = V((math.cos(a), math.sin(a), 0)); s = V((-f.y, f.x, 0)); q = p + f * .12 + V((0, 0, 1.06)); w = 'sky' if away(p.x - T.CX, p.y - T.CY) else rnd.choice(('blood', 'blood', 'red', 'white')); c = [q + s * x + V((0, 0, z)) for x, z in ((-.62, 0), (.62, 0), (.62, .34), (-.62, .34))]; b.poly('fan flag ' + w, c); b.poly('fan flag ' + w, c[::-1]); c = [q + f * .02 + s * x + V((0, 0, z)) for x, z in ((-.38, .11), (.38, .11), (.38, .23), (-.38, .23))]; b.poly('fan flag ' + ('red' if w == 'white' else 'white'), c)
    for u, v, side_, head, act in PLAYERS: man(b, P(u * WING, v, T.PZ), side_, head if WING > 0 else 180 - head, act)
    b.ball('fan kit white', P(BALL[0] * WING, BALL[1], T.PZ + BALL[2]), .15, 10, 7)
    col = {**{f'fan flag {k}': c for k, c in SHIRT.items()}, 'fan flag blood': (.16, .008, .012), 'fan pole': (.45, .43, .38), 'fan kit skin': SKIN[0], 'fan kit boot': (.02, .018, .017), 'fan kit red': (.62, .015, .02), 'fan kit sky': (.25, .58, .88), 'fan kit white': (.80, .80, .78), 'fan kit lime': (.45, .75, .03), 'fan kit orange': (.90, .28, .02), 'fan kit dark': (.05, .06, .08), 'fan kit black': (.02, .02, .022)}
    b.write({n: K.material(n, col[n], .7) for n in b.m}, coll)
