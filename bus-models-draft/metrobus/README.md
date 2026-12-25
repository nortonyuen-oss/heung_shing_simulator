# MCW Metrobus Mk II（倫敦寶）3D 模型

用 Blender 5.3（bpy）按硬表面車輛嘅標準流程，由程式一步步起出嚟。每一步都有自己嘅渲染圖。

| 步驟 | 做咗咩 | 圖 |
|---|---|---|
| 1. Blueprint 先行 | `metrobus_spec.py` 定好真實尺寸，`make_blueprint.py` 畫出前、側、後、頂四視圖（每米 100 px）。四張圖按真實比例放入 Blender 做背景參考（`.blend` 入面嘅「1 Blueprint」集合） | `blueprint/blueprint_sheet.png` |
| 2. Blockout | 一個長方體加四個圓柱，淨係對大比例 | `out/step2_blockout.png` |
| 3. Loop cut + extrude | 車身截面（弧形車頂、上層微微收窄）沿車身拉出，每條窗柱同每條窗線都係一條 loop cut。窗同門先 inset 出黑膠框，再向內 extrude。前後擋風玻璃、路線牌同引擎格柵壓入車身，車拱用 boolean 切出。車轆起一隻，再 linked copy（Alt+D）：前軸單轆，後軸孖轆 | `out/step3_loopcuts_flat.png` |
| 4. Bevel + smooth normals | 前後車角同車頂前緣倒成圓角，所有硬邊再加細倒角（harden normals）。全車用 smooth by angle 加 weighted normals 平滑法線，車胎肩位倒圓 | `out/step4_bevel_smooth.png` |
| 5. UV + 材質 | Smart UV 展開，分開車漆（有清漆層）、玻璃、窗膠、車門玻璃、裙腳、保險槓、車胎、鋁圈、頭燈、方向燈、尾燈、路線牌、引擎格柵 | `out/step5_final_front34.png`、`out/final_rear34.png` |

## 對位檢查

`out/ortho_side.png`、`out/ortho_front.png` 同 `out/ortho_rear.png` 係正交渲染，比例同 blueprint 一樣係每米 100 px。`out/overlay_side.png` 將側面渲染疊喺 blueprint 上面，車身外框、每隻窗、兩度門同兩條軸都對得正。

## 檔案

- `out/metrobus.blend`：Blender 檔，入面有齊五步，每步一個集合（collection）。
- `out/metrobus.glb`：淨係完成品，modifier 已經 apply，可以直接放入 three.js、Unity 或者 Godot。
- 重新起過：`python build_metrobus.py out`，要用裝咗 bpy 嘅 Python（`pip install bpy`）。可以加 `--samples 64` 調渲染質素，或者加 `--quick` 出細圖。

## 未準嘅地方（要真 blueprint 先修得正）

- **尺寸：** 全長 9.56 m、闊 2.50 m、高 4.39 m、軸距 4.953 m、前懸 2.10 m，係憑記憶嘅公開規格，冇用真圖核對過。
- **細節位置係示意：** 窗柱、窗線、門、燈同擋風玻璃嘅位置，冇真 blueprint 或者相片做參考。Mk II 啲窗大致係平均分佈，真車每格窗闊度唔會完全一樣。
- **未做：** 車廂內部、樓梯、扶手、雨刷、車牌同公司標誌（呢啲標誌係商標，所以刻意唔加），亦冇真嘅布質路線牌字。
- **細分曲面：** 第 4 步嘅「細分平滑」冇用 subdivision modifier。原因係車身大部分係平板，冇 support loop 嘅話細分會將平面拉變形。弧面嘅順滑靠截面本身嘅分段（車頂 8 段、圓角 6 段）加平滑法線，所有平面同硬邊都保持住。

如果你有真嘅 Metrobus 四視圖或者相片，放入 `blueprint/` 取代示意圖，改返 `metrobus_spec.py` 入面啲數字，再行一次 `build_metrobus.py` 就會重新起過。
