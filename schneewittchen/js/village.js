'use strict';
/* Dorfansicht von oben: Gelände, Gebäude, Zwerge bei der Arbeit, Bauen und Verschieben */
const HALF = GRID / 2;
const Village = {
  bm: {}, om: [], ag: [], sel: null, place: null, fx: null,
  cam: { x: 1, z: 1, d: 27 },

  init() {
    const s = this.scene = new T.Scene(); s.background = new T.Color('#2d6b34'); s.fog = new T.Fog('#2d6b34', 58, 95);
    this.camera = new T.PerspectiveCamera(34, 1, 1, 140);
    s.add(new T.HemisphereLight(0xeaf6ff, 0x7a8a5a, 1.75)); const d = this.sun = new T.DirectionalLight(0xffe9c4, 2.75);
    d.castShadow = true; d.shadow.mapSize.set(2048, 2048); Object.assign(d.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 80 }); d.shadow.bias = -.0006; d.shadow.normalBias = .04; s.add(d, d.target);
    this.terrain(); this.fx = new Fx(s);
    for (const b of S.b) this.refresh(b);
    S.ob.forEach(o => this.addOb(o));
    this.hero = { x: 1.5, z: 5, tx: null, r: 0, busy: 0 }; this.rebuildHero(); this.syncDwarfs();
    const g = new T.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); this.ghost = new T.Mesh(g, new T.MeshBasicMaterial({ color: 0x6bff4a, transparent: true, opacity: .5, depthWrite: false })); this.ghost.visible = false; s.add(this.ghost);
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 3; for (let i = 0; i <= 8; i++) { x.moveTo(i * 32, 0); x.lineTo(i * 32, 256); x.moveTo(0, i * 32); x.lineTo(256, i * 32); } x.stroke();
    const tx = new T.CanvasTexture(c); tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.repeat.set(GRID / 8, GRID / 8); const gg = new T.PlaneGeometry(GRID, GRID); gg.rotateX(-Math.PI / 2); this.gridM = new T.Mesh(gg, new T.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false })); this.gridM.position.y = .03; this.gridM.visible = false; s.add(this.gridM);
    this.obT = 40;
  },
  terrain() {
    const N = 1300, U = N / 52, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), r = rnd(77), P = v => (v + 26) * U;
    x.fillStyle = '#4d9a3c'; x.fillRect(0, 0, N, N);
    for (let i = 0; i < 900; i++) { x.fillStyle = ['rgba(40,110,45,.22)', 'rgba(120,190,80,.18)'][i % 2]; x.beginPath(); x.ellipse(r() * N, r() * N, 14 + r() * 40, 10 + r() * 24, r() * 3, 0, 7); x.fill(); }
    x.save(); x.beginPath(); x.roundRect(P(-13.3), P(-13.3), 26.6 * U, 26.6 * U, U); x.clip();
    for (let i = -7; i < 7; i++) for (let j = -7; j < 7; j++) { x.fillStyle = (i + j) & 1 ? '#7cc24a' : '#86cc52'; x.fillRect(P(i * 2), P(j * 2), 2 * U + 1, 2 * U + 1); }
    for (let i = 0; i < 260; i++) { x.strokeStyle = r() < .5 ? '#a0dd68' : '#62a83a'; x.lineWidth = 2; const a = P(r() * 26 - 13), b = P(r() * 26 - 13); x.beginPath(); x.moveTo(a - 4, b - 6); x.lineTo(a, b); x.lineTo(a + 4, b - 7); x.stroke(); }
    for (let i = 0; i < 90; i++) { x.fillStyle = ['#fff', '#ffe16b', '#ff9ec4'][i % 3]; const a = P(r() * 26 - 13), b = P(r() * 26 - 13); for (let k = 0; k < 4; k++) { x.beginPath(); x.arc(a + Math.cos(k * 1.57) * 3, b + Math.sin(k * 1.57) * 3, 2.4, 0, 7); x.fill(); } }
    x.restore();
    const river = (w, col) => { x.strokeStyle = col; x.lineWidth = w * U; x.lineCap = 'round'; x.beginPath(); for (let z = -28; z <= 28; z += 1) x.lineTo(P(this.rx(z)), P(z)); x.stroke(); };
    river(5, '#d8c184'); river(4.1, '#3f9fd8'); river(2.6, '#5cc0ee');
    x.fillStyle = '#b8a888'; x.beginPath(); x.ellipse(P(0), P(-17), 17 * U, 2.4 * U, 0, 0, 7); x.fill();
    const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4;
    const g = new T.PlaneGeometry(52, 52); g.rotateX(-Math.PI / 2); const m = new T.Mesh(g, new T.MeshLambertMaterial({ map: tx })); m.receiveShadow = true; this.scene.add(m); this.ground = m;
    const o = new T.PlaneGeometry(240, 240); o.rotateX(-Math.PI / 2); const om = new T.Mesh(o, new T.MeshLambertMaterial({ color: '#3f8434' })); om.position.y = -.05; this.scene.add(om);
    /* Wald und die sieben Berge als wenige große Netze */
    const put = (fn, n) => { const b = new Build(); fn(b); const q = b.mesh(); q.traverse(k => k.matrixAutoUpdate = false); this.scene.add(q); };
    for (let k = 0; k < 4; k++) put(b => { for (let i = 0; i < 34; i++) { let a, z, t = 0; do { a = r() * 48 - 24; z = r() * 48 - 24; if (k === 0) a = 15.6 + r() * 9; if (k === 1) z = 16 + r() * 9; } while (++t < 60 && (Math.max(Math.abs(a), Math.abs(z)) < 15.4 || Math.abs(a - this.rx(z)) < 3.1 || (z < -14.4 && z > -21))); if (t < 60) treeInto(b, z > 14.5 && r() < .5 ? 'apfel' : r() < .62 ? 'tanne' : 'laub', a, z, 1.2 + r() * .75, .85 + r() * .25); } });
    put(b => { for (let i = 0; i < 7; i++) { const a = -13 + i * 5.2, h = 7 + (i * 37 % 5) * 1.2, z = -22 - (i % 2) * 2; b.add(cone(3.6, h, 7), ['#7d86a0', '#8b93ab'][i % 2], a, h / 2 - .3, z, { ry: i, ao: .5 }); b.add(cone(1.35, h * .36, 7), '#fff', a, h * .83 - .25, z, { ry: i, ao: .1 }); } rockPile(b, r, -5, -16.6, 7, '#a3adb9', .9); rockPile(b, r, 5, -16.8, 7, '#949eac', .9); rockPile(b, r, 0, -17.6, 6, '#b4bdc8', 1.1); });
    this.foam = []; for (let i = 0; i < 9; i++) { const f = new T.Mesh(new T.CapsuleGeometry(.05, .7, 3, 6), new T.MeshBasicMaterial({ color: 0xdff6ff })); f.rotation.x = Math.PI / 2; f.userData.o = i; this.scene.add(f); this.foam.push(f); }
  },
  rx: z => -18.6 + Math.sin(z * .17) * 1.3,

  /* ---------- Gebäude ---------- */
  pos: (x, z, s) => [x - HALF + s / 2, z - HALF + s / 2],
  drop(o) { if (!o) return; this.scene.remove(o); o.traverse(m => m.geometry && !m.userData.keep && m.geometry.dispose()); },
  refresh(b) {
    this.drop(this.bm[b.id]); const g = new T.Group(), sz = BUILD[b.t].size, m = buildingModel(b.t, Math.max(1, b.l));
    g.add(m); g.userData = { b, smoke: m.userData.smoke, turret: m.userData.turret }; if (b.up > 0) { if (!b.l) m.scale.setScalar(.82); g.add(scaffold(sz)); }
    const [x, z] = this.pos(b.x, b.z, sz); g.position.set(x, 0, z); this.scene.add(g); this.bm[b.id] = g; g.userData.pop = 1; this._nav = null;
  },
  sparkle(b) { const [x, z] = this.pos(b.x, b.z, BUILD[b.t].size); this.fx.burst(x, 1.6, z, '#ffe27a', 26, 5); this.fx.burst(x, 1, z, '#ffffff', 12, 4); },
  select(b) { this.sel = b; this.selT = 0; UI.selection(b); },
  startPlace(t, move) {
    this.cancelPlace(); this.select(null); const sz = BUILD[t].size; let bx = 11, bz = 11;
    if (move) { bx = move.x; bz = move.z; this.bm[move.id].visible = false; }
    else { const cx = Math.round(this.cam.x + HALF - sz / 2), cz = Math.round(this.cam.z + HALF - sz / 2); let bd = 1e9; for (let x = 0; x <= GRID - sz; x++) for (let z = 0; z <= GRID - sz; z++) if (cells(x, z, sz)) { const d = (x - cx) ** 2 + (z - cz) ** 2; if (d < bd) { bd = d; bx = x; bz = z; } } }
    const m = buildingModel(t, move ? Math.max(1, move.l) : 1); this.scene.add(m); this.place = { t, sz, x: bx, z: bz, m, move }; this.gridM.visible = true; this.showGhost(); UI.placing(this.place);
  },
  showGhost() { const p = this.place, ok = p.ok = cells(p.x, p.z, p.sz, p.move), [x, z] = this.pos(p.x, p.z, p.sz); p.m.position.set(x, .15, z); this.ghost.visible = true; this.ghost.scale.set(p.sz, 1, p.sz); this.ghost.position.set(x, .06, z); this.ghost.material.color.set(ok ? 0x5dff3c : 0xff3c2e); },
  cancelPlace() { const p = this.place; if (!p) return; this.drop(p.m); if (p.move) this.bm[p.move.id].visible = true; this.place = null; this.ghost.visible = this.gridM.visible = false; UI.placing(null); },
  confirmPlace() {
    const p = this.place; if (!p) return; if (!p.ok) { sfx('no'); return UI.toast('Hier ist kein Platz'); }
    if (p.move) { const b = p.move; b.x = p.x; b.z = p.z; this.cancelPlace(); this.refresh(b); sfx('build'); return save(); }
    const c = buildCost(p.t, 0); if (!canPay(c) || busy() >= builders()) { sfx('no'); return UI.toast('Das geht gerade nicht'); }
    pay(c); const b = { id: S.nid++, t: p.t, l: 0, x: p.x, z: p.z, up: buildTime(p.t, 0) }; S.b.push(b); this.cancelPlace(); this.refresh(b); sfx('build'); UI.refresh(); save();
  },
  upgrade(b) { const c = buildCost(b.t, b.l); if (b.up > 0 || b.l >= maxLv(b.t) || !canPay(c)) return sfx('no'); if (busy() >= builders()) { sfx('no'); return UI.toast('Alle Bautrupps sind beschäftigt'); } pay(c); b.up = buildTime(b.t, b.l); this.refresh(b); sfx('build'); this.select(b); UI.refresh(); save(); },
  addOb(o) { const m = propModel(o.k); m.position.set(o.x - HALF + .5, 0, o.z - HALF + .5); m.rotation.y = (o.x * 7 + o.z) % 6; m.userData.ob = o; this.scene.add(m); this.om.push(m); },
  spawnOb() { if (S.ob.length > 8) return; for (let i = 0; i < 40; i++) { const x = (Math.random() * GRID) | 0, z = (Math.random() * GRID) | 0; if (cells(x, z, 1)) { const o = { k: ['busch', 'fels', 'pilze', 'stumpf'][(Math.random() * 4) | 0], x, z }; S.ob.push(o); return this.addOb(o); } } },
  collect(m) {
    const o = m.userData.ob, i = S.ob.indexOf(o); if (i < 0) return; S.ob.splice(i, 1); this.om.splice(this.om.indexOf(m), 1); const p = m.position.clone(); this.drop(m);
    const f = 1 + lvOf('haus') * .5, R = { busch: ['apple', 25], fels: ['stone', 30], pilze: ['apple', 20], stumpf: ['wood', 30] }[o.k], n = Math.round(R[1] * f); addRes(R[0], n); UI.float(p, R[0], n); this.fx.burst(p.x, .5, p.z, RES[R[0]].c, 16, 4);
    if (Math.random() < .5) { const g = 1 + (Math.random() * 3 | 0); addRes('gem', g); setTimeout(() => UI.float(p, 'gem', g), 350); } S.stat.ob++; addXp(4 + lvOf('haus') * 2); sfx('coin'); UI.refresh();
  },

  /* ---------- Figuren ---------- */
  rebuildHero() { if (this.heroR) this.drop(this.heroR.root); this.heroR = heroRig(S.h.eq, S.h.dye); this.heroR.root.scale.setScalar(.72); this.scene.add(this.heroR.root); },
  syncDwarfs() { for (let i = this.ag.length; i < dwarfCount(); i++) { const R = dwarfRig(i); R.root.scale.setScalar(.95); this.scene.add(R.root); this.ag.push({ i, R, x: 1 + i * .5 - 1.5, z: 2.5, r: 0, st: 'idle', t: Math.random(), wait: .3 * i, path: null }); } },
  retask(i) { const a = this.ag[i]; if (a) { a.st = 'idle'; a.wait = .2; a.path = null; a.R.load.visible = false; } },
  spotOf(a) {
    const d = S.dw[a.i], j = d.job, r = Math.random; const front = b => { const s = BUILD[b.t].size, [x, z] = this.pos(b.x, b.z, s); return r() < .6 ? [x + (r() - .5) * s * .6, z + s / 2 + .25, x, z] : [x + s / 2 + .25, z + (r() - .5) * s * .6, x, z]; };
    if (JOBS[j]) { if (!methodOk(j, d.m)) { if (d.m && methodOk(j, 0)) d.m = 0; else return null; } const M = JOBS[j].m[d.m]; if (M.at === 'b') return front(S.b.find(b => b.t === JOBS[j].b && b.l)); if (M.at === 'fluss') { const z = r() * 16 - 8, x = this.rx(z) + 2.3; return [x, z, x - 2, z]; }
      if (j === 'wood') { const z = r() * 20 - 10; return [14.6, z, 17, z]; } if (j === 'stone') { const x = r() * 14 - 7; return [x, -14.7, x, -17]; } const x = r() * 20 - 8; return [x, 14.8, x, 17]; }
    if (j === 'bau') { const b = S.b.find(b => b.up > 0); if (b) return front(b); }
    if (j === 'wache') { const b = S.b.find(b => b.t === 'wache' && b.l); if (b && r() < .6) return front(b); }
    return null;
  },
  /* Wegsuche: Gebäudefelder sind teuer, aber nie ganz gesperrt */
  nav(ax, az, bx, bz) {
    const N = 42, O = 21; if (!this._nav) { this._nav = new Float32Array(N * N).fill(1); for (const b of S.b) { const s = BUILD[b.t].size; if (s > 1) for (let x = 0; x < s; x++) for (let z = 0; z < s; z++) this._nav[(b.z + z - HALF + O) * N + b.x + x - HALF + O] = 14; } }
    const W = this._nav, cl = v => Math.max(0, Math.min(N - 1, Math.floor(v + O))), st = cl(az) * N + cl(ax), en = cl(bz) * N + cl(bx), D = new Float32Array(N * N).fill(1e9), F = new Int32Array(N * N).fill(-1), B = [[st]]; D[st] = 0;
    for (let k = 0; k < B.length && k < 4000; k++) { const q = B[k]; if (!q) continue; for (let h = 0; h < q.length; h++) { const c = q[h]; if (Math.round(D[c] * 2) < k) continue; if (c === en) { k = 1e9; break; } const cx = c % N, cz = (c / N) | 0; for (let dx = -1; dx < 2; dx++) for (let dz = -1; dz < 2; dz++) { const x = cx + dx, z = cz + dz; if ((!dx && !dz) || x < 0 || z < 0 || x >= N || z >= N) continue; const n = z * N + x, w = D[c] + W[n] * (dx && dz ? 1.5 : 1); if (w < D[n]) { D[n] = w; F[n] = c; const u = Math.round(w * 2); (B[u] || (B[u] = [])).push(n); } } } }
    const P = [[bx, bz]]; for (let c = F[en]; c >= 0 && c !== st; c = F[c]) P.push([c % N - O + .5, ((c / N) | 0) - O + .5]); return P.reverse();
  },
  walk(a, dt, sp) { const p = a.path && a.path[0]; if (!p) return true; const dx = p[0] - a.x, dz = p[1] - a.z, d = Math.hypot(dx, dz), s = sp * dt; if (d <= s) { a.x = p[0]; a.z = p[1]; a.path.shift(); return !a.path.length; } a.x += dx / d * s; a.z += dz / d * s; this.turn(a, Math.atan2(dx, dz), dt); return false; },
  turn(a, r, dt) { let q = r - a.r; q = Math.atan2(Math.sin(q), Math.cos(q)); a.r += q * Math.min(1, dt * 11); },
  sim(dt) {
    for (const a of this.ag) {
      const d = S.dw[a.i]; a.t += dt;
      if (a.st === 'idle') { a.v = 0; if ((a.wait -= dt) > 0) continue; const s = this.spotOf(a); if (s) { a.job = d.job; a.m = d.m; a.face = [s[2], s[3]]; a.path = this.nav(a.x, a.z, s[0], s[1]); a.st = 'go'; } else { a.path = this.nav(a.x, a.z, (Math.random() - .5) * 12, 1 + Math.random() * 9); a.st = 'stroll'; } }
      else if (a.st === 'stroll') { a.v = .7; if (this.walk(a, dt, 1.5)) { a.st = 'idle'; a.wait = 1.5 + Math.random() * 3; } }
      else if (a.st === 'go') { a.v = 1; if (this.walk(a, dt, 2.7)) { a.st = 'work'; a.wait = JOBS[a.job] ? JOBS[a.job].m[a.m].t : 5; a.hit = 0; } }
      else if (a.st === 'work') { a.v = 0; this.turn(a, Math.atan2(a.face[0] - a.x, a.face[1] - a.z), dt); a.wait -= dt; if ((a.hit += dt) > .9) { a.hit = 0; if (App.view === 'village') this.fx.burst(a.x + Math.sin(a.r) * .5, .6, a.z + Math.cos(a.r) * .5, JOBS[a.job] ? RES[a.job].c : '#ecc587', 3, 2); }
        if (a.wait <= 0) { if (JOBS[a.job]) { if (JOBS[a.job].m[a.m].an === 'boom' && App.view === 'village') { this.fx.burst(a.face[0], .8, a.face[1], '#ffb02e', 22, 6); this.fx.burst(a.face[0], .8, a.face[1], '#6d6470', 14, 4); } const L = S.b.filter(b => (b.t === 'lager' || b.t === 'haus') && b.l), D = b => { const [x, z] = this.pos(b.x, b.z, BUILD[b.t].size); return [x, z + BUILD[b.t].size / 2 + .2]; }; let best = D(L[0]); for (const b of L) { const q = D(b); if (Math.hypot(q[0] - a.x, q[1] - a.z) < Math.hypot(best[0] - a.x, best[1] - a.z)) best = q; } a.path = this.nav(a.x, a.z, ...best); a.st = 'back'; a.R.load.visible = true; } else { a.st = 'idle'; a.wait = .3; } } }
      else if (a.st === 'back') { a.v = .85; if (this.walk(a, dt, 2.2)) { a.R.load.visible = false; a.st = 'idle'; a.wait = .35; if (d.job === a.job && d.m === a.m) { const o = deliver(a.i), p = new T.Vector3(a.x, 1.4, a.z); if (App.view === 'village') { UI.float(p, a.job, o.n, o.full, o.big); o.ex.forEach(([k, n], q) => setTimeout(() => UI.float(p, k, n), 300 + q * 200)); if (o.up) { UI.toast(DWARFS[a.i].n + ' ist jetzt Stufe ' + d.l); this.fx.burst(a.x, 1, a.z, '#5ab8ff', 18, 4); } } } } }
    }
    if ((this.obT -= dt) < 0) { this.obT = 45; this.spawnOb(); }
  },
  update(dt, t) {
    this.syncDwarfs(); this.sim(dt);
    for (const a of this.ag) { a.R.root.position.set(a.x, 0, a.z); a.R.root.rotation.y = a.r; pose(a.R, { t: a.t, v: a.v || 0, atk: -1, work: a.st === 'work' ? (JOBS[a.job] ? JOBS[a.job].m[a.m].an : 'chop') : null }); }
    const h = this.hero; h.v = 0; if (h.path && h.path.length) { h.v = 1; if (this.walk(h, dt, 4.2) && h.goal) h.busy = .9; } else if (h.busy > 0) { h.busy -= dt; if (h.goal) this.turn(h, Math.atan2(h.goal.position.x - h.x, h.goal.position.z - h.z), dt); if (h.busy <= 0) { const g = h.goal; h.goal = null; if (g) this.collect(g); } }
    this.heroR.root.position.set(h.x, 0, h.z); this.heroR.root.rotation.y = h.r; pose(this.heroR, { t, v: h.v, atk: -1, work: h.busy > 0 ? 'pick' : null });
    for (const id in this.bm) { const g = this.bm[id], u = g.userData; if (u.pop > 0) { u.pop -= dt * 3; const k = 1 + Math.sin(Math.max(0, u.pop) * 6) * .08 * Math.max(0, u.pop); g.scale.set(1 / k, k, 1 / k); } if (u.turret && !u.b.up) u.turret.rotation.y = Math.sin(t * .4 + id * 2) * .8; if (u.smoke && u.b.l && Math.random() < dt * 2.2) this.fx.smoke(g.position.x + u.smoke[0], u.smoke[1], g.position.z + u.smoke[2]); }
    if (this.sel) { const g = this.bm[this.sel.id]; this.selT += dt; const k = 1 + Math.sin(this.selT * 5) * .015; g && g.scale.setScalar(k); }
    this.foam.forEach((f, i) => { const z = ((f.userData.o * 5.3 + t * 1.6) % 48) - 24; f.position.set(this.rx(z) + Math.sin(i * 9) * .9, .04, z); f.scale.set(1, 1, .35); });
    this.fx.update(dt); this.setCam();
  },
  setCam() { const c = this.cam, a = innerWidth / innerHeight, d = c.d * (a < 1 ? 1.25 : 1); this.camera.aspect = a; this.camera.updateProjectionMatrix(); this.camera.position.set(c.x + d * .46, d * .8, c.z + d * .46); this.camera.lookAt(c.x, 0, c.z); this.sun.position.set(c.x - 14, 26, c.z + 8); this.sun.target.position.set(c.x, 0, c.z); },
  focus(b) { const [x, z] = this.pos(b.x, b.z, BUILD[b.t].size); this.cam.x = x; this.cam.z = z; },

  /* ---------- Eingabe ---------- */
  ray(e) { const r = this._r || (this._r = new T.Raycaster()); r.setFromCamera(new T.Vector2(e.x / innerWidth * 2 - 1, 1 - e.y / innerHeight * 2), this.camera); return r; },
  gp(e) { const q = this.ray(e).ray, k = -q.origin.y / q.direction.y; return [q.origin.x + q.direction.x * k, q.origin.z + q.direction.z * k]; },
  ptr: new Map(),
  down(e) { this.ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); this.camera.updateMatrixWorld(); if (this.ptr.size === 1) { this.moved = 0; this.grab = this.gp({ x: e.clientX, y: e.clientY }); const p = this.place; this.dragG = false; if (p) { const [x, z] = this.pos(p.x, p.z, p.sz), k = p.sz / 2 + .9; if (Math.abs(this.grab[0] - x) < k && Math.abs(this.grab[1] - z) < k) this.dragG = [this.grab[0] - x, this.grab[1] - z]; } } else this.pinch = null; },
  move(e) {
    const o = this.ptr.get(e.pointerId); if (!o) return; const n = { x: e.clientX, y: e.clientY }; this.moved += Math.hypot(n.x - o.x, n.y - o.y); this.ptr.set(e.pointerId, n);
    if (this.ptr.size === 2) { const [a, b] = [...this.ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (this.pinch) this.zoom(this.pinch / d); this.pinch = d; this.moved = 99; return; }
    if (this.moved < 7) return; const g = this.gp(n);
    if (this.dragG) { const p = this.place, x = Math.round(g[0] - this.dragG[0] + HALF - p.sz / 2), z = Math.round(g[1] - this.dragG[1] + HALF - p.sz / 2); p.x = Math.max(0, Math.min(GRID - p.sz, x)); p.z = Math.max(0, Math.min(GRID - p.sz, z)); this.showGhost(); return; }
    this.cam.x = Math.max(-13, Math.min(13, this.cam.x + this.grab[0] - g[0])); this.cam.z = Math.max(-13, Math.min(13, this.cam.z + this.grab[1] - g[1])); this.setCam(); this.camera.updateMatrixWorld();
  },
  up(e) { if (!this.ptr.delete(e.pointerId)) return; this.pinch = null; if (this.ptr.size === 1) this.grab = this.gp([...this.ptr.values()][0]); if (this.moved < 9 && e.type === 'pointerup') this.tap({ x: e.clientX, y: e.clientY }); },
  zoom(k) { this.cam.d = Math.max(13, Math.min(44, this.cam.d * k)); },
  tap(e) {
    if (this.place) { const p = this.place, g = this.gp(e), x = Math.round(g[0] + HALF - p.sz / 2), z = Math.round(g[1] + HALF - p.sz / 2); p.x = Math.max(0, Math.min(GRID - p.sz, x)); p.z = Math.max(0, Math.min(GRID - p.sz, z)); return this.showGhost(); }
    const r = this.ray(e), H = r.intersectObjects([...Object.values(this.bm), ...this.om, ...this.ag.map(a => a.R.root), this.heroR.root], true)[0], g = this.gp(e);
    let o = H && H.object; while (o && o.parent !== this.scene) o = o.parent;
    if (!o) o = this.om.find(m => Math.hypot(m.position.x - g[0], m.position.z - g[1]) < .9);
    if (o) { const a = this.ag.find(a => a.R.root === o); if (a) { sfx('tap'); return UI.open('zwerge', a.i); } if (o === this.heroR.root) { sfx('tap'); return UI.go('hero'); }
      if (o.userData.ob) { const p = o.position; this.hero.path = this.nav(this.hero.x, this.hero.z, p.x + .5, p.z + .6); this.hero.goal = o; this.hero.busy = 0; this.select(null); return sfx('tap'); }
      if (o.userData.b) { sfx('tap'); return this.select(o.userData.b); } }
    this.select(null); if (Math.abs(g[0]) < 15 && Math.abs(g[1]) < 15) { this.hero.path = this.nav(this.hero.x, this.hero.z, ...g); this.hero.goal = null; this.hero.busy = 0; this.fx.burst(g[0], .1, g[1], '#fff', 5, 2); }
  }
};

