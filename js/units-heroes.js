/* =============================================================================
 * War of Ages - the seven remaining heroes (ketil, eira, hallvard, brand, ulf,
 * runa, hrafn), drawn with WOA.Units from art-units.js. Load after art-units.js.
 * Extra kit registered here is prefixed "hero_".
 * ========================================================================== */
(function () {
'use strict';
var W = window.WOA; if (!W || !W.Units) return;
var U = W.Units, TAU = Math.PI * 2;

/* ---- hand axe hanging at the belt (Ketil throws these) */
U.part('hero_handaxe', function (g, k) {
  g.fillStyle = k.cyl(g, -0.6, 0.6, '#6b4d32', -0.1); g.fillRect(-0.6, -2, 1.2, 15);
  g.beginPath(); g.moveTo(-0.7, 10.5); g.lineTo(0.7, 10.5); g.quadraticCurveTo(2.4, 11, 3.8, 9.8);
  g.quadraticCurveTo(5.4, 12.2, 5.0, 16.2); g.quadraticCurveTo(3.4, 15.4, 2.6, 16.4); g.quadraticCurveTo(2, 13.6, 0.7, 13.2); g.lineTo(-0.7, 13.2); g.closePath();
  g.fillStyle = k.tone('#80888f', -0.2); g.fill();
  g.fillStyle = 'rgba(235,240,245,0.5)'; g.beginPath(); g.moveTo(3.8, 9.8); g.quadraticCurveTo(5.4, 12.2, 5.0, 16.2); g.lineTo(4.4, 15.8); g.quadraticCurveTo(4.6, 12.6, 3.5, 10.4); g.closePath(); g.fill();
}, { attach: 'hip', layer: 'front', bounds: [-2, -3, 6, 18], angle: 0.25, at: [-4.5, -4] });

/* ---- herb satchel on a strap, sprigs showing (Eira) */
U.part('hero_herbs', function (g, k) {
  var c = '#7a6444', R = k.rnd;
  for (var i = 0; i < 6; i++) {
    var x = -2.4 + i * 1.0, h = 2.5 + R() * 2.5;
    g.strokeStyle = k.tone(i % 2 ? '#6f8f4a' : '#8aa860', -0.1 - R() * 0.3); g.lineWidth = 0.35;
    g.beginPath(); g.moveTo(x, 0.5); g.quadraticCurveTo(x + 0.6, -h * 0.5, x + (R() - 0.5) * 1.6, -h); g.stroke();
    g.fillStyle = k.tone('#7f9c58', -0.15); g.beginPath(); g.ellipse(x + 0.3, -h * 0.7, 0.7, 0.35, 0.6, 0, TAU); g.fill();
  }
  g.beginPath(); g.moveTo(-3.6, 0); g.lineTo(3.6, 0); g.lineTo(3.9, 6.2); g.quadraticCurveTo(0, 7.6, -3.9, 6.2); g.closePath();
  g.fillStyle = k.cyl(g, -3.9, 3.9, c, -0.15); g.fill();
  g.beginPath(); g.moveTo(-3.7, -0.2); g.lineTo(3.7, -0.2); g.lineTo(3.4, 2.8); g.quadraticCurveTo(0, 3.6, -3.4, 2.8); g.closePath();
  g.fillStyle = k.tone(c, 0.05); g.fill();
  g.fillStyle = k.tone('#c8b48a', 0.1); g.beginPath(); g.arc(0, 2.7, 0.45, 0, TAU); g.fill();
}, { attach: 'hip', layer: 'front', bounds: [-5, -6, 5, 8], at: [-3.5, -2.5] });

/* ---- smith's leather apron over the front (Brand) */
U.part('hero_apron', function (g, k) {
  var c = '#5e3f26';
  g.beginPath();
  g.moveTo(-1.5, 6); g.lineTo(7.2, 5.4); g.quadraticCurveTo(9.4, 14, 9.6, 24);
  g.quadraticCurveTo(10.6, 38, 10.4, 50); g.lineTo(-2.5, 50.5); g.quadraticCurveTo(-3.5, 38, -3.0, 26); g.quadraticCurveTo(-3.2, 14, -1.5, 6); g.closePath();
  g.fillStyle = k.cyl(g, -3.5, 10.6, c, -0.1); g.fill();
  g.save(); g.clip();
  g.fillStyle = 'rgba(10,8,6,0.35)';
  for (var i = 0; i < 9; i++) { var r = k.rnd; g.beginPath(); g.ellipse(-1 + r() * 10, 14 + r() * 34, 0.6 + r() * 1.4, 0.4 + r(), r() * 3, 0, TAU); g.fill(); }
  g.fillStyle = 'rgba(180,110,60,0.25)';
  for (var j = 0; j < 4; j++) { var q = k.rnd; g.beginPath(); g.arc(q() * 9, 20 + q() * 26, 0.5, 0, TAU); g.fill(); }
  g.strokeStyle = k.tone(c, -0.8, 0.7); g.lineWidth = 0.5;
  g.beginPath(); g.moveTo(1, 9); g.quadraticCurveTo(2, 30, 1, 49); g.moveTo(6.5, 9); g.quadraticCurveTo(7.5, 30, 7.5, 49); g.stroke();
  g.fillStyle = 'rgba(5,7,12,0.4)'; g.fillRect(-4, 44, 16, 7);
  g.restore();
  g.strokeStyle = k.tone('#4a3020', -0.2); g.lineWidth = 0.7;
  g.beginPath(); g.moveTo(-1.2, 6); g.lineTo(-3.5, 0); g.moveTo(7, 5.5); g.lineTo(6.2, -0.5); g.stroke();
}, { attach: 'front', layer: 'front', bounds: [-5, -2, 12, 52], at: [0, 0] });

/* ---- smith's hammer (Brand): short haft, heavy square head */
U.part('hero_hammer', function (g, k) {
  var c = '#6c7176';
  g.fillStyle = k.cyl(g, -0.75, 0.75, '#5e4630', -0.15); g.fillRect(-0.75, -26, 1.5, 32);
  g.fillStyle = k.tone('#4a3424', -0.4); g.fillRect(-0.9, 0, 1.8, 6);
  g.beginPath(); g.moveTo(-2.6, -32); g.lineTo(4.2, -32); g.lineTo(5.0, -31); g.lineTo(5.0, -26.6); g.lineTo(4.2, -25.6); g.lineTo(-2.6, -25.6); g.lineTo(-4.6, -27.4); g.lineTo(-4.6, -30.2); g.closePath();
  g.fillStyle = g.createLinearGradient(0, -32, 0, -25.6);
  var gr = g.createLinearGradient(0, -32, 0, -25.6);
  gr.addColorStop(0, k.tone(c, 0.5)); gr.addColorStop(0.45, k.tone(c, -0.1)); gr.addColorStop(1, k.tone(c, -0.75));
  g.fillStyle = gr; g.fill();
  g.fillStyle = 'rgba(230,236,240,0.55)'; g.fillRect(4.4, -31.4, 0.5, 5.2);
  g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(-0.9, -32, 1.8, 6.4);
}, { attach: 'hand', layer: 'front', bounds: [-6, -34, 7, 8] });

/* ---- iron staff (Runa): dark iron shaft, ringed head */
U.part('hero_ironstaff', function (g, k) {
  var c = '#55595e';
  g.fillStyle = k.cyl(g, -0.7, 0.7, c, -0.25); g.fillRect(-0.7, -58, 1.4, 96);
  g.fillStyle = k.tone(c, -0.6);
  for (var i = 0; i < 4; i++) g.fillRect(-1.0, -50 + i * 2.2, 2.0, 0.8);
  g.strokeStyle = k.tone('#7a7f85', 0.1); g.lineWidth = 0.7;
  g.beginPath(); g.ellipse(0, -62.5, 3.0, 4.2, 0, 0, TAU); g.stroke();
  g.beginPath(); g.arc(-2.9, -60, 1.0, 0, TAU); g.arc(2.9, -60, 1.0, 0, TAU); g.stroke();
  g.fillStyle = k.tone('#8a8f94', 0.2); g.beginPath(); g.arc(0, -57.6, 1.3, 0, TAU); g.fill();
  g.fillStyle = 'rgba(230,225,215,0.85)'; g.beginPath(); g.arc(0, -62.5, 1.0, 0, TAU); g.fill();
}, { attach: 'hand', layer: 'front', bounds: [-5, -68, 5, 40] });

/* ---- pale bone beads and charm pouch at the belt (Runa) */
U.part('hero_beads', function (g, k) {
  for (var i = 0; i < 9; i++) {
    var t = i / 8, x = -3 + t * 6, y = 1 + Math.sin(t * Math.PI) * 5;
    g.fillStyle = k.tone(i % 3 === 1 ? '#a8b8b0' : '#e0d8c4', 0.05); g.beginPath(); g.arc(x, y, 0.65, 0, TAU); g.fill();
  }
  g.fillStyle = k.tone('#e0d8c4', 0.1); g.beginPath(); g.moveTo(0, 6); g.lineTo(0.9, 9.5); g.lineTo(-0.9, 9.5); g.closePath(); g.fill();
}, { attach: 'hip', layer: 'front', bounds: [-4, -1, 4, 11], at: [1.5, -4] });

/* ---- bear ears on the bear-skin hood (Ulf) */
U.part('hero_bearears', function (g, k) {
  var c = '#4a3626';
  [[-1.6, -20.0, 1.15], [-4.9, -18.6, 1.1]].forEach(function (e) {
    g.beginPath(); g.ellipse(e[0], e[1], e[2], e[2] * 1.15, -0.3, 0, Math.PI * 2);
    g.fillStyle = k.cyl(g, e[0] - e[2], e[0] + e[2], c, -0.05); g.fill();
    g.beginPath(); g.ellipse(e[0] + 0.2, e[1] + 0.2, e[2] * 0.5, e[2] * 0.6, -0.3, 0, Math.PI * 2);
    g.fillStyle = k.tone('#2a1e16', -0.3); g.fill();
  });
}, { attach: 'head', layer: 'front', bounds: [-7, -23, 2, -17] });

/* ---- a full-size lyre slung on the back, neck showing over the shoulder (Hallvard) */
U.part('hero_lyre', function (g, k) {
  var c = '#8a6440';
  g.beginPath(); g.moveTo(-4.2, 12); g.lineTo(-4.6, -6); g.quadraticCurveTo(-4.4, -10, -2.2, -10); g.lineTo(2.2, -10); g.quadraticCurveTo(4.4, -10, 4.6, -6); g.lineTo(4.2, 12); g.quadraticCurveTo(0, 14, -4.2, 12); g.closePath();
  g.fillStyle = k.cyl(g, -4.6, 4.6, c, -0.05); g.fill();
  g.beginPath(); g.moveTo(-2.4, -7.4); g.lineTo(2.4, -7.4); g.lineTo(2.2, -3); g.lineTo(-2.2, -3); g.closePath();
  g.fillStyle = 'rgba(8,10,16,0.85)'; g.fill();
  g.fillStyle = k.tone('#3a2a1c', -0.2); g.fillRect(-3, 9, 6, 1.2);
  g.strokeStyle = 'rgba(230,220,190,0.7)'; g.lineWidth = 0.18;
  for (var i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * 0.8, -7.2); g.lineTo(i * 0.9, 9.4); g.stroke(); }
}, { attach: 'back', layer: 'behind', bounds: [-6, -12, 6, 15], angle: -0.35, at: [-7, 6] });

/* ================================================================ the seven */
U.define('ketil', {
  name: 'Ketil', build: 'slim', sex: 'm', heightScale: 0.98, accent: '#4f8ee0',
  skin: '#b08468', hair: { style: 'short', color: '#a0703a' }, beard: { style: 'stubble', color: '#8a5e30' },
  head: { type: 'cap', metal: '#6b4a2e' },
  torso: { type: 'tunic', tunic: '#6a6a52', length: 'thigh', belt: '#4a2f1d' },
  legs: { trousers: '#55503f', wraps: '#7a6a4c', shoes: '#3a281b' },
  shield: { shape: 'round', size: 0.72, pattern: 'plain', colors: ['#7a5a3a', '#7a5a3a'], rim: 'leather', faded: true },
  weapon: { type: 'spear', metal: '#868d93', wood: '#7a5838' },
  attack: 'thrust', attackKind: 'melee', projectile: 'axe',
  extras: ['hero_handaxe', 'pouch'], fx: { breath: 0.4 }, seed: 5113
});
U.define('eira', {
  name: 'Eira', build: 'slim', sex: 'f', heightScale: 0.96, accent: '#8fd06a',
  skin: '#b89078', hair: { style: 'long', color: '#c8a46a' }, beard: { style: 'none' },
  head: { type: 'hood', color: '#c9bc9c' },
  torso: { type: 'robe', tunic: '#5f6b7a', length: 'ankle', belt: '#6a4a2c' },
  legs: { trousers: '#4e5560', wraps: null, shoes: '#3a281b' },
  cloak: { color: '#6e6450', length: 'knee', pin: false },
  weapon: { type: 'staff', wood: '#8a6a44' },
  attack: 'thrust', attackKind: 'melee', projectile: null,
  extras: ['hero_herbs'], fx: { breath: 0.4 }, seed: 6217
});
U.define('hallvard', {
  name: 'Hallvard', build: 'average', sex: 'm', heightScale: 1.0, accent: '#3fb0b0',
  skin: '#ad8268', hair: { style: 'long', color: '#c79a52' }, beard: { style: 'forked', color: '#c08f48' },
  head: { type: 'none' },
  torso: { type: 'tunic', tunic: '#2f5f63', length: 'knee', belt: '#3e2818' },
  legs: { trousers: '#4a4740', wraps: '#8a7a5a', shoes: '#3a281b' },
  cloak: { color: '#7a2e3a', length: 'calf', pin: true },
  weapon: { type: 'sword', metal: '#9aa2a8' },
  attack: 'chop', attackKind: 'melee', projectile: null,
  extras: ['hero_lyre', 'pouch'], fx: { breath: 0.4 }, seed: 7331
});
U.define('brand', {
  name: 'Brand', build: 'broad', sex: 'm', heightScale: 1.03, accent: '#e8692a',
  skin: '#9c7058', hair: { style: 'short', color: '#2e2620' }, beard: { style: 'short', color: '#2e2620' },
  head: { type: 'browband', color: '#4a3424' },
  torso: { type: 'tunic', tunic: '#56606a', length: 'thigh', belt: '#3a2618' },
  legs: { trousers: '#3f3c37', wraps: '#5a5040', shoes: '#2e2218' },
  weapon: { type: 'hero_hammer', metal: '#6c7176', wood: '#5e4630' },
  attack: 'chop', attackKind: 'melee', projectile: null,
  extras: ['hero_apron'], fx: { breath: 0.4, sparks: true }, seed: 8443
});
U.define('ulf', {
  name: 'Ulf', build: 'huge', sex: 'm', heightScale: 1.12, accent: '#9c1a2a',
  skin: '#a87a60', hair: { style: 'long', color: '#5a3a22' }, beard: { style: 'long', color: '#5e3c22' },
  head: { type: 'bearhood', color: '#4a3626' },
  torso: { type: 'tunic', tunic: '#5e2422', length: 'thigh', belt: '#3a2618' },
  legs: { trousers: '#3e3a33', wraps: '#5e5240', shoes: '#2e2218' },
  mantle: { type: 'bear', color: '#4a3626' },
  weapon: { type: 'daneaxe', metal: '#878e94', wood: '#5e4630' },
  attack: 'chop', attackKind: 'melee', projectile: null,
  extras: ['pelt', 'hero_bearears'], fx: { breath: 0.6 }, seed: 9551
});
U.define('runa', {
  name: 'Runa', build: 'slim', sex: 'f', heightScale: 0.98, accent: '#c06be0',
  skin: '#b29282', hair: { style: 'long', color: '#d8d0c0' }, beard: { style: 'none' },
  head: { type: 'hood', color: '#24222c' },
  torso: { type: 'robe', tunic: '#2e2a36', length: 'ankle', belt: '#2a1e16' },
  legs: { trousers: '#2a2830', wraps: null, shoes: '#241a14' },
  cloak: { color: '#1e1c26', length: 'calf', pin: false },
  weapon: { type: 'hero_ironstaff' },
  attack: 'cast', attackKind: 'magic', projectile: 'bolt',
  extras: ['hero_beads', 'pouch'], fx: { breath: 0.45 }, seed: 10663
});
U.define('hrafn', {
  name: 'Jarl Hrafn', build: 'broad', sex: 'm', heightScale: 1.1, accent: '#e8e2d0',
  skin: '#a87c62', hair: { style: 'long', color: '#1e1a18' }, beard: { style: 'full', color: '#26201c' },
  head: { type: 'spectacle', metal: '#b8964e' },
  torso: { type: 'mail', tunic: '#5a1e2a', length: 'knee', mail: '#a3abb1', belt: '#2a1a10' },
  legs: { trousers: '#2e2a2a', wraps: '#5a1e2a', shoes: '#241a14' },
  cloak: { color: '#4a1a24', length: 'calf', pin: true },
  mantle: { type: 'wolf', color: '#2a2628' },
  shield: { shape: 'round', size: 0.88, pattern: 'cross', colors: ['#141216', '#d4ae52'], rim: 'iron' },
  weapon: { type: 'sword', metal: '#b0b8be' },
  attack: 'chop', attackKind: 'melee', projectile: null,
  extras: ['horn', 'pouch'], fx: { breath: 0.4 }, seed: 11777
});
})();
