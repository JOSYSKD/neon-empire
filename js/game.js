/* game.js — Spielzustand & Logik von NEON EMPIRE.
 * Keine DOM-Zugriffe hier (außer Save/Load via localStorage) -> gut testbar.
 * Global als window.GAME. ui.js hängt sich per GAME.onChange() dran. */
(function () {
  'use strict';
  var D = window.DATA;
  var SAVE_KEY = 'neon_empire_save_v1';
  var OFFLINE_CAP = 8 * 3600;   // max. 8 Std. Offline-Verdienst
  var DIAMOND_BONUS = 0.02;     // +2 % Einkommen je Diamant
  var TICK_MS = 100;

  // --- Zustand ----------------------------------------------------------
  function fresh() {
    return {
      chips: 0, totalEarned: 0,
      owned: {},          // attraction-id -> Anzahl
      upgrades: [],       // gekaufte upgrade-ids
      achievements: [],   // freigeschaltete achievement-ids
      diamonds: 0,        // Prestige-Währung
      prestiges: 0, clicks: 0,
      lastSeen: Date.now(),
      muted: false, started: Date.now()
    };
  }
  var state = fresh();
  var listeners = [];
  var offlineReport = null;   // {seconds, earned} -> von der UI einmalig angezeigt

  function onChange(cb) { listeners.push(cb); }
  function emit() { for (var i = 0; i < listeners.length; i++) { try { listeners[i](); } catch (e) {} } }

  // --- Kern-Formeln -----------------------------------------------------
  function attr(id) { for (var i = 0; i < D.ATTRACTIONS.length; i++) if (D.ATTRACTIONS[i].id === id) return D.ATTRACTIONS[i]; return null; }
  function owned(id) { return state.owned[id] || 0; }

  // Preis der nächsten Einheit (Standard-Idle-Geometrie).
  function costOf(id) {
    var a = attr(id);
    return Math.ceil(a.cost * Math.pow(a.mult, owned(id)));
  }
  // Preis für n Einheiten am Stück (geometrische Summe).
  function bulkCost(id, n) {
    var a = attr(id), o = owned(id), m = a.mult;
    // a.cost * m^o * (m^n - 1)/(m - 1)
    return Math.ceil(a.cost * Math.pow(m, o) * (Math.pow(m, n) - 1) / (m - 1));
  }
  // Wie viele Einheiten von id man sich mit dem aktuellen Guthaben leisten kann.
  function maxAffordable(id) {
    var a = attr(id), o = owned(id), m = a.mult, c = state.chips;
    var afford = c / (a.cost * Math.pow(m, o));
    var n = Math.floor(Math.log(afford * (m - 1) + 1) / Math.log(m));
    return Math.max(0, n);
  }

  // Milestone-Multiplikator einer Attraktion (jede erreichte Marke = ×2).
  function milestoneMult(id) {
    var o = owned(id), mult = 1;
    for (var i = 0; i < D.MILESTONES.length; i++) if (o >= D.MILESTONES[i]) mult *= 2;
    return mult;
  }
  function nextMilestone(id) {
    var o = owned(id);
    for (var i = 0; i < D.MILESTONES.length; i++) if (o < D.MILESTONES[i]) return D.MILESTONES[i];
    return null;
  }
  function hasUp(uid) { return state.upgrades.indexOf(uid) >= 0; }
  function upgradeMultFor(id) {
    var m = 1;
    D.UPGRADES.forEach(function (u) { if (u.kind === 'attraction' && u.target === id && hasUp(u.id)) m *= u.mult; });
    return m;
  }
  function globalMult() {
    var m = 1;
    D.UPGRADES.forEach(function (u) { if (u.kind === 'global' && hasUp(u.id)) m *= u.mult; });
    m *= (1 + DIAMOND_BONUS * state.diamonds);   // Prestige-Bonus
    return m;
  }
  function clickMult() {
    var m = 1;
    D.UPGRADES.forEach(function (u) { if (u.kind === 'click' && hasUp(u.id)) m *= u.mult; });
    return m;
  }

  // Einkommen/Sek einer Attraktion und gesamt.
  function incomeOf(id) {
    var o = owned(id); if (!o) return 0;
    return attr(id).income * o * milestoneMult(id) * upgradeMultFor(id) * globalMult();
  }
  function incomePerSec() {
    var t = 0; for (var i = 0; i < D.ATTRACTIONS.length; i++) t += incomeOf(D.ATTRACTIONS[i].id); return t;
  }
  // Klick-Wert: 1 Sek. passives Einkommen (min. 1) × Klick-Multiplikator.
  function clickValue() {
    var ips = incomePerSec();
    var base = Math.max(1, ips);
    return base * clickMult() * (1 + 0.1 * state.diamonds);
  }

  // --- Aktionen ---------------------------------------------------------
  function buy(id, n) {
    n = n || 1;
    if (n === 'max') n = maxAffordable(id);
    if (n <= 0) return false;
    var cost = bulkCost(id, n);
    if (state.chips < cost) return false;
    state.chips -= cost;
    state.owned[id] = owned(id) + n;
    checkAchievements(); emit();
    return true;
  }
  function buyUpgrade(uid) {
    var u = null; for (var i = 0; i < D.UPGRADES.length; i++) if (D.UPGRADES[i].id === uid) u = D.UPGRADES[i];
    if (!u || hasUp(uid) || state.chips < u.cost) return false;
    state.chips -= u.cost;
    state.upgrades.push(uid);
    checkAchievements(); emit();
    return true;
  }
  function click() {
    var v = clickValue();
    state.chips += v; state.totalEarned += v; state.clicks++;
    checkAchievements(); emit();
    return v;
  }
  // Prestige: reicht totalEarned an eine Wurzel-Kurve; gibt NEUE Diamanten.
  function diamondsForEarned(earned) { return Math.floor(Math.pow(Math.max(0, earned) / 1e6, 0.5)); }
  function prestigeGain() { return Math.max(0, diamondsForEarned(state.totalEarned) - state.diamonds); }
  function prestige() {
    var gain = prestigeGain();
    if (gain <= 0) return false;
    var keepDiamonds = state.diamonds + gain;
    var keepAch = state.achievements.slice();
    var keepPrest = state.prestiges + 1;
    var keepClicks = state.clicks, keepMuted = state.muted, keepStarted = state.started;
    state = fresh();
    state.diamonds = keepDiamonds; state.achievements = keepAch;
    state.prestiges = keepPrest; state.clicks = keepClicks;
    state.muted = keepMuted; state.started = keepStarted;
    checkAchievements(); save(); emit();
    return true;
  }

  // --- Erfolge ----------------------------------------------------------
  var newlyUnlocked = [];
  function checkAchievements() {
    D.ACHIEVEMENTS.forEach(function (a) {
      if (state.achievements.indexOf(a.id) < 0 && a.test(state)) {
        state.achievements.push(a.id);
        newlyUnlocked.push(a);
      }
    });
  }
  function takeUnlocked() { var n = newlyUnlocked; newlyUnlocked = []; return n; }

  // --- Tick / Offline ---------------------------------------------------
  function grant(sec) {
    var earned = incomePerSec() * sec;
    if (earned <= 0) return 0;
    state.chips += earned; state.totalEarned += earned;
    return earned;
  }
  function tick(dtSec) {
    grant(dtSec);
    checkAchievements();
    emit();
  }
  function applyOffline() {
    var now = Date.now();
    var dt = Math.min(OFFLINE_CAP, Math.max(0, (now - state.lastSeen) / 1000));
    state.lastSeen = now;
    if (dt > 3) {  // erst ab ein paar Sekunden zeigen
      var earned = grant(dt);
      if (earned > 0) { offlineReport = { seconds: dt, earned: earned }; }
    }
  }
  function takeOfflineReport() { var r = offlineReport; offlineReport = null; return r; }

  // --- Speichern --------------------------------------------------------
  function save() {
    state.lastSeen = Date.now();
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); return true; } catch (e) { return false; }
  }
  function load() {
    try {
      var raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      var s = JSON.parse(raw);
      if (!s || typeof s !== 'object') return false;
      var f = fresh();
      // defensiv mergen, damit alte Saves nach Updates nicht crashen
      state = {
        chips: +s.chips || 0, totalEarned: +s.totalEarned || 0,
        owned: s.owned && typeof s.owned === 'object' ? s.owned : {},
        upgrades: Array.isArray(s.upgrades) ? s.upgrades : [],
        achievements: Array.isArray(s.achievements) ? s.achievements : [],
        diamonds: +s.diamonds || 0, prestiges: +s.prestiges || 0, clicks: +s.clicks || 0,
        lastSeen: +s.lastSeen || Date.now(), muted: !!s.muted, started: +s.started || Date.now()
      };
      return true;
    } catch (e) { return false; }
  }
  function reset() { localStorage.removeItem(SAVE_KEY); state = fresh(); emit(); }

  // --- Boot -------------------------------------------------------------
  var loopHandle = null;
  function start() {
    load();
    applyOffline();
    checkAchievements();
    var last = Date.now();
    loopHandle = setInterval(function () {
      var now = Date.now(); var dt = (now - last) / 1000; last = now;
      tick(dt);
    }, TICK_MS);
    // regelmäßig speichern + beim Verlassen
    setInterval(save, 5000);
    window.addEventListener('visibilitychange', function () { if (document.hidden) save(); });
    window.addEventListener('beforeunload', save);
    emit();
  }

  window.GAME = {
    // Zustand (lesend)
    get state() { return state; },
    D: D,
    // Berechnungen
    costOf: costOf, bulkCost: bulkCost, maxAffordable: maxAffordable, owned: owned,
    milestoneMult: milestoneMult, nextMilestone: nextMilestone,
    incomeOf: incomeOf, incomePerSec: incomePerSec, clickValue: clickValue,
    upgradeMultFor: upgradeMultFor, globalMult: globalMult,
    hasUp: hasUp, prestigeGain: prestigeGain,
    // Aktionen
    buy: buy, buyUpgrade: buyUpgrade, click: click, prestige: prestige,
    tick: tick, grant: grant, save: save, load: load, reset: reset, start: start,
    // UI-Hooks
    onChange: onChange, takeUnlocked: takeUnlocked, takeOfflineReport: takeOfflineReport,
    toggleMute: function () { state.muted = !state.muted; save(); emit(); return state.muted; }
  };
})();
