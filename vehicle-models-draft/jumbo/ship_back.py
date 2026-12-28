"""The working side of the floating restaurant (its back), measured from two photographs taken from the air behind it.

Nothing here repeats the show front: tin walls, two glazed galleries, goods hoists, air conditioners, covered stairs.
Built as if well kept: the photographs show it rusted and patched in its last years."""
import math
import random

from mathutils import Vector as V

from ship_kit import UP, Face, globes, railing, tyre

K = lambda b, y: Face(b, (0, y, 0), (-1, 0, 0), (0, 1, 0))     # seen from behind: u = -x


def tin(b, mat, a, c, d, e, pitch=.22, h=.035):
    """a ribbed sheet: a -> c its upper edge, d -> e its lower edge (d under a)."""
    a, c, d, e = map(V, (a, c, d, e))
    n = max(2, round((c - a).length / pitch)) * 2
    nr = (c - a).cross(d - a).normalized()
    if nr.z < 0 or (abs(nr.z) < 1e-6 and nr.y < 0): nr = -nr
    vs = []
    for i in range(n + 1):
        o = nr * (h if i % 2 else 0)
        vs += [a.lerp(c, i / n) + o, d.lerp(e, i / n) + o]
    b.mesh(mat, vs, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(n)])


def slider(f, u0, u1, v0, v1, n=4, d=0.0, kitchen=False):
    """an aluminium sliding window of n panes. kitchen: white tube lights behind it, and what stands on the worktops."""
    if not kitchen: f.box('glass', u0, u1, v0, v1, d - .03, d + .01)
    else:
        q = random.Random(f'{u0:.2f} {v0:.2f} {f.o.y:.1f}')
        w, h = (u1 - u0) / n, v1 - v0
        for i in range(n):
            a = u0 + w * i
            f.box(q.choice(('kitchen', 'kitchen', 'kitchen', 'kitchen2')), a, a + w, v0, v1, d - .03, d + .01)
            if q.random() < .75:                          # pots, shelves, somebody's back
                c, t = a + w * q.uniform(.15, .6), h * q.uniform(.18, .5)
                f.box('kitchen3', c, min(a + w, c + w * q.uniform(.25, .5)), v0, v0 + t, d + .01, d + .013)
        for a, c in ((u0 + .12, u0 + (u1 - u0) * .47), (u0 + (u1 - u0) * .53, u1 - .12)):
            f.box('tubelight', a, c, v1 - h * .24, v1 - h * .24 + .075, d + .013, d + .02)
    for a in ((u0, u1, v0, v0 + .07), (u0, u1, v1 - .07, v1)): f.box('alu', *a, d, d + .06)
    for i in range(n + 1):
        u = u0 + (u1 - u0) * i / n
        f.box('alu', max(u0, u - .035), min(u1, u + .035), v0, v1, d, d + .05)


def aircon(b, x, y, z, w=1.05, h=.95, d=.8, fan=False):
    b.box('ac', (x - w / 2, y - d / 2, z), (x + w / 2, y + d / 2, z + h))
    if fan:
        f = K(b, y + d / 2)
        r = min(w, h) * .4
        f.plate('ink', [(-x + r * math.cos(t * math.pi / 8), z + h / 2 + r * math.sin(t * math.pi / 8)) for t in range(16)], 0, .02)
        for t in range(3): f.rod('ac', [(-x + r * math.cos(t * math.pi / 3), z + h / 2 + r * math.sin(t * math.pi / 3)), (-x - r * math.cos(t * math.pi / 3), z + h / 2 - r * math.sin(t * math.pi / 3))], .02, .03, 4)
    else:                                                  # the big ones: louvred sides, the fan on top
        f = K(b, y + d / 2)
        for i in range(6): f.box('steel', -x - w * .42, -x + w * .42, z + h * (.14 + .13 * i), z + h * (.17 + .13 * i), 0, .015)
        b.box('ink', (x - w * .4, y - d * .4, z + h), (x + w * .4, y + d * .4, z + h + .02))


