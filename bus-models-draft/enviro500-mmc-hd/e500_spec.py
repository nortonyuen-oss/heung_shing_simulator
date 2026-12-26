"""Alexander Dennis Enviro500 MMC, 12 m, three axles: the bus of 九巴, 新巴, 城巴 and 嶼巴 alike. The second, measured model of it
(../enviro500-mmc is the first, drawn by eye).

Every size comes off photographs. Three of 新巴 5839 (WB 4285: the offside square on; front and offside; back and offside) were solved together,
cameras and some ninety shared sizes from about 230 points, to half a pixel; their scale is the bus's width (2.55 m), its number plates and its
length (12.0 m). They make the wheelbase 5.49 m and the tag axle 1.51 m behind. The nearside and the staircase's slanted glass are 九巴 T9202's,
two photographs solved the same way to about one pixel, which gives the same chassis within their error. The front's and the back's faces were read by
sending the photographs' rays onto the curved surface below. Heights are good to 2 cm, places on the ends to 2 cm, places along the offside to 3 cm,
along the nearside to 5 cm. The blueprint of 2016 has the same proportions (wheelbase 5.53 m scaled to 12.0 m).

Distances d run back from the foremost point (the bumper). Units: metres. Axes: X along the bus, front at +X; Y across, the nearside (the kerb,
the doors) at +Y; Z up from the road.
"""
import math

LENGTH, WIDTH, HEIGHT = 12.0, 2.55, 4.40


def X(d):
    return LENGTH / 2 - d


def bay(d0, d1):
    return (X(d1), X(d0))


FRONT_X, REAR_D, REAR_X = X(0.0), LENGTH, X(LENGTH)
AXLES = [X(d) for d in (2.425, 7.925, 9.435)]        # the middle one drives, on twins; the last is the tag axle
FRONT_AXLE_X, DRIVEN_AXLE_X, TAG_AXLE_X = AXLES
WHEEL_RADIUS, TYRE_WIDTH = 0.485, 0.29
ARCH_RADIUS, ARCH_Z = 0.565, 0.530

BODY_BOTTOM = 0.250
TAIL_RISE = (10.90, 0.255, LENGTH, 0.385)            # behind the tag axle the skirt's foot climbs
FRONT_RISE = (0.0, 0.330, 1.60, 0.250)
ROOF_CORNER_Y, ROOF_CORNER_Z, ROOF_CROWN = 0.230, 0.200, 0.040
Z_CANTRAIL = HEIGHT - ROOF_CROWN - ROOF_CORNER_Z     # 4.16: the upper windows reach right up to it
SIDE_PROFILE = [(0.0, 1.275), (2.95, 1.275), (3.28, 1.262), (Z_CANTRAIL, 1.222), (5.0, 1.222)]

# ── the side's glass: black bands, flush, panes bonded edge to edge. Outlines (d, z), anticlockwise from the foot of the front ──────────────
Z_UPPER, Z_LOWER = (3.275, 4.150), (1.302, 2.313)
Z_DOOR_FOOT, Z_DOOR_HEAD = 0.285, 2.300
GAP = 0.012                                         # half the joint between two panes
_nose = [(0.495, 3.275), (0.590, 3.780), (0.630, 3.900), (0.700, 4.030), (0.800, 4.115), (0.950, 4.150)]
_tail = [(11.565, 3.275), (11.550, 3.880), (11.515, 3.990), (11.440, 4.085), (11.340, 4.135), (11.220, 4.150)]


def box(d0, d1, z0, z1):
    return [(d0, z0), (d1, z0), (d1, z1), (d0, z1)]


def _upper(pillars, first=None, last=None):
    """the upper deck's panes between its two shaped ends"""
    z0, z1 = Z_UPPER; out = [first or _nose[:1] + [(pillars[0] - GAP, z0), (pillars[0] - GAP, z1)] + _nose[:0:-1]]
    out += [box(a + GAP, b - GAP, z0, z1) for a, b in zip(pillars, pillars[1:])]
    return out + [last or [(pillars[-1] + GAP, z0)] + _tail + [(pillars[-1] + GAP, z1)]]


def _run(edges):
    return [box(a + (GAP if i else 0), b - (GAP if i < len(edges) - 2 else 0), *Z_LOWER) for i, (a, b) in enumerate(zip(edges, edges[1:]))]


