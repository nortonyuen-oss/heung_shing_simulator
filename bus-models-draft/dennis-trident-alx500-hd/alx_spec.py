"""Dennis Trident, Alexander ALX500 body, 12 m, three axles: 城巴's 2100s and 2300s. The second, measured model of it
(../dennis-trident-alx500 is the first, drawn by eye).

Every size comes off photographs. Four of 城巴 (2309 from the nearside front, 2106 and 2105 from the offside front, KN 5992 face on) were solved
together, cameras and some eighty shared sizes from about 210 points, to 0.6 - 0.8 of a pixel. Their scale is the Transport Department's table:
11.984 m long, the front axle 2.414 m from the front, 6.45 m on to the middle of the rear pair; the width is 2.50 m. The photographs then put the
rear pair 1.51 m apart. The two offside photographs, read apart from each other, agree to 1 - 3 cm on the grilles, the exit door, the lamps; the front's
glass, hood and lamps agree to 1 - 3 cm over all four. Heights are good to 2 cm, places along the sides to 3 cm.
The back is a 1/76 scale model of 2106's (no photograph of the real one): its heights are good to about 5 cm, its mouldings are the toy's.

Distances d run back from the foremost point (the bumper). Units: metres. Axes: X along the bus, front at +X; Y across, the nearside (the kerb,
the doors) at +Y; Z up from the road.
"""
import math

LENGTH, WIDTH, HEIGHT = 11.984, 2.50, 4.38


def X(d):
    return LENGTH / 2 - d


def bay(d0, d1):
    return (X(d1), X(d0))


FRONT_X, REAR_D, REAR_X = X(0.0), LENGTH, X(LENGTH)
AXLES = [X(d) for d in (2.414, 8.108, 9.620)]        # the middle one drives, on twins; the last is the tag axle
FRONT_AXLE_X, DRIVEN_AXLE_X, TAG_AXLE_X = AXLES
WHEEL_RADIUS, TYRE_WIDTH = 0.485, 0.29
ARCH_RADIUS, ARCH_Z = 0.568, 0.541

BODY_BOTTOM = 0.245
TAIL_RISE = (10.70, 0.245, LENGTH, 0.385)            # behind the tag axle the skirt's foot climbs
FRONT_RISE = (0.0, 0.345, 1.60, 0.245)
Z_CANTRAIL = 4.160                                   # the upper windows reach nearly up to it
ROOF_ARCH = 2.2                                      # the roof across: one arch, a little squarer than an ellipse
SIDE_PROFILE = [(0.0, 1.25), (2.90, 1.25), (3.198, 1.243), (Z_CANTRAIL, 1.186), (5.0, 1.186)]

# ── the side's glass: black bands, flush, panes bonded edge to edge. Outlines (d, z), anticlockwise from the foot of the front ──────────────
Z_UPPER, Z_LOWER = (3.198, 4.142), (1.357, 2.297)
Z_DOOR_FOOT, Z_DOOR_HEAD = 0.290, 2.310
GAP = 0.013                                         # half the joint between two panes


def box(d0, d1, z0, z1):
    return [(d0, z0), (d1, z0), (d1, z1), (d0, z1)]


def _row(edges, z):
    """panes side by side in one band, `edges` the band's ends and the joints between"""
    n = len(edges) - 2; inset = 0.030      # the rubber round the band
    return [box(a + (GAP if i else inset), b - (GAP if i < n else inset), z[0] + inset, z[1] - inset) for i, (a, b) in enumerate(zip(edges, edges[1:]))]


