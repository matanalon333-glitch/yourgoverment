/* חיים בעולם: דמויות, תנועת רכבים, שלטים וגרף רחובות. משותף לעיר בארץ ולערים בחו"ל */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Body } from './rig.js';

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

/* ===== דמות: עטיפה של השלד (rig.js) עם ממשק פשוט לקהל ולמשטרה ===== */
export class Person {
  constructor(look = {}, rnd = Math.random) { this.b = new Body(look, rnd); this.g = this.b.g; this.g.userData.person = this; this.g.traverse(o => { if (o.isMesh) o.userData.person = this }); this.crouch = 0 }
  pose(speed, dt) { if (this.b.rag) { this.b.stepRag(dt); return } this.b.animate(dt, { speed, raise: this.raise, crouch: this.crouch, aim: this.aim || 0 }) }
  get down() { return this.b.down }
  set down(v) { if (v && !this.b.rag) this.hit(new THREE.Vector3(0, 1.5, 0), null) }
  hit(impulse, point, groundAt) { this.b.ragdoll(impulse, point, groundAt || this.groundAt || (() => 0)) }
  set opacity(v) { this.b.opacity = v }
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
  constructor(root, graph, n, { ground, side = 6.4, rnd = Math.random, look, colliders = () => [], blocked = () => false } = {}) {
    this.root = root; this.G = graph; this.ground = ground; this.side = side; this.list = []; this.rnd = rnd; this.colliders = colliders; this.blocked = blocked;
    for (let i = 0; i < n; i++)this.spawn(look);
  }
  spawn(look) {
    const N = this.G.nodes, a = this.rnd() * N.length | 0; if (!N[a].nb.length) return;
    const p = new Person(look ? look(this.rnd) : {}, this.rnd); p.groundAt = this.ground; this.root.add(p.g);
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
      if (ag.st === 'cover' || ag.st === 'rejoin') { // ריצה למחסה מאחורי בניין, או חזרה למדרכה
        const tx = ag.st === 'cover' ? ag.tx : this.G.nodes[ag.a].x, tz = ag.st === 'cover' ? ag.tz : this.G.nodes[ag.a].z, dx = tx - ag.x, dz = tz - ag.z, d = Math.hypot(dx, dz), sp = ag.st === 'cover' ? 5.6 + ag.sp : ag.sp;
        if (d < .6) { if (ag.st === 'cover') { ag.st = 'hide'; ag.ht = 14 + this.rnd() * 8 } else { ag.st = 'walk'; ag.t = 0 } }
        else { let nx = ag.x + dx / d * sp * dt, nz = ag.z + dz / d * sp * dt; if (this.blocked(nx, nz)) { const sx = ag.x - dz / d * sp * dt, sz = ag.z + dx / d * sp * dt; if (!this.blocked(sx, sz)) { nx = sx; nz = sz } else { nx = ag.x + dz / d * sp * dt; nz = ag.z - dx / d * sp * dt } } ag.x = nx; ag.z = nz; ag.p.g.rotation.y = Math.atan2(dx, dz) }
        ag.p.g.position.set(ag.x, this.ground(ag.x, ag.z) + .02, ag.z); ag.p.crouch = 0; ag.p.raise = ag.st === 'cover'; ag.p.pose(sp, dt); continue }
      if (ag.st === 'hide') { ag.ht -= dt; ag.p.crouch = Math.min(1, ag.p.crouch + dt * 4); ag.p.raise = false; ag.p.pose(0, dt);
        if (ag.ht <= 0) { let best = 0, bd = 1e9; this.G.nodes.forEach((n, k) => { const d = Math.hypot(n.x - ag.x, n.z - ag.z); if (d < bd && n.nb.length) { bd = d; best = k } }); ag.a = best; ag.b = this.G.nodes[best].nb[0]; ag.st = 'rejoin'; ag.p.crouch = 0 } continue }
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
  panic(x, z, r) { // אזרחים בורחים למחסה: הצד של הבניין הקרוב שמוסתר מהיורה
    let n = 0; const C = this.colliders();
    for (const ag of this.list) {
      if (ag.st === 'down' || ag.st === 'hide' || ag.st === 'cover') continue; if (Math.hypot(ag.x - x, ag.z - z) > r) continue;
      let best = null, bd = 1e9;
      for (const b of C) { if (b.ang != null) continue; const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2; if (Math.hypot(cx - ag.x, cz - ag.z) > 60) continue;
        const dx = cx - x, dz = cz - z, L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L, hx = (b.maxX - b.minX) / 2 + .9, hz = (b.maxZ - b.minZ) / 2 + .9;
        const k = Math.min(Math.abs(ux) > 1e-3 ? hx / Math.abs(ux) : 1e9, Math.abs(uz) > 1e-3 ? hz / Math.abs(uz) : 1e9), tx = cx + ux * k, tz = cz + uz * k, d = Math.hypot(tx - ag.x, tz - ag.z) + Math.hypot(tx - x, tz - z) * -.2;
        if (d < bd) { bd = d; best = [tx, tz] } }
      if (best) { ag.st = 'cover'; ag.tx = best[0]; ag.tz = best[1] }
      else { const away = Math.hypot(this.G.nodes[ag.a].x - x, this.G.nodes[ag.a].z - z) > Math.hypot(this.G.nodes[ag.b].x - x, this.G.nodes[ag.b].z - z); if (!away && ag.st !== 'panic') { const t = ag.a; ag.a = ag.b; ag.b = t; ag.t = 1 - ag.t } ag.st = 'panic'; ag.pt = 20 }
      ag.wait = 0; n++;
    } return n }
  near(x, z, r) { let n = 0; for (const ag of this.list) if (ag.st !== 'down' && Math.hypot(ag.x - x, ag.z - z) < r) n++; return n }
  each(fn) { for (const ag of this.list) if (ag.st !== 'down') fn(ag) }
  meshes() { const out = []; for (const ag of this.list) if (ag.st !== 'down') ag.p.g.traverse(o => { if (o.isMesh) out.push(o) }); return out }
  hit(person, impulse, point) { const ag = person.agent; if (!ag || ag.st === 'down') return false; ag.st = 'down'; ag.dt = 0; ag.p.hit(impulse || new THREE.Vector3(0, 1.5, 0), point, this.ground); return true }
  clear() { this.list.forEach(a => this.root.remove(a.p.g)); this.list = [] }
}

/* ===== רכבים ===== */
const WHEEL = new THREE.CylinderGeometry(.36, .36, .26, 12).rotateZ(Math.PI / 2);
const RIM = new THREE.BoxGeometry(.28, .5, .1);
export function vehicle(kind = 'car', color = 0xcc3333) {
  const g = new THREE.Group(), add = (geo, c, x, y, z, o) => { if (geo === WHEEL) { const w = new THREE.Group(); w.position.set(x, y, z); const t = new THREE.Mesh(WHEEL, mat(0x111111)); t.castShadow = true; w.add(t); const r = new THREE.Mesh(RIM, mat(0x9aa0a8, { metalness: .7, roughness: .3 })); w.add(r); g.add(w); (g.userData.wheels = g.userData.wheels || []).push({ m: w, x, y, z, front: z > 0 }); return w } const m = new THREE.Mesh(geo, mat(c, o)); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m };
  g.userData.kind = kind;
  const glass = { roughness: .1, metalness: .6 };
  if (kind === 'bus') { add(new THREE.BoxGeometry(2.5, 4.2, 10.5), color, 0, 2.5, 0, { roughness: .45 }); add(new THREE.BoxGeometry(2.52, .9, 9.8), 0x1a2230, 0, 2.2, 0, glass); add(new THREE.BoxGeometry(2.52, .9, 9.8), 0x1a2230, 0, 3.9, 0, glass);[-3.6, 3.6].forEach(z => [-1.2, 1.2].forEach(x => add(WHEEL, 0x111111, x, .4, z))) }
  else if (kind === 'tram') { add(new THREE.BoxGeometry(2.4, 3.2, 18), color, 0, 2, 0, { roughness: .4 }); add(new THREE.BoxGeometry(2.42, 1.1, 17), 0x18222e, 0, 2.3, 0, glass); add(new THREE.BoxGeometry(.1, .1, 18), 0x333333, 0, 3.9, 0) }
  else if (kind === 'police') { add(new THREE.BoxGeometry(1.9, .8, 4.6), 0xf2f4f7, 0, .85, 0, { roughness: .35, metalness: .2 }); add(new THREE.BoxGeometry(1.7, .7, 2.4), 0x1a2433, 0, 1.55, -.2, glass); add(new THREE.BoxGeometry(1.92, .22, 4.62), 0x1f4fbf, 0, .9, 0);
    const r = add(new THREE.BoxGeometry(.55, .16, .3), 0xff2020, -.32, 1.98, -.2, { emissive: 0xff0000, emissiveIntensity: 2 }), b = add(new THREE.BoxGeometry(.55, .16, .3), 0x2040ff, .32, 1.98, -.2, { emissive: 0x0030ff, emissiveIntensity: 2 });
    g.userData.bar = [r, b];[-1.5, 1.5].forEach(z => [-.9, .9].forEach(x => add(WHEEL, 0x111111, x, .36, z))) }
  else if (kind === 'suv') { add(new THREE.BoxGeometry(2, 1, 4.7), color, 0, 1.05, 0, { roughness: .35, metalness: .3 }); add(new THREE.BoxGeometry(1.86, .8, 2.9), 0x1a2433, 0, 1.95, -.3, glass); add(new THREE.BoxGeometry(1.7, .08, 2.2), 0x222222, 0, 2.4, -.3);[-1.55, 1.55].forEach(z => [-.95, .95].forEach(x => add(WHEEL, 0x111111, x, .42, z))) }
  else if (kind === 'sport') { add(new THREE.BoxGeometry(1.95, .55, 4.5), color, 0, .62, 0, { roughness: .25, metalness: .5 }); add(new THREE.BoxGeometry(1.5, .45, 1.7), 0x10161f, 0, 1.08, -.4, glass); add(new THREE.BoxGeometry(1.9, .06, .4), color, 0, 1.05, -2.1, { roughness: .25, metalness: .5 });[-1.45, 1.45].forEach(z => [-.9, .9].forEach(x => add(WHEEL, 0x111111, x, .36, z))) }
  else { add(new THREE.BoxGeometry(1.8, .75, 4.3), color, 0, .8, 0, { roughness: .35, metalness: .3 }); add(new THREE.BoxGeometry(1.6, .65, 2.2), kind === 'cab' ? color : 0x1a2433, 0, 1.45, -.2, kind === 'cab' ? { roughness: .35 } : glass); if (kind === 'cab') add(new THREE.BoxGeometry(1.62, .4, 2.1), 0x1a2433, 0, 1.5, -.2, glass);[-1.4, 1.4].forEach(z => [-.85, .85].forEach(x => add(WHEEL, 0x111111, x, .36, z))) }
  // דלת הנהג (נפתחת), הגה, ודמות יושבת שמופיעה כשאתם נוהגים
  const D = { car: [1.8, .8, .72, 1.45], cab: [1.8, .8, .72, 1.45], police: [1.9, .85, .78, 1.55], suv: [2, 1.05, .98, 1.95], sport: [1.95, .62, .52, 1.08] }[kind];
  if (D) { const [w, y, h, roof] = D, pv = new THREE.Group(); pv.position.set(w / 2 + .02, y, .62); const body = g.children.find(o => o.isMesh);
    const pn = new THREE.Mesh(new THREE.BoxGeometry(.05, h, 1.2).translate(0, 0, -.6), body ? body.material : mat(color)); pn.castShadow = true; pv.add(pn);
    const win = new THREE.Mesh(new THREE.BoxGeometry(.04, Math.max(.3, roof - y - h / 2 - .08), 1.05).translate(0, (roof - y) / 2 + h / 4, -.62), mat(0x1a2433, glass)); win.material = win.material.clone(); win.material.transparent = true; win.material.opacity = .55; pv.add(win);
    const hd = new THREE.Mesh(new THREE.BoxGeometry(.05, .04, .18).translate(.03, .12, -.95), mat(0xb8bcc4, { metalness: .8, roughness: .3 })); pv.add(hd); g.add(pv); g.userData.door = pv;
    const sw = new THREE.Mesh(new THREE.TorusGeometry(.17, .025, 6, 18), mat(0x151515)); sw.position.set(.4, y + h / 2 + .12, .38); sw.rotation.x = -.35; g.add(sw); g.userData.wheel = sw;
    const dr = new THREE.Group(), suit = new THREE.MeshStandardMaterial({ color: 0x1d2336, roughness: .7 }); const t = new THREE.Mesh(new THREE.BoxGeometry(.42, .5, .26), suit); t.position.y = .25; const hdm = new THREE.Mesh(new THREE.SphereGeometry(.12, 12, 10), mat(0xd9b08a)); hdm.position.y = .62; const hair = new THREE.Mesh(new THREE.SphereGeometry(.125, 12, 8, 0, Math.PI * 2, 0, 1.3), mat(0x2a211b)); hair.position.y = .65;
    const ar = new THREE.Mesh(new THREE.BoxGeometry(.5, .1, .1), suit); ar.position.set(0, .38, .2); dr.add(t, hdm, hair, ar); dr.position.set(.4, y + h / 2 - .2, -.15); dr.visible = false; g.add(dr); g.userData.driver = dr; dr.userData.suit = suit }
  return g;
}
export class Traffic {
  constructor(root, graph, n, { ground, side = 2.4, kinds = [['car', null]], rnd = Math.random, speed = 9, lights = true, obstacles = () => [] } = {}) {
    this.G = graph; this.ground = ground; this.side = side; this.list = []; this.rnd = rnd; this.T = 0; this.obstacles = obstacles; this.root = root;
    const N = graph.nodes, cols = [0xb22222, 0x1f5fa8, 0xdddddd, 0x222222, 0x8a8f96, 0xe0b030, 0x2e7d4a];
    for (let i = 0; i < n; i++) { const a = rnd() * N.length | 0; if (!N[a].nb.length) continue; const [k, c] = kinds[rnd() * kinds.length | 0]; const v = vehicle(k, c ?? cols[rnd() * cols.length | 0]); root.add(v);
      this.list.push({ v, a, b: N[a].nb[rnd() * N[a].nb.length | 0], t: rnd() * .6, max: speed * (k === 'bus' || k === 'tram' ? .7 : 1) * (.8 + rnd() * .4), sp: 0, len: k === 'bus' ? 11 : k === 'tram' ? 18 : 4.6 }) }
    // רמזורים בצמתים עם 3 כיוונים ומעלה
    this.lights = []; if (lights) { const pole = new THREE.CylinderGeometry(.07, .07, 3.4, 6), box = new THREE.BoxGeometry(.3, .8, .3), lamp = new THREE.SphereGeometry(.1, 8, 6);
      N.forEach((nd, k) => { if (nd.nb.length < 3) return; nd.off = (k * 7.3) % 20; const g = new THREE.Group(); g.position.set(nd.x + 6.3, ground(nd.x + 6.3, nd.z + 6.3), nd.z + 6.3); const p = new THREE.Mesh(pole, mat(0x2a2d33)); p.position.y = 1.7; g.add(p); const b = new THREE.Mesh(box, mat(0x1a1c20)); b.position.y = 3.5; g.add(b);
        const ns = new THREE.Mesh(lamp, new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0x00ff66, emissiveIntensity: 0 })); ns.position.set(0, 3.65, .16); g.add(ns); const ew = new THREE.Mesh(lamp, new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xff2200, emissiveIntensity: 0 })); ew.position.set(0, 3.35, .16); g.add(ew);
        root.add(g); this.lights.push({ nd, ns, ew }) }) }
  }
  green(nd, ns) { if (nd.off == null) return true; return (((this.T + nd.off) % 20) < 10) === ns }   // צפון-דרום ירוק ב-10 השניות הראשונות של כל מחזור
  take(c) { const i = this.list.indexOf(c); if (i >= 0) this.list.splice(i, 1); return c.v }
  update(dt, panicAt) {
    const N = this.G.nodes; this.T += dt; const obs = this.obstacles();
    for (const l of this.lights) { const g = this.green(l.nd, true); l.ns.material.emissiveIntensity = g ? 2.5 : 0; l.ew.material.emissiveIntensity = g ? 0 : 2.5 }
    for (const c of this.list) {
      const A = N[c.a], B = N[c.b], dx = B.x - A.x, dz = B.z - A.z, L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L;
      let target = c.max * (panicAt ? 1.4 : 1);
      // רמזור: עוצרים לפני הצומת באדום
      const ns = Math.abs(uz) > Math.abs(ux), toNode = (1 - c.t) * L; if (toNode < 14 && toNode > 5 && !this.green(B, ns)) target = Math.min(target, Math.max(0, (toNode - 6) * 1.2));
      // שמירת מרחק מהרכב שלפנים
      for (const o of this.list) { if (o === c || o.a !== c.a || o.b !== c.b || o.t <= c.t) continue; const gap = (o.t - c.t) * L - (o.len + c.len) / 2; if (gap < 12) target = Math.min(target, Math.max(0, gap - 2) * .9) }
      // עצירה לפני הולך רגל, שחקן או רכב שחוסם
      const px = -dz / L, pz = dx / L, x = A.x + dx * c.t - px * this.side, z = A.z + dz * c.t - pz * this.side, fx = x + ux * (c.len / 2 + 3), fz = z + uz * (c.len / 2 + 3);
      for (const o of obs) if (Math.hypot(o[0] - fx, o[1] - fz) < 3.2) { target = 0; break }
      c.sp += Math.max(-9 * dt, Math.min(4 * dt, target - c.sp));
      c.t += c.sp * dt / L;
      if (c.t >= 1) { c.t = 0; const from = c.a; c.a = c.b; const nb = N[c.a].nb.filter(k => k !== from); c.b = (nb.length ? nb : N[c.a].nb)[this.rnd() * (nb.length || N[c.a].nb.length) | 0]; continue }
      c.v.position.set(x, this.ground(x, z) + .02, z); const ry = Math.atan2(dx, dz); c.v.rotation.y += (((ry - c.v.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 6);
      const W = c.v.userData.wheels; if (W) W.forEach(w => w.m.rotation.x += c.sp * dt / .36);
    }
  }
}
