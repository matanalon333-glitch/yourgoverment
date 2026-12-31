/* דיאלוגים ומשימות דינמיות. ראש הלשכה (דמות בדיונית) מציע משימות לפי המצב: תמיכה, מבוקשות, תפקיד */
import * as THREE from 'three';
import { Person } from './life.js';

const $ = s => document.querySelector(s);
export function initMissions(ctx) {
  const css = document.createElement('style'); css.textContent = `
#dlg{position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:25;width:min(640px,94vw);background:rgba(10,16,40,.94);border:1px solid var(--line);border-radius:18px;padding:14px 16px;box-shadow:0 14px 40px #000a}
#dlg .who{display:flex;align-items:center;gap:10px;font-weight:700;color:var(--acc);margin-bottom:6px}#dlg .who i{font-style:normal;font-size:26px}
#dlg .tx{font-size:1.06em;line-height:1.6;min-height:3.2em}#dlg .ch{display:grid;gap:7px;margin-top:10px}#dlg .ch button{justify-content:flex-start;border-radius:12px;text-align:start}#dlg .ch button kbd{background:#fff2;border-radius:5px;padding:0 6px;font-family:inherit}
#mis{position:fixed;top:12px;left:50%;transform:translateX(-50%);margin-top:40px;z-index:10;background:var(--glass);border:1px solid var(--acc);border-radius:12px;padding:6px 14px;font-weight:700;max-width:min(520px,80vw);text-align:center;pointer-events:none;font-size:.92em}
#mis small{display:block;color:var(--mute);font-weight:400}
@media (max-width:560px){#mis{margin-top:84px}}`;
  document.head.appendChild(css);
  const el = document.createElement('div'); el.innerHTML = `<div id="dlg" hidden role="dialog" aria-live="polite"><div class="who"><i id="dav"></i><span id="dwho"></span></div><div class="tx" id="dtx"></div><div class="ch" id="dch"></div></div><div id="mis" hidden></div>`;
  document.body.appendChild(el);

  /* ===== דיאלוג: טקסט נכתב בהדרגה, בחירות במקשים 1-3 ===== */
  let D = null;
  function say(who, av, text, choices = [['המשך']]) {
    return new Promise(res => {
      document.exitPointerLock?.(); ctx.paused = true; $('#dlg').hidden = false; $('#dwho').textContent = who; $('#dav').textContent = av; const tx = $('#dtx'); tx.textContent = ''; let i = 0;
      const ch = $('#dch'); ch.innerHTML = ''; D = { res, choices, typing: true };
      const show = () => { D.typing = false; tx.textContent = text; ch.innerHTML = choices.map((c, k) => `<button data-k="${k}"><kbd>${k + 1}</kbd> ${c[0]}</button>`).join(''); ch.querySelectorAll('button').forEach(b => b.onclick = () => pick(+b.dataset.k)); ch.querySelector('button')?.focus() };
      const tick = () => { if (!D || !D.typing) return; i += 2; tx.textContent = text.slice(0, i); if (i >= text.length) show(); else setTimeout(tick, 16) }; tick(); D.show = show;
    });
  }
  function pick(k) { if (!D) return; if (D.typing) { D.show(); return } const c = D.choices[k]; if (!c) return; const r = D.res; D = null; $('#dlg').hidden = true; ctx.paused = false; c[1]?.(); r(k) }
  addEventListener('keydown', e => { if (!D) return; if (/^Digit[1-4]$/.test(e.code)) { pick(+e.code.slice(5) - 1); e.preventDefault() } else if ((e.code === 'Space' || e.code === 'Enter') && D.typing) { D.show(); e.preventDefault() } }, true);
  ctx.dialog = say;

  /* ===== דמויות למשימות: עומדות במקום עם סימן מעל הראש ===== */
  const npcs = [];
  function npc(x, z, look, label, id) {
    const p = new Person(look); p.groundAt = (a, b) => ctx.ground(a, b) + ctx.surf(a, b); p.g.position.set(x, p.groundAt(x, z), z); ctx.scene.add(p.g);
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(32, 32, 28, 0, 7); g.fill(); g.fillStyle = '#14163a'; g.font = '900 44px Heebo, Arial'; g.textAlign = 'center'; g.fillText('!', 32, 48);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false })); s.scale.setScalar(.6); s.position.y = 2.5; p.g.add(s);
    const o = { p, x, z, id, label, mark: s }; npcs.push(o); return o;
  }
  function clearNpcs() { npcs.forEach(o => ctx.scene.remove(o.p.g)); npcs.length = 0 }
  // עמוד אור שמסמן את היעד מרחוק
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 200, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: .22, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false })); beam.visible = false; ctx.scene.add(beam);

  /* ===== מחולל משימות ===== */
  const AIDE = ['מאיה, ראש הלשכה', '📱'];
  const PS = ctx.PS, Hh = () => ctx.gameHours;
  let M = null, nextAt = 6, done = ctx.ls.get('olam-missions', 0);
  const REP = [{ shirt: 0x8a2be2, pants: 0x222222 }, { shirt: 0xeeeeee, pants: 0x3a4a6b }];
  function pickMission() {
    const C = ctx.CITY, c = ctx.city, opts = [];
    if (PS.support < 42) opts.push('apology');
    if (!PS.impeached && ctx.MK) opts.push('vote', 'vote');
    opts.push('press', 'field', 'field');
    if (!PS.banned() && PS.wanted === 0) opts.push('abroad');
    const k = opts[Math.random() * opts.length | 0];
    if (k === 'vote') return { k, title: 'הצבעה חשובה במליאה', desc: 'להגיע לכנסת ולהצביע', goal: { x: c.knessetDoor.x, z: c.knessetDoor.z + 1, r: 5 }, until: Hh() + 4, intro: `יש הצבעה על חוק התקציב בעוד כמה שעות. הקואליציה צריכה כל קול. תגיעו לכנסת?` };
    if (k === 'press') { const a = Math.random() * 6.28, x = C.x + 30 + Math.cos(a) * 8, z = C.z + 30 + Math.sin(a) * 8; return { k, title: 'ראיון ברחוב', desc: 'כתבת מחכה לכם בכיכר', npc: [x, z, REP[0], 'ראיון לכתבת'], goal: { x, z, r: 4 }, intro: 'כתבת של חדשות הערב רוצה ראיון קצר על המצב. היא מחכה בכיכר המרכזית.' } }
    if (k === 'field') { let x, z; for (let t = 0; t < 40; t++) { const a = Math.random() * 6.28, d = 650 + Math.random() * 700; x = C.x + Math.cos(a) * d; z = C.z + Math.sin(a) * d; const h = ctx.height(x, z); if (h > 4 && h < 150) break } return { k, title: 'סיור בשטח', desc: 'תושבים מחכים לכם מחוץ לעיר. כדאי לנסוע ברכב השרד', npc: [x, z, { shirt: 0x6b8e23, pants: 0x5b4a3a }, 'שיחה עם התושבים'], goal: { x, z, r: 4 }, intro: 'ראש המועצה האזורית ביקש שתבואו לשמוע את התושבים. זה מחוץ לעיר, אז קחו את רכב השרד שחונה ליד הכיכר.' } }
    if (k === 'abroad') return { k, title: 'שליחות דיפלומטית', desc: 'לטוס לשליחות ולהשתתף בפגישה', goal: { x: c.triggers.find(t => t.id === 'passport').x, z: c.triggers.find(t => t.id === 'passport').z, r: 4 }, intro: 'משרד החוץ מבקש שתצטרפו לשליחות. תיסעו לנתב״ג, תעברו ביקורת ותבחרו "שליחות דיפלומטית".' };
    const x = c.policeHQ.x + 8, z = c.policeHQ.z - 6; return { k: 'apology', title: 'מסיבת עיתונאים', desc: 'להשיב לביקורת מול המצלמות', npc: [x, z, REP[1], 'מסיבת עיתונאים'], goal: { x, z, r: 4 }, intro: 'הסקרים לא טובים. כדאי לכנס מסיבת עיתונאים ולענות על הביקורת. הכתבים מחכים ליד תחנת המשטרה.' };
  }
  async function offer() {
    if (M || ctx.mode !== 'world' || PS.wanted > 0 || ctx.paused || ctx.hero?.car) { nextAt = Hh() + .3; return }
    const m = pickMission(); ctx.sfx?.ping();
    await say(...AIDE, m.intro, [['כן, אני על זה', () => start(m)], ['לא עכשיו', () => { nextAt = Hh() + 1.2 }]]);
  }
  function start(m) { M = m; if (m.npc) npc(m.npc[0], m.npc[1], m.npc[2], m.npc[3], 'mnpc'); beam.visible = true; beam.position.set(m.goal.x, ctx.ground(m.goal.x, m.goal.z) + 100, m.goal.z); ctx.say('משימה חדשה: ' + m.title) }
  function finish(gain, line) { done++; ctx.ls.set('olam-missions', done); if (gain) ctx.changeSupport(gain); ctx.addMoney?.(600 + Math.round(Math.random() * 6) * 100, 'תגמול על המשימה'); ctx.news(line); clearNpcs(); beam.visible = false; M = null; nextAt = Hh() + .8; ctx.say(`✅ המשימה הושלמה${gain ? ` · ${gain > 0 ? '+' : ''}${gain}% תמיכה` : ''}`) }
  function fail(why) { ctx.say('❌ ' + why); clearNpcs(); beam.visible = false; M = null; nextAt = Hh() + 1 }
  async function talk() {
    const nm = PS.name;
    if (M.k === 'press') await say('נועה, כתבת חדשות', '🎤', `${nm}, הציבור רוצה לדעת: מה הממשלה עושה נגד יוקר המחיה?`, [
      ['"אנחנו עובדים על תוכנית מפורטת, עם מספרים"', () => finish(3, `ראיון ענייני של ${nm} על יוקר המחיה`)],
      ['"האשמה כולה באופוזיציה!"', () => { const g = Math.random() < .5 ? 5 : -3; finish(g, g > 0 ? `${nm} תוקף/ת את האופוזיציה, והבסיס מריע` : `ביקורת על ${nm} אחרי ראיון מתלהם`) }],
      ['"אין לי תגובה כרגע"', () => finish(-1, `${nm} סירב/ה להגיב לשאלות על יוקר המחיה`)]]);
    else if (M.k === 'field') await say('אבי, ראש המועצה', '🧑‍🌾', 'תודה שבאתם עד לכאן. הכביש לישוב שלנו מסוכן, ואנחנו מחכים לתקציב כבר שלוש שנים.', [
      ['"אני מבטיח/ה להעלות את זה בוועדה השבוע"', () => finish(4, `${nm} ביקר/ה בפריפריה והבטיח/ה לקדם תקציב לכביש`)],
      ['"נעשה צילום משותף, ואחר כך נדבר"', () => finish(1, `${nm} ביקר/ה בפריפריה. התושבים: "רק צילום"`)]]);
    else if (M.k === 'apology') await say('כתבים במסיבת העיתונאים', '📸', `${nm}, איך אתם מגיבים לביקורת הציבורית נגדכם?`, [
      ['"טעיתי, ואני לוקח/ת אחריות מלאה"', () => finish(6, `${nm} התנצל/ה במסיבת עיתונאים`)],
      ['"זה קמפיין של התקשורת נגדי"', () => finish(Math.random() < .4 ? 3 : -2, `${nm} תוקף/ת את התקשורת במסיבת עיתונאים`)]]);
  }
  async function vote() {
    const nm = PS.name;
    await say('יו״ר הכנסת', '🏛️', 'חברי הכנסת, אנחנו עוברים להצבעה על חוק התקציב בקריאה שלישית. כיצד תצביעו?', [
      ['בעד, עם הקואליציה', () => finish(3, `חוק התקציב עבר. ${nm} הצביע/ה עם הקואליציה`)],
      ['נגד: "החוק פוגע במעמד הביניים"', () => finish(Math.random() < .5 ? 4 : -2, `מרד בקואליציה: ${nm} הצביע/ה נגד התקציב`)],
      ['להימנע', () => finish(0, `${nm} נמנע/ה בהצבעה על התקציב`)]]);
  }
  ctx.missionEvent = ev => { if (!M) return; if (ev === 'knesset' && M.k === 'vote') { vote(); return true } if (ev === 'meet' && M.k === 'abroad') { finish(4, `${PS.name} השלים/ה שליחות דיפלומטית`); return false } };
  ctx.addAction('mnpc', () => talk());
  ctx.missionTriggers = () => npcs.map(o => ({ id: o.id, x: o.x, z: o.z, r: 3.5, label: o.label }));
  ctx.missionLog = () => M ? say(...AIDE, `המשימה שלך: ${M.title}. ${M.desc}.`, [['הבנתי'], ['לבטל את המשימה', () => fail('המשימה בוטלה')]]) : say(...AIDE, 'אין כרגע משימה פתוחה. אתקשר כשיהיה משהו.', [['תודה']]);
  addEventListener('keydown', e => { if (e.code === 'KeyJ' && ctx.started && !ctx.paused && !D) ctx.missionLog() });
  return {
    update(dt) {
      if (!ctx.started || ctx.mode === 'globe' || ctx.mode === 'takeoff') { $('#mis').hidden = true; return }
      if (!M && Hh() > nextAt) offer();
      for (const o of npcs) { o.p.pose(0, dt); o.mark.position.y = 2.5 + Math.sin(ctx.t * 3) * .12; o.p.g.rotation.y = Math.atan2(ctx.P.x - o.x, ctx.P.z - o.z) }
      if (M) {
        if (M.until && Hh() > M.until) { fail('איחרתם להצבעה'); ctx.changeSupport(-2); return }
        if (M.k === 'abroad' && ctx.mode === 'abroad') { $('#mis').innerHTML = `🎯 ${M.title}<small>מצאו את מקום הפגישה הדיפלומטית</small>`; $('#mis').hidden = false; beam.visible = false; return }
        beam.visible = ctx.mode === 'world'; beam.material.opacity = .16 + Math.sin(ctx.t * 2) * .06;
        const d = Math.hypot(M.goal.x - ctx.P.x, M.goal.z - ctx.P.z), left = M.until ? ` · נותרו ${Math.max(0, M.until - Hh()).toFixed(1)} שעות` : '';
        $('#mis').innerHTML = `🎯 ${M.title} · ${d > 1000 ? (d / 1000).toFixed(1) + ' ק״מ' : Math.round(d) + ' מ׳'}<small>${M.desc}${left} · J לפרטים</small>`; $('#mis').hidden = false;
      } else $('#mis').hidden = true;
    },
    clear() { clearNpcs(); beam.visible = false; M = null }
  };
}
