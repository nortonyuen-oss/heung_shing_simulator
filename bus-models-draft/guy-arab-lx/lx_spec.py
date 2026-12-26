"""Guy Arab V, China Motor Bus LX class (佳牌), Alexander CB body: front-engined (beside the driver, a half cab), two axles,
a narrow front door behind the front axle and a four-leaf centre exit. The body is the Leyland Victory II's own kind
(../leyland-victory2): the brow like a cap's peak, the tail swept out like a small wing, round-cornered windows in rubber.

Every size is read off the four-view drawing Norton sent on 2026-12-26 (LX332; Adrian Cains after Lee Wells, November 2012, not
kept here), at one scale both ways: 66.3 px a metre, from the 9.14 m (30 ft) over the bumpers. A pixel is 1.5 cm: that is
the accuracy to expect. Its two side views agree to a pixel; its end views stand 3 px taller than its sides, so the
height is set between them. `d` is a distance back from the front bumper. Units: metres.
Axes: X along the bus, front at +X; Y across, the nearside (kerb side, the doors) at +Y; Z up from the road.

The front: the bonnet runs right across, 10 cm ahead of what stands on it; over it the offside is the driver's glazed cab, the
nearside the radiator's open bay (Norton: 係吉㗎), without glass in front or at the side, back to the saloon's own window.
"""
import math

LENGTH = 9.14                # over the bumpers
WIDTH = 2.40                 # as drawn; the sides stand upright to the roof
HEIGHT = 4.365


def X(d):
    """distance back from the front bumper to the model's X"""
    return LENGTH / 2 - d


def bay(d0, d1):
    return (X(d1), X(d0))


FRONT_X = X(0.02)            # the body's front, before the profile below shapes it
REAR_D = 9.125
REAR_X = LOWER_REAR_X = X(REAR_D)
FRONT_AXLE_X = X(0.873)
WHEELBASE = 5.51
REAR_AXLE_X = FRONT_AXLE_X - WHEELBASE

WHEEL_RADIUS = 0.478
TYRE_WIDTH = 0.27
ARCH_RADIUS = 0.53

BODY_BOTTOM = 0.256
ROOF_CORNER = 0.30
ROOF_CROWN = 0.075
FRONT_ROUND = 0.12
REAR_ROUND = 0.15

Z_LOWER_SILL = 1.505
Z_LOWER_HEAD = 2.135
Z_DOOR_HEAD = 2.247
Z_LIVERY = 2.571             # blue below, cream above, a black line between
Z_WAIST = 3.275              # the black line under the upper windows
Z_UPPER_SILL = 3.303
Z_UPPER_HEAD = 4.052
Z_CANTRAIL = HEIGHT - ROOF_CROWN - ROOF_CORNER   # 3.99
SIDE_PROFILE = [(0.0, WIDTH / 2), (5.0, WIDTH / 2)]

# windows, over their black rubber frames: outlines as finished, (d front, d back) or four corners where an edge leans
UPPER_BAYS = [bay(1.679, 2.785), bay(2.841, 3.947), bay(4.002, 5.108), bay(5.163, 6.269), bay(6.325, 7.431)]
UPPER_FIRST = dict(d0_sill=0.355, d0_head=0.435, d1=1.624)       # its front edge leans back
WING_WINDOW = dict(d0=7.486, d1_sill=8.552, d1_head=8.713)       # its back edge leans out
NEAR_DOORS = [bay(1.694, 2.298), bay(4.062, 5.038)]
NEAR_LOWER = [bay(2.841, 3.746), bay(5.360, 6.265), bay(6.325, 7.431), bay(7.486, 8.592)]
OFF_CAB = dict(d0_sill=0.268, d0_head=0.335, d1=0.945, z=(1.505, 2.345))     # the driver's side window
DRIVER_DOOR = dict(d=(0.990, 1.584), z=(1.247, 2.358), window=(1.041, 1.543, 1.523, 2.288), step=(0.99, 1.63, 1.232))
OFF_LOWER = [bay(1.679, 2.785), bay(2.841, 3.746), bay(5.365, 6.269), bay(6.325, 7.431), bay(7.517, 8.110), bay(8.200, 8.710)]
EMERGENCY_DOOR = dict(d=(7.466, 8.135), z=(0.855, 2.328))
WINDOW_CORNER = 0.125
GASKET = 0.036
PILLARS = [1.649, 2.810, 3.977, 5.138, 6.297, 7.460, 8.748]      # d of the joints between panels, both decks
JOINTS = [0.568, 1.483, 2.175, Z_WAIST]                          # z of the joints along the side
SIDE_NUMBER = dict(d=(2.896, 3.318), z=(2.232, 2.514))           # the route number box on the nearside
FILLERS = [(2.474, 1.347), (5.279, 1.347)]                       # the round fittings by the doors
FUEL_RECESS = dict(d=(4.816, 5.093), z=(0.275, 0.885))           # the black locker ahead of the offside's middle
FUEL_CAP = dict(d=1.513, z=0.82, r=0.095)                        # a black dome under the driver's door
MARKERS = (2.63, 5.33, 7.65)                                     # the small side lamps, nearside; the offside's
OFF_MARKERS = (3.007, 5.520, 8.235)
STAIRS = (3.80, 5.30)        # d: on the offside, behind the windowless panel