/* Teilchen: ein einziges Instanz-Netz pro Szene */
class Fx {
  constructor(scene, n = 260) { this.n = n; this.i = 0; this.p = Array.from({ length: n }, () => ({ l: 0 })); this.m = new T.InstancedMesh(new T.IcosahedronGeometry(.12, 0), new T.MeshBasicMaterial(), n); this.m.frustumCulled = false; const c = new T.Color(1, 1, 1); for (let k = 0; k < n; k++) this.m.setColorAt(k, c); scene.add(this.m); this.o = new T.Object3D(); }
  put(x, y, z, c, vx, vy, vz, l, s, g) { const k = this.i = (this.i + 1) % this.n; Object.assign(this.p[k], { x, y, z, vx, vy, vz, l, m: l, s, g }); this.m.setColorAt(k, _c.set(c)); this.m.instanceColor.needsUpdate = true; }
  burst(x, y, z, c, n, sp) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, q = sp * (.3 + Math.random() * .7); this.put(x, y, z, c, Math.cos(a) * q * .6, q * .9, Math.sin(a) * q * .6, .4 + Math.random() * .5, .6 + Math.random() * .9, 13); } }
  smoke(x, y, z) { this.put(x, y, z, '#e8e8ee', .25, .8, .1, 2.2, 1.5, 0); }
  update(dt) { for (let k = 0; k < this.n; k++) { const p = this.p[k], o = this.o; if (p.l > 0) { p.l -= dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < .05) { p.y = .05; p.vy *= -.4; } o.position.set(p.x, p.y, p.z); o.rotation.set(p.x * 3, p.l * 6, 0); o.scale.setScalar(Math.max(0, p.s * Math.min(1, p.l / p.m * 1.6))); } else o.scale.setScalar(0); o.updateMatrix(); this.m.setMatrixAt(k, o.matrix); } this.m.instanceMatrix.needsUpdate = true; }
}

