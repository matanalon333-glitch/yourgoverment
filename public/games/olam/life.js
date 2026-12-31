/* חיים בעולם: דמויות, תנועת רכבים, שלטים וגרף רחובות. משותף לעיר בארץ ולערים בחו"ל */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const MATS = new Map();
export function mat(hex, o = {}) { const k = hex + JSON.stringify(o); if (!MATS.has(k)) MATS.set(k, new THREE.MeshStandardMaterial({ color: hex, roughness: .8, metalness: 0, ...o })); return MATS.get(k) }
export function colorize(g, c) { const n = g.attributes.position.count, a = new Float32Array(n * 3), col = new THREE.Color(c); for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g }
export const merge = parts => mergeGeometries(parts.map(g => g.index ? g.toNonIndexed() : g));

/* טקסטורת טקסט (עברית מימין לשמאל) לשלטים */
export function textTexture(lines, { w = 512, h = 128, bg = '#1f3d8a', fg = '#fff', size = 64, rtl = true, border = null } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, w, h); if (border) { x.strokeStyle = border; x.lineWidth = Math.max(4, h * .05); x.strokeRect(x.lineWidth / 2, x.lineWidth / 2, w - x.lineWidth, h - x.lineWidth) }
  x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.direction = rtl ? 'rtl' : 'ltr';
  const L = [].concat(lines); L.forEach((t, i) => { const s = i === 0 ? size : size * .55; x.font = `700 ${s}px Heebo, "Secular One", Arial, sans-serif`; x.fillText(t, w / 2, h * (i + .5) / L.length + (L.length > 1 && i === 0 ? h * .04 : 0)) });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export function sign(text, wM, hM, opts = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(wM, hM), new THREE.MeshStandardMaterial({ map: textTexture(text, { w: 512, h: Math.round(512 * hM / wM), ...opts }), roughness: .6, emissive: 0xffffff, emissiveIntensity: .08, side: THREE.DoubleSide }));
  m.material.emissiveMap = m.material.map; return m;
}

/* ===== דמות: גוף, ראש, ידיים ורגליים מתנדנדות ===== */
const SKIN = [0xf1c9a5, 0xe0b08a, 0xc68b62, 0x9a6440, 0x6e452b];
const G = {
  leg: new THREE.BoxGeometry(.17, .84, .19).translate(0, -.42, 0),
  torso: new THREE.BoxGeometry(.46, .62, .26), arm: new THREE.BoxGeometry(.12, .6, .14).translate(0, -.3, 0),
  head: new THREE.IcosahedronGeometry(.14, 1), hair: new THREE.SphereGeometry(.148, 10, 6, 0, Math.PI * 2, 0, Math.PI * .55),
  cap: new THREE.CylinderGeometry(.16, .16, .08, 12).translate(0, .06, 0), brim: new THREE.BoxGeometry(.24, .02, .14).translate(0, .02, .12),
  vest: new THREE.BoxGeometry(.48, .4, .28)
};
export class Person {
  constructor(look = {}, rnd = Math.random) {
    const shirt = look.shirt ?? [0x3b6fb6, 0xc0392b, 0x2e8b57, 0xe0c040, 0xffffff, 0x6c4a9e, 0x222222, 0xf08c4a][rnd() * 8 | 0];
    const pants = look.pants ?? [0x2b2f3a, 0x3a4a6b, 0x5b4a3a, 0x1d1d1d, 0x8a7a60][rnd() * 5 | 0];
    const skin = SKIN[rnd() * SKIN.length | 0], hair = [0x1a1410, 0x3b2a1a, 0x6b4a2a, 0xb08a50, 0x888888][rnd() * 5 | 0];
    const g = this.g = new THREE.Group(); g.userData.person = this;
    const mk = (geo, c, x, y, z) => { const m = new THREE.Mesh(geo, mat(c)); m.position.set(x, y, z); m.castShadow = true; m.userData.person = this; g.add(m); return m };
    this.legL = mk(G.leg, pants, -.1, .86, 0); this.legR = mk(G.leg, pants, .1, .86, 0);
    mk(G.torso, shirt, 0, 1.17, 0); this.armL = mk(G.arm, shirt, -.3, 1.44, 0); this.armR = mk(G.arm, shirt, .3, 1.44, 0);
    mk(G.head, skin, 0, 1.64, 0);
    if (look.cap) { mk(G.cap, look.cap, 0, 1.72, 0); mk(G.brim, look.cap, 0, 1.72, 0) } else mk(G.hair, hair, 0, 1.65, 0);
    if (look.vest) mk(G.vest, look.vest, 0, 1.24, 0);
    const s = .92 + rnd() * .16; g.scale.set(s, s, s);
    this.phase = rnd() * 6; this.down = false; this.fallT = 0;
  }
  pose(speed, dt) {
    if (this.down) { this.fallT = Math.min(1, this.fallT + dt * 2.5); this.g.rotation.x = -Math.PI / 2 * this.fallT; this.g.position.y += 0; return }
    this.phase += dt * speed * 2.1; const a = Math.sin(this.phase) * Math.min(.75, speed * .14);
    this.legL.rotation.x = a; this.legR.rotation.x = -a; this.armL.rotation.x = -a * .9; this.armR.rotation.x = a * .9;
    if (this.raise) { this.armL.rotation.x = this.armR.rotation.x = -2.9 }
  }
  set opacity(v) { this.g.traverse(o => { if (o.isMesh) { if (!o.userData.own) { o.material = o.material.clone(); o.userData.own = 1 } o.material.transparent = v < 1; o.material.opacity = v } }) }
}