# the front (off the front view)
BONNET_TOP = 1.634
CANOPY = 2.35                # the upper deck's underside over the cab and the bay
CAB = dict(y=(-1.115, -0.115), z=(1.655, 2.335), bar=1.87)       # the driver's windscreen
POST = (-0.143, -0.078)      # the post between the cab and the bay
# The radiator's bay (Norton, 2026-12-26: 係冇窗既水箱黎㗎): open to the front and the nearside, no glass and no bright frame (LX271).
# The narrow window the side view shows there (d 1.347-1.564) is the saloon's front window: its bulkhead slants. The panel
# under it is the bonnet's flank, standing in from the skin.
BAY = dict(y=(-0.070, 1.125), bulkhead=((-0.030, 1.347), (1.038, 1.564)), flank=1.045, side_d=(0.312, 1.584), side_z=(1.307, 2.262), corner=0.09)
CAB_LIGHT = dict(d=(0.46, 1.28), z=(1.735, 2.245))               # the cab's window onto the bay, seen through the opening
SALOON_WINDOW = dict(y=(-0.030, 1.038), z=(1.719, 2.202))        # the saloon's front window, at the back of the bay
UPPER_SCREEN = dict(y=1.119, z=(3.358, 4.087), mullion=0.056)
BOXES = [(-0.596, 0.038, 2.604, 2.886), (0.173, 0.596, 2.604, 2.886)]    # the place, the number
GRILLE = dict(y=0.817, z=(0.764, 1.423))
HEADLIGHTS = dict(y=0.985, z=0.965, r=0.095)
INDICATORS = dict(y=0.960, z=1.287)
FRONT_BUMPER = dict(z=(0.365, 0.715), d=0.226, chamfer=(0.120, 0.110))      # its foot cut back: 12 cm in, 11 cm up
# the back
REAR_UPPER_PANEL = dict(y=0.877, z=(3.315, 3.910), depth=0.02, corner=0.15)
REAR_UPPER_WINDOW = dict(y=0.760, z=(3.379, 3.800), mullions=(0.0,))
REAR_NUMBER = dict(y=(-0.211, 0.211), z=(2.237, 2.519))
REAR_LOWER_WINDOWS = [(-0.760, 0.760)]
REAR_LOWER_MULLIONS = (-0.37, 0.37)
REAR_LOWER_Z = (1.505, 2.135)
REAR_JOINT_Y = 0.785
REAR_PLATE = dict(y=0.294, z=(1.287, 1.448))
TAIL_LIGHTS = dict(y=0.930, z=(0.830, 1.212), w=0.185)
REAR_APRON = dict(z=(0.252, 0.652), d=8.757)      # before the tail's lift: 0.37-0.67 as drawn

