# 巴士模型清單（2026-12-27）

總覽圖：`inventory_sheet.png`。

- 遊戲有 23 款巴士車款，用 24 套圖（中巴 Leyland Victory II 有 A、B 兩套）。
- 全部 24 套都係 3D 模型出圖，再冇手繪巴士。

## 準確度分級（2026-12-27 更新）

| 級別 | 套圖 | 邊啲 |
|---|---|---|
| 高準確度 3D：攤平圖則或者相片，描線量度，再疊返上去核對 | 24（23 款） | `leyland-victory2`（九巴、中巴 A／B、嶼巴）、`guy-arab-lx`、`dms-fleetline`（中巴、九巴）、`dennis-condor-da`（米藍、白、970、新巴）、`dennis-dragon-kmb`、`dennis-dragon-ctb`、`enviro500-mmc-hd`（九巴紅、九巴金、龍運、城巴、Cityflyer、新巴、嶼巴）、`dennis-trident-alx500-hd`（城巴、九巴、龍運、新巴） |
| 第一代 3D：照資料同相片定尺寸，外形較簡單，冇逐面疊圖核對 | 0 | 最後一款 `dennis-trident-alx500`（城巴）由 `dennis-trident-alx500-hd` 取代 |
| 手繪／2D 圖 | 0 | 巴士已經冇（最後一款 `lwbAirbus` 由龍運 Enviro500 取代） |

- Enviro500 之中，新巴同九巴紅色嘅塗裝有疊返落真車相核對；其餘五款由相量度分界，冇逐面疊圖，估嘅位喺 `enviro500-mmc-hd/README.md`。
- 巴士以外嘅車（的士、小巴、校巴、私家車、客貨車、貨車、雪糕車、電車）喺 `vehicle-models-draft/`；輕鐵、地鐵列車、飛機、船仲係 2D 圖，等重建。
- 已經冇用嘅模型：第一代三叉戟 `dennis-trident-alx500`、第一代 Enviro500 `enviro500-mmc`（由 `enviro500-mmc-hd` 取代）、`metrobus`（未入過遊戲）、舊版禿鷹 `dennis-condor-da/out/da.blend`、`leyland-olympian-ctb` 成個（城巴版已由城巴巨龍取代，九巴版已由九巴巨龍取代）。

## 3D 模型（`bus-models-draft/`）

