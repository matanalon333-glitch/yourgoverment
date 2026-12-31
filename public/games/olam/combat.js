/* מערכת נשק, מבוקשות, משטרה והשלכות פוליטיות. PlayerState הוא מקור האמת היחיד שגם הטיסות בודקות */
import * as THREE from 'three';
import { Person, vehicle } from './life.js';
import { SkinChar } from './skin.js';
import { rifle as rifleModel } from './weapons.js';

/* שוטר ממודל GLB (שלד Mixamo) עם אותו ממשק כמו Person */
class SkinCop { constructor(gltf, groundAt) { this.s = new SkinChar(gltf, { tint: 0x2a3f7a, walkSpeed: 1.6, runSpeed: 5 }); this.g = this.s.g; this.groundAt = groundAt; this.g.traverse(o => { if (o.isMesh) o.userData.person = this }); this.aim = 0 }
  pose(speed, dt) { if (this.s.rag) { this.s.stepRag(dt); return } this.s.animate(dt, { speed, aim: this.aim, raise: this.raise }); this.s.footIK(this.groundAt) }
  get down() { return this.s.down } set down(v) { } hit(imp, pt, gA) { this.s.ragdoll(imp, pt, gA || this.groundAt) } set opacity(v) { this.s.opacity = v } }
const DEF = { name: 'ח״כ אלמוני', support: 60, immunity: true, impeached: false, wanted: 0, health: 100, mag: 12, reserve: 48, banUntil: -1, gunUntil: -1, incidents: 0, shots: 0, arrests: 0, speechAt: -99, location: 'israel', lastIncident: -99 };
export const PS = Object.assign({}, DEF);
const $ = s => document.querySelector(s);

