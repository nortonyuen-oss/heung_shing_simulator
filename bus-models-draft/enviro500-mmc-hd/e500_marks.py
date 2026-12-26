"""The Enviro500's lettering, drawn here as shapes; no photograph goes in. pieces(livery) lists every mark with its place on the bus.
Citybus's mark and the dotted displays are the Dragon's (../dennis-dragon-ctb/ctbdragon_marks.py), the stretched words and the plates the Condor's."""
import os
import sys

from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'dennis-dragon-ctb'))
import ctbdragon_marks as G  # noqa: E402
import e500_spec as S  # noqa: E402
from e500_liveries import BUSES, LIVERIES, NWFB_TURN  # noqa: E402

C, K = G.C, G.K
SANS = '/usr/share/fonts/truetype/crosextra/Carlito-Regular.ttf'
SANS_BOLD = '/usr/share/fonts/truetype/crosextra/Carlito-Bold.ttf'
SANS_ITALIC = '/usr/share/fonts/truetype/crosextra/Carlito-Italic.ttf'
SANS_BOLD_ITALIC = '/usr/share/fonts/truetype/crosextra/Carlito-BoldItalic.ttf'
SERIF = '/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf'
WHITE, RED, AMBER = (240, 240, 238), (205, 24, 30), (255, 150, 40)


class Sheet:
    """a mask drawn in the picture's own units, three times over, then brought down"""
    def __init__(self, w, h, k):
        self.q = 3 * k; self.k = k; self.size = (w, h); self.m = Image.new('L', (int(w * self.q), int(h * self.q))); self.d = ImageDraw.Draw(self.m)

    def at(self, p):
        return tuple(v * self.q for v in p)

    def poly(self, pts, fill=255):
        self.d.polygon([self.at(p) for p in pts], fill=fill)

    def box(self, x0, y0, x1, y1, fill=255, r=0.0, corners=(True, True, True, True)):
        r = min(r, 0.46 * min(x1 - x0, y1 - y0))
        self.d.rounded_rectangle((*self.at((x0, y0)), *self.at((x1, y1))), r * self.q, fill, corners=corners)

    def brush(self, pts, fill=255):
        C.brush(self.d, [(x * self.q, y * self.q, w * self.q) for x, y, w in pts], fill)

    def text(self, t, font, x0, y0, x1, y1, bold=0, lean=0.0):
        t = C.stretched(t, font, (x1 - x0) * self.q, (y1 - y0) * self.q, bold, lean); self.m.paste(255, tuple(int(v) for v in self.at((x0, y0))), t)

    def spaced(self, words, font, x0, y0, x1, y1, cw, bold=0, lean=0.0):
        for i, ch in enumerate(words):
            x = x0 + (x1 - x0 - cw) * i / (len(words) - 1); self.text(ch, font, x, y0, x + cw, y1, bold, lean)

    def ink(self, colour):
        return K.tinted(self.m.resize((int(self.size[0] * self.k), int(self.size[1] * self.k)), Image.LANCZOS), colour)


def _b(s, x0, x1, y0):
    """the B both names end in, its foot running into the bar: from x0 to x1, its head at y0"""
    w = x1 - x0; mid = y0 + (1 - y0) * 0.46
    s.box(x0, y0, x1 - 0.05 * w, mid + 0.06, 255, 0.24, (False, True, True, False)); s.box(x0, mid - 0.04, x1, 1.0, 255, 0.27, (False, True, True, False))
    s.box(x0 + 0.25 * w, y0 + 0.19, x1 - 0.32 * w, mid - 0.09, 0, 0.09, (False, True, True, False)); s.box(x0 + 0.25 * w, mid + 0.07, x1 - 0.28 * w, 0.81, 0, 0.09, (False, True, True, False))
    s.box(x0 + 0.25 * w, mid - 0.10, x0 + 0.40 * w, mid + 0.08, 0)


