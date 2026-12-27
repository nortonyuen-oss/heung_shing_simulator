"""A whole metro car body from a few numbers, for the designs that do not have the A01's body.

The running gear, couplers, gangway and the fittings' shapes are those of Norton's A01 (mtr-a01/source/model.py),
set out again for the car's own length; the sides, roof, coolers, saloon and pantograph are made here.

  spec = dict(L, cab (bool), x0 (where the body's straight sides begin: behind the cab front, or 0), floor ...)
  build(N, spec)      N: train_kit.tools()

Everything is in his measures: s metres back from the front end, y left, z up from the rail.
"""
import math

import shapely as sh
from shapely.geometry import box as rect
from mathutils import Vector

import train_kit as T

HERE = T.HERE
rounded = T.rounded


def lay(ns, m, shape, fn, out, du=0.6, dv=0.12, smooth=True):
    """An outline (u, v) laid on the sheet fn(u, v) -> (s, y, z), facing `out`."""
    shape = shape.simplify(0.0005)
    if shape.is_empty:
        return
    u0, v0, u1, v1 = shape.bounds
    vs, fs, seen, turn = [], [], {}, None

    def at(p):
        key = (round(p[0], 5), round(p[1], 5))
        if key not in seen:
            seen[key] = len(vs)
            vs.append(tuple(fn(*key)))
        return seen[key]
    for i in range(math.floor(v0 / dv), math.ceil(v1 / dv)):
        row = shape.intersection(rect(u0 - 1, i * dv, u1 + 1, (i + 1) * dv))
        if row.is_empty:
            continue
        for j in range(math.floor(u0 / du), math.ceil(u1 / du)):
            for part in T.whole(row.intersection(rect(j * du, i * dv, (j + 1) * du, (i + 1) * dv))):
                if part.area < 1e-8:
                    continue
                for t in sh.get_parts(sh.constrained_delaunay_triangles(part)):
                    f = [at(p) for p in list(sh.geometry.polygon.orient(t, 1).exterior.coords)[:3]]
                    if len(set(f)) < 3:
                        continue
                    if turn is None:
                        a, b, c = (Vector(vs[k]) for k in f)
                        turn = (b - a).cross(c - a).dot(Vector(out)) < 0
                    fs.append(tuple(f[::-1] if turn else f))
    ns['add'](m, vs, fs, smooth)


def rim(ns, m, outline, fn, d0, d1, inward):
    """The edge of an opening from depth d0 to d1: fn(u, v, d). inward: the faces look into the opening."""
    ring = list(outline.exterior.coords)[:-1]
    c = outline.centroid
    a, b = Vector(fn(*ring[0], d0)), Vector(fn(*ring[1], d0))
    e = Vector(fn(*ring[0], d1))
    towards = Vector(fn(c.x, c.y, d0)) - (a + b) / 2
    n = len(ring)
    vs = [fn(*p, d0) for p in ring] + [fn(*p, d1) for p in ring]
    flip = ((b - a).cross(e - a).dot(towards) > 0) != inward
    fs = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    ns['add'](m, vs, [f[::-1] for f in fs] if flip else fs, True)


def settings(ns, spec):
    """The car's own length, section and places, where his functions look for them."""
    L = spec['L']
    ns['L'] = L
    ns['widths'], ns['arc'] = spec['widths'], spec['arc']
    ns['curve'] = [(-y, z) for y, z in spec['arc'][:0:-1]] + spec['arc']
    ns['doorC'] = spec['doors']
    ns['bogies'] = spec['bogies']
    ns['axes'] = [x + t for x in spec['bogies'] for t in (-1.1, 1.1)]
    ns['boxes'] = spec['boxes']


def underneath(ns, spec):
    """His bogies, pipes, chests, couplers, gangway end."""
    src = (HERE / 'mtr-a01/source/model.py').read_text()
    cut = lambda a, b: src[src.index(a):src.index(b)]
    L = spec['L']
    end = cut('# inter-car diaphragm', '# Running gear.')
    gear = cut('# Running gear.', "root=bpy.data.objects.new(").replace('(22.921,', f'({L - .16},').replace('(.686,', f"({spec['x0'] + .1 if spec['cab'] else .16},")
    gear = gear.replace('[6.3,11.2,16.68]', repr([L * .30, L * .5, L * .70]))
    if spec.get('coupler_cab', True) is False:
        gear = gear.replace('for e in [-1,1]:\n part(', 'for e in [1]:\n part(')
    exec(compile(end + gear, 'a01 running gear', 'exec'), ns)
    if not spec['cab']:                                  # the other end the same: turned about the middle
        for name in ('25_Headstock', '26_Gangway'):
            v, f, a, mm = ns['meshdata'][name]
            ns['meshdata'][name + '_F'] = [[(-x, -y, z) for x, y, z in v], list(f), list(a), list(mm)]