| 車款 id | 名稱 | 圖 | 模型資料夾 | 長度 | 座位 | 速度 | 售價 |
|---|---|---|---|---|---|---|---|
| `cmb_dms_double_decker` | 中巴倫敦寶，XF135 | cmbDms | dms-fleetline | 9.4 m，兩軸 | 65 | 0.8 | $120 |
| `kmb_dms_double_decker` | 九巴倫敦寶，2D8（`bus_kmb_dms`） | kmbDms | dms-fleetline（`--livery kmb`） | 9.4 m，兩軸 | 65 | 0.8 | $120 |
| `kmb_classic_double_decker` | 九巴 Leyland Victory II（勝利二型） | kmbVictory2 | leyland-victory2（`--livery kmb`） | 9.7 m，兩軸 | 60 | 0.85 | $150 |
| `cmb_classic_double_decker` | 中巴 Leyland Victory II（勝利二型），兩套塗裝：A＝LV127、B＝LV18（熱線電話廣告） | cmbVictory2A、cmbVictory2B | leyland-victory2（`--livery cmb`、`--livery cmb_lv18`） | 9.7 m，兩軸 | 60 | 0.85 | $150 |
| `nlb_classic_double_decker` | 大嶼山巴士 Leyland Victory II（勝利二型），LD7（`bus_nlb_classic`） | nlbVictory2 | leyland-victory2（`--livery nlb`） | 9.7 m，兩軸 | 60 | 0.85 | $150 |
| `cmb_guy_arab_double_decker` | 中巴佳牌 | cmbGuyArabLx | guy-arab-lx | 9.1 m，兩軸 | 70 | 0.75 | $130 |
| `cmb_aircon_cream` | 中巴空調巴士（米藍），DA1 | cmbDennisCondorDa | dennis-condor-da（`--livery cmb`） | 11.3 m，三軸 | 75 | 1.0 | $270 |
| `cmb_aircon_white` | 中巴空調巴士（白），DA16 | cmbDennisCondorDaWhite | dennis-condor-da（`--livery white`） | 11.3 m，三軸 | 75 | 1.0 | $270 |
| `cmb_aircon_970` | 中巴西隧巴士 970 號，DA37（`bus_cmb_dennis_condor_970`） | cmbDennisCondorDa970 | dennis-condor-da（`--livery w970`） | 11.3 m，三軸 | 75 | 1.0 | $270 |
| `triaxle_double_decker` | 新巴禿鷹，DA26 | nwfbDennisCondorDa | dennis-condor-da（`--livery nwfb`） | 11.3 m，三軸 | 75 | 0.95 | $230 |
| `ctb_olympian_double_decker` | 城巴巨龍（空調），802（`bus_ctb_dragon`；id 係第一版圖嘅名，舊存檔用緊） | ctbDennisDragon | dennis-dragon-ctb | 12 m，三軸 | 80 | 1.0 | $250 |
| `express_single_deck` | 城巴三叉戟（Trident ALX500），2309 | ctbTridentAlx500 | dennis-trident-alx500-hd（`--livery ctb`） | 12 m，三軸 | 85 | 1.0 | $290 |
| `kmb_cream_red_double_decker` | 九巴巨龍（Dennis Dragon，非空調，熱狗），GK9754（`bus_kmb_dragon`） | kmbDennisDragon | dennis-dragon-kmb | 11.2 m，三軸 | 80 | 0.95 | $250 |
| `standard_double_decker` | 九巴雙層巴士（Enviro500 MMC，城市脈搏），亦係街上背景車 | kmbEnviro500Mmc | enviro500-mmc-hd（`--livery kmbred`） | 12 m，三軸 | 85 | 1.0 | $280 |
| `nwfb_modern_double_decker` | 新巴新款雙層巴士（Enviro500 MMC，光榮告別新巴） | nwfbEnviro500Mmc | enviro500-mmc-hd（`--livery nwfb`） | 12 m，三軸 | 85 | 1.05 | $320 |
| `ctb_e500_double_decker` | 城巴新款雙層巴士（Enviro500 MMC，用街上嗰個 `bus_ctb_e500`） | ctbEnviro500Mmc | enviro500-mmc-hd（`--livery ctb`） | 12 m，三軸 | 85 | 1.05 | $320 |
| `nlb_e500_double_decker` | 大嶼山巴士雙層巴士（Enviro500 MMC，`bus_nlb_e500`） | nlbEnviro500Mmc | enviro500-mmc-hd（`--livery nlb`） | 12 m，三軸 | 85 | 1.0 | $310 |
| `kmb_gold_e500_double_decker` | 九巴金色 Enviro500 MMC，TV 1089（`bus_kmb_gold_e500`） | kmbGoldEnviro500Mmc | enviro500-mmc-hd（`--livery kmbgold`） | 12 m，三軸 | 85 | 1.0 | $280 |
| `airport_express` | 龍運 Enviro500 MMC，UD 3393（`bus_lwb_e500`；id 係舊機場巴士嘅，舊存檔用緊） | lwbEnviro500Mmc | enviro500-mmc-hd（`--livery lwb`） | 12 m，三軸 | 85 | 1.05 | $320 |
| `ctb_cityflyer_double_decker` | 城巴機場快線 Cityflyer Enviro500 MMC（`bus_ctb_cityflyer`） | cityflyerEnviro500Mmc | enviro500-mmc-hd（`--livery cityflyer`） | 12 m，三軸 | 85 | 1.05 | $320 |
| `kmb_trident_double_decker` | 九巴三叉戟（Trident ALX500），KW 376（`bus_kmb_trident`） | kmbTridentAlx500 | dennis-trident-alx500-hd（`--livery kmb`） | 12 m，三軸 | 85 | 1.0 | $260 |
| `lwb_trident_double_decker` | 龍運三叉戟（Trident ALX500），HT 8940（`bus_lwb_trident`） | lwbTridentAlx500 | dennis-trident-alx500-hd（`--livery lwb`） | 12 m，三軸 | 85 | 1.0 | $290 |
| `nwfb_trident_double_decker` | 新巴三叉戟（Trident ALX500），1188（`bus_nwfb_trident`） | nwfbTridentAlx500 | dennis-trident-alx500-hd（`--livery nwfb`） | 12 m，三軸 | 85 | 1.0 | $290 |
| （街上背景車，冇車款） | 城巴 Enviro500 MMC（`bus_ctb_e500`），取代 ALX500 做街上城巴 | ctbEnviro500Mmc | enviro500-mmc-hd（`--livery ctb`） | 12 m，三軸 | | | |

