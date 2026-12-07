/* War of Ages - art-icons.js
   Every small icon in the game, drawn in code on a canvas.
   API: WOA.Icons.names(), .has(name), .draw(ctx, name, x, y, size, opts), .url(name, size, opts)
   Icons are designed on a 100 x 100 grid, lit from the upper left. Each one is rendered once per
   size / pixel ratio / options into a cached canvas, given a thin dark outline and a soft shadow,
   then blitted. Plain ES5, Canvas 2D only. */
(function () {
'use strict';
window.WOA = window.WOA || {};
var WOA = window.WOA;
var TAU = Math.PI * 2, PI = Math.PI;

/* ---------- basics ---------- */
function ratio() {
  var d = +WOA.DPR;
  if (!d || !isFinite(d)) d = Math.min(window.devicePixelRatio || 1, 2);
  return Math.max(1, Math.min(2, d));
}
function mk(w, h) { var cv = document.createElement('canvas'); cv.width = Math.max(1, w | 0); cv.height = Math.max(1, h | 0); return cv; }
function rng(seed) {
  var a = (seed >>> 0) || 1;
  return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function hashStr(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

/* ---------- colour ---------- */
function hx(h) {
  if (h.charAt(0) === '#') h = h.slice(1);
  if (h.length === 3) h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
  var n = parseInt(h, 16) || 0; return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function parseCol(s) {
  if (typeof s !== 'string') return null; s = s.replace(/\s/g, '');
  if (s.charAt(0) === '#') return hx(s);
  var m = s.match(/rgba?\(([^)]+)\)/); if (m) { var p = m[1].split(','); return [+p[0] || 0, +p[1] || 0, +p[2] || 0]; }
  return null;
}
function mixc(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
function css(c, a) { var s = Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]); return a == null ? 'rgb(' + s + ')' : 'rgba(' + s + ',' + a + ')'; }
function mat(hi, mid, lo, edge, x) { var m = { hi: hi, mid: mid, lo: lo, edge: edge }; if (x) for (var k in x) m[k] = x[k]; return m; }
function tone(col, x) {
  var c = parseCol(col) || [128, 128, 128];
  return mat(css(mixc(c, [255, 255, 255], 0.55)), css(c), css(mixc(c, [0, 0, 0], 0.6)), css(mixc(c, [0, 0, 0], 0.86)), x);
}

/* ---------- materials (shared look) ---------- */
var M = {
  iron:    mat('#e9eef2', '#8c97a1', '#323940', '#0e1114', { spec: 1 }),
  steel:   mat('#ffffff', '#bcc6cf', '#4b5560', '#12161a', { spec: 1 }),
  darkiron:mat('#a3acb4', '#4b535b', '#1a1e22', '#08090b', { spec: 1 }),
  pewter:  mat('#ffffff', '#cfd6dd', '#5f6872', '#10141a', { spec: 1 }),
  gold:    mat('#fff6c4', '#e0ab3c', '#6e4610', '#2a1804', { spec: 1 }),
  silver:  mat('#ffffff', '#c9cfd5', '#626a73', '#1a1e23', { spec: 1 }),
  bronze:  mat('#f8d6a4', '#b67a3e', '#4e2b0f', '#1e1005', { spec: 1 }),
  wood:    mat('#d2a06a', '#8f5f34', '#3c230f', '#190d04', { grain: 1 }),
  leather: mat('#b88454', '#744a29', '#2c190a', '#130902'),
  bone:    mat('#fffbf2', '#e4d4b1', '#8e7853', '#2b2215'),
  horn:    mat('#fdf0d2', '#cfa871', '#5a3d1d', '#23160a'),
  red:     mat('#ffa598', '#d0342b', '#4c0909', '#200303'),
  green:   mat('#e6ffb8', '#5fb233', '#1d4a0c', '#0a1a03'),
  blue:    mat('#d7f0ff', '#3f8fd0', '#0f2f57', '#06142a'),
  violet:  mat('#f0c8ff', '#8c46c0', '#2c0c46', '#12041e'),
  furgrey: mat('#f2f2ee', '#9a9d9f', '#383c40', '#111315'),
  furbrown:mat('#c49264', '#6e4526', '#26150a', '#0e0703'),
  raven:   mat('#7b86a6', '#2a2e3b', '#08090c', '#000000', { hiA: 0.3 }),
  parch:   mat('#fffbe6', '#ead6a2', '#a0844a', '#3b2c12'),
  stone:   mat('#d4d7d2', '#868b87', '#363a37', '#121413'),
  ice:     mat('#ffffff', '#ade2f8', '#2c6d98', '#0a2537'),
  pad:     mat('#7a625a', '#3a2a26', '#0e0808', '#050303', { hiA: 0.3 })
};
function kmat(k, def, x) { return (k && k.color) ? tone(k.color, x || { spec: def.spec }) : def; }

/* ---------- path helpers ---------- */
function P(f) { var p = new Path2D(); f(p); return p; }
function rr(p, x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); p.moveTo(x + r, y); p.arcTo(x + w, y, x + w, y + h, r); p.arcTo(x + w, y + h, x, y + h, r); p.arcTo(x, y + h, x, y, r); p.arcTo(x, y, x + w, y, r); p.closePath(); }
function poly(p, pts, open) { p.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]); if (!open) p.closePath(); }
function rrP(x, y, w, h, r) { return P(function (p) { rr(p, x, y, w, h, r); }); }
function polyP(pts) { return P(function (p) { poly(p, pts); }); }
function circ(cx, cy, r) { return P(function (p) { p.arc(cx, cy, r, 0, TAU); }); }
function ell(cx, cy, rx, ry, ro) { return P(function (p) { p.ellipse(cx, cy, rx, ry, ro || 0, 0, TAU); }); }
function ring(cx, cy, R, r) { return P(function (p) { p.arc(cx, cy, R, 0, TAU); p.moveTo(cx + r, cy); p.arc(cx, cy, r, TAU, 0, true); }); }
function rotPts(pts, a, cx, cy) { cx = cx || 0; cy = cy || 0; var s = Math.sin(a), co = Math.cos(a); return pts.map(function (q) { var x = q[0] - cx, y = q[1] - cy; return [cx + x * co - y * s, cy + x * s + y * co]; }); }
function movePts(pts, dx, dy, sc) { sc = sc || 1; return pts.map(function (q) { return [q[0] * sc + dx, q[1] * sc + dy]; }); }
function bez2(a, b, d, n) { var o = []; for (var i = 0; i <= n; i++) { var t = i / n, u = 1 - t; o.push([u * u * a[0] + 2 * u * t * b[0] + t * t * d[0], u * u * a[1] + 2 * u * t * b[1] + t * t * d[1]]); } return o; }
function arcPts(cx, cy, r, a0, a1, n) { var o = []; for (var i = 0; i <= n; i++) { var a = a0 + (a1 - a0) * i / n; o.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } return o; }
function ribbonPts(pts, w) {
  var n = pts.length, L = [], R = [];
  for (var i = 0; i < n; i++) {
    var a = pts[Math.max(i - 1, 0)], b = pts[Math.min(i + 1, n - 1)];
    var dx = b[0] - a[0], dy = b[1] - a[1], l = Math.sqrt(dx * dx + dy * dy) || 1, nx = -dy / l, ny = dx / l;
    var ww = (typeof w === 'function' ? w(i / (n - 1)) : w) / 2;
    L.push([pts[i][0] + nx * ww, pts[i][1] + ny * ww]); R.push([pts[i][0] - nx * ww, pts[i][1] - ny * ww]);
  }
  return L.concat(R.reverse());
}
function ribbon(pts, w) { return polyP(ribbonPts(pts, w)); }
function boxOf(pts) { var b = [1e9, 1e9, -1e9, -1e9]; pts.forEach(function (q) { b[0] = Math.min(b[0], q[0]); b[1] = Math.min(b[1], q[1]); b[2] = Math.max(b[2], q[0]); b[3] = Math.max(b[3], q[1]); }); return b; }
function T(c, x, y, r, s, f) { c.save(); c.translate(x, y); if (r) c.rotate(r); if (s && s !== 1) c.scale(s, s); f(); c.restore(); }
function line(c, pts, w, col, cap) { c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); c.lineWidth = w; c.strokeStyle = col; c.lineCap = cap || 'round'; c.lineJoin = 'round'; c.stroke(); }

/* ---------- surfaces ---------- */
function grain(c, box, ang, seed) {
  var r = rng(seed || (Math.round(box[0] * 7 + box[1] * 13 + box[2] * 3) + 99));
  var cx = (box[0] + box[2]) / 2, cy = (box[1] + box[3]) / 2, L = Math.sqrt(Math.pow(box[2] - box[0], 2) + Math.pow(box[3] - box[1], 2)) / 2 + 2;
  c.save(); c.translate(cx, cy); c.rotate(ang || 0); c.lineWidth = 0.8;
  for (var i = -L; i < L; i += 2.2 + r() * 2.6) {
    c.strokeStyle = r() < 0.3 ? 'rgba(255,225,180,0.16)' : 'rgba(35,16,4,0.3)';
    c.beginPath(); c.moveTo(-L, i); c.bezierCurveTo(-L / 3, i + (r() - 0.5) * 3, L / 3, i + (r() - 0.5) * 3, L, i + (r() - 0.5) * 2); c.stroke();
  }
  c.restore();
}
function specBand(c, box, at) {
  at = at == null ? 0.34 : at;
  var g = c.createLinearGradient(box[0], box[1], box[2], box[3]);
  g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(Math.max(0, at - 0.1), 'rgba(255,255,255,0)');
  g.addColorStop(at, 'rgba(255,255,255,0.5)'); g.addColorStop(Math.min(1, at + 0.09), 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(box[0] - 6, box[1] - 6, box[2] - box[0] + 12, box[3] - box[1] + 12);
}
/* The one fill used everywhere: gradient lit from the upper left, optional grain/spec,
   inner bevel (light upper-left rim, dark lower-right rim), thin dark edge. */
function solid(c, path, m, box, o) {
  o = o || {}; box = box || [0, 0, 100, 100];
  var x0 = box[0], y0 = box[1], x1 = box[2], y1 = box[3], w = x1 - x0, h = y1 - y0, g;
  if (o.radial) { var cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, R = Math.max(w, h) * 0.6; g = c.createRadialGradient(cx - w * 0.2, cy - h * 0.24, R * 0.04, cx, cy, R * 1.08); }
  else g = c.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, m.hi); g.addColorStop(o.midAt || 0.48, m.mid); g.addColorStop(1, m.lo);
  c.fillStyle = g; c.fill(path);
  c.save(); c.clip(path);
  if (m.grain && o.grain !== false) grain(c, box, o.ga || 0, o.seed);
  if (o.fx) o.fx();
  if (m.spec && o.spec !== false) specBand(c, box, o.specAt);
  var d = o.bv != null ? o.bv : Math.max(0.6, Math.min(2.4, Math.min(w, h) * 0.11));
  if (d > 0) {
    c.lineJoin = 'round';
    c.save(); c.translate(d * 0.7, d * 0.7); c.lineWidth = d * 1.6; c.strokeStyle = 'rgba(255,255,255,' + (m.hiA || 0.42) + ')'; c.stroke(path); c.restore();
    c.save(); c.translate(-d * 0.7, -d * 0.7); c.lineWidth = d * 1.8; c.strokeStyle = 'rgba(0,0,0,' + (m.loA || 0.36) + ')'; c.stroke(path); c.restore();
  }
  c.restore();
  if (o.edge !== 0) { c.lineJoin = 'round'; c.lineWidth = o.edge || 1.3; c.strokeStyle = m.edge; c.stroke(path); }
}
function cast(c, path, dx, dy, a) { c.save(); c.translate(dx, dy); c.fillStyle = 'rgba(0,0,0,' + a + ')'; c.fill(path); c.restore(); }
function glow(c, x, y, r, col, a) {
  var cc = parseCol(col) || [255, 255, 255];
  var g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, css(cc, a)); g.addColorStop(0.45, css(cc, a * 0.45)); g.addColorStop(1, css(cc, 0));
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
}
function gloss(c, x, y, rx, ry, a) { var g = c.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry)); g.addColorStop(0, 'rgba(255,255,255,' + a + ')'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.save(); c.translate(x, y); c.scale(rx / Math.max(rx, ry), ry / Math.max(rx, ry)); c.translate(-x, -y); c.fillStyle = g; c.beginPath(); c.arc(x, y, Math.max(rx, ry), 0, TAU); c.fill(); c.restore(); }
function wraps(c, x0, x1, y0, y1, n) { c.lineWidth = 1; for (var i = 0; i <= n; i++) { var y = y0 + (y1 - y0) * i / n; c.strokeStyle = 'rgba(15,7,2,0.65)'; c.beginPath(); c.moveTo(x0, y + 2); c.lineTo(x1, y - 2); c.stroke(); c.strokeStyle = 'rgba(255,220,180,0.25)'; c.beginPath(); c.moveTo(x0, y + 3); c.lineTo(x1, y - 1); c.stroke(); } }
function rivet(c, x, y, r, m) { solid(c, circ(x, y, r), m || M.iron, [x - r, y - r, x + r, y + r], { radial: 1, bv: 0, edge: 0.7, spec: false }); c.fillStyle = 'rgba(255,255,255,0.8)'; c.beginPath(); c.arc(x - r * 0.35, y - r * 0.35, r * 0.32, 0, TAU); c.fill(); }
/* tapered motion streak / slash, drawn on an effects layer */
function swoosh(c, cx, cy, r, a0, a1, w, col, a) {
  var pts = arcPts(cx, cy, r, a0, a1, 28);
  var path = ribbon(pts, function (t) { return w * Math.pow(Math.sin(PI * Math.min(1, t * 1.15)), 0.8); });
  var cc = parseCol(col) || [255, 255, 255];
  var g = c.createLinearGradient(pts[0][0], pts[0][1], pts[pts.length - 1][0], pts[pts.length - 1][1]);
  g.addColorStop(0, css(cc, 0)); g.addColorStop(0.6, css(cc, a * 0.6)); g.addColorStop(1, css(cc, a));
  c.fillStyle = g; c.fill(path);
}
function streak(c, x0, y0, x1, y1, w, col, a) {
  var cc = parseCol(col) || [255, 255, 255];
  var g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, css(cc, 0)); g.addColorStop(1, css(cc, a));
  c.strokeStyle = g; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
}
function starPts(cx, cy, R, r, n, a0) { var o = []; for (var i = 0; i < n * 2; i++) { var a = (a0 == null ? -PI / 2 : a0) + i * PI / n, rr2 = i % 2 ? r : R; o.push([cx + Math.cos(a) * rr2, cy + Math.sin(a) * rr2]); } return o; }

