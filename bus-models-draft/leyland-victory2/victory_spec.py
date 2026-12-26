"""Leyland Victory II, Alexander CB body (KMB's 540, CMB's 167, NLB's 15; 1978 - 81): front-engined (Gardner 6LXB)
beside the driver, the entrance ahead of the front axle, a centre exit.

Overall length 9.70 m (the-blueprints.com's five views, 9700 mm marked; Norton's notes). Everything else measured
off those views: 26.2 px a metre on the 400 px preview, the length setting the scale both ways. Units: metres.
Axes: X along the bus, front at +X; Y across, the nearside (kerb side, the doors) at +Y; Z up from the road.

The two things the type is known by (Norton): the front - a tall two-piece windscreen with quarter lights, the big
radiator grille under it and the round headlamps either side - and the upper deck's back, its sides swept back
past the rear window like wings.
"""

LENGTH = 9.70                # at the roof: the upper deck's wings reach furthest back
WIDTH = 2.44
HEIGHT = 4.40
FRONT_OVERHANG = 2.06
WHEELBASE = 4.80

FRONT_X = LENGTH / 2
REAR_X = -LENGTH / 2         # the wings' tips, at the roof
WING = 0.14                  # how far the wings reach back past the lower deck's back
LOWER_REAR_X = REAR_X + WING
FRONT_AXLE_X = FRONT_X - FRONT_OVERHANG
REAR_AXLE_X = FRONT_AXLE_X - WHEELBASE

WHEEL_RADIUS = 0.51
TYRE_WIDTH = 0.28
ARCH_RADIUS = 0.60

BODY_BOTTOM = 0.30
ROOF_CORNER = 0.26
ROOF_CROWN = 0.06            # 車頂有少少弧度 (Norton): the roof's middle this much above its edges
FRONT_ROUND = 0.12
REAR_ROUND = 0.10

Z_SKIRT = 0.52
Z_LOWER_SILL = 1.49
Z_LOWER_HEAD = 2.20
Z_DOOR_HEAD = 2.29
Z_LIVERY = 2.45
Z_WAIST = 3.22               # where the wings start
Z_UPPER_SILL = 3.30
Z_UPPER_HEAD = 3.99
Z_CANTRAIL = HEIGHT - ROOF_CROWN - 0.26   # 4.08: the corners' radius below the roof's edge
SIDE_LEVELS = [BODY_BOTTOM, Z_SKIRT, Z_LOWER_SILL, Z_LOWER_HEAD, Z_DOOR_HEAD, Z_LIVERY, Z_WAIST, Z_UPPER_SILL, Z_UPPER_HEAD, Z_CANTRAIL]


def X(d):
    """distance back from the front (as measured off the drawing) to the model's X"""
    return FRONT_X - d


def bay(d0, d1):
    return (X(d1), X(d0))


# upper deck: seven bays both sides, then the wing's trapezoid (its back edge raked with the wing)
UPPER_BAYS = [bay(0.36, 1.51), bay(1.61, 2.71), bay(2.80, 3.91), bay(4.02, 5.12), bay(5.21, 6.33), bay(6.41, 7.50), bay(7.59, 8.57)]
WING_WINDOW = dict(d0=8.66, d1_sill=9.18, d1_head=9.40)      # the last upper window: its back edge leans back
# lower deck, nearside: the entrance ahead of the front axle, a window over the engine, the centre exit, five windows
NEAR_DOORS = [bay(0.31, 0.95), bay(2.83, 3.90)]
NEAR_LOWER = [bay(1.05, 1.51), bay(1.62, 2.70), bay(4.03, 5.12), bay(5.23, 6.32), bay(6.45, 7.53), bay(7.65, 8.53), bay(8.70, 9.27)]
# lower deck, offside: the cab's two windows, a blank panel (the stairs), five windows
OFF_CAB = [bay(0.30, 0.78), bay(0.84, 1.37)]
OFF_LOWER = [bay(3.42, 3.88), bay(4.01, 5.08), bay(5.21, 6.28), bay(6.41, 7.50), bay(7.60, 8.55), bay(8.65, 9.24)]
QUARTER_LIGHTS = dict(d=(0.03, 0.22), z=(1.62, 2.30))       # round the front corners, beside the windscreen
OFF_VENT = dict(x=bay(1.62, 2.25), z=(1.60, 1.82))           # the engine bay's vent on the offside
STAIRS = (1.45, 3.40)        # d: up from the front, on the offside, behind the cab

# the two sides' bays were measured apart, their edges a centimetre or two out here and there: edges this
# close are one pillar, snapped to one place, so no sliver of a face sits between them
def _snap(lists, tol=0.06):
    xs = sorted({x for L in lists for bay_ in L for x in bay_})
    groups = [[xs[0]]]
    for x in xs[1:]:
        (groups[-1].append(x) if x - groups[-1][-1] < tol else groups.append([x]))
    at = {x: round(sum(g) / len(g), 3) for g in groups for x in g}
    return [[(at[a], at[b]) for a, b in L] for L in lists]


