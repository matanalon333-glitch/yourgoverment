/* משותף לשני המשחקים: חיבור לחדר אונליין, מסך כניסה, עזרים */
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[a[i], a[j]] = [a[j], a[i]] } return a };
const store = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v) } catch (e) { return d } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch (e) { } } };
const BOTN = ['בוט בן־גוריון', 'בוט גולדה', 'בוט בגין', 'בוט רבין', 'בוט שמיר', 'בוט פרס'];
const ONLINE_OK = location.protocol.startsWith('http') && !/claude\.ai|claudeusercontent/.test(location.host);

/* חיבור לחדר. המארח (המושב הנמוך) מריץ את המשחק ומפיץ מצב; השאר שולחים מהלכים */
class Net {
  constructor(code, name, on) {
    this.code = code; this.on = on; this.you = -1; this.host = -1; this.players = [];
    this.ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/api/room/' + code);
    this.ws.onopen = () => this.ws.send(JSON.stringify({ t: 'hello', name }));
    this.ws.onmessage = e => { const m = JSON.parse(e.data); if (m.t === 'roster') { this.you = m.you; this.host = m.host; this.players = m.players; on.roster && on.roster(m) } else if (m.t === 'msg') on.msg && on.msg(m.d, m.from) };
    this.ws.onclose = () => on.close && on.close();
    this.ws.onerror = () => on.error && on.error();
  }
  get isHost() { return this.you === this.host }
  send(d, to) { if (this.ws.readyState === 1) this.ws.send(JSON.stringify({ t: 'msg', d, to })) }
  close() { try { this.ws.close() } catch (e) { } }
}

/* מסך הכניסה: נגד המחשב / חדר עם חברים / יריב אקראי */
function lobby({ game, title, sub, min = 2, max = 4, start }) {
  const box = $('#lobby'), name0 = store.get('g-name', '');
  const render = (inner) => box.innerHTML = `<div class="lb"><h1>${title}</h1><p class="mute">${sub}</p>${inner}</div>`;
  const home = () => {
    render(`<label class="fl">השם שלכם<input id="nm" maxlength="20" value="${esc(name0)}" placeholder="למשל: דנה"></label>
    <div class="grid2"><button class="pri" id="bot">נגד המחשב</button><button class="pri" id="rand" ${ONLINE_OK ? '' : 'disabled'}>יריב אקראי אונליין</button>
    <button id="mk" ${ONLINE_OK ? '' : 'disabled'}>פתיחת חדר עם חברים</button><button id="jn" ${ONLINE_OK ? '' : 'disabled'}>כניסה עם קוד</button></div>
    ${ONLINE_OK ? '' : '<p class="small mute">משחק אונליין זמין באתר המשחק: yourgoverment.il-games.workers.dev</p>'}
    <a class="back" href="../">חזרה למשחק הראשי</a>`);
    const nm = () => { const v = $('#nm').value.trim() || 'שחקן'; store.set('g-name', v); return v };
    $('#bot').onclick = () => botSetup(nm());
    if (!ONLINE_OK) return;
    $('#mk').onclick = () => room(Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join(''), nm());
    $('#jn').onclick = () => { const c = prompt('הקוד שקיבלתם מהחבר/ה:'); if (c) room(c.trim().toUpperCase().replace(/[^A-Z0-9]/g, ''), nm()) };
    $('#rand').onclick = async () => {
      const n = nm(); render(`<p>מחפשים יריב…</p><button id="cx">ביטול</button>`); $('#cx').onclick = home;
      try { const r = await (await fetch('/api/match?game=' + game)).json(); room(r.code, n, true) } catch (e) { render(`<p class="warn">אין חיבור לשרת כרגע.</p><button id="cx">חזרה</button>`); $('#cx').onclick = home }
    };
  };
  const botSetup = (n) => {
    render(`<p>כמה יריבים?</p><div class="grid2">${[1, 2, 3].filter(k => k + 1 <= max).map(k => `<button class="pri" data-k="${k}">${k}</button>`).join('')}</div><button id="cx">חזרה</button>`);
    $$('[data-k]').forEach(b => b.onclick = () => { box.hidden = true; start({ players: [{ name: n, human: true }, ...BOTN.slice(0, +b.dataset.k).map(x => ({ name: x, bot: true }))], net: null, me: 0 }) });
    $('#cx').onclick = home;
  };
  const room = (code, n, quick) => {
    let started = false, waitT = null;
    const net = new Net(code, n, {
      roster: m => {
        if (started) return;
        const ps = m.players;
        render(`<p>קוד החדר: <b class="code">${code}</b></p><p class="small mute">${quick ? 'מחכים ליריב. אם אף אחד לא מגיע תוך דקה, אפשר לשחק נגד המחשב.' : 'שלחו את הקוד לחברים. כשכולם בפנים, המארח/ת מתחיל/ה.'}</p>
        <ul class="ros">${ps.map(p => `<li>${esc(p.name)}${p.seat === m.host ? ' · מארח/ת' : ''}${p.seat === m.you ? ' (אתם)' : ''}</li>`).join('')}</ul>
        ${m.you === m.host ? `<button class="pri" id="go" ${ps.length >= min ? '' : 'disabled'}>להתחיל (${ps.length} שחקנים)</button>${quick ? '<button id="vb">לשחק נגד המחשב במקום</button>' : ''}` : '<p>מחכים שהמארח/ת יתחיל/ה…</p>'}
        <button id="cx">יציאה</button>`);
        $('#cx').onclick = () => { net.close(); home() };
        if ($('#vb')) $('#vb').onclick = () => { net.close(); botSetup(n) };
        if ($('#go')) $('#go').onclick = () => { started = true; box.hidden = true; start({ players: ps.slice(0, max).map(p => ({ name: p.name, seat: p.seat, human: true })), net, me: 0 }) };
        if (quick && m.you === m.host && ps.length >= 2 && !started) { started = true; box.hidden = true; start({ players: ps.slice(0, max).map(p => ({ name: p.name, seat: p.seat, human: true })), net, me: 0 }) }
      },
      msg: (d) => { if (d.t === 'start' && !started) { started = true; box.hidden = true; start({ net, guest: true, init: d }) } else if (started && net.onGame) net.onGame(d) },
      close: () => { if (!started) render(`<p class="warn">החיבור נסגר.</p><button id="cx">חזרה</button>`), $('#cx').onclick = home; else net.onClose && net.onClose() },
      error: () => { }
    });
  };
  box.hidden = false; home();
}
function toast(t) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 2600) }