UPPER_FRONT, UPPER_REAR = 0.423, (11.558, 11.421)    # upright ahead, slanted at the back: d at the foot, at the head
PILLARS = [1.679, 3.251, 4.815, 6.383, 7.175, 8.738, 10.233]       # the same on both sides and both decks
_WHOLE = [(UPPER_FRONT, Z_UPPER[0]), (UPPER_REAR[0], Z_UPPER[0]), (UPPER_REAR[1], Z_UPPER[1]), (UPPER_FRONT, Z_UPPER[1])]
_upper = _row([UPPER_FRONT, *PILLARS, 12.0], Z_UPPER)[:-1]
_upper.append([(PILLARS[-1] + GAP, Z_UPPER[0] + .03), (UPPER_REAR[0] - .036, Z_UPPER[0] + .03), (UPPER_REAR[1] - .028, Z_UPPER[1] - .03), (PILLARS[-1] + GAP, Z_UPPER[1] - .03)])
NEAR_DOORS = [bay(0.330, 1.670), bay(4.385, 5.680)]
DOOR_HOODS = [(0.300, 1.690, 2.377), (4.350, 5.790, 2.405)]
NEAR_LOWER = [1.740, 3.162, 4.345], [5.775, *PILLARS[4:], 11.006]
OFF_LOWER = [1.650, *PILLARS[1:6], 10.194]
CAB = dict(d=(0.354, 1.394), z=(1.384, 2.409), upright=0.876, bar=1.655)
EXIT = dict(d=(10.331, 10.903), z=(1.363, 2.291), seam=(10.275, 11.000), foot=0.870, gutter=(10.240, 11.005, 2.410))     # offside, behind the tag axle: the emergency door
SIDES = {
    'near': dict(bands=[_WHOLE] + [box(r[0], r[-1], *Z_LOWER) for r in NEAR_LOWER], panes=_upper + [p for r in NEAR_LOWER for p in _row(r, Z_LOWER)], blank=[]),
    'off': dict(bands=[_WHOLE, box(OFF_LOWER[0], OFF_LOWER[-1], *Z_LOWER), box(*CAB['d'], *CAB['z']), box(*EXIT['d'], *EXIT['z'])],
                panes=_upper + _row(OFF_LOWER, Z_LOWER)[1:] + _row([*CAB['d']], CAB['z']) + _row([*EXIT['d']], EXIT['z']), blank=[]),      # black in front of the stairs
}


def cab_head(z):
    """九巴's cab window is lower than the others'"""
    CAB['z'] = (CAB['z'][0], z); SIDES['off']['bands'][2] = box(*CAB['d'], *CAB['z']); SIDES['off']['panes'][len(_upper) + len(OFF_LOWER) - 2] = _row([*CAB['d']], CAB['z'])[0]


# joints between the panels: (side: 1 near, -1 off, 0 both; d; z0; z1), then (side; z; d0; d1)
CORNER_JOINT = 0.288
SEAMS_V = [(0, CORNER_JOINT, 0.33, 3.20), (-1, 1.657, 0.245, 1.340), (-1, 3.251, 0.245, 1.340), (-1, 6.383, 0.245, 1.340), (-1, 8.738, 0.245, 1.340), (1, 6.383, 0.245, 1.340), (1, 8.738, 0.245, 1.340),
           (-1, 6.383, 2.310, 3.190), (-1, 8.738, 2.310, 3.190), (-1, 10.275, 0.870, 2.400), (-1, 11.000, 0.255, 2.400), (1, 11.020, 0.255, 1.340), (0, 11.700, 0.345, 4.140)]
SEAMS_H = [(0, 1.400, 11.02, 11.70), (0, 1.680, 11.70, 11.79), (-1, 0.870, 10.275, 11.000), (-1, 0.820, 0.300, 1.657)]
LOW_SEAM = [(1, 0.615, a, b) for a, b in ((3.00, 4.35), (5.72, 7.52), (8.69, 9.03), (10.21, 11.69))] + [(-1, 0.615, a, b) for a, b in ((3.00, 7.52), (8.69, 9.03), (10.21, 11.09), (11.58, 11.69))]      # 城巴 hides it under a white line
HIGH_GRILLE = dict(d=(11.195, 11.650), z=(1.710, 2.537), door=(11.133, 11.690, 1.660, 2.600), blades=10)
LOW_GRILLE = {1: box(11.210, 11.512, 0.676, 0.963), -1: box(11.092, 11.575, 0.477, 1.242)}
LATCHES = [(1, 11.670, 1.590), (1, 11.670, 1.150), (1, 11.045, 1.180), (-1, 1.500, 2.470)]
SIDE_LOCK = (11.80, 2.190)                           # and a socket under it
FUEL_FLAP = dict(d=(6.590, 6.870), z=(0.667, 0.884))
SIDE_INDICATOR = {-1: [(1.796, 1.112)], 1: [(1.835, 1.118)]}
DOOR_CALLS = [(2.010, 1.116), (4.116, 1.064)]
EXIT_HANDLE = (10.830, 1.270)

