# 貨櫃車：3D 模型

兩軸平頭拖頭加骨架拖架，真比例，單位米，原點喺全車中間。

| 款 | 車頭 | 載貨 | 拖架 |
|---|---|---|---|
| `hsl40` | 綠 | 香城海運綠色 40 呎高櫃 | 三軸，黃 |
| `box40` | 紅 | 鐵鏽紅 40 呎高櫃 | 雙軸，藍 |
| `twin20` | 藍 | 兩個 20 呎櫃，灰同鐵鏽紅 | 三軸，紅 |
| `box20` | 白 | 單個 20 呎藍櫃 | 雙軸短架，黃 |
| `bare` | 白 | 冇 | 三軸，黃 |

塗裝圖 `out/paint.jpg`（日、夜）、`out/paint_turns.jpg`（24 個姿勢）。夜圖：`python night.py 輸出資料夾 hsl40 box40`；入遊戲後車燈由交通程式畫，同其他車一樣。

灰模：`greyBox40`、`greyTwin20`、`greyBox20`、`greyBare`。

```
python build_lorry.py --livery greyBox40 [--bend 45] [--samples N] [--only a_front_off,a_rear_near] [--no-save]
python turns.py greyBox40 OUT.png      # 8 個方向 × 直行、拗左、拗右
```

| 嘢 | 米 | 出處 |
|---|---|---|
| 全長 | 約 15.7 | 計出嚟 |
| 拖頭軸距、闊 | 3.30、2.49 | [Hino SH1EESA](https://truckdeal.com.ph/trucks/hino/700-series/sh1eesa-tractor-head) |
| 車廂頂、導風罩頂 | 約 2.7、3.5 | 相片 |
| 拖架承托面 | 1.39 | 相片 |
| 雙軸位置（由櫃頭計） | 8.34、9.58 | 相片 |
| 40 呎拖架長、軸距參考 | 12.4、1.31 | [程力拖架](https://www.slideshare.net/slideshow/3-axle-40-feet-container-semi-trailer/237132079) |
| 貨櫃 | 12.192 / 6.058 × 2.438 × 2.591（高櫃 2.896） | ISO 標準 |

相片解法：用一張相入面 40 呎櫃嘅角位反推鏡頭，誤差約半個像素。

## 轉彎

拖頭同拖架喺大王銷（`PIN`，後軸前 0.3 米）連住。`--bend` 轉拖頭，正數係向左。遊戲圖每款 8 個方向，每個方向有直行、拗左 45 度、拗右 45 度，即 24 張。

冇車廠標誌，車牌同車身名都係虛構。相片冇放入 repo。

## 出遊戲圖

`python atlas.py OUT OUT/poses.js`：五款 × 24 個姿勢拼成一張圖，三個大細。`OUT/portLorries-{near,mid,far}.png` 放去 `Models/traffic/lorry/`，`poses.js` 放去 repo 根目錄做 `port-lorry-poses.js`（大王銷同車燈位置）。太慢可以用 `--only` 分開出，最後 `--pack` 拼埋。遊戲點揸：`port-lorries.js`。
