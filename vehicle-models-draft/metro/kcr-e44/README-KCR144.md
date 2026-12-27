# 香城模擬器 ｜ 九廣鐵路「黃頭」E44 · 144

Y01　普通等駕駛拖卡　•　1982 至 1999 年第一代電氣化列車

## 睇車

用支援 WebGL 2 的瀏覽器打開 KCR144_Viewer.html。頁面已內嵌完整模型，離線也可轉動。若手機檔案預覽器沒有執行 JavaScript，可改用完整瀏覽器開啟。

- 「轉牌」會移到車頭，依次顯示九龍、羅湖、沙田、大埔墟，再回到九龍。28 是固定的示範車序。
- 「月台視角」移至第二對車門並開左門。「開左門」和「開右門」分別控制兩側各三對門。左右以面向行車方向為準。
- 「車廂」可近看橙色座椅、椅背拉手、窗框、天花燈槽及球形扶手。用「轉向架」查看車輪、懸掛和電池箱。
- 拖動模型旋轉，滾輪或雙指縮放，滑鼠右鍵或雙指平移，按「全車」重設。

## 車型和復原範圍

這次選用 E44 編組中的 144 號普通等駕駛拖卡，保留原裝黃車頭、黑色貫通門、頭燈旁電纜、踏板、銀色車身和紅色階梯形腰線。144 設有電池設備，受電弓在同編組的 244 號動力車。本包僅製作 144，沒有 244 及 444。

港鐵展覽資料記錄了黃頭車的使用年期、鋁製車殼、三對門、球形扶手及橙色座椅。香港鐵路網列出駕駛拖卡尺寸、編組、軌距及普通等每卡 84 至 88 個座位的範圍。模型按車廂相片採用以三加二為主的橫排座椅，共 88 座。兩端靠近隔牆的兩排各減一個座位。這是本次的座位佈局，未核對 144 號原廠座位圖。

| 模型設定 | 數值 |
| --- | --- |
| 車身基準長度 | 23.770 m |
| 車身名義寬度 | 3.100 m |
| 屋頂弧面最高點 | 3.750 m |
| 包括車頂設備的模型高度，自軌頂起計 | 4.050 m |
| 軌距參考值 | 1.435 m |
| 地台高度 | 1.067 m |
| 車門中心距車頭 | 4.480、12.080、19.680 m |
| 轉向架中心距車頭 | 3.870、19.900 m |
| 四條車軸中心距車頭 | 2.620、5.120、18.650、21.150 m |

車頭曲線、風擋、接駁端、底盤與冷氣設備屬目視復原。參考資料的高度採用不同量度範圍。本模型用約 3.75 米作車殼高度，另按照片估算無受電弓頭卡的車頂設備。整個 GLB 連車鈎和細部的外框為 24.537 × 3.146 × 4.078 米，輪緣最低點在軌頂以下 28 毫米。名義長度和外框不能混用。目的地、車序和籠內裝飾為示範組合，沒有指定實際班次或日期。

## 模型和遊戲

- KCR144_Y01.blend 和 KCR144_Y01.glb 使用同一組網格，含 61 個網格物件、35 種材質和 319,605 個三角形。適合車庫預覽和近距離展示。
- 原點位於車身縱向中點下方的軌面。Blender 採用 +X 向車頭、+Y 向左、+Z 向上。GLB 採用 +X 向車頭、+Y 向上、−Z 向左，單位為米。
- 十二扇門均有獨立節點，例如 Door_L_2_F 代表左側第二對門的前葉。把初始本地 X 座標加上 extras.travel_m 乘以開度（0 至 1）。每扇移動 0.705 米，六對開啟後兩葉之間均為 1.406 米，閉合時膠條重疊 4 毫米。
- Blind_0 至 Blind_3 分別是四個雙語目的地。預設九龍，其餘文字藏在牌箱後。互動版只顯示所選節點，將其本地 X 設為 0.033 乘以編號。車門、轉牌和自轉由網頁控制，GLB 沒有預錄動畫。
- 地圖使用 sprites 內八幅日間透明 PNG。沿用香城 A01 的 30 度正交投影、20 米一格、128 × 64 地磚和 4 倍輸出。每張為 496 × 352 像素，軌面錨點為 (248, 223)，原定縮放為 0.25。圖中沒有地面、路軌及落影。只驗證圖檔、方向和定位，尚未在遊戲內試行。
- renders 收錄從 GLB 重新匯入後拍攝的十二張視圖，以及八方向接觸表。攝影棚地面、燈光、玻璃反射及降噪處理只用於出圖。網頁的即時光影會略有差別。
- KCR144_Lines.svg 是五個外觀視圖及座位圖。線稿和模型共用 profiles.py 產生的 stations.json。可編輯參數表後重建，直接修改 SVG 不會改動 3D 網格。
- QA 收錄 glTF Validator 報告、各部件外框、門行程和錨點畫布檢查。

## 重建

在 source 目錄中操作。使用 Blender 4.3.2、Python 3、Node.js 和 ImageMagick 7。已備齊 lettering.json 的字形三角面，只在更改文字時才需要 FontTools、Shapely 2.1 或以上和 Noto Sans CJK Bold。

```sh
python profiles.py
blender -b -t 8 --python-exit-code 1 -P model.py
blender -b -t 8 --python-exit-code 1 -P studio.py -- 0 5 front visor interior back head tail door driver roof hub detail inlet
bash sprites.sh
npm install three@0.170.0 esbuild gltf-validator
node work/bundle.cjs
node work/qa.cjs
python checks.py
```

若需重現預覽圖的降噪效果，可使用 Intel Open Image Denoise 1.4.3 的 RT 濾鏡。先將對應 Linux 動態函式庫放在 work 內，編譯 work/filter.cpp 為 work/clean，再執行 bash work/finish.sh front visor interior 等指令及 bash denoise-tiles.sh。已完成的模型與預覽無須安裝這些工具。

## 參考

- 港鐵「站見鐵路展」，[下一站…回憶](https://stationrailvoyageinfo.mtr.com.hk/tc/next-station-memories)
- 香港鐵路網，[九廣鐵路列車（1982–1999）](https://www.hkrail.net/hk/RollingStockMTR/KCR_MetroCam/)
- [MTR Metro Cammell EMU (AC)](https://en.wikipedia.org/wiki/MTR_Metro_Cammell_EMU_(AC)) 的門距、地台高度、軸距和車殼資料
- [紅磡展出車廂實景](https://www.familyaction.hk/activity/station-rail-voyage-exhibition-kowloon)，用於參考橙色座椅排列和車內細部

展示頁採用 Three.js 和 fflate，授權文字已嵌入 HTML。字形取自 Noto Sans CJK，包內不含字型檔。
