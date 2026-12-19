const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

// 走過真實事件綁定、表單、結果與分享流程；canvas 本身由純版面測試驗證。
async function ui() {
  const listeners = {}, tracks = [], shared = [], draws = [], reports = [], seen = [], analysisCalls = [], rendered = [];
  let badgeRemovals = 0, tabClicks = 0, analysisMonth = '2026-12', activePanel = false;
  const root = { innerHTML: '' }, toggle = { checked: false };
  let currentAccess = { plus: false, monthly: false, lifetime: false };
  const canvas = { width: 1080, height: 1528, toBlob: (cb, type) => cb(new Blob(['local-image'], { type })) };
  const person = { nickname: '虛構暱稱', birthDate: '1988-03-04', birthTime: '08:00', gender: '男' };
  const result = { ok: true, grade: { level: '平順' }, missingTime: false, relationLabel: '朋友', months: [{ key: '2026-12' }] };
  const ctx = vm.createContext({
    console, Blob, File, Uint8Array, Date, setTimeout, clearTimeout,
    URL: { createObjectURL: () => 'blob:local', revokeObjectURL() {} },
    navigator: { canShare: () => true, share: async data => shared.push(data) },
    document: {
      visibilityState: 'visible', hidden: false,
      getElementById: id => id === 'pair-root' ? root : (id === 'pair-share-nickname' ? toggle : (id === 'tab-pair' ? { classList: { contains: name => name === 'active' && activePanel } } : null)),
      addEventListener: (name, fn) => { listeners[name] = fn; },
      querySelector: selector => selector === '[data-tab="pair"]' ? { click: () => { tabClicks += 1; } } : null
    },
    window: { addEventListener() {} },
    IapConfig: { pair: { relationTypes: [{ id: 'general', label: '未指定' }, { id: 'friend', label: '朋友' }] }, freePersonLimit: 3, lateZi: { defaultMode: 'same-day', modes: [] }, copy: { unavailable: '尚未開放購買' } },
    Engine: { setLateZiMode() {} },
    Store: { getProfile: () => ({ ...person, name: '本人' }) },
    PairStore: { limitLabel: () => '免費最多 3 位（含本人）', browser: { list: () => [], canAdd: () => ({ ok: true }), getLateZi: () => 'same-day', counterLabel: () => '1 / 3', history: () => [], get: id => id === 'p_fixture' ? { ...person, id, relationType: 'friend' } : null, addHistory() {}, isNewMonth: (id, key) => !seen.some(item => item.id === id && item.key === key), markMonthSeen: (id, key) => seen.push({ id, key }) } },
    PairEvents: { browser: { track: (name, attrs) => tracks.push({ name, attrs }) } },
    Pair: { validateBirth: () => ({ ok: true }), analyze: (self, other, options) => { analysisCalls.push({ self, other, options }); return { ...result, months: [{ key: analysisMonth }] }; } },
    PairForm: { ...require('../js/pair-form.js'), afterValidation: () => ({ ok: true, draft: null, banner: '' }) },
    PairRender: {
      esc: s => String(s || ''), can: require('../js/pair-render.js').can,
      renderResultHTML: r => { rendered.push(r); return '<article>預覽 ' + r.months[0].key + (r.newMonth ? ' 本月流月已更新' : '') + '</article>'; }, renderPaywallHTML: () => '<article>尚未開放購買</article>',
      composeScreen: (state, chunks) => chunks[state.view] + (state.paywall ? chunks.paywall : '')
    },
    PairPurchases: { init: async () => {}, snapshot: () => ({ access: currentAccess, configured: false, native: false }), paywall: () => ({}), loadOfferings: async () => {} },
    PairExport: {
      drawPreview: (r, options) => { draws.push(options); return canvas; },
      filename: format => 'ziweibazi-pair-' + (format === 'preview' ? 'preview.png' : 'report.' + format),
      drawReportPages: (r, access) => { reports.push(access); return [canvas, canvas]; },
      buildJpegPdfPages: pages => { assert.equal(pages.length, 2); return new Uint8Array([1, 2]); },
      joinPages: pages => { assert.equal(pages.length, 2); return canvas; }
    }
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/pair-ui.js'), 'utf8') + '\nPairUI.boot();', ctx);
  const flush = () => new Promise(resolve => setImmediate(resolve));
  await flush();
  function click(action, id, outside) {
    const button = { dataset: { action, id }, closest: () => outside ? null : root };
    listeners.click({ target: { closest: () => button }, preventDefault() {} });
    return flush();
  }
  await click('start');
  const fields = { relationType: { value: 'friend' }, nickname: { value: person.nickname }, date: { value: person.birthDate }, time: { value: person.birthTime }, unknown: { checked: false }, consent: { checked: true }, save: { checked: false } };
  listeners.submit({ target: { id: 'pair-form', elements: fields, querySelector: () => ({ value: '男' }) }, preventDefault() {} });
  await flush();
  return { root, toggle, tracks, shared, draws, reports, seen, rendered, analysisCalls, click,
    setAnalysisMonth: key => { analysisMonth = key; },
    onTabOpen: () => vm.runInContext('PairUI.onTabOpen()', ctx),
    visibility(state, active) { ctx.document.visibilityState = state; ctx.document.hidden = state !== 'visible'; activePanel = active; listeners.visibilitychange(); }, setAccess: a => { currentAccess = a; }, tabClicks: () => tabClicks, badgeRemovals: () => badgeRemovals,
    toggleDetails(attribute, options) {
      const opt = options || {};
      listeners.toggle({ target: { open: opt.open !== false, closest: () => opt.outside ? null : root, hasAttribute: attr => attr === attribute, dataset: { reportSection: opt.section || '' }, querySelector: () => ({ remove: () => { badgeRemovals += 1; } }) } });
    }
  };
}

test('分享 UI 預設隱藏暱稱，明確開啟後才交給圖卡且檔名不含暱稱', async () => {
  const app = await ui();
  assert.match(app.root.innerHTML, /預設顯示為「我們」/);
  assert.equal(/name="share-nickname" checked/.test(app.root.innerHTML), false);
  await app.click('share');
  assert.equal(app.draws[0].showNickname, false);
  assert.equal(app.draws[0].relationLabel, '朋友');
  app.toggle.checked = true;
  await app.click('share');
  assert.equal(app.draws[1].showNickname, true);
  assert.equal(app.draws[1].nickname, '虛構暱稱');
  app.shared.forEach(item => assert.equal(item.files[0].name, 'ziweibazi-pair-preview.png'));
  const events = app.tracks.filter(event => event.name === 'pair_preview_shared');
  assert.deepEqual(events.map(event => event.attrs.nickname), [false, true]);
});

test('免費匯出開啟來源 export 的付費牆，Plus 以當前方案產生多頁 PDF 與 PNG', async () => {
  const app = await ui();
  await app.click('export-pdf');
  assert.equal(app.reports.length, 0);
  assert.equal(app.tracks.some(event => event.name === 'paywall_shown' && event.attrs.source === 'export'), true);
  app.setAccess({ plus: true, monthly: false, lifetime: true });
  await app.click('export-pdf');
  assert.equal(app.reports[0].lifetime, true);
  assert.equal(app.shared[0].files[0].name, 'ziweibazi-pair-report.pdf');
  app.setAccess({ plus: true, monthly: true, lifetime: false });
  await app.click('export-png');
  assert.equal(app.reports[1].monthly, true);
  assert.equal(app.shared[1].files[0].name, 'ziweibazi-pair-report.png');
  assert.deepEqual(app.tracks.filter(event => event.name === 'report_exported').map(event => event.attrs.format), ['pdf', 'png']);
});


test('每個付費牆入口記錄固定來源，設定入口可從合盤區外開啟', async () => {
  const app = await ui();
  for (const [action, source] of [['unlock', 'preview'], ['open-limit-paywall', 'limit'], ['export-locked', 'export'], ['report-lock', 'report-lock'], ['month-lock', 'month-lock'], ['settings-paywall', 'settings']]) {
    await app.click(action, null, action === 'settings-paywall');
    const event = app.tracks.filter(event => event.name === 'paywall_shown').at(-1);
    assert.equal(event.attrs.source, source, action);
    assert.match(app.root.innerHTML, /尚未開放購買/);
    await app.click('close-paywall');
  }
  assert.equal(app.tabClicks(), 1);
});

test('展開月卡才清除本機新月份標記，詳細與章節展開各記固定事件', async () => {
  const app = await ui();
  await app.click('pair', 'p_fixture');
  app.toggleDetails('data-month-card');
  assert.equal(app.seen.length, 0, '免費不能打開月卡');
  app.setAccess({ plus: true, monthly: false, lifetime: true });
  app.toggleDetails('data-month-card');
  assert.equal(app.seen.length, 0, '買斷不能打開月卡');
  app.setAccess({ plus: true, monthly: true, lifetime: false });
  app.toggleDetails('data-month-card', { open: false });
  app.toggleDetails('data-month-card', { outside: true });
  assert.equal(app.seen.length, 0, '關閉與區域外事件不記錄');
  app.toggleDetails('data-month-card');
  assert.deepEqual(app.seen, [{ id: 'p_fixture', key: '2026-12' }]);
  assert.equal(app.badgeRemovals(), 1);
  assert.equal(app.tracks.filter(event => event.name === 'month_card_opened').length, 1);
  app.toggleDetails('data-month-detail');
  app.toggleDetails('', { section: 'communication' });
  assert.equal(app.tracks.filter(event => event.name === 'month_detail_expanded').length, 1);
  assert.deepEqual(app.tracks.find(event => event.name === 'report_section_opened').attrs.section, 'communication');
});


test('持續開啟 App 跨交節後回到合盤會重算月份並顯示新月份標記', async () => {
  const app = await ui();
  await app.click('pair', 'p_fixture');
  app.setAccess({ plus: true, monthly: true, lifetime: false });
  app.toggleDetails('data-month-card');
  app.onTabOpen();
  assert.equal(app.rendered.at(-1).newMonth, false, '已展開的月份不重複提示');
  const before = app.rendered.at(-1);
  const calls = app.analysisCalls.length;
  app.setAnalysisMonth('2027-01');
  app.onTabOpen();
  const refreshed = app.rendered.at(-1);
  assert.equal(app.analysisCalls.length, calls + 1);
  assert.notEqual(refreshed, before, '重算必須取得新的分析結果');
  assert.equal(refreshed.months[0].key, '2027-01');
  assert.equal(refreshed.newMonth, true);
  assert.match(app.root.innerHTML, /2027-01 本月流月已更新/);
  assert.equal(app.analysisCalls.at(-1).options.now instanceof Date, true);
  assert.equal(app.analysisCalls.at(-1).options.lateZiMode, 'same-day');
  assert.equal(app.analysisCalls.at(-1).options.relationType, 'friend');
  assert.equal(app.seen.length, 1, '重算不自動標成已讀');
});

test('App 恢復可見且合盤分頁開啟才更新舊結果', async () => {
  const app = await ui();
  await app.click('pair', 'p_fixture');
  const before = app.analysisCalls.length;
  app.setAnalysisMonth('2027-01');
  app.visibility('hidden', true);
  app.visibility('visible', false);
  assert.equal(app.analysisCalls.length, before);
  app.visibility('visible', true);
  assert.equal(app.analysisCalls.length, before + 1);
  assert.equal(app.rendered.at(-1).months[0].key, '2027-01');
  assert.equal(app.rendered.at(-1).newMonth, true);
});
