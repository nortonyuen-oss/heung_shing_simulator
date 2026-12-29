"""What the three small open boats share: a moulded fibreglass shell, floor hatches, an outboard, cans, boxes and tyres.

Metres, true to scale. X from the transom (0) to the bow, Y to port (+), Z above the water."""
import math

import numpy as np
from mathutils import Vector as V

import boat_kit as B
import boat_look as Y
from boat_kit import SIDES, lerp

# faded, grimy glass fibre: shares of boat_look.AGE's kind
AGE = {**Y.AGE, 'hull': (.5, 1.2, .35, .5), 'boot': (1.5, 2.4, .2, .4), 'band': (.5, 1.1, .2, .1), 'inside': (.9, 1.7, .10, .25), 'lip': (.8, 1.4, .10, .25), 'edge': (.7, 1.5, .10, .3), 'hatch': (.9, 1.5, .10, .25), 'chest': (.5, 1.4, .10, 0), 'chestlid': (.5, 1.4, .10, 0), 'shell': (.4, 1.3, .15, 0),
       'board': (1.2, .9, .0, .35), 'crate': (.6, 1.4, 0, 0), 'greenbox': (.7, 1.0, 0, .1), 'cloth': (1.0, 1.4, 0, 0), 'motor': (.6, .9, .2, 0), 'motorleg': (.7, 1.2, .5, .2), 'pvc': (.6, 1.3, 0, 0), 'float': (1.2, 1.2, 0, 0), 'canyellow': (.6, 1.0, 0, 0), 'cangreen': (.6, 1.0, 0, 0), 'strap': (1.0, 1.6, 0, 0),
       'oldspar': (.8, 1.4, 0, .2), 'steel': (.3, .9, .5, 0), 'iron': (.3, .8, 1.0, 0), 'rubber': (.9, 1.2, 0, 0), 'pad': (.8, 1.2, 0, 0)}


def shell(b, H, floor, x1, lip=.09, t=.10, inner='inside', cap='lip', nose=None, bay=.34, crown=.03):
    """the skin, the inside down to the floor, the flat lip round the top and, forward of x1, the closed nose."""
    H.skin(b, n=70); aft = H.stern(floor) + .03; xs = np.linspace(aft, x1, 46); top = lambda x: H.half(min(1, H.u(x, H.rail(x))), H.rail(x)); inn = lambda x, s: V((x, s * max(.45 * top(x), top(x) - lip), H.rail(x))); e = H.L; b.box('edge', (e - .012, -top(e) - .02, H.rail(e) - .045), (e + .008, top(e) + .02, H.rail(e) + .016))
    foot = lambda x, s: V((x, s * max(.02, H.half(min(1, H.u(x, floor)), floor) - t), floor))
    for s in SIDES:
        B.sheet(b, cap, [[H.at(H.u(x, H.rail(x)), H.rail(x), s, .025) + V((0, 0, .012)), inn(x, s) + V((0, 0, .012))] for x in np.linspace(.0, H.L, 64)], flip=s > 0)
        B.sheet(b, 'edge', [[H.at(H.u(x, H.rail(x)), H.rail(x) - .045, s, .02), H.at(H.u(x, H.rail(x)), H.rail(x), s, .025) + V((0, 0, .012))] for x in np.linspace(.0, H.L, 64)], flip=s < 0)
        B.sheet(b, inner, [[foot(x, s), foot(x, s).lerp(inn(x, s), .5), inn(x, s) + V((0, 0, .012))] for x in xs], flip=s > 0)
    b.soft.update((inner, 'edge')); B.sheet(b, inner, [[foot(x, -1), V((x, 0, floor + .006)), foot(x, 1)] for x in xs], flip=True)
    r = H.rail(0); w = H.half(0, r); b.box(cap, (-.01, -w - .02, r - .05), (lip, w + .02, r + .014)); b.box(inner, (aft, -w + .06, floor), (max(lip - .01, aft + .02), w - .06, r - .02)); b.box('edge', (-.022, -w - .02, r - .06), (-.004, w + .02, r + .012))
    nose = nose or cap; T = np.linspace(-1, 1, 25); w1, wf = inn(x1, 1).y, foot(x1, 1).y                       # the solid nose; inside, the sides run together in a round
    def deck(t, k):                                       # k: from the after edge (0) to the tip (1); its rim tucked under the lip
        x = lerp(x1 + bay * (1 - abs(t) ** 4), H.L, k); w = inn(x, 1).y; y = t * lerp(w1, w + .012, min(1, k * 40)); c = max(0, 1 - (y / (w + .02)) ** 2); return V((x, y, H.rail(x) + .008 + crown * c * (1 - k ** 3)))
    rows = [[deck(t, k) for t in T] for k in np.linspace(0, 1, 28)]
    B.sheet(b, nose, rows, flip=True); lo = [V((x1 + min(bay * .72, H.stem(floor) - .10 - x1) * (1 - abs(t) ** 4), t * wf, floor)) for t in T]; B.sheet(b, inner, [lo, [a.lerp(c, .5) for a, c in zip(lo, rows[0])], rows[0]], flip=True); B.sheet(b, inner, [[V((x1, p.y, floor)) for p in lo], lo], flip=True)


