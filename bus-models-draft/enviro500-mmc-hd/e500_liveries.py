"""The Enviro500's seven liveries: colours, and where each lies on the bus.

The boundaries were read off photographs whose cameras were solved against the model's own sizes (e500_spec.py), then sent back onto its sides and
ends: 九巴 T9202 (red), 九巴 TV 1089 (gold), 新巴 5839, 龍運 UD 3393. Citybus's bands are 6300's and 6517's. Cityflyer's are 8003's, 8002's and 8017's,
older Enviro500s whose body differs: the slants are kept by distance and height, the ends' colours fitted to this body's own lines. 龍運's nearside
is a scale model's, its back put together from the sides. 嶼巴's stripes are a real two-axle bus's, stretched to 12 m.

A region is (paint, face, outline, options), later ones over earlier:
  face    'side' both sides and whatever they turn into, 'near', 'off': the outline in (d, z); 'front', 'rear': in (y, z); 'top': in (d, y)
  over    other materials painted as well (black glazing covered with film)
  d       keep to these distances
"""
import math

import e500_spec as S
from nwfb_wave import GREEN, ORANGE

FAR = 13.0


def slab(z0, z1, d0=-1.0, d1=FAR):
    return S.box(d0, d1, z0, z1)


def lean(d0, z0, d1, z1):
    """a slanted line as a function of height"""
    return lambda z: d0 + (z - z0) * (d1 - d0) / (z1 - z0)


def stripe(front, back, z0, z1):
    """between two slanted lines"""
    return [(front(z0), z0), (back(z0), z0), (back(z1), z1), (front(z1), z1)]


def beside(line, w):
    """a line of points as a band `w` wide, centred on it"""
    out = []
    for s in (1, -1):
        row = []
        for i, (x, y) in enumerate(line):
            (a, b), (c, d) = line[max(0, i - 1)], line[min(len(line) - 1, i + 1)]; n = math.hypot(c - a, d - b)
            row.append((x - s * (d - b) / n * w / 2, y + s * (c - a) / n * w / 2))
        out.append(row)
    return out[0] + out[1][::-1]


def curve(pts, step=0.10):
    return S.smooth_line(pts, closed=False, step=step, sharp=60)


def under(line, foot=0.0):
    """the end below a line given for one half"""
    return [(-line[-1][0], foot), (line[-1][0], foot)] + line[::-1] + [(-y, z) for y, z in line if y > 0]


GLASS = ('Glass', 'Black glazing', 'Skirt black')
FRONT = dict(d=(-1.0, S.CORNER_JOINT))
# the front's lower piece: under the nose's lip, then rising past the lamps to the corner's joint
NOSE = [(0.0, 0.580), (0.490, 0.600), (0.855, 0.672), (1.000, 0.735), (1.180, 0.790), (1.300, 0.832)]
ROOF = [(0.68, 4.150), (0.86, 4.215), (1.05, 4.30), (1.15, 4.60), (11.05, 4.60), (11.15, 4.30), (11.35, 4.215), (11.56, 4.150)]      # the roof's own panel, to the windows' head

# ── 九巴 red (T9202): the silver band down the staircase's glass and the grey one under it ───────────────────────────────────────────────────
_c = S.SLANT_C; _w = S.KMB_STRIP
KMB_BAND = [(5.487, 1.330), (_c(1.330) - _w, 1.330), (_c(0.20) - _w, 0.20), (6.390, 0.20)]
KMB_STRIPE = [(_c(1.330) + .02, 1.330), (_c(3.235) + .02, 3.235), (_c(3.235) - _w - .02, 3.235), (_c(3.10) - _w, 3.10), (_c(1.330) - _w, 1.330)]

