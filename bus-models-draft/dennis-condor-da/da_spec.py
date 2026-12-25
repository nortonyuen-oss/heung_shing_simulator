"""Dennis Condor, China Motor Bus DA class (DA1, 1982 - CMB's first air-conditioned double-decker): a rear-
engined three-axle double-decker with a Duple Metsec body, the front door ahead of the front axle, a centre exit
ahead of the rear bogie; cream above, blue below, a white stripe along the lower deck, the purple 空調巴士 / Air
Conditioned Bus lettering; the windows set in black bands.

Measured off the photos Norton sent (2026-12-25): a side-on photo of the DA35 model (the OFFSIDE), the DA1 and
DA9 models from the nearside front, DA3 and DA13 from behind. The side view's two scales, from the length
(11.3 m) and the height (4.38 m), agree to within 1 % (117.4 and 116.4 px a metre). The NEARSIDE comes from the
DA9 photo: its seven upper-deck pillars (the same both sides) fix a perspective map, good to 5 cm, which puts
the three axles 2.27, 7.26 and 8.99 m back from the front (the side view: 2.30, 7.35, 9.00) and the back at
11.35 m - so the length holds too.

Units: metres. Axes: X along the bus, front at +X; Y across, the nearside (kerb side, the doors) at +Y;
Z up from the road.
"""

LENGTH = 11.30
WIDTH = 2.50
HEIGHT = 4.38

FRONT_X = LENGTH / 2
REAR_X = -LENGTH / 2


def X(d):
    """distance back from the front (as measured off the side view) to the model's X"""
    return FRONT_X - d


def bay(d0, d1):
    return (X(d1), X(d0))


AXLES = [X(2.29), X(7.32), X(8.99)]          # the front, the driven axle, the tag axle behind it
FRONT_AXLE_X, REAR_AXLE_X = AXLES[0], AXLES[-1]
DRIVEN_AXLE_X = AXLES[1]

WHEEL_RADIUS = 0.50
TYRE_WIDTH = 0.28
ARCH_RADIUS = 0.58

BODY_BOTTOM = 0.26
ROOF_CORNER = 0.23           # the roof's edge, up (Norton: 個頂唔掂 - the DA1 and DA9 models' roofs curve wide and soft)
ROOF_CORNER_Y = 0.55         # and across: an ellipse, not a quarter circle
FRONT_ROUND = 0.14
REAR_ROUND = 0.15
FRONT_DOME = 0.30            # the roof's front edge, rounded (side view): up
FRONT_DOME_X = 0.55          # and back along the roof - an ellipse, as the models' soft domes
REAR_DOME = 0.34
REAR_DOME_X = 0.48

# side heights (the horizontal loop cuts)
Z_SKIRT = 0.32
Z_LOWER_BAND = (1.52, 2.34)  # the black band the lower windows sit in
Z_LOWER_SILL = 1.57          # lower-deck windows (side photo: 1.57 to 2.29)
Z_LOWER_HEAD = 2.29
Z_DOOR_HEAD = 2.34           # the doors and the cab window: to the band's top
Z_LIVERY = 2.52              # blue below, cream above
Z_UPPER_BAND = (3.36, 4.12)
Z_UPPER_SILL = 3.41
Z_UPPER_HEAD = 4.09
Z_CANTRAIL = 4.15
SIDE_LEVELS = [BODY_BOTTOM, Z_SKIRT, Z_LOWER_BAND[0], Z_LOWER_SILL, Z_LOWER_HEAD, Z_LOWER_BAND[1],
               Z_LIVERY, Z_UPPER_BAND[0], Z_UPPER_SILL, Z_UPPER_HEAD, Z_UPPER_BAND[1], Z_CANTRAIL]
STRIPE = (1.38, 1.46)        # the white stripe along the lower deck and across the front
STRIPE_RISE = dict(d=(10.28, 10.48), z=(1.64, 1.72))   # behind the last window it steps up, under the intake (DA1, DA9)

# upper deck: seven bays, the same both sides (DA35's side; DA9 agrees)
UPPER_BAYS = [bay(0.38, 1.51), bay(1.70, 3.14), bay(3.32, 4.75), bay(4.93, 6.37), bay(6.55, 7.99), bay(8.17, 9.60), bay(9.77, 10.71)]
# lower deck, nearside (DA9): the front door behind the front panel, a small window with the route number in
# it, the window over the front wheel, the centre exit, three windows and a short one to the back
NEAR_DOORS = [bay(0.36, 1.02), bay(3.46, 4.50)]
NEAR_LOWER = [bay(1.14, 1.61), bay(1.76, 3.14), bay(4.72, 6.38), bay(6.54, 8.03), bay(8.14, 9.61), bay(9.78, 10.24)]
NEAR_NUMBER = dict(x=bay(1.20, 1.55), z=(1.80, 2.05))     # the route number in the small window
# lower deck, offside (DA35): the cab window, a window over the front wheel, a blank panel where the stairs
# are, then three windows and a short one
OFF_CAB = [bay(0.34, 1.25)]
OFF_LOWER = [bay(1.66, 3.13), bay(4.92, 6.35), bay(6.56, 7.96), bay(8.18, 9.63), bay(9.79, 10.20)]
STAIRS = bay(3.13, 4.92)
# the air-conditioning's grilles high on both back corners, black
REAR_INTAKE = dict(x=bay(10.56, 11.03), z=(1.86, 2.74))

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
# the black bands, from the first window of a run to its last (nearside: the small window to the front
# wheel's; the centre exit to the back. offside: the cab to the stairs; the stairs to the back but the last)
NEAR_BANDS = [(NEAR_LOWER[1][0], NEAR_LOWER[0][1]), (NEAR_LOWER[5][0], NEAR_LOWER[2][1])]
OFF_BANDS = [(OFF_LOWER[0][0], OFF_CAB[0][1]), (OFF_LOWER[3][0], OFF_LOWER[1][1])]
UPPER_BAND = (UPPER_BAYS[-1][0], UPPER_BAYS[0][1])
edges = set()
for a, b in UPPER_BAYS + NEAR_DOORS + NEAR_LOWER + OFF_CAB + OFF_LOWER + NEAR_BANDS + OFF_BANDS + [REAR_INTAKE['x']]:
    edges.add(round(a, 3)); edges.add(round(b, 3))
