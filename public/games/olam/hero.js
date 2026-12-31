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
  const H = { get body() { return body }, vx: 0, vz: 0, vy: 0, yaw: P.yaw + Math.PI, cam: 'tp', camD: 4.3, car: null, stam: 100, winded: false, walkMode: false, gait: 'idle', bob: 0, fovK: 0, ground: true, aiming: false, dead: false };
  const feet = () => P.y - 1.7;
  const hg = (x, z) => ctx.ground(x, z) + ctx.surf(x, z);
  const engine = { o: null };

  function inputVec() {
    let f = (ctx.keys.KeyW ? 1 : 0) - (ctx.keys.KeyS ? 1 : 0) - I.joy.y, s = (ctx.keys.KeyD ? 1 : 0) - (ctx.keys.KeyA ? 1 : 0) + I.joy.x;
    const l = Math.hypot(f, s); if (l > 1) { f /= l; s /= l } return [f, s];
  }
  function walk(dt) {
    const [f, s] = inputVec(), aim = H.aiming, moving = Math.hypot(f, s) > .1;
    // הליכה / הליכה מהירה / ריצה (Shift), עם מד סיבולת שמתרוקן בריצה ומתמלא במנוחה
    const want = (ctx.keys.ShiftLeft || ctx.keys.ShiftRight || Math.hypot(I.joy.x, I.joy.y) > .92) && moving && !aim;
    if (want && !H.winded) { H.stam = Math.max(0, H.stam - dt * 17); if (H.stam <= 0) { H.winded = true; ctx.say('נגמר האוויר, צריך לנשום רגע') } } else H.stam = Math.min(100, H.stam + dt * (moving ? 9 : 16));
    if (H.winded && H.stam > 30) H.winded = false;
    const run = want && !H.winded; H.gait = !moving ? 'idle' : run ? 'sprint' : H.walkMode ? 'walk' : 'jog';
    const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw);
    const g = ctx.ground(P.x, P.z), water = g < -.3, vmax = aim ? 1.9 : run ? 7.2 : H.walkMode ? 1.6 : 3.6, slow = water ? .45 : 1;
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
    if (P.fly || H.cam === 'fp') { const fb = !P.fly && H.ground ? Math.abs(Math.sin(H.bob)) * .04 * Math.min(1, Math.hypot(H.vx, H.vz) / 7) : 0; if (!P.fly && Math.hypot(H.vx, H.vz) > .5) H.bob += dt * Math.hypot(H.vx, H.vz) * 1.9; cam.position.set(P.x, (P.fly ? P.y : feet() + 1.66) + fb, P.z); return }
    const pv = _p.set(P.x, feet() + 1.55, P.z); _f.set(-Math.sin(P.yaw) * Math.cos(P.pitch), Math.sin(P.pitch), -Math.cos(P.yaw) * Math.cos(P.pitch)); _r.set(Math.cos(P.yaw), 0, -Math.sin(P.yaw));
    const off = H.aiming ? .62 : .5, want = H.aiming ? 1.8 : 4.3;
    // המצלמה לא נכנסת לקירות או לקרקע: מקצרים את הזרוע עד הנקודה החופשית
    let d = want; for (let t = .4; t <= want; t += .25) { const x = pv.x - _f.x * t + _r.x * off * Math.min(1, t), y = pv.y - _f.y * t, z = pv.z - _f.z * t + _r.z * off * Math.min(1, t); const I0 = ctx.inside, out = I0 && (Math.abs(x - I0.x) > I0.w / 2 - .5 || Math.abs(z - I0.z) > I0.d / 2 - .5 || y > I0.H + .3 + (I0.type === 'knesset' ? 11 : 3.9)); if (y < hg(x, z) + .3 || ctx.blocked(x, z, y) || out) { d = Math.max(.35, t - .3); break } }
    H.camD += (d - H.camD) * Math.min(1, dt * (d < H.camD ? 18 : 4));
    // שדה ראייה שמתרחב בריצה, וטלטול מצלמה לפי קצב הצעדים
    const spd = Math.hypot(H.vx, H.vz), sprint = H.gait === 'sprint' ? 1 : 0; H.fovK += (sprint - H.fovK) * Math.min(1, dt * 4);
    H.fovWant = 65 + H.fovK * 13;
    if (H.ground && spd > .5) H.bob += dt * spd * 1.9; const ba = Math.min(1, spd / 7) * (H.aiming ? .2 : 1), by = Math.abs(Math.sin(H.bob)) * .06 * ba, bx = Math.cos(H.bob) * .035 * ba;
    cam.position.set(pv.x - _f.x * H.camD + _r.x * (off + bx), pv.y - _f.y * H.camD + .1 + by, pv.z - _f.z * H.camD + _r.z * (off + bx));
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
  /* כניסה ויציאה מונפשות: הולכים לדלת הנהג, הדלת נפתחת, מתיישבים ליד ההגה והדלת נסגרת */
  let seq = null;
  const doorWorld = v => { const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, v.rotation.y, 0)); if (H.car && H.car.v === v) q.copy(H.car.q); return v.position.clone().add(new THREE.Vector3(1.55, 0, -.1).applyQuaternion(q)) };
  function startEnter(c) {
    if (ctx.REAL && !c.official) { ctx.say('כאן אתם נוסעים רק ברכב השרד שלכם'); return }
    if (!c.v.userData.door) { enter(c); return }
    seq = { kind: 'in', c, t: 0, from: { x: P.x, z: P.z }, to: doorWorld(c.v) }; H.vx = H.vz = 0;
  }
  function startExit() { const v = H.car.v; if (!v.userData.door) { exit(); return } seq = { kind: 'out', t: 0, v }; ctx.tone?.(220, .08, .05, 'square') }
  function stepSeq(dt) {
    seq.t += dt; const t = seq.t;
    if (seq.kind === 'in') { const v = seq.c.v, dr = v.userData.door, k = Math.min(1, t / .45);
      P.x = seq.from.x + (seq.to.x - seq.from.x) * k; P.z = seq.from.z + (seq.to.z - seq.from.z) * k; P.y = hg(P.x, P.z) + 1.7;
      H.yaw = v.rotation.y + Math.PI * 1.5; body.g.position.set(P.x, feet(), P.z); body.g.rotation.y = H.yaw; body.animate(dt, { speed: k < 1 ? 2.2 : 0 }); camera(dt);
      dr.rotation.y = -Math.min(1, Math.max(0, (t - .35) / .3)) * 1.1; if (t > .38 && !seq.snd) { seq.snd = 1; ctx.noise?.(.12, .12, 1400) }
      if (t > .8) { const c = seq.c; seq = null; enter(c); dr.rotation.y = -1.1; H.doorClose = 1 } return }
    const v = seq.v, dr = v.userData.door; dr.rotation.y = -Math.min(1, t / .3) * 1.1; ctx.camera.lookAt(v.position);
    if (t > .35) { seq = null; exit(); H.doorClose = 1; const w = doorWorld(v); if (!ctx.blocked(w.x, w.z)) { P.x = w.x; P.z = w.z; P.y = hg(w.x, w.z) + 1.8 } }
  }
  function enter(c) {
    if (ctx.REAL && !c.official) { ctx.say('כאן אתם נוסעים רק ברכב השרד שלכם'); return }
    if (c.traffic) { ctx.city.traffic.take(c.traffic); const dr = new Person({}); dr.groundAt = hg; ctx.city.root.add(dr.g); const ang = Math.random() * 6; const r = { p: dr, x: c.v.position.x + 2, z: c.v.position.z, a: ang, t: 0 }; fleeing.push(r) }
    if (!c.official && !c.owned) ctx.crime?.(c.police ? 'copcar' : 'car');
    const meta = ctx.city.parked?.find(p => p.v === c.v); if (meta) { meta.owned = true; ctx.city.parked.splice(ctx.city.parked.indexOf(meta), 1) }
    H.car = c.car || new Car(c.v, { ground: hg, colliders: () => ctx.colliders() }); H.car.meta = { official: c.official, police: c.police };
    body.g.visible = false; ctx.holster?.(); { const dr = c.v.userData.driver; if (dr) { dr.visible = true; dr.userData.suit.color.set(suitColor()) } } H.lastDoor = c.v; H.gear = 'N'; ctx.say((c.official ? 'רכב השרד שלכם' : c.police ? 'ניידת משטרה' : 'רכב') + ' · F ליציאה, W/S גז ובלם, A/D הגה, רווח לבלם יד');
    try { const a = ctx.audio(); const o = a.createOscillator(), g = a.createGain(), f = a.createBiquadFilter(); o.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 500; g.gain.value = .025; o.connect(f).connect(g).connect(a.destination); o.start(); engine.o = o; engine.g = g } catch (e) { }
  }
  function exit() {
    const car = H.car, q = car.q, r = new THREE.Vector3(-1, 0, 0).applyQuaternion(q); let x = car.pos.x + r.x * 2.3, z = car.pos.z + r.z * 2.3; if (ctx.blocked(x, z)) { x = car.pos.x - r.x * 2.3; z = car.pos.z - r.z * 2.3 }
    P.x = x; P.z = z; P.y = hg(x, z) + 1.8; H.vx = H.vy = H.vz = 0; (ctx.city.parked = ctx.city.parked || []).push({ v: car.v, car, owned: true, official: car.meta.official, police: car.meta.police }); H.car = null; body.g.visible = true;
    if (engine.o) { engine.o.stop(); engine.o = null } if (car.v.userData.driver) car.v.userData.driver.visible = false; H.lastDoor = car.v; H.gear = null
  }
  H.toggleCar = () => { if (seq) return; if (H.car) { if (Math.abs(H.car.speed) > 6) { ctx.say('קודם לעצור'); return } startExit(); return } const c = nearCar(); if (c) startEnter(c) };
  H.forceExit = () => { if (H.car) exit() };
  const fleeing = [];
  let flipT = 0;
  function drive(dt) {
    const car = H.car, [f, s] = inputVec(); car.input(f, s, ctx.keys.Space || I.up, dt); car.step(dt);
    P.x = car.pos.x; P.z = car.pos.z; P.y = car.pos.y + 1.6;
    if (car.upright() < .25) { flipT += dt; if (flipT > 2.5) { car.flip(); flipT = 0 } } else flipT = 0;
    // תיבת הילוכים אוטומטית: הילוך לפי מהירות, סל״ד בתוך ההילוך, וצליל החלפה
    const kmh = Math.abs(car.speed) * 3.6, UP = [0, 18, 36, 58, 85, 115, 999]; let gi = 1; while (gi < 6 && kmh > UP[gi]) gi++;
    const gear = car.speed < -.6 ? 'R' : kmh < 1.5 && Math.abs(car.throttle) < .05 ? 'N' : String(gi); if (gear !== H.gear) { if (H.gear && /\d/.test(H.gear) && /\d/.test(gear) && +gear > +H.gear) ctx.tone?.(260, .07, .04, 'square', 180); H.gear = gear }
    const lo = UP[gi - 1], hi = Math.min(UP[gi], 150), rpm = gear === 'N' ? .12 + Math.max(0, car.throttle) * .3 : gear === 'R' ? Math.min(1, kmh / 20) : Math.min(1, Math.max(0, (kmh - lo) / (hi - lo))); H.rpm = 800 + rpm * 5600;
    if (engine.o) { engine.o.frequency.value = 42 + rpm * 120 + gi * 6; engine.g.gain.value = .02 + Math.abs(car.throttle) * .02 }
    { const wh = car.v.userData.wheel; if (wh) wh.rotation.z = -car.steer * 2.4 }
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
    if (H.doorClose && H.lastDoor?.userData.door) { const dr = H.lastDoor.userData.door; dr.rotation.y *= Math.pow(.004, dt); if (Math.abs(dr.rotation.y) < .02) { dr.rotation.y = 0; H.doorClose = 0; ctx.noise?.(.1, .14, 1100) } }
    if (seq) { stepSeq(dt); return }
    if (H.dead) { body.stepRag(dt); return }
    if (H.car) { drive(dt); return }
    if (P.fly) { fly(dt); body.g.visible = false; camera(dt); return }
    body.g.visible = H.cam === 'tp'; walk(dt); camera(dt);
    const wk = ctx.PS.equip?.weapon === 'rifle' && ctx.PS.inv?.rifle ? 'rifle' : 'pistol'; guns.pistol.visible = wk === 'pistol'; guns.rifle.visible = wk === 'rifle'; tip.position.copy(guns[wk].userData.muzzle || new THREE.Vector3(0, .05, .2)); gun.visible = ctx.PS.armed && H.cam === 'tp';
  };
  H.look = (dx, dy) => { if (H.car) { I.orbit = (I.orbit || 0) - dx * .0016; return } P.yaw -= dx * .0022; P.pitch = Math.max(-1.35, Math.min(1.35, P.pitch - dy * .0022)) };
  H.muzzle = () => tip.getWorldPosition(new THREE.Vector3());
  H.tp = () => H.cam === 'tp' && !P.fly;
  H.die = (imp) => { H.dead = true; body.g.visible = true; body.ragdoll(imp || new THREE.Vector3(0, 2, 0), null, hg) };
  H.revive = () => { ctx.scene.remove(body.g); body = makeBody(); ctx.scene.add(body.g); mountGun(); H.dead = false };
  H.setSuit = () => { if (body instanceof SkinChar) body.g.traverse(o => { if (o.isMesh && !(o.material.name || '').toLowerCase().includes('joint')) o.material.color.set(suitColor()) }); else if (!H.dead) H.revive() };
  ctx.onEquip = () => { H.setSuit(); ctx.combatEquip?.() };
  H.meshes = () => body.meshes();
  addEventListener('keydown', e => { if (!ctx.started || ctx.paused || e.target.tagName === 'INPUT') return; if (e.code === 'KeyV') { H.cam = H.cam === 'tp' ? 'fp' : 'tp'; ctx.say(H.cam === 'tp' ? 'מצלמה: גוף שלישי' : 'מצלמה: גוף ראשון') } if (e.code === 'KeyX' && !e.repeat) { H.walkMode = !H.walkMode; ctx.say(H.walkMode ? 'קצב: הליכה רגועה' : 'קצב: הליכה מהירה') } if (e.code === 'KeyF' && !e.repeat && ctx.mode === 'world' && !P.fly) H.toggleCar() });
  return H;
}
