"""Dennis Dragon, Kowloon Motor Bus S3N class (GK plates), Duple Metsec body, not air-conditioned, 11 m class: three axles, a two-leaf front
door ahead of the front axle and a two-leaf centre exit, seven separate sliding windows a side. No drawing of it was to be had, and no
square-on photograph either (Norton, 2026-12-26), so every size comes off three-quarter photographs of the real buses, solved together:

- GK9754 on the 80 (nearside and front), GK9141 on the 93A (offside and front), a bus on the 39A (nearside and back). One camera for each
  photograph and one bus for all three are fitted at once from some 170 points (the windows' corners, the arches, the tyres, the ends' edges).
- What sets the scale: the 11 m Condor's and Dragon's chassis (4.90 m from the front axle to the middle one, 1.60 m on to the last) and the
  legal 2.50 m of width. The windows' pillars then fall 1.57 m apart, as they do on the Condor's body by the same builder, measured apart from this.
- Each face is then projected square-on; the photographs agree on the levels to 1-3 cm and along the sides to 2-4 cm. The front is seen from
  both sides (80 and 93A), which gives its depth too: its middle stands some 16 cm ahead of its corners.

Expect 2 to 5 cm, and up to 7 cm in the back's place along the bus, which only one photograph shows. `d` is a distance back from the
bumper's middle. Units: metres. Axes: X along the bus, front at +X; Y across, the nearside (kerb side, the doors) at +Y; Z up from the road.
"""
import math

LENGTH = 11.15
WIDTH = 2.50
HEIGHT = 4.28                # the roof's crown over the front dome, which hides the rest of it from below


def X(d):
    """distance back from the front to the model's X"""
    return LENGTH / 2 - d


def bay(d0, d1):
    """a stretch of the side as X"""
    return (X(d1), X(d0))


FRONT_X = X(0.0)             # the plain box's front, before the profile below shapes it
REAR_D = LENGTH
REAR_X = X(REAR_D)
AXLES = [X(d) for d in (2.255, 7.155, 8.755)]      # the last drives, on twin tyres: its wheels are dished deep, the middle ones flat like the front's
FRONT_AXLE_X, MIDDLE_AXLE_X, DRIVEN_AXLE_X = AXLES

WHEEL_RADIUS = 0.50
TYRE_WIDTH = 0.28
ARCH_RADIUS = 0.550
ARCH_Z = 0.508               # the arches' centres, over the wheels'

BODY_BOTTOM = 0.235
SKIRT_FRONT = (1.72, 0.285)              # d, z: ahead of the front wheel the skirt hangs less low
TAIL_RISE = (9.29, 0.320, 11.15, 0.372)  # behind the last axle it climbs
ROOF_CORNER_Y, ROOF_CORNER_Z = 0.150, 0.205
ROOF_CROWN = 0.080
REAR_ROUND = 0.14
Z_CANTRAIL = HEIGHT - ROOF_CROWN - ROOF_CORNER_Z          # 3.995: the gutter
SIDE_PROFILE = [(0.0, WIDTH / 2), (3.00, WIDTH / 2), (3.43, 1.227), (3.92, 1.197), (Z_CANTRAIL, 1.190), (5.0, 1.190)]

Z_LOWER_SILL, Z_LOWER_HEAD = 1.335, 2.190
Z_UPPER_SILL, Z_UPPER_HEAD = 3.112, 3.958
Z_DOOR_FOOT, Z_DOOR_HEAD = 0.345, 2.185

