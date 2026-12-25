"""MCW Metrobus Mk II (two-axle, 9.5 m), the reference the model is built to.

Overall sizes are the published ones for the type as far as they are known here (no drawing or photo of
the bus was available to this build, so the window, door and light positions below are a schematic
reading of the type, not measured off a blueprint). Units: metres. Axes: X along the bus, front at +X;
Y across, nearside (the kerb side, doors) at +Y; Z up from the road.
"""

LENGTH = 9.56
WIDTH = 2.50
HEIGHT = 4.39
WHEELBASE = 4.953
FRONT_OVERHANG = 2.10

FRONT_X = LENGTH / 2
REAR_X = -LENGTH / 2
FRONT_AXLE_X = FRONT_X - FRONT_OVERHANG
REAR_AXLE_X = FRONT_AXLE_X - WHEELBASE

WHEEL_RADIUS = 0.50
TYRE_WIDTH = 0.28
ARCH_RADIUS = 0.60

BODY_BOTTOM = 0.30          # skirt line above the road
ROOF_CORNER = 0.44          # roof edge radius (cross-section)
FRONT_ROUND = 0.18          # plan radius of the front corners (and the front dome edge)
REAR_ROUND = 0.14

# side heights (the horizontal loop cuts)
Z_SKIRT = 0.55              # top of the skirt / rubbing strip
Z_LOWER_SILL = 1.15         # lower deck window bottom
Z_LOWER_HEAD = 2.05         # lower deck window top (and the doors' top)
Z_UPPER_SILL = 2.65
Z_UPPER_HEAD = 3.65
Z_CANTRAIL = 3.95           # where the roof curve starts

# the vertical loop cuts along the side: window bays with 8 cm pillars between them
STATIONS = [REAR_X, -4.50, -3.40, -3.32, -2.22, -2.14, -1.04, -0.96, 0.14, 0.22,
            1.32, 1.40, 2.50, 2.58, 3.40, 3.48, 4.50, FRONT_X]
BAYS = [(-4.50, -3.40), (-3.32, -2.22), (-2.14, -1.04), (-0.96, 0.14), (0.22, 1.32),
        (1.40, 2.50), (2.58, 3.40), (3.48, 4.50)]
FRONT_DOOR = (3.48, 4.50)   # nearside, ahead of the front axle
CENTRE_DOOR = (-0.96, 0.14) # nearside, between the axles

# the front (Mk II: a level, two-piece upper screen)
LOWER_SCREEN = dict(y=1.02, z=(1.10, 2.15))
DESTINATION = dict(y=0.85, z=(2.25, 2.55))
UPPER_SCREEN = dict(y=1.02, z=(2.75, 3.62), split=0.03)
HEADLIGHTS = dict(y=(0.95, 0.78), z=0.80, r=0.085)
# the back
REAR_UPPER_WINDOW = dict(y=0.95, z=(2.80, 3.55))
REAR_LOWER_WINDOW = dict(y=0.75, z=(1.45, 2.00))
ENGINE_GRILLE = dict(y=0.90, z=(0.45, 1.25))
TAIL_LIGHTS = dict(y=1.08, z=(0.70, 1.20), w=0.12)


def side_half_width(z):
    """The body's half width at height z: upright to the upper deck, then a slight tumblehome."""
    if z <= Z_UPPER_SILL:
        return WIDTH / 2
    t = (z - Z_UPPER_SILL) / (Z_CANTRAIL - Z_UPPER_SILL)
    return WIDTH / 2 - 0.02 * min(1.0, max(0.0, t))


def cross_section(roof_segments=8):
    """The body's cross-section, (y, z) round from the bottom on the nearside, closed."""
    import math
    side_z = [BODY_BOTTOM, Z_SKIRT, Z_LOWER_SILL, Z_LOWER_HEAD, Z_UPPER_SILL, Z_UPPER_HEAD, Z_CANTRAIL]
    right = [(side_half_width(z), z) for z in side_z]
    y0 = side_half_width(Z_CANTRAIL)
    cy, cz = y0 - ROOF_CORNER, Z_CANTRAIL
    arc = []
    for i in range(1, roof_segments + 1):
        a = math.pi / 2 * i / roof_segments
        arc.append((cy + ROOF_CORNER * math.cos(a), cz + ROOF_CORNER * math.sin(a)))
    half = right + arc                                   # from the bottom right up to the roof's middle-ish
    left = [(-y, z) for (y, z) in reversed(half)]
    return half + left                                   # bottom right ... roof ... bottom left
