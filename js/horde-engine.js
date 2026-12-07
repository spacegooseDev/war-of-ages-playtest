/* War of Ages web tester: the rules of Horde Defense. No drawing, so it also runs in Node for the balance checks.
   A fight: heroes behind a gate, a horde walking down one road. Spots on the road are (d, s): d is how far up the
   road (0 the wall, 1 the far end), s is across it (-1 to 1). The fight moves in small steps of time.
   The wall has five places and there are three towers behind it. A hero on the wall guards the stretch of road in
   front of their place; a hero on a tower aims down every lane, but not right under the wall. The player sets the
   places before the fight and moves heroes during it; a hero never changes place on their own.
   A stage comes in three assaults. An elite closes each of the first two and a boss the last. When one of them falls
   with more still to come, the fight stops and a few champions are each offered a card for the rest of that fight: a second skill to learn, or a change to one they hold.
   Every champion has an ultimate of their own, set off by the player when it is charged. */
(function () {
  var root = typeof window !== 'undefined' ? window : globalThis;
  var W = root.WOA, D = W.D, HD = D.horde;
  var H = W.Horde = {};
  var SS = 0.15;      /* one unit across the road, measured in road lengths, for circles */
  var GAP = 0.034;    /* the room one enemy takes in the press at the wall */
  var WALL = 0.022;   /* where the front rank stands */
  var NW = HD.places.length, NP = NW + HD.towers.length;   /* places on the wall (0 to 4), and places in all (the towers are 5, 6 and 7) */

  H.ref = function (lvl) { return 100 * D.growth(lvl); };
  H.laneS = function (lane) { return HD.places[lane]; };
  H.placeCount = function () { return NP; };
  H.isTower = function (p) { return p >= NW; };
  H.placeS = function (p) { return p >= NW ? HD.towers[p - NW] : HD.places[p]; };
  /* the middle tower is always open; the Towers building (lvl) opens the other two */
  H.towerOpen = function (p, lvl) { return p >= NW && p < NP && (lvl > 0 || p - NW === HD.towerFree); };
  H.melee = function (weapon) { return weapon === 'blade' || weapon === 'spear'; };
  /* Blades and spears fight at the wall. Only a Support hero may take one up a tower, to help from there without striking. */
  H.canStand = function (weapon, role, p) { return p < NW || !H.melee(weapon) || role === 'support'; };
  /* The place an arrow key sends a hero to: the one before (dir -1) or after (dir 1) the place they stand at, or -1 when there is none. */
  H.keyPlace = function (place, dir) { var to = place + (dir < 0 ? -1 : 1); return to >= 0 && to < NP ? to : -1; };
  /* The lanes a wave comes down: every lane of its side, but a boss or an elite keeps to the middle lane of its side. */
  H.waveLanes = function (w) { var sd = HD.sides[w.side] || HD.sides.A; return HD.kinds[w.kind].boss || w.elite ? [sd.lanes[Math.floor(sd.lanes.length / 2)]] : sd.lanes; };
  /* The stars a win earns for the share of the gate still standing. */
  H.starsFor = function (share) { return share >= HD.stars[0] ? 3 : share >= HD.stars[1] ? 2 : 1; };
  /* The share of the gate still standing as a whole percent, for the meter and the results: rounded down, so it shows a
     star's mark only when the gate has reached it, and never 0 while the gate stands. */
  H.gatePct = function (share) {
    if (!(share > 0)) return 0;
    var p = Math.floor(share * 100);
    if ((p + 1) / 100 <= share) p++; else if (p / 100 > share) p--;      /* 0.29 * 100 comes out a hair under 29 */
    return Math.max(1, Math.min(100, p));
  };
  H.ultOf = function (id) { return HD.ults[id] || HD.roles[D.heroes[id].role].special; };
  /* the three skills a hero can bring to the wall; the one marked today is the ultimate from before there was a choice */
  H.kitOf = function (id) { return HD.kit[id] || [H.ultOf(id)]; };
  H.todayOf = function (id) { var kit = H.kitOf(id), i; for (i = 0; i < kit.length; i++) if (kit[i].today) return i; return 0; };
  H.pickOf = function (id, k) { var kit = H.kitOf(id); return kit[k] || kit[H.todayOf(id)]; };
  /* how many times a button can be set off in a stage, by Rune stone level */
  H.usesAt = function (lvl) { return HD.ultUses[Math.max(0, Math.min(HD.ultUses.length - 1, lvl || 0))]; };
  H.strikes = function (u) { return u.kind === 'blast' || u.kind === 'strike' || u.kind === 'rain'; };
  /* What a skill does from a place: 'full'; 'part' for a blade or a spear on a tower, where only its mend or its weakening
     is left; or 'none' when nothing of it is left there. */
  H.skillAt = function (u, weapon, place) { if (place < NW || !H.melee(weapon) || !H.strikes(u)) return 'full'; return u.heal || u.soft ? 'part' : 'none'; };
  H.styleOf = function (id) { return (HD.heroWeapon[id] || 'blade') === 'blade' ? (HD.heroStyle[id] || '') : ''; };
  H.helpOf = function (id) { return D.heroes[id].role === 'support' ? (HD.heroHelp[id] || 'mend') : ''; };
  var LANE = 0.4;      /* the gap between two lanes, across the wall */
  /* Does one of the eight changes suit a skill? x: { fights, back }, the hero where they stand; mods: the changes the skill carries already. */
  H.changeFits = function (key, u, x, mods) {
    var C = HD.changes[key], hits = !!u && H.strikes(u) && x.fights !== false;
    if (!C || !u || (mods && mods.indexOf(key) >= 0)) return false;
    if (key === 'wind') return true;
    if (key === 'more') return u.kind === 'hold' || (hits && (u.kind !== 'blast' || !!u.max || (u.wide < 1.6 && (!x.back || !!u.lane))));
    if (key === 'frost') return hits && !(u.slow >= C.slow);
    if (key === 'stagger') return hits && (!u.stun || !!u.chance);
    if (key === 'shove') return hits && !u.push;
    if (key === 'quick') return x.fights !== false && u.kind !== 'fury' && !(u.haste >= C.amt);
    if (key === 'salve') return !!u.heal || (!!u.mend && hits);
    if (key === 'brace') return u.kind === 'shield' || u.kind === 'hold' || (u.kind === 'team' && !!u.gate);
    return false;
  };
  /* The skill with one change worked in. Always a copy: the hero's skill outside this fight is never touched. */
  H.changed = function (u, key) {
    var C = HD.changes[key], v = {}, k;
    for (k in u) v[k] = u[k];
    if (key === 'wind') v.every = Math.round(u.every * (1 - C.amt));
    else if (key === 'more') {
      if (u.kind === 'strike') v.more = (u.more || 0) + 1;
      else if (u.kind === 'rain') v.n = u.n + Math.max(1, Math.round(u.n * C.rain));
      else if (u.kind === 'hold') v.guard = (u.guard || HD.guardWide) + LANE;
      else if (u.max) v.max = u.max + 1;
      else v.wide = u.wide + LANE;
    }
    else if (key === 'frost') { v.frost = C.slow; v.frostT = C.hold; }
    else if (key === 'stagger') v.stag = C.stun;
    else if (key === 'shove') v.push = C.push;
    else if (key === 'quick') { v.quick = C.amt; v.quickT = C.dur; }
    else if (key === 'salve') { if (u.heal) v.heal = u.heal * (1 + C.amt); if (u.mend) v.mend = u.mend * (1 + C.amt); }
    else if (key === 'brace') { if (u.kind === 'shield') v.amt = u.amt * (1 + C.amt); else v.dur = u.dur * (1 + C.amt); }
    return v;
  };
  function pct(n) { return Math.round(n * 100) + '%'; }
  function secs(n) { return (Math.round(n * 10) / 10) + 's'; }
  /* The line on a change card: what the change does to this skill, with the numbers before and after where there are any. */
  H.changeText = function (key, u, who) {
    var C = HD.changes[key], v = H.changed(u, key);
    if (key === 'wind') return 'The wait drops: ' + u.every + 's → ' + v.every + 's.';
    if (key === 'more') {
      if (u.kind === 'strike') return 'It also lands on the next ' + (u.aim === 'wounded' ? 'most wounded' : u.aim === 'front' ? 'nearest' : u.aim === 'fast' ? 'fastest' : 'strongest') + ' enemy in reach.';
      if (u.kind === 'rain') return 'More arrows: ' + u.n + ' → ' + v.n + '.';
      if (u.kind === 'hold') return 'The wall it covers grows by one lane on each side.';
      if (u.max) return 'It lands on one more enemy: ' + u.max + ' → ' + v.max + '.';
      return 'It reaches one lane further on each side.';
    }
    if (key === 'frost') return 'Everything it hits is slowed by ' + pct(C.slow) + ' for ' + C.hold + ' seconds (elites and bosses by ' + pct(C.slow / 2) + ').';
    if (key === 'stagger') return 'Everything it hits is stunned for ' + (u.stun ? 'at least ' : '') + C.stun + ' second (elites and bosses for half as long).';
    if (key === 'shove') return 'It knocks back what it hits (elites and bosses half as far).';
    if (key === 'quick') return 'After it, ' + (who || 'the hero') + ' strikes ' + pct(C.amt) + ' faster for ' + C.dur + ' seconds.';
    if (key === 'salve') return u.heal ? 'It mends more: ' + pct(u.heal) + ' → ' + pct(v.heal) + ' of the gate.' : 'Its mend on a kill grows: ' + pct(u.mend) + ' → ' + pct(v.mend) + ' of the gate.';
    if (key === 'brace') return u.kind === 'shield' ? 'The ward is ' + pct(C.amt) + ' bigger: ' + pct(u.amt) + ' → ' + pct(v.amt) + ' of the gate.' : 'It lasts ' + pct(C.amt) + ' longer: ' + secs(u.dur) + ' → ' + secs(v.dur) + '.';
    return '';
  };
  /* A few words for the banner once the change is made, after the skill's name: "Axe Volley now slows". */
  H.changeNow = function (key, u) {
    if (key === 'wind') return 'comes back sooner';
    if (key === 'more') return u.kind === 'rain' ? 'looses more arrows' : u.kind === 'hold' ? 'covers more of the wall' : u.kind === 'strike' || u.max ? 'lands on one more' : 'reaches wider';
    if (key === 'frost') return 'now slows';
    if (key === 'stagger') return 'now stuns';
    if (key === 'shove') return 'now knocks back';
    if (key === 'quick') return 'now quickens the hero';
    if (key === 'salve') return 'now mends more';
    if (key === 'brace') return u.kind === 'shield' ? 'now wards more' : 'now lasts longer';
    return '';
  };
  /* What an offered card says. x: the hero in the fight. o: { type: 'learn', k } teaches the skill in row k of their three;
     { type: 'change', j, key } works one of the eight changes into the skill on their button j. */
  H.cardOf = function (x, o) {
    var u, C;
    if (o.type === 'learn') {
      u = H.kitOf(x.id)[o.k];
      return { type: 'learn', title: x.name + ' learns ' + u.name, name: u.name, skill: u.name, icon: u.icon, text: u.text, wait: u.every,
        tower: x.back && u.tower && u.tower.indexOf('The same') !== 0 ? u.tower : '', now: 'A second skill' };
    }
    u = x.btn[o.j].u; C = HD.changes[o.key];
    return { type: 'change', title: x.name + ' · ' + u.name + ' → ' + C.name, name: u.name + ' → ' + C.name, skill: u.name, change: C.name, icon: C.icon,
      text: H.changeText(o.key, u, x.name), now: u.name + ' ' + H.changeNow(o.key, u) };
  };
  /* A hero's weapon level in this mode: 1 plus their rank (the copies merged into them). */
  H.weaponLevel = function (rank) { return Math.min(HD.maxHeroLvl, 1 + (rank || 0)); };
  /* One hero for a fight, from their numbers in the main game. place is their place: 0 to 4 on the wall, 5 to 7 a tower. */
  H.heroSpec = function (id, stats, lvl, rank, place, pick) {
    var d = D.heroes[id];
    return { id: id, name: d.name, role: d.role, weapon: HD.heroWeapon[id] || 'blade', atk: stats.atk, hp: stats.hp, def: stats.def, crit: stats.crit || 0, lvl: lvl || 1,
      wlvl: H.weaponLevel(rank), place: place, pick: pick == null ? H.todayOf(id) : pick, aura: d.passive && d.passive.id === 'aura' ? (d.passive.atk || 0) : 0, style: H.styleOf(id), help: H.helpOf(id) };
  };
  /* Where n heroes stand when nobody has placed them: spread along the wall. */
  H.spread = function (n) { return HD.spread[Math.max(0, Math.min(5, n))].slice(); };
  /* The lanes a hero guards from a place: used by the screens to show what a wall covers. From a tower a shot or thrown
     weapon covers every lane, and a blade or a spear none. */
  H.lanesFrom = function (weapon, place, style) {
    var out = [], l;
    if (place >= NW) { if (!H.melee(weapon)) for (l = 0; l < HD.lanes; l++) out.push(l); return out; }
    var home = HD.places[place], wide = weapon === 'blade' && style === 'cleave' ? HD.styles.cleave.wide : HD.weapons[weapon].wide;
    for (l = 0; l < HD.lanes; l++) if (Math.abs(H.laneS(l) - home) <= wide - HD.jitter) out.push(l);
    return out;
  };
  function ev(h, t, o) { if (h.quiet) return; o = o || {}; o.t = t; h.events.push(o); }
  function dist(d1, s1, d2, s2) { var a = d1 - d2, b = (s1 - s2) * SS; return Math.sqrt(a * a + b * b); }
  function alive(f) { return !f.dead; }

  /* o: { stage, heroes: [heroSpec], defs: { key: level }, gate: level, towers: level, hall: level, horn: level, seed, auto, pick, quiet }
     auto: null (the player does everything), 'near' (the Auto button: fires ultimates and moves heroes to what is already close),
     'smart' (also reads the warnings and moves early; the balance checks' stand-in for a careful player), 'still' (ultimates, never moves).
     pick: 'ask' stops the fight when cards are offered and waits for choose(); otherwise the rules pick one at once. */
  H.create = function (o) {
    var st = o.stage, rnd = W.rng(o.seed || 1), n = o.heroes.length, aura = 0, lv = 0, tw = o.towers == null ? 1 : o.towers;
    var h = { stage: st, t: 0, over: null, events: [], quiet: !!o.quiet, auto: o.auto || null, focus: 0, uid: 0, rnd: rnd,
      foes: [], shots: [], zones: [], kills: 0, total: st.total, dmg: {}, defs: {}, defList: [], vuln: 0, tick: 0, moves: 0, autoAt: 0, arrAt: 0,
      towers: tw, hall: o.hall || 0, pick: o.pick === 'ask' ? 'ask' : 'auto', offer: null, offers: 0, picks: [], slain: {}, fallen: 0, casts: 0,
      team: { haste: [], might: [], gate: [], slow: [], charge: [], bigMight: [] }, mends: [], uses: H.usesAt(o.rune) };
    o.heroes.forEach(function (s) { aura = Math.max(aura, s.aura || 0); lv += s.lvl; });
    /* the places the player chose; if any is missing, taken twice or not allowed, the heroes are spread along the wall */
    var places = o.heroes.map(function (s) { return s.place; });
    if (!places.every(function (pl, i) {
      return pl >= 0 && pl < NP && pl === Math.floor(pl) && places.indexOf(pl) === i && (pl < NW || (H.towerOpen(pl, tw) && H.canStand(o.heroes[i].weapon, o.heroes[i].role, pl)));
    })) places = H.spread(n);
    var start = HD.ultStart[Math.max(0, Math.min(HD.ultStart.length - 1, o.horn || 0))];
    h.heroes = o.heroes.map(function (s, i) {
      var home = H.placeS(places[i]), back = places[i] >= NW, melee = H.melee(s.weapon), style = s.weapon === 'blade' ? (s.style || '') : '';
      var ult = (HD.kit[s.id] && HD.kit[s.id][s.pick]) || HD.ults[s.id] || HD.roles[s.role].special;
      return { i: i, id: s.id, name: s.name, role: s.role, weapon: s.weapon, wp: HD.weapons[s.weapon], atk: s.atk * (1 + aura), def: s.def, crit: s.crit / 100,
        lvl: s.wlvl || 1, place: places[i], s: home, home: home, back: back, moving: false, rest: 0, movedAt: -9, cd: 0.5 + 0.3 * i, target: 0, busy: 0, atkT: -9, atkDur: 0.7,
        ult: ult, spec: ult, btn: [{ u: ult, base: ult, mods: [], charge: start, on: 0, left: h.uses, used: 0 }], melee: melee, fights: !(back && melee), mended: 0, used: 0, slows: 0, warded: 0, held: 0, style: style, help: s.help != null ? s.help : (s.role === 'support' ? 'mend' : ''),
        wide: style === 'cleave' ? HD.styles.cleave.wide : HD.weapons[s.weapon].wide, lean: style === 'cleave' ? HD.styles.cleave.lean : HD.lean,
        got: [], quick: [], haste: 0, might: 0 };
    });
    var hp = 0;
    o.heroes.forEach(function (s) { hp += s.hp * (s.role === 'defense' ? HD.gateShare.defense : HD.gateShare.other); });
    hp = Math.round(hp * (1 + HD.gateStep * (o.gate || 0)));
    h.gate = { hp: hp, max: hp, wards: [] };
    h.ref = H.ref(st.lvl); h.power = 1.3 * H.ref(lv / n);
    var first = { volley: 2.5, fire: 4.5, javelin: 3.2, thunder: 5.5, ditch: 0.5, frost: 0 };
    HD.defOrder.forEach(function (k) {
      var L = o.defs && o.defs[k]; if (!L) return;
      var x = { key: k, def: HD.defs[k], lvl: L, i: L - 1, cd: first[k], fired: -9 };
      h.defs[k] = x; h.defList.push(x);
      if (k === 'frost') h.vuln = x.def.vuln[x.i];
    });
    /* who comes, when, down which side of the road, and in which assault */
    h.waves = st.waves.map(function (w, i) { return { i: i, t: w[0], kind: w[1], n: w[2], over: w[3], side: HD.sides[w[4]] ? w[4] : 'A', act: w[5] || 0, elite: w[6] === 'elite', warned: false, out: 0, last: -1 }; });
    h.queue = [];
    h.waves.forEach(function (w) {
      for (var j = 0; j < w.n; j++) h.queue.push({ t: w.t + (w.n > 1 ? w.over * j / (w.n - 1) : 0) + rnd() * 0.4, kind: w.kind, wave: w.i });
    });
    h.queue.sort(function (a, b) { return a.t - b.t; });
    h.qi = 0;
    h.step = function (dt) { step(h, dt); };
    h.move = function (i, place) { return move(h, i, place); };
    h.canMove = function (i, place) { return canMove(h, i, place); };
    /* the waves the player has been warned of and that are still setting out; and the next one not yet on the road */
    h.coming = function () { return h.waves.filter(function (w) { return w.warned && h.t < w.t + w.over + 1; }); };
    h.next = function () { for (var k = 0; k < h.waves.length; k++) if (h.waves[k].t > h.t) return h.waves[k]; return null; };
    /* which assault is under way: 0, 1 or 2 */
    h.act = function () { var a = 0, k; for (k = 0; k < h.waves.length; k++) if (h.waves[k].t <= h.t && h.waves[k].act > a) a = h.waves[k].act; return a; };
    h.special = function (i, k) { return special(h, i, k); };
    h.why = function (i, k) { var x = h.heroes[i], b = x && x.btn[k || 0]; return b ? refusal(h, x, b, H.strikes(b.u) ? zone(h, x, b.u) : null) : 'none'; };
    /* the most any ward on the gate still has to soak, as a share of the gate */
    h.wardLeft = function () { var m = 0, i, w; for (i = 0; i < h.gate.wards.length; i++) { w = h.gate.wards[i]; if (w[1] > h.t && w[0] > m) m = w[0]; } return m / h.gate.max; };
    h.choose = function (k) { return choose(h, k); };
    /* give a card without an offer, for the checks: refused when it does not suit the hero */
    h.grant = function (o) {
      var x = h.heroes[o.i], b = x && x.btn[o.j];
      if (!x || (o.type === 'learn' ? learnable(x).indexOf(o.k) < 0 : !(o.type === 'change' && b && H.changeFits(o.key, b.u, x, b.mods)))) return false;
      take(h, o); return true;
    };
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
    var K = HD.kinds[q.kind], r = h.rnd, w = h.waves[q.wave], E = w.elite ? HD.elite : null, tough = (h.stage.tough || 1) * (HD.acts.grow[w.act] || 1), lanes = HD.sides[w.side].lanes, lane;
    if (K.boss || E) lane = lanes[Math.floor(lanes.length / 2)];
    else { do { lane = lanes[Math.floor(r() * lanes.length)]; } while (lane === w.last && lanes.length > 1); w.last = lane; }
    w.out++;
    var f = { uid: ++h.uid, kind: q.kind, K: K, look: h.stage.types[K.look], lane: lane, s: H.laneS(lane) + (r() - 0.5) * 2 * HD.jitter, d: 1 + r() * 0.03,
      size: K.size * (E ? E.size : 1), boss: !!K.boss, elite: !!E, big: !!(K.boss || E), hp: K.hp * h.ref * tough * (E ? E.hp : 1), armor: K.armor * h.ref, dmg: K.dmg * h.ref * Math.sqrt(tough) * (E ? E.dmg : 1),
      every: K.every, cd: K.every * (0.3 + r() * 0.5), swing: 0, atkT: -9,
      v: (E ? E.speed : 1) / K.spd, stand: K.stand ? K.stand + (r() - 0.5) * 0.08 : 0, slow: 0, slowT: 0, stun: 0, ward: 0, stopped: false, rank: 9, incoming: 0, claim: 0, walk: r(), bleed: null, fx: null, dead: false };
    f.max = f.hp;
    h.foes.push(f);
    ev(h, 'spawn', { uid: f.uid, kind: q.kind, elite: f.elite });
  }
  function die(h, f, src) {
    if (f.dead) return;
    f.dead = true; f.hp = 0; h.kills++; if (src) h.slain[src] = (h.slain[src] || 0) + 1;
    if (h.focus === f.uid) h.focus = 0;
    ev(h, 'die', { uid: f.uid, src: src });
    if (f.big) fallen(h);
  }
  /* An elite or a boss has fallen: every button is pushed on, and if the fight is far from over cards are offered. */
  function fallen(h) {
    var i, left = h.queue.length - h.qi;
    h.fallen++;
    for (i = 0; i < h.heroes.length; i++) h.heroes[i].btn.forEach(function (b) { if (b.left > 0) b.charge = Math.min(1, b.charge + HD.elite.charge); });
    for (i = 0; i < h.foes.length; i++) if (!h.foes[i].dead) left++;
    if (left >= HD.offer.tail) makeOffer(h);
  }
  /* What an offer can give one hero. A hero who holds one skill can learn one of their other two, if it does something from
     where they stand. Any skill a hero holds can take one of the eight changes that suit it. */
  function learnable(x) {
    var kit = H.kitOf(x.id), out = [], k;
    if (x.btn.length > 1 || kit.length < 2) return out;
    for (k = 0; k < kit.length; k++) if (kit[k] !== x.btn[0].base && H.skillAt(kit[k], x.weapon, x.place) !== 'none') out.push(k);
    return out;
  }
  /* every change that suits a skill the hero can still use: a button with no uses left gets none, and a shorter wait is no
     use to a last use that is already charged */
  function changesFor(x) {
    var out = [], j, i, b, key;
    for (j = 0; j < x.btn.length; j++) {
      b = x.btn[j]; if (b.left <= 0) continue;
      for (i = 0; i < HD.changeOrder.length; i++) {
        key = HD.changeOrder[i];
        if (key === 'wind' && b.left === 1 && b.charge >= 1) continue;
        if (H.changeFits(key, b.u, x, b.mods)) out.push({ j: j, key: key });
      }
    }
    return out;
  }
  function cardFor(h, x) {
    var ls = learnable(x), cs = changesFor(x), c;
    if (ls.length && (!cs.length || h.rnd() < HD.offer.learn)) return { i: x.i, type: 'learn', k: ls[Math.floor(h.rnd() * ls.length)] };
    if (!cs.length) return null;
    c = cs[Math.floor(h.rnd() * cs.length)];
    return { i: x.i, type: 'change', j: c.j, key: c.key };
  }
  function makeOffer(h) {
    var n = Math.min(h.heroes.length, HD.offer.n + (h.hall ? HD.offer.hall : 0)), pool = h.heroes.map(function (x) { return x.i; }), opts = [], i, k, t, c;
    for (i = pool.length - 1; i > 0; i--) { k = Math.floor(h.rnd() * (i + 1)); t = pool[i]; pool[i] = pool[k]; pool[k] = t; }
    for (i = 0; i < pool.length && opts.length < n; i++) { c = cardFor(h, h.heroes[pool[i]]); if (c) opts.push(c); }
    if (!opts.length) return;
    h.offers++;
    if (h.pick === 'ask') { h.offer = { n: h.offers, options: opts }; ev(h, 'offer', { n: h.offers }); }
    else take(h, opts[autoPick(h, opts)]);
  }
  /* the side that plays itself: a new skill first; of the changes, the ones to blows go to whoever is doing the damage */
  function autoPick(h, opts) {
    var tot = 0, best = 0, bv = -1, i, v, C;
    for (i = 0; i < h.heroes.length; i++) tot += h.dmg['h' + i] || 0;
    for (i = 0; i < opts.length; i++) {
      if (opts[i].type === 'learn') v = HD.offer.learnW;
      else { C = HD.changes[opts[i].key]; v = C.w * (C.fight ? 0.6 + 0.4 * (tot > 0 ? (h.dmg['h' + opts[i].i] || 0) / tot * h.heroes.length : 1) : 1); }
      if (v > bv) { bv = v; best = i; }
    }
    return best;
  }
  /* A learned skill is a second button: full at once, with its own wait and its own uses. A change is worked into a copy of the skill. */
  function take(h, o) {
    var x = h.heroes[o.i], c = H.cardOf(x, o), u, b;
    if (o.type === 'learn') { u = H.kitOf(x.id)[o.k]; x.btn.push({ u: u, base: u, mods: [], charge: 1, on: 0, left: h.uses, used: 0 }); }
    else { b = x.btn[o.j]; b.u = H.changed(b.u, o.key); b.mods.push(o.key); if (!o.j) x.ult = x.spec = b.u; }
    x.got.push({ type: o.type, key: o.key || '', j: o.type === 'learn' ? x.btn.length - 1 : o.j, name: c.name, text: c.text, icon: c.icon });
    h.picks.push({ i: o.i, type: o.type, key: o.key || '', name: c.name, t: h.t });
    ev(h, 'chosen', { i: o.i, type: o.type, key: o.key || '', j: o.type === 'learn' ? x.btn.length - 1 : o.j, name: c.name, skill: c.skill, change: c.change || '', now: c.now, icon: c.icon });
  }
  function choose(h, k) { var of = h.offer; if (!of || !of.options[k]) return false; h.offer = null; take(h, of.options[k]); return true; }
  /* raw damage against armour, a seer's ward and the frost rune's chill */
  /* Things that last for a time and never add up: wards on the gate, team boosts, and marks, weakenings and broken armour on
     an enemy. Each is a list of [how much, until when, whose]; the strongest one still running is the one that counts. */
  function put(list, t, amt, until, by) { for (var i = list.length - 1; i >= 0; i--) if (list[i][1] <= t) list.splice(i, 1); list.push([amt, until, by]); }
  function top(list, t, skip) { var m = 0, i; for (i = 0; i < list.length; i++) if (list[i][1] > t && list[i][0] > m && (skip == null || list[i][2] !== skip)) m = list[i][0]; return m; }
  /* would a new one do anything, or is one at least as strong already up for at least as long? */
  function covered(list, t, amt, dur) { for (var i = 0; i < list.length; i++) if (list[i][0] >= amt && list[i][1] >= t + dur) return true; return false; }
  function fxOf(f, key, t) { return f.fx && f.fx[key] ? top(f.fx[key], t) : 0; }
  function fxPut(h, f, key, amt, dur) { if (!f.fx) f.fx = {}; put(f.fx[key] || (f.fx[key] = []), h.t, amt, h.t + dur); ev(h, 'fx', { uid: f.uid, key: key }); }
  var HERO = /^h\d+$/;
  function hurt(h, f, raw, pierce, src, crit, kind, m0) {
    if (f.dead) return 0;
    var x = HERO.test(src) ? h.heroes[+src.slice(1)] : null, armor = f.armor, v, m;
    if (f.fx) { v = fxOf(f, 'sunder', h.t); if (v) armor *= 1 - v; }
    /* harder blows on elites and bosses: this and the team's harder blows never add up. m0 is the team's harder blows already
       inside raw, for a blow that was made earlier (a shot in the air, a bleed); without it, what is up now. */
    if (x && f.big) { v = teamOn(h, 'bigMight'); if (v) { m = m0 === undefined ? teamOn(h, 'might') : m0; if (v > m) raw *= (1 + x.might + v) / (1 + x.might + m); } }
    var dmg = Math.max(raw * 0.2, raw - armor * (1 - pierce));
    if (f.ward) dmg *= 1 - f.ward;
    if (f.slow > 0 && h.vuln) dmg *= 1 + h.vuln;
    if (x && f.fx) { v = fxOf(f, 'mark', h.t); if (v) dmg *= 1 + v; }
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
  function teamOn(h, k, skip) { return top(h.team[k], h.t, skip); }
  function onKind(x, kind) { for (var j = 0; j < x.btn.length; j++) if (x.btn[j].on > 0 && x.btn[j].u.kind === kind) return x.btn[j]; return null; }
  function mendGate(h, x, share) { var g = h.gate, was = g.hp; g.hp = Math.min(g.max, g.hp + share * g.max); x.mended += g.hp - was; }
  function slowIt(x, f, amt, hold) { if (f.big) amt *= 0.5; if (amt >= f.slow) { if (f.slowT <= 0) x.slows++; f.slow = amt; f.slowT = Math.max(f.slowT, hold); } }
  /* what a button leaves on an enemy it has hit and not felled. blow is one blow of the hero's Attack. */
  function leave(h, x, u, f, blow, src, cast) {
    var half = f.big ? 0.5 : 1, n, first = !(cast && f.touch === cast);      /* cast numbers the use: is this the first time it touches this enemy? */
    if (cast) f.touch = cast;
    if (u.stun && (!u.chance || h.rnd() < u.chance)) f.stun = Math.max(f.stun, u.stun * half);
    if (u.stag && first) f.stun = Math.max(f.stun, u.stag * half);            /* Stagger: a sure stun beside whatever the skill does by chance */
    if (u.push && first) f.d = Math.min(1, f.d + u.push * half);      /* once for each use, however many sweeps or arrows hit */
    if (u.slow && !u.around) slowIt(x, f, u.slow, u.slowT);
    if (u.frost) slowIt(x, f, u.frost, u.frostT);                      /* Frostbite; of two slows the stronger one holds */
    if (u.soft) fxPut(h, f, 'soft', u.soft, u.softT);
    if (u.mark) fxPut(h, f, 'mark', u.mark, u.markT);
    if (u.sunder) fxPut(h, f, 'sunder', u.sunder, u.sunderT);
    if (u.bleed) {      /* the blows are spread out, two a second; of two bleeds on one enemy the stronger one holds */
      n = Math.max(1, Math.round(u.bleedT * 2));
      if (!f.bleed || blow * u.bleed / n >= f.bleed.per) { f.bleed = { per: blow * u.bleed / n, n: n, acc: 0, src: src, m: teamOn(h, 'might') }; ev(h, 'fx', { uid: f.uid, key: 'bleed' }); }
    }
  }
  /* bleeding lands twice a second, straight through armour */
  function bleed(h, f, dt) {
    var bl = f.bleed; bl.acc += dt;
    while (bl.acc >= 0.5 && bl.n > 0 && !f.dead) { bl.acc -= 0.5; bl.n--; hurt(h, f, bl.per, 1, bl.src, false, 'bleed', bl.m); }
    if (bl.n <= 0 || f.dead) f.bleed = null;
  }
  function reachOf(x) { return Math.min(1, x.wp.reach * (x.weapon === 'spear' && x.lvl >= 5 ? 1.5 : 1)); }
  function everyOf(h, x) {
    return x.wp.every * (1 - HD.lvlSpeed * (x.lvl - 1)) / ((onKind(x, 'fury') ? 2 : 1) * (1 + x.haste + Math.max(teamOn(h, 'haste'), top(x.quick, h.t))));      /* of a song and Quick Hands the stronger one holds */
  }
  /* a blow of the hero's Attack, before the weapon's own share */
  function blowOf(h, x) { return x.atk * (1 + HD.lvlDmg * (x.lvl - 1)) * (1 + x.might + teamOn(h, 'might')); }
  function rawOf(h, x, crit) {
    return blowOf(h, x) * x.wp.dmg * (x.style === 'duel' ? HD.styles.duel.dmg : 1) * (crit ? (x.wp.critMul || 1.5) : 1);
  }
  function pierceOf(x) {
    var p = x.wp.pierce;
    if (x.style === 'duel') p = Math.max(p, HD.styles.duel.pierce[x.lvl >= 5 ? 2 : x.lvl >= 3 ? 1 : 0]);
    return p;
  }
  function score(h, x, f) {
    var sc;
    if (x.melee) sc = Math.abs(f.s - x.s) + 0.55 * f.claim + f.d * 2 + (x.style === 'cleave' && Math.abs(f.s - x.home) > 0.2 ? 0.5 : 0);
    else {
      sc = f.d + (f.K.ward ? -0.3 : 0);
      if (x.weapon === 'bow' && f.armor > 0) sc += 0.45;
      if (x.weapon === 'axes' && f.armor > 0) sc -= 0.25;
      if (f.hp - f.incoming <= 0) sc += 5;
    }
    if (f.uid === h.focus) sc -= 100;
    return sc;
  }
  /* on the wall: the stretch in front of their place. On a tower: every lane, but nothing right under the wall. */
  function inStretch(x, f) { return x.back ? f.d >= HD.towerBlind : Math.abs(f.s - x.home) <= x.wide; }
  function pickTargets(h, x, n) {
    var reach = reachOf(x), list = [];
    for (var i = 0; i < h.foes.length; i++) { var f = h.foes[i]; if (!f.dead && f.d <= reach && inStretch(x, f)) list.push([score(h, x, f), f]); }
    list.sort(function (a, b) { return a[0] - b[0]; });
    return list.slice(0, n).map(function (p) { return p[1]; });
  }
  function heroes(h, dt) {
    var i, j, x, y, f, g, want, a, b;
    for (i = 0; i < h.foes.length; i++) h.foes[i].claim = 0;
    /* help from a Support hero reaches the places right next to theirs */
    for (i = 0; i < h.heroes.length; i++) { h.heroes[i].haste = 0; h.heroes[i].might = 0; }
    for (i = 0; i < h.heroes.length; i++) {
      y = h.heroes[i]; if ((y.help !== 'haste' && y.help !== 'might') || y.moving) continue;
      a = HD.helps[y.help].amt * (y.back ? HD.towerHelp : 1);
      for (j = 0; j < h.heroes.length; j++) { x = h.heroes[j]; if (x !== y && Math.abs(x.home - y.home) <= HD.beside && a > x[y.help]) x[y.help] = a; }
    }
    for (i = 0; i < h.heroes.length; i++) {
      x = h.heroes[i];
      /* each button fills by itself while it has uses left; the ultimate (the first) can be hurried by another hero's skill */
      for (j = 0; j < x.btn.length; j++) {
        b = x.btn[j];
        if (b.on > 0) b.on -= dt;
        else if (b.left > 0 && b.charge < 1) b.charge = Math.min(1, b.charge + dt / b.u.every * (j ? 1 : 1 + teamOn(h, 'charge', x.i)));
      }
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
      if (!x.fights) { x.target = 0; continue; }      /* a blade or a spear on a tower: they help, they do not strike */
      f = x.target ? byUid(h, x.target) : null;
      if (f && (f.dead || f.d > reachOf(x) || !inStretch(x, f) || (h.focus && h.focus !== f.uid && x.cd <= 0))) f = null;
      if (!f && x.busy <= 0) { f = pickTargets(h, x, 1)[0] || null; }
      x.target = f ? f.uid : 0;
      /* a step towards what they fight, never far from their place */
      if (x.busy <= 0) {
        want = x.melee && f ? Math.max(x.home - x.lean, Math.min(x.home + x.lean, f.s)) : x.home;
        g = want - x.s; x.s += Math.max(-0.9 * dt, Math.min(0.9 * dt, g));
      }
      if (!f) continue;
      if (x.melee) f.claim++;
      if (x.cd > 0 || x.busy > 0) continue;
      attack(h, x, f);
    }
  }
  /* ---------- moving a hero to another place: along the wall, or up to a tower and down again ---------- */
  function canMove(h, i, place) {
    var x = h.heroes[i], k, y = null;
    if (!x || h.over || !(place >= 0 && place < NP) || place !== Math.floor(place) || place === x.place) return false;
    if (place >= NW && !H.towerOpen(place, h.towers)) return false;
    if (!H.canStand(x.weapon, x.role, place)) return false;
    for (k = 0; k < h.heroes.length; k++) if (h.heroes[k].place === place) y = h.heroes[k];
    return !y || H.canStand(y.weapon, y.role, x.place);
  }
  function setPlace(h, x, place) {
    var was = x.back;
    x.place = place; x.home = H.placeS(place); x.back = place >= NW; x.fights = !(x.back && x.melee);
    x.moving = true; x.target = 0; x.movedAt = h.t;
    if (was !== x.back) x.busy = Math.max(x.busy, HD.climb);
  }
  function move(h, i, place) {
    if (!canMove(h, i, place)) return false;
    var x = h.heroes[i], y = null, k;
    for (k = 0; k < h.heroes.length; k++) if (h.heroes[k].place === place) y = h.heroes[k];
    if (y) setPlace(h, y, x.place);      /* someone is there: the two change places */
    setPlace(h, x, place); h.moves++;
    ev(h, 'move', { i: i, place: place, swap: y ? y.i : -1 });
    return true;
  }
  function attack(h, x, f) {
    var every = everyOf(h, x), dur = Math.min(0.7, every * 0.9), wind = dur * 0.457, wp = x.wp, shots = 1, targets = [f], pierce = pierceOf(x);
    x.cd = every; x.busy = wind; x.atkT = h.t; x.atkDur = dur;
    if (x.weapon === 'bow') {
      shots = x.lvl >= 5 ? 3 : x.lvl >= 3 ? 2 : 1;
      if (shots > 1) { targets = pickTargets(h, x, shots); if (targets.indexOf(f) < 0) targets[0] = f; while (targets.length < shots) targets.push(f); }
    }
    var uids = [], fly = 0;
    for (var k = 0; k < shots; k++) {
      var t = targets[k], crit = h.rnd() < x.crit, raw = rawOf(h, x, crit), est = estimate(t, raw, pierce);
      fly = wp.fly ? 0.1 + wp.fly * t.d : 0;
      t.incoming += est;
      h.shots.push({ due: h.t + wind + fly, hero: x.i, uid: t.uid, raw: raw, m: teamOn(h, 'might'), crit: crit, pierce: pierce, d: t.d, s: t.s, est: est });
      uids.push(t.uid);
    }
    ev(h, 'atk', { i: x.i, uids: uids, wind: wind, fly: fly, kind: x.weapon });
  }
  /* What a blow leaves behind: a Support hero's chill. */
  function touch(h, x, f) {
    if (!f.dead && x.help === 'chill') slowIt(x, f, HD.helps.chill.slow * (x.back ? HD.towerHelp : 1), HD.helps.chill.hold);
  }
  function landHero(h, sh) {
    var x = h.heroes[sh.hero], wp = x.wp, src = 'h' + x.i, f = byUid(h, sh.uid), p = sh.pierce, i, n, list, hit;
    if (f) f.incoming = Math.max(0, f.incoming - sh.est);
    if (!f || f.dead) { if (x.melee) return; f = nearest(h, sh.d, sh.s, 0.09); if (!f) { ev(h, 'miss', { d: sh.d, s: sh.s, kind: x.weapon }); return; } }
    var d0 = f.d, s0 = f.s;
    if (x.weapon === 'spell') {
      var r = wp.radius * (x.lvl >= 3 ? 1.33 : 1) * (x.lvl >= 5 ? 1.25 : 1);
      ev(h, 'burst', { d: d0, s: s0, r: r, kind: 'spell', i: x.i });
      list = h.foes.filter(function (g) { return !g.dead && dist(g.d, g.s, d0, s0) <= r; });
      for (i = 0; i < list.length; i++) { hurt(h, list[i], sh.raw, p, src, sh.crit, 'spell', sh.m); touch(h, x, list[i], list[i] === f); }
      return;
    }
    hurt(h, f, sh.raw, p, src, sh.crit, x.weapon, sh.m); touch(h, x, f, true);
    if (x.weapon === 'blade') {
      if (x.style === 'duel') return;            /* a duellist's blow is for one enemy */
      n = wp.cleave + (x.lvl >= 3 ? 1 : 0); var reach = reachOf(x) + 0.02;
      list = h.foes.filter(function (g) { return !g.dead && g !== f && g.d <= reach && Math.abs(g.s - s0) <= 0.5; })
        .sort(function (a, b) { return Math.abs(a.s - s0) - Math.abs(b.s - s0); }).slice(0, n);
      for (i = 0; i < list.length; i++) { hurt(h, list[i], sh.raw * (x.lvl >= 5 ? 1 : wp.cleaveDmg), p, src, false, 'blade', sh.m); touch(h, x, list[i], false); }
    } else if (x.weapon === 'spear') {
      n = wp.line + (x.lvl >= 3 ? 1 : 0);
      list = h.foes.filter(function (g) { return !g.dead && g !== f && g.d >= d0 - 0.005 && g.d <= d0 + 0.07 * (n + 1) && Math.abs(g.s - s0) <= 0.28; })
        .sort(function (a, b) { return a.d - b.d; }).slice(0, n);
      for (i = 0; i < list.length; i++) { hurt(h, list[i], sh.raw * wp.lineDmg, p, src, false, 'spear', sh.m); touch(h, x, list[i], false); }
    } else if (x.weapon === 'axes') {
      n = (x.lvl >= 3 ? 1 : 0) + (x.lvl >= 5 ? 1 : 0); hit = [f];
      for (i = 0; i < n; i++) {
        var g = nearest(h, d0, s0, 0.16, hit); if (!g) break;
        ev(h, 'glance', { from: [d0, s0], uid: g.uid });
        hit.push(g); d0 = g.d; s0 = g.s; hurt(h, g, sh.raw * 0.6, p, src, false, 'axes', sh.m); touch(h, x, g, false);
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
  /* Where it would move the heroes, along the wall only: it leaves a hero on a tower where the player put them.
     A blade or a spear with nothing coming down their own lane goes to the nearest lane that has enemies close and nobody
     holding it. A hero with a thrown or shot weapon goes to a free place with clearly more to aim at.
     look is how many seconds ahead it pays attention: the Auto button reacts late, the balance checks' careful player early. */
  function arrange(h, look) {
    var L = HD.lanes, eta = [], mass = [], guard = [], held = [], i, l, f, x, t;
    for (l = 0; l < L; l++) { eta.push(99); mass.push(0); guard.push(0); held.push(null); }
    for (i = 0; i < h.foes.length; i++) {
      f = h.foes[i]; if (f.dead || f.stand) continue;
      t = Math.max(0, f.d - WALL) / Math.max(0.001, f.v * (1 - f.slow));
      if (t < eta[f.lane]) eta[f.lane] = t;
      if (t <= look) mass[f.lane] += f.hp / h.ref;
    }
    /* a lane is held by a blade or a spear standing in it; a cleaver whose own lane is clear also holds the lanes beside it */
    function calm(x) {
      if (eta[x.place] <= look) return false;
      return x.style !== 'cleave' || !((x.place > 0 && eta[x.place - 1] <= look) || (x.place < L - 1 && eta[x.place + 1] <= look));
    }
    for (i = 0; i < h.heroes.length; i++) { x = h.heroes[i]; if (!x.back && x.melee) guard[x.place] = 2; }
    for (i = 0; i < h.heroes.length; i++) {
      x = h.heroes[i]; if (x.back || x.style !== 'cleave' || x.moving || eta[x.place] <= look) continue;
      if (x.place > 0 && !guard[x.place - 1]) guard[x.place - 1] = 1;
      if (x.place < L - 1 && !guard[x.place + 1]) guard[x.place + 1] = 1;
    }
    var free = h.heroes.filter(function (x) { return x.melee && !x.back && calm(x) && !x.moving && x.busy <= 0 && h.t - x.movedAt >= 1; }), need = [];
    for (l = 0; l < L; l++) if (eta[l] <= look && !guard[l]) need.push(l);
    need.sort(function (a, b) { return eta[a] - eta[b] || mass[b] - mass[a]; });
    for (i = 0; i < need.length && free.length; i++) {
      l = need[i];
      free.sort(function (a, b) { return Math.abs(a.place - l) - Math.abs(b.place - l); });
      x = free.shift(); move(h, x.i, l);
    }
    /* thrown and shot weapons on the wall: a free place with clearly more in their stretch */
    for (i = 0; i < h.heroes.length; i++) {
      x = h.heroes[i]; if (x.melee || x.back || x.moving || x.busy > 0 || h.t - x.movedAt < 3) continue;
      held = []; h.heroes.forEach(function (y) { held[y.place] = y; });
      var reach = reachOf(x) + 0.2, best = x.place, bn = -1, cur = 0, p, n, k;
      for (p = 0; p < NW; p++) {
        if (held[p] && held[p] !== x) continue;
        n = 0; for (k = 0; k < h.foes.length; k++) { f = h.foes[k]; if (!f.dead && f.d <= reach && Math.abs(f.s - HD.places[p]) <= x.wp.wide) n += EFF[x.weapon][f.kind]; }
        if (p === x.place) cur = n;
        if (n > bn + 1e-9 || (Math.abs(n - bn) <= 1e-9 && Math.abs(p - 2) < Math.abs(best - 2))) { bn = n; best = p; }
      }
      if (best !== x.place && bn >= cur + 3) move(h, x.i, best);
    }
  }
  /* Where an ultimate lands: the enemies within its reach and width, measured from the hero's place. From a tower, every lane. */
  function zone(h, x, u) {
    var out = [], i, f, l, n, best = -1, reach = u.reach || reachOf(x), wide = x.back ? 9 : (u.wide || x.wide), at = x.home;
    if (x.back && u.lane) {      /* a one-lane skill from a tower goes down the busiest lane */
      n = []; for (l = 0; l < HD.lanes; l++) n.push(0);
      for (i = 0; i < h.foes.length; i++) { f = h.foes[i]; if (!f.dead && f.d <= reach) n[f.lane]++; }
      for (l = 0; l < HD.lanes; l++) if (n[l] > best) { best = n[l]; at = H.laneS(l); }
      wide = u.wide;
    }
    for (i = 0; i < h.foes.length; i++) { f = h.foes[i]; if (!f.dead && f.d <= reach && Math.abs(f.s - at) <= wide) out.push(f); }
    return out;
  }
  function isBig(f) { return f.big; }
  var TEAM = ['haste', 'might', 'gate', 'slow', 'charge', 'bigMight'];
  /* which enemies a skill picks out of those it could land on */
  var PICK = {
    front: function (a, c) { return a.d - c.d; },
    fast: function (a, c) { return c.v - a.v || a.d - c.d; },
    strong: function (a, c) { return c.hp - a.hp; },
    wounded: function (a, c) { return a.hp / a.max - c.hp / c.max || c.hp - a.hp; }
  };
  /* Is this a big moment? The side that plays itself keeps its buttons for these: an elite or a boss on the road, a crowd
     at the wall, or the gate under half. late: everything has set out, so there is nothing left to save a button for. */
  function moment(h) {
    var g = h.gate, A = HD.autoSave, i, f, m = { big: false, bigLeft: false, wall: 0, bigWall: false, road: 0, low: g.hp < A.gate * g.max, danger: g.hp < A.danger * g.max, late: h.qi >= h.queue.length };
    for (i = 0; i < h.foes.length; i++) {
      f = h.foes[i]; if (f.dead) continue;
      m.road++; if (f.big) { m.bigLeft = true; if (f.d < 0.6) m.big = true; }
      if (f.stopped && (f.stand || f.rank <= 1)) { m.wall++; if (f.big) m.bigWall = true; }
    }
    m.crowd = m.wall >= A.crowd;
    return m;
  }
  /* the enemies a strike or a sweep lands on, out of those in its zone, the way special() takes them */
  function aimed(h, u, list) {
    var j, f = null;
    if (u.kind === 'strike') {      /* the enemy the player marked, if it is within reach, then the strongest (or the most wounded) */
      list = list.slice().sort(PICK[u.aim] || PICK.strong);
      for (j = 0; j < list.length; j++) if (list[j].uid === h.focus) { f = list[j]; list.splice(j, 1); list.unshift(f); break; }
      return list.slice(0, 1 + (u.more || 0));
    }
    if (u.kind === 'blast' && u.pick) return list.slice().sort(PICK[u.pick]).slice(0, u.max);
    return list;
  }
  /* is an elite or a boss still on its feet in the lanes this hero's skill covers? Then a strike waits for it. */
  function bigComing(h, x, u) {
    var wide = x.back ? 9 : (u.wide || x.wide), i, f;
    for (i = 0; i < h.foes.length; i++) { f = h.foes[i]; if (!f.dead && f.big && Math.abs(f.s - x.home) <= wide) return true; }
    return false;
  }
  /* would the side that plays itself set this button off now? First: would it do its job. Then: is the moment big enough. */
  function wantUlt(h, x, b, m) {
    var u = b.u, k = u.kind, g = h.gate, i, f, n = 0, near = false, list, ok;
    for (i = 0; i < h.foes.length; i++) { f = h.foes[i]; if (!f.dead && f.stopped && (f.stand || f.rank <= 1) && Math.abs(f.s - x.s) <= (u.guard || HD.guardWide)) { n++; if (f.big) near = true; } }
    if (k === 'mend') ok = g.hp <= (1 - u.heal - 0.03) * g.max;
    else if (k === 'shield') ok = (m.wall >= 4 || m.bigWall) && !h.wardLeft();
    else if (k === 'hold') ok = n >= 4 || near || (g.hp < 0.5 * g.max && n >= 2);
    else if (k === 'fill' || (k === 'team' && u.charge)) {
      for (i = 0, n = 0; i < h.heroes.length; i++) if (i !== x.i && h.heroes[i].btn[0].left > 0 && h.heroes[i].btn[0].charge <= (u.amt ? 1 - u.amt : 0.8)) n++;
      ok = n >= Math.min(2, h.heroes.length - 1) && n > 0 && !(u.charge && teamOn(h, 'charge'));
    }
    else if (k === 'team') {
      if (TEAM.some(function (key) { return u[key] && (teamOn(h, key) >= u[key] || (key === 'bigMight' && teamOn(h, 'might') >= u[key])); })) ok = false;      /* one at least as strong is up */
      else if (u.gate) ok = m.wall >= 6 || m.bigWall || (g.hp < 0.5 * g.max && m.wall >= 3);
      else if (u.bigMight) ok = m.big;
      else ok = m.road >= (u.slow ? 12 : 10) || m.big;
    }
    else if (k === 'fury') { list = pickTargets(h, x, 9); ok = list.length >= 3 || list.some(isBig); }
    else {
      list = zone(h, x, u);
      if (!x.fights) ok = (u.heal && g.hp <= (1 - u.heal - 0.03) * g.max) || (u.soft && list.some(isBig) && !refusal(h, x, b, list));
      /* a strike is for an elite, a boss or a very tough enemy; with none of those coming down its lanes, the strongest enemy there will do */
      else if (k === 'strike') ok = list.some(function (f) { return f.big || f.hp >= 5 * h.ref; }) || (list.length > 0 && !bigComing(h, x, u));
      else ok = list.length >= (u.need || 4) || list.some(isBig);
    }
    if (!ok) {
      /* Nothing left to save it for: every enemy has set out and no elite or boss is still on its feet,
         so whatever it can land on will do. A button that only fills other buttons is left alone. */
      if (!m.late || m.bigLeft || k === 'fill' || (k === 'team' && u.charge)) return false;
      if (k === 'mend') return g.hp < g.max;
      if (k === 'shield') return m.wall > 0 && !h.wardLeft();
      if (k === 'hold') return n > 0;
      if (k === 'team') return (u.gate ? m.wall > 0 : m.road > 0) && ['haste', 'might', 'gate', 'slow'].some(function (key) { return u[key] && teamOn(h, key) < u[key]; });
      if (k === 'fury') return list.length > 0;
      return !refusal(h, x, b, list);
    }
    if (m.late) return true;
    if (!(m.big || m.crowd || m.low)) return false;
    return !(b.left <= HD.autoSave.keep && h.act() < HD.acts.n - 1 && !m.danger);
  }
  function autoPlay(h) {
    var i, j, x, f, b, m = null;
    if (h.t >= h.autoAt) {
      h.autoAt = h.t + 0.1;
      var seer = null;
      for (i = 0; i < h.foes.length; i++) { f = h.foes[i]; if (!f.dead && f.K.ward && f.d < 0.9 && (!seer || f.d < seer.d)) seer = f; }
      h.focus = seer ? seer.uid : (h.focus && byUid(h, h.focus) ? h.focus : 0);
      for (i = 0; i < h.heroes.length; i++) {
        x = h.heroes[i]; if (x.moving) continue;
        for (j = 0; j < x.btn.length; j++) { b = x.btn[j]; if (b.charge >= 1 && b.left > 0) { m = m || moment(h); if (wantUlt(h, x, b, m)) special(h, i, j); } }
      }
    }
    if (h.auto !== 'still' && h.t >= h.arrAt) { h.arrAt = h.t + 0.5; arrange(h, h.auto === 'smart' ? HD.carefulLook : HD.autoLook); }
  }
  /* Why a button cannot be set off now, as a word the screen can explain; '' when it can. list: the enemies it could land on. */
  function refusal(h, x, b, list) {
    var u = b.u, kd = u.kind, g = h.gate, j, y;
    if (b.left <= 0) return 'uses';
    if (b.charge < 1) return 'charge';
    if (list) {
      if (x.fights) return list.length ? '' : 'target';
      if (u.heal && g.hp < g.max) return '';
      /* only the weakening is left from a tower: it must change something for at least one enemy it lands on */
      if (u.soft && list.length) return aimed(h, u, list).some(function (f) { return !(f.fx && f.fx.soft && covered(f.fx.soft, h.t, u.soft, u.softT)); }) ? '' : 'covered';
      return u.heal ? 'whole' : u.soft ? 'target' : 'tower';
    }
    if (kd === 'mend') return g.hp >= g.max ? 'whole' : '';
    if (kd === 'shield') return covered(g.wards, h.t, u.amt * g.max, u.dur) ? 'covered' : '';
    if (kd === 'team') {
      /* faster charging for the others, and nothing else: it needs another hero with a use left */
      if (u.charge && !TEAM.some(function (key) { return key !== 'charge' && u[key]; })) { for (j = 0, y = null; j < h.heroes.length; j++) if (j !== x.i && h.heroes[j].btn[0].left > 0) y = h.heroes[j]; if (!y) return 'nobody'; }
      return TEAM.every(function (key) { return !u[key] || covered(h.team[key], h.t, u[key], u.dur) || (key === 'bigMight' && covered(h.team.might, h.t, u[key], u.dur)); }) ? 'covered' : '';
    }
    if (kd === 'fill') { for (j = 0; j < h.heroes.length; j++) { y = h.heroes[j].btn[0]; if (j !== x.i && y.left > 0 && y.charge < 1) return ''; } return 'nobody'; }
    return '';
  }
  /* Set off one of a hero's buttons: k is 0 for the ultimate. It is refused, and kept, when it is not charged, has no uses
     left, has nothing to land on, or would do nothing because a stronger one of its kind is already up. */
  function special(h, i, k) {
    var x = h.heroes[i], b = x && x.btn[k || 0];
    if (!b || h.over || h.offer) return false;
    var u = b.u, kd = u.kind, g = h.gate, src = 'h' + x.i, blow = blowOf(h, x), raw = blow * (u.dmg || 0), list = H.strikes(u) ? zone(h, x, u) : null, uids = null, f, j, t, y, big, d0, s0, main, cast, paid = false;
    var part = !!list && !x.fights;      /* a blade or a spear on a tower keeps only the mend or the weakening */
    if (refusal(h, x, b, list)) return false;
    b.charge = 0; b.left--; b.used++; x.used++; cast = ++h.casts;
    if (u.quick) put(x.quick, h.t, u.quick, h.t + u.quickT);
    if (kd === 'fury') { b.on = u.dur; x.cd = Math.min(x.cd, 0.1); }
    else if (kd === 'hold') b.on = u.dur;
    else if (kd === 'mend') {
      if (u.over) { h.mends.push({ rate: u.heal * g.max / u.over, left: u.heal * g.max, by: x.i }); b.on = u.over; }
      else mendGate(h, x, u.heal);
    }
    else if (kd === 'shield') { put(g.wards, h.t, u.amt * g.max, h.t + u.dur, x.i); b.on = u.dur; }
    else if (kd === 'team') { b.on = u.dur; TEAM.forEach(function (key) { if (u[key]) put(h.team[key], h.t, u[key], h.t + u.dur, x.i); }); }
    else if (kd === 'fill') { for (j = 0; j < h.heroes.length; j++) { y = h.heroes[j].btn[0]; if (j !== x.i && y.left > 0) y.charge = Math.min(1, y.charge + u.amt); } }
    else if (kd === 'strike') {
      if (list.length) {
        list = aimed(h, u, list);
        uids = list.map(function (f) { return f.uid; });
        d0 = list[0].d; s0 = list[0].s;
        for (t = 0; t < list.length; t++) {
          f = list[t];
          if (part) { if (u.soft) fxPut(h, f, 'soft', u.soft, u.softT); continue; }
          big = f.big;
          hurt(h, f, blow * (u.low && f.hp < 0.5 * f.max ? u.low : u.dmg) + (u.def ? x.def * u.def * (1 + HD.lvlDmg * (x.lvl - 1)) : 0), u.pierce || 0, src, true, 'ult');
          if (f.dead) { if (u.mend) mendGate(h, x, u.mend); if (u.refund && big && !paid) { paid = true; b.charge = Math.min(1, b.charge + u.refund); }      /* once for each use */ }
          else leave(h, x, u, f, blow, src, cast);
        }
        if (!part && u.around) for (j = 0; j < h.foes.length; j++) { y = h.foes[j]; if (!y.dead && dist(y.d, y.s, d0, s0) <= u.around) slowIt(x, y, u.slow, u.slowT); }
      }
      if (u.heal) mendGate(h, x, u.heal);
    } else if (kd === 'rain') {
      list.sort(function (a, b) { return (b.stand ? 1 : 0) - (a.stand ? 1 : 0) || a.d - b.d; });
      uids = [];
      for (j = 0; j < u.n; j++) { f = list[j % list.length]; uids.push(f.uid); h.shots.push({ due: h.t + 0.5 + 0.03 * j, def: 'rain', src: src, uid: f.uid, raw: raw, m: teamOn(h, 'might'), pierce: u.pierce || 0, d: f.d, s: f.s, est: 0, u: u, i: x.i, blow: blow, cast: cast }); }
    } else if (kd === 'blast') {
      if (u.pick) { list.sort(PICK[u.pick]); list = list.slice(0, u.max); }
      uids = list.map(function (f) { return f.uid; });
      if (part) { if (u.soft) list.forEach(function (f) { fxPut(h, f, 'soft', u.soft, u.softT); }); }
      else {
        main = null;      /* full force on one enemy: the one the player marked, otherwise the strongest */
        if (u.main) { for (j = 0; j < list.length; j++) if (list[j].uid === h.focus) main = list[j]; if (!main) for (j = 0; j < list.length; j++) if (!main || list[j].hp > main.hp) main = list[j]; }
        for (t = 0; t < (u.times || 1); t++) for (j = 0; j < list.length; j++) {
          f = list[j]; if (f.dead) continue;
          hurt(h, f, f === main ? blow * u.main : raw, u.pierce || 0, src, false, 'ult');
          if (!f.dead) leave(h, x, u, f, blow, src, cast);
        }
      }
    }
    ev(h, 'special', { i: i, k: k || 0, id: u.id || kd, kind: kd, name: u.name, uids: uids, reach: u.reach || 0, wide: x.back ? (u.lane ? u.wide : 9) : (u.wide || 0),
      s: x.back && u.lane && list && list.length ? H.laneS(list[0].lane) : x.home, part: part });
    return true;
  }

  /* ---------- the horde ---------- */
  function hitGate(h, f) {
    var g = h.gate, raw = f.dmg * (1 - fxOf(f, 'soft', h.t)), dmg = Math.max(raw * 0.3, raw - gateArmor(h, f.s)), cut = 0, soak = 0, i, j, x, c, tm, w, who = null, best = null;
    /* a hold such as Shield Wall covers only the stretch its hero stands at (wider with One More); of two the stronger one holds */
    for (i = 0; i < h.heroes.length; i++) {
      x = h.heroes[i]; c = 0;
      for (j = 0; j < x.btn.length; j++) if (x.btn[j].on > 0 && x.btn[j].u.kind === 'hold' && x.btn[j].u.cut > c && Math.abs(f.s - x.s) <= (x.btn[j].u.guard || HD.guardWide)) c = x.btn[j].u.cut;
      if (c > cut) { cut = c; who = x; }
    }
    tm = teamOn(h, 'gate');
    if (who) who.held += dmg * cut * (1 - tm);      /* for the report only */
    dmg *= (1 - cut) * (1 - tm);
    /* wards never add up: the one with the most left soaks the blow, and every ward that is up is worn down by it */
    for (i = 0; i < g.wards.length; i++) { w = g.wards[i]; if (w[1] > h.t && w[0] > 0 && (!best || w[0] > best[0])) best = w; }
    if (best) {
      soak = Math.min(best[0], dmg); dmg -= soak; if (h.heroes[best[2]]) h.heroes[best[2]].warded += soak;
      for (i = 0; i < g.wards.length; i++) { w = g.wards[i]; if (w[1] > h.t) w[0] = Math.max(0, w[0] - soak); }
    }
    g.hp -= dmg;
    ev(h, 'gate', { uid: f.uid, dmg: dmg, ranged: f.d > 0.2, s: f.s });
  }
  function foes(h, dt) {
    var list = h.foes, i, f, K, anyWall = false, frost = h.defs.frost, ditch = h.defs.ditch, tslow = teamOn(h, 'slow'), sv;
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
      if (f.bleed) { bleed(h, f, dt); if (f.dead) continue; }
      if (f.slowT > 0) f.slowT -= dt; else f.slow = 0;
      if (frost && f.d >= frost.def.from && f.d <= frost.def.to) { f.slow = Math.max(f.slow, frost.def.slow[frost.i] * (f.big ? 0.5 : 1)); f.slowT = frost.def.hold[frost.i]; }
      if (ditch && f.d <= ditch.def.to && ditch.def.slow[ditch.i]) { sv = ditch.def.slow[ditch.i] * (f.big ? 0.5 : 1); if (sv > f.slow) { f.slow = sv; f.slowT = Math.max(f.slowT, 0.3); } }
      if (tslow) { sv = tslow * (f.big ? 0.5 : 1); if (sv > f.slow) { f.slow = sv; f.slowT = Math.max(f.slowT, 0.3); } }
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
        bt.stun = Math.max(bt.stun, df.stun[L] * (bt.big ? 0.5 : 1));
        hurt(h, bt, df.dmg[L] * P, 0.5, 'thunder', false, 'thunder');
        for (k = 0; k < df.chain[L]; k++) {
          var g = nearest(h, d0, s0, 0.2, struck); if (!g) break;
          struck.push(g); d0 = g.d; s0 = g.s; path.push([d0, s0]);
          g.stun = Math.max(g.stun, df.stun[L] * 0.5 * (g.big ? 0.5 : 1));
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
    if (h.over || h.offer) return;      /* an offered skill stops the fight until the player has chosen */
    h.t += dt; h.tick++;
    var i, sh, f, x;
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
        if (f) { hurt(h, f, sh.raw, sh.pierce, sh.src || sh.def, false, sh.def, sh.m); if (sh.u && !f.dead) leave(h, h.heroes[sh.i], sh.u, f, sh.blow, sh.src, sh.cast); }      /* a skill's arrows leave what the skill leaves */
        else ev(h, 'miss', { d: sh.d, s: sh.s, kind: sh.def });
      } else landHero(h, sh);
    }
    for (i = h.foes.length - 1; i >= 0; i--) if (h.foes[i].dead) h.foes.splice(i, 1);
    /* the gate: the menders among the Support heroes mend it all through the fight */
    var g = h.gate, mend = 0;
    for (i = 0; i < h.heroes.length; i++) {
      x = h.heroes[i];
      if (x.help === 'mend') mend += x.atk * HD.mend * (1 + 0.25 * (x.lvl - 1)) * (x.back ? HD.towerHelp : 1);
    }
    var was;
    if (mend && g.hp < g.max) {
      was = g.hp; g.hp = Math.min(g.max, g.hp + mend * dt);
      for (i = 0; i < h.heroes.length; i++) { x = h.heroes[i]; if (x.help === 'mend') x.mended += (g.hp - was) * x.atk * HD.mend * (1 + 0.25 * (x.lvl - 1)) * (x.back ? HD.towerHelp : 1) / mend; }
    }
    /* a mend that is spread over a few seconds */
    for (i = h.mends.length - 1; i >= 0; i--) {
      x = h.mends[i]; was = Math.min(x.left, x.rate * dt); x.left -= was;
      mend = g.hp; g.hp = Math.min(g.max, g.hp + was); h.heroes[x.by].mended += g.hp - mend;
      if (x.left <= 1e-9) h.mends.splice(i, 1);
    }
    if (h.qi >= h.queue.length && !h.foes.length) { h.over = 'win'; ev(h, 'end', { win: true }); }
  }

  function result(h) {
    var g = Math.max(0, h.gate.hp / h.gate.max), win = h.over === 'win', rows = [], t = Math.max(1, h.t);
    h.heroes.forEach(function (x) { var v = h.dmg['h' + x.i] || 0; rows.push({ key: 'h' + x.i, hero: x.id, name: x.name, sub: x.wp.name + ' · level ' + x.lvl, total: v, dps: v / t, got: x.got.slice(), kills: h.slain['h' + x.i] || 0, used: x.used, ult: x.ult.name, btn: x.btn.map(function (b, j) { return { name: b.u.name, used: b.used, left: b.left, learned: j > 0, mods: b.mods.slice() }; }), mended: x.mended, warded: x.warded, held: x.held, slows: x.slows, help: x.help, fights: x.fights,
      idle: !x.fights && !(v > 0),      /* ends where they cannot strike from, and dealt no damage all fight */
      beside: h.heroes.filter(function (y) { return y !== x && Math.abs(y.home - x.home) <= HD.beside; }).length }); });
    h.defList.forEach(function (x) { if (x.key === 'frost') return; var v = h.dmg[x.key] || 0; rows.push({ key: x.key, def: x.key, name: x.def.name, sub: 'Defence · level ' + x.lvl, total: v, dps: v / t, kills: h.slain[x.key] || 0 }); });
    rows.sort(function (a, b) { return b.total - a.total; });
    return { win: win, stars: win ? H.starsFor(g) : 0, gate: g, time: h.t, rows: rows, kills: h.kills, total: h.total, moves: h.moves, gateMax: h.gate.max,
      fallen: h.fallen, picks: h.picks.map(function (p) { return { hero: h.heroes[p.i].id, type: p.type, key: p.key, name: p.name }; }) };
  }
  /* Play a whole fight without a screen. Used by the balance checks. */
  H.run = function (o) {
    o.quiet = true; if (!o.auto) o.auto = 'smart';
    var h = H.create(o), dt = 0.05, guard = 0;
    while (!h.over && guard++ < 20 * 1500) h.step(dt);
    if (!h.over) h.over = 'lose';
    return h.result();
  };
})();