STATIONS = sorted(edges | {REAR_X, FRONT_X})

# the front (y across, + nearside), from the DA1 and DA9 photos
FRONT = dict(
    screen_panes=[(-1.13, -0.02), (0.02, 1.13)],     # the windscreen, two panes
    screen_z=(1.55, 2.38),
    screen_bar=1.84,
    upper_panes=[(-1.08, 1.08)],                     # one wide pane (DA1, DA9)
    upper_z=(3.40, 4.08),
    dest_box=(-0.78, 0.78, 2.62, 2.98),              # one black box: the destination, then the number
    grille=(-0.66, 0.66, 0.60, 0.98),
    headlamps=[0.80, 0.98],                          # two round lamps a side
    headlamp=dict(z=0.80, r=0.068),
    indicator=dict(y=1.15, z=0.80, w=0.08, h=0.13),
    bumper=(0.26, 0.50),
    vent=(-0.85, -0.10, 1.16, 1.24),
    plate=(0.46, 0.76, 1.02, 1.26),                  # nearly square, two lines
)
FRONT['dest_blind'] = (-0.73, 0.02, 2.66, 2.94)
FRONT['dest_number'] = (0.10, 0.73, 2.66, 2.94)
ROUTE = dict(en='WAN CHAI FERRY', zh='灣仔碼頭', number='543')   # as on the DA1 model
PLATE = 'EM 8539'
FLEET = 'DA1'

# the back: flat, round-cornered; two dark windows over the engine; from DA13's back
REAR_UPPER_WINDOW = dict(y=0.78, z=(3.42, 4.00))
REAR_NUMBER = dict(y=0.25, z=(3.00, 3.28))
REAR_LOWER_WINDOWS = [(-0.82, -0.06), (0.06, 0.82)]
REAR_LOWER_Z = (1.50, 2.22)
REAR_PLATE = dict(y=0.17, z=(2.38, 2.66))          # yellow, two lines
ENGINE_DOOR = dict(y=0.72, z=(0.34, 1.20))
TAIL_LIGHTS = dict(y=1.06, z=(0.45, 0.92), w=0.10)  # amber over red over red, a stack each side
REAR_BUMPER = (0.22, 0.40)

LETTERING = (0.17, 0.07, 0.40)                     # the purple of 空調巴士 (deep enough to read at sprite size)
LIVERIES = {
    'cmb': dict(lower=(0.012, 0.19, 0.53), upper=(0.88, 0.77, 0.47),   # the LX's
                lettering=LETTERING, route=ROUTE, plate=PLATE, fleet=FLEET),
    # DA16's white (photo of the DA16 model): white all over, a sea-blue band over the lower deck's windows and
    # round the skirt, AIR-CONDITIONED BUS 空調巴士 in teal capitals, no swooshes, no white stripe
    'white': dict(lower=(0.80, 0.82, 0.82), upper=(0.80, 0.82, 0.82), band=(0.010, 0.42, 0.62),
                  lettering=(0.0, 0.30, 0.36), route=dict(en='CAUSEWAY BAY', zh='銅鑼灣', number='592'),
                  plate='EV 1394', fleet='DA16'),
}
# New World First Bus (from Norton's photos of DA15, DA26, DA43, DA49, DA56, DA81 after 1998): the same Condors in
# NWFB's colours - the roof green above the upper windows, white, orange below the lower windows (the front and
# the back white), a green skirt all round; amber blinds; the 新巴 logo high on the front and low behind the door
LIVERIES['nwfb'] = dict(lower=(0.82, 0.14, 0.004), upper=(0.80, 0.82, 0.82), roof=(0.0, 0.24, 0.10),
                        band=(0.0, 0.24, 0.10), route=dict(en='North Point', zh='北角', number='23'),
                        plate='EV 9176', fleet='DA26', blind=(255, 196, 40), lettering=(0.0, 0.24, 0.10))
NWFB_LIVERY = 1.52                 # orange below: the lower windows' band's foot
NWFB_LOGO = dict(d=(1.30, 3.00), z=(0.92, 1.36))   # the side, on the orange behind the front door
WHITE_BAND = (2.34, 2.54)          # over the lower deck's window band, the fleet name in it
WHITE_SKIRT = (0.26, 0.44)
WHITE_LETTERING = dict(d=(0.80, 5.60), z=(2.70, 3.18))   # front half only (DA16)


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

# the lettering on the cream band, both sides, reading the same way on each (DA1 model): purple swooshes at the
# ends, 空調巴士 and Air Conditioned Bus between
SIDE_LETTERING = dict(d=(0.45, 10.60), z=(2.60, 3.32))
FLEETNAME = dict(d=(1.30, 2.45), z=(2.38, 2.50))        # China Motor Bus, small, over the front door's bay
SIDE_FLEET = dict(d=(0.45, 0.80), z=(2.40, 2.49))
