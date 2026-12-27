# 小巴 Toyota Coaster

`python build_coaster.py --livery greyC|greyA|greyB`，真實比例，單位米。

| 灰模 | 車 | 用途 |
|---|---|---|
| `greyC` | 新款（B70），電子牌箱，19 座 | 新款紅 van、綠 van |
| `greyA` | 舊款（B50），布牌箱，16 座 | 舊款紅 van、綠 van |
| `greyB` | 舊款冇燈箱、黑泵把 | 留返將來做校巴（香港有校巴用呢款車） |

| 塗裝 | 遊戲圖 | 車牌 | 牌箱 |
|---|---|---|---|
| `greenNew` | `greenMinibus`（`minibus_green`） | VC 2683 | 51S 香港仔 |
| `redNew` | `redMinibus1`（`minibus_red1`） | WB 3128 | 香港仔 華富邨 |
| `redOld` | `redMinibus2`（`minibus_red2`） | DX 1862 | 觀塘 旺角 |
| `greenOld` | `greenMinibus2`（`minibus_green2`） | DC 2683 | 403A 沙田市中心 |
| `schoolNew`、`schoolOld` | `schoolMinibus1`、`schoolMinibus2`（`school_bus1`、`school_bus2`） | HV 2683、LK 3128 | 冇牌箱；黃身紫帶「SCHOOL PRIVATE LIGHT BUS 學校私家小巴」 |

紅 van 擋風玻璃有多塊目的地牌（Norton 要求）。`make_all.sh <python>` 出齊四款小巴同兩款校巴嘅模型、圖同遊戲圖；
遊戲圖入面牌箱放大 1.22 倍等字睇得清，模型本身保持真實比例。

校巴只喺返學放學時間（06:30–09:00、15:00–17:30）出現，每個畫面最多三架（`traffic-visuals.js` `TRAFFIC_SCHOOL_RUN_WINDOWS`）。

牌箱（Norton 定）：綠 van 有路線號碼加目的地；紅 van 淨係目的地，例如「香港仔 華富邨」。

| 尺寸 mm | 長 × 闊 × 高 | 軸距 | 來源 |
|---|---|---|---|
| 新款 | 6,990 × 2,080 × 2,635 | 3,935 | 豐田香港 https://toyota.com.hk/en/our-vehicles/coaster |
| 舊款 | 6,990 × 2,025 × 2,580 | 3,935 | 二手車商規格表 https://carused.jp/blog/?p=5191（次級來源） |

高度唔計牌箱：連牌箱新款 2,712、舊款 2,655。

- **新款**：窗、門、輪、燈、牌箱由兩張街相（左前、右前）一齊解返鏡頭位置量度，再用同一鏡頭疊返上相核對。車尾未有相，暫時跟舊款。
- **舊款**：車頭跟一張正面相，車頂同左側窗門位跟一張俯視相，車尾跟幾張街相。右側窗係推算。
- 相係人哋嘅作品，冇放入 repo。
