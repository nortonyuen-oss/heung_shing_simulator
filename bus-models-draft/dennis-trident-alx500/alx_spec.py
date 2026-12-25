"""Dennis Trident, Citybus (城巴), three axles, Alexander ALX500 body, 12 m: a low-floor, rear-engined
double-decker, 1997 - 2002; the front door ahead of the front axle, the centre exit behind it; yellow, the
roof white, a red band low down with a blue skirt under it and a thin white line between; the windows flush
in black bands on both decks; the front's upper deck one black panel, the screen over the destination
display with the red C-arrows (C 字箭咀) at its ends; round lamps; red wheels.

Measured off the photos Norton sent (2026-12-26): 2309 (KN 3209) from the nearside front, 2106 (HN 4867) from
the offside front, each mapped with a perspective fit on its side (the body's corners, 4.38 m high at the roof's
edge), and KN 5992 face on. Norton's design notes (TRIDENT-ALX500-DESIGN.md, from the Transport Department's
table) set the length, 11.984 m, and the axles: the front overhang 2.414 m, 6.45 m on to the middle of the rear
pair (the photos put the pair 1.52 - 1.60 m apart, and the front axle 2.2 - 2.3 m back: the notes' 2.41 is
used). Both sides agree on the upper deck's eight bays (pillars 1.5 - 1.7, 3.2 - 3.3, 4.8, 6.4 - 6.5, 7.2 - 7.3,
8.7 - 8.9, 10.3 - 10.6); the lower windows 1.42 - 2.34 m, the upper 3.3 - 4.29, the red band 0.68 - 1.10 m.
The back from the notes (no lower-deck window over the engine and air-con: HK spec; round indicators, as
Dennis's) and the 2106 model's: the upper window small and high, the route number under it, the lamps in
round stacks on the corners.

Units: metres. Axes: X along the bus, front at +X; Y across, the nearside (kerb side, the doors) at +Y;
Z up from the road.
"""
LIVERY_ARG = 'ctb'
KMB = False
ALX = True

LENGTH = 11.98
WIDTH = 2.50
HEIGHT = 4.40

FRONT_X = LENGTH / 2
REAR_X = -LENGTH / 2


def X(d):
    """distance back from the front (as measured off the side view) to the model's X"""
    return FRONT_X - d


def bay(d0, d1):
    return (X(d1), X(d0))


AXLES = [X(2.41), X(8.10), X(9.62)]          # the front, the driven axle, the tag axle behind it
FRONT_AXLE_X, REAR_AXLE_X = AXLES[0], AXLES[-1]
DRIVEN_AXLE_X = AXLES[1]

WHEEL_RADIUS = 0.49
TYRE_WIDTH = 0.28
ARCH_RADIUS = 0.57

BODY_BOTTOM = 0.26
ROOF_CORNER = 0.10
ROOF_CORNER_Y = 0.28
FRONT_ROUND = 0.26           # the ALX500's front corners well rounded, the glass and the black panel wrapping them
REAR_ROUND = 0.16
FRONT_DOME = 0.24            # the ALX500's front: the roof's edge curving down into the black panel
FRONT_DOME_X = 0.36
REAR_DOME = 0.20
REAR_DOME_X = 0.30

# side heights (the horizontal loop cuts)
Z_SKIRT = 0.34
Z_BLUE = 0.68                # blue below, red to Z_RED, yellow above (2309, 2106)
Z_RED = 1.08
Z_LOWER_BAND = (1.38, 2.38)  # the black band the lower windows sit in
Z_LOWER_SILL = 1.42
Z_LOWER_HEAD = 2.34
Z_DOOR_HEAD = 2.38
Z_LIVERY = Z_RED
Z_UPPER_BAND = (3.27, 4.30)  # the upper windows' band, up to the roof's edge; the roof white above it
Z_UPPER_SILL = 3.32
Z_UPPER_HEAD = 4.26
Z_CANTRAIL = 4.31
SIDE_LEVELS = [BODY_BOTTOM, Z_SKIRT, Z_BLUE, Z_RED, Z_LOWER_BAND[0], Z_LOWER_SILL, Z_LOWER_HEAD, Z_LOWER_BAND[1],
               Z_UPPER_BAND[0], Z_UPPER_SILL, Z_UPPER_HEAD, Z_UPPER_BAND[1], Z_CANTRAIL]
PINSTRIPE = (Z_BLUE - 0.012, Z_BLUE + 0.012)   # the white line between the red and the blue (KN 5992)
STRIPE = (1.30, 1.36)        # (not painted: where the panel joints stop)
STRIPE_RISE = dict(d=(10.28, 10.48), z=(1.64, 1.72))

# upper deck: eight bays, the first wrapping the front corner, the same both sides
UPPER_BAYS = [bay(0.12, 1.55), bay(1.67, 3.18), bay(3.30, 4.74), bay(4.86, 6.38), bay(6.50, 7.18), bay(7.30, 8.76),
              bay(8.88, 10.34), bay(10.46, 11.70)]
# lower deck, nearside (2309): the front door, one long window to the centre exit, then four windows
NEAR_DOORS = [bay(0.36, 1.59), bay(4.43, 5.76)]
NEAR_LOWER = [bay(1.71, 4.31), bay(5.88, 7.15), bay(7.27, 8.75), bay(8.87, 10.20), bay(10.32, 11.08)]
NEAR_NUMBER = None
# lower deck, offside (2106): the cab window, then the glazing in one run (the stairs behind it), a small
# window by itself at the back corner
OFF_CAB = [bay(0.10, 1.15)]
OFF_LOWER = [bay(1.49, 3.17), bay(3.29, 4.83), bay(4.95, 5.69), bay(5.81, 7.38), bay(7.50, 9.05), bay(9.17, 10.57),
             bay(10.69, 11.32)]
