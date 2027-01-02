"""One page of the rendered views: python sheet.py VIEWS_DIR LOOK OUT.jpg TITLE [ferry|terminal|gateway|centre]"""
import sys

from PIL import Image, ImageDraw, ImageFont

D, look, out, title = sys.argv[1:5]
F = lambda s: ImageFont.truetype('/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc', s); G, W = 16, 2400
ROWS = [[('north', '北面（向海）'), ('south', '南面（估計）')], [('a_nw', '西北'), ('a_ne', '東北')], [('a_sw', '西南'), ('a_se', '東南')], [('near', '平台同紅框'), ('door', '西面正門')], [('top', '俯視')]] if look == 'grey' else [[('a_nw', '西北'), ('a_ne', '東北')], [('a_sw', '西南'), ('a_se', '東南')], [('north', '北面（向海）'), ('south', '南面')], [('near', '平台同紅框'), ('door', '西面正門')], [('sign', '天台招牌')]]
NOTE = '全長 237 米　深 65 米　塔頂 145.5 米'
if sys.argv[5:] == ['ferry']:
    ROWS = [[('a_ne', '東北'), ('a_nw', '西北')], [('a_sw', '西南'), ('a_se', '東南')], [('near', '寫字樓同外碼頭'), ('heli', '直升機坪')], [('north', '北面（向海）'), ('south', '南面（估計）')], [('east', '東面'), ('west', '西面')], [('top', '俯視（下邊係海）')]]; NOTE = '兩條碼頭各長 236 米　連水道闊 133 米'
    if look != 'grey': ROWS.pop()
if sys.argv[5:] == ['terminal']:
    ROWS = [[('a_nw', '西北'), ('a_ne', '東北')], [('a_sw', '西南'), ('a_se', '東南')], [('terrace', '海邊梯田式新翼'), ('ramp', '圓筒車道')], [('porch', '正門（向南廣場）'), ('deck', '天台停車場同鐵架')], [('north', '北面')], [('south', '南面')], [('top', '俯視（上邊係南）')]]; NOTE = '碼頭長 381 米　闊 74 米'
    if look != 'grey': ROWS = ROWS[:4]
if sys.argv[5:] == ['gateway']:
    ROWS = [[('a_nw', '西北'), ('a_ne', '東北')], [('a_sw', '西南'), ('a_se', '東南')], [('gate', '拱門'), ('mall', '海邊平台')], [('north', '西面（向海）'), ('west', '南面')], [('head', '塔頂'), ('top', '俯視（下邊係海）')]]; NOTE = '240 × 79 米　塔頂 129 米'
    if look != 'grey': ROWS = ROWS[:3] + [[('north', '西面（向海）'), ('head', '塔頂')]]
if sys.argv[5:] == ['centre']:
    ROWS = [[('a_nw', '西北'), ('a_ne', '東北')], [('a_sw', '西南'), ('a_se', '東南')], [('court', '平台花園同餐廳'), ('mall', '海邊商場')], [('north', '西面（向海）'), ('south', '東面（廣東道，估計）')], [('top', '俯視（下邊係海）'), ('west', '南面')]]; NOTE = '120 × 100 米　頂 65 米　17 層'
    if look != 'grey': ROWS = ROWS[:4]
if sys.argv[5:] == ['legco']:
    ROWS = [[('g_b', '遊戲角度（正面向右下，建議用）'), ('g_a', '另一個角度（正面向左下）')], [('air', '半空望正面'), ('dome', '圓頂、四角小塔、正義女神')], [('porch', '正面拱廊同山花'), ('corner', '愛奧尼柱、陽台')], [('back', '背面（中間一段係估計）')]]; NOTE = '70 × 38 米　頂 38.8 米　地 4 × 3 格'
    if look != 'grey': ROWS = ROWS[:3]
if sys.argv[5:] == ['temple']:
    ROWS = [[('g_a', '遊戲角度（正面向左下，建議用）'), ('g_b', '另一個角度（正面向右下）')], [('gate', '牌坊、石級、十二生肖'), ('hall', '大殿同內院')], [('side', '右邊：綠頂樓、銅亭、八角亭'), ('air', '半空望正面')]]; NOTE = '地 4 × 4 格（80 × 80 米）　大殿頂 21.7 米'
    if look != 'grey': ROWS = ROWS[:2]
if sys.argv[5:] == ['hospital']:
    ROWS = [[('g_a', '遊戲角度（正面向左下，建議用）'), ('g_b', '另一個角度（正面向右下）')], [('air', '半空望正面'), ('back', '背面（估計）')], [('door', '急症室入口'), ('amb', '救護車入口')]]; NOTE = '地 6 × 6 格（120 × 120 米）　病房翼 34 米高，中間高座 43 米'
    if look != 'grey': ROWS = ROWS[:1] + ROWS[2:]
if sys.argv[5:] == ['expo']:
    ROWS = [[('g_a', '遊戲角度（鳥喙向左下，建議用）'), ('g_b', '另一個角度（左右對稱）')], [('sea', '好似由海面望')], [('front', '弧形玻璃大堂'), ('flank', '側面同簷篷')], [('back', '背面（估計）'), ('top', '俯視')]]; NOTE = '地 10 × 10 格（200 × 200 米）　頂 62 米'
    if look != 'grey': ROWS = ROWS[:3]
if sys.argv[5:] == ['campus']:
    ROWS = [[('g_a', '遊戲角度（正面向左下，建議用）'), ('g_b', '另一個角度（左右對稱）')], [('air', '半空望正面')], [('middle', '鐘樓、山花、門廊'), ('corner', '角亭同柱廊')], [('courts', '大禮堂同四個天井'), ('back', '背面（估計）')]]; NOTE = '地 6 × 6 格（120 × 120 米）　正面 84 米，鐘樓 42 米'
    if look != 'grey': ROWS = ROWS[:3]
if sys.argv[5:] == ['poly']:
    ROWS = [[('g_a', '遊戲角度（圓筒向前，建議用）'), ('g_b', '另一個角度')], [('road', '路邊望圓筒'), ('tall', '高座同玻璃圓筒頂')], [('court', '平台廣場'), ('steps', '入口大樓梯')], [('back', '背面（估計）')]]; NOTE = '地 6 × 6 格（120 × 120 米）　圓筒 35 米，高座 82 米'
    if look != 'grey': ROWS = ROWS[:3]
y, placed = 110, []
for r in ROWS:
    p = [Image.open(f'{D}/{look}_{n}.png').convert('RGB') for n, _ in r]; h = (W - G * (len(r) + 1)) / sum(i.width / i.height for i in p); x = G
    for i, (_, t) in zip(p, r): w = round(h * i.width / i.height); placed.append((i.resize((w, round(h)), Image.LANCZOS), x, y, t)); x += w + G
    y += round(h) + G
page = Image.new('RGB', (W, y), (236, 238, 240)); d = ImageDraw.Draw(page); d.text((24, 26), title, font=F(52), fill=(30, 34, 40)); d.text((W - 24, 44), NOTE, font=F(34), fill=(90, 96, 104), anchor='ra')
for i, x, yy, t in placed: page.paste(i, (x, yy)); d.text((x + 18, yy + 12), t, font=F(34), fill='white', stroke_width=3, stroke_fill=(60, 66, 74))
page.save(out, quality=90)