# side windows, over their black rubber; each stands alone in the panel. Pillars every 1.57 m
PILLARS = [1.605, 3.175, 4.745, 6.315, 7.885, 9.455]
_between = lambda a, b, g: bay(a + g, b - g)
UPPER_BAYS = [bay(0.395, PILLARS[0] - 0.062)] + [_between(a, b, 0.062) for a, b in zip(PILLARS, PILLARS[1:])] + [bay(PILLARS[-1] + 0.062, 10.805)]
_BC, _CD, _DE = (_between(a, b, 0.054) for a, b in zip(PILLARS[2:], PILLARS[3:]))
NEAR_LOWER = [bay(1.050, 1.560), bay(1.668, 3.170), _BC, _CD, _DE, bay(9.510, 10.030)]
OFF_CAB = bay(0.370, 1.310)
OFF_LOWER = [_BC, _CD, _DE]
OFF_SPLIT = [bay(1.670, 2.380), bay(4.005, 4.700)]                 # two narrow ones either side of the stairs' blank panel, in three panes
OFF_EXIT = bay(9.555, 10.075)                                      # the emergency door's
WINDOW_CORNER = 0.100
GASKET = 0.034
SPLIT_RAILS = (1.590, 1.955)
CAB = dict(z=(Z_LOWER_SILL, Z_LOWER_HEAD), bar=1.590, upright=0.86)
EMERGENCY = dict(d=(9.480, 10.235), z=(0.600, 2.215))
EMERGENCY_GUTTER = dict(d=(9.46, 10.21), z=2.395)
NEAR_DOORS = [bay(0.335, 0.905), bay(3.450, 4.525)]
DOOR_LEAVES = [[(0.355, 0.612), (0.628, 0.885)], [(3.475, 3.955), (4.020, 4.500)]]
DOOR_KICK = 0.300                        # the metal foot of each leaf
DOOR_RAILS = [(0.36, 1.05), (3.23, 4.75)]                          # the gutters over the doors
Z_DOOR_RAIL = (2.232, 2.254)
STAIRS = (2.45, 3.95)                    # d: behind the offside's blank panel

# the joints between the panels: (side: 1 near, -1 off, 0 both, d, z0, z1), then (side, z, d0, d1)
SEAMS_V = [(0, d, 2.205, 3.085) for d in PILLARS] + [(0, 10.835, 2.205, 3.085)]
SEAMS_V += [(1, d, 0.515, 1.310) for d in (6.315, 7.885)] + [(1, 9.455, 0.615, 1.310), (1, 10.220, 0.330, 1.490), (1, 10.835, 1.500, 2.205)]
SEAMS_V += [(-1, d, 0.515, 1.310) for d in (4.745, 6.315)] + [(-1, 3.200, 0.515, 2.205), (-1, 1.610, 0.285, 0.795), (-1, 10.240, 0.330, 1.490)]
SEAMS_H = [(0, 2.205, 0.34, 10.45), (0, 1.310, 0.30, 10.22), (0, 0.515, 0.26, 9.30), (0, 0.612, 9.32, 10.22), (0, 1.490, 10.10, 11.05), (0, 0.545, 9.32, 11.05), (-1, 0.795, 0.26, 1.61)]
BEADS = [(3.092, 0.42, 11.00)]                                     # the raised moulding under the upper windows
GUTTER = (3.985, 0.36, 10.83)
HATCHES = [(-1, 3.42, 3.65, 0.69, 0.97), (-1, 1.33, 1.52, 0.955, 1.160)]
LOCK = dict(d=(6.480, 6.630), z=(0.835, 1.035))                    # the dark recess in the offside
EXIT_HANDLE = dict(d=(9.750, 9.925), z=(1.055, 1.205))
FILLER = dict(d=10.755, z=1.700, r=0.062)                          # offside
LOUVRES = {1: [dict(d=(10.415, 10.845), z=(1.830, 2.170), slats=9, dark=True)],
           -1: [dict(d=(10.440, 10.880), z=(1.830, 2.170), slats=9, dark=True), dict(d=(10.310, 10.880), z=(2.250, 2.490), slats=7, dark=False)]}
