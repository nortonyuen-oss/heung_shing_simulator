"""What makes a model sit among the game's own buildings: plant on the roofs, trees and lamps on a paved lot, years of
rain on the walls, and (on the finished picture) the drawn outlines and the deeper contrast of the hand-made art."""
import math
import random

import bpy
import numpy as np
from mathutils import Vector as V

import vehicle_kit as K
import ship_age
from ship_kit import Face

MATS = {'leaf': ((.055, .135, .025), .8), 'leaf2': ((.095, .19, .03), .8), 'leaf3': ((.03, .085, .02), .8), 'trunk': ((.10, .065, .04), .9), 'pave': ((.36, .33, .29), .9), 'curb': ((.50, .48, .44), .9), 'soil': ((.07, .05, .035), .95),
        'unit': ((.50, .51, .49), .6), 'fan': ((.05, .055, .06), .6), 'tank': ((.52, .54, .54), .45), 'pipe': ((.44, .44, .42), .5), 'pole': ((.10, .16, .15), .5), 'lamp': ((.85, .82, .70), .4), 'bin': ((.70, .24, .03), .6), 'hydrant': ((.55, .03, .02), .5), 'hut': ((.50, .47, .40), .8), 'door': ((.09, .17, .15), .6)}
# faded, grime, rust, flaking paint
AGE = {'curb': (.1, .6, 0, 0), 'unit': (.1, .7, .30, 0), 'tank': (.1, .6, .35, 0), 'pipe': (.1, .5, .45, 0), 'hut': (.1, .75, .05, 0), 'door': (.3, .5, .2, .1), 'pole': (.2, .4, .2, 0)}


# ── things on roofs ──
def chiller(b, x, y, z, w=4.6, d=2.6, h=2.1):
    """a big air-conditioning unit on feet, grilles round it and fans on top."""
    b.box('fan', (x - w / 2 + .1, y - d / 2 + .1, z + .1), (x + w / 2 - .1, y + d / 2 - .1, z + h - .5)); b.box('unit', (x - w / 2, y - d / 2, z + h - .6), (x + w / 2, y + d / 2, z + h)); b.box('unit', (x - w / 2, y - d / 2, z + .25), (x + w / 2, y + d / 2, z + .55))
    n = max(2, round(max(w, d) / .8))
    for k in range(n + 1):
        t = k / n - .5
        if w >= d: [b.box('unit', (x + t * (w - .16) - .08, y + s * d / 2 - .09, z + .5), (x + t * (w - .16) + .08, y + s * d / 2 + .09, z + h - .55)) for s in (-1, 1)]
        else: [b.box('unit', (x + s * w / 2 - .09, y + t * (d - .16) - .08, z + .5), (x + s * w / 2 + .09, y + t * (d - .16) + .08, z + h - .55)) for s in (-1, 1)]
    m = max(1, round(max(w, d) / min(w, d))); r = min(w, d) * .38
    for k in range(m):
        t = (k + .5) / m - .5; c = (x + t * w, y) if w >= d else (x, y + t * d)
        b.tube('unit', [(*c, z + h - .05), (*c, z + h + .28)], r + .14, 14); b.tube('fan', [(*c, z + h), (*c, z + h + .31)], r, 14)


def tank(b, x, y, z, r=1.5, h=2.8):
    for a in range(4): t = math.pi / 4 + a * math.pi / 2; b.tube('pipe', [(x + r * .7 * math.cos(t), y + r * .7 * math.sin(t), z), (x + r * .7 * math.cos(t), y + r * .7 * math.sin(t), z + 1.0)], .1, 4)
    b.tube('tank', [(x, y, z + .9), (x, y, z + .9 + h)], r, 16); b.tube('tank', [(x, y, z + .9 + h), (x, y, z + 1.3 + h)], [r * .98, r * .3], 16); b.tube('pipe', [(x + r, y, z), (x + r, y, z + h)], .09, 4)


def pipes(b, pts, n=2, r=.14, gap=.5, z=.35):
    """a run of pipes along the roof, side by side."""
    for k in range(n):
        b.tube('pipe', [(x + k * gap, y + k * gap, h + z) for x, y, h in pts], r, 6)


def duct(b, x0, y0, x1, y1, z, h=.9): b.box('unit', (min(x0, x1), min(y0, y1), z + .3), (max(x0, x1), max(y0, y1), z + .3 + h))


def vent(b, x, y, z): b.tube('pipe', [(x, y, z), (x, y, z + .9)], .22, 8); b.tube('unit', [(x, y, z + .9), (x, y, z + 1.25)], [.48, .2], 8)


