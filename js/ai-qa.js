/* Only question transport. Same relay as today's reading; no provider credentials. */
const AiQa = (() => {
  const ENDPOINT = 'https://ziwei-bazi-ai-relay.kurtchiang.workers.dev/qa';
  const config = () => typeof IapConfig !== 'undefined' ? IapConfig : require('./iap-config.js');
  const schema = () => typeof AiQaSchema !== 'undefined' ? AiQaSchema : require('./ai-qa-schema.js');
  const messages = {
    CONSENT_REQUIRED:'請先閱讀並同意資料處理說明。', MONTHLY_REQUIRED:'AI 問答提供給合盤 Plus 月訂使用者。',
    get QUOTA_EXHAUSTED() { return '本月額度已用完（每月 '+config().aiQa.monthlyQuota+' 次），下個月 1 日重置'; }, NETWORK:'網路連線失敗，請稍後再試。',
    TIMEOUT:'等候回覆逾時，請稍後再試。', UNAVAILABLE:'AI 問答尚未開放。',
    INVALID_QUESTION:'請輸入上限內的問題，並移除姓名、暱稱、日期、時間與聯絡資料。',
    SERVICE_UNAVAILABLE:'服務暫時無法回應，請稍後再試。', BUSY:'正在處理問題，請稍候。'
  };
  const consentCopy = '使用 AI 問答時，會把「命盤結構摘要＋你的問題」送到伺服器並由 AI 服務處理。不會傳送暱稱與原始出生日期時間；不用問答就不會送任何資料。請勿在問題中輸入姓名、暱稱、生辰或聯絡資料。問答紀錄只保存在這台裝置，可在設定刪除或撤回同意。';
  function create({ storage, access, identity, transport, events, namespace = '' }) {
    const suffix = namespace ? '.' + namespace : '';
    const keys = { consent:'zwbz.aiQa.consent'+suffix, history:'zwbz.aiQa.history'+suffix, quota:'zwbz.aiQa.quota'+suffix };
    let busy = false, generation = 0, serverDenied = false;
    const read = (key, fallback) => { try { return JSON.parse(storage.getItem(key)) ?? fallback; } catch (_) { return fallback; } };
    const track = (name, attrs) => { if (events) events.track(name, attrs); };
    const can = () => !serverDenied && (typeof PairRender !== 'undefined' ? PairRender : require('./pair-render.js')).can(access(), 'aiQa');
    const consented = () => storage.getItem(keys.consent) === 'true';
    function grant() { storage.setItem(keys.consent,'true'); track('ai_qa_consent_given'); }
    function revoke() { generation++; storage.removeItem(keys.consent); }
    function history() { const rows = read(keys.history, []); return Array.isArray(rows) ? rows.filter(r => r && ['self','pair'].includes(r.scope) && typeof r.question === 'string' && typeof r.reply === 'string') : []; }
    function clear() { generation++; Object.values(keys).forEach(k => storage.removeItem(k)); }
    function quota() {
      const q = read(keys.quota,null);
      return q && q.month === new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Taipei'}).slice(0,7) ? q : null;
    }
    async function request(action, scope, summary, question, profiles = []) {
      if (!config().aiQa.enabled) throw new Error('UNAVAILABLE');
      if (!can()) throw new Error('MONTHLY_REQUIRED');
      if (!consented()) throw new Error('CONSENT_REQUIRED');
      if (busy) throw new Error('BUSY');
      if (action === 'ask') {
        question = String(question || '').trim();
        const pii = profiles.flatMap(p => [p.name,p.nickname,p.birthDate,p.birthTime]).filter(Boolean);
        if (!question || Array.from(question).length > config().aiQa.questionMaxChars || /\d|@|https?:|姓名|我叫|名字是/.test(question) || pii.some(v => question.includes(v))) throw new Error('INVALID_QUESTION');
        summary = schema().summary(summary,scope);
      }
      const appUserID = identity();
      if (!appUserID) throw new Error('MONTHLY_REQUIRED');
      busy = true;
      const epoch = generation;
      const abort = new AbortController();
      const timer = setTimeout(() => abort.abort(), 25000);
      try {
        const payload = action === 'ask' ? { action, scope, appUserID, summary, question } : { action, appUserID };
        const response = await (transport || fetch)(ENDPOINT, { method:'POST', headers:{'Content-Type':'application/json'}, signal:abort.signal, body:JSON.stringify(payload) });
        const data = await response.json();
        if (generation !== epoch || !consented()) throw new Error('CONSENT_REQUIRED');
        if (!response.ok) {
          if (data.code === 'MONTHLY_REQUIRED') serverDenied = true;
          if (data.code === 'QUOTA_EXHAUSTED') { track('ai_qa_quota_exhausted'); storage.setItem(keys.quota,JSON.stringify({month:data.month,remaining:0})); }
          throw new Error(messages[data.code] ? data.code : 'SERVICE_UNAVAILABLE');
        }
        storage.setItem(keys.quota,JSON.stringify({month:data.month,remaining:data.remaining}));
        if (action === 'ask') {
          if (!data.reply || !can()) throw new Error('MONTHLY_REQUIRED');
          const rows = history();
          rows.push({ scope, question, reply:data.reply, summary, at:new Date().toISOString() });
          storage.setItem(keys.history,JSON.stringify(rows.slice(-100)));
          track('ai_qa_asked',{scope});
        }
        return data;
      } catch (error) {
        if (error.name === 'AbortError') throw new Error('TIMEOUT');
        if (messages[error.message]) throw error;
        throw new Error('NETWORK');
      } finally { clearTimeout(timer); busy = false; }
    }
    return { keys, can, consented, grant, revoke, history, clear, quota, request };
  }
  function derive(profile) {
    const n = Engine.baziNatal(profile,{unknownTime:profile.unknownTime});
    const palaces = {};
    if (!profile.unknownTime) {
      const z = Engine.ziweiNatal(profile);
      for (const key of ['命宮','夫妻']) {
        const p = z.palaces.find(p => p.name === key || p.name === key.replace('宮',''));
        palaces[key] = p ? p.majorStars.map(s => Engine.s2t(s.name)) : [];
      }
    }
    return schema().chart({pillars:n.pillars,elements:n.wuxingCount,palaces});
  }
  return { ENDPOINT, messages, consentCopy, create, derive };
})();
if (typeof module !== 'undefined') module.exports = AiQa;