def sides(ns, spec):
    """Body sides with their doorways and windows cut through, the doors in them, the lining behind."""
    N = ns
    W, L, x0 = N['W'], spec['L'], spec['x0']
    z0, z1 = spec['sole'], spec['widths'][-1][0]
    body, inside, rub, shut, black, steel, line, trim, glass = (N[k] for k in 'body inside rub shut black steel line trim glass'.split())
    dw, dz0, dz1 = spec['door_half'], spec['door_z'][0], spec['door_z'][1]
    ways = [rounded(x - dw, dz0, x + dw, dz1, .03) for x in spec['doors']]
    panes = [rounded(a, z, b, t, spec.get('pane_r', .10)) for a, b, z, t in spec['panes']]
    holes = sh.unary_union(ways + panes)
    bands = spec.get('bands', [])                        # (outline, material): painted, the first that covers a point
    for q in (-1, 1):
        side, out = 'L' if q == 1 else 'R', (0, q, 0)
        S = lambda x, z, d=0.0, q=q: (x, q * (W(z) + d), z)
        on = lambda m, shape, d=0.0, **k: lay(N, m, shape, lambda x, z: S(x, z, d), out, **k)

        def painted(shape, d):
            for band, m in bands:
                on(m, shape.intersection(band), d)
                shape = shape.difference(band)
            on(body, shape, d)

        N['part']('11_Side_' + side)
        wall = rect(x0, z0, L, z1).difference(holes)
        crew = []
        if spec.get('crew'):
            a, b = spec['crew']
            crew = [rounded(a, dz0 - .01, b, dz1, .04)]
            wall = wall.difference(crew[0])
        painted(wall, 0)
        for p in panes:                                  # glass glued on: a black border, the glass flush with it
            on(rub, p.difference(p.buffer(-.045)), -.004)
            on(glass, p.buffer(-.045), -.007)
            rim(N, rub, p, S, 0, -.13, True)
        lining = rect(max(x0, spec['saloon'][0]), 1.09, spec['saloon'][1], z1 - .02).difference(holes)
        lay(N, inside, lining, lambda x, z: S(x, z, -.133), (0, -q, 0))
        for z, w, m in ((z0 + .03, .012, shut), (dz0 - .035, .018, line), (dz1 + .055, .012, shut)):
            on(m, rect(x0, z, L, z + w), .002)
        for x in spec.get('joints', []):
            on(shut, rect(x - .004, z0, x + .004, z1), .0015)

        for c in crew:
            N['part']('12_Crew_' + side)
            a, b = spec['crew']
            leaf = c.buffer(-.018)
            hole = rounded(a + .15, spec['pane_z'][0], b - .15, spec['pane_z'][1], .07)
            rim(N, rub, c, S, 0, -.05, True)
            on(rub, c.difference(leaf), -.006)
            painted(leaf.difference(hole), -.010)
            on(rub, hole.difference(hole.buffer(-.03)), -.012)
            on(N['tint'], hole.buffer(-.03), -.016)
            for z in (1.30, 1.62):
                on(black, rounded(a + .07, z, a + .13, z + .15, .012), -.006)
                N['rod'](N['alloy'], S(a + .10, z + .02, .002), S(a + .10, z + .13, .002), .008)
            for dy in (-.05, .05):
                x = a if dy < 0 else b
                N['tube'](N['alloy'], [S(x + dy, z, h) for z, h in ((dz0 + .12, 0), (dz0 + .14, .038), (dz0 + 1.05, .038), (dz0 + 1.07, 0))], .013)

        for i, x in enumerate(spec['doors']):
            N['part']('13_Doorway_' + side)
            way = ways[i]
            rim(N, rub, way, S, 0, -.13, True)
            on(rub, way.buffer(.022).difference(way), .003)
            N['box'](steel, (x, q * (W(dz0) - .07), dz0 - .012), dw * 2 + .1, .16, .03, .008, 2)
            N['box'](N['dark'], (x, q * (W(dz1) - .09), dz1 + .02), dw * 2 + .1, .13, .07, .01, 1)
            for j in (-1, 1):                            # the door lamps
                N['disc'](N['amber'], S(x + j * .10, dz1 + .115, .012), 1, .024, .022, 14)
            for a in (-1, 1):
                N['part'](f"Door_{side}_{i + 1}_{'F' if a < 0 else 'B'}")
                e = sorted((x + a * .004, x + a * (dw - .004)))
                leaf = rect(e[0], dz0 + .02, e[1], dz1 - .012)
                c = (e[0] + e[1]) / 2
                h = spec['door_pane'] / 2
                hole = rounded(c - h, spec['pane_z'][0], c + h, spec['pane_z'][1], spec.get('door_r', .08))
                d = spec.get('door_d', -.045)
                painted(leaf.difference(hole), d)
                lay(N, inside, leaf.difference(hole), lambda u, z: S(u, z, d - .036), (0, -q, 0))
                on(rub, hole.difference(hole.buffer(-.032)), d - .002)
                on(glass, hole.buffer(-.032), d - .006)
                meet = x + a * .004
                on(rub, rect(min(meet, meet + a * .022), dz0 + .02, max(meet, meet + a * .022), dz1 - .012), d + .003)
                for z in (dz0 + .05, dz1 - .04):
                    on(line, rect(e[0] + .03, z, e[1] - .03, z + .010), d + .002)


