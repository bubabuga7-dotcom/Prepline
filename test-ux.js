/* Shyn test UX: question map with flags, compact A–E row for picture questions, keyboard shortcuts.
   Works on top of the existing test engines (globals: questions, state, render). Load last in <body>. */
(function () {
  if (typeof questions === 'undefined' || typeof state === 'undefined' || typeof render !== 'function') return;
  var app = document.getElementById('app');
  if (!app) return;

  var LET = 'ABCDEFGH';
  var page = (location.pathname.split('/').pop() || 'test').replace('.html', '');
  var FKEY = 'prepline-flags:' + page;
  var flags = {};
  try { (JSON.parse(sessionStorage.getItem(FKEY) || '[]')).forEach(function (id) { flags[id] = 1; }); } catch (e) {}
  function saveFlags() { try { sessionStorage.setItem(FKEY, JSON.stringify(Object.keys(flags))); } catch (e) {} }

  var host = document.getElementById('pl-scroll-host');
  function scrollMode() { return host && host.style.display !== 'none'; }
  var mobile = window.matchMedia('(max-width: 640px)').matches;

  /* ---------- styles ---------- */
  var css = document.createElement('style');
  css.textContent = [
    '.qmap{background:#1D2127;border:1px solid rgba(255,255,255,.12);border-radius:8px;padding:10px 12px 12px;margin:0 0 18px}',
    '.qmap-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:12.5px;color:#858C97}',
    '.qmap-head b{color:#DADDE2;font-weight:600}',
    '.qmap-toggle{background:none;border:0;color:inherit;font:inherit;cursor:pointer;padding:0;display:flex;gap:6px;align-items:center}',
    '.qmap-toggle i{font-style:normal;transition:transform .15s;display:inline-block}',
    '.qmap.closed .qmap-toggle i{transform:rotate(-90deg)}',
    '.qmap-keys{margin-left:auto;font-family:"IBM Plex Mono",monospace;font-size:11px;opacity:.75}',
    '.qmap-flag{margin-left:auto;background:transparent;border:1px solid rgba(255,255,255,.16);color:#A6ADB8;border-radius:5px;',
    '  font:600 12px Inter,sans-serif;padding:5px 10px;cursor:pointer}',
    '.qmap-keys+.qmap-flag{margin-left:0}',
    '.qmap-flag:hover{border-color:#9DB8DC;color:#9DB8DC}',
    '.qmap-flag.on{background:rgba(157,184,220,.16);border-color:#9DB8DC;color:#9DB8DC}',
    '.qmap-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(32px,1fr));gap:5px;margin-top:10px}',
    '.qmap.closed .qmap-grid{display:none}',
    '.qm{position:relative;height:30px;border-radius:5px;border:1px solid rgba(255,255,255,.12);background:transparent;',
    '  color:#858C97;font:600 12px "IBM Plex Mono",monospace;cursor:pointer;padding:0}',
    '.qm:hover{border-color:#8EADD2;color:#DADDE2}',
    '.qm.ans{background:#2C3A4C;border-color:#3A4A5E;color:#DADDE2}',
    '.qm.cur{border-color:#9DB8DC;color:#9DB8DC;box-shadow:0 0 0 1px #9DB8DC inset}',
    '.qm.flag::after{content:"";position:absolute;top:3px;right:3px;width:6px;height:6px;border-radius:50%;background:#9DB8DC}',
    '.qm.nokey{opacity:.45}',
    '.qmap-legend{display:flex;gap:14px;font-size:11px;color:#858C97;margin-top:9px;flex-wrap:wrap}',
    '.qmap-legend span::before{content:"";display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:5px;vertical-align:-1px;border:1px solid rgba(255,255,255,.2)}',
    '.qmap-legend .l-ans::before{background:#2C3A4C;border-color:#3A4A5E}',
    '.qmap-legend .l-flag::before{background:#9DB8DC;border-radius:50%;border:0}',
    '.qmap-legend .l-cur::before{border-color:#9DB8DC}',
    /* compact answer row for picture questions */
    'html body .options.compact,html body .pl-opts.compact{display:grid;grid-template-columns:repeat(auto-fit,minmax(52px,1fr));gap:8px}',
    'html body .options.compact .opt,html body .pl-opts.compact .pl-opt{text-align:center;padding:12px 0;font:700 16px "IBM Plex Mono",monospace;letter-spacing:.02em}',
    'html body .options.compact .opt .k{display:none}',
    /* key hint letters on text options */
    'html body .opt .k{display:inline-block;width:22px;font:600 12px "IBM Plex Mono",monospace;color:#858C97}',
    'html body .opt.selected .k{color:#9DB8DC}',
    '.q-flagnote{display:inline-block;margin-left:8px;color:#9DB8DC;font-size:12px;font-weight:600}',
    'body.pl-done .pl-mode{display:none!important}',
    /* phones: the first question should be on the first screen */
    '@media (max-width:780px){html body .wrap{padding-top:14px}html body .wrap>a.back{font-size:13px}' +
      'html body .wrap>h2{font-size:17px;line-height:1.3;margin:18px 0 10px 0}' +
      'html body .pl-mode{margin:0 0 10px;padding:3px}html body .pl-mode button{padding:5px 12px;font-size:12px}' +
      '.qmap.closed .qmap-legend{display:none}.qmap{margin-bottom:10px}}',
    '@media (max-width:640px){.qmap-keys{display:none}.qmap-grid{grid-template-columns:repeat(10,1fr);gap:4px}.qm{height:28px;font-size:11px}}'
  ].join('\n');
  document.head.appendChild(css);

  /* ---------- question map ---------- */
  var map = document.createElement('div');
  map.className = 'qmap' + (mobile ? ' closed' : '');
  map.innerHTML =
    '<div class="qmap-head">' +
      '<button type="button" class="qmap-toggle" aria-expanded="' + !mobile + '"><i>▾</i> Question map · <b class="qm-count"></b></button>' +
      '<span class="qmap-keys">A–E choose · ← → move · F flag</span>' +
      '<button type="button" class="qmap-flag" title="Flag this question to come back later (F)">⚑ Flag</button>' +
    '</div>' +
    '<div class="qmap-grid"></div>' +
    '<div class="qmap-legend"><span class="l-ans">answered</span><span class="l-flag">flagged</span><span class="l-cur">current</span></div>';
  app.parentNode.insertBefore(map, app);
  var grid = map.querySelector('.qmap-grid');
  var flagBtn = map.querySelector('.qmap-flag');

  var cells = [], pinned = 0, pinnedUntil = 0, diff = {};
  function buildCells() {
    grid.innerHTML = ''; cells = [];
    questions.forEach(function (q, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'qm'; b.textContent = i + 1;
      b.setAttribute('aria-label', 'Question ' + (i + 1));
      b.onclick = function () { go(i); };
      grid.appendChild(b); cells.push(b);
    });
  }
  buildCells();
  // keep only some questions of this mock (duels, challenge of the week); order follows ids
  function useSubset(ids) {
    var byId = {};
    questions.forEach(function (q) { byId[q.id] = q; });
    var keep = ids.map(function (id) { return byId[id]; }).filter(Boolean);
    if (!keep.length) return false;
    questions.splice.apply(questions, [0, questions.length].concat(keep));
    state.idx = 0; state.answers = {};
    buildCells(); lastSig = null;
    partial = true;
    // a part of the mock is not an attempt of the whole mock: keep it out of the test history and cloud results
    if (typeof window.saveAttempt === 'function') window.saveAttempt = function () {};
    if (typeof window.appendHistory === 'function') window.appendHistory = function () {};
    return true;
  }
  var partial = false;

  map.querySelector('.qmap-toggle').onclick = function () {
    map.classList.toggle('closed');
    this.setAttribute('aria-expanded', !map.classList.contains('closed'));
  };
  flagBtn.onclick = function () { toggleFlag(); };

  function curIdx() {
    if (!scrollMode()) return state.idx;
    // in scroll view: the question nearest the top of the screen
    if (Date.now() < pinnedUntil) return pinned;
    // in scroll view: the last question whose top has reached the upper part of the screen
    var best = 0;
    questions.forEach(function (q, i) {
      var el = document.getElementById('pl-q-' + q.id);
      if (el && el.getBoundingClientRect().top <= 160) best = i;
    });
    return best;
  }

  function go(i) {
    if (scrollMode()) {
      var el = document.getElementById('pl-q-' + questions[i].id);
      if (!el) return;
      pinned = i; pinnedUntil = Date.now() + 1600;
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      // pictures above load lazily and push the target down: settle on it again
      setTimeout(function () { el.scrollIntoView({ block: 'start' }); updateMap(); }, 700);
      setTimeout(function () { el.scrollIntoView({ block: 'start' }); updateMap(); }, 1500);
      updateMap();
      return;
    }
    state.idx = i; render();
    if (mobile) map.scrollIntoView({ block: 'nearest' });
  }

  function toggleFlag() {
    var id = questions[curIdx()].id;
    if (flags[id]) delete flags[id]; else flags[id] = 1;
    saveFlags(); updateMap(); decorate();
  }

  function updateMap() {
    if (state.finished) { map.style.display = 'none'; return; }
    map.style.display = '';
    var cur = curIdx(), answered = 0;
    questions.forEach(function (q, i) {
      var a = q.id in state.answers; if (a) answered++;
      var c = cells[i];
      c.className = 'qm' + (a ? ' ans' : '') + (i === cur ? ' cur' : '') + (flags[q.id] ? ' flag' : '') + (diff[i] ? ' ' + diff[i] : '') +
                    ((q.options || []).length ? '' : ' nokey');
    });
    var nf = Object.keys(flags).length;
    map.querySelector('.qm-count').textContent = answered + '/' + questions.length + ' answered' + (nf ? ' · ' + nf + ' flagged' : '');
    var on = !!flags[questions[cur].id];
    flagBtn.classList.toggle('on', on);
    flagBtn.textContent = on ? '⚑ Flagged' : '⚑ Flag';
  }

  /* ---------- compact options + key letters ---------- */
  function isLetterSet(texts) {
    return texts.length > 1 && texts.every(function (t, k) { return t === LET[k]; });
  }
  function decorate() {
    if (state.finished) return;
    var box = app.querySelector('.options');
    if (box) {
      var opts = box.querySelectorAll('.opt');
      var texts = [].map.call(opts, function (o) { return o.textContent.trim(); });
      if (isLetterSet(texts)) box.classList.add('compact');
      else if (!mobile) [].forEach.call(opts, function (o, k) {
        if (!o.querySelector('.k')) o.insertAdjacentHTML('afterbegin', '<span class="k">' + LET[k] + '</span>');
      });
      var top = app.querySelector('.topbar span');
      var q = questions[state.idx];
      if (top && q && flags[q.id] && !top.querySelector('.q-flagnote')) top.insertAdjacentHTML('beforeend', '<span class="q-flagnote">⚑ flagged</span>');
    }
  }
  function decorateScroll() {
    if (!host) return;
    [].forEach.call(host.querySelectorAll('.pl-opts'), function (box) {
      if (box.classList.contains('compact')) return;
      var opts = box.querySelectorAll('.pl-opt');
      var texts = [].map.call(opts, function (o) { return o.textContent.trim(); });
      var letters = texts.map(function (t) { var m = t.match(/^([A-H])\) \1$/); return m ? m[1] : null; });
      if (letters.length > 1 && letters.every(function (l, k) { return l === LET[k]; })) {
        box.classList.add('compact');
        [].forEach.call(opts, function (o, k) { o.textContent = LET[k]; });
      }
    });
  }

  /* re-apply after every engine render (the timer re-renders each second) */
  var orig = render, lastSig = null;   // set after the first decorate() below
  function sig() { return state.finished + '|' + state.idx + '|' + JSON.stringify(state.answers); }
  function mmss(s) { s = Math.max(0, s | 0); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }
  render = function () {
    // The engines call render() every second for the timer, which rebuilt the whole question:
    // the picture reloaded and formulas flashed as raw text (visible flicker on phones).
    // If nothing but the time changed, update only the timer.
    var t = document.getElementById('timer');
    if (sig() === lastSig && t && app.contains(t) && !state.finished) {
      t.textContent = mmss(state.timeLeft);
      t.classList.toggle('low', state.timeLeft < 60);
      tick();
      return;
    }
    lastSig = sig();
    var r = orig.apply(this, arguments);
    try { document.body.classList.toggle('pl-done', !!state.finished); } catch (e) {}
    try {
      if (state.finished) { flags = {}; saveFlags(); enhanceResults(); }
      decorate(); updateMap();
      try { confUI(); } catch (e) {}
      if (live) pushProgress();
    } catch (e) {}
    tick();
    return r;
  };
  if (host) {
    new MutationObserver(function () { decorateScroll(); updateMap(); }).observe(host, { childList: true });
    host.addEventListener('click', function () { setTimeout(function () { updateMap(); if (live) pushProgress(); tick(); }, 0); });
    window.addEventListener('scroll', function () { if (scrollMode()) updateMap(); }, { passive: true });
  }

  /* ---------- live room mode: <test>.html?room=CODE ---------- */
  var ROOM_CODE = (new URLSearchParams(location.search).get('room') || '').toUpperCase();
  var live = null;   // { room, user }
  if (ROOM_CODE) startRoomMode();

  function startRoomMode() {
    var supa = window.preplineSupa;
    var back = function () { location.replace('live.html?room=' + ROOM_CODE); };
    if (!supa) return;
    css.textContent += '\n.lroom{display:flex;gap:12px;align-items:center;justify-content:space-between;background:rgba(157,184,220,.1);' +
      'border:1px solid rgba(157,184,220,.45);border-radius:8px;padding:10px 14px;margin:0 0 14px;font-size:13px;color:#DADDE2}' +
      '\n.lroom b{font-family:"IBM Plex Mono",monospace;color:#9DB8DC;letter-spacing:.12em}' +
      '\n.lcover{position:fixed;inset:0;z-index:8000;background:rgba(21,24,29,.92);display:flex;align-items:center;justify-content:center;' +
      'font:600 16px Inter,sans-serif;color:#DADDE2}' +
      '\nhtml body #restart{display:none}';
    var cover = document.createElement('div');
    cover.className = 'lcover'; cover.textContent = 'Connecting to room ' + ROOM_CODE + '…';
    document.body.appendChild(cover);

    supa.auth.getUser().then(function (u) {
      var user = u.data && u.data.user;
      if (!user) { cover.textContent = 'Sign in to take part in the room.'; return; }
      return supa.from('rooms').select('*').eq('code', ROOM_CODE).maybeSingle().then(function (r) {
        var room = r.data;
        if (!room) { cover.textContent = 'Room ' + ROOM_CODE + ' not found.'; return; }
        if (room.mock_id !== page) { location.replace(room.mock_id + '.html?room=' + ROOM_CODE); return; }
        return supa.from('room_players').select('*').eq('room_id', room.id).eq('user_id', user.id).maybeSingle().then(function (m) {
          var ends = room.ends_at ? new Date(room.ends_at).getTime() : 0;
          if (!m.data || m.data.finished || room.status !== 'running' || Date.now() >= ends) return back();
          live = { room: room, user: user, ends: ends, sent: '', duel: room.mode === 'duel' };
          if (room.q_ids && room.q_ids.length) useSubset(room.q_ids);
          // answers survive an accidental reload
          try {
            var saved = JSON.parse(sessionStorage.getItem(saveKey()) || '{}');
            Object.keys(saved).forEach(function (k) { state.answers[k] = saved[k]; });
          } catch (e) {}
          state.timeLeft = Math.max(1, Math.floor((ends - Date.now()) / 1000));
          render();
          setInterval(function () {             // keep in step with the room clock
            if (!state.finished) state.timeLeft = Math.max(0, Math.floor((live.ends - Date.now()) / 1000));
          }, 5000);
          var bar = document.createElement('div');
          bar.className = 'lroom';
          bar.innerHTML = live.duel
            ? '<span>Duel <b>' + ROOM_CODE + '</b> · ' + questions.length + ' questions</span><span class="dscore">…</span>'
            : '<span>Live room <b>' + ROOM_CODE + '</b> · shared timer · scores are revealed when the test ends</span>';
          map.parentNode.insertBefore(bar, map.previousElementSibling || map);
          if (live.duel) {
            duelScores(bar.querySelector('.dscore'));
            var h2 = document.querySelector('.wrap h2');
            if (h2) h2.textContent = 'Duel · ' + questions.length + ' questions';
          }
          cover.remove();
          pushProgress();
        });
      });
    }).catch(function () { cover.textContent = 'Could not connect to the room. Refresh the page.'; });

    var origFinish = window.finish;
    if (typeof origFinish === 'function') {
      window.finish = function () {
        var r = origFinish.apply(this, arguments);
        if (live && !live.done) submitRoom();
        return r;
      };
    }
  }

  var progressTimer = null;
  function saveKey() { return 'prepline-room:' + ROOM_CODE + ':' + page; }
  function pushProgress() {
    if (!live || live.done) return;
    try { sessionStorage.setItem(saveKey(), JSON.stringify(state.answers)); } catch (e) {}
    var n = Object.keys(state.answers).length;
    var right = questions.filter(function (q) { return state.answers[q.id] === q.correct && q.verified !== false; }).length;
    var key = n + ':' + right;
    if (key === live.sent) return;
    clearTimeout(progressTimer);
    progressTimer = setTimeout(function () {
      live.sent = key;
      var upd = { answered: n };
      if (live.duel) upd.correct_live = right;      // a duel shows the score live
      window.preplineSupa.from('room_players').update(upd)
        .eq('room_id', live.room.id).eq('user_id', live.user.id).then(function () {});
    }, live.duel ? 300 : 800);
  }

  // duel: both scores, refreshed every 2 seconds
  function duelScores(el) {
    css.textContent += '\n.lroom .dscore{font:600 13px "IBM Plex Mono",monospace;white-space:nowrap}' +
      '\n.lroom .dscore .me{color:#9DB8DC}.lroom .dscore .lead{color:#7DC3A0}';
    function pull() {
      if (state.finished) return;
      window.preplineSupa.from('room_players').select('user_id,name,correct_live,answered,finished').eq('room_id', live.room.id)
        .then(function (r) {
          if (!r.data) return;
          var mine = r.data.filter(function (p) { return p.user_id === live.user.id; })[0];
          var opp = r.data.filter(function (p) { return p.user_id !== live.user.id; })[0];
          var my = questions.filter(function (q) { return state.answers[q.id] === q.correct && q.verified !== false; }).length;
          if (!opp) { el.textContent = 'You ' + my + ' · waiting for opponent'; return; }
          var o = opp.correct_live;
          el.innerHTML = '<span class="me' + (my > o ? ' lead' : '') + '">You ' + my + '</span> · ' +
            '<span' + (o > my ? ' class="lead"' : '') + '>' + String(opp.name).replace(/[<&]/g, '') + ' ' + o + '</span>' +
            (opp.finished ? ' ✓' : ' (' + opp.answered + '/' + questions.length + ')');
        });
    }
    pull(); setInterval(pull, 2000);
  }

  function submitRoom() {
    live.done = true;
    // kept on this device for the "Review my answers" screen in live.html
    try { localStorage.setItem('prepline-room-answers:' + ROOM_CODE, JSON.stringify({ mock: page, answers: state.answers })); } catch (e) {}
    var supa = window.preplineSupa;
    var cover = document.createElement('div');
    cover.className = 'lcover'; cover.textContent = 'Submitting your answers…';
    document.body.appendChild(cover);
    var rows = questions.filter(function (q) { return q.verified !== false && (q.options || []).length; })
      .map(function (q) { return { room_id: live.room.id, user_id: live.user.id, q_id: q.id, correct: state.answers[q.id] === q.correct }; });
    var tries = 0;
    (function send() {
      supa.from('room_answers').upsert(rows, { onConflict: 'room_id,user_id,q_id' }).then(function (a) {
        if (a.error) throw a.error;
        return supa.from('room_players').update({ finished: true, answered: Object.keys(state.answers).length })
          .eq('room_id', live.room.id).eq('user_id', live.user.id);
      }).then(function (b) {
        if (b && b.error) throw b.error;
        location.replace('live.html?room=' + ROOM_CODE);
      }).catch(function (e) {
        // keep the answers in memory and keep trying; reloading would lose them
        tries++;
        cover.textContent = 'Connection problem (' + (e && e.message ? e.message : 'network') + '). Retrying… do not close this page.';
        setTimeout(send, Math.min(10000, 1500 * tries));
      });
    })();
  }

  /* ---------- keyboard ---------- */
  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey || state.finished) return;
    var t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
    if (document.querySelector('.pl-modal-bg.open, .pl-rep-bg.open, #pl-gate.on')) return;
    var k = e.key;
    if (k === 'f' || k === 'F') { toggleFlag(); e.preventDefault(); return; }
    if (scrollMode()) return;
    if (k === 'ArrowRight') { var n = document.getElementById('next'); if (n) { n.click(); e.preventDefault(); } return; }
    if (k === 'ArrowLeft') { var p = document.getElementById('prev'); if (p && !p.disabled) { p.click(); e.preventDefault(); } return; }
    var i = -1;
    if (/^[1-8]$/.test(k)) i = +k - 1;
    else if (/^[a-hA-H]$/.test(k)) i = LET.indexOf(k.toUpperCase());
    if (i < 0) return;
    var opts = app.querySelectorAll('.options .opt');
    if (opts[i]) { opts[i].click(); e.preventDefault(); }
  });

  /* ======================================================================
     Exam day mode (?exam=1) and the ghost of your previous attempt
     ====================================================================== */
  var PARAMS = new URLSearchParams(location.search);
  var EXAM = PARAMS.get('exam') === '1' && !ROOM_CODE;
  var T0 = state.timeLeft;                          // full time; the engine started counting at page load
  function elapsed() { return (live ? live.room.duration_sec : T0) - state.timeLeft; }
  function tick() { try { ghostTick(); examTick(); } catch (e) {} try { saveDraft(); } catch (e) {} try { countFreeTest(); } catch (e) {} }

  /* ---------- ghost ---------- */
  var GKEY = 'prepline-pace:' + page;
  var pace = [], lastCount = -1, ghost = null, ghostEl = null, startTracked = false;
  try {
    var hist = JSON.parse(localStorage.getItem(GKEY) || '[]');
    ghost = hist.length ? hist[hist.length - 1] : null;  // the most recent finished attempt
  } catch (e) {}
  css.textContent += [
    '.ghost{display:flex;align-items:center;gap:12px;margin:0 0 14px;font-size:12.5px;color:#858C97}',
    '.ghost .gl{white-space:nowrap}',
    '.ghost .gl b{color:#DADDE2;font-family:"IBM Plex Mono",monospace}',
    '.ghost .gt{flex:1;position:relative;height:6px;border-radius:99px;background:rgba(255,255,255,.07);min-width:60px}',
    '.ghost .gt i{position:absolute;left:0;top:0;bottom:0;border-radius:99px}',
    '.ghost .gt .g{background:rgba(180,192,214,.35)}',
    '.ghost .gt .y{background:#9DB8DC;height:3px;top:1.5px}',
    '.ghost .gd{font:600 12px "IBM Plex Mono",monospace;white-space:nowrap}',
    '.ghost .gd.ahead{color:#7DC3A0} .ghost .gd.behind{color:#D6B672}',
    '@media (max-width:640px){.ghost{flex-wrap:wrap;gap:6px 10px}.ghost .gt{order:3;flex-basis:100%}}'
  ].join('\n');
  function ghostAt(sec) {                            // how many the ghost had answered by this second
    var n = 0;
    for (var i = 0; i < ghost.p.length && ghost.p[i][0] <= sec; i++) n = ghost.p[i][1];
    return n;
  }
  function ghostTick() {
    if (state.finished) return;
    var n = Object.keys(state.answers).length;
    if (n !== lastCount) { lastCount = n; pace.push([Math.max(0, elapsed()), n]); }
    // funnel: count devices that START a test (first answer), not only those who finish (stage12.sql)
    if (n > 0 && !startTracked && !partial && window.preplineTrack) { startTracked = true; window.preplineTrack('start'); }
    if (!ghost || EXAM || partial) return;
    if (!ghostEl) {
      ghostEl = document.createElement('div');
      ghostEl.className = 'ghost';
      ghostEl.title = 'Your pace in your previous attempt of this test';
      app.parentNode.insertBefore(ghostEl, app);
    }
    var g = ghostAt(elapsed()), total = questions.length, d = n - g;
    var when = new Date(ghost.t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
    ghostEl.innerHTML = '<span class="gl">👻 You on ' + when + ': <b>' + g + '</b> answered by now</span>' +
      '<span class="gt"><i class="g" style="width:' + (100 * g / total) + '%"></i><i class="y" style="width:' + (100 * n / total) + '%"></i></span>' +
      '<span class="gd ' + (d > 0 ? 'ahead">' + d + ' ahead' : d < 0 ? 'behind">' + (-d) + ' behind' : '">level') + '</span>';
  }
  function savePace() {
    try {
      var h = JSON.parse(localStorage.getItem(GKEY) || '[]');
      h.push({ t: Date.now(), p: pace });
      localStorage.setItem(GKEY, JSON.stringify(h.slice(-5)));
    } catch (e) {}
  }

  /* ---------- exam day ---------- */
  var examAlerts = { 600: 'Ten minutes remaining.', 300: 'Five minutes remaining.', 60: 'One minute remaining.' };
  var examStarted = false, examBox = null;
  function examTick() {
    if (!EXAM || !examStarted || state.finished) return;
    var msg = examAlerts[state.timeLeft];
    if (msg) {
      examBox.textContent = msg; examBox.classList.add('on');
      clearTimeout(examBox._t); examBox._t = setTimeout(function () { examBox.classList.remove('on'); }, 6000);
    }
  }
  function setupExam() {
    document.body.classList.add('exam-day');
    css.textContent += [
      'body.exam-day{background:#000!important;background-image:none!important}',
      'body.exam-day .qmap,body.exam-day .pl-mode,body.exam-day .pl-auth,body.exam-day .ghost,body.exam-day .pl-pill{display:none!important}',
      'body.exam-day #timer{visibility:hidden}',
      'body.exam-day [class*="pl-rep"],body.exam-day .pl-report{display:none!important}',
      'body.exam-day .opt .k{display:none}',
      '.exam-tag{display:inline-block;font:600 11px "IBM Plex Mono",monospace;letter-spacing:.12em;color:#9DB8DC;border:1px solid rgba(157,184,220,.45);border-radius:4px;padding:2px 8px;margin-bottom:10px}',
      '.exam-alert{position:fixed;left:50%;top:18px;transform:translate(-50%,-140%);z-index:7000;background:#9DB8DC;color:#1A1D21;',
      '  font:700 15px Inter,sans-serif;padding:12px 22px;border-radius:6px;transition:transform .3s;box-shadow:0 8px 30px rgba(0,0,0,.6)}',
      '.exam-alert.on{transform:translate(-50%,0)}',
      '.exam-intro{position:fixed;inset:0;z-index:8500;background:#000;display:flex;align-items:center;justify-content:center;padding:20px}',
      '.exam-intro .box{max-width:460px;color:#DADDE2;font:15px/1.6 Inter,sans-serif}',
      '.exam-intro h3{font:700 24px Sora,Inter,sans-serif;margin:10px 0 14px}',
      '.exam-intro ul{margin:0 0 22px 18px;color:#A6ADB8} .exam-intro li{margin:6px 0}',
      '.exam-intro button{background:#9DB8DC;color:#1A1D21;border:0;font:700 15px Inter,sans-serif;padding:13px 26px;border-radius:6px;cursor:pointer}',
      '.exam-intro a{color:#858C97;font-size:13px;margin-left:16px}'
    ].join('\n');
    examBox = document.createElement('div'); examBox.className = 'exam-alert'; document.body.appendChild(examBox);
    var tag = document.createElement('div'); tag.className = 'exam-tag'; tag.textContent = 'EXAM DAY MODE';
    var h = document.querySelector('.wrap h2'); if (h) h.parentNode.insertBefore(tag, h);
    // nothing counts until the student presses Start
    var stopId = setInterval(function () { if (!examStarted) state.timeLeft = T0; }, 200);
    var intro = document.createElement('div'); intro.className = 'exam-intro';
    intro.innerHTML = '<div class="box"><span class="exam-tag">EXAM DAY MODE</span><h3>Like the real exam</h3><ul>' +
      '<li>The clock is hidden. You get a signal at 10, 5 and 1 minute left.</li>' +
      '<li>No question map, flags, hints or scroll view.</li>' +
      '<li>You have <b>' + Math.round(T0 / 60) + ' minutes</b> for ' + questions.length + ' questions. When time is up, the test is submitted.</li>' +
      '<li>Leaving the page asks for confirmation.</li></ul>' +
      '<button type="button">Start the exam</button><a href="' + location.pathname + '">Practice mode instead</a></div>';
    document.body.appendChild(intro);
    intro.querySelector('button').onclick = function () {
      clearInterval(stopId); state.timeLeft = T0; examStarted = true; intro.remove();
      pace = []; lastCount = -1;
    };
    window.addEventListener('beforeunload', function (e) {
      if (examStarted && !state.finished) { e.preventDefault(); e.returnValue = ''; }
    });
  }
  /* ---------- start card: pick Exam (2 min a question, like NUET) or Fast (1 min), clock starts on Start ---------- */
  var FULL = !ROOM_CODE && !partial && !PARAMS.get('only') && /^(mix-|crit-|test)/.test(page);
  window.PL_MODE = 'exam';
  if (FULL && EXAM) { T0 = state.timeLeft = 120 * questions.length; }
  var startCard = null;
  function setupStart() {
    var dr0 = null;
    try { dr0 = JSON.parse(localStorage.getItem('prepline-draft:' + page) || 'null'); } catch (e) {}
    if (dr0 && dr0.a && Object.keys(dr0.a).length && dr0.n === questions.length) {   // resumed attempt keeps its own clock
      try { window.PL_MODE = localStorage.getItem('prepline:pace-mode') || 'exam'; } catch (e) {}
      return;
    }
    var n = questions.length, pick = 'exam';
    try { pick = localStorage.getItem('prepline:pace-mode') || 'exam'; } catch (e) {}
    var stopId = setInterval(function () { state.timeLeft = (pick === 'fast' ? 60 : 120) * n; }, 200);
    css.textContent += [
      '.pl-start{position:fixed;inset:0;z-index:7000;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(21,24,29,.86);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}',
      '.pl-start .box{width:100%;max-width:440px;background:#1D2127;border:1px solid rgba(255,255,255,.12);border-radius:12px;padding:24px;color:#C8CDD4;font:15px/1.55 Inter,system-ui,sans-serif;box-shadow:0 20px 60px rgba(0,0,0,.5)}',
      '.pl-start h3{margin:0 0 4px;font:700 20px Sora,Inter,sans-serif;color:#DADDE2}',
      '.pl-start .sub{margin:0 0 16px;color:#858C97;font-size:13.5px}',
      '.pl-start .md{display:grid;gap:8px;margin-bottom:16px}',
      '.pl-start .md button{display:flex;justify-content:space-between;align-items:center;gap:10px;text-align:left;background:#15181D;border:1px solid rgba(255,255,255,.14);color:#C8CDD4;border-radius:8px;padding:12px 14px;cursor:pointer;font:14px Inter,sans-serif}',
      '.pl-start .md button b{color:#DADDE2;font-size:15px}.pl-start .md button span{color:#858C97;font-size:12.5px;display:block}',
      '.pl-start .md button i{font:600 14px "IBM Plex Mono",monospace;font-style:normal;color:#A6ADB8;white-space:nowrap}',
      '.pl-start .md button.on{border-color:#9DB8DC;background:rgba(157,184,220,.1)}.pl-start .md button.on i{color:#9DB8DC}',
      '.pl-start .go{width:100%;background:#9DB8DC;color:#1A1D21;border:0;font:700 15px Inter,sans-serif;padding:13px;border-radius:8px;cursor:pointer}',
      '.pl-start .alt{display:block;text-align:center;margin-top:12px;font-size:13px;color:#858C97}',
      'html[data-theme=light] .pl-start{background:rgba(245,244,240,.86)}',
      'html[data-theme=light] .pl-start .box{background:#FBFAF7;border-color:#D3D0C8;color:#3A3F48;box-shadow:0 20px 60px rgba(15,27,51,.15)}',
      'html[data-theme=light] .pl-start h3,html[data-theme=light] .pl-start .md button b{color:#2B2F36}',
      'html[data-theme=light] .pl-start .md button{background:#fff;border-color:#D3D0C8;color:#3A3F48}',
      'html[data-theme=light] .pl-start .md button.on{border-color:#3D63A3;background:#EEF2F9}html[data-theme=light] .pl-start .md button.on i{color:#3D63A3}',
      'html[data-theme=light] .pl-start .go{background:#3D63A3;color:#fff}'
    ].join('\n');
    var h2 = document.querySelector('.wrap h2');
    startCard = document.createElement('div'); startCard.className = 'pl-start';
    startCard.innerHTML = '<div class="box"><h3>' + (h2 ? h2.textContent.replace(/\s*\(.*\)\s*$/, '') : 'Test') + '</h3>' +
      '<p class="sub">' + n + ' questions. The clock starts when you press Start.</p><div class="md">' +
      '<button type="button" data-m="exam"><div><b>Exam</b><span>Real exam time: 2 minutes a question</span></div><i>' + (2 * n) + ' min</i></button>' +
      '<button type="button" data-m="fast"><div><b>Fast</b><span>Practice under pressure; word hints are on</span></div><i>' + n + ' min</i></button>' +
      '</div><button type="button" class="go">Start →</button>' +
      '<a class="alt" href="' + (location.pathname.split('/').pop() || 'index.html') + '?exam=1">Exam day mode: hidden clock, no map →</a></div>';
    document.body.appendChild(startCard);
    function mark() { [].forEach.call(startCard.querySelectorAll('.md button'), function (b) { b.classList.toggle('on', b.getAttribute('data-m') === pick); }); }
    mark();
    startCard.querySelector('.md').onclick = function (e) { var b = e.target.closest('button'); if (b) { pick = b.getAttribute('data-m'); mark(); } };
    startCard.querySelector('.go').onclick = function () {
      clearInterval(stopId);
      try { localStorage.setItem('prepline:pace-mode', pick); } catch (e) {}
      window.PL_MODE = pick;
      T0 = state.timeLeft = (pick === 'fast' ? 60 : 120) * n;
      pace = []; lastCount = -1;
      startCard.remove(); startCard = null;
      document.dispatchEvent(new CustomEvent('prepline:started', { detail: { mode: pick } }));
      lastSig = null; render();
    };
  }
  if (FULL && !EXAM && !state.finished) setupStart();

  if (EXAM) setupExam();

  // remember the pace of every finished attempt for the ghost next time
  (function () {
    var f = window.finish;
    if (typeof f !== 'function') return;
    window.finish = function () {
      var was = state.finished, r = f.apply(this, arguments);
      if (!was && state.finished && pace.length > 1 && !partial) savePace();
      if (!was && state.finished && !partial && window.preplineTrack) window.preplineTrack('test');
      // challenge of the week: keep the answer (not as a test result) so the student can explain it
      if (!was && state.finished && partial && !ROOM_CODE && window.preplineSaveAnswers) window.preplineSaveAnswers(page, questions, state.answers);
      if (ghostEl) ghostEl.style.display = 'none';
      return r;
    };
  })();

  /* ---------- challenge of the week: <test>.html?only=ID&challenge=1&p=players&w=wrong ---------- */
  var ONLY = PARAMS.get('only');
  if (ONLY && !ROOM_CODE && !EXAM) {
    var ids = ONLY.split(',').map(Number).filter(Boolean);
    if (useSubset(ids)) {
      T0 = state.timeLeft = 180 * questions.length;              // 3 minutes per question
      var isCh = PARAMS.get('challenge') === '1', cp = +PARAMS.get('p') || 0, cw = +PARAMS.get('w') || 0;
      var hdr = document.querySelector('.wrap h2');
      if (hdr) hdr.textContent = isCh ? 'Challenge of the week' : 'Practice · ' + questions.length + (questions.length === 1 ? ' question' : ' questions');
      if (isCh && cp) {
        var cb = document.createElement('div'); cb.className = 'lroom';
        cb.innerHTML = '<span><b>' + cw + ' of ' + cp + '</b> students in live rooms got this one wrong. 3 minutes. Can you?</span>';
        map.parentNode.insertBefore(cb, map.previousElementSibling || map);
        css.textContent += '\n.lroom{display:flex;gap:12px;align-items:center;justify-content:space-between;background:rgba(157,184,220,.1);' +
          'border:1px solid rgba(157,184,220,.45);border-radius:8px;padding:10px 14px;margin:0 0 14px;font-size:13px;color:#DADDE2}' +
          '\n.lroom b{font-family:"IBM Plex Mono",monospace;color:#9DB8DC}';
      }
      map.style.display = 'none';
      render();
    }
  }

  /* ---------- difficulty map: hardest questions of this mock, from live rooms (practice mode only) ---------- */
  if (!ROOM_CODE && !EXAM && !partial && window.preplineSupa) {
    window.preplineSupa.rpc('mock_difficulty', { p_mock: page }).then(function (res) {
      if (res.error || !res.data || !res.data.length) return;
      css.textContent += '\n.qm.d-hard{box-shadow:inset 0 -3px 0 #DE8B8B}.qm.d-med{box-shadow:inset 0 -3px 0 #D6B672}' +
        '\n.qm.cur.d-hard{box-shadow:0 0 0 1px #9DB8DC inset,inset 0 -3px 0 #DE8B8B}.qm.cur.d-med{box-shadow:0 0 0 1px #9DB8DC inset,inset 0 -3px 0 #D6B672}' +
        '\n.qmap-diff{font-size:12px;color:#858C97;margin-top:9px}.qmap-diff b{color:#DE8B8B;font-family:"IBM Plex Mono",monospace}' +
        '\n.qmap-legend .l-hard::before{background:#DE8B8B;border:0;height:3px;vertical-align:2px}';
      var maxN = 0, hard = [];
      var byId = {}; questions.forEach(function (q, i) { byId[q.id] = i; });
      res.data.forEach(function (d) {
        var i = byId[d.q_id]; if (i === undefined) return;
        var p = d.wrong / d.players; maxN = Math.max(maxN, d.players);
        diff[i] = p >= 0.6 ? 'd-hard' : p >= 0.4 ? 'd-med' : '';
        if (p >= 0.6) hard.push([i + 1, p]);
      });
      hard.sort(function (a, b) { return b[1] - a[1]; });
      var line = document.createElement('div'); line.className = 'qmap-diff';
      line.innerHTML = hard.length
        ? 'Hardest in live rooms: <b>' + hard.slice(0, 5).map(function (h) { return h[0]; }).join(', ') + '</b> — don’t get stuck on them. Based on up to ' + maxN + ' students.'
        : 'Based on up to ' + maxN + ' students in live rooms, no question here is especially hard.';
      map.appendChild(line);
      var lg = map.querySelector('.qmap-legend');
      if (lg && hard.length) lg.insertAdjacentHTML('beforeend', '<span class="l-hard">hard for others</span>');
      updateMap();
    });
  }

  /* ---------- free plan: a few tests a week (live rooms, the weekly challenge and diagnostics are not counted) ---------- */
  var IS_CHALLENGE = PARAMS.get('challenge') === '1';
  if (!ROOM_CODE && !IS_CHALLENGE && window.preplineIsFree && !window.preplineIsFree(page)) {
    var lockTimer = null, lockEl = null;
    var showLock = function (signedIn) {
      if (lockEl) return;
      lockTimer = setInterval(function () { state.timeLeft = T0; }, 200);
      css.textContent += '\n.pl-lock{position:fixed;inset:0;z-index:7500;display:flex;align-items:center;justify-content:center;padding:20px;' +
        'background:rgba(21,24,29,.82);backdrop-filter:blur(7px);-webkit-backdrop-filter:blur(7px)}' +
        '\n.pl-lock .box{max-width:440px;width:100%;background:#1D2127;border:1px solid rgba(157,184,220,.45);border-radius:12px;padding:26px 24px;' +
        'color:#C8CDD4;font:15px/1.55 Inter,system-ui,sans-serif;box-shadow:0 20px 60px rgba(0,0,0,.5)}' +
        '\n.pl-lock .tag{font:600 11px "IBM Plex Mono",monospace;letter-spacing:.14em;color:#9DB8DC}' +
        '\n.pl-lock h3{font:700 22px Sora,Inter,sans-serif;color:#DADDE2;margin:8px 0 10px}' +
        '\n.pl-lock ul{margin:0 0 18px 18px;color:#A6ADB8}.pl-lock li{margin:4px 0}' +
        '\n.pl-lock .row{display:flex;gap:10px;flex-wrap:wrap;align-items:center}' +
        '\n.pl-lock a.go{background:#9DB8DC;color:#1A1D21;font-weight:700;padding:11px 18px;border-radius:6px;text-decoration:none}' +
        '\n.pl-lock a.alt,.pl-lock button.alt{background:none;border:1px solid rgba(255,255,255,.2);color:#C8CDD4;font:600 14px Inter,sans-serif;' +
        'padding:10px 14px;border-radius:6px;text-decoration:none;cursor:pointer}' +
        '\n.pl-modal-bg{z-index:8000!important}' +
        '\nhtml[data-theme=light] .pl-lock{background:rgba(255,255,255,.8)}' +
        '\nhtml[data-theme=light] .pl-lock .box{background:#FBFAF7;border-color:#C3CEDF;color:#3A3F48;box-shadow:0 20px 60px rgba(15,27,51,.15)}' +
        '\nhtml[data-theme=light] .pl-lock h3{color:#2B2F36}html[data-theme=light] .pl-lock ul{color:#4E545E}' +
        '\nhtml[data-theme=light] .pl-lock .tag{color:#3D63A3}html[data-theme=light] .pl-lock a.go{background:#3D63A3;color:#fff}' +
        '\nhtml[data-theme=light] .pl-lock a.alt,html[data-theme=light] .pl-lock button.alt{border-color:#D3D0C8;color:#2B2F36}';
      var hub = page.indexOf('crit-') === 0 ? 'crit.html' : 'math.html';
      lockEl = document.createElement('div'); lockEl.className = 'pl-lock';
      var P = window.PREPLINE_PREMIUM, used = window.preplineFreeUsed ? window.preplineFreeUsed().length : P.weeklyTests;
      lockEl.innerHTML = '<div class="box"><span class="tag">FREE PLAN</span><h3>' + (P.weeklyTests === 1 ? 'You have used this week\'s free test' : 'You have used your ' + P.weeklyTests + ' free tests this week') + '</h3><ul>' +
        '<li>' + (P.weeklyTests === 1 ? 'A new free test' : 'New free tests') + ' on <b>Monday</b>. The test you started this week stays open.</li>' +
        '<li>Premium: unlimited tests, all ' + ((window.PREPLINE_TESTS || []).length || 158) + ' of them, and unlimited topic practice</li>' +
        '<li>' + P.price + ', cancel any time</li></ul>' +
        '<div class="row"><a class="go" href="premium.html?from=' + encodeURIComponent(page) + '">Get Premium</a>' +
        (signedIn === false ? '<button type="button" class="alt" id="pl-lock-in">I have Premium: sign in</button>' : '') +
        '<a class="alt" href="' + hub + '">Back to tests</a></div></div>';
      document.body.appendChild(lockEl);
      var si = document.getElementById('pl-lock-in');
      if (si) si.onclick = function () { var p = document.getElementById('plPill'); if (p) p.click(); };
    };
    var hideLock = function () {
      if (!lockEl) return;
      clearInterval(lockTimer); lockEl.remove(); lockEl = null;
      state.timeLeft = T0;
    };
    var checkPremium = function () {
      if (!window.preplinePremium) return;
      window.preplinePremium().then(function (p) { if (p.active) hideLock(); else showLock(p.signedIn); });
    };
    if (!window.preplinePremiumCached()) showLock(null);
    checkPremium();
    document.addEventListener('prepline:premium-changed', checkPremium);
  }
  // the first answer in a test uses one of this week's free tests
  var counted = false;
  function countFreeTest() {
    if (counted || ROOM_CODE || IS_CHALLENGE || partial || !window.preplineFreeMark || !Object.keys(state.answers).length) return;
    counted = true;
    if (window.preplinePremiumOn() && !window.preplinePremiumCached()) window.preplineFreeMark(page);
  }

  /* ---------- autosave: an unfinished attempt survives a reload, a closed tab or a dead battery ---------- */
  var DKEY = 'prepline-draft:' + page;
  var draftOn = !ROOM_CODE && !EXAM && !partial;
  var lastDraft = '';
  function saveDraft() {
    if (!draftOn) return;
    if (state.finished || !Object.keys(state.answers).length) {
      if (lastDraft !== '-') { try { localStorage.removeItem(DKEY); } catch (e) {} lastDraft = '-'; }
      return;
    }
    var d = JSON.stringify({ a: state.answers, i: state.idx, t: state.timeLeft, f: Object.keys(flags), n: questions.length, at: Date.now() });
    if (d === lastDraft) return;
    try { localStorage.setItem(DKEY, d); lastDraft = d; } catch (e) {}
  }
  window.addEventListener('pagehide', function () { try { saveDraft(); } catch (e) {} });
  if (draftOn) {
    var dr = null;
    try { dr = JSON.parse(localStorage.getItem(DKEY) || 'null'); } catch (e) {}
    var drN = dr && dr.a ? Object.keys(dr.a).length : 0;
    if (dr && drN && dr.n === questions.length && dr.t > 5 && Date.now() - dr.at < 30 * 864e5) {
      state.answers = dr.a;
      state.idx = Math.max(0, Math.min(dr.i | 0, questions.length - 1));
      state.timeLeft = dr.t;
      (dr.f || []).forEach(function (id) { flags[id] = 1; }); saveFlags();
      lastSig = null; render();
      css.textContent += '\n.resume{display:flex;gap:10px 14px;align-items:center;flex-wrap:wrap;background:rgba(142,173,210,.08);' +
        'border:1px solid rgba(142,173,210,.35);border-radius:8px;padding:10px 14px;margin:0 0 14px;font-size:13px;color:#DADDE2}' +
        '\n.resume b{font-family:"IBM Plex Mono",monospace;color:#8EADD2}' +
        '\n.resume button{margin-left:auto;background:none;border:1px solid rgba(255,255,255,.18);color:#A6ADB8;border-radius:5px;' +
        'font:600 12px Inter,sans-serif;padding:5px 10px;cursor:pointer}.resume button:hover{border-color:#DE8B8B;color:#DE8B8B}';
      var note = document.createElement('div'); note.className = 'resume';
      note.innerHTML = '<span>↺ Picked up where you left off: <b>' + drN + '/' + questions.length + '</b> answered, <b>' +
        mmss(dr.t) + '</b> left. The clock was paused.</span><button type="button">Start over</button>';
      map.parentNode.insertBefore(note, map);
      note.querySelector('button').onclick = function () {
        if (!confirm('Erase your answers and start this test from the beginning?')) return;
        draftOn = false;
        try { localStorage.removeItem(DKEY); } catch (e) {}
        flags = {}; saveFlags();
        location.reload();
      };
    }
  }

  /* ---------- results: show only mistakes, long passages folded ---------- */
  css.textContent += '\n.rv-filter{display:flex;gap:6px;margin:0 0 12px;flex-wrap:wrap}' +
    '\n.rv-filter button{background:#1D2127;border:1px solid rgba(255,255,255,.14);color:#A6ADB8;font:600 13px Inter,sans-serif;' +
    'padding:7px 12px;border-radius:6px;cursor:pointer}.rv-filter button.on{background:rgba(157,184,220,.14);border-color:rgba(157,184,220,.5);color:#9DB8DC}' +
    '\n.rv-q{display:block;max-height:4.65em;overflow:hidden;cursor:pointer;line-height:1.55;' +
    '-webkit-mask-image:linear-gradient(#000 60%,transparent);mask-image:linear-gradient(#000 60%,transparent)}' +
    '\n.rv-q.open{max-height:none;cursor:auto;-webkit-mask-image:none;mask-image:none}' +
    '\n.rv-more{font-size:12px;color:#8EADD2;cursor:pointer;margin-top:4px;align-self:flex-start;background:none;border:0;padding:0;font-weight:600}';
  /* ---------- results: weak spots by topic ---------- */
  var TNAMES = { MC:'Main conclusion', CON:'Drawing conclusions', ASM:'Assumptions', FLAW:'Flaws in reasoning',
    WKN:'Weakening arguments', STR:'Strengthening arguments', EF:'Weaken & strengthen', PRIN:'Applying principles',
    PAR:'Parallel reasoning', PS:'Problem solving',
    M1:'Units', M2:'Number', M3:'Ratio and proportion', M4:'Algebra', M5:'Geometry and measures' };
  css.textContent += '\n.ws{border:1px solid var(--glass-line,rgba(255,255,255,.14));border-radius:10px;padding:14px 16px;margin:0 0 18px;background:var(--card,rgba(17,26,46,.6))}' +
    '\n.ws h3{margin:0 0 4px;font:700 16px Inter,sans-serif;color:var(--text-bright,#DADDE2)}' +
    '\n.ws p{margin:0 0 12px;font-size:13px;opacity:.75}' +
    '\n.ws-row{display:grid;grid-template-columns:minmax(0,1fr) 54px;gap:4px 10px;align-items:center;margin:0 0 10px;font-size:14px}' +
    '\n.ws-row b{font:600 13px "IBM Plex Mono",monospace;text-align:right}' +
    '\n.ws-bar{grid-column:1/-1;height:6px;border-radius:3px;background:var(--glass-line,rgba(255,255,255,.12));overflow:hidden}' +
    '\n.ws-bar i{display:block;height:100%;border-radius:3px}' +
    '\n.ws-go{display:inline-block;margin-top:2px;font:600 13px Inter,sans-serif;color:var(--blue,#8EADD2);text-decoration:none}' +
    '\n.ws-go:hover{text-decoration:underline}';
  function weakSpots() {
    if (app.querySelector('.ws')) return;
    var by = {};
    questions.forEach(function (q) {
      if (!q.topic || q.verified === false) return;
      var t = q.topic, name = TNAMES[t];
      if (!name && /^M\d/.test(t)) { t = t.split('.')[0]; name = TNAMES[t]; }
      if (!name) return;
      var b = by[t] || (by[t] = { code: q.topic, name: name, n: 0, ok: 0, miss: {} });
      b.n++;
      if (state.answers[q.id] === q.correct) b.ok++;
      else { b.miss[q.topic] = (b.miss[q.topic] || 0) + 1; if (b.miss[q.topic] >= (b.miss[b.code] || 0)) b.code = q.topic; }
    });
    var list = Object.keys(by).map(function (k) { return by[k]; });
    if (list.length < 2) return;
    list.forEach(function (b) { b.p = Math.round(100 * b.ok / b.n); });
    list.sort(function (a, b) { return a.p - b.p || b.n - a.n; });
    var weak = list.filter(function (b) { return b.p < 100; });
    function col(p) { return p < 50 ? 'var(--danger,#DE8B8B)' : p < 75 ? '#E0A82E' : 'var(--ok,#7DC3A0)'; }
    var box = document.createElement('div'); box.className = 'ws';
    var h = '<h3>Your weak spots in this test</h3>';
    if (!weak.length) h += '<p>No mistakes in any topic. Try a harder test.</p>';
    else h += '<p>Topics sorted from weakest. Train the first one with similar questions.</p>';
    h += list.map(function (b, i) {
      var link = i < 3 && b.p < 100 && /^(MC|CON|ASM|FLAW|WKN|STR|EF|PRIN|PAR|PS)$|^M\d+\.\d+$/.test(b.code)
        ? '<a class="ws-go" href="topics.html?t=' + encodeURIComponent(b.code) + '">Train this topic →</a>' : '';
      return '<div class="ws-row"><span>' + b.name + '</span><b>' + b.ok + '/' + b.n + '</b>' +
        '<div class="ws-bar"><i style="width:' + Math.max(b.p, 3) + '%;background:' + col(b.p) + '"></i></div>' + link + '</div>';
    }).join('');
    box.innerHTML = h;
    var grid = app.querySelector('.stat-grid');
    if (grid) grid.insertAdjacentElement('afterend', box); else app.insertBefore(box, app.firstChild);
  }
  /* under a wrong maths answer: practise the formulas that topic uses (formula-topics.js) */
  function formulaLinks(items) {
    if (page.indexOf('crit-') === 0 || items.length !== questions.length) return;
    function add() {
      var map = window.PREPLINE_TOPIC_FORMULAS || {};
      items.forEach(function (it, i) {
        var q = questions[i];
        if (!it.querySelector('.mark.no') || !q.topic || !map[q.topic] || it.querySelector('.fx-go')) return;
        var a = document.createElement('a'); a.className = 'fx-go'; a.href = 'formulas.html#topic=' + encodeURIComponent(q.topic);
        a.textContent = 'Practise the formulas for this topic →';
        a.style.cssText = 'display:inline-block;margin-top:8px;font:600 13px Inter,sans-serif;color:var(--blue,#8EADD2);text-decoration:none';
        it.appendChild(a);
      });
    }
    if (window.PREPLINE_TOPIC_FORMULAS) return add();
    var sc = document.createElement('script'); sc.src = 'formula-topics.js?v=9b03f237'; sc.onload = add; document.body.appendChild(sc);
  }
  function enhanceResults() {
    var items = [].filter.call(app.querySelectorAll('.review-item'), function (it) { return it.querySelector('.mark'); });
    items = items.filter(function (it) { return it.style.flexDirection === 'column'; });
    var rn = document.querySelector('.resume'); if (rn) rn.remove();
    try { weakSpots(); } catch (e) {}
    if (!items.length || app.querySelector('.rv-filter')) return;
    var wrong = items.filter(function (it) { return it.querySelector('.mark.no'); });
    items.forEach(function (it) {
      var sp = it.querySelector('div > span:first-child');
      if (!sp) return;
      sp.classList.add('rv-q');
      if (sp.scrollHeight <= sp.clientHeight + 4) { sp.classList.remove('rv-q'); return; }
      var more = document.createElement('button'); more.type = 'button'; more.className = 'rv-more'; more.textContent = 'Show full question';
      sp.parentNode.insertAdjacentElement('afterend', more);
      function open() { sp.classList.add('open'); more.remove(); }
      sp.addEventListener('click', open); more.onclick = open;
    });
    formulaLinks(items);
    try { confResults(items); } catch (e) {}
    var bar = document.createElement('div'); bar.className = 'rv-filter';
    bar.innerHTML = '<button type="button" class="on" data-f="all">All questions ' + items.length + '</button>' +
      '<button type="button" data-f="no">Only mistakes ' + wrong.length + '</button>';
    items[0].parentNode.insertBefore(bar, items[0]);
    bar.onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      [].forEach.call(bar.children, function (x) { x.classList.toggle('on', x === b); });
      var only = b.getAttribute('data-f') === 'no';
      items.forEach(function (it) { it.style.display = only && !it.querySelector('.mark.no') ? 'none' : ''; });
    };
    // open on the mistakes: that is what a student reviews first (all-wrong or all-right: nothing to filter)
    if (wrong.length && wrong.length < items.length) bar.children[1].click();
  }

  /* ---------- how sure: Sure / Not sure / Guessed; unsure right answers go to the mistakes deck (stage15.sql) ---------- */
  var CONF_ON = !ROOM_CODE && !EXAM && !partial, CKEY = 'prepline-conf:' + page, CONF = {};
  try { CONF = JSON.parse(localStorage.getItem(CKEY) || '{}'); } catch (e) {}
  css.textContent += '\n.conf{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:12px 0 0;font-size:12.5px;color:#858C97}' +
    '\n.conf button{background:none;border:1px solid rgba(255,255,255,.16);color:#A6ADB8;border-radius:99px;padding:4px 11px;font:600 12px Inter,sans-serif;cursor:pointer}' +
    '\n.conf button.on{border-color:#9DB8DC;color:#9DB8DC;background:rgba(157,184,220,.1)}' +
    '\nhtml[data-theme=light] .conf button{border-color:#D3D0C8;color:#4E545E}html[data-theme=light] .conf button.on{border-color:#3D63A3;color:#3D63A3;background:#EEF2F9}' +
    '\n.why-row{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;align-items:center;font-size:12.5px;color:#858C97}' +
    '\n.why-row button{background:none;border:1px solid rgba(255,255,255,.16);color:#A6ADB8;border-radius:99px;padding:3px 10px;font:600 12px Inter,sans-serif;cursor:pointer}' +
    '\n.why-row button.on{border-color:#DE8B8B;color:#DE8B8B}' +
    '\nhtml[data-theme=light] .why-row button{border-color:#D3D0C8;color:#4E545E}' +
    '\n.guess-tag{display:inline-block;margin-top:8px;font:600 12px Inter,sans-serif;color:#D6B672}' +
    '\n.why-sum{border:1px solid var(--glass-line,rgba(255,255,255,.14));border-radius:10px;padding:12px 16px;margin:0 0 14px;font-size:13.5px}' +
    '\n.why-sum b{font-family:"IBM Plex Mono",monospace}';
  var CLAB = { s: 'Sure', u: 'Not sure', g: 'Guessed' };
  function confUI() {
    if (!CONF_ON || state.finished) return;
    var q = questions[state.idx];
    if (!q || state.answers[q.id] === undefined || app.querySelector('.conf')) return;
    var opts = app.querySelector('.options'); if (!opts) return;
    var d = document.createElement('div'); d.className = 'conf';
    d.innerHTML = '<span>How sure are you?</span>' + ['s', 'u', 'g'].map(function (k) {
      return '<button type="button" data-c="' + k + '" class="' + (CONF[q.id] === k ? 'on' : '') + '">' + CLAB[k] + '</button>';
    }).join('');
    opts.insertAdjacentElement('afterend', d);
    d.onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      CONF[q.id] = b.getAttribute('data-c');
      try { localStorage.setItem(CKEY, JSON.stringify(CONF)); } catch (e) {}
      [].forEach.call(d.querySelectorAll('button'), function (x) { x.classList.toggle('on', x === b); });
    };
  }
  (function () {
    var f = window.finish;
    if (typeof f !== 'function' || !CONF_ON) return;
    window.finish = function () {
      var was = state.finished, r = f.apply(this, arguments);
      if (!was && state.finished) {
        var ids = questions.filter(function (q) { return state.answers[q.id] === q.correct && (CONF[q.id] === 'u' || CONF[q.id] === 'g'); })
          .map(function (q) { return q.id; });
        try { localStorage.removeItem(CKEY); } catch (e) {}
        if (ids.length && window.preplineSupa) window.preplineSupa.rpc('deck_add', { p_mock: page, p_ids: ids }).then(function () {}, function () {});
      }
      return r;
    };
  })();

  /* ---------- results: why each mistake happened (kept on this device) ---------- */
  var WHY = { k: "Didn't know it", c: 'Calculation slip', r: 'Misread the question', t: 'Ran out of time' };
  function whyGet() { try { return JSON.parse(localStorage.getItem('prepline:why-wrong') || '{}'); } catch (e) { return {}; } }
  function whySum(box) {
    var all = whyGet(), n = {};
    Object.keys(all).forEach(function (p) { Object.keys(all[p]).forEach(function (id) { var w = all[p][id]; n[w] = (n[w] || 0) + 1; }); });
    var keys = Object.keys(n).sort(function (a, b) { return n[b] - n[a]; });
    box.innerHTML = keys.length
      ? 'What costs you marks, across your tests: ' + keys.map(function (k) { return WHY[k] + ' <b>' + n[k] + '</b>'; }).join(' · ') +
        (keys[0] === 'c' ? '. Check each calculation once before you pick an answer.' : keys[0] === 't' ? '. Skip a hard question early and come back to it.' :
         keys[0] === 'r' ? '. Underline what the question actually asks.' : '. Train your weakest topics below.')
      : 'Tap why you got each mistake wrong. After a few tests you will see what costs you the most marks.';
  }
  function confResults(items) {
    if (items.length !== questions.length || app.querySelector('.why-sum')) return;
    var all = whyGet(), mine = all[page] || (all[page] = {}), any = false;
    var sum = document.createElement('div'); sum.className = 'why-sum';
    items.forEach(function (it, i) {
      var q = questions[i];
      if (q.verified === false) return;
      var right = state.answers[q.id] === q.correct;
      if (right && (CONF[q.id] === 'u' || CONF[q.id] === 'g')) {
        it.insertAdjacentHTML('beforeend', '<span class="guess-tag">' + CLAB[CONF[q.id]] + ' — added to your mistakes deck to check again</span>');
      }
      if (!right && state.answers[q.id] !== undefined) {
        any = true;
        var row = document.createElement('div'); row.className = 'why-row';
        row.innerHTML = '<span>Why?</span>' + Object.keys(WHY).map(function (k) {
          return '<button type="button" data-w="' + k + '" class="' + (mine[q.id] === k ? 'on' : '') + '">' + WHY[k] + '</button>';
        }).join('');
        it.appendChild(row);
        row.onclick = function (e) {
          var b = e.target.closest('button'); if (!b) return;
          var cur = whyGet(); cur[page] = cur[page] || {}; cur[page][q.id] = b.getAttribute('data-w');
          try { localStorage.setItem('prepline:why-wrong', JSON.stringify(cur)); } catch (e) {}
          [].forEach.call(row.querySelectorAll('button'), function (x) { x.classList.toggle('on', x === b); });
          whySum(sum);
        };
      }
    });
    if (!any) return;
    whySum(sum);
    items[0].parentNode.insertBefore(sum, items[0]);
  }

  decorate(); updateMap(); tick();
  if (state.finished) enhanceResults();
  lastSig = sig();   // the engine already drew the first question before this script loaded
})();

