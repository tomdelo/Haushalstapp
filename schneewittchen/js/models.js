'use strict';
/* 3D-Baukasten: alle Figuren und Gebäude entstehen aus runden Grundformen.
   Pro Bauteil wird alles zu einem Netz verschmolzen, damit es auch auf dem Handy flüssig läuft. */
const T = THREE;
const MATS = {
  base: new T.MeshLambertMaterial({ vertexColors: true }),
  metal: new T.MeshPhongMaterial({ vertexColors: true, shininess: 70, specular: 0x999999 }),
  glow: new T.MeshBasicMaterial({ vertexColors: true })
};
const _c = new T.Color(), _m = new T.Matrix4(), _n3 = new T.Matrix3(), _v = new T.Vector3(), _q = new T.Quaternion(), _e = new T.Euler();

class Build {
  constructor() { this.p = { base: [], metal: [], glow: [] }; }
  /* o: rx ry rz Drehung, s oder sx sy sz Skalierung, mat Materialtopf, ao Schattierung aus */
  add(g, color, x = 0, y = 0, z = 0, o = {}) {
    const s = o.s || 1;
    _m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(o.rx || 0, o.ry || 0, o.rz || 0)), new T.Vector3((o.sx || 1) * s, (o.sy || 1) * s, (o.sz || 1) * s));
    if (this.pre) _m.premultiply(this.pre);
    this.p[o.mat || 'base'].push({ g, c: new T.Color(color), m: _m.clone(), ao: o.ao === undefined ? .3 : o.ao });
    return this;
  }
  mesh(mats = MATS, cast = true) {
    const grp = new T.Group();
    for (const k in this.p) {
      const L = this.p[k]; if (!L.length) continue;
      let nv = 0, ni = 0;
      for (const q of L) { const c = q.g.attributes.position.count; nv += c; ni += q.g.index ? q.g.index.count : c; }
      const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), K = new Float32Array(nv * 3), I = new Uint32Array(ni);
      let o = 0, io = 0;
      for (const q of L) {
        const gp = q.g.attributes.position, gn = q.g.attributes.normal, ct = gp.count;
        _n3.getNormalMatrix(q.m);
        let lo = 1e9, hi = -1e9;
        for (let i = 0; i < ct; i++) {
          _v.fromBufferAttribute(gp, i).applyMatrix4(q.m);
          P[(o + i) * 3] = _v.x; P[(o + i) * 3 + 1] = _v.y; P[(o + i) * 3 + 2] = _v.z;
          if (_v.y < lo) lo = _v.y; if (_v.y > hi) hi = _v.y;
          _v.fromBufferAttribute(gn, i).applyMatrix3(_n3).normalize();
          N[(o + i) * 3] = _v.x; N[(o + i) * 3 + 1] = _v.y; N[(o + i) * 3 + 2] = _v.z;
        }
        const h = hi - lo || 1, ao = k === 'glow' ? 0 : q.ao;
        for (let i = 0; i < ct; i++) {
          const f = 1 - ao + ao * 1.25 * ((P[(o + i) * 3 + 1] - lo) / h);
          K[(o + i) * 3] = q.c.r * f; K[(o + i) * 3 + 1] = q.c.g * f; K[(o + i) * 3 + 2] = q.c.b * f;
        }
        const ix = q.g.index, cn = ix ? ix.count : ct;
        for (let i = 0; i < cn; i++) I[io + i] = o + (ix ? ix.getX(i) : i);
        o += ct; io += cn;
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(P, 3));
      g.setAttribute('normal', new T.BufferAttribute(N, 3));
      g.setAttribute('color', new T.BufferAttribute(K, 3));
      g.setIndex(new T.BufferAttribute(I, 1));
      const me = new T.Mesh(g, mats[k]);
      me.castShadow = cast && k !== 'glow'; me.receiveShadow = k !== 'glow';
      grp.add(me);
    }
    return grp;
  }
}

/* ---------- Grundformen, zwischengespeichert ---------- */
const _gc = {};
const memo = (k, f) => _gc[k] || (_gc[k] = f());
const sph = (r, a = 14, b = 10) => memo('s' + [r, a, b], () => new T.SphereGeometry(r, a, b));
const cyl = (a, b, h, n = 14) => memo('c' + [a, b, h, n], () => new T.CylinderGeometry(a, b, h, n));
const cone = (r, h, n = 14) => memo('k' + [r, h, n], () => new T.ConeGeometry(r, h, n));
const tor = (r, t, arc = Math.PI * 2) => memo('t' + [r, t, arc], () => new T.TorusGeometry(r, t, 8, 22, arc));
const ico = (r, d = 0) => memo('i' + [r, d], () => new T.IcosahedronGeometry(r, d));
/* Profil immer von unten nach oben, sonst zeigen die Flächen nach innen */
const lathe = pts => memo('l' + pts, () => new T.LatheGeometry((pts[0][1] > pts[pts.length - 1][1] ? [...pts].reverse() : pts).map(p => new T.Vector2(p[0], p[1])), 20));
const box = (w, h, d, r = .06) => memo('b' + [w, h, d, r], () => {
  r = Math.min(r, w / 2, h / 2, d / 2) * .999;
  const g = new T.BoxGeometry(w, h, d, 5, 5, 5), p = g.attributes.position, n = g.attributes.normal, H = [w / 2, h / 2, d / 2], v = [0, 0, 0], q = [0, 0, 0];
  for (let i = 0; i < p.count; i++) {
    const a = [p.getX(i), p.getY(i), p.getZ(i)]; let l = 0;
    for (let k = 0; k < 3; k++) {
      const u = Math.round((a[k] / (2 * H[k]) + .5) * 5), hk = H[k];
      v[k] = [-hk, -hk + r * .35, -hk + r, hk - r, hk - r * .35, hk][u];
      q[k] = Math.max(-hk + r, Math.min(hk - r, v[k])); l += (v[k] - q[k]) ** 2;
    }
    l = Math.sqrt(l) || 1; const d3 = v.map((x, k) => (x - q[k]) / l);
    n.setXYZ(i, ...d3); p.setXYZ(i, ...q.map((x, k) => x + d3[k] * r));
  }
  return g;
});
const prism = (w, h, d) => memo('p' + [w, h, d], () => {
  const s = new T.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath();
  const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2); return g;
});
const blade = (w, l, t) => memo('bl' + [w, l, t], () => {
  const s = new T.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w * .42, l * .8); s.lineTo(0, l); s.lineTo(-w * .42, l * .8); s.closePath();
  const g = new T.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelSize: w * .12, bevelThickness: t * .5, bevelSegments: 1 }); g.translate(0, 0, -t / 2); return g;
});
const heart = memo('leaf', () => { const g = new T.SphereGeometry(1, 8, 6); return g; });
const shade = (c, f) => '#' + new T.Color(c).multiplyScalar(f).getHexString();
const rnd = seed => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

/* ---------- Bauteile ---------- */
/* Satteldach aus überlappenden Schindelreihen */
function roof(b, w, h, d, y, col, x = 0, z = 0) {
  b.add(prism(w * .92, h * .94, d * .86), '#e9d2a2', x, y, z);
  const L = Math.hypot(w / 2, h), a = Math.atan2(h, w / 2), n = 4;
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
    const t = (i + .5) / n;
    b.add(box(L / n * 1.32, .13, d * 1.04 - (i % 2) * .05, .05), shade(col, i % 2 ? .86 : 1), x + s * (w / 2) * (1 - t) * 1.05, y + h * t + .05, z, { rz: -s * a + s * .1, ao: .15 });
  }
  b.add(box(.2, .18, d * 1.1, .07), shade(col, .7), x, y + h + .06, z);
}
function windowAt(b, x, y, z, ry = 0, s = 1) {
  const f = Math.sin(ry), c = Math.cos(ry);
  b.add(box(.36 * s, .4 * s, .1, .04), '#6b3f1d', x, y, z, { ry });
  b.add(box(.25 * s, .29 * s, .1, .03), '#ffe38a', x + f * .025, y, z + c * .025, { ry, mat: 'glow' });
  b.add(box(.035, .3 * s, .1, .01), '#6b3f1d', x + f * .035, y, z + c * .035, { ry });
  b.add(box(.27 * s, .035, .1, .01), '#6b3f1d', x + f * .035, y, z + c * .035, { ry });
}
function door(b, x, y, z, h = .8) {
  b.add(cyl(h * .4, h * .4, .12, 20), '#5a3417', x, y + h * .55, z, { rx: Math.PI / 2 });
  b.add(box(h * .8, h * .6, .12, .03), '#5a3417', x, y + h * .28, z);
  b.add(cyl(h * .32, h * .32, .14, 20), '#b5682c', x, y + h * .55, z + .01, { rx: Math.PI / 2 });
  b.add(box(h * .64, h * .56, .14, .03), '#b5682c', x, y + h * .27, z + .01);
  b.add(sph(.045, 8, 6), '#ffd24a', x + h * .2, y + h * .45, z + .1, { mat: 'metal' });
}
function rockPile(b, r, x, z, n, c, s, y = 0) { for (let i = 0; i < n; i++) b.add(ico(s * (.6 + r() * .6)), shade(c, .85 + r() * .25), x + (r() - .5) * s * 2.2, y + s * .3, z + (r() - .5) * s * 2.2, { rx: r() * 3, ry: r() * 3 }); }
function crystal(b, x, y, z, s, c, rz = 0, rx = 0) { b.add(cyl(.12 * s, .16 * s, .6 * s, 6), c, x, y + .3 * s, z, { rz, rx, mat: 'metal' }); b.add(cone(.12 * s, .22 * s, 6), shade(c, 1.3), x - Math.sin(rz) * .41 * s, y + .3 * s + .41 * s * Math.cos(rz), z + Math.sin(rx) * .41 * s, { rz, rx, mat: 'metal' }); }
function mushroom(b, x, z, s, c = '#e0382f', y = 0) {
  b.add(cyl(.07 * s, .1 * s, .26 * s, 8), '#fff3dc', x, y + .13 * s, z);
  b.add(memo('mc', () => new T.SphereGeometry(1, 14, 7, 0, 7, 0, 1.6)), c, x, y + .22 * s, z, { sx: .24 * s, sy: .2 * s, sz: .24 * s });
  for (const [a, e] of [[0, .9], [2, .7], [4, 1]]) b.add(sph(.04, 6, 5), '#fff', x + Math.cos(a) * .15 * s, y + (.22 + .14 * e) * s, z + Math.sin(a) * .15 * s, { s });
}
function flowerBush(b, x, y, z, s, c) { b.add(ico(.3 * s, 1), '#3e9a35', x, y, z); for (let i = 0; i < 7; i++) { const a = i * 2.4, e = .3 + (i % 3) * .28; b.add(sph(.075 * s, 7, 5), c, x + Math.cos(a) * Math.cos(e) * .3 * s, y + Math.sin(e) * .3 * s, z + Math.sin(a) * Math.cos(e) * .3 * s); } }
function banner(b, x, y, z, c, h = 1.1) {
  b.add(cyl(.035, .035, h, 6), '#7a4a22', x, y + h / 2, z); b.add(sph(.06, 8, 6), '#ffd24a', x, y + h, z, { mat: 'metal' });
  b.add(box(.5, .3, .04, .02), c, x + .26, y + h - .22, z); b.add(box(.2, .1, .05, .02), '#fff', x + .24, y + h - .22, z);
}
function crate(b, x, z, s, y = 0) { b.add(box(s, s, s, .04), '#c58a4a', x, y + s / 2, z); b.add(box(s * 1.05, s * .16, s * 1.05, .02), '#8a5526', x, y + s * .88, z); b.add(box(s * 1.05, s * .16, s * 1.05, .02), '#8a5526', x, y + s * .12, z); }
function barrel(b, x, z, s = 1, y = 0) { b.add(lathe([[0, 0], [.17, 0], [.23, .22], [.17, .44], [0, .44]]), '#a8642c', x, y, z, { s }); for (const e of [.1, .34]) b.add(tor(.215, .02), '#59606e', x, y + e * s, z, { rx: Math.PI / 2, s, mat: 'metal' }); }
function log(b, x, y, z, l, r, ry = 0) { b.add(cyl(r, r, l, 10), '#8c5426', x, y, z, { rx: Math.PI / 2, rz: ry }); b.add(cyl(r * .8, r * .8, l * 1.02, 10), '#ecc587', x, y, z, { rx: Math.PI / 2, rz: ry }); }