def hut(b, x, y, z, w=4, d=3.4, h=3):
    b.box('hut', (x - w / 2, y - d / 2, z), (x + w / 2, y + d / 2, z + h)); b.box('deck', (x - w / 2 - .25, y - d / 2 - .25, z + h), (x + w / 2 + .25, y + d / 2 + .25, z + h + .25))
    for s in (-1, 1): Face(b, (x, y + s * d / 2, z), (-s, 0, 0), (0, s, 0)).box('door', -1.0, .1, .05, 2.2, -.1, .06)


def aerial(b, x, y, z, h=5):
    b.tube('pipe', [(x, y, z), (x, y, z + h)], [.1, .05], 5)
    for k in range(3): b.tube('pipe', [(x - .9 + .2 * k, y, z + h * (.6 + .15 * k)), (x + .9 - .2 * k, y, z + h * (.6 + .15 * k))], .045, 4)


def roof(b, x0, y0, x1, y1, z, seed, keep=(), share=1.0):
    """a flat roof filled the way the city's are: units in rows, a tank or two, pipes between, vents. keep: boxes (x0, y0, x1, y1) left free."""
    rnd = random.Random(seed); busy = list(keep); put = 0
    def free(x, y, w, d, m=.7): return x - w / 2 > x0 and x + w / 2 < x1 and y - d / 2 > y0 and y + d / 2 < y1 and all(x + w / 2 + m < q[0] or x - w / 2 - m > q[2] or y + d / 2 + m < q[1] or y - d / 2 - m > q[3] for q in busy)
    area = (x1 - x0) * (y1 - y0) - sum((q[2] - q[0]) * (q[3] - q[1]) for q in keep)
    for kind, n, w, d in (('row', area / 210, 9.6, 2.8), ('chiller', area / 130, 4.6, 2.6), ('tank', area / 420, 3.4, 3.4), ('hut', area / 900, 4.4, 3.8), ('vent', area / 60, 1.2, 1.2), ('aerial', area / 500, 2, 1)):
        for _ in range(max(0, round(n * share))):
            for _ in range(40):
                f = rnd.random() < .5; W, D = (d, w) if f and kind in ('row', 'chiller') else (w, d); x, y = rnd.uniform(x0, x1), rnd.uniform(y0, y1)
                if not free(x, y, W, D): continue
                busy.append((x - W / 2, y - D / 2, x + W / 2, y + D / 2)); put += 1
                if kind == 'row': chiller(b, x, y, z, W, D, 2.2); duct(b, *((x - 1, y + D / 2, x + 1, y + D / 2 + .6) if W > D else (x + W / 2, y - 1, x + W / 2 + .6, y + 1)), z)
                elif kind == 'chiller': chiller(b, x, y, z, W, D, rnd.uniform(1.5, 2.1))
                elif kind == 'tank': tank(b, x, y, z, 1.35, rnd.uniform(2, 3))
                elif kind == 'hut': hut(b, x, y, z)
                elif kind == 'vent': vent(b, x, y, z)
                else: aerial(b, x, y, z)
                break
    for _ in range(round(area / 260 * share)):                   # pipes: straight, one turn, round whatever is there
        for _ in range(30):
            a, c, e, g = rnd.uniform(x0 + 1, x1 - 1), rnd.uniform(y0 + 1, y1 - 1), rnd.uniform(x0 + 1, x1 - 1), rnd.uniform(y0 + 1, y1 - 1)
            if all(max(a, e) + .8 < q[0] or min(a, e) > q[2] or c + .8 < q[1] or c > q[3] for q in busy) and all(e + .8 < q[0] or e > q[2] or max(c, g) + .8 < q[1] or min(c, g) > q[3] for q in busy) and abs(a - e) > 4:
                pipes(b, [(a, c, z), (e, c, z), (e, g, z)], rnd.choice((1, 2, 2, 3))); break


# ── things on the ground ──
def tree(b, x, y, z, h, rnd):
    b.tube('trunk', [(x, y, z), (x + rnd.uniform(-.2, .2), y, z + h * .5)], [.22, .14], 6); r = h * .30
    for k in range(13):
        a, q = rnd.uniform(0, 2 * math.pi), rnd.random(); s = r * (.95 if k < 3 else .62); u = (k / 12) ** 1.1
        b.ball(('leaf3', 'leaf', 'leaf', 'leaf2')[min(3, int(u * 4))], (x + math.cos(a) * r * .75 * q * (1.15 - u * .7), y + math.sin(a) * r * .75 * q * (1.15 - u * .7), z + h * (.48 + .42 * u)), s * rnd.uniform(.75, 1.05), 7, 5, .85)


