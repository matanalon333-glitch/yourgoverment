/* טיסות: המראה מנתב"ג, גלובוס עם תמונות לוויין (יום/לילה לפי השעה האמיתית), מטוס בקשת, נחיתה ביעד */
import * as THREE from 'three';
import { airplane } from './city.js';

export const CITIES = {
  tlv: { he: 'תל אביב', lat: 32.0055, lon: 34.8854 },
  washington: { he: 'וושינגטון', n: 'ארצות הברית', lat: 38.9072, lon: -77.0369, hrs: 12.2 },
  newyork: { he: 'ניו יורק', n: 'ארצות הברית', lat: 40.7128, lon: -74.006, hrs: 11.8 },
  london: { he: 'לונדון', n: 'בריטניה', lat: 51.5074, lon: -0.1278, hrs: 5.4 },
  paris: { he: 'פריז', n: 'צרפת', lat: 48.8566, lon: 2.3522, hrs: 4.9 },
  brussels: { he: 'בריסל', n: 'בלגיה', lat: 50.8503, lon: 4.3517, hrs: 4.6 },
  berlin: { he: 'ברלין', n: 'גרמניה', lat: 52.52, lon: 13.405, hrs: 4.3 },
  rome: { he: 'רומא', n: 'איטליה', lat: 41.9028, lon: 12.4964, hrs: 3.6 },
  athens: { he: 'אתונה', n: 'יוון', lat: 37.9838, lon: 23.7275, hrs: 2.1 },
  dubai: { he: 'דובאי', n: 'איחוד האמירויות', lat: 25.2048, lon: 55.2708, hrs: 3.3 },
  rabat: { he: 'רבאט', n: 'מרוקו', lat: 34.0209, lon: -6.8416, hrs: 5.5 },
  cairo: { he: 'קהיר', n: 'מצרים', lat: 30.0444, lon: 31.2357, hrs: 1.2 },
  amman: { he: 'עמאן', n: 'ירדן', lat: 31.9454, lon: 35.9284, hrs: .6 }
};
/* יעדים שהחוק הישראלי לא מאפשר לטוס אליהם: הם מופיעים על הגלובוס, וביקורת הגבולות מסבירה למה */
const ENEMY = 'חוק הכניסה לישראל והחוק למניעת הסתננות אוסרים על אזרחים ישראלים להיכנס למדינות אויב, ובהן איראן, לבנון, סוריה ועיראק, בלי היתר מיוחד. הפרה היא עבירה פלילית, ולכן אין טיסות לשם מנתב״ג.';
export const BLOCKED = {
  damascus: { he: 'דמשק', n: 'סוריה', lat: 33.5138, lon: 36.2765, why: ENEMY },
  beirut: { he: 'ביירות', n: 'לבנון', lat: 33.8938, lon: 35.5018, why: ENEMY },
  baghdad: { he: 'בגדאד', n: 'עיראק', lat: 33.3152, lon: 44.3661, why: ENEMY },
  tehran: { he: 'טהרן', n: 'איראן', lat: 35.6892, lon: 51.389, why: ENEMY },
  ramallah: { he: 'רמאללה', n: 'שטח A ברשות הפלסטינית', lat: 31.9038, lon: 35.2034, why: 'רמאללה נמצאת בשטח A, בשליטה אזרחית וביטחונית של הרשות הפלסטינית. צו של פיקוד המרכז אוסר על אזרחים ישראלים להיכנס לשטחי A, ושלטים אדומים מסמנים את הכניסה. וממילא אין לשם טיסות: הדרך היא ביבשה.' }
};
const $ = s => document.querySelector(s);
const v3 = (lat, lon, r = 1) => { const la = THREE.MathUtils.degToRad(lat), lo = THREE.MathUtils.degToRad(lon); return new THREE.Vector3(r * Math.cos(la) * Math.cos(lo), r * Math.sin(la), -r * Math.cos(la) * Math.sin(lo)) };
const km = (a, b) => { const R = 6371, d1 = THREE.MathUtils.degToRad(b.lat - a.lat), d2 = THREE.MathUtils.degToRad(b.lon - a.lon), x = Math.sin(d1 / 2) ** 2 + Math.cos(THREE.MathUtils.degToRad(a.lat)) * Math.cos(THREE.MathUtils.degToRad(b.lat)) * Math.sin(d2 / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)) };