function treeInto(b, kind, x = 0, z = 0, s = 1, tint = 1) {
  if (kind === 'tanne') {
    b.add(cyl(.12, .18, .6, 8), '#7a4a26', x, .3 * s, z, { s });
    [[.85, .95, .55], [.68, .85, 1.05], [.46, .8, 1.55]].forEach(([r, h, y], i) => b.add(cone(r, h, 9), shade(['#2c7a35', '#37913d', '#47a844'][i], tint), x, (y + h / 2 - .1) * s, z, { s, ry: i, ao: .45 }));
  } else {
    b.add(cyl(.11, .17, .8, 8), '#84512a', x, .4 * s, z, { s });
    const g = shade('#55b03a', tint);
    b.add(ico(.62, 1), g, x, 1.15 * s, z, { s }); b.add(ico(.42, 1), shade(g, 1.12), x + .38 * s, 1.0 * s, z + .16 * s, { s }); b.add(ico(.42, 1), shade(g, .9), x - .38 * s, .98 * s, z - .1 * s, { s }); b.add(ico(.38, 1), shade(g, 1.2), x + .05 * s, 1.55 * s, z, { s });
    if (kind === 'apfel') for (let i = 0; i < 9; i++) { const a = i * 2.4, e = -.3 + (i % 4) * .32; b.add(sph(.09, 8, 6), '#e2252b', x + Math.cos(a) * Math.cos(e) * .68 * s, (1.15 + Math.sin(e) * .6) * s, z + Math.sin(a) * Math.cos(e) * .68 * s, { s }); }
  }
}