# ── 龍運 (UD 3393): grey ahead, white behind, orange lines round the grey ────────────────────────────────────────────────────────────────────
_line = 0.030
LWB_SWOOP = curve([(0.30, 3.130), (0.44, 3.050), (1.11, 2.780), (1.58, 2.560), (1.685, 2.470), (1.720, 2.380), (1.720, 2.300)], 0.05)      # where the orange corner sweeps down to the cab
LWB_INNER = curve([(0.30, 2.850), (0.42, 2.790), (0.95, 2.610), (1.39, 2.470), (1.560, 2.410), (1.640, 2.355), (1.660, 2.300)], 0.05)
LWB_OFF = [(1.720, 3.330), (4.705, 3.330), (4.660, 2.310), (4.530, 1.060), (4.420, 0.960), (3.640, 0.560), (2.880, 0.200), (1.900, 0.200), (1.720, 0.800), (1.650, 1.060), (1.720, 2.300)]
LWB_NEAR = [(1.780, 3.330), (4.215, 3.330), (4.215, 1.200), (4.150, 1.060), (3.950, 0.930), (2.850, 0.420), (2.500, 0.200), (1.900, 0.200), (1.780, 0.900)]
LWB_BLOCK = {
    'off': [(6.030, 1.320), (5.950, 0.890), (6.600, 0.460), (7.060, 0.200), (10.965, 0.200), (10.965, 1.320)],
             'near': [(5.640, 1.320), (5.640, 0.900), (5.730, 0.790), (6.300, 0.520), (6.900, 0.200), (10.965, 0.200), (10.965, 1.320)]}
LWB_TAIL = [(10.965, 1.630), (FAR, 1.630), (FAR, 0.0), (10.0, 0.0), (10.0, 0.780), (10.965, 1.150)]


def _inside(pts, w):
    """an outline drawn in by w (convex enough corners)"""
    n = len(pts); area = sum(pts[i][0] * pts[(i + 1) % n][1] - pts[(i + 1) % n][0] * pts[i][1] for i in range(n)); s = 1 if area > 0 else -1; out = []
    for i in range(n):
        (a, b), (c, d), (e, f) = pts[i - 1], pts[i], pts[(i + 1) % n]
        u, v = math.hypot(c - a, d - b), math.hypot(e - c, f - d); n1, n2 = (-(d - b) / u * s, (c - a) / u * s), (-(f - d) / v * s, (e - c) / v * s)
        k = 1 + n1[0] * n2[0] + n1[1] * n2[1]; k = max(k, 0.4); out.append((c + (n1[0] + n2[0]) * w / k, d + (n1[1] + n2[1]) * w / k))
    return out


# ── 城巴 Cityflyer (8003, 8002, 8017): yellow ahead, bright red, then dark red, gold lines between; the dark red comes back under the nose ──────
FLY_A = curve([(8.60, 4.320), (8.42, 4.170), (7.26, 3.220), (6.14, 2.330), (5.05, 1.490), (4.12, 0.920), (3.42, 0.600), (2.91, 0.415), (2.40, 0.325), (1.77, 0.345), (1.21, 0.410), (0.76, 0.520), (0.46, 0.670), (0.31, 0.830), (0.20, 1.020), (0.10, 1.200)])
FLY_B = [(10.12, 4.320), (8.90, 3.220), (7.95, 2.320), (7.05, 1.270), (5.78, 0.180)]
FLY_NEAR = 0.20                                     # the nearside's slants lie this much further forward


def _fly(face, k):
    a, b = [(d - k * min(1.0, max(0.0, (d - 1.6) / 1.2)), z) for d, z in FLY_A], [(d - k, z) for d, z in FLY_B]; film = dict(over=GLASS, d=(1.700, 6.056)) if face == 'off' else {}
    cut = [p for p in a if p[0] >= S.CORNER_JOINT]
    red, dark = cut + [(S.CORNER_JOINT, 0.0), (FAR, 0.0), (FAR, 5.0), (a[0][0], 5.0)], b + [(FAR, 0.0), (FAR, 5.0), (b[0][0], 5.0)]
    out = []
    if film:      # 8003 and 8002 have no window here: a painted panel, across the black glass on this body
        out.append(('body', face, S.box(1.785, 6.056, 1.25, 2.36), dict(over=GLASS)))
    for ink, pts in (('red', red), ('gold', beside(cut, 0.035)), ('dark', dark), ('gold', beside(b, 0.030))):
        out.append((ink, face, pts, {}))
        if film and ink != 'dark':
            out.append((ink, face, pts, film))
    foot = [p for p in cut if p[0] <= 1.95]
    return out + [('dark', face, foot + [(S.CORNER_JOINT, 0.0), (foot[0][0], 0.0)], {}), ('gold', face, beside(foot, 0.035), {})]


