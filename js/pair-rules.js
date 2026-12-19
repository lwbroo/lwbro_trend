/*
 * pair-rules.js — 八字合盤分類表。
 * 等級由類別組合依序對上，不加總成分數。權重與映射尚未經懂八字的人審過。
 */
const PairRules = (() => {
  'use strict';

  const LIU_HE = [['子', '丑'], ['寅', '亥'], ['卯', '戌'], ['辰', '酉'], ['巳', '申'], ['午', '未']];
  const LIU_CHONG = [['子', '午'], ['丑', '未'], ['寅', '申'], ['卯', '酉'], ['辰', '戌'], ['巳', '亥']];
  const SAN_HE = [['申', '子', '辰'], ['寅', '午', '戌'], ['亥', '卯', '未'], ['巳', '酉', '丑']];
  const XING_GROUPS = [['寅', '巳', '申'], ['丑', '戌', '未']];
  const XING_PAIR = [['子', '卯']];
  const ZI_XING = ['辰', '午', '酉', '亥'];
  const LIU_HAI = [['子', '未'], ['丑', '午'], ['寅', '巳'], ['卯', '辰'], ['申', '亥'], ['酉', '戌']];
  const GAN_HE = [['甲', '己'], ['乙', '庚'], ['丙', '辛'], ['丁', '壬'], ['戊', '癸']];

  const SHENG = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
  const KE = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };

  const HIDDEN_WEIGHTS = [0.6, 0.3, 0.15];

  const LEVELS = ['很貼近', '頗契合', '平順', '需磨合', '差異較大'];

  const GRADE_RULES = [
    { id: 'close-he', level: '很貼近', when: { r2: ['liuhe'], r1: ['same', 'a_sheng_b', 'b_sheng_a'] }, reason: '日支相合，五行又往同一個方向。' },
    { id: 'day-he', level: '頗契合', when: { r2: ['liuhe'] }, reason: '日支有相合，相處時容易自然靠近。' },
    { id: 'stem-he', level: '頗契合', when: { r3: ['he'], r1: ['same', 'a_sheng_b', 'b_sheng_a'] }, reason: '日干相合，五行沒有互相牽制。' },
    { id: 'both-pull', level: '差異較大', when: { r1: ['a_ke_b', 'b_ke_a'], r4: ['duili'] }, reason: '五行互相牽制，年支又呈對立，步調差比較多。' },
    { id: 'day-pull', level: '需磨合', when: { r2: ['duili'] }, reason: '日支呈對立，節奏容易互相拉扯。' },
    { id: 'day-friction', level: '需磨合', when: { r2: ['xing', 'hai'] }, reason: '日支有刑或害的傳統分類，小事比較容易卡住。' },
    { id: 'stem-pull', level: '需磨合', when: { r1: ['a_ke_b', 'b_ke_a'] }, reason: '五行互相牽制，適合先把期待講明白。' },
    { id: 'year-he', level: '頗契合', when: { r4: ['sanhe', 'liuhe'] }, reason: '年支有相合的傳統分類，背景節奏比較近。' },
    { id: 'default', level: '平順', when: {}, reason: '沒有特別強的相合或對立，日常看怎麼配合。' }
  ];

  const MONTH_TONE = {
    tense: ['正官', '七殺', '傷官', '劫財'],
    smooth: ['正印', '偏印', '比肩', '食神']
  };

  function pairIn(list, a, b) {
    return list.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
  }

  function isSanhe(a, b) {
    return SAN_HE.some(g => g.includes(a) && g.includes(b) && a !== b);
  }

  function isXing(a, b) {
    if (a === b && ZI_XING.includes(a)) return true;
    if (pairIn(XING_PAIR, a, b)) return true;
    return XING_GROUPS.some(g => g.includes(a) && g.includes(b) && a !== b);
  }

  function branchRelation(a, b) {
    if (pairIn(LIU_HE, a, b)) return 'liuhe';
    if (pairIn(LIU_CHONG, a, b)) return 'duili';
    if (isSanhe(a, b)) return 'sanhe';
    if (isXing(a, b)) return 'xing';
    if (pairIn(LIU_HAI, a, b)) return 'hai';
    return 'none';
  }

  function zodiacRelation(a, b) {
    if (pairIn(LIU_HE, a, b)) return 'liuhe';
    if (pairIn(LIU_CHONG, a, b)) return 'duili';
    if (isSanhe(a, b)) return 'sanhe';
    return 'none';
  }

  function stemHe(a, b) {
    return pairIn(GAN_HE, a, b) ? 'he' : 'none';
  }

  function elementRelation(elementA, elementB) {
    if (elementA === elementB) return 'same';
    if (SHENG[elementA] === elementB) return 'a_sheng_b';
    if (SHENG[elementB] === elementA) return 'b_sheng_a';
    if (KE[elementA] === elementB) return 'a_ke_b';
    if (KE[elementB] === elementA) return 'b_ke_a';
    return 'none';
  }

  function gradeFrom(rel) {
    for (const rule of GRADE_RULES) {
      const keys = Object.keys(rule.when);
      const ok = keys.every(k => rule.when[k].includes(rel[k]));
      if (ok) return { id: rule.id, level: rule.level, reason: rule.reason };
    }
    const last = GRADE_RULES[GRADE_RULES.length - 1];
    return { id: last.id, level: last.level, reason: last.reason };
  }

  function monthTone(godA, godB) {
    if (MONTH_TONE.tense.includes(godA) || MONTH_TONE.tense.includes(godB)) return '需多溝通';
    if (MONTH_TONE.smooth.includes(godA) && MONTH_TONE.smooth.includes(godB)) return '順';
    return '平';
  }

  return {
    LIU_HE, LIU_CHONG, SAN_HE, GAN_HE, HIDDEN_WEIGHTS, LEVELS, GRADE_RULES, MONTH_TONE,
    branchRelation, zodiacRelation, stemHe, elementRelation, gradeFrom, monthTone, isXing
  };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = PairRules;
