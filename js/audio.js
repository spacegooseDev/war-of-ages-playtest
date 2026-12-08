/* War of Ages - audio.js
   Game sound, synthesized with the Web Audio API. A few sounds also have short free recordings in sfx/ (hits, swings,
   coins): once loaded, a recording takes the place of the made sound of the same name. Credits: the Settings page.
   API: WOA.Sfx.unlock / play / names / music / setVolume / setMuted / isMuted / setRecorded / isRecorded
   Every sound is a function (ctx, destination, time, opts) that works on any
   BaseAudioContext, so the same code renders offline for the numeric check. */
window.WOA = window.WOA || {};
(function (WOA) {
  'use strict';

  var AC = window.AudioContext || window.webkitAudioContext;
  var OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  var TINY = 0.0001;
  var warned = {};
  function warn(key, msg) { if (warned[key]) return; warned[key] = 1; try { console.warn('[WOA.Sfx] ' + msg); } catch (e) {} }

  /* ---------- seeded random ---------- */
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function mf(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  /* ---------- node helpers ---------- */
  function cache(ctx) { return ctx.__woa || (ctx.__woa = {}); }
  function G(ctx, v) { var n = ctx.createGain(); n.gain.value = (v == null ? 1 : v); return n; }
  function F(ctx, type, f, q, gain) {
    var n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f;
    if (q != null) n.Q.value = q; if (gain != null) n.gain.value = gain; return n;
  }
  function chain() { for (var i = 0; i < arguments.length - 1; i++) arguments[i].connect(arguments[i + 1]); return arguments[arguments.length - 1]; }
  function O(ctx, type, f, t, dur) {
    var n = ctx.createOscillator(); n.type = type; n.frequency.setValueAtTime(f, t);
    n.start(t); if (dur != null) n.stop(t + dur); return n;
  }
  // percussive envelope: 0 -> peak (linear, a) -> silence (exponential, d)
  function E(ctx, t, a, peak, d) {
    var n = ctx.createGain(), p = n.gain;
    p.setValueAtTime(0, t); p.linearRampToValueAtTime(Math.max(peak, TINY * 2), t + a);
    p.exponentialRampToValueAtTime(TINY, t + a + d); p.setValueAtTime(0, t + a + d + 0.002);
    return n;
  }
  // attack / hold / release envelope on a param
  function AHR(p, t, a, peak, hold, d) {
    p.setValueAtTime(0, t); p.linearRampToValueAtTime(Math.max(peak, TINY * 2), t + a);
    p.setValueAtTime(Math.max(peak, TINY * 2), t + a + hold);
    p.exponentialRampToValueAtTime(TINY, t + a + hold + d); p.setValueAtTime(0, t + a + hold + d + 0.002);
  }
  function send(ctx, node, o, amount) {
    if (!o || !o.rev || !amount) return;
    var s = G(ctx, amount); node.connect(s); s.connect(o.rev);
  }
  // a per-sound bus: optional saturation, reverb send
  function bus(ctx, dest, o, rev, drive) {
    var b = G(ctx, 1);
    if (drive) { var sh = S(ctx, drive), back = G(ctx, 1 / Math.tanh(drive) * 0.9); chain(b, sh, back, dest); }
    else b.connect(dest);
    send(ctx, b, o, rev);
    return b;
  }
  function lfo(ctx, param, rate, depth, t, type) {
    var l = O(ctx, type || 'sine', rate, t), g = G(ctx, depth); chain(l, g, param); return l;
  }

  /* ---------- buffers ---------- */
  function noiseBuf(ctx, kind) {
    var c = cache(ctx), key = 'n' + kind; if (c[key]) return c[key];
    var sr = ctx.sampleRate, n = Math.floor(sr * 2), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
    var r = rng(kind === 'w' ? 11 : kind === 'p' ? 23 : 37), i, w, max = 0;
    var b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
    for (i = 0; i < n; i++) {
      w = r() * 2 - 1;
      if (kind === 'p') {
        b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.96900 * b2 + w * 0.1538520;
        b3 = 0.86650 * b3 + w * 0.3104856; b4 = 0.55000 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.0168980;
        d[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362; b6 = w * 0.115926;
      } else if (kind === 'b') { last = (last + 0.02 * w) / 1.02; d[i] = last; }
      else d[i] = w;
    }
    // make the loop seamless and remove drift, then normalize
    var a0 = d[0], a1 = d[n - 1];
    for (i = 0; i < n; i++) { d[i] -= a0 + (a1 - a0) * i / (n - 1); if (Math.abs(d[i]) > max) max = Math.abs(d[i]); }
    for (i = 0; i < n; i++) d[i] /= max;
    c[key] = b; return b;
  }
  function N(ctx, o, kind, t, dur) {
    var s = ctx.createBufferSource(); s.buffer = noiseBuf(ctx, kind || 'w'); s.loop = true;
    s.start(t, (o && o.r ? o.r() : 0) * 1.9); if (dur != null) s.stop(t + dur); return s;
  }
  var CURVES = {};
  function S(ctx, k) {
    var curve = CURVES[k];
    if (!curve) {
      curve = new Float32Array(1024); var nk = Math.tanh(k);
      for (var i = 0; i < 1024; i++) { var x = i / 511.5 - 1; curve[i] = Math.tanh(k * x) / nk; }
      CURVES[k] = curve;
    }
    var n = ctx.createWaveShaper(); n.curve = curve; n.oversample = '2x'; return n;
  }
  function irBuf(ctx, secs, seed) {
    var c = cache(ctx), key = 'ir' + secs; if (c[key]) return c[key];
    var sr = ctx.sampleRate, n = Math.floor(sr * secs), b = ctx.createBuffer(2, n, sr);
    for (var ch = 0; ch < 2; ch++) {
      var d = b.getChannelData(ch), r = rng(seed + ch * 101), lp = 0, i;
      for (i = 0; i < n; i++) {
        var tt = i / sr, env = Math.pow(1 - i / n, 2) * Math.exp(-tt * 3.0);
        var damp = 0.85 - 0.7 * (i / n);           // the tail darkens like a wooden hall
        lp += ((r() * 2 - 1) - lp) * damp; d[i] = lp * env;
      }
      for (var k = 0; k < 10; k++) {               // early reflections off timber walls
        var at = Math.floor(sr * (0.006 + r() * 0.06)); if (at < n) d[at] += (r() < 0.5 ? -1 : 1) * (0.7 - k * 0.05);
      }
    }
    c[key] = b; return b;
  }
  // Karplus-Strong plucked string, computed into a buffer (lyre)
  function ksBuf(ctx, f, dur, bright) {
    var c = cache(ctx), key = 'k' + Math.round(f * 4) + '_' + dur + '_' + bright; if (c[key]) return c[key];
    var sr = ctx.sampleRate, n = Math.floor(sr * dur), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
    var P = Math.max(2, Math.round(sr / f - 0.5)), line = new Float32Array(P), r = rng(Math.round(f * 7) + 3);
    var lp = 0, mean = 0, i, max = 1e-9;
    for (i = 0; i < P; i++) { lp += ((r() * 2 - 1) - lp) * bright; line[i] = lp; mean += lp; }
    mean /= P; for (i = 0; i < P; i++) line[i] -= mean;
    var rho = Math.pow(0.001, 1 / (dur * f)), idx = 0;
    for (i = 0; i < n; i++) {
      var nx = idx + 1 === P ? 0 : idx + 1, cur = line[idx];
      d[i] = cur; line[idx] = rho * 0.5 * (cur + line[nx]); idx = nx;
      if (cur > max) max = cur; else if (-cur > max) max = -cur;
    }
    var fade = Math.floor(sr * 0.03);
    for (i = 0; i < n; i++) { d[i] /= max; if (i > n - fade) d[i] *= (n - i) / fade; }
    c[key] = b; return b;
  }

  /* ---------- building blocks ---------- */
  function nhit(ctx, dest, t, type, f, q, a, d, amp, o, kind) {
    var n = N(ctx, o, kind, t, a + d + 0.05), fl = F(ctx, type, Math.min(f, ctx.sampleRate * 0.45), q), e = E(ctx, t, a, amp, d);
    chain(n, fl, e, dest); return fl;
  }
  // noise with a frequency path [[time, freq], ...] and an attack/hold/release
  function nsweep(ctx, dest, t, type, path, q, a, hold, d, amp, o, kind) {
    var n = N(ctx, o, kind, t, a + hold + d + 0.05), fl = F(ctx, type, path[0][1], q), g = G(ctx, 0);
    fl.frequency.setValueAtTime(path[0][1], t);
    for (var k = 1; k < path.length; k++) fl.frequency.exponentialRampToValueAtTime(Math.min(path[k][1], ctx.sampleRate * 0.45), t + path[k][0]);
    AHR(g.gain, t, a, amp, hold, d); chain(n, fl, g, dest); return g;
  }
  function thump(ctx, dest, t, f0, f1, sweep, d, amp) {
    var s = O(ctx, 'sine', f0, t, d + 0.06); s.frequency.exponentialRampToValueAtTime(f1, t + sweep);
    chain(s, E(ctx, t, 0.0015, amp, d), dest);
  }
  // inharmonic partials: [ratio, gain, decay]
  function metal(ctx, dest, t, base, parts, amp) {
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i], fr = base * p[0]; if (fr > ctx.sampleRate * 0.45) continue;
      chain(O(ctx, 'sine', fr, t, p[2] + 0.05), E(ctx, t, 0.0012, amp * p[1], p[2]), dest);
    }
  }
  function pluck(ctx, dest, t, f, amp, dur, bright) {
    var s = ctx.createBufferSource(); s.buffer = ksBuf(ctx, f, dur, bright);
    var body = F(ctx, 'peaking', 240, 1.3, 6), box = F(ctx, 'peaking', 900, 2, 2.5), air = F(ctx, 'highshelf', 3500, null, -5), g = G(ctx, amp);
    chain(s, body, box, air, g, dest); s.start(t); s.stop(t + dur);
  }
  function drum(ctx, dest, t, f, amp, d, o, opt) {
    opt = opt || {};
    var b = bus(ctx, dest, o, opt.rev == null ? 0.3 : opt.rev, 1.4);
    var s = O(ctx, 'sine', f * 2.2, t, d + 0.1);
    s.frequency.exponentialRampToValueAtTime(f, t + 0.028); s.frequency.exponentialRampToValueAtTime(f * 0.82, t + d);
    chain(s, E(ctx, t, 0.0015, amp, d), b);
    var s2 = O(ctx, 'sine', f * 1.59 * 1.5, t, d * 0.5 + 0.1);
    s2.frequency.exponentialRampToValueAtTime(f * 1.59, t + 0.02);
    chain(s2, E(ctx, t, 0.0015, amp * 0.3, d * 0.35), b);
    nhit(ctx, b, t, 'lowpass', opt.skin || 1000, 0.8, 0.001, opt.skinD || 0.09, amp * 0.5, o, 'w');
    nhit(ctx, b, t, 'bandpass', opt.slapF || 2100, 1.1, 0.0005, 0.022, amp * (opt.slap == null ? 0.22 : opt.slap), o, 'w');
  }
  // a horn: detuned saw stack, lip glide, breath, swell, formants, saturation
  function horn(ctx, dest, t, f, dur, amp, o, h) {
    h = h || {};
    var rel = h.rel || Math.min(0.5, dur * 0.3), att = h.att || 0.18;
    var pk = Math.min(h.peak || dur * 0.55, dur - rel - 0.01), bright = h.bright || 10;
    if (pk <= att) pk = att + 0.01;
    var mix = G(ctx, 0.2), sat = S(ctx, h.drive || 2.2), lp = F(ctx, 'lowpass', f * 2, 0.8);
    var f1 = F(ctx, 'peaking', h.f1 || 480, 1.4, 6), f2 = F(ctx, 'peaking', h.f2 || 1150, 2, 4);
    var hs = F(ctx, 'highshelf', 2600, null, -12), out = G(ctx, 0);
    chain(mix, sat, lp, f1, f2, hs, out, dest); send(ctx, out, o, h.rev == null ? 0.5 : h.rev);
    var A = out.gain;
    A.setValueAtTime(0, t); A.linearRampToValueAtTime(amp * 0.45, t + att); A.linearRampToValueAtTime(amp, t + pk);
    A.linearRampToValueAtTime(amp * 0.8, t + dur - rel); A.exponentialRampToValueAtTime(TINY, t + dur); A.setValueAtTime(0, t + dur + 0.002);
    var L = lp.frequency;
    L.setValueAtTime(f * 1.4, t); L.exponentialRampToValueAtTime(f * bright * 0.45, t + att);
    L.exponentialRampToValueAtTime(f * bright, t + pk); L.exponentialRampToValueAtTime(f * 2.5, t + dur);
    var vib = O(ctx, 'sine', h.vibF || 5.2, t, dur + 0.1), vd = G(ctx, 0);
    vd.gain.setValueAtTime(0, t); vd.gain.linearRampToValueAtTime(0, t + pk * 0.6); vd.gain.linearRampToValueAtTime(f * (h.vib || 0.006), t + dur);
    vib.connect(vd);
    var det = [-8, 0, 7], glide = h.glide || 0.93;
    for (var i = 0; i < 3; i++) {
      var s = O(ctx, 'sawtooth', f * glide, t, dur + 0.05); s.detune.value = det[i];
      s.frequency.exponentialRampToValueAtTime(f, t + 0.14); vd.connect(s.frequency); s.connect(mix);
    }
    var sub = O(ctx, 'sine', f * 0.5 * glide, t, dur + 0.05), sg = G(ctx, 0.28 * (h.sub == null ? 1 : h.sub));
    sub.frequency.exponentialRampToValueAtTime(f * 0.5, t + 0.14); chain(sub, sg, out);
    var br = h.breath == null ? 1 : h.breath;
    if (br > 0) {
      var bn = N(ctx, o, 'p', t, dur + 0.05), bf = F(ctx, 'bandpass', Math.min(f * 9, 3000), 0.7), be = G(ctx, 0), B = be.gain;
      chain(bn, bf, be, dest); send(ctx, be, o, 0.3);
      B.setValueAtTime(0, t); B.linearRampToValueAtTime(amp * 0.55 * br, t + 0.05);
      B.exponentialRampToValueAtTime(amp * 0.07 * br, t + 0.4); B.linearRampToValueAtTime(amp * 0.05 * br, t + dur - rel);
      B.exponentialRampToValueAtTime(TINY, t + dur); B.setValueAtTime(0, t + dur + 0.002);
    }
    return dur;
  }
  // soft sustained chord (heal, defeat drone)
  function pad(ctx, dest, t, freqs, dur, amp, att, cut0, cut1, type) {
    var lp = F(ctx, 'lowpass', cut0, 0.7), g = G(ctx, 0);
    lp.frequency.setValueAtTime(cut0, t); lp.frequency.exponentialRampToValueAtTime(cut1, t + att + 0.2);
    AHR(g.gain, t, att, amp, Math.max(0, dur - att - dur * 0.5), dur * 0.5); chain(lp, g, dest);
    for (var i = 0; i < freqs.length; i++) for (var k = -1; k <= 1; k += 2) {
      var s = O(ctx, type || 'triangle', freqs[i], t, dur + 0.05); s.detune.value = k * 7; s.connect(lp);
    }
    return g;
  }
  function creak(ctx, dest, t, dur, f, amp, o, rate0, rate1) {
    var tt = 0;
    while (tt < dur) {
      var k = tt / dur, rate = rate0 + (rate1 - rate0) * k;
      nhit(ctx, dest, t + tt, 'bandpass', f * (0.92 + o.r() * 0.16), 14, 0.0004, 0.014, amp * (0.55 + 0.45 * o.r()) * Math.sin(Math.PI * Math.min(1, k * 1.2 + 0.1)), o, 'w');
      tt += 1 / rate;
    }
  }
  function clink(ctx, dest, t, base, amp, o, long) {
    var L = long || 1;
    metal(ctx, dest, t, base, [[1, 1, 0.16 * L], [1.008, 0.5, 0.15 * L], [1.51, 0.6, 0.11 * L], [2.37, 0.45, 0.08 * L], [3.03, 0.3, 0.06 * L], [4.21, 0.2, 0.045 * L]], amp);
    nhit(ctx, dest, t, 'highpass', 6000, 0.7, 0.0003, 0.004, amp * 0.6, o);
  }
  function anvil(ctx, dest, t, base, amp, o) {
    nhit(ctx, dest, t, 'highpass', 2500, 0.7, 0.0003, 0.008, amp * 0.9, o);
    thump(ctx, dest, t, 170, 95, 0.04, 0.1, amp * 0.6);
    nhit(ctx, dest, t, 'bandpass', 3600, 1, 0.0005, 0.045, amp * 0.35, o);
    metal(ctx, dest, t, base, [[1, 1, 1.2], [1.004, 0.7, 1.1], [2.32, 0.55, 0.75], [3.1, 0.35, 0.5], [4.65, 0.25, 0.35], [5.93, 0.15, 0.25], [7.4, 0.1, 0.15]], amp * 0.4);
  }

  /* ---------- the sounds ---------- */
  var SND = {};
  // interface
  SND.ui_tap = function (ctx, d, t, o) {
    var p = o.p, b = bus(ctx, d, o, 0.05);
    nhit(ctx, b, t, 'bandpass', 2300 * p, 7, 0.0005, 0.03, 0.9, o);
    thump(ctx, b, t, 950 * p, 560 * p, 0.025, 0.04, 0.45);
    nhit(ctx, b, t, 'highpass', 5000, 0.7, 0.0003, 0.005, 0.25, o);
    return 0.12;
  };
  SND.ui_back = function (ctx, d, t, o) {
    var p = o.p, b = bus(ctx, d, o, 0.05);
    nhit(ctx, b, t, 'bandpass', 1700 * p, 7, 0.0005, 0.03, 0.8, o);
    thump(ctx, b, t, 700 * p, 420 * p, 0.025, 0.04, 0.4);
    nhit(ctx, b, t + 0.055, 'bandpass', 1250 * p, 7, 0.0005, 0.035, 0.55, o);
    thump(ctx, b, t + 0.055, 520 * p, 330 * p, 0.03, 0.05, 0.35);
    return 0.16;
  };
  SND.ui_open = function (ctx, d, t, o) {
    var p = o.p, b = bus(ctx, d, o, 0.2);
    nhit(ctx, b, t, 'bandpass', 1900 * p, 6, 0.0005, 0.02, 0.35, o);    // the catch lets go
    creak(ctx, b, t, 0.16, 1100 * p, 0.35, o, 55, 150);
    var th = t + 0.15;
    thump(ctx, b, th, 150 * p, 70 * p, 0.05, 0.16, 0.9);
    nhit(ctx, b, th, 'lowpass', 520, 0.8, 0.001, 0.11, 0.55, o);
    nhit(ctx, b, th, 'bandpass', 390 * p, 4, 0.001, 0.08, 0.5, o);
    nsweep(ctx, b, t, 'bandpass', [[0, 700], [0.18, 1100]], 1.5, 0.04, 0.06, 0.08, 0.12, o, 'b'); // leather rub
    return 0.45;
  };
  SND.ui_error = function (ctx, d, t, o) {
    var p = o.p, b = bus(ctx, d, o, 0.1);
    for (var i = 0; i < 2; i++) {
      var tt = t + i * 0.11, k = 1 - i * 0.12;
      thump(ctx, b, tt, 220 * p * k, 140 * p * k, 0.03, 0.12, 0.8);
      nhit(ctx, b, tt, 'lowpass', 600, 0.8, 0.001, 0.07, 0.6, o);
      nhit(ctx, b, tt, 'bandpass', 320 * p * k, 5, 0.001, 0.1, 0.45, o);
    }
    return 0.35;
  };
  SND.tab = function (ctx, d, t, o) {
    var p = o.p, b = bus(ctx, d, o, 0.05);
    nhit(ctx, b, t, 'highpass', 3500 * p, 0.7, 0.0005, 0.012, 0.35, o);
    nhit(ctx, b, t + 0.004, 'bandpass', 1500 * p, 5, 0.0005, 0.028, 0.65, o);
    thump(ctx, b, t + 0.004, 620 * p, 430 * p, 0.02, 0.03, 0.3);
    return 0.1;
  };
  // rewards
  SND.coin = function (ctx, d, t, o) {
    var p = o.p, b = bus(ctx, d, o, 0.25), tt = t;
    for (var i = 0; i < 4; i++) {
      var last = i === 3;
      clink(ctx, b, tt, (2300 + o.r() * 1300) * p, (last ? 0.55 : 0.4 + o.r() * 0.2), o, last ? 2.2 : 1);
      nhit(ctx, b, tt, 'bandpass', 700, 3, 0.0005, 0.02, 0.15, o);
      tt += 0.045 + o.r() * 0.06;
    }
    return 0.8;
  };
  SND.level_up = function (ctx, d, t, o) {
    var p = o.p, b = bus(ctx, d, o, 0.4), notes = [62, 64, 66, 69, 74], i;
    for (i = 0; i < notes.length; i++) pluck(ctx, b, t + i * 0.085, mf(notes[i]) * p, 0.55, 1.6, 0.65);
    var top = t + 0.43;
    pluck(ctx, b, top, mf(78) * p, 0.45, 1.8, 0.6); pluck(ctx, b, top + 0.012, mf(81) * p, 0.35, 1.8, 0.6);
    pluck(ctx, b, top + 0.024, mf(86) * p, 0.3, 1.6, 0.5);
    pad(ctx, b, t + 0.1, [mf(62) * p, mf(66) * p, mf(69) * p], 1.5, 0.05, 0.3, 500, 2500);
    metal(ctx, b, top + 0.02, 2900 * p, [[1, 1, 0.5], [2.76, 0.4, 0.25], [5.4, 0.2, 0.12]], 0.12);
    return 2.0;
  };
  SND.star = function (ctx, d, t, o) {
    var p = o.p, b = bus(ctx, d, o, 0.4);
    metal(ctx, b, t, 1760 * p, [[1, 1, 1.0], [1.003, 0.6, 0.9], [2.76, 0.4, 0.5], [5.4, 0.25, 0.25], [8.93, 0.12, 0.12]], 0.5);
    nhit(ctx, b, t, 'highpass', 7000, 0.7, 0.0003, 0.01, 0.3, o);
    nsweep(ctx, b, t, 'highpass', [[0, 5000], [0.4, 9000]], 0.7, 0.01, 0.05, 0.35, 0.07, o);
    return 1.2;
  };
  SND.chest = function (ctx, d, t, o) {
    var p = o.p, b = bus(ctx, d, o, 0.3);
    creak(ctx, b, t, 0.2, 900 * p, 0.3, o, 40, 120);
    var th = t + 0.2;
    thump(ctx, b, th, 115 * p, 52 * p, 0.05, 0.28, 1.0);
    nhit(ctx, b, th, 'lowpass', 700, 0.8, 0.001, 0.15, 0.7, o);
    nhit(ctx, b, th, 'bandpass', 420 * p, 3, 0.001, 0.1, 0.5, o);
    var scale = [74, 76, 78, 81, 83, 86, 88, 90, 93], tt = th + 0.06;
    for (var i = 0; i < 9; i++) {
      metal(ctx, b, tt, mf(scale[i]) * p, [[1, 1, 0.6], [2.76, 0.35, 0.25], [5.4, 0.15, 0.1]], 0.2 * (1 - i * 0.06));
      tt += 0.045 + o.r() * 0.035;
    }
    nsweep(ctx, b, th + 0.05, 'bandpass', [[0, 4000], [0.6, 8000]], 1, 0.25, 0.1, 0.6, 0.08, o);
    return 1.6;
  };
  SND.recruit_horn = function (ctx, d, t, o) {
    var p = o.p, b = bus(ctx, d, o, 0);
    horn(ctx, b, t, 110 * p, 2.1, 0.9, o, { att: 0.22, peak: 1.15, rel: 0.55, bright: 11, rev: 0.6, breath: 1.3 });
    return 2.2;
  };
  SND.equip = function (ctx, d, t, o) {
    var p = o.p, b = bus(ctx, d, o, 0.15);
    nsweep(ctx, b, t, 'bandpass', [[0, 500], [0.12, 950]], 2, 0.03, 0.05, 0.08, 0.55, o, 'b');
    creak(ctx, b, t + 0.01, 0.08, 800 * p, 0.25, o, 80, 160);
    thump(ctx, b, t + 0.09, 180 * p, 90 * p, 0.03, 0.08, 0.5);
    clink(ctx, b, t + 0.09, 2600 * p, 0.35, o);
    clink(ctx, b, t + 0.14, 3150 * p, 0.22, o);
    return 0.5;
  };
  SND.upgrade = function (ctx, d, t, o) {
    var p = o.p, b = bus(ctx, d, o, 0.3);
    anvil(ctx, b, t, 1180 * p, 0.85, o);
    anvil(ctx, b, t + 0.34, 1245 * p, 1.0, o);
    return 1.7;
  };
  SND.sell = function (ctx, d, t, o) {
    var p = o.p, b = bus(ctx, d, o, 0.2);
    clink(ctx, b, t, 2900 * p, 0.45, o); clink(ctx, b, t + 0.07, 2450 * p, 0.35, o);
    var th = t + 0.16, mf2 = F(ctx, 'lowpass', 1800, 0.7); mf2.connect(b);
    nhit(ctx, b, th, 'lowpass', 420, 0.8, 0.002, 0.12, 0.7, o, 'w');
    thump(ctx, b, th, 150 * p, 80 * p, 0.03, 0.08, 0.4);
    clink(ctx, mf2, th + 0.01, 2200 * p, 0.3, o); clink(ctx, mf2, th + 0.05, 2700 * p, 0.2, o);
    return 0.6;
  };
  // battle
  SND.wave_start = function (ctx, d, t, o) {
    var p = o.p;
    drum(ctx, d, t, 62 * p, 1.0, 1.25, o, { rev: 0.6, skin: 900, slap: 0.2, skinD: 0.14 });
    nhit(ctx, d, t, 'lowpass', 160, 0.7, 0.004, 0.5, 0.35, o, 'b');   // air pushed by the skin
    return 1.4;
  };
  SND.boss_arrive = function (ctx, d, t, o) {
    var p = o.p, b = bus(ctx, d, o, 0.3);
    nsweep(ctx, b, t, 'lowpass', [[0, 90], [1.2, 160], [2.8, 70]], 0.8, 0.6, 1.0, 1.3, 0.9, o, 'b');
    horn(ctx, b, t + 0.05, 73.42 * p, 2.6, 0.8, o, { att: 0.35, peak: 1.3, rel: 0.7, bright: 7, drive: 3, rev: 0.7 });
    horn(ctx, b, t + 0.4, 103.8 * p, 2.2, 0.28, o, { att: 0.5, peak: 1.2, rel: 0.6, bright: 5, rev: 0.8, breath: 0.4 });
    drum(ctx, b, t, 50 * p, 0.9, 1.3, o, { rev: 0.6, skin: 700, slap: 0.1 });
    return 3.0;
  };
  SND.turn = function (ctx, d, t, o) {
    var p = o.p, b = bus(ctx, d, o, 0.05);
    nhit(ctx, b, t, 'bandpass', 2900 * p, 5, 0.0005, 0.022, 0.6, o);
    metal(ctx, b, t, 1150 * p, [[1, 1, 0.05], [2.4, 0.5, 0.03]], 0.25);
    thump(ctx, b, t, 700 * p, 480 * p, 0.02, 0.035, 0.3);
    return 0.1;
  };
  SND.swing = function (ctx, d, t, o) {
    var p = o.p, b = bus(ctx, d, o, 0.12);
    nsweep(ctx, b, t, 'bandpass', [[0, 500 * p], [0.12, 2600 * p], [0.26, 800 * p]], 1.4, 0.1, 0.02, 0.15, 0.9, o);
    nsweep(ctx, b, t, 'highpass', [[0, 3000 * p], [0.12, 6000 * p], [0.26, 3500 * p]], 0.7, 0.1, 0.02, 0.12, 0.22, o);
    nsweep(ctx, b, t, 'bandpass', [[0, 220 * p], [0.13, 380 * p], [0.26, 200 * p]], 0.8, 0.09, 0.02, 0.15, 0.4, o, 'p');
    return 0.35;
  };
  function slashImpact(ctx, b, t, p, o, k) {
    nsweep(ctx, b, t, 'bandpass', [[0, 5200 * p], [0.06, 2200 * p]], 1.2, 0.004, 0.005, 0.06, 0.7 * k, o);
    var ti = t + 0.012;
    thump(ctx, b, ti, 150 * p, 58 * p, 0.06, 0.17, 1.0 * k);
    nhit(ctx, b, ti, 'lowpass', 900, 0.8, 0.001, 0.12, 0.8 * k, o);
    nhit(ctx, b, ti, 'bandpass', 1400, 1.5, 0.001, 0.035, 0.5 * k, o);
    nhit(ctx, b, ti, 'bandpass', 600, 4, 0.002, 0.07, 0.4 * k, o);
    metal(ctx, b, t, 3400 * p, [[1, 1, 0.1], [1.37, 0.5, 0.07], [2.11, 0.3, 0.05]], 0.1 * k);
  }
  SND.hit_blade = function (ctx, d, t, o) {
    var b = bus(ctx, d, o, 0.12, 2); slashImpact(ctx, b, t, o.p, o, 1); return 0.4;
  };
  SND.hit_blunt = function (ctx, d, t, o) {
    var p = o.p, b = bus(ctx, d, o, 0.15, 2.5);
    thump(ctx, b, t, 115 * p, 42 * p, 0.08, 0.32, 1.0);
    nhit(ctx, b, t, 'lowpass', 450, 0.8, 0.001, 0.22, 0.9, o);
    nhit(ctx, b, t, 'bandpass', 900, 1.5, 0.001, 0.04, 0.55, o);
    nhit(ctx, b, t, 'highpass', 2000, 0.7, 0.0005, 0.015, 0.3, o);
    return 0.5;
  };
  SND.hit_arrow = function (ctx, d, t, o) {
    var p = o.p, b = bus(ctx, d, o, 0.15);
    pluck(ctx, b, t, 98 * p, 0.5, 0.35, 0.9);
    nhit(ctx, b, t, 'bandpass', 1500 * p, 2, 0.0005, 0.02, 0.35, o);
    nsweep(ctx, b, t + 0.02, 'highpass', [[0, 2000], [0.1, 5000]], 0.7, 0.03, 0.02, 0.05, 0.22, o);
    var th = t + 0.13;
    thump(ctx, b, th, 270 * p, 150 * p, 0.02, 0.07, 0.9);
    nhit(ctx, b, th, 'bandpass', 750 * p, 3, 0.0005, 0.06, 0.7, o);
    metal(ctx, b, th, 420 * p, [[1, 1, 0.08], [2.3, 0.6, 0.05]], 0.25);
    var buzz = O(ctx, 'sawtooth', 160 * p, th, 0.2), bl = F(ctx, 'lowpass', 600, 1), be = E(ctx, th, 0.005, 0.12, 0.15);
    var am = G(ctx, 0.5); lfo(ctx, am.gain, 38, 0.5, th).stop(th + 0.2);
    chain(buzz, bl, am, be, b);
    return 0.55;
  };
  SND.throw = function (ctx, d, t, o) {
    var p = o.p, b = bus(ctx, d, o, 0.12), am = G(ctx, 0.5); am.connect(b);
    var l = O(ctx, 'sine', 11, t, 0.65); l.frequency.linearRampToValueAtTime(7, t + 0.6);
    var lg = G(ctx, 0.5); chain(l, lg, am.gain);
    nsweep(ctx, am, t, 'bandpass', [[0, 700 * p], [0.25, 1800 * p], [0.55, 600 * p]], 2, 0.15, 0.1, 0.3, 1.0, o);
    nsweep(ctx, am, t, 'bandpass', [[0, 250 * p], [0.25, 420 * p], [0.55, 220 * p]], 1, 0.15, 0.1, 0.3, 0.45, o, 'p');
    return 0.6;
  };
  SND.crit = function (ctx, d, t, o) {
    var p = o.p, b = bus(ctx, d, o, 0.3, 2.2);
    slashImpact(ctx, b, t, p, o, 1.0);
    thump(ctx, b, t + 0.01, 72 * p, 34 * p, 0.12, 0.5, 0.9);
    nhit(ctx, b, t + 0.01, 'lowpass', 300, 0.8, 0.002, 0.3, 0.7, o, 'b');
    metal(ctx, b, t + 0.005, 1450 * p, [[1, 1, 0.45], [1.006, 0.7, 0.4], [2.41, 0.5, 0.3], [3.37, 0.3, 0.2], [4.9, 0.2, 0.12]], 0.3);
    return 0.8;
  };
  SND.block = function (ctx, d, t, o) {
    var p = o.p, b = bus(ctx, d, o, 0.07, 1.5);
    metal(ctx, b, t, 190 * p, [[1, 1, 0.12], [2.3, 0.6, 0.07], [4.1, 0.35, 0.045], [6.7, 0.2, 0.03]], 0.6);
    thump(ctx, b, t, 140 * p, 90 * p, 0.03, 0.12, 0.8);
    nhit(ctx, b, t, 'bandpass', 1000 * p, 2, 0.0005, 0.03, 0.7, o);
    nhit(ctx, b, t, 'lowpass', 500, 0.8, 0.001, 0.08, 0.5, o);
    metal(ctx, b, t + 0.003, 880 * p, [[1, 1, 0.12], [2.7, 0.5, 0.06]], 0.1);
    return 0.4;
  };
  SND.heal = function (ctx, d, t, o) {
    var p = o.p, b = bus(ctx, d, o, 0.6);
    pad(ctx, b, t, [mf(62) * p, mf(66) * p, mf(69) * p, mf(76) * p], 1.7, 0.09, 0.45, 500, 2200);
    var hi = [74, 78, 81, 86];
    for (var i = 0; i < 4; i++) pluck(ctx, b, t + 0.2 + i * 0.12, mf(hi[i]) * p, 0.16, 1.4, 0.3);
    nsweep(ctx, b, t, 'highpass', [[0, 3500], [0.8, 6000]], 0.7, 0.4, 0.2, 0.8, 0.04, o);
    return 2.0;
  };
  SND.buff = function (ctx, d, t, o) {
    var p = o.p, b = bus(ctx, d, o, 0.35), lp = F(ctx, 'lowpass', 800, 2), g = G(ctx, 0);
    lp.frequency.setValueAtTime(800, t); lp.frequency.exponentialRampToValueAtTime(4500, t + 0.28);
    AHR(g.gain, t, 0.03, 0.4, 0.2, 0.25); chain(lp, g, b);
    var fr = [[330, 'triangle', 1], [330, 'sawtooth', 0.35], [495, 'triangle', 0.45]];
    for (var i = 0; i < fr.length; i++) {
      var s = O(ctx, fr[i][1], fr[i][0] * p, t, 0.55); s.frequency.exponentialRampToValueAtTime(fr[i][0] * 2.1 * p, t + 0.28);
      var sg = G(ctx, fr[i][2]); chain(s, sg, lp);
    }
    metal(ctx, b, t + 0.25, 2640 * p, [[1, 1, 0.4], [2.76, 0.3, 0.15]], 0.12);
    return 0.6;
  };
  SND.debuff = function (ctx, d, t, o) {
    var p = o.p, b = bus(ctx, d, o, 0.3), lp = F(ctx, 'lowpass', 3000, 3), g = G(ctx, 0);
    lp.frequency.setValueAtTime(3000, t); lp.frequency.exponentialRampToValueAtTime(450, t + 0.4);
    AHR(g.gain, t, 0.02, 0.4, 0.2, 0.28); chain(lp, g, b);
    var fr = [[520, 'sawtooth', 0.5, -15], [520, 'sawtooth', 0.5, 15], [551, 'triangle', 0.4, 0]];
    for (var i = 0; i < fr.length; i++) {
      var s = O(ctx, fr[i][1], fr[i][0] * p, t, 0.55); s.detune.value = fr[i][3];
      s.frequency.exponentialRampToValueAtTime(fr[i][0] * 0.4 * p, t + 0.38);
      var sg = G(ctx, fr[i][2]); chain(s, sg, lp);
    }
    thump(ctx, b, t + 0.3, 110 * p, 60 * p, 0.05, 0.15, 0.3);
    return 0.6;
  };
  SND.stun = function (ctx, d, t, o) {
    var p = o.p, b = bus(ctx, d, o, 0.25), dull = F(ctx, 'lowpass', 1600, 0.7); dull.connect(b);
    metal(ctx, dull, t, 360 * p, [[1, 1, 0.38], [1.006, 0.8, 0.35], [2.13, 0.6, 0.22], [2.94, 0.4, 0.15], [4.07, 0.25, 0.1]], 0.55);
    thump(ctx, b, t, 130 * p, 70 * p, 0.04, 0.15, 0.7);
    nhit(ctx, b, t, 'lowpass', 800, 0.8, 0.001, 0.06, 0.5, o);
    // a wobbling ring, like the head spinning
    var w = O(ctx, 'sine', 720 * p, t + 0.05, 0.7), wg = G(ctx, 0), wa = G(ctx, 0.5);
    AHR(wg.gain, t + 0.05, 0.05, 0.12, 0.1, 0.5); lfo(ctx, wa.gain, 7, 0.5, t).stop(t + 0.8);
    chain(w, wa, wg, b);
    return 0.8;
  };
  SND.freeze = function (ctx, d, t, o) {
    var p = o.p, b = bus(ctx, d, o, 0.35);
    nhit(ctx, b, t, 'bandpass', 1800 * p, 1, 0.0005, 0.03, 0.5, o);
    for (var i = 0; i < 28; i++) {
      var tt = t + 0.6 * Math.pow(o.r(), 1.5);
      nhit(ctx, b, tt, 'bandpass', (4000 + 4000 * o.r()) * p, 3, 0.0003, 0.004 + 0.008 * o.r(), 0.15 + 0.45 * o.r(), o);
    }
    metal(ctx, b, t + 0.05, 2900 * p, [[1, 1, 0.5], [1.41, 0.6, 0.4], [2.03, 0.4, 0.3], [2.87, 0.3, 0.2]], 0.14);
    nsweep(ctx, b, t, 'highpass', [[0, 3000], [0.5, 7000]], 0.7, 0.15, 0.1, 0.4, 0.15, o);
    return 0.9;
  };
  SND.burn = function (ctx, d, t, o) {
    var p = o.p, b = bus(ctx, d, o, 0.2, 2);
    nsweep(ctx, b, t, 'bandpass', [[0, 250 * p], [0.25, 1300 * p], [0.7, 500 * p]], 0.8, 0.18, 0.12, 0.4, 0.9, o, 'p');
    nsweep(ctx, b, t, 'lowpass', [[0, 120], [0.3, 220], [0.7, 120]], 0.8, 0.1, 0.2, 0.5, 0.7, o, 'b');
    for (var i = 0; i < 12; i++) {
      nhit(ctx, b, t + 0.08 + 0.7 * o.r(), 'bandpass', 2500 + 2500 * o.r(), 2, 0.0003, 0.004 + 0.01 * o.r(), 0.1 + 0.35 * Math.pow(o.r(), 2), o);
    }
    return 1.0;
  };
  SND.bleed = function (ctx, d, t, o) {
    var p = o.p, b = bus(ctx, d, o, 0.15);
    var drops = [[0, 550, 1500, 0.6], [0.13, 700, 1800, 0.35]];
    for (var i = 0; i < 2; i++) {
      var dd = drops[i], tt = t + dd[0], s = O(ctx, 'sine', dd[1] * p, tt, 0.1);
      s.frequency.exponentialRampToValueAtTime(dd[2] * p, tt + 0.045);
      chain(s, E(ctx, tt, 0.001, dd[3], 0.06), b);
      nhit(ctx, b, tt, 'bandpass', 1100 * p, 3, 0.0005, 0.02, dd[3] * 0.6, o);
    }
    return 0.3;
  };
  SND.death = function (ctx, d, t, o) {
    var p = o.p, b = bus(ctx, d, o, 0.25, 2), muff = F(ctx, 'lowpass', 2500, 0.7); muff.connect(b);
    nsweep(ctx, b, t, 'bandpass', [[0, 800], [0.15, 1400]], 1, 0.08, 0.05, 0.1, 0.3, o);
    var ti = t + 0.12;
    thump(ctx, b, ti, 95 * p, 40 * p, 0.07, 0.35, 1.0);
    nhit(ctx, b, ti, 'lowpass', 400, 0.8, 0.001, 0.25, 0.9, o);
    nhit(ctx, b, ti, 'bandpass', 700, 1.5, 0.001, 0.05, 0.4, o);
    clink(ctx, muff, ti + 0.01, 1800 * p, 0.25, o); clink(ctx, muff, ti + 0.05, 2200 * p, 0.18, o); clink(ctx, muff, ti + 0.12, 1600 * p, 0.12, o);
    var tb = t + 0.3;
    thump(ctx, b, tb, 120 * p, 60 * p, 0.04, 0.15, 0.45);
    nhit(ctx, b, tb, 'lowpass', 450, 0.8, 0.001, 0.1, 0.4, o);
    return 0.9;
  };
  SND.spectral = function (ctx, d, t, o) {
    var p = o.p, b = bus(ctx, d, o, 0.9);
    nsweep(ctx, b, t, 'bandpass', [[0, 450 * p], [0.5, 900 * p], [1.1, 380 * p]], 5, 0.45, 0.2, 0.6, 0.9, o, 'p');
    nsweep(ctx, b, t, 'bandpass', [[0, 1300 * p], [0.5, 1900 * p], [1.1, 1100 * p]], 6, 0.45, 0.2, 0.6, 0.5, o, 'p');
    var g = G(ctx, 0), tr = G(ctx, 0.6); AHR(g.gain, t, 0.4, 0.12, 0.2, 0.6); lfo(ctx, tr.gain, 6, 0.4, t).stop(t + 1.4);
    chain(tr, g, b);
    var fr = [233, 236.5];
    for (var i = 0; i < 2; i++) { var s = O(ctx, 'sine', fr[i] * p, t, 1.35); s.frequency.exponentialRampToValueAtTime(fr[i] * 0.86 * p, t + 1.2); s.connect(tr); }
    return 1.6;
  };
  // a spirit wolf's howl: a voice gliding up, held with a slow vibrato, falling away, with breath and distance
  SND.wolf_howl = function (ctx, d, t, o) {
    var p = o.p, b = bus(ctx, d, o, 0.8);
    var g = G(ctx, 0), fm = F(ctx, 'peaking', 1050 * p, 1.6, 7), lp = F(ctx, 'lowpass', 2600, 0.7);
    chain(g, fm, lp, b); AHR(g.gain, t, 0.25, 0.5, 0.95, 0.6);
    var vib = O(ctx, 'sine', 5.5, t, 1.9), vd = G(ctx, 0);
    vd.gain.setValueAtTime(0, t); vd.gain.linearRampToValueAtTime(0, t + 0.45); vd.gain.linearRampToValueAtTime(8 * p, t + 0.9); vib.connect(vd);
    var vo = [['sine', 0, 1], ['triangle', 6, 0.35]];
    for (var i = 0; i < 2; i++) {
      var s = O(ctx, vo[i][0], 420 * p, t, 1.9), sg = G(ctx, vo[i][2]); s.detune.value = vo[i][1];
      s.frequency.exponentialRampToValueAtTime(700 * p, t + 0.5); s.frequency.setValueAtTime(700 * p, t + 0.8);
      s.frequency.exponentialRampToValueAtTime(450 * p, t + 1.8);
      vd.connect(s.frequency); chain(s, sg, g);
    }
    nsweep(ctx, b, t, 'bandpass', [[0, 900 * p], [0.5, 1400 * p], [1.6, 800 * p]], 1.2, 0.2, 0.9, 0.6, 0.08, o, 'p');
    return 1.9;
  };
  // a heavy two-handed axe blow: the cut, a deep thump and drum the ground feels, a short ring of iron
  SND.axe_heavy = function (ctx, d, t, o) {
    var p = o.p, b = bus(ctx, d, o, 0.35, 2.2);
    slashImpact(ctx, b, t, p, o, 1.0);
    thump(ctx, b, t + 0.01, 72 * p, 34 * p, 0.14, 0.6, 1.0);
    drum(ctx, b, t + 0.005, 55 * p, 0.8, 0.8, o, { rev: 0.4, skin: 700, slap: 0.12 });
    nhit(ctx, b, t + 0.01, 'lowpass', 260, 0.8, 0.002, 0.35, 0.6, o, 'b');
    metal(ctx, b, t + 0.005, 1250 * p, [[1, 1, 0.3], [1.006, 0.6, 0.28], [2.41, 0.4, 0.2], [3.37, 0.25, 0.12]], 0.22);
    return 0.9;
  };
  // a war banner thrown open: heavy cloth flapping, a snap, a short horn blat
  SND.banner = function (ctx, d, t, o) {
    var p = o.p, b = bus(ctx, d, o, 0.2), am = G(ctx, 0.5); am.connect(b);
    var l = O(ctx, 'sine', 13, t, 0.75); l.frequency.linearRampToValueAtTime(6, t + 0.7);
    var lg = G(ctx, 0.5); chain(l, lg, am.gain);
    nsweep(ctx, am, t, 'bandpass', [[0, 420 * p], [0.3, 1100 * p], [0.68, 380 * p]], 1.6, 0.08, 0.2, 0.4, 1.0, o);
    nsweep(ctx, am, t, 'bandpass', [[0, 160 * p], [0.3, 300 * p], [0.68, 150 * p]], 1, 0.08, 0.2, 0.4, 0.5, o, 'p');
    nhit(ctx, b, t + 0.06, 'bandpass', 1800 * p, 1.2, 0.0008, 0.03, 0.45, o);
    horn(ctx, b, t + 0.1, 98 * p, 0.42, 0.35, o, { att: 0.04, peak: 0.14, rel: 0.2, bright: 8, rev: 0.4, breath: 0.5 });
    return 0.75;
  };
  SND.victory = function (ctx, d, t, o) {
    var p = o.p, b = bus(ctx, d, o, 0.2);
    var hits = [[0, 70, 0.85, 0.5], [0.36, 92, 0.55, 0.3], [0.54, 92, 0.55, 0.3], [0.72, 62, 1.0, 0.9],
                [2.1, 92, 0.35, 0.25], [2.2, 92, 0.45, 0.25], [2.3, 92, 0.55, 0.25], [2.4, 92, 0.65, 0.25], [2.55, 58, 1.0, 1.0]];
    for (var i = 0; i < hits.length; i++) drum(ctx, b, t + hits[i][0], hits[i][1] * p, hits[i][2], hits[i][3], o, { rev: 0.4 });
    var D3 = 146.8 * p, A3 = 220 * p, D4 = 293.7 * p;
    horn(ctx, b, t, D3, 0.36, 0.5, o, { att: 0.03, peak: 0.12, rel: 0.15, bright: 9, rev: 0.4, breath: 0.6 });
    horn(ctx, b, t + 0.36, A3, 0.36, 0.5, o, { att: 0.03, peak: 0.12, rel: 0.15, bright: 9, rev: 0.4, breath: 0.6 });
    horn(ctx, b, t + 0.72, D4, 2.3, 0.55, o, { att: 0.05, peak: 1.8, rel: 0.45, bright: 8, rev: 0.5, breath: 0.6 });
    horn(ctx, b, t + 0.72, A3, 2.3, 0.35, o, { att: 0.08, peak: 1.8, rel: 0.45, bright: 7, rev: 0.5, breath: 0.3 });
    horn(ctx, b, t + 0.72, D3 / 2, 2.4, 0.3, o, { att: 0.1, peak: 1.6, rel: 0.5, bright: 6, rev: 0.5, breath: 0 });
    var strum = [62, 66, 69, 74];
    for (i = 0; i < 4; i++) pluck(ctx, b, t + 0.72 + i * 0.015, mf(strum[i]) * p, 0.3, 2.0, 0.6);
    return 3.2;
  };
  SND.defeat = function (ctx, d, t, o) {
    var p = o.p, b = bus(ctx, d, o, 0.4);
    pad(ctx, b, t, [73.42 * p, 110 * p], 3.2, 0.16, 0.6, 600, 350, 'sawtooth');
    pad(ctx, b, t + 1.0, [87.31 * p], 2.2, 0.12, 0.5, 500, 300, 'sawtooth');
    var hits = [[0, 0.9], [1.0, 0.65], [2.0, 0.45]];
    for (var i = 0; i < 3; i++) drum(ctx, b, t + hits[i][0], 55 * p, hits[i][1], 1.0, o, { rev: 0.5, skin: 600, slap: 0.08 });
    horn(ctx, b, t + 0.2, 73.42 * p, 2.8, 0.3, o, { att: 0.5, peak: 1.0, rel: 1.0, bright: 4, rev: 0.7, breath: 0.5 });
    nsweep(ctx, b, t, 'bandpass', [[0, 400], [1.5, 700], [3, 350]], 1, 1.0, 0.8, 1.2, 0.2, o, 'p');
    return 3.3;
  };

  // loudness of each sound (tuned with the offline check so peaks sit in range)
  var LEVEL = { ui_tap: 2.275, ui_back: 0.665, ui_open: 0.252, ui_error: 0.343, tab: 2.466, coin: 0.158, level_up: 0.486, star: 1.079, chest: 0.374, recruit_horn: 0.488, equip: 0.258, upgrade: 0.319, sell: 0.425, wave_start: 1.013, boss_arrive: 0.824, turn: 1.186, swing: 0.715, hit_blade: 1.533, hit_blunt: 1.702, hit_arrow: 0.352, throw: 1.037, crit: 2.28, block: 2.087, heal: 0.53, buff: 0.338, debuff: 0.395, stun: 0.966, freeze: 1.266, burn: 0.439, bleed: 0.663, death: 0.506, spectral: 0.888, victory: 0.681, defeat: 0.531, wolf_howl: 0.6, axe_heavy: 1.9, banner: 0.9 };

  /* ---------- music ---------- */
  function contNoise(ctx, o, kind, t) { return N(ctx, o, kind, t, null); }
  function droneVoice(ctx, dest, t, f, amp, cut, type, stops) {
    var lp = F(ctx, 'lowpass', cut, 0.9), g = G(ctx, amp); chain(lp, g, dest);
    stops.push(lfo(ctx, lp.frequency, 0.03 + (f % 7) * 0.006, cut * 0.35, t));
    for (var k = -1; k <= 1; k += 2) { var s = O(ctx, type || 'sawtooth', f, t, null); s.detune.value = k * 5; s.connect(lp); stops.push(s); }
  }
  function wind(ctx, dest, t, o, level, stops) {
    var wn = contNoise(ctx, o, 'p', t), wb = F(ctx, 'bandpass', 480, 0.9), wl = F(ctx, 'lowpass', 1500, 0.7), wg = G(ctx, level);
    stops.push(wn, lfo(ctx, wb.frequency, 0.05, 220, t), lfo(ctx, wg.gain, 0.11, level * 0.5, t));
    chain(wn, wb, wl, wg, dest);
    var ws = contNoise(ctx, o, 'w', t), wf = F(ctx, 'bandpass', 1400, 9), wsg = G(ctx, level * 0.12);
    stops.push(ws, lfo(ctx, wf.frequency, 0.04, 300, t), lfo(ctx, wsg.gain, 0.07, level * 0.12, t));
    chain(ws, wf, wsg, dest);
  }
  function step(pat, i) { return pat.charAt(i); }
  function playPattern(ctx, d, t, len, pat, o, kit, accent) {
    var st = len / 16;
    for (var i = 0; i < 16; i++) {
      var c = step(pat, i), tt = t + i * st + (o.r() - 0.5) * 0.008, v = (i === 0 ? 1 : 0.78 + o.r() * 0.22) * (accent || 1);
      if (c === 'L') drum(ctx, d, tt, kit.L, kit.Lamp * v, kit.Ld, o, { rev: 0.35, skin: 850 });
      else if (c === 'M') drum(ctx, d, tt, kit.M, kit.Mamp * v, 0.28, o, { rev: 0.3, skin: 1300 });
      else if (c === 's') { nhit(ctx, d, tt, 'bandpass', 2500, 1.5, 0.0005, 0.03, 0.22 * v, o); thump(ctx, d, tt, 260, 190, 0.02, 0.04, 0.12 * v); }
      else if (c === '.' && i % 2 === 0 && o.r() < 0.1) nhit(ctx, d, tt, 'bandpass', 1800, 1.5, 0.0005, 0.02, 0.07, o);
    }
  }
  var MUS = {};
  MUS.camp = {
    len: 4.0,
    start: function (ctx, d, t, o) {
      var stops = [];
      wind(ctx, d, t, o, 0.07, stops);
      var fire = contNoise(ctx, o, 'b', t), fl = F(ctx, 'lowpass', 300, 0.7), fg = G(ctx, 0.05);
      stops.push(fire, lfo(ctx, fg.gain, 0.3, 0.02, t)); chain(fire, fl, fg, d);
      droneVoice(ctx, d, t, 73.42, 0.05, 380, 'sawtooth', stops);
      droneVoice(ctx, d, t, 110, 0.025, 420, 'sawtooth', stops);
      var sub = O(ctx, 'sine', 73.42, t, null), sg = G(ctx, 0.08); chain(sub, sg, d); stops.push(sub, lfo(ctx, sg.gain, 0.08, 0.03, t));
      return stops;
    },
    bar: function (ctx, d, t, i, o) {
      var len = this.len, n = 5 + Math.floor(o.r() * 7), k;
      for (k = 0; k < n; k++) {
        nhit(ctx, d, t + o.r() * len, 'bandpass', 1500 + o.r() * 3500, 1.5, 0.0003, 0.004 + o.r() * 0.015, 0.06 + 0.45 * Math.pow(o.r(), 3), o);
      }
      if (o.r() < 0.4) { var tp = t + o.r() * len; nhit(ctx, d, tp, 'bandpass', 520, 2, 0.0005, 0.03, 0.22, o); nhit(ctx, d, tp, 'highpass', 3000, 0.7, 0.0003, 0.006, 0.15, o); }
      var scale = [50, 53, 55, 57, 60, 62, 65, 67, 69];
      var pats = [[0, 3, 5], [0, 2, 6], [1, 4], [0, 5, 6], [0, 3], [2, 5, 7]];
      var pos = (i % 4 === 3) ? [0, 4] : pats[Math.floor(o.r() * pats.length)];
      if (o.idx == null) o.idx = 4;
      for (k = 0; k < pos.length; k++) {
        if (i % 4 === 3 && k === pos.length - 1) o.idx = o.r() < 0.5 ? 0 : 5;
        else { o.idx += Math.floor(o.r() * 5) - 2; o.idx = Math.max(0, Math.min(scale.length - 1, o.idx)); }
        var tt = t + pos[k] * (len / 8) + (o.r() - 0.5) * 0.03, m = scale[o.idx];
        pluck(ctx, d, tt, mf(m), 0.3, 2.6, 0.45);
        if (o.r() < 0.25 && m - 7 >= 43) pluck(ctx, d, tt + 0.01, mf(m - 7), 0.16, 2.6, 0.4);
      }
      if (i % 8 === 0) pluck(ctx, d, t, mf(38), 0.25, 3.5, 0.35);
    }
  };
  MUS.battle = {
    len: 2.5,
    kit: { L: 58, Lamp: 0.75, Ld: 0.55, M: 96, Mamp: 0.45 },
    pats: ['L...M...L.L.M...', 'L..LM...L...M.s.', 'L...M..sL.L.M..M'],
    fill: 'L..LM..ML.MLM.MM',
    start: function (ctx, d, t, o) {
      var stops = [];
      droneVoice(ctx, d, t, 73.42, 0.045, 320, 'sawtooth', stops);
      droneVoice(ctx, d, t, 110, 0.018, 360, 'sawtooth', stops);
      var sub = O(ctx, 'sine', 55, t, null), sg = G(ctx, 0.09); chain(sub, sg, d); stops.push(sub);
      var rn = contNoise(ctx, o, 'b', t), rl = F(ctx, 'lowpass', 200, 0.7), rg = G(ctx, 0.06); chain(rn, rl, rg, d); stops.push(rn);
      return stops;
    },
    bar: function (ctx, d, t, i, o) {
      var pat = (i % 8 === 7) ? this.fill : this.pats[(Math.floor(i / 4) + (o.r() < 0.25 ? 1 : 0)) % this.pats.length];
      playPattern(ctx, d, t, this.len, pat, o, this.kit, 1);
      if (i % 8 === 4 && o.r() < 0.75) {
        var far = F(ctx, 'lowpass', 1000, 0.7), fg = G(ctx, 1); chain(far, fg, d);
        horn(ctx, far, t, o.r() < 0.5 ? 73.42 : 98, 3.0, 0.24, o, { att: 0.5, peak: 1.4, rel: 0.9, bright: 5, rev: 1.2, breath: 0.4 });
      }
    }
  };
  MUS.boss = {
    len: 4 * 60 / 112,
    kit: { L: 52, Lamp: 0.8, Ld: 0.5, M: 88, Mamp: 0.5 },
    pats: ['L.LsM.L.L.LsM.Ms', 'L.L.M.LML.L.MsMs', 'L..sM.LsL.L.M.MM'],
    fill: 'LLMsLLMsLMLMMMMM',
    start: function (ctx, d, t, o) {
      var stops = [];
      droneVoice(ctx, d, t, 73.42, 0.04, 420, 'sawtooth', stops);
      droneVoice(ctx, d, t, 77.78, 0.032, 400, 'sawtooth', stops);
      droneVoice(ctx, d, t, 103.83, 0.02, 450, 'sawtooth', stops);
      var sub = O(ctx, 'sine', 36.71, t, null), sg = G(ctx, 0.12); chain(sub, sg, d); stops.push(sub);
      var rn = contNoise(ctx, o, 'b', t), rl = F(ctx, 'lowpass', 130, 0.7), rg = G(ctx, 0.09);
      stops.push(rn, lfo(ctx, rg.gain, 0.09, 0.05, t)); chain(rn, rl, rg, d);
      return stops;
    },
    bar: function (ctx, d, t, i, o) {
      var pat = (i % 8 === 7) ? this.fill : this.pats[(Math.floor(i / 4) + (o.r() < 0.3 ? 1 : 0)) % this.pats.length];
      drum(ctx, d, t, 44, 0.85, 1.0, o, { rev: 0.5, skin: 600, slap: 0.1 });
      playPattern(ctx, d, t, this.len, pat, o, this.kit, 0.95);
      if (i % 4 === 2 && o.r() < 0.7) {
        var far = F(ctx, 'lowpass', 1100, 0.7), fg = G(ctx, 1); chain(far, fg, d);
        horn(ctx, far, t, 73.42, 2.0, 0.24, o, { att: 0.3, peak: 1.0, rel: 0.6, bright: 6, rev: 1.0, breath: 0.4, drive: 3 });
        horn(ctx, far, t + 0.1, 103.83, 1.9, 0.12, o, { att: 0.35, peak: 1.0, rel: 0.6, bright: 5, rev: 1.0, breath: 0 });
      }
    }
  };
  var FADE = 1.5;
  var MUSIC_GAIN = { camp: 0.674, battle: 0.393, boss: 0.255 };
  function Player(ctx, ch, mode, t0, seed, fade) {
    var m = MUS[mode], dry = G(ctx, 0), wet = G(ctx, 0), self = this, mg = MUSIC_GAIN[mode] || 1;
    dry.connect(ch.mus); wet.connect(ch.musRev);
    var f = fade == null ? FADE : fade;
    [dry.gain, wet.gain].forEach(function (p) { p.setValueAtTime(0, t0); p.linearRampToValueAtTime(mg, t0 + f); });
    var o = { r: rng(seed), p: 1, rev: wet };
    var stops = m.start(ctx, dry, t0, o), next = t0, i = 0;
    this.stopped = false; this.endAt = Infinity;
    this.pump = function (until, now) {
      if (self.stopped) return;
      if (now != null && next < now) { var skip = Math.ceil((now - next) / m.len); next += skip * m.len; i += skip; }
      while (next < until) { m.bar(ctx, dry, next, i, o); next += m.len; i++; }
    };
    this.stop = function (t) {
      if (self.stopped) return; self.stopped = true; self.endAt = t + FADE + 0.2;
      [dry.gain, wet.gain].forEach(function (p) {
        p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(0, t + FADE);
      });
      for (var k = 0; k < stops.length; k++) { try { stops[k].stop(t + FADE + 0.1); } catch (e) {} }
    };
    this.dispose = function () { try { dry.disconnect(); wet.disconnect(); } catch (e) {} };
  }

  /* ---------- master chain ---------- */
  var CLIP = (function () {
    var c = new Float32Array(2048);
    for (var i = 0; i < 2048; i++) {
      var x = i / 1023.5 - 1, a = Math.abs(x), y = a <= 0.7 ? a : 0.7 + 0.27 * Math.tanh((a - 0.7) / 0.27);
      c[i] = x < 0 ? -y : y;
    }
    return c;
  })();
  function buildChain(ctx, out) {
    var comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 3; comp.attack.value = 0.004; comp.release.value = 0.25;
    var lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.1;
    var clip = ctx.createWaveShaper(); clip.curve = CLIP; clip.oversample = '2x';
    var master = G(ctx, 1), pre = G(ctx, 1);
    var sfx = G(ctx, 1), sfxRev = G(ctx, 1), mus = G(ctx, 0.55), musRev = G(ctx, 0.55);
    var conv = ctx.createConvolver(); conv.buffer = irBuf(ctx, 2.2, 7); var revOut = G(ctx, 0.6);
    sfx.connect(pre); mus.connect(pre); sfxRev.connect(conv); musRev.connect(conv); chain(conv, revOut, pre);
    chain(pre, comp, lim, clip, master, out);
    return { sfx: sfx, sfxRev: sfxRev, mus: mus, musRev: musRev, master: master };
  }
  var MUSIC_LEVEL = 0.55;

  /* ---------- live engine ---------- */
  var ctx = null, ch = null, muted = false, hidden = false, volS = 1, volM = 1, seedN = 1;
  var wantMode = 'none', player = null, oldPlayers = [], timer = null;

  function ramp(p, v) { try { var t = ctx.currentTime; p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(v, t + 0.08); } catch (e) {} }
  function applyVol() {
    if (!ch) return;
    ramp(ch.sfx.gain, volS); ramp(ch.sfxRev.gain, volS);
    ramp(ch.mus.gain, volM * MUSIC_LEVEL); ramp(ch.musRev.gain, volM * MUSIC_LEVEL);
    ramp(ch.master.gain, (muted || hidden) ? 0 : 1);
  }
  function resume() { try { var pr = ctx.resume(); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {} }
  function suspendSoon() {
    setTimeout(function () {
      if (ctx && (muted || hidden) && ctx.state === 'running') { try { var pr = ctx.suspend(); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {} }
    }, 150);
  }
  function tick() {
    if (!ctx || ctx.state !== 'running') return;
    var now = ctx.currentTime;
    if (player) player.pump(now + 0.5, now);
    for (var i = oldPlayers.length - 1; i >= 0; i--) if (now > oldPlayers[i].endAt) { oldPlayers[i].dispose(); oldPlayers.splice(i, 1); }
  }
  function startMode(mode) {
    var t = ctx.currentTime + 0.05;
    if (player) { player.stop(t); oldPlayers.push(player); player = null; }
    if (mode !== 'none') { player = new Player(ctx, ch, mode, t, 1000 + (seedN++) * 7919); player.pump(t + 0.5); }
  }
  /* ---------- recorded sounds ----------
     Until its files have loaded, and whenever recorded sounds are switched off, the made sound plays. g is a recording's
     level beside the made sound, set from measured peak and energy. Sounds that play very often or work well as made
     (the tab tick, taps) keep the made sound. */
  var REC = {
    swing: { f: ['swing1', 'swing2', 'swing4'], g: 0.5 },
    hit_blade: { f: ['slice1', 'slice2'], g: 0.85 },
    block: { f: ['block1', 'block2', 'block3', 'block4', 'clash1', 'clash2'], g: 0.85 },
    hit_arrow: { f: ['arrow1', 'arrow2', 'arrow3'], g: 0.8 },
    hit_blunt: { f: ['blunt1', 'blunt2', 'blunt3', 'blunt4'], g: 1 },
    coin: { f: ['coin1'], g: 0.9 },
    sell: { f: ['coin2'], g: 1 },
    equip: { f: ['equip1', 'equip2', 'equip3'], g: 0.85 }
  };
  var recOn = true, recAsked = false, recBuf = {}, recLast = {};
  function loadRec() {
    if (recAsked || !ctx || !window.fetch) return;
    recAsked = true;
    Object.keys(REC).forEach(function (name) {
      REC[name].f.forEach(function (file) {
        /* SFX_BASE: a page that sits in another folder (the sound test page) says where the game's folder is */
        fetch((WOA.SFX_BASE || '') + 'sfx/' + file + '.mp3?v=' + (WOA.VERSION || '')).then(function (r) { if (!r.ok) throw new Error('status ' + r.status); return r.arrayBuffer(); })
          .then(function (ab) {
            var pr = ctx.decodeAudioData(ab, function (b) { (recBuf[name] = recBuf[name] || []).push(b); }, function () { warn('rec:' + file, 'could not decode sfx/' + file); });
            if (pr && pr.catch) pr.catch(function () {});      /* newer browsers also hand back a promise; the two callbacks have already dealt with it */
          })
          .catch(function (e) { warn('rec:' + file, 'could not load sfx/' + file + ': ' + e); });
      });
    });
  }
  function playRec(name, v, p, t) {
    var list = recBuf[name], k = Math.floor(Math.random() * list.length), src, g, wet;
    if (list.length > 1 && k === recLast[name]) k = (k + 1) % list.length;      /* never the same recording twice running */
    recLast[name] = k;
    src = ctx.createBufferSource(); src.buffer = list[k]; src.playbackRate.value = p;
    g = G(ctx, v * REC[name].g); wet = G(ctx, v * REC[name].g * 0.18);
    src.connect(g); g.connect(ch.sfx); src.connect(wet); wet.connect(ch.sfxRev);
    src.onended = function () { try { src.disconnect(); g.disconnect(); wet.disconnect(); } catch (e) {} };
    src.start(t);
  }
  function setRecorded(on) { recOn = !!on; if (recOn && ctx) loadRec(); }
  function unlock() {
    try {
      if (!AC) { warn('noac', 'Web Audio is not available'); return; }
      if (!ctx) {
        ctx = new AC(); ch = buildChain(ctx, ctx.destination);
        var sb = ctx.createBuffer(1, 1, ctx.sampleRate), ss = ctx.createBufferSource(); ss.buffer = sb; ss.connect(ctx.destination); ss.start(0);
        applyVol();
        timer = setInterval(tick, 100);
        if (wantMode !== 'none') startMode(wantMode);
        if (muted) suspendSoon();
        if (recOn) loadRec();
      }
      if (ctx.state !== 'running' && !muted && !hidden) resume();
    } catch (e) { warn('unlock', 'unlock failed: ' + e); }
  }
  function play(name, opts) {
    if (!SND[name]) { warn('n:' + name, 'unknown sound "' + name + '"'); return; }
    if (!ctx || muted || hidden || ctx.state !== 'running') return;
    try {
      opts = opts || {};
      var v = opts.volume == null ? 1 : Math.max(0, Math.min(1, +opts.volume || 0)); if (!v) return;
      var p = opts.pitch == null ? 1 : Math.max(0.25, Math.min(4, +opts.pitch || 1));
      if (recOn && recBuf[name] && recBuf[name].length) { playRec(name, v, p, ctx.currentTime + 0.01); return; }
      var t = ctx.currentTime + 0.01, dry = G(ctx, v * (LEVEL[name] || 1)), wet = G(ctx, v * (LEVEL[name] || 1));
      dry.connect(ch.sfx); wet.connect(ch.sfxRev);
      var dur = SND[name](ctx, dry, t, { p: p, r: rng(seedN++ * 2654435761), rev: wet }) || 2;
      setTimeout(function () { try { dry.disconnect(); wet.disconnect(); } catch (e) {} }, (dur + 3) * 1000);
    } catch (e) { warn('p:' + name, 'play "' + name + '" failed: ' + e); }
  }
  function music(mode) {
    if (mode !== 'none' && !MUS[mode]) { warn('m:' + mode, 'unknown music "' + mode + '"'); return; }
    if (mode === wantMode) return;
    wantMode = mode;
    if (!ctx) return;
    try { startMode(mode); } catch (e) { warn('music', 'music failed: ' + e); }
  }
  function clamp01(x, d) { x = +x; return isNaN(x) ? d : Math.max(0, Math.min(1, x)); }
  function setVolume(s, m) { volS = clamp01(s, volS); volM = clamp01(m, volM); applyVol(); }
  function setMuted(f) {
    muted = !!f; if (!ctx) return;
    applyVol();
    if (muted) suspendSoon(); else if (!hidden) resume();
  }
  function setHidden(h) {
    if (h === hidden) return; hidden = h; if (!ctx) return;
    applyVol();
    if (hidden) suspendSoon(); else if (!muted) resume();
  }
  document.addEventListener('visibilitychange', function () { setHidden(!!document.hidden); });
  window.addEventListener('pagehide', function () { setHidden(true); });
  window.addEventListener('pageshow', function () { setHidden(!!document.hidden); });

  /* ---------- offline render (for the numeric check) ---------- */
  function renderOffline(what, seconds) {
    return new Promise(function (resolve, reject) {
      try {
        if (!OAC) throw new Error('no OfflineAudioContext');
        var sr = 44100, secs = seconds || (MUS[what] ? 8 : 6);
        var oc = new OAC(2, Math.floor(sr * secs), sr), c = buildChain(oc, oc.destination), nominal = secs;
        if (MUS[what]) {
          c.mus.gain.value = MUSIC_LEVEL; c.musRev.gain.value = MUSIC_LEVEL;
          var pl = new Player(oc, c, what, 0, 4242, 0.05); pl.pump(secs);
        } else if (SND[what]) {
          var dry = G(oc, LEVEL[what] || 1), wet = G(oc, LEVEL[what] || 1); dry.connect(c.sfx); wet.connect(c.sfxRev);
          nominal = SND[what](oc, dry, 0.02, { p: 1, r: rng(12345), rev: wet });
        } else throw new Error('unknown ' + what);
        var done = function (buf) { resolve({ buffer: buf, nominal: nominal }); };
        oc.oncomplete = function (e) { done(e.renderedBuffer); };
        var pr = oc.startRendering();
        if (pr && pr.then) { oc.oncomplete = null; pr.then(done, reject); }
      } catch (e) { reject(e); }
    });
  }

  WOA.Sfx = {
    unlock: unlock,
    play: play,
    names: function () { return Object.keys(SND); },
    music: music,
    setVolume: setVolume,
    setMuted: setMuted,
    isMuted: function () { return muted; },
    setRecorded: setRecorded,
    isRecorded: function () { return recOn; },
    _recLoaded: function () { var n = 0, k; for (k in recBuf) n += recBuf[k].length; return n; },
    _recFiles: function () { var n = 0, k; for (k in REC) n += REC[k].f.length; return n; },
    // for dev/audio-test.html only
    _musicNames: function () { return Object.keys(MUS); },
    _renderOffline: renderOffline,
    _level: LEVEL
  };
})(window.WOA);
