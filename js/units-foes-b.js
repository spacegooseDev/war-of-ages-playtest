/* =============================================================================
 * War of Ages - roster, enemies of chapter 3: "The Hall That Never Burned"
 * -----------------------------------------------------------------------------
 * The Ashen. A great hall that burned on its first night; the feast goes on in
 * the ashes. Soot-black and charcoal kit, grey ashen skin, ember-orange cracks
 * and glow. Every piece of kit this group adds is registered here with the
 * prefix "ash_" so it cannot clash with the other roster files.
 *
 * Loaded after js/art-units.js. Plain ES5, no randomness except the seeded
 * k.rnd() the module hands to every part painter.
 * ========================================================================== */
(function () {
'use strict';
var W = window.WOA; if (!W || !W.Units) return;
var U = W.Units, TAU = Math.PI * 2, PI = Math.PI;

/* ---------------------------------------------------------------- helpers */
function lg(g, x0, y0, x1, y1, st) { var q = g.createLinearGradient(x0, y0, x1, y1); for (var i = 0; i < st.length; i += 2) q.addColorStop(st[i], st[i + 1]); return q; }
function rg(g, x, y, r, st) { var q = g.createRadialGradient(x, y, 0, x, y, r); for (var i = 0; i < st.length; i += 2) q.addColorStop(st[i], st[i + 1]); return q; }
/* the module greys every baked part a little (fx.ash), so embers are painted hot */
var EMB_DEEP = 'rgba(150,30,8,0.55)', EMB = '#ff7414', EMB_HOT = '#ffd25a', EMB_CORE = '#fff4c0';
/* a glowing crack: a dark-red bloom, an orange line and a yellow core */
function crack(g, pts, w) {
  function path() { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); }
  g.lineJoin = 'round'; g.lineCap = 'round';
  path(); g.strokeStyle = EMB_DEEP; g.lineWidth = w * 3.2; g.stroke();
  path(); g.strokeStyle = EMB; g.lineWidth = w * 1.4; g.stroke();
  path(); g.strokeStyle = EMB_HOT; g.lineWidth = w * 0.6; g.stroke();
}
/* a jagged crack from a to b, n steps */
function jag(R, x0, y0, x1, y1, n, amp) {
  var p = [[x0, y0]];
  for (var i = 1; i < n; i++) { var t = i / n; p.push([x0 + (x1 - x0) * t + (R() - 0.5) * amp, y0 + (y1 - y0) * t + (R() - 0.5) * amp]); }
  p.push([x1, y1]); return p;
}
/* a live coal: hot core, orange body, dark crust flecks */
function coal(g, R, x, y, r) {
  g.fillStyle = rg(g, x, y, r * 2.4, [0, 'rgba(255,140,40,0.55)', 0.5, 'rgba(200,60,10,0.22)', 1, 'rgba(120,20,0,0)']);
  g.beginPath(); g.arc(x, y, r * 2.4, 0, TAU); g.fill();
  g.beginPath();
  for (var i = 0; i < 9; i++) { var a = i / 9 * TAU, rr = r * (0.8 + R() * 0.35); if (i) g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  g.closePath();
  g.fillStyle = rg(g, x - r * 0.2, y - r * 0.25, r * 1.1, [0, EMB_CORE, 0.35, EMB_HOT, 0.75, EMB, 1, '#a8300c']); g.fill();
  g.fillStyle = 'rgba(30,14,10,0.75)';
  for (var j = 0; j < 4; j++) { g.beginPath(); g.ellipse(x + (R() - 0.5) * r * 1.2, y + (R() - 0.3) * r * 1.1, r * 0.28, r * 0.16, R() * 3, 0, TAU); g.fill(); }
}
/* charred wood: near-black with a few glowing splits */
function charWood(g, k, x0, x1, y0, y1, glow) {
  g.fillStyle = k.cyl(g, x0, x1, '#2e2621', -0.1); g.fillRect(x0, y0, x1 - x0, y1 - y0);
  var R = k.rnd;
  g.fillStyle = 'rgba(8,6,6,0.6)';
  for (var i = 0; i < (y1 - y0) / 2.2; i++) g.fillRect(x0 + R() * (x1 - x0), y0 + R() * (y1 - y0), (x1 - x0) * (0.2 + R() * 0.4), 0.35);
  if (glow) for (var j = 0; j < glow; j++) {
    var yy = y0 + R() * (y1 - y0), xx = x0 + (x1 - x0) * (0.25 + R() * 0.5);
    crack(g, [[xx, yy], [xx + (R() - 0.5) * 0.6, yy + 1.2 + R()], [xx + (R() - 0.5) * 0.8, yy + 2.4 + R() * 1.5]], 0.22);
  }
}
function steel(g, k, c, x0, x1) { return k.kx < 0 ? lg(g, x0, 0, x1, 0, [0, k.tone(c, 0.5), 0.48, k.tone(c, 0.05), 0.52, k.tone(c, -0.55), 1, k.tone(c, -0.3)]) : lg(g, x0, 0, x1, 0, [0, k.tone(c, -0.3), 0.48, k.tone(c, -0.55), 0.52, k.tone(c, 0.05), 1, k.tone(c, 0.5)]); }

/* ---------------------------------------------------------------- weapons
   grip at (0,0), business end toward -y */

/* the thrall's club: a charred table leg / roof-beam end, knotted, split and glowing */
U.part('ash_club', function (g, k) {
  var R = k.rnd;
  g.beginPath();
  g.moveTo(-1.0, 7); g.lineTo(1.0, 7); g.lineTo(1.3, -8);
  g.quadraticCurveTo(3.4, -18, 3.0, -28); g.quadraticCurveTo(2.6, -32.5, 0, -33);
  g.quadraticCurveTo(-2.9, -32.4, -3.1, -27.5); g.quadraticCurveTo(-3.2, -18, -1.3, -8); g.closePath();
  g.fillStyle = k.cyl(g, -3.2, 3.4, '#2f2722', -0.05); g.fill();
  g.save(); g.clip();
  for (var i = 0; i < 26; i++) { g.fillStyle = 'rgba(6,4,4,0.65)'; g.fillRect(-3.2 + R() * 6.4, -33 + R() * 25, 0.8 + R() * 2.2, 0.32); }
  /* alligatored char: a grid of glowing seams on the heavy end */
  crack(g, [[-2.2, -30], [-1.0, -27], [-1.6, -23.5], [-0.4, -20]], 0.28);
  crack(g, [[1.8, -29], [1.0, -25], [2.0, -21.5]], 0.24);
  crack(g, [[-2.4, -24.5], [-0.8, -24], [0.9, -24.6], [2.6, -24]], 0.2);
  crack(g, [[-1.8, -18], [0.2, -17.4], [2.0, -18.2]], 0.18);
  g.restore();
  /* knots */
  g.fillStyle = 'rgba(10,7,6,0.85)';
  g.beginPath(); g.ellipse(2.6, -15, 0.9, 1.2, 0.3, 0, TAU); g.fill();
  g.beginPath(); g.ellipse(-2.5, -21, 0.8, 1.0, -0.2, 0, TAU); g.fill();
  /* hot tip */
  coal(g, R, -0.2, -31.8, 1.2);
  /* rag binding at the grip */
  g.fillStyle = k.tone('#5a4c40', -0.1);
  for (var j = 0; j < 4; j++) { g.save(); g.translate(0, 2 - j * 1.6); g.rotate(-0.25); g.fillRect(-1.4, -0.5, 2.8, 1.0); g.restore(); }
}, { attach: 'hand', bounds: [-5, -37, 5, 9] });

/* the Ember Axeman's Dane axe: long ash-wood haft, wide bearded head, cutting edge red hot */
U.part('ash_daneaxe', function (g, k) {
  var R = k.rnd, top = -60;
  charWood(g, k, -0.65, 0.65, top - 1.5, 26, 4);
  g.fillStyle = k.tone('#3a3029', -0.3); g.fillRect(-0.9, 23.5, 1.8, 2.6);
  g.save(); g.translate(0, top); g.scale(1.6, 1.6);
  g.beginPath();
  g.moveTo(-1.0, -2.4); g.lineTo(1.0, -2.4);
  g.quadraticCurveTo(3.6, -2.8, 6.0, -5.0);
  g.quadraticCurveTo(9.4, -1.5, 8.6, 7.0);
  g.quadraticCurveTo(6.2, 5.6, 4.8, 8.2);
  g.quadraticCurveTo(3.8, 3.4, 1.0, 1.9);
  g.lineTo(-1.0, 1.9); g.quadraticCurveTo(-2.0, 0, -1.0, -2.4); g.closePath();
  g.fillStyle = lg(g, 0, -5, 0, 8, [0, k.tone('#4a4644', k.kx < 0 ? 0.25 : 0), 0.4, k.tone('#3a3634', -0.25), 1, k.tone('#2a2422', -0.6)]); g.fill();
  /* heat creeping in from the edge: dark iron -> red -> orange -> white-yellow edge */
  g.save(); g.clip();
  g.fillStyle = lg(g, 3.2, 0, 9.2, 0, [0, 'rgba(120,20,0,0)', 0.35, 'rgba(170,40,8,0.7)', 0.65, 'rgba(255,110,20,0.95)', 0.88, EMB_HOT, 1, EMB_CORE]);
  g.fillRect(2, -6, 8, 15);
  g.restore();
  /* forge scale near the eye */
  g.fillStyle = 'rgba(10,8,8,0.7)'; g.beginPath(); g.ellipse(0, -0.2, 0.8, 1.5, 0, 0, TAU); g.fill();
  g.fillStyle = 'rgba(255,200,120,0.35)';
  for (var i = 0; i < 6; i++) g.fillRect(1 + R() * 3, -1.5 + R() * 3, 0.3, 0.25);
  g.restore();
  /* iron langets down the haft */
  g.fillStyle = k.tone('#4a4644', -0.35); g.fillRect(-0.8, top + 3, 1.6, 7);
}, { attach: 'hand', bounds: [-3, -70, 17, 28] });

/* the Hall-Guard's spear: blackened shaft, leaf blade with a burnt-blue sheen and a glowing socket */
U.part('ash_spear', function (g, k) {
  charWood(g, k, -0.55, 0.55, -64, 40, 3);
  g.fillStyle = k.tone('#4a4440', -0.5); g.fillRect(-0.7, 38.5, 1.4, 2.2);
  g.fillStyle = steel(g, k, '#5a5450', -0.8, 0.8); g.fillRect(-0.8, -68, 1.6, 5);
  g.beginPath(); g.moveTo(0, -86); g.quadraticCurveTo(2.2, -77, 1.7, -71); g.quadraticCurveTo(0.9, -68.4, 0, -67.6); g.quadraticCurveTo(-0.9, -68.4, -1.7, -71); g.quadraticCurveTo(-2.2, -77, 0, -86); g.closePath();
  g.fillStyle = steel(g, k, '#625a56', -2.2, 2.2); g.fill();
  g.save(); g.clip();
  g.fillStyle = lg(g, 0, -86, 0, -67, [0, 'rgba(90,110,150,0.25)', 0.55, 'rgba(160,80,40,0.3)', 1, 'rgba(255,120,30,0.75)']); g.fillRect(-3, -87, 6, 20);
  g.restore();
  g.strokeStyle = 'rgba(255,200,140,0.6)'; g.lineWidth = 0.2; g.beginPath(); g.moveTo(0, -85); g.lineTo(0, -69); g.stroke();
  crack(g, [[-0.6, -64.5], [0.6, -63.6]], 0.3);
}, { attach: 'hand', bounds: [-3, -88, 3, 42] });

/* the Cinder Witch's staff: a charred crooked stick, an iron cage at the top holding a live coal */
U.part('ash_coalstaff', function (g, k) {
  var R = k.rnd;
  g.save(); g.beginPath(); g.rect(-3, -60, 6, 101); g.clip();
  g.beginPath(); g.moveTo(-0.7, 40); g.lineTo(0.7, 40); g.quadraticCurveTo(1.6, 0, 0.9, -30); g.quadraticCurveTo(0.4, -46, 1.4, -60); g.lineTo(-0.4, -60); g.quadraticCurveTo(-1.0, -46, -0.6, -30); g.quadraticCurveTo(0, 0, -0.7, 40); g.closePath();
  g.fillStyle = k.cyl(g, -1.2, 1.6, '#2f2620', -0.05); g.fill();
  g.restore();
  crack(g, [[0.4, -20], [0.1, -17], [0.5, -14]], 0.2);
  crack(g, [[0.3, 8], [0.7, 11]], 0.18);
  /* cage prongs */
  g.strokeStyle = k.tone('#3c3836', -0.2); g.lineWidth = 0.55; g.lineCap = 'round';
  var cx = 0.5, cy = -65;
  g.beginPath(); g.moveTo(cx - 0.6, -59.5); g.quadraticCurveTo(cx - 4.2, -64, cx - 1.6, -69.4); g.stroke();
  g.beginPath(); g.moveTo(cx + 0.6, -59.5); g.quadraticCurveTo(cx + 4.2, -64, cx + 1.6, -69.4); g.stroke();
  /* the coal */
  coal(g, R, cx, cy, 3.4);
  /* front prong over the coal */
  g.strokeStyle = k.tone('#3c3836', 0.05); g.lineWidth = 0.5;
  g.beginPath(); g.moveTo(cx, -59.6); g.quadraticCurveTo(cx + 1.2, -64.6, cx, -69.8); g.stroke();
  g.fillStyle = k.tone('#3c3836', -0.2); g.fillRect(cx - 1.2, -60.2, 2.4, 1.1);
  /* charm cords */
  g.strokeStyle = 'rgba(120,96,70,0.8)'; g.lineWidth = 0.22;
  g.beginPath(); g.moveTo(cx - 0.4, -58.6); g.quadraticCurveTo(cx - 1.6, -55, cx - 1.2, -52); g.stroke();
  g.fillStyle = k.tone('#d8cbb0', -0.2); g.beginPath(); g.ellipse(cx - 1.2, -51.5, 0.45, 0.7, 0, 0, TAU); g.fill();
}, { attach: 'hand', bounds: [-9, -75, 10, 42] });

/* the Feast-Warden's carving blade: a long, broad-backed seax-shape knife, grease-blackened, edge glowing */
U.part('ash_carver', function (g, k) {
  var c = '#625c58';
  g.fillStyle = k.cyl(g, -1.0, 1.0, '#3a2a20', -0.1); g.fillRect(-1.0, -1.8, 2.0, 8.5);
  g.fillStyle = k.tone('#8a7a5a', -0.2);
  for (var i = 0; i < 3; i++) g.fillRect(-1.1, 0 + i * 2.4, 2.2, 0.5);
  g.fillRect(-1.6, -2.8, 3.2, 1.2);
  g.beginPath(); g.moveTo(-1.6, -2.8); g.lineTo(2.4, -2.8); g.quadraticCurveTo(4.4, -14, 3.6, -24); g.quadraticCurveTo(2.2, -30, -1.6, -32.5); g.quadraticCurveTo(-1.9, -18, -1.6, -2.8); g.closePath();
  g.fillStyle = steel(g, k, c, -1.9, 4.2); g.fill();
  g.save(); g.clip();
  g.fillStyle = 'rgba(14,10,8,0.5)'; g.fillRect(-1.9, -33, 1.5, 31);
  g.fillStyle = lg(g, 1.2, 0, 4.4, 0, [0, 'rgba(200,50,10,0)', 0.55, 'rgba(255,100,20,0.8)', 1, EMB_HOT]); g.fillRect(1.2, -28, 3.4, 25);
  g.restore();
  g.strokeStyle = 'rgba(10,8,8,0.6)'; g.lineWidth = 0.25; g.beginPath(); g.moveTo(-1.0, -4); g.lineTo(-0.9, -28); g.stroke();
}, { attach: 'hand', bounds: [-3, -35, 6, 8] });

/* the King's great sword: a long two-hand blade, dark steel, an ember-lit fuller */
U.part('ash_greatsword', function (g, k) {
  var c = '#6a6460';
  /* long grip and wheel pommel */
  g.fillStyle = k.cyl(g, -1.0, 1.0, '#2c201a', -0.1); g.fillRect(-1.0, -2.6, 2.0, 10.5);
  g.strokeStyle = k.tone('#a68a4a', -0.1); g.lineWidth = 0.25;
  for (var i = 0; i < 7; i++) { g.beginPath(); g.moveTo(-1.0, -1.8 + i * 1.4); g.lineTo(1.0, -1.0 + i * 1.4); g.stroke(); }
  g.beginPath(); g.ellipse(0, 9.6, 2.4, 1.8, 0, 0, TAU);
  g.fillStyle = lg(g, -2.4, 8, 2.4, 11, [0, k.tone('#c9a24e', 0.35), 0.5, k.tone('#a07a32', -0.1), 1, k.tone('#5a3e18', -0.5)]); g.fill();
  /* lobed guard */
  g.beginPath(); g.moveTo(-5.2, -3.6); g.quadraticCurveTo(0, -5.2, 5.2, -3.6); g.lineTo(5.0, -2.2); g.quadraticCurveTo(0, -3.2, -5.0, -2.2); g.closePath();
  g.fillStyle = lg(g, 0, -5, 0, -2, [0, k.tone('#c9a24e', 0.4), 1, k.tone('#5a3e18', -0.4)]); g.fill();
  /* blade */
  var bl = 62;
  g.beginPath(); g.moveTo(-1.9, -4.4); g.lineTo(1.9, -4.4); g.lineTo(1.5, -4.4 - bl + 6); g.lineTo(0, -4.4 - bl); g.lineTo(-1.5, -4.4 - bl + 6); g.closePath();
  g.fillStyle = steel(g, k, c, -1.9, 1.9); g.fill();
  g.save(); g.clip();
  g.fillStyle = 'rgba(16,12,12,0.45)'; g.fillRect(-1.9, -4.4 - bl, 3.8, bl);
  g.restore();
  /* the fuller: a seam of fire down the middle */
  g.fillStyle = 'rgba(160,30,6,0.7)'; g.fillRect(-0.55, -4.4 - bl + 8, 1.1, bl - 10);
  g.fillStyle = lg(g, 0, -4.4 - bl + 8, 0, -6, [0, EMB, 0.5, EMB_HOT, 1, EMB]); g.fillRect(-0.28, -4.4 - bl + 9, 0.56, bl - 12);
  /* bright edges */
  g.strokeStyle = 'rgba(255,215,170,0.55)'; g.lineWidth = 0.18;
  g.beginPath(); g.moveTo(k.kx < 0 ? -1.85 : 1.85, -5); g.lineTo(k.kx < 0 ? -1.45 : 1.45, -4.4 - bl + 6); g.stroke();
}, { attach: 'hand', bounds: [-6, -70, 6, 13] });

/* ---------------------------------------------------------------- kit */

/* ember cracks across the ashen face and neck (drawn over the head, head coordinates) */
U.part('ash_scars', function (g, k) {
  var R = k.rnd, s = k.B.headS, ht = k.cfg.head.type;
  g.save(); g.scale(s, s);
  /* cheek, from under the eye down to the jaw */
  crack(g, jag(R, 3.3 + R() * 0.6, -10.0, 2.4 + R() * 0.8, -6.4, 4, 0.7), 0.17);
  /* neck */
  crack(g, jag(R, 1.2, -5.6, -0.6 + R(), -0.6, 4, 0.9), 0.2);
  crack(g, jag(R, -1.6, -3.4, -2.6, 0.4, 3, 0.6), 0.14);
  if (ht === 'none') { /* brow and temple on the bare heads */
    crack(g, jag(R, -1.6, -14.8, 2.6, -13.6, 4, 0.7), 0.16);
    crack(g, jag(R, -0.8, -12.4, -2.4, -9.6, 3, 0.5), 0.13);
  }
  g.restore();
}, { attach: 'head', bounds: [-8, -20, 8, 4] });

/* the King's brow: a ring of glowing cracks where a crown would sit, and nothing else */
U.part('ash_nocrown', function (g, k) {
  var R = k.rnd, s = k.B.headS;
  g.save(); g.scale(s, s);
  var pts = [], n = 10;
  for (var i = 0; i <= n; i++) { var t = i / n; pts.push([-4.9 + t * 10.0, -13.0 - Math.sin(t * PI) * 1.6 - t * 1.1 + (R() - 0.5) * 0.45]); }
  crack(g, pts, 0.24);
  crack(g, jag(R, 1.0, -15.0, 1.6, -11.8, 3, 0.4), 0.13);
  crack(g, jag(R, 3.6, -14.8, 3.2, -12.6, 2, 0.3), 0.12);
  g.restore();
}, { attach: 'head', bounds: [-8, -20, 8, 4] });

/* an iron thrall-collar */
U.part('ash_collar', function (g, k) {
  g.beginPath(); g.ellipse(0.6, -1.0, 4.0, 1.3, -0.08, 0, TAU);
  g.lineWidth = 1.1; g.strokeStyle = k.tone('#4a4440', -0.2); g.stroke();
  g.lineWidth = 0.3; g.strokeStyle = k.tone('#8a7e70', 0.3); g.beginPath(); g.ellipse(0.6, -1.4, 4.0, 1.3, -0.08, PI * 1.1, PI * 1.9); g.stroke();
  g.fillStyle = k.tone('#4a4440', -0.1); g.beginPath(); g.arc(4.2, -0.4, 0.8, 0, TAU); g.fill();
  /* a short length of chain */
  g.strokeStyle = k.tone('#4a4440', -0.3); g.lineWidth = 0.35;
  for (var i = 0; i < 3; i++) { g.beginPath(); g.ellipse(4.4 + i * 0.25, 1.0 + i * 1.3, 0.45, 0.75, 0.2, 0, TAU); g.stroke(); }
}, { attach: 'front', layer: 'front', bounds: [-5, -4, 7, 6], at: [0, 0.5] });

/* burn holes through a thrall's tunic, the edges still glowing */
U.part('ash_burns', function (g, k) {
  var R = k.rnd;
  var holes = [[-3.5, 14, 2.4], [4.0, 21, 1.8], [-1.0, 27, 2.0]];
  for (var i = 0; i < holes.length; i++) {
    var h = holes[i], x = h[0], y = h[1], r = h[2];
    g.beginPath();
    for (var j = 0; j < 10; j++) { var a = j / 10 * TAU, rr = r * (0.7 + R() * 0.5); if (j) g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.8); else g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.8); }
    g.closePath();
    g.fillStyle = 'rgba(20,10,8,0.9)'; g.fill();
    g.lineWidth = 0.55; g.strokeStyle = EMB; g.stroke();
    g.lineWidth = 0.2; g.strokeStyle = EMB_HOT; g.stroke();
    /* grey ashen skin showing inside */
    g.fillStyle = 'rgba(110,104,98,0.75)'; g.beginPath(); g.ellipse(x + 0.2, y + 0.2, r * 0.45, r * 0.32, 0, 0, TAU); g.fill();
  }
  /* soot smears */
  g.fillStyle = 'rgba(8,6,6,0.35)';
  for (var s = 0; s < 6; s++) { g.beginPath(); g.ellipse(-6 + R() * 12, 6 + R() * 26, 1.5 + R() * 2, 0.8 + R(), R() * 3, 0, TAU); g.fill(); }
}, { attach: 'front', layer: 'front', bounds: [-9, 2, 9, 32] });

