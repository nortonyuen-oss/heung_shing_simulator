# 信德中心 Shun Tak Centre

兩件模型，真比例，單位係米：`shuntak.py` 係兩座塔樓、平台同中間嘅停車場；`ferry.py` 係對出海面嘅港澳碼頭。兩件用同一套 X、Y，`ferry.py` 嘅高度由海面計，街面喺 3 米；`both.py` 將兩件擺埋一齊。

| 部分 | 尺寸 |
|---|---|
| 平台 | 237 × 65 米，平台面離街 18.5 米 |
| 每座塔樓 | 39.1 × 51.1 米，塔頂 145.5 米；兩座同一款，互相轉咗 90 度 |
| 兩塔距離 | 114 米 |
| 紅框 | 平台上 0–20.1 米、68.9–74.8 米、120.2–127 米 |
| 玻璃 | 窄面 23 格（三跨），闊面 30 格（五跨），每層兩格，共 29 層玻璃 |

地圖上一格 20 米：成座大約 **12 × 4 格**。

## 港澳碼頭

| 部分 | 尺寸 |
|---|---|
| 兩條碼頭 | 內 234 米、外 236 米長，中間水道闊 51 米，連水道共闊 133 米 |
| 客運大樓 | 157 × 35 米；天台直升機坪 114 × 34 米，離海面 36 米 |
| 外碼頭寫字樓 | 尖角向海，離海面 29 米，樓梯塔 38 米 |

地圖上由平台對出大約 **12 × 9 格**，連信德中心一共 12 × 13 格。兩條連接橋嘅闊度、南面同地下嗰層係估計。

## 點量度

由兩張唔同角度嘅相（海面、高空）計返相機位置，再逐點量；比例以公開資料嘅 145 米樓高做準。模型線條疊返上相，塔邊、紅框同圓窗都對得上。

估計嘅地方：南面（俾天橋遮住）、東面平台、停車場背面、屋頂機房後面。招牌字眼跟用戶意思；東塔唔放商標。

參考相係其他人嘅作品，冇放入呢個 repo。

## 用法

```
python shuntak.py --look grey|day|night --out DIR [--only north,a_nw] [--save]   # --save 存 .blend 同 .glb
python ferry.py …                                                      # 同上
python lines.py OUT.png [ferry]                                        # 線稿
python both.py grey OUT.png [ne|nw|sw|se]                              # 兩件一齊
python sheet.py DIR grey OUT.jpg 標題                                  # 將各角度砌成一頁
python game.py shuntak|ferry OUT [--looks day,night] [--only a,b,c,d]  # 遊戲圖：四個方向，切成 4×4 格一件
python flush.py [ferry]                                                # 搵疊喺同一平面、渲染會變黑嘅面
```

## 城市風格

`city.py` 令模型同遊戲入面其他建築一致：天台嘅冷氣機、水缸、喉管同風機房，鋪磚地面、樹、街燈、欄杆，幾十年嘅雨水漬同煤灰，再加深色輪廓線同對比。呢啲細節係為咗配合遊戲畫風加上去，唔係照相片量度。夜晚所有燈都係長亮，冇閃燈。

直升機坪下面嘅黑色招牌寫「香城直升機 HEUNG SHING HELI」，冇用真實公司嘅名同標誌。

## 入遊戲

信德中心：`shun-tak.js`，12 × 4 格，三件 4 × 4 圖拼埋（`Models/specialSites/4x4/shunTak4-<方向><件>.png`，夜景喺 `scripts/source-art/shunTak/night/`）。方向 a 係面海嗰邊向畫面左下，b 右下，c 右上，d 左上；件 1 係東塔，件 3 係西塔同正門。更新模型之後行 `game.py shuntak OUT`，將圖改名放返入去，再行 `scripts/bake-night-textures.js`。

港澳碼頭：`macau-terminal.js`，12 × 8 格海面，六件 4 × 4 圖（`Models/specialSites/4x4/macauTerminal4-<方向><件>.png`，夜景喺 `scripts/source-art/macauTerminal/night/`）；件 1–3 係外面嗰條橋，4–6 係客運大樓嗰條，都係由東到西。幅地由平台對出兩格開始，行人橋跨過呢兩格接返平台。起好即刻開通去澳門嘅航線，水翼船泊喺兩條橋中間；泊位座標喺 `MACAU_TERMINAL.berths`。

進度：信德中心日景夜景已確認。港澳碼頭線稿、灰模已確認，已按用戶要求試入遊戲，日景夜景等確認。