# ── the front: outlines (y, z) of one half, from the middle foot round to the middle head ────────────────────────────────────────────────
UPPER_BLACK = [(0.0, 2.492), (0.980, 2.492), (1.060, 2.515), (1.110, 2.570), (1.132, 2.680), (1.130, 2.900), (1.100, 3.500), (1.070, 3.950), (1.050, 4.090), (1.000, 4.170), (0.880, 4.222), (0.590, 4.255), (0.280, 4.274), (0.0, 4.280)]
UPPER_SCREEN = [(0.022, 3.268), (1.060, 3.268), (1.074, 3.290), (1.062, 3.500), (1.034, 3.940), (1.014, 4.060), (0.965, 4.130), (0.860, 4.185), (0.580, 4.218), (0.280, 4.238), (0.022, 4.244)]
SCREEN_BLACK = [(0.0, 1.258), (0.550, 1.260), (0.850, 1.268), (1.040, 1.288), (1.140, 1.325), (1.205, 1.390), (1.236, 1.500), (1.243, 1.800), (1.240, 2.200), (1.220, 2.330), (1.170, 2.392), (1.080, 2.412), (0.0, 2.412)]
SCREEN = [(0.024, 1.300), (0.550, 1.302), (0.840, 1.310), (1.020, 1.330), (1.110, 1.362), (1.168, 1.418), (1.194, 1.510), (1.201, 1.800), (1.198, 2.190), (1.180, 2.305), (1.140, 2.352), (1.060, 2.370), (0.024, 2.370)]
DISPLAY = [(0.0, 2.540), (0.970, 2.540), (1.040, 2.560), (1.078, 2.610), (1.092, 2.690), (1.086, 3.100), (0.0, 3.100)]         # the lower glass, over the destination
FRONT_LINE = 3.135                                  # the joint between the two
UPPER_RAILS = [3.720, 3.520]
DEST = (-0.660, 0.660, 2.620, 2.975)
HOOD_LINE = [(1.225, 1.225), (1.165, 1.192), (0.975, 1.128), (0.685, 1.075), (0.360, 1.040), (0.0, 1.026)]      # the foot of the roll under the windscreen: the "smile"
HOOD_ROLL = 0.095
LAMPS = [(0.853, 0.818, 0.093, 'head_lens'), (1.000, 0.958, 0.054, 'amber')]
LAMP_CREASE = [(1.000, 1.016), (0.920, 0.990), (0.825, 0.940), (0.755, 0.870)]        # over the lamps, the hollow's edge
FRONT_SEAM = [(0.687, 1.070), (0.687, 0.355)]
FRONT_SLOTS = (0.572, 0.915, 0.985)
BUMPER_LINE = 0.662
PLATE_WELL = (-0.300, 0.300, 0.368, 0.510)
PLATE = (-0.257, 0.257, 0.383, 0.485)
BUMPER_BOLTS = [(0.640, 0.560), (0.640, 0.430)]
BADGE = (-0.170, 0.170, 1.155, 1.185)               # DENNIS
WIPERS = [((-0.560, 1.200), (-0.135, 1.690)), ((0.565, 1.205), (0.135, 1.690))]       # the arms; the blades stand almost upright at their ends
WIPERS_LOW = [((-0.800, 1.195), (-0.270, 1.385)), ((0.800, 1.195), (0.270, 1.385))]      # with the one-piece windscreen they lie down
FOG_LAMP = (0.860, 0.500, 0.070, 'head_lens')      # 龍運's, in the bumper
SMILE = [(0.0, 1.066), (0.360, 1.078), (0.650, 1.112), (0.950, 1.157), (1.100, 1.215), (1.250, 1.300)]      # where the black under the glass ends: 九巴, 龍運, 新巴
MIRRORS = {1: dict(root=(0.250, 2.460), head=(-0.080, 1.385, 2.085)), -1: dict(root=(0.320, 2.450), head=(0.350, -1.420, 2.110))}
MIRROR = {1: (0.078, 0.128), -1: (0.075, 0.115)}

# ── the back ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
REAR_BLACK = (-0.835, 0.835, 3.545, 4.185, 0.07)     # the window's rubber
REAR_WINDOW = (-0.785, 0.785, 3.595, 4.135, 0.05)
REAR_DOME = 0.095                                   # its foot, under the roof
REAR_NUMBER = (-0.310, 0.310, 3.095, 3.405, 0.045)
REAR_PLATE = (-0.800, -0.430, 3.115, 3.405)          # two lines, high up beside the number, towards the offside
UPPER_LIGHTS = (1.020, 3.205, 0.060)
REAR_BAND = (-1.115, 1.115, 1.885, 2.400)            # the engine's grille right across, where a lower window would be
REAR_LIP = 1.680                                     # a ledge under it
REAR_CATCHES = [-0.870, 0.0, 0.870]
ENGINE_DOOR = (-0.965, 0.965, 0.655, 1.645)
REAR_SLOT = (-0.740, 0.740, 1.462, 1.598)
REAR_SEAM = 1.110
REAR_LOCK = (0.0, 0.930)
TAIL_LAMPS = [(1.130, 1.462, 'amber'), (1.130, 1.170, 'tail'), (1.130, 0.876, 'tail')]
TAIL_R = 0.080
REAR_BUMPER_LINE = 0.640
REAR_BUMPER_SEAM = 0.875