/* a long scorched cloak (used instead of the module cloak so its burnt hem can glow) */
function cloakPainter(L, wide, colour, fur) {
  return function (g, k) {
    var R = k.rnd, c = colour, xb = -14 - wide, xf = 9 + wide * 0.3;
    g.beginPath();
    g.moveTo(-8.5, 1.0); g.quadraticCurveTo(0, -2.2, 8, 1.4);
    g.bezierCurveTo(xf + 1, 14, xf + 2, L * 0.6, xf + 2, L - 2);
    var n = 16, hem = [];
    for (var i = 1; i <= n; i++) {
      var t = i / n, x = xf + 2 + (xb - 4 - xf - 2) * t + (R() - 0.5) * 1.2, y = L - 2 + Math.sin(t * PI) * 3 + (i % 2 ? -1.2 - R() * 3.2 : R() * 1.2) * (0.5 + R() * 0.8);
      hem.push([x, y]); g.lineTo(x, y);
    }
    g.bezierCurveTo(xb - 2, L * 0.6, xb + 2, 12, -8.5, 1.0); g.closePath();
    g.fillStyle = k.cyl(g, xb - 4, xf + 2, c, -0.35); g.fill();
    g.save(); g.clip();
    g.strokeStyle = 'rgba(4,4,6,0.45)'; g.lineWidth = 1.0;
    var fl = [[-6, 4, -10, L * 0.5, -15, L], [-2, 3, -4, L * 0.5, -7, L], [3, 3, 4, L * 0.5, 5, L], [-10, 10, -15, L * 0.6, -20, L - 1]];
    for (var f = 0; f < fl.length; f++) { var q = fl[f]; g.beginPath(); g.moveTo(q[0], q[1]); g.quadraticCurveTo(q[2], q[3], q[4], q[5]); g.stroke(); }
    g.strokeStyle = 'rgba(255,190,130,0.12)'; g.lineWidth = 0.5;
    for (f = 0; f < fl.length; f++) { q = fl[f]; g.beginPath(); g.moveTo(q[0] + 0.8, q[1]); g.quadraticCurveTo(q[2] + 0.8, q[3], q[4] + 0.8, q[5]); g.stroke(); }
    /* scorch: the lower third goes to char and ash */
    g.fillStyle = lg(g, 0, L * 0.45, 0, L + 2, [0, 'rgba(10,8,8,0)', 0.6, 'rgba(10,8,8,0.55)', 1, 'rgba(10,8,8,0.85)']); g.fillRect(xb - 6, L * 0.4, xf - xb + 12, L);
    g.fillStyle = 'rgba(0,0,0,0.0)';
    g.restore();
    /* the burning hem: an ember line along the ragged edge */
    var hp = [[xf + 2, L - 2]].concat(hem);
    crack(g, hp, 0.2);
    for (var e = 0; e < 7; e++) { var p = hem[(R() * hem.length) | 0]; coal(g, R, p[0] + (R() - 0.5), p[1] - 1 - R() * 2, 0.45 + R() * 0.35); }
    /* a few holes burnt through higher up */
    for (var h = 0; h < 3; h++) {
      var hx = xb + 4 + R() * (xf - xb - 6), hy = L * (0.55 + R() * 0.25);
      g.beginPath(); g.ellipse(hx, hy, 0.9 + R() * 0.8, 0.6 + R() * 0.5, R() * 3, 0, TAU);
      g.fillStyle = 'rgba(6,4,4,0.9)'; g.fill(); g.lineWidth = 0.35; g.strokeStyle = EMB; g.stroke();
    }
    if (fur) { /* a dark fur collar at the shoulders */
      g.beginPath(); g.moveTo(-10, 4); g.quadraticCurveTo(0, -3.5, 9.5, 3.5); g.lineTo(9, 6.5); g.quadraticCurveTo(0, 1, -10, 7.5); g.closePath();
      g.fillStyle = lg(g, 0, -3, 0, 8, [0, k.tone(fur, 0.25), 1, k.tone(fur, -0.6)]); g.fill();
      g.strokeStyle = k.tone(fur, 0.1, 0.6); g.lineWidth = 0.25;
      for (var s2 = 0; s2 < 40; s2++) { var fx = -10 + R() * 19, fy = 1 + R() * 5; g.beginPath(); g.moveTo(fx, fy); g.lineTo(fx + (R() - 0.5) * 0.8, fy + 1.4); g.stroke(); }
    }
  };
}
U.part('ash_kingcloak', cloakPainter(66, 6, '#6e2018', '#6a5e56'), { attach: 'back', layer: 'front', bounds: [-26, -6, 16, 72], at: [-0.5, 0] });
U.part('ash_witchcloak', cloakPainter(50, 1, '#6a3222', null), { attach: 'back', layer: 'front', bounds: [-20, -6, 13, 56], at: [-0.5, 0] });
U.part('ash_wardencloak', cloakPainter(44, 3, '#5e5248', null), { attach: 'back', layer: 'front', bounds: [-22, -6, 14, 50], at: [-0.5, 0] });

