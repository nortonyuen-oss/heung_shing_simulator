# S-Train（長春，南港島綫，2016，無人駕駛）

- 狀態：灰模同塗裝都出咗（`out/grey/`、`out/mtr/`；`strain_cab` 頭卡（連集電弓）、`strain_mid` 中間卡），等確認，未入遊戲。
- 原比例（米）：頭卡 22.77、中間卡 21.60、闊 3.11、高 3.70。
- 車頭同車身側面都照真車相量：冇駕駛室，車頭企得人，白色車頭枱，車門相隔 4.32，膠囊形側窗。
- 估計：車頂中間、車底設備、集電弓位置。
- `python build_strain.py --livery grey|mtr --car cab|mid`
- 車頭由 `../smile_cab.py` 砌（同 Q-Train 共用）。
