"""Alexander Dennis Enviro500 MMC, KMB (九巴), three axles, 12 m: the low-floor double-decker most of KMB's
fleet is now, 2015 on, in the 城市脈搏 (Heartbeat of the City) red: red all over, the roof white, the front's
windscreen surround and upper deck black; the front curved in plan and raked back as it rises (Norton: 車頭有
曲面設計，且往內微微傾斜成流線型 - not a box: see warp_front in build_e5.py).

Sizes from Norton's notes (E500MMC-DESIGN.md, the maker's sheet for the 12.1 m: 12,117 long, 5,700 wheelbase and
a tag axle, front overhang 2,489, rear 2,428, 4,398 high; 2.55 m wide in Hong Kong), here at 12.0 m. The side's
layout off the TINY 1:110 model's nearside (KMB2020110) and the photos Norton sent (2026-12-26): the front door
ahead of the front axle, one two-pane window to the centre exit, four windows behind it; eight bays upstairs;
the back's upper window wide and shallow, the KMB display under it, the engine's grille right across the lower
deck, the lamps in tall stacks on the corners.

Units: metres. Axes: X along the bus, front at +X; Y across, the nearside (kerb side, the doors) at +Y;
Z up from the road.
"""
LIVERY_ARG = 'e5'
KMB = False
ALX = True          # the shared front/back machinery of the Trident's ALX500 (black panels painted on)
E5 = True

LENGTH = 12.00
WIDTH = 2.55
HEIGHT = 4.40

FRONT_X = LENGTH / 2
REAR_X = -LENGTH / 2


def X(d):
    """distance back from the front (as measured off the side view) to the model's X"""
    return FRONT_X - d


def bay(d0, d1):
    return (X(d1), X(d0))


AXLES = [X(2.46), X(8.16), X(9.66)]          # the front; 5.70 to the driven axle; the tag axle 1.50 behind
FRONT_AXLE_X, REAR_AXLE_X = AXLES[0], AXLES[-1]
DRIVEN_AXLE_X = AXLES[1]

WHEEL_RADIUS = 0.49
TYRE_WIDTH = 0.28
ARCH_RADIUS = 0.57

BODY_BOTTOM = 0.28
ROOF_CORNER = 0.12           # the MMC's roof edge well rounded; the cantrail (4.28) plus this is the height (4.40), or the roof goes
ROOF_CORNER_Y = 0.30
FRONT_ROUND = 0.30           # the front's corners: round, the glass wrapping them
REAR_ROUND = 0.22
FRONT_DOME = 0.34            # the roof curving down into the upper screen
FRONT_DOME_X = 0.46
REAR_DOME = 0.24
REAR_DOME_X = 0.32

# the front's curve (warp_front in build_e5.py): over its last WARP_DEPTH the body is drawn back, by
# PLAN_BACK at the corners (the front a bow in plan) and by the rake, more the higher up (the face leaning
# back: the lower screen a little, the upper deck more, into the dome)
WARP_DEPTH = 1.30
PLAN_BACK = 0.26
RAKE = [(0.0, 0.0), (2.34, 0.0), (3.05, 0.10), (4.40, 0.48)]   # (z, back): the lower deck upright, the upper deck leaning back (Norton: 下層車頭不用斜內，上層要斜內)

# side heights (the horizontal loop cuts)
Z_SKIRT = 0.34
Z_BLUE = 0.36                # (one red from the skirt up: the shared build's bands kept, all red)
Z_RED = 0.40
Z_LOWER_BAND = (1.20, 2.30)  # the black band the lower windows sit in
Z_LOWER_SILL = 1.24
Z_LOWER_HEAD = 2.26
Z_DOOR_HEAD = 2.30
Z_LIVERY = Z_RED
Z_UPPER_BAND = (3.20, 4.27)  # the upper windows' band, up to the roof's edge; the roof white above it
Z_UPPER_SILL = 3.25
Z_UPPER_HEAD = 4.22
Z_CANTRAIL = 4.28
SIDE_LEVELS = [BODY_BOTTOM, Z_SKIRT, Z_BLUE, Z_RED, Z_LOWER_BAND[0], Z_LOWER_SILL, Z_LOWER_HEAD, Z_LOWER_BAND[1],
               Z_UPPER_BAND[0], Z_UPPER_SILL, Z_UPPER_HEAD, Z_UPPER_BAND[1], Z_CANTRAIL]
