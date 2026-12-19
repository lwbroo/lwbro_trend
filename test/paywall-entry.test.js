const test = require('node:test');
const assert = require('node:assert/strict');
const PairForm = require('../js/pair-form.js');
const PairRender = require('../js/pair-render.js');

const paywall = '<section id="pair-paywall">合盤 Plus</section>';

function formChunk(nickname) {
  return '<form id="pair-form"><input name="nickname" value="' + nickname + '"></form>';
}

test('合盤首頁的看合盤 Plus 會打開付費牆，關掉後回到首頁', () => {
  const home = { view: 'home', paywall: false, draft: null, result: null };
  const opened = PairForm.openLimitPaywall(home, null);
  assert.equal(opened.view, 'home');
  assert.equal(opened.paywall, true);
  assert.equal(opened.paywallSource, 'limit');
  assert.equal(opened.draft, null);
  const html = PairRender.composeScreen(opened, {
    home: '<div id="pair-home">開始合盤</div>',
    form: formChunk('不該出現'),
    result: '<div data-result>',
    paywall
  });
  assert.match(html, /pair-home/);
  assert.match(html, /id="pair-paywall"/);
  assert.equal(html.includes('pair-form'), false);
  assert.equal(html.includes('data-result'), false);

  const closed = PairForm.closePaywall(opened);
  assert.equal(closed.view, 'home');
  assert.equal(closed.paywall, false);
  const back = PairRender.composeScreen(closed, {
    home: '<div id="pair-home">開始合盤</div>',
    paywall
  });
  assert.match(back, /pair-home/);
  assert.equal(back.includes('pair-paywall'), false);
});

test('新增表單的看合盤 Plus 會打開付費牆並保留草稿，關掉後回到表單', () => {
  const typed = {
    nickname: '小名',
    birthDate: '1992-03-15',
    birthTime: '14:00',
    unknownTime: false,
    gender: '女',
    consent: true,
    save: false
  };
  const form = { view: 'form', paywall: false, draft: null, result: null };
  const opened = PairForm.openLimitPaywall(form, typed);
  assert.equal(opened.view, 'form');
  assert.equal(opened.paywall, true);
  assert.equal(opened.draft.nickname, '小名');
  assert.equal(opened.draft.birthDate, '1992-03-15');
  assert.equal(opened.draft.consent, true);
  const html = PairRender.composeScreen(opened, {
    home: '<div id="pair-home">',
    form: formChunk(opened.draft.nickname),
    result: '<div data-result>',
    paywall
  });
  assert.match(html, /pair-form/);
  assert.match(html, /value="小名"/);
  assert.match(html, /id="pair-paywall"/);
  assert.equal(html.includes('pair-home'), false);

  const closed = PairForm.closePaywall(opened);
  assert.equal(closed.view, 'form');
  assert.equal(closed.paywall, false);
  assert.equal(closed.draft.nickname, '小名');
  const back = PairRender.composeScreen(closed, {
    form: formChunk(closed.draft.nickname),
    paywall
  });
  assert.match(back, /value="小名"/);
  assert.equal(back.includes('pair-paywall'), false);
});

test('報告鎖入口只有固定說明，買斷月訂提示預設隱藏且可由設定開啟', () => {
  const config = require('../js/iap-config.js');
  const result = {
    preview: { level: '平順', reason: '容易保留各自節奏。', wuxingLine: '五行傾向互相支持。', dayBranchLine: '日支關係：六合。', friction: '可以先對過時間安排。', disclaimer: config.copy.previewDisclaimer },
    report: [{ id: 'combo', title: '你們的組合', body: 'PRIVATE_REPORT_BODY' }],
    months: [{ key: '2026-12', label: '流月', startsOn: '節換月起', text: 'SUMMARY_ONLY', tone: '平', rhythm: 'PRIVATE_MONTH_DETAIL', goodFor: [], watchOuts: [], opener: 'PRIVATE_MONTH_OPENER' }]
  };
  const free = PairRender.renderResultHTML(result, { plus: false, monthly: false, lifetime: false });
  assert.match(free, /data-action="report-lock"/);
  assert.match(free, /解鎖後可以查看雙人相處章節/);
  for (const text of ['PRIVATE_REPORT_BODY', 'SUMMARY_ONLY', 'PRIVATE_MONTH_DETAIL', 'PRIVATE_MONTH_OPENER']) assert.equal(free.includes(text), false);
  assert.equal(config.showMonthUpsellForLifetime, false);
  const lifetimeAccess = { plus: true, monthly: false, lifetime: true };
  const quiet = PairRender.renderResultHTML(result, lifetimeAccess);
  assert.match(quiet, /SUMMARY_ONLY/);
  assert.equal(quiet.includes('data-action="month-lock"'), false);
  const previous = config.showMonthUpsellForLifetime;
  try {
    config.showMonthUpsellForLifetime = true;
    const upsell = PairRender.renderResultHTML(result, lifetimeAccess);
    assert.match(upsell, /data-action="month-lock"/);
    assert.equal(upsell.includes('PRIVATE_MONTH_DETAIL'), false);
    assert.equal(upsell.includes('PRIVATE_MONTH_OPENER'), false);
    const monthly = PairRender.renderResultHTML(result, { plus: true, monthly: true, lifetime: false });
    assert.equal(monthly.includes('data-action="month-lock"'), false);
    assert.match(monthly, /PRIVATE_MONTH_DETAIL/);
  } finally { config.showMonthUpsellForLifetime = previous; }
});