export function initCombat(ctx) {
  try { Object.assign(PS, JSON.parse(localStorage.getItem('olam-ps') || '{}')) } catch (e) { }
  PS.wanted = 0; PS.health = 100; PS.armed = false; PS.location = 'israel';
  const save = () => { try { const { armed, boarding, ...keep } = PS; localStorage.setItem('olam-ps', JSON.stringify(keep)) } catch (e) { } };
  const H = () => ctx.gameHours; ctx.savePS = () => save();
  PS.banned = () => PS.banUntil > H();
  ctx.PS = PS;

  /* ===== ממשק ===== */
  const css = document.createElement('style'); css.textContent = `
#ps{position:fixed;top:108px;right:12px;z-index:10;display:flex;flex-direction:column;gap:6px;align-items:flex-end;pointer-events:none;font-weight:700}
#ps .b{background:var(--glass);border:1px solid var(--line);border-radius:12px;padding:6px 12px;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
#sup{min-width:190px}#sup .r{display:flex;justify-content:space-between;gap:10px;font-size:.85em}#sup i{display:block;height:7px;border-radius:9px;background:#fff2;margin-top:5px;overflow:hidden}#sup u{display:block;height:100%;background:linear-gradient(90deg,#ff5d73,#ffd23f 45%,#3ee0a1);transition:width .5s}
#stars{font-size:20px;letter-spacing:2px;color:#fff5}#stars b{color:#ffd23f;text-shadow:0 0 8px #ffb000}#stars.flash{animation:sf .5s infinite alternate}@keyframes sf{to{filter:brightness(1.8)}}
#imm.off{color:#ff8a8a}#ban{color:#ffb86b}#hp.low{color:#ff6b6b}
#news{position:fixed;left:0;right:0;bottom:0;z-index:15;display:flex;align-items:stretch;height:40px;background:#b3001b;color:#fff;transform:translateY(100%);transition:transform .35s;font-weight:700;box-shadow:0 -4px 20px #0008}
#news.on{transform:none}#news b{background:#fff;color:#b3001b;padding:0 14px;display:flex;align-items:center;font-family:'Secular One',sans-serif;font-size:1.05em;white-space:nowrap}
#news .tk{flex:1;overflow:hidden;position:relative}#news .tk span{position:absolute;white-space:nowrap;top:50%;transform:translateY(-50%);right:100%;animation:none;font-size:1.05em}
#news .tk span.go{animation:tk var(--d,14s) linear forwards}@keyframes tk{from{right:-10%}to{right:100%}}
body.newsup #bar{bottom:52px}body.newsup #touch #joy,body.newsup #tbtn,body.newsup #wbtn{margin-bottom:40px}
#prompt{position:fixed;left:50%;top:62%;transform:translateX(-50%);z-index:12;background:var(--glass);border:1px solid var(--acc);border-radius:999px;padding:8px 18px;font-weight:700;pointer-events:none}
#prompt kbd{background:var(--acc);color:#14163a;border-radius:6px;padding:0 7px;margin-inline-end:6px;font-family:inherit}
#arr{position:fixed;left:50%;top:38%;transform:translateX(-50%);z-index:12;width:min(320px,70vw);text-align:center;font-weight:700;pointer-events:none}#arr i{display:block;height:10px;border-radius:9px;background:#fff3;overflow:hidden;margin-top:6px}#arr u{display:block;height:100%;width:0;background:#ff5d73}
#hitv{position:fixed;inset:0;z-index:8;pointer-events:none;box-shadow:inset 0 0 160px 40px rgba(200,0,30,.0);transition:box-shadow .5s}
#wbtn{position:fixed;right:90px;bottom:84px;z-index:11;display:flex;flex-direction:column;gap:10px}#wbtn button{width:60px;height:60px;border-radius:50%;font-size:22px;padding:0}
.ov.jail .card{background:repeating-linear-gradient(90deg,rgba(12,18,44,.95) 0 34px,#3a3f4a 34px 42px);}
.ov.jail h1{color:#ff6b6b}.ov .opts{display:grid;gap:8px;margin-top:12px}.ov .opts button{justify-content:flex-start;border-radius:12px;padding:12px 14px}
.ov .opts button small{color:var(--mute);margin-inline-start:auto}
@media (max-width:560px){#ps{top:104px;font-size:.85em}#sup{min-width:150px}}`;
  document.head.appendChild(css);
  const ui = document.createElement('div'); ui.innerHTML = `
<div id="ps"><div class="b" id="sup"><div class="r"><span>תמיכה ציבורית</span><span id="supv"></span></div><i><u id="supb"></u></i></div>
<div class="b" id="imm"></div><div class="b" id="stars" hidden aria-label="רמת מבוקשות"></div><div class="b" id="hp" hidden></div><div class="b" id="ammo" hidden></div><div class="b" id="ban" hidden></div></div>
<div id="news" role="status" aria-live="polite"><b>🔴 מבזק</b><div class="tk"><span id="newst"></span></div></div>
<div id="prompt" hidden></div><div id="arr" hidden>נעצרים… <small>(לברוח או ללחוץ H כדי להסגיר את עצמכם)</small><i><u></u></i></div><div id="hitv"></div>
<div id="wbtn" class="tonly"><button id="tw" aria-label="שליפת נשק">🔫</button><button id="tf" aria-label="ירי" hidden>🎯</button><button id="tr" aria-label="טעינה" hidden>🔄</button><button id="te" aria-label="פעולה" hidden>✋</button><button id="tc" aria-label="רכב" hidden>🚗</button></div>
<div class="ov" id="modal" hidden role="dialog" aria-modal="true"><div class="card" id="mcard"></div></div>`;
  document.body.appendChild(ui);
  if (!ctx.TOUCH) $('#wbtn').hidden = true;

  let last = {}; const set = (id, html, show = true) => { const el = $('#' + id); if (last[id] !== html) { el.innerHTML = html; last[id] = html } el.hidden = !show };
  function hud() {
    const s = Math.round(PS.support); set('supv', s + '%'); $('#supb').style.width = s + '%';
    set('imm', PS.impeached ? '⛔ הודחתם מהכנסת' : !ctx.MK ? '🗳️ ' + (ctx.WHO?.role || 'מועמד/ת') + ' · בלי חסינות' : PS.immunity ? '🛡️ חסינות פרלמנטרית פעילה' : '⚠️ החסינות הוסרה'); $('#imm').classList.toggle('off', !PS.immunity);
    set('stars', '<b>' + '★'.repeat(PS.wanted) + '</b>' + '☆'.repeat(5 - PS.wanted), PS.wanted > 0); $('#stars').classList.toggle('flash', PS.wanted > 0 && seen < 2);
    set('hp', '❤ ' + Math.round(PS.health), PS.health < 100); $('#hp').classList.toggle('low', PS.health < 40);
    set('ammo', `${W() === 'rifle' ? '🎯 רובה' : '🔫 אקדח'} ${ammo.mag} / ${ammo.res}${reloading > 0 ? ' · טוען…' : ''}`, PS.armed);
    const bh = PS.banUntil - H(); set('ban', `🛂 עיכוב יציאה מהארץ · עוד ${Math.ceil(bh)} שעות`, bh > 0 && ctx.mode !== 'abroad');
    if (ctx.TOUCH) { $('#tf').hidden = $('#tr').hidden = !PS.armed }
  }

  /* ===== מבזקי חדשות ===== */
  const NEWSQ = []; let newsBusy = false;
  const fill = t => t.replaceAll('{name}', PS.name).replaceAll('{where}', where());
  const HL = {
    shot: ['יריות {where}: {name} בחשד לירי', 'תיעוד ברשת: נשק שלוף בידי {name} {where}', 'חקירה נפתחה נגד {name} בחשד לירי באזור ציבורי', 'תושבים מדווחים על יריות {where}. המשטרה בדרך'],
    civ: ['אזרח נפגע מירי {where}. החשד: {name}', 'סערה פוליטית: קריאות להדחת {name} אחרי פגיעה באזרח', 'ראשי הסיעות דורשים להשעות את {name} מיד'],
    cop: ['ירי לעבר שוטרים {where}. המשטרה מגבירה כוחות נגד {name}', 'שוטר נפגע במרדף אחרי {name}', 'מפכ״ל המשטרה: "נביא את {name} לדין"'],
    chase: ['הוכרז מרדף: כוחות מיוחדים בדרך אל {name}', 'מסוקים בשמיים: המצוד אחרי {name} מתרחב'],
    immunity: ['ועדת הכנסת הצביעה: החסינות של {name} הוסרה', 'ברוב גדול: הכנסת אישרה להסיר את החסינות של {name}'],
    impeach: ['הכנסת הצביעה על הדחת {name}. הגישה לבניין נחסמה', 'היסטוריה בכנסת: {name} הודח/ה מתפקידו/ה'],
    release: ['שחרור בזכות החסינות: נגד {name} הוצא צו עיכוב יציאה מהארץ, והנשק הוחרם', 'בית המשפט: {name} ישוחרר, בתנאים מגבילים'],
    jail: ['מעצר: {name} מאחורי סורג ובריח', 'סוף פרק: {name} נשלח/ה למעצר עד תום ההליכים'],
    border: ['ניסיון יציאה מהארץ נחסם: {name} עוכב/ה בביקורת הגבולות בנתב״ג', 'דרמה בנתב״ג: {name} לא הורשה/תה לעלות למטוס'],
    speech: ['נאום במליאה: {name} זוכה לתשואות, עלייה בסקרים', 'סקר בזק אחרי הנאום של {name}: התמיכה עולה'],
  };
  function news(kind, extra) { const L = HL[kind] || [kind]; const tx = fill(extra || L[Math.random() * L.length | 0]); NEWSQ.push(tx); try { ctx.onNews?.(tx) } catch (e) { } if (!newsBusy) nextNews() }
  function nextNews() {
    const t = NEWSQ.shift(); if (!t) { newsBusy = false; $('#news').classList.remove('on'); document.body.classList.remove('newsup'); return }
    newsBusy = true; const el = $('#newst'); el.classList.remove('go'); el.textContent = t; $('#news').classList.add('on'); document.body.classList.add('newsup');
    const d = Math.max(9, t.length * .22); el.style.setProperty('--d', d + 's'); void el.offsetWidth; el.classList.add('go'); sfx.news();
    setTimeout(nextNews, d * 1000 + 300);
  }
  ctx.news = news;
  function where() { const P = ctx.P, C = ctx.city; if (ctx.mode === 'abroad') return 'בחו״ל'; if (C?.knessetDoor && Math.hypot(P.x - C.knessetDoor.x, P.z - C.knessetDoor.z) < 120) return 'ליד הכנסת';
    if (Math.hypot(P.x - ctx.AIR.x, P.z - ctx.AIR.z) < 600) return 'בנתב״ג'; if (Math.hypot(P.x - ctx.CITY.x, P.z - ctx.CITY.z) < 520) return 'במרכז העיר'; return 'באזור פתוח' }

  /* ===== צלילים (מסונתזים) ===== */
  let AC = null; const ac = () => { if (!AC) try { AC = new (window.AudioContext || window.webkitAudioContext)() } catch (e) { } if (AC && AC.state === 'suspended') AC.resume(); return AC };
  addEventListener('pointerdown', ac, { capture: true }); addEventListener('keydown', ac, { capture: true });
  function noise(d, v, lp, at = 0, dist = 1) { const a = ac(); if (!a) return; const t = a.currentTime + at, n = a.sampleRate * d | 0, b = a.createBuffer(1, n, a.sampleRate), c = b.getChannelData(0); for (let i = 0; i < n; i++)c[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
    const s = a.createBufferSource(); s.buffer = b; const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(lp, t); f.frequency.exponentialRampToValueAtTime(200, t + d); const g = a.createGain(); g.gain.value = v / dist; s.connect(f).connect(g).connect(a.destination); s.start(t) }
  function tone(f, d, v, type = 'sine', f2) { const a = ac(); if (!a) return; const t = a.currentTime, o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(a.destination); o.start(t); o.stop(t + d + .05) }
  let siren = null;
  const sfx = {
    shot() { noise(.35, .9, 6000); tone(110, .18, .5, 'sine', 40) }, far(d) { noise(.3, .6, 2500, 0, Math.max(1, d / 15)) }, click() { tone(1800, .03, .15, 'square') },
    reload() { tone(700, .05, .12, 'square'); setTimeout(() => tone(400, .06, .12, 'square'), 700); setTimeout(() => tone(900, .05, .15, 'square'), 1300) },
    ping() { tone(1200, .12, .08, 'triangle', 900) }, hurt() { tone(160, .2, .3, 'sawtooth', 80) }, news() { tone(988, .1, .12, 'square'); setTimeout(() => tone(740, .18, .12, 'square'), 120) },
    siren(on) { const a = ac(); if (!a) return; if (on && !siren) { const o = a.createOscillator(), l = a.createOscillator(), lg = a.createGain(), g = a.createGain(); o.type = 'triangle'; o.frequency.value = 800; l.frequency.value = .55; lg.gain.value = 260; l.connect(lg).connect(o.frequency); g.gain.value = .035; o.connect(g).connect(a.destination); o.start(); l.start(); siren = { o, l, g } }
      if (!on && siren) { siren.g.gain.setTargetAtTime(0, a.currentTime, .3); const s = siren; setTimeout(() => { s.o.stop(); s.l.stop() }, 900); siren = null } }
  };
  ctx.sfx = sfx; ctx.noise = noise; ctx.tone = tone;

  /* ===== הנשק: מודל, ירי, אפקטים ===== */
  const gun = new THREE.Group(), metal = new THREE.MeshStandardMaterial({ color: 0x2a2d33, metalness: .85, roughness: .35 }), grip = new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: .7 });
  const slide = new THREE.Mesh(new THREE.BoxGeometry(.045, .05, .22), metal); slide.position.set(0, .03, -.06); gun.add(slide);
  const gr = new THREE.Mesh(new THREE.BoxGeometry(.04, .12, .055), grip); gr.position.set(0, -.04, .02); gr.rotation.x = -.25; gun.add(gr);
  const tg = new THREE.Mesh(new THREE.TorusGeometry(.022, .005, 6, 12, Math.PI), metal); tg.position.set(0, -.01, -.035); tg.rotation.z = Math.PI; tg.rotation.y = Math.PI / 2; gun.add(tg);
  const hand = new THREE.Mesh(new THREE.BoxGeometry(.075, .07, .09), new THREE.MeshStandardMaterial({ color: 0xd9a37c, roughness: .8 })); hand.position.set(0, -.05, .04); gun.add(hand);
  const sleeve = new THREE.Mesh(new THREE.BoxGeometry(.09, .09, .3), new THREE.MeshStandardMaterial({ color: 0x1f2a44, roughness: .9 })); sleeve.position.set(0, -.06, .23); gun.add(sleeve);
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: radial('#fff6c0', '#ff9a20'), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); flash.scale.set(.16, .16, .16); flash.position.set(0, .03, -.2); flash.visible = false; gun.add(flash);
  const flight = new THREE.PointLight(0xffb050, 0, 8, 2); flight.position.set(0, .03, -.25); gun.add(flight);
  gun.traverse(o => { if (o.isMesh) { o.renderOrder = 999 } });
  ctx.camera.add(gun); gun.visible = false;
  const HIP = new THREE.Vector3(.2, -.19, -.55), AIM = new THREE.Vector3(0, -.075, -.46), DOWN = new THREE.Vector3(.2, -.6, -.5);
  const sight = new THREE.Mesh(new THREE.BoxGeometry(.008, .012, .01), metal); sight.position.set(0, .061, -.16); gun.add(sight); const rear = new THREE.Mesh(new THREE.BoxGeometry(.03, .012, .01), metal); rear.position.set(0, .061, .04); gun.add(rear);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(.009, .009, .03, 10).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x0c0c0e, metalness: .9, roughness: .25 })); barrel.position.set(0, .03, -.18); gun.add(barrel);
  let draw = 0, aim = 0, kick = 0, cool = 0, reloading = 0, aiming = false;
  PS.rMag ??= 0; PS.rReserve ??= 0;
  const W = () => PS.equip?.weapon === 'rifle' && PS.inv?.rifle ? 'rifle' : 'pistol';
  const ammo = { get mag() { return W() === 'rifle' ? PS.rMag : PS.mag }, set mag(v) { if (W() === 'rifle') PS.rMag = v; else PS.mag = v }, get res() { return W() === 'rifle' ? PS.rReserve : PS.reserve }, set res(v) { if (W() === 'rifle') PS.rReserve = v; else PS.reserve = v }, get cap() { return W() === 'rifle' ? 30 : 12 } };
  const fpRifle = rifleModel(); fpRifle.scale.setScalar(.9); fpRifle.position.set(0, -.02, -.25); fpRifle.visible = false; gun.add(fpRifle);
  ctx.combatEquip = () => { const r = W() === 'rifle'; fpRifle.visible = r; [slide, gr, tg].forEach(o => o.visible = !r); flash.position.z = r ? -.62 : -.2 };
  function setArmed(v) {
    if (v && ctx.REAL) { ctx.say('כשמשחקים חבר/ת כנסת אמיתי/ת, הנשק לא זמין במשחק'); return }
    if (v && ctx.hero?.car) { ctx.say('קודם לצאת מהרכב'); return }
    if (v && ctx.mode !== 'world') { ctx.say('הנשק נשאר בכספת בארץ'); return }
    if (v && PS.gunUntil > H()) { ctx.say(`הנשק הוחרם במשטרה · עוד ${Math.ceil(PS.gunUntil - H())} שעות`); return }
    PS.armed = v; if (!v) aiming = false; ctx.say(v ? 'הנשק שלוף · Q לנרתיק' : 'הנשק בנרתיק');
  }
  ctx.holster = () => { PS.armed = false; aiming = false };
  const ray = new THREE.Raycaster(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), FX = [];
  function radial(a, b) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, a); g.addColorStop(.35, b); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t }
  const DUST = radial('rgba(200,190,170,.9)', 'rgba(150,140,120,.5)'), holeMat = new THREE.MeshBasicMaterial({ map: radial('rgba(10,10,10,1)', 'rgba(30,30,30,.7)'), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
  const holes = [];
  function impact(p, n, soft) {
    // ניצוצות
    const N = 16, g = new THREE.BufferGeometry(), pos = new Float32Array(N * 3), vel = []; for (let i = 0; i < N; i++) { pos.set([p.x, p.y, p.z], i * 3); const v = new THREE.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize().add(n.clone().multiplyScalar(1.2)).normalize().multiplyScalar(3 + Math.random() * 5); vel.push(v) }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: soft ? 0xd8cfc0 : 0xffc860, size: soft ? .08 : .05, transparent: true, blending: soft ? THREE.NormalBlending : THREE.AdditiveBlending, depthWrite: false })); ctx.scene.add(pts);
    FX.push({ o: pts, t: 0, life: .55, up(dt, f) { const a = g.attributes.position; for (let i = 0; i < N; i++) { vel[i].y -= 9.8 * dt; a.setXYZ(i, a.getX(i) + vel[i].x * dt, a.getY(i) + vel[i].y * dt, a.getZ(i) + vel[i].z * dt) } a.needsUpdate = true; pts.material.opacity = 1 - f } });
    // ענן אבק
    const d = new THREE.Sprite(new THREE.SpriteMaterial({ map: DUST, transparent: true, depthWrite: false, opacity: .8 })); d.position.copy(p).addScaledVector(n, .1); d.scale.setScalar(.3); ctx.scene.add(d);
    FX.push({ o: d, t: 0, life: .9, up(dt, f) { d.scale.setScalar(.3 + f * 1.6); d.material.opacity = .8 * (1 - f); d.position.y += dt * .4 } });
  }
  function hole(p, n, parent) { if (!parent) return; const m = new THREE.Mesh(new THREE.CircleGeometry(.07, 10), holeMat); m.position.copy(p).addScaledVector(n, .02); m.lookAt(tmp.copy(p).add(n)); ctx.scene.add(m); holes.push(m); if (holes.length > 40) ctx.scene.remove(holes.shift()) }
  function tracer(a, b, color = 0xfff0a0) { const g = new THREE.BufferGeometry().setFromPoints([a, b]), l = new THREE.Line(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false })); ctx.scene.add(l); FX.push({ o: l, t: 0, life: .08, up(dt, f) { l.material.opacity = .9 * (1 - f) } }) }
  function targets() { const C = ctx.city, out = []; if (ctx.mode === 'world') { out.push(...C.crowd.meshes(), ...C.solid, ...ctx.terrainMeshes()); cops.forEach(o => { if (o.st !== 'down') o.p.g.traverse(m => { if (m.isMesh) out.push(m) }) }); cars.forEach(c => c.v.traverse(m => { if (m.isMesh) out.push(m) })); C.traffic.list.forEach(c => c.v.traverse(m => { if (m.isMesh) out.push(m) })); (C.parked || []).forEach(c => c.v.traverse(m => { if (m.isMesh) out.push(m) })) } return out }
  /* ===== קליעים: מהירות סופית, נפילה בכבידה, בדיקת פגיעה לאורך המסלול בכל פריים ===== */
  const bullets = [], BGEO = new THREE.CylinderGeometry(.014, .014, .9, 4).rotateX(Math.PI / 2);
  const BM = new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false }), BC = new THREE.MeshBasicMaterial({ color: 0x9fd0ff, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false });
  function shoot(from, dir, speed, owner) { const m = new THREE.Mesh(BGEO, owner === 'cop' ? BC : BM); m.position.copy(from); ctx.scene.add(m); bullets.push({ m, p: from.clone(), v: dir.clone().multiplyScalar(speed), t: 0, owner }) }
  const rec = { p: 0, y: 0, vp: 0, vy: 0 }; ctx.recoil = rec;   // רתע פרוצדורלי: קפיץ-בולם על זווית המצלמה
  function fire() {
    if (!PS.armed || reloading > 0 || cool > 0 || ctx.mode !== 'world' || ctx.hero?.car) return;
    if (ammo.mag <= 0 && ammo.res > 0) { reload(); return }
    if (ammo.mag <= 0) { sfx.click(); ctx.say(ammo.res > 0 ? 'אין כדורים במחסנית · R לטעינה' : 'נגמרה התחמושת · אפשר לקנות בנשקייה'); cool = .25; return }
    const R = W() === 'rifle'; ammo.mag--; PS.shots++; cool = R ? .1 : .2; kick = 1; sfx.shot(); if (R) noise(.25, .5, 3000); flash.visible = true; flash.material.rotation = Math.random() * 6; flight.intensity = 8; setTimeout(() => { flash.visible = false; flight.intensity = 0 }, 55);
    const rk = R ? 1.35 : 1; rec.vp += ((aiming ? 1.05 : 1.55) + Math.random() * .45) * rk; rec.vy += (Math.random() - .5) * (aiming ? .8 : 1.4) * rk; ctx.P.pitch += (aiming ? .004 : .008) * rk;
    // נקודת הכיוון: הקרן מהמצלמה דרך מרכז המסך; הקליע יוצא מקנה האקדח אל הנקודה הזו
    const spread = aiming ? .0025 : .014; ray.setFromCamera(new THREE.Vector2((Math.random() - .5) * spread, (Math.random() - .5) * spread), ctx.camera); ray.far = 500;
    const hits = ray.intersectObjects(targets(), false), aimPt = hits.length ? hits[0].point : ray.ray.at(300, new THREE.Vector3());
    const muzzle = ctx.hero?.tp() ? ctx.hero.muzzle() : flash.getWorldPosition(new THREE.Vector3());
    if (ctx.hero?.tp()) { const mf = new THREE.Sprite(flash.material); mf.scale.setScalar(.35); mf.position.copy(muzzle); ctx.scene.add(mf); FX.push({ o: mf, t: 0, life: .05, up() { } }) }
    shoot(muzzle, aimPt.clone().sub(muzzle).normalize(), R ? 880 : 420, 'hero');
    const inRange = ctx.city.range && Math.hypot(ctx.P.x - ctx.city.range.x, ctx.P.z - ctx.city.range.z) < ctx.city.range.r; if (!inRange) incident('shot');
  }
  function onHit(h, dir) {
    const n = h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld) : dir.clone().negate();
    const person = h.object.userData.person, tgt = !!h.object.userData.target, cop = person && person.cop;
    impact(h.point, n, !!person); if (!person) hole(h.point, n, h.object);
    if (tgt) { h.object.rotation.z += .4; ctx.say('🎯 פגיעה במטרה') }
    const imp = dir.clone().multiplyScalar(5).add(new THREE.Vector3(0, 1.2, 0));
    if (person && !cop) { if (ctx.city.crowd.hit(person, imp, h.point)) incident('civ') }
    else if (cop) { if (cop.st !== 'down') { cop.st = 'down'; cop.dt = 0; cop.p.hit(imp, h.point, (x, z) => ctx.ground(x, z) + groundOff(x, z)); incident('cop') } }
  }
  function updateBullets(dt) {
    let T = null;
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i]; b.t += dt; const prev = b.p.clone(); b.v.y -= 9.8 * dt; b.p.addScaledVector(b.v, dt); const seg = b.p.clone().sub(prev), len = seg.length(), dir = seg.clone().divideScalar(len || 1);
      let dead = b.t > 2;
      if (b.owner === 'hero') { T = T || targets(); ray.set(prev, dir); ray.far = len; const h = ray.intersectObjects(T, false)[0]; if (h) { onHit(h, dir); dead = true } }
      else { // קליע של שוטר: בדיקה מול הקפסולה של הדמות שלכם, ועצירה בקירות
        const P = ctx.P, fy = P.y - 1.7, cx = P.x, cz = P.z; let hit = false;
        for (let k = 0; k <= 6; k++) { const q = prev.clone().addScaledVector(seg, k / 6); if (Math.hypot(q.x - cx, q.z - cz) < .42 && q.y > fy && q.y < fy + 1.85) { hit = true; break } }
        if (hit && !ctx.hero?.car) { hurt(13); impact(b.p, dir.clone().negate(), true); dead = true }
        else { ray.set(prev, dir); ray.far = len; const h = ray.intersectObjects(ctx.city.solid, false)[0]; if (h) { impact(h.point, h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld) : dir.clone().negate(), false); dead = true } }
      }
      b.m.position.copy(b.p); b.m.lookAt(b.p.clone().add(b.v));
      if (dead) { ctx.scene.remove(b.m); bullets.splice(i, 1) }
    }
  }
  function reload() { if (!PS.armed || reloading > 0 || ammo.mag >= ammo.cap || ammo.res <= 0) return; reloading = W() === 'rifle' ? 2.1 : 1.5; sfx.reload() }

  /* ===== אירוע: השלכות מיידיות ופוליטיות ===== */
  let shotsInIncident = 0, seen = 99;
  function isPublic() { const P = ctx.P; return Math.hypot(P.x - ctx.CITY.x, P.z - ctx.CITY.z) < 560 || Math.hypot(P.x - ctx.AIR.x, P.z - ctx.AIR.z) < 650 || ctx.city.crowd.near(P.x, P.z, 120) > 0 || cops.some(o => o.st !== 'down' && Math.hypot(o.x - P.x, o.z - P.z) < 140) }
  function incident(kind) {
    const P = ctx.P; if (kind === 'shot' && !isPublic()) return;   // ירי בשטח פתוח בלי עדים
    ctx.city.crowd.panic(P.x, P.z, 170); ctx.city.panicT = 25;
    const newInc = H() - PS.lastIncident > 1 || PS.wanted === 0; PS.lastIncident = H();
    if (kind === 'shot') { shotsInIncident = newInc ? 1 : shotsInIncident + 1; const w = Math.min(3, 1 + Math.floor((shotsInIncident - 1) / 5)); if (w > PS.wanted) raise(w); if (newInc) { change(-10); news('shot'); PS.incidents++ } else change(-1.2) }
    if (kind === 'civ') { raise(Math.min(5, PS.wanted + 2)); change(-22); news('civ'); PS.incidents++ }
    if (kind === 'cop') { raise(Math.min(5, Math.max(3, PS.wanted + 2))); change(-18); news('cop'); PS.incidents++ }
    PS.banUntil = Math.max(PS.banUntil, H() + 24); seen = 0; save();
  }
  function raise(w) { const before = PS.wanted; PS.wanted = Math.max(PS.wanted, Math.min(5, w)); if (PS.wanted >= 3 && before < 3) news('chase'); if (PS.wanted > before) { sfx.ping(); ctx.say('★'.repeat(PS.wanted) + ' רמת המבוקשות עלתה') } }
  function change(d) {
    PS.support = Math.max(0, Math.min(100, PS.support + d));
    if (d < 0 && PS.immunity && PS.support < 35 && !pend.imm) { pend.imm = 1; setTimeout(() => { pend.imm = 0; if (PS.immunity && PS.support < 35) { PS.immunity = false; news('immunity'); save() } }, 6000) }
    if (d < 0 && !PS.impeached && PS.support < 15 && !pend.imp) { pend.imp = 1; setTimeout(() => { pend.imp = 0; if (!PS.impeached && PS.support < 15) { PS.impeached = true; PS.immunity = false; news('impeach'); save() } }, 11000) }
    save();
  }
  const pend = {}; ctx.changeSupport = change;
  ctx.crime = kind => { if (kind === 'civ' || kind === 'cop') return incident(kind); if (!isPublic()) return; ctx.city.crowd.panic(ctx.P.x, ctx.P.z, 60); raise(kind === 'copcar' ? Math.max(2, PS.wanted + 1) : Math.max(1, PS.wanted)); change(kind === 'copcar' ? -10 : -6); news(kind === 'copcar' ? 'גניבת ניידת: {name} נמלט/ה ברכב משטרתי' : 'חטיפת רכב {where}: החשוד הוא {name}'); PS.incidents++; PS.lastIncident = H(); PS.banUntil = Math.max(PS.banUntil, H() + 24); seen = 0; save() };

  /* ===== משטרה ===== */
  const cops = [], cars = [];
  const COP = { shirt: 0x1f3c88, pants: 0x18223a, cap: 0x101624, vest: 0xd8e81c };
  function want() { return [0, 2, 4, 6, 8, 10][PS.wanted] }
  function spawnCop(x, z) { const gA = (a, b) => ctx.ground(a, b) + groundOff(a, b); const p = ctx.assets?.police ? new SkinCop(ctx.assets.police, gA) : new Person(COP); p.groundAt = gA; p.cop = null; const o = { p, x, z, st: 'chase', cool: 1 + Math.random() * 2, dt: 0 }; p.cop = o; p.g.traverse(m => { if (m.isMesh) m.userData.person = p }); ctx.scene.add(p.g); cops.push(o); place(o) }
  function place(o) { o.p.g.position.set(o.x, ctx.ground(o.x, o.z) + groundOff(o.x, o.z), o.z) }
  function groundOff(x, z) { return Math.hypot(x - ctx.CITY.x, z - ctx.CITY.z) < 330 ? .3 : 0 }
  function spawnSpot(dmin, dmax) { const P = ctx.P; for (let k = 0; k < 20; k++) { const a = Math.random() * Math.PI * 2, d = dmin + Math.random() * (dmax - dmin), x = P.x + Math.cos(a) * d, z = P.z + Math.sin(a) * d; if (ctx.ground(x, z) > .5 && !ctx.blocked(x, z)) return [x, z] } return [P.x + dmin, P.z] }
  function spawnCar() { const [x, z] = spawnSpot(170, 230), v = vehicle('police'); ctx.scene.add(v); cars.push({ v, x, z, st: 'drive', t: 0, sp: 17 }) }
  let spawnT = 0, arrestP = 0, seenNews = 0;
  function updatePolice(dt) {
    const P = ctx.P, active = PS.wanted > 0 && ctx.mode === 'world';
    if (active) { spawnT -= dt; const alive = cops.filter(o => o.st === 'chase').length;
      if (spawnT <= 0 && alive < want()) { spawnT = 2.2; if (PS.wanted >= 2 && cars.filter(c => c.st !== 'gone').length < Math.ceil(PS.wanted / 2)) spawnCar(); else { const [x, z] = spawnSpot(60, 110); spawnCop(x, z) } } }
    sfx.siren(active && (cars.length > 0 || PS.wanted >= 2));
    let near = 99, inReach = 0;
    for (const c of cars) {
      if (c.st === 'drive') { const dx = P.x - c.x, dz = P.z - c.z, d = Math.hypot(dx, dz); if (d < 16 || !active) { c.st = 'park'; if (active) for (let k = 0; k < 2; k++)spawnCop(c.x + (k ? 2.5 : -2.5), c.z + 1.5) } else { const nx = c.x + dx / d * c.sp * dt, nz = c.z + dz / d * c.sp * dt; if (!ctx.blocked(nx, nz)) { c.x = nx; c.z = nz } else { c.x += dz / d * c.sp * dt; c.z -= dx / d * c.sp * dt } c.v.rotation.y = Math.atan2(dx, dz) } }
      c.v.position.set(c.x, ctx.ground(c.x, c.z) + groundOff(c.x, c.z), c.z); c.t += dt; const on = (c.t * 4 | 0) % 2; c.v.userData.bar[0].material.emissiveIntensity = on ? 3 : .2; c.v.userData.bar[1].material.emissiveIntensity = on ? .2 : 3;
    }
    for (const o of cops) {
      if (o.st === 'down') { o.p.pose(0, dt); o.dt += dt; if (o.dt > 8) { o.p.opacity = Math.max(0, 1 - (o.dt - 8) / 2) } if (o.dt > 10) o.gone = true; continue }
      const dx = P.x - o.x, dz = P.z - o.z, d = Math.hypot(dx, dz) || 1; near = Math.min(near, d);
      if (o.st === 'leave' || !active) { o.st = 'leave'; o.dt += dt; o.x -= dx / d * 4 * dt; o.z -= dz / d * 4 * dt; o.p.g.rotation.y = Math.atan2(-dx, -dz); o.p.pose(4, dt); place(o); if (o.dt > 6) o.gone = true; continue }
      const sp = PS.wanted >= 3 ? 6.2 : 5.6;
      if (d > 2.4) { const nx = o.x + dx / d * sp * dt, nz = o.z + dz / d * sp * dt; if (!ctx.blocked(nx, nz)) { o.x = nx; o.z = nz } else if (!ctx.blocked(o.x + dz / d * sp * dt, o.z - dx / d * sp * dt)) { o.x += dz / d * sp * dt; o.z -= dx / d * sp * dt } else { o.x -= dz / d * sp * dt; o.z += dx / d * sp * dt } o.p.pose(sp, dt) } else { inReach++; o.p.pose(0, dt) }
      o.p.g.rotation.y = Math.atan2(dx, dz); o.p.raise = false; if (PS.wanted < 3) o.p.aim = 0; place(o);
      o.cool -= dt;
      if (PS.wanted >= 3 && d < 50 && d > 3 && o.cool <= 0 && !P.fly) { o.cool = 1.2 + Math.random() * 1.4; o.p.aim = 1; const a = new THREE.Vector3(o.x, o.p.g.position.y + 1.4, o.z), b = new THREE.Vector3(P.x, P.y - .6, P.z); sfx.far(d);
        shoot(a, b.sub(a).normalize().add(new THREE.Vector3((Math.random() - .5) * .05, (Math.random() - .5) * .04, (Math.random() - .5) * .05)).normalize(), 380, 'cop') }
    }
    for (const o of cops.filter(o => o.gone)) { ctx.scene.remove(o.p.g); cops.splice(cops.indexOf(o), 1) }
    if (!active) for (const c of cars) { c.t += dt; if (c.t > 8) { ctx.scene.remove(c.v); c.st = 'gone' } }
    for (let i = cars.length - 1; i >= 0; i--)if (cars[i].st === 'gone') cars.splice(i, 1);
    // מעצר: שוטר צמוד אליכם
    if (active && inReach > 0) { arrestP += dt * (.22 + .12 * inReach) * (PS.armed ? .8 : 1.2) } else arrestP = Math.max(0, arrestP - dt * .35);
    $('#arr').hidden = arrestP <= 0; $('#arr u').style.width = Math.min(100, arrestP * 100) + '%';
    if (arrestP >= 1) arrest('caught');
    // ירידה ברמת המבוקשות כשאף שוטר לא רואה אתכם
    if (active) { seen = near < 90 ? 0 : seen + dt; if (seen > (PS.equip?.sunglasses ? 12 : 20)) { seen = 0; PS.wanted--; ctx.say(PS.wanted ? '★'.repeat(PS.wanted) + ' המשטרה מאבדת את העקבות' : 'המשטרה הפסיקה לחפש אתכם'); save() } }
  }
  function hurt(n) { PS.health -= n; sfx.hurt(); $('#hitv').style.boxShadow = 'inset 0 0 160px 50px rgba(200,0,30,.55)'; setTimeout(() => $('#hitv').style.boxShadow = '', 250); if (PS.health <= 0 && !PS.arrestLock) { PS.health = 0; ctx.hero?.forceExit(); ctx.hero?.die(new THREE.Vector3((Math.random() - .5) * 3, 2, (Math.random() - .5) * 3)); PS.arrestLock = true; setTimeout(() => { PS.arrestLock = false; arrest('down') }, 2600) } }
  ctx.hurt = hurt; ctx.cops = cops; ctx.raiseWanted = () => raise(PS.wanted + 1);
  function clearPolice() { cops.forEach(o => ctx.scene.remove(o.p.g)); cops.length = 0; cars.forEach(c => ctx.scene.remove(c.v)); cars.length = 0; arrestP = 0; sfx.siren(false) }
  ctx.clearPolice = clearPolice;

  /* ===== מעצר, שחרור וסוף המשחק ===== */
  function arrest(how) {
    if (PS.arrestLock) return; PS.arrestLock = true; PS.armed = false; aiming = false; PS.arrests++; clearPolice(); ctx.hero?.forceExit(); if (ctx.hero?.dead) ctx.hero.revive();
    const lead = how === 'down' ? 'נוטרלתם ופוניתם לבית החולים, ומשם לחקירה.' : how === 'surrender' ? 'הסגרתם את עצמכם לשוטרים.' : 'השוטרים תפסו אתכם.';
    if (PS.immunity && !PS.impeached) {
      PS.wanted = 0; PS.health = 100; PS.banUntil = H() + 24; PS.gunUntil = H() + 12; change(-12); news('release'); save();
      modal(`<h1>נעצרתם</h1><p>${lead} בזכות החסינות הפרלמנטרית שוחררתם אחרי כמה שעות, אבל בתנאים: <b>צו עיכוב יציאה מהארץ ל-24 שעות</b> והנשק הוחרם ל-12 שעות.</p><p>עוד תקרית אחת, והכנסת עלולה להסיר את החסינות.</p>`, [['יוצאים מתחנת המשטרה', () => { const Q = ctx.city.policeHQ; ctx.P.x = Q.x; ctx.P.z = Q.z; ctx.P.y = ctx.ground(Q.x, Q.z) + 2; PS.arrestLock = false }]]);
    } else {
      news('jail'); PS.wanted = 0; save();
      const card = `<h1>נגמר המשחק: מעצר</h1><p>${lead} ${PS.impeached ? 'אחרי ההדחה מהכנסת' : 'אחרי שהחסינות הוסרה'} כבר אין מה שיגן עליכם. ${PS.name} נשלח/ה למעצר עד תום ההליכים.</p>
        <ul><li>תקריות: ${PS.incidents}</li><li>יריות: ${PS.shots}</li><li>מעצרים: ${PS.arrests}</li><li>תמיכה ציבורית בסוף: ${Math.round(PS.support)}%</li></ul>`;
      modal(card, [['מתחילים קריירה חדשה', () => { const nm = PS.name; Object.assign(PS, DEF, { name: nm }); save(); ctx.respawn(); PS.arrestLock = false }]], 'jail');
    }
  }
  function modal(html, buttons, cls = '') {
    document.exitPointerLock?.(); const m = $('#modal'); m.className = 'ov ' + cls; $('#mcard').innerHTML = html + `<div class="opts">${buttons.map((b, i) => `<button data-i="${i}" ${b[2] ? 'disabled' : ''}>${b[0]}${b[3] ? `<small>${b[3]}</small>` : ''}</button>`).join('')}</div>`; m.hidden = false; ctx.paused = true;
    m.querySelectorAll('[data-i]').forEach(el => el.onclick = () => { m.hidden = true; ctx.paused = false; buttons[+el.dataset.i][1]?.() }); m.querySelector('[data-i]')?.focus();
  }
  ctx.modal = modal;

  /* ===== נקודות פעולה: הכנסת, ביקורת דרכונים, שער עלייה (ובחו"ל: מהמודול של חו"ל) ===== */
  let cur = null;
  function trigs() { const m = ctx.missionTriggers ? ctx.missionTriggers() : []; return ctx.mode === 'abroad' ? (ctx.abroad?.triggers || []) : ctx.mode === 'world' ? [...m, ...(ctx.interiors ? ctx.interiors.triggers() : []), ...ctx.city.triggers] : [] }
  function interact() { if (!cur || ctx.paused) return; ACT[cur.id]?.(cur) }
  const ACT = {
    knesset() {
      if (!ctx.MK && !PS.impeached) { ctx.say('רק חברי כנסת נואמים במליאה. אתם מוזמנים לשבת ביציע'); return }
      if (ctx.missionEvent?.('knesset') && !PS.impeached && !PS.armed && PS.wanted === 0) return;
      if (PS.impeached) { ctx.say('⛔ הודחתם: הכניסה לכנסת נחסמה'); if (PS.armed) { raise(PS.wanted + 1); news('ניסיון כניסה לכנסת עם נשק שלוף: המאבטחים הזעיקו משטרה') } return }
      if (PS.armed) { ctx.say('אי אפשר להיכנס לכנסת עם נשק שלוף · Q לנרתיק'); return }
      if (PS.wanted > 0) { ctx.say('המאבטחים בשער מזהים אתכם: אתם מבוקשים'); raise(PS.wanted + 1); return }
      const ready = H() - PS.speechAt >= 2;
      modal(`<h1>מליאת הכנסת</h1><p>${PS.immunity ? '🛡️ החסינות שלכם בתוקף.' : '⚠️ החסינות הוסרה, אבל עדיין מותר לכם לנאום.'} התמיכה הציבורית שלכם: <b>${Math.round(PS.support)}%</b>.</p><p>נאום טוב במליאה יכול להחזיר קצת אמון של הציבור.</p>`,
        [['🎤 לנאום במליאה', () => { PS.speechAt = H(); const b = PS.equip?.suit === 'suit_black' ? 8 : 6; change(+b); news('speech'); ctx.say(`+${b}% תמיכה`) }, !ready, ready ? '+6% תמיכה' : 'אפשר שוב בעוד ' + Math.ceil(2 - (H() - PS.speechAt)) + ' שעות'], ['לצאת מהבניין']]);
    },
    passport() {
      if (PS.wanted > 0) { news('border'); raise(PS.wanted + 1); const [x, z] = spawnSpot(20, 40); spawnCop(x, z); spawnCop(x + 2, z + 1); ctx.say('🚨 הדרכון סומן! האבטחה בדרך'); return }
      if (PS.banned()) { news('border'); ctx.say(`🛂 צו עיכוב יציאה מהארץ בתוקף · עוד ${Math.ceil(PS.banUntil - H())} שעות`); return }
      if (PS.armed) { ctx.say('אי אפשר לעבור ביקורת עם נשק שלוף · Q לנרתיק'); return }
      ctx.say('🛂 הדרכון הדיפלומטי תקין · בחרו יעד על הגלובוס'); ctx.pickDestination((k, purpose) => board(k, purpose), () => ctx.say('חזרתם לטרמינל'));
    },
    gate() {
      if (!PS.boarding) { ctx.say('צריך לעבור קודם בביקורת הדרכונים'); return }
      if (PS.wanted > 0 || PS.banned()) { PS.boarding = null; ACT.passport(); return }
      const b = PS.boarding; PS.boarding = null; ctx.holster(); ctx.flight.takeoff(b.dest, b.purpose);
    }
  };
  function board(dest, purpose) { PS.boarding = { dest, purpose }; ctx.say(`הדרכון הוחתם ✓ · גשו לשער B4 (מאחורי הטרמינל)`) }
  ctx.addAction = (id, fn) => ACT[id] = fn;

  /* ===== קלט ===== */
  addEventListener('keydown', e => { if (ctx.paused || !ctx.started || e.target.tagName === 'INPUT') return;
    if (e.code === 'KeyQ' || e.code === 'Digit1') setArmed(!PS.armed); if (e.code === 'KeyR') reload(); if (e.code === 'KeyE') interact();
    if (e.code === 'KeyH' && PS.wanted > 0) { if (cops.some(o => o.st === 'chase' && Math.hypot(o.x - ctx.P.x, o.z - ctx.P.z) < 25)) arrest('surrender'); else ctx.say('אין שוטרים קרובים להסגיר את עצמכם אליהם') } });
  addEventListener('mousedown', e => { if (!ctx.locked() || ctx.paused || e.target !== ctx.canvas) return; if (e.button === 0) { fire(); if (W() === 'rifle') autoFire = true } if (e.button === 2 && PS.armed) aiming = true });
  addEventListener('mouseup', e => { if (e.button === 2) aiming = false; if (e.button === 0) autoFire = false });
  addEventListener('contextmenu', e => { if (ctx.started) e.preventDefault() });
  let autoFire = false;
  const tb = (id, f) => $(id).addEventListener('pointerdown', e => { e.preventDefault(); f() });
  tb('#tw', () => { setArmed(!PS.armed); $('#tw').textContent = PS.armed ? '🫳' : '🔫' }); tb('#tr', reload); tb('#te', interact); tb('#tc', () => ctx.hero?.toggleCar());
  $('#tf').addEventListener('pointerdown', e => { e.preventDefault(); autoFire = W() === 'rifle' || true; fire() }); ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => $('#tf').addEventListener(t, () => autoFire = false));

  /* ===== עדכון בכל פריים ===== */
  let recov = 0;
  function update(dt) {
    if (ctx.hero) ctx.hero.aiming = aiming && PS.armed; cool -= dt; if (autoFire && (W() === 'rifle' || ctx.TOUCH)) fire(); updateBullets(dt);
    rec.vp += (-170 * rec.p - 20 * rec.vp) * dt; rec.vy += (-170 * rec.y - 20 * rec.vy) * dt; rec.p += rec.vp * dt; rec.y += rec.vy * dt;
    if (reloading > 0) { reloading -= dt; if (reloading <= 0) { const need = ammo.cap - ammo.mag, take = Math.min(need, ammo.res); ammo.mag += take; ammo.res -= take } }
    // כלי נשק: שליפה, כיוון, רתע
    draw += ((PS.armed ? 1 : 0) - draw) * Math.min(1, dt * 10); aim += ((aiming ? 1 : 0) - aim) * Math.min(1, dt * 12); kick = Math.max(0, kick - dt * 9);
    gun.visible = draw > .02 && ctx.mode === 'world' && !(ctx.hero && ctx.hero.tp()) && !ctx.hero?.car; gun.position.copy(DOWN).lerp(HIP, draw).lerp(AIM, aim * draw); gun.position.z += kick * .05; gun.rotation.x = kick * .25 + (reloading > 0 ? Math.sin(reloading * 2) * .6 : 0); gun.rotation.y = -.16 * (1 - aim); gun.rotation.z = .05 * (1 - aim);
    if (ctx.mode === 'world' || ctx.mode === 'abroad') { const fov = (ctx.hero?.car ? 65 : ctx.hero?.fovWant || 65) - 23 * aim, cf = ctx.camera.fov; if (Math.abs(cf - fov) > .05) { ctx.camera.fov = cf + (fov - cf) * Math.min(1, dt * 9); ctx.camera.updateProjectionMatrix() } }
    for (let i = FX.length - 1; i >= 0; i--) { const f = FX[i]; f.t += dt; f.up(dt, Math.min(1, f.t / f.life)); if (f.t >= f.life) { ctx.scene.remove(f.o); f.o.geometry?.dispose?.(); FX.splice(i, 1) } }
    updatePolice(dt);
    if (PS.wanted === 0 && PS.health < 100) PS.health = Math.min(100, PS.health + dt * 6);
    // התאוששות איטית בתמיכה כשאין תקריות
    recov += dt; if (recov > 5) { recov = 0; if (H() - PS.lastIncident > 3 && PS.support < 60 && !PS.impeached) PS.support = Math.min(60, PS.support + .25) }
    // נקודת פעולה קרובה
    cur = null; for (const t of trigs()) if (Math.hypot(t.x - ctx.P.x, t.z - ctx.P.z) < t.r && !ctx.P.fly) { cur = t; break }
    const nc = !cur && ctx.hero && !ctx.hero.car && !ctx.P.fly && ctx.mode === 'world' ? ctx.hero.nearCar() : null;
    if (cur) set('prompt', `<kbd>${ctx.TOUCH ? '✋' : 'E'}</kbd>${cur.label}`, true); else if (nc) set('prompt', `<kbd>${ctx.TOUCH ? '🚗' : 'F'}</kbd>${nc.official ? 'לנסוע ברכב השרד' : ctx.REAL ? 'זה לא הרכב שלכם' : nc.police ? 'להשתלט על הניידת (עבירה!)' : nc.owned ? 'להיכנס לרכב' : 'לקחת את הרכב (עבירה!)'}`, true); else if (ctx.hero?.car) set('prompt', `<kbd>${ctx.TOUCH ? '🚗' : 'F'}</kbd>יציאה מהרכב · ${Math.round(Math.abs(ctx.hero.car.speed) * 3.6)} קמ״ש · הילוך ${ctx.hero.gear || 'N'} · ${Math.round((ctx.hero.rpm || 800) / 100) * 100} סל״ד`, true); else $('#prompt').hidden = true;
    if (ctx.TOUCH) $('#tc').hidden = !(nc || ctx.hero?.car);
    if (ctx.TOUCH) $('#te').hidden = !cur;
    hud();
  }
  hud(); setTimeout(() => ctx.combatEquip?.(), 0);
  return { update, PS, news, incident, clearPolice };
}
