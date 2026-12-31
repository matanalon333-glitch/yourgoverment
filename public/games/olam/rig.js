/* שלד דמות: מפרקים, אנימציה פרוצדורלית עם עץ ערבוב (עמידה/הליכה/ריצה/כיוון/כריעה), Foot IK, ו-Ragdoll בפגיעה */
import * as THREE from 'three';

const MATS = new Map();
const M = (hex, o = {}) => { const k = hex + JSON.stringify(o); if (!MATS.has(k)) MATS.set(k, new THREE.MeshStandardMaterial({ color: hex, roughness: .75, metalness: 0, ...o })); return MATS.get(k) };
const L = { thigh: .46, shin: .46, upper: .3, fore: .28, torso: .52, hipY: .97, hipX: .1, shX: .23 };
const GEO = {
  thigh: new THREE.BoxGeometry(.17, L.thigh, .19), shin: new THREE.BoxGeometry(.14, L.shin, .16), foot: new THREE.BoxGeometry(.13, .08, .26),
  upper: new THREE.BoxGeometry(.11, L.upper, .12), fore: new THREE.BoxGeometry(.1, L.fore, .11), hand: new THREE.BoxGeometry(.08, .1, .05),
  torso: new THREE.BoxGeometry(.44, L.torso, .25), pelvis: new THREE.BoxGeometry(.36, .2, .23), head: new THREE.IcosahedronGeometry(.13, 1),
  hair: new THREE.SphereGeometry(.137, 10, 6, 0, Math.PI * 2, 0, Math.PI * .55), cap: new THREE.CylinderGeometry(.15, .15, .08, 12), brim: new THREE.BoxGeometry(.22, .02, .13),
  shirt: new THREE.BoxGeometry(.16, .4, .02), tie: new THREE.BoxGeometry(.05, .34, .025), vest: new THREE.BoxGeometry(.46, .36, .27), neck: new THREE.CylinderGeometry(.05, .06, .08, 8)
};
const SKIN = [0xf1c9a5, 0xe0b08a, 0xc68b62, 0x9a6440, 0x6e452b];
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) };
const Y = new THREE.Vector3(0, 1, 0), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion();

