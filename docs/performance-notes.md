# 幀率與順暢度筆記（2026-09-20）

量度環境：旺角（34.7 萬人口、2 439 格路、1 868 座建築 sprite），Intel Iris Plus 655、macOS、1440×872 canvas（dpr 1）、staged 貼圖。用 `scripts/drive-electron.js` 讀 `getVisualRoutePerformanceSnapshot` 同自己包住每幀函數計時。

## 結果

| 場景 | 之前 | 之後 |
|---|---|---|
| 日間 zoom 1，1× | 12–14 fps，幀 75–80 ms | **45 fps**，幀 23 ms |
| 夜晚 zoom 1，1× | 13–15 fps | **44 fps** |
| 夜晚 zoom 2 | 19 fps | 56 fps |
| 全城 zoom 0.4 | — | 36 fps |
| 2× 速度 | — | 58 fps |
| update（JS）每幀 | 9–15 ms，峰 200–540 ms | 2–4 ms，峰 ~115 ms |

## 四個發現（由大到細）

1. **ANGLE-over-Metal 嘅 `bufferSubData` stall（最大）。** Phaser 3.60 每個 render batch 用 `gl.bufferSubData` 寫入同一個 vertex buffer；Mac 上 Chromium 經 ANGLE→Metal，寫入一個 GPU 仍在讀嘅 buffer 會令 GPU process 等上一個 draw 完成——旺角每幀約 150 次上傳、每次 ~0.35 ms，JS 其實閒置。實驗：隱藏所有 sprite → 60 fps；只顯示 304 支路燈（總填充 0.7 MP）都要 24 ms；MSAA 關／geometry mask 清走都無分別；只要把該次上傳改成 `gl.bufferData`（driver 自己 stream 新分配）即 14 → 59 fps。修正：`main.js installVertexUploadShim` 喺 `create()` 安裝，只改寫「ARRAY_BUFFER、offset 0、typed-array view」呢一種呼叫（Phaser 3.60 只有 WebGLPipeline.flush 同 GameObjects.Shader 兩處，同一形狀）。
2. **`syncBuildingNightTextures` 每 100 ms 全城重算**（每幀平均 5.8 ms、峰 35 ms）：1× 速度下遊戲分鐘每 ~80 ms 跳一次，state key 幾乎每 tick 都變。修正：`getBuildingNightVariantWindow` 回傳「而家嘅 variant ＋ 下次改變嘅分鐘」，每座建築記住直到嗰刻先重算（新一晚 session 作廢）。
3. **巴士公司每小時嘅乘客累積同每次到站**都對每個站掃全部建築（`Object.entries(buildingData)`）：旺角每 ~5 秒一次 530 ms 卡頓。修正：建築按 5 格網格 bucket 一次、每站答案 memo，2 秒有效。另外每幀嘅維修步驟改用 1 秒快取嘅車廠 id。
4. **每 7.5 日一次嘅模擬 pulse 一次過跑 273 ms**（growth 153、transport 39、traffic 27、health 19）。修正：`simulation.js` 把 pulse 拆成 steps，`scheduleCitySimulationPulse` 排隊、`pumpCitySimulationPulse` 喺每幀用 6 ms 預算逐步跑（一步做完先計預算，完成後先 `city.tick++`、發 citypulse、更新 HUD）；zone growth 再拆成 `growth.tiles.n/12` 每 400 格一段；存檔前 `flushCitySimulationPulses()` 清空。`runLegacyCitySimulationPulse` 保留同步版俾測試同工具。

順帶：`updateBuildingLights` 嘅全城掃描改 4 次／秒（beacon 閃爍照每幀），交通燈燈柱換貼圖只掃視窗內。

## 2026-09-28：全城 display list 每幀重排

量度：太子（37 萬人口、10,600 個 display list 物件：建築 2,067、路燈 1,839、欄杆 1,674、路邊設施 1,653、樹 1,058、交通燈 754），同一部機（量度時 load average 20–70，FortiClient／openclaw-node 等食 CPU，fps 絕對值偏低，要睇相對）。

