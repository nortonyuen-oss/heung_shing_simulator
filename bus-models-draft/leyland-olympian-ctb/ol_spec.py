"""Leyland Olympian, Citybus (城巴), three axles, Alexander RH body, 12 m class: a rear-engined double-decker,
the front door ahead of the front axle, a centre exit behind it; yellow, the roof white, a red band low down
with a blue skirt under it and a thin white line between; the red C-arrow (C 字箭咀) either side of the route
box; red wheels. The windows set in black bands.

Measured off the photos Norton sent (2026-12-25): 686 (HU 9720) from the nearside front and 333 (FG 4101) from
the offside front, each mapped with a perspective fit on its side (the corners of the body, 12 m long, 4.4 m
high). 686 puts the axles 2.24, 8.09 and 9.66 m back from the front, 333 2.02, 8.01 and 9.54; the doors
0.19 - 1.45 and 3.39 - 4.72; the red band 0.49 - 0.83 m up, the lower windows' band 1.26 - 2.36 and the upper
3.23 - 4.27. The back is not in the photos (19, 889 and 179 are other bodies): it is an Olympian's engine
back, with the Citybus name on it as on 19 and 889.

Units: metres. Axes: X along the bus, front at +X; Y across, the nearside (kerb side, the doors) at +Y;
Z up from the road.
"""
import sys as _sys
LIVERY_ARG = _sys.argv[_sys.argv.index('--livery') + 1] if '--livery' in _sys.argv else 'ctb'
KMB = LIVERY_ARG == 'kmb'
# KMB's (九巴, Norton's photos 2026-12-25: 80 GK 9754 nearside, 36 GK 3578 offside, 6 GK 3895, 93A GK 9141;
# 39A and 49X from behind): the same Alexander RH body on the 11 m three-axle Olympian, mapped the same way -
# both sides put the axles 1.97 - 2.12, 6.92 - 6.95 and 8.53 - 8.56 m back, the bogie 1.6 m; seven upper bays

LENGTH = 11.90
WIDTH = 2.50
HEIGHT = 4.42

FRONT_X = LENGTH / 2
REAR_X = -LENGTH / 2


def X(d):
    """distance back from the front (as measured off the side view) to the model's X"""
    return FRONT_X - d


def bay(d0, d1):
    return (X(d1), X(d0))


AXLES = [X(2.15), X(8.05), X(9.60)]          # the front, the driven axle, the tag axle behind it
FRONT_AXLE_X, REAR_AXLE_X = AXLES[0], AXLES[-1]
DRIVEN_AXLE_X = AXLES[1]

WHEEL_RADIUS = 0.50
TYRE_WIDTH = 0.28
ARCH_RADIUS = 0.58

BODY_BOTTOM = 0.28
ROOF_CORNER = 0.20
ROOF_CORNER_Y = 0.45
FRONT_ROUND = 0.12
REAR_ROUND = 0.15
FRONT_DOME = 0.22            # the Alexander's front: upright, the roof's edge rounded tighter than the Condor's
FRONT_DOME_X = 0.40
REAR_DOME = 0.30
REAR_DOME_X = 0.42

# side heights (the horizontal loop cuts)
Z_SKIRT = 0.34
Z_BLUE = 0.50                # blue below, red to Z_RED, yellow above (686, 333)
Z_RED = 0.86
Z_LOWER_BAND = (1.26, 2.34)  # the black band the lower windows sit in
Z_LOWER_SILL = 1.31
Z_LOWER_HEAD = 2.29
Z_DOOR_HEAD = 2.36
Z_LIVERY = Z_RED
Z_UPPER_BAND = (3.24, 4.20)  # the upper windows' band; the roof white above it
Z_UPPER_SILL = 3.29
Z_UPPER_HEAD = 4.15
Z_CANTRAIL = 4.22
SIDE_LEVELS = [BODY_BOTTOM, Z_SKIRT, Z_BLUE, Z_RED, Z_LOWER_BAND[0], Z_LOWER_SILL, Z_LOWER_HEAD, Z_LOWER_BAND[1],
               Z_UPPER_BAND[0], Z_UPPER_SILL, Z_UPPER_HEAD, Z_UPPER_BAND[1], Z_CANTRAIL]
