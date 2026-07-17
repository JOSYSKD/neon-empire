/* format.js — Zahlen-Formatierung im Stil der Hauptseite (K, M, B, T, Qa, Qi …).
 * Global als window.Fmt verfügbar, damit game.js und die UI es teilen. */
(function () {
  'use strict';
  // Kurz-Suffixe für große Zahlen (3er-Schritte). Reicht bis 10^45 — mehr als
  // ein Idle-Spiel je erreicht.
  var SUF = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc',
             'UDc', 'DDc', 'TDc', 'QaDc'];

  // 12.345 -> "12,3K"; 0..999 ganzzahlig ohne Suffix.
  function short(n) {
    n = Number(n) || 0;
    var sign = n < 0 ? '-' : '';
    n = Math.abs(n);
    if (n < 1000) return sign + (n < 10 && n % 1 !== 0 ? n.toFixed(1) : Math.floor(n));
    var i = Math.floor(Math.log10(n) / 3);
    if (i >= SUF.length) i = SUF.length - 1;
    var v = n / Math.pow(1000, i);
    var s = v >= 100 ? v.toFixed(0) : v.toFixed(v >= 10 ? 1 : 2);
    s = s.replace(/\.?0+$/, '');       // überflüssige Nullen weg: 1,50K -> 1,5K, 1,00B -> 1B
    s = s.replace('.', ',');
    return sign + s + SUF[i];
  }

  // Für Chips/Sek etwas mehr Präzision im kleinen Bereich.
  function rate(n) {
    n = Number(n) || 0;
    if (n > 0 && n < 10) return n.toFixed(1).replace('.', ',');
    return short(n);
  }

  // Sekunden -> "3h 12m", "5m 3s", "12s".
  function dur(sec) {
    sec = Math.max(0, Math.floor(sec));
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    if (h > 0) return h + 'h ' + m + 'm';
    if (m > 0) return m + 'm ' + s + 's';
    return s + 's';
  }

  window.Fmt = { short: short, rate: rate, dur: dur };
})();