- **發現**：`addToRenderLayer`／`sortRenderLayer` 係空函數，全部物件喺 scene 同一個 display list。Phaser 3.60 嘅 depth setter 每次（連設返同一數值）都 `queueDepthSort()`，下一幀用 merge sort（`StableSort`）排晒成個清單。車、車頭／尾燈每幀改 depth，所以每幀全排：zoom 1 平均 5.5 ms、最長 127 ms，多過 Phaser render 本身（4.9 ms）。
- **試過 insertion sort**：只降到 3.3 ms。原因：每次都要讀晒 10,500 個物件嘅 `_depth`，十幾種 class 混埋係 megamorphic load，掃一次成本已經好高。
- **修正**（`main.js installAdaptiveDepthSort`，`create()` 安裝）：包住 display list 內每個 class 嘅 depth setter（同一數值唔再觸發重排，改咗就記低）同 `add`。排序時只處理記低咗嘅物件：≤24 個用原生 `indexOf` 搵出、抽走，再二分搜尋插返；≤256 個用一次過抽出；其他情況用 insertion sort，太亂先交返 Phaser merge sort。
- **結果**：每次排序平均 0.32 ms（中位數 0.1 ms，通常每幀只有 1 個物件郁）；zoom 0.5 時完全唔使排。CPU profile：`StableSort` 6% → 消失，idle 9.6% → 43.6%。fps（受負載影響，只供參考）：日間 zoom 1 24.7 → 47.2、zoom 0.5 24.1 → 46.9，超過 50 ms 嘅幀 43 → 0。每秒檢查清單排序：全部正確。

## 2026-09-28：夜晚重新上色、遠景燈柱、細道具 atlas

1. **夜晚卡頓嘅真正元兇係重新上色，唔係貼圖上傳。** 逐幀計時：`applyNightObjectTint` 最長 128 ms——夜色每變 1%（黃昏、清晨、入深夜共百幾次）就對全城約 10,000 個樹／欄杆／路邊設施／建築 `setTint`。修正：只即時處理畫面見到嘅（zoom 1 約 1,800 個），其餘標記 `__nightTintDirty`，由 `cullSpriteMapEntries` 喺佢入返畫面時 `applyDeferredNightTint` 補色。結果：最長 128 → 8.8 ms，`updateDynamicLighting` 最長 131 → 10.5 ms（黃昏 27 ms），夜晚 >50 ms 幀 13 → 4。移鏡頭後畫面見到嘅物件冇一個未補色。
   夜景貼圖本身已經逐張載入（`requestBuildingNightTexture` 一次一張），單次上傳（含 mipmap）喺高負載下最長約 50 ms；預載只會提早同一批上傳，冇做。
2. **遠景日間隱藏燈柱**（`ROAD_POLE_MIN_ZOOM` 0.7）：路燈同交通燈柱喺 zoom 0.7 以下、日間隱藏；天黑（`scene.streetLampsLit`）或者開住佢哋嘅校正工具就保留；開關燈嗰刻清 `terrainViewportCacheKey` 即時重新 cull。zoom 0.5 日間畫面物件 4,711 → 3,837。
3. **細道具 atlas**（`packStreetPropTextures`，`create()` 入面、放任何道具之前）：先量——隱藏細道具後 draw call zoom 1.5 62 → 29、zoom 1 57 → 38，即佔三至五成（Phaser 16 個 texture unit 用完就斷 batch）。載入後將 58 張細道具貼圖（路邊設施、欄杆、路燈、交通燈、天橋護欄、巴士站，約 380 萬像素）shelf-pack 入一張 2048×4096 canvas（每格留 4 px 透明邊防 mipmap 滲色），每個 key 重建成共用同一個 TextureSource 嘅 frame——key 唔變，代碼照舊 `setTexture(key)`；讀尺寸改用 base frame（`texture.get()`），校正工具 alpha mask 只剪 frame 嗰格。驗證：54 張逐像素同原檔比較，差異 0。draw call：zoom 1.5 62 → 29、zoom 1 57 → 42（連 LOD 後 32）、zoom 0.8 62 → 40。**呢啲 key 之後唔可以 `textures.remove`**（會連 atlas 一齊 destroy）。