PINSTRIPE = None
STRIPE = (1.10, 1.16)        # (not painted: where the panel joints stop)
STRIPE_RISE = dict(d=(10.28, 10.48), z=(1.64, 1.72))

# upper deck: eight bays, the first round the front corner, the same both sides (TINY model)
UPPER_BAYS = [bay(0.10, 1.53), bay(1.61, 3.00), bay(3.08, 4.54), bay(4.62, 6.04), bay(6.12, 7.33), bay(7.41, 8.73),
              bay(8.81, 10.17), bay(10.25, 11.70)]
OFF_UPPER_BAYS = [bay(0.10, 4.54), *UPPER_BAYS[3:]]
# 新巴's Enviro500: no slant; the offside's windows as plain bays (Norton: 樓梯位沒有九巴的斜上設計)
OFF_LOWER_PLAIN = [bay(1.52, 3.07), bay(3.15, 4.56)]
# lower deck, nearside: the front door, two panes to the centre exit, then four windows
NEAR_DOORS = [bay(0.28, 1.49), bay(4.70, 5.98)]
NEAR_LOWER = [bay(1.62, 3.04), bay(3.12, 4.56), bay(6.12, 7.29), bay(7.37, 8.77), bay(8.85, 10.13), bay(10.21, 10.99)]
NEAR_NUMBER = None
# offside: the cab window, then the run (the stairs behind the cab, glazed up to the upper deck)
OFF_CAB = [bay(0.10, 1.40)]
OFF_LOWER = [bay(1.52, 4.56), bay(4.64, 6.04), bay(6.12, 7.29), bay(7.37, 8.77), bay(8.85, 10.13),
             bay(10.21, 10.99)]
# the stairs: up from the back towards the front, under the slant, landing upstairs by the front axle
STAIRS = bay(2.40, 4.40)
# the offside's slant (Norton's photo, the bus he ringed; his marks on the six views), built into the glazing, no
# painted lines: two parallel lines leaning forward as they rise (A behind, B in front; d at z = 2.30, d per metre
# of rise). Upstairs a red pillar slants along A through the front window. Between the decks the stairs' glass
# fills from A to B and runs down into the lower windows, so the dark glass is one slanted run; downstairs the
# glazing ends on B, a red pillar slants in front of it, then the window behind the cab, its back edge slanted
# too. Under the lower windows the band between A and B in grey, on down to the skirt (the photo's livery).
# Norton's marks: red behind A; grey between A and B under the windows; the red pillars a little thicker
# (紅線粗啲啲), the stairs' glass near black (深灰色色塊用黑啲).
SLANT_A, SLANT_B, SLANT_K = 4.66, 3.24, 0.80
def slant(d0, z):
    return d0 + (2.30 - z) * SLANT_K
SLANT_PILLAR = 0.32       # the red pillars' width, along the body
STAIR_GLASS_Z = (2.20, 3.24)
STAIR_GLASS = [(slant(SLANT_B, STAIR_GLASS_Z[0]), STAIR_GLASS_Z[0]), (slant(SLANT_A, STAIR_GLASS_Z[0]), STAIR_GLASS_Z[0]),
               (slant(SLANT_A, STAIR_GLASS_Z[1]), STAIR_GLASS_Z[1]), (slant(SLANT_B, STAIR_GLASS_Z[1]), STAIR_GLASS_Z[1])]
