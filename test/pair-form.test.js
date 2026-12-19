const test = require('node:test');
const assert = require('node:assert/strict');
const PairForm = require('../js/pair-form.js');

test('驗證失敗保留已填欄位', () => {
  const person = {
    nickname: '朋友',
    birthDate: '1992-03-15',
    birthTime: '14:00',
    unknownTime: false,
    gender: '',
    consent: true,
    save: true
  };
  const step = PairForm.afterValidation(person, { ok: false, message: '請選擇性別' }, { missingSelf: false });
  assert.equal(step.ok, false);
  assert.equal(step.banner, '請選擇性別');
  assert.equal(step.draft.nickname, '朋友');
  assert.equal(step.draft.birthDate, '1992-03-15');
  assert.equal(step.draft.birthTime, '14:00');
  assert.equal(step.draft.consent, true);
  assert.equal(step.draft.gender, '');
});

test('成功送出時清掉舊錯誤', () => {
  const person = {
    nickname: '朋友',
    birthDate: '1992-03-15',
    birthTime: '14:00',
    gender: '女',
    consent: true,
    save: true
  };
  const step = PairForm.afterValidation(person, { ok: true }, { missingSelf: false });
  assert.equal(step.ok, true);
  assert.equal(step.banner, '');
  assert.equal(step.draft, null);
});
