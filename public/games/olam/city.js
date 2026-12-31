/* העיר בארץ: רחובות, בניינים, הכנסת, תחנת משטרה, מטווח, ונמל התעופה. כולל הולכי רגל ותנועה */
import * as THREE from 'three';
import { mat, merge, sign, Crowd, Traffic, gridGraph, vehicle, textTexture } from './life.js';

const STEP = 60, ROAD = 11;

/* טקסטורת חזית: חלונות בגריד, וגרסה זוהרת ללילה (חלק מהחלונות דולקים) */
function facadeTex(kind) {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
  const e = document.createElement('canvas'); e.width = e.height = S; const y = e.getContext('2d'); y.fillStyle = '#000'; y.fillRect(0, 0, S, S);
  const wall = { stone: '#d8c8a6', white: '#e9e6df', glass: '#6f8596', brick: '#9a4d33' }[kind];
  x.fillStyle = wall; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${kind === 'glass' ? '255,255,255' : '80,60,40'},${Math.random() * .06})`; x.fillRect(Math.random() * S, Math.random() * S, 2 + Math.random() * 6, 2 + Math.random() * 3) }
  if (kind === 'stone') { x.strokeStyle = 'rgba(120,100,70,.25)'; x.lineWidth = 1; for (let r = 0; r < S; r += 12) { x.beginPath(); x.moveTo(0, r); x.lineTo(S, r); x.stroke(); for (let k = (r / 12 % 2) * 14; k < S; k += 28) { x.beginPath(); x.moveTo(k, r); x.lineTo(k, r + 12); x.stroke() } } }
  const cols = 4, rows = 4, cw = S / cols, rh = S / rows;
  for (let r = 0; r < rows; r++)for (let k = 0; k < cols; k++) {
    const wx = k * cw + cw * .22, wy = r * rh + rh * .2, ww = cw * .56, wh = rh * .55;
    if (kind === 'glass') { x.fillStyle = '#2b3d4d'; x.fillRect(k * cw + 2, r * rh + rh * .12, cw - 4, rh * .76) } else { x.fillStyle = '#26323d'; x.fillRect(wx, wy, ww, wh); x.fillStyle = 'rgba(255,255,255,.18)'; x.fillRect(wx, wy, ww, wh * .18); x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(wx - 2, wy + wh, ww + 4, 4) }
    if (Math.random() < .32) { y.fillStyle = `hsl(${40 + Math.random() * 15},90%,${55 + Math.random() * 20}%)`; kind === 'glass' ? y.fillRect(k * cw + 2, r * rh + rh * .12, cw - 4, rh * .76) : y.fillRect(wx, wy, ww, wh) }
  }
  x.fillStyle = wall; x.fillRect(0, 0, 8, 8); y.fillStyle = '#000'; y.fillRect(0, 0, 8, 8);   // פינה "אטומה" לגגות
  const t = new THREE.CanvasTexture(c), te = new THREE.CanvasTexture(e);[t, te].forEach(q => { q.wrapS = q.wrapT = THREE.RepeatWrapping; q.anisotropy = 8 }); t.colorSpace = te.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: t, emissiveMap: te, emissive: 0xffffff, emissiveIntensity: 0, roughness: kind === 'glass' ? .25 : .85, metalness: kind === 'glass' ? .45 : 0 });
}
function roadTex() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#3a3c40'; x.fillRect(0, 0, 128, 256); for (let i = 0; i < 1800; i++) { x.fillStyle = `rgba(255,255,255,${Math.random() * .07})`; x.fillRect(Math.random() * 128, Math.random() * 256, 1.5, 1.5) }
  x.fillStyle = '#e8e2c8'; for (let v = 0; v < 256; v += 64) x.fillRect(62, v, 4, 34); x.fillStyle = '#ddd'; x.fillRect(4, 0, 3, 256); x.fillRect(121, 0, 3, 256);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function boxUV(w, h, d, tile = [12, 14]) { // קופסה עם UV במטרים כך שהחלונות בגודל אחיד
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv; const fw = [d, d, w, w, w, w], fh = [h, h, d, d, h, h];
  for (let f = 0; f < 6; f++)for (let k = 0; k < 4; k++) { const i = f * 4 + k, u = uv.getX(i), v = uv.getY(i); if (f === 2 || f === 3) uv.setXY(i, u * .02, v * .02); else uv.setXY(i, u * fw[f] / tile[0], v * fh[f] / tile[1]) }
  return g;
}
export function buildingSet(kinds) { const M = {}; kinds.forEach(k => M[k] = facadeTex(k)); return M }
export { facadeTex, roadTex, boxUV };

export function initCity(ctx) {
  const root = new THREE.Group(); ctx.scene.add(root);
  const C = { root, colliders: [], triggers: [], solid: [], crowd: null, traffic: null };
  const FM = buildingSet(['stone', 'white', 'glass']), RT = roadTex();
  const roadMat = new THREE.MeshStandardMaterial({ map: RT, roughness: .92, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const walkMat = new THREE.MeshStandardMaterial({ color: 0xcfc4ad, roughness: .9 });
  ctx.cityMats = Object.values(FM);

  function build() {
    root.clear(); C.colliders.length = 0; C.triggers.length = 0; C.solid.length = 0; if (C.crowd) C.crowd.clear(); C.buildings = []; C.parked = []; const doors = [];
    const { x: cx, z: cz, h: H } = ctx.CITY, A = ctx.AIR, gr = () => H;
    const special = { '0,0': 'plaza', '-1,0': 'plaza', '0,-3': 'knesset', '-1,-3': 'knesset2', '2,1': 'police', '-3,2': 'range' };
    const G = gridGraph(cx, cz, STEP, 300); C.graph = G;
    { const a = G.idx.get('0,-3'), b = G.idx.get('0,-2'); if (a != null && b != null) { G.nodes[a].nb = G.nodes[a].nb.filter(k => k !== b); G.nodes[b].nb = G.nodes[b].nb.filter(k => k !== a) } } // אין כביש שחוצה את הכנסת
    // כבישים
    const rp = [];
    for (const n of G.nodes) for (const k of n.nb) { const m = G.nodes[k]; if (m.i < n.i || m.j < n.j) continue; const L = STEP + ROAD, g = new THREE.PlaneGeometry(ROAD, L).rotateX(-Math.PI / 2);
      const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++)uv.setY(i, uv.getY(i) * L / 22); if (m.i !== n.i) g.rotateY(Math.PI / 2); g.translate((n.x + m.x) / 2, H + .05, (n.z + m.z) / 2); rp.push(g) }
    // כביש לנמל התעופה
    { const dx = A.x - cx, dz = A.z - cz, L = Math.hypot(dx, dz), g = new THREE.PlaneGeometry(ROAD, L - 250).rotateX(-Math.PI / 2); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++)uv.setY(i, uv.getY(i) * (L - 250) / 22); g.rotateY(Math.atan2(dx, dz)); g.translate(cx + dx * .5, H + .05, cz + dz * .5); rp.push(g) }
    const roads = new THREE.Mesh(merge(rp), roadMat); roads.receiveShadow = true; root.add(roads);
    // בלוקים ובניינים
    const bp = { stone: [], white: [], glass: [] }, walks = [], rnd = mulberry(ctx.SEED * 3 + 1);
    const cells = new Set(); for (const n of G.nodes) { const ok = [[0, 0], [1, 0], [0, 1], [1, 1]].every(([a, b]) => G.idx.has((n.i + a) + ',' + (n.j + b))); if (ok) cells.add(n.i + ',' + n.j) }
    for (const key of cells) {
      const [i, j] = key.split(',').map(Number), bx = cx + (i + .5) * STEP, bz = cz + (j + .5) * STEP, half = STEP / 2 - ROAD / 2 - .5, sp = special[key];
      walks.push(new THREE.BoxGeometry(half * 2, .3, half * 2).translate(bx, H + .15, bz));
      if (sp === 'knesset') walks.push(new THREE.BoxGeometry(14, .3, half * 2).translate(bx - STEP / 2, H + .15, bz));
      if (sp === 'plaza') { plaza(bx, bz, H); continue } if (sp === 'knesset') { knesset(bx - STEP / 2, bz, H); continue } if (sp === 'knesset2') continue; if (sp === 'police') { policeStation(bx, bz, H); continue } if (sp === 'range') { range(bx, bz, H); continue }
      const dC = Math.hypot(i + .5, j + .5), lots = rnd() < .5 ? 1 : rnd() < .6 ? 2 : 4, inner = half - 3;
      const L = lots === 1 ? [[0, 0, inner * 2, inner * 2]] : lots === 2 ? [[-inner / 2, 0, inner - 2, inner * 2], [inner / 2, 0, inner - 2, inner * 2]] : [[-inner / 2, -inner / 2, inner - 2, inner - 2], [inner / 2, -inner / 2, inner - 2, inner - 2], [-inner / 2, inner / 2, inner - 2, inner - 2], [inner / 2, inner / 2, inner - 2, inner - 2]];
      for (const [ox, oz, w, d] of L) {
        const hgt = Math.round((dC < 2.2 ? 26 + rnd() * 40 : dC < 3.5 ? 14 + rnd() * 20 : 8 + rnd() * 10) / 3.5) * 3.5, kind = dC < 2.2 && rnd() < .5 ? 'glass' : rnd() < .7 ? 'stone' : 'white';
        const W = w * (.8 + rnd() * .2), D = d * (.8 + rnd() * .2), x = bx + ox, z = bz + oz;
        bp[kind].push(boxUV(W, hgt, D).translate(x, H + .3 + hgt / 2, z)); const col = { minX: x - W / 2, maxX: x + W / 2, minZ: z - D / 2, maxZ: z + D / 2, top: H + hgt }; C.colliders.push(col);
        // דלת לרחוב: בצד שפונה החוצה מהבלוק
        const dx = lots === 1 ? 0 : Math.abs(ox) >= Math.abs(oz) ? Math.sign(ox) : 0, dz = dx ? 0 : (lots === 1 ? 1 : Math.sign(oz) || 1);
        const door = { x: x + dx * W / 2, z: z + dz * D / 2, nx: dx, nz: dz }; doors.push(door); C.buildings.push({ x, z, w: W, d: D, h: hgt, col, door, type: 'lobby', H });
        if (hgt > 20 && rnd() < .5) bp.white.push(boxUV(W * .5, 3, D * .5).translate(x, H + .3 + hgt + 1.5, z));
      }
    }
    // ארבע חנויות קרובות לכיכר
    const SHOPS = [['guns', 'נשקייה', 'Gun Shop', '#3d2b1f'], ['suits', 'חליפות לכנסת', 'Suits', '#1d2a5a'], ['cars', 'סוכנות רכב', 'Car Dealer', '#8a1c1c'], ['special', 'הכל לפוליטיקאי', 'Specials', '#2b5d2b']];
    C.buildings.slice().sort((a, b) => Math.hypot(a.door.x - cx - 30, a.door.z - cz - 30) - Math.hypot(b.door.x - cx - 30, b.door.z - cz - 30)).filter(b => b.w > 14 && b.d > 14).slice(0, 4).forEach((b, k) => {
      const [type, he, en, bg] = SHOPS[k]; b.type = type; b.label = he; const sg = sign([he, en], 8, 1.8, { bg, size: 72 }); sg.position.set(b.door.x + b.door.nx * .12, H + 4.6, b.door.z + b.door.nz * .12); sg.rotation.y = Math.atan2(b.door.nx, b.door.nz); root.add(sg) });
    // לשכה ליד הכנסת, הבית שלכם ליד הכיכר, ודירות מגורים בשאר הבניינים
    { const lob = C.buildings.filter(b => b.type === 'lobby'), K = C.knessetDoor, lab = (b, he, en, bg) => { const sg = sign([he, en], 6.5, 1.5, { bg, size: 66 }); sg.position.set(b.door.x + b.door.nx * .12, H + 3.9, b.door.z + b.door.nz * .12); sg.rotation.y = Math.atan2(b.door.nx, b.door.nz); root.add(sg) };
      if (K) { const off = lob.filter(b => b.w > 11 && b.d > 11).sort((a, b) => Math.hypot(a.x - K.x, a.z - K.z) - Math.hypot(b.x - K.x, b.z - K.z))[0]; if (off) { off.type = 'office'; off.label = 'הלשכה שלכם'; lab(off, 'הלשכה', 'Office', '#3b2f5a') } }
      const rest = lob.filter(b => b.type === 'lobby' && b.w > 10 && b.d > 10).sort((a, b) => Math.hypot(a.x - cx, a.z - cz) - Math.hypot(b.x - cx, b.z - cz));
      if (rest[2]) { rest[2].type = 'home'; rest[2].label = 'הבית שלכם'; lab(rest[2], 'הבית שלכם', 'Home', '#2d5a3b'); C.home = rest[2] }
      rest.slice(3).forEach(b => { if (rnd() < .45) { b.type = 'apartment'; b.label = 'בניין מגורים' } }) }
    // פתחי דלתות על החזיתות (מיזוג לרשת אחת)
    const dg = doors.map(d => new THREE.PlaneGeometry(2.4, 3).rotateY(Math.atan2(d.nx, d.nz)).translate(d.x + d.nx * .06, H + .3 + 1.5, d.z + d.nz * .06));
    if (dg.length) { const dm = new THREE.Mesh(merge(dg), new THREE.MeshStandardMaterial({ color: 0x1a1410, roughness: .4, metalness: .3, emissive: 0xffd9a0, emissiveIntensity: 0 })); root.add(dm); C.doorMat = dm.material }
    for (const k in bp) if (bp[k].length) { const m = new THREE.Mesh(merge(bp[k]), FM[k]); m.castShadow = m.receiveShadow = true; root.add(m); C.solid.push(m) }
    // רכב השרד שלכם, חונה ליד הכיכר
    { const v = vehicle('car', 0x0e1013); const fp = new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, .5), mat(0xcccccc)); fp.position.set(.8, 1.4, 2); v.add(fp); const fl = new THREE.Mesh(new THREE.PlaneGeometry(.36, .26), new THREE.MeshStandardMaterial({ map: flagTex(), side: THREE.DoubleSide })); fl.position.set(.98, 1.55, 2); fl.rotation.y = Math.PI / 2; v.add(fl);
      v.position.set(cx + 2.8, H + .05, cz + 20); v.userData.official = true; root.add(v); C.parked.push({ v, official: true }) }
    const wm = new THREE.Mesh(merge(walks), walkMat); wm.receiveShadow = true; root.add(wm); C.solid.push(wm);
    airport(A, H);
    // חיים: הולכי רגל ומכוניות
    const hg = (x, z) => ctx.height(x, z) + .3;
    C.crowd = new Crowd(root, G, ctx.HIGH ? 46 : 26, { ground: hg, side: 6.6, rnd });
    C.traffic = new Traffic(root, G, ctx.HIGH ? 14 : 8, { ground: (x, z) => ctx.height(x, z) + .05, side: 2.6, rnd, kinds: [['car', null], ['car', null], ['bus', 0x2a7de1]] });
  }
  function plaza(x, z, H) {
    const f = new THREE.Mesh(new THREE.CylinderGeometry(5, 5.4, .8, 24), mat(0xcfc4ad)); f.position.set(x, H + .7, z); root.add(f); C.solid.push(f);
    const w = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.4, .1, 24), mat(0x2e6f8e, { roughness: .05 })); w.position.set(x, H + 1.1, z); root.add(w);
    C.colliders.push({ minX: x - 5, maxX: x + 5, minZ: z - 5, maxZ: z + 5, top: H + 1.1 });
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2, t = new THREE.Mesh(new THREE.IcosahedronGeometry(2.2, 1), mat(0x4c7a34, { flatShading: true })); t.position.set(x + Math.cos(a) * 15, H + 4.5, z + Math.sin(a) * 15); t.castShadow = true; root.add(t);
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(.2, .3, 3.2, 6), mat(0x634529)); tr.position.set(t.position.x, H + 1.9, t.position.z); root.add(tr) }
  }
  function knesset(x, z, H) { // מבנה מלבני רחב עם עמודים, גג בולט, שלט ודגל
    const body = new THREE.Mesh(boxUV(70, 13, 34, [10, 13]), FM.stone); body.position.set(x, H + .3 + 6.5, z - 4); body.castShadow = body.receiveShadow = true; root.add(body); C.solid.push(body);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(80, 1.4, 44), mat(0xe9e4d6)); roof.position.set(x, H + 14, z - 4); roof.castShadow = true; root.add(roof); C.solid.push(roof);
    for (let k = 0; k < 18; k++) { const col = new THREE.Mesh(new THREE.BoxGeometry(1.1, 13.4, 1.1), mat(0xf1ece0)); col.position.set(x - 37 + k * 74 / 17, H + .3 + 6.7, z + 16.5); col.castShadow = true; root.add(col); C.solid.push(col) }
    const steps = new THREE.Mesh(new THREE.BoxGeometry(40, .6, 6), mat(0xcfc4ad)); steps.position.set(x, H + .45, z + 19.5); root.add(steps);
    const s = sign(['הכנסת', 'Knesset · כנסת ישראל'], 18, 3.6, { bg: '#f4efe2', fg: '#1d2a5a', size: 70 }); s.position.set(x, H + 15.9, z + 18.3); root.add(s);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.09, .12, 16, 8), mat(0xdddddd, { metalness: .8, roughness: .3 })); pole.position.set(x - 26, H + 8.3, z + 30); root.add(pole);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 3.2, 12, 4), new THREE.MeshStandardMaterial({ map: flagTex(), side: THREE.DoubleSide, roughness: .7 })); fl.position.set(x - 23.7, H + 14.5, z + 30); root.add(fl); C.flag = fl; C.flag0 = fl.geometry.attributes.position.array.slice();
    const kcol = { minX: x - 36, maxX: x + 36, minZ: z - 21, maxZ: z + 13, top: H + 14 }; C.colliders.push(kcol);
    C.knessetDoor = { x, z: z + 20 }; C.buildings.push({ x, z: z - 4, w: 70, d: 34, h: 13, col: kcol, door: { x, z: z + 13, nx: 0, nz: 1 }, type: 'knesset', H });
    { const dp = new THREE.Mesh(new THREE.PlaneGeometry(4, 4.4), mat(0x2a1f14, { roughness: .4 })); dp.position.set(x, H + .3 + 2.2, z + 13.06); root.add(dp) }

  }
  function policeStation(x, z, H) {
    const b = new THREE.Mesh(boxUV(34, 10.5, 26), FM.white); b.position.set(x, H + .3 + 5.25, z); b.castShadow = b.receiveShadow = true; root.add(b); C.solid.push(b);
    const s = sign(['משטרה', 'POLICE · شرطة'], 12, 2.6, { bg: '#1f4fbf', size: 72 }); s.position.set(x, H + 8.5, z - 13.06); s.rotation.y = Math.PI; root.add(s);
    C.colliders.push({ minX: x - 17, maxX: x + 17, minZ: z - 13, maxZ: z + 13, top: H + 10.5 });
    C.policeHQ = { x, z: z - 18 };
    for (let k = 0; k < 3; k++) { const v = vehicle('police'); v.position.set(x - 10 + k * 7, H + .3, z - 17); root.add(v); C.parked.push({ v, police: true }) }
  }
  function range(x, z, H) { // מטווח: כאן מותר לירות במטרות
    const berm = new THREE.Mesh(new THREE.BoxGeometry(30, 5, 3), mat(0x7a6648)); berm.position.set(x, H + 2.8, z + 16); root.add(berm); C.solid.push(berm);
    C.targets = [];
    for (let k = 0; k < 4; k++) { const t = new THREE.Mesh(new THREE.CylinderGeometry(.8, .8, .08, 24).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ map: targetTex(), roughness: .8 })); t.position.set(x - 9 + k * 6, H + 1.9, z + 13); t.userData.target = true; root.add(t); C.solid.push(t); C.targets.push(t);
      const st = new THREE.Mesh(new THREE.BoxGeometry(.1, 1.6, .1), mat(0x5a4632)); st.position.set(t.position.x, H + 1, z + 13.1); root.add(st) }
    const s = sign(['מטווח', 'כאן מותר לירות במטרות'], 9, 2.4, { bg: '#2b5d2b', size: 72 }); s.position.set(x, H + 3.5, z - 14); s.rotation.y = Math.PI; root.add(s);
    C.range = { x, z, r: 26 };
  }
  function airport(A, H) {
    const ang = Math.atan2(ctx.CITY.x - A.x, ctx.CITY.z - A.z) + Math.PI / 2; C.airAng = ang;
    const rw = new THREE.Mesh(new THREE.PlaneGeometry(46, 760).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: runwayTex(), roughness: .9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    rw.rotation.y = ang; rw.position.set(A.x, H + .06, A.z); rw.receiveShadow = true; root.add(rw); C.runway = { x: A.x, z: A.z, ang };
    const fwd = new THREE.Vector3(Math.sin(ang), 0, Math.cos(ang)), side = new THREE.Vector3(Math.cos(ang), 0, -Math.sin(ang)); C.airFwd = fwd; C.airSide = side;
    const toCity = Math.sign(side.x * (ctx.CITY.x - A.x) + side.z * (ctx.CITY.z - A.z)) || 1, T = { x: A.x + side.x * 95 * toCity, z: A.z + side.z * 95 * toCity };
    const term = new THREE.Mesh(boxUV(36, 16, 150), FM.glass); term.position.set(T.x, H + 8.3, T.z); term.rotation.y = ang; term.castShadow = term.receiveShadow = true; root.add(term); C.solid.push(term);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(46, 1.2, 160), mat(0xe8e8ea, { metalness: .3, roughness: .4 })); roof.position.set(T.x, H + 16.8, T.z); roof.rotation.y = ang; root.add(roof);
    const s = sign(['נמל התעופה בן גוריון', 'Ben Gurion Airport · נתב״ג'], 30, 4.5, { bg: '#0d2b5c', size: 64 }); const face = ang + (toCity > 0 ? Math.PI / 2 : -Math.PI / 2); s.position.set(T.x + side.x * 18.3 * toCity, H + 12, T.z + side.z * 18.3 * toCity); s.rotation.y = face; root.add(s);
    C.colliders.push({ cx: T.x, cz: T.z, hw: 18, hd: 75, ang, top: H + 17 });
    // דלפק ביקורת דרכונים ושער עלייה, בצד הפונה לעיר
    const out = (d, along) => ({ x: T.x + side.x * d * toCity + fwd.x * along, z: T.z + side.z * d * toCity + fwd.z * along });
    const P1 = out(30, -25), P2 = out(-40, 30);
    const desk = new THREE.Mesh(new THREE.BoxGeometry(5, 1.2, 1.4), mat(0x2a3d66)); desk.position.set(P1.x, H + .9, P1.z); desk.rotation.y = ang + Math.PI / 2; root.add(desk); C.solid.push(desk);
    const ds = sign(['ביקורת דרכונים', 'Passport Control'], 5.5, 1.6, { bg: '#0d2b5c', size: 70 }); ds.position.set(P1.x, H + 3.6, P1.z); ds.rotation.y = face; root.add(ds);
    C.triggers.push({ id: 'passport', x: P1.x + side.x * 2 * toCity, z: P1.z + side.z * 2 * toCity, r: 4, label: 'ביקורת דרכונים' });
    // מטוס חונה ליד השער
    const pl = airplane(); pl.position.set(P2.x - side.x * 14 * toCity, H + .3, P2.z - side.z * 14 * toCity); pl.rotation.y = ang; root.add(pl); C.plane = pl; C.planeHome = pl.position.clone(); C.planeRot = ang;
    const gs = sign(['שער עלייה B4', 'Gate B4'], 5, 1.5, { bg: '#ffd23f', fg: '#14163a', size: 70 }); gs.position.set(P2.x, H + 3.4, P2.z); gs.rotation.y = face; root.add(gs);
    const gate = new THREE.Mesh(new THREE.BoxGeometry(2, 1.1, 1), mat(0x444a55)); gate.position.set(P2.x, H + .85, P2.z); root.add(gate);
    C.triggers.push({ id: 'gate', x: P2.x, z: P2.z, r: 4, label: 'שער עלייה למטוס' });
    C.airportSpawn = out(36, -25);
  }
  C.update = (dt, t) => {
    const P = ctx.P; if (Math.hypot(P.x - ctx.CITY.x, P.z - ctx.CITY.z) < 1400) { C.crowd.update(dt, P.x, P.z); C.traffic.update(dt, C.panicT > 0) }
    if (C.panicT > 0) C.panicT -= dt;
    if (C.flag) { const p = C.flag.geometry.attributes.position, a = C.flag0; for (let i = 0; i < p.count; i++) { const x = a[i * 3]; p.setZ(i, Math.sin(x * 1.3 - t * 4) * .25 * ((x + 2.2) / 4.4)) } p.needsUpdate = true }
    const night = ctx.night(); ctx.cityMats.forEach(m => m.emissiveIntensity = night * 1.6); if (C.doorMat) C.doorMat.emissiveIntensity = night * .5;
  };
  C.build = build; build();
  return C;
}

function flagTex() { const c = document.createElement('canvas'); c.width = 440; c.height = 320; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 440, 320); x.fillStyle = '#0038b8'; x.fillRect(0, 30, 440, 50); x.fillRect(0, 240, 440, 50);
  x.strokeStyle = '#0038b8'; x.lineWidth = 12; const tri = r => { x.beginPath(); for (let k = 0; k < 3; k++) { const a = r + k * Math.PI * 2 / 3; x[k ? 'lineTo' : 'moveTo'](220 + Math.sin(a) * 62, 160 - Math.cos(a) * 62) } x.closePath(); x.stroke() }; tri(0); tri(Math.PI);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t }
function targetTex() { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); for (let r = 6; r > 0; r--) { x.fillStyle = r % 2 ? '#fff' : '#c0392b'; x.beginPath(); x.arc(64, 64, r * 10.6, 0, Math.PI * 2); x.fill() } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t }
function runwayTex() { const c = document.createElement('canvas'); c.width = 128; c.height = 2048; const x = c.getContext('2d'); x.fillStyle = '#2f3134'; x.fillRect(0, 0, 128, 2048); for (let i = 0; i < 9000; i++) { x.fillStyle = `rgba(255,255,255,${Math.random() * .06})`; x.fillRect(Math.random() * 128, Math.random() * 2048, 1.5, 1.5) }
  x.fillStyle = '#eee'; for (let v = 120; v < 1928; v += 80) x.fillRect(62, v, 4, 40); x.fillRect(6, 0, 4, 2048); x.fillRect(118, 0, 4, 2048); for (let k = 0; k < 8; k++) { x.fillRect(16 + k * 12.5, 20, 7, 80); x.fillRect(16 + k * 12.5, 1948, 7, 80) }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t }
export function airplane() {
  const g = new THREE.Group(), white = mat(0xf4f6fa, { roughness: .35, metalness: .3 }), blue = mat(0x1f4fbf, { roughness: .4 }), glass = mat(0x1a2433, { roughness: .1, metalness: .6 });
  const fus = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 34, 18).rotateX(Math.PI / 2), white); fus.position.y = 4; g.add(fus);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(2, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2), white); nose.position.set(0, 4, 17); g.add(nose);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(2, 7, 18).rotateX(-Math.PI / 2), white); tail.position.set(0, 4.3, -20.4); g.add(tail);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(36, .5, 6), white); wing.position.set(0, 3.2, 1); g.add(wing);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(.4, 8, 5), blue); fin.position.set(0, 9, -20); fin.rotation.x = -.35; g.add(fin);
  const stab = new THREE.Mesh(new THREE.BoxGeometry(13, .35, 3.2), white); stab.position.set(0, 4.8, -21); g.add(stab);
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(2.02, 2.02, 30, 18, 1, true, Math.PI * .35, Math.PI * .3).rotateX(Math.PI / 2), blue); stripe.position.set(0, 4, 0); g.add(stripe);
  [-8, 8].forEach(x => { const e = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1, 4.5, 14).rotateX(Math.PI / 2), mat(0xcfd4db, { metalness: .6, roughness: .3 })); e.position.set(x, 2.1, 3.5); g.add(e) });
  const cock = new THREE.Mesh(new THREE.BoxGeometry(2.6, .7, 1.2), glass); cock.position.set(0, 5.1, 16.6); g.add(cock);
  [[0, 1.2, 14], [-3, 1.2, 0], [3, 1.2, 0]].forEach(([x, y, z]) => { const w = new THREE.Mesh(new THREE.CylinderGeometry(.6, .6, .5, 12).rotateZ(Math.PI / 2), mat(0x111111)); w.position.set(x, y - .6, z); g.add(w); const s = new THREE.Mesh(new THREE.BoxGeometry(.2, 2, .2), mat(0x888888)); s.position.set(x, y + .4, z); g.add(s) });
  g.traverse(o => { if (o.isMesh) o.castShadow = true }); return g;
}
export function mulberry(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
