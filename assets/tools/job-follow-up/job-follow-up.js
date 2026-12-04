// AIJJ job application follow-up planner. Works out when to follow up
// from the application, closing, interview and "hear back by" dates,
// then gives a printable card and a calendar (.ics) file. Browser only.
(function () {
  'use strict';
  var P = window.AIJJPrint;
  var DEFAULTS = { company: '', role: '', resume: '', applied: '', closes: '', heardby: '', interview: '', biz: 1, name: '' };
  var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function parseD(s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : null; }
  function addDays(t, n) { return t + n * 86400000; }
  function addBiz(t, n) { var d = t, k = 0; while (k < n) { d = addDays(d, 1); var w = new Date(d).getUTCDay(); if (w !== 0 && w !== 6) k++; } return d; }
  function nextBiz(t) { var d = t, w = new Date(d).getUTCDay(); while (w === 0 || w === 6) { d = addDays(d, 1); w = new Date(d).getUTCDay(); } return d; }
  function later(n, biz, from) { return biz ? addBiz(from, n) : addDays(from, Math.round(n * 7 / 5)); }
  function show(t) { var d = new Date(t); return DOW[d.getUTCDay()] + ', ' + MON[d.getUTCMonth()] + ' ' + d.getUTCDate() + ', ' + d.getUTCFullYear(); }
  function ymd(t) { var d = new Date(t); return d.getUTCFullYear() + ('0' + (d.getUTCMonth() + 1)).slice(-2) + ('0' + d.getUTCDate()).slice(-2); }

  function plan(c) {
    var applied = parseD(c.applied), closes = parseD(c.closes), heard = parseD(c.heardby), iv = parseD(c.interview), biz = !!+c.biz;
    if (applied === null) return { error: 'Enter the date you applied.' };
    if (iv !== null && iv < applied) return { error: 'The interview date is before the application date.' };
    var steps = [], fu1, why1;
    if (iv !== null) {
      steps.push({ t: iv, kind: 'thanks', title: 'Send a thank-you note', why: 'The same day as the interview, or the next morning at the latest.' });
    }
    if (heard !== null) {
      fu1 = nextBiz(addDays(heard, 1));
      why1 = 'They said you would hear back by ' + show(heard) + '. Follow up the next business day if you have not.';
    } else if (iv !== null) {
      fu1 = later(5, biz, iv);
      why1 = 'No date was promised, so wait about a week after the interview.';
    } else {
      fu1 = later(7, biz, applied);
      why1 = 'About a week and a half after applying.';
      if (closes !== null) {
        var afterClose = later(3, biz, closes);
        if (afterClose > fu1) { fu1 = afterClose; why1 = 'The posting closes on ' + show(closes) + '; recruiters usually review after that, so follow up a few business days later.'; }
      }
    }
    fu1 = nextBiz(fu1);
    steps.push({ t: fu1, kind: 'fu1', title: 'First follow-up', why: why1 });
    var fu2 = nextBiz(later(5, biz, fu1));
    steps.push({ t: fu2, kind: 'fu2', title: 'Second follow-up', why: 'One week after the first, if there is still no reply. Keep it short.' });
    var done = nextBiz(later(10, biz, fu2));
    steps.push({ t: done, kind: 'close', title: 'Mark as closed and move on', why: 'Two weeks after the second follow-up with no reply. Keep the contact for future roles.' });
    steps.sort(function (a, b) { return a.t - b.t; });
    return { steps: steps, c: c, applied: applied, iv: iv };
  }

  function drafts(R) {
    var c = R.c, role = c.role || 'the position', co = c.company || 'your company', me = c.name || '[Your name]';
    var rp = c.role ? 'the ' + c.role + ' role' : 'the position';
    var out = {};
    if (R.iv !== null) out.thanks = { subject: 'Thank you – ' + role + ' interview', body: 'Hi [Name],\n\nThank you for taking the time to talk with me today about ' + rp + '. I enjoyed learning about [one thing from the conversation], and I am even more interested in joining ' + co + '.\n\nPlease let me know if I can share anything else.\n\nBest regards,\n' + me };
    out.fu1 = R.iv !== null
      ? { subject: 'Following up – ' + role + ' interview', body: 'Hi [Name],\n\nI hope you are well. I am following up on my interview for ' + rp + ' on ' + show(R.iv) + '. I am still very interested and would be glad to hear about next steps or share anything else you need.\n\nThank you,\n' + me }
      : { subject: 'Application for ' + role + ' – ' + me, body: 'Hi [Name],\n\nI applied for ' + rp + ' at ' + co + ' on ' + show(R.applied) + ' and wanted to confirm it reached you. I am very interested in the position and happy to send anything else that would help.\n\nThank you for your time,\n' + me };
    out.fu2 = { subject: 'Re: ' + out.fu1.subject, body: 'Hi [Name],\n\nI wanted to check in once more on ' + rp + '. If the position has been filled, I would appreciate knowing, and I would welcome being considered for future openings at ' + co + '.\n\nBest regards,\n' + me };
    return out;
  }

  function ics(R) {
    var c = R.c, label = (c.role || 'Job application') + (c.company ? ' at ' + c.company : '');
    var now = new Date(), stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
    var lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//AIJJ//Job follow-up planner//EN', 'CALSCALE:GREGORIAN'];
    R.steps.forEach(function (s, i) {
      var desc = s.why + (c.resume ? ' Resume version: ' + c.resume + '.' : '');
      lines.push('BEGIN:VEVENT', 'UID:' + ymd(s.t) + '-' + i + '-' + Math.random().toString(36).slice(2) + '@aijj.net', 'DTSTAMP:' + stamp,
        'DTSTART;VALUE=DATE:' + ymd(s.t), 'DTEND;VALUE=DATE:' + ymd(addDays(s.t, 1)),
        'SUMMARY:' + esc(s.title + ': ' + label), 'DESCRIPTION:' + esc(desc), 'TRANSP:TRANSPARENT', 'END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    return lines.join('\r\n') + '\r\n';
    function esc(t) { return String(t).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n'); }
  }

  var app = document.getElementById('jf-app');
  if (!app) { window.AIJJFollowUp = { plan: plan, ics: ics, drafts: drafts }; return; }
  var card = app.querySelector('.jf-card'), msg = app.querySelector('.tl-msg'), R = null, F;
  function h(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function render() {
    var c = F.get(); R = plan(c);
    if (R.error) { card.innerHTML = '<p class="jf-empty">' + h(R.error) + '</p>'; msg.textContent = ''; R = null; return; }
    var d = drafts(R), today = Date.UTC(new Date().getFullYear(), new Date().getMonth(), new Date().getDate());
    var head = '<div class="jf-head"><strong>' + h(c.role || 'Job application') + '</strong>' + (c.company ? '<span>' + h(c.company) + '</span>' : '') +
      '<span class="jf-meta">Applied ' + h(show(R.applied)) + (c.resume ? ' · Resume: ' + h(c.resume) : '') + '</span></div>';
    var rows = R.steps.map(function (s) {
      var past = s.t < today, draft = d[s.kind];
      return '<li class="jf-step' + (past ? ' is-past' : '') + '"><div class="jf-date">' + h(show(s.t)) + (past ? ' <em>(past)</em>' : '') + '</div><div><strong>' + h(s.title) + '</strong><p>' + h(s.why) + '</p>' +
        (draft ? '<details class="jf-draft"><summary>Message draft</summary><p class="jf-subj">Subject: ' + h(draft.subject) + '</p><pre>' + h(draft.body) + '</pre><button type="button" class="tl-copy jf-copy" data-k="' + s.kind + '">Copy message</button></details>' : '') + '</div></li>';
    }).join('');
    card.innerHTML = head + '<ol class="jf-steps">' + rows + '</ol>';
    msg.textContent = ''; msg.className = 'tl-msg';
  }
  F = P.bindForm(app, DEFAULTS, render);
  var ap = F.form.querySelector('[name="applied"]');
  if (ap && !ap.value) { var t = new Date(); ap.value = t.getFullYear() + '-' + ('0' + (t.getMonth() + 1)).slice(-2) + '-' + ('0' + t.getDate()).slice(-2); }
  card.addEventListener('click', function (e) {
    var b = e.target.closest('.jf-copy'); if (!b || !R) return;
    var d = drafts(R)[b.getAttribute('data-k')];
    P.copyText('Subject: ' + d.subject + '\n\n' + d.body, function () { b.textContent = 'Copied'; setTimeout(function () { b.textContent = 'Copy message'; }, 1500); });
  });
  app.querySelector('.jf-ics').addEventListener('click', function () {
    render(); if (!R) { msg.textContent = 'Enter the date you applied first.'; msg.className = 'tl-msg is-error'; return; }
    var nm = ('follow-up-' + (R.c.company || 'job') + '-' + (R.c.role || '')).toLowerCase().replace(/[^0-9a-z]+/g, '-').replace(/-+$/, '');
    P.download(new TextEncoder().encode(ics(R)), nm + '.ics', 'text/calendar');
    msg.textContent = 'Calendar file downloaded. Open it to add the dates to Google Calendar, Outlook or Apple Calendar.'; msg.className = 'tl-msg is-ok';
  });
  app.querySelector('.jf-print').addEventListener('click', function () { render(); if (R) window.print(); });
  render();
})();