_WHOLE = _nose[:1] + _tail + _nose[:0:-1]
OFF_PILLARS = [1.765, 3.200, 4.605, 6.050, 7.290, 8.752, 10.072]
NEAR_PILLARS = {'near': [1.860, 2.950, 4.145, 5.640, 6.950, 8.460, 9.900],            # off 九巴 UC3778, which has the plain offside: read to 10 cm
                'near_kmb': [1.860, 3.350, 4.145, 5.640, 6.950, 8.460, 9.900]}        # 九巴 T9202, with the slanted stairs
NEAR_DOORS = [bay(0.420, 1.735), bay(4.280, 5.510)]
DOOR_HOODS = [(0.40, 1.80), (4.18, 5.61)]
EXIT = dict(d=(10.090, 10.900), foot=0.780)         # offside, behind the tag axle: the emergency door
CAB = dict(d=(0.410, 1.510), upright=0.975, bar=1.600)


# 九巴's stairs: a slant through both decks, its lines leaning forward as they rise. SLANT_A is the back of the glass, SLANT_C its front, SLANT_E the
# back of the cab's glass, SLANT_B the front of the upper deck's rear run
def _lean(d, z, k):
    return lambda h: round(d + (z - h) * k, 3)


SLANT_A, SLANT_B, SLANT_C, SLANT_E = _lean(3.260, 3.210, .85), _lean(4.000, 3.275, .80), _lean(1.900, 3.200, .92), _lean(2.120, 2.250, .79)
KMB_PILLARS = [5.545, 6.480, 7.470, 8.815, 10.095]
_a, _b, _c, _e = SLANT_A, SLANT_B, SLANT_C, SLANT_E
_u0, _u1 = Z_UPPER
_l0, _l1 = Z_LOWER
_quarter = [_nose[0], (1.715 - GAP, _u0), (1.715 - GAP, _u1)] + _nose[:0:-1]
_quarter2 = [(1.715 + GAP, _u0), (_a(_u0), _u0), (_a(4.10), 4.10), (_a(4.10) - .06, _u1), (1.715 + GAP, _u1)]
_stair = [(_c(_l1 + .02), _l1 + .02), (_a(_l1 + .10) + .02, _l1 + .02), (_a(_l1 + .10), _l1 + .10), (_a(3.255), 3.255), (_c(3.200) + .02, 3.255), (_c(3.200), 3.200)]
_rear_run = [(_b(_u0) + .09, _u0), (4.300 - GAP, _u0), (4.300 - GAP, _u1), (_b(_u1), _u1), (_b(3.330), 3.330)]
_low_front = [(_c(_l0 + .06) + .08, _l0), (KMB_PILLARS[0] - GAP, _l0), (KMB_PILLARS[0] - GAP, _l1), (_c(_l1), _l1), (_c(_l0 + .06), _l0 + .06)]
_cab = [(CAB['d'][0], _l0), (_e(_l0), _l0), (_e(2.250), 2.250), (_e(2.250) - .06, _l1), (CAB['d'][0], _l1)]
_ex0, _ex1 = EXIT['d']


def _kmb_uppers():
    ps = [4.300] + KMB_PILLARS
    return [_quarter, _quarter2, _rear_run] + _upper(ps)[1:]


# body: (bands, panes, what is black behind the glass) for each side. 'plain' is 新巴's, 城巴's and 嶼巴's offside; 'kmb' 九巴's
SIDES = {
    **{k: dict(bands=[_WHOLE, box(1.860, 4.145, *Z_LOWER), box(5.640, 10.860, *Z_LOWER)],
               panes=_upper(ps) + _run(ps[:3]) + _run([*ps[3:], 10.860]), blank=[]) for k, ps in NEAR_PILLARS.items()},
    'plain': dict(bands=[_WHOLE, box(CAB['d'][0], 10.075, *Z_LOWER), box(_ex0, _ex1, *Z_LOWER)],
                  panes=_upper(OFF_PILLARS) + [box(CAB['d'][0] + .03, CAB['d'][1], *Z_LOWER)] + _run([4.617, 6.050, 7.290, 8.752, 10.060]) + [box(_ex0 + .035, _ex1 - .035, _l0 + .02, _l1 - .035)],
                  blank=[1.790, 3.200, 4.605]),
    'kmb': dict(bands=[_quarter[:1] + [(_a(_u0), _u0), (_a(4.10), 4.10), (_a(4.10) - .06, _u1)] + _nose[:0:-1], _stair, [_rear_run[0]] + _tail + _rear_run[3:],
                       _low_front[:1] + [(10.080, _l0), (10.080, _l1)] + _low_front[3:], _cab, box(_ex0, _ex1, EXIT['foot'], _l1)],
                panes=_kmb_uppers() + [_stair, _low_front] + _run([KMB_PILLARS[0] + GAP, *KMB_PILLARS[1:4], 10.070]) + [box(CAB['d'][0] + .03, 1.320, *Z_LOWER), box(_ex0 + .035, _ex1 - .035, _l0 + .02, _l1 - .035)],
                blank=[]),
}
KMB_STRIP = 0.13                                    # the silver strip ahead of the stairs' glass, for the livery

