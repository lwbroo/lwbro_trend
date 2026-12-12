const test=require('node:test');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const Config=require('../js/iap-config.js');
const load=()=>import(pathToFileURL(path.join(__dirname,'../ai-relay/qa.mjs')).href);
function memory() { const m=new Map();return {get:async k=>structuredClone(m.get(k)),put:async(k,v)=>m.set(k,structuredClone(v)),dump:()=>Object.fromEntries(m)}; }
const env=()=>({QA_ENABLED:'true',QA_MODEL:'fixture-model',GROK_API_KEY:'fixture-only',REVENUECAT_SECRET_KEY:'fixture-only'});
const request=(action='ask')=>new Request('https://quota.internal',{method:'POST',body:JSON.stringify({action,scope:'self',summary:{},question:'如何交流'})});
const success=()=>Response.json({choices:[{message:{content:'容易重視對話，可以先分享想法。'}}]});

test('Worker 額度為設定常數、自然月在台北每月一日重置',async()=>{
  const m=await load();assert.equal(m.monthlyQuota({}),Config.aiQa.monthlyQuota);
  assert.equal(m.monthlyQuota({QA_MONTHLY_QUOTA:'2'}),2);
  assert.equal(m.monthKey(new Date('2026-12-31T15:59:59Z')),'2026-12');
  assert.equal(m.monthKey(new Date('2026-12-31T16:00:00Z')),'2027-01');
});

test('Worker 成功才計次，超額不打 AI；狀態查詢免費；跨月歸零',async()=>{
  const {AiQaQuota,monthKey}=await load();const storage=memory();let calls=0;
  const original=global.fetch;global.fetch=async()=>{calls++;return success();};
  try {
    const q=new AiQaQuota({storage},{...env(),QA_MONTHLY_QUOTA:'2'});
    assert.equal((await (await q.fetch(request('status'))).json()).remaining,2);
    assert.equal((await (await q.fetch(request())).json()).remaining,1);
    assert.equal((await (await q.fetch(request())).json()).remaining,0);
    const exceeded=await q.fetch(request());assert.equal(exceeded.status,429);assert.equal((await exceeded.json()).code,'QUOTA_EXHAUSTED');assert.equal(calls,2);
    await storage.put('usage',{month:'2020-01',count:999});
    assert.equal((await (await q.fetch(request())).json()).remaining,1);
    assert.deepEqual(storage.dump(),{usage:{month:monthKey(),count:1}});
  } finally {global.fetch=original;}
});

test('Worker 併發請求序列化，額度剩一次只生成一個回答；不同帳戶互不影響',async()=>{
  const {AiQaQuota}=await load();const original=global.fetch;let calls=0;
  global.fetch=async()=>{calls++;await Promise.resolve();return success();};
  try {
    const q=new AiQaQuota({storage:memory()},{...env(),QA_MONTHLY_QUOTA:'1'});
    const responses=await Promise.all(Array.from({length:8},()=>q.fetch(request())));
    assert.equal(responses.filter(r=>r.status===200).length,1);
    assert.equal(responses.filter(r=>r.status===429).length,7);assert.equal(calls,1);
    const other=new AiQaQuota({storage:memory()},{...env(),QA_MONTHLY_QUOTA:'1'});
    assert.equal((await other.fetch(request())).status,200);
  } finally {global.fetch=original;}
});

test('Worker 網路、逾時、供應商錯誤、空回答、禁詞、分數失敗均不扣次，不洩漏錯誤內容',async()=>{
  const {AiQaQuota}=await load();const original=global.fetch;
  try {
    for(const result of [()=>{throw new Error('private upstream data');},()=>{throw Object.assign(new Error(),{name:'TimeoutError'});},()=>Response.json({error:'private upstream data'},{status:500}),()=>Response.json({choices:[]}),()=>Response.json({choices:[{message:{content:'一定適合'}}]}),()=>Response.json({choices:[{message:{content:'相處九十分'}}]})]) {
      const storage=memory(),q=new AiQaQuota({storage},env());global.fetch=async()=>result();
      const r=await q.fetch(request());assert.ok(r.status>=500);assert.doesNotMatch(await r.text(),/private upstream data/);assert.deepEqual(storage.dump(),{});
    }
  } finally {global.fetch=original;}
});