def _fly_top():
    """over the roof: each slant straight across from where it leaves the offside to where it leaves the nearside"""
    y = S.side_half_width(S.Z_CANTRAIL) - S.ROOF_CORNER_Y + S.ROOF_CORNER_Y * math.sqrt(1 - ((FLY_A[0][1] - S.Z_CANTRAIL) / S.ROOF_CORNER_Z) ** 2)
    a, b = ([(line[0][0], -y), (line[0][0] - FLY_NEAR, y)] for line in (FLY_A, FLY_B)); f, r = [(a[1][0] - 0.4, y), (a[0][0] - 0.6, -y)], [(b[0][0] + 0.4, y), (b[0][0] + 0.4, -y)]
    return [('body', 'top', a + f, {}), ('red', 'top', a + b[::-1], {}), ('dark', 'top', b + r, {}), ('gold', 'top', beside(a, 0.035), {}), ('gold', 'top', beside(b, 0.030), {})]


# ── 嶼巴 (VU 4736, VR 1903): lime ahead, mint behind, white bands leaning across ─────────────────────────────────────────────────────────────
_a0, _a1 = lean(8.336, 3.114, 10.09, 0.320), lean(6.510, 3.140, 4.536, 0.320)       # the A's outer edges
_n0, _n1 = lean(7.150, 2.290, 8.320, 0.320), lean(6.427, 2.290, 5.000, 0.320)       # and its inner ones
_t0, _t1 = lean(6.250, 3.140, 4.236, 0.320), lean(5.767, 3.140, 3.780, 0.320)       # the band ahead of the mint line
_v0, _v1 = lean(3.810, 3.140, 5.980, 0.320), lean(2.055, 3.140, 3.960, 0.320)       # the V's forward arm
_lo, _hi = 0.0, 5.0
NLB = [('mint', 'side', [(_t0(_lo), _lo), (FAR, _lo), (FAR, _hi), (_t0(_hi), _hi)], {}),
       ('white', 'side', [(_a1(_lo), _lo), (_a0(_lo), _lo), (_a0(3.24), 3.24), (_a1(3.24), 3.24)], {}),
       ('mint', 'side', [(_n1(_lo), _lo), (_n0(_lo), _lo), (_n0(2.60), 2.60), (_n0(2.66) - 0.02, 2.66), (_n1(2.66) + 0.02, 2.66), (_n1(2.60), 2.60)], {}),
       ('white', 'side', stripe(_t1, _t0, 1.50, 3.24), {}),
       ('white', 'side', stripe(_v1, _v0, 1.81, _hi), {}),
       ('white', 'side', [(_v1(0.13), 0.13), (_t0(0.13), 0.13), (_t0(1.81), 1.81), (_v1(1.81), 1.81)], {})]

# ── 新巴 (5839) ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
NWFB_TURN = 11.50                                   # the nearside's distance for the offside's: the waves read the same way round
_w0 = lean(9.820, 1.305, 11.045, 0.617)             # the white stripe's lower edge, running on to the foot
_near = lambda pts: [(NWFB_TURN - d, z) for d, z in pts]
NWFB = [('orange', 'side', [(S.CORNER_JOINT, 0.0), (_w0(0.0), 0.0), (_w0(1.305), 1.305), (10.880, 1.305), (10.880, 2.330), (S.CORNER_JOINT, 2.330)], {}),
        ('green', 'side', [(10.080, 1.320), (10.860, 1.320), (11.045, 1.155), (11.045, 0.785)], {}),
        ('green', 'side', S.box(11.660, FAR, 0.0, 0.825), {}),
        ('orange', 'off', ORANGE, {}), ('green', 'off', GREEN, {}), ('orange', 'near', _near(ORANGE), {}), ('green', 'near', _near(GREEN), {}),
        ('green', 'side', ROOF, {}),
        ('body', 'rear', S.box(-1.5, 1.5, 0.640, 0.830), dict(d=(11.80, FAR))),
        ('green', 'rear', under([(0.0, 0.636), (0.470, 0.652), (0.935, 0.690), (1.140, 0.780), (1.300, 0.825)]), dict(d=(11.80, FAR))),
        ('orange', 'front', beside([(-y, z + 0.030) for y, z in reversed(NOSE[1:3])] + [(y, z + 0.030) for y, z in NOSE[:3]], 0.060), FRONT),
        ('green', 'front', under(NOSE), FRONT)]