/* ---------- Gebäude ---------- */
const ROOFC = ['#d2502e', '#c23b3b', '#3d74c9', '#7a49c2', '#e0a21c'];
function buildingModel(type, lv = 1) {
  const b = new Build(), r = rnd(type.length * 97 + 13), R = ROOFC[lv - 1], gold = lv >= 4;
  const extra = new T.Group();
  const sz = BUILD[type].size;
  if (sz > 1) b.add(cyl(sz * .47, sz * .5, .1, 28), '#c9a870', 0, .03, 0, { ao: 0 });
  if (type === 'haus') {
    b.add(box(3, .5, 2.6, .14), '#9aa3b0', 0, .3, 0);
    for (let i = 0; i < 14; i++) b.add(box(.42, .24, .12, .05), shade('#b5bec9', .85 + r() * .25), -1.35 + (i % 7) * .45, .2 + (i > 6 ? .24 : 0), 1.29);
    b.add(box(2.7, 1.25, 2.3, .1), '#fbeccb', 0, 1.1, 0);
    for (const x of [-1.3, -.45, .45, 1.3]) for (const z of [-1.13, 1.13]) b.add(box(.15, 1.25, .12, .03), '#7b4820', x, 1.1, z);
    for (const z of [-1.14, 1.14]) { b.add(box(2.75, .14, .12, .03), '#7b4820', 0, 1.65, z); b.add(box(2.75, .12, .12, .03), '#7b4820', 0, .62, z); }
    for (const x of [-1.34, 1.34]) { b.add(box(.12, .14, 2.3, .03), '#7b4820', x, 1.65, 0); b.add(box(.12, 1.2, .14, .03), '#7b4820', x, 1.1, 0); windowAt(b, x * 1.01, 1.15, .6, Math.sign(x) * Math.PI / 2); windowAt(b, x * 1.01, 1.15, -.6, Math.sign(x) * Math.PI / 2); }
    roof(b, 3.6, 1.6, 2.9, 1.65, R);
    door(b, 0, .35, 1.2, 1); windowAt(b, -.88, 1.2, 1.17); windowAt(b, .88, 1.2, 1.17); windowAt(b, 0, 2.2, 1.22, 0, .9);
    b.add(box(.45, 1.3, .45, .06), '#8f98a5', 1, 2.9, -.5); b.add(box(.56, .16, .56, .05), '#6d7683', 1, 3.55, -.5);
    b.add(box(.9, .16, .5, .06), '#a8b0bb', 0, .12, 1.65);
    if (lv >= 2) { b.add(cyl(.55, .62, 2.3, 14), '#f3e0b8', -1.55, 1.25, -.7); b.add(cyl(.66, .7, .5, 14), '#9aa3b0', -1.55, .3, -.7); b.add(cone(.85, 1.3, 14), shade(R, .92), -1.55, 3, -.7); windowAt(b, -1.55, 1.7, -.13); b.add(sph(.09), '#ffd24a', -1.55, 3.68, -.7, { mat: 'metal' }); }
    if (lv >= 3) { banner(b, .1, 3.2, 1.2, '#c81e33', 1); flowerBush(b, 1.35, .3, 1.5, 1, '#ff5c7d'); flowerBush(b, -1.35, .3, 1.5, 1, '#ffd84a'); }
    if (gold) { b.add(box(.26, .2, 3.2, .07), '#ffd24a', 0, 3.36, 0, { mat: 'metal' }); for (const x of [-1.35, 1.35]) b.add(box(.2, 1.3, .2, .05), '#ffd24a', x, 1.1, 1.15, { mat: 'metal' }); }
    if (lv >= 5) { b.add(cyl(.42, .48, 1.6, 14), '#f3e0b8', 1.6, .95, .95); b.add(cone(.68, 1.1, 14), R, 1.6, 2.25, .95); banner(b, 1.6, 2.7, .95, '#7a49c2', .8); }
    mushroom(b, -1.75, 1.2, 1.2); mushroom(b, -1.55, 1.5, .8); extra.userData.smoke = [1, 3.75, -.5];
  } else if (type === 'lager') {
    b.add(box(2, 1, 1.7, .08), '#c98d4e', 0, .6, -.15);
    for (let i = 0; i < 6; i++) b.add(box(.06, 1, 1.74, .02), '#99622c', -.85 + i * .34, .6, -.15);
    roof(b, 2.6, .9, 2.1, 1.05, R, 0, -.15);
    b.add(box(.95, .85, .1, .04), '#6b3f1d', 0, .5, .72); b.add(box(.8, .72, .12, .03), '#e2b06d', 0, .48, .73); b.add(box(1, .1, .14, .02), '#8a5526', 0, .5, .75, { rz: .7 });
    crate(b, -.95, .95, .45); crate(b, -.5, 1.05, .34); barrel(b, .85, .95); barrel(b, 1.15, .6, .9);
    for (let i = 1; i < lv; i++) i % 2 ? crate(b, -1.1 + i * .1, .5, .36, .45 * (i > 2)) : barrel(b, .8, .95, .8, .44);
    if (gold) b.add(ico(.22, 1), '#ffd24a', .1, .2, 1.15, { mat: 'metal' });
  } else if (type === 'saege') {
    for (const [x, z] of [[-.9, -.9], [.6, -.9], [-.9, .3], [.6, .3]]) b.add(cyl(.09, .1, 1.2, 8), '#7a4a22', x, .6, z);
    b.add(box(1.4, .9, .1, .04), '#b57a3e', -.15, .55, -.9); roof(b, 2, .75, 1.7, 1.1, R, -.15, -.3);
    [[-.55, .16], [-.2, .16], [.15, .16], [-.38, .44], [-.02, .44], [-.2, .72]].slice(0, 2 + lv).forEach(([x, y]) => log(b, x + .1, y, -.25, 1.1, .16));
    b.add(cyl(.3, .36, .3, 12), '#8c5426', .95, .2, .85); b.add(cyl(.27, .27, .02, 12), '#ecc587', .95, .36, .85);
    b.pre = new T.Matrix4().makeRotationZ(-.5).setPosition(.85, .32, .85); toolInto(b, 'axt', 1.5); b.pre = null;
    log(b, -.6, .16, 1, 1, .16, 1.4); if (gold) banner(b, 1.1, 0, -.9, '#2f8f3a', 1.7);
  } else if (type === 'bruch') {
    rockPile(b, r, -.4, -.5, 6, '#96a0ae', .62); rockPile(b, r, -.5, -.6, 4, '#b4bdc8', .5, .6); if (lv > 2) rockPile(b, r, -.5, -.7, 3, '#cdd5de', .36, 1.1);
    for (let i = 0; i < 2 + lv; i++) b.add(box(.36, .26, .3, .04), shade('#c6cfd9', .9 + r() * .2), .55 + (i % 3) * .3 - .1, .18 + ((i / 3) | 0) * .27, .75 - (i % 2) * .05);
    b.add(cyl(.05, .06, 1.7, 8), '#7a4a22', .85, .9, -.5); b.add(cyl(.045, .045, 1.3, 8), '#8a5526', .45, 1.6, -.2, { rz: 1.2, ry: .5 }); b.add(cyl(.015, .015, .6, 6), '#e8d9b0', -.05, 1.55, .05); b.add(box(.3, .24, .26, .04), '#c6cfd9', -.05, 1.2, .05);
    if (gold) { b.add(ico(.2, 1), '#ffd24a', -.7, .5, .4, { mat: 'metal' }); banner(b, -1.1, 0, .7, '#4a6fd0'); }
  } else if (type === 'garten') {
    b.add(box(2.6, .1, 2.6, .05), '#7a4d28', 0, .08, 0);
    [[-.7, -.7], [.7, -.7], [-.7, .55], [.75, .5], [0, -.05]].slice(0, Math.min(5, 1 + lv)).forEach(([x, z], i) => treeInto(b, 'apfel', x, z, .8 + lv * .04, 1 - i * .03));
    for (let i = -2; i < 3; i++) { for (const s of [-1, 1]) { b.add(box(.1, .42, .1, .03), '#fff4dd', i * .6, .25, s * 1.3); b.add(box(.1, .42, .1, .03), '#fff4dd', s * 1.3, .25, i * .6); } }
    for (const s of [-1, 1]) { b.add(box(2.6, .07, .05, .02), '#f0dfbd', 0, .32, s * 1.3); b.add(box(.05, .07, 2.6, .02), '#f0dfbd', s * 1.3, .32, 0); }
    b.add(cyl(.26, .2, .26, 12), '#c58a4a', 0, .24, .95); for (let i = 0; i < 6; i++) b.add(sph(.09, 8, 6), '#e2252b', Math.cos(i) * .13, .4, .95 + Math.sin(i) * .13);
  } else if (type === 'mine' || type === 'stollen') {
    const g = type === 'mine', c = g ? '#8b7a68' : '#66708f';
    b.add(ico(1.15, 1), c, 0, .45, -.35, { sy: 1.15, sx: 1.05 }); rockPile(b, r, -.8, -.2, 4, c, .5); rockPile(b, r, .85, -.4, 4, c, .5); rockPile(b, r, 0, -.5, 3, shade(c, 1.2), .5, 1.1);
    b.add(cyl(.52, .52, .3, 18), '#1d1720', 0, .6, .62, { rx: Math.PI / 2 }); b.add(box(1.04, .6, .3, .02), '#1d1720', 0, .32, .62);
    b.add(box(.18, 1.15, .22, .04), '#8a5526', -.6, .58, .75); b.add(box(.18, 1.15, .22, .04), '#8a5526', .6, .58, .75); b.add(box(1.6, .2, .28, .05), '#a0662e', 0, 1.2, .75);
    for (const x of [-.18, .18]) b.add(box(.05, .05, .9, .01), '#59606e', x, .11, 1.05, { mat: 'metal' }); for (let i = 0; i < 4; i++) b.add(box(.55, .04, .1, .01), '#7a4a22', 0, .09, .75 + i * .22);
    b.add(box(.5, .3, .42, .06), '#59606e', 0, .34, 1.2, { mat: 'metal' });
    if (g) { for (let i = 0; i < 6; i++) b.add(ico(.11, 1), '#ffcf33', (r() - .5) * .34, .52, 1.2 + (r() - .5) * .26, { mat: 'metal' }); for (let i = 0; i < 2 + lv; i++) b.add(ico(.13), '#ffcf33', -.9 + i * .36, .7 + (i % 3) * .38, .32 - (i % 2) * .05, { mat: 'metal' }); }
    else { const cs = ['#35d6c0', '#c05cf0', '#4a9cff', '#ff5c9c']; for (let i = 0; i < 3 + lv; i++) crystal(b, -1 + i * .3, .5 + (i % 3) * .45, .15 - (i % 2) * .3, .8 + (i % 3) * .22, cs[i % 4], (3 - i) * .16, .25); for (let i = 0; i < 3; i++) b.add(ico(.12), cs[i], (i - 1) * .14, .54, 1.2, { mat: 'metal' }); }
    b.add(sph(.1), '#ffd76a', -.6, 1.02, .95, { mat: 'glow' });
  } else if (type === 'schmiede') {
    b.add(box(1.9, 1.05, 1.5, .1), '#8d96a3', -.15, .6, -.3); for (let i = 0; i < 9; i++) b.add(box(.36, .2, .1, .05), shade('#a7b0bc', .85 + r() * .3), -.95 + (i % 5) * .4, .3 + ((i / 5) | 0) * .55, .46);
    roof(b, 2.4, .85, 1.8, 1.08, lv > 2 ? R : '#4e586a', -.15, -.3);
    b.add(cyl(.27, .38, 1.9, 12), '#77808d', .95, .95, -.65); b.add(tor(.29, .06), '#4b5361', .95, 1.9, -.65, { rx: Math.PI / 2 }); b.add(cyl(.2, .2, .06, 12), '#ff8a1e', .95, 1.9, -.65, { mat: 'glow' });
    b.add(cyl(.34, .34, .12, 18), '#2a1a14', -.3, .55, .47, { rx: Math.PI / 2 }); b.add(cyl(.26, .26, .13, 18), '#ff9a2a', -.3, .5, .48, { rx: Math.PI / 2, mat: 'glow' }); b.add(cyl(.14, .14, .14, 18), '#ffe27a', -.3, .46, .49, { rx: Math.PI / 2, mat: 'glow' });
    b.add(cyl(.22, .26, .3, 10), '#8c5426', .55, .2, .95); b.add(box(.5, .16, .24, .05), '#4b5361', .55, .46, .95, { mat: 'metal' }); b.add(cone(.09, .28, 8), '#4b5361', .9, .47, .95, { rz: -Math.PI / 2, mat: 'metal' }); b.add(box(.26, .14, .2, .03), '#4b5361', .55, .36, .95, { mat: 'metal' });
    if (lv > 1) { b.add(blade(.13, .7, .03), '#dfe7ef', -1.05, .25, .75, { rz: .25, mat: 'metal' }); } if (lv > 2) { b.add(cyl(.27, .27, .06, 16), '#c81e33', .35, .85, .5, { rx: Math.PI / 2 }); b.add(sph(.08), '#ffd24a', .35, .85, .55, { mat: 'metal' }); }
    if (gold) banner(b, -1.15, 0, .2, '#e86b1c', 1.9); extra.userData.smoke = [.95, 2, -.65];
  } else if (type === 'quelle') {
    b.add(cyl(.82, .9, .4, 20), '#aab4c0', 0, .22, 0); b.add(cyl(.68, .68, .06, 20), '#5fe0f0', 0, .42, 0, { mat: 'glow' }); b.add(tor(.76, .1), '#c9d2dc', 0, .43, 0, { rx: Math.PI / 2 });
    b.add(cyl(.14, .2, .8, 10), '#c9d2dc', 0, .7, 0); b.add(cyl(.38, .16, .18, 16), '#dbe3ea', 0, 1.1, 0); b.add(cyl(.32, .32, .04, 16), '#a8f4ff', 0, 1.2, 0, { mat: 'glow' }); b.add(sph(.16), gold ? '#ffd24a' : '#ff7a9c', 0, 1.36, 0, { mat: 'metal' });
    for (let i = 0; i < lv + 1; i++) flowerBush(b, Math.cos(i * 1.25) * .85, .2, Math.sin(i * 1.25) * .85, .6, ['#ff7ab0', '#fff', '#ffd84a'][i % 3]);
  } else if (type === 'wache') {
    b.add(box(1.7, .9, 1.3, .08), '#a7743c', -.2, .55, -.4); for (let i = 0; i < 7; i++) b.add(cyl(.12, .13, 1.05, 8), i % 2 ? '#9a6430' : '#b57a3e', -.95 + i * .25, .55, .26); roof(b, 2.2, .8, 1.6, 1.02, '#7c1f2b', -.2, -.4); door(b, -.2, .08, .36, .8);
    for (let i = 0; i < 3; i++) { b.add(cyl(.025, .025, 1.2, 6), '#7a4a22', .85 + i * .16, .6, .5 - i * .1, { rz: -.1 }); b.add(cone(.07, .22, 6), '#dfe7ef', .91 + i * .16, 1.3, .5 - i * .1, { rz: -.1, mat: 'metal' }); }
    b.add(cyl(.05, .06, .9, 8), '#7a4a22', -.9, .45, 1); b.add(sph(.22), '#e6c98f', -.9, 1, 1); b.add(cyl(.2, .26, .5, 10), '#d9b36c', -.9, .62, 1); b.add(cyl(.04, .04, .8, 6), '#7a4a22', -.9, .7, 1, { rz: 1.57 });
    banner(b, 1.1, 0, -.9, '#c81e33', 1.8 + lv * .1); if (gold) b.add(cyl(.3, .3, .06, 16), '#ffd24a', -.2, 1.35, .44, { rx: Math.PI / 2, mat: 'metal' });
  } else if (type === 'turm') {
    const h = 1.3 + lv * .16; b.add(cyl(.55, .72, h, 14), '#a3adb9', 0, h / 2, 0); for (let i = 0; i < 10; i++) b.add(box(.3, .16, .1, .04), '#c2cad4', Math.sin(i * 2.1) * .63, .2 + (i / 10) * (h - .2), Math.cos(i * 2.1) * .63, { ry: i * 2.1 });
    b.add(cyl(.82, .68, .24, 14), '#8a5526', 0, h + .1, 0); for (let i = 0; i < 8; i++) b.add(box(.3, .3, .14, .04), gold ? '#ffd24a' : '#b57a3e', Math.sin(i * .785) * .74, h + .34, Math.cos(i * .785) * .74, { ry: i * .785 });
    const t = new Build(); t.add(box(.16, .14, 1, .04), '#7a4a22', 0, 0, .1); t.add(tor(.5, .05, Math.PI), '#59606e', 0, 0, .25, { rx: Math.PI / 2, mat: 'metal' }); t.add(cyl(.012, .012, 1, 5), '#fff', 0, 0, .25, { rz: Math.PI / 2 }); t.add(cone(.07, .2, 6), '#dfe7ef', 0, .1, .75, { rx: Math.PI / 2, mat: 'metal' }); t.add(cyl(.02, .02, .8, 6), '#ecc587', 0, .1, .3, { rx: Math.PI / 2 }); t.add(cyl(.08, .1, .4, 8), '#4b5361', 0, -.2, 0);
    const tm = t.mesh(); tm.position.y = h + .6; extra.add(tm); extra.userData.turret = tm; extra.userData.top = h + .6;
  } else if (type === 'spiegel') {
    b.add(cyl(.5, .7, .5, 8), '#7c6a96', 0, .28, 0); b.add(cyl(.18, .3, .7, 8), '#9a86b8', 0, .8, 0); for (let i = 0; i < 4; i++) crystal(b, Math.cos(i * 1.57 + .7) * .62, .1, Math.sin(i * 1.57 + .7) * .62, .5 + lv * .08, '#c05cf0', Math.cos(i * 1.57 + .7) * -.3);
    const t = new Build(); t.add(cyl(.55, .55, .1, 24), '#ffd24a', 0, 0, 0, { rx: Math.PI / 2, mat: 'metal' }); t.add(cyl(.45, .45, .13, 24), '#bff3ff', 0, 0, 0, { rx: Math.PI / 2, mat: 'glow' }); t.add(sph(.12), '#ff5c9c', 0, .6, 0, { mat: 'metal' }); for (const s of [-1, 1]) t.add(cone(.1, .3, 8), '#ffd24a', s * .6, .1, 0, { rz: -s * 1.2, mat: 'metal' });
    const tm = t.mesh(); tm.position.y = 1.65; extra.add(tm); extra.userData.turret = tm; extra.userData.top = 1.65;
  } else if (type === 'brunnen') {
    b.add(cyl(.55, .6, .5, 16), '#a3adb9', 0, .27, 0); b.add(cyl(.42, .42, .04, 16), '#2f7fc4', 0, .52, 0); b.add(tor(.5, .08), '#c2cad4', 0, .52, 0, { rx: Math.PI / 2 });
    for (const s of [-1, 1]) b.add(cyl(.05, .05, 1.1, 8), '#7a4a22', s * .5, .95, 0); b.add(cyl(.05, .05, 1.1, 8), '#8a5526', 0, 1.2, 0, { rz: 1.57 }); roof(b, 1.3, .5, .9, 1.42, '#d2502e'); b.add(cyl(.1, .08, .16, 10), '#8a5526', 0, .9, 0); b.add(cyl(.01, .01, .3, 5), '#fff', 0, 1.08, 0);
  } else if (type === 'beet') {
    b.add(box(.85, .16, .85, .06), '#7a4d28', 0, .08, 0); flowerBush(b, -.18, .3, -.12, .8, '#e2252b'); flowerBush(b, .2, .28, .16, .7, '#ff8ab4'); flowerBush(b, -.12, .24, .26, .5, '#fff');
  } else if (type === 'laterne') {
    b.add(cyl(.16, .2, .14, 10), '#8d96a3', 0, .08, 0); b.add(cyl(.05, .06, 1.1, 8), '#3f4654', 0, .65, 0); b.add(box(.26, .3, .26, .05), '#ffd76a', 0, 1.32, 0, { mat: 'glow' }); b.add(cone(.26, .2, 4), '#3f4654', 0, 1.56, 0, { ry: .785 }); b.add(box(.3, .06, .3, .02), '#3f4654', 0, 1.16, 0);
  }
  const g = b.mesh(); g.add(extra); g.userData = extra.userData; return g;
}
function scaffold(sz) {
  const b = new Build(), w = sz * .4;
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.add(cyl(.05, .05, 1.9, 6), '#b57a3e', x * w, .95, z * w);
  for (const y of [.8, 1.6]) for (const s of [-1, 1]) { b.add(box(w * 2.1, .06, .16, .02), '#d9a766', 0, y, s * w); b.add(box(.16, .06, w * 2.1, .02), '#d9a766', s * w, y, 0); }
  for (const s of [-1, 1]) b.add(box(w * 2.4, .05, .05, .02), '#8a5526', 0, .8, s * w, { rz: .65 }); return b.mesh();
}

