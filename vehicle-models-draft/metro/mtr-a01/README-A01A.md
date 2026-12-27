# 香城模擬器　A01-A 白頭地鐵　G02

一節附駕駛室的都城嘉慕動力車。設計以舊地鐵白頭車為參考，沿用香城原版 A01 頭卡的車身長度、門位、軸位和遊戲定位點。獨立建立模型，沒有更改原有 A、B、C 卡。

## 睇車

在支援 WebGL 2 的瀏覽器開啟 A01A_Viewer.html。模型和程式都已內嵌，可離線使用。手機檔案預覽器如無法執行 JavaScript，請改用完整瀏覽器。

- 「月台視角」會移到第二對客門並開啟左門。「開左門」和「開右門」可各自控制一側五對門。左右方向以司機面向行車方向為準。
- 「車廂」進入走廊，可見懸吊式球形扶手、橙色天花、不鏽鋼座椅及扶手柱。按「全車」回復外觀。
- 「轉向架」放大前轉向架和懸掛。模型可拖動旋轉、雙指或滾輪縮放、雙指或滑鼠右鍵平移。

## 模型與遊戲接駁

- A01A_G02.glb 為有材質的展示模型。A01A_G02.blend 包含同一套可編輯網格。共 55 組網格、29 種材質及 233,481 個三角形。適合近看、車庫展示和預渲染。大地圖可用 sprites 內八張日間透明 PNG。
- 名義車身長 23.08 m，最大板寬 3.20 m，車頂設備高 3.91 m，軌距參考值 1.432 m，地台高 1.10 m。此版本將 23.08 m 當作香城的車身長度，連車鈎的外框長為 24.115 m。輪緣最低點在軌頂以下 28 mm。拼車時以車鈎或既有遊戲定位點對齊，不宜用整個外框的中心高度對齊。
- 原點位於車身縱向中點正下方的軌面。Blender 使用 +X 向車頭、+Y 向左、+Z 向上。glTF 使用 +X 向車頭、+Y 向上、−Z 向左。單位為米。
- 二十扇客門的節點名稱由 Door_、L 或 R、1 至 5、F 或 B 組成，例子為 Door_L_2_F。從車頭順序編號。每扇門的 extras.travel_m 儲存帶方向的滑行距離。將關門時的本地 X 座標加上 travel_m 乘以開度（0 到 1），便可重現展示頁的動作。開合邏輯在展示頁內，GLB 沒有預錄動畫。
- sprites 資料夾採用原版 A01 方向、正交 2 比 1 投影、30° 仰角、20 m 一格、128 × 64 像素地磚、4 倍輸出。每格 496 × 352，定位點 (248, 223)，正常遊戲比例為四分一。Phaser 的 setOrigin 可用 (248/496, 223/352)。不含軌道、地板及落影。尚未在遊戲程式內實測。
- renders 是從最終 GLB 重新匯入 Blender 的棚拍。攝影棚地面、燈光及玻璃反射處理只用於渲染。inlet 是左門開啟的示例。QA 包含 glTF Validator、重新匯入的各部件範圍及車門、車軸、圖檔和內嵌模型檢查。

## 重建與修改

在 source 資料夾執行以下指令。Blender 版本為 4.3.2。已附字形輪廓，只有更換文字才需要 FontTools 及 Noto Sans CJK Bold。五面線稿與網格共用 profiles.py 的剖面表，修改 stations.json 可調整建模參數。單獨編輯 SVG 不會自動改變網格。

```sh
python profiles.py
blender -b -t 8 --python-exit-code 1 -P model.py
blender -b -t 8 --python-exit-code 1 -P studio.py -- 1820 9 front back
blender -b -t 8 --python-exit-code 1 -P studio.py -- 1460 10 interior inlet visor hub detail
blender -b -t 8 --python-exit-code 1 -P studio.py -- 1380 6 head tail door driver roof
bash sprites.sh
npm install three@0.170.0 esbuild gltf-validator
node work/bundle.cjs
node work/qa.cjs
python checks.py
```

PNG 輸出與檢查用 ImageMagick 7。展示圖另以 Open Image Denoise 1.4.3 的 RT 濾鏡降噪。需重現降噪步驟時，先編譯 work/filter.cpp 並將對應的 Linux 動態函式庫放入 work。分別執行 bash work/finish.sh front back 或 bash denoise-tiles.sh。濾鏡不影響模型。

## 取材與限制

香港鐵路網列出的 A 卡尺寸、軌距及車種分工是本次名義尺寸的參考。車體形狀按白頭車舊照重建，並保留香城舊 A01 的門心與轉向架位置。頭燈、玻璃、車鈎、座椅、車頂散熱組、轉向架及底盤設備皆屬外觀近似。車頭「觀塘 / KWUN TONG」及「001」是示範組合，A01 是香城資產代號。模型未對應特定車號、某年某班車或原廠零件圖。此套只有 A 卡，沒有受電弓、B 卡或 C 卡。

- 香港鐵路網，地鐵列車（1979–2001）　https://www.hkrail.net/hk/RollingStockMTR/MTR_URL_MetroCam/
- MTR Metro Cammell EMU (DC)，車門配置與地板高度　https://en.wikipedia.org/wiki/MTR_Metro_Cammell_EMU_(DC)
- 香城原有 A01 資產及建模參數，作方向、門位、軸位及畫布參考。
- 展示頁使用 Three.js 及 fflate，授權文字已內嵌。車身文字以 Noto Sans CJK 字形輪廓建立。

