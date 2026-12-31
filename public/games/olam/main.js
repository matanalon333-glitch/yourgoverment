import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { initCity } from './city.js';
import { initCombat } from './combat.js';
import { initFlight } from './flight.js';
import { initAbroad } from './abroad.js';
import { initHero } from './hero.js';
import { initMissions } from './missions.js';
import { initInteriors } from './interior.js';
import { tryGLB } from './skin.js';
import { initWorldState } from './worldstate.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { CITIES } from './flight.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
const $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const TOUCH = matchMedia('(pointer:coarse)').matches;
if (TOUCH) { document.body.classList.add('touch'); $('#tinfo').hidden = false }
const ls = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v) } catch (e) { return d } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch (e) { } } };
const prog = p => { $('#prog i').style.width = (p * 100).toFixed(0) + '%' };
const tick = () => new Promise(r => requestAnimationFrame(() => r()));

/* ======================= שער כניסה: רק חברי כנסת בממשלה, בתור הדמות מהמשחק הראשי ======================= */
function gate() {
  const G = ls.get('kn-game', null); if (!G) return { ok: false, why: 'עוד לא התחלתם קריירה במשחק הראשי. בחרו מפלגה, היבחרו לכנסת והצטרפו לממשלה, ואז העולם הפתוח ייפתח.' };
  const key = G.mode === 'own' ? (G.own && G.own.n) : G.pid, seats = (G.result || {})[key] || 0, mk = G.mode === 'own' ? seats > 0 : !!(G.car && G.car.mk);
  const party = G.mode === 'own' ? G.own : (G.parties || []).find(p => p.n === G.pid);
  // העולם פתוח מתחילת הקריירה; המעמד בעולם (ח״כ, קואליציה, חסינות) נקבע לפי המצב במשחק הראשי
  const role = G.roleName || (mk ? (G.inGov ? 'חבר/ת כנסת בקואליציה' : 'חבר/ת כנסת באופוזיציה') : 'מועמד/ת לכנסת');
  return { ok: true, name: (G.real && G.real.name) || G.name || (party && party.l) || 'אזרח/ית', party: key || '', color: party && party.c, role, real: !!G.real, k: G.n, y: G.y, mk, inGov: !!G.inGov, roleId: G.role || '', st: G.st || null, cred: typeof G.cred === 'number' ? G.cred : .5, stab: G.stab, laws: (G.laws || []).filter(l => l && l.k === G.n).slice(-6).map(l => ({ t: String(l.t || ''), o: String(l.o || '') })) };
}
const WHO = gate();
if (!WHO.ok) { $('#start').hidden = true; $('#locked').hidden = false; $('#lockwhy').textContent = WHO.why; await new Promise(() => { }) }

/* ======================= רעש פרוצדורלי ======================= */
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
const GX = new Float32Array([1, -1, 1, -1, 1, -1, 0, 0]), GY = new Float32Array([1, 1, -1, -1, 0, 0, 1, -1]);
function makeSimplex(seed) {
  const r = rng(seed), perm = new Uint8Array(512), p = new Uint8Array(256); for (let i = 0; i < 256; i++)p[i] = i;
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = p[i]; p[i] = p[j]; p[j] = t } for (let i = 0; i < 512; i++)perm[i] = p[i & 255];
  const F2 = .5 * (Math.sqrt(3) - 1), G2 = (3 - Math.sqrt(3)) / 6;
  const fn = (x, y) => {
    const s = (x + y) * F2, i = Math.floor(x + s), j = Math.floor(y + s), t = (i + j) * G2, x0 = x - (i - t), y0 = y - (j - t);
    const i1 = x0 > y0 ? 1 : 0, j1 = 1 - i1, x1 = x0 - i1 + G2, y1 = y0 - j1 + G2, x2 = x0 - 1 + 2 * G2, y2 = y0 - 1 + 2 * G2, ii = i & 255, jj = j & 255;
    let n = 0, t0 = .5 - x0 * x0 - y0 * y0; if (t0 > 0) { const g = perm[ii + perm[jj]] & 7; t0 *= t0; n += t0 * t0 * (GX[g] * x0 + GY[g] * y0) }
    let t1 = .5 - x1 * x1 - y1 * y1; if (t1 > 0) { const g = perm[ii + i1 + perm[jj + j1]] & 7; t1 *= t1; n += t1 * t1 * (GX[g] * x1 + GY[g] * y1) }
    let t2 = .5 - x2 * x2 - y2 * y2; if (t2 > 0) { const g = perm[ii + 1 + perm[jj + 1]] & 7; t2 *= t2; n += t2 * t2 * (GX[g] * x2 + GY[g] * y2) }
    return 70 * n;
  }; fn.perm = perm; return fn;
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) };
const hash2 = (x, z, s) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(s | 0, 2246822519); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 };

