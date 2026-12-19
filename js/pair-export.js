/* 合盤圖卡與報告：系統字型、本機 canvas、多頁 JPEG PDF。 */
const PairExport = (() => {
  'use strict';
  const FONT = 'sans-serif, "PingFang TC", "Microsoft JhengHei"';
  const CARD = { width: 1080, height: 1350 };
  const PAGE = { width: 1080, height: 1528, margin: 80, lineHeight: 48 };
  const FILES = { preview: 'ziweibazi-pair-preview.png', png: 'ziweibazi-pair-report.png', pdf: 'ziweibazi-pair-report.pdf' };
  function config() { return typeof IapConfig !== 'undefined' ? IapConfig : require('./iap-config.js'); }
  function can(access, feature) {
    const a = access || { plus: true, lifetime: true };
    const features = config().planFeatures || { report: ['monthly', 'lifetime'], monthsSummary: ['monthly', 'lifetime'], monthsDetail: ['monthly'], monthCard: ['monthly'] };
    return !!(a.plus && (features[feature] || []).some(plan => a[plan]));
  }
  function filename(kind) {
    if (!Object.prototype.hasOwnProperty.call(FILES, kind)) throw new Error('Unknown export format');
    return FILES[kind];
  }
  function previewLines(result, options) {
    const p = result && result.preview;
    if (!p) return [];
    const opt = options || {};
    return [
      '紫微八字 · 合盤預覽',
      opt.showNickname ? (String(opt.nickname || '').slice(0, 20) || '我們') : '我們',
      opt.relationLabel || '',
      p.level, p.reason, p.wuxingLine, p.friction,
      config().copy.previewDisclaimer
    ].filter(Boolean);
  }
  function reportSections(result, access) {
    if (!result || !can(access, 'report')) return [];
    const copy = config().copy;
    const sections = [{ title: '紫微八字 · 合盤報告', lines: [copy.reportDisclaimer, result.lateZiLabel || ''] }];
    (result.report || []).forEach(mod => {
      // 完整免責置於檔案開頭一次；每頁另有簡短免責。
      const body = String(mod.id === 'questions' && mod.bullets ? mod.bullets.join('\n\n') : (mod.body || '')).split(copy.reportDisclaimer).join('');
      sections.push({ title: mod.title, lines: [body].filter(Boolean) });
    });
    if (can(access, 'monthsSummary')) {
      sections.push({ title: '未來 12 個月簡表', lines: (result.months || []).flatMap(m => {
        const base = [m.text, m.startsOn || ''];
        if (can(access, 'monthsDetail')) base.push(m.rhythm, ...(m.goodFor || []), ...(m.watchOuts || []), m.opener);
        return base.filter(Boolean);
      }) });
    }
    if (can(access, 'monthCard') && result.months && result.months[0]) {
      const m = result.months[0];
      sections.push({ title: '本月雙人流月卡', lines: [m.label, m.startsOn, m.rhythm, ...(m.goodFor || []), '本月留意', ...(m.watchOuts || []), m.opener].filter(Boolean) });
    }
    return sections;
  }
  function reportLines(result, access) {
    return reportSections(result, access).flatMap(section => [section.title, ...section.lines]);
  }
  // measure 可用 canvas.measureText 或測試中的固定字寬，逐字換行也適用繁中。
  function wrapText(text, maxWidth, measure) {
    const lines = [];
    String(text == null ? '' : text).split('\n').forEach(paragraph => {
      let line = '';
      Array.from(paragraph).forEach(ch => {
        if (line && measure(line + ch) > maxWidth) { lines.push(line); line = ch; }
        else line += ch;
      });
      if (line) lines.push(line);
    });
    return lines;
  }
  function previewLayout(result, options, measure) {
    const p = result.preview;
    const opt = options || {};
    const widthOf = measure || (s => Array.from(s).length * 34);
    const blocks = [];
    function add(text, y, size, maxWidth) {
      let nextY = y;
      wrapText(text, maxWidth || 888, s => widthOf(s, size)).forEach(line => {
        blocks.push({ text: line, x: 96, y: nextY, size }); nextY += size * 1.55;
      });
      return nextY;
    }
    add('紫微八字 · 合盤預覽', 120, 30);
    add(opt.showNickname ? (String(opt.nickname || '').slice(0, 20) || '我們') : '我們', 230, 40);
    if (opt.relationLabel) add(opt.relationLabel, 300, 28);
    add(p.level, 450, 88);
    let y = add(p.reason, 590, 34) + 32;
    y = add(p.wuxingLine, y, 32) + 32;
    add(p.friction, y, 32);
    add(config().copy.previewDisclaimer, 1220, 26);
    return { ...CARD, blocks };
  }
  function reportLayout(result, access, measure) {
    const widthOf = measure || (s => Array.from(s).length * 32);
    const pages = [];
    let blocks = [], y = 122;
    function finish() {
      if (!blocks.length) return;
      pages.push({ ...PAGE, blocks }); blocks = []; y = 122;
    }
    function add(text, size) {
      const lines = wrapText(text, PAGE.width - PAGE.margin * 2, s => widthOf(s, size));
      lines.forEach(line => {
        if (y > PAGE.height - 180) finish();
        blocks.push({ text: line, x: PAGE.margin, y, size }); y += PAGE.lineHeight;
      });
    }
    reportSections(result, access).forEach(section => {
      // 章節標題後保留至少一行，避免單獨落在頁底。
      if (y > PAGE.height - 260) finish();
      if (blocks.length) y += 22;
      add(section.title, 38);
      section.lines.forEach(line => add(line, 32));
      y += 18;
    });
    finish();
    return pages.map((page, i) => ({ ...page, footer: config().copy.previewDisclaimer + ' · ' + (i + 1) + ' / ' + pages.length }));
  }
  function createCanvas(factory) { return factory ? factory() : document.createElement('canvas'); }
  function paint(layout, factory, preview) {
    const canvas = createCanvas(factory);
    canvas.width = layout.width; canvas.height = layout.height;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#f9f9f7'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#0b0b0b'; ctx.lineWidth = 2;
    if (preview) {
      ctx.strokeRect(48, 48, canvas.width - 96, canvas.height - 96);
      ctx.beginPath(); ctx.moveTo(96, 350); ctx.lineTo(984, 350); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(96, 1140); ctx.lineTo(984, 1140); ctx.stroke();
    }
    ctx.fillStyle = '#0b0b0b';
    layout.blocks.forEach(block => { ctx.font = block.size + 'px ' + FONT; ctx.fillText(block.text, block.x, block.y); });
    if (layout.footer) { ctx.font = '24px ' + FONT; ctx.fillText(layout.footer, PAGE.margin, layout.height - 70); }
    return canvas;
  }
  function canvasMeasure(factory) {
    const ctx = createCanvas(factory).getContext('2d');
    return (s, size) => { ctx.font = size + 'px ' + FONT; return ctx.measureText(s).width; };
  }
  function drawPreview(result, options, factory) { return paint(previewLayout(result, options, canvasMeasure(factory)), factory, true); }
  function drawReportPages(result, access, factory) { return reportLayout(result, access, canvasMeasure(factory)).map(layout => paint(layout, factory)); }
  function joinPages(pages, factory) {
    if (!pages.length) throw new Error('No report pages');
    const canvas = createCanvas(factory);
    canvas.width = pages[0].width; canvas.height = pages.reduce((sum, p) => sum + p.height, 0);
    const ctx = canvas.getContext('2d'); let y = 0;
    pages.forEach(page => { ctx.drawImage(page, 0, y); y += page.height; });
    return canvas;
  }
  function enc(s) { return new TextEncoder().encode(s); }
  function concat(parts) {
    const out = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0));
    let offset = 0; parts.forEach(p => { out.set(p, offset); offset += p.length; }); return out;
  }
  function buildJpegPdfPages(pages) {
    if (!Array.isArray(pages) || !pages.length) throw new Error('No PDF pages');
    const objects = [enc('<< /Type /Catalog /Pages 2 0 R >>'), enc('<< /Type /Pages /Kids [' + pages.map((_, i) => (3 + i * 3) + ' 0 R').join(' ') + '] /Count ' + pages.length + ' >>')];
    pages.forEach((page, i) => {
      const jpeg = page.jpegBytes instanceof Uint8Array ? page.jpegBytes : new Uint8Array(page.jpegBytes);
      const width = Math.max(1, page.width | 0), height = Math.max(1, page.height | 0);
      const n = 3 + i * 3;
      const content = 'q 595 0 0 842 0 0 cm /Im0 Do Q';
      objects.push(enc('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents ' + (n + 2) + ' 0 R /Resources << /XObject << /Im0 ' + (n + 1) + ' 0 R >> >> >>'));
      objects.push(concat([enc('<< /Type /XObject /Subtype /Image /Width ' + width + ' /Height ' + height + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpeg.length + ' >>\nstream\n'), jpeg, enc('\nendstream')]));
      objects.push(enc('<< /Length ' + enc(content).length + ' >>\nstream\n' + content + '\nendstream'));
    });
    const parts = [enc('%PDF-1.4\n')], offsets = [0]; let length = parts[0].length;
    function push(bytes) { parts.push(bytes); length += bytes.length; }
    objects.forEach((body, i) => { offsets.push(length); push(enc((i + 1) + ' 0 obj\n')); push(body); push(enc('\nendobj\n')); });
    const xref = length, size = objects.length + 1;
    push(enc('xref\n0 ' + size + '\n0000000000 65535 f \n' + offsets.slice(1).map(offset => String(offset).padStart(10, '0') + ' 00000 n \n').join('') + 'trailer << /Size ' + size + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF'));
    return concat(parts);
  }
  function buildJpegPdf(jpegBytes, width, height) { return buildJpegPdfPages([{ jpegBytes, width, height }]); }
  return { CARD, PAGE, FILES, filename, previewLines, reportLines, reportSections, wrapText, previewLayout, reportLayout, drawPreview, drawReportPages, joinPages, buildJpegPdfPages, buildJpegPdf };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = PairExport;
