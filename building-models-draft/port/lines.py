"""The port's line drawings from the measured models: python lines.py OUT.png cranes|front|back|lorry"""
import importlib.util
import os
import sys

from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', '..', 'vehicle-models-draft', 'lorry')]
import port as M

spec = importlib.util.spec_from_file_location('boat_lines', os.path.join(HERE, '..', '..', 'vehicle-models-draft', 'boats', 'lines.py')); L = importlib.util.module_from_spec(spec); spec.loader.exec_module(L)
L.REACH, L.FAR, L.STEP = 400, 900, .12
G, T = (222, 231, 239), lambda *n: {k: (232, 236, 240) for k in n}
L.TINT = {**{n: G for n in M.DAY if n.split('_')[0] in ('pane', 'greenglass', 'glass')}, 'Glass': G, 'asphalt': (240, 240, 238), 'leaf': (226, 238, 220), 'leaf2': (230, 240, 224), 'leaf3': (224, 236, 218), 'soil': (242, 236, 226), 'yellow': (250, 242, 214), 'hatch': (232, 238, 234), 'whiteroof': (246, 247, 248)}
WAYS = {'front': (0, -1, 0), 'back': (0, 1, 0), 'left': (-1, 0, 0), 'right': (1, 0, 0), 'top': (0, 0, 1)}
INK, BLUE, DIM = (20, 24, 30), (30, 60, 120), (110, 118, 128); F = lambda s: ImageFont.truetype(L.FONT, s)