def topside(ns, spec):
    """The roof: his arc, drip rails, joints; then the coolers."""
    N = ns
    L, x0, arc = spec['L'], spec['x0'], spec['arc']
    Z = N['Z']
    N['part']('14_Roof')
    N['grid'](N['roof'], [[(x, y, z) for y, z in N['curve']] for x in (x0, L)], (0, 0, 1))
    for q in (-1, 1):
        for y in spec.get('ribs', (.80, .95, 1.10, 1.25)):
            N['rod'](N['steel'], (x0 + .01, q * y, Z(y) - .003), (L, q * y, Z(y) - .003), .011, 8)
        y, z = arc[-3]
        N['tube'](N['trim'], [(x0 + .01, q * (y + .006), z), (L, q * (y + .006), z)], .013)
    for x in [x0 + .02] + [x0 + (L - x0) * k / 6 for k in range(1, 6)] + [L - .05]:
        N['tube'](N['shut'], [(x, y, z) for y, z in N['curve']], .006)
    for k, (x, l) in enumerate(spec['coolers']):
        N['part'](f'15_Cooler_{k + 1}')
        cooler(N, x, l, spec.get('cooler_w', 1.62), Z(0) - .05, spec.get('cooler_h', .20))
    N['part']('14_Roof')
    for x, l in spec.get('hatches', []):
        N['box'](N['steel2'], (x, 0, Z(0) + .004), l, .80, .05, .04, 2, .012)
        N['box'](N['roof'], (x, 0, Z(0) + .028), l - .06, .74, .03, .03, 2, .010)
        for j in (-1, 1):
            N['box'](N['steel'], (x + j * (l / 2 - .1), 0, Z(0) + .048), .05, .30, .02, .01)


def cooler(N, x, l, w, z, h):
    """A roof cooler: a low rounded box, louvres down its shoulders, two pairs of fans under round guards."""
    t = z + h
    N['box'](N['steel2'], (x, 0, z + h * .35), l + .06, w + .05, h * .7, .06, 2, .02)
    N['box'](N['roof'], (x, 0, z + h * .56), l, w, h * .88, .09, 2, h * .34)
    fans = [x - l * .29, x + l * .29]
    for c in fans:
        for q in (-1, 1):
            y, r = q * w * .215, min(w * .185, .30)
            N['disc'](N['dark'], (c, y, t + .002), 2, r, .012, 36)
            for a in range(6):
                k = a * math.pi / 3
                p = lambda R, A, H: (c + R * math.cos(A + k), y + R * math.sin(A + k), H)
                N['poly'](N['steel2'], [p(r * .2, -.2, t + .010), p(r * .9, 0, t + .010), p(r * .92, .42, t + .010), p(r * .3, .3, t + .010)], (0, 0, 1))
            for i in range(1, 6):
                N['tor'](N['steel'], (c, y, t + .018), 2, r * i / 5, .006, 32, 5)
            for a in range(4):
                k = a * math.pi / 4
                N['rod'](N['trim'], (c - r * math.cos(k), y - r * math.sin(k), t + .020), (c + r * math.cos(k), y + r * math.sin(k), t + .020), .006, 6)
    n = int(l * .26 / .05)
    for j in range(n):                                   # the grille between the fans
        N['box'](N['shut'], (x + (j - (n - 1) / 2) * .05, 0, t + .003), .026, w * .70, .012)
    for q in (-1, 1):
        for s in (-1, 1):
            for j in range(12):
                N['box'](N['shut'], (x + s * l * .27 + (j - 5.5) * .065, q * w / 2, z + h * .50), .038, .014, h * .38)
        for s in (-.46, 0, .46):
            N['disc'](N['alloy'], (x + s * l, q * (w / 2 - .10), t + .002), 2, .013, .014, 8)


