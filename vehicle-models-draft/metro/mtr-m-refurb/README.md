# 新版 M-Train（1998 至 2001 年翻新）

`build_mtrain.py`：用 Norton 嘅 A01A 做車身（門、窗、車廂、轉向架、車頂唔變），拆走白頭車頭，換上翻新版車頭。中間卡用返 A01C。

- 狀態：灰模，等確認；塗裝未上，未入遊戲。
- 車頭係跟遊戲原有嘅 M-Train（新版）圖同文字資料起，未對過真車相。車頭燈、尾燈嘅位置同款式最唔肯定。
- 車身長 23.08 米、闊 3.20 米、高 3.91 米，同 A01A 一樣。
- `../train_kit.py`：車頭面板嘅工具，之後其他列車共用；`../sheet.py`：六面圖加角度圖排版。

```
python build_mtrain.py                 # out/grey/：.blend、.glb 同圖
python build_mtrain.py --only front,cab --no-save --pics <資料夾>
```
