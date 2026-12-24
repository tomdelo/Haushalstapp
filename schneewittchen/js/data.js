'use strict';
/* Alle Spielwerte an einem Ort. Zum Balancieren reicht diese Datei. */
const RES = {
  wood: { n: 'Holz', c: '#c98544' }, stone: { n: 'Stein', c: '#a9b4c2' }, apple: { n: 'Äpfel', c: '#e23b3b' },
  gold: { n: 'Gold', c: '#ffc928' }, gem: { n: 'Edelsteine', c: '#35d6c0' }
};
const RKEYS = Object.keys(RES);
const GRID = 26, MAXLV = 5;

/* size: Felder, cost: Stufe 1, t: Bauzeit Stufe 1 in Sekunden, max: erlaubte Anzahl je Zwergenhaus-Stufe */
const BUILD = {
  haus:    { n: 'Zwergenhaus', size: 4, cost: { wood: 190, stone: 150 }, t: 10, max: [1,1,1,1,1], d: 'Das Herz des Dorfes. Jede Stufe erlaubt bessere Gebäude und lockt neue Zwerge an.' },
  lager:   { n: 'Lagerhaus', size: 3, cost: { wood: 110, stone: 60 }, t: 6, max: [1,1,2,2,2], d: 'Erhöht, wie viel von jedem Rohstoff du aufbewahren kannst.' },
  saege:   { n: 'Holzfällerhütte', size: 3, cost: { wood: 80, stone: 40 }, t: 5, max: [1,1,1,1,1], job: 'wood', d: 'Zwerge bringen von jedem Gang mehr Holz mit.' },
  bruch:   { n: 'Steinbruch', size: 3, cost: { wood: 110 }, t: 5, max: [1,1,1,1,1], job: 'stone', d: 'Zwerge bringen von jedem Gang mehr Stein mit.' },
  garten:  { n: 'Apfelgarten', size: 3, cost: { wood: 90, stone: 50 }, t: 6, max: [1,1,1,1,1], job: 'apple', d: 'Zwerge ernten mehr Äpfel. Äpfel brauchst du für Ausrüstung und Zauber.' },
  mine:    { n: 'Goldmine', size: 3, cost: { wood: 140, stone: 110 }, t: 8, max: [1,1,1,1,1], job: 'gold', d: 'Öffnet den Zwergen den Weg zum Gold.' },
  stollen: { n: 'Kristallstollen', size: 3, cost: { wood: 170, stone: 190, gold: 60 }, t: 12, max: [0,1,1,1,1], job: 'gem', d: 'Hier schürfen die Zwerge funkelnde Edelsteine.' },
  schmiede:{ n: 'Zwergenschmiede', size: 3, cost: { wood: 130, stone: 150 }, t: 8, max: [1,1,1,1,1], d: 'Jede Stufe schaltet neue Ausrüstung für Schneewittchen frei.' },
  quelle:  { n: 'Heilquelle', size: 2, cost: { stone: 170, gold: 70 }, t: 10, max: [0,1,1,1,1], d: 'Mehr Leben und mehr Heiltränke im Kampf.' },
  wache:   { n: 'Zwergenwacht', size: 3, cost: { wood: 200, stone: 140, gold: 60 }, t: 10, max: [0,1,1,1,1], d: 'Mehr Zwerge dürfen dich in den Kampf begleiten. Sie schlagen auch härter zu.' },
  turm:    { n: 'Armbrustturm', size: 2, cost: { wood: 130, stone: 130 }, t: 7, max: [1,2,2,3,4], d: 'Steht dir im Kampf bei und schießt Bolzen auf die Gegner.' },
  spiegel: { n: 'Lichtspiegel', size: 2, cost: { stone: 200, gold: 120 }, t: 12, max: [0,1,1,2,2], d: 'Verbrennt im Kampf mehrere Gegner mit gebündeltem Licht.' },
  brunnen: { n: 'Wunschbrunnen', size: 2, cost: { stone: 150, gold: 40 }, t: 4, max: [1,1,1,1,1], deko: 1, d: 'Schmuck. Gut gelaunte Zwerge tragen 2 Prozent mehr.' },
  beet:    { n: 'Rosenbeet', size: 1, cost: { apple: 30 }, t: 2, max: [3,5,7,9,12], deko: 1, d: 'Schmuck. Gut gelaunte Zwerge tragen 2 Prozent mehr.' },
  laterne: { n: 'Laterne', size: 1, cost: { wood: 30, stone: 20 }, t: 2, max: [3,5,7,9,12], deko: 1, d: 'Schmuck. Gut gelaunte Zwerge tragen 2 Prozent mehr.' }
};
const SHOP = {
  'Rohstoffe': ['saege','bruch','garten','mine','stollen','lager'],
  'Kampf': ['schmiede','turm','wache','quelle','spiegel'],
  'Schmuck': ['brunnen','beet','laterne']
};

