// AIJJ coordinate plane generator: any x/y range, 1-6 grids per page,
// vector PDF at true size. Runs in the browser; nothing is uploaded.
(function () {
  'use strict';
  var P = window.AIJJPrint, MINUS = P.MINUS;
  var DEFAULTS = {
    xmin: -10, xmax: 10, ymin: -10, ymax: 10, label: 1, grids: 1,
    paper: 'letter', orient: 'port', numbers: 1, arrows: 1, letters: 1,
    color: 'gray', name: 0, title: ''
  };
  var MAX_SPAN = 60;
  var COLORS = { gray: [0.72, 0.72, 0.72], blue: [0.58, 0.74, 0.9], black: [0.35, 0.35, 0.35] };

  function num(v) { return v < 0 ? MINUS + String(-v) : String(v); }

  function layout(c) {
    var xmin = Math.round(+c.xmin), xmax = Math.round(+c.xmax), ymin = Math.round(+c.ymin), ymax = Math.round(+c.ymax);
    if ([xmin, xmax, ymin, ymax].some(function (v) { return !isFinite(v); })) return { error: 'Enter whole numbers for all four limits.' };
    if (xmax <= xmin || ymax <= ymin) return { error: 'Each maximum must be greater than its minimum.' };
    if (xmax - xmin > MAX_SPAN || ymax - ymin > MAX_SPAN) return { error: 'Each axis can span up to ' + MAX_SPAN + ' units, for example −30 to 30.' };
    var step = Math.max(1, Math.round(+c.label) || 1);
    var S = P.pageSize(c.paper, c.orient), W = S.W, H = S.H, M = 36;
    var prims = [];
    var title = String(c.title || '').slice(0, 60);
    var headerH = (title || +c.name) ? 30 : 0;
    if (title) prims.push({ k: 't', x: M, y: M + 12, s: title, size: 14, bold: 1, a: 'l' });
    if (+c.name) prims.push({ k: 't', x: W - M, y: M + 12, s: 'Name ______________________   Date ____________', size: 10, a: 'r', col: 0.25 });
    prims.push({ k: 't', x: W / 2, y: H - M / 2 - 2, s: 'Free coordinate plane generator: aijj.net/tools/coordinate-plane', size: 7, a: 'c', col: 0.6 });

    var n = Math.max(1, Math.min(6, Math.round(+c.grids) || 1));
    var land = W > H, cols, rows;
    if (n === 1) { cols = 1; rows = 1; }
    else if (n === 2) { cols = land ? 2 : 1; rows = land ? 1 : 2; }
    else if (n === 4) { cols = 2; rows = 2; }
    else { cols = land ? 3 : 2; rows = land ? 2 : 3; }
    if (n === 3) { cols = land ? 3 : 1; rows = land ? 1 : 3; }
    var top = M + headerH, bottom = H - M - 14, left = M, right = W - M;
    var cellW = (right - left) / cols, cellH = (bottom - top) / rows;
    var spanX = xmax - xmin, spanY = ymax - ymin;
    var pad = 22;
    var u = Math.min((cellW - pad * 2) / spanX, (cellH - pad * 2) / spanY);
    if (u < 4) return { error: 'The grid squares would be too small to use. Choose fewer grids per page or a smaller range.' };
    var fs = Math.max(5.5, Math.min(10, u * 0.62));
    var gridCol = COLORS[c.color] || COLORS.gray;

    for (var g = 0; g < n; g++) {
      var ci = g % cols, ri = Math.floor(g / cols);
      var gw = u * spanX, gh = u * spanY;
      var ox = left + ci * cellW + (cellW - gw) / 2, oy = top + ri * cellH + (cellH - gh) / 2;
      var X = function (x) { return ox + (x - xmin) * u; };
      var Y = function (y) { return oy + (ymax - y) * u; };
      var i;
      for (i = xmin; i <= xmax; i++) prims.push({ k: 'l', x1: X(i), y1: Y(ymin), x2: X(i), y2: Y(ymax), w: i % 5 === 0 && spanX > 20 ? 0.6 : 0.4, rgb: gridCol });
      for (i = ymin; i <= ymax; i++) prims.push({ k: 'l', x1: X(xmin), y1: Y(i), x2: X(xmax), y2: Y(i), w: i % 5 === 0 && spanY > 20 ? 0.6 : 0.4, rgb: gridCol });

      var ax = (ymin <= 0 && ymax >= 0) ? 0 : (ymin > 0 ? ymin : ymax); // y-value where the x-axis sits
      var ay = (xmin <= 0 && xmax >= 0) ? 0 : (xmin > 0 ? xmin : xmax); // x-value where the y-axis sits
      var ext = +c.arrows ? 12 : 0;
      prims.push({ k: 'l', x1: X(xmin) - (xmin < 0 || ay !== xmin ? ext : 0), y1: Y(ax), x2: X(xmax) + ext, y2: Y(ax), w: 1.2 });
      prims.push({ k: 'l', x1: X(ay), y1: Y(ymin) + (ymin < 0 || ax !== ymin ? ext : 0), x2: X(ay), y2: Y(ymax) - ext, w: 1.2 });
      if (ext) {
        var xr = X(xmax) + ext + 4, yt = Y(ymax) - ext - 4;
        prims.push({ k: 'p', pts: [[xr, Y(ax)], [xr - 9, Y(ax) - 3.6], [xr - 9, Y(ax) + 3.6]] });
        prims.push({ k: 'p', pts: [[X(ay), yt], [X(ay) - 3.6, yt + 9], [X(ay) + 3.6, yt + 9]] });
        if (xmin < 0 || ay !== xmin) { var xl = X(xmin) - ext - 4; prims.push({ k: 'p', pts: [[xl, Y(ax)], [xl + 9, Y(ax) - 3.6], [xl + 9, Y(ax) + 3.6]] }); }
        if (ymin < 0 || ax !== ymin) { var yb = Y(ymin) + ext + 4; prims.push({ k: 'p', pts: [[X(ay), yb], [X(ay) - 3.6, yb - 9], [X(ay) + 3.6, yb - 9]] }); }
      }
      if (+c.letters) {
        prims.push({ k: 't', x: X(xmax) + ext + 8, y: Y(ax) + fs * 0.35, s: 'x', size: fs + 2, italic: 1, a: 'l' });
        prims.push({ k: 't', x: X(ay) + 6, y: Y(ymax) - ext - 4, s: 'y', size: fs + 2, italic: 1, a: 'l' });
      }
      if (+c.numbers) {
        for (i = xmin; i <= xmax; i++) {
          if (i === ay || i % step !== 0) continue;
          prims.push({ k: 'l', x1: X(i), y1: Y(ax) - 2.5, x2: X(i), y2: Y(ax) + 2.5, w: 0.8 });
          prims.push({ k: 't', x: X(i), y: Y(ax) + fs + 2.5, s: num(i), size: fs, a: 'c' });
        }
        for (i = ymin; i <= ymax; i++) {
          if (i === ax || i % step !== 0) continue;
          prims.push({ k: 'l', x1: X(ay) - 2.5, y1: Y(i), x2: X(ay) + 2.5, y2: Y(i), w: 0.8 });
          prims.push({ k: 't', x: X(ay) - 3.5, y: Y(i) + fs * 0.35, s: num(i), size: fs, a: 'r' });
        }
        // origin, or the corner where the axes meet when 0 is off the grid
        if (ax === 0 && ay === 0) prims.push({ k: 't', x: X(0) - 3, y: Y(0) + fs + 2, s: '0', size: fs, a: 'r' });
        else {
          if (ay % step === 0) prims.push({ k: 't', x: X(ay), y: Y(ax) + fs + 2.5, s: num(ay), size: fs, a: 'c' });
          if (ax % step === 0) prims.push({ k: 't', x: X(ay) - 3.5, y: Y(ax) + fs * 0.35, s: num(ax), size: fs, a: 'r' });
        }
      }
    }
    return { W: W, H: H, prims: prims, n: n };
  }

  var app = document.getElementById('cp-app');
  if (!app) { window.AIJJCoordinatePlane = { layout: layout }; return; }
  var preview = app.querySelector('.tl-preview'), msg = app.querySelector('.tl-msg');
  var current = null, F;
  function render() {
    var c = F.get(), L = layout(c);
    if (L.error) { current = null; msg.textContent = L.error; msg.className = 'tl-msg is-error'; preview.classList.add('is-stale'); return; }
    current = { L: L, c: c };
    preview.classList.remove('is-stale');
    preview.innerHTML = P.toSVG(L, 'Preview of the printable coordinate plane page');
    preview.style.aspectRatio = L.W + ' / ' + L.H;
    msg.textContent = ''; msg.className = 'tl-msg';
  }
  F = P.bindForm(app, DEFAULTS, render);
  app.querySelectorAll('[data-quick]').forEach(function (b) {
    b.addEventListener('click', function () {
      var q = JSON.parse(b.getAttribute('data-quick'));
      var c = F.get(); Object.keys(q).forEach(function (k) { c[k] = q[k]; }); F.set(c); render();
    });
  });
  app.querySelector('.tl-download').addEventListener('click', function () {
    render(); if (!current) return;
    var c = current.c;
    var f = function (v) { v = Math.round(+v); return v < 0 ? 'minus' + (-v) : String(v); };
    var name = 'coordinate-plane-x' + f(c.xmin) + '-to-' + f(c.xmax) + '-y' + f(c.ymin) + '-to-' + f(c.ymax);
    P.download(P.toPDF([current.L], 'Coordinate plane'), name + '.pdf');
    msg.textContent = 'PDF downloaded. Print at Actual size (100%), not "Fit to page".'; msg.className = 'tl-msg is-ok';
  });
  app.querySelector('.tl-copy').addEventListener('click', function () {
    P.copyText(F.share(), function () { msg.textContent = 'Link copied. It opens this page with the same settings.'; msg.className = 'tl-msg is-ok'; });
  });
  render();
})();
