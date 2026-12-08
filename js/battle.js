/* War of Ages web tester: the fight on screen. The rules live in engine.js; this file plays its events as animation and takes the player's taps. */
(function () {
  'use strict';
  var W = window.WOA, D = W.D, S = W.State, C = W.Calc, E = W.Engine, UI = W.UI, h = UI.h;
  var B = W.Battle = {}, cur = null;
  var DEF_T = { attack: { dur: 0.55, hit: 0.28 }, cast: { dur: 0.7, hit: 0.4 }, hit: { dur: 0.3 }, dead: { dur: 0.7 }, victory: { dur: 1.2 } };
  function T() { try { if (W.Units && W.Units.timing && W.Units.timing.attack) return W.Units.timing; } catch (e) {} return DEF_T; }
  var POS = [[0, 0], [1, 0], [0.5, 1], [1.5, 1], [2, 0], [2.5, 1]];
  var FXC = { good: '#8fe388', bad: '#ff8f7f' }, NUMFONT = '"Alegreya Sans", system-ui, sans-serif';

  UI.screen('battle', { full: true, render: function (p, prm) { mount(p, prm.stage, prm.team); }, leave: function () { stop(); } });
  B.start = function (stage, team) { UI.go('battle', { stage: stage, team: team }); };
  B.stop = function () { stop(); };
  B._cur = function () { return cur; }; /* for testing only */
  function stop() {
    var f = cur; if (!f) return; cur = null; f.dead = true;
    cancelAnimationFrame(f.raf); window.removeEventListener('keydown', f.onKey);
    UI.bgPause(false); UI.music('camp');
  }

  /* A soft light behind each fighter in the two dark scenes, so dark figures stand off dark scenery. */
  var GLOW = { sea: '150,205,215', hall: '255,170,95' };
  function drawGlow(ctx, f, v, rgb) {
    var H = f.unitH * v.scale * v.hs, cx = v.x, cy = v.y - H * 0.5, a = (v.alpha == null ? 1 : v.alpha);
    if (v.enterAt >= 0 || a <= 0.05) return;
    ctx.save();
    ctx.translate(cx, cy); ctx.scale(0.62, 1);
    var g = ctx.createRadialGradient(0, 0, 0, 0, 0, H * 0.72);
    g.addColorStop(0, 'rgba(' + rgb + ',' + (0.20 * a) + ')'); g.addColorStop(0.55, 'rgba(' + rgb + ',' + (0.09 * a) + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, H * 0.72, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.translate(v.x, v.y); ctx.scale(1, 0.26);
    var g2 = ctx.createRadialGradient(0, 0, 0, 0, 0, H * 0.5);
    g2.addColorStop(0, 'rgba(' + rgb + ',' + (0.16 * a) + ')'); g2.addColorStop(1, 'rgba(' + rgb + ',0)');
    ctx.fillStyle = g2; ctx.beginPath(); ctx.arc(0, 0, H * 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  /* ---------- time ---------- */
  function wait(f, sec) { return new Promise(function (res) { f.timers.push({ at: f.clock + sec, n: f.seq++, fn: res }); }); }
  function after(f, sec, fn) { f.timers.push({ at: f.clock + sec, n: f.seq++, fn: fn }); }
  function runTimers(f) {
    if (!f.timers.length) return;
    var due = [], keep = [];
    f.timers.forEach(function (t) { (t.at <= f.clock ? due : keep).push(t); });
    if (!due.length) return;
    f.timers = keep;
    due.sort(function (a, b) { return (a.at - b.at) || (a.n - b.n); });
    due.forEach(function (t) { try { t.fn(); } catch (e) { console.error(e); } });
  }

  /* ---------- fighters on screen ---------- */
  function unitInfo(id) {
    try { if (W.Units && W.Units.has(id)) { var i = W.Units.info(id); return { heightScale: i.heightScale || 1, attackKind: i.attackKind || 'melee', projectile: i.projectile || null, accent: i.accent || UI.unitColor(id), art: true }; } } catch (e) {}
    var d = D.enemies[id], k = d ? d.kind : '';
    return { heightScale: k === 'bigboss' ? 1.35 : k === 'boss' ? 1.2 : k === 'brute' ? 1.15 : 1, attackKind: 'melee', projectile: null, accent: UI.unitColor(id), art: false };
  }
  function addView(f, u) {
    var info = unitInfo(u.id);
    var v = { uid: u.uid, id: u.id, side: u.side, name: u.name, level: u.level, boss: u.boss, slot: u.slot, hp: u.max, max: u.max, shown: u.max, shield: 0, fx: [], alive: true, tm: u.tm,
      x: 0, y: 0, hx: 0, hy: 0, scale: 1, pose: 'idle', poseAt: 0, flash: 0, alpha: 1, deadAt: -1, enterAt: -1, z: 0, mv: null, info: info, hs: info.heightScale, enraged: false };
    f.units[u.uid] = v; return v;
  }
  function views(f) { var out = []; for (var k in f.units) out.push(f.units[k]); return out; }
  /* How far down the canvas the top bar and the row of faces reach, so a fighter's head, bar and icons stay below them. */
  function headRoom(f) {
    f.band = null;
    try {
      var c = f.canvas.getBoundingClientRect(); if (!c.height) return 96;
      var tr = f.turnsEl.getBoundingClientRect(), y = tr.top - c.top + 42, b = f.topEl.querySelector('.iconbtn');
      if (b) {
        var r = b.getBoundingClientRect(); if (r.height) y = Math.max(y, r.bottom - c.top + 4);
        /* when the row of faces sits in the top bar's line, the strip between it and the buttons on the right is free */
        /* the row starts after the title and holds up to six faces (200 wide in all), whether or not it is filled yet */
        if (f.speedEl && tr.top < r.bottom) { var bl = Math.max(tr.right, tr.left + 200) - c.left + 6, br = f.speedEl.getBoundingClientRect().left - c.left - 6; if (br - bl >= 140) f.band = { l: bl, r: br };   /* narrower than this and a boss's name and marks stay under the top bar */ }
      }
      return y > 0 ? y : 96;
    } catch (e) { return 96; }
  }
  /* How much room the camera cut-out takes at the side of a phone held sideways, in pixels: the larger of the left and right safe areas. */
  var insetProbe = null;
  function sideInset() {
    try {
      if (!insetProbe) {
        insetProbe = document.createElement('div');
        insetProbe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;' +
          'padding-left:env(safe-area-inset-left, 0px);padding-right:env(safe-area-inset-right, 0px)';
        document.body.appendChild(insetProbe);
      }
      var cs = getComputedStyle(insetProbe), l = parseFloat(cs.paddingLeft), r = parseFloat(cs.paddingRight);
      var n = Math.max(isFinite(l) ? l : 0, isFinite(r) ? r : 0);
      return isFinite(n) && n > 0 ? n : 0;
    } catch (e) { return 0; }
  }
  /* Fighters grow on phones: 1.3 times when held upright, 1.7 times when held sideways. A computer or a tablet stays exactly as it was. */
  function layout(f) {
    var w = f.w, hh = f.h, g0 = { front: hh * 0.885, back: hh * 0.745 };
    try { if (W.Scenes) g0 = W.Scenes.ground(f.stage.scene, w, hh); } catch (e) {}
    var base = Math.max(64, Math.min(w * 0.36, hh * 0.33));
    var kk = 0;                                            /* how much of the growth this screen gets: 1 on a phone, 0 on a computer or tablet */
    try { if (W.UI.isPhone && W.UI.isPhone()) kk = 1; } catch (e) {}
    var a = hh > 0 ? w / hh : 1;
    var t = ease((a - 0.92) / 0.68);                       /* 0 when upright, 1 when sideways */
    var m = 1.3 + 0.4 * t;
    var unitH = base * (1 + (m - 1) * kk);
    var front = W.lerp(g0.front, hh * W.lerp(0.905, 0.955, t), kk), back = W.lerp(g0.back, hh * W.lerp(0.78, 0.855, t), kk);
    var top = headRoom(f); f.topClear = top;
    unitH = Math.max(base, Math.min(unitH, (front - top - 60) / (f.tall || 1.12)));
    var d0 = W.lerp(Math.max(base * 0.34, w * 0.09), w * 0.14, kk), cs0 = Math.max(base * 0.5, Math.min(base * 0.85, w * 0.1));
    f.unitH = unitH; f.barU = base; f.kk = kk; f.ground = { front: front, back: back };
    /* the room kept at the screen's edge, so the outermost fighter is not cut off; more when a camera cut-out sits there */
    var inset = sideInset(); f.inset = inset;
    var edge = Math.max(w * 0.07, inset + unitH * 0.22);
    /* each side spaces its own fighters so its widest line fits on its half of the screen */
    var all = views(f), maxOff = { hero: 1.5, enemy: 1.5 }, cs = {};
    all.forEach(function (v) { var s = v.side === 'hero' ? 'hero' : 'enemy'; maxOff[s] = Math.max(maxOff[s], POS[Math.min(v.slot, POS.length - 1)][0]); });
    ['hero', 'enemy'].forEach(function (s) { cs[s] = W.lerp(cs0, Math.min(unitH * 0.715, (w / 2 - edge - d0) / maxOff[s]), kk); });
    all.forEach(function (v) {
      var pos = POS[Math.min(v.slot, POS.length - 1)], dist = d0 + pos[0] * cs[v.side === 'hero' ? 'hero' : 'enemy'], dir = v.side === 'hero' ? -1 : 1;
      v.hx = w / 2 + dir * dist; v.hy = pos[1] ? back : front; v.scale = pos[1] ? 0.86 : 1;
      /* a boss may stand shorter than its full height so its head and bar stay under the top bar */
      /* its name and status plates need more room still: they go into the free strip beside the row of faces when that is wide enough, and if not the boss stands shorter again */
      v.hs = v.info.heightScale;
      if (v.boss && kk) v.hs = Math.min(v.hs, Math.max(1, (front - top - (f.band ? 40 : 34 + W.clamp(unitH * 0.1, 10, 15) + W.clamp(unitH * 0.19, 20, 30))) / unitH));
      if (!v.mv && !v.away) { v.x = v.hx; v.y = v.hy; }   /* a fighter in the middle of a move away from home stays where it is */
    });
  }
  function setPose(f, v, pose) { v.pose = pose; v.poseAt = f.clock; }
  function moveTo(f, v, x, y, dur) { v.mv = { x0: v.x, y0: v.y, x1: x, y1: y, t0: f.clock, dur: dur }; return wait(f, dur); }
  function topOf(f, v) { return v.y - f.unitH * v.scale * v.hs; }
  function floatText(f, v, text, color, size, dy) {
    /* words that appear together over one fighter stack upwards by their own height, so none covers another */
    var n = 0, up = 0; f.texts.forEach(function (t) { if (t.uid === v.uid && f.clock - t.t0 < 0.25) { n++; up += t.size * 0.9 + 2; } });
    f.texts.push({ uid: v.uid, x: v.x + (n % 2 ? 14 : -6) * (n ? 1 : 0), y: topOf(f, v) - 20 - up + (dy || 0), text: text, color: color || '#fff', size: size || 17, t0: f.clock });
  }
  function burst(f, v, color, kind) { f.bursts.push({ x: v.x, y: v.y - f.unitH * v.scale * v.hs * 0.55, color: color, kind: kind || 'hit', t0: f.clock, r: f.unitH * 0.3 }); }
  /* ---------- what a hit looks and feels like ---------- */
  function hexA(hex, a) { var n = parseInt(hex.slice(1), 16); return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')'; }
  function shake(f, amp) {
    var left = f.real - f.shakeAt < 0.28 ? f.shakeAmp * (1 - (f.real - f.shakeAt) / 0.28) : 0;
    if (amp >= left) { f.shakeAt = f.real; f.shakeAmp = amp; }
  }
  /* A split-second freeze when a blow lands. Shorter at the faster speeds. */
  function hitStop(f, sec) { f.stopUntil = Math.max(f.stopUntil, f.real + sec / Math.max(1, f.speed)); }
  function hitKind(sk) {
    if (!sk) return 'blade';
    if (sk.kind === 'magic') return 'magic';
    if (sk.kind === 'ranged') return sk.icon === 'throw_axe' ? 'blade' : 'pierce';
    return sk.icon === 'hammer' || sk.icon === 'bash' || sk.icon === 'roar' ? 'blunt' : 'blade';
  }
  function spray(f, x, y, n, o) {
    for (var i = 0; i < n; i++) {
      var a = o.a0 + Math.random() * (o.a1 - o.a0), sp = o.v0 + Math.random() * (o.v1 - o.v0), sd = o.spread || 0;
      f.parts.push({ x: x + (Math.random() - 0.5) * sd, y: y + (Math.random() - 0.5) * sd * 0.4, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: o.g, t0: f.clock,
        life: o.life * (0.6 + Math.random() * 0.6), color: o.color, size: o.size * (0.6 + Math.random() * 0.8), kind: o.kind || 'spark' });
    }
    if (f.parts.length > 260) f.parts.splice(0, f.parts.length - 260);
  }
  function dust(f, v, n) {
    var U = f.unitH;
    spray(f, v.x, v.y - 2, n, { a0: -Math.PI, a1: 0, v0: U * 0.25, v1: U * 0.8, g: U * 0.5, life: 0.6, color: 'rgba(204,209,216,0.4)', size: Math.min(11, U * 0.055), kind: 'dust', spread: U * 0.3 });
  }
  function impact(f, v, sk, crit, power, st) {
    if (st) { impactMove(f, v, sk, crit, power, st); return; }   /* a signature move's own blow */
    var U = f.unitH, H = U * v.scale * v.hs, away = v.side === 'hero' ? -1 : 1, x = v.x - away * H * 0.05, y = v.y - H * 0.56, kind = hitKind(sk);
    var col = crit ? '#ffd766' : kind === 'magic' ? '#bfe6ff' : '#ffffff', base = away > 0 ? 0 : Math.PI;
    f.fxs.push({ kind: kind, x: x, y: y, r: U * (crit ? 0.58 : 0.42) * (0.85 + 0.3 * power), away: away, t0: f.clock, color: col, rot: (Math.random() - 0.5) * 0.9 });
    if (kind === 'blunt') {
      dust(f, v, crit ? 9 : 6);
      spray(f, x, y, crit ? 8 : 4, { a0: base - away * 1.2, a1: base + away * 0.5, v0: U * 1.2, v1: U * 3.0, g: U * 5, life: 0.4, color: col, size: U * 0.024 });
    } else if (kind === 'magic') {
      spray(f, x, y, crit ? 16 : 10, { a0: 0, a1: Math.PI * 2, v0: U * 0.5, v1: U * 2.0, g: -U * 0.6, life: 0.6, color: col, size: U * 0.03, kind: 'mote' });
    } else {
      spray(f, x, y, crit ? 14 : 8, { a0: base - away * 1.2, a1: base + away * 0.5, v0: U * 1.4, v1: U * 3.6, g: U * 6, life: 0.42, color: col, size: U * 0.024 });
    }
    v.kbAt = f.clock; v.kbAmp = U * (crit ? 0.13 : 0.075) * (0.7 + 0.6 * power);
    hitStop(f, crit ? 0.085 : 0.04);
    shake(f, crit ? 7 : 2 + 3 * power);
  }
  function sfx(f, name, opts) { if (f.lastSfx[name] != null && f.real - f.lastSfx[name] < 0.06) return; f.lastSfx[name] = f.real; UI.sfx(name, opts); }

  /* ---------- playing the engine's events ---------- */
  var DOT_COL = { bleed: '#e2584d', poison: '#8fd65a', burn: '#f39a3d' };
  function hitSound(sk) {
    if (!sk) return 'hit_blade';
    if (sk.kind === 'ranged') return sk.icon === 'throw_axe' ? 'hit_blade' : 'hit_arrow';
    if (sk.kind === 'magic') return 'hit_blunt';
    return sk.icon === 'hammer' || sk.icon === 'bash' || sk.icon === 'roar' ? 'hit_blunt' : 'hit_blade';
  }
  function apply(f, e, sk, st) {
    var v = f.units[e.uid]; if (!v) return;
    switch (e.t) {
      case 'dmg':
        v.hp = e.hp; if (e.absorbed) v.shield = Math.max(0, v.shield - e.absorbed);
        if (e.dot) { floatText(f, v, '-' + W.fmt(e.amount), DOT_COL[e.dot] || '#fff', 15); burst(f, v, DOT_COL[e.dot] || '#fff', 'dot'); sfx(f, e.dot === 'burn' ? 'burn' : 'bleed'); v.flash = 0.5; break; }
        if (!e.amount && e.absorbed) { floatText(f, v, 'Blocked', '#b9d3e8', 15); sfx(f, 'block'); burst(f, v, '#b9d3e8'); break; }
        floatText(f, v, (e.crit ? 'Crit ' : '') + '-' + W.fmt(e.amount), e.crit ? '#ffd766' : (v.side === 'hero' ? '#ff9a8f' : '#ffffff'), e.crit ? 27 : 20);
        sfx(f, hitSound(sk), { pitch: 0.93 + Math.random() * 0.14 }); if (e.crit) sfx(f, 'crit');
        v.flash = 1; impact(f, v, sk, e.crit, W.clamp(e.amount / v.max * 5, 0, 1), st);
        if (v.alive && v.pose !== 'attack' && v.pose !== 'cast') setPose(f, v, 'hit');
        break;
      case 'heal': v.hp = e.hp; if (e.amount > 0) { floatText(f, v, '+' + W.fmt(e.amount), '#9be37c', 17); burst(f, v, '#9be37c', 'heal'); sfx(f, 'heal'); } break;
      case 'buff':
        var cur = null; v.fx.forEach(function (x) { if (x.id === e.id) cur = x; });
        if (cur) { cur.turns = e.turns; cur.at = f.real; } else v.fx.push({ id: e.id, turns: e.turns, at: f.real });
        if (e.id === 'shield') v.shield = e.amount;
        floatText(f, v, D.fx[e.id].name, e.good ? FXC.good : FXC.bad, 16);
        burst(f, v, e.good ? FXC.good : FXC.bad, e.good ? 'up' : 'down');
        sfx(f, e.good ? 'buff' : e.id === 'stun' ? 'stun' : e.id === 'freeze' ? 'freeze' : e.id === 'burn' ? 'burn' : e.id === 'bleed' ? 'bleed' : 'debuff');
        break;
      case 'unbuff': v.fx = v.fx.filter(function (x) { return x.id !== e.id; }); if (e.id === 'shield') v.shield = 0; if (e.cleansed) floatText(f, v, 'Cleansed', '#bfe9ff', 13); if (e.stripped) floatText(f, v, D.fx[e.id].name + ' lost', '#d79cf0', 13); break;
      case 'death': v.alive = false; v.deadAt = f.clock; v.fx = []; v.shield = 0; v.hp = 0; sfx(f, 'death'); dust(f, v, v.boss ? 12 : 6); shake(f, v.boss ? 9 : 3); break;
      case 'resist': floatText(f, v, 'Resisted', '#c9d1d9', 13); break;
      case 'tm': floatText(f, v, e.age && D.ages[e.age] && D.ages[e.age].passive ? D.ages[e.age].passive.name : e.v > 0 ? 'Turn sooner' : 'Turn later', e.v > 0 ? '#f4d684' : '#d79cf0', 13); break;
      case 'enrage': v.enraged = true; floatText(f, v, 'Enraged!', '#ff6a55', 22); sfx(f, 'boss_arrive', { volume: 0.6 }); shake(f, 8); break;
      case 'skip': floatText(f, v, D.fx[e.id].name, '#bfe9ff', 16); break;
    }
  }
  function sync(f) {
    f.b.heroes.concat(f.b.enemies).forEach(function (u) {
      var v = f.units[u.uid]; if (!v) return;
      var s = f.b.snapshot(u);
      v.hp = s.hp; v.shield = s.shield; v.fx = s.fx; v.tm = s.tm; v.enraged = s.enraged;
      if (v.alive && !s.alive) { v.alive = false; v.deadAt = f.clock; }
    });
  }
  function banner(f, big, small) {
    f.bannerEl.textContent = '';
    f.bannerEl.appendChild(h('div.bt-banner-in', null, h('div.big', { text: big }), small ? h('div.small', { text: small }) : null));
  }
  async function playWave(f, e) {
    if (e.index > 0) await wait(f, 0.55);
    else views(f).forEach(function (v) { if (v.side === 'hero' && v.alive && movesOf(v.id)) v.enterMv = f.clock; });   /* heroes with moves make their entrance once, as the fight starts */
    var bossName = null;
    e.enemies.forEach(function (uid) { var u = f.b.unit(uid); if (!u) return; var v = addView(f, u); v.enterAt = f.clock; if (u.boss) bossName = u.name; });
    layout(f);
    f.waveEl.textContent = 'Wave ' + (e.index + 1) + ' / ' + e.count;
    banner(f, bossName ? bossName : 'Wave ' + (e.index + 1) + ' of ' + e.count, bossName ? 'Boss  ·  Wave ' + (e.index + 1) + ' of ' + e.count : f.stage.name);
    if (bossName) { UI.music('boss'); UI.sfx('boss_arrive'); } else UI.sfx('wave_start');
    await wait(f, 0.95);
  }
  async function playSkill(f, e, rest) {
    var u = f.units[e.uid]; if (!u) return;
    var unit = f.b.unit(e.uid), sk = unit ? unit.skills[e.idx] : null, tg = e.target != null ? f.units[e.target] : null, dir = u.side === 'hero' ? 1 : -1, tm = T();
    var spec = moveSpec(u, e); if (spec) return playMove(f, e, rest, u, tg, sk, spec);   /* a hero with a signature move for this skill */
    f.active = e.uid; u.z = 1;
    var special = !!(sk && sk.cd > 0);
    if (special) { f.dimAt = f.clock; f.dimDur = 99; }
    floatText(f, u, e.name, '#f4d684', special ? 19 : 15, -4);
    var eu = f.b.unit(e.uid); if (eu && eu.side === 'hero') f.lastHero = eu;   /* on Auto the skill buttons follow the hero who is acting */
    setInfo(f, u.name, e.name, sk);
    await wait(f, 0.16);
    if (e.kind === 'melee') {
      var tx = tg ? tg.x - dir * f.unitH * (0.40 + 0.16 * tg.hs) : f.w / 2 - dir * f.unitH * 0.15, ty = tg ? tg.y + 1 : u.y;
      dust(f, u, 3);
      await moveTo(f, u, tx, ty, 0.2);
      setPose(f, u, 'attack'); sfx(f, 'swing', { pitch: 0.92 + Math.random() * 0.16 });
      await wait(f, tm.attack.hit);
      await release(f, sk, rest);
      await wait(f, Math.max(0.12, tm.attack.dur - tm.attack.hit));
      setPose(f, u, 'idle');
      await moveTo(f, u, u.hx, u.hy, 0.2);
    } else if (e.kind === 'ranged') {
      setPose(f, u, 'attack'); sfx(f, 'throw');
      await wait(f, tm.attack.hit);
      var seen = {}, list = [];
      rest.forEach(function (x) { if (x.t === 'dmg' && !seen[x.uid] && f.units[x.uid]) { seen[x.uid] = 1; list.push(f.units[x.uid]); } });
      if (!list.length && tg) list.push(tg);
      var kind = u.info.projectile || (sk && sk.icon === 'throw_axe' ? 'axe' : 'arrow');
      list.forEach(function (t, i) { f.shots.push({ kind: kind, x0: u.x + dir * f.unitH * 0.25, y0: u.y - f.unitH * u.scale * 0.62, x1: t.x, y1: t.y - f.unitH * t.scale * t.hs * 0.55, t0: f.clock + i * 0.03, dur: 0.24 }); });
      await wait(f, 0.24);
      await release(f, sk, rest);
      await wait(f, Math.max(0.12, tm.attack.dur - tm.attack.hit - 0.2));
      setPose(f, u, 'idle');
    } else {
      setPose(f, u, 'cast'); if (e.kind === 'magic') sfx(f, 'spectral');
      await wait(f, tm.cast.hit);
      if (e.kind === 'magic') {
        var seen2 = {};
        rest.forEach(function (x) { if (x.t === 'dmg' && !seen2[x.uid] && f.units[x.uid]) { seen2[x.uid] = 1; var t = f.units[x.uid]; f.shots.push({ kind: 'bolt', x0: u.x + dir * f.unitH * 0.2, y0: u.y - f.unitH * u.scale * 0.8, x1: t.x, y1: t.y - f.unitH * t.scale * t.hs * 0.55, t0: f.clock, dur: 0.22, color: u.info.accent }); } });
        await wait(f, 0.22);
      }
      await release(f, sk, rest);
      await wait(f, Math.max(0.12, tm.cast.dur - tm.cast.hit));
      setPose(f, u, 'idle');
    }
    u.z = 0;
    if (special) f.dimDur = Math.min(f.dimDur, f.clock - f.dimAt + 0.2);
    await wait(f, 0.12);
  }
  function release(f, sk, rest) {
    var delay = 0, last = null;
    rest.forEach(function (e) {
      if (e.t === 'dmg') { if (e.uid === last) delay += 0.15; last = e.uid; }
      (function (e, d) { after(f, d, function () { apply(f, e, sk); }); })(e, delay);
    });
    return wait(f, delay + 0.02);
  }

  /* ---------- signature moves ----------
     A hero whose record lists 'moves' (skill id -> move name) and who is drawn from painted pictures plays each of those skills as
     its own move: art-units.js gives the timing table (Units.move) and draws the figure; this file times the move from its start,
     slides the hero, lands the blows and draws the world effects (slash, sparks, dust, shock ring, motes, wolf, dim, camera).
     A missing or bad table, or a hero drawn as a puppet, plays the skill exactly as before. */
  var SFX_ALT = { wolf_howl: ['spectral', { pitch: 1.35 }], axe_heavy: ['crit', { pitch: 0.8 }], banner: ['throw', { pitch: 0.65 }] };
  var mvWarned = {};
  function mvWarn(key, msg) { if (mvWarned[key]) return; mvWarned[key] = 1; try { console.warn('[moves] ' + msg); } catch (e) {} }
  function movesOf(id) { var d = D.heroes[id]; return d && d.moves ? d.moves : null; }
  function fin(x) { return typeof x === 'number' && isFinite(x); }
  function pair(a) { return !!a && a.length === 2 && fin(a[0]) && fin(a[1]); }
  function num(x, d) { return fin(x) ? x : d; }
  /* Painted, with a move table, checked every frame (a picture can arrive late or be dropped). */
  function viewHasMoves(v) {
    if (v.side !== 'hero' || !v.info.art || !movesOf(v.id)) return false;
    try { var m = W.Units && typeof W.Units.moves === 'function' ? W.Units.moves(v.id) : null; return !!(m && m.length); } catch (e) { return false; }
  }
  /* The timing table must make sense, or the skill plays as before. */
  function specOk(s) {
    if (!s || typeof s !== 'object' || !fin(s.dur) || s.dur <= 0) return false;
    var h = s.hits, i;
    if (!h || !h.length) return false;
    for (i = 0; i < h.length; i++) if (!fin(h[i]) || h[i] <= 0 || h[i] >= s.dur || (i > 0 && h[i] <= h[i - 1])) return false;
    if (s.go != null && !(pair(s.go) && s.go[0] >= 0 && s.go[1] > 0 && s.go[0] + s.go[1] <= h[0] + 1e-6)) return false;
    if (s.back != null && !(pair(s.back) && s.back[0] >= h[h.length - 1] - 1e-6 && s.back[1] > 0)) return false;
    if ((s.go != null || s.tip != null) && !pair(s.tip)) return false;
    if (s.dim != null && !(fin(s.dim) && s.dim >= 0 && s.dim <= 1)) return false;
    if (s.follow != null && !(fin(s.follow) && s.follow >= 0)) return false;
    if (h[0] + num(s.follow, 0.22) > s.dur - 0.1 + 1e-6) return false;
    if (s.impact != null && typeof s.impact !== 'object') return false;
    if (s.impact2 != null && typeof s.impact2 !== 'object') return false;
    var m = s.motes;
    if (m != null) {
      if (typeof m !== 'object' || !fin(m.lead) || !fin(m.flight) || m.lead < 0 || m.flight <= 0) return false;
      if (m.pt != null && !pair(m.pt)) return false;
      if (h[0] + m.lead + m.flight > s.dur - 0.1 + 1e-6) return false;
    }
    if (s.cues != null) {
      if (typeof s.cues.length !== 'number') return false;
      for (i = 0; i < s.cues.length; i++) { var c = s.cues[i]; if (!c || !fin(c[0]) || c[0] < 0 || c[0] >= s.dur || (i > 0 && c[0] < s.cues[i - 1][0])) return false; }
    }
    return true;
  }
  function moveSpec(u, e) {
    if (u.side !== 'hero') return null;
    var mv = movesOf(u.id), name = mv && mv[e.id];
    if (!name || !W.Units || typeof W.Units.move !== 'function') return null;
    var s = null;
    try { s = W.Units.move(u.id, name); } catch (err) { s = null; }
    if (!s) return null;
    if (!specOk(s)) { mvWarn('bad:' + u.id + ':' + name, 'the timing table of "' + name + '" does not add up; playing the plain animation'); return null; }
    return s;
  }
  function until(f, at, t) { return wait(f, Math.max(0, at + t - f.clock)); }
  async function playMove(f, e, rest, u, tg, sk, spec) {
    var name = movesOf(u.id)[e.id], dir = u.side === 'hero' ? 1 : -1, special = !!(sk && sk.cd > 0), dimAt = null;
    f.active = e.uid; u.z = 1;
    if (special || spec.dim > 0) { f.dimAt = dimAt = f.clock; f.dimDur = 99; f.dimBy = dimAt; f.dimMax = spec.dim > 0 ? spec.dim : 0.45; f.dimIn = spec.dim > 0 ? 0.15 : 0.12; }
    floatText(f, u, e.name, '#f4d684', special ? 19 : 15, -4);
    var eu = f.b.unit(e.uid); if (eu && eu.side === 'hero') f.lastHero = eu;
    setInfo(f, u.name, e.name, sk);
    await wait(f, 0.16);
    var at = f.clock;
    u.move = name; u.moveAt = at; u.moveTg = tg ? tg.uid : 0;
    setPose(f, u, e.kind === 'support' || e.kind === 'magic' ? 'cast' : 'attack');   /* keeps a struck pose off the attacker, as before */
    try {
      if (spec.go) after(f, spec.go[0], function () {
        if (u.moveAt !== at || u.move !== name) return;
        var Hj = f.unitH * u.scale * u.hs, tx, ty;
        if (tg && f.units[tg.uid]) { tx = tg.x - dir * (spec.tip[0] * Hj + 0.10 * f.unitH * tg.scale * tg.hs); ty = tg.y + 1; }
        else { tx = f.w / 2 - dir * f.unitH * 0.15; ty = u.y; }
        u.away = true; moveTo(f, u, tx, ty, spec.go[1]);
      });
      if (spec.back) after(f, spec.back[0], function () {
        if (u.moveAt !== at || u.move !== name || (!u.away && !u.mv)) return;
        u.away = false; moveTo(f, u, u.hx, u.hy, spec.back[1]);
      });
      await releaseMove(f, e, rest, u, tg, sk, spec, at + spec.hits[0]);   /* every landing is put on the clock now, so each lands in the frame its beat comes */
      await until(f, at, spec.dur);
    } finally {
      u.away = false; if (!u.mv) { u.x = u.hx; u.y = u.hy; }
      setPose(f, u, 'idle'); u.move = null; u.z = 0;
      if (dimAt !== null && f.dimBy === dimAt && f.dimAt === dimAt) f.dimDur = Math.min(f.dimDur, f.clock - f.dimAt + 0.2);
      if (f.cam && f.cam.at === at && f.cam.a === u.uid) f.cam = null;
    }
    await wait(f, 0.12);
  }
  /* Lands the engine's events on the move's own beats: the first blow at hits[0], repeated blows on the same foe at the next beats,
     a blow on another foe after a kill 'follow' later, and heals and buffs on allies carried there by motes when the move has them. */
  function releaseMove(f, e, rest, u, tg, sk, spec, base) {
    var hits = spec.hits, hi = 0, delay = 0, last = null, died = false, mainUid = null, mainKilled = false, wolfDone = false, latest = 0, sent = {}, queued = false;
    var follow = num(spec.follow, 0.22), mo = spec.motes, mname = (movesOf(u.id) || {})[e.id];
    function at(d, fn) { latest = Math.max(latest, d); after(f, Math.max(0, base + d - f.clock), fn); }
    function land(d, fn) { queued = true; at(d, fn); }
    rest.forEach(function (ev) {
      try {
        var d, st = null, wolf = false, tv = f.units[ev.uid]; queued = false;
        if (ev.t === 'dmg') {
          if (last !== null) {
            if (ev.uid === last) { hi++; delay += hi < hits.length ? hits[hi] - hits[hi - 1] : 0.15; }
            else if (died) delay += follow;
          }
          last = ev.uid; died = false; d = delay;
          if (mainUid === null && (e.target == null || ev.uid === e.target)) { mainUid = ev.uid; if (spec.impact) st = { s: spec.impact, main: true, u: u, spec: spec }; }
          else {
            if (spec.impact2) st = { s: spec.impact2, main: false, u: u, spec: spec };
            if (mname === 'judgment' && mainKilled && !wolfDone && ev.uid !== mainUid) { wolfDone = wolf = true; startWolf(f, u, f.units[mainUid], ev.uid, base + d); }
          }
          land(d, function () { apply(f, ev, sk, st); if (wolf) wolfSparks(f, ev.uid); });
          return;
        }
        if (ev.t === 'death') { died = true; if (ev.uid === mainUid) mainKilled = true; }
        d = delay;
        if (mo && (ev.t === 'heal' || (ev.t === 'buff' && ev.good)) && tv && tv.side === u.side) {
          var go = !sent[ev.uid] && (ev.t === 'buff' || ev.amount > 0);
          if (go) { sent[ev.uid] = 1; at(d + mo.lead, function () { spawnMotes(f, u, tg, mo, ev.uid, base + d + mo.lead + mo.flight); }); }
          land(d + mo.lead + mo.flight, function () { apply(f, ev, sk); var w = f.units[ev.uid]; if (w && sent[ev.uid]) w.flash = Math.max(w.flash, 0.6); });
          return;
        }
        land(d, function () { apply(f, ev, sk); });
      } catch (err) { console.error(err); if (!queued) at(delay, function () { apply(f, ev, sk); }); }
    });
    return wait(f, Math.max(0, base + latest + 0.02 - f.clock));
  }
  /* The main blow of a move (or a later one) with the move's own impact style. Sizes follow the struck fighter's drawn height. */
  function impactMove(f, v, sk, crit, power, st) {
    var s = st.s, u = st.u, U = f.unitH, Uv = U * v.scale, H = U * v.scale * v.hs, away = v.side === 'hero' ? -1 : 1, x = v.x - away * H * 0.05, y = v.y - H * 0.56, kind = hitKind(sk);
    var col = crit ? '#ffd766' : kind === 'magic' ? '#bfe6ff' : '#ffffff', base = away > 0 ? 0 : Math.PI, r = Uv * (crit ? 0.58 : 0.42) * (0.85 + 0.3 * power), px = x, py = y;
    if (st.main && u && pair(st.spec.tip)) { var Hj = U * u.scale * u.hs; px = u.x + (u.side === 'hero' ? 1 : -1) * st.spec.tip[0] * Hj; py = u.y + st.spec.tip[1] * Hj; }
    if (s.slash === 'tall') f.fxs.push({ kind: 'tall', x: px, y: Math.min(py, v.y - H * 0.55), h: H * 1.1, away: away, t0: f.clock, color: col, accent: (u && u.info.accent) || '#f4d684' });
    else if (s.slash === 'crescent') f.fxs.push({ kind: 'blade', x: px, y: py, r: r * 1.15, away: away, t0: f.clock, color: col, rot: (Math.random() - 0.5) * 0.9 });
    else f.fxs.push({ kind: kind, x: x, y: y, r: r, away: away, t0: f.clock, color: col, rot: (Math.random() - 0.5) * 0.9 });
    var n = Math.round(W.clamp(num(s.sparks, 8), 0, 24) * (crit ? 1.5 : 1));
    if (n) spray(f, x, y, n, { a0: base - away * 1.2, a1: base + away * 0.5, v0: Uv * 1.4, v1: Uv * 3.6, g: Uv * 6, life: 0.42, color: col, size: Uv * 0.024 });
    var dn = Math.round(W.clamp(num(s.dust, 0), 0, 16)); if (dn) dustAt(f, v.x, v.y, dn, Uv);
    if (s.ring) { f.fxs.push({ kind: 'ring', x: v.x, y: v.y, h: H, t0: f.clock }); f.fxs.push({ kind: 'ring', x: v.x, y: v.y, h: H, t0: f.clock + 0.06 }); }
    v.kbAt = f.clock; v.kbAmp = U * (crit ? 0.13 : 0.075) * (0.7 + 0.6 * power);
    var stop = W.clamp(num(s.stop, 0.04), 0, 0.4); if (crit) stop = Math.max(stop, 0.085);
    if (stop > 0) hitStop(f, stop);
    var sh = num(s.shake, 0.025); if (sh > 0) shake(f, W.clamp(sh * U * (crit ? 1.3 : 1), 1, 14));
    var p = s.punch; if (st.main && u && p && p.length === 4) setCam(f, u, v, p[0], p[1], p[2], p[3]);
    if (typeof s.sfx === 'string' && s.sfx) moveSfx(f, s.sfx);
  }
  function dustAt(f, x, y, n, U) {
    spray(f, x, y - 2, n, { a0: -Math.PI, a1: 0, v0: U * 0.25, v1: U * 0.8, g: U * 0.5, life: 0.6, color: 'rgba(204,209,216,0.4)', size: Math.min(11, U * 0.055), kind: 'dust', spread: U * 0.3 });
  }
  /* The camera leans in on a move's blow: about the middle of the attacker's and the target's chests. */
  function setCam(f, a, b, amt, i, hold, o) {
    if (!fin(amt) || amt <= 0) return;
    if (f.cam && f.clock - f.cam.t0 < f.cam.i + f.cam.hold + f.cam.o) return;
    f.cam = { t0: f.clock, amt: Math.min(0.3, amt), i: Math.max(0.01, num(i, 0.06)), hold: Math.max(0, num(hold, 0.1)), o: Math.max(0.01, num(o, 0.25)), a: a ? a.uid : 0, b: b ? b.uid : (a && a.moveTg) || 0, at: a ? a.moveAt : 0 };
  }
  function camera(f, w, hh, amp) {
    var c = f.cam, ct = f.clock - c.t0, env = 0;
    if (ct >= c.i + c.hold + c.o) { if (amp <= 0) { f.cam = null; return null; } }      /* stays until the shake is over, so nothing jumps */
    else if (ct >= 0) env = ct < c.i ? ease(ct / c.i) : ct < c.i + c.hold ? 1 : 1 - ease((ct - c.i - c.hold) / c.o);
    var a = f.units[c.a], b = f.units[c.b], n = 0, cx = 0, cy = 0;
    if (a) { cx += a.x; cy += a.y - f.unitH * a.scale * a.hs * 0.55; n++; }
    if (b) { cx += b.x; cy += b.y - f.unitH * b.scale * b.hs * 0.55; n++; }
    cx = n ? cx / n : w / 2; cy = n ? cy / n : hh / 2;
    cx = W.clamp(cx, w * 0.3, w * 0.7); cy = W.clamp(cy, hh * 0.3, hh * 0.7);
    var m = Math.max(1, Math.min(cx, w - cx, cy, hh - cy));
    return { cx: cx, cy: cy, z: (1 + c.amt * env) * (1 + 1.2 * amp / m) };
  }
  function moveSfx(f, name, opts) {
    var o = opts && typeof opts === 'object' ? opts : {};
    try {
      var alt = SFX_ALT[name];
      if (alt && W.Sfx && typeof W.Sfx.names === 'function' && W.Sfx.names().indexOf(name) < 0) { o = { volume: o.volume, pitch: (alt[1].pitch || 1) * num(o.pitch, 1) }; name = alt[0]; }
    } catch (e) {}
    sfx(f, name, o);
  }
  /* Golden or green motes from the banner or the fallen foe to each ally, landing all together when the effect lands. 5 per ally. */
  function spawnMotes(f, u, tg, mo, uid, landAt) {
    var Hj = f.unitH * u.scale * u.hs, x0, y0;
    if (mo.from === 'target' && tg && f.units[tg.uid]) { var Ht = f.unitH * tg.scale * tg.hs, aw = tg.side === 'hero' ? -1 : 1; x0 = tg.x - aw * Ht * 0.05; y0 = tg.y - Ht * 0.56; }
    else { var pt = pair(mo.pt) ? mo.pt : [0, -0.6]; x0 = u.x + (u.side === 'hero' ? 1 : -1) * pt[0] * Hj; y0 = u.y + pt[1] * Hj; }
    var col = typeof mo.color === 'string' ? mo.color : '#f4d684', fl = Math.max(0.05, landAt - f.clock);
    for (var i = 0; i < 5; i++) {
      var lag = Math.min(i * 0.03, fl * 0.5);
      f.parts.push({ kind: 'seek', x0: x0 + (i - 2) * Hj * 0.03, y0: y0 + ((i * 3) % 5 - 2) * Hj * 0.02, uid: uid, t0: f.clock + lag, life: fl - lag, color: col, size: f.unitH * u.scale * 0.025, bend: (i - 2) * 0.08, x1: null, y1: null, lift: 0, goneAt: -1 });
    }
    if (f.parts.length > 260) f.parts.splice(0, f.parts.length - 260);
  }
  function drawSeek(ctx, f, p) {
    var t = f.clock - p.t0; if (t < 0) return true;
    var k = t / p.life, v = f.units[p.uid], a = 1;
    if (k >= 1) return false;
    if (v && !v.gone) { var Ht = f.unitH * v.scale * v.hs; p.x1 = v.x; p.y1 = v.y - Ht * 0.55; p.lift = Ht * 0.5; p.lw = Ht; }
    else { if (p.x1 === null) return false; if (p.goneAt < 0) p.goneAt = f.clock; a = 1 - (f.clock - p.goneAt) / 0.2; if (a <= 0) return false; }
    var e = k * k * (3 - 2 * k), cx = (p.x0 + p.x1) / 2 + p.bend * (p.lw || 0), cy = (p.y0 + p.y1) / 2 - p.lift, q = 1 - e;
    var x = q * q * p.x0 + 2 * q * e * cx + e * e * p.x1, y = q * q * p.y0 + 2 * q * e * cy + e * e * p.y1;
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = p.color;
    ctx.globalAlpha = a * Math.min(1, k / 0.12) * 0.35; ctx.beginPath(); ctx.arc(x, y, p.size * 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = a * Math.min(1, k / 0.12); ctx.beginPath(); ctx.arc(x, y, p.size, 0, Math.PI * 2); ctx.fill();
    return true;
  }
  /* The spirit wolf of a judgment that kills: it leaps from the fallen foe's place and its jaws reach the next foe as that blow lands.
     A pale-blue streak takes its place when its picture is not there. */
  function startWolf(f, u, mv, uid, land) {
    var pic = null;
    try { if (W.Units && typeof W.Units.fxPic === 'function') pic = W.Units.fxPic(u.id, 'wolfLeap'); } catch (e) { pic = null; }
    if (pic && !(pic.img && fin(pic.w) && pic.w > 0 && fin(pic.h) && pic.h > 0 && fin(pic.ax) && fin(pic.ay))) pic = null;
    var Hj = f.unitH * u.scale * u.hs, t0 = Math.max(f.clock, land - 0.32), x0 = u.x, y0 = u.y - Hj * 0.5, tv = f.units[uid];
    if (mv) { x0 = mv.x; y0 = mv.y - f.unitH * mv.scale * mv.hs * 0.5; }
    var x1 = tv ? tv.x : x0, y1 = tv ? tv.y - f.unitH * tv.scale * tv.hs * 0.56 : y0;
    f.fxs.push({ kind: pic ? 'wolf' : 'streak', pic: pic, t0: t0, fl: Math.max(0.05, land - t0), x0: x0, y0: y0, x1: x1, y1: y1, uid: uid, H: Hj, facing: u.side === 'hero' ? 1 : -1 });
  }
  function wolfSparks(f, uid) {
    var v = f.units[uid]; if (!v) return;
    var U = f.unitH * v.scale, H = U * v.hs;
    spray(f, v.x, v.y - H * 0.56, 6, { a0: 0, a1: Math.PI * 2, v0: U * 0.6, v1: U * 1.8, g: -U * 0.3, life: 0.4, color: '#bfe2ff', size: U * 0.022 });
  }
  function wolfAt(s, e) { return { x: s.x0 + (s.x1 - s.x0) * e, y: s.y0 + (s.y1 - s.y0) * e - Math.sin(Math.PI * e) * s.H * 0.22 }; }
  function drawWolf(ctx, f, s, t) {
    if (t > s.fl + 0.2) return false;
    var v = f.units[s.uid];
    if (v && !v.gone) { var Ht = f.unitH * v.scale * v.hs; s.x1 = v.x - (v.side === 'hero' ? -1 : 1) * Ht * 0.05; s.y1 = v.y - Ht * 0.56; }
    var p = Math.min(1, t / s.fl), dx = s.x1 - s.x0, dir = Math.abs(dx) > 1 ? (dx > 0 ? 1 : -1) : s.facing, pt = wolfAt(s, p);
    var fade = t <= s.fl ? Math.min(1, t / 0.06) : Math.max(0, 1 - (t - s.fl) / 0.2), drift = t > s.fl ? dir * s.H * 0.12 * (t - s.fl) / 0.2 : 0;
    ctx.save();
    try {
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = fade;
      if (s.kind === 'wolf') {
        var tx = Math.abs(dx) > 1 ? Math.abs(dx) : 1, ty = (s.y1 - s.y0) - Math.cos(Math.PI * p) * Math.PI * s.H * 0.22, ang = W.clamp(Math.atan2(ty, tx) * 0.6, -0.5, 0.5);
        var pic = s.pic, k = s.H / (pic.w * 0.56), st = Math.sin(Math.PI * p);   /* nose to tail base is a little over half the picture's width */
        ctx.translate(pt.x + drift, pt.y); ctx.scale(dir, 1); ctx.rotate(ang); ctx.scale(k * (1 + 0.12 * st), k * (1 - 0.05 * st));
        ctx.drawImage(pic.img, -pic.ax, -pic.ay, pic.w, pic.h);
      } else {
        ctx.strokeStyle = 'rgba(170,215,255,0.9)'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        var e0 = Math.max(0, p - 0.35), q0 = wolfAt(s, e0);
        ctx.lineWidth = Math.max(1.5, s.H * 0.035); ctx.beginPath(); ctx.moveTo(q0.x + drift, q0.y);
        for (var j = 1; j <= 6; j++) { var qj = wolfAt(s, e0 + (p - e0) * j / 6); ctx.lineTo(qj.x + drift, qj.y); }
        ctx.stroke();
        ctx.fillStyle = 'rgba(205,235,255,0.95)'; ctx.beginPath(); ctx.arc(pt.x + drift, pt.y, Math.max(2, s.H * 0.045), 0, Math.PI * 2); ctx.fill();
      }
    } finally { ctx.restore(); }
    return true;
  }
  /* The tall slash of a heavy blow and the shock ring at the struck foe's feet. Both grow with the struck fighter's height. */
  function crescent(ctx, R, a0, a1, th) {
    ctx.beginPath(); ctx.arc(-R * 0.75, 0, R, a0, a1); ctx.arc(-R * (0.75 + 0.35 * th), 0, R * (1 + 0.12 * th), a1 * 0.86, a0 * 0.86, true); ctx.closePath(); ctx.fill();
  }
  function drawMoveFx(ctx, f, s) {
    var t = f.clock - s.t0; if (t < 0) return true;
    if (s.kind === 'wolf' || s.kind === 'streak') return drawWolf(ctx, f, s, t);
    var p = t / (s.kind === 'tall' ? 0.26 : 0.40); if (p > 1) return false;
    ctx.save();
    try {
      ctx.globalCompositeOperation = 'lighter';
      if (s.kind === 'ring') {
        var rx = s.h * (0.15 + 1.05 * (1 - (1 - p) * (1 - p)));
        ctx.globalAlpha = 1 - p; ctx.strokeStyle = '#f6dfa0'; ctx.lineWidth = Math.max(1, 0.05 * s.h * (1 - p));
        ellipse(ctx, s.x, s.y, rx, rx * 0.28); ctx.stroke();
      } else {
        var fade = 1 - p, R = s.h / 1.9, cr = s.h * 0.32 * (0.6 + 0.4 * p), sw = Math.min(1, p / 0.35), a0 = -1.25, a1 = a0 + 2.5 * sw;
        ctx.translate(s.x, s.y);
        var g = ctx.createRadialGradient(0, 0, 0, 0, 0, cr);
        g.addColorStop(0, 'rgba(255,255,255,' + (0.8 * fade * fade) + ')'); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, cr, 0, Math.PI * 2); ctx.fill();
        if (s.away < 0) ctx.scale(-1, 1);
        ctx.rotate(0.12);
        ctx.globalAlpha = 0.5 * Math.min(1, fade * 1.7); ctx.fillStyle = s.accent; crescent(ctx, R * 1.06, a0, a1, 1.7);
        ctx.globalAlpha = Math.min(1, fade * 1.7); ctx.fillStyle = s.color; crescent(ctx, R, a0, a1, 1);
      }
    } finally { ctx.restore(); }
    return true;
  }
  /* Which move a hero with moves is in, and how far into it, for the drawing and the cues. Null: draw as before (pose and t). */
  function curMove(f, v) {
    if (!v.alive) return { n: 'fall', t: f.clock - v.deadAt, at: v.deadAt };
    if (v.move) return { n: v.move, t: f.clock - v.moveAt, at: v.moveAt };
    if (v.pose === 'attack' || v.pose === 'cast') return null;
    if (v.pose === 'hit' && f.clock - v.poseAt <= T().hit.dur) return { n: 'hit', t: f.clock - v.poseAt, at: v.poseAt };
    if (v.pose === 'victory') return { n: 'win', t: f.clock - v.poseAt, at: v.poseAt };
    if (v.enterMv >= 0 && f.clock - v.enterMv < 0.75) return { n: 'enter', t: f.clock - v.enterMv, at: v.enterMv };
    return { n: 'idle', t: 0, at: -1 };
  }
  /* Once a frame for each hero with moves: what to draw, and the move's cues that are due (sounds, dust, shake, freeze, camera, flash).
     A cue fires once, when the move's clock passes it; a new move starts the list again. The clock stands still while paused. */
  function scanMove(f, v) {
    var cm = viewHasMoves(v) ? curMove(f, v) : null;
    v.cm = cm;
    if (!cm) { v.cueKey = ''; return false; }
    var key = cm.n + '@' + cm.at;
    if (key !== v.cueKey) {
      v.cueKey = key; v.cueT = -1; v.spec = null;
      if (cm.n !== 'idle') { try { v.spec = W.Units.move(v.id, cm.n); } catch (e) { v.spec = null; } }
    }
    var cues = v.spec && v.spec.cues;
    if (cues && cues.length) for (var i = 0; i < cues.length; i++) {
      var c = cues[i];
      if (c && fin(c[0]) && c[0] > v.cueT && c[0] <= cm.t) { try { fireCue(f, v, c); } catch (e) { mvWarn('cue:' + c[1], 'a cue failed: ' + e); } }
    }
    v.cueT = cm.t;
    return true;
  }
  function fireCue(f, v, c) {
    var k = c[1], U = f.unitH * v.scale;
    if (k === 'sfx') { if (typeof c[2] === 'string') moveSfx(f, c[2], c[3]); }
    else if (k === 'dust') { var n = Math.round(W.clamp(num(c[2], 0), 0, 12)); if (n) dustAt(f, c[3] === 'behind' ? v.x - (v.side === 'hero' ? 1 : -1) * U * v.hs * 0.35 : v.x, v.y, n, U); }
    else if (k === 'shake') { if (fin(c[2]) && c[2] > 0) shake(f, W.clamp(c[2] * f.unitH, 1, 14)); }
    else if (k === 'stop') { if (fin(c[2]) && c[2] > 0) hitStop(f, Math.min(0.4, c[2])); }
    else if (k === 'punch') setCam(f, v, null, c[2], c[3], c[4], c[5]);
    else if (k === 'flash') { if (fin(c[2])) v.flash = Math.max(v.flash, W.clamp(c[2], 0, 1)); }
  }
  /* The same options drawUnit gives the figure, without its side effects, for the back layer of a move. */
  function unitOpts(f, v, time) {
    var H = f.unitH * v.scale, pose = v.pose, t = f.clock - v.poseAt, alpha = v.alpha, tm = T(), x = v.x, facing = v.side === 'hero' ? 1 : -1;
    if (!v.alive) { pose = 'dead'; t = f.clock - v.deadAt; var dd = tm.dead.dur; if (t > dd + 0.45) alpha *= Math.max(0, 1 - (t - dd - 0.45) / 0.5); }
    else if (pose === 'hit' && t > tm.hit.dur) { pose = 'idle'; t = 0; }
    if (v.enterAt >= 0) { var et = (f.clock - v.enterAt) / 0.6; if (et < 1) { x += (1 - ease(et)) * f.w * 0.35 * (v.side === 'hero' ? -1 : 1); alpha *= Math.min(1, et * 2.5); } }
    if (v.kbAt != null && v.alive && !v.mv) { var kt = (f.clock - v.kbAt) / 0.32; if (kt >= 0 && kt < 1) x += (v.side === 'hero' ? -1 : 1) * v.kbAmp * (1 - kt) * (1 - kt); }
    return { x: x, y: v.y, h: H * v.hs / v.info.heightScale, facing: facing, pose: pose, t: t, time: time + v.uid * 0.37, alpha: alpha, flash: v.flash, tint: v.enraged ? '#ff5a3c' : null };
  }
  /* The free part of the screen a move keeps inside (a raised banner, the spirit wolf): from the camera cut-out's
     edge to the other, and from where the top bar and the row of faces end. */
  function moveBox(f) { var s = f.inset || 0; return [s, f.topClear || 0, f.w - s]; }
  function drawBackOf(ctx, f, v, time) {
    if (!W.Units || typeof W.Units.drawBack !== 'function') return;
    var o = unitOpts(f, v, time); if (o.alpha <= 0.01) return;
    o.move = v.cm.n; o.mt = v.cm.t; o.box = moveBox(f);
    ctx.save();
    try { W.Units.drawBack(ctx, v.id, o); } catch (e) { mvWarn('back:' + v.id, 'the back layer failed: ' + e); }
    finally { ctx.restore(); }
  }

  async function playEvents(f, evs) {
    for (var i = 0; i < evs.length; i++) {
      var e = evs[i];
      if (e.t === 'turn') { f.active = e.uid; continue; }
      if (e.t === 'skill') {
        var rest = [], j = i + 1;
        while (j < evs.length && evs[j].t !== 'wave' && evs[j].t !== 'end') rest.push(evs[j++]);
        await playSkill(f, e, rest); i = j - 1; continue;
      }
      if (e.t === 'wave') { await playWave(f, e); continue; }
      if (e.t === 'end') { await playEnd(f, e); continue; }
      apply(f, e, null);
      await wait(f, e.t === 'dmg' ? 0.3 : e.t === 'heal' ? 0.22 : e.t === 'death' ? 0.4 : e.t === 'skip' ? 0.55 : e.t === 'enrage' ? 0.5 : 0.02);
    }
  }
  /* For play-testers: end the fight as a 3-star win, with the normal rewards. */
  function testWin(f) {
    if (f.ended || f.dead) return;
    f.ended = true; f.paused = false; f.active = 0; f.pick = null;
    UI.music('none'); UI.sfx('victory');
    var result = { win: true, stars: 3, turns: 0 }, out = S.applyResult(f.stage, result, f.team);
    f.root.classList.add('ended');
    UI.results({ stage: f.stage, result: result, out: out, team: f.team, host: f.root, auto: f.auto, replay: function () { B.start(f.stage, f.team); } });
  }
  async function playEnd(f, e) {
    if (f.ended) return;
    f.active = 0; f.pick = null; setInfo(f, e.win ? 'Victory' : 'Defeat', '', null);
    UI.music('none');
    if (e.win) { views(f).forEach(function (v) { if (v.side === 'hero' && v.alive) setPose(f, v, 'victory'); }); UI.sfx('victory'); }
    else UI.sfx('defeat');
    await wait(f, 1.4 * f.speed);
    if (f.ended || f.dead) return;
    f.ended = true;
    var result = f.b.result(), out = S.applyResult(f.stage, result, f.team);
    f.root.classList.add('ended');
    UI.results({ stage: f.stage, result: result, out: out, team: f.team, host: f.root, auto: f.auto, replay: function () { B.start(f.stage, f.team); } });
    if (out.levelUps.length) UI.sfx('level_up'); else if (out.item) UI.sfx('chest');
  }
  async function run(f) {
    await wait(f, 0.25);
    await playEvents(f, f.b.begin());
    while (!f.dead && !f.ended) {
      var a = f.b.advance();
      await playEvents(f, a.events);
      sync(f); renderTurns(f);
      if (!a.actor || f.ended) break;
      f.active = a.actor.uid;
      var c;
      if (a.actor.side === 'enemy' || f.auto) { c = f.b.auto(a.actor); await wait(f, a.actor.side === 'enemy' ? 0.18 : 0.1); }
      else c = await choice(f, a.actor);
      if (f.dead) return;
      var evs = f.b.act(c.skill, c.target);
      await playEvents(f, evs);
      sync(f);
    }
  }

  /* ---------- the player's turn ---------- */
  function choice(f, actor) {
    return new Promise(function (res) {
      f.pick = { actor: actor, res: res, targets: [] };
      f.sel = -1; select(f, 0, true);
      sfx(f, 'turn');
    });
  }
  function choose(f, skill, target) {
    var p = f.pick; if (!p) return;
    f.pick = null; renderBar(f); p.res({ skill: skill, target: target });
  }
  function select(f, i, quiet) {
    var p = f.pick; if (!p) return;
    var u = p.actor, sk = u.skills[i]; if (!sk) return;
    if (u.cds[i] > 0) { UI.sfx('ui_error'); UI.toast(sk.name + ' is ready in ' + u.cds[i] + (u.cds[i] === 1 ? ' turn.' : ' turns.'), true); return; }
    if (f.sel === i && !quiet) {
      if (sk.target === 'enemy') { var a = f.b.validTargets(u, i); if (a.length) { var best = a[0]; a.forEach(function (id) { if (f.b.unit(id).hp < f.b.unit(best).hp) best = id; }); choose(f, i, best); } }
      else choose(f, i, null);
      return;
    }
    f.sel = i; p.targets = sk.target === 'enemy' ? f.b.validTargets(u, i) : [];
    if (!quiet) UI.sfx('ui_tap');
    renderBar(f);
  }
  function unitAt(f, ev) {
    var r = f.canvas.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top, best = null, bd = 1e9;
    views(f).forEach(function (v) {
      if (!v.alive) return;
      var H = f.unitH * v.scale * v.hs, dx = Math.abs(x - v.x) / (H * 0.36 + 14), dy = Math.abs(y - (v.y - H * 0.5)) / (H * 0.6 + 12), d = Math.max(dx, dy);
      if (d < 1 && d < bd) { bd = d; best = v; }
    });
    return best;
  }
  /* With a mouse, the fighter under the pointer shows its numbers. */
  function onHover(ev) { var f = cur; if (!f || f.ended || ev.pointerType !== 'mouse') return; var v = unitAt(f, ev); f.hover = v ? v.uid : 0; }
  function onTap(ev) {
    var f = cur; if (!f || f.ended) return;
    var best = unitAt(f, ev);
    if (!best) return;
    if (f.pick && f.pick.targets.indexOf(best.uid) >= 0) { choose(f, f.sel, best.uid); return; }
    var fx = best.fx.map(function (x) { return D.fx[x.id].name + ' (' + x.turns + ')'; }).join(', ');
    UI.toast(best.name + ' · Level ' + best.level + ' · ' + W.fmt(best.hp) + ' / ' + W.fmt(best.max) + (fx ? ' · ' + fx : ''));
    if (f.pick && f.pick.targets.length && best.side === 'enemy') UI.toast('A taunting enemy must be attacked first.', true);
  }

  /* ---------- the buttons around the fight ---------- */
  function setInfo(f, title, sub, sk) { f.info = { title: title, sub: sub, sk: sk }; if (!f.pick) renderBar(f); }
  function skillButton(f, u, i, live) {
    var sk = u.skills[i], cd = u.cds[i];
    var b = h('button.skill' + (live && f.sel === i ? '.on' : '') + (cd > 0 ? '.cd' : '') + (live ? '' : '.idle'), { type: 'button', onclick: live ? function () { select(f, i); } : null }, UI.icon(sk.icon, 46));
    if (cd > 0) b.appendChild(h('span.cdn', { text: String(cd) }));
    if (live) b.appendChild(h('span.key', { text: String(i + 1) }));
    return b;
  }
  function renderBar(f) {
    var bar = f.barEl; bar.textContent = '';
    var p = f.pick;
    if (p) {
      var u = p.actor, sk = u.skills[f.sel];
      var skills = h('div.skills'); for (var i = 0; i < u.skills.length; i++) skills.appendChild(skillButton(f, u, i, true));
      bar.appendChild(h('div.bt-who', null, UI.face(u.id, 40), h('div.grow', null, h('div.nm', { text: u.name + "'s turn" }),
        h('div.tiny.gold', { text: sk.target === 'enemy' ? 'Tap an enemy to use ' + sk.name + '.' : 'Tap ' + sk.name + ' again to use it.' }))));
      bar.appendChild(skills);
      bar.appendChild(h('div.bt-desc', null, h('b', { text: sk.name }), h('span.tiny.dim', { text: sk.cd ? '  ·  ready every ' + sk.cd + ' turns' : '  ·  basic attack' }), h('div.small.dim', { text: sk.desc })));
    } else {
      var inf = f.info || { title: '', sub: '' };
      bar.appendChild(h('div.bt-who', null, h('div.grow', null, h('div.nm', { text: inf.title }), h('div.tiny.gold', { text: inf.sub || (f.auto ? 'Auto is on. Tap Auto to choose skills yourself.' : '') }))));
      var last = f.lastHero || f.b.heroes[0], sk2 = h('div.skills');
      for (var k = 0; k < last.skills.length; k++) sk2.appendChild(skillButton(f, last, k, false));
      bar.appendChild(sk2);
      bar.appendChild(h('div.bt-desc', null, h('div.small.dim', { text: inf.sk && inf.sk.desc ? inf.sk.desc : ' ' })));
    }
    if (p) f.lastHero = p.actor;
  }
  function upcoming(f, n) {
    var b = f.b, sim = b.heroes.concat(b.enemies).filter(function (u) { return u.alive; }).map(function (u) { return { u: u, tm: u.tm, spd: b.effSpd(u) }; }), out = [];
    for (var k = 0; k < n && sim.length; k++) {
      var best = null, bt = Infinity;
      sim.forEach(function (s) { var t = (1 - s.tm) / s.spd; if (t < bt) { bt = t; best = s; } });
      sim.forEach(function (s) { s.tm += s.spd * bt; });
      best.tm -= 1; out.push(best.u);
    }
    return out;
  }
  function renderTurns(f) {
    var el = f.turnsEl; el.textContent = '';
    var now = f.b.cur, list = (now ? [now] : []).concat(upcoming(f, now ? 5 : 6));
    list.forEach(function (u, i) { el.appendChild(h('div.bt-turn.' + u.side + (i === 0 && now ? '.now' : ''), null, UI.face(u.id, 34))); });
  }
  function renderTop(f) {
    var top = f.topEl; top.textContent = '';
    top.appendChild(h('button.btn.dark.iconbtn', { type: 'button', onclick: function () { pause(f); } }, UI.icon('pause', 18)));
    top.appendChild(h('button.btn.dark.iconbtn.bt-guide', { type: 'button', title: 'Buffs and debuffs', onclick: function () { guide(f); } }, UI.icon('scroll', 18)));
    f.waveEl = h('div.bt-wave', { text: 'Wave 1 / ' + f.b.waveCount });
    top.appendChild(h('div.grow.bt-title', null, f.waveEl, h('div.tiny.dim', { text: f.stage.name + (f.stage.hard ? ' · Hard' : '') })));
    f.speedEl = h('button.btn.dark.sm.bt-speed', { type: 'button', onclick: function () {
      f.speed = f.speed >= 3 ? 1 : f.speed + 1; S.d.settings.speed = f.speed; S.save(); UI.sfx('ui_tap'); f.speedEl.lastChild.textContent = f.speed + '×'; } }, UI.icon('speed', 18), h('span', { text: f.speed + '×' }));
    top.appendChild(f.speedEl);
    f.autoEl = h('button.btn.sm.bt-auto' + (f.auto ? '.gold' : '.dark') + (S.autoOpen() ? '' : '.off'), { type: 'button', onclick: function () { setAuto(f, !f.auto); } }, UI.icon(S.autoOpen() ? 'auto' : 'lock', 18), h('span', { text: 'Auto' }));
    top.appendChild(f.autoEl);
  }
  function setAuto(f, on) {
    if (on && !S.autoOpen()) {
      UI.sfx('ui_error'); UI.toast('Auto opens when you beat stage 1-' + D.learn.hand + '. Until then you choose: tap a skill to read what it does, then tap an enemy.', true);
      return;
    }
    f.auto = on; S.d.settings.auto = on; S.save(); UI.sfx('ui_tap');
    f.autoEl.className = 'btn sm bt-auto ' + (on ? 'gold' : 'dark');
    if (on && f.pick) { var c = f.b.auto(f.pick.actor); choose(f, c.skill, c.target); } else renderBar(f);
  }
  /* The buff and debuff guide: what is on each fighter now, then what every buff and debuff does. The fight waits while it is open. */
  function guide(f) {
    if (f.ended) return;
    f.paused = true; UI.sfx('ui_open');
    var body = h('div.fxguide'), now = views(f).filter(function (v) { return v.alive && !v.gone && v.fx.length; });
    function row(id, turns) {
      var d = D.fx[id]; if (!d) return h('span');
      return h('div.fxg-row.' + (d.good ? 'good' : 'bad'), null, h('span.fxg-ic', null, UI.icon(d.icon, 24)),
        h('div.grow', null, h('b', { text: d.name + (turns > 0 && turns < 99 ? '  ·  ' + turns + (turns === 1 ? ' turn left' : ' turns left') : '') }), h('div.small.dim', { text: d.desc })));
    }
    body.appendChild(h('div.fxg-h', { text: 'On the field now' }));
    if (!now.length) body.appendChild(h('p.small.dim', { text: 'Nobody has a buff or a debuff right now.' }));
    now.forEach(function (v) {
      body.appendChild(h('div.fxg-who', null, UI.face(v.id, 30), h('b', { text: v.name }),
        h('span.tiny.dim', { text: (v.side === 'hero' ? 'Yours' : 'Enemy') + '  ·  ' + W.fmt(Math.max(0, Math.ceil(v.hp))) + ' / ' + W.fmt(v.max) + (v.shield > 0 ? '  ·  shield ' + W.fmt(Math.ceil(v.shield)) : '') })));
      v.fx.forEach(function (x) { body.appendChild(row(x.id, x.turns)); });
    });
    body.appendChild(h('div.fxg-h', { text: 'Buffs (green, arrow up)' }));
    Object.keys(D.fx).forEach(function (k) { if (D.fx[k].good) body.appendChild(row(k)); });
    body.appendChild(h('div.fxg-h', { text: 'Debuffs (red, arrow down)' }));
    Object.keys(D.fx).forEach(function (k) { if (!D.fx[k].good) body.appendChild(row(k)); });
    var m = UI.modal({ title: 'Buffs and debuffs', wide: true, onclose: function () { f.paused = false; }, body: body, actions: [UI.btn('Back to the fight', 'gold', function () { m.close(); })] });
  }
  function pause(f) {
    if (f.ended) return;
    f.paused = true; UI.sfx('ui_open');
    var m = UI.modal({ title: 'Paused', onclose: function () { f.paused = false; }, body: h('div', null, UI.soundPanel(), h('p.small.dim', { style: 'text-align:center;margin:10px 0 0', text: 'Leaving now counts as nothing: no rewards and no penalty.' })), actions: [
      UI.btn('Leave the fight', 'red', function () { m.close(); var s = f.stage; stop(); UI.go('prefight', { ch: s.ch, st: s.st, hard: s.hard }); }),
      UI.btn('Win now (testing)', 'dark', function () { m.close(); testWin(f); }),
      UI.btn('Keep fighting', 'gold', function () { m.close(); })] });
  }

  /* ---------- starting ---------- */
  function mount(page, stage, team) {
    stop(); UI.closeModals(); UI.bgPause(true);
    var f = cur = { stage: stage, team: team, dead: false, ended: false, clock: 0, real: 0, timers: [], seq: 0, speed: W.clamp(S.d.settings.speed || 1, 1, 3), auto: !!S.d.settings.auto && S.autoOpen(), paused: false,
      units: {}, texts: [], shots: [], bursts: [], fxs: [], parts: [], lastSfx: {}, shakeAt: -9, shakeAmp: 6, stopUntil: 0, dimAt: -9, dimDur: 0, active: 0, pick: null, sel: 0, last: 0, w: 0, h: 0, unitH: 100, barU: 100, tall: 1.12, info: null };
    f.canvas = h('canvas.bt-canvas'); f.topEl = h('div.bt-top'); f.turnsEl = h('div.bt-turns'); f.bannerEl = h('div.bt-banner'); f.barEl = h('div.bt-bar');
    f.root = h('div.bt', null, h('div.bt-stage', null, f.canvas, f.topEl, f.turnsEl, f.bannerEl), f.barEl);
    page.appendChild(f.root);
    var specs = team.map(function (id) { var g = S.itemsOf(id); return C.heroSpec(id, S.level(id), D.slotOrder.map(function (s) { return g[s]; }), S.rank(id)); });
    f.b = E.create({ heroes: specs, waves: C.stageWaves(stage), seed: ((Date.now() & 0xfffffff) ^ Math.floor(Math.random() * 1e9)) >>> 0 });
    f.b.heroes.forEach(function (u) { addView(f, u); });
    /* the tallest fighter in this fight who is not a boss, which sets how much room is kept above the fighters */
    try {
      var tall = 0;
      team.concat(stage.waves.reduce(function (a, w) { return a.concat(w.map(function (u) { return u.id; })); }, [])).forEach(function (id) {
        if (D.enemies[id] && D.enemies[id].boss) return;
        tall = Math.max(tall, unitInfo(id).heightScale);
      });
      f.tall = tall || 1.12;
    } catch (e) { f.tall = 1.12; }
    try { if (W.Units && W.Units.warm) W.Units.warm(team.concat(stage.waves.reduce(function (a, w) { return a.concat(w.map(function (u) { return u.id; })); }, [])), 120); } catch (e) {}
    renderTop(f); setInfo(f, stage.name, 'The enemy is coming.', null);
    f.canvas.addEventListener('pointerdown', onTap);
    f.canvas.addEventListener('pointermove', onHover); f.canvas.addEventListener('pointerleave', function () { if (cur) cur.hover = 0; });
    f.onKey = function (ev) {
      if (cur !== f || f.ended || f.paused) return;      /* a pause screen is open: the keys are for its sliders and buttons */
      if (ev.key === '1' || ev.key === '2' || ev.key === '3') { if (f.pick) select(f, +ev.key - 1); }
      else if (ev.key === 'a' || ev.key === 'A') setAuto(f, !f.auto);
      else if (ev.key === ' ') { ev.preventDefault(); f.speedEl.click(); }
    };
    window.addEventListener('keydown', f.onKey);
    UI.music('battle');
    f.raf = requestAnimationFrame(frame);
    run(f).catch(function (e) { console.error('fight stopped', e); UI.toast('The fight hit a problem. Leaving it.', true); stop(); UI.go('camp'); });
  }

  /* ---------- drawing ---------- */
  function frame(ts) {
    var f = cur; if (!f || f.dead) return;
    f.raf = requestAnimationFrame(frame);
    var dt = Math.min(0.05, (ts - (f.last || ts)) / 1000); f.last = ts;
    if (document.hidden) return;
    f.real = ts / 1000;
    var covered = false;   /* the "turn your phone" cover is up: the fight waits, the same as a pause */
    try { covered = !!(W.UI.turnCover && W.UI.turnCover()); } catch (e) {}
    if (covered) dt = 0;
    if (!f.paused && !covered && f.real >= f.stopUntil) { f.clock += dt * f.speed; runTimers(f); }
    draw(f, dt);
  }
  function ease(t) { t = W.clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function ellipse(ctx, x, y, rx, ry) { ctx.beginPath(); ctx.save(); ctx.translate(x, y); ctx.scale(1, ry / rx); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.restore(); }
  function rrect(ctx, x, y, w, hh, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.arcTo(x + w, y, x + w, y + r, r); ctx.lineTo(x + w, y + hh - r); ctx.arcTo(x + w, y + hh, x + w - r, y + hh, r); ctx.lineTo(x + r, y + hh); ctx.arcTo(x, y + hh, x, y + hh - r, r); ctx.lineTo(x, y + r); ctx.arcTo(x, y, x + r, y, r); ctx.closePath(); }
  function plainUnit(ctx, v, H, facing, pose, t, alpha) {
    var col = v.info.accent || '#8892a0';
    ctx.save(); ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(0,0,0,0.38)'; ellipse(ctx, v.x, v.y, H * 0.24, H * 0.055); ctx.fill();
    ctx.translate(v.x, v.y);
    var ang = pose === 'attack' ? Math.sin(Math.min(1, t / 0.4) * Math.PI) * 0.3 * facing : pose === 'hit' ? -0.14 * facing : pose === 'dead' ? -Math.min(1, t / 0.5) * 1.45 * facing : pose === 'victory' ? Math.sin(t * 6) * 0.05 : 0;
    ctx.rotate(ang);
    ctx.fillStyle = col; ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.lineWidth = 2;
    rrect(ctx, -H * 0.15, -H * 0.72, H * 0.30, H * 0.72, H * 0.08); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -H * 0.84, H * 0.115, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(-H * 0.15, -H * 0.36, H * 0.30, H * 0.05);
    if (v.flash > 0) { ctx.globalAlpha = alpha * v.flash * 0.7; ctx.fillStyle = '#fff'; rrect(ctx, -H * 0.15, -H * 0.72, H * 0.30, H * 0.72, H * 0.08); ctx.fill(); }
    ctx.restore();
  }
  function drawUnit(ctx, f, v, time) {
    var H = f.unitH * v.scale, pose = v.pose, t = f.clock - v.poseAt, alpha = v.alpha, tm = T(), x = v.x, facing = v.side === 'hero' ? 1 : -1;
    if (!v.alive) { pose = 'dead'; t = f.clock - v.deadAt; var dd = tm.dead.dur; if (t > dd + 0.45) alpha *= Math.max(0, 1 - (t - dd - 0.45) / 0.5); if (alpha <= 0.01) { v.gone = true; return; } }
    else if (pose === 'hit' && t > tm.hit.dur) { setPose(f, v, 'idle'); pose = 'idle'; t = 0; }
    if (v.enterAt >= 0) { var et = (f.clock - v.enterAt) / 0.6; if (et >= 1) v.enterAt = -1; else { x += (1 - ease(et)) * f.w * 0.35 * (v.side === 'hero' ? -1 : 1); alpha *= Math.min(1, et * 2.5); } }
    if (v.kbAt != null && v.alive && !v.mv) { var kt = (f.clock - v.kbAt) / 0.32; if (kt >= 0 && kt < 1) x += (v.side === 'hero' ? -1 : 1) * v.kbAmp * (1 - kt) * (1 - kt); }
    if (f.active === v.uid && v.alive) {
      ctx.save(); ctx.globalAlpha = 0.5 + 0.2 * Math.sin(time * 5); ctx.strokeStyle = v.side === 'hero' ? '#f4d684' : '#ff7a66'; ctx.lineWidth = 2.5;
      ellipse(ctx, x, v.y, H * v.hs * 0.26, H * v.hs * 0.07); ctx.stroke(); ctx.restore();
    }
    var ok = false;
    if (v.info.art) { try { var uo = { x: x, y: v.y, h: H * v.hs / v.info.heightScale, facing: facing, pose: pose, t: t, time: time + v.uid * 0.37, alpha: alpha, flash: v.flash, tint: v.enraged ? '#ff5a3c' : null }; if (v.cm) { uo.move = v.cm.n; uo.mt = v.cm.t; uo.box = moveBox(f); } W.Units.draw(ctx, v.id, uo); ok = true; } catch (e) { v.info.art = false; } }
    if (!ok) { var keep = v.x; v.x = x; plainUnit(ctx, v, H * v.hs, facing, pose, t, alpha); v.x = keep; }
  }
  function drawBars(ctx, f, v, time) {
    if (!v.alive || v.enterAt >= 0) return;
    var H = f.unitH * v.scale * v.hs, bw = Math.max(40, f.barU * (v.boss ? 0.66 : 0.44)), bh = v.boss ? 7 : 5, x = Math.round(W.clamp(v.x - bw / 2, 2, Math.max(2, f.w - bw - 2))), y = Math.round(v.y - H - 13);
    ctx.fillStyle = 'rgba(0,0,0,0.78)'; rrect(ctx, x - 1.5, y - 1.5, bw + 3, bh + 6.5, 3); ctx.fill();
    var fr = W.clamp(v.hp / v.max, 0, 1), sh = W.clamp(v.shown / v.max, 0, 1);
    if (sh > fr) { ctx.fillStyle = '#f2e6c8'; ctx.fillRect(x, y, bw * sh, bh); }
    ctx.fillStyle = v.side === 'hero' ? (fr > 0.35 ? '#6cc04f' : '#e0a030') : '#d8483c'; ctx.fillRect(x, y, bw * fr, bh);
    ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(x, y, bw * fr, 1.5);
    if (v.shield > 0) { ctx.fillStyle = '#bfe1ff'; ctx.fillRect(x, y - 0.5, bw * W.clamp(v.shield / v.max, 0.04, 1), 2.5); }
    ctx.fillStyle = '#e8c15a'; ctx.fillRect(x, y + bh + 1.5, bw * W.clamp(v.tm, 0, 1), 2);
    var top = y - 3, aimed = !!(f.pick && f.pick.targets.indexOf(v.uid) >= 0);
    /* health and shield as numbers: always on heroes and bosses, on any other enemy while it can be chosen as a target or is under the mouse */
    if (v.side === 'hero' || v.boss || aimed || f.hover === v.uid) {
      var fs = Math.round(W.clamp(f.unitH * 0.1, 10, 15)), ht = W.fmt(Math.max(0, Math.ceil(v.hp))) + (v.boss ? ' / ' + W.fmt(v.max) : ''), st = v.shield > 0 ? ' +' + W.fmt(Math.ceil(v.shield)) : '';
      ctx.font = '700 ' + fs + 'px ' + NUMFONT; ctx.textBaseline = 'bottom'; ctx.textAlign = 'left'; ctx.lineJoin = 'round'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.9)';
      var hw = ctx.measureText(ht).width, sw = st ? ctx.measureText(st).width : 0, tx = W.clamp(v.x - (hw + sw) / 2, 2, Math.max(2, f.w - hw - sw - 2));
      ctx.strokeText(ht, tx, top); ctx.fillStyle = '#ffffff'; ctx.fillText(ht, tx, top);
      if (st) { ctx.strokeText(st, tx + hw, top); ctx.fillStyle = '#bfe1ff'; ctx.fillText(st, tx + hw, top); }
      top -= fs + 1;
    }
    /* buffs and debuffs: a plate for each, green with an arrow up for a buff and red with an arrow down for a debuff, with the turns left in the corner */
    if (v.fx.length && W.Icons) {
      var s = Math.round(W.clamp(f.unitH * 0.19, 20, 30)), n = Math.min(5, v.fx.length), more = v.fx.length - n, gap = 3;
      /* a boss's marks that go up beside the row of faces are made smaller when that is what it takes to end before the buttons */
      if (v.boss && f.band && top - s < f.topClear) { var room = f.band.r - f.band.l - (more > 0 ? 20 : 0); if (n * (s + gap) - gap > room) s = Math.max(16, Math.floor((room + gap) / n) - gap); }
      var ox = W.clamp(v.x - (n * (s + gap) - gap) / 2, 2, Math.max(2, f.w - n * (s + gap) - 2)), oy = top - s, tf = '700 ' + Math.round(s * 0.52) + 'px ' + NUMFONT;
      if (v.boss && f.band && oy < f.topClear) ox = W.clamp(ox, f.band.l, Math.max(f.band.l, f.band.r - (n * (s + gap) - gap)));   /* beside the row of faces, never under the buttons */
      for (var i = 0; i < n; i++) {
        var e = v.fx[i], d = D.fx[e.id]; if (!d) continue;
        var age = e.at ? time - e.at : 9, k = age >= 0 && age < 0.35 ? 1 + (1 - age / 0.35) * 0.6 : 1, px = ox + i * (s + gap), q = s * k, qx = px + s / 2 - q / 2, qy = oy + s / 2 - q / 2, col = d.good ? FXC.good : FXC.bad;
        ctx.fillStyle = d.good ? 'rgba(16,48,22,0.94)' : 'rgba(64,14,16,0.94)'; rrect(ctx, qx, qy, q, q, 4); ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = col; ctx.stroke();
        try { W.Icons.draw(ctx, d.icon, qx + 2, qy + 2, q - 4); } catch (err) {}
        /* the arrow says buff or debuff without relying on colour */
        var az = Math.max(6, s * 0.3), ax = qx - 1, ay0 = qy - 1;
        ctx.beginPath();
        if (d.good) { ctx.moveTo(ax, ay0 + az); ctx.lineTo(ax + az / 2, ay0); ctx.lineTo(ax + az, ay0 + az); } else { ctx.moveTo(ax, ay0); ctx.lineTo(ax + az / 2, ay0 + az); ctx.lineTo(ax + az, ay0); }
        ctx.closePath(); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(0,0,0,0.9)'; ctx.stroke(); ctx.fillStyle = col; ctx.fill();
        if (e.turns > 0 && e.turns < 99) {
          ctx.font = tf; ctx.textAlign = 'right'; ctx.textBaseline = 'bottom'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.9)';
          ctx.strokeText(String(e.turns), px + s + 2, oy + s + 3); ctx.fillStyle = '#ffffff'; ctx.fillText(String(e.turns), px + s + 2, oy + s + 3);
        }
      }
      if (more > 0) { ctx.font = tf; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.9)'; ctx.strokeText('+' + more, ox + n * (s + gap), oy + s / 2); ctx.fillStyle = '#ffffff'; ctx.fillText('+' + more, ox + n * (s + gap), oy + s / 2); }
      top = oy - 3;
    }
    if (v.boss) { ctx.font = '700 11px Cinzel, Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.fillStyle = '#f4d684'; var ny = top - 1, nw = ctx.measureText(v.name).width / 2 + 6, nx = f.w > nw * 2 ? W.clamp(v.x, nw, f.w - nw) : f.w / 2; if (f.band && ny - 11 < f.topClear) { var bw2 = f.band.r - f.band.l, tw = (nw - 6) * 2; /* a long name is written smaller, down to 8px, so it stays between the row of faces and the buttons */ if (tw > bw2) { ctx.font = '700 ' + Math.max(8, Math.floor(110 * bw2 / tw) / 10) + 'px Cinzel, Georgia, serif'; nw = ctx.measureText(v.name).width / 2 + 6; } nx = bw2 > nw * 2 ? W.clamp(nx, f.band.l + nw, f.band.r - nw) : (f.band.l + f.band.r) / 2; } ctx.strokeText(v.name, nx, ny); ctx.fillText(v.name, nx, ny); top = ny - 12; }
    if (f.active === v.uid && v.side === 'hero' && f.pick) {
      var ay = top - 5 + Math.sin(time * 5) * 2.5;
      ctx.fillStyle = '#f4d684'; ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(v.x - 8, ay - 11); ctx.lineTo(v.x + 8, ay - 11); ctx.lineTo(v.x, ay); ctx.closePath(); ctx.stroke(); ctx.fill();
    }
    if (aimed) {
      var by = Math.max(top - 5, 13) + Math.sin(time * 6) * 3;   /* never off the top of the screen */
      ctx.fillStyle = '#ff5a48'; ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.lineWidth = 2;
      ctx.beginPath();
      if (f.kk && v.boss && top - 17 < f.topClear && hw) {
        /* a boss's name and status marks reach up to the top bar, where this arrow would sit hidden under the buttons: it points at the health number from the right instead */
        var bx = Math.min(tx + hw + sw + 7, f.w - 17) + Math.abs(Math.sin(time * 6)) * 3, bcy = y - 3 - fs / 2;
        ctx.moveTo(bx + 12, bcy - 9); ctx.lineTo(bx + 12, bcy + 9); ctx.lineTo(bx, bcy);
      } else { ctx.moveTo(v.x - 9, by - 12); ctx.lineTo(v.x + 9, by - 12); ctx.lineTo(v.x, by); }
      ctx.closePath(); ctx.stroke(); ctx.fill();
    }
  }
  function drawShot(ctx, f, s) {
    var p = (f.clock - s.t0) / s.dur; if (p < 0) return true; if (p > 1) return false;
    var x = W.lerp(s.x0, s.x1, p), y = W.lerp(s.y0, s.y1, p) - Math.sin(p * Math.PI) * (s.kind === 'bolt' ? 8 : 22), ang = Math.atan2(s.y1 - s.y0 - Math.cos(p * Math.PI) * 22, s.x1 - s.x0);
    ctx.save(); ctx.translate(x, y);
    if (s.kind === 'bolt') {
      var g = ctx.createRadialGradient(0, 0, 0, 0, 0, 16); g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, s.color || '#9fd8ea'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill();
    } else if (s.kind === 'axe') {
      ctx.rotate(p * 14 * (s.x1 > s.x0 ? 1 : -1)); ctx.strokeStyle = '#5a3d22'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(9, 0); ctx.stroke();
      ctx.fillStyle = '#c9d2da'; ctx.beginPath(); ctx.moveTo(5, -2); ctx.lineTo(12, -9); ctx.lineTo(13, 4); ctx.closePath(); ctx.fill();
    } else {
      ctx.rotate(ang); ctx.strokeStyle = '#d9c9a5'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(8, 0); ctx.stroke();
      ctx.fillStyle = '#e8edf2'; ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(6, -3.5); ctx.lineTo(6, 3.5); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#a33'; ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(-18, -3); ctx.moveTo(-14, 0); ctx.lineTo(-18, 3); ctx.stroke();
    }
    ctx.restore(); return true;
  }
  function drawBurst(ctx, f, b) {
    var p = (f.clock - b.t0) / (b.kind === 'heal' || b.kind === 'up' || b.kind === 'down' ? 0.55 : 0.28); if (p > 1) return false;
    ctx.save(); ctx.globalAlpha = 1 - p; ctx.strokeStyle = b.color; ctx.fillStyle = b.color; ctx.lineCap = 'round';
    if (b.kind === 'heal' || b.kind === 'up' || b.kind === 'down') {
      var dir = b.kind === 'down' ? 1 : -1;
      for (var i = 0; i < 5; i++) {
        var px = b.x + (i - 2) * b.r * 0.42, py = b.y + b.r * 0.6 * -dir + dir * p * b.r * (1.1 + (i % 2) * 0.5);
        ctx.lineWidth = 2.5; ctx.beginPath();
        if (b.kind === 'heal') { ctx.moveTo(px - 4, py); ctx.lineTo(px + 4, py); ctx.moveTo(px, py - 4); ctx.lineTo(px, py + 4); }
        else { ctx.moveTo(px - 4, py - dir * 4); ctx.lineTo(px, py); ctx.lineTo(px + 4, py - dir * 4); }
        ctx.stroke();
      }
    } else {
      var r = b.r * (0.35 + p * (b.kind === 'crit' ? 1.5 : 1.0));
      ctx.lineWidth = b.kind === 'crit' ? 4 : 2.5; ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, Math.PI * 2); ctx.stroke();
      if (b.kind !== 'dot') for (var k = 0; k < 7; k++) { var a = k * 0.9 + b.t0 * 7; ctx.beginPath(); ctx.moveTo(b.x + Math.cos(a) * r * 0.7, b.y + Math.sin(a) * r * 0.7); ctx.lineTo(b.x + Math.cos(a) * r * 1.35, b.y + Math.sin(a) * r * 1.35); ctx.stroke(); }
    }
    ctx.restore(); return true;
  }
  function drawFx(ctx, f, s) {
    if (s.kind === 'tall' || s.kind === 'ring' || s.kind === 'wolf' || s.kind === 'streak') return drawMoveFx(ctx, f, s);   /* a move's own effects */
    var dur = s.kind === 'magic' ? 0.34 : s.kind === 'blunt' ? 0.30 : 0.22, p = (f.clock - s.t0) / dur; if (p > 1) return false; if (p < 0) return true;
    var r = s.r, fade = 1 - p;
    ctx.save(); ctx.translate(s.x, s.y); ctx.globalCompositeOperation = 'lighter';
    /* a white flash at the point of impact */
    var cr = r * (0.5 + 0.5 * p), g = ctx.createRadialGradient(0, 0, 0, 0, 0, cr);
    g.addColorStop(0, 'rgba(255,255,255,' + (0.9 * fade * fade) + ')'); g.addColorStop(0.4, hexA(s.color, 0.45 * fade * fade)); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, cr, 0, Math.PI * 2); ctx.fill();
    if (s.kind === 'blade') {
      /* a crescent cut that sweeps across the target */
      ctx.rotate(s.rot + (s.away > 0 ? 0 : Math.PI));
      var sw = Math.min(1, p / 0.4), a0 = -1.25, a1 = a0 + 2.5 * sw, R = r * 1.05;
      ctx.globalAlpha = Math.min(1, fade * 1.7); ctx.fillStyle = s.color;
      ctx.beginPath(); ctx.arc(-R * 0.75, 0, R, a0, a1); ctx.arc(-R * 1.1, 0, R * 1.12, a1 * 0.86, a0 * 0.86, true); ctx.closePath(); ctx.fill();
    } else if (s.kind === 'blunt') {
      ctx.globalAlpha = fade; ctx.strokeStyle = s.color; ctx.lineWidth = Math.max(1.5, r * 0.1 * fade);
      ctx.scale(1, 0.55); ctx.beginPath(); ctx.arc(0, 0, r * (0.4 + 1.1 * ease(p)), 0, Math.PI * 2); ctx.stroke();
    } else if (s.kind === 'pierce') {
      ctx.rotate(s.rot * 0.4 + (s.away > 0 ? 0 : Math.PI)); ctx.globalAlpha = fade; ctx.strokeStyle = s.color; ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(1.5, r * 0.07); ctx.beginPath(); ctx.moveTo(-r * 0.9 * (1 - p), 0); ctx.lineTo(r * (0.5 + 0.9 * p), 0); ctx.stroke();
      ctx.lineWidth = Math.max(1, r * 0.035);
      for (var k = -1; k <= 1; k += 2) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(r * (0.4 + 0.6 * p), k * r * (0.25 + 0.35 * p)); ctx.stroke(); }
    } else {
      ctx.globalAlpha = fade; ctx.strokeStyle = s.color; ctx.lineWidth = Math.max(1.5, r * 0.06); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, 0, r * (0.3 + 1.0 * ease(p)), 0, Math.PI * 2); ctx.stroke();
      ctx.rotate(s.rot + p * 1.5);
      for (var m = 0; m < 4; m++) { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.moveTo(r * 0.25, 0); ctx.lineTo(r * (0.6 + 0.7 * p), 0); ctx.stroke(); }
    }
    ctx.restore(); return true;
  }
  function drawPart(ctx, f, p) {
    if (p.kind === 'seek') return drawSeek(ctx, f, p);   /* a move's motes */
    var t = f.clock - p.t0; if (t > p.life) return false; if (t < 0) return true;
    var k = t / p.life, x = p.x + p.vx * t, y = p.y + p.vy * t + 0.5 * p.g * t * t;
    ctx.fillStyle = p.color;
    if (p.kind === 'dust') {   /* two soft rings, so it reads as a puff of dust and not a bubble */
      var r = p.size * (1 + 1.3 * k); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = (1 - k) * 0.5;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(x, y, r * 0.55, 0, Math.PI * 2); ctx.fill(); return true;
    }
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - k * k;
    if (p.kind === 'mote') { ctx.beginPath(); ctx.arc(x, y, p.size * (1 - 0.5 * k), 0, Math.PI * 2); ctx.fill(); return true; }
    var vx = p.vx, vy = p.vy + p.g * t, L = Math.sqrt(vx * vx + vy * vy) || 1, len = Math.min(14, L * 0.03) + p.size;
    ctx.strokeStyle = p.color; ctx.lineWidth = p.size; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - vx / L * len, y - vy / L * len); ctx.stroke();
    return true;
  }
  function draw(f, dt) {
    var c = f.canvas, w = c.clientWidth, hh = c.clientHeight, dpr = W.DPR || 1;
    if (!w || !hh) return;
    if (w !== f.w || hh !== f.h) { f.w = w; f.h = hh; c.width = Math.round(w * dpr); c.height = Math.round(hh * dpr); layout(f); }
    var ctx = c.getContext('2d'), time = f.real, list = views(f), anyMv = false;
    list.forEach(function (v) {
      if (v.mv) { var p = (f.clock - v.mv.t0) / v.mv.dur; if (p >= 1) { v.x = v.mv.x1; v.y = v.mv.y1; v.mv = null; } else { var e = ease(p); v.x = W.lerp(v.mv.x0, v.mv.x1, e); v.y = W.lerp(v.mv.y0, v.mv.y1, e); } }
      if (v.flash > 0) v.flash = Math.max(0, v.flash - dt * 5 * f.speed);
      v.shown += (v.hp - v.shown) * Math.min(1, dt * 4 * f.speed);
      if (v.gone) delete f.units[v.uid];
      else if (v.side === 'hero' && movesOf(v.id) && scanMove(f, v)) anyMv = true;   /* heroes with moves: which move, and its cues */
    });
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var sk = time - f.shakeAt, sx = 0, sy = 0;
    var zoom = 1;
    if (sk >= 0 && sk < 0.28) { var amp = (1 - sk / 0.28) * f.shakeAmp; sx = Math.sin(time * 90) * amp; sy = Math.cos(time * 70) * amp * 0.6; zoom = 1 + 2.4 * amp / Math.min(w, hh); }
    /* the picture grows a touch while it shakes, so its edges never show */
    var cam = f.cam ? camera(f, w, hh, sk >= 0 && sk < 0.28 ? (1 - sk / 0.28) * f.shakeAmp : 0) : null;   /* a move's blow leans the camera in */
    if (cam) { ctx.save(); ctx.translate(cam.cx + sx, cam.cy + sy); ctx.scale(cam.z, cam.z); ctx.translate(-cam.cx, -cam.cy); }
    else { ctx.save(); ctx.translate(w / 2 + sx, hh / 2 + sy); ctx.scale(zoom, zoom); ctx.translate(-w / 2, -hh / 2); }
    var drawn = false;
    try { if (W.Scenes) { W.Scenes.draw(ctx, f.stage.scene, w, hh, time); drawn = true; } } catch (e) {}
    if (!drawn) { var g = ctx.createLinearGradient(0, 0, 0, hh); g.addColorStop(0, '#1b2733'); g.addColorStop(0.62, '#33414f'); g.addColorStop(0.63, '#2a2f33'); g.addColorStop(1, '#15181b'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, hh); }
    /* a special skill dims the backdrop so the fighters stand out */
    var dm = f.clock - f.dimAt;
    if (dm >= 0 && dm < f.dimDur) {
      if (f.dimBy === f.dimAt) { ctx.fillStyle = 'rgba(3,5,9,' + (Math.max(0, Math.min(1, dm / (f.dimIn || 0.12), (f.dimDur - dm) / 0.2)) * (f.dimMax || 0.45)) + ')'; ctx.fillRect(-12, -12, w + 24, hh + 24); }   /* a move sets its own dim */
      else { ctx.fillStyle = 'rgba(3,5,9,' + (Math.max(0, Math.min(1, dm / 0.12, (f.dimDur - dm) / 0.2)) * 0.45) + ')'; ctx.fillRect(-12, -12, w + 24, hh + 24); }
    }
    if (anyMv) list.forEach(function (v) { if (v.cm && !v.gone) drawBackOf(ctx, f, v, time); });   /* a move's back layer (banner ring, spirit wolf), behind every fighter */
    list.sort(function (a, b) { return (a.y + a.z * 1000) - (b.y + b.z * 1000); });
    var gl = GLOW[f.stage.scene];
    if (gl) list.forEach(function (v) { if (!v.gone && v.alive) drawGlow(ctx, f, v, gl); });
    list.forEach(function (v) { if (!v.gone) drawUnit(ctx, f, v, time); });
    f.shots = f.shots.filter(function (s) { return drawShot(ctx, f, s); });
    f.bursts = f.bursts.filter(function (b) { return drawBurst(ctx, f, b); });
    f.fxs = f.fxs.filter(function (x) { return drawFx(ctx, f, x); });
    ctx.save(); f.parts = f.parts.filter(function (q) { return drawPart(ctx, f, q); }); ctx.restore();
    try { if (W.Scenes) W.Scenes.drawFront(ctx, f.stage.scene, w, hh, time); } catch (e) {}
    list.forEach(function (v) { if (!v.gone) drawBars(ctx, f, v, time); });
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    f.texts = f.texts.filter(function (t) {
      var p = (f.clock - t.t0) / 1.0; if (p > 1) return false;
      var y = t.y - ease(Math.min(1, p * 1.6)) * 26, sc = p < 0.12 ? 0.7 + p / 0.12 * 0.45 : 1.15 - Math.min(1, (p - 0.12) / 0.2) * 0.15;
      ctx.globalAlpha = p > 0.7 ? 1 - (p - 0.7) / 0.3 : 1;
      ctx.font = '700 ' + Math.round(t.size * sc) + 'px "Alegreya Sans", system-ui, sans-serif';
      var tw = ctx.measureText(t.text).width / 2 + 5, tx = w > tw * 2 ? W.clamp(t.x, tw, w - tw) : w / 2;
      ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(0,0,0,0.9)'; ctx.strokeText(t.text, tx, y);
      ctx.fillStyle = t.color; ctx.fillText(t.text, tx, y);
      return true;
    });
    ctx.globalAlpha = 1; ctx.restore();
  }
})();