/* Jede Arbeit hat drei Varianten. at: nat = in der Natur, b = beim Gebäude, fluss = am Fluss */
const JOBS = {
  wood:  { n: 'Holz', b: 'saege', m: [
    { n: 'Reisig sammeln', d: 'Kurze, schnelle Gänge an den Waldrand', a: 16, t: 4, at: 'nat', an: 'pick' },
    { n: 'Bäume fällen', d: 'Solide Arbeit mit der Axt', a: 34, t: 9, at: 'nat', an: 'chop' },
    { n: 'Stämme flößen', d: 'Dauert lange, bringt sehr viel', a: 88, t: 20, at: 'fluss', an: 'pick', lv: 3 } ] },
  stone: { n: 'Stein', b: 'bruch', m: [
    { n: 'Feldsteine lesen', d: 'Kurze Gänge zum Berghang', a: 15, t: 4, at: 'nat', an: 'pick' },
    { n: 'Fels brechen', d: 'Mit der Spitzhacke im Steinbruch', a: 32, t: 9, at: 'b', an: 'chop' },
    { n: 'Sprengen', d: 'Jeder dritte Gang bringt das Dreifache', a: 42, t: 13, at: 'b', an: 'boom', luck: .34, lv: 3 } ] },
  apple: { n: 'Äpfel', b: 'garten', m: [
    { n: 'Fallobst auflesen', d: 'Schnell gebückt, schnell zurück', a: 14, t: 4, at: 'nat', an: 'pick' },
    { n: 'Äpfel pflücken', d: 'Reife Früchte aus dem Garten', a: 30, t: 9, at: 'b', an: 'pick' },
    { n: 'Most verkaufen', d: 'Äpfel und dazu etwas Gold', a: 30, t: 12, at: 'b', an: 'chop', ex: { gold: 14 }, lv: 3 } ] },
  gold:  { n: 'Gold', b: 'mine', need: 1, m: [
    { n: 'Gold waschen', d: 'Mit der Pfanne am Fluss', a: 8, t: 5, at: 'fluss', an: 'pick' },
    { n: 'Gold schürfen', d: 'Tief in der Goldmine', a: 19, t: 10, at: 'b', an: 'chop' },
    { n: 'Goldader sprengen', d: 'Jeder dritte Gang bringt das Dreifache', a: 25, t: 14, at: 'b', an: 'boom', luck: .34, lv: 3 } ] },
  gem:   { n: 'Edelsteine', b: 'stollen', need: 1, m: [
    { n: 'Splitter suchen', d: 'Kleine Funde, kurze Wege', a: 1, t: 12, at: 'b', an: 'pick' },
    { n: 'Kristalle schlagen', d: 'Vorsichtig mit Hammer und Meißel', a: 2, t: 22, at: 'b', an: 'chop' },
    { n: 'Tiefer Stollen', d: 'Lange Schicht, dazu etwas Stein', a: 4, t: 38, at: 'b', an: 'chop', ex: { stone: 30 }, lv: 3 } ] }
};

