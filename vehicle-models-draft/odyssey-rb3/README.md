# Honda Odyssey Absolute（RB3，2008–2013）

`python build_odyssey.py [--livery grey] [--samples N] [--only 圖名] [--no-render] [--no-save]`；七款塗裝連遊戲圖一齊出：`../cars_make_all.sh <有 bpy 嘅 python>`。
輸出喺 `out/<livery>/`：`odyssey.blend`、`odyssey_<livery>.glb`（真車比例，米做單位）、五面圖同四個角度。

| 項目 | 數 | 來源 |
|---|---|---|
| 長 × 闊 × 高 | 4,800 × 1,800 × 1,545 mm | [Japanese Car Trade](https://cars.japanesecartrade.com/detail/honda/odyssey/absolute/159827)、[Goo-net Exchange](https://www.goo-net-exchange.com/catalog/HONDA__ODYSSEY/10077211/) |
| 軸距、輪距 | 2,830；1,560 mm | 同上 |
| 車胎 | 225/45R18 | [Car From Japan](https://carfromjapan.com/specifications/honda/odyssey/5813b8be2afaa2c4b286b73f) |

- 前後懸（934／1,036 mm）、玻璃、門縫、尾燈、油箱蓋、尾泵把、死氣喉嘅位：用兩張 Absolute 車尾相同遊戲舊圖嘅兩個方向，連埋上面嘅公開尺寸一齊解返部相機出嚟計。相片唔喺呢個 repo 入面。
- 車頭（頭燈、鬼面罩、霧燈）淨係得遊戲舊圖做參考，準繩度低過車尾；車廂係大概樣。
- 塗裝：`pearl` 珍珠白，車牌 SK 2268（自訂）。遊戲圖 `Models/traffic/car/odyssey2*`。森林綠嗰部係 `../odyssey-rb1`。