/* the King's cloak edge across the chest and a great ring brooch */
U.part('ash_kingbrooch', function (g, k) {
  var c = '#5e1c18';
  g.beginPath(); g.moveTo(-6, 0.5); g.quadraticCurveTo(1, 3.6, 10.2, 2.0); g.lineTo(10.4, 5.4); g.quadraticCurveTo(1.5, 7.6, -5.6, 4.0); g.closePath();
  g.fillStyle = lg(g, 0, 0, 0, 7, [0, k.tone(c, 0.25), 0.5, k.tone(c, -0.2), 1, k.tone(c, -0.7)]); g.fill();
  g.beginPath(); g.arc(-4.6, 2.4, 2.1, 0, TAU); g.lineWidth = 0.8;
  g.strokeStyle = lg(g, -6.7, 0, -2.5, 5, [0, '#ffe2a0', 0.4, '#b98a3a', 1, '#4a3010']); g.stroke();
  g.lineWidth = 0.45; g.strokeStyle = '#d9b060'; g.beginPath(); g.moveTo(-6.2, 4.8); g.lineTo(-2.4, -0.4); g.stroke();
  g.fillStyle = EMB_HOT; g.beginPath(); g.arc(-4.6, 0.3, 0.45, 0, TAU); g.fill();
}, { attach: 'front', layer: 'front', bounds: [-8, -2, 12, 9] });