/* sp: Spezialität (bringt 50 Prozent mehr), un: ab dieser Zwergenhaus-Stufe im Dorf */
const DWARFS = [
  { n: 'Knorz', sp: 'wood', un: 1, hat: '#2f8f3a', coat: '#d0a04e', beard: '#8a4b1c', st: 0, tool: 'axt', d: 'Redet mit Bäumen. Die Bäume sind höflich und hören zu.' },
  { n: 'Quarzel', sp: 'stone', un: 1, hat: '#4a6fd0', coat: '#5b6475', beard: '#d8d8dc', st: 1, tool: 'hacke', d: 'Erkennt jeden Stein am Klang.' },
  { n: 'Boskop', sp: 'apple', un: 1, hat: '#d8332f', coat: '#3f7fb8', beard: '#f08a2a', st: 2, tool: 'korb', d: 'Backt den besten Apfelkuchen hinter den sieben Bergen.' },
  { n: 'Goldwin', sp: 'gold', un: 2, hat: '#f0b51e', coat: '#8c2f5e', beard: '#f3dc8a', st: 1, tool: 'hacke', d: 'Zählt sein Gold zweimal am Tag. Mindestens.' },
  { n: 'Pinkepank', sp: 'bau', un: 2, hat: '#e86b1c', coat: '#3f4654', beard: '#3a2a22', st: 0, tool: 'hammer', d: 'Baumeister. Als Bauhelfer schafft er am meisten.' },
  { n: 'Funkel', sp: 'gem', un: 3, hat: '#8a45d6', coat: '#2a6f7c', beard: '#cfe9ff', st: 2, tool: 'hacke', d: 'Der Jüngste. Findet Kristalle im Stockdunkeln.' },
  { n: 'Grimmbart', sp: 'wache', un: 3, hat: '#7c1f2b', coat: '#59606e', beard: '#b0351c', st: 0, tool: 'streitaxt', d: 'Hat vor gar nichts Angst. Außer vor Gänsen.' }
];

