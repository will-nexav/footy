// footy: serves the app and stores the shared team data in one Durable Object.
const JSON_HEADERS = { 'content-type': 'application/json', 'cache-control': 'no-store' };
const json = (body, status) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status: status || 200, headers: JSON_HEADERS });

export class Store {
  constructor(state) {
    this.state = state;
  }
  async read() {
    const raw = await this.state.storage.get('data');
    return raw ? JSON.parse(raw) : null;
  }
  async fetch(request) {
    const path = new URL(request.url).pathname;

    if (path === '/api/state' && request.method === 'GET') {
      const data = await this.state.storage.get('data');
      return json(data || 'null');
    }

    if (path === '/api/state' && request.method === 'PUT') {
      const text = await request.text();
      if (text.length > 1000000) return json({ error: 'too large' }, 413);
      let incoming;
      try { incoming = JSON.parse(text); } catch (e) { return json({ error: 'bad json' }, 400); }
      // MVP votes only change through /api/vote, so a save from a stale screen never wipes them.
      const current = await this.read();
      // A screen running older code must not overwrite newer data: it reloads instead.
      if (incoming && current && (incoming.seedV || 0) < (current.seedV || 0)) return json({ error: 'stale' }, 409);
      if (incoming && current && Array.isArray(incoming.matches) && Array.isArray(current.matches)) {
        const votes = {};
        current.matches.forEach((m) => { votes[m.id] = m.mvp || {}; });
        incoming.matches.forEach((m) => { if (votes[m.id]) m.mvp = votes[m.id]; });
      }
      await this.state.storage.put('data', JSON.stringify(incoming));
      return json({ ok: true });
    }

    if (path === '/api/vote' && request.method === 'POST') {
      let body;
      try { body = await request.json(); } catch (e) { return json({ error: 'bad json' }, 400); }
      const data = await this.read();
      const match = data && Array.isArray(data.matches) ? data.matches.find((m) => m.id === body.match) : null;
      if (!match || typeof body.vote !== 'string') return json({ error: 'no match' }, 404);
      const mvp = match.mvp || {};
      if (typeof body.prev === 'string' && mvp[body.prev] > 0) {
        mvp[body.prev] -= 1;
        if (!mvp[body.prev]) delete mvp[body.prev];
      }
      mvp[body.vote] = (mvp[body.vote] || 0) + 1;
      match.mvp = mvp;
      await this.state.storage.put('data', JSON.stringify(data));
      return json({ ok: true, mvp });
    }

    // Handoff: a player list waits here under an unguessable code for 24 hours, then is deleted.
    // It is kept in its own object, never in the shared team data.
    if (path === '/api/handoff' && request.method === 'POST') {
      const text = await request.text();
      if (text.length > 4000) return json({ error: 'too large' }, 413);
      let names;
      try { names = JSON.parse(text).names; } catch (e) { return json({ error: 'bad json' }, 400); }
      if (!Array.isArray(names) || !names.length || names.length > 60 || names.some((n) => typeof n !== 'string' || n.length > 40)) return json({ error: 'bad list' }, 400);
      const waiting = await this.state.storage.list({ prefix: 'h:' });
      if (waiting.size >= 20) return json({ error: 'busy' }, 429);
      const code = crypto.randomUUID().replace(/-/g, '');
      await this.state.storage.put('h:' + code, { names, until: Date.now() + 86400000 });
      if (!(await this.state.storage.getAlarm())) await this.state.storage.setAlarm(Date.now() + 86400000);
      return json({ code });
    }
    if (path === '/api/handoff' && request.method === 'DELETE') {
      const code = new URL(request.url).searchParams.get('code') || '';
      return json({ deleted: /^[0-9a-f]{32}$/.test(code) && await this.state.storage.delete('h:' + code) });
    }
    if (path === '/api/handoff' && request.method === 'GET') {
      const code = new URL(request.url).searchParams.get('code') || '';
      const hit = /^[0-9a-f]{32}$/.test(code) ? await this.state.storage.get('h:' + code) : null;
      if (!hit || hit.until < Date.now()) return json({ error: 'expired' }, 404);
      return json({ names: hit.names });
    }

    return json({ error: 'not found' }, 404);
  }
  async alarm() {
    const waiting = await this.state.storage.list({ prefix: 'h:' });
    let next = 0;
    for (const [key, v] of waiting) {
      if (v.until <= Date.now()) await this.state.storage.delete(key);
      else next = next ? Math.min(next, v.until) : v.until;
    }
    if (next) await this.state.storage.setAlarm(next);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/state' || url.pathname === '/api/vote') {
      const stub = env.STORE.get(env.STORE.idFromName('team'));
      return stub.fetch(request);
    }
    if (url.pathname === '/api/handoff') {
      return env.STORE.get(env.STORE.idFromName('handoff')).fetch(request);
    }
    return env.ASSETS.fetch(request);
  }
};