def stair(b, s, deck):
    """the covered stair from the roof deck down to the second floor's end."""
    y0, y1 = 19.42, 20.62
    P = [(21.6, deck + .1), (24.4, deck + .1), (27.0, 10.35), (29.0, 10.35), (35.2, 5.95), (36.6, 5.95)]
    W = [V((s * x, 0, z)) for x, z in P]
    for p, q in zip(W, W[1:]):
        flat = abs(p.z - q.z) < .01
        for y in (y0, y1): b.plate('greenframe', [p + V((0, y, -.32)), q + V((0, y, -.32)), q + V((0, y, .06)), p + V((0, y, .06))], (0, .06, 0))
        if flat: b.box('greenframe', (p.x, y0, p.z - .1), (q.x, y1, p.z))
        else:
            n = max(2, round(abs(p.z - q.z) / .19))
            for i in range(n):
                a, c = p.lerp(q, i / n), p.lerp(q, (i + 1) / n)
                b.box('tread', (a.x, y0 + .06, c.z), (c.x, y1, c.z + .05))
        for y in (y0 + .05, y1):                          # red bars either side
            for h in (.35, .7, 1.02): b.tube('rail', [p + V((0, y, h)), q + V((0, y, h))], .025, 5)
            for i in range(max(1, round((q - p).length / 1.4)) + 1):
                c = p.lerp(q, i / max(1, round((q - p).length / 1.4)))
                b.tube('rail', [c + V((0, y, 0)), c + V((0, y, 2.35))], .035, 5)
        # the pitched cover, with a deep board along its edge
        m = (y0 + y1) / 2
        for y, t in ((y0 - .3, -1), (y1 + .3, 1)):
            b.plate('greenroof', [p + V((0, m, 2.95)), q + V((0, m, 2.95)), q + V((0, y, 2.45)), p + V((0, y, 2.45))], (0, 0, -.05))
            b.plate('greenframe', [p + V((0, y, 2.15)), q + V((0, y, 2.15)), q + V((0, y, 2.47)), p + V((0, y, 2.47))], (0, -.04 * t, 0))
    for x in (21.7, 24.3): b.box('greenframe', (s * x - .07, y1 - .1, 11.9), (s * x + .07, y1 + .02, deck + 2.6))
    b.box('greenframe', (s * 21.6, 17.6, deck - .05), (s * 23.0, y1, deck + .06))


def hoist(b, x0, x1, top, deck, lids):
    """a goods hoist in its steel cage, a shutter at each floor, and at the foot the arm that holds a tyre fender."""
    y0, y1 = 18.6, 20.9
    for x in (x0, x1):
        for y in (y0, y1): b.box('greenframe', (x - .06, y - .06, .9), (x + .06, y + .06, top))
    for z in (2.1, 5.35, 8.9, 12.2):
        b.box('greenframe', (x0, y0, z - .12), (x1, y1, z))
        b.box('greenframe', (x0, y1 - .05, z + 1.0), (x1, y1, z + 1.06))
    b.box('core', (x0 + .1, 17.4, 1.2), (x1 - .1, 18.9, 12.3))
    f = K(b, 19.2)
    for z, m in zip((5.5, 9.05), lids):
        f.box(m, -x1 + .25, -x0 - .25, z, z + 2.5, 0, .05)
        for i in range(1, 4): f.box('greenframe', -x1 + .25, -x0 - .25, z + .62 * i, z + .62 * i + .05, .05, .08)
        f.box('greenframe', -(x0 + x1) / 2 - .03, -(x0 + x1) / 2 + .03, z, z + 2.5, .05, .08)
    m = (x0 + x1) / 2
    for x in (x0 + .5, x1 - .5): b.box('greenframe', (x - .08, 18.2, .75), (x + .08, 22.0, .95))
    b.box('stage', (x0 + .45, 19.0, .95), (x1 - .45, 21.9, 1.02))
    tyre(b, (m, 22.0, .55), (0, 1, 0), .62, .34)


