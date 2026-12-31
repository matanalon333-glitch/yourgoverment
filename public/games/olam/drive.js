/* פיזיקת נהיגה: גוף קשיח, מתלים (קפיץ + בולם) לכל גלגל, חיכוך צמיגים אורכי ורוחבי (מעגל חיכוך), מנוע, בלמים ובלם יד */
import * as THREE from 'three';

const UPv = new THREE.Vector3(0, 1, 0);
export class Car {
  constructor(v, { ground, colliders, mass = 1300 } = {}) {
    this.v = v; this.ground = ground; this.colliders = colliders; this.m = mass;
    const kind = v.userData.kind; this.kind = kind; const big = kind === 'bus' || kind === 'tram';
    const w = big ? 2.5 : 1.85, h = big ? 3.5 : 1.4, d = big ? 10.5 : 4.4; this.dim = { w, h, d };
    if (big) this.m = 9000;
    this.I = new THREE.Vector3(this.m / 12 * (h * h + d * d), this.m / 12 * (w * w + d * d), this.m / 12 * (w * w + h * h));
    this.pos = v.position.clone(); this.q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, v.rotation.y, 0)); this.pos.y += .3;
    this.vel = new THREE.Vector3(); this.w = new THREE.Vector3();
    this.wheels = (v.userData.wheels || []).map(o => ({ m: o.m, loc: new THREE.Vector3(o.x, o.y + .03, o.z), front: o.front, comp: 0, spin: 0, contact: false, r: .36 }));
    this.k = this.m * 9.8 / Math.max(1, this.wheels.length) / .12; this.c = Math.sqrt(this.k * this.m / Math.max(1, this.wheels.length)) * .9; this.rest = .45;
    this.steer = 0; this.throttle = 0; this.brake = 0; this.hand = 0; this.speed = 0; this.crash = 0;
    this.engine = big ? 26000 : 9500; this.maxSteer = big ? .45 : .62;
  }
  input(f, s, hand, dt) { // f: -1..1 (גז/רוורס), s: -1..1 היגוי
    const fwd = this.fwdSpeed(); this.throttle = 0; this.brake = 0;
    if (f > 0) { if (fwd < -1) this.brake = 1; else this.throttle = f } else if (f < 0) { if (fwd > 1) this.brake = 1; else this.throttle = f * .55 }
    const lim = this.maxSteer * (1 - Math.min(.65, Math.abs(fwd) / 45)); this.steer += (s * lim - this.steer) * Math.min(1, dt * 6); this.hand = hand ? 1 : 0;
  }
  fwdSpeed() { return this.vel.dot(new THREE.Vector3(0, 0, 1).applyQuaternion(this.q)) }
  step(dt) {
    const n = Math.max(1, Math.ceil(dt / (1 / 120))), h = dt / n; this.crash = Math.max(0, this.crash - dt);
    for (let i = 0; i < n; i++) this.sub(h);
    this.speed = this.fwdSpeed();
    // ויזואלי: גוף + גלגלים (סיבוב, היגוי, גובה מתלה)
    this.v.position.copy(this.pos).addScaledVector(UPv.clone().applyQuaternion(this.q), -.3); this.v.quaternion.copy(this.q);
    for (const W of this.wheels) { W.spin += this.speed * dt / W.r; W.m.position.y = .24 + Math.min(W.comp, .4); /* מרכז הגלגל לפי כיווץ המתלה */ W.m.rotation.set(W.spin, W.front ? this.steer : 0, 0, 'YXZ') }
  }
  sub(h) {
    const F = new THREE.Vector3(0, -9.8 * this.m, 0), T = new THREE.Vector3(), q = this.q, up = UPv.clone().applyQuaternion(q), fwdB = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
    for (const W of this.wheels) {
      const A = W.loc.clone().applyQuaternion(q).add(this.pos), gy = this.ground(A.x, A.z), down = up.clone().negate();
      const dist = down.y < -.2 ? (A.y - gy) / -down.y : 99, comp = this.rest + W.r - dist; W.contact = comp > 0; W.comp = Math.max(0, comp);
      if (!W.contact) continue;
      const gn = this.normal(A.x, A.z), r = A.clone().sub(this.pos), vp = this.vel.clone().add(this.w.clone().cross(r));
      const vn = vp.dot(gn), Fs = Math.max(0, this.k * comp - this.c * vn);
      // כיוון הגלגל (קדמיים מסתובבים בהיגוי), מוטל על מישור הקרקע
      let fw = fwdB.clone(); if (W.front) fw.applyAxisAngle(up, this.steer); fw.addScaledVector(gn, -fw.dot(gn)).normalize(); const rt = gn.clone().cross(fw).normalize();
      const vlat = vp.dot(rt), vlong = vp.dot(fw), mu = 1.15 * (this.hand && !W.front ? .45 : 1);
      let fl = -vlat * this.m * 2.2 / this.wheels.length * 4, fx = 0;
      if (!W.front || this.kind === 'police') fx += this.throttle * this.engine / (this.kind === 'police' ? 4 : 2);
      if (this.brake) fx -= Math.sign(vlong) * Math.min(Math.abs(vlong) * this.m, this.m * 9.8 * .9) / this.wheels.length * 1.2;
      if (this.hand && !W.front) fx -= Math.sign(vlong) * Math.min(Math.abs(vlong) * this.m * .6, this.m * 4) / 2;
      fx -= vlong * 18;   // התנגדות גלגול
      const max = mu * Fs, tot = Math.hypot(fl, fx); if (tot > max) { fl *= max / tot; fx *= max / tot }   // מעגל החיכוך
      const f = gn.clone().multiplyScalar(Fs).addScaledVector(rt, fl).addScaledVector(fw, fx);
      F.add(f); T.add(r.cross(f));
    }
    // גרר אווירודינמי
    F.addScaledVector(this.vel, -this.vel.length() * 1.1);
    this.vel.addScaledVector(F, h / this.m);
    // טנזור אינרציה במערכת הגוף
    const qi = q.clone().invert(), tl = T.applyQuaternion(qi), wl = this.w.clone().applyQuaternion(qi);
    const Iw = new THREE.Vector3(wl.x * this.I.x, wl.y * this.I.y, wl.z * this.I.z), gyro = wl.clone().cross(Iw);
    wl.x += (tl.x - gyro.x) / this.I.x * h; wl.y += (tl.y - gyro.y) / this.I.y * h; wl.z += (tl.z - gyro.z) / this.I.z * h; wl.multiplyScalar(.998);
    this.w.copy(wl.applyQuaternion(q));
    this.pos.addScaledVector(this.vel, h);
    const wq = new THREE.Quaternion(this.w.x * h * .5, this.w.y * h * .5, this.w.z * h * .5, 0).multiply(q); q.x += wq.x; q.y += wq.y; q.z += wq.z; q.w += wq.w; q.normalize();
    // התנגשות בבניינים (קופסה מול קופסה, בקירוב לפי 4 פינות ומרכז)
    const hw = this.dim.w / 2, hd = this.dim.d / 2;
    for (const [lx, lz] of [[0, 0], [hw, hd], [-hw, hd], [hw, -hd], [-hw, -hd], [0, hd], [0, -hd]]) {
      const P = new THREE.Vector3(lx, 0, lz).applyQuaternion(q).add(this.pos);
      for (const b of this.colliders()) { if (P.y - .5 > b.top) continue; let push = null;
        if (b.ang != null) { const c = Math.cos(b.ang), s = Math.sin(b.ang), dx = P.x - b.cx, dz = P.z - b.cz; let px = dx * c - dz * s, pz = dx * s + dz * c; if (Math.abs(px) < b.hw && Math.abs(pz) < b.hd) { const ex = b.hw - Math.abs(px), ez = b.hd - Math.abs(pz); push = ex < ez ? new THREE.Vector3(Math.sign(px) * ex * c, 0, -Math.sign(px) * ex * s) : new THREE.Vector3(Math.sign(pz) * ez * s, 0, Math.sign(pz) * ez * c) } }
        else if (P.x > b.minX && P.x < b.maxX && P.z > b.minZ && P.z < b.maxZ) { const d = [P.x - b.minX, b.maxX - P.x, P.z - b.minZ, b.maxZ - P.z], m = Math.min(...d); push = m === d[0] ? new THREE.Vector3(-m, 0, 0) : m === d[1] ? new THREE.Vector3(m, 0, 0) : m === d[2] ? new THREE.Vector3(0, 0, -m) : new THREE.Vector3(0, 0, m) }
        if (push) { this.pos.add(push); const nrm = push.clone().normalize(), vn = this.vel.dot(nrm); if (vn < 0) { if (vn < -6) this.crash = Math.max(this.crash, Math.min(1, -vn / 25)); this.vel.addScaledVector(nrm, -vn * 1.35); this.vel.multiplyScalar(.85); this.w.multiplyScalar(.6) } }
      }
    }
    // גוף הרכב לא חודר לקרקע (למשל אחרי התהפכות)
    const gy = this.ground(this.pos.x, this.pos.z); if (this.pos.y < gy + .12) { this.pos.y = gy + .12; if (this.vel.y < 0) this.vel.y *= -.2 }
  }
  normal(x, z) { const e = .8, a = this.ground(x - e, z), b = this.ground(x + e, z), c = this.ground(x, z - e), d = this.ground(x, z + e); return new THREE.Vector3(a - b, 2 * e, c - d).normalize() }
  upright() { const up = UPv.clone().applyQuaternion(this.q); return up.y }
  flip() { const e = new THREE.Euler().setFromQuaternion(this.q, 'YXZ'); this.q.setFromEuler(new THREE.Euler(0, e.y, 0)); this.pos.y += 1.2; this.vel.set(0, 0, 0); this.w.set(0, 0, 0) }
}
