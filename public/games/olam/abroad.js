/* ערים בחו"ל: וושינגטון, לונדון ובריסל. נבנות פרוצדורלית בנחיתה, עם דמויות ורכבים מקומיים */
import * as THREE from 'three';
import { mat, merge, sign, Crowd, Traffic, gridGraph, textTexture } from './life.js';
import { facadeTex, roadTex, boxUV, mulberry } from './city.js';

const STYLE = {
  washington: { he: 'וושינגטון', step: 80, rad: 340, kinds: ['white', 'stone'], hMin: 10, hMax: 30, crowd: { shirt: null }, traffic: [['car', null], ['car', null], ['bus', 0xe8b10f]], ground: 0x6f9a52, meet: 'פגישה דיפלומטית בגבעת הקפיטול', fun: 'תצפית מהאובליסק' },
  london: { he: 'לונדון', step: 56, rad: 300, kinds: ['brick', 'stone'], hMin: 10, hMax: 22, traffic: [['bus', 0xc8102e], ['cab', 0x111111], ['cab', 0x111111], ['car', null]], ground: 0x5f8a4a, meet: 'פגישה דיפלומטית בפרלמנט הבריטי', fun: 'תה ליד מגדל השעון' },
  brussels: { he: 'בריסל', step: 50, rad: 280, kinds: ['brick', 'white', 'stone'], hMin: 12, hMax: 24, traffic: [['tram', 0xf2c200], ['car', null], ['car', null]], ground: 0x6a8f4e, meet: 'פגישה במוסדות האיחוד האירופי', fun: 'וופל בכיכר המרכזית' }
};