/* ---------- objects (local coordinates, roughly -50..50) ---------- */
function axe(c, o) {
  o = o || {}; var L = o.len || 46, top = -44;
  solid(c, rrP(-3.6, top, 7.2, L - top, 3), M.wood, [-3.6, top, 3.6, L], { ga: PI / 2 });
  if (!o.noGrip) { var g0 = L - 22; solid(c, rrP(-4.6, g0, 9.2, 18, 2.5), M.leather, [-4.6, g0, 4.6, g0 + 18], { fx: function () { wraps(c, -4.6, 4.6, g0, g0 + 18, 4); } }); }
  var head = P(function (p) { p.moveTo(-7, -42); p.lineTo(5, -42); p.quadraticCurveTo(17, -43, 30, -51); p.quadraticCurveTo(42, -30, 31, -5); p.quadraticCurveTo(16, -12, 5, -25); p.lineTo(-7, -25); p.quadraticCurveTo(-10, -33.5, -7, -42); p.closePath(); });
  cast(c, head, 1.2, 1.8, 0.3);
  solid(c, head, o.mat || M.iron, [-9, -51, 40, -5], { fx: function () {
    c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 8; c.beginPath(); c.moveTo(30, -51); c.quadraticCurveTo(42, -30, 31, -5); c.stroke();
    c.strokeStyle = 'rgba(0,0,0,0.22)'; c.lineWidth = 1; c.beginPath(); c.moveTo(25.5, -46); c.quadraticCurveTo(35, -29, 26.5, -10); c.stroke();
  } });
  rivet(c, -1, -33.5, 2, M.darkiron);
}
function sword(c, o) {
  o = o || {};
  var bl = P(function (p) { p.moveTo(0, -50); p.quadraticCurveTo(5.6, -45, 6, -37); p.lineTo(6.6, 15); p.lineTo(-6.6, 15); p.lineTo(-6, -37); p.quadraticCurveTo(-5.6, -45, 0, -50); p.closePath(); });
  solid(c, bl, o.mat || M.steel, [-6.6, -50, 6.6, 15], { bv: 1.2, fx: function () {
    c.fillStyle = 'rgba(20,30,40,0.2)'; c.fillRect(0, -52, 8, 70);
    c.fillStyle = 'rgba(25,35,45,0.45)'; c.fill(rrP(-1.7, -39, 3.4, 53, 1.7));
    line(c, [[1.9, -38], [1.9, 13]], 0.8, 'rgba(255,255,255,0.55)');
  } });
  solid(c, rrP(-4.2, 19, 8.4, 18, 2), M.leather, [-4.2, 19, 4.2, 37], { fx: function () { wraps(c, -4.2, 4.2, 19, 37, 4); } });
  var gm = o.hilt || M.bronze;
  solid(c, rrP(-15.5, 14, 31, 6.4, 2.6), gm, [-15.5, 14, 15.5, 20.4]);
  var lobes = P(function (p) { p.arc(0, 43.5, 5.6, 0, TAU); p.moveTo(-2.8 + 4.2, 42.6); p.arc(-6.9, 42.6, 4.2, 0, TAU); p.moveTo(6.9 + 4.2, 42.6); p.arc(6.9, 42.6, 4.2, 0, TAU); });
  solid(c, lobes, gm, [-11, 37, 11, 49.5], { bv: 1 });
  solid(c, rrP(-11, 36, 22, 4.6, 2), gm, [-11, 36, 11, 40.6], { bv: 0.8 });
}
function spearHead(c, m) {
  var head = P(function (p) { p.moveTo(0, -56); p.bezierCurveTo(5, -48, 10, -36, 3.4, -23); p.lineTo(-3.4, -23); p.bezierCurveTo(-10, -36, -5, -48, 0, -56); p.closePath(); });
  solid(c, head, m || M.steel, [-9, -56, 9, -23], { bv: 1.2, fx: function () { c.fillStyle = 'rgba(10,20,30,0.28)'; c.fillRect(0, -55, 12, 35); line(c, [[0, -53], [0, -24]], 1, 'rgba(255,255,255,0.6)'); } });
  solid(c, polyP([[-4.4, -24], [4.4, -24], [3.8, -6], [-3.8, -6]]), M.iron, [-4.4, -24, 4.4, -6], { bv: 0.8 });
  solid(c, rrP(-4.4, -10, 8.8, 3.2, 1.2), M.bronze, [-4.4, -10, 4.4, -7], { bv: 0, edge: 0.7 });
}
function spear(c, o) {
  o = o || {}; var L = o.len || 50;
  var sw = o.sw || 5.6; solid(c, rrP(-sw / 2, -12, sw, L + 12, sw / 2), M.wood, [-sw / 2, -12, sw / 2, L], { ga: PI / 2, bv: 0.8 });
  spearHead(c, o.mat);
}
function bow(c, o) {
  o = o || {};
  var pts = [], n = 36; for (var i = 0; i <= n; i++) { var t = i / n; pts.push([7 - 30 * Math.sin(PI * t) + 3 * Math.pow(Math.abs(t - 0.5) * 2, 6), -46 + 92 * t]); }
  // string
  line(c, [[8.5, -45], [8.5, 45]], 2.4, 'rgba(20,14,6,0.9)'); line(c, [[8.5, -45], [8.5, 45]], 1.1, '#efe4c8');
  var limb = ribbon(pts, function (t) { return 2.6 + 5 * Math.sin(PI * t); });
  solid(c, limb, M.wood, [-24, -46, 10, 46], { ga: PI / 2, bv: 1 });
  solid(c, rrP(-27.5, -8, 9, 16, 2.5), M.leather, [-27.5, -8, -18.5, 8], { fx: function () { wraps(c, -27.5, -18.5, -8, 8, 4); } });
  solid(c, ell(7.5, -45.5, 2.6, 3.2), M.bone, [5, -49, 10, -42], { bv: 0, edge: 0.8 });
  solid(c, ell(7.5, 45.5, 2.6, 3.2), M.bone, [5, 42, 10, 49], { bv: 0, edge: 0.8 });
}
function arrowObj(c, o) { // pointing up, from y -48 to 46
  o = o || {}; var fl = o.fletch || '#e9e3d6';
  solid(c, rrP(-1.5, -36, 3, 80, 1.5), M.wood, [-1.5, -36, 1.5, 44], { bv: 0.5, edge: 0.8, grain: false });
  var fm = tone(fl);
  var vl = polyP([[-1, 22], [-9, 32], [-9, 46], [-1, 38]]), vr = polyP([[1, 22], [9, 32], [9, 46], [1, 38]]);
  solid(c, vl, fm, [-9, 22, -1, 46], { bv: 0.6, edge: 0.8, fx: function () { for (var y = 26; y < 46; y += 2.4) line(c, [[-1, y], [-9, y + 6]], 0.5, 'rgba(0,0,0,0.25)'); } });
  solid(c, vr, fm, [1, 22, 9, 46], { bv: 0.6, edge: 0.8, fx: function () { for (var y = 26; y < 46; y += 2.4) line(c, [[1, y], [9, y + 6]], 0.5, 'rgba(0,0,0,0.25)'); } });
  var hd = polyP([[0, -50], [6, -33], [2, -35], [2, -30], [-2, -30], [-2, -35], [-6, -33]]);
  solid(c, hd, o.mat || M.steel, [-6, -50, 6, -30], { bv: 0.8, edge: 0.9, fx: function () { c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(0, -52, 8, 24); } });
}
function shieldR(c, cx, cy, r, o) {
  o = o || {}; var pa = o.paint || ['#a3281f', '#e6d6b2'];
  var seed = o.seed || 7, R = rng(seed);
  var face = circ(cx, cy, r * 0.9);
  solid(c, face, M.wood, [cx - r, cy - r, cx + r, cy + r], { radial: 1, ga: PI / 2, bv: 0, edge: 0, seed: seed });
  c.save(); c.clip(face);
  var nw = o.wedges || 4, a00 = (o.rot == null ? -PI / 4 : o.rot);
  for (var i = 0; i < nw; i++) {
    var a0 = a00 + i * TAU / nw, a1 = a0 + TAU / nw;
    c.beginPath(); c.moveTo(cx, cy);
    var cA = a0 + 0.55; c.quadraticCurveTo(cx + Math.cos(cA) * r * 0.55, cy + Math.sin(cA) * r * 0.55, cx + Math.cos(a0) * r, cy + Math.sin(a0) * r);
    c.arc(cx, cy, r, a0, a1);
    var cB = a1 + 0.55; c.quadraticCurveTo(cx + Math.cos(cB) * r * 0.55, cy + Math.sin(cB) * r * 0.55, cx, cy);
    c.closePath(); c.fillStyle = pa[i % pa.length]; c.globalAlpha = 0.9; c.fill(); c.globalAlpha = 1;
  }
  for (var j = 0; j < 14; j++) { c.fillStyle = 'rgba(120,80,40,' + (0.12 + R() * 0.18) + ')'; c.beginPath(); c.ellipse(cx + (R() - 0.5) * r * 1.6, cy + (R() - 0.5) * r * 1.6, 1 + R() * r * 0.08, 0.6 + R() * r * 0.04, R() * 3, 0, TAU); c.fill(); }
  c.strokeStyle = 'rgba(25,12,4,0.38)'; c.lineWidth = Math.max(0.6, r * 0.022);
  for (var k = -2; k <= 2; k++) { c.beginPath(); c.moveTo(cx + k * r * 0.36, cy - r); c.lineTo(cx + k * r * 0.36, cy + r); c.stroke(); }
  var sh = c.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.05, cx, cy, r * 1.05);
  sh.addColorStop(0, 'rgba(255,255,255,0.32)'); sh.addColorStop(0.45, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.5)');
  c.fillStyle = sh; c.fillRect(cx - r, cy - r, r * 2, r * 2);
  c.restore();
  solid(c, ring(cx, cy, r, r * 0.86), o.rim || M.iron, [cx - r, cy - r, cx + r, cy + r], { bv: Math.max(0.5, r * 0.03), spec: false });
  if (r > 18) for (var q = 0; q < 8; q++) { var aq = q * TAU / 8 + PI / 8; rivet(c, cx + Math.cos(aq) * r * 0.93, cy + Math.sin(aq) * r * 0.93, r * 0.035, M.darkiron); }
  solid(c, circ(cx, cy, r * 0.33), M.darkiron, [cx - r * 0.33, cy - r * 0.33, cx + r * 0.33, cy + r * 0.33], { radial: 1, bv: r * 0.03 });
  solid(c, circ(cx, cy, r * 0.25), o.boss || M.iron, [cx - r * 0.25, cy - r * 0.25, cx + r * 0.25, cy + r * 0.25], { radial: 1, bv: r * 0.03, spec: false });
  gloss(c, cx - r * 0.08, cy - r * 0.09, r * 0.09, r * 0.07, 0.95);
}
var HEART = function (p) { p.moveTo(0, 33); p.bezierCurveTo(-44, 6, -40, -32, -15, -33); p.bezierCurveTo(-6, -33.5, 0, -26, 0, -20); p.bezierCurveTo(0, -26, 6, -33.5, 15, -33); p.bezierCurveTo(40, -32, 44, 6, 0, 33); p.closePath(); };
function heart(c, o) {
  o = o || {}; var h = P(HEART);
  solid(c, h, o.mat || M.red, [-38, -34, 38, 33], { radial: 1, bv: 2.4 });
  gloss(c, -16, -18, 10, 7, 0.85); gloss(c, 18, 14, 4, 3, 0.25);
}
function boot(c, o) { // facing right, centered
  o = o || {};
  var b = P(function (p) { p.moveTo(-18, -38); p.lineTo(6, -38); p.lineTo(7, -6); p.bezierCurveTo(14, -2, 30, 2, 36, 10); p.bezierCurveTo(39, 15, 37, 22, 30, 22); p.lineTo(-18, 22); p.bezierCurveTo(-22, 22, -22, 14, -20, 8); p.closePath(); });
  solid(c, b, o.mat || M.leather, [-22, -38, 38, 22], { bv: 2 });
  solid(c, P(function (p) { p.moveTo(-21, 16); p.lineTo(34, 16); p.bezierCurveTo(38, 17, 37, 22, 30, 23); p.lineTo(-18, 23); p.bezierCurveTo(-21, 23, -22, 19, -21, 16); p.closePath(); }), M.darkiron, [-22, 16, 38, 23], { bv: 0.6, spec: false });
  solid(c, rrP(-20, -41, 28, 8, 2.5), M.furbrown, [-20, -41, 8, -33], { bv: 1 });
  line(c, [[-4, -30], [10, -6]], 1, 'rgba(0,0,0,0.35)');
  for (var i = 0; i < 3; i++) { rivet(c, 4 + i * 1, -26 + i * 8, 1.6, M.bronze); }
  line(c, [[8, -4], [20, 4]], 0.9, 'rgba(255,230,190,0.3)');
}
function spark(c, cx, cy, R, o) {
  o = o || {};
  var pts = starPts(cx, cy, R, R * 0.28, 8, -PI / 2);
  var pts2 = starPts(cx, cy, R * 0.62, R * 0.2, 8, -PI / 2 + PI / 8);
  var g = c.createRadialGradient(cx, cy, 0, cx, cy, R);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.25, o.c1 || '#fff2a0'); g.addColorStop(0.6, o.c2 || '#ffa21c'); g.addColorStop(1, o.c3 || '#b83a06');
  c.fillStyle = g; c.fill(polyP(pts2)); c.fill(polyP(pts));
  c.lineWidth = 1; c.strokeStyle = o.edge || '#4a1500'; c.lineJoin = 'round'; c.stroke(polyP(pts));
  gloss(c, cx, cy, R * 0.3, R * 0.3, 1);
}
var SKULL = function (p) { p.moveTo(-30, -2); p.bezierCurveTo(-34, -42, 34, -42, 30, -2); p.quadraticCurveTo(29, 10, 22, 14); p.lineTo(19, 24); p.quadraticCurveTo(16, 33, 8, 33); p.lineTo(-8, 33); p.quadraticCurveTo(-16, 33, -19, 24); p.lineTo(-22, 14); p.quadraticCurveTo(-29, 10, -30, -2); p.closePath(); };
function skull(c, o) {
  o = o || {}; var m = o.mat || M.bone;
  solid(c, P(SKULL), m, [-32, -34, 32, 33], { radial: 1, bv: 2.2 });
  [-1, 1].forEach(function (s) {
    var e = P(function (p) { p.moveTo(s * 4, 0); p.bezierCurveTo(s * 4, -9, s * 20, -9, s * 22, 0); p.bezierCurveTo(s * 22, 9, s * 6, 10, s * 4, 0); p.closePath(); });
    var g = c.createRadialGradient(s * 12, 3, 1, s * 12, 1, 12); g.addColorStop(0, o.eye || '#000'); g.addColorStop(1, '#2a1c0e');
    c.fillStyle = g; c.fill(e); c.lineWidth = 1; c.strokeStyle = 'rgba(0,0,0,0.6)'; c.stroke(e);
    if (o.eyeGlow) glow(c, s * 13, 1, 9, o.eyeGlow, 0.9);
  });
  var nose = polyP([[0, 8], [4.5, 18], [0, 16.5], [-4.5, 18]]); c.fillStyle = '#1c1309'; c.fill(nose);
  c.fillStyle = 'rgba(60,40,20,0.35)'; c.fill(rrP(-13, 21, 26, 10, 3));
  c.strokeStyle = 'rgba(40,26,10,0.85)'; c.lineWidth = 1.1;
  c.beginPath(); c.moveTo(-13, 25.5); c.lineTo(13, 25.5); for (var x = -9; x <= 9; x += 4.5) { c.moveTo(x, 21); c.lineTo(x, 31); } c.stroke();
  line(c, [[8, -26], [12, -18], [10, -12]], 0.9, 'rgba(60,40,20,0.6)');
}
function helm(c, o) { // centered, about -33..33 x, -44..36 y
  o = o || {};
  var av = P(function (p) { p.moveTo(-31, 2); p.lineTo(-31, 30); p.quadraticCurveTo(0, 42, 31, 30); p.lineTo(31, 2); p.closePath(); });
  if (!o.noMail) solid(c, av, M.darkiron, [-31, 2, 31, 38], { bv: 1, fx: function () { mail(c, -32, 0, 32, 40, 2.6); } });
  var face = P(function (p) { p.moveTo(-23, 4); p.lineTo(-22, 22); p.quadraticCurveTo(0, 36, 22, 22); p.lineTo(23, 4); p.closePath(); });
  var fg = c.createLinearGradient(0, 4, 0, 30); fg.addColorStop(0, '#000'); fg.addColorStop(1, '#2a2e33'); c.fillStyle = fg; c.fill(face);
  if (o.eyes) { glow(c, -10, 12, 9, o.eyes, 0.95); glow(c, 10, 12, 9, o.eyes, 0.95); c.fillStyle = '#fff3e0'; c.beginPath(); c.ellipse(-10, 12, 3.4, 1.8, 0.2, 0, TAU); c.ellipse(10, 12, 3.4, 1.8, -0.2, 0, TAU); c.fill(); }
  var dome = P(function (p) { p.moveTo(-32, 7); p.bezierCurveTo(-34, -27, -17, -44, 0, -44); p.bezierCurveTo(17, -44, 34, -27, 32, 7); p.quadraticCurveTo(0, 0, -32, 7); p.closePath(); });
  var hm = o.mat || M.iron;
  solid(c, dome, hm, [-33, -44, 33, 7], { radial: 1, bv: 2.2, fx: function () {
    c.fillStyle = hm === M.iron ? 'rgba(0,0,0,0.12)' : 'rgba(0,0,0,0.08)'; c.fillRect(0, -46, 34, 56);
  } });
  c.save(); c.clip(dome); solid(c, rrP(-4, -46, 8, 50, 2), o.band || M.bronze, [-4, -46, 4, 4], { bv: 1 }); c.restore();
  var brow = ribbon(bez2([-33, 4], [0, -4], [33, 4], 16), 7.5);
  solid(c, brow, o.band || M.bronze, [-33, -2, 33, 8], { bv: 1.2 });
  solid(c, polyP([[-4.4, 2], [4.4, 2], [3.2, 26], [0, 30], [-3.2, 26]]), hm, [-4.4, 2, 4.4, 30], { bv: 1 });
  [-24, -12, 12, 24].forEach(function (x) { rivet(c, x, 2.5 - Math.abs(x) * 0.06 + Math.abs(x) * 0.12, 1.5, M.iron); });
  rivet(c, 0, -14, 1.5, M.iron); rivet(c, 0, -32, 1.5, M.iron);
}
function mail(c, x0, y0, x1, y1, s) {
  c.lineWidth = s * 0.34;
  for (var y = y0, row = 0; y < y1; y += s * 0.8, row++) {
    for (var x = x0 + (row % 2) * s * 0.5; x < x1; x += s) {
      c.strokeStyle = 'rgba(0,0,0,0.55)'; c.beginPath(); c.arc(x, y + 0.4, s * 0.45, 0.2, PI - 0.2); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.arc(x, y, s * 0.45, PI + 0.3, TAU - 0.3); c.stroke();
    }
  }
}
function mjolnir(c, m) { // centered, ~ -16..16, -26..24
  m = m || M.silver;
  solid(c, ring(0, -21, 5.2, 2.6), m, [-5, -26, 5, -16], { bv: 0.6, spec: false });
  var shape = P(function (p) { p.moveTo(-4.2, -16); p.lineTo(4.2, -16); p.lineTo(4.2, -7); p.quadraticCurveTo(10, 1, 19, 17); p.quadraticCurveTo(0, 8, -19, 17); p.quadraticCurveTo(-10, 1, -4.2, -7); p.closePath(); });
  solid(c, shape, m, [-19, -16, 19, 17], { bv: 1.4, fx: function () {
    c.fillStyle = 'rgba(0,0,0,0.3)';
    [[0, -11], [0, -6.5], [-9, 6], [9, 6], [-14, 12], [14, 12], [0, 4]].forEach(function (q) { c.beginPath(); c.arc(q[0], q[1], 1.2, 0, TAU); c.fill(); });
    line(c, [[-15, 13], [-6, 4], [0, 1], [6, 4], [15, 13]], 0.9, 'rgba(0,0,0,0.35)');
  } });
}
function hornObj(c, o) {
  o = o || {};
  var p0 = [-40, -14], p1 = [-16, 42], p2 = [31, -21];
  var pts = bez2(p0, p1, p2, 40), wf = function (t) { return 4 + 22 * Math.pow(t, 1.5); };
  var body = ribbon(pts, wf);
  var hm = o.mat || M.horn;
  solid(c, body, hm, [-36, -24, 40, 30], { bv: 2, fx: function () {
    var g = c.createLinearGradient(p0[0], p0[1], 10, 20); g.addColorStop(0, 'rgba(40,20,5,0.75)'); g.addColorStop(1, 'rgba(40,20,5,0)'); c.fillStyle = g; c.fillRect(-50, -40, 100, 90);
    for (var i = 4; i < 38; i += 3) { var q = pts[i], q2 = pts[i + 1]; c.strokeStyle = 'rgba(80,50,20,0.18)'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(q[0] - 10, q[1] + 6); c.lineTo(q2[0] + 10, q2[1] - 6); c.stroke(); }
  } });
  var bandAt = [0.22, 0.55, 0.86];
  bandAt.forEach(function (t) {
    var i = Math.round(t * 40), seg = pts.slice(Math.max(0, i - 1), Math.min(40, i + 2));
    var bd = ribbon(seg, wf(t) + 3); solid(c, bd, o.band || M.gold, boxOf(ribbonPts(seg, wf(t) + 3)), { bv: 0.8, edge: 1 });
  });
  // bell rim and opening
  var e = pts[40], ep = pts[39], ang = Math.atan2(e[1] - ep[1], e[0] - ep[0]);
  T(c, e[0], e[1], ang, 1, function () {
    solid(c, ell(0, 0, 4.5, 14.5), o.band || M.gold, [-4.5, -14.5, 4.5, 14.5], { bv: 0.8 });
    var g = c.createRadialGradient(1, 1, 0, 0, 0, 11); g.addColorStop(0, '#000'); g.addColorStop(1, '#3a2510');
    c.fillStyle = g; c.beginPath(); c.ellipse(0.6, 0, 2.8, 11.5, 0, 0, TAU); c.fill();
  });
  var s0 = pts[0], s1 = pts[1], a0 = Math.atan2(s1[1] - s0[1], s1[0] - s0[0]);
  T(c, s0[0], s0[1], a0, 1, function () { solid(c, rrP(-6, -3.4, 8, 6.8, 2), o.band || M.gold, [-6, -3.4, 2, 3.4], { bv: 0.6 }); });
}
function raven(c, o) {
  o = o || {}; var m = o.mat || M.raven;
  if (!o.noBranch) solid(c, rrP(-30, 35, 64, 6, 3), M.wood, [-30, 35, 34, 41], { bv: 0.8 });
  var body = P(function (p) {
    p.moveTo(-43, -14); p.quadraticCurveTo(-35, -22, -26, -27); p.bezierCurveTo(-20, -35, -7, -34, -2, -26);
    p.bezierCurveTo(9, -18, 24, -4, 33, 13); p.lineTo(47, 29); p.lineTo(41, 35); p.lineTo(30, 30);
    p.bezierCurveTo(22, 26, 12, 25, 4, 23); p.bezierCurveTo(-12, 19, -22, 7, -24, -5); p.quadraticCurveTo(-26, -11, -31, -12.5); p.quadraticCurveTo(-37, -12, -43, -14); p.closePath();
  });
  [[-1, 22], [6, 22]].forEach(function (q) { line(c, [[q[0], q[1]], [q[0] - 2, 36]], 2.2, '#1a1a1a'); line(c, [[q[0] - 2, 36], [q[0] - 7, 38]], 1.6, '#1a1a1a'); line(c, [[q[0] - 2, 36], [q[0] + 3, 38.5]], 1.6, '#1a1a1a'); });
  solid(c, body, m, [-43, -34, 47, 35], { bv: 2, fx: function () {
    var wing = P(function (p) { p.moveTo(-12, -12); p.bezierCurveTo(4, -16, 24, 2, 40, 26); p.lineTo(28, 25); p.bezierCurveTo(14, 21, -4, 14, -12, -12); p.closePath(); });
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fill(wing);
    for (var i = 0; i < 5; i++) line(c, [[-4 + i * 6, 2 + i * 3], [10 + i * 6, 16 + i * 2.6]], 1, 'rgba(150,170,220,0.35)');
    line(c, [[-10, -11], [8, -10], [26, 6], [39, 24]], 1.3, 'rgba(160,180,230,0.45)');
    gloss(c, -14, -26, 9, 4, 0.35);
  } });
  var beak = P(function (p) { p.moveTo(-44, -14.5); p.quadraticCurveTo(-35, -23, -26, -27); p.lineTo(-25, -15); p.quadraticCurveTo(-35, -12.5, -44, -14.5); p.closePath(); });
  solid(c, beak, mat('#9aa0ab', '#3b3f48', '#0b0c0f', '#000'), [-44, -27, -25, -12], { bv: 0.8, edge: 0.8 });
  c.fillStyle = o.eye || '#e8d9a0'; c.beginPath(); c.arc(-18, -24, 2.3, 0, TAU); c.fill(); c.fillStyle = '#000'; c.beginPath(); c.arc(-18, -24, 1.2, 0, TAU); c.fill();
}
function wolfHead(c, o) {
  o = o || {}; var m = o.mat || M.furgrey;
  var open = o.open || 0;
  var h = P(function (p) {
    p.moveTo(-45, 2); p.quadraticCurveTo(-45, -4, -39, -6); p.lineTo(-18, -15); p.quadraticCurveTo(-12, -21, -8, -22);
    p.lineTo(-3, -45); p.lineTo(11, -25); p.lineTo(15, -42); p.lineTo(22, -19);
    p.bezierCurveTo(30, -12, 34, 0, 34, 12); p.lineTo(40, 18); p.lineTo(33, 22); p.lineTo(37, 30); p.lineTo(27, 31); p.lineTo(28, 40); p.lineTo(16, 35); p.lineTo(10, 41); p.lineTo(4, 32);
    p.bezierCurveTo(-4, 26, -12, 20, -17, 14 + open);
    p.lineTo(-36, 9 + open); p.quadraticCurveTo(-40, 8 + open, -40, 5 + open * 0.6);
    if (open) { p.lineTo(-24, 6); p.lineTo(-42, 2); }
    p.closePath();
  });
  solid(c, h, m, [-45, -45, 40, 41], { bv: 2, fx: function () {
    c.fillStyle = 'rgba(0,0,0,0.28)'; c.fill(P(function (p) { p.moveTo(-1, -40); p.lineTo(8, -26); p.lineTo(1, -24); p.closePath(); p.moveTo(15.5, -37); p.lineTo(19, -21); p.lineTo(13, -23); p.closePath(); }));
    c.fillStyle = 'rgba(255,255,255,0.35)'; c.fill(P(function (p) { p.moveTo(-36, 7); p.lineTo(-16, 10); p.bezierCurveTo(-6, 20, 4, 26, 10, 36); p.bezierCurveTo(-4, 30, -16, 20, -36, 7); p.closePath(); }));
    var wg = c.createLinearGradient(-20, 0, 36, 10); wg.addColorStop(0, 'rgba(0,0,0,0)'); wg.addColorStop(1, 'rgba(20,24,28,0.45)'); c.fillStyle = wg; c.fillRect(-50, -50, 100, 100);
    var R = rng(41); c.lineWidth = 0.8;
    for (var i = 0; i < 60; i++) { var x = -10 + R() * 44, y = -20 + R() * 56, a = 1.0 + R() * 0.5; c.strokeStyle = R() < 0.55 ? 'rgba(20,20,20,0.3)' : 'rgba(255,255,255,0.3)'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5); c.stroke(); }
    c.strokeStyle = 'rgba(30,30,30,0.35)'; c.lineWidth = 0.9;
    [[6, -10, 16, 4], [12, -14, 24, 0], [18, -6, 28, 12], [4, 4, 14, 18], [14, 10, 24, 24], [-6, -12, 2, -2]].forEach(function (q) { c.beginPath(); c.moveTo(q[0], q[1]); c.quadraticCurveTo((q[0] + q[2]) / 2 + 2, (q[1] + q[3]) / 2 - 2, q[2], q[3]); c.stroke(); });
  } });
  c.fillStyle = '#111'; c.beginPath(); c.ellipse(-42, -3, 4, 3.2, -0.3, 0, TAU); c.fill(); gloss(c, -43, -4.5, 1.6, 1, 0.8);
  if (open) { c.fillStyle = '#3a0c0c'; c.fill(polyP([[-40, 4], [-24, 6], [-17, 13], [-36, 10]])); c.fillStyle = '#f4ecd8'; c.fill(polyP([[-38, 4.5], [-36, 8], [-34, 5]])); }
  line(c, [[-40, 3.5], [-20, 6], [-16, 9]], 1.2, 'rgba(0,0,0,0.7)');
  var eye = P(function (p) { p.moveTo(-17, -10); p.quadraticCurveTo(-12, -14.5, -7, -11); p.quadraticCurveTo(-12, -8, -17, -10); p.closePath(); });
  c.fillStyle = o.eye || '#f0b030'; c.fill(eye); c.lineWidth = 1; c.strokeStyle = '#120a02'; c.stroke(eye);
  c.fillStyle = '#000'; c.beginPath(); c.arc(-11.5, -11, 1.4, 0, TAU); c.fill();
}
function bearPaw(c, o) {
  o = o || {};
  var fur = P(function (p) { p.moveTo(-30, 0); p.bezierCurveTo(-36, -30, -14, -40, 0, -40); p.bezierCurveTo(14, -40, 36, -30, 30, 0); p.bezierCurveTo(30, 26, 18, 40, 0, 40); p.bezierCurveTo(-18, 40, -30, 26, -30, 0); p.closePath(); });
  solid(c, fur, o.fur || M.furbrown, [-34, -40, 34, 40], { radial: 1, bv: 2, fx: function () {
    var R = rng(31); c.lineWidth = 0.9;
    for (var i = 0; i < 70; i++) { var x = (R() - 0.5) * 64, y = (R() - 0.5) * 80, a = R() * 0.6 + 1.2; c.strokeStyle = R() < 0.5 ? 'rgba(0,0,0,0.22)' : 'rgba(255,220,180,0.14)'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 4, y + Math.sin(a) * 4); c.stroke(); }
  } });
  var main = P(function (p) { p.moveTo(-18, 14); p.bezierCurveTo(-20, 0, -8, -4, 0, -4); p.bezierCurveTo(8, -4, 20, 0, 18, 14); p.bezierCurveTo(16, 26, 6, 30, 0, 26); p.bezierCurveTo(-6, 30, -16, 26, -18, 14); p.closePath(); });
  solid(c, main, M.pad, [-19, -4, 19, 30], { radial: 1, bv: 1.4 });
  gloss(c, -6, 4, 6, 3, 0.35);
  [[-21, -12, -0.5], [-8, -21, -0.15], [8, -21, 0.15], [21, -12, 0.5]].forEach(function (q) {
    T(c, q[0], q[1], q[2], 1, function () {
      var cl = P(function (p) { p.moveTo(-3.2, -6); p.quadraticCurveTo(-2, -16, 2.5, -21); p.quadraticCurveTo(1.8, -14, 3.2, -6); p.closePath(); });
      solid(c, cl, M.bone, [-3.2, -21, 3.2, -6], { bv: 0.6, edge: 0.9 });
      solid(c, ell(0, 0, 6, 7.2), M.pad, [-6, -7.2, 6, 7.2], { radial: 1, bv: 1 }); gloss(c, -2, -2.5, 2.4, 1.6, 0.35);
    });
  });
}
function boarHead(c, o) { // in profile, facing left, about -47..44 x, -42..38 y
  o = o || {}; var m = o.mat || M.furbrown;
  var h = P(function (p) {
    p.moveTo(-44, 1); p.quadraticCurveTo(-44, -5, -37, -7); p.lineTo(-20, -13); p.quadraticCurveTo(-10, -23, 0, -26);
    p.lineTo(4, -42); p.lineTo(13, -27);
    p.lineTo(17, -35); p.lineTo(20, -25); p.lineTo(25, -33); p.lineTo(28, -23); p.lineTo(33, -29); p.lineTo(35, -19); p.lineTo(40, -22); p.lineTo(40, -10);
    p.bezierCurveTo(45, 4, 42, 22, 34, 34); p.lineTo(27, 30); p.lineTo(24, 38); p.lineTo(16, 32); p.lineTo(10, 38);
    p.bezierCurveTo(-2, 35, -14, 30, -22, 23); p.lineTo(-38, 19); p.quadraticCurveTo(-46, 17, -46, 9); p.quadraticCurveTo(-47, 4, -44, 1);
    p.closePath();
  });
  solid(c, h, m, [-47, -42, 44, 38], { bv: 2, fx: function () {
    // the bristled ridge along the back, darker than the rest
    c.fillStyle = 'rgba(0,0,0,0.34)'; c.fill(polyP([[10, -30], [17, -36], [42, -24], [42, -6], [30, -14], [18, -20]]));
    c.fillStyle = 'rgba(0,0,0,0.28)'; c.fill(polyP([[4.5, -38], [10.5, -28], [3, -26]]));
    // a lighter cheek and jaw
    c.fillStyle = 'rgba(255,225,190,0.2)'; c.fill(P(function (p) { p.moveTo(-36, 16); p.lineTo(-18, 12); p.bezierCurveTo(-8, 20, 2, 26, 10, 34); p.bezierCurveTo(-4, 32, -16, 26, -36, 16); p.closePath(); }));
    var wg = c.createLinearGradient(-20, 0, 40, 10); wg.addColorStop(0, 'rgba(0,0,0,0)'); wg.addColorStop(1, 'rgba(10,5,2,0.45)'); c.fillStyle = wg; c.fillRect(-50, -50, 100, 100);
    var R = rng(53); c.lineWidth = 0.8;
    for (var i = 0; i < 64; i++) { var x = -26 + R() * 66, y = -24 + R() * 58, a = 0.9 + R() * 0.5; c.strokeStyle = R() < 0.55 ? 'rgba(0,0,0,0.3)' : 'rgba(255,225,185,0.22)'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5); c.stroke(); }
    c.strokeStyle = 'rgba(255,225,185,0.3)'; c.lineWidth = 0.9;
    [[18, -33], [26, -31], [34, -27]].forEach(function (q) { c.beginPath(); c.moveTo(q[0], q[1]); c.lineTo(q[0] + 2.5, q[1] + 8); c.stroke(); });
  } });
  // the snout disc and its nostrils
  solid(c, ell(-43.5, 9, 4.6, 8, 0.08), M.pad, [-48, 1, -39, 17], { radial: 1, bv: 0.8, edge: 0.9 });
  c.fillStyle = '#000'; c.beginPath(); c.ellipse(-44.5, 6, 1.1, 1.7, 0, 0, TAU); c.ellipse(-44, 12, 1.1, 1.7, 0, 0, TAU); c.fill();
  line(c, [[-40, 17], [-24, 20.5], [-19, 18.5]], 1.2, 'rgba(0,0,0,0.7)');
  // two white tusks
  var tm = mat('#ffffff', '#f6efdc', '#b09a70', '#2b2215');
  var t2 = P(function (p) { p.moveTo(-24.5, 19.5); p.quadraticCurveTo(-25, 10, -18, 4.5); p.quadraticCurveTo(-20.5, 12, -18.5, 20.5); p.closePath(); });
  var t1 = P(function (p) { p.moveTo(-34, 18.5); p.quadraticCurveTo(-37, 5, -27, -4); p.quadraticCurveTo(-29.5, 8, -26, 20); p.closePath(); });
  solid(c, t2, tm, [-25, 4.5, -18, 20.5], { bv: 0.6, edge: 0.9 });
  solid(c, t1, tm, [-37, -4, -26, 20], { bv: 0.8, edge: 1 });
  // a small eye
  c.fillStyle = o.eye || '#e09a2a'; c.beginPath(); c.ellipse(-9, -11, 3.3, 2.5, 0.2, 0, TAU); c.fill(); c.lineWidth = 0.9; c.strokeStyle = '#120a02'; c.stroke();
  c.fillStyle = '#000'; c.beginPath(); c.arc(-9.4, -11, 1.5, 0, TAU); c.fill(); gloss(c, -10.2, -11.8, 1, 0.8, 0.8);
}
function coinFace(c, x, y, r, m) {
  solid(c, circ(x, y, r), m || M.silver, [x - r, y - r, x + r, y + r], { radial: 1, bv: r * 0.08, fx: function () {
    c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = r * 0.07; c.beginPath(); c.arc(x, y, r * 0.72, 0, TAU); c.stroke();
    c.fillStyle = 'rgba(0,0,0,0.3)'; for (var i = 0; i < 12; i++) { var a = i * TAU / 12; c.beginPath(); c.arc(x + Math.cos(a) * r * 0.86, y + Math.sin(a) * r * 0.86, r * 0.05, 0, TAU); c.fill(); }
    var ship = P(function (p) { p.moveTo(x - r * 0.5, y + r * 0.02); p.quadraticCurveTo(x - r * 0.5, y + r * 0.34, x - r * 0.2, y + r * 0.34); p.lineTo(x + r * 0.2, y + r * 0.34); p.quadraticCurveTo(x + r * 0.5, y + r * 0.34, x + r * 0.5, y + r * 0.02); p.quadraticCurveTo(x + r * 0.3, y + r * 0.16, x, y + r * 0.16); p.quadraticCurveTo(x - r * 0.3, y + r * 0.16, x - r * 0.5, y + r * 0.02); p.closePath(); });
    c.fillStyle = 'rgba(0,0,0,0.38)'; c.fill(ship);
    c.strokeStyle = 'rgba(0,0,0,0.38)'; c.lineWidth = r * 0.07; c.beginPath(); c.moveTo(x, y + r * 0.16); c.lineTo(x, y - r * 0.46); c.stroke();
    c.fillStyle = 'rgba(0,0,0,0.3)'; c.fill(polyP([[x + r * 0.04, y - r * 0.42], [x + r * 0.38, y - r * 0.08], [x + r * 0.04, y - r * 0.02]]));
    c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = r * 0.04; c.beginPath(); c.moveTo(x - r * 0.46, y + r * 0.06); c.quadraticCurveTo(x - r * 0.46, y + r * 0.3, x - r * 0.2, y + r * 0.3); c.stroke();
  } });
}
function flame(c, cx, cy, s, o) {
  o = o || {};
  var outer = P(function (p) { p.moveTo(0, 30); p.bezierCurveTo(-22, 30, -26, 8, -16, -6); p.bezierCurveTo(-12, 2, -8, 2, -8, -4); p.bezierCurveTo(-10, -18, -2, -30, 4, -40); p.bezierCurveTo(4, -26, 14, -22, 14, -12); p.bezierCurveTo(18, -16, 18, -20, 17, -26); p.bezierCurveTo(28, -10, 26, 30, 0, 30); p.closePath(); });
  var inner = P(function (p) { p.moveTo(0, 28); p.bezierCurveTo(-12, 28, -14, 14, -6, 4); p.bezierCurveTo(-4, 10, 0, 10, 0, 4); p.bezierCurveTo(0, -4, 4, -10, 6, -14); p.bezierCurveTo(8, -4, 14, 4, 12, 14); p.bezierCurveTo(12, 22, 8, 28, 0, 28); p.closePath(); });
  T(c, cx, cy, 0, s, function () {
    var g = c.createLinearGradient(0, -40, 0, 30); g.addColorStop(0, o.c0 || '#ffdd55'); g.addColorStop(0.5, o.c1 || '#ff7a12'); g.addColorStop(1, o.c2 || '#b31d04');
    c.fillStyle = g; c.fill(outer); c.lineWidth = 1.2; c.strokeStyle = o.edge || '#3d0800'; c.lineJoin = 'round'; c.stroke(outer);
    var g2 = c.createLinearGradient(0, -14, 0, 28); g2.addColorStop(0, '#fffbd0'); g2.addColorStop(1, o.c0 || '#ffd23a'); c.fillStyle = g2; c.fill(inner);
  });
}
function drop(c, x, y, s, m, o) {
  o = o || {};
  T(c, x, y, o.rot || 0, s, function () {
    var d = P(function (p) { p.moveTo(0, -20); p.bezierCurveTo(4, -10, 13, -2, 13, 7); p.bezierCurveTo(13, 15, 7, 20, 0, 20); p.bezierCurveTo(-7, 20, -13, 15, -13, 7); p.bezierCurveTo(-13, -2, -4, -10, 0, -20); p.closePath(); });
    solid(c, d, m, [-13, -20, 13, 20], { radial: 1, bv: 1.6, spec: false });
    gloss(c, -5, 4, 3, 5, 0.9);
  });
}
function snowflake(c, cx, cy, r) {
  T(c, cx, cy, 0, 1, function () {
    for (var i = 0; i < 6; i++) {
      var a = i * PI / 3 - PI / 2, co = Math.cos(a), si = Math.sin(a);
      var arm = [[0, 0], [co * r, si * r]];
      var b1 = [[co * r * 0.55, si * r * 0.55], [co * r * 0.55 + Math.cos(a + 0.8) * r * 0.32, si * r * 0.55 + Math.sin(a + 0.8) * r * 0.32]];
      var b2 = [[co * r * 0.55, si * r * 0.55], [co * r * 0.55 + Math.cos(a - 0.8) * r * 0.32, si * r * 0.55 + Math.sin(a - 0.8) * r * 0.32]];
      [arm, b1, b2].forEach(function (s) { line(c, s, r * 0.22, '#0b2a40'); });
    }
    for (var j = 0; j < 6; j++) {
      var a2 = j * PI / 3 - PI / 2, c2 = Math.cos(a2), s2 = Math.sin(a2);
      [[[0, 0], [c2 * r, s2 * r]], [[c2 * r * 0.55, s2 * r * 0.55], [c2 * r * 0.55 + Math.cos(a2 + 0.8) * r * 0.32, s2 * r * 0.55 + Math.sin(a2 + 0.8) * r * 0.32]], [[c2 * r * 0.55, s2 * r * 0.55], [c2 * r * 0.55 + Math.cos(a2 - 0.8) * r * 0.32, s2 * r * 0.55 + Math.sin(a2 - 0.8) * r * 0.32]]].forEach(function (s) { line(c, s, r * 0.12, '#bfeaff'); line(c, s, r * 0.05, '#ffffff'); });
    }
    solid(c, polyP(starPts(0, 0, r * 0.26, r * 0.13, 6, -PI / 2)), M.ice, [-r * 0.26, -r * 0.26, r * 0.26, r * 0.26], { bv: 0.5, edge: 0.8 });
  });
}
function bolt(c, x, y, s, o) {
  o = o || {};
  T(c, x, y, o.rot || 0, s, function () {
    var b = polyP([[6, -40], [-14, 2], [-1, 2], [-8, 40], [16, -8], [3, -8], [12, -40]]);
    var g = c.createLinearGradient(-10, -40, 10, 40); g.addColorStop(0, '#ffffff'); g.addColorStop(0.4, o.c1 || '#fff07a'); g.addColorStop(1, o.c2 || '#f0a010');
    c.fillStyle = g; c.fill(b); c.lineWidth = 1.4; c.strokeStyle = o.edge || '#4a2600'; c.lineJoin = 'round'; c.stroke(b);
  });
}
function arrowGlyph(c, x, y, s, up, m) { // bold arrow, about s units tall
  var pts = [[0, -0.5], [0.5, 0.02], [0.22, 0.02], [0.22, 0.5], [-0.22, 0.5], [-0.22, 0.02], [-0.5, 0.02]];
  if (!up) pts = pts.map(function (q) { return [q[0], -q[1]]; });
  pts = movePts(pts, x, y, s);
  solid(c, polyP(pts), m, boxOf(pts), { bv: s * 0.05, edge: Math.max(1.2, s * 0.05) });
}
var BUFF_ARROW = mat('#fbffc8', '#b9d43a', '#3d6408', '#0c1802', { hiA: 0.6 });
var HARM_ARROW = mat('#ffc0b0', '#ef3a32', '#62070a', '#1a0204', { hiA: 0.5 });
function badge(c, harm, k) {
  var rimM = harm ? mat('#f6b2c8', '#9a2c58', '#36081e', '#12030a') : M.gold;
  var col0 = harm ? '#8e2c70' : '#5c9a3a', col1 = harm ? '#24051c' : '#112a0b';
  if (k && k.color) { var kc = parseCol(k.color) || [100, 100, 100]; col0 = css(mixc(kc, [255, 255, 255], 0.15)); col1 = css(mixc(kc, [0, 0, 0], 0.75)); }
  var g = c.createRadialGradient(42, 38, 2, 50, 50, 46); g.addColorStop(0, col0); g.addColorStop(1, col1);
  c.fillStyle = g; c.beginPath(); c.arc(50, 50, 44, 0, TAU); c.fill();
  c.save(); c.beginPath(); c.arc(50, 50, 44, 0, TAU); c.clip(); c.lineWidth = 6; c.strokeStyle = 'rgba(0,0,0,0.45)'; c.beginPath(); c.arc(52, 53, 44, 0, TAU); c.stroke(); c.restore();
  solid(c, ring(50, 50, 47, 42.5), rimM, [3, 3, 97, 97], { bv: 1 });
}
function statusIcon(harm, sym, arrow) {
  return function (c, k) {
    badge(c, harm, k);
    if (arrow) {
      T(c, 39, 44, 0, 0.74, function () { sym(c, k); });
      arrowGlyph(c, 72, 66, 50, arrow > 0, arrow > 0 ? BUFF_ARROW : HARM_ARROW);
    } else T(c, 50, 50, 0, 0.86, function () { sym(c, k); });
  };
}
function bust(c, o) { // head and shoulders, centered
  o = o || {};
  var sh = P(function (p) { p.moveTo(-36, 40); p.bezierCurveTo(-36, 16, -24, 8, -12, 6); p.lineTo(12, 6); p.bezierCurveTo(24, 8, 36, 16, 36, 40); p.closePath(); });
  solid(c, sh, o.cloak || mat('#c46a5a', '#7b2a22', '#2a0a07', '#120302'), [-36, 6, 36, 40], { bv: 2 });
  solid(c, ribbon(bez2([-20, 10], [0, 20], [20, 10], 12), 5), M.furbrown, [-20, 8, 20, 20], { bv: 0.8 });
  solid(c, circ(-15, 15, 3.6), M.bronze, [-19, 11, -11, 19], { radial: 1, bv: 0.6 });
}