/* ===== גרף רחובות: צמתים ושכנים ===== */
export function gridGraph(cx, cz, step, radius, ok = () => true) {
  const nodes = [], idx = new Map(), R = Math.floor(radius / step);
  for (let j = -R; j <= R; j++)for (let i = -R; i <= R; i++) { if (Math.hypot(i, j) * step > radius || !ok(i, j)) continue; idx.set(i + ',' + j, nodes.length); nodes.push({ i, j, x: cx + i * step, z: cz + j * step, nb: [] }) }
  for (const n of nodes) for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = idx.get((n.i + di) + ',' + (n.j + dj)); if (k != null) n.nb.push(k) }
  return { nodes, idx, step };
}

/* ===== קהל: הולכי רגל על המדרכות, נכנסים לפאניקה ובורחים ===== */
export class Crowd {
  constructor(root, graph, n, { ground, side = 6.4, rnd = Math.random, look } = {}) {
    this.root = root; this.G = graph; this.ground = ground; this.side = side; this.list = []; this.rnd = rnd;
    for (let i = 0; i < n; i++)this.spawn(look);
  }
  spawn(look) {
    const N = this.G.nodes, a = this.rnd() * N.length | 0; if (!N[a].nb.length) return;
    const p = new Person(look ? look(this.rnd) : {}, this.rnd); this.root.add(p.g);
    const ag = { p, a, b: N[a].nb[this.rnd() * N[a].nb.length | 0], t: this.rnd(), sd: this.rnd() < .5 ? 1 : -1, sp: 1.1 + this.rnd() * .6, st: 'walk', pt: 0, dt: 0, x: 0, z: 0, wait: 0 };
    p.agent = ag; this.list.push(ag); this.place(ag, 0);
  }
  place(ag, dt) {
    const A = this.G.nodes[ag.a], B = this.G.nodes[ag.b], dx = B.x - A.x, dz = B.z - A.z, L = Math.hypot(dx, dz) || 1, px = -dz / L, pz = dx / L;
    ag.x = A.x + dx * ag.t + px * this.side * ag.sd; ag.z = A.z + dz * ag.t + pz * this.side * ag.sd;
    ag.p.g.position.set(ag.x, this.ground(ag.x, ag.z) + .02, ag.z); ag.p.g.rotation.y = Math.atan2(dx, dz);
  }
  update(dt, px, pz) {
    for (const ag of this.list) {
      if (ag.st === 'down') { ag.p.pose(0, dt); ag.dt += dt; if (ag.dt > 7) ag.p.opacity = Math.max(0, 1 - (ag.dt - 7) / 2); if (ag.dt > 9) ag.gone = true; continue }
      if (ag.wait > 0) { ag.wait -= dt; ag.p.pose(0, dt); continue }
      const N = this.G.nodes, A = N[ag.a], B = N[ag.b], L = Math.hypot(B.x - A.x, B.z - A.z) || 1;
      let sp = ag.sp; if (ag.st === 'panic') { sp = 5.2 + ag.sp; ag.pt -= dt; if (ag.pt <= 0) ag.st = 'walk' }
      ag.t += sp * dt / L;
      if (ag.t >= 1) {
        ag.t = 0; const from = ag.a; ag.a = ag.b; const nb = N[ag.a].nb.filter(k => k !== from), opts = nb.length ? nb : N[ag.a].nb;
        if (ag.st === 'panic') { let best = opts[0], bd = -1; for (const k of opts) { const d = Math.hypot(N[k].x - px, N[k].z - pz); if (d > bd) { bd = d; best = k } } ag.b = best }
        else { ag.b = opts[this.rnd() * opts.length | 0]; if (this.rnd() < .15) ag.wait = 1 + this.rnd() * 4 }
      }
      this.place(ag, dt); ag.p.pose(sp, dt); ag.p.raise = ag.st === 'panic' && ag.pt > 12;
    }
    const gone = this.list.filter(a => a.gone); if (gone.length) { gone.forEach(a => this.root.remove(a.p.g)); this.list = this.list.filter(a => !a.gone); setTimeout(() => gone.forEach(() => this.spawn()), 15000) }
  }
  panic(x, z, r) { let n = 0; for (const ag of this.list) { if (ag.st === 'down') continue; if (Math.hypot(ag.x - x, ag.z - z) < r) { const away = Math.hypot(this.G.nodes[ag.a].x - x, this.G.nodes[ag.a].z - z) > Math.hypot(this.G.nodes[ag.b].x - x, this.G.nodes[ag.b].z - z); if (!away && ag.st !== 'panic') { const t = ag.a; ag.a = ag.b; ag.b = t; ag.t = 1 - ag.t } ag.st = 'panic'; ag.pt = 20; ag.wait = 0; n++ } } return n }
  near(x, z, r) { let n = 0; for (const ag of this.list) if (ag.st !== 'down' && Math.hypot(ag.x - x, ag.z - z) < r) n++; return n }
  meshes() { const out = []; for (const ag of this.list) if (ag.st !== 'down') ag.p.g.traverse(o => { if (o.isMesh) out.push(o) }); return out }
  hit(person) { const ag = person.agent; if (!ag || ag.st === 'down') return false; ag.st = 'down'; ag.dt = 0; ag.p.down = true; return true }
  clear() { this.list.forEach(a => this.root.remove(a.p.g)); this.list = [] }
}

