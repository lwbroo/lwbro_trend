/* 由 npm run build:rules 產生，請改 data/pair-rules.json。 */
const PairRulesData = (() => {
  'use strict';
  return {
  "meta": {
    "schemaVersion": 1,
    "rulesVersion": "0.1.0",
    "school": "（未選定，待 Kurt）",
    "reviewStatus": "unreviewed",
    "reviewer": {
      "name": "",
      "contact": "",
      "reviewedAt": "",
      "notes": ""
    },
    "changelog": [
      {
        "version": "0.1.0",
        "date": "2026-12-12",
        "by": "codex",
        "note": "從 pair-rules.js／pair-copy.js 搬出"
      }
    ]
  },
  "tables": {
    "liuHe": [
      [
        "子",
        "丑"
      ],
      [
        "寅",
        "亥"
      ],
      [
        "卯",
        "戌"
      ],
      [
        "辰",
        "酉"
      ],
      [
        "巳",
        "申"
      ],
      [
        "午",
        "未"
      ]
    ],
    "liuChong": [
      [
        "子",
        "午"
      ],
      [
        "丑",
        "未"
      ],
      [
        "寅",
        "申"
      ],
      [
        "卯",
        "酉"
      ],
      [
        "辰",
        "戌"
      ],
      [
        "巳",
        "亥"
      ]
    ],
    "sanHe": [
      [
        "申",
        "子",
        "辰"
      ],
      [
        "寅",
        "午",
        "戌"
      ],
      [
        "亥",
        "卯",
        "未"
      ],
      [
        "巳",
        "酉",
        "丑"
      ]
    ],
    "xingGroups": [
      [
        "寅",
        "巳",
        "申"
      ],
      [
        "丑",
        "戌",
        "未"
      ]
    ],
    "xingPair": [
      [
        "子",
        "卯"
      ]
    ],
    "ziXing": [
      "辰",
      "午",
      "酉",
      "亥"
    ],
    "liuHai": [
      [
        "子",
        "未"
      ],
      [
        "丑",
        "午"
      ],
      [
        "寅",
        "巳"
      ],
      [
        "卯",
        "辰"
      ],
      [
        "申",
        "亥"
      ],
      [
        "酉",
        "戌"
      ]
    ],
    "ganHe": [
      [
        "甲",
        "己"
      ],
      [
        "乙",
        "庚"
      ],
      [
        "丙",
        "辛"
      ],
      [
        "丁",
        "壬"
      ],
      [
        "戊",
        "癸"
      ]
    ],
    "sheng": {
      "木": "火",
      "火": "土",
      "土": "金",
      "金": "水",
      "水": "木"
    },
    "ke": {
      "木": "土",
      "土": "水",
      "水": "火",
      "火": "金",
      "金": "木"
    },
    "hiddenWeights": [
      0.6,
      0.3,
      0.15
    ],
    "levels": [
      "很貼近",
      "頗契合",
      "平順",
      "需磨合",
      "差異較大"
    ],
    "monthTone": {
      "tense": [
        "正官",
        "七殺",
        "傷官",
        "劫財"
      ],
      "smooth": [
        "正印",
        "偏印",
        "比肩",
        "食神"
      ]
    }
  },
  "gradeRules": [
    {
      "id": "close-he",
      "level": "很貼近",
      "when": {
        "r2": [
          "liuhe"
        ],
        "r1": [
          "same",
          "a_sheng_b",
          "b_sheng_a"
        ]
      },
      "reason": "日支相合，五行又往同一個方向。",
      "reviewed": false,
      "note": ""
    },
    {
      "id": "day-he",
      "level": "頗契合",
      "when": {
        "r2": [
          "liuhe"
        ]
      },
      "reason": "日支有相合，相處時容易自然靠近。",
      "reviewed": false,
      "note": ""
    },
    {
      "id": "stem-he",
      "level": "頗契合",
      "when": {
        "r3": [
          "he"
        ],
        "r1": [
          "same",
          "a_sheng_b",
          "b_sheng_a"
        ]
      },
      "reason": "日干相合，五行沒有互相牽制。",
      "reviewed": false,
      "note": ""
    },
    {
      "id": "both-pull",
      "level": "差異較大",
      "when": {
        "r1": [
          "a_ke_b",
          "b_ke_a"
        ],
        "r4": [
          "duili"
        ]
      },
      "reason": "五行互相牽制，年支又呈對立，步調差比較多。",
      "reviewed": false,
      "note": ""
    },
    {
      "id": "day-pull",
      "level": "需磨合",
      "when": {
        "r2": [
          "duili"
        ]
      },
      "reason": "日支呈對立，節奏容易互相拉扯。",
      "reviewed": false,
      "note": ""
    },
    {
      "id": "day-friction",
      "level": "需磨合",
      "when": {
        "r2": [
          "xing",
          "hai"
        ]
      },
      "reason": "日支有刑或害的傳統分類，小事比較容易卡住。",
      "reviewed": false,
      "note": ""
    },
    {
      "id": "stem-pull",
      "level": "需磨合",
      "when": {
        "r1": [
          "a_ke_b",
          "b_ke_a"
        ]
      },
      "reason": "五行互相牽制，適合先把期待講明白。",
      "reviewed": false,
      "note": ""
    },
    {
      "id": "year-he",
      "level": "頗契合",
      "when": {
        "r4": [
          "sanhe",
          "liuhe"
        ]
      },
      "reason": "年支有相合的傳統分類，背景節奏比較近。",
      "reviewed": false,
      "note": ""
    },
    {
      "id": "default",
      "level": "平順",
      "when": {},
      "reason": "沒有特別強的相合或對立，日常看怎麼配合。",
      "reviewed": false,
      "note": ""
    }
  ],
  "monthRules": [
    {
      "id": "month-opposed",
      "kind": "tone",
      "when": {
        "branchAny": [
          "duili"
        ]
      },
      "text": "容易有不同步的節奏，可以先對齊期待。",
      "reviewed": false,
      "note": "",
      "tone": "需多溝通"
    },
    {
      "id": "month-tense",
      "kind": "tone",
      "when": {
        "godAny": [
          "正官",
          "七殺",
          "傷官",
          "劫財"
        ]
      },
      "text": "容易各想各的，可以先確認再決定。",
      "reviewed": false,
      "note": "",
      "tone": "需多溝通"
    },
    {
      "id": "month-both-he",
      "kind": "tone",
      "when": {
        "branchBoth": [
          "liuhe",
          "sanhe"
        ]
      },
      "text": "適合一起把說好的小事做完。",
      "reviewed": false,
      "note": "",
      "tone": "順"
    },
    {
      "id": "month-smooth",
      "kind": "tone",
      "when": {
        "godBoth": [
          "正印",
          "偏印",
          "比肩",
          "食神"
        ]
      },
      "text": "傾向有互相支持的空間，可以先安排一件小事。",
      "reviewed": false,
      "note": "",
      "tone": "順"
    },
    {
      "id": "month-default",
      "kind": "tone",
      "when": {},
      "text": "可以先維持原本的聯繫節奏。",
      "reviewed": false,
      "note": "",
      "tone": "平"
    },
    {
      "id": "watch-opposed",
      "kind": "watch",
      "when": {
        "branchAny": [
          "duili"
        ]
      },
      "text": "節奏容易不同步，可以先用一句話對過再決定。",
      "reviewed": false,
      "note": ""
    },
    {
      "id": "watch-intense",
      "kind": "watch",
      "when": {
        "godAny": [
          "七殺",
          "傷官"
        ]
      },
      "text": "表達容易比較急，可以先重述對方的意思。",
      "reviewed": false,
      "note": ""
    },
    {
      "id": "watch-both-he",
      "kind": "watch",
      "when": {
        "branchBoth": [
          "liuhe",
          "sanhe"
        ]
      },
      "text": "相處容易靠近，可以先確認彼此仍需要的空間。",
      "reviewed": false,
      "note": ""
    },
    {
      "id": "watch-traditional",
      "kind": "watch",
      "when": {
        "branchAny": [
          "xing",
          "hai"
        ]
      },
      "text": "刑或害是傳統分類，小事容易卡住，可以先確認需要。",
      "reviewed": false,
      "note": ""
    },
    {
      "id": "watch-default",
      "kind": "watch",
      "when": {},
      "text": "安排容易各有期待，可以先約定這週一起做的小事。",
      "reviewed": false,
      "note": ""
    }
  ],
  "sentences": {
    "R1_LABEL": {
      "same": {
        "id": "r1_label-0",
        "when": {},
        "types": "*",
        "text": "同五行",
        "reviewed": false,
        "note": ""
      },
      "a_sheng_b": {
        "id": "r1_label-1",
        "when": {},
        "types": "*",
        "text": "你生對方",
        "reviewed": false,
        "note": ""
      },
      "b_sheng_a": {
        "id": "r1_label-2",
        "when": {},
        "types": "*",
        "text": "對方生你",
        "reviewed": false,
        "note": ""
      },
      "a_ke_b": {
        "id": "r1_label-3",
        "when": {},
        "types": "*",
        "text": "你牽制對方",
        "reviewed": false,
        "note": ""
      },
      "b_ke_a": {
        "id": "r1_label-4",
        "when": {},
        "types": "*",
        "text": "對方牽制你",
        "reviewed": false,
        "note": ""
      }
    },
    "R2_LABEL": {
      "liuhe": {
        "id": "r2_label-0",
        "when": {},
        "types": "*",
        "text": "六合",
        "reviewed": false,
        "note": ""
      },
      "duili": {
        "id": "r2_label-1",
        "when": {},
        "types": "*",
        "text": "對立",
        "reviewed": false,
        "note": ""
      },
      "sanhe": {
        "id": "r2_label-2",
        "when": {},
        "types": "*",
        "text": "三合",
        "reviewed": false,
        "note": ""
      },
      "xing": {
        "id": "r2_label-3",
        "when": {},
        "types": "*",
        "text": "刑",
        "reviewed": false,
        "note": ""
      },
      "hai": {
        "id": "r2_label-4",
        "when": {},
        "types": "*",
        "text": "害",
        "reviewed": false,
        "note": ""
      },
      "none": {
        "id": "r2_label-5",
        "when": {},
        "types": "*",
        "text": "無特別關係",
        "reviewed": false,
        "note": ""
      }
    },
    "R4_LABEL": {
      "liuhe": {
        "id": "r4_label-0",
        "when": {},
        "types": "*",
        "text": "六合",
        "reviewed": false,
        "note": ""
      },
      "duili": {
        "id": "r4_label-1",
        "when": {},
        "types": "*",
        "text": "對立",
        "reviewed": false,
        "note": ""
      },
      "sanhe": {
        "id": "r4_label-2",
        "when": {},
        "types": "*",
        "text": "三合",
        "reviewed": false,
        "note": ""
      },
      "none": {
        "id": "r4_label-3",
        "when": {},
        "types": "*",
        "text": "無特別關係",
        "reviewed": false,
        "note": ""
      }
    },
    "GOD_TEXT": {
      "比肩": {
        "id": "god_text-0",
        "when": {},
        "types": "*",
        "text": "步調接近，容易一起做事，也容易各做各的。",
        "reviewed": false,
        "note": ""
      },
      "劫財": {
        "id": "god_text-1",
        "when": {},
        "types": "*",
        "text": "相處熱絡，時間與物品怎麼分配要先說清楚。",
        "reviewed": false,
        "note": ""
      },
      "食神": {
        "id": "god_text-2",
        "when": {},
        "types": "*",
        "text": "相處輕鬆，適合一起把想法做出來。",
        "reviewed": false,
        "note": ""
      },
      "傷官": {
        "id": "god_text-3",
        "when": {},
        "types": "*",
        "text": "想法很多，話說出口之前先停一下，比較不會擦到。",
        "reviewed": false,
        "note": ""
      },
      "正財": {
        "id": "god_text-4",
        "when": {},
        "types": "*",
        "text": "會在意生活怎麼安排，日常分工說明白就比較順。",
        "reviewed": false,
        "note": ""
      },
      "偏財": {
        "id": "god_text-5",
        "when": {},
        "types": "*",
        "text": "在意彈性，臨時的花費先講好誰負責。",
        "reviewed": false,
        "note": ""
      },
      "正官": {
        "id": "god_text-6",
        "when": {},
        "types": "*",
        "text": "在意責任與分際，規則說清楚會比較順。",
        "reviewed": false,
        "note": ""
      },
      "七殺": {
        "id": "god_text-7",
        "when": {},
        "types": "*",
        "text": "節奏快、要求高，壓力上來時先暫停再談。",
        "reviewed": false,
        "note": ""
      },
      "正印": {
        "id": "god_text-8",
        "when": {},
        "types": "*",
        "text": "容易互相照應，也要留一點各自的空間。",
        "reviewed": false,
        "note": ""
      },
      "偏印": {
        "id": "god_text-9",
        "when": {},
        "types": "*",
        "text": "想法獨特，需要多確認對方到底在意什麼。",
        "reviewed": false,
        "note": ""
      }
    },
    "TONE_ADVICE": {
      "順": {
        "id": "tone_advice-0",
        "when": {},
        "types": "*",
        "text": "適合把之前說好的小事做完，順手互相報備進度。",
        "reviewed": false,
        "note": ""
      },
      "平": {
        "id": "tone_advice-1",
        "when": {},
        "types": "*",
        "text": "沒有特別要緊張的傳統分類，維持原本的聯繫方式即可。",
        "reviewed": false,
        "note": ""
      },
      "需多溝通": {
        "id": "tone_advice-2",
        "when": {},
        "types": "*",
        "text": "容易各想各的，決定事先用一句話對過再做。",
        "reviewed": false,
        "note": ""
      }
    },
    "FRICTION": {
      "duili": {
        "id": "friction-0",
        "when": {},
        "types": "*",
        "text": "最容易卡關的地方：日支呈對立，節奏一快就容易互相拉扯。",
        "reviewed": false,
        "note": ""
      },
      "xing": {
        "id": "friction-1",
        "when": {},
        "types": "*",
        "text": "最容易卡關的地方：日支有刑的傳統分類，小事容易卡住。",
        "reviewed": false,
        "note": ""
      },
      "hai": {
        "id": "friction-2",
        "when": {},
        "types": "*",
        "text": "最容易卡關的地方：日支有害的傳統分類，好意也可能被聽岔。",
        "reviewed": false,
        "note": ""
      },
      "七殺": {
        "id": "friction-3",
        "when": {},
        "types": "*",
        "text": "最容易卡關的地方：要求一高，就先暫停再談。",
        "reviewed": false,
        "note": ""
      },
      "傷官": {
        "id": "friction-4",
        "when": {},
        "types": "*",
        "text": "最容易卡關的地方：話太直的時候，先停一下。",
        "reviewed": false,
        "note": ""
      },
      "劫財": {
        "id": "friction-5",
        "when": {},
        "types": "*",
        "text": "最容易卡關的地方：東西與時間怎麼分，要先說清楚。",
        "reviewed": false,
        "note": ""
      },
      "default": {
        "id": "friction-6",
        "when": {},
        "types": "*",
        "text": "最容易卡關的地方：步調不同時，先對一下期待再往下做。",
        "reviewed": false,
        "note": ""
      }
    },
    "QUESTIONS": [
      {
        "id": "questions-0",
        "when": {},
        "types": "*",
        "text": "最近一次你覺得被聽懂，是什麼時候？",
        "reviewed": false,
        "note": ""
      },
      {
        "id": "questions-1",
        "when": {},
        "types": "*",
        "text": "如果這週只調整一件小事，你希望是哪一件？",
        "reviewed": false,
        "note": ""
      },
      {
        "id": "questions-2",
        "when": {},
        "types": "*",
        "text": "對方做了什麼會讓你比較安心？",
        "reviewed": false,
        "note": ""
      }
    ],
    "SAME_CHART": {
      "id": "same_chart",
      "when": {},
      "types": "*",
      "text": "兩人的生辰相同。傳統規則會看成同一組盤，實際相處仍看各自的選擇與環境。",
      "reviewed": false,
      "note": ""
    },
    "MISSING_TIME": {
      "id": "missing_time",
      "when": {},
      "types": "*",
      "text": "缺時柱，部分分析省略",
      "reviewed": false,
      "note": ""
    },
    "LET_STEP": {
      "id": "let_step",
      "when": {},
      "types": "*",
      "text": "各自先讓一步：先問對方在意的是事情本身，還是被理解。",
      "reviewed": false,
      "note": ""
    },
    "templates": {
      "copy-0": {
        "id": "copy-0",
        "when": {},
        "types": "*",
        "text": "五行關係：",
        "reviewed": false,
        "note": ""
      },
      "copy-1": {
        "id": "copy-1",
        "when": {},
        "types": "*",
        "text": "（以你為甲、對方為乙）。",
        "reviewed": false,
        "note": ""
      },
      "copy-2": {
        "id": "copy-2",
        "when": {},
        "types": "*",
        "text": "傳統十神是「",
        "reviewed": false,
        "note": ""
      },
      "copy-3": {
        "id": "copy-3",
        "when": {},
        "types": "*",
        "text": "本月流月（",
        "reviewed": false,
        "note": ""
      },
      "copy-4": {
        "id": "copy-4",
        "when": {},
        "types": "*",
        "text": "）會隨月份更換。這個月的分類是「",
        "reviewed": false,
        "note": ""
      },
      "copy-5": {
        "id": "copy-5",
        "when": {},
        "types": "*",
        "text": "下個月起，這一段會改用新的月柱重算。",
        "reviewed": false,
        "note": ""
      },
      "copy-6": {
        "id": "copy-6",
        "when": {},
        "types": "*",
        "text": "你這邊",
        "reviewed": false,
        "note": ""
      },
      "copy-7": {
        "id": "copy-7",
        "when": {},
        "types": "*",
        "text": "偏少",
        "reviewed": false,
        "note": ""
      },
      "copy-8": {
        "id": "copy-8",
        "when": {},
        "types": "*",
        "text": "相對偏旺",
        "reviewed": false,
        "note": ""
      },
      "copy-9": {
        "id": "copy-9",
        "when": {},
        "types": "*",
        "text": "對方在",
        "reviewed": false,
        "note": ""
      },
      "copy-10": {
        "id": "copy-10",
        "when": {},
        "types": "*",
        "text": "上可以補你偏少的部分",
        "reviewed": false,
        "note": ""
      },
      "copy-11": {
        "id": "copy-11",
        "when": {},
        "types": "*",
        "text": "兩邊五行沒有特別一邊倒，日常按實際情況配合即可。",
        "reviewed": false,
        "note": ""
      },
      "copy-12": {
        "id": "copy-12",
        "when": {},
        "types": "*",
        "text": "。這是傳統分類的對照，不是身體或金錢上的判斷。",
        "reviewed": false,
        "note": ""
      },
      "copy-13": {
        "id": "copy-13",
        "when": {},
        "types": "*",
        "text": "日干相合",
        "reviewed": false,
        "note": ""
      },
      "copy-14": {
        "id": "copy-14",
        "when": {},
        "types": "*",
        "text": "年支",
        "reviewed": false,
        "note": ""
      },
      "copy-15": {
        "id": "copy-15",
        "when": {},
        "types": "*",
        "text": "傳統表上沒有對到明顯的相合。這不代表不能相處，只是沒有被分到相合一類。",
        "reviewed": false,
        "note": ""
      },
      "copy-16": {
        "id": "copy-16",
        "when": {},
        "types": "*",
        "text": "合得上的地方：",
        "reviewed": false,
        "note": ""
      },
      "copy-17": {
        "id": "copy-17",
        "when": {},
        "types": "*",
        "text": "溝通：你看對方時，",
        "reviewed": false,
        "note": ""
      },
      "copy-18": {
        "id": "copy-18",
        "when": {},
        "types": "*",
        "text": "正財",
        "reviewed": false,
        "note": ""
      },
      "copy-19": {
        "id": "copy-19",
        "when": {},
        "types": "*",
        "text": "偏財",
        "reviewed": false,
        "note": ""
      },
      "copy-20": {
        "id": "copy-20",
        "when": {},
        "types": "*",
        "text": "正財",
        "reviewed": false,
        "note": ""
      },
      "copy-21": {
        "id": "copy-21",
        "when": {},
        "types": "*",
        "text": "偏財",
        "reviewed": false,
        "note": ""
      },
      "copy-22": {
        "id": "copy-22",
        "when": {},
        "types": "*",
        "text": "生活資源：花費與分工會被注意到，適合先說好各自負責的部分。",
        "reviewed": false,
        "note": ""
      },
      "copy-23": {
        "id": "copy-23",
        "when": {},
        "types": "*",
        "text": "生活資源：這組十神沒有把花費標成主題，日常仍適合各自說清楚。",
        "reviewed": false,
        "note": ""
      },
      "copy-24": {
        "id": "copy-24",
        "when": {},
        "types": "*",
        "text": "正印",
        "reviewed": false,
        "note": ""
      },
      "copy-25": {
        "id": "copy-25",
        "when": {},
        "types": "*",
        "text": "偏印",
        "reviewed": false,
        "note": ""
      },
      "copy-26": {
        "id": "copy-26",
        "when": {},
        "types": "*",
        "text": "正官",
        "reviewed": false,
        "note": ""
      },
      "copy-27": {
        "id": "copy-27",
        "when": {},
        "types": "*",
        "text": "七殺",
        "reviewed": false,
        "note": ""
      },
      "copy-28": {
        "id": "copy-28",
        "when": {},
        "types": "*",
        "text": "家庭與責任：照顧和分際會被注意到，大事適合一起決定，也留一點各自的空間。",
        "reviewed": false,
        "note": ""
      },
      "copy-29": {
        "id": "copy-29",
        "when": {},
        "types": "*",
        "text": "家庭與責任：沒有被標成主要主題，大事仍適合一起決定。",
        "reviewed": false,
        "note": ""
      },
      "copy-30": {
        "id": "copy-30",
        "when": {},
        "types": "*",
        "text": "八字日柱的晚子時目前採用「",
        "reviewed": false,
        "note": ""
      },
      "copy-31": {
        "id": "copy-31",
        "when": {},
        "types": "*",
        "text": "」。年柱以立春換年，月柱以節氣換月。不同流派的分類不盡相同。本版整理八字關係，不含紫微跨盤。",
        "reviewed": false,
        "note": ""
      },
      "copy-32": {
        "id": "copy-32",
        "when": {},
        "types": "*",
        "text": "日支關係：",
        "reviewed": false,
        "note": ""
      },
      "copy-33": {
        "id": "copy-33",
        "when": {},
        "types": "*",
        "text": "2026年1月",
        "reviewed": false,
        "note": ""
      },
      "copy-34": {
        "id": "copy-34",
        "when": {},
        "types": "*",
        "text": "2026年1月",
        "reviewed": false,
        "note": ""
      },
      "copy-35": {
        "id": "copy-35",
        "when": {},
        "types": "*",
        "text": "火",
        "reviewed": false,
        "note": ""
      },
      "copy-36": {
        "id": "copy-36",
        "when": {},
        "types": "*",
        "text": "土",
        "reviewed": false,
        "note": ""
      },
      "copy-37": {
        "id": "copy-37",
        "when": {},
        "types": "*",
        "text": "火",
        "reviewed": false,
        "note": ""
      },
      "copy-38": {
        "id": "copy-38",
        "when": {},
        "types": "*",
        "text": "食神",
        "reviewed": false,
        "note": ""
      },
      "copy-39": {
        "id": "copy-39",
        "when": {},
        "types": "*",
        "text": "正財",
        "reviewed": false,
        "note": ""
      },
      "copy-40": {
        "id": "copy-40",
        "when": {},
        "types": "*",
        "text": "比肩",
        "reviewed": false,
        "note": ""
      },
      "copy-41": {
        "id": "copy-41",
        "when": {},
        "types": "*",
        "text": "比肩",
        "reviewed": false,
        "note": ""
      },
      "copy-42": {
        "id": "copy-42",
        "when": {},
        "types": "*",
        "text": "食神",
        "reviewed": false,
        "note": ""
      },
      "copy-43": {
        "id": "copy-43",
        "when": {},
        "types": "*",
        "text": "正印",
        "reviewed": false,
        "note": ""
      },
      "copy-44": {
        "id": "copy-44",
        "when": {},
        "types": "*",
        "text": "比肩",
        "reviewed": false,
        "note": ""
      },
      "copy-45": {
        "id": "copy-45",
        "when": {},
        "types": "*",
        "text": "比肩",
        "reviewed": false,
        "note": ""
      },
      "copy-46": {
        "id": "copy-46",
        "when": {},
        "types": "*",
        "text": "食神",
        "reviewed": false,
        "note": ""
      },
      "copy-47": {
        "id": "copy-47",
        "when": {},
        "types": "*",
        "text": "23:00–23:59 的日柱算當天（預設，與目前排盤相同）",
        "reviewed": false,
        "note": ""
      }
    },
    "relationTypes": {
      "romantic": {
        "friction": {
          "id": "romantic-friction",
          "when": {},
          "types": [
            "romantic"
          ],
          "text": "親密相處容易期待默契，可以先說出今天希望被怎麼照顧。",
          "reviewed": false,
          "note": ""
        },
        "strength": {
          "id": "romantic-strength",
          "when": {},
          "types": [
            "romantic"
          ],
          "text": "親密相處適合一起建立小習慣，可以先約定每天的聯繫方式。",
          "reviewed": false,
          "note": ""
        },
        "home": {
          "id": "romantic-home",
          "when": {},
          "types": [
            "romantic"
          ],
          "text": "親密關係的生活分工容易有期待，可以先說好照顧與各自空間。",
          "reviewed": false,
          "note": ""
        },
        "talk": {
          "id": "romantic-talk",
          "when": {},
          "types": [
            "romantic"
          ],
          "text": "親密溝通可以先說感受，再問對方需要傾聽還是一起想辦法。",
          "reviewed": false,
          "note": ""
        },
        "conflict": {
          "id": "romantic-conflict",
          "when": {},
          "types": [
            "romantic"
          ],
          "text": "親密相處容易把沉默當成訊號，可以先問彼此想休息還是談談。",
          "reviewed": false,
          "note": ""
        },
        "repair": {
          "id": "romantic-repair",
          "when": {},
          "types": [
            "romantic"
          ],
          "text": "親密相處可以先描述一件小事，再說下次希望怎麼一起做。",
          "reviewed": false,
          "note": ""
        },
        "questions": [
          {
            "id": "romantic-questions-0",
            "when": {},
            "types": [
              "romantic"
            ],
            "text": "最近哪個相處片刻讓你比較安心？",
            "reviewed": false,
            "note": ""
          },
          {
            "id": "romantic-questions-1",
            "when": {},
            "types": [
              "romantic"
            ],
            "text": "如果一起調整一個生活習慣，你想從哪裡開始？",
            "reviewed": false,
            "note": ""
          },
          {
            "id": "romantic-questions-2",
            "when": {},
            "types": [
              "romantic"
            ],
            "text": "這個月你希望怎麼保留親近與自己的空間？",
            "reviewed": false,
            "note": ""
          }
        ]
      },
      "friend": {
        "friction": {
          "id": "friend-friction",
          "when": {},
          "types": [
            "friend"
          ],
          "text": "朋友間容易各有安排，可以先確認這次見面的時間與節奏。",
          "reviewed": false,
          "note": ""
        },
        "strength": {
          "id": "friend-strength",
          "when": {},
          "types": [
            "friend"
          ],
          "text": "朋友相處適合互相支持，可以先問對方這週需要什麼陪伴。",
          "reviewed": false,
          "note": ""
        },
        "home": {
          "id": "friend-home",
          "when": {},
          "types": [
            "friend"
          ],
          "text": "朋友間的支持與分際可以先談清楚，留一點各自安排的空間。",
          "reviewed": false,
          "note": ""
        },
        "talk": {
          "id": "friend-talk",
          "when": {},
          "types": [
            "friend"
          ],
          "text": "朋友溝通可以先問對方有沒有空間聽，再分享最近的想法。",
          "reviewed": false,
          "note": ""
        },
        "conflict": {
          "id": "friend-conflict",
          "when": {},
          "types": [
            "friend"
          ],
          "text": "朋友間容易因行程不同步卡住，可以先確認這次能配合的範圍。",
          "reviewed": false,
          "note": ""
        },
        "repair": {
          "id": "friend-repair",
          "when": {},
          "types": [
            "friend"
          ],
          "text": "朋友相處可以先約一件做得到的小事，再確認下次聯繫方式。",
          "reviewed": false,
          "note": ""
        },
        "questions": [
          {
            "id": "friend-questions-0",
            "when": {},
            "types": [
              "friend"
            ],
            "text": "最近你希望朋友怎麼支持你？",
            "reviewed": false,
            "note": ""
          },
          {
            "id": "friend-questions-1",
            "when": {},
            "types": [
              "friend"
            ],
            "text": "一起安排活動時，你最在意什麼節奏？",
            "reviewed": false,
            "note": ""
          },
          {
            "id": "friend-questions-2",
            "when": {},
            "types": [
              "friend"
            ],
            "text": "這個月我們想保留哪一件一起做的小事？",
            "reviewed": false,
            "note": ""
          }
        ]
      },
      "family": {
        "friction": {
          "id": "family-friction",
          "when": {},
          "types": [
            "family"
          ],
          "text": "家人間容易把照顧變成期待，可以先問這次需要幫忙的範圍。",
          "reviewed": false,
          "note": ""
        },
        "strength": {
          "id": "family-strength",
          "when": {},
          "types": [
            "family"
          ],
          "text": "家人相處適合一起分擔小事，可以先聽彼此想參與的部分。",
          "reviewed": false,
          "note": ""
        },
        "home": {
          "id": "family-home",
          "when": {},
          "types": [
            "family"
          ],
          "text": "家人照顧與分際容易各有想法，可以先約定事情怎麼一起決定。",
          "reviewed": false,
          "note": ""
        },
        "talk": {
          "id": "family-talk",
          "when": {},
          "types": [
            "family"
          ],
          "text": "家人溝通可以先確認誰需要什麼，再一起討論照顧的方式。",
          "reviewed": false,
          "note": ""
        },
        "conflict": {
          "id": "family-conflict",
          "when": {},
          "types": [
            "family"
          ],
          "text": "家人間容易對做法有不同期待，可以先問對方希望參與到哪裡。",
          "reviewed": false,
          "note": ""
        },
        "repair": {
          "id": "family-repair",
          "when": {},
          "types": [
            "family"
          ],
          "text": "家人相處可以先重述彼此的需要，再選一件能一起做的小事。",
          "reviewed": false,
          "note": ""
        },
        "questions": [
          {
            "id": "family-questions-0",
            "when": {},
            "types": [
              "family"
            ],
            "text": "最近哪種照顧讓你比較自在？",
            "reviewed": false,
            "note": ""
          },
          {
            "id": "family-questions-1",
            "when": {},
            "types": [
              "family"
            ],
            "text": "一起決定家務時，你希望保留什麼分際？",
            "reviewed": false,
            "note": ""
          },
          {
            "id": "family-questions-2",
            "when": {},
            "types": [
              "family"
            ],
            "text": "這個月有哪些事情想一起分擔？",
            "reviewed": false,
            "note": ""
          }
        ]
      },
      "work": {
        "friction": {
          "id": "work-friction",
          "when": {},
          "types": [
            "work"
          ],
          "text": "合作容易卡在分工期待，可以先確認誰決定、誰回報進度。",
          "reviewed": false,
          "note": ""
        },
        "strength": {
          "id": "work-strength",
          "when": {},
          "types": [
            "work"
          ],
          "text": "合作適合把彼此長處放進分工，可以先對齊交付內容。",
          "reviewed": false,
          "note": ""
        },
        "home": {
          "id": "work-home",
          "when": {},
          "types": [
            "work"
          ],
          "text": "合作責任可以先列清楚，費用怎麼分攤、誰負責都先確認。",
          "reviewed": false,
          "note": ""
        },
        "talk": {
          "id": "work-talk",
          "when": {},
          "types": [
            "work"
          ],
          "text": "合作溝通可以先對齊交付內容，再約定回報節奏與決策方式。",
          "reviewed": false,
          "note": ""
        },
        "conflict": {
          "id": "work-conflict",
          "when": {},
          "types": [
            "work"
          ],
          "text": "合作容易因優先順序不同卡住，可以先說清楚決策依據。",
          "reviewed": false,
          "note": ""
        },
        "repair": {
          "id": "work-repair",
          "when": {},
          "types": [
            "work"
          ],
          "text": "合作可以先確認下一步由誰負責，再約定回報的方式。",
          "reviewed": false,
          "note": ""
        },
        "questions": [
          {
            "id": "work-questions-0",
            "when": {},
            "types": [
              "work"
            ],
            "text": "哪種回報方式讓你比較容易接手？",
            "reviewed": false,
            "note": ""
          },
          {
            "id": "work-questions-1",
            "when": {},
            "types": [
              "work"
            ],
            "text": "分工有不同想法時，我們希望怎麼決定？",
            "reviewed": false,
            "note": ""
          },
          {
            "id": "work-questions-2",
            "when": {},
            "types": [
              "work"
            ],
            "text": "這個月最想先對齊哪一件合作小事？",
            "reviewed": false,
            "note": ""
          }
        ]
      }
    },
    "monthDetail": {
      "順": {
        "rhythm": {
          "id": "month-detail-0-rhythm",
          "when": {},
          "types": "*",
          "text": "相處傾向比較有餘裕，可以先一起完成先前約定的小事。",
          "reviewed": false,
          "note": ""
        },
        "goodFor": {
          "id": "month-detail-0-goodFor",
          "when": {},
          "types": "*",
          "text": "適合一起整理一件生活小事。",
          "reviewed": false,
          "note": ""
        },
        "opener": {
          "id": "month-detail-0-opener",
          "when": {},
          "types": "*",
          "text": "這個月我們最想一起完成哪件小事？",
          "reviewed": false,
          "note": ""
        }
      },
      "平": {
        "rhythm": {
          "id": "month-detail-1-rhythm",
          "when": {},
          "types": "*",
          "text": "相處傾向維持原本步調，可以先確認本月各自的安排。",
          "reviewed": false,
          "note": ""
        },
        "goodFor": {
          "id": "month-detail-1-goodFor",
          "when": {},
          "types": "*",
          "text": "適合一起對齊這週的時間安排。",
          "reviewed": false,
          "note": ""
        },
        "opener": {
          "id": "month-detail-1-opener",
          "when": {},
          "types": "*",
          "text": "這個月我們想保留什麼聯繫節奏？",
          "reviewed": false,
          "note": ""
        }
      },
      "需多溝通": {
        "rhythm": {
          "id": "month-detail-2-rhythm",
          "when": {},
          "types": "*",
          "text": "相處容易各有優先順序，可以先說清楚期待再決定。",
          "reviewed": false,
          "note": ""
        },
        "goodFor": {
          "id": "month-detail-2-goodFor",
          "when": {},
          "types": "*",
          "text": "適合先交換各自最在意的一件事。",
          "reviewed": false,
          "note": ""
        },
        "opener": {
          "id": "month-detail-2-opener",
          "when": {},
          "types": "*",
          "text": "這個月有哪些期待想先一起對齊？",
          "reviewed": false,
          "note": ""
        }
      }
    }
  }
};
})();
if (typeof module !== 'undefined' && module.exports) module.exports = PairRulesData;
