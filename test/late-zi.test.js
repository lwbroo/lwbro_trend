const test = require('node:test');
const assert = require('node:assert/strict');
const { Solar } = require('lunar-javascript');
global.Solar = Solar;
const Engine = require('../js/engine.js');
const IapConfig = require('../js/iap-config.js');

const profile = { birthDate: '1990-07-11', birthTime: '23:30', gender: '男' };

function dayTime(mode) {
  const chart = Engine.baziNatal(profile, { lateZiMode: mode });
  const day = chart.pillars.find(p => p.name === '日柱');
  const time = chart.pillars.find(p => p.name === '時柱');
  return { day: day.gan + day.zhi, time: time.gan + time.zhi, mode: chart.lateZiMode };
}

test('晚子時預設算當天，可改成次日，時柱不變', () => {
  assert.equal(IapConfig.lateZi.defaultMode, 'same-day');
  const same = dayTime('same-day');
  assert.equal(same.day, '丁丑');
  assert.equal(same.time, '壬子');
  assert.equal(same.mode, 'same-day');

  const next = dayTime('next-day');
  assert.equal(next.day, '戊寅');
  assert.equal(next.time, '壬子');

  Engine.setLateZiMode('next-day');
  try {
    const viaSetting = Engine.baziNatal(profile);
    const day = viaSetting.pillars.find(p => p.name === '日柱');
    assert.equal(day.gan + day.zhi, '戊寅');
    assert.equal(Engine.getLateZiMode(), 'next-day');
  } finally {
    Engine.setLateZiMode('same-day');
  }

  const noon = Engine.baziNatal(
    { birthDate: '1990-07-11', birthTime: '12:00', gender: '男' },
    { lateZiMode: 'next-day' }
  );
  const noonDay = noon.pillars.find(p => p.name === '日柱');
  assert.equal(noonDay.gan + noonDay.zhi, '丁丑');
});

test('不知道時辰不產生時柱', () => {
  const chart = Engine.baziNatal(
    { birthDate: '1990-07-11', birthTime: null, unknownTime: true, gender: '女' },
    { lateZiMode: 'same-day', unknownTime: true }
  );
  assert.equal(chart.timeUnknown, true);
  assert.equal(chart.pillars.some(p => p.name === '時柱'), false);
  assert.equal(chart.shiChen, '時辰不詳');
  const day = chart.pillars.find(p => p.name === '日柱');
  assert.equal(day.gan + day.zhi, '丁丑');
});
