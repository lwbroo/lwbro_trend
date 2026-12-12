/*
 * forbidden.js — 合盤對外文字的禁用詞。命中即失敗（測試在建置前跑）。
 * 免責句必須寫明「不構成醫療…建議」，這兩句整句放行，其餘文字仍掃描。
 */
const Forbidden = (() => {
  'use strict';

  const TERMS = [
    '一定', '財運', '限時', '倒數', '評分', '星數', '排名', '注定', '該不該分手', '該不該結婚', '保證', '絕對', '準確率', '準確', '百分之', '科學',
    '一定會', '必然', '大凶', '大吉', '災難', '血光', '死亡',
    '改運', '開運', '化煞', '符咒', '拜斗',
    '醫療', '診斷', '疾病', '治療', '處方', '生育',
    '投資', '發財', '股票', '理財',
    '應該分手', '趕快分手', '必須離婚', '應該離婚', '必須結婚', '趕快結婚', '應該結婚',
    '限時優惠', '再不買', '最後機會',
    '剋', '克制', '相克', '相剋', '沖', '冲'
  ];

  function allowlist() {
    try {
      const copy = typeof IapConfig !== 'undefined' ? IapConfig.copy : require('./iap-config.js').copy;
      return [copy.reportDisclaimer, copy.previewDisclaimer];
    } catch (e) {
      return [];
    }
  }

  function scan(strings) {
    const allow = allowlist();
    const hits = [];
    (strings || []).forEach(raw => {
      let text = String(raw == null ? '' : raw);
      allow.forEach(sentence => {
        if (sentence) text = text.split(sentence).join('');
      });
      if (!text.trim()) return;
      TERMS.forEach(term => {
        if (text.includes(term)) hits.push({ term, sample: text.slice(0, 80) });
      });
      if (/%/.test(text) || /\d+\s*分/.test(text) || /準確率/.test(text)) {
        hits.push({ term: 'score', sample: text.slice(0, 80) });
      }
    });
    return hits;
  }

  return { TERMS, scan };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Forbidden;
