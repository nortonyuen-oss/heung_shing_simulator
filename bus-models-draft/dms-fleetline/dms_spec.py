"""Daimler Fleetline CRL6, London Transport DMS (Park Royal / MCW body): the 「倫敦寶」 China Motor Bus bought second-hand and
ran as its XF class. Rear-engined, two axles, a four-leaf front door ahead of the front axle and a four-leaf centre exit.

Every size is read off the four-view drawing Norton sent on 2026-12-25 (a London one, not kept here), 48.9 px a metre along the bus
from its published 9.40 m; the drawing stands 2.5% too tall for the published 4.38 m, so its heights are scaled by that. A pixel
is 2 cm: that is the accuracy to expect. What China Motor Bus changed - the destination boxes, the headlamps at the corners,
the engine box without its side shrouds, the sliding windows - is read off the photographs of XF135, XF39, XF34 and of a model
of XF187. `d` is a distance back from the front. Units: metres.
Axes: X along the bus, front at +X; Y across, the nearside (kerb side, the doors) at +Y; Z up from the road.
"""
import math

LENGTH = 9.40
WIDTH = 2.50
HEIGHT = 4.38


def X(d):
    """distance back from the front to the model's X"""
    return LENGTH / 2 - d


def bay(d0, d1):
    return (X(d1), X(d0))


FRONT_X = X(0.0)             # the plain box's front, before the profile below shapes it
REAR_D = 9.385               # the upper deck's back, and the engine box's
REAR_X = LOWER_REAR_X = X(REAR_D)
FRONT_AXLE_X = X(2.235)
WHEELBASE = 4.953
REAR_AXLE_X = FRONT_AXLE_X - WHEELBASE

WHEEL_RADIUS = 0.51
TYRE_WIDTH = 0.28
ARCH_RADIUS = 0.565

BODY_BOTTOM = 0.345
ROOF_CORNER = 0.09
ROOF_CROWN = 0.065
FRONT_ROUND = 0.11
REAR_ROUND = 0.20            # the upper deck's; the engine box's is COWL['round']

Z_LOWER_SILL = 1.505
Z_LOWER_HEAD = 2.235
Z_DOOR_HEAD = 2.310
Z_LIVERY = 2.570             # blue below, cream above, a black line between
Z_WAIST = 3.238              # the black line under the upper windows
Z_UPPER_SILL = 3.265
Z_UPPER_HEAD = 3.995
Z_CANTRAIL = HEIGHT - ROOF_CROWN - ROOF_CORNER   # 4.225
# upright to the waist, then leaning in 12 cm to the roof
SIDE_PROFILE = [(0.0, WIDTH / 2), (2.90, WIDTH / 2), (Z_WAIST, 1.232), (4.225, 1.117), (5.0, 1.117)]

# windows, over their black rubber: outlines as finished, (d front, d back) or four corners where an edge leans
UPPER_BAYS = [bay(2.020, 3.565), bay(3.650, 5.220), bay(5.295, 6.830), bay(6.900, 8.455)]
UPPER_FIRST = dict(d0_sill=0.345, d0_head=0.398, d1=1.930)
UPPER_LAST = dict(d0=8.540, d1_sill=9.090, d1_head=9.045)
NEAR_DOORS = [bay(0.215, 1.530), bay(3.790, 5.020)]
DOOR_LIGHTS = [[(0.310, 0.520), (0.560, 0.775), (0.965, 1.175), (1.215, 1.430)], [(3.830, 4.045), (4.090, 4.300), (4.500, 4.715), (4.755, 4.970)]]
DOOR_LIGHT_Z = (0.645, 2.225)
DOOR_FOOT = 0.440
NEAR_LOWER = [bay(2.020, 3.565), bay(5.295, 6.830), bay(6.910, 8.450)]
OFF_CAB = dict(d0_sill=0.335, d0_head=0.380, d1=1.370, z=(1.515, 2.360), bar=1.755, upright=0.850)
OFF_LOWER = [bay(2.030, 3.575), bay(5.295, 6.835), bay(6.975, 7.745), bay(7.900, 8.485)]
WINDOW_CORNER = 0.105
GASKET = 0.034
STAIRS = (3.70, 5.20)        # d: on the offside, behind the windowless panel

