"""The Condor's own lettering, drawn here as shapes; no photograph goes in. Each function returns an RGBA image, clear round the marks.
The general ones (CMB's name and crest, plain words) are the Victory II's: ../leyland-victory2/markings.py."""
import math
import os
import sys

from PIL import Image, ImageDraw, ImageFilter, ImageFont

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'leyland-victory2'))
import markings as K  # noqa: E402

SERIF = '/usr/share/fonts/truetype/liberation/LiberationSerif-Italic.ttf'
SERIF_CAPS = '/usr/share/fonts/truetype/liberation/LiberationSerif-BoldItalic.ttf'
SLANT = '/usr/share/fonts/truetype/liberation/LiberationSans-BoldItalic.ttf'
ZH = K.CHINESE


def smooth(pts, n=14):
    """a curve through the points (Catmull-Rom)"""
    p = [pts[0], *pts, pts[-1]]; out = []
    for a, b, c, d in zip(p, p[1:], p[2:], p[3:]):
        for i in range(n):
            t = i / n
            out.append(tuple(0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3) for k in range(len(b))))
    return out + [pts[-1]]


def brush(d, pts, fill=255):
    """a stroke through (x, y, width) points, its width running with it"""
    q = smooth(pts)
    for (x, y, w), (u, v, s) in zip(q, q[1:]):
        k = max(1, int(math.hypot(u - x, v - y) / 2))
        for i in range(k):
            t = i / k; r = (w + (s - w) * t) / 2; a, b = x + (u - x) * t, y + (v - y) * t
            d.ellipse((a - r, b - r, a + r, b + r), fill=fill)


def shaded(mask, top, foot):
    """dark at the head, fading towards the foot, as the purple lettering is painted"""
    h = mask.height; im = Image.new('RGBA', mask.size); d = ImageDraw.Draw(im)
    for y in range(h):
        t = max(0.0, min(1.0, (y / h - 0.10) / 0.85))
        d.line((0, y, mask.width, y), fill=tuple(int(a + (b - a) * t) for a, b in zip(top, foot)) + (255,))
    im.putalpha(mask)
    return im


def stretched(words, font, w, h, bold=0, lean=0.0):
    """one line of words, its ink filling w x h, as a mask"""
    f = ImageFont.truetype(font, 300); m = Image.new('L', (int(f.getlength(words)) + 400, 520)); ImageDraw.Draw(m).text((200, 260), words, font=f, fill=255, anchor='lm')
    if bold:
        m = m.filter(ImageFilter.MaxFilter(bold))
    if lean:
        m = m.transform(m.size, Image.AFFINE, (1, lean, -lean * 380, 0, 1, 0), Image.BICUBIC)
    return m.crop(m.getbbox()).resize((max(1, int(w)), max(1, int(h))), Image.LANCZOS)


def script_words(w, h):
    """Air Conditioned Bus: narrow leaning serif, the A's left foot curled up into a hook"""
    m = Image.new('L', (w, h)); part = lambda t, x0, x1, y0, y1, bold=5: m.paste(255, (int(x0 * w), int(y0 * h)), stretched(t, SERIF, (x1 - x0) * w, (y1 - y0) * h, bold))
    part('Air', 0.035, 0.205, 0.07, 0.93); part('Conditioned', 0.285, 0.775, 0.02, 0.96); part('Bus', 0.840, 1.0, 0.05, 0.95)
    d = ImageDraw.Draw(m); u = h
    X = lambda v: 0.035 * w + v * u; Y = lambda v: v * u
    brush(d, [(X(0.10), Y(0.90), 0.035 * u), (X(-0.03), Y(0.95), 0.050 * u), (X(-0.13), Y(0.86), 0.062 * u), (X(-0.12), Y(0.70), 0.060 * u), (X(0.00), Y(0.61), 0.050 * u), (X(0.09), Y(0.66), 0.070 * u)])
    return m


