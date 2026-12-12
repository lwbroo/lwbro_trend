const test = require('node:test');
const assert = require('node:assert/strict');
const Events = require('../js/pair-events.js');
const Core = require('../js/purchases-core.js');
const Config = require('../js/iap-config.js');
function memory() { const m = new Map(); return { getItem:k=>m.get(k)||null, setItem:(k,v)=>m.set(k,String(v)) }; }
function configured() { const c = JSON.parse(JSON.stringify(Config)); c.apiKeys.ios = Array.from({length:20}, (_,i)=>String.fromCharCode(97+i%26)).join(''); return c; }

test('事件名稱和每個屬性值都只接受固定集合', () => {
  const events = Events.create(memory());
  assert.equal(Object.keys(Events.ALLOWED).length, 27);
  for (const source of Events.VALUES.source) assert.deepEqual(events.track('paywall_shown', {source}), {source});
  for (const type of Events.VALUES.type) assert.deepEqual(events.track('pair_type_selected', {type}), {type});
  for (const section of Events.VALUES.section) assert.deepEqual(events.track('report_section_opened', {section}), {section});
  for (const format of ['png','pdf']) assert.deepEqual(events.track('report_exported', {format}), {format});
  assert.deepEqual(events.track('pair_preview_shared', {nickname:true}), {nickname:true});
  assert.deepEqual(events.track('share_card_created', {nickname:false}), {nickname:false});
  assert.deepEqual(events.track('paywall_shown', {source:'unknown'}), {});
  assert.equal(events.track('unknown', {}), null);
  assert.equal(events.track('constructor', {}), null);
  assert.equal(events.track('__proto__', {}), null);
});

test('亂傳人名生辰價格與物件被丟棄，但事件計數保留', () => {
  const mem = memory(); const events = Events.create(mem);
  const fake = ['虛構暱稱', '1987-03-04', '07:32', 'NT$123'];
  for (const name of Object.keys(Events.ALLOWED)) {
    for (const value of fake.concat([{}, [], null])) {
      const attrs = Object.fromEntries(Object.keys(Events.VALUES).map(k=>[k,value]));
      attrs.birthDate = fake[1]; attrs.person = fake[0];
      events.track(name, attrs);
    }
  }
  const raw = mem.getItem(events.key);
  fake.forEach(v=>assert.equal(raw.includes(v),false));
  assert.equal(events.snapshot().counts.paywall_shown, 7);
  assert.deepEqual(events.snapshot().last.paywall_shown, {});
  assert.deepEqual(Events.FUNNEL, ['pair_start','pair_preview_shown','paywall_shown','purchase_succeeded','report_opened']);
});

test('Android 和網頁即使提供金鑰也無法啟動購買 SDK', async () => {
  const config = configured(); let calls = 0;
  const bridge = new Proxy({}, {get:()=>async()=>{calls++; return {};}});
  for (const platform of ['android','web']) {
    const ctl = Core.createPurchaseController({config, storage:memory(), bridge, env:{native:platform==='android', platform, online:true, apiKey:config.apiKeys.ios}});
    await ctl.init(); await ctl.loadOfferings();
    assert.equal((await ctl.purchase('monthly')).status,'unavailable');
    assert.equal((await ctl.restore()).status,'unavailable');
    const wall = ctl.paywall();
    assert.equal(wall.isApple,false);
    assert.equal(wall.purchaseVisible,false);
    assert.equal(wall.restoreDisabled,true);
    assert.equal(JSON.stringify(wall.copy).includes('Apple ID'),false);
    assert.equal(JSON.stringify(wall.copy).includes('App Store 訂閱管理'),false);
  }
  assert.equal(calls,0);
});

test('Android 啟用檢查拒絕空白及待填文案，預設預留可通過', () => {
  const config = configured(); config.platformEnabled = {ios:true,android:false};
  config.copy.android = {autoRenew:'',cancel:'',lifetimeNote:'',withdrawal:'',pricePending:''};
  assert.equal(Core.validatePlatformCopy(config),true);
  config.platformEnabled.android = true;
  assert.throws(()=>Core.validatePlatformCopy(config), /Android/);
  for (const k of Object.keys(config.copy.android)) config.copy.android[k] = '【待填';
  assert.throws(()=>Core.validatePlatformCopy(config), /Android/);
  // 即使補妥文案，這一版仍未提供 Android 計費。
  for (const k of Object.keys(config.copy.android)) config.copy.android[k] = '預留說明';
  assert.equal(Core.validatePlatformCopy(config),true);
  assert.equal(Core.platformEnabled(config,'android'),false);
});