/* ---------- Werkzeuge und Waffen (Griff im Ursprung, Spitze nach +y) ---------- */
function toolInto(b, k, s = 1) {
  const st = (l = .7) => b.add(cyl(.028 * s, .032 * s, l * s, 7), '#8a5526', 0, l * .32 * s, 0);
  if (k === 'axt' || k === 'streitaxt') { st(); b.add(cyl(.17 * s, .17 * s, .05 * s, 14), '#cfd8e2', 0, .5 * s, .08 * s, { rz: Math.PI / 2, mat: 'metal', sx: 1 }); if (k !== 'axt') b.add(cyl(.17 * s, .17 * s, .05 * s, 14), '#cfd8e2', 0, .5 * s, -.08 * s, { rz: Math.PI / 2, mat: 'metal' }); }
  if (k === 'hacke') { st(); b.add(tor(.3 * s, .035 * s, 1.7), '#cfd8e2', 0, .24 * s, 0, { ry: Math.PI / 2, rx: 0, rz: Math.PI / 2 - .85, mat: 'metal' }); }
  if (k === 'hammer') { st(.6); b.add(box(.16 * s, .17 * s, .34 * s, .03), '#7f8a99', 0, .46 * s, 0, { mat: 'metal' }); }
  if (k === 'korb') { b.add(cyl(.2 * s, .15 * s, .2 * s, 12), '#d9a766', 0, -.12 * s, .1 * s); b.add(tor(.17 * s, .02 * s, Math.PI), '#8a5526', 0, -.02 * s, .1 * s); for (let i = 0; i < 5; i++) b.add(sph(.07, 8, 6), '#e2252b', Math.cos(i * 1.3) * .09 * s, 0, .1 * s + Math.sin(i * 1.3) * .09 * s, { s }); }
}
function weaponInto(b, k) {
  const gr = (c = '#5a3417', l = .26) => b.add(cyl(.035, .035, l, 8), c, 0, 0, 0);
  if (k === 'holz') { gr('#6b3f1d'); b.add(box(.3, .07, .08, .03), '#8a5526', 0, .15, 0); b.add(blade(.12, .85, .05), '#dba766', 0, .18, 0); }
  if (k === 'klinge') { gr('#7c1f2b'); b.add(sph(.06), '#ffd24a', 0, -.16, 0, { mat: 'metal' }); b.add(box(.38, .08, .11, .03), '#ffd24a', 0, .15, 0, { mat: 'metal' }); b.add(blade(.18, 1.0, .05), '#e4edf6', 0, .18, 0, { mat: 'metal' }); b.add(box(.04, .7, .1, .01), '#9fb0c2', 0, .55, 0, { mat: 'metal' }); b.add(ico(.05), '#e2252b', 0, .15, .07, { mat: 'metal' }); }
  if (k === 'kristall') { gr('#2f62c9'); b.add(sph(.06), '#bfe9ff', 0, -.16, 0, { mat: 'metal' }); for (const s of [-1, 1]) b.add(cone(.07, .3, 6), '#e4edf6', s * .16, .18, 0, { rz: -s * 1.1, mat: 'metal' }); b.add(blade(.22, 1.15, .07), '#6fe3ff', 0, .2, 0, { mat: 'metal' }); b.add(blade(.09, 1, .14), '#dffaff', 0, .22, 0, { mat: 'glow' }); for (const s of [-1, 1]) b.add(cone(.05, .28, 5), '#9cefff', s * .11, .5, 0, { rz: -s * .5, mat: 'metal' }); }
  if (k === 'bogen') { b.add(tor(.55, .035, 2.5), '#9a5a26', -.42, 0, 0, { rz: -1.25 }); b.add(cyl(.045, .045, .22, 8), '#3f8f3c', .13, 0, 0); b.add(cyl(.008, .008, 1.04, 4), '#fff', -.25, 0, 0); for (const s of [-1, 1]) b.add(sph(.05), '#ffd24a', -.25, s * .52, 0, { mat: 'metal' }); }
  if (k === 'stab') { b.add(cyl(.03, .04, 1.3, 8), '#7a49c2', 0, .15, 0); b.add(tor(.2, .045), '#ffd24a', 0, .98, 0, { mat: 'metal' }); b.add(cyl(.17, .17, .05, 20), '#c9f6ff', 0, .98, 0, { rx: Math.PI / 2, mat: 'glow' }); b.add(ico(.07), '#ff5c9c', 0, 1.26, 0, { mat: 'metal' }); for (const s of [-1, 1]) b.add(cone(.05, .18, 6), '#ffd24a', s * .25, 1, 0, { rz: -s * 1.3, mat: 'metal' }); }
  if (k === 'zepter') { b.add(cyl(.035, .045, 1.25, 8), '#ffd24a', 0, .12, 0, { mat: 'metal' }); b.add(sph(.2, 16, 12), '#e2152b', 0, .96, 0, { sy: .92, mat: 'metal' }); b.add(cyl(.018, .018, .16, 5), '#6b3f1d', 0, 1.2, 0, { rz: .2 }); b.add(sph(.09, 8, 6), '#5cd04a', .1, 1.23, 0, { sy: .35, rz: .4 }); for (let i = 0; i < 4; i++) b.add(tor(.2, .02, 1.7), '#ffd24a', 0, .93, 0, { ry: i * 1.57, rz: -1.3, mat: 'metal' }); b.add(tor(.09, .03), '#fff', 0, .72, 0, { rx: 1.57, mat: 'metal' }); }
}

/* ---------- Figuren ---------- */
/* Einheitliches Skelett: body (Rumpf, Kopf, Arme) und zwei Beine. Blickrichtung ist +z. */
function rigOf(spec) {
  const mats = { base: MATS.base.clone(), metal: MATS.metal.clone(), glow: MATS.glow };
  const root = new T.Group(), body = new T.Group(); root.add(body);
  const R = { root, body, mats, parts: {} };
  const part = (n, parent, x, y, z, fn) => { const g = new T.Group(), b = new Build(); g.position.set(x, y, z); fn(b); g.add(b.mesh(mats)); parent.add(g); R[n] = g; return g; };
  spec(R, part);
  return R;
}
const eye = (b, x, y, z, s = 1, iris = '#5b3518') => {
  b.add(sph(.08), '#fff', x, y, z, { sx: .85 * s, sy: 1.15 * s, sz: .4 * s, ao: 0 }); b.add(sph(.055), iris, x * .95, y - .005, z + .022 * s, { sx: .9 * s, sy: 1.1 * s, sz: .4 * s, ao: 0 });
  b.add(sph(.035), '#120c10', x * .95, y - .005, z + .036 * s, { s: s * .9, sz: .5, ao: 0 }); b.add(sph(.016, 6, 5), '#fff', x * .95 + .02 * s, y + .03 * s, z + .052 * s, { s, mat: 'glow' });
};

function dwarfRig(i, armed) {
  const d = DWARFS[i], skin = '#f3b98c';
  return rigOf((R, part) => {
    part('legL', R.root, -.13, .24, 0, b => { b.add(cyl(.1, .1, .2, 8), '#5b4632', 0, -.06, 0); b.add(box(.2, .15, .3, .07), '#4a2f1c', 0, -.17, .05); });
    part('legR', R.root, .13, .24, 0, b => { b.add(cyl(.1, .1, .2, 8), '#5b4632', 0, -.06, 0); b.add(box(.2, .15, .3, .07), '#4a2f1c', 0, -.17, .05); });
    part('torso', R.body, 0, .22, 0, b => { b.add(sph(.32), d.coat, 0, .26, 0, { sy: 1, sz: .9 }); b.add(cyl(.27, .36, .22, 14), d.coat, 0, .1, 0); b.add(cyl(.325, .335, .09, 14), '#3a2417', 0, .2, 0); b.add(box(.13, .11, .05, .02), '#ffd24a', 0, .2, .33, { mat: 'metal' }); });
    part('head', R.body, 0, .78, 0, b => {
      b.add(sph(.27), skin, 0, .05, 0); b.add(sph(.085), '#ee9a72', 0, 0, .28); for (const s of [-1, 1]) { b.add(sph(.075), skin, s * .27, .02, 0); eye(b, s * .1, .09, .235, .72, '#33508a'); b.add(sph(.06), d.beard, s * .11, .175, .245, { sx: 1.4, sy: .5, sz: .6, rz: s * -.15 }); b.add(sph(.08), d.beard, s * .09, -.06, .25, { sx: 1.3, sy: .6, sz: .7, rz: s * .3 }); }
      const B = d.beard;
      if (d.st === 0) { b.add(sph(.27), B, 0, -.17, .1, { sy: 1.1, sz: .75 }); b.add(cone(.2, .36, 10), B, 0, -.42, .16, { rx: Math.PI - .15 }); }
      if (d.st === 1) { b.add(sph(.27), B, 0, -.12, .08, { sy: .85, sz: .8 }); for (const s of [-1, 0, 1]) b.add(cone(.11, .34, 8), B, s * .13, -.34 - (s ? 0 : .08), .17, { rx: Math.PI, rz: s * .15 }); }
      if (d.st === 2) { for (let k = 0; k < 7; k++) b.add(sph(.12), B, Math.sin(-1.2 + k * .4) * .24, -.12 - Math.cos(-1.2 + k * .4) * .07, .02 + Math.cos(-1.2 + k * .4) * .2); b.add(sph(.15), B, 0, -.25, .14); }
      const H = d.hat; b.add(tor(.265, .065), shade(H, .8), 0, .2, -.01, { rx: Math.PI / 2 }); b.add(cone(.28, .42, 14), H, 0, .4, -.02, { rx: -.12 }); b.add(cone(.14, .32, 10), H, .04, .62, -.09, { rx: -.6, rz: -.25 }); b.add(sph(.06), '#fff', .09, .75, -.19);
    });
    const arm = s => b => { b.add(sph(.115), d.coat, 0, 0, 0); b.add(cyl(.09, .08, .24, 8), d.coat, 0, -.12, 0); b.add(sph(.09), skin, 0, -.27, 0); };
    part('armL', R.body, -.31, .58, 0, arm(-1)); part('armR', R.body, .31, .58, 0, arm(1));
    part('hand', R.armR, 0, -.28, .03, b => toolInto(b, armed ? 'streitaxt' : d.tool, 1.05)); R.hand.rotation.x = d.tool === 'korb' && !armed ? 0 : 1.35;
    part('load', R.body, 0, .5, -.38, b => b.add(sph(.24), '#d9b47a', 0, 0, 0, { sy: 1.15 }).add(cyl(.06, .1, .1, 8), '#a8803f', 0, .3, 0)); R.load.visible = false;
  });
}

