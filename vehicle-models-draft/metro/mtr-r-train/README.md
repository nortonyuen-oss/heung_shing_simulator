# R-Train（現代樂鐵，東鐵綫，2021）

- 狀態：灰模同塗裝都出咗（`out/grey/`、`out/mtr/`；`rtrain_cab` 頭卡、`rtrain_mid` 集電弓中間卡），已入遊戲（`scripts/blender/metro_glb_game_art.py`）。
- 原比例（米）：頭卡 25.00、中間卡 24.136、闊 3.22、連車頂設備高 4.18（公開資料）；軌距同轉向架跟 A01。
- 車頭照 D036 一張真車相量：深色面一直上到車頂、紅線由兩邊落到車底變笑面、紅色 LED 尾燈、點陣頭燈、遮住車鈎嘅深色裙。
- 估計：車門位置、車窗闊度、冷氣機、車底設備、集電弓位置（相入面只係斜斜見到車身側面）。
- `python build_rtrain.py --livery grey|mtr --car cab|mid`