/* ---------- the icon table ---------- */
var I = {};
var SHIELD_PAINTS = [['#a3281f', '#e6d6b2'], ['#2d4f7a', '#e6d6b2'], ['#2e5a2a', '#d9b04a'], ['#1d1d1d', '#c9a24a']];

/* currencies */
I.silver = function (c, k) {
  var sm = kmat(k, M.silver);
  // a twisted arm-ring fragment across the back
  var arm1 = arcPts(50, 86, 42, PI * 1.12, PI * 1.88, 30);
  cast(c, ribbon(arm1, 11), 1.5, 2.5, 0.3);
  solid(c, ribbon(arm1, 11), sm, boxOf(arm1), { bv: 1.8, fx: function () { for (var i = 1; i < 30; i += 2) { var q = arm1[i]; line(c, [[q[0] - 4, q[1] - 5], [q[0] + 4, q[1] + 5]], 1.4, 'rgba(0,0,0,0.32)'); line(c, [[q[0] - 2.6, q[1] - 5.6], [q[0] + 5, q[1] + 4]], 0.8, 'rgba(255,255,255,0.5)'); } } });
  // stack of flat coins
  for (var i = 0; i < 4; i++) {
    var y = 86 - i * 6.5, x = 34 + (i % 2 ? 1.5 : -1);
    solid(c, ell(x, y + 2.6, 22, 9), M.darkiron, [x - 22, y - 6, x + 22, y + 12], { bv: 0, edge: 1.2, spec: false });
    T(c, x, y, 0, 1, function () { c.scale(1, 0.4); coinFace(c, 0, 0, 22, sm); });
  }
  // an upright coin leaning on the stack
  solid(c, ell(70, 72, 19, 21), M.darkiron, [51, 51, 89, 93], { bv: 0, spec: false });
  coinFace(c, 68, 72, 20.5, sm);
};
I.horn = function (c, k) { T(c, 52, 55, 0, 1.06, function () { hornObj(c, { mat: kmat(k, M.horn) }); }); };

