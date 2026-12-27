// The trams by scripts/write-tram-vehicle-art.py from the model (vehicle-models-draft/tram): each livery the four ways it runs on
// the screen (se, sw: its front seen; ne, nw: its back), the pixel where the footprint's middle sits on the ground, its lamps, and
// the scale that draws it at the game's size (TILE_WIDTH 100). The stops by scripts/prepare-tram-assets.py.
const TRAM_ART = Object.freeze({
  "green_se": {
    "path": "Models/tramways/tram_green_SE.png",
    "key": "tram_green_se",
    "anchor": [
      125.0,
      214.0
    ],
    "size": [
      256,
      256
    ],
    "head": [
      209.0,
      230.9
    ],
    "scale": 0.1617
  },
  "green_sw": {
    "path": "Models/tramways/tram_green_SW.png",
    "key": "tram_green_sw",
    "anchor": [
      131.0,
      214.0
    ],
    "size": [
      256,
      256
    ],
    "head": [
      47.0,
      230.9
    ],
    "scale": 0.1617
  },
  "green_ne": {
    "path": "Models/tramways/tram_green_NE.png",
    "key": "tram_green_ne",
    "anchor": [
      125.0,
      214.0
    ],
    "size": [
      256,
      256
    ],
    "tails": [
      [
        28.2,
        224.9
      ],
      [
        60.7,
        241.2
      ]
    ],
    "scale": 0.1617
  },
  "green_nw": {
    "path": "Models/tramways/tram_green_NW.png",
    "key": "tram_green_nw",
    "anchor": [
      131.0,
      214.0
    ],
    "size": [
      256,
      256
    ],
    "tails": [
      [
        195.3,
        241.2
      ],
      [
        227.8,
        224.9
      ]
    ],
    "scale": 0.1617
  },
  "hss_se": {
    "path": "Models/tramways/tram_hss_SE.png",
    "key": "tram_hss_se",
    "anchor": [
      125.0,
      214.0
    ],
    "size": [
      256,
      256
    ],
    "head": [
      209.0,
      230.9
    ],
    "scale": 0.1617
  },
  "hss_sw": {
    "path": "Models/tramways/tram_hss_SW.png",
    "key": "tram_hss_sw",
    "anchor": [
      131.0,
      214.0
    ],
    "size": [
      256,
      256
    ],
    "head": [
      47.0,
      230.9
    ],
    "scale": 0.1617
  },
  "hss_ne": {
    "path": "Models/tramways/tram_hss_NE.png",
    "key": "tram_hss_ne",
    "anchor": [
      125.0,
      214.0
    ],
    "size": [
      256,
      256
    ],
    "tails": [
      [
        28.2,
        224.9
      ],
      [
        60.7,
        241.2
      ]
    ],
    "scale": 0.1617
  },
  "hss_nw": {
    "path": "Models/tramways/tram_hss_NW.png",
    "key": "tram_hss_nw",
    "anchor": [
      131.0,
      214.0
    ],
    "size": [
      256,
      256
    ],
    "tails": [
      [
        195.3,
        241.2
      ],
      [
        227.8,
        224.9
      ]
    ],
    "scale": 0.1617
  },
  "lan_se": {
    "path": "Models/tramways/tram_lan_SE.png",
    "key": "tram_lan_se",
    "anchor": [
      125.0,
      214.0
    ],
    "size": [
      256,
      256
    ],
    "head": [
      209.0,
      230.9
    ],
    "scale": 0.1617
  },
  "lan_sw": {
    "path": "Models/tramways/tram_lan_SW.png",
    "key": "tram_lan_sw",
    "anchor": [
      131.0,
      214.0
    ],
    "size": [
      256,
      256
    ],
    "head": [
      47.0,
      230.9
    ],
    "scale": 0.1617
  },
  "lan_ne": {
    "path": "Models/tramways/tram_lan_NE.png",
    "key": "tram_lan_ne",
    "anchor": [
      125.0,
      214.0
    ],
    "size": [
      256,
      256
    ],
    "tails": [
      [
        28.2,
        224.9
      ],
      [
        60.7,
        241.2
      ]
    ],
    "scale": 0.1617
  },
  "lan_nw": {
    "path": "Models/tramways/tram_lan_NW.png",
    "key": "tram_lan_nw",
    "anchor": [
      131.0,
      214.0
    ],
    "size": [
      256,
      256
    ],
    "tails": [
      [
        195.3,
        241.2
      ],
      [
        227.8,
        224.9
      ]
    ],
    "scale": 0.1617
  },
  "nightday_se": {
    "path": "Models/tramways/tram_nightday_SE.png",
    "key": "tram_nightday_se",
    "anchor": [
      125.0,
      214.0
    ],
    "size": [
      256,
      256
    ],
    "head": [
      209.0,
      230.9
    ],
    "scale": 0.1617
  },
  "nightday_sw": {
    "path": "Models/tramways/tram_nightday_SW.png",
    "key": "tram_nightday_sw",
    "anchor": [
      131.0,
      214.0
    ],
    "size": [
      256,
      256
    ],
    "head": [
      47.0,
      230.9
    ],
    "scale": 0.1617
  },
  "nightday_ne": {
    "path": "Models/tramways/tram_nightday_NE.png",
    "key": "tram_nightday_ne",
    "anchor": [
      125.0,
      214.0
    ],
    "size": [
      256,
      256
    ],
    "tails": [
      [
        28.2,
        224.9
      ],
      [
        60.7,
        241.2
      ]
    ],
    "scale": 0.1617
  },
  "nightday_nw": {
    "path": "Models/tramways/tram_nightday_NW.png",
    "key": "tram_nightday_nw",
    "anchor": [
      131.0,
      214.0
    ],
    "size": [
      256,
      256
    ],
    "tails": [
      [
        195.3,
        241.2
      ],
      [
        227.8,
        224.9
      ]
    ],
    "scale": 0.1617
  },
  "stop_front": {
    "path": "Models/tramways/tram_stop_front.png",
    "key": "tram_stop_front",
    "anchor": [
      254.1,
      294.5
    ],
    "size": [
      512,
      512
    ],
    "scale": 0.11231,
    "lit": {
      "path": "Models/tramways/tram_stop_front_lit.png",
      "key": "tram_stop_front_lit"
    }
  },
  "stop_back": {
    "path": "Models/tramways/tram_stop_back.png",
    "key": "tram_stop_back",
    "anchor": [
      245.0,
      305.6
    ],
    "size": [
      512,
      512
    ],
    "scale": 0.10968,
    "lit": {
      "path": "Models/tramways/tram_stop_back_lit.png",
      "key": "tram_stop_back_lit"
    }
  }
});

if (typeof module !== 'undefined' && module.exports) module.exports = { TRAM_ART };