def back(b, F1, F2, F3, DECK, PROM, DEEP):
    D = DECK + .02
    # the ground floor: a walk along the hull behind a railing, a dark wall with doors
    b.box('promdeck', (-32.1, DEEP - .4, F1 - .15), (32.1, 20.1, F1)); b.box('hull', (-32.1, DEEP - .4, -.9), (32.1, 20.0, F1 - .15))
    b.box('hulltrim', (-32.1, 19.98, .62), (32.1, 20.05, .72))
    g = K(b, DEEP - .28)
    g.box('redwall', -32.7, 32.7, PROM, 5.2, -.1, 0)
    for u in (-30.5, -27.0, -20.8, -17.6, 14.9, 18.1, 24.5, 28.0): slider(g, u, u + 2.4, 3.0, 4.4, 3, kitchen=True)
    for u in (-23.6, 21.6): g.box('dark', u, u + 1.3, F1, 4.4, 0, .03)
    for a, c in ((12.75, 31.9), (-31.9, -12.55)): railing(b, [(c, 19.95, F1), (a, 19.95, F1)], gap=1.25)
    for x in (30.2, 20.0, 15.9, -15.0, -20.4, -30.2): globes(b, x, 19.3, F1, 2.3, n=5)
    # the tin walls of the two upper floors: pink on the one half, white on the other
    for s, m, edge in ((1, 'pinkwall', 12.5), (-1, 'whitewall', 12.05)):
        y = 19.62
        x = lambda v: s * v
        b.box(m, (x(15.0), DEEP - .3, 5.3), (x(24.2), y, 11.75)); b.box(m, (x(edge), DEEP - .3, 9.45), (x(15.0), y - .04, 11.85))
        b.plate(m, [(x(24.2), y - .05, 5.3), (x(36.8), y - .05, 5.3), (x(36.8), y - .05, 5.75), (x(29.8), y - .05, 9.0), (x(24.2), y - .05, 11.5)], (0, -1.5, 0))
        b.box(m, (x(31.2), DEEP - .3, 9.1), (x(36.9), 18.6, 12.2)); b.box(m, (x(24.2), DEEP - .3, 5.3), (x(34.5), 18.0, 12.3))
        f = K(b, y)
        U = lambda a, c: sorted((-x(a), -x(c)))
        f.box(m, *U(15.0, 24.2), 8.72, 8.95, 0, .1); f.box(m, *U(15.0, 24.2), 11.55, 11.8, 0, .06)
        for i in range(24): u = U(15.0, 24.2)[0] + 9.2 * (i + .5) / 24; f.box(m, u - .03, u + .03, 8.95, 11.55, 0, .03)
        for v in (15.1, 24.1): f.box(m, *U(v - .06, v + .06), 5.3, 11.75, 0, .07)
        b.box('core', (x(edge), DEEP - .3, 5.3), (x(15.0), DEEP + .1, 9.45))
        for z in (5.4, 8.95): b.plate('shelf', [(x(edge), 18.0, z + .25), (x(15.0), 18.0, z + .25), (x(15.0), 20.3, z), (x(edge), 20.3, z)], (0, 0, -.06))
        f2 = K(b, DEEP + .12); slider(f2, *U(edge + .2, 14.8), 6.6, 8.2, 3, kitchen=True)
        railing(b, [(x(15.0), 19.7, 5.45), (x(edge), 19.7, 5.45)], 'low', gap=1.2, h=.9)
        if s > 0:                                         # a pale band with low windows in it
            f.box('whitewall', *U(15.05, 24.15), 6.85, 7.95, 0, .03)
            for v in (15.3, 18.0, 20.7): slider(f, *U(v, v + 2.3), 7.0, 7.8, 4, .035, True)
        else:
            for v in (14.65, 17.0): pass
            slider(f, *U(15.2, 17.0), 7.2, 8.45, 4, .02, True); slider(f, *U(17.35, 19.2), 7.2, 8.45, 4, .02, True)
            for a, c in ((19.5, 21.2), (21.5, 24.0)):     # two roller shutters
                for i in range(18): f.box('whitewall', *U(a, c), 5.45 + .17 * i, 5.57 + .17 * i, 0, .05)
        for v in ((17.4,) if s > 0 else (17.1, 21.35)):   # the red pipes down to the water
            b.tube('red', [(x(v), y + .22, 9.4), (x(v), y + .22, .9)], .16, 10)
        # the deck's edge above: a white-panelled railing over tiles and a tin awning, lamps along it
        railing(b, [(x(21.4), 17.45, DECK + .08), (x(edge + .3), 17.45, DECK + .08)], gap=1.25, h=1.0)
        for v in ((20.6, 16.6, 13.0) if s > 0 else (19.0, 13.6)): globes(b, x(v), 17.0, D, 2.3, n=4)
        lo, hi = sorted((x(edge + .2), x(21.4)))
        tin(b, 'greentin' if s > 0 else 'whitetin', (hi, 17.6, 13.05), (lo, 17.6, 13.05), (hi, 20.35, 12.1), (lo, 20.35, 12.1))
        stair(b, s, DECK)
    # the hoists either side of the galleries, and the pipes beside them
    hoist(b, 9.65, 12.35, 15.4, DECK, ('shutterred', 'shuttergreen')); hoist(b, -12.0, -9.6, 15.2, DECK, ('shuttergreen', 'shuttergreen'))
    m, a, c = (9.65 + 12.35) / 2, 9.4, 12.6                # the first has a small pitched roof
    b.plate('greenroof', [(a, 19.7, 16.0), (c, 19.7, 16.0), (c, 21.2, 15.4), (a, 21.2, 15.4)], (0, 0, -.05)); b.plate('greenroof', [(a, 19.7, 16.0), (c, 19.7, 16.0), (c, 18.2, 15.4), (a, 18.2, 15.4)], (0, 0, -.05))
    for i, x in enumerate((9.42, 9.24, 9.08)): b.tube('steel', [(x, 20.95, 1.2), (x, 20.95, 12.6), (x, 18.7, 13.2 + .2 * i), (x, 18.7, 18.0 - .6 * i)], .07, 7)
    for i, x in enumerate((-7.0, -7.35)): b.tube('steel', [(x, 21.1, 2.4), (x, 21.1, 12.9)], .07, 7)
    # the two glazed galleries, one over the other, on green brackets
    x0, x1, y = -9.5, 8.95, 20.55
    f = K(b, y)
    for z0, zw, zt in ((9.3, 10.83, 12.0), (6.0, 7.5, 8.55)):
        b.box('alupanel', (x0, DEEP - .4, z0), (x1, y - .02, zt + .15)); f.box('alupanel', -x1, -x0, z0, zw, -.05, 0)
        cuts = [-x1, -x1 + 1.75] + [-x1 + 1.75 + (x1 - x0 - 4.3) * i / 7 for i in range(1, 8)] + [-x0]
        for a, c in zip(cuts, cuts[1:]):
            slider(f, a + .06, c - .06, zw, zt, 4 if c - a < 2.2 else 5, kitchen=True)
        for i in range(25):
            u = -x1 + (x1 - x0) * i / 24
            f.box('greenframe', u - .025, u + .025, z0, zw - .06, 0, .04)
            b.tube('greenframe', [f.p(u, z0, .02), f.p(u, zw - .5, .5), f.p(u, zw - .08, .04)], .022, 4)
        f.box('greenframe', -x1, -x0, (z0 + zw) / 2 - .03, (z0 + zw) / 2 + .03, 0, .03); f.box('greenframe', -x1, -x0, zw - .1, zw - .04, 0, .06)
        lo = z0 - .45
        b.plate('shelf', [(x0, y - .2, lo + .4), (x1, y - .2, lo + .4), (x1, y + .85, lo), (x0, y + .85, lo)], (0, 0, -.05))
    tin(b, 'tinroof', (x1 + .1, 17.7, 12.65), (x0 - .1, 17.7, 12.65), (x1 + .1, 21.0, 12.2), (x0 - .1, 21.0, 12.2), .2, .03)
    # under them the kitchen float's deck, closed with green canvas
    b.box('stage', (x0, 19.8, 2.25), (x1, 21.4, 2.4)); b.box('hull', (x0, 19.9, .3), (x1, 21.2, 2.25))
    n = 60
    vs = []
    for i in range(n + 1):
        w = 21.05 + .07 * math.sin(i * 1.9) + .05 * math.sin(i * .7)
        vs += [(x1 - (x1 - x0) * i / n, w, 5.45 + .06 * math.sin(i * .9)), (x1 - (x1 - x0) * i / n, w + .1, 2.55 + .1 * math.sin(i * .5))]
    b.mesh('tarp', vs, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(n)]); b.soft.add('tarp')
    # the lean-to behind the roof house: green walls, a flat tin roof under the eaves, doors
    for a, c, w, h in ((9.3, -4.6, 16.1, 16.35), (-4.6, -20.4, 15.2, 16.1)):
        b.box('greenwall', (c, 12.2, DECK), (a, w, h)); b.box('shelf', (c - .1, 12.3, h), (a + .1, w + .5, h + .06))
        q = K(b, w)
        for i in range(round((a - c) / 1.3) + 1): u = -a + 1.3 * i; q.box('greenwall', u - .03, u + .03, DECK, h, 0, .05)
    q = K(b, 16.1)
    for u in (-3.4, -1.9): q.box('timber', u, u + 1.3, DECK, 15.8, 0, .06); q.box('timberhi', u + .15, u + 1.15, DECK + .3, 15.5, .06, .09)
    q = K(b, 15.2)
    for u, w in ((5.2, .95), (13.6, 1.1)): q.box('dark', u, u + w, DECK, 15.3, 0, .06)
    slider(q, 6.6, 8.8, 14.0, 15.4, 3); slider(q, 16.3, 19.4, DECK + .2, 15.4, 4)
    for u in (10.5, 14.9): q.box('white', u, u + 1.4, 15.62, 15.68, 0, .08)
    # a green covered way along the deck on the other half
    for x in (12.9, 16.2, 19.6, 23.0):
        for yy in (15.0, 16.7): b.tube('rail', [(x, yy, DECK), (x, yy, 15.45)], .045, 6)
    b.plate('greenroof', [(12.6, 15.8, 16.0), (23.4, 15.8, 16.0), (23.4, 17.0, 15.45), (12.6, 17.0, 15.45)], (0, 0, -.05)); b.plate('greenroof', [(12.6, 15.8, 16.0), (23.4, 15.8, 16.0), (23.4, 14.6, 15.45), (12.6, 14.6, 15.45)], (0, 0, -.05))
    tin(b, 'greentin', (20.5, 14.9, 15.4), (13.2, 14.9, 15.4), (20.5, 14.9, DECK), (13.2, 14.9, DECK))
    # six big air conditioners and three small on a shelf under the eaves
    b.box('steel', (-3.6, 16.1, 16.62), (9.2, 17.3, 16.7))
    for i in range(5): b.tube('steel', [(-3.4 + 3.1 * i, 16.15, 15.7), (-3.4 + 3.1 * i, 17.25, 16.62)], .035, 5)
    for i in range(6): aircon(b, 5.55 - 1.62 * i, 16.75, 16.72)
    for x in (8.6, 7.4): aircon(b, x, 16.8, 16.72, .85, .7, .35, True)
    aircon(b, -10.6, 15.1, 16.2, 1.0, 1.25, .9); aircon(b, -17.0, 15.35, 16.2, 1.25, .95, .5, True); aircon(b, 14.3, 13.6, 16.75, .95, 1.2, .5, True)
    # the kitchen stair up to the deck, a pale blue wedge with a brown roof
    for yy in (17.7, 19.3): b.plate('bluewall', [(7.2, yy, 12.6), (-.5, yy, 12.6), (-.5, yy, 16.35), (1.6, yy, 16.35), (7.2, yy, 13.2)], (0, .08, 0))
    b.box('bluewall', (-.5, 17.7, 12.6), (-.42, 19.38, 16.35))
    b.plate('brownroof', [(7.4, 17.5, 13.22), (1.6, 17.5, 16.42), (1.6, 19.55, 16.42), (7.4, 19.55, 13.22)], (0, 0, .07)); b.box('brownroof', (1.65, 17.5, 16.38), (-.7, 19.55, 16.47))
    railing(b, [(-.9, 17.45, DECK + .08), (-9.3, 17.45, DECK + .08)], gap=1.25, h=1.0)
    globes(b, -8.0, 17.0, D, 2.3, n=4)
    b.tube('shelf', [(-3.9, 17.9, 12.9), (-3.9, 17.9, 16.6), (-3.98, 17.9, 16.85), (-4.2, 17.9, 16.95), (-4.4, 17.9, 16.8)], .1, 8)
