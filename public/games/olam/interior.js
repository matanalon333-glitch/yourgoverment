/* פנים מבנים בלי מסך טעינה: כשמתקרבים לדלת, פנים הבניין נבנה במקום והקיר שלו נפתח.
   ובנוסף: כלכלה (משכורת, מחירים), חנויות, ומלאי חפצים שאפשר לצייד או להשתמש בהם */
import * as THREE from 'three';
import { mat, sign, Person, vehicle } from './life.js';
import { Body } from './rig.js';

const $ = s => document.querySelector(s);
const TL = new THREE.TextureLoader();
function pbr(name, rep, opts = {}) { // טקסטורות PBR: צבע, חספוס ותבליט/נורמלים
  const t = k => { const x = TL.load(`olam/tex/${name}_${k}.jpg`); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.repeat.set(rep, rep); x.anisotropy = 8; return x };
  const m = new THREE.MeshStandardMaterial({ map: t('albedo'), roughness: 1, ...opts }); m.map.colorSpace = THREE.SRGBColorSpace;
  if (opts.rough !== false && name !== 'tile') m.roughnessMap = t('rough'); if (name === 'tile') { m.normalMap = t('normal'); m.roughness = .35 } else { m.bumpMap = t('bump'); m.bumpScale = 2 } return m;
}

/* ===== קטלוג החנויות ===== */
export const CATALOG = {
  guns: [{ id: 'pistol', he: 'אקדח 9 מ״מ', p: 3500, cat: 'w' }, { id: 'rifle', he: 'רובה (נשק ארוך)', p: 14000, cat: 'w' }, { id: 'ammo9', he: '48 כדורי אקדח', p: 250, cat: 'a' }, { id: 'ammo556', he: '90 כדורי רובה', p: 650, cat: 'a' }],
  suits: [{ id: 'suit_navy', he: 'חליפה כחולה', p: 0, cat: 's', c: 0x1d2336 }, { id: 'suit_char', he: 'חליפה אפורה כהה', p: 1800, cat: 's', c: 0x34383f }, { id: 'suit_gray', he: 'חליפה אפורה בהירה', p: 2400, cat: 's', c: 0x7d828a }, { id: 'suit_white', he: 'חליפת קיץ לבנה', p: 2600, cat: 's', c: 0xe8e4da }, { id: 'suit_black', he: 'חליפת מעצבים שחורה (+2% לכל נאום)', p: 7500, cat: 's', c: 0x0d0d10 }],
  cars: [{ id: 'car_sedan', he: 'סדאן משפחתית', p: 32000, cat: 'c', kind: 'car', col: 0x8a8f96 }, { id: 'car_suv', he: 'ג׳יפ שטח', p: 68000, cat: 'c', kind: 'suv', col: 0x2e4a2e }, { id: 'car_sport', he: 'מכונית ספורט', p: 160000, cat: 'c', kind: 'sport', col: 0xc0392b }],
  special: [{ id: 'megaphone', he: 'מגפון לעצרות רחוב', p: 900, cat: 'x' }, { id: 'sunglasses', he: 'משקפי שמש (פחות מזהים אתכם)', p: 450, cat: 'x' }, { id: 'medkit', he: 'ערכת עזרה ראשונה', p: 500, cat: 'u' }, { id: 'flag', he: 'דגל לעצרות', p: 120, cat: 'x' }]
};
const ALL = Object.values(CATALOG).flat(), ITEM = id => ALL.find(i => i.id === id);

