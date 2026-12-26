"""Dennis Condor, China Motor Bus DA class, Duple Metsec body, 11 m class: three axles, the engine across the back, a two-leaf
front door ahead of the front axle and a two-leaf centre exit. No drawing of it was to be had (Norton, 2026-12-26), so every size
comes off photographs laid flat:

- the side and both ends' profiles: a square-on photograph of the DA38 model, 59 px to the metre;
- the sides, the front and the back themselves: photographs of the real DA43 (offside and front), DA20 (nearside and front) and
  DA42 (back and offside). A camera is fitted to each one from the side windows' pillars, and each face is then projected square-on.
  The three agree on the levels to 1-3 cm.

Laid flat at the model's published-length scale (11.3 m) the real buses come out 2.55 m wide, so everything but the widths is brought
down by 2% to the legal 2.50 m: 11.19 m long, and 4.42 m high at the crown of the roof (the books' round figure is 4.3 m; the back and
both front photographs give 4.41-4.43 against that width; from the side the crown is hidden, and the gutter is at 4.1 m). The front stands
12 cm further ahead of the first pillar on the real buses than on the model. D() and H() turn the flattened photographs' distances and heights
into the bus's. Expect 2 to 5 cm. `d` is a distance back from the front. Units: metres.
Axes: X along the bus, front at +X; Y across, the nearside (kerb side, the doors) at +Y; Z up from the road.
"""
import math

K = 0.98


def D(d):
    return round((d + 0.12) * K, 3)


def H(*z):
    return round(z[0] * K, 3) if len(z) == 1 else tuple(round(v * K, 3) for v in z)


LENGTH = D(11.30)            # 11.192
WIDTH = 2.50
HEIGHT = H(4.51)             # 4.420: the roof's crown, the same in all three photographs of the real buses


def X(d):
    """distance back from the front to the model's X"""
    return LENGTH / 2 - d


def bay(d0, d1):
    """a stretch of the side, from the flattened photographs, as X"""
    return (X(D(d1)), X(D(d0)))


FRONT_X = X(0.0)             # the plain box's front, before the profile below shapes it
REAR_D = LENGTH
REAR_X = X(REAR_D)
AXLES = [X(D(d)) for d in (2.33, 7.34, 8.96)]      # the second drives, on twin tyres
FRONT_AXLE_X, DRIVEN_AXLE_X, REAR_AXLE_X = AXLES

WHEEL_RADIUS = 0.50
TYRE_WIDTH = 0.28
ARCH_RADIUS = 0.585
ARCH_Z = 0.555               # the arches' centres, over the wheels'

BODY_BOTTOM = H(0.26)
TAIL_RISE = (D(9.55), H(0.27), D(11.20), H(0.43))        # behind the last axle the skirt's foot climbs
ROOF_CORNER_Y, ROOF_CORNER_Z = 0.240, 0.265
ROOF_CROWN = 0.070
FRONT_ROUND = 0.13
REAR_ROUND = 0.09

Z_LOWER_SILL, Z_LOWER_HEAD = H(1.53, 2.30)
Z_LOWER_BAND = H(1.50, 2.33)             # the dark band the lower windows are set in
Z_DOOR_FOOT, Z_DOOR_HEAD = H(0.36, 2.33)
Z_UPPER_SILL, Z_UPPER_HEAD = H(3.29, 4.09)
Z_UPPER_BAND = H(3.27, 4.115)
Z_CANTRAIL = HEIGHT - ROOF_CROWN - ROOF_CORNER_Z          # 4.085: the gutter
# upright to the upper deck's floor, then leaning in 6.5 cm to the gutter
SIDE_PROFILE = [(0.0, WIDTH / 2), (H(3.05), WIDTH / 2), (H(3.5), 1.227), (H(4.0), 1.197), (Z_CANTRAIL, 1.190), (5.0, 1.190)]