/* the Feast-Warden's leather apron, scorched and grease-dark */
U.part('ash_apron', function (g, k) {
  var R = k.rnd, c = '#9a7a56';
  g.beginPath(); g.moveTo(-7.5, 22); g.quadraticCurveTo(1, 20.6, 10.6, 21.4);
  g.quadraticCurveTo(12.4, 40, 11.2, 56); g.lineTo(9, 57.2); g.lineTo(6.5, 55.4); g.lineTo(3.4, 57.6); g.lineTo(0, 55.6); g.lineTo(-3, 57.2); g.lineTo(-6, 55.2);
  g.quadraticCurveTo(-9.4, 40, -7.5, 22); g.closePath();
  g.fillStyle = k.cyl(g, -9.4, 12.4, c, -0.15); g.fill();
  g.save(); g.clip();
  g.fillStyle = lg(g, 0, 22, 0, 58, [0, 'rgba(255,190,130,0.08)', 0.4, 'rgba(0,0,0,0)', 1, 'rgba(6,4,4,0.6)']); g.fillRect(-10, 20, 24, 40);
  for (var i = 0; i < 7; i++) { g.fillStyle = 'rgba(8,6,6,' + (0.12 + R() * 0.18).toFixed(2) + ')'; g.beginPath(); g.ellipse(-6 + R() * 16, 26 + R() * 28, 0.6 + R() * 1.0, 0.4 + R() * 0.7, R() * 3, 0, TAU); g.fill(); }
  g.strokeStyle = 'rgba(10,6,4,0.35)'; g.lineWidth = 0.4; g.beginPath(); g.moveTo(1.5, 22); g.quadraticCurveTo(2, 38, 1.2, 55); g.stroke();
  /* scorch from below */
  g.fillStyle = lg(g, 0, 44, 0, 58, [0, 'rgba(10,6,4,0)', 1, 'rgba(10,6,4,0.7)']); g.fillRect(-10, 44, 24, 15);
  g.restore();
  crack(g, [[11.2, 56], [9, 57.2], [6.5, 55.4], [3.4, 57.6], [0, 55.6], [-3, 57.2], [-6, 55.2]], 0.26);
  crack(g, jag(R, 6, 50, 8.5, 44, 3, 0.8), 0.16);
  /* neck strap */
  g.strokeStyle = k.tone(c, -0.3); g.lineWidth = 0.9;
  g.beginPath(); g.moveTo(-6.6, 22.4); g.lineTo(-3.6, 1.6); g.moveTo(9.6, 21.6); g.lineTo(4.6, 1.4); g.stroke();
}, { attach: 'front', layer: 'front', bounds: [-11, -1, 14, 59] });

