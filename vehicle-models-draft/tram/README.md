# 香港電車（1949 年車身，1987 年起翻新款）

真車比例，單位米。`python build_tram.py --livery grey`；成套出圖：`../cars_make_all.sh <python> greyTram tramGreen tramHss tramLan tramNightday`，遊戲圖再行 `scripts/write-tram-vehicle-art.py`。

## 尺寸

| 部分 | 米 | 來源 |
|---|---|---|
| 車長 | 8.890 | [香港鐵路網](https://www.hkrail.net/hk/RollingStockTram/TRAM_MILLENNIUM/)、[CPTDB](https://cptdb.ca/wiki/index.php/Hong_Kong_Tramways)（只經搜尋摘要睇到） |
| 車闊 | 1.981 | 同上 |
| 車頂高 | 4.572 | [hkrailen](https://hkrailen.fandom.com/wiki/The_Fourth-Generation_Tram)（同上） |
| 連車頂電阻箱 | 4.877 | 同上，同香港鐵路網一致 |
| 軸距 | 2.591 | 同上 |
| 軌距 | 1.067 | 同上 |

- **窗、門、燈、方向牌、電阻箱、黑色車頭裙**：用四張真車相（31、32、110、148 號）同上面嘅尺寸一齊解鏡頭度出嚟，大部分點誤差喺 1–2 像素（約 2 厘米）之內。相片係人哋嘅，唔放入呢度。
- **自己估嘅**：左邊嘅門窗（清楚嘅相全部影右邊，左邊照鏡像做）、車尾燈（照車頭嗰組）、車輪直徑 0.80、車架細節、車廂入面、集電杆長度。

## 塗裝

`art/make_art.py` 將遊戲最初嗰幾張電車圖（`scripts/source-art/tramways/original`）拉直做平面圖：`art/hss.png`、`art/lan.png`、`art/nightday.png`，每米 200 像素。綠色標準車身淨係油色，冇圖案。原圖窗同門嘅位置唔同真車，所以攞走佢哋，用隔籬嘅圖案補返，再開新嘅窗同門。

- 兩邊車身用同一幅圖，字同人像都唔會反轉。原圖睇唔到車尾，用車頭嗰幅。
- 車門下半截跟真車全車身廣告咁，圖案連埋落去；原圖嘅門係灰色。
- 下層四隻窗每款都留返。Lan 原圖個人像遮住部分窗，所以縮細擺喺窗同門之間；HAPPY BIRTHDAY LAN 跟住移位。

## 同舊圖唔同

- 兩邊車身前後都有門（四個門口），門扇得半截高。
- 車頂前面有銀色電阻箱；車頭每層三隻圓角窗；車頭燈下面係深身黑色裙。
