/* טיסות: המראה מנתב"ג, גלובוס עם תמונות לוויין (יום/לילה לפי השעה האמיתית), מטוס בקשת, נחיתה ביעד */
import * as THREE from 'three';
import { airplane } from './city.js';

export const CITIES = {
  tlv: { he: 'תל אביב', lat: 32.0055, lon: 34.8854 },
  washington: { he: 'וושינגטון', lat: 38.9072, lon: -77.0369, hrs: 12.2 },
  london: { he: 'לונדון', lat: 51.5074, lon: -0.1278, hrs: 5.4 },
  brussels: { he: 'בריסל', lat: 50.8503, lon: 4.3517, hrs: 4.6 }
};
const $ = s => document.querySelector(s);
const v3 = (lat, lon, r = 1) => { const la = THREE.MathUtils.degToRad(lat), lo = THREE.MathUtils.degToRad(lon); return new THREE.Vector3(r * Math.cos(la) * Math.sin(lo), r * Math.sin(la), r * Math.cos(la) * Math.cos(lo)) };
const km = (a, b) => { const R = 6371, d1 = THREE.MathUtils.degToRad(b.lat - a.lat), d2 = THREE.MathUtils.degToRad(b.lon - a.lon), x = Math.sin(d1 / 2) ** 2 + Math.cos(THREE.MathUtils.degToRad(a.lat)) * Math.cos(THREE.MathUtils.degToRad(b.lat)) * Math.sin(d2 / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)) };

export function initFlight(ctx) {
  const css = document.createElement('style'); css.textContent = `
#fhud{position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:16;width:min(560px,94vw);background:rgba(8,14,36,.82);border:1px solid var(--line);border-radius:18px;padding:12px 16px;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
#fhud .rt{display:flex;justify-content:space-between;align-items:center;font-family:'Secular One',sans-serif;font-size:1.25em}#fhud .rt span{color:var(--acc)}
#fhud .st{display:flex;justify-content:space-between;gap:10px;margin:6px 0;font-variant-numeric:tabular-nums;color:var(--mute);font-size:.92em}#fhud .st b{color:#fff}
#fhud i{display:block;height:8px;border-radius:9px;background:#fff2;overflow:hidden}#fhud u{display:block;height:100%;width:0;background:linear-gradient(90deg,#7aa7ff,#ffd23f)}
#fhud .row{display:flex;justify-content:space-between;align-items:center;margin-top:8px;font-size:.85em;color:var(--mute)}
#fade{position:fixed;inset:0;background:#000;z-index:40;opacity:0;pointer-events:none;transition:opacity .8s}
#fade.on{opacity:1}`;
  document.head.appendChild(css);
  const hudEl = document.createElement('div'); hudEl.innerHTML = `<div id="fhud" hidden role="status"><div class="rt"><span id="fa"></span><b>✈</b><span id="fb"></span></div>
<div class="st"><div>מרחק: <b id="fd"></b></div><div>זמן טיסה שנותר: <b id="ft"></b></div></div><i><u id="fp"></u></i>
<div class="row"><span id="fl"></span><button id="fskip">⏩ לנחיתה</button></div></div><div id="fade"></div>`;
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
  const pin = (c, color) => { const m = new THREE.Mesh(new THREE.SphereGeometry(.006, 12, 8), new THREE.MeshBasicMaterial({ color })); m.position.copy(v3(c.lat, c.lon, 1.002)); scene.add(m); return m };
  const label = (txt) => { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d'); x.font = '700 34px Heebo, Arial'; x.direction = 'rtl'; x.textAlign = 'center'; x.lineWidth = 6; x.strokeStyle = 'rgba(0,0,0,.75)'; x.strokeText(txt, 128, 44); x.fillStyle = '#fff'; x.fillText(txt, 128, 44); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.scale.set(.12, .03, 1); scene.add(s); return s };
  const labels = {}; for (const k in CITIES) { pin(CITIES[k], k === 'tlv' ? 0x3ee0a1 : 0xffd23f); labels[k] = label(CITIES[k].he); labels[k].position.copy(v3(CITIES[k].lat, CITIES[k].lon, 1.03)) }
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

  /* ===== המראה מנתב"ג: מצלמת מרדף מאחורי המטוס ===== */
  let TK = null, engine = null;
  function takeoff(dest, purpose) {
    const C = ctx.city, pl = C.plane, fwd = C.airFwd; ctx.PS.flightPurpose = purpose; ctx.PS.flightDest = dest;
    pl.position.set(C.runway.x - fwd.x * 340, pl.position.y, C.runway.z - fwd.z * 340); pl.rotation.set(0, C.runway.ang, 0);
    TK = { t: 0, x0: pl.position.x, z0: pl.position.z, y0: pl.position.y, dest, purpose }; ctx.mode = 'takeoff'; document.exitPointerLock?.(); ctx.say(purpose === 'diplomatic' ? 'ממריאים לשליחות דיפלומטית' : 'ממריאים לחופשה');
    try { const a = ctx.audio(); const n = a.createBufferSource(), b = a.createBuffer(1, a.sampleRate * 2, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++)d[i] = Math.random() * 2 - 1; n.buffer = b; n.loop = true; const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 300; const g = a.createGain(); g.gain.value = .0; n.connect(f).connect(g).connect(a.destination); n.start(); engine = { n, f, g, a } } catch (e) { }
  }
  function updateTakeoff(dt) {
    const C = ctx.city, pl = C.plane, fwd = C.airFwd; TK.t += dt; const t = TK.t, s = .5 * 22 * t * t, lift = Math.max(0, t - 3.6);
    pl.position.set(TK.x0 + fwd.x * s, TK.y0 + lift * lift * 9, TK.z0 + fwd.z * s); pl.rotation.x = -Math.min(.22, lift * .12);
    const cam = ctx.camera; cam.position.set(pl.position.x - fwd.x * 42, pl.position.y + 9 + lift * 2, pl.position.z - fwd.z * 42); cam.lookAt(pl.position.x + fwd.x * 10, pl.position.y + 4, pl.position.z + fwd.z * 10);
    if (engine) { engine.g.gain.value = Math.min(.35, t * .12); engine.f.frequency.value = 300 + t * 220 }
    if (t > 6.2 && !TK.done) { TK.done = true; fade(() => { if (engine) { engine.n.stop(); engine = null } pl.position.copy(C.planeHome); pl.rotation.set(0, C.planeRot, 0); ctx.mode = 'globe'; ctx.PS.location = 'flight';
      start('tlv', TK.dest, () => { ctx.abroad.enter(TK.dest, TK.purpose) }) }) }
  }
  function home() { // טיסה חזרה ארצה
    const from = ctx.PS.flightDest || 'london'; ctx.PS.flightPurpose = 'home';
    fade(() => { ctx.abroad.leave(true); ctx.mode = 'globe'; ctx.PS.location = 'flight'; start(from, 'tlv', () => { ctx.arriveHome() }) });
  }
  return {
    takeoff, home,
    update(dt) { if (ctx.mode === 'takeoff' && TK) updateTakeoff(dt); if (ctx.mode === 'globe') updateGlobe(dt) },
    render(r) { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); r.render(scene, camera) }
  };
}
