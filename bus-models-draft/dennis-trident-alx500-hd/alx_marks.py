"""The Trident's lettering, drawn here as shapes; no photograph goes in. pieces(livery) lists every mark with its place on the bus.
九巴's sign and letters and 新巴's mark are the Enviro500's (../enviro500-mmc-hd/e500_marks.py), Citybus's mark and the dotted displays are the Dragon's (../dennis-dragon-ctb/ctbdragon_marks.py), the stretched words and the plates the Condor's."""
import os
import sys

from PIL import Image, ImageChops, ImageDraw, ImageFont

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'dennis-dragon-ctb'))
import ctbdragon_marks as G  # noqa: E402
import alx_spec as S  # noqa: E402
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'enviro500-mmc-hd'))
import e500_marks as E  # noqa: E402
from alx_liveries import BUSES  # noqa: E402

C, K = G.C, G.K
NARROW = '/usr/share/fonts/truetype/crosextra/Carlito-Bold.ttf'      # drawn stretched to its place
SLANT = '/usr/share/fonts/truetype/liberation/LiberationSans-BoldItalic.ttf'
DOTS, NAVY, DARK, SILVER = (190, 206, 84), (28, 36, 84), (34, 32, 28), (214, 216, 218)


def blind(w, h, b, ink):
    """the place in Chinese over English, the number beside them, all in round dots"""
    im = Image.new('RGBA', (w, h), (6, 8, 7, 255)); split = 0.655 * w
    def fit(t, font, x0, x1, top, ph, rows, wide=1.0):
        ph = min(ph, ph * (x1 - x0) / G.measure(t, font, ph, rows, 0, wide)); G.dots(im, t, font, (x0 + x1 - G.measure(t, font, ph, rows, 0, wide)) / 2, top, ph, rows, ink, 0, wide)
    fit(b['zh'], C.ZH, 0.03 * w, split, 0.10 * h, 0.46 * h, 16); fit(b['en'], G.BOLD, 0.03 * w, split, 0.66 * h, 0.22 * h, 9); fit(b['number'], G.BOLD, split + 0.03 * w, 0.97 * w, 0.13 * h, 0.74 * h, 24, 0.62)
    return im


def wheelchair(k):
    """the blue square: a head, a back and seat, a wheel"""
    q = 4 * k; im = Image.new('RGBA', (q, q), (0, 84, 170, 255)); d = ImageDraw.Draw(im); w = (245, 245, 245, 255); at = lambda x, y: (x * q, y * q); d.rectangle((0.03 * q, 0.03 * q, 0.97 * q, 0.97 * q), outline=w, width=int(0.025 * q))
    d.ellipse((*at(0.35, 0.12), *at(0.49, 0.26)), fill=w); d.line([at(0.43, 0.28), at(0.46, 0.56), at(0.68, 0.56), at(0.78, 0.80), at(0.86, 0.77)], fill=w, width=int(0.075 * q), joint='curve'); d.line([at(0.45, 0.40), at(0.63, 0.40)], fill=w, width=int(0.06 * q))
    d.arc((*at(0.20, 0.42), *at(0.66, 0.88)), 20, 262, fill=w, width=int(0.06 * q)); return im.resize((k, k), Image.LANCZOS)


def han(s, words, x0, y0, x1, y1, bold=0, lean=0.0):
    """Chinese in its own proportions (一 stays a line, 日 stays narrow), evenly set from x0 to x1, y0 to y1 the characters' square"""
    f = ImageFont.truetype(C.ZH, 300); n = len(words); step = (x1 - x0) / n
    for i, ch in enumerate(words):
        g = Image.new('L', (300, 300)); ImageDraw.Draw(g).text((150, 150), ch, font=f, fill=255, anchor='mm', stroke_width=bold)
        if lean:
            g = g.transform(g.size, Image.AFFINE, (1, lean, -lean * 150, 0, 1, 0), Image.BICUBIC)
        w, h = int(step * 0.98 * s.q), int((y1 - y0) * s.q); g = g.resize((w, h), Image.LANCZOS); s.m.paste(255, tuple(int(v) for v in s.at((x0 + i * step, y0))), g)


