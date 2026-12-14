import type http from 'node:http';
import { WebSocketServer, type WebSocket } from 'ws';
import type { Rooms } from './rooms.ts';
import type { ClientMsg } from '../src/core/protocol.ts';
import { clientIp } from './limits.ts';

/** Wire the /ws endpoint of `server` to `rooms`. */
export function attachWs(server: http.Server, rooms: Rooms, opts: { maxSocketsPerIp?: number; trustProxy?: boolean; heartbeatMs?: number } = {}) {
  const maxPerIp = opts.maxSocketsPerIp ?? 100;
  const open = new Map<string, number>();
  const wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });
  server.on('upgrade', (req, sock, head) => {
    if (req.url?.startsWith('/ws')) wss.handleUpgrade(req, sock, head, (ws) => wss.emit('connection', ws, req));
  });
  // drop sockets that missed the last ping (sleeping phones), so they stop counting against the cap
  const alive = new WeakSet<WebSocket>();
  const beat = setInterval(() => {
    for (const ws of wss.clients) {
      if (!alive.has(ws)) { ws.terminate(); continue; }
      alive.delete(ws);
      ws.ping();
    }
  }, opts.heartbeatMs ?? 30_000);
  beat.unref();
  wss.on('close', () => clearInterval(beat));
  wss.on('connection', (ws, req) => {
    alive.add(ws);
    ws.on('pong', () => alive.add(ws));
    const ip = clientIp(req, !!opts.trustProxy);
    const n = open.get(ip) ?? 0;
    // too many sockets from one address: refuse right after upgrade, never counted
    if (n >= maxPerIp) { ws.on('error', () => {}); return ws.close(1008); }
    open.set(ip, n + 1);
    ws.on('close', () => { const k = (open.get(ip) ?? 1) - 1; if (k > 0) open.set(ip, k); else open.delete(ip); });
    const token = new URL(req.url!, 'http://x').searchParams.get('token') ?? '';
    if (!/^[\w-]{8,64}$/.test(token)) return ws.close();
    // protocol errors (bad frames, oversized payloads) must never reach the process
    ws.on('error', () => ws.terminate());
    rooms.connect(token, ws);
    ws.on('message', (data) => {
      try { rooms.handle(token, JSON.parse(String(data)) as ClientMsg, ip); } catch (e) { console.error(e); }
    });
    ws.on('close', () => rooms.disconnect(token, ws));
  });
  return wss;
}