SLANT_SILVER = (0.62, 0.63, 0.65)    # grey
# the engine's grilles on the back corners: high, upright; and low by the tag axle (TINY model)
REAR_INTAKE = dict(x=bay(11.22, 11.62), z=(2.05, 2.70))
REAR_LOW_INTAKE = dict(x=bay(11.18, 11.63), z=(0.95, 1.35))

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


UPPER_BAYS, NEAR_DOORS, OFF_CAB, NEAR_LOWER, OFF_LOWER, OFF_UPPER_BAYS, OFF_LOWER_PLAIN = snap_bays([UPPER_BAYS, NEAR_DOORS, OFF_CAB, NEAR_LOWER, OFF_LOWER, OFF_UPPER_BAYS, OFF_LOWER_PLAIN])
# the black bands: nearside the two panes between the doors, then the run behind the centre exit; offside
# the whole run behind the cab
NEAR_BANDS = [(NEAR_LOWER[1][0], NEAR_LOWER[0][1]), (NEAR_LOWER[-1][0], NEAR_LOWER[2][1])]
OFF_BANDS = [(OFF_LOWER[-1][0], OFF_LOWER[0][1])]
UPPER_BAND = (UPPER_BAYS[-1][0], UPPER_BAYS[0][1])
edges = set()
for a, b in UPPER_BAYS + OFF_UPPER_BAYS + NEAR_DOORS + NEAR_LOWER + OFF_CAB + OFF_LOWER + NEAR_BANDS + OFF_BANDS + [REAR_INTAKE['x'], REAR_LOW_INTAKE['x']]:
    edges.add(round(a, 3)); edges.add(round(b, 3))
STATIONS = sorted(edges | {REAR_X, FRONT_X})

# the front (y across, + nearside), from the photos Norton sent (YA 6700, WU 3637, the 960 and 42A)
FRONT = dict(
    screen_panes=[(-1.17, 1.17)],                    # the windscreen, one deep pane round the corners
    screen_z=(1.02, 2.28),
    screen_bar=None,
    upper_panes=[(-1.15, 1.15)],                     # the upper screen, one pane
    upper_z=(3.10, 4.20),
    black=(-1.28, 1.28, 2.34, 4.30),                 # black from the display up, round the corners
    screen_black=(0.96, 2.34),                       # the windscreen's black surround
    dest_box=(-1.12, 1.12, 2.44, 3.02),              # the display right across
    grille=None,
    headlamps=[],
    headlamp=dict(z=0.76, r=0.07),
    indicator=dict(y=1.10, z=0.92, w=0.06, h=0.05),
    cluster=dict(y=(0.86, 1.16), z=(0.50, 0.96), lean=0.10),    # the lamps: a dark pod each side, leaning in at the foot
    bumper=(0.28, 0.48),
    vent=(-0.40, 0.40, 1.00, 1.02),
    plate=(-0.98, -0.50, 0.32, 0.44),                # low on the offside corner
    logo=(-0.26, 0.26, 0.56, 0.72),                  # KMB in white, under the windscreen
    arrows=[],
    arrow_z=(2.58, 3.02),
)
FRONT['dest_blind'] = (-1.06, 0.28, 2.48, 2.98)
FRONT['dest_number'] = (0.32, 1.06, 2.48, 2.98)
ROUTE = dict(en='Sheung Wan, Central', zh='經上環,中環', number='960')   # as on YA 6700
PLATE = 'YA 6700'
FLEET = 'ATENU1'

# the back: flat, round-cornered; the upper window wide and shallow, the display under it (KMB, amber); the
# engine's grille right across the lower deck; the lamps in tall stacks on the corners; KMB under the grille
REAR_UPPER_WINDOW = dict(y=0.92, z=(3.56, 4.16))
REAR_NUMBER = dict(y=0.40, z=(3.12, 3.38))
REAR_LOWER_WINDOWS = []
REAR_LOWER_Z = (1.98, 2.36)
REAR_PLATE = dict(y=0.26, z=(0.34, 0.48))
ENGINE_DOOR = dict(y=1.02, z=(1.12, 2.12))
REAR_GRILLE = dict(y=1.00, z=(1.16, 2.08))
TAIL_LIGHTS = dict(y=1.13, z=(0.72, 1.70), w=0.12, r=0.055)
REAR_BUMPER = (0.28, 0.58)
REAR_BADGE = 'ENVIRO500'
REAR_LOGO = dict(y=0.34, z=(0.70, 0.94))

