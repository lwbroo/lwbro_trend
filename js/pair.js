/*
 * pair.js — 雙人八字合盤。輸出只有類別與描述，不含分數、不含原始生辰。
 */
const Pair = (() => {
  'use strict';

  function lib(name, local) {
    if (typeof local !== 'undefined') return local;
    return require('./' + name + '.js');
  }
  function rules() { return lib('pair-rules', typeof PairRules !== 'undefined' ? PairRules : undefined); }
  function copy() { return lib('pair-copy', typeof PairCopy !== 'undefined' ? PairCopy : undefined); }
  function engine() {
    if (typeof Engine !== 'undefined') return Engine;
    return require('./engine.js');
  }
  function cfg() {
    if (typeof IapConfig !== 'undefined') return IapConfig;
    return require('./iap-config.js');
  }

  const CANG = {
    子: ['癸'], 丑: ['己', '癸', '辛'], 寅: ['甲', '丙', '戊'], 卯: ['乙'],
    辰: ['戊', '乙', '癸'], 巳: ['丙', '庚', '戊'], 午: ['丁', '己'], 未: ['己', '丁', '乙'],
    申: ['庚', '壬', '戊'], 酉: ['辛'], 戌: ['戊', '辛', '丁'], 亥: ['壬', '甲']
  };

  const REPORT_ORDER = ['combo','together','strengths','stuck','communication','aspects','elements','elements-bidirectional','gods','day-palace','cross-pillars','nayin','questions','timing','rules'];
  function pad(n) { return String(n).padStart(2, '0'); }
  function fmt(date) {
    return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
  }

  function validateBirth(profile, now) {
    const today = fmt(now || new Date());
    if (!profile || !profile.birthDate) return { ok: false, message: '請填寫出生日期' };
    if (!/^\d{4}-\d{2}-\d{2}$/.test(profile.birthDate)) return { ok: false, message: '日期無法使用' };
    const [y, m, d] = profile.birthDate.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) {
      return { ok: false, message: '日期無法使用' };
    }
    if (profile.birthDate < '1900-01-01' || profile.birthDate > '2100-12-31') {
      return { ok: false, message: '日期超出可計算範圍' };
    }
    if (profile.birthDate > today) return { ok: false, message: '不接受未來日期' };
    const unknown = !!profile.unknownTime;
    if (!unknown && !/^\d{2}:\d{2}$/.test(profile.birthTime || '')) {
      return { ok: false, message: '請填寫出生時間，或改選不知道時辰' };
    }
    if (profile.gender !== '男' && profile.gender !== '女') return { ok: false, message: '請選擇性別' };
    return { ok: true };
  }

  function natal(profile, lateZiMode) {
    return engine().baziNatal(profile, {
      lateZiMode,
      unknownTime: !!profile.unknownTime
    });
  }

  function pillar(natalChart, name) {
    return natalChart.pillars.find(p => p.name === name) || null;
  }

  function elementsOf(natalChart) {
    const R = rules();
    const totals = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
    natalChart.pillars.forEach(p => {
      totals[p.ganWuXing] += 1;
      (CANG[p.zhi] || []).forEach((g, i) => {
        const w = R.HIDDEN_WEIGHTS[i] || 0;
        const el = engine().GAN_WUXING[g];
        if (el) totals[el] += w;
      });
    });
    return totals;
  }

  function extremes(totals) {
    const els = ['木', '火', '土', '金', '水'];
    const avg = els.reduce((s, e) => s + totals[e], 0) / els.length;
    return {
      low: els.filter(e => totals[e] < avg * 0.55),
      high: els.filter(e => totals[e] > avg * 1.45)
    };
  }

  function complement(lowA, totalsA, totalsB) {
    return lowA.filter(e => totalsB[e] > totalsA[e] + 0.5);
  }

  function nayinElement(text) {
    const chars = Array.from(text || '');
    for (let i = chars.length - 1; i >= 0; i--) {
      if ('木火土金水'.includes(chars[i])) return chars[i];
    }
    return '';
  }

  function sameChart(a, b) {
    const names = ['年柱', '月柱', '日柱', '時柱'];
    for (const name of names) {
      const pa = pillar(a, name);
      const pb = pillar(b, name);
      if (!pa && !pb) continue;
      if (!pa || !pb) return false;
      if (pa.gan !== pb.gan || pa.zhi !== pb.zhi) return false;
    }
    return true;
  }

  function solarOf(date) {
    return Solar.fromYmdHms(date.getFullYear(),date.getMonth()+1,date.getDate(),date.getHours(),date.getMinutes(),date.getSeconds());
  }
  function buildMonths(dayA, dayB, now, branchA, branchB) {
    const C = copy(), R = rules(), Eng = engine();
    let lunar = solarOf(now || new Date()).getLunar();
    let start = lunar.getPrevJie().getSolar();
    const list = [];
    for (let i=0;i<12;i++) {
      // Midpoint inside the Jie interval avoids comparing only calendar dates.
      const gz = (i === 0 ? lunar : start.next(1).getLunar()).getMonthInGanZhiExact();
      const godA=Eng.shiShen(dayA,gz[0]), godB=Eng.shiShen(dayB,gz[0]);
      const relA=R.branchRelation(gz[1],branchA), relB=R.branchRelation(gz[1],branchB);
      const tone=R.monthTone(godA,godB,relA,relB), detail=C.monthDetail(tone);
      const key=start.getYear()+'-'+pad(start.getMonth());
      const label=start.getYear()+'年'+start.getMonth()+'月';
      list.push({key,label,startsOn:start.getMonth()+'/'+start.getDay()+' 起',monthPillar:gz,tone,
        text:C.monthLine(label,tone),rhythm:detail.rhythm,goodFor:[detail.goodFor],
        watchOuts:R.monthWatch(godA,godB,relA,relB),opener:detail.opener});
      start=start.next(1).getLunar().getNextJie().getSolar();
    }
    return list;
  }

  function analyze(personA, personB, options) {
    const now = (options && options.now) || new Date();
    const lateZiMode = (options && options.lateZiMode) || cfg().lateZi.defaultMode;
    const aCheck = validateBirth(personA, now);
    if (!aCheck.ok) return aCheck;
    const bCheck = validateBirth(personB, now);
    if (!bCheck.ok) return bCheck;

    const C = copy();
    const R = rules();
    const requestedType = options && options.relationType;
    const relationType = cfg().pair.relationTypes.some(t => t.id === requestedType) ? requestedType : 'general';
    const chartA = natal(personA, lateZiMode);
    const chartB = natal(personB, lateZiMode);
    const dayA = pillar(chartA, '日柱');
    const dayB = pillar(chartB, '日柱');
    const yearA = pillar(chartA, '年柱');
    const yearB = pillar(chartB, '年柱');
    const r1 = R.elementRelation(dayA.ganWuXing, dayB.ganWuXing);
    const r2 = R.branchRelation(dayA.zhi, dayB.zhi);
    const r3 = R.stemHe(dayA.gan, dayB.gan);
    const r4 = R.zodiacRelation(yearA.zhi, yearB.zhi);
    const grade = R.gradeFrom({ r1, r2, r3, r4 });
    const godA = engine().shiShen(dayA.gan, dayB.gan);
    const godB = engine().shiShen(dayB.gan, dayA.gan);
    const totA = elementsOf(chartA);
    const totB = elementsOf(chartB);
    const exA = extremes(totA);
    const fill = complement(exA.low, totA, totB);
    const missing = !!(chartA.timeUnknown || chartB.timeUnknown);
    const twin = sameChart(chartA, chartB);
    const lateZiLabel = (cfg().lateZi.modes.find(m => m.id === lateZiMode) || cfg().lateZi.modes[0]).label;
    const naA = nayinElement(yearA.naYin);
    const naB = nayinElement(yearB.naYin);
    const r7 = naA && naB ? R.elementRelation(naA, naB) : 'none';
    const r7Label = r7 === 'same' ? '同' : (r7 === 'a_sheng_b' || r7 === 'b_sheng_a' ? '相生' : (r7 === 'none' ? '無特別關係' : '互相牽制'));

    const preview = {
      level: grade.level,
      reason: grade.reason,
      wuxingLine: C.r1Line(r1),
      dayBranchLine: '日支關係：' + C.R2_LABEL[r2] + '。',
      friction: C.typed(relationType, 'friction', C.friction(r2, godA)),
      missingTimeNote: missing ? C.MISSING_TIME : '',
      sameChartNote: twin ? C.SAME_CHART : '',
      disclaimer: C.previewDisclaimer()
    };

    const report = [
      { id: 'combo', title: '你們的組合', body: C.r1Line(r1) },
      { id: 'together', title: '合在哪', body: C.typed(relationType, 'strength', C.togetherLine(r1, r3, r4)) },
      { id: 'stuck', title: '容易卡在哪', body: C.typed(relationType, 'friction', '日支關係：' + C.R2_LABEL[r2] + '。' + C.godSentence(godA) + C.godSentence(godB) + C.LET_STEP) },
      { id: 'aspects', title: '溝通、生活資源、家庭', body: C.talkLine(godA) + C.moneyLine(godA, godB) + C.typed(relationType, 'home', C.homeLine(godA, godB)) },
      { id: 'elements', title: '五行互補', body: (missing ? C.MISSING_TIME + '。' : '') + C.elementLine(exA.low, exA.high, fill) },
      { id: 'nayin', title: '年柱納音', body: '年柱納音的傳統分類：' + r7Label + '。' },
      { id: 'questions', title: '聊聊看', body: C.typed(relationType, 'questions', C.QUESTIONS).join('') },
      { id: 'rules', title: '規則說明與免責', body: C.rulesLine(lateZiLabel) + C.disclaimer() }
    ];

    const months = buildMonths(dayA.gan, dayB.gan, now, dayA.zhi, dayB.zhi);
    const Sections = typeof PairSections !== 'undefined' ? PairSections : require('./pair-sections.js');
    report.push(...Sections.build({chartA,chartB,dayA,dayB,godA,godB,r1,r2,r3,r4,missing,relationType,months,totA,totB}));
    const questions = report.find(s => s.id === 'questions');
    questions.bullets = C.typed(relationType,'questions',C.QUESTIONS).slice(0,2).concat(months[0].opener);
    report.sort((a,b) => REPORT_ORDER.indexOf(a.id)-REPORT_ORDER.indexOf(b.id));
    const digest = months[0]
      ? { label: months[0].label, tone: months[0].tone, text: C.digestLine(months[0].label, months[0].tone) }
      : null;

    return {
      ok: true,
      relationType,
      relationLabel: cfg().pair.relationTypes.find(t => t.id === relationType).label,
      lateZiMode,
      lateZiLabel,
      missingTime: missing,
      sameChart: twin,
      grade: { level: grade.level, reason: grade.reason },
      relations: {
        r1: { code: r1, label: C.R1_LABEL[r1] },
        r2: { code: r2, label: C.R2_LABEL[r2] },
        r3: { code: r3, label: r3 === 'he' ? '日干相合' : '無' },
        r4: { code: r4, label: C.R4_LABEL[r4] },
        r6: { aToB: godA, bToA: godB },
        r7: { code: r7, label: r7Label }
      },
      preview,
      report,
      months,
      digest
    };
  }

  return { REPORT_ORDER, validateBirth, analyze, natal, buildMonths };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Pair;
