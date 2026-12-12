const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

// 走過真實事件綁定、表單、結果與分享流程；canvas 本身由純版面測試驗證。
async function ui() {
  const listeners = {}, tracks = [], shared = [], draws = [], reports = [];
  const root = { innerHTML: '' }, toggle = { checked: false };
  let currentAccess = { plus: false, monthly: false, lifetime: false };
  const canvas = { width: 1080, height: 1528, toBlob: (cb, type) => cb(new Blob(['local-image'], { type })) };
  const person = { nickname: '虛構暱稱', birthDate: '1988-03-04', birthTime: '08:00', gender: '男' };
  const result = { ok: true, grade: { level: '平順' }, missingTime: false, relationLabel: '朋友' };
  const ctx = vm.createContext({
    console, Blob, File, Uint8Array, Date, setTimeout, clearTimeout,
    URL: { createObjectURL: () => 'blob:local', revokeObjectURL() {} },
    navigator: { canShare: () => true, share: async data => shared.push(data) },
    document: {
      getElementById: id => id === 'pair-root' ? root : (id === 'pair-share-nickname' ? toggle : null),
      addEventListener: (name, fn) => { listeners[name] = fn; }
    },
    window: { addEventListener() {} },
    IapConfig: { pair: { relationTypes: [{ id: 'general', label: '未指定' }, { id: 'friend', label: '朋友' }] }, freePersonLimit: 3, lateZi: { defaultMode: 'same-day', modes: [] }, copy: { unavailable: '尚未開放購買' } },
    Engine: { setLateZiMode() {} },
    Store: { getProfile: () => ({ ...person, name: '本人' }) },
    PairStore: { limitLabel: () => '免費最多 3 位（含本人）', browser: { list: () => [], canAdd: () => ({ ok: true }), getLateZi: () => 'same-day', counterLabel: () => '1 / 3', history: () => [] } },
    PairEvents: { browser: { track: (name, attrs) => tracks.push({ name, attrs }) } },
    Pair: { validateBirth: () => ({ ok: true }), analyze: () => result },
    PairForm: { afterValidation: () => ({ ok: true, draft: null, banner: '' }) },
    PairRender: {
      esc: s => String(s || ''), can: (a, feature) => !!(a.plus && (a.monthly || a.lifetime)),
      renderResultHTML: () => '<article>預覽</article>', renderPaywallHTML: () => '<article>尚未開放購買</article>',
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
  function click(action) {
    const button = { dataset: { action }, closest: () => root };
    listeners.click({ target: { closest: () => button }, preventDefault() {} });
    return flush();
  }
  await click('start');
  const fields = { relationType: { value: 'friend' }, nickname: { value: person.nickname }, date: { value: person.birthDate }, time: { value: person.birthTime }, unknown: { checked: false }, consent: { checked: true }, save: { checked: false } };
  listeners.submit({ target: { id: 'pair-form', elements: fields, querySelector: () => ({ value: '男' }) }, preventDefault() {} });
  await flush();
  return { root, toggle, tracks, shared, draws, reports, click, setAccess: a => { currentAccess = a; } };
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