/* ======================= הנוף: פונקציית גובה ======================= */
let SEED = ls.get('olam-seed', 20261231), N1, N2, N3, ZONES = [], CITY = null, AIR = null;
function setSeed(s) { SEED = s; N1 = makeSimplex(s); N2 = makeSimplex(s * 7 + 3); N3 = makeSimplex(s * 13 + 11); placeZones() }
function fbm(n, x, z, o) { let a = 1, f = 1, s = 0, w = 0; for (let i = 0; i < o; i++) { s += a * n(x * f, z * f); w += a; a *= .5; f *= 2.03 } return s / w }
function ridged(x, z, o) { let a = 1, f = 1, s = 0, w = 0, prev = 1; for (let i = 0; i < o; i++) { let v = 1 - Math.abs(N2(x * f, z * f)); v *= v; s += v * a * prev; prev = Math.min(1, v * 1.4); w += a; a *= .5; f *= 2.1 } return s / w }
function rawH(x, z) {
  const wx = x + 160 * N3(x * .0005, z * .0005), wz = z + 160 * N3(x * .0005 + 41.3, z * .0005 - 17.9);
  const cont = fbm(N1, wx * .00028, wz * .00028, 4);          // יבשות וים
  let h = cont * 120 + 22;
  const mm = smooth(-.05, .45, cont);                           // איפה יש הרים
  h += Math.pow(ridged(wx * .0012, wz * .0012, 5), 1.7) * mm * 380;
  h += fbm(N1, x * .0045 + 9, z * .0045 - 3, 4) * 16 * (.35 + mm);
  h += N2(x * .03, z * .03) * 1.1;
  if (h > -6 && h < 7) h = h < 0 ? h * .55 : h * h / 7 * .7 + h * .3;  // חופים שטוחים
  return h;
}
/* העיר ונמל התעופה: אזורים שטוחים שנחתכים בנוף, עם מעבר רך */
function placeZones() {
  ZONES = []; const r = rng(SEED + 99);
  let best = null; for (let k = 0; k < 600 && !best; k++) { const a = r() * 6.283, d = 200 + k * 9, x = Math.cos(a) * d, z = Math.sin(a) * d, h = rawH(x, z); if (h < 12 || h > 55) continue;
    let ok = 0; for (let q = 0; q < 12; q++) { const b = q / 12 * 6.283, hh = rawH(x + Math.cos(b) * 280, z + Math.sin(b) * 280); if (hh > 3 && hh < 120) ok++ } if (ok >= 10) best = { x, z, h } }
  if (!best) best = { x: 0, z: 0, h: Math.max(14, rawH(0, 0)) };
  CITY = { x: best.x, z: best.z, h: Math.round(Math.min(55, Math.max(12, best.h))) + .0 };
  let ba = 0, bs = -1e9; for (let q = 0; q < 16; q++) { const b = q / 16 * 6.283; let sc = 0; for (let d = 500; d <= 1100; d += 120) { const hh = rawH(CITY.x + Math.cos(b) * d, CITY.z + Math.sin(b) * d); sc -= Math.abs(hh - CITY.h) } if (sc > bs) { bs = sc; ba = b } }
  AIR = { x: CITY.x + Math.cos(ba) * 760, z: CITY.z + Math.sin(ba) * 760 };
  ZONES.push({ x: CITY.x, z: CITY.z, r1: 360, r2: 560, h: CITY.h }, { x: AIR.x, z: AIR.z, r1: 430, r2: 640, h: CITY.h });
  if (window.__ctx) { window.__ctx.CITY = CITY; window.__ctx.AIR = AIR; window.__ctx.SEED = SEED }
}
function height(x, z) { let h = rawH(x, z); for (const Z of ZONES) { const d = Math.hypot(x - Z.x, z - Z.z); if (d < Z.r2) { const w = 1 - smooth(Z.r1, Z.r2, d); h += (Z.h - h) * w } } return h }
const inZone = (x, z, pad = 0) => ZONES.some(Z => Math.hypot(x - Z.x, z - Z.z) < Z.r2 + pad);
setSeed(SEED);
const forest = (x, z) => smooth(-.05, .3, fbm(N3, x * .0028 + 5, z * .0028 - 8, 3));

/* ======================= מרקמים PBR פרוצדורליים (ניתנים לריצוף) ======================= */
// שכבה 0 עשב, 1 סלע, 2 חול, 3 שלג. מערך אחד: צבע + חספוס בערוץ האלפא. מערך שני: נורמלים + חסימת אור.
function texArrays(S) {
  const L = 4, alb = new Uint8Array(S * S * 4 * L), nrm = new Uint8Array(S * S * 4 * L), H = new Float32Array(S * S);
  const pm = makeSimplex(99).perm;
  const pn = (x, y, P) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * xf * (xf * (xf * 6 - 15) + 10), v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
    const g = (ix, iy, dx, dy) => { ix = ((ix % P) + P) % P; iy = ((iy % P) + P) % P; const h = pm[(pm[ix & 255] + iy) & 255] & 7; return GX[h] * dx + GY[h] * dy };
    const a = g(xi, yi, xf, yf), b = g(xi + 1, yi, xf - 1, yf), c = g(xi, yi + 1, xf, yf - 1), d = g(xi + 1, yi + 1, xf - 1, yf - 1); return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 1.4 };
  const tf = (u, v, f0, o, sh = 0) => { let s = 0, a = 1, w = 0, f = f0; for (let i = 0; i < o; i++) { s += a * pn(u * f + sh, v * f - sh, f); w += a; a *= .5; f *= 2 } return s / w };
  const worley = (u, v, N, sd) => { const x = u * N, y = v * N, xi = Math.floor(x), yi = Math.floor(y); let d1 = 9, d2 = 9;
    for (let j = -1; j <= 1; j++)for (let i = -1; i <= 1; i++) { const cx = ((xi + i) % N + N) % N, cy = ((yi + j) % N + N) % N, px = xi + i + hash2(cx, cy, sd), py = yi + j + hash2(cx, cy, sd + 7), d = Math.hypot(px - x, py - y); if (d < d1) { d2 = d1; d1 = d } else if (d < d2) d2 = d }
    return [d1, d2] };
  const put = (L0, i, r, g, b, ro) => { const o = (L0 * S * S + i) * 4; alb[o] = r; alb[o + 1] = g; alb[o + 2] = b; alb[o + 3] = ro };
  const cl = x => x < 0 ? 0 : x > 255 ? 255 : x;
  for (let L0 = 0; L0 < L; L0++) {
    for (let y = 0; y < S; y++)for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S, i = y * S + x; let h, r, g, b, ro;
      if (L0 === 0) { // עשב
        const big = tf(u, v, 4, 3, 1.3), det = tf(u, v, 32, 3), bl = pn(u * 128, v * 16, 128) * .5 + pn(u * 96, v * 24 + .5, 96) * .5;
        h = det * .5 + bl * .5; const dry = Math.max(0, big * 1.4 - .15);
        r = 52 + det * 18 + dry * 70 + bl * 8; g = 84 + det * 22 + dry * 40 + bl * 12; b = 28 + det * 8 + dry * 18; ro = 225 - det * 20;
      } else if (L0 === 1) { // סלע
        const [d1, d2] = worley(u, v, 8, 3), crack = smooth(0, .09, d2 - d1), lay = tf(u, v, 8, 5), str = Math.sin((v + lay * .08) * Math.PI * 2 * 12) * .5 + .5;
        h = lay * .7 + crack * .55 + str * .12 - .3; const t = lay * .5 + .5;
        r = (88 + t * 60 + str * 10) * (.55 + crack * .45); g = (82 + t * 55 + str * 8) * (.55 + crack * .45); b = (74 + t * 48 + str * 5) * (.55 + crack * .45); ro = 170 + crack * 40 - lay * 25;
      } else if (L0 === 2) { // חול
        const w = tf(u, v, 4, 3, 2.1), rip = Math.sin((v * 22 + w * 2.2) * Math.PI * 2) * .5 + .5, gr = tf(u, v, 64, 2);
        h = rip * .45 + gr * .4; r = 196 + gr * 18 + rip * 10 + w * 12; g = 172 + gr * 16 + rip * 8 + w * 8; b = 126 + gr * 12 + rip * 4; ro = 232 - rip * 15;
      } else { // שלג
        const s1 = tf(u, v, 4, 4, 3.3), s2 = tf(u, v, 32, 2);
        h = s1 * .7 + s2 * .2; r = 232 + s1 * 12; g = 238 + s1 * 10; b = 248 + s1 * 6; ro = 120 + s2 * 40 + s1 * 20;
      }
      H[i] = h; put(L0, i, cl(r), cl(g), cl(b), cl(ro));
    }
    const k = [5, 7, 3.5, 2.5][L0];
    for (let y = 0; y < S; y++)for (let x = 0; x < S; x++) {
      const at = (xx, yy) => H[((yy + S) % S) * S + ((xx + S) % S)];
      const dx = (at(x + 1, y) - at(x - 1, y)) * k, dy = (at(x, y + 1) - at(x, y - 1)) * k, l = Math.hypot(dx, dy, 1), o = (L0 * S * S + y * S + x) * 4;
      const ao = Math.min(1, .75 + (at(x, y) - (at(x + 2, y) + at(x - 2, y) + at(x, y + 2) + at(x, y - 2)) / 4) * 2.2);
      nrm[o] = (-dx / l * .5 + .5) * 255; nrm[o + 1] = (-dy / l * .5 + .5) * 255; nrm[o + 2] = (1 / l * .5 + .5) * 255; nrm[o + 3] = Math.max(0, ao) * 255;
    }
  }
  const mk = (data, srgb) => { const t = new THREE.DataArrayTexture(data, S, S, L); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t };
  return { alb: mk(alb, true), nrm: mk(nrm, false) };
}
function waterNormal(S) { const d = new Uint8Array(S * S * 4), pm = makeSimplex(5); const H = new Float32Array(S * S);
  for (let y = 0; y < S; y++)for (let x = 0; x < S; x++) { const a = x / S * Math.PI * 2, b = y / S * Math.PI * 2; H[y * S + x] = Math.sin(a * 3 + Math.sin(b * 2) * 1.5) * .5 + Math.sin(b * 5 + Math.sin(a * 3) * 2) * .35 + Math.sin((a + b) * 7) * .15 }
  for (let y = 0; y < S; y++)for (let x = 0; x < S; x++) { const at = (xx, yy) => H[((yy + S) % S) * S + ((xx + S) % S)]; const dx = (at(x + 1, y) - at(x - 1, y)) * 3, dy = (at(x, y + 1) - at(x, y - 1)) * 3, l = Math.hypot(dx, dy, 1), o = (y * S + x) * 4; d[o] = (-dx / l * .5 + .5) * 255; d[o + 1] = (-dy / l * .5 + .5) * 255; d[o + 2] = (1 / l * .5 + .5) * 255; d[o + 3] = 255 }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; return t }

