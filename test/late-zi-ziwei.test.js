const test = require('node:test');
const assert = require('node:assert/strict');
global.self = global;
global.iztro = require('../vendor/iztro.min.js');
global.Solar = require('../vendor/lunar.js').Solar;
const Engine = require('../js/engine.js');
const IapConfig = require('../js/iap-config.js');
const baseline = require('./fixtures/ziwei-late-zi-baseline.json');
const profile = { birthDate: '1990-07-11', birthTime: '23:30', gender: '男' };
function summary(c) {
  const life = c.palaces.find(p => p.name === '命宮');
  return {
    solarDate: c.solarDate, lunarDate: c.lunarDate, chineseDate: c.chineseDate,
    time: c.time, timeRange: c.timeRange, earthlyBranchOfSoulPalace: c.earthlyBranchOfSoulPalace,
    life: { earthlyBranch: life.earthlyBranch, majorStars: life.majorStars.map(s => s.name) }
  };
}
function chart(p, mode, aligned) {
  const before = IapConfig.lateZi.alignZiwei;
  IapConfig.lateZi.alignZiwei = aligned;
  try { return Engine.ziweiNatal(p, { lateZiMode: mode }); }
  finally { IapConfig.lateZi.alignZiwei = before; }
}
function stable(c) {
  return JSON.parse(JSON.stringify(c, (key, value) => typeof value === 'function' ? undefined : value));
}
test('T7 預設旗標關閉：改動前五個時間點的日期、命宮與主星快照完全相同', () => {
  assert.equal(IapConfig.lateZi.alignZiwei, false);
  for (const [birthTime, expected] of Object.entries(baseline)) {
    for (const mode of ['same-day', 'next-day']) {
      const p = { ...profile, birthTime };
      assert.deepEqual(summary(chart(p, mode, false)), expected);
      assert.deepEqual(stable(chart(p, mode, false)), stable(iztro.astro.bySolar('1990-7-11', Engine.hourToTimeIndex(+birthTime.slice(0, 2)), '男', true, 'zh-TW')));
    }
  }
});
test('T7 對齊旗標：當天與次日的紫微日期、日柱和八字錨點一致，不洩漏全域設定', () => {
  const before = iztro.astro.getConfig();
  for (const [mode, date, day] of [['same-day', '1990-7-11', '丁丑'], ['next-day', '1990-7-12', '戊寅']]) {
    const c = chart(profile, mode, true);
    assert.equal(c.solarDate, date);
    assert.equal(c.chineseDate.split(' ')[2], day);
    const b = Engine.baziNatal(profile, { lateZiMode: mode });
    const p = b.pillars.find(p => p.name === '日柱');
    assert.equal(p.gan + p.zhi, day);
    const time = b.pillars.find(p => p.name === '時柱');
    assert.equal(time.gan + time.zhi, '壬子');
    const expected = iztro.astro.bySolar(date, 0, '男', true, 'zh-TW');
    assert.deepEqual(stable(c.palaces), stable(expected.palaces));
    assert.equal(c.lunarDate, expected.lunarDate);
    assert.equal(c.time, '晚子時');
    assert.deepEqual(iztro.astro.getConfig(), before);
  }
  assert.notDeepEqual(summary(chart(profile, 'same-day', true)), summary(chart(profile, 'next-day', true)));
});
test('T7 非晚子時整天各時與旗標關閉完全相同，月底及年末不重複換日', () => {
  for (let h = 0; h < 24; h++) {
    const p = { ...profile, birthTime: String(h).padStart(2, '0') + ':30' };
    for (const mode of ['same-day', 'next-day']) {
      if (h !== 23) assert.deepEqual(stable(chart(p, mode, true)), stable(chart(p, mode, false)));
    }
  }
  for (const [date, expected] of [['2000-02-28', '2000-2-29'], ['2000-02-29', '2000-3-1'], ['1999-12-31', '2000-1-1']]) {
    const p = { ...profile, birthDate: date };
    const c = chart(p, 'next-day', true);
    assert.equal(c.solarDate, expected);
    const b = Engine.baziNatal(p, { lateZiMode: 'next-day' }).pillars[2];
    assert.equal(c.chineseDate.split(' ')[2], b.gan + b.zhi);
  }
});
test('T7 daily、createAnalyzer 與直接排盤使用同一個晚子時設定入口', () => {
  const before = IapConfig.lateZi.alignZiwei;
  IapConfig.lateZi.alignZiwei = true;
  const target = new Date(2026, 11, 12, 12);
  try {
    for (const mode of ['same-day', 'next-day']) {
      Engine.setLateZiMode(mode);
      const direct = Engine.ziweiNatal(profile).horoscope(target);
      const daily = Engine.daily(profile, target);
      assert.equal(daily.ziwei.daily.palaceIndex, direct.daily.index);
      const analyzer = Engine.createAnalyzer(profile);
      const keys = analyzer('2026-12-12');
      assert.equal(keys.ziweiHuaLu, direct.daily.mutagen[0]);
      const explicit = Engine.createAnalyzer(profile, { lateZiMode: mode });
      assert.deepEqual(explicit('2026-12-12'), keys);
    }
  } finally {
    IapConfig.lateZi.alignZiwei = before;
    Engine.setLateZiMode('same-day');
  }
});