def views(coll, want, k, step=.12):
    """want: [(view, x0, x1, y0, y1, z0, z1)] -> each picture, k pixels a metre."""
    L.STEP = step; obs = [o for o in coll.objects if o.type == 'MESH']; names = [o.data.materials[0].name.split('.')[0] for o in obs]; mats = [L.flat('Depth', L.depth), L.flat('Normal', L.normal), L.flat('Which', L.which(obs))]; out = []
    for v, x0, x1, y0, y1, z0, z1 in want:
        w, h = ((x1 - x0), (z1 - z0)) if v in ('front', 'back') else ((y1 - y0), (z1 - z0)) if v in ('left', 'right') else ((x1 - x0), (y1 - y0)); px = 2 * k; s = (round(w * px), round(h * px))
        out.append(Image.fromarray(L.draw(*L.measure(obs, WAYS[v], ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), s[0] / px, s, mats), names, px)).resize((s[0] // 2, s[1] // 2), Image.LANCZOS))
    return out


class Page:
    def __init__(self, w, h, title, note):
        self.im = Image.new('RGB', (w, h), 'white'); self.d = ImageDraw.Draw(self.im); self.d.text((40, 26), title, font=F(44), fill=INK); self.d.text((w - 40, 44), note, font=F(26), fill=DIM, anchor='ra')
    def put(self, im, x, y, name=None, note=None):
        self.im.paste(im, (round(x), round(y)))
        if name: self.d.text((x, y - 74), name, font=F(30), fill=INK)
        if note: self.d.text((x, y - 36), note, font=F(21), fill=BLUE)
    def dim(self, x0, y0, x1, y1, t, dx=0, dy=0):
        self.d.line((x0, y0, x1, y1), fill=BLUE, width=2); flat = abs(y0 - y1) < 1
        for x, y in ((x0, y0), (x1, y1)): self.d.line((x, y - 7, x, y + 7) if flat else (x - 7, y, x + 7, y), fill=BLUE, width=2)
        x, y = (x0 + x1) / 2 + dx, (y0 + y1) / 2 + dy; b = self.d.textbbox((x, y), t, font=F(21), anchor='mm'); self.d.rectangle((b[0] - 4, b[1] - 2, b[2] + 4, b[3] + 2), fill='white'); self.d.text((x, y), t, font=F(21), fill=BLUE, anchor='mm')


def cranes(out):
    k = 9; P = Page(2240, 2140, '貨櫃碼頭　線稿 1：吊機、龍門吊、燈塔', '一格地 20 米')
    side = ('right', -14, 14, -66, 50, -1, 74); coll = M.build('grey', name='crane'); a, f, t = views(coll, [side, ('back', -17, 17, -66, 50, -1, 74), ('top', -17, 17, -66, 50, 0, 75)], k)
    x, y = 50, 190; P.put(a, x, y, '岸邊吊機（吊臂放低，起卸緊貨）', '側面：左邊係海'); X = lambda m: x + (m + 66) * k; Z = lambda m: y + (74 - m) * k
    P.dim(X(0), Z(-4), X(24.4), Z(-4), '路軌相距 24.4 米'); P.dim(X(-63), Z(37), X(0), Z(37), '伸出海 63 米'); P.dim(X(24.4), Z(36), X(47.4), Z(36), '向後 23 米'); P.dim(X(-4), Z(0), X(-4), Z(40), '樑底 40 米', -58, 60)
    P.dim(X(-19), Z(0), X(-19), Z(68), '塔頂 68 米', -58, 60)
    x2 = x + 116 * k + 70; P.put(f, x2, y, '向岸面', '兩邊腳相距 20 米'); P.dim(x2 + 7 * k, Z(-4), x2 + 27 * k, Z(-4), '20 米')
    t = t.rotate(-90, expand=True); P.put(t, x, y + 75 * k + 130, '俯視', None)
    up = views(M.build('grey', 'up', 'crane'), [('right', -14, 14, -24, 50, -1, 112)], k)[0]; P.put(up, x2 + 34 * k + 60, y, '吊臂收起（冇船泊）', '吊臂轉上 80 度'); P.dim(x2 + 34 * k + 60 + 8 * k, y + k * 112, x2 + 34 * k + 60 + 8 * k, y + k * 7, '約 105 米', -4, 60)
    y3 = 1390; r, q = views(M.build('grey', name='rtg'), [('right', -9, 9, -3, 28, -.5, 29), ('front', -8, 8, -3, 28, -.5, 29)], 14); x3 = 50; P.put(r, x3, y3 + 100, '堆場龍門吊（輪胎式）', '正面：跨 6 排櫃加 1 條車路'); P.put(q, x3 + 31 * 14 + 40, y3 + 100, ' ', '側面'); P.dim(x3 + 3 * 14, y3 + 100 + 30 * 14, x3 + 26.6 * 14, y3 + 100 + 30 * 14, '23.6 米')
    m = views(M.build('grey', name='mast'), [('front', -4, 4, -4, 4, -.3, 44)], 12)[0]; P.put(m, 1010, y3 + 100, '高桿燈塔', '平台高 39.5 米')
    b = views(M.build('grey', name='yard'), [('left', 0, 80, 0, 60, -1, 30)], 12)[0]; P.put(b, 1210, y3 + 100 + 60, '堆場側面', '兩組龍門吊背對背，中間兩條貨櫃車路')
    P.im.save(out)


def modules(out, names, title):
    k, gap = 12, 50; rows = (len(names) + 1) // 2; W = 2 * 80 * k + 3 * gap; tall = {n: h for n, h in (('quay', 6), ('yard', 42), ('yardb', 42), ('yardc', 42), ('empty', 42), ('gate', 44), ('office', 58), ('cfs', 44), ('park', 43))}; pages = []
    for i in range(0, len(names), 2):
        row = []
        for n, t, note in names[i:i + 2]: z = tall[n]; row.append((views(M.build('grey', name=n), [('back' if n in ('gate', 'office', 'cfs') else 'front', 0, 80, -2, 62, -1, z), ('top', 0, 80, -2, 60.5, 0, z)], k), t, note))
        pages.append(row)
    H = 110 + sum(max(v[0].height + v[1].height for v, _, _ in r) + 130 for r in pages); P = Page(W, H, title, f'每個模組 4 × 3 格（80 × 60 米）；上：立面（由{"馬路" if "閘口" in title else "海"}望）　下：俯視，下邊係海'); y = 110
    for r in pages:
        h = max(v[0].height for v, _, _ in r)
        for j, (v, t, note) in enumerate(r): x = gap + j * (80 * k + gap); P.put(v[0], x, y + 80 + h - v[0].height); P.d.text((x, y), t, font=F(30), fill=INK); P.d.text((x, y + 38), note, font=F(21), fill=BLUE); P.put(v[1], x, y + 90 + h)
        y += max(v[0].height + v[1].height for v, _, _ in r) + 130
    P.im.save(out)


def lorry(out):
    import bpy
    import build_lorry as B
    import vehicle_kit as K
    k = 60; P = Page(1600, 2010, '貨櫃車　線稿', '貨櫃跟 ISO 標準：40 呎 12.19 米、20 呎 6.06 米，闊 2.44 米')
    def make(l): K.reset_scene(1); c = bpy.data.collections.new('Car'); bpy.context.scene.collection.children.link(c); B.build(l, c); return c
    f = B.L / 2; y = 190
    for i, (l, t, n) in enumerate((('greyBox40', '40 呎高櫃', '雙軸拖架'), ('greyTwin20', '兩個 20 呎櫃', '三軸拖架'), ('greyBare', '空拖架', '三軸，40 呎'), ('greyBox20', '單個 20 呎櫃', '雙軸短拖架'))):
        want = [('front', -f - .1, f + .1, -2, 2, -.1, 4.4)] + ([('right', -2, 2, -1.7, 1.7, -.1, 4.4), ('left', -2, 2, -1.7, 1.7, -.1, 4.4)] if i in (0, 2) else [('top', -f - .1, f + .1, -1.7, 1.7, 0, 5)] if i == 3 else [])
        v = views(make(l), want, k, .03); P.put(v[0], 50, y, t, n); x = 50 + (B.L + .2) * k + 60
        for j, e in enumerate(v[1:] if i != 3 else []): P.put(e, x + j * 250, y, ' ', ('車頭', '車尾')[j]) if 3.4 * k * 2 + 60 < 2120 - x else P.put(e.resize((e.width * 5 // 6, e.height * 5 // 6), Image.LANCZOS), x + j * 185, y, ' ', ('車頭', '車尾')[j])
        X = lambda m: 50 + (f + .1 + m) * k; Z = lambda m: y + (4.4 - m) * k
        if i == 0: P.dim(X(-f), Z(-.35), X(f), Z(-.35), '全長約 15.7 米'); P.dim(X(B.FA - B.WB), Z(.08) + 4, X(B.FA), Z(.08) + 4, '軸距 3.3 米', 0, -20)
        y += round(4.5 * k) + (130 if i != 0 else 150)
        if i == 3: P.put(v[1], 50, y - 60, None, '俯視')
    P.im.save(out)


if __name__ == '__main__':
    out, what = sys.argv[1:3]
    if what == 'cranes': cranes(out)
    elif what == 'lorry': lorry(out)
    elif what == 'front': modules(out, (('quay', '岸線（前沿）', '路軌、4 條裝卸車道、艙蓋擺放位、4 條直通路'), ('yard', '堆場', '每邊 6 排 × 5 行櫃，龍門吊底下一條車道'), ('empty', '吉櫃場', '空櫃疊 5 至 7 層，堆高機'), ('park', '貨櫃車停車場', '兩排車位，每位闊 4 米')), '貨櫃碼頭　線稿 2：岸線、堆場、吉櫃場、停車場')
    else: modules(out, (('gate', '閘口', '8 條車道，摺紙形白色簷篷；綠玻璃辦公室'), ('office', '碼頭大樓', '12 層白色大樓，旁邊 8 個拱門裝卸位'), ('cfs', '貨運站', '61 × 28 米，10 個裝卸位；上面留位掛招牌')), '貨櫃碼頭　線稿 3：閘口、大樓、貨運站')
