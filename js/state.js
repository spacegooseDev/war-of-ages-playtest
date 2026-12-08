/* War of Ages web tester: the player's saved game and everything that changes it.
   Kept in the browser (localStorage). A save code moves it to another device. No server, no accounts yet. */
(function () {
  var root = typeof window !== 'undefined' ? window : globalThis;
  var W = root.WOA, D = W.D, C = W.Calc;
  var S = W.State = {};
  var KEY = 'woa.save.v1';   /* where the browser keeps the game. The name stays the same so earlier saves are found. */
  var mem = {};
  var LS = null; try { LS = (typeof window !== 'undefined' && window && window.localStorage) || null; } catch (e) { LS = null; }
  var store = {
    get: function (k) { try { return LS ? LS.getItem(k) : (mem[k] || null); } catch (e) { return mem[k] || null; } },
    set: function (k, v) { try { if (LS) LS.setItem(k, v); else mem[k] = v; } catch (e) { mem[k] = v; } },
    del: function (k) { try { if (LS) LS.removeItem(k); } catch (e) {} delete mem[k]; }
  };
  var rnd = W.rng((Date.now() ^ 0x5bd1e995) >>> 0);
  S.random = function () { return rnd(); };

  function newMats(pack) { var m = {}; D.matOrder.forEach(function (k) { m[k] = (pack && pack[k]) || 0; }); return m; }
  /* Horde Defense: stars per stage, what the stronghold has built, who stands at which of the wall's five places (wall, left to right;
     saves from before build 0.6.0 have team instead), which defences are manned. */
  function freshHorde() { return { stages: {}, build: {}, team: [], defs: ['volley'], bonus: 0, auto: false, speed: 1, picks: {} }; }
  S.fresh = function () {
    var d = { v: 2, created: Date.now(), isNew: true,
      profile: { name: 'Wanderer', avatar: 'torvald', border: 'iron' },
      account: { lvl: 1, xp: 0 }, silver: 300, mats: newMats(D.rewards.start),
      heroes: {}, items: [], held: [], bagBought: 0, nextItem: 1, stages: {}, team: D.starters.slice(),
      summon: { miss: 0, newFirst: true, count: 0 }, tune: {},
      settings: { sfx: 0.8, music: 0.5, muted: false, rec: true, speed: 1, auto: false, autoFree: false, upright: false, junk: { common: 6, rare: 0, epic: 0, legendary: 0, upgraded: false } },
      stats: { fights: 0, wins: 0, silver: 0, gear: 0 }, seen: {}, horde: freshHorde() };
    D.starters.forEach(function (id) { d.heroes[id] = { lvl: 1, xp: 0, rank: 0, copies: 0 }; });
    return d;
  };
  /* A game saved before summoning existed (version 1) is carried over, never wiped: War Horns become base material,
     and the two starters it did not have join at the level of its strongest hero. */
  function migrate(d) {
    if (d.v !== 1) return d;
    if (!d.heroes || typeof d.heroes !== 'object') d.heroes = {};
    var best = 1, id; for (id in d.heroes) best = Math.max(best, Math.round(d.heroes[id] && d.heroes[id].lvl) || 1);
    d.mats = newMats(D.rewards.start); d.mats.base += Math.ceil((+d.horns || 0) / 2); delete d.horns;
    D.starters.forEach(function (sid) { if (!d.heroes[sid]) d.heroes[sid] = { lvl: Math.min(D.maxLevel, best), xp: 0 }; });
    d.v = 2; d.note = 'summoning';
    return d;
  }
  function own(o, k) { return typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k); }
  function plain(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
  function repair(d) {
    var f = S.fresh();
    if (!d || typeof d !== 'object' || (d.v !== 1 && d.v !== 2)) return f;
    d = migrate(d);
    ['profile', 'account', 'settings', 'stats', 'seen', 'heroes', 'stages', 'mats', 'summon', 'tune'].forEach(function (k) { if (!d[k] || typeof d[k] !== 'object') d[k] = f[k]; });
    D.matOrder.forEach(function (k) { d.mats[k] = (typeof d.mats[k] === 'number' && d.mats[k] >= 0) ? Math.floor(d.mats[k]) : 0; });
    d.summon.miss = Math.max(0, Math.round(d.summon.miss) || 0); d.summon.count = Math.max(0, Math.round(d.summon.count) || 0); d.summon.newFirst = d.summon.newFirst !== false;
    for (var k in f.settings) if (d.settings[k] === undefined) d.settings[k] = f.settings[k];
    for (var k2 in f.stats) if (typeof d.stats[k2] !== 'number') d.stats[k2] = 0;
    if (!Array.isArray(d.items)) d.items = [];
    if (!Array.isArray(d.team)) d.team = [];
    if (typeof d.silver !== 'number' || !(d.silver >= 0)) d.silver = 0;
    if (typeof d.nextItem !== 'number') d.nextItem = 1 + d.items.reduce(function (a, it) { return Math.max(a, it.id || 0); }, 0);
    /* a hero's record or a stage's record that is not an object cannot be read: it is dropped, as if it had never been there */
    for (var sk0 in d.stages) if (!plain(d.stages[sk0])) delete d.stages[sk0];
    for (var id in d.heroes) { if (!D.heroes[id] || !plain(d.heroes[id])) { delete d.heroes[id]; continue; } var h = d.heroes[id]; h.lvl = W.clamp(Math.round(h.lvl) || 1, 1, D.maxLevel); h.xp = Math.max(0, Math.round(h.xp) || 0); h.rank = W.clamp(Math.round(h.rank) || 0, 0, D.summon.rankMax); h.copies = Math.max(0, Math.round(h.copies) || 0); }
    D.starters.forEach(function (id) { if (!d.heroes[id]) d.heroes[id] = { lvl: 1, xp: 0, rank: 0, copies: 0 }; });
    d.joinNote = Array.isArray(d.joinNote) ? d.joinNote.filter(function (id) { return typeof id === 'string' && d.heroes[id]; }) : [];
    d.items = d.items.filter(function (it) { return it && D.slots[it.slot] && D.sets[it.set] && D.rarity[it.rarity]; });
    d.items.forEach(function (it) { if (it.on && !d.heroes[it.on]) it.on = null; it.lvl = W.clamp(it.lvl || 0, 0, D.gearMaxLevel); if (!Array.isArray(it.subs)) it.subs = []; });
    /* The bag since 0.14.0: how many times space was bought, and the pieces held because the bag was full. A save from
       before has neither. A bag already over its size keeps every piece where it is: nothing is moved or sold here.
       A held piece that cannot be read is dropped, and one whose number is missing or taken gets a new number. */
    d.bagBought = W.clamp(Math.round(d.bagBought) || 0, 0, D.bag.prices.length);
    var ids = {}, top = 0;
    d.items.forEach(function (it) { if (typeof it.id === 'number') { ids[it.id] = 1; top = Math.max(top, it.id); } });
    d.held = (Array.isArray(d.held) ? d.held : []).filter(function (it) {
      return it && typeof it === 'object' && own(D.slots, it.slot) && own(D.sets, it.set) && D.rarityOrder.indexOf(it.rarity) >= 0 && own(D.mainBase, it.main);
    });
    d.held.forEach(function (it) {
      it.on = null; it.tier = W.clamp(Math.round(it.tier) || 1, 1, D.gearTiers); it.lvl = W.clamp(Math.round(it.lvl) || 0, 0, D.gearMaxLevel);
      it.subs = (Array.isArray(it.subs) ? it.subs : []).filter(function (x) { return x && own(D.subBase, x.stat) && typeof x.val === 'number' && isFinite(x.val); });
      if (typeof it.name !== 'string' || !it.name) it.name = D.sets[it.set].name + ' ' + D.slotNames[it.slot][it.tier - 1];
      if (typeof it.id !== 'number' || !(it.id > 0) || it.id !== Math.floor(it.id) || ids[it.id]) it.id = 0; else { ids[it.id] = 1; top = Math.max(top, it.id); }
    });
    if (!(d.nextItem > top)) d.nextItem = top + 1;
    d.held.forEach(function (it) { if (!it.id) it.id = d.nextItem++; });
    d.team = d.team.filter(function (id) { return d.heroes[id]; }).slice(0, 4);
    if (!d.team.length) d.team = D.starters.slice();
    if (!d.heroes[d.profile.avatar]) d.profile.avatar = 'torvald';
    d.profile.name = cleanName(d.profile.name) || 'Wanderer';
    d.account.lvl = Math.max(1, Math.round(d.account.lvl) || 1); d.account.xp = Math.max(0, Math.round(d.account.xp) || 0);
    var fh = freshHorde(), hd = d.horde;
    if (!hd || typeof hd !== 'object') hd = d.horde = fh;
    if (!hd.stages || typeof hd.stages !== 'object') hd.stages = {};
    if (!hd.build || typeof hd.build !== 'object') hd.build = {};
    for (var bk in hd.build) { var bd = bk.indexOf('def_') === 0 ? D.horde.defs[bk.slice(4)] : D.horde.builds[bk]; if (!bd) delete hd.build[bk]; else hd.build[bk] = W.clamp(Math.round(hd.build[bk]) || 0, 0, bd.cost.length); }
    for (var sk in hd.stages) { var hs = hd.stages[sk]; if (!hs || typeof hs !== 'object' || !D.horde.stages[sk - 1]) { delete hd.stages[sk]; continue; } hs.stars = W.clamp(Math.round(hs.stars) || 0, 0, 3); hs.clears = Math.max(0, Math.round(hs.clears) || 0); }
    hd.team = Array.isArray(hd.team) ? hd.team.filter(function (id) { return d.heroes[id]; }) : [];
    /* who stands where: five places on the wall and three towers. A save from before the towers gains three empty places. */
    var hwn = D.horde.places.length + D.horde.towers.length;
    if (Array.isArray(hd.wall) && hd.wall.length === D.horde.places.length) while (hd.wall.length < hwn) hd.wall.push(null);
    if (hd.wall !== undefined && !(Array.isArray(hd.wall) && hd.wall.length === hwn)) delete hd.wall;
    hd.defs = Array.isArray(hd.defs) ? hd.defs.filter(function (k) { return D.horde.defs[k]; }) : fh.defs;
    hd.bonus = Math.max(0, Math.round(hd.bonus) || 0); hd.auto = !!hd.auto; hd.speed = hd.speed === 2 || hd.speed === 3 ? hd.speed : 1;
    /* the skill each hero brings to the wall: 0 to 2, in the order of the hero's skills */
    if (!hd.picks || typeof hd.picks !== 'object' || Array.isArray(hd.picks)) hd.picks = {};
    for (var pk in hd.picks) { var kt = D.horde.kit[pk], pv = hd.picks[pk]; if (!kt || !(pv >= 0 && pv < kt.length && pv === Math.floor(pv))) delete hd.picks[pk]; }
    return d;
  }
  S.load = function () {
    var raw = store.get(KEY), d = null;
    if (raw) { try { d = JSON.parse(raw); } catch (e) { d = null; } }
    S.d = repair(d); S.applyTune(); S.catchUpJoins();
    if (!S.borderUnlocked(S.d.profile.border)) S.d.profile.border = 'iron';
    return S.d;
  };
  S.save = function () { S.d.saved = Date.now(); store.set(KEY, JSON.stringify(S.d)); };
  S.reset = function () { store.del(KEY); S.d = S.fresh(); S.applyTune(); S.save(); };

  /* ---------- Numbers a tester has changed (kept in the save, so they survive an update) ---------- */
  function getPath(o, path) { path.split('.').forEach(function (k) { o = o[k]; }); return o; }
  function setPath(o, path, v) { var ks = path.split('.'); for (var i = 0; i < ks.length - 1; i++) o = o[ks[i]]; o[ks[ks.length - 1]] = v; }
  function knobDef(path) { for (var i = 0; i < D.knobs.length; i++) if (D.knobs[i][0] === path) return D.knobs[i]; return null; }
  S.knob = function (path) { return getPath(D.summon, path); };
  S.knobDefault = function (path) { return getPath(D.summonDefaults, path); };
  S.applyTune = function () {
    var def = JSON.parse(JSON.stringify(D.summonDefaults)), k; for (k in def) D.summon[k] = def[k];
    var t = (S.d && S.d.tune) || {};
    D.knobs.forEach(function (kn) {
      var v = t[kn[0]]; if (typeof v !== 'number' || !isFinite(v)) return;
      var sc = kn[4] ? 100 : 1; v = W.clamp(v, kn[2] / sc, kn[3] / sc); if (!kn[4]) v = Math.round(v);
      setPath(D.summon, kn[0], v);
    });
  };
  S.setKnob = function (path, v) {
    if (!knobDef(path) || typeof v !== 'number' || !isFinite(v)) return false;
    if (Math.abs(v - S.knobDefault(path)) < 1e-9) delete S.d.tune[path]; else S.d.tune[path] = v;
    S.applyTune(); S.save(); return true;
  };
  S.resetKnobs = function () { S.d.tune = {}; S.applyTune(); S.save(); };
  S.knobsChanged = function () { return Object.keys(S.d.tune).length; };

  /* ---------- Heroes ---------- */
  S.owned = function (id) { return !!S.d.heroes[id]; };
  S.ownedIds = function () { return D.heroOrder.filter(S.owned); };
  S.level = function (id) { return S.d.heroes[id] ? S.d.heroes[id].lvl : 1; };
  S.itemsOf = function (id) {
    var out = {}; S.d.items.forEach(function (it) { if (it.on === id) out[it.slot] = it; });
    return out;
  };
  S.rank = function (id) { return (S.d.heroes[id] && S.d.heroes[id].rank) || 0; };
  S.spare = function (id) { return (S.d.heroes[id] && S.d.heroes[id].copies) || 0; };
  S.spareTotal = function () { var t = 0; for (var id in S.d.heroes) t += S.d.heroes[id].copies || 0; return t; };
  /* A hero just summoned ('new'), or one who just got a spare copy ('copy'), is marked until the player opens their page. */
  S.heroFresh = function (id) { var x = S.d.heroes[id]; return (x && x.fresh) || ''; };
  S.freshHeroes = function () { var t = 0; for (var id in S.d.heroes) if (S.d.heroes[id].fresh) t++; return t; };
  S.seeHero = function (id) { var x = S.d.heroes[id]; if (x && x.fresh) { delete x.fresh; S.save(); return true; } return false; };
  S.stats = function (id) { var g = S.itemsOf(id); return C.heroStats(id, S.level(id), D.slotOrder.map(function (s) { return g[s]; }), S.rank(id)); };
  S.power = function (id) { return C.power(S.stats(id)); };
  S.teamPower = function (team) { return (team || S.d.team).reduce(function (a, id) { return a + S.power(id); }, 0); };
  S.bestLevel = function () { var b = 1; for (var id in S.d.heroes) b = Math.max(b, S.d.heroes[id].lvl); return b; };
  S.xpProgress = function (id) { var h = S.d.heroes[id]; if (!h || h.lvl >= D.maxLevel) return 1; return W.clamp(h.xp / D.xpToNext(h.lvl), 0, 1); };
  S.addXp = function (id, amount) {
    var h = S.d.heroes[id], gained = 0; if (!h) return 0;
    h.xp += Math.round(amount);
    while (h.lvl < D.maxLevel && h.xp >= D.xpToNext(h.lvl)) { h.xp -= D.xpToNext(h.lvl); h.lvl++; gained++; }
    if (h.lvl >= D.maxLevel) h.xp = 0;
    return gained;
  };
  /* Silver training: only up to the level of your strongest hero. */
  S.trainInfo = function (id) {
    var h = S.d.heroes[id]; if (!h) return { ok: false, why: 'Not with you yet.' };
    var cost = D.levelCost(h.lvl);
    if (h.lvl >= D.maxLevel) return { ok: false, cost: 0, why: 'At the highest level.' };
    if (h.lvl >= S.bestLevel()) return { ok: false, cost: cost, why: 'Your strongest hero grows by fighting. Silver trains the others up to this level.' };
    if (S.d.silver < cost) return { ok: false, cost: cost, why: 'Not enough Silver.' };
    return { ok: true, cost: cost };
  };
  S.train = function (id) {
    var info = S.trainInfo(id); if (!info.ok) return false;
    S.d.silver -= info.cost; S.d.heroes[id].lvl++; S.d.heroes[id].xp = 0; S.save(); return true;
  };
  S.setTeam = function (team) {
    var seen = {}; S.d.team = team.filter(function (id) { if (!S.d.heroes[id] || seen[id]) return false; seen[id] = 1; return true; }).slice(0, 4);
    S.save();
  };
  /* ---------- Summoning (the rules are in data.js, D.summon) ---------- */
  /* The chance of each rarity for one hero, from how much rarity material is loaded. */
  S.rarityOdds = function (units) {
    var c = D.summon, t = W.clamp((units || 0) / c.gauge, 0, 1);
    var leg = W.clamp(W.lerp(c.oddsEmpty.legendary, c.oddsFull.legendary, t), 0, 1);
    var ep = W.clamp(W.lerp(c.oddsEmpty.epic, c.oddsFull.epic, t), 0, 1 - leg);
    return { rare: Math.max(0, 1 - leg - ep), epic: ep, legendary: leg };
  };
  /* The Legendary chance of the next hero summoned with a Sigil: it climbs with each miss. */
  S.sigilChance = function (miss) { var c = D.summon.sigil; return W.clamp(c.start + c.step * (miss == null ? S.d.summon.miss : miss), 0, 1); };
  S.pool = function (rarity) { return D.heroOrder.filter(function (id) { return D.heroes[id].rarity === rarity; }); };
  /* A hero who joins outside summoning (D.joins) comes at the level a summoned hero would. False when already with you. */
  S.joinLevel = function () { return Math.max(1, Math.floor(S.bestLevel() / 2)); };
  S.join = function (id) {
    var d = S.d; if (!D.heroes[id] || d.heroes[id]) return false;
    d.heroes[id] = { lvl: S.joinLevel(), xp: 0, rank: 0, copies: 0, fresh: 'new' }; return true;
  };
  /* A save that won a joining stage before its hero existed: the hero joins now, and the Camp says so once. */
  S.catchUpJoins = function () {
    var got = []; D.joins.forEach(function (j) { if (S.cleared(j.ch, j.st, false) && S.join(j.hero)) got.push(j.hero); });
    if (got.length) S.d.joinNote = (S.d.joinNote || []).concat(got);
    return got;
  };
  S.takeJoinNote = function () { var n = S.d.joinNote || []; if (n.length) { S.d.joinNote = []; S.save(); } return n; };
  S.cleanRecipe = function (rc) {
    var c = D.summon; rc = rc || {};
    return { heroes: W.clamp(Math.round(rc.heroes) || 1, 1, c.maxHeroes), rarity: W.clamp(Math.round(rc.rarity) || 0, 0, c.gauge), sigil: !!rc.sigil };
  };
  /* One summon, worked out without touching the saved game. st = { miss, owned: { id: true }, newFirst }. */
  S.rollSummon = function (rc, st, r) {
    var out = [];
    for (var i = 0; i < rc.heroes; i++) {
      var rarity, x = r();
      if (rc.sigil) { if (x < S.sigilChance(st.miss)) { rarity = 'legendary'; st.miss = 0; } else { rarity = 'epic'; st.miss++; } }
      else { var o = S.rarityOdds(rc.rarity); rarity = x < o.legendary ? 'legendary' : x < o.legendary + o.epic ? 'epic' : 'rare'; }
      var pool = S.pool(rarity); if (!pool.length) pool = D.heroOrder.slice();
      if (st.newFirst) { var fresh = pool.filter(function (id) { return !st.owned[id]; }); if (fresh.length) pool = fresh; }
      var id = pool[Math.floor(r() * pool.length)];
      out.push({ id: id, rarity: rarity, isNew: !st.owned[id] });
      st.owned[id] = true;
    }
    return out;
  };
  S.summonInfo = function (rc) {
    var c = D.summon, m = S.d.mats; rc = S.cleanRecipe(rc);
    /* The rarity load is for each hero, so more heroes at the same chances use more of it. */
    var cost = { base: rc.heroes * c.basePerHero, rarity: rc.rarity * rc.heroes, sigil: rc.sigil ? c.sigil.need : 0 };
    if (rc.sigil && (rc.heroes < c.maxHeroes || rc.rarity < c.gauge)) return { ok: false, cost: cost, recipe: rc, why: 'A Sigil works only when every material is filled to the top.' };
    if (m.base < cost.base) return { ok: false, cost: cost, recipe: rc, why: 'You need ' + (cost.base - m.base) + ' more base material. The first win on each stage pays it.' };
    if (m.rarity < cost.rarity) return { ok: false, cost: cost, recipe: rc, why: 'You need ' + (cost.rarity - m.rarity) + ' more rarity material' + (rc.heroes > 1 ? ': ' + rc.rarity + ' for each of ' + rc.heroes + ' heroes.' : '.') };
    if (m.sigil < cost.sigil) return { ok: false, cost: cost, recipe: rc, why: 'You have no Sigil. The boss at the end of each chapter pays one.' };
    return { ok: true, cost: cost, recipe: rc };
  };
  S.summon = function (rc, r) {
    var info = S.summonInfo(rc); if (!info.ok) return null;
    rc = info.recipe;
    var d = S.d, owned = {}; S.ownedIds().forEach(function (id) { owned[id] = true; });
    var st = { miss: d.summon.miss, owned: owned, newFirst: d.summon.newFirst };
    var before = S.sigilChance(), join = Math.max(1, Math.floor(S.bestLevel() / 2)), list = S.rollSummon(rc, st, r || rnd);
    d.mats.base -= info.cost.base; d.mats.rarity -= info.cost.rarity; d.mats.sigil -= info.cost.sigil;
    d.summon.miss = st.miss; d.summon.count++;
    list.forEach(function (x) {
      if (d.heroes[x.id]) { d.heroes[x.id].copies = (d.heroes[x.id].copies || 0) + 1; if (!d.heroes[x.id].fresh) d.heroes[x.id].fresh = 'copy'; }
      else d.heroes[x.id] = { lvl: join, xp: 0, rank: 0, copies: 0, fresh: 'new' };
    });
    S.save();
    return { list: list, sigil: rc.sigil, before: before, recipe: rc };
  };
  /* The same recipe many times over, without touching the saved game: what a tester should expect on average. */
  S.trySummons = function (rc, n, seed) {
    rc = S.cleanRecipe(rc);
    var r = W.rng(seed || 12345), st = { miss: 0, owned: {}, newFirst: false }, tot = { rare: 0, epic: 0, legendary: 0 }, dry = 0, run = 0, worst = 0;
    for (var i = 0; i < n; i++) {
      var got = false;
      S.rollSummon(rc, st, r).forEach(function (x) { tot[x.rarity]++; if (x.rarity === 'legendary') got = true; });
      if (got) run = 0; else { dry++; run++; if (run > worst) worst = run; }
    }
    return { recipe: rc, summons: n, heroes: n * rc.heroes, tot: tot, dry: dry, worst: worst };
  };
  /* Duplicates: a spare copy ranks up the hero you have, or breaks down into Remnants. */
  S.rankInfo = function (id) {
    var h = S.d.heroes[id]; if (!h) return { ok: false, why: 'Not with you yet.' };
    if ((h.rank || 0) >= D.summon.rankMax) return { ok: false, why: 'Already at the highest rank. Spare copies can be broken down.' };
    if (!h.copies) return { ok: false, why: 'Summon a duplicate of this hero to rank up.' };
    return { ok: true };
  };
  S.rankUp = function (id) { if (!S.rankInfo(id).ok) return false; var h = S.d.heroes[id]; h.copies--; h.rank = (h.rank || 0) + 1; S.save(); return true; };
  S.breakDown = function (id) {
    var h = S.d.heroes[id]; if (!h || !h.copies) return 0;
    var n = D.summon.remnants[D.heroes[id].rarity] || 0; if (!n) return 0;
    h.copies--; S.d.mats.remnant += n; S.save(); return n;
  };
  S.tradeInfo = function (what) {
    var cost = D.summon.trade[what]; if (!cost) return { ok: false, cost: 0, why: 'Not for trade.' };
    if (S.d.mats.remnant < cost) return { ok: false, cost: cost, why: 'You need ' + cost + ' Remnants. Break down spare copies of heroes to get them.' };
    return { ok: true, cost: cost };
  };
  S.trade = function (what) { var i = S.tradeInfo(what); if (!i.ok) return false; S.d.mats.remnant -= i.cost; S.d.mats[what]++; S.save(); return true; };

  /* ---------- Campaign progress ---------- */
  S.stageState = function (key) { return S.d.stages[key] || { stars: 0, clears: 0 }; };
  S.cleared = function (ch, st, hard) { return S.stageState((hard ? 'h' : 'n') + ch + '-' + st).clears > 0; };
  S.chapterCleared = function (ch, hard) { return S.cleared(ch, 10, hard); };
  S.chapterStars = function (ch, hard) { var t = 0; for (var st = 1; st <= 10; st++) t += S.stageState((hard ? 'h' : 'n') + ch + '-' + st).stars; return t; };
  S.unlocked = function (ch, st, hard) {
    if (S.d.settings.unlockAll) return true;
    if (hard) {
      if (!S.chapterCleared(ch, false)) return false;
      if (st > 1) return S.cleared(ch, st - 1, true);
      return ch === 1 || S.chapterCleared(ch - 1, true);
    }
    if (st > 1) return S.cleared(ch, st - 1, false);
    return ch === 1 || S.chapterCleared(ch - 1, false);
  };
  S.hardOpen = function (ch) { return S.d.settings.unlockAll || S.chapterCleared(ch, false); };
  /* The next stage the player has not finished (for the Continue button). */
  S.nextStage = function () {
    for (var hard = 0; hard < 2; hard++) for (var ch = 1; ch <= D.chapters.length; ch++) for (var st = 1; st <= 10; st++)
      if (!S.cleared(ch, st, !!hard)) return S.unlocked(ch, st, !!hard) ? { ch: ch, st: st, hard: !!hard } : (hard ? { ch: 3, st: 10, hard: false } : { ch: ch, st: st, hard: false });
    return { ch: 3, st: 10, hard: true };
  };
  S.totalStars = function () { var t = 0; for (var k in S.d.stages) t += S.d.stages[k].stars || 0; return t; };

  /* ---------- Profile ---------- */
  function cleanName(n) { return String(n == null ? '' : n).replace(/[<>&"'`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14); }
  S.setName = function (n) { n = cleanName(n); if (n.length < 2) return false; S.d.profile.name = n; S.save(); return true; };
  S.setAvatar = function (id) { if (!S.owned(id)) return false; S.d.profile.avatar = id; S.save(); return true; };
  S.borderUnlocked = function (id) {
    if (S.d.settings && S.d.settings.unlockAll) return true;
    switch (id) {
      case 'iron': return true;
      case 'bronze': return S.chapterCleared(1, false);
      case 'silver': return S.chapterCleared(2, false);
      case 'gold': return S.chapterCleared(3, false);
      case 'frost': return S.chapterStars(1, false) >= 30;
      case 'tide': return S.chapterStars(2, false) >= 30;
      case 'ember': return S.chapterStars(3, false) >= 30;
      case 'jarl': return S.chapterCleared(3, true);
    }
    return false;
  };
  S.setBorder = function (id) { if (!S.borderUnlocked(id)) return false; S.d.profile.border = id; S.save(); return true; };
  S.accountProgress = function () { return W.clamp(S.d.account.xp / D.accountXpFor(S.d.account.lvl), 0, 1); };

  /* ---------- Gear ---------- */
  S.item = function (id) { for (var i = 0; i < S.d.items.length; i++) if (S.d.items[i].id === id) return S.d.items[i]; return null; };
  function roll1(v, flat) { return flat ? Math.max(1, Math.round(v)) : Math.round(v * 10) / 10; }
  /* The set of a piece a fight drops ('normal' or 'hard'): first the grade, by the mode's share of advanced sets, then
     one of that grade's sets, each equally likely. 'any' is for the testing tools: every set equally likely. */
  S.dropSet = function (r, drop) {
    if (drop === 'any') return D.setOrder[Math.floor(r() * D.setOrder.length)];
    var list = D.setsOf(r() < (D.advancedShare[drop] || 0) ? 'advanced' : 'basic');
    return list[Math.floor(r() * list.length)];
  };
  /* o: { slot, set, rarity, tier, drop }. A set that is named is used as it is (gifts). With drop, the set follows the
     drop shares. With neither, the set is one of the game's first five, by one roll, as before 0.14.0. */
  S.makeItem = function (r, o) {
    r = r || rnd;
    var slot = o.slot || D.slotOrder[Math.floor(r() * 4)];
    var set = o.set || (o.drop ? S.dropSet(r, o.drop) : D.firstSets[Math.floor(r() * D.firstSets.length)]);
    var rarity = o.rarity || 'common', tier = W.clamp(o.tier || 1, 1, 6);
    var main = D.slots[slot].main || D.charmMains[Math.floor(r() * D.charmMains.length)];
    var subs = [], pool = D.subPool.filter(function (s) { return s !== main; });
    for (var i = 0; i < D.rarity[rarity].subs; i++) {
      var st = pool.splice(Math.floor(r() * pool.length), 1)[0];
      var flat = st === 'atk' || st === 'hp' || st === 'def' || st === 'spd';
      subs.push({ stat: st, val: roll1((D.subBase[st] + D.subPerTier[st] * (tier - 1)) * (0.85 + r() * 0.3), flat) });
    }
    return { id: 0, slot: slot, set: set, rarity: rarity, tier: tier, lvl: 0, main: main, subs: subs, on: null, fresh: true,
      name: D.sets[set].name + ' ' + D.slotNames[slot][tier - 1] };
  };
  /* Straight into the bag, whatever its size. Only gifts come this way; every other new piece goes through S.gainItem. */
  S.addItem = function (it) { it.id = S.d.nextItem++; S.d.items.push(it); S.d.stats.gear++; return it; };
  S.freeItems = function () { return S.d.items.filter(function (it) { return !it.on; }); };
  /* ---------- The bag: its size, buying space, and the pieces held while it is full ---------- */
  S.bagSize = function () { return Math.min(D.bag.max, D.inventoryMax + D.bag.step * (S.d.bagBought || 0)); };
  S.bagRoom = function () { return Math.max(0, S.bagSize() - S.freeItems().length); };
  S.bagInfo = function () {
    var n = S.d.bagBought || 0, size = S.bagSize();
    if (n >= D.bag.prices.length || size >= D.bag.max) return { ok: false, top: true, size: size, cost: 0, why: 'Your bag is as big as it gets: ' + D.bag.max + ' places.' };
    var cost = D.bag.prices[n];
    if (S.d.silver < cost) return { ok: false, top: false, size: size, cost: cost, why: 'Not enough Silver.' };
    return { ok: true, top: false, size: size, cost: cost };
  };
  S.buyBag = function () {
    var info = S.bagInfo(); if (!info.ok) return false;
    S.d.silver -= info.cost; S.d.bagBought = (S.d.bagBought || 0) + 1; S.save(); return true;
  };
  /* Every new piece comes through here, except gifts: a drop after a fight, the testing tool, anything else that makes
     gear. With room it goes into the bag. With none it is held: never sold, never lost, and with no limit on how many.
     Returns { item, held }. */
  S.gainItem = function (it) {
    if (S.bagRoom() > 0) return { item: S.addItem(it), held: false };
    it.id = S.d.nextItem++; it.on = null; S.d.held.push(it); S.d.stats.gear++;
    return { item: it, held: true };
  };
  S.heldItem = function (id) { for (var i = 0; i < S.d.held.length; i++) if (S.d.held[i].id === id) return S.d.held[i]; return null; };
  /* A held piece cannot be worn or upgraded. Keeping it moves it into the bag, and needs room there. */
  S.keepHeld = function (id) {
    var it = S.heldItem(id); if (!it || S.bagRoom() < 1) return false;
    S.d.held.splice(S.d.held.indexOf(it), 1); it.on = null; S.d.items.push(it); S.save(); return true;
  };
  /* As many held pieces as the bag has room for, the ones held longest first. Returns how many moved. */
  S.keepAllHeld = function () {
    var n = Math.min(S.bagRoom(), S.d.held.length); if (!n) return 0;
    S.d.held.splice(0, n).forEach(function (it) { it.on = null; S.d.items.push(it); });
    S.save(); return n;
  };
  S.sellHeld = function (id) {
    var it = S.heldItem(id); if (!it) return 0;
    var v = S.sellValue(it); S.d.silver += v; S.d.held.splice(S.d.held.indexOf(it), 1); S.save(); return v;
  };
  S.sellAllHeld = function () {
    var list = S.d.held, total = 0; if (!list.length) return { n: 0, silver: 0 };
    list.forEach(function (it) { total += S.sellValue(it); });
    S.d.silver += total; S.d.held = []; S.save();
    return { n: list.length, silver: total };
  };
  S.equip = function (heroId, itemId) {
    var it = S.item(itemId); if (!it || !S.owned(heroId)) return false;
    S.d.items.forEach(function (o) { if (o.on === heroId && o.slot === it.slot) o.on = null; });
    it.on = heroId; it.fresh = false; S.save(); return true;
  };
  S.unequip = function (itemId) { var it = S.item(itemId); if (!it) return false; it.on = null; S.save(); return true; };
  S.unequipAll = function (heroId) {
    var n = 0; S.d.items.forEach(function (it) { if (it.on === heroId) { it.on = null; n++; } });
    if (n) S.save(); return n;
  };
  /* What "Sell junk" picks: pieces nobody wears, by the player's own rules. For each rarity the rule is the highest
     tier that counts as junk (0 keeps them all). Upgraded pieces are kept unless the player switches that on. */
  S.junkRules = function () {
    var j = S.d.settings.junk; if (!j || typeof j !== 'object') j = S.d.settings.junk = { common: 6, rare: 0, epic: 0, legendary: 0, upgraded: false };
    D.rarityOrder.forEach(function (r) { j[r] = W.clamp(Math.round(j[r]) || 0, 0, D.gearTiers); });
    j.upgraded = !!j.upgraded; return j;
  };
  S.junk = function () { var j = S.junkRules(); return S.d.items.filter(function (it) { return !it.on && !it.gift && it.tier <= j[it.rarity] && (j.upgraded || !it.lvl); }); };   /* a gift is never junk */
  S.sellJunk = function () {
    var list = S.junk(), total = 0; if (!list.length) return { n: 0, silver: 0 };
    list.forEach(function (it) { total += S.sellValue(it); });
    S.d.silver += total; S.d.items = S.d.items.filter(function (it) { return list.indexOf(it) < 0; }); S.save();
    return { n: list.length, silver: total };
  };
  S.upgradeInfo = function (it) {
    if (!it) return { ok: false };
    if (it.lvl >= D.gearMaxLevel) return { ok: false, cost: 0, why: 'Fully upgraded.' };
    var cost = D.gearCost(it.tier, it.rarity, it.lvl);
    if (S.d.silver < cost) return { ok: false, cost: cost, why: 'Not enough Silver.' };
    return { ok: true, cost: cost };
  };
  S.upgrade = function (itemId) {
    var it = S.item(itemId), info = S.upgradeInfo(it); if (!info.ok) return null;
    S.d.silver -= info.cost; it.lvl++; it.fresh = false;
    var boosted = null;
    if ((it.lvl === 5 || it.lvl === 10) && it.subs.length) {
      var s = it.subs[Math.floor(rnd() * it.subs.length)];
      var flat = s.stat === 'atk' || s.stat === 'hp' || s.stat === 'def' || s.stat === 'spd';
      s.val = roll1(s.val + (D.subBase[s.stat] + D.subPerTier[s.stat] * (it.tier - 1)) * 0.7, flat);
      boosted = s.stat;
    }
    S.save(); return { lvl: it.lvl, boosted: boosted };
  };
  S.sellValue = function (it) { return D.sellValue(it.tier, it.rarity, it.lvl); };
  S.sell = function (itemId) {
    var it = S.item(itemId); if (!it) return 0;
    var v = S.sellValue(it); S.d.silver += v;
    S.d.items = S.d.items.filter(function (o) { return o !== it; }); S.save(); return v;
  };
  /* A number to rank gear for a hero: bigger is better. Used by "Equip best". */
  /* What each job values in gear. "Equip best" and the loadout guide both read this. */
  S.gearWants = { attack: { atk: 1, crit: 0.8, spd: 0.7, hp: 0.5, def: 0.4 }, defense: { def: 1, hp: 0.9, spd: 0.5, atk: 0.3, crit: 0.2 }, support: { spd: 1, hp: 0.8, def: 0.6, atk: 0.6, crit: 0.2 } };
  var NORM = { atk: 1 / 14, hp: 1 / 170, def: 1 / 11, atkPct: 1 / 3, hpPct: 1 / 3, defPct: 1 / 3, spd: 1 / 2.5, spdPct: 1 / 3, crit: 1 / 3 };
  function statKey(s) { return s.replace('Pct', ''); }
  S.itemScore = function (it, heroId) {
    var w = S.gearWants[D.heroes[heroId].role];
    var sc = C.itemMainValue(it) * NORM[it.main] * w[statKey(it.main)];
    it.subs.forEach(function (s) { sc += s.val * NORM[s.stat] * w[statKey(s.stat)]; });
    return sc;
  };
  /* What the set bonuses of a loadout are worth to a hero, on the scale of S.itemScore. counts: { set: pieces worn }. */
  S.setScore = function (counts, heroId) {
    var w = S.gearWants[D.heroes[heroId].role], sc = 0;
    for (var sid in counts) {
      var times = C.setTimes(sid, counts[sid]), bs = D.sets[sid].bonuses;
      for (var i = 0; times && i < bs.length; i++) sc += times * bs[i].val * NORM[bs[i].stat] * w[statKey(bs[i].stat)];
    }
    return sc;
  };
  /* The advanced set a hero wears in full (all four slots), or ''. */
  S.fullSet = function (heroId) {
    var on = S.itemsOf(heroId), first = on[D.slotOrder[0]];
    if (!first || D.sets[first.set].grade !== 'advanced') return '';
    return D.slotOrder.every(function (sl) { return on[sl] && on[sl].set === first.set; }) ? first.set : '';
  };
  /* The best four pieces for a hero, out of what they wear and what lies in the bag: every piece by S.itemScore, plus
     what the set bonuses are worth (S.setScore). A full advanced set is never broken up: a hero wearing one is only
     offered better pieces of that same set. When nothing scores higher the hero keeps what they wear.
     Returns { slots: { slot: piece or null }, changed: [slot...], before, after, full: the set kept or '' }. */
  S.bestGear = function (heroId) {
    var cur = S.itemsOf(heroId), full = S.fullSet(heroId), cand = [], N = D.slotOrder.length;
    D.slotOrder.forEach(function (slot) {
      /* for one slot: what is worn now, then the best piece in the bag from each set (a weaker one of the same set never wins) */
      var top = {}, list = [{ it: cur[slot] || null, sc: cur[slot] ? S.itemScore(cur[slot], heroId) : 0 }];
      S.d.items.forEach(function (it) {
        if (it.slot !== slot || it.on || (full && it.set !== full)) return;
        var sc = S.itemScore(it, heroId);
        if (!top[it.set] || sc > top[it.set].sc + 1e-6) top[it.set] = { it: it, sc: sc };
      });
      D.setOrder.forEach(function (sid) { if (top[sid]) list.push(top[sid]); });
      cand.push(list);
    });
    function total(pick, sum) {
      var counts = {};
      for (var i = 0; i < N; i++) if (pick[i].it) counts[pick[i].it.set] = (counts[pick[i].it.set] || 0) + 1;
      return sum + S.setScore(counts, heroId);
    }
    var pick = [], best = null, bestSc = 0, before = 0;
    function walk(i, sum) {
      if (i === N) {
        var t = total(pick, sum);
        if (!best) { best = pick.slice(); bestSc = before = t; }   /* the first one tried is what the hero wears now */
        else if (t > bestSc + 1e-6) { best = pick.slice(); bestSc = t; }
        return;
      }
      for (var k = 0; k < cand[i].length; k++) { pick[i] = cand[i][k]; walk(i + 1, sum + cand[i][k].sc); }
    }
    walk(0, 0);
    var out = { slots: {}, changed: [], before: before, after: bestSc, full: full };
    D.slotOrder.forEach(function (slot, i) { out.slots[slot] = best[i].it; if (best[i].it !== (cur[slot] || null)) out.changed.push(slot); });
    return out;
  };
  S.equipBest = function (heroId) {
    var plan = S.bestGear(heroId), cur = S.itemsOf(heroId);
    plan.changed.forEach(function (slot) { var it = plan.slots[slot]; if (cur[slot]) cur[slot].on = null; it.on = heroId; it.fresh = false; });
    if (plan.changed.length) S.save();
    return plan.changed.length;
  };

  /* ---------- After a fight ---------- */
  function pickRarity(table, r) { var x = r(), acc = 0; for (var i = 0; i < D.rarityOrder.length; i++) { acc += table[D.rarityOrder[i]]; if (x < acc) return D.rarityOrder[i]; } return 'common'; }
  /* Auto in the Campaign opens once the early stages have been played by hand. Testers can open it at once. */
  S.autoOpen = function () { return !!S.d.settings.autoFree || !!S.d.settings.unlockAll || S.cleared(1, D.learn.hand, false); };
  S.autoSellOpen = function () { return !!S.d.settings.unlockAll || S.chapterCleared(1, false); };
  S.maxOpen = function () { return !!S.d.settings.unlockAll || S.chapterCleared(2, false); };
  S.contOpen = function () { return !!S.d.settings.unlockAll || S.chapterCleared(3, false); };
  S.unlockState = function () { return { auto: S.autoOpen(), horde: S.hordeUnlocked(), autosell: S.autoSellOpen(), max: S.maxOpen(), cont: S.contOpen() }; };
  /* Every training step, or every upgrade step, that can be paid for. */
  S.trainMax = function (id) {
    var n = 0, cost = 0, info;
    while (n < 200 && (info = S.trainInfo(id)).ok) { S.d.silver -= info.cost; S.d.heroes[id].lvl++; S.d.heroes[id].xp = 0; n++; cost += info.cost; }
    if (n) S.save(); return { n: n, cost: cost };
  };
  S.upgradeMax = function (itemId) { var n = 0, boosted = 0, r; while (n < 30 && (r = S.upgrade(itemId))) { n++; if (r.boosted) boosted++; } return { n: n, boosted: boosted }; };
  /* Would a win of this stage be its first? The stage's record says so only with a count of wins of exactly 0, which is
     how both payouts read it. The Silver sum below reads it here, and so do the first-win marks shown before a
     Campaign fight, so a mark cannot say one thing and the amount beside it another. */
  S.firstWin = function (stage) { return (stage.key === 'd' + stage.n ? S.hordeStage(stage.n) : S.stageState(stage.key)).clears === 0; };
  /* The Silver a fight pays: a Campaign or a Horde Defense stage, won or lost, with this team. A first win pays 4 times
     over in the Campaign and 3 times in Horde Defense, a loss pays 15%, and Ketil on the team adds 10% to all of them.
     Both payouts and both amounts shown before a fight come from here. A payout asks before it counts the win. */
  S.fightSilver = function (stage, win, team) {
    var horde = stage.key === 'd' + stage.n, first = S.firstWin(stage);
    var plunder = team.indexOf('ketil') >= 0 ? 1.1 : 1;
    return Math.round(stage.silver * (win ? (first ? (horde ? 3 : 4) : 1) : 0.15) * plunder);
  };
  /* Where the piece a win dropped is now: 'sold' (sold on the spot as junk, by the player's rules), 'held' (the bag was
     full) or 'bag'. The results screen words the piece's card by this. */
  S.dropFate = function (out) { return out.autoSold && out.autoSold.item ? 'sold' : out.itemHeld ? 'held' : 'bag'; };
  S.applyResult = function (stage, result, team, r) {
    r = r || rnd;
    var d = S.d, st = d.stages[stage.key] || (d.stages[stage.key] = { stars: 0, clears: 0 });
    var out = { win: result.win, stars: result.stars, firstClear: false, newBest: false, silver: 0, mats: {}, heroXp: 0, levelUps: [], accountUps: 0, item: null, itemHeld: false, borders: [], unlockedHard: false, unlockedChapter: 0, gifts: [], unlocks: [], joined: [], autoSold: null };
    var ub = S.unlockState();
    var bordersBefore = D.borders.filter(function (b) { return S.borderUnlocked(b.id); }).map(function (b) { return b.id; });
    var hardBefore = S.hardOpen(stage.ch), R = D.rewards;
    /* losses in a row on one stage, for the advice after a fight */
    if (result.win) { d.stats.lossKey = ''; d.stats.lossRun = 0; }
    else { d.stats.lossRun = d.stats.lossKey === stage.key ? (d.stats.lossRun || 0) + 1 : 1; d.stats.lossKey = stage.key; }
    out.lossRun = d.stats.lossRun;
    function pay(pack) { for (var k in pack) out.mats[k] = (out.mats[k] || 0) + pack[k]; }
    d.stats.fights++;
    out.silver = S.fightSilver(stage, result.win, team);
    if (result.win) {
      d.stats.wins++;
      out.firstClear = st.clears === 0;
      out.heroXp = D.stageHeroXp(stage.ch, stage.st, stage.hard);
      if (out.firstClear) { pay(stage.boss ? R.firstClearBoss : R.firstClear); if (stage.bigBoss) pay(R.chapterBoss); }
      if (result.stars >= 3 && st.stars < 3) pay(R.threeStars);
      if (result.stars > st.stars) { out.newBest = st.clears > 0; st.stars = result.stars; }
      st.clears++;
      var odds = D.dropOdds[(stage.hard ? 'hard' : 'normal') + (stage.boss ? 'Boss' : '')], rarity = pickRarity(odds, r);
      if (out.firstClear && stage.bigBoss) rarity = stage.hard ? 'legendary' : 'epic';
      else if (out.firstClear && stage.boss && D.rarity[rarity].order < 1) rarity = 'rare';
      /* the piece this win drops: into the bag, or held when the bag is full (never sold on the spot) */
      var got = S.gainItem(S.makeItem(r, { tier: stage.tier, rarity: rarity, drop: stage.hard ? 'hard' : 'normal' }));
      out.item = got.item; out.itemHeld = got.held;
      /* a gift for this stage, once (so a save from before 0.9.0 can still collect it by winning the stage again) */
      if (!stage.hard) D.gifts.forEach(function (g) {
        if (g.ch !== stage.ch || g.st !== stage.st) return;
        var gk = g.ch + '-' + g.st; d.gifts = d.gifts || {}; if (d.gifts[gk]) return; d.gifts[gk] = 1;
        g.slots.forEach(function (sl) { var gi = S.makeItem(r, { slot: sl, set: g.set, rarity: g.rarity, tier: g.tier }); gi.gift = true; out.gifts.push(S.addItem(gi)); });
      });
      /* a hero who joins for this stage, once */
      if (!stage.hard) D.joins.forEach(function (j) { if (j.ch === stage.ch && j.st === stage.st && S.join(j.hero)) out.joined.push(j.hero); });
      /* selling junk after the battle, when the player has switched it on: from the bag only, and a held piece stays held */
      if (d.settings.autoSell && S.autoSellOpen()) {
        var jl = S.junk(), jt = 0; jl.forEach(function (x) { jt += S.sellValue(x); });
        if (jl.length) { d.silver += jt; d.items = d.items.filter(function (x) { return jl.indexOf(x) < 0; }); out.autoSold = { n: jl.length, silver: jt, item: jl.indexOf(out.item) >= 0 }; }
      }
    } else {
      out.heroXp = Math.round(D.stageHeroXp(stage.ch, stage.st, stage.hard) * 0.25);
    }
    d.silver += out.silver; d.stats.silver += out.silver;
    team.forEach(function (id) { var before = S.level(id), g = S.addXp(id, out.heroXp); if (g) out.levelUps.push({ id: id, from: before, to: before + g }); });
    d.account.xp += Math.round(stage.xp * (result.win ? 1 : 0.25));
    while (d.account.xp >= D.accountXpFor(d.account.lvl)) { d.account.xp -= D.accountXpFor(d.account.lvl); d.account.lvl++; out.accountUps++; pay(R.accountLevel); }
    for (var mk in out.mats) d.mats[mk] = (d.mats[mk] || 0) + out.mats[mk];
    D.borders.forEach(function (b) { if (bordersBefore.indexOf(b.id) < 0 && S.borderUnlocked(b.id)) out.borders.push(b.id); });
    if (!hardBefore && S.hardOpen(stage.ch)) { out.unlockedHard = true; if (stage.ch < D.chapters.length) out.unlockedChapter = stage.ch + 1; }
    var ua = S.unlockState(); for (var uk in ua) if (ua[uk] && !ub[uk]) out.unlocks.push(uk);
    S.save();
    return out;
  };

  /* ---------- Horde Defense: the stronghold and the results ----------
     The stronghold is paid for with the stars won in Horde Defense. Taking it down gives every star back, so a
     player can rebuild for each stage. Rewards are placeholders. */
  var HD = D.horde;
  S.hordeStage = function (n) { return S.d.horde.stages[n] || { stars: 0, clears: 0 }; };
  S.hordeOpen = function (n) { return n <= 1 || !!S.d.settings.unlockAll || S.hordeStage(n - 1).clears > 0 || S.hordeStage(n).clears > 0; };
  /* The mode opens after a Campaign stage. A save that already won a Horde Defense stage in an earlier build keeps it open. */
  S.hordeUnlocked = function () {
    if (S.d.settings.unlockAll || S.d.horde.open || S.cleared(HD.unlock.ch, HD.unlock.st, false)) return true;
    for (var k in S.d.horde.stages) if (S.d.horde.stages[k].clears > 0) return true;
    return false;
  };
  S.hordeNextStage = function () { for (var n = 1; n <= HD.stages.length; n++) if (!S.hordeStage(n).clears) return n; return HD.stages.length; };
  S.hordeStars = function () { var t = S.d.horde.bonus || 0; for (var k in S.d.horde.stages) t += S.d.horde.stages[k].stars || 0; return t; };
  S.hordeBuildDef = function (id) { return id.indexOf('def_') === 0 ? HD.defs[id.slice(4)] : HD.builds[id]; };
  S.hordeLevel = function (id) { var l = S.d.horde.build[id] || 0; return id === 'def_volley' ? Math.max(1, l) : l; };
  S.hordeSpent = function () {
    var t = 0, ids = HD.buildOrder.concat(HD.defOrder.map(function (k) { return 'def_' + k; }));
    ids.forEach(function (id) { var def = S.hordeBuildDef(id), l = S.hordeLevel(id); for (var i = 0; i < l; i++) t += def.cost[i]; });
    return t;
  };
  S.hordeFree = function () { return S.hordeStars() - S.hordeSpent(); };
  S.hordeNext = function (id) { var def = S.hordeBuildDef(id), l = S.hordeLevel(id); return l >= def.cost.length ? null : { cost: def.cost[l], lvl: l + 1 }; };
  S.hordeBuild = function (id) { var n = S.hordeNext(id); if (!n || n.cost > S.hordeFree()) return false; S.d.horde.build[id] = n.lvl; S.save(); return true; };
  S.hordeRebuild = function () { S.d.horde.build = {}; S.d.horde.wall = S.hordeWall(); S.d.horde.defs = S.hordeManned(); S.save(); };
  S.hordePosts = function () { return HD.baseHeroes + S.hordeLevel('posts'); };
  S.hordeCrews = function () { return HD.baseDefs + S.hordeLevel('crews'); };
  S.hordeDefs = function () { var o = {}; HD.defOrder.forEach(function (k) { var l = S.hordeLevel('def_' + k); if (l) o[k] = l; }); return o; };
  /* Who stands at each of the wall's places, left to right: a hero's id or null. Never more heroes than the stronghold has posts for. */
  S.hordeWall = function () {
    var d = S.d, hd = d.horde, n = S.hordePosts(), NWALL = HD.places.length, N = NWALL + HD.towers.length, wall = [], seen = {}, count = 0, late = [], tw = S.hordeLevel('towers'), i, id;
    for (i = 0; i < N; i++) wall.push(null);
    if (Array.isArray(hd.wall) && hd.wall.length === N) {
      for (i = 0; i < N; i++) {
        id = hd.wall[i]; if (!(id && d.heroes[id] && !seen[id] && count < n)) continue;
        seen[id] = 1; count++;
        /* a tower that is not built, or a hero who may not stand on one: they come down to the wall */
        if (i >= NWALL && !(W.Horde.towerOpen(i, tw) && W.Horde.canStand(HD.heroWeapon[id] || 'blade', D.heroes[id].role, i))) late.push(id); else wall[i] = id;
      }
      late.forEach(function (id) { for (var k = 0; k < NWALL; k++) if (!wall[k]) { wall[k] = id; return; } });
    } else {
      /* nobody placed yet: the heroes of an older save, or the Campaign team, spread along the wall */
      var t = (hd.team && hd.team.length ? hd.team : d.team).filter(function (x, j, a) { return d.heroes[x] && a.indexOf(x) === j; }).slice(0, n), sp = HD.spread[t.length];
      t.forEach(function (x, j) { wall[sp[j]] = x; });
    }
    return wall;
  };
  S.setHordeWall = function (wall) { var N = HD.places.length + HD.towers.length; S.d.horde.wall = wall.slice(0, N); while (S.d.horde.wall.length < N) S.d.horde.wall.push(null); S.d.horde.wall = S.hordeWall(); S.save(); };
  S.hordeTeam = function () { return S.hordeWall().filter(function (id) { return !!id; }); };
  /* the skill a hero brings to the wall: 0 to 2, or -1 while none has been picked */
  S.hordePick = function (id) { var k = S.d.horde.picks[id]; return k >= 0 && HD.kit[id] && HD.kit[id][k] ? k : -1; };
  S.setHordePick = function (id, k) { if (!HD.kit[id] || !HD.kit[id][k]) return false; S.d.horde.picks[id] = k; S.save(); return true; };
  S.hordeUnpicked = function () { return S.hordeTeam().filter(function (id) { return S.hordePick(id) < 0; }); };
  /* the mode plays itself only after a stage has been won in it */
  S.hordeAutoOpen = function () { if (S.d.settings.unlockAll) return true; for (var k in S.d.horde.stages) if (S.d.horde.stages[k].clears > 0) return true; return false; };
  /* a list of heroes, spread along the wall (used by tests) */
  S.setHordeTeam = function (t) {
    var d = S.d, list = t.filter(function (id, i) { return d.heroes[id] && t.indexOf(id) === i; }).slice(0, S.hordePosts()), sp = HD.spread[list.length], wall = [];
    for (var i = 0; i < HD.places.length; i++) wall.push(null);
    list.forEach(function (id, j) { wall[sp[j]] = id; });
    S.setHordeWall(wall);
  };
  /* What a stage asks of the heroes against what these heroes have: levels, gear, champions (see the stages in data.js). */
  S.hordeReady = function (n, team) {
    var st = D.hordeStage(n), k = team.length || 1, lv = 0, gear = 0, champ = 0;
    team.forEach(function (id) {
      var a = C.heroStats(id, S.level(id), [], S.rank(id)), b = S.stats(id);
      lv += S.level(id);
      gear += (b.atk / a.atk + b.hp / a.hp + b.def / a.def) / 3 - 1;
      champ += D.rarity[D.heroes[id].rarity].mult * (1 + D.summon.rankBonus * S.rank(id)) / D.rarity.rare.mult - 1;
    });
    var out = { lvl: { have: Math.round(lv / k), need: st.lvl }, gear: { have: Math.round(100 * gear / k), need: st.gear }, champ: { have: Math.round(100 * champ / k), need: st.champ } };
    ['lvl', 'gear', 'champ'].forEach(function (key) { out[key].ok = team.length > 0 && out[key].have >= out[key].need; });
    out.count = (out.lvl.ok ? 1 : 0) + (out.gear.ok ? 1 : 0) + (out.champ.ok ? 1 : 0);
    return out;
  };
  S.hordeManned = function () { var built = S.hordeDefs(); return S.d.horde.defs.filter(function (k, i, a) { return built[k] && a.indexOf(k) === i; }).slice(0, S.hordeCrews()); };
  S.setHordeManned = function (list) { S.d.horde.defs = list.slice(); S.d.horde.defs = S.hordeManned(); S.save(); };
  S.hordeResult = function (stage, res, team) {
    var d = S.d, hs = d.horde.stages[stage.n] || (d.horde.stages[stage.n] = { stars: 0, clears: 0 }), R = D.rewards;
    var out = { win: res.win, stars: res.stars, firstClear: false, newStars: 0, silver: 0, mats: {}, heroXp: 0, levelUps: [], accountUps: 0 };
    function pay(pack) { for (var k in pack) out.mats[k] = (out.mats[k] || 0) + pack[k]; }
    d.stats.fights++;
    out.silver = S.fightSilver(stage, res.win, team);
    if (res.win) {
      d.stats.wins++;
      out.firstClear = hs.clears === 0;
      out.heroXp = stage.heroXp;
      if (out.firstClear) pay(stage.boss ? R.firstClearBoss : R.firstClear);
      if (res.stars > hs.stars) { out.newStars = res.stars - hs.stars; hs.stars = res.stars; }
      hs.clears++;
      if (!hs.best || res.time < hs.best) hs.best = Math.round(res.time);
    } else {
      out.heroXp = Math.round(stage.heroXp * 0.25);
    }
    d.silver += out.silver; d.stats.silver += out.silver;
    team.forEach(function (id) { var before = S.level(id), g = S.addXp(id, out.heroXp); if (g) out.levelUps.push({ id: id, from: before, to: before + g }); });
    d.account.xp += Math.round(stage.xp * (res.win ? 1 : 0.25));
    while (d.account.xp >= D.accountXpFor(d.account.lvl)) { d.account.xp -= D.accountXpFor(d.account.lvl); d.account.lvl++; out.accountUps++; pay(R.accountLevel); }
    for (var mk in out.mats) d.mats[mk] = (d.mats[mk] || 0) + out.mats[mk];
    S.save();
    return out;
  };

  /* ---------- Save codes: carry the game to another device ---------- */
  function b64e(s) { return (typeof btoa !== 'undefined' ? btoa(unescape(encodeURIComponent(s))) : Buffer.from(s, 'utf8').toString('base64')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function b64d(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return typeof atob !== 'undefined' ? decodeURIComponent(escape(atob(s))) : Buffer.from(s, 'base64').toString('utf8'); }
  S.exportCode = function () { var body = b64e(JSON.stringify(S.d)); return 'WOA1.' + body + '.' + W.hash(body).toString(36); };
  S.importCode = function (code) {
    code = String(code || '').replace(/\s+/g, '');
    var parts = code.split('.');
    if (parts.length !== 3 || parts[0] !== 'WOA1') return { ok: false, why: 'That does not look like a War of Ages save code.' };
    if (W.hash(parts[1]).toString(36) !== parts[2]) return { ok: false, why: 'The code is incomplete or was changed. Copy it again in full.' };
    var d; try { d = JSON.parse(b64d(parts[1])); } catch (e) { return { ok: false, why: 'The code could not be read.' }; }
    if (!d || (d.v !== 1 && d.v !== 2)) return { ok: false, why: 'The code is from a different version of the game.' };
    S.d = repair(d); S.d.isNew = false; S.applyTune(); S.catchUpJoins(); S.save();
    return { ok: true };
  };

  /* ---------- Testing tools (for play-testers) ---------- */
  S.cheat = function (what) {
    var d = S.d, best = S.bestLevel(), id;
    if (what === 'silver') d.silver += 20000;
    if (what === 'base') d.mats.base += 12;
    if (what === 'rarity') d.mats.rarity += 20;
    if (what === 'sigil') d.mats.sigil += 1;
    if (what === 'remnant') d.mats.remnant += 20;
    if (what === 'unlock') d.settings.unlockAll = !d.settings.unlockAll;
    if (what === 'auto') d.settings.autoFree = !d.settings.autoFree;
    if (what === 'hordestars') d.horde.bonus = (d.horde.bonus || 0) + 5;
    if (what === 'hordeopen') d.horde.open = true;
    if (what === 'gear') for (var i = 0; i < 8; i++) S.gainItem(S.makeItem(rnd, { tier: 1 + Math.floor(rnd() * 6), rarity: D.rarityOrder[Math.floor(rnd() * 4)], drop: 'any' }));
    if (what === 'heroes') D.heroOrder.forEach(function (h) { if (!d.heroes[h]) d.heroes[h] = { lvl: best, xp: 0, rank: 0, copies: 0 }; });
    if (what === 'copies') for (id in d.heroes) if (D.summonRarities.indexOf(D.heroes[id].rarity) >= 0) d.heroes[id].copies = (d.heroes[id].copies || 0) + 1;
    if (what === 'levels') for (id in d.heroes) { d.heroes[id].lvl = Math.min(D.maxLevel, d.heroes[id].lvl + 5); d.heroes[id].xp = 0; }
    if (what === 'starters') {
      for (id in d.heroes) if (D.starters.indexOf(id) < 0 && !D.joinOf(id)) delete d.heroes[id];
      for (id in d.heroes) { d.heroes[id].rank = 0; d.heroes[id].copies = 0; }
      d.items.forEach(function (it) { if (it.on && !d.heroes[it.on]) it.on = null; });
      d.team = D.starters.slice(); d.summon.miss = 0;
      if (!d.heroes[d.profile.avatar]) d.profile.avatar = 'torvald';
    }
    S.save();
  };
})();
