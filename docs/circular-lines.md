# 循環線 / 環狀綫

Norton 2026-12-15：「香城既巴士同其他交通工具可否加個 option 設定為循環線？ie 佢地勾選了「循環線」就會由最後一個車站 find path 返第一個車站。地鐵輕鐵也可以係「環狀線」」

## 點用

| 交通 | 喺邊度剔 | 叫法 |
|---|---|---|
| 巴士 | 路線編輯（新增或者改路線）嘅「循環線」剔選格，儲存路線先生效 | 循環線 |
| 電車 | 路線卡「⟳ 循環綫」 | 循環綫 |
| 輕鐵 | 路線卡「⟳ 環狀綫」 | 環狀綫 |
| 地鐵（地底、地面、高架、地底路軌） | 路線卡「⟳ 環狀綫」 | 環狀綫 |

渡輪冇呢個選項：一條航線得兩個碼頭來回。

## 規則

- 剔咗之後，條綫由尾站行返頭站，一路單向兜圈，喺總站唔再掉頭。
- 最少要三個站。剔咗但係只剩兩個站（例如拆咗一個站），就照舊兩頭行；加返站之後會自動變返循環。
- 有區外站嘅綫做唔到循環線，因為佢嘅尾站喺區外：
  - 巴士：路線有區外站就剔唔到（錯誤 `circularOffMap`）。
  - 電車、輕鐵、地鐵：開咗出區嘅綫，個剔選格係灰色。
  - 循環線唔可以再開出區外：出區口個 icon 唔會揀佢，畫緊佢嘅時候撳地圖邊會叫你先剔走。
- 路要兜得返轉頭：
  - 巴士：尾站要有可行車嘅路返頭站（錯誤 `circularNoPath`）。單程路都計埋，所以兜嘅方向要啱。
  - 電車、輕鐵、地面地鐵：路軌要由尾站兜返入頭站，而且要由開出嗰邊嘅對面入返站，即係順住方向返到嚟。如果要掉頭先返到頭站，就唔算循環。
    - 剔嘅時候檢查一次：唔得就唔剔，並會彈提示。
    - 之後路軌拆斷咗，條綫就停駛，路線卡寫「路軌冇由尾站兜返頭站」。
  - 地底地鐵：剔嘅時候掘尾站去頭站嗰段隧道，按平時隧道價收錢。記錄喺 `line.loopTunnel`，所以剔走再剔唔使再俾錢。
    - 「延長」一條環狀綫：新站加喺尾。
    - 隧道錢係新嗰段，加埋新站返頭站嗰段，減返舊嗰段返頭站嘅隧道。
- 乘客：
  - 循環線只係一個方向，所以排隊嘅人全部上車。
  - 落車攤喺前面半個圈，即係平均坐半個圈。
  - 巴士照舊按每個站嘅吸引力落車，車費上限係成個圈嘅長度。

## 程式

- 巴士（`transport-expansion.js`）：
  - 路線 `route.circular`。
  - `isTransportRouteCircular`：要三個站或以上，而且冇區外站。
  - 計路嘅車站次序係 `[...stopIds, stopIds[0]]`（`getTransportRoutePlannedStopIds`）。
  - `roundTripPath` 係一個圈，最後嗰格頭站唔重複。
  - `getTransportRouteCycleStops` 每個站經一次。
- 電車、輕鐵（`tram-lines.js`）：
  - `buildTramLineRoute(geo, stops, { circular: true })` 交畀 `buildTramCircularRoute`。
  - 兩個方向都試，最後一段要順住開出嘅方向返到頭站。
  - 冇 `folds`、冇 `crossovers`，`calls` 全部 `leaving: 1`。
  - 上落車：`streetRailCallShares`。
  - 開關：`setTramLineCircular` 同 `setLightRailLineCircular`。
- 地鐵（`metro.js`、`metro-surface-lines.js`）：
  - `metroLineSchedule(points, { circular, at, loopLength })` 最後一段係 n-1→0。
  - `surfaceLineGeometry(..., { circular: true })` 逐站順住方向搵路（`findSurfacePath` 嘅 `startExit`），最後要由開出嗰邊嘅對面返入頭站。成條綫冇尾段延伸，喺頭站閉合。
  - 列車位置經 `surfaceWrap` 兜圈。
  - `surfaceSegmentKeys` 跨過接口時拆開兩段。
  - 環狀綫冇總站剪式渡綫。
  - 開關：`setMetroLineCircular`。
- 介面：
  - `transport-ui.js` 嘅 `renderTransitCircularToggle` 同 `handleTransitCircularChange`。
  - 巴士編輯器嘅 `data-transport-field="circular"`。
- 測試：
  - `test/circular-lines.test.js`。
  - `scripts/smoke-circular-lines.js`：三條綫各兜一個街區，喺路線卡剔，睇住佢哋兜圈；截圖喺 `test-results/circular-lines/`。
