"""Guy Arab V, China Motor Bus LX class: a front-engined two-axle double-decker, a front door behind the front
axle and a centre exit, blue below and cream above. The front (Norton, 2026-12-25: 司機位得一半，
另外半邊係突出嘅水箱 - 睇清楚 LX271): the bonnet and radiator cowl run right across at the bottom and stand
about 15 cm proud of everything above them; over the bonnet only the offside half is the driver's glazed cab;
the nearside half is an open bay over the bonnet, unglazed, set back to the saloon's front bulkhead, with a
pillar at the corner holding up the upper deck.

Measured off the photos Norton sent (2026-12-25): the side, front and rear of an LX300 model, and photos of
LX231, LX271, LX326 and LX327 in service. The side view's horizontal scale is taken from the length (9.14 m, 30 ft),
its vertical scale from the height (4.40 m); the two agree to within 1 %. The model's front and rear views
give the ends (227.5 px a metre, from the 2.44 m width). The side photo is the OFFSIDE. The NEARSIDE comes
from a near side-on photo of LX271: its seven upper-deck pillars (the same both sides) fix a perspective
map, good to 4 cm, through which the doors and windows were read; it puts the axles 0.76 m and 6.36 m back
from the front, as the model's side does (0.83, 6.36), so the 5.53 m wheelbase holds.

Units: metres. Axes: X along the bus, front at +X; Y across, the nearside (kerb side, the doors) at +Y;
Z up from the road.
"""

LENGTH = 9.14
WIDTH = 2.44
HEIGHT = 4.40
FRONT_OVERHANG = 0.83
WHEELBASE = 5.53

FRONT_X = LENGTH / 2
REAR_X = -LENGTH / 2
FRONT_AXLE_X = FRONT_X - FRONT_OVERHANG
REAR_AXLE_X = FRONT_AXLE_X - WHEELBASE

WHEEL_RADIUS = 0.51
TYRE_WIDTH = 0.27
ARCH_RADIUS = 0.60

BODY_BOTTOM = 0.30
ROOF_CORNER = 0.36
FRONT_ROUND = 0.08
REAR_ROUND = 0.12
FRONT_DOME = 0.30            # the roof's front edge, rounded (side view)
REAR_DOME = 0.42             # the back is rounder

# side heights (the horizontal loop cuts)
Z_SKIRT = 0.36               # a thin dark edge along the bottom only
Z_LOWER_SILL = 1.62          # lower-deck windows (side photo: 1.62 to 2.21)
Z_LOWER_HEAD = 2.21
Z_DOOR_HEAD = 2.30           # the doors' and the cab windows' top
Z_LIVERY = 2.665             # blue below, cream above
Z_UPPER_SILL = 3.30
Z_UPPER_HEAD = 4.00
Z_CANTRAIL = 4.04
SIDE_LEVELS = [BODY_BOTTOM, Z_SKIRT, Z_LOWER_SILL, Z_LOWER_HEAD, Z_DOOR_HEAD, Z_LIVERY, Z_UPPER_SILL, Z_UPPER_HEAD, Z_CANTRAIL]


def X(d):
    """distance back from the front (as measured off the side view) to the model's X"""
    return FRONT_X - d


def bay(d0, d1):
    return (X(d1), X(d0))


# upper deck: seven bays, the same both sides (side photo)
UPPER_BAYS = [bay(0.20, 1.50), bay(1.61, 2.68), bay(2.79, 3.86), bay(3.96, 5.03), bay(5.15, 6.21), bay(6.33, 7.39), bay(7.51, 8.64)]
# lower deck, nearside (LX271): the cab's nearside window over the front wheel, the narrow front door behind
# the axle, a window, the four-leaf centre exit, then three windows to the back
NEAR_DOORS = [bay(1.64, 2.24), bay(4.06, 5.03)]
NEAR_LOWER = [bay(0.39, 1.34), bay(2.85, 3.71), bay(5.44, 6.28), bay(6.42, 7.44), bay(7.58, 8.59)]
NEAR_NUMBER = dict(x=bay(2.98, 3.42), z=(2.38, 2.60))      # the route number box over the window after the door
# the half cab: the nearside's lower front cut back to the bulkhead, behind the front wheel; the bonnet and
# the mudguard in front of it
ENGINE_HATCH = dict(x=bay(0.15, 1.50), z=(0.98, 1.48))     # the engine's side access panel, nearside front
# over the bonnet: the cab's front set back from the bonnet's, the open bay beside it set back further
BONNET_TOP = 1.645         # the shelf the windscreen stands on (not at a window line: coplanar faces break the boolean)
BONNET_ROUND = 0.08        # the bonnet's top front edge, rounded (LX271)
CANOPY = 2.46              # the upper deck's underside over the cab and the bay
CAB_SETBACK = 0.19         # the cab's and the bay's front panel, back from the bonnet's face (kept ahead of the d 0.20 pillar line: across it the boolean fails)
# the nearside half: open, front and top, over the bonnet - the driver's cab stands apart beside it, the
# feature of these buses (Norton: 係吉㗎) - back to the saloon's glazed bulkhead; only a slim pillar at the
# corner holds up the upper deck
BAY = dict(y=(0.06, 1.17), depth=0.36)
# lower deck, offside (side photo): the cab's side window and the driver's door, two windows, a blank panel
# where the stairs are, then four windows
OFF_CAB = [bay(0.23, 0.82), bay(0.99, 1.52)]
OFF_LOWER = [bay(1.66, 2.70), bay(2.83, 3.72), bay(5.33, 6.22), bay(6.37, 7.41), bay(7.54, 8.11), bay(8.30, 8.66)]
STAIRS = bay(3.84, 5.22)     # the offside's windowless bay
DRIVER_DOOR = bay(0.95, 1.56)