def aircon_side(w, h, left, zh, en, right, top, foot):
    """DA1's strip: waves, 空調巴士, Air Conditioned Bus, waves; each a (start, end) as parts of the width"""
    m = Image.new('L', (w, h)); d = ImageDraw.Draw(m)
    a, b = left[0] * w, left[1] * w; s = b - a
    for y in (0.17, 0.53, 0.88):      # upright at the left, waving away to a point at the right
        brush(d, [(a + s * t, h * (y + dy), h * wd) for t, dy, wd in ((0.07, -0.035, 0.115), (0.22, 0.010, 0.125), (0.38, 0.012, 0.100), (0.56, -0.040, 0.070), (0.74, -0.080, 0.045), (0.90, -0.070, 0.024), (1.0, -0.045, 0.008))])
    a, b = right[0] * w, right[1] * w; s = b - a
    for y, t0 in ((0.10, 0.0), (0.44, 0.42), (0.78, 0.50)):      # the first the longest, over the last word
        q = lambda t: a + s * (t0 + (1 - t0) * t)
        brush(d, [(q(t), h * (y + dy), h * wd) for t, dy, wd in ((0.0, 0.055, 0.008), (0.14, 0.075, 0.028), (0.32, 0.060, 0.058), (0.55, 0.0, 0.090), (0.76, -0.030, 0.105), (0.94, -0.030, 0.105), (1.04, -0.030, 0.105))])
    for x in (left[0], right[1]):      # the waves' ends cut upright
        at = int(x * w); d.rectangle((at - int(0.2 * h), 0, at, h) if x == left[0] else (at, 0, at + int(0.3 * h), h), fill=0)
    x0, x1 = zh[0] * w, zh[1] * w; cw = (x1 - x0) * 0.205
    for i, ch in enumerate('空調巴士'):
        m.paste(255, (int(x0 + (x1 - x0 - cw) * i / 3), int(0.13 * h)), stretched(ch, ZH, cw, 0.77 * h))
    s = script_words(int((en[1] - en[0]) * w), int(0.80 * h)); m.paste(255, (int(en[0] * w), int(0.10 * h)), s)
    return shaded(m, top, foot)


def aircon_words(w, h, top, foot):
    return shaded(script_words(w, h), top, foot)


def characters(chs, w, h, top, foot):
    """characters one above another"""
    m = Image.new('L', (w, h)); n = len(chs); ch_h = h / (n + 0.45 * (n - 1))
    for i, ch in enumerate(chs):
        m.paste(255, (0, int(i * ch_h * 1.45)), stretched(ch, ZH, w, ch_h))
    return shaded(m, top, foot)


def capitals(w, h, ink):
    """AIR-CONDITIONED BUS in leaning serif capitals"""
    return K.tinted(stretched('AIR-CONDITIONED BUS', SERIF_CAPS, w, h), ink)


def spaced(words, w, h, ink, bold=0, lean=0.0):
    """characters set apart across the width"""
    m = Image.new('L', (w, h)); n = len(words); cw = min(h * 1.0, w / n)
    for i, ch in enumerate(words):
        m.paste(255, (int((w - cw) * i / max(1, n - 1)), 0), stretched(ch, ZH, cw, h, bold, lean))
    return K.tinted(m, ink)


def blind(w, h, zh, en, number, ink, ground=None, number_ground=None, zh_first=True, number_ink=None):
    """the destination glass: the place in two lines, then the number; some of CMB's blinds are white on red"""
    im = Image.new('RGBA', (w, h), (10, 10, 11, 255)); d = ImageDraw.Draw(im)
    x0, x1 = 0.175 * w, 0.545 * w
    if ground:
        d.rectangle((x0 - 0.02 * w, 0.10 * h, x1 + 0.02 * w, 0.90 * h), fill=(*ground, 255))
    rows = [(zh, ZH, 0.36, 5), (en, K.LATIN, 0.22, 0)]
    if not zh_first:
        rows.reverse()
    y = 0.17
    for words, font, part, bold in rows:
        ph = part * h
        natural = ImageFont.truetype(font, 300); pw = min(x1 - x0, natural.getlength(words) / 300 * ph * (1.12 if font == ZH else 1.38))
        if font == ZH and len(words) < 4:
            t = spaced(words, int(min(x1 - x0, ph * 1.55 * len(words))), int(ph), ink, bold)
        else:
            t = K.tinted(stretched(words, font, pw, ph, bold), ink)
        im.alpha_composite(t, (int((x0 + x1 - t.width) / 2), int(y * h))); y += part + 0.08
    nh = 0.62 * h; cw = 0.068 * w; x = 0.635 * w
    for ch in number:
        cell = (int(x), int(0.19 * h))
        if number_ground:
            d.rectangle((cell[0] - 0.012 * w, 0.10 * h, cell[0] + cw + 0.012 * w, 0.90 * h), fill=(*number_ground, 255))
        t = stretched(ch, K.LATIN, cw * (0.45 if ch == '1' else 1.0), nh); im.paste((*(number_ink or ink), 255), (int(cell[0] + (cw - t.width) / 2), cell[1]), t); x += cw * 1.42
    return im


def small_number(w, h, number, ink, part=0.72):
    im = Image.new('RGBA', (w, h), (10, 10, 11, 255)); f = ImageFont.truetype(K.LATIN, 300)
    nw = min(0.84 * w, f.getlength(number) / 300 * part * h * 1.25)
    im.paste((*ink, 255), (int((w - nw) / 2), int((1 - part) / 2 * h)), stretched(number, K.LATIN, nw, part * h))
    return im


