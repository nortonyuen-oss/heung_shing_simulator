# Q-Train（中車四方，2022）

- 狀態：灰模同塗裝都出咗（`out/grey/`、`out/mtr/`；`qtrain_cab` 頭卡、`qtrain_mid` 集電弓中間卡），已確認，已入遊戲。
- 原比例（米）：頭卡 24.60、中間卡 22.55、闊 3.20、高 3.70。
- 車頭同車身側面都照真車相量：笑面紅帶同燈帶、點陣頭燈、車門相隔 4.51、深色格、黑色外掛門、車頂紅線、駕駛室門連標誌、散熱窗、防爬筋。
- 估計：車頂中間、車底設備、集電弓位置。
- `python build_qtrain.py --livery grey|mtr --car cab|mid`
- 車頭由 `../smile_cab.py` 砌（同 S-Train 共用）。
