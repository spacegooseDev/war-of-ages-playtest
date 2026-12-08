/* War of Ages web tester: shared pieces of the interface (buttons, cards, pop-ups, the top bar, moving between screens). */
(function () {
  'use strict';
  var W = window.WOA, D = W.D, S = W.State;
  var UI = W.UI = { screens: {}, cur: null };
  function $(id) { return document.getElementById(id); }
  UI.$ = $;

  /* h('div.panel.wood', { onclick: fn, text: '...' }, child, child...) builds an element. */
  function add(el, kid) {
    if (kid == null || kid === false || kid === true) return;
    if (Array.isArray(kid)) { for (var i = 0; i < kid.length; i++) add(el, kid[i]); return; }
    el.appendChild(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  function h(spec, attrs) {
    var parts = spec.split('.'), el = document.createElement(parts[0] || 'div'), i = 1;
    if (parts.length > 1) el.className = parts.slice(1).join(' ');
    if (attrs && typeof attrs === 'object' && !attrs.nodeType && !Array.isArray(attrs)) {
      for (var k in attrs) {
        var v = attrs[k];
        if (v == null || v === false) continue;
        if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
        else if (k === 'style') el.style.cssText = v;
        else if (k === 'text') el.textContent = v;
        else if (k === 'cls') el.className += ' ' + v;
        else el.setAttribute(k, v === true ? '' : v);
      }
      i = 2;
    }
    for (; i < arguments.length; i++) add(el, arguments[i]);
    return el;
  }
  UI.h = h; UI.add = add;

  /* ---------- Sound ---------- */
  UI.sfx = function (name, opts) { try { if (W.Sfx) W.Sfx.play(name, opts); } catch (e) {} };
  UI.music = function (mode) { try { if (W.Sfx) W.Sfx.music(mode); } catch (e) {} };
  UI.applySound = function () {
    try { if (!W.Sfx) return; var s = S.d.settings; W.Sfx.setVolume(s.sfx, s.music); W.Sfx.setMuted(!!s.muted); if (W.Sfx.setRecorded) W.Sfx.setRecorded(s.rec !== false); } catch (e) {}
  };
  /* the sound settings: two sliders and two on-off buttons. The Settings page and both pause screens show the same four. */
  UI.soundPanel = function () {
    var s = S.d.settings, all = h('div.set-row', null, h('span', { text: 'All sound' }));
    function slider(label, key) {
      var input = h('input.range', { type: 'range', min: '0', max: '100', step: '5', value: String(Math.round(s[key] * 100)) });
      var out = h('span.small.dim', { text: Math.round(s[key] * 100) + '%' });
      input.addEventListener('input', function () { s[key] = (+input.value) / 100; out.textContent = input.value + '%'; UI.applySound(); });
      input.addEventListener('change', function () { S.save(); if (key === 'sfx') UI.sfx('coin'); });
      return h('div.set-row', null, h('span', { text: label }), input, out);
    }
    function paint() {
      if (all.childNodes.length > 1) all.removeChild(all.lastChild);
      all.appendChild(UI.btn(s.muted ? 'Off' : 'On', s.muted ? 'dark sm' : 'gold sm', function () { s.muted = !s.muted; S.save(); UI.applySound(); paint(); }, { icon: s.muted ? 'sound_off' : 'sound_on' }));
    }
    paint();
    /* recorded hits, swings and coins, or the made sounds only */
    var rec = h('div.set-row', { title: 'Sword, hit, coin and gear sounds from recordings. Off plays the made sounds only.' }, h('span', { text: 'Recorded sounds' }));
    function paintRec() {
      var on = s.rec !== false;
      if (rec.childNodes.length > 1) rec.removeChild(rec.lastChild);
      rec.appendChild(UI.btn(on ? 'On' : 'Off', on ? 'gold sm' : 'dark sm', function () { s.rec = s.rec === false; S.save(); UI.applySound(); paintRec(); UI.sfx('equip'); }));
    }
    paintRec();
    return h('div.sound-set', null, slider('Sound effects', 'sfx'), slider('Music', 'music'), rec, all);
  };

  /* ---------- Pictures ---------- */
  UI.icon = function (name, size, opts) {
    var img = h('img.ic', { width: size, height: size, alt: '', draggable: 'false' });
    try { if (W.Icons) img.src = W.Icons.url(name, size, opts); } catch (e) {}
    return img;
  };
  UI.unitDef = function (id) { return D.heroes[id] || D.enemies[id] || null; };
  UI.unitColor = function (id) {
    try { if (W.Units && W.Units.has(id)) { var a = W.Units.info(id).accent; if (a) return a; } } catch (e) {}
    var d = D.heroes[id]; if (d) return D.rarity[d.rarity].color;
    return id.indexOf('frost') === 0 || id === 'frost_jarl' ? '#7fb9cf' : (id.indexOf('ash') === 0 || id === 'cinder_witch' || id === 'feast_warden' || id === 'unwritten_king') ? '#d0703a' : '#5fa08d';
  };
  function plainPortrait(ctx, id, w, hh) {
    var col = UI.unitColor(id), g = ctx.createLinearGradient(0, 0, 0, hh), def = UI.unitDef(id);
    g.addColorStop(0, '#2a3340'); g.addColorStop(1, '#0d1117'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, hh);
    ctx.fillStyle = col; ctx.globalAlpha = 0.85;
    ctx.beginPath(); ctx.arc(w / 2, hh * 0.40, w * 0.20, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(w * 0.14, hh); ctx.quadraticCurveTo(w * 0.16, hh * 0.62, w / 2, hh * 0.62); ctx.quadraticCurveTo(w * 0.84, hh * 0.62, w * 0.86, hh); ctx.fill();
    ctx.globalAlpha = 1; ctx.fillStyle = 'rgba(8,10,14,0.75)'; ctx.font = '700 ' + Math.round(w * 0.24) + 'px Cinzel, Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(def ? def.name.replace(/^The /, '').charAt(0) : '?', w / 2, hh * 0.41);
  }
  var pcache = {};
  function portrait(id, w, hh) {
    var painted = W.Pictures ? W.Pictures.url(id, w === hh ? 'face' : 'card') : ''; if (painted) return painted;   /* a painted hero: the picture file itself */
    var key = id + '|' + w + '|' + hh; if (pcache[key]) return pcache[key];
    var dpr = W.DPR || 1, c = document.createElement('canvas'); c.width = Math.round(w * dpr); c.height = Math.round(hh * dpr);
    var ctx = c.getContext('2d'), ok = false; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    try { if (W.Units && W.Units.has(id)) { W.Units.portrait(ctx, id, 0, 0, w, hh); ok = true; } } catch (e) { ok = false; }
    if (!ok) { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); plainPortrait(ctx, id, w, hh); }
    else { try { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.38; ctx.drawImage(c, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; } catch (e) {} }   /* lift the dusk-lit faces so they read at small sizes */
    var u = ''; try { u = c.toDataURL('image/png'); } catch (e) {}
    return (pcache[key] = u);
  }
  UI.portraitUrl = function (id) { return portrait(id, 144, 180); };   /* tall card picture */
  UI.faceUrl = function (id) { return portrait(id, 88, 88); };         /* square face */
  /* A hero's painted card or face has just loaded: put it into any picture of that hero already on the page. */
  UI.pictureReady = function (id, kind) {
    var old = pcache[id + (kind === 'face' ? '|88|88' : '|144|180')], now = W.Pictures ? W.Pictures.url(id, kind) : '', list, i;
    if (!old || !now) return;
    list = document.querySelectorAll('img');
    for (i = 0; i < list.length; i++) if (list[i].getAttribute('src') === old) list[i].src = now;
  };
  UI.face = function (id, size, cls) { return h('img.face' + (cls ? '.' + cls : ''), { src: UI.faceUrl(id), width: size, height: size, alt: '', draggable: 'false' }); };
  UI.avatar = function (size, avatarId, borderId) {
    var p = S.d.profile, el = h('div.avatar', { style: 'width:' + size + 'px;height:' + size + 'px' });
    el.appendChild(h('img.face', { src: UI.faceUrl(avatarId || p.avatar), alt: '' }));
    var u = ''; try { if (W.Borders) u = W.Borders.url(borderId || p.border, Math.max(48, size)); } catch (e) {}
    if (u) el.appendChild(h('img.frame', { src: u, alt: '' })); else el.style.outline = '2px solid #8a5f17';
    return el;
  };

  /* ---------- Small pieces ---------- */
  UI.bar = function (frac, cls) { return h('div.bar' + (cls ? '.' + cls : ''), null, h('i', { style: 'width:' + Math.round(W.clamp(frac, 0, 1) * 100) + '%' })); };
  UI.chip = function (icon, text, onclick) { return h('div.chip', { onclick: onclick }, UI.icon(icon, 22), h('span', { text: text })); };
  UI.stars = function (n, size) { var s = h('span.stars'); for (var i = 0; i < 3; i++) s.appendChild(UI.icon(i < n ? 'star' : 'star_empty', size || 16)); return s; };
  UI.tag = function (text, cls) { return h('span.tag' + (cls ? '.' + cls : ''), { text: text }); };
  UI.rarityTag = function (r) { return UI.tag(D.rarity[r].name, r); };
  UI.roleName = function (role) { return role === 'attack' ? 'Attack' : role === 'defense' ? 'Defense' : 'Support'; };
  /* the class with the weapon inside, such as "Melee · Spear" */
  UI.className = function (id) { return D.classes[D.classOf(id)].name + ' · ' + D.horde.weapons[D.weaponOf(id)].name; };
  UI.classTag = function (id) { return h('span.tag.cls', { text: UI.className(id), title: D.classes[D.classOf(id)].text }); };
  UI.roleIcon = function (role) { return role === 'attack' ? 'atk' : role === 'defense' ? 'def' : 'heal'; };
  UI.statText = function (stat, v) { return (D.statIsPct[stat] ? '+' + v + '%' : '+' + W.fmt(v)) + ' ' + D.statNames[stat]; };
  /* what a set gives, such as "Attack +30%, Critical chance +15%" */
  UI.setBonus = function (setId) { return D.sets[setId].bonuses.map(function (b) { return D.statNames[b.stat] + ' +' + b.val + '%'; }).join(', '); };
  UI.titleBar = function (text, right) { return h('div.title-bar', null, h('h2', { text: text }), right || null); };
  /* A button. opts: { icon, cost: {icon, n}, off: true, why: 'reason shown when tapped while off', sound } */
  UI.btn = function (label, cls, onclick, opts) {
    opts = opts || {};
    var b = h('button.btn' + (cls ? '.' + cls.split(' ').join('.') : ''), { type: 'button' });
    if (opts.icon) b.appendChild(UI.icon(opts.icon, opts.iconSize || 20));
    if (label) b.appendChild(h('span', { text: label }));
    if (opts.cost) b.appendChild(h('span.cost', null, UI.icon(opts.cost.icon, 18), String(W.fmt(opts.cost.n))));
    if (opts.off) b.className += ' off';
    b.addEventListener('click', function (e) {
      e.stopPropagation();
      if (opts.off) { UI.sfx('ui_error'); if (opts.why) UI.toast(opts.why, true); return; }
      UI.sfx(opts.sound || 'ui_tap'); if (onclick) onclick(e);
    });
    return b;
  };

  /* ---------- Cards ---------- */
  /* After a long press the finger lifts, and that must not count as a tap on whatever is under it now. */
  function dropNextTap() {
    function eat(e) { e.stopPropagation(); e.preventDefault(); off(); }
    function menu(e) { e.preventDefault(); }
    function off() { document.removeEventListener('click', eat, true); document.removeEventListener('pointerdown', off, true); document.removeEventListener('contextmenu', menu, true); }
    document.addEventListener('click', eat, true); document.addEventListener('pointerdown', off, true); document.addEventListener('contextmenu', menu, true);
  }
  /* A long press, or a right click, on a card: a second action beside the tap. */
  UI.onHold = function (el, fn) {
    var timer = null, x0 = 0, y0 = 0, last = 0;
    function clear() { if (timer) { clearTimeout(timer); timer = null; } }
    function fire(pressed) { clear(); last = Date.now(); if (pressed) dropNextTap(); UI.sfx('ui_open'); fn(); }
    el.addEventListener('pointerdown', function (e) {
      if (e.button) return;
      x0 = e.clientX; y0 = e.clientY; clear();
      timer = setTimeout(function () { timer = null; fire(true); }, 450);
    });
    el.addEventListener('pointermove', function (e) { if (timer && (Math.abs(e.clientX - x0) > 10 || Math.abs(e.clientY - y0) > 10)) clear(); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (n) { el.addEventListener(n, clear); });
    el.addEventListener('contextmenu', function (e) { e.preventDefault(); if (Date.now() - last < 1000) return; fire(!!timer); });
  };
  UI.heroCard = function (id, o) {
    o = o || {};
    var d = UI.unitDef(id), isHero = !!D.heroes[id], rar = isHero ? d.rarity : (d.boss ? 'epic' : 'common');
    var c = h('div.card.hero-card.' + rar + (o.locked ? '.locked' : '') + (o.sel ? '.sel' : ''), { onclick: o.onclick ? function () { UI.sfx('ui_tap'); o.onclick(id); } : null });
    c.appendChild(h('img.portrait', { src: UI.portraitUrl(id), alt: '', draggable: 'false' }));
    if (o.level) c.appendChild(h('div.lv', { text: 'Lv ' + o.level }));
    if (o.rank) c.appendChild(h('div.rk', { text: 'Rank ' + o.rank }));
    if (isHero) c.appendChild(h('div.role', null, UI.icon(UI.roleIcon(d.role), 18)));
    else if (d.boss) c.appendChild(h('div.role', null, UI.icon(d.kind === 'bigboss' ? 'crown' : 'skull', 18)));
    var foot = h('div.foot', null, h('div.nm', { text: o.name || d.name }));
    if (o.sub) foot.appendChild(h('div.tiny.dim', { text: o.sub }));
    c.appendChild(foot);
    if (o.mark) c.appendChild(h('div.mark', null, UI.icon(o.mark, 34)));
    if (o.onhold) UI.onHold(c, function () { o.onhold(id); });
    return c;
  };
  UI.itemIcon = function (it) {
    if (it.slot !== 'weapon') return D.slots[it.slot].icon;
    return ['weapon_axe', 'weapon_spear', 'weapon_sword', 'weapon_axe', 'weapon_sword', 'weapon_sword'][it.tier - 1] || 'weapon_axe';
  };
  UI.itemCard = function (it, o) {
    o = o || {};
    if (!it) { return h('div.card.item-card.empty', { onclick: o.onclick ? function () { UI.sfx('ui_tap'); o.onclick(); } : null }, UI.icon(D.slots[o.slot].icon, o.size || 40, { dim: 0.6 })); }
    var c = h('div.card.item-card.' + it.rarity + (o.sel ? '.sel' : ''), { onclick: o.onclick ? function () { UI.sfx('ui_tap'); o.onclick(it); } : null });
    c.appendChild(UI.icon(UI.itemIcon(it), o.size || 40));
    c.appendChild(h('div.set', null, UI.icon(D.sets[it.set].icon, 18)));
    c.appendChild(h('div.tier', { text: 'T' + it.tier }));
    if (it.lvl) c.appendChild(h('div.plus', { text: '+' + it.lvl }));
    if (it.on && o.who !== false) c.appendChild(h('div.who', null, h('img', { src: UI.faceUrl(it.on), alt: '' })));
    if (it.fresh && !it.on) c.appendChild(h('div.new', { text: 'NEW' }));
    return c;
  };

  /* ---------- Toasts and pop-ups ---------- */
  UI.toast = function (text, bad) {
    var t = h('div.toast' + (bad ? '.bad' : ''), { text: text }), r = $('toast-root');
    while (r.children.length > 2) r.removeChild(r.firstChild);
    r.appendChild(t); setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 2700);
  };
  /* UI.modal({ title, body, actions: [button...], wide, sticky, cls, onclose }) -> { close, el, body } */
  UI.modal = function (o) {
    var root = $('modal-root'), box = h('div.modal.panel' + (o.wide ? '.wide' : '') + (o.cls ? '.' + o.cls : ''));
    var back = h('div.modal-back', null, box), closed = false;
    function close() { if (closed) return; closed = true; if (back.parentNode) back.parentNode.removeChild(back); if (o.onclose) o.onclose(); }
    back.addEventListener('click', function (e) { if (e.target === back && !o.sticky) { UI.sfx('ui_back'); close(); } });
    if (!o.sticky) box.appendChild(h('button.btn.dark.iconbtn.modal-x', { type: 'button', onclick: function () { UI.sfx('ui_back'); close(); } }, UI.icon('close', 18)));
    if (o.title) box.appendChild(h('h2', { text: o.title }));
    var body = h('div.modal-body'); add(body, o.body); box.appendChild(body);
    if (o.actions && o.actions.length) box.appendChild(h('div.actions', null, o.actions));
    root.appendChild(back);
    return { close: close, el: box, body: body };
  };
  UI.confirm = function (title, text, yes, cb, danger) {
    var m = UI.modal({ title: title, body: h('p.center', { text: text, style: 'text-align:center' }), actions: [
      UI.btn('Cancel', 'dark', function () { m.close(); }, { sound: 'ui_back' }),
      UI.btn(yes, danger ? 'red' : 'gold', function () { m.close(); cb(); }) ] });
    return m;
  };
  UI.closeModals = function () { $('modal-root').textContent = ''; };

  /* ---------- Top bar and bottom bar ---------- */
  function isSet(n) { return n === 'settings' || n === 'testing'; }
  UI.top = function () {
    var t = $('top'); t.textContent = '';
    var d = S.d;
    t.appendChild(h('div.profile-chip', { onclick: function () { UI.sfx('ui_tap'); UI.go('profile'); } },
      UI.avatar(42),
      h('div', { style: 'min-width:0' }, h('div.nm', { text: d.profile.name }),
        h('div.row', { style: 'gap:6px' }, h('span.tiny.gold', { text: 'Lv ' + d.account.lvl }), UI.bar(S.accountProgress(), 'xp')))));
    t.appendChild(h('div.grow'));
    t.appendChild(UI.chip('silver', W.fmt(d.silver), function () { UI.toast('Silver: win fights and sell gear. It trains heroes and upgrades gear.'); }));
    t.appendChild(UI.chip('mat_base', String(d.mats.base), function () { UI.sfx('ui_tap'); UI.go('summon'); }));
    /* The cog opens Settings, and the same cog closes it again, back to where the player was. */
    var inSet = !!UI.cur && isSet(UI.cur.name);
    t.appendChild(h('button.btn.iconbtn' + (inSet ? '.gold' : '.dark'), { type: 'button', title: inSet ? 'Close Settings' : 'Settings', onclick: function () {
      if (!inSet) { UI.sfx('ui_open'); UI.go('settings'); return; }
      var b = UI.setFrom || { name: 'camp', params: {} };
      UI.sfx('ui_back'); UI.go(b.name, b.params);
    } }, UI.icon('cog', 22)));
  };
  var NAV = [['camp', 'home', 'Camp'], ['campaign', 'campaign', 'Campaign'], ['heroes', 'heroes', 'Heroes'], ['gear', 'chest', 'Gear'], ['summon', 'summon', 'Summon']];
  UI.nav = function (on) {
    var n = $('nav'); n.textContent = '';
    NAV.forEach(function (it) {
      var b = h('button.navbtn' + (it[0] === on ? '.on' : ''), { type: 'button', onclick: function () { if (UI.cur && UI.cur.name === it[0]) return; UI.sfx('tab'); UI.go(it[0]); } }, UI.icon(it[1], 28), h('span', { text: it[2] }));
      if (it[0] === 'summon' && UI.canSummon && UI.canSummon()) b.appendChild(h('i.dot'));
      if (it[0] === 'heroes' && S.freshHeroes()) b.appendChild(h('i.dot'));
      if (it[0] === 'gear' && (S.d.held.length || S.d.items.some(function (x) { return x.fresh && !x.on; }))) b.appendChild(h('i.dot'));   /* new gear, or gear held because the bag is full */
      n.appendChild(b);
    });
  };

  /* ---------- Moving between screens ---------- */
  UI.screen = function (name, def) { UI.screens[name] = def; };
  function render(reset) {
    var def = UI.screens[UI.cur.name], sc = $('screen'), y = sc.scrollTop, app = $('app');
    app.classList.toggle('full', !!def.full);
    app.classList.toggle('shaded', def.shade !== false && !def.full);
    sc.textContent = '';
    var page = h('div.page.pg-' + UI.cur.name);
    sc.appendChild(page);
    UI.top(); UI.nav(def.nav || UI.cur.name);
    def.render(page, UI.cur.params);
    sc.scrollTop = reset ? 0 : y;
  }
  UI.go = function (name, params) {
    var def = UI.screens[name]; if (!def) { console.warn('no screen', name); return; }
    if (UI.cur && UI.screens[UI.cur.name].leave) { try { UI.screens[UI.cur.name].leave(); } catch (e) {} }
    /* remember the screen Settings was opened from, so the cog can go back to it */
    if (isSet(name)) { if (UI.cur && !isSet(UI.cur.name)) UI.setFrom = UI.cur; } else UI.setFrom = null;
    UI.prev = UI.cur; UI.cur = { name: name, params: params || {} };
    render(true);
    UI.refreshTurn();   /* the save may have just been loaded, or replaced by a save code */
  };
  UI.refresh = function () { if (UI.cur) render(false); };

  /* ---------- The camp scene behind the menus ---------- */
  var bg = { on: true, last: 0, w: 0, h: 0 };
  UI.bgPause = function (flag) { bg.on = !flag; };
  function bgFrame(ts) {
    requestAnimationFrame(bgFrame);
    if (!bg.on || document.hidden || !W.Scenes) return;
    var shaded = $('app').classList.contains('shaded');
    if (ts - bg.last < (shaded ? 900 : 42)) return;
    bg.last = ts;
    var c = $('bg'), w = c.clientWidth, hh = c.clientHeight, dpr = W.DPR || 1;
    if (!w || !hh) return;
    if (bg.w !== w || bg.h !== hh) { bg.w = w; bg.h = hh; c.width = Math.round(w * dpr); c.height = Math.round(hh * dpr); }
    var ctx = c.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    try { W.Scenes.draw(ctx, 'camp', w, hh, ts / 1000); W.Scenes.drawFront(ctx, 'camp', w, hh, ts / 1000); } catch (e) {}
  }
  UI.startBackground = function () { requestAnimationFrame(bgFrame); };

  /* A canvas that shows one fighter standing, breathing. Returns the element; stops by itself when removed from the page. */
  UI.figure = function (id, w, hh) {
    var dpr = W.DPR || 1, c = h('canvas.figure', { width: Math.round(w * dpr), height: Math.round(hh * dpr), style: 'width:' + w + 'px;height:' + hh + 'px' });
    var ctx = c.getContext('2d'), t0 = performance.now(), seen = false;
    function frame(ts) {
      if (!c.isConnected) { if (seen) return; } else seen = true;
      requestAnimationFrame(frame);
      if (!c.isConnected || document.hidden) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, hh);
      var time = (ts - t0) / 1000, scale = 1;
      try { if (W.Units && W.Units.has(id)) { scale = W.Units.info(id).heightScale || 1; W.Units.draw(ctx, id, { x: w / 2, y: hh * 0.93, h: hh * 0.70 / Math.max(1, scale), facing: 1, pose: 'idle', t: time, time: time }); return; } } catch (e) {}
      ctx.save(); ctx.translate(w * 0.14, hh * 0.1); plainPortrait(ctx, id, w * 0.72, hh * 0.86); ctx.restore();
    }
    requestAnimationFrame(frame);
    return c;
  };

  /* ---------- Turn the phone sideways ---------- */
  /* A web page cannot turn a phone's screen, so on an upright phone a cover asks the player to turn it,
     unless they chose to play upright (settings.upright). Never on a computer or a tablet.
     The fight screens ask UI.turnCover() and hold still while it is true. */
  function mq(q) { try { return window.matchMedia ? window.matchMedia(q) : null; } catch (e) { return null; } }
  var mqCoarse = mq('(pointer: coarse)'), mqTall = mq('(orientation: portrait)');
  var turn = { el: null, on: false, wantUp: false };
  UI.isPhone = function () {
    var sw = (window.screen && Math.min(window.screen.width, window.screen.height)) || 0;
    return !!(mqCoarse && mqCoarse.matches) && sw > 0 && sw <= 500;
  };
  function uprightChosen() { return !!(S.d && S.d.settings && S.d.settings.upright === true); }   /* before the save is loaded: not chosen */
  /* not before the save is loaded: only then is it known whether upright was chosen */
  function turnWanted() { return !!(S.d && S.d.settings) && UI.isPhone() && !!(mqTall && mqTall.matches) && !uprightChosen() && !turn.wantUp; }
  function playUpright() {
    turn.wantUp = true; showTurn(false);
    if (S.d && S.d.settings) { S.d.settings.upright = true; turn.wantUp = false; S.save(); UI.toast('You can change this in Settings.'); if (UI.cur && UI.cur.name === 'settings') UI.refresh(); }
  }
  function buildTurn() {
    /* it lies over everything, so taps land on it and never on the game underneath */
    var el = h('div', { id: 'turn', role: 'dialog', 'aria-label': 'Turn your phone sideways' },
      h('div.turn-in', null,
        h('div.turn-title', { text: 'War of Ages' }),
        h('div.turn-phone', null, h('i')),
        h('div.turn-say', { text: 'Turn your phone sideways' }),
        h('p.turn-lock', { text: 'If the picture does not turn, switch off the rotation lock on your phone.' }),
        UI.btn('Play upright instead', 'dark', playUpright)));
    el.addEventListener('touchmove', function (e) { e.preventDefault(); }, { passive: false });   /* no dragging or zooming behind it */
    document.body.appendChild(el);
    return el;
  }
  function showTurn(on) {
    if (on && !turn.el) { if (!document.body) return; turn.el = buildTurn(); }
    turn.on = !!on;
    if (turn.el) { turn.el.classList.toggle('on', turn.on); turn.el.setAttribute('aria-hidden', turn.on ? 'false' : 'true'); }
  }
  UI.refreshTurn = function () {
    try { document.documentElement.classList.toggle('phone', UI.isPhone()); } catch (e) {}   /* the styles made only for a phone hang on this */
    /* "Play upright instead" tapped before the save was loaded: keep that choice now that it is */
    if (turn.wantUp && S.d && S.d.settings) { turn.wantUp = false; S.d.settings.upright = true; S.save(); UI.toast('You can change this in Settings.'); }
    var want = turnWanted();
    if (want !== turn.on) showTurn(want);
  };
  UI.turnCover = function () {
    if (turnWanted() !== turn.on) UI.refreshTurn();
    return turn.on;
  };
  function listen(m) { if (!m) return; if (m.addEventListener) m.addEventListener('change', UI.refreshTurn); else if (m.addListener) m.addListener(UI.refreshTurn); }
  listen(mqTall); listen(mqCoarse);
  window.addEventListener('resize', UI.refreshTurn);
  window.addEventListener('orientationchange', function () { UI.refreshTurn(); setTimeout(UI.refreshTurn, 300); });
  if (document.body) UI.refreshTurn(); else document.addEventListener('DOMContentLoaded', UI.refreshTurn);
})();
