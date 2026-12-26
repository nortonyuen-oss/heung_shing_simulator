"""Citybus's 12 m Dennis Dragon (802-880), Duple Metsec body: three axles, the engine across the back, a wide two-leaf front door ahead of the
front axle, a two-leaf centre exit, bonded windows in one dark strip, and a front in the Alexander R-type's manner.

No drawing of it was to be had, so every size comes off photographs of the real buses laid flat: 860 (nearside and front), 802 (offside and
front; back), 869 (offside and back). The cameras and forty-odd shared sizes of the bus were solved together from some 150 points of the four (Norton's
pictures, 2026-12-26), then each face was projected square-on and read. The levels agree to 1-3 cm; expect 2 to 5 cm along the bus.
Its levels, pillars' pitch and arches are the 11 m Condor's (../dennis-condor-da) to within 2 cm: the same body, one 0.85 m bay longer.

The flattened photographs count d from an arbitrary line near the front corners; D() turns that into a distance back from the foremost point,
at the published 12.0 m (which makes the pillars' pitch 1.573 m, the Condor's 1.574). Heights are true as read. Units: metres.
Axes: X along the bus, front at +X; Y across, the nearside (kerb side, the doors) at +Y; Z up from the road.
"""
import math

K = 0.989
D0 = 0.095


def D(d):
    return round((d + D0) * K, 3)


LENGTH = 12.0
WIDTH = 2.50
HEIGHT = 4.41                # the roof's crown, in the back's photographs and both fronts'


def X(d):
    """distance back from the front to the model's X"""
    return LENGTH / 2 - d


def bay(d0, d1):
    """a stretch of the side, from the flattened photographs, as X"""
    return (X(D(d1)), X(D(d0)))


FRONT_X = X(0.0)             # the plain box's front, before the profile below shapes it
REAR_D = LENGTH
REAR_X = X(REAR_D)
AXLES = [X(D(d)) for d in (2.274, 8.019, 9.646)]      # the last drives, on twin tyres
FRONT_AXLE_X, MIDDLE_AXLE_X, DRIVEN_AXLE_X = AXLES

WHEEL_RADIUS = 0.50
TYRE_WIDTH = 0.28
ARCH_RADIUS = 0.585
ARCH_Z = 0.556               # the arches' centres, over the wheels'

BODY_BOTTOM = 0.240
TAIL_RISE = (D(10.25), 0.250, LENGTH, 0.400)        # behind the last axle the skirt's foot climbs
FRONT_RISE = (D(0.15), 0.310, D(1.55), 0.240)        # and ahead of the front one
ROOF_CORNER_Y, ROOF_CORNER_Z = 0.240, 0.265
ROOF_CROWN = 0.080
FRONT_ROUND = 0.13
REAR_ROUND = 0.09

Z_LOWER_SILL, Z_LOWER_HEAD = 1.475, 2.250
Z_LOWER_BAND = (1.470, 2.262)
Z_DOOR_FOOT, Z_DOOR_HEAD = 0.360, 2.300
Z_UPPER_SILL, Z_UPPER_HEAD = 3.250, 4.000
Z_UPPER_BAND = (3.245, 4.010)
Z_CANTRAIL = HEIGHT - ROOF_CROWN - ROOF_CORNER_Z          # 4.075: the gutter
# upright to the upper deck's floor, then leaning in 6 cm to the gutter
SIDE_PROFILE = [(0.0, WIDTH / 2), (2.99, WIDTH / 2), (3.43, 1.227), (3.92, 1.197), (Z_CANTRAIL, 1.190), (5.0, 1.190)]

