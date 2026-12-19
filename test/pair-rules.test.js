const test = require('node:test');
const assert = require('node:assert/strict');
const { Solar } = require('lunar-javascript');
global.Solar = Solar;
const Engine = require('../js/engine.js');
const PairRules = require('../js/pair-rules.js');
const Pair = require('../js/pair.js');
const Forbidden = require('../js/forbidden.js');

const NOW = new Date('2026-12-12T12:00:00');

function person(date, time, gender) {
  return { birthDate: date, birthTime: time || '12:00', gender: gender || '男', unknownTime: !time && time !== undefined ? true : false };
}
function dated(date, gender) {
  return { birthDate: date, birthTime: '12:00', gender: gender || '男', unknownTime: false };
}

test('日支、日干、年支、五行各有正例與反例', () => {
  assert.equal(PairRules.branchRelation('子', '丑'), 'liuhe');
  assert.equal(PairRules.branchRelation('寅', '亥'), 'liuhe');
  assert.equal(PairRules.branchRelation('午', '未'), 'liuhe');
  assert.equal(PairRules.branchRelation('子', '午'), 'duili');
  assert.equal(PairRules.branchRelation('子', '寅'), 'none');

  assert.equal(PairRules.stemHe('甲', '己'), 'he');
  assert.equal(PairRules.stemHe('乙', '庚'), 'he');
  assert.equal(PairRules.stemHe('丙', '辛'), 'he');
  assert.equal(PairRules.stemHe('甲', '乙'), 'none');

  assert.equal(PairRules.zodiacRelation('申', '子'), 'sanhe');
  assert.equal(PairRules.zodiacRelation('子', '丑'), 'liuhe');
  assert.equal(PairRules.zodiacRelation('子', '午'), 'duili');
  assert.equal(PairRules.zodiacRelation('子', '寅'), 'none');

  assert.equal(PairRules.elementRelation('木', '木'), 'same');
  assert.equal(PairRules.elementRelation('木', '火'), 'a_sheng_b');
  assert.equal(PairRules.elementRelation('火', '木'), 'b_sheng_a');
  assert.equal(PairRules.elementRelation('木', '土'), 'a_ke_b');
  assert.equal(PairRules.elementRelation('木', '金'), 'b_ke_a');

  assert.equal(PairRules.monthTone('七殺', '比肩'), '需多溝通');
  assert.equal(PairRules.monthTone('傷官', '食神'), '需多溝通');
  assert.equal(PairRules.monthTone('劫財', '正印'), '需多溝通');
  assert.equal(PairRules.monthTone('正印', '比肩'), '順');
  assert.equal(PairRules.monthTone('食神', '正財'), '平');

  assert.equal(PairRules.gradeFrom({ r1: 'same', r2: 'liuhe', r3: 'none', r4: 'none' }).level, '很貼近');
  assert.equal(PairRules.gradeFrom({ r1: 'a_ke_b', r2: 'none', r3: 'none', r4: 'duili' }).level, '差異較大');
  assert.equal(PairRules.gradeFrom({ r1: 'same', r2: 'duili', r3: 'none', r4: 'none' }).level, '需磨合');
  assert.equal(PairRules.gradeFrom({ r1: 'same', r2: 'none', r3: 'none', r4: 'none' }).level, '平順');
  PairRules.LEVELS.forEach(level => assert.equal(PairRules.GRADE_RULES.some(r => r.level === level), true));
});