/* ===== צלילים (מסונתזים, בלי קבצים) ===== */
const SFX = (() => {
  let ac = null, on = store.get('g-snd', true);
  const ctx = () => { if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)() } catch (e) { } } if (ac && ac.state === 'suspended') ac.resume(); return ac };
  addEventListener('pointerdown', ctx, { capture: true }); addEventListener('keydown', ctx, { capture: true });
  const tone = (f, d, type = 'sine', v = .18, at = 0, f2) => { const a = ctx(); if (!a || !on) return; const t = a.currentTime + at, o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(g).connect(a.destination); o.start(t); o.stop(t + d + .02) };
  const noise = (d, v = .25, at = 0, hp = 1500, lp = 9000) => { const a = ctx(); if (!a || !on) return; const t = a.currentTime + at, n = Math.floor(a.sampleRate * d), b = a.createBuffer(1, n, a.sampleRate), ch = b.getChannelData(0); for (let i = 0; i < n; i++)ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.5); const s = a.createBufferSource(); s.buffer = b; const h = a.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = hp; const l = a.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = lp; const g = a.createGain(); g.gain.value = v; s.connect(h).connect(l).connect(g).connect(a.destination); s.start(t) };
  return {
    get on() { return on }, toggle() { on = !on; store.set('g-snd', on); return on },
    card() { noise(.09, .35, 0, 1800); tone(180, .06, 'triangle', .12, .05) },          // הנחת קלף: החלקה ונקישה
    swish() { noise(.16, .18, 0, 3000, 12000) },                                         // קלף עף
    draw() { noise(.12, .2, 0, 900, 5000); tone(330, .05, 'triangle', .06, .06) },
    turn() { tone(880, .12, 'sine', .22); tone(1320, .16, 'sine', .2, .13) },           // צפצוף: תורכם
    dice() { for (let i = 0; i < 7; i++) { noise(.035, .32, i * .06 + Math.random() * .02, 600, 6000); tone(220 + Math.random() * 300, .03, 'square', .04, i * .06) } },
    step() { tone(520, .05, 'triangle', .1) },
    coin() { tone(988, .08, 'square', .08); tone(1319, .22, 'square', .08, .08) },
    pay() { tone(660, .09, 'triangle', .12); tone(440, .16, 'triangle', .12, .09) },
    build() { tone(392, .08, 'square', .08); tone(523, .08, 'square', .08, .08); tone(784, .14, 'square', .08, .16) },
    bad() { tone(300, .25, 'sawtooth', .1, 0, 140) },
    siren() { for (let i = 0; i < 3; i++) { tone(700, .14, 'square', .07, i * .28, 950); tone(950, .14, 'square', .07, i * .28 + .14, 700) } },
    pop() { tone(600, .1, 'sine', .15, 0, 1200) },
    win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, .3, 'triangle', .16, i * .13)); tone(1047, .7, 'sine', .12, .55) }
  };
})();
/* כפתור השתקה */
addEventListener('DOMContentLoaded', () => { const b = document.createElement('button'); b.id = 'sndb'; b.setAttribute('aria-label', 'צלילים'); const s = () => b.textContent = SFX.on ? '🔊' : '🔇'; s(); b.onclick = () => { SFX.toggle(); s() }; document.body.appendChild(b) });