export function initInteriors(ctx) {
  const PS = ctx.PS;
  PS.money ??= 8000; PS.inv ??= { pistol: 1, suit_navy: 1 }; PS.equip ??= { weapon: 'pistol', suit: 'suit_navy' }; PS.lastPay ??= ctx.gameHours;
  const MAT = { wood: pbr('wood', 3), tile: pbr('tile', 6), brick: pbr('brick', 2) };
  const wallM = new THREE.MeshStandardMaterial({ color: 0xece6da, roughness: .9, side: THREE.DoubleSide }), ceilM = new THREE.MeshStandardMaterial({ color: 0xf4f2ee, roughness: .95, side: THREE.DoubleSide });
  const lampM = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3d6, emissiveIntensity: 2.2 });
  let cur = null;

  /* ===== בניית פנים ===== */
  function build(b) {
    const g = new THREE.Group(), H = b.H + .3, hw = b.w / 2 - .35, hd = b.d / 2 - .35, ceil = b.type === 'knesset' ? 11.5 : 4.2, walls = [];
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2, hd * 2).rotateX(-Math.PI / 2), b.type === 'lobby' || b.type === 'special' ? MAT.tile : MAT.wood); fl.position.set(b.x, H + .02, b.z); fl.receiveShadow = true; g.add(fl);
    const ce = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2, hd * 2).rotateX(Math.PI / 2), ceilM); ce.position.set(b.x, H + ceil, b.z); g.add(ce);
    // ארבעה קירות; בקיר של הדלת יש פתח ברוחב 2.4 מטר
    const D = b.door, gap = 1.3, wallH = ceil, add = (x, z, w, d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, d), b.type === 'guns' ? MAT.brick : wallM); m.position.set(x, H + wallH / 2, z); g.add(m); walls.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, top: H + wallH }) };
    const T = .25;
    for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const isDoor = nx === D.nx && nz === D.nz;
      if (nx) { const x = b.x + nx * hw; if (!isDoor) add(x, b.z, T, hd * 2); else { const z0 = b.z - hd, z1 = D.z - gap, z2 = D.z + gap, z3 = b.z + hd; add(x, (z0 + z1) / 2, T, z1 - z0); add(x, (z2 + z3) / 2, T, z3 - z2) } }
      else { const z = b.z + nz * hd; if (!isDoor) add(b.x, z, hw * 2, T); else { const x0 = b.x - hw, x1 = D.x - gap, x2 = D.x + gap, x3 = b.x + hw; add((x0 + x1) / 2, z, x1 - x0, T); add((x2 + x3) / 2, z, x3 - x2, T) } }
    }
    // תאורה: פנלים זוהרים בתקרה ונורה אחת
    for (let i = -1; i <= 1; i += 2) { const l = new THREE.Mesh(new THREE.BoxGeometry(Math.min(6, hw), .06, 1), lampM); l.position.set(b.x + i * hw * .4, H + ceil - .05, b.z); g.add(l) }
    const pl = new THREE.PointLight(0xfff0d8, 30, Math.max(hw, hd) * 2.4, 1.6); pl.position.set(b.x, H + ceil - .6, b.z); g.add(pl);
    const inward = (k, side = 0) => ({ x: D.x - D.nx * k + (D.nz ? side : 0), z: D.z - D.nz * k + (D.nx ? side : 0) });
    const trig = [];
    const box = (w, h, d, m, x, z, y = 0, solid = true) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, H + y + h / 2, z); o.castShadow = o.receiveShadow = true; g.add(o); if (solid) walls.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, top: H + y + h }); return o };
    const clerk = (x, z, look) => { const p = new Person(look || { shirt: 0x2b4a7a }); p.g.position.set(x, H, z); p.g.rotation.y = Math.atan2(D.nx, D.nz); g.add(p.g); return p };
    const counter = (k) => { const c = inward(k); box(D.nz ? 6 : 1.1, 1.1, D.nz ? 1.1 : 6, mat(0x5a3d26, { roughness: .5 }), c.x, c.z); const s = inward(k + 1.2); const p = clerk(s.x, s.z); const t = inward(k - 1.6); return { p, t } };
    if (b.type === 'lobby') {
      const c = inward(hd * .9 > 6 ? 6 : hd * .9); box(D.nz ? 4 : 1, 1.05, D.nz ? 1 : 4, mat(0xd9d4c8, { roughness: .4 }), c.x, c.z);
      const e = inward(Math.min(hd, hw) * 1.6 - .5); const el = box(D.nz ? 2.4 : .1, 2.6, D.nz ? .1 : 2.4, mat(0xb8bcc4, { metalness: .8, roughness: .25 }), e.x, e.z, 0, false);
      const pt = inward(2, D.nz ? hw - 1.2 : hd - 1.2); const pot = box(.6, .6, .6, mat(0x8a5a3a), pt.x, pt.z); const lf = new THREE.Mesh(new THREE.IcosahedronGeometry(.6, 1), mat(0x3f7a34, { flatShading: true })); lf.position.set(pt.x, H + 1.3, pt.z); g.add(lf);
      const sg = sign(['לובי', 'מעליות בהמשך'], 2.4, .7, { bg: '#22324d', size: 60 }); sg.position.set(e.x + D.nx * .08, H + 3, e.z + D.nz * .08); sg.rotation.y = Math.atan2(D.nx, D.nz); g.add(sg);
    }
    if (['guns', 'suits', 'cars', 'special'].includes(b.type)) {
      const k = b.type === 'cars' ? hd * 1.2 : 5, { t } = counter(Math.min(k, Math.max(hw, hd) * 1.4));
      trig.push({ id: 'shop', shop: b.type, x: t.x, z: t.z, r: 2.6, label: 'לקנות · ' + b.label });
      if (b.type === 'guns') for (let i = 0; i < 5; i++) { const r = inward(.6, -4 + i * 2); const rack = box(D.nz ? 1.5 : .1, .8, D.nz ? .1 : 1.5, mat(0x2a2d33, { metalness: .7, roughness: .35 }), r.x - D.nx * (hw * 1.7 - .7) * 0, r.z, 1.4, false) }
      if (b.type === 'suits') for (let i = 0; i < 4; i++) { const c = CATALOG.suits[i + 1], q = inward(3, -4.5 + i * 3); const m = new Body({ suit: true, shirt: c.c, pants: c.c, tie: 0x8a1c1c, skin: 0xe8e0d8, hair: 0xe8e0d8 }); m.g.position.set(q.x, H, q.z); m.g.rotation.y = Math.atan2(D.nx, D.nz) + Math.PI; m.animate(0, {}); g.add(m.g) }
      if (b.type === 'cars') CATALOG.cars.forEach((c, i) => { const q = inward(4.5, -6 + i * 6); const v = vehicle(c.kind, c.col); v.position.set(q.x, H, q.z); v.rotation.y = Math.atan2(D.nx, D.nz) + Math.PI / 2; g.add(v) });
      if (b.type === 'special') for (let i = 0; i < 3; i++) { const q = inward(3.2, -4 + i * 4); box(D.nz ? 2.2 : .5, 1.8, D.nz ? .5 : 2.2, mat(0xd8cfc0), q.x, q.z) }
    }
    const screen = (x, z, w, h, y, ang) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ color: 0x0a1630, emissive: 0x3a6cff, emissiveIntensity: .35 })); m.position.set(x, H + y, z); m.rotation.y = ang; g.add(m); return m };
    const face = Math.atan2(D.nx, D.nz); // כיוון שפונה אל הדלת
    if (b.type === 'office') { // לשכה: עמדות עבודה, מזכירות, והשולחן שלכם בקצה
      const dk = mat(0x6b4a2e, { roughness: .5 }), ch = mat(0x1d1f24, { roughness: .6 });
      for (let r = 0; r < 2; r++) for (let i = -1; i <= 1; i++) { const q = inward(4 + r * 3.4, i * 3.4); box(D.nz ? 1.8 : .9, .76, D.nz ? .9 : 1.8, dk, q.x, q.z); box(.5, .5, .5, ch, q.x + D.nx * .9, q.z + D.nz * .9, 0, false); screen(q.x - D.nx * .3, q.z - D.nz * .3, .6, .38, 1.05, face) }
      const sec = inward(2.6, D.nz ? -hw + 2 : -hd + 2); clerk(sec.x, sec.z, { shirt: 0x8a3b5c, hair: 0x2a1a10 });
      const my = inward(Math.min(hw, hd) * 1.6 - 1.6); box(D.nz ? 3 : 1.3, .8, D.nz ? 1.3 : 3, mat(0x3a2414, { roughness: .35 }), my.x, my.z);
      const np = sign([ctx.PS.name], 1.4, .3, { bg: '#d8c18a', fg: '#2a1a0a', size: 64 }); np.position.set(my.x + D.nx * .67, H + .9, my.z + D.nz * .67); np.rotation.y = face; g.add(np);
      const fl = sign(['🇮🇱'], .8, .6, { bg: '#ffffff00', size: 90 }); fl.position.set(my.x - D.nx * 1.2, H + 2.4, my.z - D.nz * 1.2); fl.rotation.y = face; g.add(fl);
      const t = inward(Math.min(hw, hd) * 1.6 - 3.2); trig.push({ id: 'desk', x: t.x, z: t.z, r: 2.2, label: 'לשבת לשולחן: החלטה בלשכה' });
    }
    if (b.type === 'home' || b.type === 'apartment') { // דירה: סלון עם ספה וטלוויזיה, מטבח, וחדר שינה
      const so = mat(b.type === 'home' ? 0x3d5a80 : 0x7a5a3a, { roughness: .9 }), q = inward(5), tv = inward(Math.min(hw, hd) * 1.6 - 1);
      box(D.nz ? 3 : 1, .45, D.nz ? 1 : 3, so, q.x, q.z); box(D.nz ? 3 : .25, .5, D.nz ? .25 : 3, so, q.x + D.nx * .45, q.z + D.nz * .45, .45);
      box(D.nz ? 2 : .5, .5, D.nz ? .5 : 2, mat(0x2a2a2a), tv.x, tv.z); const tvs = sign(['חדשות · מבזק', String(ctx.WS?.headlines?.[0] || 'המהדורה המרכזית').slice(0, 34)], 1.9, 1.05, { bg: '#0c1a3a', size: 44 }); tvs.material.emissiveMap = tvs.material.map; tvs.material.emissiveIntensity = .7; tvs.material.side = THREE.FrontSide; tvs.position.set(tv.x + D.nx * .06, H + 1.15, tv.z + D.nz * .06); tvs.rotation.y = face; g.add(tvs);
      const kc = inward(2, D.nz ? hw - 1.2 : hd - 1.2); box(D.nz ? .8 : 4, .9, D.nz ? 4 : .8, mat(0xe8e4da, { roughness: .3 }), kc.x, kc.z);
      const bd = inward(Math.min(hw, hd) * 1.2, D.nz ? -hw + 2.2 : -hd + 2.2); box(2.1, .5, 2.4, mat(0xf2f2f2), bd.x, bd.z); box(2.1, .9, .2, mat(0x5a3d26), bd.x - D.nx * 1.2, bd.z - D.nz * 1.2, 0);
      if (b.type === 'home') trig.push({ id: 'bed', x: bd.x, z: bd.z, r: 2.4, label: 'לישון עד הבוקר (בריאות מלאה)' });
      else { const r = inward(4.2, D.nz ? -2 : 2); clerk(r.x, r.z, { shirt: [0x6a8f3a, 0xb2553a, 0x3a6a8f][Math.random() * 3 | 0] }) }
    }
    if (b.type === 'knesset') { // מליאה: שורות מושבים בחצי עיגול ודוכן נואמים
      const cz = b.z - 4; const wood = mat(0x6b4a2e, { roughness: .55 }), seat = mat(0x2f5d8a, { roughness: .8 });
      for (let r = 0; r < 4; r++) { const R = 8 + r * 2.6; for (let k = 0; k <= 10; k++) { const a = Math.PI * (k / 10), x = b.x + Math.cos(a) * R, z = cz + Math.sin(a) * R * .8 - 2; const s = new THREE.Mesh(new THREE.BoxGeometry(1.2, .5 + r * .5, .8), seat); s.position.set(x, H + (.5 + r * .5) / 2, z); s.rotation.y = -a + Math.PI / 2; s.castShadow = true; g.add(s) } }
      box(2.2, 1.3, 1.2, wood, b.x, cz - 7); box(16, 1.1, 1.6, wood, b.x, cz - 10, .5); const sg = sign(['מליאת הכנסת'], 8, 1.4, { bg: '#f4efe2', fg: '#1d2a5a', size: 70 }); sg.position.set(b.x, H + 6, b.z - b.d / 2 + .6); g.add(sg);
      trig.push({ id: 'knesset', x: b.x, z: cz - 5.5, r: 2.5, label: 'דוכן הנואמים' });
    }
    ctx.scene.add(g); return { b, g, walls, trig };
  }
  /* ===== דלת כניסה פיזית: שתי כנפיים שנפתחות פנימה כשמתקרבים ===== */
  const door = new THREE.Group(), leafM = new THREE.MeshStandardMaterial({ color: 0x9fb4c8, roughness: .08, metalness: .5, transparent: true, opacity: .55 }), frameM = mat(0x2a2d33, { metalness: .7, roughness: .35 });
  const leaf = side => { const pv = new THREE.Group(); pv.position.x = side * 1.2; const gl = new THREE.Mesh(new THREE.BoxGeometry(1.18, 2.85, .05).translate(-side * .6, 1.45, 0), leafM); const fr = new THREE.Mesh(new THREE.BoxGeometry(1.2, .12, .07).translate(-side * .6, 2.9, 0), frameM); const fb = new THREE.Mesh(new THREE.BoxGeometry(1.2, .12, .07).translate(-side * .6, .06, 0), frameM); const hd = new THREE.Mesh(new THREE.BoxGeometry(.04, .4, .1).translate(-side * 1.05, 1.1, 0), frameM); pv.add(gl, fr, fb, hd); door.add(pv); return pv };
  const dA = leaf(1), dB = leaf(-1); ctx.scene.add(door); door.visible = false; let dOpen = 0, dFor = null, dSnd = 0;
  function doorAnim(best, bd, allowed, dt) {
    if (!best || bd > 14 || ctx.mode !== 'world') { door.visible = false; dFor = null; return }
    if (dFor !== best) { dFor = best; dOpen = 0; const D = best.door; door.position.set(D.x + D.nx * .1, best.H + .3, D.z + D.nz * .1); door.rotation.y = Math.atan2(D.nx, D.nz) }
    door.visible = true; const want = allowed && bd < 4.2 ? 1 : 0; if (want && dOpen < .05 && dSnd <= 0) { ctx.noise?.(.35, .06, 900); dSnd = 2 } dSnd -= dt;
    dOpen += (want - dOpen) * Math.min(1, dt * 3.2); dA.rotation.y = -dOpen * 1.45; dB.rotation.y = dOpen * 1.45;
  }
  ctx.addAction('desk', () => deskUI());
  ctx.addAction('bed', () => { ctx.sleep?.(); PS.health = 100; ctx.say('😴 ישנתם עד הבוקר · בריאות מלאה'); ctx.savePS?.() });
  /* ===== החלטה בלשכה: תקציב, חקיקה או משבר ===== */
  const DESK = [
    ['משבר', 'שביתה כללית בנמלים משתקת את היבוא.', [['להיפגש עם ההסתדרות ולהגיע להסכם', 3, -1500], ['להוציא צו מניעה', -2, 0], ['להמתין שזה יעבור', -4, 0]]],
    ['תקציב', 'הוצע להגדיל את תקציב בתי החולים בפריפריה על חשבון כבישים.', [['לתמוך בהגדלה', 3, 0], ['להתנגד', -2, 0], ['להציע פשרה חצי-חצי', 1, 0]]],
    ['חקיקה', 'הצעת חוק להגבלת שכר המנכ״לים עולה לקריאה ראשונה.', [['להצביע בעד', 2, 0], ['להצביע נגד', -1, 1500], ['להיעדר מההצבעה', -2, 0]]],
    ['משבר', 'סערה: הקלטה של יועץ שלכם מדליפה מידע מהוועדה.', [['לפטר את היועץ מיד', 2, 0], ['להגן עליו בתקשורת', -3, 0], ['להקים ועדת בדיקה פנימית', 1, -800]]],
    ['תקציב', 'עיריית פריפריה מבקשת מענק לפארק תעשייה.', [['לגייס את המענק', 3, 0], ['לסרב בגלל הגירעון', -1, 0], ['להתנות בהשקעה פרטית', 1, 0]]],
    ['חקיקה', 'חוק דירה ראשונה לזוגות צעירים: מועצת המשק מתנגדת.', [['להוביל את החוק', 3, 0], ['לדחות לכנס הבא', -1, 0], ['לרכך את הנוסח', 1, 0]]]
  ];
  let lastDesk = -99;
  function deskUI() {
    if (ctx.gameHours - lastDesk < 1) { ctx.say('כבר טיפלתם בתיק היום, חזרו בעוד שעה'); return }
    const [k, txt, opts] = DESK[Math.random() * DESK.length | 0];
    ctx.modal(`<h1>🗂️ ${k} על השולחן</h1><p>${txt}</p><p style="font-size:.9em">ההחלטה משפיעה על התמיכה הציבורית, ומופיעה במסכים ברחוב.</p>`, opts.map(([l, d, m]) => [l, () => { lastDesk = ctx.gameHours; const dd = d + (Math.random() < .25 ? (Math.random() < .5 ? -1 : 1) : 0); ctx.changeSupport(dd); if (m) ctx.addMoney?.(m, m > 0 ? 'תרומה לקמפיין' : 'הוצאות הלשכה'); ctx.news(`${PS.name} (${k}): ${l}`); ctx.say(`${dd >= 0 ? '+' : ''}${dd}% תמיכה`) }, false, `${d > 0 ? 'צפוי לשפר' : d < 0 ? 'עלול לפגוע' : 'ניטרלי'}${m ? ` · ${m > 0 ? '+' : ''}${m.toLocaleString('he-IL')} ₪` : ''}`]));
  }
  function open(b) { if (cur && cur.b === b) return; close(); cur = build(b); const i = ctx.city.colliders.indexOf(b.col); if (i >= 0) ctx.city.colliders.splice(i, 1); ctx.city.colliders.push(...cur.walls) }
  function close() { if (!cur) return; ctx.scene.remove(cur.g); cur.g.traverse(o => { if (o.isMesh && o.geometry) o.geometry.dispose() }); for (const w of cur.walls) { const i = ctx.city.colliders.indexOf(w); if (i >= 0) ctx.city.colliders.splice(i, 1) } ctx.city.colliders.push(cur.b.col); cur = null }
  const inside = b => { const P = ctx.P; return P.x > b.x - b.w / 2 && P.x < b.x + b.w / 2 && P.z > b.z - b.d / 2 && P.z < b.z + b.d / 2 };
  let deny = 0;
  function stream(dt) {
    deny -= dt; if (ctx.mode !== 'world' || ctx.P.fly || ctx.hero?.car) { if (cur && !inside(cur.b)) close(); return }
    const P = ctx.P; if (cur && inside(cur.b)) { ctx.inside = cur.b; if (!cur.greeted && cur.b.type === 'apartment') { cur.greeted = true; const ap = ctx.WS?.approval ?? .5; ctx.say(ap > .55 ? `דייר/ת: "וואו, ${PS.name} אצלי בסלון! רוצים קפה?"` : ap < .42 ? 'דייר/ת: "מה אתם עושים בבית שלי?! צאו מפה"' : 'דייר/ת: "אה, שלום… אפשר לעזור?"') } if (!cur.greeted && cur.b.type === 'home') { cur.greeted = true; ctx.say('🏠 הבית שלכם · המיטה בחדר השינה') } return } ctx.inside = null;
    let best = null, bd = 16; for (const b of ctx.city.buildings) { const d = Math.hypot(b.door.x - P.x, b.door.z - P.z); if (d < bd) { bd = d; best = b } }
    { const kz = best && best.type === 'knesset' && (PS.impeached || PS.armed || PS.wanted > 0); doorAnim(best, bd, !kz, dt) }
    if (best && best.type === 'knesset') { // שמירה בכניסה לכנסת
      const why = PS.impeached ? '⛔ הודחתם: הכניסה לכנסת נחסמה' : PS.armed ? 'המאבטחים: אסור להיכנס עם נשק שלוף (Q לנרתיק)' : PS.wanted > 0 ? 'המאבטחים מזהים אתכם: אתם מבוקשים' : null;
      if (why) { if (cur && cur.b === best) close(); if (bd < 5 && deny <= 0) { ctx.say(why); deny = 3; if (PS.wanted > 0 || (PS.impeached && PS.armed)) ctx.raiseWanted?.() } return }
    }
    if (best) open(best); else if (cur && Math.hypot(cur.b.door.x - P.x, cur.b.door.z - P.z) > 22) close();
  }

  /* ===== כלכלה: משכורת, מחירים, קנייה ===== */
  const fmt = n => '₪ ' + Math.round(n).toLocaleString('he-IL');
  const moneyEl = document.createElement('div'); moneyEl.className = 'b'; moneyEl.id = 'money'; $('#ps').insertBefore(moneyEl, $('#ps').children[1]);
  ctx.addMoney = (n, why) => { PS.money = Math.max(0, PS.money + n); if (why) ctx.say(`${n >= 0 ? '+' : ''}${fmt(n)} · ${why}`); ctx.savePS?.() };
  function buy(it) {
    if (ctx.REAL && it.cat === 'w') { ctx.say('כשמשחקים חבר/ת כנסת אמיתי/ת, אין קניית נשק'); return }
    const price = ctx.priceOf ? ctx.priceOf(it) : it.p; if (ctx.inStock && !ctx.inStock(it)) { ctx.say('אזל במלאי בגלל המצב הכלכלי'); return }
    if (PS.money < price) { ctx.say('אין מספיק כסף'); return }
    if ((PS.inv[it.id] || 0) > 0 && it.cat !== 'a' && it.cat !== 'u') { ctx.say('כבר יש לכם את זה'); return }
    PS.money -= price; PS.inv[it.id] = (PS.inv[it.id] || 0) + 1;
    if (it.id === 'rifle') { PS.rMag = 30; PS.rReserve = (PS.rReserve || 0) + 60 }
    if (it.id === 'ammo9') { PS.reserve += 48; PS.inv.ammo9 = 0 } if (it.id === 'ammo556') { PS.rReserve = (PS.rReserve || 0) + 90; PS.inv.ammo556 = 0 }
    ctx.sfx?.ping(); ctx.say(`נקנה: ${it.he}`); ctx.savePS?.();
  }
  function shopUI(type) {
    const L = CATALOG[type], title = { guns: 'נשקייה', suits: 'חליפות לכנסת', cars: 'סוכנות רכב', special: 'הכל לפוליטיקאי' }[type];
    const pr = it => ctx.priceOf ? ctx.priceOf(it) : it.p, ok = it => !ctx.inStock || ctx.inStock(it), note = ctx.econNote?.() || '';
    ctx.modal(`<h1>${title}</h1><p>יתרה: <b>${fmt(PS.money)}</b></p>${note ? `<p>${note}</p>` : ''}`, [...L.map(it => { const own = (PS.inv[it.id] || 0) > 0 && it.cat !== 'a' && it.cat !== 'u'; return [`${it.he}`, () => { buy(it); setTimeout(() => shopUI(type), 50) }, own || !ok(it) || PS.money < pr(it) || (ctx.REAL && it.cat === 'w'), own ? 'בבעלותכם' : !ok(it) ? 'אזל במלאי' : pr(it) ? fmt(pr(it)) : 'חינם'] }), ['יציאה']]);
  }
  ctx.addAction('shop', t => shopUI(t.shop));

  /* ===== מלאי: לצייד, להשתמש, להזמין רכב ===== */
  function invUI() {
    const own = ALL.filter(it => (PS.inv[it.id] || 0) > 0);
    const rows = own.map(it => {
      const eq = PS.equip.weapon === it.id || PS.equip.suit === it.id || PS.equip[it.id];
      const act = it.cat === 'w' ? [eq ? '✓ מצויד' : 'לצייד', () => { PS.equip.weapon = it.id; ctx.say('הנשק המצויד: ' + it.he); ctx.onEquip?.() }] : it.cat === 's' ? [eq ? '✓ לבוש' : 'ללבוש', () => { PS.equip.suit = it.id; ctx.onEquip?.(); ctx.say('לבשתם ' + it.he) }]
        : it.cat === 'c' ? ['להזמין לכאן', () => callCar(it)] : it.cat === 'u' ? ['להשתמש', () => use(it)] : [eq ? '✓ בשימוש (להסיר)' : 'לצייד', () => { PS.equip[it.id] = !PS.equip[it.id]; if (it.id === 'megaphone' && PS.equip.megaphone) ctx.say('מגפון: לחצו M ליד קהל כדי לנאום'); ctx.onEquip?.() }];
      return [`${it.he}${it.cat === 'u' ? ` ×${PS.inv[it.id]}` : ''}`, act[1], false, act[0]];
    });
    ctx.modal(`<h1>🎒 המלאי שלכם</h1><p>יתרה: <b>${fmt(PS.money)}</b> · כדורי אקדח: ${PS.mag + PS.reserve}${PS.inv.rifle ? ` · כדורי רובה: ${(PS.rMag || 0) + (PS.rReserve || 0)}` : ''}</p>`, [...rows, ['סגירה']]);
  }
  function use(it) { if (it.id === 'medkit') { PS.health = 100; PS.inv.medkit--; ctx.say('❤ טופלתם בערכת העזרה הראשונה') } ctx.savePS?.() }
  function callCar(it) {
    if (ctx.mode !== 'world') { ctx.say('הרכבים שלכם נשארו בארץ'); return }
    const P = ctx.P, a = P.yaw; let x = P.x + Math.cos(a) * 5, z = P.z - Math.sin(a) * 5; if (ctx.blocked(x, z)) { x = P.x - Math.cos(a) * 5; z = P.z + Math.sin(a) * 5 }
    (ctx.city.parked || []).filter(p => p.mine === it.id).forEach(p => { ctx.city.root.remove(p.v); ctx.city.parked.splice(ctx.city.parked.indexOf(p), 1) });
    const v = vehicle(it.kind, it.col); v.position.set(x, ctx.ground(x, z) + ctx.surf(x, z) + .05, z); v.rotation.y = a; ctx.city.root.add(v); ctx.city.parked.push({ v, owned: true, official: true, mine: it.id }); ctx.say(`${it.he} חונה לידכם · F כדי לנסוע`);
  }
  addEventListener('keydown', e => { if (!ctx.started || ctx.paused || e.target.tagName === 'INPUT') return; if (e.code === 'KeyI') invUI();
    if (e.code === 'KeyM' && PS.equip.megaphone) { // עצרת רחוב עם מגפון
      if ((ctx.gameHours - (PS.rallyAt ?? -9)) < 1) { ctx.say('אפשר לנאום שוב בעוד קצת זמן'); return } const n = ctx.city.crowd.near(ctx.P.x, ctx.P.z, 25); if (n < 4) { ctx.say('צריך קהל של לפחות 4 אנשים בסביבה'); return }
      PS.rallyAt = ctx.gameHours; ctx.changeSupport(PS.equip.flag ? 3 : 2); ctx.news(`עצרת רחוב ספונטנית של ${PS.name}: עשרות התאספו`); ctx.tone?.(300, .6, .15, 'sawtooth', 500) } });
  ctx.inventory = invUI;
  return {
    update(dt) {
      stream(dt);
      // משכורת חבר/ת כנסת: 250 ש״ח לכל שעת משחק (לא אחרי הדחה)
      if (ctx.gameHours - PS.lastPay >= 1) { const h = Math.floor(ctx.gameHours - PS.lastPay); PS.lastPay += h; if (!PS.impeached) PS.money += 250 * h }
      moneyEl.textContent = fmt(PS.money);
    },
    triggers: () => cur ? cur.trig : [],
    close, open
  };
}