/* ======================= רינדור, שמיים ופיזור אור באטמוספרה ======================= */
const canvas = $('#c');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: !TOUCH, powerPreference: 'high-performance' }); if (!renderer.capabilities.isWebGL2) throw 0 } catch (e) { $('#start').hidden = true; $('#nogl').hidden = false; throw e }
let HIGH = ls.get('olam-q', !TOUCH);
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), terrainRoot = new THREE.Group(); scene.add(terrainRoot);
const camera = new THREE.PerspectiveCamera(65, 1, .3, 9000);
const sky = new Sky(); sky.scale.setScalar(45000); scene.add(sky);
const U = sky.material.uniforms; U.turbidity.value = 5.5; U.rayleigh.value = 1.6; U.mieCoefficient.value = .004; U.mieDirectionalG.value = .82;
const skyScene = new THREE.Scene(), sky2 = new Sky(); sky2.scale.setScalar(45000); skyScene.add(sky2);
sky2.material.uniforms = U;   // אותם ערכים לשמיים ולמפת הסביבה
const pmrem = new THREE.PMREMGenerator(renderer); let envRT = null, envElev = 999;
/* HDRI (Poly Haven, CC0): תאורת סביבה לפי שעת היום, ובמצב "שמיים: HDRI" גם רקע */
const HDR = { day: 'quarry_01_1k.hdr', gold: 'venice_sunset_1k.hdr', night: 'moonless_golf_1k.hdr', city: 'royal_esplanade_1k.hdr' }, hdrCache = {}; let hdrBand = null, hdrBg = ls.get('olam-hdrbg', false);
function loadHDR(band) { if (!hdrCache[band]) hdrCache[band] = new Promise(res => new RGBELoader().load('olam/hdri/' + HDR[band], t => { t.mapping = THREE.EquirectangularReflectionMapping; res({ tex: t, env: pmrem.fromEquirectangular(t).texture }) }, undefined, () => res(null))); return hdrCache[band] }
async function hdrFor(e) { const band = e > 14 ? 'day' : e > -4 ? 'gold' : 'night'; if (band === hdrBand) return; hdrBand = band; const h = await loadHDR(band); if (!h || hdrBand !== band) return; scene.environment = h.env; if (hdrBg) { scene.background = h.tex; scene.backgroundIntensity = band === 'night' ? .6 : 1 } }
let composer = null, bloom = null, gtao = null, bokeh = null;
function setupPost() {
  composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, camera));
  if (HIGH) { gtao = new GTAOPass(scene, camera, innerWidth, innerHeight); gtao.blendIntensity = .85; gtao.updateGtaoMaterial({ radius: .6, distanceExponent: 1.2, thickness: 1.5, scale: 1, samples: 12 }); composer.addPass(gtao) } else gtao = null;
  bokeh = new BokehPass(scene, camera, { focus: 40, aperture: .0007, maxblur: .007 }); bokeh.enabled = false; composer.addPass(bokeh);
  bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), .32, .45, .9); composer.addPass(bloom); composer.addPass(new OutputPass());
  composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight);
}
const sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true; scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0xbcd4ff, 0x4a3f2c, .35); scene.add(hemi);
scene.fog = new THREE.FogExp2(0xbfd2e8, .0009);
// כוכבים ללילה
const stars = (() => { const n = 1800, p = new Float32Array(n * 3), r = rng(7); for (let i = 0; i < n; i++) { const u = r() * 2 - 1, t = r() * Math.PI * 2, s = Math.sqrt(1 - u * u); p[i * 3] = s * Math.cos(t) * 3000; p[i * 3 + 1] = Math.abs(u) * 3000 - 200; p[i * 3 + 2] = s * Math.sin(t) * 3000 }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const m = new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }); const pts = new THREE.Points(g, m); pts.frustumCulled = false; return pts })();
scene.add(stars);

/* ======================= חומר הנוף: PBR עם ערבוב לפי גובה ושיפוע ======================= */
let TEX = null;
const terrainMat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
terrainMat.onBeforeCompile = sh => {
  sh.uniforms.tAlb = { value: TEX.alb }; sh.uniforms.tNrm = { value: TEX.nrm };
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos;varying vec3 vWNrm;')
    .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWPos=(modelMatrix*vec4(transformed,1.)).xyz;vWNrm=normalize(mat3(modelMatrix)*objectNormal);');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform highp sampler2DArray tAlb;uniform highp sampler2DArray tNrm;varying vec3 vWPos;varying vec3 vWNrm;
float hh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}
vec4 terrainW(){vec3 n=normalize(vWNrm);float slope=1.-n.y,h=vWPos.y;float j=vn(vWPos.xz*.04)*2.-1.,j2=vn(vWPos.xz*.006);
 float sand=1.-smoothstep(1.5,4.5,h+j*1.5);
 float snow=smoothstep(235.,285.,h+j*14.+j2*30.)*(1.-smoothstep(.42,.62,slope));
 float rock=smoothstep(.26,.42,slope+j*.05)*(1.-snow*.85);
 rock=max(rock,smoothstep(.55,.9,j2)*smoothstep(80.,180.,h)*.6);
 vec4 w=vec4((1.-rock)*(1.-sand)*(1.-snow),rock*(1.-sand*.6),sand,snow*(1.-sand));return w/max(1e-3,w.x+w.y+w.z+w.w);}
