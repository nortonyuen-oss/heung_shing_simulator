"""The lettering on the buses, drawn here as shapes: no photograph goes in. Each function returns an RGBA image, clear
round the marks. The KMB mark and its slogan are traced by hand off a model's side, in the trace's own units (1575 wide)."""
import os
from PIL import Image, ImageDraw, ImageFont, ImageFilter

LATIN = '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'
NARROW = LATIN
CHINESE = '/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc'

EMBLEM = [
    [(50, 97), (50, 78), (58, 58), (85, 46), (213, 46), (187, 97)],
    [(224, 97), (254, 46), (291, 46), (264, 97)],
    [(300, 97), (328, 46), (385, 46), (412, 56), (425, 75), (428, 100), (428, 395), (424, 418), (412, 433), (346, 298), (413, 165), (413, 132), (402, 107), (385, 97)],
    [(46, 130), (420, 130), (420, 163), (380, 163), (313, 296), (374, 433), (338, 433), (272, 295), (336, 162), (46, 162)],
    [(46, 196), (133, 196), (46, 357)],
    [(167, 197), (210, 197), (82, 433), (46, 433), (46, 425)],
    [(240, 198), (285, 198), (234, 298), (291, 433), (120, 433)],
]
LETTERS = [(482, 50), (576, 50), (576, 205), (662, 50), (754, 50), (664, 214), (735, 365), (780, 365), (780, 52), (990, 52), (1022, 60), (1040, 86), (1047, 56),
           (1155, 56), (1188, 68), (1201, 100), (1201, 335), (1110, 335), (1110, 133), (1040, 133), (1040, 335), (949, 335), (949, 133), (870, 133), (870, 367),
           (1390, 367), (1421, 354), (1433, 325), (1433, 303), (1420, 279), (1392, 268), (1346, 268), (1346, 199), (1395, 199), (1419, 188), (1428, 165), (1419, 143),
           (1395, 133), (1326, 133), (1326, 335), (1234, 335), (1234, 56), (1410, 56), (1465, 70), (1505, 108), (1520, 158), (1505, 205), (1462, 238), (1503, 264),
           (1530, 303), (1535, 345), (1518, 392), (1482, 425), (1430, 439), (668, 437), (576, 235), (576, 436), (482, 436)]
SLOGAN = [   # 九巴服務 日日進步, each a pen's strokes
    [(50, 493), (174, 493), (174, 598), (192, 598)], [(88, 480), (88, 548), (60, 602)],
    [(228, 602), (228, 490), (354, 490), (354, 551), (228, 551)], [(292, 490), (292, 551)], [(228, 598), (364, 598)],
    [(398, 602), (413, 570), (415, 490), (465, 490), (465, 602)], [(415, 525), (465, 525)], [(413, 560), (465, 560)],
    [(491, 602), (491, 490), (545, 490), (540, 522), (518, 526)], [(491, 545), (542, 545), (498, 602)], [(508, 553), (544, 602)],
    [(583, 490), (636, 490), (608, 520)], [(596, 506), (620, 528)], [(578, 536), (640, 536), (628, 557)], [(610, 536), (610, 600), (594, 600)], [(604, 552), (578, 586)],
    [(668, 484), (644, 516)], [(660, 499), (712, 499), (648, 546)], [(664, 507), (721, 542)], [(642, 560), (715, 560), (715, 602), (698, 602)], [(682, 546), (677, 574), (645, 603)],
    [(876, 604), (876, 497), (998, 497), (998, 604), (876, 604)], [(876, 550), (998, 550)],
    [(1040, 604), (1040, 497), (1163, 497), (1163, 604), (1040, 604)], [(1040, 550), (1163, 550)],
    [(1212, 494), (1230, 511)], [(1203, 536), (1227, 536), (1227, 582), (1203, 603)], [(1227, 586), (1244, 602), (1354, 602)],
    [(1266, 488), (1240, 532)], [(1258, 507), (1258, 582)], [(1304, 488), (1304, 582)], [(1258, 507), (1352, 507)], [(1258, 532), (1348, 532)], [(1258, 556), (1348, 556)], [(1258, 581), (1354, 581)],
    [(1412, 500), (1412, 530)], [(1451, 488), (1451, 530)], [(1451, 507), (1516, 507)], [(1380, 531), (1516, 531)], [(1447, 531), (1447, 580)], [(1412, 546), (1384, 582)], [(1516, 560), (1500, 560), (1464, 603), (1382, 603)],
]
KMB_BOX = (40, 40, 1541, 612)      # the trace's extent: left, top, right, bottom


def tinted(mask, ink):
    im = Image.new('RGBA', mask.size, tuple(ink) + (0,)); im.putalpha(mask)
    return im