# the joints between the panels: (side: 1 near, -1 off, 0 both, d, z0, z1), then (side, z, d0, d1)
SEAMS_V = [(0, 0.270, 2.60, 3.22), (0, 0.820, 4.045, 4.23), (0, 1.970, 2.27, 3.22), (0, 3.610, 2.27, 3.22), (0, 5.258, 2.27, 3.22), (0, 6.865, 2.27, 3.22),
           (0, 8.472, 2.27, 3.22), (0, 9.145, 2.27, 3.22), (0, 7.720, 2.27, 2.56)]
SEAMS_V += [(0, d, 4.045, 4.23) for d in (1.970, 3.610, 5.258, 6.865, 8.472)]
SEAMS_V += [(1, d, 0.345, 2.27) for d in (1.555, 1.970, 3.590, 3.760, 5.070, 5.258, 6.865, 8.480)]
SEAMS_V += [(-1, d, 0.345, 2.27) for d in (1.950, 3.610, 5.262, 6.870, 7.820, 8.565)] + [(-1, 1.300, 0.345, 1.465)]
SEAMS_H = [(0, 4.045, 0.33, 9.10), (0, 2.270, 1.56, 8.80), (0, 1.465, 1.56, 8.80), (-1, 1.465, 0.22, 1.56), (0, 0.715, 1.56, 8.57), (-1, 0.715, 0.20, 1.56), (-1, 0.920, 7.82, 8.565)]
HATCHES = [(1, 1.620, 1.860, 1.180, 1.380), (1, 5.380, 5.620, 0.745, 0.935), (-1, 1.345, 1.575, 0.750, 0.960)]
FUEL_RECESS = dict(d=(3.985, 4.160), z=(0.690, 0.935))           # the dark slot in the offside
SIDE_NUMBER = dict(d=(2.060, 2.400), z=(2.315, 2.505))           # the route number on the nearside
SIDE_BLANK = dict(d=(2.560, 3.440), z=(2.320, 2.500))            # the raised panel behind it
VENTS = [(1, 1.800, 2.410), (1, 5.830, 2.410), (-1, 3.000, 2.410), (-1, 8.420, 2.410)]
SLATS = dict(d=(7.030, 7.200), z=(2.350, 2.470))                 # the three slanting ones; 7.80-7.90 on the nearside
SIDE_LAMP = dict(d=0.175, z=(2.385, 2.555))                      # the amber one by the front corner

# the front (heights and curve off the drawing's sides; the CMB fittings off XF135)
SCREEN = dict(foot=1.165, head=1.050, z=(1.355, 2.325), corner=0.145, mullion=0.038)
UPPER_SCREEN = dict(foot=1.110, head=1.030, z=(3.265, 3.995), corner=0.125, bar=3.815, mullion=0.036)
BOXES = [(-0.410, 0.180, 2.770, 3.080), (0.265, 0.550, 2.780, 3.070)]        # the place, the number
BOX_PANEL = (-0.460, 0.660, 2.720, 3.135)
HEADLIGHTS = dict(y=0.945, z=0.860, r=0.095)
SIDELIGHTS = dict(y=1.075, z=1.200, r=0.038)
FRONT_JOINTS = dict(z=(0.715, 1.335), y=0.770, upper_y=0.600)
STEP_RECESS = [(-0.420, 1.170), (0.410, 1.170), (0.345, 1.035), (-0.355, 1.035)]     # the pressed hollow under the screen
PLATE = (-0.235, 0.255, 0.820, 0.930)

