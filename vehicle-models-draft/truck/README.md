# Isuzu NPR 5.5 噸貨車（闊頭）

真車比例，單位米。`python build_truck.py --livery basic|logistic|fish|gas`（灰模 `greySteel|greyAlu|greyFish|greyGas`）；成套出圖連遊戲圖：`../cars_make_all.sh <python> truckBasic truckLogistic truckFish truckGas`（灰模 `greyFish greySteel greyAlu greyGas`）。

| 塗裝 | 斗 | 遊戲 | 車牌 |
|---|---|---|---|
| `basic` | 藍色鋼密斗連尾板，車頭淺啲藍 | `truck_basic` | KU 4387（舊圖） |
| `logistic` | 藍色鋁框密斗，白帶紅字「香城運輸有限公司」，白車頭，跟舊圖 | `truck_logistic` | MB 2076 |
| `fish` | 成架藍色，湖水藍魚缸，銀頂，跟相 | `truck_fish` | LN 5318 |
| `gas` | 白車頭、淺藍通風斗，「不准吸煙」「高度易燃物品」牌，跟模型車相 | `truck_gas` | TM 8038 |

| | mm | 來源 |
|---|---|---|
| 全長 | 5,985 | [Isuzu 香港 NPR75](https://www.isuzu.com.hk/uploads/series/1/product/3/e16d61a0-660f-4d88-af39-4462807270bc.pdf)（只喺搜尋結果見到，網站喺度開唔到） |
| 軸距 | 3,365 | 同上 |
| 車頭闊 / 高 | 2,040 / 2,265 | [Isuzu UK N75.190](https://www.isuzutruck.co.uk/products/n75-190/) |
| 前懸 | 1,110 | 同上 |
| 輪距 前 / 後 | 1,680 / 1,650 | 同上 |
| 輪胎 | 215/75 R17.5 | Isuzu UK N75.150(E) |
| 斗闊 | 約 2,180 | 由相解出 |
| 全高 | 約 3,000 | 由相解出 |

- 模型闊過官方車身闊 2,115，因為斗係改裝嘅；`FRONT + REAR` 6,010 係車頭到尾板，魚車尾仲有塊木踏板。
- 車頭同魚車斗：同一架車四個角度嘅相一齊解鏡頭，用軸距 3,365 定比例，再將模型線條疊返上相對。大部分轉角誤差 1–3 像素，即約 1–2 cm；保險槓外角同導流罩肩位約 5 cm。
- 鋼密斗連尾板、鋁框密斗：各得一兩張相，斗嘅闊、高、長跟魚車斗，門、尾板、鋁框照相畫。尾板廠名冇寫。
- 石油氣車斗：跟一張模型車相，尺寸係估計；張相冇導流罩，所以冇裝。
- 估計：車斗底、底盤細件、車廂內部、鋁斗嘅後門。
- 參考相唔放入 repo。