/* gear slots */
I.weapon_axe = function (c, k) { T(c, 42, 53, 0.5, 1.06, function () { c.scale(1.2, 1); axe(c, { mat: kmat(k, M.iron) }); }); };
I.weapon_sword = function (c, k) { T(c, 50, 50, PI / 4, 1.16, function () { c.scale(1.35, 1); sword(c, { mat: kmat(k, M.steel) }); }); };
I.weapon_spear = function (c, k) { T(c, 52, 50, PI / 4, 1.2, function () { spear(c, { mat: kmat(k, M.steel), sw: 7.5, len: 46 }); }); };
I.weapon_bow = function (c, k) { T(c, 56, 48, PI / 4, 1.1, function () { c.scale(1.3, 1); bow(c); }); T(c, 50, 50, PI / 4, 1.0, function () { c.scale(1.4, 1); arrowObj(c, { mat: kmat(k, M.steel) }); }); };
I.helm = function (c, k) { T(c, 50, 54, 0, 1.18, function () { helm(c, { mat: kmat(k, M.iron) }); }); };
I.armor = function (c, k) {
  var m = kmat(k, M.iron);
  var shirt = P(function (p) { p.moveTo(36, 12); p.quadraticCurveTo(50, 22, 64, 12); p.lineTo(78, 17); p.lineTo(94, 40); p.lineTo(82, 50); p.lineTo(75, 38); p.lineTo(77, 90); p.lineTo(23, 90); p.lineTo(25, 38); p.lineTo(18, 50); p.lineTo(6, 40); p.lineTo(22, 17); p.closePath(); });
  solid(c, shirt, m, [6, 12, 94, 92], { bv: 2, fx: function () {
    mail(c, 4, 10, 96, 94, 4.2);
    var g = c.createLinearGradient(20, 0, 80, 0); g.addColorStop(0, 'rgba(255,255,255,0.12)'); g.addColorStop(0.35, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,0.4)'); c.fillStyle = g; c.fillRect(0, 0, 100, 100);
    line(c, [[25, 38], [27, 60]], 1.2, 'rgba(0,0,0,0.35)'); line(c, [[75, 38], [73, 60]], 1.2, 'rgba(0,0,0,0.35)');
  } });
  solid(c, ribbon(bez2([35, 13], [50, 26], [65, 13], 14), 5), M.leather, [35, 12, 65, 24], { bv: 0.8 });
  solid(c, rrP(23, 60, 54, 9, 2), M.leather, [23, 60, 77, 69], { bv: 1 });
  solid(c, rrP(44, 58, 12, 13, 2), M.gold, [44, 58, 56, 71], { bv: 1 });
  c.fillStyle = '#2a1a08'; c.fill(rrP(47.5, 61.5, 5, 6, 1.5));
};
I.charm = function (c, k) {
  var cordL = bez2([18, 8], [24, 34], [47, 38], 16), cordR = bez2([82, 8], [76, 34], [53, 38], 16);
  [cordL, cordR].forEach(function (cd) { line(c, cd, 6, '#1c0f05'); line(c, cd, 3.6, '#8a5a30'); for (var i = 1; i < cd.length; i += 2) line(c, [[cd[i][0] - 1, cd[i][1] - 1], [cd[i][0] + 1, cd[i][1] + 1]], 0.9, 'rgba(255,220,170,0.5)'); });
  [[21, 22, '#d98a1c'], [79, 22, '#d98a1c'], [32, 32, '#2b6fb0'], [68, 32, '#2b6fb0']].forEach(function (b) { solid(c, circ(b[0], b[1], 5), tone(b[2], { spec: 1 }), [b[0] - 5, b[1] - 5, b[0] + 5, b[1] + 5], { radial: 1, bv: 0.7, edge: 1 }); });
  T(c, 50, 66, 0, 1.5, function () { mjolnir(c, kmat(k, M.silver)); });
};
I.shield = function (c, k) { shieldR(c, 50, 50, 45, { paint: k && k.color ? [k.color, '#e6d6b2'] : SHIELD_PAINTS[0] }); };

