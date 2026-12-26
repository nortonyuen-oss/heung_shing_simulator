"""sheet.py <pictures dir> <out.png> <title>: the six views and four angles on one page."""
import sys, os
from PIL import Image, ImageDraw, ImageFont
g, out, title = sys.argv[1:4]
F = '/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc'
o = Image.new('RGB', (2440, 2420), (238, 240, 242)); d = ImageDraw.Draw(o)
d.text((30, 22), title, font=ImageFont.truetype(F, 44), fill=(25, 28, 32))
cells = [('a_front_near', '左前', 20, 100, 1190, 744), ('a_front_off', '右前', 1230, 100, 1190, 744), ('a_rear_near', '左後', 20, 864, 1190, 744), ('a_rear_off', '右後', 1230, 864, 1190, 744),
         ('nearside', '左側', 20, 1628, 790, 316), ('offside', '右側', 20, 1964, 790, 316), ('front', '車頭', 830, 1628, 790, 632), ('rear', '車尾', 1640, 1628, 780, 624)]
for f, t, x, y, w, h in cells:
    o.paste(Image.open(os.path.join(g, f + '.png')).convert('RGB').resize((w, h), Image.LANCZOS), (x, y))
    d.text((x + 14, y + 10), t, font=ImageFont.truetype(F, 28), fill=(25, 28, 32))
o = o.crop((0, 0, 2440, 2300)); o.save(out)
