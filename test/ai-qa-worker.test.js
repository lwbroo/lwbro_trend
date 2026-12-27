const test=require('node:test');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const Config=require('../js/iap-config.js');
const load=()=>import(pathToFileURL(path.join(__dirname,'../ai-relay/qa.mjs')).href);
function memory() { const m=new Map();return {get:async k=>structuredClone(m.get(k)),put:async(k,v)=>m.set(k,structuredClone(v)),dump:()=>Object.fromEntries(m)}; }
const env=()=>({QA_ENABLED:'true',QA_MODEL:'fixture-model',AI:{run:async()=>success()},REVENUECAT_SECRET_KEY:'fixture-only'});
const request=(action='ask')=>new Request('https://quota.internal',{method:'POST',body:JSON.stringify({action,scope:'self',summary:{},question:'如何交流'})});
const success=()=>({choices:[{finish_reason:'stop',message:{content:'容易重視對話，可以先分享想法。'}}]});

test('Worker 額度為設定常數、自然月在台北每月一日重置',async()=>{
  const m=await load();assert.equal(Config.aiQa.monthlyQuota,300);assert.equal(m.monthlyQuota({}),Config.aiQa.monthlyQuota);
  const previous=Config.aiQa.monthlyQuota;
  const prevEnabled=Config.aiQa.enabled;
  try {
    Config.aiQa.enabled=true;
    for(const quota of [90,300]) { Config.aiQa.monthlyQuota=quota;assert.equal(m.monthlyQuota({}),quota);assert.ok(Config.products.aiMonthly.includes.includes(`AI 問答（每月 ${quota} 次）`)); }
  } finally { Config.aiQa.monthlyQuota=previous; Config.aiQa.enabled=prevEnabled; }
  assert.equal(m.monthlyQuota({QA_MONTHLY_QUOTA:'2'}),2);
  assert.equal(m.monthKey(new Date('2026-12-31T15:59:59Z')),'2026-12');
  assert.equal(m.monthKey(new Date('2026-12-31T16:00:00Z')),'2027-01');
});

test('Worker 設定 temperature 與模型可替換，繁中轉換後才儲存及計次，不回傳 reasoning',async()=>{
  const {AiQaQuota,temperature}=await load();
  assert.equal(temperature({}),0.4);
  for(const value of ['invalid','0','1','Infinity',' ']) assert.equal(temperature({QA_TEMPERATURE:value}),0.4);
  for(const value of ['0.3','0.5']) assert.equal(temperature({QA_TEMPERATURE:value}),Number(value));
  const storage=memory();
  const q=new AiQaQuota({storage},{...env(),QA_MODEL:'replacement-model',QA_TEMPERATURE:'0.3',AI:{run:async(model,input)=>{
    assert.equal(model,'replacement-model');assert.equal(input.temperature,0.3);
    return {choices:[{message:{content:'伤官与劫财容易重视沟通，丑与天干可以先观察。',reasoning_content:'秘密推理'}}]};
  }}});
  const r=await q.fetch(request());assert.equal(r.status,200);
  const body=await r.json();assert.equal(body.reply,'傷官與劫財容易重視溝通，丑與天干可以先觀察。');assert.doesNotMatch(JSON.stringify(body),/秘密|reasoning/);
  assert.equal(storage.dump().usage.count,1);
});

test('Worker binding 逾時後晚到的回答不計次，佇列可繼續使用',async(t)=>{
  const {AiQaQuota,QA_TIMEOUT_MS}=await load();let finish;
  t.mock.timers.enable({apis:['setTimeout']});
  const storage=memory(),settings={...env(),AI:{run:()=>new Promise(resolve=>{finish=resolve;})}},q=new AiQaQuota({storage},settings);
  const pending=q.fetch(request());
  // Let request.json() and the DO queue reach AI.run before advancing the clock.
  while(!finish) await new Promise(resolve=>setImmediate(resolve));
  t.mock.timers.tick(QA_TIMEOUT_MS);
  const r=await pending;assert.equal((await r.json()).code,'TIMEOUT');
  finish(success());await Promise.resolve();assert.deepEqual(storage.dump(),{});
  settings.AI.run=async()=>success();assert.equal((await q.fetch(request())).status,200);
  assert.equal(storage.dump().usage.count,1);
});

test('簡轉繁保留地支術語並以詞組分辨頭髮與發展',async()=>{
  const {toTraditional}=await import('../ai-relay/traditional.mjs');
  assert.equal(toTraditional('头发、发展、命宫、太阳、太阴、贪狼、破军、化禄、化权、干支、丑'),'頭髮、發展、命宮、太陽、太陰、貪狼、破軍、化祿、化權、干支、丑');
  assert.equal(toTraditional('容易重視交流，可以先分享想法。'),'容易重視交流，可以先分享想法。');
});

test('Worker 成功才計次，超額不打 AI；狀態查詢免費；跨月歸零',async()=>{
  const {AiQaQuota,monthKey}=await load();const storage=memory();let calls=0;
  const settings={...env(),AI:{run:async()=>{calls++;return success();}}};
  const q=new AiQaQuota({storage},{...settings,QA_MONTHLY_QUOTA:'2'});
  assert.equal((await (await q.fetch(request('status'))).json()).remaining,2);
  assert.equal((await (await q.fetch(request())).json()).remaining,1);
  assert.equal((await (await q.fetch(request())).json()).remaining,0);
  const exceeded=await q.fetch(request());assert.equal(exceeded.status,429);assert.equal((await exceeded.json()).code,'QUOTA_EXHAUSTED');assert.equal(calls,2);
  await storage.put('usage',{month:'2020-01',count:999});
  assert.equal((await (await q.fetch(request())).json()).remaining,1);
  assert.deepEqual(storage.dump(),{usage:{month:monthKey(),count:1}});

});

