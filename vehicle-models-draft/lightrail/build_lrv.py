"""The light rail cars, phase by phase, on one body (lrv_body.py).

  python build_lrv.py --design comeng|kawasaki|goninan|phase4|refurb|phase5 [--livery grey|orange|kcr|mtr] [--hand left|right] [--only front,...] [--no-render]

--hand: the side its doors are on. Two cars run back to back, so the second needs its doors on the other side: the whole
car mirrored, its pantograph still behind its own cab, all its lettering the right way round.
"""
import sys
from pathlib import Path

import shapely.affinity as aff
from shapely.geometry import LineString, Point, Polygon, box as rect

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import lrv_body as R                                                       # noqa: E402
import bpy                                                                 # noqa: E402
B, T = R.B, R.T
import cab_front as C                                                      # noqa: E402
from liveries import Livery                                                # noqa: E402

rounded, whole, union = T.rounded, T.whole, R.union
DESIGN, LIVERY, HAND = T.arg('--design', 'comeng'), T.arg('--livery', 'grey'), T.arg('--hand', 'left')
N = T.tools()
N['L'] = R.L
N['steel2'] = N['material']('Steel  |  painted grey', '6E757B', .3, .45)
ROLES = ('side', 'surround', 'band', 'cab', 'low', 'roof', 'cabroof', 'cove', 'apron', 'door', 'panel', 'lowpanel', 'bumper', 'smile',
         'boss', 'signframe', 'cooler', 'arm', 'seat', 'pole', 'back')
M = {k: N['material']('Paint  |  ' + k, 'B0B0B0', .12, .34) for k in ROLES}
mask, rub, black, dark, shut, lamp, amber, red, chrome, screen, tint = (N[k] for k in 'black rub black dark shut lamp amber red chrome screen tint'.split())

BOXED = [(R.SOLE, .06), (1.10, .04), (1.96, .02), (2.03, .02), (2.045, .14), (3.07, .53), (3.135, .21), (3.60, .17), (3.70, .17)]
UPRIGHT = [(R.SOLE, .02), (1.10, .0), (1.96, .0), (3.06, .18), (3.12, .23), (3.55, .28), (3.70, .30)]
ARCHED = [(R.SOLE, .05), (1.10, .05), (1.75, .08), (2.20, .11), (2.84, .20), (3.23, .33), (3.45, .43), (3.60, .52)]
RAKED = [(R.SOLE, .03), (1.10, .03), (1.62, .08), (1.85, .11), (2.76, .23), (3.21, .37), (3.45, .45), (3.62, .52)]
LEAN = [(R.SOLE, .0), (1.6, .02), (3.6, .26)]
SPEC = {
    'comeng': dict(front=BOXED, front_arc=R.SQUARE, rake=LEAN, phase=1),
    'kawasaki': dict(front=BOXED, front_arc=R.SQUARE, rake=LEAN, phase=2),
    'goninan': dict(front=UPRIGHT, front_arc=R.SQUARE, phase=3),
    'phase4': dict(front=ARCHED, front_arc=R.ROUND, bow=.07, corner=.06, phase=4),
    'refurb': dict(front=ARCHED, front_arc=R.ROUND, bow=.07, corner=.06, rake=LEAN, phase=4),
    'phase5': dict(front=RAKED, front_arc=R.PEAK, bow=.05, phase=5),
}[DESIGN]
coat = Livery(N, M, DESIGN, LIVERY, HAND)
KCR = DESIGN in ('comeng', 'kawasaki', 'goninan')
car = R.Car(N, SPEC)
car.cut()
X = car.X[0]
P = lambda *p: Polygon(p)
both = lambda g: union([g, aff.scale(g, -1, 1, origin=(0, 0))])
under = lambda z: rect(-9, -9, 99, z)


# ---- windows of the cab, seen from the side: (s, z)
def soft(g, r=.05):
    return g.buffer(-r, join_style='mitre').buffer(r, quad_segs=6)


if DESIGN in ('comeng', 'kawasaki'):
    cabwin = soft(P((1.34, 2.985), (.645, 2.985), (.30, 2.085), (1.34, 2.085)), .07)
    split, bar = .97, 2.55
elif DESIGN == 'goninan':
    cabwin = soft(P((1.46, 3.0), (.325, 3.0), (.175, 1.965), (1.46, 1.965)), .025)
    split, bar = 1.13, 2.58
