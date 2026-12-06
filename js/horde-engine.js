/* War of Ages web tester: the rules of Horde Defense. No drawing, so it also runs in Node for the balance checks.
   A fight: heroes behind a gate, a horde walking down one road. Spots on the road are (d, s): d is how far up the
   road (0 the wall, 1 the far end), s is across it (-1 to 1). The fight moves in small steps of time.
   The wall has five places. A hero guards the stretch of road in front of their place and cannot strike outside it.
   The player sets the places before the fight and moves heroes during it; a hero never changes place on their own. */
(function () {
  var root = typeof window !== 'undefined' ? window : globalThis;
  var W = root.WOA, D = W.D, HD = D.horde;
  var H = W.Horde = {};
  var SS = 0.15;      /* one unit across the road, measured in road lengths, for circles */
  var GAP = 0.034;    /* the room one enemy takes in the press at the wall */
  var WALL = 0.022;   /* where the front rank stands */

  H.ref = function (lvl) { return 100 * D.growth(lvl); };
  H.laneS = function (lane) { return HD.places[lane]; };
  /* A hero's weapon level in this mode: 1 plus their rank (the copies merged into them). */
  H.weaponLevel = function (rank) { return Math.min(HD.maxHeroLvl, 1 + (rank || 0)); };
  /* One hero for a fight, from their numbers in the main game. place is their place on the wall (0 to 4). */
  H.heroSpec = function (id, stats, lvl, rank, place) {
    var d = D.heroes[id];
    return { id: id, name: d.name, role: d.role, weapon: HD.heroWeapon[id] || 'blade', atk: stats.atk, hp: stats.hp, def: stats.def, crit: stats.crit || 0, lvl: lvl || 1,
      wlvl: H.weaponLevel(rank), place: place, aura: d.passive && d.passive.id === 'aura' ? (d.passive.atk || 0) : 0 };
  };
  /* Where n heroes stand when nobody has placed them: spread along the wall. */
  H.spread = function (n) { return HD.spread[Math.max(0, Math.min(5, n))].slice(); };
  /* The lanes a hero with this weapon guards from a place: used by the screens to show what a wall covers. */
  H.lanesFrom = function (weapon, place) {
    var out = [], home = HD.places[place], wide = HD.weapons[weapon].wide;
    for (var l = 0; l < HD.lanes; l++) if (Math.abs(H.laneS(l) - home) <= wide - HD.jitter) out.push(l);
    return out;
  };
  function ev(h, t, o) { if (h.quiet) return; o = o || {}; o.t = t; h.events.push(o); }
  function dist(d1, s1, d2, s2) { var a = d1 - d2, b = (s1 - s2) * SS; return Math.sqrt(a * a + b * b); }
  function alive(f) { return !f.dead; }

  /* o: { stage, heroes: [heroSpec], defs: { key: level }, gate: level, seed, auto, quiet }
     auto: null (the player does everything), 'near' (the Auto button: fires specials and moves heroes to what is already close),
     'smart' (also reads the warnings and moves early; the balance checks' stand-in for a careful player), 'still' (specials, never moves). */
  H.create = function (o) {
    var st = o.stage, rnd = W.rng(o.seed || 1), n = o.heroes.length, aura = 0, lv = 0, i;
    var h = { stage: st, t: 0, over: null, events: [], quiet: !!o.quiet, auto: o.auto || null, focus: 0, uid: 0, rnd: rnd,
      foes: [], shots: [], zones: [], kills: 0, total: st.total, dmg: {}, defs: {}, defList: [], vuln: 0, tick: 0, moves: 0, autoAt: 0, arrAt: 0 };
    o.heroes.forEach(function (s) { aura = Math.max(aura, s.aura || 0); lv += s.lvl; });
    /* the places the player chose; if any is missing or taken twice, the heroes are spread along the wall */
    var places = o.heroes.map(function (s) { return s.place; });
    if (!places.every(function (pl, i) { return pl >= 0 && pl < HD.places.length && pl === Math.floor(pl) && places.indexOf(pl) === i; })) places = H.spread(n);
    h.heroes = o.heroes.map(function (s, i) {
      var home = HD.places[places[i]];
      return { i: i, id: s.id, name: s.name, role: s.role, weapon: s.weapon, wp: HD.weapons[s.weapon], atk: s.atk * (1 + aura), def: s.def, crit: s.crit / 100,
        lvl: s.wlvl || 1, place: places[i], s: home, home: home, moving: false, rest: 0, movedAt: -9, cd: 0.5 + 0.3 * i, target: 0, busy: 0, atkT: -9, atkDur: 0.7, charge: 0.5, on: 0,
        spec: HD.roles[s.role].special, melee: s.weapon === 'blade' || s.weapon === 'spear' };
    });
    var hp = 0;
    o.heroes.forEach(function (s) { hp += s.hp * (s.role === 'defense' ? HD.gateShare.defense : HD.gateShare.other); });
    hp = Math.round(hp * (1 + HD.gateStep * (o.gate || 0)));
    h.gate = { hp: hp, max: hp };
    h.ref = H.ref(st.lvl); h.power = 1.3 * H.ref(lv / n);
    var first = { volley: 2.5, fire: 4.5, javelin: 3.2, thunder: 5.5, ditch: 0.5, frost: 0 };
    HD.defOrder.forEach(function (k) {
      var L = o.defs && o.defs[k]; if (!L) return;
      var x = { key: k, def: HD.defs[k], lvl: L, i: L - 1, cd: first[k], fired: -9 };
      h.defs[k] = x; h.defList.push(x);
      if (k === 'frost') h.vuln = x.def.vuln[x.i];
    });
    /* who comes, when, and down which side of the road */
    h.waves = st.waves.map(function (w, i) { return { i: i, t: w[0], kind: w[1], n: w[2], over: w[3], side: HD.sides[w[4]] ? w[4] : 'A', warned: false, out: 0, last: -1 }; });
    h.queue = [];
    h.waves.forEach(function (w) {
      for (var j = 0; j < w.n; j++) h.queue.push({ t: w.t + (w.n > 1 ? w.over * j / (w.n - 1) : 0) + rnd() * 0.4, kind: w.kind, wave: w.i });
    });
    h.queue.sort(function (a, b) { return a.t - b.t; });
    h.qi = 0;
    h.step = function (dt) { step(h, dt); };
    h.move = function (i, place) { return move(h, i, place); };
    /* the waves the player has been warned of and that are still setting out; and the next one not yet on the road */
    h.coming = function () { return h.waves.filter(function (w) { return w.warned && h.t < w.t + w.over + 1; }); };
    h.next = function () { for (var k = 0; k < h.waves.length; k++) if (h.waves[k].t > h.t) return h.waves[k]; return null; };
    h.special = function (i) { return special(h, i); };
    h.setFocus = function (uid) { h.focus = uid || 0; };
    h.result = function () { return result(h); };
    h.gateArmor = function (at) { return gateArmor(h, at); };
    h.left = function () { return h.total - h.kills; };
    return h;
  };

  /* What is taken off a blow that lands on the wall at s. A Defense hero protects only the stretch they stand at. */
  function gateArmor(h, at) {
    var a = 0;
    h.heroes.forEach(function (x) {
      if (x.role !== 'defense') a += x.def * HD.gateArmor.other;
      else if (at == null || Math.abs(at - x.s) <= HD.guardWide) a += x.def * HD.gateArmor.defense * (1 + 0.2 * (x.lvl - 1));
    });
    return a;
  }
  function spawn(h, q) {
    var K = HD.kinds[q.kind], r = h.rnd, tough = h.stage.tough || 1, w = h.waves[q.wave], lanes = HD.sides[w.side].lanes, lane;
    if (K.boss) lane = lanes[Math.floor(lanes.length / 2)];
    else { do { lane = lanes[Math.floor(r() * lanes.length)]; } while (lane === w.last && lanes.length > 1); w.last = lane; }
    w.out++;
    var f = { uid: ++h.uid, kind: q.kind, K: K, look: h.stage.types[K.look], lane: lane, s: H.laneS(lane) + (r() - 0.5) * 2 * HD.jitter, d: 1 + r() * 0.03,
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
  function inStretch(x, f) { return Math.abs(f.s - x.home) <= x.wp.wide; }
  function pickTargets(h, x, n) {
    var reach = reachOf(x), list = [];
    for (var i = 0; i < h.foes.length; i++) { var f = h.foes[i]; if (!f.dead && f.d <= reach && inStretch(x, f)) list.push([score(h, x, f), f]); }
    list.sort(function (a, b) { return a[0] - b[0]; });
    return list.slice(0, n).map(function (p) { return p[1]; });
  }
  function heroes(h, dt) {
    var i, x, f, g, want;
    for (i = 0; i < h.foes.length; i++) h.foes[i].claim = 0;
    for (i = 0; i < h.heroes.length; i++) {
      x = h.heroes[i];
      if (x.on > 0) x.on -= dt; else if (x.charge < 1) x.charge = Math.min(1, x.charge + dt / x.spec.every);
      x.cd -= dt; if (x.busy > 0) x.busy -= dt;
      /* walking to another place: no blows on the way, and a breath on arriving */
      if (x.moving) {
        x.target = 0;
        if (x.busy > 0) continue;
        g = x.home - x.s; want = HD.walk * dt;
        if (Math.abs(g) <= want) { x.s = x.home; x.moving = false; x.rest = HD.settle; ev(h, 'arrive', { i: i }); }
        else x.s += g > 0 ? want : -want;
        continue;
      }
      if (x.rest > 0) { x.rest -= dt; continue; }
      f = x.target ? byUid(h, x.target) : null;
      if (f && (f.dead || f.d > reachOf(x) || !inStretch(x, f) || (h.focus && h.focus !== f.uid && x.cd <= 0))) f = null;
      if (!f && x.busy <= 0) { f = pickTargets(h, x, 1)[0] || null; }
      x.target = f ? f.uid : 0;
      /* a step towards what they fight, never far from their place */
      if (x.busy <= 0) {
        want = x.melee && f ? Math.max(x.home - HD.lean, Math.min(x.home + HD.lean, f.s)) : x.home;
        g = want - x.s; x.s += Math.max(-0.9 * dt, Math.min(0.9 * dt, g));
      }
      if (!f) continue;
      if (x.melee) f.claim++;
      if (x.cd > 0 || x.busy > 0) continue;
      attack(h, x, f);
    }
  }
  /* ---------- moving a hero to another place on the wall ---------- */
  function setPlace(h, x, place) { x.place = place; x.home = HD.places[place]; x.moving = true; x.target = 0; x.movedAt = h.t; }
  function move(h, i, place) {
    var x = h.heroes[i], y = null, k;
    if (!x || h.over || !(place >= 0 && place < HD.places.length) || place === x.place) return false;
    for (k = 0; k < h.heroes.length; k++) if (h.heroes[k].place === place) y = h.heroes[k];
    if (y) setPlace(h, y, x.place);      /* someone is there: the two change places */
    setPlace(h, x, place); h.moves++;
    ev(h, 'move', { i: i, place: place, swap: y ? y.i : -1 });
    return true;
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
  /* ---------- the side that plays itself ---------- */
  /* How well each weapon does against each kind: a rough guess, good enough for the Auto button and the balance checks. */
  var EFF = {
    blade: { walker: 1.3, runner: 1.1, shield: 0.7, archer: 0.05, seer: 0.05, champion: 0.9, warlord: 0.9 },
    spear: { walker: 1.1, runner: 1.0, shield: 1.0, archer: 0.05, seer: 0.05, champion: 1.0, warlord: 1.0 },
    axes: { walker: 0.8, runner: 0.6, shield: 1.3, archer: 0.9, seer: 1.0, champion: 1.2, warlord: 1.2 },
    bow: { walker: 0.8, runner: 1.0, shield: 0.25, archer: 1.2, seer: 1.3, champion: 0.5, warlord: 0.5 },
    spell: { walker: 1.2, runner: 1.4, shield: 0.6, archer: 1.0, seer: 1.0, champion: 0.4, warlord: 0.4 }
  };
  /* Where it would move the heroes. A blade or a spear with nothing coming down their own lane goes to the nearest lane that
     has enemies close and nobody holding it. A hero with a thrown or shot weapon goes to a free place with clearly more to aim at.
     look is how many seconds ahead it pays attention: the Auto button reacts late, the balance checks' careful player early. */
  function arrange(h, look) {
    var L = HD.lanes, eta = [], mass = [], guard = [], held = [], i, l, f, x, t;
    for (l = 0; l < L; l++) { eta.push(99); mass.push(0); guard.push(null); held.push(null); }
    for (i = 0; i < h.foes.length; i++) {
      f = h.foes[i]; if (f.dead || f.stand) continue;
      t = Math.max(0, f.d - WALL) / Math.max(0.001, f.v * (1 - f.slow));
      if (t < eta[f.lane]) eta[f.lane] = t;
      if (t <= look) mass[f.lane] += f.hp / h.ref;
    }
    for (i = 0; i < h.heroes.length; i++) { x = h.heroes[i]; held[x.place] = x; if (x.melee) guard[x.place] = x; }
    var free = h.heroes.filter(function (x) { return x.melee && eta[x.place] > look && !x.moving && x.busy <= 0 && h.t - x.movedAt >= 1; }), need = [];
    for (l = 0; l < L; l++) if (eta[l] <= look && !guard[l]) need.push(l);
    need.sort(function (a, b) { return eta[a] - eta[b] || mass[b] - mass[a]; });
    for (i = 0; i < need.length && free.length; i++) {
      l = need[i];
      free.sort(function (a, b) { return Math.abs(a.place - l) - Math.abs(b.place - l); });
      x = free.shift(); move(h, x.i, l);
    }
    /* thrown and shot weapons: a free place with clearly more in their stretch */
    for (i = 0; i < h.heroes.length; i++) {
      x = h.heroes[i]; if (x.melee || x.moving || x.busy > 0 || h.t - x.movedAt < 3) continue;
      held = []; h.heroes.forEach(function (y) { held[y.place] = y; });
      var reach = reachOf(x) + 0.2, best = x.place, bn = -1, cur = 0, p, n, k;
      for (p = 0; p < HD.places.length; p++) {
        if (held[p] && held[p] !== x) continue;
        n = 0; for (k = 0; k < h.foes.length; k++) { f = h.foes[k]; if (!f.dead && f.d <= reach && Math.abs(f.s - HD.places[p]) <= x.wp.wide) n += EFF[x.weapon][f.kind]; }
        if (p === x.place) cur = n;
        if (n > bn + 1e-9 || (Math.abs(n - bn) <= 1e-9 && Math.abs(p - 2) < Math.abs(best - 2))) { bn = n; best = p; }
      }
      if (best !== x.place && bn >= cur + 3) move(h, x.i, best);
    }
  }
  function autoPlay(h) {
    var i, j, x, n, f;
    if (h.t >= h.autoAt) {
      h.autoAt = h.t + 0.1;
      var bossNear = false, seer = null;
      for (i = 0; i < h.foes.length; i++) { f = h.foes[i]; if (f.dead) continue; if (f.boss && f.d < 0.25) bossNear = true; if (f.K.ward && f.d < 0.9 && (!seer || f.d < seer.d)) seer = f; }
      h.focus = seer ? seer.uid : (h.focus && byUid(h, h.focus) ? h.focus : 0);
      for (i = 0; i < h.heroes.length; i++) {
        x = h.heroes[i]; if (x.charge < 1 || x.moving) continue;
        if (x.spec.id === 'mend') { if (h.gate.hp <= 0.82 * h.gate.max) special(h, i); }
        else if (x.spec.id === 'hold') {
          n = 0; var big = false;
          for (j = 0; j < h.foes.length; j++) { f = h.foes[j]; if (f.dead || !f.stopped || Math.abs(f.s - x.s) > HD.guardWide || (!f.stand && f.rank > 1)) continue; n++; if (f.boss) big = true; }
          if (n >= 4 || big || (h.gate.hp < 0.5 * h.gate.max && n >= 2)) special(h, i);
        } else {
          n = 0; var reach = reachOf(x), boss = false;
          for (j = 0; j < h.foes.length; j++) { f = h.foes[j]; if (!f.dead && f.d <= reach && inStretch(x, f)) { n++; if (f.boss) boss = true; } }
          if (n >= 3 || boss) special(h, i);
        }
      }
    }
    if (h.auto !== 'still' && h.t >= h.arrAt) { h.arrAt = h.t + 0.5; arrange(h, h.auto === 'smart' ? HD.carefulLook : HD.autoLook); }
  }
  function special(h, i) {
    var x = h.heroes[i]; if (!x || x.charge < 1 || h.over) return false;
    var sp = x.spec; x.charge = 0;
    if (sp.id === 'fury') { x.on = sp.dur; x.cd = Math.min(x.cd, 0.1); }
    else if (sp.id === 'hold') { x.on = sp.dur; }
    else if (sp.id === 'mend') { h.gate.hp = Math.min(h.gate.max, h.gate.hp + sp.heal * h.gate.max); }
    ev(h, 'special', { i: i, id: sp.id });
    return true;
  }

  /* ---------- the horde ---------- */
  function hitGate(h, f) {
    var g = h.gate, dmg = Math.max(f.dmg * 0.3, f.dmg - gateArmor(h, f.s)), i, x;
    /* Hold Fast shields only the stretch its hero stands at */
    for (i = 0; i < h.heroes.length; i++) { x = h.heroes[i]; if (x.on > 0 && x.spec.id === 'hold' && Math.abs(f.s - x.s) <= HD.guardWide) { dmg *= 1 - x.spec.cut; break; } }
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
    for (i = 0; i < h.waves.length; i++) if (!h.waves[i].warned && h.t >= h.waves[i].t - HD.warn) { h.waves[i].warned = true; ev(h, 'warn', { wave: i }); }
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
    /* the gate: Support heroes mend it all through the fight */
    var g = h.gate, mend = 0;
    for (i = 0; i < h.heroes.length; i++) if (h.heroes[i].role === 'support') mend += h.heroes[i].atk * HD.mend * (1 + 0.25 * (h.heroes[i].lvl - 1));
    if (mend && g.hp < g.max) g.hp = Math.min(g.max, g.hp + mend * dt);
    if (h.qi >= h.queue.length && !h.foes.length) { h.over = 'win'; ev(h, 'end', { win: true }); }
  }

  function result(h) {
    var g = Math.max(0, h.gate.hp / h.gate.max), win = h.over === 'win', rows = [], t = Math.max(1, h.t);
    h.heroes.forEach(function (x) { var v = h.dmg['h' + x.i] || 0; rows.push({ key: 'h' + x.i, hero: x.id, name: x.name, sub: x.wp.name + ' · level ' + x.lvl, total: v, dps: v / t }); });
    h.defList.forEach(function (x) { if (x.key === 'frost') return; var v = h.dmg[x.key] || 0; rows.push({ key: x.key, def: x.key, name: x.def.name, sub: 'Defence · level ' + x.lvl, total: v, dps: v / t }); });
    rows.sort(function (a, b) { return b.total - a.total; });
    return { win: win, stars: win ? (g >= HD.stars[0] ? 3 : g >= HD.stars[1] ? 2 : 1) : 0, gate: g, time: h.t, rows: rows, kills: h.kills, total: h.total, moves: h.moves };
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
