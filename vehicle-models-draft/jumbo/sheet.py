"""sheet.py <pictures dir> <grey|day|night> <out.png> <title>: the ship's views on one page."""
import os
import sys

from PIL import Image, ImageDraw, ImageFont
g, look, out, title = sys.argv[1:5]
F = '/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc'
dark = look == 'night'
ink = (235, 236, 240) if dark else (25, 28, 32)
cells = [('front', '正面', 20, 100, 2400, 1040), ('back', '背面', 20, 1160, 2400, 1040), ('top', '頂', 20, 2220, 2400, 760),
         ('left', '左邊', 20, 3000, 1190, 1240), ('right', '右邊', 1230, 3000, 1190, 1240),
         ('a_front_left', '左前', 20, 4260, 1190, 744), ('a_front_right', '右前', 1230, 4260, 1190, 744), ('a_back_right', '右後', 20, 5024, 1190, 744), ('a_back_left', '左後', 1230, 5024, 1190, 744)]
H = 5788
if look != 'grey':
    cells += [(f, t, 20 + 603 * i, 5788, 591, 492) for i, (f, t) in enumerate((('entrance', '正門'), ('corner', '船角'), ('pagoda', '塔樓同招牌'), ('tin', '背面鐵皮牆')))]
    H = 6300
o = Image.new('RGB', (2440, H), (16, 20, 34) if dark else (238, 240, 242))
d = ImageDraw.Draw(o)
d.text((30, 22), title, font=ImageFont.truetype(F, 44), fill=ink)
for f, t, x, y, w, h in cells:
    a = Image.open(os.path.join(g, f'{look}_{f}.png')).convert('RGB')
    k = max(w / a.width, h / a.height)
    a = a.resize((round(a.width * k), round(a.height * k)), Image.LANCZOS)
    x0, y0 = (a.width - w) // 2, (a.height - h) // 2
    o.paste(a.crop((x0, y0, x0 + w, y0 + h)), (x, y))
    d.text((x + 14, y + 10), t, font=ImageFont.truetype(F, 30), fill=ink)
o.save(out)
