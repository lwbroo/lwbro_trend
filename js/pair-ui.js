/*
 * pair-ui.js — 合盤分頁、付費牆、設定裡的晚子時與還原購買。
 */
const PairUI = (() => {
  'use strict';

  const esc = PairRender.esc;
  let state = fresh();
  let bound = false;

  function fresh() {
    return { view: 'home', editingId: null, result: null, paywall: false, paywallSource: 'preview', banner: '', showExport: false, shareNickname: false, otherNickname: '', draft: null, scrollPaywall: false };
  }
  function store() { return PairStore.browser; }
  function events() { return PairEvents.browser; }
  function access() {
    try { return PairPurchases.snapshot().access; }
    catch (e) { return { plus: false, monthly: false, lifetime: false }; }
  }
  function selfProfile() {
    return (typeof Store !== 'undefined' && Store.getProfile) ? Store.getProfile() : null;
  }

  function personFromProfile(p) {
    return {
      nickname: (p && p.name) || '本人',
      birthDate: p.birthDate,
      birthTime: p.birthTime,
      unknownTime: false,
      gender: p.gender
    };
  }

  function planLabel() {
    const snap = PairPurchases.snapshot();
    if (!snap.configured && snap.native) return IapConfig.copy.unavailable;
    if (!snap.native && !snap.configured) return IapConfig.copy.unavailable;
    if (!snap.native) return IapConfig.copy.webOnly;
    const a = snap.access;
    if (a.monthly) return '合盤 Plus 月訂使用中';
    if (a.lifetime) return '合盤 Plus 買斷使用中';
    if (a.plus) return '合盤 Plus 使用中';
    return PairStore.limitLabel() + ' · 預覽卡';
  }

  function refreshSettings() {
    const box = document.getElementById('pair-late-zi');
    if (box) {
      const cur = store().getLateZi();
      box.innerHTML = IapConfig.lateZi.modes.map(m =>
        '<label class="inline"><input type="radio" name="late-zi" value="' + esc(m.id) + '"' + (m.id === cur ? ' checked' : '') + '> ' + esc(m.label) + '</label>'
      ).join('') + '<p class="hint">' + (IapConfig.lateZi.alignZiwei ? '八字與紫微使用同一種算法' : '晚子時設定影響八字日柱；紫微維持原本時辰算法。') + '</p>';
    }
    const plan = document.getElementById('pair-plan');
    if (plan) {
      plan.textContent = planLabel();
      let tools=document.getElementById('pair-plan-tools');
      if (!tools) { tools=document.createElement('div'); tools.id='pair-plan-tools'; plan.after(tools); }
      tools.innerHTML='<button type="button" class="btn-ghost" data-action="settings-paywall">查看方案</button>' + PairRender.renderFunnelHTML(events().snapshot().counts);
    }
    const restore = document.getElementById('pair-restore-btn');
    if (restore) {
      const model = PairPurchases.paywall();
      restore.disabled = !!model.restoreDisabled;
    }
  }

  function renderHome() {
    const self = selfProfile();
    const people = store().list();
    const gate = store().canAdd();
    const rows = people.map(p =>
      '<li class="pair-person">' +
        '<span>' + esc(p.nickname || '未命名') + ' · ' + esc((IapConfig.pair.relationTypes.find(t => t.id === p.relationType) || IapConfig.pair.relationTypes[0]).label) + ' · ' + esc(p.birthDate) + (p.unknownTime ? ' · 不知道時辰' : ' · ' + esc(p.birthTime || '')) + '</span>' +
        '<span class="pair-actions">' +
          '<button type="button" class="btn-mini" data-action="pair" data-id="' + esc(p.id) + '">與本人合盤</button>' +
          '<button type="button" class="btn-mini" data-action="edit" data-id="' + esc(p.id) + '">編輯</button>' +
          '<button type="button" class="btn-mini danger" data-action="delete" data-id="' + esc(p.id) + '">刪除</button>' +
        '</span></li>'
    ).join('');
    const history = store().history().slice(-8).reverse().map(h => {
      const person = store().get(h.personId);
      const name = person ? (person.nickname || '未命名') : '已刪除的檔案';
      return '<li>' + esc(name) + ' · ' + esc(h.gradeLevel) + '</li>';
    }).join('');
    return (
      '<div class="card">' +
        '<h2>合盤 <span class="hint">' + esc(store().counterLabel()) + '</span></h2>' +
        '<p>輸入另一個人的生辰，先看免費預覽：整體等級、五行一句話，和一個最容易卡關的地方。對方原始生辰只存在這台裝置。</p>' +
        (self ? '<p class="hint">本人：' + esc(self.name || '我') + '</p>' : '<p class="notice">請先到「設定」輸入自己的出生資料。</p>') +
        (people.length ? '<ul class="pair-people">' + rows + '</ul>' : '<p class="empty-hint">還沒有其他合盤對象。</p>') +
        '<div class="pair-actions">' +
          '<button type="button" class="btn-primary" data-action="start"' + (self ? '' : ' disabled') + '>開始合盤</button>' +
        '</div>' +
        (gate.code === 'limit'
          ? '<p class="hint">' + PairStore.limitLabel() + '。</p><button type="button" class="btn-primary" data-action="open-limit-paywall">看合盤 Plus</button>'
          : '') +
      '</div>' +
      (history ? '<div class="card"><h2>合盤紀錄</h2><ul>' + history + '</ul></div>' : '')
    );
  }

  function renderForm() {
    const editing = state.editingId ? store().get(state.editingId) : null;
    const p = state.draft || editing || {};
    const atLimit = !editing && store().canAdd().code === 'limit';
    return (
      '<form class="card" id="pair-form">' +
        '<h2>' + (editing ? '編輯合盤對象' : '新增另一個人') + '</h2>' +
        '<p class="hint">請確認對方知情或同意；對方原始生辰只存在你的手機，不會上傳。</p>' +
        '<div class="field-row"><span class="field-label">暱稱</span><input type="text" name="nickname" maxlength="20" value="' + esc(p.nickname || '') + '" placeholder="（選填，只存這台裝置）"></div>' +
        '<div class="field-row"><label for="pair-relation-type">關係類型</label><select id="pair-relation-type" name="relationType">' + IapConfig.pair.relationTypes.map(t => '<option value="' + esc(t.id) + '"' + ((p.relationType || 'general') === t.id ? ' selected' : '') + '>' + esc(t.label) + '</option>').join('') + '</select></div>' +
        '<div class="field-row"><span class="field-label">出生日期</span><input type="date" name="date" required min="1900-01-01" max="2100-12-31" value="' + esc(p.birthDate || '') + '"></div>' +
        '<div class="field-row"><span class="field-label">出生時間</span><input type="time" name="time" ' + (p.unknownTime ? '' : 'required') + ' value="' + esc(p.birthTime || '') + '"' + (p.unknownTime ? ' disabled' : '') + '></div>' +
        '<div class="field-row"><label class="inline"><input type="checkbox" name="unknown"' + (p.unknownTime ? ' checked' : '') + '> 不知道時辰</label></div>' +
        '<div class="field-row"><span class="field-label">性別</span>' +
          '<label class="inline"><input type="radio" name="gender" value="男"' + (p.gender === '男' ? ' checked' : '') + '> 男</label>' +
          '<label class="inline"><input type="radio" name="gender" value="女"' + (p.gender === '女' ? ' checked' : '') + '> 女</label>' +
        '</div>' +
        '<div class="field-row"><label class="inline"><input type="checkbox" name="consent"' + (p.consent ? ' checked' : '') + '> 我已確認對方知情或同意，或我只輸入不可識別資料</label></div>' +
        (editing ? '' : '<div class="field-row"><label class="inline"><input type="checkbox" name="save"' + (p.save === false || atLimit ? '' : ' checked') + '> 儲存到我的檔案</label></div>') +
        (atLimit ? '<p class="notice">' + PairStore.limitLabel() + '。這次仍可看預覽，但不會新增存檔。</p><button type="button" class="btn-primary" data-action="open-limit-paywall">看合盤 Plus</button>' : '') +
        '<div class="pair-actions"><button type="submit" class="btn-primary">看預覽</button><button type="button" class="btn-ghost" data-action="back">返回</button></div>' +
      '</form>'
    );
  }

  function renderResult() {
    const a = access();
    const actions =
      '<div class="field-row"><label class="inline"><input type="checkbox" id="pair-share-nickname" name="share-nickname"' + (state.shareNickname ? ' checked' : '') + '> 在圖上顯示暱稱</label><span class="hint">預設顯示為「我們」</span></div>' +
      '<div class="pair-actions">' +
        '<button type="button" class="btn-ghost" data-action="share">分享預覽卡</button>' +
        (PairRender.can(a, 'export')
          ? '<button type="button" class="btn-ghost" data-action="export-png">匯出圖片</button><button type="button" class="btn-ghost" data-action="export-pdf">匯出 PDF</button>'
          : '<button type="button" class="btn-primary" data-action="unlock">解鎖完整報告</button><button type="button" class="btn-ghost" data-action="export-locked">匯出完整報告</button>') +
        '<button type="button" class="btn-ghost" data-action="back">返回</button>' +
      '</div>';
    return renderHome() + PairRender.renderResultHTML(state.result, a) + (IapConfig.aiQa && IapConfig.aiQa.enabled ? '<button type="button" data-action="ai-qa">AI 問答</button>' : '') + actions;
  }

  function render() {
    const root = document.getElementById('pair-root');
    if (!root) return;
    const banner = state.banner ? '<p class="notice" role="status">' + esc(state.banner) + '</p>' : '';
    const onResult = state.view === 'result' && state.result;
    root.innerHTML = PairRender.composeScreen(state, {
      banner: banner,
      home: state.view === 'form' || onResult ? '' : renderHome(),
      form: state.view === 'form' ? renderForm() : '',
      result: onResult ? renderResult() : '',
      paywall: state.paywall ? PairRender.renderPaywallHTML(PairPurchases.paywall()) : ''
    });
    refreshSettings();
    if (state.scrollPaywall) {
      state.scrollPaywall = false;
      const wall = document.getElementById('pair-paywall');
      if (wall && wall.scrollIntoView) {
        const header=document.querySelector && document.querySelector('.app-header');
        if (header) wall.style.scrollMarginTop=(header.getBoundingClientRect().height+16)+'px';
        wall.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  }

  function readForm(form) {
    const unknown = !!form.elements.unknown.checked;
    const genderEl = form.querySelector('input[name="gender"]:checked');
    return {
      nickname: form.elements.nickname.value.trim(),
      relationType: form.elements.relationType.value,
      birthDate: form.elements.date.value,
      birthTime: unknown ? null : form.elements.time.value,
      unknownTime: unknown,
      gender: genderEl ? genderEl.value : '',
      consent: !!form.elements.consent.checked,
      save: !!(form.elements.save && form.elements.save.checked)
    };
  }

  async function onSave(form) {
    const person = readForm(form);
    const step = PairForm.afterValidation(person, Pair.validateBirth(person, new Date()), { missingSelf: !selfProfile() });
    state.draft = step.draft;
    state.banner = step.banner;
    if (!step.ok) {
      render();
      return;
    }
    if (person.consent) events().track('pair_consent_checked');
    const self = selfProfile();
    let stored = null;
    const wantSave = !state.editingId && person.save;
    if (state.editingId) {
      const updated = store().update(state.editingId, person);
      if (!updated.ok) { state.banner = updated.message || '無法更新'; render(); return; }
      stored = updated.person;
    } else if (wantSave) {
      const added = store().add(person);
      if (!added.ok && added.code === 'limit') {
        events().track('profile_limit_hit');
        state.paywall = true;
        state.paywallSource = 'limit';
        state.scrollPaywall = true;
        events().track('paywall_shown', { source: 'limit' });
        state.banner = PairStore.limitLabel() + '。這次仍可看預覽，但不會新增存檔。';
      } else if (!added.ok) {
        state.banner = added.message || '無法儲存';
        render();
        return;
      } else {
        stored = added.person;
        events().track('pair_second_profile_saved', { saved: true });
      }
    } else {
      events().track('pair_second_profile_saved', { saved: false });
    }
    await openResult(personFromProfile(self), stored || person, stored);
  }

  async function openResult(selfPerson, other, stored) {
    const result = Pair.analyze(selfPerson, other, { lateZiMode: store().getLateZi(), now: new Date(), relationType: other.relationType });
    if (!result.ok) { state.banner = result.message; render(); return; }
    state.otherPerson = { ...other };
    state.personId = stored ? stored.id : null;
    result.newMonth = store().isNewMonth(state.personId, result.months[0].key);
    state.result = result;
    state.otherNickname = String(other.nickname || '').slice(0, 20);
    state.shareNickname = false;
    state.view = 'result';
    events().track('pair_preview_shown', { grade: result.grade.level, missingTime: result.missingTime });
    if (state.paywall) {
      try { await PairPurchases.loadOfferings(); } catch (e) { /* 商品尚未設定時維持降級文案 */ }
    }
    if (stored) store().addHistory({ personId: stored.id, gradeLevel: result.grade.level, missingTime: result.missingTime });
    const a = access();
    if (a.plus) events().track('report_opened', { plan: a.monthly ? 'monthly' : (a.lifetime ? 'lifetime' : 'plus') });
    render();
  }

  async function openPaywall(source) {
    state.paywall = true;
    state.paywallSource = source;
    events().track('paywall_shown', { source });
    state.scrollPaywall = true;
    try { await PairPurchases.loadOfferings(); } catch (e) { /* 沒有商品就維持降級文案 */ }
    render();
  }

  function downloadBlob(blob, filename) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  }

  function canvasBlob(canvas, type) {
    return new Promise(resolve => canvas.toBlob(resolve, type || 'image/png', 0.92));
  }

  async function saveOrShare(blob, filename, title) {
    const file = new File([blob], filename, { type: blob.type });
    try {
      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title });
      } else downloadBlob(blob, filename);
    } catch (e) {
      if (e && e.name === 'AbortError') return false;
      downloadBlob(blob, filename);
    }
    return true;
  }

  async function sharePreview() {
    const nicknameToggle = document.getElementById('pair-share-nickname');
    const nickname = !!(nicknameToggle && nicknameToggle.checked);
    const canvas = PairExport.drawPreview(state.result, {
      showNickname: nickname,
      nickname: state.otherNickname,
      relationLabel: state.result.relationLabel || ''
    });
    events().track('share_card_created', { nickname });
    const blob = await canvasBlob(canvas, 'image/png');
    if (await saveOrShare(blob, PairExport.filename('preview'), '紫微八字合盤預覽')) {
      events().track('pair_preview_shared', { nickname });
    }
  }

  async function exportReport(format) {
    if (!access().plus) { await openPaywall('export'); return; }
    if (!PairRender.can(access(), 'export')) { await openPaywall('export'); return; }
    const pages = PairExport.drawReportPages(state.result, access());
    let blob;
    if (format === 'pdf') {
      const images = [];
      for (const canvas of pages) {
        const jpeg = await canvasBlob(canvas, 'image/jpeg');
        images.push({ jpegBytes: new Uint8Array(await jpeg.arrayBuffer()), width: canvas.width, height: canvas.height });
      }
      blob = new Blob([PairExport.buildJpegPdfPages(images)], { type: 'application/pdf' });
    } else {
      blob = await canvasBlob(PairExport.joinPages(pages), 'image/png');
    }
    if (await saveOrShare(blob, PairExport.filename(format), '紫微八字合盤報告')) {
      events().track('report_exported', { format });
    }
  }

  async function onAction(action, id) {
    if (action === 'ai-qa') { AiQaUI.open('pair', state.otherPerson); return; }
    if (action === 'start') {
      events().track('pair_start');
      state.view = 'form';
      state.editingId = null;
      state.draft = null;
      state.paywall = false;
      state.banner = '';
      render();
      return;
    }
    if (action === 'back') {
      state.view = 'home';
      state.editingId = null;
      state.draft = null;
      state.paywall = false;
      state.result = null;
      state.banner = '';
      render();
      return;
    }
    if (action === 'edit') {
      state.view = 'form';
      state.editingId = id;
      state.draft = null;
      state.banner = '';
      render();
      return;
    }
    if (action === 'delete') {
      if (!confirm('刪除這位合盤對象？')) return;
      store().remove(id);
      state.banner = '已刪除。';
      render();
      return;
    }
    if (action === 'pair') {
      const self = selfProfile();
      const other = store().get(id);
      if (!self || !other) return;
      events().track('pair_start');
      state.banner = '';
      state.paywall = false;
      await openResult(personFromProfile(self), other, other);
      return;
    }
    if (action === 'report-lock') { await openPaywall('report-lock'); return; }
    if (action === 'month-lock') { await openPaywall('month-lock'); return; }
    if (action === 'settings-paywall') { await openPaywall('settings'); const pair=document.querySelector('[data-tab="pair"]'); if(pair) pair.click(); return; }
    if (action === 'unlock') { await openPaywall('preview'); return; }
    if (action === 'open-limit-paywall') {
      const form = document.getElementById('pair-form');
      const next = PairForm.openLimitPaywall(state, form ? readForm(form) : null);
      state.paywall = next.paywall;
      state.paywallSource = next.paywallSource;
      state.scrollPaywall = next.scrollPaywall;
      if (state.view === 'form') state.draft = next.draft;
      events().track('profile_limit_hit');
      events().track('paywall_shown', { source: 'limit' });
      try { await PairPurchases.loadOfferings(); } catch (e) { /* 商品尚未設定時維持降級文案 */ }
      render();
      return;
    }
    if (action === 'export-locked') { await openPaywall('export'); return; }
    if (action === 'close-paywall') {
      const next = PairForm.closePaywall(state);
      state.paywall = next.paywall;
      state.scrollPaywall = next.scrollPaywall;
      events().track('paywall_dismissed');
      render();
      return;
    }
    if (action === 'share') { await sharePreview(); return; }
    if (action === 'export-png') { await exportReport('png'); return; }
    if (action === 'export-pdf') { await exportReport('pdf'); return; }
    if (action === 'buy-monthly' || action === 'buy-lifetime') {
      const which = action === 'buy-monthly' ? 'monthly' : 'lifetime';
      events().track('purchase_started', { product: which });
      const res = await PairPurchases.purchase(which);
      if (res.status === 'cancelled') {
        events().track('purchase_cancelled', { product: which });
        state.banner = '';
      } else if (res.status === 'success') {
        events().track('purchase_succeeded', { product: which });
        state.banner = '購買完成。';
        state.paywall = false;
        if (access().plus && state.result) events().track('report_opened', { plan: which });
      } else {
        events().track('purchase_failed', { product: which, errorClass: res.status });
        state.banner = PairPurchases.feedback(res.status);
      }
      render();
      return;
    }
    if (action === 'restore') {
      events().track('restore_tapped');
      const res = await PairPurchases.restore();
      state.banner = PairPurchases.feedback(res.status);
      if (res.status === 'restored') {
        events().track('restore_succeeded');
        state.paywall = false;
      }
      render();
      refreshSettings();
    }
  }

  function onClick(ev) {
    const btn = ev.target.closest('[data-action]');
    if (!btn) return;
    if (btn.closest('#pair-root') || btn.id === 'pair-restore-btn' || btn.id === 'pair-delete-all' || btn.dataset.action === 'settings-paywall') {
      ev.preventDefault();
      if (btn.id === 'pair-delete-all' || btn.dataset.action === 'delete-all-pairs') {
        if (!confirm('刪除全部合盤對象、暱稱與合盤紀錄？你自己的出生資料不會被刪掉。')) return;
        store().clearAllPairData();
        Engine.setLateZiMode(IapConfig.lateZi.defaultMode);
        state = fresh();
        state.banner = '已刪除全部合盤資料。';
        render();
        return;
      }
      onAction(btn.dataset.action, btn.dataset.id);
    }
  }

  function onChange(ev) {
    const t = ev.target;
    if (t && t.name === 'share-nickname') { state.shareNickname = !!t.checked; return; }
    if (t && t.name === 'relationType') events().track('pair_type_selected', { type: t.value });
    if (t && t.name === 'late-zi') {
      const mode = store().setLateZi(t.value);
      Engine.setLateZiMode(mode);
      window.dispatchEvent(new Event('zwbz-late-zi'));
      state.banner = '已更新晚子時算法。下次排盤會採用這個規則。';
      if (document.getElementById('tab-pair') && document.getElementById('tab-pair').classList.contains('active')) render();
      return;
    }
    if (t && t.name === 'unknown' && t.form && t.form.id === 'pair-form') {
      const time = t.form.elements.time;
      time.disabled = t.checked;
      time.required = !t.checked;
    }
  }

  function onSubmit(ev) {
    if (ev.target && ev.target.id === 'pair-form') {
      ev.preventDefault();
      onSave(ev.target);
    }
  }

  function bind() {
    if (bound || typeof document === 'undefined') return;
    bound = true;
    document.addEventListener('click', onClick);
    document.addEventListener('change', onChange);
    document.addEventListener('submit', onSubmit);
    document.addEventListener('visibilitychange', () => {
      const panel=document.getElementById('tab-pair');
      if (!document.hidden && panel && panel.classList.contains('active')) { refreshCurrentResult(); render(); }
    });
    document.addEventListener('toggle', ev => {
      const el=ev.target;
      if (!el.open || !el.closest || !el.closest('#pair-root')) return;
      if (el.hasAttribute('data-month-card')) {
        if (!PairRender.can(access(),'monthCard')) return;
        events().track('month_card_opened');
        if (state.result && state.personId) {
          store().markMonthSeen(state.personId,state.result.months[0].key);
          state.result.newMonth=false;
          const badge=el.querySelector('[data-month-badge]');if(badge) badge.remove();
        }
      } else if (el.hasAttribute('data-month-detail')) events().track('month_detail_expanded');
      else if (el.dataset.reportSection) events().track('report_section_opened',{section:el.dataset.reportSection});
    }, true);
    window.addEventListener('zwbz-cleared', () => {
      Engine.setLateZiMode(store().getLateZi());
      state = fresh();
    });
  }

  function boot() {
    bind();
    try { Engine.setLateZiMode(store().getLateZi()); } catch (e) { /* 引擎稍後才可用時略過 */ }
    PairPurchases.init().then(() => {
      refreshSettings();
      const panel = document.getElementById('tab-pair');
      if (panel && panel.classList.contains('active')) render();
    }).catch(() => { refreshSettings(); });
  }

  function refreshCurrentResult() {
    const self=selfProfile();
    if (state.view !== 'result' || !state.otherPerson || !self) return;
    const result=Pair.analyze(personFromProfile(self),state.otherPerson,{
      lateZiMode:store().getLateZi(),now:new Date(),relationType:state.otherPerson.relationType
    });
    if (!result.ok) return;
    result.newMonth=store().isNewMonth(state.personId,result.months[0].key);
    state.result=result;
  }
  function onTabOpen() {
    events().track('pair_tab_open');
    refreshCurrentResult();
    render();
  }

  return { boot, render, refreshSettings, onTabOpen, openPaywall };
})();

if (typeof window !== 'undefined') window.PairUI = PairUI;
if (typeof module !== 'undefined' && module.exports) module.exports = PairUI;
