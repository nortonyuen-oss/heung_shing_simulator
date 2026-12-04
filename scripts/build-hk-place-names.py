#!/usr/bin/env python3
"""Refresh offline locality anchors from Lands Department's Location Search.

Only exact Chinese place-name matches in the intended district are accepted.
The game uses HK1980 metres directly, matching its terrain source; no geocoder
or network access is needed while playing. Responses are cached in .data/.
"""
import concurrent.futures
import json
from pathlib import Path
import subprocess
import time
import urllib.parse

ROOT = Path(__file__).resolve().parents[1]
ENDPOINT = 'https://www.map.gov.hk/gs/api/v1.0.0/locationSearch?q='
GROUPS = [
    '堅尼地城 石塘咀 西營盤 上環 中環 金鐘 半山區 山頂 薄扶林 摩星嶺',
    '灣仔 銅鑼灣 跑馬地 大坑 天后 掃桿埔 渣甸山',
    '北角 鰂魚涌 太古 西灣河 筲箕灣 杏花邨 柴灣 小西灣',
    '香港仔 鴨脷洲 黃竹坑 深灣 壽臣山 深水灣 淺水灣 赤柱 舂坎角 馬坑邨 大潭 石澳 大浪灣',
    '尖沙咀 佐敦 油麻地 京士柏 旺角 大角咀 太子 西九文化區',
    '美孚 荔枝角 長沙灣 深水埗 石硤尾 又一村 大窩坪 昂船洲',
    '紅磡 土瓜灣 馬頭角 馬頭圍 何文田 九龍塘 九龍城 啟德',
    '黃大仙 樂富 橫頭磡 新蒲崗 鑽石山 慈雲山 牛池灣 彩虹',
    '九龍灣 牛頭角 觀塘 秀茂坪 佐敦谷 藍田 油塘 鯉魚門村 茶果嶺',
    '荃灣 荃灣西 柴灣角 汀九 深井 馬灣 梨木樹邨 石圍角邨 象山邨',
    '葵涌 葵芳 葵興 葵盛邨 石籬邨 石蔭邨 安蔭邨 大窩口 荔景 青衣 長安邨 長青邨 長康邨',
    '屯門 兆康 良景邨 田景邨 山景邨 大興邨 蝴蝶邨 望后石 龍鼓灘 藍地 掃管笏 小欖 青龍頭',
    '元朗 朗屏 十八鄉 屏山 天水圍 洪水橋 廈村 流浮山 上白泥 下白泥 南生圍 錦田 八鄉 牛潭尾 米埔',
    '上水 粉嶺 聯和墟 石湖墟 祥華邨 華明邨 古洞 塱原 河上鄉 文錦渡 打鼓嶺 沙頭角 坪輋 鹿頸',
    '大埔 大埔墟 太和 富亨邨 大元邨 大埔滘 白石角 康樂園 林村谷 汀角 大美督 船灣',
    '沙田 大圍 顯徑 沙田圍 博康邨 秦石邨 禾輋邨 瀝源邨 石門 火炭 馬料水 小瀝源 沙田第一城 馬鞍山 烏溪沙 恆安 大水坑',
    '西貢 白沙灣 匡湖居 蠔涌 獅子會自然教育中心 對面海 北港 大網仔 蕉坑 將軍澳 寶琳 坑口 調景嶺 將軍澳創新園 康城 清水灣 坑口村 大坳門 布袋澳 相思灣 銀線灣',
    '東涌 赤鱲角 昂坪 伯公坳 石門甲 馬灣涌 逸東邨 大澳 梅窩 愉景灣 坪洲 長洲 南丫島 榕樹灣 索罟灣 洪聖爺灣泳灘 蘆鬚城 鹿洲 模達灣',
]
DISTRICTS = ['中西區', '灣仔區', '東區', '南區', '油尖旺區', '深水埗區', '九龍城區', '黃大仙區', '觀塘區',
             '荃灣區', '葵青區', '屯門區', '元朗區', '北區', '大埔區', '沙田區', '西貢區', '離島區']
# 青龍頭 and 大窩口 straddle the neighbouring map windows.
DISTRICT_OVERRIDES = {'青龍頭': '荃灣區', '大窩口': '荃灣區', '薄扶林': '南區'}


def lookup(query):
    name, district = query
    district = DISTRICT_OVERRIDES.get(name, district)
    cache = ROOT / '.data/hk-place-names' / (name + '.json')
    if cache.exists():
        rows = json.loads(cache.read_text())
    else:
        for attempt in range(3):
            try:
                # curl uses the operating system's trusted certificate store.
                result = subprocess.run(['curl', '--fail', '--silent', '--show-error', '--max-time', '35',
                                         ENDPOINT + urllib.parse.quote(name)], check=True, capture_output=True)
                rows = json.loads(result.stdout)
                cache.parent.mkdir(parents=True, exist_ok=True)
                cache.write_text(json.dumps(rows, ensure_ascii=False))
                break
            except Exception:
                if attempt == 2:
                    raise
                time.sleep(1 + attempt)
    matches = [row for row in rows if row.get('nameZH') == name and row.get('districtZH') == district]
    if not matches:
        return None
    row = min(matches, key=lambda item: bool(item.get('addressZH')))
    return {'zh': name, 'en': row['nameEN'], 'e': round(row['x'], 1), 'n': round(row['y'], 1)}


def main():
    queries = [(name, district) for group, district in zip(GROUPS, DISTRICTS) for name in group.split()]
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
        rows = list(pool.map(lookup, queries))
    missing = [query[0] for query, row in zip(queries, rows) if row is None]
    places = [row for row in rows if row]
    output = ROOT / 'city-districts.js'
    text = output.read_text()
    start, end = '// BEGIN LANDSD LOCALITIES', '// END LANDSD LOCALITIES'
    body = start + '\n// Lands Department Location Search; HK1980 metres. Refreshed 2026-12-04.\n'
    body += '// See scripts/build-hk-place-names.py and docs/real-map-localities.md.\n'
    body += 'const HK_REAL_LOCALITIES = [\n' + ''.join('  ' + json.dumps(place, ensure_ascii=False) + ',\n' for place in places) + '];\n' + end
    if start in text:
        text = text[:text.index(start)] + body + text[text.index(end) + len(end):]
    else:
        text += '\n' + body + '\n'
    output.write_text(text)
    print(f'Wrote {len(places)} verified locality anchors. No exact match: {", ".join(missing)}', flush=True)


if __name__ == '__main__':
    main()
