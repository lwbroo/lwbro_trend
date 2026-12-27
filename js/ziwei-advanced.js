/*
 * ziwei-advanced.js — 紫微八字進階純邏輯模組（零外部依賴、無網路呼叫）
 * 包含：
 *   - 三方四正宮位索引計算（本宮、對宮、三合兩宮）
 *   - 十二宮位、十四主星、常用輔星與四化白話術語
 *   - 出生時間可信度說明與前後時辰對照工具
 *   - 紫微八字同向／分歧白話卡（純觀察視角，無評分、無斷語）
 *   - 本機雙系統流日回測摘要
 *   - 流年／流月時間軸資料產生
 */
const ZiweiAdvanced = (() => {
  'use strict';

  /* ---------- 三方四正 ---------- */
  function sanFangSiZheng(index) {
    const i = ((Number(index) % 12) + 12) % 12;
    const opposite = (i + 6) % 12;
    const trineA = (i + 4) % 12;
    const trineB = (i + 8) % 12;
    return {
      self: i,
      opposite,
      trine: [trineA, trineB],
      all: [i, opposite, trineA, trineB]
    };
  }

  /* ---------- 白話術語庫 ---------- */
  const PALACE_GLOSSARY = {
    '命宮': {
      short: '核心性格與自我定位',
      plain: '代表你最自然的思考習慣、處事節奏與看待世界的方式，是整張命盤的基準點。'
    },
    '兄弟': {
      short: '平輩互動與手足緣分',
      plain: '觀察你與手足、平輩夥伴或密切合作者的相處模式，以及日常資源互助的風格。'
    },
    '夫妻': {
      short: '親密關係與伴侶互動',
      plain: '反映你在親密關係中重視的價值、溝通節奏與相處期待，僅供自我覺察與對話參考。'
    },
    '子女': {
      short: '晚輩緣分與創造延伸',
      plain: '涵蓋與晚輩、學生或團隊後輩的互動方式，也常對應個人創意延伸與生活樂趣。'
    },
    '財帛': {
      short: '資源運用與收支習慣',
      plain: '觀察你處理金錢、時間與專長交換的偏好與習慣，重點在於理解自己的資源節奏。'
    },
    '疾厄': {
      short: '身心壓力與日常保養',
      plain: '提醒你留意情緒張力、作息疲勞與日常放鬆方式，幫助建立自我照顧習慣（僅供生活作息自我觀察）。'
    },
    '遷移': {
      short: '外在印象與外出適應',
      plain: '呈現你在陌生環境、外出移動或公開場合給人的第一印象，以及適應變動的方式。'
    },
    '僕役': {
      short: '朋友圈與團隊協作',
      plain: '又稱交友宮，反映你在社群、同事與朋友群體中的互動距離與合作默契。'
    },
    '交友': {
      short: '朋友圈與團隊協作',
      plain: '反映你在社群、同事與朋友群體中的互動距離與合作默契。'
    },
    '官祿': {
      short: '工作風格與投入方向',
      plain: '又稱事業宮，呈現你面對工作任務、長期目標與專業累積時的投入節奏。'
    },
    '田宅': {
      short: '居住環境與安全感來源',
      plain: '對應居家氛圍、生活空間需求與內心安定感的建立方式。'
    },
    '福德': {
      short: '內在滿足與精神休養',
      plain: '反映你私下的心情調適、興趣嗜好與感到放鬆滿足的來源。'
    },
    '父母': {
      short: '長輩互動與制度適應',
      plain: '觀察你與長輩、主管或既有規範之間的溝通方式與界線感。'
    }
  };

  const STAR_GLOSSARY = {
    '紫微': '重視格局與主導感，習慣統整全局、在意尊嚴與品質。',
    '天機': '思緒靈活、點子多，擅長分析變化與規劃替代方案。',
    '太陽': '外放熱心、願意照顧他人，重視被看見與正向回饋。',
    '武曲': '務實重執行、講求效率與原則，習慣用行動解決問題。',
    '天同': '溫和重感受、喜歡和諧氛圍，在意生活品質與心情平衡。',
    '廉貞': '自我要求高、界線分明，對重視的事投入深且有表現力。',
    '天府': '穩重務實、重視安全感與資源累積，擅長守成與協調。',
    '太陰': '細膩觀察、重內在感受與美感，偏好安靜沉澱的節奏。',
    '貪狼': '好奇心強、多才多藝，擅長社交連結與探索新體驗。',
    '巨門': '觀察入微、善於提問與拆解細節，重視把話說清楚。',
    '天相': '講究平衡、樂於協助協調，在意公平與體面。',
    '天梁': '重視原則與照顧他人，習慣從長遠與經驗角度思考。',
    '七殺': '果斷直接、重視獨立空間，遇到挑戰傾向正面迎擊。',
    '破軍': '喜歡突破舊框架、敢於嘗試翻新，行動力與變化感強。',
    '文昌': '偏向條理、文字與規範學習的輔助星曜。',
    '文曲': '偏向靈感、表達與藝術感受的輔助星曜。',
    '左輔': '代表同儕協助與務實支援的能量。',
    '右弼': '代表人際潤滑與彈性配合的輔助力量。',
    '天魁': '偏向長輩或外在機會提攜的象徵。',
    '天鉞': '偏向暗中協助或關鍵時刻遇到幫手的象徵。',
    '祿存': '偏向謹慎保守、重視穩定累積資源的特質。',
    '天馬': '代表變動、外出奔波或節奏加快的動能。',
    '擎羊': '偏向直接衝刺、情緒張力較明顯，提醒留意語氣與節奏。',
    '陀羅': '偏向反覆斟酌、步調較慢，適合多留緩衝時間。',
    '火星': '偏向行動快速、靈感來得急，提醒避免一時急躁。',
    '鈴星': '偏向內在思慮深、耐力足，提醒適時抒發壓力。',
    '地空': '偏向跳脫常規、思維天馬行空，適合創意發想。',
    '地劫': '偏向計畫容易臨時調整，提醒保留彈性空間。'
  };

  const MUTAGEN_GLOSSARY = {
    '祿': {
      name: '化祿',
      short: '順暢、資源與好感',
      plain: '象徵該星曜所在的領域較容易感到順手、有投入意願或互動融洽，適合把握節奏展開交流。'
    },
    '權': {
      name: '化權',
      short: '主導、責任與執行',
      plain: '象徵該領域的主動性與掌握感提高，容易想把事情推到位，也提醒留意溝通彈性。'
    },
    '科': {
      name: '化科',
      short: '條理、學習與名聲',
      plain: '象徵思考清晰、重視質感與口碑，適合整理筆記、學習進修或以溫和方式溝通。'
    },
    '忌': {
      name: '化忌',
      short: '在意、卡點與修整',
      plain: '象徵注意力高度集中在該領域，容易感到在意或反覆思量；適合放慢步調、做減法整理，並非壞事標籤。'
    }
  };

  function normalizePalaceName(name) {
    const raw = String(name || '').trim();
    if (PALACE_GLOSSARY[raw]) return raw;
    const stripped = raw.replace(/宮$/, '');
    if (PALACE_GLOSSARY[stripped]) return stripped;
    return raw;
  }

  function palaceInfo(name) {
    const key = normalizePalaceName(name);
    return PALACE_GLOSSARY[key] || {
      short: '本命宮位觀察',
      plain: '用來觀察對應生活面向的互動節奏與個人習慣。'
    };
  }

  function starInfo(name) {
    const key = String(name || '').trim();
    return STAR_GLOSSARY[key] || '輔助星曜，用來補充宮位細節與當下氛圍。';
  }

  function mutagenInfo(label) {
    const key = String(label || '').replace(/^化/, '').trim();
    return MUTAGEN_GLOSSARY[key] || null;
  }

  /* ---------- 出生時間可信度 ---------- */
  const BIRTH_TIME_CONFIDENCE = [
    {
      id: 'exact',
      label: '確定（出生證明／醫院紀錄）',
      short: '時間確定',
      note: '時柱與紫微十二宮位定位相對穩定，可直接對照流日與三方四正觀察。'
    },
    {
      id: 'approx',
      label: '大概（家人記憶，前後約 1–2 小時）',
      short: '時間約略',
      note: '年、月、日柱不受影響；但時柱與紫微命宮可能落在相鄰時辰。建議用「前後時辰對照」觀察哪個命宮描述更貼近你的日常習慣。'
    },
    {
      id: 'unknown',
      label: '不確定／尚未確認時辰',
      short: '時辰待確認',
      note: '目前先以輸入時間排盤參考。年、月、日柱與八字流日十神不受時辰影響；紫微十二宮位高度依賴時辰，建議確認出生時間後再細讀各宮。'
    }
  ];

  function getConfidenceSpec(id) {
    return BIRTH_TIME_CONFIDENCE.find(c => c.id === id) || BIRTH_TIME_CONFIDENCE[0];
  }

  /** 回傳前一個與後一個時辰（各偏移 ±2 小時）的 HH:MM 字串，供前後時辰對照 */
  function adjacentBirthTimes(birthTime) {
    const parts = String(birthTime || '12:00').split(':').map(Number);
    const hh = Number.isFinite(parts[0]) ? parts[0] : 12;
    const mm = Number.isFinite(parts[1]) ? parts[1] : 0;
    const fmt = h => String(((h % 24) + 24) % 24).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
    return {
      prev: fmt(hh - 2),
      current: fmt(hh),
      next: fmt(hh + 2)
    };
  }

  /* ---------- 紫微八字同向／分歧白話卡 ---------- */
  // 將八字十神與紫微宮位／四化對應到「日常節奏象限」，只做結構化觀察對照，不做吉凶或評分。
  const SHISHEN_RHYTHM = {
    '比肩': { axis: 'action', label: '自主推進', text: '偏向自己掌握步調、專注在手邊主線任務。' },
    '劫財': { axis: 'social', label: '互動協作', text: '偏向與人交流、討論分工或處理共同事務。' },
    '食神': { axis: 'reflect', label: '舒緩輸出', text: '偏向用從容節奏整理想法、創作或享受生活細節。' },
    '傷官': { axis: 'action', label: '表達突破', text: '偏向主動提出新看法、調整舊流程，思考較敏銳。' },
    '正財': { axis: 'order', label: '務實整理', text: '偏向按部就班處理日常事項、檢視時間與資源分配。' },
    '偏財': { axis: 'social', label: '彈性拓展', text: '偏向接觸多元資訊、靈活安排行程與人脈互動。' },
    '正官': { axis: 'order', label: '規範落實', text: '偏向重視承諾、進度與既有規則，適合把事情收斂到位。' },
    '七殺': { axis: 'action', label: '果斷應對', text: '偏向快速聚焦重點、處理有時間感或需要決斷的任務。' },
    '正印': { axis: 'reflect', label: '沉澱吸收', text: '偏向放慢步調、閱讀思考、整理內在能量與照顧自己。' },
    '偏印': { axis: 'reflect', label: '獨立觀察', text: '偏向保持安靜空間、從不同角度觀察細節與靈感。' }
  };

  const PALACE_AXIS = {
    '命宮': 'action', '官祿': 'action', '遷移': 'action',
    '兄弟': 'social', '夫妻': 'social', '僕役': 'social', '交友': 'social', '子女': 'social',
    '財帛': 'order', '田宅': 'order', '父母': 'order',
    '福德': 'reflect', '疾厄': 'reflect'
  };

  function dualSystemCompare(baziDay, ziweiDaily) {
    const ss = baziDay && baziDay.shiShen ? baziDay.shiShen : '';
    const baziMeta = SHISHEN_RHYTHM[ss] || { axis: 'order', label: '日常節奏', text: '以平常心觀察今天的互動與工作節奏。' };
    const pName = normalizePalaceName(ziweiDaily && ziweiDaily.palaceName);
    const pInfo = palaceInfo(pName);
    const zwAxis = PALACE_AXIS[pName] || 'order';
    const huaLu = ziweiDaily && ziweiDaily.mutagen && ziweiDaily.mutagen[0] ? ziweiDaily.mutagen[0] : '';
    const huaJi = ziweiDaily && ziweiDaily.mutagen && ziweiDaily.mutagen[3] ? ziweiDaily.mutagen[3] : '';

    const aligned = baziMeta.axis === zwAxis;
    const mode = aligned ? 'aligned' : 'divergent';
    const title = aligned ? '紫微 × 八字：今日同向觀察' : '紫微 × 八字：今日雙軌互補視角';
    const baziSummary = `八字流日見「${ss || '日常'}」（${baziMeta.label}）：${baziMeta.text}`;
    const ziweiSummary = `紫微流日命宮落在「${pName || '本命'}」（${pInfo.short}）${huaLu ? `，流日${huaLu}化祿` : ''}${huaJi ? `、${huaJi}化忌` : ''}。`;
    const synthesis = aligned
      ? `兩個系統今天都偏向「${baziMeta.label}」的節奏，行動方向相對一致，適合把注意力放在同一件核心事項上。`
      : `八字流日偏向「${baziMeta.label}」，而紫微流日把焦點帶到「${pInfo.short}」。兩者節奏不同，正好提醒你在推進事項之餘，也留一點空間照看「${pName || '對應宮位'}」相關的生活面向。`;
    const prompt = aligned
      ? '今天觀察提問：把心力集中在最重要的 1–2 件事上，晚上回頭看節奏是否順手？'
      : '今天觀察提問：當外在任務與內在關注拉扯時，哪一種步調讓你比較自在？';

    return { mode, title, baziSummary, ziweiSummary, synthesis, prompt };
  }

  /* ---------- 本機雙系統流日回測摘要 ---------- */
  function dualSystemBacktest(records, keysOf, todayDateStr, todayKeys) {
    const list = Array.isArray(records) ? records : [];
    const past = list.filter(r => r && r.date && r.date !== todayDateStr);
    const sameShiShen = [];
    const samePalace = [];
    const bothMatch = [];

    past.forEach(rec => {
      const k = keysOf(rec.date);
      if (!k) return;
      const hitSs = todayKeys && todayKeys.shiShen && k.shiShen === todayKeys.shiShen;
      const hitPal = todayKeys && todayKeys.ziweiPalace && k.ziweiPalace === todayKeys.ziweiPalace;
      const item = { date: rec.date, mood: rec.mood, energy: rec.energy, tags: rec.tags || [], note: rec.note || '', keys: k };
      if (hitSs) sameShiShen.push(item);
      if (hitPal) samePalace.push(item);
      if (hitSs && hitPal) bothMatch.push(item);
    });

    const summarize = items => {
      const moods = items.map(x => x.mood).filter(v => v != null);
      const energies = items.map(x => x.energy).filter(v => v != null);
      const tagCounts = new Map();
      items.forEach(x => x.tags.forEach(t => tagCounts.set(t, (tagCounts.get(t) || 0) + 1)));
      const topTags = [...tagCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(e => e[0]);
      return {
        count: items.length,
        avgMood: moods.length ? Number((moods.reduce((a, b) => a + b, 0) / moods.length).toFixed(1)) : null,
        avgEnergy: energies.length ? Number((energies.reduce((a, b) => a + b, 0) / energies.length).toFixed(1)) : null,
        topTags,
        recent: items.slice(-3).reverse()
      };
    };

    return {
      totalPastRecords: past.length,
      sameShiShen: summarize(sameShiShen),
      samePalace: summarize(samePalace),
      bothMatch: summarize(bothMatch)
    };
  }

  /* ---------- 流年／流月時間軸 ---------- */
  function buildTimeline(astrolabe, baseDate, selectedYear, selectedMonth) {
    const ref = baseDate instanceof Date ? baseDate : new Date();
    const baseYear = ref.getFullYear();
    const selY = Number(selectedYear) || baseYear;
    const selM = Number(selectedMonth) || (ref.getMonth() + 1);

    const years = [];
    for (let y = baseYear - 2; y <= baseYear + 5; y++) {
      const h = astrolabe.horoscope(new Date(y, 5, 15, 12, 0, 0));
      const pal = astrolabe.palaces[h.yearly.index];
      years.push({
        year: y,
        ganZhi: h.yearly.heavenlyStem + h.yearly.earthlyBranch,
        palaceIndex: h.yearly.index,
        palaceName: pal ? pal.name : '',
        mutagen: (h.yearly.mutagen || []).slice(),
        active: y === selY,
        isCurrent: y === baseYear
      });
    }

    const months = [];
    for (let m = 1; m <= 12; m++) {
      const h = astrolabe.horoscope(new Date(selY, m - 1, 15, 12, 0, 0));
      const pal = astrolabe.palaces[h.monthly.index];
      months.push({
        year: selY,
        month: m,
        label: m + '月',
        ganZhi: h.monthly.heavenlyStem + h.monthly.earthlyBranch,
        palaceIndex: h.monthly.index,
        palaceName: pal ? pal.name : '',
        mutagen: (h.monthly.mutagen || []).slice(),
        active: m === selM,
        isCurrent: selY === baseYear && m === (ref.getMonth() + 1)
      });
    }

    return { selectedYear: selY, selectedMonth: selM, years, months };
  }

  function allGlossaryStrings() {
    const out = [];
    Object.values(PALACE_GLOSSARY).forEach(v => { out.push(v.short, v.plain); });
    Object.values(STAR_GLOSSARY).forEach(v => out.push(v));
    Object.values(MUTAGEN_GLOSSARY).forEach(v => { out.push(v.name, v.short, v.plain); });
    BIRTH_TIME_CONFIDENCE.forEach(v => { out.push(v.label, v.short, v.note); });
    Object.values(SHISHEN_RHYTHM).forEach(v => { out.push(v.label, v.text); });
    return out;
  }

  return {
    sanFangSiZheng,
    PALACE_GLOSSARY,
    STAR_GLOSSARY,
    MUTAGEN_GLOSSARY,
    BIRTH_TIME_CONFIDENCE,
    normalizePalaceName,
    palaceInfo,
    starInfo,
    mutagenInfo,
    getConfidenceSpec,
    adjacentBirthTimes,
    dualSystemCompare,
    dualSystemBacktest,
    buildTimeline,
    allGlossaryStrings
  };
})();

if (typeof window !== 'undefined') window.ZiweiAdvanced = ZiweiAdvanced;
if (typeof module !== 'undefined' && module.exports) module.exports = ZiweiAdvanced;