/* Ausrüstungsteile von Schneewittchen, in Körperkoordinaten */
const HERO = {
  skirt: [[.17, 0], [.22, -.1], [.36, -.38], [.46, -.66], [.44, -.69], [.2, -.6]],
  kleidTorso(b, k, c) {
    const W = '#fff8f2';
    if (k === 'wald') { b.add(cyl(.2, .16, .36, 14), '#3a1522', 0, .2, 0); b.add(sph(.2), W, 0, .36, 0, { sy: .55 }); for (let i = 0; i < 3; i++) b.add(box(.13 - i * .02, .02, .02, .008), '#ffd24a', 0, .28 - i * .08, .18, { mat: 'metal' }); }
    if (k === 'jagd') { b.add(cyl(.2, .17, .38, 14), c, 0, .2, 0); b.add(sph(.2), shade(c, .8), 0, .37, 0, { sy: .5 }); b.add(box(.07, .5, .43, .02), '#6b3f1d', 0, .2, 0, { rz: .7 }); b.add(cyl(.185, .185, .08, 14), '#6b3f1d', 0, .04, 0); b.add(box(.1, .09, .04, .02), '#ffd24a', 0, .04, .18, { mat: 'metal' }); }
    if (k === 'kette') { b.add(cyl(.215, .175, .38, 14), '#aeb9c6', 0, .2, 0, { mat: 'metal' }); for (let i = 0; i < 4; i++) b.add(tor(.185 + i * .009, .016), '#e4edf6', 0, .06 + i * .085, 0, { rx: 1.57, mat: 'metal' }); b.add(sph(.2), '#c4ced9', 0, .37, 0, { sy: .5, mat: 'metal' }); b.add(cyl(.19, .2, .09, 14), '#ffd24a', 0, .03, 0, { mat: 'metal' }); }
    if (k === 'rose') { b.add(cyl(.225, .165, .38, 14), c, 0, .2, 0, { mat: 'metal' }); b.add(sph(.215), shade(c, 1.2), 0, .33, .02, { sy: .7, mat: 'metal' }); b.add(tor(.19, .025), '#ffd24a', 0, .42, 0, { rx: 1.57, mat: 'metal' }); b.add(cyl(.18, .2, .1, 14), '#ffd24a', 0, .03, 0, { mat: 'metal' }); for (let i = 0; i < 5; i++) b.add(sph(.045), '#ff6a86', Math.cos(i * 1.257) * .045, .3 + Math.sin(i * 1.257) * .045, .215); b.add(sph(.035), '#ffd24a', 0, .3, .245, { mat: 'metal' }); }
    if (k === 'schnee') { b.add(cyl(.2, .155, .38, 14), c, 0, .2, 0, { mat: 'metal' }); b.add(sph(.2), '#fff', 0, .37, 0, { sy: .5 }); b.add(tor(.2, .055), '#fff', 0, .42, 0, { rx: 1.57 }); for (let i = 0; i < 3; i++) b.add(box(.2, .025, .02, .008), '#fff', 0, .24, .19, { rz: i * 1.047, mat: 'glow' }); b.add(cyl(.165, .17, .06, 14), '#dfe9f5', 0, .03, 0, { mat: 'metal' }); }
  },
  kleidRock(b, k, c) {
    const sk = lathe(HERO.skirt);
    if (k === 'wald') { b.add(sk, c, 0, 0, 0, { ao: .4 }); b.add(tor(.455, .03), '#fff', 0, -.67, 0, { rx: 1.57 }); b.add(sph(.2), '#fff8f2', 0, -.24, .19, { sx: .85, sy: 1.25, sz: .55, rx: -.35 }); }
    if (k === 'jagd') { b.add(sk, c, 0, 0, 0, { sy: .62, ao: .4 }); for (let i = 0; i < 8; i++) b.add(cone(.12, .2, 4), shade(c, i % 2 ? .8 : 1.1), Math.sin(i * .785) * .38, -.42, Math.cos(i * .785) * .38, { rx: Math.PI, ry: i * .785 }); }
    if (k === 'kette') { b.add(sk, c, 0, 0, 0, { ao: .4 }); b.add(sk, '#aeb9c6', 0, .01, 0, { sy: .42, sx: 1.05, sz: 1.05, mat: 'metal' }); b.add(tor(.455, .025), '#ffd24a', 0, -.67, 0, { rx: 1.57, mat: 'metal' }); }
    if (k === 'rose') { b.add(sk, '#3a1522', 0, 0, 0, { ao: .3 }); for (let i = 0; i < 7; i++) { const a = i * .898; b.add(sph(.2), shade(c, i % 2 ? .9 : 1.15), Math.sin(a) * .27, -.3, Math.cos(a) * .27, { sx: .8, sy: 1.5, sz: .35, ry: a, mat: 'metal' }); b.add(sph(.03), '#ffd24a', Math.sin(a) * .36, -.42, Math.cos(a) * .36, { mat: 'metal' }); } b.add(tor(.455, .025), '#ffd24a', 0, -.67, 0, { rx: 1.57, mat: 'metal' }); }
    if (k === 'schnee') { b.add(sk, c, 0, 0, 0, { ao: .25, mat: 'metal', sx: 1.1, sz: 1.1 }); b.add(sk, '#fff', 0, .01, -.03, { sy: .7, sx: 1.12, sz: 1.08 }); for (let i = 0; i < 12; i++) b.add(ico(.045), '#fff', Math.sin(i * .52) * .49, -.62 + (i % 2) * .14, Math.cos(i * .52) * .49, { mat: 'glow' }); b.add(tor(.5, .05), '#fff', 0, -.67, 0, { rx: 1.57 }); }
  },
  aermel(b, k, c) {
    if (k === 'wald') { b.add(sph(.13), '#fff8f2', 0, -.03, 0); b.add(tor(.075, .025), c, 0, -.13, 0, { rx: 1.57 }); }
    if (k === 'jagd') { b.add(sph(.1), c, 0, -.02, 0); b.add(cyl(.065, .055, .28, 8), shade(c, .8), 0, -.16, 0); b.add(cyl(.065, .06, .12, 8), '#6b3f1d', 0, -.29, 0); }
    if (k === 'kette') { b.add(sph(.135), '#c4ced9', 0, 0, 0, { sy: .85, mat: 'metal' }); b.add(cyl(.07, .06, .24, 8), '#aeb9c6', 0, -.15, 0, { mat: 'metal' }); }
    if (k === 'rose') { b.add(sph(.15), c, 0, .02, 0, { sy: .8, mat: 'metal' }); b.add(sph(.125), shade(c, 1.2), 0, -.06, 0, { sy: .7, mat: 'metal' }); b.add(tor(.13, .018), '#ffd24a', 0, 0, 0, { rx: 1.57, mat: 'metal' }); b.add(cyl(.07, .06, .16, 8), '#ffd24a', 0, -.27, 0, { mat: 'metal' }); }
    if (k === 'schnee') { b.add(sph(.12), '#fff', 0, 0, 0); b.add(cyl(.06, .12, .32, 10), c, 0, -.18, 0, { mat: 'metal' }); }
  },
  kopf(b, k) {
    if (k === 'schleife') { b.add(tor(.47, .035, Math.PI), '#e2152b', 0, .1, -.04); for (const s of [-1, 1]) b.add(sph(.13), '#e2152b', s * .13, .58, -.02, { sx: 1.15, sy: .8, sz: .5, rz: s * .5 }); b.add(sph(.065), '#ff5060', 0, .55, 0); }
    if (k === 'kranz') { b.add(tor(.44, .04), '#3e9a35', 0, .28, -.05, { rx: 1.35 }); for (let i = 0; i < 12; i++) { const a = i * .5236; b.add(sph(.075), ['#ff7ab0', '#fff', '#ffd84a', '#e2252b'][i % 4], Math.sin(a) * .45, .3 - Math.cos(a) * .1, -.05 + Math.cos(a) * .44, { sy: .8 }); } }
    if (k === 'helm') { b.add(memo('hh', () => new T.SphereGeometry(.52, 18, 9, 0, 7, 0, 1.45)), '#a9b6c4', 0, .08, -.06, { mat: 'metal' }); b.add(tor(.5, .04), '#ffd24a', 0, .16, -.06, { rx: 1.57, mat: 'metal' }); b.add(box(.07, .5, .9, .02), '#ffd24a', 0, .36, -.06, { mat: 'metal' }); for (const s of [-1, 1]) { b.add(cone(.09, .24, 8), '#fff4dd', s * .56, .3, -.06, { rz: -s * 1 }); b.add(cone(.055, .22, 8), '#e8d3a8', s * .68, .44, -.06, { rz: -s * .25 }); } }
    if (k === 'krone') { b.add(cyl(.3, .27, .12, 18), '#ffd24a', 0, .5, -.05, { mat: 'metal' }); for (let i = 0; i < 7; i++) { const a = i * .898; b.add(cone(.07, .22, 6), '#ffd24a', Math.sin(a) * .28, .64, -.05 + Math.cos(a) * .28, { mat: 'metal' }); b.add(sph(.035), i % 2 ? '#e2252b' : '#35a6ff', Math.sin(a) * .3, .75, -.05 + Math.cos(a) * .3, { mat: 'metal' }); b.add(ico(.035), i % 2 ? '#35a6ff' : '#e2252b', Math.sin(a) * .3, .5, -.05 + Math.cos(a) * .3, { mat: 'metal' }); } }
    if (k === 'diadem') { b.add(tor(.46, .03, Math.PI), '#e4f6ff', 0, .14, .02, { rx: -.55, mat: 'metal' }); for (let i = -3; i <= 3; i++) b.add(cone(.05, .34 - Math.abs(i) * .06, 5), '#9cefff', i * .095, .52 - i * i * .018, .23 - i * i * .012, { rz: -i * .16, mat: 'metal' }); b.add(ico(.07), '#fff', 0, .42, .3, { mat: 'glow' }); }
  },
  umhang(b, k) {
    if (k === 'ohne') return;
    const c = { reise: '#8a6a3c', rabe: '#26222f', koenig: '#a5142c', sterne: '#2a2f86' }[k];
    const g = memo('cape', () => new T.CylinderGeometry(.24, .5, 1, 14, 5, true, Math.PI * .62, Math.PI * .76)), gi = memo('capei', () => { const q = g.clone(); q.index.array.reverse(); const n = q.attributes.normal; for (let i = 0; i < n.array.length; i++) n.array[i] *= -1; return q; });
    b.add(g, c, 0, -.5, .06, { ao: .4 }); b.add(gi, shade(c, .7), 0, -.5, .06);
    b.add(tor(.2, .05), c, 0, 0, .04, { rx: 1.4 }); b.add(sph(.055), '#ffd24a', 0, -.02, .25, { mat: 'metal' });
    if (k === 'reise') b.add(sph(.24), shade(c, .85), 0, .06, -.14, { sy: .6, sz: .7 });
    const on = (a, y, f) => { const t = -y, rr = .24 + .26 * t + .02; f(Math.sin(a) * rr, y, .06 + Math.cos(a) * rr, a); };
    if (k === 'rabe') for (let i = 0; i < 24; i++) on(Math.PI + ((i % 6) - 2.5) * .38 + (i % 12 > 5 ? .19 : 0), -.2 - ((i / 6) | 0) * .23, (x, y, z, a) => b.add(cone(.09, .3, 4), i % 3 ? '#3a3450' : '#4b4470', x, y, z, { ry: a, rx: 0, rz: Math.PI, sz: .35 }));
    if (k === 'koenig') { for (let i = 0; i < 9; i++) on(Math.PI + (i - 4) * .29, -.98, (x, y, z) => { b.add(sph(.075), '#fff', x, y, z); if (i % 2) b.add(sph(.025), '#222', x * 1.12, y + .02, z - .06); }); b.add(tor(.22, .08), '#fff', 0, .01, .02, { rx: 1.4 }); }
    if (k === 'sterne') for (let i = 0; i < 16; i++) on(Math.PI + Math.sin(i * 7.3) * 1.1, -.12 - i * .055, (x, y, z) => b.add(ico(.02 + (i % 3) * .012), i % 4 ? '#fff' : '#ffe27a', x, y, z, { mat: 'glow' }));
  },
  schuh(b, k) {
    const c = { slipper: '#c81e33', leder: '#7a4a22', eisen: '#a9b6c4', meilen: '#2f62c9' }[k], mat = k === 'eisen' ? 'metal' : 'base';
    b.add(box(.15, .11, .27, .05), c, 0, -.5, .05, { mat }); if (k === 'slipper') { b.add(sph(.035), '#ffd24a', 0, -.45, .15, { mat: 'metal' }); return; }
    b.add(cyl(.09, .075, .24, 10), c, 0, -.37, 0, { mat }); b.add(tor(.085, .025), k === 'leder' ? '#e6c98f' : '#ffd24a', 0, -.26, 0, { rx: 1.57, mat: 'metal' });
    if (k === 'meilen') { b.add(cone(.05, .16, 8), c, 0, -.46, .22, { rx: .8 }); b.add(sph(.03), '#ffd24a', 0, -.4, .28, { mat: 'metal' }); b.add(sph(.09), '#fff', .09, -.36, -.06, { sx: .3, sy: .7, sz: 1.3, rx: .5 }); b.add(sph(.09), '#fff', -.09, -.36, -.06, { sx: .3, sy: .7, sz: 1.3, rx: .5 }); }
  }
};
function heroRig(eq, dye) {
  const skin = '#ffdfcf', hair = '#1c1620', c = dye || ITEMS[eq.kleid].dye;
  return rigOf((R, part) => {
    for (const [n, s] of [['legL', -1], ['legR', 1]]) part(n, R.root, s * .11, .56, 0, b => { b.add(cyl(.075, .06, .46, 10), eq.kleid === 'jagd' ? '#6b4a2c' : '#fff3ee', 0, -.24, 0); HERO.schuh(b, eq.schuhe); });
    part('rock', R.body, 0, .92, 0, b => HERO.kleidRock(b, eq.kleid, c));
    part('torso', R.body, 0, .9, 0, b => { HERO.kleidTorso(b, eq.kleid, c); b.add(cyl(.065, .075, .16, 10), skin, 0, .47, 0); });
    part('head', R.body, 0, 1.75, 0, b => {
      b.add(sph(.42, 22, 16), skin, 0, 0, 0, { sy: .96, ao: .12 });
      b.add(sph(.46, 22, 16), hair, 0, .07, -.075, { ao: .35 }); for (const s of [-1, 1]) {
        b.add(sph(.2), hair, s * .37, -.16, -.06, { sy: 1.5, sz: 1.15 }); b.add(sph(.14), hair, s * .17, .27, .26, { sx: 1.7, sy: .75, sz: .8, rz: s * -.5 });
        eye(b, s * .155, -.02, .375, 1.02, '#4a78c9'); b.add(box(.13, .022, .02, .01), hair, s * .16, .125, .388, { rz: s * -.12, ry: s * .35 }); b.add(box(.05, .018, .02, .008), hair, s * .235, .04, .355, { rz: s * .6 });
        b.add(sph(.07), '#ff9d9d', s * .24, -.13, .315, { sx: 1.1, sy: .7, sz: .3, ry: s * .6, ao: 0 });
      }
      b.add(sph(.028), '#f8bda6', 0, -.09, .42); b.add(sph(.05), '#d3122b', 0, -.19, .385, { sx: 1.05, sy: .5, sz: .4, ao: 0 });
      for (let i = 0; i < 5; i++) b.add(sph(.135 - i * .012), hair, 0, -.32 - i * .15, -.36 + (i === 0 ? .03 : 0)); b.add(tor(.07, .03), '#e2152b', 0, -.99, -.36, { rx: 1.57 }); b.add(cone(.07, .18, 8), hair, 0, -1.08, -.36, { rx: Math.PI });
      HERO.kopf(b, eq.kopf);
    });
    for (const [n, s] of [['armL', -1], ['armR', 1]]) part(n, R.body, s * .25, 1.26, 0, b => { b.add(cyl(.05, .042, .34, 8), skin, 0, -.17, 0); b.add(sph(.062), skin, 0, -.37, 0); HERO.aermel(b, eq.kleid, c); });
    part('hand', R.armR, 0, -.37, .02, b => weaponInto(b, eq.waffe)); R.hand.rotation.x = eq.waffe === 'bogen' ? 1.57 : 1.35; if (eq.waffe === 'bogen') R.hand.rotation.z = -1.57;
    part('cape', R.body, 0, 1.33, -.03, b => HERO.umhang(b, eq.umhang));
  });
}