def saloon(ns, spec):
    """Floor, ceiling and lights, steel benches, screens, poles, hanging straps."""
    N = ns
    a, b = spec['saloon']
    L = spec['L']
    mid, l = (a + b) / 2, b - a
    box, rod, tube, disc = N['box'], N['rod'], N['tube'], N['disc']
    top = spec['widths'][-1][0] - .06
    N['part']('10_Solebar')
    s0 = spec['x0'] if spec['cab'] else .06
    box(N['steel2'], ((s0 + L - .06) / 2, 0, .932), L - .06 - s0, 2.86, .202, .041, 2, .016)
    box(N['floor'], ((s0 + L - .06) / 2, 0, 1.058), L - .08 - s0, 2.90, .084, .038, 2, .012)
    N['part']('20_Interior')
    box(N['inside'], (mid, 0, top), l, 2.72, .05, .031, 2, .01)
    for q in (-1, 1):
        box(N['inside'], (mid, q * 1.20, top - .10), l, .34, .17, .05, 0, .02)
        box(N['white'], (mid, q * .62, top - .035), l, .16, .03, .015, 0, .008)
        rod(N['chrome'], (a + .1, q * .74, 2.90), (b - .1, q * .74, 2.90), .021, 10)
    if spec['cab']:
        box(N['inside'], (a - .03, 0, 2.13), .06, 2.86, 2.06, .045, 0, .019)
        box(N['trim'], (a + .005, 0, 2.11), .02, .74, 1.98, .049, 0, .008)
        box(N['body'], (a + .012, 0, 2.11), .02, .69, 1.93, .025, 0)
        box(N['tint'], (a + .024, 0, 2.55), .012, .42, .62, .03, 0)
    dw = spec['door_half']
    jambs = [a + .05] + [v for x in spec['doors'] for v in (x - dw - .16, x + dw + .16)] + [b - .05]
    profile = [(.885, 1.506), (.878, 1.542), (.902, 1.572), (.96, 1.568), (1.189, 1.519), (1.259, 1.534), (1.302, 1.572), (1.332, 1.642), (1.375, 1.90)]
    for u, v in zip(jambs[::2], jambs[1::2]):
        if v - u < .5:
            continue
        for q in (-1, 1):
            N['part']('21_Seats_' + ('L' if q > 0 else 'R'))
            N['grid'](N['bench'], [[(t, q * y, z) for y, z in profile] for t in (u, v)], (0, -q, 1))
            box(N['steel'], ((u + v) / 2, q * 1.215, 1.332), v - u, .38, .447, .032, 0, .011)
            n = max(1, round((v - u) / .45))
            for j in range(1, n):
                x = u + (v - u) * j / n
                tube(N['line'], [(x, q * y, z) for y, z in profile], .006, 5)
            for x in (u, v):
                box(N['glass'], (x, q * 1.11, 2.02), .007, .53, .92, .036, 0)
                box(N['body'], (x, q * 1.11, 1.50), .035, .56, .20, .05, 0, .01)
                tube(N['chrome'], [(x, q * y, z) for y, z in ((.82, 1.105), (.82, 2.60), (.80, 2.76), (.74, 2.90))], .019, 10)
            N['part']('22_Straps')
            for j in range(n):
                x = u + (j + .5) * (v - u) / n
                rod(N['rub'], (x, q * .74, 2.89), (x, q * .74, 2.72), .008, 6)
                N['tor'](spec.get('strap', N['white']), (x, q * .74, 2.665), 0, .050, .010, 14, 5)
    N['part']('23_Grab_poles')
    for x in spec['doors']:
        rod(N['alloy'], (x, 0, 1.1), (x, 0, top), .021, 12)
        for z in (1.13, top - .04):
            disc(N['steel'], (x, 0, z), 2, .055, .06, 14, 1, .009)


