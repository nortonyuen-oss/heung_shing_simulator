"""The soft-ice-cream van of Hong Kong's streets: a Ford Transit (2006 on) with a coachbuilt body, true to scale.
python build_icecream.py [--livery grey|softee] [--samples N] [--only name,name] [--no-render] [--no-save]
Published: the Transit's short wheelbase 2,933 mm and width 1,974 mm, tyres 195/70 R15 (README.md has the sources). No drawing of the body
is published: it was solved from four photographs at once, their cameras and the van's corners together, against that wheelbase.
"""
import math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'kit'))
import vehicle_kit as K, car_parts as P
from vehicle_kit import Vector, bmesh, box, curve, patch, ribbon, rounded, smooth_line
from car_parts import SIDES, arch, cut, ring, smooth

FRONT, REAR, WB, H, W = 0.920, 3.795, 2.933, 2.395, 1.974      # the ends measured from the front axle
L = FRONT + REAR
FA = L / 2 - FRONT; RA = FA - WB
R, TW, RIM, OUT = 0.327, 0.195, 0.196, 0.925
ARCH = 0.400
A = lambda pts: [(x + FA, z) for x, z in pts]                   # drawn from the front axle, as measured
RED, NAVY, WHITE = (0.50, 0.018, 0.008), (0.005, 0.010, 0.040), (0.80, 0.80, 0.79)
LIVERIES = {'grey': dict(paint=dict(color=(0.42, 0.43, 0.44), rough=0.34, coat=0.22), number=None),
            'softee': dict(paint=dict(color=WHITE, rough=0.30, coat=0.6), cap=dict(name='Paint cap', color=NAVY, rough=0.28, coat=0.7), low=dict(name='Paint red', color=RED, rough=0.30, coat=0.6), number='MY 503', art=True)}
# where the red gives way to the white along the side: bonnet and wing, the door's front edge, between the wheels, over the rear arch, the tail
RED_LINE = [(1.10, 1.50), (0.130, 1.245), (0.100, 1.215), (-0.050, 1.060), (-0.058, 0.880), (-0.100, 0.835), (-0.180, 0.785), (-0.330, 0.722), (-0.480, 0.700), (-0.60, 0.695)] + \
           [(-WB + 0.490 * math.cos(math.radians(a)), R + 0.490 * math.sin(math.radians(a))) for a in range(49, 151, 6)] + [(-3.400, 0.572), (-3.900, 0.572)]

JOIN, CAP_Z, SILL = -1.170, 2.040, 0.360                        # where the coachbuilt body meets the cab; the roof cap's foot
nose_z = curve([(0.26, 0.830), (0.31, 0.885), (0.42, 0.912), (0.58, 0.915), (0.70, 0.896), (0.80, 0.858), (0.88, 0.800), (0.94, 0.728), (1.00, 0.620), (1.06, 0.500), (1.12, 0.370), (1.18, 0.235), (1.225, 0.130), (1.26, 0.075),
                (1.32, 0.012), (1.45, -0.120), (1.60, -0.285), (1.75, -0.460), (1.82, -0.545), (1.90, -0.660), (2.06, -0.850)])
tail_z = lambda z: -3.795 + 0.018 * smooth(0.44, 0.36, z) + max(0.0, min(1.0, (z - 1.225) / 0.205)) * 0.150 + max(0.0, z - 1.430) * 0.215
half_z = curve([(0.26, 0.860), (0.32, 0.905), (0.40, 0.930), (0.55, 0.948), (0.75, 0.954), (1.10, 0.950), (1.24, 0.940), (1.60, 0.910), (2.06, 0.868)])
cab_in = curve([(0.26, 0.0), (1.15, 0.004), (1.30, 0.010), (1.55, 0.026), (1.80, 0.046), (2.06, 0.060)])
depth = curve([(0.26, 0.56), (0.70, 0.62), (1.00, 0.70), (1.20, 0.50), (1.35, 0.36), (1.80, 0.32), (2.06, 0.18)])

SIDE_WIN = rounded(A([(-1.225, 2.022), (-3.270, 2.022), (-3.270, 1.228), (-1.225, 1.228)]), 0.075)
MULL = (-1.605, -2.315)
REAR_WIN = rounded([(-0.752, 1.998), (0.752, 1.998), (0.822, 1.452), (-0.822, 1.452)], 0.020)
DOOR_REAR = rounded(A([(-0.985, 1.752), (-0.580, 1.752), (-0.530, 1.150), (-0.950, 1.162)]), [0.035, 0.008, 0.008, 0.050])
DOOR_FRONT = rounded(A([(-0.552, 1.716), (0.050, 1.050), (0.075, 0.988), (-0.330, 0.988), (-0.502, 1.110)]), [0.010, 0.02, 0.02, 0.05, 0.03])
SCREEN = [(-0.725, 1.266), (-0.40, 1.240), (0.0, 1.232), (0.40, 1.240), (0.725, 1.266), (0.665, 1.795), (0.0, 1.812), (-0.665, 1.795)]