test('伺服器驗證 RevenueCat entitlement + monthly 商品，到期、買斷、取消、退款與 sandbox 拒絕',async()=>{
  const {monthlySubscriber}=await load();
  const monthly=Config.products.monthly.productId;
  const subscriber={original_app_user_id:'canonical-fictional',entitlements:{[Config.entitlementId]:{expires_date:'2099-01-01T00:00:00Z'}},subscriptions:{[monthly]:{expires_date:'2099-01-01T00:00:00Z'}}};
  const check=s=>monthlySubscriber(env(),'fictional',async(url,opts)=>{
    assert.match(url,/api.revenuecat.com\/v1\/subscribers\/fictional/);assert.ok(opts.headers.Authorization);return Response.json({subscriber:s});
  });
  assert.equal(await check(subscriber),'canonical-fictional');
  const missing=structuredClone(subscriber);missing.entitlements={};assert.equal(await check(missing),null);
  const lifetime=structuredClone(subscriber);lifetime.subscriptions={};assert.equal(await check(lifetime),null);
  for(const changes of [{expires_date:'2020-01-01T00:00:00Z'},{unsubscribe_detected_at:'2026-12-12'},{refunded_at:'2026-12-12'},{is_sandbox:true}]) {
    const s=structuredClone(subscriber);Object.assign(s.subscriptions[monthly],changes);assert.equal(await check(s),null);
  }
});

test('Worker 未設定時 fail closed；route 只用 canonical ID 歸戶，模型請求無身分識別',async()=>{
  const {handleQa}=await load();const original=global.fetch;const calls=[];
  const req=()=>new Request('https://relay/qa',{method:'POST',body:JSON.stringify({action:'status',appUserID:'fictional-alias'})});
  assert.equal((await handleQa(req(),{},{})).status,503);
  global.fetch=async(url)=>{
    calls.push(url);return Response.json({subscriber:{original_app_user_id:'canonical-fictional',entitlements:{[Config.entitlementId]:{expires_date:'2099-01-01'}},subscriptions:{[Config.products.monthly.productId]:{expires_date:'2099-01-01'}}}});
  };
  try {
    const e={...env(),QA_QUOTA:{idFromName:id=>{assert.equal(id,'canonical-fictional');return id;},get:id=>({fetch:async r=>{assert.equal(id,'canonical-fictional');const p=await r.json();assert.deepEqual(p,{action:'status'});return Response.json({remaining:30});}})}};
    const r=await handleQa(req(),e,{'Access-Control-Allow-Origin':'https://example.test'});
    assert.equal(r.status,200);assert.equal(calls.length,1);assert.equal(r.headers.get('Access-Control-Allow-Origin'),'https://example.test');
  } finally {global.fetch=original;}
});

test('Worker 問答重新投影假資料，ID 不進模型，max tokens 與 prompt 全文供審',async()=>{
  const {handleQa,AiQaQuota,QA_MAX_TOKENS,QA_SYSTEM_PROMPT}=await load();
  const fs=require('node:fs');assert.ok(fs.readFileSync(path.join(__dirname,'../docs/ai-qa-review.md'),'utf8').includes(QA_SYSTEM_PROMPT));
  const chart={pillars:[{gan:'甲',zhi:'子',shiShenGan:'比肩'},{gan:'乙',zhi:'丑',shiShenGan:'劫財'},{gan:'丙',zhi:'寅',shiShenGan:'日主'}],elements:{木:2,火:1,土:1,金:1,水:1},palaces:{命宮:['紫微'],夫妻:['天府']},nickname:'虛構阿甲',birthDate:'1982-03-17',birthTime:'13:42'};
  const original=global.fetch;let modelCalls=0;
  global.fetch=async(url,options)=>{
    if(url.startsWith('https://api.revenuecat.com/')) return Response.json({subscriber:{original_app_user_id:'canonical-fictional',entitlements:{[Config.entitlementId]:{expires_date:'2099-01-01'}},subscriptions:{[Config.products.monthly.productId]:{expires_date:'2099-01-01'}}}});
    modelCalls++;assert.equal(url,'https://api.x.ai/v1/chat/completions');
    for(const secret of ['虛構阿甲','1982-03-17','13:42','canonical-fictional','fictional-alias','appUserID','birthDate','birthTime','nickname']) assert.equal(options.body.includes(secret),false,secret);
    const body=JSON.parse(options.body);assert.equal(body.max_tokens,QA_MAX_TOKENS);assert.equal(body.messages[0].content,QA_SYSTEM_PROMPT);return success();
  };
  try {
    const e=env(),storage=memory(),object=new AiQaQuota({storage},e);
    e.QA_QUOTA={idFromName:id=>id,get:()=>object};
    const r=await handleQa(new Request('https://relay/qa',{method:'POST',body:JSON.stringify({action:'ask',scope:'pair',appUserID:'fictional-alias',summary:{self:chart,pair:chart},question:'如何溝通',nickname:'虛構阿甲',birthDate:'1982-03-17'})}),e,{});
    assert.equal(r.status,200);assert.equal(modelCalls,1);assert.equal((await r.json()).remaining,29);
    assert.doesNotMatch(JSON.stringify(storage.dump()),/虛構阿甲|如何溝通|容易|甲子/);
  } finally {global.fetch=original;}
});
