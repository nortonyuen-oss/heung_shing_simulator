# 巴士模型清單（2026-12-25）

總覽圖：`inventory_sheet.png`。

- 遊戲有 14 款巴士車款，用 15 套圖（中巴舊款有 A、B 兩套）。
- 其中 7 套係 3D 模型出圖，8 套係手繪。

## 3D 模型（`bus-models-draft/`）

| 車款 id | 名稱 | 圖 | 模型資料夾 | 長度 | 座位 | 速度 | 售價 |
|---|---|---|---|---|---|---|---|
| `cmb_dms_double_decker` | 中巴倫敦寶 | cmbDms | dms-fleetline | 9.4 m，兩軸 | 65 | 0.8 | $120 |
| `cmb_guy_arab_double_decker` | 中巴佳牌 | cmbGuyArabLx | guy-arab-lx | 9.1 m，兩軸 | 70 | 0.75 | $130 |
| `cmb_aircon_cream` | 中巴空調巴士（米藍），DA1 | cmbDennisCondorDa | dennis-condor-da | 11.3 m，三軸 | 75 | 1.0 | $270 |
| `cmb_aircon_white` | 中巴空調巴士（白），DA16 | cmbDennisCondorDaWhite | dennis-condor-da（`--livery white`） | 11.3 m，三軸 | 75 | 1.0 | $270 |
| `nwfb_dennis_condor_double_decker` | 新巴禿鷹 | nwfbDennisCondorDa | dennis-condor-da（`--livery nwfb`） | 11.3 m，三軸 | 75 | 0.95 | $230 |
| `ctb_olympian_double_decker` | 城巴奧林比安 | ctbLeylandOlympian | leyland-olympian-ctb | 11.9 m，三軸 | 80 | 1.0 | $250 |
| `kmb_cream_red_double_decker` | 九巴紅白雙層巴士（熱狗） | kmbLeylandOlympian | leyland-olympian-ctb（`--livery kmb`） | 11 m，三軸 | 80 | 0.95 | $250 |

## 手繪

| 車款 id | 名稱 | 圖 | 長度 | 座位 | 速度 | 售價 | 備註 |
|---|---|---|---|---|---|---|---|
| `standard_double_decker` | 九巴雙層巴士 | kmb | 12 m，三軸 | 70 | 1.0 | $280 | 新款紅色九巴；街上背景車（比重 6） |
| `express_single_deck` | 城巴特快巴士 | cityBus | 12 m，三軸 | 45 | 1.25 | $210 | 新款黃色城巴；街上背景車（比重 4）。個 id 寫「單層」，但幅圖係雙層 |
| `triaxle_double_decker` | 新巴雙層巴士 | nwfb | 12 m，三軸 | 80 | 0.95 | $260 | 波浪紋；講好之後取代 |
| `kmb_classic_double_decker` | 九巴舊款雙層巴士 | kmbClassic | 10 m，兩軸 | 60 | 0.85 | $150 | 七十年代 |
| `cmb_classic_double_decker` | 中巴舊款雙層巴士 | cmbClassicA、cmbClassicB | 10 m，兩軸 | 60 | 0.85 | $150 | 兩套塗裝 |
| `airport_express` | 龍運機場巴士 | lwbAirbus | 12 m，三軸 | 50 | 1.2 | $320 | |
| `nwfb_modern_double_decker` | 新巴新款雙層巴士 | nwfbModern | 12 m，三軸 | 85 | 1.05 | $320 | |

## 取代咗嘅舊手繪圖

| 舊圖 | 新圖 |
|---|---|
| `cmbAirconCreamA/B` | DA1 |
| `cmbAircon106`（其實係 VA41） | DA16 |
| `kmbTriaxle` | 九巴 Olympian |