def cap_top(x):
    """the cap's rim along the side, x from the front axle: up from the front in a straight line, highest where it ends at the back."""
    return 2.240 + 0.045 * smooth(-0.60, -1.25, x) + 0.055 * smooth(-1.25, -1.50, x) + 0.050 * max(0.0, min(1.0, (-1.50 - x) / 1.97))


def cap(M, C):
    """the roof's cap: a fascia all round, its rim higher than the roof inside it."""
    rows = []
    half = lambda t: 0.882 - 0.020 * t
    front = lambda t: -0.500 - 0.035 * t
    back = lambda t: -3.520 + 0.048 * t                          # the back edge leans forward as it rises
    # the board across the back stands lower than the sides, whose corners show as two points above it
    low = lambda x, y, t: smooth(back(t) + 0.085, back(t) + 0.040, x) * (1 - smooth(0.74, 0.96, y / half(t)))
    def row(t, inset=0.0, up=0.0, down=0.0):
        out = []
        for x, y in P.outline(front(t) + FA, back(t) + FA, half(t), (0.22, 5.0, 4.0), (0.07, 10, 10), lambda x: 0.028 * smooth(-1.4, -0.7, x - FA), sides=110):
            foot, xx = 1.822 + 0.030 * smooth(-0.6, -1.17, x - FA), x - FA
            k, d = low(xx, y, t), smooth(-1.0, -2.2, xx)
            z = foot + t * (cap_top(xx) - 0.080 * k - foot) + up * (1 - d) + 0.004 * d * bool(inset) - down * d * (1 - 0.85 * k)
            lo, hi = back(t) + FA + inset, front(t) + FA - inset
            x = lo + (x - lo) * 0.2 if x < lo else hi + (x - hi) * 0.2 if x > hi else x      # keeps the ends' order: no folds
            out.append((x, max(0.0, y - inset * smooth(0.0, 0.5, y)), z))
        return out
    for t in (0, 0.03, 0.10, 0.20, 0.30, 0.40, 0.50, 0.60, 0.70, 0.80, 0.90, 0.96, 1.0): rows.append(row(t))
    for inset, up, down in ((0.008, 0.010, 0.0), (0.022, 0.014, 0.0), (0.045, 0.012, 0.012), (0.080, 0.012, 0.040), (0.130, 0.016, 0.062), (0.200, 0.022, 0.075)):
        rows.append(row(1.0, inset, up, down))
    s = K.loft(rows, lambda x, y, yi: 0.0)
    bm = s.bm.copy()
    for sg in (1, -1): cut(bm, A([(-1.196, 1.70), (-3.70, 1.70), (-3.70, CAP_Z), (-1.196, CAP_Z)]), 'side', sg)
    cut(bm, box(-0.95, 1.70, 0.95, CAP_Z), 'end', -1)
    K.finish(bm, 'Cap', M['cap'], C, s)
    # the lips under it
    for sg, sn in SIDES:
        ribbon(s, A([(-1.205, CAP_Z + 0.010), (-3.440, CAP_Z + 0.010)]), 'side', sg, 0.022, M['cap'], C, f'Cap lip {sn}', lift=0.007)
        ribbon(s, A([(-0.760, 1.836), (-1.180, 1.862)]), 'side', sg, 0.020, M['cap'], C, f'Cap lip front {sn}', lift=0.006)
    return s


def capsule(x0, z0, x1, z1, r): return rounded(box(min(x0, x1), z0, max(x0, x1), z1), r)


def sign(s, view, sg, x0, z0, x1, z1, M, C, name):
    """a lit sign in its metal frame."""
    out = capsule(x0, z0, x1, z1, 0.085)
    face = (lambda c: c.y * sg > 0.80 and c.z < z1 + 0.01) if view == 'side' else (lambda c: c.z < z1 + 0.01 and (c.x > FA - 0.70 if sg == 1 else c.x < FA - 3.40))
    patch(s, out, view, sg, M['sign'], C, name, lift=0.020, edge=0.022, where=face)
    ribbon(s, out, view, sg, 0.026, M['frame'], C, name + ' frame', lift=0.026, closed=True, step=0.02)


def window(s, poly, view, sg, bars, M, C, name, glass=()):
    """an opening framed in aluminium: its frame, the uprights, the panes named in glass."""
    ribbon(s, poly, view, sg, 0.040, M['frame'], C, name + ' frame', lift=0.010, closed=True, step=0.025)
    ribbon(s, poly, view, sg, 0.012, M['rubber'], C, name + ' rubber', lift=0.013, closed=True, step=0.025)
    for k, (a, b) in enumerate(bars): ribbon(s, [a, b], view, sg, 0.026, M['frame'], C, f'{name} upright {k}', lift=0.002)
    for k, p in enumerate(glass): patch(s, p, view, sg, M['glass'], C, f'{name} pane {k}', lift=-0.006)


