// footy: serves the app and stores the shared team data in one Durable Object.
const JSON_HEADERS = { 'content-type': 'application/json', 'cache-control': 'no-store' };

export class Store {
  constructor(state) {
    this.state = state;
  }
  async fetch(request) {
    if (request.method === 'GET') {
      const data = await this.state.storage.get('data');
      return new Response(data || 'null', { headers: JSON_HEADERS });
    }
    if (request.method === 'PUT') {
      const text = await request.text();
      if (text.length > 1000000) return new Response('{"error":"too large"}', { status: 413, headers: JSON_HEADERS });
      try { JSON.parse(text); } catch (e) {
        return new Response('{"error":"bad json"}', { status: 400, headers: JSON_HEADERS });
      }
      await this.state.storage.put('data', text);
      return new Response('{"ok":true}', { headers: JSON_HEADERS });
    }
    return new Response('{"error":"method"}', { status: 405, headers: JSON_HEADERS });
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/state') {
      const stub = env.STORE.get(env.STORE.idFromName('team'));
      return stub.fetch(request);
    }
    return env.ASSETS.fetch(request);
  }
};
