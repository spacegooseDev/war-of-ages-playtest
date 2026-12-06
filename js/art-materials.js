/* War of Ages - art-materials.js
   Interface materials and frames drawn entirely in code (Canvas 2D).
   WOA.Tex   : seamless material textures, bevelled plates
   WOA.Borders: earnable portrait borders and rarity card frames
   No images, fonts, modules or network. Deterministic (seeded). */
(function () {
  'use strict';
  window.WOA = window.WOA || {};
  var WOA = window.WOA;

  /* ---------- small utilities ---------- */
  function getDPR() {
    var d = WOA.DPR;
    if (!(d > 0)) d = Math.min(window.devicePixelRatio || 1, 2);
    return Math.max(1, Math.min(2, d));
  }
  var warned = {};
  function warn(msg) {
    if (warned[msg]) return;
    warned[msg] = 1;
    try { console.warn('WOA art-materials: ' + msg); } catch (e) {}
  }
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hashStr(s) {
    s = String(s);
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  function mk(w, h) {
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function sstep(a, b, v) { var t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function fin(v) { return typeof v === 'number' && isFinite(v); }

  /* simple LRU cache */
  function Cache(limit) { this.limit = limit; this.map = {}; this.keys = []; }
  Cache.prototype.get = function (k) { return this.map.hasOwnProperty(k) ? this.map[k] : null; };
  Cache.prototype.set = function (k, v) {
    if (!this.map.hasOwnProperty(k)) {
      this.keys.push(k);
      if (this.keys.length > this.limit) delete this.map[this.keys.shift()];
    }
    this.map[k] = v;
    return v;
  };
  Cache.prototype.clear = function () { this.map = {}; this.keys = []; };

  /* ---------- tileable noise ---------- */
  // fBm value noise that wraps exactly at S pixels. cx, cy = lattice cells across at the first octave.
  function noiseField(S, seed, cx, cy, oct, gain) {
    var out = new Float32Array(S * S), r = rng(seed), amp = 1, tot = 0;
    for (var o = 0; o < oct; o++) {
      var px = Math.min(S, Math.max(1, Math.round(cx * Math.pow(2, o))));
      var py = Math.min(S, Math.max(1, Math.round(cy * Math.pow(2, o))));
      var g = new Float32Array(px * py);
      for (var k = 0; k < g.length; k++) g[k] = r();
      for (var y = 0; y < S; y++) {
        var v = y * py / S, j = Math.floor(v), fy = v - j;
        fy = fy * fy * (3 - 2 * fy);
        var j0 = (j % py) * px, j1 = ((j + 1) % py) * px, row = y * S;
        for (var x = 0; x < S; x++) {
          var u = x * px / S, i = Math.floor(u), fx = u - i;
          fx = fx * fx * (3 - 2 * fx);
          var i0 = i % px, i1 = (i + 1) % px;
          var a = g[j0 + i0], b = g[j0 + i1], c = g[j1 + i0], d = g[j1 + i1];
          var top = a + (b - a) * fx, bot = c + (d - c) * fx;
          out[row + x] += amp * (top + (bot - top) * fy);
        }
      }
      tot += amp;
      amp *= gain;
    }
    for (var n = 0; n < out.length; n++) out[n] /= tot;
    return out;
  }
  function normalize(f) {
    var mn = 1e9, mx = -1e9, i;
    for (i = 0; i < f.length; i++) { if (f[i] < mn) mn = f[i]; if (f[i] > mx) mx = f[i]; }
    var s = mx > mn ? 1 / (mx - mn) : 0;
    for (i = 0; i < f.length; i++) f[i] = (f[i] - mn) * s;
    return f;
  }
  // tileable cellular noise: returns F1 and F2 distances (pixels)
  function worley(S, cells, seed) {
    var r = rng(seed), cs = S / cells, pts = new Float32Array(cells * cells * 2);
    for (var k = 0; k < cells * cells; k++) {
      var gx = k % cells, gy = (k / cells) | 0;
      pts[k * 2] = (gx + 0.1 + 0.8 * r()) * cs;
      pts[k * 2 + 1] = (gy + 0.1 + 0.8 * r()) * cs;
    }
    var F1 = new Float32Array(S * S), F2 = new Float32Array(S * S), half = S / 2;
    for (var y = 0; y < S; y++) {
      var gy0 = Math.floor((y + 0.5) / cs);
      for (var x = 0; x < S; x++) {
        var gx0 = Math.floor((x + 0.5) / cs), d1 = 1e9, d2 = 1e9;
        for (var dj = -1; dj <= 1; dj++) {
          var cj = ((gy0 + dj) % cells + cells) % cells;
          for (var di = -1; di <= 1; di++) {
            var ci = ((gx0 + di) % cells + cells) % cells, p = (cj * cells + ci) * 2;
            var dx = x + 0.5 - pts[p], dy = y + 0.5 - pts[p + 1];
            if (dx > half) dx -= S; else if (dx < -half) dx += S;
            if (dy > half) dy -= S; else if (dy < -half) dy += S;
            var dd = dx * dx + dy * dy;
            if (dd < d1) { d2 = d1; d1 = dd; } else if (dd < d2) d2 = dd;
          }
        }
        F1[y * S + x] = Math.sqrt(d1);
        F2[y * S + x] = Math.sqrt(d2);
      }
    }
    return { f1: F1, f2: F2, cs: cs };
  }
  function dent(H, S, cx, cy, rad, dep) {
    var x0 = Math.floor(cx - rad), x1 = Math.ceil(cx + rad), y0 = Math.floor(cy - rad), y1 = Math.ceil(cy + rad), r2 = rad * rad;
    for (var y = y0; y <= y1; y++) {
      var yy = ((y % S) + S) % S, dy = y + 0.5 - cy;
      for (var x = x0; x <= x1; x++) {
        var dx = x + 0.5 - cx, q = (dx * dx + dy * dy) / r2;
        if (q < 1) { var w = 1 - q; H[yy * S + (((x % S) + S) % S)] += dep * w * w; }
      }
    }
  }

  /* ---------- lighting (shared) ---------- */
  // key light: low, warm, from the upper left
  var LX = -0.48, LY = -0.62, LZ = 0.62;
  (function () { var l = Math.sqrt(LX * LX + LY * LY + LZ * LZ); LX /= l; LY /= l; LZ /= l; })();
  var HX = LX, HY = LY, HZ = LZ + 1;
  (function () { var l = Math.sqrt(HX * HX + HY * HY + HZ * HZ); HX /= l; HY /= l; HZ /= l; })();

  // wrapped relief lighting for a tileable height field: diffuse (flat = 1) and specular
  function lightTex(S, H, k, shin) {
    var D = new Float32Array(S * S), P = new Float32Array(S * S);
    for (var y = 0; y < S; y++) {
      var ym = ((y - 1 + S) % S) * S, yp = ((y + 1) % S) * S, yr = y * S;
      for (var x = 0; x < S; x++) {
        var xm = (x - 1 + S) % S, xp = (x + 1) % S;
        var dx = (H[yr + xp] - H[yr + xm]) * 0.5 * k, dy = (H[yp + x] - H[ym + x]) * 0.5 * k;
        var il = 1 / Math.sqrt(dx * dx + dy * dy + 1), nx = -dx * il, ny = -dy * il, nz = il;
        var d = nx * LX + ny * LY + nz * LZ;
        D[yr + x] = (d < 0 ? 0 : d) / LZ;
        var s = nx * HX + ny * HY + nz * HZ;
        P[yr + x] = s > 0 ? Math.pow(s, shin) : 0;
      }
    }
    return { D: D, P: P };
  }

  // physically-flavoured shading in a dark hall with warm key light; result in _r,_g,_b (linear)
  var _r = 0, _g = 0, _b = 0;
  function lit(ar, ag, ab, nx, ny, nz, metal, ks, shin) {
    ar *= ar; ag *= ag; ab *= ab;
    var dif = nx * LX + ny * LY + nz * LZ; if (dif < 0) dif = 0;
    var nh = nx * HX + ny * HY + nz * HZ; if (nh < 0) nh = 0;
    var sp = nh > 0 ? Math.pow(nh, shin) * ks : 0;
    var rx = 2 * nz * nx, ry = 2 * nz * ny, rz = 2 * nz * nz - 1;
    var t = 0.5 - 0.62 * ry - 0.4 * rx; t = t < 0 ? 0 : t > 1 ? 1 : t;
    var env = 0.03 + 0.95 * t * t * t + 0.10 * Math.exp(-(rz - 0.3) * (rz - 0.3) * 12);
    var kd = 1 - metal, dl = 0.07 + dif * 0.95, mr = env + dif * 0.22;
    var sm = metal * 1.5, sd = kd * 0.9;
    _r = ar * (dl * kd + metal * mr) + sp * (sm * ar + sd);
    _g = ag * (dl * kd * 0.87 + metal * mr * 0.9) + sp * (sm * ag + sd) * 0.9;
    _b = ab * (dl * kd * 0.70 + metal * mr * 0.76) + sp * (sm * ab + sd) * 0.78;
  }
  function g2(v) { return v <= 0 ? 0 : v >= 1 ? 255 : Math.sqrt(v) * 255; }

  /* ---------- textures ---------- */
  function put(d, i, r, g, b) { var k = i << 2; d[k] = r * 255; d[k + 1] = g * 255; d[k + 2] = b * 255; d[k + 3] = 255; }

  function genIron(d, S, seed) {
    var r = rng(seed), N = S * S, H = new Float32Array(N), i;
    var big = normalize(noiseField(S, seed + 11, 3, 3, 5, 0.55));
    var fc = Math.max(4, S >> 2), fine = noiseField(S, seed + 12, fc, fc, 2, 0.5);
    var mot = normalize(noiseField(S, seed + 13, 4, 4, 5, 0.6));
    var rust = normalize(noiseField(S, seed + 14, 5, 5, 5, 0.6));
    for (i = 0; i < N; i++) H[i] = big[i] * S * 0.014 + fine[i] * 0.22;
    var nd = Math.round(N / 1100);
    for (i = 0; i < nd; i++) { var rad = S * (0.05 + r() * 0.07); dent(H, S, r() * S, r() * S, rad, -rad * (0.06 + r() * 0.05)); }
    var L = lightTex(S, H, 0.8, 18);
    for (i = 0; i < N; i++) {
      var m = mot[i], br = 0.72 + 0.56 * m;
      var R = 0.205 * br, G = 0.21 * br, B = 0.225 * br;
      var ru = sstep(0.55, 1.0, rust[i]) * 0.3 * (0.3 + 0.7 * m);
      R = lerp(R, 0.31, ru); G = lerp(G, 0.17, ru); B = lerp(B, 0.09, ru);
      var sh = 0.42 + 0.64 * L.D[i], sp = L.P[i] * 0.16 * (1 - ru);
      put(d, i, R * sh + sp, G * sh + sp * 0.92, B * sh + sp * 0.8);
    }
  }
  function genSteel(d, S, seed) {
    var r = rng(seed), N = S * S, H = new Float32Array(N), i;
    var st = normalize(noiseField(S, seed + 21, 2, Math.max(8, Math.round(S / 2)), 3, 0.6));
    var st2 = normalize(noiseField(S, seed + 22, 5, Math.max(8, Math.round(S / 6)), 3, 0.5));
    var mot = normalize(noiseField(S, seed + 23, 3, 3, 4, 0.6));
    for (i = 0; i < N; i++) H[i] = st[i] * 0.7 + st2[i] * 0.7 + mot[i] * S * 0.012;
    var nd = Math.round(N / 3000);
    for (i = 0; i < nd; i++) { var rad = S * (0.04 + r() * 0.05); dent(H, S, r() * S, r() * S, rad, -rad * 0.06); }
    var L = lightTex(S, H, 1, 30);
    for (i = 0; i < N; i++) {
      var b = 0.31 + 0.12 * st2[i] + 0.07 * st[i] + 0.12 * mot[i];
      var sh = 0.55 + 0.5 * L.D[i], sp = L.P[i] * 0.2;
      put(d, i, b * 0.97 * sh + sp, b * sh + sp * 0.95, b * 1.05 * sh + sp * 0.9);
    }
  }
  function genWood(d, S, seed, dark) {
    var r = rng(seed), N = S * S, H = new Float32Array(N), A = new Float32Array(N * 3), i, b;
    var nb = S >= 128 ? 4 : 2, bh = S / nb;
    var warp = noiseField(S, seed + 1, 2, 6, 4, 0.5);
    var fib = normalize(noiseField(S, seed + 2, 3, Math.max(8, Math.round(S / 1.5)), 2, 0.5));
    var mot = normalize(noiseField(S, seed + 3, 3, 8, 4, 0.55));
    var mot2 = normalize(noiseField(S, seed + 7, 2, Math.max(8, Math.round(S / 3)), 3, 0.5));
    var offX = [], offY = [], freq = [], jx = [], tone = [], knots = [];
    for (b = 0; b < nb; b++) {
      offX.push(Math.floor(r() * S)); offY.push(Math.floor(r() * S));
      freq.push(Math.PI * 2 / (3.2 + r() * 2.2)); jx.push(r() * S); tone.push((r() - 0.5) * 0.22);
    }
    var nk = 2 + Math.floor(r() * 2);
    for (i = 0; i < nk; i++) { var kb = Math.floor(r() * nb); knots.push({ x: r() * S, y: kb * bh + bh * (0.3 + 0.4 * r()), r: bh * (0.08 + r() * 0.07), b: kb }); }
    var lo = dark ? [0.105, 0.068, 0.045] : [0.36, 0.235, 0.13], hi = dark ? [0.30, 0.20, 0.125] : [0.64, 0.46, 0.27];
    for (var y = 0; y < S; y++) {
      b = Math.min(nb - 1, Math.floor(y / bh));
      var yb = y + 0.5 - b * bh, sy = (y + offY[b]) % S;
      for (var x = 0; x < S; x++) {
        i = y * S + x;
        var sx = (x + offX[b]) % S, w = warp[sy * S + sx];
        var xs = ((x + 0.5 - jx[b]) % S + S) % S;
        var m = mot[i];
        var tt = yb + (w - 0.5) * bh * 1.1 + xs / S * bh * 0.35;
        var kd = 0;
        for (var q = 0; q < knots.length; q++) {
          var kn = knots[q]; if (kn.b !== b) continue;
          var dx = x + 0.5 - kn.x; if (dx > S / 2) dx -= S; else if (dx < -S / 2) dx += S;
          var dy = (y + 0.5 - kn.y) * 1.8, dd = Math.sqrt(dx * dx + dy * dy) / kn.r;
          if (dd < 4) { tt += (dy > 0 ? 1 : -1) * 3.0 * kn.r * Math.exp(-dd * dd * 0.35); if (dd < 1) kd = Math.max(kd, 1 - dd); }
        }
        var ph = tt * freq[b];
        var lw = Math.pow(0.5 + 0.5 * Math.sin(ph), 4) * (0.55 + 0.45 * m);
        var f = fib[i], m2 = mot2[i];
        var mixv = clamp01(0.32 + lw * 0.32 - f * 0.28 + (m - 0.5) * 0.35 + (m2 - 0.5) * 0.3 - tone[b] + kd * 0.9);
        var R = lerp(hi[0], lo[0], mixv), G = lerp(hi[1], lo[1], mixv), B = lerp(hi[2], lo[2], mixv);
        var e = Math.min(yb, bh - yb), hh = lw * 0.5 + f * 0.8 - kd * 1.2;
        hh -= ((yb / bh) - 0.5) * ((yb / bh) - 0.5) * 2.0;
        if (e < 2.2) { hh -= (2.2 - e) * 1.4; var sd = (2.2 - e) / 2.2; R *= 1 - 0.8 * sd; G *= 1 - 0.8 * sd; B *= 1 - 0.8 * sd; }
        var ej = Math.min(xs, S - xs);
        if (ej < 1.6) { hh -= (1.6 - ej) * 1.6; var sj = (1.6 - ej) / 1.6; R *= 1 - 0.75 * sj; G *= 1 - 0.75 * sj; B *= 1 - 0.75 * sj; }
        H[i] = hh; A[i * 3] = R; A[i * 3 + 1] = G; A[i * 3 + 2] = B;
      }
    }
    var L = lightTex(S, H, 1, 12);
    for (i = 0; i < N; i++) {
      var sh = 0.42 + 0.66 * L.D[i], sp = L.P[i] * (dark ? 0.05 : 0.07);
      put(d, i, A[i * 3] * sh + sp, A[i * 3 + 1] * sh + sp * 0.9, A[i * 3 + 2] * sh + sp * 0.75);
    }
  }
  function genLeather(d, S, seed) {
    var N = S * S, H = new Float32Array(N), i;
    var fineCells = Math.max(6, Math.round(S / 5)), w1 = worley(S, fineCells, seed + 1), w2 = worley(S, Math.max(3, Math.round(S / 40)), seed + 2);
    var mot = normalize(noiseField(S, seed + 3, 3, 3, 5, 0.6)), sp2 = normalize(noiseField(S, seed + 4, 12, 12, 3, 0.5));
    var cs = w1.cs, cs2 = w2.cs;
    var peb = new Float32Array(N), cr = new Float32Array(N);
    for (i = 0; i < N; i++) {
      peb[i] = sstep(0, 0.42 * cs, w1.f2[i] - w1.f1[i]);
      cr[i] = (1 - sstep(0, cs2 * 0.06, w2.f2[i] - w2.f1[i])) * sstep(0.5, 0.8, sp2[i]);
      H[i] = peb[i] * 1.3 - cr[i] * 1.4 + mot[i] * S * 0.03;
    }
    var L = lightTex(S, H, 1, 14);
    for (i = 0; i < N; i++) {
      var m = mot[i], dk = 1 - m;
      dk = dk * 0.75;
      var R = lerp(0.235, 0.135, dk), G = lerp(0.145, 0.080, dk), B = lerp(0.092, 0.052, dk);
      var wear = peb[i] * m * m * 0.35;
      R = lerp(R, 0.37, wear); G = lerp(G, 0.25, wear); B = lerp(B, 0.15, wear);
      var c = 1 - cr[i] * 0.3;
      var sh = (0.42 + 0.64 * L.D[i]) * c, sp = L.P[i] * 0.08 * m;
      put(d, i, R * sh + sp, G * sh + sp * 0.85, B * sh + sp * 0.7);
    }
  }
  function genParchment(d, S, seed) {
    var N = S * S, H = new Float32Array(N), i;
    var blot = normalize(noiseField(S, seed + 1, 3, 3, 6, 0.58));
    var blot2 = normalize(noiseField(S, seed + 2, 8, 8, 4, 0.5));
    var fa = noiseField(S, seed + 3, Math.max(8, S >> 1), 5, 2, 0.5), fb = noiseField(S, seed + 4, 5, Math.max(8, S >> 1), 2, 0.5);
    var spots = normalize(noiseField(S, seed + 5, 18, 18, 2, 0.45));
    for (i = 0; i < N; i++) H[i] = blot[i] * S * 0.025 + (fa[i] + fb[i]) * 0.5;
    var L = lightTex(S, H, 1, 8);
    for (i = 0; i < N; i++) {
      var t = sstep(0.15, 1.0, blot[i] * 0.8 + blot2[i] * 0.35);
      var R = lerp(0.86, 0.66, t), G = lerp(0.77, 0.53, t), B = lerp(0.60, 0.35, t);
      var fx = sstep(0.82, 0.95, spots[i]) * 0.5;
      R = lerp(R, 0.55, fx); G = lerp(G, 0.37, fx); B = lerp(B, 0.19, fx);
      var v = 0.94 + 0.12 * blot2[i];
      var sh = (0.74 + 0.28 * L.D[i]) * v;
      put(d, i, R * sh, G * sh, B * sh);
    }
  }
  function genStone(d, S, seed) {
    var N = S * S, H = new Float32Array(N), i;
    var strata = normalize(noiseField(S, seed + 1, 2, 12, 4, 0.55));
    var fb = normalize(noiseField(S, seed + 2, 4, 4, 6, 0.55));
    var fc = Math.max(4, S >> 2), fine = noiseField(S, seed + 3, fc, fc, 2, 0.5);
    var cr = worley(S, 5, seed + 4), cm = normalize(noiseField(S, seed + 5, 3, 3, 3, 0.5)), tint = normalize(noiseField(S, seed + 6, 2, 2, 3, 0.5));
    var crack = new Float32Array(N);
    for (i = 0; i < N; i++) {
      crack[i] = (1 - sstep(0.1, 1.3, cr.f2[i] - cr.f1[i])) * sstep(0.62, 0.75, cm[i]);
      var lay = fb[i] * 0.55 + strata[i] * 0.45, terr = Math.floor(lay * 6) / 6;
      H[i] = terr * S * 0.03 + fb[i] * S * 0.012 + fine[i] * 0.45 - crack[i] * 1.6;
    }
    var L = lightTex(S, H, 1, 10);
    for (i = 0; i < N; i++) {
      var v = 0.66 + 0.42 * fb[i] + 0.14 * (strata[i] - 0.5);
      var tg = tint[i];
      var R = 0.255 * v * (0.96 + 0.06 * tg), G = 0.27 * v, B = 0.29 * v * (1.04 - 0.06 * tg);
      var c = 1 - crack[i] * 0.45;
      var sh = (0.40 + 0.66 * L.D[i]) * c, sp = L.P[i] * 0.05;
      put(d, i, R * sh + sp, G * sh + sp, B * sh + sp);
    }
  }
  function genCloth(d, S, seed) {
    var r = rng(seed), N = S * S, H = new Float32Array(N), sh0 = new Float32Array(N), A = new Float32Array(N), i;
    var n = Math.max(8, Math.round(S / 4)); n = Math.ceil(n / 4) * 4;
    var p = S / n, warpV = [], weftV = [];
    for (i = 0; i < n; i++) { warpV.push(r()); weftV.push(r()); }
    var fuzz = noiseField(S, seed + 2, S >> 1, S >> 1, 1, 0.5), mot = normalize(noiseField(S, seed + 3, 3, 3, 4, 0.6));
    var slub = normalize(noiseField(S, seed + 4, 4, Math.max(8, n), 2, 0.5));
    for (var y = 0; y < S; y++) {
      var fy = (y + 0.5) / p, j = Math.floor(fy), ay = fy - j;
      for (var x = 0; x < S; x++) {
        i = y * S + x;
        var fx = (x + 0.5) / p, ii = Math.floor(fx), ax = fx - ii;
        var over = ((ii + j) % 4) < 2, across, along, tv;
        if (over) { across = ax; along = ay; tv = warpV[ii % n]; } else { across = ay; along = ax; tv = weftV[j % n] * 0.9 + 0.1; }
        var prof = Math.sin(Math.PI * across);
        var hh = prof * (0.8 + 0.2 * Math.sin(Math.PI * along));
        var twist = 0.5 + 0.5 * Math.sin((across * 1.0 + along * 1.6) * Math.PI * 2);
        H[i] = hh * 2.0 + fuzz[i] * 0.5 + twist * 0.2;
        sh0[i] = 0.45 + 0.55 * prof;
        A[i] = (0.8 + 0.35 * tv) * (0.85 + 0.3 * mot[i]) * (0.92 + 0.16 * slub[i]) * (over ? 1 : 1.08);
      }
    }
    var L = lightTex(S, H, 1, 10);
    for (i = 0; i < N; i++) {
      var a = A[i], s = (0.4 + 0.66 * L.D[i]) * sh0[i];
      put(d, i, 0.165 * a * s, 0.19 * a * s, 0.235 * a * s);
    }
  }
  function genMail(d, S, seed) {
    var r = rng(seed), cols = Math.max(4, Math.round(S / 21)), s = S / cols, rows = cols * 2;
    var R = s * 0.56, wr = s * 0.125, k = 0.3;
    var tone = new Float32Array(cols * rows);
    for (var q = 0; q < tone.length; q++) tone[q] = r();
    var mot = normalize(noiseField(S, seed + 31, 3, 3, 4, 0.6));
    for (var y = 0; y < S; y++) {
      for (var x = 0; x < S; x++) {
        var px = x + 0.5, py = y + 0.5, i = y * S + x;
        var rr0 = Math.round(py / (s / 2));
        var best = -1e9, bid = -1, bnx = 0, bny = 0, bnz = 1, occ1 = -1e9, oid1 = -1, occ2 = -1e9;
        for (var rr = rr0 - 3; rr <= rr0 + 3; rr++) {
          var ro = ((rr % rows) + rows) % rows, odd = ro & 1, sign = odd ? -1 : 1, cy = rr * s / 2;
          var c0 = Math.round(px / s - odd * 0.5);
          for (var cc = c0 - 2; cc <= c0 + 2; cc++) {
            var cx = (cc + odd * 0.5) * s, dx = px - cx, dy = py - cy;
            var dd = Math.sqrt(dx * dx + dy * dy) || 0.001, e = dd - R, ae = e < 0 ? -e : e;
            var id = ro * cols + (((cc % cols) + cols) % cols);
            var zp = k * dx * sign;
            if (ae < wr * 2.2) {
              var oz = zp + wr * 0.8;
              if (oz > occ1) { occ2 = occ1; occ1 = oz; oid1 = id; } else if (oz > occ2) occ2 = oz;
            }
            if (ae < wr) {
              var tb = Math.sqrt(wr * wr - e * e), z = tb + zp;
              if (z > best) {
                best = z; bid = id;
                var tbc = Math.max(tb, wr * 0.2), gx = e / tbc;
                bnx = gx * dx / dd - k * sign; bny = gx * dy / dd; bnz = 1;
              }
            }
          }
        }
        var m = mot[i];
        if (bid < 0) {
          var bg = 0.03 + 0.015 * m;
          put(d, i, bg * 1.1, bg, bg * 0.9);
          continue;
        }
        var il = 1 / Math.sqrt(bnx * bnx + bny * bny + bnz * bnz);
        var tn = tone[bid], a = (0.36 + 0.10 * tn) * (0.85 + 0.3 * m);
        var ru = tn > 0.86 ? (tn - 0.86) * 3 : 0;
        lit(a + ru * 0.08, a - ru * 0.02, a * 1.02 - ru * 0.08, bnx * il, bny * il, bnz * il, 0.9, 0.5, 30);
        var ocv = oid1 !== bid ? occ1 : occ2, shd = ocv > best ? 0.45 : 1;
        put(d, i, Math.sqrt(Math.min(1, _r * shd)), Math.sqrt(Math.min(1, _g * shd)), Math.sqrt(Math.min(1, _b * shd)));
      }
    }
  }

  var TEX_GEN = {
    iron: genIron, steel: genSteel,
    darkwood: function (d, S, s) { genWood(d, S, s, true); },
    wood: function (d, S, s) { genWood(d, S, s, false); },
    leather: genLeather, parchment: genParchment, stone: genStone, cloth: genCloth, mail: genMail
  };
  var TEX_KINDS = ['iron', 'steel', 'darkwood', 'wood', 'leather', 'parchment', 'stone', 'cloth', 'mail'];
  var texCanvasCache = new Cache(64), texUrlCache = new Cache(64), texDataCache = new Cache(32);

  function texSize(size) {
    size = fin(size) ? Math.round(size) : 256;
    return Math.max(16, Math.min(1024, size));
  }
  function texCanvas(kind, size) {
    size = texSize(size);
    if (!TEX_GEN[kind]) { warn('unknown texture kind "' + kind + '", using iron'); kind = 'iron'; }
    var key = kind + '|' + size, c = texCanvasCache.get(key);
    if (c) return c;
    c = mk(size, size);
    var x = c.getContext('2d'), img = x.createImageData(size, size);
    try { TEX_GEN[kind](img.data, size, hashStr('woa-' + kind)); } catch (e) { warn('texture "' + kind + '" failed: ' + e); }
    x.putImageData(img, 0, 0);
    return texCanvasCache.set(key, c);
  }
  function texData(kind, size) {
    var key = kind + '|' + size, d = texDataCache.get(key);
    if (d) return d;
    var c = texCanvas(kind, size);
    d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    return texDataCache.set(key, d);
  }

  /* ---------- frame renderer (height field + lighting) ---------- */
  var MAT = {
    iron:     { c: [0.34, 0.345, 0.36], m: 0.85, ks: 0.35, sh: 22, grain: 0.55, rough: 1.0 },
    bronze:   { c: [0.74, 0.54, 0.31], m: 1, ks: 0.55, sh: 30, grain: 0.35, rough: 0.6 },
    silver:   { c: [0.80, 0.81, 0.84], m: 1, ks: 0.7, sh: 60, grain: 0.3, rough: 0.35 },
    gold:     { c: [0.98, 0.74, 0.32], m: 1, ks: 0.65, sh: 48, grain: 0.22, rough: 0.35 },
    coldiron: { c: [0.36, 0.39, 0.44], m: 0.85, ks: 0.4, sh: 26, grain: 0.5, rough: 0.9 },
    black:    { c: [0.16, 0.145, 0.14], m: 0.7, ks: 0.25, sh: 14, grain: 0.6, rough: 1.2 },
    tide:     { c: [0.70, 0.50, 0.30], m: 1, ks: 0.5, sh: 28, grain: 0.4, rough: 0.8, patina: [0.34, 0.63, 0.53] },
    ironlight:{ c: [0.50, 0.505, 0.52], m: 0.9, ks: 0.45, sh: 26, grain: 0.4, rough: 0.8 },
    blued:    { c: [0.36, 0.50, 0.72], m: 1, ks: 0.6, sh: 44, grain: 0.25, rough: 0.4 },
    violet:   { c: [0.62, 0.46, 0.82], m: 1, ks: 0.6, sh: 44, grain: 0.25, rough: 0.4 },
    garnet:   { c: [0.62, 0.06, 0.07], m: 0, ks: 1.1, sh: 90, em: [0.10, 0.004, 0.004] },
    amethyst: { c: [0.52, 0.22, 0.78], m: 0, ks: 1.1, sh: 90, em: [0.05, 0.01, 0.10] },
    sapphire: { c: [0.18, 0.36, 0.80], m: 0, ks: 1.1, sh: 90, em: [0.01, 0.03, 0.10] },
    ice:      { c: [0.60, 0.76, 0.88], m: 0, ks: 1.2, sh: 80, em: [0.03, 0.06, 0.09], vary: 0.7 },
    rope:     { c: [0.55, 0.49, 0.38], m: 0, ks: 0.06, sh: 6 },
    barnacle: { c: [0.80, 0.78, 0.70], m: 0, ks: 0.12, sh: 8 },
    lacquer:  { c: [0.075, 0.07, 0.08], m: 0.2, ks: 0.6, sh: 50 },
    enamel:   { c: [0.42, 0.16, 0.66], m: 0, ks: 0.9, sh: 70, em: [0.02, 0.0, 0.04] }
  };
  var GRAIN = null;
  function grainField() {
    if (!GRAIN) {
      var a = normalize(noiseField(128, 9101, 4, 4, 5, 0.6)), b = normalize(noiseField(128, 9102, 32, 32, 2, 0.5));
      GRAIN = new Float32Array(128 * 128);
      for (var i = 0; i < GRAIN.length; i++) GRAIN[i] = a[i] * 0.65 + b[i] * 0.35;
    }
    return GRAIN;
  }
  function sdRB(px, py, hx, hy, r) {
    var qx = (px < 0 ? -px : px) - hx + r, qy = (py < 0 ? -py : py) - hy + r;
    var ox = qx > 0 ? qx : 0, oy = qy > 0 ? qy : 0;
    var inn = qx > qy ? qx : qy; if (inn > 0) inn = 0;
    return Math.sqrt(ox * ox + oy * oy) + inn - r;
  }
  function bead(u, a, b) { var q = (u - a) / (b - a); if (q <= 0 || q >= 1) return 0; q = 2 * q - 1; return Math.sqrt(1 - q * q); }
  function profPlate(u) {
    if (u < 0.24) { var q = 1 - u / 0.24; return Math.sqrt(1 - q * q); }
    if (u < 0.74) return 1 - (u - 0.24) * 0.12;
    var w = (u - 0.74) / 0.26; return 0.18 + 0.76 * Math.sqrt(Math.max(0, 1 - w * w));
  }
  function profBand(u) {
    var a = bead(u, -0.02, 0.30), b = bead(u, 0.70, 1.02) * 0.92, ch = (u > 0.22 && u < 0.78) ? 0.36 : 0;
    return Math.max(a, b, ch);
  }
  function profFlat(u) { // channel-only band for wire-edged frames
    return (u > 0.06 && u < 0.94) ? 0.42 : 0.2;
  }
  function profThin(u) { return Math.max(bead(u, -0.02, 0.58), bead(u, 0.42, 1.02) * 0.85, (u > 0.3 && u < 0.7) ? 0.3 : 0); }

  function cvData(c) { return c ? c.getContext('2d').getImageData(0, 0, c.width, c.height).data : null; }

  function boxBlur(src, W, H, rad) {
    var tmp = new Float32Array(W * H), out = new Float32Array(W * H), x, y, s, n = rad * 2 + 1;
    for (y = 0; y < H; y++) {
      var row = y * W; s = 0;
      for (x = -rad; x <= rad; x++) s += src[row + Math.min(W - 1, Math.max(0, x))];
      for (x = 0; x < W; x++) {
        tmp[row + x] = s / n;
        s += src[row + Math.min(W - 1, x + rad + 1)] - src[row + Math.max(0, x - rad)];
      }
    }
    for (x = 0; x < W; x++) {
      s = 0;
      for (y = -rad; y <= rad; y++) s += tmp[Math.min(H - 1, Math.max(0, y)) * W + x];
      for (y = 0; y < H; y++) {
        out[y * W + x] = s / n;
        s += tmp[Math.min(H - 1, y + rad + 1) * W + x] - tmp[Math.max(0, y - rad) * W + x];
      }
    }
    return out;
  }

  /* o: W,H (canvas px), pad, r, t, hole {r} | null, fill (texture kind) | null, prof, hs, ds,
        mats {base, a1, a2}, cv {h, a1, a2, g, ext}, dpr, shadow, flat (fallback fill colour) */
  function renderFrame(o) {
    var W = Math.max(2, Math.round(o.W)), H = Math.max(2, Math.round(o.H)), N = W * H;
    var pad = o.pad || 0, t = Math.max(1, o.t), hs = o.hs, ds = o.ds || 0, dpr = o.dpr || 1;
    var hwO = W / 2 - pad, hhO = H / 2 - pad, rO = Math.max(0, Math.min(o.r, hwO, hhO));
    var hole = o.hole, hwH = Math.max(1, hwO - t), hhH = Math.max(1, hhO - t), rH = hole ? Math.max(0, Math.min(hole.r, hwH, hhH)) : 0;
    var cv = o.cv || {}, dH = cvData(cv.h), dA1 = cvData(cv.a1), dA2 = cvData(cv.a2), dG = cvData(cv.g), dE = cvData(cv.ext);
    var base = o.mats.base, m1 = o.mats.a1 || base, m2 = o.mats.a2 || base;
    var glowCut = o.glowCut || 0, prof = o.prof, gr = grainField(), roughH = (base.rough || 0.5) * 0.9 * dpr;
    var Hh = new Float32Array(N), A = new Float32Array(N), RG = new Uint8Array(N), SH = o.shadow ? new Float32Array(N) : null;
    var IN = o.fill || o.flat ? new Float32Array(N) : null;
    var sx = t * 0.35, sy = t * 0.5, shOffY = pad * 0.35, x, y, i;
    for (y = 0; y < H; y++) {
      var cy = y + 0.5 - H / 2;
      for (x = 0; x < W; x++) {
        i = y * W + x;
        var cx = x + 0.5 - W / 2;
        var dIn = -sdRB(cx, cy, hwO, hhO, rO), cov = clamp01(dIn + 0.5), u, rimCov;
        var g = gr[((y / dpr) & 127) * 128 + ((x / dpr) & 127)];
        var deco = dH ? dH[i << 2] / 255 * ds : 0;
        if (dG && glowCut) deco -= dG[i << 2] / 255 * glowCut * ds;
        if (hole) {
          var sdh = sdRB(cx, cy, hwH, hhH, rH);
          rimCov = cov * clamp01(sdh + 0.5);
          u = sdh > 0 ? dIn / (dIn + sdh) : 1;
          if (dIn > 0 && sdh > -1) { RG[i] = 1; Hh[i] = prof(clamp01(u)) * hs + deco + (g - 0.5) * roughH; }
        } else {
          u = dIn / t;
          rimCov = cov;
          if (dIn > 0 && u < 1) { RG[i] = 1; Hh[i] = prof(u) * hs + deco + (g - 0.5) * roughH; }
          else if (u >= 1) {
            RG[i] = IN ? 2 : 1;
            if (IN) {
              var dS = -sdRB(cx - sx, cy - sy, hwO, hhO, rO);
              IN[i] = (1 - 0.72 * Math.exp(-Math.max(0, dS - t) / (t * 0.75))) * (1 - 0.3 * Math.exp(-(dIn - t) / (t * 0.5)));
              Hh[i] = deco;
            } else Hh[i] = prof(1) * hs + deco;
          }
        }
        if (dE) {
          var ex = dE[i << 2] / 255;
          if (ex > rimCov) { rimCov = ex; if (!RG[i] || RG[i] === 0) { RG[i] = 3; Hh[i] = deco + hs * 0.5 + (g - 0.5) * roughH; } }
        }
        A[i] = rimCov;
        if (SH && rimCov < 1) {
          var sdS = sdRB(cx, cy - shOffY, hwO, hhO, rO);
          SH[i] = 0.55 * Math.exp(-Math.max(0, sdS) / (pad * 0.38));
        }
      }
    }
    var B = boxBlur(Hh, W, H, Math.max(1, Math.round(t * 0.3)));
    B = boxBlur(B, W, H, Math.max(1, Math.round(t * 0.2)));
    var out = mk(W, H), octx = out.getContext('2d'), img = octx.createImageData(W, H), d = img.data;
    var td = null, TS = 256;
    if (o.fill) td = texData(o.fill, TS);
    var gc = o.glowCol || [1.5, 0.55, 0.12];
    var invW = 1 / Math.max(1, W - 2 * pad), invH = 1 / Math.max(1, H - 2 * pad), aoK = 1 / (t * 0.28);
    for (y = 0; y < H; y++) {
      for (x = 0; x < W; x++) {
        i = y * W + x;
        var a = A[i], k4 = i << 2, region = RG[i];
        var shA = SH ? SH[i] : 0;
        if (a <= 0.002 && shA <= 0.002) continue;
        var cr = 0, cg = 0, cb = 0;
        if (a > 0.002) {
          if (region === 2) {
            var fr, fg, fb;
            if (td) {
              var tx = (x / dpr) % TS, ty = (y / dpr) % TS, ix = tx | 0, iy = ty | 0, ax = tx - ix, ay = ty - iy;
              var ix1 = (ix + 1) % TS, iy1 = (iy + 1) % TS;
              var p00 = (iy * TS + ix) << 2, p10 = (iy * TS + ix1) << 2, p01 = (iy1 * TS + ix) << 2, p11 = (iy1 * TS + ix1) << 2;
              fr = ((td[p00] * (1 - ax) + td[p10] * ax) * (1 - ay) + (td[p01] * (1 - ax) + td[p11] * ax) * ay) / 255;
              fg = ((td[p00 + 1] * (1 - ax) + td[p10 + 1] * ax) * (1 - ay) + (td[p01 + 1] * (1 - ax) + td[p11 + 1] * ax) * ay) / 255;
              fb = ((td[p00 + 2] * (1 - ax) + td[p10 + 2] * ax) * (1 - ay) + (td[p01 + 2] * (1 - ax) + td[p11 + 2] * ax) * ay) / 255;
            } else { fr = o.flat[0]; fg = o.flat[1]; fb = o.flat[2]; }
            var nxp = (x - pad) * invW - 0.42, nyp = (y - pad) * invH - 0.3;
            var vg = 1.18 - 0.95 * (nxp * nxp + 1.25 * nyp * nyp);
            if (vg < 0.4) vg = 0.4;
            var L = vg * IN[i];
            L *= L;
            cr = fr * fr * L; cg = fg * fg * L * 0.94; cb = fb * fb * L * 0.84;
            var dco = Hh[i];
            if (dco > 0.01) { // deco on the interior (rare): treat as base metal
              region = 1;
            }
          }
          if (region !== 2) {
            var xl = x > 0 ? i - 1 : i, xr = x < W - 1 ? i + 1 : i, yu = y > 0 ? i - W : i, yd = y < H - 1 ? i + W : i;
            var hx = (Hh[xr] - Hh[xl]) * (xr - xl === 2 ? 0.5 : 1), hy = (Hh[yd] - Hh[yu]) * (yd - yu === 2 * W ? 0.5 : 1);
            var il = 1 / Math.sqrt(hx * hx + hy * hy + 1), nx = -hx * il, ny = -hy * il, nz = il;
            var w2 = dA2 ? dA2[k4] / 255 : 0, w1 = dA1 ? dA1[k4] / 255 * (1 - w2) : 0, w0 = 1 - w1 - w2;
            var gv = gr[((y / dpr) & 127) * 128 + ((x / dpr) & 127)];
            var gm = 1 - (base.grain || 0) * 0.5 + (base.grain || 0) * gv;
            var br = base.c[0] * gm, bg = base.c[1] * gm, bb = base.c[2] * gm, bm = base.m, bk = base.ks, bs = base.sh;
            var cav = B[i] - Hh[i];
            if (base.patina) {
              var hn = Hh[i] / hs;
              var pa = clamp01(Math.max(0, cav) * aoK * 3 + (gv - 0.5) * 2.4 + 0.95 - hn * 0.55) * w0;
              br = lerp(br, base.patina[0] * (0.8 + 0.4 * gv), pa); bg = lerp(bg, base.patina[1] * (0.8 + 0.4 * gv), pa); bb = lerp(bb, base.patina[2] * (0.8 + 0.4 * gv), pa);
              bm = lerp(bm, 0.05, pa); bk = lerp(bk, 0.08, pa); bs = lerp(bs, 8, pa);
            }
            var v1 = m1.vary ? 1 - m1.vary * 0.5 + m1.vary * gv : 1;
            var ar = br * w0 + m1.c[0] * v1 * w1 + m2.c[0] * w2, ag = bg * w0 + m1.c[1] * v1 * w1 + m2.c[1] * w2, ab = bb * w0 + m1.c[2] * v1 * w1 + m2.c[2] * w2;
            lit(ar, ag, ab, nx, ny, nz, bm * w0 + m1.m * w1 + m2.m * w2, bk * w0 + m1.ks * w1 + m2.ks * w2, bs * w0 + m1.sh * w1 + m2.sh * w2);
            var ao = 1 - Math.min(region === 3 ? 0.15 : 0.62, Math.max(0, cav) * aoK * 0.6);
            cr = _r * ao; cg = _g * ao; cb = _b * ao;
            if (m1.em && w1 > 0) { var e1 = w1 * (0.4 + nz * nz * nz); cr += m1.em[0] * e1; cg += m1.em[1] * e1; cb += m1.em[2] * e1; }
            if (m2.em && w2 > 0) { var e2 = w2 * (0.4 + nz * nz * nz); cr += m2.em[0] * e2; cg += m2.em[1] * e2; cb += m2.em[2] * e2; }
            if (dG) {
              var gl = dG[k4] / 255;
              if (gl > 0) { cr += gc[0] * gl * gl; cg += gc[1] * gl * gl * gl; cb += gc[2] * gl * gl * gl * gl; }
            }
          }
        }
        var aT = a + (1 - a) * shA;
        if (aT <= 0) continue;
        var f = a / aT;
        d[k4] = g2(cr) * f; d[k4 + 1] = g2(cg) * f; d[k4 + 2] = g2(cb) * f; d[k4 + 3] = aT * 255;
      }
    }
    octx.putImageData(img, 0, 0);
    return out;
  }

  /* ---------- drawing helpers for height and mask canvases ---------- */
  function deco(W, H) {
    var c = mk(W, H), x = c.getContext('2d');
    x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height);
    x.lineCap = 'round'; x.lineJoin = 'round';
    return x;
  }
  function gray(v) { v = Math.round(clamp01(v) * 255); return 'rgb(' + v + ',' + v + ',' + v + ')'; }
  function path(x, pts, closed) {
    x.beginPath(); x.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) x.lineTo(pts[i][0], pts[i][1]);
    if (closed) x.closePath();
  }
  function tube(x, pts, w, peak, outline, closed) {
    if (pts.length < 2) return;
    if (outline) { x.strokeStyle = '#000'; x.lineWidth = w * outline; path(x, pts, closed); x.stroke(); }
    for (var k = 0; k < 5; k++) {
      var f = 1 - k * 0.18;
      x.lineWidth = Math.max(0.5, w * f);
      x.strokeStyle = gray(peak * Math.sqrt(1 - f * f * 0.92));
      path(x, pts, closed); x.stroke();
    }
  }
  function dome(x, cx, cy, rad, peak) {
    var g = x.createRadialGradient(cx - rad * 0.05, cy - rad * 0.05, 0, cx, cy, rad);
    var st = [[0, 1], [0.35, 0.94], [0.55, 0.83], [0.7, 0.71], [0.82, 0.57], [0.91, 0.41], [0.97, 0.24], [1, 0.08]];
    for (var i = 0; i < st.length; i++) g.addColorStop(st[i][0], gray(st[i][1] * peak));
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, rad, 0, Math.PI * 2); x.fill();
  }
  function disc(x, cx, cy, rad, col) { x.fillStyle = col || '#fff'; x.beginPath(); x.arc(cx, cy, rad, 0, Math.PI * 2); x.fill(); }
  function ringTube(x, cx, cy, rad, w, peak) {
    var pts = [];
    for (var a = 0; a <= 48; a++) pts.push([cx + Math.cos(a / 48 * Math.PI * 2) * rad, cy + Math.sin(a / 48 * Math.PI * 2) * rad]);
    tube(x, pts, w, peak, 1.5, true);
  }
  // run fn four times, rotated about the centre of a square canvas of side S (top side / top-left corner design)
  function around(ctxs, S, fn) {
    for (var c = 0; c < 4; c++) {
      for (var j = 0; j < ctxs.length; j++) {
        var x = ctxs[j]; if (!x) continue;
        x.save(); x.translate(S / 2, S / 2); x.rotate(c * Math.PI / 2); x.translate(-S / 2, -S / 2);
      }
      fn(c);
      for (j = 0; j < ctxs.length; j++) if (ctxs[j]) ctxs[j].restore();
    }
  }
  // two-strand interlace (over-under twist) along y = yc from s0 to s1
  function interlace(x, s0, s1, yc, amp, sw, halfWaves) {
    var L = s1 - s0, lam = 2 * L / halfWaves, step = Math.max(0.75, sw * 0.35);
    function strand(ph, a, b) {
      var pts = [], n = Math.max(2, Math.ceil((b - a) / step));
      for (var k = 0; k <= n; k++) { var s = a + (b - a) * k / n; pts.push([s, yc + amp * Math.sin((s - s0) / lam * Math.PI * 2 + ph)]); }
      return pts;
    }
    tube(x, strand(0, s0, s1), sw, 1, 1.6);
    tube(x, strand(Math.PI, s0, s1), sw, 1, 1.6);
    for (var c = 1; c < halfWaves; c++) {
      var sc = s0 + c * lam / 2, ph = (c & 1) ? 0 : Math.PI;
      x.lineCap = 'butt';
      x.strokeStyle = '#000'; x.lineWidth = sw * 1.5;
      path(x, strand(ph, sc - lam / 7, sc + lam / 7)); x.stroke();
      x.lineCap = 'round';
      tube(x, strand(ph, sc - lam / 4.2, sc + lam / 4.2), sw, 1, 0);
    }
  }
  // twisted wire / rope: diagonal short tubes along y = yc from s0 to s1
  function twist(x, s0, s1, yc, ww, peak, slant) {
    var step = ww * 0.62, a = ww * 0.5 * (slant || 1);
    for (var s = s0; s <= s1; s += step) tube(x, [[s - a, yc - ww * 0.5], [s + a, yc + ww * 0.5]], ww * 0.62, peak, 1.3);
  }
  // feather (leaf shape) pointing along angle ang
  function featherPath(x, bx, by, ang, len, wid) {
    var ca = Math.cos(ang), sa = Math.sin(ang);
    function P(u, v) { return [bx + ca * u - sa * v, by + sa * u + ca * v]; }
    var p0 = P(0, 0), p1 = P(len * 0.35, wid), p2 = P(len, wid * 0.15), p3 = P(len * 0.35, -wid), tip = P(len * 1.02, 0);
    x.beginPath(); x.moveTo(p0[0], p0[1]);
    x.quadraticCurveTo(p1[0], p1[1], tip[0], tip[1]);
    x.quadraticCurveTo(p3[0], p3[1], p0[0], p0[1]);
    x.closePath();
    return { P: P, p2: p2 };
  }
  function feather(xh, xa, bx, by, ang, len, wid, t) {
    xh.strokeStyle = '#000'; xh.lineWidth = Math.max(1, t * 0.06);
    var f = featherPath(xh, bx, by, ang, len, wid);
    xh.stroke();
    var a0 = f.P(len * 0.4, -wid), a1 = f.P(len * 0.4, wid);
    var g = xh.createLinearGradient(a0[0], a0[1], a1[0], a1[1]);
    g.addColorStop(0, gray(0.25)); g.addColorStop(0.5, gray(0.85)); g.addColorStop(1, gray(0.3));
    xh.fillStyle = g; featherPath(xh, bx, by, ang, len, wid); xh.fill();
    // barbs
    xh.strokeStyle = gray(0.45); xh.lineWidth = Math.max(0.5, t * 0.025);
    for (var k = 1; k < 6; k++) {
      var u = len * (0.15 + k * 0.13), q0 = f.P(u, 0), qa = f.P(u + len * 0.08, wid * 0.7), qb = f.P(u + len * 0.08, -wid * 0.7);
      xh.beginPath(); xh.moveTo(qa[0], qa[1]); xh.lineTo(q0[0], q0[1]); xh.lineTo(qb[0], qb[1]); xh.stroke();
    }
    var r0 = f.P(0, 0), r1 = f.P(len * 0.92, 0);
    xh.strokeStyle = gray(1); xh.lineWidth = Math.max(0.7, t * 0.045);
    xh.beginPath(); xh.moveTo(r0[0], r0[1]); xh.lineTo(r1[0], r1[1]); xh.stroke();
    if (xa) {
      xa.fillStyle = '#fff'; featherPath(xa, bx, by, ang, len, wid); xa.fill();
      xa.strokeStyle = '#000'; xa.lineWidth = Math.max(1, t * 0.045); xa.stroke();
    }
  }

  /* ---------- portrait borders ---------- */
  var BORDER_IDS = ['iron', 'bronze', 'silver', 'gold', 'frost', 'tide', 'ember', 'jarl'];
  var borderCache = new Cache(96), borderUrlCache = new Cache(64);

  function buildBorder(id, S, dpr) {
    var t = S * 0.12, r = rng(hashStr('border-' + id)), h = deco(S, S), a1 = null, a2 = null, g = null, ext = null;
    var o = { W: S, H: S, pad: 0, r: t * 0.32, t: t, hole: { r: t * 0.1 }, prof: profBand, hs: t * 0.42, ds: t * 0.34,
      mats: { base: MAT.iron }, cv: {}, dpr: dpr };
    var yc = t / 2, s0 = t * 0.92, s1 = S - t * 0.92, L = s1 - s0, hw;
    function bosses(rad, ring) {
      around([h], S, function () {
        if (ring) ringTube(h, yc, yc, rad * 1.18, t * 0.1, 0.8);
        dome(h, yc, yc, rad, 1);
      });
    }
    switch (id) {
      case 'iron':
        o.prof = profPlate; o.hs = t * 0.38;
        around([h], S, function () {
          dome(h, S * 0.36, yc, t * 0.17, 0.9); dome(h, S * 0.64, yc, t * 0.17, 0.9);
        });
        bosses(t * 0.24);
        break;
      case 'bronze':
        o.mats.base = MAT.bronze;
        hw = Math.max(4, Math.round(L / (t * 0.62)));
        around([h], S, function () { interlace(h, s0, s1, yc, t * 0.15, t * 0.15, hw); });
        bosses(t * 0.33, true);
        break;
      case 'silver':
        o.mats.base = MAT.silver; o.prof = profFlat; o.hs = t * 0.4;
        around([h], S, function () {
          twist(h, 0, S, t * 0.14, t * 0.22, 0.95);
          twist(h, t * 0.86, S - t * 0.86, t * 0.86, t * 0.2, 0.9);
          for (var s = s0 + t * 0.2; s < s1 - t * 0.1; s += t * 0.34) dome(h, s, yc, t * 0.075, 0.7);
        });
        bosses(t * 0.28, true);
        break;
      case 'gold':
        o.mats.base = MAT.gold; o.mats.a1 = MAT.garnet;
        a1 = deco(S, S);
        hw = Math.max(4, Math.round((L / 2 - t * 0.3) / (t * 0.42)));
        around([h, a1], S, function () {
          interlace(h, s0, S / 2 - t * 0.3, yc, t * 0.11, t * 0.1, hw);
          interlace(h, S / 2 + t * 0.3, s1, yc, t * 0.11, t * 0.1, hw);
          ringTube(h, S / 2, yc, t * 0.27, t * 0.09, 0.9);
          dome(h, S / 2, yc, t * 0.21, 1.05); disc(a1, S / 2, yc, t * 0.21);
        });
        around([h, a1], S, function () {
          ringTube(h, yc, yc, t * 0.38, t * 0.11, 0.9);
          dome(h, yc, yc, t * 0.29, 1.1); disc(a1, yc, yc, t * 0.29);
        });
        break;
      case 'frost':
        o.mats.base = MAT.coldiron; o.mats.a1 = MAT.ice; o.prof = profPlate; o.hs = t * 0.38;
        a1 = deco(S, S); ext = deco(S, S); g = deco(S, S);
        o.glowCol = [0.9, 1.0, 1.1];
        around([h], S, function () { dome(h, S / 2, yc, t * 0.17, 0.9); });
        // glints of light caught in the ice
        for (var gk = 0; gk < 60; gk++) {
          var gx = r() * S, gy = gk < 40 ? r() * t : t + r() * S * 0.5, gs = Math.max(0.6, t * (0.02 + 0.03 * r()));
          if (gk >= 40) gx = r() < 0.5 ? r() * t * 0.8 : S - r() * t * 0.8;
          g.globalAlpha = 0.5 + 0.5 * r(); disc(g, gx, gy, gs);
        }
        g.globalAlpha = 1;
        bosses(t * 0.24);
        // ice crust: built up from many soft overlapping lumps (smooth, glassy mass), heavy on top
        h.globalCompositeOperation = 'lighter'; a1.globalCompositeOperation = 'lighter';
        for (var k = 0; k < 260; k++) {
          var side = r(), bx, by, br;
          if (side < 0.6) { bx = r() * S; by = t * (0.0 + 0.95 * r()); br = t * (0.18 + 0.3 * r()); }
          else { bx = side < 0.8 ? t * (0.05 + 0.85 * r()) : S - t * (0.05 + 0.85 * r()); by = t + Math.pow(r(), 2.2) * S * 0.6; br = t * (0.1 + 0.22 * r()) * (1 - by / S); }
          dome(h, bx, by, br, 0.24 + 0.16 * r());
          a1.globalAlpha = 0.5; disc(a1, bx, by, br * 0.9); a1.globalAlpha = 1;
        }
        // rime speckle over the whole band
        for (k = 0; k < 260; k++) { a1.globalAlpha = 0.18; disc(a1, r() * S, r() * S, t * (0.03 + 0.06 * r())); }
        a1.globalAlpha = 1;
        h.globalCompositeOperation = 'source-over'; a1.globalCompositeOperation = 'source-over';
        // icicles hanging from the top band into the opening (max ~5% of size)
        var nIc = 9, xs = t * 1.1;
        for (k = 0; k < nIc; k++) {
          var ix = xs + (S - 2 * xs) * (k + 0.2 + 0.6 * r()) / nIc, il = t * (0.12 + 0.45 * r()), iw = t * (0.13 + 0.1 * r());
          var top = t * 0.8;
          var gI = h.createLinearGradient(ix - iw, 0, ix + iw, 0);
          gI.addColorStop(0, gray(0.25)); gI.addColorStop(0.45, gray(0.9)); gI.addColorStop(1, gray(0.3));
          [h, a1, ext].forEach(function (cx, j) {
            cx.fillStyle = j === 0 ? gI : '#fff';
            cx.beginPath(); cx.moveTo(ix - iw, top); cx.quadraticCurveTo(ix - iw * 0.4, top + t * 0.2 + il * 0.6, ix + iw * 0.1, t + il);
            cx.quadraticCurveTo(ix + iw * 0.3, top + il * 0.5, ix + iw, top); cx.closePath(); cx.fill();
          });
        }
        break;
      case 'tide':
        o.mats.base = MAT.tide; o.mats.a1 = MAT.rope; o.mats.a2 = MAT.barnacle;
        a1 = deco(S, S); a2 = deco(S, S);
        around([h, a1], S, function () {
          twist(h, s0 - t * 0.2, s1 + t * 0.2, yc, t * 0.36, 1, 1.15);
          a1.strokeStyle = '#fff'; a1.lineWidth = t * 0.44; a1.beginPath(); a1.moveTo(s0 - t * 0.3, yc); a1.lineTo(s1 + t * 0.3, yc); a1.stroke();
        });
        around([h, a1], S, function (c) {
          ringTube(h, yc, yc, t * 0.36, t * 0.1, 0.8); dome(h, yc, yc, t * 0.28, 1);
          a1.fillStyle = '#000'; a1.beginPath(); a1.arc(yc, yc, t * 0.45, 0, 7); a1.fill();
        });
        // barnacle clusters on two corners and a few strays
        var spots = [[yc, yc, 7], [S - yc, S - yc, 7], [S - yc, yc, 3], [S * 0.35, S - yc, 2], [yc, S * 0.6, 2]];
        spots.forEach(function (sp) {
          for (var n = 0; n < sp[2]; n++) {
            var ang = r() * 6.28, dist = n === 0 ? 0 : t * (0.25 + 0.35 * r()), rb = t * (n === 0 ? 0.22 : 0.1 + 0.1 * r());
            var bx = sp[0] + Math.cos(ang) * dist, by = sp[1] + Math.sin(ang) * dist;
            dome(h, bx, by, rb, 1.2);
            var gc = h.createRadialGradient(bx, by, 0, bx, by, rb * 0.5);
            gc.addColorStop(0, gray(0.35)); gc.addColorStop(1, 'rgba(0,0,0,0)');
            h.fillStyle = gc; h.beginPath(); h.arc(bx, by, rb * 0.5, 0, 7); h.fill();
            disc(a2, bx, by, rb);
          }
        });
        break;
      case 'ember':
        o.mats.base = MAT.black; o.prof = profPlate; o.hs = t * 0.38;
        g = deco(S, S);
        bosses(t * 0.22);
        g.globalCompositeOperation = 'lighter';
        var cracks = [];
        function crackWalk(sd, x0, y0, ang0, len, depth) {
          var pts = [[x0, y0]], px = x0, py = y0, seg = t * 0.14, n = Math.max(3, Math.round(len / seg));
          for (var st = 0; st < n; st++) {
            ang0 += (r() - 0.5) * 1.4;
            px += Math.cos(ang0) * seg; py = Math.max(t * 0.06, Math.min(t * 0.94, py + Math.sin(ang0) * seg));
            pts.push([px, py]);
            if (depth < 1 && r() < 0.12) crackWalk(sd, px, py, ang0 + (r() < 0.5 ? 1 : -1) * (0.6 + r() * 0.6), len * 0.45, depth + 1);
          }
          cracks.push([sd, pts, depth]);
        }
        for (k = 0; k < 8; k++) {
          var sAlong = t * 1.3 + ((k >> 2) + 0.15 + 0.7 * r()) / 2 * (S - 2.6 * t);
          crackWalk(k % 4, sAlong, t * (0.2 + 0.6 * r()), (r() < 0.5 ? 0 : Math.PI) + (r() - 0.5) * 1.2, t * (1.4 + 1.8 * r()), 0);
        }
        cracks.forEach(function (cr) {
          g.save(); g.translate(S / 2, S / 2); g.rotate(cr[0] * Math.PI / 2); g.translate(-S / 2, -S / 2);
          var wd = cr[2] ? 0.6 : 1;
          var pass = [[t * 0.42, 0.05], [t * 0.18 * wd, 0.16], [t * 0.07 * wd, 0.5], [Math.max(0.7, t * 0.028 * wd), 1]];
          for (var q = 0; q < pass.length; q++) { g.strokeStyle = 'rgba(255,255,255,' + pass[q][1] + ')'; g.lineWidth = Math.max(0.6, pass[q][0]); path(g, cr[1]); g.stroke(); }
          g.restore();
        });
        o.glowCut = 0.9;
        o.glowCol = [1.7, 0.62, 0.12];
        break;
      case 'jarl':
        o.mats.base = MAT.gold; o.mats.a1 = MAT.lacquer;
        a1 = deco(S, S);
        // black lacquered channel all the way round
        around([h, a1], S, function () {
          a1.strokeStyle = '#fff'; a1.lineWidth = t * 0.44; a1.lineCap = 'butt';
          a1.beginPath(); a1.moveTo(t * 2.6, yc); a1.lineTo(S - t * 2.6, yc); a1.stroke(); a1.lineCap = 'round';
        });
        // gold studs at mid-side
        around([h, a1], S, function () {
          ringTube(h, S / 2, yc, t * 0.24, t * 0.08, 0.8); dome(h, S / 2, yc, t * 0.17, 1);
          disc(a1, S / 2, yc, t * 0.3, '#000');
          dome(h, S / 2 - t * 0.55, yc, t * 0.08, 0.8); disc(a1, S / 2 - t * 0.55, yc, t * 0.1, '#000');
          dome(h, S / 2 + t * 0.55, yc, t * 0.08, 0.8); disc(a1, S / 2 + t * 0.55, yc, t * 0.1, '#000');
        });
        // raven wings: black feathers edged in gold, fanning from each corner along both sides
        around([h, a1], S, function () {
          var lens = [3.4, 2.7, 2.0], spread = [0.26, 0.0, -0.24];
          for (var j = 0; j < lens.length; j++) {
            var len = t * lens[j], ang = Math.atan2(spread[j] * t, len);
            feather(h, a1, yc, yc, ang, len, t * 0.32, t);
            feather(h, a1, yc, yc, Math.PI / 2 - ang, len, t * 0.32, t);
          }
          a1.strokeStyle = '#000'; a1.lineWidth = Math.max(1, t * 0.05);
          ringTube(h, yc, yc, t * 0.36, t * 0.1, 0.9); dome(h, yc, yc, t * 0.28, 1.1);
          disc(a1, yc, yc, t * 0.43, '#000');
        });
        break;
      default:
        warn('unknown border id "' + id + '", drawing plain iron');
        o.prof = profPlate;
        bosses(t * 0.22);
    }
    o.cv.h = h.canvas;
    if (a1) o.cv.a1 = a1.canvas;
    if (a2) o.cv.a2 = a2.canvas;
    if (g) o.cv.g = g.canvas;
    if (ext) o.cv.ext = ext.canvas;
    return renderFrame(o);
  }
  function borderCanvas(id, size) {
    if (!fin(size) || size <= 0) return null;
    var known = BORDER_IDS.indexOf(id) >= 0;
    if (!known) warn('unknown border id "' + id + '", drawing plain iron');
    var dpr = getDPR(), S = Math.max(8, Math.round(size * dpr)), key = (known ? id : '?') + '|' + S;
    var c = borderCache.get(key);
    if (c) return c;
    try { c = buildBorder(known ? id : '?', S, dpr); }
    catch (e) { warn('border "' + id + '" failed: ' + e); c = fallbackFrame(S, S, S * 0.12); }
    return borderCache.set(key, c);
  }
  function fallbackFrame(W, H, t) {
    var c = mk(W, H), x = c.getContext('2d');
    x.strokeStyle = '#555'; x.lineWidth = t; x.strokeRect(t / 2, t / 2, W - t, H - t);
    return c;
  }

  /* ---------- rarity card frames ---------- */
  var RARITY = {
    common:    { base: 'ironlight', gem: null, bracket: false },
    rare:      { base: 'blued', gem: 'sapphire', bracket: true },
    epic:      { base: 'violet', gem: 'amethyst', bracket: true, enamel: true },
    legendary: { base: 'gold', gem: 'garnet', bracket: true, crest: true }
  };
  var rarityCache = new Cache(96);
  function buildRarity(name, W, H, dpr, cw, ch) {
    var spec = RARITY[name];
    var t = Math.max(2.5, Math.min(7, Math.min(cw, ch) * 0.045)) * dpr;
    var h = deco(W, H), a1 = null, ext = deco(W, H);
    var o = { W: W, H: H, pad: 0, r: t * 0.7, t: t, hole: { r: t * 0.25 }, prof: profThin, hs: t * 0.45, ds: t * 0.4,
      mats: { base: MAT[spec.base] }, cv: {}, dpr: dpr };
    if (spec.gem || spec.enamel) { a1 = deco(W, H); o.mats.a1 = MAT[spec.gem || 'enamel']; }
    if (spec.enamel) { o.mats.a2 = MAT.enamel; o.cv.a2 = null; }
    var corners = [[1, 0, 0, 1, 0, 0], [-1, 0, 0, 1, W, 0], [1, 0, 0, -1, 0, H], [-1, 0, 0, -1, W, H]];
    var a2 = spec.enamel ? deco(W, H) : null;
    if (a2) {
      a2.strokeStyle = '#fff'; a2.lineWidth = t * 0.28;
      a2.strokeRect(t * 0.5, t * 0.5, W - t, H - t);
    }
    corners.forEach(function (m) {
      [h, a1, ext, a2].forEach(function (x) { if (x) { x.save(); x.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]); } });
      if (spec.bracket) {
        var bl = t * (spec.crest ? 4.2 : 3.4), bw = t * 1.75;
        [h, ext].forEach(function (x, j) {
          x.fillStyle = j === 0 ? gray(0.62) : '#fff';
          x.beginPath(); x.moveTo(0, 0); x.lineTo(bl, 0); x.quadraticCurveTo(bl * 0.75, bw * 0.55, bw, bw);
          x.quadraticCurveTo(bw * 0.55, bl * 0.75, 0, bl); x.closePath(); x.fill();
        });
        h.strokeStyle = gray(0.85); h.lineWidth = Math.max(0.7, t * 0.12);
        h.beginPath(); h.moveTo(bl * 0.9, t * 0.3); h.quadraticCurveTo(bl * 0.7, bw * 0.5, bw * 0.95, bw * 0.95); h.quadraticCurveTo(bw * 0.5, bl * 0.7, t * 0.3, bl * 0.9); h.stroke();
        if (a2) { a2.fillStyle = '#000'; a2.fillRect(0, 0, bw * 1.1, bw * 1.1); }
      }
      if (spec.gem) {
        var gx = t * 1.0, gr2 = t * (spec.crest ? 0.62 : 0.52);
        ringTube(h, gx, gx, gr2 * 1.25, t * 0.22, 0.9);
        dome(h, gx, gx, gr2, 1.15); if (a1) disc(a1, gx, gx, gr2);
      } else {
        dome(h, t * 0.5, t * 0.5, t * 0.32, 0.8);
      }
      [h, a1, ext, a2].forEach(function (x) { if (x) x.restore(); });
    });
    if (spec.crest) { // small crest at top and bottom centre
      [0, 1].forEach(function (b) {
        var cy = b ? H - t * 0.5 : t * 0.5;
        [h, ext].forEach(function (x, j) {
          x.fillStyle = j === 0 ? gray(0.62) : '#fff';
          x.beginPath(); x.ellipse ? x.ellipse(W / 2, cy, t * 2.0, t * 0.95, 0, 0, Math.PI * 2) : x.arc(W / 2, cy, t, 0, 7); x.fill();
        });
        ringTube(h, W / 2, cy, t * 0.6, t * 0.2, 0.9);
        dome(h, W / 2, cy, t * 0.45, 1.15); disc(a1, W / 2, cy, t * 0.45);
      });
    }
    o.cv.h = h.canvas; o.cv.ext = ext.canvas;
    if (a1) o.cv.a1 = a1.canvas;
    if (a2) o.cv.a2 = a2.canvas;
    return renderFrame(o);
  }

  /* ---------- plates ---------- */
  var plateCache = new Cache(160);
  var RIMS = { iron: 1, bronze: 1, silver: 1, gold: 1 };
  function buildPlate(kind, w, h, radius, rivets, rim, dpr) {
    var pad = Math.round(4 * dpr), W = Math.round(w * dpr) + pad * 2, H = Math.round(h * dpr) + pad * 2;
    var t = Math.max(3, Math.min(10, Math.min(w, h) * 0.1)) * dpr;
    var hd = deco(W, H);
    var o = { W: W, H: H, pad: pad, r: radius * dpr, t: t, hole: null, prof: profPlate, hs: t * 0.5, ds: t * 0.55,
      mats: { base: MAT[rim] }, cv: { h: hd.canvas }, dpr: dpr, shadow: true };
    if (TEX_GEN[kind]) o.fill = kind; else o.flat = [0.2, 0.19, 0.18];
    if (rivets) {
      var rr = Math.max(1.2 * dpr, t * 0.3), R = radius * dpr, off = R > t / 2 ? R - (R - t / 2) * 0.7071 : t / 2;
      var x0 = pad + off, y0 = pad + off, x1 = W - pad - off, y1 = H - pad - off;
      [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].forEach(function (p) { dome(hd, p[0], p[1], rr, 1); });
      var nx = Math.floor(w / 170), ny = Math.floor(h / 170), k;
      for (k = 1; k <= nx; k++) { var px = x0 + (x1 - x0) * k / (nx + 1); dome(hd, px, pad + t / 2, rr * 0.85, 0.9); dome(hd, px, H - pad - t / 2, rr * 0.85, 0.9); }
      for (k = 1; k <= ny; k++) { var py = y0 + (y1 - y0) * k / (ny + 1); dome(hd, pad + t / 2, py, rr * 0.85, 0.9); dome(hd, W - pad - t / 2, py, rr * 0.85, 0.9); }
    }
    return { c: renderFrame(o), pad: pad / dpr };
  }

  /* ---------- public API ---------- */
  WOA.Tex = {
    kinds: function () { return TEX_KINDS.slice(); },
    canvas: function (kind, size) { return texCanvas(kind, size); },
    url: function (kind, size) {
      size = texSize(size);
      var k = TEX_GEN[kind] ? kind : 'iron';
      if (k !== kind) warn('unknown texture kind "' + kind + '", using iron');
      var key = k + '|' + size, u = texUrlCache.get(key);
      if (u) return u;
      try { u = texCanvas(k, size).toDataURL('image/png'); } catch (e) { warn('toDataURL failed: ' + e); u = ''; }
      return texUrlCache.set(key, u);
    },
    apply: function (root) {
      root = root || document.documentElement;
      if (!root || !root.style || !root.style.setProperty) { warn('apply: root has no style'); return; }
      for (var i = 0; i < TEX_KINDS.length; i++) root.style.setProperty('--tex-' + TEX_KINDS[i], 'url("' + WOA.Tex.url(TEX_KINDS[i]) + '")');
    },
    plate: function (ctx, x, y, w, h, kind, opts) {
      if (!ctx || !ctx.drawImage) { warn('plate: no context'); return; }
      if (!fin(x) || !fin(y) || !fin(w) || !fin(h) || w <= 0 || h <= 0) { if (!(w === 0 || h === 0)) warn('plate: bad rectangle'); return; }
      opts = opts || {};
      var dpr = getDPR(), rim = opts.rim || 'iron';
      if (!RIMS[rim]) { warn('plate: unknown rim "' + rim + '", using iron'); rim = 'iron'; }
      if (!TEX_GEN[kind]) warn('plate: unknown kind "' + kind + '", plain fill');
      var radius = fin(opts.radius) ? Math.max(0, Math.min(opts.radius, w / 2, h / 2)) : Math.min(8, w / 2, h / 2);
      var rivets = opts.rivets !== false;
      var wq = Math.round(w * 2) / 2, hq = Math.round(h * 2) / 2;
      var key = [kind, wq, hq, radius, rivets ? 1 : 0, rim, dpr].join('|'), p = plateCache.get(key);
      if (!p) {
        try { p = plateCache.set(key, buildPlate(kind, wq, hq, radius, rivets, rim, dpr)); }
        catch (e) { warn('plate failed: ' + e); ctx.fillStyle = '#333'; ctx.fillRect(x, y, w, h); return; }
      }
      ctx.drawImage(p.c, x - p.pad, y - p.pad, w + p.pad * 2, h + p.pad * 2);
    },
    clearCache: function () { texCanvasCache.clear(); texUrlCache.clear(); texDataCache.clear(); plateCache.clear(); borderCache.clear(); borderUrlCache.clear(); rarityCache.clear(); }
  };

  WOA.Borders = {
    ids: function () { return BORDER_IDS.slice(); },
    canvas: function (id, size) { return borderCanvas(id, size); },
    draw: function (ctx, id, x, y, size) {
      if (!ctx || !ctx.drawImage) { warn('Borders.draw: no context'); return; }
      if (!fin(x) || !fin(y) || !fin(size) || size <= 0) { warn('Borders.draw: bad rectangle'); return; }
      var c = borderCanvas(id, size);
      if (c) ctx.drawImage(c, x, y, size, size);
    },
    url: function (id, size) {
      size = fin(size) && size > 0 ? size : 128;
      var key = id + '|' + size + '|' + getDPR(), u = borderUrlCache.get(key);
      if (u) return u;
      var c = borderCanvas(id, size);
      try { u = c ? c.toDataURL('image/png') : ''; } catch (e) { warn('Borders.url failed: ' + e); u = ''; }
      return borderUrlCache.set(key, u);
    },
    rarity: function (ctx, rarity, x, y, w, h) {
      if (!ctx || !ctx.drawImage) { warn('Borders.rarity: no context'); return; }
      if (!fin(x) || !fin(y) || !fin(w) || !fin(h) || w <= 0 || h <= 0) { warn('Borders.rarity: bad rectangle'); return; }
      if (!RARITY[rarity]) { warn('Borders.rarity: unknown rarity "' + rarity + '", using common'); rarity = 'common'; }
      var dpr = getDPR(), W = Math.max(4, Math.round(w * dpr)), H = Math.max(4, Math.round(h * dpr));
      var key = rarity + '|' + W + '|' + H, c = rarityCache.get(key);
      if (!c) {
        try { c = buildRarity(rarity, W, H, dpr, w, h); } catch (e) { warn('rarity frame failed: ' + e); c = fallbackFrame(W, H, 3 * dpr); }
        rarityCache.set(key, c);
      }
      ctx.drawImage(c, x, y, w, h);
    }
  };
})();