def _kmb(s, x=0.0):
    """九巴's three letters, 2.50 by 1: the K's leg runs on as a bar under the m into the B"""
    X = lambda pts: [(x + a, b) for a, b in pts]
    _b(s, x + 1.77, x + 2.50, 0.0); s.box(x + 1.60, 0.73, x + 2.17, 0.81, 0)
    s.poly(X([(0, 0), (0.20, 0), (0.20, 1), (0, 1)])); s.poly(X([(0.19, 0.40), (0.46, 0), (0.67, 0), (0.41, 0.42), (0.60, 0.81), (2.20, 0.81), (2.20, 1), (0.47, 1), (0.19, 0.44)]))
    s.box(x + 0.72, 0, x + 1.67, 0.73, 255, 0.16, (False, True, False, False)); s.box(x + 0.72, 0.5, x + 0.91, 0.90)
    s.box(x + 0.91, 0.19, x + 1.10, 0.81, 0); s.box(x + 1.29, 0.19, x + 1.48, 0.81, 0)


def kmb(k, ink):
    s = Sheet(2.50, 1.0, k); _kmb(s); return s.ink(ink)


def _emblem(s, dragon):
    """the woven sign ahead of the letters, 0.84 by 1: threads across the head, then fanning down (九巴); 龍運's has a scaled tail"""
    if not dragon:
        for x0, x1, y in ((0.0, 0.24, 0.03), (0.33, 0.51, 0.03), (0.60, 0.84, 0.03), (0.0, 0.24, 0.17), (0.33, 0.51, 0.17), (0.60, 0.84, 0.17)):
            s.poly([(x0 + 0.03, y), (x1, y), (x1 - 0.03, y + 0.09), (x0, y + 0.09)])
        s.box(0.0, 0.31, 0.84, 0.39)
        for i, (a, m, b) in enumerate(((0.10, 0.09, -0.02), (0.25, 0.25, 0.12), (0.39, 0.40, 0.29), (0.52, 0.55, 0.47), (0.65, 0.70, 0.64), (0.77, 0.83, 0.80))):
            s.brush([(a, 0.46, 0.075), (m, 0.68, 0.08), (b + 0.04, 0.97, 0.085)])
        return
    for y in (0.02, 0.36):
        for x0, x1 in ((0.02, 0.40), (0.50, 0.90)) if y < 0.1 else ((0.02, 0.44),):
            s.poly([(x0 + 0.05, y), (x1, y), (x1 - 0.05, y + 0.09), (x0, y + 0.09)])
    s.box(0.0, 0.18, 0.94, 0.27); s.poly([(0.05, 0.52), (0.44, 0.52), (0.40, 0.61), (0.0, 0.61)]); s.poly([(0.08, 0.68), (0.40, 0.68), (0.34, 0.77), (0.03, 0.77)])
    s.poly([(0.10, 0.84), (0.30, 0.84), (0.18, 1.0), (0.0, 1.0)])
    for x in (0.52, 0.70, 0.88):
        s.poly([(x - 0.02, 0.36), (x + 0.09, 0.36), (x - 0.06, 0.66), (x + 0.10, 1.0), (x - 0.02, 1.0), (x - 0.18, 0.66)])


def kmb_whole(k, ink, black=None):
    """the sign and the letters, 3.45 by 1; with 九巴服務 日日進步 under them, 3.45 by 1.42"""
    s = Sheet(3.45, 1.42 if black else 1.0, k); e = Sheet(0.86, 1.0, k); _emblem(e, False); s.m.paste(e.m, (0, 0)); t = Sheet(2.50, 1.0, k); _kmb(t); s.m.paste(t.m, (int(0.95 * s.q), 0)); im = s.ink(ink)
    if black:
        s = Sheet(3.45, 1.42, k); s.spaced('九巴服務', C.ZH, 0.0, 1.09, 1.60, 1.41, 0.37, 7); s.spaced('日日進步', C.ZH, 1.85, 1.09, 3.45, 1.41, 0.37, 7); im.alpha_composite(s.ink(black))
    return im


