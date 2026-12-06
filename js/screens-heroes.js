/* War of Ages web tester: the hero list, one hero's page, and the gear bag. */
(function () {
  'use strict';
  var W = window.WOA, D = W.D, S = W.State, C = W.Calc, UI = W.UI, h = UI.h;

  function skillRow(sk, passive) {
    return h('div.skill-row', null,
      h('div.sk-ic' + (passive ? '.passive' : ''), null, UI.icon(passive ? 'rune' : sk.icon, 34)),
      h('div.grow', null,
        h('div.row.between', null, h('b', { text: sk.name }), h('span.tiny.dim', { text: passive ? 'Always on' : sk.cd ? 'Ready every ' + sk.cd + ' turns' : 'Basic attack' })),
        h('div.small.dim', { text: sk.desc })));
  }
  /* The passive that every hero of an Age shares. */
  function ageRow(d) {
    var a = D.ages[d.age], ap = a && a.passive;
    if (!ap) return null;
    return h('div.skill-row', null,
      h('div.sk-ic.passive', null, UI.icon('rally', 34)),
      h('div.grow', null,
        h('div.row.between', null, h('b', { text: ap.name }), h('span.tiny.dim', { text: a.short + ' passive' })),
        h('div.small.dim', { text: ap.desc })));
  }
  function statRows(st, base) {
    var rows = [['hp', st.hp], ['atk', st.atk], ['def', st.def], ['spd', st.spd], ['crit', st.crit + '%']];
    return rows.map(function (r) {
      var extra = base ? (r[0] === 'crit' ? st.crit - base.crit : st[r[0]] - base[r[0]]) : 0;
      return h('div.stat-row', null, UI.icon(D.statIcon[r[0]], 20), h('span', { text: D.statNames[r[0]] }),
        h('b', null, typeof r[1] === 'number' ? W.fmt(r[1]) : r[1], extra > 0 ? h('span.up', { text: '  +' + W.fmt(extra) + (r[0] === 'crit' ? '%' : '') }) : null));
    });
  }

  /* A pop-up that describes any hero (used for heroes you do not have yet). */
  UI.heroInfo = function (id) {
    var d = D.heroes[id], own = S.owned(id), lvl = own ? S.level(id) : Math.max(1, Math.floor(S.bestLevel() / 2)), st = own ? S.stats(id) : C.heroStats(id, lvl, []);
    var acts = [];
    if (own) acts.push(UI.btn('Open hero', 'gold', function () { m.close(); UI.go('hero', { id: id }); }));
    else acts.push(UI.btn('Summon', 'gold', function () { m.close(); UI.go('summon'); }, { icon: 'summon' }));
    var m = UI.modal({ wide: true, cls: 'heroinfo', body: [
      h('div.hi-top', null, h('div.hi-art.' + d.rarity, null, UI.figure(id, 150, 190)),
        h('div.grow', null, h('h2', { style: 'text-align:left', text: d.name }),
          h('div.row.wrap', { style: 'gap:4px;margin:4px 0 8px' }, UI.rarityTag(d.rarity), UI.tag(d.title), UI.tag(UI.roleName(d.role)), UI.tag('Lv ' + lvl)),
          statRows(st))),
      h('p.small.dim', { style: 'margin:8px 0', text: d.lore }),
      own ? null : h('p.tiny.gold', { style: 'margin:0 0 8px', text: 'Not yet with you. ' + D.rarity[d.rarity].name + ' heroes come from summoning.' }),
      d.skills.map(function (sk) { return skillRow(sk); }), skillRow(d.passive, true), ageRow(d) ], actions: acts });
    return m;
  };

  /* ================= Heroes ================= */
  UI.screen('heroes', { render: function (p) {
    var owned = S.ownedIds().sort(function (a, b) { return S.power(b) - S.power(a); }), rest = D.heroOrder.filter(function (id) { return !S.owned(id); });
    p.appendChild(UI.titleBar('Heroes  ' + owned.length + ' / ' + D.heroOrder.length, h('span.chip', null, UI.icon('sword_crossed', 18), 'Team ' + W.fmt(S.teamPower()))));
    var grid = h('div.grid.heroes');
    owned.forEach(function (id) {
      var c = UI.heroCard(id, { level: S.level(id), rank: S.rank(id), sub: W.fmt(S.power(id)) + ' power', onclick: function () { UI.go('hero', { id: id }); } });
      if (S.d.team.indexOf(id) >= 0) c.appendChild(h('div.inteam', { text: 'Team' }));
      if (S.trainInfo(id).ok || S.spare(id)) c.appendChild(h('i.dot'));
      grid.appendChild(c);
    });
    p.appendChild(grid);
    if (rest.length) {
      p.appendChild(UI.titleBar('Not yet with you'));
      var g2 = h('div.grid.heroes');
      rest.forEach(function (id) {
        g2.appendChild(UI.heroCard(id, { locked: true, sub: D.rarity[D.heroes[id].rarity].name + ' · summon', onclick: function () { UI.heroInfo(id); } }));
      });
      p.appendChild(g2);
    }
  } });

  /* ================= One hero ================= */
  function pickGear(heroId, slot) {
    var cur = S.itemsOf(heroId)[slot];
    var free = S.d.items.filter(function (it) { return it.slot === slot && it !== cur; }).sort(function (a, b) { return S.itemScore(b, heroId) - S.itemScore(a, heroId); });
    var body = [];
    if (cur) body.push(h('div.tiny.caps.gold', { text: 'Wearing now' }), gearLine(cur, heroId, function () { m.close(); UI.itemModal(cur.id, { heroId: heroId }); }));
    body.push(h('div.tiny.caps.gold', { style: 'margin-top:8px', text: free.length ? 'In your bag (best for ' + D.heroes[heroId].name + ' first)' : 'Nothing else for this slot yet. Win fights to find gear.' }));
    free.forEach(function (it) { body.push(gearLine(it, heroId, function () { m.close(); UI.itemModal(it.id, { heroId: heroId }); }, cur)); });
    var m = UI.modal({ title: D.slots[slot].name, wide: true, body: body });
  }
  function gearLine(it, heroId, onclick, cur) {
    var better = cur ? S.itemScore(it, heroId) - S.itemScore(cur, heroId) : 0;
    return h('div.gear-line', { onclick: function () { UI.sfx('ui_tap'); onclick(); } },
      h('div.gl-card', null, UI.itemCard(it, { size: 34 })),
      h('div.grow', null, h('div.nm.' + it.rarity + '-text', { text: it.name + (it.lvl ? ' +' + it.lvl : '') }),
        h('div.small', { text: UI.statText(it.main, C.itemMainValue(it)) + (it.subs.length ? '  ·  ' + it.subs.map(function (s) { return UI.statText(s.stat, s.val); }).join(', ') : '') }),
        it.on && it.on !== heroId ? h('div.tiny.dim', { text: 'Worn by ' + D.heroes[it.on].name }) : null),
      cur ? h('span.tag' + (better > 0 ? '.good-tag' : ''), { text: better > 0.05 ? 'Better' : better < -0.05 ? 'Weaker' : 'Same' }) : null);
  }
  /* Rank: a duplicate from summoning ranks the hero up, or breaks down into Remnants. */
  function rankBox(id) {
    var d = D.heroes[id], c = D.summon, rank = S.rank(id), sp = S.spare(id), ri = S.rankInfo(id), pips = h('div.rank-pips');
    for (var i = 1; i <= c.rankMax; i++) pips.appendChild(h('i' + (i <= rank ? '.on' : '')));
    return h('div.rank-box', null,
      h('div.row.between', null, h('b', { text: 'Rank ' + rank + ' of ' + c.rankMax }), pips),
      h('div.tiny.dim', { style: 'margin:3px 0 7px', text: 'Each rank adds ' + Math.round(c.rankBonus * 100) + '% Health, Attack and Defense. ' + (sp ? 'You hold ' + sp + (sp === 1 ? ' spare copy' : ' spare copies') + ' of ' + d.name + '.' : 'A duplicate from summoning ranks ' + d.name + ' up.') }),
      sp ? h('div.row.wrap', null,
        UI.btn('Rank up', ri.ok ? 'gold sm' : 'dark sm', function () { if (S.rankUp(id)) { UI.sfx('level_up'); UI.toast(d.name + ' is now rank ' + S.rank(id) + '.'); UI.refresh(); } }, { icon: 'upgrade', off: !ri.ok, why: ri.why }),
        UI.btn('Break down: +' + c.remnants[d.rarity] + ' Remnants', 'dark sm', function () { var n = S.breakDown(id); if (n) { UI.sfx('sell'); UI.toast('+' + n + ' Remnants.'); UI.refresh(); } }, { icon: 'remnant' })) : null);
  }
  UI.screen('hero', { nav: 'heroes', render: function (p, prm) {
    var id = prm.id, d = D.heroes[id];
    if (!d || !S.owned(id)) { UI.go('heroes'); return; }
    var lvl = S.level(id), st = S.stats(id), base = C.heroStats(id, lvl, [], S.rank(id)), gear = S.itemsOf(id), tr = S.trainInfo(id), inTeam = S.d.team.indexOf(id) >= 0;
    var owned = S.ownedIds(), idx = owned.indexOf(id);
    function step(n) { return function () { UI.go('hero', { id: owned[(idx + n + owned.length) % owned.length] }); }; }
    p.appendChild(h('div.row.pre-head', null,
      UI.btn('', 'dark iconbtn', function () { UI.go('heroes'); }, { icon: 'back', sound: 'ui_back' }),
      h('div.grow', null, h('h2', { text: d.name }), h('div.row.wrap', { style: 'gap:4px;margin-top:2px' }, UI.rarityTag(d.rarity), UI.tag(d.title), UI.tag(UI.roleName(d.role)))),
      owned.length > 1 ? UI.btn('', 'dark iconbtn', step(1), { icon: 'play' }) : null));
    var cols = h('div.grid.two');
    var left = h('div.panel.hero-stage.' + d.rarity, null,
      h('div.hero-art', null, UI.figure(id, 230, 270)),
      h('div.row.between', null, h('b', { text: 'Level ' + lvl + (lvl >= D.maxLevel ? ' (highest)' : '') }), h('span.chip', null, UI.icon('sword_crossed', 18), W.fmt(S.power(id)))),
      UI.bar(S.xpProgress(id), 'xp'),
      h('div.tiny.dim', { style: 'margin:3px 0 8px', text: lvl >= D.maxLevel ? 'This hero cannot grow further.' : W.fmt(S.d.heroes[id].xp) + ' / ' + W.fmt(D.xpToNext(lvl)) + ' experience. Heroes grow by fighting.' }),
      h('div.row.wrap', null,
        UI.btn('Train', tr.ok ? 'gold' : 'dark', function () { if (S.train(id)) { UI.sfx('level_up'); UI.toast(d.name + ' is now level ' + S.level(id) + '.'); UI.refresh(); } }, { icon: 'upgrade', cost: tr.cost ? { icon: 'silver', n: tr.cost } : null, off: !tr.ok, why: tr.why }),
        UI.btn(inTeam ? 'In the team' : 'Add to team', inTeam ? 'dark' : 'dark', function () {
          var t = S.d.team.slice();
          if (inTeam) { if (t.length <= 1) { UI.toast('The team needs at least one hero.', true); return; } t.splice(t.indexOf(id), 1); }
          else { if (t.length >= 4) { UI.toast('The team is full. Take someone out first (Campaign, then pick a stage).', true); return; } t.push(id); }
          S.setTeam(t); UI.refresh(); }, { icon: inTeam ? 'check' : 'plus' })),
      !tr.ok && tr.why && lvl < D.maxLevel ? h('div.tiny.dim', { style: 'margin-top:6px', text: tr.why }) : null,
      rankBox(id));
    cols.appendChild(left);
    var right = h('div.col');
    var gp = h('div.panel', null, h('div.row.between', null, h('div.tiny.caps.gold', { text: 'Gear' }),
      UI.btn('Equip best', 'dark sm', function () { var n = S.equipBest(id); if (n) { UI.sfx('equip'); UI.toast(n + (n === 1 ? ' piece' : ' pieces') + ' changed.'); UI.refresh(); } else UI.toast('Already wearing the best you have.'); }, { icon: 'swap' })));
    var slots = h('div.gear-slots');
    D.slotOrder.forEach(function (slot) {
      var it = gear[slot];
      slots.appendChild(h('div.gslot', null, it ? UI.itemCard(it, { who: false, size: 44, onclick: function () { pickGear(id, slot); } }) : UI.itemCard(null, { slot: slot, size: 44, onclick: function () { pickGear(id, slot); } }),
        h('span.tiny.dim', { text: D.slots[slot].name })));
    });
    gp.appendChild(slots);
    if (st.sets.length) st.sets.forEach(function (b) { gp.appendChild(h('div.setline', null, UI.icon(D.sets[b.set].icon, 18), h('span.small', { text: D.sets[b.set].name + ' set' + (b.pairs > 1 ? ' ×' + b.pairs : '') + ': ' + D.sets[b.set].desc.replace(/^2 pieces: /, '') }))); });
    else gp.appendChild(h('div.tiny.dim', { style: 'margin-top:6px', text: 'Two pieces from the same set give a bonus.' }));
    right.appendChild(gp);
    right.appendChild(h('div.panel', null, h('div.tiny.caps.gold', { text: 'Stats' }), statRows(st, base)));
    cols.appendChild(right);
    p.appendChild(cols);
    p.appendChild(h('div.panel', { style: 'margin-top:8px' }, h('div.tiny.caps.gold', { text: 'Skills' }), d.skills.map(function (sk) { return skillRow(sk); }), skillRow(d.passive, true), ageRow(d),
      h('p.small.dim', { style: 'margin:10px 0 0;font-style:italic', text: d.lore })));
  } });

  /* ================= One piece of gear ================= */
  UI.itemModal = function (itemId, o) {
    o = o || {};
    var m = null;
    function build() {
      var it = S.item(itemId); if (!it) return [h('p', { text: 'That piece is gone.' })];
      var up = S.upgradeInfo(it), set = D.sets[it.set], body = [];
      body.push(h('div.im-top', null, h('div.im-card', null, UI.itemCard(it, { size: 60, who: false })),
        h('div.grow', null, h('h2.' + it.rarity + '-text', { style: 'text-align:left', text: it.name + (it.lvl ? ' +' + it.lvl : '') }),
          h('div.row.wrap', { style: 'gap:4px;margin-top:4px' }, UI.rarityTag(it.rarity), UI.tag('Tier ' + it.tier), UI.tag(D.slots[it.slot].name)))));
      body.push(h('div.im-main', null, UI.icon(D.statIcon[it.main], 26), h('b', { text: UI.statText(it.main, C.itemMainValue(it)) })));
      it.subs.forEach(function (s) { body.push(h('div.stat-row', null, UI.icon(D.statIcon[s.stat], 18), h('span', { text: UI.statText(s.stat, s.val) }))); });
      body.push(h('div.setline', null, UI.icon(set.icon, 20), h('span.small', { text: set.name + ' set. ' + set.desc })));
      if (it.lvl < D.gearMaxLevel) body.push(h('div.tiny.dim', { text: 'Upgrades raise the main number' + (it.subs.length ? ', and at +5 and +10 one bonus line grows.' : '.') + ' Now +' + it.lvl + ' of +' + D.gearMaxLevel + '.' }));
      body.push(h('div.tiny.dim', { style: 'margin-top:4px', text: it.on ? 'Worn by ' + D.heroes[it.on].name + '.' : 'In your bag.' }));
      var acts = h('div.actions');
      acts.appendChild(UI.btn(it.lvl >= D.gearMaxLevel ? 'Fully upgraded' : 'Upgrade', up.ok ? 'gold' : 'dark', function () {
        var r = S.upgrade(itemId); if (!r) return;
        UI.sfx('upgrade'); if (r.boosted) UI.toast('+' + r.lvl + '! ' + D.statNames[r.boosted] + ' bonus grew.'); redraw(); }, { icon: 'upgrade', cost: up.cost ? { icon: 'silver', n: up.cost } : null, off: !up.ok, why: up.why }));
      if (o.heroId && it.on !== o.heroId) acts.appendChild(UI.btn('Put on ' + D.heroes[o.heroId].name, 'gold', function () { S.equip(o.heroId, itemId); UI.sfx('equip'); m.close(); }, { icon: 'check' }));
      if (!o.heroId && !it.on) acts.appendChild(UI.btn('Give to a hero', 'dark', function () { m.close(); chooseHero(itemId); }, { icon: 'heroes' }));
      if (it.on) acts.appendChild(UI.btn('Take off', 'dark', function () { S.unequip(itemId); UI.sfx('equip'); m.close(); }, { icon: 'minus' }));
      if (!it.on) acts.appendChild(UI.btn('Sell', 'red', function () {
        function sell() { var v = S.sell(itemId); UI.sfx('sell'); UI.toast('Sold for ' + W.fmt(v) + ' Silver.'); m.close(); }
        if (D.rarity[it.rarity].order >= 2 || it.lvl > 0) UI.confirm('Sell this?', it.name + ' goes for ' + W.fmt(S.sellValue(it)) + ' Silver. It cannot be bought back.', 'Sell', sell, true); else sell();
      }, { cost: { icon: 'silver', n: S.sellValue(it) } }));
      body.push(acts);
      return body;
    }
    function redraw() { m.body.textContent = ''; UI.add(m.body, build()); }
    var it0 = S.item(itemId); if (it0 && it0.fresh) { it0.fresh = false; S.save(); }
    m = UI.modal({ body: build(), cls: 'itemmodal', onclose: function () { if (o.onclose) o.onclose(); else if (UI.cur && UI.cur.name !== 'battle') UI.refresh(); } });
    return m;
  };
  function chooseHero(itemId) {
    var it = S.item(itemId); if (!it) return;
    var ids = S.ownedIds().sort(function (a, b) { return S.power(b) - S.power(a); });
    var m = UI.modal({ title: 'Who gets it?', wide: true, onclose: function () { UI.refresh(); }, body: h('div.grid.heroes', null, ids.map(function (id) {
      var cur = S.itemsOf(id)[it.slot], better = S.itemScore(it, id) - (cur ? S.itemScore(cur, id) : 0);
      return UI.heroCard(id, { level: S.level(id), sub: !cur ? 'Empty slot' : better > 0.05 ? 'Better' : 'Not better', onclick: function () { S.equip(id, itemId); UI.sfx('equip'); UI.toast(D.heroes[id].name + ' now has ' + it.name + '.'); m.close(); } });
    })) });
  }

  /* ================= The gear bag ================= */
  var filter = 'all';
  UI.screen('gear', { render: function (p) {
    var items = S.d.items.slice(), free = S.freeItems().length;
    p.appendChild(UI.titleBar('Gear', h('span.chip', null, UI.icon('chest', 18), free + ' / ' + D.inventoryMax + ' in the bag')));
    var tabs = h('div.tabs');
    [['all', 'All']].concat(D.slotOrder.map(function (s) { return [s, D.slots[s].name]; })).forEach(function (f) {
      tabs.appendChild(h('button.tab' + (filter === f[0] ? '.on' : ''), { type: 'button', onclick: function () { UI.sfx('tab'); filter = f[0]; UI.refresh(); } }, f[1]));
    });
    p.appendChild(tabs);
    var list = items.filter(function (it) { return filter === 'all' || it.slot === filter; });
    list.sort(function (a, b) { return (D.rarity[b.rarity].order - D.rarity[a.rarity].order) || (b.tier - a.tier) || (b.lvl - a.lvl) || (a.id - b.id); });
    if (!list.length) p.appendChild(h('div.panel', null, h('p.dim', { style: 'margin:0', text: items.length ? 'Nothing of this kind yet.' : 'Your bag is empty. Every fight you win drops one piece of gear.' })));
    var grid = h('div.grid.items');
    list.forEach(function (it) { grid.appendChild(UI.itemCard(it, { onclick: function () { UI.itemModal(it.id); } })); });
    p.appendChild(grid);
    var junk = S.d.items.filter(function (it) { return !it.on && it.rarity === 'common' && it.lvl === 0; });
    if (junk.length >= 3) {
      var total = junk.reduce(function (a, it) { return a + S.sellValue(it); }, 0);
      p.appendChild(h('div', { style: 'margin-top:12px' }, UI.btn('Sell ' + junk.length + ' unused Common pieces', 'dark sm', function () {
        UI.confirm('Sell the spare Common gear?', junk.length + ' Common pieces that nobody is wearing and that have no upgrades, for ' + W.fmt(total) + ' Silver.', 'Sell them', function () {
          junk.forEach(function (it) { S.sell(it.id); }); UI.sfx('sell'); UI.toast('Sold for ' + W.fmt(total) + ' Silver.'); UI.refresh(); }, true);
      }, { cost: { icon: 'silver', n: total } })));
    }
    p.appendChild(h('p.tiny.dim', { style: 'margin-top:12px', text: 'Gear comes in four slots, four rarities and six tiers. Two pieces of the same set give a bonus. Later chapters and Hard drop better gear.' }));
  } });
})();
