const test = require('node:test');
const assert = require('node:assert/strict');
const { Solar } = require('lunar-javascript');

const GAN = '甲乙丙丁戊己庚辛壬癸';
const ZHI = '子丑寅卯辰巳午未申酉戌亥';

function jdn(y, m, d) {
  const a = Math.floor((14 - m) / 12);
  const yy = y + 4800 - a;
  const mm = m + 12 * a - 3;
  return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
}
function gz(index) {
  const i = ((index % 60) + 60) % 60;
  return GAN[i % 10] + ZHI[i % 12];
}
function formula(y, m, d) {
  return gz((jdn(y, m, d) + 49) % 60);
}

test('四個日柱錨點', () => {
  const anchors = {
    '1900-01-01': '甲戌',
    '1949-10-01': '甲子',
    '2000-01-01': '戊午',
    '2019-01-27': '甲子'
  };
  Object.entries(anchors).forEach(([date, expect]) => {
    const [y, m, d] = date.split('-').map(Number);
    const lunar = Solar.fromYmd(y, m, d).getLunar().getDayInGanZhi();
    assert.equal(formula(y, m, d), expect, date);
    assert.equal(lunar, expect, 'lunar ' + date);
  });
});

test('1900-01-01 至 2100-12-31 日柱公式與 lunar-javascript 一致', { timeout: 120000 }, () => {
  let n = 0;
  let bad = 0;
  let sample = '';
  for (let y = 1900; y <= 2100; y++) {
    for (let m = 1; m <= 12; m++) {
      const dim = new Date(y, m, 0).getDate();
      for (let d = 1; d <= dim; d++) {
        const lunar = Solar.fromYmd(y, m, d).getLunar().getDayInGanZhi();
        const expect = formula(y, m, d);
        if (lunar !== expect) {
          bad++;
          if (!sample) sample = y + '-' + m + '-' + d + ' lunar=' + lunar + ' formula=' + expect;
        }
        n++;
      }
    }
  }
  assert.equal(n, 73414);
  assert.equal(bad, 0, sample);
});
