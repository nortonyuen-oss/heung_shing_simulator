"""Leyland Victory II, Alexander CB body (KMB's 540, CMB's 167, NLB's 15; 1978 - 81): front-engined (Gardner 6LXB)
beside the driver, the entrance ahead of the front axle, a centre exit.

Every size is read off the-blueprints.com's five views, whose 9700 mm over the bumpers sets the one scale used both
ways (80.6 px a metre on a 1200 px copy of the sheet, so a pixel is 1.2 cm; the sheet itself is a 400 px preview, 3.7 cm a
pixel - that is the accuracy to expect). `d` is a distance back from the front bumper. Units: metres.
Axes: X along the bus, front at +X; Y across, the nearside (kerb side, the doors) at +Y; Z up from the road.

The two things the type is known by (Norton):
  - the front: a brow like a cap's peak over the upper screens. From the side it hardly shows (the corner posts run
    up to it); from the front the screens are seen set back in a cove under it.
  - the back: the roof's end drawn out to a sharp tip, turned out over a hollow, and each side's skin swept up to the
    tip in a curved edge, like a small wing.
"""
import math

LENGTH = 9.70                # over the bumpers
WIDTH = 2.38                 # as drawn, at the lower deck; the upper deck narrows
HEIGHT = 4.34


def X(d):
    """distance back from the front bumper to the model's X"""
    return LENGTH / 2 - d


def bay(d0, d1):
    return (X(d1), X(d0))


FRONT_X = X(0.02)            # the body's front, before the profile below shapes it
REAR_X = LOWER_REAR_X = X(9.665)
FRONT_AXLE_X = X(2.105)
WHEELBASE = 4.695
REAR_AXLE_X = FRONT_AXLE_X - WHEELBASE

WHEEL_RADIUS = 0.486
TYRE_WIDTH = 0.28
ARCH_RADIUS = 0.55

BODY_BOTTOM = 0.235
ROOF_CORNER = 0.19
ROOF_CROWN = 0.09            # 車頂有少少弧度: the roof's middle this much above its edges
FRONT_ROUND = 0.15
REAR_ROUND = 0.15

Z_SKIRT = 0.52
Z_LOWER_SILL = 1.45
Z_LOWER_HEAD = 2.17
Z_DOOR_HEAD = 2.27
Z_LIVERY = 2.42
Z_WAIST = 3.19               # the joint under the upper windows
Z_UPPER_SILL = 3.24
Z_UPPER_HEAD = 3.92
Z_CANTRAIL = HEIGHT - ROOF_CROWN - ROOF_CORNER   # 4.06
SIDE_LEVELS = [BODY_BOTTOM, Z_SKIRT, Z_LOWER_SILL, Z_LOWER_HEAD, Z_DOOR_HEAD, Z_LIVERY, Z_WAIST, Z_UPPER_SILL, 3.60, Z_UPPER_HEAD, Z_CANTRAIL]

# the side's half width up its height (off the front and rear views): upright to the lower windows' heads, then in
SIDE_PROFILE = [(0.0, WIDTH / 2), (2.20, WIDTH / 2), (3.19, 1.145), (3.60, 1.115), (4.06, 1.078), (5.0, 1.078)]

# windows, over their black rubber frames
UPPER_BAYS = [bay(0.445, 1.595), bay(1.675, 2.785), bay(2.825, 3.945), bay(4.025, 5.145), bay(5.185, 6.305), bay(6.365, 7.445), bay(7.505, 8.515)]
WING_WINDOW = dict(d0=8.545, d1_sill=9.02, d1_head=9.18, bar=3.60)      # the last upper window: its back edge leans back
NEAR_DOORS = [bay(0.41, 1.03), bay(2.89, 3.92)]
NEAR_LOWER = [bay(1.145, 1.605), bay(1.675, 2.755), bay(4.035, 5.11), bay(5.215, 6.285), bay(6.385, 7.48), bay(7.575, 8.49), bay(8.575, 9.18)]
OFF_CAB = [bay(0.465, 0.915), bay(0.96, 1.465)]
OFF_LOWER = [bay(3.48, 3.945), bay(4.035, 5.11), bay(5.215, 6.285), bay(6.385, 7.48), bay(7.575, 8.49), bay(8.575, 9.18)]
WINDOW_CORNER = 0.075
GASKET = 0.04
PILLARS = [1.635, 2.805, 3.985, 5.165, 6.335, 7.475, 8.53]     # d of the joints between panels, both decks
JOINTS = [1.415, 2.22, Z_WAIST]                                # z of the joints along the side
OFF_VENT = dict(x=bay(1.646, 2.29), z=(1.51, 1.79))            # the engine bay's vent on the offside, two panels
SIDE_NUMBER = dict(d=(1.76, 2.20), z=(2.25, 2.53))             # the route number box on the nearside
FLAPS = [(-1, 1.325, 0.46, 0.18, 0.23), (1, 8.655, 0.83, 0.12, 0.22)]     # side, d, z, wide, high: the fuel cap, a flap
FILLERS = [(1.20, 1.315), (2.69, 1.315)]                       # round fittings under the nearside windows
STAIRS = (1.55, 3.45)        # d: up from the front, on the offside, behind the cab

