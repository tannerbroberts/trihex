import type http from 'node:http';

/** Sliding-window limiter: at most `max` hits per `windowMs` for each key. */
export class RateLimiter {
  private hits = new Map<string, number[]>();
  private lastSweep = 0;
  constructor(private max: number, private windowMs: number) {}

  hit(key: string, now = Date.now()): boolean {
    if (now - this.lastSweep >= this.windowMs) this.sweep(now);
    const recent = (this.hits.get(key) ?? []).filter((t) => t > now - this.windowMs);
    const ok = recent.length < this.max;
    if (ok) recent.push(now);
    if (recent.length) this.hits.set(key, recent); else this.hits.delete(key);
    return ok;
  }

  /** drop keys whose hits have all left the window */
  private sweep(now: number) {
    this.lastSweep = now;
    for (const [k, ts] of this.hits) if (ts[ts.length - 1] <= now - this.windowMs) this.hits.delete(k);
  }
}

/** The caller's address; behind a trusted proxy that is the first x-forwarded-for entry. */
export function clientIp(req: http.IncomingMessage, trustProxy: boolean): string {
  if (trustProxy) {
    const xff = req.headers['x-forwarded-for'];
    const first = (Array.isArray(xff) ? xff[0] : xff)?.split(',')[0]?.trim();
    if (first) return first;
  }
  return req.socket.remoteAddress ?? 'unknown';
}
