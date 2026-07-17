/* data.js — statische Spieldefinitionen: Attraktionen, Upgrades, Erfolge.
 * Reine Daten, keine Logik. Global als window.DATA. */
(function () {
  'use strict';

  // --- Attraktionen (Casino-Businesses) ---------------------------------
  // cost   = Grundpreis der ersten Einheit
  // mult   = Preissteigerung je gekaufter Einheit (exponentiell)
  // income = Chips/Sekunde pro Einheit (vor Milestones/Upgrades)
  var ATTRACTIONS = [
    { id: 'slot',      icon: '🎰', name: 'Spielautomat',      desc: 'Der Klassiker. Klimpert Tag und Nacht.',            cost: 10,             mult: 1.13, income: 0.6 },
    { id: 'coinflip',  icon: '🪙', name: 'Münzwurf-Stand',    desc: 'Kopf oder Zahl — das Haus gewinnt immer.',          cost: 130,            mult: 1.14, income: 6 },
    { id: 'roulette',  icon: '🎡', name: 'Roulette-Tisch',    desc: 'Rien ne va plus. Die Kugel rollt für dich.',        cost: 1500,           mult: 1.14, income: 48 },
    { id: 'blackjack', icon: '🃏', name: 'Blackjack-Salon',   desc: '21 Gründe zu bleiben.',                             cost: 21000,          mult: 1.15, income: 270 },
    { id: 'plinko',    icon: '🎯', name: 'Plinko-Wand',       desc: 'Ping, ping, ping … Kaching.',                       cost: 340000,         mult: 1.15, income: 1500 },
    { id: 'crash',     icon: '🚀', name: 'Crash-Terminal',    desc: 'To the moon — und wieder runter.',                  cost: 5200000,        mult: 1.16, income: 8200 },
    { id: 'vip',       icon: '💎', name: 'VIP-Lounge',        desc: 'Wo die Wale schwimmen.',                            cost: 78000000,       mult: 1.16, income: 47000 },
    { id: 'baccarat',  icon: '🎴', name: 'Baccarat-Suite',    desc: 'Elegant. Diskret. Extrem profitabel.',              cost: 1050000000,     mult: 1.17, income: 270000 },
    { id: 'highroller',icon: '🏛️', name: 'High-Roller-Etage', desc: 'Nur mit goldener Einladung.',                       cost: 14500000000,    mult: 1.17, income: 1700000 },
    { id: 'penthouse', icon: '🌴', name: 'Dschungel-Penthouse',desc: 'Das Herz deines Neon-Imperiums.',                  cost: 175000000000,   mult: 1.18, income: 10500000 }
  ];

  // Milestones: bei diesen Stückzahlen verdoppelt sich das Einkommen der Attraktion.
  var MILESTONES = [10, 25, 50, 100, 150, 200, 300, 400, 500, 750, 1000];

  // --- Upgrades ---------------------------------------------------------
  // kind:'attraction' -> mult auf EINE Attraktion; 'global' -> alle; 'click' -> Klickwert.
  // req(state) entscheidet, ob das Upgrade im Shop auftaucht (meist ab X Einheiten).
  function ownedAtLeast(id, n) { return function (s) { return (s.owned[id] || 0) >= n; }; }
  var UP = [];
  // Pro Attraktion drei Stufen (×2 / ×3 / ×5), sichtbar ab 10 / 50 / 150 Einheiten.
  ATTRACTIONS.forEach(function (a, idx) {
    var base = a.cost;
    UP.push({ id: a.id + '_u1', kind: 'attraction', target: a.id, mult: 2, name: a.name + ' – Turbo',   icon: a.icon, desc: a.name + ' verdient ×2.', cost: base * 25,   req: ownedAtLeast(a.id, 10) });
    UP.push({ id: a.id + '_u2', kind: 'attraction', target: a.id, mult: 3, name: a.name + ' – Deluxe',  icon: a.icon, desc: a.name + ' verdient ×3.', cost: base * 900,  req: ownedAtLeast(a.id, 50) });
    UP.push({ id: a.id + '_u3', kind: 'attraction', target: a.id, mult: 5, name: a.name + ' – Legendär', icon: a.icon, desc: a.name + ' verdient ×5.', cost: base * 30000, req: ownedAtLeast(a.id, 150) });
  });
  // Globale Einkommens-Upgrades.
  var GLOB = [
    { mult: 2, name: 'Neon-Werbetafel',   icon: '📣', cost: 1e5,  need: 25 },
    { mult: 2, name: 'Stammgäste-Klub',   icon: '🎟️', cost: 1e7,  need: 100 },
    { mult: 3, name: 'Promi-Botschafter',  icon: '🕶️', cost: 5e9,  need: 200 },
    { mult: 3, name: 'Weltweite Franchise', icon: '🌍', cost: 1e12, need: 400 },
    { mult: 5, name: 'Quanten-Glücksfeld', icon: '⚛️', cost: 5e15, need: 700 }
  ];
  GLOB.forEach(function (g, i) {
    UP.push({ id: 'glob' + i, kind: 'global', mult: g.mult, name: g.name, icon: g.icon,
      desc: 'Alle Attraktionen verdienen ×' + g.mult + '.', cost: g.cost,
      req: (function (need) { return function (s) { return totalOwned(s) >= need; }; })(g.need) });
  });
  // Klick-Upgrades.
  [ { m: 5, name: 'Vergoldeter Hebel', icon: '🖐️', cost: 5e3,  need: 5 },
    { m: 5, name: 'Doppel-Jackpot',    icon: '💥', cost: 5e6,  need: 60 },
    { m: 10, name: 'Mega-Multiball',   icon: '🔮', cost: 5e10, need: 250 }
  ].forEach(function (c, i) {
    UP.push({ id: 'click' + i, kind: 'click', mult: c.m, name: c.name, icon: c.icon,
      desc: 'Klick-Gewinn ×' + c.m + '.', cost: c.cost,
      req: (function (need) { return function (s) { return totalOwned(s) >= need; }; })(c.need) });
  });

  function totalOwned(s) { var t = 0; for (var k in s.owned) t += s.owned[k]; return t; }

  // --- Erfolge ----------------------------------------------------------
  var ACH = [
    { id: 'first',    icon: '🎉', name: 'Grand Opening',    desc: 'Kaufe deine erste Attraktion.',        test: function (s) { return totalOwned(s) >= 1; } },
    { id: 'ten',      icon: '🏢', name: 'Kleinunternehmer', desc: 'Besitze 10 Einheiten insgesamt.',      test: function (s) { return totalOwned(s) >= 10; } },
    { id: 'hundred',  icon: '🏙️', name: 'Casino-Mogul',     desc: 'Besitze 100 Einheiten insgesamt.',     test: function (s) { return totalOwned(s) >= 100; } },
    { id: 'allkinds', icon: '🗺️', name: 'Voll ausgestattet', desc: 'Besitze jede Attraktion mindestens 1×.', test: function (s) { return ATTRACTIONS.every(function (a) { return (s.owned[a.id] || 0) >= 1; }); } },
    { id: 'mil',      icon: '💰', name: 'Erste Million',    desc: 'Verdiene insgesamt 1 Mio. Chips.',      test: function (s) { return s.totalEarned >= 1e6; } },
    { id: 'bil',      icon: '🤑', name: 'Milliardär',       desc: 'Verdiene insgesamt 1 Mrd. Chips.',      test: function (s) { return s.totalEarned >= 1e9; } },
    { id: 'tril',     icon: '👑', name: 'Billionen-Boss',   desc: 'Verdiene insgesamt 1 Bio. Chips.',      test: function (s) { return s.totalEarned >= 1e12; } },
    { id: 'clicker',  icon: '🖱️', name: 'Fleißiger Daumen', desc: 'Klicke 500-mal auf den Jackpot.',       test: function (s) { return s.clicks >= 500; } },
    { id: 'rich100',  icon: '🎰', name: 'Voll aufgedreht',  desc: 'Besitze 100× Spielautomat.',            test: function (s) { return (s.owned.slot || 0) >= 100; } },
    { id: 'prestige1',icon: '💠', name: 'Frisch renoviert', desc: 'Renoviere dein Casino zum ersten Mal.', test: function (s) { return s.prestiges >= 1; } },
    { id: 'diamonds', icon: '💎', name: 'Diamantfieber',    desc: 'Besitze 100 Diamanten.',                test: function (s) { return s.diamonds >= 100; } },
    { id: 'upgrades', icon: '⚡', name: 'Aufgerüstet',      desc: 'Kaufe 10 Upgrades.',                    test: function (s) { return s.upgrades.length >= 10; } },
    { id: 'empire',   icon: '🌌', name: 'Neon-Imperium',    desc: 'Erreiche 1 Billiarde Chips Gesamtgewinn.', test: function (s) { return s.totalEarned >= 1e15; } }
  ];

  window.DATA = {
    ATTRACTIONS: ATTRACTIONS, MILESTONES: MILESTONES, UPGRADES: UP, ACHIEVEMENTS: ACH,
    totalOwned: totalOwned
  };
})();
