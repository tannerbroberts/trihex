import { describe, it, expect } from 'vitest';
import http from 'node:http';
import net from 'node:net';
import { WebSocket } from 'ws';
import { attachWs } from '../server/ws.ts';
import { Rooms } from '../server/rooms.ts';

function listen(opts?: { maxSocketsPerIp?: number }) {
  const server = http.createServer();
  attachWs(server, new Rooms(), opts);
  return new Promise<{ server: http.Server; port: number }>((res) =>
    server.listen(0, '127.0.0.1', () => res({ server, port: (server.address() as net.AddressInfo).port })));
}

describe('attachWs', () => {
  it('survives a malformed frame and keeps serving', async () => {
    const { server, port } = await listen();
    const errors: unknown[] = [];
    const onErr = (e: unknown) => errors.push(e);
    process.on('uncaughtException', onErr);
    try {
      // raw upgrade, then an unmasked client frame (protocol violation)
      await new Promise<void>((done) => {
        const s = net.connect(port, '127.0.0.1', () => {
          s.write('GET /ws?token=abcdefgh123 HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n' +
            'Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\nSec-WebSocket-Version: 13\r\n\r\n');
          setTimeout(() => { s.write(Buffer.from([0x81, 0x02, 0x68, 0x69])); }, 50);
          s.on('close', () => done());
          s.on('error', () => done());
          setTimeout(() => { s.destroy(); done(); }, 500);
        });
      });
      // server still accepts a well-formed client
      const msg = await new Promise<string>((res, rej) => {
        const ws = new WebSocket(`ws://127.0.0.1:${port}/ws?token=zyxwvuts987`);
        ws.on('message', (d) => { res(String(d)); ws.close(); });
        ws.on('error', rej);
      });
      expect(JSON.parse(msg).t).toBe('room');
      expect(errors).toEqual([]);
    } finally {
      process.off('uncaughtException', onErr);
      server.close();
    }
  });

  it('rejects oversized messages without crashing', async () => {
    const { server, port } = await listen();
    try {
      const code = await new Promise<number>((res) => {
        const ws = new WebSocket(`ws://127.0.0.1:${port}/ws?token=bigbigbig123`);
        ws.on('open', () => ws.send('x'.repeat(200 * 1024)));
        ws.on('close', (c) => res(c));
        ws.on('error', () => {});
      });
      expect(code).toBe(1009);
    } finally { server.close(); }
  });

  it('caps sockets per ip', async () => {
    const { server, port } = await listen({ maxSocketsPerIp: 2 });
    try {
      const open = (tok: string) => new Promise<WebSocket>((res) => { const ws = new WebSocket(`ws://127.0.0.1:${port}/ws?token=${tok}`); ws.on('error', () => {}); ws.on('open', () => res(ws)); });
      const a = await open('capcap0001'), b = await open('capcap0002');
      const code = await new Promise<number>((res) => {
        const c = new WebSocket(`ws://127.0.0.1:${port}/ws?token=capcap0003`);
        c.on('error', () => {}); c.on('close', (n) => res(n));
      });
      expect(code).toBe(1008);
      expect([a.readyState, b.readyState]).toEqual([WebSocket.OPEN, WebSocket.OPEN]);
      a.close(); b.close();
    } finally { server.close(); }
  });

  it('reconnecting the same token never trips the per-ip cap', async () => {
    const { server, port } = await listen({ maxSocketsPerIp: 2 });
    try {
      const codes: number[] = [];
      let ws!: WebSocket;
      for (let i = 0; i < 6; i++) {
        ws = new WebSocket(`ws://127.0.0.1:${port}/ws?token=samesame01`);
        ws.on('error', () => {}); ws.on('close', (c) => codes.push(c));
        await new Promise<void>((res) => ws.once('message', () => res()));
      }
      await new Promise((r) => setTimeout(r, 100));
      expect(codes).not.toContain(1008);
      expect(ws.readyState).toBe(WebSocket.OPEN);
      ws.close();
    } finally { server.close(); }
  });
});
