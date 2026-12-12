/* 深入章節只整理本機命盤類別；所有對外語句來自可審稿規則表。 */
const PairSections = (() => {
  'use strict';
  const D = typeof PairRulesData !== 'undefined' ? PairRulesData : require('./pair-rules-data.js');
  const R = typeof PairRules !== 'undefined' ? PairRules : require('./pair-rules.js');
  const Eng = typeof Engine !== 'undefined' ? Engine : require('./engine.js');
  const ORDER = ['strengths', 'communication', 'elements-bidirectional', 'gods', 'day-palace', 'cross-pillars', 'timing'];
  const LIMITS = { paragraphs: 3, paragraphChars: 80, strengths: 3, crossExamples: 3, timingMonths: 3 };
  const ELEMENTS = ['木', '火', '土', '金', '水'];
  const PILLARS = { 年柱: '年', 月柱: '月', 日柱: '日', 時柱: '時' };
  function text(key, values) {
    const row = D.sentences.depth[key];
    return row.text.replace(/\{(\w+)\}/g, (_, k) => String((values || {})[k] || ''));
  }
  function select(table, key, type) {
    const entry = D.sentences[table][key];
    const rows = Array.isArray(entry) ? entry : [entry];
    const available = rows.filter(Boolean);
    return available.find(r => Array.isArray(r.types) && r.types.includes(type)) ||
      available.find(r => r.types === '*' || (Array.isArray(r.types) && r.types.includes('general'))) || available[0];
  }
  function paragraphSection(id, title, paragraphs, extra) {
    return Object.assign({ id, title, body: paragraphs.filter(Boolean).slice(0, LIMITS.paragraphs).join('\n\n') }, extra || {});
  }
  function hidden(p) { return p.cangGan && p.cangGan[0] && p.cangGan[0].gan; }
  function hiddenGod(day, other) { return Eng.shiShen(day.gan, hidden(other)); }
  function p(chart, name) { return chart.pillars.find(p => p.name === name); }
  function extremes(totals) {
    const avg = ELEMENTS.reduce((sum, el) => sum + totals[el], 0) / ELEMENTS.length;
    return { low: ELEMENTS.filter(el => totals[el] < avg * 0.55), high: ELEMENTS.filter(el => totals[el] > avg * 1.45) };
  }
  function crossPillars(chartA, chartB) {
    const stems = [], branches = [];
    for (const a of chartA.pillars) for (const b of chartB.pillars) {
      // Day-to-day is already described by the preview and dedicated day section.
      if (a.name === '日柱' && b.name === '日柱') continue;
      if (R.stemHe(a.gan, b.gan) === 'he') stems.push({ a: a.name, b: b.name });
      const relation = R.branchRelation(a.zhi, b.zhi);
      if (relation !== 'none') branches.push({ a: a.name, b: b.name, relation });
    }
    return { stems, branches };
  }
  function relationLabel(code) { return D.sentences.R2_LABEL[code].text; }
  function strengths(ctx) {
    const rows = D.sentences.strengths;
    const matches = rows.filter(row => Object.keys(row.when).length &&
      Object.entries(row.when).every(([k, values]) => values.includes(ctx[k])));
    const selected = (matches.length ? matches : [rows.find(row => !Object.keys(row.when).length)]).slice(0, LIMITS.strengths);
    return paragraphSection('strengths', text('strengths-title'), selected.map(r => r.text), { bullets: selected.map(r => r.text), ruleIds: selected.map(r => r.id) });
  }
  function communication(ctx) {
    const paragraphs = ['communication', 'conflict', 'repair'].map(table => {
      const typedKey = { communication: 'talk', conflict: 'conflict', repair: 'repair' }[table];
      const typed = D.sentences.relationTypes[ctx.relationType];
      if (typed && typed[typedKey]) return typed[typedKey].text;
      const a = select(table, ctx.godA, ctx.relationType).text;
      const b = select(table, ctx.godB, ctx.relationType).text;
      return text(table + '-prefix', { a, b });
    });
    return paragraphSection('communication', text('communication-title'), paragraphs);
  }
  function elements(ctx) {
    if (ctx.missing) return paragraphSection('elements-bidirectional', text('elements-title'), [text('missing')]);
    const a = ctx.totA, b = ctx.totB;
    const exA = extremes(a), exB = extremes(b);
    const fillsA = exA.low.filter(el => b[el] > a[el] + 0.5);
    const fillsB = exB.low.filter(el => a[el] > b[el] + 0.5);
    const joint = extremes(Object.fromEntries(ELEMENTS.map(el => [el, a[el] + b[el]])));
    function fill(list) { return list.length ? text('element-fill', { items: list.join('、') }) : text('element-no-fill'); }
    return paragraphSection('elements-bidirectional', text('elements-title'), [
      text('element-a', { items: fill(fillsA) }), text('element-b', { items: fill(fillsB) }),
      text('element-combined', {
        low: joint.low.length ? text('element-low', { items: joint.low.join('、') }) : text('element-no-low'),
        high: joint.high.length ? text('element-high', { items: joint.high.join('、') }) : text('element-no-high')
      })
    ]);
  }
  function gods(ctx) {
    function background(day, chart) {
      return ['年柱', '月柱'].map(name => Eng.shiShen(day.gan, p(chart, name).gan)).join('／');
    }
    return paragraphSection('gods', text('gods-title'), [
      text('god-day', { a: ctx.godA, b: ctx.godB }),
      text('god-background', { a: background(ctx.dayA, ctx.chartB), b: background(ctx.dayB, ctx.chartA) }),
      text('god-hidden', { a: hiddenGod(ctx.dayA, ctx.dayB), b: hiddenGod(ctx.dayB, ctx.dayA) })
    ]);
  }
  function dayPalace(ctx) {
    const relations = [];
    for (const [chart, day, template] of [[ctx.chartB, ctx.dayA, 'palace-cross-item'], [ctx.chartA, ctx.dayB, 'palace-reverse-item']]) {
      for (const other of chart.pillars.filter(p => p.name !== '日柱')) {
        const relation = R.branchRelation(day.zhi, other.zhi);
        if (relation !== 'none') relations.push(text(template, { pillar: PILLARS[other.name], relation: relationLabel(relation) }));
      }
    }
    const title = ctx.relationType === 'general' || ctx.relationType === 'romantic' ? 'palace-title' : 'branch-title';
    return paragraphSection('day-palace', text(title), [
      D.sentences.branchNotes[ctx.r2].text,
      text('palace-hidden', { a: hiddenGod(ctx.dayA, ctx.dayB), b: hiddenGod(ctx.dayB, ctx.dayA) }),
      // Two examples keep the paragraph readable while the full cross table
      // remains available through crossPillars for review and fixtures.
      relations.length ? text('palace-cross', { items: relations.slice(0, 2).join('') }) : text('palace-no-cross')
    ]);
  }
  function cross(ctx) {
    const matches = crossPillars(ctx.chartA, ctx.chartB);
    const stems = matches.stems.slice(0, LIMITS.crossExamples).map(row => text('cross-stem-item', { a: PILLARS[row.a], b: PILLARS[row.b] })).join('');
    const branches = matches.branches.slice(0, LIMITS.crossExamples).map(row => text('cross-branch-item', { a: PILLARS[row.a], b: PILLARS[row.b], relation: relationLabel(row.relation) })).join('');
    return paragraphSection('cross-pillars', text('cross-title'), [
      stems ? text('cross-stems', { items: stems }) : text('cross-none-stems'),
      branches ? text('cross-branches', { items: branches }) : text('cross-none-branches'),
      text(ctx.missing ? 'missing' : 'cross-scope')
    ]);
  }
  function timing(ctx) {
    const smooth = ctx.months.filter(m => m.tone === '順').slice(0, LIMITS.timingMonths).map(m => m.label);
    const tense = ctx.months.filter(m => m.tone === '需多溝通').slice(0, LIMITS.timingMonths).map(m => m.label);
    return paragraphSection('timing', text('timing-title'), [
      text(smooth.length ? 'month-smooth' : 'month-no-smooth', { items: smooth.join('、') }),
      text(tense.length ? 'month-tense' : 'month-no-tense', { items: tense.join('、') }), text('month-scope')
    ]);
  }
  function build(context) {
    const ctx = Object.assign({ relationType: 'general', months: [] }, context);
    const sections = [strengths(ctx), communication(ctx), elements(ctx), gods(ctx), dayPalace(ctx), cross(ctx), timing(ctx)];
    return ORDER.map(id => sections.find(section => section.id === id));
  }
  return { ORDER, LIMITS, build, crossPillars };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = PairSections;