太子，由今日最初到三項加上排序修正之後（量度時負載由 load average ~70 跌到 ~20，fps 只供參考；draw call 同物件數唔受影響）：

| 場景 | fps 前 → 後 | >50 ms 幀 | draw call |
|---|---|---|---|
| 日間 zoom 1 | 24.7 → 55.7 | 43 → 1 | 91 → 32 |
| 夜晚 zoom 1 | 43.3 → 57.3 | 19 → 0 | 108 → 103 |
| 日間 zoom 0.5 | 24.1 → 43.0 | 26 → 2 | 210 → 66 |
| 大雨 zoom 0.8 | 50.5 → 59.4 | 14 → 1 | 121 → 108 |
| 2× 速度 | 46.3 → 59.8 | 16 → 0 | 139 → 127 |

## 2026-10-09：拉遠（zoom 1 → 0.4）一下一下咁卡

量度：太子 autosave（display list 12,000 → 15,500），量度時 load average 30–57（VS Code、openclaw-node、contactsd 食 CPU），fps 只供參考。

- **停定喺 0.4 其實冇事**：約 50–55 fps，逐類隱藏（避風塘物件、船、車、樹、地形）都只係喺噪音範圍內郁，所以「1x 以下暫停某啲 render」幫唔到手。
- **卡嘅係拉遠嗰下**：每撳一下 zoom 就有一幀 500–1,100 ms（第一次拉遠 5 秒）。LoAF（`long-animation-frame`）指去 Phaser 嘅 rAF，CDP profiler：7.8 秒入面 `adaptiveDepthSort` 佔 4.85 秒。
- **原因**：每下拉遠有 ~2,000 塊地形 tile 由 culling 加返入 display list 尾。超過 256 個 moved 物件就跌落 insertion sort；tile 逐行加，亂序鄰居（每行一個）未夠 128 個，所以真係行 insertion sort——每塊低 depth 嘅 tile 要逐格移過 ~10,000 個道路／建築，約 2,000 萬次搬動。另外 Phaser `addToDisplayList`／`removeFromDisplayList` 每個物件掃成個清單一至兩次（`exists` + `add`，移除仲要 `splice`），一下 zoom 30–60 ms。
- **修正**：
  1. `reinsertMovedByDepth`（`render-performance.js`）：多過 24 個 moved 物件就抽出、排好、由後面一次 merge 返入去（O(n + m log m)），取消 256 嘅上限。`sortNearlySortedByDepth` 加移動上限（每物件 2 步），超過就交 Phaser merge sort（insertion sort 唔會改相同 depth 嘅次序，所以結果一樣）。
  2. `setTerrainSpritesViewportActive`（`viewport-culling.js`）：成批地形 tile 一次 push／一次過濾出清單，照做 Phaser 嘅記帳（`displayList`、兩個 `addedtoscene`／`removedfromscene` 事件、`queueDepthSort`、adaptive sort 嘅 moved set）。
- **結果**：拉遠時 `adaptiveDepthSort` 4,853 → 95 ms，最慢一幀 500–1,100 ms（第一次 5 秒）→ 115–175 ms（負載 40–50 之下）。剩低主要係 Phaser 自己 render ~15,000 個物件。

## 2026-11-01：小食墟、夜景圖查找、避風塘船、節慶貼圖

量度：太子（46 萬人口、display list 14,860），8 月（盂蘭當月），夜晚 22:00、黃昏 17:20 快速、拉遠拉近同平移各十幾秒，CPU profile 用 `Profiler`（取樣 1 ms）。電腦啱重開、iCloud 同步緊（load average 7–10），所以同一時段先跑舊 code（`git stash`）再跑新 code 對比。

| 場景 | 舊 → 新 fps | >100 ms 幀 | 可見物件 |
|---|---|---|---|
| 夜晚 zoom 1 | 29.6 → 52.5 | 10 → 1 | 5,078 → 2,852 |
| 黃昏（快速） | 33.3 → 55.5 | 9 → 0 | 4,762 → 2,692 |
| 拉遠拉近、平移 | 33.7 → 52.6 | 13 → 4 | 4,827 → 2,232 |