/* ===== רכבים ===== */
const WHEEL = new THREE.CylinderGeometry(.36, .36, .26, 12).rotateZ(Math.PI / 2);
export function vehicle(kind = 'car', color = 0xcc3333) {
  const g = new THREE.Group(), add = (geo, c, x, y, z, o) => { const m = new THREE.Mesh(geo, mat(c, o)); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m };
  const glass = { roughness: .1, metalness: .6 };
  if (kind === 'bus') { add(new THREE.BoxGeometry(2.5, 4.2, 10.5), color, 0, 2.5, 0, { roughness: .45 }); add(new THREE.BoxGeometry(2.52, .9, 9.8), 0x1a2230, 0, 2.2, 0, glass); add(new THREE.BoxGeometry(2.52, .9, 9.8), 0x1a2230, 0, 3.9, 0, glass);[-3.6, 3.6].forEach(z => [-1.2, 1.2].forEach(x => add(WHEEL, 0x111111, x, .4, z))) }
  else if (kind === 'tram') { add(new THREE.BoxGeometry(2.4, 3.2, 18), color, 0, 2, 0, { roughness: .4 }); add(new THREE.BoxGeometry(2.42, 1.1, 17), 0x18222e, 0, 2.3, 0, glass); add(new THREE.BoxGeometry(.1, .1, 18), 0x333333, 0, 3.9, 0) }
  else if (kind === 'police') { add(new THREE.BoxGeometry(1.9, .8, 4.6), 0xf2f4f7, 0, .85, 0, { roughness: .35, metalness: .2 }); add(new THREE.BoxGeometry(1.7, .7, 2.4), 0x1a2433, 0, 1.55, -.2, glass); add(new THREE.BoxGeometry(1.92, .22, 4.62), 0x1f4fbf, 0, .9, 0);
    const r = add(new THREE.BoxGeometry(.55, .16, .3), 0xff2020, -.32, 1.98, -.2, { emissive: 0xff0000, emissiveIntensity: 2 }), b = add(new THREE.BoxGeometry(.55, .16, .3), 0x2040ff, .32, 1.98, -.2, { emissive: 0x0030ff, emissiveIntensity: 2 });
    g.userData.bar = [r, b];[-1.5, 1.5].forEach(z => [-.9, .9].forEach(x => add(WHEEL, 0x111111, x, .36, z))) }
  else { add(new THREE.BoxGeometry(1.8, .75, 4.3), color, 0, .8, 0, { roughness: .35, metalness: .3 }); add(new THREE.BoxGeometry(1.6, .65, 2.2), kind === 'cab' ? color : 0x1a2433, 0, 1.45, -.2, kind === 'cab' ? { roughness: .35 } : glass); if (kind === 'cab') add(new THREE.BoxGeometry(1.62, .4, 2.1), 0x1a2433, 0, 1.5, -.2, glass);[-1.4, 1.4].forEach(z => [-.85, .85].forEach(x => add(WHEEL, 0x111111, x, .36, z))) }
  return g;
}
export class Traffic {
  constructor(root, graph, n, { ground, side = 2.4, kinds = [['car', null]], rnd = Math.random, speed = 9 } = {}) {
    this.G = graph; this.ground = ground; this.side = side; this.list = []; this.rnd = rnd;
    const N = graph.nodes, cols = [0xb22222, 0x1f5fa8, 0xdddddd, 0x222222, 0x8a8f96, 0xe0b030, 0x2e7d4a];
    for (let i = 0; i < n; i++) { const a = rnd() * N.length | 0; if (!N[a].nb.length) continue; const [k, c] = kinds[rnd() * kinds.length | 0]; const v = vehicle(k, c ?? cols[rnd() * cols.length | 0]); root.add(v);
      this.list.push({ v, a, b: N[a].nb[rnd() * N[a].nb.length | 0], t: rnd(), sp: speed * (k === 'bus' || k === 'tram' ? .7 : 1) * (.8 + rnd() * .4), stop: 0 }) }
  }
  update(dt, panicAt) {
    const N = this.G.nodes;
    for (const c of this.list) {
      if (c.stop > 0) { c.stop -= dt; continue }
      const A = N[c.a], B = N[c.b], dx = B.x - A.x, dz = B.z - A.z, L = Math.hypot(dx, dz) || 1;
      c.t += c.sp * (panicAt ? 1.5 : 1) * dt / L;
      if (c.t >= 1) { c.t = 0; const from = c.a; c.a = c.b; const nb = N[c.a].nb.filter(k => k !== from); c.b = (nb.length ? nb : N[c.a].nb)[this.rnd() * (nb.length || N[c.a].nb.length) | 0]; if (this.rnd() < .2) c.stop = 1 + this.rnd() * 2; continue }
      const px = -dz / L, pz = dx / L, x = A.x + dx * c.t - px * this.side, z = A.z + dz * c.t - pz * this.side;
      c.v.position.set(x, this.ground(x, z) + .02, z); c.v.rotation.y = Math.atan2(dx, dz);
    }
  }
}
