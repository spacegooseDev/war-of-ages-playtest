/* =============================================================================
 * War of Ages - enemy roster A: chapters 1 and 2
 *   Chapter 1 "The Shore That Never Thawed": the Frostbound (fx.frost, cold
 *   blue-grey, rimed kit, cold eye glow, breath mist).
 *   Chapter 2 "The Fleet That Never Sailed": the Drowned (fx.drowned plus kelp,
 *   barnacles, nets and dripping cloth; sea-green accents, no breath).
 * Loaded after art-units.js. Parts are prefixed "foe_".
 * ========================================================================== */
(function () {
'use strict';
var W = window.WOA; if (!W || !W.Units) return;
var U = W.Units, TAU = Math.PI * 2;

/* ---------------------------------------------------------------- helpers */
function shaft(g, k, y0, y1, w, c) { g.fillStyle = k.cyl(g, -w / 2, w / 2, c || k.pal.wood, -0.15); g.fillRect(-w / 2, y0, w, y1 - y0); }
function grad(g, x0, y0, x1, y1, st) { var q = g.createLinearGradient(x0, y0, x1, y1); for (var i = 0; i < st.length; i += 2) q.addColorStop(st[i], st[i + 1]); return q; }
function rgrad(g, x, y, r, st) { var q = g.createRadialGradient(x, y, 0, x, y, r); for (var i = 0; i < st.length; i += 2) q.addColorStop(st[i], st[i + 1]); return q; }
/* one ribbon of kelp hanging from (x,y), length L, swaying side to side */
function kelp(g, k, x, y, L, w, sway, c) {
  var n = 8, i, pts = [], R = k.rnd;
  for (i = 0; i <= n; i++) { var t = i / n; pts.push([x + Math.sin(t * 5.2 + sway) * 1.4 * t + sway * t * 2.2, y + L * t]); }
  g.beginPath(); g.moveTo(pts[0][0] - w * 0.5, pts[0][1]);
  for (i = 1; i <= n; i++) { var ww = w * (0.5 + 0.5 * Math.sin(i * 1.3 + sway)) * (1 - i / n * 0.45); g.lineTo(pts[i][0] - ww, pts[i][1]); }
  g.lineTo(pts[n][0], pts[n][1] + 1.2);
  for (i = n; i >= 0; i--) { var w2 = w * (0.5 + 0.5 * Math.cos(i * 1.1 + sway)) * (1 - i / n * 0.45); g.lineTo(pts[i][0] + w2, pts[i][1]); }
  g.closePath();
  g.fillStyle = grad(g, x - w, 0, x + w, 0, k.kx < 0 ? [0, k.tone(c, 0.25), 0.5, k.tone(c, -0.2), 1, k.tone(c, -0.7)] : [0, k.tone(c, -0.7), 0.5, k.tone(c, -0.2), 1, k.tone(c, 0.25)]);
  g.fill();
  g.strokeStyle = k.tone(c, 0.5, 0.45); g.lineWidth = 0.18;
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (i = 1; i <= n; i++) g.lineTo(pts[i][0], pts[i][1]); g.stroke();
  if (R() < 0.6) { g.fillStyle = k.tone('#6b6a3a', -0.1); g.beginPath(); g.ellipse(pts[n >> 1][0], pts[n >> 1][1], 0.7, 1.0, 0, 0, TAU); g.fill(); }
}
function barnacle(g, k, x, y, r) {
  g.fillStyle = k.tone('#bdb8a6', -0.35);
  g.beginPath(); g.ellipse(x, y, r, r * 0.8, 0, 0, TAU); g.fill();
  g.fillStyle = grad(g, x - r, y - r, x + r, y + r, [0, k.tone('#e4dfcc', k.kx < 0 ? 0.35 : -0.1), 1, k.tone('#8f8a78', -0.5)]);
  g.beginPath(); g.moveTo(x - r, y + r * 0.4); g.lineTo(x - r * 0.45, y - r * 0.7); g.lineTo(x + r * 0.45, y - r * 0.7); g.lineTo(x + r, y + r * 0.4); g.closePath(); g.fill();
  g.fillStyle = 'rgba(12,16,18,0.85)'; g.beginPath(); g.ellipse(x, y - r * 0.55, r * 0.35, r * 0.18, 0, 0, TAU); g.fill();
}
function barnCluster(g, k, x, y, n, s) { var R = k.rnd; for (var i = 0; i < n; i++) barnacle(g, k, x + (R() - 0.5) * s * 3, y + (R() - 0.5) * s * 2, s * (0.45 + R() * 0.5)); }
function slime(g, k, x, y, rx, ry) { g.fillStyle = 'rgba(60,96,62,0.55)'; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill(); }
function drip(g, x, y, L) {
  g.strokeStyle = 'rgba(20,40,40,0.55)'; g.lineWidth = 0.45; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + L); g.stroke();
  g.fillStyle = 'rgba(150,200,190,0.6)'; g.beginPath(); g.ellipse(x, y + L + 0.5, 0.4, 0.6, 0, 0, TAU); g.fill();
}
function ice(g, k, pts, a) {
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.closePath();
  var x0 = 1e9, x1 = -1e9; for (i = 0; i < pts.length; i++) { x0 = Math.min(x0, pts[i][0]); x1 = Math.max(x1, pts[i][0]); }
  g.fillStyle = grad(g, x0, 0, x1, 0, k.kx < 0 ? [0, 'rgba(240,250,255,' + a + ')', 0.5, 'rgba(160,205,230,' + a + ')', 1, 'rgba(70,110,145,' + a + ')'] : [0, 'rgba(70,110,145,' + a + ')', 0.5, 'rgba(160,205,230,' + a + ')', 1, 'rgba(240,250,255,' + a + ')']);
  g.fill();
  g.strokeStyle = 'rgba(235,248,255,0.7)'; g.lineWidth = 0.18; g.stroke();
}

/* ---------------------------------------------------------------- weapons (hand, pointing up) */
U.part('foe_rotoar', function (g, k) { /* broken, rotten oar: the broad blade end is the club */
  var wd = '#5a5444';
  shaft(g, k, -34, 12, 1.7, wd);
  g.beginPath(); g.moveTo(-1.0, -33); g.quadraticCurveTo(-4.6, -38, -4.8, -46); g.lineTo(-4.6, -56); g.lineTo(-3.0, -58.5); g.lineTo(-1.6, -55.5);
  g.lineTo(-0.2, -60); g.lineTo(1.4, -56.5); g.lineTo(2.6, -58); g.lineTo(3.6, -54); g.lineTo(4.8, -52); g.quadraticCurveTo(4.8, -40, 1.0, -33); g.closePath();
  g.fillStyle = k.cyl(g, -4.8, 4.8, wd, -0.15); g.fill();
  g.strokeStyle = k.tone(wd, -0.85, 0.75); g.lineWidth = 0.35;
  g.beginPath(); g.moveTo(-0.2, -36); g.lineTo(0.4, -46); g.lineTo(-0.4, -52); g.lineTo(0.2, -57); g.stroke();
  g.strokeStyle = k.tone(wd, -0.6, 0.5); g.lineWidth = 0.22;
  g.beginPath(); g.moveTo(-3, -42); g.lineTo(-2.6, -53); g.moveTo(2.8, -42); g.lineTo(2.6, -51); g.stroke();
  slime(g, k, -2.2, -47, 1.6, 3.2); slime(g, k, 2.4, -40, 1.2, 1.8); slime(g, k, 0.6, -20, 0.7, 2);
  barnCluster(g, k, 2.4, -50, 3, 0.9); barnacle(g, k, -3.2, -54, 0.7);
  kelp(g, k, 4.4, -46, 10, 0.7, 0.6, '#3f5a36');
  g.fillStyle = k.tone('#6a5a3a', -0.4); g.fillRect(-1.05, 2, 2.1, 3.5); /* rope grip */
}, { attach: 'hand', bounds: [-7, -62, 7, 14] });

U.part('foe_steeroar', function (g, k) { /* the ship's steering oar, frozen; broad blade up */
  var wd = '#5c5852';
  shaft(g, k, -50, 18, 2.0, wd);
  g.fillStyle = k.cyl(g, -1.6, 1.6, wd, -0.1); g.fillRect(-1.6, 8, 3.2, 3); /* tiller boss */
  g.beginPath(); g.moveTo(-1.2, -48); g.quadraticCurveTo(-5.0, -54, -5.2, -66); g.lineTo(-4.6, -86); g.quadraticCurveTo(0, -89, 4.6, -86);
  g.lineTo(5.2, -66); g.quadraticCurveTo(5.0, -54, 1.2, -48); g.closePath();
  g.fillStyle = k.cyl(g, -5.2, 5.2, wd, -0.1); g.fill();
  g.strokeStyle = k.tone(wd, -0.75, 0.6); g.lineWidth = 0.25;
  for (var i = -3; i <= 3; i += 2) { g.beginPath(); g.moveTo(i * 0.9, -52); g.lineTo(i * 1.2, -85); g.stroke(); }
  g.fillStyle = k.tone('#55595e', -0.2); g.fillRect(-5.2, -70, 10.4, 1.4); g.fillRect(-4.8, -58, 9.6, 1.2); /* iron bands */
  ice(g, k, [[-5.4, -84], [-2, -88.5], [3, -88.2], [5.6, -84], [3.5, -86], [0.5, -84.5], [-2.5, -86]], 0.85);
  ice(g, k, [[4.6, -66], [6.6, -62], [5.4, -52], [4.0, -60]], 0.7);
}, { attach: 'hand', bounds: [-8, -91, 8, 20] });

U.part('foe_anchor', function (g, k) { /* iron anchor with wooden stock; flukes are the striking end */
  var fe = '#4d4640', wd = '#4a4234';
  g.fillStyle = k.cyl(g, -1.6, 1.6, fe, -0.2); g.fillRect(-1.6, -44, 3.2, 52);
  g.strokeStyle = k.tone(fe, -0.1); g.lineWidth = 1.1; g.beginPath(); g.arc(0, 10.5, 2.2, 0, TAU); g.stroke(); /* ring */
  g.fillStyle = k.cyl(g, -1.5, 1.5, wd, -0.2); /* stock across the shank, seen end-on as a block */
  g.fillRect(-7.5, 3.5, 15, 2.4);
  /* arms and flukes */
  g.beginPath();
  g.moveTo(-1.6, -44); g.quadraticCurveTo(-9, -44, -11.5, -52); g.lineTo(-13, -56.5); g.lineTo(-8.6, -53.8); g.quadraticCurveTo(-6, -47.6, -1.6, -48);
  g.lineTo(1.6, -48); g.quadraticCurveTo(6, -47.6, 8.6, -53.8); g.lineTo(13, -56.5); g.lineTo(11.5, -52); g.quadraticCurveTo(9, -44, 1.6, -44); g.closePath();
  g.fillStyle = grad(g, 0, -57, 0, -44, [0, k.tone(fe, 0.25), 0.5, k.tone(fe, -0.15), 1, k.tone(fe, -0.65)]); g.fill();
  g.beginPath(); g.moveTo(-2.2, -48); g.lineTo(0, -53); g.lineTo(2.2, -48); g.closePath(); g.fillStyle = k.tone(fe, -0.1); g.fill(); /* crown */
  g.fillStyle = 'rgba(120,70,40,0.45)'; g.fillRect(-1.6, -30, 3.2, 6); g.fillRect(-1.6, -12, 3.2, 3); /* rust */
  barnCluster(g, k, -8, -50, 4, 1.1); barnCluster(g, k, 0.5, -38, 3, 1.0); barnCluster(g, k, 7.5, -50, 3, 0.9);
  kelp(g, k, -10.5, -50, 14, 1.0, 0.4, '#3d5634'); kelp(g, k, 1.2, -42, 11, 0.8, -0.6, '#4a5a2e');
}, { attach: 'hand', bounds: [-14, -59, 14, 14] });

U.part('foe_gaff', function (g, k) { /* long gaff pole with an iron hook */
  var fe = '#55524c';
  shaft(g, k, -56, 30, 1.15, '#5a5140');
  g.fillStyle = k.cyl(g, -0.9, 0.9, fe, 0); g.fillRect(-0.85, -60, 1.7, 7);
  g.strokeStyle = k.tone('#3a3834', -0.2); g.lineWidth = 1.7; g.lineCap = 'round';
  g.beginPath(); g.moveTo(0, -59); g.quadraticCurveTo(0.2, -69, 5.2, -68.6); g.quadraticCurveTo(9.4, -67.6, 8.0, -61.2); g.stroke();
  g.strokeStyle = k.tone(fe, 0.45, 0.8); g.lineWidth = 0.4;
  g.beginPath(); g.moveTo(-0.4, -60); g.quadraticCurveTo(-0.2, -69.6, 5.2, -69.3); g.stroke();
  g.fillStyle = k.tone(fe, 0.2); g.beginPath(); g.moveTo(7.0, -62); g.lineTo(9.0, -61.6); g.lineTo(7.2, -57.6); g.closePath(); g.fill();
  g.fillStyle = 'rgba(120,70,40,0.55)'; g.fillRect(2, -69.3, 2.4, 1.2);
  kelp(g, k, 0.5, -54, 12, 0.7, 0.5, '#3f5a36');
}, { attach: 'hand', bounds: [-4, -72, 11, 32] });

U.part('foe_icestaff', function (g, k) { /* crooked staff crowned with a jagged ice crystal */
  shaft(g, k, -58, 40, 1.3, '#4f5560');
  g.strokeStyle = 'rgba(200,225,240,0.5)'; g.lineWidth = 0.3;
  for (var i = 0; i < 4; i++) { g.beginPath(); g.moveTo(-0.7, -50 + i * 1.3); g.lineTo(0.7, -50.6 + i * 1.3); g.stroke(); }
  g.fillStyle = rgrad(g, 0, -66, 9, [0, 'rgba(180,240,255,0.55)', 1, 'rgba(180,240,255,0)']); g.fillRect(-9, -76, 18, 20);
  ice(g, k, [[-1.2, -57], [-3.4, -63], [-2.2, -70], [-0.6, -66], [0.2, -76], [1.6, -66], [3.0, -71], [3.6, -63], [1.2, -57]], 0.95);
  ice(g, k, [[-1, -60], [-5.2, -66.5], [-1.8, -63]], 0.8);
}, { attach: 'hand', bounds: [-8, -78, 8, 42] });

U.part('foe_tidestaff', function (g, k) { /* twisted driftwood, a great whelk shell lashed on top, weed hanging */
  var wd = '#6a6250';
  g.lineCap = 'round';
  g.strokeStyle = k.tone(wd, -0.25); g.lineWidth = 1.6;
  g.beginPath(); g.moveTo(0, 40); g.quadraticCurveTo(1.2, 10, -0.6, -20); g.quadraticCurveTo(-1.8, -45, 0.4, -60); g.stroke();
  g.strokeStyle = k.tone(wd, 0.35, 0.7); g.lineWidth = 0.4;
  g.beginPath(); g.moveTo(k.kx < 0 ? -0.5 : 0.5, 38); g.quadraticCurveTo(0.7, 10, -1.1, -20); g.quadraticCurveTo(-2.3, -45, -0.1, -59); g.stroke();
  g.strokeStyle = k.tone(wd, -0.2); g.lineWidth = 1.1; /* forked crook holding the shell */
  g.beginPath(); g.moveTo(0.4, -58); g.quadraticCurveTo(-4.2, -62, -3.6, -69); g.moveTo(0.4, -58); g.quadraticCurveTo(4.6, -62, 3.4, -69); g.stroke();
  g.fillStyle = rgrad(g, 0, -66, 8, [0, 'rgba(90,240,210,0.45)', 1, 'rgba(90,240,210,0)']); g.fillRect(-8, -74, 16, 16);
  /* whelk shell */
  var sc = '#cdbb9a';
  g.beginPath(); g.moveTo(0, -73); g.quadraticCurveTo(3.6, -70, 3.2, -64.5); g.quadraticCurveTo(1.6, -61, 0, -60.5); g.quadraticCurveTo(-2.8, -62, -3.0, -65); g.quadraticCurveTo(-2.4, -70, 0, -73); g.closePath();
  g.fillStyle = grad(g, -3, 0, 3.6, 0, k.kx < 0 ? [0, k.tone(sc, 0.35), 1, k.tone(sc, -0.55)] : [0, k.tone(sc, -0.55), 1, k.tone(sc, 0.35)]); g.fill();
  g.strokeStyle = k.tone('#7a6448', -0.4, 0.8); g.lineWidth = 0.3;
  for (var i = 0; i < 4; i++) { g.beginPath(); g.moveTo(-2.6 + i * 0.3, -70 + i * 2.2); g.quadraticCurveTo(0.5, -71 + i * 2.2, 3.0 - i * 0.2, -68.4 + i * 2.0); g.stroke(); }
  g.fillStyle = 'rgba(70,40,40,0.75)'; g.beginPath(); g.ellipse(0.6, -62.2, 1.3, 0.8, 0.3, 0, TAU); g.fill();
  kelp(g, k, -3.4, -66, 16, 0.9, 0.3, '#3d5a3a'); kelp(g, k, 3.2, -65, 12, 0.8, -0.4, '#4c5a30');
  g.fillStyle = k.tone('#5a5038', -0.3); g.fillRect(-1.2, -2, 2.4, 3); /* wrap */
}, { attach: 'hand', bounds: [-8, -76, 8, 42] });

/* ---------------------------------------------------------------- worn kit */
U.part('foe_net', function (g, k) { /* fishing net slung over the shoulder, cork floats on the rope */
  var rope = '#9a8c6a', R = k.rnd;
  g.save();
  g.beginPath(); g.moveTo(-10, -2); g.quadraticCurveTo(-2, -5, 6, -2); g.quadraticCurveTo(4, 12, -1, 20); g.quadraticCurveTo(-6, 30, -12, 33); g.quadraticCurveTo(-14, 18, -10, -2); g.closePath();
  g.fillStyle = 'rgba(30,40,34,0.35)'; g.fill();
  g.clip();
  g.lineWidth = 0.32;
  for (var i = -40; i < 40; i += 2.4) {
    g.strokeStyle = k.tone(rope, -0.1 - R() * 0.4, 0.9);
    g.beginPath(); g.moveTo(i, -6); g.lineTo(i + 40, 34); g.stroke();
    g.beginPath(); g.moveTo(i + 40, -6); g.lineTo(i, 34); g.stroke();
  }
  g.restore();
  /* the rolled top edge across the shoulder */
  g.lineCap = 'round'; g.strokeStyle = k.tone(rope, -0.35); g.lineWidth = 2.4;
  g.beginPath(); g.moveTo(-10, -1.5); g.quadraticCurveTo(-2, -4.5, 6, -1.5); g.stroke();
  g.strokeStyle = k.tone(rope, 0.35, 0.8); g.lineWidth = 0.6;
  g.beginPath(); g.moveTo(-10, -2.4); g.quadraticCurveTo(-2, -5.4, 6, -2.4); g.stroke();
  /* edge rope with floats */
  g.strokeStyle = k.tone(rope, -0.3); g.lineWidth = 0.6;
  g.beginPath(); g.moveTo(6, -2); g.quadraticCurveTo(4, 12, -1, 20); g.quadraticCurveTo(-6, 30, -12, 33); g.stroke();
  var fl = [[5.2, 4], [3.2, 11.5], [-0.4, 19], [-4.8, 26.5], [-9.6, 31.4]];
  for (i = 0; i < fl.length; i++) {
    g.fillStyle = grad(g, fl[i][0] - 1.4, 0, fl[i][0] + 1.4, 0, [0, k.tone('#b08a58', 0.3), 1, k.tone('#7a5a38', -0.5)]);
    g.beginPath(); g.ellipse(fl[i][0], fl[i][1], 1.4, 1.0, 0.5, 0, TAU); g.fill();
  }
  kelp(g, k, -8, 4, 14, 0.8, 0.6, '#3f5a36');
}, { attach: 'front', layer: 'front', bounds: [-15, -7, 8, 36] });

U.part('foe_kelp', function (g, k) { /* weed hanging from the belt */
  var cs = ['#3d5634', '#4a5a2e', '#36503e', '#52603a'];
  var xs = [-6.5, -3, 0.5, 4.2, 6.6];
  for (var i = 0; i < xs.length; i++) kelp(g, k, xs[i], -5.5, 12 + (i * 7) % 11, 0.95, (i % 2 ? 0.5 : -0.4), cs[i % 4]);
  for (i = 0; i < 4; i++) drip(g, -5 + i * 3.3, 6 + (i % 2) * 5, 3 + i % 3);
}, { attach: 'hip', layer: 'front', bounds: [-10, -7, 11, 30] });

U.part('foe_kelpcloak', function (g, k) { /* long weed matted into the back of a cloak */
  var cs = ['#2f4a34', '#3e5430', '#33503e', '#46582c'];
  for (var i = 0; i < 9; i++) kelp(g, k, -1 - i * 1.25, 5 + (i % 3) * 2, 30 + (i * 9) % 20, 1.7, (i % 2 ? 0.9 : -0.7), cs[i % 4]);
  barnCluster(g, k, -6, 6, 5, 1.0);
}, { attach: 'back', layer: 'behind', bounds: [-20, 0, 8, 62] });

U.part('foe_barnacles', function (g, k) { /* crusts on the shoulders and chest */
  barnCluster(g, k, 6, 1.5, 5, 1.0); barnCluster(g, k, -6, 1, 4, 0.9); barnCluster(g, k, 2.5, 10, 3, 0.8);
  slime(g, k, 4, 6, 2.2, 1.2); kelp(g, k, 7, 1.5, 9, 0.7, 0.4, '#3f5a36');
}, { attach: 'front', layer: 'front', bounds: [-11, -3, 12, 14] });

U.part('foe_helmbarn', function (g, k) { /* barnacles grown over a helmet */
  barnCluster(g, k, -3, -16.8, 4, 0.9); barnCluster(g, k, -5.6, -12.5, 3, 0.8); barnacle(g, k, 0.6, -18.2, 0.75);
  slime(g, k, -4, -14.5, 2.2, 1.3);
  kelp(g, k, -6.2, -13, 9, 0.6, 0.5, '#3f5a36');
}, { attach: 'head', bounds: [-10, -24, 5, -4] });

U.part('foe_rope', function (g, k) { /* coiled harpoon line on the hip */
  var c = '#8a7b5a';
  for (var i = 0; i < 4; i++) {
    g.strokeStyle = k.tone(c, -0.3 + i * 0.12); g.lineWidth = 0.7;
    g.beginPath(); g.ellipse(0, 3 + i * 0.4, 4.2 - i * 0.25, 2.6 - i * 0.12, 0.15, 0, TAU); g.stroke();
  }
  g.strokeStyle = k.tone(c, -0.2); g.lineWidth = 0.6; g.beginPath(); g.moveTo(3.5, 3); g.quadraticCurveTo(6, 8, 4, 12); g.stroke();
}, { attach: 'hip', layer: 'front', bounds: [-6, -1, 7, 13], at: [-4.5, -2] });

U.part('foe_rime', function (g, k) { /* jagged ice grown over the shoulders */
  ice(g, k, [[-11, 2], [-9.5, -3.5], [-7.5, 0], [-6, -4.6], [-4, -0.5], [-3, 3]], 0.9);
  ice(g, k, [[3, 2.5], [5, -4], [6.6, -0.6], [8.6, -5.2], [10, -0.4], [11.5, 3]], 0.9);
  ice(g, k, [[-2, 6], [0, 2.5], [2, 6.5], [0.4, 8]], 0.75);
}, { attach: 'front', layer: 'front', bounds: [-12, -6, 12, 9] });

U.part('foe_icecrown', function (g, k) { /* iron circlet over the helm, with ice spikes standing up from it */
  var fe = '#7a7f86';
  g.fillStyle = grad(g, 0, -17.8, 0, -15.6, [0, k.tone('#c9a85a', 0.35), 1, k.tone('#7a5e2a', -0.4)]);
  g.beginPath(); g.moveTo(-7.4, -16.2); g.quadraticCurveTo(0, -18.4, 7.0, -16.8); g.lineTo(7.0, -15.2); g.quadraticCurveTo(0, -16.8, -7.4, -14.6); g.closePath(); g.fill();
  var sp = [[-6.2, 2.2], [-3.6, 2.8], [-0.8, 3.6], [2.0, 3.0], [4.6, 2.5], [6.6, 1.8]];
  for (var i = 0; i < sp.length; i++) {
    var x = sp[i][0], b = -16.6 - Math.sin((x + 7.4) / 14.4 * Math.PI) * 0.9;
    ice(g, k, [[x - 0.9, b], [x + 0.2, b - sp[i][1]], [x + 0.9, b]], 0.95);
  }
  void fe;
}, { attach: 'head', bounds: [-9, -23, 9, -13] });

U.part('foe_jarlfur', function (g, k) { /* rimed white-grey fur trim hanging at the jarl's chest */
  var c = '#9aa2a8', R = k.rnd;
  for (var i = 0; i < 70; i++) {
    var x = -9 + R() * 18, y = -1 + R() * 6, l = 2 + R() * 3;
    g.strokeStyle = k.tone(c, -0.6 + R() * 0.9, 0.85); g.lineWidth = 0.4;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - 0.5), y + l); g.stroke();
  }
  g.fillStyle = rgrad(g, 4.5, 4, 1.6, [0, '#f4e2b0', 0.5, '#b08a3a', 1, '#4a3410']); g.beginPath(); g.arc(4.5, 4, 1.6, 0, TAU); g.fill();
  g.fillStyle = rgrad(g, -4.5, 4, 1.6, [0, '#f4e2b0', 0.5, '#b08a3a', 1, '#4a3410']); g.beginPath(); g.arc(-4.5, 4, 1.6, 0, TAU); g.fill();
  g.strokeStyle = k.tone('#c9a85a', 0); g.lineWidth = 0.35; g.beginPath(); g.moveTo(-4.5, 4); g.quadraticCurveTo(0, 7, 4.5, 4); g.stroke();
}, { attach: 'front', layer: 'front', bounds: [-11, -3, 11, 11] });