LIVERIES = {
    # 城市脈搏: a bright red; the roof white; the display amber
    'e5': dict(lower=(0.72, 0.02, 0.015), upper=(0.72, 0.02, 0.015), roof=(0.80, 0.80, 0.79),
               red=(0.72, 0.02, 0.015), band=(0.72, 0.02, 0.015), lettering=(0.95, 0.95, 0.95),
               route=ROUTE, plate=PLATE, fleet=FLEET, blind=(255, 176, 40), number=(255, 176, 40)),
    # 城巴 (Norton's photos: 6300, 6517, 8206): yellow all over, the roof's top white; a red band low down and the
    # blue skirt under it, a white line between; the Citybus mark, red, on the lower panels and the back
    'ctb5': dict(lower=(0.84, 0.41, 0.0), upper=(0.84, 0.41, 0.0), roof=(0.82, 0.82, 0.81),
                 red=(0.62, 0.015, 0.008), band=(0.010, 0.075, 0.48), lettering=(0.62, 0.015, 0.008),
                 route=dict(en='Tseung Kwan O', zh='將軍澳', number='690'), plate='UB 5458', fleet='6517',
                 blind=(255, 176, 40), number=(255, 176, 40), seat=(0.20, 0.07, 0.36)),
    # 新大嶼山巴士 (Norton's photos: VU 4736, VR 1903, VR 286): lime at the front, mint at the back, the white
    # chevrons where they meet (nlb_side_trace.png); black window bands
    'nlb': dict(lower=(0.16, 0.65, 0.115), upper=(0.16, 0.65, 0.115), roof=(0.16, 0.65, 0.115),
                red=(0.16, 0.65, 0.115), band=(0.003, 0.51, 0.30), lettering=(0.03, 0.25, 0.12),
                route=dict(en='Tung Chung', zh='東涌', number='3M'), plate='VU 4736', fleet='MD18',
                blind=(255, 176, 40), number=(255, 176, 40), seat=(0.55, 0.60, 0.10)),
    # 新巴「光榮告別新巴 Farewell to NWFB」(Norton's photos of 5839, WB 4285, and 5518): white above the lower
    # windows and the ends all the way down, orange below, the green waves over orange between the decks; the
    # roof's edge green round its top, the bumpers green; purple seats; amber LED blinds
    'nwfb': dict(lower=(0.80, 0.135, 0.002), upper=(0.88, 0.88, 0.87), roof=(0.0, 0.20, 0.075),   # deeper (Norton: 顏色太淡)
                 red=(0.80, 0.135, 0.002), band=(0.80, 0.135, 0.002), lettering=(0.10, 0.05, 0.30), green=(0.0, 0.20, 0.075),
                 route=dict(en='Siu Sai Wan', zh='小西灣', number='8P'), plate='WB 4285', fleet='5839',
                 blind=(255, 176, 40), number=(255, 176, 40), seat=(0.20, 0.07, 0.36)),
}
# 新巴: the lettering's places. The sides read the same way round (the logo on the left as you look, so ahead on
# the nearside, behind on the offside), the waves after it, rising to the far end; the ends' green diagonal under
# the windows at the back corners, the green skirt at the front corners
N5_LOGO = dict(near=(0.30, 2.80), off=(8.92, 11.18), z=(2.34, 3.20))   # off: as on 5839, clear of the grille
N5_WAVE = dict(near=(2.88, 11.22), off=(0.05, 8.98), z=(2.26, 3.25))   # nwfb_wave_trace.png, traced off 5839's offside flattened
N5_REAR_CORNER = dict(d=(10.30, 11.97), z=(0.30, 1.26))   # behind the tag axle's arch (Norton: 唔好蓋住個轆)
# 新巴's back corners (5839, flattened): no window behind 11.0, the panel white from the upper windows down, the
# a/c grille tall in it and the radiator's under it; a green wedge and a white stripe sloping to the foot
N5_REAR_WHITE = 11.05
N5_REAR_INTAKE = dict(x=bay(11.28, 11.62), z=(1.85, 2.85))
N5_REAR_LOW_INTAKE = dict(x=bay(11.24, 11.80), z=(0.42, 1.40))
N5_FRONT_CORNER = dict(d=(0.36, 1.10), z=(0.30, 0.70))
N5_REAR_MARK = dict(y=0.95, z=(2.66, 3.04))         # 新巴 and its farewell on the back, under the route number
# 新巴's front (5518, 5839): a white panel in the middle, the 新巴 mark on it; an orange piece up each corner, three
# round lamps in it; a deep green bumper
N5_FRONT = dict(cluster=dict(y=(0.62, 1.10), z=(0.44, 1.00), lean=0.08), bumper=(0.28, 0.58), logo=(-0.42, 0.42, 0.66, 0.90))
N5_REAR_ENGINE = dict(y=0.62, z=(0.64, 0.98))       # 環保引擎 Environmentally Friendly Engine, green, under the grille
# the side: KMB in white high on the panel between the decks behind the front door; the heartbeat line and
# Heartbeat of the City / 城市脈搏 along it
E5_LOGO = dict(d=(1.80, 3.05), z=(2.52, 2.98))
E5_HEART = dict(d=(3.50, 7.60), z=(2.42, 3.12))
# the offside: KMB in front of the slant, by the front corner; the heartbeat behind it
E5_LOGO_OFF = dict(d=(0.36, 1.46), z=(2.56, 2.94))
E5_HEART_OFF = dict(d=(5.00, 9.10), z=(2.42, 3.12))
CTB_LOGO = E5_LOGO
CTB_REAR_LOGO = REAR_LOGO
KMB_LOGO = E5_LOGO
NWFB_LIVERY = Z_RED
NWFB_LOGO = E5_LOGO
WHITE_BAND = (2.34, 2.54)
WHITE_SKIRT = (0.28, 0.44)
WHITE_LETTERING = E5_LOGO
SIDE_LETTERING = E5_LOGO
FLEETNAME = dict(d=(1.30, 2.45), z=(2.40, 2.50))
SIDE_FLEET = dict(d=(0.14, 0.44), z=(3.06, 3.14))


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

