/* מצב העולם: הרחובות משתנים לפי הקריירה שלכם במשחק הראשי ולפי מה שאתם עושים כאן.
   הפגנות או עצרות תמיכה ליד הכנסת, מסכי ענק עם הפנים שלכם וכותרות מתחלפות, רמת שיטור ואבטחה,
   מחירים ומלאי בחנויות לפי מצב הכלכלה, ותגובות של אזרחים כשאתם עוברים לידם (מחיאות כפיים או קריאות בוז) */
import * as THREE from 'three';
import { Person, sign, mat } from './life.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function bubbleTex(text, bg, fg = '#fff') {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
  g.font = '700 54px Heebo, Arial, sans-serif'; const w = Math.min(500, g.measureText(text).width + 60);
  g.fillStyle = bg; g.beginPath(); g.roundRect((512 - w) / 2, 10, w, 92, 46); g.fill();
  g.beginPath(); g.moveTo(236, 100); g.lineTo(256, 124); g.lineTo(276, 100); g.fill();
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText(text, 256, 58, 470);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function bubble(text, bg, fg) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubbleTex(text, bg, fg), depthTest: false, transparent: true })); s.scale.set(2.6, .65, 1); s.renderOrder = 20; return s }

export function initWorldState(ctx) {
  const W = ctx.WHO || {}, PS = ctx.PS, root = new THREE.Group(); ctx.scene.add(root);
  const st = Object.assign({ sec: 50, econ: 50, soc: 50, intl: 50, rel: 50 }, W.st || {});
  const short = String(W.name || 'אתם').replace(/^ח[״"]כ\s*/, '');
  const color = '#' + new THREE.Color(W.color || '#1f4fbf').getHexString();
  // דרגה בקריירה: מועמד/ת, ח״כ, יו״ר ועדה, שר/ה, ראש/ת ממשלה
  const rn = String(W.role || '');
  const id = W.roleId, tier = id === 'pm' ? 4 : /^(def|fin|for|jus|edu|hea|eco|int|wel|hou|rel|abs|tra)$/.test(id) ? 3 : /^(com|ocom|dep|oppl)$/.test(id) ? 2 : W.mk ? 1 : 0;
  const RANKS = ['מועמד/ת', W.inGov ? 'ח״כ בקואליציה' : 'ח״כ', id === 'oppl' ? 'ראש/ת האופוזיציה' : id === 'dep' ? 'סגן/ית שר' : 'יו״ר ועדה', rn && tier === 3 ? rn : 'שר/ה בממשלה', 'ראש/ת הממשלה'];
  const WS = { tier, rank: RANKS[tier], econ: st.econ, sec: st.sec, approval: .5, mood: 'calm', headlines: [] };

  /* ===== מחירים ומלאי לפי הכלכלה ===== */
  WS.mult = () => clamp(1 + (50 - WS.econ) / 90, .82, 1.55);
  ctx.priceOf = it => it.p ? Math.round(it.p * WS.mult() / 10) * 10 : 0;
  ctx.inStock = it => !(WS.econ < 30 && it.cat === 'c' && it.id !== 'car_sedan') && !(WS.econ < 22 && it.cat === 's' && it.p > 3000);
  ctx.econNote = () => { const m = Math.round((WS.mult() - 1) * 100); return m > 3 ? `📈 המצב הכלכלי במדינה (מדד ${Math.round(WS.econ)}) העלה את המחירים ב-${m}%.${WS.econ < 30 ? ' חלק מהמוצרים אזלו.' : ''}` : m < -3 ? `📉 הכלכלה במצב טוב (מדד ${Math.round(WS.econ)}): המחירים זולים ב-${-m}%.` : '' };

  /* ===== כותרות למסכים ===== */
  const base = [];
  W.laws?.slice().reverse().forEach(l => base.push(`עבר בכנסת: ${l.t}`));
  if (WS.econ < 42) base.push('יוקר המחיה: המחירים בסופר שוב עלו'); else if (WS.econ > 60) base.push('נתוני הצמיחה הפתיעו לטובה');
  if (WS.sec < 40) base.push('כוננות מוגברת: יותר שוטרים ברחובות'); else if (WS.sec > 65) base.push('שקט ביטחוני: ירידה בכוננות');
  if (W.stab != null && W.inGov) base.push(W.stab < 35 ? 'הקואליציה מתנדנדת: האם הממשלה תשרוד?' : 'הקואליציה יציבה לעת עתה');
  base.push(`${short}: ${RANKS[tier]}${W.party ? ' · ' + W.party : ''}`);
  WS.headlines = base;
  ctx.onNews = t => { WS.headlines.unshift(t); WS.headlines.length = Math.min(WS.headlines.length, 14); hl = 0; drawScreens() };

  /* ===== מסכי ענק ===== */
  const screens = []; let hl = 0, hlT = 0;
  function drawScreen(sc) {
    const c = sc.c, g = c.getContext('2d'), w = c.width, h = c.height, ap = Math.round(WS.approval * 100);
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#060a1c'); gr.addColorStop(1, color); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    // דיוקן: הדמות שלכם במשחק (צללית בצבע המפלגה, לא תמונה של אדם אמיתי)
    const ax = w - 190, ay = 205; g.fillStyle = '#ffffff18'; g.beginPath(); g.arc(ax, ay, 150, 0, Math.PI * 2); g.fill();
    g.save(); g.beginPath(); g.arc(ax, ay, 150, 0, Math.PI * 2); g.clip();
    g.fillStyle = '#1b2033'; g.beginPath(); g.ellipse(ax, ay + 190, 150, 120, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#f2f2f2'; g.beginPath(); g.moveTo(ax - 40, ay + 80); g.lineTo(ax + 40, ay + 80); g.lineTo(ax, ay + 160); g.fill();
    g.fillStyle = color; g.beginPath(); g.moveTo(ax - 12, ay + 86); g.lineTo(ax + 12, ay + 86); g.lineTo(ax + 8, ay + 170); g.lineTo(ax - 8, ay + 170); g.fill();
    g.fillStyle = '#d9b08a'; g.beginPath(); g.ellipse(ax, ay - 10, 62, 76, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#2a211b'; g.beginPath(); g.ellipse(ax, ay - 62, 64, 34, 0, Math.PI, 0); g.fill(); g.restore();
    g.direction = 'rtl'; g.textAlign = 'right'; g.fillStyle = '#fff'; g.font = '700 84px "Secular One", Heebo, Arial'; g.fillText(short, w - 370, 140, w - 420);
    g.font = '700 42px Heebo, Arial'; g.fillStyle = '#ffd23f'; g.fillText(RANKS[tier] + (W.party ? ' · ' + W.party : ''), w - 370, 205, w - 420);
    g.fillStyle = '#ffffff30'; g.fillRect(40, 250, w - 450, 26); g.fillStyle = ap < 45 ? '#ff5d73' : ap > 62 ? '#7be08a' : '#ffd23f'; g.fillRect(40 + (w - 450) * (1 - ap / 100), 250, (w - 450) * ap / 100, 26);
    g.fillStyle = '#fff'; g.font = '700 36px Heebo, Arial'; g.fillText(`סקר: ${ap}% מרוצים`, w - 370, 320);
    g.fillStyle = '#c8102e'; g.fillRect(0, h - 120, w, 120); g.fillStyle = '#fff'; g.fillRect(w - 190, h - 120, 190, 120);
    g.fillStyle = '#c8102e'; g.font = '700 48px Heebo, Arial'; g.textAlign = 'center'; g.fillText('מבזק', w - 95, h - 45);
    g.fillStyle = '#fff'; g.textAlign = 'right'; g.font = '700 46px Heebo, Arial'; g.fillText(WS.headlines[(hl + sc.k) % WS.headlines.length] || '', w - 220, h - 45, w - 260);
    sc.t.needsUpdate = true;
  }
  function drawScreens() { screens.forEach(drawScreen) }
  function buildScreens() {
    screens.length = 0; const C = ctx.city, cx = ctx.CITY.x, cz = ctx.CITY.z;
    const cand = (C.buildings || []).filter(b => b.type === 'lobby' && b.h >= 17 && Math.max(Math.abs(b.door.nx), Math.abs(b.door.nz)) > 0).sort((a, b) => Math.hypot(a.x - cx, a.z - cz) - Math.hypot(b.x - cx, b.z - cz)).slice(0, 3);
    cand.forEach((b, k) => {
      const c = document.createElement('canvas'); c.width = 1024; c.height = 560; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      const sw = Math.min(14, (b.door.nx ? b.d : b.w) * .8), sh = sw * 560 / 1024, y = b.H + .3 + Math.min(b.h - sh / 2 - 1, 7 + sh / 2);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: .85, roughness: .4 }));
      const fr = new THREE.Mesh(new THREE.BoxGeometry(sw + .5, sh + .5, .3), mat(0x111111, { metalness: .6, roughness: .4 }));
      const ang = Math.atan2(b.door.nx, b.door.nz), ox = b.door.nx * .35, oz = b.door.nz * .35;
      fr.position.set(b.door.x + b.door.nx * .15, y, b.door.z + b.door.nz * .15); fr.rotation.y = ang; m.position.set(b.door.x + ox, y, b.door.z + oz); m.rotation.y = ang; root.add(fr, m);
      screens.push({ c, t, k, m });
    });
    drawScreens();
  }

  /* ===== הפגנה / עצרת, שוטרים ומאבטחים ===== */
  let gather = [], cops = [], guards = [], chant = null, chantI = 0, chantT = 0, gGroup = null;
  const hg = (x, z) => ctx.height(x, z) + .3;
  function clearGather() { if (gGroup) root.remove(gGroup); gather = []; cops = []; chant = null; gGroup = null }
  function buildGather() {
    clearGather(); const D = ctx.city.knessetDoor; if (!D) return; gGroup = new THREE.Group(); root.add(gGroup);
    const ap = WS.approval, mood = WS.mood, rnd = Math.random;
    const law = W.laws?.length ? W.laws[W.laws.length - 1].t : '';
    const P_TXT = [`${short} הביתה!`, 'בושה!', law ? `לא ל${law}`.slice(0, 22) : 'די לשחיתות', 'הציבור לא שוכח', 'דמוקרטיה!', 'לא בשמנו'];
    const R_TXT = [`${short} 💙`, 'כולנו איתך!', W.party ? String(W.party).slice(0, 16) : 'קדימה', 'ממשיכים קדימה', tier >= 3 ? 'עוד קדנציה!' : `${short} לממשלה!`, 'גאים בך'];
    if (mood !== 'calm') {
      const n = Math.round(clamp(mood === 'protest' ? 8 + (0.45 - ap) * 40 : 8 + (ap - .62) * 40, 8, 20)), txt = mood === 'protest' ? P_TXT : R_TXT;
      for (let i = 0; i < n; i++) {
        const p = new Person({}, rnd), x = D.x + (rnd() - .5) * 22, z = D.z + 15 + rnd() * 8; p.groundAt = hg; p.g.position.set(x, hg(x, z), z); p.g.rotation.y = Math.PI + (rnd() - .5) * .6;
        if (i % 2 === 0) { const s = sign([txt[(i / 2) % txt.length]], 1.6, .8, mood === 'protest' ? { bg: '#111', fg: '#ff4d5e', size: 70 } : { bg: '#fff', fg: color, size: 70 }); s.position.set(0, 2.55, .25); p.g.add(s);
          const st = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, 1.1), mat(0x8a6a44)); st.position.set(0, 1.95, .24); p.g.add(st) }
        p.ph = rnd() * 6; gGroup.add(p.g); gather.push(p);
      }
      chant = bubble(txt[0], mood === 'protest' ? '#c8102e' : color); chant.position.set(D.x, hg(D.x, D.z + 19) + 4.2, D.z + 19); chant.scale.set(5, 1.25, 1); gGroup.add(chant);
      WS.chants = mood === 'protest' ? [`${short} הביתה!`, 'בו-שה! בו-שה!', 'הציבור דורש תשובות'] : [`${short}! ${short}!`, 'כולנו איתך!', 'עוד ארבע שנים!'];
    }
    // שוטרים ומחסומים מול הכנסת: יותר כשהמצב הביטחוני מתוח, כשיש הפגנה, וכשהדרגה שלכם גבוהה
    const nc = Math.round(clamp(1 + (60 - WS.sec) / 18 + (mood === 'protest' ? 4 : mood === 'rally' ? 1 : 0) + tier * .6, 1, 10));
    for (let i = 0; i < nc; i++) {
      const x = D.x + (i - (nc - 1) / 2) * 2.6, z = D.z + 11.5; const p = new Person({ shirt: 0x2a4f8f, pants: 0x1b2233, tie: 0x1b2233, vest: 0x1f2a3a }, rnd); p.groundAt = hg; p.g.position.set(x, hg(x, z), z); p.g.rotation.y = 0; gGroup.add(p.g); cops.push(p);
    }
    if (mood === 'protest' || nc > 4) { const bw = nc * 2.6 + 4, bar = new THREE.Group();
      for (let x = -bw / 2; x <= bw / 2; x += 2.2) { const b = new THREE.Mesh(new THREE.BoxGeometry(2, .9, .12), new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: .6 })); b.position.set(x, .45, 0); bar.add(b); const s = new THREE.Mesh(new THREE.BoxGeometry(2.02, .2, .13), mat(0xd62828)); s.position.set(x, .62, 0); bar.add(s) }
      bar.position.set(D.x, hg(D.x, D.z + 13), D.z + 13); gGroup.add(bar) }
    WS.police = nc;
  }
  function buildGuards() {
    guards.forEach(g => root.remove(g.p.g)); guards = [];
    if (tier < 3 && id !== 'oppl') return; // מאבטחים צמודים לשרים, לראש האופוזיציה ולראש הממשלה
    for (let i = 0; i < (tier === 4 ? 3 : 2); i++) { const p = new Person({ suit: true, shirt: 0x0c0d12, pants: 0x0c0d12, tie: 0x0c0d12, shoes: 0x050505 }); p.groundAt = hg; root.add(p.g); guards.push({ p, side: [-1.9, 1.9, 0][i], back: i === 2 ? -2.8 : -.4, x: ctx.P.x, z: ctx.P.z }) }
  }

  /* ===== תגובות של אזרחים ===== */
  const reacts = []; let rT = 0;
  function react(ag) {
    const P = ctx.P, recog = (W.mk ? .85 : .45) * (PS.equip?.acc === 'sunglasses' || PS.inv?.sunglasses ? .5 : 1);
    ag.rx = ctx.t + 45; if (Math.random() > recog) return;
    const cheer = Math.random() < WS.approval, txt = cheer ? ['👏 כל הכבוד!', 'אנחנו איתך!', `${short}!`, 'תמשיכו ככה!'] : ['בוז!', 'בושה!', 'לך הביתה!', 'שקרנים!'];
    const s = bubble(txt[Math.random() * txt.length | 0], cheer ? '#1e7a3c' : '#a3122a'); s.position.set(ag.x, hg(ag.x, ag.z) + 2.4, ag.z); root.add(s); reacts.push({ s, ag, t: 2.4 });
    ag.wait = 2; ag.p.g.rotation.y = Math.atan2(P.x - ag.x, P.z - ag.z); ag.p.raise = cheer;
    const d = Math.hypot(P.x - ag.x, P.z - ag.z), v = .3 / Math.max(1, d / 3);
    if (cheer) { for (let k = 0; k < 4; k++) setTimeout(() => ctx.noise?.(.05, v, 3500), k * 180) } else ctx.tone?.(150, .8, v * .25, 'sawtooth', 105);
  }

  /* ===== חישוב המצב ===== */
  function recompute(first) {
    WS.approval = clamp((W.cred ?? .5) * .5 + PS.support / 100 * .5 - (PS.wanted ? .08 * PS.wanted : 0), 0, 1);
    const mood = PS.impeached || WS.approval < .45 ? 'protest' : WS.approval > .62 ? 'rally' : 'calm';
    const pill = document.getElementById('wsp'); if (pill) pill.textContent = `${RANKS[tier]} · ${mood === 'protest' ? '📢 הפגנה מול הכנסת' : mood === 'rally' ? '🎉 עצרת תמיכה' : '🏙️ שקט ברחובות'}`;
    if (mood !== WS.mood || first) { const was = WS.mood; WS.mood = mood; buildGather(); if (!first && ctx.started) ctx.news?.(mood === 'protest' ? `${short}: מפגינים מתאספים מול הכנסת` : mood === 'rally' ? `עצרת תמיכה ב${short} מול הכנסת` : `הרחובות נרגעו סביב הכנסת`); }
    drawScreens();
  }
  { const hud = document.getElementById('hud'); if (hud && !document.getElementById('wsp')) { const d = document.createElement('div'); d.className = 'pill'; d.id = 'wsp'; d.style.cssText = 'position:fixed;top:64px;left:12px;z-index:10;font-size:.85em;pointer-events:none'; document.body.appendChild(d) } }

  WS.rebuild = () => { root.clear(); screens.length = 0; reacts.length = 0; buildScreens(); WS.mood = null; recompute(true); buildGuards() };
  { const b0 = ctx.city.build; ctx.city.build = (...a) => { b0(...a); WS.rebuild() } }
  WS.rebuild();

  let cT = 0;
  WS.update = dt => {
    root.visible = ctx.mode === 'world'; if (!root.visible) return;
    const P = ctx.P, inside = !!ctx.inside;
    if ((cT += dt) > 4) { cT = 0; recompute(false) }
    if ((hlT += dt) > 7) { hlT = 0; hl++; drawScreens() }
    const D = ctx.city.knessetDoor, near = D && Math.hypot(P.x - D.x, P.z - D.z) < 160;
    if (near) {
      gather.forEach(p => { p.ph += dt; p.raise = Math.sin(p.ph * 2.2) > .1; p.pose(0, dt) }); cops.forEach(p => p.pose(0, dt));
      if (chant && (chantT += dt) > 2.4) { chantT = 0; chantI++; const t = WS.chants[chantI % WS.chants.length]; chant.material.map.dispose(); chant.material.map = bubbleTex(t, WS.mood === 'protest' ? '#c8102e' : color); chant.material.needsUpdate = true;
        const d = Math.hypot(P.x - D.x, P.z - D.z - 19); if (d < 70 && !inside) { const v = .5 / Math.max(1, d / 8); if (WS.mood === 'rally') for (let k = 0; k < 6; k++) setTimeout(() => ctx.noise?.(.06, v, 3000), k * 150 + Math.random() * 40); else { ctx.tone?.(170, .9, v * .2, 'sawtooth', 120); setTimeout(() => ctx.tone?.(150, .9, v * .2, 'sawtooth', 110), 700) } } }
    }
    // מאבטחים: הולכים אחריכם ברחוב (לא בתוך רכב או בניין)
    const yaw = P.yaw, fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    guards.forEach(g => { const show = !ctx.hero?.car && !inside && !P.fly; g.p.g.visible = show; if (!show) { g.x = P.x; g.z = P.z; return }
      const tx = P.x - fx * g.back + rx * g.side, tz = P.z - fz * g.back + rz * g.side, dx = tx - g.x, dz = tz - g.z, d = Math.hypot(dx, dz);
      if (d > 40) { g.x = tx; g.z = tz } const sp = d > .4 ? Math.min(7, d * 2.2) : 0; if (sp) { g.x += dx / d * sp * dt; g.z += dz / d * sp * dt; g.p.g.rotation.y = Math.atan2(dx, dz) } else g.p.g.rotation.y = Math.atan2(fx, fz);
      g.p.g.position.set(g.x, hg(g.x, g.z), g.z); g.p.pose(sp, dt); const c = ctx.camera.position; if (Math.hypot(c.x - g.x, c.z - g.z) < 2.2) g.p.g.visible = false });
    // תגובות אזרחים כשעוברים לידם
    if ((rT += dt) > .3 && !inside && !P.fly) { rT = 0; const r = ctx.hero?.car ? 7 : 4.5; ctx.city.crowd?.each(ag => { if ((ag.rx || 0) < ctx.t && ag.st === 'walk' && Math.hypot(ag.x - P.x, ag.z - P.z) < r) react(ag) }) }
    for (const b of reacts.slice()) { b.t -= dt; b.s.position.y += dt * .25; b.s.material.opacity = Math.min(1, b.t * 2); if (b.t <= 0) { root.remove(b.s); b.s.material.map.dispose(); b.ag.p.raise = false; reacts.splice(reacts.indexOf(b), 1) } }
  };
  return WS;
}
