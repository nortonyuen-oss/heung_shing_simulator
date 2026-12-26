"""The Dragon's own lettering, drawn here as shapes; no photograph goes in. Each function returns an RGBA image.
The KMB mark is the Victory II's (../leyland-victory2/markings.py), the stretched words the Condor's (../dennis-condor-da/condor_marks.py)."""
import os
import sys

from PIL import Image, ImageDraw

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'dennis-condor-da'))
import condor_marks as C  # noqa: E402

K = C.K
GLASS = (13, 14, 14, 255)
WHITE = (238, 240, 236)


def kmb(red, brown):
    """the mark in red, its slogan 九巴服務 日日進步 under it in a dark red-brown"""
    m = K.kmb_mark(red); w, h = m.size; cut = int(h * (460 - K.KMB_BOX[1]) / (K.KMB_BOX[3] - K.KMB_BOX[1]))
    foot = m.crop((0, cut, w, h)); m.paste(K.tinted(foot.getchannel('A'), brown), (0, cut))
    return m


def digits(im, words, x, y, h, wide, ink, gap=0.12):
    """a number from x, its foot at y: figures h high, a letter after them smaller"""
    for ch in words:
        k = 0.68 if ch.isalpha() else 1.0; cw = h * wide * k * (0.5 if ch == '1' else 1.0)
        im.paste((*ink, 255), (int(x), int(y - h * k)), C.stretched(ch, K.LATIN, cw, h * k)); x += cw + h * gap


def blind_front(w, h, zh, en, number):
    """behind one wide glass: the place in two lines on its own small roller, the number on another"""
    im = Image.new('RGBA', (w, h), GLASS); d = ImageDraw.Draw(im)
    for a, b, c, e in ((0.125, 0.475, 0.94, 0.52), (0.635, 0.49, 0.93, 0.92)):      # the rollers' apertures, a shade darker
        d.rectangle((a * w, b * h, e * w, c * h), fill=(5, 5, 6, 255))
    n = len(zh); cw = 0.082 * w; pitch = min(0.128 * w, 0.32 * w / n); x = 0.330 * w - (pitch * (n - 1) + cw) / 2
    for i, ch in enumerate(zh):
        im.paste((*WHITE, 255), (int(x + pitch * i), int(0.505 * h)), C.stretched(ch, C.ZH, cw, 0.155 * h, 5))
    ew = min(0.36 * w, C.ImageFont.truetype(K.LATIN, 300).getlength(en) / 300 * 0.165 * h * 1.12)
    im.paste((*WHITE, 255), (int(0.330 * w - ew / 2), int(0.705 * h)), C.stretched(en, K.LATIN, ew, 0.130 * h))
    digits(im, number, 0.685 * w, 0.875 * h, 0.345 * h, 0.60, WHITE, 0.09)
    return im


def number_box(w, h, number, high, wide, end=None):
    """the side's and the back's: the number to the left; `end`: from here on, the roller's end blank"""
    im = Image.new('RGBA', (w, h), GLASS); d = ImageDraw.Draw(im)
    if end:
        d.rectangle((end * w, 0, w, h), fill=(34, 36, 37, 255)); d.line((end * w, 0, end * w, h), fill=(70, 73, 74, 255), width=max(2, w // 200))
    digits(im, number, 0.15 * w, (0.5 + high / 2) * h, high * h, wide, WHITE, 0.09)
    return im


def person(ink, down=False, n=300):
    """the little figure by a door, climbing on or stepping down"""
    m = Image.new('L', (n, int(n * 1.4))); d = ImageDraw.Draw(m); u = n / 10
    line = lambda pts, w: (d.line([(x * u, y * u) for x, y in pts], fill=255, width=int(w * u), joint='curve'), [d.ellipse(((x - w / 2) * u, (y - w / 2) * u, (x + w / 2) * u, (y + w / 2) * u), fill=255) for x, y in pts])
    d.ellipse((4.6 * u, 0.2 * u, 6.4 * u, 2.0 * u), fill=255)
    line([(5.4, 3.1), (5.2, 6.8)], 1.9); line([(5.6, 3.2), (7.6, 5.0), (8.6, 4.4)], 0.8); line([(5.0, 3.2), (3.4, 5.4)], 0.8)
    line([(5.3, 7.0), (7.0, 8.4), (6.8, 10.6)] if not down else [(5.3, 7.0), (6.2, 9.0), (7.6, 11.0)], 1.0); line([(5.0, 7.0), (4.6, 9.6), (3.0, 11.6)], 1.0)
    line([(1.0, 13.2), (4.4, 13.2), (4.4, 11.9), (8.8, 11.9)] if not down else [(1.0, 11.9), (5.6, 11.9), (5.6, 13.2), (9.0, 13.2)], 0.55)
    if down:
        m = m.transpose(Image.FLIP_LEFT_RIGHT)
    return K.tinted(m, ink)


def lines(rows, w, h, ink, align=1.0):
    """rows of small words, each as long as it wants, to the right (1.0), the middle (0.5) or the left (0.0)"""
    m = Image.new('L', (w, h)); n = len(rows); rh = h / (n + 0.6 * (n - 1))
    for i, t in enumerate(rows):
        font = C.ZH if ord(t[0]) > 999 else K.LATIN; tw = min(w, C.ImageFont.truetype(font, 300).getlength(t) / 300 * rh * (1.3 if font == K.LATIN else 1.1))
        m.paste(255, (int((w - tw) * align), int(i * rh * 1.6)), C.stretched(t, font, tw, rh))
    return K.tinted(m, ink)


if __name__ == '__main__':      # a look at them: python dragon_marks.py out.png
    R, B = (176, 14, 26), (112, 44, 26); row = [kmb(R, B).resize((900, 343)), blind_front(1400, 540, '美林', 'MEI LAM', '80'), number_box(600, 250, '80', 0.70, 0.80, 0.72), number_box(560, 310, '80', 0.56, 0.57), person(B), person(B, True),
                                                 lines(['UPPER DECK SEATING CAPACITY', 'LOWER DECK SEATING CAPACITY', 'STANDING CAPACITY'], 700, 130, B), C.plate(1000, 206, 'GK9754', (226, 226, 220), False)]
    im = Image.new('RGBA', (1450, sum(r.height + 14 for r in row)), (225, 210, 150, 255)); y = 7
    for r in row:
        im.alpha_composite(r.convert('RGBA'), (8, y)); y += r.height + 14
    im.save(sys.argv[1])