def ford(s, y, z, sign_, w, M, C, name, lift):
    patch(s, ring(y, z, w / 2, w * 0.20, 28), 'end', sign_, M['bright'], C, name, lift=lift)
    patch(s, ring(y, z, w * 0.44, w * 0.155, 28), 'end', sign_, M['badge'], C, name + ' field', lift=lift + 0.001)


class Sign:
    """a flat drawing on one face of the body: t to the reader's right of its middle, z up; every piece a little further out."""
    def __init__(self, s, M, C, view, sg, middle, name, lift=0.0012):
        self.s, self.M, self.C, self.view, self.sg, self.mid, self.name, self.lift, self.n = s, M, C, view, sg, middle, name, lift, 0
        self.way = {'side': -1, 'end': 1}[view] * sg

    def at(self, t): return self.mid + self.way * t

    def next(self): self.n += 1; return f'{self.name} {self.n}', self.lift + 0.0004 * self.n

    def line(self, pts, w, mat, closed=False):
        nm, lift = self.next(); ribbon(self.s, [(self.at(t), z) for t, z in pts], self.view, self.sg, w, self.M[mat], self.C, nm, lift=lift, closed=closed, step=0.012)

    def text(self, words, t, z, h, w, mat, font='kai', weight=0.0):
        nm, lift = self.next(); K.letters(words, font, h, K.on_sheet(self.s, self.at(t), z, self.view, self.sg, lift=lift), self.M[mat], self.C, nm, width=w, weight=weight)

    def spaced(self, words, t0, t1, z, h, mat, weight=0.012):
        """a line of characters set wide apart, each its own width."""
        for k, c in enumerate(words): self.text(c, t0 + (t1 - t0) * k / (len(words) - 1), z, h * (0.80 if c == '日' else 1), h * (0.62 if c == '日' else 0.95), mat, weight=weight)

    def drops(self, shapes, mat, lift):
        """many small shapes as one mesh."""
        bm = bmesh.new()
        for (ct, cz), pts in shapes:
            place = K.on_sheet(self.s, self.at(ct), cz, self.view, self.sg, lift=lift)
            ring_ = [bm.verts.new(place(t, z)) for t, z in pts]; hub = bm.verts.new(place(0, 0))
            for a, b in zip(ring_, ring_[1:] + ring_[:1]): bm.faces.new((hub, a, b))
        nm, _ = self.next(); K.finish(bm, nm, self.M[mat], self.C, self.s)


def drop(size, turn):
    """a fat comma: a round head, the tail drawn out to one side."""
    out = []
    for k in range(20):
        a = 2 * math.pi * k / 20; q = max(0.0, math.cos(a)) ** 3
        x, y = 0.30 * math.cos(a) - 0.12 + 0.44 * q, 0.31 * math.sin(a) * (1 - 0.55 * q) + 0.16 * q
        out.append((size * (x * math.cos(turn) - y * math.sin(turn)), size * (x * math.sin(turn) + y * math.cos(turn))))
    return out


