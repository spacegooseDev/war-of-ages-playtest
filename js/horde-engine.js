/* War of Ages web tester: the rules of Horde Defense. No drawing, so it also runs in Node for the balance checks.
   A fight: heroes behind a gate, a horde walking down one road. Places on the road are (d, s): d is how far up the
   road (0 the wall, 1 the far end), s is across it (-1 to 1). The fight moves in small steps of time. */
(function () {
  var root = typeof window !== 'undefined' ? window : globalThis;
  var W = root.WOA, D = W.D, HD = D.horde;
  var H = W.Horde = {};
  var SS = 0.15;      /* one unit across the road, measured in road lengths, for circles */
  var GAP = 0.034;    /* the room one enemy takes in the press at the wall */
  var WALL = 0.022;   /* where the front rank stands */

  H.ref = function (lvl) { return 100 * D.growth(lvl); };
  /* One hero for a fight, from their numbers in the main game. */
  H.heroSpec = function (id, stats, lvl) {
    var d = D.heroes[id];
    return { id: id, name: d.name, role: d.role, weapon: HD.heroWeapon[id] || 'blade', atk: stats.atk, hp: stats.hp, def: stats.def, crit: stats.crit || 0, lvl: lvl || 1,
      aura: d.passive && d.passive.id === 'aura' ? (d.passive.atk || 0) : 0 };
  };
  function ev(h, t, o) { if (h.quiet) return; o = o || {}; o.t = t; h.events.push(o); }
  function dist(d1, s1, d2, s2) { var a = d1 - d2, b = (s1 - s2) * SS; return Math.sqrt(a * a + b * b); }
  function alive(f) { return !f.dead; }

  /* o: { stage, heroes: [heroSpec], defs: { key: level }, gate: level, seed, auto: null|'smart'|'random', quiet } */
  H.create = function (o) {
    var st = o.stage, rnd = W.rng(o.seed || 1), n = o.heroes.length, aura = 0, lv = 0, i;
    var h = { stage: st, t: 0, over: null, events: [], quiet: !!o.quiet, auto: o.auto || null, focus: 0, uid: 0, rnd: rnd,
      foes: [], shots: [], zones: [], band: null, bandN: 0, kills: 0, total: st.total, dmg: {}, defs: {}, defList: [], vuln: 0, tick: 0 };
    o.heroes.forEach(function (s) { aura = Math.max(aura, s.aura || 0); lv += s.lvl; });
    h.heroes = o.heroes.map(function (s, i) {
      var home = n === 1 ? 0 : -0.72 + 1.44 * i / (n - 1);
      return { i: i, id: s.id, name: s.name, role: s.role, weapon: s.weapon, wp: HD.weapons[s.weapon], atk: s.atk * (1 + aura), def: s.def, crit: s.crit / 100,
        lvl: 1, s: home, home: home, cd: 0.5 + 0.3 * i, target: 0, busy: 0, atkT: -9, atkDur: 0.7, charge: 0.5, on: 0, spec: HD.roles[s.role].special, melee: s.weapon === 'blade' || s.weapon === 'spear' };
    });
    var hp = 0;
    o.heroes.forEach(function (s) { hp += s.hp * (s.role === 'defense' ? HD.gateShare.defense : HD.gateShare.other); });
    hp = Math.round(hp * (1 + HD.gateStep * (o.gate || 0)));
    h.gate = { hp: hp, max: hp, hold: 0, cut: 0 };
    h.ref = H.ref(st.lvl); h.power = 1.3 * H.ref(lv / n);
    var first = { volley: 2.5, fire: 4.5, javelin: 3.2, thunder: 5.5, ditch: 0.5, frost: 0 };
    HD.defOrder.forEach(function (k) {
      var L = o.defs && o.defs[k]; if (!L) return;
      var x = { key: k, def: HD.defs[k], lvl: L, i: L - 1, cd: first[k], fired: -9 };
      h.defs[k] = x; h.defList.push(x);
      if (k === 'frost') h.vuln = x.def.vuln[x.i];
    });
    /* who comes, and when */
    h.queue = [];
    st.waves.forEach(function (w) {
      for (var j = 0; j < w[2]; j++) h.queue.push({ t: w[0] + (w[2] > 1 ? w[3] * j / (w[2] - 1) : 0) + rnd() * 0.4, kind: w[1] });
    });
    h.queue.sort(function (a, b) { return a.t - b.t; });
    h.qi = 0; h.lastLane = -1;
    h.bandAt = []; for (i = 0; i < st.bands; i++) h.bandAt.push(4 + i * (st.last - 4) / st.bands); h.bi = 0;
    h.step = function (dt) { step(h, dt); };
    h.pick = function (side) { return pick(h, side); };
    h.special = function (i) { return special(h, i); };
    h.setFocus = function (uid) { h.focus = uid || 0; };
    h.result = function () { return result(h); };
    h.gateArmor = function () { return gateArmor(h); };
    h.left = function () { return h.total - h.kills; };
    return h;
  };

  function gateArmor(h) {
    var a = 0;
    h.heroes.forEach(function (x) { a += x.def * (x.role === 'defense' ? HD.gateArmor.defense * (1 + 0.2 * (x.lvl - 1)) : HD.gateArmor.other); });
    return a;
  }
  function spawn(h, q) {
    var K = HD.kinds[q.kind], r = h.rnd, tough = h.stage.tough || 1, lane;
    if (K.boss) lane = 3; else { do { lane = Math.floor(r() * HD.lanes); } while (lane === h.lastLane); h.lastLane = lane; }
    var f = { uid: ++h.uid, kind: q.kind, K: K, look: h.stage.types[K.look], lane: lane, s: -0.9 + 1.8 * lane / (HD.lanes - 1) + (r() - 0.5) * 0.1, d: 1 + r() * 0.03,
      size: K.size, boss: !!K.boss, hp: K.hp * h.ref * tough, armor: K.armor * h.ref, dmg: K.dmg * h.ref * Math.sqrt(tough), every: K.every, cd: K.every * (0.3 + r() * 0.5), swing: 0, atkT: -9,
      v: 1 / K.spd, stand: K.stand ? K.stand + (r() - 0.5) * 0.08 : 0, slow: 0, slowT: 0, stun: 0, ward: 0, stopped: false, rank: 9, incoming: 0, claim: 0, walk: r(), dead: false };
    f.max = f.hp;
    h.foes.push(f);
    ev(h, 'spawn', { uid: f.uid, kind: q.kind });
  }
  function die(h, f, src) {
    if (f.dead) return;
    f.dead = true; f.hp = 0; h.kills++;
    if (h.focus === f.uid) h.focus = 0;
    ev(h, 'die', { uid: f.uid, src: src });
  }
  /* raw damage against armour, a seer's ward and the frost rune's chill */
  function hurt(h, f, raw, pierce, src, crit, kind) {
    if (f.dead) return 0;
    var dmg = Math.max(raw * 0.2, raw - f.armor * (1 - pierce));
    if (f.ward) dmg *= 1 - f.ward;
    if (f.slow > 0 && h.vuln) dmg *= 1 + h.vuln;
    if (dmg > f.hp) dmg = f.hp;
    f.hp -= dmg; h.dmg[src] = (h.dmg[src] || 0) + dmg;
    ev(h, 'hit', { uid: f.uid, dmg: dmg, crit: !!crit, src: src, kind: kind, blocked: f.armor > 0 && pierce < 0.4 });
    if (f.hp <= 0.5) die(h, f, src);
    return dmg;
  }
  function estimate(f, raw, pierce) { return Math.max(raw * 0.2, raw - f.armor * (1 - pierce)) * (1 - (f.ward || 0)); }
  function byUid(h, uid) { for (var i = 0; i < h.foes.length; i++) if (h.foes[i].uid === uid) return h.foes[i]; return null; }
  function nearest(h, d, s, max, skip) {
    var best = null, bd = max;
    for (var i = 0; i < h.foes.length; i++) { var f = h.foes[i]; if (f.dead || (skip && skip.indexOf(f) >= 0)) continue; var x = dist(f.d, f.s, d, s); if (x <= bd) { bd = x; best = f; } }
    return best;
  }

  /* ---------- heroes ---------- */
  function reachOf(x) { return x.wp.reach * (x.weapon === 'spear' && x.lvl >= 5 ? 1.5 : 1); }
  function everyOf(x) { return x.wp.every * (1 - HD.lvlSpeed * (x.lvl - 1)) / (x.on > 0 && x.spec.id === 'fury' ? 2 : 1); }
  function rawOf(x, crit) { return x.atk * x.wp.dmg * (1 + HD.lvlDmg * (x.lvl - 1)) * (crit ? (x.wp.critMul || 1.5) : 1); }
  function score(h, x, f) {
    var sc;
    if (x.melee) sc = Math.abs(f.s - x.s) + 0.55 * f.claim + f.d * 2;
    else {
      sc = f.d + (f.K.ward ? -0.3 : 0);
      if (x.weapon === 'bow' && f.armor > 0) sc += 0.45;
      if (x.weapon === 'axes' && f.armor > 0) sc -= 0.25;
      if (f.hp - f.incoming <= 0) sc += 5;
    }
    if (f.uid === h.focus) sc -= 100;
    return sc;
  }
  function pickTargets(h, x, n) {
    var reach = reachOf(x), list = [];
    for (var i = 0; i < h.foes.length; i++) { var f = h.foes[i]; if (!f.dead && f.d <= reach) list.push([score(h, x, f), f]); }
    list.sort(function (a, b) { return a[0] - b[0]; });
    return list.slice(0, n).map(function (p) { return p[1]; });
  }
  function heroes(h, dt) {
    var i, x, f;
    for (i = 0; i < h.foes.length; i++) h.foes[i].claim = 0;
    for (i = 0; i < h.heroes.length; i++) {
      x = h.heroes[i];
      if (x.on > 0) x.on -= dt; else if (x.charge < 1) x.charge = Math.min(1, x.charge + dt / x.spec.every);
      x.cd -= dt; if (x.busy > 0) x.busy -= dt;
      f = x.target ? byUid(h, x.target) : null;
      if (f && (f.dead || f.d > reachOf(x) || (h.focus && h.focus !== f.uid && x.cd <= 0))) f = null;
      if (!f && x.busy <= 0) { f = pickTargets(h, x, 1)[0] || null; }
      x.target = f ? f.uid : 0;
      if (!f) { if (x.melee && x.busy <= 0) { var back = x.home - x.s; x.s += Math.max(-0.8 * dt, Math.min(0.8 * dt, back)); } continue; }
      if (x.melee) {
        f.claim++;
        var gap = f.s - x.s;
        if (Math.abs(gap) > 0.3 && x.busy <= 0) { x.s += (gap > 0 ? 1 : -1) * Math.min(Math.abs(gap) - 0.25, 1.8 * dt); continue; }
      }
      if (x.cd > 0 || x.busy > 0) continue;
      attack(h, x, f);
    }
  }
  function attack(h, x, f) {
    var every = everyOf(x), dur = Math.min(0.7, every * 0.9), wind = dur * 0.457, wp = x.wp, shots = 1, targets = [f];
    x.cd = every; x.busy = wind; x.atkT = h.t; x.atkDur = dur;
    if (x.weapon === 'bow') {
      shots = x.lvl >= 5 ? 3 : x.lvl >= 3 ? 2 : 1;
      if (shots > 1) { targets = pickTargets(h, x, shots); if (targets.indexOf(f) < 0) targets[0] = f; while (targets.length < shots) targets.push(f); }
    }
    var uids = [], fly = 0;
    for (var k = 0; k < shots; k++) {
      var t = targets[k], crit = h.rnd() < x.crit, raw = rawOf(x, crit);
      fly = wp.fly ? 0.1 + wp.fly * t.d : 0;
      t.incoming += estimate(t, raw, wp.pierce);
      h.shots.push({ due: h.t + wind + fly, hero: x.i, uid: t.uid, raw: raw, crit: crit, d: t.d, s: t.s, est: estimate(t, raw, wp.pierce) });
      uids.push(t.uid);
    }
    ev(h, 'atk', { i: x.i, uids: uids, wind: wind, fly: fly, kind: x.weapon });
  }
  function landHero(h, sh) {
    var x = h.heroes[sh.hero], wp = x.wp, src = 'h' + x.i, f = byUid(h, sh.uid), i, n, list, hit;
    if (f) f.incoming = Math.max(0, f.incoming - sh.est);
    if (!f || f.dead) { if (x.melee) return; f = nearest(h, sh.d, sh.s, 0.09); if (!f) { ev(h, 'miss', { d: sh.d, s: sh.s, kind: x.weapon }); return; } }
    var d0 = f.d, s0 = f.s;
    if (x.weapon === 'spell') {
      var r = wp.radius * (x.lvl >= 3 ? 1.33 : 1) * (x.lvl >= 5 ? 1.25 : 1);
      ev(h, 'burst', { d: d0, s: s0, r: r, kind: 'spell', i: x.i });
      list = h.foes.filter(function (g) { return !g.dead && dist(g.d, g.s, d0, s0) <= r; });
      for (i = 0; i < list.length; i++) hurt(h, list[i], sh.raw, wp.pierce, src, sh.crit, 'spell');
      return;
    }
    hurt(h, f, sh.raw, wp.pierce, src, sh.crit, x.weapon);
    if (x.weapon === 'blade') {
      n = wp.cleave + (x.lvl >= 3 ? 1 : 0); var reach = reachOf(x) + 0.02;
      list = h.foes.filter(function (g) { return !g.dead && g !== f && g.d <= reach && Math.abs(g.s - s0) <= 0.5; })
        .sort(function (a, b) { return Math.abs(a.s - s0) - Math.abs(b.s - s0); }).slice(0, n);
      for (i = 0; i < list.length; i++) hurt(h, list[i], sh.raw * (x.lvl >= 5 ? 1 : wp.cleaveDmg), wp.pierce, src, false, 'blade');
    } else if (x.weapon === 'spear') {
      n = wp.line + (x.lvl >= 3 ? 1 : 0);
      list = h.foes.filter(function (g) { return !g.dead && g !== f && g.d >= d0 - 0.005 && g.d <= d0 + 0.07 * (n + 1) && Math.abs(g.s - s0) <= 0.28; })
        .sort(function (a, b) { return a.d - b.d; }).slice(0, n);
      for (i = 0; i < list.length; i++) hurt(h, list[i], sh.raw * wp.lineDmg, wp.pierce, src, false, 'spear');
    } else if (x.weapon === 'axes') {
      n = (x.lvl >= 3 ? 1 : 0) + (x.lvl >= 5 ? 1 : 0); hit = [f];
      for (i = 0; i < n; i++) {
        var g = nearest(h, d0, s0, 0.16, hit); if (!g) break;
        ev(h, 'glance', { from: [d0, s0], uid: g.uid });
        hit.push(g); d0 = g.d; s0 = g.s; hurt(h, g, sh.raw * 0.6, wp.pierce, src, false, 'axes');
      }
    }
  }
  function levelUp(h, x) {
    if (x.lvl >= HD.maxHeroLvl) return false;
    x.lvl++; x.charge = Math.min(1, x.charge + 0.25);
    return true;
  }

  /* ---------- the bands that come down the road ---------- */
  function newBand(h) {
    var pool = h.heroes.filter(function (x) { return x.lvl < HD.maxHeroLvl; });
    if (!pool.length) return;
    var a = pool.splice(Math.floor(h.rnd() * pool.length), 1)[0], b = pool.length ? pool[Math.floor(h.rnd() * pool.length)] : null;
    if (b && b.i < a.i) { var sw = a; a = b; b = sw; }
    h.band = { id: ++h.bandN, a: a.i, b: b ? b.i : -1, d: 1, age: 0 };
    ev(h, 'band', { id: h.band.id });
  }
  function pick(h, side) {
    var b = h.band; if (!b || h.over) return false;
    var i = side === 'b' ? b.b : b.a;
    h.band = null;
    if (i < 0) { h.gate.hp = Math.min(h.gate.max, h.gate.hp + 0.1 * h.gate.max); ev(h, 'pick', { i: -1 }); return true; }
    levelUp(h, h.heroes[i]);
    ev(h, 'pick', { i: i, lvl: h.heroes[i].lvl });
    return true;
  }
  /* How much a level is worth to the side that plays itself: a rough guess, good enough for the Auto button and the balance checks. */
  var EFF = {
    blade: { walker: 1.3, runner: 1.1, shield: 0.7, archer: 0.05, seer: 0.05, champion: 0.9, warlord: 0.9 },
    spear: { walker: 1.1, runner: 1.0, shield: 1.0, archer: 0.05, seer: 0.05, champion: 1.0, warlord: 1.0 },
    axes: { walker: 0.8, runner: 0.6, shield: 1.3, archer: 0.9, seer: 1.0, champion: 1.2, warlord: 1.2 },
    bow: { walker: 0.8, runner: 1.0, shield: 0.25, archer: 1.2, seer: 1.3, champion: 0.5, warlord: 0.5 },
    spell: { walker: 1.2, runner: 1.4, shield: 0.6, archer: 1.0, seer: 1.0, champion: 0.4, warlord: 0.4 }
  };
  function worth(h, x) {
    if (x.lvl >= HD.maxHeroLvl) return -1;
    var mix = {}, tot = 0, i, k, e = 0;
    for (i = h.qi; i < h.queue.length; i++) { mix[h.queue[i].kind] = (mix[h.queue[i].kind] || 0) + HD.kinds[h.queue[i].kind].hp; }
    for (i = 0; i < h.foes.length; i++) if (!h.foes[i].dead) mix[h.foes[i].kind] = (mix[h.foes[i].kind] || 0) + h.foes[i].K.hp;
    for (k in mix) { tot += mix[k]; e += mix[k] * EFF[x.weapon][k]; }
    e = tot ? e / tot : 1;
    var v = x.atk * x.wp.dmg / x.wp.every * e * (x.lvl === 2 || x.lvl === 4 ? 2.2 : 1);
    var low = 1 - h.gate.hp / h.gate.max;
    if (x.role === 'support') v += x.atk * 2.4 * low;
    if (x.role === 'defense') v += x.def * 0.8 * (0.3 + 2 * low);
    return v;
  }
  function autoPlay(h) {
    var b = h.band, i, x, n;
    if (b && b.age >= 1.2) {
      if (h.auto === 'random') pick(h, b.b >= 0 && h.rnd() < 0.5 ? 'b' : 'a');
      else pick(h, b.b >= 0 && worth(h, h.heroes[b.b]) > worth(h, h.heroes[b.a]) ? 'b' : 'a');
    }
    if (h.tick % 6) return;
    var atWall = 0, bossNear = false, seer = null;
    for (i = 0; i < h.foes.length; i++) { var f = h.foes[i]; if (f.dead) continue; if (f.stopped && f.rank <= 1 && !f.stand) atWall++; if (f.boss && f.d < 0.25) bossNear = true; if (f.K.ward && f.d < 0.9 && (!seer || f.d < seer.d)) seer = f; }
    if (h.auto === 'smart') h.focus = seer ? seer.uid : (h.focus && byUid(h, h.focus) ? h.focus : 0);
    for (i = 0; i < h.heroes.length; i++) {
      x = h.heroes[i]; if (x.charge < 1) continue;
      if (x.spec.id === 'mend') { if (h.gate.hp <= 0.82 * h.gate.max) special(h, i); }
      else if (x.spec.id === 'hold') { if (atWall >= 4 || (bossNear && atWall >= 1) || (h.gate.hp < 0.5 * h.gate.max && atWall >= 2)) special(h, i); }
      else { n = 0; var reach = reachOf(x); for (var j = 0; j < h.foes.length; j++) if (!h.foes[j].dead && h.foes[j].d <= reach) n++; if (n >= 3 || (bossNear && n >= 1)) special(h, i); }
    }
  }
  function special(h, i) {
    var x = h.heroes[i]; if (!x || x.charge < 1 || h.over) return false;
    var sp = x.spec; x.charge = 0;
    if (sp.id === 'fury') { x.on = sp.dur; x.cd = Math.min(x.cd, 0.1); }
    else if (sp.id === 'hold') { x.on = sp.dur; h.gate.hold = sp.dur; h.gate.cut = sp.cut; }
    else if (sp.id === 'mend') { h.gate.hp = Math.min(h.gate.max, h.gate.hp + sp.heal * h.gate.max); }
    ev(h, 'special', { i: i, id: sp.id });
    return true;
  }

  /* ---------- the horde ---------- */
  function hitGate(h, f) {
    var g = h.gate, dmg = Math.max(f.dmg * 0.3, f.dmg - gateArmor(h));
    if (g.hold > 0) dmg *= 1 - g.cut;
    g.hp -= dmg;
    ev(h, 'gate', { uid: f.uid, dmg: dmg, ranged: f.d > 0.2, s: f.s });
  }
  function foes(h, dt) {
    var list = h.foes, i, f, K, anyWall = false, frost = h.defs.frost, ditch = h.defs.ditch;
    for (i = 0; i < list.length; i++) if (!list[i].dead && !list[i].stand) { anyWall = true; break; }
    /* wards */
    var seers = [];
    for (i = 0; i < list.length; i++) { f = list[i]; f.ward = 0; if (!f.dead && f.K.ward && f.stun <= 0) seers.push(f); }
    if (seers.length) for (i = 0; i < list.length; i++) {
      f = list[i]; if (f.dead || f.K.ward) continue;
      for (var j = 0; j < seers.length; j++) if (Math.abs(seers[j].d - f.d) <= seers[j].K.wardRange) { f.ward = seers[j].K.ward; break; }
    }
    /* the press at the wall: nearest first, each lane fills up from the wall */
    list.sort(function (a, b) { return a.d - b.d; });
    var fill = [], rank = [];
    for (i = 0; i < HD.lanes; i++) { fill.push(WALL); rank.push(0); }
    for (i = 0; i < list.length; i++) {
      f = list[i]; if (f.dead) continue; K = f.K;
      if (f.slowT > 0) f.slowT -= dt; else f.slow = 0;
      if (frost && f.d >= frost.def.from && f.d <= frost.def.to) { f.slow = Math.max(f.slow, frost.def.slow[frost.i] * (f.boss ? 0.5 : 1)); f.slowT = frost.def.hold[frost.i]; }
      if (ditch && f.d <= ditch.def.to && ditch.def.slow[ditch.i]) { var ds = ditch.def.slow[ditch.i] * (f.boss ? 0.5 : 1); if (ds > f.slow) { f.slow = ds; f.slowT = Math.max(f.slowT, 0.3); } }
      var stop;
      if (f.stand && anyWall) { stop = f.stand; f.rank = 0; }
      else { stop = fill[f.lane]; f.rank = rank[f.lane]++; fill[f.lane] += GAP * f.size; }
      if (f.stun > 0) { f.stun -= dt; f.stopped = f.d <= stop + 0.002; continue; }
      if (f.swing > 0) {
        f.swing -= dt;
        if (f.swing <= 0) { hitGate(h, f); if (h.gate.hp <= 0) return; }
        continue;
      }
      if (f.d > stop) {
        var step = f.v * (1 - f.slow) * dt;
        f.d = Math.max(stop, f.d - step); f.walk += step * 46 / (f.size || 1);
      }
      f.stopped = f.d <= stop + 0.002;
      if (f.stopped && (f.rank <= 1 || (f.stand && anyWall))) {
        f.cd -= dt;
        if (f.cd <= 0) { f.cd = f.every; f.swing = 0.3; f.atkT = h.t; ev(h, 'foeatk', { uid: f.uid }); }
      }
    }
  }

  /* ---------- the wall's defences ---------- */
  function defences(h, dt) {
    var P = h.power, i, x, f, list, k;
    var live = h.foes.filter(alive);
    for (i = 0; i < h.defList.length; i++) {
      x = h.defList[i]; var df = x.def, L = x.i;
      if (x.key === 'frost') continue;
      x.cd -= dt; if (x.cd > 0) continue;
      if (x.key === 'ditch') {
        x.cd = 0.5;
        for (k = 0; k < live.length; k++) if (!live[k].dead && live[k].d <= df.to) hurt(h, live[k], df.dps[L] * P * 0.5, 0.5, 'ditch', false, 'ditch');
        continue;
      }
      list = live.filter(function (g) { return !g.dead && g.d <= 0.97; });
      if (!list.length) { x.cd = 0.3; continue; }
      x.cd = df.every[L]; x.fired = h.t;
      if (x.key === 'volley') {
        var pool = list.slice(), uids = [];
        for (k = 0; k < df.n[L]; k++) {
          if (!pool.length) pool = list.slice();
          var best = 0, bw = -1;
          for (var q = 0; q < 4 && q < pool.length; q++) { var c = Math.floor(h.rnd() * pool.length), w = (pool[c].armor > 0 ? 0.3 : 1) * (pool[c].stand ? 3 : 1) * (pool[c].hp - pool[c].incoming > 0 ? 1 : 0.2); if (w > bw) { bw = w; best = c; } }
          f = pool.splice(best, 1)[0];
          var raw = df.dmg[L] * P, est = estimate(f, raw, 0);
          f.incoming += est;
          h.shots.push({ due: h.t + 0.55 + h.rnd() * 0.35, def: 'volley', uid: f.uid, raw: raw, pierce: 0, d: f.d, s: f.s, est: est });
          uids.push(f.uid);
        }
        ev(h, 'volley', { uids: uids });
      } else if (x.key === 'fire') {
        var bestF = null, bn = -1, r = df.radius[L];
        for (k = 0; k < list.length; k++) {
          if (list[k].d > 0.92) continue;
          var n = 0; for (var m = 0; m < list.length; m++) if (dist(list[k].d, list[k].s, list[m].d, list[m].s) <= r) n += list[m].armor > 0 ? 1.5 : 1;
          if (n > bn) { bn = n; bestF = list[k]; }
        }
        if (!bestF) { x.cd = 0.3; continue; }
        var lead = Math.max(0.03, bestF.d - bestF.v * (1 - bestF.slow) * (bestF.stopped ? 0 : 0.7));
        h.zones.push({ at: h.t + 0.7, until: h.t + 0.7 + df.dur[L], d: lead, s: bestF.s, r: r, dps: df.dps[L] * P, next: h.t + 0.7 });
        ev(h, 'pot', { d: lead, s: bestF.s, r: r, land: 0.7, dur: df.dur[L] });
      } else if (x.key === 'javelin') {
        var bj = null, bv = -Infinity;
        for (k = 0; k < list.length; k++) { var v = (list[k].hp - list[k].incoming) * (list[k].armor > 0 ? 1.5 : 1) * (list[k].uid === h.focus ? 4 : 1); if (v > bv) { bv = v; bj = list[k]; } }
        var rj = df.dmg[L] * P, ej = estimate(bj, rj, 1);
        bj.incoming += ej;
        h.shots.push({ due: h.t + 0.5, def: 'javelin', uid: bj.uid, raw: rj, pierce: 1, d: bj.d, s: bj.s, est: ej });
        ev(h, 'javelin', { uid: bj.uid, fly: 0.5 });
      } else if (x.key === 'thunder') {
        var bt = null, bs = -1;
        for (k = 0; k < list.length; k++) { var sv = list[k].d + (list[k].K.ward ? 3 : list[k].stand ? 2 : 0) + (list[k].uid === h.focus ? 5 : 0); if (sv > bs) { bs = sv; bt = list[k]; } }
        var struck = [bt], d0 = bt.d, s0 = bt.s, path = [[d0, s0]];
        bt.stun = Math.max(bt.stun, df.stun[L] * (bt.boss ? 0.5 : 1));
        hurt(h, bt, df.dmg[L] * P, 0.5, 'thunder', false, 'thunder');
        for (k = 0; k < df.chain[L]; k++) {
          var g = nearest(h, d0, s0, 0.2, struck); if (!g) break;
          struck.push(g); d0 = g.d; s0 = g.s; path.push([d0, s0]);
          g.stun = Math.max(g.stun, df.stun[L] * 0.5 * (g.boss ? 0.5 : 1));
          hurt(h, g, df.dmg[L] * P * 0.6, 0.5, 'thunder', false, 'thunder');
        }
        ev(h, 'thunder', { path: path });
      }
    }
    /* burning ground */
    for (i = h.zones.length - 1; i >= 0; i--) {
      var z = h.zones[i];
      if (h.t >= z.until) { h.zones.splice(i, 1); continue; }
      if (h.t < z.next) continue;
      z.next += 0.5;
      for (k = 0; k < live.length; k++) if (!live[k].dead && dist(live[k].d, live[k].s, z.d, z.s) <= z.r) hurt(h, live[k], z.dps * 0.5, 1, 'fire', false, 'fire');
    }
  }

  function step(h, dt) {
    if (h.over) return;
    h.t += dt; h.tick++;
    var i, sh, f;
    while (h.qi < h.queue.length && h.queue[h.qi].t <= h.t) spawn(h, h.queue[h.qi++]);
    if (!h.band && h.bi < h.bandAt.length && h.t >= h.bandAt[h.bi]) { h.bi++; newBand(h); }
    if (h.band) {
      h.band.age += dt; h.band.d -= dt * 0.95 / HD.bandTravel;
      if (h.band.d <= 0.05) pick(h, 'a');
    }
    if (h.auto) autoPlay(h);
    foes(h, dt);
    if (h.gate.hp <= 0) { h.gate.hp = 0; h.over = 'lose'; ev(h, 'end', { win: false }); return; }
    heroes(h, dt);
    defences(h, dt);
    for (i = h.shots.length - 1; i >= 0; i--) {
      sh = h.shots[i]; if (sh.due > h.t) continue;
      h.shots.splice(i, 1);
      if (sh.def) {
        f = byUid(h, sh.uid);
        if (f) f.incoming = Math.max(0, f.incoming - sh.est);
        if (!f || f.dead) f = nearest(h, sh.d, sh.s, 0.08);
        if (f) hurt(h, f, sh.raw, sh.pierce, sh.def, false, sh.def); else ev(h, 'miss', { d: sh.d, s: sh.s, kind: sh.def });
      } else landHero(h, sh);
    }
    for (i = h.foes.length - 1; i >= 0; i--) if (h.foes[i].dead) h.foes.splice(i, 1);
    /* the gate: mending, and the Hold Fast special running out */
    var g = h.gate, mend = 0;
    if (g.hold > 0) g.hold -= dt;
    for (i = 0; i < h.heroes.length; i++) if (h.heroes[i].role === 'support') mend += h.heroes[i].atk * HD.mend * (1 + 0.25 * (h.heroes[i].lvl - 1));
    if (mend && g.hp < g.max) g.hp = Math.min(g.max, g.hp + mend * dt);
    if (h.qi >= h.queue.length && !h.foes.length) { h.over = 'win'; ev(h, 'end', { win: true }); }
  }

  function result(h) {
    var g = Math.max(0, h.gate.hp / h.gate.max), win = h.over === 'win', rows = [], t = Math.max(1, h.t);
    h.heroes.forEach(function (x) { var v = h.dmg['h' + x.i] || 0; rows.push({ key: 'h' + x.i, hero: x.id, name: x.name, sub: x.wp.name + ' · level ' + x.lvl, total: v, dps: v / t }); });
    h.defList.forEach(function (x) { if (x.key === 'frost') return; var v = h.dmg[x.key] || 0; rows.push({ key: x.key, def: x.key, name: x.def.name, sub: 'Defence · level ' + x.lvl, total: v, dps: v / t }); });
    rows.sort(function (a, b) { return b.total - a.total; });
    return { win: win, stars: win ? (g >= HD.stars[0] ? 3 : g >= HD.stars[1] ? 2 : 1) : 0, gate: g, time: h.t, rows: rows, kills: h.kills, total: h.total };
  }
  /* Play a whole fight without a screen. Used by the balance checks. */
  H.run = function (o) {
    o.quiet = true; if (!o.auto) o.auto = 'smart';
    var h = H.create(o), dt = 0.05, guard = 0;
    while (!h.over && guard++ < 20 * 400) h.step(dt);
    if (!h.over) h.over = 'lose';
    return h.result();
  };
})();
