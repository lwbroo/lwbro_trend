/*
 * pair-copy.js — 合盤對外句子。禁用詞掃描會把 allStrings() 全部跑過。
 */
const PairCopy = (() => {
  'use strict';

  const R1_LABEL = {
    same: '同五行',
    a_sheng_b: '你生對方',
    b_sheng_a: '對方生你',
    a_ke_b: '你牽制對方',
    b_ke_a: '對方牽制你'
  };
  const R2_LABEL = {
    liuhe: '六合',
    duili: '對立',
    sanhe: '三合',
    xing: '刑',
    hai: '害',
    none: '無特別關係'
  };
  const R4_LABEL = {
    liuhe: '六合',
    duili: '對立',
    sanhe: '三合',
    none: '無特別關係'
  };
  const GOD_TEXT = {
    比肩: '步調接近，容易一起做事，也容易各做各的。',
    劫財: '相處熱絡，時間與物品怎麼分配要先說清楚。',
    食神: '相處輕鬆，適合一起把想法做出來。',
    傷官: '想法很多，話說出口之前先停一下，比較不會擦到。',
    正財: '會在意生活怎麼安排，日常分工說明白就比較順。',
    偏財: '在意彈性，臨時的花費先講好誰負責。',
    正官: '在意責任與分際，規則說清楚會比較順。',
    七殺: '節奏快、要求高，壓力上來時先暫停再談。',
    正印: '容易互相照應，也要留一點各自的空間。',
    偏印: '想法獨特，需要多確認對方到底在意什麼。'
  };
  const TONE_ADVICE = {
    順: '適合把之前說好的小事做完，順手互相報備進度。',
    平: '沒有特別要緊張的傳統分類，維持原本的聯繫方式即可。',
    需多溝通: '容易各想各的，決定事先用一句話對過再做。'
  };
  const FRICTION = {
    duili: '最容易卡關的地方：日支呈對立，節奏一快就容易互相拉扯。',
    xing: '最容易卡關的地方：日支有刑的傳統分類，小事容易卡住。',
    hai: '最容易卡關的地方：日支有害的傳統分類，好意也可能被聽岔。',
    七殺: '最容易卡關的地方：要求一高，就先暫停再談。',
    傷官: '最容易卡關的地方：話太直的時候，先停一下。',
    劫財: '最容易卡關的地方：東西與時間怎麼分，要先說清楚。',
    default: '最容易卡關的地方：步調不同時，先對一下期待再往下做。'
  };
  const QUESTIONS = [
    '最近一次你覺得被聽懂，是什麼時候？',
    '如果這週只調整一件小事，你希望是哪一件？',
    '對方做了什麼會讓你比較安心？'
  ];
  const SAME_CHART = '兩人的生辰相同。傳統規則會看成同一組盤，實際相處仍看各自的選擇與環境。';
  const MISSING_TIME = '缺時柱，部分分析省略';
  const LET_STEP = '各自先讓一步：先問對方在意的是事情本身，還是被理解。';

  function configCopy() {
    if (typeof IapConfig !== 'undefined') return IapConfig.copy;
    return require('./iap-config.js').copy;
  }

  function disclaimer() { return configCopy().reportDisclaimer; }
  function previewDisclaimer() { return configCopy().previewDisclaimer; }

  function r1Line(code) {
    return '五行關係：' + R1_LABEL[code] + '（以你為甲、對方為乙）。';
  }

  function friction(r2, god) {
    if (FRICTION[r2]) return FRICTION[r2];
    if (god && FRICTION[god]) return FRICTION[god];
    return FRICTION.default;
  }

  function godSentence(name) {
    return '傳統十神是「' + name + '」：' + (GOD_TEXT[name] || '');
  }

  function monthLine(label, tone) {
    return label + '：' + tone + '。' + (TONE_ADVICE[tone] || '');
  }

  function digestLine(label, tone) {
    return '本月流月（' + label + '）會隨月份更換。這個月的分類是「' + tone + '」。' + (TONE_ADVICE[tone] || '') + '下個月起，這一段會改用新的月柱重算。';
  }

  function elementLine(lowA, highA, complement) {
    const bits = [];
    if (lowA.length) bits.push('你這邊' + lowA.join('、') + '偏少');
    if (highA.length) bits.push(highA.join('、') + '相對偏旺');
    if (complement.length) bits.push('對方在' + complement.join('、') + '上可以補你偏少的部分');
    if (!bits.length) return '兩邊五行沒有特別一邊倒，日常按實際情況配合即可。';
    return bits.join('，') + '。這是傳統分類的對照，不是身體或金錢上的判斷。';
  }

  function togetherLine(r1, r3, r4) {
    const bits = [];
    if (r1 === 'same' || r1 === 'a_sheng_b' || r1 === 'b_sheng_a') bits.push(R1_LABEL[r1]);
    if (r3 === 'he') bits.push('日干相合');
    if (r4 === 'liuhe' || r4 === 'sanhe') bits.push('年支' + R4_LABEL[r4]);
    if (!bits.length) return '傳統表上沒有對到明顯的相合。這不代表不能相處，只是沒有被分到相合一類。';
    return '合得上的地方：' + bits.join('、') + '。';
  }

  function talkLine(godA) {
    return '溝通：你看對方時，' + godSentence(godA);
  }
  function moneyLine(godA, godB) {
    if (godA === '正財' || godA === '偏財' || godB === '正財' || godB === '偏財') {
      return '生活資源：花費與分工會被注意到，適合先說好各自負責的部分。';
    }
    return '生活資源：這組十神沒有把花費標成主題，日常仍適合各自說清楚。';
  }
  function homeLine(godA, godB) {
    const family = ['正印', '偏印', '正官', '七殺'];
    if (family.includes(godA) || family.includes(godB)) {
      return '家庭與責任：照顧和分際會被注意到，大事適合一起決定，也留一點各自的空間。';
    }
    return '家庭與責任：沒有被標成主要主題，大事仍適合一起決定。';
  }

  function rulesLine(lateZiLabel) {
    return '八字日柱的晚子時目前採用「' + lateZiLabel + '」。年柱以立春換年，月柱以節氣換月。不同流派的分類不盡相同。本版整理八字關係，不含紫微跨盤。';
  }

  function allStrings() {
    const out = [disclaimer(), previewDisclaimer(), SAME_CHART, MISSING_TIME, LET_STEP];
    Object.keys(R1_LABEL).forEach(k => out.push(r1Line(k)));
    Object.keys(R2_LABEL).forEach(k => out.push('日支關係：' + R2_LABEL[k] + '。'));
    Object.keys(GOD_TEXT).forEach(k => out.push(godSentence(k)));
    Object.keys(FRICTION).forEach(k => out.push(FRICTION[k]));
    Object.keys(TONE_ADVICE).forEach(k => {
      out.push(monthLine('2026年1月', k));
      out.push(digestLine('2026年1月', k));
    });
    QUESTIONS.forEach(q => out.push(q));
    out.push(elementLine(['火'], ['土'], ['火']));
    out.push(elementLine([], [], []));
    out.push(togetherLine('same', 'he', 'sanhe'));
    out.push(togetherLine('a_ke_b', 'none', 'none'));
    out.push(talkLine('食神'));
    out.push(moneyLine('正財', '比肩'));
    out.push(moneyLine('比肩', '食神'));
    out.push(homeLine('正印', '比肩'));
    out.push(homeLine('比肩', '食神'));
    out.push(rulesLine('23:00–23:59 的日柱算當天（預設，與目前排盤相同）'));
    const rules = typeof PairRules !== 'undefined' ? PairRules : require('./pair-rules.js');
    rules.GRADE_RULES.forEach(r => out.push(r.reason));
    return out;
  }

  return {
    R1_LABEL, R2_LABEL, R4_LABEL, GOD_TEXT, TONE_ADVICE, FRICTION, QUESTIONS,
    SAME_CHART, MISSING_TIME, LET_STEP,
    disclaimer, previewDisclaimer, r1Line, friction, godSentence, monthLine, digestLine,
    elementLine, togetherLine, talkLine, moneyLine, homeLine, rulesLine, allStrings
  };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = PairCopy;
