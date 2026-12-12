import express from 'express';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { Store } from './store.ts';
import { Rooms } from './rooms.ts';
import type { ClientMsg } from '../src/core/protocol.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT ?? 5173);
const prod = process.env.NODE_ENV === 'production';

const lanAddresses = () =>
  Object.values(os.networkInterfaces()).flat().filter((a) => a && a.family === 'IPv4' && !a.internal).map((a) => a!.address);

const store = new Store(path.join(root, 'data'));
await store.load();
const rooms = new Rooms();

const app = express();
app.use(express.json({ limit: '20mb' }));
app.get('/api/info', (_req, res) => res.json({ lan: lanAddresses(), port: PORT }));
app.get('/api/sets', (_req, res) => res.json(store.list()));
app.get('/api/sets/:id', (req, res) => { const s = store.get(req.params.id); s ? res.json(s) : res.status(404).end(); });
app.post('/api/sets', (req, res) => {
  const b = req.body;
  if (!b || typeof b.name !== 'string' || !Number.isInteger(b.n) || !Array.isArray(b.pieces)) return res.status(400).json({ error: 'name, n, pieces required' });
  res.json(store.upsert(b));
});
app.delete('/api/sets/:id', (req, res) => { store.remove(req.params.id); res.status(204).end(); });

const server = http.createServer(app);
const wss = new WebSocketServer({ noServer: true });
server.on('upgrade', (req, sock, head) => {
  if (req.url?.startsWith('/ws')) wss.handleUpgrade(req, sock, head, (ws) => wss.emit('connection', ws, req));
});
wss.on('connection', (ws, req) => {
  const token = new URL(req.url!, 'http://x').searchParams.get('token') ?? '';
  if (!/^[\w-]{8,64}$/.test(token)) return ws.close();
  rooms.connect(token, ws);
  ws.on('message', (data) => {
    try { rooms.handle(token, JSON.parse(String(data)) as ClientMsg); } catch (e) { console.error(e); }
  });
  ws.on('close', () => rooms.disconnect(token, ws));
});

if (prod) {
  app.use(express.static(path.join(root, 'dist')));
  app.get(/^\/(?!api|ws).*/, (_req, res) => res.sendFile(path.join(root, 'dist/index.html')));
} else {
  const { createServer } = await import('vite');
  const vite = await createServer({ root, server: { middlewareMode: true, ws: { server } }, appType: 'spa' });
  app.use(vite.middlewares);
}

server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n  Trihex running:`);
  console.log(`    local:   http://localhost:${PORT}`);
  for (const a of lanAddresses()) console.log(`    network: http://${a}:${PORT}`);
  console.log('');
});
process.on('SIGINT', async () => { await store.flush(); process.exit(0); });