# side windows: panes bonded edge to edge over dark pillars, a black bar along their foot and their head. The half bay is the 12 m bus's
PILLARS = [1.550, 3.127, 4.710, 5.547, 7.138, 8.722, 10.332]
_G = 0.022                   # half the gap between two panes
UPPER_BAYS = [bay(0.262, PILLARS[0] - _G)] + [bay(a + _G, b - _G) for a, b in zip(PILLARS, PILLARS[1:])] + [bay(PILLARS[-1] + _G, 11.505)]
_LOW = [bay(a, b) for a, b in ((4.80, 5.547 - _G), (5.547 + _G, 7.138 - _G), (7.138 + _G, 8.722 - _G), (8.722 + _G, 10.332 - _G))]
NEAR_LOWER = [bay(1.607, 3.067)] + _LOW + [bay(10.332 + _G, 10.885)]
OFF_LOWER = [bay(1.607, 3.095)] + _LOW
OFF_EXIT = bay(10.415, 10.880)           # the emergency door's window
OFF_CAB = bay(0.255, 1.240)
UPPER_BANDS = [bay(0.250, 11.515)]
NEAR_BANDS = [bay(1.597, 3.077), bay(4.790, 10.895)]
OFF_BANDS = [bay(1.597, 3.105), bay(4.790, 10.340)]
WINDOW_CORNER = 0.012
CAB_CORNER = 0.095
GASKET = 0.012
PANE_DEPTH = 0.012
CAB = dict(z=(1.450, 2.255), bar=1.860, upright=0.740)
# the black bars: (side: 1 near, -1 off, 0 both, z0, z1, d0, d1)
BARS = [(0, 4.000, 4.030, D(0.235), D(11.800)), (0, 3.200, 3.250, D(0.235), D(11.830)),
        (1, 2.255, 2.300, D(1.415), D(3.275)), (1, 2.255, 2.300, D(4.470), D(11.225)), (1, 1.425, 1.478, D(1.375), D(3.270)), (1, 1.425, 1.478, D(4.475), D(11.225)),
        (-1, 2.255, 2.300, D(1.255), D(3.105)), (-1, 2.255, 2.300, D(4.785), D(11.200)), (-1, 1.420, 1.473, D(1.245), D(11.200))]
EMERGENCY = dict(d=(D(10.350), D(10.945)), z=(0.830, 2.330), frame=0.042, hood=(2.450, 2.490))
NEAR_DOORS = [bay(0.262, 1.285), bay(3.345, 4.410)]
DOOR_LEAVES = [[(D(0.285), D(0.695)), (D(0.840), D(1.262))], [(D(3.370), D(3.800)), (D(3.945), D(4.385))]]
DOOR_RAILS = [(D(0.215), D(1.425)), (D(3.290), D(4.530))]                  # the hoods over the doors
DOOR_GRABS = [[((0.33, 1.38), (0.57, 1.05)), ((0.90, 1.22), (1.13, 1.55))], [((3.43, 1.31), (3.65, 1.07)), ((4.00, 1.21), (4.25, 1.45))]]
STAIRS = (D(3.12), D(4.78))              # d: behind the offside's blank panel

# the joints between the panels: (side: 1 near, -1 off, 0 both, d, z0, z1), then (side, z, d0, d1)
SEAMS_V = [(0, D(d), 2.30, 3.20) for d in PILLARS]
SEAMS_V += [(1, D(d), 0.24, 1.425) for d in (1.38, 3.31, 4.44, 5.525, 7.115, 8.735, 10.330)] + [(1, D(10.95), 0.30, 0.82), (1, D(11.24), 0.93, 2.30)]
SEAMS_V += [(-1, D(d), 0.24, 1.420) for d in (1.310, 3.140, 4.745, 5.555, 7.140, 8.735, 10.330)] + [(-1, D(11.180), 0.66, 2.30), (-1, D(3.105), 1.47, 2.30), (-1, D(4.785), 1.47, 2.30)]
SEAMS_H = [(0, 0.922, D(0.16), D(11.93)), (0, 0.575, D(0.16), D(11.86)), (0, 2.330, D(0.24), D(11.20)), (1, 0.820, D(10.95), D(11.10)), (-1, 0.840, D(10.95), D(11.18))]
BEADS = [(2.482, D(0.24), D(11.24), 0.030), (3.038, D(0.24), D(11.84), 0.030), (0.922, D(0.30), D(11.80), 0.014), (0.575, D(0.30), D(11.80), 0.014), (0.520, D(0.30), D(11.80), 0.018)]      # the raised mouldings
HATCHES = [(-1, D(0.985), D(1.270), 0.905, 1.165)]
EQUIPMENT = dict(d=(D(3.708), D(4.000)), z=(0.250, 1.130), hub=(D(3.84), 0.905))      # the dark column in the offside
INTAKE = dict(d=(D(11.265), D(11.810)), z=(1.750, 2.670), lip=(2.735, 2.765))         # the air conditioning's, both sides
SLOT = {1: dict(d=(D(11.865), D(11.955)), z=(2.740, 3.010)), -1: dict(d=(D(11.865), D(11.955)), z=(2.200, 3.010))}
ENGINE_SIDE = dict(d=(D(11.270), D(11.925)), z=(0.660, 1.695), cut=0.12)              # the flap beside the engine, one corner cut off
ENGINE_VENT = dict(d=(D(11.480), D(11.845)), z=(1.110, 1.310))                        # offside
SIDE_INDICATOR = dict(d=D(1.725), z=1.300, w=0.180, h=0.160)
DOOR_BOXES = [(D(1.705), 1.115), (D(4.580), 1.115)]                                   # the grey boxes by the doors
SIDE_NUMBER = dict(d=(D(1.640), D(2.235)), z=(2.445, 2.690), corner=0.060)            # nearside: the route over the window