def hatch(b, x0, x1, w0, w1, y, z, h=.07, mat='hatch', r=.05):
    """a moulded lid on the floor, its top edge rounded; w0, w1: half widths aft and forward."""
    P = [(x0, -w0), (x1, -w1), (x1, w1), (x0, w0)]
    def ring(d, zz):
        out = []
        for i, (px, py) in enumerate(P):
            a, c = P[i - 1], P[(i + 1) % 4]; p = V((px, py)); u = (V(a) - p).normalized(); v = (V(c) - p).normalized(); q = p + (u + v) * d
            for t in (0, .5, 1): e = (q + u * r).lerp(q, t).lerp(q.lerp(q + v * r, t), t); out.append(V((e.x, y + e.y, zz)))
        return out
    rows = [ring(0, z), ring(0, z + h - .02), ring(.015, z + h)]; rows = [q + q[:1] for q in rows]; B.sheet(b, mat, rows, flip=True); b.poly(mat, ring(.015, z + h))


def tyre(b, H, x, s, r=.27, w=.13, drop=.12):
    """a thin tyre hung flat on her side by a turn of rope over the rail."""
    zr = H.rail(x); u = H.u(x, zr); a = H.at(u, zr, s, .03); z = zr - drop - r; up = H.at(H.u(x, max(z, .05)), max(z, .05), s, .05); d = (up - a); d.normalize(); n = V((0, s, 0)); e = V((1, 0, 0)); n = e.cross(d) * (1 if e.cross(d).y * s > 0 else -1)
    c = a + d * (drop + r) + n * (w * .55); P = [c + e * r * math.cos(t) + d * r * math.sin(t) for t in np.linspace(0, 2 * math.pi, 25)[:-1]]; ring = []
    for i, p in enumerate(P): o = (p - c).normalized(); ring.append([p + o * w * .5 * math.cos(k) + n * w * .62 * math.sin(k) for k in np.linspace(0, 2 * math.pi, 9)])
    B.sheet(b, 'rubber', ring + ring[:1], flip=s > 0); b.soft.add('rubber'); q = c - d * (r + w * .5) + n * .01; b.tube('rope', [a + V((0, -s * .10, .02)), a + V((0, 0, .03)), q, c - d * (r - w * .5) - n * .02], .013, 5)


def outboard(b, x, y, z, k=1.0, cowl='motor', tilt=0.0, wrap=None):
    """an outboard on the transom at (x, y), its clamp at height z; k: size (1 is about 40 horsepower)."""
    c, s = math.cos(tilt), math.sin(tilt); at = lambda a, o, h: V((x - (a * c + h * s) * k, y + o * k, z + (h * c - a * s) * k))
    def loop(a, h, l, w, n=20): return [at(a + l * math.cos(t) * (1 if math.cos(t) > 0 else .92), w * math.copysign(abs(math.sin(t)) ** .8, math.sin(t)), h + (.05 if h > .3 else 0) * -math.cos(t)) for t in np.linspace(0, 2 * math.pi, n + 1)]
    body = [(.16, .10, .15, .10), (.16, .13, .23, .15), (.17, .20, .26, .175), (.18, .34, .28, .18), (.19, .47, .27, .17), (.19, .56, .22, .14), (.19, .60, .14, .085)]; mat = wrap or cowl
    B.sheet(b, mat, [loop(*v) for v in body], flip=True); b.soft.add(mat); b.poly(mat, loop(*body[-1])[:-1])
    if not wrap: B.sheet(b, 'trim', [[p + (p - at(.17, 0, .15)).normalized() * .004 for p in loop(.165, h, l, w)] for h, l, w in ((.135, .235, .153), (.165, .250, .164))], flip=True)
    leg = [(.17, .12, .10, .06), (.17, -.12, .085, .045), (.18, -.50, .08, .032), (.18, -.62, .09, .03)]; B.sheet(b, 'motorleg', [loop(*v, 12) for v in leg], flip=True); b.soft.add('motorleg')
    P = [at(-.0 + .06, 0, -.52), at(.36, 0, -.51), at(.36, 0, -.54), at(.06, 0, -.55)]; b.plate('motorleg', [p - V((0, .10 * k, 0)) for p in P], (0, .20 * k, 0)); b.tube('motorleg', [at(-.02, 0, -.70), at(.05, 0, -.70), at(.30, 0, -.70), at(.36, 0, -.70)], [.012 * k, .045 * k, .045 * k, .03 * k], 10); b.plate('motorleg', [at(.08, -.008, -.72), at(.26, -.008, -.72), at(.24, -.008, -.90), at(.16, -.008, -.90)], (0, .016 * k, 0))
    for q in range(3):
        t = 2 * math.pi * q / 3 + .4; r = lambda a, h, o: at(.33 + a, h * math.cos(t) - o * math.sin(t), -.70 + h * math.sin(t) + o * math.cos(t)); b.poly('iron', [r(0, .04, -.02), r(-.03, .13, -.06), r(-.01, .15, .02), r(.03, .11, .06), r(.02, .04, .02)]); b.poly('iron', [r(.004, .04, -.02), r(-.026, .13, -.06), r(-.006, .15, .02), r(.034, .11, .06), r(.024, .04, .02)][::-1])
    for o in SIDES: b.plate('motorleg', [at(-.10, o * .09 - .015, .10), at(.07, o * .09 - .015, .12), at(.09, o * .09 - .015, -.18), at(.04, o * .09 - .015, -.18), at(.02, o * .09 - .015, .0), at(-.10, o * .09 - .015, -.08)], (0, .03 * k, 0))
    return at


