'use strict';
/* Start, Spielschleife und Eingabe */
const App = {
  view: 'village', calm: matchMedia('(prefers-reduced-motion: reduce)').matches,
  scenes: { village: Village, hero: Wardrobe, battle: Battle },
  setView(v) { this.view = v; Village.ptr.clear(); Battle.joy = null; UI.joy(null); },
  boot() {
    const cv = $('#gl'); try { this.r = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); } catch (e) { $('#load').innerHTML = '<p>Dieses Spiel braucht WebGL. Bitte öffne es in einem aktuellen Browser oder schalte die Hardwarebeschleunigung ein.</p>'; return; }
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = T.PCFSoftShadowMap; this.pr = Math.min(devicePixelRatio || 1, 2); this.size(); addEventListener('resize', () => this.size());
    loadState(); const gap = (Date.now() - S.t) / 1000, got = S.intro && gap > 60 ? offline(gap) : null;
    Village.init(); Wardrobe.init(); Battle.init(); UI.init(); document.body.dataset.v = 'village'; this.input(cv);
    if (!S.intro) UI.intro(); else if (got && Object.keys(got).length) UI.open('away', got);
    setInterval(() => { if (this.view !== 'battle') save(); }, 5000); addEventListener('pagehide', save);
    document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); this.hid = Date.now(); Battle.keys = {}; Battle.auto = false; } else if (this.hid) { const s = (Date.now() - this.hid) / 1000; this.hid = 0; if (s > 20 && this.view !== 'battle') { const g = offline(s); S.b.forEach(b => Village.refresh(b)); if (s > 120 && Object.keys(g).length && !UI.panel) UI.open('away', g); } } });
    window.claude?.hot?.snapshot?.(() => ({ save: S }));
    $('#load').remove(); let last = performance.now(), slow = 0; const loop = n => { requestAnimationFrame(loop); const raw = (n - last) / 1000; last = n; const dt = Math.min(.05, raw); if (raw < .5) { slow = slow * .97 + raw * .03; if (slow > .036 && this.pr > .8 && n > 6000) { this.pr = Math.max(.8, this.pr * .8); this.size(); slow = .02; } } this.frame(dt, n / 1000); }; requestAnimationFrame(loop);
  },
  frame(dt, t) { const s = this.scenes[this.view]; tickState(dt); if (this.view !== 'village') { Village.syncDwarfs(); Village.sim(dt); } if (!(this.view === 'battle' && UI.panel && Battle.state === 'run')) s.update(dt, t); this.r.render(s.scene, s.camera); UI.tickFloats(dt, s.camera); UI.tickBars(s.camera); if ((this.ut = (this.ut || 0) + dt) > .25) { this.ut = 0; UI.refresh(); } musicTick(this.view === 'battle'); },
  size() { this.r.setPixelRatio(this.pr); this.r.setSize(innerWidth, innerHeight, false); },
  restart() { for (const id in Village.bm) Village.drop(Village.bm[id]); Village.bm = {}; Village.om.forEach(m => Village.drop(m)); Village.om = []; Village.ag.forEach(a => Village.drop(a.R.root)); Village.ag = []; S.b.forEach(b => Village.refresh(b)); S.ob.forEach(o => Village.addOb(o)); Village.syncDwarfs(); UI.go('village'); save(); },
  input(cv) {
    const s = () => this.scenes[this.view]; cv.addEventListener('pointerdown', e => { audioStart(); try { cv.setPointerCapture(e.pointerId); } catch (x) {} s().down(e); }); cv.addEventListener('pointermove', e => s().move(e)); for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, e => s().up(e)); cv.addEventListener('wheel', e => { e.preventDefault(); s().zoom(e.deltaY > 0 ? 1.09 : .92); }, { passive: false }); document.addEventListener('contextmenu', e => e.target.closest('textarea') || e.preventDefault());
    const sk = $('#sk'); sk.addEventListener('pointerdown', e => { const b = e.target.closest('[data-s]'); if (!b || b.disabled) return; e.preventDefault(); audioStart(); const k = b.dataset.s; if (k === 'a') { Battle.auto = true; try { sk.setPointerCapture(e.pointerId); } catch (x) {} Battle.aid = e.pointerId; } else if (k === 'd') Battle.dodge(); else if (k === 'p') Battle.potion(); else Battle.skill(+k); }); for (const t of ['pointerup', 'pointercancel']) sk.addEventListener(t, e => { if (e.pointerId === Battle.aid) Battle.auto = false; });
    addEventListener('keydown', e => { if (e.target.closest && e.target.closest('textarea')) return; if (e.code === 'Escape') { if (Village.place) Village.cancelPlace(); else if (UI.panel && !['dialog', 'result'].includes(UI.panel)) UI.close(); else if (this.view === 'hero') UI.go('village'); return; } if (this.view !== 'battle') return; const B = Battle; if (UI.panel) return; if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); B.keys[e.code] = true; if (e.repeat) return; if (e.code === 'Space' || e.code === 'KeyJ') B.auto = true; if (e.code.startsWith('Shift') || e.code === 'KeyK') B.dodge(); if (e.code === 'KeyQ') B.potion(); const m = /^Digit([1-4])$/.exec(e.code); if (m) B.skill(m[1] - 1); });
    addEventListener('keyup', e => { Battle.keys[e.code] = false; if (e.code === 'Space' || e.code === 'KeyJ') Battle.auto = false; }); addEventListener('blur', () => { Battle.keys = {}; Battle.auto = false; });
  }
};
setTimeout(() => App.boot(), 30);