# the back
WALL_D = 8.82                # the lower deck's back wall, under the upper deck's overhang
WALL_X = X(WALL_D)
OVERHANG_Z = 2.275
COWL = dict(top=1.700, slope=0.140, round=0.090, edge=0.090, seam=[(8.800, 1.620), (8.790, 1.560), (8.600, 1.050), (8.585, 0.360)])
REAR_PANEL = dict(foot=0.850, head=0.790, z=(3.262, 4.050), corner=0.100, proud=0.022)      # the emergency exit
REAR_UPPER_WINDOW = dict(y=0.615, z=(3.500, 3.925))
REAR_NUMBER = dict(y=(-0.150, 0.150), z=(2.755, 3.105))
REAR_PLATE = dict(y=0.350, z=(2.375, 2.515))
REAR_JOINT_Y = 0.595
REAR_LOWER_WINDOW = dict(y=0.715, z=(1.785, 2.215))
ENGINE_COVER = dict(y=0.945, z=(0.645, 1.560), panel=(0.655, 0.860, 1.460))
TAIL_LIGHTS = dict(y=1.075, z=(1.330, 1.165, 1.005, 0.850, 0.700), r=0.036)
GRILLE = [(9.275, 0.890), (8.875, 0.890), (8.895, 1.435), (9.275, 1.435)]      # the radiator's, offside (d, z), as on XF34
LOUVRE_DOOR = dict(d=(8.655, 9.290), z=(0.470, 1.240), rows=((0.965, 1.170), (0.665, 0.885)), slats=((8.735, 8.965), (9.015, 9.245)))
REAR_BAR = dict(d=(9.330, 9.400), z=(0.350, 0.495))      # the black channel
RIBS = [(0.355, 0.450), (0.485, 0.580)]                  # the engine box's two ribs, from d 8.66 back

# ── the ends' profiles, off the side views: z -> d of the body's outline ────────────────────────────────────────────
FRONT_PROFILE = [(0.0, 0.030), (0.345, 0.030), (0.42, 0.012), (0.72, 0.0), (1.34, 0.010), (1.60, 0.031), (1.79, 0.051), (1.95, 0.072), (2.09, 0.100),
                 (2.24, 0.122), (2.345, 0.133), (2.385, 0.120), (2.400, 0.022), (2.640, 0.031), (2.900, 0.051), (3.200, 0.072), (3.340, 0.092), (3.540, 0.112),
                 (3.750, 0.133), (4.080, 0.156), (4.180, 0.168), (4.290, 0.180), (4.320, 0.196), (4.345, 0.222), (4.365, 0.255), (4.380, 0.300)]
REAR_PROFILE = [(0.0, 9.385), (3.24, 9.385), (3.30, 9.375), (4.00, 9.330), (4.26, 9.307), (4.31, 9.292), (4.34, 9.270), (4.365, 9.235), (4.380, 9.190)]
END_FADE = dict(front=0.50, rear=8.95)       # d: the shaping stops here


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
    """the height as the ends' profiles count it: near the top it follows the roof's curve across"""
    if z <= 3.95:
        return z
    top = _roof_over(y, z)
    return z + (HEIGHT - top) * _smooth((z - 3.95) / (top - 3.95))


def _roof_over(y, z):
    """the roof's height over a point of the walls or of the roof itself"""
    w = side_half_width(Z_CANTRAIL)
    return roof_z(min(abs(y) * w / side_half_width(z), w))


def _corner(e, y, hw, r):
    """the plan corners: a square corner's point (e in from the end, y across) onto a round one of radius r"""
    b, a = (r - e) / r, (abs(y) - (hw - r)) / r
    if a <= 0 or b <= 0:
        return e, y
    a1, b1 = min(1.0, a), min(1.0, b)
    a2, b2 = a1 * math.sqrt(1 - b1 * b1 / 2) + (a - a1), b1 * math.sqrt(1 - a1 * a1 / 2) + (b - b1)
    return r - r * b2, math.copysign(hw - r + r * a2, y)


