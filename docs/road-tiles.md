# 馬路路磚（2027-01-02）

全部路段嘅劃線、路面、行人路由 `scripts/build-road-tiles.js` 一次過畫出嚟，放 `Models/roads/`：221 張，每張一格
（20 m × 20 m）。取代以前「路磚圖 + 手動校位嘅劃線貼紙」（`newRoadTiles/` 加 `roadLineProfiles`）。

- **清晰度**同其他 1×1 模型一樣：原圖 256 px，遠／中／近三層 32／128／256 px，全部二次方（`asset-lod.js`、`scripts/lod-art.js`）。
- 圖闊 = 512/508 格：每邊多一絲，兩格之間冇縫（`road-pieces.js` 嘅 `ROAD_PIECE_WIDTH_TILES`）。
- 重畫：`npm run build:road-tiles`（約半分鐘）。

## 邊個檔做咩

| 檔 | 做咩 |
| --- | --- |
| `road-pieces.js` | 有邊啲路磚：路形（`road_straight_v`…）＋款（`stop_n_alr`…）。遊戲同畫圖共用 |
| `road-line-variants.js` | 每格揀邊款：純函數，唔記低任何嘢；規則寫喺檔頭 |
| `road-piece-art.js` | 載入：淨係路形嗰 26 張一開始就載，其餘用到先載 |
| `scripts/source-art/roads/plan.js` | 一格嘅平面：車路、行人路、隔離帶 |
| `scripts/source-art/roads/pieces.js` | 每款嘅劃線，用米做單位 |
| `scripts/source-art/roads/paint.js` | 顏色、舊化、投影 |
| `scripts/source-art/roads/words.json` | 路面字（巴士站、慢駛…），由 `words.py` 畫一次 |

## 劃線尺寸

來源：運輸署《[運輸策劃及設計手冊](https://www.td.gov.hk/filemanager/en/content_5055/V3_12_2026.pdf)》第 3 冊第 5 章，同
[第 374G 章《道路交通（交通管制）規例》](https://www.elegislation.gov.hk/hk/cap374G)附表 2。下面淨係尺寸，唔係原文。
長度照真，**線闊畫大約兩倍**：真闊 100–200 mm 喺 20 m 一格嘅遊戲睇唔到。

| 劃線 | 圖則編號 | 遊戲點畫 |
| --- | --- | --- |
| 雙程路中線 | RM 1103 | 3 m 線、5 m 空；兩款路磚輪流，接駁處啱步 |
| 行車線 | RM 1101 | 1 m 線、5.67 m 空 |
| 警告線（路口前） | RM 1104 | 加長線 |
| 雙白線 | RM 1001 | 彎位、斜路、橋 |
| 單黃線／雙黃線 | RM 1041／1040 | 路邊；路口前雙黃 |
| 橋邊線 | RM 1109 | 橋面 |
| 停車線 | RM 1011 | 燈位前 |
| 行車方向箭咀 | RM 1017–1030 | 跟路口真係去到邊就畫邊款 |
| 黃格 | RM 1038 | 有燈路口；相連路口當一個 |
| 讓路線、倒三角、「慢駛」 | RM 1013／1106／1115 | 冇燈丁字路口 |
| 斑馬線連之字線 | RM 1070 | 窄路 |
| 巴士站框 | RM 1047／1048 | 13 m × 3 m，白色 |
| 泊車位 | RM 1052（路邊黃線斷開，RM 1043） | 靜嘅住宅街 |

## 揀路磚嘅規則（Norton 確認）

1. **盡頭路、碼頭閘口、停車場出入口**接大路：讓路丁字路口，冇交通燈、冇黃格、冇欄杆。其他路口照有燈。
2. **闊路中間**淨係鋪石仔地台；花槽、棕樹、樹、欄杆照用遊戲原本嗰套（`road-medians.js`）。
3. **闊路行人過路燈**：長直路每 8 格（160 m）一個，左右 3 格要冇路口冇巴士站，有電車／輕鐵路軌就唔劃。車會停
   （`traffic-signals.js` `describeTrafficSignalCrossing`：車綠 16 秒、人綠 6 秒）。
4. **窄路斑馬線**：每 4 格一條，左右 3 格要清；電車站旁邊一定有。
5. **泊車位**：低／中密度住宅旁邊，一條街一邊，三格入面有兩格。
6. 轉地圖方向嘅時候路磚一齊轉，計路永遠用地圖方向計。

## 舊圖

`newRoadTiles/` 留喺倉庫（海底隧道口嘅製作工具用佢對位），唔再跟遊戲出貨。經典路磚（`kenney_isometric-roads/`）照舊，冇劃線款。
