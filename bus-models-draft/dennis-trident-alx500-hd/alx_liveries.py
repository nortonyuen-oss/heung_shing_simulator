"""The Trident's liveries: colours, and where each lies on the bus. The grey model has none.
A region is (paint, face, outline, options): face 'side' (both sides and, by its distance, the ends' corners), 'near', 'off', 'front', 'rear' or 'top'; outlines in
(d, z) on the sides, (y, z) at the ends, (d, y) on top; option d: only between these distances from the front. Later ones lie over earlier ones."""
import alx_spec as S

FAR, EDGE = 13.0, 0.012                             # beyond the bus; a white line's width

# ── 城巴 (2309): yellow, white roof, a red band over blue right round, fine white lines between. Heights measured on 2309, 2106 and 2105 ──
C = S.CORNER_JOINT
BAND = [(-1.0, C, 0.661, 1.012), (C, FAR, 0.649, 1.032)]      # the front's own panels, then the sides and the back


def _bands():
    out = []
    for d0, d1, foot, head in BAND:
        out += [('white', 'side', S.box(d0, d1, 0.0, head + EDGE / 2), {}), ('red', 'side', S.box(d0, d1, 0.0, head - EDGE / 2), {}),
                ('white', 'side', S.box(d0, d1, 0.0, foot + EDGE / 2), {}), ('blue', 'side', S.box(d0, d1, 0.0, foot - EDGE / 2), {})]
    return out


# ── 九巴, 龍運 and 新巴 have the windscreens in one piece and black under the lower one, down to the smile ──────────────────────────────────────
FRONT = dict(d=(-1.0, C))
APRON = ('black', 'front', [(-y, z) for y, z in reversed(S.SMILE[1:])] + S.SMILE + [(1.225, 1.400), (-1.225, 1.400)], FRONT)
BLACK, YELLOW_RAIL, TURQUOISE = (0.010, 0.010, 0.011), (0.78, 0.60, 0.015), (0.03, 0.50, 0.46)

# ── 龍運 (HT 8940's nearside, HT 7255's offside): white ahead, orange behind one leaning edge, the same on both sides to 3 cm; an orange
#    line ahead of it and a white one behind; yellow ahead of the orange on the nearside's cantrail ──────────────────────────────────────────
LEAN = lambda z: 7.740 + (z - 1.030) * (5.200 - 7.740) / (3.180 - 1.030)
LINE = (2.425, 2.475)
LWB = [('orange', 'side', [(LEAN(0.0), 0.0), (FAR, 0.0), (FAR, 5.0), (LEAN(5.0), 5.0)], {}), ('yellow', 'near', [(LEAN(4.13), 4.13), (LEAN(4.13) + 1.0, 4.13), (LEAN(4.29) + 1.0, 4.29), (LEAN(4.29), 4.29)], {}),
       ('orange', 'side', [(1.950, LINE[0]), (LEAN(LINE[0]) + .02, LINE[0]), (LEAN(LINE[1]) + .02, LINE[1]), (1.950, LINE[1])], {}), ('body', 'side', [(LEAN(LINE[0]), LINE[0]), (11.90, LINE[0]), (11.90, LINE[1]), (LEAN(LINE[1]), LINE[1])], {}),
       ('orange', 'side', S.box(-1.0, C, 0.0, 0.648), {}), ('orange', 'front', S.box(-1.30, 1.30, 2.404, 2.500), FRONT), APRON]

# ── 新巴 (1188, and 1429 for the marks an advertisement covers): white, orange to the lower windows' foot, green roof and bumpers ──────────
NWFB = [('orange', 'side', S.box(C, 11.700, 0.0, 1.365), {}), ('green', 'side', S.box(-1.0, C, 0.0, 0.642), {}), ('green', 'side', S.box(11.700, FAR, 0.0, 0.632), {}), ('green', 'side', S.box(-1.0, FAR, 4.150, 5.0), {}), APRON]

LIVERIES = {
    'grey': dict(body=(0.36, 0.36, 0.36)),
    'ctb': dict(
        body=(0.76, 0.485, 0.012), rim=(0.42, 0.012, 0.020), hub=(0.40, 0.39, 0.36), door=(0.035, 0.036, 0.038), grab=(0.03, 0.50, 0.46), seat=(0.10, 0.06, 0.18), louvre=(0.30, 0.19, 0.012), side_lamp=(0.55, 0.05, 0.02),
        colours=dict(red=(0.62, 0.015, 0.008), blue=(0.012, 0.130, 0.450), white=(0.82, 0.82, 0.81)),
        regions=[('white', 'side', S.box(-1.0, FAR, 4.152, 5.0), {}), *_bands()]),
    'kmb': dict(      # KW 376
        body=(0.345, 0.240, 0.135), door=(0.30, 0.208, 0.117), grab=YELLOW_RAIL, seat=(0.19, 0.030, 0.050), louvre=(0.13, 0.090, 0.050), side_lamp=(0.55, 0.05, 0.02), colours=dict(black=BLACK),
        one_piece=True, low_seam=True, cab_head=2.300, dest=(-0.660, 0.660, 2.640, 2.990), regions=[APRON]),
    'lwb': dict(
        body=(0.80, 0.80, 0.79), door=(0.70, 0.70, 0.69), grab=YELLOW_RAIL, seat=(0.30, 0.035, 0.030), louvre=(0.50, 0.090, 0.010), side_lamp=(0.55, 0.05, 0.02), colours=dict(orange=(0.80, 0.150, 0.012), yellow=(0.80, 0.55, 0.0), black=BLACK),
        one_piece=True, low_seam=True, front_slots=False, fog_lamps=True, dest=(-0.740, 0.740, 2.650, 3.040), regions=LWB),
    'nwfb': dict(
        body=(0.80, 0.80, 0.78), door=(0.035, 0.036, 0.038), grab=TURQUOISE, seat=(0.13, 0.045, 0.24), louvre=(0.45, 0.45, 0.44), side_lamp=(0.55, 0.05, 0.02), colours=dict(orange=(0.84, 0.190, 0.006), green=(0.0, 0.230, 0.095), black=BLACK),
        one_piece=True, low_seam=True, front_slots=False, regions=NWFB),
}

# what each bus shows: its blind, its plate, its number in the fleet; the lettering itself is alx_marks.py's
BUSES = dict(ctb=dict(zh='愉景新城', en='Discovery Park', number='930', plate='KN 3208', fleet='2309'), kmb=dict(zh='屯門良景邨', en='Leung King Estate', number='58M', plate='KW 376', fleet=''),
             lwb=dict(zh='荃灣西鐵路站', en='Tsuen Wan West Station', number='A31', plate='HT 8940', fleet=''), nwfb=dict(zh='經黃大仙', en='via Wong Tai Sin', number='113', plate='JD 4634', fleet='1188'))
