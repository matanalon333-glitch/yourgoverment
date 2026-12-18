/* ארנק משותף לכל המשחקים: מטבעות, קלפים באלבום ובונוס יומי.
   נשמר בדפדפן (localStorage) תחת yg-wallet, כך שהמשחק הראשי, הדראפט והגלגל רואים אותו דבר. */
(function () {
  const K = 'yg-wallet', WELCOME = 300, DAILY = 30, STREAK7 = 50;
  const ALIAS = { 'אברהם בייגה שוחט': 'אברהם שוחט', 'חיים יוסף צדוק': 'חיים צדוק', 'אהרן ידלין': 'אהרון ידלין', 'יולי יואל אדלשטיין': 'יולי אדלשטיין', 'משה חיים שפירא': 'חיים משה שפירא', 'ישראל ישעיהו שרעבי': 'ישראל ישעיהו' };
  const norm = n => String(n).replace(/\(.*?\)/g, '').replace(/["'׳״`]/g, '').replace(/[-–]/g, ' ').replace(/\s+/g, ' ').trim();
  const key = n => { const k = norm(n); return ALIAS[k] || k };
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') };
  const load = () => { try { const v = JSON.parse(localStorage.getItem(K)); if (v && typeof v === 'object') return v } catch (e) { } return null };
  let W = load();
  const save = () => { try { localStorage.setItem(K, JSON.stringify(W)) } catch (e) { } listeners.forEach(f => { try { f(W) } catch (e) { } }) };
  const listeners = [];
  let fresh = false;
  if (!W) { W = { c: WELCOME, own: {}, pity: 0, spins: 0, last: null, streak: 0, day: { d: null, draft: 0 }, once: {} }; fresh = true; try { localStorage.setItem(K, JSON.stringify(W)) } catch (e) { } }
  W.own = W.own || {}; W.once = W.once || {}; W.skins = W.skins || {}; W.day = W.day || { d: null, draft: 0 };

  /* הודעה קטנה למטה: "+30 🪙 בונוס יומי" */
  function css() {
    if (document.getElementById('wl-css')) return;
    const s = document.createElement('style'); s.id = 'wl-css';
    s.textContent = '.wl-t{position:fixed;left:50%;bottom:calc(18px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:9999;display:flex;align-items:center;gap:8px;background:#14163a;color:#fff;border:2px solid #ffd23f;border-radius:999px;padding:8px 16px;font:700 15px Heebo,system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.4);animation:wlin .35s ease-out}.wl-t b{color:#ffd23f;font-size:17px}@keyframes wlin{from{opacity:0;transform:translate(-50%,16px)}to{opacity:1;transform:translate(-50%,0)}}@media (prefers-reduced-motion:reduce){.wl-t{animation:none}}';
    (document.head || document.documentElement).appendChild(s);
  }
  let tq = Promise.resolve();
  function toast(n, why) {
    tq = tq.then(() => new Promise(r => {
      const go = () => { css(); const t = document.createElement('div'); t.className = 'wl-t'; t.setAttribute('role', 'status'); t.innerHTML = '<b>' + (n > 0 ? '+' : '') + n + ' 🪙</b><span></span>'; t.querySelector('span').textContent = why || ''; document.body.appendChild(t); setTimeout(() => { t.remove(); r() }, 2300) };
      document.body ? go() : addEventListener('DOMContentLoaded', go);
    }));
  }

  const api = {
    get coins() { return W.c | 0 },
    get spins() { return W.spins | 0 },
    get pity() { return W.pity | 0 },
    set pity(v) { W.pity = v; save() },
    key,
    add(n, why, quiet) { n = Math.round(n); if (!n) return 0; W.c = Math.max(0, (W.c | 0) + n); save(); if (!quiet) toast(n, why); return n },
    spend(n) { if ((W.c | 0) < n) return false; W.c -= n; W.spins = (W.spins | 0) + 1; save(); return true },
    has(name) { return !!W.own[key(name)] },
    give(name) { const k = key(name); const isNew = !W.own[k]; W.own[k] = (W.own[k] || 0) + 1; save(); return isNew },
    count() { return Object.keys(W.own).length },
    owned() { return Object.assign({}, W.own) },
    /* פרס חד-פעמי (למשל על הישגים שהושגו לפני שהיו מטבעות) */
    once(id, n, why) { if (W.once[id]) return 0; W.once[id] = today(); save(); return n > 0 ? api.add(n, why) : 0 },
    /* מטבעות מהדראפט: עד 150 ביום */
    earnDraft(n, why) { const d = today(); if (W.day.d !== d) W.day = { d, draft: 0 }; const left = Math.max(0, 150 - W.day.draft), g = Math.min(n, left); W.day.draft += g; save(); if (g) api.add(g, why); return g },
    /* בונוס יומי: 30, ועוד 50 בכל יום שביעי ברצף */
    daily() {
      const d = today(); if (W.last === d) return 0;
      const y = new Date(); y.setDate(y.getDate() - 1); const yd = y.getFullYear() + '-' + String(y.getMonth() + 1).padStart(2, '0') + '-' + String(y.getDate()).padStart(2, '0');
      W.streak = W.last === yd ? (W.streak | 0) + 1 : 1; W.last = d; save();
      let g = api.add(DAILY, 'בונוס יומי · יום ' + W.streak + ' ברצף');
      if (W.streak % 7 === 0) g += api.add(STREAK7, 'שבוע שלם ברצף!');
      return g;
    },
    /* רקעים: קלאסי ומסך פתיחה חינם, השאר נקנים במטבעות */
    SKINS: { cards: ['מסך פתיחה', 0], classic: ['קלאסי', 0], poster: ['פוסטרים ברחוב', 300], note: ['מחברת', 300], paper: ['עיתון', 400], arcade: ['ארקייד 8-ביט', 600], tv90: ['טלוויזיה 90', 600], term: ['מסוף ירוק', 800] },
    hasSkin(id) { const k = api.SKINS[id]; return !!k && (k[1] === 0 || !!W.skins[id]) },
    buySkin(id) { const k = api.SKINS[id]; if (!k || api.hasSkin(id) || (W.c | 0) < k[1]) return false; W.c -= k[1]; W.skins[id] = today(); save(); toast(-k[1], 'נפתח הרקע ' + k[0]); return true },
    giftSkin(id) { if (api.SKINS[id] && !W.skins[id]) { W.skins[id] = today(); save() } },
    get streak() { return W.streak | 0 },
    on(f) { listeners.push(f) },
    fresh
  };
  window.WALLET = api;

  /* כפתור הגלגל בצד המסך, בכל המשחקים (חוץ מהגלגל עצמו) */
  function side() {
    if (/(galgal|hanut)\.html/.test(location.pathname) || document.getElementById('wl-dock')) return;
    css();
    const s = document.createElement('style'); s.textContent = '#wl-dock{position:fixed;left:0;top:50%;transform:translateY(-50%);z-index:35;display:flex;flex-direction:column;align-items:flex-start;gap:8px}#wl-coins{display:flex;flex-direction:column;align-items:center;min-width:56px;padding:6px 4px;border-radius:0 12px 12px 0;background:#14163a;color:#ffd23f;border:2px solid #ffd23f;border-left:0;font:700 12px Heebo,system-ui,sans-serif;line-height:1.15;box-shadow:0 4px 12px rgba(0,0,0,.35);padding-left:max(4px,env(safe-area-inset-left,0px))}#wl-coins span{font-size:18px}#wl-coins b{font-size:13px}#wl-side,#wl-shop{display:flex;flex-direction:column;align-items:center;gap:2px;width:56px;padding:10px 4px 8px;border-radius:0 16px 16px 0;background:linear-gradient(180deg,#ffe680,#ffd23f 55%,#e0a800);color:#14163a;border:2px solid #14163a;border-left:0;box-shadow:0 6px 18px rgba(0,0,0,.4);text-decoration:none;font:700 12px Heebo,system-ui,sans-serif;line-height:1.1;text-align:center;padding-left:max(4px,env(safe-area-inset-left,0px))}#wl-shop{background:linear-gradient(180deg,#8fd3ff,#4aa8ff 55%,#2a7fe0)}#wl-side .w,#wl-shop .w{font-size:26px;line-height:1;display:inline-block;transition:transform .6s}#wl-side:hover .w{transform:rotate(180deg)}#wl-side b{font-size:13px}#wl-side:focus-visible,#wl-shop:focus-visible{outline:3px solid #fff;outline-offset:2px}@media (max-width:560px){#wl-dock{gap:6px}#wl-coins{min-width:40px;padding:4px 2px}#wl-coins span{font-size:15px}#wl-coins b{font-size:10.5px}#wl-side,#wl-shop{width:40px;padding:7px 2px}#wl-side>span:not(.w),#wl-shop>span:not(.w){display:none}#wl-side .w,#wl-shop .w{font-size:21px}#wl-side b{font-size:11.5px}}@media (prefers-reduced-motion:reduce){#wl-side .w{transition:none}}';
    document.head.appendChild(s);
    const inGames = /\/games\//.test(location.pathname), onMenu = inGames && /\/games\/(index\.html)?$/.test(location.pathname);
    const a = document.createElement('a'); a.id = 'wl-side'; a.href = (inGames ? '' : 'games/') + 'galgal.html';
    if (!onMenu) { a.target = '_blank'; a.rel = 'noopener' }
    a.setAttribute('aria-label', 'גלגל המזל והאלבום, ' + api.coins + ' מטבעות' + (onMenu ? '' : ' (נפתח בלשונית חדשה)'));
    a.innerHTML = '<span class="w" aria-hidden="true">🎡</span><span>גלגל<br>המזל</span>';
    a.setAttribute('aria-label', 'גלגל המזל' + (onMenu ? '' : ' (נפתח בלשונית חדשה)'));
    /* המטבעות: תג נפרד מעל הגלגל */
    const c = document.createElement('div'); c.id = 'wl-coins'; c.setAttribute('role', 'status'); c.setAttribute('aria-label', 'מטבעות');
    const upd = () => { c.innerHTML = '<span aria-hidden="true">🪙</span><b></b>'; c.querySelector('b').textContent = api.coins.toLocaleString('he-IL') };
    upd(); listeners.push(upd);
    const h = document.createElement('a'); h.id = 'wl-shop'; h.href = (inGames ? '' : 'games/') + 'hanut.html';
    if (!onMenu) { h.target = '_blank'; h.rel = 'noopener' }
    h.setAttribute('aria-label', 'החנות' + (onMenu ? '' : ' (נפתחת בלשונית חדשה)'));
    h.innerHTML = '<span class="w" aria-hidden="true">🏪</span><span>חנות</span>';
    const box = document.createElement('div'); box.id = 'wl-dock'; box.append(c, a, h); document.body.appendChild(box);
  }
  document.body ? side() : addEventListener('DOMContentLoaded', side);
  if (fresh) toast(WELCOME, 'מתנת פתיחה: 3 סיבובים בגלגל');
})();
