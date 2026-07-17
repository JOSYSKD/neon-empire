/* boot.js — verdrahtet Engine + UI und startet das Spiel. */
(function () {
  'use strict';
  function start() {
    var root = document.getElementById('app');
    window.UI.build(root);
    window.GAME.onChange(window.UI.pump);   // jeder Zustandswechsel -> Toasts + Werte-Update
    window.GAME.start();                     // lädt Save, verrechnet Offline-Zeit, startet Tick-Loop
    // Klick auf den Jackpot spielt zusätzlich einen kurzen Sound
    var jp = document.getElementById('jackpot');
    if (jp) jp.addEventListener('click', function () { if (window.SFX) window.SFX('click'); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
