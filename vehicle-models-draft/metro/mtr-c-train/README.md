# C-Train（長春，觀塘綫，2011）

- 狀態：灰模同塗裝都出咗（`out/grey/`、`out/mtr/`；`ctrain_cab` 頭卡、`ctrain_mid` 集電弓中間卡），已入遊戲（`scripts/blender/metro_glb_game_art.py`）。
- 原比例（米）：頭卡 23.09、中間卡 21.60、闊 3.12、高 3.698（公開資料）；軌距同轉向架跟 A01。
- 車頭照觀塘綫一張真車相量：深色面、中間有窗嘅逃生門、紅色笑面連頭燈、銀色外框同兩邊裙腳。
- 車門一律相隔 4.32（車長除五）、車窗闊 1.6、窗上面有氣窗橫框，跟同廠同年代 S-Train 嘅相；未有 C-Train 自己嘅正側面相。
- 估計：冷氣機、車底設備、單臂集電弓。側面紅線喺窗底，照相入面嘅遠車。
- `python build_ctrain.py --livery grey|mtr --car cab|mid`
