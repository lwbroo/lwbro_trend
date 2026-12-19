/*
 * pair-events.js — 合盤事件只記本機計數與白名單屬性，不上傳。
 */
const PairEvents = (() => {
  'use strict';

  const ALLOWED = {
    pair_tab_open: [],
    pair_start: [],
    pair_second_profile_saved: ['saved'],
    pair_consent_checked: [],
    pair_preview_shown: ['grade', 'missingTime'],
    pair_preview_shared: [],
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
    pair_deleted_all: []
  };

  function create(storage, options) {
    const ns = (options && options.namespace) ? '.' + options.namespace : ((typeof window !== 'undefined' && window.ZWBZ_NAMESPACE) ? '.' + window.ZWBZ_NAMESPACE : '');
    const key = 'zwbz.pair.events' + ns;
    function read() {
      try { return JSON.parse(storage.getItem(key) || '{"counts":{},"last":{}}'); }
      catch (e) { return { counts: {}, last: {} }; }
    }
    function track(name, attrs) {
      const allow = ALLOWED[name];
      if (!allow) return null;
      const clean = {};
      allow.forEach(k => {
        if (attrs && attrs[k] != null) clean[k] = attrs[k];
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
  return { ALLOWED, create, browser };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = PairEvents;
