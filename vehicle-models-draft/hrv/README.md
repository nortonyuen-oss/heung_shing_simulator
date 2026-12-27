# Honda HR-V（第三代，2021 起）

`python build_hrv.py [--livery grey] [--samples N] [--only 圖名] [--no-render] [--no-save]`；七款塗裝連遊戲圖一齊出：`../cars_make_all.sh <有 bpy 嘅 python>`。
輸出喺 `out/<livery>/`：`hrv.blend`、`hrv_<livery>.glb`（真車比例，米做單位）、五面圖同四個角度。

| 項目 | 數 | 來源 |
|---|---|---|
| 長 × 闊 × 高 | 4,335 × 1,790 × 1,590 mm（各地版本 4,335–4,360） | [Honda UK](https://honda.co.uk/cars/new/hr-v-hybrid-2022/specifications.html)、[CarExpert](https://www.carexpert.com.au/honda/hr-v/e-hev-rs/exterior-and-dimensions) |
| 軸距、輪距 | 2,610；1,535／1,540 mm | 同上 |
| 車胎 | 225/50R18 | 同上 |

- 車頭（鬼面罩、頭燈、下格柵、車牌、輪圈）：用一張真車相連埋上面嘅公開尺寸解返部相機出嚟計，再疊返上去對過。相片唔喺呢個 repo 入面。
- 玻璃、門縫、車尾、黑色膠邊：用遊戲舊圖兩個方向計，冇真相核對。
- 前後懸（868／858 mm）冇公開數字：舊圖計出嚟前懸 915 mm，相計出嚟更短，呢度取中間，係估算。
- 塗裝：`white`，車牌 BZD-0606（380 × 160 mm）。遊戲圖 `Models/traffic/car/hrv*`。
