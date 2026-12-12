const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { Solar } = require('lunar-javascript');
global.Solar = Solar;
const IapConfig = require('../js/iap-config.js');
const PurchasesCore = require('../js/purchases-core.js');
const Pair = require('../js/pair.js');
const PairRender = require('../js/pair-render.js');

const result = Pair.analyze(
  { birthDate: '1990-07-11', birthTime: '12:00', gender: '男', unknownTime: false },
  { birthDate: '2019-01-27', birthTime: '12:00', gender: '女', unknownTime: false },
  { lateZiMode: 'same-day', now: new Date('2026-12-12T12:00:00') }
);

test('未解鎖時 DOM 字串沒有完整報告', () => {
  const html = PairRender.renderResultHTML(result, { plus: false, monthly: false, lifetime: false });
  assert.match(html, /data-pair-preview/);
  assert.equal(html.includes('data-pair-report'), false);
  assert.equal(html.includes('五行互補'), false);
  assert.equal(html.includes('未來 12 個月'), false);
  assert.equal(html.includes('data-pair-digest'), false);
  assert.equal(html.includes('1990-07-11'), false);
  assert.match(html, /僅供參考與聊天話題/);
});

test('買斷看得到報告與 12 個月，看不到每月流月', () => {
  const html = PairRender.renderResultHTML(result, { plus: true, monthly: false, lifetime: true });
  assert.match(html, /data-pair-report/);
  assert.match(html, /五行互補/);
  assert.match(html, /未來 12 個月/);
  assert.equal(html.includes('data-pair-digest'), false);
  assert.match(html, /不構成醫療、財務、法律或感情決策的建議/);
});

test('月訂另外看得到本月流月', () => {
  const html = PairRender.renderResultHTML(result, { plus: true, monthly: true, lifetime: false });
  assert.match(html, /data-pair-digest/);
  assert.match(html, /本月流月運勢/);
});

test('付費牆寫出週期、自動續訂、取消方式與可設定連結', () => {
  const config = JSON.parse(JSON.stringify(IapConfig));
  config.apiKeys = { ios: 'appl_testkey1234', android: '' };
  config.links = {
    terms: 'https://example.com/terms',
    privacy: 'https://example.com/privacy',
    manageSubscriptions: 'https://example.com/manage'
  };
  const model = PurchasesCore.paywallModel({
    config,
    storeProducts: {
      monthly: { priceString: '$2.99' },
      lifetime: { priceString: '$19.99' }
    },
    native: true,
    online: true
  });
  const html = PairRender.renderPaywallHTML(model);
  assert.match(html, /\$2\.99/);
  assert.match(html, /\$19\.99/);
  assert.match(html, /1 個月/);
  assert.match(html, /自動續訂/);
  assert.match(html, /24 小時/);
  assert.match(html, /訂閱項目/);
  assert.match(html, /不會自動續訂/);
  assert.match(html, /https:\/\/example\.com\/terms/);
  assert.match(html, /https:\/\/example\.com\/privacy/);
  assert.match(html, /https:\/\/example\.com\/manage/);
  assert.match(html, /使用條款/);
  assert.match(html, /隱私權政策/);
  assert.match(html, /還原購買/);
  assert.equal(html.includes('69'), false);
  assert.equal(html.includes('599'), false);
  assert.equal(html.includes('290'), false);
  assert.equal(html.includes('NT$'), false);
});

test('未設定時付費牆是尚未開放購買，而且沒有購買按鈕', () => {
  const model = PurchasesCore.paywallModel({
    config: IapConfig,
    storeProducts: null,
    native: true,
    online: true
  });
  const html = PairRender.renderPaywallHTML(model);
  assert.match(html, /尚未開放購買/);
  assert.equal(html.includes('data-action="buy-monthly"'), false);
  assert.equal(html.includes('data-action="buy-lifetime"'), false);
  assert.match(html, /還原購買/);
});

test('畫面原始碼不寫死價格與 product id', () => {
  const files = [
    'js/pair-ui.js', 'js/pair-render.js', 'js/pair-export.js', 'js/pair-copy.js', 'js/pair-sections.js', 'js/pair-form.js', 'js/pair-rules-data.js', 'js/purchases.js', 'js/app.js', 'index.html', 'terms.html'
  ];
  const src = files.map(f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8')).join('\n');
  assert.equal(src.includes('NT$'), false);
  assert.equal(src.includes('com.lwbroo.ziweibazi.plus'), false);
  assert.equal(/\b290\b/.test(src), false);
  assert.equal(/\b599\b/.test(src), false);
  assert.equal(/\b69\b/.test(src), false);
  assert.equal(IapConfig.products.monthly.referencePriceTwd, 69);
  assert.equal(IapConfig.products.lifetime.referencePriceTwd, 599);
  assert.equal(IapConfig.entitlementId, 'ziweibazi_plus');
  assert.equal(IapConfig.offeringId, 'default');
});