# ── the ends' profiles, off the side views: z -> d of the body's outline ────────────────────────────────────────────
FRONT_PROFILE = [(0.0, 0.035), (0.72, 0.030), (1.45, 0.030), (1.50, 0.045), (1.54, 0.060), (1.60, 0.100), (1.634, 0.120), (1.90, 0.136), (2.08, 0.151),
                 (2.35, 0.178), (2.39, 0.182), (2.41, 0.078), (2.44, 0.075), (2.71, 0.090), (2.90, 0.106), (3.17, 0.120), (3.26, 0.136), (3.35, 0.181),
                 (3.44, 0.211), (3.53, 0.226), (3.62, 0.241), (3.80, 0.256), (3.98, 0.271), (4.07, 0.258), (4.16, 0.241), (4.22, 0.226), (4.29, 0.208),
                 (4.325, 0.200), (4.345, 0.215), (4.365, 0.290)]
REAR_PROFILE = [(0.0, 9.125), (2.62, 9.125), (3.17, 9.110), (3.53, 9.095), (3.71, 9.080), (3.80, 9.065), (3.92, 9.035), (3.98, 9.005), (4.04, 8.982),
                (4.09, 8.962), (4.14, 8.972), (4.22, 8.990), (4.29, 9.003), (4.325, 9.000), (4.345, 8.980), (4.365, 8.920)]
END_FADE = dict(front=0.44, rear=8.72)        # d: the shaping stops here
# 帽舌: under the brow the screens lie in a cove, none at the corner posts - so it shows from the front, not from the side
COVE = dict(depth=0.060, z0=3.30, z1=4.13, z2=4.23, y=1.15)
# 尾翼: the side skin's back edge, from the tip down and forward (z -> d); the corner behind it lies in by `inset`
WING_EDGE = [(3.30, 8.755), (3.39, 8.762), (3.60, 8.815), (3.80, 8.872), (4.04, 8.940), (4.16, 8.962), (4.30, 8.985), (4.365, 8.985)]
WING_INSET = 0.05
WING_LINE = 8.925            # the body's cut that is laid along the wing's edge
# the floor line rises behind the back wheels
TAIL_LIFT = dict(d0=6.60, d1=8.75, up=0.116)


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
    """the roof's height across: the crown, then the corners' round"""
    y = abs(y); y0 = side_half_width(Z_CANTRAIL); yt = y0 - ROOF_CORNER
    if y <= yt:
        return HEIGHT - ROOF_CROWN * (y / yt) ** 2
    return Z_CANTRAIL + ROOF_CORNER * math.sqrt(max(0.0, 1 - ((y - yt) / ROOF_CORNER) ** 2))


