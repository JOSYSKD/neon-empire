# 🌴 NEON EMPIRE — Idle Casino Tycoon

Baue mit deinen Gewinnen ein leuchtendes Casino-Imperium. Ein Idle-/Tycoon-Spiel
im Neon-Jungle-Look — als eigenständige Test-Version gedacht, passend zur
Hauptseite (gleiche Farben & Zahlenformat), damit es sich später leicht
integrieren lässt.

## Spielprinzip
- **🎰 Attraktionen kaufen** (Spielautomat → Dschungel-Penthouse) — jede erzeugt
  passiv Chips pro Sekunde.
- **Milestones**: bei 10/25/50/100 … Einheiten verdoppelt sich das Einkommen.
- **⚡ Upgrades**: Turbo/Deluxe/Legendär pro Attraktion, globale Multiplikatoren
  und stärkere Klicks.
- **SPIN-Button**: aktiv klicken für Sofort-Chips.
- **💎 Renovieren (Prestige)**: alles zurücksetzen gegen Diamanten — je +2 %
  Dauer-Einkommen.
- **🌙 Offline-Verdienst**: bis zu 8 Std. Einkommen, wenn du wiederkommst.
- **🏆 Erfolge** und automatische Speicherung im Browser (localStorage).

## Technik
Reines Vanilla JS, keine Abhängigkeiten, `file://`-tauglich.
`js/format.js` (Zahlen) · `data.js` (Balancing) · `game.js` (Engine) ·
`ui.js` (Darstellung) · `sfx.js` (Sound) · `boot.js` (Start).