def shape(x, y, z):
    """the plain box's point -> the bus's: the plan corners rounded, the ends pushed to their profiles"""
    zz, y0 = under_roof(y, z), y
    d = LENGTH / 2 - x
    if d < FRONT_ROUND:
        e, y = _corner(d, y, side_half_width(z), FRONT_ROUND)
        x = FRONT_X - e
    elif REAR_D - d < REAR_ROUND:
        e, y = _corner(REAR_D - d, y, side_half_width(z), REAR_ROUND if z > 2.2 else COWL['round'])
        x = REAR_X + e
    if z > 3.95 and y != y0:      # a plan corner moved it in: up to the roof there
        z = 3.95 + (z - 3.95) * (_roof_over(y, z) - 3.95) / (_roof_over(y0, z) - 3.95)
    if d < END_FADE['front']:
        x -= interp(FRONT_PROFILE, zz) * min(1.0, (END_FADE['front'] - d) / END_FADE['front'])
    elif d > END_FADE['rear']:
        x -= (interp(REAR_PROFILE, zz) - REAR_D) * min(1.0, (d - END_FADE['rear']) / (REAR_D - END_FADE['rear']))
    return x, y, z


def unshape(d, z):
    """a side point's place on the plain box, from its place on the finished bus: for edges near the ends, which shape() moves"""
    f, r = END_FADE['front'], END_FADE['rear']
    if d < f:
        off = interp(FRONT_PROFILE, z)
        return (d - off) / (1 - off / f)
    if d > r:
        k = (interp(REAR_PROFILE, z) - REAR_D) / (REAR_D - r)
        return (d + k * r) / (1 + k)
    return d


def cowl_drop(d, z):
    """the engine box's top slopes down to the back"""
    return -COWL['slope'] * max(0.0, d - WALL_D) * _smooth((z - 1.0) / 0.5)


# Colours are linear: the Victory's China Motor Bus colours (Norton passed them, 2026-12-26)
LIVERIES = {
    'grey': dict(body=(0.50, 0.50, 0.50)),
    'cmb': dict(body=(0.014, 0.145, 0.42), roof=(0.74, 0.605, 0.36), rim=(0.014, 0.145, 0.42), door=(0.014, 0.145, 0.42), seat=(0.22, 0.42, 0.47),
                mirror=(0.014, 0.145, 0.42), z_roof=Z_LIVERY, lines=(Z_LIVERY, Z_WAIST), blind=(38, 38, 40)),
    # 九巴 (its 2D class), off the four-view of a KMB Fleetline Norton sent on 2026-12-26 - another body, so the levels are this one's:
    # red up to the lower windows' heads (`step`: up to the brow round the front), cream above; plain doors; green inside
    'kmb': dict(body=(0.33, 0.003, 0.006), roof=(0.76, 0.595, 0.33), rim=(0.30, 0.004, 0.007), seat=(0.012, 0.19, 0.045), lining=(0.30, 0.62, 0.36),
                mirror=(0.70, 0.70, 0.66), step=dict(side=2.270, front=2.392, d=0.30), blind=(12, 12, 12),
                boxes=[(-0.600, 0.150, 2.745, 3.035), (0.205, 0.600, 2.745, 3.035)], box_panel=(-0.645, 0.645, 2.705, 3.075)),
}
BUSES = dict(cmb=dict(en='NORTH POINT', zh='北 角', number='85', fleet='XF135', plate='CW 6919'),      # as photographed
             kmb=dict(en='STAR FERRY', zh='尖沙咀碼頭', number='1', fleet='2D8', plate=''))       # the class's first number; no photograph of its plate
INK = dict(red=(158, 14, 20), green=(24, 104, 62), cream=(246, 232, 176), black=(18, 18, 20), blind=(240, 240, 232), white=(236, 238, 236))