def lwb(k, ink, emblem=True):
    """龍運's: the sign, then an L whose foot runs under the W into the B"""
    x = 1.05 if emblem else 0.0; s = Sheet(x + 2.35, 1.0, k)
    if emblem:
        e = Sheet(1.0, 1.0, k); _emblem(e, True); s.m.paste(e.m, (0, 0))
    _b(s, x + 1.55, x + 2.35, 0.0); s.box(x + 1.45, 0.74, x + 2.02, 0.81, 0)
    s.box(x, 0, x + 0.21, 1.0, 255, 0.12, (False, False, False, True)); s.box(x + 0.10, 0.81, x + 2.05, 1.0)
    s.box(x + 0.38, 0, x + 1.40, 0.74, 255, 0.17, (False, False, True, True)); s.box(x + 0.57, -0.1, x + 0.80, 0.55, 0); s.box(x + 0.99, -0.1, x + 1.21, 0.55, 0)
    return s.ink(ink)


def heartbeat(k, ink=WHITE):
    """城市脈搏: a skyline for a pulse, running on as a line under Heartbeat of the City; 4.88 by 0.56, as on T9202"""
    s = Sheet(4.88, 0.66, k); u = 390 / 1.1008; at = lambda x, y: (x / u - 0.13, y / u)
    line = [(55, 181), (90, 181), (95, 150), (118, 150), (120, 132), (155, 132), (160, 165), (183, 165), (188, 122), (213, 122), (217, 142), (245, 142), (258, 203), (285, 203), (290, 192), (305, 192), (322, 62), (340, 62), (365, 85), (378, 95), (380, 162), (400, 162),
            (408, 150), (412, 228), (430, 228), (433, 30), (450, 15), (472, 40), (478, 190), (490, 190), (493, 150), (518, 150), (526, 28), (558, 8), (592, 30), (595, 180), (608, 180), (610, 138), (640, 138), (645, 120), (680, 120), (683, 135), (700, 135), (705, 98), (745, 98),
            (748, 115), (762, 115), (766, 88), (786, 88), (790, 125), (1757, 125)]
    s.d.line([s.at(at(*p)) for p in line], fill=255, width=int(0.022 * s.q), joint='curve')
    x0, y0 = at(1078, 50); x1, y1 = at(1745, 114); s.text('Heartbeat of the City', SANS, x0, y0, x1, y1, 5); x0, y0 = at(803, 146); x1, y1 = at(1075, 196); s.spaced('城市脈搏', C.ZH, x0, y0, x1, y1, 0.165, 5)
    return s.ink(ink)


def roof_heartbeat(k, ink):
    """the roof's 城市脈搏, read from the offside: the line from the back with Heartbeat of the City over it, the skyline turned about, up to
    九巴's letters at the front; 7.93 by 1.06, its line 0.20 up. Set out as on the 1/110 model's roof"""
    s = Sheet(7.93, 1.06, k); base = 0.86; w = 0.024      # metres; the skyline's steps: how far along, how far up
    sky = [(0.0, 0.0), (4.14, 0.0), (4.14, 0.13), (4.26, 0.13), (4.26, 0.07), (4.38, 0.07), (4.38, 0.13), (4.52, 0.13), (4.52, 0.05), (4.72, 0.05), (4.72, 0.11), (4.90, 0.11), (4.90, 0.0), (5.00, 0.0), (5.03, -0.02),
           (5.05, 0.72), (5.16, 0.76), (5.26, 0.80), (5.36, 0.76), (5.45, 0.72), (5.47, 0.0), (5.65, 0.0), (5.68, 0.68), (5.75, 0.78), (5.82, 0.78), (5.90, 0.68), (5.93, -0.10), (6.02, -0.10), (6.02, 0.06), (6.18, 0.06), (6.18, 0.34), (6.30, 0.42), (6.33, 0.55), (6.52, 0.55), (6.57, -0.04),
           (6.72, -0.04), (6.80, 0.08), (7.02, 0.08), (7.02, 0.15), (7.16, 0.15), (7.16, 0.03), (7.32, 0.03), (7.32, 0.11), (7.50, 0.11), (7.50, 0.0), (7.93, 0.0)]
    s.d.line([s.at((x, base - y)) for x, y in sky], fill=255, width=int(w * s.q), joint='curve')
    s.text('Heartbeat of the City', SANS, 0.22, 0.50, 3.03, 0.80, 5); s.spaced('城市脈搏', C.ZH, 2.94, 0.90, 4.08, 1.05, 0.18, 5)
    return s.ink(ink)


