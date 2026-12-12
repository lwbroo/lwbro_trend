/* Local fixture-only 390px verification. Uses an existing Playwright installation;
   does not install dependencies, contact providers, or deploy anything.
   PLAYWRIGHT_MODULE=/path/to/playwright QA_BROWSER=/path/to/chromium node scripts/verify-ai-qa-ui.cjs */
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const base=process.env.QA_PREVIEW_URL || 'http://127.0.0.1:8012/';
const out=path.resolve(__dirname,'../docs/screenshots');fs.mkdirSync(out,{recursive:true});
const report={viewport:{width:390,height:844},screens:[],errors:[],qaRequests:0,otherExternalRequests:0};
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.QA_BROWSER?{executablePath:process.env.QA_BROWSER}:{})});
 const context=await browser.newContext({viewport:report.viewport,timezoneId:'Asia/Taipei'});
 let remaining=30,exhaust=false,enableFixture=true;
 await context.route('**/*',async route=>{
  const url=route.request().url();
  if(enableFixture && url===base+'js/iap-config.js') {const r=await route.fetch();return route.fulfill({response:r,body:(await r.text()).replace('aiQa: { enabled: false','aiQa: { enabled: true')});}
  if(url.startsWith(base)) return route.continue();
  if(url==='https://ziwei-bazi-ai-relay.kurtchiang.workers.dev/qa') {
   report.qaRequests++;const p=JSON.parse(route.request().postData());
   const raw=JSON.stringify(p);
   for(const secret of ['虛構本人','虛構對象','1990-07-11','1992-06-06','12:00','09:00','birthDate','birthTime','nickname']) assert.equal(raw.includes(secret),false,secret);
   const month=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Taipei'}).slice(0,7);
   if(p.action==='ask' && exhaust) return route.fulfill({status:429,contentType:'application/json',body:JSON.stringify({code:'QUOTA_EXHAUSTED',remaining:0,month})});
   if(p.action==='ask') remaining--;
   return route.fulfill({contentType:'application/json',body:JSON.stringify({remaining,month,...(p.action==='ask'?{reply:'容易在表達節奏上有差異，可以先輪流說明各自重視的事。'}:{})})});
  }
  report.otherExternalRequests++;return route.abort();
 });
 const page=await context.newPage();page.on('pageerror',e=>report.errors.push(e.message));page.on('dialog',d=>d.accept());
 await page.goto(base,{waitUntil:'networkidle'});
 await page.waitForFunction(()=>typeof AiQaUI!=='undefined' && typeof PairUI!=='undefined');
 await page.evaluate(()=>{
  window.qaAccess={plus:true,monthly:true,lifetime:false};
  PairPurchases.snapshot=()=>({access:window.qaAccess,appUserID:'fictional-ui-only',configured:false,native:false});
  PairPurchases.init=async()=>PairPurchases.snapshot();
  Store.saveProfile({name:'虛構本人',birthDate:'1990-07-11',birthTime:'12:00',gender:'男'});
 });
 async function shot(name) {
  await page.screenshot({path:path.join(out,'ai-qa-'+name+'.png')});
  const width=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,viewport:innerWidth}));
  assert.equal(width.scroll,width.viewport,name+' overflow');report.screens.push({name,...width});
 }
 await page.locator('[data-tab="chart"]').click();await page.locator('[data-qa-self]').waitFor({state:'visible'});await shot('self-entry');
 await page.locator('[data-qa-self]').click();await shot('consent');
 assert.equal(report.qaRequests,0);assert.equal(await page.locator('#ai-qa-question').count(),0);
 await page.locator('[data-qa="back"]').click();assert.equal(report.qaRequests,0);
 await page.locator('[data-qa-self]').click();await page.locator('[data-qa="agree"]').click();
 await page.getByText('本月剩餘 30 次',{exact:true}).waitFor();
 await page.locator('#ai-qa-question').fill('如何觀察自己的表達方式');await page.locator('#ai-qa-form button').click();
 await page.locator('[data-qa-answer]').waitFor();await shot('answer');
 assert.equal(await page.locator('[data-qa-answer]').getByText(/不構成醫療/).count(),1);
 await page.evaluate(()=>{PairStore.browser.add({nickname:'虛構對象',birthDate:'1992-06-06',birthTime:'09:00',gender:'女',consent:true,relationType:'friend'});});
 await page.locator('[data-tab="pair"]').click();await page.locator('[data-action="pair"]').first().click();await shot('pair-entry');
 await page.locator('[data-action="ai-qa"]').click();await page.getByRole('heading',{name:'AI 問答 · 問合盤'}).waitFor();
 await page.locator('#ai-qa-question').fill('可以先怎麼輪流表達');await page.locator('#ai-qa-form button').click();await page.locator('[data-qa-answer]').waitFor();await shot('pair-answer');
 exhaust=true;
 await page.locator('#ai-qa-question').fill('可以先如何安排對話');await page.locator('#ai-qa-form button').click();
 await page.getByText('本月剩餘 0 次',{exact:true}).waitFor();await shot('exhausted');assert.equal(await page.locator('#ai-qa-question').count(),0);
 const exhaustedCalls=report.qaRequests;await page.waitForTimeout(300);assert.equal(report.qaRequests,exhaustedCalls);
 await page.evaluate(()=>{window.qaAccess={plus:true,lifetime:true,monthly:false};});
 await page.locator('[data-tab="chart"]').click();await page.locator('[data-qa-self]').click();
 await page.locator('[data-action="close-paywall"]').waitFor({state:'visible'});
 await page.waitForFunction(()=>{const wall=document.querySelector('#pair-paywall');return wall && Math.abs(wall.getBoundingClientRect().top-document.querySelector('.app-header').getBoundingClientRect().height-16)<3;});
 await shot('lifetime-paywall');
 assert.equal(await page.locator('#ai-qa-question').count(),0);assert.equal(await page.locator('[data-qa-answer]').count(),0);
 assert.equal(await page.evaluate(()=>PairEvents.browser.snapshot().last.paywall_shown.source),'ai-qa');
 await page.locator('[data-action="close-paywall"]').click();
 await page.locator('[data-tab="settings"]').click();await page.locator('[data-qa="local-history"]').click();
 assert.ok(await page.locator('#ai-qa-root article').count()>=2);assert.equal(await page.locator('#ai-qa-question').count(),0);
 await page.locator('[data-tab="settings"]').click();await page.locator('[data-qa="revoke"]').click();assert.equal(await page.evaluate(()=>localStorage.getItem('zwbz.aiQa.consent')),null);
 await page.locator('#btn-clear-all').click();assert.deepEqual(await page.evaluate(()=>['zwbz.aiQa.consent','zwbz.aiQa.history','zwbz.aiQa.quota'].map(k=>localStorage.getItem(k))),[null,null,null]);
 enableFixture=false;await page.reload({waitUntil:'networkidle'});await page.waitForFunction(()=>typeof AiQaUI!=='undefined');
 assert.equal(await page.locator('[data-tab="ai-chat"]').isHidden(),true);assert.equal(await page.locator('[data-qa-self]').isHidden(),true);assert.equal(await page.locator('#ai-qa-question').count(),0);report.defaultFlagOff=true;
 assert.deepEqual(report.errors,[]);assert.equal(report.otherExternalRequests,0);
 fs.mkdirSync(path.resolve(__dirname,'../docs/validation'),{recursive:true});fs.writeFileSync(path.resolve(__dirname,'../docs/validation/ai-qa-ui.json'),JSON.stringify(report,null,2)+'\n');
 await browser.close();console.log(JSON.stringify(report));
})().catch(e=>{console.error(e);process.exit(1);});