def first_bus(k, on_orange):
    """新巴's mark; on the orange sides its disc is only a white ring, the 1 in it white"""
    im = E.first_bus(k, False)
    if not on_orange:
        return im
    q = 3; m = Image.new('L', (im.width * q, im.height * q)); d = ImageDraw.Draw(m); u = k * q; x, y, r = 11.0 * u, 1.56 * u, 1.55 * u
    d.polygon([((a - 55) / 100 * u, (b - 672) / 100 * u) for a, b in ((1198, 672), (1236, 672), (1231, 700), (1200, 935), (1080, 935), (1155, 752), (1128, 754), (1136, 737), (1196, 692))], fill=255)
    below = K.tinted(m.resize(im.size, Image.LANCZOS), E.WHITE); m = Image.new('L', m.size); ImageDraw.Draw(m).ellipse((x - r, y - r, x + r, y + r), outline=255, width=int(0.17 * u)); below.alpha_composite(im); below.alpha_composite(K.tinted(m.resize(im.size, Image.LANCZOS), E.WHITE)); return below


def kmb_side(k):
    """九巴's sign and letters over 九巴服務 日日進步, 3.45 by 1.42"""
    s = E.Sheet(3.45, 1.42, k); han(s, '九巴服務', 0.0, 1.06, 1.60, 1.42, 6); han(s, '日日進步', 1.85, 1.06, 3.45, 1.42, 6); im = s.ink((28, 24, 20)); im.alpha_composite(E.kmb_whole(k, E.RED)); return im


def dragon(k, wide, ink, cut, tips):
    """龍運's early sign, off HT 7255 and HT 8940: a disc (lying down to `wide` across on the front) with a dragon in three slanting strokes cut out of it, two of them reaching out
    of its head. 1 high for the disc, 1.36 with the tips"""
    q = 4 * k; W, H = wide * 1.10, 1.36; at = lambda x, y: (x * wide * q, (y + 0.34) * q); size = (int(W * k), int(H * k))
    disc = Image.new('L', (size[0] * 4, size[1] * 4)); ImageDraw.Draw(disc).ellipse((*at(0, 0), *at(1, 1)), fill=255); lines = Image.new('L', disc.size); d = ImageDraw.Draw(lines)
    for pts in ([(0.20, 0.72, .05), (0.28, 0.79, .085), (0.40, 0.42, .10), (0.55, -0.16, .06)], [(0.45, 0.88, .10), (0.55, 0.56, .10), (0.66, 0.22, .05), (0.74, 0.44, .10), (0.80, 0.66, .10), (0.90, 0.24, .09), (1.02, -0.28, .10)]):
        for (a, b, v), (c, e, w) in zip(pts, pts[1:]):
            d.line([at(a, b), at(c, e)], fill=255, width=int((v + w) / 2 * q)); d.ellipse((at(c, e)[0] - w * q / 2, at(c, e)[1] - w * q / 2, at(c, e)[0] + w * q / 2, at(c, e)[1] + w * q / 2), fill=255)
    im = Image.new('RGBA', disc.size); im.paste((*tips, 255), (0, 0), lines); im.paste((*ink, 255), (0, 0), disc); im.paste((*cut, 255), (0, 0), ImageChops.multiply(disc, lines)); return im.resize(size, Image.LANCZOS)


# 龍運's aeroplane on the nearside, (d, z) in metres off HT 8940's photograph, to 2 or 3 cm; on the offside it is the same, turned about
PLANE = [(0.52, 3.003), (0.69, 3.023), (0.78, 2.951), (0.93, 2.887), (1.02, 2.874), (1.10, 2.890), (1.16, 2.880), (1.16, 2.839), (1.08, 2.776), (1.09, 2.756), (1.23, 2.689), (1.29, 2.652), (1.51, 2.683), (1.59, 2.662), (1.56, 2.618), (1.42, 2.546), (1.45, 2.495), (1.40, 2.487), (1.28, 2.558), (0.98, 2.692), (0.66, 2.859), (0.54, 2.969)]
PLANE_BOX = (0.480, 1.640, 2.440, 3.040)


