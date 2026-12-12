const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
test('T9 跨盤設計僅文件，列出已查欄位、隱私與待決商品分層，八字範圍說明保留', () => {
  const doc = fs.readFileSync(path.join(__dirname, '../docs/pair-1.2-ziwei-overlay.md'), 'utf8');
  assert.ok(doc.trimEnd().split('\n').length <= 80);
  for (const term of ['不在本輪範圍', 'palaces', 'majorStars', 'mutagen', 'reviewed:false', 'Store.exportJSON', 'GitHub Gist', 'Q8']) assert.ok(doc.includes(term), term);
  const copy = require('../js/pair-copy.js');
  assert.match(copy.rulesLine('當天'), /本版整理八字關係，不含紫微跨盤/);
});
