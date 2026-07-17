/* ui.js — DOM-Aufbau & Rendering für NEON EMPIRE.
 * Baut die Struktur EINMAL auf (buildOnce) und aktualisiert dann nur Werte
 * (refresh), damit nichts flackert und Klicks nicht verloren gehen. */
(function () {
  'use strict';
  var G = window.GAME, D = window.DATA, F = window.Fmt;

  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v == null || v === false) return;
      if (k === 'class') e.className = v;
      else if (k === 'html') e.innerHTML = v;
      else if (k === 'text') e.textContent = v;
      else if (k.slice(0, 2) === 'on' && typeof v === 'function') e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : v);
    });
    if (kids != null) (Array.isArray(kids) ? kids : [kids]).forEach(function (c) {
      if (c == null) return;
      e.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode('' + c) : c);
    });
    return e;
  }

  var buyQty = 1;               // 1 | 10 | 100 | 'max'
  var refs = {};                // gespeicherte DOM-Referenzen für schnelles Update
  var cards = {};               // attraction-id -> {refs}
  var built = false;

  // --- Aufbau -----------------------------------------------------------
  function buildOnce(root) {
    if (built) return; built = true;

    // Topbar
    refs.chips = el('span', { class: 'stat-v big' }, ['0']);
    refs.ips   = el('span', { class: 'stat-v' }, ['0']);
    refs.dia   = el('span', { class: 'stat-v gold' }, ['0']);
    var topbar = el('header', { class: 'topbar' }, [
      el('div', { class: 'brand' }, [
        el('span', { class: 'brand-leaf' }, ['🌴']),
        el('span', {}, ['NEON ', el('span', { class: 'brand-accent' }, ['EMPIRE'])])
      ]),
      el('div', { class: 'stats' }, [
        el('div', { class: 'stat' }, [el('span', { class: 'stat-l' }, ['🪙 Chips']), refs.chips]),
        el('div', { class: 'stat' }, [el('span', { class: 'stat-l' }, ['⚡ pro Sek.']), refs.ips]),
        el('div', { class: 'stat' }, [el('span', { class: 'stat-l' }, ['💎 Diamanten']), refs.dia])
      ]),
      el('button', { class: 'icon-btn', id: 'mute', title: 'Ton an/aus',
        onclick: function () { var m = G.toggleMute(); this.textContent = m ? '🔇' : '🔊'; } }, [G.state.muted ? '🔇' : '🔊'])
    ]);

    // Klick-Button
    refs.clickVal = el('div', { class: 'jackpot-sub' }, ['+0']);
    var jackpot = el('button', { class: 'jackpot', id: 'jackpot' }, [
      el('div', { class: 'jackpot-ring' }),
      el('div', { class: 'jackpot-face' }, [
        el('div', { class: 'jackpot-ic' }, ['🎰']),
        el('div', { class: 'jackpot-t' }, ['SPIN!']),
        refs.clickVal
      ])
    ]);
    var doClick = function (ev) {
      var v = G.click();
      floatPlus(ev, v);
      jackpot.classList.remove('pulse'); void jackpot.offsetWidth; jackpot.classList.add('pulse');
    };
    jackpot.addEventListener('click', doClick);

    // Tabs
    var tabDefs = [
      { id: 'attr', label: '🏢 Attraktionen' },
      { id: 'up',   label: '⚡ Upgrades' },
      { id: 'prest',label: '💎 Renovieren' },
      { id: 'ach',  label: '🏆 Erfolge' }
    ];
    refs.tabBtns = {}; refs.panels = {};
    var tabBar = el('nav', { class: 'tabs' }, tabDefs.map(function (t) {
      var b = el('button', { class: 'tab', onclick: function () { showTab(t.id); } }, [t.label]);
      refs.tabBtns[t.id] = b; return b;
    }));

    // Kauf-Mengen-Umschalter (nur Attraktionen)
    refs.qtyBtns = {};
    var qtyBar = el('div', { class: 'qtybar' }, [
      el('span', { class: 'qtybar-l' }, ['Kaufen:']),
    ].concat([1, 10, 100, 'max'].map(function (q) {
      var b = el('button', { class: 'qty', onclick: function () { buyQty = q; refreshQtyBar(); refresh(); } }, ['×' + q]);
      refs.qtyBtns[q] = b; return b;
    })));

    // Panels
    refs.panels.attr = el('div', { class: 'panel' }, [qtyBar, buildAttractions()]);
    refs.panels.up   = el('div', { class: 'panel hidden' }, [refs.upList = el('div', { class: 'up-list' })]);
    refs.panels.prest= el('div', { class: 'panel hidden' }, [buildPrestige()]);
    refs.panels.ach  = el('div', { class: 'panel hidden' }, [refs.achGrid = el('div', { class: 'ach-grid' })]);

    root.appendChild(topbar);
    root.appendChild(el('main', { class: 'wrap' }, [
      el('div', { class: 'hero' }, [jackpot]),
      tabBar,
      refs.panels.attr, refs.panels.up, refs.panels.prest, refs.panels.ach
    ]));
    // Footer: manuelles Speichern + Zurücksetzen (praktisch fürs Testen)
    var footer = el('footer', { class: 'foot' }, [
      el('button', { class: 'foot-link', onclick: function () { G.save(); toast('💾', 'Gespeichert', 'Dein Fortschritt ist gesichert'); } }, ['💾 Speichern']),
      el('span', { class: 'foot-sep' }, ['·']),
      el('button', { class: 'foot-link danger', onclick: function () {
        if (confirm('Wirklich ALLES zurücksetzen?\n\nChips, Attraktionen, Upgrades, Diamanten und Erfolge gehen verloren.')) {
          G.reset(); showTab('attr'); toast('🗑️', 'Zurückgesetzt', 'Frischer Start — viel Erfolg!');
        }
      } }, ['🗑️ Zurücksetzen']),
      el('span', { class: 'foot-sep' }, ['·']),
      el('span', { class: 'foot-v' }, ['NEON EMPIRE · v1.0'])
    ]);

    refs.toastLayer = el('div', { class: 'toast-layer' });
    root.querySelector('.wrap').appendChild(footer);
    root.appendChild(refs.toastLayer);

    showTab('attr');
    refreshQtyBar();
    buildAchievements();
  }

  function showTab(id) {
    Object.keys(refs.panels).forEach(function (k) { refs.panels[k].classList.toggle('hidden', k !== id); });
    Object.keys(refs.tabBtns).forEach(function (k) { refs.tabBtns[k].classList.toggle('active', k === id); });
    refresh();
  }
  function refreshQtyBar() {
    Object.keys(refs.qtyBtns).forEach(function (q) { refs.qtyBtns[q].classList.toggle('active', '' + buyQty === '' + refs.qtyBtns[q].textContent.slice(1)); });
  }

  // --- Attraktionskarten ------------------------------------------------
  function buildAttractions() {
    var wrap = el('div', { class: 'attr-list' });
    D.ATTRACTIONS.forEach(function (a) {
      var c = {};
      c.count  = el('span', { class: 'a-count' }, ['0']);
      c.income = el('span', { class: 'a-income' }, ['0']);
      c.bar    = el('div', { class: 'a-bar-fill' });
      c.milestone = el('span', { class: 'a-milestone' }, ['']);
      c.cost   = el('span', { class: 'a-cost' }, ['0']);
      c.qtyLabel = el('span', { class: 'a-buyqty' }, ['×1']);
      c.buy = el('button', { class: 'a-buy', onclick: function () { if (G.buy(a.id, buyQty)) { if (window.SFX) window.SFX('buy'); } } }, [
        el('span', { class: 'a-buy-t' }, ['Kaufen ']), c.qtyLabel,
        el('span', { class: 'a-buy-c' }, ['🪙 ', c.cost])
      ]);
      c.root = el('div', { class: 'a-card locked', id: 'a-' + a.id }, [
        el('div', { class: 'a-ic' }, [a.icon]),
        el('div', { class: 'a-main' }, [
          el('div', { class: 'a-head' }, [
            el('span', { class: 'a-name' }, [a.name]),
            c.count
          ]),
          el('div', { class: 'a-desc' }, [a.desc]),
          el('div', { class: 'a-bar' }, [c.bar]),
          el('div', { class: 'a-foot' }, [
            el('span', {}, ['⚡ ', c.income, '/s']), c.milestone
          ])
        ]),
        c.buy
      ]);
      cards[a.id] = c;
      wrap.appendChild(c.root);
    });
    return wrap;
  }

  // --- Prestige-Panel ---------------------------------------------------
  function buildPrestige() {
    refs.prestGain = el('span', { class: 'stat-v gold big' }, ['0']);
    refs.prestNote = el('p', { class: 'prest-note' }, ['']);
    refs.prestBtn = el('button', { class: 'btn btn-gold big-btn', onclick: function () {
      if (!G.prestigeGain()) return;
      if (confirm('Casino renovieren?\n\nDu verlierst Chips, Attraktionen und Upgrades, erhältst aber ' +
        F.short(G.prestigeGain()) + ' Diamanten (je +2 % Einkommen, dauerhaft).')) {
        G.prestige(); if (window.SFX) window.SFX('prestige'); showTab('attr');
        toast('💠', 'Casino renoviert!', '+' + F.short(G.state.diamonds) + ' 💎 gesamt');
      }
    } }, ['✨ Jetzt renovieren']);
    return el('div', { class: 'prest' }, [
      el('div', { class: 'prest-ic' }, ['💠']),
      el('h2', { class: 'neon' }, ['Casino renovieren']),
      el('p', {}, ['Reiße alles ab und baue prächtiger wieder auf. Deine ',
        el('b', { class: 'gold' }, ['Diamanten']), ' bleiben und geben ',
        el('b', {}, ['dauerhaft +2 % Einkommen']), ' pro Stück — dazu stärkere Klicks.']),
      el('div', { class: 'prest-gain' }, ['Diese Renovierung bringt ', refs.prestGain, ' 💎']),
      refs.prestNote,
      refs.prestBtn
    ]);
  }

  // --- Erfolge ----------------------------------------------------------
  function buildAchievements() {
    D.ACHIEVEMENTS.forEach(function (a) {
      var t = el('div', { class: 'ach', id: 'ach-' + a.id, title: a.desc }, [
        el('div', { class: 'ach-ic' }, [a.icon]),
        el('div', { class: 'ach-n' }, [a.name]),
        el('div', { class: 'ach-d' }, [a.desc])
      ]);
      refs.achGrid.appendChild(t);
    });
  }

  // --- Refresh (nur Werte) ---------------------------------------------
  function refresh() {
    var s = G.state;
    refs.chips.textContent = F.short(s.chips);
    refs.ips.textContent = F.rate(G.incomePerSec());
    refs.dia.textContent = F.short(s.diamonds) + (s.prestiges ? ' (' + s.prestiges + '×)' : '');
    refs.clickVal.textContent = '+' + F.short(G.clickValue());

    // Attraktionen
    D.ATTRACTIONS.forEach(function (a) {
      var c = cards[a.id], o = G.owned(a.id);
      var cost = buyQty === 'max' ? G.bulkCost(a.id, Math.max(1, G.maxAffordable(a.id))) : G.bulkCost(a.id, buyQty);
      var n = buyQty === 'max' ? G.maxAffordable(a.id) : buyQty;
      var affordable = s.chips >= G.bulkCost(a.id, buyQty === 'max' ? Math.max(1, n) : n) && (buyQty !== 'max' || n > 0);
      c.count.textContent = o;
      c.income.textContent = F.short(G.incomeOf(a.id));
      c.cost.textContent = F.short(cost);
      c.qtyLabel.textContent = '×' + (buyQty === 'max' ? Math.max(0, n) : buyQty);
      c.buy.disabled = !affordable;
      c.buy.classList.toggle('affordable', affordable);
      c.root.classList.toggle('locked', o === 0 && s.chips < G.costOf(a.id) && !unlockedBefore(a.id));
      // Milestone-Fortschritt
      var nm = G.nextMilestone(a.id);
      if (nm) {
        var prev = 0; for (var i = 0; i < D.MILESTONES.length; i++) { if (D.MILESTONES[i] === nm) break; prev = D.MILESTONES[i]; }
        var pct = Math.round((o - prev) / (nm - prev) * 100);
        c.bar.style.width = Math.max(0, Math.min(100, pct)) + '%';
        c.milestone.textContent = '🎯 ' + o + '/' + nm + ' → ×2';
      } else { c.bar.style.width = '100%'; c.milestone.textContent = '🎯 MAX'; }
    });

    // Upgrades (kleine Liste -> neu bauen)
    renderUpgrades();

    // Prestige
    var gain = G.prestigeGain();
    refs.prestGain.textContent = F.short(gain);
    refs.prestBtn.disabled = gain <= 0;
    refs.prestNote.textContent = gain <= 0
      ? 'Noch nicht genug verdient — spiele weiter, bis sich eine Renovierung lohnt.'
      : ('Neuer Dauer-Bonus danach: +' + (2 * (s.diamonds + gain)) + ' % Einkommen.');

    // Erfolge
    D.ACHIEVEMENTS.forEach(function (a) {
      var node = document.getElementById('ach-' + a.id);
      if (node) node.classList.toggle('done', s.achievements.indexOf(a.id) >= 0);
    });
  }

  var _seen = {};
  function unlockedBefore(id) { if (G.owned(id) > 0) _seen[id] = true; return !!_seen[id]; }

  function renderUpgrades() {
    var s = G.state, list = refs.upList;
    var avail = D.UPGRADES.filter(function (u) { return !G.hasUp(u.id) && (!u.req || u.req(s)); });
    // stabil sortieren: leistbare zuerst, dann nach Kosten
    avail.sort(function (a, b) {
      var aa = s.chips >= a.cost ? 0 : 1, bb = s.chips >= b.cost ? 0 : 1;
      return aa - bb || a.cost - b.cost;
    });
    list.innerHTML = '';
    if (!avail.length) {
      list.appendChild(el('div', { class: 'up-empty' }, ['Keine Upgrades verfügbar — kaufe mehr Attraktionen, um neue freizuschalten. ⚡']));
      return;
    }
    avail.slice(0, 40).forEach(function (u) {
      var can = s.chips >= u.cost;
      list.appendChild(el('button', { class: 'up-card' + (can ? ' can' : ''), disabled: !can,
        onclick: function () { if (G.buyUpgrade(u.id) && window.SFX) window.SFX('up'); } }, [
        el('span', { class: 'up-ic' }, [u.icon]),
        el('span', { class: 'up-main' }, [
          el('span', { class: 'up-n' }, [u.name]),
          el('span', { class: 'up-d' }, [u.desc])
        ]),
        el('span', { class: 'up-c' }, ['🪙 ' + F.short(u.cost)])
      ]));
    });
  }

  // --- Effekte ----------------------------------------------------------
  function floatPlus(ev, v) {
    var layer = refs.toastLayer;
    var f = el('div', { class: 'float-plus' }, ['+' + F.short(v)]);
    var x = (ev && ev.clientX) || window.innerWidth / 2;
    var y = (ev && ev.clientY) || window.innerHeight / 2;
    f.style.left = x + 'px'; f.style.top = y + 'px';
    layer.appendChild(f);
    setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 900);
  }
  function toast(ic, title, sub) {
    var t = el('div', { class: 'toast' }, [
      el('div', { class: 'toast-ic' }, [ic]),
      el('div', {}, [el('div', { class: 'toast-t' }, [title]), sub ? el('div', { class: 'toast-s' }, [sub]) : null])
    ]);
    refs.toastLayer.appendChild(t);
    setTimeout(function () { t.classList.add('show'); }, 20);
    setTimeout(function () { t.classList.remove('show'); setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 400); }, 3400);
  }

  function pump() {
    // Erfolgs-Toasts
    var un = G.takeUnlocked();
    un.forEach(function (a) { toast(a.icon, 'Erfolg: ' + a.name, a.desc); if (window.SFX) window.SFX('ach'); });
    // Offline-Report
    var off = G.takeOfflineReport && G.takeOfflineReport();
    if (off) toast('🌙', 'Willkommen zurück!', 'In ' + F.dur(off.seconds) + ' hast du +' + F.short(off.earned) + ' 🪙 verdient');
    refresh();
  }

  window.UI = { build: function (root) { buildOnce(root); }, refresh: refresh, pump: pump, el: el };
})();
