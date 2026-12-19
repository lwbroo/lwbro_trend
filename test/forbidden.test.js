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
