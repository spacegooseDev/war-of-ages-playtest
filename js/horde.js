/* War of Ages web tester: Horde Defense on screen. The stage list and the stronghold, getting ready, the fight and its results.
   The rules are in horde-engine.js; this file draws them and takes the player's taps.
   Places on the road are (d, s): d is how far up the road (0 the wall, 1 the far end), s is across it (-1 to 1). */
(function () {
  'use strict';
  var W = window.WOA, D = W.D, HD = D.horde, S = W.State, H = W.Horde, UI = W.UI, h = UI.h;
  var V = W.HordeView = {}, cur = null, tab = 'stages';
  var TAU = Math.PI * 2, STEP = 1 / 60, PAD = 8, HERO_D = -0.035, BACK_D = -0.1, TOWER_D = -0.17, NW = HD.places.length, NP = NW + HD.towers.length;
  var TM = { attack: { dur: 0.7, hit: 0.32 }, cast: { dur: 0.9, hit: 0.45 }, dead: { dur: 1.1 }, victory: { dur: 1.2 }, walk: { dur: 0.8 } };
  function tm(p) { try { var t = W.Units.timing[p]; if (t && t.dur) return t; } catch (e) {} return TM[p]; }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
  function mmss(t) { t = Math.max(0, Math.floor(t)); return Math.floor(t / 60) + ':' + ('0' + t % 60).slice(-2); }
  function weaponOf(id) { return HD.weapons[HD.heroWeapon[id] || 'blade']; }
  /* the skill a hero brings to the wall: the one picked for them, or the ultimate from before there was a choice */
  function specOf(id) { return H.pickOf(id, S.hordePick(id)); }
  function usesNow() { return H.usesAt(S.hordeLevel('rune')); }
  function canClimb(id) { return H.canStand(HD.heroWeapon[id] || 'blade', D.heroes[id].role, NW); }
  function towerLine(u) { return u.tower ? 'From a tower: ' + u.tower.charAt(0).toLowerCase() + u.tower.slice(1) + (/[.!?]$/.test(u.tower) ? '' : '.') : ''; }
  /* is one of a hero's buttons going now? With a look, only a button of that look. */
  function lookOn(x, id) { for (var j = 0; j < x.btn.length; j++) if (x.btn[j].on > 0 && (!id || x.btn[j].u.id === id)) return true; return false; }
  function fxLive(foe, key, t) { var l = foe.fx && foe.fx[key], i; if (!l) return false; for (i = 0; i < l.length; i++) if (l[i][1] > t) return true; return false; }
  var FX_KEYS = ['mark', 'soft', 'sunder', 'bleed'], FX_SAY = { mark: ['Marked', '#f4d684'], soft: ['Weakened', '#9fd8ea'], sunder: ['Armour broken', '#d6dbe0'], bleed: ['Bleeding', '#ff8a7a'] };
  var WHY = { uses: 'No uses left this stage', charge: 'Not charged yet', target: 'No enemy in reach', whole: 'The gate is whole', covered: 'One as strong is already up', nobody: 'No other ultimate to fill', tower: 'Cannot strike from a tower' };
  function waveName(kind, n, elite) { var K = HD.kinds[kind]; return elite ? 'Elite ' + (K.one || K.name) : K.name + (n > 1 ? ' ×' + n : ''); }
  /* may this hero stand at this place? '' if so, otherwise the reason in plain words */
  function whyNot(id, place) {
    if (place < NW) return '';
    if (!H.towerOpen(place, S.hordeLevel('towers'))) return 'That tower is not built yet. Build Towers in the stronghold to open the two side towers.';
    if (!H.canStand(HD.heroWeapon[id] || 'blade', D.heroes[id].role, place)) return D.heroes[id].name + ' fights at the wall. Only bows, spells, thrown axes and Support heroes can take a tower.';
    return '';
  }
  /* how a hero fights in this mode, in a sentence or two */
  function heroLine(id) {
    var d = D.heroes[id], wp = weaponOf(id), sk = H.styleOf(id), st = HD.styles[sk], hp = HD.helps[H.helpOf(id)];
    return (st ? 'Fights at the wall with a blade. ' + st.name + ': ' + st.text + (sk === 'duel' ? ' Holds the lane they stand in.' : '') : wp.text + ' ' + wp.cover) + ' ' + (hp ? hp.text : HD.roles[d.role].text);
  }
  var HELP_SAY = { mend: 'Mends the gate', haste: 'Quickens the heroes beside them', might: 'Emboldens the heroes beside them', chill: 'Slows what their spells hit' };
  var ULT_HOW = 'It fills up during the fight and can be set off {u} times in a stage. When {n}\'s picture at the left of the screen glows gold and says READY, tap the picture. With Auto on, the heroes set theirs off themselves, and keep them for the big moments.';
  /* what a hero does from one place, in a few words. strikes is false when they do not fight from there */
  function jobAt(id, place) {
    var wk = HD.heroWeapon[id] || 'blade', melee = H.melee(wk), tower = place >= NW, sk = H.styleOf(id), hk = H.helpOf(id), n = H.lanesFrom(wk, place, sk).length;
    var fight = tower && melee ? '' : melee ? (sk === 'cleave' ? 'Holds this lane and cuts into the lanes beside it' : sk === 'duel' ? 'Holds this lane, one enemy at a time' : 'Holds this lane')
      : 'Shoots down ' + (n >= HD.lanes ? 'every lane' : plural(n, 'lane', 'lanes'));
    return { strikes: !!fight, help: hk, text: (fight ? fight + '.' : 'Does not strike from a tower.') + (hk ? ' ' + HELP_SAY[hk] + (tower ? ', ' + Math.round((HD.towerHelp - 1) * 100) + '% more from a tower' : '') + '.' : '') };
  }
  function heroHelp(id, place) {
    var d = D.heroes[id], wp = weaponOf(id), sp = specOf(id), jb = jobAt(id, place), picked = S.hordePick(id) >= 0, m;
    m = UI.modal({ title: d.name, cls: 'hd-helpmodal', body: h('div.hd-help', null,
      h('div.small.dim', { text: UI.roleName(d.role) + ' · ' + wp.name + ' ' + wlvl(id) }),
      h('div.hd-help-h', { text: place >= NW ? 'From this tower' : 'From this place on the wall' }), h('p' + (jb.strikes ? '' : '.idle'), { text: jb.text }),
      h('div.hd-help-h', { text: 'How they fight' }), h('p', { text: heroLine(id) }),
      h('div.hd-help-h', { text: picked ? 'Ultimate: the skill picked for the wall' : 'Ultimate: no skill picked yet' }),
      picked ? h('div.hd-help-ult', null, h('span.hd-help-ic', null, UI.icon(sp.icon, 30)), h('div', null, h('b', { text: sp.name }), h('p', { text: sp.text }), place >= NW && sp.tower ? h('p.hd-pick-tower.here', { text: towerLine(sp) }) : null))
        : h('p', { text: d.name + ' can bring one of three skills to the wall. Pick one before the fight.' }),
      h('p.dim', { text: ULT_HOW.replace('{n}', d.name).replace('{u}', usesNow()) })),
      actions: [UI.btn(picked ? 'Change skill' : 'Pick a skill', picked ? 'dark' : 'gold', function () { m.close(); skillSheet(id, place); }, { icon: 'swap' }), UI.btn('Done', picked ? 'gold' : 'dark', function () { m.close(); })] });
  }
  function wallHelp(posts) {
    var m, body = h('div.hd-help'), rows = [
      ['shield', 'Five places on the wall', 'A blade or a spear holds the lane it stands in. A bow, a spell or thrown axes shoot down the lanes near them.'],
      ['guard', 'Three towers behind it', 'A bow, a spell or thrown axes aim down every lane from a tower. Their ordinary shots cannot hit what stands right under the wall; their ultimate can.'],
      ['heal', 'Support heroes', 'They help ' + Math.round((HD.towerHelp - 1) * 100) + '% more from a tower. One with a blade or a spear does not strike from there: they only help.'],
      ['upgrade', 'Weapon levels', 'The number after a weapon is its level in this mode: 1 plus the hero\'s rank. Each level adds ' + Math.round(HD.lvlDmg * 100) + '% damage; levels 3 and 5 add a new trick.'],
      ['crown', 'Ultimates', 'Each hero brings one of their three skills as their big move: you pick which before the fight. It fills up during the fight and can be set off ' + usesNow() + ' times in a stage. When a hero\'s picture glows gold and says READY, tap the picture.'],
      ['plus', 'Moving heroes', 'Tap a hero, then a place. Press and hold a hero (or right click) to open their page.' + (posts < HD.places.length ? ' Build Hero posts in the stronghold to bring a ' + (posts + 1) + 'th hero.' : '')]];
    rows.forEach(function (r) { body.appendChild(h('div.hd-help-row', null, h('span.hd-help-ic', null, UI.icon(r[0], 24)), h('div', null, h('b', { text: r[1] }), h('p', { text: r[2] })))); });
    m = UI.modal({ title: 'How the wall works', cls: 'hd-helpmodal', body: body, actions: [UI.btn('Done', 'gold', function () { m.close(); })] });
  }
  /* Pick the skill a hero brings to the wall: three cards, one tap. then: what follows a pick (the button under the page uses it to ask for the next hero). */
  function skillSheet(id, place, then) {
    var d = D.heroes[id], kit = H.kitOf(id), now = S.hordePick(id), climbs = canClimb(id), onTower = place >= NW, m, body = h('div.hd-picks');
    body.appendChild(h('p.small.dim', { text: 'One of these is ' + d.name + '\'s ultimate in Horde Defense. It fills up during the fight and can be set off ' + usesNow() + ' times in a stage. You can change the pick before any fight.' }));
    kit.forEach(function (u, k) {
      body.appendChild(h('button.hd-pickcard' + (k === now ? '.sel' : ''), { type: 'button', onclick: function () { S.setHordePick(id, k); UI.sfx('equip'); m.close(); UI.refresh(); if (then) then(); } },
        h('span.hd-help-ic', null, UI.icon(u.icon, 28)),
        h('div.grow', null,
          h('div.row.between', null, h('b', { text: u.name }), h('span.tag' + (k === now ? '.good-tag' : ''), { text: (k === now ? 'Picked · wait ' : 'Wait ') + u.every + ' s' })),
          h('p', { text: u.text }),
          climbs ? h('p.hd-pick-tower' + (onTower ? '.here' : ''), { text: towerLine(u) }) : null,
          h('p.hd-pick-good', null, h('i', { text: 'Good for' }), ' ' + u.good))));
    });
    m = UI.modal({ title: d.name + ': pick a skill', cls: 'hd-helpmodal', body: body, actions: [UI.btn('Close', 'dark', function () { m.close(); })] });
  }
  function wlvl(id) { return H.weaponLevel(S.rank(id)); }
  /* five small boxes for the five lanes, lit where something comes down */
  function lanePic(lanes) { var el = h('span.hd-lanes'); for (var l = 0; l < HD.lanes; l++) el.appendChild(h('i' + (lanes.indexOf(l) >= 0 ? '.on' : ''))); return el; }
  /* what stands in front of each lane: 'held' (a blade or a spear in that lane), 'reach' (only thrown or shot weapons cover it) or 'open' */
  function coverOf(wall) {
    var out = [], i;
    for (i = 0; i < HD.lanes; i++) out.push('open');
    wall.forEach(function (id, place) {
      if (!id) return;
      var wk = HD.heroWeapon[id] || 'blade', melee = wk === 'blade' || wk === 'spear';
      H.lanesFrom(wk, place, H.styleOf(id)).forEach(function (l) { if (melee) out[l] = 'held'; else if (out[l] === 'open') out[l] = 'reach'; });
    });
    return out;
  }
  var LANE_NAMES = ['Left end', 'Left', 'Middle', 'Right', 'Right end'], MIDDLE_FIRST = [2, 1, 3, 0, 4];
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
    if (!S.hordeUnlocked()) { lockedPage(p); return; }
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

  /* the mode opens after a Campaign stage */
  function lockedPage(p) {
    var u = HD.unlock, cs = D.stage(u.ch, u.st, false);
    p.appendChild(h('div.row.pre-head', null,
      UI.btn('', 'dark iconbtn', function () { UI.go('campaign'); }, { icon: 'back', sound: 'ui_back' }),
      h('div.grow', null, h('h2', { text: 'Horde Defense' }), h('div.small.dim', { text: 'Hold the gate while the horde comes down the road.' }))));
    p.appendChild(h('div.panel.wood.hd-locked', null,
      UI.icon('lock', 44),
      h('h2', { text: 'Not open yet' }),
      h('p', null, 'Horde Defense opens when you beat ', h('b', { text: 'Campaign stage ' + u.ch + '-' + u.st + ', ' + cs.name }), '.'),
      h('p.small.dim', { text: 'It is the harder of the two modes. It tests the levels and gear your heroes earn in the Campaign and the champions you summon, and its first stage is level ' + HD.stages[0].lvl + '.' }),
      h('div.row.wrap', { style: 'justify-content:center' },
        UI.btn('To the Campaign', 'gold', function () { UI.go('campaign'); }, { icon: 'campaign' }),
        UI.btn('Open it now (testing)', 'dark sm', function () { S.cheat('hordeopen'); UI.sfx('ui_open'); UI.refresh(); }, { icon: 'lock' }))));
  }
  function stageList(p) {
    var next = S.hordeNextStage();
    p.appendChild(h('div.panel.wood.chapter-head.hd-how', null,
      h('div', null, UI.icon('shield', 18), h('span', null, 'Your heroes stand behind the gate. ', h('b', { text: 'The gate is the life bar:' }), ' if it falls, the fight is lost.')),
      h('div', null, UI.icon('flag', 18), h('span', null, 'The wall has ', h('b', { text: 'five places' }), ', one in front of each lane of the road, and ', h('b', { text: 'three towers' }), ' behind it. A blade or a spear holds the lane it stands in; a cleaver also reaches into the lanes beside it. Thrown axes and spells cover three lanes, a bow more. From a tower a bow, a spell or thrown axes aim down every lane, but not right under the wall.')),
      h('div', null, UI.icon('swap', 18), h('span', null, h('b', { text: 'You place your heroes' }), ' before the fight and move them during it: tap a hero, then a place. A hero on the move does not strike, so move early. A horn and a red glow on the road show where the next wave will come down.')),
      h('div', null, UI.icon('frenzy', 18), h('span', null, 'Every champion has an ', h('b', { text: 'ultimate' }), ' of their own with a long wait. Tap their picture when it glows to set it off. Tap an enemy to turn every weapon on it.')),
      h('div', null, UI.icon('execute', 18), h('span', null, 'A stage comes in ', h('b', { text: 'three assaults' }), '. An elite closes each of the first two and a boss the last. When one falls the fight stops and you ', h('b', { text: 'pick a card' }), ': one of your champions learns a second skill, or a skill they hold is changed, for the rest of that fight.')),
      h('div', null, UI.icon('upgrade', 18), h('span', null, 'Every stage has its own level, and asks for about ', h('b', { text: 'two of three' }), ': levels, gear, champions. Levels and gear come from the Campaign.')),
      h('div', null, UI.icon('star', 18), h('span', null, 'Stars come from how much of the gate is left. They build the ', h('b', { text: 'stronghold' }), ': more heroes, a stronger gate, wall defences.'))));
    var list = h('div.stage-list');
    for (var n = 1; n <= HD.stages.length; n++) (function (n) {
      var st = D.hordeStage(n), ss = S.hordeStage(n), open = S.hordeOpen(n), boss = st.count.warlord ? st.types.E : st.count.champion ? st.types.B : null;
      list.appendChild(h('div.panel.tight.stage-row' + (open ? '' : '.locked') + (st.boss ? '.boss' : '') + (n === next && !ss.clears ? '.next' : ''), { onclick: function () {
          if (!open) { UI.sfx('ui_error'); UI.toast('Win the stage before this one first.', true); return; }
          UI.sfx('ui_tap'); UI.go('hordeprep', { n: n }); } },
        boss ? UI.face(boss, 44, 'bossface') : h('div.num', { text: String(n) }),
        h('div.grow', null, h('div.nm', { text: st.name }),
          h('div.tiny.dim', { text: st.total + ' enemies at level ' + st.lvl + ' · ' + st.kinds.map(function (k) { return HD.kinds[k].name; }).join(', ') })),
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
  var pick = -1;   /* the place on the wall the player has tapped while choosing who stands where */
  UI.screen('hordeprep', { nav: 'campaign', render: function (p, prm) {
    if (!S.hordeUnlocked()) { lockedPage(p); return; }
    var n = prm.n || S.hordeNextStage(), st = D.hordeStage(n), ss = S.hordeStage(n), first = !ss.clears;
    var posts = S.hordePosts(), crews = S.hordeCrews(), wall = S.hordeWall(), team = S.hordeTeam(), built = S.hordeDefs(), manned = S.hordeManned(), i;
    if (!prm.seen) { prm.seen = true; pick = -1; }
    if (pick >= NP) pick = -1;
    p.appendChild(h('div.row.pre-head', null,
      UI.btn('', 'dark iconbtn', function () { UI.go('horde', { tab: 'stages' }); }, { icon: 'back', sound: 'ui_back' }),
      h('div.grow', null, h('h2', { text: st.name }), h('div.small.dim', { text: 'Horde Defense · Stage ' + n + ' of ' + HD.stages.length + ' · Enemies level ' + st.lvl })),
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
      h('div.rew', null, UI.icon('silver', 24), h('b', { text: W.fmt(S.fightSilver(st, true, team)) }), ' Silver', first ? h('span.tag.legendary', { text: 'First win ×3' }) : null),
      h('div.rew', null, UI.icon('upgrade', 24), h('b', { text: W.fmt(xpFor(st, team)) }), ' experience for each hero'),
      first ? UI.matRows(st.boss ? D.rewards.firstClearBoss : D.rewards.firstClear, 24, ', first win') : null,
      h('div.tiny.dim', { style: 'margin-top:6px', text: '3 stars: 70% of the gate is still standing. 2 stars: 35%. Heroes do not fall in this mode; the gate does.' })));
    p.appendChild(grid);

    /* what the stage asks of the heroes: levels, gear, champions */
    var rd = S.hordeReady(n, team);
    function check(c, label, text) { return h('div.hd-check' + (c.ok ? '.ok' : '.no'), null, UI.icon(c.ok ? 'check' : 'close', 18), h('span', null, h('b', { text: label }), ' ' + text)); }
    p.appendChild(h('div.panel.hd-ready' + (team.length && rd.count < 2 ? '.low' : ''), null,
      h('div.row.between.wrap', null, h('div.tiny.caps.gold', { text: 'Ready for this stage?' }), h('span.tag' + (rd.count >= 2 ? '.good-tag' : ''), { text: rd.count + ' of 3' })),
      check(rd.lvl, 'Levels.', 'The heroes on the wall average level ' + rd.lvl.have + '. The horde is level ' + rd.lvl.need + '.'),
      check(rd.gear, 'Gear.', 'Their gear adds ' + rd.gear.have + '% to their numbers. This stage asks for ' + rd.gear.need + '%.'),
      check(rd.champ, 'Champions.', rd.champ.have < 0 ? 'Rarity and rank leave them ' + (-rd.champ.have) + '% below plain Rare heroes. This stage asks for ' + rd.champ.need + '% above.'
        : 'Rarity and rank lift them ' + rd.champ.have + '% over plain Rare heroes. This stage asks for ' + rd.champ.need + '%.'),
      h('div.tiny.dim', { style: 'margin-top:6px', text: rd.count >= 2 ? 'The stage is built to be won with two of the three, if the heroes stand in the right places.'
        : 'The stage is built to need about two of the three, so this will most likely be lost. You can still try: losing costs nothing. Levels and gear come from the Campaign, champions from summoning.' })));

    var cols = h('div.grid.two.hd-cols'), right = h('div');
    /* who stands where */
    var cover = coverOf(wall), selId = pick >= 0 ? wall[pick] : null;
    var tp = h('div.panel.pre-team', null, h('div.row.between.wrap', null,
      h('div.tiny.caps.gold', { text: 'On the wall  ·  ' + team.length + ' of ' + posts + ' heroes' }),
      h('span.small', null, UI.icon('shield', 18), ' Gate strength ', h('b', { text: W.fmt(gateOf(team)) }))));
    function page(id) { UI.go('hero', { id: id, back: { name: 'hordeprep', params: prm, label: 'The wall' } }); }
    var tiles = h('div.hd-wall'), towers = h('div.hd-wall.hd-towers'), twLvl = S.hordeLevel('towers');
    function tileFor(i) {
      var id = wall[i], tower = i >= NW, open = !tower || H.towerOpen(i, twLvl), tile;
      function tap() {
        var a = pick >= 0 ? wall[pick] : null, why, w2;
        if (pick === i) pick = -1;
        else if (pick >= 0 && (a || id)) {
          why = (a ? whyNot(a, i) : '') || (id ? whyNot(id, pick) : '');
          if (why) { UI.sfx('ui_error'); UI.toast(why, true); pick = -1; UI.refresh(); return; }
          w2 = wall.slice(); w2[pick] = id; w2[i] = a; S.setHordeWall(w2); pick = -1; UI.sfx('equip');
        } else pick = i;
        UI.refresh();
      }
      if (!open) tile = h('div.card.hero-card.emptyslot.shut', { onclick: function () { UI.sfx('ui_error'); UI.toast(whyNot('', i), true); } }, UI.icon('lock', 22, { dim: 0.5 }));
      else if (id) tile = UI.heroCard(id, { level: S.level(id), sub: weaponOf(id).name + ' ' + wlvl(id), sel: pick === i, onhold: page, onclick: tap });
      else tile = h('div.card.hero-card.emptyslot' + (pick === i ? '.sel' : ''), { onclick: function () { UI.sfx('ui_tap'); tap(); } }, UI.icon('plus', 24, { dim: 0.5 }));
      (tower ? towers : tiles).appendChild(h('div.hd-place', null, tile, tower ? h('div.hd-cover.tower', { text: open ? 'Tower' : 'Not built' })
        : h('div.hd-cover.' + cover[i], { text: cover[i] === 'held' ? 'Held' : cover[i] === 'reach' ? 'Reached' : 'Open' })));
    }
    for (i = 0; i < NP; i++) tileFor(i);
    tp.appendChild(tiles);
    tp.appendChild(h('div.tiny.caps.gold', { style: 'margin:8px 0 0', text: 'Towers behind the wall' }));
    tp.appendChild(towers);
    tp.appendChild(h('div.row.between.wrap.hd-wallhint', null,
      h('span.tiny.dim', { text: selId ? 'Tap another place to move ' + D.heroes[selId].name + ' there, or a hero below to send them in instead.'
        : pick >= 0 ? 'Tap a hero below to stand them here.' : 'Five places along the wall, three towers behind it. Tap a hero, then a place, to move them.' }),
      selId ? UI.btn('Take ' + D.heroes[selId].name + ' off the wall', 'dark sm', function () { var w2 = wall.slice(); w2[pick] = null; S.setHordeWall(w2); pick = -1; UI.refresh(); }, { icon: 'minus' }) : null));
    tp.appendChild(h('div.hd-legend', null,
      h('span', null, h('i.hd-cover.held', { text: 'Held' }), 'a blade or a spear blocks that lane'),
      h('span', null, h('i.hd-cover.reach', { text: 'Reached' }), 'only arrows, spells or axes cover it'),
      h('span', null, h('i.hd-cover.open', { text: 'Open' }), 'nothing can touch what comes down it')));
    var tl = h('div.hd-teamlist');
    wall.forEach(function (id, place) {
      if (!id) return;
      var d = D.heroes[id], wp = weaponOf(id), sp = specOf(id), jb = jobAt(id, place), has = S.hordePick(id) >= 0;
      tl.appendChild(h('div.hd-teamrow', null,
        h('button.hd-tr-info', { type: 'button', onclick: function () { UI.sfx('ui_tap'); heroHelp(id, place); } },
          h('span.hd-tr-ic', null, UI.icon(wp.icon, 22)),
          h('span.hd-tr-main', null, h('b', { text: d.name }), h('span.dim', { text: ' · ' + wp.name + ' ' + wlvl(id) }), h('span.hd-tr-job' + (jb.strikes ? '' : '.idle'), { text: jb.text }))),
        h('button.hd-tr-ult' + (has ? '' : '.need'), { type: 'button', title: 'Pick the skill ' + d.name + ' brings to the wall', onclick: function () { UI.sfx('ui_tap'); skillSheet(id, place); } },
          UI.icon(has ? sp.icon : 'plus', 18), h('span', null, h('i', { text: has ? 'Skill · ' + sp.every + ' s wait' : 'No skill yet' }), has ? sp.name : 'Pick a skill'))));
    });
    tp.appendChild(tl);
    tp.appendChild(h('div.row.between.wrap.hd-wallmore', null,
      h('span.small.dim', { text: team.length ? 'Tap a hero\'s name to read what they do from that place. Tap the gold box beside it to pick which of their three skills they bring.' : 'Put a hero on the wall to begin.' }),
      UI.btn('How the wall works', 'dark sm', function () { wallHelp(posts); }, { icon: 'scroll' })));
    var rest = S.ownedIds().filter(function (id) { return team.indexOf(id) < 0; }).sort(function (a, b) { return S.power(b) - S.power(a); });
    if (rest.length) {
      tp.appendChild(h('div.tiny.caps.gold', { style: 'margin:10px 0 4px', text: 'Not on the wall' }));
      var bench = h('div.bench'), full = 'Every post is taken. Tap a hero on the wall first, then the hero to send in instead.';
      rest.forEach(function (id) {
        bench.appendChild(UI.heroCard(id, { level: S.level(id), sub: weaponOf(id).name + ' ' + wlvl(id), onhold: page, onclick: function () {
          var w2 = wall.slice(), at = pick, k;
          if (at < 0) {
            if (team.length >= posts) { UI.sfx('ui_error'); UI.toast(full, true); return; }
            for (k = 0; k < MIDDLE_FIRST.length; k++) if (!w2[MIDDLE_FIRST[k]]) { at = MIDDLE_FIRST[k]; break; }
          } else if (!w2[at] && team.length >= posts) { UI.sfx('ui_error'); UI.toast(full, true); return; }
          var why = whyNot(id, at); if (why) { UI.sfx('ui_error'); UI.toast(why, true); return; }
          w2[at] = id; S.setHordeWall(w2); pick = -1; UI.sfx('equip'); UI.refresh(); } }));
      });
      tp.appendChild(bench);
    } else tp.appendChild(h('div.tiny.dim', { style: 'margin-top:8px', text: 'Summon more heroes to change who stands on the wall.' }));
    cols.appendChild(tp);

    /* when each wave sets out, and down which lanes */
    var pl = h('div.panel.hd-plan', null, h('div.tiny.caps.gold', { text: 'How they come  ·  ' + st.acts + ' assaults' }),
      h('div.tiny.dim', { style: 'margin-top:3px', text: 'The stage is this list three times over, bigger and tougher each time. An elite closes each of the first two assaults and a boss the last; when one falls you pick a card: a champion learns a second skill, or one of their skills is changed. The five boxes are the five lanes, left to right like the wall. In the fight a horn sounds ' + HD.warn + ' seconds before each wave and the road glows red where it will come down.' }));
    var A = HD.acts, wl = h('div.hd-waves');
    pl.appendChild(h('div.tiny.caps.gold.hd-act', { text: A.name[0] }));
    st.waves.forEach(function (w) {
      if (w[5]) return;
      var K = HD.kinds[w[1]], sd = HD.sides[w[4]] || HD.sides.A, el = w[6] === 'elite';
      wl.appendChild(h('div.hd-wave' + (K.boss || el ? '.boss' : ''), null, h('span.t', { text: mmss(w[0]) }), lanePic(H.waveLanes({ kind: w[1], side: w[4], elite: el })),
        h('span.grow', null, h('b', { text: el ? 'Elite ' + K.one : K.name }), !el && w[2] > 1 ? ' ×' + w[2] : '', h('span.dim', { text: '  ' + sd.name }))));
    });
    pl.appendChild(wl);
    for (var ak = 1; ak < st.acts; ak++) (function (k) {
      var caps = st.waves.filter(function (w) { return (w[5] || 0) === k && (w[6] === 'elite' || HD.kinds[w[1]].boss); })
        .map(function (w) { return (w[6] === 'elite' ? 'an Elite ' + HD.kinds[w[1]].one : 'the ' + HD.kinds[w[1]].name) + ' at ' + mmss(w[0]); });
      pl.appendChild(h('div.tiny.caps.gold.hd-act', { text: A.name[k] + '  ·  from ' + mmss(st.starts[k]) }));
      pl.appendChild(h('div.small', { text: 'The same waves again' + (k % 2 ? ', left and right swapped' : '') + ': about ' + Math.round(100 * (A.count[k] / A.count[0] - 1)) + '% more enemies, '
        + Math.round(100 * (A.grow[k] - 1)) + '% tougher.' + (caps.length ? ' With ' + caps.join(' and ') + '.' : '') }));
    })(ak);
    right.appendChild(pl);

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
    right.appendChild(dp);
    cols.appendChild(right);
    p.appendChild(cols);
    /* a fight starts only when every hero on the wall has been given a skill; the button asks for them one after another */
    var unp = S.hordeUnpicked();
    function askNext() { var un = S.hordeUnpicked(); if (un.length) skillSheet(un[0], S.hordeWall().indexOf(un[0]), askNext); }
    p.appendChild(h('div.pre-go', null,
      unp.length ? h('div.small.gold.hd-go-note', { text: plural(unp.length, 'hero', 'heroes') + ' on the wall still ' + (unp.length === 1 ? 'needs' : 'need') + ' a skill for this mode.' }) : null,
      unp.length ? UI.btn('Pick skills', 'gold big wide', askNext, { icon: 'scroll', iconSize: 26 }) : UI.btn('Hold the gate', 'gold big wide', function () { V.start(n); }, { icon: 'shield', iconSize: 26, off: !team.length, why: 'Put at least one hero on the wall.', sound: 'wave_start' })));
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
    UI.closeModals();      /* a card still waiting to be picked, or a pause window, goes with the fight */
  }

  /* ---------- where things are on the screen ---------- */
  function P(f, d, s) { var g = f.geo, k = g.half * (1 - 0.4 * d) * s; return [g.G[0] + g.ax * d + g.nx * k, g.G[1] + g.ay * d + g.ny * k]; }
  function sizeAt(d) { return 1 - 0.38 * (d < 0 ? 0 : d > 1 ? 1 : d); }
  function layout(f) {
    var w = f.w, hh = f.h, land = w >= hh * 1.2, top = land ? 50 : 92, bot = land ? 64 : 126, R = hh - top - bot, G, F, half;
    f.U = W.clamp(Math.min(w, hh) * 0.2, 58, 128);
    /* where the hero pictures end, so floating words are not written under them: the pictures and the Skills button only,
       because the tag beside a picture comes and goes and this is measured only when the screen changes size */
    f.colR = 0; f.colB = 0;
    try {
      var kr = f.canvas.getBoundingClientRect(), hk = f.heroesEl.querySelectorAll('.hd-hero, .hd-b2box, .hd-skillbtn'), hi;
      f.colB = f.heroesEl.getBoundingClientRect().bottom - kr.top;
      for (hi = 0; hi < hk.length; hi++) f.colR = Math.max(f.colR, hk[hi].getBoundingClientRect().right - kr.left);
    } catch (e) {}
    if (land) {
      half = R * 0.3;
      /* room for the hero pictures down the left side, so the heroes on the wall are not behind them */
      /* measured from the pictures (and the gap that follows each one), never from the tag or the skill icons beside them:
         those come and go, and this runs again every time the screen changes size */
      var col = 0;
      try {
        var cl = f.canvas.getBoundingClientRect().left, sl = f.heroesEl.querySelectorAll('.hd-heroslot'), sb = f.heroesEl.querySelector('.hd-skillbtn'), si, sg;
        for (si = 0; si < sl.length; si++) { sg = parseFloat(getComputedStyle(sl[si]).columnGap) || 0; col = Math.max(col, Math.max(sl[si].firstChild.getBoundingClientRect().right, sl[si].children[1] ? sl[si].children[1].getBoundingClientRect().right : 0) + sg - cl);      /* the picture, and the room kept beside it for a learned skill */ }
        if (sb) col = Math.max(col, sb.getBoundingClientRect().right - cl);
      } catch (e) { col = f.colR; }
      G = [Math.max(150, w * 0.2, (col + 6 + 0.42 * f.U + 0.566 * half + 0.098 * w) / 1.1), top + R * 0.6]; F = [w * 0.98, top + R * 0.2];
    }
    else { G = [w * 0.36, top + R * 0.78]; F = [w * 1.02, top + R * 0.13]; half = w * 0.27; }
    var ax = F[0] - G[0], ay = F[1] - G[1], len = Math.sqrt(ax * ax + ay * ay);
    /* across the road: square to it on an upright screen; on a wide one the wall is slanted so it does not stand on end */
    f.geo = { G: G, F: F, ax: ax, ay: ay, nx: land ? 0.68 : -ay / len, ny: land ? 0.733 : ax / len, half: half, len: len };
    f.stakes = [];
    for (var i = 0; i < 24; i++) { var s = -1.16 + 2.32 * i / 23, p = P(f, 0, s); f.stakes.push({ x: p[0], y: p[1], s: s, r: ((i * 7919) % 13) / 13, hit: -9 }); }
    /* how far up each lane a warning is drawn, so it is on the screen */
    f.warnD = [];
    for (i = 0; i < HD.lanes; i++) { var wd = 0.93, wq = P(f, wd, H.laneS(i)); while (wd > 0.55 && (wq[0] > w - 20 || wq[1] < top + 12)) { wd -= 0.03; wq = P(f, wd, H.laneS(i)); } f.warnD.push(wd); }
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
    /* the five lanes, and the five places on the wall */
    g.strokeStyle = C.rut; g.lineWidth = 1.4; g.globalAlpha = 0.34;
    for (i = 0; i < HD.lanes - 1; i++) {
      q = (HD.places[i] + HD.places[i + 1]) / 2;
      for (var sg = 0; sg < 21; sg++) { a = P(f, 0.03 + sg * 0.05, q); b = P(f, 0.058 + sg * 0.05, q); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
    }
    g.globalAlpha = 1;
    /* the three towers behind the wall: a round platform each; one that is not built is only a faint ring */
    for (i = 0; i < HD.towers.length; i++) {
      p = P(f, TOWER_D, HD.towers[i]);
      ell(g, p[0], p[1], f.U * 0.32, f.U * 0.125);
      if (H.towerOpen(NW + i, f.b.towers)) { g.fillStyle = 'rgba(58,42,26,0.85)'; g.fill(); g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 4; g.stroke(); g.strokeStyle = 'rgba(244,214,132,0.55)'; g.lineWidth = 1.5; g.stroke(); }
      else { g.strokeStyle = 'rgba(244,214,132,0.18)'; g.lineWidth = 1.5; g.stroke(); }
    }
    for (i = 0; i < HD.places.length; i++) {
      p = P(f, HERO_D, HD.places[i]);
      ell(g, p[0], p[1], f.U * 0.3, f.U * 0.11); g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 3.5; g.stroke();
      g.strokeStyle = 'rgba(244,214,132,0.4)'; g.lineWidth = 1.5; g.stroke();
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
    banner(f, f.st.name, 'Hold the gate'); sfx(f, 'wave_start');
    f.hudNext = '';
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
  function heroPos(f, x) { return P(f, x.back ? TOWER_D : x.melee ? HERO_D : BACK_D, x.s); }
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
        else if (foe.elite) { banner(f, 'Elite ' + foe.K.one, 'is coming down the road'); sfx(f, 'boss_arrive'); }
        break;
      case 'die':
        foe = f.by[e.uid]; if (!foe) break; delete f.by[e.uid];
        p = P(f, foe.d, foe.s);
        if (f.corpses.length > 44) f.corpses.shift();
        f.corpses.push({ look: foe.look, x: p[0], y: p[1], sc: sizeAt(foe.d) * foe.size, t0: t });
        sfx(f, 'death', { pitch: foe.boss ? 0.7 : 0.9 + Math.random() * 0.3, volume: foe.boss ? 1 : 0.6 }, 0.12);
        if (foe.boss) { shake(f, 8); banner(f, foe.K.name + ' falls'); if (--f.bosses <= 0 && !b.over) UI.music('battle'); }
        else if (foe.elite) { shake(f, 6); banner(f, 'The elite falls'); }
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
      case 'move':
        sfx(f, 'turn', { pitch: 1.25, volume: 0.5 }, 0.05);
        break;
      case 'arrive':
        x = b.heroes[e.i]; p = heroPos(f, x);
        f.fx.push({ k: 'puff', x: p[0], y: p[1], t0: t, t1: t + 0.3 });
        break;
      case 'warn':
        if (!b.waves[e.wave]) break;
        f.warns.push(b.waves[e.wave]);
        if (b.waves[e.wave].act > (f.actSeen == null ? -1 : f.actSeen)) { f.actSeen = b.waves[e.wave].act; banner(f, HD.acts.name[f.actSeen], 'Assault ' + (f.actSeen + 1) + ' of ' + HD.acts.n); }
        sfx(f, 'wave_start', { pitch: 1.15, volume: 0.45 }, 0.6);
        break;
      case 'special':
        x = b.heroes[e.i]; p = heroPos(f, x);
        say(f, p[0], p[1] - U * 1.2, e.name, e.id === 'hold' ? '#9fd8ea' : e.id === 'mend' ? '#a6d38c' : '#ffb070', 15);
        banner(f, e.name, x.name + (e.k ? '\'s second skill' : '\'s ultimate'));
        if (!S.d.horde.ultTip && !f.ended && !f.paused) ultTip(f, e.i);
        sfx(f, e.id === 'mend' ? 'heal' : e.id === 'hold' ? 'block' : 'buff', { pitch: e.id === 'fury' ? 0.8 : 1 });
        x.upT = t;
        break;
      case 'gate':
        f.gateHit = t; f.struck[placeAt(e.s)] += e.dmg;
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
      case 'fx':      /* something a skill left on an enemy: say it once, not for every enemy a wide skill touched */
        foe = f.by[e.uid]; if (!foe || f.real - (f.lastFx[e.key] || -9) < 0.5) break;
        f.lastFx[e.key] = f.real; p = P(f, foe.d, foe.s);
        say(f, p[0], p[1] - foeH(f, foe) - 8, FX_SAY[e.key][0], FX_SAY[e.key][1], 13);
        break;
      case 'offer': offerSkill(f); break;
      case 'chosen':
        x = b.heroes[e.i]; p = heroPos(f, x); q = f.heroEls[e.i]; x.upT = t;
        say(f, p[0], p[1] - U * 1.2, e.type === 'learn' ? e.skill : e.change, '#f4d684', 15);
        if (e.type === 'learn') { banner(f, e.skill, x.name + ' learned a second skill'); if (q) { hudTwo(f, e.i, x, q); flyTo(f, q._b2, e.icon); } }
        else { banner(f, e.change, e.now); if (q) q._sk.appendChild(h('span.hd-skic', { title: e.name }, UI.icon(e.icon, 14))); }
        f.skillNum.textContent = String(b.picks.length); f.skillNum.parentNode.classList.add('has');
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
  /* the first time an ultimate is charged (or goes off under Auto), the fight waits and says what it is and how to set it off */
  function ultTip(f, i) {
    var x = f.b.heroes[i], sp = x.spec;
    S.d.horde.ultTip = 1; S.save(); f.paused = true;
    UI.unlocked([{ kind: 'Ultimate ready', name: sp.name, icon: sp.icon, text: x.name + '\'s big move: ' + sp.text + ' Tap ' + x.name + '\'s glowing picture at the left to set it off. Every hero has one. It fills up again after each use and can be set off ' + f.b.uses + ' times in a stage: the dots on the picture count what is left.'
      + (f.auto ? ' Auto is on, so the heroes set theirs off by themselves.' : '') }], function () { f.paused = false; });
  }
  /* set off one of a hero's skills (k: 0 the ultimate, 1 a skill learned in this fight); when it cannot be, say why beside the picture */
  function useSpecial(f, i, k) {
    var x = f.b.heroes[i]; k = k || 0;
    if (f.ended || f.loading || f.paused || !x || !x.btn[k] || f.b.special(i, k)) return;
    var el = f.heroEls[i], w = el && WHY[f.b.why(i, k)];
    UI.sfx('ui_error'); if (!w) return;
    el._why.textContent = w; el._why.classList.add('show'); clearTimeout(el._whyT);
    el._whyT = setTimeout(function () { el._why.classList.remove('show'); }, 1700);
  }
  var KEY2 = 'QWERT';      /* the keys for learned skills, under 1 to 5 on a keyboard */
  /* The round button of a skill learned in this fight. It is made when the skill is learned and stands beside its hero's
     picture: under the picture the column grew down over the left end of the wall on a phone. */
  function makeTwo(f, i, x, el) {
    var u = x.btn[1].u, uses = h('span.uses'), nw = h('span.nw', { text: 'NEW' }), q, b2;
    for (q = 0; q < f.b.uses; q++) uses.appendChild(h('i'));
    b2 = h('button.hd-b2', { type: 'button', title: x.name + ', second skill: ' + u.name + '. ' + u.text, onclick: function () { useSpecial(f, i, 1); } },
      h('span.ic', null, UI.icon(u.icon, 22)), uses, h('span.key', { text: KEY2.charAt(i) }), nw);
    b2._uses = uses; b2._left = -1; b2._c = -1; b2._st = '-';
    el._b2 = b2; el._b2box.appendChild(b2); el._tag2.textContent = u.name;
    setTimeout(function () { if (nw.parentNode) nw.parentNode.removeChild(nw); }, 6000);
    return b2;
  }
  function hudTwo(f, i, x, el) {
    var q = x.btn[1], b2 = el._b2 || makeTwo(f, i, x, el), j, c, st;
    c = q.on > 0 ? Math.round(100 * q.on / (q.u.dur || q.u.over || 1)) : q.left > 0 ? Math.round(q.charge * 50) * 2 : 0;
    st = q.on > 0 ? 'on' : q.left <= 0 ? 'spent' : q.charge >= 1 ? 'ready' : '';
    if (q.left !== b2._left) { b2._left = q.left; for (j = 0; j < b2._uses.childNodes.length; j++) b2._uses.childNodes[j].className = j < q.left ? 'on' : ''; }
    if (c !== b2._c) { b2._c = c; b2.style.setProperty('--p', String(c)); }
    if (st !== b2._st) { b2._st = st; b2.className = 'hd-b2' + (st ? ' ' + st : ''); el._b2box.className = 'hd-b2box' + (st === 'ready' ? ' ready' : ''); }
  }
  /* a learned skill's button flies from the card that was picked to its place beside the hero's picture */
  function flyTo(f, target, icon) {
    var from = f.flyFrom, r, d; f.flyFrom = null;
    if (!from || !target) return;
    r = target.getBoundingClientRect(); if (!r.width) return;
    d = h('div.hd-fly', null, UI.icon(icon, 22));
    d.style.left = (from[0] - 22) + 'px'; d.style.top = (from[1] - 22) + 'px';
    document.body.appendChild(d); target.style.visibility = 'hidden';
    setTimeout(function () { d.style.transform = 'translate(' + Math.round(r.left + r.width / 2 - from[0]) + 'px,' + Math.round(r.top + r.height / 2 - from[1]) + 'px)'; }, 30);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); target.style.visibility = ''; }, 560);
  }
  /* how far along the wall a hero's hold reaches while it is up: further once One More has been worked into it */
  function guardOn(x) { var g = 0, j; for (j = 0; j < x.btn.length; j++) if (x.btn[j].on > 0 && x.btn[j].u.kind === 'hold') g = Math.max(g, x.btn[j].u.guard || HD.guardWide); return g || HD.guardWide; }
  function setAuto(f, on) {
    if (on && !S.hordeAutoOpen()) { UI.sfx('ui_error'); UI.toast('Auto opens in Horde Defense once you have won a stage here by hand.', true); return; }
    f.auto = on; S.d.horde.auto = on; S.save(); UI.sfx('ui_tap');
    f.autoEl.className = 'btn sm bt-auto ' + (on ? 'gold' : 'dark'); f.b.auto = on ? 'near' : null;
  }
  /* where a spot on the screen is on the road, and which place on the wall is nearest to it */
  function roadAt(f, x, y) {
    var g = f.geo, det = g.ax * g.ny - g.ay * g.nx, d = ((x - g.G[0]) * g.ny - (y - g.G[1]) * g.nx) / det;
    return { d: d, s: (g.ax * (y - g.G[1]) - g.ay * (x - g.G[0])) / det / (g.half * (1 - 0.4 * d)) };
  }
  function placeAt(s) { return W.clamp(Math.round((s - HD.places[0]) / (HD.places[1] - HD.places[0])), 0, HD.places.length - 1); }
  /* the place under a spot: behind the wall it is the nearest tower, otherwise the nearest place on the wall */
  function placeFor(at) {
    if (at.d >= (BACK_D + TOWER_D) / 2) return placeAt(at.s);
    var best = 0, bd = 9; HD.towers.forEach(function (s, k) { var v = Math.abs(at.s - s); if (v < bd) { bd = v; best = k; } });
    return NW + best;
  }
  /* An elite or a boss has fallen: the fight waits while the player picks one card. A card teaches a hero one of their other
     two skills as a second button, or works one of the eight changes into a skill a hero holds. */
  function offerSkill(f) {
    var b = f.b, of = b.offer, m; if (!of || f.offerOpen || f.ended) return;
    f.offerOpen = true; UI.sfx('ui_open');
    var body = h('div.hd-offer', null, h('p.small.dim', { text: 'The fight waits. Pick one card. It lasts for the rest of this fight.' }));
    of.options.forEach(function (o, k) {
      var x = b.heroes[o.i], c = H.cardOf(x, o), learn = c.type === 'learn', btn;
      btn = h('button.hd-offer-opt.' + c.type, { type: 'button', onclick: function () {
          var r = btn.getBoundingClientRect(); f.flyFrom = [r.left + 36, r.top + r.height / 2];
          if (!b.choose(k)) return; UI.sfx('upgrade'); m.close(); } },
        h('img.face', { src: UI.faceUrl(x.id), alt: '', draggable: 'false' }),
        h('span.grow', null,
          h('i.kind', { text: learn ? 'New skill' : 'Skill change' }),
          h('b', { text: learn ? x.name + ' learns' : x.name + ' · ' + c.skill }),
          h('span.sk', null, UI.icon(c.icon, 18), learn ? c.skill : '→ ' + c.change),
          h('span.small', { text: c.text + (c.tower ? ' ' + towerLine({ tower: c.tower }) : '') }),
          learn ? h('span.tiny.dim', { text: 'A second button, ready at once. Wait ' + c.wait + 's, ' + plural(b.uses, 'use', 'uses') + ' in a stage.' }) : null));
      body.appendChild(btn);
    });
    m = UI.modal({ title: 'Choose one', sticky: true, cls: 'hd-offer-modal', body: body, onclose: function () { f.offerOpen = false; } });
  }
  function onRoad(at) { return at.d > -0.34 && at.d < 1.08 && Math.abs(at.s) < 1.25; }
  function spot(f, ev) { var r = f.canvas.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; }
  /* send a hero to a place; if someone stands there, the two change places */
  function sendHero(f, i, place) {
    if (f.ended || f.loading || f.paused) return false;
    if (!f.b.move(i, place)) { if (place >= NW && place !== f.b.heroes[i].place) { UI.sfx('ui_error'); UI.toast(whyNot(f.b.heroes[i].id, place) || 'They cannot go there.', true); } return false; }
    f.moved = true; return true;
  }
  /* A tap on a hero chooses them; the next tap on a place or a lane sends them there. A hero can also be dragged to a place.
     A tap on an enemy turns every weapon on it. */
  function onDown(ev) {
    var f = cur; if (!f || f.ended || f.loading || f.paused || f.drag) return;
    var q = spot(f, ev), x = q[0], y = q[1], b = f.b, U = f.U, at = roadAt(f, x, y), i, foe, p, z, dx, dy, v, best = null, bd = 1e9, hero = -1, hv = 1;
    for (i = 0; i < b.heroes.length; i++) {
      p = heroPos(f, b.heroes[i]); dx = (x - p[0]) / (U * 0.42); dy = (y - (p[1] - U * 0.5)) / (U * 0.68); v = dx * dx + dy * dy;
      if (v < hv) { hv = v; hero = i; }
    }
    for (i = 0; i < b.foes.length; i++) {
      foe = b.foes[i]; if (foe.dead) continue;
      p = P(f, foe.d, foe.s); z = foeH(f, foe);
      dx = (x - p[0]) / z; dy = (y - (p[1] - z * 0.5)) / z; v = (dx * dx + dy * dy) * (foe.boss || foe.K.ward ? 0.5 : 1);
      if (v < bd) { bd = v; best = foe; }
    }
    if (!(best && bd < 0.45)) best = null;
    /* a hero, unless the tap is plainly on a champion or a seer standing in front of them */
    if (hero >= 0 && !(best && (best.boss || best.K.ward) && bd / 0.45 < hv)) {
      f.drag = { i: hero, pid: ev.pointerId, x0: x, y0: y, x: x, y: y, moved: false, was: f.sel };
      try { f.canvas.setPointerCapture(ev.pointerId); } catch (e) {}
      return;
    }
    if (f.sel >= 0 && at.d < 0.09 && onRoad(at)) { sendHero(f, f.sel, placeFor(at)); f.sel = -1; return; }
    if (best) { b.setFocus(b.focus === best.uid ? 0 : best.uid); UI.sfx('ui_tap'); }
    else if (f.sel >= 0) { if (onRoad(at)) sendHero(f, f.sel, placeFor(at)); f.sel = -1; }
    else if (b.focus) b.setFocus(0);
  }
  function onMove(ev) {
    var f = cur, g = f && f.drag; if (!g || g.pid !== ev.pointerId) return;
    var q = spot(f, ev); g.x = q[0]; g.y = q[1];
    if (!g.moved && Math.abs(g.x - g.x0) + Math.abs(g.y - g.y0) > 14) g.moved = true;
  }
  function onUp(ev) {
    var f = cur, g = f && f.drag; if (!g || g.pid !== ev.pointerId) return;
    f.drag = null;
    if (f.ended || f.loading || f.paused) return;
    if (g.moved) { var at = roadAt(f, g.x, g.y); if (onRoad(at)) sendHero(f, g.i, placeFor(at)); f.sel = -1; return; }
    if (g.was === g.i) f.sel = -1;
    else if (g.was >= 0) { sendHero(f, g.was, f.b.heroes[g.i].place); f.sel = -1; }
    else { f.sel = g.i; UI.sfx('ui_tap'); }
  }
  function onCancel(ev) { var f = cur; if (f && f.drag && f.drag.pid === ev.pointerId) f.drag = null; }
  /* what every hero can do in this fight: their ultimate, a skill learned since it began, and the changes made to either */
  function skillBook(f) {
    if (f.ended || f.loading || f.paused) return;
    f.paused = true; UI.sfx('ui_open');
    var b = f.b, body = h('div.hd-help'), m;
    b.heroes.forEach(function (x) {
      body.appendChild(h('div.hd-book-hero', null, h('img.face', { src: UI.faceUrl(x.id), alt: '', draggable: 'false' }), h('div', null, h('b', { text: x.name }), h('span.dim', { text: ' · ' + x.wp.name + ' ' + x.lvl }))));
      x.btn.forEach(function (q, j) {
        var u = q.base, st = (q.on > 0 ? 'going now' : q.left <= 0 ? 'used up for this stage' : q.charge >= 1 ? (j ? 'ready: tap its round button' : 'ready: tap the picture') : Math.round(q.charge * 100) + '% charged') + (q.left > 0 ? ' · ' + plural(q.left, 'use', 'uses') + ' left' : '');
        var box = h('div', null, h('b', { text: (j ? 'Second skill: ' : 'Ultimate: ') + u.name }), h('span.hd-book-st', { text: st }), h('p', { text: u.text + (x.back && u.tower ? ' ' + towerLine(u) : '') }));
        x.got.forEach(function (g) { if (g.type === 'change' && g.j === j) box.appendChild(h('p.hd-book-ch', null, h('b', { text: HD.changes[g.key].name + ': ' }), g.text)); });
        body.appendChild(h('div.hd-help-row', null, h('span.hd-help-ic' + (j ? '.sk' : ''), null, UI.icon(u.icon, 22)), box));
      });
      if (!x.got.length) body.appendChild(h('p.dim.small', { text: 'Nothing new yet in this fight.' }));
    });
    body.appendChild(h('p.dim.small', { style: 'margin-top:10px', text: 'When an elite or a boss falls you pick a card: a hero learns a second skill, or a skill they hold is changed. It lasts for the rest of this fight. A skill fills up by itself: tap the hero\'s picture, or the round button beside it for a second skill, when it says READY. Each skill can be set off ' + b.uses + ' times in a stage. Dots beside an enemy: gold, it is marked and takes more damage; blue, it is weakened and hits the gate softer; grey, its armour is broken; red, it is bleeding.' }));
    m = UI.modal({ title: 'Ultimates and skills', cls: 'hd-helpmodal', onclose: function () { f.paused = false; }, body: body, actions: [UI.btn('Back to the fight', 'gold', function () { m.close(); })] });
  }
  function pause(f) {
    if (f.ended || f.done) return;
    f.paused = true; UI.sfx('ui_open');
    var m = UI.modal({ title: 'Paused', onclose: function () { f.paused = false; }, body: h('div', null, UI.soundPanel(), h('p.small.dim', { style: 'text-align:center;margin:10px 0 0', text: 'Leaving now counts as nothing: no rewards and no penalty.' })), actions: [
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
    var st = D.hordeStage(n), wall = S.hordeWall(), team = wall.filter(function (id) { return !!id; }), all = S.hordeDefs(), defs = {};
    st.heroXp = xpFor(st, team);
    S.hordeManned().forEach(function (k) { defs[k] = all[k]; });
    var f = cur = { n: n, st: st, team: team, defs: defs, dead: false, ended: false, done: false, paused: false, loading: true, speed: W.clamp(S.d.horde.speed || 1, 1, 3), auto: !!S.d.horde.auto && S.hordeAutoOpen(), lastFx: {},
      clock: 0, real: 0, last: 0, acc: 0, w: 0, h: 0, U: 80, by: {}, corpses: [], fx: [], texts: [], list: [], timers: [], sheets: {}, imgs: {}, lastSfx: {}, bosses: 0,
      shakeAt: -9, shakeAmp: 4, endAt: 0, gateHit: -9, flashAt: -9, hudNext: '', sel: -1, drag: null, moved: false, warns: [], struck: [0, 0, 0, 0, 0], hudGate: -1, hudPct: -1, hudLeft: -1, hudSec: -1, hudWard: -1 };
    f.b = H.create({ stage: st, heroes: team.map(function (id) { return H.heroSpec(id, S.stats(id), S.level(id), S.rank(id), wall.indexOf(id), S.hordePick(id) < 0 ? undefined : S.hordePick(id)); }), defs: defs, gate: S.hordeLevel('gate'),
      seed: ((Date.now() & 0xfffffff) ^ Math.floor(Math.random() * 1e9)) >>> 0, auto: f.auto ? 'near' : null,
      towers: S.hordeLevel('towers'), hall: S.hordeLevel('hall'), horn: S.hordeLevel('horn'), rune: S.hordeLevel('rune'), pick: 'ask' });
    f.heroInfo = team.map(function (id) { try { return W.Units.info(id); } catch (e) { return { attackKind: 'melee', accent: '#d7a440', heightScale: 1 }; } });
    f.canvas = h('canvas.hd-canvas');
    f.clockEl = h('span', { text: '0:00' });
    f.gateFill = h('i'); f.wardFill = h('i.ward'); f.gateNum = h('b', { text: '100%' });
    f.gateEl = h('div.hd-meter.gate', { title: 'The gate' }, UI.icon('shield', 18), h('div.track', null, f.gateFill, f.wardFill), f.gateNum);
    f.leftFill = h('i'); f.leftNum = h('b', { text: String(st.total) });
    f.speedEl = h('button.btn.dark.sm.bt-speed', { type: 'button', onclick: function () {
      f.speed = f.speed >= 3 ? 1 : f.speed + 1; S.d.horde.speed = f.speed; S.save(); UI.sfx('ui_tap'); f.speedEl.lastChild.textContent = f.speed + '×'; } }, UI.icon('speed', 18), h('span', { text: f.speed + '×' }));
    f.autoEl = h('button.btn.sm.bt-auto.' + (f.auto ? 'gold' : 'dark') + (S.hordeAutoOpen() ? '' : '.off'), { type: 'button', onclick: function () { setAuto(f, !f.auto); } }, UI.icon(S.hordeAutoOpen() ? 'auto' : 'lock', 18), h('span', { text: 'Auto' }));
    f.topEl = h('div.hd-top', null,
      h('button.btn.dark.iconbtn', { type: 'button', onclick: function () { pause(f); } }, UI.icon('pause', 18)),
      h('div.grow.bt-title', null, h('div.bt-wave', { text: st.name }), h('div.tiny.dim', null, 'Horde Defense · ', f.clockEl)),
      h('div.hd-meters', null, f.gateEl, h('div.hd-meter.foes', { title: 'Enemies left' }, UI.icon('skull', 18), h('div.track', null, f.leftFill), f.leftNum)),
      f.speedEl, f.autoEl);
    f.heroEls = f.b.heroes.map(function (x, i) {
      var sp = x.spec, fill = h('i.fill'), lv = h('span.lv' + (x.lvl >= HD.maxHeroLvl ? '.max' : ''), { text: String(x.lvl) }), uses = h('span.uses'), q;
      for (q = 0; q < f.b.uses; q++) uses.appendChild(h('i'));      /* one dot for each time the ultimate can still be set off */
      var el = h('button.hd-hero', { type: 'button', title: x.name + ', ' + x.wp.name + ' ' + x.lvl + ': ' + sp.name + '. ' + sp.text, onclick: function () { useSpecial(f, i); } },
        h('img.face', { src: UI.faceUrl(x.id), alt: '', draggable: 'false' }), fill, lv, uses, h('span.sp', null, UI.icon(sp.icon, 16)), h('span.key', { text: String(i + 1) }));
      el._fill = fill; el._c = -1; el._st = '-'; el._sel = false; el._uses = uses; el._left = -1; el._b2 = null;
      /* beside the picture: room for the button of a skill learned in this fight, the reason a tap was refused, the tags that
         say what is ready, and the changes made to this hero's skills */
      el._slot = h('div.hd-heroslot', null, el, el._b2box = h('div.hd-b2box'), el._why = h('div.hd-why'),
        h('div.hd-tags', null,
          h('button.hd-ulttag.one', { type: 'button', onclick: function () { useSpecial(f, i); } }, h('i', { text: 'Ultimate ready: tap' }), sp.name),
          h('button.hd-ulttag.two', { type: 'button', onclick: function () { useSpecial(f, i, 1); } }, h('i', { text: 'Skill ready: tap' }), el._tag2 = h('span'))),
        el._sk = h('div.hd-sk'));
      return el;
    });
    f.defEls = f.b.defList.map(function (x) {
      var cd = h('i.cd'), el = h('div.hd-defb', { title: x.def.name + ', level ' + x.lvl }, UI.icon(x.def.icon, 20), h('span', { text: String(x.lvl) }), cd);
      el._cd = cd; el._v = -1; return el;
    });
    f.nextEl = h('div.hd-next'); f.skillNum = h('b', { text: '0' });
    f.heroesEl = h('div.hd-heroes', null, f.heroEls.map(function (el) { return el._slot; }).concat([h('button.hd-skillbtn', { type: 'button', title: 'Ultimates and skills', onclick: function () { skillBook(f); } }, UI.icon('scroll', 20), h('span', { text: 'Skills' }), f.skillNum)]));
    f.bannerEl = h('div.bt-banner');
    f.root = h('div.hd', null, f.canvas, f.topEl, f.heroesEl, f.bannerEl, h('div.hd-bottom', null, h('div.hd-defrow', null, f.defEls), f.nextEl));
    page.appendChild(f.root);
    f.canvas.addEventListener('pointerdown', onDown); f.canvas.addEventListener('pointermove', onMove);
    f.canvas.addEventListener('pointerup', onUp); f.canvas.addEventListener('pointercancel', onCancel);
    f.onKey = function (ev) {
      if (cur !== f || f.ended || f.paused || f.offerOpen) return;      /* a pause screen is open: the keys are for its sliders and buttons. A card is waiting: the fight waits for the pick */
      var k = ev.key, hs = f.b.heroes;
      if (ev.metaKey || ev.ctrlKey || ev.altKey) return;      /* a browser shortcut, not a key for the fight */
      if (k >= '1' && k <= '5') useSpecial(f, +k - 1);
      else if (k.length === 1 && KEY2.indexOf(k.toUpperCase()) >= 0) useSpecial(f, KEY2.indexOf(k.toUpperCase()), 1);
      else if (k === 'Tab') {   /* the next hero along the wall */
        ev.preventDefault();
        var ord = hs.map(function (x) { return x.i; }).sort(function (a, c) { return hs[a].place - hs[c].place; }), at = ord.indexOf(f.sel);
        f.sel = ord[at < 0 ? (ev.shiftKey ? ord.length - 1 : 0) : (at + (ev.shiftKey ? ord.length - 1 : 1)) % ord.length];
      }
      else if (k === 'ArrowLeft' || k === 'ArrowUp' || k === 'ArrowRight' || k === 'ArrowDown') { ev.preventDefault(); var to = f.sel >= 0 ? H.keyPlace(hs[f.sel].place, k === 'ArrowLeft' || k === 'ArrowUp' ? -1 : 1) : -1; if (to >= 0) sendHero(f, f.sel, to); }
      else if (k === 'Escape' && f.sel >= 0) f.sel = -1;
      else if (k === 'a' || k === 'A') setAuto(f, !f.auto);
      else if (k === ' ') { ev.preventDefault(); f.speedEl.click(); }
      else if (k === 'p' || k === 'P' || k === 'Escape') { if (!f.paused) pause(f); }
    };
    window.addEventListener('keydown', f.onKey);
    UI.music('battle');
    banner(f, 'The horde gathers');
    resize(f); renderNext(f);
    f.raf = requestAnimationFrame(frame);
    prepare(f);
  }

  /* ---------- the bars, the hero pictures and the line at the bottom ---------- */
  function renderNext(f) {
    var el = f.nextEl, b = f.b, x = f.sel >= 0 ? b.heroes[f.sel] : null, w = f.loading ? null : b.next();
    el.textContent = '';
    if (x) { el.appendChild(h('div.hd-nextline.move', null, UI.face(x.id, 24), h('span', null, 'Tap a place on the wall, a tower or a lane to send ', h('b', { text: x.name }), ' there.'))); el.appendChild(h('div.hd-hint.small', { text: x.name + ' here: ' + jobAt(x.id, x.place).text })); return; }
    if (w) el.appendChild(h('div.hd-nextline', null, lanePic(H.waveLanes(w)), h('span', null, (w.act + 1) + '/' + HD.acts.n + ' · Next: ', h('b', { text: waveName(w.kind, w.n, w.elite) }), ' · ' + HD.sides[w.side].name + ' · ' + Math.max(0, Math.ceil(w.t - b.t)) + ' s')));
    else if (!f.loading) el.appendChild(h('div.hd-nextline', null, h('span', { text: 'The last wave is on the road.' })));
    if (!f.moved) el.appendChild(h('div.hd-hint.small', { text: 'Move: tap a hero on the wall, then a place. Aim: tap an enemy. Ultimate: tap a picture at the left when it says READY.' }));
  }
  function hud(f) {
    var b = f.b, g = b.gate, gp = Math.max(0, g.hp / g.max), gs = Math.round(gp * 200), pct = H.gatePct(gp), i, j, x, el, c, st, q, wd;
    if (gs !== f.hudGate || pct !== f.hudPct) { f.hudGate = gs; f.hudPct = pct; f.gateFill.style.width = (gs / 2) + '%'; f.gateNum.textContent = pct + '%'; f.gateEl.className = 'hd-meter gate' + (gp < HD.stars[1] ? ' low' : gp < HD.stars[0] ? ' mid' : ''); }
    wd = Math.round(Math.min(1, b.wardLeft()) * 200); if (wd !== f.hudWard) { f.hudWard = wd; f.wardFill.style.width = (wd / 2) + '%'; }      /* a ward on the gate, as a pale strip over the bar */
    var left = b.left(); if (left !== f.hudLeft) { f.hudLeft = left; f.leftFill.style.width = (100 * left / Math.max(1, b.total)) + '%'; f.leftNum.textContent = left; }
    var sec = Math.floor(b.t); if (sec !== f.hudSec) {
      f.hudSec = sec; f.clockEl.textContent = mmss(sec);
      if (sec % 2 === 0) for (i = 0; i < b.heroes.length; i++) {   /* a mender's work, where the player can see it */
        x = b.heroes[i]; c = Math.round(x.mended - (x.mShown || 0));
        if (c >= 1) { x.mShown = x.mended; el = heroPos(f, x); say(f, el[0], el[1] - f.U * 1.25, '+' + W.fmt(c) + ' gate', '#a6e88c', 14); }
      }
    }
    for (i = 0; i < b.heroes.length; i++) {
      x = b.heroes[i]; el = f.heroEls[i];
      q = x.btn[0];
      c = q.on > 0 ? Math.round(100 * q.on / (q.u.dur || q.u.over || 1)) : q.left > 0 ? Math.round(q.charge * 50) * 2 : 0; st = q.on > 0 ? 'on' : q.left <= 0 ? 'spent' : q.charge >= 1 ? 'ready' : '';
      if (q.left !== el._left) { el._left = q.left; for (j = 0; j < el._uses.childNodes.length; j++) el._uses.childNodes[j].className = j < q.left ? 'on' : ''; }
      if (c !== el._c) { el._c = c; el._fill.style.height = c + '%'; }
      if (st === 'ready' && el._st !== 'ready' && !S.d.horde.ultTip && !f.ended && !f.loading && !f.paused) ultTip(f, i);
      if (st !== el._st || (f.sel === i) !== el._sel) { el._st = st; el._sel = f.sel === i; el.className = 'hd-hero' + (st ? ' ' + st : '') + (el._sel ? ' sel' : ''); }
      if (x.btn[1]) hudTwo(f, i, x, el);
    }
    for (i = 0; i < b.defList.length; i++) {
      x = b.defList[i]; el = f.defEls[i];
      c = x.key === 'frost' || x.key === 'ditch' ? 20 : Math.round(20 * W.clamp(1 - x.cd / x.def.every[x.i], 0, 1));
      if (c !== el._v) { el._v = c; el._cd.style.width = (c * 5) + '%'; }
    }
    var nw = f.loading ? null : b.next(), key = f.sel + '|' + (nw ? nw.i + ':' + Math.max(0, Math.ceil(nw.t - b.t)) : 'x') + '|' + (f.loading ? 1 : 0) + (f.moved ? 1 : 0);
    if (key !== f.hudNext) { f.hudNext = key; renderNext(f); }
  }

  /* ---------- drawing ---------- */
  function frame(ts) {
    var f = cur; if (!f || f.dead) return;
    f.raf = requestAnimationFrame(frame);
    var dt = Math.min(0.05, (ts - (f.last || ts)) / 1000); f.last = ts;
    if (document.hidden) return;
    f.real = ts / 1000;
    var b = f.b;
    var covered = false;   /* the "turn your phone" cover is up: the fight waits, the same as a pause */
    try { covered = !!(W.UI.turnCover && W.UI.turnCover()); } catch (e) {}
    if (covered) dt = 0;
    if (!f.paused && !f.loading && !covered) {
      if (!b.over) {
        f.acc += dt * f.speed; var n = 0;
        while (f.acc >= STEP && n < 10 && !b.over) { b.step(STEP); f.acc -= STEP; n++; handle(f); }
        if (b.offer && !f.offerOpen && !f.paused && !f.ended) offerSkill(f);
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
    /* the wall: red when it is struck, blue along the stretch where a hero holds fast */
    var gh = t - f.gateHit, x;
    if (gh >= 0 && gh < 0.2) { a = P(f, 0, -1.16); c = P(f, 0, 1.16); ctx.strokeStyle = 'rgba(255,80,60,' + (0.3 * (1 - gh / 0.2)) + ')'; ctx.lineWidth = U * 0.3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(c[0], c[1]); ctx.stroke(); }
    for (i = 0; i < b.heroes.length; i++) {
      x = b.heroes[i]; if (!lookOn(x, 'hold')) continue;
      a = P(f, 0, Math.max(-1.16, x.s - guardOn(x))); c = P(f, 0, Math.min(1.16, x.s + guardOn(x)));
      ctx.strokeStyle = 'rgba(120,205,255,' + (0.36 + 0.12 * Math.sin(f.real * 8)) + ')'; ctx.lineWidth = U * 0.34; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(c[0], c[1]); ctx.stroke();
    }
    /* where the next wave will come down */
    for (i = f.warns.length - 1; i >= 0; i--) {
      var wv = f.warns[i], left = wv.t - b.t;
      if (left < -1.5) { f.warns.splice(i, 1); continue; }
      var lanes = H.waveLanes(wv);
      ctx.fillStyle = 'rgba(255,96,60,' + (left > 0 ? 0.11 + 0.06 * Math.sin(f.real * 7) : 0.11 * (1 + left / 1.5)) + ')';
      for (j = 0; j < lanes.length; j++) { z = H.laneS(lanes[j]); quad(ctx, f, 0.4, 1.12, z - 0.19, z + 0.19); ctx.fill(); }
    }
    /* the chosen hero: the stretch of road they guard from where they stand, or from the place under the finger */
    var who = f.drag && f.drag.moved ? b.heroes[f.drag.i] : f.sel >= 0 ? b.heroes[f.sel] : null, aim = -1;
    if (f.drag && f.drag.moved) { var at = roadAt(f, f.drag.x, f.drag.y); if (onRoad(at)) aim = placeFor(at); }
    if (who) {
      var home = aim >= 0 ? H.placeS(aim) : who.home, onTw = aim >= 0 ? aim >= NW : who.back, col = f.heroInfo[who.i].accent || '#f4d684';
      if (!(onTw && H.melee(who.weapon))) {   /* no strike box for a hero who does not strike from there */
      quad(ctx, f, onTw ? HD.towerBlind : 0, Math.min(1.1, who.wp.reach * (who.weapon === 'spear' && who.lvl >= 5 ? 1.5 : 1)), onTw ? -1.04 : Math.max(-1.04, home - who.wide), onTw ? 1.04 : Math.min(1.04, home + who.wide));
      ctx.globalAlpha = 0.14 + 0.04 * Math.sin(f.real * 5); ctx.fillStyle = col; ctx.fill();
      ctx.globalAlpha = 0.75; ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.stroke(); ctx.globalAlpha = 1;
      }
      if (who.help === 'mend') {   /* a mender: the whole gate glows green */
        a = P(f, -0.02, -1.1); c = P(f, -0.02, 1.1);   /* on the heroes' side of the wall: in front of it the stakes hide the line */
        ctx.save(); ctx.shadowColor = 'rgba(140,230,130,0.9)'; ctx.shadowBlur = U * 0.22;
        ctx.strokeStyle = 'rgba(140,230,130,' + (0.7 + 0.25 * Math.sin(f.real * 5)) + ')'; ctx.lineWidth = U * 0.14; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(c[0], c[1]); ctx.stroke(); ctx.restore();
      } else if (who.help === 'haste' || who.help === 'might') {   /* the heroes their help reaches */
        for (j = 0; j < b.heroes.length; j++) { z = b.heroes[j]; if (z !== who && Math.abs(z.home - home) <= HD.beside) { a = heroPos(f, z); ell(ctx, a[0], a[1], U * 0.42, U * 0.16); ctx.strokeStyle = 'rgba(255,214,120,0.95)'; ctx.lineWidth = 2.5; ctx.stroke(); } }
      }
      if (who.role === 'defense') {
        a = P(f, 0, Math.max(-1.16, home - HD.guardWide)); c = P(f, 0, Math.min(1.16, home + HD.guardWide));
        ctx.strokeStyle = 'rgba(160,220,255,0.6)'; ctx.lineWidth = U * 0.12; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(c[0], c[1]); ctx.stroke();
      }
      for (i = 0; i < NP; i++) {
        if (i >= NW && i !== who.place && !b.canMove(who.i, i)) continue;
        p = P(f, i >= NW ? TOWER_D : HERO_D, H.placeS(i)); ell(ctx, p[0], p[1], U * 0.3, U * 0.11);
        if (i === aim) { ctx.fillStyle = 'rgba(244,214,132,0.35)'; ctx.fill(); }
        ctx.strokeStyle = i === aim ? '#fff3c4' : 'rgba(244,214,132,' + (0.6 + 0.3 * Math.sin(f.real * 6)) + ')'; ctx.lineWidth = i === aim ? 3 : 2; ctx.stroke();
      }
    }
  }
  /* arrows and a label at the far end of the road for a wave that is about to set out */
  function drawWarns(ctx, f) {
    if (!f.warns.length) return;
    var b = f.b, g = f.geo, ux = -g.ax / g.len, uy = -g.ay / g.len, z = Math.max(7, f.U * 0.1), i, j, k;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (i = 0; i < f.warns.length; i++) {
      var wv = f.warns[i], left = wv.t - b.t, al = left > 0 ? 1 : Math.max(0, 1 + left / 1.5), lanes = H.waveLanes(wv), ms = 0, md = 1;
      for (j = 0; j < lanes.length; j++) {
        var d0 = f.warnD[lanes[j]], ls = H.laneS(lanes[j]); ms += ls / lanes.length; md = Math.min(md, d0);
        for (k = 0; k < 2; k++) {
          var ph = (f.real * 1.5 + k * 0.5 + j * 0.17) % 1, p = P(f, d0 - 0.07 * ph, ls);
          ctx.globalAlpha = al * (ph < 0.2 ? ph / 0.2 : 1 - (ph - 0.2) / 0.8);
          ctx.beginPath(); ctx.moveTo(p[0] - ux * z - uy * z, p[1] - uy * z + ux * z); ctx.lineTo(p[0], p[1]); ctx.lineTo(p[0] - ux * z + uy * z, p[1] - uy * z - ux * z);
          ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineWidth = 5.5; ctx.stroke();
          ctx.strokeStyle = '#ffb38a'; ctx.lineWidth = 3; ctx.stroke();
        }
      }
      var q = P(f, md - 0.13, ms), K = HD.kinds[wv.kind], text = waveName(wv.kind, wv.n, wv.elite) + (left > 0.5 ? ' · ' + Math.ceil(left) + ' s' : '');
      ctx.globalAlpha = al; ctx.font = '700 13px "Alegreya Sans", system-ui, sans-serif';
      var tw = ctx.measureText(text).width / 2 + 5, tx = W.clamp(q[0], tw, Math.max(tw, f.w - tw));
      ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(0,0,0,0.9)'; ctx.strokeText(text, tx, q[1]);
      ctx.fillStyle = K.boss ? '#ff8a70' : '#ffd9c2'; ctx.fillText(text, tx, q[1]);
    }
    ctx.globalAlpha = 1;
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
    if (foe.big || foe.hp < foe.max * 0.85 || foe.uid === b.focus) {
      bw = foe.boss ? Hp * 0.8 : foe.elite ? Hp * 0.6 : Hp * 0.34;
      ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(x - bw / 2 - 1, y - Hp - 7, bw + 2, foe.big ? 6 : 4);
      ctx.fillStyle = foe.elite ? '#f0b040' : foe.boss ? '#e0503c' : foe.ward > 0 ? '#b088f0' : '#cf5a48'; ctx.fillRect(x - bw / 2, y - Hp - 6, bw * Math.max(0, foe.hp / foe.max), foe.big ? 4 : 2);
      if (foe.elite) { ctx.font = '700 11px "Alegreya Sans", system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#f4d684'; ctx.fillText('ELITE', x, y - Hp - 10); }
    }
    if (foe.stun > 0) { ctx.fillStyle = '#ffe27a'; for (var j = 0; j < 3; j++) ctx.fillRect(x + Math.cos(f.real * 7 + j * 2.1) * Hp * 0.14 - 1.5, y - Hp - 12 + Math.sin(f.real * 7 + j * 2.1) * 2, 3, 3); }
    if (foe.fx || foe.bleed) {      /* a dot for each thing a skill has left on it, beside its health bar */
      var mk = 0, mx = x + (foe.boss ? Hp * 0.4 : foe.elite ? Hp * 0.3 : Hp * 0.17) + 6, key;
      for (var q = 0; q < FX_KEYS.length; q++) {
        key = FX_KEYS[q]; if (key === 'bleed' ? !foe.bleed : !fxLive(foe, key, b.t)) continue;
        ctx.beginPath(); ctx.arc(mx + mk * 8, y - Hp - 4, 3, 0, TAU); ctx.fillStyle = FX_SAY[key][1]; ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.lineWidth = 1; ctx.stroke(); mk++;
      }
    }
    if (foe.uid === b.focus) { ctx.fillStyle = '#ff5a46'; ctx.beginPath(); ctx.moveTo(x - 6, y - Hp - 20); ctx.lineTo(x + 6, y - Hp - 20); ctx.lineTo(x, y - Hp - 11); ctx.closePath(); ctx.fill(); }
  }
  function drawHero(ctx, f, x, px, py) {
    var t = f.clock, e = t - x.atkT, pose = 'idle', pt = 0, U = f.U, up = t - (x.upT == null ? -9 : x.upT), face = 1;
    if (f.b.over === 'win') { pose = 'victory'; pt = Math.min(tm('victory').dur, t - f.endAt); }
    else if (x.moving && x.busy <= 0) { pose = 'walk'; pt = ((t * 1.5 + x.i * 0.3) % 1) * tm('walk').dur; face = x.home < x.s ? -1 : 1; }
    else if (e >= 0 && e < x.atkDur) { pose = f.heroInfo[x.i].attackKind === 'magic' ? 'cast' : 'attack'; pt = e / x.atkDur * tm(pose).dur; }
    if (f.sel === x.i || (f.drag && f.drag.moved && f.drag.i === x.i)) { ell(ctx, px, py, U * 0.34, U * 0.125); ctx.fillStyle = 'rgba(244,214,132,0.3)'; ctx.fill(); ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 2.5; ctx.stroke(); }
    if (x.haste > 0 || x.might > 0) { ell(ctx, px, py, U * 0.3, U * 0.11); ctx.strokeStyle = x.might > 0 ? 'rgba(255,170,90,0.8)' : 'rgba(255,230,140,0.8)'; ctx.lineWidth = 1.5; ctx.stroke(); }   /* helped by a Support hero beside them */
    if (lookOn(x)) { ell(ctx, px, py, U * 0.36, U * 0.13); ctx.fillStyle = lookOn(x, 'hold') ? 'rgba(120,205,255,0.5)' : 'rgba(255,150,60,0.5)'; ctx.fill(); }
    if (up >= 0 && up < 0.5) { ell(ctx, px, py, U * (0.2 + up * 1.1), U * (0.07 + up * 0.4)); ctx.strokeStyle = 'rgba(244,214,132,' + (1 - up / 0.5) + ')'; ctx.lineWidth = 3; ctx.stroke(); }
    W.Units.draw(ctx, x.id, { x: px, y: py, h: U * 1.06, facing: face, pose: pose, t: pt, time: f.real + x.i * 1.7 });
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
      var tw = ctx.measureText(x.text).width / 2 + 5, lo = f.colR && x.y - 24 < f.colB + 8 ? f.colR + tw : tw, tx = W.clamp(x.x, lo, Math.max(lo, w - tw));   /* x.y - 24: the top of its rise */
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
    drawGroundFx(ctx, f);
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
    drawFx(ctx, f); drawWarns(ctx, f); weather(ctx, f); drawTexts(ctx, f);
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
      inner.appendChild(h('p.small.dim', { style: 'text-align:center;margin:10px 0', text: 'The gate fell with ' + (res.total - res.kills) + ' of the horde still coming. Look at what did the work, and where the gate was struck, then try other places on the wall, other heroes or defences, or build the stronghold another way: taking it down is free. You keep a share of the Silver and experience.' }));
    }
    function cell(a, b) { return h('div', null, h('div.tiny.dim', { text: a }), h('b', { text: b })); }
    inner.appendChild(h('div.panel.tight.hd-sum', null, cell('Gate left', H.gatePct(res.gate) + '%'), cell('Time', mmss(res.time)), cell('Enemies down', res.kills + ' / ' + res.total), cell('Moves', String(res.moves || 0))));
    var mendTot = 0, ultTot = 0, hitTot = 0;
    res.rows.forEach(function (r) { mendTot += r.mended || 0; ultTot += r.used || 0; }); f.struck.forEach(function (v) { hitTot += v; });
    inner.appendChild(h('div.panel.tight.hd-sum', null, cell('Gate damage taken', W.fmt(Math.round(hitTot))), cell('Gate mended', W.fmt(Math.round(mendTot))), cell('Skills set off', String(ultTot)), cell('Cards picked', String((res.picks || []).length))));
    var struck = 0; f.struck.forEach(function (v) { struck += v; });
    if (struck > 0) {
      var sr = h('div.hd-struckrow');
      f.struck.forEach(function (v, l) { var pc = Math.round(100 * v / struck); sr.appendChild(h('div' + (pc >= 35 ? '.hot' : ''), null, h('b', { text: pc + '%' }), h('div.tiny.dim', { text: LANE_NAMES[l] }))); });
      inner.appendChild(h('div.panel.tight.hd-struck', null, h('div.tiny.caps.gold', { text: 'Where the gate was struck' }), sr));
    }
    function chip(ic, text, cls) { return h('span.hd-chip' + (cls ? '.' + cls : ''), null, UI.icon(ic, 14), text); }
    /* what one hero (or one defence) did besides damage */
    function chips(r) {
      if (!r.hero) return r.kills ? [chip('skull', plural(r.kills, 'kill', 'kills'))] : [];
      var out = [chip('skull', plural(r.kills || 0, 'kill', 'kills')), ];
      (r.btn || []).forEach(function (q) { out.push(chip(q.learned ? 'scroll' : 'crown', q.name + ' ×' + q.used)); });
      if (r.mended >= 1) out.push(chip('heal', 'Mended ' + W.fmt(Math.round(r.mended)) + ', ' + Math.round(100 * r.mended / Math.max(1, res.gateMax)) + '% of the gate', 'good'));
      else if (r.help === 'mend') out.push(chip('heal', 'Mended nothing: the gate was never hurt', 'dim'));
      if (r.warded >= 1) out.push(chip('shield', 'Warded ' + W.fmt(Math.round(r.warded)) + ' damage off the gate', 'good'));
      if (r.held >= 1) out.push(chip('guard', 'Held back ' + W.fmt(Math.round(r.held)) + ' damage at their stretch of the gate', 'good'));
      if (r.help === 'haste') out.push(chip('song', 'Quickened ' + plural(r.beside, 'hero', 'heroes') + ' beside them', r.beside ? 'good' : 'warn'));
      if (r.help === 'might') out.push(chip('rally', 'Emboldened ' + plural(r.beside, 'hero', 'heroes') + ' beside them', r.beside ? 'good' : 'warn'));
      if (r.slows) out.push(chip('freeze', 'Slowed ' + plural(r.slows, 'enemy', 'enemies'), 'good'));
      if (r.idle) out.push(chip('lock', 'Did not strike: a blade or a spear cannot from a tower', 'warn'));
      return out;
    }
    var rows = res.rows, top = 1, tot = 0;
    rows.forEach(function (r) { tot += r.total; if (r.total > top) top = r.total; });
    var tb = h('div.panel.tight.hd-table', null, h('div.tiny.caps.gold', { text: 'What did the work' }));
    rows.forEach(function (r) {
      tb.appendChild(h('div.hd-row', null, r.hero ? UI.face(r.hero, 34) : h('span.hd-defic', null, UI.icon(HD.defs[r.def].icon, 26)),
        h('div.grow', null,
          h('div.row.between', null, h('span.nm', { text: r.name }), h('span.small', null, h('b', { text: W.fmt(Math.round(r.total)) }), h('span.dim', { text: '  ' + Math.round(100 * r.total / Math.max(1, tot)) + '%' }))),
          UI.bar(r.total / top, r.hero ? '' : 'xp'),
          h('div.tiny.dim', { text: r.sub + ' · ' + W.fmt(Math.round(r.dps)) + ' damage a second' + (r.got && r.got.length ? ' · ' + r.got.map(function (g) { return (g.type === 'learn' ? 'learned ' : '') + g.name; }).join(', ') : '') }), h('div.hd-chips', null, chips(r)))));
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
