// 霓虹招牌: the signs' pictures, as scripts/source-art/neonSigns/prep.py wrote them (do not edit;
// run the script). Read by building-signs.js.
const BUILDING_SIGN_ART = Object.freeze({
  "N01": {
    "what": "酒樓",
    "face": "left",
    "flat": false,
    "slope": -0.4,
    "width": 256,
    "height": 256,
    "anchor": {
      "x": 255,
      "y": 86.8
    },
    "ends": {
      "left": {
        "x": 6,
        "y": 169.1
      },
      "right": {
        "x": 255,
        "y": 86.8
      }
    },
    "body": {
      "x0": 6,
      "y0": 25,
      "x1": 255,
      "y1": 231
    },
    "scale": 0.37048,
    "content": {
      "x": 0,
      "y": 24,
      "w": 256,
      "h": 208
    },
    "frame": {
      "x": 0,
      "y": 0,
      "w": 256,
      "h": 256
    }
  },
  "N02": {
    "what": "押",
    "face": "right",
    "flat": true,
    "slope": -0.39,
    "width": 128,
    "height": 256,
    "anchor": {
      "x": 9,
      "y": 140.2
    },
    "ends": {
      "left": {
        "x": 9,
        "y": 140.2
      },
      "right": {
        "x": 115,
        "y": 111.0
      }
    },
    "body": {
      "x0": 9,
      "y0": 1,
      "x1": 115,
      "y1": 255
    },
    "scale": 0.27468,
    "content": {
      "x": 9,
      "y": 0,
      "w": 109,
      "h": 256
    },
    "frame": {
      "x": 512,
      "y": 512,
      "w": 128,
      "h": 256
    }
  },
  "N03": {
    "what": "酒店",
    "face": "right",
    "flat": false,
    "slope": 0.54,
    "width": 128,
    "height": 256,
    "anchor": {
      "x": 19,
      "y": 108.4
    },
    "ends": {
      "left": {
        "x": 19,
        "y": 108.4
      },
      "right": {
        "x": 107,
        "y": 139.8
      }
    },
    "body": {
      "x0": 19,
      "y0": 1,
      "x1": 107,
      "y1": 255
    },
    "scale": 0.27497,
    "content": {
      "x": 19,
      "y": 0,
      "w": 89,
      "h": 256
    },
    "frame": {
      "x": 640,
      "y": 512,
      "w": 128,
      "h": 256
    }
  },
  "N04": {
    "what": "賓館",
    "face": "left",
    "flat": false,
    "slope": -0.46,
    "width": 128,
    "height": 256,
    "anchor": {
      "x": 108,
      "y": 105.4
    },
    "ends": {
      "left": {
        "x": 24,
        "y": 119.0
      },
      "right": {
        "x": 108,
        "y": 105.4
      }
    },
    "body": {
      "x0": 24,
      "y0": 1,
      "x1": 108,
      "y1": 255
    },
    "scale": 0.35021,
    "content": {
      "x": 18,
      "y": 0,
      "w": 91,
      "h": 256
    },
    "frame": {
      "x": 768,
      "y": 512,
      "w": 128,
      "h": 256
    }
  },
  "N05": {
    "what": "金行",
    "face": "right",
    "flat": true,
    "slope": -0.39,
    "width": 256,
    "height": 256,
    "anchor": {
      "x": 1,
      "y": 170.5
    },
    "ends": {
      "left": {
        "x": 1,
        "y": 170.5
      },
      "right": {
        "x": 255,
        "y": 83.8
      }
    },
    "body": {
      "x0": 1,
      "y0": 37,
      "x1": 255,
      "y1": 219
    },
    "scale": 0.43761,
    "content": {
      "x": 0,
      "y": 36,
      "w": 256,
      "h": 184
    },
    "frame": {
      "x": 256,
      "y": 0,
      "w": 256,
      "h": 256
    }
  },
  "N06": {
    "what": "鐘錶",
    "face": "left",
    "flat": true,
    "slope": 0.48,
    "width": 256,
    "height": 256,
    "anchor": {
      "x": 255,
      "y": 158.5
    },
    "ends": {
      "left": {
        "x": 1,
        "y": 83.7
      },
      "right": {
        "x": 255,
        "y": 158.5
      }
    },
    "body": {
      "x0": 1,
      "y0": 10,
      "x1": 255,
      "y1": 245
    },
    "scale": 0.44062,
    "content": {
      "x": 0,
      "y": 9,
      "w": 256,
      "h": 237
    },
    "frame": {
      "x": 512,
      "y": 0,
      "w": 256,
      "h": 256
    }
  },
  "N07": {
    "what": "卡拉OK",
    "face": "left",
    "flat": true,
    "slope": 0.55,
    "width": 256,
    "height": 256,
    "anchor": {
      "x": 255,
      "y": 158.6
    },
    "ends": {
      "left": {
        "x": 1,
        "y": 79.9
      },
      "right": {
        "x": 255,
        "y": 158.6
      }
    },
    "body": {
      "x0": 1,
      "y0": 11,
      "x1": 255,
      "y1": 244
    },
    "scale": 0.34595,
    "content": {
      "x": 0,
      "y": 10,
      "w": 256,
      "h": 235
    },
    "frame": {
      "x": 768,
      "y": 0,
      "w": 256,
      "h": 256
    }
  },
  "N08": {
    "what": "夜總會",
    "face": "left",
    "flat": true,
    "slope": 0.5,
    "width": 256,
    "height": 256,
    "anchor": {
      "x": 254,
      "y": 172.7
    },
    "ends": {
      "left": {
        "x": 2,
        "y": 78.4
      },
      "right": {
        "x": 254,
        "y": 172.7
      }
    },
    "body": {
      "x0": 2,
      "y0": 33,
      "x1": 254,
      "y1": 223
    },
    "scale": 0.36209,
    "content": {
      "x": 0,
      "y": 32,
      "w": 256,
      "h": 192
    },
    "frame": {
      "x": 0,
      "y": 256,
      "w": 256,
      "h": 256
    }
  },
  "N09": {
    "what": "海鮮酒家",
    "face": "right",
    "flat": true,
    "slope": -0.36,
    "width": 256,
    "height": 256,
    "anchor": {
      "x": 1,
      "y": 177.2
    },
    "ends": {
      "left": {
        "x": 1,
        "y": 177.2
      },
      "right": {
        "x": 255,
        "y": 95.8
      }
    },
    "body": {
      "x0": 1,
      "y0": 32,
      "x1": 255,
      "y1": 223
    },
    "scale": 0.39084,
    "content": {
      "x": 0,
      "y": 31,
      "w": 256,
      "h": 193
    },
    "frame": {
      "x": 256,
      "y": 256,
      "w": 256,
      "h": 256
    }
  },
  "N10": {
    "what": "電器音響",
    "face": "left",
    "flat": true,
    "slope": 0.48,
    "width": 256,
    "height": 256,
    "anchor": {
      "x": 255,
      "y": 175.7
    },
    "ends": {
      "left": {
        "x": 3,
        "y": 76.6
      },
      "right": {
        "x": 255,
        "y": 175.7
      }
    },
    "body": {
      "x0": 3,
      "y0": 35,
      "x1": 255,
      "y1": 219
    },
    "scale": 0.37926,
    "content": {
      "x": 0,
      "y": 34,
      "w": 256,
      "h": 187
    },
    "frame": {
      "x": 512,
      "y": 256,
      "w": 256,
      "h": 256
    }
  },
  "N11": {
    "what": "中西藥房",
    "face": "left",
    "flat": true,
    "slope": 0.45,
    "width": 128,
    "height": 256,
    "anchor": {
      "x": 101,
      "y": 21.5
    },
    "ends": {
      "left": {
        "x": 30,
        "y": 123.3
      },
      "right": {
        "x": 101,
        "y": 21.5
      }
    },
    "body": {
      "x0": 30,
      "y0": 1,
      "x1": 101,
      "y1": 255
    },
    "scale": 0.27263,
    "content": {
      "x": 26,
      "y": 0,
      "w": 76,
      "h": 256
    },
    "frame": {
      "x": 896,
      "y": 512,
      "w": 128,
      "h": 256
    }
  },
  "N12": {
    "what": "戲院",
    "face": "left",
    "flat": true,
    "slope": 0.46,
    "width": 256,
    "height": 256,
    "anchor": {
      "x": 255,
      "y": 172.8
    },
    "ends": {
      "left": {
        "x": 1,
        "y": 84.7
      },
      "right": {
        "x": 255,
        "y": 172.8
      }
    },
    "body": {
      "x0": 1,
      "y0": 39,
      "x1": 255,
      "y1": 217
    },
    "scale": 0.3026,
    "content": {
      "x": 0,
      "y": 38,
      "w": 256,
      "h": 180
    },
    "frame": {
      "x": 768,
      "y": 256,
      "w": 256,
      "h": 256
    }
  },
  "N13": {
    "what": "茶餐廳",
    "face": "left",
    "flat": true,
    "slope": 0.47,
    "width": 256,
    "height": 256,
    "anchor": {
      "x": 255,
      "y": 178.8
    },
    "ends": {
      "left": {
        "x": 1,
        "y": 74.7
      },
      "right": {
        "x": 255,
        "y": 178.8
      }
    },
    "body": {
      "x0": 1,
      "y0": 20,
      "x1": 255,
      "y1": 235
    },
    "scale": 0.43836,
    "content": {
      "x": 0,
      "y": 19,
      "w": 256,
      "h": 217
    },
    "frame": {
      "x": 0,
      "y": 512,
      "w": 256,
      "h": 256
    }
  },
  "N14": {
    "what": "麻雀館",
    "face": "right",
    "flat": false,
    "slope": 0.12,
    "width": 128,
    "height": 256,
    "anchor": {
      "x": 24,
      "y": 39.2
    },
    "ends": {
      "left": {
        "x": 24,
        "y": 39.2
      },
      "right": {
        "x": 103,
        "y": 141.3
      }
    },
    "body": {
      "x0": 24,
      "y0": 1,
      "x1": 103,
      "y1": 255
    },
    "scale": 0.28764,
    "content": {
      "x": 23,
      "y": 0,
      "w": 81,
      "h": 256
    },
    "frame": {
      "x": 0,
      "y": 768,
      "w": 128,
      "h": 256
    }
  },
  "N15": {
    "what": "桑拿浴室",
    "face": "right",
    "flat": false,
    "slope": 0.04,
    "width": 128,
    "height": 256,
    "anchor": {
      "x": 21,
      "y": 71.2
    },
    "ends": {
      "left": {
        "x": 21,
        "y": 71.2
      },
      "right": {
        "x": 105,
        "y": 135.5
      }
    },
    "body": {
      "x0": 21,
      "y0": 1,
      "x1": 105,
      "y1": 255
    },
    "scale": 0.2735,
    "content": {
      "x": 20,
      "y": 0,
      "w": 87,
      "h": 256
    },
    "frame": {
      "x": 128,
      "y": 768,
      "w": 128,
      "h": 256
    }
  },
  "N16": {
    "what": "百貨公司",
    "face": "left",
    "flat": true,
    "slope": 0.44,
    "width": 256,
    "height": 256,
    "anchor": {
      "x": 255,
      "y": 174.0
    },
    "ends": {
      "left": {
        "x": 1,
        "y": 79.9
      },
      "right": {
        "x": 255,
        "y": 174.0
      }
    },
    "body": {
      "x0": 1,
      "y0": 42,
      "x1": 255,
      "y1": 213
    },
    "scale": 0.33508,
    "content": {
      "x": 0,
      "y": 41,
      "w": 256,
      "h": 173
    },
    "frame": {
      "x": 256,
      "y": 512,
      "w": 256,
      "h": 256
    }
  },
  "N17": {
    "what": "上海理髮",
    "face": "left",
    "flat": true,
    "slope": 0.61,
    "width": 128,
    "height": 256,
    "anchor": {
      "x": 97,
      "y": 42.9
    },
    "ends": {
      "left": {
        "x": 32,
        "y": 127.6
      },
      "right": {
        "x": 97,
        "y": 42.9
      }
    },
    "body": {
      "x0": 32,
      "y0": 1,
      "x1": 97,
      "y1": 255
    },
    "scale": 0.26722,
    "content": {
      "x": 30,
      "y": 0,
      "w": 68,
      "h": 256
    },
    "frame": {
      "x": 256,
      "y": 768,
      "w": 128,
      "h": 256
    }
  },
  "N18": {
    "what": "商場 賓館 酒樓",
    "face": "left",
    "flat": false,
    "slope": -0.41,
    "width": 128,
    "height": 256,
    "anchor": {
      "x": 114,
      "y": 155.0
    },
    "ends": {
      "left": {
        "x": 13,
        "y": 80.8
      },
      "right": {
        "x": 114,
        "y": 155.0
      }
    },
    "body": {
      "x0": 13,
      "y0": 1,
      "x1": 114,
      "y1": 255
    },
    "scale": 0.27826,
    "content": {
      "x": 12,
      "y": 0,
      "w": 103,
      "h": 256
    },
    "frame": {
      "x": 384,
      "y": 768,
      "w": 128,
      "h": 256
    }
  }
});
const BUILDING_SIGN_SHEETS = Object.freeze({
  "file": "Models/neonSigns/neonSigns.png",
  "litFile": "Models/neonSigns/neonSigns_lit.png",
  "width": 1024,
  "height": 1024
});
if (typeof module !== 'undefined' && module.exports) module.exports = { BUILDING_SIGN_ART, BUILDING_SIGN_SHEETS };
