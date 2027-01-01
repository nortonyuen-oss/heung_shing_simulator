"""One page of the rendered views: python sheet.py VIEWS_DIR LOOK OUT.jpg TITLE"""
import sys

from PIL import Image, ImageDraw, ImageFont

D, look, out, title = sys.argv[1:5]
F = lambda s: ImageFont.truetype('/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc', s); G, W = 16, 2400
ROWS = [[('north', '北面（向海）'), ('south', '南面（估計）')], [('a_nw', '西北'), ('a_ne', '東北')], [('a_sw', '西南'), ('a_se', '東南')], [('near', '平台同紅框'), ('door', '西面正門')], [('top', '俯視')]] if look == 'grey' else [[('a_nw', '西北'), ('a_ne', '東北')], [('a_sw', '西南'), ('a_se', '東南')], [('north', '北面（向海）'), ('south', '南面')], [('near', '平台同紅框'), ('door', '西面正門')], [('sign', '天台招牌')]]
y, placed = 110, []
for r in ROWS:
    p = [Image.open(f'{D}/{look}_{n}.png').convert('RGB') for n, _ in r]; h = (W - G * (len(r) + 1)) / sum(i.width / i.height for i in p); x = G
    for i, (_, t) in zip(p, r): w = round(h * i.width / i.height); placed.append((i.resize((w, round(h)), Image.LANCZOS), x, y, t)); x += w + G
    y += round(h) + G
page = Image.new('RGB', (W, y), (236, 238, 240)); d = ImageDraw.Draw(page); d.text((24, 26), title, font=F(52), fill=(30, 34, 40)); d.text((W - 24, 44), '全長 237 米　深 65 米　塔頂 145.5 米', font=F(34), fill=(90, 96, 104), anchor='ra')
for i, x, yy, t in placed: page.paste(i, (x, yy)); d.text((x + 18, yy + 12), t, font=F(34), fill='white', stroke_width=3, stroke_fill=(60, 66, 74))
page.save(out, quality=90)