/* ---------- Garderobe: Schneewittchen zum Drehen ---------- */
const Wardrobe = {
  rot: .35, z: 1, tab: 'waffe',
  init() {
    const s = this.scene = new T.Scene(); s.background = new T.Color('#5b2a4e'); s.add(new T.HemisphereLight(0xffeedd, 0x7a4a6a, 2.1)); const d = new T.DirectionalLight(0xffe6c0, 3); d.position.set(-3, 6, 5); d.castShadow = true; d.shadow.mapSize.set(1024, 1024); Object.assign(d.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 }); d.shadow.bias = -.001; s.add(d); const k = new T.DirectionalLight(0x9ab8ff, 1.6); k.position.set(4, 3, -4); s.add(k);
    const b = new Build(); b.add(cyl(1.25, 1.4, .24, 32), '#8a5526', 0, -.12, 0); b.add(cyl(1.1, 1.1, .05, 32), '#c81e33', 0, .01, 0, { ao: 0 }); b.add(tor(1.12, .05), '#ffd24a', 0, .02, 0, { rx: 1.57, mat: 'metal' });
    b.add(cyl(9, 9, .1, 40), '#7a4a34', 0, -.3, 0, { ao: 0 }); for (let i = -9; i < 10; i++) b.add(box(.03, .02, 16, .005), '#5c3424', i * .8, -.24, 0);
    b.add(box(16, 9, .3, .05), '#8a4a68', 0, 4, -4.4, { ao: .3 }); for (let i = -8; i < 9; i++) b.add(box(.1, 9, .1, .03), '#a05c7c', i * .95, 4, -4.2);
    b.add(box(1.9, 3.6, .2, .4), '#ffd24a', -2.6, 1.8, -3.6, { mat: 'metal' }); b.add(box(1.6, 3.3, .22, .35), '#bfe6f5', -2.6, 1.8, -3.58); b.add(box(.18, 3, .25, .05), '#e6f8ff', -2.95, 1.8, -3.57, { rz: -.25 });
    b.add(box(2.1, 3.3, 1, .08), '#8a5526', 2.8, 1.4, -3.4); for (const q of [-.5, .5]) { b.add(box(.92, 2.8, .1, .06), '#b5733a', 2.8 + q, 1.4, -2.88); b.add(sph(.07), '#ffd24a', 2.8 + q * .25, 1.4, -2.8, { mat: 'metal' }); }
    treeInto(b, 'apfel', -4.6, -3, 1.1); this.scene.add(b.mesh()); this.fx = new Fx(s, 60); this.camera = new T.PerspectiveCamera(32, 1, .1, 40); this.rebuild();
  },
  rebuild() { if (this.R) Village.drop.call(this, this.R.root); this.R = heroRig(S.h.eq, S.h.dye); this.scene.add(this.R.root); this.pop = 1; },
  update(dt, t) {
    if (!this.drag) this.rot += this.sp || 0; this.sp = (this.sp || 0) * .92; this.pop = Math.max(0, this.pop - dt * 2.5); pose(this.R, { t, v: 0, atk: -1 }); this.R.armR.rotation.x = -.3; this.R.root.rotation.y = this.rot + this.pop * this.pop * 3; this.R.root.scale.setScalar(1 + Math.sin(this.pop * 3.1) * .06);
    const W = innerWidth, H = innerHeight, wide = W > 760, pw = Math.min(480, W * .5), hh = H * .5, c = this.camera, vw = wide ? W - pw : W, vh = wide ? H : hh; c.aspect = vw / vh; c.fov = 32; c.setViewOffset(vw, vh, 0, wide ? 0 : -34, W, H); c.position.set(0, 1.55, Math.max(6.4, 3.4 / c.aspect) * this.z); c.lookAt(0, 1.12, 0); this.fx.update(dt);
  },
  down(e) { this.drag = { x: e.clientX }; }, move(e) { if (this.drag) { this.sp = (e.clientX - this.drag.x) * .011; this.rot += this.sp; this.drag.x = e.clientX; } }, up() { this.drag = null; }, zoom(k) { this.z = Math.max(.55, Math.min(1.25, this.z * k)); }
};