PINSTRIPE = (Z_BLUE - 0.012, Z_BLUE + 0.012)   # the white line between the red and the blue
STRIPE = (1.10, 1.18)        # (not painted on this bus: the panel joints stop under it)
STRIPE_RISE = dict(d=(10.28, 10.48), z=(1.64, 1.72))

# upper deck: six long bays, the same both sides (686's nearside; 333 agrees)
UPPER_BAYS = [bay(0.28, 1.95), bay(2.08, 3.83), bay(3.96, 5.71), bay(5.84, 7.59), bay(7.72, 9.47), bay(9.60, 11.30)]
# lower deck, nearside (686): the front door, a long window over the front wheel, the centre exit, three windows
NEAR_DOORS = [bay(0.20, 1.42), bay(3.40, 4.66)]
NEAR_LOWER = [bay(1.55, 3.28), bay(4.80, 6.60), bay(6.73, 8.53), bay(8.66, 10.40)]
NEAR_NUMBER = None
# lower deck, offside (333): the cab window, a blank panel where the stairs are, then four windows
OFF_CAB = [bay(0.30, 1.22)]
OFF_LOWER = [bay(3.32, 5.05), bay(5.18, 6.91), bay(7.04, 8.77), bay(8.90, 10.40)]
STAIRS = bay(1.22, 3.32)
# the engine's air intakes on the back corners, low on the lower deck, black
REAR_INTAKE = dict(x=bay(10.62, 11.22), z=(1.40, 2.20))

if KMB:
    LENGTH = 11.00
    FRONT_X, REAR_X = LENGTH / 2, -LENGTH / 2
    AXLES = [X(2.05), X(6.93), X(8.55)]
    FRONT_AXLE_X, REAR_AXLE_X = AXLES[0], AXLES[-1]
    DRIVEN_AXLE_X = AXLES[1]
    REAR_DOME_X = 0.36
    Z_BLUE = -1.0                # no blue: cream down to the red skirt
    Z_RED = 0.65
    Z_LIVERY = Z_RED
    Z_LOWER_BAND = (1.38, 2.32)
    Z_LOWER_SILL = 1.42
    Z_LOWER_HEAD = 2.28
    Z_DOOR_HEAD = 2.36
    SIDE_LEVELS = [BODY_BOTTOM, Z_SKIRT, Z_RED, Z_LOWER_BAND[0], Z_LOWER_SILL, Z_LOWER_HEAD, Z_LOWER_BAND[1],
                   Z_UPPER_BAND[0], Z_UPPER_SILL, Z_UPPER_HEAD, Z_UPPER_BAND[1], Z_CANTRAIL]
    PINSTRIPE = None
    UPPER_BAYS = [bay(0.22, 1.32), bay(1.43, 2.91), bay(3.03, 4.50), bay(4.62, 6.14), bay(6.25, 7.82), bay(7.92, 9.44), bay(9.54, 10.58)]
    NEAR_DOORS = [bay(0.18, 0.80), bay(3.25, 4.31)]
    NEAR_LOWER = [bay(0.90, 1.43), bay(1.51, 2.98), bay(4.63, 6.14), bay(6.26, 7.70), bay(7.82, 9.38), bay(9.50, 10.05)]
    OFF_CAB = [bay(0.20, 1.10)]
    OFF_LOWER = [bay(1.49, 2.18), bay(3.83, 4.55), bay(4.68, 6.13), bay(6.25, 7.77), bay(7.90, 9.45), bay(9.54, 10.10)]
    STAIRS = bay(2.18, 3.83)
    REAR_INTAKE = dict(x=bay(10.40, 10.82), z=(1.95, 2.45))   # the louvred vent high on the back corners (80, 36)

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
# the black bands: nearside the window between the doors alone, then the run behind the centre exit;
# offside the run behind the stairs (the cab window stands by itself)
NEAR_BANDS = [NEAR_LOWER[0], (NEAR_LOWER[-1][0], NEAR_LOWER[1][1])]
OFF_BANDS = [(OFF_LOWER[-1][0], OFF_LOWER[0][1])]
UPPER_BAND = (UPPER_BAYS[-1][0], UPPER_BAYS[0][1])
if KMB:   # KMB's windows each in its own rubber, cream pillars between: no black bands
    NEAR_BANDS, OFF_BANDS, UPPER_BAND = [], [], None
