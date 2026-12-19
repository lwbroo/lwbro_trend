const test = require('node:test');
const assert = require('node:assert/strict');
const PairCopy = require('../js/pair-copy.js');
const Forbidden = require('../js/forbidden.js');
const IapConfig = require('../js/iap-config.js');

test('句庫與等級理由沒有禁用詞', () => {
  const hits = Forbidden.scan(PairCopy.allStrings().concat(Object.values(IapConfig.copy)));
  assert.deepEqual(hits, []);
});

test('免責句可以說明不構成醫療建議，其他句子不行', () => {
  const allowed = Forbidden.scan(['本報告依傳統八字規則整理，僅供自我觀察與娛樂參考，不構成醫療、財務、法律或感情決策的建議。不同流派算法有差異。']);
  assert.deepEqual(allowed, []);
  const blocked = Forbidden.scan(['這份報告可以做醫療診斷']);
  assert.equal(blocked.length > 0, true);
});

test('所有新增畫面、圖卡、匯出與 JSON 文案均掃描禁用詞', () => {
  const fs=require('node:fs'),path=require('node:path');
  function collect(v) { return typeof v === 'string' ? [v] : (v && typeof v === 'object' ? Object.values(v).flatMap(collect) : []); }
  const copy=collect(IapConfig.copy).concat(collect(IapConfig.products.monthly.includes),collect(IapConfig.products.lifetime.includes));
  // 靜態畫面片段包含中文的字串也納入，動態內容另掃實際輸出。
  ['pair-ui.js','pair-render.js','pair-export.js','pair-form.js'].forEach(name=>{
    const source=fs.readFileSync(path.join(__dirname,'../js',name),'utf8');
    for(const match of source.matchAll(/'((?:[^'\\]|\\.)*)'/g)) if(/[\u4e00-\u9fff]/.test(match[1])) copy.push(match[1].replace(/<[^>]*>/g,''));
  });
  assert.deepEqual(Forbidden.scan(copy),[]);
  global.Solar=require('lunar-javascript').Solar;
  const Pair=require('../js/pair.js'),Export=require('../js/pair-export.js');
  const a={birthDate:'1980-01-03',birthTime:'12:00',gender:'男'},b={birthDate:'1984-02-05',birthTime:'12:00',gender:'女'};
  IapConfig.pair.relationTypes.forEach(type=>{
    const r=Pair.analyze(a,b,{relationType:type.id,now:new Date('2026-12-12T12:00:00')});
    [{plus:true,lifetime:true},{plus:true,monthly:true}].forEach(access=>assert.deepEqual(Forbidden.scan(Export.reportLines(r,access)),[]));
    assert.deepEqual(Forbidden.scan(Export.previewLines(r)),[]);
  });
});
