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
