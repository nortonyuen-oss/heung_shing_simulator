"""sheet.py <pictures dir> <out.png> <title> [tall]: a car's views and angles on one page (train_kit.views; tall: the
light rail's, with the pantograph up)."""
import os
import sys

from PIL import Image, ImageDraw, ImageFont
g, out, title = sys.argv[1:4]
TALL = 'tall' in sys.argv[4:]
F = '/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc'
o = Image.new('RGB', (2440, 3920 if TALL else 3160), (238, 240, 242))
d = ImageDraw.Draw(o)
d.text((30, 22), title, font=ImageFont.truetype(F, 44), fill=(25, 28, 32))
cells = [('front', '車頭', 20, 100, 790, 790), ('cab', '車頭近睇', 830, 100, 790, 790), ('rear', '車尾', 1640, 100, 780, 780),
         ('nearside', '左側', 20, 910, 2400, 456), ('offside', '右側', 20, 1386, 2400, 456), ('top', '車頂', 20, 1862, 2400, 396),
         ('a_front_near', '左前', 20, 2278, 1190, 400), ('a_front_off', '右前', 1230, 2278, 1190, 400),
         ('a_rear_near', '左後', 20, 2698, 1190, 400), ('a_rear_off', '右後', 1230, 2698, 1190, 400)]
if TALL:
    cells = cells[:3] + [('nearside', '左側', 20, 910, 2400, 667), ('offside', '右側', 20, 1597, 2400, 667), ('top', '車頂', 20, 2284, 2400, 396),
                         ('a_front_near', '左前', 20, 2700, 1190, 595), ('a_front_off', '右前', 1230, 2700, 1190, 595),
                         ('a_rear_near', '左後', 20, 3315, 1190, 595), ('a_rear_off', '右後', 1230, 3315, 1190, 595)]
for f, t, x, y, w, h in cells:
    p = os.path.join(g, f + '.png')
    if not os.path.exists(p):
        continue
    a = Image.open(p).convert('RGB')
    k = max(w / a.width, h / a.height)      # (the cells have the pictures' own shapes)
    a = a.resize((round(a.width * k), round(a.height * k)), Image.LANCZOS)
    x0, y0 = (a.width - w) // 2, (a.height - h) // 2
    o.paste(a.crop((x0, y0, x0 + w, y0 + h)), (x, y))
    d.text((x + 14, y + 10), t, font=ImageFont.truetype(F, 28), fill=(25, 28, 32))
o.save(out)