elif DESIGN == 'phase5':
    cabwin = soft(P((1.27, 2.95), (.40, 2.95), (.235, 1.93), (1.27, 1.93)), .025)
    split, bar = 1.02, 2.62
else:
    cabwin = soft(P((1.28, 2.985), (.41, 2.985), (.265, 1.905), (.92, 1.905), (1.28, 2.165)), .035)
    cabmask = soft(P((1.33, 3.03), (.375, 3.03), (.215, 1.63), (.94, 1.84), (1.33, 2.14)), .035)
    split, bar = .95, 2.60
for q in (1, -1):
    car.holes[q].append((cabwin,))
car.back_windows(*((18.95, 19.72) if DESIGN in ('comeng', 'kawasaki', 'refurb') else (18.60, 19.55)), sash=None if KCR else 2.66)


# ---- which paint goes where
def paint(kind, k):
    if kind == 'side':
        ends = union([rect(-9, -9, R.J0, 9), rect(R.J1, -9, 99, 9)])
        red_from = {1: .87, 2: .87, 3: 1.42, 4: 1.53, 5: -9}[SPEC['phase']]
        strip = rect(red_from, R.HEAD, L_RED, R.CANT + .02)
        out = [(strip, M['band'])]
        if LIVERY == 'orange':
            trim = cabwin.buffer(.045).difference(cabwin) if DESIGN == 'comeng' else rect(0, 0, 0, 0)
            line = rect(.50, 3.125, R.L - .45, 3.185)
            return [(trim, coat.P['orange']), (line, M['band'])] + coat.side(k) + [(ends, M['cab']), (rect(-9, R.SILL, 99, 9), M['surround']), (None, M['low'])]
        if SPEC['phase'] in (4,):
            strip = rounded(red_from, R.HEAD, L_RED, R.CANT + .005, .078)
            out = [(strip, M['band'])]
        out += coat.side(k)
        if KCR:
            out += [(rect(-9, R.SILL, 99, R.HEAD + (.04 if DESIGN == 'goninan' else .06)), M['surround'])]
        elif DESIGN == 'phase5':
            out += [(rect(-9, R.SILL, R.J1, R.HEAD), M['surround'])]
        else:
            out += [(cabmask, mask), (rect(R.J0, R.SILL, R.J1, R.HEAD), M['surround'])]
        return out + [(ends, M['cab']), (None, M['low'])]
    if kind == 'end' and k == 0:
        return coat.end(0) + FRONT if LIVERY != 'mtr' else FRONT[:-1] + coat.end(0) + FRONT[-1:]
    if kind == 'end':
        if LIVERY == 'orange':
            return coat.end(1) + [(None, M['back'])]
        return coat.end(1) + ([(rect(-9, R.SILL, 9, R.HEAD + .06), M['surround'])] if KCR else []) + [(None, M['back'])]
    if kind == 'corner':
        def pick(z, roof):
            if roof:
                return M['cabroof']
            if LIVERY == 'orange':
                return M['cab']
            if KCR and z > 3.10:
                return M['cabroof']
            if KCR and R.SILL < z < 3.10:
                return M['surround']
            if k == 0 and DESIGN == 'phase5':
                return mask if z > R.SILL else M['smile'] if z > 1.615 else M['cab']
            if k == 0 and not KCR:
                return M['cab']
            return M['cab']
        return pick
    if kind == 'cab roof':
        return (M['cabroof'],) * 2
    return M['cove'], M['roof']


L_RED = R.J1 + .52 if SPEC['phase'] >= 4 else R.J1 + 1.05


