/*
 * pair-copy.js — 合盤對外句子。禁用詞掃描會把 allStrings() 全部跑過。
 */
const PairCopy = (() => {
  'use strict';
  const D = typeof PairRulesData !== 'undefined' ? PairRulesData : require('./pair-rules-data.js');

  function unwrap(v) {
    if (v && typeof v === 'object' && 'text' in v) return v.text;
    if (Array.isArray(v)) return v.map(unwrap);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k,x]) => [k,unwrap(x)]));
    return v;
  }
  function allDataStrings(v) {
    if (!v || typeof v !== 'object') return [];
    if ('text' in v) return [v.text];
    return Object.values(v).flatMap(allDataStrings);
  }


  const R1_LABEL = unwrap(D.sentences.R1_LABEL);
  const R2_LABEL = unwrap(D.sentences.R2_LABEL);
  const R4_LABEL = unwrap(D.sentences.R4_LABEL);
  const GOD_TEXT = unwrap(D.sentences.GOD_TEXT);
  const TONE_ADVICE = unwrap(D.sentences.TONE_ADVICE);
  const FRICTION = unwrap(D.sentences.FRICTION);
  const QUESTIONS = unwrap(D.sentences.QUESTIONS);
  const SAME_CHART = unwrap(D.sentences.SAME_CHART);
  const MISSING_TIME = unwrap(D.sentences.MISSING_TIME);
  const LET_STEP = unwrap(D.sentences.LET_STEP);

  function monthDetail(tone) { return unwrap(D.sentences.monthDetail[tone]); }
  function typed(type, key, fallback) {
    const group = D.sentences.relationTypes[type];
    return group && group[key] ? unwrap(group[key]) : fallback;
  }
  function configCopy() {
    if (typeof IapConfig !== 'undefined') return IapConfig.copy;
    return require('./iap-config.js').copy;
  }

  function disclaimer() { return configCopy().reportDisclaimer; }
  function previewDisclaimer() { return configCopy().previewDisclaimer; }

  function r1Line(code) {
    return D.sentences.templates['copy-0'].text + R1_LABEL[code] + D.sentences.templates['copy-1'].text;
  }

  function friction(r2, god) {
    if (FRICTION[r2]) return FRICTION[r2];
    if (god && FRICTION[god]) return FRICTION[god];
    return FRICTION.default;
  }

  function godSentence(name) {
    return D.sentences.templates['copy-2'].text + name + '」：' + (GOD_TEXT[name] || '');
  }

  function monthLine(label, tone) {
    return label + '：' + tone + '。' + (TONE_ADVICE[tone] || '');
  }

  function digestLine(label, tone) {
    return D.sentences.templates['copy-3'].text + label + D.sentences.templates['copy-4'].text + tone + '」。' + (TONE_ADVICE[tone] || '') + D.sentences.templates['copy-5'].text;
  }

  function elementLine(lowA, highA, complement) {
    const bits = [];
    if (lowA.length) bits.push(D.sentences.templates['copy-6'].text + lowA.join('、') + D.sentences.templates['copy-7'].text);
    if (highA.length) bits.push(highA.join('、') + D.sentences.templates['copy-8'].text);
    if (complement.length) bits.push(D.sentences.templates['copy-9'].text + complement.join('、') + D.sentences.templates['copy-10'].text);
    if (!bits.length) return D.sentences.templates['copy-11'].text;
    return bits.join('，') + D.sentences.templates['copy-12'].text;
  }

  function togetherLine(r1, r3, r4) {
    const bits = [];
    if (r1 === 'same' || r1 === 'a_sheng_b' || r1 === 'b_sheng_a') bits.push(R1_LABEL[r1]);
    if (r3 === 'he') bits.push(D.sentences.templates['copy-13'].text);
    if (r4 === 'liuhe' || r4 === 'sanhe') bits.push(D.sentences.templates['copy-14'].text + R4_LABEL[r4]);
    if (!bits.length) return D.sentences.templates['copy-15'].text;
    return D.sentences.templates['copy-16'].text + bits.join('、') + '。';
  }

  function talkLine(godA) {
    return D.sentences.templates['copy-17'].text + godSentence(godA);
  }
  function moneyLine(godA, godB) {
    if (godA === D.sentences.templates['copy-18'].text || godA === D.sentences.templates['copy-19'].text || godB === D.sentences.templates['copy-20'].text || godB === D.sentences.templates['copy-21'].text) {
      return D.sentences.templates['copy-22'].text;
    }
    return D.sentences.templates['copy-23'].text;
  }
  function homeLine(godA, godB) {
    const family = [D.sentences.templates['copy-24'].text, D.sentences.templates['copy-25'].text, D.sentences.templates['copy-26'].text, D.sentences.templates['copy-27'].text];
    if (family.includes(godA) || family.includes(godB)) {
      return D.sentences.templates['copy-28'].text;
    }
    return D.sentences.templates['copy-29'].text;
  }

  function rulesLine(lateZiLabel) {
    return D.sentences.templates['copy-30'].text + lateZiLabel + D.sentences.templates['copy-31'].text;
  }

  function allStrings() {
    const out = [disclaimer(), previewDisclaimer(), SAME_CHART, MISSING_TIME, LET_STEP];
    Object.keys(R1_LABEL).forEach(k => out.push(r1Line(k)));
    Object.keys(R2_LABEL).forEach(k => out.push(D.sentences.templates['copy-32'].text + R2_LABEL[k] + '。'));
    Object.keys(GOD_TEXT).forEach(k => out.push(godSentence(k)));
    Object.keys(FRICTION).forEach(k => out.push(FRICTION[k]));
    Object.keys(TONE_ADVICE).forEach(k => {
      out.push(monthLine(D.sentences.templates['copy-33'].text, k));
      out.push(digestLine(D.sentences.templates['copy-34'].text, k));
    });
    QUESTIONS.forEach(q => out.push(q));
    out.push(elementLine([D.sentences.templates['copy-35'].text], [D.sentences.templates['copy-36'].text], [D.sentences.templates['copy-37'].text]));
    out.push(elementLine([], [], []));
    out.push(togetherLine('same', 'he', 'sanhe'));
    out.push(togetherLine('a_ke_b', 'none', 'none'));
    out.push(talkLine(D.sentences.templates['copy-38'].text));
    out.push(moneyLine(D.sentences.templates['copy-39'].text, D.sentences.templates['copy-40'].text));
    out.push(moneyLine(D.sentences.templates['copy-41'].text, D.sentences.templates['copy-42'].text));
    out.push(homeLine(D.sentences.templates['copy-43'].text, D.sentences.templates['copy-44'].text));
    out.push(homeLine(D.sentences.templates['copy-45'].text, D.sentences.templates['copy-46'].text));
    out.push(rulesLine(D.sentences.templates['copy-47'].text));
    const rules = typeof PairRules !== 'undefined' ? PairRules : require('./pair-rules.js');
    rules.GRADE_RULES.forEach(r => out.push(r.reason));
    return out.concat(allDataStrings(D.sentences));
  }

  return {
    R1_LABEL, R2_LABEL, R4_LABEL, GOD_TEXT, TONE_ADVICE, FRICTION, QUESTIONS,
    SAME_CHART, MISSING_TIME, LET_STEP,
    monthDetail, typed, disclaimer, previewDisclaimer, r1Line, friction, godSentence, monthLine, digestLine,
    elementLine, togetherLine, talkLine, moneyLine, homeLine, rulesLine, allStrings
  };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = PairCopy;
