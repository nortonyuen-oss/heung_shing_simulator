"""One page of a boat's views, those that have been rendered: python sheet.py DIR LOOK OUT.jpg TITLE LENGTH_M [view=label ...]"""
import os
import sys

from PIL import Image, ImageDraw, ImageFont

D, look, out, title, metres = sys.argv[1:6]
F = lambda s: ImageFont.truetype('/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc', s)
im = lambda n: Image.open(f'{D}/{look}_{n}.png').convert('RGB')
W, G = 2400, 16
rows = [[('port', '左舷'), ('starboard', '右舷')], [('top', '俯視'), ('bow', '船頭'), ('stern', '船尾')], [('a_bow_starboard', '右前'), ('a_bow_port', '左前')], [('a_stern_starboard', '右後'), ('a_stern_port', '左後')]]
if len(sys.argv) > 6: rows.append([(n.split('=')[0], n.split('=')[1]) for n in sys.argv[6:]])
rows = [r for r in ([(n, t) for n, t in r if os.path.exists(f'{D}/{look}_{n}.png')] for r in rows) if r]
y, placed = 110, []
for r in rows:
    pics = [im(n) for n, _ in r]; h = (W - G * (len(r) + 1)) / sum(p.width / p.height for p in pics); x = G
    for p, (_, t) in zip(pics, r): w = round(h * p.width / p.height); placed.append((p.resize((w, round(h)), Image.LANCZOS), x, y, t)); x += w + G
    y += round(h) + G
page = Image.new('RGB', (W, y), (236, 238, 240)); d = ImageDraw.Draw(page); d.text((G + 8, 28), title, font=F(50), fill=(30, 34, 40)); d.text((W - 24, 42), f'全長 {metres} 米', font=F(36), fill=(90, 96, 104), anchor='ra')
for p, x, yy, t in placed: page.paste(p, (x, yy)); d.text((x + 18, yy + 12), t, font=F(34), fill=(255, 255, 255), stroke_width=3, stroke_fill=(60, 66, 74))
page.save(out, quality=90)