def desk(ns, spec):
    """The driver's desk behind the windscreen, with its dials, lever and chair."""
    N = ns
    s = spec.get('desk', .95)
    N['part']('24_Cab_desk')
    for q in (-1, 1):
        N['box'](N['steel2'], (s, q * .98, 1.45), .46, .72, .70, .057, 2, .022)
        N['box'](N['dark'], (s + .03, q * .98, 1.83), .60, .74, .11, .041, 2, .022)
        for j in range(3):
            N['disc'](N['alloy'], (s - .02, q * (.76 + j * .19), 1.89), 2, .068, .017, 24)
            N['disc'](N['screen'], (s - .02, q * (.76 + j * .19), 1.90), 2, .056, .011, 24)
    N['box'](N['plastic'], (s + .85, -.95, 1.58), .50, .50, .10, .08, 2, .035)
    N['box'](N['plastic'], (s + 1.10, -.95, 1.90), .10, .50, .66, .05, 0, .035)


def pantograph(ns, x, z, up=1.05, to=1):
    """A single-arm pantograph on its insulated frame: the knee towards `to` (+1: the rear)."""
    N = ns
    rod, tube, box, disc = N['rod'], N['tube'], N['box'], N['disc']
    N['part']('40_Pantograph_base')
    for a in (-1, 1):
        for q in (-1, 1):
            N['lathe'](N['burg'], (x + a * .62, q * .48, z + .10), 2, [(-.10, .045)] + [(-.09 + .02 * i, .062 if i % 2 else .040) for i in range(10)] + [(.10, .045)], 16, 1, True)
        rod(N['steel2'], (x + a * .62, -.55, z + .22), (x + a * .62, .55, z + .22), .028)
    for q in (-1, 1):
        rod(N['steel2'], (x - .70, q * .40, z + .22), (x + .70, q * .40, z + .22), .028)
    box(N['steel2'], (x - to * .10, 0, z + .24), .34, .30, .12, .03, 2, .01)
    foot, knee = (x - to * .30, z + .30), (x + to * .92, z + .30 + up * .42)
    head = (x - to * .18, z + .30 + up)
    N['part']('41_Pantograph_arm')
    rod(N['steel2'], (foot[0], -.36, foot[1]), (foot[0], .36, foot[1]), .045, 14)
    rod(N['alloy'], (foot[0], 0, foot[1]), (knee[0], 0, knee[1]), .040, 14)
    rod(N['steel'], (foot[0] + to * .30, .10, z + .28), (knee[0] + to * .04, .06, knee[1] - .10), .016)
    rod(N['steel2'], (knee[0], -.20, knee[1]), (knee[0], .20, knee[1]), .036, 14)
    for q in (-1, 1):
        rod(N['alloy'], (knee[0], q * .17, knee[1]), (head[0], q * .34, head[1] - .06), .020, 10)
    rod(N['steel'], (head[0], -.36, head[1] - .06), (head[0], .36, head[1] - .06), .018)
    N['part']('42_Pantograph_head')
    for a in (-1, 1):
        tube(N['shut'], [(head[0] + a * .17, y, head[1] + h) for y, h in ((-.86, -.20), (-.78, -.08), (-.62, 0), (.62, 0), (.78, -.08), (.86, -.20))], .017)
        box(N['black'], (head[0] + a * .17, 0, head[1] + .018), .036, 1.10, .024)
    for q in (-1, 1):
        rod(N['steel'], (head[0] - .17, q * .45, head[1] - .01), (head[0] + .17, q * .45, head[1] - .01), .013)


def build(ns, spec):
    settings(ns, spec)
    topside(ns, spec)
    sides(ns, spec)
    saloon(ns, spec)
    if spec['cab']:
        desk(ns, spec)
    if spec.get('pantograph'):
        pantograph(ns, *spec['pantograph'])
    underneath(ns, spec)