/* set emblems */
I.set_raider = function (c, k) {
  var m = kmat(k, M.iron);
  T(c, 36, 54, -0.6, 0.94, function () { c.scale(-1.15, 1); axe(c, { mat: m }); });
  T(c, 64, 54, 0.6, 0.94, function () { c.scale(1.15, 1); axe(c, { mat: m }); });
};
I.set_shieldwall = function (c, k) {
  var pa = k && k.color ? [[k.color, '#e6d6b2'], [k.color, '#1d1d1d'], [k.color, '#e6d6b2']] : [SHIELD_PAINTS[1], SHIELD_PAINTS[2], SHIELD_PAINTS[0]];
  shieldR(c, 27, 44, 23, { paint: pa[0], seed: 3 });
  shieldR(c, 73, 44, 23, { paint: pa[1], seed: 5 });
  cast(c, circ(50, 60, 28), 1.5, 3, 0.45);
  shieldR(c, 50, 60, 28, { paint: pa[2], seed: 9 });
};
I.set_bear = function (c, k) { T(c, 50, 52, 0, 1.12, function () { bearPaw(c, { fur: kmat(k, M.furbrown) }); }); };
I.set_raven = function (c, k) { T(c, 51, 49, 0, 0.98, function () { raven(c, { mat: k && k.color ? tone(k.color) : M.raven }); }); };
I.set_wolf = function (c, k) { T(c, 54, 52, 0, 1.0, function () { wolfHead(c, { mat: kmat(k, M.furgrey) }); }); };
I.set_boar = function (c, k) { T(c, 52, 52, 0, 1.0, function () { boarHead(c, { mat: kmat(k, M.furbrown) }); }); };
/* The mark of an advanced set: a thin gold ring behind the emblem with four studs, one for each gear slot. */
function advRing(c) {
  solid(c, ring(50, 50, 46, 40.5), M.gold, [4, 4, 96, 96], { bv: 0.9 });
  [[50, 6.8], [93.2, 50], [50, 93.2], [6.8, 50]].forEach(function (q) { rivet(c, q[0], q[1], 5.6, M.gold); });
}
I.set_longship = function (c, k, b) {
  advRing(c);
  var wood = kmat(k, M.wood), i;
  // a little water under the keel
  [[20, 80, 40], [44, 84, 30], [62, 79, 22]].forEach(function (q) { line(b, bez2([q[0], q[1]], [q[0] + q[2] / 2, q[1] - 3], [q[0] + q[2], q[1]], 8), 2, 'rgba(150,205,235,0.75)'); });
  // mast, yard and the striped sail
  solid(c, rrP(48.4, 18, 3.2, 44, 1.2), M.wood, [48.4, 18, 51.6, 62], { ga: PI / 2, bv: 0.6 });
  var sail = P(function (p) { p.moveTo(27, 23); p.lineTo(73, 23); p.quadraticCurveTo(76, 38, 71, 52); p.quadraticCurveTo(50, 56, 29, 52); p.quadraticCurveTo(24, 38, 27, 23); p.closePath(); });
  solid(c, sail, tone('#e6d6b2'), [24, 23, 76, 55], { bv: 1.2, fx: function () {
    c.fillStyle = '#a3281f'; for (i = 0; i < 4; i++) c.fillRect(24 + i * 14, 20, 7, 40);
    var g = c.createLinearGradient(24, 23, 76, 55); g.addColorStop(0, 'rgba(255,255,255,0.22)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,0.36)'); c.fillStyle = g; c.fillRect(20, 18, 60, 42);
    line(c, bez2([28, 37], [50, 41], [72, 37], 10), 0.8, 'rgba(60,30,10,0.35)');
  } });
  solid(c, rrP(24, 21, 52, 3.4, 1.7), M.wood, [24, 21, 76, 24.4], { bv: 0.6 });
  // the hull, with a curled prow on the right and a smaller curl at the stern
  var prow = bez2([79, 64], [92, 58], [90.5, 43], 10).concat(arcPts(85.5, 42.5, 5, 0, -PI * 1.35, 9));
  var stern = bez2([21, 64], [8, 58], [10.5, 46], 10).concat(arcPts(14.5, 45.5, 4, PI, PI * 2.3, 9));
  solid(c, ribbon(stern, function (t) { return 5 - 2.6 * t; }), wood, boxOf(stern), { bv: 0.8 });
  solid(c, ribbon(prow, function (t) { return 5.6 - 3 * t; }), wood, boxOf(prow), { bv: 0.8 });
  var hull = P(function (p) { p.moveTo(13, 57); p.quadraticCurveTo(50, 67, 87, 57); p.bezierCurveTo(80, 76, 66, 80, 50, 80); p.bezierCurveTo(34, 80, 20, 76, 13, 57); p.closePath(); });
  cast(c, hull, 0, 1.5, 0.3);
  solid(c, hull, wood, [13, 57, 87, 80], { ga: 0, bv: 1.4, fx: function () {
    line(c, bez2([17, 64], [50, 74], [83, 64], 12), 0.9, 'rgba(20,10,3,0.55)');
    line(c, bez2([23, 71], [50, 79], [77, 71], 12), 0.9, 'rgba(20,10,3,0.5)');
  } });
  // round shields along the rail
  for (i = 0; i < 5; i++) { var sx = 28 + i * 11, tt = (sx - 14) / 72; shieldR(c, sx, 56.5 + 20 * tt * (1 - tt), 5.4, { paint: SHIELD_PAINTS[i % 4], seed: 3 + i }); }
};
I.set_anvil = function (c, k, b) {
  advRing(c);
  var m = kmat(k, M.darkiron);
  glow(b, 48, 26, 26, '#ffb020', 0.5);
  // the wooden block, bound in iron
  solid(c, rrP(30, 66, 40, 19, 2.5), M.wood, [30, 66, 70, 85], { ga: PI / 2, bv: 1.4 });
  solid(c, rrP(29, 73, 42, 5, 1.2), M.iron, [29, 73, 71, 78], { bv: 0.8 });
  rivet(c, 33.5, 75.5, 1.5, M.darkiron); rivet(c, 66.5, 75.5, 1.5, M.darkiron);
  // the anvil: horn to the left, heel to the right, a narrow waist over a wide foot
  var body = P(function (p) {
    p.moveTo(12, 44); p.lineTo(34, 38); p.lineTo(82, 38); p.lineTo(82, 47); p.lineTo(67, 49);
    p.quadraticCurveTo(60, 51, 60, 57); p.quadraticCurveTo(60, 62, 71, 63); p.lineTo(71, 69); p.lineTo(29, 69); p.lineTo(29, 63);
    p.quadraticCurveTo(40, 62, 40, 57); p.quadraticCurveTo(40, 51, 33, 49); p.quadraticCurveTo(21, 49, 12, 44); p.closePath();
  });
  cast(c, body, 0.8, 1.6, 0.3);
  solid(c, body, m, [12, 38, 82, 69], { bv: 1.8, fx: function () {
    var g = c.createLinearGradient(12, 0, 82, 0); g.addColorStop(0, 'rgba(255,255,255,0.16)'); g.addColorStop(0.45, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,0.38)'); c.fillStyle = g; c.fillRect(10, 36, 74, 36);
    line(c, [[30, 63.5], [70, 63.5]], 0.9, 'rgba(0,0,0,0.45)');
  } });
  solid(c, rrP(33, 36, 50, 4.6, 1.4), M.iron, [33, 36, 83, 40.6], { bv: 0.8 });
  c.fillStyle = '#0a0b0d'; c.fill(rrP(74, 37, 3.4, 2.4, 0.6));
  // sparks struck from the face
  spark(c, 47, 22, 12); spark(c, 66, 18, 6.5); spark(c, 31, 27, 5);
};
I.set_wellspring = function (c, k, b) {
  advRing(c);
  var water = k && k.color ? tone(k.color) : mat('#f4fcff', '#5cb6ec', '#1c62a4', '#0a2c52'), i;
  glow(b, 50, 44, 34, '#9fdcff', 0.4);
  function stones(front) {
    for (i = 0; i < 11; i++) {
      var a = i * TAU / 11 + 0.28, sn = Math.sin(a); if ((sn >= 0) !== front) continue;
      var x = 50 + Math.cos(a) * 30, y = 68 + sn * 10.5, r = 6.3 + (sn + 1) * 0.8 + (i % 3) * 0.5;
      solid(c, ell(x, y, r, r * 0.86, (i % 2 ? 0.3 : -0.2)), M.stone, [x - r, y - r, x + r, y + r], { radial: 1, bv: 1, edge: 1.1 });
    }
  }
  stones(false);
  // the pool, and the water welling up out of it
  solid(c, ell(50, 68, 27, 9), water, [23, 59, 77, 77], { radial: 1, bv: 0.8, spec: false });
  [-1, 1].forEach(function (sd) {
    var fall = bez2([50 + sd * 3, 36], [50 + sd * 22, 34], [50 + sd * 21, 62], 14);
    solid(c, ribbon(fall, function (t) { return 4 + 5 * Math.sin(PI * Math.min(1, t * 1.2)); }), water, boxOf(fall), { bv: 0.8, spec: false });
  });
  var dome = P(function (p) { p.moveTo(36, 68); p.bezierCurveTo(39, 54, 40, 34, 50, 30); p.bezierCurveTo(60, 34, 61, 54, 64, 68); p.quadraticCurveTo(50, 73, 36, 68); p.closePath(); });
  solid(c, dome, water, [36, 30, 64, 72], { bv: 1.6, spec: false, fx: function () {
    line(c, bez2([45, 62], [44, 46], [48, 35], 8), 1.6, 'rgba(255,255,255,0.6)');
    line(c, bez2([54, 64], [56, 50], [53, 40], 8), 1.1, 'rgba(255,255,255,0.4)');
  } });
  gloss(c, 50, 35, 10, 6, 0.95);
  stones(true);
  // a little white spray on top
  var sm = mat('#ffffff', '#eefaff', '#a6d8f2', '#0b3046');
  [[50, 22, 3.6], [40.5, 27, 2.6], [59.5, 27, 2.6], [44.5, 16.5, 2.1], [56, 15.5, 2.1], [50, 11.5, 1.7]].forEach(function (q) { solid(c, circ(q[0], q[1], q[2]), sm, [q[0] - q[2], q[1] - q[2], q[0] + q[2], q[1] + q[2]], { radial: 1, bv: 0, edge: 0.8, spec: false }); });
};

/* stats */
I.atk = function (c, k) { T(c, 50, 50, PI / 4, 1.16, function () { c.scale(1.35, 1); sword(c, { mat: kmat(k, M.steel), hilt: M.iron }); }); };
I.def = function (c, k) { shieldR(c, 50, 50, 45, { paint: k && k.color ? [k.color, '#e6d6b2'] : SHIELD_PAINTS[1], seed: 11 }); };
I.hp = function (c, k) { T(c, 50, 52, 0, 1.22, function () { heart(c, { mat: kmat(k, M.red) }); }); };
I.spd = function (c, k, b) {
  T(b, 0, 0, 0, 1, function () { [[30, 6, 14], [42, 2, 8], [54, 10, 20]].forEach(function (q) { streak(b, q[1], q[0], q[1] + 30, q[0], 4.5, '#e8f4ff', 0.9); }); });
  T(c, 56, 56, 0, 1.04, function () { boot(c, { mat: kmat(k, M.leather) }); });
};
I.crit = function (c, k, b) { glow(b, 50, 50, 46, k && k.color ? k.color : '#ffb020', 0.55); spark(c, 50, 50, 46); };

/* status effects */
function symSword(c, k) { T(c, 0, 0, PI / 4, 1.05, function () { c.scale(1.5, 1); sword(c, {}); }); }
function symShield(c) { shieldR(c, 0, 0, 42, { paint: SHIELD_PAINTS[1], seed: 4 }); }
function symBoot(c) { T(c, -4, 6, 0, 1.1, function () { boot(c); }); }
I.atk_up = statusIcon(false, symSword, 1);
I.atk_down = statusIcon(true, symSword, -1);
I.def_up = statusIcon(false, symShield, 1);
I.def_down = statusIcon(true, symShield, -1);
I.spd_up = statusIcon(false, symBoot, 1);
I.spd_down = statusIcon(true, symBoot, -1);
I.bleed = statusIcon(true, function (c) { var m = mat('#ffb0a6', '#e0201c', '#560404', '#1a0000'); drop(c, -12, -6, 1.75, m); drop(c, 20, -16, 0.95, m); drop(c, 22, 20, 0.85, m); });
I.poison = statusIcon(true, function (c) { var m = mat('#f0ffb0', '#6fd12a', '#1d5206', '#071a01'); drop(c, -4, 2, 2.0, m); [[24, -22, 6], [30, -6, 4], [20, -36, 4]].forEach(function (q) { solid(c, circ(q[0], q[1], q[2]), m, [q[0] - q[2], q[1] - q[2], q[0] + q[2], q[1] + q[2]], { radial: 1, bv: 0.6, edge: 0.9 }); }); });
I.burn = statusIcon(true, function (c) { flame(c, 0, 4, 1.2); });
I.freeze = statusIcon(true, function (c) { snowflake(c, 0, 0, 44); });
I.stun = statusIcon(true, function (c) {
  c.save(); c.lineWidth = 6; c.strokeStyle = '#2a1600'; c.beginPath(); c.ellipse(0, 4, 40, 15, -0.15, 0, TAU); c.stroke(); c.lineWidth = 3; c.strokeStyle = '#ffd34a'; c.stroke(); c.restore();
  [[-26, 0, 15], [24, 10, 13], [2, -20, 17]].forEach(function (q) { var pts = starPts(q[0], q[1], q[2], q[2] * 0.45, 5); solid(c, polyP(pts), M.gold, boxOf(pts), { bv: 1, edge: 1.4 }); });
});
I.shield_buff = statusIcon(false, function (c) { glow(c, 0, 0, 52, '#c8ffff', 0.6); shieldR(c, 0, 0, 40, { paint: ['#2d4f7a', '#e6d6b2'], seed: 6, rim: M.gold, boss: M.gold }); });
I.taunt = statusIcon(true, function (c) { T(c, 0, 4, 0, 1.15, function () { helm(c, { eyes: '#ff3a1a', noMail: true }); }); });
I.regen = statusIcon(false, function (c) {
  T(c, -6, 6, 0, 1.0, function () { heart(c); });
  var pl = [[-0.33, -1], [0.33, -1], [0.33, -0.33], [1, -0.33], [1, 0.33], [0.33, 0.33], [0.33, 1], [-0.33, 1], [-0.33, 0.33], [-1, 0.33], [-1, -0.33], [-0.33, -0.33]];
  var pp = movePts(pl, 28, -26, 15); solid(c, polyP(pp), BUFF_ARROW, boxOf(pp), { bv: 1, edge: 1.6 });
});
I.mark = statusIcon(true, function (c) {
  var m = mat('#ffffff', '#f2dccc', '#8c6a5a', '#1a0a06');
  solid(c, ring(0, 0, 36, 28), m, [-36, -36, 36, 36], { bv: 1.2 });
  solid(c, ring(0, 0, 18, 12), m, [-18, -18, 18, 18], { bv: 0.8 });
  [[0, -46, 0, -24], [0, 24, 0, 46], [-46, 0, -24, 0], [24, 0, 46, 0]].forEach(function (q) { var p = q[0] === q[2] ? rrP(q[0] - 4, q[1], 8, q[3] - q[1], 2) : rrP(q[0], q[1] - 4, q[2] - q[0], 8, 2); solid(c, p, m, [q[0] - 4, q[1] - 4, q[2] + 4, q[3] + 4], { bv: 0.8 }); });
  solid(c, circ(0, 0, 7), M.red, [-7, -7, 7, 7], { radial: 1, bv: 0.8 });
});

