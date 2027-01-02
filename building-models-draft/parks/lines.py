"""The parks' line drawing, plan and front: python lines.py OUT.png [victoria]"""
import importlib.util
import os
import sys

from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE]
import parks as P

spec = importlib.util.spec_from_file_location('boat_lines', os.path.join(HERE, '..', '..', 'vehicle-models-draft', 'boats', 'lines.py')); L = importlib.util.module_from_spec(spec); spec.loader.exec_module(L)
PX, GAP, TOP = 14, 6.0, 13.5                                # pixels a metre, metres between two parks, the height drawn
L.REACH, L.FAR, L.STEP = 200, 500, .06
L.TINT = {'lawn': (232, 240, 226), 'hedge': (214, 228, 204), 'water': (214, 230, 242), 'rubber': (244, 232, 228), 'rubber2': (226, 232, 244), 'sand': (246, 240, 222), 'track': (244, 232, 228), 'court': (230, 240, 234), 'courtred': (244, 232, 228), 'man': (225, 60, 50), 'dark': (120, 128, 138), 'glass': (214, 224, 234), **{f'leaf{n}': (230, 238, 224) for n in ('', '2', '3')}, 'flower': (246, 226, 226), 'flower2': (246, 226, 234)}
NOTES = {'sportField3-01': '跑道 4 條，每條 1.22 米；場 38 × 20 米', 'swimmingPool3-01': '大池 50 × 20 米，8 條泳線；副池 18 × 10 米', 'park3-01': '遊樂設施 12 × 9 米；攀爬網高 4.6 米', 'park2-02': '木塔平台 1.8 米；鞦韆高 2.3 米', 'park2-03-highScore': '銅像連座 5.7 米；旗杆 9／11 米', 'sportField3-02': '球場 28 × 15 米；圍網 4 米',
         'park1-01': '滑梯平台 1.5 米', 'park1-02': '涼亭闊 5.2 米，高 5.1 米', 'park1-03': '大樹 9.4 米；長凳 1.8 米', 'park1-04': '轉盤直徑 2.4 米'}
ROWS, TITLE, ONE = (('sportField3-01', 'swimmingPool3-01', 'park3-01'), ('park2-02', 'park2-03-highScore', 'sportField3-02'), ('park1-01', 'park1-02', 'park1-03', 'park1-04')), '公園同球場', '三行比例唔同'
if sys.argv[2:] == ['victoria']:
    import victoria
    P.PARKS, TITLE, ONE = victoria.PARKS, '維多利亞公園', '每塊 80 × 80 米，六塊比例一樣'; n = [p[0] for p in P.PARKS]; ROWS = (n[:2], n[2:4], n[4:])
    L.TINT.update({'pond': (214, 230, 242), 'turf': (232, 240, 226), 'bowl': (228, 240, 222), 'tennis': (224, 232, 244), 'tennisout': (230, 240, 234), 'walk': (246, 242, 232)})
    NOTES = dict(zip(n, ('模型船池 954 平方米；舞台 228 平方米、100 座；小丘 2.6 米', '兩個滾球場各 35 × 29 米，每個 6 條球道；遊樂場', '草坪 58 × 38 米；緩跑徑闊 2.4 米；噴水池直徑 12 米', '4 個網球場 23.77 × 10.97 米；泳池 50 × 25 米，館高 9.5 米', '3 個五人足球場，每個 40 × 20 米；南亭廣場 52 × 23 米', '2 個五人足球場；籃球場 28 × 15 米；女皇像連座 6.3 米')))
F = lambda s: ImageFont.truetype(L.FONT, s); INK, BLUE = (20, 24, 30), (30, 60, 120); pages = []
for names in ROWS:
    at, x = [], 0
    for n in names: q = next(p for p in P.PARKS if p[0] == n); at.append((*q[:4], (x, 0))); x += q[2] * 20 + GAP
    keep, P.PARKS = P.PARKS, tuple(at); coll = P.build('grey'); P.PARKS = keep; wide, deep = x - GAP + 4, at[0][2] * 20 + 2
    k = 11 if deep > 70 else PX if deep > 50 else 20 if deep > 30 else 30; px = k * 2
    obs = [o for o in coll.objects if o.type == 'MESH']; mats = [L.flat('Depth', L.depth), L.flat('Normal', L.normal), L.flat('Which', L.which(obs))]; kinds = [o.data.materials[0].name.split('.')[0] for o in obs]; row = []
    for way, c, w, h in (((0, -1, 0), (wide / 2 - 2, deep / 2, TOP / 2 - .5), wide, TOP), ((0, 0, 1), (wide / 2 - 2, deep / 2 - 1, 0), wide, deep)):
        s = (round(w * px), round(h * px)); row.append(Image.fromarray(L.draw(*L.measure(obs, way, c, s[0] / px, s, mats), kinds, px)).resize((s[0] // 2, s[1] // 2), Image.LANCZOS))
    pages.append((row, at, k))
W = max(r[0].width for r, _, _ in pages) + 80; H = 130 + sum(r[0].height + r[1].height + 130 for r, _, _ in pages); page = Image.new('RGB', (W, H), 'white'); D = ImageDraw.Draw(page); y = 130
D.text((40, 30), TITLE + '　線稿（上：正面　下：俯視，下邊係正門）', font=F(46), fill=INK); D.text((W - 40, 42 if W > 2400 else 92), '一格地 20 米；紅色人仔 1.7 米高；' + ONE, font=F(28), fill=(110, 118, 128), anchor='ra')
for (front, plan), at, k in pages:
    for _, name, s, _, (x, _) in at:
        u = 40 + (x + 2) * k; n = next(p[0] for p in P.PARKS if p[1] == name); D.text((u, y), f'{name}　{s} × {s} 格', font=F(30), fill=INK); D.text((u, y + 38), NOTES[n], font=F(22), fill=BLUE)
    page.paste(front, (40, y + 70)); page.paste(plan, (40, y + 78 + front.height)); y += front.height + plan.height + 130
page.save(sys.argv[1])