## 取代咗嘅舊手繪圖

| 舊圖 | 新圖 |
|---|---|
| `cmbAirconCreamA/B` | DA1 |
| `cmbAircon106`（其實係 VA41） | DA16 |
| `kmbTriaxle` | 九巴 Leyland Olympian，之後再換九巴巨龍 |
| `kmbLeylandOlympian`（九巴 Leyland Olympian 熱狗，3D 模型仲留喺 `leyland-olympian-ctb/out/kmb/`） | 九巴巨龍 |
| `ctbLeylandOlympian`（城巴 Leyland Olympian，3D 模型仲留喺 `leyland-olympian-ctb/out/`） | 城巴巨龍 |
| `cityBus`（城巴特快） | 城巴 Trident ALX500 |
| `kmb`（九巴雙層巴士） | 九巴 Enviro500 MMC |
| `kmbClassic`（九巴舊款） | 九巴 Leyland Victory II |
| `cmbClassicA/B`（中巴舊款） | 中巴 Leyland Victory II（LV127、LV18） |
| `lwbAirbus`（龍運 Volvo Olympian 機場巴士） | 龍運 Enviro500 MMC |
| `nwfbModern`（新巴新款） | 新巴 Enviro500 MMC（光榮告別新巴） |
| `nwfb`（新巴波浪紋） | 新巴禿鷹；原本另外有「新巴禿鷹」車款，已經合併入新巴雙層巴士（`triaxle_double_decker`） |

## 3D 出圖比例（2026-12-26）

3D 模型照真車尺寸（12 m × 2.5 m，闊度只係長度嘅 0.21），喺遊戲入面同手繪車比起嚟又窄又長。
手繪巴士嘅闊度係長度嘅 0.25–0.30。所以每個 `render_sprites.py` 出圖時都會
將模型長度乘 0.90、闊度乘 1.25（`LENGTH_K`, `WIDTH_K`）。
12 m 車出圖之後係 184 × 50 px（長 × 闊），手繪九巴係 182 × 53 px。

## 原比例模型（留低畀日後 3D 化遊戲用）

Norton（2026-12-26）：「所有呢啲巴士模型留下原比例的模型，方便日後轉 3D 化遊戲不用重做」。

- 每個模型資料夾 `out/` 入面嘅 `.blend` 同 `.glb` 都係真車尺寸，單位係米，冇乘 `LENGTH_K`、`WIDTH_K`。
- 加長、加闊只係喺 `render_sprites.py` 出 2D 圖嗰陣先做（`pivot.scale`），而且唔會儲返落個檔。**唔好喺 `render_sprites.py` 加儲存檔案。**
- 量度（2026-12-26，連倒後鏡同保險槓）：

