/* ערים בחו"ל: וושינגטון, לונדון ובריסל. נבנות פרוצדורלית בנחיתה, עם דמויות ורכבים מקומיים */
import * as THREE from 'three';
import { mat, merge, sign, Crowd, Traffic, gridGraph, textTexture } from './life.js';
import { facadeTex, roadTex, boxUV, mulberry } from './city.js';

const STYLE = {
  washington: { he: 'וושינגטון', step: 80, rad: 340, kinds: ['white', 'stone'], hMin: 10, hMax: 30, crowd: { shirt: null }, traffic: [['car', null], ['car', null], ['bus', 0xe8b10f]], ground: 0x6f9a52, meet: 'פגישה דיפלומטית בגבעת הקפיטול', fun: 'תצפית מהאובליסק' },
  london: { he: 'לונדון', step: 56, rad: 300, kinds: ['brick', 'stone'], hMin: 10, hMax: 22, traffic: [['bus', 0xc8102e], ['cab', 0x111111], ['cab', 0x111111], ['car', null]], ground: 0x5f8a4a, meet: 'פגישה דיפלומטית בפרלמנט הבריטי', fun: 'תה ליד מגדל השעון' },
  brussels: { he: 'בריסל', step: 50, rad: 280, kinds: ['brick', 'white', 'stone'], hMin: 12, hMax: 24, traffic: [['tram', 0xf2c200], ['car', null], ['car', null]], ground: 0x6a8f4e, meet: 'פגישה במוסדות האיחוד האירופי', fun: 'וופל בכיכר המרכזית' },
  newyork: { he: 'ניו יורק', en: 'Welcome to New York City', step: 60, rad: 320, kinds: ['glass', 'stone', 'brick'], hMin: 30, hMax: 120, traffic: [['cab', 0xf2c200], ['cab', 0xf2c200], ['car', null], ['bus', 0x2a5db0]], ground: 0x5f8a4a, meet: 'נאום בעצרת הכללית של האו״ם', fun: 'סיבוב בסנטרל פארק', mark: 'un' },
  paris: { he: 'פריז', en: 'Bienvenue à Paris', step: 54, rad: 290, kinds: ['white', 'stone'], hMin: 14, hMax: 24, traffic: [['car', null], ['car', null], ['bus', 0x3a7a3a]], ground: 0x6a8f4e, meet: 'פגישה בארמון האליזה', fun: 'קרואסון מול מגדל הברזל', mark: 'lattice' },
  berlin: { he: 'ברלין', en: 'Willkommen in Berlin', step: 58, rad: 300, kinds: ['stone', 'glass', 'white'], hMin: 14, hMax: 30, traffic: [['tram', 0xf2c200], ['car', null], ['car', null]], ground: 0x648a4c, meet: 'פגישה בבונדסטאג', fun: 'טיול ליד שער העיר', mark: 'gate' },
  rome: { he: 'רומא', en: 'Benvenuti a Roma', step: 52, rad: 280, kinds: ['stone', 'brick'], hMin: 10, hMax: 20, traffic: [['car', null], ['car', null], ['bus', 0xb03030]], ground: 0x7a8f4e, meet: 'פגישה עם ראש ממשלת איטליה', fun: 'גלידה ליד האמפיתיאטרון', mark: 'arena' },
  athens: { he: 'אתונה', en: 'Καλώς ήρθατε · Welcome to Athens', step: 50, rad: 270, kinds: ['white', 'stone'], hMin: 8, hMax: 16, traffic: [['car', null], ['car', null], ['bus', 0x2a7de1]], ground: 0x8a8f5a, meet: 'פגישה על שיתוף פעולה אזורי', fun: 'תצפית מהגבעה העתיקה', mark: 'temple' },
  dubai: { he: 'דובאי', en: 'Welcome to Dubai · مرحبا', step: 70, rad: 330, kinds: ['glass', 'white'], hMin: 30, hMax: 140, traffic: [['sport', 0xeeeeee], ['suv', 0x111111], ['car', null]], ground: 0xc9b27a, meet: 'פגישה על הסכמי אברהם', fun: 'שוק הזהב', mark: 'spire' },
  rabat: { he: 'רבאט', en: 'Bienvenue à Rabat · مرحبا', step: 50, rad: 270, kinds: ['white', 'stone'], hMin: 8, hMax: 16, traffic: [['car', null], ['cab', 0x2a7de1], ['car', null]], ground: 0xa89a6a, meet: 'פגישה במשרד החוץ המרוקאי', fun: 'תה נענע בקסבה', mark: 'tower' },
  cairo: { he: 'קהיר', en: 'Welcome to Cairo · مرحبا', step: 56, rad: 300, kinds: ['stone', 'white'], hMin: 12, hMax: 30, traffic: [['car', null], ['cab', 0x111111], ['bus', 0xb0a030]], ground: 0xc8b07a, meet: 'שיחות על השקט ברצועה', fun: 'תצפית על הפירמידות', mark: 'pyramid' },
  amman: { he: 'עמאן', en: 'Welcome to Amman · مرحبا', step: 52, rad: 280, kinds: ['stone', 'white'], hMin: 8, hMax: 18, traffic: [['car', null], ['cab', 0xf2c200], ['car', null]], ground: 0xb8a070, meet: 'פגישה על המים ושיתוף הפעולה בבקעה', fun: 'ביקור במצודה העתיקה', mark: 'arena' }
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
    const reserved = ({ washington: ['0,-3', '-1,-3', '0,2', '-1,2', '0,1', '-1,1'], london: ['-3,0', '-3,-1', '0,0', '-1,0'], brussels: ['0,0', '-1,0', '0,-1', '-1,-1', '2,-3', '2,-2'] })[dest] || ['0,-2'];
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
        if (dest === 'washington') { const h = S.hMin + Math.floor(rnd() * (S.hMax - S.hMin) / 4) * 4, w = half * 2 - 8, k = S.kinds[rnd() * 2 | 0];
          (bp[k] = bp[k] || []).push(boxUV(w, h, w, [10, 12]).translate(bx, .25 + h / 2, bz)); A.colliders.push({ minX: bx - w / 2, maxX: bx + w / 2, minZ: bz - w / 2, maxZ: bz + w / 2, top: h });
          for (let c = 0; c < 8; c++) (bp.col = bp.col || []).push(new THREE.CylinderGeometry(.5, .55, h * .8, 10).translate(bx - w / 2 + 3 + c * (w - 6) / 7, .25 + h * .4, bz + w / 2 + 1.5)) }
        else { // שאר הערים: מגדלים או בלוקים לפי סגנון העיר, גבוהים יותר במרכז
          const dC = Math.hypot(bx, bz) / S.rad, lots = S.hMax > 60 ? 4 : rnd() < .5 ? 1 : 4, inner = half - 3, q = inner / 2;
          const L = lots === 1 ? [[0, 0, inner * 2 - 2]] : [[-q, -q, inner - 3], [q, -q, inner - 3], [-q, q, inner - 3], [q, q, inner - 3]];
          for (const [ox, oz, w] of L) { const h = Math.max(S.hMin, Math.round((S.hMin + rnd() * (S.hMax - S.hMin) * (1.15 - dC)) / 3.5) * 3.5), k = S.kinds[rnd() * S.kinds.length | 0], ww = w * (.75 + rnd() * .2), x = bx + ox, z = bz + oz;
            (bp[k] = bp[k] || []).push(boxUV(ww, h, ww, [8, 7]).translate(x, .25 + h / 2, z)); A.colliders.push({ minX: x - ww / 2, maxX: x + ww / 2, minZ: z - ww / 2, maxZ: z + ww / 2, top: h }) } }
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
    const welcome = sign([`ברוכים הבאים ל${S.he}`, ({ washington: 'Welcome to Washington, D.C.', london: 'Welcome to London', brussels: 'Bienvenue à Bruxelles · Welkom' }[dest] || S.en || 'Welcome')], 12, 3, { bg: '#ffffff', fg: '#14163a', size: 64 }); welcome.position.set(0, 3.5, 20); root.add(welcome);
    A.crowd = new Crowd(root, G, ctx.HIGH ? 50 : 28, { ground: () => .25, side: 6.6, rnd });
    A.traffic = new Traffic(root, G, ctx.HIGH ? 16 : 9, { ground: () => .04, side: 2.6, rnd, kinds: S.traffic });
  }
  function landmarks(dest, S, st) {
    const add = (geo, m, x, y, z, solid = true) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; root.add(o); if (solid) A.solid.push(o); return o };
    const white = mat(0xf1eee6, { roughness: .6 }), lead = mat(0x9aa3ad, { metalness: .5, roughness: .35 });
    if (S.mark) { // ציון דרך לכל עיר, בבלוק שמור ליד הכניסה, ונקודות הפגישה והבילוי לידו
      const half = st / 2 - 11 / 2 - .5, K = Math.min(1, (half - 2) / 26), mx = st / 2, mz = -2 * st + st / 2, lg = new THREE.Group(); lg.position.set(mx, 0, mz); lg.scale.setScalar(K); root.add(lg);
      const stone = mat(0xd8c8a4, { roughness: .8 }), steel = mat(0x6b5a48, { metalness: .6, roughness: .45 }), glassM = FM.glass;
      const ad = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; lg.add(o); A.solid.push(o); return o };
      const col = (x, z, w, d, top) => A.colliders.push({ minX: mx + (x - w / 2) * K, maxX: mx + (x + w / 2) * K, minZ: mz + (z - d / 2) * K, maxZ: mz + (z + d / 2) * K, top: top * K });
      const M = S.mark;
      if (M === 'lattice') { for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4, leg = ad(new THREE.CylinderGeometry(.6, 1.6, 60, 4), steel, Math.cos(a) * 9, 28, Math.sin(a) * 9); leg.rotation.set(-Math.sin(a) * .26, 0, Math.cos(a) * .26) } ad(new THREE.BoxGeometry(14, 1.5, 14), steel, 0, 22, 0); ad(new THREE.CylinderGeometry(.8, 4, 60, 4).rotateY(Math.PI / 4), steel, 0, 86, 0); ad(new THREE.BoxGeometry(6, 1.2, 6), steel, 0, 57, 0); for (const [x, z] of [[9, 9], [-9, 9], [9, -9], [-9, -9]]) col(x * 1.25, z * 1.25, 4, 4, 20) }
      if (M === 'gate') { for (let k = 0; k < 6; k++) { ad(new THREE.CylinderGeometry(.9, 1, 14, 16), stone, -12.5 + k * 5, 7, 0); col(-12.5 + k * 5, 0, 2, 2, 14) } ad(new THREE.BoxGeometry(30, 4, 5), stone, 0, 16, 0); ad(new THREE.BoxGeometry(6, 3, 3), steel, 0, 19.5, 0) }
      if (M === 'arena') { const am = mat(0xc9b48a, { roughness: .85, side: THREE.DoubleSide }); for (let r = 0; r < 4; r++) ad(new THREE.CylinderGeometry(24 - r * .4, 24 - r * .4, 6, 48, 1, true), am, 0, 3 + r * 6, 0); for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2; ad(new THREE.BoxGeometry(1.2, 23, 1.2), am, Math.cos(a) * 24.4, 11.5, Math.sin(a) * 24.4) } col(0, 0, 48, 48, 24) }
      if (M === 'temple') { ad(new THREE.BoxGeometry(44, 6, 30), stone, 0, 3, 0); for (let i = 0; i < 8; i++) for (const zz of [-12, 12]) ad(new THREE.CylinderGeometry(.9, 1, 10, 16), mat(0xeee8d8), -17.5 + i * 5, 11, zz); ad(new THREE.CylinderGeometry(0, 26, 5, 4, 1).rotateY(Math.PI / 4).scale(1, 1, .62), mat(0xeee8d8), 0, 18.5, 0); col(0, 0, 44, 30, 21) }
      if (M === 'spire') { [60, 200, 320].forEach((h, k) => { const w = 22 - k * 6; ad(boxUV(w, h, w, [6, 8]), glassM, 0, h / 2, 0) }); ad(new THREE.CylinderGeometry(.5, 3, 60, 6), mat(0xdddddd, { metalness: .8, roughness: .2 }), 0, 350, 0); col(0, 0, 22, 22, 380) }
      if (M === 'tower') { ad(boxUV(12, 44, 12, [4, 10]), FM.stone, 0, 22, 0); ad(new THREE.BoxGeometry(7, 8, 7), stone, 0, 48, 0); ad(new THREE.SphereGeometry(2, 12, 8), mat(0xd4af37, { metalness: .8 }), 0, 54, 0); col(0, 0, 12, 12, 56) }
      if (M === 'pyramid') { const pz = -S.rad - 140; for (const [x, z, r, h, c] of [[-60, pz, 70, 90, 0xd7b97a], [80, pz - 50, 50, 64, 0xd2b272]]) { const o = new THREE.Mesh(new THREE.ConeGeometry(r, h, 4).rotateY(Math.PI / 4), mat(c, { roughness: .95 })); o.position.set(x, h / 2, z); o.castShadow = true; root.add(o) } ad(new THREE.BoxGeometry(18, 1, 18), stone, 0, .5, 0); const s2 = sign(['הפירמידות מצפון לעיר', 'Pyramids · الأهرامات'], 8, 2, { bg: '#f4efe2', fg: '#3a2a10', size: 60 }); s2.position.set(0, 3, 0); lg.add(s2) }
      if (M === 'un') { ad(boxUV(30, 150, 12, [8, 30]), glassM, 0, 75, -8); ad(new THREE.BoxGeometry(44, 12, 16), mat(0xdcd8cc), 0, 6, 12); for (let k = 0; k < 9; k++) ad(new THREE.CylinderGeometry(.07, .07, 9), mat(0xdddddd, { metalness: .8 }), -20 + k * 5, 4.5, 24); col(0, -8, 30, 12, 150); col(0, 12, 44, 16, 12) }
      const ez = mz + half - 1.2; A.triggers.push({ id: 'meet', x: mx + half * .55, z: ez, r: 4.5, label: S.meet }); A.triggers.push({ id: 'fun', x: mx - half * .55, z: ez, r: 4.5, label: S.fun });
    }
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