/* official explanations under each answer on the results screen (answers.js) */
(function () {
  if (typeof questions === 'undefined' || document.querySelector('script[src^="answers.js"]')) return;
  var s = document.createElement('script'); s.src = 'answers.js?v=171385f6'; document.body.appendChild(s);
})();

/* explanations written by students on the results screen (explain.js) */
(function () {
  if (typeof questions === 'undefined' || document.querySelector('script[src^="explain.js"]')) return;
  var s = document.createElement('script'); s.src = 'explain.js?v=2d970f80'; document.body.appendChild(s);
})();

/* Russian hints for tricky English words in Fast mode and on results (glossary.js) */
(function () {
  if (typeof questions === 'undefined' || document.querySelector('script[src^="glossary.js"]')) return;
  var s = document.createElement('script'); s.src = 'glossary.js?v=547ef1b8'; document.body.appendChild(s);
})();

/* drawing, zoom and full-screen figures (draw.js) */
(function () {
  if (typeof questions === 'undefined' || document.querySelector('script[src^="draw.js"]')) return;
  var s = document.createElement('script'); s.src = 'draw.js?v=779c4d12'; document.body.appendChild(s);
})();

/* answer image questions by tapping the option on the picture (tapmap.js + option-map.json) */
(function () {
  if (typeof questions === 'undefined' || document.querySelector('script[src^="tapmap.js"]')) return;
  var s = document.createElement('script'); s.src = 'tapmap.js?v=af2377a4'; document.body.appendChild(s);
})();

