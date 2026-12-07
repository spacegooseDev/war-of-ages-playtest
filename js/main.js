/* War of Ages web tester: starting up. */
(function () {
  'use strict';
  var W = window.WOA, S = W.State, UI = W.UI;
  function boot() {
    S.load();
    try { if (W.Tex) W.Tex.apply(document.documentElement); } catch (e) { console.warn(e); }
    UI.applySound();
    var unlocked = false;
    /* every touch or key wakes the sound again, because a phone may not let the first one start it; the settings and the camp music are set once */
    function unlock() { try { if (W.Sfx) { W.Sfx.unlock(); if (!unlocked) { unlocked = true; UI.applySound(); W.Sfx.music('camp'); } } } catch (e) {} }
    ['pointerdown', 'touchend', 'keydown', 'click'].forEach(function (n) { window.addEventListener(n, unlock, { passive: true }); });
    document.addEventListener('contextmenu', function (e) { if (e.target && e.target.tagName !== 'TEXTAREA' && e.target.tagName !== 'INPUT') e.preventDefault(); });
    UI.startBackground();
    UI.go('camp');
    var b = document.getElementById('boot'); if (b) { b.classList.add('gone'); setTimeout(function () { if (b.parentNode) b.parentNode.removeChild(b); }, 500); }
    if (S.d.isNew) UI.welcome();
    else if (S.d.note === 'summoning') {
      delete S.d.note; S.save();
      var m = UI.modal({ title: 'Heroes are summoned now', body: UI.h('p.small', { style: 'text-align:center', text: 'Your game was kept. War Horns became base material, and Jarl Hrafn and Ulf joined you as part of the new starter team. Load materials on the Summon screen to bring back more heroes.' }),
        actions: [UI.btn('Later', 'dark', function () { m.close(); }), UI.btn('Summon', 'gold', function () { m.close(); UI.go('summon'); })] });
    }
  }
  window.addEventListener('error', function (e) { try { console.error('WOA error', e.message); } catch (x) {} });
  function start() { if (document.fonts && document.fonts.ready) { var done = false, go = function () { if (!done) { done = true; boot(); } }; document.fonts.ready.then(go, go); setTimeout(go, 1200); } else boot(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
