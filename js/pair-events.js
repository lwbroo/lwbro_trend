/*
 * pair-events.js — 合盤事件只記本機計數與白名單屬性，不上傳。
 */
const PairEvents = (() => {
  'use strict';

  const ALLOWED = {
    ai_qa_opened: ['scope'], ai_qa_asked: ['scope'],
    ai_qa_quota_exhausted: [], ai_qa_consent_given: [],
    pair_tab_open: [],
    pair_start: [],
    pair_second_profile_saved: ['saved'],
    pair_consent_checked: [],
    pair_preview_shown: ['grade', 'missingTime'],
    pair_preview_shared: ['nickname'],
    paywall_shown: ['source'],
    paywall_dismissed: [],
    purchase_started: ['product'],
    purchase_succeeded: ['product'],
    purchase_cancelled: ['product'],
    purchase_failed: ['product', 'errorClass'],
    restore_tapped: [],
    restore_succeeded: [],
    report_opened: ['plan'],
    report_exported: ['format'],
    profile_limit_hit: [],
    pair_deleted_all: [],
    pair_type_selected: ['type'],
    month_card_opened: [],
    month_detail_expanded: [],
    report_section_opened: ['section'],
    share_card_created: ['nickname']
  };

  // 屬性只接受固定代碼或布林值，避免把任意文字留在本機事件中。
  const VALUES = {
    scope: ['self', 'pair'],
    source: ['ai-qa', 'preview', 'limit', 'export', 'report-lock', 'month-lock', 'settings'],
    type: ['romantic', 'friend', 'family', 'work', 'general'],
    section: ['combo', 'together', 'stuck', 'aspects', 'elements', 'nayin', 'questions', 'rules',
      'strengths', 'elements-bidirectional', 'cross-pillars', 'gods', 'day-palace', 'cross', 'communication', 'conflict', 'repair', 'timing', 'home'],
    format: ['png', 'pdf'],
    product: ['monthly', 'lifetime'],
    plan: ['monthly', 'lifetime', 'plus'],
    grade: ['很貼近', '頗契合', '平順', '需磨合', '差異較大'],
    errorClass: ['failed', 'network', 'unavailable', 'pending', 'cancelled'],
    saved: [true, false],
    missingTime: [true, false],
    nickname: [true, false]
  };
  const FUNNEL = ['pair_start', 'pair_preview_shown', 'paywall_shown', 'purchase_succeeded', 'report_opened'];
  Object.values(VALUES).forEach(Object.freeze);
  Object.freeze(VALUES);

  function create(storage, options) {
    const ns = (options && options.namespace) ? '.' + options.namespace : ((typeof window !== 'undefined' && window.ZWBZ_NAMESPACE) ? '.' + window.ZWBZ_NAMESPACE : '');
    const key = 'zwbz.pair.events' + ns;
    function read() {
      try {
        const value = JSON.parse(storage.getItem(key) || '{}');
        if (value && value.counts && typeof value.counts === 'object' && value.last && typeof value.last === 'object') return value;
      } catch (e) { /* 壞掉的事件資料視為空表 */ }
      return { counts: {}, last: {} };
    }
    function track(name, attrs) {
      const allow = Object.prototype.hasOwnProperty.call(ALLOWED, name) ? ALLOWED[name] : null;
      if (!allow) return null;
      const clean = {};
      allow.forEach(k => {
        if (attrs && VALUES[k] && VALUES[k].includes(attrs[k])) clean[k] = attrs[k];
      });
      const all = read();
      all.counts[name] = (all.counts[name] || 0) + 1;
      all.last[name] = clean;
      try { storage.setItem(key, JSON.stringify(all)); } catch (e) { /* 記不下就不記 */ }
      return clean;
    }
    function snapshot() { return read(); }
    return { track, snapshot, key };
  }

  const browser = (typeof localStorage !== 'undefined') ? create(localStorage) : null;
  return { ALLOWED, VALUES, FUNNEL, create, browser };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = PairEvents;