/* skill pictures (fill a circle) */
I.strike = function (c, k, b, f) {
  swoosh(b, 50, 50, 40, -PI * 0.95, -PI * 0.15, 13, k && k.color ? k.color : '#cfe8ff', 0.9);
  T(c, 50, 52, PI / 4, 1.02, function () { sword(c); });
};
I.cleave = function (c, k, b) {
  swoosh(b, 46, 58, 40, PI * 0.85, PI * 1.9, 16, k && k.color ? k.color : '#ffd9a0', 0.85);
  T(c, 44, 54, 0.75, 1.02, function () { axe(c); });
};
I.pierce = function (c, k, b, f) {
  T(c, 46, 56, PI / 4, 1.18, function () { spear(c, { len: 36, sw: 7 }); });
  var tip = [82, 18];
  for (var i = 0; i < 7; i++) { var a = -PI / 4 + (i - 3) * 0.32; streak(f, tip[0] + Math.cos(a) * 5, tip[1] + Math.sin(a) * 5, tip[0] + Math.cos(a) * 16, tip[1] + Math.sin(a) * 16, 2.4, '#fff3c0', 0.95); }
  [[18, 64, 40, 42], [28, 78, 48, 58], [10, 50, 28, 32]].forEach(function (q) { streak(b, q[0], q[1], q[2], q[3], 3, k && k.color ? k.color : '#cfe8ff', 0.8); });
};
I.throw_axe = function (c, k, b) {
  swoosh(b, 50, 50, 42, PI * 0.6, PI * 1.55, 9, k && k.color ? k.color : '#e8f2ff', 0.7);
  swoosh(b, 50, 50, 32, PI * 1.6, PI * 2.45, 7, k && k.color ? k.color : '#e8f2ff', 0.55);
  T(c, 52, 52, -0.9, 0.86, function () { axe(c, { len: 30, noGrip: true }); });
};
I.arrow = function (c, k, b) {
  [[12, 70, 36, 46], [22, 82, 44, 58], [6, 56, 26, 36]].forEach(function (q) { streak(b, q[0], q[1], q[2], q[3], 3.5, k && k.color ? k.color : '#e8f2ff', 0.85); });
  T(c, 52, 48, PI / 4, 1.12, function () { c.scale(1.5, 1); arrowObj(c, { fletch: '#b33a2a' }); });
};
I.volley = function (c, k, b) {
  [[30, 46], [54, 40], [74, 56]].forEach(function (q, i) {
    streak(b, q[0] - 22, q[1] - 30, q[0] - 6, q[1] - 8, 3, k && k.color ? k.color : '#e8f2ff', 0.7);
    T(c, q[0], q[1], PI * 0.82, 0.72, function () { c.scale(1.3, 1); arrowObj(c, { fletch: i === 1 ? '#e9e3d6' : '#b33a2a' }); });
  });
};
I.roar = function (c, k, b) {
  var col = k && k.color ? k.color : '#ffe2a0';
  for (var i = 0; i < 3; i++) { b.save(); b.lineWidth = 4.5 - i; b.strokeStyle = css(parseCol(col), 0.9 - i * 0.22); b.lineCap = 'round'; b.beginPath(); b.arc(28, 52, 18 + i * 10, PI * 0.75, PI * 1.25); b.stroke(); b.restore(); }
  T(c, 58, 52, 0.12, 0.92, function () { wolfHead(c, { open: 8 }); });
};
I.heal = function (c, k, b) {
  var col = k && k.color ? k.color : '#9cff7a';
  glow(b, 50, 54, 46, col, 0.7);
  var flask = P(function (p) { p.moveTo(43, 14); p.lineTo(57, 14); p.lineTo(57, 34); p.bezierCurveTo(74, 40, 80, 56, 76, 70); p.bezierCurveTo(72, 86, 60, 92, 50, 92); p.bezierCurveTo(40, 92, 28, 86, 24, 70); p.bezierCurveTo(20, 56, 26, 40, 43, 34); p.closePath(); });
  var liquid = P(function (p) { p.moveTo(23, 60); p.bezierCurveTo(36, 54, 64, 66, 77, 58); p.bezierCurveTo(78, 80, 64, 92, 50, 92); p.bezierCurveTo(36, 92, 22, 82, 23, 60); p.closePath(); });
  c.save(); c.clip(flask); solid(c, liquid, tone(col), [22, 54, 78, 92], { radial: 1, bv: 0, edge: 0, spec: false }); gloss(c, 50, 70, 16, 10, 0.5); c.restore();
  c.fillStyle = 'rgba(200,240,255,0.18)'; c.fill(flask);
  c.save(); c.clip(flask); c.lineWidth = 4; c.strokeStyle = 'rgba(255,255,255,0.55)'; c.beginPath(); c.arc(50, 64, 22, PI * 1.05, PI * 1.45); c.stroke(); c.restore();
  c.lineWidth = 1.6; c.strokeStyle = '#123018'; c.stroke(flask);
  solid(c, rrP(41, 8, 18, 10, 3), M.wood, [41, 8, 59, 18], { bv: 1 });
  solid(c, rrP(40, 16, 20, 4, 1.5), M.leather, [40, 16, 60, 20], { bv: 0.5 });
  [[30, 30, 5], [74, 26, 4], [80, 44, 3]].forEach(function (q) { var pts = starPts(q[0], q[1], q[2] * 1.6, q[2] * 0.35, 4); c.fillStyle = '#fffbe0'; c.fill(polyP(pts)); });
};
I.cleanse = function (c, k, b) {
  var col = k && k.color ? k.color : '#7fd4ff';
  glow(b, 50, 50, 46, col, 0.45);
  [[50, 76, 34, 9], [50, 76, 22, 6]].forEach(function (q, i) { b.lineWidth = 3 - i; b.strokeStyle = css(parseCol(col), 0.85); b.beginPath(); b.ellipse(q[0], q[1], q[2], q[3], 0, 0, TAU); b.stroke(); });
  drop(c, 50, 44, 1.75, tone(col, {}));
  [[24, 30, 6], [78, 28, 5], [76, 60, 4], [22, 58, 3.5]].forEach(function (q) { var pts = starPts(q[0], q[1], q[2] * 1.6, q[2] * 0.35, 4); solid(c, polyP(pts), mat('#ffffff', '#e8faff', '#9ad8f0', '#0b3046'), boxOf(pts), { bv: 0, edge: 0.8 }); });
};
I.song = function (c, k, b) {
  var col = k && k.color ? k.color : '#ffe9a8';
  for (var i = 0; i < 2; i++) { b.lineWidth = 3.5 - i; b.strokeStyle = css(parseCol(col), 0.85 - i * 0.25); b.lineCap = 'round'; b.beginPath(); b.arc(50, 50, 40 + i * 6, -PI * 0.3, PI * 0.05); b.stroke(); b.beginPath(); b.arc(50, 50, 40 + i * 6, PI * 0.95, PI * 1.3); b.stroke(); }
  var lyre = P(function (p) { p.moveTo(28, 12); p.bezierCurveTo(22, 40, 26, 78, 50, 90); p.bezierCurveTo(74, 78, 78, 40, 72, 12); p.lineTo(62, 12); p.bezierCurveTo(64, 40, 60, 60, 50, 64); p.bezierCurveTo(40, 60, 36, 40, 38, 12); p.closePath(); });
  var sound = P(function (p) { p.moveTo(36, 52); p.bezierCurveTo(44, 62, 56, 62, 64, 52); p.bezierCurveTo(66, 70, 60, 82, 50, 86); p.bezierCurveTo(40, 82, 34, 70, 36, 52); p.closePath(); });
  solid(c, lyre, M.wood, [22, 12, 78, 90], { ga: PI / 2, bv: 2 });
  solid(c, sound, M.wood, [34, 52, 66, 86], { ga: 0.3, bv: 1.4, fx: function () { c.fillStyle = 'rgba(0,0,0,0.45)'; c.beginPath(); c.arc(50, 72, 4, 0, TAU); c.fill(); } });
  solid(c, rrP(24, 10, 52, 8, 3), M.wood, [24, 10, 76, 18], { ga: 0, bv: 1 });
  for (var s = 0; s < 5; s++) { var x = 42 + s * 4; line(c, [[x, 16], [x, 80]], 1.1, 'rgba(0,0,0,0.6)'); line(c, [[x - 0.4, 16], [x - 0.4, 80]], 0.6, '#f8ecd0'); }
  solid(c, rrP(38, 78, 24, 4, 1.5), M.bone, [38, 78, 62, 82], { bv: 0.4, edge: 0.8 });
  [30, 38, 46, 54, 62, 70].forEach(function (x) { rivet(c, x, 14, 1.4, M.bronze); });
};
I.curse = function (c, k, b) {
  var col = k && k.color ? k.color : '#b45cff';
  glow(b, 50, 50, 48, col, 0.6);
  var R = rng(77);
  for (var i = 0; i < 5; i++) { var x = 22 + i * 14; b.lineWidth = 4; b.strokeStyle = css(parseCol(col), 0.55); b.lineCap = 'round'; b.beginPath(); b.moveTo(x, 92); b.bezierCurveTo(x - 10, 74, x + 12, 66, x - 2 + R() * 6, 48); b.stroke(); }
  T(c, 50, 50, 0, 1.12, function () { skull(c, { mat: mat('#f6eaff', '#c7b0d8', '#5a3d6e', '#1c0d26'), eyeGlow: col }); });
};
I.rune = function (c, k, b) {
  var col = k && k.color ? k.color : '#6ff3ff';
  var st = P(function (p) { p.moveTo(24, 94); p.lineTo(18, 30); p.bezierCurveTo(18, 4, 82, 2, 84, 28); p.lineTo(78, 94); p.closePath(); });
  glow(b, 50, 50, 50, col, 0.4);
  solid(c, st, M.stone, [18, 4, 84, 94], { bv: 2.2, fx: function () {
    var R = rng(5); for (var i = 0; i < 40; i++) { c.fillStyle = R() < 0.5 ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.14)'; c.beginPath(); c.arc(22 + R() * 56, 10 + R() * 82, 0.6 + R() * 1.6, 0, TAU); c.fill(); }
    c.fillStyle = 'rgba(60,90,40,0.35)'; c.beginPath(); c.ellipse(36, 86, 14, 6, 0.2, 0, TAU); c.fill();
  } });
  var rs = [[[50, 20], [50, 84]], [[50, 30], [68, 42]], [[50, 46], [68, 58]], [[50, 30], [32, 42]]];
  rs.forEach(function (s) { line(c, s, 8.5, 'rgba(10,20,25,0.85)'); });
  rs.forEach(function (s) { line(b, s, 12, css(parseCol(col), 0.5)); line(c, s, 4.4, col); line(c, s, 1.8, '#ffffff'); });
};
I.hammer = function (c, k, b, f) {
  var col = k && k.color ? k.color : '#bfe6ff';
  glow(b, 64, 34, 34, col, 0.6);
  T(c, 50, 50, PI / 4, 1, function () {
    solid(c, rrP(-3.6, -12, 7.2, 58, 3), M.wood, [-3.6, -12, 3.6, 46], { ga: PI / 2 });
    solid(c, rrP(-4.6, 26, 9.2, 18, 2.5), M.leather, [-4.6, 26, 4.6, 44], { fx: function () { wraps(c, -4.6, 4.6, 26, 44, 4); } });
    var hd = P(function (p) { p.moveTo(-26, -40); p.lineTo(26, -40); p.lineTo(22, -14); p.lineTo(-22, -14); p.closePath(); });
    solid(c, hd, M.iron, [-26, -40, 26, -14], { bv: 2, fx: function () { c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(-26, -27, 52, 14); line(c, [[-24, -27], [24, -27]], 1, 'rgba(0,0,0,0.4)'); } });
    solid(c, rrP(-7, -14, 14, 6, 2), M.bronze, [-7, -14, 7, -8], { bv: 0.6 });
  });
  bolt(f, 22, 26, 0.42, { rot: -0.3 }); bolt(f, 80, 70, 0.32, { rot: 0.4 });
};
I.guard = function (c, k, b) {
  var col = k && k.color ? k.color : '#bfe8ff';
  b.lineWidth = 6; b.strokeStyle = css(parseCol(col), 0.75); b.lineCap = 'round'; b.beginPath(); b.arc(50, 50, 46, PI * 0.8, PI * 2.2); b.stroke();
  glow(b, 50, 50, 50, col, 0.35);
  shieldR(c, 50, 52, 40, { paint: ['#2d4f7a', '#e6d6b2'], seed: 21 });
};
I.rally = function (c, k, b) {
  var col = k && k.color ? k.color : '#ffe08a';
  for (var i = 0; i < 9; i++) { var a = -PI * 0.95 + i * PI * 0.11; streak(b, 50 + Math.cos(a) * 18, 40 + Math.sin(a) * 18, 50 + Math.cos(a) * 48, 40 + Math.sin(a) * 48, 3, col, 0.7); }
  flagObj(c, k && k.color ? k.color : '#a3281f');
};
function flagObj(c, col) {
  solid(c, rrP(26, 10, 6, 86, 3), M.wood, [26, 10, 32, 96], { ga: PI / 2, bv: 1 });
  var cloth = P(function (p) { p.moveTo(32, 16); p.bezierCurveTo(50, 12, 66, 22, 86, 18); p.bezierCurveTo(78, 34, 74, 44, 82, 58); p.bezierCurveTo(64, 60, 50, 54, 32, 60); p.closePath(); });
  solid(c, cloth, tone(col), [32, 12, 86, 60], { bv: 1.6, fx: function () {
    var g = c.createLinearGradient(32, 0, 86, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.35, 'rgba(255,255,255,0.18)'); g.addColorStop(0.6, 'rgba(0,0,0,0.25)'); g.addColorStop(0.85, 'rgba(255,255,255,0.12)'); g.addColorStop(1, 'rgba(0,0,0,0.2)');
    c.fillStyle = g; c.fillRect(30, 10, 60, 52);
    c.strokeStyle = 'rgba(240,210,120,0.85)'; c.lineWidth = 2; c.beginPath(); c.moveTo(34, 20); c.bezierCurveTo(50, 16, 64, 25, 80, 22); c.stroke(); c.beginPath(); c.moveTo(34, 55); c.bezierCurveTo(50, 50, 64, 56, 78, 55); c.stroke();
    T(c, 56, 37, 0, 0.32, function () { raven(c, { noBranch: true, mat: mat('#3a3a3a', '#141414', '#000', '#000', { hiA: 0.15 }) }); });
  } });
  T(c, 29, 8, 0, 0.32, function () { spearHead(c, M.iron); });
}
I.frenzy = function (c, k, b, f) {
  var col = k && k.color ? k.color : '#ff3a2a';
  glow(b, 50, 50, 50, col, 0.6);
  var burst = starPts(50, 50, 48, 30, 12, -PI / 2);
  solid(c, polyP(burst), mat('#ff9a7a', '#a8160c', '#3a0202', '#160000', { hiA: 0.3 }), [2, 2, 98, 98], { radial: 1, bv: 1.6 });
  [0, 1, 2].forEach(function (i) {
    var x0 = 22 + i * 17, y0 = 14 + i * 3, x1 = 48 + i * 17, y1 = 88 - i * 3;
    var pts = bez2([x0, y0], [(x0 + x1) / 2 + 12, (y0 + y1) / 2 - 4], [x1, y1], 20);
    var sl = ribbon(pts, function (t) { return 10 * Math.pow(Math.sin(PI * t), 0.9); });
    c.save(); c.translate(1.2, 1.6); c.fillStyle = 'rgba(0,0,0,0.6)'; c.fill(sl); c.restore();
    var g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, '#ffe0b0'); g.addColorStop(1, '#ff8a3a');
    c.fillStyle = g; c.fill(sl); c.lineWidth = 0.9; c.strokeStyle = '#4a0800'; c.stroke(sl);
  });
};
I.execute = function (c, k, b, f) {
  var col = k && k.color ? k.color : '#ff2a1a';
  glow(b, 50, 50, 50, col, 0.5);
  // the falling crescent of the blow
  var pts = arcPts(26, 20, 62, PI * 0.1, PI * 0.42, 30);
  var sl = ribbon(pts, function (t) { return 14 * Math.pow(Math.sin(PI * t), 0.7); });
  var g = c.createLinearGradient(86, 30, 30, 86); g.addColorStop(0, 'rgba(255,90,60,0.1)'); g.addColorStop(0.5, '#ff3a22'); g.addColorStop(1, '#ffd0a0');
  c.fillStyle = g; c.fill(sl); c.lineWidth = 1; c.strokeStyle = 'rgba(60,0,0,0.8)'; c.stroke(sl);
  T(c, 34, 44, 1.2, 1.04, function () { c.scale(1.2, 1); axe(c, { len: 42, mat: mat('#ffffff', '#a5aeb7', '#2c3238', '#0e1114', { spec: 1 }) }); });
  T(c, 64, 84, 0, 0.42, function () { skull(c); });
};
I.bash = function (c, k, b, f) {
  var col = k && k.color ? k.color : '#fff3b0';
  for (var i = 0; i < 9; i++) { var a = -PI * 0.25 + (i - 4) * 0.28; streak(f, 74 + Math.cos(a) * 14, 30 + Math.sin(a) * 14, 74 + Math.cos(a) * 28, 30 + Math.sin(a) * 28, 3, col, 0.95); }
  [[24, 74, 8, 90], [36, 82, 20, 96], [16, 62, 2, 76]].forEach(function (q) { streak(b, q[2], q[3], q[0], q[1], 3.5, '#e8f2ff', 0.7); });
  T(c, 46, 54, 0, 1, function () { c.transform(1, -0.12, 0.08, 0.9, 0, 0); shieldR(c, 0, 0, 38, { paint: SHIELD_PAINTS[0], seed: 23 }); });
  spark(f, 76, 28, 13);
};
I.trap = function (c, k) {
  var jm = kmat(k, M.iron), cx = 50, cy = 66, RX = 42, RY = 18;
  function tooth(a, back) {
    var x = cx + Math.cos(a) * (RX - 4), y = cy + Math.sin(a) * (RY - 2);
    var t = polyP([[x - 4.2, y + 1], [x + 4.2, y + 1], [x + Math.cos(a) * -1.5, y - 17]]);
    solid(c, t, back ? M.darkiron : jm, [x - 4.2, y - 17, x + 4.2, y + 1], { bv: 0.7, edge: 1 });
  }
  var i, n = 14;
  // chain to a stake
  for (i = 0; i < 4; i++) solid(c, ell(88 - i * 2, 74 + i * 6, 3.4, 4.6, 0.3), M.iron, [82, 68, 94, 100], { bv: 0.5, spec: false, edge: 1 });
  for (i = 0; i < n; i++) { var a = PI + (i + 0.5) * PI / n; tooth(a, true); }
  var rp = P(function (p) { p.ellipse(cx, cy, RX, RY, 0, 0, TAU); p.moveTo(cx + RX - 7, cy); p.ellipse(cx, cy, RX - 7, RY - 4, 0, TAU, 0, true); });
  solid(c, rp, jm, [cx - RX, cy - RY, cx + RX, cy + RY], { bv: 1.4 });
  solid(c, ell(cx, cy + 1, 16, 7), M.bronze, [cx - 16, cy - 6, cx + 16, cy + 8], { radial: 1, bv: 1 });
  for (i = 0; i < n; i++) { var a2 = (i + 0.5) * PI / n; tooth(a2, false); }
  [[cx - RX, cy], [cx + RX, cy]].forEach(function (q) { solid(c, ell(q[0], q[1], 6, 9), M.iron, [q[0] - 6, q[1] - 9, q[0] + 6, q[1] + 9], { radial: 1, bv: 1 }); });
};
I.storm = function (c, k, b, f) {
  var col = k && k.color ? k.color : '#9fd8ff';
  glow(b, 50, 66, 40, col, 0.55);
  [[30, 72, 26, 92], [70, 72, 66, 90], [44, 76, 40, 94]].forEach(function (q) { streak(b, q[0], q[1], q[2], q[3], 2.5, '#bfe6ff', 0.8); });
  var cloud = P(function (p) { p.moveTo(18, 60); p.bezierCurveTo(4, 60, 4, 40, 18, 40); p.bezierCurveTo(18, 24, 38, 18, 46, 30); p.bezierCurveTo(52, 14, 78, 14, 80, 34); p.bezierCurveTo(96, 34, 98, 60, 82, 60); p.closePath(); });
  solid(c, cloud, mat('#d7dde6', '#6c7686', '#232831', '#0b0d11'), [6, 16, 96, 60], { radial: 1, bv: 2.4, fx: function () { gloss(c, 40, 30, 16, 8, 0.35); } });
  bolt(c, 52, 70, 0.62);
};

