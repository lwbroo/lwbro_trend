/*
 * pair-export.js — 預覽／報告的文字行，以及把 JPEG 包進單頁 PDF。
 * 分享與匯出都不放原始生辰。
 */
const PairExport = (() => {
  'use strict';

  function previewLines(result) {
    const p = result && result.preview;
    if (!p) return [];
    return [
      '紫微八字 · 合盤預覽',
      '整體：' + p.level,
      p.reason,
      p.wuxingLine,
      p.dayBranchLine,
      p.friction,
      p.missingTimeNote,
      p.sameChartNote,
      p.disclaimer
    ].filter(Boolean);
  }

  function reportLines(result) {
    if (!result) return [];
    const lines = ['紫微八字 · 合盤報告', result.lateZiLabel || ''];
    (result.report || []).forEach(mod => {
      lines.push(mod.title);
      lines.push(mod.body);
    });
    lines.push('未來 12 個月');
    (result.months || []).forEach(m => lines.push(m.text));
    if (result.digest) {
      lines.push('本月流月');
      lines.push(result.digest.text);
    }
    return lines.filter(Boolean);
  }

  function enc(s) { return new TextEncoder().encode(s); }

  function buildJpegPdf(jpegBytes, widthPx, heightPx) {
    const jpeg = jpegBytes instanceof Uint8Array ? jpegBytes : new Uint8Array(jpegBytes);
    const w = Math.max(1, widthPx | 0);
    const h = Math.max(1, heightPx | 0);
    const content = 'q ' + w + ' 0 0 ' + h + ' 0 0 cm /Im0 Do Q';
    const objects = [
      enc('<< /Type /Catalog /Pages 2 0 R >>'),
      enc('<< /Type /Pages /Kids [3 0 R] /Count 1 >>'),
      enc('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + w + ' ' + h + '] /Contents 5 0 R /Resources << /XObject << /Im0 4 0 R >> >> >>'),
      null,
      enc('<< /Length ' + enc(content).length + ' >>\nstream\n' + content + '\nendstream')
    ];
    const imgHead = enc('<< /Type /XObject /Subtype /Image /Width ' + w + ' /Height ' + h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpeg.length + ' >>\nstream\n');
    const imgTail = enc('\nendstream');
    const parts = [];
    let len = 0;
    const offsets = [0, 0, 0, 0, 0, 0];
    function push(bytes) { parts.push(bytes); len += bytes.length; }
    function pushStr(s) { push(enc(s)); }
    pushStr('%PDF-1.4\n');
    function obj(n, bytes) {
      offsets[n] = len;
      pushStr(n + ' 0 obj\n');
      push(bytes);
      pushStr('\nendobj\n');
    }
    obj(1, objects[0]);
    obj(2, objects[1]);
    obj(3, objects[2]);
    offsets[4] = len;
    pushStr('4 0 obj\n');
    push(imgHead);
    push(jpeg);
    push(imgTail);
    pushStr('\nendobj\n');
    obj(5, objects[4]);
    const startXref = len;
    pushStr('xref\n0 6\n');
    pushStr('0000000000 65535 f \n');
    for (let i = 1; i <= 5; i++) pushStr(String(offsets[i]).padStart(10, '0') + ' 00000 n \n');
    pushStr('trailer << /Size 6 /Root 1 0 R >>\nstartxref\n' + startXref + '\n%%EOF');
    const out = new Uint8Array(len);
    let o = 0;
    parts.forEach(p => { out.set(p, o); o += p.length; });
    return out;
  }

  return { previewLines, reportLines, buildJpegPdf };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = PairExport;
