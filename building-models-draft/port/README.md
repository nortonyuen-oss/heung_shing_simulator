# 模組化貨櫃碼頭：3D 模型

真比例，單位米，遊戲一格地 20 米。設計同排位規則喺 [`docs/container-port-plan.md`](../../docs/container-port-plan.md)。

```
python port.py MODULE --look grey --pose down|up --out DIR --only g_a,g_b,g_c,g_d,near --samples 16
python lines.py OUT.png cranes|front|back|lorry
python port_game.py MODULE|terminal OUT --crane red|navy --only a,b,c,d --looks day,night --whole   # 遊戲角度
```

| 檔 | 內容 |
|---|---|
| `parts.py` | 岸邊吊機、堆場龍門吊、高桿燈塔、貨櫃、簡化貨櫃車（俯瞰用） |
| `port.py` | 岸線、堆場（3 款櫃）、吉櫃場、閘口、大樓、貨運站、停車場、半塊、車路，同埋 16 × 12 格嘅組合 `terminal` |
| `port_paint.py` | 塗裝、招牌、輕手舊化、夜燈 |
| `port_game.py` | 遊戲角度嘅日夜圖；岸吊獨立一件，企喺岸線模組同一塊地，兩張圖疊得返 |
| `lines.py` | 由同一個模型出線稿，所以線稿同灰模唔會唔夾 |

## 尺寸同點樣量

| 嘢 | 米 | 出處 |
|---|---|---|
| 貨櫃 | 40 呎 12.19、20 呎 6.06；闊 2.44；高 2.59 | ISO 標準 |
| 岸吊路軌相距 | 24.4 | 相片 |
| 岸吊兩邊腳相距 | 20 | 相片 |
| 岸吊樑底、塔頂、收臂後總高 | 約 40、68、105 | 相片 |
| 岸吊伸出海、向後 | 63、23 | 相片 |
| 堆場龍門吊跨度 | 23.6 | 相片量到 23.7，廠方數字 23.6 |
| 燈塔平台 | 39.5 | 相片 |

相片解法：用一張葵涌碼頭相入面 14 個貨櫃（標準尺寸）加地平線反推鏡頭位置，誤差約一個像素；再由龍門吊跨度同廠方數字核對。岸吊高度係估算，唔係廠方圖則。

## 塗裝同夜燈

- 一個碼頭一隻岸吊色：`--crane red` 深紅、`--crane navy` 深藍。龍門吊兩邊都係橙色，所以堆場圖可以共用。
- 名：香城國際貨櫃碼頭 HEUNG SHING INTERNATIONAL TERMINALS（HSIT）。綠色 40 呎櫃寫「香城海運 HEUNG SHING LINE」，同貨櫃船一套。全部虛構。
- 夜燈跟黃昏相：燈塔白光；龍門吊樑底橙色燈，照住自己個架同車道；岸吊吊臂行人路一排白燈，塔頂紅燈；大樓由地面打冷白光；閘口簷篷同貨運站裝卸位光管。全部長亮，唔閃。
- 入遊戲時夜晚外牆明暗由 `scripts/painted-night.js` 統一，同其他建築一樣。

## 貨櫃車路

每塊模組兩端各留 8.5 米，兩塊拼埋就係一條 17 米闊、由閘口直通岸線嘅路；另外兩邊各留 4 米，行與行之間 8 米；每部龍門吊下面有一條貨櫃車道。全部靠左行，箭嘴跨模組對得返。燈塔、樹、欄杆都避開車路。

相片只用嚟量尺寸，冇放入 repo；船公司、碼頭公司嘅名同標誌一律冇用。

## 出遊戲圖

`install.py OUT` 將 `OUT` 入面嘅日圖放去 `Models/containerPort/estate/`，夜圖放去 `scripts/source-art/containerPort/night/`，再行 `node scripts/prepare-release-assets.js && node scripts/bake-night-textures.js`。地腳位喺 `constants.js` 嘅 `BUILDING_GROUND_CORNERS`。
