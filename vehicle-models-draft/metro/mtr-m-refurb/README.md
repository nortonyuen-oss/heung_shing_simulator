# 新版 M-Train（1998 至 2001 年翻新）

`build_mtrain.py`：用 Norton 嘅 A01A 做車身（門、窗、車廂、轉向架、車頂唔變），拆走白頭車頭，換上翻新版車頭。中間卡用返 A01C。

- 狀態：塗裝已上（`out/mtr/`：`mtrain_cab` 頭卡、`mtrain_mid` 集電弓中間卡），已入遊戲（`scripts/blender/metro_glb_game_art.py`）。
- 車頭照真車相量：深色面罩、頂中間銀色連燈、兩頭圓嘅紅帶、銀色外框同圍裙、最底兩邊黑槽入面係頭燈同尾燈。車身全銀色，冇腰線。
- 尾燈用黑槽入面第二粒燈，係估計（相入面冇著紅燈）。車頂原本銀灰，相入面嘅啡色係鐵塵，冇跟。
- 車身長 23.08 米、闊 3.20 米、高 3.91 米，同 A01A 一樣。
- `../train_kit.py`：車頭面板嘅工具，之後其他列車共用；`../sheet.py`：六面圖加角度圖排版。

```
python build_mtrain.py --livery mtr --car cab     # 或者 --car mid；冇 --livery 就係灰模
python build_mtrain.py --only front,cab --no-save --pics <資料夾>
```