export function initFlight(ctx) {
  const css = document.createElement('style'); css.textContent = `
#fhud{position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:16;width:min(560px,94vw);background:rgba(8,14,36,.82);border:1px solid var(--line);border-radius:18px;padding:12px 16px;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
#fhud .rt{display:flex;justify-content:space-between;align-items:center;font-family:'Secular One',sans-serif;font-size:1.25em}#fhud .rt span{color:var(--acc)}
#fhud .st{display:flex;justify-content:space-between;gap:10px;margin:6px 0;font-variant-numeric:tabular-nums;color:var(--mute);font-size:.92em}#fhud .st b{color:#fff}
#fhud i{display:block;height:8px;border-radius:9px;background:#fff2;overflow:hidden}#fhud u{display:block;height:100%;width:0;background:linear-gradient(90deg,#7aa7ff,#ffd23f)}
#fhud .row{display:flex;justify-content:space-between;align-items:center;margin-top:8px;font-size:.85em;color:var(--mute)}
#fade{position:fixed;inset:0;background:#000;z-index:40;opacity:0;pointer-events:none;transition:opacity .8s}
#fade.on{opacity:1}
#pick{position:fixed;top:12px;right:12px;bottom:12px;z-index:16;width:min(300px,42vw);background:rgba(8,14,36,.86);border:1px solid var(--line);border-radius:18px;padding:12px 14px;overflow:auto;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
#pick h2{font-family:'Secular One',sans-serif;margin:0 0 4px;font-size:1.3em}#pick p{margin:4px 0 10px;color:var(--mute);font-size:.88em;line-height:1.5}
#pick .d{display:flex;flex-direction:column;gap:6px}#pick .d button{justify-content:space-between;border-radius:12px;min-height:40px;width:100%}#pick .d button small{color:var(--mute)}#pick .d button.no{border-color:#ff4d5e66;color:#ffb3bb}
#pick h3{margin:12px 0 6px;font-size:.95em;color:var(--acc)}
#cabtxt{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:16;background:rgba(8,14,36,.8);border:1px solid var(--line);border-radius:999px;padding:8px 18px;font-weight:700;pointer-events:none}`;
  document.head.appendChild(css);
  const hudEl = document.createElement('div'); hudEl.innerHTML = `<div id="fhud" hidden role="status"><div class="rt"><span id="fa"></span><b>✈</b><span id="fb"></span></div>
<div class="st"><div>מרחק: <b id="fd"></b></div><div>זמן טיסה שנותר: <b id="ft"></b></div></div><i><u id="fp"></u></i>
<div class="row"><span id="fl"></span><button id="fskip">⏩ לנחיתה</button></div></div><div id="fade"></div><div id="pick" hidden role="dialog" aria-label="בחירת יעד"></div><div id="cabtxt" hidden role="status"></div>`;
  document.body.appendChild(hudEl);

  /* ===== סצנת הגלובוס ===== */
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, 1, .01, 100), L = new THREE.TextureLoader();
  const tex = n => { const t = L.load('olam/' + n); t.anisotropy = 8; return t };
  const day = tex('earth_atmos_2048.jpg'), night = tex('earth_lights_2048.png'), spec = tex('earth_specular_2048.jpg'), clouds = tex('earth_clouds_1024.png'), nrm = tex('earth_normal_2048.jpg');
  day.colorSpace = night.colorSpace = clouds.colorSpace = THREE.SRGBColorSpace;
  const sunDir = new THREE.Vector3(1, 0, 0);
  const earth = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 96), new THREE.ShaderMaterial({
    uniforms: { dayT: { value: day }, nightT: { value: night }, specT: { value: spec }, nrmT: { value: nrm }, sunDir: { value: sunDir } },
    vertexShader: `varying vec2 vUv;varying vec3 vN;varying vec3 vP;void main(){vUv=uv;vN=normalize(mat3(modelMatrix)*normal);vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
    fragmentShader: `uniform sampler2D dayT,nightT,specT,nrmT;uniform vec3 sunDir;varying vec2 vUv;varying vec3 vN;varying vec3 vP;
void main(){vec3 n=normalize(vN);vec3 tn=texture2D(nrmT,vUv).xyz*2.-1.;vec3 T=normalize(cross(vec3(0.,1.,0.),n)+1e-4);vec3 B=cross(n,T);vec3 pn=normalize(T*tn.x*.6+B*tn.y*.6+n*tn.z);
 float d=dot(pn,sunDir),dg=dot(n,sunDir),lit=smoothstep(-.15,.2,dg);vec3 v=normalize(cameraPosition-vP);
 vec3 dc=texture2D(dayT,vUv).rgb,nc=texture2D(nightT,vUv).rgb;float sp=texture2D(specT,vUv).r;
 vec3 h=normalize(sunDir+v);float spec=pow(max(dot(n,h),0.),60.)*sp*lit;
 vec3 col=dc*(.035+1.25*max(d,0.))+nc*vec3(1.,.82,.55)*2.2*pow(1.-lit,2.)+vec3(1.,.93,.8)*spec*.9;
 float fr=pow(1.-max(dot(n,v),0.),2.5);vec3 rim=mix(vec3(1.,.45,.2),vec3(.35,.6,1.),smoothstep(-.1,.4,dg));col+=rim*fr*.55*smoothstep(-.3,.15,dg);
 gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}` }));
  scene.add(earth);
  const cl = new THREE.Mesh(new THREE.SphereGeometry(1.006, 96, 64), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { cT: { value: clouds }, sunDir: { value: sunDir } },
    vertexShader: `varying vec2 vUv;varying vec3 vN;void main(){vUv=uv;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform sampler2D cT;uniform vec3 sunDir;varying vec2 vUv;varying vec3 vN;void main(){vec4 c=texture2D(cT,vUv);float a=c.a*.95;float l=smoothstep(-.2,.3,dot(normalize(vN),sunDir));gl_FragColor=vec4(vec3(.04+.96*l),a*(.25+.75*l));
 #include <colorspace_fragment>
}` }));
  scene.add(cl);
  // הילת האטמוספרה: פיזור אור כחול בשולי כדור הארץ, כתום בגבול היום והלילה
  const atm = new THREE.Mesh(new THREE.SphereGeometry(1.045, 96, 64), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { sunDir: { value: sunDir } },
    vertexShader: `varying vec3 vN;varying vec3 vP;void main(){vN=normalize(mat3(modelMatrix)*normal);vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
    fragmentShader: `uniform vec3 sunDir;varying vec3 vN;varying vec3 vP;void main(){vec3 v=normalize(cameraPosition-vP);float rim=pow(clamp(1.08-dot(-vN,v)*1.0,0.,1.),3.2);float s=dot(normalize(vP),sunDir);vec3 c=mix(vec3(1.,.42,.15),vec3(.32,.58,1.),smoothstep(-.15,.35,s));gl_FragColor=vec4(c*rim*smoothstep(-.4,.1,s)*1.5,1.);
 #include <colorspace_fragment>
}` }));
  scene.add(atm);
  const stars = (() => { const n = 2500, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const u = Math.random() * 2 - 1, t = Math.random() * 6.283, s = Math.sqrt(1 - u * u); p.set([s * Math.cos(t) * 40, u * 40, s * Math.sin(t) * 40], i * 3) } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); return new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 1.2, sizeAttenuation: false })) })();
  scene.add(stars);
  const plane = airplane(); plane.scale.setScalar(.0011); scene.add(plane);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xffd23f, transparent: true, opacity: .8, depthWrite: false, blending: THREE.AdditiveBlending })); glow.scale.setScalar(.012); scene.add(glow);
  const pin = (c, color) => { const m = new THREE.Mesh(new THREE.SphereGeometry(.008, 12, 8), new THREE.MeshBasicMaterial({ color })); m.position.copy(v3(c.lat, c.lon, 1.002)); scene.add(m); return m };
  const label = (txt, red) => { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d'); x.font = '700 34px Heebo, Arial'; x.direction = 'rtl'; x.textAlign = 'center'; const tt = (red ? '⛔ ' : '') + txt, tw = Math.min(250, x.measureText(tt).width + 28); x.fillStyle = red ? 'rgba(90,10,20,.82)' : 'rgba(8,14,36,.82)'; x.beginPath(); x.roundRect(128 - tw / 2, 8, tw, 50, 25); x.fill(); x.strokeStyle = red ? '#ff4d5e' : '#ffd23f'; x.lineWidth = 3; x.stroke(); x.fillStyle = red ? '#ffb3bb' : '#fff'; x.fillText(tt, 128, 45); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: true, transparent: true })); s.scale.set(.1, .025, 1); s.center.set(.5, -.15); scene.add(s); return s };
  const labels = {}, hits = [];
  const addPin = (k, c, col, blocked) => { pin(c, col); labels[k] = label(c.he, blocked); labels[k].position.copy(v3(c.lat, c.lon, 1.03)); if (k !== 'tlv') { const h = new THREE.Mesh(new THREE.SphereGeometry(.028, 8, 6), new THREE.MeshBasicMaterial({ visible: false })); h.position.copy(v3(c.lat, c.lon, 1.004)); h.userData = { k, blocked }; scene.add(h); hits.push(h) } };
  for (const k in CITIES) addPin(k, CITIES[k], k === 'tlv' ? 0x3ee0a1 : 0xffd23f, false);
  for (const k in BLOCKED) addPin(k, BLOCKED[k], 0xff4d5e, true);
  let routeAll = null, routeDone = null, P = [], F = null;

  /* השמש לפי הזמן האמיתי (UTC): קו היום והלילה על הגלובוס נכון לרגע זה */
  function realSun() { const now = new Date(), doy = (Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - Date.UTC(now.getUTCFullYear(), 0, 0)) / 864e5, h = now.getUTCHours() + now.getUTCMinutes() / 60;
    sunDir.copy(v3(23.44 * Math.sin(2 * Math.PI * (doy - 81) / 365), -(h - 12) * 15, 1)).normalize() }

  function start(from, to, done) {
    realSun(); const a = CITIES[from], b = CITIES[to], A = v3(a.lat, a.lon), B = v3(b.lat, b.lon), ang = A.angleTo(B), N = 220; P = [];
    for (let i = 0; i <= N; i++) { const t = i / N, q = slerp(A, B, t), alt = 1.004 + Math.sin(Math.PI * t) * Math.min(.09, .03 + ang * .08); P.push(q.multiplyScalar(alt)) }
    if (routeAll) { scene.remove(routeAll, routeDone) }
    routeAll = new THREE.Line(new THREE.BufferGeometry().setFromPoints(P), new THREE.LineDashedMaterial({ color: 0xffffff, transparent: true, opacity: .45, dashSize: .01, gapSize: .008 })); routeAll.computeLineDistances();
    routeDone = new THREE.Line(new THREE.BufferGeometry().setFromPoints(P), new THREE.LineBasicMaterial({ color: 0xffd23f })); routeDone.geometry.setDrawRange(0, 1); scene.add(routeAll, routeDone);
    const total = km(a, b), hrs = (a.hrs || b.hrs);
    F = { t: 0, dur: Math.min(32, 14 + total / 600), total, hrs, from, to, done };
    $('#fa').textContent = a.he; $('#fb').textContent = b.he; $('#fl').textContent = (ctx.PS.flightPurpose === 'diplomatic' ? 'שליחות דיפלומטית' : ctx.PS.flightPurpose === 'home' ? 'חוזרים הביתה' : 'חופשה') + ' · שעון בזמן אמת: יום ולילה על הגלובוס';
    $('#fhud').hidden = false; camera.position.copy(A.clone().multiplyScalar(2.6)); camera.lookAt(0, 0, 0);
  }
  function slerp(a, b, t) { const w = a.angleTo(b), s = Math.sin(w); return a.clone().multiplyScalar(Math.sin((1 - t) * w) / s).add(b.clone().multiplyScalar(Math.sin(t * w) / s)) }
  $('#fskip').onclick = () => { if (F) F.t = F.dur };
  const camT = new THREE.Vector3(), look = new THREE.Vector3();
  function updateGlobe(dt) {
    if (!F) return; F.t = Math.min(F.dur, F.t + dt); const k = F.t / F.dur, e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;   // האטה בהמראה ובנחיתה
    const fi = e * (P.length - 1), i = Math.min(P.length - 2, Math.floor(fi)), f = fi - i, pos = P[i].clone().lerp(P[i + 1], f), tan = P[i + 1].clone().sub(P[i]).normalize();
    plane.position.copy(pos); plane.up.copy(pos).normalize(); plane.lookAt(pos.clone().add(tan)); glow.position.copy(pos);
    routeDone.geometry.setDrawRange(0, Math.max(1, i + 2));
    const up = pos.clone().normalize(); camT.copy(up).multiplyScalar(1.9 - .5 * Math.sin(Math.PI * k)).addScaledVector(tan, -.35); camera.position.lerp(camT, Math.min(1, dt * 1.6)); look.lerp(pos.clone().multiplyScalar(.82), Math.min(1, dt * 3)); camera.up.set(0, 1, 0); camera.lookAt(look);
    cl.rotation.y += dt * .004; stars.position.copy(camera.position);
    $('#fd').textContent = `${Math.round(F.total * e).toLocaleString('he-IL')} / ${Math.round(F.total).toLocaleString('he-IL')} ק״מ`;
    const rem = F.hrs * (1 - e), hh = Math.floor(rem), mm = Math.round((rem - hh) * 60); $('#ft').textContent = `${hh}:${String(mm % 60).padStart(2, '0')}`; $('#fp').style.width = (e * 100) + '%';
    if (F.t >= F.dur && !F.ending) { F.ending = true; ctx.tone(660, .2, .1, 'triangle', 990); fade(() => { $('#fhud').hidden = true; const d = F.done; F = null; d() }) }
  }
  function fade(mid) { $('#fade').classList.add('on'); setTimeout(() => { mid(); setTimeout(() => $('#fade').classList.remove('on'), 120) }, 850) }
  ctx.fade = fade;

  /* ===== בחירת יעד על הגלובוס: גוררים לסיבוב, גלגלת לזום, לוחצים על נקודה ===== */
  let PK = null; const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pick(onPick, onCancel) {
    realSun(); PK = { lat: 32, lon: 30, dist: 2.7, onPick, onCancel, drag: null, hover: null }; ctx.mode = 'pick'; ctx.PS.location = 'israel';
    if (routeAll) { scene.remove(routeAll, routeDone); routeAll = null } plane.visible = glow.visible = false;
    const row = (k, c, no) => `<button data-k="${k}" class="${no ? 'no' : ''}">${no ? '⛔ ' : '✈ '}${c.he}<small>${c.n}${c.hrs ? ` · ${c.hrs < 1 ? Math.round(c.hrs * 60) + ' דק׳' : c.hrs.toFixed(1) + ' שע׳'}` : ''}</small></button>`;
    const el = $('#pick'); el.innerHTML = `<h2>לאן טסים?</h2><p>גררו את הגלובוס כדי לסובב אותו, גלגלת לזום, ולחצו על נקודה או על שם ברשימה. הנקודות האדומות מסמנות מקומות שאי אפשר לטוס אליהם מישראל.</p>
<div class="d">${Object.entries(CITIES).filter(([k]) => k !== 'tlv').map(([k, c]) => row(k, c)).join('')}</div><h3>⛔ סגור לישראלים</h3><div class="d">${Object.entries(BLOCKED).map(([k, c]) => row(k, c, 1)).join('')}</div>
<div class="d" style="margin-top:12px"><button data-k="__x">חזרה לטרמינל</button></div>`; el.hidden = false;
    el.querySelectorAll('[data-k]').forEach(b => { b.onclick = () => choose(b.dataset.k); b.onmouseenter = () => { const c = CITIES[b.dataset.k] || BLOCKED[b.dataset.k]; if (c) { PK.lat = c.lat; PK.lon = c.lon } } }); el.querySelector('[data-k]').focus();
  }
  function choose(k) {
    if (!PK) return; if (k === '__x') { const c = PK.onCancel; endPick(); c?.(); return }
    const b = BLOCKED[k]; if (b) { PK.lat = b.lat; PK.lon = b.lon; ctx.tone?.(220, .25, .08, 'square', 160); ctx.modal(`<h1>⛔ ${b.he} · ${b.n}</h1><p>${b.why}</p>`, [['לבחור יעד אחר']]); return }
    const c = CITIES[k]; PK.lat = c.lat; PK.lon = c.lon; ctx.tone?.(880, .12, .06, 'triangle', 1100);
    ctx.modal(`<h1>✈ ${c.he}, ${c.n}</h1><p>טיסה של כ-${c.hrs < 1 ? Math.round(c.hrs * 60) + ' דקות' : c.hrs.toFixed(1) + ' שעות'} מנתב״ג. מה מטרת הנסיעה?</p>`, [['🏛️ שליחות דיפלומטית', () => { const f = PK.onPick; endPick(); f(k, 'diplomatic') }], ['🏖️ חופשה', () => { const f = PK.onPick; endPick(); f(k, 'vacation') }], ['יעד אחר']]);
  }
  function endPick() { for (const k in labels) labels[k].scale.set(.1, .025, 1); PK = null; $('#pick').hidden = true; plane.visible = glow.visible = true; ctx.mode = 'world' }
  const cv = () => ctx.canvas || document.querySelector('canvas');
  addEventListener('pointerdown', e => { if (!PK || e.target !== cv() || ctx.paused) return; PK.drag = { x: e.clientX, y: e.clientY, moved: 0 } });
  addEventListener('pointermove', e => { if (!PK) return; if (PK.drag) { const dx = e.clientX - PK.drag.x, dy = e.clientY - PK.drag.y; PK.drag.moved += Math.abs(dx) + Math.abs(dy); PK.drag.x = e.clientX; PK.drag.y = e.clientY; PK.lon -= dx * .25 * PK.dist / 2.7; PK.lat = Math.max(-70, Math.min(75, PK.lat + dy * .25 * PK.dist / 2.7)); return }
    if (e.target !== cv()) return; const h = hitAt(e); cv().style.cursor = h ? 'pointer' : 'grab'; if (h !== PK.hover) { PK.hover = h } });
  addEventListener('pointerup', e => { if (!PK || !PK.drag) return; const d = PK.drag; PK.drag = null; if (d.moved < 6 && e.target === cv()) { const h = hitAt(e); if (h) choose(h) } });
  addEventListener('wheel', e => { if (!PK || e.target !== cv()) return; PK.dist = Math.max(1.35, Math.min(4, PK.dist * (e.deltaY > 0 ? 1.1 : .9))) }, { passive: true });
  addEventListener('keydown', e => { if (!PK || ctx.paused) return; if (e.code === 'ArrowLeft') PK.lon -= 4; if (e.code === 'ArrowRight') PK.lon += 4; if (e.code === 'ArrowUp') PK.lat = Math.min(75, PK.lat + 3); if (e.code === 'ArrowDown') PK.lat = Math.max(-70, PK.lat - 3); if (e.code === 'Escape') choose('__x') });
  function hitAt(e) { const r = cv().getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, camera); const ints = ray.intersectObjects([earth, ...hits], false); const f = ints[0]; return f && f.object !== earth ? f.object.userData.k : null }
  function updatePick(dt) {
    for (const k in labels) { const sc = (k === PK.hover ? 1.35 : 1) * .2 * (PK.dist - 1) / 1.7; labels[k].scale.set(sc, sc / 4, 1) }
    const want = v3(PK.lat, PK.lon, PK.dist); camera.position.lerp(want, Math.min(1, dt * 6)); camera.up.set(0, 1, 0); camera.lookAt(0, 0, 0); cl.rotation.y += dt * .004; stars.position.copy(camera.position);
  }

  /* ===== עלייה למטוס: תא הנוסעים מבפנים, הסעה למסלול, המראה, ומבט מבחוץ עם עומק שדה ===== */
  function cabinTex() { const c = document.createElement('canvas'); c.width = 1024; c.height = 2048; const x = c.getContext('2d'); x.fillStyle = '#e9e6df'; x.fillRect(0, 0, 1024, 2048);
    x.fillStyle = '#d6d2c8'; for (let v = 0; v < 2048; v += 60) x.fillRect(0, v, 1024, 2); x.globalCompositeOperation = 'destination-out';
    for (const u of [.265, .735]) for (let k = 0; k < 30; k++) { const v = 2048 * (k + .5) / 30; x.beginPath(); x.roundRect(u * 1024 - 14, v - 13, 28, 26, 10); x.fill() }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t }
  let cabin = null;
  function buildCabin() {
    const g = new THREE.Group(), fab = new THREE.MeshStandardMaterial({ color: 0x24406e, roughness: .95 }), grey = new THREE.MeshStandardMaterial({ color: 0xcfcac0, roughness: .7 });
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 30, 40, 1, true).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ map: cabinTex(), side: THREE.BackSide, alphaTest: .5, roughness: .8 })); wall.position.y = 4; g.add(wall);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 30).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3a3f4a, roughness: 1 })); fl.position.y = 2.75; g.add(fl);
    for (let z = -13; z <= 12; z += .9) for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) { const x = sx * (.45 + k * .5); const seat = new THREE.Mesh(new THREE.BoxGeometry(.46, .45, .5), fab); seat.position.set(x, 3.0, z); g.add(seat); const back = new THREE.Mesh(new THREE.BoxGeometry(.46, .75, .12), fab); back.position.set(x, 3.55, z - .24); g.add(back);
      if (k === 0 && Math.random() < .5) { const hd = new THREE.Mesh(new THREE.SphereGeometry(.11, 8, 6), new THREE.MeshStandardMaterial({ color: [0x2a211b, 0x6b4a2e, 0xc9a26a, 0x111111][Math.random() * 4 | 0] })); hd.position.set(x, 4.0, z - .1); g.add(hd) } }
    for (const sx of [-1, 1]) { const bin = new THREE.Mesh(new THREE.BoxGeometry(.9, .45, 28), grey); bin.position.set(sx * 1.25, 5.25, 0); g.add(bin) }
    const strip = new THREE.Mesh(new THREE.BoxGeometry(.25, .03, 28), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4dd, emissiveIntensity: 1.6 })); strip.position.set(0, 5.75, 0); g.add(strip);
    const lt = new THREE.PointLight(0xfff1dc, 14, 18, 1.5); lt.position.set(0, 5.4, 0); g.add(lt);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(.26, .18), new THREE.MeshStandardMaterial({ color: 0x0a1630, emissive: 0x3a6cff, emissiveIntensity: .8 })); scr.position.set(1.4, 3.7, .2); g.add(scr);
    g.traverse(o => { o.castShadow = false; o.receiveShadow = false }); return g;
  }
  ctx.pickDestination = pick;

  /* ===== המראה מנתב"ג: מצלמת מרדף מאחורי המטוס ===== */
  let TK = null, engine = null;
  function takeoff(dest, purpose) {
    const C = ctx.city, pl = C.plane, fwd = C.airFwd; ctx.PS.flightPurpose = purpose; ctx.PS.flightDest = dest;
    pl.position.set(C.runway.x - fwd.x * 340, pl.position.y, C.runway.z - fwd.z * 340); pl.rotation.set(0, C.runway.ang, 0);
    TK = { t: 0, x0: pl.position.x, z0: pl.position.z, y0: pl.position.y, dest, purpose, s: 0, v: 0 }; ctx.mode = 'takeoff';
    if (!cabin) cabin = buildCabin(); pl.add(cabin); cabin.visible = true; ctx.hero?.body && (ctx.hero.body.g.visible = false);
    const cb = $('#cabtxt'); cb.hidden = false; cb.textContent = `🛫 צוות הקבינה: ברוכים הבאים לטיסה ל${CITIES[dest].he}. נא להדק חגורות`;
    try { const a = ctx.audio(); const n = a.createBufferSource(), b = a.createBuffer(1, a.sampleRate * 2, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++)d[i] = Math.random() * 2 - 1; n.buffer = b; n.loop = true; const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 300; const g = a.createGain(); g.gain.value = .0; n.connect(f).connect(g).connect(a.destination); n.start(); engine = { n, f, g, a } } catch (e) { }
  }
  const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
  function updateTakeoff(dt) {
    const C = ctx.city, pl = C.plane, fwd = C.airFwd; TK.t += dt; const t = TK.t, cam = ctx.camera, cb = $('#cabtxt');
    // הסעה איטית למסלול, ואז תאוצת המראה
    const acc = t < 4.5 ? (TK.v < 6 ? 3 : 0) : 7.5; TK.v += acc * dt; TK.s += TK.v * dt; const lift = Math.max(0, t - 10);
    pl.position.set(TK.x0 + fwd.x * TK.s, TK.y0 + lift * lift * 7, TK.z0 + fwd.z * TK.s); pl.rotation.x = -Math.min(.2, lift * .1);
    if (t > 4.5 && !TK.m1) { TK.m1 = 1; cb.textContent = '✈ קיבלנו אישור המראה. מנועים במלוא העוצמה' } if (t > 10 && !TK.m2) { TK.m2 = 1; cb.textContent = '🛫 המראנו!' }
    if (t < 11.2) { // מבט מתוך תא הנוסעים, ליד החלון, עם רעידות לפי המהירות
      const sh = Math.min(1, TK.v / 50) * (lift > 0 ? .3 : 1) * .012; _v.set(1.4 + (Math.random() - .5) * sh, 4.0 + (Math.random() - .5) * sh, .45); pl.updateMatrixWorld(); cam.position.copy(pl.localToWorld(_v));
      const look = Math.max(0, Math.min(1, (t - 1.2) / 2.5)); _e.set(-.08 - (pl.rotation.x * .2), Math.PI + .5 + look * .9, 0, 'YXZ'); _q.setFromEuler(_e); cam.quaternion.copy(pl.quaternion).multiply(_q);
      if (Math.abs(cam.fov - 70) > .1) { cam.fov = 70; cam.updateProjectionMatrix() } ctx.setDOF?.(false);
    } else { // מבחוץ: מצלמת מרדף עם עומק שדה שממקד את המטוס
      if (cabin) cabin.visible = false; cb.hidden = true;
      cam.position.set(pl.position.x - fwd.x * 48 + C.airSide.x * 14, pl.position.y + 6 + lift * 1.2, pl.position.z - fwd.z * 48 + C.airSide.z * 14); cam.lookAt(pl.position.x + fwd.x * 6, pl.position.y + 4, pl.position.z + fwd.z * 6);
      ctx.setDOF?.(true, cam.position.distanceTo(pl.position));
    }
    if (engine) { engine.g.gain.value = Math.min(.35, (t < 4.5 ? .05 : .05 + (t - 4.5) * .07)); engine.f.frequency.value = 220 + Math.max(0, t - 4.5) * 160 }
    if (t > 13.4 && !TK.done) { TK.done = true; fade(() => { if (engine) { engine.n.stop(); engine = null } if (cabin) { pl.remove(cabin); cabin.visible = false } cb.hidden = true; ctx.setDOF?.(false); pl.position.copy(C.planeHome); pl.rotation.set(0, C.planeRot, 0); ctx.mode = 'globe'; ctx.PS.location = 'flight';
      start('tlv', TK.dest, () => { ctx.abroad.enter(TK.dest, TK.purpose) }) }) }
  }
  function home() { // טיסה חזרה ארצה
    const from = ctx.PS.flightDest || 'london'; ctx.PS.flightPurpose = 'home';
    fade(() => { ctx.abroad.leave(true); ctx.mode = 'globe'; ctx.PS.location = 'flight'; start(from, 'tlv', () => { ctx.arriveHome() }) });
  }
  return {
    takeoff, home,
    pick, update(dt) { if (ctx.mode === 'takeoff' && TK) updateTakeoff(dt); if (ctx.mode === 'globe') updateGlobe(dt); if (ctx.mode === 'pick' && PK) updatePick(dt) },
    render(r) { camera.aspect = innerWidth / innerHeight; const pw = PK && innerWidth > 700 ? $('#pick').offsetWidth + 24 : 0; if (pw) camera.setViewOffset(innerWidth, innerHeight, pw / 2, 0, innerWidth, innerHeight); else camera.clearViewOffset(); camera.updateProjectionMatrix(); r.render(scene, camera) },
    _dbg: () => ({ labels: Object.fromEntries(Object.entries(labels).map(([k, l]) => { const v = l.position.clone().project(camera); return [k, [Math.round((v.x + 1) * innerWidth / 2), Math.round((1 - v.y) * innerHeight / 2), +v.z.toFixed(3), l.visible]] })) })
  };
}
