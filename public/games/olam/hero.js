/* הדמות שלכם: בקר גוף שלישי מבוסס פיזיקה (תאוצה והאטה הדרגתיות, כבידה, קפיצה), מצלמה עם התנגשויות, וכניסה לכל רכב */
import * as THREE from 'three';
import { Body } from './rig.js';
import { Car } from './drive.js';
import { Person } from './life.js';
import { SkinChar } from './skin.js';
import { pistol, rifle, weaponModel } from './weapons.js';
import { CATALOG } from './interior.js';

export function initHero(ctx) {
  const P = ctx.P, I = ctx.input;
  const look = ctx.look || {};
  const suitColor = () => (CATALOG.suits.find(x => x.id === ctx.PS.equip?.suit) || CATALOG.suits[0]).c;
  const makeBody = () => ctx.assets?.hero ? new SkinChar(ctx.assets.hero, { tint: suitColor(), joints: 0xd9b08a }) : new Body({ suit: true, shirt: suitColor(), pants: suitColor(), tie: look.tie ?? 0x1f4fbf, skin: look.skin, hair: look.hair, scale: 1, shoes: 0x0c0c0c });
  let body = makeBody(); ctx.scene.add(body.g);
  // הנשק בשקע עצם היד הימנית (מודל GLB אם יש, אחרת מובנה)
  const guns = { pistol: pistol(), rifle: rifle() }; let gun = new THREE.Group(); gun.add(guns.pistol, guns.rifle); guns.rifle.visible = false;
  const tip = new THREE.Object3D(); gun.add(tip);
  function mountGun() { gun.removeFromParent(); if (body instanceof SkinChar) { body.socket(gun) } else { gun.rotation.set(-Math.PI / 2, 0, 0); gun.position.set(0, -.07, .02); body.aR.hand.add(gun) } }
  mountGun(); gun.visible = false;
  ['pistol', 'rifle'].forEach(k => weaponModel(k).then(m => { if (!m || (!m.children.length)) return; gun.remove(guns[k]); m.visible = guns[k].visible; m.userData.muzzle = m.userData.muzzle || guns[k].userData.muzzle; guns[k] = m; gun.add(m) }));
  const H = { get body() { return body }, vx: 0, vz: 0, vy: 0, yaw: P.yaw + Math.PI, cam: 'tp', camD: 4.3, car: null, ground: true, aiming: false, dead: false };
  const feet = () => P.y - 1.7;
  const hg = (x, z) => ctx.ground(x, z) + ctx.surf(x, z);
  const engine = { o: null };

  function inputVec() {
    let f = (ctx.keys.KeyW || ctx.keys.ArrowUp ? 1 : 0) - (ctx.keys.KeyS || ctx.keys.ArrowDown ? 1 : 0) - I.joy.y, s = (ctx.keys.KeyD || ctx.keys.ArrowRight ? 1 : 0) - (ctx.keys.KeyA || ctx.keys.ArrowLeft ? 1 : 0) + I.joy.x;
    const l = Math.hypot(f, s); if (l > 1) { f /= l; s /= l } return [f, s];
  }
  function walk(dt) {
    const [f, s] = inputVec(), run = ctx.keys.ShiftLeft || ctx.keys.ShiftRight || Math.hypot(I.joy.x, I.joy.y) > .92, aim = H.aiming;
    const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw);
    const g = ctx.ground(P.x, P.z), water = g < -.3, vmax = aim ? 1.9 : run ? 6.6 : 2.4, slow = water ? .45 : 1;
    const tx = (fx * f + rx * s) * vmax * slow, tz = (fz * f + rz * s) * vmax * slow;
    // תאוצה והאטה הדרגתיות (מהירה יותר בהאטה, איטית באוויר)
    const acc = (H.ground ? (Math.hypot(tx, tz) > .01 ? 14 : 18) : 3) * dt, dx = tx - H.vx, dz = tz - H.vz, dl = Math.hypot(dx, dz);
    if (dl > acc && dl > 1e-6) { H.vx += dx / dl * acc; H.vz += dz / dl * acc } else { H.vx = tx; H.vz = tz }
    const nx = P.x + H.vx * dt, nz = P.z + H.vz * dt, ng = ctx.ground(nx, nz);
    if (ng - g < 1.4 * Math.max(2, Math.hypot(H.vx, H.vz)) * dt + .05 || ng < g) { P.x = nx; P.z = nz } else { H.vx *= .3; H.vz *= .3 }
    const c = ctx.collide(P.x, P.z, P.y); if (c) { P.x = c[0]; P.z = c[1] }
    const fl = Math.max(hg(P.x, P.z), -1.1) + 1.7; H.vy -= 22 * dt; P.y += H.vy * dt;
    if (P.y <= fl) { if (!H.ground && H.vy < -14) { ctx.hurt?.(Math.min(60, (-H.vy - 14) * 6)) } P.y = fl; H.vy = 0; H.ground = true } else if (P.y > fl + .25) H.ground = false;
    if ((ctx.keys.Space || I.up) && H.ground && !H.jumpLock) { H.vy = 6.8; H.ground = false; H.jumpLock = true } if (!ctx.keys.Space && !I.up) H.jumpLock = false;
    // כיוון הגוף: לכיוון התנועה, או לכיוון המבט בזמן כיוון נשק
    const sp = Math.hypot(H.vx, H.vz); let ty = H.yaw; if (aim) ty = P.yaw + Math.PI; else if (sp > .25) ty = Math.atan2(H.vx, H.vz);
    H.yaw += (((ty - H.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * (aim ? 20 : 10));
    body.g.position.set(P.x, feet(), P.z); body.g.rotation.y = H.yaw;
    const ad = new THREE.Vector3(-Math.sin(P.yaw) * Math.cos(P.pitch), Math.sin(P.pitch), -Math.cos(P.yaw) * Math.cos(P.pitch)); body.animate(dt, { speed: sp, aim: aim ? 1 : (ctx.PS.armed ? .35 : 0), aimDir: ad, twoHand: ctx.PS.equip?.weapon === 'rifle', air: H.ground ? 0 : 1, look: -P.pitch * .5 });
    body.footIK(hg);
  }
  function fly(dt) {
    const [f, s] = inputVec(), run = ctx.keys.ShiftLeft || ctx.keys.ShiftRight, sp = run ? 160 : 45, cp = Math.cos(P.pitch), sp2 = Math.sin(P.pitch);
    const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw);
    P.x += (fx * cp * f + rx * s) * sp * dt; P.z += (fz * cp * f + rz * s) * sp * dt; P.y += (sp2 * f + ((ctx.keys.Space || I.up) ? 1 : 0) - ((ctx.keys.KeyC || ctx.keys.ControlLeft || I.down) ? 1 : 0)) * sp * dt;
    P.y = Math.min(2500, Math.max(P.y, Math.max(ctx.ground(P.x, P.z), -1.1) + 2.2)); const c = ctx.collide(P.x, P.z, P.y); if (c) { P.x = c[0]; P.z = c[1] }
  }
  const _f = new THREE.Vector3(), _r = new THREE.Vector3(), _p = new THREE.Vector3();
  function camera(dt) {
    const cam = ctx.camera, rec = ctx.recoil || { p: 0, y: 0 };
    cam.rotation.set(P.pitch + rec.p, P.yaw + rec.y, 0, 'YXZ');
    if (P.fly || H.cam === 'fp') { cam.position.set(P.x, P.fly ? P.y : feet() + 1.66, P.z); return }
    const pv = _p.set(P.x, feet() + 1.55, P.z); _f.set(-Math.sin(P.yaw) * Math.cos(P.pitch), Math.sin(P.pitch), -Math.cos(P.yaw) * Math.cos(P.pitch)); _r.set(Math.cos(P.yaw), 0, -Math.sin(P.yaw));
    const off = H.aiming ? .62 : .5, want = H.aiming ? 1.8 : 4.3;
    // המצלמה לא נכנסת לקירות או לקרקע: מקצרים את הזרוע עד הנקודה החופשית
    let d = want; for (let t = .4; t <= want; t += .25) { const x = pv.x - _f.x * t + _r.x * off * Math.min(1, t), y = pv.y - _f.y * t, z = pv.z - _f.z * t + _r.z * off * Math.min(1, t); const I0 = ctx.inside, out = I0 && (Math.abs(x - I0.x) > I0.w / 2 - .5 || Math.abs(z - I0.z) > I0.d / 2 - .5 || y > I0.H + .3 + (I0.type === 'knesset' ? 11 : 3.9)); if (y < hg(x, z) + .3 || ctx.blocked(x, z, y) || out) { d = Math.max(.35, t - .3); break } }
    H.camD += (d - H.camD) * Math.min(1, dt * (d < H.camD ? 18 : 4));
    cam.position.set(pv.x - _f.x * H.camD + _r.x * off, pv.y - _f.y * H.camD + .1, pv.z - _f.z * H.camD + _r.z * off);
    body.g.visible = H.camD > .7;
  }
  /* ===== רכבים: כניסה, נהיגה ויציאה ===== */
  function nearCar() {
    if (ctx.mode !== 'world') return null; let best = null, bd = 3.8;
    const consider = (v, meta) => { const d = Math.hypot(v.position.x - P.x, v.position.z - P.z); if (d < bd) { bd = d; best = { v, ...meta } } };
    ctx.city.traffic.list.forEach(c => consider(c.v, { traffic: c, police: c.v.userData.kind === 'police' }));
    (ctx.city.parked || []).forEach(p => consider(p.v, p));
    return best;
  }
  H.nearCar = nearCar;
  function enter(c) {
    if (ctx.REAL && !c.official) { ctx.say('כאן אתם נוסעים רק ברכב השרד שלכם'); return }
    if (c.traffic) { ctx.city.traffic.take(c.traffic); const dr = new Person({}); dr.groundAt = hg; ctx.city.root.add(dr.g); const ang = Math.random() * 6; const r = { p: dr, x: c.v.position.x + 2, z: c.v.position.z, a: ang, t: 0 }; fleeing.push(r) }
    if (!c.official && !c.owned) ctx.crime?.(c.police ? 'copcar' : 'car');
    const meta = ctx.city.parked?.find(p => p.v === c.v); if (meta) { meta.owned = true; ctx.city.parked.splice(ctx.city.parked.indexOf(meta), 1) }
    H.car = c.car || new Car(c.v, { ground: hg, colliders: () => ctx.colliders() }); H.car.meta = { official: c.official, police: c.police };
    body.g.visible = false; ctx.holster?.(); ctx.say((c.official ? 'רכב השרד שלכם' : c.police ? 'ניידת משטרה' : 'רכב') + ' · F ליציאה, רווח לבלם יד');
    try { const a = ctx.audio(); const o = a.createOscillator(), g = a.createGain(), f = a.createBiquadFilter(); o.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 500; g.gain.value = .025; o.connect(f).connect(g).connect(a.destination); o.start(); engine.o = o; engine.g = g } catch (e) { }
  }
  function exit() {
    const car = H.car, q = car.q, r = new THREE.Vector3(-1, 0, 0).applyQuaternion(q); let x = car.pos.x + r.x * 2.3, z = car.pos.z + r.z * 2.3; if (ctx.blocked(x, z)) { x = car.pos.x - r.x * 2.3; z = car.pos.z - r.z * 2.3 }
    P.x = x; P.z = z; P.y = hg(x, z) + 1.8; H.vx = H.vy = H.vz = 0; (ctx.city.parked = ctx.city.parked || []).push({ v: car.v, car, owned: true, official: car.meta.official, police: car.meta.police }); H.car = null; body.g.visible = true;
    if (engine.o) { engine.o.stop(); engine.o = null }
  }
  H.toggleCar = () => { if (H.car) { if (Math.abs(H.car.speed) > 6) { ctx.say('קודם לעצור'); return } exit(); return } const c = nearCar(); if (c) enter(c) };
  H.forceExit = () => { if (H.car) exit() };
  const fleeing = [];
  let flipT = 0;
  function drive(dt) {
    const car = H.car, [f, s] = inputVec(); car.input(f, s, ctx.keys.Space || I.up, dt); car.step(dt);
    P.x = car.pos.x; P.z = car.pos.z; P.y = car.pos.y + 1.6;
    if (car.upright() < .25) { flipT += dt; if (flipT > 2.5) { car.flip(); flipT = 0 } } else flipT = 0;
    if (engine.o) { engine.o.frequency.value = 45 + Math.abs(car.speed) * 5.5 + car.throttle * 25; engine.g.gain.value = .02 + Math.abs(car.throttle) * .02 }
    if (car.crash > .35 && !car.crashSnd) { car.crashSnd = true; ctx.noise?.(.4, .6, 1800); setTimeout(() => car.crashSnd = false, 600) }
    // פגיעה בהולכי רגל ובשוטרים
    const spd = car.vel.length(); if (spd > 3.5) { const hit = []; ctx.city.crowd.each(ag => { if (Math.hypot(ag.x - car.pos.x, ag.z - car.pos.z) < 2.3) hit.push(ag) });
      for (const ag of hit) { if (ctx.REAL) { ag.x += car.vel.z > 0 ? 2.5 : -2.5; continue } const imp = car.vel.clone().multiplyScalar(.7).add(new THREE.Vector3(0, 3, 0)); if (ctx.city.crowd.hit(ag.p, imp, new THREE.Vector3(ag.x, hg(ag.x, ag.z) + 1, ag.z))) ctx.crime?.('civ') }
      ctx.cops?.forEach(o => { if (o.st !== 'down' && Math.hypot(o.x - car.pos.x, o.z - car.pos.z) < 2.3 && !ctx.REAL) { o.st = 'down'; o.dt = 0; o.p.hit(car.vel.clone().multiplyScalar(.7).add(new THREE.Vector3(0, 3, 0)), null, hg); ctx.crime?.('cop') } }) }
    // מצלמת מרדף
    const cam = ctx.camera, fw = new THREE.Vector3(0, 0, 1).applyQuaternion(car.q); fw.y = 0; fw.normalize(); I.orbit = (I.orbit || 0) * Math.pow(.2, dt);
    const back = fw.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), I.orbit), big = car.dim.d > 8 ? 2 : 1;
    const want = car.pos.clone().addScaledVector(back, -7.5 * big).add(new THREE.Vector3(0, 2.8 * big, 0)); const gy = hg(want.x, want.z) + .6; if (want.y < gy) want.y = gy;
    cam.position.lerp(want, Math.min(1, dt * 6)); cam.lookAt(car.pos.x + fw.x * 4, car.pos.y + 1.2, car.pos.z + fw.z * 4);
    P.yaw = Math.atan2(-fw.x, -fw.z);
  }
  H.update = dt => {
    for (const r of fleeing.slice()) { r.t += dt; r.x += Math.sin(r.a) * 6 * dt; r.z += Math.cos(r.a) * 6 * dt; r.p.g.position.set(r.x, hg(r.x, r.z), r.z); r.p.g.rotation.y = r.a; r.p.raise = true; r.p.pose(6, dt); if (r.t > 7) { ctx.city.root.remove(r.p.g); fleeing.splice(fleeing.indexOf(r), 1) } }
    if (H.dead) { body.stepRag(dt); return }
    if (H.car) { drive(dt); return }
    if (P.fly) { fly(dt); body.g.visible = false; camera(dt); return }
    body.g.visible = H.cam === 'tp'; walk(dt); camera(dt);
    const wk = ctx.PS.equip?.weapon === 'rifle' && ctx.PS.inv?.rifle ? 'rifle' : 'pistol'; guns.pistol.visible = wk === 'pistol'; guns.rifle.visible = wk === 'rifle'; tip.position.copy(guns[wk].userData.muzzle || new THREE.Vector3(0, .05, .2)); gun.visible = ctx.PS.armed && H.cam === 'tp';
  };
  H.look = (dx, dy) => { if (H.car) { I.orbit = (I.orbit || 0) - dx * .004; return } P.yaw -= dx * .0022; P.pitch = Math.max(-1.35, Math.min(1.35, P.pitch - dy * .0022)) };
  H.muzzle = () => tip.getWorldPosition(new THREE.Vector3());
  H.tp = () => H.cam === 'tp' && !P.fly;
  H.die = (imp) => { H.dead = true; body.g.visible = true; body.ragdoll(imp || new THREE.Vector3(0, 2, 0), null, hg) };
  H.revive = () => { ctx.scene.remove(body.g); body = makeBody(); ctx.scene.add(body.g); mountGun(); H.dead = false };
  H.setSuit = () => { if (body instanceof SkinChar) body.g.traverse(o => { if (o.isMesh && !(o.material.name || '').toLowerCase().includes('joint')) o.material.color.set(suitColor()) }); else if (!H.dead) H.revive() };
  ctx.onEquip = () => { H.setSuit(); ctx.combatEquip?.() };
  H.meshes = () => body.meshes();
  addEventListener('keydown', e => { if (!ctx.started || ctx.paused || e.target.tagName === 'INPUT') return; if (e.code === 'KeyV') { H.cam = H.cam === 'tp' ? 'fp' : 'tp'; ctx.say(H.cam === 'tp' ? 'מצלמה: גוף שלישי' : 'מצלמה: גוף ראשון') } if (e.code === 'KeyF' && !e.repeat && ctx.mode === 'world' && !P.fly) H.toggleCar() });
  return H;
}