def kmb_mark(ink):
    x0, y0, x1, y1 = KMB_BOX
    m = Image.new('L', ((x1 - x0) * 2, (y1 - y0) * 2)); d = ImageDraw.Draw(m)
    at = lambda pts: [((x - x0) * 2, (y - y0) * 2) for x, y in pts]
    for p in (*EMBLEM, LETTERS):
        d.polygon(at(p), fill=255)
    m = m.filter(ImageFilter.GaussianBlur(9)).point(lambda v: 255 if v > 127 else 0)     # the corners a touch round
    d = ImageDraw.Draw(m)
    for s in SLOGAN:
        p = at(s)
        d.line(p, fill=255, width=21, joint='curve')
        for x, y in p:
            d.ellipse((x - 10, y - 10, x + 10, y + 10), fill=255)
    return tinted(m.resize((1501, 572), Image.LANCZOS), ink)


def text(lines, size, ink, align='mm'):
    """lines: (words, font, height as a part of the image, x, y as parts of it)"""
    w, h = size
    m = Image.new('L', (w * 2, h * 2)); d = ImageDraw.Draw(m)
    for words, font, part, x, y in lines:
        d.text((x * w * 2, y * h * 2), words, font=ImageFont.truetype(font, int(part * h * 2)), fill=255, anchor=align)
    return tinted(m.resize(size, Image.LANCZOS), ink)


def ringed(letter, ink, n=256):
    m = Image.new('L', (n * 2, n * 2)); d = ImageDraw.Draw(m)
    d.ellipse((16, 16, n * 2 - 16, n * 2 - 16), outline=255, width=34)
    d.text((n, n), letter, font=ImageFont.truetype(LATIN, int(n * 1.25)), fill=255, anchor='mm')
    return tinted(m.resize((n, n), Image.LANCZOS), ink)


def china_motor_bus(ink):
    """China Motor Bus: bold and leaning, the three capitals half as big again, all on one foot line"""
    big, small = ImageFont.truetype(LATIN, 300), ImageFont.truetype(LATIN, 200)
    m = Image.new('L', (2400, 330)); d = ImageDraw.Draw(m)
    x = 20
    for cap, rest in (('C', 'hina'), ('M', 'otor'), ('B', 'us')):
        d.text((x, 270), cap, font=big, fill=255, anchor='ls'); x += d.textlength(cap, font=big) - 4
        for ch in rest:
            d.text((x, 270), ch, font=small, fill=255, anchor='ls'); x += d.textlength(ch, font=small) - 9
        x += 26
    lean = 0.24
    m = m.transform(m.size, Image.AFFINE, (1, lean, -lean * 270, 0, 1, 0), Image.BICUBIC)
    return tinted(m.crop(m.getbbox()), ink)


