# Honda Odyssey Absolute（RB1，2003–2008，2WD）

`python build_odyssey_rb1.py [--livery green] [--samples N] [--only 圖名] [--no-render] [--no-save]`；連遊戲圖一齊出：`../cars_make_all.sh <有 bpy 嘅 python> odysseyGreen`。
輸出喺 `out/<livery>/`：`odyssey_rb1.blend`、`odyssey_rb1_<livery>.glb`（真車比例，米做單位）、五面圖同四個角度。

| 項目 | 數 | 來源 |
|---|---|---|
| 長 × 闊 × 高 | 4,770 × 1,800 × 1,550 mm | [ユーカーパック](https://ucarpac.com/catalog/m003/n020/g17084/F610700)、[ガリバー](https://221616.com/catalog/honda/odyssey/200310_200810/10025470/)（搜尋撮要，頁面未能喺度打開） |
| 軸距 | 2,830 mm | 同上 |
| 車胎 | 225/45R18 | 同上 |

- 車頭、側窗、門縫、手挽、側裙、輪圈、前後懸（935／1,005 mm）：用同一部車嘅兩張相（左前、右側）連埋上面嘅尺寸一齊解返兩部相機出嚟計，再疊返上去對過。相片唔喺呢個 repo 入面。
- 車尾（煙燻三角尾燈、伸入尾門嘅紅條、中間寫住 Odyssey 嘅銀色飾條、ABSOLUTE 牌、反光片、死氣喉）：用另一部 RB1 Absolute 嘅車尾相，同一套方法解出嚟。解出嚟嘅高低同側面相有大約 4 cm 出入（嗰部換咗輪圈），呢度取中間。
- 塗裝：`green`，原廠色 Dark Forest Pearl（ダークフォレスト・パール）[G528P](https://www.lackstift-shop.de/touch-up-pencil-honda-g-528p-dark-forest-pearl-12ml)，2006–2008。冇公開色值，深淺係跟相調：陰影近黑、受光見綠。車牌 TF 9853（前長條、後方形）。遊戲圖 `Models/traffic/car/odyssey{NE,NW,SE,SW}`。