1. **平日小食墟（`street-food-sprites.js`、`street-food-market.js`）佔一幀 14–16%。**
   - 每 400 ms 每個場地由頭排一次（量邊、攤位、枱、通道點，逐點對逐點），再逐個 sprite 重新定位。1× 時遊戲一分鐘約 80 ms，所以 10／20 分鐘嘅人流窗口每一秒左右就換一次，結果幾乎每次都要重做。
   - 修正：
     - 場地嘅地面規劃（設施、邊、攤位位、枱位、通道點）同時間無關，按場地 tile 快取（`getStreetFoodVenuePlan`），每個窗口只重新揀人。
     - layout 按（階段、天氣、窗口）快取。layout、燈、旋轉都冇變嘅場地就唔再畫；黃昏只係夜色變就淨係重新上色。
     - 同一張圖同一位置嘅 sprite 唔再計 texture mapping。
     - 場地清單每 2 秒先掃一次 `buildingData`。
   - **小食墟同年宵行花市嘅 sprite 之前冇做 viewport culling**：太子九個場地約 3,000 個 sprite 每幀都畫。而家同節慶 sprite 一樣交畀 `viewport-culling.js` cull。
   - 離開嘅人唔再 destroy（每次 destroy／add 都要喺 15,000 個物件嘅 display list 度 splice），改為收埋重用（`releaseStreetFoodSprite`，最多 400 個）。
2. **`getBuildingNightSlug`：冇夜景圖嘅建築永遠唔會被 `syncBuildingNightTextures` 記住**，每個顯示分鐘都經 fixed-model 表（`getAllSpecialBuildingModels` 每次砌新 array）再查一次。修正：結果記喺 sprite 上，查找來源變咗先重新查。
3. **避風塘船**：全城每隻船每幀都揀貼圖、計漁火、起伏、上色、排 depth，連畫面外嗰啲都計。修正：畫面（加建築 culling 同樣嘅邊距）外而且已經有 sprite 嘅船，只收埋同通知船尾浪花，其他唔計。另外 `getTyphoonShelterFacingOverrides` 每幀每隻船都砌一次，改為按 placement revision 快取，校正工具改方向或者加 part 會清快取。
4. **節慶貼圖反覆上傳**：節慶擺設（例如盂蘭跟鏡頭嘅街頭燒衣組）一變，用唔著嘅貼圖即刻 unload，過一陣又要重新上傳 GPU（`texImage2D` 佔一幀約 6%）。修正：節慶仲喺度嘅時候保留佢載入過嘅貼圖，節慶完咗先清。

仍然見到：夜景建築圖逐張首次上傳（`texImage2D`）、拉遠拉近時 `adaptiveDepthSort`（約 5%）、模擬 pulse 步驟（約 3.5%）。

## 2026-11-28：手機用 GPU 壓縮建築圖（ASTC 6x6）

Norton：「可以點樣再減 texture」。v6.2.1 之後手機日間底數約 280 MB（地標同公共建築 133、住宅商業 90），因為一張圖上咗 GPU 就係每像素 4 byte，WebP 幾細都冇用。

- **建置**（`scripts/compressed-textures.js`，`npm run build:web` 自動做）：住宅、商業、工業、地標、公共建築、公園、發電廠等嘅日間圖，加手機用嘅兩款夜景圖（`__night`、`__nightdeep`，加聖誕），共 530 張，每張：
  - premultiply alpha（Phaser 畫圖係 premultiplied；壓縮數據上傳時唔會幫你乘），
  - 自己做齊 mip chain 到 1x1（WebGL 1 唔可以幫壓縮 texture 生 mipmap，唔齊就唔可以 mipmap filter），
  - ASTC 6x6（每像素 3.56 bit，RGBA 嘅九分之一），用 ARM 嘅 `astcenc` 5.7.1（固定版本，SHA-256 核對，自動下載去 `.data/tools`），
  - 加一個四分一大小嘅 alpha mask（KTX key/value `HSAlphaMask`，每格取最實嘅像素），
  - 包成 KTX 1 再 gzip（`.ktxz`；Cloudflare 唔會壓未知類型）。按來源 hash 快取喺 `.data/astc-cache`（CI 用 `actions/cache`）。第一次約 2–3 分鐘（8 核）。