SIDE_INDICATOR = dict(d=0.53, z=2.487, w=0.165, h=0.135)
SIDE_NUMBER = dict(d=(1.723, 2.327), z=(2.255, 2.505), corner=0.045)                      # nearside
DOOR_BUTTONS = [(1.140, 1.190), (3.295, 1.190)]                    # the oval lamps by the doors
BRIGHT_STEP = dict(d=(7.790, 8.110), z=0.385)                      # the bright handle in the skirt between the back axles
# the little slanting vents over the lower windows: (d from, d to), along either side; the small lamps among them
VENT_Z = (2.224, 2.266)
VENT_PITCH = 0.0460
VENTS = {1: [(4.82, 5.46), (5.61, 6.26), (6.53, 7.05), (7.39, 7.84), (7.96, 8.41), (8.75, 9.42), (9.53, 9.75), (9.87, 10.13)],
         -1: [(1.71, 2.30), (4.12, 4.70), (4.845, 5.00), (5.13, 5.50), (5.63, 6.29), (6.42, 7.08), (7.44, 7.87), (7.99, 8.445), (8.785, 9.445)]}
VENT_LAMPS = [(1, 1.45, 2.275), (1, 6.43, 2.270), (1, 9.84, 2.270), (-1, 2.38, 2.268), (-1, 5.065, 2.268), (-1, 7.25, 2.268), (-1, 10.32, 2.255)]

# ── the front narrows: ahead of the first pillar each side comes in ──────────────────────────────────────────────────
TAPER = [(0.0, 0.0), (0.35, 0.0), (1.20, 0.045), (2.20, 0.070), (3.00, 0.080), (5.0, 0.080)]      # z -> how far, at the front corners
TAPER_D = (0.35, 1.50)


def interp(table, z):
    if z <= table[0][0]:
        return table[0][1]
    for (a, va), (b, vb) in zip(table, table[1:]):
        if z <= b:
            return va + (vb - va) * (z - a) / (b - a)
    return table[-1][1]


def taper(d, z):
    """what a point's y is multiplied by, on the finished bus"""
    a, b = TAPER_D
    return 1 - interp(TAPER, z) / (WIDTH / 2) * max(0.0, min(1.0, (b - d) / (b - a)))


def _y(y, z):
    """a place across the front as measured -> on the shape before taper()"""
    return round(y / taper(0.0, z), 4)


# the front (y as measured, then undone for the taper)
SCREEN = dict(half=_y(1.150, 1.8), z=(1.355, 2.222), corner=0.130, mullion=0.056, rail=1.600, bar=1.970)      # rail: offside; bar: nearside, its opening light
UPPER_SCREEN = dict(half=_y(1.060, 3.6), z=(3.195, 4.005), peak=4.072, corner=0.120, mullion=0.050, bar=(3.750, 3.820), lights=(_y(0.42, 3.9), _y(0.89, 3.9)))
DEST = (-_y(0.722, 2.8), _y(0.722, 2.8), 2.488, 3.062)
DEST_RIM = (-_y(0.750, 2.8), _y(0.750, 2.8), 2.462, 3.088)
SCREEN_RIM = dict(half=_y(1.185, 1.8), z=(1.325, 2.262), corner=0.165)      # the moulding round the windscreen
Z_LIP = 2.300
Z_BROW_LINES = (2.345, 3.120)
Z_DASH = 1.215
Z_DASH_BEAD = 1.250
HOOD = dict(y=_y(0.585, 0.8), z=(0.485, 1.215))
LAMP_PANEL = (0.592, 0.955)              # black right across, HOOD's part of it the grille
PANEL_SIDE = _y(1.190, 0.8)
FRONT_LOUVRES = dict(y=[(-0.540, -0.205), (-0.165, 0.165), (0.205, 0.540)], z=(1.010, 1.068, 1.124), h=0.020)
GRILLE = dict(y=0.545, bars=(0.660, 0.722, 0.784, 0.846, 0.904))
GRILLE_SLOT = dict(y=0.525, z=(0.542, 0.567))
HEADLIGHTS = dict(y=_y(0.765, 0.8), w=0.245, z=(0.672, 0.842))
INDICATORS = dict(y=_y(1.010, 0.8), w=0.148, z=(0.642, 0.885))
PLATE = (-0.250, 0.250, 0.352, 0.455)
BUMPER = dict(z=(0.285, 0.472))
BUMPER_HOLES = (0.455, 0.446)
WIPERS = [((-0.545, 2.238), (-0.100, 1.87)), ((0.645, 1.330), (0.20, 1.52))]      # the driver's hangs from the brow, the other stands on the dash

