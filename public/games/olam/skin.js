/* דמויות ממודלים חיצוניים (GLB, שלד Humanoid בסטנדרט Mixamo):
   עץ ערבוב אנימציות על קליפים אמיתיים, Foot IK דו-עצמי, Ragdoll על העצמות, ושקע (Socket) בעצם היד לנשק */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const cache = {};
export function loadGLB(url) { return cache[url] || (cache[url] = new Promise((res, rej) => new GLTFLoader().load(url, res, undefined, rej))) }
/* מניפסט נכסים: אם יש קובץ GLB בנתיב הזה הוא נטען, ואחרת המשחק משתמש במודל המובנה */
export const ASSETS = { hero: 'olam/models/Xbot.glb', police: 'olam/models/Soldier.glb', rifle: 'olam/models/rifle.glb', pistol: 'olam/models/pistol.glb', car: 'olam/models/car.glb', plane: 'olam/models/plane.glb' };
let MAN = null; const manifest = () => MAN || (MAN = fetch('olam/models/manifest.json').then(r => r.ok ? r.json() : {}).catch(() => ({})));
export async function tryGLB(key) { const m = await manifest(); if (!m[key]) return null; try { return await loadGLB('olam/models/' + m[key]) } catch (e) { return null } }

const norm = n => n.replace(/mixamorig[:_]?/i, '').replace(/[^A-Za-z0-9]/g, '').toLowerCase();
const Y = new THREE.Vector3(0, 1, 0), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
/* מסובב עצם (בעולם) כך שהכיוון אל עצם-הילד יצביע אל target */
function aimBone(bone, child, target) {
  bone.getWorldPosition(_a); child.getWorldPosition(_b); const cur = _b.sub(_a).normalize(), want = _c.copy(target).sub(_a).normalize();
  if (cur.lengthSq() < 1e-8 || want.lengthSq() < 1e-8) return;
  _q.setFromUnitVectors(cur, want); bone.getWorldQuaternion(_q2); _q2.premultiply(_q);
  const pq = new THREE.Quaternion(); bone.parent.getWorldQuaternion(pq); bone.quaternion.copy(pq.invert().multiply(_q2)); bone.updateMatrixWorld(true);
}