# ---- the fronts
def boxed():
    """Phases I and II: a sign box like a cap's peak over a windscreen that leans back; two lamps in the low panel."""
    global FRONT
    f = car_face()
    glass = f.intersection(rect(-9, 2.05, 9, 3.07)).buffer(-.02, join_style='mitre')
    sign = rounded(-.655, 3.175, .655, 3.545, .02)
    FRONT = [(rect(-9, 3.07, 9, 3.135), mask), (rect(-9, 3.135, 9, 9), M['signframe']), (rect(-9, 2.0, 9, 3.07), mask), (None, M['panel'])]
    car.holes['f'] += [(glass,), (sign,)]

    def rest():
        N['part']('07_Windscreen')
        C.glazing(N, X, glass, .030)
        N['part']('04_Sign')
        C.display(N, X, sign)
        car.cap(M['signframe'], 0, sign.buffer(.02).difference(sign), .012)
        car.end_rim(M['signframe'], 0, sign, .012, -.01)
        N['part']('01_Front')
        for z in (1.72,):
            car.cap(shut, 0, rect(-.70, z - .004, .70, z + .004).intersection(f), .002)
        low_block(1.13, 1.46)
        N['part']('02_Lanterns')
        for q in (1, -1):
            g = low_lamp(q)
            pod(g, [(half_of(g, q, .43), lamp), (None, amber)], .032)
        wipers(.40, 2.03, .52, .10)
    return rest


def upright():
    """Phase III: a flat, upright front; the wide sign in a white surround, three lamps in the low panel."""
    global FRONT
    f = car_face()
    glass = rounded(-.665, 1.985, .665, 3.045, .05).intersection(f.buffer(-.015))
    sign = rounded(-.635, 3.165, .635, 3.560, .02)
    FRONT = [(rect(-9, 3.10, 9, 9), M['signframe']), (rect(-9, R.SILL + .02, 9, 3.10), M['surround']), (None, M['panel'])]
    car.holes['f'] += [(glass,), (sign,)]

    def rest():
        N['part']('07_Windscreen')
        C.glazing(N, X, glass, .035)
        N['part']('04_Sign')
        C.display(N, X, sign)
        N['part']('01_Front')
        for z in (1.72,):
            car.cap(shut, 0, rect(-.70, z - .004, .70, z + .004).intersection(f), .002)
        low_block(1.13, 1.46)
        N['part']('02_Lanterns')
        for q in (1, -1):
            g = low_lamp(q)
            pod(g, [(half_of(g, q, .40), lamp), (None, amber)], .032)
        g = rounded(-.105, 1.215, .105, 1.355, .010)
        car.cap(shut, 0, rounded(-.15, 1.175, .15, 1.40, .01).exterior.buffer(.005), .034)
        pod(g, [(None, chrome)], .032)
        wipers(.40, 1.93, .50, .02)
    return rest


def arched():
    """Phase IV and the rebuilt first cars: one big arched glass, the red smile under it."""
    global FRONT
    f = car_face()
    arch = f.buffer(-.030).intersection(rect(-9, 1.0, 9, 3.475))
    arch = arch.buffer(-.24, quad_segs=12).buffer(.24, quad_segs=12).intersection(rect(-9, 1.90, 9, 9))
    belt = rect(-.655, 1.665, .655, 1.90).intersection(f)
    smile = P((-.625, 1.665), (.625, 1.665), (.625, 1.575), (.36, 1.415), (-.36, 1.415), (-.625, 1.575))
    FRONT = [(arch.union(belt), mask), (smile, M['smile']), (smile.buffer(.022, join_style='mitre').union(rect(-.655, 1.56, .655, 1.70)).intersection(rect(-.655, 1.38, .655, 1.7)), M['panel']), (None, M['panel'])]
    car.holes['f'] += [(arch.buffer(-.01),)]

    def rest():
        N['part']('07_Windscreen')
        C.glazing(N, X, arch, .030)
        car.cap(M['signframe'], 0, rect(-.655, 1.893, .655, 1.907), .004)
        N['part']('04_Sign')
        car.cap(screen, 0, rounded(-.50, 3.02, .50, 3.34, .03), -.002)
        N['part']('01_Front')
        car.cap(shut, 0, rect(-.66, 1.32, .66, 1.328), .002)
        car.cap(rub, 0, smile.exterior.buffer(.006), .003)
        for q in (1, -1):
            car.cap(shut, 0, rect(q * .655 - .003, 1.09, q * .655 + .003, 1.90), .002)
        C.badge_on(N, X, M['boss'], 1.570, .082, .010)
        N['part']('02_Lanterns')
        for q in (1, -1):
            g = rounded(min(q * .235, q * .560), 1.115, max(q * .235, q * .560), 1.290, .008)
            pod(g, [(half_of(g, q, .405), lamp), (None, amber)], .010)
        g = rounded(-.105, 1.125, .105, 1.245, .008)
        pod(g, [(None, chrome)], .010)
        wipers(.40, 1.80, .52, .03)
    return rest