# the front
SCREEN = dict(half=(1.212, 1.180), z=(1.238, 2.330), peak=2.385, corner=0.165, mullion=0.055)             # half: at the foot, at the head; the head rises to the middle
UPPER_SCREEN = dict(half=(1.140, 1.075), z=(3.290, 4.135), peak=4.195, corner=0.100, mullion=0.045, rails=(3.530, 3.735))
DEST = (-0.750, 0.750, 2.570, 3.130)
DEST_RIM = (-0.775, 0.775, 2.545, 3.155)
SCREEN_RIM = dict(half=(1.246, 1.225), z=(1.205, 2.405), peak=2.432, corner=0.19)       # the moulding round the windscreen
Z_LIP = 2.450
Z_DASH = 1.100
LIP_BOLTS = 2.472
HOOD = dict(y=0.536, z=(0.330, 1.100))
FRONT_VENTS = dict(y=(0.043, 0.450), z=(1.127, 1.193))
GRILLE_TOP = dict(y=0.436, z=[(1.007, 1.048), (0.949, 0.988)])           # two slots in the yellow
GRILLE = dict(y=0.485, z=(0.655, 0.900), rows=3, bar=0.020)              # three in the red
LAMP_PANEL = dict(y=(0.560, 1.225), z=(0.610, 0.905))
HEADLIGHTS = dict(y=(0.665, 0.960), z=(0.690, 0.870))
INDICATORS = dict(y=(1.020, 1.185), z=(0.700, 0.868))
FOG_SLOTS = dict(y=(0.765, 1.030), z=(0.360, 0.500))
PLATE = (-0.258, 0.258, 0.352, 0.458)
Z_BUMPER = 0.583
BUMPER_VENT = (-0.420, 0.100, 0.532, 0.562)            # the slot under the hood, off the middle (810)
FRONT_BEADS = (2.482, 3.038)                          # the sides' two upper mouldings, run round the front
BUMPER = dict(z=(0.320, 0.583))
WIPERS = [((-0.57, 2.425), (-0.27, 1.92)), ((0.55, 2.425), (0.05, 1.86))]

# the back
REAR_UPPER_WINDOW = dict(y=0.800, z=(3.510, 4.012), corner=0.09)
REAR_NUMBER = dict(y=(-0.300, 0.300), z=(3.124, 3.364))
REAR_NUMBER_RIM = dict(y=0.378, z=(3.065, 3.430))
REAR_LEDGES = [3.040, 1.705]
REAR_PLATE = dict(y=0.250, z=(0.755, 0.865))
REAR_PLATE_WELL = dict(y=0.282, z=(0.708, 0.902))
REAR_LOUVRES = dict(y=(0.016, 0.962), z=(1.822, 2.393), slats=24)
REAR_JOINT_Y = 0.997
REAR_PANEL = dict(y=0.985, z=(1.785, 2.425))
ENGINE_DOOR = dict(y=0.785, z=(0.674, 1.686), split=0.950)
ENGINE_BADGE = (-0.075, 0.075, 1.010, 1.090)
TAIL_LIGHTS = dict(y=1.018, w=0.165, z=(0.750, 1.138))
TAIL_HOOD = dict(y=(0.840, 1.235), z=(1.140, 1.190))
TAIL_SHELF = dict(y=(0.880, 1.240), z=(0.690, 0.742))
UPPER_LIGHTS = dict(y=1.098, w=0.150, z=(3.074, 3.465))
REAR_FILLER = dict(y=1.100, z=(1.815, 1.980), w=0.128)       # nearside, under a lip
REAR_SOCKET = dict(y=-1.112, z=1.886, r=0.036)
REAR_CATCH = dict(y=(0.964, 1.060), z=(1.440, 1.600))
REAR_BUMPER = dict(z=(0.398, 0.583), gap=0.636)

