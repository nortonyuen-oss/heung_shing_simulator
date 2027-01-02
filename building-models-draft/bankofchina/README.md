# 中銀大廈 Bank of China Tower

`boc.py`：真比例，單位係米，成幅地 100 × 100 米（5 × 5 格）。

| 部分 | 尺寸 |
|---|---|
| 塔身 | 52 × 52 米，兩條對角線分做四個三角柱 |
| 一格 | 54 米，13 層，外牆一格一個 X 撐 |
| 四條柱 | 逆時針升 1、2、5、3 格；每條嘅斜頂由外牆頂升半格，收喺正中間條柱 |
| 玻璃腳 | 離地 27 米 |
| 塔頂 | 315 米；塔尖近中柱嗰角切開，兩支桅杆企喺切口兩角，桅頂 367 米 |
| 窗 | 外牆 40 格闊，每層 3 格高 |
| 基座 | 15 米以上係花崗石箱連一行七個方窗，下面縮入 4.2 米，四角有斜腳墩 |

## 點量度

平面 52 米、13 層一格、315 同 367 米係公開資料。一格 54 米同 27 米由相片計：喺一條牆角上量四個節點，用透視嘅比例關係計返地面位置。四條柱嘅次序同高度由高空相、街上相對返。

估計嘅地方：正面石級同花槽、兩邊花園嘅尺寸（水池、疊水、島上圓樹有相，排位係遷就幅地）、背面車道。

參考相係其他人嘅作品，冇放入呢個 repo。

## 用法

```
python boc.py --look grey --out DIR [--only g_a,g_b,g_c,g_d,base,crown,door] [--save]
python ../shuntak/lines.py OUT.png boc
```

日夜圖：`python ../shuntak/game.py boc OUT --only a --whole`。夜燈跟夜景相：撐、柱邊、中柱、桅杆長亮，外牆頂橫線冇燈，寫字樓得天花一行幼光；入遊戲時 `scripts/painted-night.js` 保留原畫所有燈光（AS_PAINTED），外牆明暗跟其他舊樓一樣。

進度：全部確認，已入遊戲（`Models/commercial/5x5/commercialBuilding5-01-UH.png`，夜圖 `scripts/source-art/bankOfChina/night`）。
