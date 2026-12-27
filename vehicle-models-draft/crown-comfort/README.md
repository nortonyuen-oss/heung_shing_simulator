# 的士 Toyota Crown Comfort（YXS10）

`./make_all.sh <有 bpy 嘅 python>` 一次過出三款：模型、圖、遊戲用嘅十二張圖。
淨係出一款：`python build_taxi.py --livery grey|red|green|blue [--samples N] [--only 圖名] [--no-render]`。
輸出喺 `out/<livery>/`：`taxi.blend`、`taxi_<livery>.glb`（真車比例，米做單位）、六面圖同四個角度；`out/sprites/` 係遊戲用嘅車燈位。

| 項目 | 數 | 來源 |
|---|---|---|
| 長 × 闊 × 高 | 4,695 × 1,695 × 1,525 mm（未計燈箱） | [Wikipedia: Toyota Comfort](https://en.wikipedia.org/wiki/Toyota_Comfort)，長軸距版 |
| 軸距 | 2,785 mm | 同上 |

| 塗裝 | 車身／車頂 | 車牌 |
|---|---|---|
| `red` 市區 | 紅／銀 | HF 3128 |
| `green` 新界 | 綠／銀（Norton 定） | YL 721 |
| `blue` 大嶼山 | 藍／白 | CW 506 |

- 車身同車頂嘅顏色跟[運輸署嘅的士分區](https://www.td.gov.hk/en/transport_in_hong_kong/public_transport/taxi/index.html)；車牌、車門嘅字同價錢牌跟返遊戲舊圖。
- 有公開數嘅得上面嗰幾個。前後懸、輪距、輪胎、玻璃、燈、門縫嘅位都係目測，未有圖則或者正面相描線核對。
- 遊戲圖只係出圖嗰陣拉高少少（同巴士一樣）、燈箱放大 1.3 倍等啲字睇到；`.blend`、`.glb` 冇郁過。