edges = set()
for a, b in UPPER_BAYS + NEAR_DOORS + NEAR_LOWER + OFF_CAB + OFF_LOWER + NEAR_BANDS + OFF_BANDS + [REAR_INTAKE['x']]:
    edges.add(round(a, 3)); edges.add(round(b, 3))
STATIONS = sorted(edges | {REAR_X, FRONT_X})

# the front (y across, + nearside), from 333 and 686 face on
FRONT = dict(
    screen_panes=[(-1.14, -0.02), (0.02, 1.14)],     # the windscreen, deep, two panes
    screen_z=(1.24, 2.38),
    screen_bar=None,
    upper_panes=[(-1.10, -0.03), (0.03, 1.10)],      # two panes, a pillar between
    upper_z=(3.30, 4.14),
    dest_box=(-0.78, 0.78, 2.56, 3.18),              # one black box: CITYBUS and the place on the left, the number right
    grille=(-0.48, 0.48, 0.60, 0.82),                # in the red band, between the lamps
    headlamps=[0.62, 1.00],                          # one oblong lamp a side, y from - to
    headlamp=dict(z=0.71, h=0.15),
    indicator=dict(y=1.13, z=0.71, w=0.09, h=0.12),
    bumper=(0.28, 0.50),
    vent=(-0.55, 0.55, 1.00, 1.08),
    plate=(-0.05, 0.40, 0.34, 0.48),                 # on the blue, one line
    arrows=[(-1.18, -0.84), (0.84, 1.18)],           # the red C-arrows either side of the box
    arrow_z=(2.66, 3.06),
)
FRONT['dest_blind'] = (-0.73, 0.05, 2.60, 3.14)
FRONT['dest_number'] = (0.12, 0.73, 2.60, 3.14)
ROUTE = dict(en='Causeway Bay', zh='銅鑼灣', number='969')   # as on 686
PLATE = 'HU 9720'
FLEET = '686'

if KMB:   # 36 face on: the box, the windscreen higher, a louvred panel, the round lamps in a black band, the red bumper
    FRONT = dict(
        screen_panes=[(-1.14, -0.02), (0.02, 1.14)],
        screen_z=(1.42, 2.37),
        screen_bar=None,
        upper_panes=[(-1.10, -0.03), (0.03, 1.10)],
        upper_z=(3.36, 4.12),
        dest_box=(-0.80, 0.80, 2.59, 3.24),
        grille=(-0.50, 0.50, 0.58, 0.90),
        headlamps=[0.80],
        headlamp=dict(z=0.74, r=0.085),
        indicator=dict(y=1.07, z=0.74, w=0.09, h=0.12),
        bumper=(0.28, 0.48),
        vent=(-0.62, 0.62, 0.99, 1.24),
        plate=(-0.05, 0.42, 0.33, 0.46),
        band=(0.52, 0.96),                           # the black band right across, the lamps and grille in it
    )
    FRONT['dest_blind'] = (-0.75, 0.10, 2.63, 3.20)
    FRONT['dest_number'] = (0.18, 0.75, 2.63, 3.20)
    ROUTE = dict(en='MEI LAM', zh='美林', number='80')      # as on GK 9754
    PLATE = 'GK 9754'
    FLEET = 'S3BL'

