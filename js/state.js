/* War of Ages web tester: the player's saved game and everything that changes it.
   Kept in the browser (localStorage). A save code moves it to another device. No server, no accounts yet. */
(function () {
  var root = typeof window !== 'undefined' ? window : globalThis;
  var W = root.WOA, D = W.D, C = W.Calc;
  var S = W.State = {};
  var KEY = 'woa.save.v1';
  var mem = {};
  var LS = null; try { LS = (typeof window !== 'undefined' && window && window.localStorage) || null; } catch (e) { LS = null; }
  var store = {
    get: function (k) { try { return LS ? LS.getItem(k) : (mem[k] || null); } catch (e) { return mem[k] || null; } },
    set: function (k, v) { try { if (LS) LS.setItem(k, v); else mem[k] = v; } catch (e) { mem[k] = v; } },
    del: function (k) { try { if (LS) LS.removeItem(k); } catch (e) {} delete mem[k]; }
  };
  var rnd = W.rng((Date.now() ^ 0x5bd1e995) >>> 0);
  S.random = function () { return rnd(); };

  S.fresh = function () {
    var d = { v: 1, created: Date.now(), isNew: true,
      profile: { name: 'Wanderer', avatar: 'torvald', border: 'iron' },
      account: { lvl: 1, xp: 0 }, silver: 300, horns: D.horns.start,
      heroes: {}, items: [], nextItem: 1, stages: {}, team: D.starters.slice(),
      settings: { sfx: 0.8, music: 0.5, muted: false, speed: 1, auto: false },
      stats: { fights: 0, wins: 0, silver: 0, gear: 0 }, seen: {} };
    D.starters.forEach(function (id) { d.heroes[id] = { lvl: 1, xp: 0 }; });
    return d;
  };
  function repair(d) {
    var f = S.fresh();
    if (!d || typeof d !== 'object' || d.v !== 1) return f;
    ['profile', 'account', 'settings', 'stats', 'seen', 'heroes', 'stages'].forEach(function (k) { if (!d[k] || typeof d[k] !== 'object') d[k] = f[k]; });
    for (var k in f.settings) if (d.settings[k] === undefined) d.settings[k] = f.settings[k];
    for (var k2 in f.stats) if (typeof d.stats[k2] !== 'number') d.stats[k2] = 0;
    if (!Array.isArray(d.items)) d.items = [];
    if (!Array.isArray(d.team)) d.team = [];
    if (typeof d.silver !== 'number' || !(d.silver >= 0)) d.silver = 0;
    if (typeof d.horns !== 'number' || !(d.horns >= 0)) d.horns = 0;
    if (typeof d.nextItem !== 'number') d.nextItem = 1 + d.items.reduce(function (a, it) { return Math.max(a, it.id || 0); }, 0);
    for (var id in d.heroes) { if (!D.heroes[id]) { delete d.heroes[id]; continue; } var h = d.heroes[id]; h.lvl = W.clamp(Math.round(h.lvl) || 1, 1, D.maxLevel); h.xp = Math.max(0, Math.round(h.xp) || 0); }
    D.starters.forEach(function (id) { if (!d.heroes[id]) d.heroes[id] = { lvl: 1, xp: 0 }; });
    d.items = d.items.filter(function (it) { return it && D.slots[it.slot] && D.sets[it.set] && D.rarity[it.rarity]; });
    d.items.forEach(function (it) { if (it.on && !d.heroes[it.on]) it.on = null; it.lvl = W.clamp(it.lvl || 0, 0, D.gearMaxLevel); if (!Array.isArray(it.subs)) it.subs = []; });
    d.team = d.team.filter(function (id) { return d.heroes[id]; }).slice(0, 4);
    if (!d.team.length) d.team = D.starters.slice();
    if (!d.heroes[d.profile.avatar]) d.profile.avatar = 'torvald';
    d.profile.name = cleanName(d.profile.name) || 'Wanderer';
    d.account.lvl = Math.max(1, Math.round(d.account.lvl) || 1); d.account.xp = Math.max(0, Math.round(d.account.xp) || 0);
    return d;
  }
  S.load = function () {
    var raw = store.get(KEY), d = null;
    if (raw) { try { d = JSON.parse(raw); } catch (e) { d = null; } }
    S.d = repair(d);
    if (!S.borderUnlocked(S.d.profile.border)) S.d.profile.border = 'iron';
    return S.d;
  };
  S.save = function () { S.d.saved = Date.now(); store.set(KEY, JSON.stringify(S.d)); };
  S.reset = function () { store.del(KEY); S.d = S.fresh(); S.save(); };

  /* ---------- Heroes ---------- */
  S.owned = function (id) { return !!S.d.heroes[id]; };
  S.ownedIds = function () { return D.heroOrder.filter(S.owned); };
  S.level = function (id) { return S.d.heroes[id] ? S.d.heroes[id].lvl : 1; };
  S.itemsOf = function (id) {
    var out = {}; S.d.items.forEach(function (it) { if (it.on === id) out[it.slot] = it; });
    return out;
  };
  S.stats = function (id) { var g = S.itemsOf(id); return C.heroStats(id, S.level(id), D.slotOrder.map(function (s) { return g[s]; })); };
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
    var h = S.d.heroes[id]; if (!h) return { ok: false, why: 'Not recruited yet.' };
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
  S.recruitInfo = function (id) {
    var h = D.heroes[id]; if (!h) return { ok: false, why: 'Unknown hero.' };
    if (S.owned(id)) return { ok: false, owned: true, why: 'Already with you.' };
    if (!h.recruit) return { ok: false, why: 'Joins at the start.' };
    var need = h.recruit.need || 0;
    if (need && !S.chapterCleared(need, false)) return { ok: false, cost: h.recruit.cost, locked: true, why: 'Finish chapter ' + need + ' first.' };
    if (S.d.horns < h.recruit.cost) return { ok: false, cost: h.recruit.cost, why: 'You need ' + (h.recruit.cost - S.d.horns) + ' more War Horns.' };
    return { ok: true, cost: h.recruit.cost };
  };
  S.recruit = function (id) {
    var info = S.recruitInfo(id); if (!info.ok) return false;
    S.d.horns -= info.cost;
    S.d.heroes[id] = { lvl: Math.max(1, Math.floor(S.bestLevel() / 2)), xp: 0 };
    S.save(); return true;
  };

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
  S.makeItem = function (r, o) {
    r = r || rnd;
    var slot = o.slot || D.slotOrder[Math.floor(r() * 4)];
    var set = o.set || D.setOrder[Math.floor(r() * D.setOrder.length)];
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
  S.addItem = function (it) { it.id = S.d.nextItem++; S.d.items.push(it); S.d.stats.gear++; return it; };
  S.freeItems = function () { return S.d.items.filter(function (it) { return !it.on; }); };
  S.equip = function (heroId, itemId) {
    var it = S.item(itemId); if (!it || !S.owned(heroId)) return false;
    S.d.items.forEach(function (o) { if (o.on === heroId && o.slot === it.slot) o.on = null; });
    it.on = heroId; it.fresh = false; S.save(); return true;
  };
  S.unequip = function (itemId) { var it = S.item(itemId); if (!it) return false; it.on = null; S.save(); return true; };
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
  S.itemScore = function (it, heroId) {
    var role = D.heroes[heroId].role, w = role === 'attack' ? { atk: 1, crit: 0.8, spd: 0.7, hp: 0.5, def: 0.4 } : role === 'defense' ? { def: 1, hp: 0.9, spd: 0.5, atk: 0.3, crit: 0.2 } : { hp: 0.8, spd: 1, def: 0.6, atk: 0.6, crit: 0.2 };
    var norm = { atk: 1 / 14, hp: 1 / 170, def: 1 / 11, atkPct: 1 / 3, hpPct: 1 / 3, defPct: 1 / 3, spd: 1 / 2.5, spdPct: 1 / 3, crit: 1 / 3 };
    var key = function (s) { return s.replace('Pct', ''); };
    var sc = C.itemMainValue(it) * norm[it.main] * w[key(it.main)];
    it.subs.forEach(function (s) { sc += s.val * norm[s.stat] * w[key(s.stat)]; });
    return sc;
  };
  S.equipBest = function (heroId) {
    var changed = 0;
    D.slotOrder.forEach(function (slot) {
      var cur = S.itemsOf(heroId)[slot], best = cur, bs = cur ? S.itemScore(cur, heroId) : 0;
      S.d.items.forEach(function (it) { if (it.slot !== slot || it.on) return; var sc = S.itemScore(it, heroId); if (sc > bs + 1e-6) { best = it; bs = sc; } });
      if (best && best !== cur) { if (cur) cur.on = null; best.on = heroId; best.fresh = false; changed++; }
    });
    if (changed) S.save();
    return changed;
  };

  /* ---------- After a fight ---------- */
  function pickRarity(table, r) { var x = r(), acc = 0; for (var i = 0; i < D.rarityOrder.length; i++) { acc += table[D.rarityOrder[i]]; if (x < acc) return D.rarityOrder[i]; } return 'common'; }
  S.applyResult = function (stage, result, team, r) {
    r = r || rnd;
    var d = S.d, st = d.stages[stage.key] || (d.stages[stage.key] = { stars: 0, clears: 0 });
    var out = { win: result.win, stars: result.stars, firstClear: false, newBest: false, silver: 0, horns: 0, heroXp: 0, levelUps: [], accountUps: 0, item: null, itemSold: 0, borders: [], unlockedHard: false, unlockedChapter: 0 };
    var bordersBefore = D.borders.filter(function (b) { return S.borderUnlocked(b.id); }).map(function (b) { return b.id; });
    var hardBefore = S.hardOpen(stage.ch);
    d.stats.fights++;
    var plunder = team.indexOf('ketil') >= 0 ? 1.1 : 1;
    if (result.win) {
      d.stats.wins++;
      out.firstClear = st.clears === 0;
      out.silver = Math.round(stage.silver * (out.firstClear ? 4 : 1) * plunder);
      out.heroXp = D.stageHeroXp(stage.ch, stage.st, stage.hard);
      if (out.firstClear) out.horns += stage.boss ? D.horns.firstClearBoss : D.horns.firstClear;
      if (result.stars >= 3 && st.stars < 3) out.horns += D.horns.threeStars;
      if (result.stars > st.stars) { out.newBest = st.clears > 0; st.stars = result.stars; }
      st.clears++;
      var odds = D.dropOdds[(stage.hard ? 'hard' : 'normal') + (stage.boss ? 'Boss' : '')], rarity = pickRarity(odds, r);
      if (out.firstClear && stage.bigBoss) rarity = stage.hard ? 'legendary' : 'epic';
      else if (out.firstClear && stage.boss && D.rarity[rarity].order < 1) rarity = 'rare';
      var it = S.makeItem(r, { tier: stage.tier, rarity: rarity });
      if (S.freeItems().length >= D.inventoryMax) { out.itemSold = S.sellValue(it); d.silver += out.itemSold; out.item = it; }
      else out.item = S.addItem(it);
    } else {
      out.silver = Math.round(stage.silver * 0.15);
      out.heroXp = Math.round(D.stageHeroXp(stage.ch, stage.st, stage.hard) * 0.25);
    }
    d.silver += out.silver; d.stats.silver += out.silver; d.horns += out.horns;
    team.forEach(function (id) { var before = S.level(id), g = S.addXp(id, out.heroXp); if (g) out.levelUps.push({ id: id, from: before, to: before + g }); });
    d.account.xp += Math.round(stage.xp * (result.win ? 1 : 0.25));
    while (d.account.xp >= D.accountXpFor(d.account.lvl)) { d.account.xp -= D.accountXpFor(d.account.lvl); d.account.lvl++; out.accountUps++; d.horns += D.horns.accountLevel; out.horns += D.horns.accountLevel; }
    D.borders.forEach(function (b) { if (bordersBefore.indexOf(b.id) < 0 && S.borderUnlocked(b.id)) out.borders.push(b.id); });
    if (!hardBefore && S.hardOpen(stage.ch)) { out.unlockedHard = true; if (stage.ch < D.chapters.length) out.unlockedChapter = stage.ch + 1; }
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
    if (!d || d.v !== 1) return { ok: false, why: 'The code is from a different version of the game.' };
    S.d = repair(d); S.d.isNew = false; S.save();
    return { ok: true };
  };

  /* ---------- Testing tools (for play-testers) ---------- */
  S.cheat = function (what) {
    if (what === 'silver') S.d.silver += 20000;
    if (what === 'horns') S.d.horns += 50;
    if (what === 'unlock') S.d.settings.unlockAll = !S.d.settings.unlockAll;
    if (what === 'gear') for (var i = 0; i < 8; i++) S.addItem(S.makeItem(rnd, { tier: 1 + Math.floor(rnd() * 6), rarity: D.rarityOrder[Math.floor(rnd() * 4)] }));
    S.save();
  };
})();