STAIRS = bay(1.40, 3.20)
# the engine's grilles on the back corners, high on the lower deck, black, louvred (2309, 2106)
REAR_INTAKE = dict(x=bay(11.42, 11.82), z=(1.78, 2.58))
# and the radiator's, low on the offside corner (the 2106 model)
REAR_LOW_INTAKE = dict(x=bay(11.40, 11.84), z=(0.76, 1.24))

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
# offside the run behind the cab (the cab window and the small one at the back stand by themselves)
NEAR_BANDS = [NEAR_LOWER[0], (NEAR_LOWER[-1][0], NEAR_LOWER[1][1])]
OFF_BANDS = [(OFF_LOWER[-2][0], OFF_LOWER[0][1])]
UPPER_BAND = (UPPER_BAYS[-1][0], UPPER_BAYS[0][1])
edges = set()
for a, b in UPPER_BAYS + NEAR_DOORS + NEAR_LOWER + OFF_CAB + OFF_LOWER + NEAR_BANDS + OFF_BANDS + [REAR_INTAKE['x'], REAR_LOW_INTAKE['x']]:
    edges.add(round(a, 3)); edges.add(round(b, 3))
STATIONS = sorted(edges | {REAR_X, FRONT_X})

# the front (y across, + nearside), KN 5992 face on, 2309 and 2106 at an angle
FRONT = dict(
    screen_panes=[(-1.16, -0.02), (0.02, 1.16)],     # the windscreen, deep, two panes
    screen_z=(1.22, 2.28),
    screen_bar=None,
    upper_panes=[(-1.14, -0.02), (0.02, 1.14)],      # the upper screen, two panes, a thin pillar
    upper_z=(3.22, 4.24),
    black=(-1.19, 1.19, 2.39, 4.30),                 # the black panel the upper screen and the display sit in, round the corners
    screen_black=(1.16, 2.33),                       # the windscreen's black surround, round the corners to the door
    dest_box=(-1.14, 1.14, 2.45, 3.15),              # the display right across, the C-arrows at its ends
    grille=None,
    headlamps=[0.95],                                # one round lamp a side, in the red
    headlamp=dict(z=0.76, r=0.085),
    indicator=dict(y=1.12, z=0.90, w=0.08, h=0.07),
    bumper=(0.24, 0.66),                             # the blue, the bumper's panel
    vent=(-0.40, 0.40, 1.00, 1.02),
    plate=(-0.27, 0.27, 0.32, 0.44),                 # on the blue, one line
    arrows=[(-1.10, -0.86), (0.86, 1.10)],           # the red C-arrows, in the display's ends
    arrow_z=(2.58, 3.02),
)
FRONT['dest_blind'] = (-0.82, 0.30, 2.50, 3.10)
FRONT['dest_number'] = (0.34, 0.82, 2.50, 3.10)
ROUTE = dict(en='Discovery Park', zh='愉景新城', number='930')   # as on 2309
PLATE = 'KN 3209'
FLEET = '2309'

# the back: flat, round-cornered; the window high on the upper deck, the route number under it, no window on
# the lower deck (the engine and the air-con behind it), the engine's door below, round lamps in a stack each side
REAR_UPPER_WINDOW = dict(y=0.78, z=(3.58, 4.16))
REAR_NUMBER = dict(y=0.28, z=(3.18, 3.42))
REAR_LOWER_WINDOWS = []
REAR_LOWER_Z = (1.98, 2.36)
REAR_PLATE = dict(y=0.26, z=(0.36, 0.50))          # yellow, one line, on the blue
ENGINE_DOOR = dict(y=0.82, z=(0.62, 1.86))
TAIL_LIGHTS = dict(y=1.06, z=(0.74, 1.42), w=0.10, r=0.075)   # three round lamps a side: amber, red, red
REAR_BUMPER = (0.26, 0.66)
REAR_BADGE = 'DENNIS'

LIVERIES = {
    # Citybus: a strong yellow; the red and the blue as on the Olympian
    'ctb': dict(lower=(0.90, 0.48, 0.0), upper=(0.90, 0.48, 0.0), roof=(0.82, 0.83, 0.83),
                red=(0.70, 0.015, 0.02), band=(0.012, 0.16, 0.50), lettering=(0.70, 0.015, 0.02),
                route=ROUTE, plate=PLATE, fleet=FLEET, blind=(240, 240, 232), number=(190, 230, 40)),
}
# the Citybus mark on the yellow behind the centre exit (2309), and on the offside the same height (2106)
CTB_LOGO = dict(d=(6.00, 7.10), z=(1.12, 1.38))
CTB_REAR_LOGO = dict(y=0.60, z=(2.30, 2.60))
KMB_LOGO = CTB_LOGO
# kept for the shared build (the Condor's liveries use them)
NWFB_LIVERY = Z_RED
NWFB_LOGO = CTB_LOGO
WHITE_BAND = (2.34, 2.54)
WHITE_SKIRT = (0.28, 0.44)
WHITE_LETTERING = CTB_LOGO
SIDE_LETTERING = CTB_LOGO
FLEETNAME = dict(d=(1.30, 2.45), z=(2.40, 2.50))
SIDE_FLEET = dict(d=(0.14, 0.44), z=(3.10, 3.20))   # the fleet number, small and dark, under the upper deck's first bay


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
