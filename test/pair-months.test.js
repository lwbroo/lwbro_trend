const test=require('node:test');const assert=require('node:assert/strict');global.Solar=require('lunar-javascript').Solar;
const Pair=require('../js/pair.js');const R=require('../js/pair-render.js');const cfg=require('../js/iap-config.js');const PS=require('../js/pair-store.js');
const a={birthDate:'1980-01-03',birthTime:'12:00',gender:'男'},b={birthDate:'1984-02-05',birthTime:'12:00',gender:'女'};
const at=d=>Pair.analyze(a,b,{now:new Date(d)});
test('月柱依交節時刻切換，跨年、立春及閏月連續十二項',()=>{
 [['2026-12-03T12:00:00','己亥'],['2026-12-07T09:00:00','己亥'],['2026-12-07T11:00:00','庚子'],['2026-12-08T12:00:00','庚子']].forEach(([d,gz])=>assert.equal(at(d).months[0].monthPillar,gz));
 ['2026-12-31T12:00:00','2027-01-06T12:00:00','2024-02-04T12:00:00','2024-02-05T12:00:00','2020-05-23T12:00:00','1900-01-01T12:00:00','2100-12-31T12:00:00'].forEach(d=>{
  const months=Pair.buildMonths('丁','甲',new Date(d),'丑','午');assert.equal(months.length,12);assert.equal(new Set(months.map(m=>m.key)).size,12);
  const zhi='子丑寅卯辰巳午未申酉戌亥',gan='甲乙丙丁戊己庚辛壬癸';months.forEach((m,i)=>{
   ['key','label','startsOn','monthPillar','tone','text','rhythm','opener'].forEach(k=>assert.equal(typeof m[k],'string'));
   assert.ok(m.goodFor.length>=1&&m.goodFor.length<=2);assert.ok(m.watchOuts.length>=1&&m.watchOuts.length<=3);
   if(i){assert.equal(zhi.indexOf(m.monthPillar[1]),(zhi.indexOf(months[i-1].monthPillar[1])+1)%12);assert.equal(gan.indexOf(m.monthPillar[0]),(gan.indexOf(months[i-1].monthPillar[0])+1)%10);}
  });
 });
 assert.equal(at('2026-12-03T12:00:00').months[0].key,'2026-11');
 assert.equal(at('2026-12-08T12:00:00').months[0].key,'2026-12');
 assert.equal(at('2027-01-06T12:00:00').months[0].key,'2027-01');
 assert.equal(at('2024-02-04T12:00:00').months[0].monthPillar,'乙丑');assert.equal(at('2024-02-05T12:00:00').months[0].monthPillar,'丙寅');
});
test('流月可重現、句庫掃描與三層 DOM 權限可設定',()=>{
 const r=at('2026-12-08T12:00:00');assert.deepEqual(r,at('2026-12-08T12:00:00'));
 assert.deepEqual(require('../js/forbidden.js').scan(r.months.flatMap(m=>[m.text,m.rhythm,...m.goodFor,...m.watchOuts,m.opener])),[]);
 const free=R.renderResultHTML(r,{plus:false}),life=R.renderResultHTML(r,{plus:true,lifetime:true}),monthly=R.renderResultHTML(r,{plus:true,monthly:true});
 assert.ok(!free.includes(r.months[0].rhythm));assert.ok(!life.includes('data-month-detail'));assert.ok(!life.includes('data-month-card'));assert.ok(monthly.includes('data-month-card'));assert.equal((monthly.match(/data-month-detail/g)||[]).length,12);
 cfg.planFeatures.monthCard.push('lifetime');try{assert.match(R.renderResultHTML(r,{plus:true,lifetime:true}),/data-month-card/);}finally{cfg.planFeatures.monthCard.pop();}
});
test('已讀月份只存本機並納入 dump/兩種清除',()=>{
 const m=new Map(),mem={getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};
 const s=PS.create(mem,{hasSelf:()=>true});assert.equal(s.isNewMonth('p1','2026-12'),true);s.markMonthSeen('p1','2026-12');assert.equal(s.isNewMonth('p1','2026-12'),false);assert.equal(s.isNewMonth('p1','2027-01'),true);assert.ok(s.dump()[s.keys.monthSeen]);s.clearAllPairData();assert.deepEqual(s.dump(),{});
 global.localStorage=mem;const Store=require('../js/store.js');s.markMonthSeen('p1','2026-12');Store.clearAll();assert.deepEqual(s.dump(),{});delete global.localStorage;
});
