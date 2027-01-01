# 漁船 fishing boats

True to scale, metres; X from the stern (0) to the bow, Z above the water. Built by script on `../jumbo/ship_kit.py` and `../kit/vehicle_kit.py`.

| script | boat | length | highest point | how it was measured |
|---|---|---|---|---|
| `seiner.py` | 圍網燈光船 light purse seiner | 26 m | 10.2 m | a photograph square to her side, scaled by the men on deck |
| `gillnetter.py` | 小型刺網／延繩釣船 gill net and long line boat | 14 m | 8.4 m | a three-quarter photograph, scaled by a fisher on deck |
| `shrimp.py` | 蝦拖 shrimp trawler | 28 m | 17.6 m | a photograph square to her side, scaled by the men on deck |
| `trawler.py` | 拖網漁船（單拖／雙拖） stern and pair trawler | 32 m | 14.6 m | three-quarter photographs of steel boats and two from astern; the length is an estimate |
| `starferry.py` | 天星小輪 Star Ferry (1950s-60s boats) | 36.8 m, 9.2 m broad | 11.3 m | three photographs whose cameras were worked back together, scaled by her life rings (76 cm); below the water is an estimate. `starferry_lines.py OUT.png` draws her lines |
| `junk.py` | 三桅紅帆船 three-masted red-sailed junk | 19.2 m (24.5 m over the sails) | 12.7 m | two photographs whose cameras were worked back together, scaled by the published length of the real boat; her port side, the front of the bow and the inside of the canopy are estimates. `junk_lines.py OUT.png` draws her lines |
| `yacht.py` | 機動遊艇 flybridge motor yacht (72 ft, about 2012) | 22.35 m, 5.49 m broad | 7.6 m | one photograph of her port side whose camera was worked back from what she has on both sides and her published size, to within two pixels; the starboard side is the port side mirrored; the transom, the flying bridge from above and what is under water are estimates. `--pose navy` paints her dark blue (`out/yacht_day_navy.glb`, for the site). `yacht_lines.py OUT.png` draws her lines |
| `ketch.py` | 雙桅帆船 two-masted cruising ketch under sail | 18.5 m (19.9 m with her bowsprit), 4.7 m broad | 18.3 m, 19.7 m to the aerial | one photograph from her starboard quarter whose camera was worked back from the horizon, masts, spreaders, transom and rails; the length is good to about a metre; her port side, the foredeck and what is under water are estimates |
| `sloop.py` | 單桅帆船 large single-masted deck-saloon cruising yacht, sails furled | 24.6 m, 6.3 m broad | 31.3 m | one photograph from off her starboard bow, worked back in the same way, scaled by a man on deck and the published size of yachts of her kind; her port side, the cockpit, the stern and what is under water are estimates |
| `superyacht.py` | 超級遊艇 60 m three-decked motor superyacht with an upright bow | 60 m, 11 m broad | 19.3 m | one photograph of her port side whose camera was worked back from the long lines of her hull and her published length and beam; the starboard side is the port side mirrored; the transom, what stands on the decks and what is under water are estimates |
| `jetfoil.py` | 噴射水翼船 27 m waterjet hydrofoil of the Hong Kong - Macau run | 27.4 m, 8.7 m broad over the guards | 11.1 m afloat, 14.3 m on her foils | four photographs (both sides, port quarter, stern) whose cameras were worked back together to four pixels, scaled by her published length; the roof from above, the foredeck and what is under water are estimates. `--pose port\|fly`: at the pier, or up on her foils. Lines: `lines.py jetfoil OUT.png TITLE --dims jetfoil_dims.json --box=-1.8,28.4,-5.3,5.3,-5.6,12` |
| `containership.py` | 貨櫃船 12,000 TEU twin-island container ship | 334 m, 48.4 m broad | 55 m | one photograph of a shipbuilder's model from off her starboard quarter, whose camera was worked back from her containers (a standard size) to two pixels; her length then came out at the published one. The port side is the starboard side mirrored; the foredeck, the hatches between the containers and what is under water are estimates. `--pose full\|half\|empty` loads her; she rides higher as she empties |
| `tanker.py` | 舊式油輪 1950s oil tanker, bridge amidships and engines aft | about 170.7 m, 21.6 m broad | 24.4 m | one photograph of a museum model from off her starboard bow, whose camera was worked back from her straight waterline, the pairs of masts and the two sides of her houses; the scale is set by the usual length of her kind and good to a few metres. The port side is the starboard side mirrored; the after side of the houses, the far deck and the screw are estimates |
| `sanpan1.py` | 舢舨一 open light-blue fibreglass skiff with an outboard | 6.9 m | 1.9 m to her lamp | photographs whose cameras were worked back together, scaled by a common jerry can, so good to about a tenth; what is under water is an estimate |
| `sanpan3.py` | 舢舨三 open white skiff with a blue console board | 6.8 m | 2.95 m to her lamp | photographs whose cameras were worked back together, scaled by a common jerry can, so good to about a tenth; what is under water is an estimate |
| `speedboat4.py` | 快艇四 white open speedboat, wheel on a low console, one big outboard | 7.0 m | 1.8 m to her lamp | two photographs from nearly one spot, the scale taken from the skiff beside her; the starboard side is the port side mirrored; the well under the engine and what is under water are estimates |

