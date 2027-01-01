/* Good Rec check-in. The roster holds other people's names and this site has no
   login yet, so it stays in this browser and is never sent to /api/state.
   Move it to the server only once the tab is locked to the group. */
(function () {
  'use strict';
  var KEY = 'footy-goodrec', G = { title: '', players: [] }, pasting = false, sureClear = false, removing = false, openId = null;
  var POS = [['D', 'Defense', 'DEF'], ['M', 'Midfield', 'MID'], ['A', 'Attack', 'ATT'], ['L', 'Left side', 'LEFT']];
  try { var raw = JSON.parse(localStorage.getItem(KEY)); if (raw && Array.isArray(raw.players)) G = raw; } catch (e) {}

  function newId() { return Math.random().toString(36).slice(2, 10); }
  function shape(p) { p.id = p.id || newId(); p.pos = p.pos || []; p.grp = p.grp || null; p.team = p.team || 0; return p; }
  G.players.forEach(shape);
  function byId(id) { return G.players.filter(function (p) { return p.id === id; })[0]; }
  function friends(p) { return p.grp ? G.players.filter(function (q) { return q.grp === p.grp && q !== p; }) : []; }
  function link(a, b) {
    var g = a.grp || b.grp || newId(), old = [a.grp, b.grp];
    G.players.forEach(function (p) { if (p === a || p === b || (p.grp && old.indexOf(p.grp) !== -1)) p.grp = g; });
    // Teams already made: bring the friends onto one side.
    if (a.team) G.players.forEach(function (p) { if (p.grp === g && p.team) p.team = a.team; });
  }
  function unlink(p) { var left = friends(p); p.grp = null; if (left.length === 1) left[0].grp = null; }

  // Two even teams: friends move as one unit, then the split with the best position balance wins.
  function makeTeams() {
    var pool = G.players.filter(function (p) { return p.at; });
    if (pool.length < 2) pool = G.players.slice();
    var seen = {}, units = [];
    pool.forEach(function (p) {
      if (!p.grp) units.push([p]);
      else if (!seen[p.grp]) { seen[p.grp] = 1; units.push(pool.filter(function (q) { return q.grp === p.grp; })); }
    });
    var best = null;
    for (var t = 0; t < 3000; t++) {
      var diff = { n: 0, D: 0, M: 0, A: 0, L: 0 }, sides = units.map(function (u) {
        var side = Math.random() < 0.5 ? 1 : -1;
        u.forEach(function (p) {
          diff.n += side;
          var roles = p.pos.filter(function (x) { return x !== 'L'; });
          roles.forEach(function (x) { diff[x] += side / roles.length; });
          if (p.pos.indexOf('L') !== -1) diff.L += side;
        });
        return side;
      });
      var score = Math.abs(diff.n) * 100 + (Math.abs(diff.D) + Math.abs(diff.M) + Math.abs(diff.A)) * 3 + Math.abs(diff.L) * 2;
      if (!best || score < best.score) best = { score: score, sides: sides };
    }
    G.players.forEach(function (p) { p.team = 0; });
    units.forEach(function (u, i) { u.forEach(function (p) { p.team = best.sides[i] === 1 ? 1 : 2; }); });
  }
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
      G.players.push(shape({ name: name, at: 0 })); n++;
    });
    keep(); return n;
  }

  function pasteBox() {
    return '<div class="panel gr-box"><label class="flabel" for="gr-list">Player list, one name per line</label>' +
      '<textarea id="gr-list" rows="8" placeholder="Paste names here"></textarea>' +
      '<div class="row"><button class="btn primary" data-gr="addlist">Add players</button>' +
      (G.players.length ? '<button class="btn" data-gr="cancel">Cancel</button>' : '') + '</div></div>';
  }
  function tags(p) {
    var t = POS.filter(function (x) { return p.pos.indexOf(x[0]) !== -1; }).map(function (x) { return '<i>' + x[2] + '</i>'; }).join('');
    var f = friends(p);
    return t || f.length ? '<span class="gr-tags">' + t + (f.length ? '<em>with ' + f.map(function (q) { return esc(q.name); }).join(', ') + '</em>' : '') + '</span>' : '';
  }
  function detail(p) {
    var f = friends(p), others = G.players.filter(function (q) { return q !== p && f.indexOf(q) === -1; }).sort(function (a, b) { return a.name.localeCompare(b.name); });
    return '<div class="gr-detail"><div class="flabel">Preferred position</div><div class="gr-chips">' + POS.map(function (x) {
      var on = p.pos.indexOf(x[0]) !== -1;
      return '<button class="gr-chip' + (on ? ' on' : '') + '" data-gr="pos" data-id="' + p.id + '" data-v="' + x[0] + '" aria-pressed="' + on + '">' + x[1] + '</button>';
    }).join('') + '</div><label class="flabel" for="gr-friend">Here with a friend</label>' +
      (f.length ? '<div class="gr-with">With ' + f.map(function (q) { return esc(q.name); }).join(', ') + '<button class="btn small" data-gr="unlink" data-id="' + p.id + '">Not together</button></div>' : '') +
      '<select id="gr-friend" data-id="' + p.id + '"><option value="">' + (f.length ? 'Add another friend' : 'No friend, tap to choose') + '</option>' +
      others.map(function (q) { return '<option value="' + q.id + '">' + esc(q.name) + '</option>'; }).join('') + '</select></div>';
  }
  function teamsView() {
    var any = G.players.some(function (p) { return p.team; }), here = G.players.filter(function (p) { return p.at; });
    var col = function (n) {
      var list = G.players.filter(function (p) { return p.team === n; }).sort(function (a, b) { return String(a.grp || '~').localeCompare(String(b.grp || '~')) || a.name.localeCompare(b.name); });
      return '<div class="gr-team"><h3>Team ' + n + '<span>' + list.length + '</span></h3>' + list.map(function (p) {
        return '<button data-gr="swap" data-id="' + p.id + '" aria-label="Move ' + esc(p.name) + ' to team ' + (3 - n) + '"><b>' + esc(p.name) + '</b>' + tags(p) + '</button>';
      }).join('') + '</div>';
    };
    var late = any ? here.filter(function (p) { return !p.team; }) : [];
    return '<div class="panel gr-teams"><div class="gr-teamhead"><h2>Teams</h2><button class="btn ' + (any ? 'small' : 'primary') + '" data-gr="teams">' + (any ? 'Mix again' : 'Make teams') + '</button></div>' +
      (any ? '<div class="gr-cols">' + col(1) + col(2) + '</div>' + (late.length ? '<div class="gr-late">Arrived after teams were made: ' + late.map(function (p) { return esc(p.name); }).join(', ') + '<br>Tap Mix again to add them.</div>' : '') +
        '<div class="hint">Tap a player to move them to the other team. Friends move together.</div>'
        : '<div class="hint">' + (here.length > 1 ? 'Splits the ' + here.length + ' players here' : 'Nobody is checked in yet, so this splits the whole list') + ' into two even teams. Friends stay together and positions are balanced.</div>') + '</div>';
  }
  function view() {
    var total = G.players.length, here = G.players.filter(function (p) { return p.at; }).length;
    // The player being edited keeps their place, so the list does not jump away after a check-in.
    function done(p) { return p.at && p.id !== openId ? 1 : 0; }
    var order = G.players.slice().sort(function (a, b) { return done(a) - done(b) || a.name.localeCompare(b.name); });
    var rows = order.map(function (p) {
      var on = !!p.at, open = p.id === openId && !removing;
      if (removing) return '<button class="gr-row rm" data-gr="remove" data-id="' + p.id + '"><span class="gr-tick" aria-hidden="true">&times;</span><span class="gr-name">' + esc(p.name) + '</span><span class="gr-at">Remove</span></button>';
      return '<div class="gr-item' + (on ? ' on' : '') + (open ? ' open' : '') + '"><div class="gr-line">' +
        '<button class="gr-row' + (on ? ' on' : '') + '" data-gr="toggle" data-id="' + p.id + '" aria-pressed="' + on + '">' +
        '<span class="gr-tick" aria-hidden="true">' + (on ? '&#10003;' : '') + '</span><span class="gr-name">' + esc(p.name) + tags(p) + '</span>' +
        '<span class="gr-at">' + (on ? clock(p.at) : 'Check in') + '</span></button>' +
        '<button class="gr-more" data-gr="open" data-id="' + p.id + '" aria-expanded="' + open + '" aria-label="Position and friends for ' + esc(p.name) + '">' + (open ? 'Done' : 'Edit') + '</button></div>' +
        (open ? detail(p) : '') + '</div>';
    }).join('');
    return '<section id="gr" class="gr">' +
      '<div class="panel gr-head"><input id="gr-title" class="gr-title" value="' + esc(G.title) + '" placeholder="Good Rec game (time, field)" aria-label="Game name" maxlength="60">' +
      '<div class="gr-count"><b>' + here + '</b><span>of ' + total + ' here</span><span class="gr-left">' + (total && here === total ? 'Everyone is here' : total ? (total - here) + ' missing' : '') + '</span></div>' +
      '<div class="gr-bar"><i style="width:' + (total ? here / total * 100 : 0) + '%"></i></div></div>' +
      (pasting || !total ? pasteBox() : '<div class="gr-list">' + rows + '</div>') +
      (total > 1 && !pasting && !removing ? teamsView() : '') +
      (total && !pasting ? '<form class="gr-add" id="gr-form"><input id="gr-one" placeholder="Add a walk-up" aria-label="Add a walk-up" maxlength="40"><button class="btn primary">Add</button></form>' +
        '<div class="row gr-tools"><button class="btn small" data-gr="paste">Paste list</button><button class="btn small" data-gr="rm">' + (removing ? 'Done removing' : 'Remove players') + '</button>' +
        '<button class="btn small danger" data-gr="clear">' + (sureClear ? 'Tap again to clear all' : 'New game') + '</button></div>' : '') +
      '<div class="hint">Saved on this phone only. Other people who open the site cannot see this list.</div></section>';
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-gr]'); if (!b) return;
    var a = b.dataset.gr, p = byId(b.dataset.id);
    if (a !== 'clear') sureClear = false;
    if (a === 'toggle' && p) { p.at = p.at ? 0 : Date.now(); openId = p.at ? p.id : null; if (!p.at) p.team = 0; }
    else if (a === 'open' && p) openId = openId === p.id ? null : p.id;
    else if (a === 'pos' && p) { var k = p.pos.indexOf(b.dataset.v); if (k === -1) p.pos.push(b.dataset.v); else p.pos.splice(k, 1); }
    else if (a === 'unlink' && p) unlink(p);
    else if (a === 'teams') { makeTeams(); openId = null; }
    else if (a === 'swap' && p) { var to = 3 - p.team; friends(p).concat([p]).forEach(function (q) { if (q.team) q.team = to; }); }
    else if (a === 'remove' && p) { unlink(p); G.players.splice(G.players.indexOf(p), 1); if (!G.players.length) removing = false; }
    else if (a === 'rm') { removing = !removing; openId = null; }
    else if (a === 'paste') { pasting = true; removing = false; }
    else if (a === 'cancel') pasting = false;
    else if (a === 'addlist') { addNames(parse(document.getElementById('gr-list').value)); pasting = false; }
    else if (a === 'clear') { if (sureClear) { G = { title: '', players: [] }; sureClear = removing = false; } else sureClear = true; }
    keep(); paint();
  });
  document.addEventListener('input', function (e) { if (e.target.id === 'gr-title') { G.title = e.target.value; keep(); } });
  document.addEventListener('change', function (e) {
    if (e.target.id !== 'gr-friend') return;
    var a = byId(e.target.dataset.id), b = byId(e.target.value);
    if (a && b) { link(a, b); keep(); paint(); }
  });
  document.addEventListener('submit', function (e) {
    if (e.target.id !== 'gr-form') return;
    e.preventDefault();
    var name = document.getElementById('gr-one').value.trim(); if (!name) return;
    // A walk-up is standing in front of you, so add them already checked in.
    if (addNames([name])) { var w = G.players[G.players.length - 1]; w.at = Date.now(); openId = w.id; keep(); }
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