def raked():
    """Phase V: black glass from the roof to the red panel, three round lamps in a row at each side."""
    global FRONT
    f = car_face()
    glass = f.intersection(rect(-9, 1.90, 9, 3.40)).buffer(-.012, join_style='mitre')
    smile = P((-.9, 1.85), (.9, 1.85), (.9, 1.63), (.66, 1.605), (.40, 1.475), (-.40, 1.475), (-.66, 1.605), (-.9, 1.63))
    FRONT = [(rect(-9, 1.85, 9, 9), mask), (smile, M['smile']), (None, M['panel'])]
    car.holes['f'] += [(glass,)]

    def rest():
        N['part']('07_Windscreen')
        C.glazing(N, X, glass, .035)
        N['part']('04_Sign')
        car.cap(screen, 0, rounded(-.52, 3.07, .52, 3.37, .02), -.002)
        N['part']('01_Front')
        C.badge_on(N, X, M['boss'], 1.655, .088, .010)
        for y in (.30, .52, .60):
            for q in (1, -1):
                N['disc'](N['alloy'], (X(y, 1.78) - .004, q * y, 1.78 if y < .5 else 1.72), 0, .013, .014, 12)
        N['part']('02_Lanterns')
        for q in (1, -1):
            g = soft(P((q * .655, 1.135), (q * .655, 1.375), (q * .265, 1.360), (q * .235, 1.230), (q * .255, 1.140)), .02)
            car.cap(N['steel'], 0, g, .006)
            car.end_rim(N['steel'], 0, g, 0, .006, False)
            for y, k in ((.535, amber), (.415, lamp), (.305, lamp)):
                p = Point(q * y, 1.250)
                car.cap(chrome, 0, p.buffer(.052).difference(p.buffer(.043)), .012)
                car.end_rim(rub, 0, p.buffer(.043), .012, .008)
                car.cap(k, 0, p.buffer(.043), .009)
                N['disc'](N['chrome'], (X(q * y, 1.25) - .004, q * y, 1.25), 0, .012, .006, 12)
        car.cap(shut, 0, rect(-.66, 1.095, .66, 1.103), .003)
        wipers(.42, 1.80, .55, .03)
    return rest


def car_face():
    car.edges = [car.edge(0), car.edge(1)]
    return car.end_outline(0)


def half_of(g, q, y):
    a, z0, b, z1 = g.bounds
    lo, hi = sorted((abs(a), abs(b)))
    u, v = sorted((q * (lo - .1), q * y))
    return rect(u, z0, v, z1)


def pod(g, parts, d):
    """A lamp unit: a dark housing, its lenses side by side in it."""
    car.cap(rub, 0, g.buffer(.012).difference(g), d + .004)
    car.end_rim(rub, 0, g, d + .004, d - .03)
    for h, m in parts:
        k = g if h is None else g.intersection(h)
        car.cap(m, 0, k.buffer(-.010), d - .008)
        car.cap(rub, 0, k.difference(k.buffer(-.010)), d - .006)
        if h is None:
            break
        g = g.difference(h)


def low_lamp(q):
    a, b, z0, z1, r = {'comeng': (.265, .600, 1.215, 1.375, .008), 'kawasaki': (.285, .585, 1.205, 1.375, .080), 'goninan': (.235, .575, 1.205, 1.395, .010)}[DESIGN]
    return rounded(min(q * a, q * b), z0, max(q * a, q * b), z1, r)


