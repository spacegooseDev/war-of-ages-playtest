/* War of Ages web tester: learning the game. What to try after a fight, what the fight's numbers say,
   where each hero does well, and two short guides. It reads the game's own data and the player's save,
   so the words stay true when the numbers change. */
(function () {
  'use strict';
  var W = window.WOA, D = W.D, S = W.State, UI = W.UI, h = UI.h, L = W.Learn = {};

  function nm(id) { return D.heroes[id].name; }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : (many || one + 's')); }
  function names(ids) { return ids.map(nm).join(', '); }

  /* ---------- what a hero's skills do, read from the data ---------- */
  function walk(fx, fn) { (fx || []).forEach(function (f) { fn(f); if (f.fx) walk(f.fx, fn); }); }
  var kits = {};
  function kit(id) {
    if (kits[id]) return kits[id];
    var k = kits[id] = { all: false, heal: false, shield: false, taunt: false, weaken: false, stop: false, speed: false, cleanse: false };
    D.heroes[id].skills.forEach(function (sk) {
      walk(sk.fx, function (f) {
        var self = f.to === 'self' || (!f.to && sk.target === 'self');
        if (f.k === 'dmg' && (sk.target === 'all' || f.to === 'all' || f.to === 'random')) k.all = true;
        if (f.k === 'heal' && !self) k.heal = true;
        if (f.k === 'buff' && f.id === 'shield' && !self) k.shield = true;
        if (f.k === 'buff' && f.id === 'taunt') k.taunt = true;
        if (f.k === 'debuff' && (f.id === 'mark' || f.id === 'defDown')) k.weaken = true;
        if (f.k === 'debuff' && (f.id === 'stun' || f.id === 'freeze')) k.stop = true;
        if ((f.k === 'buff' && f.id === 'spdUp' && !self) || (f.k === 'tm' && f.v > 0 && f.to === 'allies')) k.speed = true;
        if (f.k === 'cleanse') k.cleanse = true;
      });
    });
    return k;
  }
  function who(key) { return D.heroOrder.filter(function (id) { return kit(id)[key]; }); }
  L.kit = kit;

  /* ---------- what to try: tips after a fight, most useful first ---------- */
  L.advice = function (stage, result, team, o) {
    o = o || {};
    var tips = [], d = S.d, win = !!result.win, c = D.summon;
    var here = { ch: stage.ch, st: stage.st, hard: stage.hard }, back = { name: 'prefight', params: here, label: 'Team' };
    function hero(id) { return ['hero', { id: id, back: back }]; }
    var lv = team.map(function (id) { return S.level(id); }), lo = Math.min.apply(null, lv), hi = Math.max.apply(null, lv);
    var avg = lv.reduce(function (a, b) { return a + b; }, 0) / lv.length;

    /* levels */
    if (stage.lvl - avg >= 1 || lo <= stage.lvl - 2) {
      var lowId = team.slice().sort(function (a, b) { return S.level(a) - S.level(b); })[0];
      var can = team.filter(function (id) { return S.trainInfo(id).ok; }).length;
      tips.push({ icon: 'upgrade', title: 'Train your heroes',
        text: 'Your team is ' + (lo === hi ? 'level ' + lo : 'level ' + lo + ' to ' + hi) + ' and these enemies are level ' + stage.lvl + '. '
          + (can ? 'You have the Silver to train ' + (can === team.length ? 'all of them' : can + ' of them') + ' right now.' : 'Silver trains heroes, and so does fighting: an earlier stage gives both.'),
        btn: 'Train ' + nm(lowId), go: hero(lowId) });
    }
    /* gear: empty slots, and better pieces lying in the bag */
    /* by what Equip best would do (it counts set bonuses and keeps a full advanced set), so the tip and the button agree */
    var worst = null, empties = 0, betters = 0;
    team.forEach(function (id) {
      var on = S.itemsOf(id), plan = S.bestGear(id), worth = plan.after > plan.before * 1.05, e = 0, b = 0;
      D.slotOrder.forEach(function (slot) {
        var cur = on[slot], swap = plan.changed.indexOf(slot) >= 0;
        if (!cur) { e++; if (swap) b++; } else if (swap && worth) b++;
      });
      empties += e; betters += b;
      if (!worst || e * 2 + b > worst.n) worst = { id: id, n: e * 2 + b };
    });
    var emptyText = empties ? plural(empties, 'gear slot') + ' on your team ' + (empties === 1 ? 'is' : 'are') + ' empty. ' : '';
    if (betters) tips.push({ icon: 'chest', title: 'Put on better gear', text: emptyText + 'Your bag holds better gear for ' + plural(betters, 'slot') + '. Open a hero and tap Equip best.', btn: 'Gear for ' + nm(worst.id), go: hero(worst.id) });
    else if (empties) tips.push({ icon: 'chest', title: 'Fill the empty gear slots', text: emptyText + 'The bag has nothing for them yet. Every fight you win drops one piece.', btn: null });
    /* the shape of the team */
    var bench = S.ownedIds().filter(function (id) { return team.indexOf(id) < 0; }).sort(function (a, b) { return S.power(b) - S.power(a); });
    function mends(id) { var k = kit(id); return k.heal || k.shield; }
    if (!team.some(mends)) {
      var healer = bench.filter(mends)[0];
      if (healer) tips.push({ icon: 'heal', title: 'Bring someone who heals', text: 'Nobody on this team heals or shields the others. ' + nm(healer) + ' (level ' + S.level(healer) + ') can.', btn: 'Change the team', go: ['prefight', here] });
      else tips.push({ icon: 'heal', title: 'No healer yet', text: 'Nobody on this team heals or shields the others, and no hero of yours can yet. Summoning can bring one, such as ' + names(who('heal').slice(0, 3)) + '.', btn: d.mats.base >= c.basePerHero ? 'Summon' : null, go: ['summon'] });
    }
    if (!team.some(function (id) { return D.heroes[id].role === 'defense'; })) {
      var tank = bench.filter(function (id) { return D.heroes[id].role === 'defense'; })[0];
      if (tank) tips.push({ icon: 'def', title: 'Bring a Defense hero', text: 'Nobody on this team is built to take the hits. ' + nm(tank) + ' (level ' + S.level(tank) + ') is.', btn: 'Change the team', go: ['prefight', here] });
    }
    /* Auto played it */
    if (!win && o.auto) tips.push({ icon: 'auto', title: 'Play it by hand', text: 'Auto chose every skill in this fight. By hand you decide who to hit first and when each skill is used.', btn: 'Try again by hand', act: 'hand' });
    /* upgrades the player can pay for now */
    var ups = [];
    team.forEach(function (id) { var on = S.itemsOf(id); D.slotOrder.forEach(function (slot) { var it = on[slot]; if (it && it.lvl < 5 && S.upgradeInfo(it).ok) ups.push({ id: id, it: it }); }); });
    if (ups.length) {
      var u = ups.sort(function (a, b) { return a.it.lvl - b.it.lvl; })[0];
      tips.push({ icon: 'hammer', title: 'Upgrade gear', text: nm(u.id) + "'s " + u.it.name + ' is +' + u.it.lvl + ' and you have the Silver to raise it. Each upgrade lifts its main number' + (u.it.subs.length ? ', and at +5 one bonus line grows.' : '.'), btn: 'Open ' + nm(u.id), go: hero(u.id) });
    }
    /* new heroes and ranks */
    var canSum = Math.min(c.maxHeroes, Math.floor(d.mats.base / c.basePerHero));
    if (canSum >= 1) tips.push({ icon: 'summon', title: 'Summon', text: 'You have the base material for ' + plural(canSum, 'hero', 'heroes') + '. A new hero widens your choices, and a duplicate ranks up the one you have.', btn: 'Summon', go: ['summon'] });
    var rk = team.concat(bench).filter(function (id) { return S.rankInfo(id).ok; })[0];
    if (rk) tips.push({ icon: 'copy', title: 'Rank up ' + nm(rk), text: 'You hold a spare copy. Each rank adds ' + Math.round(c.rankBonus * 100) + '% Health, Attack and Defense.', btn: 'Open ' + nm(rk), go: hero(rk) });
    /* always possible after a loss: an earlier stage again */
    var prev = stage.st > 1 ? { ch: stage.ch, st: stage.st - 1, hard: stage.hard } : stage.ch > 1 ? { ch: stage.ch - 1, st: 10, hard: stage.hard } : null;
    if (!win && prev && S.cleared(prev.ch, prev.st, prev.hard)) {
      var ps = D.stage(prev.ch, prev.st, prev.hard);
      tips.push({ icon: 'campaign', title: 'Win an earlier stage again', text: 'Stage ' + prev.ch + '-' + prev.st + ' pays experience for the whole team, Silver and one piece of tier ' + ps.tier + ' gear every time you win it.', btn: 'Stage ' + prev.ch + '-' + prev.st, go: ['prefight', prev], last: true });
    }
    return tips;
  };
  /* The tips as a panel. leave(fn) wraps a move away from the fight; replay() starts it again. */
  L.tipsPanel = function (title, sub, tips, max, leave, replay) {
    var keep = tips.filter(function (t) { return !t.last; }).slice(0, max).concat(tips.filter(function (t) { return t.last; }));
    if (!keep.length) return null;
    var box = h('div.panel.tight.tips', null, h('div.tiny.caps.gold', { text: title }), sub ? h('div.tiny.dim', { style: 'margin-top:2px', text: sub }) : null);
    keep.forEach(function (t) {
      var b = null;
      if (t.btn) b = UI.btn(t.btn, 'dark sm', t.act === 'hand' ? function () { S.d.settings.auto = false; S.save(); replay(); } : leave(function () { UI.go(t.go[0], t.go[1]); }));
      box.appendChild(h('div.tip', null, UI.icon(t.icon, 26), h('div.grow', null, h('b', { text: t.title }), h('div.small.dim', { text: t.text })), b));
    });
    return box;
  };

  /* ---------- what the numbers of a fight say, in sentences ---------- */
  L.insights = function (result) {
    var rows = result.stats || [], out = []; if (!rows.length) return out;
    function sum(k) { return rows.reduce(function (a, r) { return a + r[k]; }, 0); }
    function top(k) { return rows.slice().sort(function (a, b) { return b[k] - a[k]; })[0]; }
    function pct(a, b) { return b > 0 ? Math.round(100 * a / b) : 0; }
    var dealt = sum('dealt'), taken = sum('taken'), blocked = sum('blocked'), healed = sum('healed');
    if (!result.win && result.waves) {
      var left = Math.max(1, Math.round((result.foeLeft || 0) * 100));
      out.push('You reached wave ' + result.wave + ' of ' + result.waves + ', and the enemies still standing had ' + left + '% of their health left.'
        + (result.wave === result.waves && left <= 25 ? ' That is close: a little more damage wins it.' : result.wave < result.waves || left >= 70 ? ' This stage is well above the team for now.' : ''));
    }
    if (dealt > 0) { var t = top('dealt'), p = pct(t.dealt, dealt); out.push(nm(t.id) + ' did ' + p + '% of your damage' + (p >= 55 && rows.length > 1 ? ', so the fight leans on keeping ' + nm(t.id) + ' alive.' : '.')); }
    if (taken > 0) { var k = top('taken'); out.push(nm(k.id) + ' took ' + pct(k.taken, taken) + '% of the damage' + (k.alive ? '.' : ' and fell.')); }
    if (result.worst && taken > 0) out.push('The enemy that hurt you most: ' + result.worst.name + ', with ' + Math.round(result.worst.share * 100) + '% of the damage your team took.');
    if (taken + blocked > 0) out.push('Defense and shields stopped ' + pct(blocked, taken + blocked) + '% of what came at your team.');
    out.push(healed > 0 ? 'Healing and shields made up for ' + W.fmt(healed) + ' damage, against ' + W.fmt(taken) + ' taken.' : 'Nobody healed in this fight.');
    return out;
  };

  /* ---------- where each hero does well: letters measured by tools/rate.js ---------- */
  var ORDER = { S: 4, A: 3, B: 2, C: 1, D: 0 }, WORD = { S: 'Among the best', A: 'Strong', B: 'Solid', C: 'Outshone here', D: 'Weak here' };
  function rating(id) { var R = D.ratings; return R && R.heroes && R.heroes[id] ? R.heroes[id] : null; }
  function areas() { return Object.keys(D.ratings.areas); }
  L.bestLine = function (id) {
    var r = rating(id); if (!r) return '';
    var ks = areas(), topL = ks.map(function (k) { return ORDER[r[k][0]]; }).reduce(function (a, b) { return Math.max(a, b); }, 0);
    var best = ks.filter(function (k) { return ORDER[r[k][0]] === topL; });
    if (best.length === ks.length) return topL === 4 ? 'Among the best everywhere.' : topL === 3 ? 'Strong everywhere.' : topL === 2 ? 'Solid everywhere, with no weak spot.' : topL === 1 ? 'Outshone by other heroes in every area for now.' : 'Weak in every area for now.';
    var weak = ks.filter(function (k) { return r[k][0] === 'D'; });
    return 'Does best in ' + best.map(function (k) { return D.ratings.areas[k]; }).join(' and ') + '.' + (weak.length ? ' Weak in ' + weak.map(function (k) { return D.ratings.areas[k]; }).join(' and ') + '.' : '');
  };
  function letters(id) {
    var r = rating(id);
    return h('div.rate-row', null, areas().map(function (k) {
      return h('div.rate-box', null, h('div.rate-letter.rate-' + r[k][0], { text: r[k][0] }), h('div.tiny', { text: D.ratings.areas[k] }), h('div.tiny.dim', { text: WORD[r[k][0]] }));
    }));
  }
  L.ratingPanel = function (id, backTo) {
    if (!rating(id)) return null;
    return h('div.panel', null,
      h('div.row.between', null, h('div.tiny.caps.gold', { text: 'Where ' + nm(id) + ' does well' }),
        UI.btn('Guides', 'dark sm', function () { UI.go('guides', { tab: 'ratings', back: backTo }); }, { icon: 'scroll' })),
      letters(id),
      h('div.small', { style: 'margin-top:6px', text: L.bestLine(id) }),
      h('div.tiny.dim', { style: 'margin-top:3px', text: 'Measured in test fights beside many different teams. A guide, not a rule.' }));
  };

  /* ---------- the guides ---------- */
  function point(lead, text, list) {
    return h('div.guide-pt', null, h('b', { text: lead }), h('span', { text: ' ' + text }), list && list.length ? h('div.small.dim', { style: 'margin-top:3px', text: list }) : null);
  }
  function mine(ids) { return ids.slice().sort(function (a, b) { return (S.owned(b) ? 1 : 0) - (S.owned(a) ? 1 : 0); }); }
  function listOf(label, key) { var ids = mine(who(key)); return ids.length ? label + ': ' + names(ids) + '.' : ''; }
  function teamGuide() {
    var st = D.starters, cnt = { attack: 0, defense: 0, support: 0 }; st.forEach(function (id) { cnt[D.heroes[id].role]++; });
    var ap = D.ages.viking.passive, fx = D.fx;
    return h('div.panel', null,
      point('1. Three jobs.', 'Attack heroes do most of the damage. Defense heroes are built to be hit, and some force enemies to attack them. Support heroes heal, shield, speed the team up and weaken the enemy.', listOf('Taunt', 'taunt')),
      point('2. A shape that works.', 'Two Attack, one Defense, one Support.' + (cnt.attack === 2 && cnt.defense === 1 && cnt.support === 1 ? ' Your first four heroes (' + names(st) + ') are exactly this.' : '')),
      point('3. Waves want wide hits.', 'Most stages come in waves of several enemies, so skills that hit every enemy pay off.', listOf('Hit every enemy', 'all')),
      point('4. Bosses want focus.', 'A boss is one big target. Bring hard single hits and effects that make it take more: ' + fx.mark.name + ' (' + fx.mark.desc + ') and ' + fx.defDown.name + ' (' + fx.defDown.desc + '). Bleeding, Burning and Brine Rot take far less from a boss.', listOf('Weaken a target', 'weaken')),
      point('5. Stay alive.', 'Healing and shields keep the team standing. A stun or a freeze makes an enemy miss its turn.', [listOf('Heal others', 'heal'), listOf('Shield others', 'shield'), listOf('Stun or freeze', 'stop')].filter(Boolean).join(' ')),
      point('6. Speed is turns.', 'A faster hero acts more often, and some skills push the whole team forward.', listOf('Speed the team up', 'speed')),
      point('7. Finish what you start.', ap.name + ': ' + ap.desc + ' So it pays to finish a hurt enemy before starting on a fresh one.'),
      point('8. Levels and gear first.', 'No shape saves a team far below the enemies. The team screen shows the enemies\' level beside your own.'),
      point('9. Three classes.', 'Every hero is ' + D.classOrder.map(function (c) { return D.classes[c].name; }).join(', ').replace(/, ([^,]*)$/, ' or $1') + ', by the weapon they carry. In the Campaign a class changes nothing. In Horde Defense, Melee heroes fight at the wall; Ranged heroes, Mages and Support heroes can also take a tower.'),
      h('p.small.dim', { style: 'margin:10px 0 0', text: 'These are starting points, not rules. See the Ratings tab for who does well where, then try your own ideas: an odd team that suits you can win too.' }));
  }
  function wants(role) { var w = S.gearWants[role]; return Object.keys(w).sort(function (a, b) { return w[b] - w[a]; }); }
  function loadoutGuide() {
    function uniq(a) { return a.filter(function (x, i) { return a.indexOf(x) === i; }); }
    var slots = D.slotOrder.map(function (s) {
      var m = D.slots[s].main;
      return D.slots[s].name + ' gives ' + (m ? D.statNames[m] : 'one of ' + uniq(D.charmMains.map(function (k) { return D.statNames[k]; })).join(', ').replace(/, ([^,]*)$/, ' or $1'));
    }).join('; ');
    var subs = D.rarityOrder.map(function (r) { return D.rarity[r].name + ' ' + (D.rarity[r].subs || 'none'); }).join(', ');
    var box = h('div.panel', null,
      point('1. Four slots.', 'Each piece has one main number: ' + slots + '.'),
      point('2. Tier, rarity, upgrades.', 'Tier (1 to ' + D.gearTiers + ') sets how big the numbers are; later chapters and Hard drop higher tiers. Rarity adds bonus lines: ' + subs + '. Upgrades go to +' + D.gearMaxLevel + ': each lifts the main number, and at +5 and +10 one bonus line grows.'),
      point('3. Sets.', 'Basic sets give a bonus for every 2 pieces, so four slots can hold two pairs. Advanced sets, marked with a gold ring, give nothing for 2 or 3 pieces. When one hero wears all 4 (weapon, helm, armor and charm), they give a much bigger bonus. Normal drops mostly basic sets. Hard drops mostly advanced sets. Speed counts in the Campaign only: Horde Defense does not use it.'));
    D.setOrder.forEach(function (s) { box.appendChild(h('div.setline', null, UI.icon(D.sets[s].icon, 20), h('span.small', { text: D.sets[s].name + '. ' + D.sets[s].desc }))); });
    ['attack', 'defense', 'support'].forEach(function (role, i) {
      var w = wants(role), key = function (s) { return s.replace('Pct', ''); };
      /* how well a set suits a job: what the job thinks of each number the set raises, weighed by how much it raises it */
      function fit(s) { var t = 0, n = 0; D.sets[s].bonuses.forEach(function (b) { t += b.val * S.gearWants[role][key(b.stat)]; n += b.val; }); return n ? t / n : 0; }
      function bestOf(grade, k) { return D.setsOf(grade).sort(function (a, b) { return fit(b) - fit(a); }).slice(0, k).map(function (s) { return D.sets[s].name; }); }
      var adv = bestOf('advanced', 1);
      box.appendChild(point((i ? '' : '4. What each job wants. ') + UI.roleName(role) + ':', w.slice(0, 3).map(function (k) { return D.statNames[k]; }).join(', then ') + '. Sets that fit: ' + bestOf('basic', 2).join(' or ') + (adv.length ? ', and the advanced set ' + adv[0] : '') + '.'));
    });
    box.appendChild(point('5. Equip best.', 'The button on a hero\'s page follows point 4 and counts set bonuses. It never breaks up a full advanced set: to change one, take a piece off first.'));
    box.appendChild(point('6. Where Silver goes first.', 'Usually into what your strongest hero wears, starting with the weapon of whoever does most of your damage. The numbers after a fight show who that is.'));
    box.appendChild(h('p.small.dim', { style: 'margin:10px 0 0', text: 'Starting points, not rules. A build that leans one way, such as a fragile Attack hero in all Speed, can work when the team covers for it.' }));
    return box;
  }
  function ord(id, k) { var r = rating(id); return r && r[k] ? ORDER[r[k][0]] : -1; }   /* a hero not rated yet sorts last */
  function ratingsTable(back) {
    if (!D.ratings) return h('div.panel', null, h('p.dim', { style: 'margin:0', text: 'No ratings in this build.' }));
    var ks = areas(), ids = D.heroOrder.slice().sort(function (a, b) {
      return (D.rarity[D.heroes[b].rarity].order - D.rarity[D.heroes[a].rarity].order) || (ks.reduce(function (t, k) { return t + ord(b, k) - ord(a, k); }, 0)) || (nm(a) < nm(b) ? -1 : 1); });
    var box = h('div.panel', null,
      h('p.small.dim', { style: 'margin:0 0 6px', text: 'S is among the best, then A, B, C and D. Each hero fought beside many different teams in test fights, with no gear and at one level, played by Auto. Heroes close in strength can sit a letter apart by luck, and a letter says nothing about a team built around a hero.' }),
      h('div.rt-row.rt-head', null, h('span.grow'), ks.map(function (k) { return h('span.rt-l.tiny.dim', { text: D.ratings.areas[k] }); })));
    ids.forEach(function (id) {
      var d = D.heroes[id], r = rating(id), own = S.owned(id);
      box.appendChild(h('div.rt-row' + (own ? '' : '.not'), { onclick: function () { UI.sfx('ui_tap'); if (own) UI.go('hero', { id: id, back: { name: 'guides', params: { tab: 'ratings', back: back }, label: 'Guides' } }); else UI.heroInfo(id); } },
        UI.face(id, 30), h('span.grow.rt-name', null, h('span.rt-nm.' + d.rarity + '-text', { text: d.name }), h('span.tiny.dim', { text: UI.roleName(d.role) + (own ? '' : ' · not yours yet') })),
        ks.map(function (k) { var l = r && r[k] ? r[k][0] : ''; return h('span.rt-l.rate-letter' + (l ? '.rate-' + l : ''), { text: l || '-' }); })));
    });
    return box;
  }
  var TABS = [['team', 'Team'], ['loadout', 'Loadout'], ['ratings', 'Ratings']];
  UI.screen('guides', { nav: 'heroes', render: function (p, prm) {
    var tab = prm.tab || 'team', back = prm.back && UI.screens[prm.back.name] ? prm.back : null;
    p.appendChild(h('div.row.pre-head', null,
      back ? UI.btn(back.label || 'Back', 'dark sm', function () { UI.go(back.name, back.params); }, { icon: 'back', sound: 'ui_back' })
        : UI.btn('', 'dark iconbtn', function () { UI.go('heroes'); }, { icon: 'back', sound: 'ui_back' }),
      h('div.grow', null, h('h2', { text: 'Guides' }), h('div.small.dim', { text: 'What is generally good. Starting points, not rules.' }))));
    var tabs = h('div.tabs');
    TABS.forEach(function (t) { tabs.appendChild(h('button.tab' + (tab === t[0] ? '.on' : ''), { type: 'button', onclick: function () { UI.sfx('tab'); prm.tab = t[0]; UI.refresh(); } }, t[1])); });
    p.appendChild(tabs);
    p.appendChild(tab === 'loadout' ? loadoutGuide() : tab === 'ratings' ? ratingsTable(back) : teamGuide());
  } });
})();