def scatter(g, t0, t1, z0, z1, rows, free, lift):
    """the van's red and navy drops, thrown in rows that lean this way and that."""
    dz = (z1 - z0) / rows; dt = dz * 0.90; got = {'red': [], 'navy': []}
    for j in range(rows):
        n = int((t1 - t0) / dt)
        for k in range(n):
            t, z = t0 + (k + 0.5 + (0.25 if j % 2 else -0.25)) * (t1 - t0) / n, z0 + (j + 0.5) * dz
            turn = math.radians((k * 137 + j * 83) % 360)
            z += 0.10 * dz * math.sin(k * 1.7 + j)
            if t0 + dt * 0.3 < t < t1 - dt * 0.3 and free(t, z): got['red' if (k + j * 2 + (k * 7 + j) // 5) % 2 else 'navy'].append(((t, z), drop(dz * 1.10, turn)))
    for mat, shapes in got.items(): g.drops(shapes, mat, lift)


def badge(g, t, z, w, h, ground=None):
    """the firm's six-sided ring, its name in it twice."""
    six = rounded([(t - w / 2, z), (t - w * 0.33, z + h / 2), (t + w * 0.33, z + h / 2), (t + w / 2, z), (t + w * 0.33, z - h / 2), (t - w * 0.33, z - h / 2)], h * 0.16)
    if ground:
        nm, lift = g.next(); patch(g.s, [(g.at(a), b) for a, b in rounded([(t + (a - t) * 1.12, z + (b - z) * 1.22) for a, b in six], 0.01)], g.view, g.sg, g.M[ground], g.C, nm, lift=lift)
    g.line(six, h * 0.13, 'red', closed=True)
    g.text('Mobile Softee', t, z + h * 0.175, h * 0.20, w * 0.54, 'red', 'script', 0.006); g.text('富豪雪糕', t, z - h * 0.135, h * 0.27, w * 0.62, 'navy', weight=0.014)


def art(s0, s1, M, C):
    red_top = curve(sorted(A(RED_LINE[8:])))
    for sg, sn in SIDES:
        t_of = lambda x: -sg * x                                  # from a distance behind the front axle to the reader's right
        g = Sign(s0, M, C, 'side', sg, FA, f'Side art {sn}')
        badge(g, t_of(-0.640), 0.905, 0.320, 0.165)
        a, b = sorted((t_of(-1.310), t_of(-3.130))); g.spaced('富豪雪糕每日新鮮為你製造', a, b, 1.078, 0.074, 'red')
        a, b = sorted((t_of(-1.190), t_of(-3.775))); scatter(g, a, b, 0.712, 1.022, 4, lambda t, z: z > red_top(-sg * t + FA) + 0.046, 0.0085)
        g = Sign(s1, M, C, 'side', sg, FA, f'Side sign words {sn}', 0.0225); g.text('Mobile Softee', t_of(-2.052), 2.198, 0.150, 0.900, 'red', 'script', 0.010)
        # the menu
        g = Sign(s0, M, C, 'side', sg, FA, f'Menu {sn}', -0.0030); m = t_of(-1.428)
        badge(g, m, 1.880, 0.270, 0.140)
        for k, words in enumerate(('軟雪糕', '果仁甜筒', '珍寶橙冰', '蓮花杯')):
            z = 1.700 - 0.115 * k; g.text(words, m - 0.045, z, 0.044, 0.050 * len(words), 'red', weight=0.010); g.line([(m - 0.140, z - 0.045), (m + 0.140, z - 0.045)], 0.005, 'navy')
            for j in range(2): g.line([(m + 0.095 + 0.026 * j, z - 0.018), (m + 0.095 + 0.026 * j, z + 0.018)], 0.012, 'navy')
    g = Sign(s1, M, C, 'end', 1, 0.0, 'Front sign words', 0.0225); g.spaced('富豪雪糕', -0.450, 0.450, 2.106, 0.150, 'red', 0.014)
    g = Sign(s1, M, C, 'end', -1, 0.0, 'Rear sign words', 0.0225); g.spaced('富豪雪糕', -0.400, 0.400, 2.190, 0.125, 'red', 0.014)
    badge(Sign(s0, M, C, 'end', 1, 0.0, 'Bonnet badge', 0.002), 0.0, 1.075, 0.340, 0.115, 'sign')
    g = Sign(s0, M, C, 'end', -1, 0.0, 'Tail art', 0.002)
    g.spaced('富豪雪糕', -0.560, 0.560, 1.322, 0.150, 'red', 0.014)
    badge(g, 0.0, 0.945, 0.400, 0.215); g.spaced('小心兒童橫過', -0.330, 0.330, 0.668, 0.088, 'red')
    for a, b in ((-0.880, -0.385), (0.385, 0.880)): scatter(g, a, b, 0.735, 1.170, 5, lambda t, z: True, 0.0030)


def build(livery, C):
    LV = LIVERIES[livery]
    M = P.materials(LV['paint'], cap=LV.get('cap', dict(LV['paint'], name='Paint cap')), low=LV.get('low', dict(LV['paint'], name='Paint low')),
                    red=dict(name='Sign red', color=(0.46, 0.012, 0.010), rough=0.45), navy=dict(name='Sign navy', color=(0.010, 0.022, 0.110), rough=0.45), frame=dict(name='Aluminium', color=(0.60, 0.61, 0.62), rough=0.35, metal=0.75),
                    sign=dict(name='Sign face', color=(0.80, 0.80, 0.78), rough=0.35, coat=0.4), badge=dict(name='Ford blue', color=(0.004, 0.020, 0.110), rough=0.2, coat=0.8), sill=dict(name='Sill grey', color=(0.33, 0.33, 0.34), rough=0.5),
                    inside=dict(name='Inside white', color=(0.62, 0.62, 0.60), rough=0.6), menu=dict(name='Menu board', color=(0.80, 0.80, 0.78), rough=0.5), tube=dict(name='Tube light', color=(1.0, 0.95, 0.85), rough=0.5, emit=1.4))
    zs = [0.26, 0.275, 0.295, 0.32, 0.36, 0.40, 0.44, 0.50, 0.56, 0.62, 0.68, 0.74, 0.79, 0.83, 0.865, 0.895, 0.92, 0.945, 0.97, 0.995, 1.02, 1.045, 1.07, 1.095, 1.12, 1.145, 1.17, 1.19, 1.205, 1.218, 1.2249, 1.232, 1.245, 1.26, 1.29, 1.33, 1.38, 1.422, 1.4299, 1.438, 1.47, 1.52,
          1.58, 1.64, 1.70, 1.76, 1.82, 1.88, 1.94, 2.00, 2.055]
    def row(z):
        k = smooth(1.15, 1.35, z)
        thin = lambda x: (cab_in(z) + 0.006) * smooth(JOIN - 0.012, JOIN + 0.018, x - FA) + 0.022 * smooth(-3.0, -3.8, x - FA)
        pts = P.outline(nose_z(z) + FA, tail_z(z) + FA, half_z(z), (depth(z), 3.0 + 0.9 * k, 2.4 + 0.4 * k), (0.075, 9, 9), thin, n=26, sides=1)
        # the side's points stand in upright files, so the step where the body meets the cab is a clean edge
        xs, marks = [], ((pts[26][0] - FA, 40), (JOIN + 0.030, 1), (JOIN + 0.018, 6), (JOIN - 0.012, 1), (JOIN - 0.030, 80), (-3.40, 12), (pts[27][0] - FA, 0))
        for (a, n), (b, _) in zip(marks, marks[1:]): xs += [a + (b - a) * j / n for j in range(n)]
        return [(x, y, z) for x, y in pts[:26] + [(x + FA, half_z(z) - thin(x + FA)) for x in xs] + pts[27:]]
    s0 = K.loft([row(z) for z in zs], lambda x, y, yi: 0.0)
    seam = lambda line, view, sign_, nm, w=0.007, **k: ribbon(s0, line, view, sign_, w, M['seam'], C, nm, lift=0.0006, **k)
    press = lambda line, view, sign_, nm, w=0.010, **k: ribbon(s0, line, view, sign_, w, M['cup'], C, nm, lift=0.0008, **k)
    fr, bk = (lambda c: c.x > 1.2), (lambda c: c.x < -2.0)

    bm = s0.bm.copy()
    P.cut_arches(bm, (FA, RA), ARCH, R)
    for sg in (1, -1):
        for p in (DOOR_REAR, DOOR_FRONT, SIDE_WIN): cut(bm, p, 'side', sg)
    cut(bm, SCREEN, 'end', 1, lambda c: c.x < 1.62)
    cut(bm, REAR_WIN, 'end', -1)
    P.lining(bm, s0, M['inside'], C, depth=0.030)
    if 'low' in LV: P.under_line(bm, s0, A(RED_LINE), M['low'], C, 'Body red')
    K.finish(bm, 'Body', M['paint'], C, s0)
    s1 = cap(M, C)

    # ── the cab's glass ──
    patch(s0, SCREEN, 'end', 1, M['glass'], C, 'Windscreen', lift=-0.003, where=lambda c: c.x < 1.62)
    ribbon(s0, SCREEN, 'end', 1, 0.030, M['black'], C, 'Windscreen rubber', lift=0.002, closed=True)
    ribbon(s0, smooth_line([(-0.700, 1.232), (-0.35, 1.200), (0.0, 1.192), (0.35, 1.200), (0.700, 1.232)]), 'end', 1, 0.060, M['black'], C, 'Cowl', lift=0.004)
    P.wiper(s0, 0.62, 0.04, 1.268, 1.300, M, C, 0); P.wiper(s0, -0.02, -0.60, 1.262, 1.300, M, C, 1)
    for sg, sn in SIDES:
        side = lambda line, nm, **k: seam(line, 'side', sg, f'{nm} {sn}', **k)
        for nm, p in (('rear', DOOR_REAR), ('front', DOOR_FRONT)):
            patch(s0, p, 'side', sg, M['glass'], C, f'Door glass {nm} {sn}', lift=-0.004)
            ribbon(s0, p, 'side', sg, 0.026, M['black'], C, f'Door glass rubber {nm} {sn}', lift=0.002, closed=True, step=0.02)
        ribbon(s0, A([(-0.566, 1.735), (-0.514, 1.090)]), 'side', sg, 0.030, M['black'], C, f'Door glass upright {sn}', lift=0.0035)
        patch(s0, rounded(A([(-0.115, 1.232), (0.046, 1.050), (0.066, 0.985), (-0.115, 0.985)]), 0.012), 'side', sg, M['black'], C, f'Mirror foot {sn}', lift=0.005, edge=0.008)
        # door: its frame follows the pillar down
        side(smooth_line(A([(-1.022, 1.775), (-1.026, 1.30), (-1.010, 0.90), (-1.006, 0.372)])), 'Door rear')
        side(A([(-1.022, 1.790), (-0.620, 1.794)]), 'Door top'); side(A([(-1.006, 0.372), (-0.520, 0.372)]), 'Door foot')
        side(smooth_line(A([(-0.520, 0.372), (-0.445, 0.560), (-0.330, 0.700), (-0.150, 0.800), (-0.062, 0.880), (-0.050, 0.975)])), 'Door front')
        side(A([(-0.615, 1.790), (0.120, 0.975)]), 'Door frame', step=0.03)
        side(A([(JOIN + 0.026, 1.860), (JOIN + 0.026, 0.360)]), 'Body joint', w=0.009)
        patch(s0, rounded(A(box(-0.985, 0.985, -0.925, 1.120)), 0.015), 'side', sg, M['black'], C, f'Door handle {sn}', lift=0.022, edge=0.022)
        patch(s0, ring(-0.955 + FA, 0.840, 0.014, 0.014, 16), 'side', sg, M['black'], C, f'Door lock {sn}', lift=0.004, edge=0.004)
        press(smooth_line(A([(-0.93, 0.735), (-0.60, 0.735), (-0.44, 0.750)])), 'side', sg, f'Door crease {sn}', w=0.008)
        patch(s0, rounded(A(box(0.300, 0.870, 0.370, 0.905)), 0.016), 'side', sg, M['amber'], C, f'Side repeater {sn}', lift=0.006, edge=0.006)
        P.mirror(s0.hit(-0.070 + FA, 1.085, 'side', sg), sg, sn, (0.140, 0.215, 0.330), M, C, shell='black', out=0.150, up=0.085, back=-0.02)
        for i, cx in enumerate((FA, RA)):
            ribbon(s0, arch(cx, ARCH + 0.008, R), 'side', sg, 0.026, M['low'], C, f'Arch lip {i} {sn}', lift=0.012)
            press(arch(cx, ARCH + 0.090, R)[3:-3], 'side', sg, f'Arch pressing {i} {sn}', w=0.007)

        # ── the coachbuilt side: serving window, waist, vent, sill ──
        x = [-1.245, MULL[0], MULL[1], -3.250]
        window(s0, SIDE_WIN, 'side', sg, [A([(m, 2.010), (m, 1.240)]) for m in MULL], M, C, f'Serving window {sn}', glass=[A(box(x[3], 1.245, x[2], 2.005))])
        patch(s0, A(box(MULL[0] + 0.010, 1.250, -1.250, 2.000)), 'side', sg, M['menu'], C, f'Menu board {sn}', lift=-0.004)
        ribbon(s0, A([(-1.215, 1.206), (-3.280, 1.206)]), 'side', sg, 0.018, M['frame'], C, f'Window drip {sn}', lift=0.014)
        press(A([(-1.190, 1.140), (-3.755, 1.140)]), 'side', sg, f'Waist groove {sn}', w=0.012); ribbon(s0, A([(-1.190, 1.152), (-3.735, 1.152)]), 'side', sg, 0.012, M['paint'], C, f'Waist bead {sn}', lift=0.006)
        vent = A(box(-3.610, 0.755, -3.265, 1.000))
        patch(s0, vent, 'side', sg, M['dark'], C, f'Vent {sn}', lift=0.002); ribbon(s0, vent, 'side', sg, 0.016, M['paint'], C, f'Vent frame {sn}', lift=0.006, closed=True)
        for k in range(9): ribbon(s0, A([(-3.600, 0.775 + k * 0.0255), (-3.275, 0.775 + k * 0.0255)]), 'side', sg, 0.013, M['paint'], C, f'Vent slat {k} {sn}', lift=0.006)
        ribbon(s0, A([(-1.205, 0.378), (-2.933 + ARCH + 0.035, 0.378)]), 'side', sg, 0.022, M['low'], C, f'Sill lip {sn}', lift=0.004)
        patch(s0, A(box(-3.772, 0.285, -2.933 - ARCH - 0.030, 0.438)), 'side', sg, M['sill'], C, f'Rear sill {sn}', lift=0.010, edge=0.010)
        sign(s1, 'side', sg, -1.465 + FA, 2.085, -2.640 + FA, 2.318, M, C, f'Side sign {sn}')
    # ── nose ──
    for sg in (1, -1):
        s = lambda pts: [(sg * y, z) for y, z in pts]
        seam(smooth_line(s([(0.715, 1.190), (0.705, 1.100), (0.660, 1.020), (0.560, 0.945), (0.470, 0.925)])), 'end', 1, f'Bonnet side {sg}')
        lamp = rounded(s([(0.545, 0.915), (0.690, 0.998), (0.735, 0.900), (0.785, 0.675), (0.550, 0.662)]), [0.02, 0.03, 0.10, 0.03, 0.02])
        patch(s0, lamp, 'end', 1, M['reflector'], C, f'Lamp bed {sg}', lift=0.002, where=fr)
        for k, (y, z, r) in enumerate(((0.650, 0.868, 0.050), (0.655, 0.752, 0.052))):
            patch(s0, ring(sg * y, z, r, r * 1.05), 'end', 1, M['mirror_glass'], C, f'Reflector {k} {sg}', lift=0.004, where=fr)
            ribbon(s0, ring(sg * y, z, r + 0.002, r * 1.05 + 0.002), 'end', 1, 0.007, M['bowl'], C, f'Reflector ring {k} {sg}', lift=0.006, closed=True, step=0.02)
        patch(s0, rounded(s([(0.640, 0.945), (0.690, 0.975), (0.705, 0.930), (0.660, 0.928)]), 0.008), 'end', 1, M['amber'], C, f'Indicator {sg}', lift=0.005, where=fr)
        patch(s0, lamp, 'end', 1, M['headlens'], C, f'Head lens {sg}', lift=0.010, where=fr)
        ribbon(s0, lamp, 'end', 1, 0.008, M['black'], C, f'Lamp edge {sg}', lift=0.009, closed=True, step=0.02)
        # the bumper's dark corners, round to the arch
        patch(s0, rounded(s([(0.440, 0.285), (0.955, 0.285), (0.955, 0.650), (0.470, 0.640)]), [0.02, 0, 0, 0.02]), 'end', 1, M['clad'], C, f'Bumper corner {sg}', lift=0.016, edge=0.016, where=lambda c: c.x > FA + ARCH + 0.004)
        ribbon(s0, s([(0.475, 0.560), (0.930, 0.575)]), 'end', 1, 0.010, M['black'], C, f'Bumper crease {sg}', lift=0.0175)
        patch(s0, rounded(s([(0.500, 0.355), (0.690, 0.365), (0.670, 0.460), (0.500, 0.450)]), 0.02), 'end', 1, M['dark'], C, f'Bumper vent {sg}', lift=0.018, where=fr)
        patch(s0, rounded(s([(0.210, 1.150), (0.440, 1.140), (0.430, 1.176), (0.220, 1.186)]), 0.012), 'end', 1, M['dark'], C, f'Bonnet scoop {sg}', lift=0.004, where=fr)
    grille = rounded([(-0.470, 0.892), (0.470, 0.892), (0.440, 0.640), (-0.440, 0.640)], 0.035)
    patch(s0, grille, 'end', 1, M['dark'], C, 'Grille', lift=0.003, where=fr)
    ribbon(s0, grille, 'end', 1, 0.022, M['low'], C, 'Grille surround', lift=0.012, closed=True)
    for k, z in enumerate((0.815, 0.725)):
        ribbon(s0, smooth_line([(-0.450, z + 0.004), (0.0, z - 0.006), (0.450, z + 0.004)]), 'end', 1, 0.040, M['low'], C, f'Grille bar {k}', lift=0.018)
        ribbon(s0, smooth_line([(-0.448, z + 0.020), (0.0, z + 0.010), (0.448, z + 0.020)]), 'end', 1, 0.008, M['bright'], C, f'Grille bar trim {k}', lift=0.0195)
    ford(s0, 0.0, 0.770, 1, 0.150, M, C, 'Badge', 0.026)
    patch(s0, rounded([(-0.430, 0.300), (0.430, 0.300), (0.430, 0.400), (-0.430, 0.400)], 0.02), 'end', 1, M['dark'], C, 'Intake', lift=0.006, where=fr)
    for k in range(3): ribbon(s0, [(-0.420, 0.322 + k * 0.028), (0.420, 0.322 + k * 0.028)], 'end', 1, 0.008, M['black'], C, f'Intake bar {k}', lift=0.010)
    P.plate('Front', (s0.hit(0, 0.515, 'end', 1).x + 0.010, 0, 0.515), 1, M, C, LV['number'])
    sign(s1, 'end', 1, -0.660, 1.990, 0.660, 2.225, M, C, 'Front sign')

    # ── tail ──
    window(s0, REAR_WIN, 'end', -1, [((0.02, 1.990), (0.02, 1.460))], M, C, 'Rear window', glass=[REAR_WIN])
    ribbon(s0, [(-0.84, 1.436), (0.84, 1.436)], 'end', -1, 0.016, M['paint'], C, 'Rear shelf edge', lift=0.010)
    sign(s1, 'end', -1, -0.600, 2.092, 0.600, 2.290, M, C, 'Rear sign')
    hatch = box(-0.365, 0.350, 0.365, 1.205)
    seam(hatch, 'end', -1, 'Hatch', w=0.012, closed=True)
    ribbon(s0, [(-0.375, 1.214), (0.375, 1.214)], 'end', -1, 0.014, M['frame'], C, 'Hatch gutter', lift=0.010)
    for k, z in enumerate((1.02, 0.52)): K.solid(f'Hatch hinge {k}', (0.022, 0.075, 0.055), s0.hit(-0.365, z, 'end', -1), M['frame'], C, bevel=0.004)
    K.solid('Hatch latch', (0.020, 0.050, 0.085), s0.hit(0.315, 0.780, 'end', -1), M['frame'], C, bevel=0.005)
    for sg in (1, -1):
        for k, (y0, y1, mat) in enumerate(((0.620, 0.700, 'lens'), (0.700, 0.810, 'tail'), (0.810, 0.905, 'amber'))):
            patch(s0, box(min(sg * y0, sg * y1), 0.430, max(sg * y0, sg * y1), 0.590), 'end', -1, M[mat], C, f'Tail lamp {sg}' if mat == 'tail' else f'Tail {mat} {sg}', lift=0.012, edge=0.012, where=bk)
        ribbon(s0, box(min(sg * 0.615, sg * 0.910), 0.425, max(sg * 0.615, sg * 0.910), 0.595), 'end', -1, 0.012, M['black'], C, f'Tail lamp frame {sg}', lift=0.010, closed=True)
        a, b = sorted((sg * 0.372, sg * 0.915)); patch(s0, box(a, 0.285, b, 0.418), 'end', -1, M['sill'], C, f'Rear bumper {sg}', lift=0.014, edge=0.014, where=bk)
    patch(s0, box(-0.372, 0.285, 0.372, 0.418), 'end', -1, M['sill'], C, 'Rear bumper middle', lift=0.010, edge=0.010, where=bk)
    P.plate('Rear', (s0.hit(0, 0.500, 'end', -1).x - 0.008, 0.02, 0.500), -1, M, C, LV['number'])

    for nm, cx in (('front', FA), ('rear', RA)):
        for sg, sn in SIDES: P.wheel(nm, (cx, sg * OUT, R), sg, sn, M, C, R, TW, RIM, steel=True, well=ARCH + 0.004, floor=0.34)

    if LV.get('art'): art(s0, s1, M, C)
    # ── under and inside ──
    S = K.solid
    for i, (x0, x1) in enumerate(((0.62, ARCH), (-ARCH, -WB + ARCH), (-WB - ARCH, -3.74))): S(f'Floor pan {i}', (x0 - x1, 1.30 if i == 0 else 1.70, 0.04), ((x0 + x1) / 2 + FA, 0, 0.330), M['dark'], C)
    S('Axle tunnel', (4.0, 0.90, 0.12), (FA - 1.60, 0, 0.360), M['dark'], C)
    at = lambda x, y, z: (x + FA, y, z)
    S('Shop floor', (2.55, 1.72, 0.02), at(-2.46, 0, 0.62), M['carpet'], C); S('Cab floor', (1.35, 1.60, 0.02), at(-0.62, 0, 0.56), M['carpet'], C)
    S('Shop ceiling', (2.30, 1.66, 0.02), at(-2.33, 0, 2.035), M['inside'], C)
    for k, y in enumerate((0.45, -0.45)): S(f'Tube light {k}', (1.15, 0.05, 0.035), at(-2.35, y, 2.005), M['tube'], C, bevel=0.01)
    # one machine across the van by the menu board, the freezer and shelf at the back
    S('Ice cream machine', (0.46, 0.62, 0.86), at(-1.62, -0.10, 1.38), M['steel'], C, bevel=0.03); S('Machine face', (0.02, 0.48, 0.36), at(-1.86, -0.10, 1.56), M['frame'], C, bevel=0.01)
    for k in (-1, 0, 1): S(f'Machine tap {k}', (0.09, 0.035, 0.12), at(-1.90, -0.10 + 0.13 * k, 1.38), M['black'], C, bevel=0.01)
    S('Machine stand', (0.52, 0.70, 0.36), at(-1.62, -0.10, 0.80), M['frame'], C, bevel=0.01)
    for sg, sn in SIDES: S(f'Counter {sn}', (1.98, 0.22, 0.03), at(-2.25, sg * 0.80, 1.205), M['frame'], C, bevel=0.006)
    S('Freezer', (0.62, 1.40, 0.72), at(-3.22, 0, 1.00), M['inside'], C, bevel=0.03); S('Freezer lid', (0.56, 1.30, 0.03), at(-3.22, 0, 1.375), M['steel'], C, bevel=0.008)
    for k, y in enumerate((0.42, 0.18)): K.tube([at(-2.95, y, 1.39), at(-2.95, y, 1.74)], 0.045, M['menu'], C, f'Cone stack {k}')
    S('Dashboard', (0.36, 1.30, 0.18), at(-0.08, 0, 1.065), M['trim'], C, bevel=0.06); S('Instrument hood', (0.20, 0.40, 0.05), at(-0.16, -0.38, 1.165), M['trim'], C, bevel=0.02)
    for y, nm, w in ((-0.42, 'Driver', 0.50), (0.42, 'Passenger', 0.50)): P.seat(nm, -0.98 + FA, y, 0.86, w, M, C, tall=0.56)
    P.steering(at(-0.36, -0.42, 1.150), M, C, tilt=48)
    return C


if __name__ == '__main__':
    P.run(HERE, 'icecream', build, L, H)
