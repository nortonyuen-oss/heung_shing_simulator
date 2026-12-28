# 漁船 fishing boats

True to scale, metres; X from the stern (0) to the bow, Z above the water. Built by script on `../jumbo/ship_kit.py` and `../kit/vehicle_kit.py`.

| script | boat | length | highest point | how it was measured |
|---|---|---|---|---|
| `seiner.py` | 圍網燈光船 light purse seiner | 26 m | 10.2 m | a photograph square to her side, scaled by the men on deck |
| `gillnetter.py` | 小型刺網／延繩釣船 gill net and long line boat | 14 m | 8.4 m | a three-quarter photograph, scaled by a fisher on deck |
| `shrimp.py` | 蝦拖 shrimp trawler | 28 m | 17.6 m | a photograph square to her side, scaled by the men on deck |
| `trawler.py` | 拖網漁船（單拖／雙拖） stern and pair trawler | 32 m | 14.6 m | three-quarter photographs of steel boats and two from astern; the length is an estimate |

`python shrimp.py --look grey|day --pose port|work --out DIR --save` (port: arms hoisted, as she lies in the shelter; work: arms and nets down). The others take the same switches.
`boat_kit.py`: the hull (lofted from tables), rails, houses, windows, spars, rigging, nets, lamps. `sheet.py`: all the views on one page.

The reference photographs are other people's work and are not kept here.
