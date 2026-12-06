/* War of Ages web tester: Horde Defense on screen. The stage list and the stronghold, getting ready, the fight and its results.
   The rules are in horde-engine.js; this file draws them and takes the player's taps.
   Places on the road are (d, s): d is how far up the road (0 the wall, 1 the far end), s is across it (-1 to 1). */
(function () {
  'use strict';
  var W = window.WOA, D = W.D, HD = D.horde, S = W.State, H = W.Horde, UI = W.UI, h = UI.h;
  var V = W.HordeView = {}, cur = null, tab = 'stages';
  var TAU = Math.PI * 2, STEP = 1 / 60, PAD = 8, HERO_D = -0.035, BACK_D = -0.1;
  var TM = { attack: { dur: 0.7, hit: 0.32 }, cast: { dur: 0.9, hit: 0.45 }, dead: { dur: 1.1 }, victory: { dur: 1.2 }, walk: { dur: 0.8 } };
  function tm(p) { try { var t = W.Units.timing[p]; if (t && t.dur) return t; } catch (e) {} return TM[p]; }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
  function mmss(t) { t = Math.max(0, Math.floor(t)); return Math.floor(t / 60) + ':' + ('0' + t % 60).slice(-2); }
  function weaponOf(id) { return HD.weapons[HD.heroWeapon[id] || 'blade']; }
  function specOf(id) { return HD.roles[D.heroes[id].role].special; }
  /* the level the horde comes at (see matchLevel in data.js) */
  function fightLevel(st, team) {
    var top = 1; team.forEach(function (id) { top = Math.max(top, S.level(id)); });
    return HD.matchLevel === 'top' ? top : HD.matchLevel === 'up' ? Math.max(st.lvl, top) : st.lvl;
  }
  /* Experience for a win is counted at the lower of the stage's own level and the heroes' best, so jumping ahead does not shower low heroes with levels. */
  function xpFor(st, team) {
    var top = 1; team.forEach(function (id) { top = Math.max(top, S.level(id)); });
    return D.hordeHeroXp(Math.min(HD.stages[st.n - 1].lvl, top));
  }
  function gateOf(team) {
    var hp = 0;
    team.forEach(function (id) { hp += S.stats(id).hp * (D.heroes[id].role === 'defense' ? HD.gateShare.defense : HD.gateShare.other); });
    return Math.round(hp * (1 + HD.gateStep * S.hordeLevel('gate')));
  }

  /* ================= The stage list and the stronghold ================= */
  UI.screen('horde', { nav: 'campaign', render: function (p, prm) {
    if (prm.tab) { tab = prm.tab; prm.tab = ''; }
    var free = S.hordeFree();
    p.appendChild(h('div.row.pre-head', null,
      UI.btn('', 'dark iconbtn', function () { UI.go('campaign'); }, { icon: 'back', sound: 'ui_back' }),
      h('div.grow', null, h('h2', { text: 'Horde Defense' }), h('div.small.dim', { text: 'Hold the gate while the horde comes down the road.' })),
      h('span.chip', null, UI.icon('star', 18), S.hordeStars() + ' / ' + HD.stages.length * 3)));
    var tabs = h('div.tabs');
    [['stages', 'Stages'], ['hold', 'Stronghold' + (free > 0 ? ' · ' + plural(free, 'star', 'stars') + ' to spend' : '')]].forEach(function (t) {
      tabs.appendChild(h('button.tab' + (tab === t[0] ? '.on' : ''), { type: 'button', onclick: function () { UI.sfx('tab'); tab = t[0]; UI.refresh(); } }, t[1]));
    });
    p.appendChild(tabs);
    if (tab === 'hold') stronghold(p); else stageList(p);
    p.appendChild(h('p.tiny.dim', { style: 'text-align:center;margin:12px 0 0', text: 'Every name, number and picture in this mode is a stand-in.' }));
  } });

  function stageList(p) {
    var next = S.hordeNextStage();
    p.appendChild(h('div.panel.wood.chapter-head.hd-how', null,
      h('div', null, UI.icon('shield', 18), h('span', null, 'Your heroes stand behind the gate. ', h('b', { text: 'The gate is the life bar:' }), ' if it falls, the fight is lost.')),
      h('div', null, UI.icon('rune', 18), h('span', null, h('b', { text: 'Battle runes' }), ' drift down the road. Each offers two heroes: choose whose weapon grows for this fight.')),
      h('div', null, UI.icon('frenzy', 18), h('span', null, 'Tap a hero\'s picture when it glows to set off their special. Tap an enemy to turn every weapon on it.')),
      h('div', null, UI.icon('star', 18), h('span', null, 'Stars come from how much of the gate is left. They build the ', h('b', { text: 'stronghold' }), ': more heroes, a stronger gate, wall defences.'))));
    var list = h('div.stage-list');
    for (var n = 1; n <= HD.stages.length; n++) (function (n) {
      var st = D.hordeStage(n), ss = S.hordeStage(n), open = S.hordeOpen(n), boss = st.count.warlord ? st.types.E : st.count.champion ? st.types.B : null;
      list.appendChild(h('div.panel.tight.stage-row' + (open ? '' : '.locked') + (st.boss ? '.boss' : '') + (n === next && !ss.clears ? '.next' : ''), { onclick: function () {
          if (!open) { UI.sfx('ui_error'); UI.toast('Win the stage before this one first.', true); return; }
          UI.sfx('ui_tap'); UI.go('hordeprep', { n: n }); } },
        boss ? UI.face(boss, 44, 'bossface') : h('div.num', { text: String(n) }),
        h('div.grow', null, h('div.nm', { text: st.name }),
          h('div.tiny.dim', { text: st.total + ' enemies · ' + st.kinds.map(function (k) { return HD.kinds[k].name; }).join(', ') })),
        open ? UI.stars(ss.stars, 18) : UI.icon('lock', 22)));
    })(n);
    p.appendChild(list);
  }

  function pips(l, max) { var s = h('span.hd-pips'); for (var i = 0; i < max; i++) s.appendChild(h('i' + (i < l ? '.on' : ''))); return s; }
  function defLine(k, l) {
    var d = HD.defs[k], i = l - 1;
    if (k === 'volley') return d.n[i] + ' arrows every ' + d.every[i] + ' seconds';
    if (k === 'fire') return 'a pot every ' + d.every[i] + ' seconds, burning for ' + d.dur[i];
    if (k === 'frost') return 'slows by ' + Math.round(d.slow[i] * 100) + '%' + (d.vuln[i] ? ', and slowed enemies take ' + Math.round(d.vuln[i] * 100) + '% more damage' : '');
    if (k === 'javelin') return 'a javelin every ' + d.every[i] + ' seconds';
    if (k === 'thunder') return 'a strike every ' + d.every[i] + ' seconds' + (d.chain[i] ? ', jumping to ' + plural(d.chain[i], 'more enemy', 'more enemies') : '');
    return 'wounds everything at the wall' + (d.slow[i] ? ' and slows it by ' + Math.round(d.slow[i] * 100) + '%' : '');
  }
  function buildRow(id, def, text, note) {
    var lvl = S.hordeLevel(id), nx = S.hordeNext(id), free = S.hordeFree();
    var btn = nx ? UI.btn(lvl ? 'Level ' + nx.lvl : 'Build', (nx.cost <= free ? 'gold' : 'dark') + ' sm', function () { if (S.hordeBuild(id)) { UI.sfx('upgrade'); UI.refresh(); } },
        { cost: { icon: 'star', n: nx.cost }, off: nx.cost > free, why: 'That costs ' + plural(nx.cost, 'star', 'stars') + ' and you have ' + free + ' to spend. Win more stars in the stages, or take the stronghold down and build it another way.' })
      : h('span.tag.legendary', { text: 'Finished' });
    return h('div.panel.tight.hd-build' + (lvl ? '.has' : ''), null,
      h('div.hd-build-ic', null, UI.icon(def.icon, 34)),
      h('div.grow', null,
        h('div.row.between', null, h('span.nm', { text: def.name }), pips(lvl, def.cost.length)),
        h('div.small', { text: text }),
        note ? h('div.tiny.dim', { text: note }) : null),
      btn);
  }
  function stronghold(p) {
    var free = S.hordeFree(), spent = S.hordeSpent();
    p.appendChild(h('div.panel.wood.chapter-head', null,
      h('div.row.between', null, h('h2', { text: 'The stronghold' }), h('span.chip', null, UI.icon('star', 18), free + ' to spend')),
      h('p.small.dim', { style: 'margin:6px 0 0', text: 'Stars won in Horde Defense build the stronghold. There are never enough for everything, so build for the stage in front of you. Taking it down gives every star back.' })));
    p.appendChild(UI.titleBar('The gate'));
    var a = h('div.hd-builds');
    HD.buildOrder.forEach(function (id) {
      var def = HD.builds[id], l = S.hordeLevel(id), nx = S.hordeNext(id);
      a.appendChild(buildRow(id, def, nx ? def.text[nx.lvl - 1] : def.text[l - 1], l && nx ? 'Now: ' + def.text[l - 1] : null));
    });
    p.appendChild(a);
    p.appendChild(UI.titleBar('Wall defences'));
    var b = h('div.hd-builds');
    HD.defOrder.forEach(function (k) {
      var def = HD.defs[k], l = S.hordeLevel('def_' + k), nx = S.hordeNext('def_' + k);
      var note = (l ? 'Now: ' + defLine(k, l) + '. ' : '') + (nx ? 'Level ' + nx.lvl + ': ' + defLine(k, nx.lvl) + '. ' : '') + 'Best against: ' + def.good;
      b.appendChild(buildRow('def_' + k, def, def.text, note));
    });
    p.appendChild(b);
    p.appendChild(h('div.row.wrap', { style: 'justify-content:center' },
      UI.btn('Take it all down', 'dark sm', function () {
        UI.confirm('Take the stronghold down?', 'Every star you spent comes back, and you can build it another way. It costs nothing.', 'Take it down', function () { S.hordeRebuild(); UI.sfx('sell'); UI.refresh(); });
      }, { icon: 'swap', off: !spent, why: 'Nothing has been built yet.' }),
      UI.btn('+5 stars (testing)', 'dark sm', function () { S.cheat('hordestars'); UI.sfx('star'); UI.refresh(); }, { icon: 'star' })));
  }

  /* ================= Getting ready ================= */
  UI.screen('hordeprep', { nav: 'campaign', render: function (p, prm) {
    var n = prm.n || S.hordeNextStage(), st = D.hordeStage(n), ss = S.hordeStage(n), first = !ss.clears;
    var posts = S.hordePosts(), crews = S.hordeCrews(), team = S.hordeTeam(), built = S.hordeDefs(), manned = S.hordeManned(), i;
    p.appendChild(h('div.row.pre-head', null,
      UI.btn('', 'dark iconbtn', function () { UI.go('horde', { tab: 'stages' }); }, { icon: 'back', sound: 'ui_back' }),
      h('div.grow', null, h('h2', { text: st.name }), h('div.small.dim', { text: 'Horde Defense · Stage ' + n + ' of ' + HD.stages.length })),
      UI.stars(ss.stars, 20)));
    var grid = h('div.grid.two');
    var foes = h('div.panel.pre-foes', null, h('div.tiny.caps.gold', { text: 'What is coming  ·  ' + st.total + ' of ' + st.foe }));
    st.kinds.forEach(function (k) {
      var K = HD.kinds[k];
      foes.appendChild(h('div.hd-kind' + (K.boss ? '.boss' : ''), null, UI.face(st.types[K.look], 40),
        h('div.grow', null, h('div.nm', null, K.name, h('span.dim', { text: '  ×' + st.count[k] })),
          h('div.tiny.dim', { text: K.text }), h('div.tiny.gold', { text: 'Answer: ' + K.weak }))));
    });
    grid.appendChild(foes);
    grid.appendChild(h('div.panel.pre-rewards', null, h('div.tiny.caps.gold', { text: 'Rewards for winning' }),
      h('div.rew', null, UI.icon('star', 24), 'Up to ', h('b', { text: '3 stars' }), ' for the stronghold'),
      h('div.rew', null, UI.icon('silver', 24), h('b', { text: W.fmt(st.silver * (first ? 3 : 1)) }), ' Silver', first ? h('span.tag.legendary', { text: 'First win ×3' }) : null),
      h('div.rew', null, UI.icon('upgrade', 24), h('b', { text: W.fmt(xpFor(st, team)) }), ' experience for each hero'),
      first ? UI.matRows(st.boss ? D.rewards.firstClearBoss : D.rewards.firstClear, 24, ', first win') : null,
      h('div.tiny.dim', { style: 'margin-top:6px', text: '3 stars: 70% of the gate is still standing. 2 stars: 35%. Heroes do not fall in this mode; the gate does.' })));
    p.appendChild(grid);

    var tp = h('div.panel.pre-team', null, h('div.row.between.wrap', null,
      h('div.tiny.caps.gold', { text: 'At the gate  ·  ' + team.length + ' of ' + posts }),
      h('span.small', null, UI.icon('shield', 18), ' Gate strength ', h('b', { text: W.fmt(gateOf(team)) }))));
    var slots = h('div.team-slots');
    slots.style.gridTemplateColumns = 'repeat(' + Math.min(5, Math.max(4, posts + 1)) + ', 1fr)';
    for (i = 0; i < posts; i++) (function (i) {
      var id = team[i];
      if (id) slots.appendChild(UI.heroCard(id, { level: S.level(id), sub: weaponOf(id).name, onclick: function () { team.splice(i, 1); S.setHordeTeam(team); UI.refresh(); } }));
      else slots.appendChild(h('div.card.hero-card.emptyslot', null, UI.icon('plus', 28, { dim: 0.5 })));
    })(i);
    if (posts < 5) slots.appendChild(h('div.card.hero-card.emptyslot.hd-lockslot', { onclick: function () { UI.sfx('ui_error'); UI.toast('Build Hero posts in the stronghold to bring another hero to the gate.', true); } }, UI.icon('lock', 24, { dim: 0.5 })));
    tp.appendChild(slots);
    var tl = h('div.hd-teamlist');
    team.forEach(function (id) {
      var d = D.heroes[id], wp = weaponOf(id), sp = specOf(id);
      tl.appendChild(h('div.hd-teamrow', null, UI.icon(wp.icon, 20),
        h('span', null, h('b', { text: d.name }), ' · ' + UI.roleName(d.role) + ' · ' + wp.name + '. ', h('span.dim', { text: wp.text + ' ' + HD.roles[d.role].text + ' Special, ' + sp.name + ': ' + sp.text }))));
    });
    tp.appendChild(tl);
    /* how the heroes' levels stand against the stage */
    if (team.length) {
      var fl = fightLevel(st, team), behind = team.filter(function (id) { return S.level(id) <= fl - 3; }), lsum = 0;
      team.forEach(function (id) { lsum += S.level(id); });
      var under = fl - lsum / team.length, low = HD.matchLevel === 'top' ? behind.length > 0 : under >= 1.5;
      tp.appendChild(h('div.hd-lvl' + (low ? '.low' : ''), null, UI.icon('upgrade', 18), h('span', null,
        HD.matchLevel === 'top' ? 'The horde comes at the level of your strongest hero here: level ' + fl + '. Levels alone do not win this mode; who you bring, what you build and what you pick do. '
          : 'The horde is level ' + fl + '. Your heroes here are level ' + team.map(function (id) { return S.level(id); }).join(', ') + '. ',
        low ? h('b', { text: (HD.matchLevel === 'top' ? behind.map(function (id) { return D.heroes[id].name; }).join(' and ') + (behind.length > 1 ? ' are' : ' is') + ' well under that level and will hit softer.'
          : 'They are under the horde\'s level, so this will be hard. Every fight here and in the Campaign gives them experience.') }) : null)));
    }
    var rest = S.ownedIds().filter(function (id) { return team.indexOf(id) < 0; }).sort(function (a, b) { return S.power(b) - S.power(a); });
    if (rest.length) {
      tp.appendChild(h('div.tiny.dim', { style: 'margin:10px 0 4px', text: 'Tap a hero to move them in or out. The word under each name is the weapon they fight with here.' }));
      var bench = h('div.bench');
      rest.forEach(function (id) {
        bench.appendChild(UI.heroCard(id, { level: S.level(id), sub: weaponOf(id).name, onclick: function () {
          if (team.length >= posts) { UI.toast('Every post is taken. Tap a hero at the gate to take them out first.', true); return; }
          team.push(id); S.setHordeTeam(team); UI.refresh(); } }));
      });
      tp.appendChild(bench);
    } else tp.appendChild(h('div.tiny.dim', { style: 'margin-top:8px', text: 'Summon more heroes to change who stands at the gate.' }));
    p.appendChild(tp);

    var dp = h('div.panel', { style: 'margin-top:8px' }, h('div.row.between.wrap', null,
      h('div.tiny.caps.gold', { text: 'Wall defences  ·  ' + manned.length + ' of ' + crews + ' manned' }),
      UI.btn('Stronghold', 'dark sm', function () { UI.go('horde', { tab: 'hold' }); }, { icon: 'upgrade' })));
    var dl = h('div.hd-defs');
    HD.defOrder.forEach(function (k) {
      var d = HD.defs[k], l = built[k] || 0, on = manned.indexOf(k) >= 0;
      dl.appendChild(h('button.hd-def' + (on ? '.on' : '') + (l ? '' : '.none'), { type: 'button', onclick: function () {
          if (!l) { UI.sfx('ui_error'); UI.toast(d.name + ' is not built yet. Build it in the stronghold.', true); return; }
          var m = manned.slice(), at = m.indexOf(k);
          if (at >= 0) m.splice(at, 1);
          else { if (m.length >= crews) { UI.sfx('ui_error'); UI.toast('Every crew is busy. Tap a manned defence to stand it down first.', true); return; } m.push(k); }
          UI.sfx('equip'); S.setHordeManned(m); UI.refresh(); } },
        UI.icon(d.icon, 30), h('div.grow', null, h('div.nm', { text: d.name + (l ? ' · level ' + l : '') }), h('div.tiny.dim', { text: l ? 'Best against: ' + d.good : 'Not built yet' })),
        on ? UI.icon('check', 18) : null));
    });
    dp.appendChild(dl);
    p.appendChild(dp);
    p.appendChild(h('div.pre-go', null,
      UI.btn('Hold the gate', 'gold big wide', function () { V.start(n); }, { icon: 'shield', iconSize: 26, off: !team.length, why: 'Put at least one hero at the gate.', sound: 'wave_start' })));
  } });

  /* ================= The fight ================= */
  UI.screen('hordefight', { full: true, render: function (p, prm) { mount(p, prm.n); }, leave: function () { stop(); } });
  V.start = function (n) { UI.go('hordefight', { n: n }); };
  V.stop = function () { stop(); };
  V._cur = function () { return cur; }; /* for testing only */
  function stop() {
    var f = cur; if (!f) return; cur = null; f.dead = true;
    cancelAnimationFrame(f.raf); window.removeEventListener('keydown', f.onKey);
    UI.bgPause(false); UI.music('camp');
  }

  /* ---------- where things are on the screen ---------- */
  function P(f, d, s) { var g = f.geo, k = g.half * (1 - 0.4 * d) * s; return [g.G[0] + g.ax * d + g.nx * k, g.G[1] + g.ay * d + g.ny * k]; }
  function sizeAt(d) { return 1 - 0.38 * (d < 0 ? 0 : d > 1 ? 1 : d); }
  function layout(f) {
    var w = f.w, hh = f.h, land = w >= hh * 1.2, top = land ? 50 : 92, bot = land ? 64 : 126, R = hh - top - bot, G, F, half;
    f.U = W.clamp(Math.min(w, hh) * 0.2, 58, 128);
    if (land) { G = [Math.max(150, w * 0.2), top + R * 0.6]; F = [w * 0.98, top + R * 0.2]; half = R * 0.3; }
    else { G = [w * 0.36, top + R * 0.78]; F = [w * 1.02, top + R * 0.13]; half = w * 0.27; }
    var ax = F[0] - G[0], ay = F[1] - G[1], len = Math.sqrt(ax * ax + ay * ay);
    /* across the road: square to it on an upright screen; on a wide one the wall is slanted so it does not stand on end */
    f.geo = { G: G, F: F, ax: ax, ay: ay, nx: land ? 0.68 : -ay / len, ny: land ? 0.733 : ax / len, half: half, len: len };
    f.stakes = [];
    for (var i = 0; i < 24; i++) { var s = -1.16 + 2.32 * i / 23, p = P(f, 0, s); f.stakes.push({ x: p[0], y: p[1], s: s, r: ((i * 7919) % 13) / 13, hit: -9 }); }
    paintGround(f);
    f.stake = stakeSprite(f.U, f.st.chapter, false); f.stakeB = stakeSprite(f.U, f.st.chapter, true);
  }
  function resize(f) {
    var c = f.canvas, w = c.clientWidth, hh = c.clientHeight, dpr = W.DPR || 1;
    if (!w || !hh) return false;
    if (w !== f.w || hh !== f.h) { f.w = w; f.h = hh; c.width = Math.round(w * dpr); c.height = Math.round(hh * dpr); layout(f); }
    return true;
  }

  /* ---------- the ground, painted once for each screen size ---------- */
  var GROUND = {
    1: { far: '#3d4f63', near: '#9db0c3', lift: 'rgba(232,240,250,0.12)', sink: 'rgba(14,22,34,0.13)', road: 'rgba(30,42,56,0.20)', rut: '#1d2835', dot1: 'rgba(236,243,250,0.55)', dot2: 'rgba(22,30,40,0.4)', rock: '#3d4854', rockTop: '#dfe8f1', spike: 'rgba(200,215,228,0.75)', fog: '150,170,192' },
    2: { far: '#22363e', near: '#637c82', lift: 'rgba(170,212,216,0.10)', sink: 'rgba(4,10,12,0.16)', road: 'rgba(8,16,20,0.24)', rut: '#0b1519', dot1: 'rgba(186,216,220,0.3)', dot2: 'rgba(5,10,12,0.45)', rock: '#27353a', rockTop: '#5f7a80', spike: 'rgba(170,190,190,0.7)', fog: '84,122,132' },
    3: { far: '#2e2520', near: '#7a6252', lift: 'rgba(255,196,140,0.08)', sink: 'rgba(6,4,3,0.18)', road: 'rgba(10,7,6,0.26)', rut: '#0e0a09', dot1: 'rgba(255,150,60,0.5)', dot2: 'rgba(8,6,5,0.5)', rock: '#2b2420', rockTop: '#6b5a4e', spike: 'rgba(205,180,150,0.7)', fog: '112,74,56' }
  };
  function ell(g, x, y, rx, ry) { g.beginPath(); g.save(); g.translate(x, y); g.scale(1, ry / rx); g.arc(0, 0, rx, 0, TAU); g.restore(); }
  function rr(g, x, y, w, hh, r) { g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.arcTo(x + w, y, x + w, y + r, r); g.lineTo(x + w, y + hh - r); g.arcTo(x + w, y + hh, x + w - r, y + hh, r); g.lineTo(x + r, y + hh); g.arcTo(x, y + hh, x, y + hh - r, r); g.lineTo(x, y + r); g.arcTo(x, y, x + r, y, r); g.closePath(); }
  function quad(g, f, d0, d1, s0, s1) {
    var a = P(f, d0, s0), b = P(f, d1, s0), c = P(f, d1, s1), e = P(f, d0, s1);
    g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(c[0], c[1]); g.lineTo(e[0], e[1]); g.closePath();
  }
  /* a circle on the road, as the rules measure it, drawn as the slanted oval it is on screen */
  function roadOval(g, f, d, s, r) {
    var geo = f.geo, p = P(f, d, s), k = geo.half * (1 - 0.4 * d) * r / 0.15;
    g.beginPath(); g.save(); g.transform(geo.ax * r, geo.ay * r, geo.nx * k, geo.ny * k, p[0], p[1]); g.arc(0, 0, 1, 0, TAU); g.restore();
  }
  function rune(g, p, z, i) {
    g.beginPath(); g.moveTo(p[0], p[1] - z); g.lineTo(p[0], p[1] + z);
    if (i % 3 === 0) { g.moveTo(p[0], p[1] - z); g.lineTo(p[0] + z * 0.7, p[1] - z * 0.3); g.lineTo(p[0], p[1] + z * 0.2); }
    else if (i % 3 === 1) { g.moveTo(p[0] - z * 0.6, p[1] - z * 0.5); g.lineTo(p[0] + z * 0.6, p[1] + z * 0.5); }
    else { g.moveTo(p[0], p[1] - z * 0.2); g.lineTo(p[0] + z * 0.6, p[1] - z * 0.8); g.moveTo(p[0], p[1] + z * 0.3); g.lineTo(p[0] + z * 0.6, p[1] - z * 0.3); }
    g.stroke();
  }
  function paintGround(f) {
    var w = f.w, hh = f.h, dpr = W.DPR || 1, c = f.ground || (f.ground = document.createElement('canvas'));
    c.width = Math.round((w + PAD * 2) * dpr); c.height = Math.round((hh + PAD * 2) * dpr);
    var g = c.getContext('2d'), C = GROUND[f.st.chapter] || GROUND[1], geo = f.geo, r = W.rng(770 + f.st.chapter), i, p, x, y, q, a, b;
    g.setTransform(dpr, 0, 0, dpr, PAD * dpr, PAD * dpr);
    var gr = g.createLinearGradient(geo.F[0], geo.F[1], geo.G[0] - geo.ax * 0.25, geo.G[1] - geo.ay * 0.25);
    gr.addColorStop(0, C.far); gr.addColorStop(1, C.near);
    g.fillStyle = gr; g.fillRect(-PAD, -PAD, w + PAD * 2, hh + PAD * 2);
    /* big soft patches, so the ground is not one flat colour */
    for (i = 0; i < 46; i++) {
      x = r() * w; y = r() * hh; q = 40 + r() * 110;
      var pg = g.createRadialGradient(0, 0, 0, 0, 0, q);
      pg.addColorStop(0, r() < 0.5 ? C.lift : C.sink); pg.addColorStop(1, 'rgba(0,0,0,0)');
      g.save(); g.translate(x, y); g.scale(1, 0.5); g.fillStyle = pg; g.beginPath(); g.arc(0, 0, q, 0, TAU); g.fill(); g.restore();
    }
    /* the road, trampled dark and soft at the edges */
    g.fillStyle = C.road;
    for (i = 0; i < 3; i++) { quad(g, f, -0.32, 1.3, -1.02 - i * 0.07, 1.02 + i * 0.07); g.fill(); }
    g.strokeStyle = C.rut; g.lineWidth = 1.2; g.lineCap = 'round';
    for (i = 0; i < 110; i++) {
      var d0 = r() * 1.15, s0 = r() * 2 - 1;
      a = P(f, d0, s0); b = P(f, d0 + 0.015 + r() * 0.05, s0 + (r() - 0.5) * 0.05);
      g.globalAlpha = 0.2 + r() * 0.45; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
    }
    g.globalAlpha = 1;
    /* lumps, stones and specks everywhere */
    for (i = 0; i < 520; i++) {
      x = r() * w; y = r() * hh; q = 0.5 + r() * r() * 2.6;
      g.fillStyle = r() < 0.55 ? C.dot1 : C.dot2; ell(g, x, y, q, q * 0.55); g.fill();
    }
    for (i = 0; i < 12; i++) {
      var dd = r() * 1.05, ss = (r() < 0.5 ? -1 : 1) * (1.4 + r() * 1.7); p = P(f, dd, ss); q = (5 + r() * 9) * f.U / 80 * sizeAt(dd);
      g.fillStyle = 'rgba(0,0,0,0.3)'; ell(g, p[0] + q * 0.2, p[1] + q * 0.25, q * 1.25, q * 0.45); g.fill();
      g.fillStyle = C.rock; ell(g, p[0], p[1] - q * 0.35, q, q * 0.72); g.fill();
      g.fillStyle = C.rockTop; ell(g, p[0] - q * 0.2, p[1] - q * 0.62, q * 0.62, q * 0.34); g.fill();
    }
    /* the wall's defences that lie on the ground */
    if (f.defs.frost) {
      var fd = HD.defs.frost;
      quad(g, f, fd.from, fd.to, -1.06, 1.06); g.fillStyle = 'rgba(120,205,250,0.2)'; g.fill();
      g.strokeStyle = 'rgba(200,240,255,0.5)'; g.lineWidth = 1.5; g.stroke();
      g.strokeStyle = 'rgba(220,246,255,0.62)'; g.lineWidth = 1.6;
      for (i = 0; i < 7; i++) rune(g, P(f, (fd.from + fd.to) / 2, -0.84 + i * 0.28), f.U * 0.1, i);
    }
    if (f.defs.ditch) {
      var dt = HD.defs.ditch;
      quad(g, f, 0.012, dt.to, -1.08, 1.08); g.fillStyle = 'rgba(6,5,5,0.4)'; g.fill();
      g.strokeStyle = C.spike; g.lineWidth = 1.6;
      for (i = 0; i < 64; i++) { p = P(f, 0.02 + r() * (dt.to - 0.03), r() * 2.1 - 1.05); q = f.U * (0.07 + r() * 0.06); g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[0] + q * 0.4, p[1] - q); g.stroke(); }
    }
    /* the foot of the wall */
    a = P(f, 0, -1.2); b = P(f, 0, 1.2);
    g.strokeStyle = 'rgba(0,0,0,0.38)'; g.lineWidth = f.U * 0.2; g.lineCap = 'round'; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
    /* haze over the far end, and darker corners */
    var fg = g.createLinearGradient(geo.F[0], geo.F[1], geo.G[0] + geo.ax * 0.45, geo.G[1] + geo.ay * 0.45);
    fg.addColorStop(0, 'rgba(' + C.fog + ',0.6)'); fg.addColorStop(1, 'rgba(' + C.fog + ',0)');
    g.fillStyle = fg; g.fillRect(-PAD, -PAD, w + PAD * 2, hh + PAD * 2);
    var vg = g.createRadialGradient(w / 2, hh / 2, Math.min(w, hh) * 0.35, w / 2, hh / 2, Math.max(w, hh) * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.38)');
    g.fillStyle = vg; g.fillRect(-PAD, -PAD, w + PAD * 2, hh + PAD * 2);
  }
  var STK = {};
  function stakeSprite(U, ch, broken) {
    var key = Math.round(U) + '|' + ch + '|' + (broken ? 1 : 0); if (STK[key]) return STK[key];
    var dpr = W.DPR || 1, w = U * 0.24, hh = U * (broken ? 0.42 : 0.66), c = document.createElement('canvas');
    c.width = Math.ceil(w * dpr); c.height = Math.ceil(hh * dpr);
    var g = c.getContext('2d'), x0 = w * 0.16, x1 = w * 0.84, tip = hh * (broken ? 0.3 : 0.17);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    var gr = g.createLinearGradient(x0, 0, x1, 0);
    gr.addColorStop(0, '#8d6d4a'); gr.addColorStop(0.35, '#5f452c'); gr.addColorStop(1, '#2a1c11');
    g.fillStyle = gr; g.beginPath(); g.moveTo(x0, hh);
    if (broken) { g.lineTo(x0, tip * 1.3); g.lineTo(w * 0.36, tip * 0.4); g.lineTo(w * 0.5, tip * 1.2); g.lineTo(w * 0.66, 1); g.lineTo(x1, tip * 1.4); }
    else { g.lineTo(x0, tip); g.lineTo(w * 0.5, 0.5); g.lineTo(x1, tip); }
    g.lineTo(x1, hh); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 1; g.stroke();
    g.strokeStyle = 'rgba(20,12,6,0.4)'; g.lineWidth = 0.8;
    g.beginPath(); g.moveTo(w * 0.42, tip * 1.3); g.lineTo(w * 0.4, hh); g.moveTo(w * 0.63, tip * 1.6); g.lineTo(w * 0.65, hh); g.stroke();
    if (!broken) {
      g.fillStyle = ch === 1 ? 'rgba(236,243,250,0.9)' : ch === 2 ? 'rgba(170,200,205,0.35)' : 'rgba(160,150,142,0.4)';
      g.beginPath(); g.moveTo(w * 0.5, 0.5); g.lineTo(x0 + 0.5, tip); g.lineTo(w * 0.42, tip * 0.95); g.lineTo(w * 0.52, tip * 0.5); g.closePath(); g.fill();
    }
    g.fillStyle = 'rgba(20,14,9,0.6)'; g.fillRect(x0, hh * 0.6, x1 - x0, Math.max(1.5, hh * 0.05));
    return (STK[key] = { c: c, w: w, h: hh });
  }

  /* ---------- the horde's pictures: each figure is drawn once into a strip of frames, then stamped ---------- */
  var SHEETS = {}, FRN = { walk: 6, attack: 5, dead: 4 }, COLS = 4, ATK_AT = [0, 0.22, 0.44, 0.62, 0.84], DEAD_AT = [0.18, 0.45, 0.75, 1];
  function sheetFor(id, Ub) {
    var key = id + '|' + Ub; if (SHEETS[key]) return SHEETS[key];
    var hs = 1; try { hs = W.Units.info(id).heightScale || 1; } catch (e) {}
    var q = Math.min(W.DPR || 1, 1.5), Hc = Ub * hs, fw = Math.ceil(Hc * 2.3), fh = Math.ceil(Hc * 1.5), pw = Math.ceil(fw * q), ph = Math.ceil(fh * q);
    var n = FRN.walk + FRN.attack + FRN.dead + 1, c = document.createElement('canvas');
    c.width = pw * COLS; c.height = ph * Math.ceil(n / COLS);
    var g = c.getContext('2d'), ax = fw * 0.6, ay = fh * 0.9, k = 0, i;
    function cell(pose, t) {
      g.setTransform(q, 0, 0, q, (k % COLS) * pw, ((k / COLS) | 0) * ph); k++;
      g.save(); g.beginPath(); g.rect(0, 0, fw, fh); g.clip();
      W.Units.draw(g, id, { x: ax, y: ay, h: Ub, facing: -1, pose: pose, t: t, time: 0, bare: true });
      g.restore();
    }
    for (i = 0; i < FRN.walk; i++) cell('walk', tm('walk').dur * i / FRN.walk);
    for (i = 0; i < FRN.attack; i++) cell('attack', tm('attack').dur * ATK_AT[i]);
    for (i = 0; i < FRN.dead; i++) cell('dead', tm('dead').dur * DEAD_AT[i]);
    cell('idle', 0);
    return (SHEETS[key] = { c: c, U: Ub, fw: fw, fh: fh, pw: pw, ph: ph, ax: ax, ay: ay, hs: hs, walk: 0, attack: FRN.walk, dead: FRN.walk + FRN.attack, idle: n - 1 });
  }
  function blit(ctx, sh, fr, x, y, sc, a) {
    if (a !== 1) ctx.globalAlpha = a;
    ctx.drawImage(sh.c, (fr % COLS) * sh.pw, ((fr / COLS) | 0) * sh.ph, sh.pw, sh.ph, x - sh.ax * sc, y - sh.ay * sc, sh.fw * sc, sh.fh * sc);
    if (a !== 1) ctx.globalAlpha = 1;
  }
  function prepare(f) {
    var looks = [], seen = {}, i = 0;
    f.st.kinds.forEach(function (k) { var id = f.st.types[HD.kinds[k].look]; if (!seen[id]) { seen[id] = 1; looks.push(id); } });
    var keep = {}, Ub = Math.round(Math.min(f.U, 96) / 4) * 4;
    looks.forEach(function (id) { keep[id + '|' + Ub] = 1; });
    if (Object.keys(SHEETS).length > 8) for (var k in SHEETS) if (!keep[k]) delete SHEETS[k];
    function next() {
      if (cur !== f || f.dead) return;
      if (i >= looks.length) { f.loading = false; begin(f); return; }
      try { f.sheets[looks[i]] = sheetFor(looks[i], Ub); } catch (e) { console.error('horde pictures', e); }
      i++; setTimeout(next, 0);
    }
    setTimeout(next, 40);
  }
  function begin(f) {
    banner(f, f.st.name, 'Hold the gate'); UI.sfx('wave_start');
    f.hudBand = -1;
  }

  /* ---------- small helpers for the fight ---------- */
  function sfx(f, name, opts, gap) { var l = f.lastSfx[name]; if (l != null && f.real - l < (gap || 0.07)) return; f.lastSfx[name] = f.real; UI.sfx(name, opts); }
  function shake(f, amp) { f.shakeAt = f.real; f.shakeAmp = amp; }
  function after(f, sec, fn) { f.timers.push({ at: f.clock + sec, fn: fn }); }
  function runTimers(f) {
    if (!f.timers.length) return;
    var keep = [];
    f.timers.forEach(function (t) { if (t.at <= f.clock) { try { t.fn(); } catch (e) { console.error(e); } } else keep.push(t); });
    f.timers = keep;
  }
  function say(f, x, y, s, color, size) { if (f.texts.length > 18) f.texts.shift(); f.texts.push({ x: x, y: y, text: s, color: color, size: size, t0: f.clock }); }
  function banner(f, big, small) { f.bannerEl.textContent = ''; f.bannerEl.appendChild(h('div.bt-banner-in', null, h('div.big', { text: big }), small ? h('div.small', { text: small }) : null)); }
  function heroPos(f, x) { return P(f, x.melee ? HERO_D : BACK_D, x.melee && x.vs != null ? x.vs : x.s); }
  /* Heroes at the wall may want the same spot. On screen they stand shoulder to shoulder instead of inside each other (the rules are not changed). */
  function spread(f) {
    var hs = f.b.heroes, ord = [], i, x, n, min, pos, shift = 0, k = Math.min(1, 14 * Math.max(0.001, f.real - (f.spreadAt || f.real))); f.spreadAt = f.real;
    for (i = 0; i < hs.length; i++) if (hs[i].melee) ord.push(hs[i]);
    n = ord.length; if (!n) return;
    ord.sort(function (a, c) { return a.s - c.s || a.i - c.i; });
    min = Math.min(0.4, 1.9 / Math.max(1, n - 1)); pos = ord.map(function (o) { return o.s; });
    for (i = 1; i < n; i++) if (pos[i] - pos[i - 1] < min) pos[i] = pos[i - 1] + min;
    for (i = 0; i < n; i++) shift += pos[i] - ord[i].s;
    shift /= n; for (i = 0; i < n; i++) pos[i] -= shift;
    if (pos[n - 1] > 1) { shift = pos[n - 1] - 1; for (i = 0; i < n; i++) pos[i] -= shift; }
    if (pos[0] < -1) { shift = -1 - pos[0]; for (i = 0; i < n; i++) pos[i] += shift; }
    for (i = 0; i < n; i++) { x = ord[i]; x.vs = x.vs == null ? pos[i] : x.vs + (pos[i] - x.vs) * k; }
  }
  function foeH(f, foe) { var sh = f.sheets[foe.look]; return f.U * (sh ? sh.hs : 1) * sizeAt(foe.d) * foe.size; }
  function spark(f, x, y, col, n) {
    for (var i = 0; i < n; i++) { var a = Math.random() * TAU, v = 40 + Math.random() * 90; f.fx.push({ k: 'spark', x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 50, col: col, z: 1.4 + Math.random() * 1.4, t0: f.clock, t1: f.clock + 0.22 + Math.random() * 0.2 }); }
  }
  function img(f, key, url) { var im = f.imgs[key]; if (!im) { im = f.imgs[key] = new Image(); try { im.src = url(); } catch (e) {} } return im; }

  /* ---------- what the rules report, turned into pictures and sound ---------- */
  function handle(f) {
    var evs = f.b.events; if (!evs.length) return;
    for (var i = 0; i < evs.length; i++) { try { one(f, evs[i]); } catch (e) { console.error('horde event', e); } }
    evs.length = 0;
  }
  function one(f, e) {
    var b = f.b, U = f.U, t = f.clock, foe = null, p, q, x, i, o, st;
    switch (e.t) {
      case 'spawn':
        for (i = b.foes.length - 1; i >= 0; i--) if (b.foes[i].uid === e.uid) { foe = b.foes[i]; break; }
        if (!foe) break;
        f.by[e.uid] = foe; foe.vd = foe.d; foe.wk = foe.walk; foe.flashT = -9;
        if (foe.boss) { banner(f, foe.K.name, 'is coming down the road'); sfx(f, 'boss_arrive'); UI.music('boss'); f.bosses++; }
        break;
      case 'die':
        foe = f.by[e.uid]; if (!foe) break; delete f.by[e.uid];
        p = P(f, foe.d, foe.s);
        if (f.corpses.length > 44) f.corpses.shift();
        f.corpses.push({ look: foe.look, x: p[0], y: p[1], sc: sizeAt(foe.d) * foe.size, t0: t });
        sfx(f, 'death', { pitch: foe.boss ? 0.7 : 0.9 + Math.random() * 0.3, volume: foe.boss ? 1 : 0.6 }, 0.12);
        if (foe.boss) { shake(f, 8); banner(f, foe.K.name + ' falls'); if (--f.bosses <= 0 && !b.over) UI.music('battle'); }
        break;
      case 'hit':
        foe = f.by[e.uid]; if (!foe) break;
        foe.flashT = t; p = P(f, foe.d, foe.s); q = foeH(f, foe);
        if (e.kind === 'blade' || e.kind === 'spear') { f.fx.push({ k: 'slash', x: p[0], y: p[1] - q * 0.5, r: q * 0.4, a: Math.random() * TAU, t0: t, t1: t + 0.14 }); sfx(f, e.blocked ? 'block' : 'hit_blade', { volume: 0.7 }, 0.09); }
        else if (e.kind === 'bow' || e.kind === 'volley') sfx(f, e.blocked ? 'block' : 'hit_arrow', { volume: 0.6 }, 0.09);
        else if (e.kind === 'axes' || e.kind === 'javelin') sfx(f, 'hit_blunt', { volume: 0.8 }, 0.09);
        else if (e.kind === 'fire') sfx(f, 'burn', { volume: 0.5 }, 0.7);
        if (e.kind !== 'fire' && e.kind !== 'ditch') spark(f, p[0], p[1] - q * 0.55, e.blocked ? '#cfd6dc' : '#ffd9a0', e.crit ? 5 : 2);
        if (e.crit) { say(f, p[0], p[1] - q - 4, W.fmt(Math.round(e.dmg)) + '!', '#ffd866', 15); sfx(f, 'crit', { volume: 0.7 }, 0.18); }
        else if (foe.boss ? e.dmg > foe.max * 0.02 : (e.kind === 'javelin' || e.kind === 'thunder')) say(f, p[0], p[1] - q - 4, W.fmt(Math.round(e.dmg)), e.kind === 'thunder' ? '#bfe6ff' : '#ffffff', 12);
        break;
      case 'atk':
        x = b.heroes[e.i];
        if (e.kind === 'blade' || e.kind === 'spear') { sfx(f, 'swing', { pitch: 0.9 + Math.random() * 0.25, volume: 0.6 }, 0.1); break; }
        o = heroPos(f, x);
        e.uids.forEach(function (uid, j) {
          var tg = f.by[uid]; if (!tg) return;
          var tp = P(f, tg.d, tg.s);
          f.fx.push({ k: e.kind === 'bow' ? 'arrow' : e.kind === 'axes' ? 'axe' : 'bolt', x0: o[0] + U * 0.2, y0: o[1] - U * 0.62 - j * 3, x1: tp[0], y1: tp[1] - foeH(f, tg) * 0.55, t0: t + e.wind, t1: t + e.wind + Math.max(0.08, e.fly), col: f.heroInfo[e.i].accent });
        });
        if (e.kind !== 'spell') sfx(f, 'throw', { pitch: e.kind === 'bow' ? 1.35 : 1, volume: 0.6 }, 0.12);
        break;
      case 'miss':
        p = P(f, e.d, e.s); f.fx.push({ k: 'puff', x: p[0], y: p[1], t0: t, t1: t + 0.3 });
        break;
      case 'burst':
        f.fx.push({ k: 'ring', d: e.d, s: e.s, r: e.r, col: f.heroInfo[e.i].accent, t0: t, t1: t + 0.36 });
        sfx(f, 'spectral', { volume: 0.5 }, 0.25);
        break;
      case 'glance':
        foe = f.by[e.uid]; if (!foe) break;
        p = P(f, e.from[0], e.from[1]); q = P(f, foe.d, foe.s);
        f.fx.push({ k: 'axe', x0: p[0], y0: p[1] - U * 0.4, x1: q[0], y1: q[1] - foeH(f, foe) * 0.55, t0: t, t1: t + 0.12 });
        break;
      case 'band':
        sfx(f, 'buff');
        if (e.id === 1) banner(f, 'A battle rune', 'Tap a side to choose a hero');
        break;
      case 'pick':
        if (e.i < 0) { sfx(f, 'heal'); p = P(f, 0, 0); say(f, p[0], p[1] - U, 'Gate repaired', '#a6d38c', 14); }
        else { x = b.heroes[e.i]; p = heroPos(f, x); x.upT = t; sfx(f, 'level_up'); say(f, p[0], p[1] - U * 1.2, x.wp.name + ' ' + e.lvl, '#ffd866', 15); }
        f.hudBand = -1;
        break;
      case 'special':
        x = b.heroes[e.i]; p = heroPos(f, x);
        say(f, p[0], p[1] - U * 1.2, x.spec.name, e.id === 'hold' ? '#9fd8ea' : e.id === 'mend' ? '#a6d38c' : '#ffb070', 15);
        sfx(f, e.id === 'mend' ? 'heal' : e.id === 'hold' ? 'block' : 'buff', { pitch: e.id === 'fury' ? 0.8 : 1 });
        x.upT = t;
        break;
      case 'gate':
        f.gateHit = t;
        st = f.stakes[Math.round((W.clamp(e.s, -1.16, 1.16) + 1.16) / 2.32 * 23)]; if (st) st.hit = t;
        if (e.ranged) {
          foe = f.by[e.uid];
          if (foe && st) { p = P(f, foe.d, foe.s); f.fx.push({ k: 'arrow', x0: p[0], y0: p[1] - foeH(f, foe) * 0.6, x1: st.x, y1: st.y - U * 0.4, t0: t, t1: t + 0.18, col: '#cfd6dc' }); }
          sfx(f, 'hit_arrow', { pitch: 0.8, volume: 0.6 }, 0.14);
        } else { sfx(f, 'hit_blunt', { pitch: 0.7, volume: 0.7 }, 0.18); if (st) spark(f, st.x, st.y - U * 0.35, '#b08a5a', 2); }
        break;
      case 'volley':
        e.uids.forEach(function (uid, j) {
          var tg = f.by[uid]; if (!tg) return;
          var tp = P(f, tg.d, tg.s);
          f.fx.push({ k: 'arrow', drop: true, x0: tp[0] - U * 1.2, y0: tp[1] - U * 3.4, x1: tp[0], y1: tp[1] - foeH(f, tg) * 0.5, t0: t + 0.12 + j * 0.03, t1: t + 0.58 + j * 0.03, col: '#e8e2d0' });
        });
        sfx(f, 'throw', { pitch: 1.3, volume: 0.7 }, 0.2);
        break;
      case 'pot':
        p = P(f, e.d, e.s); o = P(f, -0.05, 0);
        f.fx.push({ k: 'pot', x0: o[0], y0: o[1] - U * 0.7, x1: p[0], y1: p[1], lob: U * 1.3, t0: t, t1: t + e.land });
        f.fx.push({ k: 'boom', d: e.d, s: e.s, r: e.r, t0: t + e.land, t1: t + e.land + 0.4 });
        sfx(f, 'throw', { pitch: 0.7 }, 0.2);
        after(f, e.land, function () { sfx(f, 'burn', null, 0.2); });
        break;
      case 'javelin':
        foe = f.by[e.uid]; if (!foe) break;
        p = P(f, foe.d, foe.s); o = P(f, -0.05, foe.s * 0.5);
        f.fx.push({ k: 'jav', x0: o[0], y0: o[1] - U * 0.8, x1: p[0], y1: p[1] - foeH(f, foe) * 0.55, t0: t, t1: t + e.fly });
        sfx(f, 'throw', { pitch: 0.8 }, 0.15);
        break;
      case 'thunder':
        o = e.path.map(function (z) { var c = P(f, z[0], z[1]); return [c[0], c[1] - U * 0.45]; });
        o.unshift([o[0][0] - U * 0.5, -20]);
        f.fx.push({ k: 'zap', pts: o, seed: (Math.random() * 1000) | 0, t0: t, t1: t + 0.28 });
        f.flashAt = f.real; sfx(f, 'stun', null, 0.2); shake(f, 3);
        break;
      case 'end':
        f.ended = true; f.endAt = t; f.root.classList.add('over');
        UI.music('none'); UI.sfx(e.win ? 'victory' : 'defeat');
        if (!e.win) shake(f, 9);
        banner(f, e.win ? 'The gate holds' : 'The gate falls');
        setTimeout(function () { if (cur === f && !f.dead) finish(f); }, 1500);
        break;
    }
  }

  /* ---------- the player's hand ---------- */
  function pickSide(f, side) { if (f.ended || f.loading || f.paused) return; if (f.b.pick(side)) f.hudBand = -1; }
  function useSpecial(f, i) { if (f.ended || f.loading || f.paused) return; if (!f.b.special(i)) UI.sfx('ui_error'); }
  function setAuto(f, on) {
    f.auto = on; S.d.horde.auto = on; S.save(); UI.sfx('ui_tap');
    f.autoEl.className = 'btn sm bt-auto ' + (on ? 'gold' : 'dark'); f.b.auto = on ? 'smart' : null;
  }
  function onTap(ev) {
    var f = cur; if (!f || f.ended || f.loading || f.paused) return;
    var r = f.canvas.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top, b = f.b, g = f.geo, i, foe, p, q, best = null, bd = 1e9;
    var det = g.ax * g.ny - g.ay * g.nx, d = ((x - g.G[0]) * g.ny - (y - g.G[1]) * g.nx) / det, s = (g.ax * (y - g.G[1]) - g.ay * (x - g.G[0])) / det / (g.half * (1 - 0.4 * d));
    if (b.band && Math.abs(d - b.band.d) < 0.075 && Math.abs(s) < 1.25) { pickSide(f, s < 0 ? 'a' : 'b'); return; }
    for (i = 0; i < b.foes.length; i++) {
      foe = b.foes[i]; if (foe.dead) continue;
      p = P(f, foe.d, foe.s); q = foeH(f, foe);
      var dx = (x - p[0]) / q, dy = (y - (p[1] - q * 0.5)) / q, v = (dx * dx + dy * dy) * (foe.boss || foe.K.ward ? 0.5 : 1);
      if (v < bd) { bd = v; best = foe; }
    }
    if (best && bd < 0.45) { b.setFocus(b.focus === best.uid ? 0 : best.uid); UI.sfx('ui_tap'); }
    else if (b.focus) b.setFocus(0);
  }
  function pause(f) {
    if (f.ended || f.done) return;
    f.paused = true; UI.sfx('ui_open');
    var m = UI.modal({ title: 'Paused', onclose: function () { f.paused = false; }, body: h('p.small.dim', { style: 'text-align:center', text: 'Leaving now counts as nothing: no rewards and no penalty.' }), actions: [
      UI.btn('Leave the fight', 'red', function () { m.close(); var n = f.n; stop(); UI.go('hordeprep', { n: n }); }),
      UI.btn('Win now (testing)', 'dark', function () { m.close(); testWin(f); }),
      UI.btn('Keep fighting', 'gold', function () { m.close(); })] });
  }
  function testWin(f) {
    if (f.done) return;
    var r = f.b.result(); r.win = true; r.stars = 3; r.gate = Math.max(r.gate, HD.stars[0]);
    f.b.over = f.b.over || 'win'; UI.music('none'); UI.sfx('victory');
    finish(f, r);
  }
  function finish(f, forced) {
    if (f.done || cur !== f) return;
    f.done = true; f.ended = true;
    var res = forced || f.b.result(), out = S.hordeResult(f.st, res, f.team);
    f.root.classList.add('ended');
    results(f, res, out);
  }

  /* ---------- starting ---------- */
  function mount(page, n) {
    stop(); UI.closeModals(); UI.bgPause(true);
    var st = D.hordeStage(n), team = S.hordeTeam(), all = S.hordeDefs(), defs = {};
    st.heroXp = xpFor(st, team); st.lvl = fightLevel(st, team);
    S.hordeManned().forEach(function (k) { defs[k] = all[k]; });
    var f = cur = { n: n, st: st, team: team, defs: defs, dead: false, ended: false, done: false, paused: false, loading: true, speed: W.clamp(S.d.horde.speed || 1, 1, 3), auto: !!S.d.horde.auto,
      clock: 0, real: 0, last: 0, acc: 0, w: 0, h: 0, U: 80, by: {}, corpses: [], fx: [], texts: [], list: [], timers: [], sheets: {}, imgs: {}, lastSfx: {}, bosses: 0,
      shakeAt: -9, shakeAmp: 4, endAt: 0, gateHit: -9, flashAt: -9, hudBand: -1, hudGate: -1, hudLeft: -1, hudSec: -1 };
    f.b = H.create({ stage: st, heroes: team.map(function (id) { return H.heroSpec(id, S.stats(id), S.level(id)); }), defs: defs, gate: S.hordeLevel('gate'),
      seed: ((Date.now() & 0xfffffff) ^ Math.floor(Math.random() * 1e9)) >>> 0, auto: f.auto ? 'smart' : null });
    f.heroInfo = team.map(function (id) { try { return W.Units.info(id); } catch (e) { return { attackKind: 'melee', accent: '#d7a440', heightScale: 1 }; } });
    f.canvas = h('canvas.hd-canvas');
    f.clockEl = h('span', { text: '0:00' });
    f.gateFill = h('i'); f.gateNum = h('b', { text: '100%' });
    f.gateEl = h('div.hd-meter.gate', { title: 'The gate' }, UI.icon('shield', 18), h('div.track', null, f.gateFill), f.gateNum);
    f.leftFill = h('i'); f.leftNum = h('b', { text: String(st.total) });
    f.speedEl = h('button.btn.dark.sm.bt-speed', { type: 'button', onclick: function () {
      f.speed = f.speed >= 3 ? 1 : f.speed + 1; S.d.horde.speed = f.speed; S.save(); UI.sfx('ui_tap'); f.speedEl.lastChild.textContent = f.speed + '×'; } }, UI.icon('speed', 18), h('span', { text: f.speed + '×' }));
    f.autoEl = h('button.btn.sm.bt-auto.' + (f.auto ? 'gold' : 'dark'), { type: 'button', onclick: function () { setAuto(f, !f.auto); } }, UI.icon('auto', 18), h('span', { text: 'Auto' }));
    f.topEl = h('div.hd-top', null,
      h('button.btn.dark.iconbtn', { type: 'button', onclick: function () { pause(f); } }, UI.icon('pause', 18)),
      h('div.grow.bt-title', null, h('div.bt-wave', { text: st.name }), h('div.tiny.dim', null, 'Horde Defense · ', f.clockEl)),
      h('div.hd-meters', null, f.gateEl, h('div.hd-meter.foes', { title: 'Enemies left' }, UI.icon('skull', 18), h('div.track', null, f.leftFill), f.leftNum)),
      f.speedEl, f.autoEl);
    f.heroEls = f.b.heroes.map(function (x, i) {
      var sp = x.spec, fill = h('i.fill'), lv = h('span.lv', { text: '1' });
      var el = h('button.hd-hero', { type: 'button', title: x.name + ': ' + sp.name + '. ' + sp.text, onclick: function () { useSpecial(f, i); } },
        h('img.face', { src: UI.faceUrl(x.id), alt: '', draggable: 'false' }), fill, lv, h('span.sp', null, UI.icon(sp.icon, 16)), h('span.key', { text: String(i + 1) }));
      el._fill = fill; el._lv = lv; el._c = -1; el._st = '-'; el._l = 1;
      return el;
    });
    f.defEls = f.b.defList.map(function (x) {
      var cd = h('i.cd'), el = h('div.hd-defb', { title: x.def.name + ', level ' + x.lvl }, UI.icon(x.def.icon, 20), h('span', { text: String(x.lvl) }), cd);
      el._cd = cd; el._v = -1; return el;
    });
    f.choiceEl = h('div.hd-choice');
    f.bannerEl = h('div.bt-banner');
    f.root = h('div.hd', null, f.canvas, f.topEl, h('div.hd-heroes', null, f.heroEls), f.bannerEl, h('div.hd-bottom', null, h('div.hd-defrow', null, f.defEls), f.choiceEl));
    page.appendChild(f.root);
    f.canvas.addEventListener('pointerdown', onTap);
    f.onKey = function (ev) {
      if (cur !== f || f.ended) return;
      var k = ev.key;
      if (k >= '1' && k <= '5') useSpecial(f, +k - 1);
      else if (k === 'ArrowLeft' || k === 'ArrowUp') { ev.preventDefault(); pickSide(f, 'a'); }
      else if (k === 'ArrowRight' || k === 'ArrowDown') { ev.preventDefault(); pickSide(f, 'b'); }
      else if (k === 'a' || k === 'A') setAuto(f, !f.auto);
      else if (k === ' ') { ev.preventDefault(); f.speedEl.click(); }
      else if (k === 'p' || k === 'P' || k === 'Escape') { if (!f.paused) pause(f); }
    };
    window.addEventListener('keydown', f.onKey);
    UI.music('battle');
    banner(f, 'The horde gathers');
    resize(f); renderChoice(f);
    f.raf = requestAnimationFrame(frame);
    prepare(f);
  }

  /* ---------- the bars, the hero pictures and the choice at the bottom ---------- */
  function option(f, side, i) {
    var b = f.b, kids;
    if (i < 0) kids = [UI.icon('shield', 38), h('div.grow', null, h('div.nm', { text: 'Repair the gate' }), h('div.tiny.dim', { text: 'Puts back a tenth of the gate.' }))];
    else {
      var x = b.heroes[i], nl = x.lvl + 1, perk = nl === 3 ? x.wp.perk3 : nl === 5 ? x.wp.perk5 : '+' + Math.round(HD.lvlDmg * 100) + '% damage, a little faster.';
      kids = [UI.face(x.id, 40), h('div.grow', null, h('div.nm', null, x.name, h('span.lvl', { text: x.wp.name + ' ' + nl })), h('div.tiny.dim', { text: perk }))];
    }
    return h('button.hd-opt', { type: 'button', onclick: function () { pickSide(f, side); } }, kids, side === 'a' ? h('span.wait', { text: 'if you wait' }) : null);
  }
  function renderChoice(f) {
    var el = f.choiceEl, band = f.b.band; el.textContent = '';
    if (!band || f.loading) { el.appendChild(h('div.hd-hint.tiny', { text: 'Tap a hero\'s picture when it glows. Tap an enemy to turn every weapon on it.' })); return; }
    el.appendChild(option(f, 'a', band.a)); el.appendChild(option(f, 'b', band.b));
  }
  function hud(f) {
    var b = f.b, g = b.gate, gp = Math.max(0, g.hp / g.max), gs = Math.round(gp * 200), i, x, el, c, st;
    if (gs !== f.hudGate) { f.hudGate = gs; f.gateFill.style.width = (gs / 2) + '%'; f.gateNum.textContent = Math.ceil(gp * 100) + '%'; f.gateEl.className = 'hd-meter gate' + (gp < HD.stars[1] ? ' low' : gp < HD.stars[0] ? ' mid' : ''); }
    var left = b.left(); if (left !== f.hudLeft) { f.hudLeft = left; f.leftFill.style.width = (100 * left / Math.max(1, b.total)) + '%'; f.leftNum.textContent = left; }
    var sec = Math.floor(b.t); if (sec !== f.hudSec) { f.hudSec = sec; f.clockEl.textContent = mmss(sec); }
    for (i = 0; i < b.heroes.length; i++) {
      x = b.heroes[i]; el = f.heroEls[i];
      c = x.on > 0 ? Math.round(100 * x.on / x.spec.dur) : Math.round(x.charge * 50) * 2; st = x.on > 0 ? 'on' : x.charge >= 1 ? 'ready' : '';
      if (c !== el._c) { el._c = c; el._fill.style.height = c + '%'; }
      if (st !== el._st) { el._st = st; el.className = 'hd-hero' + (st ? ' ' + st : ''); }
      if (x.lvl !== el._l) { el._l = x.lvl; el._lv.textContent = x.lvl; el._lv.className = 'lv' + (x.lvl >= HD.maxHeroLvl ? ' max' : ''); }
    }
    for (i = 0; i < b.defList.length; i++) {
      x = b.defList[i]; el = f.defEls[i];
      c = x.key === 'frost' || x.key === 'ditch' ? 20 : Math.round(20 * W.clamp(1 - x.cd / x.def.every[x.i], 0, 1));
      if (c !== el._v) { el._v = c; el._cd.style.width = (c * 5) + '%'; }
    }
    var bid = b.band ? b.band.id : 0; if (bid !== f.hudBand) { f.hudBand = bid; renderChoice(f); }
  }

  /* ---------- drawing ---------- */
  function frame(ts) {
    var f = cur; if (!f || f.dead) return;
    f.raf = requestAnimationFrame(frame);
    var dt = Math.min(0.05, (ts - (f.last || ts)) / 1000); f.last = ts;
    if (document.hidden) return;
    f.real = ts / 1000;
    var b = f.b;
    if (!f.paused && !f.loading) {
      if (!b.over) {
        f.acc += dt * f.speed; var n = 0;
        while (f.acc >= STEP && n < 10 && !b.over) { b.step(STEP); f.acc -= STEP; n++; handle(f); }
        if (n >= 10) f.acc = 0;
        f.clock = b.t + (b.over ? 0 : f.acc);
      } else f.clock += dt * f.speed;
      runTimers(f);
    }
    try { draw(f); hud(f); } catch (e) { if (!f.err) { f.err = true; console.error('horde draw', e); } }
  }
  function drawGroundFx(ctx, f) {
    var b = f.b, t = f.clock, U = f.U, i, z, foe, a, c, j, p;
    /* a seer's ward lies across the road */
    for (i = 0; i < b.foes.length; i++) {
      foe = b.foes[i]; if (foe.dead || !foe.K.ward || foe.stun > 0) continue;
      quad(ctx, f, Math.max(0, foe.d - foe.K.wardRange), Math.min(1.1, foe.d + foe.K.wardRange), -1.04, 1.04);
      ctx.fillStyle = 'rgba(170,110,255,' + (0.08 + 0.03 * Math.sin(f.real * 3 + i)) + ')'; ctx.fill();
    }
    /* burning ground */
    for (i = 0; i < b.zones.length; i++) {
      z = b.zones[i]; if (b.t < z.at) continue;
      a = Math.min(1, (b.t - z.at) / 0.2, (z.until - b.t) / 0.5);
      roadOval(ctx, f, z.d, z.s, z.r); ctx.fillStyle = 'rgba(255,110,30,' + (0.24 * a) + ')'; ctx.fill();
      roadOval(ctx, f, z.d, z.s, z.r * 0.6); ctx.fillStyle = 'rgba(255,200,90,' + ((0.16 + 0.06 * Math.sin(f.real * 11 + i)) * a) + ')'; ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
      for (j = 0; j < 7; j++) {
        var an = j * 2.4 + z.at, rad = (0.2 + 0.62 * ((j * 0.37) % 1)) * z.r;
        p = P(f, z.d + Math.cos(an) * rad, z.s + Math.sin(an) * rad / 0.15);
        var fh = U * (0.2 + 0.09 * Math.sin(f.real * 9 + j * 2)) * a, fw = U * 0.055;
        ctx.fillStyle = 'rgba(255,' + (150 + j * 10) + ',60,' + (0.55 * a) + ')';
        ctx.beginPath(); ctx.moveTo(p[0] - fw, p[1]); ctx.quadraticCurveTo(p[0] - fw * 0.7, p[1] - fh * 0.55, p[0], p[1] - fh); ctx.quadraticCurveTo(p[0] + fw * 0.7, p[1] - fh * 0.55, p[0] + fw, p[1]); ctx.closePath(); ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    /* the wall: red when it is struck, blue while Hold Fast runs */
    a = P(f, 0, -1.16); c = P(f, 0, 1.16);
    var gh = t - f.gateHit;
    if (b.gate.hold > 0) { ctx.strokeStyle = 'rgba(120,205,255,' + (0.3 + 0.12 * Math.sin(f.real * 8)) + ')'; ctx.lineWidth = U * 0.34; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(c[0], c[1]); ctx.stroke(); }
    else if (gh >= 0 && gh < 0.2) { ctx.strokeStyle = 'rgba(255,80,60,' + (0.3 * (1 - gh / 0.2)) + ')'; ctx.lineWidth = U * 0.3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(c[0], c[1]); ctx.stroke(); }
    /* the battle rune */
    var band = b.band;
    if (band) {
      var pulse = 0.5 + 0.5 * Math.sin(f.real * 6), d = band.d;
      quad(ctx, f, d - 0.028, d + 0.028, -1.06, -0.02); ctx.fillStyle = f.heroInfo[band.a].accent; ctx.globalAlpha = 0.36 + 0.2 * pulse; ctx.fill();
      quad(ctx, f, d - 0.028, d + 0.028, 0.02, 1.06); ctx.fillStyle = band.b >= 0 ? f.heroInfo[band.b].accent : '#a6d38c'; ctx.fill();
      ctx.globalAlpha = 0.9; ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 1.5; quad(ctx, f, d - 0.028, d + 0.028, -1.06, 1.06); ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
  function drawBandFaces(ctx, f) {
    var band = f.b.band; if (!band) return;
    var z = Math.max(26, f.U * 0.42);
    [[band.a, -0.53], [band.b, 0.53]].forEach(function (o) {
      var p = P(f, band.d, o[1]), y = p[1] - f.U * 0.16 - z, im;
      if (o[0] >= 0) { var id = f.b.heroes[o[0]].id; im = img(f, 'f' + id, function () { return UI.faceUrl(id); }); }
      else im = img(f, 'shield', function () { return W.Icons.url('shield', 64); });
      ctx.fillStyle = 'rgba(6,8,12,0.9)'; rr(ctx, p[0] - z / 2 - 2, y - 2, z + 4, z + 4, 5); ctx.fill();
      if (im && im.complete && im.naturalWidth) ctx.drawImage(im, p[0] - z / 2, y, z, z);
      ctx.strokeStyle = '#f4d684'; ctx.lineWidth = 2; rr(ctx, p[0] - z / 2 - 2, y - 2, z + 4, z + 4, 5); ctx.stroke();
      ctx.fillStyle = '#f4d684'; ctx.beginPath(); ctx.moveTo(p[0] - 5, y + z + 2); ctx.lineTo(p[0] + 5, y + z + 2); ctx.lineTo(p[0], y + z + 8); ctx.closePath(); ctx.fill();
    });
  }
  function drawStake(ctx, f, st, gp) {
    var sp = st.r > gp + 0.12 ? f.stakeB : f.stake, e = f.clock - st.hit, ox = 0;
    if (e >= 0 && e < 0.22) ox = Math.sin(e * 70) * 2.2 * (1 - e / 0.22);
    ctx.drawImage(sp.c, st.x - sp.w / 2 + ox, st.y - sp.h + f.U * 0.05, sp.w, sp.h);
  }
  function drawCorpse(ctx, f, c) {
    var sh = f.sheets[c.look]; if (!sh) return;
    var e = f.clock - c.t0, fr = sh.dead + Math.min(FRN.dead - 1, Math.floor(e / 0.5 * FRN.dead)), a = e > 1.4 ? Math.max(0, 1 - (e - 1.4)) : 1;
    if (a > 0) blit(ctx, sh, fr, c.x, c.y, f.U / sh.U * c.sc, a);
  }
  function drawFoe(ctx, f, foe, x, y) {
    var sh = f.sheets[foe.look]; if (!sh) return;
    var b = f.b, t = f.clock, z = sizeAt(foe.d) * foe.size * (foe.boss ? 1 : 0.94 + 0.12 * ((foe.uid * 7919) % 97) / 96), sc = f.U / sh.U * z, Hp = f.U * sh.hs * z, fr, e = (t - foe.atkT) / 0.68, bw;
    foe.wk = (foe.wk || 0) + ((foe.vd == null ? foe.d : foe.vd) - foe.d) * f.geo.len / (0.42 * Hp); foe.vd = foe.d;
    if (e >= 0 && e < 1) fr = sh.attack + Math.min(FRN.attack - 1, Math.floor(e * FRN.attack));
    else if (foe.stopped || foe.stun > 0) fr = sh.idle;
    else fr = sh.walk + (Math.floor(foe.wk * FRN.walk) % FRN.walk);
    if (foe.uid === b.focus) { ell(ctx, x, y, Hp * 0.34, Hp * 0.12); ctx.strokeStyle = 'rgba(255,90,70,0.95)'; ctx.lineWidth = 2; ctx.stroke(); }
    if (foe.slow > 0) { ell(ctx, x, y, Hp * 0.24, Hp * 0.08); ctx.fillStyle = 'rgba(150,222,255,0.42)'; ctx.fill(); }
    blit(ctx, sh, fr, x, y, sc, 1);
    if (t - foe.flashT < 0.09) { ctx.globalCompositeOperation = 'lighter'; blit(ctx, sh, fr, x, y, sc, 0.6); ctx.globalCompositeOperation = 'source-over'; }
    if (foe.boss || foe.hp < foe.max * 0.85 || foe.uid === b.focus) {
      bw = foe.boss ? Hp * 0.8 : Hp * 0.34;
      ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(x - bw / 2 - 1, y - Hp - 7, bw + 2, foe.boss ? 6 : 4);
      ctx.fillStyle = foe.boss ? '#e0503c' : foe.ward > 0 ? '#b088f0' : '#cf5a48'; ctx.fillRect(x - bw / 2, y - Hp - 6, bw * Math.max(0, foe.hp / foe.max), foe.boss ? 4 : 2);
    }
    if (foe.stun > 0) { ctx.fillStyle = '#ffe27a'; for (var j = 0; j < 3; j++) ctx.fillRect(x + Math.cos(f.real * 7 + j * 2.1) * Hp * 0.14 - 1.5, y - Hp - 12 + Math.sin(f.real * 7 + j * 2.1) * 2, 3, 3); }
    if (foe.uid === b.focus) { ctx.fillStyle = '#ff5a46'; ctx.beginPath(); ctx.moveTo(x - 6, y - Hp - 20); ctx.lineTo(x + 6, y - Hp - 20); ctx.lineTo(x, y - Hp - 11); ctx.closePath(); ctx.fill(); }
  }
  function drawHero(ctx, f, x, px, py) {
    var t = f.clock, e = t - x.atkT, pose = 'idle', pt = 0, U = f.U, up = t - (x.upT == null ? -9 : x.upT);
    if (f.b.over === 'win') { pose = 'victory'; pt = Math.min(tm('victory').dur, t - f.endAt); }
    else if (e >= 0 && e < x.atkDur) { pose = f.heroInfo[x.i].attackKind === 'magic' ? 'cast' : 'attack'; pt = e / x.atkDur * tm(pose).dur; }
    if (x.on > 0) { ell(ctx, px, py, U * 0.36, U * 0.13); ctx.fillStyle = x.spec.id === 'hold' ? 'rgba(120,205,255,0.5)' : 'rgba(255,150,60,0.5)'; ctx.fill(); }
    if (up >= 0 && up < 0.5) { ell(ctx, px, py, U * (0.2 + up * 1.1), U * (0.07 + up * 0.4)); ctx.strokeStyle = 'rgba(244,214,132,' + (1 - up / 0.5) + ')'; ctx.lineWidth = 3; ctx.stroke(); }
    W.Units.draw(ctx, x.id, { x: px, y: py, h: U * 1.06, facing: 1, pose: pose, t: pt, time: f.real + x.i * 1.7 });
  }
  function drawFx(ctx, f) {
    var t = f.clock, U = f.U, keep = [], i, x, k, px, py, dx, dy, L, j;
    for (i = 0; i < f.fx.length; i++) {
      x = f.fx[i]; if (t >= x.t1) continue;
      keep.push(x); if (t < x.t0) continue;
      k = (t - x.t0) / (x.t1 - x.t0);
      if (x.k === 'arrow' || x.k === 'jav' || x.k === 'axe' || x.k === 'bolt') {
        px = x.x0 + (x.x1 - x.x0) * k; py = x.y0 + (x.y1 - x.y0) * k - (x.drop ? 0 : Math.sin(k * Math.PI) * U * 0.14);
        dx = x.x1 - x.x0; dy = x.y1 - x.y0; L = Math.sqrt(dx * dx + dy * dy) || 1;
        if (x.k === 'axe') { ctx.save(); ctx.translate(px, py); ctx.rotate(t * 24); ctx.fillStyle = '#6b4d32'; ctx.fillRect(-U * 0.08, -U * 0.015, U * 0.16, U * 0.03); ctx.fillStyle = '#cdd4da'; ctx.fillRect(U * 0.03, -U * 0.06, U * 0.05, U * 0.09); ctx.restore(); }
        else if (x.k === 'bolt') {
          ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = x.col || '#bfe6ff';
          ctx.globalAlpha = 0.35; ctx.beginPath(); ctx.arc(px, py, U * 0.13, 0, TAU); ctx.fill();
          ctx.globalAlpha = 0.95; ctx.beginPath(); ctx.arc(px, py, U * 0.05, 0, TAU); ctx.fill();
          ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
        } else {
          var ln = (x.k === 'jav' ? 0.36 : 0.2) * U;
          ctx.strokeStyle = x.k === 'jav' ? '#d8c8a8' : (x.col || '#e8e2d0'); ctx.lineWidth = x.k === 'jav' ? 2.6 : 1.5; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(px - dx / L * ln, py - dy / L * ln); ctx.lineTo(px, py); ctx.stroke();
        }
      } else if (x.k === 'pot') {
        px = x.x0 + (x.x1 - x.x0) * k; py = x.y0 + (x.y1 - x.y0) * k - Math.sin(k * Math.PI) * x.lob;
        ctx.fillStyle = '#2b1d14'; ctx.beginPath(); ctx.arc(px, py, U * 0.07, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ffb040'; ctx.beginPath(); ctx.arc(px, py - U * 0.08, U * 0.035, 0, TAU); ctx.fill();
      } else if (x.k === 'boom') {
        roadOval(ctx, f, x.d, x.s, x.r * (0.5 + 0.6 * k)); ctx.fillStyle = 'rgba(255,190,90,' + (0.55 * (1 - k)) + ')'; ctx.fill();
      } else if (x.k === 'ring') {
        roadOval(ctx, f, x.d, x.s, x.r * (0.35 + 0.65 * k));
        ctx.globalAlpha = 0.22 * (1 - k); ctx.fillStyle = x.col || '#bfe6ff'; ctx.fill();
        ctx.globalAlpha = 1 - k; ctx.strokeStyle = x.col || '#bfe6ff'; ctx.lineWidth = 2.5; ctx.stroke(); ctx.globalAlpha = 1;
      } else if (x.k === 'slash') {
        ctx.strokeStyle = 'rgba(255,255,255,' + (0.85 * (1 - k)) + ')'; ctx.lineWidth = 2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(x.x, x.y, x.r, x.a - 0.9 + k * 0.7, x.a + 0.5 + k * 0.7); ctx.stroke();
      } else if (x.k === 'zap') {
        ctx.globalAlpha = 1 - k; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        for (var pass = 0; pass < 2; pass++) {
          ctx.strokeStyle = pass ? '#ffffff' : 'rgba(120,190,255,0.75)'; ctx.lineWidth = pass ? 2 : 6; ctx.beginPath();
          for (j = 0; j < x.pts.length - 1; j++) {
            var a = x.pts[j], c = x.pts[j + 1];
            if (!j) ctx.moveTo(a[0], a[1]);
            for (var m = 1; m <= 5; m++) { var u = m / 5, jit = m < 5 ? Math.sin(x.seed + j * 13 + m * 7.3) * U * 0.14 : 0; ctx.lineTo(a[0] + (c[0] - a[0]) * u + jit, a[1] + (c[1] - a[1]) * u + jit * 0.4); }
          }
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      } else if (x.k === 'spark') {
        var e = t - x.t0; ctx.globalAlpha = 1 - k; ctx.fillStyle = x.col; ctx.fillRect(x.x + x.vx * e, x.y + x.vy * e + 160 * e * e, x.z, x.z); ctx.globalAlpha = 1;
      } else if (x.k === 'puff') {
        ell(ctx, x.x, x.y, U * 0.1 * (1 + k), U * 0.04 * (1 + k)); ctx.fillStyle = 'rgba(205,214,224,' + (0.32 * (1 - k)) + ')'; ctx.fill();
      }
    }
    f.fx = keep;
  }
  function weather(ctx, f) {
    var ch = f.st.chapter; if (ch === 2) return;
    var w = f.w, hh = f.h, t = f.real, i, u, v, z;
    ctx.fillStyle = ch === 1 ? 'rgba(240,246,252,0.7)' : 'rgba(255,170,80,0.8)';
    for (i = 0; i < 28; i++) {
      u = (i * 0.61803 + t * 0.014 * (1 + (i % 5) * 0.25)) % 1;
      v = (i * 0.38197 + t * (ch === 1 ? 0.05 : -0.035) * (1 + (i % 3) * 0.3)) % 1; if (v < 0) v += 1;
      z = 1 + (i % 3) * 0.6; ctx.fillRect(u * w, v * hh, z, z);
    }
  }
  function drawTexts(ctx, f) {
    var w = f.w;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    f.texts = f.texts.filter(function (x) {
      var p = (f.clock - x.t0) / 0.9; if (p > 1) return false;
      var y = x.y - Math.min(1, p * 1.6) * 24;
      ctx.globalAlpha = p > 0.7 ? 1 - (p - 0.7) / 0.3 : 1;
      ctx.font = '700 ' + x.size + 'px "Alegreya Sans", system-ui, sans-serif';
      var tw = ctx.measureText(x.text).width / 2 + 5, tx = W.clamp(x.x, tw, Math.max(tw, w - tw));
      ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(0,0,0,0.9)'; ctx.strokeText(x.text, tx, y);
      ctx.fillStyle = x.color; ctx.fillText(x.text, tx, y);
      return true;
    });
    ctx.globalAlpha = 1;
  }
  function draw(f) {
    if (!resize(f)) return;
    var ctx = f.ctx || (f.ctx = f.canvas.getContext('2d')), dpr = W.DPR || 1, w = f.w, hh = f.h, b = f.b, t = f.clock, i, p, foe, x, it;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var sk = f.real - f.shakeAt, sx = 0, sy = 0;
    if (sk >= 0 && sk < 0.25) { var amp = (1 - sk / 0.25) * f.shakeAmp; sx = Math.sin(f.real * 90) * amp; sy = Math.cos(f.real * 70) * amp * 0.6; }
    ctx.save(); ctx.translate(sx, sy);
    ctx.drawImage(f.ground, -PAD, -PAD, w + PAD * 2, hh + PAD * 2);
    spread(f); drawGroundFx(ctx, f);
    var list = f.list, gp = b.gate.hp / b.gate.max; list.length = 0;
    for (i = 0; i < f.stakes.length; i++) list.push({ y: f.stakes[i].y, k: 0, o: f.stakes[i] });
    for (i = 0; i < f.corpses.length; i++) list.push({ y: f.corpses[i].y - 4, k: 1, o: f.corpses[i] });
    for (i = 0; i < b.foes.length; i++) { foe = b.foes[i]; if (foe.dead) continue; p = P(f, foe.d, foe.s); list.push({ y: p[1], x: p[0], k: 2, o: foe }); }
    for (i = 0; i < b.heroes.length; i++) { x = b.heroes[i]; p = heroPos(f, x); list.push({ y: p[1], x: p[0], k: 3, o: x }); }
    list.sort(function (a, c) { return a.y - c.y; });
    for (i = 0; i < list.length; i++) {
      it = list[i];
      if (it.k === 2) drawFoe(ctx, f, it.o, it.x, it.y); else if (it.k === 0) drawStake(ctx, f, it.o, gp); else if (it.k === 1) drawCorpse(ctx, f, it.o); else drawHero(ctx, f, it.o, it.x, it.y);
    }
    f.corpses = f.corpses.filter(function (c) { return t - c.t0 < 2.4; });
    drawFx(ctx, f); drawBandFaces(ctx, f); weather(ctx, f); drawTexts(ctx, f);
    var fl = f.real - f.flashAt;
    if (fl >= 0 && fl < 0.14) { ctx.fillStyle = 'rgba(210,235,255,' + (0.2 * (1 - fl / 0.14)) + ')'; ctx.fillRect(-PAD, -PAD, w + PAD * 2, hh + PAD * 2); }
    ctx.restore();
  }

  /* ================= After the fight ================= */
  function results(f, res, out) {
    var win = res.win, n = f.n, st = f.st, box = h('div.results' + (win ? '.win' : '.lose')), inner = h('div.results-inner'), i;
    box.appendChild(inner);
    inner.appendChild(h('div.banner', null, h('div.word', { text: win ? 'Victory' : 'Defeat' }), h('div.small.dim', { text: 'Horde Defense · ' + st.name })));
    if (win) {
      var stars = h('div.bigstars');
      for (i = 0; i < 3; i++) (function (i) {
        var s = h('div.bigstar', null, UI.icon(i < res.stars ? 'star' : 'star_empty', 54));
        s.style.animationDelay = (0.25 + i * 0.3) + 's'; stars.appendChild(s);
        if (i < res.stars) setTimeout(function () { if (box.isConnected) UI.sfx('star', { pitch: 1 + i * 0.12 }); }, 250 + i * 300);
      })(i);
      inner.appendChild(stars);
      inner.appendChild(h('div.small.gold', { style: 'text-align:center', text: out.newStars ? '+' + plural(out.newStars, 'star', 'stars') + ' for the stronghold' + (out.firstClear ? ' · First win!' : '')
        : res.stars < 3 ? 'Keep more of the gate standing for more stars.' : 'Every star here is already yours.' }));
    } else {
      inner.appendChild(h('p.small.dim', { style: 'text-align:center;margin:10px 0', text: 'The gate fell with ' + (res.total - res.kills) + ' of the horde still coming. Look at what did the work, then try other heroes or defences, or build the stronghold another way: taking it down is free. You keep a share of the Silver and experience.' }));
    }
    function cell(a, b) { return h('div', null, h('div.tiny.dim', { text: a }), h('b', { text: b })); }
    inner.appendChild(h('div.panel.tight.hd-sum', null, cell('Gate left', Math.round(res.gate * 100) + '%'), cell('Time', mmss(res.time)), cell('Enemies down', res.kills + ' / ' + res.total)));
    var rows = res.rows, top = 1, tot = 0;
    rows.forEach(function (r) { tot += r.total; if (r.total > top) top = r.total; });
    var tb = h('div.panel.tight.hd-table', null, h('div.tiny.caps.gold', { text: 'What did the work' }));
    rows.forEach(function (r) {
      tb.appendChild(h('div.hd-row', null, r.hero ? UI.face(r.hero, 34) : h('span.hd-defic', null, UI.icon(HD.defs[r.def].icon, 26)),
        h('div.grow', null,
          h('div.row.between', null, h('span.nm', { text: r.name }), h('span.small', null, h('b', { text: W.fmt(Math.round(r.total)) }), h('span.dim', { text: '  ' + Math.round(100 * r.total / Math.max(1, tot)) + '%' }))),
          UI.bar(r.total / top, r.hero ? '' : 'xp'),
          h('div.tiny.dim', { text: r.sub + ' · ' + W.fmt(Math.round(r.dps)) + ' damage a second' }))));
    });
    if (f.defs.frost) tb.appendChild(h('div.tiny.dim', { style: 'margin-top:4px', text: 'The Frost Rune slows instead of wounding, so it has no row here.' }));
    inner.appendChild(tb);
    inner.appendChild(h('div.panel.tight.res-rewards', null,
      h('div.rew', null, UI.icon('silver', 26), h('b', { text: '+' + W.fmt(out.silver) }), ' Silver'),
      UI.matRows(out.mats, 26),
      out.accountUps ? h('div.rew', null, UI.icon('crown', 26), h('span', null, 'You reached ', h('b', { text: 'level ' + S.d.account.lvl }))) : null));
    var heroes = h('div.panel.tight.res-heroes');
    f.team.forEach(function (id) {
      var up = out.levelUps.filter(function (u) { return u.id === id; })[0];
      heroes.appendChild(h('div.res-hero', null, UI.face(id, 40),
        h('div.grow', null,
          h('div.row.between', null, h('span.nm', { text: D.heroes[id].name }), h('span.small', null, up ? h('span.tag.legendary', { text: 'Level up!' }) : null, ' Lv ' + S.level(id))),
          UI.bar(S.xpProgress(id), 'xp'),
          h('div.tiny.dim', { text: S.level(id) >= D.maxLevel ? 'Highest level' : '+' + W.fmt(out.heroXp) + ' experience' }))));
    });
    inner.appendChild(heroes);
    var nx = win && n < HD.stages.length && S.hordeOpen(n + 1) ? n + 1 : 0, acts = h('div.res-actions');
    function leave(fn) { return function () { stop(); fn(); }; }
    if (nx) acts.appendChild(UI.btn('Next stage', 'gold big', leave(function () { UI.go('hordeprep', { n: nx }); }), { icon: 'play' }));
    acts.appendChild(UI.btn(win ? 'Again' : 'Try again', win && nx ? 'dark' : 'gold big', function () { V.start(n); }, { icon: 'auto' }));
    acts.appendChild(UI.btn('Stronghold', 'dark', leave(function () { UI.go('horde', { tab: 'hold' }); }), { icon: 'upgrade' }));
    acts.appendChild(UI.btn('Stages', 'dark', leave(function () { UI.go('horde', { tab: 'stages' }); }), { icon: 'flag' }));
    inner.appendChild(acts);
    f.root.appendChild(box);
  }
})();
