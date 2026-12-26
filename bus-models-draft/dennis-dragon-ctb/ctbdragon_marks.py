"""Citybus's lettering for the 12 m Dragon, drawn here as shapes; no photograph goes in. Each function returns an RGBA image.
The stretched words and the plates are the Condor's (../dennis-condor-da/condor_marks.py)."""
import math
import os
import sys

from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'dennis-condor-da'))
import condor_marks as C  # noqa: E402

K = C.K
GLASS = (15, 17, 17, 255)
BOLD = '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'

# the C with the arrow cut out of it, in units of its own radius about its centre, y downwards: read off 860's and 802's fronts
UPPER = [(0.07, -0.75), (0.07, -0.44), (0.65, -0.44), (0.50, -0.66), (0.30, -0.95)]
STREAKS = [((0.12, -1.00), (0.34, -0.93), (1.20, -0.985)), ((0.28, -0.90), (0.42, -0.78), (1.42, -0.815)), ((0.40, -0.75), (0.53, -0.62), (1.60, -0.645)), ((0.50, -0.58), (0.66, -0.44), (1.80, -0.465))]
LOWER = [(0.68, 0.47), (0.60, 0.62), (0.45, 0.78), (0.25, 0.93), (0.0, 1.0)]
NOTCH = [(-0.12, 0.47), (-0.19, 0.77), (-0.81, 0.0), (0.07, -0.75)]
BOX = (-1.0, -1.0, 5.75, 1.0)      # the whole mark: the C, CITYBUS 城巴 beside it, the line under them
ARROW = (-1.0, -1.0, 1.80, 1.0)    # the C alone


def _c(d, at, ink, streaks=True):
    left = [(math.cos(a), -math.sin(a)) for a in (math.radians(v) for v in range(72, 271, 3))]      # over the top, down the left, to the foot
    d.polygon([at(*p) for p in [(0.65, -0.44), (0.50, -0.66), *left, *reversed(LOWER[:-1]), *NOTCH, (0.07, -0.44)]], fill=ink)
    if streaks:
        for a, b, tip in STREAKS:
            d.polygon([at(*a), at(*tip), at(*b)], fill=ink)


def mark(k, red, navy, whole=True):
    """`k`: pixels to the C's radius"""
    q = 3; x0, y0, x1, y1 = BOX if whole else ARROW
    m = Image.new('L', (int((x1 - x0) * k * q), int((y1 - y0) * k * q))); at = lambda x, y: ((x - x0) * k * q, (y - y0) * k * q)
    d = ImageDraw.Draw(m); _c(d, at, 255)
    if whole:
        d.polygon([at(0.2, 0.47), at(5.55, 0.47), at(5.55, 0.52), at(0.5, 0.58)], fill=255)
    size = (int((x1 - x0) * k), int((y1 - y0) * k)); im = K.tinted(m.resize(size, Image.LANCZOS), red)
    if whole:
        words = Image.new('L', m.size)
        for t, font, a, b, y, z, bold, lean in (('CITYBUS', C.SLANT, 0.02, 3.83, -0.32, 0.37, 0, 0), ('城巴', C.ZH, 3.95, 5.70, -0.36, 0.40, 9, 0.16)):
            p, r = at(a, y), at(b, z); words.paste(255, (int(p[0]), int(p[1])), C.stretched(t, font, r[0] - p[0], r[1] - p[1], bold, lean))
        im.alpha_composite(K.tinted(words.resize(size, Image.LANCZOS), navy))
    return im