# the back: flat, round-cornered; the window up top, the engine's door below, the Citybus name over it
REAR_UPPER_WINDOW = dict(y=0.85, z=(3.36, 4.04))
REAR_NUMBER = dict(y=0.25, z=(3.00, 3.24))
REAR_LOWER_WINDOWS = [(-0.80, 0.80)]
REAR_LOWER_Z = (1.84, 2.30)
REAR_PLATE = dict(y=0.26, z=(0.36, 0.50))          # yellow, one line, on the blue
ENGINE_DOOR = dict(y=0.80, z=(0.56, 1.50))
TAIL_LIGHTS = dict(y=1.08, z=(0.56, 1.06), w=0.10)
REAR_BUMPER = (0.28, 0.50)
REAR_BADGE = 'LEYLAND'
if KMB:   # 39A, 49X: the window up top with a dark marker each side, the number box, the lower window, the engine's
    # door with louvres, the tall lamps either side of it, the plate yellow over the engine
    REAR_UPPER_WINDOW = dict(y=0.82, z=(3.52, 4.08))
    REAR_NUMBER = dict(y=0.26, z=(2.44, 2.74))
    REAR_LOWER_WINDOWS = [(-0.78, 0.78)]
    REAR_LOWER_Z = (1.76, 2.32)
    REAR_PLATE = dict(y=0.17, z=(1.30, 1.56))
    ENGINE_DOOR = dict(y=0.92, z=(0.70, 1.62))
    TAIL_LIGHTS = dict(y=1.06, z=(0.68, 1.10), w=0.10)
    REAR_BUMPER = (0.28, 0.48)
    REAR_MARKERS = dict(y=1.04, z=(3.48, 3.88))

LIVERIES = {
    # Citybus: a strong yellow; the red and the blue as 686's
    'ctb': dict(lower=(0.90, 0.53, 0.0), upper=(0.90, 0.53, 0.0), roof=(0.80, 0.82, 0.82),
                red=(0.70, 0.015, 0.02), band=(0.012, 0.16, 0.50), lettering=(0.70, 0.015, 0.02),
                route=ROUTE, plate=PLATE, fleet=FLEET, blind=(240, 240, 232), number=(190, 230, 40)),
}
LIVERIES['kmb'] = dict(lower=(0.78, 0.68, 0.33), upper=(0.78, 0.68, 0.33), roof=(0.42, 0.02, 0.025), red=(0.42, 0.02, 0.025),
                       band=(0.42, 0.02, 0.025), lettering=(0.60, 0.03, 0.04), route=ROUTE, plate=PLATE, fleet=FLEET,
                       blind=(240, 240, 232), number=(240, 240, 232))
KMB_LOGO = dict(d=(3.40, 4.70), z=(2.68, 3.22))   # 九巴 KMB and 九巴服務 日日進步, red, on the panel between the decks
# the Citybus mark on the yellow behind the centre exit (686), and on the offside the same height (333)
CTB_LOGO = dict(d=(4.95, 6.35), z=(0.98, 1.30))
CTB_REAR_LOGO = dict(y=0.62, z=(1.10, 1.40))
# kept for the shared build (the Condor's liveries use them)
NWFB_LIVERY = Z_RED
NWFB_LOGO = CTB_LOGO
WHITE_BAND = (2.34, 2.54)
WHITE_SKIRT = (0.28, 0.44)
WHITE_LETTERING = CTB_LOGO
SIDE_LETTERING = CTB_LOGO
FLEETNAME = dict(d=(1.30, 2.45), z=(2.40, 2.50))
SIDE_FLEET = dict(d=(0.10, 0.40), z=(3.06, 3.16))   # the fleet number, small and dark, under the upper deck's first bay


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
    cy, cz = y0 - ROOF_CORNER_Y, Z_CANTRAIL
    arc = [(cy + ROOF_CORNER_Y * math.cos(math.pi / 2 * i / roof_segments), cz + ROOF_CORNER * math.sin(math.pi / 2 * i / roof_segments))
           for i in range(1, roof_segments + 1)]
    half = right + arc
    left = [(-y, z) for (y, z) in reversed(half)]
    return half + left
