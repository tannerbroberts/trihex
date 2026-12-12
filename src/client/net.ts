import type { ClientMsg, ServerMsg } from '../core/protocol.ts';

export function getToken(): string {
  let t = localStorage.getItem('trihex.token');
  if (!t) { t = crypto.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('trihex.token', t); }
  return t;
}
export const getName = () => localStorage.getItem('trihex.name') ?? '';
export const setName = (n: string) => localStorage.setItem('trihex.name', n.slice(0, 20));

/** Auto-reconnecting socket. Messages sent while offline are dropped except the latest hello. */
export class Net {
  private ws: WebSocket | null = null;
  private closed = false;
  private retry = 0;
  online = false;
  constructor(private onMsg: (m: ServerMsg) => void, private onStatus: (online: boolean) => void) { this.open(); }

  private open() {
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    const ws = new WebSocket(`${proto}://${location.host}/ws?token=${encodeURIComponent(getToken())}`);
    this.ws = ws;
    ws.onopen = () => {
      this.retry = 0; this.online = true; this.onStatus(true);
      this.send({ t: 'hello', token: getToken(), name: getName() || 'Player' });
    };
    ws.onmessage = (e) => this.onMsg(JSON.parse(e.data));
    ws.onclose = () => {
      this.online = false; this.onStatus(false);
      if (!this.closed) setTimeout(() => this.open(), Math.min(4000, 300 * 2 ** this.retry++));
    };
  }
  send(m: ClientMsg) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)); }
  close() { this.closed = true; this.ws?.close(); }
}

// reconnect immediately when a phone wakes up
export function onWake(fn: () => void) {
  const h = () => { if (document.visibilityState === 'visible') fn(); };
  document.addEventListener('visibilitychange', h);
  return () => document.removeEventListener('visibilitychange', h);
}