vec4 sA(vec2 uv,float l){return texture(tAlb,vec3(uv,l));}
vec4 sN(vec2 uv,float l){return texture(tNrm,vec3(uv,l));}`)
    .replace('#include <map_fragment>', `
 vec4 tw=terrainW();vec2 uA=vWPos.xz/5.5,uB=vWPos.xz/27.+.37;float dist=length(vWPos-cameraPosition);float far=smoothstep(60.,260.,dist);
 vec4 tA=vec4(0.);vec4 tN=vec4(0.);
 for(int k=0;k<4;k++){float wk=tw[k];if(wk<.01)continue;float l=float(k);
  vec4 a=mix(sA(uA,l),sA(uB,l),.35+far*.45);vec4 nn=mix(sN(uA,l),sN(uB,l),.35+far*.45);
  tA+=a*wk;tN+=nn*wk;}
 float macro=.82+.36*vn(vWPos.xz*.012);
 diffuseColor.rgb*=tA.rgb*macro;`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(roughness*tA.a,.04,1.);')
    .replace('#include <normal_fragment_maps>', `
 {vec3 nW=normalize(vWNrm);vec3 T=normalize(vec3(1.,0.,0.)-nW*nW.x);vec3 B=cross(T,nW);vec3 tn=tN.xyz*2.-1.;tn.xy*=mix(1.,.35,far);
  vec3 pW=normalize(T*tn.x+B*tn.y+nW*tn.z);normal=normalize((viewMatrix*vec4(pW,0.)).xyz);}`)
    .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n reflectedLight.indirectDiffuse*=mix(1.,tN.a,.8);');
};

/* ======================= גיאומטריה פרוצדורלית: עצים וסלעים ======================= */
function colorize(g, c) { const n = g.attributes.position.count, a = new Float32Array(n * 3), col = new THREE.Color(c); for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g }
function jitter(g, amt, seed) { const p = g.attributes.position, r = rng(seed); const m = new Map(); for (let i = 0; i < p.count; i++) { const k = p.getX(i).toFixed(3) + ',' + p.getY(i).toFixed(3) + ',' + p.getZ(i).toFixed(3); if (!m.has(k)) m.set(k, [(r() - .5) * amt, (r() - .5) * amt, (r() - .5) * amt]); const d = m.get(k); p.setXYZ(i, p.getX(i) + d[0], p.getY(i) + d[1], p.getZ(i) + d[2]) } g.computeVertexNormals(); return g }
function pine() { const parts = [colorize(new THREE.CylinderGeometry(.18, .3, 2.6, 6).translate(0, 1.3, 0), 0x5a3d24)];
  [[2.2, 2.6, 2.3], [1.75, 2.2, 3.6], [1.25, 1.9, 4.8], [.7, 1.5, 5.9]].forEach(([r, h, y], i) => parts.push(colorize(jitter(new THREE.ConeGeometry(r, h, 7, 1).toNonIndexed().translate(0, y, 0), .25, 10 + i), [0x23492a, 0x2a5530, 0x2f5c33, 0x356538][i])));
  return mergeGeometries(parts.map(g => g.index ? g.toNonIndexed() : g)) }
function broad() { const parts = [colorize(new THREE.CylinderGeometry(.22, .36, 3, 6).translate(0, 1.5, 0).toNonIndexed(), 0x634529)];
  [[0, 4.2, 0, 2.2], [.9, 3.7, .4, 1.5], [-.8, 3.8, -.5, 1.6], [.2, 5.1, -.3, 1.4]].forEach(([x, y, z, r], i) => parts.push(colorize(jitter(new THREE.IcosahedronGeometry(r, 1).translate(x, y, z), .35, 30 + i), [0x4c6b2a, 0x56762f, 0x45632a, 0x5d7e34][i])));
  return mergeGeometries(parts) }
function rockGeo() { const g = new THREE.IcosahedronGeometry(1, 2); const p = g.attributes.position, n3 = makeSimplex(77);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = 1 + n3(x * 1.3 + z * .7, y * 1.3) * .28 + n3(x * 3.1, z * 3.1 + y) * .1; p.setXYZ(i, x * d * 1.25, y * d * .7, z * d) }
  g.computeVertexNormals(); return colorize(g, 0x8a8278) }
const vegMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, metalness: 0, flatShading: true });
const rockMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78, metalness: 0, flatShading: true });
const GEO = { pine: pine(), broad: broad(), rock: rockGeo() };

/* ======================= חלוקה לאזורים (צ'אנקים) עם רמות פירוט ======================= */
const CS = 128, chunks = new Map(), queue = [];
const LOD = () => HIGH ? [64, 64, 32, 32, 16, 16, 16, 8] : [32, 32, 16, 16, 8, 8];
const RAD = () => HIGH ? 7 : 5;
function terrainGeo(cx, cz, res) {
  const n = res + 1, st = CS / res, ox = cx * CS, oz = cz * CS, E = n + 2;
  const Hb = new Float32Array(E * E);
  for (let j = 0; j < E; j++)for (let i = 0; i < E; i++)Hb[j * E + i] = height(ox + (i - 1) * st, oz + (j - 1) * st);
  const nv = n * n + 4 * res, pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), idx = [];
  for (let j = 0; j < n; j++)for (let i = 0; i < n; i++) { const v = j * n + i, h = Hb[(j + 1) * E + i + 1];
    pos[v * 3] = i * st; pos[v * 3 + 1] = h; pos[v * 3 + 2] = j * st;
    const dx = Hb[(j + 1) * E + i + 2] - Hb[(j + 1) * E + i], dz = Hb[(j + 2) * E + i + 1] - Hb[j * E + i + 1], l = Math.hypot(dx, 2 * st, dz);
    nor[v * 3] = -dx / l; nor[v * 3 + 1] = 2 * st / l; nor[v * 3 + 2] = -dz / l }
  for (let j = 0; j < res; j++)for (let i = 0; i < res; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; idx.push(a, c, b, b, c, d) }
  // "חצאית" סביב השוליים כדי להסתיר סדקים בין רמות פירוט שונות
  const edge = []; for (let i = 0; i < res; i++)edge.push(i); for (let j = 0; j < res; j++)edge.push(j * n + res); for (let i = res; i > 0; i--)edge.push(res * n + i); for (let j = res; j > 0; j--)edge.push(j * n);
  const drop = st * 2.5 + 3;
  edge.forEach((v, k) => { const s = n * n + k; pos[s * 3] = pos[v * 3]; pos[s * 3 + 1] = pos[v * 3 + 1] - drop; pos[s * 3 + 2] = pos[v * 3 + 2]; nor[s * 3] = nor[v * 3]; nor[s * 3 + 1] = nor[v * 3 + 1]; nor[s * 3 + 2] = nor[v * 3 + 2] });
  for (let k = 0; k < edge.length; k++) { const a = edge[k], b = edge[(k + 1) % edge.length], sa = n * n + k, sb = n * n + (k + 1) % edge.length; idx.push(a, b, sa, b, sb, sa) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(idx);
  g.computeBoundingSphere(); g.computeBoundingBox(); return g;
}
const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
function scatter(cx, cz, grp) {
  const ox = cx * CS, oz = cz * CS, step = HIGH ? 6.5 : 9, L = { pine: [], broad: [], rock: [] };
  for (let z = 0; z < CS; z += step)for (let x = 0; x < CS; x += step) {
    const wx = ox + x + hash2(cx * 97 + x, cz * 89 + z, SEED) * step, wz = oz + z + hash2(cx * 71 + x, cz * 53 + z, SEED + 1) * step, r = hash2(Math.floor(wx), Math.floor(wz), SEED + 2);
    if (inZone(wx, wz, 10)) continue;
    const h = height(wx, wz); if (h < 3.5) continue;
    const sl = Math.hypot(height(wx + 1.5, wz) - h, height(wx, wz + 1.5) - h) / 1.5;
    const fm = forest(wx, wz) * (1 - smooth(150, 240, h));
    if (sl < .55 && r < fm * .75) { const kind = h > 95 || N3(wx * .01, wz * .01) > .15 ? 'pine' : 'broad'; L[kind].push([wx - ox, h - .3, wz - oz, .75 + hash2(wx | 0, wz | 0, 5) * .8, r * 100]) }
    else if (r > .985 - (sl > .5 ? .04 : 0) - (h > 160 ? .02 : 0)) L.rock.push([wx - ox, h - .4, wz - oz, .6 + hash2(wx | 0, wz | 0, 9) * 2.6, r * 77]);
  }
  for (const k in L) { if (!L[k].length) continue; const m = new THREE.InstancedMesh(GEO[k], k === 'rock' ? rockMat : vegMat, L[k].length);
    L[k].forEach((t, i) => { tmpQ.setFromAxisAngle(UP, t[4]); const s = t[3]; tmpS.set(k === 'rock' ? s * (1 + (t[4] % 1) * .5) : s, s, s); tmpP.set(t[0], t[1], t[2]); tmpM.compose(tmpP, tmpQ, tmpS); m.setMatrixAt(i, tmpM) });
    m.castShadow = true; m.receiveShadow = k === 'rock'; m.computeBoundingSphere(); grp.add(m) }
}
function buildChunk(key, cx, cz, res, vegOn) {
  const old = chunks.get(key); const grp = new THREE.Group(); grp.position.set(cx * CS, 0, cz * CS);
  const mesh = new THREE.Mesh(terrainGeo(cx, cz, res), terrainMat); mesh.receiveShadow = true; mesh.castShadow = res >= 32; grp.add(mesh);
  if (vegOn) scatter(cx, cz, grp);
  terrainRoot.add(grp); if (old) dispose(old.grp); chunks.set(key, { grp, res, veg: vegOn, cx, cz });
}
function dispose(g) { terrainRoot.remove(g); g.traverse(o => { if (o.isMesh && o.geometry && !Object.values(GEO).includes(o.geometry)) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose() }) }
function wanted(px, pz) { const pcx = Math.floor(px / CS), pcz = Math.floor(pz / CS), R = RAD(), lod = LOD(), out = [];
  for (let dz = -R; dz <= R; dz++)for (let dx = -R; dx <= R; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dz)); if (Math.hypot(dx, dz) > R + .5) continue;
    out.push({ key: (pcx + dx) + ',' + (pcz + dz), cx: pcx + dx, cz: pcz + dz, res: lod[Math.min(d, lod.length - 1)], veg: d <= (HIGH ? 3 : 2), d }) }
  return out }
function updateChunks(px, pz, budgetMs) {
  const w = wanted(px, pz), keep = new Set(w.map(c => c.key));
  for (const [k, c] of chunks) if (!keep.has(k)) { dispose(c.grp); chunks.delete(k) }
  const todo = w.filter(c => { const e = chunks.get(c.key); return !e || e.res !== c.res || e.veg !== c.veg }).sort((a, b) => a.d - b.d);
  const t0 = performance.now(); for (const c of todo) { buildChunk(c.key, c.cx, c.cz, c.res, c.veg); if (performance.now() - t0 > budgetMs) break }
  return todo.length }

/* ======================= מים ======================= */
const wN = waterNormal(256); wN.repeat.set(160, 160);
const water = new THREE.Mesh(new THREE.PlaneGeometry(8000, 8000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x14435c, roughness: .06, metalness: 0, normalMap: wN, normalScale: new THREE.Vector2(.35, .35), transparent: true, opacity: .9 }));
water.receiveShadow = true; terrainRoot.add(water);

/* ======================= השעה ביום: שמש, צבעים, ערפל ======================= */
let hour = ls.get('olam-hour', 16.6), auto = true;
const sunDir = new THREE.Vector3(), cA = new THREE.Color(), cB = new THREE.Color(), fogDay = new THREE.Color(.62, .74, .88), fogGold = new THREE.Color(.92, .62, .42), fogNight = new THREE.Color(.025, .035, .07);
function applyTime(force) {
  const ang = (hour - 6) / 12 * Math.PI, el = Math.asin(Math.sin(ang) * Math.sin(THREE.MathUtils.degToRad(62))), az = Math.PI / 2 + (hour - 6) / 12 * Math.PI;
  sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
  U.sunPosition.value.copy(sunDir);
  const e = THREE.MathUtils.radToDeg(el), day = smooth(-4, 10, e), golden = 1 - smooth(2, 22, e), night = 1 - smooth(-10, -2, e);
  cA.setRGB(1, .52, .28); cB.setRGB(1, .96, .9); sun.color.copy(cA).lerp(cB, 1 - golden);
  const moon = night > .5;
  sun.intensity = moon ? .18 * night : 3.2 * day; if (moon) sun.color.setRGB(.6, .7, 1);
  hemi.intensity = .12 + .38 * day; hemi.color.setRGB(.55 + .2 * day, .65 + .15 * day, .9 + .05 * day).multiplyScalar(.4 + .6 * day); hemi.groundColor.setRGB(.3, .26, .18).multiplyScalar(.3 + .7 * day);
  // צבע הערפל = צבע האופק, כדי שהנוף הרחוק "יתמוסס" לתוך השמיים (perspective אווירית)
    scene.fog.color.copy(fogDay).lerp(fogGold, golden * day).lerp(fogNight, 1 - day);
  scene.fog.density = (HIGH ? .0015 : .0021) * (1 + golden * .35);
  stars.material.opacity = night;
  renderer.toneMappingExposure = .42 + .5 * (1 - day) + golden * .08;
  water.material.color.setRGB(.06, .2, .28).multiplyScalar(.25 + .75 * day);
  hdrFor(e); if (!hdrCache.day && (force || Math.abs(e - envElev) > 1.5)) { envElev = e; if (envRT) envRT.dispose(); envRT = pmrem.fromScene(skyScene, 0, .1, 50000); scene.environment = envRT.texture; scene.environmentIntensity = .25 + .75 * day }
  const hh = Math.floor(hour) % 24, mm = Math.floor((hour % 1) * 60); $('#todv').textContent = String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0'); $('#tod').value = hour;
}
if (!('environmentIntensity' in scene)) Object.defineProperty(scene, 'environmentIntensity', { set(v) { terrainMat.envMapIntensity = vegMat.envMapIntensity = rockMat.envMapIntensity = v; water.material.envMapIntensity = v * 1.4 }, get() { return 1 } });

/* ======================= השחקן: הליכה וטיסה ======================= */
const P = { x: 0, y: 50, z: 0, yaw: 0, pitch: -.05, vy: 0, fly: false, ground: false };
function spawn() { if (CITY) { P.x = CITY.x + 6; P.z = CITY.z + 6; P.y = CITY.h + 2; P.yaw = Math.PI * .75; P.pitch = -.05; return } const r = rng(SEED); for (let t = 0; t < 400; t++) { const x = (r() - .5) * 6000, z = (r() - .5) * 6000, h = height(x, z); if (h > 8 && h < 70 && forest(x, z) < .6) { P.x = x; P.z = z; P.y = h + 1.7; P.yaw = r() * 6.28; return } } P.x = P.z = 0; P.y = Math.max(height(0, 0), 0) + 30 }
const keys = {}; let look = { dx: 0, dy: 0 }, joy = { x: 0, y: 0 }, tUp = false, tDn = false; const INPUT = { joy, up: false, down: false, orbit: 0 };
addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' && e.code !== 'Escape') return; keys[e.code] = true; if (e.code === 'KeyG' && started && !ctx.paused && !ctx.hero?.car) toggleFly(); if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && started) e.preventDefault() });
addEventListener('keyup', e => keys[e.code] = false);
addEventListener('blur', () => { for (const k in keys) keys[k] = false });
/* בלי סיבוב עכבר ובלי נעילת סמן: הסמן חופשי תמיד לממשק, והמצלמה מסתובבת בחיצים */
if (document.pointerLockElement) document.exitPointerLock?.();
function arrowLook(dt) { const yaw = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0), pit = (keys.ArrowDown ? 1 : 0) - (keys.ArrowUp ? 1 : 0); look.ax = (look.ax || 0) + (yaw - (look.ax || 0)) * Math.min(1, dt * 9); look.ay = (look.ay || 0) + (pit - (look.ay || 0)) * Math.min(1, dt * 9); look.dx += look.ax * 1050 * dt; look.dy += look.ay * 560 * dt }
function toggleFly() { P.fly = !P.fly; P.vy = 0; $('#mode').textContent = P.fly ? '✈️ טיסה' : '🚶 הליכה'; $('#fly').setAttribute('aria-pressed', P.fly); $('#fly').textContent = P.fly ? '🚶 הליכה' : '✈️ טיסה'; $('#tfly').textContent = P.fly ? '🚶' : '✈️'; say(P.fly ? 'מצב טיסה' : 'מצב הליכה') }
$('#fly').onclick = () => { if (!ctx.hero?.car) toggleFly() }; $('#tfly').onclick = () => { if (!ctx.hero?.car) toggleFly() };
// מגע: ג'ויסטיק משמאל, מבט בגרירה מימין
const touches = new Map();
canvas.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') return; const left = e.clientX < innerWidth * .45; touches.set(e.pointerId, { left, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY }); canvas.setPointerCapture(e.pointerId) });
canvas.addEventListener('pointermove', e => { const t = touches.get(e.pointerId); if (!t) return;
  if (t.left) { const dx = e.clientX - t.sx, dy = e.clientY - t.sy, l = Math.min(1, Math.hypot(dx, dy) / 56), a = Math.atan2(dy, dx); joy.x = Math.cos(a) * l; joy.y = Math.sin(a) * l; $('#joy i').style.transform = `translate(${joy.x * 38}px,${joy.y * 38}px)` }
  else { look.dx += (e.clientX - t.x) * 2.2; look.dy += (e.clientY - t.y) * 2.2 } t.x = e.clientX; t.y = e.clientY });
const tEnd = e => { const t = touches.get(e.pointerId); if (t && t.left) { joy.x = joy.y = 0; $('#joy i').style.transform = '' } touches.delete(e.pointerId) };
canvas.addEventListener('pointerup', tEnd); canvas.addEventListener('pointercancel', tEnd);
const hold = (el, f) => { el.addEventListener('pointerdown', e => { e.preventDefault(); f(true) }); ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => el.addEventListener(t, () => f(false))) };
hold($('#tup'), v => { tUp = v; INPUT.up = v }); hold($('#tdn'), v => { tDn = v; INPUT.down = v });
function move(dt) {
  P.yaw -= look.dx * .0022; P.pitch = Math.max(-1.45, Math.min(1.45, P.pitch - look.dy * .0022)); look.dx = look.dy = 0;
  let f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - joy.y, s = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + joy.x;
  const run = keys.ShiftLeft || keys.ShiftRight, l = Math.hypot(f, s); if (l > 1) { f /= l; s /= l }
  const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw);
  const g = ground(P.x, P.z), floor = Math.max(g, -1.1) + 1.7;
  if (P.fly) { const sp = run ? 160 : 45, cp = Math.cos(P.pitch), sp2 = Math.sin(P.pitch);
    P.x += (fx * cp * f + rx * s) * sp * dt; P.z += (fz * cp * f + rz * s) * sp * dt; P.y += (sp2 * f + ((keys.Space || tUp) ? 1 : 0) - ((keys.KeyC || keys.ControlLeft || tDn) ? 1 : 0)) * sp * dt;
    P.y = Math.max(P.y, floor + .5); P.y = Math.min(P.y, 2500); const c = collide(P.x, P.z, P.y); if (c) { P.x = c[0]; P.z = c[1] } }
  else { const sp = (run ? 13 : 5.5) * (g < -.3 ? .45 : 1), nx = P.x + (fx * f + rx * s) * sp * dt, nz = P.z + (fz * f + rz * s) * sp * dt, ng = ground(nx, nz);
    if (ng - g < 1.2 * sp * dt + .05 || ng < g) { P.x = nx; P.z = nz }  // קירות תלולים מדי עוצרים את ההליכה
    const c = collide(P.x, P.z, P.y); if (c) { P.x = c[0]; P.z = c[1] }
    const fl = Math.max(ground(P.x, P.z) + surf(P.x, P.z), -1.1) + 1.7; P.vy -= 22 * dt; P.y += P.vy * dt; if (P.y <= fl) { P.y = fl; P.vy = 0; P.ground = true } }
}

/* ===== הקרקע הפעילה, התנגשויות בבניינים ===== */
function ground(x, z) { return ctx.mode === 'abroad' ? 0 : height(x, z) }
function surf(x, z) { if (ctx.mode === 'abroad') return .25; return CITY && Math.hypot(x - CITY.x, z - CITY.z) < 330 ? .3 : 0 }
function colliders() { return ctx.mode === 'abroad' ? ctx.abroad.colliders : ctx.city ? ctx.city.colliders : [] }
function collide(x, z, y) { const pad = .45; let hit = null;
  for (const b of colliders()) { if (y - 1.6 > b.top) continue;
    if (b.ang != null) { // קופסה מסובבת (למשל הטרמינל)
      const c = Math.cos(b.ang), s = Math.sin(b.ang), dx = x - b.cx, dz = z - b.cz; let lx = dx * c - dz * s, lz = dx * s + dz * c; const hw = b.hw + pad, hd = b.hd + pad;
      if (Math.abs(lx) < hw && Math.abs(lz) < hd) { if (hw - Math.abs(lx) < hd - Math.abs(lz)) lx = Math.sign(lx) * hw; else lz = Math.sign(lz) * hd; x = b.cx + lx * c + lz * s; z = b.cz - lx * s + lz * c; hit = [x, z] } continue }
    if (x > b.minX - pad && x < b.maxX + pad && z > b.minZ - pad && z < b.maxZ + pad) { const dl = x - (b.minX - pad), dr = b.maxX + pad - x, dn = z - (b.minZ - pad), dfar = b.maxZ + pad - z, m = Math.min(dl, dr, dn, dfar);
      if (m === dl) x = b.minX - pad; else if (m === dr) x = b.maxX + pad; else if (m === dn) z = b.minZ - pad; else z = b.maxZ + pad; hit = [x, z] } } return hit }
function blocked(x, z) { for (const b of colliders()) { if (b.ang != null) { const c = Math.cos(b.ang), s = Math.sin(b.ang), dx = x - b.cx, dz = z - b.cz; if (Math.abs(dx * c - dz * s) < b.hw && Math.abs(dx * s + dz * c) < b.hd) return true; continue } if (x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ) return true } return false }

/* ======================= מצפן ו-HUD ======================= */
const DIRS = ['צ', 'צ־מז', 'מז', 'ד־מז', 'ד', 'ד־מע', 'מע', 'צ־מע'];
// 24 תוויות × 45px = 1080px לסיבוב שלם (כל 15° תווית)
$('#cs').innerHTML = Array.from({ length: 72 }, (_, i) => { const k = i % 24; return `<span class="${k % 3 === 0 ? 'c' : ''} ${k === 0 ? 'n' : ''}">${k % 3 === 0 ? DIRS[k / 3] : '·'}</span>` }).join('');
function hud() { let hd = ((-P.yaw * 180 / Math.PI) % 360 + 360) % 360; const px = hd / 15 * 45 + 1080; $('#cs').style.transform = `translateX(${-px - 22.5 + $('#comp').clientWidth / 2}px)`;
  const a = Math.round(P.y - 1.7), w = ground(P.x, P.z) < -.3 && !P.fly; $('#alt').textContent = ctx.mode === 'abroad' ? '🌍 ' + (CITIES[ctx.PS.location]?.he || 'חו״ל') : w ? '🌊 במים' : `גובה ${a} מ׳` }
let msgT; function say(t) { const m = $('#msg'); m.textContent = t; m.classList.add('on'); clearTimeout(msgT); msgT = setTimeout(() => m.classList.remove('on'), 1600) }

/* ======================= פקדים ======================= */
$('#tod').oninput = e => { hour = +e.target.value; applyTime() };
$('#play').onclick = () => { auto = !auto; $('#play').textContent = auto ? '⏸' : '▶'; $('#play').setAttribute('aria-pressed', auto); $('#play').setAttribute('aria-label', auto ? 'השעון רץ' : 'השעון עצור') };
addEventListener('keydown', e => { if (e.code === 'KeyB' && started && !ctx.paused) { hdrBg = !hdrBg; ls.set('olam-hdrbg', hdrBg); if (!hdrBg) { scene.background = null; sky.visible = true } else sky.visible = false; hdrBand = null; applyTime(true); say(hdrBg ? 'שמיים: תמונת HDRI' : 'שמיים: אטמוספרה דינמית') } });
if (hdrBg) sky.visible = false;
$('#invb').onclick = () => { if (started) ctx.inventory?.() };
$('#qual').onclick = () => { HIGH = !HIGH; ls.set('olam-q', HIGH); setQuality(); say(HIGH ? 'איכות גבוהה' : 'איכות חסכונית') };
$('#newb').onclick = () => { if (ctx.mode !== 'world') { say('עולם חדש אפשר ליצור רק בארץ'); return } if (ctx.PS.wanted > 0) { say('אי אפשר לברוח לעולם אחר כשהמשטרה מחפשת אתכם'); return } setSeed((Math.random() * 1e9) | 0); ls.set('olam-seed', SEED); for (const [, c] of chunks) dispose(c.grp); chunks.clear(); ctx.clearPolice(); ctx.city.build(); spawn(); updateChunks(P.x, P.z, 400); say('עולם חדש נוצר') };
function setQuality() { $('#qv').textContent = HIGH ? 'גבוהה' : 'חסכונית'; renderer.setPixelRatio(Math.min(devicePixelRatio, HIGH ? 1.75 : 1)); const sz = HIGH ? 2048 : 1024; sun.shadow.mapSize.set(sz, sz); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null }
  const c = sun.shadow.camera, R = HIGH ? 130 : 80; c.left = -R; c.right = R; c.top = R; c.bottom = -R; c.near = 1; c.far = 1600; c.updateProjectionMatrix(); sun.shadow.bias = -.0004; sun.shadow.normalBias = .6; camera.far = HIGH ? 9000 : 6000; camera.updateProjectionMatrix(); applyTime(true); setupPost(); resize() }
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); if (composer) { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight) } }
addEventListener('resize', resize);

/* ======================= הקשר משותף לכל המערכות ======================= */
scene.add(camera);
const ctx = window.__ctx = { THREE, scene, camera, renderer, P, keys, TOUCH, ls, say, sunDir, mode: 'world', t: 0, paused: false, started: false, gameHours: ls.get('olam-gh', 0),
  get HIGH() { return HIGH }, get CITY() { return CITY }, set CITY(v) { }, get AIR() { return AIR }, set AIR(v) { }, get SEED() { return SEED }, set SEED(v) { },
  height, ground, blocked, surf, collide, colliders, input: INPUT, REAL: WHO.real, WHO, look: { tie: WHO.color ? new THREE.Color(WHO.color).getHex() : 0x1f4fbf }, locked: () => started && !ctx.paused, canvas,
  night: () => 1 - smooth(-4, 6, THREE.MathUtils.radToDeg(Math.asin(sunDir.y))),
  terrainMeshes() { const out = []; for (const [, c] of chunks) { const dx = c.cx * CS + CS / 2 - P.x, dz = c.cz * CS + CS / 2 - P.z; if (Math.hypot(dx, dz) < 450) out.push(c.grp.children[0]) } return out },
  setWorldVisible(v) { terrainRoot.visible = v; city.root.visible = v },
  audio() { return window.__ac || (window.__ac = new (window.AudioContext || window.webkitAudioContext)()) },
  setDOF(on, focus) { if (!bokeh) return; bokeh.enabled = !!on; if (on && focus) bokeh.uniforms.focus.value = focus },
  sleep() { const h = (7 - hour + 24) % 24 || 24; hour = 7; ctx.gameHours += h; applyTime(true) },
  respawn() { ctx.clearPolice(); ctx.mode = 'world'; ctx.setWorldVisible(true); abroad.leave(); spawn() },
  arriveHome() { ctx.mode = 'world'; ctx.setWorldVisible(true); ctx.PS.location = 'israel'; const s = city.airportSpawn; P.x = s.x; P.z = s.z; P.y = ground(s.x, s.z) + 2; P.fly = false; ctx.news(`${ctx.PS.name} נחת/ה בחזרה בנתב״ג`); say('ברוכים השבים לישראל') }
};
const city = initCity(ctx); ctx.city = city;
const combat = initCombat(ctx);
const flight = initFlight(ctx); ctx.flight = flight;
const abroad = initAbroad(ctx); ctx.abroad = abroad;
const interiors = initInteriors(ctx); ctx.interiors = interiors;
const missions = initMissions(ctx);
const WS = initWorldState(ctx); ctx.WS = WS;
ctx.PS.name = !WHO.mk || /^ח[״"]כ/.test(WHO.name) ? WHO.name : 'ח״כ ' + WHO.name; ctx.MK = WHO.mk; if (!WHO.mk) { ctx.PS.immunity = false } else if (!ctx.PS.impeached && ctx.PS.support >= 35) ctx.PS.immunity = true; let hero = null;

/* ======================= לולאה ======================= */
let started = false, last = performance.now(), saveT = 0;
function frame(now) {
  const dt = Math.max(0, Math.min(.05, (now - last) / 1000)); last = Math.max(last, now);
  ctx.t += dt;
  document.body.classList.toggle('flying', ctx.mode === 'globe' || ctx.mode === 'pick' || ctx.mode === 'takeoff');
  if (ctx.mode === 'globe' || ctx.mode === 'pick') { flight.update(dt); flight.render(renderer); requestAnimationFrame(frame); return }
  if (started && !ctx.paused) { if (auto) { hour = (hour + dt / 40) % 24; ctx.gameHours += dt / 40; applyTime() } }
  if (ctx.mode === 'takeoff') flight.update(dt); else if (hero) { if (started && !ctx.paused) { arrowLook(dt); hero.look(look.dx, look.dy); look.dx = look.dy = 0; hero.update(dt) } else hero.update(0) }
  if (started && !ctx.paused) { if (ctx.mode === 'abroad') abroad.update(dt); else city.update(dt, ctx.t); combat.update(dt); interiors.update(dt); WS.update(dt) } if (started) missions.update(dt);
  { const k = sunDir.y >= 0 ? 600 : -600; sun.position.set(P.x + sunDir.x * k, P.y + Math.max(80, sunDir.y * k), P.z + sunDir.z * k) }
  sun.target.position.set(P.x, P.y, P.z);
  stars.position.copy(camera.position); stars.rotation.y = hour / 24 * Math.PI * 2;
  water.position.set(Math.round(P.x / 50) * 50, 0, Math.round(P.z / 50) * 50); wN.offset.set(now * .000006, now * .000004);
  if (ctx.mode !== 'abroad') updateChunks(P.x, P.z, started ? 5 : 2);
  if (composer) composer.render(dt); else renderer.render(scene, camera); hud(); { const st = $('#stam'), H = ctx.hero; if (st && H) { st.classList.toggle('on', started && !H.car && H.stam < 99.5); st.classList.toggle('low', !!H.winded); st.firstChild.style.transform = `scaleX(${H.stam / 100})` } } { const cr = $('#cross'); if (cr) cr.hidden = !(started && ctx.PS.armed && ctx.mode === 'world' && !ctx.hero?.car) }
  if (started && (saveT += dt) > 3) { saveT = 0; ls.set('olam-hour', hour); ls.set('olam-gh', ctx.gameHours) }
  requestAnimationFrame(frame);
}

/* ======================= התחלה ======================= */
(async () => {
  await tick(); prog(.1);
  TEX = texArrays(TOUCH ? 256 : 512); prog(.45); await tick();
  setQuality(); spawn();
  prog(.5); const [gH, gP] = await Promise.all([tryGLB('hero'), tryGLB('police')]); ctx.assets = { hero: gH, police: gP }; hero = initHero(ctx); ctx.hero = hero;
  const all = wanted(P.x, P.z).length; let left = all;
  while (left > 0) { left = updateChunks(P.x, P.z, 60); prog(.45 + .55 * (1 - left / all)); await tick() }
  renderer.compile(scene, camera);
  requestAnimationFrame(frame);
  const go = $('#go'); go.disabled = false; go.textContent = 'יוצאים לעולם'; go.focus();
  go.onclick = () => { $('#start').hidden = true; started = ctx.started = true; last = performance.now(); canvas.focus?.() };
  $('#who').innerHTML = `<b>${esc(ctx.PS.name)}</b><br>${esc(WHO.role)}${WHO.party ? ' · ' + esc(WHO.party) : ''}${WHO.k ? ` · הכנסת ה-${WHO.k} (${WHO.y})` : ''}${WHO.real ? '<br><small>חבר/ת כנסת אמיתי/ת: בעולם הפתוח אין לכם נשק ואין עבירות</small>' : ''}`;
  window.__olam = { P, height, chunks, ctx, setHour: h => { hour = h; applyTime(true) }, render: () => renderer.render(scene, camera), get started() { return started }, renderer };
})();