def dots(im, words, font, x, y, h, rows, ink, tracking=0.0, wide=1.0):
    """words in a matrix of round dots, `rows` high, from x, their head at y"""
    f = ImageFont.truetype(font, 200); p = h / rows; d = ImageDraw.Draw(im); q = 4
    for ch in words:
        if ch == ' ':
            x += 4 * p; continue
        b = f.getbbox(ch) if ord(ch) < 999 else (0, *f.getbbox('國')[1:3], f.getbbox('國')[3])
        hh = f.getbbox('H'); top, foot = (hh[1], hh[3]) if ord(ch) < 999 else (b[1], b[3]); lower = ch.islower() and ch in 'gpqy'
        g = Image.new('L', (b[2] - b[0], foot - top + (60 if lower else 0))); ImageDraw.Draw(g).text((-b[0], -top), ch, font=f, fill=255)
        n = max(1, round(g.width / (foot - top) * rows * wide)); m = round(rows * g.height / (foot - top)); g = g.resize((n * q, m * q), Image.LANCZOS).resize((n, m), Image.BOX)
        for i in range(n):
            for j in range(m):
                if g.getpixel((i, j)) > 105:
                    d.ellipse((x + i * p + p * 0.04, y + j * p + p * 0.04, x + (i + 1) * p - p * 0.04, y + (j + 1) * p - p * 0.04), fill=(*ink, 255))
        x += (n + 1.4 + tracking) * p
    return x


def measure(words, font, h, rows, tracking=0.0, wide=1.0):
    return dots(Image.new('RGBA', (8, 8)), words, font, 0, 0, h, rows, (0, 0, 0), tracking, wide) - (1.4 + tracking) * h / rows


def blind_front(w, h, zh, en, number, ink, red, navy):
    """802's: Citybus's orange strip at the top left, the place in Chinese over English under it, the number to the right"""
    im = Image.new('RGBA', (w, h), GLASS); d = ImageDraw.Draw(im)
    for a, b, c, e in ((0.085, 0.33, 0.590, 0.965), (0.655, 0.20, 0.955, 0.900)):      # the two matrices, a shade darker
        d.rectangle((a * w, b * h, c * w, e * h), fill=(8, 9, 9, 255))
    x0, x1, y0, y1 = 0.085 * w, 0.590 * w, 0.045 * h, 0.300 * h
    d.rectangle((x0, y0, x1, y1), fill=(214, 160, 32, 255))
    m = mark(int((y1 - y0) * 0.36), red, navy); im.alpha_composite(m, (int((x0 + x1 - m.width) / 2), int((y0 + y1 - m.height) / 2)))
    mid = 0.3375 * w
    ph = 0.265 * h; dots(im, zh, C.ZH, mid - measure(zh, C.ZH, ph, 18, 3) / 2, 0.385 * h, ph, 18, ink, 3)
    ph = 0.165 * h; dots(im, en, BOLD, mid - measure(en, BOLD, ph, 11) / 2, 0.735 * h, ph, 11, ink)
    ph = 0.480 * h; dots(im, number, BOLD, 0.805 * w - measure(number, BOLD, ph, 26, 1.0, 0.60) / 2, 0.310 * h, ph, 26, ink, 1.0, 0.60)
    return im


def number_box(w, h, number, ink, part=0.62, rows=16):
    im = Image.new('RGBA', (w, h), GLASS); ph = part * h
    dots(im, number, BOLD, (w - measure(number, BOLD, ph, rows, 0.6, 0.85)) / 2, (h - ph) / 2, ph, rows, ink, 0.6, 0.85)
    return im


def words(t, w, h, ink, font=BOLD):
    return K.tinted(C.stretched(t, font, w, h), ink)


def lines(rows, w, h, ink, align=0.0):
    """rows of small words, each as long as it wants"""
    m = Image.new('L', (w, h)); n = len(rows); rh = h / (n + 0.6 * (n - 1))
    for i, t in enumerate(rows):
        font = C.ZH if ord(t[0]) > 999 else K.LATIN; tw = min(w, ImageFont.truetype(font, 300).getlength(t) / 300 * rh * (1.3 if font == K.LATIN else 1.1))
        m.paste(255, (int((w - tw) * align), int(i * rh * 1.6)), C.stretched(t, font, tw, rh))
    return K.tinted(m, ink)