export class SkinChar {
  constructor(gltf, { tint = null, joints = null, scale = 1, walkSpeed = 1.45, runSpeed = 4.6 } = {}) {
    const g = this.g = new THREE.Group(); const m = this.model = SkeletonUtils.clone(gltf.scene); g.add(m); m.scale.multiplyScalar(scale); this.scale = scale;
    this.B = {}; m.traverse(o => { if (o.isBone) this.B[norm(o.name)] = o; if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; o.material = o.material.clone(); o.userData.skin = this;
      const nm = (o.material.name || '').toLowerCase(); if (tint != null && !nm.includes('joint')) { o.material.color.set(tint); o.material.roughness = .62 } if (joints != null && nm.includes('joint')) o.material.color.set(joints) } });
    this.mixer = new THREE.AnimationMixer(m); this.A = {};
    for (const clip of gltf.animations) { const k = clip.name.toLowerCase(); const c = clip.clone(); c.tracks = c.tracks.filter(t => !/position/.test(t.name) || /hips/i.test(t.name)); // נשארים במקום: תנועה רק מהבקר
      c.tracks.forEach(t => { if (/hips.*position/i.test(t.name)) { const v = t.values; for (let i = 0; i < v.length; i += 3) { v[i] = v[0]; v[i + 2] = v[2] } } });
      const a = this.mixer.clipAction(c); a.play(); a.setEffectiveWeight(0); this.A[k] = a }
    this.idle = this.A.idle; this.walk = this.A.walk; this.run = this.A.run;
    if (this.idle) this.idle.setEffectiveWeight(1);
    this.ws = walkSpeed; this.rs = runSpeed; this.sp = 0; this.down = false; this.rag = null;
    this.legs = ['left', 'right'].map(s => ({ up: this.B[s + 'upleg'], leg: this.B[s + 'leg'], foot: this.B[s + 'foot'] }));
  }
  /* עץ ערבוב: משקלים רציפים בין עמידה, הליכה וריצה לפי המהירות; קצב הקליפ מותאם למהירות האמיתית */
  animate(dt, p = {}) {
    if (this.rag) return;
    const v = p.speed ?? 0; this.sp += (v - this.sp) * Math.min(1, dt * 8); const s = this.sp;
    const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) };
    const wW = sm(.05, this.ws, s) * (1 - sm(this.ws * 1.6, this.rs, s)), wR = sm(this.ws * 1.6, this.rs, s), wI = 1 - sm(.05, this.ws, s);
    if (this.idle) this.idle.setEffectiveWeight(wI); if (this.walk) { this.walk.setEffectiveWeight(wW); this.walk.timeScale = Math.max(.4, s / this.ws) } if (this.run) { this.run.setEffectiveWeight(wR); this.run.timeScale = Math.max(.5, s / this.rs) }
    if (this.walk && this.run) { const pw = this.walk.time / this.walk.getClip().duration; if (wR > .02 && wW > .02) this.run.time = pw * this.run.getClip().duration }   // סנכרון שלבי הצעד
    this.mixer.update(dt);
    // שכבת כיוון נשק מעל האנימציה: יד ימין קדימה, גוף מסתובב מעט
    const aim = p.aim ?? 0; const B = this.B;
    if (aim > .5 && p.aimDir && B.rightarm && B.rightforearm && B.righthand) { // כיוון: הזרוע מצביעה לאן שהמצלמה מסתכלת (IK פשוט על עצמות הזרוע)
      this.g.updateMatrixWorld(true); const d = p.aimDir, sh = B.rightarm.getWorldPosition(new THREE.Vector3()), L1 = sh.distanceTo(B.rightforearm.getWorldPosition(_b)), L2 = B.rightforearm.getWorldPosition(_b).distanceTo(B.righthand.getWorldPosition(_c));
      const elbow = sh.clone().addScaledVector(d, L1 * .97).add(new THREE.Vector3(0, -.04, 0)), hand = sh.clone().addScaledVector(d, L1 + L2 * .98);
      aimBone(B.rightarm, B.rightforearm, elbow); aimBone(B.rightforearm, B.righthand, hand);
      if (p.twoHand && B.leftarm && B.leftforearm && B.lefthand) { const sl = B.leftarm.getWorldPosition(new THREE.Vector3()), sup = hand.clone().addScaledVector(d, .28); const mid = sl.clone().lerp(sup, .5).add(new THREE.Vector3(0, -.12, 0)); aimBone(B.leftarm, B.leftforearm, mid); aimBone(B.leftforearm, B.lefthand, sup) }
    } else if (aim > .01 && B.rightarm) { B.rightarm.rotation.z += .5 * aim }
    if (p.look && this.B.neck) this.B.neck.rotation.x += p.look;
    if (p.raise && this.B.rightarm) { this.B.rightarm.rotation.z += 2.2; this.B.leftarm.rotation.z -= 2.2 }
  }
  /* Foot IK דו-עצמי: הירך מכוונת כך שכף הרגל נוגעת בקרקע, הברך מתקפלת לפי חוק הקוסינוסים */
  footIK(groundAt) {
    if (this.rag || !this.legs[0].up) return; const g = this.g; g.updateMatrixWorld(true);
    const info = this.legs.map(L => { L.foot.getWorldPosition(_a); return { L, f: _a.clone(), gy: groundAt(_a.x, _a.z) + .08 * this.scale } });
    const lowest = Math.min(...info.map(i => i.gy - i.f.y)); const hips = this.B.hips;
    const drop = Math.max(-.4, Math.min(0, Math.min(...info.map(i => i.gy)) - Math.min(...info.map(i => i.f.y))));
    if (drop < -.01) { hips.position.y += drop / (hips.parent.getWorldScale(_b).y || 1); g.updateMatrixWorld(true) }
    for (const { L } of info) {
      L.up.getWorldPosition(_a); L.leg.getWorldPosition(_b); L.foot.getWorldPosition(_c);
      const H = _a.clone(), K = _b.clone(), F = _c.clone(), gy = groundAt(F.x, F.z) + .08 * this.scale; if (F.y >= gy - .005) continue;
      const T = new THREE.Vector3(F.x, gy, F.z), a = H.distanceTo(K), b = K.distanceTo(F), c = Math.min(a + b - .001, H.distanceTo(T));
      const ang = Math.acos(Math.min(1, Math.max(-1, (a * a + c * c - b * b) / (2 * a * c))));
      const toT = T.clone().sub(H).normalize(), bend = new THREE.Vector3().crossVectors(K.clone().sub(H), F.clone().sub(H)).normalize();
      if (bend.lengthSq() < 1e-6) bend.set(1, 0, 0).applyQuaternion(g.quaternion);
      const kneeDir = toT.clone().applyAxisAngle(bend, ang), Kt = H.clone().addScaledVector(kneeDir, a);
      aimBone(L.up, L.leg, Kt); aimBone(L.leg, L.foot, T);
    }
  }
  /* שקע בעצם היד: הקנה בכיוון האצבעות, החלק העליון של הנשק לכיוון האגודל (מחושב מהשלד עצמו) */
  socket(obj, bone = 'righthand') { const b = this.B[bone]; if (!b) return false; b.add(obj); const s = b.getWorldScale(new THREE.Vector3()); obj.scale.set(1, 1, 1).divide(s).multiplyScalar(this.scale);
    const side = bone.startsWith('right') ? 'right' : 'left', mid = this.B[side + 'handmiddle1'], th = this.B[side + 'handthumb1'];
    if (mid && th) { const z = mid.position.clone().normalize(), y = th.position.clone().sub(z.clone().multiplyScalar(th.position.dot(z))).normalize(), x = new THREE.Vector3().crossVectors(y, z); obj.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); obj.position.copy(mid.position).multiplyScalar(.35).addScaledVector(y, .02 / s.x) }
    return true }
  /* Ragdoll: חלקיקי Verlet בעמדות העצמות; העצמות מסתובבות בעקבות החלקיקים */
  ragdoll(impulse, point, groundAt) {
    if (this.rag) return; this.down = true; this.mixer.stopAllAction(); this.g.updateMatrixWorld(true); const B = this.B;
    const names = ['hips', 'spine2', 'head', 'leftarm', 'leftforearm', 'lefthand', 'rightarm', 'rightforearm', 'righthand', 'leftupleg', 'leftleg', 'leftfoot', 'rightupleg', 'rightleg', 'rightfoot'];
    const P = {}; for (const n of names) { if (!B[n]) return; const p = B[n].getWorldPosition(new THREE.Vector3()), k = point ? Math.max(.2, 1 - p.distanceTo(point) * 1.1) : .5, o = p.clone().sub(impulse.clone().multiplyScalar(k / 60)); P[n] = { p, o } }
    const pairs = [['hips', 'spine2'], ['spine2', 'head'], ['spine2', 'leftarm'], ['spine2', 'rightarm'], ['leftarm', 'rightarm'], ['leftarm', 'leftforearm'], ['leftforearm', 'lefthand'], ['rightarm', 'rightforearm'], ['rightforearm', 'righthand'], ['hips', 'leftupleg'], ['hips', 'rightupleg'], ['leftupleg', 'rightupleg'], ['leftupleg', 'leftleg'], ['leftleg', 'leftfoot'], ['rightupleg', 'rightleg'], ['rightleg', 'rightfoot'], ['leftarm', 'leftupleg'], ['rightarm', 'rightupleg'], ['head', 'leftarm'], ['head', 'rightarm']];
    const C = pairs.map(([a, b]) => [P[a], P[b], P[a].p.distanceTo(P[b].p)]);
    const up0 = P.spine2.p.clone().sub(P.hips.p).normalize(), side0 = P.rightupleg.p.clone().sub(P.leftupleg.p).normalize(), Q0 = B.hips.getWorldQuaternion(new THREE.Quaternion());
    this.rag = { P, C, groundAt, up0, side0, Q0, off: P.hips.p.clone().sub(B.hips.getWorldPosition(new THREE.Vector3())) };
  }
  stepRag(dt) {
    const R = this.rag; if (!R) return; const n = Math.min(3, Math.ceil(dt / .012)), h = dt / n, pts = Object.values(R.P);
    for (let it = 0; it < n; it++) {
      for (const q of pts) { const vx = (q.p.x - q.o.x) * .985, vy = (q.p.y - q.o.y) * .985, vz = (q.p.z - q.o.z) * .985; q.o.copy(q.p); q.p.x += vx; q.p.y += vy - 9.8 * h * h; q.p.z += vz; const gy = R.groundAt(q.p.x, q.p.z) + .07; if (q.p.y < gy) { q.p.y = gy; q.o.x += (q.p.x - q.o.x) * .4; q.o.z += (q.p.z - q.o.z) * .4 } }
      for (let k = 0; k < 6; k++)for (const [a, b, len] of R.C) { _a.subVectors(b.p, a.p); const d = _a.length() || 1e-4; _a.multiplyScalar((d - len) / d * .5); a.p.add(_a); b.p.sub(_a) }
    }
    const B = this.B, P = R.P;
    // האגן: מיקום מהחלקיק, סיבוב מבסיס (למעלה, צד) לעומת המצב ההתחלתי
    const basis = (u, s) => { const x = s.clone().normalize(), y = u.clone().sub(x.clone().multiplyScalar(u.dot(x))).normalize(), z = new THREE.Vector3().crossVectors(x, y); return new THREE.Matrix4().makeBasis(x, y, z) };
    const M0 = basis(R.up0, R.side0), M1 = basis(P.spine2.p.clone().sub(P.hips.p), P.rightupleg.p.clone().sub(P.leftupleg.p));
    const dq = new THREE.Quaternion().setFromRotationMatrix(M1.multiply(M0.invert())), wq = dq.multiply(R.Q0.clone());
    const hb = B.hips, pq = hb.parent.getWorldQuaternion(new THREE.Quaternion()); hb.quaternion.copy(pq.clone().invert().multiply(wq));
    const lp = hb.parent.worldToLocal(P.hips.p.clone().sub(R.off)); hb.position.copy(lp); hb.updateMatrixWorld(true);
    const ch = [['spine', 'spine2', 'spine2'], ['neck', 'head', 'head'], ['leftarm', 'leftforearm', 'leftforearm'], ['leftforearm', 'lefthand', 'lefthand'], ['rightarm', 'rightforearm', 'rightforearm'], ['rightforearm', 'righthand', 'righthand'], ['leftupleg', 'leftleg', 'leftleg'], ['leftleg', 'leftfoot', 'leftfoot'], ['rightupleg', 'rightleg', 'rightleg'], ['rightleg', 'rightfoot', 'rightfoot']];
    for (const [b, c, t] of ch) if (B[b] && B[c]) aimBone(B[b], B[c], P[t].p);
  }
  set opacity(v) { this.g.traverse(o => { if (o.isMesh) { o.material.transparent = v < 1; o.material.opacity = v } }) }
  meshes(out = []) { this.g.traverse(o => { if (o.isMesh) out.push(o) }); return out }
}
