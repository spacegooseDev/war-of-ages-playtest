/* War of Ages web tester: the hero list, one hero's page, and the gear bag. */
(function () {
  'use strict';
  var W = window.WOA, D = W.D, S = W.State, C = W.Calc, UI = W.UI, h = UI.h;

  /* what one of a hero's three skills does in Horde Defense, once that mode is open */
  function wallOf(id, k) { var kit = D.horde.kit[id]; return kit && kit[k] && S.hordeUnlocked() ? kit[k] : null; }
  function skillRow(sk, passive, wall) {
    return h('div.skill-row', null,
      h('div.sk-ic' + (passive ? '.passive' : ''), null, UI.icon(passive ? 'rune' : sk.icon, 34)),
      h('div.grow', null,
        h('div.row.between', null, h('b', { text: sk.name }), h('span.tiny.dim', { text: passive ? 'Always on' : sk.cd ? 'Ready every ' + sk.cd + ' turns' : 'Basic attack' })),
        h('div.small.dim', { text: sk.desc }),
        wall ? h('div.small.sk-wall', null, h('i', { text: 'Horde Defense' }), ' ' + wall.text + ' Wait ' + wall.every + ' s.'
          + (wall.tower ? ' From a tower: ' + wall.tower.charAt(0).toLowerCase() + wall.tower.slice(1) + (/[.!?]$/.test(wall.tower) ? '' : '.') : '')) : null));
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
    var acts = [], jn = D.joinOf(id);
    if (own) acts.push(UI.btn('Open hero', 'gold', function () { m.close(); UI.go('hero', { id: id }); }));
    else if (jn) acts.push(UI.btn('To the Campaign', 'gold', function () { m.close(); UI.go('campaign', S.unlocked(jn.ch, 1, false) ? { ch: jn.ch } : {}); }, { icon: 'flag' }));
    else acts.push(UI.btn('Summon', 'gold', function () { m.close(); UI.go('summon'); }, { icon: 'summon' }));
    var m = UI.modal({ wide: true, cls: 'heroinfo', body: [
      h('div.hi-top', null, h('div.hi-art.' + d.rarity, null, UI.figure(id, 150, 190)),
        h('div.grow', null, h('h2', { style: 'text-align:left', text: d.name }),
          h('div.row.wrap', { style: 'gap:4px;margin:4px 0 8px' }, UI.rarityTag(d.rarity), UI.tag(d.title), UI.tag(UI.roleName(d.role)), UI.classTag(id), UI.tag('Lv ' + lvl)),
          statRows(st))),
      h('p.small.dim', { style: 'margin:8px 0', text: d.lore }),
      own ? null : h('p.tiny.gold', { style: 'margin:0 0 8px', text: 'Not yet with you. ' + (jn ? d.name + ' joins you when you first win Campaign stage ' + jn.ch + '-' + jn.st + '.' : D.rarity[d.rarity].name + ' heroes come from summoning.') }),
      d.skills.map(function (sk, k) { return skillRow(sk, false, wallOf(id, k)); }), skillRow(d.passive, true), ageRow(d) ], actions: acts });
    return m;
  };

  /* ================= Heroes ================= */
  var hview = { cls: 'all' };   /* the class shown on the Heroes screen */
  UI.heroesAll = function () { hview.cls = 'all'; };   /* called when a new hero arrives, so a class tab left on does not hide them */
  UI.screen('heroes', { render: function (p) {
    function fits(id) { return hview.cls === 'all' || D.classOf(id) === hview.cls; }
    var mine = S.ownedIds(), owned = mine.filter(fits).sort(function (a, b) { return S.power(b) - S.power(a); }), rest = D.heroOrder.filter(function (id) { return !S.owned(id) && fits(id); });
    p.appendChild(UI.titleBar('Heroes  ' + mine.length + ' / ' + D.heroOrder.length, h('span.chip', null, UI.icon('sword_crossed', 18), 'Team ' + W.fmt(S.teamPower()))));
    p.appendChild(h('div', { style: 'margin:-4px 0 8px' }, UI.btn('Guides and ratings', 'dark sm', function () { UI.go('guides', { tab: 'team' }); }, { icon: 'scroll' })));
    var tabs = h('div.tabs');
    [['all', 'All']].concat(D.classOrder.map(function (c) { return [c, D.classes[c].name]; })).forEach(function (f) {
      tabs.appendChild(h('button.tab' + (hview.cls === f[0] ? '.on' : ''), { type: 'button', onclick: function () { UI.sfx('tab'); hview.cls = f[0]; UI.refresh(); } }, f[1]));
    });
    p.appendChild(tabs);
    if (hview.cls !== 'all') {
      p.appendChild(h('div.tiny.dim', { style: 'margin:-4px 0 8px', text: D.classes[hview.cls].name + ' heroes. ' + D.classes[hview.cls].text }));
      if (!owned.length) p.appendChild(h('p.small.dim', { style: 'margin:0 0 10px', text: 'None of your heroes are ' + D.classes[hview.cls].name + ' yet.' }));
    }
    var grid = h('div.grid.heroes');
    owned.forEach(function (id) {
      var c = UI.heroCard(id, { level: S.level(id), rank: S.rank(id), sub: W.fmt(S.power(id)) + ' power', onclick: function () { UI.go('hero', { id: id }); } });
      if (S.d.team.indexOf(id) >= 0) c.appendChild(h('div.inteam', { text: 'Team' }));
      var fr = S.heroFresh(id);
      if (fr) c.appendChild(h('div.newtag', { text: fr === 'new' ? 'NEW' : 'COPY' }));
      else if (S.rankInfo(id).ok) c.appendChild(h('i.uptag', { title: 'A spare copy is ready: this hero can rank up' }));
      grid.appendChild(c);
    });
    p.appendChild(grid);
    if (rest.length) {
      p.appendChild(UI.titleBar('Not yet with you'));
      var g2 = h('div.grid.heroes');
      rest.forEach(function (id) {
        var jn = D.joinOf(id);
        g2.appendChild(UI.heroCard(id, { locked: true, sub: D.rarity[D.heroes[id].rarity].name + (jn ? ' · stage ' + jn.ch + '-' + jn.st : ' · summon'), onclick: function () { UI.heroInfo(id); } }));
      });
      p.appendChild(g2);
    }
  } });

  /* ================= One hero ================= */
  /* How much better a hero's whole loadout gets when piece `it` takes the place of `cur` (or of an empty slot): the
     piece itself and what the swap does to the set bonuses, so a piece that breaks up a full advanced set is not called better. */
  function swapGain(it, heroId, cur) {
    var on = S.itemsOf(heroId), now = {}, after = {};
    D.slotOrder.forEach(function (sl) { var x = on[sl]; if (!x) return; now[x.set] = (now[x.set] || 0) + 1; if (x !== cur) after[x.set] = (after[x.set] || 0) + 1; });
    after[it.set] = (after[it.set] || 0) + 1;
    return S.itemScore(it, heroId) + S.setScore(after, heroId) - (cur ? S.itemScore(cur, heroId) : 0) - S.setScore(now, heroId);
  }
  function pickGear(heroId, slot) {
    var cur = S.itemsOf(heroId)[slot];
    var free = S.d.items.filter(function (it) { return it.slot === slot && it !== cur; }).sort(function (a, b) { return swapGain(b, heroId, cur) - swapGain(a, heroId, cur); });
    var body = [];
    if (cur) body.push(h('div.tiny.caps.gold', { text: 'Wearing now' }), gearLine(cur, heroId, function () { m.close(); UI.itemModal(cur.id, { heroId: heroId }); }));
    body.push(h('div.tiny.caps.gold', { style: 'margin-top:8px', text: free.length ? 'In your bag (best for ' + D.heroes[heroId].name + ' first)' : 'Nothing else for this slot yet. Win fights to find gear.' }));
    free.forEach(function (it) { body.push(gearLine(it, heroId, function () { m.close(); UI.itemModal(it.id, { heroId: heroId }); }, cur)); });
    var m = UI.modal({ title: D.slots[slot].name, wide: true, body: body });
  }
  function gearLine(it, heroId, onclick, cur) {
    var better = cur ? swapGain(it, heroId, cur) : 0;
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
      h('div.tiny.dim', { style: 'margin:3px 0 7px', text: 'Each rank adds ' + Math.round(c.rankBonus * 100) + '% Health, Attack and Defense. ' + (sp ? 'You hold ' + sp + (sp === 1 ? ' spare copy' : ' spare copies') + ' of ' + d.name + '.' : D.summonRarities.indexOf(d.rarity) < 0 ? d.name + ' joined in the Campaign and does not come from summoning, so there are no spare copies and no rank ups in this build.' : 'A duplicate from summoning ranks ' + d.name + ' up.') }),
      sp ? h('div.row.wrap', null,
        UI.btn('Rank up', ri.ok ? 'gold sm' : 'dark sm', function () { if (S.rankUp(id)) { UI.sfx('level_up'); UI.toast(d.name + ' is now rank ' + S.rank(id) + '.'); UI.refresh(); } }, { icon: 'upgrade', off: !ri.ok, why: ri.why }),
        UI.btn('Break down: +' + c.remnants[d.rarity] + ' Remnants', 'dark sm', function () { var n = S.breakDown(id); if (n) { UI.sfx('sell'); UI.toast('+' + n + ' Remnants.'); UI.refresh(); } }, { icon: 'remnant' })) : null);
  }
  UI.screen('hero', { nav: 'heroes', render: function (p, prm) {
    var id = prm.id, d = D.heroes[id];
    if (!d || !S.owned(id)) { UI.go('heroes'); return; }
    if (S.seeHero(id)) UI.nav('heroes');
    var lvl = S.level(id), st = S.stats(id), base = C.heroStats(id, lvl, [], S.rank(id)), gear = S.itemsOf(id), tr = S.trainInfo(id), inTeam = S.d.team.indexOf(id) >= 0;
    var owned = S.ownedIds(), idx = owned.indexOf(id);
    var back = prm.back && UI.screens[prm.back.name] ? prm.back : null;
    function step(n) { return function () { UI.go('hero', { id: owned[(idx + n + owned.length) % owned.length], back: prm.back }); }; }
    p.appendChild(h('div.row.pre-head', null,
      back ? UI.btn(back.label || 'Back', 'dark sm', function () { UI.go(back.name, back.params); }, { icon: 'back', sound: 'ui_back' })
        : UI.btn('', 'dark iconbtn', function () { UI.go('heroes'); }, { icon: 'back', sound: 'ui_back' }),
      h('div.grow', null, h('h2', { text: d.name }), h('div.row.wrap', { style: 'gap:4px;margin-top:2px' }, UI.rarityTag(d.rarity), UI.tag(d.title), UI.tag(UI.roleName(d.role)), UI.classTag(d.id))),
      owned.length > 1 ? UI.btn('', 'dark iconbtn', step(1), { icon: 'play' }) : null));
    var cols = h('div.grid.two');
    var left = h('div.panel.hero-stage.' + d.rarity, null,
      h('div.hero-art', null, UI.figure(id, 230, 270)),
      h('div.row.between', null, h('b', { text: 'Level ' + lvl + (lvl >= D.maxLevel ? ' (highest)' : '') }), h('span.chip', null, UI.icon('sword_crossed', 18), W.fmt(S.power(id)))),
      UI.bar(S.xpProgress(id), 'xp'),
      h('div.tiny.dim', { style: 'margin:3px 0 8px', text: lvl >= D.maxLevel ? 'This hero cannot grow further.' : W.fmt(S.d.heroes[id].xp) + ' / ' + W.fmt(D.xpToNext(lvl)) + ' experience. Heroes grow by fighting.' }),
      h('div.row.wrap', null,
        UI.btn('Train', tr.ok ? 'gold' : 'dark', function () { if (S.train(id)) { UI.sfx('level_up'); UI.toast(d.name + ' is now level ' + S.level(id) + '.'); UI.refresh(); } }, { icon: 'upgrade', cost: tr.cost ? { icon: 'silver', n: tr.cost } : null, off: !tr.ok, why: tr.why }),
        S.maxOpen() ? UI.btn('Max', tr.ok ? 'gold' : 'dark', function () { var r = S.trainMax(id); if (r.n) { UI.sfx('level_up'); UI.toast(d.name + ' is now level ' + S.level(id) + ', for ' + W.fmt(r.cost) + ' Silver.'); UI.refresh(); } }, { icon: 'upgrade', off: !tr.ok, why: tr.why }) : null,
        UI.btn(inTeam ? 'In the team' : 'Add to team', inTeam ? 'dark' : 'dark', function () {
          var t = S.d.team.slice();
          if (inTeam) { if (t.length <= 1) { UI.toast('The team needs at least one hero.', true); return; } t.splice(t.indexOf(id), 1); }
          else { if (t.length >= 4) { UI.toast('The team is full. Take someone out first (Campaign, then pick a stage).', true); return; } t.push(id); }
          S.setTeam(t); UI.refresh(); }, { icon: inTeam ? 'check' : 'plus' })),
      !tr.ok && tr.why && lvl < D.maxLevel ? h('div.tiny.dim', { style: 'margin-top:6px', text: tr.why }) : null,
      rankBox(id));
    cols.appendChild(left);
    var right = h('div.col');
    var worn = D.slotOrder.some(function (slot) { return !!gear[slot]; });
    var gp = h('div.panel', null, h('div.row.between', null, h('div.tiny.caps.gold', { text: 'Gear' }),
      h('div.row', { style: 'gap:6px' },
        UI.btn('Unequip all', 'dark sm', function () { var n = S.unequipAll(id); UI.sfx('equip'); UI.toast(n + (n === 1 ? ' piece is' : ' pieces are') + ' back in the bag.'); UI.refresh(); }, { icon: 'minus', off: !worn, why: d.name + ' is not wearing anything.' }),
        UI.btn('Equip best', 'dark sm', function () {
          var n = S.equipBest(id), full = S.fullSet(id);
          if (n) { UI.sfx('equip'); UI.toast(n + (n === 1 ? ' piece' : ' pieces') + ' changed.'); UI.refresh(); }
          else UI.toast(full ? 'Already wearing the best you have that keeps the full ' + D.sets[full].name + ' set.' : 'Already wearing the best you have.');
        }, { icon: 'swap' }))));
    var slots = h('div.gear-slots');
    D.slotOrder.forEach(function (slot) {
      var it = gear[slot];
      slots.appendChild(h('div.gslot', null, it ? UI.itemCard(it, { who: false, size: 44, onclick: function () { pickGear(id, slot); } }) : UI.itemCard(null, { slot: slot, size: 44, onclick: function () { pickGear(id, slot); } }),
        h('span.tiny.dim', { text: D.slots[slot].name })));
    });
    gp.appendChild(slots);
    /* the set bonuses that count, then any advanced set still short of all four pieces */
    st.sets.forEach(function (b) { gp.appendChild(h('div.setline', null, UI.icon(D.sets[b.set].icon, 18), h('span.small', { text: D.sets[b.set].name + ' set' + (b.pairs > 1 ? ' ×' + b.pairs : '') + ': ' + UI.setBonus(b.set) }))); });
    st.setsPart.forEach(function (b) { gp.appendChild(h('div.setline', null, UI.icon(D.sets[b.set].icon, 18, { dim: 0.6 }), h('span.small.dim', { text: D.sets[b.set].name + ' set: ' + b.n + ' of ' + D.slotOrder.length + ' pieces. No bonus until all ' + D.slotOrder.length + ' are worn.' }))); });
    if (!st.sets.length) gp.appendChild(h('div.tiny.dim', { style: 'margin-top:6px', text: 'Basic sets: a bonus for every 2 pieces. Advanced sets: a bonus only for all 4.' }));
    right.appendChild(gp);
    right.appendChild(h('div.panel', null, h('div.tiny.caps.gold', { text: 'Stats' }), statRows(st, base)));
    var rp = W.Learn && W.Learn.ratingPanel(id, { name: 'hero', params: prm, label: d.name }); if (rp) right.appendChild(rp);
    cols.appendChild(right);
    p.appendChild(cols);
    p.appendChild(h('div.panel', { style: 'margin-top:8px' }, h('div.tiny.caps.gold', { text: 'Skills' }), d.skills.map(function (sk, k) { return skillRow(sk, false, wallOf(id, k)); }), skillRow(d.passive, true), ageRow(d),
      h('p.small.dim', { style: 'margin:10px 0 0;font-style:italic', text: d.lore })));
  } });

  /* ================= One piece of gear ================= */
  UI.itemModal = function (itemId, o) {
    o = o || {};
    var m = null;
    function build() {
      var it = S.item(itemId), held = false;
      if (!it) { it = S.heldItem(itemId); held = !!it; }   /* a piece held because the bag was full */
      if (!it) return [h('p', { text: 'That piece is gone.' })];
      var up = S.upgradeInfo(it), set = D.sets[it.set], body = [];
      body.push(h('div.im-top', null, h('div.im-card', null, UI.itemCard(it, { size: 60, who: false })),
        h('div.grow', null, h('h2.' + it.rarity + '-text', { style: 'text-align:left', text: it.name + (it.lvl ? ' +' + it.lvl : '') }),
          h('div.row.wrap', { style: 'gap:4px;margin-top:4px' }, UI.rarityTag(it.rarity), UI.tag('Tier ' + it.tier), UI.tag(D.slots[it.slot].name)))));
      body.push(h('div.im-main', null, UI.icon(D.statIcon[it.main], 26), h('b', { text: UI.statText(it.main, C.itemMainValue(it)) })));
      it.subs.forEach(function (s) { body.push(h('div.stat-row', null, UI.icon(D.statIcon[s.stat], 18), h('span', { text: UI.statText(s.stat, s.val) }))); });
      body.push(h('div.setline', null, UI.icon(set.icon, 20), h('span.small', { text: set.name + ' set (' + D.setGrades[set.grade].toLowerCase() + '). ' + set.desc + '.' })));
      if (held) {
        var room = S.bagRoom() > 0, hacts = h('div.actions');
        body.push(h('div.tiny.dim', { style: 'margin-top:4px', text: 'Held for you, because your bag was full. A held piece cannot be worn or upgraded. Keep it to move it into the bag, or sell it.' }));
        hacts.appendChild(UI.btn('Keep', room ? 'gold' : 'dark', function () { if (S.keepHeld(itemId)) { UI.sfx('equip'); UI.toast(it.name + ' is in your bag.'); redraw(); } },
          { icon: 'check', off: !room, why: 'The bag is full. Sell something from the bag, or buy more space on the Gear screen.' }));
        hacts.appendChild(UI.btn('Sell', 'red', function () {
          function sellIt() { var v = S.sellHeld(itemId); UI.sfx('sell'); UI.toast('Sold for ' + W.fmt(v) + ' Silver.'); m.close(); }
          if (D.rarity[it.rarity].order >= 2 || it.lvl > 0) UI.confirm('Sell this?', it.name + ' goes for ' + W.fmt(S.sellValue(it)) + ' Silver. It cannot be bought back.', 'Sell', sellIt, true); else sellIt();
        }, { cost: { icon: 'silver', n: S.sellValue(it) } }));
        body.push(hacts);
        return body;
      }
      if (it.lvl < D.gearMaxLevel) body.push(h('div.tiny.dim', { text: 'Upgrades raise the main number' + (it.subs.length ? ', and at +5 and +10 one bonus line grows.' : '.') + ' Now +' + it.lvl + ' of +' + D.gearMaxLevel + '.' }));
      body.push(h('div.tiny.dim', { style: 'margin-top:4px', text: it.on ? 'Worn by ' + D.heroes[it.on].name + '.' : 'In your bag.' }));
      var acts = h('div.actions');
      acts.appendChild(UI.btn(it.lvl >= D.gearMaxLevel ? 'Fully upgraded' : 'Upgrade', up.ok ? 'gold' : 'dark', function () {
        var r = S.upgrade(itemId); if (!r) return;
        UI.sfx('upgrade'); if (r.boosted) UI.toast('+' + r.lvl + '! ' + D.statNames[r.boosted] + ' bonus grew.'); redraw(); }, { icon: 'upgrade', cost: up.cost ? { icon: 'silver', n: up.cost } : null, off: !up.ok, why: up.why }));
      if (S.maxOpen() && it.lvl < D.gearMaxLevel) acts.appendChild(UI.btn('Max', up.ok ? 'gold' : 'dark', function () {
        var r = S.upgradeMax(itemId); if (!r.n) return;
        UI.sfx('upgrade'); UI.toast(r.n + (r.n === 1 ? ' step' : ' steps') + ' bought: now +' + S.item(itemId).lvl + '.'); redraw(); }, { icon: 'upgrade', off: !up.ok, why: up.why }));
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
    var m = UI.modal({ title: 'Who gets it?', wide: true, onclose: function () { if (UI.cur && UI.cur.name !== 'battle') UI.refresh(); }, body: h('div.grid.heroes', null, ids.map(function (id) {
      var cur = S.itemsOf(id)[it.slot], better = swapGain(it, id, cur);
      return UI.heroCard(id, { level: S.level(id), sub: !cur ? 'Empty slot' : better > 0.05 ? 'Better' : 'Not better', onclick: function () { S.equip(id, itemId); UI.sfx('equip'); UI.toast(D.heroes[id].name + ' now has ' + it.name + '.'); m.close(); } });
    })) });
  }

  /* ================= The gear bag ================= */
  /* What the bag shows. Kept while the game is open. */
  var view = { slot: 'all', set: 'all', rarity: 'all', where: 'all', sort: 'best', heldAll: false };
  function best(a, b) { return (D.rarity[b.rarity].order - D.rarity[a.rarity].order) || (b.tier - a.tier) || (b.lvl - a.lvl) || (a.id - b.id); }
  var ORDERS = {
    best: best,
    set: function (a, b) { return (D.setOrder.indexOf(a.set) - D.setOrder.indexOf(b.set)) || best(a, b); },
    tier: function (a, b) { return (b.tier - a.tier) || best(a, b); },
    lvl: function (a, b) { return (b.lvl - a.lvl) || best(a, b); },
    fresh: function (a, b) { return b.id - a.id; }
  };
  function pick(label, key, opts) {
    var sel = h('select.pick', { 'aria-label': label, onchange: function () { view[key] = sel.value; UI.sfx('tab'); UI.refresh(); } },
      opts.map(function (o) { var el = h('option', { value: o[0], text: o[1] }); if (o[0] === view[key]) el.selected = true; return el; }));
    return h('label.pick-box' + (key !== 'sort' && view[key] !== 'all' ? '.on' : ''), null, h('span.tiny.dim', { text: label }), sel);
  }
  function silverOf(list) { return list.reduce(function (a, it) { return a + S.sellValue(it); }, 0); }
  function pieces(n) { return n + (n === 1 ? ' piece' : ' pieces'); }
  /* The player's own rules for the Sell junk button. */
  function junkRules() {
    var m = null;
    function build() {
      var j = S.junkRules(), list = S.junk(), top = D.gearTiers, body = [];
      body.push(h('p.small.dim', { style: 'margin:0 0 6px', text: 'Choose what the Sell junk button sells. For each rarity, set the highest tier that counts as junk. Gear a hero is wearing is never sold.' }));
      D.rarityOrder.forEach(function (r) {
        function set(v) { return function () { j[r] = W.clamp(v, 0, top); S.save(); redraw(); }; }
        body.push(h('div.junk-row', null, UI.rarityTag(r), h('div.grow'),
          UI.btn('', 'dark sm iconbtn', set(j[r] - 1), { icon: 'minus', off: j[r] <= 0 }),
          h('b.junk-val', { text: !j[r] ? 'Keep all' : j[r] >= top ? 'Every tier' : j[r] === 1 ? 'Tier 1' : 'Tier 1 to ' + j[r] }),
          UI.btn('', 'dark sm iconbtn', set(j[r] + 1), { icon: 'plus', off: j[r] >= top })));
      });
      body.push(h('div.junk-row', null, h('div.grow', null, h('b', { text: 'Upgraded pieces' }),
          h('div.tiny.dim', { text: j.upgraded ? 'On: pieces you paid to upgrade are sold too.' : 'Off: a piece with any upgrade is kept.' })),
        UI.btn(j.upgraded ? 'On' : 'Off', j.upgraded ? 'gold sm' : 'dark sm', function () { j.upgraded = !j.upgraded; S.save(); redraw(); })));
      var asOpen = S.autoSellOpen(), asOn = asOpen && !!S.d.settings.autoSell;
      body.push(h('div.junk-row', null, h('div.grow', null, h('b', { text: 'Sell junk after each battle' }),
          h('div.tiny.dim', { text: !asOpen ? 'Opens when you finish chapter 1.' : asOn ? 'On: after every win, whatever matches these rules is sold.' : 'Off: junk is sold only when you tap Sell junk.' })),
        UI.btn(asOn ? 'On' : 'Off', asOn ? 'gold sm' : 'dark sm', function () { if (!asOpen) { UI.sfx('ui_error'); UI.toast('Opens when you finish chapter 1.', true); return; } S.d.settings.autoSell = !S.d.settings.autoSell; S.save(); redraw(); })));
      body.push(h('div.res-note', { style: 'margin-top:8px' }, UI.icon('trash', 18),
        h('span', { text: list.length ? 'Right now these rules pick ' + pieces(list.length) + ' worth ' + W.fmt(silverOf(list)) + ' Silver.' : 'Right now nothing in the bag matches these rules.' })));
      return body;
    }
    function redraw() { m.body.textContent = ''; UI.add(m.body, build()); }
    m = UI.modal({ title: 'Junk rules', cls: 'junkmodal', body: build(), onclose: function () { UI.refresh(); }, actions: [UI.btn('Done', 'gold', function () { m.close(); })] });
  }
  /* The pieces held because the bag was full: Keep and Sell on each, and both for all of them. */
  var HELD_SHOWN = 4;   /* how many held pieces are listed before "Show all" */
  function heldBox() {
    var held = S.d.held, room = S.bagRoom(), fit = Math.min(room, held.length), total = silverOf(held);
    var noRoom = 'The bag has no room. Sell something from the bag, or buy more space.';
    function sellOne(it) {
      function go() { var v = S.sellHeld(it.id); UI.sfx('sell'); UI.toast('Sold for ' + W.fmt(v) + ' Silver.'); UI.refresh(); }
      if (D.rarity[it.rarity].order >= 2 || it.lvl > 0) UI.confirm('Sell this?', it.name + ' goes for ' + W.fmt(S.sellValue(it)) + ' Silver. It cannot be bought back.', 'Sell', go, true); else go();
    }
    function sellAll() {
      var by = {}; held.forEach(function (it) { by[it.rarity] = (by[it.rarity] || 0) + 1; });
      var parts = D.rarityOrder.filter(function (r) { return by[r]; }).map(function (r) { return by[r] + ' ' + D.rarity[r].name; });
      UI.confirm('Sell all held gear?', pieces(held.length) + ' (' + parts.join(', ') + ') for ' + W.fmt(total) + ' Silver. Sold gear cannot be bought back.', 'Sell them', function () {
        var r = S.sellAllHeld(); UI.sfx('sell'); UI.toast('Sold ' + pieces(r.n) + ' for ' + W.fmt(r.silver) + ' Silver.'); UI.refresh(); }, true);
    }
    var box = h('div.panel.held-box', null,
      h('div.gear-set-head', { style: 'margin-top:0' }, UI.icon('chest', 22), h('b', { text: 'Held for you: ' + pieces(held.length) }),
        h('span.tiny.dim', { text: 'Your bag was full when ' + (held.length === 1 ? 'this piece' : 'these pieces') + ' came. Held gear cannot be worn or upgraded. Keep a piece to move it into the bag, or sell it.' })),
      h('div.gear-bar', { style: 'margin-bottom:2px' },
        UI.btn('Keep all that fit' + (fit ? ' (' + fit + ')' : ''), fit ? 'gold sm' : 'dark sm', function () {
          var n = S.keepAllHeld(); UI.sfx('equip'); UI.toast(pieces(n) + (n === 1 ? ' is' : ' are') + ' now in your bag.'); UI.refresh(); }, { icon: 'check', off: !fit, why: noRoom }),
        UI.btn('Sell all held', 'red sm', sellAll, { cost: { icon: 'silver', n: total } })));
    (view.heldAll ? held : held.slice(0, HELD_SHOWN)).forEach(function (it) {
      box.appendChild(h('div.held-line', { onclick: function () { UI.sfx('ui_tap'); UI.itemModal(it.id); } },
        h('div.gl-card', null, UI.itemCard(it, { size: 34 })),
        h('div.held-text', null, h('div.nm.' + it.rarity + '-text', { text: it.name + (it.lvl ? ' +' + it.lvl : '') }),
          h('div.small', { text: UI.statText(it.main, C.itemMainValue(it)) + '  ·  ' + D.rarity[it.rarity].name + ' · Tier ' + it.tier })),
        h('div.held-acts', null,
          UI.btn('Keep', room ? 'gold sm' : 'dark sm', function () { if (S.keepHeld(it.id)) { UI.sfx('equip'); UI.toast(it.name + ' is in your bag.'); UI.refresh(); } }, { off: !room, why: noRoom }),
          UI.btn('Sell', 'red sm', function () { sellOne(it); }, { cost: { icon: 'silver', n: S.sellValue(it) } }))));
    });
    if (held.length > HELD_SHOWN) box.appendChild(h('div', { style: 'margin-top:8px' },
      UI.btn(view.heldAll ? 'Show fewer' : 'Show all ' + held.length + ' held', 'dark sm', function () { view.heldAll = !view.heldAll; UI.refresh(); })));
    return box;
  }
  /* Buying bag space with Silver: a fixed number of places at a time, each purchase dearer than the last. */
  function bagSpace() {
    var info = S.bagInfo();
    function buy() {
      UI.confirm('Buy more bag space?', D.bag.step + ' more places for ' + W.fmt(info.cost) + ' Silver. Your bag will then have room for ' + (info.size + D.bag.step) + ' pieces. Each purchase costs more than the last.', 'Buy', function () {
        if (S.buyBag()) { UI.sfx('coin'); UI.toast('Your bag now has room for ' + S.bagSize() + ' pieces.'); UI.refresh(); } });
    }
    return h('div.gear-bar.bag-space', null,
      h('span.small' + (info.top ? '.dim' : ''), { text: info.top ? 'Your bag is as big as it gets: ' + D.bag.max + ' places.' : 'More bag space: ' + D.bag.step + ' places for ' + W.fmt(info.cost) + ' Silver.' }),
      h('div.grow'),
      UI.btn('Buy space', info.ok ? 'gold sm' : 'dark sm', buy, { icon: 'chest', cost: info.top ? null : { icon: 'silver', n: info.cost }, off: !info.ok, why: info.why }));
  }
  UI.screen('gear', { render: function (p) {
    var items = S.d.items.slice(), free = S.freeItems().length, size = S.bagSize(), over = free > size;
    p.appendChild(UI.titleBar('Gear', h('span.chip' + (over ? '.over' : ''), null, UI.icon('chest', 18), free + ' / ' + size + ' in the bag')));
    if (free >= size) p.appendChild(h('div.tiny.bad', { style: 'margin:-4px 0 8px', text: 'The bag is full. New gear is held for you until you keep it or sell it.' }));
    if (S.d.held.length) p.appendChild(heldBox());
    p.appendChild(bagSpace());
    var tabs = h('div.tabs');
    [['all', 'All']].concat(D.slotOrder.map(function (s) { return [s, D.slots[s].name]; })).forEach(function (f) {
      tabs.appendChild(h('button.tab' + (view.slot === f[0] ? '.on' : ''), { type: 'button', onclick: function () { UI.sfx('tab'); view.slot = f[0]; UI.refresh(); } }, f[1]));
    });
    p.appendChild(tabs);
    p.appendChild(h('div.gear-picks', null,
      pick('Set', 'set', [['all', 'Every set']].concat(D.setOrder.map(function (s) { return [s, D.sets[s].name + (D.sets[s].grade === 'advanced' ? ' (advanced)' : '')]; }))),
      pick('Rarity', 'rarity', [['all', 'Every rarity']].concat(D.rarityOrder.slice().reverse().map(function (r) { return [r, D.rarity[r].name]; }))),
      pick('Where', 'where', [['all', 'Bag and worn'], ['bag', 'In the bag'], ['worn', 'Worn by a hero']]),
      pick('Order', 'sort', [['best', 'Best first'], ['set', 'By set'], ['tier', 'Highest tier'], ['lvl', 'Most upgraded'], ['fresh', 'Newest']])));
    var list = items.filter(function (it) {
      return (view.slot === 'all' || it.slot === view.slot) && (view.set === 'all' || it.set === view.set) &&
        (view.rarity === 'all' || it.rarity === view.rarity) && (view.where === 'all' || (view.where === 'worn') === !!it.on);
    });
    list.sort(ORDERS[view.sort] || best);
    var narrowed = view.slot !== 'all' || view.set !== 'all' || view.rarity !== 'all' || view.where !== 'all';
    var junk = S.junk(), total = silverOf(junk);
    function sellJunk() {
      var by = {}; junk.forEach(function (it) { by[it.rarity] = (by[it.rarity] || 0) + 1; });
      var parts = D.rarityOrder.filter(function (r) { return by[r]; }).map(function (r) { return by[r] + ' ' + D.rarity[r].name; });
      UI.confirm('Sell the junk?', pieces(junk.length) + ' from the bag (' + parts.join(', ') + ') for ' + W.fmt(total) + ' Silver. Gear a hero is wearing is never sold. Sold gear cannot be bought back.', 'Sell them', function () {
        var r = S.sellJunk(); UI.sfx('sell'); UI.toast('Sold ' + pieces(r.n) + ' for ' + W.fmt(r.silver) + ' Silver.'); UI.refresh(); }, true);
    }
    p.appendChild(h('div.gear-bar', null,
      h('span.small.dim', { text: narrowed ? 'Showing ' + list.length + ' of ' + items.length : pieces(items.length) }),
      narrowed ? UI.btn('Show all', 'dark sm', function () { view.slot = view.set = view.rarity = view.where = 'all'; UI.refresh(); }) : null,
      h('div.grow'),
      UI.btn('Junk rules', 'dark sm', junkRules, { icon: 'cog' }),
      UI.btn('Sell junk' + (junk.length ? ' (' + junk.length + ')' : ''), 'dark sm', sellJunk, { icon: 'trash', off: !junk.length, why: 'Nothing in the bag matches your junk rules. Tap Junk rules to change them.', cost: junk.length ? { icon: 'silver', n: total } : null })));
    if (!list.length) p.appendChild(h('div.panel', null, h('p.dim', { style: 'margin:0', text: items.length ? 'Nothing matches. Tap Show all to see everything.' : 'Your bag is empty. Every fight you win drops one piece of gear.' })));
    function grid(arr) { var g = h('div.grid.items'); arr.forEach(function (it) { g.appendChild(UI.itemCard(it, { onclick: function () { UI.itemModal(it.id); } })); }); return g; }
    if (view.sort === 'set') {
      D.setOrder.forEach(function (s) {
        var arr = list.filter(function (it) { return it.set === s; }); if (!arr.length) return;
        p.appendChild(h('div.gear-set-head', null, UI.icon(D.sets[s].icon, 22), h('b', { text: D.sets[s].name + ' set' }), D.sets[s].grade === 'advanced' ? UI.tag('Advanced', 'legendary') : null, h('span.tiny.dim', { text: D.sets[s].desc + '  ·  ' + pieces(arr.length) })));
        p.appendChild(grid(arr));
      });
    } else p.appendChild(grid(list));
    p.appendChild(h('p.tiny.dim', { style: 'margin-top:12px', text: 'Gear comes in four slots, four rarities and six tiers. Basic sets give a bonus for every 2 pieces; advanced sets only for all 4 on one hero. Later chapters and Hard drop better gear.' }));
    p.appendChild(UI.btn('Loadout guide', 'dark sm', function () { UI.go('guides', { tab: 'loadout', back: { name: 'gear', label: 'Gear' } }); }, { icon: 'scroll' }));
  } });
})();