def low_block(z0, z1, d=.030, back=.67):
    """The stepped low panel with the lamps: proud of the front, wrapped round the corners, the car's number on its sides."""
    f = car.end_outline(0).buffer(0)
    m = M['lowpanel']
    g = f.intersection(rect(-9, z0, 9, z1))
    lamps = union([low_lamp(q) for q in (1, -1)]
                  + ([rounded(-.105, 1.215, .105, 1.355, .010)] if DESIGN == 'goninan' else []))
    car.cap(m, 0, g.difference(lamps), d)
    r, s0 = car.r, X(.7, 1.3)
    for q in (1, -1):
        S = car.S(q)
        side = rect(s0 + r, z0, back, z1)
        car.lay(m, q, side, d)
        a = lambda z: (X(.66, z) - d, q * (R.half(s0) - r), z)
        b = lambda z: S(s0 + r, z, d)
        c = lambda z: (X(.66, z) - d, b(z)[1] - q * .012, z)
        ring = lambda z: [tuple((1 - t) ** 2 * u + 2 * t * (1 - t) * v + t * t * w for u, v, w in zip(a(z), c(z), b(z))) for t in (0, .17, .33, .5, .67, .83, 1)]
        N['grid'](m, [ring(z0), ring(z1)], (-1, q, 0))
        for z, up in ((z0, -1), (z1, 1)):
            N['poly'](m, [b(z), S(back, z, d), S(back, z, -.01), S(s0 + r, z, -.01)], (0, 0, up))
            N['poly'](m, ring(z) + [(s0 + .05, q * (R.half(s0) - .06), z)], (0, 0, up))
        N['poly'](m, [S(back, z0, d), S(back, z1, d), S(back, z1, -.01), S(back, z0, -.01)], (1, 0, 0))
    y = R.half(s0) - r
    for z, up in ((z0, -1), (z1, 1)):
        N['poly'](m, [(X(0, z) - d, -y, z), (X(0, z) - d, y, z), (X(0, z) + .02, y, z), (X(0, z) + .02, -y, z)], (0, 0, up))
    for x in ((-.62, .62) if DESIGN == 'goninan' else (-.64, -.24, .24, .64)):
        car.cap(shut, 0, rect(x - .003, z0 + .01, x + .003, z1 - .01).difference(lamps), d + .001)


def wipers(foot, z, reach, off):
    N['part']('03_Wipers')
    g = lambda y, z, d: (min(X(y, z), X(y, 2.2)) - d, y, z)
    for f, t in ((foot, .48), (-foot, .12)):
        y0, y1 = f, f + (.12 if f > 0 else .16) * (1 if f > 0 else 1)
        N['disc'](dark, g(f, z, .02), 0, .028, .05, 16)
        N['rod'](black, g(f, z, .045), (X(y1, 2.42) - .05, y1, 2.42), .009, 8)
        N['rod'](rub, (X(y1, 2.12) - .026, y1 + .02, 2.12), (X(y1, 2.72) - .026, y1 - .02, 2.72), .012, 6)


# ---- put together
rest = {'comeng': boxed, 'kawasaki': boxed, 'goninan': upright, 'phase4': arched, 'refurb': arched, 'phase5': raked}[DESIGN]()
car.shell(paint)
rest()
coat.corners(car)
car.side_windows(sash=2.63)
for q, g, sash in car.tail_panes:
    car.window(q, g, sash)
for q in (1, -1):
    N['part']('16_Windows_' + ('L' if q > 0 else 'R'))
    a, z0, b, z1 = cabwin.bounds
    car.window(q, cabwin, None, .032)
    car.lay(rub, q, cabwin.intersection(rect(split - .022, -9, split + .022, 9)), .002)
    car.lay(rub, q, cabwin.intersection(rect(split, bar - .014, 9, bar + .014)), .001)
car.doors(M['door'], bands=coat.door_bands, edge=coat.P['yellow'] if (DESIGN, LIVERY) == ('comeng', 'kcr') else None)
if DESIGN != 'phase5':
    car.ribs((lambda z: coat.P['orange'] if 1.60 < z < 1.80 and (DESIGN == 'comeng' or z > 1.68) else M['low']) if LIVERY == 'orange' else M['low'], [1.02 + .087 * k for k in range(9)] if KCR else [1.11, 1.24, 1.37, 1.4975, 1.625, 1.745], .012)
car.skirt(M['apron'])
car.bumper(M['bumper'], black if KCR else dark, 0)
car.bumper(M['bumper'], black if KCR else dark, 1)
car.underneath()
car.saloon(M['seat'], M['pole'])
car.back(M['back'])
car.fittings(arm=(.42, 3.46) if DESIGN != 'phase4' else (.50, 3.40))
car.ridges(M['cove'] if KCR else M['roof'])
coat.letters(car)
N['part']('15_Roof_boxes')
if DESIGN in ('comeng', 'refurb'):
    car.hump(5.10, 7.85, .86, .294, M['cooler'], (.25, .20), .14, [(5.95, 7.55, 6)], name='1')
    car.hump(7.95, 10.05, .74, .17, M['cooler'], (.10, .10), .08, [(8.20, 8.85, 3), (9.15, 9.80, 3)], name='2')
    car.hump(10.15, 12.40, .86, .294, M['cooler'], (.20, .25), .14, [(10.45, 12.05, 6)], name='3')
