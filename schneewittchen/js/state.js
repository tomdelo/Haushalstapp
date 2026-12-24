'use strict';
/* Spielstand und Wirtschaft. S ist der komplette, speicherbare Zustand. */
const SAVE_KEY = 'schneewittchen_dorf_v1';
let S;
function freshState() {
  return {
    v: 1, res: { wood: 260, stone: 180, apple: 160, gold: 60, gem: 15 }, nid: 4,
    b: [{ id: 1, t: 'haus', l: 1, x: 11, z: 10, up: 0 }, { id: 2, t: 'lager', l: 1, x: 7, z: 12, up: 0 }, { id: 3, t: 'saege', l: 1, x: 17, z: 9, up: 0 }],
    dw: DWARFS.map((d, i) => ({ job: ['wood', 'stone', 'apple', 'gold', 'bau', 'gem', 'wache'][i], m: i ? 0 : 1, l: 1, xp: 0 })),
    h: { l: 1, xp: 0, pts: 0, kraft: 0, herz: 0, anmut: 0, eq: { waffe: 'holz', kleid: 'wald', kopf: 'schleife', umhang: 'ohne', schuhe: 'slipper' }, own: { holz: 0, wald: 0, schleife: 0, ohne: 0, slipper: 0 }, dye: null },
    night: 1, stars: {}, endless: 0, quest: 0, stat: { ob: 0 },
    ob: [['busch', 8, 8], ['fels', 15, 15], ['pilze', 19, 14], ['stumpf', 6, 17], ['busch', 14, 18], ['fels', 21, 6], ['pilze', 4, 9]].map(([k, x, z]) => ({ k, x, z })),
    t: Date.now(), snd: true, intro: false, won: false
  };
}
/* Ergänzt fehlende Felder, damit alte Spielstände nach Updates weiter funktionieren */
function adopt(o) {
  const f = freshState(); if (!o || o.v !== 1 || !Array.isArray(o.b) || !o.res || !o.h) return f;
  const s = { ...f, ...o, res: { ...f.res, ...o.res }, h: { ...f.h, ...o.h, eq: { ...f.h.eq, ...o.h.eq }, own: { ...f.h.own, ...o.h.own } }, stat: { ...f.stat, ...o.stat }, dw: f.dw.map((d, i) => ({ ...d, ...(o.dw || [])[i] })) };
  s.b = s.b.filter(b => BUILD[b.t]); for (const k in s.h.eq) if (!ITEMS[s.h.eq[k]]) s.h.eq[k] = f.h.eq[k];
  return s;
}
function loadState() { let o = null; try { o = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) {} S = adopt(o || (window.claude && claude.hot && claude.hot.data && claude.hot.data.save)); }
function save() { S.t = Date.now(); try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) {} }

const fmt = n => Math.floor(n).toLocaleString('de-DE');
const time = s => { s = Math.ceil(s); return s < 60 ? s + ' s' : Math.floor(s / 60) + ' min' + (s % 60 ? ' ' + (s % 60) + ' s' : ''); };
const lvOf = t => S.b.reduce((m, b) => b.t === t ? Math.max(m, b.l) : m, 0);
const sumLv = t => S.b.reduce((m, b) => m + (b.t === t ? b.l : 0), 0);
const dwarfCount = () => { const h = lvOf('haus'); return DWARFS.filter(d => d.un <= h).length; };
const dekoBonus = () => 1 + Math.min(.3, S.b.filter(b => BUILD[b.t].deko && b.l).length * .02);
const capOf = r => { let c = 1200; for (const b of S.b) if (b.t === 'lager' && b.l) c += Math.round(1300 * 1.75 ** (b.l - 1) / 50) * 50; return r === 'gem' ? Math.round(c / 4) : c; };
const buildCost = (t, l) => { const o = {}; for (const k in BUILD[t].cost) o[k] = Math.round(BUILD[t].cost[k] * 2.5 ** l / 5) * 5; return o; };
const buildTime = (t, l) => Math.round(BUILD[t].t * 2.1 ** l * (1 - .06 * S.dw.reduce((n, d, i) => n + (d.job === 'bau' && i < dwarfCount() ? (DWARFS[i].sp === 'bau' ? 3 : 1) : 0), 0)));
const maxLv = t => BUILD[t].deko ? 1 : t === 'haus' ? MAXLV : lvOf('haus');
const builders = () => 2 + (lvOf('haus') >= 3 ? 1 : 0);
const busy = () => S.b.filter(b => b.up > 0).length;
const canPay = c => Object.keys(c).every(k => S.res[k] >= c[k]);
const pay = c => { for (const k in c) S.res[k] -= c[k]; };
function addRes(r, n) { const before = S.res[r], cap = Math.max(capOf(r), before); S.res[r] = Math.min(cap, before + n); return S.res[r] - before; }
function reward(o) { for (const k in o) k === 'xp' ? addXp(o[k]) : addRes(k, o[k]); }