def _smooth(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def under_roof(y, z):
    """the height as the ends' profiles count it: near the top it follows the roof's curve across, so the brow and the
    tip arch with the roof and turn down at their ends"""
    if z <= 3.55:
        return z
    top = roof_z(min(abs(y) * side_half_width(Z_CANTRAIL) / side_half_width(z), side_half_width(Z_CANTRAIL)))
    return z + (HEIGHT - top) * _smooth((z - 3.55) / (top - 3.55))


def _corner(e, y, hw, r):
    """the plan corners: a square corner's point (e in from the end, y across) onto a round one of radius r"""
    b, a = (r - e) / r, (abs(y) - (hw - r)) / r
    if a <= 0 or b <= 0:
        return e, y
    a1, b1 = min(1.0, a), min(1.0, b)
    a2, b2 = a1 * math.sqrt(1 - b1 * b1 / 2) + (a - a1), b1 * math.sqrt(1 - a1 * a1 / 2) + (b - b1)
    return r - r * b2, math.copysign(hw - r + r * a2, y)


def shape(x, y, z):
    """the plain box's point -> the bus's: the ends pushed to their profiles, the brow, the cove, the wings, the tail"""
    zz = under_roof(y, z)
    y0 = y
    d = LENGTH / 2 - x
    round_off = 1 - 0.85 * _smooth((zz - 3.95) / 0.25) if d > 1 else 1 - 0.40 * _smooth((zz - 3.20) / 0.15) - 0.20 * _smooth((zz - 3.80) / 0.50)      # the brow and the tip keep their edge to the corner
    e = d - 0.02
    if e < FRONT_ROUND:
        e, y = _corner(e, y, side_half_width(z), FRONT_ROUND * round_off)
        x = FRONT_X - e
    elif REAR_D - d < REAR_ROUND:
        e, y = _corner(REAR_D - d, y, side_half_width(z), REAR_ROUND * round_off)
        x = REAR_X + e
    if d < END_FADE['front']:
        w = min(1.0, (END_FADE['front'] - d) / (END_FADE['front'] - 0.02))
        # the brow arches with the roof but never stands ahead of the side view's outline: shallower than the Victory's peak
        a, b = interp(FRONT_PROFILE, zz), interp(FRONT_PROFILE, z) - 0.005
        off = (a + b + math.sqrt((a - b) ** 2 + 0.012 ** 2)) / 2 - 0.02      # the larger, the change between them eased
        c = COVE
        g = (zz - c['z0']) / (c['z1'] - c['z0']) if zz < c['z1'] else 1 - _smooth((zz - c['z1']) / (c['z2'] - c['z1']))
        off += c['depth'] * max(0.0, g) * max(0.0, 1 - (abs(y0) / c['y']) ** 6)
        x -= off * w
    elif d > END_FADE['rear']:
        w = min(1.0, (d - END_FADE['rear']) / (REAR_D - END_FADE['rear']))
        # the tip is the roof's alone: at the corners the skin is already sweeping in to the hollow (side view)
        nd = d + (interp(REAR_PROFILE, z) - REAR_D) * w
        x += d - nd
        hw = side_half_width(z)
        if WING_EDGE[0][0] < z and abs(y) > hw - 0.30:
            behind = _smooth((nd - interp(WING_EDGE, z)) / 0.035)
            y -= math.copysign(WING_INSET * behind * _smooth((z - 3.27) / 0.12) * (1 - _smooth((z - 4.00) / 0.20)) * (1 - (hw - abs(y)) / 0.30), y)
    t = TAIL_LIFT
    if d > t['d0'] and z < 0.75:
        z += t['up'] * min(1.0, (d - t['d0']) / (t['d1'] - t['d0'])) * min(1.0, (0.75 - z) / (0.75 - BODY_BOTTOM))
    return x, y, z


def wing_station(d, z):
    """where the plain box's cut d goes so that the cut at 9.43 lies along the wing's edge: the step follows a line of
    the grid instead of crossing it"""
    a, m, b = END_FADE['rear'], WING_LINE, REAR_D
    if d <= a or d >= b:
        return d
    lo, hi = a, b
    for _ in range(30):
        c = (lo + hi) / 2
        nd = c + (interp(REAR_PROFILE, z) - b) * (c - a) / (b - a)
        lo, hi = (c, hi) if nd < interp(WING_EDGE, z) else (lo, c)
    t = _smooth((z - 2.95) / 0.30) * (1 - _smooth((z - 4.10) / 0.20))
    c = m + (min(lo, b - 0.03) - m) * t
    return a + (d - a) * (c - a) / (m - a) if d <= m else c + (d - m) * (b - c) / (b - m)


def unshape(d, z):
    """a side point's place on the plain box, from its place on the finished bus: for edges near the front, which shape() moves"""
    f = END_FADE['front']
    off = interp(FRONT_PROFILE, z) - 0.02
    return d if d >= f else (d - off * f / (f - 0.02)) / (1 - off / (f - 0.02))


# Colours are linear: the Victory's China Motor Bus colours (Norton passed them, 2026-12-26)
LIVERIES = {
    'grey': dict(body=(0.50, 0.50, 0.50)),
    'cmb': dict(body=(0.014, 0.145, 0.42), roof=(0.74, 0.605, 0.36), rim=(0.030, 0.030, 0.033), door=(0.014, 0.145, 0.42), seat=(0.22, 0.42, 0.47),
                z_roof=Z_LIVERY, lines=(Z_LIVERY, Z_WAIST)),
}
BUS = dict(en='STANLEY FORT', zh='赤柱炮台', number='14', fleet='LX300', plate='CK 1486')      # as on the LX300 model photographed
INK = dict(red=(158, 14, 20), black=(18, 18, 20), blind=(240, 240, 232), white=(236, 238, 236))
