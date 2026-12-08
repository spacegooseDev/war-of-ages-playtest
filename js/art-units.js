/* =============================================================================
 * War of Ages - unit art, candidate B: "dusk-lit realism"
 * -----------------------------------------------------------------------------
 * Heroes and enemies are drawn entirely in code on a 2D canvas. Each unit is a
 * jointed puppet: its parts (torso, head, limbs, shield, weapon, cloak ...) are
 * painted once per unit and size into small scratch canvases, then posed every
 * frame. The posed figure is lit as a whole: a cool rim light along its
 * right-hand edges and a warm key light catching the upper-left planes, both
 * found automatically from the figure's own silhouette.
 *
 * API (window.WOA.Units)
 *   define(id, config)    register or replace a unit (config: see below)
 *   ids(), has(id), info(id), timing
 *   draw(ctx, id, o)      o = {x,y,h,facing,pose,t,time,alpha,flash,tint}
 *   portrait(ctx, id, x, y, w, h)
 *   picture(id, def)      a painted standing picture in place of the puppet (see "painted figures");
 *                         def.moves, def.tip, def.pivot add a move table (see "moves for painted figures")
 *   pose(id, name, def)   one pose picture of a painted hero
 *   moves(id), move(id, name)   a painted hero's move names, and a new spec of one move (or null)
 *   drawBack(ctx, id, o)  a move's back layer; draw takes o.move (a move name or 'idle') and o.mt too,
 *                         and o.box = [left, top, right], the free part of the screen a move keeps inside (optional)
 *   fxPic(id, name)       an effect picture: { img, w, h, ax, ay } or null
 *   warm(ids, h)          pre-bake caches
 *   part(name, drawFn, opts)  add a new piece of kit (see PARTS below)
 *
 * CONFIG VOCABULARY (every key optional; missing keys fall back to defaults)
 *   name        'Torvald'
 *   build       'slim' | 'average' | 'broad' | 'huge'
 *   sex         'm' | 'f'
 *   heightScale 1 = ordinary person (1.8 m); bosses up to 1.45
 *   accent      '#rrggbb'  team-read colour (also used for portrait glow)
 *   skin        '#rrggbb'  (muted, weathered tones; frost/drowned shift it)
 *   hair        { style: 'none'|'short'|'long'|'braid'|'topknot', color }
 *   beard       { style: 'none'|'stubble'|'short'|'full'|'long'|'forked', color }
 *   head        { type: 'none'|'spectacle'|'nasal'|'cap'|'hood'|'browband'|'bearhood',
 *                 color (hood/cap/band colour), metal }
 *   torso       { type: 'mail'|'mail-short'|'tunic'|'leather'|'robe',
 *                 tunic (wool colour), length: 'knee'|'thigh'|'ankle', mail, belt }
 *   legs        { trousers, wraps (leg-wrap colour or null), shoes }
 *   cloak       { color, length: 'calf'|'knee'|'short'|'none', pin: true, ragged: false }
 *   mantle      { type: 'none'|'wolf'|'bear'|'collar', color }
 *   shield      { shape: 'round'|'none', size: metres (0.6-0.95),
 *                 pattern: 'plain'|'quarters'|'halves'|'whorl'|'cross'|'rings'|'stripes'|'spiral',
 *                 colors: [a, b], rim: 'iron'|'leather', faded: false }
 *   weapon      { type: 'spear'|'axe'|'daneaxe'|'sword'|'seax'|'bow'|'staff'|'hammer'|
 *                       'axes'|'harpoon'|'none' or any registered part name,
 *                 metal, wood }
 *   attack      'thrust'|'chop'|'bow'|'throw'|'cast'  (default follows the weapon)
 *   attackKind  'melee'|'ranged'|'magic'   projectile null|'arrow'|'axe'|'bolt'
 *   extras      ['quiver','pouch','sword','seax','satchel','horn','lyre','pelt', ...registered parts]
 *   fx          { frost, drowned, ash: bool, eyeGlow: '#rrggbb'|null,
 *                 breath: 0..1 (mist strength), sparks: bool }
 *   seed        integer (wear, fur, fold variation)
 *
 * PARTS: WOA.Units.part(name, drawFn, opts)
 *   Adds a piece of kit. opts = { attach: 'back'|'hip'|'front'|'head'|'hand',
 *   layer: 'behind'|'front', bounds: [x0,y0,x1,y1] }. Units are 1/100 of an
 *   ordinary person's height; +x is the way the figure faces, +y is down.
 *   Attach origins: back/front = neck base on the torso, hip = pelvis,
 *   head = neck base on the head, hand = the near hand's grip (draw the item
 *   pointing up, -y). drawFn(ctx, k) paints once into a cache; k has
 *   { kx (-1 key light from local left, +1 from right), pal, cfg, rnd() seeded,
 *     tone(color, v) -> css colour, v -1 deep cool shadow .. +1 warm light,
 *     cyl(ctx,x0,x1,color,base) -> gradient shading a cylinder }.
 *   Then list it: extras: ['lyre']  or  weapon: { type: 'lyre' }.
 *   Example:
 *     WOA.Units.part('horn2', function(c,k){ c.fillStyle=k.tone('#c8b48a',0);
 *       c.beginPath(); c.ellipse(0,4,1.5,5,0.4,0,6.3); c.fill(); },
 *       {attach:'hip', layer:'front', bounds:[-4,-2,4,12]});
 * ========================================================================== */