def plane(k, ink, turned):
    d0, d1, z0, z1 = PLANE_BOX; s = E.Sheet(d1 - d0, z1 - z0, k); s.poly([(d1 - d if turned else d - d0, z1 - z) for d, z in PLANE]); return s.ink(ink)


def airbus(k):
    """AIRBUS 通天巴士, 11.3 by 1: small capitals leaning on, a tall A ahead"""
    s = E.Sheet(11.3, 1.0, k); s.text('A', E.SANS_BOLD_ITALIC, 0.0, 0.0, 1.25, 1.0); s.text('IRBUS', E.SANS_BOLD_ITALIC, 1.35, 0.28, 5.60, 1.0); han(s, '通天巴士', 5.95, 0.16, 11.2, 1.05, 6, .16); return s.ink((246, 246, 244))


def two_lines(zh, en, w, h, k, ink, font, room=0.40):
    s = E.Sheet(w, h, k); han(s, zh, 0, 0, w, h * (1 - room), 5); s.text(en, font, 0, h * (1 - room * 0.80), w, h); return s.ink(ink)


def pieces(livery):
    """(name, picture, face, its two ends as read, (foot, head), how far off the skin, lit, fixed). Ends: d on the sides, y at the ends; on top d, and y for the height"""
    b = BUSES[livery]; out = []; px = lambda a, z, k: (max(8, int(abs(a[1] - a[0]) * k)), max(8, int(abs(z[1] - z[0]) * k)))
    put = lambda name, im, face, a, z, off=0.003, lit=False, fixed=False: out.append((name, im, face, a, z, off, lit, fixed))
    dots = E.WHITE if livery == 'lwb' else DOTS
    y0, y1, z0, z1 = S.DEST; a, z = (y0 + 0.012, y1 - 0.012), (z0 + 0.012, z1 - 0.012); put('blind_front', blind(*px(a, z, 1100), b, dots), 'front', a, z, 0.002, True)
    y0, y1, z0, z1, _ = S.REAR_NUMBER; a, z = (y1 - 0.030, y0 + 0.030), (z0 + 0.030, z1 - 0.030); put('number_rear', G.number_box(*px(a, z, 1100), b['number'], dots, 0.66), 'rear', a, z, 0.002, True)
    a, z = (1.800, 2.250), (1.420, 1.660); put('number_near', G.number_box(*px(a, z, 1100), b['number'], dots, 0.70), 'near', a, z, -0.007, True); put('number_back', Image.new('RGBA', (8, 8), (6, 8, 7, 255)), 'near', a, z, -0.012)
    y0, y1, z0, z1 = S.PLATE; a, z = (y0 + 0.004, y1 - 0.004), (z0 + 0.004, z1 - 0.004); put('plate_front', C.plate(*px(a, z, 1600), b['plate'], (226, 226, 220), False), 'front', a, z, 0.004, fixed=True)
    y0, y1, z0, z1 = S.REAR_PLATE; a, z = (y1 - 0.004, y0 + 0.004), (z0 + 0.004, z1 - 0.004); put('plate_rear', C.plate(*px(a, z, 1600), b['plate'], (232, 186, 40)), 'rear', a, z, 0.0105, fixed=True)
    a, z = (0.190, 0.610), (0.684, 0.716)
    if livery in ('ctb', 'lwb'):
        put('alexander', G.words('ALEXANDER', *px(a, z, 2400), SILVER if livery == 'ctb' else (60, 62, 66), SLANT), 'front', a, z)

    if livery == 'ctb':
        im = G.mark(200, (186, 30, 26), NAVY)
        put('ctb_near', im, 'near', (5.955, 6.984), (1.035, 1.338)); put('ctb_off', im, 'off', (6.122, 5.138), (1.050, 1.346)); put('ctb_rear', im, 'rear', (0.900, -0.010), (1.135, 1.405)); put('wheelchair', wheelchair(256), 'front', (1.060, 1.185), (0.765, 0.890))
        for name, face, a, z, font, ink in (('front', 'front', (-0.170, 0.170), (4.292, 4.352), SLANT, (40, 60, 130)), ('near', 'near', (0.420, 0.690), (3.090, 3.170), NARROW, DARK), ('off', 'off', (0.690, 0.420), (3.090, 3.170), NARROW, DARK), ('rear', 'rear', (0.170, -0.170), (4.215, 4.285), SLANT, (40, 60, 130))):
            put('fleet_' + name, G.words(b['fleet'], *px(a, z, 2000), ink, font), face, a, z)
    elif livery == 'kmb':
        im = kmb_side(320); put('kmb_near', im, 'near', (4.450, 5.600), (2.600, 3.073)); put('kmb_off', im, 'off', (5.600, 4.450), (2.600, 3.073))
        put('kmb_front', E.kmb_whole(320, E.RED), 'front', (-0.360, 0.370), (0.727, 0.920)); put('kmb_rear', E.kmb_whole(320, E.RED), 'rear', (0.480, -0.480), (1.140, 1.418))
    elif livery == 'lwb':
        ink, white = (228, 92, 30), (246, 246, 244)
        for name, y in (('l', -0.918), ('r', 0.918)):
            put('dragon_front_' + name, dragon(200, 1.75, (240, 98, 34), (20, 18, 18), (200, 196, 196)), 'front', (y - 0.155, y + 0.155), (2.735, 2.954))
        side, name = dragon(200, 1.05, ink, white, ink), two_lines('龍運巴士有限公司', 'LONG WIN Bus Co. Ltd.', 4.4, 1.0, 160, ink, E.SANS_BOLD)
        put('dragon_near', side, 'near', (5.770, 6.070), (1.030, 1.353)); put('name_near', name, 'near', (6.230, 7.330), (0.965, 1.215)); put('dragon_off', side, 'off', (6.230, 5.930), (1.030, 1.353)); put('name_off', name, 'off', (5.750, 4.650), (0.965, 1.215))
        d0, d1, z0, z1 = PLANE_BOX; put('plane_near', plane(500, ink, False), 'near', (d0, d1), (z0, z1)); put('plane_off', plane(500, ink, True), 'off', (d1, d0), (z0, z1))
        im = airbus(160); put('airbus_near', im, 'near', (7.700, 11.060), (2.515, 2.812)); put('airbus_off', im, 'off', (11.000, 7.640), (2.515, 2.812))
    elif livery == 'nwfb':
        im = first_bus(80, True); put('first_front', first_bus(80, False), 'front', (-0.592, 0.593), (0.772, 0.998)); put('first_off', im, 'off', (5.840, 3.850), (0.868, 1.248)); put('first_near', im, 'near', (5.760, 7.450), (0.900, 1.223)); put('first_rear', first_bus(80, False), 'rear', (0.560, -0.560), (1.155, 1.369))
        im = two_lines('新世界第一巴士服務有限公司', 'New World First Bus Services Limited', 9.4, 1.0, 120, (92, 40, 130), E.SANS_BOLD, 0.42); put('name_off', im, 'off', (1.530, 0.360), (1.180, 1.304)); put('name_near', im, 'near', (2.950, 4.120), (1.180, 1.304))
        green = (22, 120, 92)
        for name, face, a, z in (('front', 'front', (-0.990, -0.770), (1.015, 1.085)), ('off', 'off', (0.670, 0.440), (3.090, 3.160)), ('near', 'near', (0.440, 0.670), (3.090, 3.160)), ('rear', 'rear', (0.900, 0.680), (1.300, 1.370))):
            put('fleet_' + name, G.words(b['fleet'], *px(a, z, 2000), green, NARROW), face, a, z)
    return out