/* ===== עזרי אנימציה ===== */
const wait = ms => new Promise(r => setTimeout(r, ms));
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
// מעיף אלמנט (HTML) ממלבן למלבן
async function fly(html, from, to, ms = 480, cls = '') {
  if (!from || !to) return;
  const d = document.createElement('div'); d.className = 'flyer ' + cls; d.innerHTML = html; document.body.appendChild(d);
  const w = to.width || 80, h = to.height || 110;
  Object.assign(d.style, { width: w + 'px', height: h + 'px', left: from.left + from.width / 2 - w / 2 + 'px', top: from.top + from.height / 2 - h / 2 + 'px', transform: 'scale(.6) rotate(-12deg)', opacity: .2 });
  d.getBoundingClientRect();
  d.style.transition = `left ${ms}ms cubic-bezier(.2,.8,.3,1),top ${ms}ms cubic-bezier(.2,.8,.3,1),transform ${ms}ms ease,opacity ${ms / 3}ms`;
  Object.assign(d.style, { left: to.left + 'px', top: to.top + 'px', transform: 'scale(1) rotate(0deg)', opacity: 1 });
  await wait(REDUCED ? 60 : ms); return d;
}
// טקסט צף (למשל "‎-120₪")
function floatText(txt, rect, color = '#ffd23f') { if (!rect) return; const d = document.createElement('div'); d.className = 'floatt'; d.textContent = txt; d.style.color = color; d.style.left = rect.left + rect.width / 2 + 'px'; d.style.top = rect.top + rect.height / 2 + 'px'; document.body.appendChild(d); setTimeout(() => d.remove(), 1500) }
// באנר גדול לרגע
function banner(txt, cls = '') { const d = document.createElement('div'); d.className = 'banner ' + cls; d.textContent = txt; document.body.appendChild(d); setTimeout(() => d.remove(), 1400) }
// כיתוב: מה קורה עכשיו
function caption(html) { let c = $('#caption'); if (!c) { c = document.createElement('div'); c.id = 'caption'; c.setAttribute('aria-live', 'polite'); document.body.appendChild(c) } c.innerHTML = html; c.classList.remove('show'); c.getBoundingClientRect(); c.classList.add('show') }
function confetti() { if (REDUCED) return; const cs = ['#ffd23f', '#ff5d73', '#3ee0a1', '#7aa7ff', '#c18bff', '#fff']; for (let i = 0; i < 90; i++) { const d = document.createElement('i'); d.className = 'conf'; d.style.left = Math.random() * 100 + 'vw'; d.style.background = cs[i % cs.length]; d.style.animationDelay = Math.random() * .6 + 's'; d.style.animationDuration = 1.8 + Math.random() * 1.4 + 's'; d.style.setProperty('--dx', (Math.random() * 160 - 80) + 'px'); document.body.appendChild(d); setTimeout(() => d.remove(), 3800) } }
function buzz(p) { try { navigator.vibrate && navigator.vibrate(p) } catch (e) { } }
/* תור אנימציות: מצבים חדשים מוצגים לפי הסדר */
function animQueue(play) { let q = Promise.resolve(), n = 0; const f = (...a) => { n++; q = q.then(() => play(...a)).catch(e => console.error(e)).finally(() => n--); return q }; f.busy = () => n > 0; return f }

/* ===== תמונות של אנשים על הקלפים =====
   התמונות נטענות מהתיקייה photos/ לפי שם האדם, בלי גרשיים: למשל photos/ישראל כץ.jpg
   אם אין תמונה, מוצגים ראשי התיבות בצבע המפלגה. */
const photoFile = n => 'photos/' + encodeURIComponent(String(n).replace(/["'׳״`]/g, '').replace(/\s+/g, ' ').trim()) + '.jpg';
const initials = n => { const w = String(n).replace(/\(.*?\)/g, '').replace(/["'׳״]/g, '').trim().split(/[\s-]+/).filter(Boolean); return (w[0] ? w[0][0] : '') + (w.length > 1 ? w[w.length - 1][0] : '') };
/* photos/list.json: רשימת שמות הקבצים שיש (בלי .jpg). רק להם נטענת תמונה, כדי לא לבקש מאות קבצים שאינם */
let PHOTOS = new Set(); try { fetch('photos/list.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : []).then(a => { PHOTOS = new Set((a || []).map(x => String(x).replace(/\.jpg$/i, ''))) }).catch(() => { }) } catch (e) { }
const photoKey = n => String(n).replace(/["'׳״`]/g, '').replace(/\s+/g, ' ').trim();
function faceHTML(n, col, cls = '') { return `<span class="face ${cls}" style="--fc:${col || '#7a84a8'}" aria-hidden="true"><span class="ini">${esc(initials(n))}</span>${PHOTOS.has(photoKey(n)) ? `<img src="${photoFile(n)}" alt="" loading="lazy" onerror="this.remove()">` : ''}</span>` }
