/*
 * pair-render.js — 合盤 HTML。未解鎖時不產出完整報告節點。
 */
const PairRender = (() => {
  'use strict';

  function devMode() {
    try { return (typeof location !== 'undefined' && new URLSearchParams(location.search).get('dev') === '1') || (typeof localStorage !== 'undefined' && localStorage.getItem('zwbz.dev') === '1'); }
    catch (e) { return false; }
  }
  function reviewHeader() {
    if (!devMode()) return '';
    const d = typeof PairRulesData !== 'undefined' ? PairRulesData : require('./pair-rules-data.js');
    return '<p data-rule-review>' + esc(d.meta.rulesVersion) + ' · ' + esc(d.meta.reviewStatus) + '</p>';
  }
  function reviewBadge() { return devMode() ? ' <small class="pair-review">未審</small>' : ''; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function renderPreviewHTML(result) {
    const p = result.preview;
    return (
      '<article class="card" data-pair-preview>' +
        '<p class="hint">免費預覽 · ' + esc(result.relationLabel || '未指定') + '</p>' +
        '<p class="pair-grade">' + esc(p.level) + '</p>' +
        '<p>' + esc(p.reason) + '</p>' +
        '<p>' + esc(p.wuxingLine) + '</p>' +
        '<p>' + esc(p.dayBranchLine) + '</p>' +
        '<p>' + esc(p.friction) + '</p>' +
        (p.missingTimeNote ? '<p class="notice">' + esc(p.missingTimeNote) + '</p>' : '') +
        (p.sameChartNote ? '<p class="notice">' + esc(p.sameChartNote) + '</p>' : '') +
        '<p class="hint">' + esc(p.disclaimer) + '</p>' +
        '<p class="hint">晚子時：' + esc(result.lateZiLabel) + '</p>' +
      '</article>'
    );
  }

  function config() { return typeof IapConfig !== 'undefined' ? IapConfig : require('./iap-config.js'); }
  function can(access, feature) {
    return !!(access && access.plus && (feature !== 'aiQa' || !access.aiQaRevoked) && (config().planFeatures[feature] || []).some(plan => access[plan]));
  }
  function paragraphs(text) {
    const limit=(typeof PairSections !== 'undefined' ? PairSections : require('./pair-sections.js')).LIMITS.paragraphChars;
    return String(text || '').split('\n\n').flatMap(p => {
      const chars=Array.from(p), rows=[];
      for(let i=0;i<chars.length;i+=limit) rows.push(chars.slice(i,i+limit).join(''));
      return rows;
    }).map(p => '<p>' + esc(p) + '</p>').join('');
  }
  function monthDetail(m) {
    return '<p>' + esc(m.rhythm) + '</p><h4>適合一起做</h4><ul>' + (m.goodFor || []).map(t => '<li>' + esc(t) + '</li>').join('') + '</ul><h4>本月留意</h4><ul>' + (m.watchOuts || []).map(t => '<li>' + esc(t) + '</li>').join('') + '</ul><p>' + esc(m.opener) + '</p>';
  }
  function renderReportHTML(result, access) {
    if (!can(access,'report')) return '';
    const disclaimer=config().copy.reportDisclaimer;
    const modules=(result.report || []).map(mod => '<details class="pair-module" data-report-section="' + esc(mod.id) + '" open><summary>' + esc(mod.title) + reviewBadge() + '</summary>' + paragraphs((mod.id === 'questions' && mod.bullets ? mod.bullets.join('\n\n') : mod.body).split(disclaimer).join('')) + '</details>').join('');
    const months=can(access,'monthsSummary') ? '<section data-pair-months><h3>未來 12 個月</h3>' + (result.months || []).map(m => {
      const summary=esc(m.label)+' · '+esc(m.startsOn)+' · '+esc(m.tone);
      return can(access,'monthsDetail') ? '<details data-month-detail><summary>'+summary+'</summary><p>'+esc(m.text)+'</p>'+monthDetail(m)+'</details>' : '<p>'+summary+'<br>'+esc(m.text)+'</p>';
    }).join('') + '</section>' : '';
    const current=result.months && result.months[0];
    const badge=can(access,'newMonthBadge') && result.newMonth ? '<span class="pair-month-badge" data-month-badge>本月流月已更新</span>' : '';
    const card=can(access,'monthCard') && current ? '<details data-pair-digest data-month-card><summary>本月雙人流月卡 '+badge+'</summary><p class="hint">本月流月運勢 · 每月月柱更換後，這裡會更新</p><p>'+esc(current.label)+' · '+esc(current.startsOn)+' · '+esc(current.monthPillar)+'</p>'+monthDetail(current)+'</details>' : (access.lifetime && config().showMonthUpsellForLifetime ? '<button type="button" data-action="month-lock">查看月訂流月內容</button>' : '');
    return '<article data-pair-report><p class="notice">'+esc(disclaimer)+'</p>'+modules+card+months+'<p class="hint">'+esc(disclaimer)+'</p></article>';
  }

  function renderFunnelHTML(counts) {
    if (!devMode()) return '';
    const E = typeof PairEvents !== 'undefined' ? PairEvents : require('./pair-events.js');
    return '<table class="pair-funnel" data-local-funnel><caption>本機事件計數</caption><tbody>' + E.FUNNEL.map(name => '<tr><th>' + esc(name) + '</th><td>' + esc(Number(counts && counts[name]) || 0) + '</td></tr>').join('') + '</tbody></table>';
  }
  function renderResultHTML(result, access) {
    return reviewHeader() + renderPreviewHTML(result) + (can(access,'report') ? renderReportHTML(result, access) : '<section data-pair-lock><h3>完整報告</h3><p>解鎖後可以查看雙人相處章節。</p><button type="button" data-action="report-lock">查看合盤 Plus</button></section>');
  }

  function priceLine(model, priceString) {
    if (priceString) return '價格：' + priceString;
    return '價格：' + model.copy.pricePending;
  }

  function renderPaywallHTML(model) {
    const monthlyItems = model.monthly.includes.map(item => '<li>' + esc(item) + '</li>').join('');
    const lifetimeItems = model.lifetime.includes.map(item => '<li>' + esc(item) + '</li>').join('');
    const aiTierBlock = model.aiMonthly ? (
      '<div class="plan-tier plan-tier-upcoming" data-plan-tier="ai-monthly">' +
        '<div class="plan-tier-head">' +
          '<h3>' + esc(model.aiMonthly.title) + (model.aiMonthly.enabled ? '' : '<span class="plan-tier-badge plan-tier-badge-muted">尚未啟用</span>') + '</h3>' +
          '<span class="plan-period">週期：' + esc(model.aiMonthly.periodLabel) + '</span>' +
        '</div>' +
        '<p class="plan-price" data-pair-price="aiMonthly">' + esc(priceLine(model, model.aiMonthly.priceString)) + '</p>' +
        '<ul class="plan-features">' + model.aiMonthly.includes.map(item => '<li>' + esc(item) + '</li>').join('') + '</ul>' +
        (!model.aiMonthly.enabled && model.aiMonthly.comingSoonCopy ? '<p class="plan-status-note" data-ai-tier-status>' + esc(model.aiMonthly.comingSoonCopy) + '</p>' : '') +
      '</div>'
    ) : '';
    const buyDisabled = model.purchaseDisabled ? ' disabled' : '';
    const buyBlock = model.purchaseVisible
      ? '<div class="pair-actions paywall-cta-group">' +
          '<button type="button" class="btn-primary btn-cta-featured" data-action="buy-monthly"' + buyDisabled + '>訂閱' + esc(model.monthly.title) + '</button>' +
          '<button type="button" class="btn-primary btn-cta-secondary" data-action="buy-lifetime"' + buyDisabled + '>購買' + esc(model.lifetime.title) + '</button>' +
        '</div>'
      : '';
    const restoreDisabled = model.restoreDisabled ? ' disabled' : '';
    const unavailable = model.unavailable ? '<p class="notice" data-pair-unavailable>' + esc(model.unavailable) + '</p>' : '';
    return (
      '<section class="card paywall-card" id="pair-paywall" data-pair-paywall>' +
        '<div class="paywall-hero">' +
          '<span class="paywall-eyebrow">會員方案</span>' +
          '<h2>合盤 Plus</h2>' +
          '<p class="paywall-lead">解鎖雙人完整報告、流月節奏與百位命盤保存。</p>' +
        '</div>' +
        unavailable +
        '<div class="plan-tiers-grid">' +
          '<div class="plan-tier plan-tier-featured" data-plan-tier="plus-monthly">' +
            '<div class="plan-tier-head">' +
              '<h3>' + esc(model.monthly.title) + '<span class="plan-tier-badge plan-tier-badge-gold">完整流月</span></h3>' +
              '<span class="plan-period">週期：' + esc(model.monthly.periodLabel) + '</span>' +
            '</div>' +
            '<p class="plan-price" data-pair-price="monthly">' + esc(priceLine(model, model.monthly.priceString)) + '</p>' +
            '<ul class="plan-features">' + monthlyItems + '</ul>' +
          '</div>' +
          aiTierBlock +
          '<div class="plan-tier" data-plan-tier="plus-lifetime">' +
            '<div class="plan-tier-head">' +
              '<h3>' + esc(model.lifetime.title) + '</h3>' +
              '<span class="plan-period">週期：' + esc(model.lifetime.periodLabel) + '</span>' +
            '</div>' +
            '<p class="plan-price" data-pair-price="lifetime">' + esc(priceLine(model, model.lifetime.priceString)) + '</p>' +
            '<ul class="plan-features">' + lifetimeItems + '</ul>' +
          '</div>' +
        '</div>' +
        buyBlock +
        '<div class="pair-actions paywall-utility-actions">' +
          '<button type="button" class="btn-ghost" data-action="restore"' + restoreDisabled + '>還原購買</button>' +
          '<button type="button" class="btn-ghost" data-action="close-paywall">關閉</button>' +
        '</div>' +
        '<div class="paywall-legal">' +
          '<p>' + esc(model.copy.autoRenew) + '</p>' +
          '<p>' + esc(model.copy.cancel) + '</p>' +
          (model.isApple ? '<p><a href="' + esc(model.links.manageSubscriptions) + '" target="_blank" rel="noopener">Apple 訂閱管理頁</a></p>' : '') +
          '<p>' + esc(model.copy.lifetimeNote) + '</p>' +
          '<p>' + esc(model.copy.withdrawal) + '</p>' +
          '<p class="hint">' + esc(model.copy.reportDisclaimer) + '</p>' +
          '<p class="hint">' + esc(model.copy.previewDisclaimer) + '</p>' +
          '<p class="paywall-links"><a href="' + esc(model.links.terms) + '">使用條款</a> · <a href="' + esc(model.links.privacy) + '">隱私權政策</a></p>' +
          '<p class="hint">問題與退款協助：<a href="mailto:' + esc(model.supportEmail) + '">' + esc(model.supportEmail) + '</a>。' + (model.isApple ? '退款由 Apple 處理。' : '') + '</p>' +
        '</div>' +
      '</section>'
    );
  }

  /**
   * 首頁、表單、結果頁都可附上付費牆。關掉時只拿掉付費牆，畫面其餘部分留著。
   */
  function composeScreen(state, chunks) {
    const banner = (chunks && chunks.banner) || '';
    let body = '';
    if (state.view === 'form') body = (chunks && chunks.form) || '';
    else if (state.view === 'result' && state.result) body = (chunks && chunks.result) || '';
    else body = (chunks && chunks.home) || '';
    if (state.paywall) body += (chunks && chunks.paywall) || '';
    return banner + body;
  }

  return { renderFunnelHTML, can, devMode, esc, renderPreviewHTML, renderReportHTML, renderResultHTML, renderPaywallHTML, composeScreen };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = PairRender;
