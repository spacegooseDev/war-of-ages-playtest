/* War of Ages web tester: camp, campaign, getting ready for a fight, the results, recruiting, the profile and settings. */
(function () {
  'use strict';
  var W = window.WOA, D = W.D, S = W.State, C = W.Calc, UI = W.UI, h = UI.h;

  function suggested(stage) { var p = 0; D.starters.forEach(function (id) { p += C.power(C.heroStats(id, stage.lvl, [])); }); return Math.round(p); }
  UI.suggestedPower = suggested;
  function powerLine(stage, team) {
    var mine = S.teamPower(team), want = suggested(stage), cls = mine >= want ? 'good' : mine >= want * 0.85 ? 'gold' : 'bad';
    return h('div.power-line', null,
      h('span', null, UI.icon('sword_crossed', 18), ' Team power ', h('b.' + cls, { text: W.fmt(mine) })),
      h('span.dim', { text: 'Suggested ' + W.fmt(want) }));
  }
  function bossOf(stage) { var t = D.chapters[stage.ch - 1].types; return stage.bigBoss ? t.E : stage.boss ? t.B : null; }

  /* ================= Camp ================= */
  function steps() {
    var d = S.d;
    return [
      ['Win your first fight', d.stats.wins > 0],
      ['Put gear on a hero', d.items.some(function (it) { return it.on; })],
      ['Recruit a fifth hero with War Horns', S.ownedIds().length > 4],
      ['Upgrade a piece of gear to +5', d.items.some(function (it) { return it.lvl >= 5; })],
      ['Finish chapter 1', S.chapterCleared(1, false)],
      ['Beat a stage on Hard', Object.keys(d.stages).some(function (k) { return k.charAt(0) === 'h' && d.stages[k].clears > 0; })]
    ];
  }
  UI.screen('camp', { shade: false, render: function (p) {
    var n = S.nextStage(), stage = D.stage(n.ch, n.st, n.hard), allDone = S.cleared(3, 10, true);
    p.appendChild(h('div.camp-title', null, h('div.logo', { text: 'War of Ages' }), h('div.age', { text: 'Age I  ·  ' + D.ages.viking.name })));
    var boss = bossOf(stage);
    var card = h('div.panel.glass.camp-next', null,
      h('div.row', null,
        boss ? UI.face(boss, 54, 'bossface') : null,
        h('div.grow', null,
          h('div.tiny.caps.gold', { text: allDone ? 'Every stage finished' : S.d.stats.fights ? 'Next battle' : 'Your first battle' }),
          h('h2', { text: stage.name }),
          h('div.small.dim', { text: 'Chapter ' + n.ch + ' · Stage ' + n.st + (n.hard ? ' · Hard' : '') + ' · Level ' + stage.lvl }))),
      powerLine(stage),
      UI.btn(S.d.stats.fights ? 'Continue' : 'To battle', 'gold big wide', function () { UI.go('prefight', n); }, { icon: 'sword_crossed', iconSize: 26 }));
    p.appendChild(card);
    var st = steps(), left = st.filter(function (s) { return !s[1]; }).length;
    if (left) {
      var list = h('div.panel.glass.camp-steps', null, h('div.tiny.caps.gold', { text: 'First steps  ·  ' + (st.length - left) + ' of ' + st.length }));
      st.forEach(function (s) { list.appendChild(h('div.step' + (s[1] ? '.done' : ''), null, UI.icon(s[1] ? 'check' : 'star_empty', 16), h('span', { text: s[0] }))); });
      p.appendChild(list);
    }
    p.appendChild(h('div.camp-note.tiny', { text: 'Test build ' + W.VERSION + '. Every name, number and picture is a stand-in.' }));
  } });

  /* ================= Campaign ================= */
  var view = { ch: 0, hard: false };
  UI.screen('campaign', { render: function (p, prm) {
    if (prm.ch) { view.ch = prm.ch; view.hard = !!prm.hard; prm.ch = 0; }
    if (!view.ch) { var nx = S.nextStage(); view.ch = nx.ch; view.hard = nx.hard; }
    if (view.hard && !S.hardOpen(view.ch)) view.hard = false;
    var ch = view.ch, hard = view.hard, chap = D.chapters[ch - 1], next = S.nextStage();
    var tabs = h('div.tabs');
    D.chapters.forEach(function (c) {
      var open = S.unlocked(c.id, 1, false);
      tabs.appendChild(h('button.tab' + (c.id === ch ? '.on' : '') + (open ? '' : '.locked'), { type: 'button', onclick: function () {
        if (!open) { UI.sfx('ui_error'); UI.toast('Finish chapter ' + (c.id - 1) + ' to open this one.', true); return; }
        UI.sfx('tab'); view.ch = c.id; UI.refresh(); } }, open ? null : UI.icon('lock', 14), ' Chapter ' + c.id));
    });
    tabs.appendChild(h('div.grow'));
    [false, true].forEach(function (hd) {
      var open = !hd || S.hardOpen(ch);
      tabs.appendChild(h('button.tab' + (hd === hard ? '.on' : '') + (open ? '' : '.locked'), { type: 'button', onclick: function () {
        if (!open) { UI.sfx('ui_error'); UI.toast('Finish this chapter on Normal to open Hard.', true); return; }
        UI.sfx('tab'); view.hard = hd; UI.refresh(); } }, open ? null : UI.icon('lock', 14), hd ? ' Hard' : 'Normal'));
    });
    p.appendChild(tabs);
    p.appendChild(h('div.panel.wood.chapter-head', null,
      h('div.row.between', null, h('h2', { text: chap.name }), h('span.chip', null, UI.icon('star', 18), S.chapterStars(ch, hard) + ' / 30')),
      h('p.small.dim', { text: chap.blurb, style: 'margin:6px 0 0' })));
    var list = h('div.stage-list');
    for (var st = 1; st <= 10; st++) (function (st) {
      var stage = D.stage(ch, st, hard), ss = S.stageState(stage.key), open = S.unlocked(ch, st, hard), boss = bossOf(stage);
      var isNext = next.ch === ch && next.st === st && next.hard === hard && !ss.clears;
      list.appendChild(h('div.panel.tight.stage-row' + (open ? '' : '.locked') + (stage.boss ? '.boss' : '') + (isNext ? '.next' : ''), { onclick: function () {
          if (!open) { UI.sfx('ui_error'); UI.toast('Win the stage before this one first.', true); return; }
          UI.sfx('ui_tap'); UI.go('prefight', { ch: ch, st: st, hard: hard }); } },
        boss ? UI.face(boss, 44, 'bossface') : h('div.num', { text: String(st) }),
        h('div.grow', null, h('div.nm', { text: stage.name }),
          h('div.tiny.dim', { text: 'Stage ' + st + ' · Level ' + stage.lvl + (stage.bigBoss ? ' · Chapter boss' : stage.boss ? ' · Boss' : '') })),
        open ? UI.stars(ss.stars, 18) : UI.icon('lock', 22)));
    })(st);
    p.appendChild(list);
  } });

  /* ================= Getting ready ================= */
  UI.screen('prefight', { nav: 'campaign', render: function (p, prm) {
    var stage = D.stage(prm.ch, prm.st, prm.hard), ss = S.stageState(stage.key), team = S.d.team.slice();
    var first = !ss.clears;
    p.appendChild(h('div.row.pre-head', null,
      UI.btn('', 'dark iconbtn', function () { UI.go('campaign', { ch: prm.ch, hard: prm.hard }); }, { icon: 'back', sound: 'ui_back' }),
      h('div.grow', null, h('h2', { text: stage.name }),
        h('div.small.dim', { text: 'Chapter ' + prm.ch + ' · Stage ' + prm.st + (prm.hard ? ' · Hard' : '') + ' · Level ' + stage.lvl })),
      UI.stars(ss.stars, 20)));
    var grid = h('div.grid.two');
    var foes = h('div.panel.pre-foes', null, h('div.tiny.caps.gold', { text: 'The enemy  ·  ' + D.chapters[prm.ch - 1].foe }));
    stage.waves.forEach(function (wave, i) {
      var row = h('div.wave-row', null, h('span.tiny.dim', { text: 'Wave ' + (i + 1) }));
      wave.forEach(function (u) {
        var e = D.enemies[u.id];
        row.appendChild(h('div.foe' + (e.boss ? '.boss' : ''), { title: e.name, onclick: function () { UI.sfx('ui_tap'); UI.toast(e.name + ' · Level ' + u.lvl); } }, UI.face(u.id, 44), e.boss ? UI.icon(e.kind === 'bigboss' ? 'crown' : 'skull', 16) : null));
      });
      foes.appendChild(row);
    });
    grid.appendChild(foes);
    var xp = D.stageHeroXp(prm.ch, prm.st, prm.hard);
    var rew = h('div.panel.pre-rewards', null, h('div.tiny.caps.gold', { text: 'Rewards for winning' }),
      h('div.rew', null, UI.icon('silver', 24), h('b', { text: W.fmt(stage.silver * (first ? 4 : 1)) }), ' Silver', first ? h('span.tag.legendary', { text: 'First win ×4' }) : null),
      h('div.rew', null, UI.icon('upgrade', 24), h('b', { text: W.fmt(xp) }), ' experience for each hero'),
      h('div.rew', null, UI.icon('chest', 24), 'One piece of tier ' + stage.tier + ' gear'),
      first ? h('div.rew', null, UI.icon('horn', 24), h('b', { text: '+' + (stage.boss ? D.horns.firstClearBoss : D.horns.firstClear) }), ' War Horns, first win') : null,
      ss.stars < 3 ? h('div.rew', null, UI.icon('star', 24), h('b', { text: '+' + D.horns.threeStars }), ' War Horn for 3 stars') : null,
      h('div.tiny.dim', { style: 'margin-top:6px', text: '3 stars: no hero falls. 2 stars: one falls.' }));
    grid.appendChild(rew);
    p.appendChild(grid);

    var tp = h('div.panel.pre-team', null, h('div.row.between.wrap', null, h('div.tiny.caps.gold', { text: 'Your team  ·  ' + team.length + ' of 4' }), powerLine(stage, team)));
    var slots = h('div.team-slots');
    for (var i = 0; i < 4; i++) (function (i) {
      var id = team[i];
      if (id) slots.appendChild(UI.heroCard(id, { level: S.level(id), sub: W.fmt(S.power(id)) + ' power', onclick: function () { team.splice(i, 1); S.setTeam(team); UI.refresh(); } }));
      else slots.appendChild(h('div.card.hero-card.emptyslot', null, UI.icon('plus', 28, { dim: 0.5 })));
    })(i);
    tp.appendChild(slots);
    var rest = S.ownedIds().filter(function (id) { return team.indexOf(id) < 0; }).sort(function (a, b) { return S.power(b) - S.power(a); });
    if (rest.length) {
      tp.appendChild(h('div.tiny.dim', { style: 'margin:8px 0 4px', text: 'Tap a hero to move them in or out of the team.' }));
      var bench = h('div.bench');
      rest.forEach(function (id) {
        bench.appendChild(UI.heroCard(id, { level: S.level(id), onclick: function () {
          if (team.length >= 4) { UI.toast('The team is full. Tap a team member to take them out first.', true); return; }
          team.push(id); S.setTeam(team); UI.refresh(); } }));
      });
      tp.appendChild(bench);
    } else tp.appendChild(h('div.tiny.dim', { style: 'margin-top:8px', text: 'Recruit more heroes with War Horns to change the team.' }));
    p.appendChild(tp);
    p.appendChild(h('div.pre-go', null,
      UI.btn('Fight', 'gold big wide', function () { W.Battle.start(stage, team.slice()); }, { icon: 'sword_crossed', iconSize: 26, off: !team.length, why: 'Put at least one hero in the team.', sound: 'wave_start' })));
  } });

  /* ================= After the fight ================= */
  function nextAfter(stage) {
    var n = stage.st < 10 ? { ch: stage.ch, st: stage.st + 1, hard: stage.hard } : stage.ch < D.chapters.length ? { ch: stage.ch + 1, st: 1, hard: stage.hard } : null;
    return n && S.unlocked(n.ch, n.st, n.hard) ? n : null;
  }
  /* o: { stage, result, out, team, host, replay() } */
  UI.results = function (o) {
    var out = o.out, stage = o.stage, win = out.win;
    var box = h('div.results' + (win ? '.win' : '.lose'));
    var inner = h('div.results-inner');
    box.appendChild(inner);
    inner.appendChild(h('div.banner', null, h('div.word', { text: win ? 'Victory' : 'Defeat' }), h('div.small.dim', { text: stage.name + (stage.hard ? ' · Hard' : '') })));
    if (win) {
      var stars = h('div.bigstars');
      for (var i = 0; i < 3; i++) (function (i) {
        var s = h('div.bigstar', null, UI.icon(i < out.stars ? 'star' : 'star_empty', 54));
        s.style.animationDelay = (0.25 + i * 0.3) + 's'; stars.appendChild(s);
        if (i < out.stars) setTimeout(function () { if (box.isConnected) UI.sfx('star', { pitch: 1 + i * 0.12 }); }, 250 + i * 300);
      })(i);
      inner.appendChild(stars);
      if (out.firstClear) inner.appendChild(h('div.center.small.gold', { style: 'text-align:center', text: 'First win!' }));
    } else {
      inner.appendChild(h('p.small.dim', { style: 'text-align:center;margin:10px 0', text: 'Your warband fell back. Train heroes with Silver, upgrade their gear, or bring someone new. You keep a share of the Silver and experience.' }));
    }
    var rew = h('div.panel.tight.res-rewards', null,
      h('div.rew', null, UI.icon('silver', 26), h('b', { text: '+' + W.fmt(out.silver) }), ' Silver'),
      out.horns ? h('div.rew', null, UI.icon('horn', 26), h('b', { text: '+' + out.horns }), ' War Horns') : null,
      out.accountUps ? h('div.rew', null, UI.icon('crown', 26), h('span', null, 'You reached ', h('b', { text: 'level ' + S.d.account.lvl }))) : null);
    inner.appendChild(rew);
    var heroes = h('div.panel.tight.res-heroes');
    o.team.forEach(function (id) {
      var up = out.levelUps.filter(function (u) { return u.id === id; })[0];
      heroes.appendChild(h('div.res-hero', null, UI.face(id, 40),
        h('div.grow', null,
          h('div.row.between', null, h('span.nm', { text: D.heroes[id].name }), h('span.small', null, up ? h('span.tag.legendary', { text: 'Level up!' }) : null, ' Lv ' + S.level(id))),
          UI.bar(S.xpProgress(id), 'xp'),
          h('div.tiny.dim', { text: S.level(id) >= D.maxLevel ? 'Highest level' : '+' + W.fmt(out.heroXp) + ' experience' }))));
    });
    inner.appendChild(heroes);
    if (out.item) {
      var it = out.item;
      inner.appendChild(h('div.panel.tight.res-item', { onclick: out.itemSold ? null : function () { UI.sfx('ui_tap'); UI.itemModal(it.id); } },
        h('div.res-itemcard', null, UI.itemCard(it, { size: 44 })),
        h('div.grow', null, h('div.nm.' + it.rarity + '-text', { text: it.name }),
          h('div.small', { text: UI.statText(it.main, C.itemMainValue(it)) + '  ·  ' + D.rarity[it.rarity].name + ' · Tier ' + it.tier }),
          h('div.tiny.dim', { text: out.itemSold ? 'Your bag is full, so it was sold for ' + W.fmt(out.itemSold) + ' Silver.' : 'Tap to look at it. Put it on a hero from the Heroes screen.' }))));
    }
    var notes = [];
    if (out.unlockedChapter) notes.push('Chapter ' + out.unlockedChapter + ' is open: ' + D.chapters[out.unlockedChapter - 1].name);
    if (out.unlockedHard) notes.push('Hard mode is open for chapter ' + stage.ch + '.');
    out.borders.forEach(function (b) { notes.push('New profile border: ' + D.borders.filter(function (x) { return x.id === b; })[0].name); });
    if (win && UI.canRecruit()) notes.push('You have enough War Horns to recruit a hero.');
    notes.forEach(function (t) { inner.appendChild(h('div.res-note', null, UI.icon('flag', 18), h('span', { text: t }))); });

    var nx = win ? nextAfter(stage) : null, acts = h('div.res-actions');
    function leave(fn) { return function () { W.Battle.stop(); fn(); }; }
    if (nx) acts.appendChild(UI.btn('Next stage', 'gold big', leave(function () { UI.go('prefight', nx); }), { icon: 'play' }));
    acts.appendChild(UI.btn(win ? 'Again' : 'Try again', win && nx ? 'dark' : 'gold big', function () { o.replay(); }, { icon: 'auto' }));
    if (!win) acts.appendChild(UI.btn('Heroes', 'dark', leave(function () { UI.go('heroes'); }), { icon: 'heroes' }));
    acts.appendChild(UI.btn('Camp', 'dark', leave(function () { UI.go('camp'); }), { icon: 'home' }));
    inner.appendChild(acts);
    o.host.appendChild(box);
    return box;
  };

  /* ================= Recruit ================= */
  function recruitNow(id) {
    var d = D.heroes[id], info = S.recruitInfo(id);
    if (!info.ok) { UI.sfx('ui_error'); UI.toast(info.why, true); return; }
    UI.confirm('Recruit ' + d.name + '?', d.name + ' the ' + d.title + ' joins at level ' + Math.max(1, Math.floor(S.bestLevel() / 2)) + '. This uses ' + info.cost + ' War Horns.', 'Sound the horns', function () {
      if (!S.recruit(id)) return;
      UI.sfx('recruit_horn');
      var m = UI.modal({ cls: 'reveal.' + d.rarity, sticky: true, body: [
        h('div.reveal-art', null, UI.figure(id, 220, 250)),
        h('div.tiny.caps.gold', { style: 'text-align:center', text: 'A hero answers the horn' }),
        h('h1', { style: 'text-align:center', text: d.name }),
        h('div.row.center', { style: 'margin:6px 0' }, UI.rarityTag(d.rarity), UI.tag(d.title), UI.tag(UI.roleName(d.role))),
        h('p.small.dim', { style: 'text-align:center', text: d.lore }) ],
        actions: [UI.btn('See hero', 'dark', function () { m.close(); UI.go('hero', { id: id }); }), UI.btn('Done', 'gold', function () { m.close(); UI.refresh(); })] });
      UI.refresh();
    });
  }
  UI.recruitNow = recruitNow;
  UI.screen('recruit', { render: function (p) {
    p.appendChild(h('div.panel.wood.recruit-head', null, UI.icon('horn', 48),
      h('div.grow', null, h('h2', null, h('span.gold', { text: String(S.d.horns) }), ' War Horns'),
        h('div.small.dim', { text: 'Sound the horns and the hero you choose answers. No dice and no luck: you pick who joins.' }))));
    var tabs = h('div.tabs', null,
      h('button.tab.on', { type: 'button' }, 'Age I · Vikings'),
      h('button.tab.locked', { type: 'button', onclick: function () { UI.sfx('ui_error'); UI.toast(D.ages.second.blurb); } }, UI.icon('lock', 14), ' ' + D.ages.second.name));
    p.appendChild(tabs);
    var ids = D.heroOrder.filter(function (id) { return D.heroes[id].recruit; });
    ids.sort(function (a, b) { return (S.owned(a) - S.owned(b)) || (D.heroes[a].recruit.cost - D.heroes[b].recruit.cost); });
    var list = h('div.grid.two');
    ids.forEach(function (id) {
      var d = D.heroes[id], info = S.recruitInfo(id), own = S.owned(id);
      var act = own ? h('div.tag', null, UI.icon('check', 14), ' With you')
        : UI.btn(info.locked ? 'Locked' : 'Recruit', info.ok ? 'gold sm' : 'dark sm', function () { recruitNow(id); }, { cost: { icon: 'horn', n: d.recruit.cost }, off: !info.ok, why: info.why, icon: info.locked ? 'lock' : null, iconSize: 16 });
      list.appendChild(h('div.panel.tight.recruit-row.' + d.rarity + (own ? '.owned' : ''), null,
        h('div.rr-pic', null, UI.heroCard(id, { locked: info.locked && !own, onclick: function () { UI.heroInfo(id); } })),
        h('div.grow.rr-info', null,
          h('div.nm', { text: d.name }), h('div.row.wrap', { style: 'gap:4px;margin:3px 0' }, UI.rarityTag(d.rarity), UI.tag(d.title), UI.tag(UI.roleName(d.role))),
          h('div.tiny.dim', { text: d.passive.name + ': ' + d.passive.desc }),
          !own && info.locked ? h('div.tiny.bad', { text: info.why }) : null,
          h('div.rr-act', null, act))));
    });
    p.appendChild(list);
    p.appendChild(h('div.panel.tight', { style: 'margin-top:10px' }, h('div.tiny.caps.gold', { text: 'How to earn War Horns' }),
      h('div.small.dim', { text: 'First win on a stage: ' + D.horns.firstClear + '. First win over a boss: ' + D.horns.firstClearBoss + '. Three stars on a stage: ' + D.horns.threeStars + '. Each new profile level: ' + D.horns.accountLevel + '.' }),
      h('div.tiny.dim', { style: 'margin-top:4px', text: 'Torvald, Ketil, Ylva and Eira joined you at the start.' })));
  } });

  /* ================= Profile ================= */
  function nameBox(title, note, yes, cb) {
    var input = h('input.field', { type: 'text', maxlength: '14', value: S.d.isNew ? '' : S.d.profile.name, placeholder: 'Your name', autocomplete: 'off', autocapitalize: 'words', spellcheck: 'false' });
    function go() {
      var v = input.value;
      if (!v.trim() && S.d.isNew) { m.close(); cb(); return; }
      if (!S.setName(v)) { UI.sfx('ui_error'); UI.toast('Use 2 to 14 letters or numbers.', true); return; }
      m.close(); cb();
    }
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
    var m = UI.modal({ title: title, sticky: !!S.d.isNew, body: [h('p.small.dim', { style: 'text-align:center', text: note }), input], actions: [UI.btn(yes, 'gold', go)] });
    setTimeout(function () { try { input.focus(); } catch (e) {} }, 60);
    return m;
  }
  UI.welcome = function (done) {
    nameBox('Welcome to War of Ages', 'The Ages are waking, and the Vikings are the first. What should your warband call you?', 'Begin', function () { S.d.isNew = false; S.save(); UI.refresh(); if (done) done(); });
  };
  function codeBox() {
    var code = S.exportCode(), ta = h('textarea.field', { readonly: true }); ta.value = code;
    var m = UI.modal({ title: 'Your save code', body: [h('p.small.dim', { style: 'text-align:center', text: 'This code holds your whole game. Copy it, send it to yourself, and load it on another phone or computer.' }), ta],
      actions: [UI.btn('Copy', 'gold', function () {
        function ok() { UI.toast('Copied.'); }
        function old() { try { ta.focus(); ta.select(); ta.setSelectionRange(0, code.length); document.execCommand('copy'); ok(); } catch (e) { UI.toast('Press and hold the code to copy it.', true); } }
        try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(code).then(ok, old); else old(); } catch (e) { old(); }
      }, { icon: 'copy' }), UI.btn('Close', 'dark', function () { m.close(); })] });
  }
  function loadBox() {
    var ta = h('textarea.field', { placeholder: 'Paste a save code here', autocomplete: 'off', spellcheck: 'false' });
    var m = UI.modal({ title: 'Load a save code', body: [h('p.small.dim', { style: 'text-align:center', text: 'This replaces the game on this device with the one in the code.' }), ta],
      actions: [UI.btn('Cancel', 'dark', function () { m.close(); }, { sound: 'ui_back' }), UI.btn('Load', 'gold', function () {
        if (!ta.value.trim()) { UI.toast('Paste the code first.', true); return; }
        var keep = JSON.stringify(S.d), r = S.importCode(ta.value);
        if (!r.ok) { UI.sfx('ui_error'); UI.toast(r.why, true); try { S.d = JSON.parse(keep); } catch (e) {} return; }
        m.close(); UI.applySound(); UI.sfx('level_up'); UI.toast('Game loaded. Welcome back, ' + S.d.profile.name + '.'); UI.go('camp');
      }, { icon: 'paste' })] });
  }
  UI.screen('profile', { nav: 'camp', render: function (p) {
    var d = S.d, need = D.accountXpFor(d.account.lvl);
    p.appendChild(h('div.panel.wood.profile-head', null, UI.avatar(104),
      h('div.grow', null, h('h1', { text: d.profile.name }),
        h('div.small', null, h('span.gold', { text: 'Level ' + d.account.lvl }), h('span.dim', { text: '  ·  ' + W.fmt(d.account.xp) + ' / ' + W.fmt(need) })),
        UI.bar(S.accountProgress(), 'xp'),
        h('div', { style: 'margin-top:8px' }, UI.btn('Change name', 'dark sm', function () { nameBox('Change your name', 'Shown at the top of the screen. 2 to 14 letters or numbers.', 'Save', function () { UI.refresh(); }); })))));
    var stats = [['Fights', d.stats.fights], ['Wins', d.stats.wins], ['Stars', S.totalStars() + ' / 180'], ['Heroes', S.ownedIds().length + ' / ' + D.heroOrder.length], ['Gear found', d.stats.gear]];
    p.appendChild(h('div.profile-stats', null, stats.map(function (s) { return h('div.panel.tight.pstat', null, h('b', { text: String(s[1]) }), h('span.tiny.dim', { text: s[0] })); })));
    p.appendChild(UI.titleBar('Picture'));
    p.appendChild(h('div.pick-grid', null, S.ownedIds().map(function (id) {
      return h('div.pick' + (d.profile.avatar === id ? '.sel' : ''), { onclick: function () { S.setAvatar(id); UI.sfx('equip'); UI.refresh(); } }, UI.face(id, 60), h('span.tiny', { text: D.heroes[id].name }));
    })));
    p.appendChild(UI.titleBar('Border'));
    p.appendChild(h('div.pick-grid.borders', null, D.borders.map(function (b) {
      var open = S.borderUnlocked(b.id);
      return h('div.pick' + (d.profile.border === b.id ? '.sel' : '') + (open ? '' : '.locked'), { onclick: function () {
          if (!open) { UI.sfx('ui_error'); UI.toast(b.name + ' border: ' + b.how, true); return; }
          S.setBorder(b.id); UI.sfx('equip'); UI.refresh(); } },
        UI.avatar(72, null, b.id), h('span.small', { text: b.name }), h('span.tiny.dim', { text: open ? 'Unlocked' : b.how }), open ? null : h('div.lockmark', null, UI.icon('lock', 20)));
    })));
    p.appendChild(UI.titleBar('Move to another device'));
    p.appendChild(h('div.panel', null,
      h('p.small.dim', { text: 'Your name, picture, border and progress are saved on this device. A save code carries all of it to another phone or computer.' }),
      h('div.row.wrap', null, UI.btn('Get my save code', 'gold', codeBox, { icon: 'copy' }), UI.btn('Load a save code', 'dark', loadBox, { icon: 'paste' }))));
  } });

  /* ================= Settings ================= */
  function slider(label, key) {
    var s = S.d.settings, input = h('input.range', { type: 'range', min: '0', max: '100', step: '5', value: String(Math.round(s[key] * 100)) });
    var out = h('span.small.dim', { text: Math.round(s[key] * 100) + '%' });
    input.addEventListener('input', function () { s[key] = (+input.value) / 100; out.textContent = input.value + '%'; UI.applySound(); });
    input.addEventListener('change', function () { S.save(); if (key === 'sfx') UI.sfx('coin'); });
    return h('div.set-row', null, h('span', { text: label }), input, out);
  }
  UI.screen('settings', { nav: 'camp', render: function (p) {
    var s = S.d.settings;
    p.appendChild(UI.titleBar('Settings'));
    p.appendChild(h('div.panel', null, slider('Sound effects', 'sfx'), slider('Music', 'music'),
      h('div.set-row', null, h('span', { text: 'All sound' }), UI.btn(s.muted ? 'Off' : 'On', s.muted ? 'dark sm' : 'gold sm', function () { s.muted = !s.muted; S.save(); UI.applySound(); UI.refresh(); }, { icon: s.muted ? 'sound_off' : 'sound_on' }))));
    p.appendChild(UI.titleBar('Testing tools'));
    p.appendChild(h('div.panel', null,
      h('p.small.dim', { text: 'For play-testers. These skip the grind so you can try everything.' }),
      h('div.row.wrap', null,
        UI.btn('+20,000 Silver', 'dark sm', function () { S.cheat('silver'); UI.sfx('coin'); UI.refresh(); }, { icon: 'silver' }),
        UI.btn('+50 War Horns', 'dark sm', function () { S.cheat('horns'); UI.sfx('coin'); UI.refresh(); }, { icon: 'horn' }),
        UI.btn('8 random gear', 'dark sm', function () { S.cheat('gear'); UI.sfx('chest'); UI.refresh(); }, { icon: 'chest' }),
        UI.btn(s.unlockAll ? 'All stages open: on' : 'Open every stage', s.unlockAll ? 'gold sm' : 'dark sm', function () { S.cheat('unlock'); UI.refresh(); }, { icon: 'lock' }))));
    p.appendChild(UI.titleBar('Your game'));
    p.appendChild(h('div.panel', null,
      h('div.row.wrap', null,
        UI.btn('Profile and save code', 'dark sm', function () { UI.go('profile'); }, { icon: 'profile' }),
        UI.btn('Start over', 'red sm', function () { UI.confirm('Start over?', 'This wipes the game on this device: heroes, gear and progress. It cannot be undone.', 'Wipe it', function () { S.reset(); UI.applySound(); UI.go('camp'); UI.welcome(); }, true); }, { icon: 'trash' })),
      h('p.tiny.dim', { style: 'margin:10px 0 0', text: 'War of Ages, test build ' + W.VERSION + '. A working title. Every name, number, picture and sound is a stand-in to be changed by play-testing.' })));
  } });
})();
