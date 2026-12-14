import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Store } from './store.ts';
import { Rooms } from './rooms.ts';
import { attachWs } from './ws.ts';
import { createApp } from './app.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT ?? 5173);
const prod = process.env.NODE_ENV === 'production';

const lanAddresses = () =>
  Object.values(os.networkInterfaces()).flat().filter((a) => a && a.family === 'IPv4' && !a.internal).map((a) => a!.address);

const store = prod ? undefined : new Store(path.join(root, 'data'));
await store?.load();
const rooms = new Rooms();

const app = createApp({ prod, store });
const server = http.createServer(app);
attachWs(server, rooms, { trustProxy: prod });

if (!prod) {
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
process.on('SIGINT', async () => { await store?.flush(); process.exit(0); });