# ── the ends' shape: z -> d on the centre line (upright to the windscreen's head, the upper deck leaning back into the dome) ────────────────
FRONT_PROFILE = [(0.0, 0.012), (0.330, 0.006), (0.450, 0.0), (0.620, 0.0), (0.670, 0.006), (1.030, 0.012), (1.270, 0.030), (1.700, 0.040), (2.100, 0.050), (2.410, 0.068), (2.500, 0.085), (2.900, 0.122), (3.260, 0.160), (3.600, 0.192), (3.900, 0.224),
                 (4.100, 0.250), (4.200, 0.270), (4.270, 0.298), (4.320, 0.342), (4.350, 0.420), (4.370, 0.550), (HEIGHT, 0.760)]
REAR_PROFILE = [(0.0, 11.978), (0.400, 11.984), (1.200, 11.984), (1.680, 11.966), (2.400, 11.942), (2.900, 11.918), (3.280, 11.880), (3.700, 11.828), (4.000, 11.785), (4.120, 11.770), (4.240, 11.752), (4.300, 11.734), (4.338, 11.700), (4.360, 11.640),
                (4.373, 11.530), (HEIGHT, 11.300)]
FRONT_BOW, REAR_BOW = 0.030, 0.035                  # how far the ends' sides stand behind their middles
FRONT_ROUNDS = [(2.50, 0.250), (3.30, 0.240), (3.90, 0.170), (4.20, 0.130)]       # the plan corners' radius by height: the front's, tighter towards the roof
REAR_ROUNDS = [(1.50, 0.110), (3.00, 0.110)]        # and the back's
END_FADE = dict(front=1.60, rear=REAR_D - 1.40)     # d: the shaping stops here
Z_UNDER = 3.90                                      # above this the ends' profiles follow the roof's curve across


def interp(table, z):
    if z <= table[0][0]:
        return table[0][1]
    for (a, va), (b, vb) in zip(table, table[1:]):
        if z <= b:
            return va + (vb - va) * (z - a) / (b - a)
    return table[-1][1]


def side_half_width(z):
    return interp(SIDE_PROFILE, z)


def roof_z(y):
    """the roof's height across: one arch from cantrail to cantrail"""
    t = min(1.0, abs(y) / side_half_width(Z_CANTRAIL))
    return Z_CANTRAIL + (HEIGHT - Z_CANTRAIL) * max(0.0, 1 - t ** ROOF_ARCH) ** (1 / ROOF_ARCH)