# joints between the panels: (side: 1 near, -1 off, 0 both; d; z0; z1), then (side; z; d0; d1)
CORNER_JOINT = 0.400
SEAMS_V = [(0, CORNER_JOINT, 0.31, 3.24), (-1, 1.790, 0.25, 1.300), (-1, 5.350, 0.25, 1.300), (-1, 6.870, 0.25, 1.300), (-1, 8.660, 0.25, 1.300), (0, 10.080, 0.25, 0.780), (0, 10.900, 0.26, 2.320), (0, 11.715, 0.36, 1.630),
           (1, 1.800, 0.25, 2.33), (1, 4.180, 0.25, 2.33), (1, 5.610, 0.25, 2.33), (1, 6.950, 0.25, 1.300), (1, 8.660, 0.25, 1.300)]
NEAR_SEAM = {'near': 2.950, 'near_kmb': 3.350}       # under the front lower window's joint
SEAMS_H = [(0, 3.235, 0.41, 11.60), (0, 1.630, 10.970, 11.76), (0, 0.780, 10.080, 10.900), (0, 2.340, 0.41, 11.05)]
SLOTS = [(1, 5.920, 6.940, 0.660), (1, 10.060, 10.810, 0.780)]             # the flaps' finger slots
HIGH_GRILLE = dict(d=(11.120, 11.460), z=(1.880, 2.875), door=(11.065, 11.565, 1.840, 2.920), blades=7)
LOW_GRILLE = {1: [(11.025, 0.810), (11.630, 0.810), (11.630, 1.510), (11.025, 1.510)], -1: [(11.045, 0.465), (11.630, 0.465), (11.630, 1.440), (11.090, 1.440), (11.045, 1.170)]}
LATCHES = [(-1, 11.62, 1.59), (-1, 11.62, 0.37), (-1, 10.79, 0.67), (-1, 10.79, 0.38), (1, 11.64, 0.35), (1, 10.08, 0.27), (1, 10.73, 0.27), (1, 5.99, 0.29), (1, 6.86, 0.29), (1, 11.62, 1.59)]
SIDE_LOCK = (11.49, 1.735)
FUEL_FLAP = dict(d=(6.745, 7.050), z=(0.500, 0.775))
LIFT_MARK = dict(d=(8.565, 8.715), z=(0.300, 0.510))
CAB_HATCH = dict(d=(2.370, 2.700), z=(1.330, 1.755))    # in the black glass behind the cab
SIDE_INDICATOR = {-1: [(1.920, 1.200)], 1: [(1.965, 1.220)]}
NEAR_INDICATOR = {'near': (3.750, 1.080), 'near_kmb': (3.450, 1.080)}
DOOR_CALLS = [(1.965, 1.080), (1.965, 0.950)]
OFF_LOCK = (1.470, 1.180)

# ── the front: outlines (y, z) of one half, from the middle foot round to the middle head ────────────────────────────────────────────────
FRONT_BLACK = [(0.0, 0.930), (0.300, 0.940), (0.600, 0.975), (0.850, 1.060), (1.010, 1.140), (1.240, 1.275), (1.250, 1.460), (1.250, 2.500), (1.232, 2.640), (1.200, 2.740), (1.140, 2.870), (1.090, 2.975), (1.066, 3.100),
               (1.056, 3.360), (1.050, 3.870), (1.048, 4.120), (1.030, 4.230), (0.960, 4.300), (0.860, 4.340), (0.0, 4.360)]
