'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
function validate(data) {
  const object = value => !!value && typeof value === 'object' && !Array.isArray(value);
  const text = value => typeof value === 'string' && value.trim().length > 0;
  function need(ok, message) { if (!ok) throw Error(message); }
  need(object(data) && object(data.meta) && object(data.tables) && object(data.sentences), '必要欄位錯誤');
  const meta = data.meta;
  need(meta.schemaVersion === 1 && text(meta.rulesVersion) && text(meta.school), '版本或流派欄位錯誤');
  need(['unreviewed', 'in_review', 'reviewed'].includes(meta.reviewStatus), '審稿狀態錯誤');
  need(object(meta.reviewer) && ['name','contact','reviewedAt','notes'].every(k => typeof meta.reviewer[k] === 'string'), '審稿者欄位錯誤');
  need(Array.isArray(meta.changelog) && meta.changelog.length > 0 && meta.changelog.every(row => object(row) && ['version','date','by','note'].every(k => text(row[k]))), '變更記錄錯誤');
  const branches = Array.from('子丑寅卯辰巳午未申酉戌亥');
  const stems = Array.from('甲乙丙丁戊己庚辛壬癸');
  const elements = Array.from('木火土金水');
  const gods = ['比肩','劫財','食神','傷官','正財','偏財','正官','七殺','正印','偏印'];
  const types = ['general','romantic','friend','family','work'];
  const levels = ['很貼近','頗契合','平順','需磨合','差異較大'];
  const relations = ['liuhe','duili','sanhe','xing','hai','none'];
  const tones = ['順','平','需多溝通'];
  const allowed = {
    r1: ['same','a_sheng_b','b_sheng_a','a_ke_b','b_ke_a','none'],
    r2: relations, r3: ['he','none'], r4: ['liuhe','duili','sanhe','none'],
    godAny: gods, godBoth: gods, branchAny: relations, branchBoth: relations,
    tone: tones, type: types, god: gods, relation: relations
  };
  const t = data.tables;
  need(Array.isArray(t.levels) && JSON.stringify(t.levels) === JSON.stringify(levels), '必須使用固定五級順序');
  function table(key, width, values) {
    need(Array.isArray(t[key]) && t[key].length > 0 && t[key].every(row => Array.isArray(row) && row.length === width && row.every(v => values.includes(v))), '分類表錯誤：' + key);
  }
  ['liuHe','liuChong','xingPair','liuHai'].forEach(k => table(k, 2, branches));
  ['sanHe','xingGroups'].forEach(k => table(k, 3, branches));
  table('ganHe', 2, stems);
  need(Array.isArray(t.ziXing) && t.ziXing.every(v => branches.includes(v)), '自刑表錯誤');
  need(Array.isArray(t.hiddenWeights) && t.hiddenWeights.length === 3 && t.hiddenWeights.every(v => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1), '藏干權重錯誤');
  ['sheng','ke'].forEach(k => need(object(t[k]) && elements.every(e => elements.includes(t[k][e])), '五行表錯誤：' + k));
  need(object(t.monthTone) && ['tense','smooth'].every(k => Array.isArray(t.monthTone[k]) && t.monthTone[k].every(v => gods.includes(v))), '流月十神分類錯誤');
  const ids = new Set();
  function entry(row, field, keys) {
    need(object(row) && text(row.id) && /^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(row.id), '規則 id 缺漏或格式錯誤');
    need(!ids.has(row.id), 'id 重複：' + row.id); ids.add(row.id);
    need(text(row[field]) && typeof row.reviewed === 'boolean' && typeof row.note === 'string', '規則文字或審稿欄位錯誤：' + row.id);
    need(object(row.when), 'when 必須是物件：' + row.id);
    for (const [key, values] of Object.entries(row.when)) {
      need(keys.includes(key) && Array.isArray(values) && values.length > 0 && values.every(v => allowed[key].includes(v)), 'when 條件或代碼錯誤：' + row.id);
    }
  }
  need(Array.isArray(data.gradeRules) && data.gradeRules.length > 0, '等級規則缺漏');
  data.gradeRules.forEach(row => {
    entry(row, 'reason', ['r1','r2','r3','r4']);
    need(levels.includes(row.level), '等級錯誤：' + row.id);
  });
  need(Array.isArray(data.monthRules) && data.monthRules.length > 0, '流月規則缺漏');
  data.monthRules.forEach(row => {
    entry(row, 'text', ['godAny','godBoth','branchAny','branchBoth']);
    need(['tone','watch'].includes(row.kind), '流月規則種類錯誤：' + row.id);
    if (row.kind === 'tone') need(tones.includes(row.tone), '流月傾向錯誤：' + row.id);
  });
  function sentence(value) {
    need(object(value) || Array.isArray(value), '句庫必須保留完整句子物件');
    if (Array.isArray(value)) {
      need(value.length > 0, '句庫陣列不可留空'); value.forEach(sentence); return;
    }
    if (['id','text','when','reviewed','note','types'].some(k => Object.prototype.hasOwnProperty.call(value, k))) {
      entry(value, 'text', Object.keys(allowed));
      need(value.types === '*' || (Array.isArray(value.types) && value.types.length > 0 && value.types.every(v => types.includes(v))), '關係類型錯誤：' + value.id);
      return;
    }
    const children = Object.values(value);
    need(children.length > 0, '句庫群組不可留空'); children.forEach(sentence);
  }
  sentence(data.sentences);
  return data;
}
function generate(data) {
  validate(data);
  return '/* 由 npm run build:rules 產生，請改 data/pair-rules.json。 */\nconst PairRulesData = (() => {\n  \'use strict\';\n  return ' + JSON.stringify(data, null, 2) + ';\n})();\nif (typeof module !== \'undefined\' && module.exports) module.exports = PairRulesData;\n';
}
if (require.main === module) {
  try {
    const data = validate(JSON.parse(fs.readFileSync(path.join(root,'data/pair-rules.json'),'utf8')));
    if (process.argv.includes('--check-reviewed')) {
      if (data.meta.reviewStatus !== 'reviewed') {
        console.warn('警告：規則表尚未經人工審稿。');
        if (process.argv.includes('--release')) process.exitCode = 1;
      }
    } else fs.writeFileSync(path.join(root,'js/pair-rules-data.js'),generate(data));
  } catch (e) { console.error(e.message); process.exitCode = 1; }
}
module.exports = { validate, generate };