/* where this test's questions come from, under the title (catalog from tests.js) */
(function () {
  if (typeof questions === 'undefined') return;
  var page = (location.pathname.split('/').pop() || '').replace('.html', '');
  function credit(t) {
    var src = (t && t.src) || '';
    if (t && t.group === 'Shyn originals') return '© Shyn · original questions';
    if (/BMAT|TSA|IMAT/i.test(src) || /^crit-[1-5]$/.test(page)) return 'Past-paper questions © Cambridge University Press & Assessment';
    if (/Kiseki/i.test(src)) return 'Questions © Kiseki';
    if (/^diagnostic-/.test(page)) return '';
    return 'Questions from publicly shared practice materials · rights belong to their authors';
  }
  function show() {
    var t = (window.PREPLINE_TESTS || []).filter(function (x) { return x.id === page; })[0];
    var text = credit(t), h = document.querySelector('.wrap h2');
    if (!text || !h || document.querySelector('.pl-credit')) return;
    var d = document.createElement('div');
    d.className = 'pl-credit';
    d.style.cssText = 'margin:-12px 0 16px;font:12.5px/1.5 Inter,system-ui,sans-serif;color:var(--text,#858C97);opacity:.75';
    d.innerHTML = text.replace(/&/g, '&amp;').replace(/</g, '&lt;') + ' · <a href="copyright.html" style="color:inherit">Rights holders</a>';
    if (window.innerWidth <= 780) { d.style.margin = '22px 0 0'; h.parentNode.appendChild(d); }
    else h.parentNode.insertBefore(d, h.nextSibling);
  }
  if (window.PREPLINE_TESTS) return show();
  var s = document.createElement('script'); s.src = 'tests.js?v=44b405bc'; s.onload = show; document.body.appendChild(s);
})();