const SLOTS = { waffe: 'Waffe', kleid: 'Kleid', kopf: 'Kopf', umhang: 'Umhang', schuhe: 'Schuhe' };
/* sm: benötigte Schmiedestufe, atk/hp/arm/spd/crit: Werte. arm = Prozent weniger Schaden, spd und crit in Prozent */
const ITEMS = {
  holz:     { s: 'waffe', n: 'Holzschwert', sm: 0, k: 'nah', atk: 6 },
  bogen:    { s: 'waffe', n: 'Jägerbogen', sm: 1, k: 'fern', atk: 9, crit: 6, cost: { wood: 220, apple: 60 } },
  klinge:   { s: 'waffe', n: 'Zwergenklinge', sm: 2, k: 'nah', atk: 22, cost: { stone: 380, gold: 160 } },
  stab:     { s: 'waffe', n: 'Spiegelstab', sm: 3, k: 'magie', atk: 30, cost: { wood: 700, gold: 420, gem: 12 } },
  kristall: { s: 'waffe', n: 'Kristallschwert', sm: 4, k: 'nah', atk: 58, crit: 8, cost: { stone: 1700, gold: 1100, gem: 30 } },
  zepter:   { s: 'waffe', n: 'Apfelzepter', sm: 5, k: 'magie', atk: 74, crit: 8, cost: { apple: 3000, gold: 2400, gem: 55 } },
  wald:     { s: 'kleid', n: 'Rosenrotes Kleid', sm: 0, hp: 20, dye: '#c81e33' },
  jagd:     { s: 'kleid', n: 'Jagdgewand', sm: 1, hp: 50, spd: 4, dye: '#3f8f3c', cost: { wood: 160, apple: 140 } },
  kette:    { s: 'kleid', n: 'Kettenkleid', sm: 2, hp: 110, arm: 8, dye: '#2f62c9', cost: { stone: 520, gold: 200 } },
  rose:     { s: 'kleid', n: 'Rosenrüstung', sm: 3, hp: 190, arm: 14, dye: '#b3122f', cost: { stone: 1100, gold: 600, gem: 10 } },
  schnee:   { s: 'kleid', n: 'Schneekristallrobe', sm: 5, hp: 330, arm: 18, spd: 6, dye: '#bfe9ff', cost: { apple: 2600, gold: 2200, gem: 50 } },
  schleife: { s: 'kopf', n: 'Rote Schleife', sm: 0, hp: 10 },
  kranz:    { s: 'kopf', n: 'Blumenkranz', sm: 1, hp: 25, spd: 2, cost: { apple: 120 } },
  helm:     { s: 'kopf', n: 'Zwergenhelm', sm: 2, hp: 60, arm: 5, cost: { stone: 360, gold: 110 } },
  krone:    { s: 'kopf', n: 'Goldkrone', sm: 3, hp: 90, atk: 10, cost: { gold: 850, gem: 8 } },
  diadem:   { s: 'kopf', n: 'Eisdiadem', sm: 4, hp: 150, atk: 14, crit: 8, cost: { gold: 1500, gem: 35 } },
  ohne:     { s: 'umhang', n: 'Kein Umhang', sm: 0 },
  reise:    { s: 'umhang', n: 'Reisemantel', sm: 1, hp: 30, cost: { wood: 120, apple: 100 } },
  rabe:     { s: 'umhang', n: 'Rabenmantel', sm: 2, atk: 8, crit: 5, cost: { apple: 420, gold: 180 } },
  koenig:   { s: 'umhang', n: 'Königsmantel', sm: 4, hp: 140, arm: 6, cost: { apple: 1500, gold: 1000 } },
  sterne:   { s: 'umhang', n: 'Sternenmantel', sm: 5, hp: 160, atk: 24, crit: 8, cost: { gold: 2000, gem: 60 } },
  slipper:  { s: 'schuhe', n: 'Tanzschuhe', sm: 0, spd: 2 },
  leder:    { s: 'schuhe', n: 'Wanderstiefel', sm: 1, spd: 6, hp: 15, cost: { wood: 90, apple: 90 } },
  eisen:    { s: 'schuhe', n: 'Eisenstiefel', sm: 3, spd: 4, hp: 70, arm: 6, cost: { stone: 900, gold: 300 } },
  meilen:   { s: 'schuhe', n: 'Siebenmeilenstiefel', sm: 4, spd: 18, hp: 80, cost: { apple: 1300, gold: 900, gem: 20 } }
};
const DYES = ['#c81e33','#e8609a','#7a3fc4','#2f62c9','#17a2a2','#3f8f3c','#e8a21c','#f4efe6','#2b2b38'];
const KIND = { nah: 'Nahkampf', fern: 'Fernkampf', magie: 'Magie mit Flächenschaden' };

const SKILLS = [
  { id: 'apfel', n: 'Apfelbombe', lv: 1, cd: 7, d: 'Wirft einen Zauberapfel, der alle Gegner im Umkreis trifft.' },
  { id: 'vogel', n: 'Vogelschwarm', lv: 3, cd: 13, d: 'Deine Waldvögel stürzen sich auf die nächsten Gegner.' },
  { id: 'frost', n: 'Schneesturm', lv: 5, cd: 18, d: 'Friert alle Gegner um dich herum ein.' },
  { id: 'lied', n: 'Waldlied', lv: 7, cd: 26, d: 'Heilt dich und weckt gefallene Zwerge. Ihr schlagt kurz härter zu.' }
];

