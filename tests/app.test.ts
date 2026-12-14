import { describe, it, expect, afterEach } from 'vitest';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { mkdtemp } from 'node:fs/promises';
import { createApp } from '../server/app.ts';
import { Store } from '../server/store.ts';

const servers: http.Server[] = [];
afterEach(() => { for (const s of servers.splice(0)) s.close(); });

async function start(prod: boolean) {
  const store = prod ? undefined : new Store(await mkdtemp(path.join(os.tmpdir(), 'trihex-app-')));
  await store?.load();
  const server = http.createServer(createApp({ prod, store }));
  servers.push(server);
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  return `http://127.0.0.1:${(server.address() as { port: number }).port}`;
}

describe('createApp', () => {
  it.each([true, false])('health is 200 (prod=%s)', async (prod) => {
    const res = await fetch(`${await start(prod)}/api/health`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });

  it('prod hides info and sets', async () => {
    const base = await start(true);
    for (const p of ['/api/info', '/api/sets']) {
      const res = await fetch(base + p);
      expect(res.status === 404 || !(res.headers.get('content-type') ?? '').includes('application/json')).toBe(true);
    }
  });

  it('dev serves info', async () => {
    const res = await fetch(`${await start(false)}/api/info`);
    expect(res.status).toBe(200);
    expect(Array.isArray((await res.json()).lan)).toBe(true);
  });

  it('dev serves sets read-only', async () => {
    const res = await fetch(`${await start(false)}/api/sets`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual([]);
  });

  it.each([true, false])('no POST or DELETE on sets (prod=%s)', async (prod) => {
    const base = await start(prod);
    expect((await fetch(`${base}/api/sets`, { method: 'POST', body: '{}' })).status).toBe(404);
    expect((await fetch(`${base}/api/sets/x`, { method: 'DELETE' })).status).toBe(404);
  });
});