# the back
REAR_UPPER_WINDOW = dict(y=0.800, z=(3.550, 4.128), corner=0.125)
REAR_TOP_LAMPS = dict(y=(0.888, 1.066), z=(3.150, 3.555))
REAR_NUMBER = dict(y=(0.050, 0.620), z=(2.285, 2.602), corner=0.045)
REAR_VENT = dict(y=(-0.645, -0.055), z=(2.290, 2.458), corner=0.060)      # the dark glass beside the number
REAR_HATCH = dict(y=(-0.550, 0.010), z=(2.505, 2.910))
REAR_LOWER_WINDOW = dict(y=0.738, z=(1.672, 2.198), corner=0.115)
REAR_LEDGE = 1.490
REAR_JOINT_Y = 1.115
ENGINE_DOOR = dict(y=0.870, z=(0.560, 1.476), split=0.945)
ENGINE_LOUVRES = dict(y=[(-0.700, -0.330), (-0.187, 0.187), (0.330, 0.700)], z=(1.302, 1.392), rows=3, cols=6)
ENGINE_HANDLE = (0.030, 0.862)
TAIL_LIGHTS = dict(y=(0.895, 1.078), z=(0.685, 1.075))
REAR_SOCKET = dict(y=(-1.015, -0.950), z=(1.305, 1.476))
REAR_BUMPER = dict(z=(0.345, 0.545))

# ── the ends' profiles: z -> d of the outline on the centre line, and how far the sides stand behind it ───────────────
FRONT_PROFILE = [(0.0, 0.0), (0.472, 0.0), (0.480, 0.040), (0.60, 0.056), (0.95, 0.060), (1.21, 0.062), (1.245, 0.058), (1.262, 0.058), (1.33, 0.064), (1.40, 0.074), (1.80, 0.102),
                 (2.20, 0.132), (2.235, 0.140), (2.262, 0.142), (2.290, 0.128), (2.312, 0.126), (2.36, 0.134), (2.70, 0.146), (3.10, 0.154), (3.20, 0.166), (4.00, 0.200),
                 (4.07, 0.206), (4.13, 0.218), (4.18, 0.240), (4.22, 0.274), (4.25, 0.320), (4.268, 0.370), (HEIGHT, 0.450)]
FRONT_BOW = [(0.0, 0.160), (0.472, 0.160), (0.60, 0.155), (1.25, 0.155), (1.36, 0.165), (2.20, 0.200), (2.262, 0.190), (2.290, 0.075), (2.36, 0.062), (3.10, 0.062), (3.20, 0.078), (4.00, 0.100), (5.0, 0.100)]
FRONT_ROUND = [(0.0, 0.050), (0.47, 0.050), (0.52, 0.070), (1.20, 0.080), (1.40, 0.110), (5.0, 0.120)]      # the plan corners' radius
_B = LENGTH - 0.030          # the back's own face; the bumper stands behind it
REAR_PROFILE = [(0.0, LENGTH), (0.545, LENGTH), (0.555, _B), (1.48, _B), (1.50, _B + 0.004), (3.10, _B), (3.50, _B - 0.055), (3.90, _B - 0.125), (4.05, _B - 0.158), (4.12, _B - 0.185), (4.17, _B - 0.220),
                (4.21, _B - 0.265), (4.24, _B - 0.320), (4.262, _B - 0.390), (HEIGHT, _B - 0.480)]
REAR_BOW = 0.040
END_FADE = dict(front=0.75, rear=REAR_D - 0.75)      # d: the shaping stops here
Z_UNDER = 3.80                                       # above this the ends' profiles follow the roof's curve across