STATIONS = [REAR_X, X(9.30), X(7.70), 0.0, FRONT_X]

# the front (off the front view, over the frames)
WINDSCREEN = dict(y=1.145, z=(1.62, 2.28), mullion=0.05, split=1.75, visor=2.13)
UPPER_SCREEN = dict(y=1.07, z=(3.27, 3.92), mullion=0.075)
DESTINATION = dict(y=0.612, z=(2.57, 2.91))
GRILLE = dict(y=0.86, z=(0.68, 1.34))
HEADLIGHTS = dict(y=0.996, z=0.847, r=0.115)
INDICATORS = dict(y=0.985, z=1.17)
BADGE = dict(y=0.10, z=(1.385, 1.545))
FRONT_BUMPER = dict(z=(0.25, 0.64), d=0.37)
# the back
REAR_UPPER_PANEL = dict(y=0.865, z=(3.225, 3.86), depth=0.02, corner=0.15)   # the shallow panel round the upper window
REAR_UPPER_WINDOW = dict(y=0.72, z=(3.30, 3.72), mullions=(-0.345, 0.345))
REAR_NUMBER = dict(y=(-0.214, 0.214), z=(2.24, 2.55))
REAR_LOWER_WINDOWS = [(-0.74, -0.042), (0.042, 0.74)]
REAR_LOWER_Z = (1.45, 2.17)
REAR_JOINT_Y = 0.766
REAR_HANDLE = dict(y=0.30, z=(1.22, 1.41))
TAIL_LIGHTS = dict(y=0.90, z=(0.96, 1.38), w=0.17)
REAR_APRON = dict(z=(0.235, 0.905), d=9.22)

# ── the ends' profiles, off the side views: z -> d of the body's outline ────────────────────────────────────────────
FRONT_PROFILE = [(0.0, 0.03), (0.60, 0.03), (0.75, 0.02), (1.20, 0.02), (1.45, 0.065), (1.60, 0.08), (2.27, 0.150), (2.31, 0.133),
                 (2.60, 0.133), (2.94, 0.142), (3.19, 0.158), (3.44, 0.182), (3.68, 0.207), (3.93, 0.225), (4.12, 0.240), (4.17, 0.244),
                 (4.205, 0.232), (4.225, 0.215), (4.26, 0.222), (4.29, 0.255), (4.32, 0.319), (4.34, 0.42)]
REAR_PROFILE = [(0.0, 9.665), (2.94, 9.662), (3.19, 9.650), (3.31, 9.637), (3.56, 9.602), (3.81, 9.572), (4.00, 9.538), (4.10, 9.515),
                (4.17, 9.535), (4.24, 9.562), (4.27, 9.580), (4.30, 9.602), (4.34, 9.618)]
END_FADE = dict(front=0.44, rear=9.19)        # d: the shaping stops short of the first and the last side windows
# 帽舌: under the brow the screens lie in a cove, deepest just under it, none at the corner posts - so it shows from
# the front, not from the side
COVE = dict(depth=0.085, z0=3.22, z1=4.10, z2=4.20, y=1.10)
# 尾翼: the side skin's back edge, from the tip down and forward (z -> d); the corner behind it lies in by `inset`
WING_EDGE = [(3.27, 9.262), (3.344, 9.262), (3.50, 9.293), (3.654, 9.324), (3.81, 9.363), (3.964, 9.40), (4.12, 9.487), (4.274, 9.55), (4.34, 9.60)]
WING_INSET = 0.05
# the floor line rises behind the back wheels
TAIL_LIFT = dict(d0=7.70, d1=9.30, up=0.12)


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
    round_off = 1 - 0.85 * _smooth((zz - 3.95) / 0.25)      # the brow and the tip keep their edge to the corner
    e = d - 0.02
    if e < FRONT_ROUND:
        e, y = _corner(e, y, side_half_width(z), FRONT_ROUND * round_off)
        x = FRONT_X - e
    elif 9.665 - d < REAR_ROUND:
        e, y = _corner(9.665 - d, y, side_half_width(z), REAR_ROUND * round_off)
        x = REAR_X + e
    if d < END_FADE['front']:
        w = min(1.0, (END_FADE['front'] - d) / (END_FADE['front'] - 0.02))
        off = interp(FRONT_PROFILE, zz) - 0.02
        c = COVE
        g = (zz - c['z0']) / (c['z1'] - c['z0']) if zz < c['z1'] else 1 - _smooth((zz - c['z1']) / (c['z2'] - c['z1']))
        off += c['depth'] * max(0.0, g) * max(0.0, 1 - (abs(y0) / c['y']) ** 6)
        x -= off * w
    elif d > END_FADE['rear']:
        w = min(1.0, (d - END_FADE['rear']) / (9.665 - END_FADE['rear']))
        # the tip is the roof's alone: at the corners the skin is already sweeping in to the hollow (side view)
        nd = d + (interp(REAR_PROFILE, z) - 9.665) * w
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
    a, m, b = END_FADE['rear'], 9.43, 9.665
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