SCREEN = [(0.0, 1.055), (0.300, 1.060), (0.560, 1.085), (0.780, 1.145), (1.000, 1.225), (1.195, 1.335), (1.215, 1.380), (1.215, 2.270), (1.180, 2.310), (0.0, 2.320)]
UPPER_SCREEN = [(0.0, 3.245), (1.010, 3.250), (1.022, 3.270), (1.012, 3.800), (0.985, 4.020), (0.940, 4.100), (0.720, 4.145), (0.400, 4.170), (0.0, 4.180)]
UPPER_RAIL = 3.560
FRONT_LINES = [3.155, 2.420]                        # the joints in the black: under the upper screen, over the windscreen
FRONT_DOME = 4.215
DEST = (-0.930, 0.930, 2.560, 2.950)
LAMP_POD = [(1.010, 1.135), (0.855, 0.650), (0.940, 0.680), (1.030, 0.735), (1.140, 0.870), (1.205, 1.080), (1.236, 1.268)]
LAMPS = [(1.108, 1.105), (1.066, 0.950), (1.000, 0.795)]          # dipped, main, fog: round, one under the other
LAMP_R = 0.052
HOOD_LINE = [(0.980, 1.015), (0.740, 0.945), (0.470, 0.900), (0.0, 0.876)]
FRONT_BOLT = (0.852, 0.900)
FRONT_RIDGE = [(0.855, 0.680), (0.490, 0.600), (0.0, 0.580)]      # the lip where the nose meets the bumper
FRONT_SEAM = [(0.855, 0.655), (0.790, 0.480), (0.765, 0.330)]
CORNER_SEAM_Z = 0.830
PLATE_WELL = [(0.0, 0.310), (0.905, 0.318), (0.715, 0.462), (0.660, 0.482), (0.300, 0.492), (0.0, 0.494)]
PLATE = (-0.260, 0.260, 0.368, 0.476)
WIPERS = [((-0.950, 2.395), (-0.250, 2.330)), ((-0.110, 2.395), (0.620, 2.330))]        # parked flat along the screen's head
MIRRORS = {1: dict(root=(0.510, 2.620), head=(-0.270, 1.460, 2.170)), -1: dict(root=(0.600, 2.620), head=(0.580, -1.400, 2.105))}
MIRROR = dict(w=0.085, h=0.165)
ROOF_PODS = [(1.680, 2.560, 4.510), (2.480, 2.920, 4.475)]       # d, d, top: the hatch's fairing and the lower one behind it
ROOF_POD_Y = (-0.880, -0.080)

# ── the back ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
REAR_BLACK = [(0.0, 3.110), (0.400, 3.115), (0.660, 3.128), (0.900, 3.165), (1.113, 3.200), (1.100, 3.420), (1.077, 3.700), (1.044, 4.010), (1.012, 4.170), (0.940, 4.290), (0.800, 4.348), (0.0, 4.364)]
REAR_DOME = 4.045
REAR_WINDOW = dict(y=0.770, z=(3.560, 3.950), corner=0.04)
REAR_NUMBER = dict(y=0.570, z=(3.215, 3.480))       # the display under the window (九巴, 城巴)
UPPER_LIGHTS = dict(y=(0.855, 1.050), z=3.065, r=0.062)
REAR_CAMERA = (0.0, 3.040)
REAR_SEAM = 2.975
REAR_HANDLE = (0.0, 2.505)
REAR_BOLTS = [(1.070, 2.515), (0.0, 2.455), (1.100, 2.270)]
GRILLE = [(0.0, 1.210), (0.790, 1.210), (1.040, 1.750), (1.095, 1.930), (1.115, 2.080), (1.118, 2.435), (0.0, 2.435)]
GRILLE_PLAIN = (1.690, 1.860)                       # the smooth strip between its two sets of slats
GRILLE_HINGES = dict(y=(-0.820, 0.0, 0.820), z=(1.742, 1.820))
REAR_CORNER_SEAM = [(1.050, 1.760), (1.140, 1.630)]
TAIL_POD = [(0.935, 0.625), (1.050, 0.690), (1.180, 0.785), (1.234, 0.940), (1.240, 1.110), (1.234, 1.390), (1.140, 1.620), (1.045, 1.370), (1.050, 0.930)]
TAIL_LAMPS = [(1.137, 1.335, 'amber'), (1.137, 1.145, 'tail'), (1.140, 0.955, 'head_lens')]
TAIL_R = 0.064
REAR_REFLECTOR = (1.040, 0.795, 0.036)
REAR_LIP = [(0.935, 0.690), (0.470, 0.652), (0.0, 0.636)]
REAR_CATCH = (0.0, 0.692)
REAR_BUMPER_SEAM = [(0.935, 0.628), (0.800, 0.375)]
REAR_PLATE_WELL = [(0.0, 0.325), (0.900, 0.335), (0.715, 0.470), (0.640, 0.486), (0.300, 0.496), (0.0, 0.497)]
REAR_PLATE = (-0.260, 0.260, 0.360, 0.474)