def can(b, x, y, z, mat, w=.27, d=.19, h=.40, turn=0.0):
    """a jerry can: shoulders, a handle and a cap."""
    c, s = math.cos(turn), math.sin(turn); at = lambda u, v, t: V((x + u * c - v * s, y + u * s + v * c, z + t)); r = .035
    def ring(e, t): return [at(px * (d / 2 - e) + (math.cos(a) - 0) * r - px * r, py * (w / 2 - e) + math.sin(a) * r - py * r, t) for px, py, a0 in ((1, 1, 0), (-1, 1, 1), (-1, -1, 2), (1, -1, 3)) for a in [a0 * math.pi / 2 + q * math.pi / 4 for q in (0, 1, 2)]]
    rows = [ring(.012, 0), ring(0, .02), ring(0, h * .3), ring(.006, h * .32), ring(0, h * .34), ring(0, h * .62), ring(.006, h * .64), ring(0, h * .66), ring(0, h * .84), ring(.03, h * .93), ring(.05, h * .94)]
    B.sheet(b, mat, [q + q[:1] for q in rows], flip=False); b.poly(mat, rows[-1]); b.tube(mat, [at(0, -w * .30, h * .92), at(0, -w * .26, h * 1.03), at(0, w * .10, h * 1.03), at(0, w * .14, h * .92)], .016, 6); b.tube('cap', [at(0, w * .30, h * .93), at(0, w * .30, h * 1.03)], .03, 10)


def chest(b, x0, x1, y0, y1, z, h, mat='chest', lid='chestlid', hinge=True, over=.015, t=.06):
    """an insulated box with a separate lid."""
    b.box(mat, (x0 + over, y0 + over, z), (x1 - over, y1 - over, z + h - t)); b.box('seam', (x0 + over + .008, y0 + over + .008, z + h - t - .002), (x1 - over - .008, y1 - over - .008, z + h - t + .008))
    P = lambda e, zz: [V((x0 + e, y0 + e, zz)), V((x1 - e, y0 + e, zz)), V((x1 - e, y1 - e, zz)), V((x0 + e, y1 - e, zz))]; rows = [P(0, z + h - t + .006), P(0, z + h - .015), P(.015, z + h)]; B.sheet(b, lid, [q + q[:1] for q in rows], flip=True); b.poly(lid, rows[-1]); b.poly(lid, rows[0][::-1])
    if hinge:
        for q in (.25, .75): yy = lerp(y0, y1, q); b.box('steel', (x1 - .014, yy - .02, z + h - t - .05), (x1 + .006, yy + .02, z + h - .025))


def cleat(b, x, y, z, k=1.0, across=True):
    d = V((0, 1, 0)) if across else V((1, 0, 0)); c = V((x, y, z)); o = V((1, 0, 0)) if across else V((0, 1, 0))
    for s in SIDES: b.tube('steel', [c + d * s * .035 * k, c + d * s * .035 * k + V((0, 0, .06 * k))], .012 * k, 7)
    b.tube('steel', [c + d * -.12 * k + V((0, 0, .066 * k)), c + V((0, 0, .062 * k)), c + d * .12 * k + V((0, 0, .066 * k))], [.007 * k, .014 * k, .007 * k], 7); b.box('steel', tuple(c - d * .06 * k - o * .025 * k), tuple(c + d * .06 * k + o * .025 * k + V((0, 0, .008))))