- **遊戲**（`gpu-texture-compression.js`）：網頁版、`low` 記憶體 profile（手機）、瀏覽器有 `WEBGL_compressed_texture_astc` 同 `DecompressionStream`，`load.image` 就改載壓縮版；其他情況（電腦、Electron、冇 ASTC、載入失敗）照舊載 WebP。`?gpuTextures=off|on` 或 localStorage `heungShing.gpuTextures` 可以強制。
  - Phaser 3.60 每個 loader 喺建立時由 `FileTypesManager` 攞 file type，所以要喺嗰度換 `image`，唔可以改 `LoaderPlugin.prototype`。
  - `addCompressedTexture` 嘅 data 一定要有 `format`（`renderer.getCompressedTextureName`），冇嘅話 Phaser 會靜靜雞整一張空白 texture。
  - Phaser 一律將壓縮 texture 設做 `LINEAR`；mip chain 齊就自己改返 `LINEAR_MIPMAP_LINEAR`。上傳後放低 mip 數據（3.60 唔會喺 context lost 後重建 texture）。
  - 壓縮 texture 冇像素可讀：`source.image` 換成只有尺寸嘅替身（`getSourceImage().width/height` 照用），`getPixelAlpha` 改讀 alpha mask（點擊建築、盂蘭燒衣位）。夜景圖唔再縮半（已經係九分之一）。
- **結果**（`npm run test:memory`，太子 + 46 格懸索橋，手機模擬）：峰值 **483 → 280 MB**（texture 403 → 199：zone 91 → 10、地標等 133 → 64、夜景 64 → 22）。同一批圖手機下載量 136 MB（WebP）→ 43.5 MB。遊戲畫面肉眼睇唔出分別，夜景反而清晰咗；點擊判定同原圖 98.75% 一致（只差邊緣）。
- 唔壓縮嘅：橋、地鐵、電車、輕鐵、避風塘、節慶、小食墟——呢啲圖遊戲會讀像素再畫第二樣嘢。馬路（28 MB）同街道 atlas（21 MB）未做。

## 2026-12-13：iPad 好卡（v6.4.11）

Norton：「今日iPad玩好卡」。量度：headless Chrome（`channel: chrome`）、1366×1024、dpr 1，CDP `Profiler` 每 200 µs 取樣 12–20 秒，計每個函數每秒用幾多 ms（scratchpad 嘅 `profile.js`／`callers.js`，用 `git worktree` 跑舊版做對照）。兩個場景：太子（1,935 座建築、display list 約 1 萬）同一個 96×96 交通城（8 條地面地鐵綫、8 個出區口、電車同輕鐵各一條，運輸模式開住）。headless 嘅 rAF 間隔唔準，睇主線程時間就得。

