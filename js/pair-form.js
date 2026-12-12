/*
 * pair-form.js — 合盤表單送出後要保留的欄位與錯誤橫幅。
 * 驗證失敗時留下已填內容；成功時清掉舊錯誤。
 */
const PairForm = (() => {
  'use strict';

  function remember(person) {
    const p = person || {};
    return {
      nickname: p.nickname || '',
      relationType: p.relationType || 'general',
      birthDate: p.birthDate || '',
      birthTime: p.unknownTime ? '' : (p.birthTime || ''),
      unknownTime: !!p.unknownTime,
      gender: p.gender || '',
      consent: !!p.consent,
      save: p.save !== false
    };
  }

  function afterValidation(person, check, options) {
    const draft = remember(person);
    if (!person || !person.consent) {
      return { ok: false, banner: '請先勾選已確認對方知情或同意', draft };
    }
    if (options && options.missingSelf) {
      return { ok: false, banner: '請先到「設定」輸入自己的出生資料', draft };
    }
    if (!check || !check.ok) {
      return { ok: false, banner: (check && check.message) || '無法計算', draft };
    }
    return { ok: true, banner: '', draft: null };
  }

  /** 從首頁或表單打開限額付費牆。不改目前畫面，表單會留下草稿。 */
  function openLimitPaywall(state, formValues) {
    const next = Object.assign({}, state, {
      paywall: true,
      paywallSource: 'limit',
      scrollPaywall: true
    });
    if (state.view === 'form') next.draft = formValues ? remember(formValues) : state.draft;
    return next;
  }

  /** 關掉付費牆，回到打開前的畫面與草稿。 */
  function closePaywall(state) {
    return Object.assign({}, state, { paywall: false, scrollPaywall: false });
  }

  return { remember, afterValidation, openLimitPaywall, closePaywall };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = PairForm;