const AiQaUI = (() => {
  if (typeof document === 'undefined') return {};
  const ctl = AiQa.create({ storage:localStorage, access:() => PairPurchases.snapshot().access,
    identity:() => PairPurchases.snapshot().appUserID, events:PairEvents.browser, namespace:window.ZWBZ_NAMESPACE || '' });
  let scope = 'self', other = null, status = '', busy = false, showHistory = false, revision = 0;
  const esc = PairRender.esc;
  const root = () => document.getElementById('ai-qa-root');
  function render() {
    const box = root(); if (!box) return;
    let html = '<h2>AI 問答 · ' + (scope === 'pair' ? '問合盤' : '問本命') + '</h2>';
    if (!IapConfig.aiQa.enabled) html += '<p>AI 問答尚未開放。</p>';
    else if (!ctl.can()) html += '<p>AI 問答提供給合盤 Plus 月訂使用者。</p><button type="button" class="btn-ghost" data-qa="paywall">查看月訂方案</button>';
    else if (!ctl.consented()) html += '<p>'+AiQa.consentCopy+'</p><button type="button" class="btn-primary" data-qa="agree">同意並開始</button><button type="button" class="btn-ghost" data-qa="back">不同意，返回</button>';
    else {
      const q = ctl.quota();
      html += '<p data-qa-quota>'+ (q ? '本月剩餘 '+q.remaining+' 次（每月 '+IapConfig.aiQa.monthlyQuota+' 次）' : '本月剩餘次數尚未取得') + '</p>';
      if (q && q.remaining === 0) html += '<p>'+AiQa.messages.QUOTA_EXHAUSTED+'</p>';
      else html += '<form id="ai-qa-form"><label for="ai-qa-question">你的問題（最多 '+IapConfig.aiQa.questionMaxChars+' 字）</label><textarea id="ai-qa-question" maxlength="'+IapConfig.aiQa.questionMaxChars+'" required'+(busy ? ' disabled' : '')+'></textarea><button type="submit" class="btn-primary"'+(busy ? ' disabled' : '')+'>送出</button></form>';
      const last = ctl.history().filter(r => r.scope === scope).at(-1);
      if (last) html += '<div data-qa-answer><p>'+esc(last.question)+'</p><p>'+esc(last.reply)+'</p><p class="hint">'+esc(IapConfig.copy.reportDisclaimer)+'</p></div>';
    }
    html += '<p role="status" aria-live="polite">'+esc(status)+'</p>';
    // Read-only local history remains available after expiration; no question form in locked DOM.
    html += '<button type="button" class="btn-ghost" data-qa="history">查看本機紀錄</button>';
    if (showHistory) html += ctl.history().map(r => '<article><p>'+esc(r.question)+'</p><p>'+esc(r.reply)+'</p><p class="hint">'+esc(IapConfig.copy.reportDisclaimer)+'</p></article>').join('');
    box.className = 'card'; box.innerHTML = html;
  }
  function activate() {
    if (window.scrollTo) window.scrollTo({top:0,behavior:'instant'});
    document.querySelectorAll('.tab-panel').forEach(el => el.classList.toggle('active',el.id === 'tab-ai-chat'));
    document.querySelectorAll('.tab').forEach(el => el.classList.toggle('active',el.dataset.tab === 'ai-chat'));
  }
  function open(nextScope = 'self', person = null) {
    scope = nextScope; other = person; status = ''; showHistory = false; revision++; activate();
    if (IapConfig.aiQa.enabled) PairEvents.browser.track('ai_qa_opened',{scope});
    render();
    if (IapConfig.aiQa.enabled && !ctl.can()) paywall();
    else if (IapConfig.aiQa.enabled && ctl.consented()) refreshQuota();
  }
  async function paywall() {
    document.querySelector('[data-tab="pair"]').click();
    await PairUI.openPaywall('ai-qa');
  }
  async function refreshQuota() {
    const rev = revision; busy = true; render();
    try { await ctl.request('status'); } catch (e) { if (rev === revision) status = AiQa.messages[e.message] || AiQa.messages.NETWORK; }
    busy = false; if (rev === revision) render();
  }
  document.addEventListener('click',async e => {
    if (e.target.closest('[data-qa-self]')) { open('self'); return; }
    const btn = e.target.closest('[data-qa]'); if (!btn) return;
    const action = btn.dataset.qa;
    if (action === 'agree') { ctl.grant(); render(); await refreshQuota(); }
    if (action === 'back') document.querySelector('[data-tab="'+(scope === 'pair' ? 'pair' : 'chart')+'"]').click();
    if (action === 'paywall') await paywall();
    if (action === 'history') { showHistory = !showHistory; render(); }
    if (action === 'local-history') { revision++; scope = 'self'; other = null; status = ''; showHistory = true; activate(); render(); }
    if (action === 'revoke') { ctl.revoke(); revision++; status = ''; render(); btn.textContent = '已撤回 AI 問答同意'; }
  });
  document.addEventListener('submit',async e => {
    if (e.target.id !== 'ai-qa-form') return;
    e.preventDefault(); if (busy) return;
    const question = document.getElementById('ai-qa-question').value;
    const self = Store.getProfile();
    if (!self || (scope === 'pair' && !other)) { status = '請先開啟要詢問的命盤。'; render(); return; }
    busy = true; status = '正在整理回覆…'; const rev = revision;
    render();
    try {
      const summary = {self:AiQa.derive(self)};
      if (scope === 'pair') summary.pair = AiQa.derive(other);
      await ctl.request('ask',scope,summary,question,[self,other || {}]);
      if (rev === revision) status = '';
    } catch (e) { if (rev === revision) status = AiQa.messages[e.message] || AiQa.messages.SERVICE_UNAVAILABLE; }
    finally { busy = false; if (rev === revision) render(); }
  });
  function reset() { ctl.revoke(); revision++; scope = 'self'; other = null; showHistory = false; status = ''; render(); }
  window.addEventListener('zwbz-purchases-updated',() => { revision++; render(); });
  window.addEventListener('zwbz-cleared',reset);
  window.addEventListener('zwbz-pairs-cleared',reset);
  document.addEventListener('visibilitychange',async () => {
    if (!document.hidden) { await PairPurchases.refresh(); render(); }
  });
  document.querySelectorAll('[data-qa-self], [data-tab="ai-chat"]').forEach(el => { el.hidden = !IapConfig.aiQa.enabled; });
  const settings = document.getElementById('btn-clear-all');
  if (settings) settings.insertAdjacentHTML('beforebegin','<button type="button" class="btn-ghost" data-qa="local-history">查看本機 AI 問答紀錄</button><button type="button" class="btn-ghost" data-qa="revoke">撤回 AI 問答同意</button>');
  return { open, render, ctl };
})();
