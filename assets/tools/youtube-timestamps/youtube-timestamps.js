// AIJJ YouTube timestamp shifter and chapter checker. Moves every
// timestamp in a description by the same amount (for example after
// trimming an intro) and checks YouTube's chapter rules. Browser only.
(function () {
  'use strict';
  var P = window.AIJJPrint;
  var DEFAULTS = { dir: 'minus', offset: '0:07', after: '', keepzero: 1, length: '' };
  var TS = /(^|[^\d:])((\d{1,2}):)?(\d{1,3}):(\d{2})(?![\d:])/g;

  function parseTime(s) {
    s = String(s || '').trim();
    if (!s) return null;
    if (/^\d+$/.test(s)) return +s;
    var m = /^(?:(\d+):)?(\d{1,3}):(\d{2})$/.exec(s);
    if (!m || +m[3] > 59) return NaN;
    return (+(m[1] || 0)) * 3600 + (+m[2]) * 60 + (+m[3]);
  }
  function fmt(sec, style) {
    var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
    var ss = (s < 10 ? '0' : '') + s;
    if (h > 0 || style.hours) return h + ':' + (m < 10 ? '0' : '') + m + ':' + ss;
    return (style.padMin && m < 10 ? '0' : '') + m + ':' + ss;
  }

  // Returns { text, lines:[{n, sec, title}], shifted, clamped }
  function shift(text, delta, after, keepZero) {
    var shifted = 0, clamped = 0, lines = [];
    var out = text.split(/\r?\n/).map(function (line, i) {
      var first = true;
      var res = line.replace(TS, function (all, pre, hgrp, h, m, s) {
        if (+s > 59) return all;
        var sec = (+(h || 0)) * 3600 + (+m) * 60 + (+s);
        var style = { hours: !!hgrp, padMin: !hgrp && m.length === 2 };
        var nsec = sec;
        var eligible = !(keepZero && sec === 0) && (after === null || sec >= after);
        if (eligible && delta) {
          nsec = sec + delta;
          if (nsec < 0) { nsec = 0; clamped++; }
          shifted++;
        }
        if (first) {
          var title = line.replace(TS, ' ').replace(/^[\s\-–—:|•·)\]]+|[\s\-–—:|•·(\[]+$/g, '').trim();
          lines.push({ n: i + 1, sec: nsec, title: title });
          first = false;
        }
        return pre + fmt(nsec, style);
      });
      return res;
    }).join('\n');
    return { text: out, lines: lines, shifted: shifted, clamped: clamped };
  }

  // YouTube chapter rules: first at 0:00, at least 3, ascending, each >= 10 s
  function check(lines, length) {
    var issues = [];
    if (!lines.length) return [{ t: 'bad', s: 'No timestamps found. Paste lines such as "0:00 Intro".' }];
    if (lines[0].sec !== 0) issues.push({ t: 'bad', s: 'The first timestamp must be 0:00 (line ' + lines[0].n + ' is ' + fmt(lines[0].sec, {}) + '). YouTube ignores chapters otherwise.' });
    if (lines.length < 3) issues.push({ t: 'bad', s: 'YouTube needs at least 3 timestamps to show chapters; found ' + lines.length + '.' });
    for (var i = 1; i < lines.length; i++) {
      var a = lines[i - 1], b = lines[i];
      if (b.sec <= a.sec) issues.push({ t: 'bad', s: 'Line ' + b.n + ' (' + fmt(b.sec, {}) + ') is not later than line ' + a.n + ' (' + fmt(a.sec, {}) + '). Chapters must go in order.' });
      else if (b.sec - a.sec < 10) issues.push({ t: 'bad', s: 'The chapter starting on line ' + a.n + ' is only ' + (b.sec - a.sec) + ' seconds long. Each chapter must be at least 10 seconds.' });
    }
    if (length !== null && !isNaN(length)) {
      var last = lines[lines.length - 1];
      if (last.sec >= length) issues.push({ t: 'bad', s: 'Line ' + last.n + ' (' + fmt(last.sec, {}) + ') is at or past the end of the video (' + fmt(length, {}) + ').' });
      else if (length - last.sec < 10) issues.push({ t: 'bad', s: 'The last chapter is only ' + (length - last.sec) + ' seconds long. It must be at least 10 seconds.' });
    }
    var titles = {};
    lines.forEach(function (l) {
      if (!l.title) issues.push({ t: 'warn', s: 'Line ' + l.n + ' has a timestamp but no chapter title.' });
      var k = l.title.toLowerCase();
      if (k && titles[k]) issues.push({ t: 'warn', s: 'Lines ' + titles[k] + ' and ' + l.n + ' have the same title, "' + l.title + '".' });
      titles[k] = titles[k] || l.n;
    });
    if (!issues.length) issues.push({ t: 'ok', s: lines.length + ' chapters look valid: they start at 0:00, run in order, and each lasts at least 10 seconds.' });
    return issues;
  }

  var app = document.getElementById('yt-app');
  if (!app) { window.AIJJTimestamps = { shift: shift, check: check, parseTime: parseTime }; return; }
  var input = app.querySelector('.yt-in'), output = app.querySelector('.yt-out'), list = app.querySelector('.tl-issues');
  var msg = app.querySelector('.tl-msg'), stat = app.querySelector('.yt-stat'), F;
  function render() {
    var c = F.get(), off = parseTime(c.offset), after = parseTime(c.after), len = parseTime(c.length);
    var errs = [];
    if (off === null) off = 0;
    if (isNaN(off)) { errs.push('Write the shift as seconds (7) or minutes:seconds (0:07).'); off = 0; }
    if (isNaN(after)) { errs.push('Write "only from" as minutes:seconds, for example 3:20.'); after = null; }
    if (isNaN(len)) { errs.push('Write the video length as minutes:seconds, for example 12:45.'); len = null; }
    var delta = (c.dir === 'minus' ? -1 : 1) * off;
    var r = shift(input.value, delta, after, +c.keepzero);
    output.value = r.text;
    stat.textContent = r.shifted ? 'Moved ' + r.shifted + ' timestamp' + (r.shifted === 1 ? '' : 's') + ' by ' + (delta < 0 ? '−' : '+') + fmtDelta(Math.abs(delta)) + '.' + (r.clamped ? ' ' + (r.clamped === 1 ? '1 timestamp would have gone below 0:00 and was' : r.clamped + ' timestamps would have gone below 0:00 and were') + ' set to 0:00.' : '') : (delta ? 'No timestamps were moved.' : 'Enter a shift to move the timestamps; the check below still runs.');
    var issues = check(r.lines, len);
    list.innerHTML = issues.map(function (it) { return '<li class="' + it.t + '">' + it.s.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</li>'; }).join('');
    msg.textContent = errs.join(' '); msg.className = errs.length ? 'tl-msg is-error' : 'tl-msg';
  }
  function fmtDelta(s) { return s >= 60 ? fmt(s, {}) : s + ' s'; }
  F = P.bindForm(app, DEFAULTS, render);
  input.addEventListener('input', function () { clearTimeout(input._t); input._t = setTimeout(render, 150); });
  app.querySelector('.yt-copy').addEventListener('click', function () {
    P.copyText(output.value, function () { msg.textContent = 'Copied. Paste it into your YouTube description.'; msg.className = 'tl-msg is-ok'; });
  });
  app.querySelector('.yt-sample').addEventListener('click', function () {
    input.value = '0:00 Intro\n0:41 Why the old method fails\n2:05 Setting up the tools\n4:30 Step 1: Measure\n7:12 Step 2: Cut and test\n10:48 Common mistakes\n12:20 Final result';
    render();
  });
  render();
})();
