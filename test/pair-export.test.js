const test = require('node:test');
const assert = require('node:assert/strict');
const PairExport = require('../js/pair-export.js');
const Forbidden = require('../js/forbidden.js');
const config = require('../js/iap-config.js');
const result = {
  nickname: '虛構暱稱', birthDate: '1988-03-04', birthTime: '23:30',
  lateZiLabel: config.lateZi.modes[0].label,
  preview: { level: '平順', reason: '容易保留各自節奏，可以先對過期待。', wuxingLine: '五行傾向互相支持。', friction: '時間安排容易有差異，可以先說清楚。', disclaimer: config.copy.previewDisclaimer },
  report: [{ id: 'combo', title: '你們的組合', body: '容易保留各自節奏，可以先說清楚。' }, { id: 'rules', title: '規則說明與免責', body: '可以先對過算法。' + config.copy.reportDisclaimer }],
  months: Array.from({ length: 12 }, (_, i) => ({ key: '2026-' + String(i + 1).padStart(2, '0'), label: '流月', startsOn: '節換月起', text: '流月簡表：平。', rhythm: '詳細節奏：可以先對過安排。', goodFor: ['適合一起整理待辦。'], watchOuts: ['本月留意：容易漏接訊息，可以先確認。'], opener: '我們可以先說說彼此的期待嗎？' }))
};
const lifetime = { plus: true, monthly: false, lifetime: true };
const monthly = { plus: true, monthly: true, lifetime: false };

test('預覽圖卡只取白名單內容，暱稱預設關且檔名固定', () => {
  const text = PairExport.previewLines(result).join('\n');
  for (const privateText of [result.nickname, result.birthDate, result.birthTime, '日柱', '訂閱', config.products.monthly.productId]) assert.equal(text.includes(privateText), false);
  assert.match(text, /我們/);
  const shared = PairExport.previewLines(result, { showNickname: true, nickname: '甲'.repeat(25) }).join('\n');
  assert.match(shared, new RegExp('甲'.repeat(20)));
  assert.equal(shared.includes('甲'.repeat(21)), false);
  for (const kind of ['preview', 'png', 'pdf']) assert.match(PairExport.filename(kind), /^ziweibazi-pair-(?:preview|report)\.(?:png|pdf)$/);
  assert.throws(() => PairExport.filename('../nickname'));
  assert.deepEqual(Forbidden.scan(PairExport.previewLines(result)), []);
});

test('完整報告匯出依方案分層，完整免責一次且文字不含生辰與暱稱', () => {
  assert.deepEqual(PairExport.reportLines(result, { plus: false }), []);
  const basic = PairExport.reportLines(result, lifetime).join('\n');
  const full = PairExport.reportLines(result, monthly).join('\n');
  assert.match(basic, /流月簡表/);
  assert.equal(basic.includes('詳細節奏'), false);
  assert.equal(basic.includes('本月留意'), false);
  assert.match(full, /詳細節奏/);
  assert.match(full, /本月雙人流月卡/);
  assert.match(full, /本月留意/);
  for (const text of [basic, full]) {
    for (const privateText of [result.nickname, result.birthDate, result.birthTime]) assert.equal(text.includes(privateText), false);
    assert.equal(text.split(config.copy.reportDisclaimer).length - 1, 1);
    assert.deepEqual(Forbidden.scan([text]), []);
  }
});

test('換行、固定圖卡與報告分頁均有邊界且每頁有免責', () => {
  assert.deepEqual(PairExport.wrapText('甲乙丙丁\n戊', 2, s => s.length), ['甲乙', '丙丁', '戊']);
  const measure = (s, size) => Array.from(s).length * size;
  const card = PairExport.previewLayout(result, {}, measure);
  assert.equal(card.width, 1080); assert.equal(card.height, 1350);
  assert.equal(card.blocks.some(block => block.text === '我們'), true);
  assert.equal(card.blocks.every(block => block.x >= 0 && block.y < card.height), true);
  const pages = PairExport.reportLayout(result, monthly, measure);
  assert.equal(pages.length > 1, true);
  pages.forEach(page => {
    assert.equal(page.width, 1080); assert.equal(page.height, 1528);
    assert.match(page.footer, /僅供參考與聊天話題/);
    page.blocks.forEach(block => { assert.equal(block.y < page.height - 150, true); assert.equal(measure(block.text, block.size) <= page.width - 160, true); });
  });
});

function canvasFactory() {
  const context = { font: '', fillRect() {}, strokeRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {}, fillText() {}, drawImage() {}, measureText: s => ({ width: s.length * 30 }) };
  return { width: 0, height: 0, getContext: () => context };
}
test('canvas 使用固定預覽與可拼接的多頁報告，不需要網路資源', () => {
  const preview = PairExport.drawPreview(result, {}, canvasFactory);
  assert.equal(preview.width, 1080); assert.equal(preview.height, 1350);
  const pages = PairExport.drawReportPages(result, monthly, canvasFactory);
  const png = PairExport.joinPages(pages, canvasFactory);
  assert.equal(png.height, pages.length * 1528);
  assert.equal(png.width, 1080);
});

test('多頁 PDF 物件、stream 長度與 xref 位移正確', () => {
  const jpeg = Uint8Array.from([0xff, 0xd8, 0, 128, 255, 0xff, 0xd9]);
  const bytes = PairExport.buildJpegPdfPages(Array.from({ length: 3 }, () => ({ jpegBytes: jpeg, width: 1080, height: 1528 })));
  const pdf = Buffer.from(bytes).toString('latin1');
  assert.match(pdf, /^%PDF-1\.4/); assert.match(pdf, /\/Count 3/);
  assert.equal((pdf.match(/\/Type \/Page\b/g) || []).length, 3);
  const start = Number(pdf.match(/startxref\n(\d+)/)[1]);
  assert.equal(pdf.slice(start, start + 5), 'xref\n');
  const records = pdf.slice(start).split('\n');
  assert.equal(records[1], '0 12');
  for (let id = 1; id < 12; id++) {
    const offset = Number(records[id + 2].slice(0, 10));
    assert.equal(pdf.slice(offset, offset + String(id).length + 6), id + ' 0 obj');
  }
  assert.throws(() => PairExport.buildJpegPdfPages([]));
  assert.match(Buffer.from(PairExport.buildJpegPdf(jpeg, 1, 1)).toString('latin1'), /\/Count 1/);
});
