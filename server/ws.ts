import type http from 'node:http';
import { WebSocketServer } from 'ws';
import type { Rooms } from './rooms.ts';
import type { ClientMsg } from '../src/core/protocol.ts';

/** Wire the /ws endpoint of `server` to `rooms`. */
export function attachWs(server: http.Server, rooms: Rooms) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });
  server.on('upgrade', (req, sock, head) => {
    if (req.url?.startsWith('/ws')) wss.handleUpgrade(req, sock, head, (ws) => wss.emit('connection', ws, req));
  });
  wss.on('connection', (ws, req) => {
    const token = new URL(req.url!, 'http://x').searchParams.get('token') ?? '';
    if (!/^[\w-]{8,64}$/.test(token)) return ws.close();
    // protocol errors (bad frames, oversized payloads) must never reach the process
    ws.on('error', () => ws.terminate());
    rooms.connect(token, ws);
    ws.on('message', (data) => {
      try { rooms.handle(token, JSON.parse(String(data)) as ClientMsg); } catch (e) { console.error(e); }
    });
    ws.on('close', () => rooms.disconnect(token, ws));
  });
  return wss;
}
