/* 由 reference/build-data.cjs 从 task/input/data 生成；请勿手工修改。 */
window.TIDEWATCH_DATA = {
  "meta": {
    "task_id": "yuan-bay-tide-map",
    "title": "屿安湾 · 潮汐风险图",
    "place": "屿安湾",
    "synthetic": true,
    "advisory_margin_m": 0.3,
    "population_total": 18800,
    "rules": {
      "flooded": "water_level_m >= elevation_m",
      "watch": "water_level_m < elevation_m and (elevation_m - water_level_m) < advisory_margin_m",
      "safe": "otherwise",
      "precision": "compare at 0.01 m (centimetre) precision"
    },
    "note": "屿安湾为虚构地点。潮位、标高、人口、避难点与路线均为本项目原创合成的演示数据，不代表真实预警，也不对应任何真实地点、机构或个人。"
  },
  "viewBox": [
    0,
    0,
    1000,
    640
  ],
  "districts": [
    {
      "id": "banshan",
      "name": "半山巷",
      "elevation_m": 3.4,
      "population": 2200,
      "shelter_id": "S1",
      "path": "M 130 140 C 180 115 220 105 240 100 L 300 92 L 330 180 L 350 270 L 250 275 L 160 250 C 140 255 110 265 92 270 C 95 230 105 180 130 140 Z",
      "label": {
        "x": 208,
        "y": 205
      },
      "hint": "坡地社区，避难点集中；3.4 m 标高，在本预报中只会进入警戒。"
    },
    {
      "id": "chaoqiao",
      "name": "潮桥里",
      "elevation_m": 1.2,
      "population": 3100,
      "shelter_id": "S1",
      "path": "M 92 270 C 110 265 140 255 160 250 L 250 275 L 350 270 L 355 335 L 355 405 L 260 405 L 180 390 C 150 395 125 402 105 410 C 95 385 90 330 92 270 Z",
      "label": {
        "x": 222,
        "y": 340
      },
      "hint": "临湾低洼老街，1.2 m 标高，是最早受淹的片区。"
    },
    {
      "id": "yancang",
      "name": "盐仓湾",
      "elevation_m": 1.6,
      "population": 4200,
      "shelter_id": "S1",
      "path": "M 105 410 C 125 402 150 395 180 390 L 260 405 L 355 405 L 345 420 L 320 480 L 300 515 C 270 512 240 510 220 505 C 190 498 160 485 140 470 C 125 455 112 432 105 410 Z",
      "label": {
        "x": 225,
        "y": 458
      },
      "hint": "旧仓与住宅混杂，1.6 m 标高，涨潮后段长时间受淹。"
    },
    {
      "id": "dengta",
      "name": "灯塔坡",
      "elevation_m": 2.6,
      "population": 1800,
      "shelter_id": "S3",
      "path": "M 300 92 L 350 80 L 450 82 L 540 60 L 600 62 L 615 130 L 620 220 L 615 310 L 614 330 L 540 340 L 450 320 L 355 335 L 350 270 L 330 180 Z",
      "label": {
        "x": 482,
        "y": 212
      },
      "hint": "坡脚居民区，2.6 m 标高，峰值前后受淹。"
    },
    {
      "id": "yushi",
      "name": "渔市街",
      "elevation_m": 2,
      "population": 2600,
      "shelter_id": "S2",
      "path": "M 355 335 L 450 320 L 540 340 L 614 330 L 600 400 L 590 480 L 580 500 L 560 500 L 470 498 L 400 522 L 310 515 L 300 515 L 320 480 L 345 420 L 355 405 Z",
      "label": {
        "x": 462,
        "y": 418
      },
      "hint": "码头市集，2.0 m 标高，潮位过 2 m 即需撤离。"
    },
    {
      "id": "changdi",
      "name": "长堤新区",
      "elevation_m": 3.8,
      "population": 3500,
      "shelter_id": "S3",
      "path": "M 600 62 L 640 58 L 740 82 L 810 120 C 850 135 890 165 910 215 C 918 240 920 265 920 285 L 820 290 L 720 300 L 615 310 L 620 220 L 615 130 Z",
      "label": {
        "x": 742,
        "y": 108
      },
      "hint": "新建高台片区，3.8 m 标高，本预报内保持安全，承接三处避难点。"
    },
    {
      "id": "jiaoshi",
      "name": "礁石岬",
      "elevation_m": 2.9,
      "population": 1400,
      "shelter_id": "S4",
      "path": "M 614 330 L 600 400 L 590 480 L 580 500 C 600 504 620 508 640 505 C 680 512 700 518 720 518 C 750 512 775 508 800 495 C 825 482 848 465 870 440 C 890 415 900 400 905 390 C 915 370 920 345 920 320 L 920 285 L 820 290 L 720 300 L 615 310 Z",
      "label": {
        "x": 745,
        "y": 405
      },
      "hint": "向海岬角，2.9 m 标高，仅在峰值附近受淹。"
    }
  ],
  "forecast": [
    {
      "hour": "00:00",
      "water_level_m": 0.9
    },
    {
      "hour": "01:00",
      "water_level_m": 0.95
    },
    {
      "hour": "02:00",
      "water_level_m": 1.02
    },
    {
      "hour": "03:00",
      "water_level_m": 1.1
    },
    {
      "hour": "04:00",
      "water_level_m": 1.18
    },
    {
      "hour": "05:00",
      "water_level_m": 1.28
    },
    {
      "hour": "06:00",
      "water_level_m": 1.42
    },
    {
      "hour": "07:00",
      "water_level_m": 1.6
    },
    {
      "hour": "08:00",
      "water_level_m": 1.82
    },
    {
      "hour": "09:00",
      "water_level_m": 2.05
    },
    {
      "hour": "10:00",
      "water_level_m": 2.3
    },
    {
      "hour": "11:00",
      "water_level_m": 2.55
    },
    {
      "hour": "12:00",
      "water_level_m": 2.78
    },
    {
      "hour": "13:00",
      "water_level_m": 2.96
    },
    {
      "hour": "14:00",
      "water_level_m": 3.1
    },
    {
      "hour": "15:00",
      "water_level_m": 3.18
    },
    {
      "hour": "16:00",
      "water_level_m": 3.22
    },
    {
      "hour": "17:00",
      "water_level_m": 3.2
    },
    {
      "hour": "18:00",
      "water_level_m": 3.12
    },
    {
      "hour": "19:00",
      "water_level_m": 2.98
    },
    {
      "hour": "20:00",
      "water_level_m": 2.8
    },
    {
      "hour": "21:00",
      "water_level_m": 2.58
    },
    {
      "hour": "22:00",
      "water_level_m": 2.35
    },
    {
      "hour": "23:00",
      "water_level_m": 2.1
    },
    {
      "hour": "24:00",
      "water_level_m": 1.86
    }
  ],
  "shelters": [
    {
      "id": "S1",
      "name": "屿安中学体育馆",
      "short_name": "中学体育馆",
      "district_id": "banshan",
      "capacity": 8000,
      "x": 295,
      "y": 145,
      "label_x": 295,
      "label_y": 118,
      "label_anchor": "middle"
    },
    {
      "id": "S2",
      "name": "长堤社区中心",
      "short_name": "社区中心",
      "district_id": "changdi",
      "capacity": 3000,
      "x": 662,
      "y": 150,
      "label_x": 662,
      "label_y": 184,
      "label_anchor": "middle"
    },
    {
      "id": "S3",
      "name": "长堤会展中心",
      "short_name": "会展中心",
      "district_id": "changdi",
      "capacity": 6000,
      "x": 802,
      "y": 152,
      "label_x": 802,
      "label_y": 188,
      "label_anchor": "middle"
    },
    {
      "id": "S4",
      "name": "长堤应急站",
      "short_name": "应急站",
      "district_id": "changdi",
      "capacity": 2500,
      "x": 866,
      "y": 250,
      "label_x": 884,
      "label_y": 286,
      "label_anchor": "middle"
    }
  ],
  "routes": [
    {
      "id": "r-chaoqiao",
      "from": "chaoqiao",
      "to": "S1",
      "path": "M 238 326 C 248 274 270 220 291 172",
      "length_km": 0.9,
      "walk_minutes": 15
    },
    {
      "id": "r-yancang",
      "from": "yancang",
      "to": "S1",
      "path": "M 220 442 C 186 360 230 262 286 172",
      "length_km": 1.4,
      "walk_minutes": 24
    },
    {
      "id": "r-yushi",
      "from": "yushi",
      "to": "S2",
      "path": "M 478 402 C 526 332 588 242 674 160",
      "length_km": 1.6,
      "walk_minutes": 27
    },
    {
      "id": "r-dengta",
      "from": "dengta",
      "to": "S3",
      "path": "M 498 200 C 600 154 720 142 834 168",
      "length_km": 1.5,
      "walk_minutes": 26
    },
    {
      "id": "r-jiaoshi",
      "from": "jiaoshi",
      "to": "S4",
      "path": "M 766 394 C 806 354 848 306 870 262",
      "length_km": 0.8,
      "walk_minutes": 14
    },
    {
      "id": "r-banshan",
      "from": "banshan",
      "to": "S1",
      "path": "M 220 192 C 242 184 270 174 291 166",
      "length_km": 0.3,
      "walk_minutes": 6
    },
    {
      "id": "r-changdi",
      "from": "changdi",
      "to": "S3",
      "path": "M 758 122 C 784 136 810 150 830 162",
      "length_km": 0.4,
      "walk_minutes": 7
    }
  ]
};
