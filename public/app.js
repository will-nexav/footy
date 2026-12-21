// footy: 7v7 lineup, members and tactics. Vanilla JS, shared state via /api/state.
(function () {
  'use strict';

  // ---------- constants ----------
  var POS = ['GK', 'LCB', 'CB', 'RCB', 'CDM', 'LM', 'RM', 'CF'];
  var OLD_POS = { GK: ['GK'], DEF: ['LCB', 'RCB'], MID: ['CDM'], WIDE: ['LM', 'RM'], FWD: ['CF'], LCM: ['CDM'], RCM: ['CDM'] };
  var ACTIVE_FORMS = ['231'];
  var FORMS = {
    '231': { label: '2-3-1', roles: ['GK', 'LCB', 'RCB', 'LM', 'CDM', 'RM', 'CF'], xy: [[50, 88], [30, 68], [70, 68], [17, 44], [50, 47], [83, 44], [50, 17]] },
    '321': { label: '3-2-1', roles: ['GK', 'LCB', 'CB', 'RCB', 'CDM', 'CDM', 'CF'], xy: [[50, 88], [18, 67], [50, 70], [82, 67], [32, 44], [68, 44], [50, 17]] }
  };
  var PLAY_TYPES = [['longthrow', 'Long Throw'], ['buildup', 'Build Up'], ['defense', 'Defense'], ['longkick', 'Long Kick']];
  var VARIANTS = { buildup: [['buildup', 'Via CDM'], ['buildupGK', 'Via GK'], ['buildupR', 'Mirror']], longkick: [['longkick', 'Flick on'], ['longkickL', 'Lay off']] };
  var BOARD_ROLES = ['GK', 'LCB', 'RCB', 'LM', 'CDM', 'RM', 'CF'];
  function baseOf(t) { for (var k in VARIANTS) { if (VARIANTS[k].some(function (v) { return v[0] === t; })) return k; } return t; }
  var MOVE_MS = 1400;
  var HOLD_MS = 700;

  function st(text, pos, ball, opp, swaps) { var o = { text: text, pos: pos, ball: ball }; if (opp) o.opp = opp; if (swaps) o.swaps = swaps; return o; }
  // Player order on the tactics board matches lineup slot order: GK, back line, midfield, forward.
  function mirrorSteps(steps, texts) {
    var m = function (q) { return [q[0], 68 - q[1]]; };
    return steps.map(function (s, i) {
      var p = s.pos;
      var o = { text: texts[i], pos: [m(p[0]), m(p[2]), m(p[1]), m(p[5]), m(p[4]), m(p[3]), m(p[6])], ball: m(s.ball) };
      if (s.opp) o.opp = s.opp.map(m);
      return o;
    });
  }
  // Board order (2-3-1): GK, LCB, RCB, LM, CDM, RM, CF. Opponents: GK, two backs, wide, center, wide, striker.
  function seedPlays() {
    var o0 = [[101, 34], [78, 22], [78, 46], [54, 14], [52, 34], [54, 54], [36, 34]];
    var start = [[4, 34], [14, 7], [14, 61], [40, 8], [30, 34], [46, 60], [62, 34]];
    var toLcb = [[4, 34], [14, 9], [14, 60], [36, 6], [30, 32], [46, 60], [62, 32]];
    var oPress = [[101, 34], [70, 22], [70, 44], [38, 14], [42, 30], [50, 50], [21, 13]];
    var viaCdm = [
      st('GK has it. LCB and RCB go wide. CDM stays central and shows for it as the passing lane.', start, [5, 34], o0),
      st('GK to LCB. CDM stays central as the lane through the middle. If he is covered, back to the GK.', toLcb, [14, 9], oPress),
      st('LCB plays into the CDM in the middle. CDM is set to turn and switch it.', [[4, 34], [16, 9], [16, 59], [60, 6], [30, 33], [48, 60], [64, 32]], [30, 33], [[101, 34], [70, 22], [70, 44], [32, 16], [40, 32], [48, 48], [22, 16]]),
      st('CDM turns and switches it wide to the RCB.', [[6, 34], [18, 10], [20, 59], [64, 7], [32, 33], [50, 60], [66, 34]], [20, 59], [[101, 34], [66, 26], [68, 44], [34, 18], [38, 32], [44, 46], [26, 28]]),
      st('RCB plays into the RM. CDM stays central. RM looks for the CF down the line, or back to the CDM.', [[8, 34], [22, 12], [24, 57], [70, 10], [44, 34], [52, 60], [70, 50]], [52, 60], [[101, 34], [64, 30], [64, 48], [36, 21], [48, 32], [46, 56], [30, 30]]),
      st('RM plays the CF down the line. LM attacks the box, CDM pushes up behind.', [[10, 34], [26, 14], [30, 56], [82, 14], [66, 36], [70, 61], [88, 61]], [88, 61], [[101, 34], [86, 40], [82, 52], [62, 16], [62, 34], [68, 56], [36, 30]]),
      st('CF crosses: LM at the back post, or the CDM crashing in at the edge of the box.', [[10, 34], [28, 16], [32, 54], [96, 22], [86, 34], [78, 58], [94, 62]], [96, 22], [[101, 34], [94, 36], [92, 50], [90, 18], [80, 34], [84, 58], [40, 32]])
    ];
    var ltStart = [[16, 34], [94, 30], [84, 61], [92, 12], [84, 30], [80, 52], [96, 44]];
    var ltIn = [[18, 34], [95, 33], [84, 60], [95, 18], [85, 31], [92, 52], [97, 41]];
    return {
      longthrow: {
        title: 'The Rory Delap', note: 'RM throws from off the pitch with a run up. CF at the front post, RCB crashes the middle, LM crashes the back post, CDM on the rebound. LCB stays back.',
        steps: [
          st('RM sets up off the pitch, back and wide, for a diagonal run up. CF at the front post, RCB starts outside the box, LM wide on the far side, CDM at the edge. LCB stays back.', [[16, 34], [50, 34], [82, 40], [90, 12], [84, 30], [73, 72.6], [100, 41]], [74, 72.6]),
          st('RM runs up diagonally to the line and launches it into the box. CF attacks the front post, RCB crashes the middle, LM crashes the back post.', [[18, 34], [52, 34], [95, 35], [97, 24], [85, 31], [84, 69.2], [101, 40]], [99, 38]),
          st('Flicked on or missed: LM finishes at the back post, RCB follows in through the middle.', [[18, 34], [52, 34], [98, 34], [101, 29], [86, 31], [84, 64], [101, 40]], [102, 29]),
          st('Cleared or blocked: CDM is at the edge for the rebound.', [[18, 34], [52, 34], [97, 35], [100, 28], [86, 31], [84, 62], [100, 40]], [87, 30])
        ]
      },
      buildup: { title: 'Build up via CDM', note: 'CBs go wide, back to the GK as needed. CDM stays central as the passing lane. Switch it to the RM, who looks for the CF down the line or back to the CDM. CF crosses for the LM or the CDM crashing in.', steps: viaCdm },
      buildupGK: {
        title: 'Build up via GK', note: 'CBs wide, back to the GK as needed. GK never dribbles. If their attackers follow our CBs wide, the GK plays straight into the CDM through the middle.',
        steps: [
          st('GK has it. Both CBs go wide, CDM central.', start, [5, 34], o0),
          st('GK to LCB. He is pressed and the CDM is covered.', toLcb, [14, 9], [[101, 34], [70, 22], [70, 44], [38, 14], [34, 30], [50, 50], [19, 12]]),
          st('LCB plays it back to the GK.', [[4, 34], [16, 9], [16, 60], [38, 6], [30, 33], [48, 60], [64, 32]], [5, 34], [[101, 34], [70, 22], [70, 44], [32, 14], [34, 31], [48, 50], [19, 14]]),
          st('Their attackers follow our CBs wide. The middle opens up: GK stays put and plays it straight into the CDM.', [[4, 34], [15, 8], [15, 60], [40, 6], [30, 32], [50, 60], [64, 34]], [30, 32], [[101, 34], [70, 22], [70, 44], [32, 14], [42, 26], [20, 55], [19, 13]]),
          st('CDM turns and plays the RM. RM looks for the CF down the line, or back to the CDM.', [[6, 34], [20, 12], [22, 58], [62, 8], [40, 34], [56, 60], [68, 36]], [56, 60], [[101, 34], [66, 26], [68, 44], [38, 18], [44, 30], [30, 52], [26, 20]])
        ]
      },
      buildupR: {
        title: 'Build up via CDM (mirror)', note: 'Same idea, starting on the right.',
        steps: mirrorSteps(viaCdm, [
          'GK has it. RCB and LCB go wide. CDM stays central and shows for it as the passing lane.',
          'GK to RCB. CDM stays central as the lane through the middle. If he is covered, back to the GK.',
          'RCB plays into the CDM in the middle. CDM is set to turn and switch it.',
          'CDM turns and switches it wide to the LCB.',
          'LCB plays into the LM. CDM stays central. LM looks for the CF down the line, or back to the CDM.',
          'LM plays the CF down the line. RM attacks the box, CDM pushes up behind.',
          'CF crosses: RM at the back post, or the CDM crashing in at the edge of the box.'
        ])
      },
      defense: {
        title: 'Man to man', note: '1. Stay in shape, be patient.\n2. Communicate: call out your marker and when to transition.\n3. Touch tight in dangerous positions.\n4. Scout their dangerous players early. Don\'t give them space.',
        pairs: [[1, 6], [3, 3], [4, 4], [5, 5]],
        steps: [
          st('Call out your man. Everyone shouts who they have, so nobody is free and nobody doubles up. Stand behind your man, goal side.', [[4, 34], [33, 32], [28, 40], [48, 14], [50, 33], [48, 54], [68, 34]], [76, 24], [[101, 34], [78, 24], [78, 44], [56, 12], [58, 32], [56, 56], [38, 32]]),
          st('Ball is in their half: wait. Hold our shape a few yards behind your man. CF sits between their CBs. No press yet.', [[4, 34], [30, 31], [26, 40], [44, 15], [46, 33], [44, 53], [70, 34]], [74, 26], [[101, 34], [74, 26], [78, 44], [54, 12], [58, 32], [54, 56], [36, 32]]),
          st('They reach the halfway line: go touch tight. Everyone gets right up on their man, still behind him. CF does not press hard: he jockeys between their CBs and cuts the pass across.', [[4, 34], [32, 32], [27, 41], [49, 15], [52, 33], [49, 53], [63, 35]], [55, 28], [[101, 34], [55, 28], [76, 44], [54, 11], [57.5, 33], [54, 57], [37.5, 31]]),
          st('Don\'t get dragged wide. Their wingers run to the touchline: LM and RM track from the inside, a step behind. CDM stays central on their CM and protects the middle. RCB holds the middle.', [[4, 34], [30, 35], [26, 41], [46, 8], [51, 33], [46, 60], [64, 35]], [56, 27], [[101, 34], [56, 27], [76, 44], [51, 2.5], [57, 33], [51, 65.5], [35.5, 37]])
        ]
      },
      longkick: {
        title: 'Long kick: flick on', note: 'GK to the CF, who flicks it on. RM goes down the line and crosses. LM back post, CDM top of the box.',
        steps: [
          st('GK has it. RM goes wide, LM goes left, CDM comes back.', [[4, 34], [24, 20], [24, 48], [50, 8], [44, 34], [56, 60], [62, 34]], [5, 34]),
          st('GK kicks long to the CF.', [[6, 34], [28, 20], [28, 48], [56, 8], [52, 38], [60, 60], [62, 34]], [62, 34]),
          st('Option 1: CF flicks it on to the RM running wide.', [[8, 34], [32, 20], [32, 48], [60, 10], [56, 38], [72, 60], [64, 34]], [72, 60]),
          st('RM goes down the line. CF and LM attack the box, CDM heads for the top of the box.', [[10, 34], [36, 22], [36, 46], [80, 14], [74, 36], [95, 62], [84, 38]], [95, 62]),
          st('RM crosses it in. LM attacks the back post, CF near post, CDM at the top of the box for the follow through.', [[10, 34], [38, 22], [38, 46], [98, 24], [84, 34], [96, 61], [96, 38]], [99, 26])
        ]
      },
      longkickL: {
        title: 'Long kick: lay off', note: 'GK to the CF. CF pushes it back to the CDM or the LM.',
        steps: [
          st('GK has it. RM goes wide, LM goes left, CDM comes back.', [[4, 34], [24, 20], [24, 48], [50, 8], [44, 34], [56, 60], [62, 34]], [5, 34]),
          st('GK kicks long to the CF.', [[6, 34], [28, 20], [28, 48], [56, 8], [52, 38], [60, 60], [62, 34]], [62, 34]),
          st('Option 2: CF pushes it back to the CDM.', [[8, 34], [32, 20], [32, 48], [58, 9], [53, 38], [64, 58], [63, 33]], [53, 38]),
          st('CDM plays it out to the LM on the left. CF turns and runs.', [[8, 34], [34, 22], [34, 46], [62, 9], [54, 38], [68, 56], [74, 30]], [62, 9])
        ]
      }
    };
  }

  function freshState() {
    return {
      v: 1, seedV: 36,
      members: [],
      lineup: { formation: '231', slots: [null, null, null, null, null, null, null], backups: [null, null, null, null, null, null, null] },
      defaultLineup: null,
      match: { halves: 2, mins: 25 },
      plays: seedPlays()
    };
  }

  // ---------- state + sync ----------
  var S = freshState();
  var ui = {
    tab: 'lineup', sel: null, editId: null, draft: { name: '', num: '', positions: [], foot: 'R', longThrow: false, reserve: false }, confirmRemove: false,
    mode: 'starter',
    mdraft: { id: null, opp: '', date: '', us: 0, them: 0, goals: {}, assists: {} }, mmode: 'goals', confirmGame: false, openGame: null, mvpChange: false, mview: 'ours', openFx: null,
    ptype: 'longthrow', edit: false, full: false,
    anim: { from: 0, prog: 0, playing: false, phase: 'move', t0: 0 }
  };
  var saveTimer = null;
  var LS_KEY = 'footy-state';

  function normalize(d) {
    var base = freshState();
    if (!d || typeof d !== 'object') return base;
    var out = Object.assign(base, d);
    out.plays = Object.assign(seedPlays(), d.plays || {});
    if ((d.seedV || 1) < 3) { var sp = seedPlays(); ['longthrow', 'buildup', 'buildupR', 'longkick'].forEach(function (k) { out.plays[k] = sp[k]; }); out.seedV = 3; }
    if ((out.seedV || 1) < 5) { out.plays.longthrow = seedPlays().longthrow; out.seedV = 5; }
    if ((out.seedV || 1) < 6) { out.plays.buildup = seedPlays().buildup; out.plays.buildupR = seedPlays().buildupR; out.seedV = 6; }
    if ((out.seedV || 1) < 7) { out.plays.longthrow = seedPlays().longthrow; out.seedV = 7; }
    if ((out.seedV || 1) < 8) { out.plays.longthrow = seedPlays().longthrow; out.seedV = 8; }
    if ((out.seedV || 1) < 9) { out.plays.longthrow = seedPlays().longthrow; out.seedV = 9; }
    if ((out.seedV || 1) < 10) { out.plays = seedPlays(); out.seedV = 10; }
    if ((out.seedV || 1) < 11) { var sb = seedPlays(); ['buildup', 'buildupGK', 'buildupR'].forEach(function (k) { out.plays[k] = sb[k]; }); out.seedV = 11; }
    if ((out.seedV || 1) < 12) { var sl = seedPlays(); out.plays.longthrow = sl.longthrow; out.plays.longthrowX = sl.longthrowX; out.seedV = 12; }
    if ((out.seedV || 1) < 13) { out.plays.longthrow = seedPlays().longthrow; delete out.plays.longthrowX; out.seedV = 13; }
    if ((out.seedV || 1) < 14) { var s14 = seedPlays(); ['buildup', 'buildupGK', 'buildupR', 'defense'].forEach(function (k) { out.plays[k] = s14[k]; }); out.seedV = 14; }
    if ((out.seedV || 1) < 15) { var s15 = seedPlays(); ['buildup', 'buildupGK', 'buildupR', 'defense'].forEach(function (k) { out.plays[k] = s15[k]; }); out.seedV = 15; }
    if ((out.seedV || 1) < 16) { out.plays.longthrow = seedPlays().longthrow; out.seedV = 16; }
    if ((out.seedV || 1) < 17) { out.plays.defense = seedPlays().defense; out.seedV = 17; }
    if ((out.seedV || 1) < 18) { out.plays.defense = seedPlays().defense; out.seedV = 18; }
    if ((out.seedV || 1) < 19) { out.plays.longkick = seedPlays().longkick; out.seedV = 19; }
    if ((out.seedV || 1) < 20) { out.plays.defense = seedPlays().defense; out.seedV = 20; }
    if ((out.seedV || 1) < 21) { out.plays.defense = seedPlays().defense; out.seedV = 21; }
    if ((out.seedV || 1) < 22) { out.plays.defense = seedPlays().defense; out.seedV = 22; }
    if ((out.seedV || 1) < 36) {
      if (!(out.matches || []).some(function (m) { return m.forTeam && m.date === '2027-01-13'; })) {
        out.matches = out.matches || [];
        out.matches.push({ id: 'guest-0113', forTeam: 'Dewitt Clinton Agents', note: 'Zain', opp: 'Casalu FC', date: '2027-01-13', us: 0, them: 0, goals: {}, assists: {} });
      }
      out.seedV = 36; out._dirty = true;
    }
    if ((out.seedV || 1) < 35) { var s35 = seedPlays(); Object.keys(s35).forEach(function (k) { out.plays[k] = s35[k]; }); out.seedV = 35; out._dirty = true; }
    if ((out.seedV || 1) < 34) { out.plays.longthrow = seedPlays().longthrow; out.seedV = 34; out._dirty = true; }
    if ((out.seedV || 1) < 33) { out.plays.defense = seedPlays().defense; out.seedV = 33; out._dirty = true; }
    if ((out.seedV || 1) < 32) { out.plays.defense = seedPlays().defense; out.seedV = 32; out._dirty = true; }
    if ((out.seedV || 1) < 31) { out.plays.longthrow = seedPlays().longthrow; out.seedV = 31; out._dirty = true; }
    if ((out.seedV || 1) < 30) { var s30 = seedPlays(); ['buildup', 'buildupGK', 'buildupR'].forEach(function (k) { out.plays[k] = s30[k]; }); out.seedV = 30; out._dirty = true; }
    if ((out.seedV || 1) < 29) { out.plays.defense = seedPlays().defense; out.seedV = 29; out._dirty = true; }
    if ((out.seedV || 1) < 28) { out.plays.buildupGK = seedPlays().buildupGK; out.seedV = 28; out._dirty = true; }
    if ((out.seedV || 1) < 27) { var s27 = seedPlays(); ['buildup', 'buildupGK', 'buildupR'].forEach(function (k) { out.plays[k] = s27[k]; }); out.seedV = 27; out._dirty = true; }
    if ((out.seedV || 1) < 26) { out.plays.defense = seedPlays().defense; out.seedV = 26; out._dirty = true; }
    if ((out.seedV || 1) < 25) { out.plays.defense = seedPlays().defense; out.seedV = 25; out._dirty = true; }
    if ((out.seedV || 1) < 24) { out.members.forEach(function (m) { if (m.reserve && m.in) m.maybe = true; }); out.seedV = 24; out._dirty = true; }
    if ((out.seedV || 1) < 23) { out.plays.defense = seedPlays().defense; out.seedV = 23; }
    if (!out.lineup || !Array.isArray(out.lineup.slots)) out.lineup = base.lineup;
    if (!Array.isArray(out.lineup.backups) || out.lineup.backups.length !== 7) out.lineup.backups = [null, null, null, null, null, null, null];
    delete out.lineup.subs;
    if (!Array.isArray(out.matches)) { out.matches = seedMatches(out.members); out._dirty = true; }
    if (!out.league) {
      out.league = seedLeague(); out._dirty = true;
      var known = [['2-1', 'CCST', '2026-12-03'], ['9-0', 'The Coaches', '2026-12-10'], ['5-0', 'Dewitt Clinton Agents', '2026-12-17']];
      out.matches.forEach(function (m, i) {
        var k = known[i];
        if (k && (m.us + '-' + m.them) === k[0]) { if (!m.opp) m.opp = k[1]; if (!m.date) m.date = k[2]; }
      });
    }
    out.members = (out.members || []).map(function (m) {
      if (!Array.isArray(m.positions)) { m.positions = m.pos ? [m.pos] : ['MID']; delete m.pos; }
      if (!m.foot) m.foot = 'R';
      var mapped = [];
      m.positions.forEach(function (p) { (OLD_POS[p] || [p]).forEach(function (q) { if (POS.indexOf(q) !== -1 && mapped.indexOf(q) === -1) mapped.push(q); }); });
      m.positions = mapped;
      return m;
    });
    return out;
  }

  function load() {
    fetch('/api/state', { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('load'); return r.json(); })
      .then(function (d) {
        if (d) { S = normalize(d); if (ACTIVE_FORMS.indexOf(S.lineup.formation) === -1) { arrange(ACTIVE_FORMS[0]); S.lineup.formation = ACTIVE_FORMS[0]; cleanSubs(); S._dirty = true; } if (S._dirty) { delete S._dirty; save(); } }
        else {
          var local = null;
          try { local = JSON.parse(localStorage.getItem(LS_KEY) || 'null'); } catch (e) { local = null; }
          S = normalize(local);
          save();
        }
        render();
      })
      .catch(function () {
        try { S = normalize(JSON.parse(localStorage.getItem(LS_KEY) || 'null')); } catch (e) { S = freshState(); }
        toast('Offline: changes saved on this device only');
        render();
      });
  }

  function persisted() {
    if (!ui.luGame) return S;
    var g = gameById(ui.luGame); if (g) g.lineup = gameSnap();
    var out = {}; Object.keys(S).forEach(function (k) { out[k] = S[k]; }); out.lineup = ui.mainLineup; return out;
  }
  function gameById(id) { return (S.matches || []).filter(function (x) { return x.id === id; })[0]; }
  function gameSnap() { var lu = { formation: S.lineup.formation, slots: S.lineup.slots.slice(), squad: (ui.luSquad || []).filter(function (id) { return S.lineup.slots.indexOf(id) === -1; }) }; luNames(lu); return lu; }
  function enterGameLineup(id) {
    var g = gameById(id); if (!g) return;
    ui.mainLineup = clone(S.lineup); ui.luGame = id;
    var lu = g.lineup;
    S.lineup = { formation: '231', slots: lu && lu.formation === '231' ? lu.slots.slice() : [null, null, null, null, null, null, null], backups: [null, null, null, null, null, null, null] };
    ui.luSquad = lu ? (lu.squad || []).slice() : [];
    ui.tab = 'lineup'; ui.sel = null; ui.mdraft = freshMatch(); ui.confirmGame = false;
  }
  function exitGameLineup(keep) {
    var g = gameById(ui.luGame);
    if (keep && g) g.lineup = gameSnap();
    S.lineup = ui.mainLineup; ui.luGame = null; ui.mainLineup = null; ui.luSquad = null; ui.sel = null;
    if (g) { ui.tab = 'matches'; ui.mview = 'ours'; ui.openGame = g.id; }
  }
  function gameModeCard() {
    var g = gameById(ui.luGame); if (!g) return '';
    var n = S.matches.indexOf(g) + 1;
    var subs = sortedMembers().filter(function (m) { return S.lineup.slots.indexOf(m.id) === -1; }).map(function (m) {
      var on = ui.luSquad.indexOf(m.id) !== -1;
      return '<span class="chip' + (on ? ' on' : '') + '"><button type="button" data-act="lusub" data-id="' + m.id + '">' + esc(m.name) + '</button></span>';
    }).join('');
    return '<div class="panel game-mode"><div class="gm-top"><div><div class="label">Game ' + n + ' lineup</div><b>vs ' + esc(g.opp || 'Opponent') + '</b><div class="hint">' + esc(niceDate(g.date)) + (g.date && !upcoming(g) ? '  |  ' + g.us + '-' + g.them : '') + '</div></div>' +
      '<div class="row"><button class="btn" data-act="lucancel">Cancel</button><button class="btn primary" data-act="ludone">Done</button></div></div>' +
      '<div class="hint" style="margin:10px 0 6px">Tap a position on the pitch to pick who started. Then tap the subs who played:</div><div class="chips">' + subs + '</div></div>';
  }
  function save() {
    var P = persisted();
    try { localStorage.setItem(LS_KEY, JSON.stringify(P)); } catch (e) { /* storage unavailable */ }
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      fetch('/api/state', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(persisted()) })
        .then(function (r) { if (r.status === 409) { location.reload(); return; } if (!r.ok) throw new Error('save'); })
        .catch(function () { toast('Could not sync. Saved on this device.'); });
    }, 500);
  }

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible' && !ui.anim.playing && !ui.edit) {
      fetch('/api/state', { cache: 'no-store' }).then(function (r) { return r.json(); })
        .then(function (d) { if (d) { S = normalize(d); render(); } }).catch(function () {});
    }
  });

  var toastTimer = null;
  function toast(msg) {
    var el = document.getElementById('toast');
    el.textContent = msg; el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 2200);
  }

  // ---------- helpers ----------
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function uid() { return Math.random().toString(36).slice(2, 10); }
  function member(id) { for (var i = 0; i < S.members.length; i++) if (S.members[i].id === id) return S.members[i]; return null; }
  function sortedMembers() { return S.members.slice().sort(function (a, b) { return (Number(a.num) || 999) - (Number(b.num) || 999) || a.name.localeCompare(b.name); }); }
  function starters() { return S.lineup.slots.filter(function (id) { return id && member(id) && member(id).in; }); }
  function avail(m) { return ui.luGame ? true : m.in; }
  function benchPlayers() {
    var on = S.lineup.slots;
    return sortedMembers().filter(function (m) { return avail(m) && !m.reserve && on.indexOf(m.id) === -1; });
  }
  function reservePlayers() {
    var on = S.lineup.slots;
    return sortedMembers().filter(function (m) { return avail(m) && m.reserve && on.indexOf(m.id) === -1; });
  }
  var FOOT = { R: 'Right', L: 'Left', B: 'Both' };
  function badges(m) {
    return (m.reserve ? ' <span class="lt res">RESERVE</span>' : '') +
      (m.foot === 'L' ? ' <span class="lt">LEFT FOOT</span>' : m.foot === 'B' ? ' <span class="lt">BOTH FEET</span>' : '') +
      (m.longThrow ? ' <span class="lt">LONG THROW</span>' : '');
  }
  function throwers() { return sortedMembers().filter(function (m) { return m.longThrow && m.in; }); }
  function posText(m) { return (m.positions || []).join(' / '); }
  function nm(id) { var m = member(id); return m ? m.name : '?'; }
  function numOf(id) { var m = member(id); return m && m.num !== '' ? m.num : ''; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  // ---------- matches ----------
  function idByName(list, name) { var m = (list || []).filter(function (x) { return x.name.toLowerCase() === name.toLowerCase(); })[0]; return m ? m.id : 'n:' + name; }
  function seedMatches(list) {
    function g(pairs) { var o = {}, names = {}; pairs.forEach(function (q) { var id = idByName(list, q[0]); o[id] = q[1]; names[id] = q[0]; }); return { goals: o, names: names }; }
    return [[2, 1, [['Chris', 2]]], [9, 0, [['Ethan', 3], ['Dylan', 3], ['Cristian', 3]]], [5, 0, [['Jesper', 3], ['Andrew', 1], ['Cristian', 1]]]].map(function (r) {
      var x = g(r[2]);
      return { id: uid(), opp: '', date: '', us: r[0], them: r[1], goals: x.goals, assists: {}, names: x.names };
    });
  }
  function scorerName(mt, id) { var m = member(id); return m ? m.name : (mt.names && mt.names[id]) || (id.indexOf('n:') === 0 ? id.slice(2) : '?'); }
  function tally(mt, key) {
    var o = mt[key] || {};
    return Object.keys(o).filter(function (id) { return o[id] > 0; }).sort(function (a, b) { return o[b] - o[a]; })
      .map(function (id) { return esc(scorerName(mt, id)) + ' ' + o[id]; }).join(', ');
  }
  function leaders() {
    var rows = {};
    (S.matches || []).filter(counts).forEach(function (mt) {
      ['goals', 'assists'].forEach(function (k) {
        Object.keys(mt[k] || {}).forEach(function (id) {
          var n = mt[k][id]; if (!n) return;
          var nm = scorerName(mt, id), key = nm.toLowerCase();
          rows[key] = rows[key] || { name: nm, goals: 0, assists: 0 };
          rows[key][k] += n;
        });
      });
    });
    return Object.keys(rows).map(function (k) { return rows[k]; }).sort(function (a, b) { return b.goals - a.goals || b.assists - a.assists || a.name.localeCompare(b.name); });
  }
  var EV_BALL = '<svg class="ev" viewBox="0 0 20 20" aria-label="Goal"><circle cx="10" cy="10" r="9" fill="#fff" stroke="#111" stroke-width="1.2"/><path d="M10 6.3l3.5 2.5-1.3 4.1H7.8L6.5 8.8z" fill="#111"/><path d="M10 6.3V1.3M13.5 8.8l4.6-1.5M12.2 12.9l2.9 3.9M7.8 12.9l-2.9 3.9M6.5 8.8L1.9 7.3" stroke="#111" stroke-width="1.1" fill="none"/></svg>';
  var EV_BOOT = '<svg class="ev" viewBox="0 0 20 20" aria-label="Assist"><circle cx="10" cy="10" r="9.4" fill="#fff"/><path d="M4.6 5.2h4c.5 2 1.7 3.2 3.8 3.9l2.8.9c1.4.4 2.1 1.4 2.1 2.6v.6H4.3c-.6 0-1-.4-1-1z" fill="#37003C"/><path d="M5.4 14.2v1.4M9 14.2v1.4M14.4 14.2v1.4" stroke="#37003C" stroke-width="1.3"/></svg>';
  var JERSEY = '<svg class="jsy" viewBox="0 0 64 60" aria-hidden="true"><path class="jb" d="M23 3 L11 7.5 L1.5 20 L10.5 28.5 L16 24 L16 57 L48 57 L48 24 L53.5 28.5 L62.5 20 L53 7.5 L41 3 C39 8 36 10.5 32 10.5 C28 10.5 25 8 23 3 Z"/><path class="jc" d="M23 3 C25 8 28 10.5 32 10.5 C36 10.5 39 8 41 3" /><path class="js" d="M11 7.5 L1.5 20 L10.5 28.5 L16 24 M53 7.5 L62.5 20 L53.5 28.5 L48 24"/></svg>';
  var BOOT = '<svg class="gb-icon" viewBox="4 38 104 74" aria-hidden="true"><defs><linearGradient id="gb_bodyG" x1="0.05" y1="0" x2="0.75" y2="1"><stop offset="0" stop-color="#FFF4C9"/><stop offset=".18" stop-color="#F9DA74"/><stop offset=".45" stop-color="#E2AE3C"/><stop offset=".75" stop-color="#B57E1C"/><stop offset="1" stop-color="#7A4E08"/></linearGradient><linearGradient id="gb_lowShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4A2E02" stop-opacity="0"/><stop offset="1" stop-color="#4A2E02" stop-opacity=".45"/></linearGradient><linearGradient id="gb_soleG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C98F22"/><stop offset="1" stop-color="#6A4307"/></linearGradient><linearGradient id="gb_studG" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8A5A0E"/><stop offset=".5" stop-color="#D7A23A"/><stop offset="1" stop-color="#6A4307"/></linearGradient><linearGradient id="gb_laceG" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#B57E1C"/><stop offset="1" stop-color="#E2AE3C"/></linearGradient><linearGradient id="gb_inG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2E1B02"/><stop offset="1" stop-color="#7A4E08"/></linearGradient><linearGradient id="gb_stemG" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7A4E08"/><stop offset=".45" stop-color="#F2C94C"/><stop offset="1" stop-color="#7A4E08"/></linearGradient><linearGradient id="gb_pTop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a4a4a"/><stop offset="1" stop-color="#2b2b2b"/></linearGradient><linearGradient id="gb_pFront" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#202020"/><stop offset="1" stop-color="#070707"/></linearGradient><linearGradient id="gb_plate" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9A6810"/><stop offset=".5" stop-color="#F2D27A"/><stop offset="1" stop-color="#9A6810"/></linearGradient><clipPath id="gb_bootClip"><path d="M9 76 C6 73 7 68 14 66.5 C24 64.5 33 62.5 40 59.5 C48 56 58 51 66 48.5 L69 46.2 C74 48.6 81 49.4 88 48 C92 47 95 45.4 98.2 46.2 C100.4 50 103.2 57 102.8 64 C102.6 68.6 101.8 71.4 100.5 73.6 C99.8 76.6 97 78 93 78 L14 78 C11 78 9 77.6 9 76 Z"/></clipPath></defs><g transform="translate(112 0) scale(-1 1)"><path d="M30 93 H104 L100.5 98 H24 Z" fill="url(#gb_pTop)"/><ellipse cx="74.5" cy="95.2" rx="13" ry="1.6" fill="#000" opacity=".55"/><path d="M24 98 H100.5 V110 H24 Z" fill="url(#gb_pFront)"/><path d="M100.5 98 L104 93 V105 L100.5 110 Z" fill="#0b0b0b"/><rect x="36" y="102.4" width="52" height="2.8" rx=".7" fill="url(#gb_plate)"/><path d="M24 98 H100.5" stroke="#5a5a5a" stroke-width=".5"/><path d="M69 74 C70 81 70.4 87 68.4 93.6 H80.6 C78.6 87 79 81 80 74 Z" fill="url(#gb_stemG)"/><path d="M66 92.4 H83 L84.6 95 H64.4 Z" fill="url(#gb_stemG)"/><g transform="translate(0 -6) rotate(9 60 70)">  <path d="M9 76 C6 73 7 68 14 66.5 C24 64.5 33 62.5 40 59.5 C48 56 58 51 66 48.5 L69 46.2 C74 48.6 81 49.4 88 48 C92 47 95 45.4 98.2 46.2 C100.4 50 103.2 57 102.8 64 C102.6 68.6 101.8 71.4 100.5 73.6 C99.8 76.6 97 78 93 78 L14 78 C11 78 9 77.6 9 76 Z" fill="url(#gb_bodyG)"/>  <g clip-path="url(#gb_bootClip)">    <rect x="0" y="62" width="120" height="18" fill="url(#gb_lowShade)"/>    <path d="M86 40 C89 52 89 66 86 80 L110 80 L110 40 Z" fill="#5C3A05" opacity=".2"/>    <ellipse cx="23" cy="69.4" rx="8.5" ry="1.9" fill="#FFFBE8" opacity=".6" transform="rotate(-8 23 69.4)"/>    <path d="M16 67.6 C26 65.6 34 63.6 41 60.6 C50 56.6 58 52.2 66 49.4" fill="none" stroke="#FFFBE8" stroke-opacity=".7" stroke-width="1.2" stroke-linecap="round"/>    <path d="M101.2 54 C102 60 101.8 66 100.7 71" fill="none" stroke="#FFF3C9" stroke-opacity=".55" stroke-width="1.3" stroke-linecap="round"/>    <path d="M22 65.4 C19.6 69 18.8 73.6 19.4 78" fill="none" stroke="#8A5A0E" stroke-width=".8" opacity=".7"/>    <path d="M23 65.4 C20.7 69 19.9 73.6 20.5 78" fill="none" stroke="#FFE9A6" stroke-width=".4" opacity=".6" stroke-dasharray="1 1"/>    <path d="M86 48.6 C88.2 58 88 68 85.6 78" fill="none" stroke="#8A5A0E" stroke-width=".8" opacity=".7"/>    <path d="M14 73.2 C40 72 70 70.4 99.5 68.6" fill="none" stroke="#8A5A0E" stroke-width=".7" opacity=".45"/>    <path d="M14 74.2 C40 73 70 71.4 99.5 69.6" fill="none" stroke="#FFE9A6" stroke-width=".4" opacity=".5" stroke-dasharray="1 1"/>  </g>  <path d="M42 59.6 C49 56.4 57 52.4 66.4 48.6" fill="none" stroke="url(#gb_laceG)" stroke-width="6.2" stroke-linecap="round"/>  <path d="M45.29 59.93 L43.37 55.32" stroke="#FFF3C9" stroke-width="1.2" stroke-linecap="round"/><circle cx="45.29" cy="59.93" r="0.6" fill="#7A4E08"/><circle cx="43.37" cy="55.32" r="0.6" fill="#7A4E08"/><path d="M50.00 57.97 L48.08 53.35" stroke="#FFF3C9" stroke-width="1.2" stroke-linecap="round"/><circle cx="50.00" cy="57.97" r="0.6" fill="#7A4E08"/><circle cx="48.08" cy="53.35" r="0.6" fill="#7A4E08"/><path d="M54.71 56.01 L52.79 51.39" stroke="#FFF3C9" stroke-width="1.2" stroke-linecap="round"/><circle cx="54.71" cy="56.01" r="0.6" fill="#7A4E08"/><circle cx="52.79" cy="51.39" r="0.6" fill="#7A4E08"/><path d="M59.42 54.05 L57.50 49.43" stroke="#FFF3C9" stroke-width="1.2" stroke-linecap="round"/><circle cx="59.42" cy="54.05" r="0.6" fill="#7A4E08"/><circle cx="57.50" cy="49.43" r="0.6" fill="#7A4E08"/><path d="M64.13 52.08 L62.21 47.47" stroke="#FFF3C9" stroke-width="1.2" stroke-linecap="round"/><circle cx="64.13" cy="52.08" r="0.6" fill="#7A4E08"/><circle cx="62.21" cy="47.47" r="0.6" fill="#7A4E08"/>  <path d="M69 46.2 C74 45 86 44 98 46.4 C92 49.4 80 50.2 71 49 Z" fill="url(#gb_inG)"/>  <path d="M69 46.2 C74 45 86 44 98 46.4" fill="none" stroke="#FFF3C9" stroke-width=".8" stroke-opacity=".85"/>  <path d="M8 75 C9 79 12 80.2 16 80.2 L94 80.2 C98 80.2 100.6 78.4 101.4 74.4 L100.3 74.8 C99.3 77 96.8 78 93 78 L14 78 C11 78 9 77 8 75 Z" fill="url(#gb_soleG)"/>  <path d="M18.0 80.3 L22.0 80.3 L21.0 83.7 L19.0 83.7 Z" fill="url(#gb_studG)"/><path d="M30.0 80.3 L34.0 80.3 L33.0 83.7 L31.0 83.7 Z" fill="url(#gb_studG)"/><path d="M44.0 80.3 L48.0 80.3 L47.0 83.7 L45.0 83.7 Z" fill="url(#gb_studG)"/><path d="M86.1 80.3 L89.9 80.3 L88.95 83.5 L87.05 83.5 Z" fill="url(#gb_studG)"/><path d="M94.7 80.3 L98.3 80.3 L97.4 83.3 L95.6 83.3 Z" fill="url(#gb_studG)"/>  <path d="M9 76 C6 73 7 68 14 66.5 C24 64.5 33 62.5 40 59.5 C48 56 58 51 66 48.5 L69 46.2 C74 48.6 81 49.4 88 48 C92 47 95 45.4 98.2 46.2 C100.4 50 103.2 57 102.8 64 C102.6 68.6 101.8 71.4 100.5 73.6 C99.8 76.6 97 78 93 78 L14 78 C11 78 9 77.6 9 76 Z" fill="none" stroke="#6A4307" stroke-width=".5"/></g></g></svg>';
  function leaderboardHtml() {
    var L = leaders(), played = (S.matches || []).filter(function (m) { return !upcoming(m); }).length;
    var hasA = L.some(function (r) { return r.assists; });
    var head = '<div class="panel-head"><h2 class="gb-title">' + BOOT + 'Golden Boot</h2><span class="hint">' + played + ' games</span></div>';
    if (!L.length) return '<div class="panel gb">' + head + '<div class="empty-note">No goals yet. Add games in Matches.</div></div>';
    var top = L[0], tied = L.filter(function (r) { return r.goals === top.goals; });
    var lead = '<div class="gb-lead"><div><div class="gb-tag">' + (tied.length > 1 ? 'Joint leaders' : 'Leader') + '</div><div class="gb-name">' + tied.map(function (r) { return esc(r.name); }).join(', ') + '</div></div>' +
      '<div class="gb-goals"><b>' + top.goals + '</b><span>goals</span></div></div>';
    var rest = L.filter(function (r) { return r.goals !== top.goals; });
    var rank = tied.length;
    var rows = rest.map(function (r, i) {
      var pos = i === 0 || r.goals !== rest[i - 1].goals ? tied.length + i + 1 : null;
      if (pos) rank = pos;
      return '<div class="lb-row"><span class="lb-rank r' + Math.min(rank, 4) + '">' + rank + '</span><span class="lb-name">' + esc(r.name) + '</span><span class="lb-n">' + r.goals + '</span>' + (hasA ? '<span class="lb-n lb-a">' + (r.assists || '') + '</span>' : '') + '</div>';
    }).join('');
    return '<div class="panel gb">' + head + lead + (rows ? '<div class="lb-row lb-head label"><span></span><span>Player</span><span class="lb-n">G</span>' + (hasA ? '<span class="lb-n">A</span>' : '') + '</div>' + rows : '') + '</div>';
  }
  function freshMatch() { return { id: null, opp: '', date: '', us: 0, them: 0, goals: {}, assists: {} }; }
  var MVP_KEY = 'footy-mvp';
  function myVotes() { try { return JSON.parse(localStorage.getItem(MVP_KEY) || '{}') || {}; } catch (e) { return {}; } }
  function setMyVote(mid, pid) { var v = myVotes(); v[mid] = pid; try { localStorage.setItem(MVP_KEY, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  function mvpTop(m) {
    var o = m.mvp || {}, ids = Object.keys(o).filter(function (k) { return o[k] > 0; });
    if (!ids.length) return null;
    ids.sort(function (a, b) { return o[b] - o[a]; });
    var tied = ids.filter(function (k) { return o[k] === o[ids[0]]; });
    return { names: tied.map(function (k) { return scorerName(m, k); }), n: o[ids[0]] };
  }
  function sendVote(m, pid) {
    var prev = myVotes()[m.id];
    if (prev === pid) { ui.mvpChange = false; render(); return; }
    fetch('/api/vote', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ match: m.id, vote: pid, prev: prev || null }) })
      .then(function (r) { if (!r.ok) throw new Error('vote'); return r.json(); })
      .then(function (res) {
        S.matches.forEach(function (x) { if (x.id === m.id) { x.mvp = res.mvp; x.names = x.names || {}; var mm = member(pid); if (mm) x.names[pid] = mm.name; } });
        setMyVote(m.id, pid); ui.mvpChange = false; toast('Vote in. Thanks!'); render();
      })
      .catch(function () { toast('Could not send the vote. Try again.'); });
  }
  function mvpBlock(m) {
    var mine = myVotes()[m.id], o = m.mvp || {}, total = 0;
    Object.keys(o).forEach(function (k) { total += o[k]; });
    var head = '<div class="mvp-head"><b>MVP vote</b><span class="hint">Anonymous. One vote per phone.</span></div>';
    if (!mine || ui.mvpChange) {
      var people = sortedMembers().slice().sort(function (a, b) { return (a.reserve ? 1 : 0) - (b.reserve ? 1 : 0); });
      if (m.lineup) {
        var pool = m.lineup.slots.concat(m.lineup.squad || []);
        people = people.filter(function (p) { return pool.indexOf(p.id) !== -1; });
      }
      return head + '<div class="chips">' + people.map(function (p) {
        return '<span class="chip' + (mine === p.id ? ' on' : '') + '"><button type="button" data-act="mvpvote" data-g="' + m.id + '" data-id="' + p.id + '">' + esc(p.name) + '</button></span>';
      }).join('') + '</div>';
    }
    var ids = Object.keys(o).filter(function (k) { return o[k] > 0; }).sort(function (a, b) { return o[b] - o[a]; });
    var max = ids.length ? o[ids[0]] : 1;
    return head + '<div class="mvp-bars">' + ids.map(function (k) {
      return '<div class="mvp-bar"><span class="mvp-name">' + esc(scorerName(m, k)) + (k === mine ? ' <span class="hint">(your vote)</span>' : '') + '</span>' +
        '<span class="mvp-track"><span style="width:' + Math.round(o[k] / max * 100) + '%"></span></span><span class="mvp-n">' + o[k] + '</span></div>';
    }).join('') + '</div><div class="row" style="margin-top:10px"><span class="hint">' + total + ' vote' + (total === 1 ? '' : 's') + '</span><button type="button" class="link" data-act="mvpchange">Change my vote</button></div>';
  }
  function freshMatch() { return { id: null, opp: '', date: '', us: 0, them: 0, goals: {}, assists: {} }; }
  function niceDate(d) {
    if (!d) return '';
    var p = d.split('-'); if (p.length !== 3) return d;
    var dt = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    return dt.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
  }
  var US = 'Here We Go FC';
  function lf(week, date, time, venue, home, away, hs, as) { return { id: 'w' + week + '-' + home.replace(/\W/g, '') , week: week, date: date, time: time, venue: venue, home: home, away: away, hs: hs, as: as }; }
  function seedLeague() {
    return {
      name: 'Midtown West @ Dewitt 7s, Winter 2026-27',
      url: 'https://register.ilovenysoccer.com/schedule/508/midtown-west-dewitt-7-s/winter-2026-27/',
      fixtures: [
        lf(1, '2026-12-03', '7:30 PM', 'Dewitt Clinton', 'The Coaches', 'Casalu FC', 4, 6),
        lf(1, '2026-12-03', '8:20 PM', 'Dewitt Clinton', 'CCST', US, 1, 2),
        lf(2, '2026-12-10', '7:30 PM', 'Dewitt Clinton', US, 'The Coaches', 9, 0),
        lf(2, '2026-12-10', '8:20 PM', 'Dewitt Clinton', 'CCST', 'Dewitt Clinton Agents', 4, 3),
        lf(3, '2026-12-17', '7:30 PM', 'Dewitt Clinton', 'Casalu FC', 'CCST', 6, 2),
        lf(3, '2026-12-17', '8:20 PM', 'Dewitt Clinton', 'Dewitt Clinton Agents', US, 0, 5),
        lf(4, '2027-01-06', '6:10 PM', 'Dewitt Clinton', 'Dewitt Clinton Agents', 'The Coaches', null, null),
        lf(4, '2027-01-06', '6:10 PM', 'Dewitt Clinton #2', US, 'Casalu FC', null, null),
        lf(5, '2027-01-13', '6:10 PM', 'Dewitt Clinton', 'Casalu FC', 'Dewitt Clinton Agents', null, null),
        lf(5, '2027-01-13', '6:10 PM', 'Dewitt Clinton #2', 'The Coaches', 'CCST', null, null)
      ],
      byes: { 1: 'Dewitt Clinton Agents', 2: 'Casalu FC', 3: 'The Coaches', 4: 'CCST', 5: US }
    };
  }
  function played(f) { return typeof f.hs === 'number' && typeof f.as === 'number'; }
  function standings() {
    var T = {};
    function row(n) { return T[n] = T[n] || { team: n, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, form: [] }; }
    var L = S.league || { fixtures: [] };
    L.fixtures.forEach(function (f) { row(f.home); row(f.away); });
    L.fixtures.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; }).forEach(function (f) {
      if (!played(f)) return;
      var h = row(f.home), a = row(f.away);
      h.p++; a.p++; h.gf += f.hs; h.ga += f.as; a.gf += f.as; a.ga += f.hs;
      if (f.hs > f.as) { h.w++; a.l++; h.form.push('W'); a.form.push('L'); }
      else if (f.hs < f.as) { a.w++; h.l++; a.form.push('W'); h.form.push('L'); }
      else { h.d++; a.d++; h.form.push('D'); a.form.push('D'); }
    });
    return Object.keys(T).map(function (k) { var r = T[k]; r.pts = r.w * 3 + r.d; r.gd = r.gf - r.ga; return r; })
      .sort(function (a, b) { return b.pts - a.pts || b.gd - a.gd || b.gf - a.gf || a.team.localeCompare(b.team); });
  }
  function nextFixture() {
    var L = S.league; if (!L) return null;
    return L.fixtures.filter(function (f) { return !played(f) && (f.home === US || f.away === US); })
      .sort(function (a, b) { return a.date < b.date ? -1 : 1; })[0] || null;
  }
  function nextCard() {
    var f = nextFixture(); if (!f) return '';
    var opp = f.home === US ? f.away : f.home;
    return '<div class="panel next-card"><div class="label">Next match</div><div class="next-line"><b>' + esc(US) + '</b><span class="fx-score">' + esc(f.time) + '</span><b>' + esc(opp) + '</b></div>' +
      '<div class="hint" style="text-align:center">' + esc(niceDate(f.date)) + '  |  ' + esc(f.venue) + '  |  Week ' + f.week + '</div></div>';
  }
  function leagueView() {
    var L = S.league, rows = standings();
    var table = '<div class="panel pl-table">' +
      '<div class="pl-row pl-row10 pl-th"><span>#</span><span>Club</span><span>P</span><span>W</span><span>D</span><span>L</span><span>GF</span><span>GA</span><span>GD</span><span>Pts</span></div>' +
      rows.map(function (r, i) {
        return '<div class="pl-row pl-row10' + (r.team === US ? ' us' : '') + '"><span>' + (i + 1) + '</span><span class="pl-club">' + esc(r.team) + '</span><span>' + r.p + '</span><span>' + r.w + '</span><span>' + r.d + '</span><span>' + r.l + '</span><span>' + r.gf + '</span><span>' + r.ga + '</span><span>' + (r.gd > 0 ? '+' : '') + r.gd + '</span><span class="pl-pts">' + r.pts + '</span></div>';
      }).join('') + '</div>';
    var weeks = {};
    L.fixtures.forEach(function (f) { (weeks[f.week] = weeks[f.week] || []).push(f); });
    var fx = Object.keys(weeks).sort(function (a, b) { return a - b; }).map(function (w) {
      var list = weeks[w], d = list[0].date;
      return '<div class="wk"><div class="wk-head"><b>Week ' + w + '</b><span class="hint">' + esc(niceDate(d)) + '</span></div>' +
        list.map(function (f) {
          var open = ui.openFx === f.id, mine = f.home === US || f.away === US;
          var mid = played(f) ? f.hs + '<i>-</i>' + f.as : esc(f.time);
          var body = '<button class="fx-main" data-act="openfx" data-id="' + f.id + '"><div class="fx-line"><span class="fx-team home">' + esc(f.home) + '</span><span class="fx-score' + (played(f) ? '' : ' tbd') + '">' + mid + '</span><span class="fx-team away">' + esc(f.away) + '</span></div>' +
            '<div class="fx-goals">' + esc(f.venue) + (played(f) ? '  |  FT' : '') + '</div></button>';
          if (open) {
            body += '<div class="fx-detail"><div class="row spread"><div class="scorebox"><span class="flabel">' + esc(f.home) + '</span><div class="stepper"><button type="button" data-act="lscore" data-id="' + f.id + '" data-s="hs" data-d="-1">&minus;</button><span>' + (f.hs == null ? '-' : f.hs) + '</span><button type="button" data-act="lscore" data-id="' + f.id + '" data-s="hs" data-d="1">+</button></div></div>' +
              '<div class="scorebox"><span class="flabel">' + esc(f.away) + '</span><div class="stepper"><button type="button" data-act="lscore" data-id="' + f.id + '" data-s="as" data-d="-1">&minus;</button><span>' + (f.as == null ? '-' : f.as) + '</span><button type="button" data-act="lscore" data-id="' + f.id + '" data-s="as" data-d="1">+</button></div></div></div>' +
              '<div class="row"><button type="button" class="btn small" data-act="lclear" data-id="' + f.id + '">Clear score</button><span class="hint">Changes save as you tap.</span></div></div>';
          }
          return '<div class="fx' + (mine ? ' mine' : '') + (open ? ' open' : '') + '">' + body + '</div>';
        }).join('') +
        (L.byes && L.byes[w] ? '<div class="hint" style="padding:2px 4px 8px">Bye: ' + esc(L.byes[w]) + '</div>' : '') + '</div>';
    }).join('');
    return '<div class="cols"><section class="side" style="min-width:0">' + nextCard() + table +
      '<div class="hint">' + esc(L.name) + '. <a href="' + esc(L.url) + '" target="_blank" rel="noopener">League site</a></div></section>' +
      '<section class="side" style="flex:none;width:460px;max-width:100%"><div class="panel"><div class="panel-head"><h2>Fixtures and results</h2><span class="hint">Tap a game to enter the score</span></div>' + fx + '</div></section></div>';
  }
  var LINES = { '231': [[6], [3, 4, 5], [1, 2], [0]], '321': [[6], [4, 5], [1, 2, 3], [0]] };
  function snapLineup() {
    var src = S.lineup, names = {};
    var squad = benchPlayers().concat(reservePlayers()).map(function (m) { return m.id; });
    src.slots.concat(squad).forEach(function (id) { var m = id && member(id); if (m) names[id] = m.name; });
    return { formation: src.formation, slots: src.slots.slice(), squad: squad, names: names };
  }
  function lineupMini(lu, gm) {
    if (!lu) return '';
    var G = (gm && gm.goals) || {}, A = (gm && gm.assists) || {};
    function marks(id) {
      var g = G[id] || 0, a = A[id] || 0, out = '';
      for (var k = 0; k < Math.min(g, 4); k++) out += EV_BALL;
      for (var j = 0; j < Math.min(a, 3); j++) out += EV_BOOT;
      return out ? '<span class="mini-ev">' + out + '</span>' : '';
    }
    var roles = FORMS[lu.formation].roles;
    return '<div class="mini"><div class="mini-head"><b>Lineup</b><span class="hint">' + FORMS[lu.formation].label + '</span></div>' + LINES[lu.formation].map(function (line) {
      return '<div class="mini-line">' + line.map(function (i) {
        var id = lu.slots[i], m = id && member(id), nm = m ? m.name : (id && lu.names[id]) || '-';
        return '<span class="mini-p">' + (id ? marks(id) : '') + '<b>' + esc(nm) + '</b><i>' + roles[i] + '</i></span>';
      }).join('') + '</div>';
    }).join('') + (lu.squad && lu.squad.length ? '<div class="hint" style="margin-top:8px">Subs: ' + lu.squad.map(function (id) { var m = member(id); return '<span class="mini-sub">' + esc(m ? m.name : lu.names[id] || '?') + marks(id) + '</span>'; }).join('') + '</div>' : '') + '</div>';
  }
  function luNames(lu) { lu.names = {}; lu.slots.concat(lu.squad || []).forEach(function (id) { var m = id && member(id); if (m) lu.names[id] = m.name; }); }
  function statsView() {
    var played = (S.matches || []).filter(function (m) { return !upcoming(m) && counts(m); });
    var withLu = played.filter(function (m) { return m.lineup; }).length;
    var rows = S.members.map(function (p) {
      var apps = 0, g = 0, a = 0;
      played.forEach(function (m) {
        if (m.lineup && (m.lineup.slots.indexOf(p.id) !== -1 || (m.lineup.squad || []).indexOf(p.id) !== -1)) apps++;
        g += (m.goals || {})[p.id] || 0; a += (m.assists || {})[p.id] || 0;
      });
      return { p: p, apps: apps, g: g, a: a };
    }).sort(function (x, y) { return y.g - x.g || y.a - x.a || y.apps - x.apps || x.p.name.localeCompare(y.p.name); });
    return '<div class="panel"><div class="panel-head"><h2>Player stats</h2><span class="hint">' + played.length + ' games played</span></div>' +
      '<div class="st-row st-head label"><span>Player</span><span>Apps</span><span>G</span><span>A</span></div>' +
      rows.map(function (r) {
        return '<div class="st-row"><span class="st-name"><b>' + esc(r.p.name) + '</b>' + (r.p.reserve ? ' <span class="lt res">RESERVE</span>' : '') + '</span><span>' + r.apps + '</span><span class="' + (r.g ? 'st-g' : '') + '">' + r.g + '</span><span>' + r.a + '</span></div>';
      }).join('') +
      (withLu < played.length ? '<div class="hint" style="margin-top:10px">Apps only count games with a lineup saved (' + withLu + ' of ' + played.length + '). Add lineups in Our games.</div>' : '') + '</div>';
  }
  function matchesView() {
    if (ui.mview === 'league' && S.league) return viewSwitch() + leagueView();
    if (ui.mview === 'stats') return viewSwitch() + statsView();
    return viewSwitch() + ourGamesView();
  }
  function viewSwitch() {
    return '<div class="seg" style="margin-bottom:18px"><button data-act="mview" data-v="ours" class="' + (ui.mview !== 'league' && ui.mview !== 'stats' ? 'on' : '') + '">Our games</button><button data-act="mview" data-v="stats" class="' + (ui.mview === 'stats' ? 'on' : '') + '">Stats</button><button data-act="mview" data-v="league" class="' + (ui.mview === 'league' ? 'on' : '') + '">League</button></div>';
  }
  function todayISO() { var t = new Date(); return t.getFullYear() + '-' + ('0' + (t.getMonth() + 1)).slice(-2) + '-' + ('0' + t.getDate()).slice(-2); }
  function counts(m) { return !m.forTeam; }
  function upcoming(m) { return !!m.date && m.date > todayISO(); }
  function ourGamesView() {
    var M = (S.matches || []).filter(function (m) { return !upcoming(m) && counts(m); }), w = 0, d = 0, l = 0, gf = 0, ga = 0;
    M.forEach(function (m) { gf += m.us; ga += m.them; if (m.us > m.them) w++; else if (m.us === m.them) d++; else l++; });
    var form = M.slice(-5).map(function (m) { var r = m.us > m.them ? 'W' : m.us === m.them ? 'D' : 'L'; return '<span class="fm fm-' + r + '">' + r + '</span>'; }).join('');
    var season = '<div class="panel pl-table">' +
      '<div class="pl-row pl-th"><span>Club</span><span>P</span><span>W</span><span>D</span><span>L</span><span>GF</span><span>GA</span><span>GD</span><span>Pts</span></div>' +
      '<div class="pl-row"><span class="pl-club">Here We Go FC</span><span>' + M.length + '</span><span>' + w + '</span><span>' + d + '</span><span>' + l + '</span><span>' + gf + '</span><span>' + ga + '</span><span>' + (gf - ga > 0 ? '+' : '') + (gf - ga) + '</span><span class="pl-pts">' + (w * 3 + d) + '</span></div>' +
      '<div class="pl-form"><span class="label">Form</span>' + (form || '<span class="hint">No games yet</span>') + '</div></div>';
    var gn = 0, list = (S.matches || []).map(function (m) { return { m: m, n: counts(m) ? ++gn : 0 }; }).reverse().map(function (x) {
      var m = x.m, open = ui.openGame === m.id, g = tally(m, 'goals'), a = tally(m, 'assists'), top = mvpTop(m);
      var res = m.us > m.them ? 'W' : m.us === m.them ? 'D' : 'L', soon = upcoming(m);
      if (!counts(m)) {
        return '<div class="fx fx-guest"><div class="fx-main" style="cursor:default">' +
          '<div class="fx-meta"><span>' + (m.date ? esc(niceDate(m.date)) : '') + '</span><span class="guest-tag">Helping out' + (m.note ? ': ' + esc(m.note) : '') + '</span></div>' +
          '<div class="fx-line"><span class="fx-team home">' + esc(m.forTeam) + '</span><span class="fx-score tbd">' + (soon ? 'vs' : m.us + '<i>-</i>' + m.them) + '</span><span class="fx-team away">' + esc(m.opp) + '</span></div>' +
          '<div class="hint" style="margin-top:6px">Does not count for us. No lineup.</div></div></div>';
      }
      return '<div class="fx' + (open ? ' open' : '') + '">' +
        '<button class="fx-main" data-act="opengame" data-id="' + m.id + '">' +
          '<div class="fx-meta"><span>Game ' + x.n + (m.date ? '  |  ' + esc(niceDate(m.date)) : '') + '</span>' + (soon ? '<span class="hint">Upcoming</span>' : '<span class="fm fm-' + res + '">' + res + '</span>') + '</div>' +
          '<div class="fx-line"><span class="fx-team home">Here We Go FC</span><span class="fx-score' + (soon ? ' tbd' : '') + '">' + (soon ? 'vs' : m.us + '<i>-</i>' + m.them) + '</span><span class="fx-team away">' + esc(m.opp || 'Opponent') + '</span></div>' +
          (g ? '<div class="fx-goals">' + g + '</div>' : '') +
          (top && !soon ? '<div class="fx-mvp"><span class="mvp-badge">MVP</span>' + esc(top.names.join(' / ')) + '</div>' : '') +
        '</button>' +
        (open ? '<div class="fx-detail">' + (a ? '<div class="game-line"><b>Assists:</b> ' + a + '</div>' : '') + (m.lineup ? lineupMini(m.lineup, m) : '<div class="hint">No lineup saved for this game.</div>') + (soon ? '' : mvpBlock(m)) +
          '<div class="row" style="margin-top:12px"><button type="button" class="btn small" data-act="editgame" data-id="' + m.id + '">Edit game</button><button type="button" class="btn small" data-act="golineup" data-id="' + m.id + '">' + (m.lineup ? 'Edit lineup' : 'Add lineup') + '</button></div></div>' : '') +
      '</div>';
    }).join('');
    var f = ui.mdraft, key = ui.mmode, tot = 0;
    Object.keys(f[key]).forEach(function (id) { tot += f[key][id]; });
    var people = sortedMembers().slice().sort(function (a, b) { return (a.reserve ? 1 : 0) - (b.reserve ? 1 : 0); });
    var chips = people.map(function (m) {
      var n = f[key][m.id] || 0;
      return '<span class="chip' + (n ? ' on' : '') + '"><button type="button" data-act="chipadd" data-id="' + m.id + '">' + esc(m.name) + (n ? ' <b>' + n + '</b>' : '') + '</button>' +
        (n ? '<button type="button" class="chip-x" data-act="chipsub" data-id="' + m.id + '" aria-label="Remove one">&minus;</button>' : '') + '</span>';
    }).join('');
    var step = function (side) {
      return '<div class="stepper"><button type="button" data-act="score" data-s="' + side + '" data-d="-1" aria-label="Minus">&minus;</button><span>' + f[side] + '</span><button type="button" data-act="score" data-s="' + side + '" data-d="1" aria-label="Plus">+</button></div>';
    };
    return '<div class="cols">' +
      '<section class="side" style="min-width:0">' + nextCard() + season +
        '<div class="panel"><div class="panel-head"><h2>Results</h2><span class="hint">Tap a result for details and MVP vote</span></div>' +
          (list || '<div class="empty-note">No games yet.</div>') + '</div>' +
      '</section>' +
      '<section class="side" style="flex:none;width:400px;max-width:100%">' +
        '<div class="panel form">' +
          '<h2 style="font-size:20px">' + (f.id ? 'Edit game' : 'Add game') + '</h2>' +
          '<label>Opponent<input type="text" data-act="mopp" placeholder="Optional" value="' + esc(f.opp) + '"></label>' +
          '<label>Date<input type="date" data-act="mdate" value="' + esc(f.date) + '"></label>' +
          '<div class="row spread"><div class="scorebox"><span class="flabel">Us</span>' + step('us') + '</div><div class="scorebox"><span class="flabel">Them</span>' + step('them') + '</div></div>' +
          '<div class="seg3"><button type="button" data-act="mmode" data-v="goals" class="' + (key === 'goals' ? 'on' : '') + '">Goals</button><button type="button" data-act="mmode" data-v="assists" class="' + (key === 'assists' ? 'on' : '') + '">Assists</button></div>' +
          '<div class="hint">Tap a player to add ' + (key === 'goals' ? 'a goal' : 'an assist') + '. ' + tot + (key === 'goals' ? ' of ' + f.us + ' goals' : (tot === 1 ? ' assist' : ' assists')) + ' added.</div>' +
          '<div class="chips">' + chips + '</div>' +
          (f.id ? '' : '<div class="hint">The current lineup is saved with the game.</div>') +
          '<button type="button" class="btn primary" data-act="savegame">' + (f.id ? 'Save changes' : 'Add game') + '</button>' +
          (f.id ? '<div class="row"><button type="button" class="btn small" data-act="cancelgame">Cancel</button><button type="button" class="btn small danger" data-act="delgame">' + (ui.confirmGame ? 'Tap again to delete' : 'Delete game') + '</button></div>' : '') +
        '</div>' + leaderboardHtml() +
      '</section></div>';
  }

  // ---------- render root ----------
  function render() {
    stopLoop();
    document.body.classList.toggle('full', ui.full);
    Array.prototype.forEach.call(document.querySelectorAll('#tabs button'), function (b) { b.classList.toggle('on', b.dataset.tab === ui.tab); });
    document.getElementById('meta').textContent = '';
    var app = document.getElementById('app');
    if (ui.tab === 'lineup') app.innerHTML = lineupView();
    else if (ui.tab === 'members') app.innerHTML = membersView();
    else if (ui.tab === 'matches') app.innerHTML = matchesView();
    else { app.innerHTML = tacticsView(); paintBoard(); }
  }

  // ---------- lineup ----------
  // Preferred positions are listed in order: first pick ranks highest.
  function fitScore(m, i, form) {
    var role = FORMS[form || S.lineup.formation].roles[i], rank = (m.positions || []).indexOf(role);
    return rank === -1 ? 0 : 10 - rank;
  }
  // Put the current starters into the spots that suit them best for a formation.
  function arrange(form) {
    var ids = S.lineup.slots.filter(function (id) { return id && member(id); });
    var bestScore = -1, best = null, used = [], cur = [null, null, null, null, null, null, null];
    function go(k, score) {
      if (k === ids.length) { if (score > bestScore) { bestScore = score; best = cur.slice(); } return; }
      for (var i = 0; i < 7; i++) {
        if (used[i]) continue;
        used[i] = true; cur[i] = ids[k];
        go(k + 1, score + fitScore(member(ids[k]), i, form));
        used[i] = false; cur[i] = null;
      }
    }
    go(0, 0);
    var oldSlots = S.lineup.slots, oldBk = S.lineup.backups;
    S.lineup.slots = best || cur;
    // keep each 2nd option with the player it was backing up
    S.lineup.backups = S.lineup.slots.map(function (id) { var j = oldSlots.indexOf(id); return id && j !== -1 ? oldBk[j] : null; });
  }
  function slotName(i) { return FORMS[S.lineup.formation].roles[i]; }
  function card(m, extra, sel) {
    return '<button class="bench-card' + (sel ? ' sel' : '') + '" data-act="bench" data-id="' + m.id + '"><span class="num">' + esc(m.num || '?') + '</span><span class="who"><b>' + esc(m.name) + (m.maybe && !ui.luGame ? ' <span class="lt mbt">MAYBE</span>' : '') + '</b><span>' + esc(posText(m)) + (extra ? '  |  ' + extra : '') + '</span></span></button>';
  }

  function isWide() { return window.innerWidth >= 1200 && window.innerWidth / window.innerHeight > 1.3; }
  function nextGame() {
    var up = (S.matches || []).filter(function (m) { return upcoming(m) && counts(m); }).sort(function (a, b) { return a.date < b.date ? -1 : 1; })[0];
    if (up) return { m: up };
    var f = nextFixture(); if (!f || f.date <= todayISO()) return null;
    return { f: f, opp: f.home === US ? f.away : f.home, date: f.date };
  }
  function nextGameCard() {
    var g = nextGame(); if (!g) return '';
    var opp = g.m ? g.m.opp : g.opp, date = g.m ? g.m.date : g.date, lu = g.m && g.m.lineup;
    var same = lu && JSON.stringify(lu.slots) === JSON.stringify(S.lineup.slots) && lu.formation === S.lineup.formation;
    return '<div class="panel next-lu"><div><div class="label">Next game lineup</div><b>' + esc(niceDate(date)) + ' vs ' + esc(opp || 'TBD') + '</b>' +
      '<div class="hint">' + (same ? 'Saved. This is the lineup for the game.' : lu ? 'Changed since last save.' : 'Not saved yet.') + '</div></div>' +
      '<button class="btn primary" data-act="savenext">' + (same ? 'Saved' : 'Save lineup') + '</button></div>';
  }
  function lineupView() {
    var wide = isWide();
    var f = FORMS[S.lineup.formation];
    var backups = S.lineup.backups;
    var slots = S.lineup.slots.map(function (id, i) {
      var m = id ? member(id) : null, bk = backups[i] ? member(backups[i]) : null;
      var sel = ui.sel && ui.sel.kind === 'slot' && ui.sel.i === i;
      var xy = f.xy[i];
      return '<button class="slot' + (sel ? ' sel' : '') + '" data-act="slot" data-i="' + i + '" style="left:' + xy[0] + '%;top:' + xy[1] + '%" aria-label="' + esc(f.roles[i] + (m ? ' ' + m.name : ' empty')) + '">' +
        (m ? '<span class="token' + (i === 0 ? ' gk' : '') + '">' + JERSEY + '<span class="jn">' + esc(m.num || '?') + '</span></span><span class="tag">' + esc(m.name) + (m.maybe ? ' <span class="mb">?</span>' : '') + '</span>'
           : '<span class="token empty">' + JERSEY + '<span class="jn">+</span></span><span class="tag">Pick</span>') +
        '<span class="role">' + f.roles[i] + '</span>' +
        (bk ? '<span class="second">2nd: ' + esc(bk.name) + '</span>' : '') + '</button>';
    }).join('');

    var bench = benchPlayers();
    var panel;
    if (ui.sel && ui.sel.kind === 'slot') {
      var i = ui.sel.i, mode = ui.mode, cur = S.lineup.slots[i], bk = backups[i];
      var pool = sortedMembers().filter(function (m) { return avail(m) && m.id !== (mode === 'starter' ? cur : bk) && (mode === 'backup' ? m.id !== cur : S.lineup.slots.indexOf(m.id) === -1); });
      pool.sort(function (x, y) { return fitScore(y, i) - fitScore(x, i); });
      var reserves = pool.filter(function (m) { return m.reserve; });
      pool = pool.filter(function (m) { return !m.reserve; });
      var best = pool.filter(function (m) { return fitScore(m, i) > 0; });
      var rest = pool.filter(function (m) { return fitScore(m, i) === 0; });
      var tag = function (m) { var st = S.lineup.slots.indexOf(m.id); return st !== -1 ? 'starting ' + FORMS[S.lineup.formation].roles[st] : ''; };
      panel = '<div class="panel"><div class="panel-head"><h2>Options: ' + esc(slotName(i)) + '</h2><button class="link" data-act="unsel">Done</button></div>' +
        '<div class="seg" style="margin-bottom:14px"><button data-act="mode" data-m="starter" class="' + (mode === 'starter' ? 'on' : '') + '" style="height:44px;font-size:15px">Starter</button><button data-act="mode" data-m="backup" class="' + (mode === 'backup' ? 'on' : '') + '" style="height:44px;font-size:15px">2nd option</button></div>' +
        '<div class="label" style="margin-bottom:8px">Best options</div>' +
        (best.length ? '<div class="bench">' + best.map(function (m) { return card(m, tag(m)); }).join('') + '</div>' : '<div class="empty-note">Nobody lists this position.</div>') +
        (rest.length ? '<div class="label" style="margin:16px 0 8px">Others</div><div class="bench">' + rest.map(function (m) { return card(m, tag(m)); }).join('') + '</div>' : '') +
        (reserves.length ? '<div class="label" style="margin:16px 0 8px">Reserves</div><div class="bench">' + reserves.map(function (m) { return card(m, tag(m)); }).join('') + '</div>' : '') +
        '<div class="row" style="margin-top:14px">' +
          (mode === 'starter' && cur ? '<button class="btn small" data-act="toBench">Move ' + esc(nm(cur)) + ' to bench</button>' : '') +
          (mode === 'backup' && bk ? '<button class="btn small" data-act="clearBackup">Remove 2nd option</button>' : '') +
        '</div></div>';
    } else {
      var benchHtml = bench.length ? '<div class="bench">' + bench.map(function (m) {
        return card(m, '', ui.sel && ui.sel.kind === 'bench' && ui.sel.id === m.id);
      }).join('') + '</div>' : '<div class="empty-note">' + (S.members.length ? 'Everyone available is on the pitch.' : 'No players yet. Add your squad in Members.') + '</div>';
      var hint = ui.sel ? 'Now tap a position to put them in.' : 'Tap a position to see the best options.';
      var res = reservePlayers();
      var short = S.members.filter(function (m) { return m.in && !m.reserve; }).length < 7;
      panel = '<div class="panel"><div class="panel-head"><h2>Bench (' + bench.length + ')</h2><span class="hint">' + hint + '</span></div>' + benchHtml +
        (res.length ? '<div class="panel-head" style="margin:18px 0 10px"><h2 style="font-size:17px">Reserves (' + res.length + ')</h2>' + (short ? '<span class="hint low">Short this week: use a reserve</span>' : '<span class="hint">If we are short</span>') + '</div><div class="bench">' +
          res.map(function (m) { return card(m, '', ui.sel && ui.sel.kind === 'bench' && ui.sel.id === m.id); }).join('') + '</div>' : '') + '</div>';
    }

    return '<div class="cols">' +
      ('<section class="pitch' + (wide ? ' big' : '') + '" aria-label="Pitch">' +
        '<div class="ln" style="inset:2%"></div><div class="ln" style="left:2%;right:2%;top:50%;border-width:2px 0 0"></div>' +
        '<div class="ln" style="left:50%;top:50%;width:23%;aspect-ratio:1;transform:translate(-50%,-50%);border-radius:50%"></div>' +
        '<div class="ln" style="left:27%;right:27%;bottom:2%;height:12.6%;border-bottom:none"></div>' +
        '<div class="ln" style="left:27%;right:27%;top:2%;height:12.6%;border-top:none"></div>') +
        slots + '</section>' +
      '<section class="side">' +
        '<div class="row spread"><div><div class="label">Formation</div><div class="seg" style="margin-top:8px">' + (ACTIVE_FORMS.length < 2 ? '<span class="form-one">' + FORMS[S.lineup.formation].label + '</span>' : '') +
          (ACTIVE_FORMS.length < 2 ? [] : ACTIVE_FORMS).map(function (k) { return '<button data-act="form" data-f="' + k + '" class="' + (S.lineup.formation === k ? 'on' : '') + '">' + FORMS[k].label + '</button>'; }).join('') +
        '</div></div><div class="row">' +
          '<button class="btn" data-act="clear">Clear</button>' +
          (ui.luGame ? '' : '<button class="btn" data-act="loaddef"' + (S.defaultLineup ? '' : ' disabled') + '>Load Default</button>' +
          '<button class="btn primary" data-act="savedef">Save as Default</button>') +
        '</div></div>' + (ui.luGame ? gameModeCard() + panel : wide ? nextGameCard() + leaderboardHtml() + panel : nextGameCard() + panel + '<div class="lb-lineup">' + leaderboardHtml() + '</div>') +
      '</section></div>';
  }

  function assign(i, id) {
    var slots = S.lineup.slots;
    var prev = slots.indexOf(id);
    if (prev !== -1) slots[prev] = slots[i];
    slots[i] = id;
    cleanSubs();
  }
  function cleanSubs() {
    S.lineup.backups = S.lineup.backups.map(function (id, i) {
      var m = id && member(id);
      return m && avail(m) && S.lineup.slots[i] !== id ? id : null;
    });
  }

  // ---------- members ----------
  function memberRows(list) {
    return list.map(function (m) {
      return '<div class="mrow' + (ui.editId === m.id ? ' editing' : '') + '" data-act="editm" data-id="' + m.id + '" role="button" tabindex="0">' +
        '<span class="n">' + esc(m.num) + '</span><span style="font-weight:600">' + esc(m.name) + badges(m) + '</span><span style="color:var(--soft)">' + esc(posText(m)) + '</span>' +
        '<span class="inout"><button data-act="setin" data-id="' + m.id + '" class="' + (m.in && !m.maybe ? 'in' : '') + '">In</button><button data-act="setmaybe" data-id="' + m.id + '" class="' + (m.in && m.maybe ? 'maybe' : '') + '">Maybe</button><button data-act="setout" data-id="' + m.id + '" class="' + (m.in ? '' : 'out') + '">Out</button></span></div>';
    }).join('');
  }
  function membersView() {
    var all = sortedMembers();
    var squad = all.filter(function (m) { return !m.reserve; }), res = all.filter(function (m) { return m.reserve; });
    var inCount = squad.filter(function (m) { return m.in && !m.maybe; }).length;
    var maybeCount = squad.filter(function (m) { return m.in && m.maybe; }).length;
    var head = '<div class="table-head label"><span>No.</span><span>Name</span><span>Pos</span><span>This week</span></div>';
    var d = ui.draft, editing = !!ui.editId;
    var seg = function (act, opts, cur) {
      return '<div class="seg3">' + opts.map(function (o) { return '<button type="button" data-act="' + act + '" data-v="' + o[0] + '" class="' + (cur === o[0] ? 'on' : '') + '" aria-pressed="' + (cur === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div>';
    };
    return '<div class="cols">' +
      '<div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:18px">' +
      '<section class="panel">' +
        '<div class="panel-head"><h1 style="font-size:24px">Squad (' + squad.length + ')</h1><span class="hint"><strong style="color:var(--lime)">' + inCount + ' in</strong>' + (maybeCount ? ', <strong style="color:#F2D45A">' + maybeCount + ' maybe</strong>' : '') + ' this week' + (inCount < 7 && squad.length ? ', <span class="low">short, use a reserve</span>' : '') + '</span></div>' +
        (squad.length ? head + memberRows(squad) : '<div class="empty-note">No players yet. Add your squad to build a lineup.</div>') +
      '</section>' +
      '<section class="panel">' +
        '<div class="panel-head"><h2>Reserves (' + res.length + ')</h2><span class="hint">Our subs when we have too few</span></div>' +
        (res.length ? head + memberRows(res) : '<div class="empty-note">No reserves yet. Add a player and set them to Reserve.</div>') +
      '</section></div>' +
      '<section class="side" style="flex:none;width:360px;max-width:100%">' +
        '<form class="panel form" data-act="savem" autocomplete="off">' +
          '<h2 style="font-size:20px">' + (editing ? 'Edit player' : 'Add player') + '</h2>' +
          seg('type', [['squad', 'Squad'], ['reserve', 'Reserve']], d.reserve ? 'reserve' : 'squad') +
          '<label>Name<input type="text" name="name" placeholder="Player name" value="' + esc(d.name) + '" required></label>' +
          '<label>Number<input type="number" name="num" inputmode="numeric" min="0" max="99" placeholder="e.g. 10" value="' + esc(d.num) + '"></label>' +
          '<div class="form" style="gap:6px"><span class="flabel">Preferred positions (first pick = main)</span><div class="pos4">' +
            POS.map(function (p) { var k = d.positions.indexOf(p); return '<button type="button" data-act="pos" data-p="' + p + '" class="' + (k !== -1 ? 'on' : '') + '" aria-pressed="' + (k !== -1) + '">' + p + (k !== -1 ? '<sup>' + (k + 1) + '</sup>' : '') + '</button>'; }).join('') +
          '</div></div>' +
          '<div class="form" style="gap:6px"><span class="flabel">Foot</span>' + seg('foot', [['R', 'Right'], ['L', 'Left'], ['B', 'Both']], d.foot || 'R') + '</div>' +
          '<div class="form" style="gap:6px"><span class="flabel">Long throw</span>' + seg('lt', [['no', 'No'], ['yes', 'Yes']], d.longThrow ? 'yes' : 'no') + '</div>' +
          '<button type="submit" class="btn primary">' + (editing ? 'Save changes' : 'Add player') + '</button>' +
          (editing ? '<div class="row"><button type="button" class="btn small" data-act="cancelm">Cancel</button><button type="button" class="btn small danger" data-act="delm">' + (ui.confirmRemove ? 'Tap again to remove' : 'Remove player') + '</button></div>' : '') +
        '</form>' +
        '<div class="panel" style="font-size:14px;color:var(--soft);line-height:1.5">Players marked <strong style="color:var(--text)">Out</strong> drop off the Lineup tab for this week. Reserves show under the bench on Lineup. Tap a row to edit.</div>' +
      '</section></div>';
  }

  // ---------- tactics ----------
  var OPP_ROLES = ['GK', 'RCB', 'LCB', 'RM', 'CM', 'LM', 'ST'];
  function oppPanel() {
    return '<div class="opp-panel"><div class="label">Their numbers  |  tap ! for a danger player</div><div class="opp-grid">' + OPP_ROLES.map(function (r, j) {
      var dz = (S.oppDanger || [])[j];
      return '<label><span>' + r + '</span><input type="text" inputmode="numeric" maxlength="3" data-act="oppnum" data-j="' + j + '" value="' + esc((S.oppNums || [])[j] || '') + '" placeholder="#">' +
        '<button type="button" class="dz' + (dz ? ' on' : '') + '" data-act="oppdanger" data-j="' + j + '" aria-label="Mark ' + r + ' as danger player">!</button></label>';
    }).join('') + '</div></div>';
  }
  function play() { return S.plays[ui.ptype] || S.plays.longthrow; }
  function newBoard(n) {
    return { title: 'Board ' + n, note: '', board: true, steps: [st('Start', [[4, 34], [22, 20], [22, 48], [40, 10], [36, 34], [40, 58], [47, 34]], [50, 34], [[101, 34], [83, 20], [83, 48], [65, 10], [69, 34], [65, 58], [58, 34]])] };
  }
  function boardKeys() { return (S.boardList || []).filter(function (k) { return S.plays[k]; }); }
  function openBoardTab() {
    S.boardList = boardKeys();
    if (!S.boardList.length) { var k0 = 'board_' + uid(); S.plays[k0] = newBoard(1); S.boardList.push(k0); save(); }
    if (!ui.boardMode || S.boardList.indexOf(ui.ptype) === -1) { ui.lastPtype = S.plays[ui.ptype] && !S.plays[ui.ptype].board ? ui.ptype : ui.lastPtype; ui.ptype = S.boardList[0]; }
    ui.boardMode = true; ui.tab = 'tactics'; ui.edit = true;
  }
  function boardPicker() {
    return '<div class="types" style="flex-wrap:wrap">' + boardKeys().map(function (k) {
      return '<button data-act="pickboard" data-k="' + k + '" class="' + (ui.ptype === k ? 'on' : '') + '">' + esc(S.plays[k].title) + '</button>';
    }).join('') + '<button data-act="newboard">+ New</button></div>';
  }
  function boardNames() {
    var src = S.defaultLineup || S.lineup;
    var roles = FORMS[src.formation || '231'].roles;
    return [0, 1, 2, 3, 4, 5, 6].map(function (i) {
      var m = src.slots && src.slots[i] ? member(src.slots[i]) : null;
      var fixed = play().names && play().names[i];
      if (fixed === '@thrower') { var th = throwers()[0]; fixed = th ? th.name : 'Thrower'; }
      if (fixed) {
        var fm = S.members.filter(function (x) { return x.name.toLowerCase() === fixed.toLowerCase(); })[0];
        return { num: fm ? (fm.num || '') : '', name: fixed };
      }
      return { num: m ? (m.num || '') : String(i + 1), name: m ? m.name : roles[i] };
    });
  }

  var FOCUS = { when: 'Wed, Jan 6', title: 'Communication', items: [
    ['Defense', 'Call out your marker. Stand behind your man. Touch tight when he gets close. Spot their danger players and give them no space.'],
    ['Offense', 'Talk about every pass. Call for it when you are open.']
  ] };
  function focusCard() {
    return '<div class="focus"><div class="label">Focus for ' + FOCUS.when + '</div><b>' + FOCUS.title + '</b>' +
      FOCUS.items.map(function (x) { return '<div class="focus-row"><span>' + x[0] + '</span><p>' + esc(x[1]) + '</p></div>'; }).join('') + '</div>';
  }
  function tacticsView() {
    var p = play(), a = ui.anim;
    var steps = p.steps.map(function (s, i) {
      var on = i === a.from;
      if (ui.edit) {
        return '<li class="step' + (on ? ' on' : '') + '"><button class="dot" data-act="gostep" data-i="' + i + '" style="border:none" aria-label="Go to step ' + (i + 1) + '">' + (i + 1) + '</button><input type="text" data-act="steptext" data-i="' + i + '" value="' + esc(s.text) + '" aria-label="Step ' + (i + 1) + ' text"></li>';
      }
      return '<li><button class="step' + (on ? ' on' : '') + '" data-act="gostep" data-i="' + i + '"><span class="dot">' + (i + 1) + '</span><span>' + esc(s.text) + '</span></button></li>';
    }).join('');
    var base = baseOf(ui.ptype);
    var tabs = PLAY_TYPES.map(function (t) { return '<button data-act="ptype" data-t="' + t[0] + '" class="' + (base === t[0] ? 'on' : '') + '">' + t[1] + '</button>'; }).join('');
    var variants = VARIANTS[base] ? '<div class="seg" style="flex-wrap:wrap">' + VARIANTS[base].map(function (v) { return '<button data-act="ptype" data-t="' + v[0] + '" class="' + (ui.ptype === v[0] ? 'on' : '') + '" style="height:40px;font-size:14px;padding:0 14px">' + v[1] + '</button>'; }).join('') + '</div>' : '';
    var last = a.from >= p.steps.length - 1 && !a.playing;
    return '<div class="tlayout">' +
        '<div class="boardbox">' +
          '<svg class="tpitch" id="board" viewBox="0 -3 105 76" role="img" aria-label="' + esc(p.title) + ' play"></svg>' +
          '<div class="controls">' +
            '<button class="btn solid" data-act="playpause">' + (a.playing ? 'Pause' : (last ? 'Replay' : 'Play')) + '</button>' +
            '<button class="btn" data-act="restart">Restart</button>' +
            '<span class="stepcount">Step ' + (a.from + 1) + ' of ' + p.steps.length + '</span>' +
          '</div>' +
        '</div>' +
        '<section class="tside">' +
          (ui.boardMode ? '' : focusCard()) + '<div class="types">' + tabs + '<button data-act="boardmode" class="' + (ui.boardMode ? 'on' : '') + '">Board</button></div>' + (ui.boardMode ? boardPicker() : variants) +
          '<div>' +
            (ui.edit ? '<input type="text" data-act="title" value="' + esc(p.title) + '" style="width:100%;font-size:18px;font-weight:700" aria-label="Play title">'
              : '<h1 style="font-size:22px">' + esc(p.title) + (p.draft ? '<span class="draft">DRAFT</span>' : '') + '</h1>') +
            (ui.edit ? '<textarea data-act="note" rows="4" placeholder="Notes" style="width:100%;margin-top:6px">' + esc(p.note || '') + '</textarea>' : '<div class="hint" style="margin-top:4px;white-space:pre-line">' + esc(p.note || '') + '</div>') +
            '</div>' +
          '<ol class="steps">' + steps + '</ol>' +
          (ui.edit ? (p.steps.some(function (x) { return x.opp; }) ? oppPanel() : '') + '<div class="hint">Drag players and the ball to set this step. Tap a number to pick a step.</div>' +
            '<div class="row"><button class="btn small" data-act="addstep">Add step</button><button class="btn small danger" data-act="delstep"' + (p.steps.length < 2 ? ' disabled' : '') + '>Delete</button>' + (ui.boardMode ? '<button class="btn small danger" data-act="delboard">' + (ui.confirmBoard ? 'Tap again to delete board' : 'Delete board') + '</button>' : '<button class="btn small" data-act="resetplay">Reset</button>') + '</div>'
            : '<div class="row hint"><span><span style="color:var(--lime);font-weight:700">solid</span> = ball</span><span><span style="color:var(--text);font-weight:700">dashed</span> = run</span>' + (p.steps.some(function (x) { return x.opp; }) ? '<span><span style="color:var(--orange);font-weight:700">orange</span> = opponents</span>' : '') + (p.pairs ? '<span><span style="color:var(--orange);font-weight:700">dotted</span> = your man</span>' : '') + '</div>') +
          '<div class="row" style="margin-top:auto">' +
            '<button class="btn small" data-act="edit">' + (ui.edit ? 'Done editing' : 'Edit') + '</button>' +
            '<button class="btn small primary" data-act="full">' + (ui.full ? 'Exit full screen' : 'Full screen') + '</button>' +
          '</div>' +
        '</section></div>';
  }

  var SVGNS = 'http://www.w3.org/2000/svg';
  function paintBoard() {
    var svg = document.getElementById('board');
    if (!svg) return;
    var p = play();
    var html = '<defs><marker id="ah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#B8F25C"></path></marker>' +
      '<marker id="aw" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#FFFFFF"></path></marker></defs>';
    html += '<rect x="0" y="-3" width="105" height="76" fill="#185633"></rect>';
    for (var k = 0; k < 10; k++) html += '<rect x="' + (k * 10.5) + '" y="0" width="10.5" height="68" fill="' + (k % 2 ? '#237545' : '#1F6B3F') + '"></rect>';
    var L = 'fill="none" stroke="rgba(255,255,255,0.6)" stroke-width="0.35"';
    html += '<rect x="1.5" y="1.5" width="102" height="65" ' + L + '></rect>' +
      '<line x1="52.5" y1="1.5" x2="52.5" y2="66.5" ' + (ui.ptype === 'defense' ? 'stroke="#B8F25C" stroke-width="0.6" stroke-dasharray="1.6 1.2"' : L) + '></line>' +
      '<circle cx="52.5" cy="34" r="8" ' + L + '></circle>' +
      '<rect x="1.5" y="16" width="14" height="36" ' + L + '></rect><rect x="89.5" y="16" width="14" height="36" ' + L + '></rect>' +
      '<rect x="0" y="30" width="1.5" height="8" fill="rgba(255,255,255,0.85)"></rect><rect x="103.5" y="30" width="1.5" height="8" fill="rgba(255,255,255,0.85)"></rect>' +
      '<text x="100" y="5.5" text-anchor="end" font-size="2.4" font-weight="700" fill="#E5F5D0" font-family="Inter, sans-serif">ATTACKING &#8594;</text>' +
      (ui.ptype === 'defense' ? '<text x="54" y="4.6" font-size="2.2" font-weight="700" fill="#B8F25C" font-family="Inter, sans-serif">PRESS LINE</text>' : '') +
      '<g id="trails"></g><g id="marks"></g>';
    for (var i = 0; i < 7; i++) {
      html += '<g class="pl" data-p="' + i + '" style="cursor:' + (ui.edit ? 'grab' : 'default') + '">' +
        '<circle r="2.9" fill="#F4F7F5" stroke="rgba(0,0,0,0.25)" stroke-width="0.3"></circle>' +
        '<text y="0.75" text-anchor="middle" font-size="' + (BOARD_ROLES[i].length > 2 ? 1.9 : 2.3) + '" font-weight="700" fill="#0E1512" font-family="Space Grotesk, sans-serif">' + BOARD_ROLES[i] + '</text></g>';
    }
    if (p.steps.some(function (x) { return x.opp; })) {
      for (var j = 0; j < 7; j++) {
        var onum = (S.oppNums || [])[j], olab = onum ? String(onum) : OPP_ROLES[j];
        var odz = (S.oppDanger || [])[j];
        html += '<g class="pl" data-p="o' + j + '" style="cursor:' + (ui.edit ? 'grab' : 'default') + '">' + (odz ? '<circle r="4.2" fill="none" stroke="#FF3B5C" stroke-width="0.7" class="dz-ring"></circle>' : '') + '<circle r="2.9" fill="' + (odz ? '#FF6B6B' : '#F2A65A') + '" stroke="#0E1512" stroke-width="0.4"></circle>' +
          (odz ? '<g transform="translate(2.6 -2.6)"><circle r="1.25" fill="#FF3B5C" stroke="#fff" stroke-width="0.25"></circle><text y="0.55" text-anchor="middle" font-size="1.6" font-weight="800" fill="#fff" font-family="Inter, sans-serif">!</text></g>' : '') +
          '<text y="' + (onum ? 0.85 : 0.7) + '" text-anchor="middle" font-size="' + (onum ? 2.5 : olab.length > 2 ? 1.8 : 2.2) + '" font-weight="700" fill="#0E1512" font-family="Space Grotesk, sans-serif">' + esc(olab) + '</text>' +
          (onum ? '<text y="4.6" text-anchor="middle" font-size="1.6" font-weight="700" fill="#F2A65A" font-family="Inter, sans-serif">' + OPP_ROLES[j] + '</text>' : '') + '</g>';
      }
    }
    html += '<g class="pl" data-p="ball" style="cursor:' + (ui.edit ? 'grab' : 'default') + '"><circle r="1.2" fill="#FFFFFF" stroke="#0E1512" stroke-width="0.35"></circle></g>';
    svg.innerHTML = html;
    if (ui.anim.from > p.steps.length - 1) ui.anim.from = p.steps.length - 1;
    drawTrails();
    placeAt(ui.anim.from, ui.anim.prog);
    if (ui.anim.playing) startLoop();
  }

  function drawTrails() {
    var g = document.getElementById('trails');
    if (!g) return;
    var p = play(), i = ui.anim.from, a = p.steps[i], b = p.steps[i + 1], h = '';
    if (b && !ui.edit) {
      for (var k = 0; k < 7; k++) {
        var dx = b.pos[k][0] - a.pos[k][0], dy = b.pos[k][1] - a.pos[k][1];
        if (Math.sqrt(dx * dx + dy * dy) > 2.5) h += line(a.pos[k], b.pos[k], '#FFFFFF', 0.45, '1.4 1.1', 'aw');
      }
      var bdx = b.ball[0] - a.ball[0], bdy = b.ball[1] - a.ball[1];
      if (Math.sqrt(bdx * bdx + bdy * bdy) > 1.5) h += line(a.ball, b.ball, '#B8F25C', 0.6, '', 'ah');
    }
    g.innerHTML = h;
  }
  function line(p1, p2, color, w, dash, mk) {
    var dx = p2[0] - p1[0], dy = p2[1] - p1[1], d = Math.sqrt(dx * dx + dy * dy) || 1, s = 3.2 / d, e = 3.4 / d;
    if (s + e > 0.9) { s = 0.2; e = 0.2; }
    return '<line x1="' + (p1[0] + dx * s) + '" y1="' + (p1[1] + dy * s) + '" x2="' + (p2[0] - dx * e) + '" y2="' + (p2[1] - dy * e) + '" stroke="' + color + '" stroke-width="' + w + '"' + (dash ? ' stroke-dasharray="' + dash + '"' : '') + ' marker-end="url(#' + mk + ')" opacity="0.9"></line>';
  }

  function ease(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function placeAt(from, prog) {
    var p = play(), a = p.steps[from], b = p.steps[from + 1] || a, t = ease(prog);
    var nodes = document.querySelectorAll('#board .pl'), pos = [], opos = [];
    Array.prototype.forEach.call(nodes, function (n) {
      var k = n.getAttribute('data-p');
      var pa, pb;
      if (k === 'ball') { pa = a.ball; pb = b.ball; }
      else if (k.charAt(0) === 'o') { var oi = Number(k.slice(1)); pa = (a.opp || [])[oi] || [-10, -10]; pb = (b.opp || a.opp || [])[oi] || pa; }
      else { pa = a.pos[k]; pb = b.pos[k]; }
      var x = pa[0] + (pb[0] - pa[0]) * t, y = pa[1] + (pb[1] - pa[1]) * t;
      if (k === 'ball') { pos.forEach(function (q) { if (Math.abs(q[0] - x) < 2.4 && Math.abs(q[1] - y) < 2.4) { x = q[0] + 2.6; y = q[1] + 1.6; } }); }
      else if (k.charAt(0) !== 'o') pos[k] = [x, y];
      if (k.charAt(0) === 'o') opos[Number(k.slice(1))] = [x, y];
      n.setAttribute('transform', 'translate(' + x.toFixed(2) + ' ' + y.toFixed(2) + ')');
    });
    var mk = document.getElementById('marks');
    if (mk) {
      var pairs = (p.pairs || []).map(function (q) { return q.slice(); });
      (a.swaps || []).forEach(function (sw) { var hit = false; pairs.forEach(function (q) { if (q[0] === sw[0]) { q[1] = sw[1]; hit = true; } }); if (!hit) pairs.push(sw.slice()); });
      var h = '';
      pairs.forEach(function (q) {
        var m = pos[q[0]], o = opos[q[1]];
        if (m && o) h += '<line x1="' + m[0].toFixed(2) + '" y1="' + m[1].toFixed(2) + '" x2="' + o[0].toFixed(2) + '" y2="' + o[1].toFixed(2) + '" stroke="#F2A65A" stroke-width="0.35" stroke-dasharray="0.8 0.8" opacity="0.8"></line>';
      });
      mk.innerHTML = h;
    }
  }

  var raf = null;
  function stopLoop() { if (raf) cancelAnimationFrame(raf); raf = null; }
  function startLoop() {
    stopLoop();
    var a = ui.anim;
    a.t0 = performance.now() - (a.phase === 'move' ? a.prog * MOVE_MS : 0);
    function tick(now) {
      if (!a.playing) return;
      var p = play();
      if (a.phase === 'hold') {
        if (now - a.t0 >= HOLD_MS) { a.phase = 'move'; a.t0 = now; }
      } else {
        a.prog = Math.min(1, (now - a.t0) / MOVE_MS);
        placeAt(a.from, a.prog);
        if (a.prog >= 1) {
          a.from += 1; a.prog = 0; a.phase = 'hold'; a.t0 = now;
          if (a.from >= p.steps.length - 1) { a.playing = false; render(); return; }
          refreshStepUi();
        }
      }
      raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);
  }
  function refreshStepUi() {
    drawTrails();
    var items = document.querySelectorAll('.steps .step');
    Array.prototype.forEach.call(items, function (el, i) { el.classList.toggle('on', i === ui.anim.from); });
    var hint = document.querySelector('.stepcount');
    if (hint) hint.textContent = 'Step ' + (ui.anim.from + 1) + ' of ' + play().steps.length;
  }
  function resetAnim() { ui.anim.from = 0; ui.anim.prog = 0; ui.anim.playing = false; ui.anim.phase = 'move'; }

  // drag in edit mode
  var drag = null;
  document.addEventListener('pointerdown', function (e) {
    if (!ui.edit || ui.tab !== 'tactics') return;
    var g = e.target.closest && e.target.closest('#board .pl');
    if (!g) return;
    e.preventDefault();
    drag = { k: g.getAttribute('data-p'), svg: document.getElementById('board') };
    try { drag.svg.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  });
  document.addEventListener('pointermove', function (e) {
    if (!drag) return;
    var pt = drag.svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
    var loc = pt.matrixTransform(drag.svg.getScreenCTM().inverse());
    var x = Math.max(1, Math.min(104, loc.x)), y = Math.max(-1.5, Math.min(71, loc.y));
    var s = play().steps[ui.anim.from];
    var r = [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
    if (drag.k === 'ball') s.ball = r;
    else if (drag.k.charAt(0) === 'o') { if (s.opp) s.opp[Number(drag.k.slice(1))] = r; }
    else s.pos[drag.k] = r;
    placeAt(ui.anim.from, 0);
  });
  document.addEventListener('pointerup', function () { if (drag) { drag = null; save(); } });

  // ---------- events ----------
  document.getElementById('tabs').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    ui.sel = null; ui.full = false; resetAnim();
    ui.tab = b.dataset.tab;
    render();
    if (ui.tab === 'matches') {
      fetch('/api/state', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (d) {
        if (!d || !Array.isArray(d.matches)) return;
        var fresh = {}; d.matches.forEach(function (m) { fresh[m.id] = m; });
        (S.matches || []).forEach(function (m) { if (fresh[m.id]) { m.mvp = fresh[m.id].mvp; m.names = Object.assign({}, fresh[m.id].names, m.names); } });
        if (ui.tab === 'matches') render();
      }).catch(function () {});
    }
  });

  document.getElementById('app').addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]'); if (!el) return;
    var act = el.getAttribute('data-act');
    var d = el.dataset;
    switch (act) {
      // lineup
      case 'form': if (S.lineup.formation !== d.f) { arrange(d.f); S.lineup.formation = d.f; cleanSubs(); save(); } render(); break;
      case 'slot': {
        var i = Number(d.i);
        if (ui.sel && ui.sel.kind === 'bench') { assign(i, ui.sel.id); ui.sel = null; save(); }
        else if (ui.sel && ui.sel.kind === 'slot' && ui.sel.i === i) ui.sel = null;
        else { ui.sel = { kind: 'slot', i: i }; ui.mode = 'starter'; }
        render(); break;
      }
      case 'bench':
        if (ui.sel && ui.sel.kind === 'slot') {
          if (ui.mode === 'backup') { S.lineup.backups[ui.sel.i] = d.id; }
          else { assign(ui.sel.i, d.id); }
          cleanSubs(); save();
        }
        else if (ui.sel && ui.sel.kind === 'bench' && ui.sel.id === d.id) ui.sel = null;
        else ui.sel = { kind: 'bench', id: d.id };
        render(); break;
      case 'mode': ui.mode = d.m; render(); break;
      case 'unsel': ui.sel = null; render(); break;
      case 'clearBackup': S.lineup.backups[ui.sel.i] = null; save(); render(); break;
      case 'toBench': S.lineup.slots[ui.sel.i] = null; cleanSubs(); save(); render(); break;
      case 'savenext': {
        var g = nextGame(); if (!g) break;
        var tm = g.m;
        if (!tm) { tm = freshMatch(); tm.id = uid(); tm.opp = g.opp; tm.date = g.date; S.matches = S.matches || []; S.matches.push(tm); }
        tm.lineup = snapLineup(); save(); toast('Lineup saved for ' + niceDate(tm.date)); render(); break;
      }
      case 'savedef': S.defaultLineup = clone(S.lineup); save(); toast('Saved as Default'); render(); break;
      case 'loaddef':
        if (S.defaultLineup) {
          S.lineup = clone(S.defaultLineup);
          if (!Array.isArray(S.lineup.backups)) S.lineup.backups = [null, null, null, null, null, null, null];
          delete S.lineup.subs;
          S.lineup.slots = S.lineup.slots.map(function (id) { var m = id && member(id); return m && m.in ? id : null; });
          cleanSubs(); ui.sel = null; save(); toast('Default loaded'); render();
        }
        break;
      case 'clear': S.lineup.slots = [null, null, null, null, null, null, null]; S.lineup.backups = [null, null, null, null, null, null, null]; ui.sel = null; save(); render(); break;

      // members
      case 'setin': case 'setmaybe': case 'setout': {
        e.stopPropagation();
        var m = member(d.id); if (!m) break;
        m.in = act !== 'setout';
        m.maybe = act === 'setmaybe';
        if (!m.in) { var ix = S.lineup.slots.indexOf(m.id); if (ix !== -1) S.lineup.slots[ix] = null; }
        cleanSubs(); save(); render(); break;
      }
      case 'editm': {
        var mm = member(d.id); if (!mm) break;
        ui.editId = mm.id; ui.confirmRemove = false;
        ui.draft = { name: mm.name, num: mm.num, positions: (mm.positions || ['MID']).slice(), longThrow: !!mm.longThrow, foot: mm.foot || 'R', reserve: !!mm.reserve };
        render(); break;
      }
      case 'pos': {
        syncDraft();
        var ps = ui.draft.positions, at = ps.indexOf(d.p);
        if (at === -1) ps.push(d.p); else ps.splice(at, 1);
        ui.draft.positions = ps;
        render(); break;
      }
      case 'lt': syncDraft(); ui.draft.longThrow = d.v === 'yes'; render(); break;
      case 'foot': syncDraft(); ui.draft.foot = d.v; render(); break;
      case 'type': syncDraft(); ui.draft.reserve = d.v === 'reserve'; render(); break;
      case 'cancelm': ui.editId = null; ui.confirmRemove = false; ui.draft = { name: '', num: '', positions: [], foot: 'R', longThrow: false, reserve: false }; render(); break;
      case 'delm':
        if (!ui.confirmRemove) { syncDraft(); ui.confirmRemove = true; render(); break; }
        S.members = S.members.filter(function (x) { return x.id !== ui.editId; });
        S.lineup.slots = S.lineup.slots.map(function (id) { return id === ui.editId ? null : id; });
        if (S.defaultLineup) S.defaultLineup.slots = S.defaultLineup.slots.map(function (id) { return id === ui.editId ? null : id; });
        cleanSubs();
        ui.editId = null; ui.confirmRemove = false; ui.draft = { name: '', num: '', positions: [], foot: 'R', longThrow: false, reserve: false };
        save(); render(); break;

      // matches
      case 'score': { var sd = ui.mdraft; sd[d.s] = Math.max(0, sd[d.s] + Number(d.d)); render(); break; }
      case 'mmode': ui.mmode = d.v; render(); break;
      case 'mview': ui.mview = d.v; render(); break;
      case 'uselineup': ui.mdraft.lineup = snapLineup(); ui.luEdit = false; render(); break;
      case 'golineup': enterGameLineup(d.id); render(); window.scrollTo(0, 0); break;
      case 'ludone': exitGameLineup(true); save(); toast('Lineup saved'); render(); break;
      case 'lucancel': exitGameLineup(false); render(); break;
      case 'lusub': { var qi = ui.luSquad.indexOf(d.id); if (qi === -1) ui.luSquad.push(d.id); else ui.luSquad.splice(qi, 1); save(); render(); break; }
      case 'openfx': ui.openFx = ui.openFx === d.id ? null : d.id; render(); break;
      case 'lscore': case 'lclear': {
        var fx = S.league.fixtures.filter(function (x) { return x.id === d.id; })[0]; if (!fx) break;
        if (act === 'lclear') { fx.hs = null; fx.as = null; }
        else { var cur = fx[d.s] == null ? 0 : fx[d.s]; fx[d.s] = Math.max(0, cur + Number(d.d)); if (fx.hs == null) fx.hs = 0; if (fx.as == null) fx.as = 0; }
        save(); render(); break;
      }
      case 'opengame': ui.openGame = ui.openGame === d.id ? null : d.id; ui.mvpChange = false; render(); break;
      case 'mvpchange': ui.mvpChange = true; render(); break;
      case 'mvpvote': { var gm = S.matches.filter(function (x) { return x.id === d.g; })[0]; if (gm) sendVote(gm, d.id); break; }
      case 'chipadd': { var o1 = ui.mdraft[ui.mmode]; o1[d.id] = (o1[d.id] || 0) + 1; render(); break; }
      case 'chipsub': { var o2 = ui.mdraft[ui.mmode]; o2[d.id] = Math.max(0, (o2[d.id] || 0) - 1); if (!o2[d.id]) delete o2[d.id]; render(); break; }
      case 'editgame': { var g0 = S.matches.filter(function (x) { return x.id === d.id; })[0]; if (g0) { ui.mdraft = clone(g0); ui.mdraft.goals = ui.mdraft.goals || {}; ui.mdraft.assists = ui.mdraft.assists || {}; ui.confirmGame = false; ui.luEdit = false; } render(); break; }
      case 'cancelgame': ui.mdraft = freshMatch(); ui.confirmGame = false; ui.luEdit = false; render(); break;
      case 'delgame':
        if (!ui.confirmGame) { ui.confirmGame = true; render(); break; }
        S.matches = S.matches.filter(function (x) { return x.id !== ui.mdraft.id; });
        ui.mdraft = freshMatch(); ui.confirmGame = false; ui.luEdit = false; save(); toast('Game deleted'); render(); break;
      case 'savegame': {
        var g1 = clone(ui.mdraft), names = g1.names || {};
        ['goals', 'assists'].forEach(function (k) { Object.keys(g1[k]).forEach(function (id) { var mm = member(id); if (mm) names[id] = mm.name; }); });
        g1.names = names;
        if (g1.id) { S.matches = S.matches.map(function (x) { return x.id === g1.id ? g1 : x; }); toast('Game updated'); }
        else { g1.id = uid(); if (!g1.lineup) g1.lineup = snapLineup(); S.matches.push(g1); toast('Game ' + S.matches.length + ' added'); }
        ui.mdraft = freshMatch(); ui.confirmGame = false; ui.luEdit = false; save(); render(); break;
      }

      // tactics
      case 'ptype': if (ui.boardMode) { ui.boardMode = false; ui.edit = false; } ui.ptype = d.t; resetAnim(); render(); break;
      case 'boardmode': openBoardTab(); resetAnim(); render(); break;
      case 'playpause': {
        var a = ui.anim, p = play();
        if (a.playing) { a.playing = false; stopLoop(); render(); break; }
        if (a.from >= p.steps.length - 1) resetAnim();
        if (ui.edit) ui.edit = false;
        a.playing = true; render(); break;
      }
      case 'restart': resetAnim(); render(); break;
      case 'gostep': ui.anim.playing = false; ui.anim.from = Number(d.i); ui.anim.prog = 0; ui.anim.phase = 'move'; render(); break;
      case 'edit': ui.edit = !ui.edit; ui.anim.playing = false; ui.anim.prog = 0; render(); break;
      case 'full': ui.full = !ui.full; render(); break;
      case 'addstep': {
        var pl = play(), cur = pl.steps[ui.anim.from];
        var ns = { text: 'New step', pos: clone(cur.pos), ball: clone(cur.ball) }; if (cur.opp) ns.opp = clone(cur.opp);
        pl.steps.splice(ui.anim.from + 1, 0, ns);
        ui.anim.from += 1; save(); render(); break;
      }
      case 'delstep': {
        var pd = play(); if (pd.steps.length < 2) break;
        pd.steps.splice(ui.anim.from, 1); ui.anim.from = Math.max(0, ui.anim.from - 1); save(); render(); break;
      }
      case 'oppdanger': { S.oppDanger = S.oppDanger || [false, false, false, false, false, false, false]; var dj = Number(d.j); S.oppDanger[dj] = !S.oppDanger[dj]; save(); render(); break; }
      case 'pickboard': ui.ptype = d.k; ui.confirmBoard = false; resetAnim(); render(); break;
      case 'newboard': { var nk = 'board_' + uid(); S.plays[nk] = newBoard(boardKeys().length + 1); S.boardList = boardKeys().concat([nk]); ui.ptype = nk; ui.edit = true; resetAnim(); save(); render(); break; }
      case 'delboard': {
        if (!ui.confirmBoard) { ui.confirmBoard = true; render(); break; }
        ui.confirmBoard = false; delete S.plays[ui.ptype]; S.boardList = boardKeys();
        if (!S.boardList.length) { var k1 = 'board_' + uid(); S.plays[k1] = newBoard(1); S.boardList.push(k1); }
        ui.ptype = S.boardList[0]; resetAnim(); save(); render(); break;
      }
      case 'resetplay': S.plays[ui.ptype] = seedPlays()[ui.ptype]; resetAnim(); save(); toast('Play reset'); render(); break;
    }
  });

  function syncDraft() {
    var f = document.querySelector('form[data-act="savem"]'); if (!f) return;
    ui.draft.name = f.elements.name.value; ui.draft.num = f.elements.num.value;
  }

  document.getElementById('app').addEventListener('submit', function (e) {
    var f = e.target; if (f.getAttribute('data-act') !== 'savem') return;
    e.preventDefault();
    var name = f.elements.name.value.trim(), num = f.elements.num.value.trim();
    if (!name) { toast('Add a name'); return; }
    if (!ui.draft.positions.length) { toast('Pick at least one position'); return; }
    if (ui.editId) {
      var m = member(ui.editId);
      if (m) { m.name = name; m.num = num; m.positions = ui.draft.positions.slice(); m.longThrow = !!ui.draft.longThrow; m.foot = ui.draft.foot || 'R'; if (!!ui.draft.reserve && !m.reserve && m.in) m.maybe = true; m.reserve = !!ui.draft.reserve; delete m.pos; }
      toast('Player updated');
    } else {
      S.members.push({ id: uid(), name: name, num: num, positions: ui.draft.positions.slice(), longThrow: !!ui.draft.longThrow, foot: ui.draft.foot || 'R', reserve: !!ui.draft.reserve, in: true, maybe: !!ui.draft.reserve });
      toast(name + ' added');
    }
    ui.editId = null; ui.confirmRemove = false; ui.draft = { name: '', num: '', positions: [], foot: 'R', longThrow: false, reserve: false };
    save(); render();
  });

  document.getElementById('app').addEventListener('change', function (e) {
    var act = e.target.getAttribute('data-act');
  });
  document.getElementById('app').addEventListener('input', function (e) {
    var act = e.target.getAttribute('data-act');
    if (act === 'steptext') { play().steps[Number(e.target.dataset.i)].text = e.target.value; save(); }
    if (act === 'title') { play().title = e.target.value; save(); }
    if (act === 'note') { play().note = e.target.value; save(); }
    if (act === 'oppnum') { S.oppNums = S.oppNums || ['', '', '', '', '', '', '']; S.oppNums[Number(e.target.dataset.j)] = e.target.value.replace(/[^0-9]/g, '').slice(0, 3); save(); paintBoard(); }
    if (act === 'mopp') ui.mdraft.opp = e.target.value;
    if (act === 'mdate') ui.mdraft.date = e.target.value;
  });
  document.getElementById('app').addEventListener('keydown', function (e) {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('mrow')) { e.preventDefault(); e.target.click(); }
  });

  var lastWide = isWide();
  window.addEventListener('resize', function () { var w = isWide(); if (w !== lastWide) { lastWide = w; if (ui.tab === 'lineup') render(); } });
  render();
  load();
})();
