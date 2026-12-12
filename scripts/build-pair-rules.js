'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
function validate(data) {
  if (!data.meta || data.meta.schemaVersion !== 1 || !data.meta.rulesVersion || !['unreviewed','in_review','reviewed'].includes(data.meta.reviewStatus) || !data.tables || !data.sentences || !Array.isArray(data.monthRules) || !Array.isArray(data.gradeRules)) throw Error('必要欄位或版本錯誤');
  const ids = new Set();
  const known = ['r1','r2','r3','r4','godAny','godBoth','branchAny','branchBoth','tone','type','god','relation'];
  function visit(v) {
    if (!v || typeof v !== 'object') return;
    if ('id' in v) {
      if (!v.id || ids.has(v.id)) throw Error('id 重複或空白：' + v.id);
      ids.add(v.id);
      if (typeof v.reviewed !== 'boolean' || typeof v.note !== 'string' || !v.when || Object.keys(v.when).some(k => !known.includes(k))) throw Error('規則欄位錯誤：' + v.id);
      if ('level' in v && !data.tables.levels.includes(v.level)) throw Error('等級錯誤');
    }
    Object.values(v).forEach(visit);
  }
  [data.gradeRules,data.monthRules,data.sentences].forEach(visit);
  if (data.tables.levels.length !== 5) throw Error('必須五級');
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
