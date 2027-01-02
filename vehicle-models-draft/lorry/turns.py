"""The lorry's 24 pictures on one sheet, as the game's camera sees them: python turns.py LIVERY OUT.png [--samples N] - eight ways round, straight, bent left, bent right."""
import math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', 'kit')]
import bpy
import build_lorry as B
import vehicle_kit as K
from PIL import Image, ImageDraw, ImageFont

livery, out = sys.argv[1:3]; n = int(sys.argv[sys.argv.index('--samples') + 1]) if '--samples' in sys.argv else 8
F = lambda s: ImageFont.truetype('/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc', s); S, TOP = 300, 110
sheet = Image.new('RGB', (S * 8 + 90, TOP + S * 3 + 20), 'white'); D = ImageDraw.Draw(sheet); D.text((30, 20), '貨櫃車：8 個方向 × 3 個姿勢 ＝ 24 張', font=F(38), fill=(20, 24, 30)); D.text((S * 8 + 60, 34), '轉 90 度彎：直行 → 車頭拗 45 度 → 車頭轉完、拖架跟緊 → 直行', font=F(24), fill=(110, 118, 128), anchor='ra')
for row, (bend, name) in enumerate(((0, '直行'), (45, '拗左'), (-45, '拗右'))):
    K.reset_scene(n); C = bpy.data.collections.new('Car'); bpy.context.scene.collection.children.link(C); B.build(livery, C, bend); c = K.stage(B.L, bpy.data.materials['Ground']); c.objects['Floor'].scale = (8, 8, 1)
    lights = [o for o in c.objects if o.type == 'LIGHT']; turn = bpy.data.objects.new('Turn', None); bpy.context.scene.collection.objects.link(turn)
    for o in C.objects: o.parent = turn
    for k in range(8):
        turn.rotation_euler = (0, 0, math.radians(45 * k + 45 - bend)); turn.location = (0, 0, 0); p = f'{out}.{row}{k}.png'; K.shoot(p, (1, -1, .8165), 19.5, (0, 0, 1.2), (S - 8, S - 8)); sheet.paste(Image.open(p).convert('RGB'), (80 + S * k, TOP + S * row)); os.remove(p)
    D.text((38, TOP + S * row + S // 2), name, font=F(26), fill=(30, 60, 120), anchor='mm')
sheet.save(out)
