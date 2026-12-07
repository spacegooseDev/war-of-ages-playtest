/* War of Ages web tester: summoning heroes, and the testing tools.
   The summoning rules follow the game's design. They live in data.js (D.summon) and state.js; this file only shows them.
   The place where heroes are held has no name yet, so the screen is just called Summon. */
(function () {
  'use strict';
  var W = window.WOA, D = W.D, S = W.State, UI = W.UI, h = UI.h;

  function pct(x) { var v = x * 100, r = Math.round(v); return (Math.abs(v - r) > 0.05 ? v.toFixed(1) : String(r)) + '%'; }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
  function matChip(key, n) { return h('span.su-mat', null, UI.icon(D.mats[key].icon, 20), h('b', { text: String(n) })); }
  function earnText(key) {
    var R = D.rewards, c = D.summon;
    if (key === 'base') return 'First win on a stage: +' + R.firstClear.base + '. First win over a boss: +' + R.firstClearBoss.base + '.';
    if (key === 'rarity') return '3 stars on a stage, the first time: +' + R.threeStars.rarity + '. First win over a boss: +' + R.firstClearBoss.rarity + '. Each new profile level: +' + R.accountLevel.rarity + '.';
    if (key === 'sigil') return 'First win over the boss that ends a chapter, on Normal and again on Hard: +' + R.chapterBoss.sigil + '.';
    if (key === 'remnant') return 'One spare copy broken down: Rare ' + c.remnants.rare + ', Epic ' + c.remnants.epic + ', Legendary ' + c.remnants.legendary + '.';
    return '';
  }

  /* What is loaded for the next summon. Kept while the game is open. */
  var load = { heroes: 0, rarity: 0, sigil: false };
  function fit() {
    var c = D.summon, m = S.d.mats;
    if (!load.heroes) load.heroes = Math.floor(m.base / c.basePerHero);
    load.heroes = W.clamp(load.heroes, 1, c.maxHeroes);
    load.rarity = W.clamp(load.rarity, 0, Math.min(c.gauge, Math.floor(m.rarity / load.heroes)));
    if (load.sigil && (load.heroes < c.maxHeroes || load.rarity < c.gauge || m.sigil < c.sigil.need)) load.sigil = false;
  }
  /* The dot on the Summon tab: there is enough base material for a full summon. */
  UI.canSummon = function () { var c = D.summon; return S.d.mats.base >= c.basePerHero * c.maxHeroes; };

  /* ================= The heroes that came ================= */
  var ORDER = { rare: 1, epic: 2, legendary: 3 };
  function reveal(res) {
    var n = res.list.length, vw = Math.min(window.innerWidth || 375, n > 2 ? 760 : 520) - 64;
    var w = W.clamp(Math.floor(vw / n) - 12, 78, 190), hh = Math.round(w * 1.28), top = 'rare', rowEl = h('div.su-got-row');
    // A phone held sideways is short: shrink the cards so the Done button always stays on the screen.
    var roomH = Math.max(96, (window.innerHeight || 640) - 270);
    if (hh > roomH) { hh = roomH; w = Math.round(hh / 1.28); }
    res.list.forEach(function (x, i) {
      var d = D.heroes[x.id]; if (ORDER[x.rarity] > ORDER[top]) top = x.rarity;
      var card = h('div.su-got.' + x.rarity, { style: 'animation-delay:' + (0.35 + i * 0.6) + 's;width:' + (w + 10) + 'px' },
        h('div.su-got-art', null, UI.figure(x.id, w, hh)),
        h('div.nm', { text: d.name }),
        h('div.row.center', { style: 'gap:4px' }, UI.rarityTag(x.rarity)),
        h('div.tiny' + (x.isNew ? '.gold' : '.dim'), { text: x.isNew ? 'New hero' : 'Duplicate: +1 spare copy' }));
      rowEl.appendChild(card);
      setTimeout(function () { if (card.isConnected) UI.sfx(x.rarity === 'legendary' ? 'level_up' : x.rarity === 'epic' ? 'star' : 'equip', { pitch: 1 + i * 0.08 }); }, 350 + i * 600);
    });
    var dups = res.list.filter(function (x) { return !x.isNew; }).length, fresh = n - dups, lines = [];
    if (fresh) { UI.heroesAll(); lines.push(fresh === 1 ? '1 new hero has joined you.' : fresh + ' new heroes have joined you.'); }
    if (dups) lines.push(plural(dups, 'duplicate', 'duplicates') + ': rank up the hero or break the copy down, on the hero\'s page.');
    if (res.sigil) lines.push('Your next Sigil starts at ' + pct(S.sigilChance()) + ' Legendary.');
    var m = UI.modal({ cls: 'su-reveal.' + top, sticky: true, wide: n > 2, body: [
      h('div.tiny.caps.gold', { style: 'text-align:center', text: res.sigil ? 'The Sigil answers' : n > 1 ? 'Heroes return' : 'A hero returns' }),
      rowEl,
      h('p.small.dim', { style: 'text-align:center;margin:10px 0 0', text: lines.join(' ') }) ],
      actions: [UI.btn('Heroes', 'dark', function () { m.close(); UI.go('heroes'); }, { icon: 'heroes' }), UI.btn('Done', 'gold', function () { m.close(); UI.refresh(); })] });
  }
  function doSummon() {
    var res = S.summon(load);
    if (!res) { UI.sfx('ui_error'); UI.toast(S.summonInfo(load).why || 'Not enough materials.', true); return; }
    load.sigil = false;
    UI.sfx('recruit_horn'); reveal(res); UI.refresh();
  }

  /* ================= Summon ================= */
  UI.screen('summon', { render: function (p) {
    fit();
    var c = D.summon, m = S.d.mats, info = S.summonInfo(load), o = S.rarityOdds(load.rarity);
    p.appendChild(h('div.panel.wood.su-head', null, UI.icon('summon', 52),
      h('div.grow', null, h('h2', { text: 'Summon heroes' }),
        h('div.small.dim', { text: 'Every ' + D.summonRarities.map(function (r) { return D.rarity[r].name; }).join(', ').replace(/, ([^,]*)$/, ' and $1') + ' hero is held here. Load materials to bring heroes back. The chances are always shown before you summon.' }))));
    p.appendChild(h('div.tabs', null,
      h('button.tab.on', { type: 'button' }, 'Age I · Vikings'),
      h('button.tab.locked', { type: 'button', onclick: function () { UI.sfx('ui_error'); UI.toast(D.ages.second.blurb); } }, UI.icon('lock', 14), ' ' + D.ages.second.name)));

    function row(key, title, note, control) {
      return h('div.su-row', null,
        h('div.su-row-head', null, UI.icon(D.mats[key].icon, 36),
          h('div.grow', null,
            h('div.row.between', null, h('b', { text: title }), h('span.small.dim', null, 'You have ', h('b.gold', { text: String(m[key]) }))),
            h('div.tiny.dim', { text: note }))),
        control);
    }
    var box = h('div.panel.su-recipe');
    box.appendChild(h('div.row.between', { style: 'margin-bottom:4px' }, h('div.tiny.caps.gold', { text: 'Load the summon' }),
      h('div.row', { style: 'gap:6px' },
        UI.btn('Fill', 'dark sm', function () { load.heroes = W.clamp(Math.floor(m.base / c.basePerHero), 1, c.maxHeroes); load.rarity = Math.min(c.gauge, Math.floor(m.rarity / load.heroes)); UI.refresh(); }),
        UI.btn('Clear', 'dark sm', function () { load.heroes = 1; load.rarity = 0; load.sigil = false; UI.refresh(); }))));

    /* Base material: how many heroes */
    var pips = h('div.su-pips');
    for (var i = 1; i <= c.maxHeroes; i++) (function (n) {
      pips.appendChild(h('button.su-pip' + (n === load.heroes ? '.on' : '') + (m.base >= n * c.basePerHero ? '' : '.short'), { type: 'button', onclick: function () { UI.sfx('ui_tap'); load.heroes = n; UI.refresh(); } },
        h('b', { text: String(n) }), h('span', { text: n === 1 ? 'hero' : 'heroes' })));
    })(i);
    box.appendChild(row('base', D.mats.base.name, c.basePerHero + ' for each hero, ' + c.maxHeroes + ' heroes at most. This summon uses ' + load.heroes * c.basePerHero + '.', pips));

    /* Rarity material: the chance of better heroes */
    var gauge = h('div.su-gauge'), can = Math.min(c.gauge, Math.floor(m.rarity / load.heroes));
    for (var j = 1; j <= c.gauge; j++) (function (n) {
      gauge.appendChild(h('button.su-seg' + (n <= load.rarity ? '.on' : '') + (n > can ? '.short' : ''), { type: 'button', onclick: function () {
        var want = n === load.rarity ? n - 1 : n;
        if (want > can) { UI.sfx('ui_error'); UI.toast('You have ' + m.rarity + ' rarity material' + (load.heroes > 1 ? ': enough for ' + can + ' each for ' + load.heroes + ' heroes.' : '.'), true); want = can; } else UI.sfx('ui_tap');
        load.rarity = want; UI.refresh(); } }));
    })(j);
    box.appendChild(row('rarity', D.mats.rarity.name, 'Loaded: ' + load.rarity + ' of ' + c.gauge + ' for each hero. This summon uses ' + load.rarity * load.heroes + '. More means better chances. A full load makes every hero at least Epic.', gauge));

    /* Age material: nothing to choose between yet */
    box.appendChild(h('div.su-row.off', null, h('div.su-row-head', null, UI.icon('mat_age', 36),
      h('div.grow', null, h('div.row.between', null, h('b', { text: D.mats.age.name }), h('span.tag', null, UI.icon('lock', 12), ' Waits for a second Age')),
        h('div.tiny.dim', { text: 'Raises the chance of heroes from the Age you pick, ' + pct(c.ageCap) + ' at most, and the chance climbs after each miss. With one Age open, every hero is a Viking.' })))));

    /* The Sigil */
    var full = load.heroes === c.maxHeroes && load.rarity === c.gauge, have = m.sigil >= c.sigil.need;
    var sigWhy = !have ? 'You have no Sigil. The boss at the end of each chapter pays one.' : 'A Sigil works only when every material is filled to the top: ' + c.maxHeroes + ' heroes and ' + c.gauge + ' rarity material for each of them (' + c.maxHeroes * c.gauge + ').';
    box.appendChild(row('sigil', D.mats.sigil.name, 'The rarest material. It needs every material filled to the top, and then it takes over: every hero is Epic or Legendary.',
      h('div.row', null, UI.btn(load.sigil ? 'Sigil in use' : 'Use a Sigil', load.sigil ? 'gold sm' : 'dark sm', function () { load.sigil = !load.sigil; UI.refresh(); }, { icon: 'sigil', off: !load.sigil && !(full && have), why: sigWhy }),
        h('span.tiny.dim', { text: load.sigil ? 'Uses ' + c.sigil.need + '.' : full && have ? 'Ready.' : !have ? 'None yet.' : 'Fill the materials first.' }))));

    /* The chances, always in view */
    var odds = h('div.su-odds');
    if (load.sigil) {
      var ch = S.sigilChance();
      odds.appendChild(h('div.tiny.caps.gold', { text: 'Chances with the Sigil' }));
      odds.appendChild(h('div.row.wrap', { style: 'gap:6px;margin:5px 0' }, UI.tag('Legendary ' + pct(ch), 'legendary'), UI.tag('Epic ' + pct(1 - ch), 'epic')));
      odds.appendChild(h('div.tiny.dim', { text: 'For the first hero. Each hero that is not Legendary adds ' + Math.round(c.sigil.step * 100) + ' points for the next one, and that carries over to your next Sigil. A Legendary starts it again at ' + pct(c.sigil.start) + '.' }));
    } else {
      odds.appendChild(h('div.tiny.caps.gold', { text: 'Chances for each hero' }));
      odds.appendChild(h('div.row.wrap', { style: 'gap:6px;margin:5px 0' }, UI.tag('Rare ' + pct(o.rare), 'rare'), UI.tag('Epic ' + pct(o.epic), 'epic'), UI.tag('Legendary ' + pct(o.legendary), 'legendary')));
      if (S.d.summon.miss) odds.appendChild(h('div.tiny.dim', { text: 'Your next Sigil starts at ' + pct(S.sigilChance()) + ' Legendary.' }));
    }
    box.appendChild(odds);

    /* New heroes first: his switch */
    var nf = S.d.summon.newFirst;
    box.appendChild(h('div.su-switch', null,
      h('div.grow', null, h('b', { text: 'New heroes first' }),
        h('div.tiny.dim', { text: nf ? 'On: once the rarity is set, a hero you do not have comes before a duplicate.' : 'Off: any hero of that rarity can come, so duplicates are more likely.' })),
      UI.btn(nf ? 'On' : 'Off', nf ? 'gold sm' : 'dark sm', function () { S.d.summon.newFirst = !nf; S.save(); UI.refresh(); })));

    box.appendChild(h('div.su-go', null,
      UI.btn('Summon ' + plural(load.heroes, 'hero', 'heroes'), 'gold big wide', doSummon, { icon: 'summon', iconSize: 28, off: !info.ok, why: info.why }),
      h('div.su-cost.small.dim', null, 'Uses ', matChip('base', info.cost.base), info.cost.rarity ? matChip('rarity', info.cost.rarity) : null, info.cost.sigil ? matChip('sigil', info.cost.sigil) : null),
      info.ok ? null : h('div.tiny.bad', { style: 'text-align:center', text: info.why })));
    p.appendChild(box);

    /* Who is held here */
    var held = D.heroOrder.filter(function (id) { return D.summonRarities.indexOf(D.heroes[id].rarity) >= 0; });
    p.appendChild(UI.titleBar('Held here  ' + held.filter(S.owned).length + ' / ' + held.length));
    if (D.joins.length) p.appendChild(h('div.tiny.dim', { style: 'margin:-4px 0 8px', text: 'Common and Uncommon heroes are not held here. They join you in the Campaign.' }));
    ['legendary', 'epic', 'rare'].forEach(function (rar) {
      var ids = S.pool(rar);
      p.appendChild(h('div.su-pool-head', null, UI.rarityTag(rar), h('span.tiny.dim', { text: ids.filter(S.owned).length + ' of ' + ids.length + ' with you' })));
      var g = h('div.grid.heroes');
      ids.forEach(function (id) {
        var own = S.owned(id), sp = S.spare(id);
        g.appendChild(UI.heroCard(id, { locked: !own, level: own ? S.level(id) : 0, rank: S.rank(id), sub: !own ? 'Not yet with you' : sp ? plural(sp, 'spare copy', 'spare copies') : 'With you',
          onclick: function () { if (own) UI.go('hero', { id: id }); else UI.heroInfo(id); } }));
      });
      p.appendChild(g);
    });

    /* Materials: what they do and where they come from */
    p.appendChild(UI.titleBar('Your materials'));
    var mp = h('div.panel.su-mats');
    ['base', 'rarity', 'sigil', 'remnant'].forEach(function (k) {
      var d = D.mats[k];
      mp.appendChild(h('div.su-matrow', null, UI.icon(d.icon, 36),
        h('div.grow', null, h('div.row.between', null, h('b', { text: d.name }), h('b.gold', { text: String(m[k]) })),
          h('div.tiny.dim', { text: d.desc + ' ' + earnText(k) }))));
    });
    var tb = S.tradeInfo('base'), trr = S.tradeInfo('rarity');
    mp.appendChild(h('div.row.wrap', { style: 'margin-top:8px' }, h('span.small.dim', { text: 'Trade Remnants:' }),
      UI.btn('1 base material', 'dark sm', function () { if (S.trade('base')) { UI.sfx('coin'); UI.refresh(); } }, { cost: { icon: 'remnant', n: c.trade.base }, off: !tb.ok, why: tb.why }),
      UI.btn('1 rarity material', 'dark sm', function () { if (S.trade('rarity')) { UI.sfx('coin'); UI.refresh(); } }, { cost: { icon: 'remnant', n: c.trade.rarity }, off: !trr.ok, why: trr.why })));
    p.appendChild(mp);
    p.appendChild(h('p.tiny.dim', { style: 'text-align:center;margin:10px 0 0', text: 'Every number and name on this screen is a stand-in. The testing tools can change the numbers.' }));
  } });

  /* ================= Testing tools ================= */
  var lastTry = null;
  function knobRow(kn) {
    var path = kn[0], isPct = kn[4], cur = S.knob(path), def = S.knobDefault(path), changed = Math.abs(cur - def) > 1e-9;
    var shown = isPct ? Math.round(cur * 1000) / 10 : cur, defShown = isPct ? Math.round(def * 1000) / 10 + '%' : String(def);
    var input = h('input.su-num', { type: 'number', inputmode: 'decimal', min: String(kn[2]), max: String(kn[3]), step: isPct ? '0.5' : '1', value: String(shown) });
    input.addEventListener('change', function () {
      var v = parseFloat(input.value);
      if (!isFinite(v)) { input.value = String(shown); return; }
      v = W.clamp(v, kn[2], kn[3]);
      S.setKnob(path, isPct ? v / 100 : Math.round(v)); lastTry = null; UI.sfx('ui_tap'); UI.refresh();
    });
    return h('div.su-knob' + (changed ? '.changed' : ''), null,
      h('div.grow', null, h('div', { text: kn[1] }), h('div.tiny.dim', { text: 'Stand-in: ' + defShown + (changed ? '. Changed by you.' : '') })),
      input, h('span.small.dim.su-unit', { text: isPct ? '%' : '' }));
  }
  function tryBox() {
    if (!lastTry) return null;
    var t = lastTry, n = t.heroes, rc = t.recipe;
    return h('div.su-try', null,
      h('div.tiny.caps.gold', { text: W.fmt(t.summons) + ' summons, ' + plural(rc.heroes, 'hero', 'heroes') + ' each, ' + (rc.sigil ? 'with a Sigil' : 'rarity material ' + rc.rarity + ' of ' + D.summon.gauge + ' for each hero') }),
      h('div.row.wrap', { style: 'gap:6px;margin:5px 0' }, UI.tag('Rare ' + pct(t.tot.rare / n), 'rare'), UI.tag('Epic ' + pct(t.tot.epic / n), 'epic'), UI.tag('Legendary ' + pct(t.tot.legendary / n), 'legendary')),
      h('div.small.dim', { text: 'Legendaries for each summon: ' + (t.tot.legendary / t.summons).toFixed(2) + '. Summons with no Legendary: ' + pct(t.dry / t.summons) + '. Longest run without one: ' + t.worst + '.' }));
  }
  function give(what, sound) { return function () { S.cheat(what); UI.sfx(sound || 'coin'); UI.refresh(); }; }
  UI.screen('testing', { nav: 'camp', render: function (p) {
    var s = S.d.settings, c = D.summon;
    p.appendChild(h('div.row.pre-head', null,
      UI.btn('', 'dark iconbtn', function () { UI.go(UI.prev && UI.prev.name === 'settings' ? 'settings' : 'camp'); }, { icon: 'back', sound: 'ui_back' }),
      h('div.grow', null, h('h2', { text: 'Testing tools' }), h('div.small.dim', { text: 'For play-testers. Skip the grind, jump ahead, and change the numbers without waiting for a new build.' }))));

    p.appendChild(UI.titleBar('Give myself'));
    p.appendChild(h('div.panel', null, h('div.row.wrap', null,
      UI.btn('+12 base material', 'dark sm', give('base'), { icon: 'mat_base' }),
      UI.btn('+20 rarity material', 'dark sm', give('rarity'), { icon: 'mat_rarity' }),
      UI.btn('+1 Sigil', 'dark sm', give('sigil'), { icon: 'sigil' }),
      UI.btn('+20 Remnants', 'dark sm', give('remnant'), { icon: 'remnant' }),
      UI.btn('+20,000 Silver', 'dark sm', give('silver'), { icon: 'silver' }),
      UI.btn('8 random gear', 'dark sm', give('gear', 'chest'), { icon: 'chest' }))));

    p.appendChild(UI.titleBar('Heroes'));
    p.appendChild(h('div.panel', null, h('div.row.wrap', null,
      UI.btn('Get every hero', 'dark sm', give('heroes', 'level_up'), { icon: 'heroes' }),
      UI.btn('A spare copy of each', 'dark sm', give('copies', 'equip'), { icon: 'plus' }),
      UI.btn('All heroes +5 levels', 'dark sm', give('levels', 'level_up'), { icon: 'upgrade' }),
      UI.btn('Back to the starter team', 'red sm', function () { UI.confirm('Back to the starter team?', 'Every summoned hero leaves, and ranks and spare copies are cleared. The four starters stay, and so do heroes who joined in the Campaign. Levels, gear, Silver and stages stay.', 'Do it', function () { S.cheat('starters'); UI.refresh(); }, true); }, { icon: 'trash' })),
      h('p.tiny.dim', { style: 'margin:8px 0 0', text: 'You have ' + S.ownedIds().length + ' of ' + D.heroOrder.length + ' heroes and ' + plural(S.spareTotal(), 'spare copy', 'spare copies') + '.' })));

    p.appendChild(UI.titleBar('Stages and fights'));
    p.appendChild(h('div.panel', null, h('div.row.wrap', null,
      UI.btn(s.unlockAll ? 'Every stage open: on' : 'Open every stage', s.unlockAll ? 'gold sm' : 'dark sm', give('unlock', 'ui_tap'), { icon: 'lock' }),
      UI.btn(s.autoFree ? 'Auto from the first fight: on' : 'Auto from the first fight', s.autoFree ? 'gold sm' : 'dark sm', give('auto', 'ui_tap'), { icon: 'auto' }),
      UI.btn('+5 Horde Defense stars', 'dark sm', give('hordestars', 'star'), { icon: 'star' })),
      h('p.tiny.dim', { style: 'margin:8px 0 0', text: 'A new player chooses every skill by hand until Campaign stage 1-' + D.learn.hand + ' is won; "Auto from the first fight" and "Open every stage" both lift that. In a fight, press pause for "Win now": it ends the fight as a 3-star win and pays the rewards.' })));

    p.appendChild(UI.titleBar('Summoning numbers'));
    var kp = h('div.panel.su-knobs', null, h('p.small.dim', { text: 'Change a number and it is used at once, on this device. Then try it on the Summon screen, or run it 1,000 times below.' }));
    D.knobs.forEach(function (kn) { kp.appendChild(knobRow(kn)); });
    kp.appendChild(h('div.row.wrap', { style: 'margin-top:10px' },
      UI.btn('Put the numbers back', S.knobsChanged() ? 'red sm' : 'dark sm', function () { S.resetKnobs(); lastTry = null; UI.refresh(); }, { off: !S.knobsChanged(), why: 'No number has been changed.' })));
    kp.appendChild(h('div.tiny.caps.gold', { style: 'margin-top:12px', text: 'Run a summon 1,000 times' }));
    kp.appendChild(h('div.row.wrap', { style: 'margin-top:6px' },
      UI.btn('No rarity material', 'dark sm', function () { lastTry = S.trySummons({ heroes: c.maxHeroes, rarity: 0 }, 1000, 1 + Math.floor(S.random() * 1e6)); UI.refresh(); }),
      UI.btn('Rarity material full', 'dark sm', function () { lastTry = S.trySummons({ heroes: c.maxHeroes, rarity: c.gauge }, 1000, 1 + Math.floor(S.random() * 1e6)); UI.refresh(); }),
      UI.btn('With a Sigil', 'dark sm', function () { lastTry = S.trySummons({ heroes: c.maxHeroes, rarity: c.gauge, sigil: true }, 1000, 1 + Math.floor(S.random() * 1e6)); UI.refresh(); })));
    UI.add(kp, tryBox());
    p.appendChild(kp);

    p.appendChild(UI.titleBar('Your game'));
    p.appendChild(h('div.panel', null,
      h('p.small.dim', { text: 'Your game is kept on this device when the game is updated, so nobody starts again after a new build. A save code moves it to another phone or computer.' }),
      h('div.row.wrap', null,
        UI.btn('Profile and save code', 'dark sm', function () { UI.go('profile'); }, { icon: 'profile' }),
        UI.btn('Summon', 'dark sm', function () { UI.go('summon'); }, { icon: 'summon' }))));
  } });
})();