def plate(w, h, number, ground, two_lines=True):
    im = Image.new('RGBA', (w, h), (*ground, 255)); d = ImageDraw.Draw(im); black = (18, 18, 18, 255)
    d.rectangle((3, 3, w - 4, h - 4), outline=black, width=max(3, h // 45))
    if two_lines:
        a, b = number.split()
        for words, y, x in ((a, 0.10, 0.30), (b, 0.53, 0.14)):
            im.paste(black, (int(x * w), int(y * h)), stretched(words, K.LATIN, (1 - 2 * x) * w, 0.36 * h))
    else:
        im.paste(black, (int(0.06 * w), int(0.17 * h)), stretched(number, K.LATIN, 0.88 * w, 0.66 * h))
    return im


def first_bus(k, side):
    """新巴's mark, 1.80 wide by 1.00 high in its disc's diameters (k pixels each): waves in green, a leaning white 1 in an orange disc (in a white
    ring on the orange side), 新巴 and FIRST BUS in purple"""
    W, H = int(4.45 * k), int(1.45 * k); im = Image.new('RGBA', (W, H)); at = lambda x, y: (x * k, (y + 0.15) * k)
    green, orange, purple, white = (22, 92, 72, 255), (224, 78, 26, 255), (66, 46, 122, 255), (244, 244, 242, 255)
    layer = Image.new('L', im.size); d = ImageDraw.Draw(layer)
    wave = [(0.06, 1.10, .075), (0.20, 0.92, .085), (0.42, 0.68, .045), (0.68, 0.52, .040), (0.78, 0.58, .055), (0.86, 0.84, .060), (0.99, 0.95, .038), (1.18, 0.80, .032), (1.40, 0.55, .048), (1.47, 0.62, .055), (1.52, 0.84, .058), (1.62, 0.89, .035),
            (1.78, 0.72, .032), (1.95, 0.45, .052), (1.98, 0.62, .058), (2.04, 0.84, .052), (2.14, 0.87, .034), (2.28, 0.74, .030), (2.46, 0.62, .022), (2.62, 0.60, .018)]
    brush(d, [(*at(x, y), w * k) for x, y, w in wave]); im.paste(green, (0, 0), layer)
    d = ImageDraw.Draw(im); cx, cy = at(3.0, 0.50); r = 0.5 * k
    if side:
        d.ellipse((cx - r * 1.12, cy - r * 1.12, cx + r * 1.12, cy + r * 1.12), outline=white, width=int(0.055 * k))
    else:
        d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=orange)
    one = [(2.93, 0.94), (3.13, 0.94), (3.24, 0.06), (3.10, 0.06), (2.88, 0.24), (2.87, 0.31), (3.03, 0.27)]
    d.polygon([at(x, y) for x, y in one], fill=white)
    layer = Image.new('L', im.size); brush(ImageDraw.Draw(layer), [(*at(x, y), w * k) for x, y, w in ((2.62, 0.60, .02), (2.86, 0.56, .035), (3.08, 0.46, .06), (3.36, 0.40, .03))]); im.paste(green, (0, 0), layer)
    x0 = 3.66
    im.paste(purple, tuple(int(v) for v in at(x0, 0.14)), stretched('新巴', ZH, 0.74 * k, 0.42 * k, 5, 0.12))
    im.paste(purple, tuple(int(v) for v in at(x0 - 0.04, 0.72)), stretched('FIRST BUS', SLANT, 0.76 * k, 0.15 * k))
    return im


STOPS = [('香港仔', 'Aberdeen', 231), ('華富', 'Wah Fu', 342), ('置富', 'Chi Fu', 450), ('薄扶林', 'Pok Fu Lam', 565), ('西營盤', 'Sai Ying Poon', 676),
         ('佐敦', 'Jordan', 1291), ('油麻地', 'Yau Ma Tei', 1404), ('旺角', 'Mong Kok', 1515), ('深水埗', 'Sham Shui Po', 1628), ('蘇屋', 'So Uk', 1744)]
TITLE = (757, 1235)      # places along the strip in units of 1/174.5 m, off the square-on photograph of the DA38 model


def crossing_side(k, ink=(240, 242, 238)):
    """西隧巴士970號's strip between the decks, from 187 to 1776 units by 0.70 m, k pixels a metre: the ten stops and the title"""
    u = k / 174.5; x0 = 187; w, h = int((1776 - x0) * u), int(0.52 * k); m = Image.new('L', (w, h)); d = ImageDraw.Draw(m)
    X = lambda v: (v - x0) * u; Y = lambda v: (v - 238) * u
    for zh, en, c in STOPS:
        cw, n = 30.0 * u, len(zh)
        for i, ch in enumerate(zh):
            m.paste(255, (int(X(c) + (i - n / 2) * cw + 0.03 * cw), int(Y(243))), stretched(ch, ZH, 0.94 * cw, 34 * u, 9))
        d.ellipse((X(c) - 8 * u, Y(289) - 8 * u, X(c) + 8 * u, Y(289) + 8 * u), fill=255)
        half = min(1.0, len(en) / 12) * 51 * u + 4 * u; drop = 1.22 if any(q in en for q in 'gp') else 1.0
        m.paste(255, (int(X(c) - half), int(Y(304))), stretched(en, K.LATIN, 2 * half, 14.5 * u * drop, 5))
    a, b = TITLE; f = [('西', 1), ('隧', 1), ('巴', 1), ('士', 1), ('9', .72), ('7', .72), ('0', .72), ('號', 1)]; unit = (b - a - 14) * u / sum(v for _, v in f); x = X(a + 5)
    for ch, v in f:
        m.paste(255, (int(x), int(Y(242))), stretched(ch, ZH if ord(ch) > 999 else K.LATIN, unit * v * 0.96 + 10 * u, 57 * u, (9 if ch in '隧號' else 17) if ord(ch) > 999 else 7, 0.16)); x += unit * v
    m.paste(255, (int(X(a)), int(Y(303))), stretched('Western Harbour Crossing Bus Route 970', SLANT, (1221 - a) * u, 21 * u, 3))
    return K.tinted(m, ink)


def crossing_front(k, ink=(240, 242, 238)):
    """round the front box, 2.26 x 0.72 m: the title over it, a line down each side with the stops hung on it (DA37)"""
    w, h = int(2.26 * k), int(0.72 * k); m = Image.new('L', (w, h)); d = ImageDraw.Draw(m); p = lambda x, z: (x * k, z * k)
    t = int(0.016 * k)
    for sg in (0, 1):
        X = (lambda v: v) if not sg else (lambda v: 2.26 - v)
        line = [p(X(0.52), 0.05), p(X(0.13), 0.05)] + [p(X(0.13 - 0.08 * math.sin(a)), 0.13 - 0.08 * math.cos(a)) for a in (math.pi / 2 * i / 6 for i in range(7))] + [p(X(0.05), 0.64)]
        d.line(line, fill=255, width=t, joint='curve')
        for i, (zh, _, _) in enumerate(STOPS[5:] if sg else STOPS[:5]):
            z = 0.24 + 0.10 * i; c = p(X(0.05), z); r = 0.018 * k
            d.ellipse((c[0] - r, c[1] - r, c[0] + r, c[1] + r), fill=255)
            ww = 0.056 * len(zh); a = (0.085 if not sg else 2.26 - 0.085 - ww)
            m.paste(255, tuple(int(v) for v in p(a, z - 0.028)), stretched(zh, ZH, ww * k, 0.056 * k, 7))
    f = [('西', 1), ('隧', 1), ('巴', 1), ('士', 1), ('9', .72), ('7', .72), ('0', .72), ('號', 1)]; unit = 0.98 * k / sum(v for _, v in f); x = 0.64 * k
    for ch, v in f:
        m.paste(255, (int(x), int(0.015 * k)), stretched(ch, ZH if ord(ch) > 999 else K.LATIN, unit * v, 0.125 * k, (7 if ch in '隧號' else 15) if ord(ch) > 999 else 5, 0.16)); x += unit * v
    return K.tinted(m, ink)


if __name__ == '__main__':      # a look at them: python condor_marks.py out.png
    P, F = (92, 58, 150), (186, 168, 206)
    rows = [aircon_side(2400, 200, (0, .08), (.115, .36), (.43, .91), (.905, 1), P, F), aircon_words(1000, 130, P, F), first_bus(220, True), first_bus(220, False), crossing_side(240), crossing_front(500),
            blind(1610, 418, '灣仔碼頭', 'WAN CHAI FERRY', '543', (240, 240, 236), (196, 22, 30), zh_first=False), blind(1610, 418, '北角', 'North Point', '23', (214, 226, 60)), plate(400, 200, 'EM 8539', (232, 232, 226))]
    im = Image.new('RGBA', (2450, sum(r.height + 20 for r in rows)), (120, 140, 150, 255)); y = 10
    for r in rows:
        im.alpha_composite(r, (10, y)); y += r.height + 20
    im.save(sys.argv[1])
