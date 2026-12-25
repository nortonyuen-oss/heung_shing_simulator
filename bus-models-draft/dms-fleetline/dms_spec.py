"""Daimler Fleetline CRL6, London Transport DMS (Park Royal / MCW body): the 「倫敦寶」 that China Motor Bus
bought second-hand and ran in Hong Kong as its XF class.

Overall sizes: the type's published ones (30 ft 10 in long, 8 ft 2.5 in wide, 14 ft 4.5 in high, 16 ft 3 in
wheelbase). Everything else was measured off the four-view drawing and the photos Norton sent (the drawing's
horizontal scale taken from the length, its vertical scale from the height; the axles it shows then fall
4.95 m apart, the published wheelbase). Units: metres. Axes: X along the bus, front at +X; Y across, the
nearside (kerb side, the doors) at +Y; Z up from the road.
"""

LENGTH = 9.40
WIDTH = 2.50
HEIGHT = 4.38
WHEELBASE = 4.953
FRONT_OVERHANG = 2.18

FRONT_X = LENGTH / 2
REAR_X = -LENGTH / 2
FRONT_AXLE_X = FRONT_X - FRONT_OVERHANG
REAR_AXLE_X = FRONT_AXLE_X - WHEELBASE

WHEEL_RADIUS = 0.51
TYRE_WIDTH = 0.28
ARCH_RADIUS = 0.61

BODY_BOTTOM = 0.33
ROOF_CORNER = 0.38
FRONT_ROUND = 0.10
REAR_ROUND = 0.10

# side heights (the horizontal loop cuts)
Z_SKIRT = 0.55
Z_LOWER_SILL = 1.50          # lower-deck window bottom (high and shallow on a DMS)
Z_LOWER_HEAD = 2.20          # lower-deck window top
Z_DOOR_HEAD = 2.30           # doors' and the cab window's top
Z_LIVERY = 2.45              # CMB: blue below, cream above
Z_UPPER_SILL = 3.27
Z_UPPER_HEAD = 3.95
Z_CANTRAIL = 4.00
SIDE_LEVELS = [BODY_BOTTOM, Z_SKIRT, Z_LOWER_SILL, Z_LOWER_HEAD, Z_DOOR_HEAD, Z_LIVERY, Z_UPPER_SILL, Z_UPPER_HEAD, Z_CANTRAIL]


def X(d):
    """distance back from the front (as measured off the drawing) to the model's X"""
    return FRONT_X - d


def bay(d0, d1):
    return (X(d1), X(d0))


# upper deck: the same six bays both sides (the front one long, the last one short)
UPPER_BAYS = [bay(0.25, 1.85), bay(1.98, 3.50), bay(3.62, 5.17), bay(5.28, 6.80), bay(6.92, 8.45), bay(8.58, 9.10)]
# lower deck, nearside: front door, a window, the centre door, two windows, then the engine bay
NEAR_DOORS = [bay(0.14, 1.44), bay(3.78, 5.01)]
NEAR_LOWER = [bay(1.98, 3.50), bay(5.28, 6.80), bay(6.92, 8.45)]
# lower deck, offside: the cab window, a window, a blank panel (the stairs), three windows
OFF_CAB = bay(0.22, 1.23)
OFF_LOWER = [bay(1.98, 3.50), bay(5.28, 6.80), bay(6.94, 7.69), bay(7.75, 8.42)]
# the rear engine bay's louvres (nearside) and radiator grille (offside)
NEAR_LOUVRE = dict(x=bay(8.62, 9.20), z=(0.65, 1.05))
OFF_GRILLE = dict(x=bay(8.62, 9.20), z=(0.85, 1.40))

edges = set()
for a, b in UPPER_BAYS + NEAR_DOORS + NEAR_LOWER + [OFF_CAB] + OFF_LOWER:
    edges.add(round(a, 3)); edges.add(round(b, 3))
STATIONS = sorted(edges | {REAR_X, FRONT_X})

# the front: a big two-piece windscreen, the destination boxes, two-piece upper screen, round headlamps
WINDSCREEN = dict(y=1.13, z=(1.35, 2.30), mullion=0.035)
UPPER_SCREEN = dict(y=1.13, z=(3.28, 3.97), mullion=0.035)
DESTINATION = dict(y=0.60, z=(2.62, 3.20))
SIDE_BOXES = dict(y=(0.72, 1.12), z=(2.62, 3.20))
HEADLIGHTS = dict(y=0.62, z=0.88, r=0.12)
SIDELIGHTS = dict(y=1.08, z=0.45, r=0.05)
INDICATORS = dict(y=1.10, z=1.15)
# the back: small upper window, route number, the lower-deck back set in above the engine box
REAR_UPPER_WINDOW = dict(y=0.66, z=(3.53, 3.91))
REAR_NUMBER = dict(y=0.16, z=(2.75, 3.05))
REAR_RECESS = dict(y=1.05, z=(1.70, 2.55), depth=0.28)
REAR_LOWER_WINDOW = dict(y=0.69, z=(1.80, 2.22))
ENGINE_COVER = dict(y=0.92, z=(0.55, 1.62))
TAIL_LIGHTS = dict(y=1.10, z=(0.60, 1.10), w=0.10)

LIVERIES = {
    'cmb': dict(lower=(0.035, 0.21, 0.50), upper=(0.78, 0.71, 0.55)),   # China Motor Bus: blue and cream
    'london': dict(lower=(0.45, 0.02, 0.015), upper=(0.45, 0.02, 0.015)),  # London Transport red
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
