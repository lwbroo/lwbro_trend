const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { Solar } = require('lunar-javascript');
const iztro = require('iztro');
global.Solar = Solar;
global.iztro = iztro;

const Engine = require('../js/engine.js');
const ZiweiAdvanced = require('../js/ziwei-advanced.js');
const Forbidden = require('../js/forbidden.js');
const IapConfig = require('../js/iap-config.js');
const PurchasesCore = require('../js/purchases-core.js');
const PairRender = require('../js/pair-render.js');
const PairStore = require('../js/pair-store.js');

test('P0-1 one-window fit 版面規則：無固定 min-width 680px、無橫向捲動、支援 container query 與宮位抽屜', () => {
  const css = fs.readFileSync(path.join(__dirname, '../css/style.css'), 'utf8');
  const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
  assert.equal(css.includes('min-width: 680px'), false);
  assert.equal(/#ziwei-board-wrap\s*\{[^}]*overflow-x:\s*auto/.test(css), false);
  assert.match(css, /container-type:\s*inline-size/);
  assert.match(css, /grid-template-columns:\s*repeat\(4,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(css, /:root\[data-theme="dark"\]/);
  assert.match(html, /id="palace-detail-sheet"/);
  assert.match(html, /id="toggle-natal-mutagen"/);
  assert.match(html, /id="ziwei-timeline-card"/);
  assert.match(html, /id="btn-theme-toggle"/);
  assert.match(html, /id="p-confidence"/);
});

test('P0-3 三方四正計算對十二宮皆精準對應本宮、對宮與三合兩宮', () => {
  for (let i = 0; i < 12; i++) {
    const sf = ZiweiAdvanced.sanFangSiZheng(i);
    assert.equal(sf.self, i);
    assert.equal(sf.opposite, (i + 6) % 12);
    assert.deepEqual(sf.trine, [(i + 4) % 12, (i + 8) % 12]);
    assert.equal(new Set(sf.all).size, 4);
  }
  // 驗證實盤：命宮(丑=11) 的三方四正為 命宮(11)、遷移(5)、官祿(3)、財帛(7)
  const sf11 = ZiweiAdvanced.sanFangSiZheng(11);
  assert.deepEqual(sf11.all, [11, 5, 3, 7]);
});

test('P0-2 白話術語涵蓋 12 宮、14 主星與四化，且零禁用詞', () => {
  const palaces = ['命宮', '兄弟', '夫妻', '子女', '財帛', '疾厄', '遷移', '僕役', '官祿', '田宅', '福德', '父母'];
  palaces.forEach(p => {
    const info = ZiweiAdvanced.palaceInfo(p);
    assert.ok(info.short.length >= 4, p);
    assert.ok(info.plain.length >= 12, p);
  });
  const majorStars = ['紫微', '天機', '太陽', '武曲', '天同', '廉貞', '天府', '太陰', '貪狼', '巨門', '天相', '天梁', '七殺', '破軍'];
  majorStars.forEach(s => assert.ok(ZiweiAdvanced.starInfo(s).length >= 10, s));
  ['祿', '權', '科', '忌'].forEach(m => {
    const info = ZiweiAdvanced.mutagenInfo(m);
    assert.ok(info && info.plain.length >= 10, m);
  });
  assert.deepEqual(Forbidden.scan(ZiweiAdvanced.allGlossaryStrings()), []);
});

test('差異化：出生時間可信度與前後時辰對照正確處理跨日邊界', () => {
  assert.equal(ZiweiAdvanced.getConfidenceSpec('approx').short, '時間約略');
  assert.equal(ZiweiAdvanced.getConfidenceSpec('unknown').short, '時辰待確認');
  assert.deepEqual(ZiweiAdvanced.adjacentBirthTimes('00:30'), { prev: '22:30', current: '00:30', next: '02:30' });
  assert.deepEqual(ZiweiAdvanced.adjacentBirthTimes('23:15'), { prev: '21:15', current: '23:15', next: '01:15' });
});

test('差異化：紫微八字同向／分歧白話卡與本機回測無禁用詞且無評分', () => {
  const profile = { birthDate: '1990-07-11', birthTime: '12:00', gender: '男' };
  const daily = Engine.daily(profile, new Date('2026-12-27T12:00:00'));
  const cmp = ZiweiAdvanced.dualSystemCompare(daily.bazi.day, daily.ziwei.daily);
  assert.ok(cmp.mode === 'aligned' || cmp.mode === 'divergent');
  assert.deepEqual(Forbidden.scan([cmp.title, cmp.baziSummary, cmp.ziweiSummary, cmp.synthesis, cmp.prompt]), []);

  const keysOf = Engine.createAnalyzer(profile);
  const todayKeys = keysOf('2026-12-27');
  const records = [
    { date: '2026-12-20', mood: 4, energy: 4, tags: ['工作順利'], note: '節奏順手' },
    { date: '2026-12-21', mood: 3, energy: 3, tags: ['壓力大'], note: '會議較多' },
    { date: '2026-12-27', mood: 5, energy: 4, tags: ['學習進步'], note: '今天' }
  ];
  const bt = ZiweiAdvanced.dualSystemBacktest(records, keysOf, '2026-12-27', todayKeys);
  assert.equal(bt.totalPastRecords, 2);
  assert.equal(typeof bt.sameShiShen.count, 'number');
  assert.equal(typeof bt.samePalace.count, 'number');
});

test('P1 流年／流月時間軸使用 iztro 即時計算 8 年與 12 個月', () => {
  const ast = Engine.ziweiNatal({ birthDate: '1990-07-11', birthTime: '12:00', gender: '男' });
  const tl = ZiweiAdvanced.buildTimeline(ast, new Date('2026-12-27T12:00:00'), 2027, 3);
  assert.equal(tl.years.length, 8);
  assert.equal(tl.months.length, 12);
  assert.equal(tl.years.find(y => y.active).year, 2027);
  assert.equal(tl.months.find(m => m.active).month, 3);
  tl.years.forEach(y => assert.ok(y.ganZhi.length === 2 && y.palaceName.length > 0));
  tl.months.forEach(m => assert.ok(m.ganZhi.length === 2 && m.palaceName.length > 0));
});

test('定價與門檻：Plus 99/月上限 100 位檔案，AI 199/月呈現但 flag OFF 不宣稱可用', () => {
  assert.equal(IapConfig.aiQa.enabled, false);
  assert.equal(IapConfig.products.monthly.referencePriceTwd, 99);
  assert.equal(IapConfig.products.aiMonthly.referencePriceTwd, 199);
  assert.equal(IapConfig.plusPersonLimit, 100);

  // Paywall 呈現 AI tier 但標示尚未啟用、無 AI 購買按鈕、不寫死價格
  const config = structuredClone(IapConfig);
  config.apiKeys = { ios: 'test_' + 'x'.repeat(20), android: '' };
  const model = PurchasesCore.paywallModel({
    config,
    storeProducts: {
      monthly: { priceString: '$99' },
      aiMonthly: { priceString: '$199' },
      lifetime: { priceString: '$599' }
    },
    native: true,
    online: true
  });
  const html = PairRender.renderPaywallHTML(model);
  assert.match(html, /data-plan-tier="ai-monthly"/);
  assert.match(html, /尚未啟用/);
  assert.equal(html.includes('data-action="buy-ai"'), false);
  assert.equal(html.includes('399'), false);
  assert.deepEqual(Forbidden.scan(IapConfig.products.monthly.includes.concat(IapConfig.products.aiMonthly.includes)), []);

  // Plus 100 人上限驗證（含本人 1 位 + 99 位對方 = 100，第 101 位拒絕）
  const mem = new Map();
  const storage = { getItem: k => mem.get(k) || null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) };
  const store = PairStore.create(storage, {
    namespace: 'cap100',
    hasSelf: () => true,
    hasPlus: () => true,
    validate: () => ({ ok: true })
  });
  for (let i = 1; i <= 99; i++) {
    assert.equal(store.add({ birthDate: '1991-01-01', nickname: 'p' + i }).ok, true);
  }
  assert.equal(store.counterLabel(), '已存 100 / 100 位');
  const blocked = store.add({ birthDate: '1991-01-01', nickname: 'overflow' });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.code, 'plus-limit');
  assert.equal(blocked.limit, 100);
});