LIVERIES = {
    'grey': dict(body=(0.36, 0.36, 0.36), off='plain'),
    'greykmb': dict(body=(0.36, 0.36, 0.36), off='kmb'),
    'kmbred': dict(
        body=(0.72, 0.020, 0.015), off='kmb', seat=(0.055, 0.045, 0.040), grab=(0.55, 0.55, 0.55), colours=dict(silver=(0.42, 0.43, 0.44), white=(0.80, 0.80, 0.79)),
        regions=[('silver', 'off', KMB_BAND, {}), ('silver', 'off', KMB_STRIPE, {}), ('white', 'top', [(1.15, -0.93), (11.05, -0.93), (11.05, 0.93), (1.15, 0.93)], {}), ('body', 'top', S.box(1.660, 2.922, -0.882, -0.078), {}),
                 ('body', 'rear', S.box(-1.2, 1.2, S.REAR_DOME, 4.60), dict(over=('Black glazing',), d=(11.0, FAR)))]),
    'kmbgold': dict(
        body=(0.46, 0.335, 0.205), off='plain', seat=(0.30, 0.020, 0.060), grab=(0.70, 0.52, 0.04), louvre=(0.02, 0.02, 0.02), colours=dict(brown=(0.150, 0.092, 0.048)),
        regions=[('brown', 'side', slab(0.0, 0.635, S.CORNER_JOINT), {}), ('brown', 'front', under(NOSE), FRONT), ('body', 'rear', S.box(-1.2, 1.2, S.REAR_DOME, 4.60), dict(over=('Black glazing',), d=(11.0, FAR)))]),
    'lwb': dict(
        body=(0.80, 0.80, 0.79), off='plain', seat=(0.12, 0.11, 0.11), grab=(0.80, 0.20, 0.02), louvre=(0.02, 0.02, 0.02), colours=dict(orange=(0.78, 0.115, 0.008), charcoal=(0.047, 0.044, 0.041)),
        dest=(-0.750, 0.630, 2.545, 2.915),
        regions=[('orange', 'side', S.box(4.215, 11.70, 3.155, 3.200), {}),
                 ('orange', 'off', LWB_OFF, {}), ('charcoal', 'off', _inside(LWB_OFF, _line), {}), ('orange', 'near', LWB_NEAR, {}), ('charcoal', 'near', _inside(LWB_NEAR, _line), {}),
                 ('charcoal', 'side', S.box(0.30, 1.830, 2.305, 3.330), {}),
                 ('orange', 'side', [(-1.0, 3.130)] + LWB_SWOOP + [(-1.0, 2.300)], {}), ('charcoal', 'side', [(0.30, 3.090)] + [(d - 0.035, z - 0.030) for d, z in LWB_SWOOP[1:]] + [(0.30, 2.300)], {}),
                 ('orange', 'side', [(-1.0, 2.900)] + LWB_INNER + [(-1.0, 2.300)], {}),
                 ('orange', 'side', [(-1.0, 2.300), (0.300, 2.300), (0.420, 2.850), (0.420, 3.270), (0.560, 3.85), (0.68, 4.13), (0.86, 4.215), (1.02, 4.60), (-1.0, 4.60)], {}),
                 ('body', 'off', S.box(4.675, 6.035, 1.25, 2.36), dict(over=GLASS)),
                 *[('charcoal', k, v, {}) for k, v in LWB_BLOCK.items()], ('orange', 'side', LWB_TAIL, {}),
                 ('charcoal', 'side', [(11.715, 1.630), (FAR, 1.630), (FAR, 4.60), (11.20, 4.60), (11.35, 4.215), (11.56, 4.150), (11.68, 3.90), (11.715, 3.20)], {}),
                 ('orange', 'front', S.box(-1.4, 1.4, 2.340, 3.200), dict(over=('Black glazing',), **FRONT)), ('body', 'front', S.box(-1.03, 1.03, 4.215, 4.60), dict(over=('Black glazing',), d=(-1.0, 1.10)))]),
    'ctb': dict(
        body=(0.76, 0.485, 0.012), off='plain', seat=(0.20, 0.07, 0.36), grab=(0.75, 0.50, 0.03), louvre=(0.02, 0.02, 0.02), pod=(0.62, 0.015, 0.008),
        colours=dict(red=(0.62, 0.015, 0.008), blue=(0.012, 0.110, 0.430), white=(0.82, 0.82, 0.81)),
        regions=[('white', 'side', slab(0.0, 0.770, S.CORNER_JOINT, 11.715), {}), ('red', 'side', slab(0.0, 0.745, S.CORNER_JOINT, 11.715), {}), ('white', 'side', slab(0.0, 0.495, S.CORNER_JOINT, 11.715), {}), ('blue', 'side', slab(0.0, 0.468, S.CORNER_JOINT, 11.715), {}),
                 ('white', 'side', ROOF, {}), ('blue', 'front', under(NOSE), FRONT),
                 ('red', 'rear', under([(0.0, 0.640), (0.470, 0.655), (0.935, 0.695), (1.300, 0.780)]), dict(d=(11.715, FAR))), ('blue', 'rear', under([(0.0, 0.590), (0.470, 0.605), (0.935, 0.640), (1.140, 0.715), (1.300, 0.740)]), dict(d=(11.715, FAR)))]),
    'cityflyer': dict(
        body=(0.80, 0.53, 0.014), off='plain', seat=(0.16, 0.015, 0.03), grab=(0.45, 0.02, 0.05), louvre=(0.02, 0.02, 0.02), pod=(0.55, 0.012, 0.012),
        colours=dict(red=(0.60, 0.012, 0.012), dark=(0.200, 0.006, 0.010), gold=(0.50, 0.30, 0.10)),
        regions=[*_fly('off', 0.0), *_fly('near', FLY_NEAR), *_fly_top(),
                 ('gold', 'front', under([(0.0, 0.612), (0.490, 0.632), (0.855, 0.705), (1.010, 0.780), (1.170, 0.980), (1.300, 1.180)]), FRONT),
                 ('dark', 'front', under([(0.0, 0.584), (0.490, 0.604), (0.855, 0.677), (1.030, 0.755), (1.195, 0.950), (1.300, 1.130)]), FRONT)]),
    'nwfb': dict(
        body=(0.88, 0.88, 0.87), off='plain', seat=(0.20, 0.07, 0.36), grab=(0.75, 0.42, 0.03), louvre=(0.02, 0.02, 0.02), pod=(0.80, 0.135, 0.002), colours=dict(orange=(0.80, 0.135, 0.002), green=(0.0, 0.20, 0.075)), regions=NWFB),
    'nlb': dict(
        body=(0.16, 0.65, 0.115), off='plain', seat=(0.45, 0.55, 0.05), grab=(0.75, 0.50, 0.03), louvre=(0.02, 0.02, 0.02), colours=dict(mint=(0.003, 0.51, 0.30), white=(0.82, 0.82, 0.80)), regions=[*NLB, ('white', 'top', S.box(1.660, 2.922, -0.882, -0.078), {})]),
}

# what each bus shows: its blind, its plate, its number in the fleet; the lettering itself is e500_marks.py's
BUSES = dict(kmbred=dict(zh='上環', en='Sheung Wan', number='960', plate='YA 6700', fleet=''), kmbgold=dict(zh='屯門市中心', en='Tuen Mun Central', number='60X', plate='TV 1089', fleet=''),
             lwb=dict(zh='朗屏鐵路站', en='Long Ping Stn', number='A36', plate='UD 3393', fleet=''), ctb=dict(zh='將軍澳', en='Tseung Kwan O', number='690', plate='UB 5458', fleet='6517'),
             cityflyer=dict(zh='鴨脷洲', en='Ap Lei Chau', number='A10', plate='RY 5458', fleet='8003'), nwfb=dict(zh='小西灣', en='Siu Sai Wan', number='8P', plate='WB 4285', fleet='5839'),
             nlb=dict(zh='東涌', en='Tung Chung', number='3M', plate='VU 4736', fleet='MD18'))
