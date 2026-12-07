/* =============================================================================
 * War of Ages - painted hero pictures
 * -----------------------------------------------------------------------------
 * A hero listed here is shown with painted pictures in place of the code-drawn
 * art: a card and a face (plain image files in img/heroes/) and a standing body
 * that Units.draw moves about. A hero that is not listed keeps the drawn art.
 * So does a listed hero until all three of its files have loaded, and for good
 * if one of them cannot be loaded: a hero is never half painted and half drawn.
 *
 * API (window.WOA.Pictures)
 *   url(id, kind)   kind 'card' | 'face': the file's address once the hero is painted, else ''
 *   has(id)         true once the hero is painted
 *   drop(id)        back to the drawn art for this hero (Units.draw calls it if a picture fails to draw)
 *   ids()           the heroes listed
 * ========================================================================== */
(function () {
'use strict';
var WOA = window.WOA = window.WOA || {};

/* body: the body file's width and height. feet: the middle of the soles. tall: crown to soles.
   hand: where a cast glows. All in the body file's own pixels; tools/hero-pictures.py prints the line. */
var LIST = {
  hrafn: { body: [449, 774], feet: [218.8, 769.2], tall: 720, hand: [286.5, 409.2] }
};
var KINDS = ['body', 'card', 'face'];

/* The stamp the publish step puts on this script, so a changed picture reaches phones with the build that
   changed it; the game's version when the page is run as it is. */
var STAMP = (((document.currentScript || {}).src || '').split('?v=')[1]) || WOA.VERSION || '';
var got = {}, on = {}, kept = {};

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
  U.picture(id, { img: kept[id + ':body'], feet: d.feet, tall: d.tall, hand: d.hand });
  if (!U.hasPicture(id)) { on[id] = false; return; }
  on[id] = true;
  if (WOA.UI && WOA.UI.pictureReady) { WOA.UI.pictureReady(id, 'card'); WOA.UI.pictureReady(id, 'face'); }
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
  drop: function (id) { if (LIST[id]) on[id] = false; }
};

Object.keys(LIST).forEach(function (id) { KINDS.forEach(function (kind) { load(id, kind); }); });
})();
