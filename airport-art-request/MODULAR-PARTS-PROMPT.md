# 模組機場零件美術 — 出圖 prompt 包

用途：生一批新嘅機場等距（isometric）部件，同現有 `terminal-original.png` 同一畫風，可以喺模組機場入面按需要混搭。
每個部件都要出 **4 個視角**（地圖每次轉 90°）：`…-rot0.png` / `rot1` / `rot2` / `rot3`（同之前機場、航站樓一樣）。

> 現有遊戲嘅做法：跑道 / 滑行道 / 停機坪用程式逐格畫，**航站樓係成座畫好嘅 6×6 圖**（自帶停機坪同空橋），飛機泊喺圖上面嘅空橋位。
> 所以新部件嘅「空橋位置同比例」係最重要：我會按你出嘅圖重新量度每個泊位。

---

## 0. 通用規格（所有部件都要跟）

| 項目 | 要求 |
|---|---|
| 投影 | 等距 2:1（菱形地台寬：高 = 2:1），同 `terminal-original.png` 一樣 |
| 一格嘅尺寸 | 地台每格 **128×64 px**（寬×高）。任何 2:1 嘅大小都得，但**同一批部件要用同一個大小** |
| 畫布 | 寬 = (列+行)×64；地台菱形高 = (列+行)×32；再加上建築高出菱形嘅部分。**菱形要貼底、水平置中**，4 個視角菱形外框必須一樣 |
| 背景 | 透明 PNG，無地面以外嘅影、無文字、無水印、無 UI |
| 光源 | 左上，影子向右下，**4 個視角都唔好跟住轉** |
| 同一個設計 | 4 張圖係**同一座建築由 4 個方向睇**，唔係 4 個唔同建築 |
| 地面顏色 | 部件自帶嘅停機坪／地台，混凝土色要貼近 **RGB (132,122,114)**（即現有航站樓停機坪）；柏油貼近 **(72,72,77)**。咁先接得上程式畫嘅停機坪格 |
| 風格 | **SimCity 3000 風格**：1990 年代尾預渲染 3D（pre-rendered）嘅等距建築，輕微噪點質感、柔和環境光遮蔽、細緻窗格同屋頂設備、微型人／車點綴、顏色略為飽和但偏寫實。同 `terminal-original.png` 嘅顏色、細節密度一致。**唔好相片寫實、唔好低多邊形、唔好卡通厚線、唔好現代扁平風** |
| 香港特色 | 一定要有（見下面「香港特色清單」）：唔係通用西方機場，要認得出係香港 |
| 比例 | 以 `terminal-original.png` 為尺：窗大細、層高、空橋粗幼、人／車大細都跟佢。**唔好放大縮小部件嘅細節** |

### 香港特色清單（按部件揀用，唔好堆晒）
- **建築語言**：赤鱲角式大跨度波浪／弧形鋼構屋頂、銀灰鋁板加藍綠色玻璃幕牆；入口有長長嘅落客車道雨棚。
- **交通點綴**：紅色同銀色的士、雙層巴士（九巴／城巴式配色，**唔好有可讀文字**）、機場快線列車（銀身，橙／藍邊線）、貨櫃車、機場地勤車。
- **標誌／招牌**：用抽象色塊同圖形代替文字（例如豎立嘅霓虹招牌輪廓、紅白相間路障），**所有文字用無法辨認嘅色條代替**，避免亂碼。
- **環境**：棕櫚／細葉榕、低矮綠化帶；停車場邊有高密度住宅或者山坡綠色背景嘅意象（只係輪廓，唔好畫出地台以外）。
- **細節**：冷氣機外機、天台水箱、竹棚維修（機庫可選）、紅白相間嘅控制塔鐵塔、航空障礙燈。
- **香港機場元素**：塔頂可以參考赤鱲角控制塔嘅流線形塔冠；航站樓頂部有波浪形採光天窗；落客區有成排紅的。
- **氣候感**：濕潤、略帶灰藍嘅天色反射喺玻璃上，陰影柔和，唔好乾燥沙漠色調。

### 共用風格段落（每個 prompt 開頭都貼）
```
Isometric 2:1 SimCity 3000 style pre-rendered city-builder building sprite, late-1990s 3D-render look
with subtle grain, soft ambient occlusion, fine window grids and rooftop equipment, tiny people and vehicles,
slightly saturated but realistic palette, transparent background.
Hong Kong airport character (Chek Lap Kok inspired): long-span curved/wave steel roof, silver aluminium
cladding with blue-green glass curtain wall, red and silver taxis, double-decker buses, Airport Express train,
palm and banyan trees, rooftop water tanks and AC units. Humid grey-blue sky reflections in the glass.
Same palette, detail density and scale as the reference image.
Lighting: sun from top-left, soft shadows falling toward bottom-right, identical in every view.
Strictly isometric, no perspective distortion. No readable text or logos (use abstract colour bars for any
signage), no UI, no ground outside the lot.
Concrete apron colour RGB(132,122,114), asphalt RGB(72,72,77).
```