export class Body {
  constructor(look = {}, rnd = Math.random) {
    const shirt = look.shirt ?? [0x3b6fb6, 0xc0392b, 0x2e8b57, 0xe0c040, 0xf4f4f4, 0x6c4a9e, 0x222222, 0xf08c4a][rnd() * 8 | 0];
    const pants = look.pants ?? [0x2b2f3a, 0x3a4a6b, 0x5b4a3a, 0x1d1d1d, 0x8a7a60][rnd() * 5 | 0];
    const skin = look.skin ?? SKIN[rnd() * SKIN.length | 0], hair = look.hair ?? [0x1a1410, 0x3b2a1a, 0x6b4a2a, 0xb08a50, 0x888888][rnd() * 5 | 0];
    const g = this.g = new THREE.Group(); g.userData.body = this; this.segs = [];
    const seg = (parent, geo, c, x, y, z, name) => { const m = new THREE.Mesh(geo, M(c)); m.position.set(x, y, z); m.castShadow = true; m.userData.body = this; m.userData.seg = name; parent.add(m); this.segs.push(m); return m };
    const piv = (parent, x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); parent.add(o); return o };
    this.hips = piv(g, 0, L.hipY, 0); this.spine = piv(this.hips, 0, .08, 0);
    seg(this.hips, GEO.pelvis, pants, 0, 0, 0, 'pelvis');
    this.torso = seg(this.spine, GEO.torso, shirt, 0, L.torso / 2, 0, 'torso');
    if (look.suit) { const s = new THREE.Mesh(GEO.shirt, M(0xf4f4f4)); s.position.set(0, .06, .126); this.torso.add(s); const t = new THREE.Mesh(GEO.tie, M(look.tie ?? 0x1f4fbf)); t.position.set(0, .03, .14); this.torso.add(t) }
    if (look.vest) { const v = new THREE.Mesh(GEO.vest, M(look.vest)); v.position.set(0, .04, 0); this.torso.add(v) }
    this.neck = piv(this.spine, 0, L.torso + .02, 0); const nk = new THREE.Mesh(GEO.neck, M(skin)); nk.position.y = .03; this.neck.add(nk);
    this.head = seg(this.neck, GEO.head, skin, 0, .17, 0, 'head');
    if (look.cap) { const c = new THREE.Mesh(GEO.cap, M(look.cap)); c.position.y = .1; this.head.add(c); const b = new THREE.Mesh(GEO.brim, M(look.cap)); b.position.set(0, .07, .1); this.head.add(b) }
    else { const h = new THREE.Mesh(GEO.hair, M(hair)); h.position.y = .01; this.head.add(h) }
    const arm = s => { const sh = piv(this.spine, s * L.shX, L.torso - .04, 0); const up = seg(sh, GEO.upper, look.suit ? shirt : shirt, 0, -L.upper / 2, 0, 'upper'); const el = piv(sh, 0, -L.upper, 0); const fo = seg(el, GEO.fore, look.suit ? shirt : skin, 0, -L.fore / 2, 0, 'fore'); const hd = new THREE.Mesh(GEO.hand, M(skin)); hd.position.y = -L.fore / 2 - .05; fo.add(hd); return { sh, el, up, fo, hand: hd } };
    const leg = s => { const hp = piv(this.hips, s * L.hipX, -.06, 0); const th = seg(hp, GEO.thigh, pants, 0, -L.thigh / 2, 0, 'thigh'); const kn = piv(hp, 0, -L.thigh, 0); const sn = seg(kn, GEO.shin, pants, 0, -L.shin / 2, 0, 'shin'); const ft = new THREE.Mesh(GEO.foot, M(look.shoes ?? 0x1a1a1a)); ft.position.set(0, -L.shin / 2 - .02, .05); sn.add(ft); return { hp, kn, th, sn, ft } };
    this.aL = arm(-1); this.aR = arm(1); this.lL = leg(-1); this.lR = leg(1);
    const s = look.scale ?? (.93 + rnd() * .14); g.scale.setScalar(s); this.scale = s;
    this.phase = rnd() * 6; this.sp = 0; this.w = { idle: 1, walk: 0, run: 0 }; this.down = false; this.rag = null;
  }
  /* עץ ערבוב: speed במטר/שנייה, aim 0..1, crouch 0..1, air 0..1. משקלי המצבים משתנים ברכות */
  animate(dt, p = {}) {
    if (this.rag) return;
    const v = p.speed ?? 0, aim = p.aim ?? 0, cr = p.crouch ?? 0, air = p.air ?? 0;
    this.sp += (v - this.sp) * Math.min(1, dt * 8);
    const s = this.sp, wWalk = smooth(.05, 1.4, s) * (1 - smooth(3.2, 5.8, s)), wRun = smooth(3.2, 5.8, s), wIdle = 1 - smooth(.05, 1.4, s);
    this.w = { idle: wIdle, walk: wWalk, run: wRun };
    const stride = 1.35 * (1 - wRun) + 2.5 * wRun; this.phase += s / stride * Math.PI * dt * (1 - air * .8);
    const ph = this.phase, sn = Math.sin(ph), cs = Math.cos(ph);
    const legA = wWalk * .55 + wRun * .95, kneeA = wWalk * .7 + wRun * 1.35, armA = wWalk * .45 + wRun * .9, bob = wWalk * .035 + wRun * .07, lean = wRun * .22 + wWalk * .04;
    const breathe = Math.sin(performance.now() * .002 + this.phase) * .012 * wIdle;
    // רגליים
    this.lL.hp.rotation.x = sn * legA - cr * 1.1 - air * .5; this.lR.hp.rotation.x = -sn * legA - cr * 1.1 + air * .2;
    this.lL.kn.rotation.x = Math.max(0, -cs) * kneeA + cr * 2 + air * .9; this.lR.kn.rotation.x = Math.max(0, cs) * kneeA + cr * 2 + air * .4;
    this.hips.position.y = L.hipY - Math.abs(sn) * bob * -1 - bob * .5 - cr * .42 + breathe;
    this.spine.rotation.x = lean + cr * .25; this.hips.rotation.y = sn * .08 * (wWalk + wRun);
    // ידיים: נדנוד מנוגד, או כיוון נשק / ידיים למעלה בפאניקה
    const aimR = aim, raise = p.raise ? 1 : 0;
    this.aL.sh.rotation.x = -sn * armA * (1 - raise) - raise * 2.9 - aimR * 1.2; this.aR.sh.rotation.x = sn * armA * (1 - aimR) * (1 - raise) - raise * 2.9 - aimR * 1.45;
    this.aL.sh.rotation.z = -.08 - raise * .3 + aimR * .5; this.aR.sh.rotation.z = .08 + raise * .3 - aimR * .12;
    this.aL.el.rotation.x = -(.15 + wRun * .9 + wWalk * .25) * (1 - raise) - aimR * .5; this.aR.el.rotation.x = -(.15 + wRun * .9 + wWalk * .25) * (1 - raise) * (1 - aimR);
    this.neck.rotation.x = -lean * .6 + (p.look ?? 0) * (1 - aimR * .3);
  }
  /* Foot IK: כל כף רגל נוחתת על הקרקע; האגן יורד כשהקרקע משופעת */
  footIK(groundAt, baseY) {
    if (this.rag) return;
    const g = this.g; g.updateMatrixWorld(true); let drop = 0; const res = [];
    for (const lg of [this.lL, this.lR]) { lg.ft.getWorldPosition(_v); const gy = groundAt(_v.x, _v.z) + .045 * this.scale, d = gy - _v.y; res.push([lg, gy, d]); if (d < drop) drop = d }
    // אם רגל אחת "באוויר" מעל מדרון יורד, מנמיכים את האגן עד חצי מטר
    const low = Math.max(-.35, Math.min(0, ...res.map(r => r[2])));
    this.hips.position.y += low / this.scale;
    g.updateMatrixWorld(true);
    for (const [lg, gy] of res) { // מקפלים ברך כך שכף הרגל לא תחדור לקרקע
      lg.ft.getWorldPosition(_v); const pen = gy - _v.y; if (pen <= 0) continue;
      const a = Math.min(1.4, pen / this.scale * 2.4); lg.hp.rotation.x -= a * .5; lg.kn.rotation.x += a;
    }
  }
  /* Ragdoll: חלקיקי Verlet עם אילוצי מרחק, כבידה והתנגשות בקרקע */
  ragdoll(impulse, hitPoint, groundAt) {
    if (this.rag) return; this.down = true; const g = this.g; g.updateMatrixWorld(true);
    const wp = o => o.getWorldPosition(new THREE.Vector3());
    const P = {
      head: wp(this.head), chest: wp(this.neck), pelvis: wp(this.hips),
      lS: wp(this.aL.sh), lE: wp(this.aL.el), lH: this.aL.hand.getWorldPosition(new THREE.Vector3()), rS: wp(this.aR.sh), rE: wp(this.aR.el), rH: this.aR.hand.getWorldPosition(new THREE.Vector3()),
      lHp: wp(this.lL.hp), lK: wp(this.lL.kn), lF: this.lL.ft.getWorldPosition(new THREE.Vector3()), rHp: wp(this.lR.hp), rK: wp(this.lR.kn), rF: this.lR.ft.getWorldPosition(new THREE.Vector3())
    };
    const pts = {}; for (const k in P) { const imp = impulse.clone().multiplyScalar(hitPoint ? Math.max(.15, 1 - P[k].distanceTo(hitPoint) * 1.2) : .5); pts[k] = { p: P[k].clone(), o: P[k].clone().sub(imp.multiplyScalar(1 / 60)) } }
    const C = [['head', 'chest'], ['chest', 'pelvis'], ['chest', 'lS'], ['chest', 'rS'], ['lS', 'rS'], ['lS', 'lE'], ['lE', 'lH'], ['rS', 'rE'], ['rE', 'rH'], ['pelvis', 'lHp'], ['pelvis', 'rHp'], ['lHp', 'rHp'], ['lHp', 'lK'], ['lK', 'lF'], ['rHp', 'rK'], ['rK', 'rF'], ['lS', 'lHp'], ['rS', 'rHp'], ['head', 'lS'], ['head', 'rS']]
      .map(([a, b]) => [pts[a], pts[b], P[a].distanceTo(P[b])]);
    // מפרקים את ההיררכיה: כל חלק גוף מונח בין שני חלקיקים בקואורדינטות עולם
    const parentWorld = g.parent; const vis = [['torso', 'chest', 'pelvis'], ['pelvis', 'pelvis', 'chest', .25], ['head', 'head', 'chest', 0], ['upperL', 'lS', 'lE'], ['foreL', 'lE', 'lH'], ['upperR', 'rS', 'rE'], ['foreR', 'rE', 'rH'], ['thighL', 'lHp', 'lK'], ['shinL', 'lK', 'lF'], ['thighR', 'rHp', 'rK'], ['shinR', 'rK', 'rF']];
    const meshes = { torso: this.torso, pelvis: this.segs[0], head: this.head, upperL: this.aL.up, foreL: this.aL.fo, upperR: this.aR.up, foreR: this.aR.fo, thighL: this.lL.th, shinL: this.lL.sn, thighR: this.lR.th, shinR: this.lR.sn };
    const s = this.scale; g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); g.scale.setScalar(1); g.updateMatrixWorld(true);
    if (parentWorld) { parentWorld.updateMatrixWorld(true) }
    const inv = parentWorld ? new THREE.Matrix4().copy(parentWorld.matrixWorld).invert() : new THREE.Matrix4();
    for (const k in meshes) { const m = meshes[k]; m.removeFromParent(); g.add(m); m.scale.setScalar(s) }
    while (this.hips.parent && this.hips.parent === g) { this.hips.removeFromParent() }
    this.rag = { pts: Object.values(pts), C, vis: vis.map(([k, a, b, f]) => [meshes[k], pts[a], pts[b], f]), inv, groundAt, t: 0, rest: 0 };
  }
  stepRag(dt) {
    const R = this.rag; if (!R) return; R.t += dt; const n = Math.min(3, Math.ceil(dt / .012)), h = dt / n;
    for (let it = 0; it < n; it++) {
      for (const q of R.pts) { const vx = (q.p.x - q.o.x) * .985, vy = (q.p.y - q.o.y) * .985, vz = (q.p.z - q.o.z) * .985; q.o.copy(q.p); q.p.x += vx; q.p.y += vy - 9.8 * h * h; q.p.z += vz;
        const gy = R.groundAt(q.p.x, q.p.z) + .06; if (q.p.y < gy) { q.p.y = gy; q.o.x += (q.p.x - q.o.x) * .35; q.o.z += (q.p.z - q.o.z) * .35 } }
      for (let k = 0; k < 6; k++)for (const [a, b, len] of R.C) { _v.subVectors(b.p, a.p); const d = _v.length() || 1e-4, f = (d - len) / d * .5; _v.multiplyScalar(f); a.p.add(_v); b.p.sub(_v) }
    }
    for (const [m, a, b, f] of R.vis) { // מיקום וסיבוב כל חלק בין שני החלקיקים
      _v.copy(a.p).applyMatrix4(R.inv); _w.copy(b.p).applyMatrix4(R.inv);
      if (f === 0) { m.position.copy(_v); continue }
      const dir = _w.clone().sub(_v); const len = dir.length(); m.position.copy(_v).addScaledVector(dir, f ?? .5); if (len > 1e-4) { m.quaternion.setFromUnitVectors(Y, dir.multiplyScalar(-1 / len)) }
    }
  }
  set opacity(v) { this.g.traverse(o => { if (o.isMesh) { if (!o.userData.own) { o.material = o.material.clone(); o.userData.own = 1 } o.material.transparent = v < 1; o.material.opacity = v } }) }
  meshes(out = []) { this.g.traverse(o => { if (o.isMesh && o.userData.seg) out.push(o) }); return out }
}