const ENEMY = {
  wolf:   { n: 'Schattenwolf', hp: 38, dmg: 8, sp: 4.5, r: .6, range: 1.5, wind: .4, cd: 1.3, xp: 7 },
  pilz:   { n: 'Giftpilz', hp: 46, dmg: 9, sp: 1.7, r: .55, range: 8, wind: .7, cd: 2.6, xp: 8, shot: '#9be33b' },
  rabe:   { n: 'Rabe', hp: 24, dmg: 6, sp: 5.6, r: .5, range: 1.4, wind: .3, cd: 1.6, xp: 6, fly: 1.3 },
  jaeger: { n: 'Dunkler Jäger', hp: 62, dmg: 13, sp: 2.7, r: .6, range: 10, wind: .8, cd: 2.4, xp: 12, shot: '#ffd9a0' },
  golem:  { n: 'Dornengolem', hp: 190, dmg: 22, sp: 1.7, r: 1.1, range: 2.6, wind: .95, cd: 2.2, xp: 26, slam: 2.7 },
  ritter: { n: 'Spiegelritter', hp: 115, dmg: 17, sp: 3, r: .7, range: 2, wind: .5, cd: 1.5, xp: 18 },
  koenigin: { n: 'Böse Königin', hp: 700, dmg: 15, sp: 3, r: .8, range: 12, wind: .6, cd: 2, xp: 130, boss: 1 }
};
/* Jede Nacht besteht aus Wellen, jede Welle aus Gegnergruppen */
const NIGHTS = [
  { n: 'Der Waldrand', w: [{ wolf: 3 }, { wolf: 4 }, { wolf: 4, pilz: 1 }] },
  { n: 'Pilzlichtung', w: [{ pilz: 3 }, { wolf: 4, pilz: 2 }, { wolf: 5, pilz: 3 }] },
  { n: 'Rabenschwarm', w: [{ rabe: 5 }, { rabe: 5, wolf: 3 }, { rabe: 6, pilz: 3 }, { rabe: 6, wolf: 5 }] },
  { n: 'Die Krämerin', boss: 1, w: [{ wolf: 5 }, { rabe: 5, pilz: 3 }, { koenigin: 1, wolf: 2 }] },
  { n: 'Jagd im Mondlicht', w: [{ jaeger: 2, wolf: 3 }, { jaeger: 3, rabe: 4 }, { jaeger: 4, wolf: 4 }] },
  { n: 'Dornenhecke', w: [{ golem: 1, wolf: 4 }, { pilz: 5, rabe: 4 }, { golem: 2, jaeger: 2 }] },
  { n: 'Sieben Berge', w: [{ wolf: 8 }, { jaeger: 4, pilz: 3 }, { golem: 2, rabe: 6 }, { golem: 2, jaeger: 3, wolf: 4 }] },
  { n: 'Der giftige Kamm', boss: 2, w: [{ jaeger: 3, rabe: 5 }, { golem: 2, pilz: 4 }, { koenigin: 1, jaeger: 2 }] },
  { n: 'Spiegelsaal', w: [{ ritter: 3 }, { ritter: 3, rabe: 6 }, { ritter: 4, pilz: 4 }] },
  { n: 'Das schwarze Heer', w: [{ ritter: 4, wolf: 5 }, { golem: 3, jaeger: 3 }, { ritter: 4, jaeger: 4 }, { golem: 3, ritter: 4 }] },
  { n: 'Vor dem Schloss', w: [{ ritter: 5, rabe: 6 }, { golem: 3, pilz: 6 }, { ritter: 5, jaeger: 5 }, { golem: 4, ritter: 4, wolf: 5 }] },
  { n: 'Spieglein, Spieglein', boss: 3, w: [{ ritter: 5, wolf: 5 }, { golem: 3, jaeger: 4 }, { ritter: 6, rabe: 6 }, { koenigin: 1, ritter: 3 }] }
];
const BOSS = [null,
  { n: 'Königin als Krämerin', say: 'Schöne Ware feil, schöne Ware feil! Komm näher, mein Kind, ich schnüre dir ein neues Band.' },
  { n: 'Königin mit dem Giftkamm', say: 'So schönes schwarzes Haar. Halt still, damit ich dich einmal ordentlich kämme.' },
  { n: 'Die böse Königin', say: 'Der Spiegel hat dich zum letzten Mal genannt. Heute Nacht bin ich wieder die Schönste im ganzen Land.' }];