# 城巴's Enviro500 (6300, 6517): the blue skirt to the wheels' middle, the red band over it to the arches' top
# half, a white line between them; no slant on the offside, as 新巴's
# measured off 6300's photo flattened (Norton: 下層既窗同紅藍色條比例唔對): blue to 0.47, a white line, red to
# 0.74, a white line, yellow up to the lower windows' black band at 1.27
C5_LEVELS = dict(blue=0.475, red=0.745)
C5_PINSTRIPE = (0.465, 0.495)
C5_PINSTRIPES = [(0.465, 0.495), (0.740, 0.770)]
C5_LOGO = dict(near=(6.20, 7.90), off=(6.20, 7.90), z=(0.90, 1.14))     # 城巴 (C) Citybus, over the red band
C5_FRONT_LOGO = (-0.42, 0.42, 1.00, 1.18)
C5_REAR_LOGO = dict(y=0.72, z=(2.62, 2.96))                         # (C) CITYBUS 城巴 under the back's window

# 新大嶼山巴士's sides (traced off VU 4736's offside flattened, stretched from its 10.9 m to 12): two strips,
# under the lower windows and between the decks; the arches and the nearside's doors cut out
L5_LOWER = dict(d=(0.30, 11.80), z=(0.30, 1.22))
L5_UPPER = dict(d=(0.30, 11.80), z=(2.28, 3.25))
L5_TRACE_Z = (0.30, 3.25)