def broadleaf(b, x, y, z, h, rnd):
    """a street tree with a crown of many small tufts, darker below: for the pictures where a tree is large enough to be looked at."""
    top = (x + rnd.uniform(-.2, .2), y, z + h * .5); b.tube('trunk', [(x, y, z), top], [.24, .15], 7); r = h * .36; lobes = [(rnd.uniform(0, 6.28), rnd.uniform(.35, .62), rnd.uniform(.50, .80)) for _ in range(6)]
    for a, q, v in lobes: b.tube('trunk', [top, (x + math.cos(a) * r * q, y + math.sin(a) * r * q, z + h * v)], [.10, .04], 5)
    for a, q, v in lobes + [(0, 0, .84)]:
        cx, cy, cz = x + math.cos(a) * r * q, y + math.sin(a) * r * q, z + h * v
        for _ in range(20):
            t, u = rnd.uniform(0, 6.28), rnd.uniform(-.9, 1); w = math.sqrt(1 - u * u); e = r * .52; b.ball('leaf2' if u > .55 and rnd.random() < .7 else 'leaf3' if u < -.1 or rnd.random() < .2 else 'leaf', (cx + e * w * math.cos(t), cy + e * w * math.sin(t), cz + e * u * .78), h * rnd.uniform(.035, .062), 6, 4, .75)


def bed(b, x0, y0, x1, y1, z, rnd, trees=0):
    """a raised bed: a low wall, soil, shrubs, now and then a tree."""
    b.box('curb', (x0, y0, z), (x1, y1, z + .75)); b.box('soil', (x0 + .3, y0 + .3, z + .7), (x1 - .3, y1 - .3, z + .82)); n = round((x1 - x0) * (y1 - y0) / 1.5)
    for _ in range(n): b.ball(rnd.choice(('leaf', 'leaf2', 'leaf3')), (rnd.uniform(x0 + .6, x1 - .6), rnd.uniform(y0 + .6, y1 - .6), z + 1.05), rnd.uniform(.5, .9), 6, 4, .8)
    for k in range(trees): tree(b, x0 + (x1 - x0) * (k + .5) / trees, (y0 + y1) / 2, z + .7, rnd.uniform(5.2, 7.4), rnd)


LAMPS = []                                                                       # where the street lamps put up in this run burn, for the night


def light(b, x, y, z, to=(0, 1), h=8.5):
    LAMPS.append((x + to[0] * 1.9, y + to[1] * 1.9, z + h)); b.tube('pole', [(x, y, z), (x, y, z + h), (x + to[0] * 1.8, y + to[1] * 1.8, z + h + .4)], [.16, .1, .07], 6); b.box('lamp', (x + to[0] * 1.9 - .45, y + to[1] * 1.9 - .45, z + h + .2), (x + to[0] * 1.9 + .45, y + to[1] * 1.9 + .45, z + h + .42))


def fence(b, a, c, z, mat='pole', h=1.05):
    a, c = V((*a, z)), V((*c, z)); n = max(1, round((c - a).length / 1.6)); up = V((0, 0, h))
    for s in (1, .55): b.tube(mat, [a + up * s, c + up * s], .06, 4)
    for k in range(n + 1): p = a.lerp(c, k / n); b.tube(mat, [p, p + up], .07, 4)


def lot(b, x0, y0, x1, y1, z, t=.8): b.box('pave', (x0 + .7, y0 + .7, z - t), (x1 - .7, y1 - .7, z)); b.box('curb', (x0, y0, z - t), (x1, y1, z - .08))


# ── years of weather ──
def weather(M, walls, roofs=('deck',), k=1.0):
    """over ship_age's finer wear, marks large enough to read at the game's size: rain streaks down the walls, soot under ledges, patched roofs."""
    for n in (*walls, *roofs):
        m = M.get(n)
        if m is None: continue
        p = m.node_tree.nodes['Principled BSDF']; s = p.inputs['Base Color']; q = ship_age.Nodes(m); mul = lambda a, c: q.math('MULTIPLY', a, c); out = s.links[0].from_socket if s.links else tuple(s.default_value)[:3]
        out = q.mix(.75 * k, out, q.mix(q.ramp(q.noise(.16, (1, 1, .7), 5, .6, off=13), .32, .68), (.60, .56, .50), (1.10, 1.08, 1.04)), 'MULTIPLY')
        if n in roofs:
            out = q.mix(mul(q.ramp(q.noise(.30, detail=7, rough=.72, off=31), .52, .66), .55 * k), out, (.085, .080, .068)); out = q.mix(mul(q.ramp(q.noise(.9, detail=3, off=71), .60, .66), .35 * k), out, (.42, .40, .36))
        else:
            side = q.ramp(q.up, .3, .7, 1.0, 0.0)
            out = q.mix(mul(mul(q.ramp(q.noise(.85, (1, 1, .045), 5, .68, off=17), .48, .70), side), .62 * k), out, (.075, .062, .046))
            out = q.mix(mul(mul(q.ramp(q.noise(1.7, (1, 1, .06), 4, .6, off=29), .61, .72), side), .45 * k), out, (.20, .075, .025))
        a = q.n.new('ShaderNodeAmbientOcclusion'); a.samples = 6; a.inputs['Distance'].default_value = 2.6
        out = q.mix(mul(q.ramp(a.outputs['AO'], .30, .90, 1.0, 0.0), .55 * k), out, (.035, .030, .024)); q.l.new(out, s)