`python shrimp.py --look grey|day|night --pose port|work --out DIR --save` (port: arms hoisted, as she lies in the shelter; work: arms and nets down). The others take the same switches.

- `boat_kit.py`: the hull (lofted from tables), rails, houses, windows, spars, rigging, nets, lamps.
- `skiff_kit.py`: what the three small open boats share: the moulded shell, outboards, tyres, cans, lidded boxes.
- `boat_look.py`: colour. Rust, weed at the waterline and salt (on `../jumbo/ship_age.py`), her names, lit windows, lamps and the green water under them.
- `game.py BOAT OUT`: the game's pictures (the Star Ferry, the same from either end, needs only `--views a,c`: `ts_starFerry_a|c`; the junk is `ts_redJunk_a|b|c|d`; `yacht` and `yacht:navy`, the white and the dark blue one, are `ts_speedboat1|2_a|b|c|d`; `ketch` and `sloop` are `ts_sailboat1|2_a|b|c|d`; `superyacht` is `ts_superYacht1_a|b|c|d`; `tanker` is `ts_oilTanker1_a|b|c|d`; `containership:full|half|empty` is `cargoShip01-FullLoad|HalfLoad|Empty`, kept as `Models/vessels/<name>-SE|NW|SW|NE_fixed[__lit].png` for a|b|c|d: `vessel-visuals.js`), `Models/typhoonShelter/ts_fishingBoat<n>_<a|b|c|d>[__lit|__litb].png`: four true sides, cut at the waterline, and by night: two
  frames of each fishing boat between which the lamps twinkle, one steady picture of every other boat. `fishingBoat<n>.json` beside them gives the ground corners for `data/typhoon-shelter-placement.json`; then
  `node scripts/bake-typhoon-shelter-textures.js --only <parts>` records them.
- `lines.py BOAT OUT.png TITLE [--dims BOAT_dims.json]`: her line drawing straight from the model, hidden lines left out (`--ship` for one of hundreds of metres).
- `sheet.py`: all the views on one page.
- `out/*_day.glb` carry the plain colours only (the worn paint is worked out in the shader); the site's 素材大典 shows them: `scripts/encyclopedia/catalog.mjs` BOATS.
- `out/`: the finished models, true to scale (`.blend`, `.glb`; the names on the hulls are 永順發, 海利, 好順利, 香城漁 32, 星HEUNG SHING STAR香, 香城號 and, on the container ship, HEUNG SHING and 香城海運 HEUNG SHING LINE).

The reference photographs are other people's work and are not kept here.
