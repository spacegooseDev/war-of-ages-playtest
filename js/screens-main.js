/* War of Ages web tester: camp, campaign, getting ready for a fight, the results, the profile and settings.
   Summoning and the testing tools are in screens-summon.js. */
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
  /* "  ·  levels 5 to 7": the team's own levels, to set beside the enemies' level. */
  function levelsOf(team) {
    if (!team || !team.length) return '';
    var ls = team.map(function (id) { return S.level(id); }), lo = Math.min.apply(null, ls), hi = Math.max.apply(null, ls);
    return '  ·  ' + (lo === hi ? 'level ' + lo : 'levels ' + lo + ' to ' + hi);
  }
  /* One line for each summoning material in a reward: "+2 Base material". */
  function matRows(pack, size, note) {
    return D.matOrder.filter(function (k) { return pack && pack[k]; }).map(function (k) {
      return h('div.rew', null, UI.icon(D.mats[k].icon, size), h('b', { text: '+' + pack[k] }), ' ' + D.mats[k].name + (note || ''));
    });
  }
  UI.matRows = matRows;
  function bossOf(stage) { var t = D.chapters[stage.ch - 1].types; return stage.bigBoss ? t.E : stage.boss ? t.B : null; }

  /* ================= Camp ================= */
  function steps() {
    var d = S.d;
    return [
      ['Win your first fight', d.stats.wins > 0],
      ['Put gear on a hero', d.items.some(function (it) { return it.on; })],
      ['Summon a hero', d.summon.count > 0],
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
          h('div.small.dim', { text: 'Chapter ' + n.ch + ' · Stage ' + n.st + (n.hard ? ' · Hard' : '') + ' · Enemies level ' + stage.lvl }))),
      powerLine(stage),
      UI.btn(S.d.stats.fights ? 'Continue' : 'To battle', 'gold big wide', function () { UI.go('prefight', n); }, { icon: 'sword_crossed', iconSize: 26 }));
    p.appendChild(card);
    var hn = S.hordeNextStage(), hfree = S.hordeFree(), hopen = S.hordeUnlocked(), hu = D.horde.unlock;
    p.appendChild(h('div.panel.glass.camp-next.camp-horde' + (hopen ? '' : '.shut'), null,
      h('div.row', null, h('div.hd-entry-ic', null, UI.icon(hopen ? 'shield' : 'lock', 30)),
        h('div.grow', null,
          h('div.tiny.caps.gold', { text: hopen ? 'Second battle mode' : 'Second battle mode · not open yet' }),
          h('h2', { text: 'Horde Defense' }),
          h('div.small.dim', { text: hopen ? 'Stage ' + hn + ' · ' + D.hordeStage(hn).name + ' · Enemies level ' + D.hordeStage(hn).lvl + (hfree > 0 ? ' · ' + hfree + (hfree === 1 ? ' star' : ' stars') + ' to spend' : '')
            : 'Opens when you beat Campaign stage ' + hu.ch + '-' + hu.st + '. The harder mode: it tests your levels, gear and champions.' }))),
      UI.btn(hopen ? 'Hold the gate' : 'See what opens it', 'dark big wide', function () { UI.go('horde', { tab: 'stages' }); }, { icon: hopen ? 'shield' : 'lock', iconSize: 24 })));
    var st = steps(), left = st.filter(function (s) { return !s[1]; }).length;
    if (left) {
      var list = h('div.panel.glass.camp-steps', null, h('div.tiny.caps.gold', { text: 'First steps  ·  ' + (st.length - left) + ' of ' + st.length }));
      st.forEach(function (s) { list.appendChild(h('div.step' + (s[1] ? '.done' : ''), null, UI.icon(s[1] ? 'check' : 'star_empty', 16), h('span', { text: s[0] }))); });
      p.appendChild(list);
    }
    p.appendChild(h('div.camp-tools', null, UI.btn('Guides', 'dark sm', function () { UI.go('guides', { back: { name: 'camp', label: 'Camp' } }); }, { icon: 'scroll' }), UI.btn('Testing tools', 'dark sm', function () { UI.go('testing'); }, { icon: 'cog' })));
    p.appendChild(h('div.camp-note.tiny', null, 'Test build ' + W.VERSION + '. Every name, number and picture is a stand-in. ',
      h('button.linkbtn', { type: 'button', onclick: function () { UI.sfx('ui_open'); UI.patchNotes(); } }, 'What is new')));
    /* the first time a build is opened, its patch notes come up once; a new player is not shown them */
    var showNotes = false, late = S.takeJoinNote();
    if (S.d.settings.notesSeen !== W.VERSION) { showNotes = !S.d.isNew; S.d.settings.notesSeen = W.VERSION; S.save(); }
    /* heroes who joined for stages won before they existed are announced first, then the patch notes */
    if (late.length) setTimeout(function () { UI.unlocked(UI.joinCards(late, true), showNotes ? UI.patchNotes : null); }, 350);
    else if (showNotes) setTimeout(UI.patchNotes, 350);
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
    var hopen = S.hordeUnlocked();
    p.appendChild(h('div.panel.tight.stage-row.hd-entry' + (hopen ? '' : '.shut'), { style: 'margin-bottom:10px', onclick: function () { UI.sfx('ui_tap'); UI.go('horde', { tab: 'stages' }); } },
      h('div.hd-entry-ic', null, UI.icon(hopen ? 'shield' : 'lock', 28)),
      h('div.grow', null, h('div.nm', { text: 'Horde Defense' }), h('div.tiny.dim', { text: hopen ? 'The harder fight for the same heroes: hold the gate, and choose who stands where.'
        : 'Opens when you beat stage ' + D.horde.unlock.ch + '-' + D.horde.unlock.st + '. The harder fight for the same heroes.' })),
      hopen ? h('span.chip', null, UI.icon('star', 18), S.hordeStars() + ' / ' + D.horde.stages.length * 3) : UI.icon('lock', 22)));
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
          h('div.tiny.dim', { text: 'Stage ' + st + ' · Enemies level ' + stage.lvl + (stage.bigBoss ? ' · Chapter boss' : stage.boss ? ' · Boss' : '') })),
        open ? UI.stars(ss.stars, 18) : UI.icon('lock', 22)));
    })(st);
    p.appendChild(list);
  } });

  /* ================= Getting ready ================= */
  UI.screen('prefight', { nav: 'campaign', render: function (p, prm) {
    var stage = D.stage(prm.ch, prm.st, prm.hard), ss = S.stageState(stage.key), team = S.d.team.slice();
    var first = S.firstWin(stage);   /* the same reading the payout uses, so the first-win marks match what is paid */
    p.appendChild(h('div.row.pre-head', null,
      UI.btn('', 'dark iconbtn', function () { UI.go('campaign', { ch: prm.ch, hard: prm.hard }); }, { icon: 'back', sound: 'ui_back' }),
      h('div.grow', null, h('h2', { text: stage.name }),
        h('div.small.dim', { text: 'Chapter ' + prm.ch + ' · Stage ' + prm.st + (prm.hard ? ' · Hard' : '') + ' · Enemies level ' + stage.lvl })),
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
      h('div.rew', null, UI.icon('silver', 24), h('b', { text: W.fmt(S.fightSilver(stage, true, team)) }), ' Silver', first ? h('span.tag.legendary', { text: 'First win ×4' }) : null),
      h('div.rew', null, UI.icon('upgrade', 24), h('b', { text: W.fmt(xp) }), ' experience for each hero'),
      h('div.rew', null, UI.icon('chest', 24), 'One piece of tier ' + stage.tier + ' gear'),
      first ? matRows(stage.boss ? D.rewards.firstClearBoss : D.rewards.firstClear, 24, ', first win') : null,
      first && stage.bigBoss ? matRows(D.rewards.chapterBoss, 24, ', first win over the chapter boss') : null,
      ss.stars < 3 ? matRows(D.rewards.threeStars, 24, ' for 3 stars') : null,
      h('div.tiny.dim', { style: 'margin-top:6px', text: '3 stars: no hero falls. 2 stars: one falls.' }));
    grid.appendChild(rew);
    p.appendChild(grid);

    var tp = h('div.panel.pre-team', null, h('div.row.between.wrap', null, h('div.tiny.caps.gold', { text: 'Your team  ·  ' + team.length + ' of 4' + levelsOf(team) }), powerLine(stage, team)));
    /* press and hold, or right click: the hero's own page, and its back button comes back here */
    function page(id) { UI.go('hero', { id: id, back: { name: 'prefight', params: prm, label: 'Team' } }); }
    var slots = h('div.team-slots');
    for (var i = 0; i < 4; i++) (function (i) {
      var id = team[i];
      if (id) slots.appendChild(UI.heroCard(id, { level: S.level(id), sub: W.fmt(S.power(id)) + ' power', onhold: page, onclick: function () { team.splice(i, 1); S.setTeam(team); UI.refresh(); } }));
      else slots.appendChild(h('div.card.hero-card.emptyslot', null, UI.icon('plus', 28, { dim: 0.5 })));
    })(i);
    tp.appendChild(slots);
    var rest = S.ownedIds().filter(function (id) { return team.indexOf(id) < 0; }).sort(function (a, b) { return S.power(b) - S.power(a); });
    if (rest.length) {
      tp.appendChild(h('div.tiny.dim', { style: 'margin:8px 0 4px', text: 'Tap a hero to move them in or out of the team. Press and hold a hero (or right click) to open their page: train, gear, rank up.' }));
      tp.appendChild(h('div', { style: 'margin-bottom:6px' }, UI.btn('Team guide', 'dark sm', function () { UI.go('guides', { tab: 'team', back: { name: 'prefight', params: prm, label: 'Team' } }); }, { icon: 'scroll' })));
      var bench = h('div.bench');
      rest.forEach(function (id) {
        bench.appendChild(UI.heroCard(id, { level: S.level(id), onhold: page, onclick: function () {
          if (team.length >= 4) { UI.toast('The team is full. Tap a team member to take them out first.', true); return; }
          team.push(id); S.setTeam(team); UI.refresh(); } }));
      });
      tp.appendChild(bench);
    } else tp.appendChild(h('div.tiny.dim', { style: 'margin-top:8px', text: 'Summon more heroes to change the team. Press and hold a hero (or right click) to open their page.' }));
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
  /* The numbers after a fight: what each hero dealt, took, blocked and healed. The best in each column is gold. */
  var NUMS = [['dealt', 'atk', 'Damage'], ['taken', 'hp', 'Taken'], ['blocked', 'def', 'Blocked'], ['healed', 'heal', 'Healed']];
  function fightNumbers(result) {
    var rows = result.stats, top = {};
    NUMS.forEach(function (c) { top[c[0]] = Math.max.apply(null, rows.map(function (r) { return r[c[0]]; })); });
    var box = h('div.panel.tight.res-nums', null,
      h('div.row.between', null, h('div.tiny.caps.gold', { text: 'How the fight went' }), h('span.tiny.dim', { text: result.turns + (result.turns === 1 ? ' turn' : ' turns') })),
      h('div.rn-row.rn-head', null, h('span.rn-name'), NUMS.map(function (c) { return h('span.rn-col', null, UI.icon(c[1], 16), h('span', { text: c[2] })); })));
    rows.forEach(function (r) {
      var more = [];
      if (!r.alive) more.push(h('span.rn-fell', { text: 'Fell' }));
      if (r.kills) more.push(h('span', null, h('b', { text: String(r.kills) }), r.kills === 1 ? ' kill' : ' kills'));
      if (r.best) more.push(h('span', null, 'Biggest hit ', h('b', { text: W.fmt(r.best) }), r.bestBy ? ' (' + r.bestBy + ')' : ''));
      if (r.skills) more.push(h('span', null, h('b', { text: String(r.skills) }), r.skills === 1 ? ' skill used' : ' skills used'));
      if (r.fx) more.push(h('span', null, h('b', { text: String(r.fx) }), r.fx === 1 ? ' effect landed' : ' effects landed'));
      box.appendChild(h('div.rn-block' + (r.alive ? '' : '.fell'), null,
        h('div.rn-row', null,
          h('span.rn-name', null, UI.face(r.id, 26), h('span.nm', { text: D.heroes[r.id].name })),
          NUMS.map(function (c) { var v = r[c[0]]; return h('span.rn-col' + (v > 0 && v === top[c[0]] ? '.gold' : ''), { text: W.fmt(v) }); })),
        more.length ? h('div.rn-more', null, more) : null));
    });
    var says = W.Learn ? W.Learn.insights(result) : [];
    if (says.length) box.appendChild(h('ul.rn-says', null, says.map(function (t) { return h('li', { text: t }); })));
    box.appendChild(h('div.tiny.dim', { style: 'margin-top:5px', text: 'Damage: health taken off the enemy. Taken: health this hero lost. Blocked: damage stopped by Defense and shields. Healed: health given back, and damage soaked by shields this hero gave. Skills used leaves out the basic strike. Effects landed: harms this hero put on an enemy, such as Bleeding or a stun.' }));
    return box;
  }
  UI.results = function (o) {
    var out = o.out, stage = o.stage, win = out.win;
    var box = h('div.results.split' + (win ? '.win' : '.lose'));
    var inner = h('div.results-inner');
    box.appendChild(h('div.results-scroll', null, inner));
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
      inner.appendChild(h('p.small.dim', { style: 'text-align:center;margin:10px 0', text: 'Your warband fell back. You keep a share of the Silver and experience.' }));
    }
    var tips = W.Learn && o.result ? W.Learn.advice(stage, o.result, o.team, { auto: o.auto }) : [];
    function away(fn) { return function () { W.Battle.stop(); fn(); }; }
    if (!win && tips.length) inner.appendChild(W.Learn.tipsPanel('What to try', out.lossRun >= 2 ? out.lossRun + ' losses in a row on this stage. It wants more than the team has right now.' : '', tips, 3, away, function () { o.replay(); }));
    var rew = h('div.panel.tight.res-rewards', null,
      h('div.rew', null, UI.icon('silver', 26), h('b', { text: '+' + W.fmt(out.silver) }), ' Silver'),
      matRows(out.mats, 26),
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
    if (o.result && o.result.stats && o.result.stats.length) inner.appendChild(fightNumbers(o.result));
    if (win && out.stars < 3 && tips.length) inner.appendChild(W.Learn.tipsPanel('For 3 stars', 'A hero fell. Three stars needs all of them standing at the end.', tips, 2, away, function () { o.replay(); }));
    if (out.item) {
      var it = out.item, fate = S.dropFate(out);   /* sold on the spot as junk, held because the bag was full, or in the bag */
      inner.appendChild(h('div.panel.tight.res-item' + (fate === 'sold' ? '.sold' : ''), fate === 'sold' ? null : { onclick: function () { UI.sfx('ui_tap'); UI.itemModal(it.id); } },
        h('div.res-itemcard', null, UI.itemCard(it, { size: 44 })),
        h('div.grow', null, h('div.nm.' + it.rarity + '-text', { text: it.name }),
          h('div.small', { text: UI.statText(it.main, C.itemMainValue(it)) + '  ·  ' + D.rarity[it.rarity].name + ' · Tier ' + it.tier }),
          h('div.tiny' + (fate === 'held' ? '.gold' : '.dim'), { text: fate === 'sold' ? 'Sold as junk by your rules.' : fate === 'held' ? (S.bagRoom() > 0 ? 'Your bag was full when this piece dropped, so it is held for you. There is room now: keep it or sell it on the Gear screen.'
            : 'Your bag is full, so this piece is held for you. Keep it or sell it on the Gear screen.') : 'Tap to look at it. Put it on a hero from the Heroes screen.' }))));
    }
    var notes = [];
    if (out.unlockedChapter) notes.push('Chapter ' + out.unlockedChapter + ' is open: ' + D.chapters[out.unlockedChapter - 1].name);
    if (out.unlockedHard) notes.push('Hard mode is open for chapter ' + stage.ch + '.');
    out.borders.forEach(function (b) { notes.push('New profile border: ' + D.borders.filter(function (x) { return x.id === b; })[0].name); });
    if (win && UI.canSummon()) notes.push('You have enough base material for a full summon.');
    if (win && out.firstClear && !stage.hard && stage.ch === 1 && stage.st === D.learn.hand && !S.d.settings.autoFree) notes.push('The Auto button is open. In a fight it now picks skills for you, and you can switch it off at any time.');
    (out.gifts || []).forEach(function (g) { notes.push('A gift: ' + g.name + ' (' + D.rarity[g.rarity].name + ', tier ' + g.tier + '). It is in your bag.'); });
    if (out.autoSold) notes.push('Sold ' + out.autoSold.n + (out.autoSold.n === 1 ? ' junk piece' : ' junk pieces') + ' for ' + W.fmt(out.autoSold.silver) + ' Silver, by your junk rules.');
    notes.forEach(function (t) { inner.appendChild(h('div.res-note', null, UI.icon('flag', 18), h('span', { text: t }))); });

    var nx = win ? nextAfter(stage) : null, acts = h('div.res-actions');
    function leave(fn) { return function () { W.Battle.stop(); fn(); }; }
    if (nx) acts.appendChild(UI.btn('Next stage', 'gold big', leave(function () { UI.go('prefight', nx); }), { icon: 'play' }));
    acts.appendChild(UI.btn(win ? 'Again' : 'Try again', win && nx ? 'dark' : 'gold big', function () { o.replay(); }, { icon: 'auto' }));
    if (!win) acts.appendChild(UI.btn('Heroes', 'dark', leave(function () { UI.go('heroes'); }), { icon: 'heroes' }));
    acts.appendChild(UI.btn('Camp', 'dark', leave(function () { UI.go('camp'); }), { icon: 'home' }));
    var foot = h('div.res-foot', null, acts);
    box.appendChild(foot);
    /* auto continue: opens when chapter 3 is finished; the switch chooses the next stage or the same one again */
    var contT = null, contEl = null;
    function contStop() { if (contT) { clearInterval(contT); contT = null; } }
    function contGo(mode) {
      contStop(); if (!win || !mode) return;
      if (out.itemHeld) { contEl.textContent = S.bagRoom() > 0 ? 'Stopped: a piece is held. Keep it or sell it on the Gear screen.' : 'Stopped: a piece is held. Your bag is full.'; return; }
      if (mode === 'next' && !nx) { contEl.textContent = 'Stopped: there is no next stage open.'; return; }
      var left = 3;
      function tick() {
        if (!box.isConnected) { contStop(); return; }
        if (document.querySelector('.unlock-full')) return;     /* wait until the unlock notice is closed */
        if (left <= 0) { contStop(); if (mode === 'again') o.replay(); else { W.Battle.stop(); W.Battle.start(D.stage(nx.ch, nx.st, nx.hard), o.team); } return; }
        contEl.textContent = (mode === 'again' ? 'The same stage again in ' : 'The next stage in ') + left + '. Tap anywhere to stop.'; left--;
      }
      tick(); contT = setInterval(tick, 1000);
    }
    if (win && S.contOpen()) {
      var modes = [['', 'Off'], ['next', 'Next stage'], ['again', 'Again']], seg = h('div.cont-seg');
      contEl = h('div.tiny.gold.cont-msg', { text: ' ' });
      var drawSeg = function () {
        seg.textContent = '';
        modes.forEach(function (m) { seg.appendChild(UI.btn(m[1], (S.d.settings.cont || '') === m[0] ? 'gold sm' : 'dark sm', function () { S.d.settings.cont = m[0]; S.save(); UI.sfx('ui_tap'); contEl.textContent = ' '; drawSeg(); contGo(m[0]); })); });
      };
      drawSeg();
      foot.insertBefore(h('div.cont-row', null, h('b.small', { text: 'Auto continue' }), seg, contEl), acts);
      /* any tap outside the three choices stops the countdown for this result */
      box.addEventListener('pointerdown', function (ev) { if (contT && !(ev.target.closest && ev.target.closest('.cont-seg'))) { contStop(); contEl.textContent = 'Stopped. Tap Next stage or Again to carry on.'; } });
    }
    o.host.appendChild(box);
    /* what this win opened or gave, as full-screen notices */
    var cards = [];
    (out.unlocks || []).forEach(function (k) { var u = D.unlocks[k]; if (u) cards.push({ kind: 'Unlocked', name: u.name, text: u.text, icon: u.icon }); });
    if (out.unlockedChapter) cards.push({ kind: 'Unlocked', name: 'Chapter ' + out.unlockedChapter + ': ' + D.chapters[out.unlockedChapter - 1].name, text: 'A new chapter is open on the Campaign map.', icon: 'flag' });
    if (out.unlockedHard) cards.push({ kind: 'Unlocked', name: 'Hard mode, chapter ' + stage.ch, text: 'The same ten stages with stronger enemies and better gear.', icon: 'skull' });
    if (out.gifts && out.gifts.length) cards.push({ kind: 'A gift', name: (({ 2: 'Two', 3: 'Three', 4: 'Four' })[out.gifts.length] || out.gifts.length) + ' ' + D.rarity[out.gifts[0].rarity].name + ' pieces of gear', icon: 'crown',
      text: out.gifts.map(function (g) { return g.name; }).join(', ') + '. They are in your bag: put them on from the Heroes screen.' });
    if (out.joined && out.joined.length) cards = cards.concat(UI.joinCards(out.joined));
    if (cards.length) UI.unlocked(cards);
    if (win && S.contOpen()) contGo(S.d.settings.cont || '');
    return box;
  };
  /* The notice for heroes who have joined (D.joins): one each, or one for all of them when a save catches up on several. */
  UI.joinCards = function (ids, late) {
    UI.heroesAll();
    function where(who) { return ' Open the Heroes screen to add ' + who + ' to your team.'; }
    if (ids.length > 2) return [{ kind: 'Joined you', icon: 'heroes', name: ids.length + ' new heroes',
      text: ids.map(function (id) { return D.heroes[id].name; }).join(', ').replace(/, ([^,]*)$/, ' and $1') + ' have joined you' + (late ? ', for Campaign stages you had already won.' : '.') + where('them') }];
    return ids.map(function (id) {
      var d = D.heroes[id];
      return { kind: 'Joined you', hero: id, icon: 'flag', name: d.name,
        text: d.title + '. ' + D.rarity[d.rarity].name + ' ' + UI.roleName(d.role) + ' hero, ' + UI.className(id) + '.' + (late ? ' Joined for a Campaign stage you had already won.' : '') + where(d.name) };
    });
  };
  /* A full-screen notice for something that has just opened, or a gift. Several are shown one after another. */
  UI.unlocked = function (cards, done) {
    var i = 0, el = h('div.unlock-full');
    function draw() {
      var c = cards[i]; el.textContent = '';
      el.appendChild(h('div.unlock-in', null,
        h('div.unlock-kind', { text: c.kind }), h('div.unlock-ic' + (c.hero ? '.hero' : ''), null, c.hero ? UI.face(c.hero, 112) : UI.icon(c.icon, 72)), h('div.unlock-name', { text: c.name }), h('p.unlock-text', { text: c.text }),
        cards.length > 1 ? h('div.tiny.dim', { text: (i + 1) + ' of ' + cards.length }) : null,
        UI.btn(i < cards.length - 1 ? 'Next' : 'Got it', 'gold big', function () { i++; if (i < cards.length) { UI.sfx('level_up'); draw(); } else { el.remove(); if (done) done(); } })));
    }
    draw(); document.body.appendChild(el); UI.sfx('level_up');
    return el;
  };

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
      h('div.row.wrap', null, UI.btn('Get my save code', 'gold', codeBox, { icon: 'copy' }), UI.btn('Load a save code', 'dark', loadBox, { icon: 'paste' })),
      appHelp()));
  } });
  /* How to put the game on the Home Screen. Only on a phone, and not when it is already running from there. */
  function appHelp() {
    if (!UI.isPhone()) return null;
    var home = navigator.standalone === true;
    try { if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) home = true; } catch (e) {}
    if (home) return null;
    return h('div', null, h('div.rule'),
      h('b.small', { text: 'Play it like an app' }),
      h('p.small.dim', { style: 'margin:4px 0 2px' }, h('b', { text: 'iPhone: ' }), '1. Get your save code and copy it. 2. In Safari tap Share, then Add to Home Screen. 3. Open War of Ages from the Home Screen and load your save code there.'),
      h('p.tiny.dim', { text: 'On an iPhone the Home Screen copy starts as a new game, which is why the save code comes first.' }),
      h('p.small.dim', { style: 'margin:0' }, h('b', { text: 'Android: ' }), 'In Chrome open the menu and tap Add to Home screen.'));
  }

  /* ================= Patch notes ================= */
  UI.patchNotes = function () {
    var body = h('div.notes');
    D.patchNotes.forEach(function (n, i) {
      body.appendChild(h('div.notes-build' + (i ? '' : '.new'), null,
        h('div.row.between.wrap', null, h('b', { text: 'Build ' + n.v + (n.title ? ': ' + n.title : '') }), h('span.tiny.dim', { text: n.date })),
        h('ul', null, n.items.map(function (t) { return h('li', { text: t }); }))));
    });
    body.appendChild(h('p.tiny.dim', { style: 'margin:10px 0 0', text: 'Older builds are not listed.' }));
    UI.modal({ title: 'Patch notes', wide: true, cls: 'notes-modal', body: body });
  };

  /* ================= Settings ================= */
  UI.screen('settings', { nav: 'camp', render: function (p) {
    var s = S.d.settings;
    p.appendChild(UI.titleBar('Settings'));
    p.appendChild(h('div.tiny.dim', { style: 'margin:-6px 0 8px', text: 'Tap the cog again to close Settings.' }));
    p.appendChild(h('div.panel', null, UI.soundPanel(),
      h('p.tiny.dim', { style: 'margin:8px 0 0', text: 'Recorded sounds: sword, hit, coin and gear sounds by Kenney, StarNinjas and rubberduck, from OpenGameArt.org, all free to use (CC0). Switch them off to hear the older made sounds.' })));
    /* on a phone: sideways (the default, with the cover that asks to turn the phone) or upright */
    var scr = h('div.set-row', null, h('span', { text: 'Screen' }));
    var drawScr = function () {
      if (scr.childNodes.length > 1) scr.removeChild(scr.lastChild);
      var up = s.upright === true, pick = function (v) { return function () { s.upright = v; S.save(); drawScr(); UI.refreshTurn(); }; };
      scr.appendChild(h('div.row', null, UI.btn('Sideways', up ? 'dark sm' : 'gold sm', pick(false)), UI.btn('Upright', up ? 'gold sm' : 'dark sm', pick(true))));
    };
    drawScr();
    if (UI.isPhone()) p.appendChild(h('div.panel', { style: 'margin-top:10px' }, scr,
      h('p.tiny.dim', { style: 'margin:4px 0 0', text: 'On a phone the game is made to be played sideways. Upright is here if you prefer it.' })));
    p.appendChild(UI.titleBar('Testing tools'));
    p.appendChild(h('div.panel', null,
      h('p.small.dim', { text: 'For play-testers: give yourself materials and heroes, open every stage, and change the summoning numbers.' }),
      UI.btn('Open the testing tools', 'gold sm', function () { UI.go('testing'); }, { icon: 'cog' })));
    p.appendChild(UI.titleBar('Your game'));
    p.appendChild(h('div.panel', null,
      h('div.row.wrap', null,
        UI.btn('Profile and save code', 'dark sm', function () { UI.go('profile'); }, { icon: 'profile' }),
        UI.btn('Start over', 'red sm', function () { UI.confirm('Start over?', 'This wipes the game on this device: heroes, gear and progress. It cannot be undone.', 'Wipe it', function () { S.reset(); UI.applySound(); UI.go('camp'); UI.welcome(); }, true); }, { icon: 'trash' })),
      UI.btn('Patch notes', 'dark sm', function () { UI.patchNotes(); }),
      h('p.tiny.dim', { style: 'margin:10px 0 0', text: 'War of Ages, test build ' + W.VERSION + '. A working title. Every name, number, picture and sound is a stand-in to be changed by play-testing.' })));
  } });
})();
