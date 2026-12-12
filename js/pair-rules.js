/*
 * pair-rules.js — 八字合盤分類表。
 * 等級由類別組合依序對上，不加總成分數。權重與映射尚未經懂八字的人審過。
 */
const PairRules = (() => {
  'use strict';
  const D = typeof PairRulesData !== 'undefined' ? PairRulesData : require('./pair-rules-data.js');


  const LIU_HE = D.tables.liuHe;
  const LIU_CHONG = D.tables.liuChong;
  const SAN_HE = D.tables.sanHe;
  const XING_GROUPS = D.tables.xingGroups;
  const XING_PAIR = D.tables.xingPair;
  const ZI_XING = D.tables.ziXing;
  const LIU_HAI = D.tables.liuHai;
  const GAN_HE = D.tables.ganHe;

  const SHENG = D.tables.sheng;
  const KE = D.tables.ke;

  const HIDDEN_WEIGHTS = D.tables.hiddenWeights;

  const LEVELS = D.tables.levels;

  const GRADE_RULES = D.gradeRules;

  const MONTH_TONE = D.tables.monthTone;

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

  function monthMatches(when, gods, branches) {
    return Object.entries(when).every(([key, values]) => {
      const pool = key.startsWith('god') ? gods : branches;
      return key.endsWith('Both') ? pool.every(v => values.includes(v)) : pool.some(v => values.includes(v));
    });
  }
  function monthTone(godA, godB, branchA, branchB) {
    const rule = D.monthRules.find(r => r.kind === 'tone' && monthMatches(r.when, [godA,godB], [branchA,branchB]));
    return rule ? rule.tone : '平';
  }
  function monthWatch(godA, godB, branchA, branchB) {
    const hits = D.monthRules.filter(r => r.kind === 'watch' && Object.keys(r.when).length && monthMatches(r.when,[godA,godB],[branchA,branchB])).slice(0,3);
    return (hits.length ? hits : D.monthRules.filter(r => r.kind === 'watch' && !Object.keys(r.when).length)).map(r => r.text);
  }

  return {
    LIU_HE, LIU_CHONG, SAN_HE, GAN_HE, HIDDEN_WEIGHTS, LEVELS, GRADE_RULES, MONTH_TONE,
    monthWatch, branchRelation, zodiacRelation, stemHe, elementRelation, gradeFrom, monthTone, isXing
  };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = PairRules;