function humanoid(o) {
  return rigOf((R, part) => {
    for (const [n, s] of [['legL', -1], ['legR', 1]]) part(n, R.root, s * .15 * o.w, .62 * o.h, 0, b => { b.add(cyl(.1 * o.w, .08 * o.w, .5 * o.h, 8), o.leg, 0, -.26 * o.h, 0, { mat: o.mat }); b.add(box(.2 * o.w, .14, .32 * o.w, .05), shade(o.leg, .7), 0, -.55 * o.h, .05); });
    part('torso', R.body, 0, .62 * o.h, 0, b => o.torso(b)); part('head', R.body, 0, 1.38 * o.h, 0, b => o.head(b));
    for (const [n, s] of [['armL', -1], ['armR', 1]]) part(n, R.body, s * .33 * o.w, 1.12 * o.h, 0, b => o.arm(b, s));
    part('hand', R.armR, 0, -(o.reach || .42) * o.h, .02, b => o.hand && o.hand(b)); R.hand.rotation.x = 1.35;
  });
}
function enemyRig(t, boss = 0) {
  if (t === 'wolf') { const R = rigOf((R, part) => {
    const f = '#4a4468', d = '#2e2a45';
    for (const [n, x, z] of [['legL', -.18, .38], ['legR', .18, .38], ['leg3', .18, -.42], ['leg4', -.18, -.42]]) part(n, R.root, x, .5, z, b => { b.add(cyl(.09, .06, .45, 7), d, 0, -.24, 0); b.add(box(.14, .09, .2, .04), '#1f1c30', 0, -.45, .04); });
    part('torso', R.body, 0, .62, 0, b => { b.add(sph(.33), f, 0, .06, .3); b.add(sph(.29), f, 0, 0, -.2, { sz: 1.5 }); for (let i = 0; i < 6; i++) b.add(cone(.12, .32, 5), d, (i % 2 - .5) * .16, .3, .45 - i * .14, { rx: -.7 }); });
    part('head', R.body, 0, .86, .62, b => { b.add(sph(.25), f, 0, 0, 0); b.add(box(.22, .17, .34, .07), '#6b6490', 0, -.07, .26); b.add(sph(.06), '#120f1c', 0, -.01, .44); b.add(box(.17, .05, .26, .02), '#fff', 0, -.16, .27); for (const s of [-1, 1]) { b.add(cone(.09, .26, 5), d, s * .15, .26, -.03, { rz: -s * .2 }); b.add(sph(.05), '#ff4a3c', s * .11, .06, .2, { mat: 'glow', sy: .7 }); } });
    part('tail', R.body, 0, .72, -.62, b => { b.add(sph(.13), f, 0, 0, -.14, { sz: 2 }); b.add(cone(.1, .24, 6), d, 0, 0, -.46, { rx: -1.57 }); });
  }); R.quad = 1; return R; }
  if (t === 'rabe') { const R = rigOf((R, part) => {
    const f = '#2b2638';
    part('torso', R.body, 0, .5, 0, b => { b.add(sph(.27), f, 0, 0, 0, { sz: 1.4 }); b.add(cone(.17, .42, 5), '#1d1928', 0, .02, -.5, { rx: -1.57, sx: 1.4 }); });
    part('head', R.body, 0, .68, .33, b => { b.add(sph(.2), f, 0, 0, 0); b.add(cone(.09, .3, 6), '#f0a62a', 0, -.03, .28, { rx: 1.57 }); for (const s of [-1, 1]) b.add(sph(.05), '#ff4a3c', s * .12, .06, .12, { mat: 'glow' }); b.add(cone(.05, .2, 5), '#5b4a8c', 0, .2, -.05, { rx: -.5 }); });
    for (const [n, s] of [['armL', -1], ['armR', 1]]) part(n, R.body, s * .2, .56, 0, b => { for (let i = 0; i < 4; i++) b.add(box(.75 - i * .1, .05, .17, .02), i % 2 ? '#3d3554' : f, s * (.36 - i * .03), 0, .18 - i * .15, { ry: s * i * .16 }); });
  }); R.bird = 1; return R; }
  if (t === 'pilz') { const R = rigOf((R, part) => {
    for (const [n, s] of [['legL', -1], ['legR', 1]]) part(n, R.root, s * .16, .18, 0, b => b.add(sph(.14), '#d9c59c', 0, -.08, .04, { sy: .7, sz: 1.3 }));
    part('torso', R.body, 0, .15, 0, b => { b.add(cyl(.26, .34, .62, 12), '#f3e4c0', 0, .32, 0); for (const s of [-1, 1]) { b.add(sph(.07), '#2a1c30', s * .12, .42, .27, { sy: 1.3, sz: .5 }); b.add(sph(.025), '#c8ff4a', s * .12, .44, .31, { mat: 'glow' }); b.add(box(.15, .04, .04, .01), '#5b3a5c', s * .12, .55, .27, { rz: -s * .4 }); } b.add(sph(.08), '#5b2a4a', 0, .24, .3, { sy: .6, sz: .4 }); });
    part('head', R.body, 0, .78, 0, b => { b.add(memo('pc', () => new T.SphereGeometry(.68, 18, 9, 0, 7, 0, 1.65)), '#8a3fc0', 0, -.08, 0, { sy: .85 }); b.add(cyl(.62, .5, .08, 16), '#e6cfa0', 0, -.1, 0); for (let i = 0; i < 7; i++) b.add(sph(.1), '#b8f04a', Math.cos(i * 2.4) * .45, .22 + (i % 3) * .09, Math.sin(i * 2.4) * .45, { sy: .6, mat: 'glow' }); });
  }); R.hop = 1; return R; }
  if (t === 'jaeger') return humanoid({ w: 1, h: 1.05, leg: '#3b3226', torso(b) { b.add(cyl(.28, .24, .6, 12), '#3f5238', 0, .3, 0); b.add(cyl(.27, .36, .24, 12), '#33432d', 0, 0, 0); b.add(cyl(.27, .27, .08, 12), '#6b3f1d', 0, .08, 0); b.add(cyl(.09, .09, .5, 8), '#6b3f1d', .1, .4, -.27, { rz: .4 }); }, head(b) { b.add(sph(.25), '#c99a78', 0, .05, 0); b.add(sph(.31), '#2c3a27', 0, .1, -.06); b.add(cone(.24, .4, 10), '#2c3a27', 0, .36, -.16, { rx: -.6 }); b.add(box(.36, .13, .1, .04), '#1d2519', 0, -.05, .2); for (const s of [-1, 1]) b.add(sph(.04), '#ffd23c', s * .09, .08, .235, { mat: 'glow', sy: .7 }); }, arm(b) { b.add(sph(.12), '#2c3a27', 0, 0, 0); b.add(cyl(.085, .07, .4, 8), '#3f5238', 0, -.2, 0); b.add(sph(.08), '#6b3f1d', 0, -.42, 0); }, hand(b) { b.pre = new T.Matrix4().makeRotationY(-1.57); weaponInto(b, 'bogen'); b.pre = null; } });
  if (t === 'golem') return humanoid({ w: 1.9, h: 1.5, leg: '#4a3524', reach: .55, torso(b) { b.add(ico(.68, 1), '#5a4028', 0, .5, 0, { sy: 1.1 }); for (let i = 0; i < 12; i++) b.add(cone(.09, .36, 5), '#a83a5c', Math.sin(i * 2.4) * .58, .3 + (i % 4) * .2, Math.cos(i * 2.4) * .58, { rx: Math.cos(i * 2.4) * 1.3, rz: -Math.sin(i * 2.4) * 1.3 }); for (let i = 0; i < 5; i++) b.add(tor(.6, .06, 3), '#3b7a34', 0, .3 + i * .12, 0, { rx: 1.3 + i * .15, rz: i }); flowerBush(b, .4, .95, .2, .8, '#e2152b'); }, head(b) { b.add(ico(.34, 1), '#6b4c30', 0, .05, .15); for (const s of [-1, 1]) { b.add(sph(.075), '#ff5a2c', s * .13, .08, .45, { mat: 'glow', sy: .7 }); b.add(cone(.08, .5, 5), '#4a3524', s * .25, .4, 0, { rz: -s * .5 }); } b.add(box(.3, .06, .06, .02), '#24170e', 0, -.1, .45); }, arm(b, s) { b.add(ico(.3, 1), '#5a4028', s * .1, 0, 0); b.add(cyl(.17, .2, .7, 8), '#4a3524', s * .1, -.4, 0); b.add(ico(.3, 1), '#6b4c30', s * .1, -.85, .05); for (let i = 0; i < 4; i++) b.add(cone(.07, .3, 5), '#a83a5c', s * .1 + Math.sin(i * 1.6) * .28, -.85, Math.cos(i * 1.6) * .28, { rx: Math.cos(i * 1.6) * 1.5, rz: -Math.sin(i * 1.6) * 1.5 }); } });
  if (t === 'ritter') return humanoid({ w: 1.15, h: 1.15, leg: '#6d6a94', mat: 'metal', torso(b) { b.add(cyl(.33, .25, .6, 12), '#8a86b8', 0, .3, 0, { mat: 'metal' }); b.add(cyl(.18, .18, .1, 6), '#c9f6ff', 0, .36, .29, { rx: 1.57, mat: 'glow' }); b.add(cyl(.27, .4, .28, 8), '#4a4670', 0, -.02, 0, { mat: 'metal' }); }, head(b) { b.add(cyl(.22, .25, .42, 10), '#a5a1cf', 0, .06, 0, { mat: 'metal' }); b.add(box(.3, .06, .1, .02), '#ff5cc0', 0, .08, .2, { mat: 'glow' }); b.add(cone(.23, .24, 10), '#8a86b8', 0, .38, 0, { mat: 'metal' }); b.add(sph(.13), '#7a2f9c', 0, .5, -.16, { sz: 2, sy: 1.1 }); }, arm(b, s) { b.add(sph(.18), '#a5a1cf', 0, 0, 0, { mat: 'metal' }); b.add(cyl(.09, .08, .4, 8), '#6d6a94', 0, -.22, 0, { mat: 'metal' }); b.add(sph(.1), '#4a4670', 0, -.44, 0); if (s < 0) { b.add(cyl(.36, .36, .07, 20), '#ffd24a', -.12, -.35, .12, { rz: 1.57, mat: 'metal' }); b.add(cyl(.29, .29, .1, 20), '#bfeaff', -.12, -.35, .12, { rz: 1.57, mat: 'glow' }); } }, hand(b) { b.add(cyl(.035, .035, .26, 8), '#2a2440', 0, 0, 0); b.add(box(.34, .07, .1, .03), '#ffd24a', 0, .15, 0, { mat: 'metal' }); b.add(blade(.18, 1, .05), '#e9dcff', 0, .18, 0, { mat: 'metal' }); } });
  /* Königin in drei Gestalten: 1 Krämerin, 2 mit Giftkamm, 3 sie selbst */
  const dis = boss === 1, robe = dis ? '#4c4136' : '#3c1a5c', skin = dis ? '#c9b18c' : '#e6d6e0';
  const Q = rigOf((R, part) => {
    part('legL', R.root, 0, 0, 0, () => {}); part('legR', R.root, 0, 0, 0, () => {});
    part('rock', R.body, 0, 1.2, 0, b => { b.add(lathe([[.2, 0], [.27, -.2], [.42, -.7], [.62, -1.17], [.3, -1.18]]), robe, 0, 0, 0, { ao: .4 }); if (!dis) { b.add(tor(.61, .04), '#ffd24a', 0, -1.15, 0, { rx: 1.57, mat: 'metal' }); b.add(box(.16, 1.05, .06, .02), '#c4133a', 0, -.58, .41, { rx: -.33 }); } else for (let i = 0; i < 4; i++) b.add(box(.2, .2, .03, .02), ['#6b5a45', '#7c5b3a'][i % 2], Math.sin(i * 1.6) * .45, -.7, Math.cos(i * 1.6) * .45, { ry: i * 1.6 }); });
    part('torso', R.body, 0, 1.15, 0, b => { b.add(cyl(.25, .19, .5, 14), dis ? '#5d5041' : '#57267f', 0, .25, 0); if (!dis) { b.add(memo('kragen', () => new T.CylinderGeometry(.62, .24, .62, 16, 1, true, Math.PI * .55, Math.PI * .9)), '#c4133a', 0, .72, .02); const g = memo('kragen2', () => { const q = _gc.kragen.clone(); q.index.array.reverse(); const n = q.attributes.normal; for (let i = 0; i < n.array.length; i++) n.array[i] *= -1; return q; }); b.add(g, '#f4e3c0', 0, .72, .025); b.add(ico(.08), '#35ffb0', 0, .42, .23, { mat: 'metal' }); b.add(tor(.2, .03), '#ffd24a', 0, .5, 0, { rx: 1.57, mat: 'metal' }); } else { b.add(sph(.32), '#6b5a45', 0, .42, -.05, { sy: .6 }); } });
    part('head', R.body, 0, 1.95, 0, b => { b.add(sph(.32, 18, 14), skin, 0, 0, 0); for (const s of [-1, 1]) { b.add(sph(.05), dis ? '#ffdf5c' : '#7dff5a', s * .12, .02, .285, { mat: 'glow', sx: 1.2, sy: .7, sz: .5, rz: s * .3 }); b.add(box(.15, .03, .03, .01), dis ? '#999' : '#1a0f22', s * .13, .13, .29, { rz: s * .45 }); }
      if (dis) { b.add(cone(.07, .22, 8), '#b8966c', 0, -.06, .38, { rx: 1.8 }); b.add(sph(.42), '#4c4136', 0, .08, -.1, { ao: .4 }); b.add(cone(.2, .4, 10), '#4c4136', 0, .3, -.42, { rx: -1.4 }); }
      else { b.add(sph(.03), '#c9a8bc', 0, -.06, .32); b.add(sph(.36, 18, 14), '#1a0f22', 0, .08, -.08); b.add(cone(.1, .24, 4), '#1a0f22', 0, .28, .2, { rx: 2.6 }); b.add(cyl(.27, .25, .1, 16), '#ffd24a', 0, .36, -.05, { mat: 'metal' }); for (let i = 0; i < 7; i++) b.add(cone(.055, i ? .28 : .44, 5), '#ffd24a', Math.sin(i * .898) * .25, .5 + (i ? 0 : .06), -.05 + Math.cos(i * .898) * .25, { mat: 'metal' }); b.add(ico(.06), '#e2152b', 0, .4, .21, { mat: 'metal' }); }
      b.add(sph(.055), dis ? '#8c5a4a' : '#b0102e', 0, -.16, .28, { sx: 1.2, sy: .4, sz: .4 }); });
    for (const [n, s] of [['armL', -1], ['armR', 1]]) part(n, R.body, s * .29, 1.58, 0, b => { b.add(sph(.12), robe, 0, 0, 0); b.add(cyl(.07, .17, .46, 10), robe, 0, -.22, 0); b.add(sph(.08), skin, 0, -.5, 0); if (s < 0 && boss === 1) { b.add(cyl(.22, .16, .2, 12), '#d9a766', 0, -.62, .06); b.add(tor(.18, .02), '#e2152b', 0, -.52, .06, { rx: 1.3 }); } if (s < 0 && boss === 2) { b.add(box(.36, .08, .05, .02), '#35c06a', 0, -.56, .1, { mat: 'metal' }); for (let i = 0; i < 6; i++) b.add(cone(.02, .24, 5), '#7dff5a', -.15 + i * .06, -.7, .1, { rx: Math.PI, mat: 'glow' }); } if (s < 0 && boss >= 3) { b.add(sph(.15), '#e2152b', 0, -.62, .1, { mat: 'metal' }); b.add(sph(.151), '#6bff4a', .03, -.6, .1, { s: .98, sx: .8 }); } });
    part('hand', R.armR, 0, -.5, .03, b => { b.add(cyl(.035, .045, 1.5, 8), dis ? '#7a4a22' : '#1a0f22', 0, .2, 0); if (dis) b.add(sph(.09), '#7a4a22', 0, .98, 0); else { b.add(tor(.2, .045), '#ffd24a', 0, 1.14, 0, { mat: 'metal' }); b.add(cyl(.18, .18, .05, 20), '#a8ff7a', 0, 1.14, 0, { rx: 1.57, mat: 'glow' }); } }); R.hand.rotation.x = .1;
  }); Q.float = 1; return Q;
}