# side windows over their black rubber. Pillars every 1.606 m
PILLARS = [1.62, 3.23, 4.835, 6.44, 8.04, 9.64]
UPPER_BAYS = [bay(0.28, 1.57)] + [bay(a + 0.05, b - 0.05) for a, b in zip(PILLARS, PILLARS[1:])] + [bay(9.69, 10.72)]
NEAR_LOWER = [bay(1.13, 1.57), bay(1.67, 3.18), bay(4.885, 6.39), bay(6.49, 7.99), bay(8.09, 9.59), bay(9.70, 10.14)]
OFF_CAB = bay(0.30, 1.30)
OFF_LOWER = [bay(1.72, 3.18), bay(4.885, 6.39), bay(6.49, 7.99), bay(8.09, 9.59)]
OFF_EXIT = bay(9.77, 10.19)              # the emergency door's window, on its own behind the band
UPPER_BANDS = [bay(0.24, 10.98)]
NEAR_BANDS = [bay(1.03, 3.33), bay(4.62, 10.16)]
OFF_BANDS = [bay(0.26, 3.25), bay(4.86, 9.66)]
WINDOW_CORNER = 0.095
GASKET = 0.030
HOPPER = dict(upper=H(3.86), lower=H(2.08))           # the opening lights' rail; a short bar parts them
CAB = dict(z=H(1.54, 2.28), bar=H(1.91), upright=0.79)
EMERGENCY = dict(d=(D(9.69), D(10.28)), z=H(0.86, 2.41))
NEAR_DOORS = [bay(0.22, 0.95), bay(3.43, 4.52)]
DOOR_LEAVES = [[(D(0.24), D(0.575)), (D(0.595), D(0.93))], [(D(3.46), D(3.935)), (D(4.015), D(4.49))]]
DOOR_KICK = 0.30                         # the metal foot of each leaf
DOOR_RAILS = [(D(0.24), D(1.16)), (D(3.31), D(4.72))]                  # the gutters over the doors
STAIRS = (D(3.25), D(4.86))              # d: behind the offside's blank panel

# the joints between the panels: (side: 1 near, -1 off, 0 both, d, z0, z1), then (side, z, d0, d1)
SEAMS_V = [(0, D(d), *H(2.33, 3.26)) for d in PILLARS]
SEAMS_V += [(1, D(d), *H(0.26, 1.50)) for d in (1.62, 3.33, 4.64, 4.82, 6.42, 8.03, 9.62)] + [(1, D(10.27), *H(0.36, 0.86))]
SEAMS_V += [(-1, D(d), *H(0.26, 1.50)) for d in (1.33, 3.21, 3.80, 4.11, 4.83, 6.42, 8.03, 9.66)] + [(-1, D(10.28), *H(0.36, 2.41)), (-1, D(3.23), *H(1.50, 2.33)), (-1, D(4.86), *H(1.50, 2.33))]
SEAMS_H = [(0, H(2.335), D(0.24), D(11.15)), (0, H(0.84), D(0.24), D(10.28)), (0, H(1.485), D(0.24), D(10.45))]
BEADS = [(H(2.52), D(0.24), D(10.52)), (H(3.265), D(0.24), D(11.05))]                            # the two raised mouldings
HATCHES = [(-1, D(1.02), D(1.31), *H(0.92, 1.20))]
EQUIPMENT = dict(d=(D(3.85), D(4.06)), z=H(0.87, 1.165))                 # the dark recess in the offside, a metal plate below it
EQUIPMENT_PLATE = dict(d=(D(3.83), D(4.09)), z=H(0.28, 0.84))
INTAKE = dict(d=(D(10.57), D(11.05)), z=H(1.82, 2.72))                   # the air conditioning's, both sides
SLOT = {1: dict(d=(D(11.10), D(11.20)), z=H(2.84, 3.13)), -1: dict(d=(D(11.11), D(11.20)), z=H(2.21, 3.13))}
ENGINE_SIDE = dict(d=(D(10.50), D(11.19)), z=H(0.71, 1.74), cut=0.10)    # the flap beside the engine, one corner cut off
ENGINE_VENT = dict(d=(D(10.72), D(11.08)), z=H(1.16, 1.36))              # offside
FILLER = dict(d=D(10.33), z=H(1.73), r=0.078)                            # nearside
SIDE_INDICATOR = dict(d=D(1.49), z=H(1.33), w=0.13, h=0.12)
DOOR_BUTTONS = [(D(1.24), H(1.10)), (D(3.13), H(1.10))]                  # the round lamps by the doors
VENTS = [(1, D(1.79), H(2.40)), (1, D(9.52), H(2.40)), (-1, D(0.44), H(2.40)), (-1, D(10.45), H(2.40))]