const TALK = {
  start: [['zwerg0', 'Knorz', 'Du bist wach! Wir haben dich im Wald gefunden, hinter den sieben Bergen. Hier bist du sicher.'],
    ['koenigin', 'Böse Königin', 'Spieglein, Spieglein an der Wand, wer ist die Schönste im ganzen Land? Was? Schneewittchen lebt noch?'],
    ['hero', 'Schneewittchen', 'Sie wird Nacht für Nacht ihr Gefolge schicken. Lasst uns das Dorf aufbauen und kämpfen!']],
  win: [['koenigin', 'Böse Königin', 'Mein Spiegel! Er zerspringt! Nein, das kann nicht sein!'],
    ['hero', 'Schneewittchen', 'Es ist vorbei. Heute feiern wir, und morgen gibt es Apfelkuchen.'],
    ['zwerg6', 'Grimmbart', 'Ihre Schatten streifen noch durch den Wald. In den endlosen Nächten zeigen wir es ihnen!']]
};

/* ok: Bedingung, val: optionaler Fortschritt [ist, soll], go: wohin der Knopf führt */
const QUESTS = [
  { n: 'Räume 3 Büsche, Pilze oder Steine auf', go: 'ob', val: s => [s.stat.ob, 3], r: { wood: 80, stone: 60, xp: 20 } },
  { n: 'Baue einen Steinbruch', go: 'b:bruch', val: s => [lvOf('bruch') ? 1 : 0, 1], r: { stone: 120, xp: 20 } },
  { n: 'Gewinne die erste Nacht', go: 'fight', val: s => [s.night > 1 ? 1 : 0, 1], r: { wood: 150, gold: 80, gem: 5 } },
  { n: 'Baue die Zwergenschmiede', go: 'b:schmiede', val: s => [lvOf('schmiede') ? 1 : 0, 1], r: { wood: 200, apple: 150 } },
  { n: 'Schmiede ein neues Ausrüstungsteil', go: 'hero', val: s => [Object.keys(s.h.own).length - 5, 1], r: { stone: 200, xp: 60 } },
  { n: 'Verteile einen Attributpunkt', go: 'hero', val: s => [s.h.kraft + s.h.herz + s.h.anmut, 1], r: { gold: 100, gem: 5 } },
  { n: 'Baue einen Armbrustturm', go: 'b:turm', val: s => [lvOf('turm') ? 1 : 0, 1], r: { stone: 200, xp: 60 } },
  { n: 'Baue das Zwergenhaus auf Stufe 2 aus', go: 'haus', val: s => [lvOf('haus'), 2], r: { gem: 10, gold: 100, xp: 80 } },
  { n: 'Baue eine Goldmine', go: 'b:mine', val: s => [lvOf('mine') ? 1 : 0, 1], r: { gold: 150, xp: 60 } },
  { n: 'Schlage die Krämerin in Nacht 4', go: 'fight', val: s => [s.night > 4 ? 1 : 0, 1], r: { gold: 300, gem: 15 } },
  { n: 'Schicke einen Zwerg als Wache mit in den Kampf', go: 'dw', val: s => [s.dw.some(d => d.job === 'wache') ? 1 : 0, 1], r: { stone: 300, xp: 100 } },
  { n: 'Hole alle sieben Zwerge ins Dorf', go: 'haus', val: s => [dwarfCount(), 7], r: { gem: 20, apple: 400, xp: 150 } },
  { n: 'Baue einen Lichtspiegel', go: 'b:spiegel', val: s => [lvOf('spiegel') ? 1 : 0, 1], r: { gold: 400, gem: 10 } },
  { n: 'Überstehe den giftigen Kamm in Nacht 8', go: 'fight', val: s => [s.night > 8 ? 1 : 0, 1], r: { gold: 900, gem: 25 } },
  { n: 'Baue die Schmiede auf Stufe 5 aus', go: 'schmiede', val: s => [lvOf('schmiede'), 5], r: { gem: 40, xp: 400 } },
  { n: 'Besiege die böse Königin in Nacht 12', go: 'fight', val: s => [s.night > 12 ? 1 : 0, 1], r: { gold: 3000, gem: 100, xp: 1000 } }
];