/* the steward's ring of keys at the hip */
U.part('ash_keys', function (g, k) {
  g.lineWidth = 0.45; g.strokeStyle = k.tone('#8a7a5a', 0.1); g.beginPath(); g.arc(0, 2.2, 1.9, 0, TAU); g.stroke();
  var a = [-0.7, -0.2, 0.35, 0.8];
  for (var i = 0; i < a.length; i++) {
    g.save(); g.translate(0, 3.6); g.rotate(a[i]);
    g.fillStyle = k.tone('#6a604e', i % 2 ? -0.2 : 0.1); g.fillRect(-0.25, 0, 0.5, 5.5); g.fillRect(-0.25, 4.6, 1.4, 0.5); g.fillRect(-0.25, 3.6, 1.0, 0.4);
    g.restore();
  }
}, { attach: 'hip', layer: 'front', bounds: [-6, -1, 6, 11], at: [-3.5, -3.5] });

/* the roasting spit, slung across the Warden's back: a long iron rod with a crank */
U.part('ash_spit', function (g, k) {
  /* rod from the crank (top, behind the head) to the point (hidden behind the body) */
  g.fillStyle = k.cyl(g, -0.6, 0.6, '#4a4542', 0.05); g.fillRect(-0.6, -44, 1.2, 76);
  g.beginPath(); g.moveTo(-0.6, 32); g.lineTo(0, 36); g.lineTo(0.6, 32); g.closePath(); g.fillStyle = k.tone('#5a5452', 0.1); g.fill();
  /* crank handle */
  g.strokeStyle = k.tone('#4a4542', -0.1); g.lineWidth = 1.0; g.lineCap = 'round';
  g.beginPath(); g.moveTo(0, -44); g.lineTo(0, -46.5); g.lineTo(-4.6, -46.5); g.lineTo(-4.6, -49.5); g.stroke();
  g.fillStyle = k.tone('#3a2a20', 0); g.fillRect(-5.5, -53, 1.8, 3.8);
  /* the rod still glows from the fire along its middle */
  g.fillStyle = lg(g, 0, -30, 0, 10, [0, 'rgba(255,110,20,0)', 0.5, 'rgba(255,120,30,0.95)', 1, 'rgba(255,110,20,0)']); g.fillRect(-0.6, -30, 1.2, 40);
  g.fillStyle = EMB_HOT; g.fillRect(-0.22, -16, 0.44, 12);
  /* an iron spit-dog (the meat clamp) part way down */
  g.fillStyle = k.tone('#4a4542', -0.1); g.fillRect(-1.6, -36, 3.2, 1.1);
}, { attach: 'back', layer: 'front', bounds: [-7, -55, 5, 38], angle: -0.45, at: [-6, 12] });

