// שרת קטן למשחקים אונליין: חדרים לפי קוד, והתאמת יריב אקראי.
// השרת רק מעביר הודעות בין השחקנים; מי שפתח את החדר (המארח) מריץ את המשחק.
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const m = url.pathname.match(/^\/api\/room\/([A-Z0-9]{4,8})$/);
    if (m) {
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('expected websocket', { status: 426 });
      const id = env.ROOMS.idFromName(m[1]);
      return env.ROOMS.get(id).fetch(req);
    }
    if (url.pathname === '/api/match') {
      const game = (url.searchParams.get('game') || '').replace(/[^a-z]/g, '').slice(0, 20);
      if (!game) return json({ error: 'game' }, 400);
      return env.ROOMS.get(env.ROOMS.idFromName('LOBBY')).fetch(new Request('https://lobby/match?game=' + game));
    }
    if (url.pathname.startsWith('/api/')) return json({ error: 'not found' }, 404);
    return env.ASSETS.fetch(req);
  }
};
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const code = () => Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');

export class Room {
  constructor(state) { this.state = state; }
  async fetch(req) {
    const url = new URL(req.url);
    if (url.hostname === 'lobby') {
      // מחכה אחד בכל משחק; השני שמגיע מקבל את אותו קוד חדר
      const game = url.searchParams.get('game');
      const w = await this.state.storage.get('w:' + game);
      if (w && Date.now() - w.t < 60000) { await this.state.storage.delete('w:' + game); return json({ code: w.code, host: false }); }
      const c = code(); await this.state.storage.put('w:' + game, { code: c, t: Date.now() });
      return json({ code: c, host: true });
    }
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    const seats = this.state.getWebSockets().map(ws => ws.deserializeAttachment()?.seat ?? -1);
    let seat = 0; while (seats.includes(seat)) seat++;
    if (seat >= 6) return new Response('room full', { status: 403 });
    this.state.acceptWebSocket(server);
    server.serializeAttachment({ seat, name: 'שחקן ' + (seat + 1) });
    return new Response(null, { status: 101, webSocket: client });
  }
  roster() {
    const ps = this.state.getWebSockets().map(ws => ws.deserializeAttachment()).filter(Boolean).sort((a, b) => a.seat - b.seat);
    return { t: 'roster', players: ps, host: ps.length ? ps[0].seat : -1 };
  }
  sendRoster() {
    const r = this.roster();
    for (const ws of this.state.getWebSockets()) { try { ws.send(JSON.stringify({ ...r, you: ws.deserializeAttachment()?.seat })); } catch (e) {} }
  }
  async webSocketMessage(ws, raw) {
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    if (typeof raw === 'string' && raw.length > 200000) return;
    const me = ws.deserializeAttachment();
    if (m.t === 'hello') { me.name = String(m.name || '').slice(0, 24) || me.name; ws.serializeAttachment(me); return this.sendRoster(); }
    if (m.t === 'msg') {
      const out = JSON.stringify({ t: 'msg', from: me.seat, d: m.d });
      for (const o of this.state.getWebSockets()) {
        if (o === ws) continue;
        const a = o.deserializeAttachment();
        if (m.to != null && a.seat !== m.to) continue;
        try { o.send(out); } catch (e) {}
      }
    }
  }
  async webSocketClose(ws) { try { ws.close(); } catch (e) {} this.sendRoster(); }
  async webSocketError(ws) { this.sendRoster(); }
}