(function () {
'use strict';
var WOA = window.WOA = window.WOA || {};
var TAU = Math.PI * 2, PI = Math.PI;

/* ---------------------------------------------------------------- utils */
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function lerp(a, b, t) { return a + (b - a) * t; }
function sm(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
function eOut(t) { t = clamp(t, 0, 1); return 1 - (1 - t) * (1 - t) * (1 - t); }
function eIn(t) { t = clamp(t, 0, 1); return t * t; }
function rng(seed) {
  var s = seed >>> 0;
  return function () {
    s = (s + 0x6D2B79F5) >>> 0; var t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hashStr(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function mk(w, h) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
function dprNow() { var d = WOA.DPR; if (!(d > 0)) d = Math.min(window.devicePixelRatio || 1, 2); return clamp(d, 1, 3); }
var warned = {};
function warn(k, m) { if (warned[k]) return; warned[k] = 1; try { console.warn('[WOA.Units] ' + m); } catch (e) {} }

/* ---------------------------------------------------------------- colour */
function hx(c, d) {
  if (c && c.length === 3 && typeof c[0] === 'number') return c;
  if (typeof c !== 'string') return d ? hx(d) : [110, 110, 110];
  var m = c.trim().replace('#', '');
  if (m.length === 3) m = m[0] + m[0] + m[1] + m[1] + m[2] + m[2];
  if (!/^[0-9a-fA-F]{6}$/.test(m)) return d ? hx(d) : [110, 110, 110];
  var n = parseInt(m, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mixc(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
function css(c, a) {
  var r = Math.round(clamp(c[0], 0, 255)), g = Math.round(clamp(c[1], 0, 255)), b = Math.round(clamp(c[2], 0, 255));
  return (a == null || a >= 1) ? 'rgb(' + r + ',' + g + ',' + b + ')' : 'rgba(' + r + ',' + g + ',' + b + ',' + clamp(a, 0, 1).toFixed(3) + ')';
}
var SHD = [10, 15, 27], WRM = [255, 196, 138], RIMC = [168, 204, 236];
function tn(c, v) { c = hx(c); return v < 0 ? mixc(c, SHD, Math.min(0.95, -v * 0.9)) : mixc(c, WRM, Math.min(0.85, v * 0.62)); }
function T(c, v, a) { return css(tn(c, v), a); }
function lg(g, x0, y0, x1, y1, st) { var q = g.createLinearGradient(x0, y0, x1, y1); for (var i = 0; i < st.length; i += 2) q.addColorStop(clamp(st[i], 0, 1), st[i + 1]); return q; }
function rg(g, x0, y0, r0, x1, y1, r1, st) { var q = g.createRadialGradient(x0, y0, r0, x1, y1, r1); for (var i = 0; i < st.length; i += 2) q.addColorStop(clamp(st[i], 0, 1), st[i + 1]); return q; }
/* horizontal cylinder shading: lit on the key side (kx), core shadow on the far side,
   a little bounce at the very edge (the figure-level rim adds the real rim) */
function cylG(g, x0, x1, c, kx, b) {
  b = b || 0;
  var s = [0, T(c, b - 0.12), 0.22, T(c, b + 0.28), 0.48, T(c, b - 0.08), 0.8, T(c, b - 0.62), 1, T(c, b - 0.5)];
  if (kx > 0) { var r = []; for (var i = s.length - 2; i >= 0; i -= 2) r.push(1 - s[i], s[i + 1]); s = r; }
  return lg(g, x0, 0, x1, 0, s);
}
function vshade(g, x0, y0, x1, y1, a0, a1) { /* top-lit, darker downward, as an overlay */
  g.fillStyle = lg(g, 0, y0, 0, y1, [0, 'rgba(255,190,130,' + a0 + ')', 0.45, 'rgba(0,0,0,0)', 1, 'rgba(6,10,20,' + a1 + ')']);
  g.fillRect(x0, y0, x1 - x0, y1 - y0);
}

/* ---------------------------------------------------------------- textures */
var tileCache = {};
function mailTile(S, c) {
  var d = Math.max(2, Math.round(S * 0.9)), key = d + '|' + c;
  if (tileCache[key]) return tileCache[key];
  var w = d * 2, h = Math.max(2, Math.round(d * 1.3)), cv = mk(w, h), x = cv.getContext('2d');
  x.fillStyle = T(c, -0.62); x.fillRect(0, 0, w, h);
  x.lineWidth = Math.max(0.55, d * 0.3);
  function ring(cx, cy) {
    var r = d * 0.44;
    x.strokeStyle = T(c, 0.12); x.beginPath(); x.arc(cx, cy, r, PI * 1.08, PI * 1.92); x.stroke();
    x.strokeStyle = T(c, -0.3); x.beginPath(); x.arc(cx, cy, r, PI * 0.1, PI * 0.9); x.stroke();
  }
  ring(d * 0.5, h * 0.27); ring(d * 1.5, h * 0.27); ring(0, h * 0.77); ring(d, h * 0.77); ring(d * 2, h * 0.77);
  ring(d * 0.5, h * 1.27); ring(d * 1.5, h * 1.27); ring(0, -h * 0.23); ring(d, -h * 0.23); ring(d * 2, -h * 0.23);
  return (tileCache[key] = cv);
}
/* fill the current path with mail rings, shaded like a cylinder, with broken glints */
function mailFill(g, k, c, x0, x1, y0, y1, base) {
  var S = k.S;
  g.save(); g.clip();
  g.save(); g.scale(1 / S, 1 / S);
  g.fillStyle = g.createPattern(mailTile(S, c), 'repeat');
  g.fillRect(x0 * S - 4, y0 * S - 4, (x1 - x0) * S + 8, (y1 - y0) * S + 8);
  g.restore();
  g.globalCompositeOperation = 'multiply';
  var s = [0, 'rgb(150,140,135)', 0.24, 'rgb(235,215,190)', 0.5, 'rgb(140,145,155)', 0.82, 'rgb(52,60,78)', 1, 'rgb(70,80,98)'];
  if (k.kx > 0) { var r = []; for (var i = s.length - 2; i >= 0; i -= 2) r.push(1 - s[i], s[i + 1]); s = r; }
  g.fillStyle = lg(g, x0, 0, x1, 0, s); g.fillRect(x0, y0, x1 - x0, y1 - y0);
  g.fillStyle = lg(g, 0, y0, 0, y1, [0, 'rgb(255,240,225)', 0.5, 'rgb(200,200,205)', 1, 'rgb(' + (base || 90) + ',' + (base || 96) + ',' + ((base || 90) + 14) + ')']);
  g.fillRect(x0, y0, x1 - x0, y1 - y0);
  g.globalCompositeOperation = 'source-over';
  /* glints: small broken highlights on the lit side */
  var R = k.rnd, n = Math.round((x1 - x0) * (y1 - y0) * 0.06), lit = k.kx < 0 ? x0 : x1;
  for (var j = 0; j < n; j++) {
    var gx = lerp(x0, x1, R()), gy = lerp(y0, y1, R());
    var near = 1 - Math.abs(gx - lerp(lit, (x0 + x1) / 2, 0.45)) / ((x1 - x0) * 0.6);
    if (near <= 0 || R() > near * 0.9) continue;
    g.fillStyle = R() < 0.6 ? 'rgba(255,214,170,' + (0.2 + near * 0.35).toFixed(2) + ')' : 'rgba(190,215,240,0.25)';
    g.fillRect(gx, gy, 0.22 + R() * 0.25, 0.16);
  }
  g.restore();
}
/* wool folds: soft dark crease with a lit lip on the key side */
function folds(g, k, c, lines, w) {
  for (var i = 0; i < lines.length; i++) {
    var L = lines[i];
    g.lineCap = 'round';
    g.strokeStyle = T(c, -0.7, 0.55); g.lineWidth = w || 0.7;
    g.beginPath(); g.moveTo(L[0], L[1]); g.quadraticCurveTo(L[2], L[3], L[4], L[5]); g.stroke();
    g.strokeStyle = T(c, 0.35, 0.28); g.lineWidth = (w || 0.7) * 0.6;
    var o = k.kx * 0.55;
    g.beginPath(); g.moveTo(L[0] + o, L[1]); g.quadraticCurveTo(L[2] + o, L[3], L[4] + o, L[5]); g.stroke();
  }
}
function furStrokes(g, k, c, x0, y0, x1, y1, n, dirx, diry, len) {
  var R = k.rnd;
  g.lineCap = 'round';
  for (var i = 0; i < n; i++) {
    var x = lerp(x0, x1, R()), y = lerp(y0, y1, R()), v = R();
    var lit = (k.kx < 0 ? (x1 - x) : (x - x0)) / (x1 - x0);
    g.strokeStyle = T(c, -0.75 + v * 0.5 + (1 - lit) * 0.45 + (y0 - y) / (y1 - y0) * 0.25, 0.75);
    g.lineWidth = 0.35 + R() * 0.35;
    var l = len * (0.6 + R() * 0.7), a = Math.atan2(diry, dirx) + (R() - 0.5) * 0.7;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + (R() - 0.5), y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
}
/* jagged tufted edge along a polyline (fur hem) */
function tuftEdge(g, pts, R, depth, dirx, diry) {
  g.moveTo(pts[0][0], pts[0][1]);
  for (var i = 0; i < pts.length - 1; i++) {
    var a = pts[i], b = pts[i + 1], n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.1));
    for (var j = 1; j <= n; j++) {
      var t = j / n, x = lerp(a[0], b[0], t), y = lerp(a[1], b[1], t), d = depth * (0.5 + R() * 0.9);
      g.lineTo(x - (b[0] - a[0]) / n * 0.5 + dirx * d, y - (b[1] - a[1]) / n * 0.5 + diry * d);
      g.lineTo(x, y);
    }
  }
}

/* ---------------------------------------------------------------- shapes */
function limbPath(g, L, w0, w1, bulge, b2) {
  b2 = b2 == null ? bulge : b2;
  g.beginPath();
  g.moveTo(-w0 / 2, 0);
  g.bezierCurveTo(-w0 / 2 - bulge, L * 0.3, -w1 / 2 - bulge * 0.3, L * 0.75, -w1 / 2, L);
  g.quadraticCurveTo(0, L + w1 * 0.42, w1 / 2, L);
  g.bezierCurveTo(w1 / 2 + b2 * 0.3, L * 0.75, w0 / 2 + b2, L * 0.3, w0 / 2, 0);
  g.bezierCurveTo(w0 / 2, -w0 * 0.7, -w0 / 2, -w0 * 0.7, -w0 / 2, 0);
  g.closePath();
}
function fist(g, k, y) {
  var c = k.pal.skin, kx = k.kx;
  g.beginPath();
  g.moveTo(-2.1, y - 2.2); g.quadraticCurveTo(-2.5, y + 0.4, -1.9, y + 2.3);
  g.quadraticCurveTo(0, y + 3.1, 2.0, y + 2.2); g.quadraticCurveTo(2.6, y, 2.0, y - 2.0);
  g.quadraticCurveTo(0, y - 2.9, -2.1, y - 2.2); g.closePath();
  g.fillStyle = cylG(g, -2.4, 2.4, c, kx, -0.2); g.fill();
  /* knuckle row and thumb */
  g.strokeStyle = T(c, -0.75, 0.6); g.lineWidth = 0.32;
  g.beginPath(); g.moveTo(1.6, y - 1.6); g.quadraticCurveTo(2.1, y, 1.6, y + 1.7); g.stroke();
  g.beginPath(); g.moveTo(-1.2, y + 0.2); g.quadraticCurveTo(0.4, y - 0.4, 1.3, y + 0.3); g.stroke();
  g.fillStyle = T(c, 0.3, 0.5); g.beginPath(); g.ellipse(kx * 0.9, y - 1.4, 0.8, 0.45, 0, 0, TAU); g.fill();
}

/* ---------------------------------------------------------------- registry */
var units = {}, order = [], parts = {}, kits = {};
var DEF = {
  name: 'Warrior', build: 'average', sex: 'm', heightScale: 1, accent: '#8a8f96',
  skin: '#a98068', hair: { style: 'short', color: '#4a3324' }, beard: { style: 'short', color: '#4a3324' },
  head: { type: 'none', color: '#4b4136', metal: '#7d858c' },
  torso: { type: 'tunic', tunic: '#5f5444', length: 'knee', mail: '#5a5f66', belt: '#4a3020' },
  legs: { trousers: '#4a463e', wraps: '#6a5c4a', shoes: '#3a281b' },
  cloak: { color: '#39465a', length: 'none', pin: true, ragged: false },
  mantle: { type: 'none', color: '#77736c' },
  shield: { shape: 'none', size: 0.8, pattern: 'plain', colors: ['#6d5034', '#c9a648'], rim: 'leather', faded: false },
  weapon: { type: 'none', metal: '#8a9198', wood: '#6b4d32' },
  attack: null, attackKind: null, projectile: undefined,
  extras: [], fx: { frost: false, drowned: false, ash: false, eyeGlow: null, breath: 0.35, sparks: false }, seed: 1
};
function merge(base, over) {
  var o = {}, k;
  for (k in base) o[k] = base[k];
  if (over) for (k in over) {
    if (over[k] && typeof over[k] === 'object' && !Array.isArray(over[k]) && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) o[k] = merge(base[k], over[k]);
    else if (over[k] !== undefined) o[k] = over[k];
  }
  return o;
}
function normalize(id, cfg) {
  var c = merge(DEF, cfg || {});
  if (typeof c.hair === 'string') c.hair = { style: c.hair, color: DEF.hair.color };
  if (typeof c.beard === 'string') c.beard = { style: c.beard, color: c.hair.color };
  if (typeof c.head === 'string') c.head = merge(DEF.head, { type: c.head });
  if (typeof c.weapon === 'string') c.weapon = merge(DEF.weapon, { type: c.weapon });
  if (typeof c.shield === 'string') c.shield = merge(DEF.shield, { shape: c.shield === 'none' ? 'none' : 'round', pattern: c.shield });
  if (typeof c.cloak === 'string') c.cloak = merge(DEF.cloak, { color: c.cloak, length: 'calf' });
  if (typeof c.mantle === 'string') c.mantle = merge(DEF.mantle, { type: c.mantle });
  if (!Array.isArray(c.extras)) c.extras = [];
  var w = c.weapon.type;
  if (!c.attack) c.attack = w === 'bow' ? 'bow' : (w === 'spear' || w === 'harpoon') ? 'thrust' : w === 'staff' ? 'cast' : 'chop';
  if (!c.attackKind) c.attackKind = c.attack === 'bow' || c.attack === 'throw' ? 'ranged' : c.attack === 'cast' ? 'magic' : 'melee';
  if (c.projectile === undefined) c.projectile = c.attack === 'bow' ? 'arrow' : c.attack === 'throw' ? 'axe' : c.attack === 'cast' ? 'bolt' : null;
  c.heightScale = clamp(+c.heightScale || 1, 0.5, 1.6);
  c.seed = (c.seed | 0) || hashStr(id);
  return c;
}
function palette(c) {
  var fx = c.fx || {}, skin = hx(c.skin);
  if (fx.frost) skin = mixc(skin, [128, 146, 162], 0.35);
  if (fx.drowned) skin = mixc(skin, [110, 135, 125], 0.5);
  if (fx.ash) skin = mixc(skin, [120, 116, 112], 0.5);
  return {
    skin: skin, hair: hx(c.hair.color), beard: hx(c.beard.color || c.hair.color),
    tunic: hx(c.torso.tunic), mail: hx(c.torso.mail), belt: hx(c.torso.belt),
    trousers: hx(c.legs.trousers), wraps: c.legs.wraps ? hx(c.legs.wraps) : null, shoes: hx(c.legs.shoes),
    cloak: hx(c.cloak.color), mantle: hx(c.mantle.color), hood: hx(c.head.color), metal: hx(c.head.metal),
    shA: hx(c.shield.colors && c.shield.colors[0], '#6d5034'), shB: hx(c.shield.colors && c.shield.colors[1], '#c9a648'),
    wmetal: hx(c.weapon.metal), wood: hx(c.weapon.wood), leather: [92, 62, 38], accent: hx(c.accent)
  };
}
function bodyDims(c) {
  var b = { slim: 0.9, average: 1, broad: 1.1, huge: 1.22 }[c.build] || 1, f = c.sex === 'f', w = b * (f ? 0.9 : 1);
  return {
    b: b, f: f, w: w,
    shW: 10.4 * w, chestF: (f ? 8.4 : 9.2) * b, bellyF: (f ? 7.0 : 7.9) * b * (c.build === 'huge' ? 1.1 : 1),
    waistW: (f ? 6.1 : 6.9) * b, hipW: (f ? 7.9 : 7.5) * b, torsoL: 31,
    LU: 17.0, LF: 12.8, LT: 23.2, LS: 23.0,
    armW: 5.5 * w, foreW: 4.5 * w, thighW: (f ? 9.4 : 9.6) * b, shinW: 6.6 * b,
    headS: f ? 0.98 : 1.05
  };
}

/* ======================================================================
 * PART PAINTERS. All in local units, facing +x, bone pointing +y.
 * ==================================================================== */
function pThigh(g, k) {
  var B = k.B, L = B.LT, w0 = B.thighW, w1 = w0 * 0.66, c = k.pal.trousers;
  limbPath(g, L, w0, w1, 0.5, 0.9);
  g.fillStyle = cylG(g, -w0 / 2 - 0.5, w0 / 2 + 0.5, c, k.kx, -0.15); g.fill();
  g.save(); g.clip();
  folds(g, k, c, [[-2, 4, 0, 9, 2.5, 13], [-2.5, 12, -0.5, 16, 1.8, 19], [1, 2, 2, 6, 3.4, 8]], 0.6);
  vshade(g, -6, -2, 6, L + 2, 0.12, 0.25);
  g.restore();
}
function pShin(g, k) {
  var B = k.B, L = B.LS, w0 = B.shinW, w1 = 3.4 * B.b, c = k.pal.trousers, wr = k.pal.wraps;
  g.beginPath();
  g.moveTo(-w0 / 2, 0);
  g.bezierCurveTo(-w0 / 2 - 0.9, L * 0.25, -w1 / 2 - 0.3, L * 0.7, -w1 / 2, L);
  g.lineTo(w1 / 2, L);
  g.bezierCurveTo(w1 / 2 + 0.2, L * 0.6, w0 / 2 + 0.3, L * 0.3, w0 / 2, 0);
  g.quadraticCurveTo(0, -w0 * 0.45, -w0 / 2, 0); g.closePath();
  g.fillStyle = cylG(g, -w0 / 2 - 0.8, w0 / 2 + 0.3, c, k.kx, -0.25); g.fill();
  if (wr) {
    g.save(); g.clip();
    for (var y = 3.5; y < L + 2; y += 2.1) {
      g.beginPath(); g.moveTo(-5, y + 1.2); g.lineTo(5, y - 0.6); g.lineTo(5, y + 1.2); g.lineTo(-5, y + 3.0); g.closePath();
      g.fillStyle = cylG(g, -3.5, 3.5, wr, k.kx, -0.2 - (y / L) * 0.25); g.fill();
      g.strokeStyle = T(wr, -0.85, 0.7); g.lineWidth = 0.3;
      g.beginPath(); g.moveTo(-5, y + 3.0); g.lineTo(5, y + 1.2); g.stroke();
    }
    g.restore();
  }
  g.save(); g.beginPath(); g.rect(-6, -3, 12, L + 4); g.clip();
  g.globalCompositeOperation = 'source-atop'; vshade(g, -6, -3, 6, L + 1, 0.08, 0.4); g.restore();
}
function pFoot(g, k) {
  var c = k.pal.shoes;
  g.beginPath();
  g.moveTo(-1.6, -1.6); g.quadraticCurveTo(-2.9, 0.5, -2.5, 3.2); g.lineTo(-2.2, 3.9);
  g.lineTo(6.6, 3.9); g.quadraticCurveTo(8.2, 3.6, 7.6, 2.4); g.quadraticCurveTo(6.0, 0.9, 3.0, 0.2);
  g.quadraticCurveTo(1.7, -0.6, 1.7, -1.6); g.closePath();
  g.fillStyle = lg(g, 0, -1.6, 0, 3.9, [0, T(c, 0.15), 0.5, T(c, -0.25), 1, T(c, -0.7)]); g.fill();
  g.strokeStyle = T(c, -0.9, 0.8); g.lineWidth = 0.5;
  g.beginPath(); g.moveTo(-2.3, 3.7); g.lineTo(6.8, 3.7); g.stroke();
  g.strokeStyle = T(c, 0.35, 0.5); g.lineWidth = 0.3;
  g.beginPath(); g.moveTo(1.6, 0.4); g.quadraticCurveTo(3.8, 0.8, 6.3, 2.0); g.stroke();
  g.strokeStyle = T(c, -0.8, 0.6); g.beginPath(); g.moveTo(1.2, -0.9); g.lineTo(2.2, 1.4); g.stroke();
}
function pUArm(g, k) {
  var B = k.B, L = B.LU, w0 = B.armW, w1 = w0 * 0.78, ty = k.cfg.torso.type;
  limbPath(g, L, w0, w1, 0.5, 0.7);
  if (ty === 'mail' || ty === 'mail-short') {
    var hemY = L - 0.6;
    g.save(); g.clip(); g.fillStyle = cylG(g, -w0 / 2, w0 / 2, k.pal.tunic, k.kx, -0.3); g.fillRect(-5, -4, 10, L + 4); g.restore();
    g.beginPath(); g.moveTo(-w0 / 2 - 0.5, 0); g.bezierCurveTo(-w0 / 2 - 0.5, -w0 * 0.75, w0 / 2 + 0.5, -w0 * 0.75, w0 / 2 + 0.5, 0);
    g.bezierCurveTo(w0 / 2 + 1.0, L * 0.4, w1 / 2 + 0.8, L * 0.7, w1 / 2 + 0.7, hemY);
    for (var i = 0; i <= 6; i++) g.lineTo(w1 / 2 + 0.7 - i * (w1 + 1.4) / 6, hemY + (i % 2 ? 0.6 : 0));
    g.bezierCurveTo(-w1 / 2 - 0.8, L * 0.7, -w0 / 2 - 1.0, L * 0.4, -w0 / 2 - 0.5, 0);
    g.closePath();
    mailFill(g, k, k.pal.mail, -w0 / 2 - 1, w0 / 2 + 1, -5, L + 2, 80);
  } else {
    var c = ty === 'leather' ? k.pal.leather : k.pal.tunic;
    g.fillStyle = cylG(g, -w0 / 2, w0 / 2, c, k.kx, -0.2); g.fill();
    g.save(); g.clip(); folds(g, k, c, [[-1.5, 5, 0.5, 9, 2, 14], [1.5, 9, 0.5, 12, -1, 16]], 0.55); g.restore();
  }
}
function pFArm(g, k) {
  var B = k.B, L = B.LF, w0 = B.foreW, w1 = 3.5 * B.w, c = k.pal.tunic, cfg = k.cfg;
  limbPath(g, L, w0, w1, 0.5, 0.3);
  var bare = false;
  g.fillStyle = cylG(g, -w0 / 2, w0 / 2, bare ? k.pal.skin : c, k.kx, -0.22); g.fill();
  g.save(); g.clip();
  if (!bare) folds(g, k, c, [[-1.4, 2, 0.4, 4, 1.6, 6.5], [1.0, 5, 0, 7, -1.4, 9]], 0.5);
  /* bracer (leather) on most fighters */
  var y0 = L * 0.42;
  g.fillStyle = cylG(g, -w0 / 2, w0 / 2, k.pal.leather, k.kx, -0.1);
  g.fillRect(-4, y0, 8, L - y0 + 0.4);
  g.strokeStyle = T(k.pal.leather, -0.8, 0.8); g.lineWidth = 0.3;
  for (var y = y0 + 1.6; y < L; y += 1.8) { g.beginPath(); g.moveTo(-3, y); g.lineTo(3, y - 0.3); g.stroke(); }
  g.fillStyle = T(k.pal.leather, 0.4, 0.5); g.fillRect(-4, y0, 8, 0.35);
  g.restore();
  fist(g, k, L + 2.3);
}

/* torso: pelvis at (0,0), up is -y */
function torsoPath(g, B) {
  var sw = B.shW;
  g.beginPath();
  g.moveTo(-B.hipW, 2);
  g.bezierCurveTo(-B.hipW - 0.6, -5, -B.waistW - 0.6, -11, -B.waistW - 0.9, -15);
  g.bezierCurveTo(-B.waistW - 1.6, -21, -sw - 0.2, -24, -sw + 1.0, -28.6);
  g.bezierCurveTo(-sw + 2.2, -31.2, -5.5, -32.4, -2.6, -34.6);
  g.lineTo(2.8, -34.2);
  g.bezierCurveTo(5.5, -32.6, sw * 0.8, -31.6, sw * 0.92, -29.0);
  g.bezierCurveTo(sw + 0.6, -26, B.chestF + 0.5, -23, B.chestF, -19.5);
  g.bezierCurveTo(B.chestF - 0.9, -14.5, B.bellyF, -10.5, B.bellyF, -6);
  g.bezierCurveTo(B.bellyF, -2, B.hipW + 0.4, 0, B.hipW - 0.4, 2);
  g.closePath();
}
function pTorso(g, k) {
  var B = k.B, cfg = k.cfg, p = k.pal, ty = cfg.torso.type, kx = k.kx;
  var x0 = -B.shW - 2, x1 = B.shW + 2;
  /* tunic underneath (neckline) */
  torsoPath(g, B);
  if (ty === 'mail' || ty === 'mail-short') {
    g.fillStyle = T(p.tunic, -0.3); g.fill();
    torsoPath(g, B);
    mailFill(g, k, p.mail, x0, x1, -36, 4, 70);
    /* chest and shoulder form under the mail */
    g.save(); torsoPath(g, B); g.clip();
    g.fillStyle = rg(g, kx < 0 ? -3 : 4, -27, 0, kx < 0 ? -3 : 4, -26, 11, [0, 'rgba(255,200,150,0.24)', 1, 'rgba(255,200,150,0)']);
    g.fillRect(x0, -36, x1 - x0, 40);
    g.fillStyle = lg(g, kx < 0 ? 0 : 0, 0, kx < 0 ? x1 : x0, 0, [0, 'rgba(4,8,18,0)', 0.6, 'rgba(4,8,18,0.25)', 1, 'rgba(4,8,18,0.5)']);
    g.fillRect(x0, -36, x1 - x0, 40);
    g.fillStyle = lg(g, 0, -12, 0, 2, [0, 'rgba(5,8,16,0)', 1, 'rgba(5,8,16,0.35)']); g.fillRect(x0, -12, x1 - x0, 15);
    g.restore();
    /* neck opening: wool tunic collar */
    g.beginPath(); g.moveTo(-3.2, -34); g.quadraticCurveTo(0.3, -30.8, 3.6, -33.6); g.quadraticCurveTo(0.4, -35.2, -3.2, -34); g.closePath();
    g.fillStyle = T(p.tunic, -0.2); g.fill();
  } else {
    var c = ty === 'leather' ? p.leather : p.tunic;
    g.fillStyle = cylG(g, x0 + 1, x1 - 1, c, kx, -0.18); g.fill();
    g.save(); torsoPath(g, B); g.clip();
    folds(g, k, c, [[-6, -28, -4, -18, -3, -8], [4, -27, 5, -18, 4, -8], [-1, -26, 0, -17, 1, -9], [-7, -6, -3, -4, 1, -5]], 0.7);
    g.fillStyle = lg(g, 0, -36, 0, 2, [0, 'rgba(255,195,140,0.12)', 0.5, 'rgba(0,0,0,0)', 1, 'rgba(5,8,16,0.4)']); g.fillRect(x0, -36, x1 - x0, 40);
    g.restore();
  }
  /* belt with buckle */
  var by = -6.2;
  g.beginPath(); g.moveTo(-B.hipW - 0.7, by + 1.4); g.quadraticCurveTo(0, by + 0.6, B.bellyF + 0.3, by - 0.6);
  g.lineTo(B.bellyF + 0.3, by + 1.6); g.quadraticCurveTo(0, by + 2.8, -B.hipW - 0.5, by + 3.3); g.closePath();
  g.fillStyle = lg(g, 0, by - 0.6, 0, by + 3.3, [0, T(p.belt, 0.25), 0.4, T(p.belt, -0.1), 1, T(p.belt, -0.75)]); g.fill();
  g.fillStyle = T('#8d8573', kx > 0 ? 0.4 : 0.05); g.fillRect(B.bellyF - 2.2, by - 0.6, 1.5, 2.3);
  g.fillStyle = T('#8d8573', -0.6); g.fillRect(B.bellyF - 1.9, by - 0.2, 0.9, 1.5);
  /* cloak edge across the chest and brooch at the right (near) shoulder */
  if (cfg.cloak.length !== 'none' && cfg.cloak.pin !== false && cfg.head.type !== 'hood') {
    var cc = p.cloak;
    g.beginPath(); g.moveTo(-5.5, -33.2); g.quadraticCurveTo(1, -30, B.shW * 0.92, -31.5);
    g.lineTo(B.shW * 0.95, -28.4); g.quadraticCurveTo(1.5, -26.2, -5.2, -29.6); g.closePath();
    g.fillStyle = lg(g, 0, -33, 0, -26, [0, T(cc, 0.2), 0.5, T(cc, -0.25), 1, T(cc, -0.7)]); g.fill();
    folds(g, k, cc, [[-2, -31, 1, -29.5, 4, -29.8]], 0.4);
    g.beginPath(); g.arc(-4.6, -31.2, 1.35, 0, TAU);
    g.fillStyle = rg(g, -5.0, -31.7, 0.1, -4.6, -31.2, 1.4, [0, '#f1d39a', 0.35, '#a87f3e', 1, '#3b2a12']); g.fill();
  }
}
function pSkirt(g, k) {
  var B = k.B, cfg = k.cfg, p = k.pal, ty = cfg.torso.type, kx = k.kx, R = k.rnd;
  var len = { knee: 20, thigh: 12, ankle: 38 }[cfg.torso.length] || 20, hw = B.hipW;
  function hem(L, flare, wob) {
    g.beginPath(); g.moveTo(-hw - 0.5, -3); g.lineTo(hw + 0.5, -3);
    g.quadraticCurveTo(hw + flare * 0.6, L * 0.5, hw + flare, L);
    var n = 9;
    for (var i = 1; i <= n; i++) { var t = i / n; g.lineTo(lerp(hw + flare, -hw - flare - 0.5, t), L + (wob ? (R() - 0.5) * wob : 0) + Math.sin(t * 9) * 0.3); }
    g.quadraticCurveTo(-hw - flare * 0.6 - 0.5, L * 0.5, -hw - 0.5, -3); g.closePath();
  }
  /* wool tunic hem first */
  var tl = len + (ty === 'mail' ? 2 : 0), tc = p.tunic;
  hem(tl, 3.4, 0.8);
  g.fillStyle = cylG(g, -hw - 3.5, hw + 3.5, tc, kx, -0.25); g.fill();
  g.save(); hem(tl, 3.4, 0); g.clip();
  folds(g, k, tc, [[-4, 0, -4.5, tl * 0.5, -5.5, tl], [1, 1, 1.5, tl * 0.5, 1, tl], [5, 0, 6, tl * 0.5, 7, tl], [-1.5, 3, -2, tl * 0.6, -2.5, tl]], 0.7);
  g.fillStyle = lg(g, 0, -3, 0, tl + 1, [0, 'rgba(0,0,0,0)', 1, 'rgba(5,8,16,0.45)']); g.fillRect(-14, -3, 28, tl + 4);
  g.restore();
  if (ty === 'mail' || ty === 'mail-short') {
    var ml = ty === 'mail' ? len : 4.5;
    hem(ml, ty === 'mail' ? 3.0 : 1.0, 0);
    mailFill(g, k, p.mail, -hw - 4, hw + 4, -4, ml + 2, 55);
    if (ty === 'mail') { /* front riding slit */
      g.strokeStyle = 'rgba(5,7,12,0.6)'; g.lineWidth = 0.6;
      g.beginPath(); g.moveTo(3, ml * 0.45); g.lineTo(3.4, ml + 0.4); g.stroke();
    }
  }
}
function pCloak(g, k) {
  var c = k.pal.cloak, cfg = k.cfg, R = k.rnd, kx = k.kx;
  var L = { calf: 58, knee: 46, short: 30 }[cfg.cloak.length] || 50;
  g.beginPath();
  g.moveTo(-7.5, 1.2); g.quadraticCurveTo(0, -1.8, 7, 1.5);
  g.bezierCurveTo(9, 12, 10.5, L * 0.6, 10.5, L - 2);
  var n = 12;
  for (var i = 1; i <= n; i++) {
    var t = i / n, x = lerp(10.5, -18, t), y = L - 2 + Math.sin(t * PI) * 2.5 + (cfg.cloak.ragged ? (i % 2 ? -3.5 - R() * 3 : 0.5) : Math.sin(t * 13) * 0.6);
    g.lineTo(x, y);
  }
  g.bezierCurveTo(-16, L * 0.6, -13, 12, -7.5, 1.2); g.closePath();
  g.fillStyle = cylG(g, -18, 11, c, kx, -0.35); g.fill();
  g.save(); g.clip();
  folds(g, k, c, [[-6, 4, -10, L * 0.5, -14, L], [-2, 3, -4, L * 0.5, -7, L], [3, 3, 4, L * 0.5, 4, L], [-9, 10, -13, L * 0.6, -17, L - 1]], 1.0);
  g.fillStyle = lg(g, 0, 0, 0, L, [0, 'rgba(255,190,130,0.1)', 0.35, 'rgba(0,0,0,0)', 1, 'rgba(4,7,14,0.5)']); g.fillRect(-20, -3, 32, L + 4);
  g.restore();
}
function pMantle(g, k) {
  var c = k.pal.mantle, R = k.rnd, ty = k.cfg.mantle.type, kx = k.kx;
  var big = ty !== 'collar', W = big ? 12.5 : 7.5, D = big ? 11 : 5.5;
  g.beginPath();
  g.moveTo(-W, D * 0.55);
  g.bezierCurveTo(-W - 0.5, -1, -6, -4, 0, -3.4);
  g.bezierCurveTo(6, -3, W * 0.85, -1, W * 0.9, D * 0.4);
  var pts = [[W * 0.9, D * 0.4], [W * 0.55, D * 0.9], [W * 0.1, D * 0.75], [-W * 0.4, D], [-W, D * 0.55]];
  tuftEdge(g, pts, R, big ? 1.8 : 1.2, 0, 1);
  g.closePath();
  g.fillStyle = lg(g, 0, -4, 0, D + 1, [0, T(c, 0.25), 0.45, T(c, -0.15), 1, T(c, -0.6)]); g.fill();
  g.save(); g.clip();
  g.fillStyle = cylG(g, -W, W, c, kx, -0.1); g.globalAlpha = 0.5; g.fillRect(-W - 2, -5, W * 2 + 4, D + 6); g.globalAlpha = 1;
  furStrokes(g, k, c, -W, -3.5, W, D + 1, big ? 260 : 120, 0.25, 1, big ? 2.6 : 1.8);
  furStrokes(g, k, c, -W, -3.5, W, D * 0.3, big ? 60 : 30, kx * -0.6, 0.5, 1.6);
  g.restore();
}
/* ---- head */
function headPath(g, f) {
  g.beginPath();
  g.moveTo(-1.0, -6.6);
  g.bezierCurveTo(-3.2, -6.4, -4.75, -8.6, -4.95, -11.0);
  g.bezierCurveTo(-5.1, -14.7, -2.6, -17.4, 0.6, -17.4);
  g.bezierCurveTo(3.4, -17.4, 4.95, -15.6, 5.0, -13.4);
  g.quadraticCurveTo(5.35, -12.5, 4.95, -12.0);
  if (f) {
    g.quadraticCurveTo(5.5, -10.8, 6.0, -9.75); g.quadraticCurveTo(5.95, -9.3, 5.3, -9.15);
    g.quadraticCurveTo(5.45, -8.7, 5.3, -8.3); g.lineTo(5.05, -8.0); g.quadraticCurveTo(5.3, -7.6, 5.05, -7.25);
    g.quadraticCurveTo(4.8, -6.9, 4.9, -6.4); g.quadraticCurveTo(4.6, -5.3, 3.4, -5.3); g.quadraticCurveTo(1.2, -5.5, -1.0, -6.6);
  } else {
    g.quadraticCurveTo(5.6, -10.8, 6.3, -9.6); g.quadraticCurveTo(6.2, -9.1, 5.4, -9.0);
    g.quadraticCurveTo(5.55, -8.6, 5.35, -8.2); g.lineTo(5.05, -7.9); g.quadraticCurveTo(5.3, -7.6, 5.15, -7.2);
    g.quadraticCurveTo(4.9, -6.9, 5.1, -6.2); g.quadraticCurveTo(5.0, -5.1, 3.8, -5.0); g.quadraticCurveTo(1.5, -5.0, -1.0, -6.6);
  }
  g.closePath();
}
function pHead(g, k) {
  var p = k.pal, B = k.B, kx = k.kx, f = B.f, cfg = k.cfg, R = k.rnd, skin = p.skin, ht = cfg.head.type;
  var lit = kx > 0 ? 1 : 0; /* 1 = key light falls on the face front */
  g.save(); g.scale(B.headS, B.headS);
  /* hood back (behind the head) */
  if (ht === 'hood') hoodBack(g, k);
  if (cfg.hair.style === 'braid' || cfg.hair.style === 'long') { /* hair mass behind the neck */
    g.beginPath(); g.moveTo(-4.8, -11); g.quadraticCurveTo(-6, -5, -4.5, 0.5); g.lineTo(-1.5, 0); g.quadraticCurveTo(-2.5, -6, -1, -8); g.closePath();
    g.fillStyle = T(p.hair, -0.55); g.fill();
  }
  /* neck */
  var nw = f ? 0.92 : 1.08;
  g.beginPath(); g.moveTo(-3.3 * nw, 1.4); g.bezierCurveTo(-3.2 * nw, -2, -3.0 * nw, -4, -3.4, -7.2);
  g.lineTo(2.6, -6.0); g.bezierCurveTo(2.7 * nw, -3.6, 3.0 * nw, -1.4, 3.7 * nw, 1.4); g.closePath();
  g.fillStyle = cylG(g, -3.4 * nw, 3.7 * nw, skin, kx, -0.45); g.fill();
  g.fillStyle = lg(g, 0, -6, 0, -2.5, [0, 'rgba(4,6,12,0.65)', 1, 'rgba(4,6,12,0)']); g.fill();
  /* skull and face */
  headPath(g, f);
  g.fillStyle = T(skin, -0.55); g.fill();
  g.save(); headPath(g, f); g.clip();
  var kxp = lit ? 4.0 : 1.0;
  g.fillStyle = rg(g, kxp, -12.6, 0.3, kxp, -11.8, 5.6, [0, T(skin, 0.22, 0.95), 0.5, T(skin, -0.15, 0.6), 1, T(skin, -0.5, 0)]); g.fillRect(-6, -18, 13, 13);
  /* cheekbone plane and hollow */
  g.fillStyle = rg(g, 2.9, -9.9, 0.2, 2.9, -9.9, 2.2, [0, T(skin, lit ? 0.35 : 0.15, 0.85), 1, T(skin, 0, 0)]); g.fillRect(0, -13, 6, 6);
  g.fillStyle = rg(g, 2.6, -7.9, 0.2, 2.6, -7.9, 1.8, [0, 'rgba(10,8,14,0.35)', 1, 'rgba(10,8,14,0)']); g.fillRect(0, -10, 5, 4);
  /* front plane of the face turned from the key (when lit from behind) */
  if (!lit) { g.fillStyle = lg(g, 3.4, 0, 6.4, 0, [0, 'rgba(6,8,16,0)', 1, 'rgba(6,8,16,0.45)']); g.fillRect(3.4, -18, 3.2, 13); }
  /* jaw underside shadow */
  g.fillStyle = lg(g, 0, -7.6, 0, -5, [0, 'rgba(6,8,14,0)', 1, 'rgba(6,8,14,0.55)']); g.fillRect(-6, -7.6, 13, 3);
  /* brow ridge and eye socket */
  g.fillStyle = rg(g, 3.7, -11.35, 0.2, 3.7, -11.35, 1.75, [0, 'rgba(8,5,8,0.6)', 0.6, 'rgba(8,5,8,0.3)', 1, 'rgba(8,5,8,0)']); g.fillRect(1.5, -13.5, 4.5, 4.5);
  g.strokeStyle = T(skin, lit ? 0.4 : 0.15, 0.7); g.lineWidth = 0.35;
  g.beginPath(); g.moveTo(2.4, -12.75); g.quadraticCurveTo(3.8, -13.15, 5.0, -12.5); g.stroke();
  g.fillStyle = 'rgba(14,9,10,0.9)'; g.beginPath(); g.ellipse(3.85, -11.3, 0.72, 0.34, -0.08, 0, TAU); g.fill();
  g.fillStyle = 'rgba(190,180,170,0.28)'; g.beginPath(); g.ellipse(4.25, -11.28, 0.3, 0.2, 0, 0, TAU); g.fill();
  g.fillStyle = 'rgba(40,26,20,0.95)'; g.beginPath(); g.arc(3.95, -11.3, 0.27, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(10,6,8,0.6)'; g.lineWidth = 0.18; g.beginPath(); g.moveTo(3.1, -11.55); g.quadraticCurveTo(3.9, -11.85, 4.6, -11.45); g.stroke();
  g.fillStyle = 'rgba(230,225,215,0.85)'; g.beginPath(); g.arc(4.12, -11.38, 0.13, 0, TAU); g.fill();
  /* nose plane */
  g.strokeStyle = T(skin, lit ? 0.5 : 0.22, 0.85); g.lineWidth = 0.32;
  g.beginPath(); g.moveTo(5.0, -11.8); g.quadraticCurveTo(5.5, -10.8, 6.0, -9.8); g.stroke();
  g.fillStyle = 'rgba(12,6,8,0.6)'; g.beginPath(); g.ellipse(5.35, -9.3, 0.42, 0.22, 0.3, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(12,6,8,0.4)'; g.lineWidth = 0.25;
  g.beginPath(); g.moveTo(4.9, -9.6); g.quadraticCurveTo(4.2, -8.9, 4.3, -8.0); g.stroke();
  /* mouth */
  g.strokeStyle = 'rgba(30,10,12,0.75)'; g.lineWidth = 0.28;
  g.beginPath(); g.moveTo(5.15, -7.95); g.lineTo(4.3, -7.85); g.stroke();
  if (f) { g.fillStyle = 'rgba(150,70,60,0.25)'; g.beginPath(); g.ellipse(4.85, -7.6, 0.45, 0.22, 0, 0, TAU); g.fill(); }
  /* ear */
  g.fillStyle = T(skin, -0.25); g.beginPath(); g.ellipse(-0.6, -10.3, 1.2, 1.9, 0.15, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(10,6,8,0.55)'; g.lineWidth = 0.3; g.beginPath(); g.arc(-0.4, -10.3, 0.75, -1.2, 1.6); g.stroke();
  /* weathering */
  for (var i = 0; i < 24; i++) { g.fillStyle = 'rgba(40,20,20,' + (0.05 + R() * 0.08).toFixed(2) + ')'; g.fillRect(-4 + R() * 9, -16 + R() * 10, 0.4, 0.3); }
  g.restore();
  /* hair */
  hair(g, k);
  /* beard */
  beard(g, k);
  /* headgear */
  if (ht === 'spectacle' || ht === 'nasal' || ht === 'cap') helmet(g, k, ht);
  else if (ht === 'hood' || ht === 'bearhood') hoodFront(g, k);
  else if (ht === 'browband') {
    g.beginPath(); g.moveTo(-4.95, -12.9); g.quadraticCurveTo(0, -15.2, 5.0, -14.1); g.lineTo(5.0, -13.2); g.quadraticCurveTo(0, -14.2, -4.95, -11.9); g.closePath();
    g.fillStyle = lg(g, 0, -15, 0, -12, [0, T(p.hood, 0.35), 1, T(p.hood, -0.6)]); g.fill();
    g.fillStyle = T('#a79a7c', 0.1); g.beginPath(); g.arc(2.4, -14.0, 0.35, 0, TAU); g.fill();
  }
  if (cfg.fx.eyeGlow) { /* hollow, cold sockets (live glow added per frame) */
    g.fillStyle = rg(g, 3.85, -11.3, 0, 3.85, -11.3, 1.0, [0, css(hx(cfg.fx.eyeGlow), 0.9), 0.5, css(hx(cfg.fx.eyeGlow), 0.25), 1, 'rgba(0,0,0,0)']);
    g.beginPath(); g.arc(3.85, -11.3, 1.0, 0, TAU); g.fill();
  }
  g.restore();
}
function hair(g, k) {
  var p = k.pal, cfg = k.cfg, st = cfg.hair.style, c = p.hair, R = k.rnd, ht = cfg.head.type;
  if (st === 'none' || ht === 'hood') return;
  if (ht === 'spectacle' || ht === 'nasal' || ht === 'cap') { /* only the nape fringe shows */
    g.beginPath(); g.moveTo(-5.0, -10.5); g.quadraticCurveTo(-5.4, -7.8, -3.6, -6.5); g.lineTo(-1.6, -7.2); g.quadraticCurveTo(-2.8, -8.5, -2.6, -10.5); g.closePath();
    g.fillStyle = T(c, -0.45); g.fill(); return;
  }
  g.beginPath();
  g.moveTo(4.4, -14.9);
  g.bezierCurveTo(4.0, -17.6, 0.5, -18.4, -2.3, -17.4);
  g.bezierCurveTo(-5.4, -16.2, -5.8, -12, -5.2, -9.0);
  g.quadraticCurveTo(-4.6, -7.0, -3.4, -6.4);
  g.lineTo(-1.8, -7.6); g.quadraticCurveTo(-0.6, -9.6, 0.3, -12.0);
  g.quadraticCurveTo(2.4, -14.4, 4.4, -14.9); g.closePath();
  g.fillStyle = lg(g, -2, -18, 1, -8, [0, T(c, k.kx < 0 ? 0.4 : 0.1), 0.45, T(c, -0.15), 1, T(c, -0.65)]); g.fill();
  g.save(); g.clip();
  g.lineCap = 'round';
  for (var i = 0; i < 70; i++) {
    var t = R(), sx = lerp(4.2, -4.6, t), sy = -17 + Math.abs(t - 0.4) * 2.5 + R() * 1.2;
    g.strokeStyle = T(c, -0.6 + R() * 0.95, 0.6); g.lineWidth = 0.18 + R() * 0.2;
    g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo(sx - 2.5, sy + 2, sx - 3.5 - R() * 1.5, sy + 5 + R() * 3); g.stroke();
  }
  g.restore();
}
function beard(g, k) {
  var p = k.pal, cfg = k.cfg, st = cfg.beard.style, c = p.beard, R = k.rnd, frost = cfg.fx.frost;
  if (!st || st === 'none' || cfg.sex === 'f') return;
  if (st === 'stubble') {
    g.save(); headPath(g, false); g.clip();
    g.fillStyle = T(c, -0.6, 0.35); g.beginPath(); g.moveTo(0, -10); g.lineTo(5.6, -8.6); g.lineTo(5.4, -5); g.lineTo(-0.8, -6.5); g.closePath(); g.fill();
    g.restore(); return;
  }
  var long = st === 'long' || st === 'forked' ? 4 : st === 'full' ? 1.5 : -2.5;
  g.beginPath();
  g.moveTo(0.3, -11.6);
  g.quadraticCurveTo(1.6, -9.6, 3.4, -9.4);
  g.quadraticCurveTo(4.6, -9.3, 5.7, -8.9);
  g.quadraticCurveTo(6.1, -8.1, 5.7, -7.6);
  g.quadraticCurveTo(5.6, -7.2, 5.9, -6.4);
  g.bezierCurveTo(6.4, -4, 5.6, -1 + long * 0.5, 3.6 + long * 0.2, 1 + long);
  if (st === 'forked') { g.lineTo(2.6, -0.2 + long); g.lineTo(1.8, 1.2 + long); }
  g.quadraticCurveTo(1.0, -0.6 + long * 0.5, 0.0, -2.0);
  g.quadraticCurveTo(-1.6, -4.5, -1.6, -6.4);
  g.quadraticCurveTo(-1.0, -9.4, 0.3, -11.6);
  g.closePath();
  g.fillStyle = lg(g, 0, -11, 2, 2 + long, [0, T(c, -0.2), 0.5, T(c, -0.45), 1, T(c, -0.8)]); g.fill();
  g.save(); g.clip();
  g.fillStyle = rg(g, k.kx < 0 ? 1.5 : 4.8, -8.5, 0.2, k.kx < 0 ? 1.5 : 4.8, -8.5, 4.5, [0, T(c, 0.3, 0.6), 1, T(c, 0, 0)]); g.fillRect(-2, -12, 9, 10);
  g.lineCap = 'round';
  for (var i = 0; i < 120; i++) {
    var sx = -1.4 + R() * 7.2, sy = -11 + R() * (9 + long * 0.6), l = 1.5 + R() * 2.8;
    var v = -0.75 + R() * 0.95;
    var fr = frost && R() < 0.14;
    g.strokeStyle = fr ? 'rgba(205,225,240,' + (0.2 + R() * 0.25).toFixed(2) + ')' : T(c, v, 0.7);
    g.lineWidth = fr ? 0.1 + R() * 0.08 : 0.14 + R() * 0.18;
    g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo(sx + 0.3, sy + l * 0.5, sx - 0.2 + (R() - 0.5) * 0.6, sy + l); g.stroke();
  }
  g.restore();
  /* moustache */
  g.beginPath(); g.moveTo(4.2, -9.2); g.quadraticCurveTo(5.4, -9.1, 6.0, -8.5); g.quadraticCurveTo(5.4, -7.9, 4.4, -7.4); g.quadraticCurveTo(4.0, -8.3, 4.2, -9.2); g.closePath();
  g.fillStyle = T(c, -0.35); g.fill();
  if (frost) { /* icicles hanging from the beard */
    var tips = [[2.6, 1 + long], [3.6, 0.6 + long], [4.6, -0.6 + long * 0.6], [5.4, -3], [1.5, -0.4 + long * 0.6]];
    for (var j = 0; j < tips.length; j++) {
      var tx = tips[j][0], ty = tips[j][1], L = 1.4 + R() * 1.8;
      g.beginPath(); g.moveTo(tx - 0.35, ty - 0.4); g.lineTo(tx + 0.35, ty - 0.4); g.lineTo(tx + 0.05, ty + L); g.closePath();
      g.fillStyle = lg(g, tx - 0.35, 0, tx + 0.35, 0, [0, 'rgba(235,248,255,0.95)', 1, 'rgba(120,160,190,0.9)']); g.fill();
    }
    g.fillStyle = 'rgba(230,242,250,0.35)';
    for (var q = 0; q < 14; q++) g.fillRect(-1 + R() * 6.5, -10 + R() * (9 + long * 0.5), 0.35, 0.3);
  }
}
function helmet(g, k, ht) {
  var p = k.pal, c = p.metal, kx = k.kx, R = k.rnd;
  /* cast shadow of the rim on the face */
  g.save(); headPath(g, k.B.f); g.clip();
  g.fillStyle = lg(g, 0, -13.2, 0, -9.8, [0, 'rgba(4,6,12,0.75)', 1, 'rgba(4,6,12,0)']); g.fillRect(-6, -13.5, 13, 4);
  g.restore();
  if (ht === 'spectacle') { /* mail aventail at the nape */
    g.beginPath(); g.moveTo(-5.7, -10.6); g.quadraticCurveTo(-6.6, -5, -5.0, 1.2); g.lineTo(1.8, 1.6); g.quadraticCurveTo(0.6, -2.5, -0.2, -6.5); g.lineTo(-1.2, -11); g.closePath();
    mailFill(g, k, p.mail, -7, 2, -12, 2, 110);
  }
  /* dome */
  var apexX = ht === 'nasal' ? 0.6 : 0.4, apexY = ht === 'nasal' ? -20.4 : -18.9;
  g.beginPath();
  g.moveTo(-5.75, -10.4);
  if (ht === 'nasal') {
    g.bezierCurveTo(-5.9, -13.5, -3.0, -18.2, apexX, apexY);
    g.bezierCurveTo(3.4, -18.0, 5.9, -15.2, 5.85, -12.6);
  } else {
    g.bezierCurveTo(-6.0, -15.4, -3.0, apexY, apexX, apexY);
    g.bezierCurveTo(4.0, apexY, 6.0, -16.0, 5.85, -12.6);
  }
  g.quadraticCurveTo(0, -12.2, -5.75, -10.4); g.closePath();
  g.fillStyle = T(c, -0.45); g.fill();
  g.save(); g.clip();
  /* sky reflection on the crown (cool), warm key on the lit side, dark underside */
  g.fillStyle = lg(g, 0, apexY, 0, -10.5, [0, css(mixc(hx(c), RIMC, 0.45)), 0.35, T(c, -0.2), 0.8, T(c, -0.7), 1, T(c, -0.5)]); g.fillRect(-7, apexY - 1, 14, 11);
  var hxp = kx < 0 ? -2.6 : 3.4;
  g.fillStyle = rg(g, hxp, -17, 0.2, hxp, -16, 4.6, [0, 'rgba(255,214,170,0.9)', 0.25, 'rgba(255,190,130,0.45)', 1, 'rgba(255,190,130,0)']); g.fillRect(-7, apexY - 1, 14, 11);
  g.fillStyle = 'rgba(255,240,220,0.9)'; g.beginPath(); g.ellipse(hxp + kx * -0.2, -17.1, 1.1, 0.35, kx < 0 ? -0.6 : 0.6, 0, TAU); g.fill();
  /* riveted ridge band and side band */
  g.strokeStyle = T(c, -0.75, 0.9); g.lineWidth = 0.9;
  g.beginPath(); g.moveTo(5.2, -12.6); g.quadraticCurveTo(4.0, apexY + 0.2, apexX - 1.0, apexY + 0.1); g.quadraticCurveTo(-4.2, -17.4, -5.6, -11.2); g.stroke();
  g.strokeStyle = T(c, 0.35, 0.6); g.lineWidth = 0.3;
  g.beginPath(); g.moveTo(5.0, -12.9); g.quadraticCurveTo(3.8, apexY + 0.1, apexX - 1.0, apexY - 0.25); g.stroke();
  if (ht === 'spectacle') {
    g.strokeStyle = T(c, -0.75, 0.8); g.lineWidth = 0.8;
    g.beginPath(); g.moveTo(1.4, apexY + 0.6); g.quadraticCurveTo(1.6, -15, 1.0, -12.0); g.stroke();
  }
  g.restore();
  /* rim band */
  g.beginPath(); g.moveTo(-5.85, -10.0); g.quadraticCurveTo(0, -11.9, 5.95, -12.4); g.lineTo(5.85, -13.5); g.quadraticCurveTo(0, -13.1, -5.8, -11.2); g.closePath();
  g.fillStyle = lg(g, 0, -13.5, 0, -10, [0, T(c, 0.35), 0.5, T(c, -0.3), 1, T(c, -0.75)]); g.fill();
  g.fillStyle = T(c, 0.5, 0.9);
  for (var i = 0; i < 6; i++) { var t = i / 5, rx = lerp(-5.2, 5.3, t), ry = lerp(-10.75, -12.85, t) - Math.sin(t * PI) * 0.6; g.beginPath(); g.arc(rx, ry, 0.22, 0, TAU); g.fill(); }
  if (ht === 'spectacle') { /* eye guard and nose guard */
    g.beginPath();
    g.moveTo(2.0, -12.9); g.quadraticCurveTo(4.6, -13.4, 6.1, -12.7);
    g.lineTo(6.0, -12.1); g.quadraticCurveTo(6.3, -10.8, 6.6, -9.5); g.lineTo(5.85, -9.3);
    g.quadraticCurveTo(5.5, -10.4, 5.2, -10.9); g.quadraticCurveTo(4.0, -10.1, 2.4, -10.6);
    g.quadraticCurveTo(1.7, -11.6, 2.0, -12.9); g.closePath();
    g.moveTo(4.6, -11.35); g.ellipse(3.85, -11.35, 0.8, 0.55, 0, 0, TAU, true);
    g.fillStyle = lg(g, 2, -13, 2.5, -9.5, [0, T(c, 0.25), 0.5, T(c, -0.3), 1, T(c, -0.8)]); g.fill('evenodd');
    g.strokeStyle = T(c, 0.55, 0.7); g.lineWidth = 0.25; g.beginPath(); g.moveTo(2.3, -12.7); g.quadraticCurveTo(4.6, -13.2, 6.0, -12.6); g.stroke();
  } else if (ht === 'nasal') {
    g.beginPath(); g.moveTo(5.2, -13.4); g.lineTo(6.1, -13.3); g.quadraticCurveTo(6.5, -11, 6.75, -9.0); g.lineTo(6.0, -8.9); g.quadraticCurveTo(5.7, -11, 5.2, -13.4); g.closePath();
    g.fillStyle = lg(g, 5.2, 0, 6.8, 0, [0, T(c, kx > 0 ? -0.5 : 0.2), 1, T(c, kx > 0 ? 0.3 : -0.6)]); g.fill();
  }
}
function hoodBack(g, k) {
  var c = k.pal.hood;
  g.beginPath(); g.moveTo(3.5, 2); g.quadraticCurveTo(-3, 3, -6.2, -3); g.bezierCurveTo(-8.2, -9, -7.6, -16.5, -3.6, -19.3);
  g.bezierCurveTo(-0.2, -21.4, 4.6, -20.4, 6.2, -16.6); g.lineTo(4, -10); g.closePath();
  g.fillStyle = cylG(g, -8, 6.5, c, k.kx, -0.3); g.fill();
  g.save(); g.clip(); folds(g, k, c, [[-5.5, -17, -7, -10, -5.5, -2], [-2, -19, -4.5, -12, -3.2, -5]], 0.7); g.restore();
}
function hoodFront(g, k) {
  var c = k.pal.hood, kx = k.kx;
  /* deep shadow over the face: only the nose tip, lips and chin catch light */
  g.save(); headPath(g, k.B.f); g.clip();
  g.fillStyle = lg(g, 0, -17, 0, -6.5, [0, 'rgba(3,5,10,0.95)', 0.42, 'rgba(3,5,10,0.72)', 0.7, 'rgba(3,5,10,0.2)', 1, 'rgba(3,5,10,0)']);
  g.fillRect(-6, -18, 13, 13);
  g.fillStyle = lg(g, -2, 0, 6, 0, [0, 'rgba(3,5,10,0.7)', 0.6, 'rgba(3,5,10,0.2)', 1, 'rgba(3,5,10,0)']); g.fillRect(-6, -18, 13, 13);
  g.restore();
  /* the hood's front edge overhanging the brow and wrapping the cheek */
  g.beginPath();
  g.moveTo(-1.2, -19.2); g.bezierCurveTo(2.6, -20.4, 6.4, -19, 7.0, -15.0);
  g.quadraticCurveTo(7.2, -13.6, 6.3, -13.0);
  g.quadraticCurveTo(4.4, -14.6, 2.6, -14.4);
  g.bezierCurveTo(0.6, -13.6, -0.6, -10.4, 0.2, -6.4);
  g.quadraticCurveTo(1.2, -3.2, 4.6, -1.0); g.lineTo(3.4, 2.4);
  g.quadraticCurveTo(-1.8, 0, -2.6, -6.5); g.bezierCurveTo(-3.4, -12, -3.0, -17, -1.2, -19.2); g.closePath();
  g.fillStyle = lg(g, 0, -20.5, 0, 2, [0, T(c, 0.3), 0.3, T(c, -0.1), 1, T(c, -0.7)]); g.fill();
  g.save(); g.clip();
  g.fillStyle = cylG(g, -3.4, 7.2, c, kx, -0.1); g.globalAlpha = 0.55; g.fillRect(-4, -21, 12, 24); g.globalAlpha = 1;
  folds(g, k, c, [[1.5, -18.8, 4.4, -18.2, 6.4, -14.8], [-1.6, -15, -1.4, -9, 0.4, -3]], 0.6);
  g.restore();
  g.strokeStyle = T(c, 0.5, 0.55); g.lineWidth = 0.3;
  g.beginPath(); g.moveTo(6.6, -14.0); g.quadraticCurveTo(4.6, -14.9, 2.6, -14.6); g.stroke();
}
/* ---- shield: centre-grip round shield, seen at three-quarters */
function pShield(g, k) {
  var cfg = k.cfg.shield, p = k.pal, R = k.rnd, kx = k.kx, faded = cfg.faded;
  var r = clamp(cfg.size || 0.8, 0.5, 1.0) * 100 / 1.8 / 2, sx = 0.6;
  var A = faded ? mixc(p.shA, [96, 100, 104], 0.3) : p.shA, Bc = faded ? mixc(p.shB, [110, 110, 110], 0.3) : p.shB, wood = [116, 84, 54];
  g.save(); g.scale(sx, 1);
  /* edge thickness, seen on the side away from the face */
  g.beginPath(); g.arc(-2.6, 0, r, 0, TAU); g.fillStyle = T(wood, -0.65); g.fill();
  g.beginPath(); g.arc(0, 0, r, 0, TAU);
  g.save(); g.clip();
  g.fillStyle = T(A, -0.05); g.fillRect(-r, -r, 2 * r, 2 * r);
  var pat = cfg.pattern;
  g.fillStyle = T(Bc, -0.05);
  if (pat === 'quarters') { for (var q = 0; q < 4; q += 2) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r, q * PI / 2 - PI / 2 + 0.2, (q + 1) * PI / 2 - PI / 2 + 0.2); g.closePath(); g.fill(); } }
  else if (pat === 'halves') { g.fillRect(0, -r, r, 2 * r); }
  else if (pat === 'cross') { g.fillRect(-r * 0.14, -r, r * 0.28, 2 * r); g.fillRect(-r, -r * 0.14, 2 * r, r * 0.28); }
  else if (pat === 'rings') { g.lineWidth = r * 0.14; g.strokeStyle = g.fillStyle; g.beginPath(); g.arc(0, 0, r * 0.62, 0, TAU); g.stroke(); }
  else if (pat === 'stripes') { for (var s = -r; s < r; s += r * 0.36) g.fillRect(s, -r, r * 0.18, 2 * r); }
  else if (pat === 'whorl' || pat === 'spiral') {
    var arms = pat === 'whorl' ? 3 : 4;
    for (var a = 0; a < arms; a++) {
      g.save(); g.rotate(a * TAU / arms + 0.4);
      g.beginPath(); g.moveTo(0, -r * 0.05);
      g.bezierCurveTo(r * 0.35, -r * 0.2, r * 0.75, -r * 0.05, r * 0.82, r * 0.4);
      g.bezierCurveTo(r * 0.62, r * 0.05, r * 0.32, r * 0.06, 0, r * 0.12);
      g.closePath(); g.fill(); g.restore();
    }
  }
  /* planks and grain */
  for (var x = -r; x < r; x += r * 0.3) {
    g.strokeStyle = 'rgba(10,6,4,0.45)'; g.lineWidth = 0.28; g.beginPath(); g.moveTo(x, -r); g.lineTo(x + 0.3, r); g.stroke();
    for (var j = 0; j < 4; j++) { g.strokeStyle = 'rgba(20,12,6,0.18)'; g.lineWidth = 0.18; var gx = x + R() * r * 0.3; g.beginPath(); g.moveTo(gx, -r); g.quadraticCurveTo(gx + (R() - 0.5) * 2, 0, gx + (R() - 0.5), r); g.stroke(); }
  }
  /* paint wear: chips showing wood */
  var chips = faded ? 70 : 34;
  for (var w = 0; w < chips; w++) {
    var ang = R() * TAU, rr = r * (0.55 + R() * 0.45), cx = Math.cos(ang) * rr, cy = Math.sin(ang) * rr;
    g.fillStyle = css(tn(wood, -0.1 - R() * 0.3), 0.75);
    g.beginPath(); g.ellipse(cx, cy, 0.4 + R() * 1.6, 0.25 + R() * 0.7, R() * 3, 0, TAU); g.fill();
  }
  if (faded) { /* cracks */
    g.strokeStyle = 'rgba(8,6,6,0.7)'; g.lineWidth = 0.25;
    for (var c2 = 0; c2 < 7; c2++) { var a0 = R() * TAU, x0 = Math.cos(a0) * r, y0 = Math.sin(a0) * r; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 * 0.7 + (R() - 0.5) * 3, y0 * 0.7 + (R() - 0.5) * 3); g.lineTo(x0 * 0.45 + (R() - 0.5) * 4, y0 * 0.45 + (R() - 0.5) * 4); g.stroke(); }
  }
  /* light: warm key raking from upper left, cool dark lower right */
  var lx = kx < 0 ? -r * 0.55 : r * 0.55;
  g.fillStyle = rg(g, lx, -r * 0.55, r * 0.05, lx * 0.6, -r * 0.3, r * 1.6, [0, 'rgba(255,200,150,0.32)', 0.4, 'rgba(0,0,0,0.12)', 1, 'rgba(4,8,18,0.72)']);
  g.fillRect(-r, -r, 2 * r, 2 * r);
  g.restore();
  /* rim */
  g.lineWidth = 1.5; g.strokeStyle = cfg.rim === 'iron' ? T('#6f757b', -0.35) : T(p.leather, -0.45);
  g.beginPath(); g.arc(0, 0, r - 0.7, 0, TAU); g.stroke();
  g.lineWidth = 0.35; g.strokeStyle = 'rgba(255,205,160,0.5)';
  g.beginPath(); g.arc(0, 0, r - 0.2, kx < 0 ? PI * 1.05 : PI * 1.55, kx < 0 ? PI * 1.6 : PI * 1.95); g.stroke();
  g.fillStyle = 'rgba(200,190,170,0.5)';
  for (var n = 0; n < 16; n++) { var an = n * TAU / 16; g.beginPath(); g.arc(Math.cos(an) * (r - 0.7), Math.sin(an) * (r - 0.7), 0.25, 0, TAU); g.fill(); }
  /* boss */
  var br = r * 0.2, m = '#7a8187';
  g.beginPath(); g.arc(0, 0, br * 1.35, 0, TAU); g.fillStyle = T(m, -0.55); g.fill();
  g.beginPath(); g.arc(0, 0, br, 0, TAU);
  g.fillStyle = rg(g, (kx < 0 ? -0.45 : 0.45) * br, -0.5 * br, 0.05, 0, 0, br * 1.05, [0, 'rgba(255,236,210,1)', 0.18, T(m, 0.3), 0.6, T(m, -0.4), 1, T(m, -0.85)]); g.fill();
  g.restore();
}
/* ---- weapons (grip at 0,0; business end toward -y) */
function steelBlade(g, k, c, x0, x1) { return lg(g, x0, 0, x1, 0, k.kx < 0 ? [0, T(c, 0.55), 0.48, T(c, 0.05), 0.52, T(c, -0.55), 1, T(c, -0.3)] : [0, T(c, -0.3), 0.48, T(c, -0.55), 0.52, T(c, 0.05), 1, T(c, 0.55)]); }
function shaft(g, k, y0, y1, w) {
  var c = k.pal.wood;
  g.fillStyle = cylG(g, -w / 2, w / 2, c, k.kx, -0.15); g.fillRect(-w / 2, y0, w, y1 - y0);
}
function pWeapon(g, k, type) {
  var c = k.pal.wmetal;
  if (parts[type] && parts[type].user) { parts[type].fn(g, k); return; }
  if (type === 'spear' || type === 'harpoon') {
    shaft(g, k, -64, 40, 1.05);
    g.fillStyle = T('#6a6e72', -0.5); g.fillRect(-0.7, 38.5, 1.4, 2.2);
    g.fillStyle = steelBlade(g, k, c, -0.8, 0.8); g.fillRect(-0.75, -67.5, 1.5, 4.5);
    g.beginPath();
    if (type === 'spear') { g.moveTo(0, -84); g.quadraticCurveTo(1.9, -76, 1.5, -70.5); g.quadraticCurveTo(0.8, -68, 0, -67.2); g.quadraticCurveTo(-0.8, -68, -1.5, -70.5); g.quadraticCurveTo(-1.9, -76, 0, -84); }
    else { g.moveTo(0, -80); g.lineTo(0.9, -69); g.lineTo(2.6, -66.5); g.lineTo(0.6, -67.6); g.lineTo(-0.6, -67.6); g.lineTo(-2.6, -66.5); g.lineTo(-0.9, -69); }
    g.closePath(); g.fillStyle = steelBlade(g, k, c, -1.9, 1.9); g.fill();
    g.strokeStyle = 'rgba(255,230,200,0.5)'; g.lineWidth = 0.18; g.beginPath(); g.moveTo(0, -83); g.lineTo(0, -68.5); g.stroke();
  } else if (type === 'axe' || type === 'axes' || type === 'daneaxe' || type === 'hammer') {
    var dane = type === 'daneaxe', top = dane ? -58 : -32, bot = dane ? 24 : 6;
    shaft(g, k, top - 1.5, bot, 1.15);
    if (type === 'hammer') {
      g.fillStyle = steelBlade(g, k, c, -4, 4); g.fillRect(-4, top - 3, 8, 4.4);
      g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(-4, top + 0.6, 8, 0.8);
      return;
    }
    var s = dane ? 1.45 : 1;
    g.save(); g.translate(0, top); g.scale(s, s);
    g.beginPath();
    g.moveTo(-1.0, -2.4); g.lineTo(1.0, -2.4);
    g.quadraticCurveTo(3.4, -2.6, 5.6, -4.4);
    g.quadraticCurveTo(8.6, -1.5, 8.0, 6.2);
    g.quadraticCurveTo(5.8, 5.2, 4.6, 7.4);
    g.quadraticCurveTo(3.6, 3.2, 1.0, 1.9);
    g.lineTo(-1.0, 1.9); g.quadraticCurveTo(-2.0, 0, -1.0, -2.4); g.closePath();
    g.fillStyle = lg(g, 0, -4, 0, 7, k.kx < 0 ? [0, T(c, 0.45), 0.35, T(c, -0.1), 1, T(c, -0.7)] : [0, T(c, 0.1), 0.5, T(c, -0.3), 1, T(c, -0.65)]); g.fill();
    /* bevel along the cutting edge */
    g.beginPath(); g.moveTo(5.6, -4.4); g.quadraticCurveTo(8.6, -1.5, 8.0, 6.2); g.lineTo(7.1, 5.8); g.quadraticCurveTo(7.5, -0.8, 5.2, -3.4); g.closePath();
    g.fillStyle = 'rgba(235,240,245,0.55)'; g.fill();
    g.fillStyle = 'rgba(0,0,0,0.5)'; g.beginPath(); g.ellipse(0, -0.2, 0.8, 1.5, 0, 0, TAU); g.fill();
    g.restore();
  } else if (type === 'sword' || type === 'seax') {
    var sw = type === 'sword', bl = sw ? 42 : 19;
    g.fillStyle = T(k.pal.leather, -0.3); g.fillRect(-0.8, -1.8, 1.6, 4.2);
    g.fillStyle = T('#8a7a5a', -0.1);
    if (sw) { g.fillRect(-3.2, -3.0, 6.4, 1.2); g.beginPath(); g.ellipse(0, 3.6, 1.8, 1.3, 0, 0, TAU); g.fill(); }
    else g.fillRect(-1.4, -2.6, 2.8, 0.8);
    g.beginPath();
    if (sw) { g.moveTo(-1.5, -3); g.lineTo(1.5, -3); g.lineTo(1.2, -3 - bl + 3); g.lineTo(0, -3 - bl); g.lineTo(-1.2, -3 - bl + 3); }
    else { g.moveTo(-0.9, -2.6); g.lineTo(1.4, -2.6); g.lineTo(1.2, -2.6 - bl * 0.7); g.lineTo(-0.9, -2.6 - bl); }
    g.closePath(); g.fillStyle = steelBlade(g, k, c, -1.5, 1.5); g.fill();
    if (sw) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(-0.3, -3 - bl + 6, 0.6, bl - 7); }
  } else if (type === 'staff') {
    shaft(g, k, -60, 40, 1.4);
    g.fillStyle = cylG(g, -1.8, 1.8, k.pal.wood, k.kx, -0.3); g.beginPath(); g.ellipse(0, -61, 1.9, 2.6, 0, 0, TAU); g.fill();
    g.strokeStyle = T('#b8a070', 0); g.lineWidth = 0.4; for (var i = 0; i < 3; i++) { g.beginPath(); g.moveTo(-0.8, -55 + i * 1.2); g.lineTo(0.8, -55.4 + i * 1.2); g.stroke(); }
  }
}
function weaponBounds(type) {
  if (type === 'spear' || type === 'harpoon') return [-3, -86, 3, 42];
  if (type === 'daneaxe') return [-3, -66, 14, 26];
  if (type === 'axe' || type === 'axes' || type === 'hammer') return [-5, -38, 10, 8];
  if (type === 'sword') return [-4, -47, 4, 6];
  if (type === 'seax') return [-2, -23, 2, 4];
  if (type === 'staff') return [-3, -65, 3, 42];
  if (parts[type] && parts[type].bounds) return parts[type].bounds;
  return [-4, -30, 4, 6];
}
/* ---- small kit, registered as parts so later helpers can follow the same pattern */
function regBuiltin(name, fn, opts) { parts[name] = { fn: fn, attach: opts.attach, layer: opts.layer, bounds: opts.bounds, angle: opts.angle || 0, at: opts.at || [0, 0], user: false }; }
regBuiltin('quiver', function (g, k) {
  var c = k.pal.leather, R = k.rnd;
  for (var i = 0; i < 7; i++) { /* fletchings */
    var x = -1.6 + i * 0.55, h = 3 + R() * 1.6;
    g.fillStyle = T(i % 3 === 0 ? '#c9c2b2' : '#7d6d58', -0.1 - R() * 0.3);
    g.beginPath(); g.moveTo(x, -12.5); g.lineTo(x + 0.45, -12.5 - h); g.lineTo(x + 0.9, -12.5); g.closePath(); g.fill();
    g.fillStyle = T('#8a6a48', -0.3); g.fillRect(x + 0.35, -13.2, 0.2, 1.5);
  }
  g.beginPath(); g.moveTo(-2.6, -12.4); g.lineTo(2.6, -12.4); g.lineTo(2.1, 10); g.quadraticCurveTo(0, 11.4, -2.1, 10); g.closePath();
  g.fillStyle = cylG(g, -2.6, 2.6, c, k.kx, -0.15); g.fill();
  g.strokeStyle = T(c, -0.85, 0.8); g.lineWidth = 0.35;
  g.beginPath(); g.moveTo(-2.5, -11.0); g.lineTo(2.5, -11.0); g.moveTo(-2.3, 6); g.lineTo(2.3, 6); g.stroke();
  g.fillStyle = T(c, 0.45, 0.4); g.fillRect(-2.6, -12.6, 5.2, 0.4);
}, { attach: 'hip', layer: 'front', bounds: [-4, -18, 4, 12], angle: -0.42, at: [-5.5, -2] });
regBuiltin('pouch', function (g, k) {
  var c = k.pal.leather;
  g.beginPath(); g.moveTo(-1.8, 0); g.lineTo(1.8, 0); g.quadraticCurveTo(2.4, 3.6, 1.2, 4.6); g.lineTo(-1.2, 4.6); g.quadraticCurveTo(-2.4, 3.6, -1.8, 0); g.closePath();
  g.fillStyle = cylG(g, -2.2, 2.2, c, k.kx, -0.1); g.fill();
  g.beginPath(); g.moveTo(-1.9, -0.2); g.lineTo(1.9, -0.2); g.lineTo(1.6, 2.0); g.quadraticCurveTo(0, 2.6, -1.6, 2.0); g.closePath();
  g.fillStyle = T(c, -0.05); g.fill(); g.fillStyle = T('#a08860', 0.1); g.beginPath(); g.arc(0, 1.9, 0.35, 0, TAU); g.fill();
}, { attach: 'hip', layer: 'front', bounds: [-3, -1, 3, 6], at: [2.5, -3.8] });
regBuiltin('seax', function (g, k) {
  var c = k.pal.leather;
  g.beginPath(); g.moveTo(-8, -0.9); g.lineTo(4, -1.2); g.lineTo(4, 1.0); g.lineTo(-7, 1.0); g.quadraticCurveTo(-8.6, 0.6, -8, -0.9); g.closePath();
  g.fillStyle = lg(g, 0, -1.2, 0, 1, [0, T(c, 0.25), 1, T(c, -0.7)]); g.fill();
  g.fillStyle = T('#b9a77a', -0.1); for (var i = 0; i < 4; i++) { g.beginPath(); g.arc(-6 + i * 2.6, 0.6, 0.2, 0, TAU); g.fill(); }
  g.fillStyle = T('#5a3d26', -0.1); g.fillRect(4, -0.9, 4.6, 1.5);
  g.fillStyle = T('#b9a77a', 0.1); g.fillRect(4, -1.0, 0.6, 1.7);
}, { attach: 'hip', layer: 'front', bounds: [-9, -2, 9, 2], angle: -0.12, at: [-0.5, -1.4] });
regBuiltin('sword', function (g, k) { /* scabbard on the far hip, tip back */
  var c = k.pal.leather;
  g.fillStyle = lg(g, -1.3, 0, 1.3, 0, [0, T(c, 0.1), 0.5, T(c, -0.45), 1, T(c, -0.8)]);
  g.beginPath(); g.moveTo(-1.3, 0); g.lineTo(1.3, 0); g.lineTo(1.0, 36); g.lineTo(-1.0, 36); g.closePath(); g.fill();
  g.fillStyle = T('#8a7650', -0.2); g.fillRect(-1.2, 34.4, 2.4, 1.8);
  g.fillStyle = T('#5a3d26', -0.2); g.fillRect(-0.7, -5, 1.4, 5);
  g.fillStyle = T('#8a7a5a', 0.15); g.fillRect(-3, -0.6, 6, 1.1); g.beginPath(); g.ellipse(0, -5.6, 1.7, 1.2, 0, 0, TAU); g.fill();
}, { attach: 'hip', layer: 'behind', bounds: [-4, -8, 4, 38], angle: 0.55, at: [4, -5] });
regBuiltin('satchel', function (g, k) {
  var c = '#6b5b3e';
  g.beginPath(); g.moveTo(-3, 0); g.lineTo(3, 0); g.lineTo(3.2, 5); g.quadraticCurveTo(0, 6.2, -3.2, 5); g.closePath();
  g.fillStyle = cylG(g, -3.2, 3.2, c, k.kx, -0.2); g.fill(); g.fillStyle = T(c, 0.1); g.fillRect(-3, 0, 6, 2.2);
}, { attach: 'hip', layer: 'front', bounds: [-4, -1, 4, 7], at: [-3, -3] });
regBuiltin('horn', function (g, k) {
  g.beginPath(); g.moveTo(-3, 0); g.quadraticCurveTo(0, 3.5, 5, 1.2); g.lineTo(5, -0.6); g.quadraticCurveTo(0, 1.4, -3, -1.4); g.closePath();
  g.fillStyle = lg(g, -3, 0, 5, 0, [0, T('#d8c49a', 0.2), 1, T('#5a4630', -0.3)]); g.fill();
}, { attach: 'hip', layer: 'front', bounds: [-4, -2, 6, 4], at: [-6, -1] });
regBuiltin('lyre', function (g, k) {
  var c = k.pal.wood;
  g.lineWidth = 1.1; g.strokeStyle = T(c, -0.1);
  g.beginPath(); g.moveTo(-3, 9); g.lineTo(-3.4, -4); g.quadraticCurveTo(0, -7, 3.4, -4); g.lineTo(3, 9); g.closePath(); g.stroke();
  g.strokeStyle = 'rgba(220,210,180,0.5)'; g.lineWidth = 0.15; for (var i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i, -4.6); g.lineTo(i * 0.9, 8); g.stroke(); }
}, { attach: 'back', layer: 'behind', bounds: [-5, -8, 5, 11], angle: 0.5, at: [-8, 14] });
regBuiltin('pelt', function (g, k) {
  var c = '#4a3a2c', R = k.rnd;
  g.beginPath(); g.moveTo(-6, -1); g.quadraticCurveTo(0, -3, 6, -1);
  tuftEdge(g, [[6, -1], [7, 18], [0, 22], [-7, 18], [-6, -1]], R, 1.6, 0, 1); g.closePath();
  g.fillStyle = cylG(g, -7, 7, c, k.kx, -0.3); g.fill(); g.save(); g.clip(); furStrokes(g, k, c, -7, -2, 7, 22, 160, 0, 1, 2.4); g.restore();
}, { attach: 'back', layer: 'behind', bounds: [-9, -4, 9, 25], at: [-6, 2] });

/* ---------------------------------------------------------------- baking */
function bakePart(bounds, S, paint, post) {
  var x0 = bounds[0], y0 = bounds[1], x1 = bounds[2], y1 = bounds[3];
  var c = mk((x1 - x0) * S + 4, (y1 - y0) * S + 4), g = c.getContext('2d');
  g.setTransform(S, 0, 0, S, -x0 * S + 2, -y0 * S + 2);
  try { paint(g); } catch (e) { warn('paint' + e.message, 'part paint failed: ' + e.message); }
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (post) post(c, g, S);
  return { c: c, x: x0 - 2 / S, y: y0 - 2 / S, w: c.width / S, h: c.height / S };
}
var tmpC = null;
function tmpCanvas(w, h) { if (!tmpC || tmpC.width < w || tmpC.height < h) tmpC = mk(Math.max(w, tmpC ? tmpC.width : 0), Math.max(h, tmpC ? tmpC.height : 0)); var g = tmpC.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, w, h); return tmpC; }
/* post-processes for baked parts */
function postDark(a) { return function (c, g) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(6,10,20,' + a + ')'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'source-over'; }; }
function silhouette(p) { /* a soft dark copy of a baked part, used as a cast shadow */
  var c = mk(p.c.width, p.c.height), g = c.getContext('2d');
  g.drawImage(p.c, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = 'rgba(4,7,14,0.5)'; g.fillRect(0, 0, c.width, c.height);
  return { c: c, x: p.x, y: p.y, w: p.w, h: p.h };
}
function postFx(cfg, seed, dark) {
  return function (c, g, S) {
    if (dark) postDark(dark)(c, g);
    var fx = cfg.fx || {};
    if (fx.frost) { /* white crust on every upward-facing edge, plus rime specks */
      var t = tmpCanvas(c.width, c.height), tg = t.getContext('2d');
      tg.drawImage(c, 0, 0);
      tg.globalCompositeOperation = 'source-in'; tg.fillStyle = 'rgb(228,240,250)'; tg.fillRect(0, 0, c.width, c.height);
      tg.globalCompositeOperation = 'destination-out'; tg.drawImage(c, 0, Math.max(1, S * 0.7));
      tg.globalCompositeOperation = 'source-over';
      g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.8; g.drawImage(t, 0, 0, c.width, c.height, 0, 0, c.width, c.height);
      var R = rng(seed);
      g.globalAlpha = 1; g.fillStyle = 'rgba(215,232,245,0.35)';
      for (var i = 0; i < c.width * c.height / (S * S * 14); i++) g.fillRect(R() * c.width, R() * c.height, S * 0.35, S * 0.3);
      g.fillStyle = 'rgba(120,165,195,0.07)'; g.fillRect(0, 0, c.width, c.height);
      g.globalCompositeOperation = 'source-over';
    }
    if (fx.drowned) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(40,80,70,0.25)'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'source-over'; }
    if (fx.ash) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(70,66,62,0.3)'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'source-over'; }
  };
}
function getKit(u, S, kx) {
  var key = u.id + '|' + S.toFixed(3) + '|' + kx;
  var kit = kits[key]; if (kit) return kit;
  var cfg = u.cfg, B = u.B, seed = cfg.seed;
  var mkK = function (salt) { return { S: S, kx: kx, cfg: cfg, pal: u.pal, B: B, rnd: rng(seed * 31 + salt), tone: T, cyl: function (g, a, b, c, base) { return cylG(g, a, b, c, kx, base); } }; };
  var fx = function (salt, dark) { return postFx(cfg, seed + salt, dark); };
  kit = { S: S };
  kit.thigh = bakePart([-6, -4, 6, B.LT + 4], S, function (g) { pThigh(g, mkK(1)); }, fx(1));
  kit.thighF = bakePart([-6, -4, 6, B.LT + 4], S, function (g) { pThigh(g, mkK(1)); }, fx(1, 0.42));
  kit.shin = bakePart([-5, -4, 5, B.LS + 3], S, function (g) { pShin(g, mkK(2)); }, fx(2));
  kit.shinF = bakePart([-5, -4, 5, B.LS + 3], S, function (g) { pShin(g, mkK(2)); }, fx(2, 0.42));
  kit.foot = bakePart([-4, -3, 9, 5], S, function (g) { pFoot(g, mkK(3)); }, fx(3));
  kit.footF = bakePart([-4, -3, 9, 5], S, function (g) { pFoot(g, mkK(3)); }, fx(3, 0.42));
  kit.uarm = bakePart([-5.5, -5, 5.5, B.LU + 4], S, function (g) { pUArm(g, mkK(4)); }, fx(4));
  kit.uarmF = bakePart([-5.5, -5, 5.5, B.LU + 4], S, function (g) { pUArm(g, mkK(4)); }, fx(4, 0.42));
  kit.farm = bakePart([-4, -4, 4, B.LF + 6.5], S, function (g) { pFArm(g, mkK(5)); }, fx(5));
  kit.farmF = bakePart([-4, -4, 4, B.LF + 6.5], S, function (g) { pFArm(g, mkK(5)); }, fx(5, 0.42));
  kit.torso = bakePart([-B.shW - 3, -37, B.shW + 3, 6], S, function (g) { pTorso(g, mkK(6)); }, fx(6));
  kit.skirt = bakePart([-B.hipW - 6, -5, B.hipW + 6, 42], S, function (g) { pSkirt(g, mkK(7)); }, fx(7));
  kit.head = bakePart([-10, -23, 10, 8], S, function (g) { pHead(g, mkK(8)); }, fx(8));
  if (cfg.cloak.length && cfg.cloak.length !== 'none') kit.cloak = bakePart([-21, -4, 13, 64], S, function (g) { pCloak(g, mkK(9)); }, fx(9, 0.12));
  if (cfg.mantle.type && cfg.mantle.type !== 'none') kit.mantle = bakePart([-15, -7, 15, 16], S, function (g) { pMantle(g, mkK(10)); }, fx(10));
  if (cfg.shield.shape && cfg.shield.shape !== 'none') {
    var r = clamp(cfg.shield.size || 0.8, 0.5, 1) * 100 / 1.8 / 2;
    kit.shield = bakePart([-r * 0.6 - 3, -r - 2, r * 0.6 + 2, r + 2], S, function (g) { pShield(g, mkK(11)); }, cfg.fx.frost ? function (c, g, S2) { postFx(cfg, seed + 11)(c, g, S2); icicles(c, g, S2, r, seed); } : fx(11));
  }
  var wt = cfg.weapon.type;
  if (wt && wt !== 'none' && wt !== 'bow') kit.weapon = bakePart(weaponBounds(wt), S, function (g) { pWeapon(g, mkK(12), wt); }, fx(12));
  if (cfg.hair.style === 'braid') kit.braid = bakePart([-3, -2, 3, 34], S, function (g) { pBraid(g, mkK(13)); }, fx(13));
  kit.uarmS = silhouette(kit.uarm); kit.farmS = silhouette(kit.farm); kit.headS = silhouette(kit.head);
  if (kit.mantle) kit.mantleS = silhouette(kit.mantle);
  kit.extras = [];
  for (var i = 0; i < cfg.extras.length; i++) {
    var nm = cfg.extras[i], pd = parts[nm];
    if (!pd) { warn('extra' + nm, 'unknown extra "' + nm + '" on ' + u.id); continue; }
    (function (pd, nm, i) {
      kit.extras.push({ def: pd, img: bakePart(pd.bounds || [-6, -6, 6, 6], S, function (g) { pd.fn(g, mkK(20 + i)); }, fx(20 + i, pd.layer === 'behind' ? 0.25 : 0)) });
    })(pd, nm, i);
  }
  kits[key] = kit;
  return kit;
}
function icicles(c, g, S, r, seed) {
  var R = rng(seed + 99);
  g.setTransform(S, 0, 0, S, (r * 0.6 + 3) * S + 2, (r + 2) * S + 2);
  for (var i = 0; i < 9; i++) {
    var a = PI * (0.15 + i * 0.085), x = Math.cos(a) * r * 0.6, y = Math.sin(a) * r - 0.6, L = 1.4 + R() * 3.2;
    g.beginPath(); g.moveTo(x - 0.45, y); g.lineTo(x + 0.45, y); g.lineTo(x + 0.05, y + L); g.closePath();
    g.fillStyle = lg(g, x - 0.45, 0, x + 0.45, 0, [0, 'rgba(240,250,255,0.95)', 1, 'rgba(120,165,195,0.9)']); g.fill();
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
}
function pBraid(g, k) {
  var c = k.pal.hair, kx = k.kx;
  for (var i = 0; i < 9; i++) {
    var y = 1 + i * 3.1, w = 2.3 - i * 0.08;
    g.save(); g.translate(0, y); g.rotate(i % 2 ? 0.35 : -0.35);
    g.beginPath(); g.ellipse(0, 0, w * 0.75, 2.0, 0, 0, TAU);
    g.fillStyle = lg(g, -w, -2, w, 2, kx < 0 ? [0, T(c, 0.35), 0.5, T(c, -0.2), 1, T(c, -0.75)] : [0, T(c, -0.6), 0.5, T(c, -0.2), 1, T(c, 0.3)]); g.fill();
    g.strokeStyle = T(c, -0.85, 0.6); g.lineWidth = 0.22; g.stroke();
    g.restore();
  }
  g.fillStyle = T('#5a4030', -0.3); g.fillRect(-1.1, 28.6, 2.2, 1.1);
  g.beginPath(); g.moveTo(-1.2, 29.6); g.quadraticCurveTo(-1.8, 32, -0.6, 33.5); g.lineTo(1.0, 33.4); g.quadraticCurveTo(1.6, 31.5, 1.1, 29.6); g.closePath();
  g.fillStyle = T(c, -0.3); g.fill();
}

/* ---------------------------------------------------------------- posing */
var TIMING = { attack: { dur: 0.7, hit: 0.32 }, cast: { dur: 0.9, hit: 0.45 }, hit: { dur: 0.35 }, dead: { dur: 1.1 }, victory: { dur: 1.2 }, walk: { dur: 0.8, loop: true } };
var PKEYS = ['hx', 'hy', 'lean', 'head', 'nU', 'nF', 'fU', 'fF', 'wA', 'nFx', 'fFx', 'nFy', 'fFy', 'footA', 'wDrop', 'shFlat', 'dark', 'draw', 'nock', 'wHide', 'glow', 'shA', 'cl'];
function idlePose(u, time) {
  var s = u.cfg.seed % 100 / 100 * TAU, br = Math.sin(time * 1.55 + s), sw = Math.sin(time * 0.55 + s * 1.3), a = u.cfg.attack;
  var P = {
    hx: sw * 0.35, hy: -47.2 + br * 0.22, lean: 0.05 + br * 0.008 + sw * 0.01, head: -0.02 + Math.sin(time * 0.7 + s) * 0.03,
    nU: 0.02 + br * 0.025, nF: -0.62 - br * 0.03, fU: -0.3, fF: -1.22 + br * 0.02,
    wA: 0.07 + sw * 0.015, nFx: -8.6, fFx: 9.6, nFy: 0, fFy: 0, footA: 0, wDrop: 0, shFlat: 0, dark: 0, draw: 0, nock: 0, wHide: 0, glow: 0, shA: 0,
    cl: Math.sin(time * 1.1 + s) * 0.03 + Math.sin(time * 2.3 + s * 2) * 0.012
  };
  if (a === 'chop' || a === 'throw') { P.nU = -0.08 + br * 0.02; P.nF = -0.75; P.wA = 0.85 + sw * 0.03; }
  if (u.cfg.fx.eyeGlow) { P.lean += 0.06; P.head += 0.06; }
  if (a === 'bow') { P.fU = -0.22; P.fF = -0.45; P.wA = 0.42 + sw * 0.02; P.nU = 0.1 + br * 0.02; P.nF = -0.3; P.lean = 0.03 + br * 0.008; }
  if (a === 'cast') { P.nU = -0.1; P.nF = -0.6; P.wA = 0.05; }
  if (!u.kitShield && a !== 'bow') { P.fU = -0.05; P.fF = -0.35; }
  return P;
}
function attackKeys(a, hasShield) {
  var H = TIMING.attack.hit;
  if (a === 'thrust') return [
    [0, {}],
    [0.2, { lean: -0.1, hx: -2.5, hy: -46.4, nU: 0.78, nF: -1.95, wA: 1.42, fU: -0.55, fF: -1.0, head: 0.06, nFx: -9.8 }, 'o'],
    [H, { lean: 0.3, hx: 5, hy: -45, nU: -1.42, nF: -0.06, wA: 1.56, fU: -0.12, fF: -1.25, head: 0.14, nFx: -7.4, fFx: 15.5 }, 'i'],
    [0.44, { lean: 0.27, hx: 4.4, hy: -45.2, nU: -1.3, nF: -0.18, wA: 1.52, fU: -0.15, fF: -1.25, head: 0.12, nFx: -7.6, fFx: 15.5 }, 'o'],
    [0.7, {}, 's']];
  if (a === 'bow') return [
    [0, {}],
    [0.1, { fU: -1.5, fF: -0.04, wA: 0.06, nock: 1, draw: 0.1, lean: 0.0, head: 0.04 }, 'o'],
    [0.29, { fU: -1.53, fF: -0.02, wA: 0.04, nock: 1, draw: 1, lean: -0.05, head: 0.1, hx: -1 }, 's'],
    [H, { fU: -1.53, fF: -0.02, wA: 0.04, nock: 1, draw: 0, lean: -0.06, head: 0.1, hx: -1.2 }, 'i'],
    [0.42, { fU: -1.45, fF: -0.06, wA: 0.06, nock: 0, draw: 0, lean: -0.04, head: 0.08, nU: 1.35, nF: -1.8 }, 'o'],
    [0.7, {}, 's']];
  if (a === 'throw') return [
    [0, {}],
    [0.2, { lean: -0.16, hx: -2.5, nU: 2.0, nF: -1.4, wA: -0.5, fU: -1.2, fF: -0.4, head: 0.05 }, 'o'],
    [H, { lean: 0.32, hx: 4, hy: -45.4, nU: -1.25, nF: -0.2, wA: 1.9, fU: -0.4, fF: -0.8, fFx: 15, wHide: 1 }, 'i'],
    [0.55, { lean: 0.15, nU: -0.6, nF: -0.5, wHide: 1 }, 'o'],
    [0.7, {}, 's']];
  if (a === 'cast') return [
    [0, {}],
    [0.25, { lean: -0.08, nU: 2.7, nF: -0.35, wA: 0.0, head: -0.15, glow: 0.5 }, 'o'],
    [0.45, { lean: 0.12, nU: 2.9, nF: -0.2, wA: 0.15, head: -0.1, glow: 1 }, 'i'],
    [0.62, { lean: 0.08, nU: 2.6, nF: -0.4, glow: 0.4 }, 'o'],
    [0.9, {}, 's']];
  /* chop */
  return [
    [0, {}],
    [0.2, { lean: -0.15, hx: -2.2, hy: -46.6, nU: 2.6, nF: -0.55, wA: -0.75, head: -0.06, fU: -0.6, fF: -1.05, nFx: -9.6 }, 'o'],
    [H, { lean: 0.38, hx: 4.5, hy: -44.6, nU: -0.95, nF: -0.38, wA: 2.25, head: 0.16, fU: -0.12, fF: -1.35, fFx: 15, nFx: -7.6 }, 'i'],
    [0.44, { lean: 0.33, hx: 4, hy: -44.8, nU: -0.82, nF: -0.45, wA: 2.15, head: 0.14, fU: -0.15, fF: -1.3, fFx: 15, nFx: -7.6 }, 'o'],
    [0.7, {}, 's']];
}
function otherKeys(pose, u) {
  var bow = u.cfg.attack === 'bow';
  if (pose === 'hit') return [[0, {}], [0.06, { lean: -0.3, head: -0.35, hx: -4.2, hy: -46.4, nU: 0.42, nF: -0.9, fU: bow ? -0.6 : -0.95, fF: bow ? -0.4 : -1.55, nFx: -10.2, fFx: 8.4 }, 'o'], [0.35, {}, 's']];
  if (pose === 'victory') return [[0, {}],
    [0.35, bow ? { fU: 2.95, fF: -0.15, wA: 0.05, nU: 0.1, nF: -0.4, lean: -0.05, head: -0.18 } : { nU: 3.05, nF: -0.22, wA: 0.18, lean: -0.06, head: -0.2, fU: -0.15, fF: -0.95 }, 'o'],
    [0.55, bow ? { fU: 2.85, fF: -0.2, wA: 0.08, nU: 0.1, nF: -0.4, lean: -0.04, head: -0.16 } : { nU: 2.95, nF: -0.28, wA: 0.22, lean: -0.05, head: -0.18, fU: -0.15, fF: -0.95 }, 's'],
    [1.2, bow ? { fU: 2.85, fF: -0.2, wA: 0.08, nU: 0.1, nF: -0.4, lean: -0.04, head: -0.16 } : { nU: 2.95, nF: -0.28, wA: 0.22, lean: -0.05, head: -0.18, fU: -0.15, fF: -0.95 }, 's']];
  if (pose === 'dead') {
    var lie = { lean: -1.5, hx: -8, hy: -8.2, head: -0.12, nU: 1.2, nF: 0.15, fU: 0.95, fF: 0.6, nFx: 27, fFx: 33, nFy: -2.0, fFy: -1.2, footA: -1.25, wDrop: 1, shFlat: 1, dark: 0.32, cl: 0, wA: 1.62 };
    return [[0, {}],
      [0.28, { lean: 0.36, head: 0.45, hy: -37, hx: 1, nU: 0.25, nF: -0.2, fU: 0.05, fF: -0.4, nFx: -7, fFx: 9, wDrop: 0.15 }, 'o'],
      [0.62, { lean: -0.85, hx: -5.5, hy: -21, head: -0.35, nU: 1.6, nF: -0.2, fU: 1.0, fF: -0.3, nFx: 4, fFx: 13, nFy: -1, fFy: 0, footA: -0.5, wDrop: 0.6, shFlat: 0.5, dark: 0.15 }, 'i'],
      [0.85, lie, 'o'],
      [0.95, { lean: -1.44, hx: -8, hy: -9.2, head: -0.18, nU: 1.15, nF: 0.15, fU: 0.95, fF: 0.6, nFx: 27, fFx: 33, nFy: -2.0, fFy: -1.2, footA: -1.2, wDrop: 1, shFlat: 1, dark: 0.3, cl: 0, wA: 1.62 }, 'o'],
      [1.1, lie, 's']];
  }
  return null;
}
var EASE = { o: eOut, i: eIn, s: sm };
/* A walking step that loops: t runs 0..TIMING.walk.dur and round again. The foot that swings forward lifts,
   the hips sink a little when the legs are apart, and the arms swing against the legs. */
function walkPose(u, t, time) {
  var P = idlePose(u, time), ph = (t / TIMING.walk.dur) * TAU, c = Math.cos(ph), sn = Math.sin(ph), st = 10.5;
  P.nFx = -st * c; P.fFx = st * c;
  P.nFy = sn > 0 ? -3.4 * sn : 0; P.fFy = sn < 0 ? 3.4 * sn : 0;
  P.hy = -47.0 + 1.3 * Math.abs(c); P.hx = 0.5 * sn;
  P.lean += 0.07; P.head += 0.02;
  P.nU += 0.11 * c; P.fU -= 0.13 * c;
  return P;
}
function samplePose(u, pose, t, time) {
  if (pose === 'walk') return walkPose(u, t || 0, time);
  var I = idlePose(u, time);
  var keys = pose === 'attack' || pose === 'cast' ? attackKeys(pose === 'cast' ? 'cast' : u.cfg.attack, !!u.kitShield) : otherKeys(pose, u);
  if (!keys) return I;
  var dur = keys[keys.length - 1][0]; t = clamp(t || 0, 0, dur);
  var i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  var A = keys[i], Bk = keys[i + 1], span = Bk[0] - A[0], kk = span > 0 ? (EASE[Bk[2]] || sm)((t - A[0]) / span) : 1;
  var P = {};
  for (var j = 0; j < PKEYS.length; j++) {
    var n = PKEYS[j], a = A[1][n], b = Bk[1][n];
    if (a == null) a = I[n]; if (b == null) b = I[n];
    P[n] = lerp(a, b, kk);
    /* keep breathing alive on top of held poses */
    if (n === 'hy' && A[1][n] != null) P[n] += (I.hy + 47.2) * 0.6;
  }
  if (pose === 'dead' && t >= dur) { P.cl = 0; }
  return P;
}

/* ---------------------------------------------------------------- skeleton */
function ik(ax, ay, bx, by, l1, l2, bend) {
  var dx = bx - ax, dy = by - ay, d = Math.sqrt(dx * dx + dy * dy);
  d = clamp(d, Math.abs(l1 - l2) + 0.01, l1 + l2 - 0.01);
  var a = Math.atan2(dy, dx), c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
  var ang = a + bend * Math.acos(c);
  return [ax + Math.cos(ang) * l1, ay + Math.sin(ang) * l1];
}
function boneAng(x0, y0, x1, y1) { return Math.atan2(-(x1 - x0), y1 - y0); }
function dirOf(a) { return [-Math.sin(a), Math.cos(a)]; }
function skeleton(u, P) {
  var B = u.B, S = {};
  P.hy += -1.6 * clamp((-P.hy - 10) / 30, 0, 1);
  var ca = Math.cos(P.lean), sa = Math.sin(P.lean);
  function tp(lx, ly) { return [P.hx + lx * ca - ly * sa, P.hy + lx * sa + ly * ca]; }
  S.tp = tp; S.pel = [P.hx, P.hy];
  S.neck = tp(0.6, -33.6); S.nSh = tp(-B.shW * 0.3, -28.4); S.fSh = tp(B.shW * 0.42, -28.8);
  S.cloakAt = tp(-0.5, -33.0);
  var hl = P.lean * 0.35, hc = Math.cos(hl), hs = Math.sin(hl);
  S.nHip = [P.hx - 2.6 * hc - 1.5 * hs, P.hy - 2.6 * hs + 1.5 * hc];
  S.fHip = [P.hx + 2.6 * hc - 1.5 * hs, P.hy + 2.6 * hs + 1.5 * hc];
  S.hipAng = hl;
  /* legs */
  var ankY = -3.8;
  S.nAnk = [P.nFx, ankY + P.nFy]; S.fAnk = [P.fFx, ankY + P.fFy];
  S.nKnee = ik(S.nHip[0], S.nHip[1], S.nAnk[0], S.nAnk[1], B.LT, B.LS, -1);
  S.fKnee = ik(S.fHip[0], S.fHip[1], S.fAnk[0], S.fAnk[1], B.LT, B.LS, -1);
  /* arms (forward kinematics, with an IK option for the bow hand) */
  function arm(sh, U, F) { var d1 = dirOf(U), el = [sh[0] + d1[0] * B.LU, sh[1] + d1[1] * B.LU], d2 = dirOf(U + F), ha = [el[0] + d2[0] * (B.LF + 2.3), el[1] + d2[1] * (B.LF + 2.3)]; return { sh: sh, el: el, hand: ha, u: U, f: U + F }; }
  S.far = arm(S.fSh, P.fU, P.fF);
  S.near = arm(S.nSh, P.nU, P.nF);
  /* head transform */
  S.headAng = P.lean + P.head;
  var hca = Math.cos(S.headAng), hsa = Math.sin(S.headAng), hS = B.headS;
  S.hp = function (lx, ly) { return [S.neck[0] + (lx * hca - ly * hsa) * hS, S.neck[1] + (lx * hsa + ly * hca) * hS]; };
  if (u.cfg.attack === 'bow') {
    /* the bow: grip at the far hand; string nock point toward the archer */
    var bA = P.wA, g = S.far.hand, perp = [-Math.cos(bA), -Math.sin(bA)];
    var brace = 4.2, restN = [g[0] + perp[0] * brace, g[1] + perp[1] * brace];
    var jaw = S.hp(3.0, -7.4);
    var full = [g[0] + perp[0] * 33, g[1] + perp[1] * 33];
    var drawPt = [lerp(restN[0], lerp(full[0], jaw[0], 0.6), P.draw), lerp(restN[1], lerp(full[1], jaw[1], 0.6), P.draw)];
    S.nockPt = drawPt; S.bowGrip = g; S.bowPerp = perp;
    if (P.nock > 0.001) {
      var tgt = [lerp(S.near.hand[0], drawPt[0], P.nock), lerp(S.near.hand[1], drawPt[1], P.nock)];
      var el = ik(S.nSh[0], S.nSh[1], tgt[0], tgt[1], B.LU, B.LF + 2.3, 1);
      var U = boneAng(S.nSh[0], S.nSh[1], el[0], el[1]), F = boneAng(el[0], el[1], tgt[0], tgt[1]);
      S.near = { sh: S.nSh, el: el, hand: tgt, u: U, f: F };
    }
  }
  return S;
}

/* ---------------------------------------------------------------- figure render */
var work = null, workB = null;
function ensureWork(w, h) {
  if (!work || work.width < w || work.height < h) {
    var W = Math.max(w, work ? work.width : 0, 64), H = Math.max(h, work ? work.height : 0, 64);
    work = mk(W, H); workB = mk(W, H);
  }
}
function put(g, p, x, y, a, sx, sy) {
  if (!p) return;
  g.save(); g.translate(x, y); if (a) g.rotate(a); if (sx != null) g.scale(sx, sy == null ? 1 : sy);
  g.drawImage(p.c, p.x, p.y, p.w, p.h); g.restore();
}
function drawBow(g, u, S, P, kx) {
  var gp = S.far.hand, a = P.wA, L = 40, d = P.draw, tip = 3.0 + d * 5.0, Ly = L * (1 - 0.05 * d), wood = u.pal.wood;
  g.save(); g.translate(gp[0], gp[1]); g.rotate(a);
  g.lineCap = 'round';
  for (var s = -1; s <= 1; s += 2) {
    g.strokeStyle = T(wood, -0.35); g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(0, s * 1.5); g.quadraticCurveTo(1.8 + d * 2.2, s * Ly * 0.5, -tip, s * Ly); g.stroke();
    g.strokeStyle = T(wood, 0.3, 0.8); g.lineWidth = 0.45;
    g.beginPath(); g.moveTo(kx < 0 ? -0.4 : 0.4, s * 1.5); g.quadraticCurveTo(1.4 + d * 2.2, s * Ly * 0.5, -tip - 0.2, s * Ly); g.stroke();
  }
  g.fillStyle = T(u.pal.leather, -0.2); g.fillRect(-0.95, -3, 1.9, 6);
  g.restore();
  /* string, through the nock point */
  var ca = Math.cos(a), sa = Math.sin(a);
  function w(lx, ly) { return [gp[0] + lx * ca - ly * sa, gp[1] + lx * sa + ly * ca]; }
  var t1 = w(-tip, -Ly), t2 = w(-tip, Ly), np = (P.nock > 0.5 || d > 0.02) ? S.nockPt : w(-tip, 0);
  g.strokeStyle = 'rgba(205,200,185,0.85)'; g.lineWidth = 0.28;
  g.beginPath(); g.moveTo(t1[0], t1[1]); g.lineTo(np[0], np[1]); g.lineTo(t2[0], t2[1]); g.stroke();
  /* nocked arrow until it is loosed */
  if (P.nock > 0.6 && (P.draw > 0.05 || P.nock > 0.95) && !(P.draw < 0.5 && P._loosed)) {
    var dx = gp[0] - np[0], dy = gp[1] - np[1], l = Math.sqrt(dx * dx + dy * dy) || 1, ux = dx / l, uy = dy / l, AL = 42;
    var hx2 = np[0] + ux * AL, hy2 = np[1] + uy * AL;
    g.strokeStyle = T('#8b6a45', -0.1); g.lineWidth = 0.5; g.beginPath(); g.moveTo(np[0], np[1]); g.lineTo(hx2, hy2); g.stroke();
    g.fillStyle = T('#9aa2aa', 0.1); g.beginPath(); g.moveTo(hx2 + ux * 2.6, hy2 + uy * 2.6); g.lineTo(hx2 - uy * 0.8, hy2 + ux * 0.8); g.lineTo(hx2 + uy * 0.8, hy2 - ux * 0.8); g.closePath(); g.fill();
    g.fillStyle = 'rgba(200,190,170,0.85)';
    g.beginPath(); g.moveTo(np[0] + ux * 1, np[1] + uy * 1); g.lineTo(np[0] + ux * 5 - uy * 1.1, np[1] + uy * 5 + ux * 1.1); g.lineTo(np[0] + ux * 5.5, np[1] + uy * 5.5); g.closePath(); g.fill();
  }
}
function renderFigure(u, P, S, kit, g, kx, opt) {
  var cfg = u.cfg, B = u.B, t = 0;
  opt = opt || {};
  /* cloak */
  if (kit.cloak) { g.save(); g.translate(S.cloakAt[0], S.cloakAt[1]); g.rotate(P.lean * 0.55 + P.cl); g.transform(1, 0, P.cl * 1.5 - P.lean * 0.15, 1, 0, 0); g.drawImage(kit.cloak.c, kit.cloak.x, kit.cloak.y, kit.cloak.w, kit.cloak.h); g.restore(); }
  var i, e;
  for (i = 0; i < kit.extras.length; i++) { e = kit.extras[i]; if (e.def.attach === 'back') { var bp = S.tp(e.def.at[0], -33 + e.def.at[1]); put(g, e.img, bp[0], bp[1], P.lean + e.def.angle); } }
  /* far leg */
  put(g, kit.thighF, S.fHip[0], S.fHip[1], boneAng(S.fHip[0], S.fHip[1], S.fKnee[0], S.fKnee[1]));
  put(g, kit.shinF, S.fKnee[0], S.fKnee[1], boneAng(S.fKnee[0], S.fKnee[1], S.fAnk[0], S.fAnk[1]));
  put(g, kit.footF, S.fAnk[0], S.fAnk[1], P.footA);
  /* far arm (shield / bow arm) */
  if (!opt.noArms) {
    put(g, kit.uarmF, S.far.sh[0], S.far.sh[1], S.far.u);
    put(g, kit.farmF, S.far.el[0], S.far.el[1], S.far.f);
  }
  for (i = 0; i < kit.extras.length; i++) { e = kit.extras[i]; if (e.def.attach === 'hip' && e.def.layer === 'behind') { var hp = S.tp(e.def.at[0], e.def.at[1]); put(g, e.img, hp[0], hp[1], P.lean * 0.4 + e.def.angle); } }
  /* near leg */
  put(g, kit.thigh, S.nHip[0], S.nHip[1], boneAng(S.nHip[0], S.nHip[1], S.nKnee[0], S.nKnee[1]));
  put(g, kit.shin, S.nKnee[0], S.nKnee[1], boneAng(S.nKnee[0], S.nKnee[1], S.nAnk[0], S.nAnk[1]));
  put(g, kit.foot, S.nAnk[0], S.nAnk[1], P.footA);
  /* body */
  put(g, kit.skirt, S.pel[0], S.pel[1], S.hipAng + P.cl * 0.4);
  put(g, kit.torso, S.pel[0], S.pel[1], P.lean);
  for (i = 0; i < kit.extras.length; i++) { e = kit.extras[i]; if (e.def.attach === 'hip' && e.def.layer !== 'behind') { var fp = S.tp(e.def.at[0], e.def.at[1]); put(g, e.img, fp[0], fp[1], P.lean * 0.5 + e.def.angle + P.cl * 0.5); } }
  if (kit.braid) { var ba = S.hp(-3.9, -9.6); put(g, kit.braid, ba[0], ba[1], P.lean * 0.4 - P.cl * 2.0 + 0.18); }
  var so = kx < 0 ? 1 : -1; /* cast shadows fall away from the key light (screen right) */
  put(g, kit.headS, S.neck[0] + so * 0.5, S.neck[1] + 1.4, S.headAng);
  put(g, kit.head, S.neck[0], S.neck[1], S.headAng);
  if (kit.mantle) { put(g, kit.mantleS, S.neck[0] - 0.4 + so * 0.6, S.neck[1] + 1.6, P.lean); put(g, kit.mantle, S.neck[0] - 0.4, S.neck[1] + 0.6, P.lean); }
  for (i = 0; i < kit.extras.length; i++) { e = kit.extras[i]; if (e.def.attach === 'head') put(g, e.img, S.neck[0], S.neck[1], S.headAng); if (e.def.attach === 'front') { var cp = S.tp(e.def.at[0], -33 + e.def.at[1]); put(g, e.img, cp[0], cp[1], P.lean + e.def.angle); } }
  if (opt.noArms) return;
  /* shield on the far hand */
  if (kit.shield) {
    var sh = S.far.hand, flat = P.shFlat;
    if (flat > 0) { put(g, kit.shield, lerp(sh[0] + 2.5, S.pel[0] + 20, flat), lerp(sh[1], -3.2, flat), P.shA * (1 - flat) + flat * 1.45, 1, 1 - flat * 0.55); }
    else put(g, kit.shield, sh[0] + 2.4, sh[1] - 0.6, P.shA + S.far.f * 0.05 + 0.03);
  }
  if (cfg.attack === 'bow') drawBow(g, u, S, P, kx);
  /* second axe in the far hand (dual wield, no shield) */
  if (cfg.weapon.type === 'axes' && kit.weapon && !kit.shield) put(g, kit.weapon, S.far.hand[0], S.far.hand[1], S.far.f + 1.9);
  /* main weapon in the near hand */
  if (kit.weapon && P.wHide < 0.5) {
    var hd = S.near.hand, wa = P.wA, d = P.wDrop;
    if (d > 0) {
      var restX = S.pel[0] + (cfg.weapon.type === 'spear' ? -22 : 10), restY = -1.6, ra = cfg.weapon.type === 'spear' || cfg.weapon.type === 'staff' ? -PI / 2 + 0.03 : PI / 2 + 0.25;
      put(g, kit.weapon, lerp(hd[0], restX, d), lerp(hd[1], restY, eIn(d)), lerp(wa, ra, d));
    } else put(g, kit.weapon, hd[0], hd[1], wa);
  }
  /* near arm, with its cast shadow on the body */
  put(g, kit.uarmS, S.near.sh[0] + so * 1.1, S.near.sh[1] + 0.8, S.near.u);
  put(g, kit.farmS, S.near.el[0] + so * 1.1, S.near.el[1] + 0.8, S.near.f);
  put(g, kit.uarm, S.near.sh[0], S.near.sh[1], S.near.u);
  put(g, kit.farm, S.near.el[0], S.near.el[1], S.near.f);
}
function figureBounds(u, S, P, kit) {
  var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  function add(p, r) { r = r || 0; if (p[0] - r < x0) x0 = p[0] - r; if (p[0] + r > x1) x1 = p[0] + r; if (p[1] - r < y0) y0 = p[1] - r; if (p[1] + r > y1) y1 = p[1] + r; }
  add(S.neck, 23); add(S.pel, 14); add(S.nAnk, 9); add(S.fAnk, 9); add(S.nKnee, 6); add(S.fKnee, 6);
  add(S.near.hand, 7); add(S.far.hand, 7); add(S.near.el, 7); add(S.far.el, 7);
  if (kit.cloak) { add(S.cloakAt, 24); add([S.cloakAt[0] - 14, S.cloakAt[1] + 62], 8); add([S.cloakAt[0] + 10, S.cloakAt[1] + 60], 8); }
  if (kit.shield) add(S.far.hand, 30);
  if (u.cfg.attack === 'bow') { add(S.far.hand, 45); }
  if (kit.weapon) {
    var wb = weaponBounds(u.cfg.weapon.type), a = P.wA, hd = S.near.hand, d = P.wDrop;
    if (d > 0) { add([S.pel[0] - 70, -6]); add([S.pel[0] + 70, 0]); add(hd, 40); }
    var pts = [[wb[0], wb[1]], [wb[2], wb[1]], [wb[0], wb[3]], [wb[2], wb[3]]], ca = Math.cos(a), sa = Math.sin(a);
    for (var i = 0; i < 4; i++) add([hd[0] + pts[i][0] * ca - pts[i][1] * sa, hd[1] + pts[i][0] * sa + pts[i][1] * ca], 3);
    if (u.cfg.weapon.type === 'axes') add(S.far.hand, 40);
  }
  add([0, 6]); add([0, -104 * (u.B.headS)]);
  return [x0 - 4, y0 - 4, x1 + 4, y1 + 4];
}
function quantS(s) { return Math.pow(2, Math.round(Math.log(s) / Math.LN2 * 6) / 6); }

/* sprites for ground shadow, haze, mist and glow */
var spr = {};
function sprite(name) {
  if (spr[name]) return spr[name];
  var c, g;
  if (name === 'shadow' || name === 'haze') {
    c = mk(256, 64); g = c.getContext('2d'); g.setTransform(1, 0, 0, 0.25, 0, 0);
    var st = name === 'shadow' ? [0, 'rgba(0,0,0,0.62)', 0.45, 'rgba(0,0,0,0.38)', 1, 'rgba(0,0,0,0)'] : [0, 'rgba(150,166,188,0.55)', 0.5, 'rgba(140,156,178,0.25)', 1, 'rgba(140,156,178,0)'];
    g.fillStyle = rg(g, 128, 128, 0, 128, 128, 128, st); g.fillRect(0, 0, 256, 256);
  } else {
    c = mk(64, 64); g = c.getContext('2d');
    var col = name === 'mist' ? '220,230,240' : name.slice(5);
    g.fillStyle = rg(g, 32, 32, 0, 32, 32, 32, [0, 'rgba(' + col + ',0.9)', 0.35, 'rgba(' + col + ',0.35)', 1, 'rgba(' + col + ',0)']); g.fillRect(0, 0, 64, 64);
  }
  return (spr[name] = c);
}

/* ---------------------------------------------------------------- main draw */
function resolve(id) {
  var u = units[id];
  if (!u) { warn('id:' + id, 'unknown unit id "' + id + '", drawing a plain figure'); u = units.__fallback || (units.__fallback = build('__fallback', { torso: { tunic: '#3a3d42' }, skin: '#5a5450', hair: 'none', beard: 'none' })); }
  return u;
}
function drawUnit(ctx, id, o) {
  o = o || {};
  var u = resolve(id), dpr = dprNow(), facing = o.facing === -1 ? -1 : 1, kx = facing === 1 ? -1 : 1;
  var h = +o.h > 0 ? +o.h : 150, Sc = h * u.cfg.heightScale / 100, Sp = Sc * dpr;
  var pose = TIMING[o.pose] || o.pose === 'idle' ? o.pose : 'idle', t = +o.t || 0, time = +o.time || 0;
  var kit = getKit(u, quantS(Sp), kx);
  var P = samplePose(u, pose, t, time);
  if (pose === 'attack' && u.cfg.attack === 'bow' && t >= TIMING.attack.hit) P._loosed = true;
  var S = skeleton(u, P);
  var b = figureBounds(u, S, P, kit);
  var fx0 = facing === 1 ? b[0] : -b[2], fx1 = facing === 1 ? b[2] : -b[0];
  var pad = 3, sw = Math.ceil((fx1 - fx0) * Sp) + pad * 2, sh = Math.ceil((b[3] - b[1]) * Sp) + pad * 2;
  if (sw > 4096 || sh > 4096) { sw = Math.min(sw, 4096); sh = Math.min(sh, 4096); }
  ensureWork(sw, sh);
  var g = work.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  g.clearRect(0, 0, sw + 2, sh + 2);
  g.setTransform(Sp * facing, 0, 0, Sp, -fx0 * Sp + pad, -b[1] * Sp + pad);
  renderFigure(u, P, S, kit, g, kx);
  g.setTransform(1, 0, 0, 1, 0, 0);
  lightPass(g, sw, sh, Sp, P, o);
  /* ground: contact shadow and haze */
  var a = o.alpha == null ? 1 : clamp(+o.alpha, 0, 1);
  if (a <= 0) return;
  var x = +o.x || 0, y = +o.y || 0;
  ctx.save();
  ctx.globalAlpha = a;
  var lying = P.wDrop > 0.5 ? 1.7 : 1;
  var shW = 44 * Sc * lying * (u.B.b), shH = 9 * Sc;
  var scx = x + facing * (P.hx * 0.5 + (P.nFx + P.fFx) * 0.25) * Sc;
  ctx.drawImage(sprite('shadow'), scx - shW / 2, y - shH / 2, shW, shH);
  ctx.drawImage(work, 0, 0, sw, sh, x + fx0 * Sc - pad / dpr, y + b[1] * Sc - pad / dpr, sw / dpr, sh / dpr);
  /* haze around the feet (o.bare leaves out the haze, breath and sparks: for figures baked small and drawn in crowds) */
  if (!o.bare) { ctx.globalAlpha = a * 0.55; ctx.drawImage(sprite('haze'), scx - shW * 0.75, y - shH * 1.1, shW * 1.5, shH * 1.6); }
  /* eye glow and breath */
  var fx = u.cfg.fx || {};
  function W(p) { return [x + facing * p[0] * Sc, y + p[1] * Sc]; }
  if (fx.eyeGlow && P.dark < 0.25) {
    var e = W(S.hp(3.85, -11.3)), fl = 0.75 + 0.25 * Math.sin(time * 7.3 + u.cfg.seed) * Math.sin(time * 3.1);
    var gc = hx(fx.eyeGlow);
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a * 0.75 * fl;
    var gr = 3.2 * Sc; ctx.drawImage(sprite('glow:' + gc[0] + ',' + gc[1] + ',' + gc[2]), e[0] - gr, e[1] - gr, gr * 2, gr * 2);
    ctx.globalAlpha = a * fl; gr = 0.9 * Sc; ctx.drawImage(sprite('glow:' + gc[0] + ',' + gc[1] + ',' + gc[2]), e[0] - gr, e[1] - gr, gr * 2, gr * 2);
    ctx.globalCompositeOperation = 'source-over';
  }
  var br = fx.breath == null ? 0.35 : +fx.breath;
  if (br > 0 && P.dark < 0.2 && !o.bare) {
    var m = W(S.hp(6.4, -7.8));
    for (var i = 0; i < 2; i++) {
      var ph = (time * 0.42 + i * 0.5 + (u.cfg.seed % 7) * 0.1) % 1;
      var r = (1.5 + ph * 6) * Sc, al = Math.sin(ph * PI) * 0.22 * br * (1 - ph * 0.5);
      ctx.globalAlpha = a * al;
      ctx.drawImage(sprite('mist'), m[0] + facing * (1 + ph * 7) * Sc - r, m[1] - (ph * 4) * Sc - r * 0.7, r * 2, r * 1.4);
    }
  }
  if (P.glow > 0.02) {
    var hpnt = W(S.near.hand), ac = u.pal.accent, gr2 = (6 + P.glow * 8) * Sc;
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a * P.glow * 0.9;
    ctx.drawImage(sprite('glow:' + (ac[0] | 0) + ',' + (ac[1] | 0) + ',' + (ac[2] | 0)), hpnt[0] - gr2, hpnt[1] - gr2, gr2 * 2, gr2 * 2);
    ctx.globalCompositeOperation = 'source-over';
  }
  if ((fx.sparks || fx.ash) && !o.bare) {
    ctx.globalCompositeOperation = 'lighter';
    for (var s = 0; s < 5; s++) {
      var sp = (time * 0.3 + s * 0.21) % 1, sxp = Math.sin(s * 12.9 + time * 0.7) * 12, sy = -20 - sp * 70;
      ctx.globalAlpha = a * Math.sin(sp * PI) * 0.8; ctx.fillStyle = '#ffb060';
      var pp = W([sxp, sy]); ctx.fillRect(pp[0], pp[1], 0.6 * Sc + 0.5, 0.6 * Sc + 0.5);
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();
}
/* the figure-level light: cool rim on right-hand edges, warm key on upper-left edges,
   a slow value falloff toward the feet, then status overlays */
function lightPass(g, sw, sh, Sp, P, o) {
  var B2 = workB.getContext('2d');
  function edge(dx, dy, fill, alpha) {
    B2.setTransform(1, 0, 0, 1, 0, 0); B2.globalAlpha = 1; B2.globalCompositeOperation = 'source-over';
    B2.clearRect(0, 0, sw + 2, sh + 2);
    B2.drawImage(work, 0, 0, sw, sh, 0, 0, sw, sh);
    B2.globalCompositeOperation = 'source-in'; B2.fillStyle = fill; B2.fillRect(0, 0, sw, sh);
    B2.globalCompositeOperation = 'destination-out'; B2.drawImage(work, 0, 0, sw, sh, dx, dy, sw, sh);
    B2.globalCompositeOperation = 'source-over';
    g.globalCompositeOperation = 'source-atop'; g.globalAlpha = alpha;
    g.drawImage(workB, 0, 0, sw, sh, 0, 0, sw, sh);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
  var r = Math.max(1, Sp * 0.42);
  edge(-r, r * 0.3, lg(B2, 0, 0, 0, sh, [0, 'rgb(196,222,246)', 0.55, 'rgb(150,184,215)', 1, 'rgb(90,112,140)']), 0.78);
  var kq = Math.max(1, Sp * 0.6);
  edge(kq, kq, lg(B2, 0, 0, 0, sh, [0, 'rgb(255,200,140)', 0.6, 'rgb(220,150,95)', 1, 'rgb(120,80,60)']), 0.42);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = lg(g, 0, 0, sw * 0.4, sh, [0, 'rgba(255,180,120,0.07)', 0.5, 'rgba(0,0,0,0)', 1, 'rgba(8,14,26,0.4)']);
  g.fillRect(0, 0, sw, sh);
  if (P.dark > 0) { g.fillStyle = 'rgba(4,6,12,' + clamp(P.dark, 0, 0.9) + ')'; g.fillRect(0, 0, sw, sh); }
  if (o.tint) { g.globalAlpha = 0.35; g.fillStyle = o.tint; g.fillRect(0, 0, sw, sh); g.globalAlpha = 1; }
  if (o.flash > 0) { g.globalAlpha = clamp(+o.flash, 0, 1); g.fillStyle = '#ffffff'; g.fillRect(0, 0, sw, sh); g.globalAlpha = 1; }
  g.globalCompositeOperation = 'source-over';
}
function drawFallback(ctx, o) {
  try {
    var h = +o.h || 150, x = +o.x || 0, y = +o.y || 0, s = h / 100;
    ctx.save(); ctx.globalAlpha = o.alpha == null ? 1 : o.alpha; ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath(); ctx.ellipse(x, y, 16 * s, 3.5 * s, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#24272c'; ctx.beginPath(); ctx.ellipse(x, y - 92 * s, 5 * s, 6.5 * s, 0, 0, TAU); ctx.fill();
    ctx.fillRect(x - 9 * s, y - 84 * s, 18 * s, 40 * s); ctx.fillRect(x - 7 * s, y - 46 * s, 5 * s, 46 * s); ctx.fillRect(x + 2 * s, y - 46 * s, 5 * s, 46 * s);
    ctx.restore();
  } catch (e) {}
}

/* ---------------------------------------------------------------- portrait */
var pcan = null;
function portrait(ctx, id, x, y, w, h) {
  var u = resolve(id), dpr = dprNow();
  w = +w || 96; h = +h || 120;
  /* background: dark vignette with a hint of the accent */
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  var ac = u.pal.accent;
  ctx.fillStyle = '#0b0e14'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = rg(ctx, x + w * 0.62, y + h * 0.38, 0, x + w * 0.55, y + h * 0.45, Math.max(w, h) * 0.75, [0, css(mixc(ac, [30, 36, 48], 0.45), 0.85), 0.45, css(mixc(ac, [16, 20, 30], 0.75), 0.6), 1, 'rgba(6,8,12,0)']);
  ctx.fillRect(x, y, w, h);
  /* bust: top of head to mid-chest */
  var units_ = 34, Sc = h / units_, Sp = Sc * dpr, kx = -1;
  var kit = getKit(u, quantS(Sp), kx);
  var P = idlePose(u, 1.0); P.lean = 0.02; P.head = 0.0; P.cl = 0;
  var S = skeleton(u, P);
  var headTopY = S.neck[1] - 20 * u.B.headS, cx = S.neck[0] + 0.5;
  var bx0 = cx - w / Sc * 0.55, by0 = headTopY - 2.2;
  var bw = w / Sc, bh = h / Sc;
  var sw = Math.ceil(bw * Sp) + 6, sh = Math.ceil(bh * Sp) + 6;
  ensureWork(sw, sh);
  var g = work.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, sw + 2, sh + 2);
  g.setTransform(Sp, 0, 0, Sp, -bx0 * Sp + 3, -by0 * Sp + 3);
  renderFigure(u, P, S, kit, g, kx, { noArms: true });
  /* upper arms at the bust edges */
  put(g, kit.uarmS, S.near.sh[0] + 1.1, S.near.sh[1] + 0.8, 0.08);
  put(g, kit.uarm, S.near.sh[0], S.near.sh[1], 0.08);
  put(g, kit.head, S.neck[0], S.neck[1], S.headAng);
  if (kit.mantle) put(g, kit.mantle, S.neck[0] - 0.4, S.neck[1] + 0.6, P.lean);
  g.setTransform(1, 0, 0, 1, 0, 0);
  lightPass(g, sw, sh, Sp * 0.7, { dark: 0 }, {});
  /* fade the bust out at the bottom */
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = lg(g, 0, sh * 0.72, 0, sh, [0, 'rgba(0,0,0,0)', 1, 'rgba(0,0,0,0.9)']); g.fillRect(0, sh * 0.72, sw, sh * 0.28 + 1);
  g.globalCompositeOperation = 'source-over';
  ctx.drawImage(work, 0, 0, sw, sh, x - 3 / dpr, y - 3 / dpr, sw / dpr, sh / dpr);
  /* eye glow */
  if (u.cfg.fx.eyeGlow) {
    var e = S.hp(3.85, -11.3), ex = x + (e[0] - bx0) * Sc, ey = y + (e[1] - by0) * Sc, gc = hx(u.cfg.fx.eyeGlow);
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.8; var gr = 3 * Sc;
    ctx.drawImage(sprite('glow:' + gc[0] + ',' + gc[1] + ',' + gc[2]), ex - gr, ey - gr, gr * 2, gr * 2);
    ctx.globalAlpha = 1; gr = 0.9 * Sc; ctx.drawImage(sprite('glow:' + gc[0] + ',' + gc[1] + ',' + gc[2]), ex - gr, ey - gr, gr * 2, gr * 2);
    ctx.globalCompositeOperation = 'source-over';
  }
  /* vignette on top */
  ctx.globalAlpha = 1;
  ctx.fillStyle = rg(ctx, x + w * 0.55, y + h * 0.42, Math.min(w, h) * 0.3, x + w * 0.5, y + h * 0.5, Math.max(w, h) * 0.78, [0, 'rgba(0,0,0,0)', 1, 'rgba(0,0,0,0.75)']);
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

/* ---------------------------------------------------------------- painted figures
 * A unit can have one painted standing picture in place of the jointed puppet. A picture cannot
 * bend, so each pose is a move of the whole picture: a breath, a lunge, a lean, a hop, a fall.
 * picture(id, { img, feet: [x, y], tall, hand: [x, y] }): feet is the middle of the soles, tall is
 * crown to soles and hand is where a cast glows, all in the picture's own pixels. */
var pics = {}, picWork = null;
/* The colour pass has a canvas of its own, so nothing it sets or draws can reach the one the drawn figures share. */
function ensurePicWork(w, h) {
  if (!picWork || picWork.width < w || picWork.height < h) picWork = mk(Math.max(w, picWork ? picWork.width : 0, 64), Math.max(h, picWork ? picWork.height : 0, 64));
}
function picPose(pose, t, time, seed) {
  var s = seed % 100 / 100 * TAU, m = { dx: 0, dy: 0, rot: 0, sx: 1, sy: 1, glow: 0, dark: 0, rest: 0, lying: 1 }, q, w, hq;
  if (pose === 'attack') {                                   /* draw back, lunge, come back */
    q = clamp(t / TIMING.attack.dur, 0, 1); hq = TIMING.attack.hit / TIMING.attack.dur;
    if (q < hq * 0.55) { w = sm(q / (hq * 0.55)); m.dx = -3.5 * w; m.rot = -0.07 * w; }
    else if (q < hq) { w = eIn((q - hq * 0.55) / (hq * 0.45)); m.dx = lerp(-3.5, 15, w); m.rot = lerp(-0.07, 0.13, w); }
    else { w = sm((q - hq) / (1 - hq)); m.dx = 15 * (1 - w); m.rot = 0.13 * (1 - w); }
  } else if (pose === 'cast') {                              /* a small rise, with the glow at the hand */
    q = clamp(t / TIMING.cast.dur, 0, 1); w = Math.sin(q * PI);
    m.dy = -3 * w; m.rot = -0.035 * w; m.glow = Math.pow(w, 1.5);
  } else if (pose === 'hit') {                               /* knocked back */
    q = clamp(t / TIMING.hit.dur, 0, 1); w = (1 - q) * (1 - q);
    m.dx = -4 * w; m.rot = -0.11 * w;
  } else if (pose === 'dead') {                              /* buckles, falls on its back and stays down, as the drawn ones do */
    if (t < 0.28) { w = eOut(clamp(t / 0.28, 0, 1)); m.rot = 0.1 * w; m.dx = 1.5 * w; }
    else {
      w = eIn(clamp((t - 0.28) / 0.57, 0, 1));
      m.rot = lerp(0.1, -1.5, w) + (t > 0.85 ? Math.sin(clamp((t - 0.85) / 0.25, 0, 1) * PI) * 0.045 : 0);   /* a small bounce as it lands */
      m.dx = lerp(1.5, 44, w); m.sx = lerp(1, 0.5, w); m.rest = w; m.dark = 0.32 * w; m.lying = 1 + 1.4 * w;
    }
  } else if (pose === 'victory') {                           /* two hops */
    q = clamp(t / TIMING.victory.dur, 0, 1);
    m.dy = -6 * Math.abs(Math.sin(q * TAU)) * (1 - q * 0.35); m.rot = 0.03 * Math.sin(q * TAU);
  } else if (pose === 'walk') {                              /* a step-by-step bob */
    q = (t / TIMING.walk.dur) % 1;
    m.dy = -1.4 * Math.abs(Math.sin(q * TAU)); m.rot = 0.03 * Math.sin(q * TAU);
  } else {                                                   /* standing: breathing and a slow sway */
    m.sy = 1 + Math.sin(time * 1.55 + s) * 0.006; m.rot = Math.sin(time * 0.55 + s * 1.3) * 0.006;
  }
  return m;
}
function drawPicture(ctx, id, o) {
  o = o || {};
  var p = pics[id], u = resolve(id), dpr = dprNow(), facing = o.facing === -1 ? -1 : 1;
  var h = +o.h > 0 ? +o.h : 150, H = h * u.cfg.heightScale, Sc = H / 100, k = H / p.tall;   /* k: screen size of one picture pixel */
  var pose = TIMING[o.pose] || o.pose === 'idle' ? o.pose : 'idle', t = +o.t || 0, time = +o.time || 0;
  var m = picPose(pose, t, time, u.cfg.seed);
  var a = o.alpha == null ? 1 : clamp(+o.alpha, 0, 1);
  if (a <= 0) return;
  var x = +o.x || 0, y = +o.y || 0, sw = 0, sh = 0;
  if (o.flash > 0 || o.tint || m.dark > 0) {                 /* colour only the figure: paint over a copy of it */
    sw = Math.min(4096, Math.max(1, Math.ceil(p.w * k * dpr))); sh = Math.min(4096, Math.max(1, Math.ceil(p.h * k * dpr)));
    ensurePicWork(sw, sh);
    var g = picWork.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    g.clearRect(0, 0, sw + 2, sh + 2);
    g.imageSmoothingQuality = 'high'; g.drawImage(p.img, 0, 0, sw, sh);
    g.globalCompositeOperation = 'source-atop';
    if (m.dark > 0) { g.globalAlpha = m.dark; g.fillStyle = '#0a0d14'; g.fillRect(0, 0, sw, sh); }
    if (o.tint) { g.globalAlpha = 0.35; g.fillStyle = o.tint; g.fillRect(0, 0, sw, sh); }
    if (o.flash > 0) { g.globalAlpha = clamp(+o.flash, 0, 1); g.fillStyle = '#ffffff'; g.fillRect(0, 0, sw, sh); }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
  var shW = 44 * Sc * m.lying * 1.25, shH = 9 * Sc, fx = x + facing * m.dx * Sc;
  var mid = x + facing * (m.dx * Sc * 0.5 + m.rest * (m.dx * Sc * 0.5 - H * 0.5));   /* the middle of where it stands, or lies */
  var lift = m.rest > 0 && m.rot < 0 ? p.feet[0] * k * m.sx * Math.sin(-m.rot) * m.rest : 0;   /* lying down, its under side rests on the ground */
  ctx.save();
  try {
    ctx.globalAlpha = a;
    ctx.drawImage(sprite('shadow'), mid - shW / 2, y - shH / 2, shW, shH);
    ctx.save();
    try {
      ctx.translate(fx, y + m.dy * Sc - lift); ctx.rotate(m.rot * facing); ctx.scale(facing * k * m.sx, k * m.sy);
      ctx.imageSmoothingQuality = 'high';
      if (sw) ctx.drawImage(picWork, 0, 0, sw, sh, -p.feet[0], -p.feet[1], p.w, p.h);
      else ctx.drawImage(p.img, -p.feet[0], -p.feet[1], p.w, p.h);
    } finally { ctx.restore(); }
    if (!o.bare) { ctx.globalAlpha = a * 0.55; ctx.drawImage(sprite('haze'), mid - shW * 0.75, y - shH * 1.1, shW * 1.5, shH * 1.6); }
    if (m.glow > 0.02 && p.hand) {
      var ac = u.pal.accent, gr = (6 + m.glow * 8) * Sc;
      var gx = fx + facing * (p.hand[0] - p.feet[0]) * k, gy = y + m.dy * Sc + (p.hand[1] - p.feet[1]) * k;
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a * m.glow * 0.9;
      ctx.drawImage(sprite('glow:' + (ac[0] | 0) + ',' + (ac[1] | 0) + ',' + (ac[2] | 0)), gx - gr, gy - gr, gr * 2, gr * 2);
    }
  } finally { ctx.restore(); }
}

/* ---------------------------------------------------------------- moves for painted figures
 * A painted hero with a move table plays its skills as a few pose pictures swapped with hard cuts, never blended.
 * Between cuts the picture is bent in 16 horizontal strips with the feet planted (lean, crouch, chest lift), and
 * moved, turned and stretched as a whole. All of it is reached only through o.move being a string, Units.move,
 * Units.moves, Units.pose, Units.fxPic and Units.drawBack; without o.move a painted hero draws as above.
 * Move table (per name): { dur, hits, go, back, dim, impact, impact2, motes, follow, cues,
 *   keys: [[t, pic, vals, smear?, alt?]], fx: [[t0, t1, kind, opts]], hops: [[t0, t1, amp]], tremble: [t0, t1, amp, hz],
 *   breath }. vals: L lean at the crown (share of tall, + toward the foe), Sq crouch, Bv chest lift (shares of tall),
 * dx, dy (game units), rot (radians), sx, sy, dark, glow, and e: 'in' | 'out' | 'lin' for the ease into that key.
 * alt: added to the values while that key's picture is missing (the standing picture is used); a key without one
 * keeps the alt of the key before it when both name the same picture. */
var poseLib = {}, cutC = {}, warpBuf = null, preBuiltAt = -1, moveDbg = { pic: '', overflow: 0, over: '', feet: null, tip: null, pivot: null };
var MVK = ['L', 'Sq', 'Bv', 'dx', 'dy', 'rot', 'sx', 'sy', 'dark', 'glow'];
var IDLE_MV = { dur: 0, keys: [{ t: 0, pic: 'stand', v: {}, smear: null, alt: null, e: '' }], fx: [], hops: [], tremble: null, breath: 1 };
var LEAN_MAX = 0.09, WARP_N = 16, PAD_X = 0.18, PAD_T = 0.04, SMEAR_T = 0.05;

function nowMs() { return (window.performance && performance.now) ? performance.now() : Date.now(); }
function num(v, d) { v = +v; return isFinite(v) ? v : d; }
function pt2(a) { return a && isFinite(+a[0]) && isFinite(+a[1]) ? [+a[0], +a[1]] : null; }
function copyJ(o) { return o == null ? null : JSON.parse(JSON.stringify(o)); }

/* Turn one move table into the form the drawing reads: keys as objects, alt carried along a run of one picture. */
function prepMove(m) {
  var keys = [], i, k, prev = null, src = m.keys || [];
  for (i = 0; i < src.length; i++) {
    k = src[i];
    var v = k[2] || {}, alt = k[4] || (prev && prev.pic === k[1] ? prev.alt : null);
    prev = { t: num(k[0], 0), pic: String(k[1] || 'stand'), v: v, smear: k[3] || null, alt: alt, e: v.e || '' };
    keys.push(prev);
  }
  if (!keys.length) keys.push({ t: 0, pic: 'stand', v: {}, smear: null, alt: null, e: '' });
  return {
    dur: num(m.dur, 0), hits: (m.hits || []).slice(), go: m.go ? m.go.slice() : null, back: m.back ? m.back.slice() : null,
    dim: num(m.dim, 0), impact: m.impact || null, impact2: m.impact2 || null, motes: m.motes || null,
    follow: m.follow == null ? 0.22 : num(m.follow, 0.22), cues: m.cues || [], keys: keys, fx: m.fx || [],
    hops: m.hops || [], tremble: m.tremble || null, breath: m.breath == null ? 1 : num(m.breath, 1), fallBreath: !!m.fallBreath,
    tipFrom: m.tipFrom === 'top' ? 'top' : 'tip'
  };
}
function prepMoves(tab) {
  var out = {}, n;
  for (n in tab) if (Object.prototype.hasOwnProperty.call(tab, n) && n !== 'idle') out[n] = prepMove(tab[n]);
  return out;
}
/* One picture of a painted hero: 'stand' is the body picture, others come from Units.pose. */
function picOf(id, name) {
  if (name === 'stand') return pics[id] || null;
  var L = poseLib[id];
  return L && L[name] ? L[name] : null;
}
function havePic(id, name) { return !!picOf(id, name); }
/* The picture a key shows, chosen once when the key starts, so a picture that arrives mid-key waits for the next key. */
function cutPic(id, mvName, i, want, keep) {
  var c = cutC[id];
  if (keep && c && c.mv === mvName && c.i === i && c.want === want) return c.r;
  var r = havePic(id, want) ? want : 'stand';
  if (keep) cutC[id] = { mv: mvName, i: i, want: want, r: r };
  return r;
}
function easeBy(e, u) { return e === 'in' ? eIn(u) : e === 'out' ? eOut(u) : e === 'lin' ? clamp(u, 0, 1) : sm(u); }
function keyVal(k, name, miss) {
  var d = name === 'sx' || name === 'sy' ? 1 : 0, v = k.v[name] == null ? d : num(k.v[name], d);
  if (miss && k.alt && k.alt[name] != null) v += num(k.alt[name], 0);
  return v;
}
/* Everything about one moment of a move: the picture, the values, the effects' timing. noBreath: for the points
   handed to the fight (they are taken without the idle sway). keep: remember the cut picture (drawing only). */
function moveState(id, mv, mvName, mt, time, seed, noBreath, keep) {
  var ks = mv.keys, n = ks.length, i = 0, s = {}, j;
  while (i + 1 < n && ks[i + 1].t <= mt) i++;
  var k0 = ks[i], k1 = i + 1 < n ? ks[i + 1] : null;
  var r0 = cutPic(id, mvName, i, k0.pic, keep), miss0 = r0 !== k0.pic, miss1 = k1 ? !havePic(id, k1.pic) : false;
  var w = k1 ? easeBy(k1.e, (mt - k0.t) / Math.max(1e-6, k1.t - k0.t)) : 0;
  for (j = 0; j < MVK.length; j++) {
    var a = keyVal(k0, MVK[j], miss0);
    s[MVK[j]] = k1 ? lerp(a, keyVal(k1, MVK[j], miss1), w) : a;
  }
  s.pic = r0; s.P = picOf(id, r0); s.i = i;
  if (k0.smear && mt - k0.t < SMEAR_T && i > 0) {            /* the smear hides a cut; only where the picture really changes */
    var rp = havePic(id, ks[i - 1].pic) ? ks[i - 1].pic : 'stand';
    if (rp !== r0) {
      var su = 1 - clamp((mt - k0.t) / SMEAR_T, 0, 1), sme = k0.smear;
      s.sx *= 1 + (num(sme.sx, 1) - 1) * su; s.sy *= 1 + (num(sme.sy, 1) - 1) * su; s.L += num(sme.L, 0) * su;
    }
  }
  for (j = 0; j < mv.hops.length; j++) {
    var hp = mv.hops[j];
    if (mt >= hp[0] && mt <= hp[1]) s.dy -= num(hp[2], 0) * Math.sin(PI * (mt - hp[0]) / Math.max(1e-6, hp[1] - hp[0]));
  }
  var tr = mv.tremble;
  if (tr && mt >= tr[0] && mt < tr[1]) s.L += num(tr[2], 0) * Math.sin(TAU * num(tr[3], 18) * mt);
  if (!noBreath) {
    var bf = mv.breath;
    if (mv.fallBreath) bf *= 1 - clamp(mt / 0.3, 0, 1);
    if (r0 === 'fallen') bf = 0;
    if (bf) {
      var sd = seed % 100 / 100 * TAU;
      s.Bv += bf * 0.006 * Math.sin(time * 1.55 + sd); s.L += bf * 0.006 * Math.sin(time * 0.55 + sd * 1.3);
    }
  }
  s.L = clamp(s.L, -LEAN_MAX, LEAN_MAX); s.Sq = clamp(s.Sq, 0, 0.2); s.Bv = clamp(s.Bv, -PAD_T, PAD_T);
  return s;
}
/* Where a row of the picture goes when bent: x and y offsets in picture pixels (h = height above the soles / tall). */
function warpOx(P, s, y) { var h = clamp((P.feet[1] - y) / P.tall, 0, 1.4); return P.tall * s.L * h * h; }
function warpOy(P, s, y) {
  var h = clamp((P.feet[1] - y) / P.tall, 0, 1.4);
  return P.tall * (s.Sq * Math.min(1, h / 0.5) - s.Bv * clamp((h - 0.45) / 0.35, 0, 1));
}
/* A picture point (its own pixels) on the screen, with the bend, the stretch, the turn and the move applied.
   f = { x, y, H, facing, Sc } for this draw. */
function ptScreen(P, s, f, px, py) {
  var k = f.H / P.tall, qx = (px - P.feet[0] + warpOx(P, s, py)) * k * s.sx * f.facing, qy = (py - P.feet[1] + warpOy(P, s, py)) * k * s.sy;
  var an = s.rot * f.facing, ca = Math.cos(an), sa = Math.sin(an);
  return [f.x + f.facing * s.dx * f.Sc + qx * ca - qy * sa, f.y + s.dy * f.Sc + qx * sa + qy * ca];
}
/* A copy of the picture shrunk to the size it is drawn at (halving steps, then one last step), so it is sharp and
   cheap to bend. Two sizes kept per picture; at most one made per frame; until then the full picture is read. */
function preFor(P, c, build) {
  var key = Math.round(c * 50), L = P.pre || (P.pre = []), i;
  for (i = 0; i < L.length; i++) if (L[i].key === key) return L[i];
  if (!build) return null;
  var t = nowMs();
  if (preBuiltAt >= 0 && t - preBuiltAt < 12 && t >= preBuiltAt) return null;
  preBuiltAt = t;
  var tw = P.w * c, th = P.h * c;
  if (!(tw >= 1 && th >= 1) || tw > 4096 || th > 4096) return null;
  var cur = P.img, cw = P.w, ch = P.h, cv, g;
  while (cw > tw * 2 && cw > 2 && ch > 2) {
    cv = mk(cw / 2, ch / 2); g = cv.getContext('2d'); g.imageSmoothingQuality = 'high';
    g.drawImage(cur, 0, 0, cw, ch, 0, 0, cw / 2, ch / 2);
    cur = cv; cw /= 2; ch /= 2;
  }
  cv = mk(tw, th); g = cv.getContext('2d'); g.imageSmoothingQuality = 'high';
  g.drawImage(cur, 0, 0, cw, ch, 0, 0, tw, th);
  var e = { key: key, c: c, cv: cv, w: tw, h: th };
  L.unshift(e); if (L.length > 2) L.length = 2;
  return e;
}
/* Bend the picture into the warp buffer (device pixels, feet planted) and colour it there. Returns the buffer's
   used size and padding. src: the shrunk copy (scale c) or the full picture (read at its own size). */
function warpInto(P, s, c, pre, o) {
  var tall = P.tall, padX = Math.ceil(PAD_X * tall * c), padT = Math.ceil(PAD_T * tall * c);
  var cw = pre ? pre.cv.width : P.w * c, ch = pre ? pre.cv.height : P.h * c, ssc = pre ? 1 : 1 / c, img = pre ? pre.cv : P.img;
  var bw = Math.min(4096, Math.ceil(cw) + padX * 2), bh = Math.min(4096, Math.ceil(ch) + padT + 2);
  if (!warpBuf || warpBuf.width < bw || warpBuf.height < bh) warpBuf = mk(Math.max(bw, warpBuf ? warpBuf.width : 0, 64), Math.max(bh, warpBuf ? warpBuf.height : 0, 64));
  var g = warpBuf.getContext('2d'), i, a, b, oa, ob, ya, yb, sH, over = 0;
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  g.clearRect(0, 0, bw + 2, bh + 2);
  g.imageSmoothingQuality = 'high';
  var sh = ch / WARP_N;
  for (i = 0; i < WARP_N; i++) {
    a = i * sh; b = a + sh;
    oa = warpOx(P, s, a / c) * c; ob = warpOx(P, s, b / c) * c;
    ya = padT + a + warpOy(P, s, a / c) * c; yb = padT + b + warpOy(P, s, b / c) * c;
    if (Math.abs(oa) > padX || Math.abs(ob) > padX) over = Math.max(over, Math.abs(oa), Math.abs(ob));
    if (ya < 0) over = Math.max(over, -ya);
    sH = Math.min(sh + 1, ch - a);
    if (!(sH > 0)) continue;
    g.setTransform(1, 0, (ob - oa) / sh, (yb - ya) / sh, padX + oa, ya);
    g.drawImage(img, 0, a * ssc, cw * ssc, Math.min(sH * ssc, (pre ? ch : P.h) - a * ssc), 0, 0, cw, sH);
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  moveDbg.overflow = over; moveDbg.over = over ? 'a bent row left the warp buffer by ' + over.toFixed(1) + ' device px' : '';
  if (s.dark > 0 || o.tint || o.flash > 0) {                 /* colour only the figure, as the standing path does */
    g.globalCompositeOperation = 'source-atop';
    if (s.dark > 0) { g.globalAlpha = clamp(s.dark, 0, 1); g.fillStyle = '#0a0d14'; g.fillRect(0, 0, bw, bh); }
    if (o.tint) { g.globalAlpha = 0.35; g.fillStyle = o.tint; g.fillRect(0, 0, bw, bh); }
    if (o.flash > 0) { g.globalAlpha = clamp(+o.flash, 0, 1); g.fillStyle = '#ffffff'; g.fillRect(0, 0, bw, bh); }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
  return { w: bw, h: bh, padX: padX, padT: padT };
}
/* The figure itself: one draw of the bent buffer (or of the shrunk copy when nothing bends or colours it). */
function drawFigure(ctx, P, s, f, dpr, o) {
  var c = f.H / P.tall * dpr, pre = preFor(P, c, true), cb = pre ? pre.c : c, r = c / cb;
  var bend = s.L !== 0 || s.Sq !== 0 || s.Bv !== 0 || s.dark > 0 || !!o.tint || o.flash > 0;
  ctx.save();
  try {
    ctx.translate(f.x + f.facing * s.dx * f.Sc, f.y + s.dy * f.Sc); ctx.rotate(s.rot * f.facing);
    ctx.scale(f.facing * s.sx * r / dpr, s.sy * r / dpr);
    ctx.imageSmoothingQuality = 'high';
    if (!bend) {
      if (pre) ctx.drawImage(pre.cv, -P.feet[0] * cb, -P.feet[1] * cb);
      else ctx.drawImage(P.img, -P.feet[0] * cb, -P.feet[1] * cb, P.w * cb, P.h * cb);
    } else {
      var b = warpInto(P, s, cb, pre, o);
      ctx.drawImage(warpBuf, 0, 0, b.w, b.h, -(b.padX + P.feet[0] * cb), -(b.padT + P.feet[1] * cb), b.w, b.h);
    }
  } finally { ctx.restore(); }
}
/* Make one missing shrunk copy for a picture this move will show, so a cut never waits on it. True when it tried. */
function warmMove(id, mv, H, dpr) {
  var i, P;
  for (i = 0; i < mv.keys.length; i++) {
    P = picOf(id, mv.keys[i].pic);
    if (P && !preFor(P, H / P.tall * dpr, false)) { preFor(P, H / P.tall * dpr, true); return true; }
  }
  return false;
}
/* While he stands idle, make the shrunk copies of every picture his moves show, one at a time and at most one
   every 0.1 s (the entrance's first), so the first strike, banner, hit or fall does not stall on making one. */
var warmAt = -1;
function warmAll(id, p, H, dpr) {
  var t = nowMs(), names, i;
  if (warmAt >= 0 && t >= warmAt && t - warmAt < 100) return;
  warmAt = t;
  names = ['enter'].concat(Object.keys(p.mv));
  for (i = 0; i < names.length; i++) if (p.mv[names[i]] && warmMove(id, p.mv[names[i]], H, dpr)) return;
}
function accentOf(u) { var ac = u.pal.accent; return (ac[0] | 0) + ',' + (ac[1] | 0) + ',' + (ac[2] | 0); }
/* The axe point of the picture in use, else the standing one's, else his hand. */
function tipPoint(id, P) { return P.tip || (P === pics[id] && P.hand) || [P.feet[0] + P.tall * 0.25, P.feet[1] - P.tall * 0.5]; }
function swooshFx(ctx, id, s, f, u, fx, mt, a) {
  var q = fx[3] || {}, uu = (mt - fx[0]) / 0.12;
  if (uu < 0 || uu >= 1) return;
  var Pn = picOf(id, havePic(id, q.to) ? q.to : 'stand'), Po = picOf(id, havePic(id, q.from) ? q.from : 'stand');
  if (!Pn || !Po || Pn === Po) return;
  var tn = tipPoint(id, Pn), to = tipPoint(id, Po), pv = Pn.pivot || (pics[id] && pics[id].pivot);
  if (!pv) return;
  var still = { L: 0, Sq: 0, Bv: 0, dx: s.dx, dy: s.dy, rot: s.rot, sx: s.sx, sy: s.sy };
  /* the old tip, carried into the new picture's frame by the feet, so both ends share one pivot */
  var oldIn = [Pn.feet[0] + (to[0] - Po.feet[0]) * Pn.tall / Po.tall, Pn.feet[1] + (to[1] - Po.feet[1]) * Pn.tall / Po.tall];
  var C = ptScreen(Pn, still, f, pv[0], pv[1]), A = ptScreen(Pn, still, f, oldIn[0], oldIn[1]), B = ptScreen(Pn, still, f, tn[0], tn[1]);
  var rr = Math.sqrt((B[0] - C[0]) * (B[0] - C[0]) + (B[1] - C[1]) * (B[1] - C[1]));
  if (!(rr > 1)) return;
  var a0 = Math.atan2(A[1] - C[1], A[0] - C[0]), a1 = Math.atan2(B[1] - C[1], B[0] - C[0]), d = a1 - a0;
  if (q.dir) { var sg = q.dir * f.facing; while (d * sg < 0) d += sg * TAU; }
  else { while (d > PI) d -= TAU; while (d < -PI) d += TAU; }
  var th = 0.06 * f.H, N = 14, j, an, wt, pass;
  ctx.save();
  try {
    ctx.globalCompositeOperation = 'lighter';
    for (pass = 0; pass < 2; pass++) {
      ctx.globalAlpha = a * (1 - uu) * (pass ? 0.95 : 0.55);
      ctx.fillStyle = pass ? 'rgb(255,255,255)' : 'rgb(' + accentOf(u) + ')';
      var tk = th * (pass ? 0.45 : 1);
      ctx.beginPath();
      for (j = 0; j <= N; j++) { an = a0 + d * j / N; ctx.lineTo(C[0] + Math.cos(an) * rr, C[1] + Math.sin(an) * rr); }
      for (j = N; j >= 0; j--) { an = a0 + d * j / N; wt = Math.sin(PI * 0.5 * j / N); ctx.lineTo(C[0] + Math.cos(an) * (rr - tk * wt), C[1] + Math.sin(an) * (rr - tk * wt)); }
      ctx.closePath(); ctx.fill();
    }
  } finally { ctx.restore(); }
}
function chargeFx(ctx, id, s, f, u, fx, mt, a) {
  var p = clamp((mt - fx[0]) / Math.max(1e-6, fx[1] - fx[0]), 0, 1), P = s.P, tp = tipPoint(id, P);
  var X = ptScreen(P, s, f, tp[0], tp[1]), rr = (0.08 + 0.14 * p) * f.H;
  var al = (0.4 + 0.6 * p) * (1 - 0.15 * (0.5 + 0.5 * Math.sin(TAU * 20 * mt)));
  ctx.save();
  try {
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a * clamp(al, 0, 1);
    ctx.drawImage(sprite('glow:' + accentOf(u)), X[0] - rr, X[1] - rr, rr * 2, rr * 2);
  } finally { ctx.restore(); }
}
function ringFx(ctx, s, f, fx, mt, a) {
  var p = clamp((mt - fx[0]) / Math.max(1e-6, fx[1] - fx[0]), 0, 1), rx = (0.2 + 0.7 * p) * f.H;
  ctx.save();
  try {
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a * (1 - p) * 0.9;
    ctx.strokeStyle = 'rgb(244,214,132)'; ctx.lineWidth = Math.max(0.5, 0.03 * f.H * (1 - p));
    ctx.beginPath(); ctx.ellipse(f.x + f.facing * s.dx * f.Sc, f.y, rx, rx * 0.28, 0, 0, TAU); ctx.stroke();
  } finally { ctx.restore(); }
}
function wolfFx(ctx, id, f, fx, mt, a, box) {
  var t0 = fx[0], t1 = fx[1], grow, al, rise = 0;
  if (mt < t0 + 0.25) { var p = sm((mt - t0) / 0.25); grow = 0.6 + 0.4 * p; al = 0.85 * p; }
  else if (mt < t1 - 0.3) { grow = 1; al = 0.85 * (0.96 + 0.04 * Math.sin(TAU * 1.6 * (mt - t0))); }
  else { var q = clamp((mt - (t1 - 0.3)) / 0.3, 0, 1); grow = 1 + 0.08 * q; al = 0.85 * (1 - q); rise = 0.05 * f.H * q; }
  var W = picOf(id, 'wolfHowl'), off = 0.75 * f.H, bx = f.x - f.facing * off, by = f.y - rise, hh = 1.55 * f.H * grow;
  if (W && box) { var wf = wolfFit(W, f, bx, by, hh, off, box); bx = wf[0]; hh = wf[1]; }
  ctx.save();
  try {
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a * clamp(al, 0, 1);
    if (W) {
      var sc = hh / W.h, base = W.base || [W.w / 2, W.h];
      ctx.translate(bx, by); ctx.scale(f.facing * sc, sc); ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(W.img, -base[0], -base[1], W.w, W.h);
    } else {                                                 /* no wolf picture: a gold glow where it would sit */
      var gr = 0.6 * f.H * grow;
      ctx.drawImage(sprite('glow:244,214,132'), bx - gr, by - hh * 0.5 - gr, gr * 2, gr * 2);
    }
  } finally { ctx.restore(); }
}
/* The free part of the screen, from the fight: o.box = [left, top, right] (the top is where its top bar ends).
   A pose that would reach over the top (the raised banner on a short screen) is drawn smaller about his feet,
   just enough to stay under it; not below 0.6 of its size. Stretch only, so the shrunk copies are kept. */
function fitTop(P, s, f, box) {
  var T = num(box[1], NaN);
  if (!isFinite(T)) return;
  var y0 = f.y + s.dy * f.Sc, a = ptScreen(P, s, f, 0, 0), b = ptScreen(P, s, f, P.w, 0), e = y0 - Math.min(a[1], b[1]);
  if (!(e > 0) || y0 - e >= T) return;
  var q = clamp((y0 - T) / e, 0.6, 1);
  s.sx *= q; s.sy *= q;
}
/* The lying picture lies back from his feet, so near the screen's edge behind him its head end could run off. Then it
   slides toward the foe: enough to reach the free part of the screen, but no further than its middle on his spot,
   unless more is needed to keep it on the screen at all. */
function fitBack(P, s, f, box) {
  var L = num(box[0], NaN), R = num(box[2], NaN);
  if (!isFinite(L) || !isFinite(R)) return;
  var k = f.H / P.tall * s.sx, back = f.x + f.facing * (s.dx * f.Sc - P.feet[0] * k);
  var edge = f.facing === 1 ? L : R, screen = f.facing === 1 ? 0 : R + L;
  var needBox = f.facing * (edge - back), needScreen = f.facing * (screen - back), cap = (P.feet[0] - P.w / 2) * k;
  var sh = Math.min(needBox, Math.max(cap, needScreen));
  if (sh > 0) s.dx += sh / f.Sc;
}
/* The howling wolf's place and height kept inside o.box: lower than the top bar (drawn smaller), and when its
   tail end runs off the screen behind him it slides toward him, at most to his feet, then is drawn smaller about
   its paws. Not below 0.6 of its size. Returns [paws x, height]. */
function wolfFit(Wp, f, bx, by, hh, off, box) {
  var base = Wp.base || [Wp.w / 2, Wp.h], sc = hh / Wp.h, min = 0.6 * sc, T = num(box[1], NaN);
  var back = f.facing === 1 ? num(box[0], NaN) : num(box[2], NaN), room, need;
  if (isFinite(T) && base[1] > 0 && by - base[1] * sc < T) sc = Math.max(min, (by - T) / base[1]);
  if (isFinite(back) && base[0] > 0) {                       /* the tail end is base[0] picture pixels behind the paws either way */
    room = f.facing * (bx - back); need = base[0] * sc;
    if (need > room) {
      var sh = Math.min(need - room, off);
      bx += f.facing * sh; room += sh;
      if (need > room) sc = Math.max(min, Math.max(0, room) / base[0]);
    }
  }
  return [bx, sc * Wp.h];
}
function moveFrame(id, o) {
  var u = resolve(id), h = +o.h > 0 ? +o.h : 150, H = h * u.cfg.heightScale;
  return { u: u, f: { x: +o.x || 0, y: +o.y || 0, H: H, Sc: H / 100, facing: o.facing === -1 ? -1 : 1 } };
}
function moveOf(p, name) {
  if (name !== 'idle' && p.mv && Object.prototype.hasOwnProperty.call(p.mv, name)) return { mv: p.mv[name], name: name };
  return { mv: IDLE_MV, name: 'idle' };
}
/* The painted figure in a move (o.move a string, o.mt seconds since it began). Figure effects included. */
function drawMove(ctx, id, o) {
  var p = pics[id], m = moveOf(p, o.move), mv = m.mv, dpr = dprNow();
  var a = o.alpha == null ? 1 : clamp(+o.alpha, 0, 1);
  if (a <= 0) return;
  var mt = Math.max(0, num(o.mt, 0)), time = num(o.time, 0);
  if (m.name === 'fall' && !havePic(id, 'fallen')) {           /* no lying picture: the whole fall is the standing picture's */
    drawPicture(ctx, id, { x: o.x, y: o.y, h: o.h, facing: o.facing, pose: 'dead', t: mt, time: time, alpha: o.alpha, flash: o.flash, tint: o.tint, bare: o.bare });
    return;
  }
  var fr = moveFrame(id, o), u = fr.u, f = fr.f;
  var s = moveState(id, mv, m.name, mt, time, u.cfg.seed, false, true), P = s.P;
  if (!P) throw new Error('no picture for ' + s.pic);
  if (o.box) fitTop(P, s, f, o.box);
  if (o.box && s.pic === 'fallen') fitBack(P, s, f, o.box);
  moveDbg.pic = s.pic; moveDbg.overflow = 0; moveDbg.over = '';
  var dtp = tipPoint(id, P), dpv = P.pivot || null;
  moveDbg.feet = [f.x + f.facing * s.dx * f.Sc, f.y + s.dy * f.Sc]; moveDbg.tip = ptScreen(P, s, f, dtp[0], dtp[1]);
  moveDbg.pivot = dpv ? ptScreen(P, s, f, dpv[0], dpv[1]) : null;
  var k = f.H / P.tall, shW, shH, mid;
  if (s.pic === 'fallen') { shW = P.w * k * 0.95; shH = 9 * f.Sc * 0.8; mid = f.x + f.facing * (s.dx * f.Sc + (P.w / 2 - P.feet[0]) * k); }
  else { shW = 44 * f.Sc * 1.25; shH = 9 * f.Sc; mid = f.x + f.facing * s.dx * f.Sc * 0.5; }
  ctx.save();
  try {
    ctx.globalAlpha = a;
    ctx.drawImage(sprite('shadow'), mid - shW / 2, f.y - shH / 2, shW, shH);
    drawFigure(ctx, P, s, f, dpr, o);
    if (!o.bare) { ctx.globalAlpha = a * 0.55; ctx.drawImage(sprite('haze'), mid - shW * 0.75, f.y - shH * 1.1, shW * 1.5, shH * 1.6); }
    var S = pics[id];
    if (s.glow > 0.02 && S.hand) {                           /* the standing stand-in for a missing banner picture */
      var gr = (6 + s.glow * 8) * f.Sc, G = ptScreen(S, s, f, S.hand[0], S.hand[1]);
      ctx.save();
      try {
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a * clamp(s.glow, 0, 1) * 0.9;
        ctx.drawImage(sprite('glow:' + accentOf(u)), G[0] - gr, G[1] - gr, gr * 2, gr * 2);
      } finally { ctx.restore(); }
    }
    for (var i = 0; i < mv.fx.length; i++) {
      var fx = mv.fx[i];
      if (!(mt >= fx[0] && mt < fx[1])) continue;
      if (fx[2] === 'charge') chargeFx(ctx, id, s, f, u, fx, mt, a);
      else if (fx[2] === 'swoosh') swooshFx(ctx, id, s, f, u, fx, mt, a);
    }
  } finally { ctx.restore(); }
  if (!warmMove(id, mv, f.H, dpr) && m.name === 'idle') warmAll(id, p, f.H, dpr);
}
/* The move's back layer (the banner's ground ring and the howling wolf), drawn behind every fighter. */
function drawMoveBack(ctx, id, o) {
  var p = pics[id], m = moveOf(p, o.move), mv = m.mv, i, fx, s = null;
  var a = o.alpha == null ? 1 : clamp(+o.alpha, 0, 1), mt = Math.max(0, num(o.mt, 0));
  if (a <= 0) return;
  var fr = moveFrame(id, o);
  for (i = 0; i < mv.fx.length; i++) {
    fx = mv.fx[i];
    if (!(mt >= fx[0] && mt < fx[1])) continue;
    if (fx[2] === 'ring') { if (!s) s = moveState(id, mv, m.name, mt, 0, fr.u.cfg.seed, true, false); ringFx(ctx, s, fr.f, fx, mt, a); }
    else if (fx[2] === 'wolf') wolfFx(ctx, id, fr.f, fx, mt, a, o.box || null);
  }
}
/* The points handed to the fight, in shares of his drawn height from his feet, x toward the foe (facing 1). */
function movePoint(id, mv, name, t, which) {
  var s = moveState(id, mv, name, t, 0, 0, true, false), P = s.P, f = { x: 0, y: 0, H: 1, Sc: 0.01, facing: 1 }, q = null;
  if (which === 'top' && P.top) q = P.top;
  else if ((which === 'top' || which === 'hand') && P === pics[id] && P.hand) q = P.hand;   /* standing in for the banner */
  if (!q) q = tipPoint(id, P);
  var X = ptScreen(P, s, f, q[0], q[1]);
  return [Math.round(X[0] * 1000) / 1000, Math.round(X[1] * 1000) / 1000];
}
function buildSpec(id, p, name) {
  var mv = p.mv[name], t0 = mv.hits.length ? mv.hits[0] : 0, tip = movePoint(id, mv, name, t0, mv.tipFrom || 'tip');
  var mo = copyJ(mv.motes);
  if (mo) mo.pt = mo.from === 'self' ? movePoint(id, mv, name, t0, mo.pt === 'top' ? 'top' : 'hand') : null;
  return {
    name: name, dur: mv.dur, hits: mv.hits.slice(), go: mv.go ? mv.go.slice() : null, back: mv.back ? mv.back.slice() : null,
    tip: tip, dim: mv.dim, impact: copyJ(mv.impact), impact2: copyJ(mv.impact2), motes: mo, follow: mv.follow, cues: copyJ(mv.cues) || []
  };
}
/* A throw anywhere in the move path: moves off for this hero, today's painted figure from now on. */
function movesFail(ctx, id, e) {
  try { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; } catch (e2) {}
  warn('mv' + id, 'moves failed for ' + id + ', back to the plain painted figure: ' + (e && e.message));
  if (pics[id]) pics[id].movesOff = true;
}

/* ---------------------------------------------------------------- public API */
function build(id, cfg) {
  var c = normalize(id, cfg);
  var u = { id: id, cfg: c, pal: palette(c), B: bodyDims(c) };
  u.kitShield = c.shield.shape && c.shield.shape !== 'none';
  return u;
}
function clearKits(id) { for (var k in kits) if (k.indexOf(id + '|') === 0) delete kits[k]; }
var API = {
  timing: TIMING,
  define: function (id, cfg) {
    try {
      id = String(id); clearKits(id);
      if (!units[id]) order.push(id);
      units[id] = build(id, cfg);
    } catch (e) { warn('def' + id, 'define failed for ' + id + ': ' + e.message); }
    return API;
  },
  ids: function () { return order.slice(); },
  has: function (id) { return !!units[id] && id !== '__fallback'; },
  info: function (id) {
    var u = units[id];
    if (!u) return { heightScale: 1, attackKind: 'melee', projectile: null, accent: '#888888' };
    var a = u.pal.accent;
    return { heightScale: u.cfg.heightScale, attackKind: u.cfg.attackKind, projectile: u.cfg.projectile, accent: '#' + ((1 << 24) + (Math.round(a[0]) << 16) + (Math.round(a[1]) << 8) + Math.round(a[2])).toString(16).slice(1) };
  },
  draw: function (ctx, id, o) {
    if (pics[id]) {
      if (o && typeof o.move === 'string' && pics[id].mv && !pics[id].movesOff) {
        try { drawMove(ctx, id, o); return; }
        catch (e) { movesFail(ctx, id, e); }                  /* then today's painted figure, this same frame */
      }
      try { drawPicture(ctx, id, o); return; }
      catch (e) {
        warn('pic' + id, 'picture failed for ' + id + ', back to the drawn figure: ' + e.message); delete pics[id];
        try { if (WOA.Pictures && WOA.Pictures.drop) WOA.Pictures.drop(id); } catch (e2) {}   /* its card and face go back too */
      }
    }
    try { drawUnit(ctx, id, o); }
    catch (e) { warn('draw' + id + e.message, 'draw failed for ' + id + ': ' + e.message); try { ctx.restore(); } catch (e2) {} drawFallback(ctx, o || {}); }
  },
  /* give a unit a painted standing picture (see "painted figures" above); no img takes it away again */
  picture: function (id, def) {
    id = String(id);
    var im = def && def.img, iw = im ? im.naturalWidth || im.width : 0, ih = im ? im.naturalHeight || im.height : 0, f = def && def.feet || [];
    if (!(iw > 0 && ih > 0 && def.tall > 0)) { delete pics[id]; return API; }
    pics[id] = { img: im, w: iw, h: ih, feet: [f[0] >= 0 ? +f[0] : iw / 2, f[1] >= 0 ? +f[1] : ih], tall: +def.tall, hand: def.hand ? [+def.hand[0], +def.hand[1]] : null };
    if (def.moves) {                                         /* a move table: this hero's skills get pose pictures (see "moves") */
      try {
        pics[id].mv = prepMoves(def.moves); pics[id].tip = pt2(def.tip); pics[id].pivot = pt2(def.pivot); pics[id].back = pt2(def.back);
      } catch (e) { warn('mvdef' + id, 'move table refused for ' + id + ': ' + e.message); delete pics[id].mv; }
    }
    return API;
  },
  hasPicture: function (id) { return !!pics[id]; },
  /* register one pose picture of a painted hero (art-pictures.js calls it as each file arrives): def = { img, feet,
     tall, tip, pivot, top, base, jaw }, all in that file's own pixels. No img takes it away again. */
  pose: function (id, name, def) {
    id = String(id); name = String(name);
    var im = def && def.img, iw = im ? im.naturalWidth || im.width : 0, ih = im ? im.naturalHeight || im.height : 0;
    var L = poseLib[id] || (poseLib[id] = {});
    if (!(iw > 0 && ih > 0)) { delete L[name]; return API; }
    L[name] = { img: im, w: iw, h: ih, feet: pt2(def.feet) || [iw / 2, ih], tall: def.tall > 0 ? +def.tall : (pics[id] ? pics[id].tall : ih),
      tip: pt2(def.tip), pivot: pt2(def.pivot), top: pt2(def.top), base: pt2(def.base), jaw: pt2(def.jaw), hand: null };
    return API;
  },
  /* the names of a painted hero's moves ([] for a drawn figure, or once its moves are off) */
  moves: function (id) {
    var p = pics[id];
    return p && p.mv && !p.movesOff ? Object.keys(p.mv) : [];
  },
  /* a new spec of one move for the fight (times from the move's start, points in shares of his drawn height), or null */
  move: function (id, name) {
    var p = pics[id];
    if (!p || !p.mv || p.movesOff || name === 'idle' || !Object.prototype.hasOwnProperty.call(p.mv, name)) return null;
    try { return buildSpec(id, p, name); }
    catch (e) { warn('mvspec' + id + name, 'move ' + name + ' failed for ' + id + ': ' + e.message); return null; }
  },
  /* the move's back layer (drawn behind every fighter); a no-op unless o.move is a string and an effect is live */
  drawBack: function (ctx, id, o) {
    var p = pics[id];
    if (!p || !p.mv || p.movesOff || !o || typeof o.move !== 'string') return;
    try { drawMoveBack(ctx, id, o); }
    catch (e) { movesFail(ctx, id, e); }
  },
  /* an effect picture of a painted hero ('wolfLeap': anchor = the open jaws; 'wolfHowl': the bottom of the paws):
     { img, w, h, ax, ay } in its own pixels, or null */
  fxPic: function (id, name) {
    var p = pics[id], q = poseLib[id] && poseLib[id][name];
    if (!p || p.movesOff || !q) return null;
    var an = name === 'wolfHowl' ? (q.base || q.jaw) : (q.jaw || q.base);
    if (!an) an = [q.w / 2, q.h / 2];
    return { img: q.img, w: q.w, h: q.h, ax: an[0], ay: an[1] };
  },
  /* for the dev page: the picture the last move draw used, and whether a bent row left the warp buffer */
  _moveInfo: function (id, name) {
    var p = pics[id], mv = p && p.mv && Object.prototype.hasOwnProperty.call(p.mv, name) ? p.mv[name] : null;
    if (!mv) return null;
    return { dur: mv.dur, hits: mv.hits.slice(), keys: mv.keys.map(function (k) { return [k.t, k.pic]; }), fx: copyJ(mv.fx), cues: copyJ(mv.cues) };
  },
  _moveDebug: function () { return { pic: moveDbg.pic, overflow: moveDbg.overflow, over: moveDbg.over, feet: moveDbg.feet, tip: moveDbg.tip, pivot: moveDbg.pivot }; },
  portrait: function (ctx, id, x, y, w, h) {
    try { portrait(ctx, id, x, y, w, h); }
    catch (e) { warn('portrait' + id, 'portrait failed for ' + id + ': ' + e.message); }
  },
  warm: function (ids, h) {
    try {
      ids = ids || order; h = +h || 150;
      var dpr = dprNow();
      for (var i = 0; i < ids.length; i++) {
        var u = units[ids[i]]; if (!u || pics[ids[i]]) continue;   /* a painted hero needs no drawn kit */
        var Sp = quantS(h * u.cfg.heightScale / 100 * dpr);
        getKit(u, Sp, -1); getKit(u, Sp, 1);
      }
    } catch (e) { warn('warm', 'warm failed: ' + e.message); }
  },
  part: function (name, fn, opts) {
    opts = opts || {};
    if (typeof fn !== 'function') { warn('part' + name, 'part "' + name + '" needs a draw function'); return API; }
    parts[name] = { fn: fn, attach: opts.attach || 'hip', layer: opts.layer || 'front', bounds: opts.bounds || [-8, -8, 8, 8], angle: opts.angle || 0, at: opts.at || [0, 0], user: true };
    kits = {};
    return API;
  }
};
WOA.Units = API;

/* ================================================================ the first four */
API.define('torvald', {
  name: 'Torvald', build: 'broad', sex: 'm', heightScale: 1.05, accent: '#c9962e',
  skin: '#a87b5f', hair: { style: 'short', color: '#4b3020' }, beard: { style: 'full', color: '#4e3420' },
  head: { type: 'spectacle', metal: '#7f878e' },
  torso: { type: 'mail', tunic: '#5d4f3e', length: 'knee', mail: '#5d6268', belt: '#4a2f1d' },
  legs: { trousers: '#4b4740', wraps: '#6e604c', shoes: '#3a281b' },
  cloak: { color: '#2b3d5e', length: 'calf', pin: true },
  shield: { shape: 'round', size: 0.85, pattern: 'quarters', colors: ['#17171a', '#c9962e'], rim: 'leather' },
  weapon: { type: 'spear', metal: '#8c949b', wood: '#6e5034' },
  extras: ['sword', 'pouch'], fx: { breath: 0.4 }, seed: 1021
});
API.define('sigrid', {
  name: 'Sigrid', build: 'average', sex: 'f', heightScale: 1.0, accent: '#a3322a',
  skin: '#b08a72', hair: { style: 'braid', color: '#9c4a22' }, beard: { style: 'none' },
  head: { type: 'browband', color: '#5a3a24' },
  torso: { type: 'mail-short', tunic: '#8e2f27', length: 'knee', mail: '#5b6066', belt: '#4a2f1d' },
  legs: { trousers: '#4e4a43', wraps: '#7a6a52', shoes: '#3a281b' },
  mantle: { type: 'wolf', color: '#7d7a74' },
  shield: { shape: 'round', size: 0.8, pattern: 'whorl', colors: ['#8e2a22', '#ddd5c4'], rim: 'leather' },
  weapon: { type: 'axe', metal: '#8a9198', wood: '#6b4d32' },
  extras: ['pouch'], fx: { breath: 0.4 }, seed: 2203
});
API.define('ylva', {
  name: 'Ylva', build: 'slim', sex: 'f', heightScale: 0.97, accent: '#5e7a3a',
  skin: '#b08c74', hair: { style: 'long', color: '#5a3d26' }, beard: { style: 'none' },
  head: { type: 'hood', color: '#4f6634' },
  torso: { type: 'tunic', tunic: '#4a4636', length: 'thigh', belt: '#4a2f1d' },
  legs: { trousers: '#45433b', wraps: '#6a5c48', shoes: '#3a281b' },
  cloak: { color: '#4f6634', length: 'knee', pin: false },
  mantle: { type: 'collar', color: '#7a746a' },
  weapon: { type: 'bow', wood: '#7a5634' },
  extras: ['quiver', 'seax'], fx: { breath: 0.4 }, seed: 3307
});
API.define('frost_raider', {
  name: 'Frostbound Raider', build: 'average', sex: 'm', heightScale: 1.0, accent: '#7fe6ff',
  skin: '#75818b', hair: { style: 'short', color: '#454b51' }, beard: { style: 'full', color: '#525a62' },
  head: { type: 'nasal', metal: '#6f7880' },
  torso: { type: 'mail', tunic: '#3d4a52', length: 'thigh', mail: '#565d63', belt: '#3a2d22' },
  legs: { trousers: '#3c4146', wraps: '#5a5f60', shoes: '#2f2a25' },
  cloak: { color: '#3a434b', length: 'knee', pin: true, ragged: true },
  mantle: { type: 'collar', color: '#50565b' },
  shield: { shape: 'round', size: 0.8, pattern: 'halves', colors: ['#2a4560', '#7b878d'], rim: 'iron', faded: true },
  weapon: { type: 'axe', metal: '#7d878f', wood: '#5a4a3c' },
  fx: { frost: true, eyeGlow: '#7fe6ff', breath: 0.75 }, seed: 4409
});
})();
