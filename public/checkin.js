/* Good Rec check-in. The roster holds other people's names and this site has no
   login yet, so it stays in this browser and is never sent to /api/state.
   Move it to the server only once the tab is locked to the group. */
(function () {
  'use strict';
  var KEY = 'footy-goodrec', G = { title: '', players: [] }, pasting = false, sureClear = false, removing = false;
  try { var raw = JSON.parse(localStorage.getItem(KEY)); if (raw && Array.isArray(raw.players)) G = raw; } catch (e) {}

  function keep() { try { localStorage.setItem(KEY, JSON.stringify(G)); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function clock(t) { return new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); }
  function paint() { var el = document.getElementById('gr'); if (el) el.outerHTML = view(); }
  function parse(text) {
    return text.split(/[\n,]+/).map(function (x) { return x.replace(/^[\s\-*\d.)]+/, '').trim(); }).filter(function (x) {
      return x && !/^(players|game full|leave game|back)$/i.test(x) && /[^\d\/\s]/.test(x);
    });
  }
  function addNames(names) {
    var n = 0;
    names.forEach(function (name) {
      name = name.slice(0, 40);
      if (G.players.some(function (p) { return p.name.toLowerCase() === name.toLowerCase(); })) return;
      G.players.push({ name: name, at: 0 }); n++;
    });
    keep(); return n;
  }

  function pasteBox() {
    return '<div class="panel gr-box"><label class="flabel" for="gr-list">Player list, one name per line</label>' +
      '<textarea id="gr-list" rows="8" placeholder="Paste names here"></textarea>' +
      '<div class="row"><button class="btn primary" data-gr="addlist">Add players</button>' +
      (G.players.length ? '<button class="btn" data-gr="cancel">Cancel</button>' : '') + '</div></div>';
  }
  function view() {
    var total = G.players.length, here = G.players.filter(function (p) { return p.at; }).length;
    var order = G.players.map(function (p, i) { return { p: p, i: i }; }).sort(function (a, b) {
      return (a.p.at ? 1 : 0) - (b.p.at ? 1 : 0) || a.p.name.localeCompare(b.p.name);
    });
    var rows = order.map(function (x) {
      var on = !!x.p.at;
      return '<button class="gr-row' + (on ? ' on' : '') + (removing ? ' rm' : '') + '" data-gr="' + (removing ? 'remove' : 'toggle') + '" data-i="' + x.i + '"' + (removing ? '' : ' aria-pressed="' + on + '"') + '>' +
        '<span class="gr-tick" aria-hidden="true">' + (removing ? '&times;' : on ? '&#10003;' : '') + '</span><span class="gr-name">' + esc(x.p.name) + '</span>' +
        '<span class="gr-at">' + (removing ? 'Remove' : on ? clock(x.p.at) : 'Check in') + '</span></button>';
    }).join('');
    return '<section id="gr" class="gr">' +
      '<div class="panel gr-head"><input id="gr-title" class="gr-title" value="' + esc(G.title) + '" placeholder="Good Rec game (time, field)" aria-label="Game name" maxlength="60">' +
      '<div class="gr-count"><b>' + here + '</b><span>of ' + total + ' here</span><span class="gr-left">' + (total && here === total ? 'Everyone is here' : total ? (total - here) + ' missing' : '') + '</span></div>' +
      '<div class="gr-bar"><i style="width:' + (total ? here / total * 100 : 0) + '%"></i></div></div>' +
      (pasting || !total ? pasteBox() : '<div class="gr-list">' + rows + '</div>') +
      (total && !pasting ? '<form class="gr-add" id="gr-form"><input id="gr-one" placeholder="Add a walk-up" aria-label="Add a walk-up" maxlength="40"><button class="btn primary">Add</button></form>' +
        '<div class="row gr-tools"><button class="btn small" data-gr="paste">Paste list</button><button class="btn small" data-gr="rm">' + (removing ? 'Done removing' : 'Remove players') + '</button>' +
        '<button class="btn small danger" data-gr="clear">' + (sureClear ? 'Tap again to clear all' : 'New game') + '</button></div>' : '') +
      '<div class="hint">Saved on this phone only. Other people who open the site cannot see this list.</div></section>';
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-gr]'); if (!b) return;
    var a = b.dataset.gr, p = G.players[Number(b.dataset.i)];
    if (a !== 'clear') sureClear = false;
    if (a === 'toggle' && p) p.at = p.at ? 0 : Date.now();
    else if (a === 'remove' && p) { G.players.splice(Number(b.dataset.i), 1); if (!G.players.length) removing = false; }
    else if (a === 'rm') removing = !removing;
    else if (a === 'paste') { pasting = true; removing = false; }
    else if (a === 'cancel') pasting = false;
    else if (a === 'addlist') { addNames(parse(document.getElementById('gr-list').value)); pasting = false; }
    else if (a === 'clear') { if (sureClear) { G = { title: '', players: [] }; sureClear = removing = false; } else sureClear = true; }
    keep(); paint();
  });
  document.addEventListener('input', function (e) { if (e.target.id === 'gr-title') { G.title = e.target.value; keep(); } });
  document.addEventListener('submit', function (e) {
    if (e.target.id !== 'gr-form') return;
    e.preventDefault();
    var name = document.getElementById('gr-one').value.trim(); if (!name) return;
    // A walk-up is standing in front of you, so add them already checked in.
    if (addNames([name])) { G.players[G.players.length - 1].at = Date.now(); keep(); }
    paint();
  });
  // Host-only tab: hidden unless this browser turned it on. Five quick taps on the team name toggle it.
  var HOST = 'footy-host', tab = document.querySelector('[data-tab="goodrec"]'), logo = document.querySelector('.logo'), taps = [];
  function isHost() {
    try { return localStorage.getItem(HOST) === '1'; } catch (e) { return false; }
  }
  // One-time reset, bumped after each game: clear the players and hide the tab again on every device.
  try {
    if (localStorage.getItem('footy-reset') !== '0101') {
      G = { title: '', players: [] };
      localStorage.removeItem(KEY); localStorage.removeItem(HOST); localStorage.setItem('footy-reset', '0101');
    }
  } catch (e) {}
  tab.hidden = !isHost();
  logo.addEventListener('click', function () {
    var now = Date.now(); taps = taps.filter(function (t) { return now - t < 2500; }); taps.push(now);
    if (taps.length < 5) return;
    taps = [];
    var show = tab.hidden;
    try { localStorage.setItem(HOST, show ? '1' : '0'); } catch (e) {}
    tab.hidden = !show;
    document.querySelector('[data-tab="' + (show ? 'goodrec' : 'lineup') + '"]').click();
  });
  window.goodRecView = view;

  // Private load link: /#load=<code>. Each code is applied once per browser, so a reload never re-adds removed players.
  var m = /^#load=([0-9a-f]{32})$/.exec(location.hash), USED = 'footy-loaded', used = '';
  try { used = localStorage.getItem(USED) || ''; } catch (e) {}
  if (m && used !== m[1]) {
    fetch('/api/handoff?code=' + m[1]).then(function (r) { if (!r.ok) throw new Error('expired'); return r.json(); }).then(function (d) {
      addNames(d.names);
      try { localStorage.setItem(USED, m[1]); localStorage.setItem(HOST, '1'); } catch (e) {}
      tab.hidden = false; tab.click(); paint();
    }).catch(function () {
      var t = document.getElementById('toast'); t.textContent = 'This load link has expired.'; t.hidden = false;
      setTimeout(function () { t.hidden = true; }, 4000);
    });
  }
})();