export function initAbroad(ctx) {
  const root = new THREE.Group(); root.visible = false; ctx.scene.add(root);
  const A = { root, colliders: [], solid: [], triggers: [], crowd: null, traffic: null, dest: null };
  const FM = { white: facadeTex('white'), stone: facadeTex('stone'), brick: facadeTex('brick'), glass: facadeTex('glass') };
  const RT = roadTex(), roadMat = new THREE.MeshStandardMaterial({ map: RT, roughness: .92, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });

  function build(dest) {
    root.clear(); A.colliders.length = 0; A.solid.length = 0; A.triggers.length = 0; if (A.crowd) A.crowd.clear();
    const S = STYLE[dest], rnd = mulberry(dest.length * 977 + 5), st = S.step, R = 11;
    const gnd = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000).rotateX(-Math.PI / 2), mat(S.ground, { roughness: 1 })); gnd.receiveShadow = true; root.add(gnd); A.solid.push(gnd);
    const G = gridGraph(0, 0, st, S.rad); A.graph = G;
    const rp = []; for (const n of G.nodes) for (const k of n.nb) { const m = G.nodes[k]; if (m.i < n.i || m.j < n.j) continue; const L = st + R, g = new THREE.PlaneGeometry(R, L).rotateX(-Math.PI / 2); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++)uv.setY(i, uv.getY(i) * L / 22); if (m.i !== n.i) g.rotateY(Math.PI / 2); g.translate((n.x + m.x) / 2, .04, (n.z + m.z) / 2); rp.push(g) }
    const roads = new THREE.Mesh(merge(rp), roadMat); roads.receiveShadow = true; root.add(roads);
    const walkMat = mat(dest === 'brussels' ? 0x8f8578 : 0xc9c3b6); const walks = [], bp = {};
    const cells = []; for (const n of G.nodes) if ([[1, 0], [0, 1], [1, 1]].every(([a, b]) => G.idx.has((n.i + a) + ',' + (n.j + b)))) cells.push(n);
    const reserved = { washington: ['0,-3', '-1,-3', '0,2', '-1,2', '0,1', '-1,1'], london: ['-3,0', '-3,-1', '0,0', '-1,0'], brussels: ['0,0', '-1,0', '0,-1', '-1,-1', '2,-3', '2,-2'] }[dest];
    for (const n of cells) {
      const key = n.i + ',' + n.j, bx = n.x + st / 2, bz = n.z + st / 2, half = st / 2 - R / 2 - .5; walks.push(new THREE.BoxGeometry(half * 2, .25, half * 2).translate(bx, .12, bz));
      if (reserved.includes(key)) continue;
      if (dest === 'brussels' || dest === 'london') { // שורות בתים צרים לאורך הרחוב
        const w0 = dest === 'brussels' ? 6.5 : 7.5, inner = half - 2;
        for (const sd of [-1, 1]) for (let x = -inner + w0 / 2; x < inner - w0 / 2 + .1; x += w0) {
          const h = S.hMin + Math.floor(rnd() * (S.hMax - S.hMin) / 3) * 3, d = 13, k = S.kinds[rnd() * S.kinds.length | 0], cx = bx + x, cz = bz + sd * (inner - d / 2);
          (bp[k] = bp[k] || []).push(boxUV(w0 - .3, h, d, [w0, 7]).translate(cx, .25 + h / 2, cz));
          if (dest === 'brussels') { const gab = new THREE.CylinderGeometry(0, w0 * .62, 4.5, 4, 1).rotateY(Math.PI / 4).scale(1, 1, d / w0 * .9).translate(cx, .25 + h + 2.25, cz); (bp.roof = bp.roof || []).push(gab) }
          else { const rf = new THREE.BoxGeometry(w0 - .3, 1.2, d * .9).translate(cx, .25 + h + .6, cz); (bp.roofL = bp.roofL || []).push(rf); if (rnd() < .5) (bp.chim = bp.chim || []).push(new THREE.BoxGeometry(.8, 2, .8).translate(cx + 1.5, .25 + h + 2, cz)) }
          A.colliders.push({ minX: cx - w0 / 2, maxX: cx + w0 / 2, minZ: cz - d / 2, maxZ: cz + d / 2, top: h });
        }
      } else { // וושינגטון: מבנים לבנים נמוכים ורחבים עם עמודים
        const h = S.hMin + Math.floor(rnd() * (S.hMax - S.hMin) / 4) * 4, w = half * 2 - 8, k = S.kinds[rnd() * 2 | 0];
        (bp[k] = bp[k] || []).push(boxUV(w, h, w, [10, 12]).translate(bx, .25 + h / 2, bz)); A.colliders.push({ minX: bx - w / 2, maxX: bx + w / 2, minZ: bz - w / 2, maxZ: bz + w / 2, top: h });
        for (let c = 0; c < 8; c++) (bp.col = bp.col || []).push(new THREE.CylinderGeometry(.5, .55, h * .8, 10).translate(bx - w / 2 + 3 + c * (w - 6) / 7, .25 + h * .4, bz + w / 2 + 1.5));
      }
    }
    const extra = { roof: mat(0x6b4a3a, { flatShading: true }), roofL: mat(0x4a4f57), chim: mat(0x7a3d2a), col: mat(0xf2efe8) };
    for (const k in bp) { const m = new THREE.Mesh(merge(bp[k]), FM[k] || extra[k]); m.castShadow = m.receiveShadow = true; root.add(m); A.solid.push(m) }
    const wm = new THREE.Mesh(merge(walks), walkMat); wm.receiveShadow = true; root.add(wm); A.solid.push(wm);
    landmarks(dest, S, st);
    // שדה התעופה: נקודת מונית בכיכר
    const taxi = sign(['✈ Airport · שדה התעופה', 'טיסה הביתה'], 7, 2, { bg: '#0d2b5c', size: 62, rtl: false }); taxi.position.set(16, 3.2, 26); root.add(taxi);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, 3.2), mat(0x888888)); pole.position.set(16, 1.6, 26.2); root.add(pole);
    A.triggers.push({ id: 'flyhome', x: 16, z: 29, r: 4.5, label: 'מונית לשדה התעופה · טיסה הביתה' });
    const welcome = sign([`ברוכים הבאים ל${S.he}`, { washington: 'Welcome to Washington, D.C.', london: 'Welcome to London', brussels: 'Bienvenue à Bruxelles · Welkom' }[dest]], 12, 3, { bg: '#ffffff', fg: '#14163a', size: 64 }); welcome.position.set(0, 3.5, 20); root.add(welcome);
    A.crowd = new Crowd(root, G, ctx.HIGH ? 50 : 28, { ground: () => .25, side: 6.6, rnd });
    A.traffic = new Traffic(root, G, ctx.HIGH ? 16 : 9, { ground: () => .04, side: 2.6, rnd, kinds: S.traffic });
  }
  function landmarks(dest, S, st) {
    const add = (geo, m, x, y, z, solid = true) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; root.add(o); if (solid) A.solid.push(o); return o };
    const white = mat(0xf1eee6, { roughness: .6 }), lead = mat(0x9aa3ad, { metalness: .5, roughness: .35 });
    if (dest === 'washington') { // בניין כיפה גדול ואובליסק
      const z0 = -3 * st + st / 2 - 20; add(boxUV(120, 22, 46, [10, 11]), FM.white, 0, 11, z0); add(new THREE.CylinderGeometry(15, 16, 14, 32), white, 0, 29, z0); add(new THREE.SphereGeometry(15, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), white, 0, 36, z0); add(new THREE.CylinderGeometry(1.5, 2.2, 8, 12), white, 0, 54, z0);
      for (let c = 0; c < 16; c++) add(new THREE.CylinderGeometry(.7, .75, 18, 12), white, -30 + c * 4, 9, z0 + 25);
      add(new THREE.BoxGeometry(70, 1, 10), white, 0, .5, z0 + 30);
      A.colliders.push({ minX: -60, maxX: 60, minZ: z0 - 23, maxZ: z0 + 26, top: 40 });
      A.triggers.push({ id: 'meet', x: 0, z: z0 + 34, r: 5, label: S.meet });
      const oz = 2 * st; add(new THREE.BoxGeometry(6, 110, 6).translate(0, 0, 0), white, 0, 55, oz); add(new THREE.ConeGeometry(4.3, 7, 4).rotateY(Math.PI / 4), white, 0, 113.5, oz); A.colliders.push({ minX: -3, maxX: 3, minZ: oz - 3, maxZ: oz + 3, top: 117 });
      add(new THREE.PlaneGeometry(26, 120).rotateX(-Math.PI / 2), mat(0x3a6f8f, { roughness: .05, metalness: .2 }), 0, .1, st * .6, false);
      A.triggers.push({ id: 'fun', x: 0, z: oz + 7, r: 5, label: S.fun });
    }
    if (dest === 'london') { // מגדל שעון ונהר
      const x0 = -3 * st + st / 2; add(new THREE.BoxGeometry(12, 70, 12), mat(0xc8b27a, { roughness: .7 }), x0, 35, 0); const face = new THREE.MeshStandardMaterial({ map: clockTex(), roughness: .5, emissive: 0xfff2c0, emissiveIntensity: .25 }); face.emissiveMap = face.map;
      [[0, 6.05, 0], [Math.PI, -6.05, 0], [Math.PI / 2, 0, 6.05], [-Math.PI / 2, 0, -6.05]].forEach(([r, dz, dx]) => { const f = add(new THREE.CircleGeometry(4.2, 32), face, x0 + dx, 58, dz, false); f.rotation.y = r }); add(new THREE.ConeGeometry(8.6, 18, 4).rotateY(Math.PI / 4), mat(0x4a5560, { metalness: .4 }), x0, 79, 0);
      A.colliders.push({ minX: x0 - 6, maxX: x0 + 6, minZ: -6, maxZ: 6, top: 88 });
      add(new THREE.PlaneGeometry(60, 1200).rotateX(-Math.PI / 2), mat(0x3a5566, { roughness: .08, metalness: .2 }), x0 - 60, .08, 0, false);
      A.triggers.push({ id: 'meet', x: x0 + 10, z: 10, r: 5, label: S.meet }); A.triggers.push({ id: 'fun', x: x0 + 9, z: -9, r: 4, label: S.fun });
      add(boxUV(26, 18, 70, [8, 9]), FM.stone, x0 + 20, 9, 40); A.colliders.push({ minX: x0 + 7, maxX: x0 + 33, minZ: 5, maxZ: 75, top: 18 });
    }
    if (dest === 'brussels') { // בניין זכוכית של מוסדות האיחוד וכיכר מרוצפת
      const cx = 2 * st + st / 2, cz = -3 * st + st; const glass = FM.glass;
      add(boxUV(14, 40, 90, [6, 8]), glass, cx, 20, cz); add(boxUV(90, 40, 14, [6, 8]), glass, cx, 20, cz);
      A.colliders.push({ minX: cx - 7, maxX: cx + 7, minZ: cz - 45, maxZ: cz + 45, top: 40 }, { minX: cx - 45, maxX: cx + 45, minZ: cz - 7, maxZ: cz + 7, top: 40 });
      const flags = ['#003399', '#003399', '#003399']; for (let k = 0; k < 6; k++) { add(new THREE.CylinderGeometry(.07, .07, 9), mat(0xdddddd, { metalness: .8 }), cx - 30 + k * 4, 4.5, cz + 50); const f = add(new THREE.PlaneGeometry(2, 1.3), new THREE.MeshStandardMaterial({ map: euFlag(), side: THREE.DoubleSide }), cx - 29 + k * 4, 8.2, cz + 50, false) }
      A.triggers.push({ id: 'meet', x: cx - 12, z: cz + 12, r: 5, label: S.meet });
      add(new THREE.PlaneGeometry(st * 2 - 12, st * 2 - 12).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: cobble(), roughness: .85 }), 0, .27, 0, false);
      A.triggers.push({ id: 'fun', x: -8, z: -8, r: 5, label: S.fun });
    }
  }
  A.enter = (dest, purpose) => {
    A.dest = dest; A.purpose = purpose; A.met = false; A.fun = false; build(dest);
    ctx.mode = 'abroad'; ctx.PS.location = dest; root.visible = true; ctx.setWorldVisible(false);
    ctx.P.x = 16; ctx.P.z = 34; ctx.P.y = 2; ctx.P.yaw = Math.PI; ctx.P.pitch = 0; ctx.P.fly = false;
    ctx.news(`${ctx.PS.name} נחת/ה ב${STYLE[dest].he} ${purpose === 'diplomatic' ? 'לשליחות דיפלומטית' : 'לחופשה'}`);
    ctx.say(`ברוכים הבאים ל${STYLE[dest].he} · ${purpose === 'diplomatic' ? 'חפשו את מקום הפגישה הדיפלומטית' : 'תהנו מהחופשה'}`);
  };
  A.leave = () => { root.visible = false; if (A.crowd) A.crowd.clear(); root.clear(); A.triggers.length = 0; A.colliders.length = 0; A.solid.length = 0 };
  ctx.addAction('flyhome', () => ctx.modal(`<h1>שדה התעופה</h1><p>טסים חזרה לישראל, לנתב״ג?</p>`, [['✈ טסים הביתה', () => ctx.flight.home()], ['עוד נשארים']]));
  ctx.addAction('meet', () => {
    if (A.purpose !== 'diplomatic') { ctx.say('אתם בחופשה. הפגישות מחכות לשליחות הבאה'); return }
    if (A.met) { ctx.say('כבר נפגשתם כאן בביקור הזה'); return }
    A.met = true; ctx.changeSupport(+8); ctx.missionEvent?.('meet'); ctx.news(`פגישה דיפלומטית מוצלחת ל${ctx.PS.name} ב${STYLE[A.dest].he}`);
    ctx.modal(`<h1>הפגישה הצליחה</h1><p>שיחה ארוכה עם בכירים מקומיים על שיתוף פעולה כלכלי וביטחוני. התקשורת בארץ מסקרת את הביקור.</p><p><b>+8% תמיכה ציבורית</b></p>`, [['מצוין']]);
  });
  ctx.addAction('fun', () => { if (A.fun) { ctx.say('כבר עשיתם את זה. אולי קפה נוסף?'); return } A.fun = true; ctx.changeSupport(+2); ctx.say(`${STYLE[A.dest].fun} · מנוחה טובה (+2% תמיכה)`) });
  A.update = dt => { if (A.crowd) { A.crowd.update(dt, ctx.P.x, ctx.P.z); A.traffic.update(dt) } };
  return A;
}
function clockTex() { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#f7f0d8'; x.beginPath(); x.arc(128, 128, 124, 0, 7); x.fill(); x.strokeStyle = '#2a2418'; x.lineWidth = 8; x.stroke();
  for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; x.lineWidth = 6; x.beginPath(); x.moveTo(128 + Math.sin(a) * 96, 128 - Math.cos(a) * 96); x.lineTo(128 + Math.sin(a) * 112, 128 - Math.cos(a) * 112); x.stroke() }
  x.lineWidth = 8; x.beginPath(); x.moveTo(128, 128); x.lineTo(128, 60); x.stroke(); x.lineWidth = 6; x.beginPath(); x.moveTo(128, 128); x.lineTo(180, 150); x.stroke(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t }
function euFlag() { const c = document.createElement('canvas'); c.width = 300; c.height = 200; const x = c.getContext('2d'); x.fillStyle = '#003399'; x.fillRect(0, 0, 300, 200); x.fillStyle = '#ffcc00'; for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; x.beginPath(); x.arc(150 + Math.sin(a) * 66, 100 - Math.cos(a) * 66, 7, 0, 7); x.fill() } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t }
function cobble() { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#6d655b'; x.fillRect(0, 0, 256, 256); for (let j = 0; j < 16; j++)for (let i = 0; i < 16; i++) { const l = 90 + Math.random() * 40; x.fillStyle = `rgb(${l + 20},${l + 12},${l})`; x.fillRect(i * 16 + (j % 2) * 8 + 1, j * 16 + 1, 14, 14) } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(12, 12); t.colorSpace = THREE.SRGBColorSpace; return t }