def _smooth(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def _roof_over(y, z):
    w = side_half_width(Z_CANTRAIL)
    return roof_z(min(abs(y) * w / side_half_width(z), w))


def under_roof(y, z):
    """the height as the ends' profiles count it: near the top it follows the roof's curve across"""
    if z <= Z_UNDER:
        return z
    top = _roof_over(y, z)
    return z + (HEIGHT - top) * _smooth((z - Z_UNDER) / (top - Z_UNDER))


def _corner(e, y, hw, r, turn):
    """a square plan corner's point (e in from the end, y across) onto a round one of radius r; the end's own face reaches `turn` degrees round it"""
    b, a = (r - e) / r, (abs(y) - (hw - r)) / r
    if a <= 0 or b <= 0:
        return e, y
    a1, b1 = min(1.0, a), min(1.0, b); ring = max(a1, b1)
    t = math.radians(turn * a1 / b1 if b1 >= a1 else 90 - (90 - turn) * b1 / a1)
    a2, b2 = ring * math.sin(t) + (a - a1), ring * math.cos(t) + (b - b1)
    return r - r * b2, math.copysign(hw - r + r * a2, y)


FRONT_TURN, REAR_TURN = 80, 65                      # the front's glass wraps most of the way round


def flat_y(y, z, front=True):
    """where on the plain box's end a point must lie to come out at y once its corner is rounded"""
    hw, r, turn = side_half_width(z), interp(FRONT_ROUNDS if front else REAR_ROUNDS, z), FRONT_TURN if front else REAR_TURN; a = (abs(y) - (hw - r)) / r
    return y if a <= 0 else math.copysign(hw - r + r * min(math.degrees(math.asin(min(1.0, a))) / turn, 0.985), y)


def front_offset(y, z):
    return interp(FRONT_PROFILE, under_roof(y, z)) + FRONT_BOW * min(1.0, abs(y) / (WIDTH / 2)) ** 2


def rear_offset(y, z):
    return interp(REAR_PROFILE, under_roof(y, z)) - REAR_D - REAR_BOW * min(1.0, abs(y) / (WIDTH / 2)) ** 2


def shape(x, y, z):
    """the plain box's point -> the bus's: the plan corners rounded, the ends pushed to their profiles"""
    y0, d = y, LENGTH / 2 - x
    off = front_offset(y, z) if d < END_FADE['front'] else rear_offset(y, z) if d > END_FADE['rear'] else 0.0
    rf, rr = interp(FRONT_ROUNDS, z), interp(REAR_ROUNDS, z)
    if d < rf:
        e, y = _corner(d, y, side_half_width(z), rf, FRONT_TURN); x = FRONT_X - e
    elif REAR_D - d < rr:
        e, y = _corner(REAR_D - d, y, side_half_width(z), rr, REAR_TURN); x = REAR_X + e
    if z > Z_UNDER and y != y0:      # a plan corner moved it in: up to the roof there
        z = Z_UNDER + (z - Z_UNDER) * (_roof_over(y, z) - Z_UNDER) / (_roof_over(y0, z) - Z_UNDER)
    if d < END_FADE['front']:
        x -= off * min(1.0, (END_FADE['front'] - d) / END_FADE['front'])
    elif d > END_FADE['rear']:
        x -= off * min(1.0, (d - END_FADE['rear']) / (REAR_D - END_FADE['rear']))
    return x, y, z


def side_y(d, z):
    """how far out the finished side lies at d: less than its half width where it turns into the ends"""
    hw = side_half_width(z); end = d < LENGTH / 2; at = lambda x, y: LENGTH / 2 - shape(x, y, z)[0]
    face = FRONT_X if end else REAR_X
    if (at(face, hw) < d) if end else (at(face, hw) > d):
        return hw if abs(d - (0 if end else LENGTH)) > 0.6 else _bisect(lambda t: shape(X(0.8 * t if end else LENGTH - 0.8 * t), hw, z), d, end)
    return _bisect(lambda t: shape(face, hw * (0.5 + 0.5 * t), z), d, end)


def _bisect(point, d, end):
    lo, hi = 0.0, 1.0
    for _ in range(30):
        t = (lo + hi) / 2; dt = LENGTH / 2 - point(t)[0]
        lo, hi = (t, hi) if (dt < d) == end else (lo, t)
    return point((lo + hi) / 2)[1]


def skirt_z(d):
    d0, z0, d1, z1 = TAIL_RISE
    return BODY_BOTTOM if d < d0 else z0 + (z1 - z0) * (d - d0) / (d1 - d0)


def smooth_line(pts, closed=True, step=0.03, sharp=40):
    """a curve through the points (Catmull-Rom, centripetal), a corner kept where the line turns by more than `sharp` degrees"""
    n = len(pts); P = lambda i: pts[i % n]; out = []
    def corner(i):
        if not closed and i in (0, n - 1):
            return True
        (a, b), (c, d), (e, f) = P(i - 1), P(i), P(i + 1)
        return abs((math.degrees(math.atan2(f - d, e - c) - math.atan2(d - b, c - a)) + 180) % 360 - 180) > sharp
    for i in range(n if closed else n - 1):
        p1, p2 = P(i), P(i + 1); p0 = P(i - 1) if not corner(i) else (2 * p1[0] - p2[0], 2 * p1[1] - p2[1]); p3 = P(i + 2) if not corner(i + 1) else (2 * p2[0] - p1[0], 2 * p2[1] - p1[1])
        t = [0.0]
        for a, b in ((p0, p1), (p1, p2), (p2, p3)):
            t.append(t[-1] + max(math.dist(a, b), 1e-6) ** 0.5)
        k = max(1, math.ceil(math.dist(p1, p2) / step))
        for j in range(k):
            u = t[1] + (t[2] - t[1]) * j / k; mix = lambda a, b, ta, tb: tuple(((tb - u) * x + (u - ta) * y) / (tb - ta) for x, y in zip(a, b))
            a1, a2, a3 = mix(p0, p1, t[0], t[1]), mix(p1, p2, t[1], t[2]), mix(p2, p3, t[2], t[3])
            out.append(mix(mix(a1, a2, t[0], t[2]), mix(a2, a3, t[1], t[3]), t[1], t[2]))
    return out if closed else out + [pts[-1]]


def whole(half):
    """a half outline and its mirror image, one closed line"""
    left = [(-y, z) for y, z in reversed(half) if y > 0]
    return half + left