# one set of pillars: an edge measured within 8 cm of one already placed is moved onto it (the upper deck's
# first, then the doors, then the windows). Two cuts a centimetre or two apart leave slivers the window
# corners' rounding runs over - and the real body's pillars line up from side to side anyway.
SNAP = 0.08


def snap_bays(groups):
    placed = []
    out = []
    for bays in groups:
        new = []
        for a, b in bays:
            pair = []
            for v in (a, b):
                near = [p for p in placed if abs(p - v) < SNAP]
                v = min(near, key=lambda p: abs(p - v)) if near else v
                placed.append(v); pair.append(v)
            new.append(tuple(pair))
        out.append(new)
    return out


UPPER_BAYS, NEAR_DOORS, OFF_CAB, NEAR_LOWER, OFF_LOWER = snap_bays([UPPER_BAYS, NEAR_DOORS, OFF_CAB, NEAR_LOWER, OFF_LOWER])
edges = set()
for a, b in UPPER_BAYS + NEAR_DOORS + NEAR_LOWER + OFF_CAB + OFF_LOWER:
    edges.add(round(a, 3)); edges.add(round(b, 3))
STATIONS = sorted(edges | {REAR_X, FRONT_X})

# the front (y across, + nearside; the model's front view)
FRONT = dict(
    screen_panes=[(-1.12, -0.02)],                   # the driver's only; the nearside half is the open bay
    screen_z=(1.74, 2.40),
    screen_bar=1.90,                                  # the bar across the screen's lower pane (LX271)
    upper_panes=[(-1.035, -0.05), (0.07, 1.03)],
    upper_z=(3.44, 4.07),
    dest_blind_box=(-0.60, 0.03, 2.71, 3.06),         # two black boxes on the cream: the destination,
    dest_number_box=(0.13, 0.62, 2.71, 3.06),         # the route number
    grille=(-0.80, 0.80, 0.77, 1.50),                 # the big black radiator grille
    headlamp=dict(y=0.99, z=1.03, r=0.085),
    indicator=dict(y=0.97, z=1.37, w=0.15, h=0.11),
    sidelight=dict(y=0.97, z=1.24, r=0.035),
    bumper=(0.44, 0.69),
    plate=(-0.27, 0.27, 0.50, 0.63),
)
FRONT['dest_blind'] = (FRONT['dest_blind_box'][0] + 0.04, FRONT['dest_blind_box'][1] - 0.04, FRONT['dest_blind_box'][2] + 0.04, FRONT['dest_blind_box'][3] - 0.04)
FRONT['dest_number'] = (FRONT['dest_number_box'][0] + 0.06, FRONT['dest_number_box'][1] - 0.06, FRONT['dest_number_box'][2] + 0.04, FRONT['dest_number_box'][3] - 0.04)
ROUTE = dict(en='STANLEY FORT', zh='赤柱炮台', number='14')   # as on the LX300 model

# the back: flat, round-cornered; the engine is at the front, so no engine box and no recess
REAR_UPPER_WINDOW = dict(y=0.73, z=(3.46, 3.87))   # the emergency exit
REAR_NUMBER = dict(y=0.21, z=(2.37, 2.58))
REAR_LOWER_WINDOW = dict(y=0.73, z=(1.61, 2.19))
REAR_PLATE = dict(y=0.28, z=(1.33, 1.45))
TAIL_LIGHTS = dict(y=1.00, z=(0.88, 1.32), w=0.11)   # amber over white over red, an upright unit each side
REAR_BUMPER = (0.33, 0.64)

LIVERIES = {
    # sampled off the photos, then (Norton): the cream brighter, the blue a little deeper
    'cmb': dict(lower=(0.012, 0.19, 0.53), upper=(0.88, 0.77, 0.47)),
}


def side_half_width(z):
    """upright sides with a slight tumblehome on the upper deck"""
    if z <= Z_UPPER_SILL:
        return WIDTH / 2
    t = (z - Z_UPPER_SILL) / (Z_CANTRAIL - Z_UPPER_SILL)
    return WIDTH / 2 - 0.02 * min(1.0, max(0.0, t))


def cross_section(roof_segments=8):
    import math
    right = [(side_half_width(z), z) for z in SIDE_LEVELS]
    y0 = side_half_width(Z_CANTRAIL)
    cy, cz = y0 - ROOF_CORNER, Z_CANTRAIL
    arc = [(cy + ROOF_CORNER * math.cos(math.pi / 2 * i / roof_segments), cz + ROOF_CORNER * math.sin(math.pi / 2 * i / roof_segments))
           for i in range(1, roof_segments + 1)]
    half = right + arc
    left = [(-y, z) for (y, z) in reversed(half)]
    return half + left