/* ---------- Bewegung ---------- */
/* a: {t Zeit, v Tempo 0..1, atk 0..1 Schlagfortschritt oder -1, work Arbeitsart, dead 0..1, cast} */
function pose(R, a) {
  const w = Math.sin(a.t * (R.quad ? 13 : 11)) * a.v, idle = Math.sin(a.t * 2.4) * .03;
  if (R.legL) { R.legL.rotation.x = w * .85; R.legR.rotation.x = -w * .85; } if (R.leg3) { R.leg3.rotation.x = w * .85; R.leg4.rotation.x = -w * .85; }
  R.body.position.y = Math.abs(w) * .06 + idle * .5; R.body.rotation.set(a.v * .1, 0, 0);
  if (R.head) R.head.rotation.set(idle, 0, w * .04);
  if (R.cape) R.cape.rotation.x = .12 + a.v * .5 + Math.sin(a.t * 5) * .05 * (1 + a.v); if (R.rock) R.rock.rotation.x = a.v * -.05; if (R.tail) R.tail.rotation.y = Math.sin(a.t * 7) * .4;
  if (R.bird) { const f = Math.sin(a.t * 16) * .75; R.armL.rotation.z = -f; R.armR.rotation.z = f; }
  else if (R.armL) { R.armL.rotation.set(-w * .8, 0, -.12 - idle); R.armR.rotation.set(w * .8, 0, .12 + idle); }
  if (R.hop) { R.body.position.y = Math.abs(w) * .3; R.body.scale.y = 1 + w * .08; }
  if (R.float) { R.body.position.y = .12 + Math.sin(a.t * 2) * .07; R.armR.rotation.x = -.5; }
  if (a.work === 'chop' || a.work === 'boom') { const s = Math.sin(a.t * 7); R.armR.rotation.x = -1.5 - s * 1.1; R.armL.rotation.x = -1.2 - s * .7; R.body.rotation.x = .12 - s * .16; }
  if (a.work === 'pick') { const s = Math.sin(a.t * 4); R.body.rotation.x = .45 + s * .2; R.armL.rotation.x = R.armR.rotation.x = -1 - s * .5; }
  if (a.atk >= 0) {
    const q = a.atk, k = q < .35 ? -(q / .35) : -1 + Math.min(1, (q - .35) / .22) * 2.2, e = q > .7 ? 1 - (q - .7) / .3 : 1;
    if (R.quad) { R.body.position.z = Math.max(0, k) * .4 * e; R.head.rotation.x = -k * .4 * e; } else if (R.bird) R.body.rotation.x = k * .5 * e; else if (R.hop) { R.body.scale.y = 1 + k * .2 * e; }
    else if (a.bow) { R.armR.rotation.set(-1.57, 0, 0); R.armL.rotation.set(-1.4, 0, .5); R.body.rotation.y = -.25; }
    else { const side = a.combo ? 1 : -1; R.armR.rotation.x = -1.4 - (a.combo ? .2 : -k * 1.1 * e); R.armR.rotation.z = a.combo ? k * 1.1 * e : .1; R.body.rotation.y = -k * .55 * e * side * -1; R.body.rotation.x = .1 + k * .14 * e; }
  } else R.body.position.z = 0;
  if (a.dead > 0) { R.root.rotation.z = Math.min(1, a.dead * 2) * 1.45; }
}
function flash(R, f) { R.mats.base.emissive.setScalar(f * .5); R.mats.metal.emissive.setScalar(f * .5); }

