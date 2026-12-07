/* War of Ages web tester: shared helpers. Works in the browser and in Node (for the balance checks). */
(function () {
  var root = typeof window !== 'undefined' ? window : globalThis;
  var W = root.WOA = root.WOA || {};
  W.VERSION = '0.12.0';
  W.DPR = (typeof window !== 'undefined') ? Math.min(window.devicePixelRatio || 1, 2) : 1;
  W.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  W.lerp = function (a, b, t) { return a + (b - a) * t; };
  /* Small seeded random generator (mulberry32). */
  W.rng = function (seed) {
    var s = (seed >>> 0) || 1;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0; var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  W.hash = function (str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  W.fmt = function (n) {
    n = Math.round(n);
    if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + 'M';
    if (n >= 1e5) return Math.round(n / 1e3) + 'k';
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  };
  W.cap = function (s) { return s.charAt(0).toUpperCase() + s.slice(1); };
})();