/* interface */
function faceted(c, pts, cx, cy, m, k2) { // light per facet (stars)
  var n = pts.length, L = [-0.6, -0.8];
  var hi = parseCol(m.hi), lo = parseCol(m.lo), mid = parseCol(m.mid);
  for (var i = 0; i < n; i++) {
    var a = pts[i], b2 = pts[(i + 1) % n];
    var mx = (a[0] + b2[0]) / 2 - cx, my = (a[1] + b2[1]) / 2 - cy, l = Math.sqrt(mx * mx + my * my) || 1;
    var ex = b2[0] - a[0], ey = b2[1] - a[1], el = Math.sqrt(ex * ex + ey * ey) || 1, nx = ey / el, ny = -ex / el;
    var d = (nx * L[0] + ny * L[1]) * 0.6 + (mx / l * L[0] + my / l * L[1]) * 0.4;
    var col = d > 0 ? mixc(mid, hi, Math.min(1, d * 1.25)) : mixc(mid, lo, Math.min(1, -d * 1.1));
    c.fillStyle = css(col); c.beginPath(); c.moveTo(cx, cy); c.lineTo(a[0], a[1]); c.lineTo(b2[0], b2[1]); c.closePath(); c.fill();
    c.strokeStyle = css(col); c.lineWidth = 0.6; c.stroke();
  }
}
I.star = function (c, k) {
  var m = kmat(k, M.gold), pts = starPts(50, 53, 47, 20, 5);
  faceted(c, pts, 50, 53, m);
  c.lineJoin = 'round'; c.lineWidth = 1.6; c.strokeStyle = m.edge; c.stroke(polyP(pts));
  gloss(c, 42, 40, 8, 5, 0.6);
};
I.star_empty = function (c, k) {
  var m = k && k.color ? tone(k.color) : mat('#6c7480', '#3a414b', '#171b20', '#07090b'), pts = starPts(50, 53, 47, 20, 5);
  faceted(c, pts, 50, 53, m);
  c.lineJoin = 'round'; c.lineWidth = 1.6; c.strokeStyle = m.edge; c.stroke(polyP(pts));
  c.lineWidth = 1; c.strokeStyle = 'rgba(255,255,255,0.18)'; c.stroke(polyP(starPts(50, 53, 41, 17.5, 5)));
};
I.lock = function (c, k) {
  var sh = ribbon(arcPts(50, 44, 19, PI, TAU, 24).concat([[69, 50]]).reverse().concat([]), 9);
  var shPts = [[31, 52]].concat(arcPts(50, 40, 19, PI, TAU, 24)).concat([[69, 52]]);
  solid(c, ribbon(shPts, 9), M.steel, [26, 16, 74, 52], { bv: 1.4 });
  var body = rrP(18, 44, 64, 48, 8);
  cast(c, body, 0, 2, 0.3);
  solid(c, body, kmat(k, M.bronze), [18, 44, 82, 92], { bv: 2.4, fx: function () { line(c, [[20, 54], [80, 54]], 1, 'rgba(0,0,0,0.3)'); line(c, [[20, 82], [80, 82]], 1, 'rgba(0,0,0,0.3)'); } });
  [[25, 49], [75, 49], [25, 87], [75, 87]].forEach(function (q) { rivet(c, q[0], q[1], 1.8, M.iron); });
  var kh = P(function (p) { p.arc(50, 63, 6, 0, TAU); p.moveTo(46, 66); p.lineTo(54, 66); p.lineTo(56, 80); p.lineTo(44, 80); p.closePath(); });
  c.fillStyle = '#120a03'; c.fill(kh); c.lineWidth = 1; c.strokeStyle = 'rgba(255,230,190,0.4)'; c.save(); c.translate(0.8, 0.8); c.stroke(kh); c.restore();
};
I.cog = function (c, k) {
  var m = kmat(k, M.iron), n = 9, pts = [];
  for (var i = 0; i < n; i++) { var a = i * TAU / n; [[-0.2, 34], [-0.14, 46], [0.14, 46], [0.2, 34]].forEach(function (q) { pts.push([50 + Math.cos(a + q[0]) * q[1], 50 + Math.sin(a + q[0]) * q[1]]); }); var a2 = a + TAU / n / 2; pts.push([50 + Math.cos(a2) * 35, 50 + Math.sin(a2) * 35]); }
  var g = P(function (p) { poly(p, pts); p.moveTo(64, 50); p.arc(50, 50, 14, 0, TAU, true); });
  solid(c, g, m, [4, 4, 96, 96], { bv: 2.2 });
  solid(c, ring(50, 50, 24, 14), M.darkiron, [26, 26, 74, 74], { bv: 1.2, spec: false });
};
function speaker(c, m) {
  var sp = polyP([[12, 38], [28, 38], [50, 18], [50, 82], [28, 62], [12, 62]]);
  solid(c, sp, m, [12, 18, 50, 82], { bv: 2, fx: function () { line(c, [[28, 38], [28, 62]], 1.2, 'rgba(0,0,0,0.4)'); } });
}
I.sound_on = function (c, k) {
  var m = kmat(k, M.pewter);
  speaker(c, m);
  [[14, 0.28], [26, 0.3]].forEach(function (q) { var pts = arcPts(52, 50, q[0] + 6, -PI * q[1], PI * q[1], 16); solid(c, ribbon(pts, 6.5), m, boxOf(pts), { bv: 1 }); });
};
I.sound_off = function (c, k) {
  var m = kmat(k, M.pewter);
  speaker(c, m);
  var x = rotPts([[-3.5, -16], [3.5, -16], [3.5, -3.5], [16, -3.5], [16, 3.5], [3.5, 3.5], [3.5, 16], [-3.5, 16], [-3.5, 3.5], [-16, 3.5], [-16, -3.5], [-3.5, -3.5]], PI / 4);
  x = movePts(x, 74, 50, 1);
  solid(c, polyP(x), M.red, boxOf(x), { bv: 1.2, edge: 1.4 });
};
function glyph(c, pts, m, o) { var b = boxOf(pts); cast(c, polyP(pts), 0.8, 1.6, 0.25); solid(c, polyP(pts), m, b, o || { bv: 2.2, edge: 1.6 }); }
I.back = function (c, k) { glyph(c, [[8, 50], [44, 16], [44, 36], [90, 36], [90, 64], [44, 64], [44, 84]], kmat(k, M.pewter)); };
I.close = function (c, k) {
  var x = rotPts([[-9, -42], [9, -42], [9, -9], [42, -9], [42, 9], [9, 9], [9, 42], [-9, 42], [-9, 9], [-42, 9], [-42, -9], [-9, -9]], PI / 4);
  glyph(c, movePts(x, 50, 50, 1), kmat(k, M.pewter));
};
I.auto = function (c, k) {
  var m = kmat(k, M.gold);
  [0, PI].forEach(function (o) {
    var pts = arcPts(50, 50, 31, o + PI * 0.12, o + PI * 0.82, 20);
    solid(c, ribbon(pts, 11), m, boxOf(pts), { bv: 1.4 });
    var e = pts[pts.length - 1], a = o + PI * 0.82 + PI / 2;
    var hd = [[0, -13], [0, 13], [14, 0]].map(function (q) { var co = Math.cos(a), si = Math.sin(a); return [e[0] + q[0] * co - q[1] * si * 0 + q[1] * Math.cos(a - PI / 2) * 0, 0]; });
    var tx = Math.cos(a), ty = Math.sin(a), nx = -ty, ny = tx;
    var tri = [[e[0] + nx * 13 - tx * 2, e[1] + ny * 13 - ty * 2], [e[0] - nx * 13 - tx * 2, e[1] - ny * 13 - ty * 2], [e[0] + tx * 16, e[1] + ty * 16]];
    solid(c, polyP(tri), m, boxOf(tri), { bv: 1.2 });
  });
};
I.speed = function (c, k) { var m = kmat(k, M.pewter); glyph(c, [[8, 18], [50, 50], [8, 82]], m); glyph(c, [[48, 18], [92, 50], [48, 82]], m); };
I.check = function (c, k) { glyph(c, [[6, 52], [20, 38], [38, 56], [80, 12], [94, 26], [38, 84]], kmat(k, M.green, { spec: 1 })); };
I.plus = function (c, k) { glyph(c, [[39, 10], [61, 10], [61, 39], [90, 39], [90, 61], [61, 61], [61, 90], [39, 90], [39, 61], [10, 61], [10, 39], [39, 39]], kmat(k, M.pewter)); };
I.minus = function (c, k) { glyph(c, [[10, 39], [90, 39], [90, 61], [10, 61]], kmat(k, M.pewter)); };
I.info = function (c, k) {
  var m = kmat(k, M.blue, { spec: 1 });
  solid(c, circ(50, 50, 44), m, [6, 6, 94, 94], { radial: 1, bv: 2.4 });
  solid(c, ring(50, 50, 46, 41), M.silver, [4, 4, 96, 96], { bv: 1 });
  solid(c, circ(50, 28, 7.5), M.bone, [42, 20, 58, 36], { radial: 1, bv: 1 });
  solid(c, polyP([[40, 42], [57, 42], [57, 72], [62, 72], [62, 80], [38, 80], [38, 72], [43, 72], [43, 50], [40, 50]]), M.bone, [38, 42, 62, 80], { bv: 1.2 });
};
I.skull = function (c, k) { T(c, 50, 52, 0, 1.3, function () { skull(c, { mat: kmat(k, M.bone) }); }); };
I.crown = function (c, k) {
  var m = kmat(k, M.gold);
  var cr = polyP([[12, 80], [8, 30], [28, 50], [38, 22], [50, 44], [62, 22], [72, 50], [92, 30], [88, 80]]);
  solid(c, cr, m, [8, 22, 92, 80], { bv: 2.2 });
  solid(c, rrP(10, 68, 80, 16, 3), m, [10, 68, 90, 84], { bv: 1.6 });
  [[8, 28], [38, 20], [62, 20], [92, 28]].forEach(function (q) { solid(c, circ(q[0], q[1], 5.5), m, [q[0] - 5.5, q[1] - 5.5, q[0] + 5.5, q[1] + 5.5], { radial: 1, bv: 0.8 }); });
  [[30, 76, '#c4161c'], [50, 76, '#1f63c8'], [70, 76, '#c4161c']].forEach(function (q) { solid(c, ell(q[0], q[1], 5.5, 4.5), tone(q[2]), [q[0] - 6, q[1] - 5, q[0] + 6, q[1] + 5], { radial: 1, bv: 0.6, edge: 1 }); gloss(c, q[0] - 2, q[1] - 1.6, 2, 1.4, 0.9); });
  solid(c, ell(50, 52, 5, 6), tone('#2a9a4a'), [45, 46, 55, 58], { radial: 1, bv: 0.6 });
};
I.chest = function (c, k) {
  var w = kmat(k, M.wood, {});
  if (!w.grain) w = mat(w.hi, w.mid, w.lo, w.edge, { grain: 1 });
  var lid = P(function (p) { p.moveTo(10, 44); p.lineTo(10, 34); p.bezierCurveTo(10, 14, 90, 14, 90, 34); p.lineTo(90, 44); p.closePath(); });
  var body = rrP(10, 44, 80, 44, 3);
  cast(c, body, 1, 3, 0.35);
  solid(c, body, w, [10, 44, 90, 88], { bv: 2 });
  solid(c, lid, w, [10, 18, 90, 44], { radial: 1, bv: 2 });
  [16, 78].forEach(function (x) { solid(c, rrP(x, 44, 6, 44, 1), M.darkiron, [x, 44, x + 6, 88], { bv: 0.8 }); c.save(); c.clip(lid); solid(c, rrP(x, 14, 6, 32, 1), M.darkiron, [x, 14, x + 6, 46], { bv: 0.8 }); c.restore(); });
  solid(c, rrP(9, 42, 82, 5, 1.5), M.darkiron, [9, 42, 91, 47], { bv: 0.6 });
  solid(c, rrP(41, 38, 18, 22, 3), M.gold, [41, 38, 59, 60], { bv: 1.2 });
  c.fillStyle = '#1a0f03'; c.fill(P(function (p) { p.arc(50, 47, 2.6, 0, TAU); p.moveTo(48.5, 48); p.lineTo(51.5, 48); p.lineTo(52.5, 55); p.lineTo(47.5, 55); p.closePath(); }));
  [[19, 50], [19, 82], [81, 50], [81, 82]].forEach(function (q) { rivet(c, q[0], q[1], 1.4, M.iron); });
};
function parchSheet(c, x, y, w, h, o) {
  o = o || {};
  var sh = P(function (p) { p.moveTo(x, y); p.lineTo(x + w, y); p.lineTo(x + w, y + h - 6); p.quadraticCurveTo(x + w * 0.75, y + h + 2, x + w * 0.5, y + h - 2); p.quadraticCurveTo(x + w * 0.25, y + h - 6, x, y + h); p.closePath(); });
  cast(c, sh, 1, 2, 0.3);
  solid(c, sh, M.parch, [x, y, x + w, y + h], { bv: 1.2, fx: function () {
    if (o.lines !== false) for (var yy = y + 10; yy < y + h - 8; yy += 7) line(c, [[x + 7, yy], [x + w - 7 - ((yy * 13) % 9), yy]], 1.6, 'rgba(70,45,20,0.45)');
    var g = c.createRadialGradient(x + w / 2, y + h / 2, 2, x + w / 2, y + h / 2, Math.max(w, h) * 0.7); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(110,70,20,0.35)'); c.fillStyle = g; c.fillRect(x, y, w, h);
  } });
}
I.scroll = function (c, k) {
  parchSheet(c, 22, 22, 56, 58);
  [[16, 14], [16, 78]].forEach(function (q) {
    solid(c, rrP(q[0], q[1], 68, 12, 6), M.parch, [q[0], q[1], q[0] + 68, q[1] + 12], { bv: 1.4, fx: function () { line(c, [[q[0] + 4, q[1] + 8], [q[0] + 64, q[1] + 8]], 0.8, 'rgba(90,60,20,0.4)'); } });
    solid(c, rrP(q[0] - 6, q[1] + 2, 8, 8, 2.5), M.wood, [q[0] - 6, q[1] + 2, q[0] + 2, q[1] + 10], { bv: 0.6 });
    solid(c, rrP(q[0] + 66, q[1] + 2, 8, 8, 2.5), M.wood, [q[0] + 66, q[1] + 2, q[0] + 74, q[1] + 10], { bv: 0.6 });
  });
  solid(c, circ(62, 70, 7), kmat(k, M.red), [55, 63, 69, 77], { radial: 1, bv: 1 });
};
I.flag = function (c, k) { flagObj(c, k && k.color ? k.color : '#a3281f'); };
I.swap = function (c, k) {
  var m = kmat(k, M.pewter);
  glyph(c, [[8, 30], [84, 30], [84, 18], [96, 34], [84, 50], [84, 38], [8, 38]].map(function (q) { return [q[0], q[1] - 6]; }), m);
  glyph(c, [[92, 70], [16, 70], [16, 82], [4, 66], [16, 50], [16, 62], [92, 62]].map(function (q) { return [q[0], q[1] + 6]; }), m);
};
I.trash = function (c, k) {
  var m = kmat(k, M.iron);
  var body = polyP([[22, 30], [78, 30], [72, 92], [28, 92]]);
  solid(c, body, m, [22, 30, 78, 92], { bv: 2, fx: function () { [36, 50, 64].forEach(function (x) { line(c, [[x, 36], [x - (x - 50) * 0.12, 86]], 4, 'rgba(0,0,0,0.3)'); line(c, [[x - 2, 36], [x - 2 - (x - 50) * 0.12, 86]], 1.2, 'rgba(255,255,255,0.35)'); }); } });
  solid(c, rrP(14, 20, 72, 10, 3), m, [14, 20, 86, 30], { bv: 1.2 });
  var hd = [[40, 20], [40, 10], [60, 10], [60, 20], [55, 20], [55, 14], [45, 14], [45, 20]];
  solid(c, polyP(hd), M.darkiron, [40, 10, 60, 20], { bv: 0.8 });
};
I.upgrade = function (c, k) {
  var m = kmat(k, mat('#f2ffc8', '#7ccf2c', '#215c06', '#0a1c02', { spec: 1 }));
  glyph(c, [[50, 6], [92, 50], [66, 50], [66, 94], [34, 94], [34, 50], [8, 50]], m);
};
I.home = function (c, k) {
  var wallP = rrP(20, 50, 60, 40, 2);
  solid(c, wallP, M.wood, [20, 50, 80, 90], { ga: PI / 2, bv: 1.6, fx: function () { for (var x = 27; x < 80; x += 7.5) line(c, [[x, 50], [x, 90]], 1, 'rgba(30,14,4,0.6)'); } });
  var door = P(function (p) { p.moveTo(42, 90); p.lineTo(42, 70); p.quadraticCurveTo(50, 60, 58, 70); p.lineTo(58, 90); p.closePath(); });
  c.fillStyle = '#140a04'; c.fill(door);
  solid(c, P(function (p) { p.moveTo(40, 90); p.lineTo(40, 70); p.quadraticCurveTo(50, 57, 60, 70); p.lineTo(60, 90); p.lineTo(57, 90); p.lineTo(57, 71); p.quadraticCurveTo(50, 62, 43, 71); p.lineTo(43, 90); p.closePath(); }), M.darkiron, [40, 58, 60, 90], { bv: 0.6, spec: false });
  var roof = polyP([[6, 58], [50, 16], [94, 58], [86, 62], [50, 28], [14, 62]]);
  var roofFill = polyP([[6, 58], [50, 16], [94, 58]]);
  solid(c, roofFill, kmat(k, mat('#d8b878', '#8a6a34', '#3a2a10', '#160e04')), [6, 16, 94, 58], { bv: 2, fx: function () { for (var y = 26; y < 60; y += 6) line(c, [[0, y], [100, y]], 1.2, 'rgba(40,24,6,0.45)'); var R = rng(3); for (var i = 0; i < 60; i++) { var x = 10 + R() * 80, y2 = 20 + R() * 38; line(c, [[x, y2], [x + 1, y2 + 5]], 0.7, 'rgba(255,230,160,0.3)'); } } });
  [[-1], [1]].forEach(function (s) { var sg = s[0]; var pts = [[50, 16], [50 + sg * 12, 4]]; solid(c, ribbon(pts, 5), M.wood, [38, 2, 62, 18], { bv: 0.6 }); });
  solid(c, ribbon([[4, 60], [50, 15], [96, 60]], 4.5), M.wood, [4, 14, 96, 62], { bv: 0.8 });
};
I.heroes = function (c, k) {
  T(c, 26, 52, 0, 0.66, function () { helm(c, { mat: M.iron }); });
  T(c, 74, 52, 0, 0.66, function () { helm(c, { mat: M.iron }); });
  T(c, 50, 56, 0, 0.86, function () { helm(c, { mat: kmat(k, M.iron) }); });
};
I.profile = function (c, k) {
  var m = kmat(k, M.bronze);
  solid(c, circ(50, 50, 44), m, [6, 6, 94, 94], { radial: 1, bv: 2.4 });
  c.save(); c.beginPath(); c.arc(50, 50, 37, 0, TAU); c.clip();
  var g = c.createRadialGradient(44, 40, 2, 50, 50, 40); g.addColorStop(0, '#7d8fa3'); g.addColorStop(1, '#1d2631'); c.fillStyle = g; c.fillRect(0, 0, 100, 100);
  T(c, 50, 60, 0, 0.95, function () { bust(c); solid(c, ell(0, -14, 13, 15), mat('#e8c8a8', '#b08060', '#4a2a18', '#1a0c06'), [-13, -29, 13, 1], { radial: 1, bv: 1.4 }); T(c, 0, -20, 0, 0.48, function () { helm(c, { noMail: true }); }); });
  c.restore();
  c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,0.6)'; c.beginPath(); c.arc(50, 50, 37, 0, TAU); c.stroke();
};
I.campaign = function (c, k) {
  var x0 = 8, y0 = 18, w = 84, h = 66;
  var panels = 4, pw = w / panels;
  for (var i = 0; i < panels; i++) {
    var dy = i % 2 ? 4 : 0;
    var pp = polyP([[x0 + i * pw, y0 + (i % 2 ? 4 : 0)], [x0 + (i + 1) * pw, y0 + (i % 2 ? 0 : 4)], [x0 + (i + 1) * pw, y0 + h + (i % 2 ? 0 : 4)], [x0 + i * pw, y0 + h + (i % 2 ? 4 : 0)]]);
    solid(c, pp, M.parch, [x0 + i * pw, y0, x0 + (i + 1) * pw, y0 + h + 4], { bv: 0.8, edge: 1, fx: function () { c.fillStyle = i % 2 ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.12)'; c.fillRect(0, 0, 100, 100); } });
  }
  c.save(); c.setLineDash([3.5, 3.5]); line(c, [[16, 76], [30, 60], [46, 66], [60, 46], [74, 38]], 2.6, '#8a1c14'); c.restore();
  [[30, 34], [42, 30]].forEach(function (q) { c.fillStyle = 'rgba(70,50,30,0.6)'; c.beginPath(); c.moveTo(q[0] - 8, q[1] + 8); c.lineTo(q[0], q[1] - 6); c.lineTo(q[0] + 8, q[1] + 8); c.closePath(); c.fill(); });
  line(c, [[70, 26], [82, 38]], 4, '#3a0806'); line(c, [[82, 26], [70, 38]], 4, '#3a0806');
  line(c, [[70, 26], [82, 38]], 2.4, kmat(k, M.red).mid); line(c, [[82, 26], [70, 38]], 2.4, kmat(k, M.red).mid);
};
I.recruit = function (c, k, b) {
  for (var i = 0; i < 12; i++) { var a = i * TAU / 12; streak(b, 50 + Math.cos(a) * 14, 50 + Math.sin(a) * 14, 50 + Math.cos(a) * 48, 50 + Math.sin(a) * 48, 4, k && k.color ? k.color : '#ffd860', 0.75); }
  glow(b, 50, 50, 40, k && k.color ? k.color : '#ffcf40', 0.6);
  T(c, 52, 55, 0, 0.98, function () { hornObj(c); });
};
/* ---------- summoning materials (all stand-ins) ---------- */
function shard(c, pts, m) {
  var bx = boxOf(pts), cx = (bx[0] + bx[2]) / 2, cy = (bx[1] + bx[3]) / 2;
  faceted(c, pts, cx, cy, m);
  c.lineJoin = 'round'; c.lineWidth = 1.4; c.strokeStyle = m.edge; c.stroke(polyP(pts));
}
I.mat_base = function (c, k, b) {
  var m = kmat(k, M.ice);
  glow(b, 50, 56, 46, '#8fd6ff', 0.32);
  shard(c, [[18, 90], [12, 58], [25, 36], [38, 54], [40, 90]], m);
  shard(c, [[62, 92], [58, 62], [73, 44], [88, 64], [85, 92]], m);
  shard(c, [[34, 94], [29, 44], [50, 8], [69, 42], [65, 94]], m);
  gloss(c, 44, 30, 5, 10, 0.5);
};
I.mat_rarity = function (c, k, b) {
  var m = kmat(k, M.violet), pts = [[30, 16], [70, 16], [93, 42], [50, 94], [7, 42]];
  glow(b, 50, 50, 49, k && k.color ? k.color : '#c58bff', 0.5);
  faceted(c, pts, 50, 40, m);
  line(c, [[7, 42], [93, 42]], 1.1, 'rgba(255,255,255,0.4)'); line(c, [[30, 16], [38, 42], [50, 94]], 0.9, 'rgba(255,255,255,0.28)'); line(c, [[70, 16], [62, 42], [50, 94]], 0.9, 'rgba(0,0,0,0.28)');
  c.lineJoin = 'round'; c.lineWidth = 1.6; c.strokeStyle = m.edge; c.stroke(polyP(pts));
  gloss(c, 40, 28, 9, 5, 0.6);
};
I.mat_age = function (c, k, b) {
  var fm = kmat(k, M.bronze);
  glow(b, 50, 50, 46, '#ffd58a', 0.3);
  solid(c, polyP([[27, 20], [73, 20], [54, 50], [46, 50]]), M.ice, [27, 20, 73, 50], { bv: 1, edge: 1.2 });
  solid(c, polyP([[46, 50], [54, 50], [73, 80], [27, 80]]), M.ice, [27, 50, 73, 80], { bv: 1, edge: 1.2 });
  solid(c, polyP([[37, 27], [63, 27], [52, 45], [48, 45]]), M.gold, [37, 27, 63, 45], { bv: 0, edge: 0.6, spec: false });
  solid(c, polyP([[32, 78], [68, 78], [57, 63], [50, 57], [43, 63]]), M.gold, [32, 57, 68, 78], { bv: 0, edge: 0.6, spec: false });
  line(c, [[50, 46], [50, 60]], 1.6, '#f3c95a');
  solid(c, rrP(17, 9, 66, 12, 4), fm, [17, 9, 83, 21], { bv: 1.6 });
  solid(c, rrP(17, 79, 66, 12, 4), fm, [17, 79, 83, 91], { bv: 1.6 });
};
I.sigil = function (c, k, b) {
  var m = kmat(k, M.gold), col = k && k.color ? k.color : '#ffd860', ink = 'rgba(64,32,4,0.88)';
  for (var i = 0; i < 12; i++) { var a = i * TAU / 12 + 0.26; streak(b, 50 + Math.cos(a) * 20, 50 + Math.sin(a) * 20, 50 + Math.cos(a) * 49, 50 + Math.sin(a) * 49, 4, col, 0.7); }
  glow(b, 50, 50, 44, col, 0.55);
  solid(c, circ(50, 50, 35), m, [15, 15, 85, 85], { radial: 1, bv: 2.4 });
  solid(c, ring(50, 50, 35, 28), m, [15, 15, 85, 85], { bv: 1.1, edge: 0.8 });
  line(c, [[50, 29], [50, 71]], 4.2, ink); line(c, [[38, 35], [62, 65]], 3.4, ink); line(c, [[62, 35], [38, 65]], 3.4, ink);
  line(c, [[48.6, 30], [48.6, 70]], 0.9, 'rgba(255,250,210,0.5)');
  gloss(c, 39, 35, 9, 6, 0.5);
};
I.remnant = function (c, k, b) {
  var m = k && k.color ? tone(k.color, { spec: 1 }) : mat('#eef6f8', '#93a8b3', '#3a4850', '#10161a', { spec: 1 });
  glow(b, 50, 58, 42, '#9fd8e8', 0.25);
  shard(c, [[12, 72], [21, 48], [39, 54], [36, 80]], m);
  shard(c, [[43, 46], [56, 16], [71, 34], [62, 58]], m);
  shard(c, [[55, 88], [60, 65], [85, 62], [89, 84]], m);
  shard(c, [[31, 95], [38, 84], [50, 89], [43, 97]], m);
};
I.summon = function (c, k, b) {
  var col = k && k.color ? k.color : '#8fe6ff';
  for (var i = 0; i < 10; i++) { var a = i * TAU / 10 - PI / 2; streak(b, 50 + Math.cos(a) * 16, 52 + Math.sin(a) * 16, 50 + Math.cos(a) * 50, 52 + Math.sin(a) * 50, 4, col, 0.7); }
  glow(b, 50, 52, 42, col, 0.6);
  solid(c, ring(50, 52, 41, 31), M.stone, [9, 11, 91, 93], { bv: 2 });
  for (var j = 0; j < 8; j++) { var a2 = j * TAU / 8 + 0.39, x = 50 + Math.cos(a2) * 36, y = 52 + Math.sin(a2) * 36; solid(c, circ(x, y, 2.6), M.gold, [x - 3, y - 3, x + 3, y + 3], { radial: 1, bv: 0.5, edge: 0.6 }); }
  var st = starPts(50, 52, 25, 8, 4), sm = tone('#dff8ff', { spec: 1 });
  faceted(c, st, 50, 52, sm);
  c.lineJoin = 'round'; c.lineWidth = 1.2; c.strokeStyle = sm.edge; c.stroke(polyP(st));
};
I.copy = function (c) { parchSheet(c, 14, 10, 50, 62); parchSheet(c, 36, 28, 50, 62); };
I.paste = function (c) {
  solid(c, rrP(16, 14, 68, 82, 5), M.wood, [16, 14, 84, 96], { ga: PI / 2, bv: 2 });
  parchSheet(c, 24, 26, 52, 62);
  solid(c, rrP(34, 8, 32, 14, 4), M.iron, [34, 8, 66, 22], { bv: 1.2 });
  rivet(c, 50, 15, 2.2, M.bronze);
};
I.play = function (c, k) { glyph(c, [[22, 10], [88, 50], [22, 90]], kmat(k, M.pewter)); };
I.pause = function (c, k) { var m = kmat(k, M.pewter); var a = rrP(18, 12, 23, 76, 4), b2 = rrP(59, 12, 23, 76, 4); cast(c, a, 0.8, 1.6, 0.25); cast(c, b2, 0.8, 1.6, 0.25); solid(c, a, m, [18, 12, 41, 88], { bv: 2.2, edge: 1.6 }); solid(c, b2, m, [59, 12, 82, 88], { bv: 2.2, edge: 1.6 }); };
I.sword_crossed = function (c, k) {
  var m = kmat(k, M.steel);
  T(c, 50, 50, -PI / 4, 1.1, function () { c.scale(1.3, 1); sword(c, { mat: m }); });
  T(c, 50, 50, PI / 4, 1.1, function () { c.scale(1.3, 1); sword(c, { mat: m }); });
};

/* ---------- rendering, cache, API ---------- */
var NAMES = Object.keys(I);
var cache = {}, cacheN = 0, urlCache = {}, warned = {};
function fallback(c) { solid(c, circ(50, 50, 38), M.darkiron, [12, 12, 88, 88], { radial: 1, bv: 2 }); solid(c, ring(50, 50, 40, 32), M.iron, [10, 10, 90, 90], { bv: 1 }); }
function render(name, size, rt, opts) {
  var px = Math.max(1, Math.round(size * rt));
  var sc = px / 100;
  var art = mk(px, px), back = mk(px, px), front = mk(px, px);
  var a = art.getContext('2d'), b = back.getContext('2d'), f = front.getContext('2d');
  [a, b, f].forEach(function (x) { x.scale(sc, sc); x.lineCap = 'round'; x.lineJoin = 'round'; });
  var fn = I[name];
  try { (fn || fallback)(a, opts || {}, b, f); }
  catch (e) { if (!warned['err:' + name]) { warned['err:' + name] = 1; try { console.warn('WOA.Icons: failed to draw "' + name + '"', e); } catch (e2) {} } a.setTransform(sc, 0, 0, sc, 0, 0); a.clearRect(0, 0, 100, 100); fallback(a); }
  var ow = Math.max(0.75, Math.min(2.2, px * 0.016));
  var sil = mk(px, px), s = sil.getContext('2d');
  s.drawImage(art, 0, 0); s.globalCompositeOperation = 'source-in'; s.fillStyle = '#07080a'; s.fillRect(0, 0, px, px);
  var out = mk(px, px), o = out.getContext('2d');
  o.drawImage(back, 0, 0);
  o.globalAlpha = 0.35; o.drawImage(sil, ow * 0.6, ow * 1.6); o.globalAlpha = 1;
  var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]];
  for (var i = 0; i < dirs.length; i++) o.drawImage(sil, dirs[i][0] * ow, dirs[i][1] * ow);
  o.drawImage(art, 0, 0);
  o.drawImage(front, 0, 0);
  var dim = opts && +opts.dim;
  if (dim > 0) {
    dim = Math.min(1, dim);
    try {
      var im = o.getImageData(0, 0, px, px), d = im.data;
      for (var j = 0; j < d.length; j += 4) {
        var l = (d[j] * 0.3 + d[j + 1] * 0.59 + d[j + 2] * 0.11) * 0.62 + 18;
        d[j] = d[j] + (l - d[j]) * dim; d[j + 1] = d[j + 1] + (l - d[j + 1]) * dim; d[j + 2] = d[j + 2] + (l * 1.04 - d[j + 2]) * dim;
        d[j + 3] = d[j + 3] * (1 - 0.25 * dim);
      }
      o.putImageData(im, 0, 0);
    } catch (e3) { o.globalCompositeOperation = 'source-atop'; o.fillStyle = 'rgba(40,44,50,' + (0.6 * dim) + ')'; o.fillRect(0, 0, px, px); }
  }
  return out;
}
function key(name, size, rt, opts) { return name + '|' + size + '|' + rt + '|' + ((opts && opts.color) || '') + '|' + ((opts && +opts.dim) || 0); }
function get(name, size, opts) {
  var rt = ratio();
  if (typeof name !== 'string' || !I[name]) {
    var nm = String(name);
    if (!warned[nm]) { warned[nm] = 1; try { console.warn('WOA.Icons: unknown icon "' + nm + '"'); } catch (e) {} }
    name = '__fallback';
  }
  size = +size; if (!(size > 0) || !isFinite(size)) size = 32;
  size = Math.min(1024, size);
  var kk = key(name, size, rt, opts);
  var cv = cache[kk];
  if (!cv) {
    if (cacheN > 800) { cache = {}; cacheN = 0; }
    cv = cache[kk] = render(name, size, rt, opts); cacheN++;
  }
  return cv;
}
WOA.Icons = {
  names: function () { return NAMES.slice(); },
  has: function (name) { return typeof name === 'string' && name.charAt(0) !== '_' && Object.prototype.hasOwnProperty.call(I, name); },
  draw: function (ctx, name, x, y, size, opts) {
    try {
      if (!ctx) return;
      size = +size; if (!(size > 0)) return;
      var cv = get(name, size, opts);
      ctx.drawImage(cv, +x || 0, +y || 0, size, size);
    } catch (e) { if (!warned.__draw) { warned.__draw = 1; try { console.warn('WOA.Icons.draw failed', e); } catch (e2) {} } }
  },
  url: function (name, size, opts) {
    try {
      size = +size || 32;
      var kk = key(name, size, ratio(), opts);
      if (urlCache[kk]) return urlCache[kk];
      return (urlCache[kk] = get(name, size, opts).toDataURL('image/png'));
    } catch (e) { return ''; }
  }
};
I.__fallback = fallback; // internal; not listed in names()
})();