/* ================================================================ chapter 1: the Frostbound */
var FROST = '#7fe6ff';
U.define('frost_archer', {
  name: 'Frostbound Archer', build: 'slim', sex: 'm', heightScale: 0.98, accent: '#8fb2ff',
  skin: '#7a858e', hair: { style: 'long', color: '#4c535a' }, beard: { style: 'short', color: '#5a6168' },
  head: { type: 'hood', color: '#4c5a66' },
  torso: { type: 'tunic', tunic: '#46525c', length: 'thigh', belt: '#3a2d22' },
  legs: { trousers: '#3a3f44', wraps: '#596064', shoes: '#2f2a25' },
  cloak: { color: '#4c5a66', length: 'knee', pin: false, ragged: true },
  weapon: { type: 'bow', wood: '#5e5446' },
  attack: 'bow', attackKind: 'ranged', projectile: 'arrow',
  extras: ['quiver', 'seax'],
  fx: { frost: true, eyeGlow: '#a8c8ff', breath: 0.7 }, seed: 5101
});
U.define('frost_shield', {
  name: 'Ice-Wall Bearer', build: 'broad', sex: 'm', heightScale: 1.06, accent: '#4f9fd0',
  skin: '#737f89', hair: { style: 'short', color: '#40464c' }, beard: { style: 'forked', color: '#4e555c' },
  head: { type: 'spectacle', metal: '#6a737b' },
  torso: { type: 'mail', tunic: '#344250', length: 'knee', mail: '#545b62', belt: '#3a2d22' },
  legs: { trousers: '#383d42', wraps: '#555b5e', shoes: '#2f2a25' },
  mantle: { type: 'collar', color: '#4a5258' },
  shield: { shape: 'round', size: 1.0, pattern: 'rings', colors: ['#b8d4e6', '#3a6a8e'], rim: 'iron', faded: true },
  weapon: { type: 'seax', metal: '#7d878f' },
  attack: 'chop', attackKind: 'melee', projectile: null,
  extras: ['foe_rime'],
  fx: { frost: true, eyeGlow: '#5fc0ff', breath: 0.75 }, seed: 5203
});
U.define('frost_seer', {
  name: 'Hoarfrost Seer', build: 'slim', sex: 'f', heightScale: 1.0, accent: '#c4b4ff',
  skin: '#808a94', hair: { style: 'long', color: '#c6ccd2' }, beard: { style: 'none' },
  head: { type: 'hood', color: '#5a5e74' },
  torso: { type: 'robe', tunic: '#454a60', length: 'ankle', belt: '#3a3040' },
  legs: { trousers: '#3a3e48', wraps: null, shoes: '#2a2a2e' },
  cloak: { color: '#3c4058', length: 'calf', pin: false, ragged: true },
  mantle: { type: 'collar', color: '#8a9096' },
  weapon: { type: 'foe_icestaff' },
  attack: 'cast', attackKind: 'magic', projectile: 'bolt',
  extras: ['pouch'],
  fx: { frost: true, eyeGlow: '#d0c4ff', breath: 0.8 }, seed: 5307
});
U.define('frost_helmsman', {
  name: 'The Frozen Helmsman', build: 'huge', sex: 'm', heightScale: 1.25, accent: '#5ce0cf',
  skin: '#6e7a84', hair: { style: 'long', color: '#5c646b' }, beard: { style: 'long', color: '#7c858d' },
  head: { type: 'cap', metal: '#5f686f' },
  torso: { type: 'mail-short', tunic: '#2a3c48', length: 'knee', mail: '#4e565c', belt: '#30261e' },
  legs: { trousers: '#353a3f', wraps: '#50565a', shoes: '#2a2622' },
  cloak: { color: '#2e3a40', length: 'calf', pin: true, ragged: true },
  mantle: { type: 'wolf', color: '#7f878c' },
  weapon: { type: 'foe_steeroar' },
  attack: 'chop', attackKind: 'melee', projectile: 'bolt',
  extras: ['foe_rime', 'horn'],
  fx: { frost: true, eyeGlow: '#6ff0e0', breath: 0.9 }, seed: 5411
});
U.define('frost_jarl', {
  name: 'The Jarl of the Long Winter', build: 'huge', sex: 'm', heightScale: 1.4, accent: '#dcefff',
  skin: '#76828c', hair: { style: 'long', color: '#9aa3ab' }, beard: { style: 'forked', color: '#b4bcc3' },
  head: { type: 'spectacle', metal: '#8a939b' },
  torso: { type: 'mail', tunic: '#2c3a5a', length: 'knee', mail: '#646c74', belt: '#3a2a1c' },
  legs: { trousers: '#32384a', wraps: '#4e5462', shoes: '#2a2622' },
  cloak: { color: '#25325a', length: 'calf', pin: true, ragged: false },
  mantle: { type: 'bear', color: '#a8b0b6' },
  weapon: { type: 'sword', metal: '#b4c4d0' },
  attack: 'chop', attackKind: 'melee', projectile: 'bolt',
  extras: ['foe_icecrown', 'foe_jarlfur', 'seax'],
  fx: { frost: true, eyeGlow: '#e6f6ff', breath: 1.0 }, seed: 5513
});

