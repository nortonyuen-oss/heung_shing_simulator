# 機場／客運大樓：4 個旋轉角度美術 — 出圖 prompt

## 要交付
同一座建築，由 4 個視角（地圖每次旋轉 90°）各出 1 張：

| 檔案 | 視角 |
|---|---|
| airport-rot0.png / rot1 / rot2 / rot3 | 機場 12×12 格，與 `airport-original.png` 同尺寸 2048×1024 |
| terminal-rot0.png / rot1 / rot2 / rot3 | 客運大樓 B 6×6 格，與 `terminal-original.png` 同尺寸 787×409 |

`airport-original.png` / `terminal-original.png` 係現有美術（即其中一個視角），請以佢哋做風格、色調、細節密度嘅標準。

## 硬性規格（唔符合就用唔到）
- 透明背景 PNG，只有建築本體，無地面外嘅陰影、無文字、無水印。
- 等距（isometric）2:1 投影：菱形地台，每格約 131×68 px（機場）。
- 地台菱形要貼滿畫布：機場菱形範圍約 x 237–1811、y 147–964，四個角位置同原圖一致；4 個視角嘅菱形外框必須完全相同。
- 全部視角係**同一個設計**由 4 個方向睇（旋轉 90°），唔係 4 個唔同機場：跑道、客運大樓、控制塔、停機坪、停車場、油庫嘅相對位置要一致。
- 光源固定喺畫面左上，影子向右下（4 個視角都一樣，唔好跟住轉）。
- 客運大樓嘅停機坪邊要接得上機場停機坪（機場兩端各一座）。

## Prompt（英文，可直接貼）
```
Isometric 2:1 pixel-perfect city-builder building sprite, painted game art, transparent background.
Subject: a medium international airport on a 12x12 tile diamond lot — one long runway with
threshold markings, a curved passenger terminal with 6 jet bridges and parked airliners on the
apron, a control tower, car park, cargo/fuel tanks, grass strips and taxiways.
View: classic isometric (2:1), camera rotated {0 | 90 | 180 | 270} degrees around the vertical axis
relative to the reference image; the building design, proportions and layout are IDENTICAL to the
reference, only the viewing direction changes.
Style: match the reference image exactly — same painted look, colour palette, line weight,
level of detail, hard-edged pixel-art shadows.
Lighting: sun from top-left, shadows fall toward bottom-right in every view.
Canvas: 2048x1024, diamond footprint spans x 237-1811, y 147-964, nothing outside the diamond
except the buildings/tower rising above it. No text, no UI, no ground outside the lot.
```
Terminal B：同上，改為「a compact 6x6 tile airport passenger terminal with 4 jet bridges and
parked airliners on its apron, matching the airport's terminal」，畫布 787×409。

## 出圖技巧（避免比例怪）
1. 用 `airport-original.png` 做 image reference（image-to-image / 參考圖），唔好純文字生成。
2. 一次只轉一個角度；先出 rot2（180°，最易），再出 rot1 / rot3。
3. 出完用菱形外框疊圖檢查四角有冇對齊；我可以幫你寫檢查腳本同接入遊戲。
4. 4 張機場圖入面飛機位置唔使完美，遊戲嘅停機位我會按新圖重新量度校正。

## 圖出齊之後
放入 `Models/airPort/12x12/`（`airport12-rot{n}.png`）同 `Models/airPort/terminal/6x6/`（`airportTerminal6-rot{n}.png`），叫我接入同校正 gate；
引擎支援（按旋轉換圖）已經準備緊，接入只需填路徑。