# ── the ends' profiles: z -> d of the outline on the centre line. The front's off the middle bars, the grille, the plate and the box in the two
#    front photographs (their shift between the two gives the depth); the back's off 802 and 869, fuller at the roof than the Condor's ──────────────
FRONT_PROFILE = [(0.0, 0.016), (0.575, 0.010), (0.590, 0.0), (1.095, 0.0), (1.110, 0.006), (1.200, 0.022), (1.238, 0.036), (1.800, 0.064), (2.330, 0.092), (2.385, 0.092), (2.405, 0.078),
                 (2.440, 0.026), (2.455, 0.016), (2.600, 0.014), (3.150, 0.024), (3.290, 0.040), (3.700, 0.092), (4.135, 0.150), (4.195, 0.162), (4.270, 0.190), (4.330, 0.232), (4.370, 0.292),
                 (4.393, 0.360), (HEIGHT, 0.480)]
_B = lambda e: round(REAR_D - e, 3)
REAR_PROFILE = [(0.0, REAR_D), (0.590, REAR_D), (0.600, _B(.060)), (1.120, _B(.060)), (1.350, _B(.034)), (1.690, _B(.028)), (1.720, _B(.050)), (3.020, _B(.050)), (3.045, _B(.036)),
                (3.380, _B(.050)), (4.000, _B(.080)), (4.120, _B(.090)), (4.210, _B(.102)), (4.280, _B(.122)), (4.330, _B(.150)), (4.365, _B(.190)), (4.390, _B(.250)), (HEIGHT, _B(.360))]
# the front bows forward: its sides stand this far behind its middle
FRONT_BOW = [(1.10, 0.125), (1.30, 0.110), (2.40, 0.105), (2.60, 0.085), (5.0, 0.080)]
END_FADE = dict(front=0.70, rear=REAR_D - 0.70)      # d: the shaping stops here
Z_UNDER = 3.86                                       # above this the ends' profiles follow the roof's curve across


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
    """the roof's height across: a low crown, then a wide soft corner down to the gutter"""
    y = abs(y); y0 = side_half_width(Z_CANTRAIL); yt = y0 - ROOF_CORNER_Y
    if y <= yt:
        return HEIGHT - ROOF_CROWN * (y / yt) ** 2
    return Z_CANTRAIL + ROOF_CORNER_Z * math.sqrt(max(0.0, 1 - ((y - yt) / ROOF_CORNER_Y) ** 2))