UPPER_BAYS, NEAR_DOORS, NEAR_LOWER, OFF_CAB, OFF_LOWER = _snap([UPPER_BAYS, NEAR_DOORS, NEAR_LOWER, OFF_CAB, OFF_LOWER])
OFF_VENT['x'] = bay(1.62, 2.25)
edges = set()
for a, b in UPPER_BAYS + NEAR_DOORS + NEAR_LOWER + OFF_CAB + OFF_LOWER:
    edges.add(a); edges.add(b)
STATIONS = sorted(edges | {REAR_X, FRONT_X})

# the front (off the front view): the two-piece windscreen, the nearside half split low down; upper screens;
# a narrow destination box; the big grille; the headlamps outside it, the indicators above them
WINDSCREEN = dict(y=1.13, z=(1.67, 2.31), mullion=0.04, split=1.82)
UPPER_SCREEN = dict(y=1.10, z=(3.33, 3.94), mullion=0.06)
DESTINATION = dict(y=0.63, z=(2.62, 2.94))
GRILLE = dict(y=0.86, z=(0.72, 1.40))
HEADLIGHTS = dict(y=1.00, z=0.83, r=0.115)
INDICATORS = dict(y=1.00, z=1.17)
BADGE = dict(y=0.10, z=(1.44, 1.52))
FRONT_BUMPER = dict(z=(0.27, 0.61))
# the back: the upper window set in between the wings, three panes; the route number; two lower windows; the
# tail lamps; a deep black apron
REAR_UPPER_PANEL = dict(y=0.84, z=(3.02, 3.95), depth=0.16)    # the recess between the wings
REAR_UPPER_WINDOW = dict(y=0.74, z=(3.30, 3.72), mullions=(-0.25, 0.25))
REAR_NUMBER = dict(y=0.27, z=(2.27, 2.58))
REAR_LOWER_WINDOWS = [(-0.73, -0.04), (0.04, 0.73)]
REAR_LOWER_Z = (1.52, 2.20)
TAIL_LIGHTS = dict(y=0.93, z=(0.87, 1.29), w=0.11)
REAR_APRON = dict(z=(0.23, 0.76))

LIVERIES = {
    'grey': dict(lower=(0.50, 0.50, 0.50), upper=(0.50, 0.50, 0.50)),     # the grey model, before any livery
    'kmb': dict(lower=(0.45, 0.025, 0.02), upper=(0.82, 0.74, 0.55)),
    'cmb': dict(lower=(0.035, 0.21, 0.50), upper=(0.80, 0.67, 0.43)),
}


def side_half_width(z):
    """upright sides, a slight tumblehome on the upper deck"""
    if z <= Z_UPPER_SILL:
        return WIDTH / 2
    t = (z - Z_UPPER_SILL) / (Z_CANTRAIL - Z_UPPER_SILL)
    return WIDTH / 2 - 0.025 * min(1.0, max(0.0, t))


def cross_section(roof_segments=8):
    import math
    right = [(side_half_width(z), z) for z in SIDE_LEVELS]
    y0 = side_half_width(Z_CANTRAIL)
    cy, cz = y0 - ROOF_CORNER, Z_CANTRAIL
    arc = [(cy + ROOF_CORNER * math.cos(math.pi / 2 * i / roof_segments), cz + ROOF_CORNER * math.sin(math.pi / 2 * i / roof_segments))
           for i in range(1, roof_segments + 1)]
    # the crown: a shallow arc from the corners' tops up to HEIGHT in the middle
    yt, zt = arc[-1]
    crown = [(yt * (1 - i / 6), zt + ROOF_CROWN * (1 - (1 - i / 6) ** 2)) for i in range(1, 6)]
    half = right + arc + crown
    left = [(-y, z) for (y, z) in reversed(half)]
    return half + [(0.0, zt + ROOF_CROWN)] + left

# 車頭微微斜入去, 上層車頭好似 cap 帽 (Norton): the lower deck's front leans back from the bumper to the top of
# the windscreen, tucked in under the upper deck, whose front stands forward over it like a cap's peak; the
# underside of the peak slopes from the windscreen's head up to the livery line. Faded in over the front
# RAKE_FADE metres of the body
RAKE = 0.15
RAKE_FROM = 0.60
RAKE_TOP = Z_DOOR_HEAD       # the lean's full at the windscreen's head ...
CAP_FROM = Z_LIVERY          # ... and the cap stands forward again from here
RAKE_FADE = 0.45
# 勝利二型最特別 (Norton, circled): the upper deck's front is a cap - its window band and deep rounded dome one hood
# standing forward, its lower edge a thin lip just under the upper screens, the destination panel tucked in under it
CAP_TUCK = 0.10              # how far the panel under the cap is set back
CAP_LIP = Z_WAIST            # the lip's underside, from here ...
CAP_LIP_H = 0.08             # ... up to here, where the cap stands full forward
CAP_DOME = 0.40              # the dome's radius, over the front