/* the witch's ash-pouch and a string of charred bone charms */
U.part('ash_charms', function (g, k) {
  var R = k.rnd;
  g.strokeStyle = 'rgba(110,90,66,0.9)'; g.lineWidth = 0.25;
  g.beginPath(); g.moveTo(-3, 0); g.quadraticCurveTo(0, 3.5, 3.4, 0.2); g.stroke();
  for (var i = 0; i < 5; i++) {
    var t = i / 4, x = -3 + 6.4 * t, y = Math.sin(t * PI) * 2.6;
    g.fillStyle = k.tone(i % 2 ? '#b8ac98' : '#3a302a', -0.1 - R() * 0.2);
    g.beginPath(); g.ellipse(x, y + 1.0, 0.45, 0.9, 0, 0, TAU); g.fill();
  }
  coal(g, R, 0.3, 4.4, 0.55);
}, { attach: 'hip', layer: 'front', bounds: [-5, -2, 5, 7], at: [1.5, -2.5] });

/* smouldering embers along the axeman.s bear-fur mantle */
U.part('ash_smoulder', function (g, k) {
  var R = k.rnd;
  for (var i = 0; i < 5; i++) coal(g, R, -9 + R() * 18, 6 + R() * 4, 0.35 + R() * 0.3);
  crack(g, [[-10, 7.5], [-6, 9], [-2, 8.2], [3, 9.6], [7, 8], [9.5, 6]], 0.18);
}, { attach: 'front', layer: 'front', bounds: [-12, 2, 12, 12], at: [-0.4, 0] });

