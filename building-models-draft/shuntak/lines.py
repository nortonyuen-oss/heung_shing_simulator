"""The line drawing from the measured model: python lines.py OUT.png. The boats' own way of drawing (boats/lines.py), four sides and the roof."""
import os
import sys

from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE]
import shuntak as M
import importlib.util
spec = importlib.util.spec_from_file_location('boat_lines', os.path.join(M.ROOT, 'boats', 'lines.py')); L = importlib.util.module_from_spec(spec); spec.loader.exec_module(L)

K, SS, G = 9, 2, 70                                        # pixels a metre, drawn twice as large, the gaps
X0, X1, Y0, Y1, Z0, Z1 = -27, 219, -9, 64, -3, 166
L.REACH, L.FAR, L.STEP = 420, 900, .2
L.TINT = {'pane': (222, 231, 239), 'pane2': (230, 237, 243), 'pane3': (212, 222, 232), 'open': (120, 128, 138), 'smoke': (205, 214, 223), 'infill': (225, 226, 228), 'louvre': (236, 237, 239), 'red': (255, 246, 246)}
coll = M.build('grey'); obs = [o for o in coll.objects if o.type == 'MESH']; names = [o.data.materials[0].name.split('.')[0] for o in obs]
mats = [L.flat('Depth', L.depth), L.flat('Normal', L.normal), L.flat('Which', L.which(obs))]
w, d, h = (X1 - X0) * K, (Y1 - Y0) * K, (Z1 - Z0) * K; c = ((X0 + X1) / 2, (Y0 + Y1) / 2, (Z0 + Z1) / 2); px = K * SS
at = {'north': (G, 150), 'west': (2 * G + w, 150), 'top': (G, 150 + h + G), 'south': (G, 150 + h + 2 * G + d), 'east': (2 * G + w, 150 + h + 2 * G + d)}
way = {'north': (0, -1, 0), 'south': (0, 1, 0), 'west': (1, 0, 0), 'east': (-1, 0, 0), 'top': (0, 0, 1)}; size = {'north': (w, h), 'south': (w, h), 'west': (d, h), 'east': (d, h), 'top': (w, d)}
put = {'north': lambda p: (p[0] - X0, Z1 - p[2]), 'south': lambda p: (X1 - p[0], Z1 - p[2]), 'west': lambda p: (p[1] - Y0, Z1 - p[2]), 'east': lambda p: (Y1 - p[1], Z1 - p[2]), 'top': lambda p: (p[0] - X0, Y1 - p[1])}
W, H = w + d + 3 * G, 150 + 2 * h + d + 4 * G; page = Image.new('RGB', (W * SS, H * SS), 'white'); D = ImageDraw.Draw(page); F = lambda s: ImageFont.truetype(L.FONT, s * SS)
for v in at:
    s = tuple(q * SS for q in size[v]); page.paste(Image.fromarray(L.draw(*L.measure(obs, way[v], c, s[0] / px, s, mats), names, px)), tuple(q * SS for q in at[v]))
INK, BLUE = (20, 24, 30), (30, 60, 120)
T = lambda x, y, t, s, a, col: D.text((x * SS, y * SS), t, font=F(s), fill=col, anchor=a)
T(G, 30, '信德中心　線稿', 52, 'la', INK); T(W - G, 46, '量度自相片；南面同屋頂係估計', 30, 'ra', (110, 118, 128))
for v, t in (('north', '北面（向海）'), ('west', '西面（正門）'), ('top', '俯視（下邊係海）'), ('south', '南面（干諾道）'), ('east', '東面')): T(at[v][0], at[v][1] - 44, t, 34, 'la', INK)
TOP = M.DECK + M.TOP
for v, p, q, t, dx, dy in (('north', (M.PX0, 0, -1.5), (M.PX1, 0, -1.5), '平台全長 237 米', 0, 22), ('north', (0, 0, 163.5), (39.1, 0, 163.5), '39 米', -40, -22), ('north', (153.2, 0, 163.5), (204.3, 0, 163.5), '51 米', -40, -22),
        ('north', (121, 0, 0), (121, 0, TOP), '塔頂 145.5 米', -125, 0), ('north', (217, 0, 0), (217, 0, M.DECK), '18.5', 2, -112), ('west', (0, M.PY0, -1.5), (0, M.PY1, -1.5), '深 65 米', 0, 22),
        ('west', (0, 10.3, 163.5), (0, 49.4, 163.5), '39 米', -60, -22), ('top', (39.1, 30, 0), (153.2, 30, 0), '兩座塔相距 114 米', 0, -24), ('top', (M.PX0 - 2, M.PY0, 0), (M.PX0 - 2, M.PY1, 0), '65', -26, 0)):
    (x0, y0), (x1, y1) = (tuple(at[v][i] + put[v](r)[i] * K for i in (0, 1)) for r in (p, q)); D.line([e * SS for e in (x0, y0, x1, y1)], fill=BLUE, width=2 * SS)
    for x, y in ((x0, y0), (x1, y1)): D.line([e * SS for e in ((x, y - 11, x, y + 11) if abs(y0 - y1) < 1 else (x - 11, y, x + 11, y))], fill=BLUE, width=2 * SS)
    T((x0 + x1) / 2 + dx, (y0 + y1) / 2 + dy, t, 30, 'mm', BLUE)
page.resize((W, H), Image.LANCZOS).save(sys.argv[1])
