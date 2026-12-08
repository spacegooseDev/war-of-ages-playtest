/* =============================================================================
 * War of Ages - painted hero pictures
 * -----------------------------------------------------------------------------
 * A hero listed here is shown with painted pictures in place of the code-drawn
 * art: a card and a face (plain image files in img/heroes/) and a standing body
 * that Units.draw moves about. A hero that is not listed keeps the drawn art.
 * So does a listed hero until all three of its files have loaded, and for good
 * if one of them cannot be loaded: a hero is never half painted and half drawn.
 *
 * A listed hero may also have pose pictures and a move table: its skills are
 * then played as poses swapped with hard cuts (see "moves" in art-units.js).
 * The poses load in the background once the hero is painted; until a pose is
 * in, or for good if it fails, the standing picture stands in for it.
 *
 * API (window.WOA.Pictures)
 *   url(id, kind)   kind 'card' | 'face': the file's address once the hero is painted, else ''
 *   has(id)         true once the hero is painted
 *   drop(id)        back to the drawn art for this hero (Units.draw calls it if a picture fails to draw)
 *   ids()           the heroes listed
 *   poses(id)       { loaded: [names], failed: [names], waiting: [names] } for the pose pictures
 * ========================================================================== */
(function () {
'use strict';
var WOA = window.WOA = window.WOA || {};

/* body: the body file's width and height. feet: the middle of the soles. tall: crown to soles.
   hand: where a cast glows. tip: the axe's cutting edge. pivot: where a swing turns (the shoulders).
   All in the body file's own pixels; tools/hero-pictures.py prints the line (the tip, pivot and poses with --poses).
   poses: one file each, img/heroes/<id>-<file or name>.webp, made at the body file's scale, points in its own pixels
   (the wolves keep their own scale: they are drawn at a size set by his height, not by their pixels).
   moves: the move tables (keys [t, picture, values, smear, alt]; see "moves" in art-units.js). Times in seconds of
   fight time from the move's start; dx, dy in game units (a hundredth of his height); L, Sq, Bv in shares of tall. */
var LIST = {
  hrafn: { body: [449, 774], feet: [218.8, 769.2], tall: 720, hand: [286.5, 409.2], tip: [446.7, 418.7], pivot: [226.0, 158.9],
    poses: {
      swing: { size: [616, 711], feet: [271.6, 707.2], tall: 720, tip: [591.2, 262.9], pivot: [304.2, 173.6] },
      raise: { size: [518, 871], feet: [284.7, 867.2], tall: 720, tip: [67.3, 78.7], pivot: [355.2, 304.2] },
      chop: { size: [533, 620], feet: [227.4, 610.7], tall: 720, tip: [450.1, 576.3], pivot: [395.9, 193.4] },
      banner: { size: [528, 1063], feet: [327.1, 1052.5], tall: 720, pivot: [292.4, 422.5], top: [366.0, 223.1] },
      stagger: { size: [469, 724], feet: [158.5, 720.2], tall: 720, pivot: [90.5, 126.9] },
      fallen: { size: [845, 280], feet: [666.5, 186.9], tall: 720 },
      wolfHowl: { file: 'wolf-howl', size: [661, 558], base: [419.5, 545.0], jaw: [627.0, 55.0] },
      wolfLeap: { file: 'wolf-leap', size: [1055, 462], jaw: [951.0, 209.0] }
    },
    moves: {
      strike: {
        dur: 0.92, hits: [0.28], go: [0.10, 0.16], back: [0.56, 0.18], dim: 0,
        keys: [
          [0.00, 'stand', {}],
          [0.10, 'stand', { L: -0.04, Sq: 0.02, dx: -2, e: 'out' }],
          [0.24, 'stand', { L: 0.06, dx: 1, e: 'in' }],
          [0.27, 'swing', { L: 0.03, dx: 3 }, { sx: 1.12, sy: 0.95, L: 0.03 }, { rot: 0.13, dx: 6 }],
          [0.40, 'swing', { L: 0.01, Sq: 0.01, dx: 1.5 }],
          [0.52, 'stand', {}, { sx: 0.94, sy: 1.03 }],
          [0.74, 'stand', { L: 0.012 }],
          [0.92, 'stand', {}]
        ],
        fx: [[0.27, 0.39, 'swoosh', { from: 'stand', to: 'swing' }]],
        cues: [[0.10, 'dust', 3, 'feet'], [0.12, 'sfx', 'swing', { pitch: 1.0 }]],
        impact: { slash: 'crescent', sparks: 10, ring: 0, dust: 0, shake: 0.025, stop: 0.06, punch: null, sfx: null },
        impact2: null, motes: null, follow: 0.22
      },
      banner: {
        dur: 1.15, hits: [0.50], go: null, back: null, dim: 0, tipFrom: 'top',
        keys: [
          [0.00, 'stand', {}],
          [0.10, 'stand', { L: -0.02, Sq: 0.03 }],
          [0.12, 'banner', { L: -0.01 }, { sx: 0.95, sy: 1.07 }, { dy: -3, rot: -0.035, glow: 1 }],
          [0.40, 'banner', { L: -0.03, Bv: 0.02 }],
          [0.80, 'banner', { L: -0.01 }],
          [0.95, 'stand', {}, { sx: 1.04, sy: 0.96 }],
          [1.15, 'stand', {}]
        ],
        fx: [[0.12, 0.60, 'ring'], [0.20, 1.10, 'wolf']],
        cues: [[0.12, 'sfx', 'banner'], [0.40, 'sfx', 'wolf_howl'], [0.42, 'shake', 0.012]],
        impact: null, impact2: null,
        motes: { from: 'self', pt: 'top', lead: 0, flight: 0.32, color: '#f4d684' }, follow: 0.22
      },
      judgment: {
        dur: 1.45, hits: [0.62], go: [0.44, 0.16], back: [1.00, 0.22], dim: 0.62,
        keys: [
          [0.00, 'stand', {}],
          [0.10, 'stand', { L: -0.03, Sq: 0.035 }],
          [0.12, 'raise', { dy: -0.5 }, { sx: 0.94, sy: 1.08 }, { rot: -0.07, dy: -2 }],
          [0.40, 'raise', { dy: -1.5, L: -0.015 }],
          [0.44, 'raise', { dy: -1.5 }],
          [0.60, 'chop', { L: 0.04, dx: 2 }, { sx: 0.93, sy: 1.10, L: 0.04 }, { rot: 0.16, dx: 6 }],
          [0.70, 'chop', { L: 0.02, Sq: 0.02 }],
          [0.95, 'stand', {}, { sx: 1.05, sy: 0.96 }],
          [1.22, 'stand', { L: 0.012 }],
          [1.45, 'stand', {}]
        ],
        hops: [[0.44, 0.60, 10]], tremble: [0.25, 0.44, 0.004, 18],
        fx: [[0.12, 0.62, 'charge'], [0.60, 0.74, 'swoosh', { from: 'raise', to: 'chop', dir: 1 }]],
        cues: [[0.10, 'sfx', 'spectral', { pitch: 1.5, volume: 0.45 }], [0.44, 'dust', 5, 'feet'], [0.44, 'sfx', 'swing', { pitch: 0.8 }]],
        impact: { slash: 'tall', sparks: 16, ring: 1, dust: 10, shake: 0.06, stop: 0.14, punch: [0.06, 0.06, 0.16, 0.30], sfx: 'axe_heavy' },
        impact2: { slash: 'crescent', sparks: 8, ring: 0, dust: 4, shake: 0.015, stop: 0, punch: null, sfx: null },
        motes: { from: 'target', pt: null, lead: 0.08, flight: 0.30, color: '#9be37c' }, follow: 0.34
      },
      hit: {
        dur: 0.35, hits: [0.02], go: null, back: null, dim: 0,
        keys: [
          [0.00, 'stagger', { L: -0.06, dx: -3 }, null, { dx: -1, rot: -0.11 }],
          [0.20, 'stand', { L: -0.02 }],
          [0.35, 'stand', {}]
        ],
        fx: [], cues: [], impact: null, impact2: null, motes: null, follow: 0
      },
      fall: {
        dur: 1.1, hits: [0.55], go: null, back: null, dim: 0, fallBreath: true,
        keys: [
          [0.00, 'stagger', { L: -0.05, dx: -1 }],
          [0.28, 'stagger', { L: -0.08, Sq: 0.10, dx: -2, rot: -0.04 }],
          [0.52, 'stagger', { L: -0.08, Sq: 0.18, dx: -3, rot: -0.12, dark: 0.1, e: 'in' }],
          [0.55, 'fallen', { dark: 0.1 }],
          [1.10, 'fallen', { dark: 0.32 }]
        ],
        hops: [[0.55, 0.75, 1.2]],
        fx: [], cues: [[0.55, 'dust', 8, 'behind'], [0.55, 'shake', 0.015], [0.55, 'sfx', 'hit_blunt', { pitch: 0.6, volume: 0.5 }]],
        impact: null, impact2: null, motes: null, follow: 0
      },
      win: {
        dur: 1.2, hits: [0.18], go: null, back: null, dim: 0, breath: 2,
        keys: [
          [0.00, 'stand', {}],
          [0.12, 'stand', { Sq: 0.03 }],
          [0.18, 'banner', {}, { sy: 1.08 }],
          [0.48, 'banner', {}]
        ],
        hops: [[0.18, 0.48, 5]],
        fx: [], cues: [], impact: null, impact2: null, motes: null, follow: 0
      },
      enter: {
        dur: 0.75, hits: [0.56], go: null, back: null, dim: 0,
        keys: [
          [0.00, 'stand', { Sq: 0.03 }],
          [0.18, 'raise', {}, { sy: 1.08 }, { dy: -2 }],
          [0.50, 'raise', { Bv: 0.015 }],
          [0.56, 'stand', {}, { sx: 1.04, sy: 0.96 }],
          [0.75, 'stand', {}]
        ],
        fx: [], cues: [[0.56, 'dust', 5, 'feet'], [0.56, 'shake', 0.01]],
        impact: null, impact2: null, motes: null, follow: 0
      }
    }
  }
};
var KINDS = ['body', 'card', 'face'];

/* The stamp the publish step puts on this script, so a changed picture reaches phones with the build that
   changed it; the game's version when the page is run as it is. */
var STAMP = (((document.currentScript || {}).src || '').split('?v=')[1]) || WOA.VERSION || '';
var got = {}, on = {}, kept = {}, poseGot = {};

function addr(id, kind) { return (WOA.IMG_BASE || '') + 'img/heroes/' + id + '-' + kind + '.webp?v=' + STAMP; }

function fail(id, kind) {
  got[id + ':' + kind] = false; on[id] = false;
  try { console.warn('[WOA.Pictures] could not load ' + id + '-' + kind + '; ' + id + ' keeps the drawn art'); } catch (e) {}
}

/* Switch a hero over only when all three files are in, and only once. */
function finish(id) {
  var d = LIST[id], U = WOA.Units, i;
  if (on[id] != null) return;
  for (i = 0; i < KINDS.length; i++) if (got[id + ':' + KINDS[i]] !== true) return;
  if (!(U && U.picture && U.hasPicture)) { on[id] = false; return; }
  U.picture(id, { img: kept[id + ':body'], feet: d.feet, tall: d.tall, hand: d.hand, tip: d.tip, pivot: d.pivot, moves: d.moves });
  if (!U.hasPicture(id)) { on[id] = false; return; }
  on[id] = true;
  if (WOA.UI && WOA.UI.pictureReady) { WOA.UI.pictureReady(id, 'card'); WOA.UI.pictureReady(id, 'face'); }
  try { loadPoses(id); } catch (e) {}
}

/* The pose pictures, in the background once the hero is painted. One that fails is warned about once and forgotten:
   the standing picture keeps standing in for it. */
function poseFail(id, name) {
  poseGot[id + ':' + name] = false; delete kept[id + ':pose:' + name];
  try { console.warn('[WOA.Pictures] could not load the ' + name + ' picture of ' + id + '; the standing picture stands in'); } catch (e) {}
}
function loadPoses(id) {
  var d = LIST[id], U = WOA.Units;
  if (!d.poses || !(U && U.pose)) return;
  Object.keys(d.poses).forEach(function (name) {
    var q = d.poses[name], im = new Image(), key = id + ':pose:' + name;
    im.onload = function () {
      if (!(im.naturalWidth > 0)) { poseFail(id, name); return; }
      try { if (im.decode) im.decode().catch(function () {}); } catch (e) {}
      try {
        U.pose(id, name, { img: im, feet: q.feet, tall: q.tall, tip: q.tip, pivot: q.pivot, top: q.top, base: q.base, jaw: q.jaw });
        poseGot[id + ':' + name] = true;
      } catch (e) { poseFail(id, name); }
    };
    im.onerror = function () { poseFail(id, name); };
    kept[key] = im;   /* held, so the browser keeps the file ready */
    im.src = addr(id, q.file || name);
  });
}

function load(id, kind) {
  var im = new Image(), key = id + ':' + kind;
  im.onload = function () {
    if (!(im.naturalWidth > 0)) { fail(id, kind); return; }
    got[key] = true;
    try { if (im.decode) im.decode().catch(function () {}); } catch (e) {}   /* unpack it now, so its first frame in a fight does not stall */
    finish(id);
  };
  im.onerror = function () { fail(id, kind); };
  kept[key] = im;   /* held, so the browser keeps the file ready */
  im.src = addr(id, kind);
}

WOA.Pictures = {
  ids: function () { return Object.keys(LIST); },
  has: function (id) { return on[id] === true; },
  url: function (id, kind) { return on[id] === true && (kind === 'card' || kind === 'face') ? addr(id, kind) : ''; },
  drop: function (id) { if (LIST[id]) on[id] = false; },
  poses: function (id) {
    var r = { loaded: [], failed: [], waiting: [] }, P = LIST[id] && LIST[id].poses;
    if (P) Object.keys(P).forEach(function (n) { var g = poseGot[id + ':' + n]; (g === true ? r.loaded : g === false ? r.failed : r.waiting).push(n); });
    return r;
  }
};

Object.keys(LIST).forEach(function (id) { KINDS.forEach(function (kind) { load(id, kind); }); });
})();
