# Toyota HiAce 客貨車（H200，長軸距、標準車頂）

`python build_hiace.py [--livery grey] [--samples N] [--only 圖名] [--no-render] [--no-save]`；七款塗裝連遊戲圖一齊出：`../cars_make_all.sh <有 bpy 嘅 python>`。
輸出喺 `out/<livery>/`：`hiace.blend`、`hiace_<livery>.glb`（真車比例，米做單位）、五面圖同四個角度。

| 項目 | 數 | 來源 |
|---|---|---|
| 長 × 闊 × 高 | 4,695 × 1,695 × 1,980 mm | [Toyota Indus 規格表](https://toyota-indus.com/wp-content/uploads/2026/06/Hiace-specs.pdf)、[auto-data](https://www.auto-data.net/en/toyota-hiace-v-h200-van-long-4-door-2.5l-109hp-ect-56370) |
| 軸距、輪距 | 2,570；1,470／1,465 mm | 同上 |
| 前懸／後懸 | 1,050／1,075 mm | Toyota Indus 規格表：得搜尋撮要見到兩個數，邊個前邊個後係推斷，加埋軸距啱啱係 4,695 |
| 車胎 | 195R15，直徑當 690 mm | [CarExpert](https://carexpert.com.au/toyota/hiace/2014-lwb-8cb96039)；直徑係估算 |

- 玻璃、門縫、車燈、泵把、趟門路軌嘅位：用遊戲舊圖兩個方向連埋長闊高解出嚟，冇真相核對。舊圖個前輪畫後咗大約 0.23 米，呢度跟規格表。
- 塗裝：`white` 淨白 PE 831、`silver` 銀色 KV 5208、`garden` 嘉頓麵包 NG 1926、`namkee` 南記粉麵 MT 3377（PE 831 以外嘅車牌係自訂）。兩款招牌跟遊戲舊圖重新畫。遊戲圖 `Models/traffic/van/*Van*`。