const xpNeed = l => Math.round(45 * l ** 1.45 + 15);
function addXp(n) { S.h.xp += Math.round(n); let up = 0; while (S.h.xp >= xpNeed(S.h.l) && S.h.l < 50) { S.h.xp -= xpNeed(S.h.l); S.h.l++; S.h.pts += 2; up = 1; } if (up) { sfx('level'); UI.levelUp(); } }
const gearMul = id => 1 + (S.h.own[id] || 0) * .15;
function heroStats(eq = S.h.eq) {
  const h = S.h, s = { atk: 12 + h.l * 2.6, hp: 120 + h.l * 16, arm: 0, spd: 0, crit: 5 };
  for (const k in eq) { const i = ITEMS[eq[k]], m = gearMul(eq[k]); s.atk += (i.atk || 0) * m; s.hp += (i.hp || 0) * m; s.arm += i.arm || 0; s.spd += i.spd || 0; s.crit += i.crit || 0; }
  s.atk *= 1 + h.kraft * .035; s.hp *= (1 + h.herz * .04) * (1 + lvOf('quelle') * .06); s.crit += h.anmut * 1; s.spd += h.anmut * .8;
  s.arm = Math.min(60, s.arm); s.crit = Math.min(60, s.crit); s.spd = Math.min(50, s.spd); s.kind = ITEMS[eq.waffe].k; s.atk = Math.round(s.atk); s.hp = Math.round(s.hp); return s;
}
const heroPower = () => { const s = heroStats(); return Math.round(s.atk * (1 + s.crit / 100) * 3 + s.hp / (1 - s.arm / 100) * .45); };
const nightPower = n => Math.round(150 * 1.205 ** (n - 1) + 14 * n);
const itemCostUp = id => { const p = S.h.own[id] || 0, sm = Math.max(1, ITEMS[id].sm); return { stone: Math.round(70 * sm ** 1.3 * (p + 1) * 1.2 / 5) * 5, gold: Math.round(35 * sm ** 1.5 * (p + 1) * 1.2 / 5) * 5 }; };

/* Ertrag eines Zwergs pro Gang */
function jobReady(j) { return JOBS[j] && (!JOBS[j].need || lvOf(JOBS[j].b) > 0); }
function methodOk(j, m) { const M = JOBS[j].m[m]; return jobReady(j) && lvOf(JOBS[j].b) >= Math.max(M.lv || 0, M.at === 'b' ? 1 : 0); }
function tripYield(i) {
  const d = S.dw[i], J = JOBS[d.job], M = J.m[d.m];
  return M.a * (1 + .32 * lvOf(J.b)) * (1 + .1 * (d.l - 1)) * (DWARFS[i].sp === d.job ? 1.5 : 1) * dekoBonus();
}
const round1 = n => Math.floor(n) + (Math.random() < n % 1 ? 1 : 0);
const dwXpNeed = l => 5 + l * 4;
function deliver(i) {
  const d = S.dw[i], J = JOBS[d.job], M = J.m[d.m]; let n = tripYield(i), big = false;
  if (M.luck && Math.random() < M.luck) { n *= 3; big = true; }
  n = round1(n); const got = addRes(d.job, n), ex = [];
  for (const k in M.ex || {}) { const e = round1(M.ex[k] * (1 + .1 * (d.l - 1))); addRes(k, e); ex.push([k, e]); }
  let up = false; if (d.l < 20 && ++d.xp >= dwXpNeed(d.l)) { d.xp = 0; d.l++; up = true; }
  return { n: got, full: got < n, big, ex, up };
}
const perMin = i => { const d = S.dw[i]; if (!JOBS[d.job] || !methodOk(d.job, d.m)) return 0; const M = JOBS[d.job].m[d.m]; return tripYield(i) * (M.luck ? 1 + 2 * M.luck : 1) * 60 / (M.t + 9); };
/* Weiterarbeit, während das Spiel geschlossen war: halbe Geschwindigkeit, höchstens 8 Stunden */
function offline(sec) {
  sec = Math.min(sec, 8 * 3600); const got = {};
  for (let i = 0; i < dwarfCount(); i++) { const j = S.dw[i].job; if (JOBS[j]) { const n = addRes(j, Math.floor(perMin(i) * sec / 60 * .5)); if (n > 0) got[j] = (got[j] || 0) + n; } }
  for (const b of S.b) if (b.up > 0) { b.up -= sec; if (b.up <= 0) finishBuild(b, true); }
  return got;
}
function finishBuild(b, quiet) { const n = dwarfCount(); b.up = 0; b.l++; addXp(8 + b.l * 8); if (!quiet) { sfx('done'); Village.refresh(b); Village.sparkle(b); UI.toast(BUILD[b.t].n + (BUILD[b.t].deko ? ' ist fertig' : ' hat Stufe ' + b.l + ' erreicht')); if (dwarfCount() > n) UI.newDwarfs(n); UI.refresh(); } save(); }
const gemSkip = b => Math.max(1, Math.ceil(b.up / 8));
function tickState(dt) { for (const b of S.b) if (b.up > 0) { b.up -= dt; if (b.up <= 0) finishBuild(b); } }
const cells = (x, z, s, ign) => { if (x < 0 || z < 0 || x + s > GRID || z + s > GRID) return false; return S.b.every(b => { const q = BUILD[b.t].size; return b === ign || x + s <= b.x || b.x + q <= x || z + s <= b.z || b.z + q <= z; }) && S.ob.every(o => o.x < x || o.x >= x + s || o.z < z || o.z >= z + s); };