test('Worker 預設 300 題：第 300 題成功、第 301 題拒絕，併發不超額；自然月重置與帳戶隔離',async()=>{
  const {AiQaQuota,monthKey}=await load();let calls=0;
  const settings={...env(),AI:{run:async()=>{calls++;await Promise.resolve();return success();}}};
  const storage=memory(),q=new AiQaQuota({storage},settings);
  assert.equal((await (await q.fetch(request('status'))).json()).remaining,300);
  for(let count=1;count<=298;count++) {
    const r=await q.fetch(request());assert.equal(r.status,200);
    assert.equal((await r.json()).remaining,300-count);
  }
  assert.equal((await (await q.fetch(request())).json()).remaining,1);
  const responses=await Promise.all(Array.from({length:8},()=>q.fetch(request())));
  assert.equal(responses.filter(r=>r.status===200).length,1);
  assert.equal((await responses.find(r=>r.status===200).json()).remaining,0);
  for(const r of responses.filter(r=>r.status===429)) assert.equal((await r.json()).code,'QUOTA_EXHAUSTED');
  assert.equal(responses.filter(r=>r.status===429).length,7);assert.equal(calls,300);
  assert.equal((await (await q.fetch(request('status'))).json()).remaining,0);
  assert.equal((await q.fetch(request())).status,429);assert.equal(calls,300);
  assert.deepEqual(storage.dump(),{usage:{month:monthKey(),count:300}});
  const other=new AiQaQuota({storage:memory()},settings);
  assert.equal((await (await other.fetch(request())).json()).remaining,299);
  await storage.put('usage',{month:'2020-01',count:300});
  assert.equal((await (await q.fetch(request('status'))).json()).remaining,300);
  assert.equal((await (await q.fetch(request())).json()).remaining,299);
  assert.deepEqual(storage.dump(),{usage:{month:monthKey(),count:1}});
});

test('Worker binding 錯誤、逾時、空回答、禁詞、分數與 thinking／截斷輸出不扣次',async()=>{
  const {AiQaQuota}=await load();
  for(const result of [
    ()=>{throw new Error('private upstream data');},
    ()=>{throw Object.assign(new Error(),{name:'TimeoutError'});},
    ()=>({error:'private upstream data'}), ()=>({choices:[]}),
    ...['一定適合','相處九十分','绝对适合','财运很好','<think>秘密</think>可以交流。','<analysis>秘密</analysis>'].map(content=>()=>({choices:[{message:{content}}]})),
    ()=>({choices:[{finish_reason:'length',message:{content:'可以先交流'}}]}),
    ()=>({choices:[{message:{content:{private:'upstream data'}}}]})
  ]) {
    const storage=memory(),q=new AiQaQuota({storage},{...env(),AI:{run:async()=>result()}});
    const r=await q.fetch(request());assert.ok(r.status>=500);assert.doesNotMatch(await r.text(),/private upstream data|秘密/);assert.deepEqual(storage.dump(),{});
  }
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
  for(const missing of [{AI:undefined},{AI:{}},{QA_MODEL:''}]) {
    assert.equal((await handleQa(req(),{...env(),QA_QUOTA:{},...missing},{})).status,503);
  }
  global.fetch=async(url)=>{
    calls.push(url);return Response.json({subscriber:{original_app_user_id:'canonical-fictional',entitlements:{[Config.entitlementId]:{expires_date:'2099-01-01'}},subscriptions:{[Config.products.monthly.productId]:{expires_date:'2099-01-01'}}}});
  };
  try {
    const e={...env(),QA_QUOTA:{idFromName:id=>{assert.equal(id,'canonical-fictional');return id;},get:id=>({fetch:async r=>{assert.equal(id,'canonical-fictional');const p=await r.json();assert.deepEqual(p,{action:'status'});return Response.json({remaining:Config.aiQa.monthlyQuota});}})}};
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
    throw new Error('Unexpected network request: '+url);
  };
  try {
    const e=env();e.AI.run=async(model,body)=>{
      modelCalls++;assert.equal(model,'fixture-model');
      for(const secret of ['虛構阿甲','1982-03-17','13:42','canonical-fictional','fictional-alias','appUserID','birthDate','birthTime','nickname']) assert.equal(JSON.stringify(body).includes(secret),false,secret);
      assert.equal(body.max_completion_tokens,QA_MAX_TOKENS);assert.equal(body.messages[0].content,QA_SYSTEM_PROMPT);
      assert.equal(body.reasoning_effort,'none');assert.equal(body.temperature,0.4);assert.equal(body.stream,false);
      return success();
    };
    const storage=memory(),object=new AiQaQuota({storage},e);
    e.QA_QUOTA={idFromName:id=>id,get:()=>object};
    const r=await handleQa(new Request('https://relay/qa',{method:'POST',body:JSON.stringify({action:'ask',scope:'pair',appUserID:'fictional-alias',summary:{self:chart,pair:chart},question:'如何溝通',nickname:'虛構阿甲',birthDate:'1982-03-17'})}),e,{});
    assert.equal(r.status,200);assert.equal(modelCalls,1);assert.equal((await r.json()).remaining,Config.aiQa.monthlyQuota-1);
    assert.doesNotMatch(JSON.stringify(storage.dump()),/虛構阿甲|如何溝通|容易|甲子/);
  } finally {global.fetch=original;}
});
