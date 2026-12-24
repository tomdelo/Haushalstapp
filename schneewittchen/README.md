# Schneewittchens Zwergendorf

Aufbauspiel im Browser. `index.html` öffnen genügt, es gibt keinen Build-Schritt.

| Datei | Inhalt |
| --- | --- |
| `js/data.js` | Alle Spielwerte: Gebäude, Zwerge, Arbeiten, Ausrüstung, Gegner, Nächte, Aufgaben |
| `js/models.js` | 3D-Modelle, Bewegungen, Vorschaubilder |
| `js/state.js` | Spielstand, Wirtschaft, Töne |
| `js/village.js` | Dorfansicht, Bauen, Zwerge bei der Arbeit, Garderobe |
| `js/battle.js` | Kämpfe, Gegner, Zauber |
| `js/ui.js`, `style.css` | Menüs und Anzeigen |
| `js/main.js` | Start, Spielschleife, Eingabe |
| `vendor/three.min.js` | three.js 0.160.0 (MIT) |

Der Spielstand liegt im `localStorage` des Browsers.