/* Kleine Sachen: Rohstoffe und Hindernisse */
function propModel(k) {
  const b = new Build(), r = rnd(k.length * 31 + 7);
  if (k === 'wood') { log(b, -.17, .16, 0, .9, .16, .15); log(b, .17, .16, 0, .9, .16, -.1); log(b, 0, .44, 0, .9, .16, .05); }
  if (k === 'stone') { b.add(ico(.36), '#aab5c2', -.1, .25, 0, { ry: 1 }); b.add(ico(.25), '#c9d2dc', .27, .16, .15); b.add(ico(.2), '#8d98a6', .1, .13, .34); }
  if (k === 'apple') { b.add(lathe([[0, .05], [.14, 0], [.32, .14], [.37, .36], [.28, .55], [.12, .6], [0, .53]]), '#e0202c', 0, 0, 0, { mat: 'metal', ao: .4 }); b.add(cyl(.025, .02, .22, 6), '#6b3f1d', .02, .64, 0, { rz: -.25 }); b.add(sph(.12), '#5cc93e', .15, .7, 0, { sy: .35, rz: .4 }); }
  if (k === 'gold') for (let i = 0; i < 6; i++) b.add(cyl(.24, .24, .09, 18), i % 2 ? '#ffb81c' : '#ffd84a', (i % 2) * .05 - (i > 3 ? -.22 : .1), .06 + (i > 3 ? (i - 4) : i) * .1, i > 3 ? .24 : 0, { mat: 'metal' });
  if (k === 'gem') { b.add(cone(.36, .46, 6), '#22c4b0', 0, .25, 0, { rx: Math.PI, mat: 'metal' }); b.add(cyl(.22, .36, .17, 6), '#7ff5e6', 0, .56, 0, { mat: 'metal' }); }
  if (k === 'xp') { const s = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, q = i % 2 ? .2 : .44; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } b.add(new T.ExtrudeGeometry(s, { depth: .1, bevelSize: .04, bevelThickness: .05, bevelSegments: 2 }), '#5ab8ff', 0, .45, 0, { mat: 'metal' }); }
  if (k === 'busch') { flowerBush(b, 0, .28, 0, 1.2, '#ff7ab0'); b.add(ico(.22, 1), '#4cae40', .3, .2, .1); }
  if (k === 'fels') rockPile(b, r, 0, 0, 5, '#a3adb9', .32);
  if (k === 'pilze') { mushroom(b, 0, 0, 1.7); mushroom(b, .3, .2, 1.1, '#e88a1c'); mushroom(b, -.26, .24, 1); }
  if (k === 'stumpf') { b.add(cyl(.27, .36, .36, 12), '#8c5426', 0, .18, 0); b.add(cyl(.24, .24, .02, 12), '#ecc587', 0, .37, 0); b.add(cyl(.12, .12, .025, 12), '#cf9c5a', 0, .37, 0); mushroom(b, .34, .2, .8, '#e88a1c'); }
  if (k === 'tanne' || k === 'laub' || k === 'apfel') treeInto(b, k);
  if (k === 'bomb') { b.add(sph(.3), '#e2152b', 0, 0, 0, { mat: 'metal' }); b.add(cyl(.03, .03, .2, 6), '#6b3f1d', 0, .35, 0); b.add(sph(.1), '#5cc93e', .1, .38, 0, { sy: .35 }); }
  if (k === 'gift') { b.add(sph(.3), '#5fd02c', 0, 0, 0, { mat: 'metal' }); b.add(cyl(.03, .03, .2, 6), '#2a1c30', 0, .35, 0); b.add(sph(.12), '#e2152b', .14, .1, .16); }
  if (k === 'pfeil') { b.add(cyl(.025, .025, .8, 6), '#ecc587', 0, 0, 0, { rx: 1.57 }); b.add(cone(.07, .2, 6), '#e4edf6', 0, 0, .48, { rx: 1.57, mat: 'metal' }); for (let i = 0; i < 3; i++) b.add(box(.02, .16, .2, .005), '#e2152b', 0, 0, -.36, { rz: i * 1.05 }); }
  if (k === 'vogel') { b.add(sph(.2), '#4aa8ff', 0, 0, 0, { sz: 1.4 }); b.add(sph(.14), '#6fc0ff', 0, .12, .24); b.add(cone(.05, .14, 6), '#ffb21c', 0, .11, .42, { rx: 1.57 }); b.add(sph(.12), '#fff', 0, -.08, .08); for (const s of [-1, 1]) b.add(box(.4, .04, .2, .02), '#2f86e0', s * .3, .05, 0, { rz: s * .3 }); }
  if (k === 'kampf') { b.pre = new T.Matrix4().makeRotationZ(.7).setPosition(.4, 0, 0); weaponInto(b, 'klinge'); b.pre = new T.Matrix4().makeRotationZ(-.7).setPosition(-.4, 0, .1); weaponInto(b, 'klinge'); b.pre = null; }
  if (k === 'hammer') { b.pre = new T.Matrix4().makeRotationZ(-.7); toolInto(b, 'hammer', 1.2); b.pre = null; }
  if (k === 'trank') { b.add(lathe([[0, 0], [.22, .02], [.32, .2], [.24, .42], [.1, .5], [.1, .66], [0, .66]]), '#ff4a6a', 0, 0, 0, { mat: 'metal' }); b.add(cyl(.09, .09, .12, 8), '#b5682c', 0, .7, 0); b.add(tor(.1, .025), '#ffd24a', 0, .6, 0, { rx: 1.57, mat: 'metal' }); }
  if (k === 'frost') { for (let i = 0; i < 3; i++) b.add(box(.95, .1, .1, .04), '#9ceaff', 0, .5, 0, { rz: i * 1.047, mat: 'metal' }); for (let i = 0; i < 6; i++) b.add(ico(.1), '#fff', Math.cos(i * 1.047) * .46, .5 + Math.sin(i * 1.047) * .46, 0, { mat: 'metal' }); b.add(ico(.15), '#fff', 0, .5, 0); }
  if (k === 'lied') { for (const s of [-1, 1]) { b.add(sph(.15), '#ffd24a', s * .24, .14, 0, { sx: 1.3, rz: .4, mat: 'metal' }); b.add(box(.06, .7, .06, .02), '#ffd24a', s * .24 + .14, .5, 0, { mat: 'metal' }); } b.add(box(.56, .13, .07, .03), '#ffd24a', .14, .84, 0, { rz: .1, mat: 'metal' }); }
  if (k === 'rolle') { for (let i = 0; i < 3; i++) b.add(tor(.3 - i * .06, .045, 4), ['#fff', '#cfeaff', '#8fd0ff'][i], i * .14, .4, i * .1, { rz: 1 }); }
  return b.mesh();
}

/* ---------- Vorschaubilder für Knöpfe und Karten ---------- */
const Thumb = {
  cache: {},
  get(key) {
    if (this.cache[key]) return this.cache[key];
    if (!this.r) {
      this.r = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); this.r.setSize(168, 168, false);
      this.s = new T.Scene(); this.s.add(new T.HemisphereLight(0xffffff, 0xb0a090, 2.6)); const d = new T.DirectionalLight(0xfff2dd, 3); d.position.set(-2, 4, 5); this.s.add(d);
      this.c = new T.OrthographicCamera(-1, 1, 1, -1, .1, 60);
    }
    const [k, a, l] = key.split(':'); let o, dir = [.75, .7, 1];
    if (k === 'b') { o = buildingModel(a, +l || 1); dir = [.8, .85, 1]; }
    else if (k === 'p') { o = propModel(a); if (['xp', 'kampf', 'hammer', 'frost', 'lied', 'rolle'].includes(a)) dir = [.12, .12, 1]; }
    else if (k === 'i') { o = this.item(a); dir = ITEMS[a].s === 'umhang' ? [.5, .25, -1] : [.35, .25, 1]; }
    else { const R = k === 'hero' ? heroRig(S.h.eq, S.h.dye) : k === 'koenigin' ? enemyRig('koenigin', +a || 3) : k === 'e' ? enemyRig(a) : dwarfRig(+k.slice(5)); o = R.root; dir = [.35, .15, 1]; if (k !== 'e') { R.legL.visible = R.legR.visible = false; if (R.hand) R.hand.visible = false; if (R.rock) R.rock.visible = false; } }
    this.s.add(o); o.updateMatrixWorld(true);
    let bb = new T.Box3().setFromObject(o); if (k === 'hero') bb.min.y = 1.1; if (k === 'koenigin') bb.min.y = 1.5; if (k.startsWith('zwerg')) bb.min.y = .35;
    const m0 = bb.getCenter(new T.Vector3()), c = this.c; c.position.copy(m0).add(new T.Vector3(...dir).normalize().multiplyScalar(20)); c.lookAt(m0); c.updateMatrixWorld();
    /* Bildausschnitt eng um das gezeichnete Modell legen */
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const cut = bb.min.y; o.traverseVisible(m => { const p = m.geometry && m.geometry.attributes.position; if (p) for (let i = 0; i < p.count; i += 2) { _v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); if (_v.y < cut - .01) continue; _v.applyMatrix4(c.matrixWorldInverse); x0 = Math.min(x0, _v.x); x1 = Math.max(x1, _v.x); y0 = Math.min(y0, _v.y); y1 = Math.max(y1, _v.y); } });
    const q = Math.max(x1 - x0, y1 - y0) * .53, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; c.left = cx - q; c.right = cx + q; c.bottom = cy - q; c.top = cy + q; c.updateProjectionMatrix();
    this.r.render(this.s, c); this.s.remove(o); o.traverse(m => m.geometry && m.geometry.dispose());
    return this.cache[key] = this.r.domElement.toDataURL();
  },
  item(id) {
    const it = ITEMS[id], b = new Build(), g = new T.Group();
    if (it.s === 'waffe') { b.pre = new T.Matrix4().makeRotationZ(-.7); weaponInto(b, id); b.pre = null; }
    if (it.s === 'kleid') { const c = it.dye; b.pre = new T.Matrix4(); HERO.kleidTorso(b, id, c); b.pre = new T.Matrix4().setPosition(0, .02, 0); HERO.kleidRock(b, id, c); for (const s of [-1, 1]) { b.pre = new T.Matrix4().makeRotationZ(s * .35).setPosition(s * .25, .36, 0); HERO.aermel(b, id, c); } }
    if (it.s === 'kopf') { b.add(sph(.42), '#2a2230', 0, .02, -.05); HERO.kopf(b, id); }
    if (it.s === 'umhang') { if (id === 'ohne') b.add(tor(.3, .06), '#b7a588', 0, 0, 0).add(box(.6, .07, .07, .02), '#b7a588', 0, 0, 0, { rz: .78 }); else HERO.umhang(b, id); }
    if (it.s === 'schuhe') for (const s of [-1, 1]) { b.pre = new T.Matrix4().makeRotationY(.7).setPosition(s * .13, 0, s * .08); HERO.schuh(b, id); }
    g.add(b.mesh()); return g;
  }
};
