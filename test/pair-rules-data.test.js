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