def side_half_width(z):
    return interp(SIDE_PROFILE, z)


def roof_z(y):
    """the roof's height across: a low crown, then a tight corner down to the gutter"""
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


def rear_offset(y, z):
    """how far the back's skin stands behind the plain box's (negative: ahead of it)"""
    return interp(REAR_PROFILE, under_roof(y, z)) - REAR_D - REAR_BOW * min(1.0, abs(y) / (WIDTH / 2)) ** 2


def shape(x, y, z):
    """the plain box's point -> the bus's: the plan corners rounded, the ends pushed to their profiles. taper() comes last, over everything"""
    y0, d = y, LENGTH / 2 - x
    off = front_offset(y, z) if d < END_FADE['front'] else rear_offset(y, z) if d > END_FADE['rear'] else 0.0
    r = interp(FRONT_ROUND, z)
    if d < r:
        e, y = _corner(d, y, side_half_width(z), r)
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


def tapered(x, y, z):
    return x, y * taper(LENGTH / 2 - x, z), z


def unshape(d, z):
    """a side point's place on the plain box, from its place on the finished bus: for edges near the ends, which shape() moves"""
    f, r = END_FADE['front'], END_FADE['rear']
    if d < f:
        off = front_offset(side_half_width(z), z)
        return (d - off) / (1 - off / f)
    if d > r:
        k = rear_offset(side_half_width(z), z) / (REAR_D - r)
        return (d + k * r) / (1 + k)
    return d


def skirt_z(d):
    """the skirt's foot: a little higher ahead of the front wheel, level, then climbing behind the last axle"""
    if d < SKIRT_FRONT[0]:
        return SKIRT_FRONT[1]
    d0, z0, d1, z1 = TAIL_RISE
    return BODY_BOTTOM if d < d0 else z0 + (z1 - z0) * (d - d0) / (d1 - d0)


# ── the liveries ─────────────────────────────────────────────────────────────────────────────────────────────────────
def _box(d0, d1, z0, z1):
    return [(d0, z0), (d1, z0), (d1, z1), (d0, z1)]


# Colours are linear, off the photographs, between the sunlit 80 and the 93A under cloud.
_RED = (0.33, 0.003, 0.006)      # the Victory II's and the Fleetline's
LIVERIES = {
    'grey': dict(body=(0.36, 0.36, 0.36), rim=(0.34, 0.34, 0.34)),
    # 九巴 red and cream: the roof red down to the gutter (lower round the front corners), a red skirt and bumpers, silver wheels, black round the lamps
    'kmb': dict(body=(0.70, 0.570, 0.270), roof=_RED, skirt=_RED, bumper=_RED, rim=(0.44, 0.45, 0.46), door=(0.30, 0.30, 0.29), pole=(0.72, 0.50, 0.035), seat=(0.36, 0.045, 0.020),
                side_lamp=(0.62, 0.13, 0.01), colours=dict(red=_RED),
                regions=[('red', _box(-1.0, LENGTH + 1.0, GUTTER[0], 9.0), None), ('red', [(-1.0, 3.945), (0.24, 3.945), (0.42, GUTTER[0] + 0.001), (-1.0, GUTTER[0] + 0.001)], None),
                         ('red', _box(0.26, 9.31, 0.0, 0.515), None), ('red', _box(9.31, LENGTH + 1.0, 0.0, 0.545), None), ('red', _box(-1.0, 0.26, 0.0, 0.476), None)]),
}
BUSES = dict(kmb=dict(plate='GK9754', zh='美林', en='MEI LAM', number='80', depot='S', fleet='S3N'))      # its number in the fleet is too small to read
INK = dict(red=(176, 14, 26), brown=(112, 44, 26))
MARKS = dict(kmb=(3.410, 4.560, 2.495, 2.940))      # d (the offside's mirrored), z: the mark and its slogan