/* ---------------------------------------------------------------- the Ashen */
var ASH_SKIN = '#c6c0ba';

U.define('ash_thrall', {
  name: 'Ash Thrall', build: 'slim', sex: 'm', heightScale: 0.98, accent: '#c8582a',
  skin: ASH_SKIN, hair: { style: 'short', color: '#2a2624' }, beard: { style: 'stubble', color: '#2e2a28' },
  head: { type: 'none' },
  torso: { type: 'tunic', tunic: '#8a7a64', length: 'thigh', belt: '#4a3424' },
  legs: { trousers: '#5e544a', wraps: '#7e7060', shoes: '#2e241c' },
  weapon: { type: 'ash_club', wood: '#2e2621' },
  attack: 'chop', attackKind: 'melee', projectile: null,
  extras: ['ash_burns', 'ash_collar', 'ash_scars'],
  fx: { ash: true, sparks: true, eyeGlow: '#ff6a1a', breath: 0 }, seed: 6101
});

U.define('ash_axeman', {
  name: 'Ember Axeman', build: 'broad', sex: 'm', heightScale: 1.06, accent: '#ff8a1e',
  skin: ASH_SKIN, hair: { style: 'none', color: '#3a3532' }, beard: { style: 'forked', color: '#2e2a28' },
  head: { type: 'none' },
  torso: { type: 'mail-short', tunic: '#7a3620', length: 'knee', mail: '#77726c', belt: '#3a2a1e' },
  legs: { trousers: '#423c36', wraps: '#5c5248', shoes: '#2e241c' },
  mantle: { type: 'bear', color: '#625650' },
  weapon: { type: 'ash_daneaxe', wood: '#2e2621' },
  attack: 'chop', attackKind: 'melee', projectile: null,
  extras: ['ash_smoulder', 'ash_scars', 'seax'],
  fx: { ash: true, sparks: true, eyeGlow: '#ff9a2a', breath: 0 }, seed: 6203
});

