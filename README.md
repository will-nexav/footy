# footy

7v7 team app: Lineup, Members, Tactics. iPad first.

Owner: Will Young. Created: 2026-12-08.

- Live: https://footy.nexav-ai.com
- Stack: one Cloudflare Worker. Static app in `public/`, shared team data in a Durable Object (`src/worker.js`, `GET/PUT /api/state`).
- Deploy: push to `main`. Cloudflare Workers Builds runs `wrangler deploy`.
- Local: `npm install`, then `npm run dev`.

No login or PIN: anyone with the link can edit.
