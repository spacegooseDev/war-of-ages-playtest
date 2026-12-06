/* War of Ages - painted backgrounds, drawn entirely in code.
   WOA.Scenes.ids(), draw(ctx,id,w,h,time), drawFront(ctx,id,w,h,time), ground(id,w,h), warm(id,w,h)
   Static painting is cached per (id, w, h, DPR); each frame only blits a few layers and adds cheap motion. */
window.WOA = window.WOA || {};
(function (WOA) {
  'use strict';

  var IDS = ['camp', 'frost', 'sea', 'hall'];
  var TAU = Math.PI * 2;
  var warned = {};
  function warnOnce(k, msg) { if (warned[k]) return; warned[k] = 1; try { console.warn(msg); } catch (e) {} }

  function getDPR() {
    var d = WOA.DPR || Math.min(window.devicePixelRatio || 1, 2);
    return Math.max(1, Math.min(2, d || 1));
  }

  /* ---------- deterministic randomness and noise ---------- */
  function rng(seed) {
    var s = seed | 0;
    return function () {
      s = (s + 0x6D2B79F5) | 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash(ix, iy, s) {
    var h = (Math.imul(ix | 0, 374761393) + Math.imul(iy | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  function vnoise(x, y, s, px) {
    var ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, ix1 = ix + 1;
    if (px) { ix = ((ix % px) + px) % px; ix1 = ((ix1 % px) + px) % px; }
    var a = hash(ix, iy, s), b = hash(ix1, iy, s), c = hash(ix, iy + 1, s), d = hash(ix1, iy + 1, s);
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }
  function fbm(x, y, s, oct, px) {
    var v = 0, a = 0.5, t = 0;
    for (var i = 0; i < oct; i++) {
      v += a * vnoise(x, y, s + i * 101, px); t += a;
      x *= 2; y *= 2; if (px) px *= 2; a *= 0.5;
    }
    return v / t;
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function sstep(a, b, v) { var t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function css(c, a) {
    return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (a == null ? 1 : +a.toFixed(3)) + ')';
  }

  /* ---------- canvas helpers ---------- */
  function layer(w, h, d) {
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w * d)); c.height = Math.max(1, Math.ceil(h * d));
    var x = c.getContext('2d');
    x.setTransform(d, 0, 0, d, 0, 0);
    return { c: c, x: x };
  }
  // Low-resolution texture painted per pixel; fn(i, j, out) writes out[0..2] (0-255) and out[3] (0-1).
  function tex(cw, ch, fn) {
    cw = Math.max(2, Math.ceil(cw)); ch = Math.max(2, Math.ceil(ch));
    var c = document.createElement('canvas'); c.width = cw; c.height = ch;
    var x = c.getContext('2d'), img = x.createImageData(cw, ch), d = img.data, o = [0, 0, 0, 1], k = 0;
    for (var j = 0; j < ch; j++) {
      for (var i = 0; i < cw; i++) {
        o[3] = 1; fn(i, j, o);
        d[k] = o[0]; d[k + 1] = o[1]; d[k + 2] = o[2]; d[k + 3] = clamp(o[3], 0, 1) * 255; k += 4;
      }
    }
    x.putImageData(img, 0, 0);
    return c;
  }
  // A ground or sea plane in perspective between yTop and yBot; fn(wx, wz, sx, sy, out).
  function plane(g, hz, yTop, yBot, scale, fn) {
    var cw = Math.ceil(g.w * scale), ch = Math.ceil((yBot - yTop) * scale);
    return tex(cw, ch, function (i, j, o) {
      var sx = (i + 0.5) / scale, sy = yTop + (j + 0.5) / scale;
      var d = Math.max(0.5, sy - hz);
      fn((sx - g.cx) / d, g.U / d, sx, sy, o);
    });
  }
  function grainTile() {
    if (grainTile.c) return grainTile.c;
    var r = rng(77);
    grainTile.c = tex(128, 128, function (i, j, o) {
      var v = r(); o[0] = o[1] = o[2] = v > 0.5 ? 255 : 0; o[3] = Math.abs(v - 0.5) * 2 * 0.55;
    });
    return grainTile.c;
  }
  function applyGrain(ctx, w, h, a) {
    ctx.save();
    ctx.globalAlpha = a;
    var p = ctx.createPattern(grainTile(), 'repeat');
    ctx.fillStyle = p;
    ctx.scale(0.5, 0.5);
    ctx.fillRect(0, 0, w * 2, h * 2);
    ctx.restore();
  }
  function vgrad(ctx, y0, y1, stops) {
    var gr = ctx.createLinearGradient(0, y0, 0, y1);
    for (var i = 0; i < stops.length; i++) gr.addColorStop(stops[i][0], css(stops[i][1], stops[i][2]));
    return gr;
  }
  function glow(ctx, x, y, r, col, a, sy) {
    ctx.save();
    ctx.translate(x, y); ctx.scale(1, sy || 1);
    var gr = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    gr.addColorStop(0, css(col, a));
    gr.addColorStop(0.35, css(col, a * 0.45));
    gr.addColorStop(1, css(col, 0));
    ctx.fillStyle = gr;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.restore();
  }

  /* ---------- landscape pieces ---------- */
  // A mountain ridge with light from the upper left, fading into haze at its base. Returns the y per x step.
  function ridge(ctx, g, o) {
    var step = 2, n = Math.ceil(g.w / step) + 3, ys = new Array(n), minY = 1e9, i, x;
    for (i = 0; i < n; i++) {
      x = (i - 1) * step;
      var xn = (x - g.cx) / g.U, f = o.freq;
      var r = fbm(xn * f + 50, 0.5, o.seed, 5);
      var rd = 1 - Math.abs(2 * fbm(xn * f * 1.6 + 9, 3.1, o.seed + 7, 5) - 1);
      var hh = 0.4 * r + 0.6 * rd * rd;
      ys[i] = o.base - o.amp * o.env(xn) * (0.25 + 0.95 * hh);
      if (ys[i] < minY) minY = ys[i];
    }
    var bot = o.bottom;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-step, bot);
    for (i = 0; i < n; i++) ctx.lineTo((i - 1) * step, ys[i]);
    ctx.lineTo(g.w + step * 2, bot);
    ctx.closePath();
    ctx.fillStyle = vgrad(ctx, minY, bot, [[0, o.top], [1, o.low]]);
    ctx.fill();
    ctx.clip();
    // carved rock and snow texture, lit from the upper left
    if (o.rock) {
      var k0 = o.rockK || 1, rw = g.w * k0, rh = o.rock.h * k0;
      ctx.globalAlpha = o.rockA == null ? 1 : o.rockA;
      ctx.drawImage(o.rock.c, (g.w - rw) * 0.5 + (o.rockOff || 0), o.rock.y0 + o.rock.h - rh, rw, rh);
      ctx.globalAlpha = 1;
    }
    // broad faces turned to the upper left catch the light (slope smoothed so it reads as planes, not stripes)
    if (o.lit) {
      var sm = 6;
      for (i = sm; i < n - sm; i++) {
        var slope = (ys[i + sm] - ys[i - sm]) / (2 * sm * step);
        var lit = clamp(-slope * (o.litK || 1.2), 0, 1);
        if (lit < 0.03) continue;
        var dep = o.amp * 0.6;
        var lg = ctx.createLinearGradient(0, ys[i], 0, ys[i] + dep);
        lg.addColorStop(0, css(o.lit, lit * o.litA)); lg.addColorStop(1, css(o.lit, 0));
        ctx.fillStyle = lg;
        ctx.fillRect((i - 1) * step, ys[i], step + 0.3, dep);
      }
    }
    // haze rising from the base
    if (o.haze) {
      ctx.fillStyle = vgrad(ctx, minY, bot, [[0, o.haze, 0], [o.hazeStart || 0.45, o.haze, 0], [1, o.haze, o.hazeA]]);
      ctx.fillRect(0, minY, g.w, bot - minY);
    }
    ctx.restore();
    // a thin bright edge where the ridge is backlit
    if (o.rim) {
      ctx.save();
      ctx.lineWidth = o.rimW || 1;
      for (i = 0; i < n - 6; i += 5) {
        x = (i - 1) * step;
        var a = o.rimA(x);
        if (a < 0.02) continue;
        ctx.strokeStyle = css(o.rim, a);
        ctx.beginPath(); ctx.moveTo(x, ys[i] + 0.5);
        for (var j = 1; j <= 5; j++) ctx.lineTo(x + j * step, ys[i + j] + 0.5);
        ctx.stroke();
      }
      ctx.restore();
    }
    return { ys: ys, step: step, at: function (xx) { var k2 = clamp(Math.round(xx / step) + 1, 0, n - 1); return ys[k2]; } };
  }

  // shared rock texture for a scene's mountains: fall-line gullies and facets lit from the upper left
  function rockTex(g, y0, y1, seed, light, dark, A) {
    y0 = Math.max(0, y0);
    var sc = 0.4, e = 0.004;
    var hf = function (u, v) { return 0.6 * fbm(u * 4, v * 4, seed, 4) + 0.4 * fbm(u * 10, v * 5, seed + 1, 3); };
    var c = tex(g.w * sc, (y1 - y0) * sc, function (i, j, o) {
      var u = (i / sc - g.cx) / g.U, v = (y0 + j / sc) / g.U;
      var h0 = hf(u, v), lit = clamp(0.5 + ((hf(u + e, v) - h0) + (hf(u, v + e) - h0)) / e * 0.06, 0, 1);
      var snow = sstep(0.55, 0.7, fbm(u * 7, v * 2.5, seed + 3, 3) + (lit - 0.5) * 0.6);
      if (lit > 0.5) { o[0] = light[0]; o[1] = light[1]; o[2] = light[2]; o[3] = ((lit - 0.5) * 2 * 0.6 + snow * 0.35) * A; }
      else { o[0] = dark[0]; o[1] = dark[1]; o[2] = dark[2]; o[3] = (0.5 - lit) * 2 * A * 0.8; }
    });
    return { c: c, y0: y0, h: y1 - y0 };
  }

  function pine(ctx, x, y, hgt, r) {
    // a spruce: many short drooping boughs on a narrow cone, ragged edges
    var tiers = 14 + Math.floor(r() * 8), wb = hgt * (0.17 + r() * 0.06), L = [], R = [], i;
    for (i = 1; i <= tiers; i++) {
      var t = i / tiers, ty = y - hgt + hgt * Math.pow(t, 1.05) * 0.93;
      var tw = wb * (0.15 + 0.85 * Math.pow(t, 0.8)) * (0.7 + r() * 0.6);
      var droop = hgt * (0.02 + 0.02 * t);
      L.push([x - tw, ty + droop, x - tw * (0.2 + r() * 0.25), ty - droop * 0.4]);
      tw = wb * (0.15 + 0.85 * Math.pow(t, 0.8)) * (0.7 + r() * 0.6);
      R.push([x + tw, ty + droop, x + tw * (0.2 + r() * 0.25), ty - droop * 0.4]);
    }
    ctx.beginPath();
    ctx.moveTo(x, y - hgt * 1.04);
    for (i = 0; i < tiers; i++) { ctx.lineTo(R[i][2], R[i][3]); ctx.lineTo(R[i][0], R[i][1]); }
    ctx.lineTo(x + hgt * 0.02, y); ctx.lineTo(x - hgt * 0.02, y);
    for (i = tiers - 1; i >= 0; i--) { ctx.lineTo(L[i][0], L[i][1]); ctx.lineTo(L[i][2], L[i][3]); }
    ctx.closePath();
    ctx.fill();
  }
  function pinesAlong(ctx, rg, g, x0, x1, size, col, seed, dens, maxY) {
    var r = rng(seed);
    ctx.fillStyle = css(col);
    for (var x = x0; x < x1; x += size * (0.18 + r() * 0.35) / (dens || 1)) {
      var xn = (x - g.cx) / g.U;
      if (vnoise(xn * 9, 2, seed) < 0.38) continue;
      if (maxY && rg.at(x) > maxY) continue;
      pine(ctx, x, rg.at(x) + size * 0.25 + r() * size * 0.15, size * (0.6 + r() * 0.6), r);
    }
  }

  // Viking longship in side view. y is the waterline (or ground line) under mid-ship.
  function longship(ctx, x, y, L, dir, o) {
    o = o || {};
    var H = L * 0.1, N = 30, top = [], bot = [], i;
    ctx.save();
    ctx.translate(x, y); ctx.rotate(o.tilt || 0); ctx.scale(dir, 1);
    for (i = 0; i <= N; i++) {
      var u = 2 * i / N - 1, X = u * L * 0.45, au = Math.abs(u);
      top.push([X, -H * (0.6 + 0.85 * Math.pow(au, 2.4))]);
      bot.push([X * (1 - 0.04 * au), H * 0.32 * (1 - Math.pow(au, 1.7)) - H * 0.7 * Math.pow(au, 5)]);
    }
    var bx = L * 0.45, sx = -L * 0.45;
    var hull = function () {
      ctx.beginPath();
      ctx.moveTo(bot[0][0], bot[0][1]);
      for (i = 1; i <= N; i++) ctx.lineTo(bot[i][0], bot[i][1]);
      // bow stem curling up and back
      ctx.bezierCurveTo(bx + L * 0.035, -H * 0.9, bx + L * 0.06, -H * 2.0, bx + L * 0.035, -H * 2.65);
      ctx.quadraticCurveTo(bx + L * 0.01, -H * 3.05, bx - L * 0.012, -H * 2.75);
      ctx.bezierCurveTo(bx + L * 0.02, -H * 2.2, bx + L * 0.012, -H * 1.7, top[N][0], top[N][1]);
      for (i = N - 1; i >= 0; i--) ctx.lineTo(top[i][0], top[i][1]);
      ctx.bezierCurveTo(sx - L * 0.012, -H * 1.6, sx - L * 0.018, -H * 1.95, sx + L * 0.004, -H * 2.35);
      ctx.quadraticCurveTo(sx - L * 0.02, -H * 2.55, sx - L * 0.035, -H * 2.2);
      ctx.bezierCurveTo(sx - L * 0.05, -H * 1.6, sx - L * 0.03, -H * 0.7, bot[0][0], bot[0][1]);
      ctx.closePath();
    };
    var dark = o.dark || [22, 18, 16], lite = o.wood || [92, 66, 46];
    // mast, yard and rigging behind the hull's near side
    var mx = L * 0.04, mtop = -L * 0.42;
    ctx.lineCap = 'round';
    ctx.strokeStyle = css(mix(dark, lite, 0.35));
    ctx.lineWidth = Math.max(1.2, L * 0.011);
    ctx.beginPath(); ctx.moveTo(mx, -H * 0.5); ctx.lineTo(mx, mtop); ctx.stroke();
    var yardY = o.yardLow ? -L * 0.2 : -L * 0.36, yw = L * 0.21;
    ctx.lineWidth = Math.max(1, L * 0.008);
    ctx.beginPath(); ctx.moveTo(mx - yw, yardY + L * 0.012); ctx.lineTo(mx + yw, yardY - L * 0.004); ctx.stroke();
    // furled sail bundle
    ctx.fillStyle = css(o.sail || [96, 84, 70]);
    ctx.beginPath();
    ctx.moveTo(mx - yw * 0.95, yardY + L * 0.012);
    ctx.quadraticCurveTo(mx, yardY + L * 0.045, mx + yw * 0.95, yardY - L * 0.002);
    ctx.quadraticCurveTo(mx, yardY + L * 0.012, mx - yw * 0.95, yardY + L * 0.012);
    ctx.fill();
    var rig = function (w, col) {
      ctx.strokeStyle = col; ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(mx, mtop); ctx.lineTo(bx + L * 0.03, -H * 2.4);
      ctx.moveTo(mx, mtop); ctx.lineTo(sx - L * 0.02, -H * 2.1);
      ctx.moveTo(mx, mtop + L * 0.02); ctx.lineTo(mx + L * 0.16, top[Math.round(N * 0.7)][1]);
      ctx.moveTo(mx, mtop + L * 0.02); ctx.lineTo(mx - L * 0.14, top[Math.round(N * 0.32)][1]);
      ctx.moveTo(mx - yw, yardY + L * 0.012); ctx.lineTo(mx - L * 0.3, top[Math.round(N * 0.17)][1]);
      ctx.moveTo(mx + yw, yardY); ctx.lineTo(mx + L * 0.32, top[Math.round(N * 0.85)][1]);
      ctx.stroke();
    };
    rig(Math.max(0.6, L * 0.0022), css(mix(dark, lite, 0.25), 0.9));
    if (o.frost) {
      rig(Math.max(0.9, L * 0.004), css([225, 238, 248], 0.55));
      ctx.strokeStyle = css([235, 244, 250], 0.85); ctx.lineWidth = Math.max(1, L * 0.006);
      ctx.beginPath(); ctx.moveTo(mx - yw, yardY + L * 0.008); ctx.lineTo(mx + yw, yardY - L * 0.008); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(mx - L * 0.004, -H * 0.5); ctx.lineTo(mx - L * 0.004, mtop); ctx.stroke();
    }
    // hull
    hull();
    var hg = ctx.createLinearGradient(0, -H * 1.4, 0, H * 0.4);
    hg.addColorStop(0, css(lite)); hg.addColorStop(0.45, css(mix(dark, lite, 0.45))); hg.addColorStop(1, css(dark));
    ctx.fillStyle = hg; ctx.fill();
    ctx.save(); ctx.clip();
    // overlapping strakes: a lit upper edge and a dark lower edge on each plank
    for (var s = 1; s <= 5; s++) {
      var f = s / 6;
      ctx.beginPath();
      for (i = 0; i <= N; i++) {
        var yy = lerp(top[i][1], bot[i][1], f);
        if (i === 0) ctx.moveTo(top[i][0], yy); else ctx.lineTo(top[i][0], yy);
      }
      ctx.strokeStyle = css([0, 0, 0], 0.35); ctx.lineWidth = Math.max(0.6, L * 0.003); ctx.stroke();
      ctx.translate(0, Math.max(0.6, L * 0.0025));
      ctx.strokeStyle = css(lite, 0.35); ctx.stroke();
      ctx.translate(0, -Math.max(0.6, L * 0.0025));
    }
    // light falls from the upper left: darken the stern half a touch less than the bow
    var sg = ctx.createLinearGradient(-L * 0.5, 0, L * 0.5, 0);
    sg.addColorStop(0, css([0, 0, 0], dir > 0 ? 0 : 0.35)); sg.addColorStop(1, css([0, 0, 0], dir > 0 ? 0.35 : 0));
    ctx.fillStyle = sg; ctx.fillRect(-L, -H * 4, L * 2, H * 6);
    ctx.restore();
    // shields along the rail
    if (o.shields !== false) {
      var cols = o.shieldCols || [[104, 44, 34], [58, 66, 84], [128, 108, 74]];
      for (i = 0; i < 9; i++) {
        var tt = 0.18 + i * 0.08, k2 = Math.round(tt * N), px = top[k2][0], py = top[k2][1] + H * 0.33, rr = H * 0.34;
        ctx.beginPath(); ctx.arc(px, py, rr, 0, TAU);
        ctx.fillStyle = css(cols[i % cols.length]); ctx.fill();
        ctx.lineWidth = Math.max(0.6, rr * 0.18); ctx.strokeStyle = css([20, 16, 14], 0.9); ctx.stroke();
        ctx.beginPath(); ctx.arc(px - rr * 0.15, py - rr * 0.15, rr * 0.22, 0, TAU);
        ctx.fillStyle = css(o.frost ? [220, 232, 240] : [150, 140, 120], 0.8); ctx.fill();
      }
    }
    // rail highlight or snow
    ctx.beginPath();
    for (i = 0; i <= N; i++) { if (i === 0) ctx.moveTo(top[i][0], top[i][1]); else ctx.lineTo(top[i][0], top[i][1]); }
    ctx.strokeStyle = o.frost ? css([236, 244, 250], 0.95) : css(lite, 0.6);
    ctx.lineWidth = o.frost ? Math.max(1.5, L * 0.008) : Math.max(0.8, L * 0.003);
    ctx.stroke();
    ctx.restore();
  }

  // crisp marks on a ground plane: wind ridges, ripple marks, cracks. Light edge on top, shadow under it.
  function floorMarks(ctx, g, hz, y0, y1, n, seed, light, dark, la, da, lenK) {
    var r = rng(seed);
    ctx.save(); ctx.lineCap = 'round';
    for (var i = 0; i < n; i++) {
      var sy = y0 + (y1 - y0) * Math.pow(r(), 1.25), dd = sy - hz;
      var len = dd * (0.2 + r() * 0.8) * (lenK || 1), sx = r() * (g.w + len) - len * 0.5;
      var bend = (r() - 0.5) * dd * 0.04, th = Math.max(0.6, dd * 0.008);
      ctx.lineWidth = th;
      ctx.strokeStyle = css(light, la * (0.4 + r() * 0.6));
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(sx + len * 0.5, sy + bend, sx + len, sy); ctx.stroke();
      ctx.strokeStyle = css(dark, da * (0.4 + r() * 0.6));
      ctx.beginPath(); ctx.moveTo(sx + len * 0.05, sy + th * 1.2); ctx.quadraticCurveTo(sx + len * 0.5, sy + bend + th * 1.2, sx + len * 0.95, sy + th * 1.2); ctx.stroke();
    }
    ctx.restore();
  }

  function waterStreaks(ctx, g, y0, y1, seed, col, a, count) {
    var r = rng(seed);
    ctx.save();
    for (var i = 0; i < count; i++) {
      var t = Math.pow(r(), 1.6), y = y0 + (y1 - y0) * t;
      var len = g.U * (0.03 + r() * 0.25) * (0.4 + t);
      var x = r() * (g.w + len) - len;
      ctx.fillStyle = css(r() < 0.5 ? col : [0, 0, 0], a * (0.3 + r() * 0.7));
      ctx.fillRect(x, y, len, Math.max(0.6, 0.5 + t * 1.5));
    }
    ctx.restore();
  }

  // mirror the strip above the horizon into the water with a gentle ripple
  function reflect(ctx, src, d, g, hz, depth, seed) {
    var sliceH = 2;
    for (var y = 0; y < depth; y += sliceH) {
      var t = y / depth;
      var off = (vnoise(y * 0.15, 0, seed) - 0.5) * (1 + t * 10) + Math.sin(y * 0.9) * t * 2;
      var sy = hz - y - sliceH;
      if (sy < 0) break;
      ctx.drawImage(src, 0, sy * d, src.width, sliceH * d, off, hz + y, g.w, sliceH);
    }
  }

  function vignette(g, d, o) {
    var L = layer(g.w, g.h, d), x = L.x;
    // clear inside the centre box (x 25-75%, y 20-72%) so only the edge strips need drawing each frame
    var r = Math.sqrt(g.w * g.w + g.h * g.h) * 0.62, r0 = Math.min(r * 0.75, Math.hypot(g.w * 0.32, g.h * 0.31));
    var gr = x.createRadialGradient(g.cx, g.h * 0.46, r0, g.cx, g.h * 0.46, Math.max(r, r0 + 1));
    gr.addColorStop(0, 'rgba(0,0,0,0)');
    gr.addColorStop(0.5, css(o.col || [0, 0, 0], (o.a || 0.55) * 0.35));
    gr.addColorStop(1, css(o.col || [0, 0, 0], o.a || 0.55));
    x.fillStyle = gr; x.fillRect(0, 0, g.w, g.h);
    if (o.bottom) {
      x.fillStyle = vgrad(x, g.h * 0.72, g.h, [[0, [0, 0, 0], 0], [1, [0, 0, 0], o.bottom]]);
      x.fillRect(0, g.h * 0.72, g.w, g.h * 0.28);
    }
    return L.c;
  }
  function drawVig(ctx, c, w, h) {
    var sx = c.width / w, sy = c.height / h;
    var strip = function (x0, y0, ww, hh) { ctx.drawImage(c, x0 * sx, y0 * sy, ww * sx, hh * sy, x0, y0, ww, hh); };
    strip(0, 0, w, h * 0.15);
    strip(0, h * 0.72, w, h * 0.28);
    strip(0, h * 0.15, w * 0.18, h * 0.57);
    strip(w * 0.82, h * 0.15, w * 0.18, h * 0.57);
  }

  // periodic cloud or mist band, painted at low resolution and scrolled sideways each frame
  function cloudBand(g, y0, y1, scale, seed, fn) {
    var bw = g.w, bh = y1 - y0;
    var P = Math.max(2, Math.round(bw / g.U * 3));
    var c = tex(bw * scale, bh * scale, function (i, j, o) {
      var u = i / (bw * scale) * P, v = (j + 0.5) / (bh * scale);
      fn(u, v, P, (i + 0.5) / scale, y0 + (j + 0.5) / scale, o);
    });
    // crop away empty rows so each frame blends as few pixels as possible
    var dd = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, top = c.height, bot = -1, rr, cc;
    for (rr = 0; rr < c.height; rr++) {
      for (cc = 0; cc < c.width; cc++) if (dd[(rr * c.width + cc) * 4 + 3] > 2) break;
      if (cc < c.width) { if (rr < top) top = rr; bot = rr; }
    }
    if (bot < 0) return null;
    top = Math.max(0, top - 1); bot = Math.min(c.height - 1, bot + 1);
    var full = document.createElement('canvas');
    full.width = Math.max(1, Math.ceil(bw)); full.height = Math.max(1, Math.ceil((bot - top + 1) / scale));
    full.getContext('2d').drawImage(c, 0, top, c.width, bot - top + 1, 0, 0, full.width, full.height);
    return { c: full, y: y0 + top / scale, h: (bot - top + 1) / scale, w: bw };
  }
  function drawBand(ctx, b, off, alpha) {
    if (!b) return;
    var o = ((off % b.w) + b.w) % b.w;
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.drawImage(b.c, -o, b.y, b.w, b.h);
    ctx.drawImage(b.c, b.w - o - 0.5, b.y, b.w + 0.5, b.h);
    ctx.globalAlpha = 1;
  }

  // particles without state: position is a pure function of time
  function makeParts(n, seed) {
    var r = rng(seed), p = [];
    for (var i = 0; i < n; i++) p.push([r(), r(), r(), r(), r()]);
    return p;
  }
  function stars(ctx, g, yMax, n, seed, fade) {
    var r = rng(seed);
    for (var i = 0; i < n; i++) {
      var x = r() * g.w, y = Math.pow(r(), 1.3) * yMax, b = r();
      var a = (1 - y / yMax) * (0.25 + 0.75 * b * b) * (fade ? fade(x, y) : 1);
      if (a < 0.03) continue;
      var s = b > 0.94 ? 1.6 : b > 0.7 ? 1.1 : 0.7;
      ctx.fillStyle = css(b > 0.5 ? [225, 232, 255] : [255, 236, 214], a);
      ctx.fillRect(x, y, s, s);
      if (b > 0.97) { ctx.fillStyle = css([220, 230, 255], a * 0.25); ctx.fillRect(x - 1.5, y - 1.5, s + 3, s + 3); }
    }
  }

  function geom(w, h) {
    return { w: w, h: h, U: Math.min(h, w * 0.9), cx: w / 2, gt: h * 0.62 };
  }

  /* =====================================================================
     CAMP - a fjord at dusk
     ===================================================================== */
  function buildCamp(g, d) {
    var w = g.w, h = g.h, U = g.U, cx = g.cx, hz = h * 0.6;
    var S = layer(w, h, d), x = S.x;
    var sunX = cx - 0.5 * U, sunY = hz - 0.02 * U;
    // sky
    x.fillStyle = vgrad(x, 0, hz, [[0, [6, 10, 22]], [0.4, [16, 24, 46]], [0.7, [40, 44, 72]], [0.88, [92, 74, 92]], [1, [150, 104, 92]]]);
    x.fillRect(0, 0, w, hz + 2);
    x.globalCompositeOperation = 'lighter';
    glow(x, sunX, sunY, U * 1.1, [120, 70, 40], 0.55, 0.55);
    glow(x, sunX, sunY, U * 0.35, [255, 170, 100], 0.5, 0.6);
    x.globalCompositeOperation = 'source-over';
    // cooler toward the right
    var cg = x.createLinearGradient(0, 0, w, 0);
    cg.addColorStop(0, 'rgba(0,0,0,0)'); cg.addColorStop(1, css([10, 18, 40], 0.45));
    x.fillStyle = cg; x.fillRect(0, 0, w, hz);
    stars(x, g, hz * 0.75, Math.round(w * h / 2600), 11, function (sx, sy) {
      var dd = Math.hypot(sx - sunX, (sy - sunY) * 1.6) / U; return sstep(0.35, 0.9, dd);
    });
    // mountains: far end of the fjord to the near cliffs
    var rock = rockTex(g, hz - 0.75 * U, hz, 301, [190, 150, 166], [4, 4, 12], 0.38);
    ridge(x, g, { seed: 3, base: hz, amp: 0.13 * U, freq: 2.2, bottom: hz + 1,
      env: function (xn) { return 0.35 + 0.65 * sstep(0.05, 0.6, Math.abs(xn + 0.1)); },
      top: [58, 50, 72], low: [100, 80, 96], rock: rock, rockA: 0.3, rockK: 0.7, haze: [146, 108, 112], hazeA: 0.75,
      rim: [255, 190, 130], rimW: 1.2, rimA: function (sx) { return 0.8 * (1 - sstep(0, 0.6 * U, Math.abs(sx - sunX))); } });
    ridge(x, g, { seed: 8, base: hz, amp: 0.3 * U, freq: 2.6, bottom: hz + 1,
      env: function (xn) { return Math.max(sstep(0.12, 0.55, xn), sstep(0.62, 1.0, -xn)); },
      top: [26, 26, 42], low: [36, 34, 52], rock: rock, rockA: 0.38, rockK: 0.9, lit: [190, 150, 160], litA: 0.1, haze: [58, 50, 72], hazeA: 0.55 });
    var r3 = ridge(x, g, { seed: 15, base: hz, amp: 0.46 * U, freq: 2.0, bottom: hz + 1,
      env: function (xn) { return Math.max(sstep(0.3, 0.8, xn), sstep(0.78, 1.2, -xn)); },
      top: [20, 21, 34], low: [30, 30, 46], rock: rock, rockA: 0.35, rockK: 1.2, rockOff: U * 0.3, lit: [140, 120, 140], litA: 0.2, haze: [64, 58, 80], hazeA: 0.75 });
    pinesAlong(x, r3, g, 0, w, U * 0.022, [20, 21, 32], 21, 1.4, hz - 0.06 * U);
    var r4 = ridge(x, g, { seed: 22, base: hz, amp: 0.7 * U, freq: 1.4, bottom: hz + 1,
      env: function (xn) { return Math.max(sstep(0.5, 1.1, xn), sstep(0.85, 1.4, -xn)); },
      top: [11, 12, 19], low: [16, 17, 26], rock: rock, rockA: 0.25, rockK: 1.6, rockOff: -U * 0.2, haze: [36, 34, 50], hazeA: 0.55 });
    pinesAlong(x, r4, g, 0, w, U * 0.04, [8, 9, 14], 29, 1.4, hz - 0.08 * U);
    // dark forest along the foot of the mountains, where they meet the water
    var rf = rng(37);
    x.fillStyle = css([12, 13, 20]);
    for (var fxx = 0; fxx < w; fxx += U * (0.006 + rf() * 0.008)) {
      var tall = hz - Math.min(r3.at(fxx), r4.at(fxx));
      if (tall < 0.08 * U) continue;
      pine(x, fxx, hz + 1, U * (0.025 + rf() * 0.03) * Math.min(1, tall / (0.25 * U)), rf);
    }
    // reflection into the fjord
    var snap = document.createElement('canvas'); snap.width = S.c.width; snap.height = S.c.height;
    snap.getContext('2d').drawImage(S.c, 0, 0);
    x.fillStyle = css([20, 22, 34]); x.fillRect(0, hz, w, h - hz);
    reflect(x, snap, d, g, hz, h - hz, 5);
    x.fillStyle = vgrad(x, hz, h, [[0, [14, 18, 34], 0.25], [0.3, [10, 14, 28], 0.5], [1, [6, 8, 16], 0.8]]);
    x.fillRect(0, hz, w, h - hz);
    // keep the middle calm and dark for the menu
    var mg = x.createRadialGradient(cx, hz + (h - hz) * 0.4, 0, cx, hz + (h - hz) * 0.4, U * 0.5);
    mg.addColorStop(0, css([4, 6, 14], 0.35)); mg.addColorStop(1, css([4, 6, 14], 0));
    x.fillStyle = mg; x.fillRect(0, hz, w, h - hz);
    waterStreaks(x, g, hz + 1, h, 41, [140, 120, 140], 0.18, Math.round(w / 2));
    // horizon line of light under the sun
    x.globalCompositeOperation = 'lighter';
    glow(x, sunX, hz + 2, U * 0.4, [200, 120, 80], 0.35, 0.06);
    x.globalCompositeOperation = 'source-over';

    // shore: shingle beach in the foreground, higher on the left where the camp stands
    var shoreY = function (sx) {
      var xn = (sx - cx) / U;
      var lft = sstep(0.2, 0.62, -xn), rgt = sstep(0.25, 0.68, xn);
      return hz + U * (0.42 - 0.31 * lft - 0.3 * rgt + (fbm(xn * 6, 0.5, 17, 4) - 0.5) * 0.07 * (lft + rgt + 0.3));
    };
    x.beginPath(); x.moveTo(0, h);
    for (var sx = 0; sx <= w + 4; sx += 4) x.lineTo(sx, shoreY(sx) + (vnoise(sx * 0.05, 3, 9) - 0.5) * 3);
    x.lineTo(w, h); x.closePath();
    x.fillStyle = vgrad(x, hz, h, [[0, [44, 40, 44]], [0.4, [30, 27, 30]], [1, [14, 12, 14]]]);
    x.fill();
    x.save(); x.clip();
    // pebbles, lit from the upper left
    var rp = rng(101), np = Math.round(w * (h - hz) / 90);
    for (var i = 0; i < np; i++) {
      var px = rp() * w, py = hz + rp() * (h - hz);
      var sy0 = shoreY(px); if (py < sy0) continue;
      var dep = Math.min(0.4, (py - hz) / U), s = 0.6 + dep * 5 * (0.5 + rp());
      var tone = 30 + rp() * 40;
      x.fillStyle = css([tone * 0.95, tone * 0.9, tone * 0.92], 0.8);
      x.beginPath(); x.ellipse(px, py, s, s * 0.55, 0, 0, TAU); x.fill();
      x.fillStyle = css([tone + 60, tone + 52, tone + 58], 0.22);
      x.beginPath(); x.ellipse(px - s * 0.25, py - s * 0.2, s * 0.5, s * 0.25, 0, 0, TAU); x.fill();
    }
    x.fillStyle = vgrad(x, hz, h, [[0, [0, 0, 0], 0], [1, [0, 0, 0], 0.55]]);
    x.fillRect(0, hz, w, h - hz);
    x.restore();
    // wet edge and a faint ripple of foam along the waterline
    x.lineWidth = 1;
    x.strokeStyle = css([150, 140, 160], 0.25);
    x.beginPath();
    for (sx = 0; sx <= w; sx += 3) { var yy = shoreY(sx) - 1; if (sx === 0) x.moveTo(sx, yy); else x.lineTo(sx, yy); }
    x.stroke();

    // longship, beached on the right with its prow up on the shingle
    var shipX = cx + 0.43 * U, shipL = 0.46 * U, shipY = hz + 0.16 * U;
    // its reflection
    x.save(); x.globalAlpha = 0.28; x.translate(0, shipY * 2 + U * 0.02); x.scale(1, -1);
    longship(x, shipX, shipY, shipL, 1, { tilt: -0.03, dark: [8, 8, 12], wood: [40, 34, 34], sail: [40, 36, 36], yardLow: true, shieldCols: [[40, 30, 30], [30, 32, 40]] });
    x.restore();
    longship(x, shipX, shipY, shipL, 1, { tilt: -0.03, dark: [9, 8, 11], wood: [62, 50, 46], sail: [64, 56, 54], yardLow: true,
      shieldCols: [[58, 30, 28], [34, 38, 50], [72, 62, 48]] });

    // longhouse low on the left
    var lhR = cx - 0.46 * U, lhL = cx - 0.92 * U, lhY = shoreY(lhR) + 0.03 * U, lhH = 0.15 * U;
    longhouse(x, lhL, lhR, lhY, lhH);
    // campfire in front of it
    var fx = cx - 0.34 * U, fy = Math.max(shoreY(fx) + 0.06 * U, lhY + 0.06 * U);
    fy = Math.min(fy, h - 0.06 * U);
    x.globalCompositeOperation = 'lighter';
    glow(x, fx, fy, U * 0.45, [150, 70, 25], 0.5, 0.4);
    glow(x, fx, fy - U * 0.02, U * 0.15, [255, 150, 60], 0.35, 0.8);
    x.globalCompositeOperation = 'source-over';
    fireBase(x, fx, fy, U * 0.06);
    // framing pines at the edges
    var rr = rng(55);
    x.fillStyle = css([6, 7, 10]);
    for (i = 0; i < 6; i++) {
      var ex = cx - U * (0.95 + i * 0.07 + rr() * 0.05);
      pine(x, ex, shoreY(ex) + U * 0.02, U * (0.32 + rr() * 0.22), rr);
      var ex2 = cx + U * (0.82 + i * 0.08 + rr() * 0.05);
      pine(x, ex2, shoreY(ex2) + U * 0.03, U * (0.36 + rr() * 0.22), rr);
    }
    applyGrain(x, w, h, 0.05);

    // moving layers
    var clouds = cloudBand(g, hz * 0.12, hz * 0.92, 0.25, 31, function (u, v, P, sx2, sy2, o) {
      var n = fbm(u, v * 9, 31, 5, P);
      var a = sstep(0.5, 0.75, n) * sstep(0, 0.25, v) * (1 - sstep(0.8, 1, v));
      var warm = 1 - sstep(0, 0.9 * U, Math.hypot(sx2 - sunX, (sy2 - sunY) * 2));
      var c = mix([46, 46, 70], [210, 130, 100], warm * 0.85 * (0.4 + 0.6 * v));
      o[0] = c[0]; o[1] = c[1]; o[2] = c[2]; o[3] = a * 0.65;
    });
    var mist = cloudBand(g, hz - 0.03 * U, hz + 0.08 * U, 0.25, 47, function (u, v, P, sx2, sy2, o) {
      var n = fbm(u * 1.5, v * 3, 47, 4, P);
      o[0] = 120; o[1] = 112; o[2] = 136; o[3] = sstep(0.35, 0.75, n) * Math.sin(v * Math.PI) * 0.5;
    });
    var fireRefl = { x: fx, y: fy };
    return {
      bg: S.c, clouds: clouds, mist: mist, vig: vignette(g, d, { a: 0.6 }),
      parts: makeParts(46, 7),
      anim: function (ctx, t) {
        drawBand(ctx, clouds, t * U * 0.006, 1);
        drawBand(ctx, mist, -t * U * 0.01, 1);
        // glints on the water under the afterglow
        var r = rng(3);
        for (var k = 0; k < 26; k++) {
          var gx = sunX + (r() - 0.5) * U * 0.5, gy = hz + 2 + Math.pow(r(), 1.5) * U * 0.12;
          var a = Math.max(0, Math.sin(t * (0.6 + r()) + r() * 6.28)) * 0.35 * (1 - (gy - hz) / (U * 0.14));
          if (a < 0.03) continue;
          ctx.fillStyle = css([255, 190, 140], a);
          ctx.fillRect(gx, gy, 2 + r() * U * 0.03, 1);
        }
        smoke(ctx, lhR - (lhR - lhL) * 0.45, lhY - lhH * 0.95, U, t);
        fire(ctx, fireRefl.x, fireRefl.y, U * 0.06, t, this.parts, U);
      },
      front: function (ctx, t) {
        drawVig(ctx, this.vig, w, h);
      }
    };
  }

  function longhouse(x, x0, x1, gy, H) {
    var L = x1 - x0, gw = H * 0.75, wh1 = H * 0.36, wh0 = wh1 * 0.85, gy0 = gy - H * 0.06;
    // side wall: stacked turf and stone
    x.beginPath();
    x.moveTo(x0, gy0); x.lineTo(x1, gy); x.lineTo(x1, gy - wh1); x.lineTo(x0, gy0 - wh0); x.closePath();
    x.fillStyle = vgrad(x, gy - wh1, gy, [[0, [34, 30, 28]], [1, [16, 14, 14]]]); x.fill();
    x.strokeStyle = css([60, 54, 46], 0.35); x.lineWidth = 1;
    for (var k = 1; k < 5; k++) {
      x.beginPath(); x.moveTo(x0, gy0 - wh0 * k / 5); x.lineTo(x1, gy - wh1 * k / 5); x.stroke();
    }
    // gable end facing the viewer, plank wall, in shade
    var gx0 = x1, gx1 = x1 + gw, apx = x1 + gw * 0.5, apy = gy - H;
    x.beginPath(); x.moveTo(gx0, gy); x.lineTo(gx1, gy); x.lineTo(gx1, gy - wh1); x.lineTo(apx, apy + H * 0.08); x.lineTo(gx0, gy - wh1); x.closePath();
    x.fillStyle = vgrad(x, apy, gy, [[0, [40, 32, 28]], [1, [20, 16, 15]]]); x.fill();
    x.save(); x.clip();
    x.strokeStyle = css([0, 0, 0], 0.45);
    for (var px = gx0 + 3; px < gx1; px += Math.max(2.5, gw / 14)) { x.beginPath(); x.moveTo(px, apy); x.lineTo(px, gy); x.stroke(); }
    x.restore();
    // doorway with warm light
    var dw = gw * 0.24, dh = wh1 * 0.95, dx = apx - dw / 2;
    var dg = x.createLinearGradient(0, gy - dh, 0, gy);
    dg.addColorStop(0, css([255, 170, 80])); dg.addColorStop(0.6, css([240, 120, 40])); dg.addColorStop(1, css([160, 60, 20]));
    x.fillStyle = dg; x.fillRect(dx, gy - dh, dw, dh);
    x.fillStyle = css([90, 30, 10], 0.6); x.fillRect(dx + dw * 0.55, gy - dh, dw * 0.45, dh); // inner shadow
    x.strokeStyle = css([12, 10, 10]); x.lineWidth = Math.max(1.5, dw * 0.14); x.strokeRect(dx, gy - dh, dw, dh);
    x.globalCompositeOperation = 'lighter';
    glow(x, apx, gy, gw * 1.3, [200, 100, 40], 0.5, 0.3);
    glow(x, apx, gy - dh * 0.5, dw * 2.2, [255, 140, 60], 0.25, 1);
    x.globalCompositeOperation = 'source-over';
    // turf roof over the side, curved ridge like an upturned hull
    var rL = [x0 - L * 0.04, gy0 - wh0 + 1], rR = [x1 + 1, gy - wh1 + 1];
    x.beginPath();
    x.moveTo(rL[0], rL[1]);
    x.quadraticCurveTo(x0 + L * 0.01, gy0 - H * 0.62, x0 + L * 0.14, gy0 - H * 0.74);
    x.quadraticCurveTo(x0 + L * 0.55, gy - H * 1.16, apx, apy);
    x.lineTo(rR[0], rR[1]);
    x.quadraticCurveTo(x0 + L * 0.5, gy - wh1 * 0.9 + H * 0.02, rL[0], rL[1]);
    x.closePath();
    var tg = x.createLinearGradient(0, gy - H, 0, gy - wh1);
    tg.addColorStop(0, css([34, 33, 30])); tg.addColorStop(0.5, css([20, 20, 19])); tg.addColorStop(1, css([10, 10, 11]));
    x.fillStyle = tg; x.fill();
    x.save(); x.clip();
    var r = rng(91);
    for (var i = 0; i < L * 1.5; i++) {
      var tx = x0 + r() * (L + gw), ty = gy - wh1 - r() * H * 0.8, ln = 1 + r() * H * 0.05;
      x.strokeStyle = r() < 0.4 ? css([84, 80, 62], 0.14) : css([0, 0, 0], 0.22);
      x.beginPath(); x.moveTo(tx, ty); x.lineTo(tx + (r() - 0.6) * ln * 0.5, ty - ln); x.stroke();
    }
    // the ridge catches the last light from the left
    x.fillStyle = vgrad(x, gy - H * 1.05, gy - H * 0.6, [[0, [140, 110, 110], 0.18], [1, [140, 110, 110], 0]]);
    x.fillRect(x0 - L * 0.1, gy - H * 1.1, L * 1.3, H * 0.5);
    x.restore();
    // shadow under the eaves
    x.strokeStyle = css([0, 0, 0], 0.5); x.lineWidth = Math.max(2, H * 0.05);
    x.beginPath(); x.moveTo(rL[0], rL[1] + H * 0.03); x.quadraticCurveTo(x0 + L * 0.5, gy - wh1 * 0.9 + H * 0.05, rR[0], rR[1] + H * 0.03); x.stroke();
    x.lineWidth = 1;
    // grass tufts along the roofline
    x.strokeStyle = css([22, 24, 20]);
    for (i = 0; i < 60; i++) {
      var t = i / 60, bx = lerp(x0 + L * 0.14, apx, t), by = lerp(gy0 - H * 0.74, apy, t) - Math.sin(t * Math.PI) * H * 0.2;
      x.beginPath(); x.moveTo(bx, by + 1); x.lineTo(bx + (r() - 0.5) * 3, by - 1 - r() * H * 0.05); x.stroke();
    }
    // verge of turf over the gable
    x.lineCap = 'round';
    x.strokeStyle = css([26, 28, 22]); x.lineWidth = Math.max(2, H * 0.07);
    x.beginPath(); x.moveTo(gx0 - 1, gy - wh1 + 1); x.lineTo(apx, apy); x.lineTo(gx1 + H * 0.05, gy - wh1 + 2); x.stroke();
    x.lineWidth = 1;
    // smoke hole glow
    var shx = lerp(x0, x1, 0.55), shy = gy - H * 0.98;
    x.globalCompositeOperation = 'lighter';
    glow(x, shx, shy, H * 0.12, [255, 140, 60], 0.25, 0.6);
    x.globalCompositeOperation = 'source-over';
  }

  function smoke(ctx, sx, sy, U, t) {
    for (var i = 0; i < 9; i++) {
      var life = ((t * 0.08 + i / 9) % 1);
      var px = sx + life * U * 0.12 + Math.sin(t * 0.4 + i) * U * 0.01;
      var py = sy - life * U * 0.35;
      var r = U * (0.015 + life * 0.07);
      var a = 0.16 * Math.sin(life * Math.PI);
      var gr = ctx.createRadialGradient(px, py, 0, px, py, r);
      gr.addColorStop(0, css([110, 100, 110], a)); gr.addColorStop(1, css([110, 100, 110], 0));
      ctx.fillStyle = gr; ctx.fillRect(px - r, py - r, r * 2, r * 2);
    }
  }

  function fireBase(x, fx, fy, s) {
    var r = rng(5);
    // ring of stones
    for (var i = 0; i < 11; i++) {
      var a = i / 11 * TAU, sx = fx + Math.cos(a) * s * 0.9, sy = fy + Math.sin(a) * s * 0.28;
      x.fillStyle = css([30 + r() * 20, 26 + r() * 16, 24 + r() * 14]);
      x.beginPath(); x.ellipse(sx, sy, s * 0.17, s * 0.1, 0, 0, TAU); x.fill();
      x.fillStyle = css([220, 120, 50], 0.35);
      x.beginPath(); x.ellipse(sx, sy - s * 0.04, s * 0.12, s * 0.04, 0, 0, TAU); x.fill();
    }
    // crossed logs
    x.lineCap = 'round'; x.lineWidth = s * 0.14; x.strokeStyle = css([28, 18, 12]);
    x.beginPath(); x.moveTo(fx - s * 0.6, fy + s * 0.1); x.lineTo(fx + s * 0.4, fy - s * 0.25); x.stroke();
    x.beginPath(); x.moveTo(fx + s * 0.6, fy + s * 0.1); x.lineTo(fx - s * 0.35, fy - s * 0.25); x.stroke();
    x.lineWidth = 1;
    x.globalCompositeOperation = 'lighter';
    glow(x, fx, fy, s * 0.7, [255, 120, 30], 0.6, 0.4);
    x.globalCompositeOperation = 'source-over';
  }

  function fire(ctx, fx, fy, s, t, parts, U) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    var fl = 0.85 + 0.15 * Math.sin(t * 9.1) * Math.sin(t * 5.3 + 1);
    glow(ctx, fx, fy - s * 0.4, s * 2.6 * fl, [255, 120, 40], 0.18, 0.9);
    glow(ctx, fx, fy - s * 0.25, s * 0.7, [255, 200, 120], 0.5 * fl, 0.8);
    for (var i = 0; i < 8; i++) {
      var ph = i * 1.7, hh = s * (0.7 + 0.3 * Math.sin(t * (6 + i) + ph) + 0.2 * Math.sin(t * 13 + ph * 2)) * (1.5 - Math.abs(i - 3.5) * 0.22);
      var ox = (i - 3.5) * s * 0.1, sway = Math.sin(t * 4 + ph) * s * 0.15;
      var gr = ctx.createLinearGradient(0, fy - hh, 0, fy);
      gr.addColorStop(0, 'rgba(255,80,20,0)'); gr.addColorStop(0.55, 'rgba(255,130,40,0.28)'); gr.addColorStop(1, 'rgba(255,215,140,0.5)');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.moveTo(fx + ox - s * 0.16, fy);
      ctx.bezierCurveTo(fx + ox - s * 0.2, fy - hh * 0.45, fx + ox + sway * 0.3 - s * 0.05, fy - hh * 0.7, fx + ox + sway, fy - hh);
      ctx.bezierCurveTo(fx + ox + sway * 0.3 + s * 0.04, fy - hh * 0.6, fx + ox + s * 0.18, fy - hh * 0.4, fx + ox + s * 0.16, fy);
      ctx.closePath(); ctx.fill();
    }
    // embers drifting up
    for (i = 0; i < parts.length; i++) {
      var p = parts[i], life = (t * (0.18 + p[0] * 0.25) + p[1]) % 1;
      var ex = fx + (p[2] - 0.5) * s + Math.sin(t * (1 + p[3]) + p[4] * 6) * s * 0.4 * life + life * U * 0.05;
      var ey = fy - s * 0.3 - life * U * (0.18 + p[3] * 0.2);
      var a = (1 - life) * (0.5 + 0.5 * Math.sin(t * 7 + p[4] * 9));
      if (a < 0.05) continue;
      ctx.fillStyle = css([255, 150 + p[0] * 80, 60], a);
      ctx.fillRect(ex, ey, 1.4, 1.4);
    }
    ctx.restore();
  }

  /* =====================================================================
     FROST - the shore that never thawed
     ===================================================================== */
  function buildFrost(g, d) {
    var w = g.w, h = g.h, U = g.U, cx = g.cx, gt = g.gt, hz = h * 0.54;
    var S = layer(w, h, d), x = S.x;
    var moonX = cx - 0.55 * U, moonY = hz - 0.2 * U;
    x.fillStyle = vgrad(x, 0, hz, [[0, [4, 9, 20]], [0.5, [10, 24, 40]], [0.85, [26, 52, 66]], [1, [52, 82, 96]]]);
    x.fillRect(0, 0, w, hz + 2);
    stars(x, g, hz * 0.8, Math.round(w * h / 2200), 12);
    x.globalCompositeOperation = 'lighter';
    glow(x, moonX, moonY, U * 0.7, [60, 90, 110], 0.4, 0.8);
    glow(x, moonX, moonY, U * 0.12, [180, 210, 230], 0.35, 1);
    x.globalCompositeOperation = 'source-over';
    var mr = U * 0.03;
    var mgr = x.createRadialGradient(moonX - mr * 0.3, moonY - mr * 0.3, 0, moonX, moonY, mr);
    mgr.addColorStop(0, css([250, 252, 255])); mgr.addColorStop(1, css([196, 214, 226]));
    x.fillStyle = mgr; x.beginPath(); x.arc(moonX, moonY, mr, 0, TAU); x.fill();
    x.fillStyle = css([150, 170, 190], 0.25);
    x.beginPath(); x.arc(moonX + mr * 0.3, moonY + mr * 0.1, mr * 0.35, 0, TAU); x.fill();
    x.beginPath(); x.arc(moonX - mr * 0.25, moonY + mr * 0.4, mr * 0.2, 0, TAU); x.fill();
    // snowy headlands
    var frock = rockTex(g, hz - 0.35 * U, hz, 401, [226, 238, 250], [6, 14, 26], 0.75);
    ridge(x, g, { seed: 41, base: hz, amp: 0.12 * U, freq: 2.4, bottom: hz + 1,
      env: function (xn) { return 0.3 + 0.7 * sstep(0.1, 0.7, Math.abs(xn - 0.05)); },
      top: [58, 80, 100], low: [74, 98, 114], rock: frock, rockA: 0.5, rockK: 0.7, lit: [210, 230, 245], litA: 0.3, haze: [84, 112, 128], hazeA: 0.8 });
    ridge(x, g, { seed: 44, base: hz, amp: 0.28 * U, freq: 2.0, bottom: hz + 1,
      env: function (xn) { return Math.max(sstep(0.3, 0.8, xn), sstep(0.35, 0.95, -xn)); },
      top: [30, 44, 62], low: [46, 64, 82], rock: frock, rockA: 0.85, rockK: 1.1, lit: [200, 222, 240], litA: 0.3, haze: [66, 92, 110], hazeA: 0.7 });
    // sea ice from the horizon to the floor
    var ice = plane(g, hz - 2, hz, gt + 2, 0.5, function (wx, wz, sx, sy, o) {
      var n = fbm(wx * 0.5, wz * 0.35, 51, 5), cr = Math.abs(fbm(wx * 1.2 + 3, wz * 0.8, 52, 4) - 0.5);
      var crack = 1 - sstep(0.0, 0.03, cr);
      var near = sstep(hz, gt, sy);
      var c = mix([64, 92, 110], [150, 178, 196], n * 0.8 + 0.1);
      c = mix(c, [36, 52, 66], crack * 0.6 * near);
      // moonlight path on the ice
      var mp = 1 - sstep(0, U * 0.35, Math.abs(sx - moonX - (sy - hz) * 0.6));
      c = mix(c, [190, 214, 230], mp * 0.35 * (1 - near * 0.6));
      c = mix(c, [86, 116, 132], (1 - near) * 0.5);
      o[0] = c[0]; o[1] = c[1]; o[2] = c[2]; o[3] = 1;
    });
    x.drawImage(ice, 0, hz, w, gt + 2 - hz);
    // pressure ridges: broken blocks of ice heaved up
    var rp = rng(61);
    var pressure = function (yb, x0, x1, sz) {
      var pts = [], px, k;
      for (px = x0; px <= x1 + sz; px += sz * (0.35 + rp() * 0.5)) {
        var env = Math.sin(clamp((px - x0) / (x1 - x0), 0, 1) * Math.PI);
        var on = sstep(0.3, 0.5, vnoise(px / U * 4, 4, 63));
        pts.push([px, yb - sz * (0.15 + rp() * 0.85) * Math.pow(env, 0.4) * on]);
      }
      x.beginPath(); x.moveTo(x0, yb + sz * 0.1);
      for (k = 0; k < pts.length; k++) x.lineTo(pts[k][0], pts[k][1]);
      x.lineTo(x1 + sz, yb + sz * 0.1); x.closePath();
      x.fillStyle = vgrad(x, yb - sz, yb + sz * 0.1, [[0, [112, 142, 166]], [1, [70, 98, 122]]]);
      x.fill();
      // faces toward the upper left are lit, the rest in cool shade
      for (k = 1; k < pts.length; k++) {
        var p0 = pts[k - 1], p1 = pts[k];
        x.beginPath(); x.moveTo(p0[0], p0[1]); x.lineTo(p1[0], p1[1]);
        x.lineTo(lerp(p0[0], p1[0], 0.5) + (rp() - 0.5) * sz * 0.3, yb + sz * 0.05); x.closePath();
        x.fillStyle = p1[1] < p0[1] ? css([200, 222, 236], 0.55 + rp() * 0.3) : css([40, 62, 88], 0.35 + rp() * 0.3);
        x.fill();
      }
      x.strokeStyle = css([226, 238, 248], 0.6); x.lineWidth = 0.8;
      x.beginPath(); for (k = 0; k < pts.length; k++) { if (k === 0) x.moveTo(pts[k][0], pts[k][1]); else x.lineTo(pts[k][0], pts[k][1]); } x.stroke();
      // snow banked at their foot
      x.fillStyle = vgrad(x, yb - sz * 0.2, yb + sz * 0.2, [[0, [150, 178, 196], 0], [0.5, [150, 178, 196], 0.85], [1, [120, 150, 170], 0]]);
      x.fillRect(x0 - sz, yb - sz * 0.2, x1 - x0 + sz * 2, sz * 0.4);
    };
    var ry1 = lerp(hz, gt, 0.25), ry2 = lerp(hz, gt, 0.62);
    pressure(ry1, cx - 0.2 * U, cx + 1.2 * U, U * 0.014);
    pressure(ry1 + 1, cx - 1.3 * U, cx - 0.5 * U, U * 0.012);
    // two longships held in the ice
    longship(x, cx - 0.45 * U, ry2 + U * 0.012, 0.44 * U, 1, { tilt: 0.06, frost: true, dark: [16, 20, 28], wood: [76, 74, 80], sail: [120, 128, 138],
      shieldCols: [[92, 70, 70], [70, 84, 104], [120, 116, 104]] });
    longship(x, cx + 0.52 * U, ry1 + U * 0.012, 0.3 * U, -1, { tilt: -0.04, frost: true, dark: [30, 40, 52], wood: [84, 92, 104], sail: [130, 142, 152],
      shieldCols: [[90, 84, 92], [80, 94, 112], [116, 120, 120]] });
    var bank = function (x0, x1, yb, hh, seed) {
      x.beginPath(); x.moveTo(x0, yb + hh);
      for (var bx = x0; bx <= x1; bx += 3) {
        var tq = (bx - x0) / (x1 - x0);
        x.lineTo(bx, yb - hh * Math.pow(Math.sin(tq * Math.PI), 0.5) * (0.6 + 0.4 * fbm(bx / U * 12, 1, seed, 3)));
      }
      x.lineTo(x1, yb + hh); x.closePath();
      x.fillStyle = vgrad(x, yb - hh, yb + hh, [[0, [196, 216, 232]], [0.5, [140, 168, 190]], [1, [110, 140, 164]]]);
      x.fill();
    };
    bank(cx - 0.72 * U, cx - 0.16 * U, ry2 + U * 0.012, U * 0.025, 5);
    bank(cx + 0.36 * U, cx + 0.68 * U, ry1 + U * 0.01, U * 0.014, 6);
    pressure(ry2 + U * 0.018, cx - 0.8 * U, cx - 0.08 * U, U * 0.03);
    pressure(ry1 + U * 0.016, cx + 0.3 * U, cx + 0.75 * U, U * 0.02);
    pressure(ry2 + U * 0.03, cx + 0.2 * U, cx + 1.3 * U, U * 0.018);
    // snow floor
    var floor = plane(g, hz, gt, h, 0.6, function (wx, wz, sx, sy, o) {
      var n = fbm(wx * 0.6, wz * 0.6, 71, 5);
      var dn = fbm(wx * 0.25 + 7, wz * 0.3, 73, 4), dn2 = fbm(wx * 0.25 + 7.02, wz * 0.3 + 0.02, 73, 4);
      var rip2 = clamp(0.5 + (dn2 - dn) * 30, 0, 1) * 0.8;
      var v = sstep(gt, h, sy);
      var c = mix([128, 156, 180], [206, 222, 236], clamp(n * 1.1 - 0.05 + rip2 * 0.35, 0, 1));
      // cool shade in the hollows, warm-ish sheen where the moon catches
      c = mix(c, [88, 112, 140], (1 - rip2) * 0.18);
      var lit = 1 - sstep(0, U * 1.2, Math.abs(sx - (cx - 0.7 * U)));
      c = mix(c, [226, 236, 246], lit * 0.12 * (1 - v));
      c = mix(c, [40, 54, 72], v * v * 0.55);
      o[0] = c[0]; o[1] = c[1]; o[2] = c[2]; o[3] = 1;
    });
    x.drawImage(floor, 0, gt, w, h - gt);
    floorMarks(x, g, hz, gt, h, Math.round(w * 0.35), 75, [236, 244, 252], [60, 84, 112], 0.22, 0.2, 1.4);
    // glints of frost
    var rg2 = rng(77);
    for (var gi = 0; gi < w * 0.5; gi++) {
      var gx2 = rg2() * w, gy2 = gt + Math.pow(rg2(), 1.4) * (h - gt);
      x.fillStyle = css([240, 248, 255], 0.2 + rg2() * 0.5 * (1 - (gy2 - gt) / (h - gt)));
      x.fillRect(gx2, gy2, 1, 1);
    }
    x.fillStyle = vgrad(x, gt, h, [[0, [10, 16, 30], 0], [0.6, [10, 16, 30], 0.15], [1, [6, 10, 20], 0.5]]);
    x.fillRect(0, gt, w, h - gt);
    // soft edge between ice and floor
    x.fillStyle = vgrad(x, gt - U * 0.03, gt + U * 0.03, [[0, [150, 176, 196], 0], [0.5, [168, 192, 210], 0.7], [1, [150, 176, 196], 0]]);
    x.fillRect(0, gt - U * 0.03, w, U * 0.06);
    // snowdrifts at the sides
    var drift = function (dx, dy, dw, dh) {
      x.beginPath(); x.moveTo(dx - dw, dy + dh * 0.4);
      x.bezierCurveTo(dx - dw * 0.6, dy - dh * 0.9, dx + dw * 0.1, dy - dh * 1.1, dx + dw, dy + dh * 0.3);
      x.quadraticCurveTo(dx, dy + dh * 0.7, dx - dw, dy + dh * 0.4); x.closePath();
      var dg = x.createLinearGradient(dx - dw * 0.6, dy - dh, dx + dw * 0.4, dy + dh * 0.5);
      dg.addColorStop(0, css([188, 206, 222])); dg.addColorStop(0.5, css([136, 160, 184])); dg.addColorStop(1, css([96, 120, 146], 0));
      x.fillStyle = dg; x.fill();
    };
    drift(cx - 1.0 * U, gt + U * 0.02, U * 0.32, U * 0.08);
    drift(cx + 1.02 * U, gt + U * 0.04, U * 0.36, U * 0.09);
    drift(cx - 0.62 * U, gt + U * 0.005, U * 0.14, U * 0.025);
    drift(cx + 0.66 * U, gt + U * 0.01, U * 0.16, U * 0.03);
    applyGrain(x, w, h, 0.045);

    // aurora: two painted curtains cross-faded for a slow shimmer
    var auroraBand = function (seed) {
      return cloudBand(g, hz * 0.04, hz * 0.78, 0.35, seed, function (u, v, P, sx2, sy2, o) {
        var yb = 0.6 + 0.5 * (fbm(u * 0.5, 0.3, seed, 4, P) - 0.5) * 2;
        var hgt = 0.3 + 0.35 * fbm(u * 0.9, 4.1, seed + 3, 3, P);
        var tt = (yb - v) / hgt;
        if (tt < -0.15 || tt > 1) { o[3] = 0; return; }
        var a = tt < 0 ? Math.pow(1 + tt / 0.15, 2) : tt < 0.08 ? 1 : Math.pow(1 - (tt - 0.08) / 0.92, 2.2);
        var streak = 0.45 + 0.55 * vnoise(u * 40, 0.5, seed + 9, P * 40);
        var bright = Math.pow(sstep(0.3, 0.75, fbm(u * 1.6, 1.7, seed + 5, 4, P)), 1.4) * 1.6;
        var c = tt < 0.3 ? mix([120, 255, 190], [60, 220, 170], tt / 0.3) : mix([60, 220, 170], [110, 90, 200], (tt - 0.3) / 0.7);
        o[0] = c[0]; o[1] = c[1]; o[2] = c[2]; o[3] = clamp(a * streak * bright * 0.45, 0, 0.7);
      });
    };
    var au1 = auroraBand(81), au2 = auroraBand(83);
    var gust = cloudBand(g, h * 0.7, h, 0.25, 91, function (u, v, P, sx2, sy2, o) {
      var n = fbm(u * 2, v * 4, 91, 4, P);
      o[0] = 220; o[1] = 232; o[2] = 244; o[3] = sstep(0.5, 0.8, n) * 0.22 * Math.sin(v * Math.PI);
    });
    return {
      bg: S.c, vig: vignette(g, d, { a: 0.55, col: [2, 6, 14], bottom: 0.35 }), parts: makeParts(140, 9),
      anim: function (ctx, t) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        var s = 0.5 + 0.5 * Math.sin(t * 0.35);
        drawBand(ctx, au1, t * U * 0.004, 0.55 + 0.45 * s);
        drawBand(ctx, au2, -t * U * 0.003 + U * 0.3, 0.55 + 0.45 * (1 - s));
        ctx.restore();
        // the glow of the aurora on the ice
        ctx.fillStyle = css([60, 200, 150], 0.03 + 0.02 * s);
        ctx.fillRect(0, hz, w, gt - hz);
      },
      front: function (ctx, t) {
        drawBand(ctx, gust, t * U * 0.25, 1);
        snow(ctx, this.parts, w, h, U, t);
        drawVig(ctx, this.vig, w, h);
      }
    };
  }

  function snow(ctx, parts, w, h, U, t) {
    for (var layerI = 0; layerI < 3; layerI++) {
      ctx.fillStyle = css([236, 244, 252], 0.35 + layerI * 0.22);
      ctx.beginPath();
      for (var i = layerI; i < parts.length; i += 3) {
        var p = parts[i], sp = 0.5 + layerI * 0.5 + p[2] * 0.4;
        var px = (p[0] * (w + 40) + t * U * 0.35 * sp + Math.sin(t * 1.3 + p[3] * 6) * 8) % (w + 40) - 20;
        var py = (p[1] * (h + 40) + t * U * 0.12 * sp) % (h + 40) - 20;
        var sz = 0.8 + layerI * 0.8 + p[4];
        ctx.rect(px, py, sz * 1.6, sz);
      }
      ctx.fill();
    }
  }

  /* =====================================================================
     SEA - the fleet that never sailed
     ===================================================================== */
  function buildSea(g, d) {
    var w = g.w, h = g.h, U = g.U, cx = g.cx, gt = g.gt, hz = h * 0.48;
    var S = layer(w, h, d), x = S.x;
    var breakX = cx - 0.5 * U, breakY = hz * 0.4;
    x.fillStyle = vgrad(x, 0, hz, [[0, [8, 11, 16]], [0.55, [22, 28, 36]], [1, [44, 52, 60]]]);
    x.fillRect(0, 0, w, hz + 2);
    // heavy cloud deck with a pale tear in the upper left where the moon tries to show
    var deck = tex(w * 0.25, hz * 0.25, function (i, j, o) {
      var sx = i / 0.25, sy = j / 0.25, u = (sx - cx) / U, v = sy / U;
      var n = fbm(u * 2.2, v * 4.5, 101, 6);
      var tear = 1 - sstep(0, U * 0.5, Math.hypot(sx - breakX, (sy - breakY) * 1.8));
      var dens = sstep(0.3, 0.7, n + 0.15 - tear * 0.35);
      var base = mix([60, 70, 82], [16, 20, 26], dens);
      var lit = sstep(0.45, 0.6, n) * (1 - dens) * tear;
      base = mix(base, [150, 162, 176], lit * 0.6 + tear * 0.2 * (1 - dens));
      o[0] = base[0]; o[1] = base[1]; o[2] = base[2]; o[3] = 0.92;
    });
    x.drawImage(deck, 0, 0, w, hz);
    x.fillStyle = vgrad(x, hz * 0.6, hz, [[0, [40, 48, 56], 0], [1, [56, 64, 72], 0.6]]);
    x.fillRect(0, hz * 0.6, w, hz * 0.4 + 1);
    // the sea: heavy swell in perspective
    var sea = plane(g, hz - 1, hz, gt + U * 0.02, 0.5, function (wx, wz, sx, sy, o) {
      var sw = fbm(wx * 0.6, wz * 1.1, 111, 5), sw2 = fbm(wx * 0.6, wz * 1.1 + 0.08, 111, 5);
      var slope = (sw - sw2) * 20;
      var near = sstep(hz, gt, sy);
      var c = mix([60, 70, 78], [12, 18, 24], clamp(0.4 + near * 0.5 + slope * 0.3, 0, 1));
      var crest = sstep(0.62, 0.75, fbm(wx * 0.6, wz * 2.2, 113, 4)) * (0.3 + near);
      c = mix(c, [176, 188, 194], clamp(crest, 0, 0.9));
      var tear = 1 - sstep(0, U * 0.45, Math.abs(sx - breakX - (sy - hz) * 0.4));
      c = mix(c, [120, 132, 144], tear * 0.25 * (1 - near));
      o[0] = c[0]; o[1] = c[1]; o[2] = c[2]; o[3] = 1;
    });
    x.drawImage(sea, 0, hz, w, gt + U * 0.02 - hz);
    // black cliffs
    ridge(x, g, { seed: 121, base: hz + 2, amp: 0.2 * U, freq: 2.0, bottom: hz + U * 0.02,
      env: function (xn) { return Math.max(sstep(0.35, 0.6, xn), sstep(0.4, 0.62, -xn)); },
      top: [30, 36, 44], low: [44, 52, 60], lit: [110, 122, 136], litA: 0.4, haze: [56, 64, 72], hazeA: 0.8 });
    var srock = rockTex(g, hz - 0.5 * U, hz + 0.06 * U, 501, [120, 134, 150], [0, 0, 0], 0.6);
    var cl = ridge(x, g, { seed: 125, base: hz + U * 0.04, amp: 0.4 * U, freq: 0.9, bottom: hz + U * 0.06,
      env: function (xn) { return Math.max(sstep(0.46, 0.58, xn) * (0.8 + 0.2 * sstep(0.6, 1.2, xn)), sstep(0.5, 0.62, -xn) * (0.85 + 0.15 * sstep(0.7, 1.3, -xn))); },
      top: [10, 11, 14], low: [16, 18, 22], rock: srock, rockA: 0.8, rockK: 1.3, lit: [80, 92, 108], litA: 0.25, litK: 0.8, haze: [40, 46, 54], hazeA: 0.6,
      rim: [140, 156, 176], rimW: 1, rimA: function (sx) { return sx > cx ? 0.35 : 0; } });
    // surf breaking at the cliff feet
    var rs = rng(131);
    for (var i = 0; i < 260; i++) {
      var fx = rs() * w, xn = (fx - cx) / U;
      if (Math.abs(xn) < 0.45) continue;
      var fy = hz + U * (0.035 + rs() * 0.035);
      x.fillStyle = css([190, 200, 206], 0.08 + rs() * 0.2);
      x.fillRect(fx, fy, U * (0.005 + rs() * 0.03), Math.max(0.7, U * 0.0015));
    }
    // wave crests in rows, thicker and brighter as they near the beach
    var rw2 = rng(133);
    for (var row = 0; row < 18; row++) {
      var tq = row / 17, wy = hz + (gt - hz) * Math.pow(tq, 1.7), dd2 = wy - hz + 1;
      for (var seg = 0; seg < 4 + row; seg++) {
        var sx0 = rw2() * w, sl = dd2 * (1 + rw2() * 3);
        x.strokeStyle = css([150 + tq * 60, 162 + tq * 56, 172 + tq * 50], (0.06 + tq * 0.22) * rw2());
        x.lineWidth = Math.max(0.6, dd2 * 0.03);
        x.beginPath(); x.moveTo(sx0, wy);
        x.quadraticCurveTo(sx0 + sl * 0.5, wy - dd2 * 0.05, sx0 + sl, wy + dd2 * 0.01); x.stroke();
        x.strokeStyle = css([4, 8, 12], 0.25);
        x.beginPath(); x.moveTo(sx0, wy + dd2 * 0.05); x.quadraticCurveTo(sx0 + sl * 0.5, wy + dd2 * 0.02, sx0 + sl, wy + dd2 * 0.06); x.stroke();
      }
    }
    // breaking waves rolling toward the beach
    var wave = function (yy, amp, a, seed) {
      var r = rng(seed);
      x.beginPath();
      for (var sx = -10; sx <= w + 10; sx += 4) {
        var y2 = yy + (fbm(sx / U * 3, 1, seed, 3) - 0.5) * amp * 3;
        if (sx === -10) x.moveTo(sx, y2); else x.lineTo(sx, y2);
      }
      x.lineTo(w + 10, yy + amp * 3); x.lineTo(-10, yy + amp * 3); x.closePath();
      x.fillStyle = vgrad(x, yy - amp, yy + amp * 3, [[0, [200, 210, 214], a], [0.3, [120, 134, 142], a * 0.6], [1, [30, 40, 48], 0]]);
      x.fill();
      for (var k = 0; k < w / 6; k++) {
        var px = r() * w, py = yy + (fbm(px / U * 3, 1, seed, 3) - 0.5) * amp * 3 + r() * amp * 2;
        x.fillStyle = css([220, 228, 232], a * r() * 0.6);
        x.fillRect(px, py, 1 + r() * U * 0.02, 1);
      }
    };
    wave(lerp(hz, gt, 0.45), U * 0.006, 0.45, 141);
    wave(lerp(hz, gt, 0.72), U * 0.009, 0.6, 143);
    wave(gt - U * 0.012, U * 0.012, 0.5, 145);
    // wet sand floor that mirrors the sky
    var floor = plane(g, hz - U * 0.03, gt, h, 0.5, function (wx, wz, sx, sy, o) {
      var v = sstep(gt, h, sy);
      var n = fbm(wx * 0.7, wz * 0.9, 151, 5);
      var pud = sstep(0.52, 0.62, fbm(wx * 0.35, wz * 0.5, 153, 4));
      var rip = 0.5 + 0.5 * Math.sin(wz * 9 + fbm(wx, wz * 0.5, 154, 3) * 8);
      var c = mix([24, 24, 26], [70, 66, 62], n);
      c = mix(c, [44, 42, 40], rip * 0.25);
      // sheen: the sky's light lying on the wet surface, strongest near the water
      var sheen = (1 - v) * 0.55 + pud * 0.6;
      var tear = 1 - sstep(0, U * 0.7, Math.abs(sx - breakX + (sy - gt) * 0.5));
      c = mix(c, mix([70, 80, 92], [130, 142, 156], tear), clamp(sheen, 0, 0.85));
      c = mix(c, [8, 9, 11], v * v * 0.6);
      o[0] = c[0]; o[1] = c[1]; o[2] = c[2]; o[3] = 1;
    });
    x.drawImage(floor, 0, gt, w, h - gt);
    floorMarks(x, g, hz - U * 0.03, gt + U * 0.02, h, Math.round(w * 0.7), 157, [110, 116, 124], [6, 6, 8], 0.18, 0.35, 0.5);
    // pebbles and weed left by the tide
    var rpb = rng(159);
    for (var pi = 0; pi < w * 0.4; pi++) {
      var ppx = rpb() * w, ppy = gt + Math.pow(rpb(), 1.2) * (h - gt), ps = 0.6 + (ppy - gt) / U * 6 * rpb();
      x.fillStyle = css([12, 12, 14], 0.7); x.beginPath(); x.ellipse(ppx, ppy, ps, ps * 0.5, 0, 0, TAU); x.fill();
      x.fillStyle = css([140, 150, 160], 0.25); x.fillRect(ppx - ps * 0.5, ppy - ps * 0.35, ps * 0.6, Math.max(0.5, ps * 0.2));
    }
    x.fillStyle = vgrad(x, gt, h, [[0, [0, 0, 0], 0], [0.5, [0, 0, 0], 0.12], [1, [0, 0, 0], 0.5]]);
    x.fillRect(0, gt, w, h - gt);
    // last thin sheet of water sliding up the sand
    x.fillStyle = vgrad(x, gt - U * 0.004, gt + U * 0.035, [[0, [130, 144, 152], 0.3], [0.4, [90, 104, 116], 0.15], [1, [60, 70, 80], 0]]);
    x.fillRect(0, gt - U * 0.004, w, U * 0.04);
    // the swash: a wavy sheet of water and foam over the top of the sand
    x.beginPath(); x.moveTo(0, gt - 2);
    var swy = function (sx) { return gt + U * (0.008 + 0.03 * fbm(sx / U * 2.5, 2, 158, 4)); };
    for (var qx = 0; qx <= w; qx += 4) x.lineTo(qx, swy(qx));
    x.lineTo(w, gt - 2); x.closePath();
    x.fillStyle = vgrad(x, gt - 2, gt + U * 0.04, [[0, [70, 80, 90], 0.9], [1, [90, 102, 112], 0.6]]);
    x.fill();
    x.strokeStyle = css([200, 210, 216], 0.45); x.lineWidth = Math.max(0.8, U * 0.002);
    x.beginPath(); for (qx = 0; qx <= w; qx += 4) { if (qx === 0) x.moveTo(qx, swy(qx)); else x.lineTo(qx, swy(qx)); } x.stroke();
    // ribs of wrecked hulls in the shallows
    wreck(x, cx - 0.5 * U, gt + U * 0.004, U * 0.42, 1, 161);
    wreck(x, cx + 0.56 * U, gt - U * 0.006, U * 0.3, -1, 163);
    applyGrain(x, w, h, 0.05);

    var scud = cloudBand(g, hz * 0.2, hz * 0.95, 0.25, 171, function (u, v, P, sx2, sy2, o) {
      var n = fbm(u * 1.4, v * 5, 171, 5, P);
      o[0] = 30; o[1] = 36; o[2] = 44; o[3] = sstep(0.5, 0.72, n) * 0.6 * sstep(0, 0.3, v) * (1 - sstep(0.75, 1, v));
    });
    var flashLit = cloudBand(g, 0, hz, 0.2, 173, function (u, v, P, sx2, sy2, o) {
      var n = fbm(u * 1.6, v * 3, 173, 5, P);
      o[0] = 170; o[1] = 186; o[2] = 214; o[3] = sstep(0.35, 0.8, n) * (0.4 + 0.6 * v);
    });
    var spray = cloudBand(g, gt - U * 0.08, gt + U * 0.04, 0.25, 175, function (u, v, P, sx2, sy2, o) {
      var n = fbm(u * 2, v * 3, 175, 4, P);
      o[0] = 180; o[1] = 190; o[2] = 198; o[3] = sstep(0.45, 0.8, n) * Math.pow(Math.sin(v * Math.PI), 2) * 0.35;
    });
    // a forked bolt, far away
    var br = rng(181), bolt = [], bx = cx + 0.25 * U, by = hz * 0.25;
    bolt.push([bx, by]);
    while (by < hz) { bx += (br() - 0.5) * U * 0.03; by += U * (0.01 + br() * 0.02); bolt.push([bx, Math.min(by, hz)]); }
    return {
      bg: S.c, vig: vignette(g, d, { a: 0.6, col: [0, 2, 6], bottom: 0.4 }), parts: makeParts(220, 13),
      anim: function (ctx, t) {
        drawBand(ctx, scud, t * U * 0.02, 1);
        var f = lightning(t);
        if (f > 0.01) {
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          drawBand(ctx, flashLit, t * U * 0.02, f * 0.8);
          if (f > 0.4) {
            ctx.strokeStyle = css([220, 230, 255], f); ctx.lineWidth = 1.2;
            ctx.beginPath(); ctx.moveTo(bolt[0][0], bolt[0][1]);
            for (var k = 1; k < bolt.length; k++) ctx.lineTo(bolt[k][0], bolt[k][1]);
            ctx.stroke();
          }
          ctx.fillStyle = css([120, 140, 170], f * 0.12); ctx.fillRect(0, 0, w, h);
          ctx.restore();
        }
        // foam swells and sinks with the surf
        var sw = 0.5 + 0.5 * Math.sin(t * 0.9);
        drawBand(ctx, spray, -t * U * 0.03, 0.5 + 0.5 * sw);
        ctx.fillStyle = css([200, 210, 216], 0.12 + 0.12 * sw);
        ctx.fillRect(0, gt - U * 0.006 + sw * U * 0.01, w, Math.max(1, U * 0.003));
      },
      front: function (ctx, t) {
        rain(ctx, this.parts, w, h, U, t);
        drawVig(ctx, this.vig, w, h);
      }
    };
  }

  function lightning(t) {
    var P = 6.5, k = Math.floor(t / P), ph = t - k * P;
    if (hash(k, 3, 7) < 0.45) return 0;
    var at = 1 + hash(k, 5, 7) * 4;
    var dt = ph - at;
    if (dt < 0 || dt > 0.6) return 0;
    var f = Math.exp(-dt * 9);
    if (dt > 0.12 && dt < 0.2) f *= 0.2;
    if (dt > 0.22) f = Math.max(f, 0.7 * Math.exp(-(dt - 0.22) * 10));
    return clamp(f, 0, 1);
  }

  function wreck(x, wx, wy, L, dir, seed) {
    var r = rng(seed), i;
    var stations = [];
    for (i = 0; i < 10; i++) {
      var t = i / 9, px = lerp(-L * 0.45, L * 0.4, t);
      var ph = L * (0.14 + 0.16 * Math.sin(t * Math.PI * 0.9 + 0.2)) * (0.8 + r() * 0.3);
      stations.push({ px: px, ph: ph, broken: r() < 0.3 ? 0.35 + r() * 0.3 : 1, lean: (r() - 0.5) * L * 0.03, wid: L * (0.05 + 0.05 * Math.sin(t * Math.PI)) });
    }
    var rib = function (px, base, tipX, tipY, bulge, wd, col) {
      // a tapered timber following a quadratic curve
      var N = 10, Lp = [], Rp = [], j;
      for (j = 0; j <= N; j++) {
        var t = j / N, mt = 1 - t;
        var cxq = px + bulge, cyq = lerp(base, tipY, 0.55);
        var qx = mt * mt * px + 2 * mt * t * cxq + t * t * tipX, qy = mt * mt * base + 2 * mt * t * cyq + t * t * tipY;
        var dx = 2 * mt * (cxq - px) + 2 * t * (tipX - cxq), dy = 2 * mt * (cyq - base) + 2 * t * (tipY - cyq);
        var dl = Math.sqrt(dx * dx + dy * dy) || 1, ww = wd * (1 - t * 0.6) * 0.5;
        Lp.push([qx - dy / dl * ww, qy + dx / dl * ww]); Rp.push([qx + dy / dl * ww, qy - dx / dl * ww]);
      }
      x.fillStyle = col; x.beginPath(); x.moveTo(Lp[0][0], Lp[0][1]);
      for (j = 1; j <= N; j++) x.lineTo(Lp[j][0], Lp[j][1]);
      for (j = N; j >= 0; j--) x.lineTo(Rp[j][0], Rp[j][1]);
      x.closePath(); x.fill();
    };
    x.save(); x.translate(wx, wy); x.scale(dir, 1); x.rotate(-0.03);
    x.lineCap = 'round';
    // far side ribs first, a little higher and darker
    var st, k;
    // keel half sunk in the sand, stem post standing
    x.strokeStyle = css([16, 14, 14]); x.lineWidth = Math.max(2, L * 0.028);
    x.beginPath(); x.moveTo(-L * 0.5, 0); x.quadraticCurveTo(0, L * 0.02, L * 0.46, -L * 0.03); x.stroke();
    x.beginPath(); x.moveTo(L * 0.46, -L * 0.03); x.bezierCurveTo(L * 0.56, -L * 0.1, L * 0.58, -L * 0.25, L * 0.5, -L * 0.36); x.stroke();
    x.strokeStyle = css([110, 120, 130], 0.4); x.lineWidth = Math.max(0.6, L * 0.005);
    x.beginPath(); x.moveTo(L * 0.455, -L * 0.04); x.bezierCurveTo(L * 0.545, -L * 0.1, L * 0.565, -L * 0.25, L * 0.49, -L * 0.355); x.stroke();
    // near side ribs, bowing toward us
    for (i = 0; i < stations.length; i++) {
      st = stations[i]; k = st.broken;
      var tipX = st.px - L * 0.02 + st.lean, tipY = st.wid * 0.25 - st.ph * 0.9 * k;
      rib(st.px, st.wid * 0.3, tipX, tipY, L * 0.05, Math.max(2.2, L * 0.03), css([20, 18, 18]));
      // wet sheen on the side facing the upper left
      x.strokeStyle = css([120, 132, 144], 0.45); x.lineWidth = Math.max(0.6, L * 0.005);
      x.beginPath(); x.moveTo(st.px - L * 0.012, st.wid * 0.3); x.quadraticCurveTo(st.px + L * 0.038, lerp(st.wid * 0.3, tipY, 0.55), tipX - L * 0.006, tipY); x.stroke();
    }
    x.restore();
    // dark reflection in the wet sand
    x.save(); x.globalAlpha = 0.22; x.translate(wx, wy + L * 0.02); x.scale(dir, -0.5);
    x.strokeStyle = css([6, 6, 8]); x.lineWidth = Math.max(1.5, L * 0.018);
    for (i = 0; i < stations.length; i++) { st = stations[i]; x.beginPath(); x.moveTo(st.px, 0); x.quadraticCurveTo(st.px - L * 0.06, -st.ph * 0.5, st.px - L * 0.02, -st.ph * st.broken); x.stroke(); }
    x.restore();
  }

  function rain(ctx, parts, w, h, U, t) {
    var len = U * 0.05, dx = len * 0.35;
    for (var L2 = 0; L2 < 2; L2++) {
      ctx.strokeStyle = css([170, 186, 204], 0.18 + L2 * 0.14);
      ctx.lineWidth = L2 ? 1.1 : 0.7;
      ctx.beginPath();
      for (var i = L2; i < parts.length; i += 2) {
        var p = parts[i], sp = 1.6 + L2 * 0.8 + p[2] * 0.6;
        var py = (p[1] * (h + len * 2) + t * U * sp) % (h + len * 2) - len;
        var px = (p[0] * (w + U) + t * U * sp * 0.35 + py * 0.35) % (w + U) - U * 0.5;
        var l = len * (0.6 + L2 * 0.5 + p[3] * 0.4);
        ctx.moveTo(px, py); ctx.lineTo(px + dx * l / len, py + l);
      }
      ctx.stroke();
    }
  }

  /* =====================================================================
     HALL - the hall that never burned
     ===================================================================== */
  function buildHall(g, d) {
    var w = g.w, h = g.h, U = g.U, cx = g.cx, gt = g.gt, hz = h * 0.585;
    var S = layer(w, h, d), x = S.x;
    var fireX = cx - 0.06 * U;
    x.fillStyle = vgrad(x, 0, gt, [[0, [6, 5, 8]], [0.5, [18, 11, 12]], [0.85, [54, 24, 16]], [1, [96, 42, 18]]]);
    x.fillRect(0, 0, w, gt + 2);
    stars(x, g, hz * 0.5, Math.round(w * h / 6000), 14);
    x.globalCompositeOperation = 'lighter';
    glow(x, fireX, gt, U * 1.2, [130, 50, 14], 0.6, 0.7);
    glow(x, fireX, gt - U * 0.1, U * 0.5, [255, 120, 40], 0.3, 0.9);
    x.globalCompositeOperation = 'source-over';
    // smoke pall lit from below
    var pall = tex(w * 0.25, gt * 0.25, function (i, j, o) {
      var sx = i / 0.25, sy = j / 0.25, u = (sx - cx) / U, v = sy / U;
      var rise = (gt - sy) / U;
      var n = fbm(u * 2 + rise * 0.6, v * 2.4, 191, 6);
      var col = 1 - sstep(0, U * 0.7, Math.abs(sx - fireX - rise * U * 0.25));
      var dens = sstep(0.42, 0.75, n) * (0.35 + 0.65 * col);
      var below = sstep(0.1, 0.7, n) * (1 - sstep(0, 0.6, rise)) * col;
      var c = mix([24, 18, 18], [190, 80, 30], below * 0.7);
      o[0] = c[0]; o[1] = c[1]; o[2] = c[2]; o[3] = dens * 0.8;
    });
    x.drawImage(pall, 0, 0, w, gt);
    // low hills and a dark treeline, rimmed by the fire
    var hl = ridge(x, g, { seed: 201, base: hz, amp: 0.1 * U, freq: 2.0, bottom: gt + 1,
      env: function (xn) { return 0.4 + 0.6 * sstep(0.2, 0.9, Math.abs(xn)); },
      top: [20, 12, 12], low: [30, 16, 12], haze: [90, 40, 20], hazeA: 0.5,
      rim: [255, 140, 60], rimW: 1, rimA: function (sx) { return 0.5 * (1 - sstep(0, U * 0.9, Math.abs(sx - fireX))); } });
    pinesAlong(x, hl, g, 0, w, U * 0.035, [12, 8, 9], 203, 1.3);
    // ground
    var floor = plane(g, hz, hz, h, 0.5, function (wx, wz, sx, sy, o) {
      var v = sstep(gt, h, sy), n = fbm(wx * 0.6, wz * 0.7, 211, 5);
      var ash = sstep(0.45, 0.7, fbm(wx * 0.3, wz * 0.4, 212, 4));
      var c = mix([26, 20, 18], [54, 46, 42], n);
      c = mix(c, [96, 90, 86], ash * 0.55);
      var ember = sstep(0.8, 0.86, fbm(wx * 4, wz * 5, 213, 3)) * (1 - ash);
      c = mix(c, [255, 110, 30], ember * 0.7);
      var fl = 1 - sstep(0, U * 0.9, Math.hypot(sx - fireX, (sy - gt) * 2.5));
      c = mix(c, [180, 80, 30], fl * 0.45);
      c = mix(c, [6, 4, 4], v * v * 0.65);
      o[0] = c[0]; o[1] = c[1]; o[2] = c[2]; o[3] = 1;
    });
    x.drawImage(floor, 0, hz, w, h - hz);
    floorMarks(x, g, hz, gt + U * 0.01, h, Math.round(w * 0.18), 215, [110, 100, 96], [4, 2, 2], 0.14, 0.4, 0.45);
    var re = rng(217);
    for (var ei = 0; ei < w * 0.25; ei++) {
      var ex = re() * w, ey = gt + Math.pow(re(), 1.3) * (h - gt), es = 0.6 + re() * 1.4 * (0.4 + (ey - gt) / U * 2);
      x.fillStyle = css([255, 110 + re() * 80, 30], 0.3 + re() * 0.5); x.fillRect(ex, ey, es, es * 0.6);
    }
    x.fillStyle = vgrad(x, gt, h, [[0, [0, 0, 0], 0], [0.5, [0, 0, 0], 0.15], [1, [0, 0, 0], 0.55]]);
    x.fillRect(0, gt, w, h - gt);
    // the charred hall frame
    hallFrame(x, g, hz, gt, fireX);
    // ash heaps, kept low
    var heap = function (hx, hy, hw, hh) {
      x.beginPath(); x.moveTo(hx - hw, hy);
      x.bezierCurveTo(hx - hw * 0.5, hy - hh * 1.2, hx + hw * 0.4, hy - hh * 1.1, hx + hw, hy);
      x.closePath();
      var hg = x.createLinearGradient(hx - hw, hy - hh, hx + hw, hy);
      hg.addColorStop(0, css([84, 76, 72])); hg.addColorStop(0.5, css([44, 38, 36])); hg.addColorStop(1, css([16, 12, 12]));
      x.fillStyle = hg; x.fill();
      x.fillStyle = css([255, 120, 40], 0.5);
      x.beginPath(); x.ellipse(hx + hw * 0.3, hy - hh * 0.2, hw * 0.12, hh * 0.08, 0, 0, TAU); x.fill();
    };
    heap(cx - 0.95 * U, gt + U * 0.05, U * 0.18, U * 0.04);
    heap(cx + 0.92 * U, gt + U * 0.08, U * 0.22, U * 0.045);
    heap(cx - 0.55 * U, gt + U * 0.01, U * 0.1, U * 0.02);
    heap(cx + 0.6 * U, gt + U * 0.012, U * 0.12, U * 0.022);
    // fallen charred beams on the ground
    x.lineCap = 'round';
    x.strokeStyle = css([12, 9, 8]); x.lineWidth = Math.max(2, U * 0.014);
    x.beginPath(); x.moveTo(cx - 0.8 * U, gt + U * 0.09); x.lineTo(cx - 0.52 * U, gt + U * 0.06); x.stroke();
    x.beginPath(); x.moveTo(cx + 0.55 * U, gt + U * 0.03); x.lineTo(cx + 0.82 * U, gt + U * 0.045); x.stroke();
    x.strokeStyle = css([255, 110, 30], 0.5); x.lineWidth = Math.max(0.8, U * 0.003);
    x.beginPath(); x.moveTo(cx - 0.78 * U, gt + U * 0.086); x.lineTo(cx - 0.6 * U, gt + U * 0.066); x.stroke();
    applyGrain(x, w, h, 0.05);

    var smokeBand = cloudBand(g, gt * 0.4, gt * 0.95, 0.2, 221, function (u, v, P, sx2, sy2, o) {
      var n = fbm(u * 1.5, v * 2.5, 221, 5, P);
      var c = mix([30, 22, 22], [150, 70, 34], sstep(0.5, 1, v));
      o[0] = c[0]; o[1] = c[1]; o[2] = c[2]; o[3] = sstep(0.5, 0.78, n) * 0.4 * sstep(0, 0.3, v);
    });
    var lowSmoke = cloudBand(g, h * 0.7, h, 0.25, 223, function (u, v, P, sx2, sy2, o) {
      var n = fbm(u * 1.8, v * 3, 223, 4, P);
      o[0] = 70; o[1] = 56; o[2] = 52; o[3] = sstep(0.55, 0.8, n) * 0.22 * Math.sin(v * Math.PI);
    });
    return {
      bg: S.c, vig: vignette(g, d, { a: 0.6, col: [4, 0, 0], bottom: 0.45 }), parts: makeParts(90, 17),
      anim: function (ctx, t) {
        drawBand(ctx, smokeBand, t * U * 0.008, 1);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        var fl = 0.75 + 0.25 * Math.sin(t * 7.3) * Math.sin(t * 3.1 + 2);
        glow(ctx, fireX, gt - U * 0.04, U * 0.42, [255, 110, 30], 0.14 * fl, 0.55);
        ctx.restore();
        // fires still burning inside the frame
        fire(ctx, fireX - U * 0.05, gt - U * 0.006, U * 0.05, t, NOPARTS, U);
        fire(ctx, fireX + U * 0.07, gt - U * 0.009, U * 0.036, t + 3.1, NOPARTS, U);
        fire(ctx, fireX - U * 0.18, gt - U * 0.011, U * 0.028, t + 1.7, NOPARTS, U);
        ctx.save();
        ctx.restore();
      },
      front: function (ctx, t) {
        drawBand(ctx, lowSmoke, -t * U * 0.02, 1);
        sparks(ctx, this.parts, w, h, U, t, fireX, gt);
        drawVig(ctx, this.vig, w, h);
      }
    };
  }

  function hallFrame(x, g, hz, gt, fireX) {
    var U = g.U, cx = g.cx, frames = [], k;
    var hw = 0.46 * U, wallH = 0.17 * U, ridgeH = 0.4 * U;
    for (k = 6; k >= 0; k--) {
      var s = 1 / (1 + 0.38 * k);
      frames.push({ k: k, s: s, base: hz + (gt - hz) * s, cxk: cx + (fireX - cx) * (1 - s) * 0.4 });
    }
    // fire light inside the frame
    x.save(); x.globalCompositeOperation = 'lighter';
    glow(x, fireX, gt - U * 0.05, U * 0.5, [255, 110, 30], 0.35, 0.6);
    glow(x, fireX, gt - U * 0.02, U * 0.22, [255, 170, 80], 0.3, 0.5);
    x.restore();
    var r = rng(231);
    var beam = function (x0, y0, x1, y1, wd, glowSide) {
      x.lineCap = 'butt';
      x.strokeStyle = css([10, 7, 6]); x.lineWidth = wd;
      x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke();
      if (glowSide) {
        x.strokeStyle = css([255, 110 + r() * 40, 30], 0.35 + r() * 0.3); x.lineWidth = Math.max(0.6, wd * 0.18);
        x.beginPath(); x.moveTo(x0 + glowSide * wd * 0.35, y0); x.lineTo(x1 + glowSide * wd * 0.35, y1); x.stroke();
      }
    };
    var prev = null;
    for (var i = 0; i < frames.length; i++) {
      var f = frames[i], s2 = f.s, b = f.base, c = f.cxk;
      var lx = c - hw * s2, rx = c + hw * s2, ty = b - wallH * s2, ry = b - ridgeH * s2;
      var wd = Math.max(1.5, U * 0.022 * s2);
      var broken = hash(f.k, 1, 9);
      // posts, glowing on the side facing the fire
      beam(lx, b, lx, ty + (broken < 0.3 ? wallH * s2 * 0.3 : 0), wd, 1);
      beam(rx, b, rx, ty, wd, -1);
      // rafters: some whole, some burned through
      if (broken > 0.25) beam(lx, ty, lerp(lx, c, broken > 0.6 ? 1 : 0.55), lerp(ty, ry, broken > 0.6 ? 1 : 0.55), wd * 0.8, 1);
      if (broken < 0.8) beam(rx, ty, lerp(rx, c, broken > 0.45 ? 1 : 0.4), lerp(ty, ry, broken > 0.45 ? 1 : 0.4), wd * 0.8, -1);
      if (broken > 0.4 && broken < 0.85 && f.k < 5) beam(lerp(lx, c, 0.45), lerp(ty, ry, 0.45), lerp(rx, c, 0.45), lerp(ty, ry, 0.45), wd * 0.6, 0);
      // wall plates joining to the frame behind
      if (prev) {
        beam(prev.lx, prev.ty, lx, ty, wd * 0.7, 0);
        if (hash(f.k, 2, 9) > 0.35) beam(prev.rx, prev.ty, rx, ty, wd * 0.7, 0);
        if (hash(f.k, 4, 9) > 0.5 && broken > 0.6) beam(prev.c, prev.ry, c, ry, wd * 0.7, 0);
      }
      prev = { lx: lx, rx: rx, ty: ty, ry: ry, c: c };
    }
    // a few leaning, half-fallen timbers at the front
    beam(cx - hw * 1.12, gt + U * 0.005, cx - hw * 0.8, gt - wallH * 1.3, Math.max(2, U * 0.02), 1);
    beam(cx + hw * 1.15, gt + U * 0.01, cx + hw * 0.9, gt - wallH * 0.9, Math.max(2, U * 0.018), -1);
  }

  function sparks(ctx, parts, w, h, U, t, fx, gt) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i], life = (t * (0.08 + p[0] * 0.12) + p[1]) % 1;
      var sx = fx + (p[2] - 0.5) * U * 1.6 + Math.sin(t * (0.7 + p[3]) + p[4] * 6) * U * 0.04 + life * U * 0.15;
      var sy = gt + U * 0.25 * p[3] - life * h * 0.9;
      var a = Math.sin(life * Math.PI) * (0.5 + 0.5 * Math.sin(t * 9 + p[4] * 20));
      if (a < 0.06) continue;
      var sz = 1 + p[4] * 1.6;
      ctx.fillStyle = css([255, 140 + p[0] * 90, 50], a * 0.9);
      ctx.fillRect(sx, sy, sz, sz);
    }
    ctx.restore();
  }

  /* ---------- cache and public API ---------- */
  var NOPARTS = [];
  var BUILDERS = { camp: buildCamp, frost: buildFrost, sea: buildSea, hall: buildHall };
  var cache = {}, order = [];
  function get(id, w, h) {
    w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
    var d = getDPR(), key = id + '|' + w + '|' + h + '|' + d;
    if (cache[key]) return cache[key];
    var b = BUILDERS[id];
    if (!b) return null;
    var sc = b(geom(w, h), d);
    sc.w = w; sc.h = h;
    cache[key] = sc; order.push(key);
    while (order.length > 4) delete cache[order.shift()];
    return sc;
  }
  function fallback(ctx, w, h) {
    var gr = ctx.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#0b1020'); gr.addColorStop(0.62, '#1c2233'); gr.addColorStop(1, '#0d0f14');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h);
  }

  WOA.Scenes = {
    ids: function () { return IDS.slice(); },
    draw: function (ctx, id, w, h, time) {
      try {
        var sc = BUILDERS[id] ? get(id, w, h) : null;
        if (!sc) { warnOnce('id:' + id, 'WOA.Scenes: unknown scene "' + id + '"'); fallback(ctx, w, h); return; }
        ctx.drawImage(sc.bg, 0, 0, w, h);
        sc.anim(ctx, time || 0);
      } catch (e) {
        warnOnce('err:' + id, 'WOA.Scenes.draw failed for "' + id + '": ' + (e && e.message));
        try { fallback(ctx, w, h); } catch (e2) {}
      }
    },
    drawFront: function (ctx, id, w, h, time) {
      try {
        var sc = BUILDERS[id] ? get(id, w, h) : null;
        if (!sc) return;
        sc.front(ctx, time || 0);
      } catch (e) {
        warnOnce('errf:' + id, 'WOA.Scenes.drawFront failed for "' + id + '": ' + (e && e.message));
      }
    },
    ground: function (id, w, h) {
      if (id === 'camp') return { front: Math.round(h * 0.9), back: Math.round(h * 0.8) };
      if (!BUILDERS[id]) warnOnce('gid:' + id, 'WOA.Scenes.ground: unknown scene "' + id + '"');
      return { front: Math.round(h * 0.885), back: Math.round(h * 0.745) };
    },
    warm: function (id, w, h) {
      try { if (BUILDERS[id]) get(id, w, h); else warnOnce('id:' + id, 'WOA.Scenes: unknown scene "' + id + '"'); }
      catch (e) { warnOnce('errw:' + id, 'WOA.Scenes.warm failed for "' + id + '": ' + (e && e.message)); }
    }
  };
})(window.WOA);