U.define('ash_guard', {
  name: 'Hall-Guard', build: 'broad', sex: 'm', heightScale: 1.05, accent: '#d89a3a',
  skin: ASH_SKIN, hair: { style: 'short', color: '#2a2624' }, beard: { style: 'full', color: '#3c3734' },
  head: { type: 'spectacle', metal: '#827a74' },
  torso: { type: 'mail', tunic: '#5e5046', length: 'knee', mail: '#7a7570', belt: '#3a2a1e' },
  legs: { trousers: '#423c36', wraps: '#5c5248', shoes: '#2e241c' },
  cloak: { color: '#6e4428', length: 'calf', pin: true, ragged: true },
  shield: { shape: 'round', size: 0.9, pattern: 'rings', colors: ['#3a302a', '#a8521e'], rim: 'iron', faded: true },
  weapon: { type: 'ash_spear', wood: '#2e2621' },
  attack: 'thrust', attackKind: 'melee', projectile: null,
  extras: ['ash_scars', 'sword'],
  fx: { ash: true, sparks: true, eyeGlow: '#ffb03a', breath: 0 }, seed: 6307
});

U.define('cinder_witch', {
  name: 'Cinder Witch', build: 'slim', sex: 'f', heightScale: 0.97, accent: '#ff4a1c',
  skin: ASH_SKIN, hair: { style: 'long', color: '#2a2624' }, beard: { style: 'none' },
  head: { type: 'hood', color: '#7a3a26' },
  torso: { type: 'robe', tunic: '#6a5a50', length: 'ankle', belt: '#5a3a24' },
  legs: { trousers: '#3a322e', wraps: null, shoes: '#2e241c' },
  weapon: { type: 'ash_coalstaff', wood: '#2f2620' },
  attack: 'cast', attackKind: 'magic', projectile: 'bolt',
  extras: ['ash_witchcloak', 'ash_charms', 'ash_scars'],
  fx: { ash: true, sparks: true, eyeGlow: '#ff5a1a', breath: 0 }, seed: 6409
});

U.define('feast_warden', {
  name: 'The Feast-Warden', build: 'huge', sex: 'm', heightScale: 1.25, accent: '#e8a640',
  skin: ASH_SKIN, hair: { style: 'short', color: '#1e1a18' }, beard: { style: 'full', color: '#2a2624' },
  head: { type: 'browband', color: '#8a4a26' },
  torso: { type: 'tunic', tunic: '#7e4626', length: 'knee', belt: '#2e2014' },
  legs: { trousers: '#423a34', wraps: '#5c5046', shoes: '#2e241c' },
  mantle: { type: 'bear', color: '#4a3e36' },
  weapon: { type: 'ash_carver' },
  attack: 'chop', attackKind: 'melee', projectile: null,
  extras: ['ash_wardencloak', 'ash_spit', 'ash_apron', 'ash_keys', 'ash_scars'],
  fx: { ash: true, sparks: true, eyeGlow: '#ffb84a', breath: 0 }, seed: 6511
});

U.define('unwritten_king', {
  name: 'The King Who Was Never Crowned', build: 'broad', sex: 'm', heightScale: 1.45, accent: '#ffcc55',
  skin: '#cdc6be', hair: { style: 'long', color: '#b4aea6' }, beard: { style: 'long', color: '#c2bcb4' },
  head: { type: 'none' },
  torso: { type: 'mail', tunic: '#7a221a', length: 'ankle', mail: '#a49e96', belt: '#3a2414' },
  legs: { trousers: '#3a2a26', wraps: '#5a3a30', shoes: '#2a2018' },
  mantle: { type: 'collar', color: '#7a6e64' },
  weapon: { type: 'ash_greatsword' },
  attack: 'chop', attackKind: 'melee', projectile: null,
  extras: ['ash_kingcloak', 'ash_kingbrooch', 'ash_scars', 'ash_nocrown'],
  fx: { ash: true, sparks: true, eyeGlow: '#ffd060', breath: 0 }, seed: 6613
});
})();
