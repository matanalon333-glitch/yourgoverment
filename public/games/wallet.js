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
    get coins() { return Math.floor(+W.c || 0) },
    get vip() { return !!W.vip },
    get spins() { return W.spins | 0 },
    get pity() { return W.pity | 0 },
    set pity(v) { W.pity = v; save() },
    key,
    add(n, why, quiet) { n = Math.round(n); if (!n) return 0; W.c = Math.max(0, Math.floor(+W.c || 0) + n); save(); if (!quiet) toast(n, why); return n },
    spend(n) { if (Math.floor(+W.c || 0) < n) return false; W.c -= n; W.spins = (W.spins | 0) + 1; save(); return true },
    has(name) { return !!W.own[key(name)] },
    give(name) { const k = key(name); const isNew = !W.own[k]; W.own[k] = (W.own[k] || 0) + 1; save(); return isNew },
    count() { return Object.keys(W.own).length },
    owned() { return Object.assign({}, W.own) },
    /* פרס חד-פעמי (למשל על הישגים שהושגו לפני שהיו מטבעות) */
    once(id, n, why) { if (W.once[id]) return 0; W.once[id] = today(); save(); return n > 0 ? api.add(n, why) : 0 },
    /* מטבעות ממשחקים. earn עם תקרה נשאר לשימוש עתידי; כרגע אין תקרות */
    earn(game, n, why, cap) { const d = today(); if (W.day.d !== d) W.day = { d }; const left = Math.max(0, cap - (W.day[game] | 0)), g = Math.min(n, left); W.day[game] = (W.day[game] | 0) + g; save(); if (g) api.add(g, why); return g },
    earnDraft(n, why) { return api.add(n, why) },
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
    buySkin(id) { const k = api.SKINS[id]; if (!k || api.hasSkin(id) || Math.floor(+W.c || 0) < k[1]) return false; W.c -= k[1]; W.skins[id] = today(); save(); toast(-k[1], 'נפתח הרקע ' + k[0]); return true },
    giftSkin(id) { if (api.SKINS[id] && !W.skins[id]) { W.skins[id] = today(); save() } },
    get streak() { return W.streak | 0 },
    on(f) { listeners.push(f) },
    fresh
  };
  window.WALLET = api;
  /* קישור מתנה פרטי, חד-פעמי בכל דפדפן: #g=<קוד>. בקוד נשמרת רק טביעת אצבע (SHA-256) של הקוד, לא הקוד עצמו */
  (async () => { try {
    const m = location.hash.match(/^#g=([\w-]{20,})$/); if (!m || !(window.crypto && crypto.subtle)) return;
    history.replaceState(null, '', location.pathname + location.search);
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(m[1]));
    const h = [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
    /* שני קישורים פרטיים: כל אחד מהם פותח בדפדפן הזה את "20 קלפים במכה", והמיליארד ניתן פעם אחת בלבד */
    if (h !== 'b2cd84a5d82a5bbe9ea46a463814f021175d04c2ba49249955aebcfd5b8d5a20' && h !== '89405a0a7f6cea307ce6b808752b9bf1bba926bac53b77c758607af91a6d7f86') return;
    if (!W.vip) { W.vip = 1; save() }
    if (!W.once.gift1) { W.once.gift1 = today(); save(); api.add(1000000000, 'מתנה מיוחדת') }
  } catch (e) { } })();

  /* סרגל עליון בעמודי המשחקים: מטבעות (רק תצוגה), גלגל המזל, חנות, האלבום שלי */
  function topbar() {
    if (!/\/games\//.test(location.pathname) || document.getElementById('wl-bar')) return;
    css();
    const s = document.createElement('style'); s.textContent = '#wl-bar{position:sticky;top:0;z-index:30;display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:flex-start;padding:8px max(4vw,12px);padding-top:calc(8px + env(safe-area-inset-top,0px));background:rgba(8,18,51,.92);backdrop-filter:blur(6px);border-bottom:1px solid rgba(255,255,255,.14);font:700 14px Heebo,system-ui,sans-serif}#wl-bar a,#wl-bar .c{display:inline-flex;align-items:center;gap:5px;min-height:38px;padding:4px 13px;border-radius:999px;text-decoration:none;color:#eef3ff;background:rgba(255,255,255,.12);white-space:nowrap}#wl-bar a:hover{background:rgba(255,255,255,.22)}#wl-bar a[aria-current]{background:#ffd23f;color:#14163a}#wl-bar a:focus-visible{outline:3px solid #fff;outline-offset:2px}#wl-bar .c{background:#14163a;color:#ffd23f;border:2px solid #ffd23f;cursor:default}#wl-bar .s{display:none}#wl-bar .home{margin-inline-start:auto;background:none;color:#a9bde8;font-weight:500}@media (max-width:480px){#wl-bar{gap:5px;font-size:13px;flex-wrap:nowrap}#wl-bar .l{display:none}#wl-bar .s{display:inline}#wl-bar a,#wl-bar .c{padding:3px 10px;min-height:36px}#wl-bar .home{display:none}}';
    document.head.appendChild(s);
    const bar = document.createElement('nav'); bar.id = 'wl-bar'; bar.setAttribute('aria-label', 'מטבעות, גלגל, חנות ואלבום');
    const c = document.createElement('span'); c.className = 'c'; c.setAttribute('role', 'status'); c.setAttribute('aria-label', 'מטבעות');
    const upd = () => { c.textContent = '🪙 ' + api.coins.toLocaleString('he-IL') }; upd(); listeners.push(upd);
    bar.appendChild(c);
    const here = location.pathname.split('/').pop() + location.hash;
    [['galgal.html', '🎡 גלגל<span class="l"> המזל</span>'], ['hanut.html', '🏪 חנות'], ['galgal.html#mine', '📒 <span class="l">האלבום שלי</span><span class="s">אלבום</span>'], ['./', 'למשחקים', 'home']].forEach(([h, t, cls]) => {
      const a = document.createElement('a'); a.href = h; a.innerHTML = t; if (cls) a.className = cls;
      if (h === here || (h === 'galgal.html' && here === 'galgal.html#album')) a.setAttribute('aria-current', 'page');
      bar.appendChild(a);
    });
    document.body.prepend(bar);
    addEventListener('hashchange', () => { const h2 = location.pathname.split('/').pop() + location.hash; bar.querySelectorAll('a').forEach(a => { const m = a.getAttribute('href') === h2 || (a.getAttribute('href') === 'galgal.html' && /galgal\.html(#album)?$/.test(h2)); m ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current') }) });
  }
  document.body ? topbar() : addEventListener('DOMContentLoaded', topbar);
  if (fresh) toast(WELCOME, 'מתנת פתיחה: 3 סיבובים בגלגל');
})();