def first_bus(k, farewell=True):
    """新巴's mark over 光榮告別新巴 · Farewell to NWFB, set out as on 5839's side: 16.95 by 4.38 (or 3.20 without the line under it)"""
    size = (16.95, 4.38 if farewell else 3.24); at = lambda x, y: ((x - 55) / 100, (y - 672) / 100)
    green, orange, purple = (22, 130, 96), (240, 120, 30), (78, 56, 142)
    s = Sheet(*size, k); x, y = at(1155, 828); r = 1.55; s.d.ellipse((*s.at((x - r, y - r)), *s.at((x + r, y + r))), fill=255); s.poly([at(*p) for p in ((1198, 660), (1236, 660), (1231, 700), (1200, 935), (1080, 935), (1155, 752), (1128, 754), (1136, 737), (1196, 692))], 0); im = s.ink(orange)
    s = Sheet(*size, k); b = lambda *p: s.brush([(*at(x, y), w / 100) for x, y, w in p])
    b((68, 985, 34), (150, 932, 24), (255, 862, 10), (340, 823, 9), (386, 826, 13), (394, 855, 16), (376, 905, 19), (364, 942, 26), (384, 963, 20), (440, 942, 10), (540, 872, 6), (608, 836, 6), (655, 829, 10), (682, 831, 9))
    b((640, 838, 8), (612, 890, 14), (597, 930, 24), (616, 954, 20), (680, 925, 8), (755, 876, 6), (792, 868, 10), (808, 888, 14), (801, 935, 22), (822, 960, 18), (880, 936, 8), (1000, 868, 8), (1080, 832, 11), (1180, 812, 13), (1268, 808, 15))
    im.alpha_composite(s.ink(green)); s = Sheet(*size, k)
    for t, font, x0, y0, x1, y1, bold, sl in (('新', C.ZH, 1368, 738, 1572, 890, 9, .2), ('巴', C.ZH, 1578, 744, 1750, 888, 9, .16), ('FIRST BUS', SANS_BOLD_ITALIC, 1340, 916, 1716, 975, 0, 0)):
        s.text(t, font, *at(x0, y0), *at(x1, y1), bold, sl)
    if farewell:
        s.spaced('光榮告別新巴', C.ZH, *at(55, 1036), *at(795, 1110), 0.80, 0, .16); s.d.ellipse((*s.at(at(880, 1068)), *s.at(at(892, 1080))), fill=255); s.text('Farewell  to  NWFB', SANS_ITALIC, *at(975, 1035), *at(1716, 1106), 3)
    im.alpha_composite(s.ink(purple)); return im


def cityflyer(k, ink):
    """Cityflyer 城巴機場快線, 4.90 by 3.60"""
    s = Sheet(4.90, 3.60, k)
    s.text('C', SANS_ITALIC, 0.02, 0.33, 0.72, 2.10, 5); s.text('it', SANS_ITALIC, 0.70, 0.52, 1.22, 1.98, 5); s.text('y', SANS_ITALIC, 1.12, 0.92, 1.74, 2.50, 5)
    s.text('f', SANS_ITALIC, 1.62, 0.18, 2.32, 2.10, 5); s.text('l', SANS_ITALIC, 2.10, 0.12, 2.42, 1.84, 5); s.text('y', SANS_ITALIC, 2.28, 0.72, 2.90, 2.30, 5); s.text('er', SANS_ITALIC, 2.88, 0.66, 3.74, 1.74, 5)
    s.brush([(2.00, 0.85, .10), (2.25, 0.48, .13), (2.70, 0.16, .15), (3.25, 0.05, .14), (3.80, 0.18, .10), (4.32, 0.50, .02)]); s.brush([(1.62, 1.35, .10), (1.42, 2.10, .08), (1.28, 2.80, .06), (1.22, 3.35, .02)])
    s.spaced('城巴機場快線', C.ZH, 1.42, 2.42, 4.86, 3.52, 0.53, 7, .12)
    return s.ink(ink)


