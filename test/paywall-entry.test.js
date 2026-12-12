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