### 出圖技巧（避免比例怪）
1. 一定用 `terminal-original.png` 做 **image reference**，唔好純文字生成。
2. 先出一個視角（rot0），自己滿意，**再用呢張做參考**轉 rot1 / rot2 / rot3。
3. 一次轉一個角度；rot2（180°）最易，先做。
4. 出完用菱形外框疊圖，睇 4 個角有冇對齊。
5. 形狀要簡單、輪廓清楚。空橋、鐵塔呢啲細件唔好有多餘支架或者莫名其妙嘅管線。

---

## A. 航站樓（3 個尺寸，揀你鍾意嘅出）

每座航站樓都包含：**大樓本體 + 一邊自帶停機坪 + 空橋（伸出停機坪）+ 停機位標線（黃線）**。
停機坪嗰邊要貼近滿個地台邊，**唔好有圍欄或者草地擋住**，因為跑道／滑行道會接駁到呢邊。

| 名稱 | 格數（列×行） | 畫布（寬×高） | 空橋 | 檔案名 |
|---|---|---|---|---|
| 小型 S | 4×4 | 512×(256+建築高) → 建議 512×420 | 2 條 | `terminalS-rot{0-3}.png` |
| 中型 M | 6×6 | 768×(384+建築高) → 建議 768×560 | 4 條（同現有一樣） | `terminalM-rot{0-3}.png` |
| 大型 L | 8×6 | 896×(448+建築高) → 建議 896×620 | 6 條 | `terminalL-rot{0-3}.png` |

建築高度：最高唔好超過 `terminal-original.png` 同等級樓層嘅 1.3 倍。

### Prompt A-S（小型）
```
[共用風格段落]
Subject: a small regional airport passenger terminal on a 4x4 tile diamond lot.
A compact two-storey glass-and-concrete building with a low flat roof and a canopy, set along ONE edge
of the lot. The remaining area of the lot on the apron side is open concrete apron with painted yellow
stand markings and exactly 2 telescopic jet bridges reaching out from the terminal wall, evenly spaced,
each ending in a round cab ready to meet an aircraft door. A small car-park and drop-off road on the
far side of the building. Keep the apron edge clean and fully paved up to the lot boundary.
Camera rotated {0|90|180|270} degrees around the vertical axis relative to the reference; design identical.
Canvas 512 x 420, diamond footprint at the bottom, centred.
```

### Prompt A-M（中型，6×6，換個設計）
```
[共用風格段落]
Subject: a medium international airport passenger terminal on a 6x6 tile diamond lot, a DIFFERENT design from
the reference: a long curved-roof main hall with a wide glass facade and a separate two-storey office wing.
Apron side open concrete with yellow stand lines, exactly 4 telescopic jet bridges evenly spaced along the
terminal wall. Landscaped forecourt, car park and access road at the back. The apron side must be fully paved
to the lot boundary (no fence, no grass strip).
Camera rotated {0|90|180|270} degrees; design identical in all four views.
Canvas 768 x 560, diamond footprint at the bottom, centred.
```

### Prompt A-L（大型 8×6）
```
[共用風格段落]
Subject: a large international airport terminal on an 8x6 tile diamond lot (8 tiles along the long side).
A long pier-style terminal: a central main hall with a glass atrium and two symmetrical wings, exactly 6
telescopic jet bridges along the apron side, yellow stand markings on the concrete apron. Multi-storey car
park and bus bays at the back. Apron side fully paved to the lot boundary.
Camera rotated {0|90|180|270} degrees; design identical in all four views.
Canvas 896 x 620, diamond footprint at the bottom, centred.
```

---

## B. 控制塔

| 名稱 | 格數 | 畫布 | 檔案名 |
|---|---|---|---|
| 小型塔 | 1×1 | 128×400 | `towerS-rot{0-3}.png` |
| 大型塔 | 2×2 | 256×560 | `towerL-rot{0-3}.png` |

塔身高度：小型塔約 4–5 個地台格高（≈ 300 px 以上嘅竪向高度），大型塔約 6–7 格。
塔頂嘅控制室（cab）要有一圈玻璃窗、雷達天線，4 個視角都要睇得出輪廓係同一座。

### Prompt B-S
```
[共用風格段落]
Subject: a slender airport control tower on a single 1x1 tile diamond lot. A tapered concrete shaft with a
wide glazed control cab at the top, a ring balcony, a small radar antenna and a red-white aviation light on
the roof. Small equipment hut at the base, nothing else on the lot. Realistic proportions: shaft about 4 tile
heights tall, cab about 1.2 tiles wide.
Camera rotated {0|90|180|270} degrees; design identical in all four views.
Canvas 128 x 400, diamond footprint at the bottom, centred.
```