/* ---------- Töne: alles direkt im Browser erzeugt ---------- */
let AC, mus;
function tone(f, t0, d, type = 'sine', v = .12, f2) { const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f, t0); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + d); g.gain.setValueAtTime(v, t0); g.gain.exponentialRampToValueAtTime(.0001, t0 + d); o.connect(g).connect(AC.destination); o.start(t0); o.stop(t0 + d); }
const SFX = {
  tap: t => tone(660, t, .07, 'triangle', .1), no: t => { tone(200, t, .14, 'square', .04); tone(150, t + .1, .16, 'square', .04); },
  coin: t => { tone(988, t, .08, 'triangle', .08); tone(1319, t + .06, .2, 'triangle', .08); }, build: t => { tone(180, t, .1, 'square', .06, 90); tone(220, t + .14, .1, 'square', .06, 100); },
  done: t => [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * .08, .3, 'triangle', .1)), level: t => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, t + i * .1, .45, 'triangle', .12)),
  swing: t => tone(500, t, .12, 'sawtooth', .035, 140), hit: t => tone(240, t, .11, 'square', .07, 70), hurt: t => tone(330, t, .2, 'sawtooth', .07, 110), shot: t => tone(900, t, .1, 'triangle', .06, 300),
  boom: t => { tone(130, t, .4, 'sawtooth', .13, 35); tone(80, t, .5, 'sine', .2, 30); }, frost: t => [1568, 1976, 2349, 2794].forEach((f, i) => tone(f, t + i * .05, .4, 'sine', .06)),
  heal: t => [659, 784, 988, 1175].forEach((f, i) => tone(f, t + i * .12, .5, 'sine', .1)), wave: t => { tone(196, t, .5, 'sawtooth', .07); tone(147, t + .3, .8, 'sawtooth', .07); }, lose: t => [392, 330, 262, 196].forEach((f, i) => tone(f, t + i * .2, .5, 'triangle', .1))
};
let lastS = {};
function sfx(n) { if (!S || !S.snd || !AC || AC.state !== 'running') return; const t = AC.currentTime; if (t - (lastS[n] || 0) < .05) return; lastS[n] = t; SFX[n](t + .005); }
function audioStart() { if (!AC) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; AC = new A(); mus = { i: 0, t: 0 }; } if (AC.state === 'suspended') AC.resume(); }
/* Spieluhr: ruhige Dreiklänge im Dorf, tiefer und schneller im Kampf */
const TUNE = [[0, 4, 7, 12, 7, 4], [-3, 0, 4, 9, 4, 0], [-7, -3, 0, 5, 0, -3], [-5, -1, 2, 7, 5, 2]], TUNE2 = [[0, 7, 3, 7, 12, 7], [-4, 3, 0, 3, 8, 3], [-2, 5, 2, 5, 10, 5], [-5, 2, -1, 2, 7, 2]];
function musicTick(fight) { if (!S.snd || !AC || AC.state !== 'running') return; const n = AC.currentTime; if (mus.t < n - 1) mus.t = n + .1; while (mus.t < n + .3) { const P = fight ? TUNE2 : TUNE, bar = P[((mus.i / 12) | 0) % 4], f = (fight ? 220 : 523.25) * 2 ** (bar[mus.i % 6] / 12); tone(f, mus.t, fight ? .3 : 1.1, fight ? 'triangle' : 'sine', fight ? .035 : .028); if (mus.i % 6 === 0) tone(f / 2, mus.t, .9, 'triangle', .035); mus.t += fight ? .17 : .29; mus.i++; } }