| 檔案 | 長 × 闊 × 高（m） |
|---|---|
| `dennis-condor-da/out/da_cmb.glb`（`white/`、`nwfb/` 一樣，舊版，遊戲已經冇用） | 11.61 × 3.01 × 4.39 |
| `dennis-condor-da/out/condor-cmb/condor_cmb.glb`（`condor-white/`、`condor-nwfb/`、`condor-w970/` 同灰模 `grey/condor_grey.glb` 一樣；由相片攤平量度） | 11.20 × 2.91 × 4.43（車身 11.19 × 2.50，其餘係倒後鏡） |
| `dennis-dragon-kmb/out/kmb/dragon_kmb.glb`（九巴巨龍，灰模 `out/grey/dragon_grey.glb` 一樣；由三張真車相量度） | 11.16 × 2.72 × 4.29（車身 11.15 × 2.50 × 4.28，其餘係倒後鏡） |
| `dennis-dragon-ctb/out/ctb/ctbdragon_ctb.glb`（城巴 12 米巨龍；灰模 `out/grey/ctbdragon_grey.glb` 一樣；由四張真車相量度） | 12.00 × 2.94 × 4.41（車身 12.00 × 2.50 × 4.41，其餘係倒後鏡） |
| `dennis-trident-alx500/out/alx_ctb.glb` | 12.30 × 3.01 × 4.42 |
| `dennis-trident-alx500-hd/out/grey/alx_grey.glb`（三叉戟 ALX500 重新量度，灰模已確認）、`out/<塗裝>/alx_<塗裝>.glb` 四款塗裝 `ctb`、`kmb`、`lwb`、`nwfb`（已入遊戲） | 12.13 × 2.96 × 4.39（車身 11.98 × 2.50 × 4.38，其餘係倒後鏡） |
| `dms-fleetline/out/dms_cmb.glb`（`out/kmb/dms_kmb.glb` 九巴一樣） | 9.45 × 2.93 × 4.39（車身 9.38 × 2.50，其餘係倒後鏡同車尾防撞桿） |
| `leyland-victory2/out/kmb/victory_kmb.glb`（`out/victory_grey.glb` 灰稿、`out/cmb/victory_cmb.glb`、`out/cmb_lv18/victory_cmb_lv18.glb` 中巴、`out/nlb/victory_nlb.glb` 嶼巴一樣） | 9.72 × 2.68 × 4.35（車身 9.70 × 2.38 × 4.34，其餘係倒後鏡） |
| `enviro500-mmc-hd/out/grey/e500_grey.glb`（新巴、城巴、嶼巴車身）、`out/greykmb/e500_greykmb.glb`（九巴斜樓梯窗版）：Enviro500 MMC 重新量度，灰模已確認 | 12.33 × 3.03 × 4.51（車身 12.00 × 2.55 × 4.40，其餘係倒後鏡、車頂機箱） |
| `enviro500-mmc-hd/out/<塗裝>/e500_<塗裝>.glb`：同一車身七款塗裝 `kmbred`、`kmbgold`、`lwb`、`ctb`、`cityflyer`、`nwfb`、`nlb`，遊戲用緊 | 同上 |
| `enviro500-mmc/out/e5_e5.glb`（第一代，遊戲已經冇用） | 12.22 × 3.06 × 4.41 |
| `enviro500-mmc/out/nwfb/e5_nwfb.glb`（第一代，遊戲已經冇用） | 12.22 × 3.06 × 4.41 |
| `enviro500-mmc/out/ctb5/e5_ctb5.glb`（第一代，遊戲已經冇用） | 12.22 × 3.06 × 4.41 |
| `enviro500-mmc/out/nlb/e5_nlb.glb`（第一代，遊戲已經冇用） | 12.22 × 3.06 × 4.41 |
| `guy-arab-lx/out/lx_cmb.glb` | 9.17 × 2.82 × 4.37 |
| `leyland-olympian-ctb/out/ol_ctb.glb`（遊戲已經冇用） | 12.22 × 3.01 × 4.43 |
| `leyland-olympian-ctb/out/kmb/ol_kmb.glb`（遊戲已經冇用） | 11.30 × 3.01 × 4.43 |
| `metrobus/out/metrobus.glb` | 9.74 × 3.28 × 4.39 |

- 闊度計埋兩邊倒後鏡，所以大過車身（2.5 至 2.55 m）。
- 要重新出圖，就用嗰個資料夾嘅 `build_*.py` 起返個模型，再用 `render_sprites.py` 出圖。
