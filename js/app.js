/*
 * app.js — UI 主邏輯
 * 分頁：今日流運（含每日記錄）、本命盤、記錄、趨勢分析、設定。
 */
(() => {
  'use strict';

  /* ================= 全域錯誤回報 ================= */
  /* 最多回報 5 個，避免一個迴圈型錯誤瞬間灌爆 log。只送技術資訊，見 ai.js 的 reportError()。 */
  let errorReportCount = 0;
  function reportErrorOnce(info) {
    if (errorReportCount >= 5) return;
    errorReportCount++;
    if (typeof AiReading !== 'undefined') AiReading.reportError(info);
  }
  window.addEventListener('error', ev => {
    reportErrorOnce({ message: ev.message, source: ev.filename, line: ev.lineno });
  });
  window.addEventListener('unhandledrejection', ev => {
    const reason = ev.reason;
    reportErrorOnce({
      message: '(unhandled promise) ' + (reason && reason.message ? reason.message : String(reason)),
      source: (reason && reason.stack) ? String(reason.stack).split('\n')[1] || '' : '',
      line: null
    });
  });

  const $ = sel => document.querySelector(sel);
  const $$ = sel => [...document.querySelectorAll(sel)];

  const PRESET_TAGS = ['工作順利', '壓力大', '人際佳', '有衝突', '身體不適', '睡眠差', '財運佳', '破財', '感情和睦', '心情低落', '學習進步', '運動'];
  const MUTAGEN_LABELS = ['祿', '權', '科', '忌'];
  const MUTAGEN_CLASS = ['lu', 'quan', 'ke', 'ji'];
  const SHISHEN_ORDER = ['比肩', '劫財', '食神', '傷官', '正財', '偏財', '正官', '七殺', '正印', '偏印'];
  const WUXING_ORDER = ['木', '火', '土', '金', '水'];

  let currentDate = todayStr();
  let analyzer = null, analyzerSig = '';
  const chartState = {
    showNatalMutagen: true,
    showFlowMutagen: true,
    mutagenFilter: null,
    selectedPalaceIdx: null,
    timelineYear: null,
    timelineMonth: null,
    lastAstrolabe: null,
    lastHoroscope: null,
    lastFlowTags: null,
    lastLayerBadge: null
  };

  /* ================= 深淺色主題 ================= */
  const THEME_KEY = 'zwbz.theme';
  function initTheme() {
    let saved = '';
    try { saved = localStorage.getItem(THEME_KEY) || ''; } catch (e) { /* ignore */ }
    const prefersDark = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches;
    applyTheme(saved === 'dark' || saved === 'light' ? saved : (prefersDark ? 'dark' : 'light'), false);
  }
  function applyTheme(mode, persist) {
    document.documentElement.dataset.theme = mode;
    const btn = $('#btn-theme-toggle');
    if (btn) {
      btn.textContent = mode === 'dark' ? '☀️' : '🌙';
      btn.setAttribute('aria-label', mode === 'dark' ? '切換為淺色模式' : '切換為深色模式');
    }
    if (persist) {
      try { localStorage.setItem(THEME_KEY, mode); } catch (e) { /* ignore */ }
    }
  }
  const themeBtn = $('#btn-theme-toggle');
  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      applyTheme(next, true);
    });
  }
  initTheme();

  function todayStr() { return fmtDate(new Date()); }
  function fmtDate(d) {
    const p = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function getAnalyzer(profile) {
    const sig = JSON.stringify([profile.birthDate, profile.birthTime, profile.gender]);
    if (!analyzer || sig !== analyzerSig) {
      analyzer = Engine.createAnalyzer(profile);
      analyzerSig = sig;
    }
    return analyzer;
  }

  /* ================= 分頁 ================= */
  function switchTab(name) {
    $$('.tab').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
    $$('.tab-panel').forEach(p => p.classList.toggle('active', p.id === 'tab-' + name));
    const render = { today: renderToday, chart: renderChartTab, records: renderRecords, trends: renderTrends, 'ai-chat': renderChatTab, pair: renderPair, settings: renderSettings };
    if (render[name]) render[name]();
  }
  $('#tabs').addEventListener('click', ev => {
    const btn = ev.target.closest('.tab');
    if (btn) switchTab(btn.dataset.tab);
  });

  function renderProfileChip() {
    const p = Store.getProfile();
    $('#profile-chip').textContent = p
      ? `${p.name || '我'} · ${p.birthDate} ${p.birthTime} · ${p.gender}`
      : '尚未設定出生資料';
  }

  /* ================= 今日流運 ================= */
  function renderToday() {
    const profile = Store.getProfile();
    $('#today-date').value = currentDate;
    $('#today-need-profile').hidden = !!profile;
    $('#checkin-card').style.display = '';
    const box = $('#today-content');
    if (!profile) { box.innerHTML = ''; loadCheckinForm(); return; }

    const [y, m, d] = currentDate.split('-').map(Number);
    const info = Engine.daily(profile, new Date(y, m - 1, d, 12, 0, 0));
    const natal = Engine.baziNatal(profile);
    const b = info.bazi, z = info.ziwei;

    const aiConfigured = AiReading.configured();
    const cachedReading = aiConfigured ? AiReading.peekCache(profile, currentDate) : null;
    const aiCard = aiConfigured ? `
      <div class="card">
        <h2>今日運勢 <span class="hint">AI 個人化解讀</span></h2>
        <p id="ai-reading-text" class="reading-text${cachedReading ? '' : ' loading'}">${cachedReading ? esc(cachedReading) : '解讀中…'}</p>
      </div>` : '';

    const baziRow = (label, o) => `
      <tr>
        <th>${label}</th>
        <td class="gz">${o.gan}<span class="wx wx-${o.ganWuXing}">${o.ganWuXing}</span>${o.zhi}<span class="wx wx-${o.zhiWuXing}">${o.zhiWuXing}</span></td>
        <td>${o.shiShen}</td>
        <td>${o.zhiShiShen}</td>
      </tr>`;

    const mutagenBadges = mut => mut.map((star, i) =>
      `<span class="mutagen mutagen-${MUTAGEN_CLASS[i]}">${star}化${MUTAGEN_LABELS[i]}</span>`).join(' ');

    const ziweiRow = (label, l) => `
      <tr>
        <th>${label}</th>
        <td class="gz">${l.ganZhi}</td>
        <td>${l.palaceName}宮${l.palaceStars.length ? '（' + l.palaceStars.join('、') + '）' : ''}</td>
        <td>${mutagenBadges(l.mutagen)}</td>
      </tr>`;

    const dualHtml = (typeof ZiweiAdvanced !== 'undefined') ? (() => {
      const cmp = ZiweiAdvanced.dualSystemCompare(b.day, z.daily);
      const badgeText = cmp.mode === 'aligned' ? '同向觀察' : '雙軌互補';
      return `
      <div class="card card-wide dual-card" data-dual-card>
        <h2>${esc(cmp.title)}<span class="dual-badge ${cmp.mode}">${badgeText}</span></h2>
        <p>${esc(cmp.baziSummary)}</p>
        <p>${esc(cmp.ziweiSummary)}</p>
        <p>${esc(cmp.synthesis)}</p>
        <p class="hint">${esc(cmp.prompt)}（僅供自我觀察，非專業建議）</p>
      </div>`;
    })() : '';

    const backtestHtml = (typeof ZiweiAdvanced !== 'undefined') ? (() => {
      const keysOf = getAnalyzer(profile);
      const todayKeys = keysOf(currentDate);
      const bt = ZiweiAdvanced.dualSystemBacktest(Store.getRecords(), keysOf, currentDate, todayKeys);
      const renderGroup = (label, g) => {
        if (!g.count) return `<p class="hint">${label}：尚無過往本機記錄。</p>`;
        const stats = [
          `共 ${g.count} 天`,
          g.avgMood != null ? `平均心情 ${g.avgMood}` : '',
          g.avgEnergy != null ? `平均精力 ${g.avgEnergy}` : '',
          g.topTags.length ? `常見標籤：${g.topTags.join('、')}` : ''
        ].filter(Boolean).join(' · ');
        const rows = g.recent.map(r => `<li><b>${esc(r.date)}</b>${r.mood != null ? ` 心情 ${r.mood}` : ''}${r.energy != null ? ` 精力 ${r.energy}` : ''}${r.note ? ` — ${esc(r.note.slice(0, 60))}` : ''}</li>`).join('');
        return `<p><b>${label}</b>：${esc(stats)}</p>${rows ? `<ul class="backtest-list">${rows}</ul>` : ''}`;
      };
      return `
      <div class="card card-wide backtest-card" data-backtest-card>
        <h2>雙系統流日回測日記 <span class="hint">僅存本機 · 依你的過往記錄回顧</span></h2>
        ${bt.totalPastRecords === 0
          ? '<p class="hint">在下方記錄今日心情與筆記後，未來遇到相同八字十神或紫微流日命宮的日子，這裡會自動整理你過往的同類日回顧。</p>'
          : renderGroup(`同八字十神（${todayKeys.shiShen}）`, bt.sameShiShen)
            + renderGroup(`同紫微流日命宮（${todayKeys.ziweiPalace}宮）`, bt.samePalace)
            + (bt.bothMatch.count ? renderGroup('雙系統同時相符', bt.bothMatch) : '')
        }
      </div>`;
    })() : '';

    box.innerHTML = `
      ${aiCard}
      ${dualHtml}
      <div class="card">
        <h2>八字流運 <span class="hint">${esc(b.lunarDate)}${b.jieQi ? ' · 節氣：' + esc(b.jieQi) : ''}</span></h2>
        <table class="info-table">
          <thead><tr><th></th><th>干支</th><th>天干十神</th><th>地支十神</th></tr></thead>
          <tbody>
            ${b.daYun ? baziRow(`大運<i class="hint">${b.daYun.startYear}–${b.daYun.endYear}</i>`, b.daYun) : ''}
            ${baziRow('流年', b.year)}
            ${baziRow('流月', b.month)}
            ${baziRow('流日', b.day)}
          </tbody>
        </table>
        <p class="hint">十神以你的日主「${natal.dayMaster}」推算；流年以立春換年、流月以節氣換月。</p>
      </div>
      <div class="card">
        <h2>紫微流運</h2>
        <table class="info-table">
          <thead><tr><th></th><th>干支</th><th>命宮落點</th><th>四化</th></tr></thead>
          <tbody>
            ${ziweiRow('大限', z.decadal)}
            ${ziweiRow('流年', z.yearly)}
            ${ziweiRow('流月', z.monthly)}
            ${ziweiRow('流日', z.daily)}
          </tbody>
        </table>
        <p class="hint">「命宮落點」指該層流運命宮落在本命盤的哪一宮；四化為該層天干引動的祿權科忌。</p>
      </div>
      ${backtestHtml}`;

    if (aiConfigured && !cachedReading) {
      const requestedDate = currentDate;
      AiReading.getReading(profile, currentDate, info, natal).then(text => {
        if (currentDate !== requestedDate) return;
        const el = $('#ai-reading-text');
        if (!el) return;
        el.textContent = text;
        el.classList.remove('loading');
      }).catch(() => {
        if (currentDate !== requestedDate) return;
        const el = $('#ai-reading-text');
        if (!el) return;
        el.textContent = '解讀暫時無法取得，稍後再試。';
        el.classList.remove('loading');
      });
    }

    loadCheckinForm();
  }

  $('#today-date').addEventListener('change', ev => {
    if (ev.target.value) { currentDate = ev.target.value; renderToday(); }
  });
  $('#btn-goto-today').addEventListener('click', () => { currentDate = todayStr(); renderToday(); });

  /* ---------- 每日記錄表單 ---------- */
  function allTags() {
    const used = new Set(PRESET_TAGS);
    Store.getRecords().forEach(r => (r.tags || []).forEach(t => used.add(t)));
    return [...used];
  }
  function renderTagChips(selected) {
    const box = $('#tag-chips');
    box.innerHTML = '';
    allTags().forEach(tag => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'chip' + (selected.includes(tag) ? ' on' : '');
      chip.textContent = tag;
      chip.addEventListener('click', () => chip.classList.toggle('on'));
      box.appendChild(chip);
    });
  }
  function loadCheckinForm() {
    const rec = Store.getRecord(currentDate);
    const form = $('#checkin-form');
    form.reset();
    if (rec) {
      if (rec.mood) form.querySelector(`input[name="mood"][value="${rec.mood}"]`).checked = true;
      if (rec.energy) form.querySelector(`input[name="energy"][value="${rec.energy}"]`).checked = true;
      $('#note').value = rec.note || '';
    }
    renderTagChips(rec ? (rec.tags || []) : []);
    $('#checkin-status').textContent = rec ? `此日已有記錄（最後更新 ${new Date(rec.updatedAt).toLocaleString()}）` : '';
  }
  $('#custom-tag').addEventListener('keydown', ev => {
    if (ev.key !== 'Enter') return;
    ev.preventDefault();
    const val = ev.target.value.trim();
    if (!val) return;
    const chips = $$('#tag-chips .chip');
    let chip = chips.find(c => c.textContent === val);
    if (!chip) {
      chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'chip';
      chip.textContent = val;
      chip.addEventListener('click', () => chip.classList.toggle('on'));
      $('#tag-chips').appendChild(chip);
    }
    chip.classList.add('on');
    ev.target.value = '';
  });
  $('#checkin-form').addEventListener('submit', ev => {
    ev.preventDefault();
    const mood = ($('input[name="mood"]:checked') || {}).value;
    const energy = ($('input[name="energy"]:checked') || {}).value;
    if (!mood && !energy) { $('#checkin-status').textContent = '請至少選擇心情或精力'; return; }
    Store.upsertRecord({
      date: currentDate,
      mood: mood ? Number(mood) : null,
      energy: energy ? Number(energy) : null,
      tags: $$('#tag-chips .chip.on').map(c => c.textContent),
      note: $('#note').value.trim()
    });
    $('#checkin-status').textContent = `已儲存 ${currentDate} 的記錄 ✓`;
    Sync.schedulePush();
  });

  /* ================= 本命盤 ================= */
  const BRANCH_ANCHOR = {
    '巳': [0, 0], '午': [33, 0], '未': [67, 0], '申': [100, 0],
    '辰': [0, 33], '酉': [100, 33],
    '卯': [0, 67], '戌': [100, 67],
    '寅': [0, 100], '丑': [33, 100], '子': [67, 100], '亥': [100, 100]
  };

  function targetHoroscopeDate() {
    if (chartState.timelineYear && chartState.timelineMonth) {
      return new Date(chartState.timelineYear, chartState.timelineMonth - 1, 15, 12, 0, 0);
    }
    return new Date();
  }

  function renderChartTab() {
    const profile = Store.getProfile();
    $('#chart-need-profile').hidden = !!profile;
    $('#ziwei-board-wrap').style.display = profile ? '' : 'none';
    $('#ziwei-timeline-card').hidden = !profile;
    $('#bazi-card').style.display = profile ? '' : 'none';
    if (!profile) {
      $('#confidence-card').hidden = true;
      closePalaceSheet();
      return;
    }
    renderZiweiBoard(profile);
    renderTimeline(profile);
    renderConfidenceCard(profile);
    renderBaziCard(profile);
  }

  function renderZiweiBoard(profile) {
    const a = Engine.ziweiNatal(profile);
    const refDate = targetHoroscopeDate();
    const isCustomTimeline = !!(chartState.timelineYear && chartState.timelineMonth);
    const h = a.horoscope(refDate);

    // 星曜 → 流運四化標籤（年祿/月忌…）
    const flowTags = {};
    const flowLayers = isCustomTimeline
      ? [['年', h.yearly], ['月', h.monthly]]
      : [['年', h.yearly], ['月', h.monthly], ['日', h.daily]];
    flowLayers.forEach(([pre, layer]) => {
      (layer.mutagen || []).forEach((star, i) => {
        (flowTags[star] = flowTags[star] || []).push({ text: pre + MUTAGEN_LABELS[i], mut: MUTAGEN_LABELS[i], cls: MUTAGEN_CLASS[i] });
      });
    });
    const layerBadge = {};
    const badgeLayers = isCustomTimeline
      ? [['年', h.yearly.index], ['月', h.monthly.index]]
      : [['年', h.yearly.index], ['月', h.monthly.index], ['日', h.daily.index]];
    badgeLayers.forEach(([t, idx]) => {
      (layerBadge[idx] = layerBadge[idx] || []).push(t);
    });

    chartState.lastAstrolabe = a;
    chartState.lastHoroscope = h;
    chartState.lastFlowTags = flowTags;
    chartState.lastLayerBadge = layerBadge;

    const sf = (chartState.selectedPalaceIdx != null && typeof ZiweiAdvanced !== 'undefined')
      ? ZiweiAdvanced.sanFangSiZheng(chartState.selectedPalaceIdx)
      : null;

    const starMatchesFilter = (s) => {
      if (!chartState.mutagenFilter) return false;
      if (chartState.showNatalMutagen && s.mutagen === chartState.mutagenFilter) return true;
      if (chartState.showFlowMutagen && (flowTags[s.name] || []).some(t => t.mut === chartState.mutagenFilter)) return true;
      return false;
    };

    const starHtml = (s, major) => {
      const bright = s.brightness ? `<i class="bright">${s.brightness}</i>` : '';
      const natalMut = (chartState.showNatalMutagen && s.mutagen)
        ? `<span class="mutagen mutagen-${MUTAGEN_CLASS[MUTAGEN_LABELS.indexOf(s.mutagen)]}">${s.mutagen}</span>`
        : '';
      const flows = chartState.showFlowMutagen
        ? (flowTags[s.name] || []).map(t => `<span class="flow-tag flow-${t.cls}">${t.text}</span>`).join('')
        : '';
      const hitCls = starMatchesFilter(s) ? ' is-mutagen-hit' : '';
      return `<span class="star ${major ? 'star-major' : 'star-minor'}${hitCls}">${s.name}${bright}${natalMut}${flows}</span>`;
    };

    const board = $('#ziwei-board');
    board.innerHTML = '';
    a.palaces.forEach((p, idx) => {
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.dataset.palaceIdx = String(idx);
      const classes = ['palace', 'branch-' + p.earthlyBranch];
      if (sf) {
        if (idx === sf.self) classes.push('is-selected');
        else if (idx === sf.opposite) classes.push('is-opposite');
        else if (sf.trine.includes(idx)) classes.push('is-trine');
      }
      const allStars = [...p.majorStars, ...p.minorStars];
      if (chartState.mutagenFilter && allStars.some(starMatchesFilter)) {
        classes.push('is-mutagen-hit');
      }
      cell.className = classes.join(' ');
      cell.setAttribute('aria-label', `${p.name}宮 ${p.heavenlyStem}${p.earthlyBranch}，點此查看白話詳解與三方四正`);

      const badges = (layerBadge[idx] || []).map(t => `<span class="layer-badge">${t}</span>`).join('');
      const shownMinor = p.minorStars.slice(0, 3);
      const hiddenCount = Math.max(0, p.minorStars.length - shownMinor.length) + p.adjectiveStars.length;
      cell.innerHTML = `
        <div class="palace-stars">
          ${p.majorStars.map(s => starHtml(s, true)).join('')}
          ${shownMinor.map(s => starHtml(s, false)).join('')}
          ${hiddenCount > 0 ? `<span class="star-more">+${hiddenCount}</span>` : ''}
        </div>
        <div class="palace-foot">
          <span class="palace-name">${p.name}${p.isBodyPalace ? '<b class="body-tag">身</b>' : ''}${badges}</span>
          <span class="palace-meta">${p.decadal && p.decadal.range ? p.decadal.range.join('–') : ''}</span>
          <span class="palace-gz">${p.heavenlyStem}${p.earthlyBranch}</span>
        </div>`;
      board.appendChild(cell);
    });

    const natalBazi = Engine.baziNatal(profile);
    const center = document.createElement('div');
    center.className = 'palace palace-center';

    let svgHtml = '';
    if (sf) {
      const pt = idx => BRANCH_ANCHOR[a.palaces[idx].earthlyBranch] || [50, 50];
      const [sx, sy] = pt(sf.self);
      const [ox, oy] = pt(sf.opposite);
      const [t1x, t1y] = pt(sf.trine[0]);
      const [t2x, t2y] = pt(sf.trine[1]);
      svgHtml = `
        <svg class="sanfang-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <line x1="${sx}" y1="${sy}" x2="${ox}" y2="${oy}" stroke="var(--sanfang-opp-border)" stroke-width="1.4" stroke-dasharray="3 2" />
          <line x1="${sx}" y1="${sy}" x2="${t1x}" y2="${t1y}" stroke="var(--accent)" stroke-width="1.4" />
          <line x1="${sx}" y1="${sy}" x2="${t2x}" y2="${t2y}" stroke="var(--accent)" stroke-width="1.4" />
          <line x1="${t1x}" y1="${t1y}" x2="${t2x}" y2="${t2y}" stroke="var(--accent)" stroke-width="1" stroke-dasharray="2 2" />
        </svg>`;
    }

    const periodLine = isCustomTimeline
      ? `時間軸 ${chartState.timelineYear}年${chartState.timelineMonth}月｜年${h.yearly.heavenlyStem}${h.yearly.earthlyBranch}·月${h.monthly.heavenlyStem}${h.monthly.earthlyBranch}`
      : `今日 ${todayStr()}｜年${h.yearly.heavenlyStem}${h.yearly.earthlyBranch}·月${h.monthly.heavenlyStem}${h.monthly.earthlyBranch}·日${h.daily.heavenlyStem}${h.daily.earthlyBranch}`;
    const confSpec = (typeof ZiweiAdvanced !== 'undefined') ? ZiweiAdvanced.getConfidenceSpec(profile.birthTimeConfidence) : null;
    const confTag = confSpec && confSpec.id !== 'exact' ? ` · ${confSpec.short}` : '';

    center.innerHTML = `
      ${svgHtml}
      <div class="palace-center-inner">
        <h3>${esc(profile.name || '我')}（${profile.gender}）</h3>
        <p>${profile.birthDate} ${profile.birthTime}${esc(confTag)}</p>
        <p>${esc(natalBazi.lunarDate)} ${natalBazi.shiChen}</p>
        <p>四柱：${natalBazi.pillars.map(p => p.gan + p.zhi).join(' ')}</p>
        <p>${a.fiveElementsClass} · 命主${a.soul} · 身主${a.body}</p>
        <p class="hint">${esc(periodLine)}</p>
        <p class="center-hint">點任一宮位看白話詳解與三方四正</p>
      </div>`;
    board.appendChild(center);

    // 同步 toolbar 按鈕狀態
    const natalBtn = $('#toggle-natal-mutagen');
    const flowBtn = $('#toggle-flow-mutagen');
    if (natalBtn) { natalBtn.classList.toggle('on', chartState.showNatalMutagen); natalBtn.setAttribute('aria-pressed', String(chartState.showNatalMutagen)); }
    if (flowBtn) { flowBtn.classList.toggle('on', chartState.showFlowMutagen); flowBtn.setAttribute('aria-pressed', String(chartState.showFlowMutagen)); }
    $$('.pill-filter').forEach(btn => btn.classList.toggle('on', btn.dataset.mutagenFilter === chartState.mutagenFilter));
  }

  function openPalaceSheet(idx) {
    const a = chartState.lastAstrolabe;
    if (!a || !a.palaces[idx] || typeof ZiweiAdvanced === 'undefined') return;
    chartState.selectedPalaceIdx = idx;
    const profile = Store.getProfile();
    if (profile) renderZiweiBoard(profile);

    const p = a.palaces[idx];
    const sf = ZiweiAdvanced.sanFangSiZheng(idx);
    const info = ZiweiAdvanced.palaceInfo(p.name);
    const flowTags = chartState.lastFlowTags || {};
    const layerBadge = chartState.lastLayerBadge || {};

    const titlePalace = p.name.endsWith('宮') ? p.name : p.name + '宮';
    $('#palace-sheet-title').textContent = `${titlePalace}${p.isBodyPalace ? '（身宮）' : ''} · ${p.heavenlyStem}${p.earthlyBranch}`;
    const decadalStr = p.decadal && p.decadal.range ? `大限 ${p.decadal.range.join('–')} 歲` : '';
    const badges = (layerBadge[idx] || []).map(t => `流${t}命宮`).join('、');
    $('#palace-sheet-sub').textContent = [info.short, decadalStr, badges].filter(Boolean).join(' · ');

    const pillBtn = (targetIdx, roleLabel) => {
      const tp = a.palaces[targetIdx];
      const active = targetIdx === idx ? ' active' : '';
      return `<button type="button" class="sanfang-pill${active}" data-jump-palace="${targetIdx}">${roleLabel}：${esc(tp.name)}（${tp.earthlyBranch}）</button>`;
    };

    const renderStarDetail = (s) => {
      const mutList = [];
      if (s.mutagen) {
        const mInfo = ZiweiAdvanced.mutagenInfo(s.mutagen);
        if (mInfo) mutList.push(`<span class="mutagen mutagen-${MUTAGEN_CLASS[MUTAGEN_LABELS.indexOf(s.mutagen)]}">生年${mInfo.name}</span> ${esc(mInfo.short)}`);
      }
      (flowTags[s.name] || []).forEach(t => {
        const mInfo = ZiweiAdvanced.mutagenInfo(t.mut);
        mutList.push(`<span class="flow-tag flow-${t.cls}">${t.text}</span> ${mInfo ? esc(mInfo.short) : ''}`);
      });
      return `
        <li class="detail-star-item">
          <strong>${esc(s.name)}${s.brightness ? `（${esc(s.brightness)}）` : ''}</strong>
          ${mutList.length ? `<div>${mutList.join(' · ')}</div>` : ''}
          <p>${esc(ZiweiAdvanced.starInfo(s.name))}</p>
        </li>`;
    };

    const majorHtml = p.majorStars.length
      ? `<ul class="detail-star-list">${p.majorStars.map(renderStarDetail).join('')}</ul>`
      : `<p class="hint">本宮無主星（空宮），傳統上會借對宮「${esc(a.palaces[sf.opposite].name)}宮」的主星一起觀察，重點在彈性與環境適應。</p>`;

    const minorHtml = p.minorStars.length
      ? `<ul class="detail-star-list">${p.minorStars.map(renderStarDetail).join('')}</ul>`
      : '<p class="hint">無主要輔星。</p>';

    const adjHtml = p.adjectiveStars.length
      ? `<p class="hint">${p.adjectiveStars.map(s => esc(s.name)).join('、')}</p>`
      : '';

    $('#palace-sheet-body').innerHTML = `
      <div class="sheet-section">
        <h3>白話定位</h3>
        <p>${esc(info.plain)}</p>
      </div>
      <div class="sheet-section">
        <h3>三方四正關聯（點選切換）</h3>
        <div class="sanfang-pills">
          ${pillBtn(sf.self, '本宮')}
          ${pillBtn(sf.opposite, '對宮')}
          ${pillBtn(sf.trine[0], '三合')}
          ${pillBtn(sf.trine[1], '三合')}
        </div>
      </div>
      <div class="sheet-section">
        <h3>主星白話特質</h3>
        ${majorHtml}
      </div>
      <div class="sheet-section">
        <h3>輔星與細節</h3>
        ${minorHtml}
        ${adjHtml}
      </div>
      <p class="hint">命理內容僅供自我觀察與娛樂參考，非專業建議。</p>`;

    $('#palace-sheet-backdrop').hidden = false;
    $('#palace-detail-sheet').hidden = false;
  }

  function closePalaceSheet() {
    $('#palace-sheet-backdrop').hidden = true;
    $('#palace-detail-sheet').hidden = true;
  }

  $('#ziwei-board').addEventListener('click', ev => {
    const cell = ev.target.closest('.palace[data-palace-idx]');
    if (!cell) return;
    openPalaceSheet(Number(cell.dataset.palaceIdx));
  });
  $('#palace-sheet-close').addEventListener('click', closePalaceSheet);
  $('#palace-sheet-backdrop').addEventListener('click', closePalaceSheet);
  $('#palace-sheet-body').addEventListener('click', ev => {
    const btn = ev.target.closest('[data-jump-palace]');
    if (btn) openPalaceSheet(Number(btn.dataset.jumpPalace));
  });
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape' && !$('#palace-detail-sheet').hidden) closePalaceSheet();
  });

  $('#toggle-natal-mutagen').addEventListener('click', () => {
    chartState.showNatalMutagen = !chartState.showNatalMutagen;
    const p = Store.getProfile(); if (p) renderZiweiBoard(p);
  });
  $('#toggle-flow-mutagen').addEventListener('click', () => {
    chartState.showFlowMutagen = !chartState.showFlowMutagen;
    const p = Store.getProfile(); if (p) renderZiweiBoard(p);
  });
  $('#ziwei-toolbar').addEventListener('click', ev => {
    const btn = ev.target.closest('.pill-filter[data-mutagen-filter]');
    if (!btn) return;
    const mut = btn.dataset.mutagenFilter;
    chartState.mutagenFilter = chartState.mutagenFilter === mut ? null : mut;
    const p = Store.getProfile(); if (p) renderZiweiBoard(p);
  });
  $('#btn-export-chart').addEventListener('click', () => {
    const p = Store.getProfile();
    if (!p || !chartState.lastAstrolabe) return;
    const a = chartState.lastAstrolabe;
    const b = Engine.baziNatal(p);
    const lines = [
      '紫微八字本命盤摘要（僅供自我觀察參考）',
      `稱呼：${p.name || '我'}（${p.gender}）`,
      `國曆：${p.birthDate} ${p.birthTime}｜農曆：${b.lunarDate} ${b.shiChen}`,
      `八字四柱：${b.pillars.map(x => x.gan + x.zhi).join(' ')}（日主：${b.dayMaster}${b.dayMasterWuXing}）`,
      `紫微五行局：${a.fiveElementsClass}｜命主：${a.soul}｜身主：${a.body}`,
      '十二宮主星：',
      ...a.palaces.map(pal => `- ${pal.name}宮（${pal.heavenlyStem}${pal.earthlyBranch}）：${pal.majorStars.map(s => s.name + (s.mutagen ? '化' + s.mutagen : '')).join('、') || '空宮'}`)
    ];
    download(`ziwei-chart-summary-${todayStr()}.txt`, lines.join('\n'), 'text/plain;charset=utf-8');
  });

  function renderTimeline(profile) {
    if (typeof ZiweiAdvanced === 'undefined' || !chartState.lastAstrolabe) return;
    const tl = ZiweiAdvanced.buildTimeline(chartState.lastAstrolabe, new Date(), chartState.timelineYear, chartState.timelineMonth);
    const yearsEl = $('#timeline-years');
    const monthsEl = $('#timeline-months');
    yearsEl.innerHTML = tl.years.map(y =>
      `<button type="button" class="tl-pill${y.active ? ' active' : ''}${y.isCurrent ? ' is-now' : ''}" data-tl-year="${y.year}">${y.year} ${esc(y.ganZhi)}·${esc(y.palaceName)}</button>`
    ).join('');
    monthsEl.innerHTML = tl.months.map(m =>
      `<button type="button" class="tl-pill${m.active ? ' active' : ''}${m.isCurrent ? ' is-now' : ''}" data-tl-month="${m.month}">${esc(m.label)} ${esc(m.palaceName)}</button>`
    ).join('');
    const curY = tl.years.find(y => y.active) || tl.years[0];
    const curM = tl.months.find(m => m.active) || tl.months[0];
    $('#timeline-summary').textContent = curY && curM
      ? `檢視中：${curY.year} 年（${curY.ganZhi}，流年命宮落${curY.palaceName}宮）· ${curM.label}（${curM.ganZhi}，流月命宮落${curM.palaceName}宮）。點選年份或月份可即時切換盤面標記。`
      : '';
  }
  $('#timeline-years').addEventListener('click', ev => {
    const btn = ev.target.closest('[data-tl-year]');
    if (!btn) return;
    chartState.timelineYear = Number(btn.dataset.tlYear);
    if (!chartState.timelineMonth) chartState.timelineMonth = new Date().getMonth() + 1;
    const p = Store.getProfile(); if (p) { renderZiweiBoard(p); renderTimeline(p); }
  });
  $('#timeline-months').addEventListener('click', ev => {
    const btn = ev.target.closest('[data-tl-month]');
    if (!btn) return;
    if (!chartState.timelineYear) chartState.timelineYear = new Date().getFullYear();
    chartState.timelineMonth = Number(btn.dataset.tlMonth);
    const p = Store.getProfile(); if (p) { renderZiweiBoard(p); renderTimeline(p); }
  });
  $('#btn-timeline-reset').addEventListener('click', () => {
    chartState.timelineYear = null;
    chartState.timelineMonth = null;
    const p = Store.getProfile(); if (p) { renderZiweiBoard(p); renderTimeline(p); }
  });

  function renderConfidenceCard(profile) {
    const box = $('#confidence-card');
    if (!box || typeof ZiweiAdvanced === 'undefined') return;
    const spec = ZiweiAdvanced.getConfidenceSpec(profile.birthTimeConfidence);
    if (spec.id === 'exact') { box.hidden = true; return; }
    const adj = ZiweiAdvanced.adjacentBirthTimes(profile.birthTime);
    const sample = (label, t, isCur) => {
      const ast = Engine.ziweiNatal({ ...profile, birthTime: t });
      const ming = ast.palaces.find(p => p.name === '命宮') || ast.palaces[0];
      const stars = ming.majorStars.map(s => s.name).join('、') || '空宮';
      return `<div class="confidence-col${isCur ? ' current' : ''}"><b>${label}（${t}）</b><br>命宮：${ming.heavenlyStem}${ming.earthlyBranch}<br>主星：${esc(stars)}</div>`;
    };
    box.hidden = false;
    box.innerHTML = `
      <h2>出生時間可信度：${esc(spec.short)}</h2>
      <p class="hint">${esc(spec.note)}</p>
      <div class="confidence-compare">
        ${sample('前一時辰', adj.prev, false)}
        ${sample('目前輸入', adj.current, true)}
        ${sample('後一時辰', adj.next, false)}
      </div>`;
  }

  function renderBaziCard(profile) {
    const n = Engine.baziNatal(profile);
    const cols = n.pillars;
    $('#bazi-table').innerHTML = `
      <table class="bazi-table">
        <thead><tr><th></th>${cols.map(p => `<th>${p.name}</th>`).join('')}</tr></thead>
        <tbody>
          <tr><th>十神</th>${cols.map(p => `<td>${p.shiShenGan}</td>`).join('')}</tr>
          <tr class="big"><th>天干</th>${cols.map(p => `<td>${p.gan}<span class="wx wx-${p.ganWuXing}">${p.ganWuXing}</span></td>`).join('')}</tr>
          <tr class="big"><th>地支</th>${cols.map(p => `<td>${p.zhi}<span class="wx wx-${p.zhiWuXing}">${p.zhiWuXing}</span></td>`).join('')}</tr>
          <tr><th>藏干</th>${cols.map(p => `<td>${p.cangGan.map(c => `${c.gan}<i class="hint">${c.shiShen}</i>`).join('<br>')}</td>`).join('')}</tr>
          <tr><th>納音</th>${cols.map(p => `<td>${p.naYin}</td>`).join('')}</tr>
        </tbody>
      </table>
      <p class="hint">日主：${n.dayMaster}（${n.dayMasterYinYang}${n.dayMasterWuXing}）</p>`;

    const maxCount = Math.max(...WUXING_ORDER.map(w => n.wuxingCount[w]), 1);
    $('#wuxing-dist').innerHTML = WUXING_ORDER.map(w => `
      <div class="dist-row">
        <span class="dist-label">${w}</span>
        <span class="dist-bar"><i style="width:${n.wuxingCount[w] / maxCount * 100}%"></i></span>
        <span class="dist-count">${n.wuxingCount[w]}</span>
      </div>`).join('');
  }

  /* ================= 記錄 ================= */
  function renderRecords() {
    const records = [...Store.getRecords()].reverse();
    const profile = Store.getProfile();
    const keysOf = profile ? getAnalyzer(profile) : null;
    const box = $('#records-list');
    if (!records.length) {
      box.innerHTML = '<p class="empty-hint">還沒有任何記錄。到「今日流運」記下今天的狀態，就開始累積你的個人趨勢資料庫。</p>';
      return;
    }
    box.innerHTML = `
      <table class="records-table">
        <thead><tr><th>日期</th><th>雙系統流日</th><th>心情</th><th>精力</th><th>標籤</th><th>筆記</th><th></th></tr></thead>
        <tbody>
          ${records.map(r => {
            const k = keysOf ? keysOf(r.date) : null;
            return `<tr>
              <td>${r.date}</td>
              <td>${k ? `${k.dayGanZhi} <span class="hint">${k.shiShen} · ${k.ziweiPalace}宮</span>` : '—'}</td>
              <td>${r.mood != null ? r.mood : '—'}</td>
              <td>${r.energy != null ? r.energy : '—'}</td>
              <td>${(r.tags || []).map(t => `<span class="chip chip-static">${esc(t)}</span>`).join(' ')}</td>
              <td class="note-cell">${esc(r.note || '')}</td>
              <td class="row-actions">
                <button class="btn-mini" data-act="edit" data-date="${r.date}">編輯</button>
                <button class="btn-mini danger" data-act="del" data-date="${r.date}">刪除</button>
              </td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
      <p class="hint">共 ${records.length} 筆記錄</p>`;

    box.onclick = ev => {
      const btn = ev.target.closest('button[data-act]');
      if (!btn) return;
      if (btn.dataset.act === 'edit') {
        currentDate = btn.dataset.date;
        switchTab('today');
      } else if (btn.dataset.act === 'del') {
        if (confirm(`確定刪除 ${btn.dataset.date} 的記錄？`)) {
          Store.deleteRecord(btn.dataset.date);
          renderRecords();
          Sync.schedulePush();
        }
      }
    };
  }

  function download(filename, text, mime) {
    const blob = new Blob([text], { type: mime || 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const aEl = document.createElement('a');
    aEl.href = url; aEl.download = filename;
    document.body.appendChild(aEl); aEl.click();
    setTimeout(() => { URL.revokeObjectURL(url); aEl.remove(); }, 100);
  }
  function exportJSONFile() {
    download(`ziwei-bazi-trend-${todayStr()}.json`, Store.exportJSON(), 'application/json');
  }
  $('#btn-export-json').addEventListener('click', exportJSONFile);
  $('#btn-export-csv').addEventListener('click', () => {
    const profile = Store.getProfile();
    const keysOf = profile ? getAnalyzer(profile) : null;
    const rows = Store.getRecords().map(r => {
      const k = keysOf ? keysOf(r.date) : {};
      return [r.date, r.mood, r.energy, (r.tags || []).join('；'), r.note || '',
        k.dayGanZhi || '', k.dayGanWuXing || '', k.shiShen || '', k.ziweiPalace || '', k.ziweiHuaJi || ''];
    });
    const csv = Store.exportCSV(rows, ['日期', '心情', '精力', '標籤', '筆記', '流日干支', '流日天干五行', '流日十神', '紫微流日命宮', '流日化忌']);
    download(`ziwei-bazi-records-${todayStr()}.csv`, '﻿' + csv, 'text/csv;charset=utf-8');
  });
  $('#import-file').addEventListener('change', ev => {
    const file = ev.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const result = Store.importJSON(reader.result);
        $('#records-io-status').textContent = `匯入完成：新增 ${result.added} 筆、更新 ${result.updated} 筆，共 ${result.total} 筆`;
        renderProfileChip();
        renderRecords();
        Sync.schedulePush();
      } catch (e) {
        $('#records-io-status').textContent = '匯入失敗：' + e.message;
      }
      ev.target.value = '';
    };
    reader.readAsText(file);
  });

  /* ================= 趨勢分析 ================= */
  function groupAvg(rows, keyFn, metric, order) {
    const groups = new Map();
    rows.forEach(row => {
      const v = row.rec[metric];
      if (v == null) return;
      const key = keyFn(row.keys);
      if (!key) return;
      const g = groups.get(key) || { sum: 0, count: 0 };
      g.sum += v; g.count++;
      groups.set(key, g);
    });
    const cats = [...(order || [])].filter(c => groups.has(c));
    [...groups.keys()].forEach(k => { if (!cats.includes(k)) cats.push(k); });
    return cats.map(label => {
      const g = groups.get(label);
      return { label, value: g.sum / g.count, count: g.count };
    });
  }

  /** 標籤分組平均（一筆記錄可有多個標籤）；取使用次數前 12 名，依平均值排序 */
  function groupAvgByTag(rows, metric) {
    const groups = new Map();
    rows.forEach(({ rec }) => {
      const v = rec[metric];
      if (v == null) return;
      (rec.tags || []).forEach(t => {
        const g = groups.get(t) || { sum: 0, count: 0 };
        g.sum += v; g.count++;
        groups.set(t, g);
      });
    });
    return [...groups.entries()]
      .map(([label, g]) => ({ label, value: g.sum / g.count, count: g.count }))
      .sort((a, b) => b.count - a.count).slice(0, 12)
      .sort((a, b) => b.value - a.value);
  }

  /** 未來 14 天預覽：以「同五行／同十神／同紫微流日命宮」的歷史平均加權推估 */
  function renderForecast(el, rows, keysOf, metric, metricName) {
    const vals = rows.map(r => r.rec[metric]).filter(v => v != null);
    if (vals.length < 10) {
      el.innerHTML = `<p class="empty-hint">累積 10 筆以上有${metricName}的記錄後，這裡會依你的歷史資料預估未來每天的狀態。（目前 ${vals.length} 筆）</p>`;
      return;
    }
    const overall = vals.reduce((a, b) => a + b, 0) / vals.length;
    const avgMap = keyFn => {
      const m = new Map();
      rows.forEach(({ rec, keys }) => {
        const v = rec[metric];
        if (v == null) return;
        const key = keyFn(keys);
        if (!key) return;
        const g = m.get(key) || { sum: 0, count: 0 };
        g.sum += v; g.count++;
        m.set(key, g);
      });
      return m;
    };
    const dims = [
      { map: avgMap(k => k.dayGanWuXing), key: k => k.dayGanWuXing },
      { map: avgMap(k => k.shiShen), key: k => k.shiShen },
      { map: avgMap(k => k.ziweiPalace), key: k => k.ziweiPalace }
    ];
    const WEEKDAY = ['日', '一', '二', '三', '四', '五', '六'];
    const items = [];
    for (let i = 0; i < 14; i++) {
      const d = new Date(); d.setDate(d.getDate() + i);
      const ds = fmtDate(d);
      const k = keysOf(ds);
      let wSum = 0, vSum = 0;
      dims.forEach(dim => {
        const g = dim.map.get(dim.key(k));
        if (!g) return;
        const w = Math.min(g.count, 10); // 樣本越多權重越高，上限 10
        wSum += w; vSum += (g.sum / g.count) * w;
      });
      const score = wSum > 0 ? vSum / wSum : null;
      const diff = score == null ? null : score - overall;
      let cls = 'fc-mid', mark = '≈';
      if (diff != null && diff >= 0.15) { cls = 'fc-up'; mark = '▲'; }
      else if (diff != null && diff <= -0.15) { cls = 'fc-down'; mark = '▼'; }
      items.push({ ds, weekday: WEEKDAY[d.getDay()], k, score, cls, mark, low: wSum < 5, today: i === 0 });
    }
    el.innerHTML = `
      <div class="forecast-grid">
        ${items.map(it => `
          <div class="fc-cell ${it.cls}${it.today ? ' fc-today' : ''}">
            <div class="fc-date">${it.ds.slice(5)}<i>（${it.weekday}）</i>${it.today ? '<b>今天</b>' : ''}</div>
            <div class="fc-gz">${it.k.dayGanZhi}日 · ${it.k.shiShen}</div>
            <div class="fc-palace">${it.k.ziweiPalace}宮</div>
            <div class="fc-score">${it.mark} ${it.score != null ? it.score.toFixed(1) : '—'}${it.low ? '<i class="hint">樣本少</i>' : ''}</div>
          </div>`).join('')}
      </div>
      <p class="hint">▲ 高於／▼ 低於你的整體平均${metricName}（${overall.toFixed(2)}）±0.15；預估值＝同五行、同十神、同紫微流日命宮之歷史平均的加權合成。</p>`;
  }

  function renderTrends() {
    const profile = Store.getProfile();
    const box = $('#trends-content');
    if (!profile) { box.innerHTML = '<p class="notice">請先到「設定」輸入出生資料。</p>'; return; }
    let records = Store.getRecords();
    const range = $('#trend-range').value;
    if (range !== 'all') {
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - Number(range));
      const cutoffStr = fmtDate(cutoff);
      records = records.filter(r => r.date >= cutoffStr);
    }
    if (records.length < 2) {
      box.innerHTML = '<p class="empty-hint">至少需要 2 筆記錄才能畫出趨勢。持續在「今日流運」記錄你的狀態吧！</p>';
      return;
    }
    const metric = $('#trend-metric').value;
    const metricName = metric === 'mood' ? '心情' : '精力';
    const keysOf = getAnalyzer(profile);
    const rows = records.map(rec => ({ rec, keys: keysOf(rec.date) }));

    box.innerHTML = `
      <div class="card"><h2>心情與精力走勢</h2><div id="tr-line"></div></div>
      <div class="grid-2col">
        <div class="card"><h2>平均${metricName} × 流日天干五行</h2><div id="tr-wx"></div></div>
        <div class="card"><h2>平均${metricName} × 流日十神</h2><p class="hint">流日天干對你日主的十神關係</p><div id="tr-ss"></div></div>
        <div class="card"><h2>平均${metricName} × 流日天干</h2><div id="tr-gan"></div></div>
        <div class="card"><h2>平均${metricName} × 流日地支</h2><div id="tr-zhi"></div></div>
        <div class="card"><h2>平均${metricName} × 流月月支</h2><p class="hint">以節氣換月</p><div id="tr-month"></div></div>
        <div class="card"><h2>平均${metricName} × 狀態標籤</h2><p class="hint">最常用的標籤（依平均${metricName}排序）</p><div id="tr-tags"></div></div>
        <div class="card card-wide"><h2>平均${metricName} × 紫微流日命宮</h2><p class="hint">流日命宮落在本命盤的宮位</p><div id="tr-palace"></div></div>
        <div class="card card-wide"><h2>未來 14 天個人流日預覽</h2><p class="hint">依你過往「同類流日」的平均${metricName}推估，是個人資料的統計參考，不是命理吉凶斷語</p><div id="tr-forecast"></div></div>
        <div class="card card-wide"><h2>觀察摘要</h2><div id="tr-insights"></div></div>
      </div>`;

    Charts.lineChart($('#tr-line'), [
      { name: '心情', points: rows.filter(r => r.rec.mood != null).map(r => ({ x: r.rec.date, y: r.rec.mood })) },
      { name: '精力', points: rows.filter(r => r.rec.energy != null).map(r => ({ x: r.rec.date, y: r.rec.energy })) }
    ], { tipExtra: dateStr => { const k = keysOf(dateStr); return `<span class="hint">${k.dayGanZhi}日</span>`; } });

    const dataWx = groupAvg(rows, k => k.dayGanWuXing, metric, WUXING_ORDER);
    const dataSs = groupAvg(rows, k => k.shiShen, metric, SHISHEN_ORDER);
    const dataGan = groupAvg(rows, k => k.dayGan, metric, Engine.GAN);
    const dataZhi = groupAvg(rows, k => k.dayZhi, metric, Engine.ZHI);
    const dataMonth = groupAvg(rows, k => k.monthZhi, metric, Engine.ZHI);
    const dataTags = groupAvgByTag(rows, metric);
    const dataPalace = groupAvg(rows, k => k.ziweiPalace, metric, null);
    Charts.barChart($('#tr-wx'), dataWx);
    Charts.barChart($('#tr-ss'), dataSs);
    Charts.barChart($('#tr-gan'), dataGan);
    Charts.barChart($('#tr-zhi'), dataZhi);
    Charts.barChart($('#tr-month'), dataMonth);
    Charts.barChart($('#tr-tags'), dataTags);
    Charts.barChart($('#tr-palace'), dataPalace, { height: 220 });
    renderForecast($('#tr-forecast'), rows, keysOf, metric, metricName);

    // 觀察摘要：各維度中樣本數 ≥3 的最高／最低
    const insight = (title, data) => {
      const solid = data.filter(d => d.count >= 3);
      if (solid.length < 2) return `<li>${title}：樣本尚不足（各分組需 ≥3 天）</li>`;
      const sorted = [...solid].sort((x, y) => y.value - x.value);
      const hi = sorted[0], lo = sorted[sorted.length - 1];
      return `<li>${title}：<b>${hi.label}</b>日${metricName}最高（平均 ${hi.value.toFixed(2)}，n=${hi.count}）；<b>${lo.label}</b>日最低（平均 ${lo.value.toFixed(2)}，n=${lo.count}）</li>`;
    };
    $('#tr-insights').innerHTML = `
      <ul class="insights">
        ${insight('流日天干五行', dataWx)}
        ${insight('流日十神', dataSs)}
        ${insight('紫微流日命宮', dataPalace)}
      </ul>
      <p class="hint">統計期間 ${records[0].date} ～ ${records[records.length - 1].date}，共 ${records.length} 筆。此為個人資料的相關性觀察，非因果推論。</p>`;
  }
  $('#trend-range').addEventListener('change', renderTrends);
  $('#trend-metric').addEventListener('change', renderTrends);

  /* ================= AI 問答 ================= */
  function renderChatTab() { if (typeof AiQaUI !== 'undefined') AiQaUI.open('self'); }

  /* ================= 雲端同步 ================= */
  function renderSyncUI() {
    const connected = Sync.isConnected();
    $('#sync-disconnected').hidden = connected;
    $('#sync-connected').hidden = !connected;
    if (!connected) {
      const oauthReady = Sync.oauthConfigured();
      $('#btn-sync-github-login').hidden = !oauthReady;
      $('#sync-token-details').hidden = oauthReady;
      $('#sync-token-details').open = !oauthReady;
    }
    if (connected) {
      const c = Sync.config();
      const last = c.lastSyncAt ? new Date(c.lastSyncAt).toLocaleString() : '尚未同步';
      $('#sync-info').innerHTML = `已連線雲端資料庫（Gist <code>${esc(String(c.gistId).slice(0, 8))}…</code>）｜最後同步：${esc(last)}<br>其他裝置用同樣方式（GitHub 登入或同一個 Token）連線，就會自動找到並合併這份資料。`;
    }
  }
  function refreshActiveTab() {
    const active = document.querySelector('.tab.active');
    if (active) switchTab(active.dataset.tab);
  }
  Sync.onStatus((state, message) => {
    const el = $('#sync-status');
    el.textContent = message;
    el.style.color = state === 'error' ? 'var(--danger)' : state === 'busy' ? 'var(--muted)' : 'var(--lu)';
    if (state === 'ok' || state === 'off') renderSyncUI();
  });
  $('#btn-sync-github-login').addEventListener('click', () => {
    Sync.loginWithGitHub();
  });
  $('#btn-sync-connect').addEventListener('click', async () => {
    const token = $('#sync-token').value.trim();
    if (!token) { $('#sync-status').textContent = '請先貼上 Token'; return; }
    $('#btn-sync-connect').disabled = true;
    try {
      const result = await Sync.connect(token);
      $('#sync-token').value = '';
      renderProfileChip();
      renderSyncUI();
      if (!result.created) refreshActiveTab();
    } catch (e) {
      $('#sync-status').textContent = '連線失敗：' + e.message;
      $('#sync-status').style.color = 'var(--danger)';
      Store.clearSyncConfig();
    }
    $('#btn-sync-connect').disabled = false;
  });
  $('#btn-sync-now').addEventListener('click', async () => {
    try {
      await Sync.syncNow();
      renderProfileChip();
      refreshActiveTab();
    } catch (e) {
      $('#sync-status').textContent = '同步失敗：' + e.message;
      $('#sync-status').style.color = 'var(--danger)';
    }
  });
  $('#btn-sync-disconnect').addEventListener('click', () => {
    if (confirm('中斷雲端連線？本地資料與雲端 Gist 都會保留，只是不再自動同步。')) {
      Sync.disconnect();
      $('#sync-link-out').textContent = '';
    }
  });
  $('#btn-sync-link').addEventListener('click', async () => {
    const link = Sync.makeLink();
    if (!link) return;
    let copied = false;
    try {
      await navigator.clipboard.writeText(link);
      copied = true;
    } catch (e) { /* 剪貼簿不可用（如 http 環境）時改為顯示網址 */ }
    $('#sync-link-out').textContent = link;
    $('#sync-status').textContent = copied
      ? '同步連結已複製 ✓ 貼到書籤或傳給自己，在其他裝置打開即自動連線'
      : '無法自動複製，請手動複製下方網址';
    $('#sync-status').style.color = 'var(--lu)';
  });

  /* ================= 設定 ================= */
  function renderPair() {
    if (window.PairUI) PairUI.onTabOpen();
  }
  function renderSettings() {
    renderSyncUI();
    if (window.PairUI) PairUI.refreshSettings();
    const p = Store.getProfile();
    if (!p) return;
    $('#p-name').value = p.name || '';
    $('#p-date').value = p.birthDate;
    $('#p-time').value = p.birthTime;
    const confEl = $('#p-confidence');
    if (confEl) confEl.value = p.birthTimeConfidence || 'exact';
    const g = $(`input[name="p-gender"][value="${p.gender}"]`);
    if (g) g.checked = true;
  }
  $('#profile-form').addEventListener('submit', ev => {
    ev.preventDefault();
    const gender = ($('input[name="p-gender"]:checked') || {}).value;
    const birthDate = $('#p-date').value, birthTime = $('#p-time').value;
    if (!birthDate || !birthTime || !gender) {
      $('#profile-status').textContent = '請完整填寫出生日期、時間與性別';
      return;
    }
    const confEl = $('#p-confidence');
    const birthTimeConfidence = confEl ? confEl.value : 'exact';
    Store.saveProfile({ name: $('#p-name').value.trim(), birthDate, birthTime, gender, birthTimeConfidence });
    analyzer = null;
    renderProfileChip();
    $('#profile-status').textContent = '已儲存 ✓';
    Sync.schedulePush();
    setTimeout(() => switchTab('chart'), 400);
  });
  $('#btn-settings-export').addEventListener('click', exportJSONFile);
  $('#btn-clear-all').addEventListener('click', () => {
    if (confirm('確定清除全部資料（出生資料、所有記錄、合盤對象）？此動作無法復原，建議先匯出備份。合盤對象的生辰不會出現在雲端同步裡。')) {
      Store.clearAll();
      if (window.PairStore && PairStore.browser) PairStore.browser.clearAllPairData();
      analyzer = null;
      window.dispatchEvent(new Event('zwbz-cleared'));
      renderProfileChip();
      switchTab('settings');
      renderSettings();
      $('#profile-form').reset();
    }
  });

  /* ================= 啟動 ================= */
  window.addEventListener('zwbz-late-zi', () => { analyzer = null; });
  if (window.PairUI) PairUI.boot();
  const adoptedFromLink = Sync.adoptFromUrl(); // 由「同步連結」開啟：自動帶入雲端連線
  renderProfileChip();
  if (Store.getProfile()) {
    switchTab('today');
  } else {
    switchTab('settings');
  }
  // 已連線雲端時，啟動即背景同步（拉取其他裝置的更新後刷新畫面）
  if (Sync.isConnected()) {
    Sync.syncNow().then(stats => {
      renderProfileChip();
      if (adoptedFromLink || stats.added || stats.updated) refreshActiveTab();
    }).catch(() => { /* 離線或失敗時保持本地資料，狀態列已顯示訊息 */ });
  }
  // GitHub 登入導回時（網址帶 ?code=&state=）：換取 token 並自動連線
  Sync.handleOAuthCallback().then(ok => {
    if (ok) {
      renderProfileChip();
      switchTab('settings');
      refreshActiveTab();
    }
  });
})();