test('二十組虛構日期可排出五級之一，且不含生辰與分數', () => {
  const dates = [
    '1980-01-03', '1980-01-04', '1980-01-06', '1980-01-10', '1980-01-11',
    '1984-02-04', '1984-02-05', '1990-07-07', '1990-07-08', '1990-07-11',
    '2000-01-01', '2000-05-23', '2019-01-27', '2020-05-23', '2024-02-04',
    '2024-02-05', '1900-01-01', '1949-10-01', '1975-06-15', '2010-11-20'
  ];
  assert.equal(dates.length, 20);
  dates.forEach((date, i) => {
    const other = dates[(i + 3) % dates.length];
    const result = Pair.analyze(dated(date, '男'), dated(other, '女'), { lateZiMode: 'same-day', now: NOW });
    assert.equal(result.ok, true, date);
    assert.equal(PairRules.LEVELS.includes(result.grade.level), true);
    const packed = JSON.stringify(result);
    assert.equal(packed.includes(date), false, date);
    assert.equal(packed.includes(other), false, other);
    assert.equal(/\d+\s*分|%|準確率/.test(packed), false);
    const strings = [result.preview.level, result.preview.reason, result.preview.wuxingLine, result.preview.dayBranchLine, result.preview.friction]
      .concat(result.report.map(m => m.title + m.body))
      .concat(result.months.map(m => m.text))
      .concat([result.digest.text]);
    assert.deepEqual(Forbidden.scan(strings), []);
  });
});

test('已知日支相合與對立', () => {
  const he = Pair.analyze(dated('1990-07-11'), dated('2019-01-27'), { lateZiMode: 'same-day', now: NOW });
  assert.equal(he.relations.r2.code, 'liuhe');
  assert.equal(he.grade.level, '很貼近');
  const clash = Pair.analyze(dated('1980-01-04'), dated('1980-01-10'), { lateZiMode: 'same-day', now: NOW });
  assert.equal(clash.relations.r2.code, 'duili');
  assert.equal(clash.relations.r2.label.includes('沖'), false);
  assert.equal(clash.grade.level, '需磨合');
});

test('相同生辰、缺時柱、流月會隨月份改變', () => {
  const twin = Pair.analyze(dated('1991-05-05', '女'), dated('1991-05-05', '女'), { lateZiMode: 'same-day', now: NOW });
  assert.equal(twin.sameChart, true);
  assert.match(twin.preview.sameChartNote, /生辰相同/);
  assert.equal(twin.preview.reason.includes('生辰相同'), false);
  const previewHtml = require('../js/pair-render.js').renderPreviewHTML(twin);
  assert.equal(previewHtml.split('兩人的生辰相同').length - 1, 1);

  const unknown = Pair.analyze(
    dated('1991-05-05'),
    { birthDate: '1992-06-06', birthTime: null, unknownTime: true, gender: '男' },
    { lateZiMode: 'same-day', now: NOW }
  );
  assert.equal(unknown.missingTime, true);
  assert.match(unknown.preview.missingTimeNote, /缺時柱/);

  const jan = Pair.analyze(dated('1990-07-11'), dated('2019-01-27'), { lateZiMode: 'same-day', now: new Date('2026-01-15T12:00:00') });
  const feb = Pair.analyze(dated('1990-07-11'), dated('2019-01-27'), { lateZiMode: 'same-day', now: new Date('2026-02-15T12:00:00') });
  assert.equal(jan.months.length, 12);
  assert.notEqual(jan.digest.label, feb.digest.label);
  assert.notEqual(jan.digest.text, feb.digest.text);
  assert.match(jan.digest.text, /會隨月份更換/);
});

test('立春、節氣、閏月與邊界日', () => {
  const year = chart => chart.pillars[0].gan + chart.pillars[0].zhi;
  const month = chart => chart.pillars[1].gan + chart.pillars[1].zhi;
  const at = (date) => Engine.baziNatal({ birthDate: date, birthTime: '12:00', gender: '男' }, { lateZiMode: 'same-day' });
  assert.equal(year(at('2024-02-04')), '癸卯');
  assert.equal(year(at('2024-02-05')), '甲辰');
  assert.equal(month(at('1990-07-07')), '壬午');
  assert.equal(month(at('1990-07-08')), '癸未');
  assert.equal(month(at('2020-05-23')), '辛巳');
  assert.equal(Pair.validateBirth(dated('1900-01-01'), new Date('2026-12-12')).ok, true);
  assert.equal(Pair.validateBirth(dated('2100-12-31'), new Date('2100-12-31T00:00:00')).ok, true);
  assert.equal(Pair.validateBirth(dated('1899-12-31'), NOW).ok, false);
  assert.equal(Pair.validateBirth(dated('2101-01-01'), new Date('2101-01-02')).ok, false);
});