def crest(n=256):
    """CMB's round crest: a gold ring lettered round, its white flag on black"""
    import math
    k = n * 4; c = k / 2
    im = Image.new('RGBA', (k, k)); d = ImageDraw.Draw(im)
    disc = lambda r, fill: d.ellipse((c - r * c, c - r * c, c + r * c, c + r * c), fill=fill)
    disc(0.99, (20, 18, 16, 255)); disc(0.94, (244, 226, 170, 255)); disc(0.86, (226, 168, 52, 255)); disc(0.62, (244, 226, 170, 255)); disc(0.57, (20, 18, 22, 255))
    d.polygon([(c + x * c, c + y * c) for x, y in ((-0.42, -0.10), (0.42, -0.36), (0.36, 0.20), (-0.36, 0.36))], fill=(248, 246, 240, 255))
    d.polygon([(c + x * c, c + y * c) for x, y in ((-0.22, 0.02), (0.24, -0.14), (0.16, 0.10), (-0.24, 0.22))], fill=(172, 30, 34, 255))
    font = ImageFont.truetype(LATIN, int(k * 0.10)); words = 'CHINA MOTOR BUS CO LTD'
    for i, ch in enumerate(words):
        a = math.radians(-125 + 250 * i / (len(words) - 1))
        g = Image.new('L', (k // 6, k // 6)); ImageDraw.Draw(g).text((k // 12, k // 12), ch, font=font, fill=255, anchor='mm')
        g = g.rotate(-math.degrees(a), Image.BICUBIC)
        im.paste((30, 22, 14, 255), (int(c + 0.74 * c * math.sin(a) - k / 12), int(c - 0.74 * c * math.cos(a) - k / 12)), g)
    return im.resize((n, n), Image.LANCZOS)


def fitted(words, font, width, height, ink, lean=0.0):
    """one line of words filling width x height"""
    f = ImageFont.truetype(font, 300)
    m = Image.new('L', (int(f.getlength(words)) + 260, 460)); ImageDraw.Draw(m).text((120, 230), words, font=f, fill=255, anchor='lm')
    if lean:
        m = m.transform(m.size, Image.AFFINE, (1, lean, -lean * 330, 0, 1, 0), Image.BICUBIC)
    return tinted(m.crop(m.getbbox()).resize((width, height), Image.LANCZOS), ink)


def hot_line(red, black, k=400):
    """CMB's hot line advert between the decks of LV18, 7.70 x 0.56 m, k pixels a metre; places in metres, off the photograph"""
    im = Image.new('RGBA', (int(7.70 * k), int(0.56 * k)))
    def put(piece, x, y):
        im.alpha_composite(piece, (int(x * k), int(y * k)))
    px = lambda v: int(v * k)
    for words, x0, x1 in (('中華汽車有限公司', 0.06, 2.60), ('熱線電話服務', 3.05, 5.12)):       # set wide apart, as painted
        w = 0.215
        for i, ch in enumerate(words):
            put(fitted(ch, CHINESE, px(w), px(0.215), red), x0 + (x1 - x0 - w) * i / (len(words) - 1), 0.03)
    for y in (0.125, 0.40):
        put(Image.new('RGBA', (px(0.27), px(0.032)), tuple(red) + (255,)), 2.70, y)
    x = 0.02       # China Motor Bus Co., Ltd.: capitals bigger, leaning
    big, small = ImageFont.truetype(LATIN, 300), ImageFont.truetype(LATIN, 200)
    m = Image.new('L', (3400, 400)); d = ImageDraw.Draw(m); at = 60
    for cap, rest in (('C', 'hina'), ('M', 'otor'), ('B', 'us'), ('C', 'o.,'), ('L', 'td.')):
        for ch, f in ((cap, big), *((c, small) for c in rest)):
            d.text((at, 300), ch, font=f, fill=255, anchor='ls'); at += d.textlength(ch, font=f) - 5
        at += 34
    m = m.transform(m.size, Image.AFFINE, (1, 0.2, -60, 0, 1, 0), Image.BICUBIC)
    put(tinted(m.crop(m.getbbox()).resize((px(2.60), px(0.225)), Image.LANCZOS), red), x, 0.305)
    put(fitted('HOT LINE SERVICE', LATIN, px(2.08), px(0.185), red, 0.1), 3.05, 0.31)
    phone = Image.new('L', (400, 320)); d = ImageDraw.Draw(phone)      # a telephone: the handset over the dial
    d.rounded_rectangle((10, 30, 390, 95), 32, fill=255); d.rounded_rectangle((10, 40, 95, 140), 20, fill=255); d.rounded_rectangle((305, 40, 390, 140), 20, fill=255)
    d.polygon([(130, 120), (270, 120), (365, 310), (35, 310)], fill=255); d.ellipse((145, 160, 255, 270), fill=0)
    put(tinted(phone.resize((px(0.36), px(0.29)), Image.LANCZOS), black), 5.20, 0.14)
    put(Image.new('RGBA', (px(0.20), px(0.032)), tuple(black) + (255,)), 5.62, 0.27)
    put(fitted('5658556', LATIN, px(1.78), px(0.32), black), 5.88, 0.12)
    return im


def lantao_crest(n=256):
    """Lantao Bus's round crest: a white ring edged in navy, the island on pale blue"""
    k = n * 4; c = k / 2
    im = Image.new('RGBA', (k, k)); d = ImageDraw.Draw(im)
    disc = lambda r, fill: d.ellipse((c - r * c, c - r * c, c + r * c, c + r * c), fill=fill)
    navy, white = (32, 34, 86, 255), (238, 242, 244, 255)
    disc(0.99, navy); disc(0.92, white); disc(0.68, navy); disc(0.62, (176, 218, 232, 255))
    import math
    for i in range(16):      # the lettering round it, too small to read in the photographs: ticks
        a = math.radians(22.5 * i + 8); u, v = math.sin(a), -math.cos(a)
        d.line([(c + 0.73 * c * u, c + 0.73 * c * v), (c + 0.87 * c * u, c + 0.87 * c * v)], fill=navy, width=int(k * 0.022))
    isle = ((-0.42, 0.20), (-0.30, 0.02), (-0.14, -0.02), (0.02, -0.20), (0.22, -0.34), (0.36, -0.36), (0.30, -0.18), (0.40, -0.06), (0.24, 0.06), (0.16, 0.20), (0.00, 0.18), (-0.08, 0.32), (-0.26, 0.26), (-0.34, 0.34))
    d.polygon([(c + x * c, c + y * c) for x, y in isle], fill=(34, 128, 158, 255))
    return im.resize((n, n), Image.LANCZOS)


if __name__ == '__main__':
    import sys
    a = {'kmb': lambda: kmb_mark((178, 20, 28)), 'cmb': lambda: china_motor_bus((240, 240, 236)), 'crest': crest, 'nlb': lantao_crest, 'hot': lambda: hot_line((158, 14, 20), (18, 18, 20))}[sys.argv[2]](); b = Image.new('RGBA', a.size, (90, 130, 190, 255)); b.alpha_composite(a); b.save(sys.argv[1])