# the front
SCREEN = dict(half=1.180, z=H(1.425, 2.368), corner=0.140, mullion=0.050, rail=H(1.62))
UPPER_SCREEN = dict(half=1.150, z=H(3.35, 4.128), corner=0.125, mullion=0.036, bar=H(3.90), rail=H(3.52))
DEST = (-0.805, 0.805, *H(2.61, 3.028))              # one glass: the place, then the number
DEST_RIM = (-0.865, 0.865, *H(2.545, 3.09))
BROW_LINES = dict(y=1.140, z=H(2.54, 3.12))          # the pressed panel's edges either side of the box
SCREEN_RIM = dict(half=1.236, z=H(1.32, 2.44), corner=0.19)       # the moulding round the windscreen
Z_LIP = H(2.465)
Z_DASH = H(1.285)
HOOD = dict(y=0.740, z=H(0.51, 1.285))
FRONT_VENT = (-0.590, 0.590, *H(1.075, 1.190))
GRILLE = dict(y=0.590, z=H(0.735, 0.945), rows=3, cols=6)
GRILLE_LOW = dict(y=0.505, z=H(0.550, 0.695), rows=2, cols=5)
LAMP_PANEL = H(0.735, 0.995)
HEADLIGHTS = dict(y=0.892, z=H(0.836), r=0.093)
INDICATORS = dict(y=1.120, z=H(0.836), w=0.170, h=0.160)
FOG_SLOTS = dict(y=(0.830, 1.020), z=H(0.61, 0.67))
PLATE = (0.765, 1.090, *H(1.095, 1.255))
FLEET = (-1.040, -0.770, *H(1.15, 1.23))
BUMPER = dict(z=H(0.340, 0.495))
WIPERS = [((-0.41, H(2.405)), (-0.17, H(1.80))), ((0.46, H(2.405)), (0.25, H(1.80)))]

# the back
REAR_UPPER_WINDOW = dict(y=0.790, z=H(3.585, 4.100), corner=0.10)
REAR_NUMBER = dict(y=(-0.243, 0.243), z=H(3.165, 3.450))
REAR_NUMBER_RIM = dict(y=0.370, z=H(3.135, 3.530))
REAR_LEDGES = [H(3.10), H(1.79)]
REAR_PLATE = dict(y=0.170, z=H(2.66, 2.90))           # CMB hung it over the louvres, two lines (DA3, DA13, DA16)
REAR_PANEL = dict(y=0.955, z=H(1.83, 3.085))
REAR_LOUVRES = dict(y=(0.115, 0.945), z=H(1.855, 2.500), slats=22)
REAR_JOINT_Y = 1.150
ENGINE_DOOR = dict(y=0.775, z=H(0.700, 1.745), split=H(0.985))
ENGINE_BADGE = (-0.085, 0.085, *H(1.075, 1.130))
TAIL_LIGHTS = dict(y=1.010, w=0.165, z=H(0.785, 1.200))
TAIL_RECESS = dict(y=(0.880, 1.250), z=H(0.725, 1.240))
REAR_LAMP = dict(y=0.660, z=H(3.25, 3.335))
REAR_FILLER = dict(y=1.100, z=H(1.90, 2.05), w=0.12)
REAR_BUMPER = dict(z=H(0.455, 0.630))

# ── the ends' profiles off the side photograph: z -> d of the outline on the centre line ─────────────────────────────
FRONT_PROFILE = [(0.0, 0.0), (H(0.495), 0.0), (H(0.505), 0.030), (H(0.66), 0.044), (H(1.10), 0.055), (H(1.22), 0.064), (H(1.29), 0.076), (H(1.33), 0.094),
                 (H(1.38), 0.130), (H(1.43), 0.158), (H(1.50), 0.182), (H(1.60), 0.203), (H(1.95), 0.224), (H(2.18), 0.232), (H(2.31), 0.222),
                 (H(2.40), 0.200), (H(2.44), 0.180), (H(2.455), 0.168), (H(2.475), 0.146), (H(2.55), 0.132), (H(2.90), 0.132), (H(3.15), 0.156), (H(3.38), 0.173), (H(4.00), 0.200),
                 (H(4.20), 0.210), (H(4.36), 0.221), (H(4.43), 0.240), (H(4.465), 0.264), (H(4.49), 0.300), (HEIGHT, 0.360)]
_R = lambda px: round(REAR_D - (px - 61.6) / 59.16 * K, 3)      # from the photograph's own columns
REAR_PROFILE = [(0.0, REAR_D), (H(0.63), REAR_D), (H(0.64), _R(65.0)), (H(1.14), _R(65.0)), (H(1.38), _R(63.3)), (H(1.77), _R(63.0)), (H(1.81), _R(64.0)), (H(3.02), _R(64.0)), (H(3.10), _R(63.6)),
                (H(3.38), _R(65.0)), (H(4.05), _R(68.6)), (H(4.12), _R(69.4)), (H(4.22), _R(70.6)), (H(4.32), _R(72.8)), (H(4.39), _R(75.6)), (H(4.45), _R(80.0)), (H(4.49), _R(85.0)), (HEIGHT, _R(91.0))]
# the front bows forward: its sides stand this far behind its middle (both front photographs show the middle out)
FRONT_BOW = [(H(0.50), 0.040), (H(1.25), 0.045), (H(1.55), 0.065), (5.0, 0.065)]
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


# Colours are linear. The liveries (中巴 cream and blue, 中巴 white, 新巴) wait for Norton's word on this grey model
LIVERIES = {'grey': dict(body=(0.36, 0.36, 0.36), rim=(0.34, 0.34, 0.34))}
BUSES = {}