def _smooth(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def _roof_over(y, z):
    """the roof's height over a point of the walls or of the roof itself"""
    w = side_half_width(Z_CANTRAIL)
    return roof_z(min(abs(y) * w / side_half_width(z), w))


def under_roof(y, z):
    """the height as the ends' profiles count it: near the top it follows the roof's curve across"""
    if z <= Z_UNDER:
        return z
    top = _roof_over(y, z)
    return z + (HEIGHT - top) * _smooth((z - Z_UNDER) / (top - Z_UNDER))


def _corner(e, y, hw, r):
    """the plan corners: a square corner's point (e in from the end, y across) onto a round one of radius r"""
    b, a = (r - e) / r, (abs(y) - (hw - r)) / r
    if a <= 0 or b <= 0:
        return e, y
    a1, b1 = min(1.0, a), min(1.0, b)
    a2, b2 = a1 * math.sqrt(1 - b1 * b1 / 2) + (a - a1), b1 * math.sqrt(1 - a1 * a1 / 2) + (b - b1)
    return r - r * b2, math.copysign(hw - r + r * a2, y)


def front_offset(y, z):
    """how far the front's skin stands behind the plain box's: its profile and its bow"""
    return interp(FRONT_PROFILE, under_roof(y, z)) + interp(FRONT_BOW, z) * min(1.0, abs(y) / (WIDTH / 2)) ** 2


def shape(x, y, z):
    """the plain box's point -> the bus's: the plan corners rounded, the ends pushed to their profiles"""
    y0, d = y, LENGTH / 2 - x
    off = front_offset(y, z) if d < END_FADE['front'] else interp(REAR_PROFILE, under_roof(y, z)) - REAR_D if d > END_FADE['rear'] else 0.0
    if d < FRONT_ROUND:
        e, y = _corner(d, y, side_half_width(z), FRONT_ROUND)
        x = FRONT_X - e
    elif REAR_D - d < REAR_ROUND:
        e, y = _corner(REAR_D - d, y, side_half_width(z), REAR_ROUND)
        x = REAR_X + e
    if z > Z_UNDER and y != y0:      # a plan corner moved it in: up to the roof there
        z = Z_UNDER + (z - Z_UNDER) * (_roof_over(y, z) - Z_UNDER) / (_roof_over(y0, z) - Z_UNDER)
    if d < END_FADE['front']:
        x -= off * min(1.0, (END_FADE['front'] - d) / END_FADE['front'])
    elif d > END_FADE['rear']:
        x -= off * min(1.0, (d - END_FADE['rear']) / (REAR_D - END_FADE['rear']))
    return x, y, z


def unshape(d, z):
    """a side point's place on the plain box, from its place on the finished bus: for edges near the ends, which shape() moves"""
    f, r = END_FADE['front'], END_FADE['rear']
    if d < f:
        off = front_offset(side_half_width(z), z)
        return (d - off) / (1 - off / f)
    if d > r:
        k = (interp(REAR_PROFILE, under_roof(side_half_width(z), z)) - REAR_D) / (REAR_D - r)
        return (d + k * r) / (1 + k)
    return d


def skirt_z(d):
    """the skirt's foot: level, then climbing behind the last axle"""
    d0, z0, d1, z1 = TAIL_RISE
    return BODY_BOTTOM if d < d0 else z0 + (z1 - z0) * (d - d0) / (d1 - d0)


# ── the liveries ─────────────────────────────────────────────────────────────────────────────────────────────────────
_RED, _BLUE, _WHITE = (0.440, 0.014, 0.009), (0.004, 0.052, 0.158), (0.80, 0.82, 0.83)


def _box(d0, d1, z0, z1):
    return [(d0, z0), (d1, z0), (d1, z1), (d0, z1)]


LIVERIES = {
    'grey': dict(body=(0.36, 0.36, 0.36), rim=(0.34, 0.34, 0.34)),
    # 城巴 yellow, the roof white from the gutter up, a red band and a blue skirt right round (the doors too), white lines between; red rims, grey hub covers
    'ctb': dict(body=(0.76, 0.485, 0.012), roof=_WHITE, bead=_WHITE, surround=_WHITE, rim=(0.27, 0.010, 0.010), hub=(0.33, 0.31, 0.27), grille=_RED, grab=(0.72, 0.42, 0.02), side_lamp=(0.45, 0.05, 0.01),
                louvre=(0.035, 0.035, 0.035), seat=(0.10, 0.06, 0.15), colours=dict(red=_RED, blue=_BLUE),
                regions=[('roof', _box(-1.0, LENGTH + 1.0, 3.995, 9.0), None), ('red', _box(-1.0, 0.33, 0.583, 0.922), None), ('red', _box(0.33, 11.76, 0.575, 0.922), None), ('red', _box(11.76, LENGTH + 1.0, 0.600, 0.930), None),
                         ('blue', _box(-1.0, 0.33, -1.0, 0.583), None), ('blue', _box(0.33, 11.76, -1.0, 0.575), None), ('blue', _box(11.76, LENGTH + 1.0, -1.0, 0.600), None)]),
}
BUSES = dict(ctb=dict(plate='GG 9926', zh='美孚', en='Mei Foo', number='102', fleet='802'))
INK = dict(red=(186, 30, 26), navy=(28, 36, 84), orange=(206, 92, 24), dots=(176, 206, 84))
# the marks: the C's left edge (as read) and centre height, its radius. d on the sides, y at the ends
MARKS = dict(near=(5.820, 1.240, 0.150), off=(6.893, 1.209, 0.153), rear=(0.490, 1.335, 0.147), front=(-1.160, 0.795, 2.740, 0.134))