# ── the ends' shape: z -> d on the centre line (the bumper foremost, the windscreen upright, the upper deck leaning back into the dome) ───────
FRONT_PROFILE = [(0.0, 0.045), (0.300, 0.030), (0.460, 0.004), (0.600, 0.0), (0.720, 0.0), (0.850, 0.006), (1.030, 0.020), (1.200, 0.042), (1.400, 0.062), (1.620, 0.080), (2.070, 0.102), (2.370, 0.113), (2.640, 0.115),
                 (2.820, 0.123), (3.000, 0.138), (3.240, 0.168), (3.430, 0.203), (3.650, 0.247), (3.880, 0.303), (4.100, 0.375), (4.200, 0.425), (4.260, 0.476), (4.320, 0.540), (4.360, 0.610), (4.385, 0.700), (HEIGHT, 0.860)]
REAR_PROFILE = [(0.0, 11.990), (0.400, 12.0), (2.100, 12.0), (2.570, 11.995), (3.060, 11.988), (3.550, 11.972), (3.870, 11.942), (4.080, 11.905), (4.170, 11.870), (4.250, 11.815), (4.310, 11.750), (4.350, 11.680),
                (4.380, 11.585), (HEIGHT, 11.420)]
FRONT_BOW, REAR_BOW = 0.165, 0.045                  # how far the ends' sides stand behind their middles
FRONT_ROUNDS = [(2.50, 0.120), (3.10, 0.140)]       # the plan corners' radius by height: the front's
REAR_ROUNDS = [(1.50, 0.160), (2.00, 0.360)]        # and the back's: wide over the engine, tight below it, the shoulder between them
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
    """the roof's height across: a low crown, then a round corner down to the windows' head"""
    y = abs(y); y0 = side_half_width(Z_CANTRAIL); yt = y0 - ROOF_CORNER_Y
    if y <= yt:
        return HEIGHT - ROOF_CROWN * (y / yt) ** 2
    return Z_CANTRAIL + ROOF_CORNER_Z * math.sqrt(max(0.0, 1 - ((y - yt) / ROOF_CORNER_Y) ** 2))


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


def _corner(e, y, hw, r):
    """a square plan corner's point (e in from the end, y across) onto a round one of radius r"""
    b, a = (r - e) / r, (abs(y) - (hw - r)) / r
    if a <= 0 or b <= 0:
        return e, y
    a1, b1 = min(1.0, a), min(1.0, b)
    a2, b2 = a1 * math.sqrt(1 - b1 * b1 / 2) + (a - a1), b1 * math.sqrt(1 - a1 * a1 / 2) + (b - b1)
    return r - r * b2, math.copysign(hw - r + r * a2, y)


def flat_y(y, z, front=True):
    """where on the plain box's end a point must lie to come out at y once its corner is rounded"""
    hw, r = side_half_width(z), interp(FRONT_ROUNDS if front else REAR_ROUNDS, z); a = (abs(y) - (hw - r)) / r
    return y if a <= 0 else math.copysign(min(hw - r + r * a / math.sqrt(0.5), hw - 0.004), y)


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
        e, y = _corner(d, y, side_half_width(z), rf); x = FRONT_X - e
    elif REAR_D - d < rr:
        e, y = _corner(REAR_D - d, y, side_half_width(z), rr); x = REAR_X + e
    if z > Z_UNDER and y != y0:      # a plan corner moved it in: up to the roof there
        z = Z_UNDER + (z - Z_UNDER) * (_roof_over(y, z) - Z_UNDER) / (_roof_over(y0, z) - Z_UNDER)
    if d < END_FADE['front']:
        x -= off * min(1.0, (END_FADE['front'] - d) / END_FADE['front'])
    elif d > END_FADE['rear']:
        x -= off * min(1.0, (d - END_FADE['rear']) / (REAR_D - END_FADE['rear']))
    return x, y, z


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


LIVERIES = {'grey': dict(body=(0.36, 0.36, 0.36), off='plain'), 'greykmb': dict(body=(0.36, 0.36, 0.36), off='kmb')}
BUSES = {}