def ground(M):
    """leaves that are not one flat green; paving laid in squares."""
    for n in ('leaf', 'leaf2', 'leaf3'):
        if n in M: p = M[n].node_tree.nodes['Principled BSDF']; q = ship_age.Nodes(M[n]); c = tuple(p.inputs['Base Color'].default_value)[:3]; q.l.new(q.mix(q.ramp(q.noise(2.6, detail=5, rough=.75), .36, .64), tuple(v * .35 for v in c), tuple(v * 1.75 + .01 for v in c)), p.inputs['Base Color'])
    if 'pave' in M:
        m = M['pave']; p = m.node_tree.nodes['Principled BSDF']; q = ship_age.Nodes(m); t = q.n.new('ShaderNodeTexBrick'); q.l.new(q.pos, t.inputs['Vector'])
        for s, v in (('Color1', (.37, .33, .28, 1)), ('Color2', (.27, .245, .215, 1)), ('Mortar', (.12, .11, .10, 1)), ('Scale', 1.0), ('Mortar Size', .07), ('Brick Width', 2.2), ('Row Height', 1.1)): t.inputs[s].default_value = v
        q.l.new(t.outputs['Color'], p.inputs['Base Color'])


def dress(M, age_k=.9):
    """age every city part; call after the model's own materials are aged."""
    ground(M); ship_age.age(M, age_k, {n: a for n, a in AGE.items() if n in M}, ())


# ── the finished picture ──
def ink(rgb, z, n, k, names, skip=('mull', 'pane', 'seam', 'leaf', 'soil', 'rail', 'fan', 'trunk', 'Sign'), far=5000, step=1.1, bare=()):
    """darken the picture where the depth jumps (an outline) and, lightly, where a wall turns a corner. rgb 0..1; z, n, k: depth, normal, which object."""
    fine = np.array([any(q.startswith(s) for s in skip) for q in names] + [True]); idx = np.clip(k - 1, -1, len(names) - 1); soft = fine[idx]
    a = lambda A, i, ax: np.roll(A, -i, ax); line, edge = np.zeros(z.shape, np.float32), np.zeros(z.shape, np.float32)
    for ax in (0, 1):
        jump = np.abs(a(z, 1, ax) - z); bend = np.abs(a(z, 1, ax) - 2 * z + a(z, -1, ax)); line = np.maximum(line, (bend > step) & (jump > step))
        edge = np.maximum(edge, ((a(n, 1, ax) * n).sum(-1) < .80) & ~soft & ~a(soft, 1, ax))
    import cv2
    if bare: thin = np.array([any(q.startswith(s) for s in bare) for q in names] + [False])[idx].astype(np.uint8); line = line * (1 - .8 * cv2.dilate(thin, np.ones((3, 3), np.uint8)))         # lattices too fine to outline: they would turn black
    line = cv2.GaussianBlur(line.astype(np.float32), (0, 0), .7); edge = cv2.GaussianBlur(edge.astype(np.float32), (0, 0), .6)
    return rgb * np.clip(1 - .55 * np.minimum(line * 1.25, 1) - .28 * np.minimum(edge * 1.25, 1), .2, 1)[..., None]


def grade(rgb, mask, amount=1.0):
    """the hand-made art's contrast: crisper, deeper darks, a touch warmer in the light."""
    import cv2
    rgb = rgb.astype(np.float32); m = mask[..., None]; blur = cv2.GaussianBlur(rgb * m, (0, 0), 5) / np.maximum(cv2.GaussianBlur(mask.astype(np.float32), (0, 0), 5), .05)[..., None]
    out = rgb + (rgb - blur) * .45 * amount; fine = cv2.GaussianBlur(out, (0, 0), .9); out = out + (out - fine) * .6 * amount
    out = np.clip(out, 0, 1); out = out * (1 - .55 * amount) + (out * out * (3 - 2 * out)) * .55 * amount; L = out.mean(-1, keepdims=True); out = L + (out - L) * (1 + .12 * amount)
    return np.clip(out * (1 + np.array([.03, .005, -.035]) * amount), 0, 1)