def city_airport(k):
    """City 市中心 and Airport 機場 with the arrow curving between, 6.0 by 1.15"""
    s = Sheet(6.0, 1.15, k); s.text('City', SANS_BOLD, 0.05, 0.12, 0.72, 0.52); s.text('市中心', C.ZH, 0.0, 0.60, 0.98, 0.98, 5); s.text('Airport', SANS_BOLD, 4.88, 0.12, 5.95, 0.54); s.text('機場', C.ZH, 5.12, 0.62, 5.82, 1.02, 5)
    s.brush([(1.18, 0.56, .06), (1.85, 0.32, .07), (2.95, 0.20, .07), (4.05, 0.32, .07), (4.68, 0.54, .06)])
    for x, y, g in ((1.05, 0.61, 1), (4.82, 0.60, -1)):
        s.brush([(x + 0.27 * g, y - 0.27, .06), (x, y, .07), (x + 0.33 * g, y + 0.10, .06)])
    return s.ink(WHITE)


def blind(w, h, b, ink, at=(0.10, 0.76)):
    """a screen of lamps: the place in Chinese over English, the number beside them, within `at` of the width"""
    im = Image.new('RGBA', (w, h), (5, 6, 7, 255)); a0, a1 = at[0] * w, at[1] * w; split = a0 + (a1 - a0) * 0.60
    fit = lambda t, font, top, rows, room, wide: min(top, top * room / max(1, G.measure(t, font, top, rows, 0, wide)))
    ph = fit(b['zh'], C.ZH, 0.37 * h, 16, split - a0, 1.0); mid = (a0 + split) / 2
    G.dots(im, b['zh'], C.ZH, mid - G.measure(b['zh'], C.ZH, ph, 16) / 2, 0.165 * h, ph, 16, ink)
    ph = fit(b['en'], G.BOLD, 0.19 * h, 9, split - a0, 1.0); G.dots(im, b['en'], G.BOLD, mid - G.measure(b['en'], G.BOLD, ph, 9) / 2, 0.625 * h, ph, 9, ink)
    room = a1 - split - 0.03 * w; ph = fit(b['number'], G.BOLD, 0.62 * h, 24, room, 0.72); G.dots(im, b['number'], G.BOLD, split + 0.03 * w + (room - G.measure(b['number'], G.BOLD, ph, 24, 0, 0.72)) / 2, 0.18 * h, ph, 24, ink, 0, 0.72)
    return im