elif DESIGN == 'kawasaki':
    car.hump(5.10, 7.75, .86, .294, M['cooler'], (.35, .35), .16, [(5.55, 7.30, 6)], fans=[(6.0, .33), (6.85, .33)], name='1')
    car.hump(8.90, 12.90, .86, .294, M['cooler'], (.35, .35), .16, [(9.35, 10.75, 6), (11.05, 12.45, 6)], fans=[(10.0, .33), (11.8, .33)], name='2')
    car.hump(.42, 1.95, .47, .38, M['cabroof'], (.32, .10), .05, [(1.42, 1.80, 4)], name='cab')
else:
    car.hump(5.10, 13.95, .92, .43, M['cooler'], (.35, .40), .24, [(8.95, 10.60, 6), (10.80, 12.45, 6)], fans=[(6.1, .36), (7.0, .36), (9.8, .36), (11.6, .36)], name='1')
    N['box'](N['trim'], (7.80, 0, 4.052), .02, 1.30, .012)
    N['box'](N['steel'], (3.80, -.74, 3.80), .62, .20, .40, .02, 2, .01)
car.pantograph(M['arm'])

for part in N['meshdata'].values():
    part[0][:] = [(x * R.K, y * R.K, z * R.K) for x, y, z in part[0]]
if HAND == 'right':
    for k in list(N['meshdata']):
        v, f, a, m = N['meshdata'].pop(k)
        k = k.replace('_L_', '_#_').replace('_R_', '_L_').replace('_#_', '_R_') if k.startswith('Door') else k[:-1] + {'L': 'R', 'R': 'L'}[k[-1]] if k[-2:] in ('_L', '_R') else k
        N['meshdata'][k + '\0'] = [[(x, -y, z) for x, y, z in v], [g[::-1] for g in f], a, m]
    for k in list(N['meshdata']):
        N['meshdata'][k[:-1]] = N['meshdata'].pop(k)
root = bpy.data.objects.new(f'Light rail {DESIGN}', None)
bpy.context.scene.collection.objects.link(root)
T.finish(N, root, R.L * R.K)
for k, v in (('design', DESIGN), ('livery', LIVERY), ('doors', HAND), ('length_m', 20.2), ('body_length_m', 19.4), ('width_m', 2.65), ('height_m', 3.693 if SPEC['phase'] < 3 or DESIGN == 'refurb' else 3.415)):
    root[k] = v
tone = lambda **k: {'Paint  |  ' + a: v for a, v in k.items()}
if LIVERY == 'grey':
    T.grey_model((mask,) if isinstance(mask, str) else (), tone(surround=.16 if KCR else .05, band=.36, apron=.14, bumper=.06 if KCR else .16, smile=.18, boss=.12, cooler=.36, door=.34, roof=.42, cove=.46,
                                                                 arm=.14, seat=.30, pole=.45, low=.46, panel=.56, lowpanel=.56, signframe=.60, side=.5, cab=.52, cabroof=.56, back=.52))


def views(L, H):
    """The kit's views, taller: the pantograph is up at the wire."""
    v = metro_views(L, H)
    mid = (0, 0, 2.78)
    for k in ('nearside', 'offside'):
        v[k] = (v[k][0], L * 1.10, mid, (2000, 556))
    v['front'], v['rear'] = ((1, 0, 0), 6.15, mid, (800, 800)), ((-1, 0, 0), 6.15, mid, (800, 800))
    v['cab'] = ((1, .62, .22), 10.6, (L / 2 - 1.3, 0, 2.15), (1000, 1000), 50)
    for k in ('a_front_near', 'a_front_off', 'a_rear_near', 'a_rear_off'):
        v[k] = (v[k][0], L * 2.7, (0, 0, 1.9), (1600, 800), 82)
    return v


metro_views, T.views = T.views, views
T.output(HERE, f'lrv_{DESIGN}' + ('_R' if HAND == 'right' else ''), LIVERY, R.L * R.K, 3.9)
