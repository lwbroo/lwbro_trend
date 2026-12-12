const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { spawnSync } = require('node:child_process');
const {validate,generate} = require('../scripts/build-pair-rules.js');
const data = require('../data/pair-rules.json');
const Forbidden = require('../js/forbidden.js');
function strings(v) {
  if (typeof v === 'string') return [v];
  if (!v || typeof v !== 'object') return [];
  return Object.entries(v).filter(([k]) => !['id','when','types'].includes(k)).flatMap(([,x]) => strings(x));
}
test('規則 schema、唯一 id、產生檔同步與禁用詞全數涵蓋', () => {
  validate(data);
  assert.equal(fs.readFileSync(require.resolve('../js/pair-rules-data.js'),'utf8'),generate(data));
  assert.deepEqual(require('../js/pair-rules-data.js'),data);
  assert.deepEqual(Forbidden.scan(strings([data.sentences,data.gradeRules,data.monthRules])),[]);
  assert.ok(Forbidden.scan(strings({text:'保證'})).length);
  const bad=structuredClone(data);bad.gradeRules[0].when.unknown=[];assert.throws(()=>validate(bad));
  bad.gradeRules[0].when={};bad.gradeRules[1].id=bad.gradeRules[0].id;assert.throws(()=>validate(bad));
});
test('規則審查檢查預設警告、release 阻擋', () => {
  const run = args=>spawnSync(process.execPath,['scripts/build-pair-rules.js','--check-reviewed',...args],{encoding:'utf8'});
  assert.equal(run([]).status,0);assert.equal(run(['--release']).status,1);
});
test('dev 模式才顯示審查狀態與章節未審徽章', () => {
  const R=require('../js/pair-render.js');
  const result={preview:{},report:[{id:'combo',title:'組合',body:'傾向互相理解。'}],months:[]};
  global.location={search:''};let html=R.renderResultHTML(result,{plus:true,lifetime:true});assert.ok(!html.includes('未審'));
  global.location.search='?dev=1';html=R.renderResultHTML(result,{plus:true,lifetime:true});assert.match(html,/未審/);assert.match(html,/0.1.0/);delete global.location;
});


test('schema 拒絕缺 id、裸字串、空文字和破損審稿欄位', () => {
  const invalid = change => { const bad = structuredClone(data); change(bad); assert.throws(() => validate(bad)); };
  invalid(d => { delete d.sentences.SAME_CHART.id; });
  invalid(d => { d.sentences.SAME_CHART = '裸字串'; });
  invalid(d => { d.sentences.SAME_CHART.text = ' '; });
  invalid(d => { delete d.sentences.SAME_CHART.reviewed; });
  invalid(d => { d.sentences.SAME_CHART.note = null; });
  invalid(d => { d.sentences.SAME_CHART.types = ['unknown']; });
  invalid(d => { d.sentences.SAME_CHART.types = []; });
  invalid(d => { d.gradeRules[0].reason = ''; });
  invalid(d => { d.gradeRules[0].level = '未定義'; });
  invalid(d => { d.monthRules[0].kind = 'unknown'; });
  invalid(d => { d.monthRules[0].tone = '未定義'; });
});

test('schema 拒絕非物件 when、非陣列條件、非法代碼與越界條件', () => {
  for (const when of [null, [], '', {r1:'same'}, {r1:[]}, {r1:['unknown']}, {god:['比肩']}]) {
    const bad = structuredClone(data); bad.gradeRules[0].when = when; assert.throws(() => validate(bad));
  }
  for (const when of [{branchAny:['unknown']}, {godAny:['未知']}, {r1:['same']}]) {
    const bad = structuredClone(data); bad.monthRules[0].when = when; assert.throws(() => validate(bad));
  }
  const good = structuredClone(data);
  good.sentences.SAME_CHART.when = {god:['比肩'],relation:['liuhe'],type:['general']};
  assert.equal(validate(good), good);
});

test('schema 拒絕必要 meta/table 缺漏和權重錯誤', () => {
  const invalid = change => { const bad = structuredClone(data); change(bad); assert.throws(() => validate(bad)); };
  invalid(d => { delete d.meta.school; }); invalid(d => { delete d.meta.reviewer.name; });
  invalid(d => { d.meta.changelog = []; }); invalid(d => { d.tables.levels[0] = '其他'; });
  invalid(d => { d.tables.hiddenWeights = [0.6,-1,0.1]; });
  invalid(d => { delete d.tables.liuHe; }); invalid(d => { d.tables.ganHe[0][0] = '子'; });
});
