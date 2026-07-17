/* sfx.js — winzige WebAudio-Sounds, komplett synthetisch (keine Dateien).
 * window.SFX(name) spielt einen Ton; respektiert den Mute-Schalter. */
(function () {
  'use strict';
  var ctx = null;
  function ac() {
    if (ctx) return ctx;
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ctx = null; }
    return ctx;
  }
  var TONES = {
    buy:      { f: 660,  t: 'square',   d: 0.08, g: 0.05 },
    up:       { f: 880,  t: 'triangle', d: 0.12, g: 0.06 },
    ach:      { f: 990,  t: 'sawtooth', d: 0.22, g: 0.05 },
    prestige: { f: 520,  t: 'sine',     d: 0.5,  g: 0.07 },
    click:    { f: 420,  t: 'square',   d: 0.04, g: 0.03 }
  };
  window.SFX = function (name) {
    if (window.GAME && window.GAME.state && window.GAME.state.muted) return;
    var c = ac(); if (!c) return;
    var spec = TONES[name] || TONES.click;
    try {
      if (c.state === 'suspended') c.resume();
      var o = c.createOscillator(), g = c.createGain();
      o.type = spec.t; o.frequency.setValueAtTime(spec.f, c.currentTime);
      // leichter Aufwärts-Sweep für "wertiges" Feedback
      o.frequency.exponentialRampToValueAtTime(spec.f * 1.5, c.currentTime + spec.d);
      g.gain.setValueAtTime(spec.g, c.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + spec.d);
      o.connect(g); g.connect(c.destination);
      o.start(); o.stop(c.currentTime + spec.d);
    } catch (e) {}
  };
})();
