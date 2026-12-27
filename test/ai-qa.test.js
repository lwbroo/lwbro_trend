const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const Config = require('../js/iap-config.js');
const Qa = require('../js/ai-qa.js');
const Core = require('../js/purchases-core.js');
const Render = require('../js/pair-render.js');
const Events = require('../js/pair-events.js');
const Forbidden = require('../js/forbidden.js');
function memory() { const m=new Map(); return {getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),dump:()=>Object.fromEntries(m)}; }
const chart = () => ({pillars:[{gan:'甲',zhi:'子',shiShenGan:'比肩'},{gan:'乙',zhi:'丑',shiShenGan:'劫財'},{gan:'丙',zhi:'寅',shiShenGan:'日主'}],elements:{木:2,火:1,土:1,金:1,水:1},palaces:{命宮:['紫微'],夫妻:['天府']},nickname:'假名阿甲',birthDate:'1982-03-17',birthTime:'13:42'});
function controller(overrides={}) {
  const storage=memory(), requests=[];
  const c=Qa.create({storage,access:()=>({plus:true,monthly:true}),identity:()=>'$RCAnonymousID:fictional',events:Events.create(storage),transport:async(url,opts)=>{
    requests.push({url,body:JSON.parse(opts.body)});
    return Response.json({reply:'容易重視交流，可以先分享想法。',month:new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Taipei'}).slice(0,7),remaining:Config.aiQa.monthlyQuota-1});
  },...overrides});
  return {c,storage,requests};
}
test.beforeEach(()=>{Config.aiQa.enabled=true;});
test.afterEach(()=>{Config.aiQa.enabled=false;});

test('預設旗標關閉、月訂 includes 讀額度常數、買斷不宣稱問答',()=>{
  const raw=fs.readFileSync(require.resolve('../js/iap-config.js'),'utf8');
  assert.match(raw,/aiQa: \{ enabled: false/);
  assert.equal(Config.aiQa.monthlyQuota,300);
  const previous=Config.aiQa.monthlyQuota;
  try {
    for(const quota of [300,317]) {
      Config.aiQa.monthlyQuota=quota;
      assert.ok(Config.products.aiMonthly.includes.includes(`AI 問答（每月 ${quota} 次）`));
      assert.ok(!Config.products.monthly.includes.some(x=>x.includes('AI 問答')));
      assert.equal(Qa.messages.QUOTA_EXHAUSTED,`本月額度已用完（每月 ${quota} 次），下個月 1 日重置`);
      const t=ui({plus:true,monthly:true});t.ctx.UI.ctl.grant();
      t.storage.setItem(t.ctx.UI.ctl.keys.quota,JSON.stringify({month:new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Taipei'}).slice(0,7),remaining:quota-1}));
      t.ctx.UI.render();assert.ok(t.root.innerHTML.includes(`本月剩餘 ${quota-1} 次（每月 ${quota} 次）`));
      t.storage.setItem(t.ctx.UI.ctl.keys.quota,JSON.stringify({month:new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Taipei'}).slice(0,7),remaining:0}));
      t.ctx.UI.render();assert.ok(t.root.innerHTML.includes(Qa.messages.QUOTA_EXHAUSTED));
      assert.doesNotMatch(t.root.innerHTML,/<textarea|ai-qa-form/);
    }
    assert.ok(!Config.products.lifetime.includes.some(x=>x.includes('AI 問答')));
  } finally { Config.aiQa.monthlyQuota=previous; }
});

test('免費、買斷、月訂依 entitlement 及商品判斷；取消只撤問答，不撤既有報告',()=>{
  const resolve=(product,extra={})=>Core.resolveAccess({originalAppUserId:'fictional',entitlements:{active:{[Config.entitlementId]:{productIdentifier:product,...extra}}},activeSubscriptions:product===Config.products.monthly.productId?[product]:[]},Config);
  assert.equal(Render.can({},'aiQa'),false);
  assert.equal(Render.can(resolve(Config.products.lifetime.productId),'aiQa'),false);
  assert.equal(Render.can(resolve(Config.products.monthly.productId),'aiQa'),true);
  const cancelled=resolve(Config.products.monthly.productId,{willRenew:false});
  assert.equal(Render.can(cancelled,'aiQa'),false);
  assert.equal(Render.can(cancelled,'report'),true);
  assert.equal(Render.can(Core.resolveAccess({entitlements:{active:{}}},Config),'aiQa'),false);
});

test('未同意、撤回、未開放、免費與買斷都零 fetch',async()=>{
  const {c,requests}=controller();
  await assert.rejects(c.request('ask','self',{self:chart()},'如何溝通'),/CONSENT_REQUIRED/);
  c.grant();c.revoke();
  await assert.rejects(c.request('status'),/CONSENT_REQUIRED/);
  assert.equal(requests.length,0);
  for(const access of [{},{plus:true,lifetime:true}]) {
    const t=controller({access:()=>access});t.c.grant();
    await assert.rejects(t.c.request('ask','self',{self:chart()},'如何溝通'),/MONTHLY_REQUIRED/);
    assert.equal(t.requests.length,0);
  }
  c.grant();Config.aiQa.enabled=false;
  await assert.rejects(c.request('status'),/UNAVAILABLE/);
  assert.equal(requests.length,0);
});

test('payload 嚴格投影，假暱稱與生辰不出現；不送歷史對話到模型',async()=>{
  const {c,requests}=controller();c.grant();
  await c.request('ask','pair',{self:chart(),pair:chart(),nickname:'假名阿甲'},'如何溝通');
  const text=JSON.stringify(requests);
  for(const secret of ['假名阿甲','1982-03-17','13:42','birthDate','birthTime','nickname','history']) assert.equal(text.includes(secret),false,secret);
  assert.equal(requests[0].url,Qa.ENDPOINT);
  assert.deepEqual(requests[0].body.summary.dayBranches,['寅','寅']);
  assert.equal(c.quota().remaining,Config.aiQa.monthlyQuota-1);
  assert.equal(c.history().length,1);
});

test('問題長度、已知暱稱、日期時間與聯絡資訊均於傳輸前拒絕',async()=>{
  const {c,requests}=controller();c.grant();
  for(const question of ['甲'.repeat(201),'問假名阿甲的相處','生日1982-03-17','時間13:42','a@example.test']) {
    await assert.rejects(c.request('ask','self',{self:chart()},question,[{nickname:'假名阿甲'}]),/INVALID_QUESTION/);
  }
  assert.equal(requests.length,0);
});

test('超額錯誤明確，前端不自動重試、不新增紀錄；網路與逾時分開',async()=>{
  let calls=0;
  const {c}=controller({transport:async()=>{calls++;return Response.json({code:'QUOTA_EXHAUSTED',month:new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Taipei'}).slice(0,7)},{status:429});}});c.grant();
  await assert.rejects(c.request('ask','self',{self:chart()},'如何溝通'),/QUOTA_EXHAUSTED/);
  assert.equal(calls,1);assert.equal(c.quota().remaining,0);assert.equal(c.history().length,0);
  assert.equal(Qa.messages.QUOTA_EXHAUSTED,`本月額度已用完（每月 ${Config.aiQa.monthlyQuota} 次），下個月 1 日重置`);
  for(const [err,code] of [[new TypeError('failed'),'NETWORK'],[Object.assign(new Error(),{name:'AbortError'}),'TIMEOUT']]) {
    const t=controller({transport:async()=>{throw err;}});t.c.grant();
    await assert.rejects(t.c.request('status'),new RegExp(code));assert.equal(t.c.history().length,0);
  }
});

test('事件名稱與屬性白名單只保留 scope 代碼；來源 ai-qa 可記錄',()=>{
  const storage=memory(),events=Events.create(storage);
  for(const name of ['ai_qa_opened','ai_qa_asked']) {
    assert.deepEqual(events.track(name,{scope:'pair',question:'秘密',reply:'秘密',nickname:'秘密'}),{scope:'pair'});
    assert.deepEqual(events.track(name,{scope:'秘密'}),{});
  }
  for(const name of ['ai_qa_consent_given','ai_qa_quota_exhausted']) assert.deepEqual(events.track(name,{scope:'pair',question:'秘密'}),{});
  assert.deepEqual(events.track('paywall_shown',{source:'ai-qa'}),{source:'ai-qa'});
  assert.equal(JSON.stringify(storage.dump()).includes('秘密'),false);
});

test('刪合盤紀錄保留本命紀錄；清除全部刪紀錄、額度快取及同意（包含 namespace）',async()=>{
  const storage=memory(),{c}=controller({storage});c.grant();
  await c.request('ask','self',{self:chart()},'如何溝通');
  await c.request('ask','pair',{self:chart(),pair:chart()},'如何交流');
  const pair=require('../js/pair-store.js').create(storage,{hasSelf:()=>true,hasPlus:()=>true});
  pair.clearAllPairData();assert.deepEqual(c.history().map(r=>r.scope),['self']);
  global.localStorage=storage;
  require('../js/store.js').clearAll();
  pair.clearAllPairData(); // App also calls pair cleanup after Store.clearAll().
  for(const key of Object.values(c.keys)) assert.equal(storage.getItem(key),null);
  assert.equal(c.consented(),false);assert.equal(c.history().length,0);
  const ns=controller({storage,namespace:'demo'});ns.c.grant();await ns.c.request('ask','pair',{self:chart(),pair:chart()},'如何溝通');
  require('../js/pair-store.js').create(storage,{namespace:'demo'}).clearAllPairData();assert.equal(ns.c.history().length,0);
  ns.c.clear();assert.equal(ns.c.consented(),false);
});

test('清除與撤回發生於請求中，晚到的回覆不能重新寫入本機',async()=>{
  let finish;
  const {c,storage}=controller({transport:()=>new Promise(resolve=>{finish=resolve;})});c.grant();
  const pending=c.request('ask','pair',{self:chart(),pair:chart()},'如何溝通');
  c.clear();finish(Response.json({reply:'可以先交流',month:'2026-12',remaining:Config.aiQa.monthlyQuota-1}));
  await assert.rejects(pending,/CONSENT_REQUIRED/);
  assert.equal(c.history().length,0);assert.equal(storage.getItem(c.keys.consent),null);
});

function ui(access) {
  const storage=memory(),root={innerHTML:''},listeners={},windowListeners={};let paywalls=0;
  const document={getElementById:id=>id==='ai-qa-root'?root:null,querySelectorAll:()=>[],querySelector:()=>({click(){}}),addEventListener:(name,fn)=>listeners[name]=fn};
  const ctx={console,document,localStorage:storage,AbortController,setTimeout,clearTimeout,Response,require, IapConfig:Config, PairRender:Render,
    PairPurchases:{snapshot:()=>({access,appUserID:'fictional'})},PairEvents:{browser:Events.create(storage)},PairUI:{openPaywall:async source=>{assert.equal(source,'ai-qa');paywalls++;}},
    window:{addEventListener:(name,fn)=>windowListeners[name]=fn}};
  vm.createContext(ctx);vm.runInContext(fs.readFileSync(require.resolve('../js/ai-qa.js'),'utf8')+'\nthis.UI=AiQaUI;',ctx);
  return {ctx,root,listeners,storage,paywalls:()=>paywalls};
}
test('三種 access 的 DOM：未解鎖無輸入與回答，月訂須同意，額度為零不放送出表單',async()=>{
  for(const access of [{},{plus:true,lifetime:true}]) {
    const t=ui(access);t.ctx.UI.open('self');
    assert.equal(t.paywalls(),1);assert.doesNotMatch(t.root.innerHTML,/<textarea|data-qa-answer|ai-qa-form/);
  }
  const t=ui({plus:true,monthly:true});t.ctx.UI.open('pair');
  assert.match(t.root.innerHTML,/同意並開始/);assert.doesNotMatch(t.root.innerHTML,/<textarea/);
  t.ctx.UI.ctl.grant();t.ctx.UI.render();assert.match(t.root.innerHTML,/<textarea/);
  t.storage.setItem(t.ctx.UI.ctl.keys.quota,JSON.stringify({month:new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Taipei'}).slice(0,7),remaining:0}));
  t.ctx.UI.render();assert.match(t.root.innerHTML,/本月剩餘 0 次/);assert.match(t.root.innerHTML,/本月額度已用完/);assert.doesNotMatch(t.root.innerHTML,/<textarea|ai-qa-form/);
});

test('新同意、UI 與錯誤文案延續禁用詞掃描',()=>{
  assert.deepEqual(Forbidden.scan([Qa.consentCopy,...Object.values(Qa.messages)]),[]);
  const src=fs.readFileSync(require.resolve('../js/ai-qa.js'),'utf8');
  const strings=[...src.matchAll(/'((?:[^'\\]|\\.)*)'/g)].map(m=>m[1]).filter(s=>/[\u4e00-\u9fff]/.test(s));
  assert.deepEqual(Forbidden.scan(strings),[]);
});

test('SDK 更新即刷新身分與權限，active 快照已過期也不放行；同持買斷與有效月訂仍可問',()=>{
  const c=Core.createPurchaseController({config:Config,storage:memory(),bridge:{},env:{}});
  const monthly=Config.products.monthly.productId,lifetime=Config.products.lifetime.productId;
  c.updateCustomerInfo({originalAppUserId:'fictional-owner',entitlements:{active:{[Config.entitlementId]:{productIdentifier:monthly}}},activeSubscriptions:[monthly]});
  assert.equal(c.snapshot().appUserID,'fictional-owner');assert.equal(Render.can(c.snapshot().access,'aiQa'),true);
  c.updateCustomerInfo({originalAppUserId:'fictional-owner',entitlements:{active:{[Config.entitlementId]:{productIdentifier:monthly,willRenew:false}}},activeSubscriptions:[monthly]});
  assert.equal(Render.can(c.snapshot().access,'aiQa'),false);
  c.updateCustomerInfo({entitlements:{active:{[Config.entitlementId]:{productIdentifier:monthly,expirationDate:'2000-01-01T00:00:00Z'}}},activeSubscriptions:[monthly]});
  assert.equal(Render.can(c.snapshot().access,'aiQa'),false);
  c.updateCustomerInfo({entitlements:{active:{[Config.entitlementId]:{productIdentifier:lifetime,willRenew:false}}},activeSubscriptions:[monthly]});
  assert.equal(Render.can(c.snapshot().access,'aiQa'),true);
});

test('舊客製入口載入 chat.js 即移除問答 DOM 並隱藏入口，共用 App 不呼叫缺少的新模組',()=>{
  let removed=false;const tab={hidden:false};
  const document={getElementById:id=>{assert.equal(id,'tab-ai-chat');return {replaceChildren(){removed=true;}};},querySelector:()=>tab};
  vm.runInNewContext(fs.readFileSync(require.resolve('../js/chat.js'),'utf8'),{document});
  assert.equal(removed,true);assert.equal(tab.hidden,true);
  assert.match(fs.readFileSync(require.resolve('../js/app.js'),'utf8'),/if \(typeof AiQaUI !== 'undefined'\) AiQaUI.open\('self'\)/);
});
