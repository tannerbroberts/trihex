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

/**
 * The caller's address. Behind a trusted proxy (one hop, Railway) that is the LAST x-forwarded-for entry:
 * the proxy appends the address it saw, while earlier entries are whatever the client claimed.
 * Express's `req.ip` with `trust proxy` 1 applies the same rule.
 */
export function clientIp(req: http.IncomingMessage, trustProxy: boolean): string {
  if (trustProxy) {
    const xff = req.headers['x-forwarded-for'];
    const last = (Array.isArray(xff) ? xff.join(',') : xff)?.split(',').map((s) => s.trim()).filter(Boolean).pop();
    if (last) return last;
  }
  return req.socket.remoteAddress ?? 'unknown';
}
