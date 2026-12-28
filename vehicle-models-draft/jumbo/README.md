# 珍寶海鮮舫 Jumbo Floating Restaurant

True-scale model (metres): a grey look, a day look and a night look from the same mesh.

```
python build_jumbo.py --look grey|day|night --out DIR [--only front,back] [--samples 48] [--scale 1] [--save]
python sheet.py DIR grey|day|night sheet.png "title"
```

- `build_jumbo.py`: sizes, the show front, roofs, pagoda, signs, colours and views.
- `ship_back.py`: the working side. `ship_kit.py`: mesh tools. `ship_night.py`: what glows, the lamps, the water and the haze.
- `ship_age.py`: fading, soot, rain streaks, rust and weed, to sit with the game's buildings; `--age 0` leaves the paint
  new, `--age 1` is the look used. Worked out in the shader: a `.glb` carries the plain colours only.
- `game.py DIR`: the game's pictures, `Models/typhoonShelter/ts_floatingRestaurant1_<a|b|c|d>[__lit|__litb].png`: four sides at the
  game's angle, day and two night frames (bulbs twinkle, reflections move, the light on the water is in the picture).
  `views.json` beside them gives the ground corners for `data/typhoon-shelter-placement.json`; then
  `node scripts/bake-typhoon-shelter-textures.js --only floatingRestaurant1_a,floatingRestaurant1_b,floatingRestaurant1_c,floatingRestaurant1_d` records them.
- `out/`: `jumbo_day.blend`, `jumbo_night.blend` and `jumbo_day.glb`, all true scale.
- `sign_zhenbao.json`: outlines of 珍寶 traced from the neon sign. The name board uses `../kit/fonts/sign-brush.ttf` (SIL OFL).

## Sizes (m; z above the water)

| | |
|---|---|
| Length | 75.7 at the third floor, fifteen bays of 5.05 (published: 76) |
| Depth | 17.8 at the third floor; the two floors below stand 1.27 further in at the front; the galleries behind reach 20.55 |
| Eaves | 4.86, 8.47, 12.43 (78 m long) |
| Roof deck | 13.1 |
| Roof house | eaves 44.7 × 9.2 at 16.6, ridge 18.05 |
| Pagoda | eaves at 16.6, 19.9, 23.2; tip of the spire 31.4 |
| Corner pavilions | 6.56 square at the eaves, 16.4; finial 21.8 |
| JUMBO | 10.2 × 3.07, foot at 18.8 |
| 珍寶 | 3.15 × 8.6, foot at 18.5 |

Measured from photographs: three cameras (front, two from the air) solved together with the published length, and two
more behind the ship solved against that result. Points seen by two of the rear cameras agree within 0.02–0.6 m, most
within 0.2 m. The photographs are other people's and are not in the repository.

## Not known

- The right end repeats the left end (no close photograph).
- The hull below the water, and everything indoors.
- The kitchens behind the aluminium windows: white tube lights and worktops made up to suit.
- Behind: the ground floor (mostly hidden by a staff float) and the lower part of the right-hand stair. Its rust and stains are of
  the same kind as in the photographs, not patch for patch.
- The painted panels and the dragons follow the photographs in layout and colour, not stroke by stroke.
