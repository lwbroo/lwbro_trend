/*
 * pair-store.js — 合盤對象只存在本機。不上傳、不進雲端同步。
 * 免費上限含本人共 3 位（本人佔 1，另外最多 2 位）。Plus 不限。
 */
const PairStore = (() => {
  'use strict';

  function limitLabel(config) {
    const c = config || (typeof IapConfig !== 'undefined' ? IapConfig : require('./iap-config.js')).freeLimit;
    return c.countsSelf ? '免費最多 ' + c.value + ' 位（含本人）' : '免費最多保存 ' + c.value + ' 位對方';
  }
  function relationType(type) {
    const config = typeof IapConfig !== 'undefined' ? IapConfig : require('./iap-config.js');
    return config.pair.relationTypes.some(t => t.id === type) ? type : 'general';
  }
  function create(storage, options) {
    const opt = options || {};
    const ns = opt.namespace ? '.' + opt.namespace : ((typeof window !== 'undefined' && window.ZWBZ_NAMESPACE) ? '.' + window.ZWBZ_NAMESPACE : '');
    const keys = {
      people: 'zwbz.pairs' + ns,
      history: 'zwbz.pairs.history' + ns,
      lateZi: 'zwbz.pair.lateZi' + ns,
      events: 'zwbz.pair.events' + ns,
      monthSeen: 'zwbz.pair.monthSeen' + ns,
      access: 'zwbz.pair.access' + ns
    };
    const config = typeof IapConfig !== 'undefined' ? IapConfig : require('./iap-config.js');
    const limitConfig = typeof opt.freeLimit === 'number' ? { value: opt.freeLimit, countsSelf: true } : (opt.freeLimit || config.freeLimit);
    const freeLimit = limitConfig.value;
    const plusLimit = typeof opt.plusLimit === 'number' ? opt.plusLimit : ((config.plusLimit && config.plusLimit.value) || 100);
    const defaultMode = opt.defaultMode || (typeof IapConfig !== 'undefined' ? IapConfig.lateZi.defaultMode : 'same-day');

    function read(key, fallback) {
      try {
        const raw = storage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
      } catch (e) { return fallback; }
    }
    function write(key, value) {
      storage.setItem(key, JSON.stringify(value));
    }
    function hasSelf() { return opt.hasSelf ? !!opt.hasSelf() : false; }
    function hasPlus() { return opt.hasPlus ? !!opt.hasPlus() : false; }
    function list() {
      const rows = read(keys.people, []);
      return Array.isArray(rows) ? rows.map(p => ({...p, relationType: relationType(p.relationType)})) : [];
    }
    function used() { return (limitConfig.countsSelf && hasSelf() ? 1 : 0) + list().length; }

    function canAdd() {
      if (!hasSelf()) return { ok: false, code: 'need-self', used: used(), limit: freeLimit };
      const n = used();
      if (hasPlus()) {
        if (n >= plusLimit) return { ok: false, code: 'plus-limit', used: n, limit: plusLimit };
        return { ok: true, used: n, limit: plusLimit };
      }
      if (n >= freeLimit) return { ok: false, code: 'limit', used: n, limit: freeLimit };
      return { ok: true, used: n, limit: freeLimit };
    }

    function validate(person) {
      if (opt.validate) return opt.validate(person);
      if (typeof Pair !== 'undefined' && Pair.validateBirth) return Pair.validateBirth(person, opt.now || new Date());
      if (!person || !person.birthDate) return { ok: false, message: '請填寫出生日期' };
      return { ok: true };
    }

    function add(person) {
      const gate = canAdd();
      if (!gate.ok) return gate;
      const check = validate(person);
      if (!check.ok) return { ok: false, code: 'invalid', message: check.message };
      const row = {
        id: person.id || ('p_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8)),
        nickname: String(person.nickname || '').slice(0, 20),
        relationType: relationType(person.relationType),
        birthDate: person.birthDate,
        birthTime: person.unknownTime ? null : person.birthTime,
        unknownTime: !!person.unknownTime,
        gender: person.gender,
        createdAt: new Date().toISOString()
      };
      const people = list();
      people.push(row);
      write(keys.people, people);
      return { ok: true, person: row, used: used(), limit: hasPlus() ? plusLimit : freeLimit };
    }

    function update(id, person) {
      const check = validate(person);
      if (!check.ok) return { ok: false, code: 'invalid', message: check.message };
      const people = list();
      const idx = people.findIndex(p => p.id === id);
      if (idx < 0) return { ok: false, code: 'missing' };
      people[idx] = {
        ...people[idx],
        nickname: String(person.nickname || '').slice(0, 20),
        relationType: relationType(person.relationType),
        birthDate: person.birthDate,
        birthTime: person.unknownTime ? null : person.birthTime,
        unknownTime: !!person.unknownTime,
        gender: person.gender
      };
      write(keys.people, people);
      return { ok: true, person: people[idx] };
    }

    function remove(id) {
      write(keys.people, list().filter(p => p.id !== id));
      write(keys.history, history().filter(h => h.personId !== id));
      const seen=read(keys.monthSeen,{});delete seen[id];write(keys.monthSeen,seen);
      return { ok: true, used: used() };
    }

    function history() {
      const rows = read(keys.history, []);
      return Array.isArray(rows) ? rows : [];
    }

    function addHistory(entry) {
      const rows = history();
      rows.push({
        id: 'h_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        personId: entry.personId || '',
        gradeLevel: entry.gradeLevel || '',
        missingTime: !!entry.missingTime,
        at: new Date().toISOString()
      });
      write(keys.history, rows.slice(-100));
    }

    function getLateZi() {
      try {
        const v = storage.getItem(keys.lateZi);
        if (v === 'next-day' || v === 'same-day') return v;
      } catch (e) { /* 壞掉就用預設 */ }
      return defaultMode;
    }
    function setLateZi(mode) {
      if (mode !== 'next-day' && mode !== 'same-day') return getLateZi();
      storage.setItem(keys.lateZi, mode);
      return mode;
    }

    function counterLabel() {
      if (hasPlus()) return '已存 ' + used() + ' / ' + plusLimit + ' 位';
      return used() + ' / ' + freeLimit;
    }

    function isNewMonth(personId, key) { return !!personId && read(keys.monthSeen,{})[personId] !== key; }
    function markMonthSeen(personId, key) {
      if (!personId || !/^\d{4}-\d{2}$/.test(key)) return;
      const seen=read(keys.monthSeen,{});seen[personId]=key;write(keys.monthSeen,seen);
    }
    function clearAllPairData() {
      Object.values(keys).forEach(key => storage.removeItem(key));
      const qaKey = 'zwbz.aiQa.history' + ns;
      try {
        const records = JSON.parse(storage.getItem(qaKey) || '[]');
        const remaining = records.filter(row => row.scope !== 'pair');
        if (remaining.length) storage.setItem(qaKey, JSON.stringify(remaining));
        else storage.removeItem(qaKey);
      } catch (e) { storage.removeItem(qaKey); }
      if (typeof window !== 'undefined') window.dispatchEvent(new Event('zwbz-pairs-cleared'));
    }

    function dump() {
      const out = {};
      Object.keys(keys).forEach(name => {
        const raw = storage.getItem(keys[name]);
        if (raw != null) out[keys[name]] = raw;
      });
      return out;
    }

    return {
      isNewMonth, markMonthSeen, keys, list, used, canAdd, add, update, remove, get: id => list().find(p => p.id === id) || null,
      history, addHistory, getLateZi, setLateZi, counterLabel, clearAllPairData, dump
    };
  }

  const browser = (typeof localStorage !== 'undefined')
    ? create(localStorage, {
      hasSelf: () => !!(typeof Store !== 'undefined' && Store.getProfile && Store.getProfile()),
      hasPlus: () => !!(typeof PairPurchases !== 'undefined' && PairPurchases.snapshot && PairPurchases.snapshot().access.plus)
    })
    : null;

  return { create, browser, limitLabel, relationType };
})();

if (typeof window !== 'undefined') window.PairStore = PairStore;
if (typeof module !== 'undefined' && module.exports) module.exports = PairStore;