- **出區 icon（v6.4.8 起，v6.4.10 加重）**：運輸模式每 250 ms 為每個出區口計 `getMetroExitPlan`。v6.4.10 開始每條綫兩頭都搵路，已出區嘅綫都搵（「搬」），每次搵路 `surfaceOffMapBits` 又複製成個路軌 object（5,700 格網絡一次 2.6 ms）。交通城每秒 **148 ms**。修正：`listMetroOnlyExitSignSites` 按網絡 revision、草稿、綫、目的地、語言 cache；`findSurfacePathOffMap` 用 `Object.create(bits)` 疊加區外一段，唔再複製；`findSurfacePath` 唔再 `queue.shift()`。一次搵路 2.83 → 0.26 ms，icon 每秒 148 → 約 0。
- **路面交通 `collectVisibleTrafficRoads`**：每 250 ms 將畫面內每格路嘅路面同相鄰重新計，每格被鄰格問多幾次（regex、字串 key、`Object.fromEntries`、`getRoadCarriagewayBand`）。太子每秒 149 ms，係遊戲 JS 一半以上。修正：先睇車流（冇車流嘅格即刻跳過）；一次掃描內每格只計一次（`createTrafficRoadMemo`）；每格「可以起步嘅路同相鄰」跨刷新 cache，`markTrafficNetworkDirty`、路格數、橋數變就清，最多留 2 秒（地形改動冇 hook）。交通每秒 190 → 55 ms。
- **`reinsertMovedByDepth`**：超過 24 個物件改 depth（街上多車、車燈）就由後面 merge，逐個讀 1 萬個物件嘅 `_depth`（megamorphic），每格幀 1.6 ms。改做：128 個以下用原生 `indexOf` 搵位、一次過壓實；放返去用二分搜尋搵位，再由後面一次過搬 reference。25–100 個嗰組由 1.57 → 0.23 ms。同舊版隨機比對 3,000 次次序一樣。
- **地鐵列車**：每卡車每格幀 `getPropTextureAnchor`／`getModelTexturePixelMapping`（`normalizeModelLogicalPath` 字串處理加 manifest 查表）兩三次。按貼圖同尺寸 cache。`updateMetroSurfaceTrains` 144 → 90 ms/s。
- **電線**（同版）：玩家喺馬路都鋪電線，電塔企唔到，啲電線經成個路網駁去每座電塔（297 座、8,763 段、每段幾十件 sprite）。而家一段電線最多跨 12 格、一個分岔；起咗樓嘅地方電線自動拆（power-lines.js `planPowerLineTidy`）。
- **結果**：太子 `updateGameFrame` 260 → 138 ms/s；交通城 321 → 152 ms/s。
- 未做：運輸模式每格幀重畫地鐵綫（`updateMetroOverlay`，約 19 ms/s，Phaser 每格幀照樣重新處理 graphics，慳唔到幾多）；Phaser 畫 1 萬個物件本身約 240 ms/s。

## 仍然會見到嘅卡頓（下一步）

- 夜晚 draw call 仍然 100–210：每款建築嘅夜景圖係獨立貼圖（四個 variant），拉遠時斷 batch 最多。可以考慮按區域或者按 variant 打包。
- 夜景圖單次上傳 GPU（含 mipmap）最長約 50 ms。
- 模擬 pulse 個別步驟仍然會超出 6 ms 預算（量到 43–157 ms）。

- `sim.growth.qualityContext` 一步 30–110 ms（land value map 等全圖計算）——可以快取或再拆。
- `sim.transport`（`updateTransportSimulation`）20–60 ms 一步。
- render 峰 90–140 ms：新建築／車輛貼圖首次上傳 GPU（lazy load）。可以預熱或分批上傳。
- 每日 `updateHUD` 5–7 ms。

## 量度方法

- `scripts/drive-electron.js`：`DRIVE_USER_DATA` 獨立 profile、`bringToFront()`（被遮住時 Phaser 暫停 loop）、`snapshot()`（分段傳，DevTools 回覆 >4 MB 會斷線）、`cdp()`。Driver 會設 `ELECTRON_NO_BACKGROUND_THROTTLING=1`。
- 長時間 await 嘅 promise 會被 DevTools 回收（"Promise was collected"）：結果放喺 `window` 再 poll。
- 隔離 GPU 成本：逐類 sprite `setVisible(false)`（camera 唔郁 culling 唔會還原）、包住 `gl.drawArrays`／`bufferSubData` 數次數。

## The sea (sea-water.js)

檢視 › 海面 has three levels. **Full** (computers' default) is worked out in the sprite pipeline's own fragment shader: water tiles carry `tintFill` 3 or 4 where Phaser knows 0-2, so they stay in the terrain's batches (no extra draw calls, no textures, no work per tile; three uniforms a camera a frame; the glitter of a clear evening is worked out only from an hour and a half before sunset to a quarter of an hour after). Its cost is the GPU's, by the water pixels on screen. **Simple** (phones' default) is the eight baked pictures, about 3 MB, only the current sea state's kept. **Still** is neither. A computer that was given full and stays under 24 fps for ten seconds with the sea over a third of its view is moved to simple, once, and told so. Boats bob by `getTyphoonShelterBob` in full and simple alike, and a little (a light sea's swell) in still.
