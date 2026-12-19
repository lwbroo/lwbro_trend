const test=require('node:test');const assert=require('node:assert/strict');
global.Solar=require('lunar-javascript').Solar;
const Pair=require('../js/pair.js');const cfg=require('../js/iap-config.js');const PS=require('../js/pair-store.js');const F=require('../js/forbidden.js');
const rows=require('./fixtures/pair-general-legacy.json');const options={now:new Date('2026-12-12T12:00:00')};
test('general 原有預覽、等級與八章文字逐字保留二十組虛構案例',()=>{
 rows.forEach(row=>{const r=Pair.analyze(row.a,row.b,options);assert.deepEqual(r.preview,row.preview);assert.deepEqual(r.grade,row.grade);row.report.forEach(old=>assert.deepEqual((({id,title,body})=>({id,title,body}))(r.report.find(s=>s.id===old.id)),old));});
});
test('五種類型等級相同、卡關點問題家庭語氣不同且無空章',()=>{
 const row=rows[0];const reports=cfg.pair.relationTypes.map(t=>Pair.analyze(row.a,row.b,{...options,relationType:t.id}));
 assert.equal(new Set(reports.map(r=>r.grade.level)).size,1);
 ['stuck','questions','aspects'].forEach(id=>assert.equal(new Set(reports.map(r=>r.report.find(s=>s.id===id).body)).size,5));
 reports.forEach(r=>{r.report.forEach(s=>assert.ok(s.body));assert.deepEqual(F.scan(r.report.map(s=>s.body)),[]);});
 assert.equal(Pair.analyze(row.a,row.b,{...options,relationType:'invalid'}).relationType,'general');
});
test('舊資料遷移及 add/update 關係類型白名單',()=>{
 const m=new Map([['zwbz.pairs',JSON.stringify([{id:'old',birthDate:'1980-01-01',nickname:'虛構'}])]]);const mem={getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
 const s=PS.create(mem,{hasSelf:()=>true,hasPlus:()=>true});assert.equal(s.get('old').relationType,'general');
 assert.equal(s.update('old',{birthDate:'1980-01-01',relationType:'work'}).person.relationType,'work');
 assert.equal(s.add({birthDate:'1980-01-02',relationType:'bad'}).person.relationType,'general');s.clearAllPairData();assert.deepEqual(s.dump(),{});
});