### Prompt B-L
```
[共用風格段落]
Subject: a large airport control tower on a 2x2 tile diamond lot. A tall tapered concrete shaft rising from a
two-storey operations building, a wide glazed control cab with a ring balcony, a large radar dome next to the
cab and a roof antenna mast with a red aviation light. Small service yard at the base with two parked vehicles.
Shaft about 6 tile heights tall.
Camera rotated {0|90|180|270} degrees; design identical in all four views.
Canvas 256 x 560, diamond footprint at the bottom, centred.
```

---

## C. 空橋（單獨嘅部件）

用嚟喺新航站樓或者無空橋嘅航站樓加空橋。畫**空橋本身**，唔好畫飛機。

| 名稱 | 格數 | 畫布 | 檔案名 |
|---|---|---|---|
| 空橋（伸出） | 約 1×2 格長 | 256×192 | `jetbridge-rot{0-3}.png` |
| 空橋（縮回，可選） | 約 1×1 格長 | 192×160 | `jetbridge-short-rot{0-3}.png` |

空橋頭（接航站樓嗰端）要貼地台邊，另一端有圓形接門艙；高度 = 約 1 層樓（比大樓牆低），有輪子支柱。

### Prompt C
```
[共用風格段落]
Subject: a single telescopic airport passenger boarding bridge (jet bridge) on its own, no aircraft, no building.
A covered two-section corridor with a glass-windowed side, a rotunda at the terminal end (to be hidden by the
terminal wall) and a round docking cab at the free end with a canvas bellows. One wheeled support column near
the cab. Extended length about 2 tiles along the iso axis, height about one storey.
Camera rotated {0|90|180|270} degrees; design identical in all four views.
Canvas 256 x 192, bridge fully inside the canvas, base of the support column touching the bottom, transparent
everywhere else.
```

---

## D. 可選：再細嘅配套部件（有興趣先出）

全部都係同一個通用規格，每個 4 視角。

| 部件 | 格數 | 畫布 | 提示重點 |
|---|---|---|---|
| 機庫 | 3×2 | 320×300 | 弧形屋頂大型機庫，正面大閘門，側邊小辦公室 |
| 油庫 | 2×2 | 256×240 | 3 個圓柱油罐 + 管線 + 小控制室，白色或銀色 |
| 消防局（機場） | 2×2 | 256×240 | 紅色大門，兩部機場消防車停喺外面 |
| 雷達站 | 1×1 | 128×300 | 一個大型雷達天線，下面細機房 |
| 停機坪燈柱 | 1×1 | 128×300 | 高桿泛光燈 4 盞，細底座 |
| 停車場 | 3×3 | 384×260 | 平面停車場 + 少量車，畫線清楚，唔好太多細節 |

每件嘅 prompt 範本：
```
[共用風格段落]
Subject: <部件名> on a <C>x<R> tile diamond lot. <提示重點>. Proportions consistent with the reference terminal.
Camera rotated {0|90|180|270} degrees; design identical in all four views.
Canvas <W> x <H>, diamond footprint at the bottom, centred.
```

---

## E. 可選：模組化航站樓（SimCity 2000 式逐格拼）

如果想將航站樓都做成「逐格拼接」，需要出一套 1×1 嘅格子（各 4 視角）：

| 格子 | 用途 |
|---|---|
| `concourse-straight` | 直通道（兩邊玻璃牆，可以有空橋插槽） |
| `concourse-corner` | 轉角 |
| `concourse-end` | 盡頭（有圓形尾端） |
| `concourse-tee` | T 字 |
| `terminal-hall` | 大堂中央格（高一點，玻璃中庭） |

規格：每格 128×64 菱形，建築高約 1 格；**相鄰格嘅接口位置固定喺邊中間，高度同牆厚要完全一致**。呢套工作量大，建議先做 A/B/C，睇效果再決定。

---

## 驗收清單（出齊 4 張就自己睇一次）

- [ ] 4 張嘅菱形外框重疊，4 個角完全對齊
- [ ] 4 張係同一座建築，唔係 4 個唔同設計
- [ ] 光源／影子 4 張都係左上、右下
- [ ] 比例同 `terminal-original.png` 一致（窗、層高、空橋、車）
- [ ] 背景全透明，無殘留白邊或者棋盤格
- [ ] 停機坪混凝土色貼近 (132,122,114)
- [ ] 航站樓嘅空橋數量同表入面一致，位置平均，停機坪一邊鋪到地台邊

## 交付
放入 `Models/airPort/parts/<名稱>/`（例如 `Models/airPort/parts/terminalM/terminalM-rot0.png`…），之後話我知，我負責：
1. 接入遊戲（4 視角按旋轉換圖，同現有機場一樣）；
2. 逐個視角重新量度空橋泊位，校正飛機停泊位置同朝向；
3. 補夜間燈光（窗、塔頂燈、跑道邊燈）；
4. 加入工具列、造價、上限同航線經濟。

**唔好**幫我預先改代碼；你只需要出圖同放檔案。