# body: the colour between the skirt and the roof. Colours are linear, off photographs of white-balanced models.
LIVERIES = {
    'grey': dict(body=(0.50, 0.50, 0.50)),     # the grey model, before any livery
    # 九巴: cream (米白); red down to a line at the upper windows' heads, a red skirt, red bumpers and wheels
    'kmb': dict(body=(0.76, 0.595, 0.33), roof=(0.33, 0.003, 0.006), skirt=(0.33, 0.003, 0.006), bumper=(0.33, 0.003, 0.006), rim=(0.30, 0.004, 0.007),
                z_roof=3.925, z_skirt=0.565),
    # 中巴 (LV127): blue up to a black line over the windscreen, cream above it to the roof, a second black line under the
    # upper windows; black bumpers, blue wheels and doors, light blue seats, red blinds in two boxes
    'cmb': dict(body=(0.014, 0.145, 0.42), roof=(0.74, 0.605, 0.36), rim=(0.02, 0.17, 0.47), door=(0.014, 0.145, 0.42), seat=(0.22, 0.42, 0.47),
                z_roof=2.55, lines=(2.55, 3.19), blind=(168, 16, 28)),
    # 中巴 (LV18): a paler blue, blue bumpers, black blinds, the company's own hot line advert between the decks
    'cmb_lv18': dict(body=(0.055, 0.205, 0.46), roof=(0.74, 0.605, 0.36), bumper=(0.055, 0.205, 0.46), rim=(0.018, 0.135, 0.42), door=(0.030, 0.135, 0.40),
                     seat=(0.22, 0.42, 0.47), z_roof=2.55, lines=(2.55, 3.19), blind=(12, 12, 12)),
    # 大嶼山巴士 (LD7): red below, yellow above, the line stepping up over the doors and again round the front (NLB_LINE)
    'nlb': dict(body=(0.27, 0.008, 0.004), roof=(0.80, 0.455, 0.012), rim=(0.055, 0.055, 0.06), door=(0.27, 0.008, 0.004), mirror=(0.30, 0.010, 0.006),
                side_lamp=(0.50, 0.05, 0.01), seat=(0.04, 0.24, 0.14), blind=(12, 12, 12)),
}
# NLB's line between red and yellow: z along the sides, over the doors (d ranges, by side) and round the front (up to d)
NLB_LINE = dict(side=2.225, door=2.315, front=2.50, front_d=0.33, near=[(0.33, 1.10), (2.83, 3.98)], off=[(0.33, 1.54)])
# the bus each livery is: its blinds, fleet number and plate
BUSES = {
    'kmb': dict(en='SHEUNG SHUI', zh='上水', number='70X', fleet='G274', plate='CK 5601'),
    'cmb': dict(en='WEST POINT', zh='石塘咀', number='105', fleet='LV127', plate='CP 5123'),
    'cmb_lv18': dict(en='CENTRAL', zh='中環', number='3', fleet='LV18', plate='CD 4070'),      # the place and the plate are too small to read in the photograph
    'nlb': dict(en='Silvermine Bay Pier', zh='梅窩碼頭', number='7', fleet='LD7', plate='CT 5251'),
}
# CMB's two boxes over the windscreen (y0, y1, z0, z1): the place, the number
CMB_BOXES = [(-0.45, 0.17, 2.60, 2.88), (0.29, 0.75, 2.60, 2.88)]
# KMB's lettering, off the same photographs: (what, where). side: (d of its front end, d of its back end), z
KMB_MARK = dict(d=(4.10, 6.22), z=(2.32, 3.10))
INK = dict(red=(158, 14, 20), green=(24, 104, 62), black=(18, 18, 20), blind=(240, 240, 232), white=(236, 238, 236))


def cross_section(roof_segments=8):
    right = [(side_half_width(z), z) for z in SIDE_LEVELS]
    y0 = side_half_width(Z_CANTRAIL)
    cy, cz = y0 - ROOF_CORNER, Z_CANTRAIL
    arc = [(cy + ROOF_CORNER * math.cos(math.pi / 2 * i / roof_segments), cz + ROOF_CORNER * math.sin(math.pi / 2 * i / roof_segments))
           for i in range(1, roof_segments + 1)]
    yt, zt = arc[-1]
    crown = [(yt * (1 - i / 6), zt + ROOF_CROWN * (1 - (1 - i / 6) ** 2)) for i in range(1, 6)]
    half = right + arc + crown
    left = [(-y, z) for (y, z) in reversed(half)]
    return half + [(0.0, zt + ROOF_CROWN)] + left
