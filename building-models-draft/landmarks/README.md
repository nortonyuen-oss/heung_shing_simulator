# 聖約翰座堂、美利樓、海濱大酒店 The Waterfront

三件模型，真比例，單位係米。遊戲一格 20 米，所以地盤唔係正方形：`landmark-lots.js` 將每座切成幾件正方形去排次序（同信德中心一樣）。

| 模型 | 檔案 | 尺寸 | 地盤 | 切件 |
|---|---|---|---|---|
| 聖約翰座堂 | `stjohn.py` | 全長約 70 米，耳堂闊約 37 米，塔連尖頂約 45 米 | 4×2 | 2×2 兩件 |
| 美利樓 | `murray.py` | 約 62 × 19 米，連煙囪高約 19 米 | 4×2 | 2×2 兩件 |
| 海濱大酒店 | `waterfront.py` | 闊約 75 米，進深約 94 米，塔樓 117.7 米 | 4×5 | 前庭 1×1 四件，後面 4×4 一件 |

`waterfront3` 係同一間酒店，兩邊加樹，成個地盤 100 米見方，畀舊存檔入面 `commercialBuilding3-13-H` 嗰啲 3×3 地盤用（縮細到約一格 33 米）。商業區唔會再起新嘅。

`stjohn4` 同 `murray4` 係同一座座堂、同一座美利樓，兩邊加花園，成個地盤 80 米見方，畀舊存檔入面 3×3 教堂同 2×2 美利樓嘅地盤用（`stJohnsCathedral3-01`、`murrayHouse2-02`）。讀檔時旁邊有吉地就會自動換成上面嘅真比例版（`landmark-renewal.js`）。

夜景原圖本身好暗；入遊戲時 `scripts/painted-night.js` 只攞佢嘅燈光，外牆明暗跟返其他樓。

## 點量度

由用戶提供嘅相片計返相機位置，再逐點量，模型線條疊返上相對得上。酒店用公開嘅塔樓高度（117.7 米，半島酒店）定比例；座堂同美利樓只可以用相入面嘅人定，誤差大約一成。

估計嘅地方：座堂東面同北面、美利樓背面、酒店後面同天台。樹、燈、欄杆、花槽同天台機器係為咗配合遊戲畫風加上去。酒店係香城版，招牌用「THE WATERFRONT」，冇用真實商標。

參考相係其他人嘅作品，冇放入呢個 repo。

## 用法

```
python export.py OUT [stjohn murray waterfront]                       # 冇景物嘅模型，.glb
python gamelook.py stjohn|murray|waterfront|waterfront3 OUT [abcd] [day,night] [2] # 遊戲圖：四個方向，連切件
```

`gamelook.py` 寫出：切件（放 `Models/specialSites/lots/`）、`night/` 夜晚切件（放 `scripts/source-art/landmarks/night/`）、同 `<name>.json`，入面係每件嘅地腳位（放 `constants.js` 嘅 `BUILDING_GROUND_CORNERS`）。

`kit.py` 砌牆、窗同屋頂；`dress.py` 放地盤、樹同燈；`rt.py` 係渲染器（要 numpy、numba、opencv、Pillow）。視角 a、b、c、d 同 `shun-tak.js` 一樣。