def pieces(livery):
    """(name, picture, face, its two ends as read, (foot, head), how far off the skin, lit, fixed). Ends: d on the sides, y at the ends; on top d, and y for the height"""
    b = BUSES[livery]; out = []; px = lambda a, z, k: (max(8, int(abs(a[1] - a[0]) * k)), max(8, int(abs(z[1] - z[0]) * k)))
    put = lambda name, im, face, a, z, off=0.003, lit=False, fixed=False: out.append((name, im, face, a, z, off, lit, fixed))
    def fit(name, im, face, a, z0, **o):
        """as wide as `a`, its height following"""
        put(name, im, face, a, (z0, z0 + abs(a[1] - a[0]) * im.height / im.width), **o)
    led = WHITE if livery == 'kmbred' else AMBER
    y0, y1, z0, z1 = LIVERIES[livery].get('dest', S.DEST); a, z = (y0 + 0.012, y1 - 0.012), (z0 + 0.012, z1 - 0.012); put('blind_front', blind(*px(a, z, 1100), b, led, (0.02, 0.98) if livery == 'lwb' else (0.10, 0.80)), 'front', a, z, 0.002, True)
    n = S.REAR_NUMBER; a, z = (n['y'] - 0.012, 0.012 - n['y']), (n['z'][0] + 0.012, n['z'][1] - 0.012); put('number_rear', G.number_box(*px(a, z, 1100), b['number'], AMBER, 0.72), 'rear', a, z, 0.002, True)
    a, z = (1.990, 2.830), (1.400, 1.620); put('number_near', blind(*px(a, z, 1100), b, led, (0.03, 0.97)), 'near', a, z, -0.007, True)
    y0, y1, z0, z1 = S.PLATE; a, z = (y0 + 0.004, y1 - 0.004), (z0 + 0.004, z1 - 0.004); put('plate_front', C.plate(*px(a, z, 1600), b['plate'], (226, 226, 220), False), 'front', a, z, -0.002, fixed=True)
    y0, y1, z0, z1 = S.REAR_PLATE; a, z = (y1 - 0.004, y0 + 0.004), (z0 + 0.004, z1 - 0.004); put('plate_rear', C.plate(*px(a, z, 1600), b['plate'], (222, 170, 30), False), 'rear', a, z, -0.002, fixed=True)

    if livery == 'kmbred':
        im = kmb(320, WHITE); put('kmb_near', im, 'near', (0.725, 1.590), (2.625, 2.960)); put('kmb_off', im, 'off', (1.360, 0.630), (2.605, 2.905)); put('kmb_front', im, 'front', (-0.205, 0.165), (0.700, 0.842)); put('kmb_rear', im, 'rear', (0.310, -0.330), (0.795, 1.045))
        put('kmb_band', kmb(700, RED), 'off', (5.860, 4.340), (0.262, 0.875)); fit('heartbeat', heartbeat(420), 'near', (4.250, 9.130), 2.492)
        put('roof_line', roof_heartbeat(200, RED), 'top', (11.050, 3.120), (-0.180, 0.880), 0.005); put('roof_kmb', kmb(400, RED), 'top', (3.120, 1.480), (0.020, 0.676), 0.005)
    elif livery == 'kmbgold':
        im = kmb_whole(320, RED, (28, 24, 20)); put('kmb_off', im, 'off', (6.200, 4.650), (2.470, 3.100)); put('kmb_near', im, 'near', (5.300, 6.850), (2.470, 3.100)); put('kmb_rear', im, 'rear', (0.780, 0.000), (0.790, 1.110)); put('kmb_front', kmb_whole(320, RED), 'front', (-0.225, 0.165), (0.712, 0.838))
        put('kmb_window', kmb_whole(320, RED), 'off', (2.270, 1.850), (1.320, 1.445), -0.007 + 0.006)
    elif livery == 'lwb':
        ink = (232, 98, 24); im = lwb(320, ink); put('lwb_off', im, 'off', (3.990, 2.400), (2.510, 2.985)); put('lwb_near', im, 'near', (2.080, 3.670), (2.510, 2.985)); put('lwb_front', im, 'front', (-0.285, 0.285), (0.688, 0.856)); put('lwb_rear', lwb(320, WHITE, False), 'rear', (0.400, -0.400), (0.795, 1.135))
    elif livery == 'ctb':
        red, navy = (186, 30, 26), (28, 60, 130); im = G.mark(200, red, navy)
        put('ctb_near', im, 'near', (3.060, 3.690), (0.925, 1.112)); put('ctb_off', im, 'off', (6.680, 5.660), (0.900, 1.190)); put('ctb_rear', im, 'rear', (0.520, -0.480), (2.610, 2.906)); put('ctb_front', im, 'front', (-0.270, 0.270), (0.690, 0.850))
    elif livery == 'cityflyer':
        ink, gold = (150, 22, 30), (170, 120, 70); im = cityflyer(200, ink); put('fly_off', im, 'off', (2.740, 0.980), (2.455, 3.075)); put('fly_near', im, 'near', (0.820, 2.580), (2.455, 3.075))
        put('fly_front', im, 'front', (-0.250, 0.330), (0.655, 0.850)); put('fly_rear', cityflyer(200, gold), 'rear', (0.480, -0.440), (2.590, 2.915))
        im = city_airport(200); fit('arc_off', im, 'off', (2.900, 0.980), 3.745, off=-0.005); fit('arc_near', im, 'near', (0.800, 2.720), 3.745, off=-0.005); fit('arc_front', im, 'front', (-0.860, 0.860), 3.790)
    elif livery == 'nwfb':
        im = first_bus(80); put('first_off', im, 'off', (11.010, 8.350), (2.455, 3.143)); put('first_near', im, 'near', (NWFB_TURN - 11.010, NWFB_TURN - 8.350), (2.455, 3.143))
        put('first_rear', im, 'rear', (0.700, -0.360), (2.650, 2.924)); put('first_front', first_bus(80, False), 'front', (-0.330, 0.330), (0.700, 0.826))
        s = Sheet(6.0, 1.9, 120); s.text('環保引擎', C.ZH, 1.2, 0.0, 4.8, 0.95, 7); s.text('Environmentally Friendly Engine', SANS_BOLD, 0.0, 1.25, 6.0, 1.85); put('engine', s.ink((22, 110, 72)), 'rear', (0.480, -0.480), (0.800, 1.104))
    elif livery == 'nlb':
        s = Sheet(6.0, 1.7, 160); s.text('NEW LANTAO BUS CO. (1973) LTD.', SERIF, 0, 0, 6.0, 0.62); s.text('新大嶼山巴士(一九七三)有限公司', C.ZH, 0.1, 0.95, 5.9, 1.65, 3); put('name_rear', s.ink(WHITE), 'rear', (0.620, -0.620), (2.580, 2.931))

    f = b['fleet']      # its number in the fleet
    dark, green = (40, 36, 84), (0, 112, 72)
    for name, face, a, z, ink in {'ctb': (('front', 'front', (-0.900, -0.660), (2.470, 2.545), WHITE), ('rear', 'rear', (0.120, -0.120), (4.180, 4.260), WHITE), ('near', 'near', (0.560, 0.810), (3.080, 3.160), dark), ('off', 'off', (0.810, 0.560), (3.080, 3.160), dark)),
                                  'cityflyer': (('front', 'front', (-0.920, -0.660), (2.465, 2.545), WHITE), ('rear', 'rear', (0.120, -0.120), (4.180, 4.260), WHITE), ('near', 'near', (0.480, 0.740), (3.040, 3.120), (150, 22, 30)), ('off', 'off', (0.740, 0.480), (3.040, 3.120), (150, 22, 30))),
                                  'nwfb': (('front', 'front', (-0.760, -0.560), (0.795, 0.860), green), ('rear', 'rear', (0.880, 0.660), (1.000, 1.070), green), ('near', 'near', (2.180, 2.430), (1.190, 1.270), WHITE), ('off', 'off', (2.430, 2.180), (1.190, 1.270), WHITE)),
                                  'nlb': (('rear', 'rear', (-0.720, -0.930), (2.700, 2.770), WHITE),)}.get(livery, ()):
        put('fleet_' + name, G.words(f, *px(a, z, 2000), ink, SANS_BOLD), face, a, z)
    return out


if __name__ == '__main__':      # a sheet of every mark, to look at
    ims = [kmb(150, RED), kmb_whole(110, RED, (20, 20, 20)), lwb(120, (232, 98, 24)), heartbeat(110, RED), first_bus(40), cityflyer(80, (150, 22, 30)), city_airport(90)] + [blind(900, 180, BUSES[k], AMBER) for k in ('kmbred', 'kmbgold', 'lwb', 'nlb')]
    sheet = Image.new('RGB', (1500, 1500), (150, 160, 170)); x = y = row = 0
    for im in ims:
        if x + im.width > 1500:
            x, y, row = 0, y + row + 20, 0
        sheet.paste(im, (x, y), im); x += im.width + 30; row = max(row, im.height)
    sheet.save(sys.argv[1])