/* ================================================================ chapter 2: the Drowned */
var DROWN = '#8cffc8';
U.define('drowned_oarsman', {
  name: 'Drowned Oarsman', build: 'average', sex: 'm', heightScale: 1.0, accent: '#6fa884',
  skin: '#93a08c', hair: { style: 'long', color: '#2e3a30' }, beard: { style: 'stubble', color: '#2e3a30' },
  head: { type: 'none' },
  torso: { type: 'tunic', tunic: '#5a6656', length: 'thigh', belt: '#2e2a20' },
  legs: { trousers: '#323c34', wraps: '#4a5040', shoes: '#262420' },
  weapon: { type: 'foe_rotoar', wood: '#4f4a3a' },
  attack: 'chop', attackKind: 'melee', projectile: null,
  extras: ['foe_kelp', 'foe_barnacles'],
  fx: { drowned: true, eyeGlow: DROWN, breath: 0 }, seed: 6101
});
U.define('drowned_harpooner', {
  name: 'Drowned Harpooner', build: 'slim', sex: 'm', heightScale: 1.0, accent: '#4fc4b4',
  skin: '#909e8c', hair: { style: 'braid', color: '#26302a' }, beard: { style: 'short', color: '#2a342c' },
  head: { type: 'browband', color: '#3a5a52' },
  torso: { type: 'leather', tunic: '#34463c', length: 'thigh', belt: '#2e2a20' },
  legs: { trousers: '#303a32', wraps: '#465046', shoes: '#262420' },
  cloak: { color: '#2e4038', length: 'short', pin: true, ragged: true },
  weapon: { type: 'harpoon', metal: '#6e7a74', wood: '#544c3c' },
  attack: 'throw', attackKind: 'ranged', projectile: 'arrow',
  extras: ['foe_rope', 'foe_kelp'],
  fx: { drowned: true, eyeGlow: DROWN, breath: 0 }, seed: 6203
});
U.define('drowned_brute', {
  name: 'Barnacled Brute', build: 'huge', sex: 'm', heightScale: 1.15, accent: '#9aa860',
  skin: '#92a088', hair: { style: 'none', color: '#2a3028' }, beard: { style: 'full', color: '#2c3a2c' },
  head: { type: 'none' },
  torso: { type: 'tunic', tunic: '#3c4636', length: 'knee', belt: '#3a3022' },
  legs: { trousers: '#343c30', wraps: '#4c5240', shoes: '#262420' },
  mantle: { type: 'none' },
  weapon: { type: 'foe_anchor' },
  attack: 'chop', attackKind: 'melee', projectile: null,
  extras: ['foe_barnacles', 'foe_kelp', 'foe_helmbarn'],
  fx: { drowned: true, eyeGlow: DROWN, breath: 0 }, seed: 6307
});
U.define('tide_caller', {
  name: 'Tide-Caller', build: 'slim', sex: 'f', heightScale: 1.0, accent: '#3fe6c4',
  skin: '#94a294', hair: { style: 'long', color: '#24302c' }, beard: { style: 'none' },
  head: { type: 'hood', color: '#2c4a48' },
  torso: { type: 'robe', tunic: '#2e4442', length: 'ankle', belt: '#4a4030' },
  legs: { trousers: '#2c3a38', wraps: null, shoes: '#22221e' },
  cloak: { color: '#28403e', length: 'calf', pin: false, ragged: true },
  weapon: { type: 'foe_tidestaff' },
  attack: 'cast', attackKind: 'magic', projectile: 'bolt',
  extras: ['foe_kelp', 'foe_kelpcloak'],
  fx: { drowned: true, eyeGlow: '#7affe6', breath: 0 }, seed: 6409
});
U.define('drowned_netter', {
  name: 'The Net-Mender', build: 'broad', sex: 'm', heightScale: 1.25, accent: '#bcc46a',
  skin: '#93a08a', hair: { style: 'long', color: '#5a6458' }, beard: { style: 'long', color: '#6a7466' },
  head: { type: 'cap', metal: '#5a6660' },
  torso: { type: 'leather', tunic: '#3e4a3a', length: 'knee', belt: '#3a3022' },
  legs: { trousers: '#343e34', wraps: '#4e5444', shoes: '#262420' },
  cloak: { color: '#34402e', length: 'knee', pin: true, ragged: true },
  weapon: { type: 'foe_gaff' },
  attack: 'thrust', attackKind: 'melee', projectile: 'bolt',
  extras: ['foe_net', 'foe_kelp', 'foe_helmbarn'],
  fx: { drowned: true, eyeGlow: DROWN, breath: 0 }, seed: 6511
});
U.define('drowned_captain', {
  name: 'Captain of the Sunken Fleet', build: 'broad', sex: 'm', heightScale: 1.4, accent: '#1fbf8c',
  skin: '#8e9c8a', hair: { style: 'long', color: '#2a3630' }, beard: { style: 'full', color: '#33403a' },
  head: { type: 'spectacle', metal: '#5e7066' },
  torso: { type: 'mail', tunic: '#1f4038', length: 'knee', mail: '#56645c', belt: '#3a2e1e' },
  legs: { trousers: '#2a3632', wraps: '#44504a', shoes: '#22221e' },
  cloak: { color: '#5a2e34', length: 'calf', pin: true, ragged: true },
  mantle: { type: 'collar', color: '#3e5446' },
  shield: { shape: 'round', size: 0.85, pattern: 'spiral', colors: ['#1c4a40', '#a8b890'], rim: 'iron', faded: true },
  weapon: { type: 'sword', metal: '#7e8e86' },
  attack: 'chop', attackKind: 'melee', projectile: 'arrow',
  extras: ['foe_kelpcloak', 'foe_barnacles', 'foe_helmbarn', 'foe_kelp'],
  fx: { drowned: true, eyeGlow: '#5fffc0', breath: 0 }, seed: 6613
});
void FROST;
})();
