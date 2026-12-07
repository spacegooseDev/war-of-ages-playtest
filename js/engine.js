/* War of Ages web tester: the fight engine. Pure rules, no drawing, so it also runs in Node for the balance checks.
   A fight: a team of heroes against waves of enemies. Fighters act when their turn meter fills (faster = more often). */
(function () {
  var root = typeof window !== 'undefined' ? window : globalThis;
  var W = root.WOA, D = W.D;
  var E = W.Engine = {};
  var C = W.Calc = {};

  /* ---------- Numbers for heroes, gear and enemies ---------- */
  C.itemMainValue = function (item) {
    var st = item.main, flat = st === 'atk' || st === 'hp' || st === 'def';
    var v = (D.mainBase[st] + D.mainPerTier[st] * (item.tier - 1)) * D.rarity[item.rarity].gear * (1 + (flat ? 0.1 : 0.05) * item.lvl);
    return flat ? Math.round(v) : Math.round(v * 10) / 10;
  };
  /* How many times a set's bonus counts for a hero wearing n pieces of it. A basic set: once for every 2 pieces.
     An advanced set: once, and only with all four slots (weapon, helm, armor and charm); nothing for 2 or 3. */
  C.setTimes = function (setId, n) {
    return D.sets[setId].grade === 'advanced' ? (n >= D.slotOrder.length ? 1 : 0) : Math.floor(n / 2);
  };
  /* rank: how many duplicates have been merged into this hero. Each rank adds a share of Health, Attack and Defense. */
  C.heroStats = function (heroId, level, items, rank) {
    var h = D.heroes[heroId], g = D.growth(level), r = D.rarity[h.rarity].mult * (1 + (rank || 0) * D.summon.rankBonus);
    var flat = { hp: 0, atk: 0, def: 0, spd: 0, crit: 0 }, pct = { hp: 0, atk: 0, def: 0, spd: 0 }, sets = {};
    function add(stat, v) {
      if (stat === 'atkPct') pct.atk += v; else if (stat === 'hpPct') pct.hp += v; else if (stat === 'defPct') pct.def += v;
      else if (stat === 'spdPct') pct.spd += v; else flat[stat] += v;
    }
    (items || []).forEach(function (it) {
      if (!it) return;
      add(it.main, C.itemMainValue(it));
      (it.subs || []).forEach(function (s) { add(s.stat, s.val); });
      sets[it.set] = (sets[it.set] || 0) + 1;
    });
    /* sets: the ones whose bonus counts (pairs = how many times), and the advanced sets still short of all four pieces */
    var bonuses = [], part = [];
    for (var sid in sets) {
      var sd = D.sets[sid], times = C.setTimes(sid, sets[sid]);
      if (times > 0) { for (var bi = 0; bi < sd.bonuses.length; bi++) add(sd.bonuses[bi].stat, sd.bonuses[bi].val * times); bonuses.push({ set: sid, pairs: times }); }
      else if (sd.grade === 'advanced') part.push({ set: sid, n: sets[sid] });
    }
    if (h.passive && h.passive.id === 'keenEye') flat.crit += h.passive.crit;
    return {
      hp: Math.round((h.base.hp * r * g + flat.hp) * (1 + pct.hp / 100)),
      atk: Math.round((h.base.atk * r * g + flat.atk) * (1 + pct.atk / 100)),
      def: Math.round((h.base.def * r * g + flat.def) * (1 + pct.def / 100)),
      spd: Math.round((h.base.spd + flat.spd) * (1 + pct.spd / 100)),
      crit: Math.min(100, Math.round(h.base.crit + flat.crit)),
      sets: bonuses, setsPart: part
    };
  };
  C.power = function (st) { return Math.round(st.hp * 0.09 + st.atk * 1.0 + st.def * 0.9 + st.spd * 1.6 + st.crit * 2.5); };
  C.heroSpec = function (heroId, level, items, rank) {
    var h = D.heroes[heroId];
    return { id: heroId, name: h.name, side: 'hero', level: level, stats: C.heroStats(heroId, level, items, rank), skills: h.skills, passive: h.passive, age: h.age || null, boss: false };
  };
  C.enemySpec = function (id, lvl, tune) {
    var e = D.enemies[id], g = D.growth(lvl), th = tune ? tune[0] : 1, ta = tune ? tune[1] : 1;
    return { id: id, name: e.name, side: 'enemy', level: lvl, boss: e.boss, enrage: e.enrage || null, skills: e.skills, passive: null,
      stats: { hp: Math.round(e.base.hp * g * th), atk: Math.round(e.base.atk * g * ta), def: Math.round(e.base.def * g), spd: e.base.spd, crit: e.base.crit } };
  };
  C.stageWaves = function (stage) {
    return stage.waves.map(function (w) { return w.map(function (u) { return C.enemySpec(u.id, u.lvl, stage.tune); }); });
  };

  /* ---------- The fight ---------- */
  E.create = function (cfg) {
    var rnd = W.rng(cfg.seed || 1);
    var b = { heroes: [], enemies: [], wave: -1, waveCount: cfg.waves.length, over: null, turns: 0, cur: null, deaths: 0 };
    var uid = 1, ev = [];

    function mk(spec, slot) {
      return { uid: uid++, id: spec.id, name: spec.name, side: spec.side, level: spec.level, boss: !!spec.boss, slot: slot,
        max: spec.stats.hp, hp: spec.stats.hp, atk: spec.stats.atk, def: spec.stats.def, spd: spec.stats.spd, crit: spec.stats.crit,
        skills: spec.skills, cds: spec.skills.map(function () { return 0; }), passive: spec.passive || null, age: spec.age || null,
        enrage: spec.enrage || null, enraged: false, fx: [], tm: 0, alive: true,
        /* what this fighter did, for the report after the fight; nothing in the fight reads it */
        st: { dealt: 0, taken: 0, blocked: 0, healed: 0, kills: 0, best: 0, bestBy: '', skills: 0, fx: 0 } };
    }
    b.heroes = cfg.heroes.map(function (s, i) { return mk(s, i); });

    function allies(u) { return (u.side === 'hero' ? b.heroes : b.enemies).filter(function (x) { return x.alive; }); }
    function foes(u) { return (u.side === 'hero' ? b.enemies : b.heroes).filter(function (x) { return x.alive; }); }
    function has(u, id) { for (var i = 0; i < u.fx.length; i++) if (u.fx[i].id === id) return u.fx[i]; return null; }
    function val(u, id) { return has(u, id) ? D.fx[id].val : 0; }
    function effSpd(u) { return Math.max(10, u.spd * (1 + val(u, 'spdUp') - val(u, 'spdDown'))); }
    function effAtk(u) {
      var a = u.atk * (1 + val(u, 'atkUp') - val(u, 'atkDown'));
      if (u.side === 'hero') { for (var i = 0; i < b.heroes.length; i++) { var h = b.heroes[i]; if (h.alive && h.passive && h.passive.id === 'aura') { a *= 1 + h.passive.atk; break; } } }
      if (u.enraged) a *= 1 + u.enrage.atk;
      return a;
    }
    function effDef(u) { return u.def * (1 + val(u, 'defUp') - val(u, 'defDown')); }
    b.effAtk = effAtk; b.effDef = effDef; b.effSpd = effSpd; b.has = has;

    function unitOf(id) {
      var i; if (!id) return null;
      for (i = 0; i < b.heroes.length; i++) if (b.heroes[i].uid === id) return b.heroes[i];
      for (i = 0; i < b.enemies.length; i++) if (b.enemies[i].uid === id) return b.enemies[i];
      return null;
    }
    function removeFx(u, id) {
      for (var i = u.fx.length - 1; i >= 0; i--) if (u.fx[i].id === id) { u.fx.splice(i, 1); ev.push({ t: 'unbuff', uid: u.uid, id: id }); }
    }
    function kill(u) {
      u.alive = false; u.hp = 0; u.fx = []; u.tm = 0;
      if (u.side === 'hero') b.deaths++;
      ev.push({ t: 'death', uid: u.uid });
    }
    function checkEnrage(u) {
      if (u.alive && u.enrage && !u.enraged && u.hp / u.max < u.enrage.below) { u.enraged = true; ev.push({ t: 'enrage', uid: u.uid }); }
    }
    function lowest(list) { var best = null; list.forEach(function (x) { if (!best || x.hp / x.max < best.hp / best.max) best = x; }); return best; }

    function damage(u, t, f, ctx) {
      var base = f.scale === 'def' ? effDef(u) : effAtk(u);
      var raw = base * f.m;
      if (u.passive) {
        if (u.passive.id === 'rage') raw *= 1 + u.passive.per * Math.floor((1 - u.hp / u.max) * 10);
        if (u.passive.id === 'bloodScent' && has(t, 'bleed')) raw *= 1 + u.passive.bonus;
      }
      if (f.low && t.hp / t.max < 0.5) raw *= 1 + f.low;
      var def = effDef(t) * (1 - (f.pierce || 0));
      var K = 150 * D.growth(u.level);
      var dmg = raw * K / (K + def);
      var crit = rnd() < u.crit / 100;
      if (crit) dmg *= 1.5;
      dmg *= 0.94 + rnd() * 0.12;
      if (has(t, 'mark')) dmg *= 1 + D.fx.mark.val;
      var open = dmg * (K + def) / K;   /* the same hit against no Defense, for the report only */
      if (t.passive && t.passive.id === 'bulwark') dmg *= 1 - t.passive.reduce;
      dmg = Math.max(1, Math.round(dmg));
      var sh = has(t, 'shield'), absorbed = 0;
      if (sh) {
        absorbed = Math.min(sh.amount, dmg); sh.amount -= absorbed; dmg -= absorbed;
        var giver = unitOf(sh.src); if (giver) giver.st.healed += absorbed;
        if (sh.amount <= 0) removeFx(t, 'shield');
      }
      var was = t.hp;
      t.hp = Math.max(0, t.hp - dmg);
      u.st.dealt += was - t.hp; t.st.taken += was - t.hp; t.st.blocked += Math.max(0, Math.round(open) - dmg);
      if (was - t.hp > u.st.best) { u.st.best = was - t.hp; u.st.bestBy = ctx && ctx.sk ? ctx.sk.name : ''; }
      if (u.side === 'enemy') { b.hurt = b.hurt || {}; b.hurt[u.name] = (b.hurt[u.name] || 0) + (was - t.hp); }
      ev.push({ t: 'dmg', uid: t.uid, src: u.uid, amount: dmg, absorbed: absorbed, crit: crit, hp: t.hp });
      if (f.steal && dmg > 0 && u.alive) heal(u, u, dmg * f.steal);
      if (t.hp <= 0) {
        kill(t); u.st.kills++; if (ctx && t === ctx.primary) ctx.killed = true;
        /* The Age passive: a Viking who defeats an enemy takes their next turn sooner. */
        var ap = u.alive && u.age && D.ages[u.age] ? D.ages[u.age].passive : null;
        if (ap && ap.id === 'raid' && !(ctx && ctx.raid)) { if (ctx) ctx.raid = true; u.tm = Math.min(1, u.tm + ap.tm); ev.push({ t: 'tm', uid: u.uid, v: ap.tm, age: u.age }); }
      }
      else checkEnrage(t);
    }
    function heal(u, t, amount, by) {
      if (!t.alive) return;
      if (u.passive && u.passive.id === 'herbLore' && t.hp / t.max < 0.5) amount *= 1 + u.passive.bonus;
      if (has(t, 'burn')) amount *= 0.5;
      amount = Math.max(1, Math.round(amount));
      var before = t.hp; t.hp = Math.min(t.max, t.hp + amount);
      (by || u).st.healed += t.hp - before;
      ev.push({ t: 'heal', uid: t.uid, amount: t.hp - before, hp: t.hp });
    }
    function addFx(u, t, f, good) {
      if (!t.alive) return;
      var turns = f.turns + (good && u.passive && u.passive.id === 'verse' ? 1 : 0);
      var cur = has(t, f.id);
      var entry = cur || { id: f.id, turns: 0 };
      entry.turns = Math.max(entry.turns, turns);
      entry.fresh = (t === b.cur);
      var amt = f.id === 'shield' ? Math.round(f.pctHp ? u.max * f.pctHp : effAtk(u) * (f.m || 1)) : 0;
      /* who gave it, so the report can credit them. A shield no larger than what is left of the one already up changes
         nothing, so the credit stays with whoever gave that one. */
      if (f.id !== 'shield' || !cur || amt > cur.amount) {
        entry.src = u.uid;
        entry.foe = u.side === 'enemy' ? u.name : '';   /* an enemy's name outlasts its wave; its uid does not */
      }
      if (f.id === 'shield') entry.amount = Math.max(entry.amount || 0, amt);
      if (!cur) t.fx.push(entry);
      if (!good && u.side !== t.side) u.st.fx++;
      ev.push({ t: 'buff', uid: t.uid, id: f.id, turns: entry.turns, good: good, amount: entry.amount || 0 });
    }
    function hostileTargets(u, sk, f, ctx) {
      var to = f.to || (sk.target === 'all' ? 'all' : 'target'), fs = foes(u);
      if (to === 'all') return fs;
      if (to === 'others') return fs.filter(function (x) { return x !== ctx.primary; });
      if (to === 'random') { var out = []; for (var i = 0; i < (f.n || 1); i++) out.push(null); return out; }
      return ctx.primary && ctx.primary.alive ? [ctx.primary] : [];
    }
    function friendlyTargets(u, sk, f, ctx) {
      var to = f.to || (sk.target === 'self' ? 'self' : sk.target === 'allies' ? 'allies' : 'lowest'), as = allies(u);
      if (to === 'self') return u.alive ? [u] : [];
      if (to === 'allies') return as;
      /* the most wounded ally is picked once for one use of a skill, so its heal and its cleanse reach the same ally */
      if (!ctx.low || !ctx.low.alive) ctx.low = lowest(as);
      return ctx.low ? [ctx.low] : [];
    }
    function runFx(u, sk, list, ctx) {
      for (var i = 0; i < list.length; i++) {
        var f = list[i];
        if (b.over) return;
        if (f.k === 'dmg') {
          var ts = hostileTargets(u, sk, f, ctx), hits = f.hits || 1;
          for (var j = 0; j < ts.length; j++) {
            var t = ts[j];
            if (t === null) { var fs = foes(u); if (!fs.length) break; t = fs[Math.floor(rnd() * fs.length)]; }
            for (var h = 0; h < hits; h++) { if (!t.alive || !u.alive) break; damage(u, t, f, ctx); }
          }
        } else if (f.k === 'heal') {
          friendlyTargets(u, sk, f, ctx).forEach(function (t) { heal(u, t, f.m ? effAtk(u) * f.m : t.max * f.pct); });
        } else if (f.k === 'buff') {
          friendlyTargets(u, sk, f, ctx).forEach(function (t) { addFx(u, t, f, true); });
        } else if (f.k === 'debuff') {
          hostileTargets(u, sk, f, ctx).forEach(function (t) {
            if (!t || !t.alive) return;
            if (rnd() >= (f.chance == null ? 1 : f.chance)) return;
            if ((t.boss && D.fx[f.id].skip) || (f.id === 'defDown' && t.passive && t.passive.id === 'tempered')) { ev.push({ t: 'resist', uid: t.uid, id: f.id }); return; }
            addFx(u, t, f, false);
          });
        } else if (f.k === 'tm') {
          var list2 = f.to === 'self' ? [u] : f.to === 'allies' ? allies(u) : f.to === 'all' ? foes(u) : (ctx.primary && ctx.primary.alive ? [ctx.primary] : []);
          list2.forEach(function (t) {
            if (f.v < 0 && t.boss) { ev.push({ t: 'resist', uid: t.uid, id: 'tm' }); return; }
            t.tm = Math.max(0, Math.min(1, t.tm + f.v));
            ev.push({ t: 'tm', uid: t.uid, v: f.v });
          });
        } else if (f.k === 'cleanse') {
          friendlyTargets(u, sk, f, ctx).forEach(function (t) {
            var n = f.n || 1;
            for (var q = t.fx.length - 1; q >= 0 && n > 0; q--) if (!D.fx[t.fx[q].id].good) { var id = t.fx[q].id; t.fx.splice(q, 1); n--; ev.push({ t: 'unbuff', uid: t.uid, id: id, cleansed: true }); }
          });
        } else if (f.k === 'strip') {
          hostileTargets(u, sk, f, ctx).forEach(function (t) {
            if (!t) return; var n = f.n || 1;
            for (var q = t.fx.length - 1; q >= 0 && n > 0; q--) if (D.fx[t.fx[q].id].good) { var id = t.fx[q].id; t.fx.splice(q, 1); n--; ev.push({ t: 'unbuff', uid: t.uid, id: id, stripped: true }); }
          });
        } else if (f.k === 'onKill') {
          if (ctx.killed) runFx(u, sk, f.fx, ctx);
        }
      }
    }

    function loadWave() {
      b.wave++;
      b.enemies = cfg.waves[b.wave].map(function (s, i) { var e = mk(s, i); e.tm = rnd() * 0.25; return e; });
      ev.push({ t: 'wave', index: b.wave, count: b.waveCount, enemies: b.enemies.map(function (e) { return e.uid; }) });
    }
    function checkEnd() {
      if (b.over) return true;
      if (!b.heroes.some(function (h) { return h.alive; })) { b.over = 'lose'; ev.push({ t: 'end', win: false }); return true; }
      if (!b.enemies.some(function (e) { return e.alive; })) {
        if (b.wave + 1 < b.waveCount) { loadWave(); return false; }
        b.over = 'win'; ev.push({ t: 'end', win: true }); return true;
      }
      return false;
    }
    function endTurn(u) {
      if (u.alive) {
        for (var i = u.fx.length - 1; i >= 0; i--) {
          var f = u.fx[i];
          if (f.fresh) { f.fresh = false; continue; }
          f.turns--;
          if (f.turns <= 0) { u.fx.splice(i, 1); ev.push({ t: 'unbuff', uid: u.uid, id: f.id }); }
        }
      }
      b.cur = null; b.turns++;
    }
    function pickNext() {
      var all = b.heroes.concat(b.enemies).filter(function (x) { return x.alive; });
      var best = null, bt = Infinity;
      all.forEach(function (x) {
        var t = (1 - x.tm) / effSpd(x);
        if (t < bt - 1e-9 || (Math.abs(t - bt) < 1e-9 && best && effSpd(x) > effSpd(best))) { bt = t; best = x; }
      });
      if (bt > 0) all.forEach(function (x) { x.tm += effSpd(x) * bt; });
      best.tm = Math.max(best.tm, 1);
      return best;
    }

    /* Start the fight. Returns the opening events. */
    b.begin = function () {
      ev = [];
      b.heroes.forEach(function (h) { if (h.passive && h.passive.id === 'foresight') b.heroes.forEach(function (a) { a.tm = Math.min(0.9, a.tm + h.passive.tm); }); });
      loadWave();
      return ev;
    };
    /* Move time forward to the next fighter who gets to choose an action. Returns { events, actor } (actor is null when the fight is over). */
    b.advance = function () {
      ev = [];
      var guard = 0;
      while (!b.over && guard++ < 200) {
        var u = pickNext();
        b.cur = u;
        u.tm -= 1;
        ev.push({ t: 'turn', uid: u.uid });
        /* harms that tick */
        for (var i = 0; i < u.fx.length && u.alive; i++) {
          var def = D.fx[u.fx[i].id];
          if (def.dot) {
            var d = Math.max(1, Math.round(u.max * (u.boss ? def.boss : def.val))), was = u.hp, by = unitOf(u.fx[i].src);
            u.hp = Math.max(0, u.hp - d);
            u.st.taken += was - u.hp; if (by) by.st.dealt += was - u.hp;
            var foe = by ? (by.side === 'enemy' ? by.name : '') : (u.fx[i].foe || '');   /* by is null once that enemy's wave is cleared */
            if (foe && u.side !== 'enemy') { b.hurt = b.hurt || {}; b.hurt[foe] = (b.hurt[foe] || 0) + (was - u.hp); }
            ev.push({ t: 'dmg', uid: u.uid, src: 0, amount: d, absorbed: 0, crit: false, hp: u.hp, dot: u.fx[i].id });
            if (u.hp <= 0) { kill(u); if (by) by.st.kills++; }
          }
        }
        if (u.alive) checkEnrage(u);
        if (u.alive && has(u, 'regen')) heal(u, u, u.max * D.fx.regen.val, unitOf(has(u, 'regen').src));
        if (!u.alive) { b.cur = null; if (checkEnd()) break; continue; }
        for (var c = 0; c < u.cds.length; c++) if (u.cds[c] > 0) u.cds[c]--;
        var skip = null;
        for (var s = 0; s < u.fx.length; s++) if (D.fx[u.fx[s].id].skip) { skip = u.fx[s].id; break; }
        if (skip) { ev.push({ t: 'skip', uid: u.uid, id: skip }); endTurn(u); continue; }
        return { events: ev, actor: u };
      }
      return { events: ev, actor: null };
    };
    b.usable = function (u, idx) { return !!u.skills[idx] && u.cds[idx] === 0; };
    /* Who a single-target skill may be aimed at (a taunting enemy must be chosen). */
    b.validTargets = function (u, idx) {
      var sk = u.skills[idx];
      if (!sk || sk.target !== 'enemy') return [];
      var fs = foes(u), ts = fs.filter(function (x) { return has(x, 'taunt'); });
      return (ts.length ? ts : fs).map(function (x) { return x.uid; });
    };
    function byUid(id) { var all = b.heroes.concat(b.enemies); for (var i = 0; i < all.length; i++) if (all[i].uid === id) return all[i]; return null; }
    b.unit = byUid;
    /* The computer's choice for this fighter (used for enemies and for Auto). */
    b.auto = function (u) {
      var idx = 0, as = allies(u);
      for (var i = u.skills.length - 1; i >= 1; i--) {
        if (u.cds[i] !== 0) continue;
        var sk = u.skills[i], f0 = sk.fx[0], ok = true;
        var onlyHelp = sk.fx.every(function (f) { return f.k === 'heal' || f.k === 'buff' || f.k === 'cleanse' || (f.k === 'tm' && f.v > 0); });
        if (onlyHelp) {
          var hasHeal = sk.fx.some(function (f) { return f.k === 'heal'; });
          if (hasHeal) {
            var low = lowest(as), avg = as.reduce(function (a, x) { return a + x.hp / x.max; }, 0) / as.length;
            ok = sk.target === 'allies' ? (avg < 0.8 || low.hp / low.max < 0.55) : low.hp / low.max < 0.7;
          } else if (f0.k === 'buff') {
            var tgt = (f0.to || sk.target) === 'self' ? [u] : as;
            ok = tgt.some(function (x) { return !has(x, f0.id); });
            if (f0.id === 'taunt' && as.length < 2) ok = false;
          }
        }
        if (ok) { idx = i; break; }
      }
      var target = null, ts = b.validTargets(u, idx);
      if (ts.length) {
        var units = ts.map(byUid);
        if (u.side === 'hero') { units.sort(function (a, c) { return a.hp - c.hp; }); target = units[0].uid; }
        else if (rnd() < 0.55) { target = lowest(units).uid; }
        else target = units[Math.floor(rnd() * units.length)].uid;
      }
      return { skill: idx, target: target };
    };
    /* The current fighter uses a skill. Returns the events. */
    b.act = function (idx, targetUid) {
      ev = [];
      var u = b.cur; if (!u || b.over) return ev;
      if (!b.usable(u, idx)) idx = 0;
      var sk = u.skills[idx], primary = null;
      if (sk.target === 'enemy') {
        var ts = b.validTargets(u, idx);
        if (ts.indexOf(targetUid) < 0) targetUid = ts[0];
        primary = byUid(targetUid);
      }
      u.cds[idx] = sk.cd;
      ev.push({ t: 'skill', uid: u.uid, idx: idx, id: sk.id, name: sk.name, kind: sk.kind, target: primary ? primary.uid : null, area: sk.target });
      var ctx = { primary: primary, killed: false, sk: sk };
      if (idx > 0) u.st.skills++;
      runFx(u, sk, sk.fx, ctx);
      endTurn(u);
      checkEnd();
      return ev;
    };
    b.snapshot = function (u) {
      return { uid: u.uid, id: u.id, name: u.name, side: u.side, level: u.level, boss: u.boss, slot: u.slot, hp: u.hp, max: u.max, alive: u.alive, tm: u.tm,
        shield: has(u, 'shield') ? has(u, 'shield').amount : 0, enraged: u.enraged, cds: u.cds.slice(),
        fx: u.fx.map(function (f) { return { id: f.id, turns: f.turns }; }) };
    };
    b.result = function () {
      var alive = b.heroes.filter(function (h) { return h.alive; }).length, left = 0, full = 0;
      b.enemies.forEach(function (e) { left += Math.max(0, e.hp); full += e.max; });
      return { win: b.over === 'win', heroCount: b.heroes.length, alive: alive, fell: b.heroes.length - alive, turns: b.turns,
        wave: b.wave + 1, waves: b.waveCount, foeLeft: full ? left / full : 0,
        stars: b.over === 'win' ? (alive === b.heroes.length ? 3 : alive === b.heroes.length - 1 ? 2 : 1) : 0,
        stats: b.heroes.map(function (h) { return { id: h.id, alive: h.alive, dealt: h.st.dealt, taken: h.st.taken, blocked: h.st.blocked, healed: h.st.healed, kills: h.st.kills, best: h.st.best, bestBy: h.st.bestBy, skills: h.st.skills, fx: h.st.fx }; }),
        /* the kind of enemy that took the most health off the team, for the report only */
        worst: (function () { var k, i, top = null, all = 0, m = b.hurt || {}; for (k in m) if (top === null || m[k] > m[top]) top = k; for (i = 0; i < b.heroes.length; i++) all += b.heroes[i].st.taken;   /* a share of everything the team took */
          return top !== null && m[top] > 0 && all > 0 ? { name: top, dealt: m[top], share: Math.min(1, m[top] / all) } : null; })() };
    };
    return b;
  };

  /* Play a whole fight on Auto (for the balance checks). */
  E.run = function (cfg) {
    var b = E.create(cfg); b.begin();
    var guard = 0;
    while (!b.over && guard++ < 1500) {
      var a = b.advance(); if (!a.actor) break;
      var c = b.auto(a.actor); b.act(c.skill, c.target);
    }
    var r = b.result(); if (!b.over) r.win = false, r.stars = 0, r.timeout = true;
    return r;
  };
})();
