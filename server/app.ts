import express from 'express';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Store } from './store.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const lanAddresses = () =>
  Object.values(os.networkInterfaces()).flat().filter((a) => a && a.family === 'IPv4' && !a.internal).map((a) => a!.address);

export function createApp(opts: { prod: boolean; store?: Store }): express.Express {
  const { prod, store } = opts;
  const app = express();
  if (prod) app.set('trust proxy', 1);
  app.get('/api/health', (_req, res) => res.json({ ok: true }));
  if (!prod) {
    app.get('/api/info', (_req, res) => res.json({ lan: lanAddresses(), port: Number(process.env.PORT ?? 5173) }));
    app.get('/api/sets', (_req, res) => res.json(store?.list() ?? []));
    app.get('/api/sets/:id', (req, res) => { const s = store?.get(req.params.id); s ? res.json(s) : res.status(404).end(); });
  } else {
    app.use(express.static(path.join(root, 'dist')));
    app.get(/^\/(?!api|ws).*/, (_req, res) => res.sendFile(path.join(root, 'dist/index.html')));
  }
  return app;
}
