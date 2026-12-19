const test = require('node:test');
const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');
global.Solar = require('../vendor/lunar.js').Solar;
const Pair = require('../js/pair.js');
const Engine = require('../js/engine.js');
const R = require('../js/pair-rules.js');
const D = require('../js/pair-rules-data.js');
const Sections = require('../js/pair-sections.js');
const Forbidden = require('../js/forbidden.js');
const NOW = new Date(2026, 11, 12, 12);
const person = (date, unknownTime) => ({ birthDate: date, birthTime: unknownTime ? null : '12:00', gender: '男', unknownTime: !!unknownTime });
function totals(chart) {
  const out = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
  chart.pillars.forEach(p => {
    out[p.ganWuXing]++;
    p.cangGan.forEach((hidden, i) => { out[Engine.GAN_WUXING[hidden.gan]] += R.HIDDEN_WEIGHTS[i] || 0; });
  });
  return out;
}
function context(a, b, type) {
  const chartA = Pair.natal(a, 'same-day'), chartB = Pair.natal(b, 'same-day');
  const dayA = chartA.pillars[2], dayB = chartB.pillars[2];
  const result = Pair.analyze(a, b, { now: NOW, lateZiMode: 'same-day', relationType: type || 'general' });
  return {
    chartA, chartB, dayA, dayB, godA: result.relations.r6.aToB, godB: result.relations.r6.bToA,
    ...Object.fromEntries(['r1', 'r2', 'r3', 'r4'].map(k => [k, result.relations[k].code])),
    missing: result.missingTime, relationType: type || 'general', months: result.months,
    totA: totals(chartA), totB: totals(chartB)
  };
}
function check(sections) {
  assert.deepEqual(sections.map(s => s.id), Sections.ORDER);
  for (const section of sections) {
    assert.ok(section.body.trim(), section.id);
    const paragraphs = section.body.split('\n\n');
    assert.ok(paragraphs.length <= Sections.LIMITS.paragraphs, section.id);
    for (const paragraph of paragraphs) assert.ok(Array.from(paragraph).length <= Sections.LIMITS.paragraphChars, section.id + ': ' + paragraph);
  }
  assert.ok(sections.find(s => s.id === 'strengths').bullets.length <= Sections.LIMITS.strengths);
  assert.deepEqual(Forbidden.scan(sections.map(s => s.title + s.body)), []);
}
test('T2 十神溝通、衝突、修復句庫各涵蓋十神，地支分類皆有句且仍未審', () => {
  const gods = ['比肩', '劫財', '食神', '傷官', '正財', '偏財', '正官', '七殺', '正印', '偏印'];
  for (const key of ['communication', 'conflict', 'repair']) {
    assert.deepEqual(Object.keys(D.sentences[key]).sort(), gods.slice().sort());
    for (const god of gods) {
      const row = D.sentences[key][god];
      assert.ok(row.id && row.text && row.when && row.types);
      assert.equal(row.reviewed, false);
      assert.ok(row.text.length <= 60);
      assert.deepEqual(Forbidden.scan([row.text]), []);
    }
  }
  const seen = new Set();
  for (const a of Engine.ZHI) for (const b of Engine.ZHI) seen.add(R.branchRelation(a, b));
  assert.deepEqual([...seen].sort(), Object.keys(D.sentences.branchNotes).sort());
  for (const relation of seen) {
    const row = D.sentences.branchNotes[relation];
    assert.equal(row.reviewed, false);
    assert.ok(row.text.includes('可以先'));
    if (relation === 'xing' || relation === 'hai') assert.ok(row.text.includes('傳統分類'));
  }
});
test('T2 深入章節順序、雙向互補、日柱本氣、跨柱與時間摘要完整且長度有限', () => {
  const ctx = context(person('1990-07-11'), person('2019-01-27'));
  const report = Sections.build(ctx);
  check(report);
  const get = id => report.find(s => s.id === id).body;
  assert.match(get('elements-bidirectional'), /對方補你/);
  assert.match(get('elements-bidirectional'), /你補對方/);
  assert.match(get('elements-bidirectional'), /合起來/);
  assert.match(get('gods'), /年干／月干/);
  assert.match(get('gods'), /藏干本氣/);
  assert.match(get('day-palace'), /日支/);
  const months = Array.from({ length: 12 }, (_, i) => ({ label: '2026年' + (i + 1) + '月', tone: i % 2 ? '順' : '需多溝通' }));
  const timing = Sections.build({ ...ctx, months }).find(s => s.id === 'timing');
  assert.equal((timing.body.split('\n\n')[0].match(/2026年/g) || []).length, 3);
  assert.equal((timing.body.split('\n\n')[1].match(/2026年/g) || []).length, 3);
});
test('T2 跨柱五合及六合、對立、刑、害依柱位列舉，不加總改變等級', () => {
  const a = { pillars: [{ name: '年柱', gan: '甲', zhi: '子' }, { name: '日柱', gan: '乙', zhi: '寅' }] };
  const b = { pillars: [{ name: '月柱', gan: '己', zhi: '丑' }, { name: '日柱', gan: '庚', zhi: '午' }, { name: '時柱', gan: '壬', zhi: '卯' }] };
  const matches = Sections.crossPillars(a, b);
  assert.ok(matches.stems.some(r => r.a === '年柱' && r.b === '月柱'));
  assert.ok(matches.branches.some(r => r.a === '年柱' && r.b === '月柱' && r.relation === 'liuhe'));
  assert.ok(matches.branches.some(r => r.a === '年柱' && r.b === '日柱' && r.relation === 'duili'));
  assert.ok(matches.branches.some(r => r.a === '年柱' && r.b === '時柱' && r.relation === 'xing'));
  const hai = Sections.crossPillars({ pillars: [{ name: '月柱', gan: '甲', zhi: '子' }] }, { pillars: [{ name: '日柱', gan: '乙', zhi: '未' }] });
  assert.equal(hai.branches[0].relation, 'hai');
  assert.ok(matches.stems.every(row => !('score' in row)));
});
test('T2 缺時柱省略依賴項目並說明；同盤深入章節不重複專用預覽句', () => {
  const missing = Sections.build(context(person('1990-07-11', true), person('1992-02-02')));
  check(missing);
  const element = missing.find(s => s.id === 'elements-bidirectional').body;
  assert.match(element, /缺時柱/);
  assert.doesNotMatch(element, /補你|補對方|合起來/);
  assert.match(missing.find(s => s.id === 'cross-pillars').body, /缺時柱/);
  assert.doesNotMatch(missing.find(s => s.id === 'cross-pillars').body, /你的時干|你的時支/);
  const twin = Sections.build(context(person('1990-07-11'), person('1990-07-11')));
  assert.doesNotMatch(JSON.stringify(twin), /兩人的生辰相同/);
  for (const type of ['romantic', 'friend', 'family', 'work', 'general']) {
    const report = Sections.build(context(person('1990-07-11'), person('1992-02-02'), type));
    check(report);
    assert.equal(report.find(s => s.id === 'day-palace').title, ['general', 'romantic'].includes(type) ? '日柱／夫妻宮' : '日支互動');
  }
});
test('T2 固定 seed 一百組虛構日期：非空、可重現、不含生辰與數值評等；記錄耗時', t => {
  let seed = 712119;
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  function nextPerson() {
    const date = new Date(1980 + Math.floor(random() * 40), Math.floor(random() * 12), 1 + Math.floor(random() * 28));
    return person(date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0'), random() < 0.15);
  }
  let elapsed = 0;
  for (let i = 0; i < 100; i++) {
    const a = nextPerson(), b = nextPerson();
    const start = performance.now();
    const ctx = context(a, b, ['general', 'romantic', 'friend', 'family', 'work'][i % 5]);
    const sections = Sections.build(ctx);
    elapsed += performance.now() - start;
    check(sections);
    assert.deepEqual(Sections.build(ctx), sections);
    const packed = JSON.stringify(sections);
    assert.ok(!packed.includes(a.birthDate) && !packed.includes(b.birthDate));
    assert.doesNotMatch(packed, /\d+\s*分|%|準確率/);
  }
  t.diagnostic('analyze + natal context + 深入章節平均 ' + (elapsed / 100).toFixed(2) + ' ms（本機記錄，非手機門檻）');
});


test('T2 analyze 整合固定章節順序與依本月的三題開放問題', () => {
  const a=person('1990-07-11'),b=person('1992-02-02');
  const r=Pair.analyze(a,b,{now:NOW,relationType:'friend'});
  assert.deepEqual(r.report.map(s=>s.id),Pair.REPORT_ORDER);
  const questions=r.report.find(s=>s.id==='questions');
  assert.equal(questions.bullets.length,3);assert.equal(questions.bullets[2],r.months[0].opener);
  assert.equal(r.report.filter(s=>s.body.includes(require('../js/pair-copy.js').SAME_CHART)).length,0);
});

test('T2 一百組整合 analyze 輸出非空、相同輸入完全一致且無原始生辰', t => {
  let seed=20261212;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const next=()=>person(`${1980+Math.floor(rnd()*40)}-${String(1+Math.floor(rnd()*12)).padStart(2,'0')}-${String(1+Math.floor(rnd()*28)).padStart(2,'0')}`,rnd()<.2);
  let elapsed=0;
  for(let i=0;i<100;i++) {
    const a=next(),b=next(),options={now:NOW,relationType:['general','romantic','friend','family','work'][i%5]};
    const start=performance.now(),r=Pair.analyze(a,b,options);elapsed+=performance.now()-start;
    assert.equal(r.ok,true);assert.deepEqual(Pair.analyze(a,b,options),r);
    r.report.forEach(section=>assert.ok(section.body.trim()));
    const raw=JSON.stringify(r);assert.ok(!raw.includes(a.birthDate)&&!raw.includes(b.birthDate));
    assert.deepEqual(Forbidden.scan(r.report.map(s=>s.body)),[]);
  }
  t.diagnostic('完整 analyze 平均 '+(elapsed/100).toFixed(2)+' ms（開發機，尚非手機實測）');
});
