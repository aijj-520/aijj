// AIJJ shared print helpers: Helvetica metrics, SVG preview and vector PDF
// output from a list of drawing primitives. Runs in the browser only.
// Primitives (coordinates in PDF points, origin top-left):
//   { k:'l', x1,y1,x2,y2, w, col|rgb, dash }   line
//   { k:'r', x,y,w,h, fill:rgb, stroke:rgb, lw } rectangle
//   { k:'p', pts:[[x,y]...], fill:rgb }          filled polygon
//   { k:'t', x,y, s, size, a:'l'|'c'|'r', bold, italic, col|rgb } text (y = baseline)
(function () {
  'use strict';
  var HW = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,
    556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,
    667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,
    278,278,278,469,556,333,
    556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,
    334,260,334,584];
  var MINUS = '–';

  function textW(str, size, bold) {
    var s = 0;
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      s += (c >= 32 && c <= 126) ? HW[c - 32] : 556;
    }
    return s * size / 1000 * (bold ? 1.06 : 1);
  }
  function rgbOf(p) {
    if (p.rgb) return p.rgb;
    var g = p.col || 0; return [g, g, g];
  }
  function css(c) { return 'rgb(' + Math.round(c[0] * 255) + ',' + Math.round(c[1] * 255) + ',' + Math.round(c[2] * 255) + ')'; }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function n2(v) { return (Math.round(v * 100) / 100).toString(); }

  function toSVG(L, label) {
    var o = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + n2(L.W) + ' ' + n2(L.H) + '" role="img" aria-label="' + esc(label || 'Preview of the printable page') + '">',
      '<rect width="100%" height="100%" fill="#fff"/>'];
    L.prims.forEach(function (p) {
      if (p.k === 'l') o.push('<line x1="' + n2(p.x1) + '" y1="' + n2(p.y1) + '" x2="' + n2(p.x2) + '" y2="' + n2(p.y2) + '" stroke="' + css(rgbOf(p)) + '" stroke-width="' + p.w + '"' + (p.dash ? ' stroke-dasharray="4 3"' : '') + '/>');
      else if (p.k === 'r') o.push('<rect x="' + n2(p.x) + '" y="' + n2(p.y) + '" width="' + n2(p.w) + '" height="' + n2(p.h) + '" fill="' + (p.fill ? css(p.fill) : 'none') + '"' + (p.stroke ? ' stroke="' + css(p.stroke) + '" stroke-width="' + (p.lw || 1) + '"' : '') + '/>');
      else if (p.k === 'p') o.push('<polygon points="' + p.pts.map(function (q) { return n2(q[0]) + ',' + n2(q[1]); }).join(' ') + '" fill="' + css(p.fill || [0, 0, 0]) + '"/>');
      else if (p.k === 't') {
        var anchor = p.a === 'c' ? 'middle' : p.a === 'r' ? 'end' : 'start';
        o.push('<text x="' + n2(p.x) + '" y="' + n2(p.y) + '" font-family="Helvetica, Arial, sans-serif" font-size="' + n2(p.size) + '"' + (p.bold ? ' font-weight="bold"' : '') + (p.italic ? ' font-style="italic"' : '') + ' fill="' + css(rgbOf(p)) + '" text-anchor="' + anchor + '">' + esc(p.s) + '</text>');
      }
    });
    o.push('</svg>');
    return o.join('');
  }

  function pdfStr(s) {
    var out = '';
    for (var i = 0; i < s.length; i++) {
      var ch = s[i], c = ch.charCodeAt(0);
      if (ch === MINUS) out += '\\226';
      else if (ch === '→') out += '->';
      else if (ch === '•') out += '\\225';
      else if (ch === '(' || ch === ')' || ch === '\\') out += '\\' + ch;
      else if (c >= 32 && c <= 126) out += ch;
      else if (c >= 160 && c <= 255) out += '\\' + c.toString(8);
      else out += '?';
    }
    return out;
  }
  function col3(c) { return n2(c[0]) + ' ' + n2(c[1]) + ' ' + n2(c[2]); }

  // pages: array of layouts { W, H, prims }
  function toPDF(pages, title) {
    var objs = [], kids = [];
    objs.push('<< /Type /Catalog /Pages 2 0 R >>');
    objs.push(null); // pages, filled below
    objs.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    objs.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    objs.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique /Encoding /WinAnsiEncoding >>');
    pages.forEach(function (L) {
      var H = L.H, s = [];
      L.prims.forEach(function (p) {
        if (p.k === 'l') {
          s.push(n2(p.w) + ' w ' + col3(rgbOf(p)) + ' RG ' + (p.dash ? '[4 3] 0 d ' : '[] 0 d ') + n2(p.x1) + ' ' + n2(H - p.y1) + ' m ' + n2(p.x2) + ' ' + n2(H - p.y2) + ' l S');
        } else if (p.k === 'r') {
          var r = n2(p.x) + ' ' + n2(H - p.y - p.h) + ' ' + n2(p.w) + ' ' + n2(p.h) + ' re ';
          if (p.fill) s.push(col3(p.fill) + ' rg ' + r + 'f');
          if (p.stroke) s.push(n2(p.lw || 1) + ' w [] 0 d ' + col3(p.stroke) + ' RG ' + r + 'S');
        } else if (p.k === 'p') {
          s.push(col3(p.fill || [0, 0, 0]) + ' rg ' + p.pts.map(function (q, i) { return n2(q[0]) + ' ' + n2(H - q[1]) + (i ? ' l' : ' m'); }).join(' ') + ' h f');
        } else if (p.k === 't') {
          var w = textW(p.s, p.size, p.bold);
          var x = p.a === 'c' ? p.x - w / 2 : p.a === 'r' ? p.x - w : p.x;
          s.push('BT /' + (p.bold ? 'F2' : p.italic ? 'F3' : 'F1') + ' ' + n2(p.size) + ' Tf ' + col3(rgbOf(p)) + ' rg ' + n2(x) + ' ' + n2(H - p.y) + ' Td (' + pdfStr(p.s) + ') Tj ET');
        }
      });
      var content = s.join('\n');
      var pageNo = objs.length + 1, contNo = objs.length + 2;
      objs.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + n2(L.W) + ' ' + n2(L.H) + '] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> >> /Contents ' + contNo + ' 0 R >>');
      objs.push('<< /Length ' + content.length + ' >>\nstream\n' + content + '\nendstream');
      kids.push(pageNo + ' 0 R');
    });
    objs[1] = '<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + kids.length + ' >>';
    objs.push('<< /Producer (aijj.net) /Title (' + pdfStr(title || 'Printable') + ') >>');
    var info = objs.length;
    var out = '%PDF-1.4\n%âãÏÓ\n', offs = [];
    objs.forEach(function (o, i) { offs.push(out.length); out += (i + 1) + ' 0 obj\n' + o + '\nendobj\n'; });
    var xref = out.length;
    out += 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n';
    offs.forEach(function (o) { out += ('0000000000' + o).slice(-10) + ' 00000 n \n'; });
    out += 'trailer\n<< /Size ' + (objs.length + 1) + ' /Root 1 0 R /Info ' + info + ' 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
    var bytes = new Uint8Array(out.length);
    for (var i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 255;
    return bytes;
  }

  function download(bytes, name, type) {
    var blob = new Blob([bytes], { type: type || 'application/pdf' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 30000);
  }

  var PAPER = { letter: [612, 792], a4: [595.28, 841.89] };
  function pageSize(paper, orient) {
    var P = PAPER[paper] || PAPER.letter;
    return orient === 'land' ? { W: P[1], H: P[0] } : { W: P[0], H: P[1] };
  }

  // Shared form helpers: read/write named controls, URL query state.
  function bindForm(app, defaults, onChange) {
    var form = app.querySelector('form');
    var keys = Object.keys(defaults);
    function set(c) {
      keys.forEach(function (k) {
        var els = form.querySelectorAll('[name="' + k + '"]');
        if (!els.length) return;
        if (els[0].type === 'radio') els.forEach(function (el) { el.checked = String(el.value) === String(c[k]); });
        else if (els[0].type === 'checkbox') els[0].checked = !!+c[k];
        else els[0].value = c[k];
      });
    }
    function get() {
      var c = {};
      keys.forEach(function (k) {
        var els = form.querySelectorAll('[name="' + k + '"]');
        if (!els.length) { c[k] = defaults[k]; return; }
        if (els[0].type === 'radio') { var on = form.querySelector('[name="' + k + '"]:checked'); c[k] = on ? on.value : defaults[k]; }
        else if (els[0].type === 'checkbox') c[k] = els[0].checked ? 1 : 0;
        else c[k] = els[0].value.trim();
      });
      return c;
    }
    function share() {
      var c = get(), p = [];
      keys.forEach(function (k) { if (String(c[k]) !== String(defaults[k])) p.push(k + '=' + encodeURIComponent(c[k])); });
      return location.origin + location.pathname + (p.length ? '?' + p.join('&') : '');
    }
    var c0 = {}, preset = {};
    try { preset = JSON.parse(app.getAttribute('data-preset') || '{}'); } catch (e) { preset = {}; }
    keys.forEach(function (k) { c0[k] = k in preset ? preset[k] : defaults[k]; });
    try {
      var sp = new URLSearchParams(location.search);
      keys.forEach(function (k) { if (sp.has(k)) c0[k] = sp.get(k); });
    } catch (e) { /* no query support */ }
    set(c0);
    var t = null;
    function sched() { clearTimeout(t); t = setTimeout(onChange, 120); }
    form.addEventListener('input', sched);
    form.addEventListener('change', sched);
    form.addEventListener('submit', function (e) { e.preventDefault(); });
    return { get: get, set: set, share: share, form: form };
  }

  function copyText(text, onDone) {
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(onDone, function () { window.prompt('Copy this:', text); });
    else window.prompt('Copy this:', text);
  }

  window.AIJJPrint = { textW: textW, toSVG: toSVG, toPDF: toPDF, download: download, pageSize: pageSize, bindForm: bindForm, copyText: copyText, MINUS: MINUS };
})();
