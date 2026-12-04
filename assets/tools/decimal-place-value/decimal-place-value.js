// AIJJ decimal place value chart with regrouping. Steps through a count
// such as 0.7, 0.8, 0.9, 1.0 and shows every carry or borrow between
// columns. Exact integer arithmetic; runs in the browser only.
(function () {
  'use strict';
  var P = window.AIJJPrint;
  var DEFAULTS = { start: '0.7', step: '0.1', op: 'add', steps: 6, paper: 'letter', mode: 'filled', name: 0, title: '' };
  var INT_NAMES = ['ones', 'tens', 'hundreds', 'thousands', 'ten thousands'];
  var DEC_NAMES = ['tenths', 'hundredths', 'thousandths'];
  var SING = { ones: 'one', tens: 'ten', hundreds: 'hundred', thousands: 'thousand', 'ten thousands': 'ten thousand', tenths: 'tenth', hundredths: 'hundredth', thousandths: 'thousandth' };

  function decimalsOf(s) { s = String(s).trim(); var i = s.indexOf('.'); return i < 0 ? 0 : s.length - i - 1; }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  function compute(c) {
    var start = String(c.start).trim(), step = String(c.step).trim();
    if (!/^\d+(\.\d+)?$/.test(start)) return { error: 'Enter a starting number such as 0.7 or 2.95 (no negative numbers).' };
    if (!/^\d+(\.\d+)?$/.test(step) || +step === 0) return { error: 'Choose a step.' };
    var D = Math.max(decimalsOf(start), decimalsOf(step));
    if (D > 3) return { error: 'Use up to three decimal places (thousandths).' };
    var sc = Math.pow(10, D);
    var S = Math.round(+start * sc), T = Math.round(+step * sc);
    var n = Math.max(1, Math.min(20, Math.round(+c.steps) || 1));
    var sign = c.op === 'sub' ? -1 : 1;
    var vals = [];
    for (var k = 0; k <= n; k++) {
      var v = S + sign * k * T;
      if (v < 0) return { error: 'Counting down from ' + start + ' by ' + step + ' goes below zero after ' + (k - 1) + ' steps. Use fewer steps.' };
      vals.push(v);
    }
    var maxV = Math.max.apply(null, vals);
    var intDigits = Math.max(1, String(Math.floor(maxV / sc)).length);
    if (intDigits > 5) return { error: 'Keep the numbers below 100,000.' };
    var places = [];
    for (var i = intDigits - 1; i >= 0; i--) places.push(INT_NAMES[i]);
    for (var j = 0; j < D; j++) places.push(DEC_NAMES[j]);
    var width = places.length;
    function digits(v) {
      var s = String(v);
      while (s.length < width) s = '0' + s;
      return s.split('').map(Number);
    }
    var tDig = digits(T);
    var rows = vals.map(function (v, k) {
      var d = digits(v), show = d.map(function (x, idx) {
        // hide leading zeros above the ones place
        if (idx < intDigits - 1) { for (var q = 0; q <= idx; q++) if (d[q] !== 0) return String(x); return ''; }
        return String(x);
      });
      var text = (function () { var ip = Math.floor(v / sc), fp = v % sc; return D ? ip + '.' + String(fp + sc).slice(1) : String(ip); })();
      return { v: v, d: d, show: show, text: text, regroup: [], changed: [] };
    });
    // carries/borrows between consecutive rows, column by column
    for (var r = 1; r < rows.length; r++) {
      var a = rows[r - 1].d, b = rows[r].d, carry = 0, notes = [];
      for (var p = width - 1; p >= 0; p--) {
        if (sign > 0) {
          var sum = a[p] + tDig[p] + carry;
          carry = sum >= 10 ? 1 : 0;
          if (carry && p > 0) notes.push({ from: p, to: p - 1, kind: 'carry' });
        } else {
          var diff = a[p] - tDig[p] - carry;
          carry = diff < 0 ? 1 : 0;
          if (carry && p > 0) notes.push({ from: p - 1, to: p, kind: 'borrow' });
        }
      }
      rows[r].regroup = sign > 0 ? notes : notes.reverse(); // borrows read from the larger place down
      rows[r].changed = b.map(function (x, idx) { return x !== a[idx]; });
    }
    return { rows: rows, places: places, intDigits: intDigits, D: D, step: step, sign: sign, n: n, start: start };
  }

  function explain(R, r) {
    var row = R.rows[r];
    if (r === 0) return 'Start at ' + row.text + '.';
    if (!row.regroup.length) return 'No regrouping: only the ' + R.places[lastChanged(row)] + ' digit changes.';
    var parts = row.regroup.map(function (g) {
      var lo = R.places[g.kind === 'carry' ? g.from : g.to], hi = R.places[g.kind === 'carry' ? g.to : g.from];
      return g.kind === 'carry'
        ? 'Regroup 10 ' + lo + ' as 1 ' + SING[hi] + '.'
        : 'Regroup 1 ' + SING[hi] + ' as 10 ' + lo + '.';
    });
    return parts.join(' ');
  }
  function lastChanged(row) { for (var i = row.changed.length - 1; i >= 0; i--) if (row.changed[i]) return i; return row.changed.length - 1; }
  function shortNote(R, row) {
    return row.regroup.map(function (g) {
      var lo = R.places[g.kind === 'carry' ? g.from : g.to], hi = R.places[g.kind === 'carry' ? g.to : g.from];
      return g.kind === 'carry' ? '10 ' + lo + ' -> 1 ' + SING[hi] : '1 ' + SING[hi] + ' -> 10 ' + lo;
    }).join('; ');
  }

  // ---------- PDF ----------
  function pdfPage(R, c, blank) {
    var S = P.pageSize(c.paper, 'port'), W = S.W, H = S.H, M = 40, prims = [];
    var title = String(c.title || '').slice(0, 60) || 'Decimal place value: counting ' + (R.sign > 0 ? 'up' : 'down') + ' by ' + R.step;
    prims.push({ k: 't', x: M, y: M + 14, s: title + (blank ? '' : (c.mode === 'blank' ? '  (answer key)' : '')), size: 15, bold: 1, a: 'l' });
    var y = M + 34;
    if (+c.name) { prims.push({ k: 't', x: M, y: y, s: 'Name ______________________________   Date ______________', size: 10, a: 'l', col: 0.25 }); y += 20; }
    prims.push({ k: 't', x: M, y: y, s: 'Start at ' + R.start + ' and ' + (R.sign > 0 ? 'add ' : 'subtract ') + R.step + ' each step. Write each digit in its place.', size: 10, a: 'l', col: 0.3 });
    y += 16;
    var nP = R.places.length, stepW = 34, numW = 66, dotW = 12;
    var placeW = Math.min(72, (W - 2 * M - stepW - numW - 150 - dotW) / nP);
    var noteW = W - 2 * M - stepW - numW - (R.D ? dotW : 0) - placeW * nP;
    var x0 = M, cols = [{ w: stepW, h: 'Step' }];
    R.places.forEach(function (pl, i) {
      if (i === R.intDigits && R.D) cols.push({ w: dotW, h: '', dot: 1 });
      cols.push({ w: placeW, h: cap(pl), place: i });
    });
    cols.push({ w: numW, h: 'Number' }, { w: noteW, h: 'Regrouping' });
    var tableW = cols.reduce(function (s, k) { return s + k.w; }, 0);
    var headH = 30, rowH = Math.min(40, (H - y - M - 30 - headH) / R.rows.length);
    var fs = Math.min(18, rowH * 0.5);
    // header
    prims.push({ k: 'r', x: x0, y: y, w: tableW, h: headH, fill: [0.96, 0.94, 0.89] });
    var cx = x0;
    cols.forEach(function (k) {
      if (k.h) {
        var words = k.h.split(' '), hs = 7.5;
        if (words.length > 1) { prims.push({ k: 't', x: cx + k.w / 2, y: y + 12, s: words[0], size: hs, a: 'c', bold: 1 }); prims.push({ k: 't', x: cx + k.w / 2, y: y + 22, s: words.slice(1).join(' '), size: hs, a: 'c', bold: 1 }); }
        else prims.push({ k: 't', x: cx + k.w / 2, y: y + 18, s: k.h, size: P.textW(k.h, 8, 1) > k.w - 4 ? 6.5 : 8, a: 'c', bold: 1 });
      }
      cx += k.w;
    });
    var ty = y + headH;
    R.rows.forEach(function (row, r) {
      var ry = ty + r * rowH, filled = !blank || r === 0, x = x0;
      if (r % 2 === 1) prims.push({ k: 'r', x: x0, y: ry, w: tableW, h: rowH, fill: [0.985, 0.98, 0.97] });
      cols.forEach(function (k) {
        var mid = ry + rowH / 2 + fs * 0.35;
        if (k.h === 'Step') prims.push({ k: 't', x: x + k.w / 2, y: ry + rowH / 2 + 3, s: String(r), size: 9, a: 'c', col: 0.4 });
        else if (k.dot) prims.push({ k: 't', x: x + k.w / 2, y: mid, s: '.', size: fs, a: 'c', bold: 1 });
        else if (k.place !== undefined && filled) {
          var dg = row.show[k.place];
          var hl = r > 0 && row.changed[k.place];
          if (hl && dg !== '') prims.push({ k: 'r', x: x + 3, y: ry + 3, w: k.w - 6, h: rowH - 6, fill: [1, 0.93, 0.72] });
          prims.push({ k: 't', x: x + k.w / 2, y: mid, s: dg, size: fs, a: 'c', bold: hl ? 1 : 0 });
        } else if (k.h === 'Number' && filled) prims.push({ k: 't', x: x + k.w / 2, y: mid, s: row.text, size: fs * 0.85, a: 'c' });
        else if (k.h === 'Regrouping' && filled && r > 0) {
          var note = shortNote(R, row);
          if (note) { var ns = Math.min(8.5, (k.w - 8) / Math.max(1, P.textW(note, 1))); prims.push({ k: 't', x: x + 5, y: ry + rowH / 2 + 3, s: note, size: ns, a: 'l', rgb: [0.55, 0.38, 0.05] }); }
        }
        x += k.w;
      });
    });
    // grid lines
    var tb = ty + R.rows.length * rowH, gx = x0;
    prims.push({ k: 'r', x: x0, y: y, w: tableW, h: tb - y, stroke: [0.3, 0.3, 0.3], lw: 0.9 });
    cols.forEach(function (k, i) { gx += k.w; if (i < cols.length - 1) prims.push({ k: 'l', x1: gx, y1: y, x2: gx, y2: tb, w: k.dot || (cols[i + 1] && cols[i + 1].dot) ? 0.3 : 0.6, col: 0.55 }); });
    for (var r2 = 0; r2 <= R.rows.length; r2++) prims.push({ k: 'l', x1: x0, y1: ty + r2 * rowH, x2: x0 + tableW, y2: ty + r2 * rowH, w: r2 === 0 ? 0.9 : 0.4, col: r2 === 0 ? 0.3 : 0.7 });
    prims.push({ k: 't', x: M, y: tb + 18, s: 'Shaded boxes show the digits that change at each step.', size: 8.5, a: 'l', col: 0.45 });
    prims.push({ k: 't', x: W / 2, y: H - M / 2, s: 'Free decimal place value chart: aijj.net/tools/decimal-place-value-chart', size: 7, a: 'c', col: 0.6 });
    return { W: W, H: H, prims: prims };
  }

  // ---------- UI ----------
  var app = document.getElementById('dp-app');
  if (!app) { window.AIJJDecimalPV = { compute: compute, explain: explain, pdfPage: pdfPage }; return; }
  var chart = app.querySelector('.dp-chart'), eq = app.querySelector('.dp-eq'), why = app.querySelector('.dp-why');
  var seq = app.querySelector('.dp-seq'), counter = app.querySelector('.dp-count'), msg = app.querySelector('.tl-msg');
  var playBtn = app.querySelector('.dp-play');
  var R = null, cur = 0, timer = null, F;

  function drawChart() {
    if (!R) return;
    var row = R.rows[cur], h = ['<table class="dp-table"><thead><tr>'];
    R.places.forEach(function (pl, i) {
      if (i === R.intDigits && R.D) h.push('<th class="dp-dot-h" aria-hidden="true"></th>');
      h.push('<th scope="col">' + cap(pl) + '</th>');
    });
    h.push('</tr></thead><tbody><tr>');
    var carryTo = {}, carryFrom = {};
    row.regroup.forEach(function (g) { carryTo[g.kind === 'carry' ? g.to : g.from] = g.kind; carryFrom[g.kind === 'carry' ? g.from : g.to] = g.kind; });
    R.places.forEach(function (pl, i) {
      if (i === R.intDigits && R.D) h.push('<td class="dp-dot">.</td>');
      var cls = [];
      if (cur > 0 && row.changed[i]) cls.push('is-changed');
      if (carryTo[i] && cur > 0) cls.push('is-to');
      if (carryFrom[i] && cur > 0) cls.push('is-from');
      var badge = '';
      if (cur > 0 && carryTo[i] === 'carry') badge = '<span class="dp-badge">+1</span>';
      if (cur > 0 && carryTo[i] === 'borrow') badge = '<span class="dp-badge">−1</span>';
      if (cur > 0 && carryFrom[i] === 'borrow') badge = '<span class="dp-badge">+10</span>';
      h.push('<td class="' + cls.join(' ') + '">' + badge + '<span class="dp-digit">' + (row.show[i] === '' ? '&nbsp;' : row.show[i]) + '</span></td>');
    });
    h.push('</tr></tbody></table>');
    chart.innerHTML = h.join('');
    eq.textContent = cur === 0 ? row.text : R.rows[cur - 1].text + (R.sign > 0 ? ' + ' : ' − ') + R.step + ' = ' + row.text;
    why.textContent = explain(R, cur);
    counter.textContent = 'Step ' + cur + ' of ' + R.n;
    seq.innerHTML = R.rows.map(function (r, k) {
      return '<button type="button" class="dp-chip' + (k === cur ? ' is-on' : '') + (r.regroup.length && k > 0 ? ' is-regroup' : '') + '" data-k="' + k + '">' + r.text + '</button>';
    }).join('<span class="dp-arrow" aria-hidden="true">→</span>');
    app.querySelector('.dp-prev').disabled = cur === 0;
    app.querySelector('.dp-next').disabled = cur === R.n;
  }
  function render() {
    var c = F.get(), res = compute(c);
    if (res.error) { R = null; msg.textContent = res.error; msg.className = 'tl-msg is-error'; app.classList.add('is-stale'); return; }
    var sameShape = R && R.rows.length === res.rows.length;
    R = res; if (!sameShape || cur > R.n) cur = 0;
    app.classList.remove('is-stale'); msg.textContent = ''; msg.className = 'tl-msg';
    drawChart();
  }
  function stop() { clearInterval(timer); timer = null; playBtn.textContent = 'Play'; }
  F = P.bindForm(app, DEFAULTS, function () { stop(); render(); });
  app.querySelector('.dp-prev').addEventListener('click', function () { stop(); if (cur > 0) { cur--; drawChart(); } });
  app.querySelector('.dp-next').addEventListener('click', function () { stop(); if (R && cur < R.n) { cur++; drawChart(); } });
  app.querySelector('.dp-reset').addEventListener('click', function () { stop(); cur = 0; drawChart(); });
  playBtn.addEventListener('click', function () {
    if (timer) { stop(); return; }
    if (!R) return;
    if (cur >= R.n) cur = 0;
    playBtn.textContent = 'Pause'; drawChart();
    timer = setInterval(function () { if (cur >= R.n) { stop(); return; } cur++; drawChart(); }, 1600);
  });
  seq.addEventListener('click', function (e) { var b = e.target.closest('[data-k]'); if (!b) return; stop(); cur = +b.getAttribute('data-k'); drawChart(); });
  app.addEventListener('keydown', function (e) {
    if (e.target.matches('input, select, textarea')) return;
    if (e.key === 'ArrowRight') app.querySelector('.dp-next').click();
    if (e.key === 'ArrowLeft') app.querySelector('.dp-prev').click();
  });
  var fsBtn = app.querySelector('.dp-full');
  if (fsBtn) fsBtn.addEventListener('click', function () {
    var el = app.querySelector('.dp-board');
    if (document.fullscreenElement) document.exitFullscreen();
    else if (el.requestFullscreen) el.requestFullscreen();
  });
  app.querySelector('.tl-download').addEventListener('click', function () {
    stop(); render(); if (!R) return;
    var c = F.get(), pages = c.mode === 'blank' ? [pdfPage(R, c, true), pdfPage(R, c, false)] : [pdfPage(R, c, false)];
    var name = 'decimal-place-value-' + R.start + '-' + (R.sign > 0 ? 'plus-' : 'minus-') + R.step + '-' + R.n + '-steps.pdf';
    P.download(P.toPDF(pages, 'Decimal place value chart'), name.replace(/[^0-9a-z.-]+/gi, '_'));
    msg.textContent = c.mode === 'blank' ? 'PDF downloaded: page 1 is the student sheet, page 2 the answer key.' : 'PDF downloaded.'; msg.className = 'tl-msg is-ok';
  });
  app.querySelector('.tl-copy').addEventListener('click', function () {
    P.copyText(F.share(), function () { msg.textContent = 'Link copied. It opens this page with the same settings.'; msg.className = 'tl-msg is-ok'; });
  });
  render();
})();
